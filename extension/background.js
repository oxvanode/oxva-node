// Oxva Node: keeps a node key, answers roll call every 10 minutes, runs the small tasks it is given.
//
// The key is ECDSA P-256 made here; the private half never leaves chrome.storage.local.
// The node id is "oxv-" + the first 12 hex of SHA-256 over the public key (SPKI).
// Every roll call body is signed; the server checks it against the key the owner linked.

import { ORIGIN as DEFAULT_ORIGIN, DEV } from "./config.js";

const VERSION = chrome.runtime.getManifest().version;
const ROLL_MIN = 10;
const LINK_POLL_MIN = 1;
const LOG_MAX = 40;
// Local AI (opt-in): the one model this build runs, and how long the person must be away first
const AI_MODEL_ID = "Xenova/all-MiniLM-L6-v2@q8";
const AI_IDLE_SEC = 120;
// tasks may only reach these hosts; anything else is refused here, whatever the server says
const TASK_HOSTS = [/^robinhood\.drpc\.org$/, /\.chain\.robinhood\.com$/];

const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
const nowS = () => Math.floor(Date.now() / 1000);

async function get(keys) { return chrome.storage.local.get(keys); }
async function set(obj) { return chrome.storage.local.set(obj); }

async function log(text, kind = "") {
  const { logs = [] } = await get("logs");
  logs.push({ t: Date.now(), text, kind });
  await set({ logs: logs.slice(-LOG_MAX) });
}

// ---------------------------------------------------------------- identity
async function makeKey() {
  const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const spki = await crypto.subtle.exportKey("spki", kp.publicKey);
  const priv = await crypto.subtle.exportKey("jwk", kp.privateKey);
  return { priv, pubkey: b64u(spki), nodeId: "oxv-" + hex(await crypto.subtle.digest("SHA-256", spki)).slice(0, 12) };
}

async function identity() {
  const s = await get(["priv", "pubkey", "nodeId"]);
  if (s.priv && s.pubkey && s.nodeId) {
    // Node ids from the internal test build used the "cmn-" prefix. Those nodes keep their key
    // and get the current prefix (the server moved its ids the same way).
    if (s.nodeId.startsWith("cmn-")) { s.nodeId = "oxv-" + s.nodeId.slice(4); await set({ nodeId: s.nodeId }); }
    return s;
  }
  const k = await makeKey();
  await set(k);
  await log(`Node key made: ${k.nodeId}`);
  return k;
}

async function sign(body) {
  const { priv } = await identity();
  const key = await crypto.subtle.importKey("jwk", priv, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  return b64u(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, new TextEncoder().encode(body)));
}

async function origin() {
  if (!DEV) return DEFAULT_ORIGIN;
  const { origin } = await get("origin");
  return origin || DEFAULT_ORIGIN;
}

// A signed message other than the roll call: "results", "summary" or "unlink". The purpose is inside the signature.
async function signedPost(act, extra = {}) {
  const { nodeId } = await identity();
  const body = JSON.stringify({ node: nodeId, ts: nowS(), act, ...extra });
  const r = await fetch(`${await origin()}/node/v1/${act}`, { method: "POST", headers: { "content-type": "application/json", "x-oxva-sig": await sign(body) }, body, signal: AbortSignal.timeout(15_000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error ?? `HTTP ${r.status}`), { status: r.status });
  return j;
}

// what the popup shows about the wallet this node works for
async function refreshSummary() {
  try {
    const { nodeId } = await identity();
    const summary = await signedPost("summary");
    if ((await identity()).nodeId !== nodeId) return; // the node changed wallet meanwhile
    await set({ summary: { ...summary, nodeId }, wallet: summary.node.wallet });
  } catch { /* the last one stays, with its time */ }
}

// nothing is sent to Oxva until the person has read what is shared and pressed "Agree and start"
async function agreed() {
  return !!(await get("consent")).consent;
}

// ------------------------------------------------------------------- tasks
// Every task is a read-only JSON-RPC call to Robinhood Chain. Tasks arrive as data (a host and a
// block height), never as code; only the two methods below can be called, only on allowed hosts.
async function rpc(url, method, params) {
  const u = new URL(url);
  if (u.protocol !== "https:" || !TASK_HOSTS.some((re) => re.test(u.hostname))) throw new Error(`host not allowed: ${u.hostname}`);
  const r = await fetch(u, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    signal: AbortSignal.timeout(10_000),
  });
  const j = await r.json();
  if (j.result === undefined || j.result === null) throw new Error("no result");
  return j.result;
}

