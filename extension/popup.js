import { ORIGIN as DEFAULT_ORIGIN, DEV } from "./config.js";
import { mountConsent } from "./consent.js";

const $ = (id) => document.getElementById(id);
const send = (m) => chrome.runtime.sendMessage(m);
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

function hm(sec) {
  sec = Math.max(0, Math.floor(sec || 0));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
  return h ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}m`;
}
const mmss = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}m ${String(s % 60).padStart(2, "0")}s`;
};
const n0 = (n) => Number(n).toLocaleString("en-US");
const clock = (t) => new Date(t).toTimeString().slice(0, 8);

const STATUS = {
  online: ["Online", "on"], unlinked: ["Not linked", ""], offline: ["Offline", "bad"], error: ["Error", "bad"],
  paused: ["Paused", ""], unknown: ["Starting", ""], consent: ["Off", ""],
};

// ---------------------------------------------------------------- the mark: ten nodes around one
const DOTS = [];
{
  let h = "";
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 10;
    h += `<circle cx="${(50 + 31 * Math.cos(a)).toFixed(2)}" cy="${(50 + 31 * Math.sin(a)).toFixed(2)}" r="6.2" fill="currentColor"/>`;
  }
  $("mark").innerHTML = h + `<circle cx="50" cy="50" r="12" fill="currentColor"/>`;
  DOTS.push(...$("mark").querySelectorAll("circle"));
  DOTS.pop();
}
let lit = -1;
function light(i) {
  if (i === lit) return;
  if (lit >= 0) DOTS[lit].classList.remove("lit");
  lit = i;
  if (i >= 0) DOTS[i].classList.add("lit");
}

