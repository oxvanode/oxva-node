// Oxva web: landing and dashboard. Plain ES module, no build step.

const S = { me: null };
const ORIGIN = location.origin;
const STORE_URL = "https://chromewebstore.google.com/detail/oxva-node/hfggckmdgiopmhhcminpeplloijbcinb";
const CHROME_ICON = `<svg class="chr" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22" fill="#fff"/><path d="M24 2a22 22 0 0 1 19 11H24a11 11 0 0 0-9.5 5.5L5 13A22 22 0 0 1 24 2z" fill="#ea4335"/><path d="M43 13a22 22 0 0 1-17.8 32.9l9.5-16.4A11 11 0 0 0 35 24c0-4-2.1-7.5-5.2-9.4z" fill="#fbbc04"/><path d="M5 13l9.5 16.5A11 11 0 0 0 24 35l-4.6 10.5A22 22 0 0 1 5 13z" fill="#34a853"/><circle cx="24" cy="24" r="8" fill="#4285f4"/></svg>`;
// $OXVA contract on Robinhood Chain (launched on Pons). The only official CA.
const OXVA_CA = "0x0eefdb0dfb3a0baac5303aaad2225b8f0153da6d";
const X_URL = "https://x.com/oxvanode_";
const TG_URL = "https://t.me/oxvaportal";
const X_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M18.24 2.25h3.31l-7.23 8.26 8.5 11.24h-6.65l-5.21-6.82-5.97 6.82H1.68l7.73-8.84L1.25 2.25h6.83l4.71 6.23zm-1.16 17.52h1.83L7.08 4.13H5.12z"/></svg>`;
const TG_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M21.94 4.3 18.7 19.6c-.24 1.08-.88 1.34-1.78.84l-4.93-3.63-2.38 2.29c-.26.26-.48.48-.99.48l.35-5.02 9.14-8.26c.4-.35-.09-.55-.61-.2L6.2 13.2l-4.86-1.52c-1.06-.33-1.08-1.06.22-1.57L20.55 2.8c.88-.32 1.65.21 1.39 1.5z"/></svg>`;
function caBlock(cls = "") {
  const ca = OXVA_CA
    ? `<button class="ca-btn" type="button" data-copy="${OXVA_CA}" title="Copy contract address"><span class="ca-k">CA</span><span class="ca-v">${OXVA_CA}</span><span class="ca-c">Copy</span></button>`
    : `<span class="ca-btn ca-off" title="Only trust the address posted on oxva.cloud and @oxvanode_"><span class="ca-k">CA</span><span class="ca-v">Not launched yet</span></span>`;
  return `<div class="ca ${cls}">${ca}<a class="ca-s" href="${X_URL}" target="_blank" rel="noopener" aria-label="Oxva on X">${X_ICON}</a><a class="ca-s" href="${TG_URL}" target="_blank" rel="noopener" aria-label="Oxva on Telegram">${TG_ICON}</a></div>`;
}
// Clipboard API first; older trick for in-app browsers that block it.
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {}
  const t = document.createElement("textarea");
  t.value = text; t.setAttribute("readonly", ""); t.style.cssText = "position:fixed;top:0;left:0;opacity:0";
  document.body.append(t); t.select(); t.setSelectionRange(0, text.length);
  let ok = false; try { ok = document.execCommand("copy"); } catch {}
  t.remove(); return ok;
}
const footCa = document.getElementById("foot-ca");
if (footCa) footCa.innerHTML = caBlock("ca-dark");
const REF_KEY = "oxva_ref";
const PARTNER_KEY = "oxva_partner";
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

// --------------------------------------------------------------- helpers
const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ESC[c]);
const $ = (sel, el = document) => el.querySelector(sel);
const n0 = (n) => Number(n ?? 0).toLocaleString("en-US");
const short = (a) => (a ? `${a.slice(0, 6)}…${a.slice(-4)}` : "");
function hm(sec) {
  sec = Math.max(0, Math.floor(sec || 0));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
  return h ? `${n0(h)}h ${m}m` : `${m}m`;
}
const mmss = (s) => `${String(Math.floor(Math.max(0, s) / 60)).padStart(2, "0")}m ${String(Math.max(0, s) % 60).padStart(2, "0")}s`;
function ago(t) {
  if (!t) return "—";
  const s = Math.max(0, Math.floor(Date.now() / 1000 - t));
  return s < 60 ? `${s}s ago` : s < 3600 ? `${Math.floor(s / 60)}m ago` : s < 86400 ? `${Math.floor(s / 3600)}h ago` : `${Math.floor(s / 86400)}d ago`;
}

let flashT;
function flash(text, err = false) {
  let el = $(".flash");
  if (!el) { el = document.createElement("div"); el.className = "flash"; el.setAttribute("role", "status"); document.body.append(el); }
  el.textContent = text;
  el.classList.toggle("err", !!err);
  el.classList.remove("hide");
  clearTimeout(flashT);
  flashT = setTimeout(() => el.classList.add("hide"), 4200);
}

async function api(path, opts = {}) {
  const init = { method: opts.method ?? (opts.body !== undefined ? "POST" : "GET"), credentials: "same-origin", headers: {} };
  if (opts.body !== undefined) { init.headers["content-type"] = "application/json"; init.body = JSON.stringify(opts.body); }
  let r;
  try { r = await fetch(path, init); } catch { throw new Error("Oxva could not be reached. Check your connection."); }
  const j = await r.json().catch(() => null);
  if (!r.ok) { const e = new Error(j?.error ?? `${r.status} ${r.statusText}`); e.status = r.status; throw e; }
  return j;
}

// the mark: ten nodes around one
function markSvg(el) {
  let s = "";
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 10;
    s += `<circle class="mk-d" style="--i:${i}" cx="${(50 + 31 * Math.cos(a)).toFixed(2)}" cy="${(50 + 31 * Math.sin(a)).toFixed(2)}" r="6.2" fill="currentColor"/>`;
  }
  el.innerHTML = `<g class="mk-ring">${s}</g><circle class="mk-core" cx="50" cy="50" r="12" fill="#ff6a2b"/>`;
}