async function runHead(t) {
  if (t.method !== "eth_blockNumber") throw new Error(`method not allowed: ${t.method}`);
  const h = await rpc(t.url, "eth_blockNumber", []);
  if (typeof h !== "string") throw new Error("bad result");
  return h;
}

async function runBlock(t) {
  if (!/^0x[0-9a-f]{1,12}$/i.test(String(t.height))) throw new Error("bad height");
  const b = await rpc(t.url, "eth_getBlockByNumber", [t.height, false]);
  if (typeof b?.hash !== "string") throw new Error("bad result");
  return b.hash;
}

// ---------------------------------------------------------------- local AI
// The model runs in an offscreen page (ai.html) that exists only while there is AI work or a download.
const AI_DIM = 384;
function packVec(v) {
  const b = new DataView(new ArrayBuffer(AI_DIM * 2));
  for (let i = 0; i < AI_DIM; i++) b.setInt16(i * 2, Math.max(-32767, Math.min(32767, Math.round(v[i] * 32767))), true);
  return btoa(String.fromCharCode(...new Uint8Array(b.buffer)));
}

async function openAi() {
  if (await chrome.offscreen.hasDocument?.()) return;
  try {
    await chrome.offscreen.createDocument({ url: "ai.html", reasons: ["WORKERS"], justification: "Run the opt-in Local AI model on this computer" });
  } catch (e) {
    if (!/single offscreen/i.test(e.message)) throw e;
  }
}
async function closeAi() {
  try { if (await chrome.offscreen.hasDocument?.()) await chrome.offscreen.closeDocument(); } catch {}
}
function askAi(msg, ms = 180_000) {
  return Promise.race([
    chrome.runtime.sendMessage({ target: "ai", ...msg }),
    new Promise((_, bad) => setTimeout(() => bad(new Error("the model took too long")), ms)),
  ]).then((r) => { if (!r?.ok) throw new Error(r?.error ?? "no answer from the model"); return r; });
}

// download (first time) and test the model; on success roll calls start saying the node can take AI work
async function prepareAi() {
  await set({ aiState: { status: "loading", pct: 0 } });
  await log("Local AI: getting the model ready");
  try {
    await openAi();
    const r = await askAi({ type: "load", origin: await origin() });
    await set({ aiState: { status: "ready", backend: r.backend, at: Date.now() } });
    await log(`Local AI ready (${r.backend === "webgpu" ? "WebGPU" : "CPU"})`, "ok");
  } catch (e) {
    await set({ aiState: { status: "error", error: e.message } });
    await log(`Local AI could not start: ${e.message}`, "err");
  } finally {
    await closeAi();
  }
}

// what the roll call says about Local AI: nothing unless it is on, ready, and (by default) the person is away
async function aiOffer() {
  const { aiOn, aiState, aiAnyTime } = await get(["aiOn", "aiState", "aiAnyTime"]);
  if (!aiOn || aiState?.status !== "ready") return null;
  if (!aiAnyTime && (await chrome.idle.queryState(AI_IDLE_SEC)) === "active") return null;
  return { model: AI_MODEL_ID, backend: aiState.backend };
}

async function runEmbeds(tasks) {
  const ok = tasks.filter((t) => t.model === AI_MODEL_ID && typeof t.text === "string" && t.text.length <= 1000);
  if (!ok.length) return [];
  try {
    await openAi();
    const r = await askAi({ type: "embed", origin: await origin(), texts: ok.map((t) => t.text) });
    const per = Math.round(r.ms / ok.length);
    await log(`Local AI: ${ok.length} text${ok.length > 1 ? "s" : ""} embedded in ${r.ms} ms`, "ok");
    const { aiRun = 0, aiOn } = await get(["aiRun", "aiOn"]);
    await set({ aiRun: aiRun + ok.length, ...(aiOn ? { aiState: { status: "ready", backend: r.backend, at: Date.now() } } : {}) });
    return ok.map((t, i) => ({ task: t.id, result: packVec(r.vectors[i]), latencyMs: per }));
  } catch (e) {
    await log(`Local AI task failed: ${e.message}`, "err");
    return [];
  } finally {
    await closeAi();
  }
}

