/* Старт, главен цикъл, качество. */
(async function () {
'use strict';
const Z = window.Z, R = Z.Render, W = Z.World, D = Z.Show, U = Z.UI, A = Z.Audio, M = Z.Main = {}; let T, S, cam, last = 0, on = false;
U.restore();
const size = () => { const w = innerWidth, h = innerHeight; R.resize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); U.resize(); };
M.paint = () => R.render(S, cam, D.t);
/* една снимка с точен размер, независимо от екрана */
M.photo = (w, h, shot) => { const C = D.cam, keep = { shot: C.shot, from: C.from, t: C.t, sm: C.sm, n: [C.offX, C.offY, C.visW, C.visH, C.offXTo, C.offYTo, C.visWTo, C.visHTo] }, p = D.paused; C.offX = C.offY = C.offXTo = C.offYTo = 0; C.visW = C.visH = C.visWTo = C.visHTo = 1; R.resize(w, h, true); cam.aspect = w / h; C.shot = shot; C.from = null; C.t = 0; C.sm = {}; D.paused = true; D.update(0); M.paint(); const c = Z.canvas(R.w, R.h); c.getContext('2d').drawImage(R.gl.domElement, 0, 0); D.paused = p; [C.offX, C.offY, C.visW, C.visH, C.offXTo, C.offYTo, C.visWTo, C.visHTo] = keep.n; C.shot = keep.shot; C.from = keep.from; C.t = keep.t; C.sm = keep.sm; size(); D.update(0); M.paint(); return c; };
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.06, (now - last) / 1000 || .016); last = now; if (!on) return;
  D.update(dt); U.update(dt); A.update(dt); R.auto(dt, U.S.gfx === 'auto' && D.t > 1.5, M.paint);
}
try {
  if (!window.WebGL2RenderingContext) throw new Error('nogl'); U.load(.06); T = await Z.loadThree().catch(() => { throw new Error('net'); });
  const lv = U.S.gfx === 'auto' ? R.guess() : +U.S.gfx; R.init(document.getElementById('c'), lv); U.load(.14, 'Палим прожекторите…'); await Promise.race([Promise.all([document.fonts.load('700 40px Oswald', 'Жребий'), document.fonts.load('600 40px Oswald', 'Жребий')]).catch(() => {}), Z.wait(3500)]);
  await Z.People.load({ low: R.Q.low }, p => U.load(.16 + p * .6, p > .4 ? 'Играчите излизат от съблекалнята…' : undefined)); Z.Motion.init(); U.load(.80, 'Публиката сяда по местата…'); await Z.wait(20);
  S = new T.Scene(); cam = new T.PerspectiveCamera(32, innerWidth / innerHeight, .08, 300); W.build(S, R.Q); R.exposure = 1.12; R.pre = [(g, s, c) => W.reflect(g, s, c), (g, s) => { if (W.live.on) W.renderLive(g, s); }]; D.init(S, cam); W.onHit = v => A.hit1(v); W.onBoom = () => A.sfx('boom', .6); W.onFlame = () => A.sfx('flame', .8);
  R.onscale = size; R.onfeature = (n, v) => { if (n === 'refl') W.G.stu.uR.value = v ? 1 : 0; }; addEventListener('resize', size); D.setCaps(['Меси', 'Роналдо'], D.CAPLOOK); D.setup(); U.init(); size(); while (D.makeQ.length) { D.flush(); if (D.makeQ.length % 3 === 0) { U.load(.82 + .14 * (1 - D.makeQ.length / 16)); await Z.wait(0); } }
  /* всичко скрито се рисува веднъж сега, за да не насича по средата на жребия */
  { const G = W.G, L = [G.slip, G.coin, ...G.half, ...G.conf.map(c => c.o), ...G.flames], v = L.map(o => o.visible); D.update(.016); L.forEach(o => { o.visible = true; }); G.fwU.o.value.forEach(o => { o.w = .4; }); M.paint(); L.forEach((o, i) => { o.visible = v[i]; }); G.fwU.o.value.forEach(o => { o.w = 99; }); D.caps.forEach(c => D.pic(c)); }
  D.update(.016); M.paint(); U.load(.98); await Z.wait(30); D.update(.016); M.paint(); on = true; last = performance.now(); requestAnimationFrame(frame); U.load(1); A.load(R.Q.low);
  R.gl.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); on = false; U.fail('Видеокартата спря да отговаря. Презареди страницата.'); });
} catch (e) {
  console.error(e); U.fail(e.message === 'net' ? 'Няма връзка с интернет или нещо я спира. Провери мрежата и презареди страницата.' : e.message === 'nogl' ? 'Този браузър не поддържа нужната 3D графика (WebGL 2). Обнови го или пробвай с Chrome.' : 'Нещо се обърка при зареждането. Презареди страницата. (' + e.message + ')');
}
})();
