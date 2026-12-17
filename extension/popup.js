import { ORIGIN as DEFAULT_ORIGIN, DEV } from "./config.js";
import { mountConsent } from "./consent.js";

const $ = (id) => document.getElementById(id);
const send = (m) => chrome.runtime.sendMessage(m);
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const n0 = (n) => Number(n).toLocaleString("en-US");
const n1 = (n) => Number(n).toLocaleString("en-US", { maximumFractionDigits: 1 });
const usd = (n) => "$" + Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const clock = (t) => new Date(t).toTimeString().slice(0, 5);
function hm(sec) {
  sec = Math.max(0, Math.floor(sec || 0));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
  return h ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}m`;
}
const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; };
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

const STATUS = {
  online: ["Online", "on"], unlinked: ["Not linked", "warn"], offline: ["Offline", "bad"], error: ["Error", "bad"],
  paused: ["Paused", ""], unknown: ["Starting", ""], consent: ["Off", ""],
};

// ---------------------------------------------------------------- the mark is the dial: ten nodes around one orange core
const DOTS = [];
{
  let h = "";
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    h += `<circle class="d" cx="${(50 + 40 * Math.cos(a)).toFixed(2)}" cy="${(50 + 40 * Math.sin(a)).toFixed(2)}" r="7.4"/>`;
  }
  $("mark").innerHTML = h + `<circle class="core" cx="50" cy="50" r="15"/>`;
  DOTS.push(...$("mark").querySelectorAll(".d"));
}

// ---------------------------------------------------------------- numbers that count up, and bump when they change
const shown = {};
function setNum(id, value, fmt) {
  const e = $(id);
  if (value == null) { e.textContent = "—"; shown[id] = null; return; }
  const from = shown[id];
  shown[id] = value;
  if (from === value) return;
  if (from == null && !still && value > 0) {
    const t0 = performance.now(), dur = 700;
    const step = (t) => {
      const k = Math.min(1, (t - t0) / dur);
      e.textContent = fmt(value * (1 - Math.pow(1 - k, 3)));
      if (k < 1 && shown[id] === value) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    return;
  }
  e.textContent = fmt(value);
  if (from != null) { e.classList.remove("bump"); void e.offsetWidth; e.classList.add("bump"); }
}
function gain(n) {
  if (!(n > 0)) return;
  const g = $("gain");
  g.textContent = `+${n0(n)}`;
  g.classList.remove("go"); void g.offsetWidth; g.classList.add("go");
}

// ---------------------------------------------------------------- state
let s = {}, firstLoad = true, alertGo = null;
const day = (at) => new Date(at * 1000).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

function rules(m) {
  const ul = $("rules");
  ul.replaceChildren();
  ul.hidden = !m;
  if (!m) return;
  const row = (name, value, ok, logo) => {
    const li = el("li"), l = el("span", "rn");
    if (logo) { const i = el("img"); i.src = /^\//.test(logo) ? originNow() + logo : logo; i.alt = ""; i.width = i.height = 16; i.onerror = () => i.remove(); l.append(i); }
    l.append(name);
    li.append(l, el("span", ok === null ? "rv" : ok ? "rv ok" : "rv no", value));
    ul.append(li);
  };
  const h = m.hold;
  row(`${n0(h.need)} $${h.symbol} held`, h.balance == null ? "Checking" : h.ok ? "Yes" : `${n0(Math.floor(h.balance))}`, h.balance == null ? null : h.ok);
  if (m.snapshot) row(`${day(m.snapshot.at)} snapshot`, m.snapshot.in ? (m.snapshot.taken ? "In" : "Ready") : m.snapshot.taken ? "Missed" : "Not ready", m.snapshot.in);
  const p = m.partner;
  if (p) row(`Partner: ${p.name}`, p.on ? `+${p.boost}% points` : !p.oxvaOk ? `Needs ${n0(p.needOxva)} $OXVA` : p.balance == null ? "Not checked yet" : p.balance < p.need ? `${n0(Math.floor(p.balance))} of ${n0(p.need)} $${p.symbol ?? ""}` : "Boost off", p.on, p.logo);
}

// the one thing that needs the person, in words, with the button that fixes it
function alertOf(m) {
  if (s.paused) return null;
  if (s.status === "unlinked") return s.loggedOut
    ? ["You're logged out", "This node earns nothing until you link a wallet."] : ["Not linked to a wallet", "Link one and the node starts earning."];
  if (s.status === "offline") return ["Oxva can't be reached", "The node tries again every minute. Check your connection."];
  if (s.status === "error") return ["The last check-in failed", [...(s.logs ?? [])].reverse().find((l) => l.kind === "err")?.text ?? "It tries again in ten minutes."];
  if (!m) return null;
  if (m.hold.balance != null && !m.hold.ok) {
    const low = m.hold.balance >= m.hold.need;
    return low ? [`$${m.hold.symbol} found, one more day`, `Monthly USDG counts the lowest balance of the last 24 hours.`]
      : [m.hold.balance > 0 ? `Not enough $${m.hold.symbol} here` : `This wallet holds no $${m.hold.symbol}`, `Points still count. Monthly USDG needs ${n0(m.hold.need)} $${m.hold.symbol} in ${s.wallet}.`, "Switch wallet", () => send({ type: "link", switch: true })];
  }
  return null;
}

function recent(m) {
  const ol = $("recent");
  ol.replaceChildren();
  const rows = (m?.recent ?? []).slice(0, $("alert").hidden ? 2 : 1);
  if (!rows.length) { ol.append(el("li", "none", s.status === "online" ? "The first check arrives with a check-in." : "Nothing yet.")); return; }
  for (const r of rows) {
    const li = el("li"), a = el(r.tx ? "a" : "span", "cw");
    if (r.tx) { a.href = `https://robinhoodchain.blockscout.com/tx/${r.tx}`; a.target = "_blank"; a.title = "Open the transaction"; }
    a.append(el("b", "", r.what), el("span", "mono", r.block ? `#${n0(r.block)}` : clock(r.at * 1000)));
    const t = r.state === "agreed" ? [r.agreed >= 2 ? `${r.agreed} of ${Math.max(r.need, r.agreed)} agree` : "Correct", "ok"] : r.state === "wrong" ? ["Didn't match", "no"] : r.state === "void" ? ["Not enough answers", ""] : [`${Math.min(r.answered, r.need)} of ${r.need} answered`, ""];
    li.append(a, el("span", `rv ${t[1]}`, t[0]));
    ol.append(li);
  }
}

