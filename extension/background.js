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
async function identity() {
  const s = await get(["priv", "pubkey", "nodeId"]);
  if (s.priv && s.pubkey && s.nodeId) {
    // The project was called "Commons" for its first days in development, with node ids "cmn-…".
    // Nodes from that time keep their key and get the new prefix (the server moved its ids the same way).
    if (s.nodeId.startsWith("cmn-")) { s.nodeId = "oxv-" + s.nodeId.slice(4); await set({ nodeId: s.nodeId }); }
    return s;
  }
  const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const spki = await crypto.subtle.exportKey("spki", kp.publicKey);
  const priv = await crypto.subtle.exportKey("jwk", kp.privateKey);
  const pubkey = b64u(spki);
  const nodeId = "oxv-" + hex(await crypto.subtle.digest("SHA-256", spki)).slice(0, 12);
  await set({ priv, pubkey, nodeId });
  await log(`Node key made: ${nodeId}`);
  return { priv, pubkey, nodeId };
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
      await log(`Task #${t.id} ${t.kind} done in ${ms} ms`, "ok");
    } catch (e) {
      await log(`Task #${t.id} ${t.kind} failed: ${e.message}`, "err");
    }
  }
  const { pending = [], tasksRun = 0, tasksDay } = await get(["pending", "tasksRun", "tasksDay"]);
  const day = new Date().toDateString();
  const n = (tasksDay?.day === day ? tasksDay.n : 0) + done.length;
  await set({ pending: [...pending, ...done].slice(-12), working: false, tasksRun: tasksRun + done.length, tasksDay: { day, n } });
}

// --------------------------------------------------------------- roll call
let busy = false;
async function rollCall(reason = "alarm") {
  if (busy) return;
  busy = true;
  try {
    const { nodeId } = await identity();
    const { pending = [], paused, consent } = await get(["pending", "paused", "consent"]);
    if (paused || !consent) return;
    const ai = await aiOffer();
    const body = JSON.stringify({ node: nodeId, ts: nowS(), version: VERSION, agent: navigator.userAgent.slice(0, 120), results: pending, ...(ai ? { ai } : {}) });
    const sig = await sign(body);
    let r, j;
    try {
      r = await fetch(`${await origin()}/node/v1/rollcall`, { method: "POST", headers: { "content-type": "application/json", "x-oxva-sig": sig }, body });
      j = await r.json().catch(() => ({}));
    } catch {
      await set({ status: "offline" });
      await log("Oxva could not be reached; trying again at the next roll call", "err");
      return;
    }
    if (r.status === 403) {
      await set({ status: "unlinked", stats: null });
      await log(j.error ?? "Not linked yet", "err");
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
  } finally {
    busy = false;
  }
}

async function checkLinked() {
  if (!(await agreed())) return;
  const { nodeId } = await identity();
  try {
    const s = await (await fetch(`${await origin()}/node/v1/status/${nodeId}`)).json();
    if (s.linked) {
      await log(`Linked to ${s.wallet}`, "ok");
      chrome.alarms.clear("link");
      await rollCall("linked");
    } else await set({ status: "unlinked" });
  } catch {
    await set({ status: "offline" });
  }
}

// Turn off: forget the consent, stop every alarm, close Local AI. Nothing is sent until "Agree and start" again.
async function turnOff() {
  await chrome.storage.local.remove(["consent", "pending"]);
  await set({ status: "consent", working: false, stats: null });
  await chrome.alarms.clear("rollcall");
  await chrome.alarms.clear("link");
  await closeAi();
  await offBadge();
  await log("Turned off: no check-ins, no tasks, no AI");
}
// the toolbar icon says OFF while the node is off, so it is visible without opening the popup
async function offBadge() {
  const off = !(await agreed());
  await chrome.action.setBadgeText({ text: off ? "OFF" : "" });
  if (off) await chrome.action.setBadgeBackgroundColor({ color: "#6b6b6b" });
}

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
  if (a.name === "rollcall") rollCall();
  if (a.name === "link") checkLinked();
});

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
      const { pubkey } = await identity();
      const name = msg.name || "Chrome";
      await chrome.tabs.create({ url: `${await origin()}/dashboard?link=${encodeURIComponent(pubkey)}&name=${encodeURIComponent(name)}` });
      chrome.alarms.create("link", { periodInMinutes: LINK_POLL_MIN });
      return { ok: true };
    }
    if (msg.type === "check") {
      // the popup just opened: if it still says "not linked", ask the server now instead of waiting for the next poll
      const { status } = await chrome.storage.local.get("status");
      if (status !== "online" && status !== "paused") await checkLinked();
      return { ok: true };
    }
    if (msg.type === "origin" && DEV) {
      const u = new URL(msg.origin);
      await set({ origin: u.origin, stats: null, status: "unknown" });
      await log(`Server set to ${u.origin}`);
      await rollCall("server changed");
      return { ok: true };
    }
    if (msg.type === "pause") {
      await set({ paused: !!msg.paused, status: msg.paused ? "paused" : "unknown" });
      await log(msg.paused ? "Paused: no roll calls, no tasks" : "Resumed");
      if (!msg.paused) await rollCall("resumed");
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
