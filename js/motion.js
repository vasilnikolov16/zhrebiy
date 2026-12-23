/* Движение: смесване на записани движения, IK за ръце и крака, жестове, поглед, ходене. Всичко в cm, модел гледа към +Z, лявото е +X. */
(function () {
'use strict';
const Z = window.Z, { clamp, lerp, sst } = Z, M = Z.Motion = {};
/* ---------- кватерниони и вектори върху масиви ---------- */
const q = M.q = {
  mul: (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]],
  inv: a => [-a[0], -a[1], -a[2], a[3]],
  ax: (x, y, z, r) => { const s = Math.sin(r / 2), l = Math.hypot(x, y, z) || 1; return [x / l * s, y / l * s, z / l * s, Math.cos(r / 2)]; },
  eul: (p, y, r) => q.mul(q.mul(q.ax(0, 1, 0, y), q.ax(1, 0, 0, p)), q.ax(0, 0, 1, r)),
  rot: (a, v) => { const x = a[0], y = a[1], z = a[2], w = a[3], cx = 2 * (y * v[2] - z * v[1]), cy = 2 * (z * v[0] - x * v[2]), cz = 2 * (x * v[1] - y * v[0]); return [v[0] + w * cx + y * cz - z * cy, v[1] + w * cy + z * cx - x * cz, v[2] + w * cz + x * cy - y * cx]; },
  norm: a => { const l = Math.hypot(a[0], a[1], a[2], a[3]) || 1; return [a[0] / l, a[1] / l, a[2] / l, a[3] / l]; },
  nlerp: (a, b, t) => { const d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1; return q.norm([a[0] + (b[0] * d - a[0]) * t, a[1] + (b[1] * d - a[1]) * t, a[2] + (b[2] * d - a[2]) * t, a[3] + (b[3] * d - a[3]) * t]); },
  fromTo: (u, v) => { const d = u[0] * v[0] + u[1] * v[1] + u[2] * v[2]; if (d < -.9999) { const a = Math.abs(u[0]) < .9 ? [1, 0, 0] : [0, 1, 0], c = V.nrm(V.cross(u, a)); return [c[0], c[1], c[2], 0]; } const c = V.cross(u, v); return q.norm([c[0], c[1], c[2], 1 + d]); },
  basis: (X, Y, Zz) => { const m = [X[0], Y[0], Zz[0], X[1], Y[1], Zz[1], X[2], Y[2], Zz[2]], t = m[0] + m[4] + m[8]; let r; if (t > 0) { const s = .5 / Math.sqrt(t + 1); r = [(m[7] - m[5]) * s, (m[2] - m[6]) * s, (m[3] - m[1]) * s, .25 / s]; } else if (m[0] > m[4] && m[0] > m[8]) { const s = 2 * Math.sqrt(1 + m[0] - m[4] - m[8]); r = [.25 * s, (m[1] + m[3]) / s, (m[2] + m[6]) / s, (m[7] - m[5]) / s]; } else if (m[4] > m[8]) { const s = 2 * Math.sqrt(1 + m[4] - m[0] - m[8]); r = [(m[1] + m[3]) / s, .25 * s, (m[5] + m[7]) / s, (m[2] - m[6]) / s]; } else { const s = 2 * Math.sqrt(1 + m[8] - m[0] - m[4]); r = [(m[2] + m[6]) / s, (m[5] + m[7]) / s, .25 * s, (m[3] - m[1]) / s]; } return q.norm(r); }
};
const V = M.V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k], mad: (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len: a => Math.hypot(a[0], a[1], a[2]), nrm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
};