const originNow = () => (DEV && s.origin) || DEFAULT_ORIGIN;
async function load() {
  s = await chrome.storage.local.get(null);
  const off = !s.consent;
  const m = !off && s.summary?.nodeId === s.nodeId ? s.summary : null;
  $("app").hidden = off;
  $("consent").hidden = !off;
  if (off && !$("consent").childElementCount) {
    mountConsent($("consent"), (ok) => { if (!ok) window.close(); });
    // a node that ran before and was turned off says so plainly, above the terms
    if (s.tasksRun > 0) $("consent").insertAdjacentHTML("afterbegin", `<p class="offnote"><b>The node is off.</b> No check-ins, no tasks, no AI. Press Agree and start to turn it back on.</p>`);
  }
  $("privacy").href = `${DEFAULT_ORIGIN}/privacy`;

  const al = off ? null : alertOf(m);
  const st0 = off ? STATUS.consent : s.paused ? STATUS.paused : s.working ? ["Working", "work"] : STATUS[s.status] ?? STATUS.unknown;
  $("st").className = `pill ${st0[1]}`;
  $("st").querySelector("b").textContent = st0[0];
  $("wal").hidden = off || !s.wallet;
  $("wname").textContent = s.wallet ?? "";
  if (!s.wallet) { closeMenu(); $("ask").hidden = true; }
  $("nid").textContent = s.nodeId ?? "—";

  $("alert").hidden = !al;
  if (al) { $("alt").textContent = al[0]; $("alp").textContent = al[1]; $("alb").hidden = !al[2]; $("alb").textContent = al[2] ?? ""; alertGo = al[3] ?? null; }

  $("app").classList.toggle("low", !!al);
  $("app").classList.toggle("none", s.status === "unlinked");
  setNum("usd", m ? m.month.usdg : null, usd);
  $("hrs").textContent = !m ? "—" : m.month.hours < m.month.minHours && m.month.online >= m.month.hours
    ? `${n1(m.month.hours)} h · pays from ${m.month.minHours} h` : `${n1(m.month.hours)} of ${n0(m.month.fullHours)} hours`;
  $("hrs").title = m ? `${usd(m.month.fullUsdg)} for ${n0(m.month.fullHours)} hours, if the pool covers it` : "";
  rules(m);
  recent(m);

  const st = s.stats;
  setNum("today", st ? st.todaySec : null, hm);
  const pts = st ? Number(st.points) : null;
  if (pts != null && shown.pts != null && pts > shown.pts) gain(pts - shown.pts);
  else if (pts != null && firstLoad && s.seenPts != null && pts > s.seenPts) setTimeout(() => gain(pts - s.seenPts), 700);
  setNum("pts", pts, (v) => n0(Math.round(v)));
  if (pts != null && pts !== s.seenPts) chrome.storage.local.set({ seenPts: pts });
  const today = new Date().toDateString();
  setNum("tasks", st ? (s.tasksDay?.day === today ? s.tasksDay.n : 0) : null, (v) => n0(Math.round(v)));

  $("link").hidden = s.status !== "unlinked";
  $("dash").hidden = s.status === "unlinked";
  $("dash").href = `${originNow()}/dashboard?ext=${chrome.runtime.id}`;
  $("pause").hidden = s.status === "unlinked" && !s.paused;
  $("pause").textContent = s.paused ? "Resume" : "Pause";
  $("srv").hidden = !DEV;
  if (document.activeElement !== $("origin")) $("origin").value = originNow();

  const ai = s.aiState ?? { status: "off" };
  $("aion").checked = !!s.aiOn;
  $("aiwhen").hidden = !s.aiOn;
  $("aiany").checked = !!s.aiAnyTime;
  $("aibar").hidden = !(s.aiOn && ai.status === "loading");
  $("aibar").querySelector("i").style.width = `${ai.pct ?? 0}%`;
  $("aitxt").textContent = !s.aiOn ? "Off. Runs a 23 MB open model here while you're away."
    : ai.status === "loading" ? `Getting the model ready, ${ai.pct ?? 0}%`
    : ai.status === "ready" ? `Ready on ${ai.backend === "webgpu" ? "WebGPU" : "CPU"}. ${n0(s.aiRun ?? 0)} tasks run${s.aiAnyTime ? "." : ", only while you're away."}`
    : ai.status === "error" ? `Could not start: ${ai.error ?? "unknown error"}. Turn it off and on to try again.` : "Starting.";

  const logs = (s.logs ?? []).slice().reverse();
  $("log").replaceChildren(...(logs.length ? logs.map((l) => { const li = el("li", l.kind); li.append(el("time", "", clock(l.t)), el("span", "", l.text)); return li; }) : [el("li", "none", "Nothing yet.")]));
  firstLoad = false;
  await readAlarm();
}

