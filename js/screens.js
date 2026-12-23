/* Графика за екраните на сцената: LED стена и таблата с отборите. */
(function () {
'use strict';
const Z = window.Z, C = Z.Screens = {};
const F = (w, s) => `${w} ${s}px Oswald, sans-serif`;
const fit = (x, t, w, s, wt = 700) => { x.font = F(wt, s); const m = x.measureText(t).width; if (m > w) x.font = F(wt, s * w / m); };
const rr = (x, a, b, w, h, r) => { x.beginPath(); x.roundRect(a, b, w, h, r); };
C.col = ['#4da3ff', '#ff3350']; C.dark = ['#071a38', '#36070f'];
/* табло на отбор: списък с лица */
C.team = (s, o) => {
  const S = Z.World.G.scr[s], x = S.x, W = S.c.width, H = S.c.height, c = C.col[s], n = Math.max(1, o.total); const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, s ? '#7a1424' : '#154a94'); g.addColorStop(1, s ? '#2c0810' : '#081c40'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.save(); x.globalAlpha = .10; x.fillStyle = c; for (let i = -6; i < 16; i++) { x.beginPath(); x.moveTo(i * 90, H); x.lineTo(i * 90 + 260, 0); x.lineTo(i * 90 + 300, 0); x.lineTo(i * 90 + 40, H); x.fill(); } x.restore();
  x.fillStyle = c; x.fillRect(0, 0, W, 150); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = s ? '#fff' : '#04132b'; fit(x, o.title.toUpperCase(), W - 60, 86); x.fillText(o.title.toUpperCase(), W / 2, 82);
  const top = 178, rh = Math.min(96, (H - top - 24) / n), fs = rh * .52; for (let i = 0; i < n; i++) {
    const y = top + i * rh, p = o.list[i], hot = p && o.hot === i ? o.hotK : 0; rr(x, 24, y, W - 48, rh - 10, 14); x.fillStyle = p ? (s ? 'rgba(255,90,115,.42)' : 'rgba(110,185,255,.42)') : 'rgba(255,255,255,.10)'; x.fill(); if (hot > 0) { x.globalAlpha = hot; x.fillStyle = '#fff'; x.fill(); x.globalAlpha = 1; }
    x.textAlign = 'center'; x.fillStyle = p ? c : 'rgba(255,255,255,.25)'; x.font = F(700, fs * .82); x.fillText(p && p.num ? p.num : i + 1, 66, y + (rh - 10) / 2 + 2); const ps = rh - 18; if (p && p.pic) { x.save(); rr(x, 106, y + 4, ps, ps, 10); x.clip(); x.drawImage(p.pic, 106, y + 4, ps, ps); x.restore(); }
    x.textAlign = 'left'; x.fillStyle = p ? '#fff' : 'rgba(255,255,255,.18)'; if (p) { fit(x, p.name.toUpperCase(), W - 106 - ps - 90, fs, 600); x.fillText(p.name.toUpperCase(), 106 + ps + 20, y + (rh - 10) / 2 + 2); if (p.star) { x.fillStyle = '#ffc64a'; x.font = F(700, fs * .7); x.textAlign = 'right'; x.fillText('★', W - 44, y + (rh - 10) / 2 + 2); } } else { x.font = F(500, fs * .8); x.fillText('· · ·', 122, y + (rh - 10) / 2); }
  } S.dirty();
};
/* LED стена: режими title | name | vs | mix | count | final */
C.wall = (m, t, o = {}) => {
  const S = Z.World.G.wall, x = S.x, W = S.c.width, H = S.c.height, a = o.a === undefined ? 1 : o.a; x.globalAlpha = 1; const tint = o.team === 0 ? [C.dark[0], '#0b3b86'] : o.team === 1 ? [C.dark[1], '#8a1026'] : ['#050a1c', '#17307a']; const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, tint[0]); g.addColorStop(.5, tint[1]); g.addColorStop(1, tint[0]); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.save(); x.globalCompositeOperation = 'lighter'; for (let i = 0; i < 9; i++) { const p = ((t * (.05 + i * .006) + i * .137) % 1.3) - .15; x.globalAlpha = .10; x.fillStyle = o.team === 0 ? '#4da3ff' : o.team === 1 ? '#ff4a66' : i % 2 ? '#4da3ff' : '#ff5068'; x.beginPath(); const X = p * W; x.moveTo(X, H); x.lineTo(X + 210, 0); x.lineTo(X + 270, 0); x.lineTo(X + 60, H); x.fill(); } x.restore();
  x.save(); x.globalAlpha = .55; x.strokeStyle = 'rgba(255,255,255,.10)'; x.lineWidth = 2; const R0 = (t * 60) % 120; for (let r = R0; r < W * .7; r += 120) { x.beginPath(); x.arc(W / 2, H * 1.15, r, Math.PI, Math.PI * 2); x.stroke(); } x.restore(); x.textAlign = 'center'; x.textBaseline = 'middle';
  if (m === 'title') { x.shadowColor = 'rgba(255,190,70,.9)'; x.shadowBlur = 46; const gg = x.createLinearGradient(0, H * .2, 0, H * .7); gg.addColorStop(0, '#fff7dc'); gg.addColorStop(.55, '#ffcb54'); gg.addColorStop(1, '#c9861a'); x.fillStyle = gg; x.font = F(700, 250); x.save(); x.letterSpacing = '26px'; x.fillText('ЖРЕБИЙ', W / 2 + 12, H * .45); x.restore(); x.shadowBlur = 0; x.fillStyle = '#dfe8ff'; fit(x, o.sub || '', W - 160, 56, 500); x.fillText(o.sub || '', W / 2, H * .80); }
  else if (m === 'name') { const p = o.pic, ps = H * .80; if (p) { x.save(); rr(x, 70, H * .10, ps, ps, 26); x.clip(); x.drawImage(p, 70, H * .10, ps, ps); x.restore(); x.lineWidth = 8; x.strokeStyle = o.team === undefined ? '#ffc64a' : C.col[o.team]; rr(x, 70, H * .10, ps, ps, 26); x.stroke(); } const L = p ? 70 + ps + 50 : 60; x.textAlign = 'left'; x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 20; x.fillStyle = '#fff'; fit(x, o.name.toUpperCase(), W - L - 60, 210); x.fillText(o.name.toUpperCase(), L, H * .42); x.fillStyle = o.team === undefined ? '#ffc64a' : C.col[o.team]; fit(x, o.sub || '', W - L - 60, 74, 600); x.fillText(o.sub || '', L, H * .74); x.shadowBlur = 0; }
  else if (m === 'mystery') { const k = .75 + .25 * Math.sin(t * 7); x.shadowColor = '#fff'; x.shadowBlur = 60 * k; x.fillStyle = `rgba(255,255,255,${.6 + .4 * k})`; x.font = F(700, 420 * (.94 + .06 * k)); x.fillText('?', W / 2, H * .52); x.shadowBlur = 0; }
  else if (m === 'vs') { x.font = F(700, 150); x.fillStyle = C.col[0]; x.textAlign = 'right'; fit(x, o.a0.toUpperCase(), W * .39, 150); x.fillText(o.a0.toUpperCase(), W * .43, H * .5); x.textAlign = 'left'; x.fillStyle = C.col[1]; fit(x, o.b0.toUpperCase(), W * .39, 150); x.fillText(o.b0.toUpperCase(), W * .57, H * .5); x.textAlign = 'center'; x.fillStyle = '#ffc64a'; x.font = F(700, 90); x.fillText('VS', W / 2, H * .5); }
  else if (m === 'split') { for (const s of [0, 1]) { const x0 = s ? W / 2 : 0, gg = x.createLinearGradient(x0, 0, x0 + W / 2, H); gg.addColorStop(0, s ? '#8a1026' : '#0a2550'); gg.addColorStop(1, s ? '#3a0710' : '#1650a8'); x.fillStyle = gg; x.fillRect(x0, 0, W / 2, H); const p = s ? o.picR : o.picL, ps = H * .86; if (p) x.drawImage(p, x0 + W / 4 - ps / 2, H * .02, ps, ps); x.fillStyle = C.col[s]; x.fillRect(x0, H * .76, W / 2, H * .24); x.fillStyle = s ? '#fff' : '#04132b'; const n = (s ? o.R : o.L).name.toUpperCase(); fit(x, n, W / 2 - 60, 110); x.fillText(n, x0 + W / 4, H * .885); } }
  if (o.wipe > 0) { x.fillStyle = `rgba(255,255,255,${o.wipe})`; x.fillRect(0, 0, W, H); } S.dirty();
};
})();
