/* Рендер: HDR с MSAA, дълбочина на фокуса, сияние, цветова обработка. Нива на качество според устройството. */
(function () {
'use strict';
const Z = window.Z, { clamp, lerp } = Z, R = Z.Render = {};
const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
let T, gl, quad, cam0, sc0, rt = {}, mats = {}, W = 0, H = 0;
const Q = R.Q = { level: 2 };
R.levels = [
  { name: 'ниско', dpr: 1.5, msaa: 2, dof: 0, refl: 0, shadow: 1024, crowd: 1500, grass: 0, hero: 0, low: true, bloom: 4 },
  { name: 'средно', dpr: 1.25, msaa: 4, dof: 1, refl: 0, shadow: 2048, crowd: 4200, grass: 9000, hero: 1, low: false, bloom: 5 },
  { name: 'високо', dpr: 1.75, msaa: 4, dof: 1, refl: 1, shadow: 2048, crowd: 7500, grass: 26000, hero: 1, low: false, bloom: 6 }
];
R.guess = () => {
  const ua = navigator.userAgent, mob = /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (navigator.maxTouchPoints > 2 && Math.min(screen.width, screen.height) < 900); let l = mob ? 0 : 2;
  try { const g = document.createElement('canvas').getContext('webgl2'); const e = g.getExtension('WEBGL_debug_renderer_info'), n = e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; if (/SwiftShader|llvmpipe|Basic Render/i.test(n)) l = 0; else if (!mob && /Intel|UHD|Iris|Radeon\(TM\) Graphics|Vega/i.test(n) && !/Arc/i.test(n)) l = 1; R.gpu = n; g.getExtension('WEBGL_lose_context')?.loseContext(); } catch (e) { l = 0; }
  return l;
};
R.init = (canvas, level) => {
  T = Z.THREE; Q.level = level; Object.assign(Q, R.levels[level]);
  gl = R.gl = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false, alpha: false }); gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap; gl.shadowMap.autoUpdate = true; gl.toneMapping = T.NoToneMapping; gl.info.autoReset = false; gl.setClearColor(0x05070f, 1);
  gl.debug.onShaderError = (g, p, vs, fs) => { const L = s => { const e = g.getShaderInfoLog(s); if (!e) return ''; const src = g.getShaderSource(s).split('\n'), m = [...e.matchAll(/ERROR: 0:(\d+)/g)].slice(0, 2).map(q => +q[1]); return e.slice(0, 400) + '\n' + m.map(n => src.slice(Math.max(0, n - 3), n + 1).join('\n')).join('\n--\n'); }; R.err = (R.err || '') + L(vs) + L(fs); console.error('Шейдър:', R.err); };
  cam0 = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); sc0 = new T.Scene(); quad = new T.Mesh(new T.PlaneGeometry(2, 2)); quad.frustumCulled = false; sc0.add(quad);
  const M = (fs, u, o = {}) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false, ...o });
  mats.down = M('varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float first; vec3 s(vec2 o){ vec3 c=texture2D(t,vUv+o*px).rgb; return min(c,vec3(60.)); } float kw(vec3 c){ return 1./(1.+max(c.r,max(c.g,c.b))); } void main(){ vec3 a=s(vec2(-2,2)),b=s(vec2(0,2)),c=s(vec2(2,2)),d=s(vec2(-2,0)),e=s(vec2(0)),f=s(vec2(2,0)),g=s(vec2(-2,-2)),h=s(vec2(0,-2)),i=s(vec2(2,-2)),j=s(vec2(-1,1)),k=s(vec2(1,1)),l=s(vec2(-1,-1)),m=s(vec2(1,-1)); vec3 o; if(first>.5){ vec3 g0=(a+b+d+e)*.25,g1=(b+c+e+f)*.25,g2=(d+e+g+h)*.25,g3=(e+f+h+i)*.25,g4=(j+k+l+m)*.25; float w0=kw(g0)*.125,w1=kw(g1)*.125,w2=kw(g2)*.125,w3=kw(g3)*.125,w4=kw(g4)*.5; o=(g0*w0+g1*w1+g2*w2+g3*w3+g4*w4)/(w0+w1+w2+w3+w4); vec3 q=max(o-.82,0.); o=q/(1.+q*.10)*1.05; } else o=e*.125+(a+c+g+i)*.03125+(b+d+f+h)*.0625+(j+k+l+m)*.125; gl_FragColor=vec4(o,1.); }', { t: { value: null }, px: { value: new T.Vector2() }, first: { value: 0 } });
  mats.up = M('varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float k; vec3 s(vec2 o){ return texture2D(t,vUv+o*px).rgb; } void main(){ vec3 o=s(vec2(0))*4.+(s(vec2(1,0))+s(vec2(-1,0))+s(vec2(0,1))+s(vec2(0,-1)))*2.+s(vec2(1,1))+s(vec2(-1,1))+s(vec2(1,-1))+s(vec2(-1,-1)); gl_FragColor=vec4(o/16.*k,1.); }', { t: { value: null }, px: { value: new T.Vector2() }, k: { value: 1 } }, { blending: T.AdditiveBlending, transparent: true });
  mats.dof = M(`varying vec2 vUv; uniform sampler2D t,td; uniform vec2 px; uniform float n,f,fo,ap,mx,rg;
    float vz(float d){ return n*f/(f-d*(f-n)); } float coc(float z){ float d=z-fo; d=sign(d)*max(0.,abs(d)-rg); return clamp(d/z*ap,-1.,1.)*mx; }
    void main(){ float z=vz(texture2D(td,vUv).r), c0=coc(z); vec3 col=texture2D(t,vUv).rgb; float tot=1.; float ac=abs(c0); vec3 acc=col; float rad=1.;
      float ig=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831853; for(int i=0;i<44;i++){ float r=sqrt((float(i)+.5)/44.)*mx, a=float(i)*2.39996323+ig; vec2 o=vec2(cos(a),sin(a))*r*px; vec2 u=vUv+o; float zs=vz(texture2D(td,u).r), cs=coc(zs); vec3 s=min(texture2D(t,u).rgb,vec3(24.)); float cc=abs(cs); if(cs>0.&&zs>z) cc=min(cc,ac*2.); float w=smoothstep(r-1.2,r+1.2,cc); float lum=1.+max(0.,dot(s,vec3(.33))-1.)*.35; w*=lum; acc+=s*w; tot+=w; }
      gl_FragColor=vec4(acc/tot,clamp(max(ac,length(acc/tot-col)*3.)*.4,0.,1.)); }`, { t: { value: null }, td: { value: null }, px: { value: new T.Vector2() }, n: { value: .1 }, f: { value: 100 }, fo: { value: 5 }, ap: { value: 1 }, mx: { value: 14 }, rg: { value: 0 } });
  mats.dof2 = M('varying vec2 vUv; uniform sampler2D t; uniform vec2 px; void main(){ vec4 c=texture2D(t,vUv); vec4 s=c; float w=1.; for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++){ if(i==0&&j==0) continue; vec4 q=texture2D(t,vUv+vec2(float(i),float(j))*px*1.35); float k=q.a; s+=q*k; w+=k; } gl_FragColor=vec4(mix(c.rgb,s.rgb/w,c.a),1.); }', { t: { value: null }, px: { value: new T.Vector2() } });
  mats.out = M(`varying vec2 vUv; uniform sampler2D t,b; uniform float ex,bl,time,vig,gr,ca,sat,con,fade,flash; uniform vec3 tint,lift; uniform vec2 res;
    vec3 aces(vec3 v){ const mat3 A=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777), B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); v=A*v; vec3 a=v*(v+.0245786)-.000090537, c=v*(.983729*v+.4329510)+.238081; return clamp(B*(a/c),0.,1.); }
    float h(vec2 p){ p=fract(p*vec2(443.897,441.423)); p+=dot(p,p.yx+19.19); return fract((p.x+p.y)*p.x); }
    void main(){ vec2 d=vUv-.5; float r2=dot(d,d); vec3 c; if(ca>0.){ vec2 o=d*r2*ca; c=vec3(texture2D(t,vUv+o).r,texture2D(t,vUv).g,texture2D(t,vUv-o).b); } else c=texture2D(t,vUv).rgb;
      vec3 bb=texture2D(b,vUv).rgb; c=c+bb*bl; c*=ex*tint; c*=1.-vig*smoothstep(.10,.62,r2*1.25); c=aces(c*1.0); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,sat); c=(c-.5)*con+.5; c=c+lift*(1.-c)*(1.-c); c=clamp(c,0.,1.); c*=fade; c=mix(c*12.92,1.055*pow(max(c,vec3(.0001)),vec3(1./2.4))-.055,step(.0031308,c)); c=mix(c,vec3(1.),flash); c+=(h(vUv*res*.5+fract(time)*61.)-.5)*gr; gl_FragColor=vec4(c,1.); }`,
    { t: { value: null }, b: { value: null }, ex: { value: 1 }, bl: { value: .5 }, time: { value: 0 }, vig: { value: .38 }, gr: { value: .022 }, ca: { value: 0 }, sat: { value: 1.08 }, con: { value: 1.05 }, fade: { value: 1 }, flash: { value: 0 }, tint: { value: new T.Vector3(1, 1, 1) }, lift: { value: new T.Vector3(.004, .006, .014) }, res: { value: new T.Vector2() } });
  R.u = mats.out.uniforms; R.dof = { on: false, focus: 5, ap: .9, k: 0, range: 0 }; R.pre = []; R.exposure = 1;
};
const target = (w, h, o = {}) => new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, format: T.RGBAFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, generateMipmaps: false, ...o });
R.resize = (w, h, exact) => {
  const dpr = exact ? 1.25 : Math.min(window.devicePixelRatio || 1, Q.dpr), k = exact ? 1 : R.scale || 1; gl.setPixelRatio(1); W = Math.max(16, Math.round(w * dpr * k)); H = Math.max(16, Math.round(h * dpr * k)); gl.setSize(W, H, false); for (const n in rt) { const x = rt[n]; (Array.isArray(x) ? x : [x]).forEach(q => { if (q.depthTexture) q.depthTexture.dispose(); q.dispose(); }); }
  rt = {}; const dt = new T.DepthTexture(W, H, T.UnsignedIntType); rt.main = target(W, H, { depthBuffer: true, samples: Q.msaa, depthTexture: dt }); if (Q.dof) { rt.dof = target(W, H); rt.dof2 = target(W, H); } rt.b = []; let a = W >> 1, b = H >> 1; for (let i = 0; i < Q.bloom && a > 6 && b > 6; i++) { rt.b.push(target(a, b)); a >>= 1; b >>= 1; } R.w = W; R.h = H; mats.out.uniforms.res.value.set(W, H);
};
const pass = (m, t) => { quad.material = m; gl.setRenderTarget(t || null); gl.render(sc0, cam0); };
R.render = (scene, cam, time) => {
  gl.info.reset(); for (const f of R.pre) f(gl, scene, cam);
  gl.setRenderTarget(rt.main); gl.clear(); gl.render(scene, cam); let src = rt.main.texture;
  const d = R.dof; d.k += ((d.on && Q.dof ? 1 : 0) - d.k) * .12; if (rt.dof && d.k > .02) { const u = mats.dof.uniforms; u.t.value = src; u.td.value = rt.main.depthTexture; u.px.value.set(1 / W, 1 / H); u.n.value = cam.near; u.f.value = cam.far; u.fo.value = d.focus; u.ap.value = d.ap * d.k; u.mx.value = H * .0165; u.rg.value = d.range || 0; pass(mats.dof, rt.dof); const v = mats.dof2.uniforms; v.t.value = rt.dof.texture; v.px.value.set(1 / W, 1 / H); pass(mats.dof2, rt.dof2); src = rt.dof2.texture; }
  const D = mats.down.uniforms, U = mats.up.uniforms; let s = src, w = W, h = H; rt.b.forEach((t, i) => { D.t.value = s; D.px.value.set(1 / w, 1 / h); D.first.value = i ? 0 : 1; pass(mats.down, t); s = t.texture; w = t.width; h = t.height; });
  gl.autoClear = false; for (let i = rt.b.length - 1; i > 0; i--) { const t = rt.b[i]; U.t.value = t.texture; U.px.value.set(1 / t.width, 1 / t.height); U.k.value = .92; pass(mats.up, rt.b[i - 1]); } gl.autoClear = true;
  const o = mats.out.uniforms; o.t.value = src; o.b.value = rt.b[0] ? rt.b[0].texture : null; o.ex.value = R.exposure; o.time.value = time % 10; pass(mats.out, null);
};
/* Качество според реалната работа на видеокартата: от време на време мерим един кадър докрай.
   (Паузата между кадрите лъже, когато браузърът сам забавя страницата.) */
const px = new Uint8Array(4); let next = 1.2, bad = 0, good = 0, clock = 0;
R.auto = (dt, on, paint) => {
  clock += dt; if (!on || clock < next) return paint(); const g = gl.getContext(), sync = () => { gl.setRenderTarget(null); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); };
  sync(); const t = performance.now(); paint(); sync(); const ms = R.ms = performance.now() - t; next = clock + (clock < 25 ? 1.1 : 4); if (ms > 19) { bad++; good = 0; } else { bad = 0; good = ms < 8 ? good + 1 : 0; }
  if (bad >= 2) { bad = 0; const k = R.scale || 1; if (Q.refl) { Q.refl = 0; R.onfeature && R.onfeature('refl', false); } else if (k > .75) { R.scale = k * .85; R.onscale(); } else if (Q.dof && ms > 26) { Q.dof = 0; R.dof.k = 0; } else if (k > .5) { R.scale = k * .85; R.onscale(); } }
  else if (good >= 6 && (R.scale || 1) < 1) { good = 0; R.scale = Math.min(1, R.scale / .9); R.onscale(); }
};
})();