async function runTasks(tasks) {
  if (!tasks?.length) return;
  await set({ working: true });
  const done = await runEmbeds(tasks.filter((t) => t.kind === "embed"));
  for (const t of tasks.filter((t) => t.kind !== "embed")) {
    const t0 = performance.now();
    try {
      const result = t.kind === "rpc" ? await runHead(t) : t.kind === "block" ? await runBlock(t) : null;
      if (result === null) continue;
      const ms = Math.round(performance.now() - t0);
      done.push({ task: t.id, result, latencyMs: ms });
      await log(`${t.kind === "rpc" ? "Read the latest block" : `Read block ${parseInt(t.height, 16).toLocaleString("en-US")}`} in ${ms} ms`, "ok");
    } catch (e) {
      await log(`Could not read ${t.kind === "rpc" ? "the latest block" : "a block"}: ${e.message}`, "err");
    }
  }
  const { pending = [], tasksRun = 0, tasksDay } = await get(["pending", "tasksRun", "tasksDay"]);
  const day = new Date().toDateString();
  const n = (tasksDay?.day === day ? tasksDay.n : 0) + done.length;
  await set({ pending: [...pending, ...done].slice(-12), working: false, tasksRun: tasksRun + done.length, tasksDay: { day, n } });
  await sendAnswers();
}

// Send answers right away, so a check is confirmed in minutes. What cannot be sent waits for the next roll call.
async function sendAnswers() {
  const { pending = [] } = await get("pending");
  if (!pending.length) return;
  try {
    const results = pending.slice(0, 10);
    const r = await signedPost("results", { results });
    const sent = new Set(results.map((x) => x.task));
    const { pending: left = [], stats } = await get(["pending", "stats"]);
    await set({ pending: left.filter((x) => !sent.has(x.task)), ...(stats ? { stats: { ...stats, points: r.points } } : {}) });
  } catch { /* next roll call */ }
}

// --------------------------------------------------------------- roll call
let busy = false;
async function rollCall(reason = "alarm") {
  if (busy) return;
  busy = true;
  try {
    const { nodeId } = await identity();
    const { pending = [], paused, consent, loggedOut } = await get(["pending", "paused", "consent", "loggedOut"]);
    if (paused || !consent || loggedOut) return;
    const ai = await aiOffer();
    const body = JSON.stringify({ node: nodeId, ts: nowS(), version: VERSION, agent: navigator.userAgent.slice(0, 120), results: pending, ...(ai ? { ai } : {}) });
    const sig = await sign(body);
    let r, j;
    try {
      r = await fetch(`${await origin()}/node/v1/rollcall`, { method: "POST", headers: { "content-type": "application/json", "x-oxva-sig": sig }, body });
      j = await r.json().catch(() => ({}));
    } catch {
      await set({ status: "offline" });
      await log("Oxva could not be reached; trying again in a minute", "err");
      chrome.alarms.create("retry", { delayInMinutes: 1 });
      return;
    }
    if (r.status === 403) {
      await set({ status: "unlinked", stats: null, summary: null, wallet: null });
      await log(/retired/.test(j.error ?? "") ? "This node was logged out from the dashboard" : "Not linked to a wallet yet", "err");
      chrome.alarms.create("link", { periodInMinutes: LINK_POLL_MIN });
      return;
    }
    if (!r.ok) {
      await set({ status: "error" });
      await log(j.error ?? `Roll call failed (${r.status})`, "err");
      return;
    }
    chrome.alarms.clear("link");
    if (!(await agreed())) return;
    await set({ status: "online", pending: [], stats: { ...j, at: nowS() } });
    const mins = Math.round(j.credited / 60);
    await log(j.credited ? `Roll call: +${mins} min counted` : j.note === "shared-ip" ? "Roll call: another node on this connection already counted" :
      j.note === "datacenter" ? "Roll call: server connections earn no time" : `Roll call: clock started (${reason})`, j.credited ? "ok" : "");
    await runTasks(j.tasks);
    await refreshSummary();
  } finally {
    busy = false;
  }
}

async function checkLinked() {
  if (!(await agreed())) return;
  if ((await get("unlinkDue")).unlinkDue) return logOut(); // logged out while Oxva was out of reach: say so now
  const { nodeId } = await identity();
  try {
    const s = await (await fetch(`${await origin()}/node/v1/status/${nodeId}`)).json();
    if (s.linked) {
      await set({ wallet: s.wallet, loggedOut: false });
      await log(`Linked to ${s.wallet}`, "ok");
      chrome.alarms.clear("link");
      await rollCall("linked");
    } else await set({ status: "unlinked", wallet: null });
  } catch {
    await set({ status: "offline" });
  }
}

