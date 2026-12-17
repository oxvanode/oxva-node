// Runs the real extension/background.js in Node with a fake `chrome` and a fake network.
// No packages and no real requests: any address a test did not set up throws.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const EXT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "extension");
export const ORIGIN = "https://oxva.cloud";
export const RPC = "https://robinhood.drpc.org/";

const event = () => { const fns = []; return { addListener: (f) => fns.push(f), fire: (...a) => Promise.all(fns.map((f) => f(...a))), fns }; };
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

// opts.store: what is already in chrome.storage.local      opts.server(body): the roll call answer, or a Response
// opts.rpc(method, params): the chain's answer             opts.dev: use the dev build's config
export async function boot(opts = {}) {
  const store = structuredClone(opts.store ?? {}), alarms = new Map(), calls = [], tabs = [], ai = { open: false, asked: [] };
  const on = { installed: event(), startup: event(), alarm: event(), message: event(), external: event(), changed: event() };
  const state = { idle: "idle", badge: "", server: opts.server ?? (() => ({ credited: 600, points: 10, tasks: [] })), rpc: opts.rpc ?? (() => "0x1"), status: opts.status ?? { linked: false } };

  globalThis.chrome = {
    runtime: {
      id: "hfggckmdgiopmhhcminpeplloijbcinb", getPlatformInfo: async () => ({ os: "mac" }),
      getManifest: () => JSON.parse(fs.readFileSync(path.join(EXT, "manifest.json"), "utf8")),
      getURL: (p) => `chrome-extension://test/${p}`,
      onInstalled: on.installed, onStartup: on.startup, onMessage: on.message, onMessageExternal: on.external,
      sendMessage: async (m) => {
        ai.asked.push(m);
        return m.type === "embed" ? { ok: true, backend: "wasm", ms: 8, vectors: m.texts.map(() => Array(384).fill(0.5)) } : { ok: true, backend: "wasm" };
      },
    },
    storage: { onChanged: on.changed, local: {
      get: async (k) => structuredClone(k == null ? store : Object.fromEntries([k].flat().filter((x) => x in store).map((x) => [x, store[x]]))),
      set: async (o) => { Object.assign(store, structuredClone(o)); on.changed.fire(Object.fromEntries(Object.keys(o).map((k) => [k, { newValue: o[k] }]))); },
      remove: async (k) => { for (const x of [k].flat()) delete store[x]; },
    } },
    alarms: { create: (n, o) => alarms.set(n, o), clear: async (n) => alarms.delete(n), onAlarm: on.alarm },
    action: { setBadgeText: async ({ text }) => { state.badge = text; }, setBadgeBackgroundColor: async () => {}, setBadgeTextColor: async () => {}, setTitle: async () => {} },
    tabs: { create: async (t) => { tabs.push(t.url); } },
    idle: { queryState: async () => state.idle },
    offscreen: { hasDocument: async () => ai.open, createDocument: async () => { ai.open = true; }, closeDocument: async () => { ai.open = false; } },
  };
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(url), c = { url: u.href, method: init.method ?? "GET", headers: init.headers ?? {}, body: init.body ?? "" };
    calls.push(c);
    if (u.pathname === "/node/v1/rollcall") { const a = await state.server(JSON.parse(c.body)); return a instanceof Response ? a : json(a); }
    if (/^\/node\/v1\/(results|summary|unlink)$/.test(u.pathname)) { const a = await (opts[u.pathname.slice(9)] ?? (() => ({ ok: true })))(JSON.parse(c.body)); return a instanceof Response ? a : json(a); }
    if (u.pathname.startsWith("/node/v1/status/")) return json(state.status);
    if (u.href === RPC) { const q = JSON.parse(c.body); return json({ jsonrpc: "2.0", id: 1, result: await state.rpc(q.method, q.params) }); }
    throw new Error(`unexpected request: ${u.href}`);
  };

  // a fresh copy per test, so no state leaks between tests
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "oxva-test-"));
  fs.copyFileSync(path.join(EXT, "background.js"), path.join(dir, "background.js"));
  fs.writeFileSync(path.join(dir, "package.json"), '{"type":"module"}');
  fs.writeFileSync(path.join(dir, "config.js"), `export const ORIGIN = "${ORIGIN}";\nexport const DEV = ${!!opts.dev};\n`);
  await import(pathToFileURL(path.join(dir, "background.js")));
  fs.rmSync(dir, { recursive: true, force: true });

  const send = (msg) => new Promise((ok) => { for (const f of on.message.fns) f(msg, {}, ok); });
  // what a web page can do: the answer, or null when the extension stays silent
  const page = (msg, origin = ORIGIN) => Promise.race([new Promise((ok) => { for (const f of on.external.fns) f(msg, { origin, url: origin + "/dashboard" }, ok); }), new Promise((ok) => setTimeout(() => ok(null), 400))]);
  const posts = (what) => calls.filter((c) => c.url.endsWith("/node/v1/" + what));
  const rolls = () => calls.filter((c) => c.url.endsWith("/node/v1/rollcall"));
  const until = async (test, what) => { for (let i = 0; i < 400; i++) { if (await test()) return; await new Promise((r) => setTimeout(r, 5)); } throw new Error(`timed out waiting for ${what}`); };
  // like Chrome, an alarm without a period is gone once it has rung
  const ring = (name) => { if (alarms.has(name) && !alarms.get(name).periodInMinutes) alarms.delete(name); return on.alarm.fire({ name }); };
  // the alarm handler does not return its promise, so wait for the roll call it starts to be finished
  const tick = async (name = "rollcall") => { const n = rolls().length; ring(name); await until(() => rolls().length > n, "a roll call"); await settle(); };
  const settle = async () => { let last = ""; await until(async () => { await new Promise((r) => setTimeout(r, 15)); const now = JSON.stringify([store, calls.length]); const same = now === last && !store.working; last = now; return same; }, "the node to settle"); };
  return { store, alarms, calls, tabs, ai, state, send, page, posts, rolls, tick, settle, install: () => on.installed.fire({ reason: "install" }), startup: () => on.startup.fire(), fireAlarm: ring };
}

export const agreed = { consent: { at: 1, version: "test" } };
export { json };
