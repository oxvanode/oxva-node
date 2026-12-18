// HEY Research Partner Card in the footer: Oxva's public build record, read live from HEY.
// https://heyresearch.xyz/developers/partners · no key, CORS open, named with x-hey-integration.
const TOKEN = "0x0eefdb0dfb3a0baac5303aaad2225b8f0153da6d";
const API = `https://heyresearch.xyz/api/v1/builder?chain=4663&token=${TOKEN}`;
const PAGE = "https://heyresearch.xyz/project/oxva-0eefdb";
const KEY = "oxva_hey_card";
const TTL = 10 * 60 * 1000;

const box = document.getElementById("foot-hey");

function ago(iso) {
  const s = (Date.now() - Date.parse(iso)) / 1000;
  if (!(s >= 0)) return "";
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  return `${Math.round(s / 86400)}d ago`;
}

function render(c) {
  const bits = [];
  if (c.verified_builder) bits.push("Verified Builder");
  if (c.status) bits.push(c.status[0].toUpperCase() + c.status.slice(1));
  const when = c.latest_meaningful_ship?.timestamp ? ago(c.latest_meaningful_ship.timestamp) : "";
  if (when) bits.push(`last ship ${when}`);
  const a = document.createElement("a");
  a.className = "hey-card";
  a.href = c.hey_project_url || PAGE;
  a.target = "_blank";
  a.rel = "noopener";
  a.title = "Oxva's build record on HEY Research, read live from the HEY Partner Card API";
  const k = document.createElement("span");
  k.className = "hey-k";
  k.textContent = "HEY Research";
  const v = document.createElement("span");
  v.textContent = bits.join(" · ") || "View record";
  a.append(k, v);
  box.replaceChildren(a);
}

async function load() {
  try {
    const hit = JSON.parse(sessionStorage.getItem(KEY) || "null");
    if (hit && Date.now() - hit.at < TTL) return render(hit.card);
  } catch {}
  try {
    const r = await fetch(API, { headers: { "x-hey-integration": "oxva" } });
    if (!r.ok) return;
    const card = await r.json();
    try { sessionStorage.setItem(KEY, JSON.stringify({ at: Date.now(), card })); } catch {}
    render(card);
  } catch {}
}

if (box) {
  const css = document.createElement("style");
  css.textContent = `.hey-card{display:inline-flex;align-items:center;gap:10px;font:11.5px var(--mono,ui-monospace,monospace);color:rgba(255,255,255,.78)}
.hey-card:hover{color:#fff}.hey-k{padding:3px 8px;border-radius:6px;background:rgba(255,255,255,.14);color:#fff}`;
  document.head.append(css);
  load();
}