// ---------------------------------------------------------------- wallet
// Wallets announce themselves (EIP-6963); with more than one, the person picks. The pick is remembered for
// transactions, and every sign-in asks the wallet to show its account list again.
const W = { list: [], chosen: null };
window.addEventListener("eip6963:announceProvider", (e) => {
  const d = e.detail;
  if (d?.provider?.request && d.info && !W.list.some((x) => x.info.uuid === d.info.uuid)) W.list.push(d);
});
window.dispatchEvent(new Event("eip6963:requestProvider"));
const WALLET_KEY = "oxva_wallet";
const eth = () => W.chosen ?? W.list.find((x) => x.info.rdns === localStorage.getItem(WALLET_KEY))?.provider ?? W.list[0]?.provider ?? window.ethereum;
const hasWallet = () => W.list.length > 0 || typeof window.ethereum?.request === "function";
// phones: Safari and Chrome on a phone carry no wallet, so offer to open this page inside a wallet app's browser
const ON_PHONE = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
function walletApps() {
  // Android Chrome does not always hand https wallet links to the app, so Android gets intent:// links that open the
  // installed app directly (or its Play Store page). iPhone keeps the wallets' own https links.
  const here = location.href, page = location.origin + location.pathname + location.search, u = encodeURIComponent(here);
  const bare = page.replace(/^https?:\/\//, ""), android = /Android/i.test(navigator.userAgent);
  const play = (id) => encodeURIComponent(`https://play.google.com/store/apps/details?id=${id}`);
  const apps = [
    ["MetaMask", android ? `intent://dapp/${bare}#Intent;scheme=metamask;package=io.metamask;S.browser_fallback_url=${play("io.metamask")};end` : `https://metamask.app.link/dapp/${bare}`],
    ["Trust Wallet", android ? `intent://link.trustwallet.com/open_url?coin_id=60&url=${page}#Intent;scheme=https;package=com.wallet.crypto.trustapp;S.browser_fallback_url=${play("com.wallet.crypto.trustapp")};end` : `https://link.trustwallet.com/open_url?coin_id=60&url=${page}`],
    ["Coinbase Wallet", `https://go.cb-w.com/dapp?cb_url=${u}`],
  ];
  return `<div class="wapps"><p>On a phone, open Oxva inside your wallet app. You sign in there, with no gas.</p>
    <div class="wlist">${apps.map(([n, h], i) => `<a class="b ${i ? "b-glass" : "b-solid"} b-lg" href="${esc(h)}"><span>Open in ${n}</span><i aria-hidden="true">→</i></a>`).join("")}</div>
    <button class="wcp" type="button" data-wcopy="${esc(here)}">Copy link</button>
    <p class="wapps-s">Another wallet? Copy the link and open it in that wallet's browser.</p></div>`;
}
function pickWallet() {
  if (W.list.length <= 1) return Promise.resolve(W.list[0] ?? { provider: window.ethereum, info: { rdns: "" } });
  return new Promise((ok, no) => {
    const d = document.createElement("dialog");
    d.className = "wpick";
    d.innerHTML = `<p class="k">CONNECT A WALLET</p><div class="wpick-l">${W.list.map((w, i) => `<button type="button" data-i="${i}">
      ${/^data:image\//.test(w.info.icon ?? "") ? `<img src="${esc(w.info.icon)}" alt="">` : "<span></span>"}${esc(w.info.name ?? "Wallet")}</button>`).join("")}</div>
      <button type="button" class="lnk" data-x>Cancel</button>`;
    const done = (v) => { d.close(); d.remove(); v ? ok(v) : no(Object.assign(new Error("You cancelled in the wallet."), { code: 4001 })); };
    d.addEventListener("click", (e) => {
      const b = e.target.closest("[data-i]");
      if (b) return done(W.list[Number(b.dataset.i)]);
      if (e.target.closest("[data-x]") || e.target === d) done(null);
    });
    d.addEventListener("cancel", (e) => { e.preventDefault(); done(null); });
    document.body.append(d);
    d.showModal();
  });
}
const hex = (s) => "0x" + [...new TextEncoder().encode(s)].map((b) => b.toString(16).padStart(2, "0")).join("");
async function signIn() {
  if (!hasWallet()) throw new Error("No wallet found in this browser. Install MetaMask or Rabby, then reload.");
  const w = await pickWallet();
  W.chosen = w.provider;
  if (w.info.rdns) localStorage.setItem(WALLET_KEY, w.info.rdns);
  // ask for the account list every time, so another account can be picked after signing out
  try { await W.chosen.request({ method: "wallet_requestPermissions", params: [{ eth_accounts: {} }] }); }
  catch (e) { if (e?.code === 4001 || e?.code === -32002) throw e; }
  const [acct] = await W.chosen.request({ method: "eth_requestAccounts" });
  const { message } = await api("/auth/message", { body: { wallet: acct } });
  const signature = await W.chosen.request({ method: "personal_sign", params: [hex(message), acct] });
  await api("/auth/verify", { body: { message, signature } });
  S.me = (await api("/auth/me")).wallet;
}
const walletError = (e) => (e?.code === 4001 || /reject|denied/i.test(e?.message ?? "") ? "You cancelled in the wallet."
  : e?.code === -32002 || /already pending/i.test(e?.message ?? "") ? "Your wallet is already asking. Click the wallet icon in the browser toolbar and approve it there."
  : e?.message ?? String(e));

// Partners whose live liquidity we can show: opened from the partner card and the partner page
// (IBEX has its own pages; any other partner with a token gets the same panel from /api/checks/partner/<slug>)
const LP = { ibex: { name: "IBEX", logo: "/assets/partners/ibex.png", page: "/checks/ibex", pools: "/api/checks/ibex/pools", vault: "/api/checks/ibex", note: "Adds to the pools IBEX lists on Robinhood Chain" } };
function lpFor(p) {
  if (!p?.token || (p.status && p.status !== "live")) return null;
  return LP[p.slug] ??= { name: p.name, logo: p.logo, page: `/partners?c=${encodeURIComponent(p.slug)}`, pools: `/api/checks/partner/${encodeURIComponent(p.slug)}`, note: `Adds to pools with $${p.symbol ?? p.name} on Robinhood Chain` };
}
const lpNum = (v) => v == null ? "" : Number(v).toLocaleString("en-US", v >= 1000 ? { maximumFractionDigits: 0 } : { maximumSignificantDigits: 4 });
function openLp(slug) {
  const P = LP[slug]; if (!P || $("dialog.lpx")) return;
  const d = document.createElement("dialog"), tx = (h) => `https://robinhoodchain.blockscout.com/tx/${esc(h)}`;
  d.className = "lpx"; d.setAttribute("aria-label", `${P.name} liquidity, live`);
  const here = location.pathname + location.search === P.page;
  d.innerHTML = `<div class="lpx-h">${P.logo ? `<img src="${esc(P.logo)}" alt="">` : ""}<div><h2>${esc(P.name)} liquidity, live</h2><p>${esc(P.note)}</p></div>
      <button type="button" class="lpx-x" data-x aria-label="Close"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15"/></svg></button></div>
    <div class="lpx-b" tabindex="-1"><p class="lpx-e">Reading the pools…</p></div>
    ${here ? "" : `<div class="lpx-f"><a class="b b-dark" href="${esc(P.page)}">${P.vault ? "See all →" : "Board →"}</a></div>`}`;
  const meter = (n) => { const q = n?.status === "agreed" ? 3 : Math.min(3, n?.answered ?? 0);
    return `<span class="lpx-m${n?.status === "agreed" ? " ok" : n?.status === "different" ? " no" : ""}"><i></i><i></i><i></i>`.replace(/<i>/g, (() => { let k = 0; return () => (k++ < q ? '<i class="on">' : "<i>"); })()) + `<em>${!n ? "not checked" : n.status === "agreed" ? "3 of 3 agree" : n.status === "different" ? "nodes differ" : `${q} of 3`}</em></span>`; };
  const draw = async () => {
    const [a, b] = await Promise.all([api(P.pools).catch(() => null), P.vault ? api(P.vault).catch(() => null) : null]);
    const box = $(".lpx-b", d); if (!d.open) return;
    if (!a?.pools && !b?.txs) { if ($(".lpx-e", box)) box.innerHTML = `<p class="lpx-e">Could not read the pools right now. Trying again in a few seconds.</p>`; return; }
    const by = new Map((a?.pools ?? []).map((p) => [p.id, p])), top = (a?.pools ?? []).slice(0, 5), big = Math.max(1, ...top.map((p) => p.adds));
    const addRow = (x) => { const q = by.get(x.pool) ?? { s0: P.name, s1: "pool" };
      return `<li><a href="${tx(x.tx)}" target="_blank" rel="noopener"><b>${q.s0 && q.s0 !== "?" && q.s1 !== "?" ? `${esc(q.s0)} / ${esc(q.s1)}` : `${esc(P.name)} pool`}</b><span>${[x.a0 ? `${lpNum(x.a0)} ${esc(q.s0)}` : "", x.a1 ? `${lpNum(x.a1)} ${esc(q.s1)}` : ""].filter(Boolean).join(" + ") || "Liquidity added"} · ${ago(x.time)}</span></a>${meter(x.nodes)}</li>`; };
    const seen = (b?.txs ?? []).filter((t) => t.nodes?.status === "agreed").slice(0, 4);
    box.innerHTML = `${a?.pools ? `<div class="lpx-n"><div><b>${n0(a.adds)}</b><span>adds in ${a.hours} hours</span></div>${a.people == null ? "" : `<div><b>${n0(a.people)}</b><span>${a.people === 1 ? "person" : "people"}</span></div>`}<div><b>${n0(a.pools.length)}</b><span>pools</span></div></div>
      <div class="lpx-p">${top.map((p) => `<div><i style="--s:${Math.max(.5, Math.sqrt(p.adds / big)).toFixed(2)}"><b>${n0(p.adds)}</b></i><span>${esc(p.s0)}<br>${esc(p.s1)}</span></div>`).join("")}</div>` : ""}
      ${seen.length ? `<h3>Checked by Oxva nodes <small>${n0(b.confirmed)} of ${n0(b.total)} ${esc(P.name)} vault transactions</small></h3>
      <ul>${seen.map((t) => `<li><a href="${tx(t.hash)}" target="_blank" rel="noopener"><b>${esc(t.action)}</b><span>${esc(P.name)} vault · ${ago(t.time)}</span></a>${meter(t.nodes)}</li>`).join("")}</ul>` : ""}
      ${a?.proof?.length ? `<h3>Checked by Oxva nodes <small>${n0(a.checked)} in ${a.hours} hours</small></h3>
      <ul>${a.proof.map(addRow).join("")}</ul>` : ""}
      ${a?.recent?.length ? `<h3>Newest adds <small>nodes check some of them</small></h3>
      <ul>${a.recent.filter((x) => by.has(x.pool)).slice(0, 6).map(addRow).join("")}</ul>` : a?.pools ? `<p class="lpx-e">No one added liquidity in the last ${a.hours} hours.</p>` : ""}`;
  };
  const t = setInterval(() => !document.hidden && draw(), 15_000), shut = () => d.close();
  d.addEventListener("click", (e) => { if (e.target === d || e.target.closest("[data-x]")) shut(); });
  d.addEventListener("close", () => { clearInterval(t); removeEventListener("popstate", shut); d.remove(); });
  addEventListener("popstate", shut);
  document.body.append(d); d.showModal(); $(".lpx-b", d).focus({ preventScroll: true }); draw();
}
document.addEventListener("click", (e) => { const b = e.target.closest?.("[data-lp]"); if (b) openLp(b.dataset.lp); });

function navRight() {
  $("#nav-r").innerHTML = S.me
    ? `<a class="b b-glass b-sm" href="/dashboard" data-go>Dashboard <span class="mono mute">${esc(short(S.me))}</span></a>`
    : `<a class="b b-glass b-sm" href="/dashboard" data-go>Dashboard</a>`;
}

// ---------------------------------------------------------------- legal pages
const UPDATED = "18 December 2026";
const LEGAL = {
  "/privacy": { title: "Privacy policy", body: () => `
    <p>Oxva is a shared computer made of ordinary browsers. This page says what the Oxva Node extension and this website collect, why, and what we do not do. It applies to the extension "Oxva Node" and to ${esc(location.host)}.</p>
    <h3>What the extension sends</h3>
    <ul>
      <li><b>A node key.</b> On install the extension makes its own key pair. The private key stays in the extension's storage; the public key and a node id made from it are sent to Oxva.</li>
      <li><b>Roll call, every 10 minutes while Chrome is open:</b> the node id, the extension version, your browser's user-agent text, a timestamp and a signature. The answers to its tasks are sent as soon as they are ready.</li>
      <li><b>For its own window:</b> a signed request for your reward progress, the $OXVA rule, your partner and the node's latest checks.</li>
      <li><b>Your IP address</b> reaches our server with each request, as with any website. We keep only a salted hash of it, to count one node per internet connection and to leave server hosting out of rewards. We do not keep the address itself.</li>
      <li><b>Your country,</b> as a two-letter code that our network provider (Cloudflare) adds to each request. We keep it next to task answers to show, on the public chain status, how fast Robinhood Chain answers from each country. Nothing more precise than the country is kept.</li>
    </ul>
    <h3>What the tasks do</h3>
    <p>Each task is a read-only JSON-RPC request to Robinhood Chain through a public endpoint (robinhood.drpc.org): the latest block number, or the hash of one past block. The extension sends the result to Oxva so that three nodes can be compared; the speed and block height of these answers also feed a public status of Robinhood Chain's RPC (/api/status). Tasks come as data, never as code. Nothing is mined.</p>
    <h3>Local AI (optional)</h3>
    <p>Local AI is off until you switch it on in the extension. Then the extension downloads one open model (all-MiniLM-L6-v2, about 23 MB) from this site once and keeps it in the extension's own storage. Oxva sends public text, such as Oxva help passages; the model turns it into numbers (an embedding) on your computer and the extension sends those numbers back. By default it only works when Chrome reports that you have been away for two minutes. It never signs in to any AI service and never sees your pages or chats.</p>
    <h3>What the website keeps</h3>
    <ul>
      <li><b>Your wallet address</b> when you sign in. Signing in signs a text message; no transaction, no fee, and we never ask for a private key or seed phrase.</li>
      <li>A session cookie that keeps you signed in, nodes you link and the names you give them, minutes counted, points, invites and achievements.</li>
    </ul>
    <h3>What we never collect</h3>
    <p>This website, and no other, can ask the extension for its node id, shortened wallet, status and version, and tell it to pause, log out or move to the wallet you are signed in with, so your dashboard can manage the node. Nothing from that is stored. The extension does not read web pages, tabs, browsing history, cookies, passwords, form data, files, location, or anything you type. It requests only the "storage", "alarms", "idle" (to know whether you are away, never what you do) and "offscreen" (to run Local AI) permissions, and may connect only to this site and the Robinhood Chain RPC.</p>
    <h3>How data is used and shared</h3>
    <p>We use this data only to run the network: to count time online, check answers, award points and show your dashboard. The public leaderboard shows shortened wallet addresses and points. We do not sell data, do not use it for advertising, do not use it to decide credit, and do not share it with anyone except where the law requires.</p>
    <p>The use of information received from the Oxva Node extension adheres to the Chrome Web Store User Data Policy, including the Limited Use requirements.</p>
    <h3>Keeping and removing data</h3>
    <p>Press "Turn off" in the extension to stop all requests at once, or remove the extension. Logging a node out, in the extension or on the dashboard, stops it counting. To delete your wallet's records, contact us from the address below and sign a message to prove the wallet is yours.</p>
    <h3>Changes and contact</h3>
    <p>If what we collect changes, the extension will ask you again before sending anything new. Questions: <a href="mailto:privacy@${esc(location.hostname)}">privacy@${esc(location.hostname)}</a>.</p>` },
  "/terms": { title: "Terms", body: () => `
    <p>By installing Oxva Node or using ${esc(location.host)} you agree to these terms.</p>
    <h3>Points</h3>
    <p>Oxva is in early access. Points are a record of participation. They are not a token, not money, have no cash value, cannot be sold or transferred, and may be reset or changed. Nothing here promises a future token or airdrop.</p>
    <h3>Monthly USDG</h3>
    <ul>
      <li>Monthly USDG is paid by the hour. Each calendar month (UTC), a wallet earns a share of a full month's amount (shown in the dashboard, for 600 counted hours) in proportion to its counted hours: 300 hours earn half. Fewer than 20 counted hours earn nothing, and several nodes of one wallet count once at a time. Points do not decide USDG.</li>
      <li>Monthly USDG starts after the Oxva launch. Rewards are paid from the OxvaRewards contract on Robinhood Chain, and only while it holds funds; a month is paid only if it is published. Only time while the wallet holds at least 100,000 $OXVA on Robinhood Chain counts, from the minute it buys to the minute it holds less, by the token's transfers on chain. A wallet whose answers that month are mostly wrong is not paid. If the pool holds less than everyone earned, every amount shrinks by the same share. The amounts, hours and holding rule may change for future months; a month already published is not changed.</li>
      <li>December 2026: only wallets in the snapshot of December 24, 00:00 UTC are paid for December. A wallet is in if, before that time, it had a node with at least 1 counted hour and held at least 100,000 $OXVA.</li>
      <li>From January 1, 2027 the amount is worked out per day (UTC) from the $OXVA the wallet holds and its counted hours that day, as described in the <a href="/docs#january" data-go>docs</a>. Holding tiers replace the 100,000 $OXVA rule and the 20-hour minimum. Rewards still depend on the pool and are not guaranteed.</li>
      <li>After a month ends, each wallet's amount is published to the contract. Wallets claim from their own wallet and pay the network fee. Unclaimed rewards stay claimable.</li>
      <li>Wallets that break the fair use rules below are left out. Where you live, the reward may count as income: that is yours to report.</li>
    </ul>
    <h3>Fair use</h3>
    <ul>
      <li>One account per person; up to five nodes per wallet; one counted node per internet connection.</li>
      <li>Nodes on server hosting earn no time.</li>
      <li>Faking roll calls or answers, automating many browsers, or abusing invites ends in points removed and nodes removed.</li>
      <li>Invite points come from friends' time online, never from installs alone.</li>
    </ul>
    <h3>Your device</h3>
    <p>The extension uses a small amount of network and processing while Chrome is open. You can pause it, turn it off or remove it at any time.</p>
    <h3>No warranty</h3>
    <p>Oxva is provided as is, without warranty. We are not liable for loss arising from its use, to the extent the law allows. We may change these terms; the date below shows the latest version.</p>` },
};

function legal(el, page) {
  el.innerHTML = `
  <section class="legal">
    <p class="eyebrow">Oxva</p>
    <h1 class="h2">${page.title}</h1>
    <p class="legal-date">Updated ${UPDATED}</p>
    <div class="panel legal-body">${page.body()}</div>
  </section>`;
}

// ---------------------------------------------------------------- docs
const DOCS = [
  ["overview", "Overview", `
    <p class="dx-lead">Oxva is a shared computer made of idle browsers, running on Robinhood Chain. You lend a browser through the Oxva Node extension. It answers a roll call, runs small checked tasks, and the wallet behind it earns points.</p>
    <dl class="dx-facts">
      <div><dt>Network</dt><dd>Robinhood Chain</dd></div>
      <div><dt>Runs in</dt><dd>Chrome, as an extension</dd></div>
      <div><dt>Cost to join</dt><dd>Free. No transaction, no fee</dd></div>
      <div><dt>Nodes per wallet</dt><dd>Up to 5</dd></div>
    </dl>`],
  ["announcement", "Announcement", `
    <figure class="dx-shot"><img src="/assets/rewards-2027.jpg?v=1" width="1600" height="900" alt="New rewards from January 1: 10M $OXVA up to $5 a month, 20M up to $10, 50M up to $25."></figure>
    <p class="dx-date mono">December 17, 2026</p>
    <p class="dx-lead">Oxva rewards are changing on January 1.</p>
    <h3>December</h3>
    <p>Nothing changes. Hold 100,000 $OXVA and earn $0.05 in USDG for each hour online, up to $30. You need at least 20 hours.</p>
    <p><b>Snapshot: December 24, 00:00 UTC.</b> To be paid for December, have your node online for at least 1 hour and hold 100,000 $OXVA before then. Your hours keep counting until December 31.</p>
    <p>Start on December 17 and you can reach about $17, not $30. Join after the snapshot and you earn points, then follow the new rules from January.</p>
    <h3>From January 1</h3>
    <p>USDG is worked out per day, by how much $OXVA you hold:</p>
    <dl class="dx-facts">
      <div><dt>10M $OXVA</dt><dd>Up to $5 a month</dd></div>
      <div><dt>20M $OXVA</dt><dd>Up to $10 a month</dd></div>
      <div><dt>50M $OXVA</dt><dd>Up to $25 a month</dd></div>
    </dl>
    <ul class="dx-list">
      <li>A full day is 20 hours online. Fewer hours earn a smaller share.</li>
      <li>Sell below your tier and that day drops with it. Buy back and it counts from the next day.</li>
      <li>The partner and Stock Token bonus goes up to +15% time points and needs $100 worth of the token. It stops under $80.</li>
    </ul>
    <h3>Partner pools</h3>
    <p>A partner project can add its own reward pool, on top of Oxva rewards. Pick that partner and hold both tokens:</p>
    <dl class="dx-facts">
      <div><dt>$50 of $OXVA</dt><dd>Up to $5 a month</dd></div>
      <div><dt>$100 of $OXVA</dt><dd>Up to $10 a month</dd></div>
      <div><dt>$150 of $OXVA</dt><dd>Up to $25 a month</dd></div>
      <div><dt>Every tier</dt><dd>Plus $100 of the partner's token</dd></div>
    </dl>
    <p>Not open yet. It starts when a first partner funds a pool, January 1 at the earliest. <a href="#partner-pools">How it works</a>.</p>
    <h3>Why</h3>
    <p>100,000 $OXVA could earn as much as 50 million. Now rewards follow what you hold and how long your node runs.</p>
    <p class="dx-note">Amounts depend on the reward pool and are not guaranteed. Full rules: <a href="#rewards">December</a>, <a href="#january">from January 1</a> and <a href="#partner-pools">partner pools</a>.</p>`],
  ["run", "Run a node", `
    <ol class="dx-steps">
      <li><b>Install the extension.</b> Add <a href="${STORE_URL}" target="_blank" rel="noopener">Oxva Node</a> from the Chrome Web Store.</li>
      <li><b>Sign in.</b> Open the <a href="/dashboard" data-go>dashboard</a> and connect a Robinhood Chain wallet. You sign a text message only.</li>
      <li><b>Link the node.</b> Link the extension to your wallet, then keep Chrome open. That is all.</li>
    </ol>
    <p class="dx-note">Home connections only. One internet connection counts once per 10-minute window, and server or data-center connections earn no time.</p>`],
  ["points", "Points", `
    <table class="dx-t">
      <thead><tr><th>Source</th><th>How it works</th><th>Points</th></tr></thead>
      <tbody>
        <tr><td>Time</td><td>A signed roll call every 10 minutes adds the minutes since the last one, up to 10. A gap over 15 minutes restarts the count.</td><td class="mono">1 / minute</td></tr>
        <tr><td>Tasks</td><td>Each task goes to three different wallets. The answer most of them give is kept.</td><td class="mono">5 / task</td></tr>
        <tr><td>Invites</td><td>A share of the time and task points of people you invite, from their time online only.</td><td class="mono">10%</td></tr>
        <tr><td>Boosts</td><td>One-time achievements raise time points. Holding 500,000 $OXVA adds +5%, and a partner token or a Stock Token adds +5% more, once. See <a href="#partners">Partners</a>.</td><td class="mono">+%</td></tr>
      </tbody>
    </table>
    <p class="dx-note">Points record participation and rank the leaderboard. They are not a token and have no cash value, and they do not decide monthly USDG: that is paid by the hour, see <a href="#rewards">Rewards</a>.</p>`],
  ["rewards", "Rewards", `
    <p class="dx-lead">Monthly USDG on Robinhood Chain, paid by the hour your node is counted online. This is the rule for December 2026. New holding tiers start <a href="#january">January 1</a>.</p>
    <dl class="dx-facts">
      <div><dt>Full month</dt><dd>Up to $30 for 600 counted hours</dd></div>
      <div><dt>Each hour</dt><dd>$0.05 in USDG</dd></div>
      <div><dt>Starts paying</dt><dd>From 20 counted hours</dd></div>
      <div><dt>Holding rule</dt><dd>100,000 $OXVA in the node wallet</dd></div>
    </dl>
    <ul class="dx-list">
      <li><b>Snapshot: December 24, 00:00 UTC.</b> To be paid for December, have your node online for at least 1 hour and hold 100,000 $OXVA before then. Your hours keep counting until December 31. Nodes that join later earn points in December and follow the new rules from January.</li>
      <li><b>Joined mid-month?</b> You earn for the hours you are online. A node started on December 17 can reach about $17 by the end of the month, not $30.</li>
      <li><b>Hours, not points.</b> Each roll call adds up to ten minutes. Several nodes of one wallet count once at a time, so five nodes side by side still make one hour an hour.</li>
      <li><b>Holding now.</b> Hours count from the minute your wallet holds 100,000 $OXVA, read from its transfers on Robinhood Chain. Hours before you bought never count. Sell below 100,000 and it stops; buy back and it starts again.</li>
      <li><b>Real work.</b> A wallet whose answers that month are mostly wrong is not paid. Points and boosts do not change USDG.</li>
      <li><b>From the pool.</b> The full amount for the month is in the dashboard. If the pool holds less than everyone earned, every amount shrinks by the same share.</li>
      <li><b>Claim.</b> After the month ends, each wallet's amount is published to the OxvaRewards contract, and you claim it from the dashboard with your own wallet. Unclaimed USDG stays yours.</li>
    </ul>
    <p class="dx-note">Your hours and what you have earned this month are in the dashboard under Rewards.</p>`],
  ["january", "From January 1", "sub", `
    <p>USDG is worked out per day (UTC), by how much $OXVA your wallet holds and how long your node runs.</p>
    <table class="dx-t">
      <thead><tr><th>You hold</th><th>Full day</th><th>Full month</th></tr></thead>
      <tbody>
        <tr><td>10,000,000 $OXVA</td><td class="mono">about $0.17 a day</td><td class="mono">up to $5 a month</td></tr>
        <tr><td>20,000,000 $OXVA</td><td class="mono">about $0.33 a day</td><td class="mono">up to $10 a month</td></tr>
        <tr><td>50,000,000 $OXVA</td><td class="mono">about $0.83 a day</td><td class="mono">up to $25 a month</td></tr>
      </tbody>
    </table>
    <ul class="dx-list">
      <li><b>A full day is 20 counted hours.</b> Fewer hours earn the same share: 10 hours earn half a day.</li>
      <li><b>Join any day.</b> Each day stands on its own, so joining mid-month costs you nothing on the days that follow.</li>
      <li><b>Sell and it stops.</b> The lowest balance of the day sets that day's tier. Sell below a tier and you drop to the one you still hold, or to none. Buy back and it counts again from the next day.</li>
      <li><b>Under 10,000,000 $OXVA</b> a node still earns points, but no USDG.</li>
      <li><b>Partner and Stock Token bonus.</b> Hold $100 worth of your partner's token or of one Stock Token, plus 500,000 $OXVA, for +15% time points. It stops when the value falls under $80, or when you sell below $100. It raises points, not USDG.</li>
      <li><b>From the pool.</b> Amounts are not guaranteed. If the pool holds less than everyone earned, every amount shrinks by the same share.</li>
    </ul>
    <p class="dx-note">Why the change: 100,000 $OXVA could earn as much as 50,000,000. Now rewards follow what you hold and how long your node runs.</p>`],
  ["stocks", "Stock Tokens", "sub", `
    <p>You can take your USDG as a Stock Token: <b>NVDA</b>, <b>AAPL</b> or <b>AMZN</b> on Robinhood Chain. Holders of 500,000 $OXVA can split it into a basket of 50% NVDA, 30% AAPL and 20% AMZN.</p>
    <ul class="dx-list">
      <li>The swap runs from your own wallet through the LI.FI aggregator. Oxva never holds, sells or sends Stock Tokens.</li>
      <li>Holding at least 0.05 of any one Stock Token, together with 500,000 $OXVA, adds +5% time points. It does not add up with a partner token. From January 1 the bonus is +15% and takes $100 worth of one Stock Token.</li>
      <li>Stock Tokens are not available to U.S. persons or in some regions, and the swap is refused there.</li>
    </ul>`],
  ["partners", "Partners", "sub", `
    <p>Projects on Robinhood Chain run a holder boost and a community board with Oxva, free on our side.</p>
    <dl class="dx-facts">
      <div><dt>$OXVA alone</dt><dd>500,000 $OXVA: +5% time points</dd></div>
      <div><dt>With a partner</dt><dd>Plus the partner's token: +5% more</dd></div>
      <div><dt>With a Stock Token</dt><dd>Or a Stock Token: the same +5% more</dd></div>
      <div><dt>Most at once</dt><dd>+10%, and +20% from January 1. A partner token and a Stock Token count once</dd></div>
    </dl>
    <ul class="dx-list">
      <li><b>Pick one partner</b> in the dashboard under Partnership. Your node time counts on its board; you can switch once a day.</li>
      <li><b>Balances</b> are read from Robinhood Chain once a day while your node runs. From January 1 the partner bonus follows every transfer within seconds: sell below $100 and it stops at once.</li>
      <li><b>From January 1</b> the partner bonus is +15% and takes $100 worth of the partner's token. It stops under $80, or when you sell below $100.</li>
      <li><b>Boosts raise points only.</b> They help on the leaderboard and partner boards, not monthly USDG.</li>
    </ul>
    <p><a href="/partners" data-go>See live partners →</a> · Want to partner? <a href="https://t.me/oxvaportal" target="_blank" rel="noopener">Telegram</a> or <a href="mailto:hello@oxva.cloud">hello@oxva.cloud</a>.</p>`],
  ["partner-pools", "Partner pools", "sub", `
    <p class="dx-lead">A partner can add its own reward pool. You earn from it on top of your Oxva rewards.</p>
    <p class="dx-note">Not open yet. It starts when a first partner funds a pool, January 1, 2027 at the earliest. Live pools will show in the dashboard under Partnership.</p>
    <table class="dx-t">
      <thead><tr><th>You hold</th><th>And</th><th>From the partner pool</th></tr></thead>
      <tbody>
        <tr><td>$50 of $OXVA</td><td>$100 of the partner's token</td><td class="mono">up to $5 a month</td></tr>
        <tr><td>$100 of $OXVA</td><td>$100 of the partner's token</td><td class="mono">up to $10 a month</td></tr>
        <tr><td>$150 of $OXVA</td><td>$100 of the partner's token</td><td class="mono">up to $25 a month</td></tr>
      </tbody>
    </table>
    <ul class="dx-list">
      <li><b>Hold both.</b> $OXVA alone or the partner's token alone does not count. The values are in US dollars, so the number of tokens changes with the price.</li>
      <li><b>Run with that partner.</b> Pick it in the dashboard under Partnership. One partner at a time.</li>
      <li><b>Paid by the day.</b> A full day is 20 counted hours, and fewer hours earn the same share. Sell below a tier and that day drops with it.</li>
      <li><b>On top, not instead.</b> Your Oxva rewards stay the same. The partner pays for its own pool, in USDG or its own token.</li>
      <li><b>From the pool.</b> Amounts are not guaranteed. If the pool is smaller than what everyone earned, every amount shrinks by the same share. What is left goes back to the partner.</li>
      <li><b>Claim after it ends.</b> Oxva works out the list from node hours and publishes it on chain. You claim with your own wallet.</li>
    </ul>`],
  ["nodes", "What nodes do", `
    <p>Tasks are read-only requests to Robinhood Chain's public RPC: the latest block number, or the hash of an older block. Nodes cross-check each other, so a wrong answer earns nothing.</p>
    <p>Every answer is also a reading of the RPC itself, taken from real homes:</p>
    <dl class="dx-facts">
      <div><dt>Speed</dt><dd>How fast the RPC answered</dd></div>
      <div><dt>Lag</dt><dd>How many blocks behind it was</dd></div>
      <div><dt>Uptime</dt><dd>Whether it answered at all</dd></div>
    </dl>
    <p>The readings are open: see the <a href="/status" data-go>Status page</a>, or read <a href="/api/status" target="_blank" rel="noopener"><code>/api/status</code></a> as JSON from any site.</p>`],
  ["ai", "Local AI", `
    <p>Optional. Turn on Local AI in the extension and the node downloads one small open model once: <b>all-MiniLM-L6-v2</b>, about 23 MB.</p>
    <p>While you are away it runs on your own computer, on WebGPU when there is one, and turns public text into embeddings. No API key and no cloud service.</p>`],
  ["safety", "Safety", `
    <ul class="dx-list">
      <li>The extension never reads your pages, tabs, history, passwords or cookies, and never mines. What it sends is listed in the <a href="/privacy" data-go>privacy policy</a>.</li>
      <li>Admins never DM first. Anyone who does is not us.</li>
    </ul>
    <div class="dx-ca"><span class="k">Official $OXVA contract · Robinhood Chain</span><code>${OXVA_CA}</code><button class="copy" type="button" data-copy="${OXVA_CA}">Copy</button></div>`],
  ["builders", "For builders", `
    <ul class="dx-list">
      <li><b>RPC data.</b> Read live Robinhood Chain RPC readings from <a href="/api/status" target="_blank" rel="noopener"><code>/api/status</code></a>.</li>
      <li><b>Developer API.</b> Send read-only checks to the network and get every node's answer and which ones agreed. Free, with daily limits: <a href="/developers" data-go>oxva.cloud/developers</a>.</li>
      <li><b>Holder boosts.</b> Projects on Robinhood Chain can run a holder boost and a community board, see <a href="#partners">Partners</a>.</li>
    </ul>`],
  ["open", "Open source", `
    <p>The extension and this website are public at <a href="https://github.com/oxvanode/oxva-node" target="_blank" rel="noopener">github.com/oxvanode/oxva-node</a>. Progress is logged on our <a href="https://heyresearch.xyz/project/oxva-0eefdb" target="_blank" rel="noopener">HEY Research builder page</a>.</p>
    <p>Questions: <a href="https://t.me/oxvaportal" target="_blank" rel="noopener">Telegram</a> or <a href="mailto:hello@oxva.cloud">hello@oxva.cloud</a>.</p>`],
];
/** Docs sections numbered 01, 02…; a "sub" section sits under the one before it as 04.1, 04.2. */
function docNums() {
  let main = 0, sub = 0;
  return DOCS.map((d) => {
    const isSub = d[2] === "sub", body = isSub ? d[3] : d[2];
    if (isSub) sub++; else { main++; sub = 0; }
    const n = String(main).padStart(2, "0") + (isSub ? `.${sub}` : "");
    return { id: d[0], t: d[1], n, sub: isSub, body };
  });
}
/** The three Docs pages, as tabs on top of each of them. */
const DOC_TABS = [["/docs", "Docs"], ["/partners", "Partners"], ["/developers", "Developers"]];
const docTabs = (at) => `<nav class="doc-tabs" aria-label="Docs pages">${DOC_TABS.map(([h, t]) => `<a href="${h}" data-go${h === at ? ' class="on" aria-current="page"' : ""}>${t}</a>`).join("")}</nav>`;
function docsPage(el) {
  el.innerHTML = `
  <section class="dx">
    <header class="dx-head">${docTabs("/docs")}<h1 class="h2">How Oxva works</h1><p class="lede">Everything you need to run a node, in one page.</p></header>
    <figure class="dx-cover"><img src="/assets/cover.jpg?v=1" width="1600" height="900" alt="Oxva: every idle browser is a node. Running on Robinhood Chain."></figure>
    <div class="dx-grid">
      <nav class="dx-toc" aria-label="On this page">${docNums().map(({ id, t, n, sub }) => `<button type="button" class="${sub ? "sub" : ""}" data-jump="${id}"><span class="mono">${n}</span>${t}</button>`).join("")}</nav>
      <div class="dx-body">${docNums().map(({ id, t, n, sub, body }) => `<section class="dx-sec${sub ? " sub" : ""}" id="${id}"><h2><span class="mono">${n}</span>${t}</h2>${body}</section>`).join("")}</div>
    </div>
  </section>`;
  const toc = $(".dx-toc", el), btns = [...toc.querySelectorAll("button")];
  toc.addEventListener("click", (e) => { const b = e.target.closest("[data-jump]"); if (b) document.getElementById(b.dataset.jump)?.scrollIntoView({ behavior: "smooth", block: "start" }); });
  const io = new IntersectionObserver((es) => es.forEach((x) => { if (x.isIntersecting) btns.forEach((b) => b.classList.toggle("on", b.dataset.jump === x.target.id)); }), { rootMargin: "-20% 0px -70% 0px" });
  el.querySelectorAll(".dx-sec").forEach((sec) => io.observe(sec));
  btns[0].classList.add("on");
  const at = location.hash.slice(1);
  if (at && document.getElementById(at)) requestAnimationFrame(() => document.getElementById(at).scrollIntoView({ block: "start" }));
  return () => io.disconnect();
}

// ---------------------------------------------------------------- developers (public docs for the /v1 API)
const codeBlock = (lang, src) => `<div class="dv-code"><div class="dv-code-h"><span>${lang}</span><button class="copy" type="button" data-copy="${esc(src)}">Copy</button></div><pre><code>${esc(src)}</code></pre></div>`;
const DEV_CURL = `curl -X POST https://oxva.cloud/v1/tasks \\
  -H "Authorization: Bearer $OXVA_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"type":"rpc_check","endpoint":"https://robinhood.drpc.org","block":1000000}'

curl https://oxva.cloud/v1/tasks/42 -H "Authorization: Bearer $OXVA_KEY"`;
const DEV_JS = `const KEY = process.env.OXVA_KEY;
const api = (path, body) => fetch("https://oxva.cloud/v1" + path, {
  method: body ? "POST" : "GET",
  headers: { authorization: \`Bearer \${KEY}\`, "content-type": "application/json" },
  body: body && JSON.stringify(body),
}).then((r) => r.json());

const task = await api("/tasks", { type: "rpc_check", endpoint: "https://robinhood.drpc.org" });
let t = task;
while (t.status === "queued" || t.status === "running") {
  await new Promise((r) => setTimeout(r, 60_000)); // nodes check in every 10 minutes
  t = await api(\`/tasks/\${task.id}\`);
}
for (const c of t.checks) console.log(c.check, c.status, c.agreed, c.answers);`;
const DEV_PY = `import os, time, requests

KEY = os.environ["OXVA_KEY"]
H = {"Authorization": f"Bearer {KEY}"}

task = requests.post("https://oxva.cloud/v1/tasks", headers=H,
                     json={"type": "embed", "text": "Robinhood Chain is an Arbitrum Orbit L2."}).json()
while task["status"] in ("queued", "running"):
    time.sleep(60)
    task = requests.get(f"https://oxva.cloud/v1/tasks/{task['id']}", headers=H).json()

emb = task["checks"][0]
print(emb["status"], len(emb["agreed"]["vector"]) if emb["agreed"] else None)`;
const DEV_SHAPE = `{
  "id": 42,
  "type": "rpc_check",
  "status": "done",            // queued | running | done | failed
  "created": 1797350000,
  "input": { "endpoint": "https://robinhood.drpc.org", "chain": 4663, "block": 1000000 },
  "checks": [
    {
      "check": "block_hash",     // head | block_hash | embedding
      "status": "agreed",        // waiting | running | agreed | no_agreement
      "needed": 3, "answered": 3,
      "agreed": "0x8f…c1",
      "answers": [
        { "node": "oxv-3f4c…a5d0", "answer": "0x8f…c1", "verdict": "agrees",
          "latencyMs": 212, "country": "ID", "datacenter": false, "at": 1797350420 }
      ]
    }
  ]
}`;
const DEVDOCS = [
  ["start", "Quickstart", `
    <p class="dx-lead">Send a read-only check, let three Oxva nodes run it from real home connections, and read back every answer and which ones agreed.</p>
    <ol class="dv-steps">
      <li><b>Get a key.</b> Sign in on the <a href="/dashboard/developers" data-go>dashboard</a> and press Create key. It is shown once; Oxva keeps only a hash.</li>
      <li><b>Submit a task.</b> <code>POST /v1/tasks</code> with your key as a Bearer token.</li>
      <li><b>Read the result.</b> <code>GET /v1/tasks/:id</code>. Nodes check in every 10 minutes, so most tasks finish in 10 to 30.</li>
    </ol>
    ${codeBlock("curl", DEV_CURL)}`],
  ["types", "Task types", `
    <p>Only checks nodes already run safely. No code, no arbitrary URLs or methods.</p>
    <dl class="dv-types">
      <div><dt><code>rpc_check</code></dt><dd>Nodes call <code>eth_blockNumber</code> on the endpoint and report the height, latency, country and how many blocks it was behind. Add <code>"block"</code> (a settled block number) and they also fetch that block's hash, which has one right answer.<br><span class="mute">Fields: <code>endpoint</code> (default <code>https://robinhood.drpc.org</code>, or any <code>*.chain.robinhood.com</code> host), <code>chain</code> (4663), <code>block</code>.</span></dd></div>
      <div><dt><code>embed</code></dt><dd>Nodes running Local AI turn up to 1,000 characters of text into a 384-number vector (all-MiniLM-L6-v2). The vector most nodes agree with is returned.<br><span class="mute">Fields: <code>text</code>. Several node operators see the text, so send nothing private.</span></dd></div>
    </dl>`],
  ["verify", "How results are checked", `
    <p>Each check goes to <b>three nodes owned by three different wallets</b>. Their answers are compared: block hashes must match exactly, a height must be within a few seconds of the chain head at the moment that node read it (Robinhood Chain makes about 10 blocks a second), vectors must point the same way. The agreed answer is returned with every node's own answer and a verdict, <b>agrees</b> or <b>differs</b>.</p>
    <p>A check that does not get two matching answers within 30 minutes ends as <code>no_agreement</code>. Nodes earn their normal task points for right answers.</p>`],
  ["js", "JavaScript", codeBlock("JavaScript (Node 18+ or a browser)", DEV_JS)],
  ["python", "Python", codeBlock("Python 3", DEV_PY)],
  ["shape", "Responses", `
    <p><code>GET /v1/tasks/:id</code> returns:</p>${codeBlock("JSON", DEV_SHAPE)}
    <p><code>GET /v1/tasks</code> lists your latest tasks (<code>?limit=</code> up to 50, <code>?before=</code> an id). <code>GET /v1/usage</code> shows today's count against your quota. Errors come back as <code>{"error": "…"}</code> with a 400, 401, 404, 413 or 429 status.</p>`],
  ["limits", "Limits", `
    <dl class="dx-facts">
      <div><dt>Tasks per key</dt><dd>100 a day</dd></div>
      <div><dt>Per wallet</dt><dd>200 a day, 3 keys</dd></div>
      <div><dt>Rate</dt><dd>10 a minute</dd></div>
      <div><dt>Unfinished</dt><dd>20 per key</dd></div>
    </dl>
    <p>Quotas reset at 00:00 UTC. Request bodies are capped at 2 KB. Each target host gets at most 30 checks every 10 minutes from the whole network, so Oxva can never flood an endpoint. Endpoints must be <b>https</b> on a public host name; IP addresses, private and local hosts are refused.</p>
    <p class="dv-beta"><b>Free to use</b> within the limits above. Paid tasks for heavier work arrive in Stage 2.</p>`],
];
function developersPage(el) {
  el.innerHTML = `
  <section class="dx dv">
    <header class="dx-head">${docTabs("/developers")}<h1 class="h2">Checks you can verify.</h1>
      <p class="lede">A small REST API. Real browsers run your read-only checks on Robinhood Chain, and you see which nodes agreed.</p>
      <div class="acts"><a class="b b-solid" href="/dashboard/developers" data-go>Get an API key</a><button class="b b-glass" type="button" data-jump="start">Quickstart</button></div></header>
    <div class="dx-grid">
      <nav class="dx-toc" aria-label="On this page">${DEVDOCS.map(([id, t], i) => `<button type="button" data-jump="${id}"><span class="mono">${String(i + 1).padStart(2, "0")}</span>${t}</button>`).join("")}</nav>
      <div class="dx-body">${DEVDOCS.map(([id, t, body], i) => `<section class="dx-sec" id="${id}"><h2><span class="mono">${String(i + 1).padStart(2, "0")}</span>${t}</h2>${body}</section>`).join("")}</div>
    </div>
  </section>`;
  const toc = $(".dx-toc", el), btns = [...toc.querySelectorAll("button")];
  el.addEventListener("click", (e) => { const b = e.target.closest("[data-jump]"); if (b) document.getElementById(b.dataset.jump)?.scrollIntoView({ behavior: "smooth", block: "start" }); });
  const io = new IntersectionObserver((es) => es.forEach((x) => { if (x.isIntersecting) btns.forEach((b) => b.classList.toggle("on", b.dataset.jump === x.target.id)); }), { rootMargin: "-20% 0px -70% 0px" });
  el.querySelectorAll(".dx-sec").forEach((sec) => io.observe(sec));
  btns[0].classList.add("on");
  return () => io.disconnect();
}

// ---------------------------------------------------------------- partners
const day = (t) => new Date(t * 1000).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const amt = (v) => Number(v).toLocaleString("en-US", { maximumFractionDigits: 4 });
const holdRule = (p) => (p.token && p.boost ? `Hold ${amt(p.minBalance)} ${esc(p.symbol ?? "tokens")}${p.needOxva ? ` and ${amt(p.needOxva)} OXVA` : ""}: <b>+${(p.soloBoost || 0) + p.boost}%</b> time points` : "Community board");

/** Join the partner from a stored link, once signed in. Quiet when there is nothing to do. */
async function joinStoredPartner() {
  const slug = localStorage.getItem(PARTNER_KEY);
  if (!slug || !S.me) return;
  localStorage.removeItem(PARTNER_KEY);
  try {
    const r = await api("/api/partners/join", { body: { slug } });
    if (r.joined) flash(`You joined the ${slug.toUpperCase()} community on Oxva.`);
  } catch { /* campaign over or unknown: nothing to join */ }
}

const COUNTRY = (() => { try { return new Intl.DisplayNames(["en"], { type: "region" }); } catch { return null; } })();
async function statusPage(el) {
  let timer;
  const draw = async () => {
    let d;
    try { d = await api("/api/status"); } catch { el.innerHTML = `<section class="legal pp st"><p class="eyebrow">Status</p><h1 class="h2">Could not load the data.</h1><p class="pp-lede">Try again in a minute.</p></section>`; return; }
    const e = d.endpoints?.[0];
    const up = e?.state === "up";
    const hours = d.hourly ?? [];
    const max = Math.max(1, ...hours.map((h) => h.p50Ms ?? 0));
    const bars = hours.map((h) => {
      const t = new Date(h.hour * 1000).toLocaleTimeString("en-US", { hour: "numeric", hour12: true });
      return h.p50Ms == null ? `<i class="st-na" title="${t}: no reads"></i>` : `<i style="height:${Math.max(8, Math.round((h.p50Ms / max) * 100))}%" title="${t}: ${h.p50Ms} ms median, ${h.samples} reads"></i>`;
    }).join("");
    el.innerHTML = `<section class="legal pp st">
      <p class="eyebrow">Status</p>
      <h1 class="h2">Robinhood Chain, measured from home.</h1>
      <p class="pp-lede">Oxva nodes read the chain's public RPC from real browsers and report how fast and how fresh it is. Last 24 hours.</p>
      ${e ? `<div class="panel st-main">
        <div class="st-ep"><span class="st-dot${up ? "" : " down"}"></span><b>${esc(e.endpoint)}</b><span class="st-state">${up ? "Up" : esc(e.state ?? "unknown")}</span><span class="mute st-last">last read ${ago(e.lastAt)}</span></div>
        <div class="st-nums">
          <div><span>Median response</span><b>${n0(e.p50Ms)}<small>ms</small></b></div>
          <div><span>Slowest 5%</span><b>${n0(e.p95Ms)}<small>ms</small></b></div>
          <div><span>Behind the chain</span><b>${n0(e.lagBlocks)}<small>block${e.lagBlocks === 1 ? "" : "s"}</small></b></div>
          <div><span>Latest block</span><b class="st-head">#${n0(e.head)}</b></div>
        </div>
        <div class="st-chart"><div class="st-ch"><span>Median response by hour</span><span class="mute">24h ago → now</span></div><div class="st-bars">${bars}</div></div>
      </div>` : `<div class="panel"><p class="empty">No reads in the last 24 hours yet.</p></div>`}
      <div class="panel st-by">
        <div class="ch"><h3>Measured by</h3><span class="k">${n0(d.measuredBy?.nodes)} node${d.measuredBy?.nodes === 1 ? "" : "s"} · ${n0(d.measuredBy?.countries)} countr${d.measuredBy?.countries === 1 ? "y" : "ies"} · ${n0(d.measuredBy?.samples)} reads</span></div>
        ${(d.countries ?? []).length ? `<table class="t"><thead><tr><th>Country</th><th class="hrs">Nodes</th><th class="hrs">Median</th><th class="r">Behind</th></tr></thead><tbody>
          ${d.countries.map((c) => `<tr><td>${esc(COUNTRY?.of(c.country) ?? c.country)}</td><td class="hrs">${n0(c.nodes)}</td><td class="hrs">${n0(c.p50Ms)} ms</td><td class="r">${n0(c.lagBlocks)}</td></tr>`).join("")}</tbody></table>` : `<p class="empty">No countries yet.</p>`}
        <p class="st-note">More nodes in more places make this more accurate. <a href="${STORE_URL}" target="_blank" rel="noopener">Run a node</a> · <a href="/api/status" target="_blank" rel="noopener">Raw data (API)</a></p>
      </div>
    </section>`;
  };
  await draw();
  timer = setInterval(() => { if (!document.hidden) draw(); }, 30000);
  return () => clearInterval(timer);
}

async function partnersPage(el, q) {
  const slug = q.get("c");
  if (slug) return communityPage(el, slug);
  const list = (await api("/api/partners").catch(() => ({ data: [] }))).data;
  el.innerHTML = `<section class="legal pp">
    ${docTabs("/partners")}
    <h1 class="h2">Run a campaign with Oxva.</h1>
    <p class="pp-lede">For projects on Robinhood Chain. Your holders earn more, your community gets its own board. Free on our side.</p>
    <div class="pp-how">
      <div><span class="k">01</span><h3>Holder boost</h3><p>Wallets holding your token (and 500,000 $OXVA) earn +5% more time points on top of the $OXVA boost. We read balances on Robinhood Chain once a day; sell and the boost stops.</p></div>
      <div><span class="k">02</span><h3>Community board</h3><p>Your own link. Everyone who joins through it lands on your board: members, nodes online, hours this month.</p></div>
      <div><span class="k">03</span><h3>Joint rewards</h3><p>Want to go further? Add your token or USDG for the top nodes in your community. All of it goes to them.</p></div>
    </div>
    <div class="panel pp-list">
      <div class="ch"><h3>Running now</h3><span class="k">${list.length} campaign${list.length === 1 ? "" : "s"}</span></div>
      ${list.length ? `<table class="t"><thead><tr><th>Partner</th><th>Boost</th><th class="hrs">Members</th><th class="hrs">Online</th><th class="r">Ends</th></tr></thead><tbody>
        ${list.map((p) => `<tr><td><a href="/partners?c=${esc(p.slug)}" data-go><b>${esc(p.name)}</b></a>${p.status === "soon" ? ` <span class="mute">· from ${day(p.starts)}</span>` : ""}</td><td>${holdRule(p)}</td><td class="hrs">${n0(p.members)}</td><td class="hrs">${n0(p.online)}</td><td class="r mute">${day(p.ends)}</td></tr>`).join("")}</tbody></table>`
        : `<p class="empty">None yet. Be the first.</p>`}
    </div>
    <div class="panel pp-ask">
      <div><h3>Building on Robinhood Chain?</h3><p>Tell us your project and token. A campaign runs 30 days and can be extended.</p></div>
      <div class="acts"><a class="b b-solid" href="https://x.com/oxvanode_" target="_blank" rel="noopener">DM us on X</a><a class="b b-glass" href="mailto:hello@oxva.cloud">hello@oxva.cloud</a></div>
    </div>
  </section>`;
}

async function communityPage(el, slug) {
  let p;
  try { p = await api(`/api/partners/${encodeURIComponent(slug)}`); } catch (e) {
    el.innerHTML = `<section class="legal pp"><p class="eyebrow">Partners</p><h1 class="h2">Not found.</h1><p class="pp-lede"><a href="/partners" data-go>See all partners →</a></p></section>`; return;
  }
  // a campaign with no partner links is a holder bonus Oxva runs on its own, not a partnership
  const partnered = p.kind !== "holder";
  document.title = partnered ? `${p.name} × Oxva` : `${p.name} · Oxva`;
  const mine = p.me?.community?.slug === p.slug, other = p.me?.community && !mine;
  const tok = p.me?.tokens?.find((t) => t.slug === p.slug);
  const sym = esc(p.symbol ?? "tokens");
  const join = p.kind === "holder" ? (p.status !== "live" ? `<p class="k">${p.status === "soon" ? `Starts ${day(p.starts)}` : "This bonus has ended."}</p>`
      : !S.me ? `<button class="b b-solid" type="button" data-signin>Connect wallet to check</button>`
      : `<button class="b b-acc" type="button" data-hcheck>Check my ${sym}</button>`)
    : p.status !== "live" ? `<p class="k">${p.status === "soon" ? `Starts ${day(p.starts)}` : "This campaign has ended."}</p>`
    : !S.me ? `<button class="b b-solid" type="button" data-signin>Connect wallet to join</button>`
    : mine ? `<p class="pp-in">You are in this community.</p>`
    : other ? `<p class="k">Your wallet is already in the ${esc(p.me.community.name)} community.</p>`
    : `<button class="b b-acc" type="button" data-join="${esc(p.slug)}">Join ${esc(p.name)}</button>`;
  el.innerHTML = `<section class="legal pp">
    <p class="eyebrow"><a href="/partners" data-go>Partners</a> / ${esc(p.name)}</p>
    <h1 class="h2">${esc(p.name)} <span class="mute">${partnered ? "× Oxva" : "· holder bonus"}</span></h1>
    <p class="pp-lede">${p.note ? esc(p.note) + " " : ""}${p.status === "live" ? `Running until ${day(p.ends)}.` : p.status === "soon" ? `Starts ${day(p.starts)}.` : `Ended ${day(p.ends)}.`}
      ${p.x ? `<a href="${esc(p.x)}" target="_blank" rel="noopener">X</a>` : ""} ${p.site ? `<a href="${esc(p.site)}" target="_blank" rel="noopener">Website</a>` : ""}</p>
    <div class="panel pp-top">
      <div class="pp-stats">
        <div><span class="k">${p.kind === "holder" ? "HOLDERS" : "MEMBERS"}</span><b>${n0(p.members)}</b></div><div><span class="k">NODES ONLINE</span><b>${n0(p.online)}</b></div>
        <div><span class="k">HOURS THIS MONTH</span><b>${n0(p.hoursMonth)}</b></div>${p.token && p.kind !== "holder" ? `<div><span class="k">HOLDERS BOOSTED</span><b>${n0(p.holders)}</b></div>` : ""}
      </div>
      <div class="pp-rule"><p>${holdRule(p)}${p.token ? ` · <a class="mono" href="https://robinhoodchain.blockscout.com/token/${esc(p.token)}" target="_blank" rel="noopener">${esc(short(p.token))}</a>` : ""}</p>
        ${tok ? `<p class="k">${tok.balance == null ? `Not checked yet. Press Check, or it runs once a day while your node is online.` : `You hold ${amt(tok.balance)} ${esc(tok.symbol ?? "")}${tok.ok ? " · boost on" : p.me?.needOxva && !p.me.oxvaOk && tok.balance >= tok.minBalance ? ` · also hold ${amt(p.me.needOxva)} OXVA in this wallet` : ` · ${amt(tok.minBalance)} needed`}`}</p>` : ""}
        <div class="acts">${join}${lpFor(p) ? `<button class="b b-glass" type="button" data-lp="${esc(p.slug)}">Live LP →</button>` : ""}<a class="b b-glass" href="/#install" data-go>Get the extension</a></div>
        <span class="cmd"><code>${esc(p.link)}</code><button class="copy" type="button" data-copy="${esc(p.link)}">Copy link</button></span></div>
    </div>
    <div class="panel"><div class="ch"><h3>${p.kind === "holder" ? `${sym} holders running nodes` : "Community board"}</h3><span class="k">since ${day(p.boardFrom)}</span></div>
      ${p.board.length ? `<table class="t lb"><thead><tr><th>#</th><th>Wallet</th><th class="hrs">Hours</th><th class="r">Points</th></tr></thead><tbody>
        ${p.board.map((r) => `<tr class="${r.me ? "me" : ""}"><td class="mono">${r.rank}</td><td class="mono">${esc(r.wallet)}${r.me ? ` <span class="you">you</span>` : ""}</td><td class="hrs">${n0(r.hours)}</td><td class="r">${n0(r.points)}</td></tr>`).join("")}</tbody></table>`
        : `<p class="empty">${p.kind === "holder" ? `No wallet checked with ${amt(p.minBalance)}+ ${sym} yet.` : "No members yet. Share the link above."}</p>`}</div>
  </section>`;
}

// ---------------------------------------------------------------- router
let cleanup = null;
function go(to) {
  const u = new URL(to, location.href);
  if (u.pathname === location.pathname && u.hash) {
    history.pushState(null, "", u.hash);
    document.getElementById(u.hash.slice(1))?.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
    return;
  }
  history.pushState(null, "", u.pathname + u.search + u.hash);
  render();
}
async function render() {
  if (cleanup) { cleanup(); cleanup = null; }
  const path = location.pathname.replace(/\/+$/, "") || "/";
  navRight();
  document.querySelectorAll(".links a").forEach((a) => a.classList.toggle("on", a.getAttribute("href") === path));
  const docs = document.querySelector(".sub-w"); // the Docs menu: lit on all three of its pages, closed after a choice
  if (docs) {
    docs.firstElementChild.classList.toggle("on", DOC_TABS.some(([h]) => h === path));
    if (docs.contains(document.activeElement)) document.activeElement.blur();
    docs.classList.add("shut"); docs.onpointerleave = docs.onfocusin = () => docs.classList.remove("shut");
    if (!docs.matches(":hover")) docs.classList.remove("shut");
  }
  const root = $("#root");
  if (path === "/dashboard" || path.startsWith("/dashboard/")) {
    const sub = path.slice("/dashboard/".length);
    const known = sub === "owner" ? ["owner", "Owner"] : DPAGES.find(([p]) => p === sub);
    document.title = `${known?.[1] ?? "Dashboard"} · Oxva`;
    cleanup = await dashboard(root, new URLSearchParams(location.search), known ? sub : "");
  }
  else if (path === "/status") { document.title = "Status · Oxva"; cleanup = await statusPage(root); }
  else if (path === "/partners") { document.title = "Partners · Oxva"; await partnersPage(root, new URLSearchParams(location.search)); }
  else if (path === "/docs") { document.title = "Docs · Oxva"; cleanup = docsPage(root); }
  else if (path === "/developers") { document.title = "Developers · Oxva"; cleanup = developersPage(root); }
  else if (LEGAL[path]) { document.title = `${LEGAL[path].title} · Oxva`; legal(root, LEGAL[path]); }
  else { document.title = "Oxva — the shared computer"; cleanup = await landing(root); }
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  else scrollTo(0, 0);
  reveal();
}
function reveal() {
  const els = document.querySelectorAll(".rv:not(.in)");
  if (reduce || !("IntersectionObserver" in window)) { els.forEach((e) => e.classList.add("in")); return; }
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" });
  els.forEach((e) => io.observe(e));
}

document.addEventListener("click", async (e) => {
  const wc = e.target.closest("[data-wcopy]");
  if (wc) { navigator.clipboard.writeText(wc.dataset.wcopy).then(() => flash("Link copied. Paste it in your wallet's browser."), () => flash(wc.dataset.wcopy)); return; }
  const si = e.target.closest("[data-signin]");
  if (si) {
    si.disabled = true;
    const was = si.textContent;
    si.textContent = "Check your wallet…";
    try { await signIn(); await joinStoredPartner(); render(); } catch (err) { flash(walletError(err), true); si.disabled = false; si.textContent = was; }
    return;
  }
  if (e.target.closest("[data-signout]")) { await api("/auth/logout", { method: "POST" }).catch(() => {}); S.me = null; go("/"); return; }
  const sq = e.target.closest(".hm-strip i[data-w]");
  if (sq) { pickWindow(sq); return; }
  const hc = e.target.closest("[data-hcheck]");
  if (hc) {
    hc.disabled = true;
    try { const m = await api("/api/partners/check", { method: "POST" }); flash(m.boost ? `Boost on: +${m.boost}% time points.` : "Checked. Not enough tokens in this wallet yet."); render(); }
    catch (err) { flash(err.message, true); hc.disabled = false; }
    return;
  }
  const j = e.target.closest("[data-join]");
  if (j) {
    j.disabled = true;
    try { const r = await api("/api/partners/join", { body: { slug: j.dataset.join } }); flash(r.joined ? "Joined. Your node time now counts on this board." : "Your wallet is already in another community."); render(); }
    catch (err) { flash(err.message, true); j.disabled = false; }
    return;
  }
  const dn = e.target.closest("[data-devnew]");
  if (dn) {
    dn.disabled = true;
    try { const k = await api("/api/dev/keys", { body: { name: $("#dv-name")?.value ?? "" } }); window.dispatchEvent(new CustomEvent("oxva:newkey", { detail: k.key })); }
    catch (err) { flash(err.message, true); dn.disabled = false; }
    return;
  }
  const dr = e.target.closest("[data-devrevoke]");
  if (dr) {
    if (!confirm("Revoke this key? Apps using it stop working at once.")) return;
    dr.disabled = true;
    try { await api(`/api/dev/keys/${encodeURIComponent(dr.dataset.devrevoke)}`, { method: "DELETE" }); flash("Key revoked."); window.dispatchEvent(new CustomEvent("oxva:newkey", { detail: null })); }
    catch (err) { flash(err.message, true); dr.disabled = false; }
    return;
  }
  const oh = e.target.closest("[data-oxhold]");
  if (oh) {
    oh.disabled = true;
    try { const h = await api("/api/rewards/hold", { body: {} }); flash(h.ok ? "You hold enough $OXVA for the monthly USDG." : `Read ${n0(Math.floor(h.balance ?? 0))} $OXVA. You need ${n0(h.need)}.`, !h.ok); render(); }
    catch (err) { flash(err.message, true); oh.disabled = false; }
    return;
  }
  const c = e.target.closest("[data-copy]");
  if (c) { copyText(c.dataset.copy).then((ok) => (ok ? flash(c.classList.contains("ca-btn") ? "Contract address copied" : "Copied") : flash("Copy did not work; select the text instead.", true))); return; }
  const a = e.target.closest("a[data-go]");
  if (a && !e.metaKey && !e.ctrlKey && !e.shiftKey && e.button === 0) { e.preventDefault(); go(a.getAttribute("href")); }
});
addEventListener("popstate", render);

// one square of today's roll calls: what it was, and the points it brought
function pickWindow(sq) {
  const wrap = sq.closest(".hm-strip-w"), box = wrap.querySelector(".hm-pick");
  wrap.querySelectorAll(".hm-strip i.sel").forEach((x) => x.classList.remove("sel"));
  sq.classList.add("sel");
  const w = Number(sq.dataset.w), hh = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  const span = `${hh(w * 10)}–${hh(w * 10 + 10)} UTC`;
  const p = Number(sq.dataset.p || 0), n = Number(sq.dataset.n || 0);
  const pts = p.toLocaleString("en-US", { maximumFractionDigits: 1 });
  box.className = `hm-pick ${sq.dataset.s}`;
  box.innerHTML = sq.dataset.s === "ok"
    ? `<b class="hm-pp">+${pts}</b><span><strong>${span}</strong>${n} node${n === 1 ? "" : "s"} counted · ten minutes online</span>`
    : sq.dataset.s === "now"
      ? `<b class="hm-pp">…</b><span><strong>${span}</strong>Happening now. Points land when this window closes.</span>`
      : `<b class="hm-pp">0</b><span><strong>${span}</strong>Missed. No browser was online for this window.</span>`;
  box.hidden = false;
  box.classList.remove("in"); void box.offsetWidth; box.classList.add("in");
  if (sq.dataset.s !== "ok" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  sq.classList.remove("pop"); void sq.offsetWidth; sq.classList.add("pop");
  const r = sq.getBoundingClientRect(), wr = wrap.getBoundingClientRect();
  const fly = document.createElement("span");
  fly.className = "hm-fly"; fly.textContent = `+${pts}`;
  fly.style.left = `${r.left - wr.left + r.width / 2}px`; fly.style.top = `${r.top - wr.top}px`;
  wrap.appendChild(fly);
  fly.addEventListener("animationend", () => fly.remove());
}

// ------------------------------------------------------------------ sky
// A painted sky with a sea of clouds, drawn in canvas. Clouds drift slowly.
const SKIES = {
  day: { top: "#3f86b4", mid: "#86bdd8", low: "#d9ebf2", haze: "rgba(245,250,252,.9)", cloud: [255, 255, 255], sun: "rgba(255,255,255,.55)" },
  dusk: { top: "#1d2a44", mid: "#5b6f9c", low: "#e3a98c", haze: "rgba(250,214,190,.75)", cloud: [255, 236, 226], sun: "rgba(255,226,200,.6)" },
  pale: { top: "#6fa6c7", mid: "#a8d0e2", low: "#eef5f7", haze: "rgba(248,251,252,.95)", cloud: [255, 255, 255], sun: "rgba(255,255,255,.4)" },
};
function cloudSprite(rgb) {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grd.addColorStop(0, `rgba(${rgb},.95)`);
  grd.addColorStop(0.45, `rgba(${rgb},.55)`);
  grd.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grd;
  g.fillRect(0, 0, 256, 256);
  return c;
}
// pointer parallax shared by skies that ask for it: VIEW eases toward the pointer
const VIEW = { x: 0, y: 0, tx: 0, ty: 0 };
if (!reduce) addEventListener("pointermove", (e) => { VIEW.tx = e.clientX / innerWidth - 0.5; VIEW.ty = e.clientY / innerHeight - 0.5; }, { passive: true });
function sky(canvas, kind = "day", { sea = 0.38, seed = 7, par = false } = {}) {
  const P = SKIES[kind] ?? SKIES.day;
  const ctx = canvas.getContext("2d");
  const sprite = cloudSprite(P.cloud.join(","));
  let w = 0, h = 0, raf = 0, visible = true;
  let rnd = seed;
  const rand = () => ((rnd = (rnd * 16807) % 2147483647) / 2147483647);
  // puffs: x in 0..1, y in sea band (0 = top of band), size, speed
  const puffs = Array.from({ length: 150 }, () => {
    const y = Math.pow(rand(), 0.7);
    return { x: rand(), y, s: 0.05 + 0.16 * y + rand() * 0.08, v: (0.000004 + rand() * 0.000006) * (0.4 + y), a: 0.35 + rand() * 0.5 };
  }).sort((a, b) => a.y - b.y);
  const wisps = Array.from({ length: 14 }, () => ({ x: rand(), y: 0.08 + rand() * 0.35, s: 0.08 + rand() * 0.12, v: 0.000003 + rand() * 0.000004 }));
  const size = () => {
    const dpr = Math.min(2, devicePixelRatio || 1);
    const b = canvas.getBoundingClientRect();
    w = b.width; h = b.height;
    canvas.width = Math.max(1, w * dpr); canvas.height = Math.max(1, h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (reduce) frame(0);
  };
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
  io.observe(canvas);
  const ro = new ResizeObserver(size);
  ro.observe(canvas);
  let last = 0;
  function frame(t) {
    const dt = last ? Math.min(64, t - last) : 16; last = t;
    if (visible || reduce) {
      if (par) { VIEW.x += (VIEW.tx - VIEW.x) * 0.04; VIEW.y += (VIEW.ty - VIEW.y) * 0.04; }
      const px = par ? VIEW.x : 0, py = par ? VIEW.y : 0;
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, P.top); g.addColorStop(0.55, P.mid); g.addColorStop(1, P.low);
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      const sun = ctx.createRadialGradient(w * 0.62, h * 0.2, 0, w * 0.62, h * 0.2, Math.max(w, h) * 0.5);
      sun.addColorStop(0, P.sun); sun.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = sun; ctx.fillRect(0, 0, w, h);
      const unit = Math.max(w, h);
      for (const p of wisps) {
        if (!reduce) p.x = (p.x + p.v * dt) % 1.2;
        const s = p.s * unit;
        ctx.globalAlpha = 0.28;
        ctx.drawImage(sprite, (p.x - 0.1) * w - s - px * 14, p.y * h - s * 0.18 - py * 6, s * 2, s * 0.36);
      }
      const top = h * (1 - sea);
      for (const p of puffs) {
        if (!reduce) p.x = (p.x + p.v * dt) % 1.25;
        const s = p.s * unit;
        ctx.globalAlpha = p.a;
        ctx.drawImage(sprite, (p.x - 0.12) * w - s - px * (18 + 46 * p.y), top + p.y * (h - top) - s * 0.42 - py * (6 + 18 * p.y), s * 2, s * 0.84);
      }
      ctx.globalAlpha = 1;
      const mist = ctx.createLinearGradient(0, top - h * 0.08, 0, h);
      mist.addColorStop(0, "rgba(255,255,255,0)"); mist.addColorStop(1, P.haze);
      ctx.fillStyle = mist; ctx.fillRect(0, top - h * 0.08, w, h);
    }
    if (!reduce) raf = requestAnimationFrame(frame);
  }
  size();
  if (!reduce) raf = requestAnimationFrame(frame);
  return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); };
}
function skies(root) {
  const stops = [...root.querySelectorAll("canvas[data-sky]")].map((c) => sky(c, c.dataset.sky, { sea: Number(c.dataset.sea ?? 0.38), seed: Number(c.dataset.seed ?? 7), par: "par" in c.dataset }));
  return () => stops.forEach((s) => s());
}

// ---------------------------------------------------------------- widget
// The glass node card, laid out sideways: a ring counting to the next roll call, facts beside it.
const RING_R = 64, RING_C = 2 * Math.PI * RING_R;
function widget({ label, id, status, on, next, rows, log }) {
  return `<div class="widget" data-next="${next ?? ""}">
    <div class="w-top"><svg viewBox="0 0 100 100" aria-hidden="true" data-mark></svg><div class="w-id"><span>${esc(label)}</span><b>${esc(id)}</b></div><span class="pill${on ? " on" : ""}"><i></i>${esc(status)}</span></div>
    <div class="w-body">
      <div class="w-ring"><svg viewBox="0 0 140 140" aria-hidden="true"><circle class="trk" cx="70" cy="70" r="${RING_R}"/><circle class="arc" cx="70" cy="70" r="${RING_R}" stroke-dasharray="${RING_C}" stroke-dashoffset="${RING_C}"/></svg>
        <div><div class="k">Next roll call</div><div class="big" data-count>—</div></div></div>
      <dl class="w-rows">${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
    </div>
    <div class="w-log">${esc(log)}</div>
  </div>`;
}
function tickWidgets(root) {
  const now = Date.now() / 1000;
  root.querySelectorAll("[data-nx]").forEach((e) => {
    const t = Number(e.dataset.nx);
    e.textContent = !t ? "—" : t - now > 0 ? mmss(Math.round(t - now)).replace("m ", ":").replace("s", "") : "Due";
  });
  root.querySelectorAll(".widget[data-next]").forEach((wd) => {
    const next = Number(wd.dataset.next);
    const cnt = wd.querySelector("[data-count]");
    const arc = wd.querySelector(".arc");
    if (!next) { cnt.textContent = "—"; arc.style.strokeDashoffset = RING_C; return; }
    const left = Math.max(0, Math.round(next - now));
    cnt.textContent = left > 0 ? mmss(left) : "Due";
    arc.style.strokeDashoffset = String(RING_C * (left / 600));
  });
}
const nextWindow = () => (Math.floor(Date.now() / 1000 / 600) + 1) * 600;
const clockNow = () => new Date().toTimeString().slice(0, 8);

// --------------------------------------------------------------- landing
const USES = [
  ["Earn", "Lend the computer you already own. <b>Every minute your browser answers roll call earns a point</b>, and right answers earn more.",
    [["1", "point a minute"], ["5", "per right answer"], ["10%", "of invites' points"]]],
  ["Verify", "Every task goes to three different wallets. <b>The answer most of them give is kept</b>; the others earn nothing.",
    [["3", "nodes per task"], ["2 of 3", "must agree"], ["≈5 s", "head window"]]],
  ["Read the chain", "Nodes read Robinhood Chain from many homes at once. <b>Together they see the chain from everywhere</b>, not one data center.",
    [["Block", "height, today"], ["Median", "kept as answer"], ["24h", "latency per node"]]],
  ["Build", "Developer API: <b>send your own read-only checks</b> through a small API at <a href=\"/developers\" data-go>/developers</a>. Paid tasks arrive in Stage 2.",
    [["Stage 2", "paid tasks"], ["Stage 3", "deploy from CLI"], ["WASM", "sandboxed"]]],
  ["Everyone", "A laptop on the kitchen table counts the same as a desk in an office. <b>One connection, one clock.</b>",
    [["5", "devices per wallet"], ["1", "clock per connection"], ["0", "for server IPs"]]],
];
const WORDS = ["on your desk.", "in your kitchen.", "on every laptop.", "all of us."];
const STEPS = [
  ["Install the extension", "Oxva Node runs in Chrome, Edge, Brave or Arc. It makes its own key and never touches your tabs, history or passwords."],
  ["Link your wallet", "Press Link and sign one message on Robinhood Chain. No gas, no funds move. Up to five browsers per wallet."],
  ["Accrue time", "Every ten minutes the network takes roll call. Time online and right answers turn into points."],
];

async function landing(el) {
  el.innerHTML = `
  <section class="hero" id="hero">
    <canvas data-sky="day" data-sea="0.46" data-par aria-hidden="true"></canvas>
    <div class="hero-in">
      <h1 class="display"><span class="ln"><span>Your browser, working.</span></span></h1>
      <p class="lede">Keep Chrome open. Oxva Node earns points for every minute online.</p>
      <div class="acts"><a class="b b-solid b-lg" href="${STORE_URL}" target="_blank" rel="noopener">${CHROME_ICON}Add to Chrome</a><a class="b b-glass b-lg" href="/dashboard" data-go>Open dashboard</a></div>
      ${caBlock()}
    </div>
    <div class="hero-win" aria-hidden="true">
      <div class="hw-bar"><i></i><i></i><i></i><span class="hw-url">any website you visit</span><span class="hw-ext"><svg viewBox="0 0 100 100" data-mark></svg></span></div>
      <div class="hw-page"><span style="width:38%"></span><span style="width:72%"></span><span style="width:64%"></span><span style="width:56%"></span><span style="width:68%"></span><span style="width:44%"></span></div>
      <div class="hero-card" id="net-widget"></div>
    </div>
  </section>

  <section class="swap">
    <h2 class="h2 rv">The next supercomputer is <span class="words" aria-live="off">${WORDS.map((w, i) => `<span class="${i === 0 ? "on" : ""}">${w}</span>`).join("")}</span></h2>
    <p class="swap-note rv">Not a building full of servers. Thousands of ordinary browsers, each lending a little, checked against each other.</p>
  </section>

  <section class="how" id="how">
    <div class="how-pin">
      <div class="how-txt">
        <p class="eyebrow">How it works</p>
        <h2 class="h2">Three steps.<br>About a minute.</h2>
        <ol class="how-steps">${STEPS.map(([t, p], i) => `<li data-step="${i}"><button type="button"><span class="mono">0${i + 1}</span>${t}</button><p>${p}</p><i class="prog"><i></i></i></li>`).join("")}</ol>
      </div>
      <div class="how-stage">
        <canvas data-sky="day" data-sea="0.5" data-seed="31" aria-hidden="true"></canvas>
        <div class="scene" data-scene="0"><div class="glass pop">
          <div class="pop-h"><svg viewBox="0 0 100 100" aria-hidden="true" data-mark></svg><b>Oxva Node</b><span class="pill"><i></i>Not linked</span></div>
          <div class="pop-row"><span class="k">Node key</span><span class="mono">made on this device</span></div>
          <div class="pop-row"><span class="k">Reads</span><span>nothing of yours</span></div>
          <span class="b b-solid b-sm">Link to my wallet</span>
        </div></div>
        <div class="scene" data-scene="1"><div class="link-row">
          <div class="glass chip"><span class="k">This browser</span><b>Oxva Node</b></div>
          <svg class="wire" viewBox="0 0 120 12" preserveAspectRatio="none" aria-hidden="true"><path d="M2 6H118"/></svg>
          <div class="glass chip"><span class="k">Your wallet</span><b>Robinhood Chain</b></div>
        </div><div class="glass note">One signature · no gas · no funds move</div></div>
        <div class="scene" data-scene="2"><div class="glass tallyc">
          <span class="k">Points from a day online</span><b data-pts>0</b>
          <div class="bars">${Array.from({ length: 14 }, (_, i) => `<i style="--h:${30 + ((i * 37) % 60)}%"></i>`).join("")}</div>
          <span class="k">1 a minute online · 5 a right answer</span>
        </div></div>
      </div>
    </div>
  </section>

  <section class="uses" id="uses">
    <div class="sec-h rv"><p class="eyebrow">Uses</p><h2 class="h2">What a shared computer is for</h2></div>
    <div class="panels rv">
      <canvas data-sky="pale" data-sea="0.55" data-seed="5" aria-hidden="true"></canvas>
      ${USES.map(([t, txt, facts], i) => `<button type="button" class="pnl${i === 0 ? " on" : ""}" data-use="${i}">
        <span class="pnl-n mono">0${i + 1}</span><span class="pnl-t">${esc(t)}</span>
        <span class="pnl-body"><span class="pnl-txt">${txt}</span><span class="pnl-facts">${facts.map(([v, k]) => `<span><b>${esc(v)}</b>${esc(k)}</span>`).join("")}</span></span>
      </button>`).join("")}
    </div>
  </section>

  <section class="pair">
    <div class="pair-col" id="board">
      <div class="rv"><p class="eyebrow">Leaderboard</p><h2 class="h2">Top fifty</h2></div>
      <div class="panel rv" id="board-t"><p class="empty">Loading…</p></div>
    </div>
    <div class="pair-col" id="install">
      <div class="rv"><p class="eyebrow">Install</p><h2 class="h2">One minute</h2></div>
      <div class="panel rv"><ol class="list">
        <li><span><a class="b b-solid b-sm" href="${STORE_URL}" target="_blank" rel="noopener">Add to Chrome</a>&nbsp; from the Chrome Web Store, then pin Oxva Node to the toolbar.</span></li>
        ${location.hostname === "oxva.cloud" ? "" : `<li><span>Open Oxva Node, press <b>Server</b> and paste:
          <span class="cmd"><code>${esc(ORIGIN)}</code><button class="copy" type="button" data-copy="${esc(ORIGIN)}">Copy</button></span></span></li>`}
        <li><span>Press <b>Link to my wallet</b>, connect and confirm. The clock starts at the next roll call.</span></li>
      </ol>
      <p style="margin-top:14px;font-size:13px;color:var(--mute)">On Brave, Edge or another Chromium browser? <a href="/oxva-node.zip" download style="color:var(--ink);text-decoration:underline">Download the zip</a>, open the extensions page, turn on Developer mode and load the unzipped folder.</p></div>
    </div>
  </section>

  <section class="faq" id="faq">
    <div class="faq-h rv"><p class="eyebrow">FAQ</p><h2 class="h2">Asked often</h2></div>
    <div class="panel rv">
      <details class="q" open><summary>How are points counted?</summary><p>Each roll call adds the minutes since the last one, up to ten, at one point a minute. A gap longer than fifteen minutes restarts the clock. Right answers add five points each, invites add a tenth of your friends' points, and achievements add one-time bonuses.</p></details>
      <details class="q"><summary>Do points pay anything?</summary><p>Monthly USDG is paid by the hour: holders of 100,000 $OXVA earn their share of a full month for every counted hour their node runs, claimed on Robinhood Chain from the dashboard. Holding tiers replace that rule on January 1. Points rank the leaderboard and do not decide USDG. See <a href="/docs#rewards" data-go>Rewards</a> in the docs.</p></details>
      <details class="q"><summary>Will this slow down my device?</summary><p>No. A roll call is one small request every ten minutes, and each task is one read-only question to Robinhood Chain, such as the latest block number. Nothing is mined; the CPU barely notices.</p></details>
      <details class="q"><summary>What can the extension see?</summary><p>Nothing of yours. It asks for storage, timers, whether you are away, and a hidden page for the optional Local AI, and may reach only this site and a public Robinhood Chain RPC. It never reads your tabs, history or passwords. Details in the <a href="/privacy" data-go>privacy policy</a>.</p></details>
      <details class="q"><summary>Why does this matter?</summary><p>Cloud computing sits in a few companies' buildings. Oxva is built from ordinary devices, and the people who lend them are the ones who earn.</p></details>
    </div>
  </section>`;

  const stopSky = skies(el);
  const offs = [];
  const on = (t, ev, f, o) => { t.addEventListener(ev, f, o); offs.push(() => t.removeEventListener(ev, f, o)); };

  // hero: the card leans with the pointer; on scroll the words lift away and the sky settles
  const hero = $("#hero", el), card = $("#net-widget", el);
  const heroScroll = () => {
    const p = Math.min(1, Math.max(0, scrollY / (hero.offsetHeight * 0.9)));
    hero.style.setProperty("--sc", p.toFixed(3));
  };
  on(window, "scroll", heroScroll, { passive: true });
  heroScroll();
  let tiltRaf = 0;
  const tilt = () => { card.style.setProperty("--tx", (VIEW.x * 18).toFixed(2) + "px"); card.style.setProperty("--ty", (VIEW.y * 12).toFixed(2) + "px"); card.style.setProperty("--rx", (VIEW.y * -5).toFixed(2) + "deg"); card.style.setProperty("--ry", (VIEW.x * 7).toFixed(2) + "deg"); tiltRaf = requestAnimationFrame(tilt); };
  if (!reduce) tilt();
  requestAnimationFrame(() => hero.classList.add("go"));

  // the swapping word
  const words = [...el.querySelectorAll(".words span")];
  let wi = 0;
  const wordT = setInterval(() => {
    if (reduce || document.hidden) return;
    words[wi].classList.remove("on"); words[wi].classList.add("off");
    const prev = words[wi];
    setTimeout(() => prev.classList.remove("off"), 700);
    wi = (wi + 1) % words.length;
    words[wi].classList.add("on");
  }, 2600);

  // how it works: on wide screens the stage stays pinned and scroll walks the steps; on narrow ones a timer does
  const how = $("#how", el), stepEls = [...el.querySelectorAll("[data-step]")], scenes = [...el.querySelectorAll("[data-scene]")];
  const pts = $("[data-pts]", el);
  let cur = -1, ptsRaf = 0;
  const setStep = (i, local = 1) => {
    stepEls.forEach((s, k) => { s.classList.toggle("on", k === i); s.classList.toggle("done", k < i); s.style.setProperty("--p", k < i ? 1 : k === i ? local : 0); });
    if (i === cur) return;
    cur = i;
    scenes.forEach((s, k) => s.classList.toggle("on", k === i));
    if (i === 2) {
      cancelAnimationFrame(ptsRaf);
      const t0 = performance.now();
      const run = (t) => { const p = Math.min(1, (t - t0) / 1400); pts.textContent = n0(Math.round(1440 * (1 - Math.pow(1 - p, 3)))); if (p < 1) ptsRaf = requestAnimationFrame(run); };
      if (reduce) pts.textContent = n0(1440); else ptsRaf = requestAnimationFrame(run);
    }
  };
  const wide = matchMedia("(min-width: 961px)");
  const howScroll = () => {
    if (!wide.matches) return;
    const r = how.getBoundingClientRect();
    const p = Math.min(0.9999, Math.max(0, -r.top / (r.height - innerHeight)));
    const i = Math.floor(p * 3);
    setStep(i, p * 3 - i);
  };
  on(window, "scroll", howScroll, { passive: true });
  let autoI = 0;
  const autoT = setInterval(() => { if (!wide.matches && !document.hidden) { autoI = (autoI + 1) % 3; setStep(autoI); } }, 3600);
  on(how, "click", (e) => {
    const b = e.target.closest("[data-step] button");
    if (!b) return;
    const i = Number(b.parentElement.dataset.step);
    if (wide.matches) { const top = how.getBoundingClientRect().top + scrollY; scrollTo({ top: top + (how.offsetHeight - innerHeight) * ((i + 0.15) / 3), behavior: reduce ? "auto" : "smooth" }); }
    else { autoI = i; setStep(i); }
  });
  setStep(0, 0);
  howScroll();

  // uses: the chosen panel opens wide
  const panels = $(".panels", el);
  const openUse = (b) => panels.querySelectorAll(".pnl").forEach((p) => p.classList.toggle("on", p === b));
  on(panels, "click", (e) => { const b = e.target.closest(".pnl"); if (b) openUse(b); });
  on(panels, "pointerover", (e) => { const b = e.target.closest(".pnl"); if (b && e.pointerType === "mouse" && wide.matches) openUse(b); });

  // live numbers
  let stats = null;
  const drawCard = () => {
    const s = stats ?? { online: 0, hours: 0, tasksToday: 0, nodes: 0, tasksVerified: 0 };
    card.innerHTML = widget({
      label: "Oxva Node", id: "network · live", status: "Live", on: true, next: nextWindow(),
      rows: [["Online now", n0(s.online)], ["Hours given", n0(s.hours)], ["Nodes", n0(s.nodes)], ["Tasks today", n0(s.tasksToday)]],
      log: `${clockNow()}  ${n0(s.tasksVerified)} tasks verified in all`,
    });
    marks(card);
    tickWidgets(card);
  };
  const drawStats = async () => {
    stats = await api("/api/stats").catch(() => stats);
    if (stats) {
      const set = (k, v) => el.querySelectorAll(`[data-s="${k}"]`).forEach((x) => (x.textContent = v));
      set("online", n0(stats.online)); set("hours", n0(stats.hours)); set("tasks", n0(stats.tasksVerified));
    }
    drawCard();
    const b = await api("/api/leaderboard").catch(() => ({ data: [] }));
    $("#board-t", el).innerHTML = b.data.length
      ? `<table class="t"><thead><tr><th>#</th><th>Wallet</th><th class="r">Points</th></tr></thead><tbody>${b.data.map((r) => `<tr><td class="mono ${r.rank === 1 ? "rank1" : "mute"}">${r.rank}</td><td class="mono">${esc(r.wallet)}</td><td class="r">${n0(r.points)}</td></tr>`).join("")}</tbody></table>`
      : `<p class="empty">No points yet. The first node to run leads.</p>`;
  };
  marks(el);
  await drawStats();
  const t1 = setInterval(() => tickWidgets(card), 1000);
  const t2 = setInterval(() => !document.hidden && drawStats(), 30_000);
  return () => { clearInterval(t1); clearInterval(t2); clearInterval(wordT); clearInterval(autoT); cancelAnimationFrame(tiltRaf); cancelAnimationFrame(ptsRaf); offs.forEach((f) => f()); stopSky(); };
}

// ------------------------------------------------------------- dashboard
async function nodeIdOf(pubkey) {
  const b64 = pubkey.replace(/-/g, "+").replace(/_/g, "/");
  const bytes = Uint8Array.from(atob(b64 + "===".slice((b64.length + 3) % 4)), (c) => c.charCodeAt(0));
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return "oxv-" + [...d].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 12);
}
const shortId = (id) => (id.length > 14 ? `${id.slice(0, 8)}…${id.slice(-4)}` : id);

// ------------------------------------------------------- monthly USDG (Robinhood Chain)
// Transactions go through the person's own wallet; the site never holds a key.
const SEL = { claim: "4e71d92d", publish: "05de6f03", transfer: "a9059cbb", withdraw: "f3fef3a3", approve: "095ea7b3", allowance: "dd62ed3e" };
const w32 = (hex) => hex.replace(/^0x/, "").toLowerCase().padStart(64, "0");
const u32 = (n) => w32(BigInt(n).toString(16));
const usd = (n) => Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 });
async function onRewardsChain(c) {
  const id = "0x" + c.id.toString(16);
  try {
    await eth().request({ method: "wallet_switchEthereumChain", params: [{ chainId: id }] });
  } catch (e) {
    if (e?.code !== 4902 && e?.data?.originalError?.code !== 4902) throw e;
    await eth().request({ method: "wallet_addEthereumChain", params: [{ chainId: id, chainName: "Robinhood Chain",
      nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 }, rpcUrls: [c.rpc], blockExplorerUrls: [c.explorer] }] });
  }
}
/** Send one transaction from the signed-in wallet on Robinhood Chain and wait for it to land. */
async function chainTx(c, tx, note) {
  if (!hasWallet()) throw new Error("No wallet found in this browser.");
  await onRewardsChain(c);
  const [from] = await eth().request({ method: "eth_requestAccounts" });
  if (from.toLowerCase() !== S.me) throw new Error(`Switch your wallet to ${short(S.me)} first.`);
  const hash = await eth().request({ method: "eth_sendTransaction", params: [{ from, ...tx }] });
  flash(note ?? "Sent. Waiting for Robinhood Chain…");
  for (let i = 0; i < 90; i++) {
    const r = await eth().request({ method: "eth_getTransactionReceipt", params: [hash] }).catch(() => null);
    if (r) { if (r.status !== "0x1") throw new Error("The transaction failed on chain."); return r; }
    await new Promise((ok) => setTimeout(ok, 2000));
  }
  throw new Error("Still waiting for the transaction. Check your wallet, then reload.");
}
const txLink = (c, r) => `${c.explorer}/tx/${r.transactionHash}`;