// ---------------------------------------------------------------- numbers that count up, and bump when they change
const shown = {};
function setNum(id, value, fmt) {
  const el = $(id);
  if (value == null) { el.textContent = "—"; shown[id] = null; return; }
  const from = shown[id];
  shown[id] = value;
  if (from === value) return;
  if (from == null && !still && value > 0) {
    const t0 = performance.now(), dur = 900;
    const step = (t) => {
      const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = fmt(value * e);
      if (k < 1 && shown[id] === value) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    return;
  }
  el.textContent = fmt(value);
  if (from != null) { el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump"); }
}
function gain(n) {
  if (!(n > 0)) return;
  const g = $("gain");
  g.textContent = `+${n0(n)}`;
  g.classList.remove("go"); void g.offsetWidth; g.classList.add("go");
}

// ---------------------------------------------------------------- state
let s = {};
let firstLoad = true;
let lastLog = null;
async function load() {
  s = await chrome.storage.local.get(null);
  const origin = (DEV && s.origin) || DEFAULT_ORIGIN;
  const off = !s.consent;
  $("app").hidden = off;
  $("consent").hidden = !off;
  if (off && !$("consent").childElementCount) {
    mountConsent($("consent"), (ok) => { if (!ok) window.close(); });
    // a node that ran before and was turned off says so plainly, above the terms
    if (s.nodeId && (s.logs ?? []).length) $("consent").insertAdjacentHTML("afterbegin", `<p class="offnote"><b>The node is off.</b> No check-ins, no tasks, no AI. Press Agree and start to turn it back on.</p>`);
  }
  $("srvbox").hidden = off || !DEV;
  $("privacy").href = `${DEFAULT_ORIGIN}/privacy`;

  const [label, cls] = off ? STATUS.consent : s.working ? ["Working", "work"] : s.paused ? STATUS.paused : STATUS[s.status] ?? STATUS.unknown;
  $("st").className = `pill ${cls}`;
  $("st").querySelector("b").textContent = label;
  $("nid").textContent = s.nodeId ?? "—";

  const st = s.stats;
  setNum("today", st ? st.todaySec : null, hm);
  setNum("total", st ? st.totalSec : null, hm);
  const pts = st ? Number(st.points) : null;
  if (pts != null && shown.pts != null && pts > shown.pts) gain(pts - shown.pts);
  else if (pts != null && firstLoad && s.seenPts != null && pts > s.seenPts) setTimeout(() => gain(pts - s.seenPts), 700);
  setNum("pts", pts, (v) => n0(Math.round(v)));
  if (pts != null && pts !== s.seenPts) chrome.storage.local.set({ seenPts: pts });
  const day = new Date().toDateString();
  setNum("tasks", st ? (s.tasksDay?.day === day ? s.tasksDay.n : 0) : null, (v) => n0(Math.round(v)));

  $("link").hidden = s.status !== "unlinked";
  $("dash").hidden = s.status === "unlinked";
  $("dash").href = `${origin}/dashboard`;
  $("pause").textContent = s.paused ? "Resume" : "Pause";
  if (document.activeElement !== $("origin")) $("origin").value = origin;

  const ai = s.aiState ?? { status: "off" };
  $("aion").checked = !!s.aiOn;
  $("aiwhen").hidden = !s.aiOn;
  $("aiany").checked = !!s.aiAnyTime;
  $("aibar").hidden = !(s.aiOn && ai.status === "loading");
  $("aibar").querySelector("i").style.width = `${ai.pct ?? 0}%`;
  $("aidot").className = `ai-dot ${!s.aiOn ? "" : ai.status === "ready" ? "on" : ai.status === "error" ? "bad" : "load"}`;
  $("aitxt").textContent = !s.aiOn ? "Off. Runs a 23 MB open model on this computer while you're away. It never opens AI accounts or pages."
    : ai.status === "loading" ? `Getting the model ready… ${ai.pct ?? 0}%`
    : ai.status === "ready" ? `Ready on ${ai.backend === "webgpu" ? "WebGPU" : "CPU"} · ${n0(s.aiRun ?? 0)} AI tasks run${s.aiAnyTime ? "" : " · works while you're away"}`
    : ai.status === "error" ? `Could not start: ${ai.error ?? "unknown error"}. Turn it off and on to try again.`
    : "Starting…";

  const logs = (s.logs ?? []).slice().reverse();
  $("log").innerHTML = "";
  if (!logs.length) $("log").innerHTML = `<li class="none">Nothing yet.</li>`;
  for (const l of logs) {
    const li = document.createElement("li");
    li.className = l.kind;
    const t = document.createElement("time");
    t.textContent = clock(l.t);
    const sp = document.createElement("span");
    sp.textContent = l.text;
    li.append(t, sp);
    $("log").append(li);
  }
  const top = logs[0];
  const key = top ? `${top.t}${top.text}` : "";
  if (key !== lastLog) {
    $("last").textContent = top ? `${clock(top.t)}  ${top.text}` : "Nothing yet.";
    if (lastLog !== null) { $("last").classList.remove("new"); void $("last").offsetWidth; $("last").classList.add("new"); }
    lastLog = key;
  }
  firstLoad = false;
  await readAlarm();
}

// ---------------------------------------------------------------- the ring: fills toward the next roll call
const R = 62, C = 2 * Math.PI * R;
let due = 0, period = 600000;
async function readAlarm() {
  const a = await chrome.alarms.get("rollcall");
  due = a ? a.scheduledTime : 0;
  if (a?.periodInMinutes) period = a.periodInMinutes * 60000;
}
const t0 = performance.now();
let shownP = 0;
function frame(now) {
  const ring = $("ring");
  const counting = !!s.consent && !s.paused && s.status !== "unlinked" && due > 0;
  const left = due - Date.now();
  const busy = counting && (s.working || left <= 0);
  ring.classList.toggle("busy", busy);
  ring.classList.toggle("live", counting && !busy);
  $("ringk").textContent = s.paused ? "Paused" : s.status === "unlinked" ? "Not linked" : "Next roll call";
  $("next").textContent = busy ? (s.working ? "Working" : "Checking in") : counting ? mmss(left) : "—";

  const target = counting ? Math.min(1, Math.max(0, 1 - left / period)) : 0;
  // ease in from empty when the popup opens, then follow the clock exactly
  const intro = still ? 1 : Math.min(1, (now - t0) / 1100);
  shownP = intro < 1 ? target * (1 - Math.pow(1 - intro, 3)) : target;
  $("arc").style.strokeDashoffset = String(C * (1 - shownP));
  const a = shownP * 2 * Math.PI;
  $("head").setAttribute("cx", (70 + R * Math.cos(a)).toFixed(2));
  $("head").setAttribute("cy", (70 + R * Math.sin(a)).toFixed(2));

  // the mark: one node lights as the ten minutes pass; while working they take turns quickly
  if (busy && !still) light(Math.floor(now / 110) % 10);
  else light(counting && s.status === "online" ? Math.min(9, Math.floor(shownP * 10)) : -1);
  requestAnimationFrame(frame);
}

$("link").addEventListener("click", () => send({ type: "link", name: navigator.userAgentData?.platform ? `Chrome on ${navigator.userAgentData.platform}` : "Chrome" }));
$("pause").addEventListener("click", () => send({ type: "pause", paused: !s.paused }));
$("aion").addEventListener("change", (e) => send({ type: "ai", on: e.target.checked }));
$("aiany").addEventListener("change", (e) => send({ type: "ai", anyTime: e.target.checked }));
$("revoke").addEventListener("click", async () => {
  $("revoke").disabled = true;
  const r = await send({ type: "consent", agree: false }).catch((e) => ({ ok: false, error: e.message }));
  $("revoke").disabled = false;
  if (!r?.ok) { $("last").textContent = `Could not turn off: ${r?.error ?? "no answer"}. Try again.`; return; }
  load();
});
$("srv").addEventListener("submit", async (e) => {
  e.preventDefault();
  await send({ type: "origin", origin: $("origin").value.trim() });
});
chrome.storage.onChanged.addListener(load);
send({ type: "check" }).catch(() => {});
load().then(() => requestAnimationFrame(frame));
setInterval(readAlarm, 5000);
