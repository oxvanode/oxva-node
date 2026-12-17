// /checks/autonomo: every $AUTONOMO burn from paid API calls. Everything shown comes from our API or the visitor's own browser.
import { createCoins } from "/checks/autonomo/coins.js?v=2";
const $ = (i) => document.getElementById(i), n0 = (n) => n.toLocaleString("en-US"), still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const when = (t) => new Date(t * 1000).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
const amt = (x) => x.toLocaleString("en-US", { maximumFractionDigits: 2 }), src = (x) => x.source === "buyback" ? "USDG buyback" : "$AUTONOMO payments";
const el = (t, k, x) => { const e = document.createElement(t); if (k) e.className = k; if (x != null) e.textContent = x; return e; };
const cut = (h) => h.slice(0, 6) + "…" + h.slice(-4), sleep = (ms) => new Promise((r) => setTimeout(r, ms)), scan = (h) => "https://robinhoodchain.blockscout.com/tx/" + h;
const RPCS = ["https://robinhood.drpc.org", "https://robinhood-rpc.publicnode.com"], FIRST = 12;
const TOKEN = "0xe83c85e1ead16fcfe85401e2b337fb4fb5b5cc96", MOVED = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef", DEAD = "0x000000000000000000000000000000000000000000000000000000000000dead";
let L = [], sel = null, hold = 0;
const done = (x) => x.nodes?.status === "agreed";
const said = (x) => { const n = x.nodes; return n?.status === "agreed" ? "3 nodes agree" : n?.status === "different" ? "Nodes differ" : n?.answered ? `${n.answered} of 3 nodes answered` : "Waiting for nodes"; };

// ---- the coins
const stage = (() => { try { return createCoins($("stage"), { onPick: (h) => { hold = performance.now() + 12000; pick(h); } }); } catch (e) { console.error(e); return null; } })();
function draw() { stage?.set([...L].reverse()); if (sel) pick(sel); }
function pick(h) { const x = L.find((y) => y.hash === h); if (!x) return; sel = h; stage?.pick(h);
  $("t1").textContent = `${amt(x.amount)} $AUTONOMO`; $("t2").textContent = `${when(x.time)} UTC, block ${n0(x.block)}`; $("t3").textContent = x.source === "buyback" ? "Bought back with USDG" : "From $AUTONOMO payments"; $("t4").textContent = said(x); $("t4").className = done(x) ? "ok" : x.nodes?.status === "different" ? "no" : ""; $("t5").href = scan(x.hash); $("tag").hidden = false; }
const tour = () => { if (document.hidden || performance.now() < hold || !L.length || $("tag").matches(":hover,:focus-within")) return; const A = [...L].reverse(); pick(A[(A.findIndex((x) => x.hash === sel) + 1) % A.length].hash); };
if (!still) setInterval(tour, 5200);

