/* Звук: записан коментатор, публика, ефекти и музика. Докато записите се теглят (или ако липсват), публиката, музиката и ефектите се синтезират на място. */
(function () {
'use strict';
const Z = window.Z, A = Z.Audio = { on: true, voiceOn: true, ctx: null };
let C, master, bus = {}, rev, NB, B = {}, lvl = { crowd: .25 };
const R = Math.random, rr = (a, b) => a + (b - a) * R();
const fast = () => Z.Show && Z.Show.scale > 2.5;

/* ---------- основа ---------- */
A.unlock = () => {
  if (C) { if (C.state === 'suspended') C.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; try { C = A.ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { return; }
  master = C.createGain(); master.gain.value = A.on ? .9 : 0; { const h = C.createGain(), w = C.createWaveShaper(), n = 2049, c = new Float32Array(n); h.gain.value = .4; for (let i = 0; i < n; i++) { const x = (i / (n - 1) * 2 - 1) * 2.5, a = Math.abs(x); c[i] = Math.sign(x) * (a < .55 ? a : .55 + .43 * Math.tanh((a - .55) / .43)); } w.curve = c; w.oversample = '2x'; master.connect(h); h.connect(w); w.connect(C.destination); } /* мек ограничител: не дава да пращи */
  rev = C.createConvolver(); rev.buffer = impulse(2.6); const rg = C.createGain(); rg.gain.value = .55; rev.connect(rg); rg.connect(master);
  for (const [n, v, w] of [['sfx', 1.25, .16], ['crowd', .50, .30], ['music', .55, .30], ['voice', 1.25, .35], ['say', 1.42, .10]]) { const g = C.createGain(), s = C.createGain(); g.gain.value = v; s.gain.value = w; g.connect(master); g.connect(s); s.connect(rev); bus[n] = g; bus[n].base = v; }
  NB = noise(4); B.applause = applause(5); bed(); recBed(); if (!P.buf.roar) setTimeout(voices, 30); if (C.state === 'suspended') C.resume();
};
A.mute = m => { A.on = !m; if (master) master.gain.setTargetAtTime(m ? 0 : .9, C.currentTime, .05); };
A.pause = p => { if (!C) return; if (p) C.suspend(); else C.resume(); };
function impulse(d) { const n = d * C.sampleRate | 0, b = C.createBuffer(2, n, C.sampleRate); for (let c = 0; c < 2; c++) { const x = b.getChannelData(c); let l = 0; for (let i = 0; i < n; i++) { const t = i / C.sampleRate, e = Math.exp(-t * 2.3) * (t < .02 ? t / .02 : 1); l += ((R() * 2 - 1) - l) * (.55 - .4 * Math.min(1, t / d)); x[i] = l * e * .55; } for (const [t, a] of [[.031, .5], [.053, .4], [.089, .32], [.137, .25]]) x[(t + c * .004) * C.sampleRate | 0] += a; } return b; }
function noise(d) { const n = d * C.sampleRate | 0, b = C.createBuffer(1, n, C.sampleRate), x = b.getChannelData(0); let a = 0, c = 0, e = 0; for (let i = 0; i < n; i++) { const w = R() * 2 - 1; a = .99765 * a + w * .0990460; c = .96300 * c + w * .2965164; e = .57000 * e + w * 1.0526913; x[i] = a + c + e + w * .1848; } let m = 0; for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(x[i])); for (let i = 0; i < n; i++) x[i] /= m; return b; }
/* истински аплодисменти: стотици отделни плясъци */
function applause(d) { const sr = C.sampleRate, n = d * sr | 0, b = C.createBuffer(2, n, sr); for (let c = 0; c < 2; c++) { const x = b.getChannelData(c); for (let k = 0; k < 1500; k++) { const p = R() * n | 0, f = rr(900, 2300), v = Math.pow(R(), 2) * .5 + .06, q = rr(.0022, .0060), L = q * 5 * sr | 0, w = 2 * Math.PI * f / sr; let y1 = 0, y2 = 0; const r = .86; for (let i = 0; i < L; i++) { const s = (R() * 2 - 1) * Math.exp(-i / (q * sr)) * v, y = s + 2 * r * Math.cos(w) * y1 - r * r * y2; y2 = y1; y1 = y; x[(p + i) % n] += y * .16; } } } return b; }

const env = (g, t, a, v, d, s = 0) => { g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + a); if (s) g.gain.setValueAtTime(v, t + a + s); g.gain.exponentialRampToValueAtTime(Math.max(.0001, v * .035), t + a + s + d); g.gain.linearRampToValueAtTime(0, t + a + s + d + .03); };
const G = (to, v = 1) => { const g = C.createGain(); g.gain.value = v; g.connect(to); return g; };
const pan = (to, p) => { if (!C.createStereoPanner) return to; const n = C.createStereoPanner(); n.pan.value = p; n.connect(to); return n; };
function osc(type, f, t, d, v, to, o = {}) { const s = C.createOscillator(), g = G(to, 0); s.type = type; s.frequency.setValueAtTime(f, t); if (o.f2) s.frequency.exponentialRampToValueAtTime(o.f2, t + (o.ft || d)); if (o.det) s.detune.value = o.det; env(g, t, o.a || .003, v, d, o.s); s.connect(g); s.start(t); s.stop(t + (o.a || .003) + (o.s || 0) + d + .05); return s; }
function nz(t, d, v, to, o = {}) { const s = C.createBufferSource(), f = C.createBiquadFilter(), g = G(to, 0); s.buffer = o.buf || NB; s.loop = true; f.type = o.type || 'bandpass'; f.frequency.setValueAtTime(o.f || 1000, t); if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + (o.ft || d)); f.Q.value = o.q === undefined ? 1 : o.q; env(g, t, o.a || .002, v, d, o.s); s.connect(f); f.connect(g); s.start(t, R() * 3); s.stop(t + (o.a || .002) + (o.s || 0) + d + .05); return g; }
function buf(b, t, v, to, o = {}) { const s = C.createBufferSource(), g = G(to, v); s.buffer = b; s.playbackRate.value = o.r || 1; if (o.d) { env(g, t, o.a || .05, v, o.d, o.s); s.loop = true; s.start(t, R() * b.duration * .6); s.stop(t + (o.a || .05) + (o.s || 0) + o.d + .1); } else s.start(t); s.connect(g); return s; }

/* ---------- записи: коментатор, публика, ефекти и музика. Два пакета с mp3 парчета, теглят се след като сцената е готова ---------- */
const P = { ix: null, voice: null, buf: {}, cache: new Map(), low: false }, OCs = {};
const norm = s => String(s || '').toLowerCase().replace(/\u0300|\u0301/g, '').replace(/\s*\(\d+\)$/, '').replace(/[^a-zа-яёѝ0-9 ]/gi, ' ').replace(/\s+/g, ' ').trim();
const decode = async (bytes, [o, n], rate) => {
  const one = x => new Promise((ok, no) => { const q = x.decodeAudioData(bytes.slice(o, o + n).buffer, ok, no); if (q && q.then) q.then(ok, no); });
  if (!OCs[rate]) try { OCs[rate] = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, rate); } catch (e) {}
  try { return await one(OCs[rate] || C); } catch (e) { if (C && OCs[rate]) return one(C); throw e; }
};
A.load = async low => {
  P.low = !!low;
  try {
    const ix = await Z.getJSON('sound.json'), get = async f => new Uint8Array(await (await Z.getBlob(f)).arrayBuffer());
    const voice = get(ix.voice).then(b => { P.ix = ix; P.names = {}; ix.names.forEach(n => { P.names[norm(n)] = n; }); P.voice = b; A.hasVoice = true; A.onvoice && A.onvoice(true); }), snd = get(ix.sound).then(async b => {
      const few = { roar: 2, ooh: 2, laugh: 2, big: 1, chant: 1, wait: 1 }, long = /^(crowd|clap|roar|big|ooh|laugh|chant|wait|bed|tense|intro|final)$/, order = ['impact', 'crowd', 'intro', 'big', 'roar', 'clap', 'bed']; P.loops = ix.loops;
      for (const k of [...order, ...Object.keys(ix.s).filter(k => !order.includes(k))]) { const L = low && few[k] ? ix.s[k].slice(0, few[k]) : ix.s[k]; P.buf[k] = await Promise.all(L.map(q => decode(b, q, long.test(k) ? (low ? 24000 : 32000) : 44100))); if (k === 'crowd' || k === 'clap') recBed(); }
      P.ready = true; if (C && bedOn) { A.stopBed(); mPlay('bed', C.currentTime + .05, BED, 2); }
    });
    await Promise.all([voice, snd]);
  } catch (e) { console.warn('записи', e); }
};
/* различен запис всеки път, без повторение веднага */
const pickRec = k => { const L = P.buf[k]; if (!L || !L.length) return null; if (L.length > 1) { let i; do i = R() * L.length | 0; while (i === L.last); L.last = i; return L[i]; } return L[0]; };
const rec = (k, t, v, to, r = 1) => { const b = pickRec(k); if (!b) return false; const s = C.createBufferSource(); s.buffer = b; s.playbackRate.value = r; s.connect(G(to, v)); s.start(t); return true; };
function recBed() { // истинската публика застава на мястото на шума
  if (!C) return; const mk = k => { const b = P.buf[k] && P.buf[k][0]; if (!b) return null; const s = C.createBufferSource(), g = G(bus.crowd, 0); s.buffer = b; s.loop = true; [s.loopStart, s.loopEnd] = P.loops[k]; s.connect(g); s.start(0, P.loops[k][0] + R() * 8); return g; };
  if (!A.recCrowd && (A.recCrowd = mk('crowd'))) for (const b of A.bedN || []) { b.off = true; b.lg.gain.setTargetAtTime(0, C.currentTime, .4); b.g.gain.setTargetAtTime(0, C.currentTime, .4); }
  if (!A.recClap && (A.recClap = mk('clap')) && A.clapBed) { A.clapBed.gain.setTargetAtTime(0, C.currentTime, .3); A.clapBed = null; } A.tick();
}