// ------------------------------------------------------------- log out, switch wallet
// Log out: the node leaves its wallet and stops. Hours and points already counted stay with that wallet.
// The key is kept, so logging in again with the same wallet continues the same node.
// a check-in under way signs with the current key: let it finish before the key or the wallet changes
async function idle(ms = 20_000) { for (const t = Date.now(); busy && Date.now() - t < ms;) await new Promise((r) => setTimeout(r, 150)); }

async function logOut() {
  await idle();
  await chrome.alarms.clear("link");
  await chrome.alarms.clear("retry");
  let told = true;
  try { await signedPost("unlink"); } catch (e) { told = e.status === 403; }
  await set({ loggedOut: true, unlinkDue: !told, status: "unlinked", stats: null, summary: null, wallet: null, pending: [], next: null });
  await log(told ? "Logged out: no check-ins, no tasks" : "Logged out here; Oxva will be told when it can be reached", told ? "" : "err");
}

// Switch wallet: a node's hours belong to one wallet, so the new wallet gets a new node key. The new key waits in
// `next` until the site has linked it; only then does the old node log out. If linking fails, nothing changes.
async function nextKey() {
  let { next } = await get("next");
  if (!next) { next = await makeKey(); await set({ next }); }
  return next;
}
async function takeNext() {
  const { next, wallet } = await get(["next", "wallet"]);
  if (!next) return false;
  const s = await (await fetch(`${await origin()}/node/v1/status/${next.nodeId}`)).json();
  if (!s.linked) return false;
  await idle();
  try { await signedPost("unlink"); } catch (e) { if (e.status !== 403) throw new Error("Oxva could not be reached. Try again."); }
  await set({ ...next, next: null, stats: null, summary: null, pending: [], wallet: s.wallet, loggedOut: false, unlinkDue: false, status: "unknown" });
  await log(wallet ? `Switched from ${wallet} to ${s.wallet}` : `Linked to ${s.wallet}`, "ok");
  chrome.alarms.clear("link");
  return true;
}

async function siteUrl(page, more = {}) {
  const { pubkey } = await identity();
  const info = await chrome.runtime.getPlatformInfo().catch(() => null);
  const os = { mac: "macOS", win: "Windows", linux: "Linux", cros: "ChromeOS" }[info?.os];
  return `${await origin()}${page}?${new URLSearchParams({ link: pubkey, name: os ? `Chrome on ${os}` : "Chrome", ext: chrome.runtime.id, ...more })}`;
}

// Turn off: forget the consent, stop every alarm, close Local AI. Nothing is sent until "Agree and start" again.
async function turnOff() {
  await chrome.storage.local.remove(["consent", "pending"]);
  await set({ status: "consent", working: false, stats: null });
  await chrome.alarms.clear("rollcall");
  await chrome.alarms.clear("link");
  await chrome.alarms.clear("retry");
  await closeAi();
  await offBadge();
  await log("Turned off: no check-ins, no tasks, no AI");
}
// the toolbar icon says OFF while the node is off, so it is visible without opening the popup
async function offBadge() {
  const { consent, paused, status } = await get(["consent", "paused", "status"]);
  const off = !consent, bad = !off && !paused && ["offline", "error", "unlinked"].includes(status);
  await chrome.action.setBadgeText({ text: off ? "OFF" : bad ? "!" : "" });
  if (off || bad) await chrome.action.setBadgeBackgroundColor({ color: off ? "#6b6b6b" : "#e2571a" });
  if (bad) await chrome.action.setBadgeTextColor({ color: "#ffffff" });
  await chrome.action.setTitle({ title: bad ? `Oxva Node: ${status === "unlinked" ? "not linked to a wallet" : "offline"}` : "Oxva Node" });
}
// "!" while the node needs the person: offline or not linked
chrome.storage.onChanged.addListener((c) => { if (c.status || c.paused || c.consent) offBadge(); });

function schedule() {
  chrome.alarms.create("rollcall", { periodInMinutes: ROLL_MIN, delayInMinutes: ROLL_MIN });
}

chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  await identity();
  await offBadge();
  if (await agreed()) { schedule(); await rollCall("updated"); }
  else {
    await set({ status: "consent" });
    if (reason === "install") chrome.tabs.create({ url: chrome.runtime.getURL("welcome.html") });
  }
});
chrome.runtime.onStartup.addListener(async () => {
  await offBadge();
  if (!(await agreed())) return;
  schedule();
  await rollCall("browser started");
});
chrome.alarms.onAlarm.addListener((a) => {
  if (a.name === "rollcall") get("unlinkDue").then(({ unlinkDue }) => (unlinkDue ? logOut() : rollCall()));
  if (a.name === "retry") rollCall("retry");
  if (a.name === "link") checkLinked();
});