// ---------------------------------------------------------------- the dial fills toward the next check-in
let due = 0, period = 600000;
async function readAlarm() {
  const a = await chrome.alarms.get("rollcall");
  due = a ? a.scheduledTime : 0;
  if (a?.periodInMinutes) period = a.periodInMinutes * 60000;
}
let lit = "";
function frame(now) {
  const counting = !!s.consent && !s.paused && s.status !== "unlinked" && due > 0;
  const left = due - Date.now(), busy = counting && (s.working || left <= 0);
  $("next").textContent = s.paused ? "Paused, no hours counted" : busy ? (s.working ? "Checking now" : "Checking in") : counting ? `Next check-in ${mmss(left)}` : "";
  // dots turn black one by one over the ten minutes; while working a white gap runs around
  const n = counting ? Math.min(10, Math.floor(Math.max(0, 1 - left / period) * 10) + 1) : 0;
  const gap = busy && !still ? Math.floor(now / 110) % 10 : -1;
  const key = `${n}|${gap}|${busy}`;
  if (key !== lit) { lit = key; DOTS.forEach((d, i) => d.classList.toggle("on", busy ? i !== gap : i < n)); }
  $("mark").classList.toggle("idle", !counting);
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- wallet menu
function closeMenu() { $("walmenu").hidden = true; $("wal").setAttribute("aria-expanded", "false"); }
$("wal").addEventListener("click", () => { const open = $("walmenu").hidden; $("walmenu").hidden = !open; $("wal").setAttribute("aria-expanded", String(open)); $("ask").hidden = true; if (open) $("switch").focus(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("walmenu").hidden) { e.preventDefault(); closeMenu(); $("wal").focus(); } });
document.addEventListener("click", (e) => { if (!e.target.closest("#wal,#walmenu")) closeMenu(); });
$("switch").addEventListener("click", () => send({ type: "link", switch: true }));
$("logout").addEventListener("click", () => { closeMenu(); $("askw").textContent = s.wallet; $("ask").hidden = false; $("askno").focus(); });
$("askno").addEventListener("click", () => { $("ask").hidden = true; });
$("askyes").addEventListener("click", async () => { $("askyes").disabled = true; await send({ type: "logout" }).catch(() => {}); $("askyes").disabled = false; $("ask").hidden = true; });
$("alb").addEventListener("click", () => alertGo?.());

$("link").addEventListener("click", () => send({ type: "link" }));
$("pause").addEventListener("click", () => send({ type: "pause", paused: !s.paused }));
$("aion").addEventListener("change", (e) => send({ type: "ai", on: e.target.checked }));
$("aiany").addEventListener("change", (e) => send({ type: "ai", anyTime: e.target.checked }));
$("revoke").addEventListener("click", async () => {
  $("revoke").disabled = true;
  const r = await send({ type: "consent", agree: false }).catch((e) => ({ ok: false, error: e.message }));
  $("revoke").disabled = false;
  if (!r?.ok) $("revoke").textContent = "Could not turn off. Try again";
  else load();
});
$("srv").addEventListener("submit", async (e) => { e.preventDefault(); await send({ type: "origin", origin: $("origin").value.trim() }); });
chrome.storage.onChanged.addListener(load);
send({ type: "check" }).catch(() => {});
load().then(() => requestAnimationFrame(frame));
setInterval(readAlarm, 5000);
