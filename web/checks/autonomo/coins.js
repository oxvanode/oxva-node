// The stage of /checks/autonomo: a ring of coins, each one a real burn. A bigger coin is a bigger burn.
// A coin chars from the top as nodes confirm it: 0, 1, 2, then black once three wallets agree.
const still = matchMedia("(prefers-reduced-motion: reduce)").matches, TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k;
const rnd = (h, k) => parseInt(h.slice(2 + k * 4, 6 + k * 4), 16) / 65535;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

const NOISE = `
float h3(vec3 p){p=fract(p*.3183099+vec3(.1,.17,.13));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n3(p);p=p*2.03+7.1;a*=.5;}return s/.9375;}`;
const COIN_V = `#version 300 es
in vec3 p;in vec3 n;uniform mat4 vp;uniform mat3 rot;uniform vec3 pos;uniform float r;out vec3 L;out vec3 N;out vec3 W;out vec3 LN;
void main(){L=p;LN=n;vec3 q=vec3(p.xy*r,p.z*mix(.8,1.,r));W=rot*q+pos;N=rot*n;gl_Position=vp*vec4(W,1.);}`;
const COIN_F = `#version 300 es
precision highp float;in vec3 L;in vec3 N;in vec3 W;in vec3 LN;out vec4 o;uniform vec3 eye;uniform mat3 rot;uniform float b,t,seed,lit;uniform sampler2D stamp;${NOISE}
vec3 studio(vec3 d){float u=d.y*.5+.5;vec3 c=mix(vec3(.44,.37,.29),vec3(.95,.92,.87),smoothstep(.2,.95,u));
 c+=vec3(1.5,1.42,1.3)*smoothstep(.55,.8,dot(d,normalize(vec3(-.55,.75,.45))));c+=vec3(.9,.85,.8)*smoothstep(.06,0.,abs(d.x-.45-.2*d.y))*smoothstep(-.2,.3,d.y);c*=mix(1.,.35,smoothstep(.12,0.,abs(d.y+.08)));return c;}
void main(){vec3 n=normalize(N);float cav=1.;
 if(abs(LN.z)>.9){vec2 uv=L.xy*vec2(sign(L.z),1.)*.5+.5;vec2 e=vec2(1./256.,0.);float h=texture(stamp,uv).r,hx=texture(stamp,uv+e).r-texture(stamp,uv-e).r,hy=texture(stamp,uv+e.yx).r-texture(stamp,uv-e.yx).r;
  vec3 g=vec3(-hx*sign(L.z),-hy,0.)*1.5;n=normalize(n+rot*g);cav=mix(.72,1.,h);}
 else if(length(L.xy)>.985){float a=atan(L.y,L.x)*95.;n=normalize(n+rot*vec3(-L.y,L.x,0.)*sin(a)*.45);}
 vec3 v=normalize(eye-W),rf=reflect(-v,n);float fr=pow(1.-max(dot(n,v),0.),5.);
 vec3 gold=mix(vec3(1.,.70,.20),vec3(1.),fr)*studio(rf)*cav;gold=gold*.86+vec3(1.,.66,.16)*.16;
 vec3 q=vec3(L.xy*2.3,L.z*2.)+seed*31.;float f=(1.-L.y)*.5+(fbm(q)-.5)*.62+(fbm(q*4.)-.5)*.12; // 0 at the top: burns first
 float d=b-f;                                   // >0 is already burned
 float ash=fbm(q*5.);vec3 char_=mix(vec3(.085,.074,.067),vec3(.30,.28,.26),smoothstep(.45,.8,ash))*mix(1.,cav*cav*1.25,step(.9,abs(LN.z)));char_*=.55+.75*max(dot(n,normalize(vec3(-.4,.8,.45))),0.);char_+=vec3(.16)*pow(max(dot(rf,normalize(vec3(-.4,.8,.45))),0.),14.)*(1.-ash);
 float hot=1.-smoothstep(1.02,1.3,b);
 float cr=smoothstep(.09,0.,abs(fbm(q*3.2+vec3(0.,t*.06,0.))-.5))*smoothstep(.34,.02,d)*hot;
 char_+=vec3(1.,.27,.05)*cr*(.75+.35*sin(t*3.+seed*50.+ash*9.));
 vec3 c=mix(gold,gold*vec3(.42,.24,.13),smoothstep(-.16,-.015,d));c=mix(c,char_,smoothstep(0.,.02,d));
 float e=exp(-abs(d-.005)*34.)*hot,fl=.85+.15*sin(t*7.+seed*40.+L.x*5.);
 c=mix(c,mix(vec3(1.,.24,.03),vec3(1.,.80,.38),smoothstep(.55,1.,e)),clamp(e*1.35*fl,0.,1.));
 c+=vec3(1.,.4,.12)*lit*(.10+.25*fr);c=c/(1.+max(c-.8,0.)*.55);o=vec4(pow(clamp(c,0.,1.),vec3(.92)),1.);}`;