// ------------------------------------------------------------- dashboard
// An app shell: a glass sidebar (a bottom bar on phones) and five pages under /dashboard.
const DPAGES = [
  ["", "Home"], ["rewards", "Rewards"], ["nodes", "Nodes"], ["ai", "AI"], ["invite", "Invite"], ["partners", "Partnership"], ["leaderboard", "Leaderboard"], ["developers", "Developers"],
];
const day2 = (d) => d.slice(5).replace("-", "/");

/** Bars for the last 14 days. `val` reads a day, `fmt` labels it. Plain HTML, so labels keep their real size at any width. */
function bars(days, val, fmt, label) {
  const max = Math.max(1, ...days.map(val));
  return `<div class="chart" role="img" aria-label="${esc(label)}"><div class="cb">
    ${days.map((x, i) => { const v = val(x), h = v ? Math.max(2, (100 * v) / max) : 0;
      const lab = i % 2 === 1 || i === days.length - 1;
      return `<div class="cc${i === days.length - 1 ? " today" : ""}" title="${esc(x.day)}: ${esc(fmt(v))}"><i style="height:${h.toFixed(1)}%"></i><span>${lab ? day2(x.day) : ""}</span></div>`; }).join("")}
  </div></div>`;
}

/** A badge face: a ring of ten dots, filled when earned, with the boost in the middle. */
function badgeFace(a) {
  let dots = "";
  for (let i = 0; i < 10; i++) {
    const t = -Math.PI / 2 + (i * 2 * Math.PI) / 10;
    dots += `<circle cx="${(32 + 23 * Math.cos(t)).toFixed(1)}" cy="${(32 + 23 * Math.sin(t)).toFixed(1)}" r="3.4"/>`;
  }
  return `<svg class="bf ${a.done ? "on" : ""}" viewBox="0 0 64 64" aria-hidden="true">${dots}<text x="32" y="37" text-anchor="middle">${a.boost ? `+${a.boost}%` : `+${a.points}`}</text></svg>`;
}

