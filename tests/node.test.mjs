import test from "node:test";
import assert from "node:assert/strict";
import { boot, agreed, json, RPC, ORIGIN } from "./harness.mjs";

const b64 = (s) => Buffer.from(s, "base64url");

// ---------------------------------------------------------------- consent
test("a fresh install sends nothing before the person agrees", async () => {
  const n = await boot();
  await n.install();
  assert.equal(n.store.status, "consent");
  assert.equal(n.state.badge, "OFF");
  assert.deepEqual(n.tabs, ["chrome-extension://test/welcome.html"]);
  await n.startup();
  n.fireAlarm("rollcall"); n.fireAlarm("link");
  for (const type of ["check", "link", "now", "pause", "ai"]) assert.deepEqual(await n.send({ type, on: true }), { ok: false, error: "consent first" }, type);
  await n.settle();
  assert.equal(n.calls.length, 0);
  assert.equal(n.alarms.size, 0);
});

test("Agree and start turns the node on and checks in every 10 minutes", async () => {
  const n = await boot();
  await n.install();
  assert.deepEqual(await n.send({ type: "consent", agree: true }), { ok: true });
  assert.equal(n.rolls().length, 1);
  assert.equal(n.store.status, "online");
  assert.equal(n.state.badge, "");
  assert.equal(n.alarms.get("rollcall").periodInMinutes, 10);
  await n.tick();
  assert.equal(n.rolls().length, 2);
});

test("Turn off stops every alarm and every request", async () => {
  const n = await boot({ store: agreed });
  await n.startup();
  const before = n.calls.length;
  await n.send({ type: "consent", agree: false });
  assert.equal(n.store.consent, undefined);
  assert.equal(n.alarms.size, 0);
  assert.equal(n.state.badge, "OFF");
  n.fireAlarm("rollcall"); await n.startup(); await n.settle();
  assert.equal(n.calls.length, before);
});

test("turning off during a check-in stays off and runs no tasks", async () => {
  let release;
  const n = await boot({ store: agreed, server: () => new Promise((r) => { release = () => r({ credited: 600, tasks: [{ id: 1, kind: "rpc", url: RPC, method: "eth_blockNumber" }] }); }) });
  n.fireAlarm("rollcall");
  while (!release) await new Promise((r) => setTimeout(r, 2));
  await n.send({ type: "consent", agree: false });
  release(); await n.settle();
  assert.equal(n.store.status, "consent");
  assert.equal(n.calls.filter((c) => c.url === RPC).length, 0);
});

// ---------------------------------------------------------------- identity and signature
test("every check-in is signed with the node's own key", async () => {
  const n = await boot({ store: agreed });
  await n.startup();
  const { body, headers } = n.rolls()[0], spki = b64(n.store.pubkey);
  const key = await crypto.subtle.importKey("spki", spki, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
  const check = (text) => crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, b64(headers["x-oxva-sig"]), new TextEncoder().encode(text));
  assert.equal(await check(body), true);
  assert.equal(await check(body + " "), false, "a changed body must not verify");
  const id = Buffer.from(await crypto.subtle.digest("SHA-256", spki)).toString("hex").slice(0, 12);
  assert.equal(JSON.parse(body).node, `oxv-${id}`);
  assert.ok(Math.abs(JSON.parse(body).ts - Date.now() / 1000) < 10);
});

test("the private key never leaves the browser, and the key is kept", async () => {
  const n = await boot();
  await n.install();
  const id = n.store.nodeId, secret = n.store.priv.d;
  assert.ok(secret.length > 20);
  await n.send({ type: "consent", agree: true });
  await n.send({ type: "link" });
  await n.tick();
  assert.equal(n.store.nodeId, id);
  assert.ok(!JSON.stringify([n.calls, n.tabs, n.store.logs]).includes(secret));
});

test("a check-in carries only the fields the consent screen lists", async () => {
  const n = await boot({ store: agreed });
  await n.startup();
  assert.deepEqual(Object.keys(JSON.parse(n.rolls()[0].body)).sort(), ["agent", "node", "results", "ts", "version"]);
  assert.ok(n.calls.every((c) => c.url.startsWith(`${ORIGIN}/`)));
});

// ---------------------------------------------------------------- pause, trouble, linking
test("Pause stops check-ins and Resume starts them again", async () => {
  const n = await boot({ store: agreed });
  await n.startup();
  await n.send({ type: "pause", paused: true });
  assert.equal(n.store.status, "paused");
  n.fireAlarm("rollcall"); await n.settle();
  assert.equal(n.rolls().length, 1);
  await n.send({ type: "pause", paused: false });
  assert.equal(n.rolls().length, 2);
  assert.equal(n.store.status, "online");
});