/* ---------- гласове: хор от много хора през гласни форманти ---------- */
const VOW = { a: [[730, 1], [1090, .5], [2440, .25]], o: [[500, 1], [880, .55], [2540, .10]], e: [[530, 1], [1840, .45], [2480, .3]], u: [[350, 1], [800, .3], [2300, .05]], i: [[300, 1], [2290, .5], [3010, .3]] };
async function choir(n, d, vow, fz, o = {}) {
  const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext, sr = 24000, x = new OC(2, d * sr | 0, sr), out = x.createGain(); out.gain.value = o.v || .5; out.connect(x.destination);
  const F = (VOW[vow]).map(([f, g]) => { const b = x.createBiquadFilter(), k = x.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 5; if (o.vow2) { const f2 = VOW[o.vow2][VOW[vow].findIndex(q => q[0] === f)][0]; b.frequency.setValueAtTime(f, 0); b.frequency.linearRampToValueAtTime(f2, d * .7); } k.gain.value = g; b.connect(k); k.connect(out); return b; });
  for (let i = 0; i < n; i++) { const s = x.createOscillator(), g = x.createGain(), p = x.createStereoPanner ? x.createStereoPanner() : null, b = fz() * (R() < .2 ? 2 : 1), t0 = Math.abs(rr(-1, 1)) * (o.sp || .2), L = d - t0 - .1; s.type = 'sawtooth'; s.frequency.setValueAtTime(b * (o.k0 || .85), t0); s.frequency.linearRampToValueAtTime(b, t0 + .15 * L); s.frequency.linearRampToValueAtTime(b * (o.k1 || .8), t0 + L); const lf = x.createOscillator(), lg = x.createGain(); lf.frequency.value = rr(4, 7); lg.gain.value = b * .012; lf.connect(lg); lg.connect(s.frequency); lf.start(t0); g.gain.setValueAtTime(0, t0); const v = rr(.4, 1) / Math.sqrt(n);
    if (o.ha) { let t = t0; const r = rr(.15, .21); while (t < t0 + L * rr(.6, 1)) { g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v * (1 - (t - t0) / L * .7), t + .025); g.gain.exponentialRampToValueAtTime(.001, t + r * .75); t += r; } } else { g.gain.linearRampToValueAtTime(v, t0 + (o.at || .12)); g.gain.setValueAtTime(v, t0 + L * .45); g.gain.exponentialRampToValueAtTime(.0008, t0 + L); }
    s.connect(g); if (p) { p.pan.value = rr(-1, 1); g.connect(p); F.forEach(f => p.connect(f)); } else F.forEach(f => g.connect(f)); s.start(t0); s.stop(d); lf.stop(d); }
  const m = x.createBufferSource(); m.buffer = NB; m.loop = true; const mf = x.createBiquadFilter(), mg = x.createGain(); mf.type = 'bandpass'; mf.frequency.value = o.nf || 1400; mf.Q.value = .5; mg.gain.setValueAtTime(0, 0); mg.gain.linearRampToValueAtTime((o.nv || .35) * .4, .15); mg.gain.exponentialRampToValueAtTime(.001, d * .95); m.connect(mf); mf.connect(mg); mg.connect(out); m.start(0);
  return x.startRendering();
}
async function voices() {
  try {
    const man = () => rr(120, 235); B.yeah = await choir(46, 2.8, 'e', () => rr(170, 330), { k0: .75, k1: .78, sp: .22, v: .8, nv: .5, nf: 1700 }); B.ooh = await choir(40, 2.3, 'o', man, { k0: 1.12, k1: .68, sp: .15, v: .7, nv: .22, nf: 700 }); B.aah = await choir(40, 2.0, 'a', man, { k0: .8, k1: 1.1, sp: .3, v: .6, nv: .3 }); B.laugh = await choir(30, 2.4, 'a', () => rr(130, 270), { ha: 1, sp: .5, v: .8, nv: .12 }); B.goal = await choir(60, 4.6, 'o', () => rr(150, 320), { vow2: 'e', k0: .7, k1: .8, sp: .35, v: .9, nv: .6, nf: 1500 });
  } catch (e) { console.warn('хор', e); }
}
/* един човек */
function man(v1, v2, f, f2, d, v = .3, p = 0) { const t = C.currentTime, to = pan(bus.voice, p), s = C.createOscillator(), s2 = C.createOscillator(), g = G(to, 0), k = rr(.9, 1.15); s.type = 'sawtooth'; s2.type = 'square'; for (const q of [s, s2]) { q.frequency.setValueAtTime(f * k, t); q.frequency.linearRampToValueAtTime(f2 * k, t + d * .4); q.frequency.linearRampToValueAtTime(f2 * k * .8, t + d); } s2.detune.value = 9; env(g, t, .03, v, d * .6, d * .4); VOW[v1].forEach(([a, w], i) => { const b = C.createBiquadFilter(), h = C.createGain(); b.type = 'bandpass'; b.Q.value = 7; b.frequency.setValueAtTime(a * 1.05, t); b.frequency.linearRampToValueAtTime(VOW[v2][i][0] * 1.05, t + d * .7); h.gain.value = w * 1.4; s.connect(b); s2.connect(b); b.connect(h); h.connect(g); }); s.start(t); s2.start(t); s.stop(t + d + .1); s2.stop(t + d + .1); }

