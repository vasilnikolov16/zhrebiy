// Събира tools/sound в два пакета за сайта: коментаторът и всичко останало. Пускане: node tools/build-sound.js
// Нови реплики се добавят с tools/cut-voice.js, после се пуска това и накрая tools/build-embed.js.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), src = path.join(__dirname, 'sound'), dst = path.join(__dirname, '..', 'assets');
const pack = (name, files) => { const parts = [], at = {}; let o = 0; for (const f of files) { const b = fs.readFileSync(f); at[f] = [o, b.length]; parts.push(b); o += b.length; } const all = Buffer.concat(parts), file = `${name}-${crypto.createHash('md5').update(all).digest('hex').slice(0, 8)}.bin`; for (const f of fs.readdirSync(dst)) if (new RegExp(`^${name}-[0-9a-f]{8}\\.bin$`).test(f) && f !== file) fs.unlinkSync(path.join(dst, f)); fs.writeFileSync(path.join(dst, file), all); return { file, at, size: o }; };
const lines = JSON.parse(fs.readFileSync(path.join(src, 'voice', 'lines.json'), 'utf8')), V = pack('voice', lines.map(l => path.join(src, 'voice', l.f))), v = {};
for (const l of lines) (v[l.t] = v[l.t] || []).push([...V.at[path.join(src, 'voice', l.f)], l.d]);
const fx = fs.readdirSync(path.join(src, 'fx')).filter(f => /\.mp3$/.test(f)).sort(), F = pack('sound', fx.map(f => path.join(src, 'fx', f))), s = {}; for (const f of fx) { const k = f.replace(/\d*\.mp3$/, ''); (s[k] = s[k] || []).push(F.at[path.join(src, 'fx', f)]); }
const names = Object.keys(v).filter(t => /^Това е .+!$/.test(t) && v[t.slice(7)]).map(t => t.slice(7, -1));
fs.writeFileSync(path.join(dst, 'sound.json'), JSON.stringify({ voice: V.file, sound: F.file, names, loops: JSON.parse(fs.readFileSync(path.join(src, 'loops.json'), 'utf8')), v, s }));
console.log(`глас ${(V.size / 1048576).toFixed(2)} MB (${lines.length} парчета, ${names.length} имена), звуци ${(F.size / 1048576).toFixed(2)} MB (${fx.length})`); console.log(names.join(', '));
