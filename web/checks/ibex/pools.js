// The stage of /checks/ibex: IBEX's liquidity pools as pools of water, seen from above.
// A pool's size is its number of adds in 24 hours. Every ball is one real add; a new one drops in when it lands on the chain.
const still = matchMedia("(prefers-reduced-motion: reduce)").matches, TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mk = (w, h = w) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
const num = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)) >>> 0) / 4294967296; };

// tileable web of light, as on the floor of a pool
const light = (() => { const N = 256, c = mk(N), g = c.getContext("2d"), im = g.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const px = (x / N) * TAU - 250, py = (y / N) * TAU - 250; let ix = px, iy = py, v = 1;
    for (let n = 0; n < 5; n++) { const t = 3.1 * (1 - 3.5 / (n + 1)), a = px + Math.cos(t - ix) + Math.sin(t + iy), b = py + Math.sin(t - iy) + Math.cos(t + ix); ix = a; iy = b; v += 1 / Math.hypot(px / (Math.sin(ix + t) / .005), py / (Math.cos(iy + t) / .005)); }
    v = 1.17 - Math.pow(v / 5, 1.4); const q = clamp(Math.pow(Math.abs(v), 8), 0, 1), i = (y * N + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = q * 255; }
  g.putImageData(im, 0, 0); return c; })();
function ball(a, b, d) { const c = mk(96), g = c.getContext("2d"), r = g.createRadialGradient(34, 28, 2, 48, 48, 46); r.addColorStop(0, a); r.addColorStop(.45, b); r.addColorStop(1, d); g.fillStyle = r; g.beginPath(); g.arc(48, 48, 46, 0, TAU); g.fill(); return c; }
const BALL = { wait: ball("#ffd9bd", "#ff7a3d", "#cf470f"), ok: ball("#ffffff", "#f2f7f9", "#b5cdd8"), no: ball("#f3a79a", "#c43a2a", "#78170e") };

