/* Аксесоари (очила, ленти за глава) и портретни снимки на героите за таблата и списъците. */
(function () {
'use strict';
const Z = window.Z, { clamp, lerp, sst } = Z, PP = Z.People;
let T;

/* ---------- мерки по конкретното лице ---------- */
function measure(P) {
  const h = PP.D.h, p = P.hb.p, ec = P.hb.ec, ey = (ec[0].c[1] + ec[1].c[1]) / 2, N = PP.H.nSkin || h.n, m = { ey, ex: ec.map(e => e.c[0]), ez: ec.map(e => e.c[2]), bridge: 0, tw: 0, ear: 0, brow: 0 };
  for (let i = 0; i < N; i++) { if (h.part[i]) continue; const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], ax = Math.abs(x); if (ax < .9 && Math.abs(y - ey) < .7) m.bridge = Math.max(m.bridge, z); if (Math.abs(y - ey - .6) < .8 && z > 3.4 && z < 5.2) m.tw = Math.max(m.tw, ax); if (y > ey - 4 && y < ey + 2 && z < 2 && z > -4) m.ear = Math.max(m.ear, ax); if (ax < 5 && y > ey + .6 && y < ey + 3.2) m.brow = Math.max(m.brow, z); }
  return m;
}
const mats = {};
const mat = (k, f) => mats[k] || (mats[k] = f());
const std = (o) => new T.MeshStandardMaterial(o);

function tube(pts, r, m, seg = 20) { const c = new T.CatmullRomCurve3(pts.map(q => new T.Vector3(...q))); return new T.Mesh(new T.TubeGeometry(c, seg, r, 7), m); }

function glasses(P, g, kind) {
  const m = measure(P), R = Z.rng((P.look.seed || 1) ^ 77), fr = PP.EXTRA_FRAME = ['#14151a', '#3a2417', '#b98d3c', '#8a1c26', '#1d3558'], col = R.pick(fr);
  if (kind === 'round') {
    const fm = mat('fr' + col, () => std({ color: col, metalness: col === '#b98d3c' ? .9 : .1, roughness: .28, envMapIntensity: 1 })), lens = mat('lens', () => std({ color: '#dfeaff', transparent: true, opacity: .07, roughness: .04, metalness: 0, envMapIntensity: 1.1, side: T.DoubleSide, depthWrite: false }));
    const zf = Math.max(m.bridge + .18, Math.max(...m.ez) + 2.55), r = 2.38, sq = R() < .45; for (const s of [0, 1]) {
      const cx = m.ex[s] * 1.02, sg = Math.sign(cx), y = m.ey - .28, z = zf - .18, ring = []; for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2, c = Math.cos(a), n = Math.sin(a), k = sq ? Math.pow(Math.pow(Math.abs(c), 4) + Math.pow(Math.abs(n), 4), -.25) : 1; ring.push([cx + c * r * k * 1.04, y + n * r * k * (sq ? .84 : .98), z - Math.max(0, sg * (c * r * k)) * .20]); }
      const c = new T.CatmullRomCurve3(ring.slice(0, 40).map(q => new T.Vector3(...q)), true), tm = new T.Mesh(new T.TubeGeometry(c, 60, .15, 7, true), fm); tm.castShadow = true; g.add(tm);
      const lv = [cx, y, z - .08], li = []; ring.slice(0, 40).forEach(q => lv.push(...q)); for (let i = 0; i < 40; i++) li.push(0, i + 1, (i + 1) % 40 + 1); const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(lv, 3)); lg.setIndex(li); lg.computeVertexNormals(); const lm = new T.Mesh(lg, lens); lm.renderOrder = 3; g.add(lm);
      const ox = cx + sg * r * 1.03, oz = z - r * .22; g.add(tube([[ox, y + .55, oz], [sg * (m.tw + .20), y + .75, 5.4], [sg * (m.tw + .34), y + 1.0, 2.0], [sg * (m.tw + .42), y + .8, -.4], [sg * (m.tw + .1), y - 1.2, -2.0]], .11, fm, 24));
    }
    g.add(tube([[-(Math.abs(m.ex[1]) - r * .99), m.ey - .1, zf - .16], [0, m.ey + .28, zf + .12], [Math.abs(m.ex[0]) - r * .99, m.ey - .1, zf - .16]], .14, fm, 12));
  } else { // спортни
    const c2 = R.pick([['#1a1c22', '#ff7a1a'], ['#f4f4f4', '#2aa8ff'], ['#15161c', '#22e39a'], ['#e61f3c', '#8a4dff']]), fm = mat('sp' + c2[0], () => std({ color: c2[0], roughness: .35, metalness: .1 })), lm = mat('sl' + c2[1], () => { const q = std({ color: c2[1], roughness: .07, metalness: .95, envMapIntensity: 1.5, side: T.DoubleSide }); return q; });
    const W = m.tw + .55, zf = Math.max(m.bridge + .42, m.brow + .35), n = 48, rows = 6, v = [], ix = []; const at = (t, k) => { const a = lerp(-1.18, 1.18, t), x = Math.sin(a) * W / Math.sin(1.18), z = zf - (1 - Math.cos(a)) * (zf - 3.4) / (1 - Math.cos(1.18)), ax = Math.abs(x), nose = Math.exp(-(x * x) / 1.2) * 1.6, top = m.ey + 1.75 - Math.pow(ax / W, 3) * .7, bot = m.ey - 2.25 + nose + Math.pow(ax / W, 2.2) * 2.0; return [x, lerp(bot, top, k), z + Math.sin(k * Math.PI) * .28]; };
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= n; i++) v.push(...at(i / n, j / rows)); for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const q = j * (n + 1) + i; ix.push(q, q + 1, q + n + 1, q + 1, q + n + 2, q + n + 1); } const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(v, 3)); G.setIndex(ix); G.computeVertexNormals(); const L = new T.Mesh(G, lm); L.castShadow = true; g.add(L);
    const top = []; for (let i = 0; i <= 24; i++) { const q = at(i / 24, 1); top.push([q[0], q[1] + .08, q[2]]); } g.add(tube(top, .17, fm, 48)); for (const s of [-1, 1]) g.add(tube([[s * W, m.ey + 1.0, 3.5], [s * (m.tw + .55), m.ey + .9, 1.2], [s * (m.tw + .4), m.ey + .1, -1.4], [s * (m.tw + .1), m.ey - 1.6, -2.4]], .16, fm, 20));
  }
}
function band(P, g) {
  const h = PP.D.h, p = P.hb.p, N = PP.H.nSkin || h.n, n = 72, r = new Float32Array(n), cz = .4, R = Z.rng((P.look.seed || 1) ^ 991), yc = z => 170.6 + (z - 9) * .10; for (let i = 0; i < N; i++) { if (h.part[i]) continue; const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2]; if (Math.abs(y - yc(z)) > 1.5) continue; const a = Math.atan2(x, z - cz), q = Math.hypot(x, z - cz), k = Math.round(a / Z.TAU * n); for (let d = -3; d <= 3; d++) { const j = ((k + d) % n + n) % n; r[j] = Math.max(r[j], q - Math.abs(d) * .02); } }
  for (let it = 0; it < 6; it++) { const o = r.slice(); for (let i = 0; i < n; i++) r[i] = Math.max(o[i] * .5 + (o[(i + 1) % n] + o[(i + n - 1) % n]) * .25, 6); } const v = [], ix = [], prof = [[-1.55, .22], [-1.45, .46], [-.7, .58], [.7, .58], [1.45, .46], [1.55, .22]]; for (const [dy, off] of prof) for (let i = 0; i <= n; i++) { const a = i / n * Z.TAU, q = r[i % n] + off, x = Math.sin(a) * q, z = Math.cos(a) * q + cz; v.push(x, yc(z) + dy, z); } const s = n + 1; for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < n; i++) { const q = j * s + i; ix.push(q, q + 1, q + s, q + 1, q + s + 1, q + s); }
  const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(v, 3)); G.setIndex(ix); G.computeVertexNormals(); const c = R.pick(['#f2f2f2', '#15171d', '#e61f3c', '#1d6fe0', '#ffcf2e', '#17b26a']); const o = new T.Mesh(G, mat('bd' + c, () => std({ color: c, roughness: .95, envMapIntensity: .3, side: T.DoubleSide }))); o.castShadow = o.receiveShadow = true; g.add(o);
}
PP.dropGear = P => { if (!P.acc) return; P.acc.traverse(o => o.geometry && o.geometry.dispose()); P.acc.removeFromParent(); P.acc = null; };
PP.accessories = P => {
  T = Z.THREE; PP.dropGear(P); const L = P.look; if (!L.glasses && !L.band) return; const g = new T.Group(); g.matrixAutoUpdate = false;
  if (L.glasses) glasses(P, g, L.glasses); if (L.band) band(P, g); g.traverse(o => { o.frustumCulled = false; }); P.root.add(g); P.acc = g;
};