/* ---------- данни за скелета ---------- */
let B, R0, P0, N, par, FING, HANDS, LEGS;
M.init = () => {
  const D = Z.People.D, S = D.skel; N = S.names.length; par = S.parents; B = M.B = {}; S.names.forEach((n, i) => B[n] = i); R0 = []; P0 = [];
  for (let i = 0; i < N; i++) { const m = S.bind.subarray(i * 16, i * 16 + 16); P0.push([m[12], m[13], m[14]]); R0.push(q.basis([m[0], m[1], m[2]], [m[4], m[5], m[6]], [m[8], m[9], m[10]])); }
  HANDS = ['Left', 'Right'].map((s, k) => { const sg = k ? -1 : 1, h = B[s + 'Hand'], inv = q.inv(R0[h]); return { sg, sh: B[s + 'Shoulder'], arm: B[s + 'Arm'], fore: B[s + 'ForeArm'], hand: h, fin: q.rot(inv, [sg, 0, 0]), palm: q.rot(inv, [0, -1, 0]) }; });
  LEGS = ['Left', 'Right'].map((s, k) => ({ sg: k ? -1 : 1, up: B[s + 'UpLeg'], kn: B[s + 'Leg'], ft: B[s + 'Foot'], toe: B[s + 'ToeBase'] }));
  FING = [[], []]; ['Left', 'Right'].forEach((s, k) => { const sg = k ? -1 : 1; ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'].forEach((f, fi) => { for (let j = 1; j <= 3; j++) { const b = B[s + 'Hand' + f + j], p = par[b], inv = q.inv(R0[b]); const r = Array.from(S.r.subarray(b * 4, b * 4 + 4)); FING[k].push({ b, f: fi, j, r, curl: q.rot(inv, fi ? [0, 0, -sg] : V.nrm([.25, .75 * sg, -.55 * sg])), spread: q.rot(inv, [0, 1, 0]) }); } }); });
  M.ready = true; M.clipInfo();
};
const POSES = { // сгъване по пръст [палец, показалец, среден, безименен, кутре] в градуси за трите стави
  relax: [[8, 10, 8], [18, 22, 12], [24, 28, 16], [28, 32, 18], [32, 34, 20]], open: [[-8, 0, 0], [2, 4, 2], [2, 4, 2], [3, 5, 3], [4, 6, 4]], flat: [[14, 8, 6], [1, 2, 1], [1, 2, 1], [1, 2, 1], [1, 2, 1]],
  fist: [[40, 40, 46], [90, 106, 74], [92, 108, 76], [94, 108, 76], [96, 106, 74]], point: [[30, 34, 38], [2, 4, 3], [82, 96, 60], [86, 98, 62], [88, 96, 60]], thumb: [[-22, -8, -6], [90, 106, 74], [92, 108, 76], [94, 108, 76], [96, 106, 74]],
  hold: [[26, 18, 16], [44, 46, 26], [46, 50, 28], [50, 52, 30], [54, 54, 32]], pinch: [[30, 22, 18], [52, 38, 20], [56, 48, 24], [62, 56, 30], [66, 58, 32]], victory: [[34, 36, 40], [2, 4, 2], [2, 4, 2], [86, 98, 62], [88, 96, 60]], shake: [[2, 10, 14], [16, 18, 10], [18, 22, 12], [20, 26, 14], [24, 30, 16]], claw: [[4, 20, 20], [16, 44, 40], [16, 46, 42], [18, 46, 42], [20, 44, 40]]
};
M.POSES = POSES;
/* ---------- записани движения ---------- */
function sample(c, t, loop, out, hip) {
  const C = Z.People.D.clips[c], F = C.frames, T = C.dur; t = loop ? ((t % T) + T) % T : clamp(t, 0, T); const f = t / T * (F - 1), i = Math.min(F - 2, Math.floor(f)), k = f - i, a = i * N * 4, b = a + N * 4, Q = C.q;
  for (let j = 0; j < N * 4; j += 4) { const x = Q[a + j], y = Q[a + j + 1], z = Q[a + j + 2], w = Q[a + j + 3], d = x * Q[b + j] + y * Q[b + j + 1] + z * Q[b + j + 2] + w * Q[b + j + 3] < 0 ? -1 : 1; out[j] = x + (Q[b + j] * d - x) * k; out[j + 1] = y + (Q[b + j + 1] * d - y) * k; out[j + 2] = z + (Q[b + j + 2] * d - z) * k; out[j + 3] = w + (Q[b + j + 3] * d - w) * k; }
  const s = P0[0][1] / C.hip, h = C.h; for (let j = 0; j < 3; j++) hip[j] = lerp(h[i * 3 + j], h[i * 3 + 3 + j], k) * s; 
}
M.stride = {};
M.clipInfo = () => { // дължина на крачката: колко се плъзга стъпилото стъпало назад за един цикъл
  const rig = new Z.People.Rig(); for (const c of ['a_walk', 'b_walk']) { const C = Z.People.D.clips[c]; let sum = 0, pz = null; for (let f = 0; f <= 60; f++) { sample(c, f / 60 * C.dur, true, rig.q, rig.hip); normQ(rig.q); rig.fk(0); const l = LEGS.map(L => [rig.gp[L.toe * 3 + 1], rig.gp[L.toe * 3 + 2]]); const st = l[0][0] < l[1][0] ? 0 : 1; if (pz && pz.st === st) sum += pz.z[st] - l[st][1]; pz = { st, z: [l[0][1], l[1][1]] }; } M.stride[c] = Math.max(60, sum); }
};
function normQ(a) { for (let i = 0; i < a.length; i += 4) { const l = Math.hypot(a[i], a[i + 1], a[i + 2], a[i + 3]) || 1; a[i] /= l; a[i + 1] /= l; a[i + 2] /= l; a[i + 3] /= l; } }

/* ---------- изчисляване на ключове ---------- */
const smooth = t => t * t * (3 - 2 * t);
function keyAt(keys, t) { if (!keys || !keys.length) return null; if (t <= keys[0][0]) return [keys[0][1], keys[0][1], 0]; for (let i = 0; i < keys.length - 1; i++) if (t < keys[i + 1][0]) { const k = (t - keys[i][0]) / (keys[i + 1][0] - keys[i][0]); return [keys[i][1], keys[i + 1][1], (keys[i + 1][2] || smooth)(k)]; } const l = keys[keys.length - 1][1]; return [l, l, 0]; }
const num = (a, b, t, n, d = 0) => lerp(a[n] === undefined ? d : a[n], b[n] === undefined ? d : b[n], t);
const vec = (a, b, t, n, d) => V.mix(a[n] || d, b[n] || d, t);
const ZERO = [0, 0, 0];

class Actor {
  constructor(person, o = {}) {
    this.p = person; this.rig = person.rig; this.r = Z.rng(person.look.seed || 1); const r = this.r;
    this.idle = o.idle || (r() < .5 ? 'a_idle' : 'b_idle'); this.it = r() * 9; this.is = r.range(.82, 1.12); this.walkClip = r() < .5 ? 'a_walk' : 'b_walk';
    this.pos = [0, 0, 0]; this.yaw = 0; this.y = 0; this.walkW = 0; this.phase = r(); this.clip = null; this.clipW = 0; this.clipT = 0;
    this.g = null; this.gq = []; this.posture = null; this.postW = 0; this.postTo = 0; this.hands = [null, null]; // външни цели (урна, пляскане, листче)
    this.look = null; this.lookW = 0; this.lookTo = 0; this.hy = 0; this.hp = 0; this.ey = 0; this.ep = 0; this.sac = [0, 0, 0]; this.blinkT = r.range(.5, 3); this.bl = 0; this.face = {}; this.fnow = new Float32Array(20); this.mood = {}; this.breath = r() * 6; this.energy = r.range(.8, 1.2); this.tw = null; this.lean = [0, 0, 0]; this.leanTo = [0, 0, 0]; this.fingers = [null, null]; this.onStep = null; this.lastSt = 0;
    this.tmpq = new Float32Array(N * 4); this.tmph = [0, 0, 0]; this.fq = [Array.from(POSES.relax.flat()), Array.from(POSES.relax.flat())];
  }
  /* помощни */
  bind(b, p) { const g = this.rig, i = b * 4, d = q.rot(q.inv(R0[b]), V.sub(p, P0[b])), r = q.rot([g.gq[i], g.gq[i + 1], g.gq[i + 2], g.gq[i + 3]], d); return [g.gp[b * 3] + r[0], g.gp[b * 3 + 1] + r[1], g.gp[b * 3 + 2] + r[2]]; }
  bindDir(b, d) { const g = this.rig, i = b * 4; return q.rot([g.gq[i], g.gq[i + 1], g.gq[i + 2], g.gq[i + 3]], q.rot(q.inv(R0[b]), d)); }
  gq4(b) { const g = this.rig.gq, i = b * 4; return [g[i], g[i + 1], g[i + 2], g[i + 3]]; }
  gp3(b) { const g = this.rig.gp, i = b * 3; return [g[i], g[i + 1], g[i + 2]]; }
  setG(b, Q) { const p = par[b], l = p < 0 ? Q : q.mul(q.inv(this.gq4(p)), Q), a = this.rig.q, i = b * 4; a[i] = l[0]; a[i + 1] = l[1]; a[i + 2] = l[2]; a[i + 3] = l[3]; }
  turn(b, Q) { this.setG(b, q.mul(Q, this.gq4(b))); }
  toModel(w) { const s = this.p.scale, c = Math.cos(-this.yaw), n = Math.sin(-this.yaw), x = w[0] - this.pos[0], z = w[2] - this.pos[2]; return [(x * c + z * n) / s, (w[1] - this.pos[1] - this.y) / s, (-x * n + z * c) / s]; }
  toWorld(m) { const s = this.p.scale, c = Math.cos(this.yaw), n = Math.sin(this.yaw); return [this.pos[0] + (m[0] * c + m[2] * n) * s, this.pos[1] + this.y + m[1] * s, this.pos[2] + (-m[0] * n + m[2] * c) * s]; }
  dirModel(d) { const c = Math.cos(-this.yaw), n = Math.sin(-this.yaw); return [d[0] * c + d[2] * n, d[1], -d[0] * n + d[2] * c]; }
  dirWorld(d) { const c = Math.cos(this.yaw), n = Math.sin(this.yaw); return [d[0] * c + d[2] * n, d[1], -d[0] * n + d[2] * c]; }
  /* китка, длан и посока на пръстите в света */
  handFrame(k) { const h = HANDS[k], w = this.gp3(h.hand), Q = this.gq4(h.hand); return { p: this.toWorld(w), fin: this.dirWorld(q.rot(Q, h.fin)), palm: this.dirWorld(q.rot(Q, h.palm)) }; }
  headWorld(dy = 0) { return this.toWorld(this.bind(B.Head, [0, 164 + dy, 6])); }
  gripWorld(k) { const h = HANDS[k], w = this.gp3(h.hand), Q = this.gq4(h.hand); return this.toWorld(V.mad(V.mad(w, q.rot(Q, h.fin), 9.2), q.rot(Q, h.palm), 3.4)); }
  /* жестове */
  play(name, o = {}) { const G = typeof name === 'string' ? M.G[name] : name; if (!G) { console.warn('няма жест', name); return Promise.resolve(); } if (this.g) this.g.done(); return new Promise(done => { this.g = { G, t: 0, w: 0, sp: (o.speed || 1), mir: o.mirror || false, loop: o.loop || 0, out: false, amp: o.amp === undefined ? 1 : o.amp, done, name: typeof name === 'string' ? name : 'custom' }; if (G.clip) { this.clip = G.clip; this.clipT = G.from || 0; } }); }
  stop() { if (this.g) this.g.out = true; }
  setPosture(n) { if (n === this.postName) return; this.postName = n; this.postNext = n ? M.POST[n] : null; if (!this.posture) { this.posture = this.postNext; } this.postTo = n ? 1 : 0; }
  lookAt(t, w = 1) { this.look = t; this.lookTo = t ? w : 0; }
  setFace(f, rate = 6) { this.face = f || {}; this.frate = rate; }
  hand(k, o) { this.hands[k] = o ? { w: 0, to: 1, rate: 6, ...o } : this.hands[k] ? Object.assign(this.hands[k], { to: 0 }) : null; return this.hands[k]; }

  update(dt, now) {
    const g = this.rig, P = this.p; this.now = now; this.it += dt * this.is; this.breath += dt * 1.55;
    /* основна поза */
    sample(this.idle, this.it, true, g.q, g.hip);
    if (this.walkW > .001) { sample(this.walkClip, this.phase * Z.People.D.clips[this.walkClip].dur, true, this.tmpq, this.tmph); blend(g.q, this.tmpq, this.walkW); for (let i = 0; i < 3; i++) g.hip[i] = lerp(g.hip[i], this.tmph[i], this.walkW); const st = Math.floor(this.phase * 2); if (st !== this.lastSt) { this.lastSt = st; if (this.onStep && this.walkW > .5) this.onStep(this); } }
    if (this.clip) { const G = this.g && this.g.G.clip === this.clip, tw = G && !this.g.out ? 1 : 0; this.clipW = Z.damp(this.clipW, tw, 7, dt); this.clipT += dt * (this.g ? this.g.sp : 1); if (this.clipW > .002) { sample(this.clip, this.clipT, true, this.tmpq, this.tmph); blend(g.q, this.tmpq, this.clipW); for (let i = 0; i < 3; i++) g.hip[i] = lerp(g.hip[i], this.tmph[i], this.clipW); } else if (!tw) this.clip = null; }
    normQ(g.q); g.fk(0);
    { let lo = 1e9; for (const L of LEGS) lo = Math.min(lo, g.gp[L.ft * 3 + 1] - P0[L.ft][1], g.gp[L.toe * 3 + 1] - P0[L.toe][1]); if (this.clipW < .5) { this.gf = this.gf === undefined ? lo : Z.damp(this.gf, lo, 18, dt); g.hip[1] -= this.gf * (1 - this.clipW * 2 > 0 ? 1 : 0); g.fk(0); } }
    /* жест */
    let c = null, gw = 0; const G = this.g; if (G) { G.t += dt * G.sp; const D = G.G.dur; if (G.loop && !G.out && G.t > (G.G.loop1 || D)) G.t -= (G.G.loop1 || D) - (G.G.loop0 || 0); if (!G.loop && G.t >= D) G.out = true; G.w = Z.damp(G.w, G.out ? 0 : 1, G.out ? 7 : (G.G.inRate || 11), dt); gw = G.w; if (G.out && G.w < .015) { this.g = null; G.done(); } c = G; }
    const feet = LEGS.map(L => ({ p: this.gp3(L.ft), Q: this.gq4(L.ft) })), base = HANDS.map(h => ({ p: this.gp3(h.hand), Q: this.gq4(h.hand), e: this.gp3(h.fore) }));
    /* тяло */
    let by = 0, bx = 0, bz = 0, hr = [0, 0, 0], sp = [0, 0, 0], nk = [0, 0, 0], su = [0, 0], jump = 0, fo = [ZERO, ZERO];
    if (c && c.G.body) { const [a, b, t] = keyAt(c.G.body, c.t), A = c.amp * gw, mi = c.mir ? -1 : 1; by = num(a, b, t, 'y') * A; bx = num(a, b, t, 'x') * A * mi; bz = num(a, b, t, 'z') * A; jump = num(a, b, t, 'j') * A; const m3 = v => [v[0] * A, v[1] * A * mi, v[2] * A * mi]; hr = m3(vec(a, b, t, 'hip', ZERO)); sp = m3(vec(a, b, t, 'sp', ZERO)); nk = m3(vec(a, b, t, 'nk', ZERO)); const s = vec(a, b, t, 'sh', ZERO); su = c.mir ? [s[1] * A, s[0] * A] : [s[0] * A, s[1] * A]; const f0 = vec(a, b, t, 'fL', ZERO), f1 = vec(a, b, t, 'fR', ZERO); fo = c.mir ? [[-f1[0] * A, f1[1] * A, f1[2] * A], [-f0[0] * A, f0[1] * A, f0[2] * A]] : [V.mul(f0, A), V.mul(f1, A)]; }
    this.jumpY = jump; for (let i = 0; i < 3; i++) this.lean[i] = Z.damp(this.lean[i], this.leanTo[i], 6, dt); const br = Math.sin(this.breath) * .55, dg = Math.PI / 180;
    g.hip[0] += bx; g.hip[1] += by; g.hip[2] += bz; if (hr[0] || hr[1] || hr[2]) this.turn(0, q.eul(hr[0] * dg, hr[1] * dg, hr[2] * dg)); g.fk(0);
    { const e = q.eul((sp[0] + this.lean[0] + br) * dg / 3, (sp[1] + this.lean[1]) * dg / 3, (sp[2] + this.lean[2]) * dg / 3); for (const b of [B.Spine, B.Spine1, B.Spine2]) { this.turn(b, q.mul(q.mul(this.bodyQ(), e), q.inv(this.bodyQ()))); g.fk(b); } }
    if (su[0] || su[1] || br) for (const k of [0, 1]) { const h = HANDS[k], a = (su[k] * 2.6 + br * .7) * dg * h.sg; this.turn(h.sh, q.mul(q.mul(this.bodyQ(), q.ax(0, 0, 1, a)), q.inv(this.bodyQ()))); }
    g.fk(B.Spine2);
    /* поглед */
    this.lookW = Z.damp(this.lookW, this.lookTo, 5, dt); let ty = 0, tp = 0, eyy = 0, epp = 0;
    if (this.look) { const t = typeof this.look === 'function' ? this.look() : this.look.headWorld ? this.look.headWorld() : this.look; if (t) { const m = this.toModel(t), h = this.bind(B.Head, [0, 165, 6]), d = V.sub(m, h), dl = this.cv = 3.15 / Math.max(38, V.len(d)), up = this.bodyYaw(); ty = Z.wrap(Math.atan2(d[0], d[2]) - up); tp = -Math.atan2(d[1], Math.hypot(d[0], d[2])); if (Math.abs(ty) > 2.5) { ty = Math.sign(this.hy || ty) * 1.2; } } }
    const wY = clamp(ty, -1.25, 1.25) * this.lookW, wP = clamp(tp, -.6, .6) * this.lookW; this.hy = Z.damp(this.hy, wY * .86, 5.5 * this.energy, dt); this.hp = Z.damp(this.hp, wP * .82, 5.5 * this.energy, dt);
    this.sac[2] -= dt; if (this.sac[2] < 0) { const r = this.r; this.sac = [r.range(-.055, .055), r.range(-.035, .035), r.range(.35, 1.9)]; if (!this.look || this.lookW < .3) { this.sac[0] *= 3.2; this.sac[1] *= 2; } }
    eyy = clamp(wY - this.hy + this.sac[0], -.52, .52); epp = clamp(wP - this.hp + this.sac[1], -.36, .36); this.ey = Z.damp(this.ey, eyy, 26, dt); this.ep = Z.damp(this.ep, epp, 26, dt);
    { const Y = this.hy + nk[1] * dg, X = this.hp + nk[0] * dg - (sp[0] + this.lean[0]) * dg * .45 * (c && c.G.keepHead ? 0 : 1), Rr = nk[2] * dg; const bq = this.bodyQ(); for (const [b, k] of [[B.Spine2, .12], [B.Neck, .36], [B.Head, .52]]) { this.turn(b, q.mul(q.mul(bq, q.eul(X * k, Y * k, Rr * k)), q.inv(bq))); g.fk(b); } }
    /* крака: стъпалата остават на място */
    if (by || bx || bz || hr[0] || hr[1] || hr[2] || fo[0] !== ZERO) for (const k of [0, 1]) { const L = LEGS[k], f = feet[k], o = fo[k]; this.ik(L.up, L.kn, L.ft, V.add(f.p, o), V.add(this.gp3(L.kn), this.bodyDir([L.sg * 4, 0, 40])), 1); this.setG(L.ft, o[1] > 2 ? q.mul(q.ax(1, 0, 0, Math.min(.7, o[1] * .02)), f.Q) : f.Q); g.fk(L.ft); }
    /* ръце */
    this.postW = Z.damp(this.postW, this.postTo && this.walkW < .4 && this.clipW < .2 && this.postNext === this.posture ? 1 : 0, this.posture && this.posture.rate || 4.5, dt); if (this.postNext !== this.posture && this.postW < .06) this.posture = this.postNext;
    for (const k of [0, 1]) {
      const h = HANDS[k]; let T = base[k], tp3 = this.gp3(h.hand), tq = this.gq4(h.hand), te = this.gp3(h.fore), any = 0, fp = null, fw = 0; T = null;
      const res = e => { const s = e.sp === 'h' ? B.Head : e.sp === 'p' ? 0 : B.Spine2, isM = e.sp === 'm', isW = e.sp === 'w'; let p = isW ? this.toModel(e.p) : isM ? e.p : this.bind(s, e.p), D = v => isW ? this.dirModel(v) : isM ? v : this.bindDir(s, v); const F = V.nrm(D(e.fin || [h.sg * .3, -.9, .2])), pl = D(e.palm || [-h.sg, 0, 0]), p2 = V.nrm(V.mad(pl, F, -V.dot(pl, F))), Q = q.mul(q.basis(F, p2, V.cross(F, p2)), q.inv(q.basis(h.fin, h.palm, V.cross(h.fin, h.palm)))); const pole = e.el ? (isW ? this.toModel(e.el) : isM ? e.el : this.bind(s === B.Head ? B.Spine2 : s, e.el)) : V.add(V.mix(this.gp3(h.arm), p, .5), this.bodyDir([h.sg * 22, -26, -14])); return { p, Q, el: pole, w: e.w === undefined ? 1 : e.w, f: e.f }; };
      const apply = (a, w, b, t) => { if (!a || w < .002) return; const r = res(a); if (b && b !== a && t > 0) { const o = res(b); r.p = V.mix(r.p, o.p, t); r.Q = q.nlerp(r.Q, o.Q, t); r.el = V.mix(r.el, o.el, t); r.w = lerp(r.w, o.w, t); if (t > .45) r.f = o.f; } const ww = w * r.w; tp3 = V.mix(tp3, r.p, ww); tq = q.nlerp(tq, r.Q, ww); te = V.mix(te, r.el, ww); any = Math.max(any, ww); if (r.f) { fp = r.f; fw = Math.max(fw, ww); } };
      if (this.posture && this.postW > .002) { const e = this.posture[k ? 'R' : 'L'] || (this.posture[k ? 'L' : 'R'] && mirror(this.posture[k ? 'L' : 'R'])); apply(e, smooth(clamp(this.postW, 0, 1))); }
      if (c) { const side = c.mir ? 1 - k : k, tr = c.G[side ? 'R' : 'L'] || (c.G.both ? mirKeys(c.G.both, side) : null); if (tr) { const [a, b, t] = keyAt(tr, c.t); apply(c.mir ? mirror(a) : a, gw * c.amp, c.mir ? mirror(b) : b, t); } }
      const X = this.hands[k]; if (X) { X.w = Z.damp(X.w, X.to, X.rate, dt); if (X.to === 0 && X.w < .01) this.hands[k] = null; else { const e = typeof X.fn === 'function' ? X.fn(this, X) : X; apply({ ...e, w: 1 }, smooth(clamp(X.w, 0, 1))); } }
      if (any > .002) { { const S = this.gp3(h.arm), d = V.sub(tp3, S), l = V.len(d), mn = 27; if (l < mn) { const o = this.bodyDir([h.sg * .55, 0, .84]), n = V.nrm(V.mad(d, o, (mn - l) * 1.3)); tp3 = V.mad(S, n, mn); } } this.ik(h.arm, h.fore, h.hand, tp3, te, 1); g.fk(h.arm); /* част от усукването отива в предмишницата */ const ax = V.nrm(V.sub(this.gp3(h.hand), this.gp3(h.fore))), cur = this.gq4(h.hand), d = q.mul(tq, q.inv(cur)); let tw = 2 * Math.atan2(d[0] * ax[0] + d[1] * ax[1] + d[2] * ax[2], d[3]); tw = Z.wrap(tw); this.turn(h.fore, q.ax(ax[0], ax[1], ax[2], clamp(tw, -2.2, 2.2) * .55)); g.fk(h.fore); this.setG(h.hand, tq); g.fk(h.hand); }
      /* пръсти */
      const fpz = this.fingers[k] || (fw > .35 && fp) || 'relax', tg = POSES[fpz]; for (const f of FING[k]) { const i = f.f * 3 + f.j - 1, a = this.fq[k][i] = Z.damp(this.fq[k][i], tg[f.f][f.j - 1], 14, dt); const Q = q.mul(f.r, q.ax(f.curl[0], f.curl[1], f.curl[2], a * dg)), o = f.b * 4; g.q[o] = Q[0]; g.q[o + 1] = Q[1]; g.q[o + 2] = Q[2]; g.q[o + 3] = Q[3]; }
    }
    g.fk(Math.min(B.LeftHand, B.RightHand)); g.bake();
    /* лице */
    this.faceUpdate(dt, c, gw);
    const rt = P.root; rt.position.set(this.pos[0], this.pos[1] + this.y + this.jumpY * P.scale, this.pos[2]); rt.rotation.y = this.yaw;
  }
  bodyQ() { return q.mul(this.gq4(0), q.inv(R0[0])); }
  bodyYaw() { const f = this.bindDir(B.Spine2, [0, 0, 1]); return Math.atan2(f[0], f[2]); }
  bodyDir(d) { const y = this.bodyYaw(), c = Math.cos(y), s = Math.sin(y); return [d[0] * c + d[2] * s, d[1], -d[0] * s + d[2] * c]; }
  ik(a, b, e, T, pole) {
    const S = this.gp3(a), E = this.gp3(b), H = this.gp3(e), l1 = V.len(V.sub(E, S)), l2 = V.len(V.sub(H, E)); let d = V.sub(T, S), L = V.len(d); const mx = (l1 + l2) * .9985; L = clamp(L, Math.abs(l1 - l2) + .5, mx); d = V.nrm(d); const A = Math.acos(clamp((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1)); let pv = V.sub(pole, S); pv = V.mad(pv, d, -V.dot(pv, d)); if (V.len(pv) < .01) pv = [0, -1, 0]; pv = V.nrm(pv);
    const E2 = V.add(S, V.add(V.mul(d, Math.cos(A) * l1), V.mul(pv, Math.sin(A) * l1))); this.turn(a, q.fromTo(V.nrm(V.sub(E, S)), V.nrm(V.sub(E2, S)))); this.rig.fk(a); const E3 = this.gp3(b), H3 = this.gp3(e), T3 = V.mad(S, d, L); this.turn(b, q.fromTo(V.nrm(V.sub(H3, E3)), V.nrm(V.sub(T3, E3)))); this.rig.fk(b);
  }
  faceUpdate(dt, c, gw) {
    const E = Z.People.EX, f = this.fnow, tg = new Float32Array(20), put = (o, w) => { for (const n in o) { const v = o[n] * w; if (n === 'smile') { tg[E.smileL] += v; tg[E.smileR] += v; } else if (n === 'browOut') { tg[E.browOutL] += v; tg[E.browOutR] += v; } else if (n === 'blink') { tg[E.blinkL] += v; tg[E.blinkR] += v; } else if (E[n] !== undefined) tg[E[n]] += v; } };
    let fw = 0; if (c && c.G.face) { const [a, b, t] = keyAt(c.G.face, c.t); fw = gw; put(a, gw * (1 - t)); put(b, gw * t); } put(this.face, 1 - fw); put(this.mood, .6 * (1 - fw));
    if (this.talk > 0) { this.talk -= dt; tg[E.jawOpen] += .16 + .15 * Math.sin(this.now * .019) * Math.sin(this.now * .011 + 1); tg[E.pucker] += .12 * Math.max(0, Math.sin(this.now * .0083)); }
    const r = (this.frate || 6) + fw * 7; for (let i = 0; i < 20; i++) { f[i] = Z.damp(f[i], clamp(tg[i], -.3, 1.25), r, dt); this.p.ex[i] = f[i]; }
    this.blinkT -= dt; if (this.blinkT < 0) { this.bl = 1; this.blinkT = this.r() < .16 ? .24 : this.r.range(1.6, 4.8); } if (this.bl > 0) this.bl = Math.max(0, this.bl - dt / .17); const b = this.bl > 0 ? Math.sin(Math.min(1, (1 - this.bl) * 1.15) * Math.PI) : 0;
    const dn = Math.max(0, this.ep) * .75; this.p.ex[E.blinkL] = Math.max(this.p.ex[E.blinkL], dn); this.p.ex[E.blinkR] = Math.max(this.p.ex[E.blinkR], dn); if (this.ep < 0) this.p.ex[E.wide] += -this.ep * .9; const cv = this.look ? (this.cv || .01) * this.lookW : .008; this.p.eye[0] = this.ey - cv; this.p.eye[2] = this.ey + cv; this.p.eye[1] = this.p.eye[3] = this.ep; this.p.sync(b);
  }
  /* ходене по път от точки [x,z]; връща обещание */
  walk(path, o = {}) {
    const pts = [[this.pos[0], this.pos[2]], ...path], seg = []; let L = 0; const cur = (o.curve === false || pts.length < 3) ? pts : catmull(pts); for (let i = 1; i < cur.length; i++) { const d = Math.hypot(cur[i][0] - cur[i - 1][0], cur[i][1] - cur[i - 1][1]); seg.push(d); L += d; }
    if (this.w) this.w.res(false); return new Promise(res => { this.w = { cur, seg, L, s: 0, v: 0, sp: (o.speed || 1.35), yaw: o.yaw, res, t: 0, back: o.back }; });
  }
  stepWalk(dt) {
    const w = this.w; if (!w) { this.walkW = Z.damp(this.walkW, 0, 9, dt); return; } w.t += dt; const left = w.L - w.s, vt = w.stop ? 0 : Math.min(w.sp, Math.sqrt(Math.max(0, 2 * 2.2 * left)) + .06); w.v = Z.damp(w.v, vt, 5, dt); let ds = Math.min(left, w.v * dt); w.s += ds;
    let s = w.s, i = 0; while (i < w.seg.length - 1 && s > w.seg[i]) { s -= w.seg[i]; i++; } const k = w.seg[i] ? s / w.seg[i] : 1, a = w.cur[i], b = w.cur[i + 1]; this.pos[0] = lerp(a[0], b[0], k); this.pos[2] = lerp(a[1], b[1], k); const ny = Math.atan2(b[0] - a[0], b[1] - a[1]) + (w.back ? Math.PI : 0);
    const near = left < .42 && w.yaw !== undefined; this.yaw += Z.wrap((near ? w.yaw : ny) - this.yaw) * (1 - Math.exp(-(near ? 7 : 8) * dt)); this.phase += (w.back ? -1 : 1) * ds / (M.stride[this.walkClip] * this.p.scale); this.walkW = Z.damp(this.walkW, clamp(w.v / .75, 0, 1) * (left > .05 ? 1 : 0), 9, dt);
    if (left < .012) { this.w = null; const r = w.res; if (w.yaw !== undefined) this.turnTo(w.yaw).then(() => r(true)); else r(true); }
  }
  turnTo(y, sp = 5.5) { return new Promise(res => { if (this.tr) this.tr.res(false); this.tr = { y, sp, res }; }); }
  stepTurn(dt) { const t = this.tr; if (!t) return; const d = Z.wrap(t.y - this.yaw); this.yaw += d * (1 - Math.exp(-t.sp * dt)); if (Math.abs(d) > .25) { this.walkW = Math.max(this.walkW, Math.min(.38, Math.abs(d) * .5)); this.phase += dt * .7; } if (Math.abs(d) < .02) { this.yaw = t.y; this.tr = null; t.res(true); } }
  tick(dt, now) { this.stepWalk(dt); if (!this.w) this.stepTurn(dt); this.update(dt, now); }
}
function blend(a, b, w) { for (let i = 0; i < a.length; i += 4) { const d = a[i] * b[i] + a[i + 1] * b[i + 1] + a[i + 2] * b[i + 2] + a[i + 3] * b[i + 3] < 0 ? -w : w, u = 1 - w; a[i] = a[i] * u + b[i] * d; a[i + 1] = a[i + 1] * u + b[i + 1] * d; a[i + 2] = a[i + 2] * u + b[i + 2] * d; a[i + 3] = a[i + 3] * u + b[i + 3] * d; } }
function catmull(p) { const o = [], P = i => p[clamp(i, 0, p.length - 1)]; for (let i = 0; i < p.length - 1; i++) for (let k = 0; k < 10; k++) { const t = k / 10, a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2), f = j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); o.push([f(0), f(1)]); } o.push(p[p.length - 1]); return o; }
const mx = v => v && [-v[0], v[1], v[2]]; const mirror = e => e && { ...e, p: mx(e.p), fin: mx(e.fin), palm: mx(e.palm), el: mx(e.el) }; const mirKeys = (k, side) => side ? k.map(a => [a[0], mirror(a[1]), a[2]]) : k;
M.Actor = Actor; M.mirror = mirror;
/* цел за ръката, при която захватът (между палеца и пръстите) пада точно в g – всичко в света */
M.grip = (A, g, fin, palm, f, x = {}) => { const s = A.p.scale, F = V.nrm(fin), pl = V.nrm(V.mad(palm, F, -V.dot(palm, F))), l = x.l === undefined ? 9.2 : x.l, d = x.d === undefined ? 3.4 : x.d; return { sp: 'w', p: V.mad(V.mad(g, F, -l * s), pl, -d * s), fin: F, palm: pl, f, el: x.el }; };
})();