// The dashboard on the Oxva site (and no other page) may see this node and manage it. It never gets the key.
chrome.runtime.onMessageExternal.addListener((msg, sender, reply) => {
  (async () => {
    if (new URL(sender.origin ?? sender.url).origin !== await origin()) return { ok: false, error: "not allowed" };
    const on = await agreed();
    const view = async () => {
      const s = await get(["nodeId", "pubkey", "status", "paused", "wallet", "loggedOut"]);
      return { ok: true, version: VERSION, consent: on, ...(on ? { nodeId: s.nodeId, pubkey: s.pubkey, status: s.paused ? "paused" : s.status ?? "unknown", wallet: s.wallet ?? null, loggedOut: !!s.loggedOut } : {}) };
    };
    if (msg?.type === "status") return view();
    if (!on) return { ok: false, error: "Open Oxva Node and press Agree and start first." };
    if (msg.type === "next") { const k = await nextKey(); return { ok: true, pubkey: k.pubkey, nodeId: k.nodeId }; }
    if (msg.type === "linked") { if (await takeNext()) rollCall("linked"); else await checkLinked(); return view(); }
    if (msg.type === "logout") { await logOut(); return view(); }
    if (msg.type === "pause") { await setPaused(!!msg.paused); return view(); }
    return { ok: false, error: "unknown request" };
  })().then(reply, (e) => reply({ ok: false, error: e.message }));
  return true;
});

async function setPaused(paused) {
  await set({ paused, status: paused ? "paused" : "unknown" });
  await log(paused ? "Paused: no roll calls, no tasks" : "Resumed");
  if (!paused) await rollCall("resumed");
}

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg?.target === "ai") return; // meant for the offscreen page
  if (msg?.type === "ai-progress") {
    // only the first download shows progress; reopening the cached model must not hide "ready"
    get("aiState").then(({ aiState }) => { if (aiState?.status === "loading") set({ aiState: { status: "loading", pct: msg.pct } }); });
    return;
  }
  (async () => {
    if (msg.type === "consent") {
      if (msg.agree) {
        await set({ consent: { at: Date.now(), version: VERSION }, status: "unknown", paused: false });
        await log("You agreed; the node is on");
        schedule();
        await offBadge();
        await rollCall("agreed");
      } else await turnOff();
      return { ok: true };
    }
    if (!(await agreed())) return { ok: false, error: "consent first" };
    if (msg.type === "link") {
      // switching opens the same page and asks which wallet; the node keeps working until the new one is linked
      await chrome.tabs.create({ url: await siteUrl("/dashboard", msg.switch ? { switch: "1" } : {}) });
      if (!msg.switch) chrome.alarms.create("link", { periodInMinutes: LINK_POLL_MIN });
      return { ok: true };
    }
    if (msg.type === "logout") { await logOut(); return { ok: true }; }
    if (msg.type === "check") {
      // the popup just opened: if it still says "not linked", ask the server now instead of waiting for the next poll
      const { status } = await chrome.storage.local.get("status");
      if (status !== "online" && status !== "paused") await checkLinked();
      else await refreshSummary();
      return { ok: true };
    }
    if (msg.type === "origin" && DEV) {
      const u = new URL(msg.origin);
      await set({ origin: u.origin, stats: null, summary: null, wallet: null, status: "unknown" });
      await log(`Server set to ${u.origin}`);
      await rollCall("server changed");
      return { ok: true };
    }
    if (msg.type === "pause") {
      await setPaused(!!msg.paused);
      return { ok: true };
    }
    if (msg.type === "ai") {
      if ("anyTime" in msg) await set({ aiAnyTime: !!msg.anyTime });
      if ("on" in msg) {
        await set({ aiOn: !!msg.on, ...(msg.on ? {} : { aiState: { status: "off" } }) });
        await log(msg.on ? "Local AI turned on" : "Local AI turned off");
        if (msg.on) prepareAi();
        else await closeAi();
      }
      return { ok: true };
    }
    if (msg.type === "now") {
      await rollCall("by hand");
      return { ok: true };
    }
    return { ok: false };
  })().then(reply, (e) => reply({ ok: false, error: e.message }));
  return true;
});