const SPR_V = `#version 300 es
in vec2 q;uniform mat4 vp;uniform vec3 pos,ax,ay;out vec2 u;void main(){u=q;gl_Position=vp*vec4(pos+ax*q.x+ay*q.y,1.);}`;
const SHADE_F = `#version 300 es
precision highp float;in vec2 u;out vec4 o;uniform vec4 col;void main(){float a=col.a*exp(-dot(u,u)*3.4)*smoothstep(1.,.75,length(u));o=vec4(col.rgb*a,a);}`;
const FIRE_F = `#version 300 es
precision highp float;in vec2 u;out vec4 o;uniform float t,seed,k;${NOISE}
void main(){vec2 p=vec2(u.x,u.y*.5+.5);float y=p.y;p.x+=(n3(vec3(seed*9.,y*2.6-t*2.1,t*.5))-.5)*.75*y;
 float n=fbm(vec3(p.x*2.4,y*2.1-t*1.9,seed*40.+t*.35));float w=mix(.78,.06,pow(y,.75));
 float s=1.-abs(p.x)/w;s=s*.9+(n-.5)*1.75-y*.62+.10;float a=smoothstep(.02,.26,s)*smoothstep(0.,.16,y)*smoothstep(1.,.7,y);
 vec3 c=mix(vec3(.93,.20,.03),vec3(1.,.50,.08),smoothstep(.1,.5,s));c=mix(c,vec3(1.,.86,.46),smoothstep(.45,.95,s));a*=k;o=vec4(c*a,a);}`;
const DOT_V = `#version 300 es
in vec4 s;uniform mat4 vp;uniform float px;out float a;void main(){gl_Position=vp*vec4(s.xyz,1.);a=s.w;gl_PointSize=px*(.35+.65*a)/gl_Position.w;}`;
const DOT_F = `#version 300 es
precision highp float;in float a;out vec4 o;void main(){float d=length(gl_PointCoord-.5)*2.,m=smoothstep(1.,.35,d)*min(1.,a*2.5);vec3 c=mix(vec3(.75,.16,.03),vec3(1.,.55,.12),a);o=vec4(c*m,m);}`;

function coin() { // unit radius, bevelled edge
  const prof = [[0, .085], [.9, .085], [.955, .085], [.99, .06], [1, .035], [1, -.035], [.99, -.06], [.955, -.085], [.9, -.085], [0, -.085]], S = 72, v = [];
  const nr = (i) => { const a = prof[i], b = prof[i + 1], d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...d); return [-d[1] / l, d[0] / l]; };
  for (let i = 0; i < prof.length - 1; i++) { const a = prof[i], b = prof[i + 1], m = nr(i), flat = i < 2 || i > prof.length - 4, A = flat || i === 2 ? m : unit([m[0] + nr(i - 1)[0], m[1] + nr(i - 1)[1], 0]), B = flat || i === prof.length - 4 ? m : unit([m[0] + nr(i + 1)[0], m[1] + nr(i + 1)[1], 0]);
    for (let s = 0; s < S; s++) { const p = (q, N, k) => { const c = Math.cos(k / S * TAU), z = Math.sin(k / S * TAU); v.push(q[0] * c, q[0] * z, q[1], N[0] * c, N[0] * z, N[1]); }; p(a, A, s); p(b, B, s); p(b, B, s + 1); p(a, A, s); p(b, B, s + 1); p(a, A, s + 1); } }
  return new Float32Array(v);
}
function stampArt() { // Autonomo's mark, raised, inside a raised rim
  const c = document.createElement("canvas"); c.width = c.height = 512; const g = c.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, 512, 512); g.filter = "blur(2.5px)"; g.strokeStyle = g.fillStyle = "#fff"; g.lineWidth = 34; g.beginPath(); g.arc(256, 256, 232, 0, TAU); g.stroke(); g.lineWidth = 4; g.beginPath(); g.arc(256, 256, 198, 0, TAU); g.stroke();
  g.translate(256, 250); g.scale(4.9, 4.9); g.translate(-32, -31); g.fill(new Path2D("M32 9 49 41h-10L32 27.5 25 41H15Z")); g.beginPath(); g.roundRect(27.5, 33, 9, 8, 1.5); g.roundRect(11, 46, 42, 7, 1.5); g.fill(); return c;
}