/* ---------- публика ---------- */
function bed() {
  const mk = (f, q, v, r) => { const s = C.createBufferSource(), b = C.createBiquadFilter(), g = G(bus.crowd, v), l = C.createOscillator(), lg = C.createGain(); s.buffer = NB; s.loop = true; s.playbackRate.value = r; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; s.connect(b); b.connect(g); l.frequency.value = rr(.07, .19); lg.gain.value = v * .35; l.connect(lg); lg.connect(g.gain); l.start(); s.start(0, R() * 3); return { g, v, lg }; };
  A.bedN = [mk(330, .8, .34, .62), mk(720, .9, .28, .8), mk(1500, .9, .11, 1), mk(2900, .8, .034, 1.1)]; const g = G(bus.crowd, 0), s = C.createBufferSource(); s.buffer = B.applause; s.loop = true; s.connect(g); s.start(); A.clapBed = g; A.tick();
}
A.tick = () => { if (!C) return; const W = Z.World, e = W ? Z.clamp((W.excite || 0) * .9 + .12, .1, 1) : .3, t = C.currentTime; if (A.recCrowd) A.recCrowd.gain.setTargetAtTime(.55 + e * 1.5, t, .5); if (A.recClap) A.recClap.gain.setTargetAtTime(Math.max(0, e - .42) * 1.3, t, .6); if (A.bedN) for (const b of A.bedN) if (!b.off) b.g.gain.setTargetAtTime(b.v * (.18 + e * 1.05), t, .5); if (A.clapBed) A.clapBed.gain.setTargetAtTime(Math.max(0, e - .42) * .55, t, .6); };
A.crowd = k => { if (!C || fast()) return; const t = C.currentTime; if (k === 'roar' && rec('big', t, 2.2, bus.crowd)) return void rec('roar', t, 1.4, bus.crowd); if (k === 'laugh' && rec('laugh', t + .35, 2.3, bus.crowd)) return; if (k === 'roar') { if (B.goal) buf(B.goal, t, 2.6, bus.crowd); nz(t, 3.4, .85, bus.crowd, { f: 700, f2: 1100, q: .6, a: .35, s: .8 }); buf(B.applause, t, .5, bus.crowd, { d: 3, s: 1.2, a: .3 }); whistles(5); } else if (k === 'laugh') { if (B.laugh) buf(B.laugh, t + .35, 5.5, bus.crowd, { r: rr(.95, 1.08) }); } else if (B[k]) buf(B[k], t, 1.2, bus.crowd, { r: rr(.95, 1.05) }); };
function whistles(n) { const t = C.currentTime; for (let i = 0; i < n; i++) { const a = t + rr(.1, 1.9), f = rr(1900, 3000), to = pan(bus.crowd, rr(-1, 1)); osc('sine', f * .8, a, .22, .035, to, { f2: f * 1.25, a: .04, s: .12 }); if (R() < .5) osc('sine', f, a + .32, .3, .03, to, { f2: f * .7, a: .03, s: .08 }); } }