// ---------------------------------------------------------------- the extension in this browser (0.4.0 and later)
// The page can ask Oxva Node for its id and status, and tell it to pause, log out or move. It never sees the key.
const EXT_STORE = "hfggckmdgiopmhhcminpeplloijbcinb", EXT_KEY = "oxva_ext";
let EXT = null;
function askExt(id, msg, ms) {
  return new Promise((done) => {
    const t = setTimeout(() => done(null), ms);
    const end = (v) => { clearTimeout(t); done(v); };
    try { chrome.runtime.sendMessage(id, msg, (a) => { void chrome.runtime.lastError; end(a ?? null); }); } catch { end(null); }
  });
}
async function ext(msg, ms = 45_000) {
  if (!window.chrome?.runtime?.sendMessage) return null;
  if (!EXT) {
    for (const id of new Set([localStorage.getItem(EXT_KEY), EXT_STORE])) {
      if (id && /^[a-p]{32}$/.test(id) && (await askExt(id, { type: "status" }, 1500))?.ok) { EXT = id; break; }
    }
    if (!EXT) return null;
  }
  return askExt(EXT, msg, ms);
}
const sameWallet = (shortened, w) => !!shortened && !!w && shortened.toLowerCase() === short(w).toLowerCase();

const ACT_KIND = { time: "Time", task: "Answer", bonus: "Badge", ai: "AI" };