test("when the server is down the node says offline, keeps its answers and recovers", async () => {
  const answer = { task: 7, result: "0xabc", latencyMs: 12 };
  const n = await boot({ store: { ...agreed, pending: [answer] }, server: () => { throw new Error("down"); } });
  await n.startup();
  assert.equal(n.store.status, "offline");
  assert.deepEqual(n.store.pending, [answer]);
  n.state.server = () => json({ error: "busy" }, 500);
  await n.tick();
  assert.equal(n.store.status, "error");
  assert.deepEqual(n.store.pending, [answer]);
  n.state.server = () => ({ credited: 600, tasks: [] });
  await n.tick();
  assert.equal(n.store.status, "online");
  assert.deepEqual(JSON.parse(n.rolls().at(-1).body).results, [answer]);
  assert.deepEqual(n.store.pending, [], "answers are sent once");
});

test("an unlinked node waits, then starts as soon as its wallet is linked", async () => {
  const n = await boot({ store: agreed, server: () => json({ error: "Not linked yet" }, 403) });
  await n.startup();
  assert.equal(n.store.status, "unlinked");
  assert.equal(n.alarms.get("link").periodInMinutes, 1);
  n.state.status = { linked: true, wallet: "0xabc" };
  n.state.server = () => ({ credited: 0, tasks: [] });
  await n.tick("link");
  assert.equal(n.store.status, "online");
  assert.equal(n.alarms.has("link"), false);
});

test("two triggers at once make one check-in", async () => {
  const n = await boot({ store: agreed });
  n.fireAlarm("rollcall"); n.fireAlarm("rollcall");
  await n.settle();
  assert.equal(n.rolls().length, 1);
});

// ---------------------------------------------------------------- tasks
const withTasks = async (tasks, rpc) => {
  let first = true;
  const n = await boot({ store: agreed, rpc, server: () => { const t = first ? tasks : []; first = false; return { credited: 600, tasks: t }; } });
  await n.startup(); await n.settle();
  return n;
};

test("rpc and block tasks are run and answered right away", async () => {
  const n = await withTasks([{ id: 1, kind: "rpc", url: RPC, method: "eth_blockNumber" }, { id: 2, kind: "block", url: RPC, height: "0x10" }],
    (m, p) => (m === "eth_blockNumber" ? "0x8488f0c" : m === "eth_getBlockByNumber" && p[0] === "0x10" && p[1] === false ? { hash: "0xfeed" } : null));
  assert.equal(n.store.tasksDay.n, 2);
  assert.equal(n.rolls().length, 1, "without waiting for the next check-in");
  const { act, results: sent } = JSON.parse(n.posts("results")[0].body);
  assert.equal(act, "results");
  assert.deepEqual(n.store.pending, []);
  assert.deepEqual(sent.map((r) => [r.task, r.result]), [[1, "0x8488f0c"], [2, "0xfeed"]]);
  assert.ok(sent.every((r) => Number.isInteger(r.latencyMs)));
});

test("tasks for other hosts, plain http, other methods or odd heights are refused", async () => {
  const bad = [
    { kind: "rpc", url: "https://evil.example/", method: "eth_blockNumber" },
    { kind: "rpc", url: "https://robinhood.drpc.org.evil.example/", method: "eth_blockNumber" },
    { kind: "rpc", url: "https://evil.example/?robinhood.drpc.org", method: "eth_blockNumber" },
    { kind: "rpc", url: "https://robinhood.drpc.org@evil.example/", method: "eth_blockNumber" },
    { kind: "rpc", url: "http://robinhood.drpc.org/", method: "eth_blockNumber" },
    { kind: "rpc", url: RPC, method: "eth_sendRawTransaction" },
    { kind: "block", url: RPC, height: "latest" },
    { kind: "block", url: "https://evil.example/", height: "0x10" },
    { kind: "hash", url: RPC },
  ].map((t, i) => ({ id: i + 1, ...t }));
  const n = await withTasks(bad);
  assert.ok(n.calls.every((c) => c.url.startsWith(`${ORIGIN}/`)), "no request may leave for a refused task");
  assert.deepEqual(n.store.pending, []);
  assert.equal(n.store.working, false);
});

test("one failing task does not stop the others", async () => {
  const n = await withTasks([{ id: 1, kind: "block", url: RPC, height: "0x10" }, { id: 2, kind: "rpc", url: RPC, method: "eth_blockNumber" }], (m) => (m === "eth_blockNumber" ? "0x2" : null));
  assert.deepEqual(JSON.parse(n.posts("results")[0].body).results.map((p) => p.task), [2]);
  assert.equal(n.store.status, "online");
});

// ---------------------------------------------------------------- Local AI
const MODEL = "Xenova/all-MiniLM-L6-v2@q8";
const offer = (n) => JSON.parse(n.rolls().at(-1).body).ai;

test("Local AI is off by default and only offered while the person is away", async () => {
  const n = await boot({ store: agreed });
  await n.startup();
  assert.equal(offer(n), undefined);
  assert.equal(n.ai.asked.length, 0);
  await n.send({ type: "ai", on: true });
  await n.settle();
  assert.equal(n.store.aiState.status, "ready");
  n.state.idle = "active"; await n.tick();
  assert.equal(offer(n), undefined);
  n.state.idle = "idle"; await n.tick();
  assert.deepEqual(offer(n), { model: MODEL, backend: "wasm" });
  n.state.idle = "active"; await n.send({ type: "ai", anyTime: true }); await n.tick();
  assert.ok(offer(n));
  await n.send({ type: "ai", on: false }); await n.tick();
  assert.equal(offer(n), undefined);
});