/* ---------- ефекти ---------- */
const fx = {
  tick: (v) => { const t = C.currentTime, f = rr(1500, 2300); osc('sine', f, t, .05, .16 * v, bus.sfx, { f2: f * .8 }); osc('triangle', f * 2.7, t, .02, .08 * v, bus.sfx); },
  heart: () => { const t = C.currentTime; for (const [d, v] of [[0, 1], [.17, .7]]) { osc('sine', 78, t + d, .16, .58 * v, bus.sfx, { f2: 38, a: .006 }); nz(t + d, .05, .22 * v, bus.sfx, { type: 'lowpass', f: 240 }); } },
  rummage: v => { const t = C.currentTime; for (let i = 0; i < 13; i++) { const a = t + i * .085 + R() * .06, f = rr(1100, 2100); osc('triangle', f, a, .035, .22 * v * rr(.4, 1), bus.sfx, { f2: f * .75 }); } nz(t, .7, .10 * v, bus.sfx, { f: 900, q: .7, a: .2, s: .2 }); },
  mix: v => { const t = C.currentTime; for (let i = 0; i < 44; i++) { const a = t + .1 + i * .045 + R() * .04, f = rr(1000, 2300); osc('triangle', f, a, .03, .24 * v * rr(.3, 1), pan(bus.sfx, rr(-.4, .4)), { f2: f * .75 }); } },
  grab: v => { nz(C.currentTime, .12, .25 * v, bus.sfx, { f: 1800, f2: 700, q: .8, a: .02 }); },
  twist: v => { const t = C.currentTime; for (let i = 0; i < 2; i++) nz(t + i * .19, .10, .22 * v, bus.sfx, { f: 2300 + i * 500, f2: 3100 + i * 600, q: 6, a: .03 }); },
  pop: v => { const t = C.currentTime; osc('sine', 720, t, .09, .55 * v, bus.sfx, { f2: 190, ft: .05 }); nz(t, .03, .4 * v, bus.sfx, { f: 3200, q: .8 }); },
  paper: v => { const t = C.currentTime; for (let i = 0; i < 9; i++) nz(t + i * .055 + R() * .03, .05 + R() * .04, .62 * v * rr(.5, 1), bus.sfx, { type: 'highpass', f: rr(2600, 5200), q: .7, a: .008 }); },
  hop: (v, p = 0) => { const t = C.currentTime, f = 330 * Math.pow(2, p * 1.25); osc('triangle', f, t, .11, .42 * v, bus.sfx, { a: .002 }); osc('sine', f * 2.76, t, .04, .16 * v, bus.sfx); nz(t, .02, .2 * v, bus.sfx, { f: 2400, q: 1 }); },
  whoosh: v => { nz(C.currentTime, .22, 1.7 * v, bus.sfx, { f: 420, f2: 2400, q: 1.1, a: .10, ft: .26 }); },
  rise: v => { const t = C.currentTime; nz(t, .12, .95 * v, bus.sfx, { f: 500, f2: 6000, q: 1.6, a: .42, ft: .45 }); osc('sawtooth', 110, t, .1, .10 * v, bus.sfx, { f2: 440, ft: .45, a: .42 }); },
  zip: v => { const t = C.currentTime; [523, 659, 784, 1047, 1319, 1568, 2093].forEach((f, i) => { osc('triangle', f, t + i * .075, .36, .13 * v, bus.sfx, { a: .006 }); osc('sine', f * 2, t + i * .075, .22, .05 * v, bus.sfx); }); nz(t, .5, .22 * v, bus.sfx, { f: 700, f2: 6500, q: 1.2, a: .5, ft: .9 }); },
  five: v => { const t = C.currentTime; nz(t, .07, 1.0 * v, bus.sfx, { f: 1300, q: .7 }); nz(t, .035, .7 * v, bus.sfx, { f: 3300, q: .6 }); osc('sine', 210, t, .06, .5 * v, bus.sfx, { f2: 90 }); },
  bump: v => { const t = C.currentTime; osc('sine', 150, t, .1, .7 * v, bus.sfx, { f2: 60 }); nz(t, .05, .3 * v, bus.sfx, { f: 700, q: .7 }); },
  pad: v => { const t = C.currentTime; osc('sine', 587, t, .35, .16 * v, bus.sfx, { a: .005 }); osc('sine', 880, t + .09, .5, .14 * v, bus.sfx, { a: .005 }); },
  coin: v => { const t = C.currentTime; for (const [f, a] of [[3140, .16], [4710, .12], [6630, .08], [8120, .05]]) { const s = osc('sine', f, t, 1.3, a * v, bus.sfx, { a: .002 }), l = C.createOscillator(), g = C.createGain(); l.frequency.value = 16; g.gain.value = f * .003; l.connect(g); g.connect(s.frequency); l.start(t); l.stop(t + 1.5); } },
  coinland: v => { const t = C.currentTime; for (const [f, a] of [[2900, .16], [4400, .1], [6100, .06]]) osc('sine', f, t, .22, a * v, bus.sfx, { a: .001 }); nz(t, .05, .4 * v, bus.sfx, { f: 900, q: .7 }); },
  boomlow: v => { const t = C.currentTime; osc('sine', 82, t, 1.7, .62 * v, bus.sfx, { f2: 28, a: .008 }); nz(t, .5, .28 * v, bus.sfx, { type: 'lowpass', f: 380 }); },
  ui: v => { osc('sine', 880, C.currentTime, .06, .10 * v, bus.sfx, { a: .002 }); },
  boom: v => { const t = C.currentTime + rr(.05, .3), p = pan(bus.crowd, rr(-.8, .8)); osc('sine', 95, t, .5, .5 * v, p, { f2: 35 }); nz(t, .35, .35 * v, p, { type: 'lowpass', f: 900 }); for (let i = 0; i < 10; i++) nz(t + .25 + R() * .7, .02, .10 * v, p, { f: rr(2500, 6000), q: 2 }); }
};
/* записаните ефекти: сила и височина спрямо записа; останалите се синтезират */
const RX = { rummage: [1.7], mix: [1.8], twist: [1.5], pop: [1.0], paper: [1.7], coin: [1.5], coinland: [1.0], heart: [.95, .97, 1.03], whoosh: [.8, .94, 1.08], rise: [1.0], zip: [1.3, .96, 1.06], five: [.95, .95, 1.05], boom: [.75, .8, 1.15], flame: [.8, .9, 1.1] };
A.sfx = (n, v = 1, p) => { if (!C || !A.on || fast()) return; const x = RX[n], t = C.currentTime; if (x && rec(n, t + (n === 'boom' ? rr(.05, .3) : 0), v * x[0], n === 'boom' ? pan(bus.sfx, rr(-.8, .8)) : bus.sfx, x[1] ? rr(x[1], x[2]) : 1)) return; if (n === 'boomlow' && rec('impact', t, .7 * v, bus.sfx, .72)) return; if (fx[n]) fx[n](v, p); };
/* топчетата се удрят в урната */
let lastHit = 0; A.hit1 = v => { if (!C || fast()) return; const t = C.currentTime; if (t - lastHit < .028) return; lastHit = t; const f = rr(1300, 2400); osc('triangle', f, t, .028, Math.min(.12, v * .055), bus.sfx, { f2: f * .8 }); };
/* озвучаване на жестовете */
A.cue = (n, c) => {
  if (!C || !A.on || fast()) return; const h = c && c.a ? c.a.pos : [0, 0, 0], p = Z.clamp(h[0] / 6, -.8, .8), hero = c === (Z.Show && Z.Show.now) || (c && c.busy), v = hero ? 1 : .32, t = C.currentTime, to = pan(bus.sfx, p);
  const real = { yes: 1.3, hey: 1.1, oh: 1.2, gasp: 1.6 }[n]; if (real && rec(n, t, real * v, pan(bus.voice, p), rr(.9, 1.1))) return; switch (n) { case 'yes': man('e', 'e', 175, 265, .42, .36 * v, p); break; case 'hey': man('e', 'i', 170, 230, .28, .30 * v, p); break; case 'oh': man('o', 'u', 190, 120, .5, .28 * v, p); break; case 'hm': man('u', 'u', 125, 150, .3, .16 * v, p); break; case 'gasp': nz(t, .16, .75 * v, to, { f: 1500, f2: 3000, q: 1.2, a: .12 }); if (hero) man('a', 'o', 230, 250, .3, .16, p); break; case 'clap': case 'slap': nz(t, .05, 1.2 * v, to, { f: n === 'slap' ? 950 : 1500, q: .7 }); break; case 'claps': nz(t, .035, .6 * v, to, { f: rr(1300, 2000), q: .8 }); break; case 'snap': nz(t, .03, .4 * v, to, { f: 2600, q: 1.5 }); break; case 'kiss': nz(t, .05, .4 * v, to, { f: 3200, f2: 1500, q: 3 }); break; case 'kick': osc('sine', 170, t, .09, .6 * v, to, { f2: 70 }); break; case 'land': osc('sine', 100, t, .13, .75 * v, to, { f2: 42 }); nz(t, .08, .25 * v, to, { type: 'lowpass', f: 500 }); break; }
};