// ---- the visitor's own check: both public RPCs must show this burn, in this block, for this amount
const mine = new Map(), pend = new Map(); // hash → "ok" | "no" | "un"
async function receipt(u, h) { for (let k = 0; k < 4; k++) { try { const r = await fetch(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_getTransactionReceipt", params: [h] }), signal: AbortSignal.timeout(12000) }); if (r.ok) { const j = await r.json(); if (j.result) return j.result; if (!j.error && j.result === null) return null; } } catch {} await sleep(700 * (k + 1)); } return undefined; }
const burned = (a) => Number(a.logs.filter((l) => l.address.toLowerCase() === TOKEN && l.topics[0] === MOVED && l.topics[2] === DEAD).reduce((s, l) => s + BigInt(l.data), 0n)) / 1e18;
const same = (a, x) => a && a.status === "0x1" && a.blockHash === x.blockHash && parseInt(a.blockNumber, 16) === x.block && Math.abs(burned(a) - x.amount) < 1e-4;
function check(x) { if (pend.has(x.hash)) return pend.get(x.hash); const q = Promise.all(RPCS.map((u) => receipt(u, x.hash))).then((r) => { mine.set(x.hash, r.some((a) => a === undefined) ? "un" : r.every((a) => same(a, x)) ? "ok" : "no"); pend.delete(x.hash); list(); }); pend.set(x.hash, q); list(); return q; }

// ---- the list
let more = false, boot = true, busy = false; const R = new Map();
function meter(x) { const q = Math.min(3, x.nodes?.answered ?? 0), s = x.nodes?.status, m = el("span", "xm" + (s === "agreed" ? " full" : s === "different" ? " bad" : "")); for (let i = 0; i < 3; i++) { const b = el("i", i < q ? "on" : i === q ? "next" : ""); b.style.setProperty("--i", i); m.append(b); } m.append(el("em", null, s === "agreed" ? "agree" : s === "different" ? "differ" : q ? `${q} of 3` : "waiting")); return m; }
function you(x) { const v = mine.get(x.hash); return pend.has(x.hash) ? el("span", "yo run", "checking") : v === "ok" ? el("span", "yo ok", "match") : v === "no" ? el("span", "yo no", "different") : v === "un" ? el("span", "yo", "no answer") : el("span", "yo", "–"); }
function row(x, i) { const r = el("tr"), a = el("a", null, cut(x.hash)), s = el("td", "nm", amt(x.amount)), c = el("td"), o = { r, n: el("td"), u: el("td") }; a.href = scan(x.hash); a.target = "_blank"; a.rel = "noopener"; c.append(a); s.append(el("span", "tms", when(x.time))); r.append(el("td", "tm", when(x.time)), s, el("td", "am", src(x)), c, o.n, o.u); r.style.setProperty("--r", Math.min(i, 14)); if (!boot) r.className = "fresh"; return o; }
function list() {
  const show = L.slice(0, more ? undefined : FIRST);
  const trs = show.map((x, i) => { let t = R.get(x.hash); if (!t) R.set(x.hash, t = row(x, i)); const k = JSON.stringify(x.nodes ?? 0), y = pend.has(x.hash) ? "p" : mine.get(x.hash) ?? ""; if (t.k !== k) { t.k = k; t.n.replaceChildren(meter(x)); } if (t.y !== y) { t.y = y; t.u.replaceChildren(you(x)); } return t.r; });
  const now = $("rows").children; if (trs.length !== now.length || trs.some((r, i) => r !== now[i])) $("rows").replaceChildren(...trs);
  if (L.length) boot = more ? boot : false;
  $("more").hidden = L.length <= FIRST; $("more").textContent = more ? "Show fewer" : `Show all ${L.length}`; $("none").hidden = L.length > 0;
  const c = (v) => L.filter((x) => mine.get(x.hash) === v).length, ok = c("ok"), no = c("no"), any = ok + no + c("un"), nodes = L.filter(done).length;
  $("f1").innerHTML = `${nodes}<small>/${L.length}</small>`; $("f2").innerHTML = `${ok}<small>/${L.length}</small>`; $("f1").parentNode.classList.toggle("done", L.length > 0 && nodes === L.length); $("f2").parentNode.classList.toggle("done", L.length > 0 && ok === L.length);
  if (!busy) $("go").textContent = any ? "Check again" : "Check them myself";
  $("say").textContent = busy ? `Checking ${any} of ${L.length}` : !any ? "Your browser asks two public RPCs about each one." : ok === L.length ? "Both public RPCs agree on every one, amount included." : `${ok} of ${L.length} match.` + (no ? ` ${no} came back different.` : "");
}
$("more").onclick = () => { more = !more; list(); };
$("go").onclick = async () => { if (busy || !L.length) return; busy = true; $("go").disabled = true; const A = [...L]; A.forEach((x) => mine.delete(x.hash)); let i = 0; const work = async () => { while (i < A.length) await check(A[i++]); }; await Promise.all([work(), work(), work()]); busy = false; $("go").disabled = false; list(); };

// ---- keep reading
async function pull() { const j = await fetch("/api/checks/autonomo").then((r) => r.ok && /json/.test(r.headers.get("content-type") ?? "") ? r.json() : null).catch(() => null);
  if (!j?.txs?.length) { if (!L.length) { $("off").hidden = false; $("none").textContent = "Live data cannot be read right now."; } return; }
  $("off").hidden = true; L = j.txs; $("s1").textContent = n0(j.total); $("s2").textContent = n0(Math.round(j.burned)); $("s3").textContent = n0(j.confirmed); draw(); list(); if (!sel) pick(L[0].hash); }
await pull(); setInterval(() => { if (!document.hidden) pull(); }, 20000); document.addEventListener("visibilitychange", () => { if (!document.hidden) pull(); });