test("an embed task returns a packed 384-number vector and closes the model page", async () => {
  const n = await withTasks([{ id: 5, kind: "embed", model: MODEL, text: "hello" }, { id: 6, kind: "embed", model: "other/model", text: "hello" }]);
  assert.deepEqual(JSON.parse(n.posts("results")[0].body).results.map((p) => p.task), [5]);
  const bytes = Buffer.from(JSON.parse(n.posts("results")[0].body).results[0].result, "base64");
  assert.equal(bytes.length, 384 * 2);
  assert.equal(bytes.readInt16LE(0), Math.round(0.5 * 32767));
  assert.equal(n.ai.open, false);
});

// ---------------------------------------------------------------- builds
test("the store build ignores a request to change the server; the dev build allows it", async () => {
  const other = { type: "origin", origin: "https://other.example" };
  const shop = await boot({ store: agreed });
  assert.deepEqual(await shop.send(other), { ok: false });
  assert.equal(shop.store.origin, undefined);
  const dev = await boot({ store: agreed, dev: true });
  await dev.send(other);
  assert.equal(dev.rolls()[0].url, "https://other.example/node/v1/rollcall");
});

// ---------------------------------------------------------------- the dashboard, log out, switch wallet
const linked = { ...agreed, wallet: "0xaaaa…aaaa" };

test("only oxva.cloud can talk to the node, and it never gets the key", async () => {
  const n = await boot({ store: linked });
  await n.startup(); await n.settle();
  for (const origin of ["https://evil.example", "http://oxva.cloud", "https://oxva.cloud.evil.example"])
    for (const type of ["status", "logout", "next", "pause"]) assert.deepEqual(await n.page({ type, paused: true }, origin), { ok: false, error: "not allowed" }, `${origin} ${type}`);
  assert.equal(n.store.loggedOut ?? false, false);
  const s = await n.page({ type: "status" });
  assert.deepEqual(Object.keys(s).sort(), ["consent", "loggedOut", "nodeId", "ok", "pubkey", "status", "version", "wallet"]);
  assert.ok(!JSON.stringify(s).includes(n.store.priv.d));
});

test("before Agree and start the page learns only that the node is off", async () => {
  const n = await boot();
  await n.install();
  assert.deepEqual(Object.keys(await n.page({ type: "status" })).sort(), ["consent", "ok", "version"]);
  assert.equal((await n.page({ type: "next" })).ok, false);
  assert.equal(n.calls.length, 0);
});

test("Log out tells Oxva with a signed message, then nothing more is sent", async () => {
  const n = await boot({ store: linked });
  await n.startup(); await n.settle();
  const id = n.store.nodeId;
  await n.send({ type: "logout" });
  assert.equal(JSON.parse(n.posts("unlink")[0].body).act, "unlink");
  assert.ok(n.posts("unlink")[0].headers["x-oxva-sig"]);
  assert.equal(n.store.loggedOut, true);
  assert.equal(n.store.nodeId, id, "the same node comes back on the same wallet");
  const before = n.calls.length;
  n.fireAlarm("rollcall"); await n.settle();
  assert.equal(n.calls.length, before);
});

test("logging out without a connection is finished later", async () => {
  let up = false;
  const n = await boot({ store: linked, unlink: () => { if (!up) throw new Error("down"); return { ok: true }; } });
  await n.startup(); await n.settle();
  await n.send({ type: "logout" });
  assert.equal(n.store.loggedOut, true);
  assert.equal(n.store.unlinkDue, true);
  up = true;
  n.fireAlarm("rollcall"); await n.settle();
  assert.equal(n.store.unlinkDue, false);
});

test("Switch wallet: a new key takes over only after the site has linked it", async () => {
  const n = await boot({ store: linked });
  await n.startup(); await n.settle();
  const old = n.store.nodeId, k = await n.page({ type: "next" });
  assert.notEqual(k.nodeId, old);
  assert.equal((await n.page({ type: "next" })).nodeId, k.nodeId, "asking twice gives the same key");
  await n.page({ type: "linked" });
  assert.equal(n.store.nodeId, old, "not linked yet: the old node keeps working");
  assert.equal(n.posts("unlink").length, 0);
  n.state.status = { linked: true, wallet: "0xbbbb…bbbb" };
  await n.page({ type: "linked" }); await n.settle();
  assert.equal(n.store.nodeId, k.nodeId);
  assert.equal(JSON.parse(n.posts("unlink")[0].body).node, old);
  assert.equal(JSON.parse(n.rolls().at(-1).body).node, k.nodeId);
});

test("the badge warns while the node is offline and clears when it is back", async () => {
  const n = await boot({ store: agreed, server: () => { throw new Error("down"); } });
  await n.startup(); await n.settle();
  assert.equal(n.state.badge, "!");
  assert.equal(n.alarms.get("retry").delayInMinutes, 1);
  n.state.server = () => ({ credited: 600, tasks: [] });
  await n.tick("retry");
  assert.equal(n.state.badge, "");
  assert.equal(n.alarms.has("retry"), false);
});