/* ---------- музика ---------- */
const hz = n => 440 * Math.pow(2, (n - 69) / 12);
const ins = {
  brass: (n, t, d, v) => { const f = C.createBiquadFilter(), g = G(bus.music, 0); f.type = 'lowpass'; f.frequency.setValueAtTime(350, t); f.frequency.linearRampToValueAtTime(2600, t + .07); f.frequency.exponentialRampToValueAtTime(900, t + d); f.Q.value = 1.2; env(g, t, .025, v, .25, Math.max(.02, d - .15)); f.connect(g); for (const x of [-7, 6, 0]) { const s = C.createOscillator(); s.type = 'sawtooth'; s.frequency.value = hz(n); s.detune.value = x; s.connect(f); s.start(t); s.stop(t + d + .5); } },
  str: (n, t, d, v, c = 1500) => { const f = C.createBiquadFilter(), g = G(bus.music, 0); f.type = 'lowpass'; f.frequency.value = c; env(g, t, Math.min(.35, d * .3), v, .5, Math.max(.02, d * .6)); f.connect(g); for (const x of [-11, 9]) { const s = C.createOscillator(); s.type = 'sawtooth'; s.frequency.value = hz(n); s.detune.value = x; s.connect(f); s.start(t); s.stop(t + d + 1); } },
  stac: (n, t, v) => { const f = C.createBiquadFilter(), g = G(bus.music, 0); f.type = 'lowpass'; f.frequency.setValueAtTime(2400, t); f.frequency.exponentialRampToValueAtTime(500, t + .14); env(g, t, .004, v, .15); f.connect(g); for (const x of [-8, 7]) { const s = C.createOscillator(); s.type = 'sawtooth'; s.frequency.value = hz(n); s.detune.value = x; s.connect(f); s.start(t); s.stop(t + .25); } },
  timp: (n, t, v) => { osc('sine', hz(n) * 1.5, t, .7, v, bus.music, { f2: hz(n), ft: .06, a: .003 }); nz(t, .06, v * .5, bus.music, { type: 'lowpass', f: 500 }); },
  kick: (t, v) => { osc('sine', 130, t, .22, v, bus.music, { f2: 42, ft: .08 }); }, crash: (t, v) => { nz(t, 2.2, v, bus.music, { type: 'highpass', f: 3800, q: .4, a: .002 }); }, hat: (t, v) => { nz(t, .035, v, bus.music, { type: 'highpass', f: 7000, q: .5 }); },
  choir: (n, t, d, v) => { const g = G(bus.music, 0); env(g, t, .4, v, .7, Math.max(.02, d - .5)); VOW.a.forEach(([f, w]) => { const b = C.createBiquadFilter(), h = C.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 5; h.gain.value = w * 1.8; b.connect(h); h.connect(g); for (const x of [-9, 8]) { const s = C.createOscillator(); s.type = 'sawtooth'; s.frequency.value = hz(n); s.detune.value = x; s.connect(b); s.start(t); s.stop(t + d + 1); } }); }
};
/* записаната музика: всяко парче със своя сила, преливат едно в друго */
const M = {}; const ramp = (m, v, f, t = C.currentTime) => { const p = m.g.gain; if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(t); else { p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); } p.linearRampToValueAtTime(v, t + f); };
const mPlay = (k, t, v, f, off = 0) => { const b = P.buf[k] && P.buf[k][0]; if (!b) return null; mStop(k, .3); const s = C.createBufferSource(), g = G(bus.music, 0), L = P.loops[k]; s.buffer = b; if (L) { s.loop = true; [s.loopStart, s.loopEnd] = L; } s.connect(g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + f); s.start(t, off); const m = M[k] = { s, g, t, off, v }; s.onended = () => { if (M[k] === m) M[k] = null; }; return m; };
const mStop = (k, f) => { const m = M[k]; if (!m) return; M[k] = null; if (m.t > C.currentTime) { try { m.s.stop(); } catch (e) {} m.g.disconnect(); return; } ramp(m, 0, f); try { m.s.stop(C.currentTime + f + .05); } catch (e) {} };
const BED = .85, recMusic = k => {
  const t = C.currentTime + .03;
  if (k === 'intro') { if (!P.buf.intro) return false; ['bed', 'tense', 'final'].forEach(n => mStop(n, .3)); osc('sine', 55, t, 1.0, .5, bus.music, { a: .5 }); nz(t, .12, .3, bus.music, { f: 300, f2: 5000, q: 1.2, a: .9, ft: 1 }); mPlay('intro', t + 1, 1, .005); if (P.buf.bed) mPlay('bed', t + 17.6, BED, 3); return true; }
  if (k === 'bed') { if (!P.buf.bed) return false; if (M.intro) mStop('intro', 2.4); if (!M.bed || M.bed.t > t) mPlay('bed', t, BED, 2.4); return true; }
  if (k === 'final') { if (!P.buf.final) return false; ['intro', 'tense'].forEach(n => mStop(n, .2)); mStop('bed', .5); mPlay('final', t, 1.1, .005); return true; }
  return false;
};
const recTense = v => { const t = C.currentTime; if (v) { if (!P.buf.tense) return false; const b = M.bed; if (M.intro) mStop('intro', .5); let ph = 0; if (b && b.t < t) { ph = ((t - b.t + b.off - P.loops.bed[0]) % 2.4013 + 2.4013) % 2.4013; ramp(b, 0, .45); } mPlay('tense', t + .02, 1, .18, 2.4013 + ph); rec('wait', t, .75, bus.crowd); return true; } if (M.tense) { mStop('tense', .07); if (M.bed) { const p = M.bed.g.gain; p.cancelScheduledValues(t); p.setValueAtTime(0, t); p.setValueAtTime(0, t + 2.1); p.linearRampToValueAtTime(BED, t + 4.6); } } return !!P.buf.tense; };
A.music = k => {
  if (!C) return; if (recMusic(k)) { A.stopBed(); return; } if (!A.on || k === 'bed') return; const t0 = C.currentTime + .05;
  if (k === 'intro') { // мрачно начало → удар → тържествено остинато
    osc('sine', 55, t0, 1.2, .5, bus.music, { a: .5 }); nz(t0, .15, .3, bus.music, { f: 300, f2: 5000, q: 1.2, a: .9, ft: 1 }); const t = t0 + 1.0, q = .25, ch = [[38, 62, 65, 69], [34, 58, 62, 65], [41, 57, 60, 65], [36, 60, 64, 67]]; for (let b = 0; b < 8; b++) { const c = ch[b % 4], tb = t + b * 1.5; ins.timp(c[0], tb, .75); ins.timp(c[0], tb + .75, .4); if (b % 2 === 0) ins.crash(tb, b ? .12 : .26); ins.str(c[0], tb, 1.5, .10, 700); c.slice(1).forEach(n => { ins.brass(n, tb, b < 4 ? .55 : 1.1, .075); ins.choir(n + 12, tb, 1.4, .030); }); for (let i = 0; i < 6; i++) ins.stac(c[1 + [0, 1, 2, 1, 2, 1][i]] + 12, tb + i * q, .055); }
    const m = [[74, 0, 1.5], [77, 1.5, .75], [76, 2.25, .75], [72, 3, 1.5], [74, 4.5, 1.5], [81, 6, 1.5], [79, 7.5, .75], [77, 8.25, .75], [76, 9, 1.5], [74, 10.5, 1.6]]; m.forEach(([n, a, d]) => { ins.brass(n, t + a, d, .10); ins.str(n + 12, t + a, d, .045, 2600); }); A.bedMusic(t + 12.2);
  } else if (k === 'final') { A.stopBed(); const t = t0, ch = [[38, 62, 66, 69], [43, 62, 67, 71], [45, 61, 64, 69], [38, 62, 66, 69]]; for (let b = 0; b < 8; b++) { const c = ch[b % 4], tb = t + b * 1.4; ins.timp(c[0], tb, .8); ins.kick(tb + .7, .5); ins.crash(tb, b % 2 ? .10 : .22); c.slice(1).forEach(n => { ins.brass(n, tb, 1.0, .07); ins.choir(n + 12, tb, 1.3, .03); }); ins.str(c[0] + 12, tb, 1.4, .08, 900); for (let i = 0; i < 4; i++) ins.stac(c[1 + i % 3] + 12, tb + i * .35, .05); }
    [[69, 0, .35], [69, .35, .35], [74, .7, 1.4], [78, 2.1, .7], [76, 2.8, .7], [74, 3.5, .7], [76, 4.2, 1.4], [81, 5.6, 1.1], [79, 6.65, .35], [78, 7, .7], [76, 7.7, .7], [74, 8.4, .7], [73, 9.1, .7], [74, 9.8, 1.9]].forEach(([n, a, d]) => { ins.brass(n, t + a, d, .13); ins.brass(n - 12, t + a, d, .06); }); }
};
/* тих фон между тегленията, планиран на парчета */
let bedT = 0, bedOn = false, bedI = 0, tenseOn = false; A.bedMusic = t => { bedOn = true; bedT = t; }; A.stopBed = () => { bedOn = false; }; A.tense = v => { if (C && recTense(v)) return; tenseOn = !!v; if (C && !v) return; if (C && A.on && !fast()) { osc('sawtooth', 36.7, C.currentTime, 1.5, .10, bus.music, { a: .5, s: 2 }); } };
A.sched = () => { if (!C || !bedOn || !A.on) return; const now = C.currentTime; if (bedT < now) bedT = now + .05; while (bedT < now + .6) { const s = .30, i = bedI++, c = [[38, 57, 62], [38, 58, 62], [36, 57, 60], [34, 58, 62]][Math.floor(i / 16) % 4]; if (tenseOn) { if (i % 2 === 0) ins.hat(bedT, .06); if (i % 8 === 0) ins.str(c[0], bedT, 2.6, .07, 420); if (i % 4 === 0) ins.stac(c[0] + 12, bedT, .06); } else { if (i % 4 === 0) ins.stac(c[0] + 12, bedT, .07); if (i % 4 === 2) ins.stac(c[1], bedT, .028); if (i % 8 === 0) ins.kick(bedT, .22); if (i % 16 === 0) { ins.str(c[1], bedT, 4.6, .022, 900); ins.str(c[2], bedT, 4.6, .022, 900); } if (i % 2) ins.hat(bedT, .018); } bedT += s / 2 * 1.7; } };
A.hit = (s, c) => { if (!C || !A.on || fast()) return; const t = C.currentTime; if (P.buf.roar && rec('impact', t, .85, bus.sfx)) { rec('roar', t, 1.9, bus.crowd, s ? .97 : 1.03); return; } ins.timp(s ? 38 : 40, t, .75); osc('sine', 70, t, .9, .42, bus.sfx, { f2: 30 }); ins.crash(t, .30); (s ? [62, 66, 69, 74] : [64, 68, 71, 76]).forEach(n => ins.brass(n, t, .7, .10)); if (B.yeah) buf(B.yeah, t + .06, 2.4, bus.crowd, { r: s ? .97 : 1.04 }); buf(B.applause, t + .3, .5, bus.crowd, { d: 2.4, s: .8, a: .3 }); nz(t + .05, 2, .40, bus.crowd, { f: 750, f2: 1200, q: .6, a: .2, s: .5 }); whistles(3); };
A.hit2 = () => { if (!C || !A.on || fast()) return; const t = C.currentTime; if (P.buf.ooh && rec('impact', t, .5, bus.sfx, 1.12)) { rec('ooh', t, 1.9, bus.crowd); return; } ins.timp(38, t, .8); ins.crash(t, .18); [57, 62, 65].forEach(n => ins.brass(n, t, .45, .08)); if (B.aah) buf(B.aah, t, .8, bus.crowd); };