export function createCoins(cv, { onPick } = {}) {
  const gl = cv.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true }); if (!gl) return null;
  const prog = (a, b) => { const p = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, a], [gl.FRAGMENT_SHADER, b]]) { const x = gl.createShader(k); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); } gl.linkProgram(p); const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
  const buf = (p, data, at, dyn) => { const v = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); const st = at.reduce((s, x) => s + x[1], 0) * 4; let o = 0; for (const [n, k] of at) { const l = gl.getAttribLocation(p, n); if (l >= 0) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, k, gl.FLOAT, false, st, o); } o += k * 4; } return { v, b }; };
  const C = prog(COIN_V, COIN_F), H = prog(SPR_V, SHADE_F), F = prog(SPR_V, FIRE_F), D = prog(DOT_V, DOT_F), mesh = coin(), N = mesh.length / 6;
  const quad = new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), cb = buf(C.p, mesh, [["p", 3], ["n", 3]]), hb = buf(H.p, quad, [["q", 2]]), fb = buf(F.p, quad, [["q", 2]]);
  const SP = still ? 0 : 170, spark = new Float32Array(SP * 4), live = Array.from({ length: SP }, () => ({ l: 0, T: 1, p: [0, -9, 0], v: [0, 0, 0] })), db = buf(D.p, spark, [["s", 4]], true);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, stampArt()); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);

  let W = 1, Hh = 1, dpr = 1, cam = null, A = [], sel = null, spin = .4, vel = 0, drag = null, seen = false, born = 0;
  const by = new Map();
  function resize() { dpr = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth; Hh = cv.clientHeight; cv.width = Math.max(1, Math.round(W * dpr)); cv.height = Math.max(1, Math.round(Hh * dpr)); }
  function camera(R) { // the ring sits right of the text on wide screens, under it on phones
    const phone = W < 900, fov = 26 * Math.PI / 180, el = (phone ? 40 : 27) * Math.PI / 180, asp = W / Hh, span = R + 1.25, need = phone ? W * .97 : Math.min(W * .6, Hh * 1.15);
    const dist = span / (Math.tan(fov / 2) * asp) * (W / need) + (phone ? 0 : .6), tgt = [0, .7, 0], eye = [0, tgt[1] + Math.sin(el) * dist, Math.cos(el) * dist];
    const f = unit(sub(tgt, eye)), s = unit(cross(f, [0, 1, 0])), u = cross(s, f), k = 1 / Math.tan(fov / 2), n = .5, z = 90, ox = phone ? 0 : 1 - need / W * 1.07, oy = phone ? -.17 : -.07;
    const V = [s[0], u[0], -f[0], 0, s[1], u[1], -f[1], 0, s[2], u[2], -f[2], 0, -dot(s, eye), -dot(u, eye), dot(f, eye), 1], P = [k / asp, 0, 0, 0, 0, k, 0, 0, -ox, -oy, (z + n) / (n - z), -1, 0, 0, 2 * z * n / (n - z), 0], m = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let x = 0; for (let i = 0; i < 4; i++) x += P[i * 4 + r] * V[c * 4 + i]; m[c * 4 + r] = x; }
    return { m, eye, s, u, f, k };
  }
  const proj = (p) => { const m = cam.m, w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return { x: ((m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w * .5 + .5) * W, y: (.5 - (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w * .5) * Hh, w }; };
  const want = (x) => x.status === "agreed" ? 1.45 : [.30, .52, .74, .8][Math.min(3, x.answered)];
  function place(c, i, n, R, t) {
    const a = i / n * TAU + spin, wave = still ? 0 : Math.sin(a * 2 - t * .7) * .16, lean = .42 + wave, yaw = .62, inn = still ? 1 : clamp((t - born - i * .022) / .9, 0, 1), up = 1 - Math.pow(1 - inn, 3);
    const rad = [Math.cos(a), 0, Math.sin(a)], tan = [-Math.sin(a), 0, Math.cos(a)];
    let z = unit([tan[0] * Math.cos(yaw) + rad[0] * Math.sin(yaw), 0, tan[2] * Math.cos(yaw) + rad[2] * Math.sin(yaw)]); const x0 = cross([0, 1, 0], z);
    let y = unit([z[0] * Math.sin(lean), Math.cos(lean), z[2] * Math.sin(lean)]), zz = cross(x0, y); // lean back, resting on the rim
    let pos = [rad[0] * R + y[0] * c.r, y[1] * c.r + .04, rad[2] * R + y[2] * c.r], k = c.pop;
    if (k > .001) { // the chosen coin rises and turns to face us
      const face = unit(sub(cam.eye, pos)), e = k * k * (3 - 2 * k), yy = unit([face[0] * -.25, 1, face[2] * -.25]); zz = unit([mix(zz[0], face[0], e), mix(zz[1], face[1] * .6, e), mix(zz[2], face[2], e)]); y = unit(sub([mix(y[0], yy[0], e), mix(y[1], yy[1], e), mix(y[2], yy[2], e)], [0, 0, 0])); const d = dot(y, zz); y = unit([y[0] - zz[0] * d, y[1] - zz[1] * d, y[2] - zz[2] * d]); pos = [pos[0], pos[1] + e * (1.15 + c.r * .35), pos[2]]; }
    pos[1] += (1 - up) * -2.6 * (1 - up) + (1 - up) * 3; const x = cross(y, zz);
    c.rot = [x[0], x[1], x[2], y[0], y[1], y[2], zz[0], zz[1], zz[2]]; c.pos = pos; c.top = [pos[0] + y[0] * c.r, pos[1] + y[1] * c.r, pos[2] + y[2] * c.r]; c.y = y; c.gone = inn === 0; c.foot = [rad[0] * R, 0, rad[2] * R]; c.shade = up * (1 - k * .55); c.far = Math.hypot(...sub(pos, cam.eye));
  }
  function frame(now) {
    const t = still ? 3 : now / 1000, dt = clamp(t - (frame.t ?? t), 0, .05); frame.t = t; if (!seen || document.hidden || !A.length) return;
    if (!drag) { spin += (still ? 0 : .055 * dt) + vel * dt; vel *= Math.pow(.05, dt); }
    const n = A.length, sum = A.reduce((s, c) => s + c.r, 0), R = clamp(sum * 1.02 / TAU * 1.12, 2.4, 9); cam = camera(R);
    for (const c of A) { c.pop += ((c.id === sel ? 1 : 0) - c.pop) * (still ? 1 : 1 - Math.pow(.004, dt)); c.b += (want(c) - c.b) * (still ? 1 : 1 - Math.pow(.45, dt)); }
    A.forEach((c, i) => place(c, i, n, R, t));
    gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    // the floor: shade under each coin, and firelight
    gl.disable(gl.DEPTH_TEST); gl.useProgram(H.p); gl.bindVertexArray(hb.v); gl.uniformMatrix4fv(H.u.vp, false, cam.m);
    for (const p of [0, 1]) for (const c of A) { if (c.gone) continue; const heat = clamp(1.35 - c.b, 0, 1), s = p ? 1.1 : 1; gl.uniform3f(H.u.pos, c.foot[0] + (c.pos[0] - c.foot[0]) * .6, 0, c.foot[2] + (c.pos[2] - c.foot[2]) * .6 + (p ? 0 : .12)); gl.uniform3f(H.u.ax, c.r * 1.25 * s, 0, 0); gl.uniform3f(H.u.ay, 0, 0, c.r * .95 * s); p ? gl.uniform4f(H.u.col, .98, .42, .10, .16 * heat * c.shade) : gl.uniform4f(H.u.col, .22, .13, .07, .34 * c.shade); gl.drawArrays(gl.TRIANGLES, 0, 6); }
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.useProgram(C.p); gl.bindVertexArray(cb.v); gl.uniformMatrix4fv(C.u.vp, false, cam.m); gl.uniform3fv(C.u.eye, cam.eye); gl.uniform1f(C.u.t, t);
    for (const c of A) { if (c.gone) continue; gl.uniformMatrix3fv(C.u.rot, false, c.rot); gl.uniform3fv(C.u.pos, c.pos); gl.uniform1f(C.u.r, c.r); gl.uniform1f(C.u.b, c.b + (still || c.b > 1 ? 0 : Math.sin(t * .6 + c.seed * 30) * .025)); gl.uniform1f(C.u.seed, c.seed); gl.uniform1f(C.u.lit, clamp(1.35 - c.b, 0, 1)); gl.drawArrays(gl.TRIANGLES, 0, N); }
    gl.depthMask(false); gl.useProgram(F.p); gl.bindVertexArray(fb.v); gl.uniformMatrix4fv(F.u.vp, false, cam.m); gl.uniform1f(F.u.t, t);
    for (const c of [...A].sort((a, b) => b.far - a.far)) { const k = clamp((1.2 - c.b) * 2.2, 0, 1); if (k < .01 || c.gone) continue; const h = c.r * (.62 + .18 * c.seed), w = c.r * .62, f = cam.f; gl.uniform3f(F.u.pos, c.top[0] - c.y[0] * c.r * .34 - f[0] * .12, c.top[1] - c.y[1] * c.r * .34 + h * .8, c.top[2] - c.y[2] * c.r * .34 - f[2] * .12); gl.uniform3f(F.u.ax, cam.s[0] * w, cam.s[1] * w, cam.s[2] * w); gl.uniform3f(F.u.ay, 0, h, 0); gl.uniform1f(F.u.seed, c.seed); gl.uniform1f(F.u.k, k * c.shade ** 0 * .94); gl.drawArrays(gl.TRIANGLES, 0, 6); }
    if (SP) { const hot = A.filter((c) => c.b < 1 && !c.gone);
      live.forEach((s, i) => { s.l -= dt / s.T; if (s.l <= 0) { if (hot.length && Math.random() < dt * 3) { const c = hot[Math.random() * hot.length | 0]; s.l = 1; s.T = 1.1 + Math.random() * 1.7; s.p = [c.top[0] + (Math.random() - .5) * c.r * .7, c.top[1], c.top[2] + (Math.random() - .5) * .3]; s.v = [(Math.random() - .5) * .25, .55 + Math.random() * .75, (Math.random() - .5) * .25]; } else s.p[1] = -9; }
        s.p[0] += (s.v[0] + Math.sin(t * 2.4 + i) * .16) * dt; s.p[1] += s.v[1] * dt; s.p[2] += s.v[2] * dt; spark.set([s.p[0], s.p[1], s.p[2], Math.max(0, s.l)], i * 4); });
      gl.useProgram(D.p); gl.bindVertexArray(db.v); gl.bindBuffer(gl.ARRAY_BUFFER, db.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, spark); gl.uniformMatrix4fv(D.u.vp, false, cam.m); gl.uniform1f(D.u.px, cv.height * cam.k * .032); gl.drawArrays(gl.POINTS, 0, SP); }
    gl.depthMask(true);
  }
  const hit = (e) => { if (!cam) return null; const b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; let best = null; for (const c of A) { const p = proj(c.pos), r = c.r * cam.k * Hh / 2 / p.w; if (Math.hypot(p.x - x, p.y - y) < r && (!best || c.far < best.far)) best = c; } return best; };
  cv.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY, at: e.clientX, time: e.timeStamp, moved: 0 }; });
  addEventListener("pointermove", (e) => { if (drag) { const dx = e.clientX - drag.at; spin -= dx * .0045; vel = clamp(-dx * .0045 / Math.max(.008, (e.timeStamp - drag.time) / 1000), -2.5, 2.5); drag.at = e.clientX; drag.time = e.timeStamp; drag.moved = Math.max(drag.moved, Math.hypot(e.clientX - drag.x, e.clientY - drag.y)); if (still) run(); } else if (e.target === cv && e.pointerType === "mouse") { const c = hit(e); cv.style.cursor = c ? "pointer" : "grab"; } });
  addEventListener("pointerup", (e) => { if (!drag) return; if (drag.moved < 6) { const c = hit(e); if (c) onPick?.(c.id); } drag = null; }); addEventListener("pointercancel", () => { drag = null; });
  const run = () => frame(performance.now()), loop = (n) => { frame(n); if (!still) requestAnimationFrame(loop); };
  new ResizeObserver(() => { resize(); if (still) run(); }).observe(cv); new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (still) run(); }).observe(cv);
  resize(); requestAnimationFrame(loop);
  return {
    set(list) { const first = !A.length; A = list.map((x) => { let c = by.get(x.hash); const r = .5 + .62 * clamp(Math.log10(Math.max(4, x.amount) / 4) / 2.75, 0, 1); if (!c) { c = { id: x.hash, pop: 0, b: 0, seed: rnd(x.hash, 0) }; by.set(x.hash, c); } c.r = r; c.status = x.nodes?.status; c.answered = x.nodes?.answered ?? 0; if (first) c.b = want(c); return c; }); if (first) born = performance.now() / 1000 + .1; if (still) run(); },
    pick(h) { sel = h; if (still) run(); },
  };
}
