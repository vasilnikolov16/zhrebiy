/* Режисьорът: групата, капитаните, тегленето, напрежението, реакциите, камерите. */
(function () {
'use strict';
const Z = window.Z, M = Z.Motion, V = M.V, W = Z.World, R = Z.Render, PP = Z.People, SC = Z.Screens, { clamp, lerp, sst } = Z, E = Z.ease, F = M.FACES;
const D = Z.Show = { t: 0, scale: 1, paused: false, tempo: 1, auto: true, running: false, done: false, rush: false, mode: 'setup', cast: [], caps: [], teams: [[], []], run: 0, on: {}, picks: 0, capPlay: false };
let T, S, cam; const ri = (a, b) => a + (b - a) * Math.random(), pickOf = l => l[Math.floor(Math.random() * l.length)], shuf = l => { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
const au = (f, ...a) => { try { Z.Audio && Z.Audio[f] && Z.Audio[f](...a); } catch (e) { console.warn(e); } }, emit = (n, ...a) => D.on[n] && D.on[n](...a);
const COL = [W.COL.a, W.COL.b], sgn = s => s ? 1 : -1, xz = p => [p[0], p[2]];

/* ================= време ================= */
const timers = [];
D.sleep = s => new Promise(res => { timers.push({ t: D.t + Math.max(0, s), res, r: D.run }); });
const zz = s => D.sleep(s * D.tempo);                       // пауза според темпото
const _ = p => { const r = D.run; return new Promise(res => Promise.resolve(p).then(v => { if (r === D.run) res(v); })); };
const bg = f => { f().catch(e => console.error(e)); };
D.stop = () => { D.run++; timers.length = 0; D.running = false; D.scale = 1; D.paused = false; D.waiting = null; D.prop = null; D.heart = null; };

/* ================= групата ================= */
const ROWZ = [-2.62, -3.60, -4.44];
D.layout = n => {
  const rows = n <= 5 ? [n] : n <= 14 ? [Math.ceil(n / 2), Math.floor(n / 2)] : (() => { const a = Math.ceil(n / 3), b = Math.ceil((n - a) / 2); return [a, b, n - a - b]; })(), out = [];
  rows.forEach((m, r) => { const sp = Math.min(.92, m > 1 ? 6.1 / (m - 1) : 1), nb = r ? rows[r - 1] : rows[1], sh = nb && nb % 2 === m % 2 ? (r % 2 ? .25 : -.25) * sp : 0; for (let i = 0; i < m; i++) { const x = (i - (m - 1) / 2) * sp + sh; out.push([x, ROWZ[r] + (r ? 0 : x * x * .018), -x * .085, r]); } });
  return out;
};
const ground = (x, z) => Math.abs(x) < 3.86 - (z < -4.03 ? .25 : 0) && z > -4.95 ? (z < -4.03 ? .44 : z < -3.21 ? .22 : 0) : Math.hypot(x, z) > W.STAGE_R + .1 ? -.36 : 0;
let ids = 1; const usedNum = () => new Set([7, 10, ...D.cast.map(c => c.num)]);
const numFor = name => { const u = usedNum(), r = Z.rng(Z.hash('n' + name)); for (let i = 0; i < 60; i++) { const n = 2 + Math.floor(r() * (i < 40 ? 28 : 97)); if (!u.has(n)) return n; } return 99; };
const POST_CALM = ['hips', 'cross', 'back', 'wall', 'belt', 'chin', null, null], POST_TENSE = ['pray', 'nails', 'cross', 'wall', 'chin', 'hips'];

function spawnPerson(c, x, z) {
  c.p = new PP.Person(c.name, c.look, { num: c.num, team: 'a' }); S.add(c.p.root); const a = c.a = new M.Actor(c.p); a.pos = [x, 0, z]; a.yaw = -Math.sign(x || 1) * 1.4; c.at = 0; c.ft = ri(2, 9); a.tick(.016, 0); return c;
}
/* синхронизира групата с въведените имена */
D.sync = list => {
  const names = new Set(list.map(x => x.name)), gone = D.cast.filter(c => !names.has(c.name)), have = new Set(D.cast.map(c => c.name)), fresh = list.filter(x => !have.has(x.name));
  if (gone.length && gone.length === fresh.length && gone.length <= 2) gone.splice(0).forEach((c, i) => { const x = fresh[i]; c.name = x.name; if (c.p) { c.p.name = x.name; PP.drawDecal(c.p); c.pic = c.picT = null; } }); // преименуване, докато пише
  gone.forEach(leave); const byName = new Map(D.cast.map(c => [c.name, c]));
  list.forEach(x => { let c = byName.get(x.name); if (!c) { c = { id: ids++, name: x.name, look: x.look, num: 0, state: 'wait', team: null, seeded: !!x.seeded, at: 0, ft: 5 }; c.num = numFor(x.name); D.cast.push(c); byName.set(x.name, c); D.makeQ.push(c); } else { if (c.look !== x.look && x.look) { c.look = x.look; if (c.p) { c.p.setLook(c.look); c.pic = c.picT = null; } } if (c.seeded !== !!x.seeded) { c.seeded = !!x.seeded; const b = W.G.balls.find(b => b.id === c.id); if (b) { b.gold = c.seeded; b.m.material = c.seeded ? W.G.bg : W.G.bw; } } } });
  const o = new Map(list.map((x, i) => [x.name, i])); D.cast.sort((a, b) => o.get(a.name) - o.get(b.name)); arrange(); ballSizes();
};
D.makeQ = []; D.leaving = [];
function leave(c) { D.cast.splice(D.cast.indexOf(c), 1); const i = D.makeQ.indexOf(c); if (i >= 0) D.makeQ.splice(i, 1); W.takeBall(c.id); if (!c.p) return; D.leaving.push(c); c.state = 'leave'; const s = c.a.pos[0] < 0 ? -1 : 1; c.a.setPosture(null); c.a.lookAt(null); c.a.walk([[s * 4.4, c.a.pos[2] + .1], [s * 9.4, -2.6]], { speed: 2.6 }).then(() => drop(c)); }
function drop(c) { const i = D.leaving.indexOf(c); if (i >= 0) D.leaving.splice(i, 1); if (c.p) { c.p.dispose(); c.p = null; } }
D.waiters = () => D.cast.filter(c => c.state === 'wait');
function arrange(sp = 1.5, snap) { const w = D.waiters(), L = D.layout(w.length); w.forEach((c, i) => { const h = L[i]; if (c.home && Math.hypot(c.home[0] - h[0], c.home[1] - h[1]) < .02) { c.home = h; return; } c.home = h; if (!c.a) return; if (snap) { c.a.w = null; c.a.tr = null; c.a.pos = [h[0], ground(h[0], h[1]), h[1]]; c.a.yaw = h[2]; } else goHome(c, sp); }); }
function goHome(c, sp) { const h = c.home, p = c.a.pos, d = Math.hypot(p[0] - h[0], p[2] - h[1]); if (d < .05) { c.a.turnTo(h[2]); return Promise.resolve(); } c.a.setPosture(null); return c.a.walk(d > 2.5 && h[3] ? [[p[0] + (h[0] - p[0]) * .75, h[1] - (h[3] ? .02 : 0)], [h[0], h[1]]] : [[h[0], h[1]]], { speed: Math.max(sp, d > 3 ? 2.3 : 1), yaw: h[2] }).then(() => { c.ft = ri(.2, 3); if (c.state === 'wait') c.a.setPosture(pickOf(POST_CALM)); }); }
function ballSizes() { const n = D.cast.length, r = W.ballR(n); for (const b of W.G.balls) { b.r = r; b.m.scale.setScalar(r); } D.nBalls = n; }
D.fillUrn = instant => { W.clearBalls(); D.cast.forEach((c, i) => { c.ballT = instant ? 0 : D.t + i * .07; c.ball = false; }); };
function dropBalls() { for (const c of D.cast) if (!c.ball && c.state === 'wait' && D.t >= (c.ballT || 0)) { c.ball = true; W.spawn(c.id, c.seeded, D.cast.length); au('sfx', 'tick', .25); break; } }

/* капитаните */
D.CAPLOOK = [
  { v: 1, g: { A: .75, wide: .1, long: -.15, jaw: -.1, noseL: .35, noseW: -.1, cheek: -.15, brow: .1, eyeGap: -.1, mouthW: -.1, ears: .2, skullH: .1, neckW: -.2, bone: .2 }, skinA: .55, tone: .20, blush: .55, age: .28, hair: 'crew', hc: 'brown', beard: 'beardShort', bc: 'chestnut', browB: .35, browA: .55, eye: 'brown', fat: .05, muscle: .25, h: -.95, glasses: '', band: false, shoe: '#ffd21f', seed: 1010 },
  { v: 1, g: { A: .15, wide: -.15, long: .3, jaw: .55, chin: .3, cheek: -.45, bone: .5, noseL: .1, noseW: -.2, brow: .35, eyeGap: 0, mouthW: .25, ears: .1, skullH: 0, neckW: .55 }, skinA: .25, tone: .36, blush: .35, age: .30, hair: 'slick', hc: 'black', beard: 'stubble', bc: 'black', browB: .85, browA: .1, eye: 'hazel', fat: 0, muscle: 1.1, h: .95, glasses: '', band: false, shoe: '#ff5a1f', seed: 777 }
];
const CAPX = 1.08, CAPZ = .64;
D.setCaps = (names, looks) => {
  names.forEach((n, s) => { let c = D.caps[s]; if (!c) { c = D.caps[s] = { s, cap: true, name: n, look: looks[s], num: s ? 7 : 10, team: s, state: 'cap', at: 0, ft: ri(3, 8) }; c.p = new PP.Person(n, c.look, { num: c.num, team: s ? 'b' : 'a', lod: 0 }); c.p.kitT = 1; c.p.bu.uArm.value.set(...(s ? [.98, .78, .10, 1] : [1, .55, .05, 1])); S.add(c.p.root); c.a = new M.Actor(c.p); c.a.pos = [sgn(s) * CAPX, 0, CAPZ]; c.a.yaw = -sgn(s) * .38; c.a.setPosture(s ? 'hips' : 'back'); }
    if (c.name !== n) { c.name = n; c.p.name = n; PP.drawDecal(c.p); c.pic = c.picT = null; } if (c.look !== looks[s]) { c.look = looks[s]; c.p.setLook(c.look); c.pic = c.picT = null; } });
};
D.teamName = s => 'Отбор ' + D.caps[s].name;
D.pic = (c, kit) => { const k = kit ? 'picT' : 'pic'; if (!c[k] && c.p) c[k] = Z.Portraits.shoot(c.p, { size: R.Q.low ? 160 : 256, zoom: .70, kit: kit ? 1 : c.cap ? 1 : 0, cy: 163.8 }); return c[k]; };

/* ================= живот в групата ================= */
D.look = (t, w) => { D.focusAt = t; for (const c of D.cast) if (Math.random() < .93) c.at = ri(0, .45); };
D.mood = 'calm'; D.setMood = m => { D.mood = m; for (const c of D.waiters()) c.mt = ri(0, 1.1); };
const camPt = () => [cam.position.x, cam.position.y, cam.position.z];
function life(dt) {
  const all = D.cast; for (let i = 0; i < all.length; i++) {
    const c = all[i], a = c.a; if (!a || c.busy) continue; c.at -= dt; if (c.at < 0) { c.at = D.mood === 'calm' ? ri(1.4, 5) : ri(1.5, 4); const q = Math.random(), nb = all[i + (Math.random() < .5 ? 1 : -1)]; if (D.focusAt && q < (D.mood === 'calm' ? .55 : .90)) a.lookAt(D.focusAt); else if (nb && nb.a && q < .80) a.lookAt(nb.a, .85); else if (q < .93) a.lookAt(camPt); else a.lookAt(null); }
    if (c.mt !== undefined && c.mt >= 0) { c.mt -= dt; if (c.mt < 0) { if (D.mood === 'tense') { a.setFace(F[pickOf(['nervous', 'hope', 'focus', 'nervous', 'who', 'bored'])], 4); if (Math.random() < .6 && !a.w) a.setPosture(pickOf(POST_TENSE)); } else if (D.mood === 'happy') a.setFace(F[pickOf(['smile', 'grin', 'laugh', 'smile'])], 6); else a.setFace(F[pickOf(['calm', 'smile', 'calm', 'smirk', 'focus'])], 3); } }
    c.ft -= dt; if (c.ft < 0 && !a.w && !a.g) { c.ft = ri(4, 15) * (D.mood === 'tense' ? .8 : 1); const team = c.state === 'team', q = Math.random(); if (q < .45) a.setPosture(pickOf(D.mood === 'tense' && !team ? POST_TENSE : POST_CALM)); else { const g = team ? pickOf(['clap', 'stretch', 'nod', 'thumbs', 'wave', 'warm', 'brows']) : pickOf(M.FIDGET); if (g === 'whisper' || g === 'nudge') { const nb = all[i + 1]; if (nb && nb.a) { nb.at = 1.8; nb.a.lookAt(a, .9); nb.a.setFace(F.smile, 5); } } a.play(g, { mirror: Math.random() < .5 }); if (M.G[g].talk) a.talk = M.G[g].talk; } }
  }
}
/* звуци към жестовете */
function cues(c) { const g = c.a && c.a.g; if (!g || !g.G.snd) return; if (g.si === undefined) g.si = 0; const L = g.G.snd; while (g.si < L.length && g.t >= L[g.si][0]) { au('cue', L[g.si][1], c); g.si++; } }

/* ================= камера ================= */
const C = D.cam = { cur: { p: [0, 2, 11], l: [0, 1.5, -1], f: 32, d: [0, 1.4, -1], rg: 3, ap: 1.4, face: 0, roll: 0 }, shot: null, from: null, t: 0, mv: 0, sm: {}, shake: 0, offX: 0, offY: 0, offXTo: 0, offYTo: 0, visW: 1, visH: 1, visWTo: 1, visHTo: 1, n: 0 };
D.cut = (shot, mv = 0, ease = E.io3) => { C.from = mv ? { ...C.cur, d: ptD(C.cur) } : null; C.mv = mv; C.ease = ease; C.shot = shot; C.t = 0; C.sm = {}; C.n++; };
const ptD = s => typeof s.d === 'number' ? V.mad(s.p, V.nrm(V.sub(s.l, s.p)), s.d) : s.d;
const sm = (k, v, rate, dt) => C.sm[k] = C.sm[k] ? V.mix(C.sm[k], v, 1 - Math.exp(-rate * dt)) : v.slice();
function camera(dt) {
  if (!C.shot) return; C.t += dt; const s = { f: 30, rg: 1, ap: 1.4, face: 0, roll: 0, w: .5, sh: 1, ...C.shot(C.t, dt) }; s.d = ptD(s); if (C.from && C.t < C.mv) { const k = C.ease(C.t / C.mv), a = C.from; for (const n of ['p', 'l', 'd']) s[n] = V.mix(a[n], s[n], k); for (const n of ['f', 'rg', 'ap', 'face', 'roll', 'w', 'sh']) s[n] = lerp(a[n] === undefined ? s[n] : a[n], s[n], k); } C.cur = s;
  const t = D.t, h = .010 * s.sh * s.f / 30, p = [s.p[0] + (Math.sin(t * .71) + Math.sin(t * 1.63 + 1) * .5) * h * 2, s.p[1] + (Math.sin(t * .83 + 2) + Math.sin(t * 1.9) * .4) * h * 1.6, s.p[2]], l = [s.l[0] + (Math.sin(t * .9 + 3) + Math.sin(t * 2.3) * .3) * h, s.l[1] + Math.sin(t * 1.07) * h, s.l[2]]; if (C.shake > .0005) { const k = C.shake; p[0] += (Math.random() - .5) * k; p[1] += (Math.random() - .5) * k; l[0] += (Math.random() - .5) * k; l[1] += (Math.random() - .5) * k; C.shake *= Math.exp(-6 * dt); }
  cam.position.set(...p); cam.up.set(Math.sin(s.roll), Math.cos(s.roll), 0); cam.lookAt(...l); C.visW = Z.damp(C.visW, C.visWTo, 4, dt); C.visH = Z.damp(C.visH, C.visHTo, 4, dt); const as = cam.aspect * C.visW / C.visH; let f = s.f; if (as < 1.72) f = 2 * Math.atan(Math.tan(f * Math.PI / 360) * lerp(1, 1.72 / as, s.w)) * 180 / Math.PI; f = Math.min(f, 74); if (C.visH < .995) f = 2 * Math.atan(Math.tan(f * Math.PI / 360) / C.visH) * 180 / Math.PI; cam.fov = Math.min(f, 118); C.offX = Z.damp(C.offX, C.offXTo, 4, dt); C.offY = Z.damp(C.offY, C.offYTo, 4, dt); cam.updateProjectionMatrix(); { const m = cam.projectionMatrix.elements; m[8] += 2 * C.offX; m[9] -= 2 * C.offY; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); } /* изместване заради панела; не setViewOffset, защото той сменя пропорциите */ cam.updateMatrixWorld();
  const fw = V.nrm(V.sub(l, p)), q = R.dof; q.on = s.ap > 0; q.focus = Math.max(.3, V.dot(V.sub(s.d, p), fw)); q.range = s.rg; q.ap = s.ap; q.k = q.on ? 1 : 0; const fl = W.G.L.face; fl.position.set(p[0] - .25, p[1] + .45, p[2]); fl.target.position.set(...s.d); W.lightTo.face = s.face;
}
D.project = v => { const q = D._pv || (D._pv = new T.Vector3()); q.set(...v).project(cam); return [q.x * .5 + .5, .5 - q.y * .5, q.z]; };
const hd = (c, dy = 0) => c.a.headWorld(dy);
const SH = D.shots = {
  setup: () => t => { const a = Math.sin(t * .16) * .24, q = C.visHTo < .7; return { p: [Math.sin(a) * 8.4, 1.86 + Math.sin(t * .11) * .16, Math.cos(a) * 8.4 - .9], l: [0, q ? 1.02 : 1.36, -1.3], f: 33, d: [0, 1.4, -2.2], rg: 3.6, ap: 1.5, w: .42 }; },
  wide: (x = 0, z = 10.2) => t => ({ p: [x + Math.sin(t * .13) * .7, 2.0, z - t * .07], l: [x * .4, 1.66, -1], f: 33, d: [0, 1.4, -1], rg: 4.2, ap: 1.6, w: .62 }),
  crane: d => t => { const k = E.io(clamp(t / d, 0, 1)); return { p: [lerp(6.5, .4, k), lerp(8.6, 1.9, k), lerp(14.5, 8.6, k)], l: [0, lerp(3.4, 1.55, k), -1.4], f: lerp(44, 33, k), d: [0, 1.4, -1.6], rg: 3.8, ap: 1.4, w: .5, roll: lerp(.05, 0, k) }; },
  duo: () => t => ({ p: [-1.9 + t * .22, .95, 4.7 - t * .10], l: [0, 1.36, .4], f: 27, d: [0, 1.4, .6], rg: .7, ap: 1.7, w: .5, face: .7 }),
  cap: (s, o = {}) => (t, dt) => { const c = D.caps[s], h = sm('h', hd(c, -14), 5, dt), g = sgn(s); return { p: [h[0] - g * (o.x || 1.05), h[1] - .04 + (o.y || 0), h[2] + (o.z || 2.65) - t * .03], l: [h[0] - g * (o.lx === undefined ? .22 : o.lx), h[1] - .10, h[2]], f: o.f || 25, d: h, rg: .35, ap: 1.6, face: .8, w: .14 }; },
  bowl: s => (t, dt) => { const g = sgn(s), U = W.URN; return { p: [-g * (.95 - t * .05), 1.24, 2.35 - t * .05], l: [g * .05, U.y + .10, U.z], f: 23, d: [0, U.y, U.z + .1], rg: .32, ap: 1.7, w: .3, face: .5 }; },
  bowlTop: () => t => { const a = .5 + t * .30, U = W.URN; return { p: [Math.sin(a) * 1.15, 1.86, U.z + Math.cos(a) * 1.15], l: [0, U.y - .06, U.z], f: 30, d: [0, U.y, U.z], rg: .16, ap: 1.7, w: .3 }; },
  pov: s => t => { const g = sgn(s); return { p: [g * (1.62 - t * .05), 1.74, 3.5 - t * .12], l: [-g * .15, 1.30, -2.9], f: 31, d: [0, 1.5, -2.95], rg: .95, ap: 1.7, w: .55, face: .15 }; },
  group: (o = {}) => t => ({ p: [Math.sin(t * .2) * .5 + (o.x || 0), 1.72, 1.9 - t * .14], l: [(o.x || 0) * .5, 1.42, -3], f: 38, d: [0, 1.5, -2.95], rg: .9, ap: 1.6, w: .7, face: .5 }),
  wall: () => t => ({ p: [0, 1.15, 4.7 - t * .12], l: [0, 2.35, -4], f: 40, d: [0, 1.6, -3.2], rg: 2.7, ap: 1.5, w: .6, face: .25 }),
  face: (c, o = {}) => (t, dt) => { const h = sm('h', hd(c, -1.5), 7, dt), y = c.a.yaw * .6 + (o.side || .3), d = (o.d || 1.62) * (1 - Math.min(.10, t * .022)); return { p: [h[0] + Math.sin(y) * d, h[1] + .03 + (o.y || 0), h[2] + Math.cos(y) * d], l: [h[0], h[1] - .045, h[2]], f: o.f || 21, d: [h[0], h[1], h[2] + .06], rg: .13, ap: 1.7, face: 1, w: .02 }; },
  med: (c, o = {}) => (t, dt) => { const h = sm('h', hd(c, -4), 6, dt), k = E.out5(clamp(t / .5, 0, 1)), d = lerp(o.d0 || 2.1, o.d || 3.0, k) - t * .03, y = o.side || .18; return { p: [h[0] + Math.sin(y) * d, 1.50 + (o.y || 0), h[2] + Math.cos(y) * d], l: [h[0], 1.36, h[2]], f: 27, d: h, rg: .3, ap: 1.6, face: .9, w: .04 }; },
  full: (c, o = {}) => (t, dt) => { const h = sm('h', hd(c, -4), 5, dt), k = E.out5(clamp(t / .55, 0, 1)), d = lerp(3.2, o.d || 4.6, k) - t * .04, y = o.side || .20; return { p: [h[0] + Math.sin(y) * d, 1.12, h[2] + Math.cos(y) * d], l: [h[0], 1.05 + Math.max(0, h[1] - 1.72) * .5, h[2]], f: 28, d: h, rg: .45, ap: 1.5, face: .85, w: .06 }; },
  slip: s => (t, dt) => { const q = sm('q', D.slipAt || [0, 1.3, 1], 9, dt), d = .92 - t * .035; return { p: [q[0] + .05, q[1] + .10, q[2] + d], l: [q[0], q[1] + .085, q[2]], f: 27, d: q, rg: .05, ap: 1.35, face: .55, w: .45, sh: .5 }; },
  meet: s => (t, dt) => { const g = sgn(s); return { p: [g * (3.35 - t * .12), 1.46, 3.75 - t * .10], l: [g * 1.55, 1.22, -.1], f: 29, d: [g * 1.6, 1.4, .1], rg: .8, ap: 1.6, w: .22, face: .55 }; },
  team: s => (t, dt) => { const g = sgn(s); return { p: [g * (2.0 + t * .12), 1.58, 6.2 - t * .16], l: [g * 4.25, 1.22, .2], f: 32, d: [g * 4.3, 1.4, .3], rg: 1.5, ap: 1.6, w: .6, face: .5 }; },
  coin: () => (t, dt) => { const q = sm('q', D.coinAt || [0, 1.5, 1.1], 10, dt); return { p: [q[0] * .6 + .35, Math.max(.9, q[1] * .55 + .45), 3.0], l: [q[0], q[1] + .02, q[2]], f: 23, d: q, rg: .28, ap: 1.5, w: .35, face: .6 }; },
  duel: () => t => ({ p: [Math.sin(t * .35) * .5, 1.74, 2.25 - t * .09], l: [0, 1.50, -1.75], f: 25, d: [0, 1.6, -1.7], rg: .4, ap: 1.6, w: .5, face: .7 }),
  photo: () => t => ({ p: [0, 1.95, 11.6], l: [0, 1.62, -.4], f: 35.5, d: [0, 1.4, .3], rg: 5, ap: 1.3, w: .6 }),
  final: () => t => { const k = t / 9; return { p: [Math.sin(k * 2.4 - 1.2) * 7.5, 2.4 + Math.sin(k * 2) * .9, 9.4 + Math.cos(k * 2.4) * 1.2], l: [Math.sin(k * 2.4 - 1.2) * 2.2, 1.9, -.6], f: 42, d: [0, 1.4, 0], rg: 5, ap: 1.4, w: .5 }; },
  outro: () => t => ({ p: [Math.sin(t * .11) * 2.6, 2.1 + Math.sin(t * .07) * .3, 10.8], l: [0, 1.75, -.8], f: 38, d: [0, 1.4, 0], rg: 5, ap: 1.5, w: .6 })
};
/* бавно плъзгане покрай лицата на цял ред */
SH.dolly = (row, dir, dur) => t => { const L = D.waiters().filter(c => c.home && c.home[3] === row), xs = L.map(c => c.home[0]), a = Math.min(...xs) - .15, b = Math.max(...xs) + .15, k = E.io(clamp(t / dur, 0, 1)), x = dir > 0 ? lerp(a, b, k) : lerp(b, a, k), y = ground(0, ROWZ[row]), z = ROWZ[row]; D.dollyX = x; D.dollyRow = row; return { p: [x + dir * .32, 1.69 + y + (row ? .05 : 0), z + 1.9], l: [x - dir * .04, 1.60 + y, z], f: 25, d: [x, 1.6 + y, z], rg: .32, ap: 1.7, face: 1, w: .3 }; };

/* ================= светлини ================= */
const LI = D.LI = {
  show: { amb: 1, key: 1, fill: 1, rimL: 1, rimR: 1, hero: 0, wall: 1, roof: 1, stage: 1 }, tense: { amb: .44, key: .30, fill: .40, rimL: .95, rimR: .95, hero: 0, wall: .6, roof: .16, stage: .65 },
  spot: { amb: .30, key: .13, fill: .22, rimL: .75, rimR: .75, hero: 1, wall: .40, roof: .08, stage: .45 }, dark: { amb: .14, key: .03, fill: .08, rimL: .5, rimR: .5, hero: 0, wall: .15, roof: .03, stage: .15 },
  hit: [{ amb: .95, key: .95, fill: 1, rimL: 1.9, rimR: .5, hero: .30, wall: 1.1, roof: 1, stage: 1.25 }, { amb: .95, key: .95, fill: 1, rimL: .5, rimR: 1.9, hero: .30, wall: 1.1, roof: 1, stage: 1.25 }]
};
D.flash = v => { R.u.flash.value = Math.max(R.u.flash.value, v); };
const tint = s => { W.headCol = s === null || s === undefined ? null : h => h.i % 2 ? COL[s] : '#ffffff'; };

/* ================= екрани ================= */
let wallS = { m: 'title', o: {} }, wallT = 0; D.wall = (m, o = {}) => { wallS = { m, o: { ...o }, t0: D.t }; wallT = 0; };
D.boards = hot => { for (const s of [0, 1]) { const tm = D.teams[s], L = tm.map(c => ({ name: c.name, num: c.num, star: c.seeded, pic: D.pic(c, 1) })); if (D.capPlay) L.unshift({ name: D.caps[s].name + ' (К)', num: D.caps[s].num, pic: D.pic(D.caps[s], 1) }); D.bd = D.bd || []; D.bd[s] = { title: D.teamName(s), total: Math.max(D.slots ? D.slots[s] + (D.capPlay ? 1 : 0) : 7, L.length, 5), list: L, hot: hot === s ? L.length - 1 : -1, hotK: 0 }; SC.team(s, D.bd[s]); } if (hot !== undefined) D.hotT = D.t; };
/* първоначалната група е направо на местата си */
D.flush = () => { const c = D.makeQ.shift(); if (!c) return; const h = c.home || [0, -3, 0, 0]; spawnPerson(c, h[0], h[1]); c.a.yaw = h[2]; c.a.pos[1] = ground(h[0], h[1]); c.a.setPosture(pickOf(POST_CALM)); c.ballT = D.t + .1; };
function screens() { const fps = R.Q.low ? 6 : 20; if (D.t - wallT > 1 / fps || wallT > D.t) { wallT = D.t; const o = wallS.o, k = clamp(1 - (D.t - wallS.t0) * 3.2, 0, 1); SC.wall(wallS.m, D.t, { ...o, wipe: k * (o.fl === undefined ? .8 : o.fl) }); } if (D.hotT !== undefined) { const k = 1 - (D.t - D.hotT) / 1.1; for (const b of [0, 1]) if (D.bd[b].hot >= 0) { D.bd[b].hotK = Math.max(0, k) * (.6 + .4 * Math.sin(D.t * 26)); SC.team(b, D.bd[b]); } if (k <= 0) { D.bd.forEach(b => { b.hot = -1; }); D.hotT = undefined; } } }

/* ================= главна стъпка ================= */
D.actors = () => [...D.caps, ...D.cast, ...D.leaving].filter(c => c && c.a && c.p);
let fr = 0;
function step(dt) {
  D.t += dt; for (let i = timers.length - 1; i >= 0; i--) if (timers[i].t <= D.t) { const q = timers.splice(i, 1)[0]; if (q.r === D.run) q.res(); }
  if (D.makeQ.length) { const c = D.makeQ.shift(), s = c.home && c.home[0] < 0 ? -1 : 1; spawnPerson(c, s * ri(5.4, 6.6), ri(-2.2, -.6)); c.ballT = D.t + .1; if (c.home) goHome(c, 2.4); }
  dropBalls(); life(dt); heart(dt); fr++; const L = D.actors(), now = D.t * 1000, low = R.Q.low; for (let i = 0; i < L.length; i++) { const c = L[i], a = c.a; if (low && !c.cap && !c.busy && !a.w && !a.g && (i + fr) % 2) { c.skip = (c.skip || 0) + dt; continue; } const d = dt + (c.skip || 0); c.skip = 0; a.pos[1] = Z.damp(a.pos[1], ground(a.pos[0], a.pos[2]), 11, d); a.tick(d, now); cues(c); if (c.sw) sweep(c); }
  if (D.prop) D.prop(dt); W.update(dt, now);
}
D.update = dt => {
  if (D.paused) dt = 0; const k = D.scale * dt, n = Math.max(1, Math.ceil(k / .042)); if (k > 0) for (let i = 0; i < n; i++) { step(k / n); camera(k / n); } else camera(0); screens(); const f = R.u.flash; f.value *= Math.exp(-5.5 * Math.max(dt, .001)); if (f.value < .004) f.value = 0; const fd = R.u.fade; fd.value = Z.damp(fd.value, D.fadeTo === undefined ? 1 : D.fadeTo, 6, dt || .016); W.live.on = R.Q.refl && !!D.liveC; if (W.live.on) liveCam();
};
function liveCam() { const c = D.liveC; if (!c.a) return; const q = W.live.cam || (W.live.cam = new T.PerspectiveCamera(17, 960 / 387, .1, 60)), h = hd(c, -3), y = c.a.yaw; q.position.set(h[0] + Math.sin(y + .2) * 2.2, h[1], h[2] + Math.cos(y + .2) * 2.2); q.lookAt(h[0], h[1] - .02, h[2]); q.updateMatrixWorld(); }
function sweep(c) { const k = clamp((D.t - c.sw.t) / c.sw.d, 0, 1), u = c.p.bu; c.p.kitT = c.sw.back ? 1 - k : k; u.uKitP.value.w = Math.sin(Math.min(1, k * 1.02) * Math.PI) * 1.15; if (k >= 1) { u.uKitP.value.w = 0; c.sw = null; } }
D.kit = (c, s, d = 1.15) => { c.p.setKit(s ? 'b' : 'a', c.num); c.p.bu.uGlow.value.set(COL[s]).multiplyScalar(1.7); c.sw = { t: D.t, d }; au('sfx', 'zip', .8); };

/* ================= теглене: ръката, топчето, листчето ================= */
/* път на ръката през ключови точки в света; всяка точка може да е функция */
const val = v => typeof v === 'function' ? v() : v;
function track(A, k, keys, rate = 10) { const t0 = D.t; A.hand(k, { rate, fn: () => { const t = D.t - t0; let i = 0; while (i < keys.length - 2 && t > keys[i + 1].t) i++; const a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)], q = b.t > a.t ? E.io(clamp((t - a.t) / (b.t - a.t), 0, 1)) : 1, m = n => V.mix(val(a[n]), val(b[n]), q); return M.grip(A, m('g'), m('fin'), m('palm'), q > .5 ? b.f : a.f, { l: lerp(a.l || 9.2, b.l || 9.2, q), d: lerp(a.d === undefined ? 3.4 : a.d, b.d === undefined ? 3.4 : b.d, q), el: a.el && b.el ? m('el') : undefined }); } }); }
function slipTex(c) { const q = W.G.slipC, x = q.getContext('2d'), w = q.width, h = q.height; x.fillStyle = '#f6f2e8'; x.fillRect(0, 0, w, h); const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(0,0,0,.05)'); g.addColorStop(.5, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(0,0,0,.07)'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.strokeStyle = c.seeded ? '#c9901f' : '#1b2c5c'; x.lineWidth = 7; x.strokeRect(16, 16, w - 32, h - 32); x.lineWidth = 2; x.strokeRect(27, 27, w - 54, h - 54); const nm = c.name.toUpperCase(); let f = 168; x.font = `700 ${f}px Oswald, sans-serif`; const m = x.measureText(nm).width; if (m > w - 130) f *= (w - 130) / m; x.font = `700 ${f}px Oswald, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#121a33'; x.fillText(nm, w / 2, h / 2 + f * .05); if (c.seeded) { x.fillStyle = '#c9901f'; x.font = '700 44px Oswald, sans-serif'; x.fillText('★', 62, h / 2); x.fillText('★', w - 62, h / 2); } W.G.slipT.needsUpdate = true; }

/* капитан s вади топчето на c; връща управление за отварянето */
async function takeBall(s, c) {
  const cap = D.caps[s], A = cap.a, k = s ? 1 : 0, g = sgn(s), U = W.URN, q = D.tempo < .7 ? .52 : Math.min(1, .58 + D.tempo * .25), gu = { held: null };
  A.setPosture(null); A.stop(); A.setFace(F.focus, 4); A.lookAt([U.x, U.y - .05, U.z]); A.walk([[g * .50, U.z + .13]], { speed: 1.25, yaw: -g * 1.02 }); await D.sleep(.42 * q);
  A.leanTo = [17, k ? 13 : -13, k ? 9 : -9]; const top = () => { let y = 0; for (const b of W.G.balls) y = Math.max(y, b.p[1]); return y || U.y - .15; }, dn = [-g * .22, -.97, 0], pl = [g * .9, -.2, .15], el = [g * .46, 1.86, U.z - .05];
  const y1 = Math.max(top() - .012, U.y - .16), w1 = 1.45 * q, stir = () => { const t = D.t * 5.2; return [Math.cos(t) * .060 - g * .01, y1 + Math.sin(t * .7) * .012, U.z + Math.sin(t) * .055]; };
  track(A, k, [{ t: 0, g: [g * .30, U.my + .06, U.z + .06], fin: [-g * .7, -.5, .1], palm: [0, -1, 0], f: 'relax', el }, { t: .38 * q, g: [g * .03, U.my + .10, U.z], fin: dn, palm: pl, f: 'claw', el }, { t: .85 * q, g: stir, fin: dn, palm: pl, f: 'claw', el }, { t: .85 * q + w1, g: stir, fin: dn, palm: pl, f: 'claw', el }, { t: 9, g: stir, fin: dn, palm: pl, f: 'claw', el }], 11);
  const r0 = D.run; D.prop = () => { W.handAt = r0 === D.run && !gu.held ? A.gripWorld(k) : null; if (gu.held) hold(gu); }; await D.sleep(.75 * q); W.mixTo = .12; au('sfx', 'rummage', .8); await D.sleep(w1);
  // най-близкото топче от същия вид „става“ топчето на избрания
  const h = A.gripWorld(k), own = W.G.balls.find(b => b.id === c.id), near = W.G.balls.filter(b => b.gold === c.seeded).sort((a, b) => dist(a, h) - dist(b, h))[0]; if (near && own && near !== own) { const t = near.id; near.id = own.id; own.id = t; }
  const b = W.takeBall(c.id); W.handAt = null; W.mixTo = 0; A.fingers[k] = 'hold'; if (b) { S.add(b.m); gu.held = { m: b.m, r: b.r, gold: b.gold, from: [b.m.position.x, b.m.position.y, b.m.position.z], t: D.t, k, A }; } au('sfx', 'grab', .8);
  const ch = () => A.toWorld([k ? -44 : 44, 104, 6]); track(A, k, [{ t: 0, g: h, fin: dn, palm: pl, f: 'hold', el }, { t: .50 * q, g: [g * .05, U.my + .17, U.z + .02], fin: dn, palm: pl, f: 'hold', el }, { t: 1.05 * q, g: () => A.toWorld([k ? -9 : 9, 139, 37]), fin: () => A.dirWorld([k ? .25 : -.25, .72, .62]), palm: () => A.dirWorld([k ? .75 : -.75, .1, -.65]), f: 'hold', el: ch }, { t: 9, g: () => A.toWorld([k ? -9 : 9, 139, 37]), fin: () => A.dirWorld([k ? .25 : -.25, .72, .62]), palm: () => A.dirWorld([k ? .75 : -.75, .1, -.65]), f: 'hold', el: ch }], 12);
  A.leanTo = [0, 0, 0]; await D.sleep(.45 * q); A.turnTo(-g * .30, 4.5); A.lookAt(() => gu.held ? gu.held.at || h : h); A.setFace(F.smirk, 4); await D.sleep(.62 * q); gu.s = s; gu.c = c; gu.k = k; gu.A = A; return gu;
}
const dist = (b, h) => Math.hypot(b.p[0] + W.URN.x - h[0], b.p[1] - h[1], b.p[2] + W.URN.z - h[2]);
function hold(gu) { const H = gu.held, A = H.A, f = A.handFrame(H.k), s = A.p.scale, q = V.mad(V.mad(f.p, f.fin, 8.6 * s), f.palm, Math.max(3.0 * s, H.r + .012)), k = sst(0, .2, D.t - H.t); H.at = V.mix(H.from, q, k); if (gu.open) { gu.open(); return; } H.m.position.set(...H.at); H.m.rotation.y += .002; }

/* двете ръце, завъртане, отваряне, листче */
async function openBall(gu, o = {}) {
  const { A, k, c, held: H } = gu, j = 1 - k, sg = k ? -1 : 1, G = W.G, m = H.gold ? G.bg : G.bw, ctr = [0, 131, 34], sp = { v: 0 }, tw = { v: 0 }; slipTex(c);
  const P = (dx, dy, dz) => () => A.toWorld([ctr[0] + dx() * sg, ctr[1] + dy(), ctr[2] + (dz ? dz() : 0)]), dw = d => () => A.dirWorld([d[0] * sg, d[1], d[2]]);
  A.fingers[k] = null; track(A, k, [{ t: 0, g: H.at, fin: dw([-.25, .72, .62]), palm: dw([-.75, .1, -.65]), f: 'hold' }, { t: .4, g: P(() => 2.2 + sp.v * 8, () => -1.2 - sp.v * 3), fin: dw([-.42, .28, .86]), palm: dw([-.62, .62, -.45]), f: 'hold' }, { t: 9, g: P(() => 2.2 + sp.v * 8, () => -1.2 - sp.v * 3), fin: dw([-.42, .28, .86]), palm: dw([-.62, .62, -.45]), f: 'hold' }], 12);
  track(A, j, [{ t: 0, g: P(() => -20, () => -14), fin: dw([.3, 0, .95]), palm: dw([.8, -.5, 0]), f: 'relax' }, { t: .45, g: P(() => -1.6 - sp.v * 9, () => 2.2 + sp.v * 5), fin: dw([.45, .10, .88]), palm: dw([.55, -.72, -.38]), f: 'hold' }, { t: 9, g: P(() => -1.6 - sp.v * 9, () => 2.2 + sp.v * 5), fin: dw([.45, .10, .88]), palm: dw([.55, -.72, -.38]), f: 'hold' }], 11);
  gu.open = () => { const a = A.toWorld([(1.2 + sp.v * 9.5) * sg, ctr[1] - sp.v * 3.0, ctr[2]]), b = A.toWorld([(1.2 - sp.v * 13.5) * sg, ctr[1] + sp.v * 5.4, ctr[2]]); H.at = a; if (sp.v < .02) { H.m.position.set(...a); H.m.rotation.y = tw.v; G.half[0].visible = G.half[1].visible = false; H.m.visible = true; return; } H.m.visible = false; const hf = G.half; hf[0].visible = hf[1].visible = !gu.gone; hf[0].material = hf[1].material = m; for (const h of hf) h.scale.setScalar(H.r); hf[0].position.set(...b); hf[1].position.set(...a); hf[0].rotation.set(.15, tw.v, sp.v * .75 * sg); hf[1].rotation.set(.1, 0, -sp.v * .3 * sg); };
  const f = D.tempo < .7 ? .6 : 1; await D.sleep(.5 * f); au('sfx', 'twist', .7); await ease(.42 * f, v => { tw.v = v * 1.9; }); au('sfx', 'pop', .9); await ease(.32 * f, v => { sp.v = v; }, E.out3); gu.sp = sp;
}
const ease = (d, f, e = E.io) => new Promise(res => { const t0 = D.t, r = D.run, tk = () => { if (r !== D.run) return; const k = clamp((D.t - t0) / d, 0, 1); f(e(k)); if (k >= 1) res(); else D.sleep(0).then(tk); }; tk(); });
/* листчето в двете ръце, срещу камерата */
function showSlip(gu) {
  const { A, k } = gu, G = W.G, o = G.slip, u = G.slipU, w = .285, h = .080; gu.gone = true; G.half.forEach(q => { q.visible = false; }); if (gu.held) gu.held.m.visible = false; o.visible = true; o.scale.set(w, h, 1); u.un.value = 0; u.cu.value = .6; const at = () => A.toWorld([0, 134, 35.5]); const e = i => { const s = i ? -1 : 1, x = () => (u.un.value * w * .5 + .016) * 100; return [{ t: 0, g: () => A.toWorld([s * (x() - .4), 133.4, 35.2]), fin: () => A.dirWorld([-s * .62, .50, .60]), palm: () => A.dirWorld([-s * .55, -.10, -.80]), f: 'pinch', l: 11.6, d: 3.0 }, { t: 9, g: () => A.toWorld([s * (x() - .4), 133.4, 35.2]), fin: () => A.dirWorld([-s * .62, .50, .60]), palm: () => A.dirWorld([-s * .55, -.10, -.80]), f: 'pinch', l: 11.6, d: 3.0 }]; }; A.fingers[0] = A.fingers[1] = null; track(A, 0, e(0), 30); track(A, 1, e(1), 30); for (const i of [0, 1]) if (A.hands[i]) A.hands[i].w = 1;
  gu.open = () => { const p = at(); D.slipAt = p; o.position.set(...p); o.rotation.set(-.14, A.yaw, Math.sin(D.t * 1.7) * .012); }; gu.open(); return u;
}
function endBall(gu, r) { D.prop = null; W.handAt = null; W.G.half.forEach(q => { q.visible = false; }); W.G.slip.visible = false; if (gu && gu.held) S.remove(gu.held.m); if (gu && gu.A) { gu.A.hand(0, null); gu.A.hand(1, null); gu.A.fingers = [null, null]; gu.A.leanTo = [0, 0, 0]; } }

/* ================= напрежението: четири различни сценария ================= */
const beatOn = () => { D.heart = { t: D.t, bpm: 74 }; au('tense', 1); }, beatOff = () => { D.heart = null; au('tense', 0); };
function heart(dt) { W.beat = Math.max(0, (W.beat || 0) - dt * 3.2); const h = D.heart; if (!h) return; h.bpm = Math.min(128, h.bpm + dt * 7); if (D.t >= h.t) { h.t = D.t + 60 / h.bpm; W.beat = 1; au('sfx', 'heart', 1); } }
const TN = {
  /* отваря топчето, нервни лица, листчето в едър план */
  async slip(s, c, gu, L) {
    D.cut(SH.cap(s, { z: 2.3, x: .8 }), .5); W.setLight(LI.tense, 3); D.setMood('tense'); beatOn(); await openBall(gu); D.look(() => gu.held && gu.held.at || [0, 1.3, .6]); const o = shuf(L.filter(x => x !== c)), n = D.tempo < .7 ? 1 : 2; for (let i = 0; i < n && o[i]; i++) { D.cut(SH.face(o[i], { side: i % 2 ? -.35 : .35 })); await zz(1.0); }
    const u = showSlip(gu); D.cut(SH.slip(s)); gu.A.lookAt(() => D.slipAt); await D.sleep(.28); au('sfx', 'paper', .9); emit('pre', c, s); await ease(.62 * Math.max(.7, D.tempo), v => { u.un.value = v; }, E.io); beatOff(); boom(c, s, 'soft'); gu.A.setFace(F.grin, 9); await D.sleep(.62); D.cut(SH.face(c, { side: ri(-.3, .3) }));
  },
  /* прожекторът скача от човек на човек */
  async spot(s, c, gu, L) {
    D.setMood('tense'); W.setLight(LI.spot, 5); W.heads = 'focus'; W.heroRate = 16; W.heroAt = hd(pickOf(L)); D.cut(SH.pov(s)); beatOn(); bg(() => openBall(gu)); D.look(() => gu.held && gu.held.at || [0, 1.3, .6]); const n = D.tempo < .7 ? 7 : 11; let prev = null; for (let i = 0; i < n; i++) { const last = i === n - 1; let x = last ? c : pickOf(L.filter(q => q !== prev && (i < n - 2 || q !== c))) || c; prev = x; W.heroAt = hd(x); au('sfx', 'hop', .5 + i / n * .5, i / n); x.a.setFace(F[pickOf(['shock', 'who', 'nervous', 'wow'])], 12); x.mt = .7; if (last) x.at = 3; await zz(.13 + Math.pow(i / (n - 1), 2.3) * .62); }
    au('sfx', 'rise', .7); emit('pre', c, s); await zz(.35); beatOff(); D.cut(SH.face(c, { side: ri(-.3, .3), d: 1.8 }), .22, E.out3); await D.sleep(.2); boom(c, s);
  },
  /* камерата прелита от лице на лице */
  async whip(s, c, gu, L) {
    D.setMood('tense'); W.setLight(LI.tense, 4); beatOn(); bg(() => openBall(gu)); D.look(() => gu.held && gu.held.at || [0, 1.3, .6]); const o = shuf(L.filter(x => x !== c)).slice(0, D.tempo < .7 ? 2 : 4); let first = true; for (const x of [...o, c]) { D.cut(SH.face(x, { side: ri(-.28, .28) }), first ? 0 : .30, E.io3); if (!first) au('sfx', 'whoosh', .5); first = false; x.a.lookAt(camPt); x.at = 3; if (x === c) emit('pre', c, s); await zz(x === c ? .75 : .72); }
    beatOff(); boom(c, s);
  },
  /* рулетка на голямата стена */
  async wall(s, c, gu, L) {
    D.setMood('tense'); W.setLight({ ...LI.tense, wall: 1.15 }, 4); D.cut(SH.wall()); beatOn(); bg(() => openBall(gu)); D.look(() => gu.held && gu.held.at || [0, 1.3, .6]); L.forEach(x => D.pic(x)); const n = D.tempo < .7 ? 12 : 19; let i0 = Math.floor(Math.random() * L.length); const seq = []; for (let i = 0; i < n; i++) seq.push(L[(i0 + i) % L.length]); const sh = L.indexOf(c) - L.indexOf(seq[n - 1]); for (let i = 0; i < n; i++) { const x = L[((i0 + i + sh) % L.length + L.length) % L.length]; D.wall('name', { name: x.name, pic: D.pic(x), sub: '? ? ?', fl: .12 }); au('sfx', 'hop', .5, i / n); if (i === n - 1) emit('pre', c, s); await zz(.055 + Math.pow(i / (n - 1), 3) * .52); }
    au('sfx', 'rise', .7); await zz(.3); beatOff(); boom(c, s); await D.sleep(.55); D.cut(SH.face(c, { side: ri(-.3, .3) }));
  }
};
/* избухването при разкриването */
function boom(c, s, soft) {
  W.setLight(LI.hit[s], 14); tint(s); W.heads = 'party'; W.heroAt = hd(c); D.flash(soft ? .10 : .22); C.shake = soft ? .012 : .035; W.wave(s, c.a.pos[0], c.a.pos[2]); W.sparks(s, 1, 1100); W.excite = Math.max(W.excite, .5); W.exciteTo = .55; if (s) { W.exBTo = 1; W.exATo = .25; } else { W.exATo = 1; W.exBTo = .25; } D.wall('name', { name: c.name, pic: D.pic(c), sub: '→ ' + D.teamName(s), team: s }); au('hit', s, c); emit('reveal', c, s); D.look(c.a); D.setMood('happy'); D.liveC = c;
  c.busy = true; c.a.w = null; c.a.stop(); c.a.setPosture(null); c.a.setFace(F.shock, 16); c.a.lookAt(camPt, .8);
  for (const x of D.waiters()) if (x !== c && x.a) { const d = Math.hypot(x.a.pos[0] - c.a.pos[0], x.a.pos[2] - c.a.pos[2]); if (d < 1.35 || Math.random() < .3) { x.at = 2.6; x.a.lookAt(c.a); if (Math.random() < .62) { const g = pickOf(['clap', 'clap', 'nudge', 'nod', 'brows']); D.sleep(ri(.1, .7)).then(() => x.a && !x.busy && x.a.play(g, { mirror: c.a.pos[0] < x.a.pos[0] })); } } }
  for (const x of D.teams[s]) if (x.a && !x.busy) D.sleep(ri(0, .5)).then(() => x.a.play(pickOf(['clap', 'fistPump', 'cheer', 'clapUp', 'clap']), { speed: ri(.9, 1.1) }));
}
/* кадър според реакцията */
const FULL = ['jump', 'floss', 'siu', 'bow', 'warm', 'faint', 'roof'], STAR = ['siu', 'flex', 'bow', 'salute', 'sky'];
let deck = [], capDeck = [], tnDeck = [];
const dealReact = c => { if (deck.length < 3) deck = [...shuf(M.REACT), ...deck]; if (c.seeded) { const i = deck.findIndex(g => STAR.includes(g)); if (i >= 0) return deck.splice(i, 1)[0]; } return deck.pop(); };
const dealTension = () => { if (D.force) return D.force; if (!tnDeck.length) { tnDeck = shuf(['slip', 'spot', 'whip', 'wall']); if (tnDeck[tnDeck.length - 1] === D.lastTn) tnDeck.unshift(tnDeck.pop()); } return D.lastTn = tnDeck.pop(); };
async function react(c, s) {
  const g = dealReact(c), fast = D.tempo < .7, G = sgn(s); D.sleep(.32).then(() => c.a.setFace(F[M.FUNNY.includes(g) ? 'who' : 'laugh'], 9)); await D.sleep(fast ? .5 : .95 * Math.min(1.15, D.tempo));
  c.a.w = null; c.a.tr = null; c.a.pos = [G * 1.95, 0, -1.45]; c.a.yaw = G * .10; c.a.setFace(F.grin, 8); D.cut((FULL.includes(g) ? SH.full : SH.med)(c, { side: G * ri(.10, .22) })); const p = c.a.play(g, { mirror: Math.random() < .5, speed: fast ? 1.25 : 1.05 }); c.a.g.t = .16; if (M.FUNNY.includes(g)) au('crowd', 'laugh'); const cp = D.caps[s].a; if (!capDeck.length) capDeck = shuf(['clap', 'thumbs', 'fistPump', 'clapUp', 'flex', 'nod', 'cheer', 'thanks', 'shrug', 'pointCap']); const cg = capDeck.pop(); cp.lookAt(c.a); D.sleep(.3).then(() => cp.play(cg)); await _(Promise.race([p, D.sleep((fast ? 1.35 : 2.6) * Math.min(1.12, Math.max(.9, D.tempo)))])); c.a.stop();
}
/* среща с капитана */
const GREET = ['five', 'five', 'bump', 'shake'];
async function meet(c, s, camOn = true) {
  const G = sgn(s), cap = D.caps[s], A = cap.a, P = c.a, X = [G * 1.80, .20]; if (camOn) D.cut(SH.meet(s)); A.stop(); A.lookAt(c.a); A.walk([[G * 1.16, .58]], { speed: 1.1, yaw: Math.atan2(G * .64, -.38) }); P.lookAt(A); P.setFace(F.grin, 6); D.kit(c, s); await _(P.walk([[G * 1.95, -.65], X], { speed: D.tempo < .7 ? 2.5 : 1.5, yaw: Math.atan2(-G * .64, .38) }));
  await contact(A, s ? 1 : 0, P, s ? 0 : 1, pickOf(GREET)); A.setFace(F.smile, 5);
}
/* дланите се срещат в една точка */
async function contact(A, i, P, j, kind) {
  const a = A.pos, b = P.pos, d = V.nrm([b[0] - a[0], 0, b[2] - a[2]]), m = [(a[0] + b[0]) / 2, 0, (a[2] + b[2]) / 2 + .10], hi = kind === 'five', y = hi ? 1.60 : kind === 'bump' ? 1.24 : 1.08, t0 = D.t, T1 = hi ? .36 : .42, stay = kind === 'shake' ? .62 : kind === 'bump' ? .14 : .07, side = V.cross([0, 1, 0], d); if (hi) { A.leanTo = [3, 0, 0]; P.leanTo = [3, 0, 0]; }
  const fn = (X, sg, dir) => () => { const t = D.t - t0, k = t < T1 ? 1 - E.in(clamp(t / T1, 0, 1)) : t < T1 + stay ? 0 : E.out(clamp((t - T1 - stay) / .35, 0, 1)), back = (hi ? .30 : .20) * k, wob = kind === 'shake' && t > T1 ? Math.sin((t - T1) * 15) * .035 : 0, q = [m[0] - dir[0] * back, y + (hi ? .10 * k - .02 : -.05 * k) + wob, m[2] - dir[2] * back]; if (hi) return M.grip(X, q, [dir[0] * -.12, .98, dir[2] * -.12], dir, 'open', { l: 8.5, d: 1.6 }); if (kind === 'bump') return M.grip(X, V.mad(q, dir, -.02), dir, V.mul(side, sg), 'fist', { l: 8.6, d: 0 }); return M.grip(X, q, V.nrm([dir[0], .10, dir[2]]), V.mul(V.cross([0, 1, 0], dir), -1), 'shake', { l: 7.0, d: 1.5 }); };
  A.hand(i, { rate: 13, fn: fn(A, 1, d) }); P.hand(j, { rate: 13, fn: fn(P, -1, V.mul(d, -1)) }); await D.sleep(T1); au('sfx', hi ? 'five' : 'bump', 1); D.flash(.03); await D.sleep(stay + (hi ? .22 : .15)); A.hand(i, null); P.hand(j, null); A.leanTo = [0, 0, 0]; P.leanTo = [0, 0, 0];
}
/* отива на мястото си в отбора */
function settle(c, s, sp = 1.55) { const k = D.teams[s].length; D.teams[s].push(c); c.team = s; c.state = 'team'; c.slot = k; const q = W.slot(s, k), G = sgn(s); D.boards(s); emit('teams'); return (async () => { const P = c.a; P.lookAt(null); await _(P.walk([[G * Math.min(2.75, Math.abs(q[0]) - .4), Math.max(q[1], .5) * .8 + .15], [q[0], q[1]]], { speed: sp, yaw: q[2] })); W.pad(s, k, 1); au('sfx', 'pad', .6); c.busy = false; c.at = ri(0, .4); c.ft = ri(3, 8); P.setPosture(pickOf(POST_CALM)); P.setFace(F.smile, 3); D.teams[s].forEach(x => { if (x !== c && x.a && !x.busy && Math.random() < .5) x.a.play(pickOf(['clap', 'nod', 'nudge']), {}); }); })(); }
const capHome = s => { const c = D.caps[s], g = sgn(s); c.a.stop(); c.a.walk([[g * CAPX, CAPZ]], { speed: 1.1, yaw: -g * .38 }).then(() => c.a.setPosture(pickOf(['hips', 'back', 'cross', 'belt', null]))); };
const calmDown = () => { tint(null); W.heads = 'idle'; W.heroAt = null; W.heroRate = 7; W.exciteTo = .28; W.exATo = W.exBTo = undefined; D.liveC = null; };

/* ================= едно теглене ================= */
const poolOf = L => { const s = L.filter(c => c.seeded); return s.length ? s : L; };
D.draw = () => { const L = poolOf(D.waiters()); return L[Z.rnd(L.length)]; };
async function pick(s) {
  const L = D.waiters(), other = D.caps[1 - s].a; emit('turn', s, L.length); D.setMood('calm'); calmDown(); W.setLight(LI.show, 3); D.wall('vs', { a0: D.caps[0].name, b0: D.caps[1].name }); D.look(D.caps[s].a); other.lookAt(D.caps[s].a); if (L.length <= 7 && L.some(c => c.home[3])) arrange(1.1);
  D.cut(SH.cap(s), D.picks ? 0 : .9); await D.sleep(D.tempo < .7 ? .2 : .5); const c = D.draw(); D.now = c; bg(async () => { await zz(.55); D.cut(SH.bowl(s)); D.look(() => W.handAt || [0, 1.05, .55]); }); const gu = await takeBall(s, c); D.cut(SH.cap(s, { z: 2.2, x: .7 })); D.look(() => gu.held && gu.held.at || [0, 1.3, .6]); await zz(.35); emit('tense', s);
  await TN[D.picks ? dealTension() : 'slip'](s, c, gu, L); endBall(gu); await react(c, s); emit('go', c, s); await meet(c, s); emit('hide'); const p = settle(c, s); D.picks++; capHome(s); return { p };
}
/* последните двама: едно топче решава за двамата */
async function duel(s) {
  const L = D.waiters(); emit('turn', s, 2); calmDown(); W.setLight(LI.spot, 3); D.setMood('tense'); au('sfx', 'boomlow', .8); emit('duel', L[0], L[1]); L.sort((a, b) => a.a.pos[0] - b.a.pos[0]); D.wall('vs', { a0: L[0].name, b0: L[1].name }); L.forEach((c, i) => { c.busy = true; c.a.stop(); c.a.setPosture(null); c.a.setFace(F.nervous, 4); c.a.walk([[(i ? .52 : -.52), -1.75]], { speed: 1.5, yaw: i ? -.22 : .22 }).then(() => c.a.setPosture(i ? 'nails' : 'pray')); }); W.heroAt = [0, 1.4, -1.75]; W.G.L.hero.angle = .16; D.cut(SH.group(), .6); await zz(1.7); D.cut(SH.duel()); L[0].a.lookAt(L[1].a); await zz(.8); L[1].a.lookAt(L[0].a); await zz(1.0);
  const c = D.draw(), o = L.find(x => x !== c), A = D.caps[s].a; D.cut(SH.cap(s)); bg(async () => { await zz(.5); D.cut(SH.bowl(s)); }); const gu = await takeBall(s, c); D.look(() => gu.held && gu.held.at || [0, 1.3, .6]); L.forEach(x => x.a.lookAt(A)); beatOn(); bg(() => openBall(gu)); const n = D.tempo < .7 ? 4 : 7; for (let i = 0; i < n; i++) { D.cut(SH.face(L[i % 2], { side: i % 2 ? -.3 : .3, d: 1.7 - i * .05 })); au('sfx', 'hop', .6, i / n); await zz(1.0 - i * .115); }
  const u = showSlip(gu); D.cut(SH.slip(s)); await D.sleep(.3); au('sfx', 'paper', .9); emit('pre', c, s); await ease(.85 * Math.max(.7, D.tempo), v => { u.un.value = v; }); beatOff(); W.G.L.hero.angle = .13; boom(c, s); await D.sleep(.7); endBall(gu); o.busy = true; o.a.setPosture(null); c.a.setPosture(null); D.wall('split', { L: s ? o : c, R: s ? c : o, picL: D.pic(s ? o : c), picR: D.pic(s ? c : o) }); emit('reveal2', o, 1 - s);
  D.cut(t => ({ ...SH.duel()(t), p: [.2 - t * .1, 1.80, 2.5 + t * .12], l: [0, 1.36, -1.75], f: 29, rg: .6 })); const g1 = dealReact(c), g2 = pickOf(['shrug', 'headHands', 'thumbs', 'fistPump', 'whoMe', 'clapUp']); c.a.play(g1); o.a.play(g2 === g1 ? 'cheer' : g2); W.sparks(null, 1, 1200); await zz(2.8); c.a.stop(); o.a.stop(); for (const [x, k] of [[c, s], [o, 1 - s]]) { x.a.pos = [sgn(k) * 1.95, 0, -1.45]; x.a.yaw = sgn(k) * .2; } emit('hide'); D.cut(SH.wide(0, 8.4)); const m1 = meet(c, s, false), m2 = meet(o, 1 - s, false); await _(Promise.all([m1, m2])); const a = settle(c, s), b = settle(o, 1 - s); D.picks += 2; capHome(s); capHome(1 - s); W.takeBall(o.id); return { p: Promise.all([a, b]) };
}
/* бърз режим: всички наведнъж в общ план */
async function quick(s) { const c = D.draw(); D.now = c; calmDown(); c.busy = true; W.takeBall(c.id); const P = c.a, G = sgn(s); boom(c, s, 'soft'); P.setFace(F.laugh, 10); D.kit(c, s, .8); D.picks++; D.caps[s].a.play('clap'); const p = settle(c, s, 3.3); await D.sleep(.95); emit('hide'); return { p }; }

/* ================= начало и край ================= */
async function intro() {
  const r = D.run; D.intro = true; emit('intro', true); W.exciteTo = .5; D.fadeTo = 0; au('music', 'intro'); await D.sleep(.45); arrange(1, true); [0, 1].forEach(s => { const c = D.caps[s], g = sgn(s); c.a.w = null; c.a.pos = [g * CAPX, 0, CAPZ]; c.a.yaw = -g * .38; }); W.setLight(LI.dark, 30); D.wall('title', { sub: `${D.caps[0].name} срещу ${D.caps[1].name} · ${D.cast.length} в урната` }); D.cut(SH.crane(4.6)); D.fadeTo = 1; await D.sleep(.55); W.setLight(LI.show, 2.2); W.heads = 'up'; W.flame(900); D.flash(.25); C.shake = .03; au('crowd', 'roar'); W.confetti(0, [0, 8.5, -2.5], [6, 1, 3], ['#ffc64a', '#ffffff', '#4da3ff'], true); await D.sleep(1.6); W.flame(600); W.firework(5); await D.sleep(2.7);
  // запознаване с лицата
  W.heads = 'sweep'; emit('tags', true); const rows = [...new Set(D.waiters().map(c => c.home[3]))]; D.setMood('happy'); for (const [i, w] of rows.entries()) { const L = D.waiters().filter(c => c.home[3] === w), dir = i % 2 ? -1 : 1, d = clamp(L.length * .62, 1.8, 4.6) * Math.min(1.1, .55 + D.tempo * .45); D.cut(SH.dolly(w, dir, d)); const G = shuf(['wave', 'brows', 'nod', 'thumbs', 'salute', 'pointCap', 'flex', 'heart', 'thanks', 'fistPump', 'warm', 'shrug']); L.forEach((c, k) => { const u = (dir > 0 ? k : L.length - 1 - k) / Math.max(1, L.length - 1); D.sleep(Math.max(0, d * (u < .5 ? Math.sqrt(u / 2) : 1 - Math.sqrt((1 - u) / 2)) - .4)).then(() => { c.at = 2.2; c.a.lookAt(camPt); c.a.setFace(F[pickOf(['smile', 'grin', 'smirk', 'wink', 'proud'])], 7); if (k % 2 === 0 || Math.random() < .35) c.a.play(G[(k + i * 4) % G.length], { mirror: Math.random() < .5 }); }); }); await D.sleep(d + .1); } emit('tags', false);
  // капитаните
  D.wall('vs', { a0: D.caps[0].name, b0: D.caps[1].name }); W.heads = 'party'; D.cut(SH.duo()); au('hit2'); W.flame(700); W.sparks(null, 1, 900); D.caps[0].a.play('flex'); D.caps[1].a.play('fistPump'); emit('vs'); await D.sleep(2.5); emit('hide');
  // разбъркване и монета
  W.heads = 'idle'; D.setMood('calm'); D.caps.forEach(c => { c.a.setFace(F.smile, 4); c.a.lookAt([0, 1.05, .55]); }); D.look([0, 1.05, .55]); D.cut(SH.bowlTop()); W.mixTo = 1; au('sfx', 'mix', 1); emit('msg', 'Разбъркваме топчетата…'); await zz(2.0); W.mixTo = 0; await D.sleep(.25); D.intro = false; emit('intro', false); D.scale = D.scale > 1 ? 1 : D.scale;
}
async function coin(first) {
  const s = 1 - first, A = D.caps[s].a, k = s ? 1 : 0, G = W.G.coin, up = { v: 0 }, g = sgn(s); emit('msg', 'Монетата решава кой тегли пръв'); D.caps[first].a.lookAt(() => D.coinAt); D.look(() => D.coinAt); A.setPosture(null); A.lookAt(() => D.coinAt); A.turnTo(-g * .15); const base = () => A.toWorld([k ? -17 : 17, 119, 41]); D.coinAt = base(); track(A, k, [{ t: 0, g: base, fin: () => A.dirWorld([k ? .25 : -.25, .05, .96]), palm: [0, 1, 0], f: 'flat', d: .6, l: 6.6 }, { t: 9, g: base, fin: () => A.dirWorld([k ? .25 : -.25, .05, .96]), palm: [0, 1, 0], f: 'flat', d: .6, l: 6.6 }], 9); G.visible = true; G.scale.setScalar(.25); let rot = first ? Math.PI : 0, fl = false; D.prop = () => { const p = base(); D.coinAt = [p[0], p[1] + .021 + up.v, p[2]]; G.position.set(...D.coinAt); if (!fl) G.rotation.set(rot, A.yaw, 0); }; D.cut(SH.coin()); await D.sleep(.75);
  A.fingers[k] = 'thumb'; au('sfx', 'coin', 1); fl = true; const spins = 7, t0 = D.t, d = 1.35; await ease(d, v => { up.v = 4 * 1.05 * v * (1 - v); G.rotation.set(rot + v * spins * Math.PI * 2, A.yaw, Math.sin(v * 9) * .12); }, E.lin); A.fingers[k] = null; fl = false; rot = first ? Math.PI : 0; au('sfx', 'coinland', 1); D.cut(t => { const q = D.coinAt; return { p: [q[0] + .10, q[1] + .52 - t * .02, q[2] + .36], l: [q[0], q[1], q[2]], f: 18, d: q, rg: .10, ap: 1.4, w: .3, face: .7 }; }); await D.sleep(.95); emit('first', first); D.wall('name', { name: D.caps[first].name, pic: D.pic(D.caps[first]), sub: 'ТЕГЛИ ПРЪВ', team: first }); tint(first); W.sparks(first, 1, 700); au('hit2'); A.hand(k, null); D.cut(SH.cap(first)); D.caps[first].a.play('fistPump'); A.play('shrug'); await D.sleep(.2); D.prop = null; G.visible = false; await zz(1.5); emit('hide');
}
async function finale() {
  D.done = true; calmDown(); emit('done'); au('music', 'final'); au('crowd', 'roar'); W.setLight({ ...LI.show, roof: 1.1, stage: 1.3 }, 5); D.setMood('happy'); W.exciteTo = 1; W.heads = 'party'; D.wall('vs', { a0: D.caps[0].name, b0: D.caps[1].name }); [0, 1].forEach(s => { const g = sgn(s), c = D.caps[s]; c.a.setPosture(null); c.a.walk([[g * 2.25, 1.5]], { speed: 1.7, yaw: -g * .12 }).then(() => c.a.play(s ? 'siu' : 'sky')); }); D.cut(SH.team(0)); D.flash(.2); W.confetti(0, [-4.4, .4, 2.4], [2.6, 6.4, 1.6], [COL[0], '#ffffff', '#ffc64a']); W.sparks(0, 1, 2600); D.teams[0].forEach(cheer); await D.sleep(2.3); D.cut(SH.team(1)); W.confetti(1, [4.4, .4, 2.4], [2.6, 6.4, 1.6], [COL[1], '#ffffff', '#ffc64a']); W.sparks(1, 1, 2600); D.teams[1].forEach(cheer); await D.sleep(2.3); W.firework(16, 330); W.flame(1200); W.confetti(2, [0, 9, 0], [8, 1, 5], [COL[0], COL[1], '#ffc64a'], true); D.cut(SH.final()); D.flash(.25); C.shake = .04; [...D.teams[0], ...D.teams[1]].forEach(cheer); await D.sleep(2.6); D.running = false; emit('results'); await D.sleep(4.5); D.cut(SH.outro(), 3); W.exciteTo = .5; party();
}
const cheer = c => c.a && D.sleep(ri(0, .5)).then(() => { if (!c.a.w) { c.a.setPosture(null); c.a.lookAt(camPt); c.a.play(pickOf(['cheer', 'jump', 'fistPump', 'roof', 'floss', 'clapUp', 'cheer', 'siu', 'flex']), { speed: ri(.92, 1.08) }); } });
async function party() { for (; ;) { await D.sleep(ri(1.2, 2.6)); const L = [...D.teams[0], ...D.teams[1], ...D.caps]; for (let i = 0; i < 3; i++) { const c = pickOf(L); if (c && !c.a.g && !c.a.w) c.a.play(pickOf(M.HAPPY)); } if (Math.random() < .3) W.firework(3); } }

/* ================= управление ================= */
D.waitGo = s => new Promise(res => { if (D.auto || D.rush) return res(); D.waiting = () => { D.waiting = null; emit('wait', null); res(); }; emit('wait', s); D.cut(SH.wide(sgn(s) * .6, 8.6), .8); });
D.go = () => { if (D.waiting) { D.waiting(); return true; } return false; };
D.skip = () => { if (D.running && !D.waiting) D.scale = 7; };
D.finishFast = () => { D.rush = true; D.auto = true; D.paused = false; D.scale = Math.max(D.scale, 5); D.go(); };
D.start = async () => {
  D.stop(); D.reset(true); D.running = true; D.done = false; D.rush = false; D.mode = 'show'; const n = D.cast.length; await intro(); if (!D.rush) D.scale = 1; const first = Z.rnd(2); D.first = first; await coin(first); let s = first; D.slots = first ? [Math.floor(n / 2), Math.ceil(n / 2)] : [Math.ceil(n / 2), Math.floor(n / 2)]; D.boards(); emit('teams'); let last = null;
  while (D.waiters().length) { await D.waitGo(s); if (D.rush) { D.scale = 1; if (!D.rushCam) { D.rushCam = true; W.setLight(LI.show, 4); emit('hide'); D.cut(SH.wide(0, 9.6), 1); } last = await quick(s); s = 1 - s; continue; } D.scale = 1; if (D.waiters().length === 2) { last = await duel(s); break; } last = await pick(s); s = 1 - s; }
  D.rushCam = false; if (last && last.p) await _(Promise.race([last.p, D.sleep(3.2)])); D.scale = 1; await finale();
};
/* връща всички в групата */
D.reset = keep => {
  D.stop(); D.teams = [[], []]; D.picks = 0; D.done = false; D.slots = null; D.liveC = null; D.coinAt = null; W.padsReset(); W.G.coin.visible = false; W.G.slip.visible = false; W.G.half.forEach(h => { h.visible = false; }); W.handAt = null; W.mixTo = 0; tnDeck = []; deck = []; calmDown(); W.setLight(LI.show, 3); W.exciteTo = .25; beatOff(); W.G.L.hero.angle = .13;
  for (const c of D.actors()) { c.busy = false; c.sw = null; c.a.stop(); c.a.hand(0, null); c.a.hand(1, null); c.a.fingers = [null, null]; c.a.leanTo = [0, 0, 0]; c.a.setPosture(null); c.a.setFace(F.calm); c.p.bu.uKitP.value.w = 0; if (!c.cap && c.state !== 'leave') { c.state = 'wait'; c.team = null; if (c.p.kitT > 0) { c.p.kitT = 0; } } } S.children.filter(o => o.userData.held).forEach(o => S.remove(o)); const L = D.waiters(); L.forEach(c => { c.home = null; }); arrange(2.2); D.caps.forEach((c, s) => capHome(s)); D.fillUrn(!keep); D.boards(); emit('teams');
};
D.setup = () => { D.reset(); D.mode = 'setup'; D.setMood('calm'); D.focusAt = camPt; D.wall('title', { sub: 'Двама капитани. Една урна. Нула оплаквания.' }); D.cut(SH.setup(), 1.2); emit('setup'); };
D.init = (scene, camera) => { T = Z.THREE; S = scene; cam = camera; D.focusAt = camPt; };
})();