/* ---------- портрети ---------- */
const Po = Z.Portraits = {}; let sc, cam, rt, out, q2, sc2, cm2;
function init() {
  T = Z.THREE; sc = new T.Scene(); cam = new T.PerspectiveCamera(19, 1, .1, 20); const D = (c, i, x, y, z) => { const l = new T.DirectionalLight(c, i); l.position.set(x, y, z); sc.add(l, l.target); l.target.position.set(0, 1.5, 0); return l; };
  D('#fff0dc', 3.1, -1.5, 3.0, 3.0); D('#9fbcff', .75, 2.4, 1.6, 2.4); D('#7fb0ff', 2.6, -2.2, 2.6, -2.6); D('#ffb09a', 2.0, 2.4, 2.4, -2.4); sc.add(new T.HemisphereLight('#a9bcf0', '#3a3230', .55));
  rt = new T.WebGLRenderTarget(320, 320, { type: T.HalfFloatType, samples: 4 }); out = new T.WebGLRenderTarget(320, 320, { depthBuffer: false });
  q2 = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, blending: T.NoBlending, uniforms: { t: { value: null } }, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'varying vec2 v; uniform sampler2D t; vec3 aces(vec3 v){ const mat3 A=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777), B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); v=A*v; vec3 a=v*(v+.0245786)-.000090537, c=v*(.983729*v+.4329510)+.238081; return clamp(B*(a/c),0.,1.); } void main(){ vec4 p=texture2D(t,v); float a=clamp(p.a,0.,1.); vec3 c=p.rgb/max(a,.02); c=aces(c); c=mix(c*12.92,1.055*pow(max(c,vec3(.0001)),vec3(1./2.4))-.055,step(.0031308,c)); gl_FragColor=vec4(c,a); }' })); q2.frustumCulled = false; sc2 = new T.Scene(); sc2.add(q2); cm2 = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
}
const FACES = ['smile', 'smirk', 'proud', 'grin', 'smile', 'calm'];
/* снимка с прозрачен фон; person остава в сцената си */
Po.shoot = (P, o = {}) => {
  if (!sc) init(); const gl = Z.Render.gl, S = o.size || 256, W = Z.World && Z.World.scene; sc.environment = W ? W.environment : null; const parent = P.root.parent, r = P.root, keep = { p: r.position.clone(), y: r.rotation.y, v: r.visible, k: P.kitT, e: P.ex.slice(), eye: P.eye.slice(), w: P.bu.uKitP.value.w }; sc.add(r); r.visible = true;
  const rg = Z.rng(P.look.seed || 1), a = new Z.Motion.Actor(P); a.yaw = o.yaw === undefined ? (rg() < .5 ? -1 : 1) * rg.range(.08, .30) : o.yaw; a.r = Z.rng(5); a.blinkT = 99; a.setFace(Z.Motion.FACES[o.face || rg.pick(FACES)], 60); a.lookAt([0, 1.66, 3]); a.lookW = 1; if (o.kit !== undefined) P.kitT = o.kit; P.bu.uKitP.value.w = 0; for (let i = 0; i < 26; i++) a.tick(.05, i * 50); a.sac = [0, 0, 9];
  if (rt.width !== S * 2 || out.width !== S) { rt.setSize(S * 2, S * 2); out.setSize(S, S); } const hy = P.scale * (o.cy || 163.5), d = 1.62 * (o.zoom || 1); cam.position.set(0, hy + .02, d); cam.lookAt(0, hy - .025, 0); cam.updateMatrixWorld(); sc.updateMatrixWorld(true);
  const old = gl.getRenderTarget(), cc = new T.Color(), ca = gl.getClearAlpha(); gl.getClearColor(cc); gl.setClearColor(0, 0); const sh = gl.shadowMap.enabled, au = gl.shadowMap.autoUpdate; gl.shadowMap.autoUpdate = false; gl.setRenderTarget(rt); gl.clear(); gl.render(sc, cam); q2.material.uniforms.t.value = rt.texture; gl.setRenderTarget(out); gl.clear(); gl.render(sc2, cm2); gl.shadowMap.autoUpdate = au; gl.shadowMap.enabled = sh;
  const b = new Uint8Array(S * S * 4); gl.readRenderTargetPixels(out, 0, 0, S, S, b); gl.setRenderTarget(old); gl.setClearColor(cc, ca); const c = o.canvas || Z.canvas(S, S); c.width = c.height = S; const x = c.getContext('2d'), im = x.createImageData(S, S); for (let y = 0; y < S; y++) im.data.set(b.subarray((S - 1 - y) * S * 4, (S - y) * S * 4), y * S * 4); x.putImageData(im, 0, 0);
  if (parent) parent.add(r); else r.removeFromParent(); r.position.copy(keep.p); r.rotation.y = keep.y; r.visible = keep.v; P.kitT = keep.k; P.bu.uKitP.value.w = keep.w; P.ex.set(keep.e); P.eye = keep.eye; return c;
};
})();