export function createPools(cv, { onPick }) {
  const g = cv.getContext("2d"); let w = 1, h = 1, seen = true, data = [], pools = [], balls = new Map(), sel = null, hot = null, laid = "", base = null, born = 0;
  const K = () => Math.min(2, devicePixelRatio || 1), phone = () => w < 720;

  function layout() { const n = phone() ? 9 : w < 1100 ? 13 : 17, list = data.slice(0, n), key = `${w}x${h}:${list.map((p) => p.id).join()}`; if (key === laid || !list.length) return; laid = key;
    const top = phone() ? 250 : 84, box = cv.parentNode.querySelector(".pz-h").getBoundingClientRect(), own = cv.getBoundingClientRect(), titleW = box.right - own.left, titleH = phone() ? 0 : box.bottom - own.top + 14, m = phone() ? 10 : 22, bot = phone() ? 118 : m, area = (w - 2 * m) * (h - top - bot) - titleW * Math.max(0, titleH - top), raw = list.map((p) => Math.pow(p.adds + 3, .36));
    const min = phone() ? 40 : 46, max = phone() ? w * .29 : Math.min(h * .24, w * .155); let k = Math.sqrt((area * .62) / (Math.PI * raw.reduce((s, r) => s + r * r, 0)));
    const gap = phone() ? 15 : 24, solve = () => { const rnd = num("oxva"); const P = list.map((p, i) => ({ ...p, r: clamp(raw[i] * k, min, max), x: w * (phone() ? .5 : .56) + Math.cos(i * 2.4) * w * .035 * (i + 1) * (phone() ? .5 : 1) + rnd(), y: top + (h - top) * .55 + Math.sin(i * 2.4) * h * .03 * (i + 1) }));
      let worst = 0; for (let s = 0; s < 900; s++) { worst = 0; for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const a = P[i], b = P[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, o = a.r + b.r + gap - d; if (o > 0) { worst = Math.max(worst, o); const t = a.r / (a.r + b.r), ux = dx / d, uy = dy / d; a.x -= ux * o * (1 - t) * .6; a.y -= uy * o * (1 - t) * .6; b.x += ux * o * t * .6; b.y += uy * o * t * .6; } }
        for (const p of P) { const e = p.r + 12; if (titleH) { const qx = Math.min(p.x, titleW + m), qy = Math.min(p.y, titleH), dx = p.x - qx, dy = p.y - qy, d = Math.hypot(dx, dy); if (d < e) { if (d < 1) { if (titleW + m - p.x < titleH - p.y) p.x += 8; else p.y += 8; } else { p.x += dx / d * (e - d); p.y += dy / d * (e - d); } } }
          p.x = clamp(p.x, m + e, w - m - e); p.y = clamp(p.y, top + e, h - bot - e); } } return [P, worst]; };
    let P, o; for (let i = 0; i < 14; i++) { [P, o] = solve(); if (o < 3) break; k *= .955; } const old = new Map(pools.map((p) => [p.id, p])); pools = P; void old; paintBase(); }

  function paintBase() { const q = K(); base = mk(w * q, h * q); const b = base.getContext("2d"); b.scale(q, q);
    if (window.top === window) { // inside the /checks hub tab the pools sit on the hub's sky: no stone floor
      b.fillStyle = "#f1ede6"; b.fillRect(0, 0, w, h);
      b.strokeStyle = "rgba(120,100,70,.09)"; b.lineWidth = 1; const t = phone() ? 64 : 92; b.beginPath(); for (let x = (w % t) / 2; x < w; x += t) { b.moveTo(x, 0); b.lineTo(x, h); } for (let y = 0; y < h; y += t) { b.moveTo(0, y); b.lineTo(w, y); } b.stroke(); } // stone slabs
    for (const p of pools) { b.save(); b.shadowColor = window.top === window ? "rgba(84,64,36,.3)" : "rgba(8,40,84,.28)"; b.shadowBlur = 26 * q; b.shadowOffsetY = 12 * q; b.fillStyle = "#fffdf9"; b.beginPath(); b.arc(p.x, p.y, p.r + 11, 0, TAU); b.fill(); b.restore(); b.strokeStyle = "rgba(120,100,70,.16)"; b.lineWidth = 1; b.beginPath(); b.arc(p.x, p.y, p.r + 11, 0, TAU); b.stroke();
      const c = b.createRadialGradient(p.x - p.r * .3, p.y - p.r * .35, p.r * .1, p.x, p.y, p.r * 1.1); c.addColorStop(0, "#7fd3e6"); c.addColorStop(.55, "#3aa3cc"); c.addColorStop(1, "#1d74a8"); b.fillStyle = c; b.beginPath(); b.arc(p.x, p.y, p.r, 0, TAU); b.fill(); } }

  const place = (p, b, now) => { const t = still ? 0 : now / 1000, a = b.a + t * b.v, R = p.r * b.d; return [p.x + Math.cos(a) * R + Math.sin(t * .5 + b.a * 3) * 4, p.y + Math.sin(a) * R * .96 + Math.cos(t * .4 + b.a * 5) * 4]; };

  function paint(now) { if (!base) return; const t = now / 1000, q = K(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, g.canvas.width, g.canvas.height); g.drawImage(base, 0, 0); g.setTransform(q, 0, 0, q, 0, 0); const by = new Map(pools.map((p) => [p.id, p]));
    for (const p of pools) { g.save(); g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.clip(); const s = Math.max(120, p.r * 1.5), seed = p.x * 7 + p.y;
      for (let l = 0; l < 2; l++) { const z = s * (l ? 1.45 : 1), ox = ((t * (l ? -7 : 9) + seed) % z + z) % z, oy = ((t * (l ? 8 : 5) + seed * 2) % z + z) % z; g.globalAlpha = l ? .3 : .42; for (let x = p.x - p.r - z + ox; x < p.x + p.r; x += z) for (let y = p.y - p.r - z + oy; y < p.y + p.r; y += z) g.drawImage(light, x, y, z + .5, z + .5); }
      g.globalAlpha = 1; const d = g.createRadialGradient(p.x, p.y + p.r * .16, p.r * .74, p.x, p.y + p.r * .16, p.r * 1.16); d.addColorStop(0, "rgba(7,52,86,0)"); d.addColorStop(1, "rgba(7,52,86,.72)"); g.fillStyle = d; g.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2); // the wall's shade
      if (hot?.pool === p.id && !hot.ball) { g.fillStyle = "rgba(255,255,255,.1)"; g.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2); }
      for (const b of balls.values()) { if (b.x.pool !== p.id) continue; const e = (now - b.hit) / 1000; if (e < 0 || e > 4.2) continue; const [x, y] = b.at ?? place(p, b, b.hit); for (let k = 0; k < 4; k++) { const f = e - k * .28; if (f <= 0) continue; const R = f * (p.r * .34 + 26); g.globalAlpha = clamp(1 - f / 3, 0, 1) * .85; g.strokeStyle = "#fff"; g.lineWidth = clamp(3.4 - f, .6, 3.4); g.beginPath(); g.arc(x, y, R, 0, TAU); g.stroke(); } }
      g.globalAlpha = 1; g.restore(); }
    for (const b of balls.values()) { const p = by.get(b.x.pool); b.p = null; if (!p) continue; const e = now - b.hit, on = sel === b.x.id, st = b.x.nodes?.status, sp = st === "agreed" ? BALL.ok : st === "different" ? BALL.no : BALL.wait, r = (phone() ? 5.5 : 7) * (on ? 1.55 : hot?.ball === b.x.id ? 1.3 : 1);
      if (e < -650) continue; b.at ??= null; const [x, y] = place(p, b, Math.max(now, b.hit)); if (e < 0) { const k = 1 + e / 650, z = 1 - k * k, R = r * (1 + z * 2.6); g.globalAlpha = .28 * k; g.fillStyle = "#06344f"; g.beginPath(); g.arc(x + z * 26, y + z * 34, R * .9, 0, TAU); g.fill(); g.globalAlpha = clamp(k * 3, 0, 1); g.drawImage(sp, x - R, y - z * 150 - R, R * 2, R * 2); g.globalAlpha = 1; continue; }
      g.globalAlpha = .3; g.fillStyle = "#06344f"; g.beginPath(); g.arc(x + 3, y + 5, r, 0, TAU); g.fill(); g.globalAlpha = 1; g.drawImage(sp, x - r, y - r, r * 2, r * 2); if (on) { g.strokeStyle = "#fff"; g.lineWidth = 2; g.beginPath(); g.arc(x, y, r + 5 + (still ? 0 : Math.sin(t * 3) * 1.2), 0, TAU); g.stroke(); } b.p = [x, y]; }
    for (const p of pools) {
      const f = clamp(p.r * .165, 12, 34), two = p.r < 62; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#fff"; g.shadowColor = "rgba(6,48,80,.65)"; g.shadowBlur = 9 * q; g.font = `600 ${f}px "Instrument Sans"`; const ty = p.y - p.r * .1;
      if (two) { g.fillText(p.s0 + " /", p.x, ty - f * .95); g.fillText(p.s1, p.x, ty + f * .1); } else g.fillText(`${p.s0} / ${p.s1}`, p.x, ty - f * .1); g.font = `500 ${Math.max(11.5, f * .64)}px "Instrument Sans"`; g.fillText(`${p.adds.toLocaleString("en-US")} ${p.adds === 1 ? "add" : "adds"}`, p.x, ty + f * (two ? 1.2 : .95)); g.shadowBlur = 0; g.shadowColor = "transparent"; } }

  const size = () => { const b = cv.getBoundingClientRect(), q = K(); w = Math.max(1, b.width); h = Math.max(1, b.height); cv.width = w * q; cv.height = h * q; laid = ""; layout(); paint(performance.now()); };
  const loop = (now) => { requestAnimationFrame(loop); if (seen && !document.hidden) paint(now); };
  const find = (e) => { const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let best = null, d = e.pointerType === "mouse" ? 16 : 24; for (const b of balls.values()) if (b.p) { const k = Math.hypot(b.p[0] - x, b.p[1] - y); if (k < d) { d = k; best = { ball: b.x.id, pool: b.x.pool }; } } if (best) return best; const p = pools.find((p) => Math.hypot(p.x - x, p.y - y) < p.r); return p ? { pool: p.id } : null; };
  new ResizeObserver(size).observe(cv); new IntersectionObserver((es) => { seen = es.at(-1).isIntersecting; }).observe(cv); document.fonts?.ready.then(size);
  cv.addEventListener("pointermove", (e) => { hot = find(e); cv.style.cursor = hot ? "pointer" : ""; }); cv.addEventListener("pointerleave", () => { hot = null; });
  cv.addEventListener("click", (e) => { const f = find(e); if (f) onPick(f.ball ?? [...balls.values()].filter((b) => b.x.pool === f.pool).sort((a, b) => b.x.time - a.x.time)[0]?.x.id); });
  if (!still) requestAnimationFrame(loop);

  return {
    set(list, recent) { data = list; layout(); for (const p of pools) p.adds = list.find((x) => x.id === p.id)?.adds ?? p.adds; const now = performance.now(), first = !born; if (first) born = now; const keep = new Set(recent.map((x) => x.id)); for (const id of balls.keys()) if (!keep.has(id)) balls.delete(id);
      const fresh = recent.filter((x) => !balls.has(x.id)).reverse(); fresh.forEach((x, i) => { const r = num(x.id); r(); balls.set(x.id, { x, a: r() * TAU, d: .34 + r() * .5, v: (r() - .5) * .09, hit: still ? -1e9 : now + 650 + i * (first ? 55 : clamp(14000 / fresh.length, 300, 3500)), at: null }); }); for (const x of recent) balls.get(x.id).x = x; if (still) paint(now);
      return first ? [] : fresh.map((x) => [x, balls.get(x.id).hit - now]); },
    pick(id) { sel = id; if (still) paint(performance.now()); }, where(id) { const b = balls.get(id); return b?.p ? { x: b.p[0], y: b.p[1], w, h } : null; }, shown: (id) => pools.some((p) => p.id === id),
  };
}
