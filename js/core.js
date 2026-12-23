/* Жребий – общи помощни функции и зареждане на ресурси. Всички файлове са обикновени скриптове с общо пространство Z,
   за да работи страницата и онлайн, и с двоен клик (file://). */
(function () {
'use strict';
const Z = window.Z = window.Z || {};
Z.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
Z.lerp = (a, b, t) => a + (b - a) * t;
Z.sst = (a, b, v) => { const t = Z.clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
Z.damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
Z.TAU = Math.PI * 2;
Z.wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
Z.ease = {
  lin: t => t, in: t => t * t, in3: t => t * t * t, out: t => 1 - (1 - t) * (1 - t), out3: t => 1 - Math.pow(1 - t, 3), out5: t => 1 - Math.pow(1 - t, 5),
  io: t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2, io3: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  back: t => { const c = 1.6; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }
};
/* честна случайност за самия жребий */
Z.rnd = n => { const lim = Math.floor(4294967296 / n) * n, a = new Uint32Array(1); do crypto.getRandomValues(a); while (a[0] >= lim); return a[0] % n; };
/* повторяема случайност за външния вид */
Z.hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return (h ^ h >>> 15) >>> 0; };
Z.rng = seed => { let a = seed >>> 0; const f = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  f.range = (a, b) => a + (b - a) * f(); f.pick = l => l[Math.floor(f() * l.length)]; f.gauss = () => (f() + f() + f() + f() - 2) * 1.0; f.shuffle = l => { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(f() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; }; return f; };
Z.esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
Z.wait = ms => new Promise(r => setTimeout(r, ms));

/* ---------- ресурси ---------- */
const isFile = location.protocol === 'file:';
let embedReady = null;
Z.embed = () => embedReady || (embedReady = !isFile ? Promise.resolve(null) : new Promise(r => { const s = document.createElement('script'); s.src = 'assets/embed.js'; s.onload = () => r(window.ZEMBED || null); s.onerror = () => r(null); document.head.appendChild(s); }));
const b64 = async (s, type) => (await fetch('data:' + type + ';base64,' + s)).blob();
Z.getBlob = async name => {
  const e = await Z.embed();
  const en = e && (e[name] || e[name.replace('_m.', '.')]); if (en) return b64(en, /webp$/.test(name) ? 'image/webp' : 'application/octet-stream');
  const r = await fetch('assets/' + name); if (!r.ok) throw new Error('Липсва ресурс: ' + name + ' (' + r.status + ')'); return r.blob();
};
Z.getJSON = async name => JSON.parse(await (await Z.getBlob(name)).text());
/* някои сървъри разархивират .gz сами по пътя – затова гледаме първите два байта */
Z.getGz = async name => { const b = await Z.getBlob(name), h = new Uint8Array(await b.slice(0, 2).arrayBuffer()); return h[0] === 0x1f && h[1] === 0x8b ? new Response(b.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b.arrayBuffer(); };
Z.getTexture = async (name, o = {}) => {
  const T = Z.THREE, blob = await Z.getBlob(name);
  const bmp = await createImageBitmap(blob, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const t = new T.Texture(bmp); t.flipY = false; t.colorSpace = o.srgb ? T.SRGBColorSpace : T.NoColorSpace; t.wrapS = t.wrapT = o.repeat ? T.RepeatWrapping : T.ClampToEdgeWrapping;
  t.anisotropy = o.aniso || 4; t.generateMipmaps = o.mip !== false; t.minFilter = o.mip === false ? T.LinearFilter : T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.needsUpdate = true; return t;
};
Z.canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
Z.canvasTex = (c, o = {}) => { const T = Z.THREE, t = new T.CanvasTexture(c); t.colorSpace = o.data ? T.NoColorSpace : T.SRGBColorSpace; t.anisotropy = o.aniso || 4; if (o.repeat) t.wrapS = t.wrapT = T.RepeatWrapping; return t; };
Z.loadThree = async () => Z.THREE || (Z.THREE = await import('three'));
})();
