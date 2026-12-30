// Реже дълъг запис на коментатора на отделни реплики, изравнява силата и ги слага в tools/sound/voice.
// node tools/cut-voice.js парчета.json папка-със-записите
// парчета.json: [{ "t": "Василен!", "a": 0.18, "z": 0.92, "src": "запис.mp3", "db": -14 }] (a и z са секунди)
const fs = require('fs'), path = require('path'), { execFileSync, spawn } = require('child_process');
const [, , list, dir] = process.argv, out = path.join(__dirname, 'sound', 'voice'), idx = path.join(out, 'lines.json'), SR = 44100, W = SR * .01 | 0;
fs.mkdirSync(out, { recursive: true }); const lines = fs.existsSync(idx) ? JSON.parse(fs.readFileSync(idx, 'utf8')) : [], cache = {};
const load = f => cache[f] || (cache[f] = (() => { const b = execFileSync('ffmpeg', ['-v', 'error', '-i', path.join(dir, f), '-af', 'highpass=f=75', '-ac', '1', '-ar', '' + SR, '-f', 'f32le', '-'], { maxBuffer: 1 << 30 }), x = new Float32Array(b.buffer, b.byteOffset, b.length >> 2), E = new Float32Array(x.length / W | 0); for (let i = 0; i < E.length; i++) { let e = 0; for (let k = 0; k < W; k++) e += x[i * W + k] ** 2; E[i] = Math.sqrt(e / W); } return { x, E }; })());
const jobs = []; const encode = ([f, b]) => new Promise((ok, no) => { const p = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', '' + SR, '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '64k', path.join(out, f)]); p.on('close', c => c ? no(new Error(f)) : ok()); p.stdin.end(b); });
let n = lines.reduce((m, l) => Math.max(m, +l.f.slice(1, 5)), 0);
const save = (x, a, z, gain, f) => { // леко начало и край, мек ограничител
  const N = z - a, y = new Float32Array(N), fi = SR * .006, fo = SR * .05; for (let i = 0; i < N; i++) { let v = (x[a + i] || 0) * gain * Math.min(1, i / fi, (N - i) / fo); const m = Math.abs(v); if (m > .7) v = Math.sign(v) * (.7 + .27 * Math.tanh((m - .7) / .27)); y[i] = v; }
  jobs.push([f, Buffer.from(y.buffer)]); return +(N / SR).toFixed(3); };
for (const s of JSON.parse(fs.readFileSync(list, 'utf8'))) {
  const { x, E } = load(s.src); let a = Math.max(0, s.a * 100 | 0), z = Math.min(E.length - 1, Math.ceil(s.z * 100)), mx = 0; for (let i = a; i < z; i++) mx = Math.max(mx, E[i]);
  const lo = mx * .012; for (let k = 0; k < 6 && a > 0 && E[a - 1] > lo; k++) a--; for (let k = 0; k < 22 && z < E.length && E[z] > lo; k++) z++; // тихите опашки остават
  let p = 0, c = 0; for (let i = a; i < z; i++) if (E[i] > mx * .1) { p += E[i] ** 2; c++; } const gain = Math.min(30, Math.pow(10, (s.db || -15) / 20) / Math.sqrt(p / c)), A = Math.max(0, a * W - SR * .015 | 0), Z = z * W + SR * .03 | 0, f = 'v' + String(++n).padStart(4, '0');
  const m = /^Името е… (.+)$/.exec(s.t);
  if (m) { // двете половини отделно: „Името е…“ върви преди разкриването, а името идва точно с него
    let best = [0, 0], st = -1; const g = mx * .035; for (let i = a + 25; i < z - 20; i++) { if (E[i] < g) { if (st < 0) st = i; if (i - st > best[1] - best[0]) best = [st, i]; } else st = -1; } if (best[1] - best[0] < 4) { let q = a + 30, v = 9; for (let i = a + 30; i < a + (z - a) * .65; i++) if (E[i] < v) { v = E[i]; q = i; } best = [q, q]; }
    lines.push({ t: 'Името е…', n: m[1], f: f + 'a.mp3', d: save(x, A, best[0] * W + SR * .03 | 0, gain, f + 'a.mp3') }, { t: '…' + m[1], n: m[1], f: f + 'b.mp3', d: save(x, best[1] * W - SR * .02 | 0, Z, gain, f + 'b.mp3') });
  } else lines.push({ t: s.t, f: f + '.mp3', d: save(x, A, Z, gain, f + '.mp3') });
}
(async () => { await Promise.all(Array.from({ length: 8 }, async () => { while (jobs.length) await encode(jobs.pop()); }));
fs.writeFileSync(idx, '[\n' + lines.map(l => JSON.stringify(l)).join(',\n') + '\n]\n'); console.log(lines.length + ' парчета, ' + lines.reduce((q, l) => q + l.d, 0).toFixed(0) + ' сек.'); })();