async function dashboard(el, q, sub = "") {
  if (q.get("ref")) localStorage.setItem(REF_KEY, q.get("ref").slice(0, 12));
  if (/^[a-p]{32}$/.test(q.get("ext") ?? "")) { localStorage.setItem(EXT_KEY, q.get("ext")); EXT = null; }
  const link = q.get("link"), switching = q.get("switch") === "1";
  const linkName = (q.get("name") ?? "Chrome").slice(0, 40);
  const linkId = link ? await nodeIdOf(link).catch(() => null) : null;

  if (!S.me) {
    document.body.classList.remove("in-app");
    el.innerHTML = `<section class="hero gate go"><canvas data-sky="day" data-sea="0.45" data-par aria-hidden="true"></canvas><div class="hero-grid"><div class="hero-in">
      <p class="eyebrow">Dashboard</p>
      <h1 class="display"><span class="ln"><span>Connect</span></span><span class="ln"><span>your wallet.</span></span></h1>
      <p class="lede">${switching ? "Sign in with the wallet your node should move to." : link ? `To link <span class="mono">${esc(linkId ?? "this node")}</span>, sign in with the wallet it should earn for.` : "One signature, no gas. Your nodes and points live under that wallet."}</p>
      ${!hasWallet() && ON_PHONE ? walletApps() : `<div class="acts"><button class="b b-solid b-lg" type="button" data-signin>Connect wallet</button>${ON_PHONE ? "" : `<a class="b b-glass b-lg" href="/#install" data-go>Get the extension</a>`}</div>
      ${hasWallet() ? "" : `<p class="msg err">No wallet found in this browser. Install MetaMask or Rabby, then reload.</p>`}`}</div></div></section>`;
    return skies(el);
  }

  document.body.classList.add("in-app");
  let rw = await api("/api/rewards").catch(() => null);
  const pages = rw?.owner ? [...DPAGES, ["owner", "Owner"]] : DPAGES;
  el.innerHTML = `<div class="app">
    <canvas class="app-sky" data-sky="pale" data-sea="0.62" data-seed="23" aria-hidden="true"></canvas>
    <aside class="side glass">
      <a class="brand" href="/" data-go><svg data-mark viewBox="0 0 100 100" aria-hidden="true"></svg><span>oxva</span></a>
      <nav class="side-nav">${pages.map(([p, t]) => `<a href="/dashboard${p ? "/" + p : ""}" data-go class="${p === sub ? "on" : ""}"><span class="ln-l">${t}</span><span class="ln-s">${t === "Leaderboard" ? "Board" : t === "Developers" ? "Dev" : t}</span></a>`).join("")}</nav>
      <div class="side-foot">
        <a class="b b-solid b-sm" href="/#install" data-go>Get the extension</a>
        <div class="who"><span class="dot"></span><span class="mono">${esc(short(S.me))}</span><button class="lnk" type="button" data-signout>Sign out</button></div>
      </div>
    </aside>
    <main class="app-main">
      <div id="linkbox"></div>
      <div id="page"><p class="empty">Loading…</p></div>
    </main>
  </div>`;
  marks(el);
  const stopBack = skies(el.querySelector(".app"));

  // The node in this browser: link it, move it here, or leave it. Runs on every dashboard tab.
  let X = null; // what the extension says, or null when it is missing or older than 0.4.0
  const nodeBox = $("#linkbox", el), clean = () => { if (location.search) history.replaceState(null, "", location.pathname); };
  let asked = !!link || switching, boxKey = "";
  function nodeBanner(d) {
    if (!X) { if (asked && link && !boxKey) { boxKey = "old"; oldLink(); } return; }
    const here = X.nodeId && d.nodes.some((n) => n.id === X.nodeId), me = `<span class="mono">${esc(short(S.me))}</span>`;
    const snap = rw?.snapshot && !rw.snapshot.taken && rw.me?.snapshot?.missing?.includes("hours") ? ` To be in the December 24 snapshot, ${me} also needs an hour of its own before then.` : "";
    let h = "";
    if (!X.consent) h = asked ? `<h3>Turn the node on first</h3><p>Open Oxva Node in the toolbar and press Agree and start, then come back here.</p>` : "";
    else if (here && switching && asked) h = `<h3>This node works for ${me}</h3><p>Pick the wallet it should move to. It keeps running until you confirm.</p>
      <div class="acts"><button class="b b-acc" type="button" data-signin>Choose another wallet</button><button class="b b-glass" type="button" data-nodeno>Keep this one</button></div>`;
    else if (!here && X.wallet && !sameWallet(X.wallet, S.me) && (asked || !sessionStorage.getItem("oxva_stay"))) h = `<h3>Your node earns for another wallet</h3>
      <p>It works for <span class="mono">${esc(X.wallet)}</span>. Move it to ${me}? Hours and points already counted stay with the old wallet.${snap}</p>
      <div class="acts"><button class="b b-acc" type="button" data-nodemove>Move it to ${esc(short(S.me))}</button><button class="b b-glass" type="button" data-nodeno>Leave it</button></div>`;
    else if (!here && !X.wallet && (asked || !X.loggedOut || !sessionStorage.getItem("oxva_stay"))) h = `<h3>The node in this browser isn't linked</h3>
      <p>Link it to ${me} and it starts earning. Nothing is signed and no funds move.</p>
      <div class="acts"><button class="b b-acc" type="button" data-nodemove>Link it to ${esc(short(S.me))}</button><button class="b b-glass" type="button" data-nodeno>Not now</button></div>`;
    else if (here && asked) { asked = false; clean(); }
    if (h === boxKey) return;
    boxKey = h;
    nodeBox.innerHTML = h ? `<div class="linkbox nodebox">${h}</div>` : "";
  }
  async function moveHere(btn) {
    btn.disabled = true; const was = btn.textContent; btn.textContent = "Linking…";
    try {
      const st = await ext({ type: "status" }, 4000);
      if (!st?.ok || !st.consent) throw new Error("Open Oxva Node in the toolbar, check it is on, and try again.");
      const name = (q.get("name") ?? "Chrome").slice(0, 40), ref = localStorage.getItem(REF_KEY) ?? undefined;
      const tie = (pubkey) => api("/api/nodes/link", { body: { pubkey, name, ref } });
      // a node's hours belong to one wallet, so a node that worked for another wallet continues here under a new id
      const fresh = async () => { const k = await ext({ type: "next" }); if (!k?.ok) throw new Error(k?.error ?? "Oxva Node did not answer. Try again."); await tie(k.pubkey); };
      if (st.wallet && !sameWallet(st.wallet, S.me)) await fresh();
      else try { await tie(st.pubkey); } catch (e) { if (e.status === 409 && /another wallet/.test(e.message)) await fresh(); else throw e; }
      const done = await ext({ type: "linked" });
      if (!done?.ok) throw new Error(done?.error ?? "Linked. Open Oxva Node once so it can pick it up.");
      localStorage.removeItem(REF_KEY); sessionStorage.removeItem("oxva_stay");
      asked = false; clean();
      flash(`Your node now earns for ${short(S.me)}.`);
      await draw();
    } catch (err) { flash(err.message, true); btn.disabled = false; btn.textContent = was; }
  }
  nodeBox.addEventListener("click", (e) => {
    const m = e.target.closest("[data-nodemove]"); if (m) return void moveHere(m);
    if (e.target.closest("[data-nodeno]")) { sessionStorage.setItem("oxva_stay", "1"); asked = false; clean(); boxKey = ""; nodeBox.innerHTML = ""; }
  });
  function oldLink() {
    const box = nodeBox;
    if (!linkId) box.innerHTML = `<div class="linkbox glass"><p class="msg err">This link has no valid node key. Press Link to my wallet in the extension again.</p></div>`;
    else {
      box.innerHTML = `<div class="linkbox glass"><p>Link <b>${esc(linkName)}</b> <span class="mono">${esc(linkId)}</span> to <span class="mono">${esc(short(S.me))}</span>? Its points go to this wallet. Nothing is signed and no funds move.</p>
        <div class="acts"><button class="b b-acc" type="button" id="do-link">Link node</button><a class="b b-glass" href="/dashboard" data-go>Not now</a></div></div>`;
      $("#do-link", el).addEventListener("click", async (e) => {
        e.target.disabled = true;
        try {
          await api("/api/nodes/link", { body: { pubkey: link, name: linkName, ref: localStorage.getItem(REF_KEY) ?? undefined } });
          localStorage.removeItem(REF_KEY);
          history.replaceState(null, "", "/dashboard");
          box.innerHTML = "";
          flash("Node linked. Open the extension again: it now shows Online.");
          await draw();
        } catch (err) { flash(err.message, true); e.target.disabled = false; }
      });
    }
  }

  const page = $("#page", el);
  let lbPeriod = "month";
  // Stock Tokens: what the person picked on the Rewards page
  let stk = null, stockPick = "NVDA", stockBasket = false, stockAmt = null, stockAgree = false, stockBusy = false, quoteSeq = 0, quoteT = 0;
  let stopSky = () => {};
  let dv = null, newKey = null; // Developers: keys and recent tasks; a key just made (shown once)

  function devTab(v) {
    if (!v) return `${head("Developers", "API keys")}<p class="empty">Could not load your keys. Try again.</p>`;
    const live = v.keys.filter((k) => !k.revoked);
    const st = { done: "Done", failed: "No agreement", running: "Running", queued: "Queued" };
    return `${head("Developers", "API keys", `<a class="b b-glass" href="/developers" data-go>Read the docs</a>`)}
    <p class="lede-s">Send read-only checks to Oxva nodes and verify what they return. Free: ${n0(v.limits.perDay)} tasks a day per key. Paid tasks arrive in Stage 2.</p>
    ${newKey ? `<section class="card wide dv-new"><span class="k">Your new key · copy it now, it is not shown again</span>
      <div class="dv-key"><code>${esc(newKey)}</code><button class="b b-acc b-sm" type="button" data-copy="${esc(newKey)}">Copy</button></div>
      <p class="s">Keep it secret: anyone with it can use your quota. Revoke it here if it leaks.</p></section>` : ""}
    <section class="card wide">
      <form class="dv-make"><label for="dv-name" class="k">New key</label>
        <input id="dv-name" maxlength="40" placeholder="Project name" ${live.length >= v.limits.keys ? "disabled" : ""}>
        <button class="b b-solid b-sm" type="button" data-devnew ${live.length >= v.limits.keys ? "disabled" : ""}>Create key</button>
        <span class="s">${live.length} of ${v.limits.keys} in use · ${n0(v.today)} tasks today</span></form>
      ${v.keys.length ? `<table class="t dv-t"><thead><tr><th>Name</th><th>Key</th><th>Created</th><th>Last used</th><th></th></tr></thead><tbody>
        ${v.keys.map((k) => `<tr class="${k.revoked ? "off" : ""}"><td>${esc(k.name)}</td><td class="mono">${esc(k.prefix)}…</td><td>${ago(k.created)}</td><td>${k.lastUsed ? ago(k.lastUsed) : "—"}</td>
          <td>${k.revoked ? `<span class="mute">Revoked</span>` : `<button class="lnk" type="button" data-devrevoke="${esc(k.id)}">Revoke</button>`}</td></tr>`).join("")}
      </tbody></table>` : `<p class="empty">No keys yet.</p>`}
    </section>
    <section class="card wide"><span class="k">Latest tasks</span>
      ${v.recent.length ? `<table class="t dv-t"><thead><tr><th>#</th><th>Type</th><th>Status</th><th>Agreed answer</th><th>Sent</th></tr></thead><tbody>
        ${v.recent.map((r) => `<tr><td class="mono">${r.id}</td><td class="mono">${esc(r.type)}</td><td><span class="dv-st dv-${esc(r.status)}">${st[r.status] ?? esc(r.status)}</span></td>
          <td class="mono">${r.agreed.map((c) => `${esc(c.check)}: ${c.value == null ? `${c.answered}/3 answers` : esc(typeof c.value === "number" ? "#" + n0(c.value) : String(c.value).length > 22 ? String(c.value).slice(0, 12) + "…" + String(c.value).slice(-6) : c.value)}`).join("<br>")}</td>
          <td>${ago(r.created)}</td></tr>`).join("")}</tbody></table>`
        : `<p class="empty">Nothing sent yet. The <a href="/developers" data-go>quickstart</a> has a one-line curl.</p>`}
    </section>`;
  }

  const head = (eyebrow, title, right = "") => `<header class="ph"><div><p class="eyebrow">${eyebrow}</p><h1 class="h2">${title}</h1></div>${right}</header>`;
  const stat = (k, v, s = "", cls = "") => `<div class="st ${cls}"><span class="k">${k}</span><b>${v}</b>${s ? `<span class="s">${s}</span>` : ""}</div>`;

  // Monthly USDG, paid by the hour: what this wallet has earned so far, and what is ready to claim
  function usdgCard(r) {
    if (!r) return "";
    const R = r.rules, m = r.me ?? {}, full = R.fullHours;
    const left = Math.max(0, Math.ceil((r.month.ends - Date.now() / 1000) / 86400));
    const byTier = !!r.tiers && !r.tiers.preview;
    const hrs = m.hours ?? 0, pct = Math.min(100, (100 * hrs) / full);
    const H = m.hold ?? { need: R.holdMin, balance: null, low: null, ok: !R.holdMin };
    const lost = Math.max(0, Math.round(((m.hoursOnline ?? 0) - hrs) * 10) / 10);
    const place = m.accuracyOk === false
      ? `Most of this month's answers were wrong (${m.accuracy}% right), so no USDG this month. Check the node's connection.`
      : hrs < R.minHours ? `<b>${usd(Math.max(0, R.minHours - hrs))} h</b> more before hours start to pay`
      : hrs >= full ? `Full month reached: <b>${R.fullUsdg} USDG</b>.`
      : `<b>${usd(full - hrs)} h</b> more for the full ${R.fullUsdg} USDG`;
    const claim = !r.contract ? `<small>POOL</small><p>The USDG pool opens after the Oxva launch. Until then this shows what you would earn.</p>`
      : m.claimable > 0 ? `<small>READY TO CLAIM</small><p class="hu-amt">${usd(m.claimable)} <em>USDG</em></p><button class="hm-go" type="button" data-claim>Claim to my wallet</button><span class="hu-gas">Robinhood Chain · you pay a little gas in ETH</span>`
      : `<small>${esc(r.last.label.toUpperCase())}</small><p>${r.last.published ? (m.wonLast ? "Paid, and already claimed." : "Paid out. Nothing to claim for this wallet.") : r.last.wallets ? `${r.last.wallets} wallet${r.last.wallets === 1 ? "" : "s"} earned USDG; paid out at the start of the month.` : "Nobody earned USDG that month."}</p>`;
    return `<section class="hm-card hm-usdg">
      <div class="hu-a"><span class="k">MONTHLY USDG · ${esc(r.month.label.toUpperCase())}</span>
        <p class="hu-big">${usd(m.usdg ?? 0)} <em>USDG</em></p>
        <p class="hu-s">earned so far${byTier ? ". Worked out per day, by the $OXVA you hold and your hours that day." : `, of up to ${R.fullUsdg}. Paid by the hour: ${full} counted hours make a full month, fewer hours earn the same share.`} ${left} day${left === 1 ? "" : "s"} left.</p>
        <p class="hu-s hu-n">Paid from the pool. If the pool holds less than everyone earned, every amount shrinks by the same share.</p></div>
      ${byTier ? `<div class="hu-b"><div class="hm-row"><h3>Your hours this month</h3><span class="k">${usd(m.hoursOnline ?? hrs)} h</span></div>
        <p class="hm-s">${m.accuracyOk === false ? place : `${r.tiers.dayHours} hours make a full day. Several nodes count once at a time. Your tier for today is below.`}</p></div>` : `<div class="hu-b"><div class="hm-row"><h3>Your hours</h3><span class="k">${usd(hrs)} / ${full} h</span></div>
        <div class="hm-bar"><div class="${m.qualifies ? "" : "o"}" style="width:${pct.toFixed(1)}%"></div></div>
        <p class="hm-s">${place}</p>
        <p class="hm-s">Several nodes count once at a time. ${R.holdMin ? `Hours count while you hold ${n0(R.holdMin)} $${esc(R.holdSymbol)}, from the minute you buy.` : ""}${lost >= 0.1 ? ` ${usd(lost)} h online this month did not count.` : ""}</p>
        ${R.holdMin ? `<div class="hm-row hu-hold"><h3>$${esc(R.holdSymbol)} held</h3><span class="k ${H.ok ? "ok" : ""}">${H.balance == null ? "not checked" : n0(Math.floor(H.low ?? H.balance))} / ${n0(H.need)}${H.ok ? " ✓" : ""}</span></div>
        <p class="hm-s">${H.ok ? "Your hours count now." : H.balance == null ? "We read it every few minutes while a node runs. Check now if you just bought." : "Hours start to count the minute you hold enough."} <button class="lnk" type="button" data-oxhold>Check my $${esc(R.holdSymbol)}</button>${H.ok ? "" : ` · <a href="https://ponsfamily.com/launchpad/${esc(R.holdToken.toLowerCase())}" target="_blank" rel="noopener">Get $${esc(R.holdSymbol)}</a>`}</p>` : ""}${snapLine(r)}</div>`}
      <div class="hm-next hu-c">${claim}</div>
    </section>`;
  }

  // From January: the holding tier, read live. A sale shows here within seconds, with what still counts today.
  const mil = (v) => `${Number(v / 1e6).toLocaleString("en-US", { maximumFractionDigits: 1 })}M`;
  const utcIn = (t) => { const h = Math.max(0, (t - Date.now() / 1000) / 3600); return h >= 1 ? `in ${Math.ceil(h)} h` : `in ${Math.max(1, Math.ceil(h * 60))} min`; };
  function tierCard(r) {
    const T = r?.me?.tier; if (!T) return "";
    const L = T.tiers, of = (name) => L.find((t) => t.name === name) ?? null;
    const cur = of(T.tier), held = of(T.tierNow), dr = T.dropped;
    const sold = !!dr && dr.why.startsWith("sold"), first = L[0], rate = (t) => `up to $${t.usd} a month`;
    // the scale runs evenly from step to step, so every tier is easy to see
    const steps = [0, ...L.map((t) => t.min)], bal = T.balance ?? 0;
    const pos = (v) => { const i = steps.findIndex((x, k) => k && v < x); if (i < 0) return 100; return ((i - 1 + (v - steps[i - 1]) / (steps[i] - steps[i - 1])) / (steps.length - 1)) * 100; };
    const next = L.find((t) => bal < t.min);
    const alert = !dr ? "" : sold
      ? `<div class="tr-al out" role="status"><b>${T.preview ? "January rule: " : ""}${cur ? `${T.preview ? "you would drop" : "Dropped"} to the ${mil(cur.min)} tier` : T.preview ? "you would be out today" : "Out of the rewards today"}</b><p>$OXVA left this wallet today. ${cur ? `Today ${T.preview ? "would pay" : "pays"} at the lowest balance of the day, ${rate(cur)}.` : `Today ${T.preview ? "would earn" : "earns"} no USDG.`} ${dr.countsFrom ? `What you hold now counts from the next day, ${utcIn(dr.countsFrom)}.` : `Hold ${n0(first.min)} $OXVA again and it counts from the next day (00:00 UTC).`}</p></div>`
      : `<div class="tr-al" role="status"><b>${held ? `${mil(held.min)} tier starts ${utcIn(dr.countsFrom)}` : "Counts from tomorrow"}</b><p>You added $OXVA today. The lowest balance of the day sets today's tier, so the higher one counts from 00:00 UTC.</p></div>`;
    const fact = (k, v, n) => `<div><dt>${k}</dt><dd>${v}<small>${n}</small></dd></div>`;
    return `<section class="hm-card tr" id="tier" data-state="${dr ? (sold ? "sold" : "bought") : "ok"}:${T.tier ?? ""}">
      <div class="hm-row"><h3>Your holding tier${T.preview ? ` <span class="tr-pre">Preview</span>` : ""}</h3><span class="k">${T.watched ? `<i class="tr-live" aria-hidden="true"></i>Watching · checked ${ago(T.watched)}` : T.checked ? `Checked ${ago(T.checked)}` : "Not checked yet"}</span></div>
      ${alert}
      <p class="tr-now">${cur ? `${mil(cur.min)} $OXVA <em>${rate(cur)}</em>` : `No tier today <em>${bal >= first.min ? "" : `${n0(Math.ceil(first.min - bal))} $OXVA more to start`}</em>`}</p>
      <div class="tr-sc" role="img" aria-label="${n0(Math.floor(bal))} $OXVA held. Tiers start at ${L.map((t) => n0(t.min)).join(", ")}."><div class="tr-bar"><span style="width:${pos(bal).toFixed(1)}%"></span></div>
        ${L.map((t, i) => `<div class="tr-st${cur && cur.min >= t.min ? " on" : ""}" style="left:${((i + 1) / L.length) * 100}%"><i></i><b>${mil(t.min)}</b><span>$${t.usd}</span></div>`).join("")}</div>
      <dl class="tr-f">
        ${fact("You hold now", n0(Math.floor(bal)), "$OXVA")}
        ${fact("Lowest today", T.lowToday == null ? "—" : n0(Math.floor(T.lowToday)), "sets today's tier")}
        ${fact("Online today", `${usd(T.hoursToday)} h`, `${T.dayHours} h make a full day`)}
        ${fact(T.preview ? "Today would pay" : "Earned today", `$${Number(T.usdToday).toFixed(2)}`, T.preview ? "under the January rule" : `$${Number(T.usdMonth).toFixed(2)} this month`)}
      </dl>
      <p class="hm-s">${T.preview ? "This rule starts paying on January 1, 2027. December's USDG does not change. " : ""}${next && cur ? `${n0(Math.ceil(next.min - bal))} $OXVA more for the ${mil(next.min)} tier. ` : ""}Amounts depend on the reward pool. <a href="/docs#january" data-go>How it works</a></p>
    </section>`;
  }
  /** Whether this wallet is in the December snapshot, or what is still missing. */
  function snapLine(r) {
    const s = r.snapshot, m = r.me?.snapshot; if (!s || !m) return "";
    const when = new Date(s.at * 1000).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
    const miss = (m.missing ?? []).map((x) => x === "hours" ? `${s.minHours} hour online` : `${n0(r.rules.holdMin)} $${esc(r.rules.holdSymbol)}`);
    return `<p class="hm-s tr-sn ${m.in ? "ok" : "no"}"><b>${m.taken ? (m.in ? "In the December snapshot." : "Not in the December snapshot.") : m.in ? "Ready for the snapshot." : `Still needed: ${miss.join(" and ")}.`}</b> ${m.taken ? (m.in ? "Your hours count until December 31." : "Points still count. USDG starts with the January tiers.") : `It is taken on ${when}, 00:00 UTC.${m.in ? " Keep holding until then." : ""}`}</p>`;
  }

  // Take the reward as a Stock Token: the person swaps their own USDG through LI.FI, from their own wallet.
  const stockDefault = () => {
    const c = rw?.me?.claimable ?? 0;
    const v = c > 0 ? c : Math.floor((stk?.usdg ?? 0) * 100) / 100;
    return v > 0 ? String(v) : "";
  };
  const legsOf = (amt) => {
    if (!stockBasket) return [[stockPick, amt]];
    const raw = Math.round(Number(amt) * 1e6), split = stk.basket.split;
    let left = raw;
    return split.map(([sym, pct], i) => { const a = i === split.length - 1 ? left : Math.floor((raw * pct) / 100); left -= a; return [sym, (a / 1e6).toFixed(6).replace(/\.?0+$/, "")]; });
  };
  function stockCard() {
    if (!stk) return "";
    if (!stk.allowed) return `<section class="card wide sk sk-off"><div class="ch"><h3>Optional: swap your USDG</h3></div>
      <p class="s">Stock Tokens are not available in your region. Your monthly reward stays in USDG.</p></section>`;
    const claimable = rw?.me?.claimable ?? 0;
    if (stockAmt == null) stockAmt = stockDefault();
    const name = stockBasket ? "basket" : stockPick;
    const B = stk.basket;
    return `<section class="card wide sk">
      <div class="ch"><h3>Optional: swap your USDG</h3><span class="k">${claimable > 0 ? `${usd(claimable)} USDG ready to claim` : stk.usdg != null ? `${usd(stk.usdg)} USDG in your wallet` : "USDG in your wallet"}</span></div>
      <p class="s sk-lede">Your reward is USDG, and you can simply keep it. If you want, swap it for a Stock Token here, from your own wallet.</p>
      <div class="sk-grid">
        <div>
          <div class="sk-pick">${stk.tokens.map((t) => `<button type="button" class="sk-t ${!stockBasket && t.sym === stockPick ? "on" : ""}" data-spick="${esc(t.sym)}"><b>${esc(t.sym)}</b><span>${esc(t.name)}</span></button>`).join("")}</div>
          <button type="button" class="sk-bk ${stockBasket ? "on" : ""}" data-sbasket ${B.ok ? "" : "disabled"}>
            <span class="sk-bar">${B.split.map(([sym, pct], i) => `<i class="c${i}" style="width:${pct}%"></i>`).join("")}</span>
            <span class="sk-bl"><b>Basket</b> ${B.split.map(([sym, pct]) => `${esc(sym)} ${pct}%`).join(" · ")}</span>
            <em>${B.ok ? (stockBasket ? "Selected" : "Split one swap three ways") : `For wallets holding ${n0(B.need)} $OXVA`}</em></button>
          <label class="sk-amt"><span class="k">Amount</span><input id="sk-amt" inputmode="decimal" value="${esc(stockAmt)}" placeholder="0.00" ${claimable > 0 ? "readonly" : ""}><em>USDG</em></label>
          ${claimable > 0 ? `<p class="s">Claiming swaps the whole reward. Already claimed USDG can be swapped after.</p>` : `<p class="s">From ${stk.min} to ${n0(stk.max)} USDG at a time.</p>`}
        </div>
        <div class="sk-q">
          <span class="k">You receive</span>
          <div id="sk-q"><p class="sk-big">—</p><p class="s">Enter an amount to see the price.</p></div>
          <label class="sk-ok"><input type="checkbox" id="sk-agree" ${stockAgree ? "checked" : ""}><span>I am not a U.S. person, and I am not in Canada, the UK, Switzerland or a sanctioned country.</span></label>
          <div class="sk-btns">
            <button type="button" class="b b-acc" data-sx ${stockBusy ? "disabled" : ""}>${claimable > 0 ? `Claim as ${esc(name)}` : `Swap to ${esc(name)}`}</button>
          </div>
          <p class="s sk-gas">Robinhood Chain · one approval, then one swap${stockBasket ? " per token" : ""} · you pay a little gas in ETH</p>
        </div>
      </div>
      ${stk.board.rows.length ? `<div class="sk-board"><span class="k">What node runners took · last 90 days</span>
        ${stk.board.rows.map((r) => `<div><b>${esc(r.sym)}</b><span class="sk-bar1"><i style="width:${r.pct}%"></i></span><em>${r.pct}%</em></div>`).join("")}</div>` : ""}
      <p class="sk-fine">Oxva does not issue, sell or hold Stock Tokens. Your reward is paid in USDG; if you pick a Stock Token, your wallet swaps it through the LI.FI aggregator. Stock Tokens are issued by a third party, follow a share price and give no shareholder rights. Prices move. Not investment advice.</p>
    </section>`;
  }
  async function stockPreview() {
    const box = $("#sk-q", page);
    if (!box || !stk?.allowed) return;
    const amt = String(stockAmt ?? "").trim(), seq = ++quoteSeq;
    if (!(Number(amt) >= stk.min)) { box.innerHTML = `<p class="sk-big">—</p><p class="s">Enter at least ${stk.min} USDG.</p>`; return; }
    box.innerHTML = `<p class="sk-big sk-wait">…</p><p class="s">Finding the best route…</p>`;
    try {
      const qs = await Promise.all(legsOf(amt).map(([sym, a]) => api(`/api/stocks/quote?token=${encodeURIComponent(sym)}&amount=${encodeURIComponent(a)}`)));
      if (seq !== quoteSeq) return;
      const usdIn = qs.reduce((x, q) => x + q.usdIn, 0), usdOut = qs.reduce((x, q) => x + q.usdOut, 0);
      const imp = usdIn > 0 ? Math.max(0, (1 - usdOut / usdIn) * 100) : 0;
      const fee = qs.reduce((x, q) => x + q.feeUsd + q.gasUsd, 0);
      const out = (q) => q.out.toLocaleString("en-US", { maximumFractionDigits: q.out < 1 ? 4 : 3 });
      box.innerHTML = `<p class="sk-big">${qs.length === 1 ? `≈ ${out(qs[0])}<em>${esc(qs[0].sym)}</em>` : qs.map((q) => `<span>≈ ${out(q)}<em>${esc(q.sym)}</em></span>`).join("")}</p>
        <dl class="sk-rows"><div><dt>Worth now</dt><dd>≈ $${usd(usdOut)}</dd></div><div><dt>Price impact</dt><dd class="${imp < 1 ? "ok" : "warn"}">${imp < 0.1 ? "< 0.1" : imp.toFixed(2)}%</dd></div>
        <div><dt>Fees and gas</dt><dd>≈ $${fee.toFixed(2)}</dd></div><div><dt>Route</dt><dd>${esc([...new Set(qs.map((q) => q.tool))].join(", "))} via LI.FI</dd></div><div><dt>Sent to</dt><dd class="mono">${esc(short(S.me))}</dd></div></dl>
        ${imp >= 3 ? `<p class="msg err">The price is far from the market right now. Try later or a smaller amount.</p>` : ""}`;
    } catch (e) { if (seq === quoteSeq) box.innerHTML = `<p class="sk-big">—</p><p class="msg err">${esc(e.message)}</p>`; }
  }
  /** Claim (when a reward is waiting), approve USDG once, then one swap per token; each swap is recorded. */
  async function stockSwap(btn) {
    if (!$("#sk-agree", page)?.checked) { flash("Tick the box to confirm you may hold Stock Tokens.", true); return; }
    const c = rw?.chain ?? { id: 4663, rpc: "https://robinhood-rpc.publicnode.com", explorer: "https://robinhoodchain.blockscout.com" };
    const claimable = rw?.me?.claimable ?? 0;
    const amt = claimable > 0 ? String(claimable) : String(stockAmt ?? "").trim();
    if (!(Number(amt) >= stk.min)) { flash(`Enter at least ${stk.min} USDG.`, true); return; }
    stockBusy = true; btn.disabled = true;
    try {
      if (claimable > 0) {
        await chainTx(c, { to: rw.contract, data: "0x" + SEL.claim }, "Claiming your USDG…");
        rw.me.claimable = 0;
      }
      const legs = legsOf(amt);
      const total = BigInt(Math.round(Number(amt) * 1e6));
      const usdg = (stk.tokens && rw?.chain?.usdg) || "0x5fc5360d0400a0fd4f2af552add042d716f1d168";
      await onRewardsChain(c);
      const first = await api(`/api/stocks/quote?token=${encodeURIComponent(legs[0][0])}&amount=${encodeURIComponent(legs[0][1])}`);
      const allow = await eth().request({ method: "eth_call", params: [{ to: usdg, data: "0x" + SEL.allowance + w32(S.me) + w32(first.approval) }, "latest"] }).catch(() => "0x0");
      if (BigInt(allow || "0x0") < total) await chainTx(c, { to: usdg, data: "0x" + SEL.approve + w32(first.approval) + u32(total) }, "Approving USDG for the swap…");
      const got = [];
      for (let i = 0; i < legs.length; i++) {
        const q = i === 0 ? first : await api(`/api/stocks/quote?token=${encodeURIComponent(legs[i][0])}&amount=${encodeURIComponent(legs[i][1])}`);
        const r = await chainTx(c, { to: q.tx.to, data: q.tx.data, value: "0x0", ...(q.tx.gas ? { gas: q.tx.gas } : {}) }, `Swapping to ${q.sym}…`);
        const lg = await api("/api/stocks/log", { body: { tx: r.transactionHash } }).catch(() => null);
        got.push(lg?.amount ? `${lg.amount.toLocaleString("en-US", { maximumFractionDigits: 4 })} ${q.sym}` : q.sym);
        console.info(txLink(c, r));
      }
      flash(`Done. ${got.join(", ")} ${got.length === 1 ? "is" : "are"} in your wallet.`);
      stockAmt = null;
      stk = await api("/api/stocks").catch(() => stk);
    } catch (e) { flash(e.message, true); }
    stockBusy = false;
    await draw();
  }

  // Owner only: set up the contract, fund the pool, publish last month's list (wallet + amount)
  function owner(r) {
    const c = r.chain, R = r.rules;
    const deploy = (old) => `<section class="hm-card ow"><h3>${old ? "Deploy the new rewards contract" : "1 · Deploy the rewards contract"}</h3>
          <p>OxvaRewards v2 on Robinhood Chain pays each wallet by its hours: up to ${R.fullUsdg} USDG a wallet a month, for up to ${n0(R.maxWallets)} wallets. Your wallet becomes its owner. Only listed wallets can take credited USDG; you can take back only what is not owed.</p>
          ${old ? `<p class="hm-s">The saved contract <span class="mono">${esc(r.contract)}</span> is the old one (the same amount for each winner).${r.pool?.free ? ` It still holds ${usd(r.pool.free)} free USDG: withdraw it below first.` : ""}</p>` : ""}
          <div class="acts"><button class="b b-acc" type="button" data-deploy>Deploy from my wallet</button></div>
          <p class="hm-s">Already deployed? <button class="lnk" type="button" data-setc>Enter its address</button></p></section>`;
    const pool = `<section class="hm-card ow"><h3>Pool</h3>
          <div class="ow-st"><div><span class="k">IN THE POOL, FREE</span><b>${r.pool?.free != null ? usd(r.pool.free) : "—"} USDG</b></div>
            <div><span class="k">OWED TO WALLETS</span><b>${r.pool?.owed != null ? usd(r.pool.owed) : "—"} USDG</b></div></div>
          ${r.version === 2 ? `<div class="ow-fund"><input id="fund-amt" type="number" min="1" step="1" value="${Math.max(R.fullUsdg, Math.ceil(r.earnedUsdg))}" aria-label="USDG to add"><span>USDG</span>
            <button class="b b-acc" type="button" data-fund>Add to pool</button></div>
          <p class="hm-s">Sends USDG from your wallet to the contract. Earned so far this month: ${usd(r.earnedUsdg)} USDG by ${r.paying} wallet${r.paying === 1 ? "" : "s"}.</p>` : ""}
          <div class="ow-fund ow-wd"><input id="wd-amt" type="number" min="0" step="any" value="${r.pool?.free ?? 0}" aria-label="USDG to withdraw"><span>USDG</span>
            <button class="b b-glass" type="button" data-withdraw>Withdraw</button></div>
          <p class="hm-s">Sends free USDG back to your wallet. USDG already published to wallets stays theirs.</p></section>`;
    const steps = !r.contract ? deploy(false)
      : r.version !== 2 ? deploy(true) + pool
      : `<section class="hm-card ow"><h3>Contract</h3><p class="mono">${esc(r.contract)}</p>
          <p><a href="${c.explorer}/address/${esc(r.contract)}" target="_blank" rel="noopener">View on explorer →</a></p></section>
        ${pool}
        <section class="hm-card ow"><h3>${esc(r.last.label)}</h3>
          <p>${r.last.wallets} wallet${r.last.wallets === 1 ? "" : "s"} · ${usd(r.last.earnedUsdg)} USDG earned · ${r.last.published ? "<b>published</b>" : "not published yet"}</p>
          ${r.last.published || !r.last.wallets ? "" : `<div class="acts"><button class="b b-acc" type="button" data-publish="${r.last.key}">Publish ${esc(r.last.label)}</button></div>
          <p class="hm-s">Fund the pool first. If the pool holds less than was earned, every amount shrinks by the same share.</p>`}</section>`;
    return `${head("Owner", "Monthly USDG", `<span class="k">${esc(r.month.label)}: ${r.paying} wallet${r.paying === 1 ? "" : "s"} earning, ${usd(r.earnedUsdg)} USDG so far</span>`)}<div class="ow-grid">${steps}</div>`;
  }

  function home(d) {
    const online = d.nodes.filter((n) => n.online);
    const nexts = online.map((n) => n.lastCall + d.rollCallSec).filter(Boolean);
    const last14 = d.days.reduce((s, x) => s + x.sec, 0);
    // today's roll calls: one square per ten-minute window, six to an hour
    const W = d.windows ?? { count: 144, now: 0, counted: [] };
    const got = new Set(W.counted);
    const wp = new Map(W.counted.map((w, k) => [w, [W.points?.[k] ?? 0, W.nodes?.[k] ?? 1]]));
    const cell = (i) => {
      if (i === W.now) return `<i class="now" data-w="${i}" data-s="now"></i>`;
      if (i > W.now) return `<i class="fut"></i>`;
      const v = wp.get(i);
      return v ? `<i class="ok" data-w="${i}" data-s="ok" data-p="${v[0]}" data-n="${v[1]}"></i>` : `<i class="miss" data-w="${i}" data-s="miss"></i>`;
    };
    const hours = W.count / 6;
    const strip = Array.from({ length: hours }, (_, h) => `<div class="hm-col">${Array.from({ length: 6 }, (_, k) => cell(h * 6 + k)).join("")}</div>`).join("");
    const hourLabels = Array.from({ length: hours }, (_, h) => `<span>${h % 3 === 0 ? String(h).padStart(2, "0") : ""}</span>`).join("");
    // three meters
    const st = d.streak, need = st.dayNeedSec;
    const boostNext = d.achievements.find((a) => !a.done && a.boost);
    const r = d.rank, nx = r.next;
    const rankPct = nx ? Math.min(100, Math.max(0, ((d.pointsMonth - r.min) / (nx.min - r.min)) * 100)) : 100;
    const monthName = new Date().toLocaleString("en-US", { month: "long", timeZone: "UTC" });
    const meter = (title, k, v, em, pct, note, orange) => `<section class="hm-card hm-m"><div class="hm-row"><h3>${title}</h3><span class="k">${k}</span></div>
      <div class="hm-v">${v}<em>${em}</em></div><div class="hm-bar"><div class="${orange ? "o" : ""}" style="width:${Math.min(100, Math.max(0, pct)).toFixed(1)}%"></div></div><p class="hm-s">${note}</p></section>`;
    // the route: four stops, then one clear next step
    const first = d.achievements.find((a) => a.id === "first_call");
    const url = `${ORIGIN}/dashboard?ref=${d.refCode}`;
    const stops = [
      { ok: d.nodes.length > 0, t: "Run a node", done: `${d.nodes.length} browser${d.nodes.length === 1 ? "" : "s"} linked`, todo: "Install Oxva Node",
        next: `<p>Install Oxva Node, keep Chrome open and press <b>Link to my wallet</b> in it.</p><p>Already online? Its node is on another wallet. <button class="lnk on-dark" type="button" data-signin>Use another wallet</button></p><a class="hm-go" href="${STORE_URL}" target="_blank" rel="noopener">Add to Chrome</a>` },
      { ok: !!first?.done, t: "First roll call", done: first?.at ? `Counted ${ago(first.at)}` : "Counted", todo: `Ten minutes online, +${n0(first?.points ?? 50)}`,
        next: `<p>Keep Chrome open for ten minutes. Your first counted roll call adds ${n0(first?.points ?? 50)} points.</p><a class="hm-go" href="/dashboard/nodes" data-go>See your nodes</a>` },
      { ok: d.invites.length > 0, t: "Invite a friend", done: `${d.invites.length} friend${d.invites.length === 1 ? "" : "s"} joined`, todo: `You earn ${Math.round(d.referralShare * 100)}% of their points`,
        next: `<p>Share your link. You get ${Math.round(d.referralShare * 100)}% of what each friend earns, for as long as they run.</p><div class="hm-lk"><code>${esc(url.replace(/^https?:\/\//, ""))}</code><button type="button" data-copy="${esc(url)}">Copy</button></div>` },
      { ok: st.best >= 7, t: "Seven days in a row", done: `Best run ${st.best} days`, todo: "An hour a day, +5% boost",
        next: `<p>Stay online an hour a day for a week. Day ${Math.min(7, st.current + (st.todayDone ? 0 : 1))} of 7 is ${st.todayDone ? "done" : "in progress"}.</p><a class="hm-go" href="/dashboard/rewards" data-go>See streaks</a>` },
    ];
    const cur = stops.findIndex((x) => !x.ok);
    const doneN = stops.filter((x) => x.ok).length;
    const nextBox = cur === -1 ? `<small>ALL STOPS DONE</small><p>Keep your browsers on and climb this month's ranks.</p><a class="hm-go" href="/dashboard/leaderboard" data-go>Leaderboard</a>`
      : `<small>NEXT STOP</small>${stops[cur].next}`;
    const clock = (t) => new Date(t * 1000).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
    return `${head(`${esc(d.season.name)} · since ${esc(d.season.started)}`, "Your share of the computer")}
    <section class="hm-card hm-rc">
      <div class="hm-pts"><span class="k">POINTS</span><b>${n0(d.points)}</b><span class="hm-d">+${n0(d.pointsToday)} today</span>
        <div class="hm-nx"><span>Next roll call</span><b data-nx="${nexts.length ? Math.min(...nexts) : ""}">—</b></div>
        <div class="hm-nx"><span>Nodes online</span><b>${online.length} of ${d.nodes.length}</b></div></div>
      <div class="hm-strip-w"><div class="hm-row"><h3>Today's roll calls</h3><span class="k">${got.size} of ${W.count} counted · every 10 minutes, UTC</span></div>
        <div class="hm-strip" role="img" aria-label="${got.size} of ${W.count} ten-minute roll calls counted today">${strip}</div><div class="hm-hrs">${hourLabels}</div>
        <div class="hm-leg"><span>Counted</span><span class="m">Missed</span><span class="f">Still to come</span><em>Tap a square to see its points</em></div>
        <div class="hm-pick" aria-live="polite" hidden></div></div>
    </section>
    ${usdgCard(rw)}
    ${tierCard(rw)}
    ${d.record ? `<a class="hm-rec" href="/dashboard/nodes" data-go><span class="k">TRACK RECORD</span><span class="rec-dots" aria-hidden="true">${tierDots(d.record.tier)}</span><b>${esc(d.record.tier)}</b><span class="mono">${d.record.score}/100</span><span class="hm-rec-s">${pct(d.record.accuracy)} accuracy · ${n0(Math.round(d.record.uptime30h))} h online in 30 days</span><em>Heavier paid tasks in Stage 2 go to strong records →</em></a>` : ""}
    <div class="hm-meters">
      ${meter("Streak", `best ${st.best}`, `${st.current} day${st.current === 1 ? "" : "s"}`, st.todayDone ? "today counted" : "today in progress",
        (100 * Math.min(d.todaySec, need)) / need, st.todayDone ? "Today's hour is in." : `${hm(d.todaySec)} of the ${need % 3600 ? hm(need) : `${need / 3600}h`} needed today`, true)}
      ${meter("Multiplier", `max +${d.maxBoost}%`, `+${d.multiplier}%`, "on time points", (100 * d.multiplier) / d.maxBoost,
        boostNext ? `Next: ${esc(boostNext.name)}, +${boostNext.boost}%` : "Every boost earned.")}
      ${meter(`${monthName} rank`, r.monthRank ? `#${n0(r.monthRank)} this month` : "not ranked yet", esc(r.name), `${n0(d.pointsMonth)} pts`, rankPct,
        nx ? `${n0(nx.min - d.pointsMonth)} points to ${esc(nx.name)}` : "Top rank this month.")}
    </div>
    <section class="hm-card hm-rt">
      <div><div class="hm-row"><h3>Your route</h3><span class="k">${doneN} of ${stops.length} stops</span></div>
        <ol class="hm-route" style="--p:${(Math.min(doneN, stops.length - 1) / stops.length) * 100}%">${stops.map((x, i) => `<li class="${x.ok ? "done" : i === cur ? "now" : ""}"><span class="dot"></span><b>${x.t}</b><em>${x.ok ? x.done : x.todo}</em></li>`).join("")}</ol></div>
      <div class="hm-next">${nextBox}</div>
    </section>
    <div class="hm-g2">
      <section class="hm-card"><div class="hm-row"><h3>Time online</h3><span class="k">14 days · ${hm(last14)}</span></div>${bars(d.days, (x) => x.sec, hm, "Time online per day")}</section>
      <section class="hm-card"><div class="hm-row"><h3>Latest points</h3><a class="k" href="/dashboard/rewards" data-go>All rewards →</a></div>
        ${d.recent.length ? `<ul class="hm-log">${d.recent.slice(0, 6).map((x) => `<li><time>${clock(x.at)}</time><span class="tag">${ACT_KIND[x.kind] ?? x.kind}</span><span class="w">${esc(x.what)}</span><span class="p">+${n0(x.points)}</span></li>`).join("")}</ul>`
          : `<p class="empty">Nothing yet. Points appear after your first counted ten minutes.</p>`}</section>
    </div>`;
  }

  function rewards(d) {
    const r = d.rank, nx = r.next;
    const pct = nx ? Math.min(100, ((d.pointsMonth - r.min) / (nx.min - r.min)) * 100) : 100;
    const top = r.all.at(-1).min;
    const groups = [["start", "Getting started"], ["time", "Time & streaks"], ["tasks", "Answers"], ["invites", "Invites"]];
    return `${head("Rewards", "USDG, points and badges")}
    <div class="rw-top">${usdgCard(rw)}${tierCard(rw)}</div>
    <div class="grid3">
      <section class="card sky-mini"><canvas data-sky="day" data-sea="0.55" data-seed="5" aria-hidden="true"></canvas>
        <span class="k">All-time points</span><b class="big">${n0(d.points)}</b>
        <span class="s">${r.allRank ? `#${n0(r.allRank)} overall` : "Not ranked yet"}</span>
        <dl class="by">${[["Time", d.pointsBy.time], ["Answers", d.pointsBy.task], ["Local AI", d.pointsBy.ai], ["Badges", d.pointsBy.bonus], ["Invites", d.pointsBy.referral]].map(([k, v]) => `<div><dt>${k}</dt><dd>${n0(v ?? 0)}</dd></div>`).join("")}</dl></section>
      <section class="card rank-card"><span class="k">This month's rank</span>
        <div class="ring" style="--p:${pct.toFixed(1)}"><b>${esc(r.name)}</b><span>${n0(d.pointsMonth)} pts</span></div>
        <span class="s">${nx ? `${n0(nx.min - d.pointsMonth)} to ${esc(nx.name)}` : "Top rank this month"}${r.monthRank ? ` · #${n0(r.monthRank)} this month` : ""}</span></section>
      <section class="card mult-card"><span class="k">Current multiplier</span><b class="big">+${d.multiplier}%</b>
        <span class="s">Added to every time point. Badges raise it, up to +${d.maxBoost}%.</span>
        <p class="rule">${d.pointsPerHour} points an hour online · ${d.taskPoints} a right answer · ${d.ai.points} a Local AI task · ${Math.round(d.referralShare * 100)}% of invitees' points</p></section>
    </div>
    <section class="card wide"><div class="ch"><h3>Monthly progress</h3><span class="k">resets on the 1st, UTC</span></div>
      <div class="track"><div class="fill" style="width:${Math.min(100, (d.pointsMonth / top) * 100).toFixed(2)}%"></div>
        ${r.all.map((x) => `<span class="tick ${d.pointsMonth >= x.min ? "on" : ""}" style="left:${((x.min / top) * 100).toFixed(2)}%"><i></i><b>${esc(x.name)}</b><em>${n0(x.min)}</em></span>`).join("")}</div></section>
    <section class="card wide"><div class="ch"><h3>Points per day</h3><span class="k">14 days · streak ${d.streak.current} · best ${d.streak.best}</span></div>
      <div class="chart-row">${bars(d.days, (x) => x.points, (v) => `${n0(v)} points`, "Points per day")}
        <div class="side-stats">${stat("Today", n0(d.pointsToday))}${stat("This month", n0(d.pointsMonth))}</div></div></section>
    <section class="card wide"><div class="ch"><h3>Badges</h3><span class="k">${d.achievements.filter((a) => a.done).length} of ${d.achievements.length} · given automatically</span></div>
      ${groups.map(([g, t]) => `<h4 class="bg-h">${t}</h4><div class="badges">${d.achievements.filter((a) => a.group === g).map((a) => `
        <div class="badge ${a.done ? "done" : ""}">${badgeFace(a)}<div><b>${esc(a.name)}</b><span>${esc(a.note)}</span>
          <em>${a.done ? `Earned ${ago(a.at)}` : [a.boost ? `+${a.boost}% boost` : "", a.points ? `+${n0(a.points)} points` : ""].filter(Boolean).join(" · ")}</em></div></div>`).join("")}</div>`).join("")}</section>
    ${stockCard()}`;
  }

  // Track record: score, tier, accuracy, uptime. Shown on Nodes (per node and for the wallet) and on Home.
  const TIER_ORDER = ["New", "Building", "Proven", "Trusted"];
  const tierDots = (t) => TIER_ORDER.map((x, i) => `<i class="${i <= TIER_ORDER.indexOf(t) ? "on" : ""}"></i>`).join("");
  const pct = (v) => (v == null ? "—" : `${v.toLocaleString("en-US", { maximumFractionDigits: 1 })}%`);
  function recordCard(r) {
    if (!r) return "";
    return `<section class="card wide rec">
      <div class="rec-a"><span class="k">Track record</span>
        <div class="rec-t"><b>${esc(r.tier)}</b><span class="rec-dots" aria-hidden="true">${tierDots(r.tier)}</span></div>
        <div class="rec-sc"><div class="rec-bar"><i style="width:${r.score}%"></i></div><span class="mono">${r.score}<em>/100</em></span></div>
        <p class="s">${r.nextTier ? `Next: <b>${esc(r.nextTier)}</b> · needs ${esc(r.nextNeeds)}` : "Top tier."}${r.nodes > 1 ? ` · best of your ${r.nodes} nodes` : ""}</p></div>
      <dl class="rec-st">
        <div><dt>Accuracy</dt><dd>${pct(r.accuracy)}</dd><span>${n0(r.tasksOk)} right of ${n0(r.judged)} checked</span></div>
        <div><dt>Uptime, 30 days</dt><dd>${n0(Math.round(r.uptime30h))} h</dd><span>counted online</span></div>
        <div><dt>Running for</dt><dd>${n0(r.days)} day${r.days === 1 ? "" : "s"}</dd><span>${n0(Math.round(r.lifetimeH))} h in all</span></div>
      </dl>
      <p class="rec-note">Your track record will decide who gets heavier paid tasks in Stage 2. It grows with steady uptime and answers that match the network, and it counts from your node's first day.</p>
    </section>`;
  }
  const nodeRec = (r) => (r ? `<div class="rec-n"><span class="rec-dots" aria-hidden="true">${tierDots(r.tier)}</span><b>${esc(r.tier)}</b><span class="mono">${r.score}/100</span><span>${pct(r.accuracy)} right · ${n0(Math.round(r.uptime30h))} h in 30 d</span></div>` : "");

  // Cloud Node (server cloud.ts): for phones. Oxva runs it; one tap a day keeps it awake; half a home node's day.
  function cloudCard(d) {
    const c = d.allNodes.find((n) => n.cloud);
    const nowS = Date.now() / 1000;
    const awake = c && c.awakeUntil > nowS;
    const left = awake ? c.awakeUntil - nowS : 0;
    const status = !c ? "Not started" : awake ? `Running · awake for ${hm(left)}` : "Asleep · tap to wake it";
    return `<section class="card cloud-node${awake ? " on" : ""}">
      <div class="cn-top"><div><h3>Cloud Node</h3><p>For your phone. Oxva runs this node on its own server, so nothing has to stay open. Tap once a day to keep it awake.</p></div>
        <span class="cn-st"><i></i>${esc(status)}</span></div>
      ${c ? `<dl class="cn-rows"><div><dt>Today</dt><dd>${hm(c.todaySec)}</dd></div><div><dt>Total</dt><dd>${hm(c.totalSec)}</dd></div><div><dt>Awake until</dt><dd>${awake ? new Date(c.awakeUntil * 1000).toLocaleString([], { weekday: "short", hour: "2-digit", minute: "2-digit" }) : "—"}</dd></div></dl>` : ""}
      <p class="cn-note">Counts up to 12 hours a day from 1 January 2027: $3, $6 or $15 a month at 10M, 20M or 50M $OXVA. It runs on Oxva's server, so it is never a witness: checks stay with home nodes.</p>
      <div class="acts2">${!c ? `<button class="b b-acc" type="button" data-cloud="start">Start Cloud Node</button>`
        : `<button class="b ${awake ? "b-glass" : "b-acc"}" type="button" data-cloud="tap">I'm here · keep awake 24 h</button><button class="b b-glass b-danger" type="button" data-cloud="stop">Stop</button>`}</div>
    </section>`;
  }

  function nodes(d) {
    d = { ...d, allNodes: d.nodes, nodes: d.nodes.filter((n) => !n.cloud) };
    return `${head("Nodes", "Your browsers", `<a class="b b-glass" href="/#install" data-go>Add a browser</a>`)}
    <p class="lede-s">Up to ${d.maxNodes} per wallet. One node counts per internet connection, and server connections earn no time. On a phone, use the Cloud Node.</p>
    ${cloudCard(d)}
    ${recordCard(d.record)}
    ${d.nodes.length ? `<div class="node-grid">${d.nodes.map((n, i) => `<div class="node-sky"><canvas data-sky="day" data-sea="0.5" data-seed="${11 + i * 7}" aria-hidden="true"></canvas>
      ${widget({ label: n.name, id: shortId(n.id), status: n.online ? "Online" : n.lastCall ? "Offline" : "Waiting", on: n.online, next: n.online ? n.lastCall + d.rollCallSec : null,
        rows: [["Today", hm(n.todaySec)], ["Total", hm(n.totalSec)], ["Right", n0(n.tasksOk)], ["Wrong", n0(n.tasksBad)]],
        log: n.lastCall ? `Last roll call ${ago(n.lastCall)}${n.version ? ` · v${n.version}` : ""}` : "Waiting for the first roll call" })}
      ${nodeRec(n.record)}
      ${X?.nodeId === n.id ? `<div class="acts2 this"><span class="nd-here">This browser</span>
        <button class="b b-glass b-sm" type="button" data-npause="${X.status === "paused" ? "0" : "1"}">${X.status === "paused" ? "Resume" : "Pause"}</button>
        <button class="b b-glass b-sm" type="button" data-rename="${esc(n.id)}">Rename</button>
        <button class="b b-glass b-sm" type="button" data-nswitch>Switch wallet</button>
        <button class="b b-glass b-sm b-danger" type="button" data-nlogout>Log out</button></div></div>`
      : `<div class="acts2"><button class="b b-glass b-sm" type="button" data-rename="${esc(n.id)}">Rename</button><button class="b b-glass b-sm b-danger" type="button" data-retire="${esc(n.id)}">Log out</button></div></div>`}`).join("")}
      ${d.nodes.length < d.maxNodes ? `<a class="node-add" href="/#install" data-go><b>+</b><span>Add a browser</span><em>${d.maxNodes - d.nodes.length} place${d.maxNodes - d.nodes.length === 1 ? "" : "s"} left</em></a>` : ""}</div>`
      : `<section class="card nonode"><h3>No node on <span class="mono">${esc(short(S.me))}</span></h3>
        ${X ? (X.consent ? `<p>Oxva Node is installed in this browser.</p><button class="b b-acc" type="button" data-nodemove>Use it with this wallet</button>` : `<p>Oxva Node is installed but off. Open it in the toolbar and press Agree and start.</p>`) : `<p><b>Extension already online?</b> Its node works for another wallet. Open Oxva Node, press the wallet at the top, then Switch wallet.</p>
        <button class="b b-dark" type="button" data-signin>Use another wallet</button>`}
        ${X ? "" : `<p>New here? <a href="/#install" data-go><u>Install the extension</u></a>, then press Link to my wallet in it.</p>`}</section>`}`;
  }

  function ai(d) {
    const a = d.ai, net = a.network, b = a.badge;
    d = { ...d, nodes: d.nodes.filter((n) => !n.cloud) };
    const running = d.nodes.filter((n) => n.ai);
    const engine = (n) => (n.ai === "webgpu" ? "WebGPU" : "CPU");
    const pct = net.texts ? Math.round((net.embedded / net.texts) * 100) : 0;
    return `${head("Local AI", "AI on your own computer")}
    <section class="sky-card"><canvas data-sky="day" data-sea="0.5" data-seed="41" data-par aria-hidden="true"></canvas>
      <div class="tiles">
        ${stat("AI tasks right", n0(a.okTotal), `+${n0(a.okToday)} today`)}
        ${stat("Local AI points", n0(a.pointsTotal), `${a.points} for each right task`)}
        ${stat("Nodes running AI", `${running.length} of ${d.nodes.length}`, running.length ? ["WebGPU", "CPU"].map((e) => [e, running.filter((n) => engine(n) === e).length]).filter(([, k]) => k).map(([e, k]) => `${k} on ${e}`).join(" · ") : "Turn it on in the extension")}
        ${stat("Time per text", a.msMedian === null ? "—" : `${n0(a.msMedian)} ms`, "median, last 24 hours")}
      </div>
    </section>
    <div class="grid2">
      <section class="card"><div class="ch"><h3>How it works</h3><span class="k">off until you turn it on</span></div>
        <ol class="how3">
          <li>Open the extension and switch on <b>Local AI</b>.</li>
          <li>It downloads one small open model, ${esc(a.model)} (${a.sizeMb} MB), from Oxva once.</li>
          <li>While you are away from the computer, it turns public Oxva text into embeddings: lists of numbers that describe meaning.</li>
          <li>Three nodes get the same text. Answers that agree earn ${a.points} points each.</li>
        </ol>
        <p class="s">It never signs in to ChatGPT, Claude, Gemini or any AI account, and never reads your pages.</p></section>
      <section class="card"><div class="ch"><h3>Your nodes</h3><span class="k">${running.length} running</span></div>
        ${d.nodes.length ? `<ul class="ai-nodes">${d.nodes.map((n) => `<li class="${n.ai ? "on" : ""}"><i></i><b>${esc(n.name)}</b><span>${n.ai ? `Running on ${engine(n)}` : n.aiSeen ? `Last ran ${ago(n.aiSeen)}` : "Off"}</span></li>`).join("")}</ul>
          <p class="s">A node shows here while Local AI is on and it last checked in during the past 15 minutes.</p>`
          : `<p class="empty">No node yet. <a href="/#install" data-go><u>Install the extension</u></a> first.</p>`}</section>
    </div>
    <section class="card wide"><div class="ch"><h3>AI tasks per day</h3><span class="k">14 days</span></div>
      <div class="chart-row">${bars(d.days, (x) => x.ai ?? 0, (v) => `${n0(v)} right`, "Local AI tasks per day")}
        <div class="side-stats">${stat("All time", n0(a.okTotal))}${stat("Not agreed", n0(a.bad))}</div></div></section>
    <div class="grid2">
      ${b ? `<section class="card"><div class="ch"><h3>Badge</h3><span class="k">${Math.min(a.okTotal, 25)} of 25</span></div>
        <div class="badge ${d.achievements.find((x) => x.id === b.id)?.done ? "done" : ""}">${badgeFace({ ...b, done: d.achievements.find((x) => x.id === b.id)?.done })}<div><b>${esc(b.name)}</b><span>${esc(b.note)}</span><em>+${b.boost}% on time points · +${n0(b.points)} points</em></div></div>
        <div class="meter"><i style="width:${Math.min(100, (a.okTotal / 25) * 100).toFixed(1)}%"></i></div></section>` : ""}
      <section class="card"><div class="ch"><h3>The network</h3><span class="k">all nodes</span></div>
        <div class="tiles2">${stat("Nodes running AI", n0(net.nodes))}${stat("Texts embedded", `${n0(net.embedded)} of ${n0(net.texts)}`, `${pct}% of the help index`)}</div>
        <p class="s">The agreed vectors become the search index for Oxva help. More public text is added as the network grows.</p></section>
    </div>`;
  }

  function invite(d) {
    const url = `${ORIGIN}/dashboard?ref=${d.refCode}`;
    const active = d.invites.filter((i) => i.active).length;
    return `${head("Invite", "Bring a friend")}
    <div class="grid2">
      <section class="card"><div class="ch"><h3>Your link</h3><span class="k">code ${esc(d.refCode)}</span></div>
        <span class="cmd"><code>${esc(url)}</code><button class="copy" type="button" data-copy="${esc(url)}">Copy</button></span>
        <ol class="how3"><li>Your friend opens the link and links their first node.</li><li>They get the "Brought in" badge: +5% on their time points.</li><li>You get ${Math.round(d.referralShare * 100)}% of the points they earn, for as long as they run.</li></ol>
        <p class="s">Only time online counts. Installs alone earn nothing.</p></section>
      <section class="card"><div class="tiles2">${stat("Invited", n0(d.invites.length))}${stat("Active", n0(active), "reached one hour")}${stat("Points from invites", n0(d.pointsBy.referral ?? 0))}</div></section>
    </div>
    <section class="card wide"><div class="ch"><h3>Your invites</h3><span class="k">${d.invites.length}</span></div>
      ${d.invites.length ? `<table class="t"><thead><tr><th>Wallet</th><th>Time online</th><th>Status</th><th class="r">Joined</th></tr></thead><tbody>${d.invites.map((i) => `<tr><td class="mono">${esc(i.wallet)}</td><td>${n0(i.hours)}h</td><td>${i.active ? "Active" : `<span class="mute">under 1 hour</span>`}</td><td class="r mute">${ago(i.joined)}</td></tr>`).join("")}</tbody></table>`
        : `<p class="empty">No one yet. Share your link.</p>`}</section>`;
  }

  async function partnersTab(d) {
    const m = await api("/api/partners/mine");
    const need = m.needOxva || 0, ox = m.oxva, sec = Math.floor(Date.now() / 1000);
    const picked = m.tokens.find((t) => t.slug === m.chosen);
    const canSwitch = !m.switchAt || m.switchAt <= sec;
    const wait = canSwitch ? "" : `Switch again in ${Math.ceil((m.switchAt - sec) / 3600)} h`;
    const pct = (have, want) => Math.max(0, Math.min(100, want ? (Number(have ?? 0) / want) * 100 : 0));
    const okMark = (good, txt) => `<span class="${good ? "ok" : "acc"}">${good ? "✓ " : ""}${txt}</span>`;
    const oxLine = `<div><i>${amt(need)} OXVA</i>${ox?.low == null ? `<span class="mute">not checked</span>` : okMark(m.oxvaOk, amt(ox.low))}</div>`;
    const coin = (t) => t.logo ? `<span class="ps-coin"><img src="${esc(t.logo)}" alt="" loading="lazy"></span>` : `<span class="ps-coin ps-l">${esc((t.symbol ?? t.name).slice(0, 1))}</span>`;
    const J = m.bonus && !m.bonus.preview ? m.bonus : null, jNeed = J ? `$${J.need} of ` : "";
    const jLine = (sym, mine) => `<div><i>${jNeed}${sym}</i>${J.value == null || !mine ? `<span class="mute">${J.value == null ? "not checked" : "not counted"}</span>` : okMark(J.on, `$${usd(J.value)}`)}</div>`;
    const card = (t) => {
      const on = m.chosen === t.slug, enough = t.balance != null && t.balance >= t.minBalance, live = on && m.boostFrom === t.slug;
      const btn = on ? (live ? `<button class="b b-glass" type="button" disabled>Boost on ✓</button>`
          : `<button class="b b-dark" type="button" data-hold>Check my tokens</button><p class="ps-hint">Hold ${need ? `${amt(need)} OXVA + ` : ""}${J ? jNeed : `${amt(t.minBalance)} `}${esc(t.symbol ?? "")} in this wallet to turn the boost on.</p>`)
        : `<button class="b ${canSwitch ? "b-dark" : "b-glass"}" type="button" data-choose="${esc(t.slug)}"${canSwitch ? "" : " disabled"}>${canSwitch ? `Run my node with $${esc(t.symbol ?? t.name)}` : wait}</button>`;
      return `<article class="ps-card${on ? " sel" : ""}${on && !live ? " off" : ""}">${on ? `<span class="ps-tag${live ? "" : " off"}">${live ? "BOOST ON" : "PICKED"}</span>` : ""}
        ${lpFor(t) ? `<button class="ps-top ps-lp" type="button" data-lp="${esc(t.slug)}" aria-label="${esc(t.name)}: see live liquidity">` : `<div class="ps-top">`}${coin(t)}<span><b>${esc(t.name)}</b><span class="mono">$${esc(t.symbol ?? "")} · ${esc(short(t.token))}</span></span>${LP[t.slug] ? "</button>" : "</div>"}
        <p class="ps-boost">+${(m.soloBoost || 0) + (J ? J.boost : t.boost)}%<small>time points</small></p>
        <div class="ps-req">${need ? oxLine : ""}
          ${J ? jLine(esc(t.symbol ?? ""), J.src === t.slug) : `<div><i>${amt(t.minBalance)} ${esc(t.symbol ?? "")}</i>${t.balance == null ? `<span class="mute">not checked</span>` : okMark(enough, enough ? amt(t.balance) : `${amt(t.balance)} / ${amt(t.minBalance)}`)}</div>`}
          <div class="ps-bar"><span style="width:${J ? (J.src === t.slug ? pct(J.value, J.need) : 0) : pct(t.balance, t.minBalance)}%"></span></div></div>
        <p class="ps-meta"><a href="/partners?c=${esc(t.slug)}" data-go>Board →</a><span>Until ${day(t.ends)}</span></p>
        ${LP[t.slug] ? `<button class="b b-glass ps-live" type="button" data-lp="${esc(t.slug)}">Live LP →</button>` : ""}
        ${btn}</article>`;
    };
    const soloOn = !m.chosen, soloLive = soloOn && m.boostFrom === "oxva";
    const solo = `<article class="ps-card ps-solo${soloOn ? " sel" : ""}${soloOn && !soloLive ? " off" : ""}">${soloOn ? `<span class="ps-tag${soloLive ? "" : " off"}">${soloLive ? "BOOST ON" : "PICKED"}</span>` : ""}
      <div class="ps-top"><span class="ps-coin ps-ox"><svg viewBox="0 0 100 100" aria-hidden="true" data-mark></svg></span><div><b>$OXVA only</b><span class="mono">no partner</span></div></div>
      <p class="ps-boost">+${m.soloBoost || 0}%<small>time points</small></p>
      <div class="ps-req">${need ? oxLine : ""}<div class="ps-bar"><span style="width:${pct(ox?.low, need)}%"></span></div></div>
      <p class="ps-meta"><span>Default when no partner is picked</span></p>
      ${soloOn ? (soloLive ? `<button class="b b-glass" type="button" disabled>Boost on ✓</button>` : `<button class="b b-dark" type="button" data-hold>Check my tokens</button>${need ? `<p class="ps-hint">Hold ${amt(need)} OXVA in this wallet to turn the boost on.</p>` : ""}`) : `<button class="b b-glass" type="button" data-choose="oxva"${canSwitch ? "" : " disabled"}>${canSwitch ? "Run with $OXVA only" : wait}</button>`}</article>`;
    const st = m.stock, stLive = m.extraFrom === "stocks";
    const stockCard = st ? `<article class="ps-card${stLive ? " sel" : ""}">${stLive ? `<span class="ps-tag">BOOST ON</span>` : ""}
      <div class="ps-top"><span class="ps-coin ps-l">S</span><div><b>Stock Tokens</b><span class="mono">${st.symbols.map(esc).join(" · ")}</span></div></div>
      <p class="ps-boost">+${(m.soloBoost || 0) + (J ? J.boost : m.stockBoost || 0)}%<small>time points</small></p>
      <div class="ps-req">${need ? oxLine : ""}
        ${J ? jLine("any one", st.symbols.includes(J.src)) : `<div><i>${st.min} of any one</i>${st.checked == null ? `<span class="mute">not checked</span>` : okMark(!!st.held, st.held ? `${esc(st.held)} held` : "none")}</div>`}</div>
      <p class="ps-meta"><span>No need to pick it: holding one is enough</span></p>
      ${stLive ? `<button class="b b-glass" type="button" disabled>Boost on ✓</button>` : `<p class="ps-hint">Hold ${need ? `${amt(need)} OXVA + ` : ""}${J ? jNeed : `${st.min} of `}NVDA, AAPL or AMZN in this wallet${m.extraFrom && m.extraFrom !== "stocks" ? " (your partner token already gives the extra)" : ""}, then press Check my tokens.</p>`}</article>` : "";
    const B = m.bonus, bn = !B ? "" : `<p class="ps-jan${B.on && m.oxvaOk ? " on" : ""}"><b>${B.preview ? "From January 1" : B.on && m.oxvaOk ? "Bonus on" : "Bonus off"}</b> ${B.preview
      ? `The extra bonus needs $${B.need} worth of your partner's token or of one Stock Token.`
      : B.on && !m.oxvaOk ? `You hold enough, but the bonus also needs ${amt(need)} $OXVA in this wallet.`
      : B.on ? `You hold $${usd(B.value)} of ${esc(m.tokens.find((t) => t.slug === B.src)?.symbol ?? B.src)}: +${B.boost}% time points on top of $OXVA. It stops under $${B.dropUnder}, or if you sell below $${B.need}.`
      : `${B.why ? `${esc(B.why[0].toUpperCase() + B.why.slice(1))}. ` : ""}Hold $${B.need} worth of your partner's token or of one Stock Token.`}${B.value != null && !(B.on && !B.preview) ? ` You hold about $${usd(B.value)} now.` : ""}</p>`;
    return `${head("Partnership", "Run your node with a partner", `<button class="b b-glass b-sm" type="button" data-hold>Check my tokens</button>`)}
    <p class="ps-lede">Pick one partner coin. Your node time counts on its board and you earn its boost.${need ? ` Every boost needs ${amt(need)} $OXVA in your node wallet.` : ""}</p>
    <section class="ps-status">
      <div><span class="k">Running with</span><b>${picked ? `${esc(picked.name)} <span class="mute">$${esc(picked.symbol ?? "")}</span>` : "$OXVA only"}</b><span class="s">${wait || "You can switch once every 24 hours"}</span></div>
      <div><span class="k">Your boost now</span><b class="acc">+${m.boost}%</b><span class="s">${m.boost ? (m.boostFrom === "oxva" ? "From $OXVA alone" : m.boostFrom === "stocks" ? "From a Stock Token + OXVA" : `From ${esc(picked?.symbol ?? "partner")} + OXVA`) : need && !m.oxvaOk ? `Needs ${amt(need)} OXVA first` : "Hold the coins below"}</span></div>
      <div><span class="k">Your $OXVA</span><b>${ox?.balance == null ? "—" : amt(ox.balance)}</b><span class="s ${m.oxvaOk ? "ok" : ""}">${ox?.checked ? `${m.oxvaOk ? `Above ${amt(need)}` : `Below ${amt(need)}`} · checked ${ago(ox.checked)}` : "Not checked yet. Press Check my tokens."}</span></div>
    </section>
    ${bn}
    <div class="ps-cards">${solo}${m.tokens.map(card).join("")}${stockCard}</div>
    <p class="ps-note">Balances are read from Robinhood Chain; the lowest $OXVA balance of the last 24 hours counts. One partner at a time. A partner token and a Stock Token do not add up: the extra +${J ? J.boost : m.stockBoost || 5}% counts once. Boosts raise points only; USDG is paid by the hour. Holder bonuses run by Oxva, not financial advice.</p>`;
  }

  // Owner only: add, change and end partner campaigns
  async function partnersAdmin() {
    const all = (await api("/api/partners/all").catch(() => ({ data: [] }))).data;
    return `<header class="ph"><div><p class="eyebrow">Owner</p><h2 class="h2">Partners</h2></div></header>
    <div class="grid2">
      <section class="card"><div class="ch"><h3>Add or change a partner</h3><span class="k">same link name = change</span></div>
        <form class="pf" data-pform>
          <label>Link name<input name="slug" required pattern="[a-z0-9][a-z0-9\-]{1,23}" placeholder="project"><small>oxva.cloud/?p=<i>name</i></small></label>
          <label>Name<input name="name" required maxlength="40" placeholder="Project name"></label>
          <label class="w">Token address on Robinhood Chain<input name="token" placeholder="0x… (empty: board only, no boost)"></label>
          <label>Holder needs<input name="minBalance" placeholder="1000"></label>
          <label>Boost %<input name="boost" type="number" min="0" max="5" value="5"></label>
          <label>Days<input name="days" type="number" min="1" max="365" value="30"></label>
          <label>X link<input name="x" placeholder="x.com/…"></label>
          <label class="w">Website<input name="site" placeholder="https://…"></label>
          <label class="w">Logo URL<input name="logo" placeholder="https://… or /assets/partners/name.png"></label>
          <label class="w">Short note on their page<input name="note" maxlength="200"></label>
          <div class="acts w"><button class="b b-acc" type="submit">Save partner</button></div>
        </form></section>
      <section class="card"><div class="ch"><h3>All partners</h3><span class="k">${all.length}</span></div>
        ${all.length ? `<table class="t"><thead><tr><th>Partner</th><th>Status</th><th class="hrs">Members</th><th class="r"></th></tr></thead><tbody>
          ${all.map((p) => `<tr><td><a href="/partners?c=${esc(p.slug)}" data-go><b>${esc(p.name)}</b></a><br><span class="mute mono">?p=${esc(p.slug)}</span></td><td>${p.status}${p.boost ? ` · +${p.boost}%` : ""}<br><span class="mute">${day(p.starts)} – ${day(p.ends)}</span></td><td class="hrs">${n0(p.members)}</td>
            <td class="r"><button class="lnk" type="button" data-pcopy="${esc(p.link)}">Link</button>${p.status !== "ended" ? ` · <button class="lnk" type="button" data-pend="${esc(p.slug)}">End</button>` : ""}</td></tr>`).join("")}</tbody></table>`
          : `<p class="empty">No partners yet.</p>`}</section>
    </div>`;
  }

  async function board(d) {
    const rows = (await api(`/api/leaderboard?period=${lbPeriod}`)).data;
    const mine = short(S.me);
    const myRank = lbPeriod === "month" ? d.rank.monthRank : d.rank.allRank;
    return `${head("Leaderboard", lbPeriod === "month" ? "This month" : "All time",
      `<div class="seg" role="tablist"><button type="button" role="tab" aria-selected="${lbPeriod === "month"}" data-period="month">This month</button><button type="button" role="tab" aria-selected="${lbPeriod === "all"}" data-period="all">All time</button></div>`)}
    <section class="card wide"><div class="ch"><h3>Top ${rows.length}</h3><span class="k">${myRank ? `You are #${n0(myRank)}` : "You are not ranked yet"}</span></div>
      ${rows.length ? `<table class="t lb"><thead><tr><th>#</th><th>Wallet</th>${lbPeriod === "month" ? "<th>Rank</th>" : ""}<th class="hrs">Hours</th><th class="r">Points</th></tr></thead><tbody>
        ${rows.map((r) => `<tr class="${r.wallet === mine ? "me" : ""}"><td class="mono">${r.rank}</td><td class="mono">${esc(r.wallet)}${r.wallet === mine ? ` <span class="you">you</span>` : ""}</td>${lbPeriod === "month" ? `<td>${esc(r.tier)}</td>` : ""}<td class="hrs">${n0(r.hours)}</td><td class="r">${n0(r.points)}</td></tr>`).join("")}</tbody></table>`
        : `<p class="empty">No points yet this month.</p>`}</section>`;
  }

  async function draw() {
    let d;
    rw = await api("/api/rewards").catch(() => rw);
    try { d = await api("/api/me"); } catch (e) {
      if (e.status === 401) { S.me = null; render(); return; }
      page.innerHTML = `<p class="msg err">${esc(e.message)}</p>`; return;
    }
    X = await ext({ type: "status" }, 1500);
    if (!X?.ok) X = null;
    nodeBanner(d);
    if (sub === "rewards") stk = await api("/api/stocks").catch(() => stk);
    if (sub === "developers") dv = await api("/api/dev").catch(() => null);
    const html = sub === "rewards" ? rewards(d) : sub === "nodes" ? nodes(d) : sub === "ai" ? ai(d) : sub === "invite" ? invite(d) : sub === "partners" ? await partnersTab(d) : sub === "leaderboard" ? await board(d) : sub === "developers" ? devTab(dv) : sub === "owner" && rw?.owner ? owner(rw) + await partnersAdmin() : home(d);
    stopSky();
    page.innerHTML = html;
    marks(page);
    stopSky = skies(page);
    tickWidgets(page);
    if (sub === "rewards") stockPreview();
  }

  const swapLabel = () => {
    const b = $("[data-sx]", page); if (!b) return;
    const nm = stockBasket ? "basket" : stockPick;
    b.textContent = (rw?.me?.claimable ?? 0) > 0 ? `Claim as ${nm}` : `Swap to ${nm}`;
    const g = $(".sk-gas", page); if (g) g.textContent = `Robinhood Chain · one approval, then one swap${stockBasket ? " per token" : ""} · you pay a little gas in ETH`;
  };
  page.addEventListener("input", (e) => {
    if (e.target.id === "sk-amt") { stockAmt = e.target.value.replace(/[^0-9.]/g, ""); clearTimeout(quoteT); quoteT = setTimeout(stockPreview, 500); }
  });
  page.addEventListener("change", (e) => { if (e.target.id === "sk-agree") stockAgree = e.target.checked; });
  page.addEventListener("click", async (e) => {
    const p = e.target.closest("[data-period]");
    if (p) { lbPeriod = p.dataset.period; await draw(); return; }
    const sp = e.target.closest("[data-spick]");
    if (sp) { stockPick = sp.dataset.spick; stockBasket = false; page.querySelectorAll("[data-spick]").forEach((b) => b.classList.toggle("on", b === sp)); $("[data-sbasket]", page)?.classList.remove("on"); swapLabel(); stockPreview(); return; }
    const sb = e.target.closest("[data-sbasket]");
    if (sb) { stockBasket = !stockBasket; sb.classList.toggle("on", stockBasket); page.querySelectorAll("[data-spick]").forEach((b) => b.classList.toggle("on", !stockBasket && b.dataset.spick === stockPick)); swapLabel(); stockPreview(); return; }
    const sx = e.target.closest("[data-sx]");
    if (sx) { await stockSwap(sx); return; }
    const h = e.target.closest("[data-hold]");
    if (h) { h.disabled = true; try { const m = await api("/api/partners/check", { method: "POST" }); flash(m.boost ? `Partner boost on: +${m.boost}%.` : "Checked. No partner token over the minimum yet."); await draw(); } catch (err) { flash(err.message, true); h.disabled = false; } return; }
    const ch = e.target.closest("[data-choose]");
    if (ch) { ch.disabled = true; try { const m = await api("/api/partners/choose", { body: { slug: ch.dataset.choose } }); flash(m.chosen ? `Your node now runs with ${m.tokens.find((t) => t.slug === m.chosen)?.symbol ?? m.chosen}.` : "Your node now runs with $OXVA only."); await draw(); } catch (err) { flash(err.message, true); ch.disabled = false; } return; }
    const pe = e.target.closest("[data-pend]");
    if (pe) { if (!confirm(`End the ${pe.dataset.pend} campaign now? Its boost stops; members and history stay.`)) return; await api(`/api/partners/${pe.dataset.pend}/end`, { method: "POST" }).then(draw, (err) => flash(err.message, true)); return; }
    const pc = e.target.closest("[data-pcopy]");
    if (pc) { navigator.clipboard.writeText(pc.dataset.pcopy).then(() => flash("Partner link copied"), () => flash(pc.dataset.pcopy)); return; }
    const mv = e.target.closest("[data-nodemove]");
    if (mv) { await moveHere(mv); return; }
    const np = e.target.closest("[data-npause]");
    if (np) { np.disabled = true; const a = await ext({ type: "pause", paused: np.dataset.npause === "1" }); flash(a?.ok ? (a.status === "paused" ? "Node paused. No hours count until you resume." : "Node resumed.") : a?.error ?? "Oxva Node did not answer. Try again.", !a?.ok); await draw(); return; }
    if (e.target.closest("[data-nswitch]")) { history.replaceState(null, "", `${location.pathname}?switch=1`); render(); return; }
    const nl = e.target.closest("[data-nlogout]");
    if (nl) {
      if (!confirm("Log out the node in this browser? It stops earning. Hours and points already counted stay with this wallet.")) return;
      nl.disabled = true; const a = await ext({ type: "logout" });
      if (a?.ok) sessionStorage.setItem("oxva_stay", "1");
      flash(a?.ok ? "Node logged out." : a?.error ?? "Oxva Node did not answer. Try again.", !a?.ok); await draw(); return;
    }
    const cl = e.target.closest("[data-cloud]");
    if (cl) {
      const act = cl.dataset.cloud;
      if (act === "stop" && !confirm("Stop the Cloud Node? It stops earning. Hours and points already counted stay with this wallet.")) return;
      cl.disabled = true;
      await api(`/api/cloud/${act}`, { method: "POST" }).then(() => { flash(act === "stop" ? "Cloud Node stopped." : "Cloud Node is awake for the next 24 hours."); return draw(); }, (err) => { flash(err.message, true); cl.disabled = false; });
      return;
    }
    const r = e.target.closest("[data-retire]");
    if (r) {
      if (!confirm(`Log out ${r.dataset.retire}? It stops earning and frees a place. Its hours and points stay with this wallet.`)) return;
      await api(`/api/nodes/${r.dataset.retire}/retire`, { method: "POST" }).then(draw, (err) => flash(err.message, true));
      return;
    }
    const act = e.target.closest("[data-claim],[data-deploy],[data-setc],[data-fund],[data-withdraw],[data-publish]");
    if (act && rw) {
      const c = rw.chain;
      act.disabled = true;
      try {
        if (act.dataset.claim !== undefined) {
          const r = await chainTx(c, { to: rw.contract, data: "0x" + SEL.claim });
          api("/api/stocks/log", { body: { tx: r.transactionHash } }).catch(() => {});
          stockAmt = null;
          flash(`Claimed. USDG is in your wallet.`); console.info(txLink(c, r));
        } else if (act.dataset.deploy !== undefined) {
          const { bytecode } = await fetch("/assets/oxva-rewards.json").then((x) => x.json());
          const args = w32(c.usdg) + u32(BigInt(rw.rules.fullUsdg) * 10n ** BigInt(rw.rules.decimals)) + u32(rw.rules.maxWallets);
          const r = await chainTx(c, { data: bytecode + args }, "Deploying. Waiting for Robinhood Chain…");
          await api("/api/rewards/contract", { body: { address: r.contractAddress } });
          flash("Contract deployed and saved.");
        } else if (act.dataset.setc !== undefined) {
          const a = prompt("OxvaRewards contract address", "");
          if (a) { await api("/api/rewards/contract", { body: { address: a.trim() } }); flash("Contract saved."); }
        } else if (act.dataset.fund !== undefined) {
          const amt = Number($("#fund-amt", page).value);
          if (!(amt > 0)) throw new Error("Enter how much USDG to add.");
          const raw = BigInt(Math.round(amt * 1e6)) * 10n ** BigInt(rw.rules.decimals - 6);
          await chainTx(c, { to: c.usdg, data: "0x" + SEL.transfer + w32(rw.contract) + u32(raw) });
          flash(`${usd(amt)} USDG added to the pool.`);
        } else if (act.dataset.withdraw !== undefined) {
          const amt = Number($("#wd-amt", page).value);
          if (!(amt > 0)) throw new Error("Enter how much USDG to withdraw.");
          if (rw.pool?.free != null && amt > rw.pool.free) throw new Error(`Only ${usd(rw.pool.free)} USDG is free to withdraw.`);
          const raw = BigInt(Math.round(amt * 1e6)) * 10n ** BigInt(rw.rules.decimals - 6);
          await chainTx(c, { to: rw.contract, data: "0x" + SEL.withdraw + w32(S.me) + u32(raw) });
          flash(`${usd(amt)} USDG sent back to your wallet.`);
        } else if (act.dataset.publish) {
          const w = await api(`/api/rewards/winners/${act.dataset.publish}`);
          const n = w.winners.length;
          if (!n) throw new Error("Nobody earned USDG that month.");
          if (w.scale < 1 && !confirm(`The pool holds less than the ${usd(w.earnedUsdg)} USDG earned. Publish ${usd(w.needUsdg)} USDG (${Math.round(w.scale * 100)}% of each amount)? Add to the pool first for the full amounts.`)) throw new Error("Not published.");
          const data = "0x" + SEL.publish + u32(w.month) + u32(96) + u32(96 + 32 * (1 + n))
            + u32(n) + w.winners.map(w32).join("") + u32(n) + w.amounts.map((a) => u32(BigInt(a))).join("");
          await chainTx(c, { to: rw.contract, data });
          flash(`${w.label}: ${n} wallets published, ${usd(w.needUsdg)} USDG. They can claim now.`);
        }
        await draw();
      } catch (err) {
        flash(err?.code === 4001 ? "Cancelled in your wallet." : (err.message ?? String(err)), true);
        act.disabled = false;
      }
      return;
    }
    const n = e.target.closest("[data-rename]");
    if (n) {
      const name = prompt("Name for this node", "");
      if (name === null) return;
      await api(`/api/nodes/${n.dataset.rename}/rename`, { body: { name } }).then(draw, (err) => flash(err.message, true));
    }
  });

  page.addEventListener("submit", async (e) => {
    const f = e.target.closest("[data-pform]");
    if (!f) return;
    e.preventDefault();
    const v = Object.fromEntries(new FormData(f));
    const btn = f.querySelector("button[type=submit]");
    btn.disabled = true;
    try {
      const old = (await api("/api/partners/all")).data.find((p) => p.slug === v.slug.trim().toLowerCase());
      const starts = old ? old.starts : Math.floor(Date.now() / 1000);
      const p = await api("/api/partners", { body: { ...v, boost: Number(v.boost || 0), starts, ends: starts + Number(v.days || 30) * 86400 } });
      navigator.clipboard?.writeText(p.link).catch(() => {});
      flash(`${p.name} saved. Link copied: ${p.link}`);
      await draw();
    } catch (err) { flash(err.message, true); btn.disabled = false; }
  });

  page.addEventListener("submit", (e) => { if (e.target.closest(".dv-make")) { e.preventDefault(); $("[data-devnew]", page)?.click(); } });
  const onKey = (e) => { newKey = e.detail; draw(); };
  window.addEventListener("oxva:newkey", onKey);

  await draw();
  const t1 = setInterval(() => tickWidgets(page), 1000);
  const t2 = setInterval(() => !document.hidden && !page.querySelector("form:focus-within") && draw(), 30_000);
  // the holding tier is read live: swap only its card, and say it once when a sale drops the wallet
  const t3 = setInterval(async () => {
    const old = $("#tier", page); if (document.hidden || !old) return;
    const nw = await api("/api/rewards").catch(() => null);
    if (!nw?.me?.tier || !old.isConnected) return;
    const was = old.dataset.state; rw = nw; old.outerHTML = tierCard(nw);
    const is = $("#tier", page)?.dataset.state;
    if (is !== was && is?.startsWith("sold") && !nw.me.tier.preview) flash("$OXVA left your wallet. Your tier dropped.", true);
  }, 20_000);
  return () => { clearInterval(t1); clearInterval(t2); clearInterval(t3); window.removeEventListener("oxva:newkey", onKey); stopSky(); stopBack(); document.body.classList.remove("in-app"); };
}

// ------------------------------------------------------------------ start
// no pinch or double-tap zoom: the page is laid out to fit every screen (iOS ignores user-scalable=no)
for (const ev of ["gesturestart", "gesturechange", "gestureend"]) document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
document.addEventListener("touchmove", (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
let lastTap = 0;
document.addEventListener("touchend", (e) => { const t = Date.now(); if (t - lastTap < 300 && !e.target.closest("a, button, summary, input, textarea")) e.preventDefault(); lastTap = t; }, { passive: false });
function marks(root = document) { root.querySelectorAll("[data-mark]:not([data-done])").forEach((m) => { markSvg(m); m.dataset.done = "1"; }); }
marks();
const navBar = document.querySelector(".nav");
const solidNav = () => navBar.classList.toggle("solid", scrollY > 30);
addEventListener("scroll", solidNav, { passive: true });
solidNav();
skies(document.querySelector(".foot"));
{ const p = new URLSearchParams(location.search).get("p"); if (p && /^[a-z0-9-]{2,24}$/i.test(p)) localStorage.setItem(PARTNER_KEY, p.toLowerCase()); }
(async () => {
  try { S.me = (await api("/auth/me")).wallet; } catch { S.me = null; }
  await joinStoredPartner();
  render();
})();