/* ---------- коментатор: записани реплики, наредени една след друга ---------- */
const lastTake = {}; let line = null;
const takeOf = t => { const L = P.ix && P.ix.v[t]; if (!L) return null; let i = R() * L.length | 0; if (L.length > 1 && lastTake[t] === i) i = (i + 1) % L.length; lastTake[t] = i; return L[i]; };
const voiceBuf = q => { const k = q[0]; let p = P.cache.get(k); if (p) P.cache.delete(k); else p = decode(P.voice, q, 44100); P.cache.set(k, p); while (P.cache.size > (P.low ? 90 : 170)) P.cache.delete(P.cache.keys().next().value); return p; };
/* познато име → както е записано; непознато → null, тогава коментаторът говори без име */
A.nameOf = n => (P.names && P.names[norm(n)]) || null;
A.prep = names => { if (!P.voice || !A.voiceOn) return; for (const x of names) { const n = A.nameOf(x); if (n) for (const t of [n + '!', '…' + n + '!', `Това е ${n}!`]) (P.ix.v[t] || []).forEach(q => voiceBuf(q).catch(() => {})); } (P.ix.v['Името е…'] || []).slice(0, 6).forEach(q => voiceBuf(q).catch(() => {})); };
const duck = (t0, t1) => { for (const [n, v] of [['crowd', .32], ['music', .40], ['sfx', .60]]) { const p = bus[n].gain, b = bus[n].base; p.cancelScheduledValues(t0); p.setTargetAtTime(b * v, t0, .06); p.setTargetAtTime(b, t1, .28); } };
const hush = f => { const t = C.currentTime; let any = false; for (let l = line; l; l = l.prev) { l.dead = true; if (!l.g || l.end < t) continue; any = true; l.g.gain.cancelScheduledValues(t); l.g.gain.setValueAtTime(l.g.gain.value, t); l.g.gain.linearRampToValueAtTime(0, t + f); l.src.forEach(s => { try { s.stop(t + f + .02); } catch (e) {} }); } line = null; if (any) duck(t, t); };
/* list: текстове от пакета; queue: след текущата реплика, иначе я прекъсва; wait: след колко секунди; gap: пауза между парчетата */
A.say = (list, o = {}) => {
  if (!C || !P.voice || !A.on || !A.voiceOn || fast() || !list || !list.length) return false; const q = list.map(takeOf).filter(Boolean); if (!q.length) return false;
  const prev = o.queue && line && !line.dead ? line : null; if (!prev) hush(.07); const me = line = { src: [], end: 0, prev };
  me.go = (async () => {
    if (prev) await prev.go; if (prev) prev.prev = null; const B = await Promise.all(q.map(voiceBuf)); if (me.dead || (line !== me && !o.queue)) return; const g = me.g = G(bus.say, 1); let t = Math.max(C.currentTime + .015 + (o.wait || 0), prev && !prev.dead ? prev.end + .02 : 0); const t0 = t;
    B.forEach((b, i) => { const s = C.createBufferSource(); s.buffer = b; s.connect(g); s.start(t); me.src.push(s); t += b.duration + (i < B.length - 1 ? (o.gap === undefined ? .10 : o.gap) : 0); }); me.end = t; duck(t0, t); A.onsay && A.onsay(list, t0, t);
  })().catch(e => console.warn('коментатор', e)); return true;
};
A.hush = () => { if (C) hush(.08); };
A.bus = bus; A.rec = P;
A.stopAll = () => { A.stopBed(); tenseOn = false; A.hush(); if (C) Object.keys(M).forEach(k => mStop(k, .4)); };
let ta = 0; A.update = dt => { if (!C) return; A.sched(); ta += dt; if (ta > .2) { ta = 0; A.tick(); } };
})();
