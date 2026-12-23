/* Герои: лице от „гени“, мимики, очи, коса, екип. Всичко се сглобява от assets/people.* */
(function () {
'use strict';
const Z = window.Z, { clamp, lerp, sst } = Z;
const PP = Z.People = { ready: false };
let T, H, buf, D = {}, tex = {}, morph = null;
const MO = 14, MW = 2048;

function arr(n) {
  const h = H.arrays[n]; if (!h) throw new Error('няма масив ' + n);
  const C = { f4: Float32Array, i2: Int16Array, u2: Uint16Array, u1: Uint8Array, i1: Int8Array }[h.k];
  const a = new C(buf, h.o, h.n); if (h.s === undefined) return a;
  const f = new Float32Array(h.n), s = h.s; for (let i = 0; i < h.n; i++) f[i] = a[i] * s; return f;
}
const raw = n => { const h = H.arrays[n]; return new ({ f4: Float32Array, i2: Int16Array, u2: Uint16Array, u1: Uint8Array, i1: Int8Array }[h.k])(buf, h.o, h.n); };

function normals(p, idx, out) {
  out.fill(0);
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    out[a] += x; out[a + 1] += y; out[a + 2] += z; out[b] += x; out[b + 1] += y; out[b + 2] += z; out[c] += x; out[c + 1] += y; out[c + 2] += z;
  }
  for (let i = 0; i < out.length; i += 3) { const l = Math.hypot(out[i], out[i + 1], out[i + 2]) || 1; out[i] /= l; out[i + 1] /= l; out[i + 2] /= l; }
  return out;
}
const expand = (u, src, n) => { const o = new u.constructor(src.length * n); for (let i = 0; i < src.length; i++) for (let k = 0; k < n; k++) o[i * n + k] = u[src[i] * n + k]; return o; };

/* ================= зареждане ================= */
PP.load = async (q = {}, onp = () => {}) => {
  T = Z.THREE; const low = !!q.low, sfx = low ? '_m' : '';
  const [h, b] = await Promise.all([Z.getJSON('people.json'), Z.getGz('people.bin.gz').then(x => (onp(.45), x))]);
  H = PP.H = h; buf = b;
  const an = low ? 4 : 8;
  const names = [['faceD', 'head_d' + sfx, 1], ['faceN', 'head_n' + sfx, 0], ['mask', 'head_m', 0], ['brow', 'brows', 0], ['bodyD', 'body_d' + sfx, 1], ['bodyN', 'body_n' + sfx, 0], ['hair', 'hair' + sfx, 0]];
  let k = 0; await Promise.all(names.map(async ([n, f, s]) => { tex[n] = await Z.getTexture(f + '.webp', { srgb: !!s, aniso: an }); onp(.45 + .5 * (++k / names.length)); }));
  D.h = { p: arr('h.p'), gen: arr('h.gen'), ex: arr('h.ex'), bd: arr('h.bd'), wi: raw('h.wi'), ww: raw('h.ww'), col: raw('h.col'), part: raw('h.part'), lid: raw('h.lid'), msk: raw('h.msk'), src: raw('h.src'), uv: arr('h.uv'), idx: raw('h.idx'), ev: arr('h.ev') };
  D.h.n = D.h.p.length / 3; D.h.uidx = Uint16Array.from(D.h.idx, i => D.h.src[i]);
  D.body = [0, 1].map(l => { const p = 'b' + l + '.'; const o = { p: arr(p + 'p'), part: raw(p + 'part'), wi: raw(p + 'wi'), ww: raw(p + 'ww'), src: raw(p + 'src'), uv: arr(p + 'uv'), idx: raw(p + 'idx') }; o.uidx = Uint16Array.from(o.idx, i => o.src[i]); return o; });
  D.hair = {}; for (const n of H.hair) { const p = 'hair.' + n + '.'; D.hair[n] = { p: arr(p + 'p'), n: raw(p + 'n'), uv: arr(p + 'uv'), ao: raw(p + 'ao'), rnd: raw(p + 'rnd'), v: raw(p + 'v'), t: raw(p + 't'), I: raw(p + 'I'), w: arr(p + 'w'), ref: H.arrays[p + 'p'].ref }; }
  D.skel = { names: H.joints, parents: H.parents, bind: raw('sk.bind'), t: raw('sk.t'), r: raw('sk.r') };
  D.clips = {}; for (const c in H.clips) D.clips[c] = { ...H.clips[c], q: arr('cl.' + c + '.q'), h: raw('cl.' + c + '.h') };
  PP.D = D; PP.tex = tex; PP.low = low;
  buildMorph(); PP.ready = true; onp(1);
};

/* мимиките за всички (глава, мигли, бради) в една текстура */
const MORPHS = 20;
function buildMorph() {
  const h = D.h, n = h.n, E = H.expr.length; let VT = n; const at = PP.midAt = {};
  for (const k of ['lashes', 'beard', 'beardShort', 'beardLong', 'goatee', 'mustache', 'chinstrap']) { at[k] = VT; VT += D.hair[k].p.length / 3; }
  const total = MORPHS * (VT + n), hgt = Math.ceil(total / MW), data = new Uint16Array(MW * hgt * 4), hf = T.DataUtils.toHalfFloat;
  const put = (i, x, y, z) => { if (x || y || z) { i *= 4; data[i] = hf(x); data[i + 1] = hf(y); data[i + 2] = hf(z); } };
  const n0 = normals(h.p, h.uidx, new Float32Array(n * 3)), q = new Float32Array(n * 3), n1 = new Float32Array(n * 3), lx = arr('lash.ex'), LN = D.hair.lashes.p.length / 3;
  for (let m = 0; m < MORPHS; m++) {
    const src = m < E ? h.ex.subarray(m * n * 3, (m + 1) * n * 3) : null, bd = m >= E ? h.bd.subarray((m - E) * H.nSkin * 3, (m - E + 1) * H.nSkin * 3) : null;
    const d = i => src ? src[i] : i < bd.length ? bd[i] : 0;
    for (let i = 0; i < n * 3; i++) q[i] = h.p[i] + d(i);
    normals(q, h.uidx, n1);
    for (let v = 0; v < n; v++) { const i = v * 3; put(m * VT + v, d(i), d(i + 1), d(i + 2)); put(MORPHS * VT + m * n + v, n1[i] - n0[i], n1[i + 1] - n0[i + 1], n1[i + 2] - n0[i + 2]); }
    for (const k in at) {
      const s = D.hair[k], N = s.p.length / 3, li = k === 'lashes' ? { 14: 0, 15: 1, 16: 2, 17: 3 }[m] : undefined;
      for (let v = 0; v < N; v++) {
        if (li !== undefined) { const o = (li * LN + v) * 3; put(m * VT + at[k] + v, lx[o], lx[o + 1], lx[o + 2]); continue; }
        let x = 0, y = 0, z = 0; for (let c = 0; c < 4; c++) { const w = s.w[v * 4 + c], i = s.I[v * 4 + c] * 3; x += w * d(i); y += w * d(i + 1); z += w * d(i + 2); }
        put(m * VT + at[k] + v, x, y, z);
      }
    }
  }
  morph = new T.DataTexture(data, MW, hgt, T.RGBAFormat, T.HalfFloatType); morph.needsUpdate = true; morph.minFilter = morph.magFilter = T.NearestFilter; morph.generateMipmaps = false;
  PP.VT = VT; PP.EX = {}; H.expr.forEach((e, i) => PP.EX[e] = i); PP.EX.blinkL_A = E; PP.EX.blinkR_A = E + 1;
}

/* ================= външен вид ================= */
const TONES = [[1.10, 1.09, 1.10], [1.03, 1.0, .99], [.97, .90, .86], [.86, .75, .67], [.66, .53, .44], [.43, .31, .245], [.27, .185, .14]];
PP.tone = t => { const x = clamp(t, 0, 1) * (TONES.length - 1), i = Math.min(TONES.length - 2, Math.floor(x)), f = x - i; return TONES[i].map((v, k) => lerp(v, TONES[i + 1][k], f)); };
PP.HAIRCOL = { black: '#17120f', dark: '#2a1c13', brown: '#46301f', chestnut: '#5d3820', light: '#7d5a37', blond: '#b08a52', sand: '#8f7146', red: '#8a3b17', grey: '#7c7a77', white: '#b9b6b0' };
PP.EYECOL = { brown: '#4a2a14', dark: '#2a170c', hazel: '#6b4a1e', green: '#5a6b35', blue: '#4f7fa6', grey: '#76848c' };
PP.HAIRS = ['messy', 'slick', 'crew', 'big', 'quiff', 'receding', 'horseshoe', 'mohawk', 'curly', 'afro', 'long', 'mullet', 'bun', 'topknot', 'bowl', 'dreads', 'buzz', 'bald'];
PP.BEARDS = ['none', 'stubble', 'beard', 'beardShort', 'goatee', 'mustache', 'chinstrap', 'beardLong'];
const SCALP = { messy: [1, 0, .95], slick: [0, 1, .95], crew: [1, 0, .95], big: [1, 0, .95], quiff: [0, 1, .95], receding: [.0, 0, .0], horseshoe: [0, 0, 0], mohawk: [1, 0, .30], curly: [1, 0, .95], afro: [1, 0, .95], long: [1, 0, .95], mullet: [1, 0, .95], bun: [0, 1, .95], topknot: [1, 0, .42], bowl: [1, 0, .95], dreads: [1, 0, .9], buzz: [.5, .5, .62], bald: [0, 0, 0] };

/* случаен, но винаги един и същ за дадено име */
PP.randomLook = (seed, used = {}) => {
  const r = Z.rng(typeof seed === 'string' ? Z.hash(seed) : seed), g = {}, G = H ? H.genes : [];
  const pick = (list, key) => { const s = r.shuffle(list), u = used[key] || (used[key] = {}); s.sort((a, b) => (u[a] || 0) - (u[b] || 0)); const v = s[0]; u[v] = (u[v] || 0) + 1; return v; };
  for (const k of G) g[k] = clamp(r.gauss() * .85, -1.15, 1.15);
  g.A = r.range(-.35, 1.15); g.cheek = r() < .24 ? r.range(.35, .85) : r.range(-.55, .3); g.sag = Math.max(0, r.range(-.6, 1)); g.asym = r.range(-1, 1); g.hood = clamp(r.range(-.4, .9), -.3, .9); g.ears = r.range(-.4, 1.1); g.neckW = clamp(g.cheek * .5 + r.gauss() * .4, -.6, 1); g.eyeBig = r.range(-.7, .8); g.skullH = r.range(-.6, .8);
  const age = r() < .26 ? r.range(.55, 1) : r.range(0, .4);
  const tone = r() < .70 ? r.range(.08, .42) : r() < .8 ? r.range(.42, .62) : r.range(.74, .98);
  const deck = ['messy', 'messy', 'slick', 'crew', 'crew', 'big', 'quiff', 'receding', 'horseshoe', 'mohawk', 'curly', 'afro', 'long', 'mullet', 'bun', 'topknot', 'bowl', 'dreads', 'buzz', 'bald'];
  let hair = pick([...new Set(deck)], 'hair');
  let hc = tone > .7 ? r.pick(['black', 'black', 'dark']) : pick(['black', 'dark', 'dark', 'brown', 'brown', 'chestnut', 'light', 'blond', 'sand', 'red'].filter((v, i, a) => a.indexOf(v) === i), 'hc');
  if (age > .72 && r() < .7) hc = r() < .5 ? 'grey' : 'white';
  const beard = pick(PP.BEARDS, 'beard');
  return { v: 1, g, skinA: r.range(0, 1), tone, blush: r.range(.1, .9), age, hair, hc, beard, bc: r() < .8 ? hc : r.pick(['dark', 'brown']), ...(r() < .5 ? { browB: r.range(.55, 1), browA: r.range(0, .25) } : { browB: r.range(0, .3), browA: r.range(.55, 1) }), eye: tone > .7 ? r.pick(['dark', 'brown']) : pick(Object.keys(PP.EYECOL), 'eye'), fat: clamp(g.cheek * .75 + r.range(-.3, .45), 0, 1), h: r.range(-1, 1), glasses: r() < .13 ? r.pick(['round', 'sport']) : '', band: ['long', 'curly', 'dreads', 'mullet'].includes(hair) && r() < .6, shoe: r.pick(['#f2f2f2', '#111318', '#e8ff3a', '#ff5a1f', '#19d3ff', '#ff2f7d', '#ffd21f', '#1d3bff']), seed: Z.hash(String(seed)) };
};

/* ================= материали ================= */
const GLSL_VERT_PARS = `
attribute float mid; varying vec2 vHuv;
uniform highp sampler2D tMorph; uniform vec2 uMo[${MO}];
vec3 mFetch(int i){ return texelFetch(tMorph, ivec2(i % ${MW}, i / ${MW}), 0).xyz; }
`;
const RE_OLD = 'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );';
const RE_SPEC = 'reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );';
const NOISE = `
float h21(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
mat3 cTBN(vec3 eye, vec3 n, vec2 uv){ vec3 q0=dFdx(eye),q1=dFdy(eye); vec2 s0=dFdx(uv),s1=dFdy(uv); vec3 a=cross(q1,n),b=cross(n,q0); vec3 tt=a*s0.x+b*s1.x, bb=a*s0.y+b*s1.y; float d=max(dot(tt,tt),dot(bb,bb)); float sc=d==0.?0.:inversesqrt(d); return mat3(tt*sc,bb*sc,n); }
vec3 bumpN(vec3 eye, vec3 n, float h){ vec3 sx=dFdx(eye),sy=dFdy(eye); vec3 r1=cross(sy,n),r2=cross(n,sx); float det=dot(sx,r1); vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2); return normalize(abs(det)*n-g); }
`;
/* осветяване на кожа (меко преминаване с червен оттенък) и коса (блясък по кичура) */
const LIGHT_PARS = `
float gSkin=0.; vec3 gSmoothN=vec3(0.,0.,1.); float gHair=0.; vec3 gHT=vec3(0.,1.,0.); vec3 gHC=vec3(0.); float gAO=1.; float gHL=.5;
`;
function patchLights(sh) {
  let f = sh.fragmentShader;
  f = f.replace('#include <lights_physical_pars_fragment>', LIGHT_PARS + T.ShaderChunk.lights_physical_pars_fragment
    .replace(RE_SPEC, `if(gHair<.5){ ${RE_SPEC} } else { vec3 hh=normalize(directLight.direction+geometryViewDir); float th=dot(gHT,hh); float s1=sqrt(max(0.,1.-pow(th+.10,2.))), s2=sqrt(max(0.,1.-pow(th-.12,2.))); float vis=smoothstep(-.25,.45,dot(gSmoothN,directLight.direction)); reflectedLight.directSpecular += directLight.color*vis*gAO*(pow(s1,140.)*.020*(vec3(.35)+gHC*4.) + pow(s2,30.)*.085*(gHC*2.4+.006))*(.35+1.1*gHL); }`)
    .replace(RE_OLD, `if(gSkin>.0){ float nm=dot(geometryNormal,directLight.direction), ns=dot(gSmoothN,directLight.direction); vec3 w=vec3(.36,.13,.07)*gSkin; vec3 nn=mix(vec3(nm),vec3(ns),vec3(.75,.42,.25)); vec3 dif=clamp((nn+w)/(1.+w),0.,1.); reflectedLight.directDiffuse += dif*directLight.color*BRDF_Lambert(material.diffuseColor); }
    else if(gHair>.5){ float ns=dot(gSmoothN,directLight.direction); float tl=dot(gHT,directLight.direction); float k=mix(clamp(ns*.7+.3,0.,1.), sqrt(max(0.,1.-tl*tl))*smoothstep(-.4,.5,ns), .45); reflectedLight.directDiffuse += k*gAO*directLight.color*BRDF_Lambert(material.diffuseColor); }
    else { ${RE_OLD} }`));
  sh.fragmentShader = f;
}

function headMaterial(u) {
  const m = new T.MeshStandardMaterial({ roughness: .55, metalness: 0, envMapIntensity: .75 });
  m.customProgramCacheKey = () => 'zHead3'; m.userData.u = u;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + GLSL_VERT_PARS + `
      attribute float part; attribute float lid; attribute vec4 msk; attribute vec3 vcol; varying float vPart; varying vec4 vMsk; varying vec3 vCol; varying vec3 vEye;
      uniform vec4 uEyeRot; uniform vec3 uEyeC[2]; uniform float uEyeR;
      mat3 eRot(vec2 a){ float cy=cos(a.x),sy=sin(a.x),cx=cos(a.y),sx=sin(a.y); return mat3(cy,0.,-sy, 0.,1.,0., sy,0.,cy)*mat3(1.,0.,0., 0.,cx,sx, 0.,-sx,cx); }`)
      .replace('#include <beginnormal_vertex>', `vec3 objectNormal=normal; int vi=int(mid+.5);
      for(int i=0;i<${MO};i++){ if(uMo[i].y==0.) break; objectNormal+=mFetch(${MORPHS * 1}*${PP.VT}+int(uMo[i].x)*${D.h.n}+vi)*uMo[i].y; }
      int es=position.x>0.?0:1; mat3 eR=mat3(1.); if(part>.5&&part<2.5){ eR=eRot(es==0?uEyeRot.xy:uEyeRot.zw); objectNormal=eR*objectNormal; } objectNormal=normalize(objectNormal);`)
      .replace('#include <begin_vertex>', `vec3 transformed=position;
      for(int i=0;i<${MO};i++){ if(uMo[i].y==0.) break; transformed+=mFetch(int(uMo[i].x)*${PP.VT}+vi)*uMo[i].y; }
      vEye=vec3(0.); if(part>.5&&part<2.5){ vec3 d=eR*(transformed-uEyeC[es]); vEye=d/uEyeR; transformed=uEyeC[es]+d; }
      else if(lid>.5){ vec3 d=transformed-uEyeC[es]; float l=length(d); float mn=uEyeR+.05; if(l<mn) transformed=uEyeC[es]+d*(mn/l); }
      vHuv=uv; vPart=part; vMsk=msk; vCol=vcol;`);
    let f = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE + `
      varying vec2 vHuv; varying float vPart; varying vec4 vMsk; varying vec3 vCol; varying vec3 vEye;
      uniform sampler2D tFaceD,tFaceN,tMask,tBrow; uniform vec4 uSkin; uniform vec3 uTone,uLip,uBrow,uBrowC,uScalp,uHairC,uWr,uIris; uniform float uJaw,uSweat; vec3 hN; float hR; float hH;`)
      .replace('#include <map_fragment>', `
      hN=vec3(0.,0.,1.); hR=.5; hH=0.; vec3 c; vec2 hu=vHuv;
      vec2 bp=vec2((hu.x*2048.-640.)/768.,((1.-hu.y)*1536.-440.)/160.); vec2 bpx=bp*vec2(768.,160.); float bl=max(0.,.5*log2(max(dot(dFdx(bpx),dFdx(bpx)),dot(dFdy(bpx),dFdy(bpx)))+1e-8));
      vec2 uB=vec2(hu.x*.5,hu.y), uA=uB+vec2(.5,0.); vec3 cB=texture2D(tFaceD,uB).rgb,cA=texture2D(tFaceD,uA).rgb,nB=texture2D(tFaceN,uB).rgb,nA=texture2D(tFaceN,uA).rgb,mk=texture2D(tMask,uB).rgb,wr=texture2D(tMask,uA).rgb;
      if(vPart<.5){
        float sA=mix(uSkin.x,uSkin.y,vMsk.x); c=mix(cB,cA,sA); vec3 ng=mix(nB,nA,sA); hN=vec3((ng.xy*2.-1.)*1.65,1.); 
        c*=mix(vec3(1.),vec3(1.12,.84,.82),vMsk.y*uSkin.z*.8); c*=mix(uTone,mix(vec3(1.),uTone,.7)*uLip,vMsk.z);
        float br=0.; if(bp.x>0.&&bp.x<1.&&bp.y>0.&&bp.y<1.) br=textureLod(tBrow,vec2(bp.x,1.-bp.y*.5),bl).r*uBrow.x+textureLod(tBrow,vec2(bp.x,.5-bp.y*.5),bl).r*uBrow.y;
        br=clamp(br*1.12,0.,1.)*(.80+.34*vn(vec2(hu.x*760.+hu.y*300.,hu.y*2300.-hu.x*420.))); br=clamp(br,0.,1.); c=mix(c,uBrowC*(.65+.35*(1.-br)),br*uBrow.z); c*=mix(vec3(1.),vec3(.66,.60,.57),vMsk.x*uSkin.w*(.65+.7*vn(hu*vec2(900.,680.))));
        float sc=clamp(mk.r*uScalp.x+mk.g*uScalp.y,0.,1.); vec2 np=hu*vec2(620.,465.); float nz=vn(np)*.6+vn(np*2.3)*.4; float k=clamp(sc*uScalp.z*(.55+.9*nz),0.,.97); c=mix(c,uHairC*.34+.006,k);
        hH=dot(wr-.5,uWr); c*=1.+clamp(hH,-.5,.1)*.9;
        float gl=mix(min(ng.z,.54+.10*vMsk.z),.30,k*.8); gl*=.90+.22*vn(hu*vec2(1500.,1125.)); hR=clamp(1.02-gl*1.02-uSweat*.22,.24,.92); gSkin=1.-k*.7;
      } else if(vPart<2.5){
        vec2 e=(hu*2.-1.)*1.6; float r=length(e), rr=r/.61, an=atan(e.y,e.x);
        vec3 scl=mix(vec3(.66,.61,.575),vec3(.56,.31,.27),smoothstep(.80,1.5,r)); float ve=smoothstep(.62,.80,vn(e*vec2(5.,26.)+4.))*smoothstep(.7,1.1,r); scl*=mix(vec3(1.),vec3(.93,.70,.66),ve*.6);
        float n1=vn(vec2(an*9.5+20.,rr*2.4)),n2=vn(vec2(an*26.+7.,rr*4.)); vec3 ir=uIris*(.22+.46*n1+.30*n2); ir=mix(ir*vec3(1.35,1.15,.85),ir,smoothstep(.36,.68,rr)); ir*=1.-.78*smoothstep(.76,1.02,rr);
        ir=mix(vec3(.004),ir,smoothstep(.33,.40,rr)); c=mix(ir,scl,smoothstep(.95,1.10,rr));
        float ao=1.-.68*smoothstep(-.14,.24,vEye.y); ao*=1.-.30*smoothstep(-.24,-.40,vEye.y); ao*=1.-.45*smoothstep(.55,.92,abs(vEye.x)); c*=ao; gAO=ao;
        vec2 ed=r>1e-4?e/r:vec2(0.); hN=vec3(ed*.42*smoothstep(0.,.60,r)*(1.-smoothstep(.60,.76,r)),1.); hR=.055;
      } else { c=vCol*mix(.42,1.,clamp(uJaw,0.,1.)); hR=vPart>3.5?.24:.75; }
      diffuseColor.rgb=c;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=hR;')
      .replace('#include <normal_fragment_maps>', `gSmoothN=normal; { vec3 e3=-vViewPosition; mat3 tb=cTBN(e3,normal,vHuv); normal=normalize(tb*hN); if(vPart<.5) normal=bumpN(e3,normal,hH*.0026); }`);
    sh.fragmentShader = f; patchLights(sh);
    sh.fragmentShader = sh.fragmentShader.replace('#include <aomap_fragment>', `#include <aomap_fragment>
      reflectedLight.indirectSpecular*=vPart>.5&&vPart<2.5?mix(.35,1.,gAO):1.; if(vPart>.5&&vPart<2.5){ reflectedLight.directSpecular=min(reflectedLight.directSpecular,vec3(1.15)); reflectedLight.indirectSpecular=min(reflectedLight.indirectSpecular,vec3(.55)); } if(vPart>2.5){ float tt=step(3.5,vPart); reflectedLight.indirectDiffuse*=mix(.16,.5,tt); reflectedLight.indirectSpecular*=mix(.0,.38,tt); reflectedLight.directSpecular*=mix(.1,.8,tt); reflectedLight.directDiffuse*=mix(.45,.9,tt); }`);
  };
  return m;
}

function hairMaterial(u) {
  const m = new T.MeshStandardMaterial({ roughness: .62, metalness: 0, envMapIntensity: .28, side: T.DoubleSide, alphaTest: .5 });
  m.alphaToCoverage = !PP.low; m.shadowSide = T.DoubleSide; m.customProgramCacheKey = () => 'zHair3' + (PP.low ? 'l' : 'h'); m.userData.u = u;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + GLSL_VERT_PARS + 'attribute vec3 htan; attribute vec4 hk; varying vec4 vHk; varying vec3 vHT;')
      .replace('#include <begin_vertex>', `vec3 transformed=position; if(hk.x>.2){ int vi=int(mid+.5); for(int i=0;i<${MO};i++){ if(uMo[i].y==0.) break; transformed+=mFetch(int(uMo[i].x)*${PP.VT}+vi)*uMo[i].y; } } vHuv=uv; vHk=hk; vHT=normalize(normalMatrix*htan);`);
    let f = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vHuv; varying vec4 vHk; varying vec3 vHT; uniform sampler2D tHair; uniform vec3 uHair,uBeard,uLash;')
      .replace('#include <map_fragment>', `vec2 hp=vHuv*2048.; float lod=max(0.,.5*log2(max(dot(dFdx(hp),dFdx(hp)),dot(dFdy(hp),dFdy(hp)))+1e-8)); float a=texture2D(tHair,vHuv-vec2(0.,.5)).r, l=texture2D(tHair,vHuv).r; a*=1.+max(0.,lod-.6)*.16; if(vHk.x<.9) a*=smoothstep(-.02,vHk.x>.3?.42:.22,vHk.w+(l-.5)*.22);
      ${PP.low ? 'a=a>.42?1.:0.;' : 'a=clamp((a-.46)/max(fwidth(a)*1.3,.02)+.5,0.,1.);'} vec3 base=vHk.x<.25?uHair:vHk.x<.75?uBeard:uLash; float va=.74+.42*vHk.z; gHC=base; float ls=l*l*(1.6-.6*l); diffuseColor.rgb=base*(.10+1.02*ls)*va; diffuseColor.a=a; gAO=vHk.y; gHL=l;`)
      .replace('#include <alphatest_fragment>', PP.low ? 'if(diffuseColor.a<.5) discard;' : 'if(diffuseColor.a<.02) discard;')
      .replace('#include <normal_fragment_begin>', 'float faceDirection=1.; vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal; gSmoothN=normal; gHair=1.; gHT=normalize(vHT);');
    sh.fragmentShader = f; patchLights(sh);
    sh.fragmentShader = sh.fragmentShader.replace('#include <aomap_fragment>', '#include <aomap_fragment>\n reflectedLight.indirectDiffuse*=vHk.y; reflectedLight.indirectSpecular*=vHk.y*vHk.y*(gHC*2.5+.1);').replace('#include <opaque_fragment>', 'gl_FragColor=vec4(outgoingLight,diffuseColor.a);');
  };
  return m;
}

function bodyMaterial(u) {
  const m = new T.MeshStandardMaterial({ roughness: .8, metalness: 0, envMapIntensity: .55 });
  m.customProgramCacheKey = () => 'zBody3'; m.userData.u = u;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float part; varying float vPart; varying vec2 vHuv; varying vec3 vB; varying float vBN;')
      .replace('#include <begin_vertex>', 'vec3 transformed=position; vPart=part; vHuv=uv; vB=position; vBN=normal.z;');
    let f = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE + `
      varying float vPart; varying vec2 vHuv; varying vec3 vB; varying float vBN; uniform sampler2D tBodyD,tBodyN,tDec; uniform vec3 uTone,uShoe,uGlow; uniform vec3 uKit[10]; uniform vec4 uKitP,uArm; vec3 bN; float bR; float bE;
      vec3 shirt(vec3 A,vec3 B,vec3 C,float pat){ float ax=abs(vB.x); vec3 c=A; bool sl=ax>19.5;
        if(pat>.5&&pat<1.5){ float w=sl?11.:9.6; float t=sl?(ax-19.5)/w:(vB.x+w*.5)/w; float s=abs(fract(t*.5)-.5)*2.; c=mix(A,B,smoothstep(.47,.53,s)); }
        else if(pat>1.5&&pat<2.5){ float s=abs(fract(vB.y/17.)-.5)*2.; c=sl?A:mix(A,B,smoothstep(.45,.55,s)); }
        else if(pat>2.5&&pat<3.5){ c=vB.x>0.?A:B; }
        else if(pat>3.5&&pat<4.5){ float d=(vB.x*.80+(vB.y-120.)*.60)*(vBN>0.?1.:1.); c=sl?A:mix(B,A,smoothstep(6.5,7.2,abs(d))); }
        else if(pat>4.5&&pat<5.5){ c=mix(A,B,smoothstep(150.,96.,vB.y)*.85); }
        if(ax>64.) c=C; if(vB.y>149.3+ax*.12&&ax<9.5) c=C; if(vB.y<93.4&&!sl) c=C; return c; }`)
      .replace('#include <map_fragment>', `vec3 t=texture2D(tBodyD,vHuv).rgb, ng=texture2D(tBodyN,vHuv).rgb; bN=vec3(ng.xy*2.-1.,1.); bR=.8; bE=0.; vec3 c;
      float s=clamp((vB.y+abs(vB.x)*.55)/178.,0.,1.); float edge=uKitP.x*1.12-.06; float k=smoothstep(-.012,.012,edge-s+.02*(vn(vB.xy*.6)-.5));
      if(vPart<.5){ c=t*vec3(1.42,1.36,1.36)*uTone; gSkin=.9; bR=clamp(1.05-ng.z*.9,.35,.9); }
      else if(vPart>3.5){ float l=dot(t,vec3(.333)); c=mix(t*.8,uShoe*clamp(l*1.55,0.,1.1),smoothstep(.12,.34,l)); bR=.42; }
      else { float sh=clamp(dot(t,vec3(.3333))/.545,0.,1.22); vec3 n,m;
        if(vPart<1.5){ n=shirt(uKit[0],uKit[1],uKit[2],uKitP.y); m=shirt(uKit[5],uKit[6],uKit[7],uKitP.z);
          if(abs(vB.x)<20.5&&vB.y>96.&&vB.y<149.){ bool fr=vBN>0.; vec2 d=vec2(.5+(fr?1.:-1.)*vB.x/41.,(vB.y-96.)/53.); vec2 q=vec2(d.x*.5+(fr?0.:.5),d.y*.5); vec4 a=texture2D(tDec,q+vec2(0.,.5)), b=texture2D(tDec,q); n=mix(n,a.rgb/max(a.a,.01),a.a); m=mix(m,b.rgb/max(b.a,.01),b.a); } }
        if(vPart<1.5){ if(uArm.w>.5&&vB.x>27.&&vB.x<34.){ vec3 q=abs(vB.x-30.5)>2.6?vec3(.92):uArm.rgb; n=q; m=q; } } else if(vPart<2.5){ n=uKit[3]; m=uKit[8]; if(abs(vB.x)>17.2+(90.-vB.y)*.02&&vBN<.75){ n=mix(n,uKit[2],.8); m=mix(m,uKit[7],.9);} }
        else { n=uKit[4]; m=uKit[9]; if(vB.y>31.5&&vB.y<34.5){ n=uKit[2]; m=uKit[7]; } }
        c=mix(n,m,k)*sh; bR=mix(.84,.70,ng.z); }
      float g=(s-edge)/.022; bE=exp(-g*g)*uKitP.w; c+=uGlow*bE*.4; diffuseColor.rgb=c;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=bR;')
      .replace('#include <normal_fragment_maps>', 'gSmoothN=normal; normal=normalize(cTBN(-vViewPosition,normal,vHuv)*bN);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=uGlow*bE*3.2;');
    sh.fragmentShader = f; patchLights(sh);
  };
  return m;
}

/* ================= изграждане на геометрия ================= */
function bakeHead(look) {
  const h = D.h, n = h.n, p = Float32Array.from(h.p), g = look.g;
  H.genes.forEach((k, i) => { const w = g[k] || 0; if (Math.abs(w) < .004) return; const o = i * n * 3; for (let j = 0; j < n * 3; j++) p[j] += w * h.gen[o + j]; });
  const nr = normals(p, h.uidx, new Float32Array(n * 3));
  const ec = [0, 1].map(s => { const c = H.eyec[s].slice(); let sc = 1; H.genes.forEach((k, i) => { const w = g[k] || 0, o = (i * 2 + s) * 4; c[0] += w * h.ev[o]; c[1] += w * h.ev[o + 1]; c[2] += w * h.ev[o + 2]; sc += w * (h.ev[o + 3] - 1); }); return { c, sc }; });
  for (const [s, k] of [[0, 'eyeL'], [1, 'eyeR']]) { const a = H.off[k], c = ec[s].c; for (let v = a; v < a + 449; v++) { const i = v * 3, x = p[i] - c[0], y = p[i + 1] - c[1], z = p[i + 2] - c[2], l = Math.hypot(x, y, z) || 1; nr[i] = x / l; nr[i + 1] = y / l; nr[i + 2] = z / l; } }
  return { p, n: nr, ec };
}
const shared = {};
function headGeometry(b, ec) {
  const h = D.h, G = new T.BufferGeometry(), A = (n, a, s, nz) => G.setAttribute(n, new T.BufferAttribute(a, s, nz));
  if (!shared.head) { shared.head = { uv: new T.BufferAttribute(h.uv, 2), si: new T.BufferAttribute(expand(h.wi, h.src, 4), 4), sw: new T.BufferAttribute(expand(h.ww, h.src, 4), 4, true), mid: new T.BufferAttribute(h.src, 1), part: new T.BufferAttribute(expand(h.part, h.src, 1), 1), msk: new T.BufferAttribute(expand(h.msk, h.src, 4), 4, true), idx: new T.BufferAttribute(h.idx, 1) };
    const c4 = new Uint8Array(h.src.length * 4); h.src.forEach((s, i) => { for (let k = 0; k < 3; k++) c4[i * 4 + k] = h.col[s * 3 + k]; }); shared.head.col = new T.BufferAttribute(c4, 4, true); }
  const S = shared.head; A('position', expand(b.p, h.src, 3), 3); A('normal', expand(b.n, h.src, 3), 3);
  G.setAttribute('uv', S.uv); G.setAttribute('skinIndex', S.si); G.setAttribute('skinWeight', S.sw); G.setAttribute('mid', S.mid); G.setAttribute('part', S.part); G.setAttribute('msk', S.msk); G.setAttribute('vcol', S.col); G.setIndex(S.idx);
  const R = H.eyeR * ec[0].sc, lid = new Uint8Array(h.src.length); h.src.forEach((s, i) => { if (h.lid[s]) { const c = ec[b.p[s * 3] > 0 ? 0 : 1].c; if (Math.hypot(b.p[s * 3] - c[0], b.p[s * 3 + 1] - c[1], b.p[s * 3 + 2] - c[2]) > R + .03) lid[i] = 1; } }); A('lid', lid, 1);
  G.boundingSphere = new T.Sphere(new T.Vector3(0, 160, 0), 60); return G;
}
/* пълнота и телосложение */
function bodyGeometry(look, lod) {
  const b = D.body[lod], n = b.p.length / 3, p = Float32Array.from(b.p), nr = normals(p, b.uidx, new Float32Array(n * 3)), f = look.fat || 0, mu = look.muscle || 0;
  for (let v = 0; v < n; v++) {
    const i = v * 3, x = p[i], y = p[i + 1], z = p[i + 2], ax = Math.abs(x), pt = b.part[v]; let nx = nr[i], nz = nr[i + 2]; let d = 0, dy = 0;
    if (pt === 1) {
      if (ax < 21) { const front = .42 + .58 * Math.max(0, nz); d += f * (6.4 * Math.exp(-Math.pow((y - 109) / 13, 2)) * front + 2.6 * Math.exp(-Math.pow((y - 128) / 12, 2)) * front + 2.2 * Math.exp(-Math.pow((y - 98) / 9, 2))); d += mu * 1.6 * Math.exp(-Math.pow((y - 131) / 10, 2)); d *= 1 - sst(15, 21, ax) * .4; d *= sst(153, 146, y); dy = -f * 1.2 * Math.exp(-Math.pow((y - 100) / 10, 2)) * Math.max(0, nz); }
      else { const k = 1 - sst(52, 68, ax); d += (f * 1.35 + mu * 1.0) * k; p[i + 1] += nr[i + 1] * d; p[i + 2] += nz * d; continue; }
    } else if (pt === 2) { d += f * (3.3 * sst(76, 95, y) + 1.5) * (.6 + .4 * Math.max(0, Math.abs(nz))); }
    else if (pt === 3) d += f * .7;
    p[i] += nx * d; p[i + 2] += nz * d; p[i + 1] += dy;
  }
  normals(p, b.uidx, nr);
  const key = 'body' + lod; if (!shared[key]) shared[key] = { uv: new T.BufferAttribute(b.uv, 2), si: new T.BufferAttribute(expand(b.wi, b.src, 4), 4), sw: new T.BufferAttribute(expand(b.ww, b.src, 4), 4, true), part: new T.BufferAttribute(expand(b.part, b.src, 1), 1), idx: new T.BufferAttribute(b.idx, 1) };
  const S = shared[key], G = new T.BufferGeometry(); G.setAttribute('position', new T.BufferAttribute(expand(p, b.src, 3), 3)); G.setAttribute('normal', new T.BufferAttribute(expand(nr, b.src, 3), 3));
  G.setAttribute('uv', S.uv); G.setAttribute('skinIndex', S.si); G.setAttribute('skinWeight', S.sw); G.setAttribute('part', S.part); G.setIndex(S.idx); G.boundingSphere = new T.Sphere(new T.Vector3(0, 95, 0), 160); return G;
}
function hairGeometry(look, hb, thin = 1) {
  const h = D.h, gA = H.genes.indexOf('A') * h.n * 3, list = [['lashes', 1]]; if (D.hair[look.hair]) list.push([look.hair, 0]); if (D.hair[look.beard]) list.push([look.beard, .5]);
  let nv = 0, nt = 0; const parts = list.map(([k, kind]) => { const s = D.hair[k], N = s.p.length / 3; let t = s.t; if (thin < 1 && !kind) t = t.subarray(0, Math.floor(t.length / 3 * thin) * 3); const r = { k, kind, s, N, t, v0: nv }; nv += N; nt += t.length; return r; });
  const P = new Float32Array(nv * 3), Nn = new Int8Array(nv * 4), U = new Float32Array(nv * 2), M = new Uint16Array(nv), K = new Uint8Array(nv * 4), X = new (nv > 65535 ? Uint32Array : Uint16Array)(nt), tan = new Float32Array(nv * 3); let to = 0;
  for (const q of parts) {
    const s = q.s, o = q.v0, isA = s.ref === 'A', mid = PP.midAt[q.k];
    for (let v = 0; v < q.N; v++) {
      let x = 0, y = 0, z = 0; for (let c = 0; c < 4; c++) { const w = s.w[v * 4 + c], i = s.I[v * 4 + c] * 3; x += w * (hb.p[i] - h.p[i] - (isA ? h.gen[gA + i] : 0)); y += w * (hb.p[i + 1] - h.p[i + 1] - (isA ? h.gen[gA + i + 1] : 0)); z += w * (hb.p[i + 2] - h.p[i + 2] - (isA ? h.gen[gA + i + 2] : 0)); }
      const j = (o + v) * 3; P[j] = s.p[v * 3] + x; P[j + 1] = s.p[v * 3 + 1] + y; P[j + 2] = s.p[v * 3 + 2] + z;
      for (let k = 0; k < 3; k++) Nn[(o + v) * 4 + k] = s.n[v * 3 + k]; U[(o + v) * 2] = s.uv[v * 2]; U[(o + v) * 2 + 1] = s.uv[v * 2 + 1]; M[o + v] = mid === undefined ? 0 : mid + v; K[(o + v) * 4] = q.kind * 255; K[(o + v) * 4 + 1] = s.ao[v]; K[(o + v) * 4 + 2] = s.rnd[v]; K[(o + v) * 4 + 3] = s.v[v];
    }
    for (let i = 0; i < q.t.length; i++) X[to + i] = q.t[i] + o; to += q.t.length;
  }
  for (let i = 0; i < X.length; i += 3) { const a = X[i], b = X[i + 1], c = X[i + 2], du1 = U[b * 2] - U[a * 2], dv1 = U[b * 2 + 1] - U[a * 2 + 1], du2 = U[c * 2] - U[a * 2], dv2 = U[c * 2 + 1] - U[a * 2 + 1], det = du1 * dv2 - du2 * dv1; if (Math.abs(det) < 1e-10) continue; for (let k = 0; k < 3; k++) { const e1 = P[b * 3 + k] - P[a * 3 + k], e2 = P[c * 3 + k] - P[a * 3 + k], v = (e2 * du1 - e1 * du2) / det; tan[a * 3 + k] += v; tan[b * 3 + k] += v; tan[c * 3 + k] += v; } }
  const tb = new Int8Array(nv * 4); for (let v = 0; v < nv; v++) { const l = Math.hypot(tan[v * 3], tan[v * 3 + 1], tan[v * 3 + 2]) || 1; for (let k = 0; k < 3; k++) tb[v * 4 + k] = tan[v * 3 + k] / l * 127; }
  const G = new T.BufferGeometry(); G.setAttribute('position', new T.BufferAttribute(P, 3)); G.setAttribute('normal', new T.BufferAttribute(Nn, 4, true)); G.setAttribute('uv', new T.BufferAttribute(U, 2)); G.setAttribute('mid', new T.BufferAttribute(M, 1)); G.setAttribute('hk', new T.BufferAttribute(K, 4, true)); G.setAttribute('htan', new T.BufferAttribute(tb, 4, true)); G.setIndex(new T.BufferAttribute(X, 1)); G.boundingSphere = new T.Sphere(new T.Vector3(0, 163, 0), 40); return G;
}

/* ================= скелет (плоски масиви) ================= */
class Rig {
  constructor() {
    const n = this.n = D.skel.names.length; this.q = new Float32Array(n * 4); this.gq = new Float32Array(n * 4); this.gp = new Float32Array(n * 3); this.hip = new Float32Array(3);
    this.boneMatrices = new Float32Array(64 * 5 * 4); this.boneInverses = []; this.bones = { length: n }; this.boneTexture = null; this.frame = -1; this.uuid = T.MathUtils.generateUUID(); this.reset();
  }
  reset() { this.q.set(D.skel.r); this.hip.set([D.skel.t[0], D.skel.t[1], D.skel.t[2]]); this.fk(0); }
  computeBoneTexture() { const t = this.boneTexture = new T.DataTexture(this.boneMatrices, 64, 5, T.RGBAFormat, T.FloatType); t.needsUpdate = true; return this; }
  update() {}
  /* глобални ротации и позиции в пространството на модела (cm) */
  fk(from = 0) {
    const { q, gq, gp } = this, par = D.skel.parents, tt = D.skel.t;
    for (let i = from; i < this.n; i++) {
      const p = par[i], a = i * 4, x = q[a], y = q[a + 1], z = q[a + 2], w = q[a + 3];
      if (p < 0) { gq[a] = x; gq[a + 1] = y; gq[a + 2] = z; gq[a + 3] = w; gp[i * 3] = this.hip[0]; gp[i * 3 + 1] = this.hip[1]; gp[i * 3 + 2] = this.hip[2]; continue; }
      const b = p * 4, X = gq[b], Y = gq[b + 1], Zz = gq[b + 2], W = gq[b + 3];
      gq[a] = W * x + X * w + Y * z - Zz * y; gq[a + 1] = W * y - X * z + Y * w + Zz * x; gq[a + 2] = W * z + X * y - Y * x + Zz * w; gq[a + 3] = W * w - X * x - Y * y - Zz * z;
      const vx = tt[i * 3], vy = tt[i * 3 + 1], vz = tt[i * 3 + 2], cx = 2 * (Y * vz - Zz * vy), cy = 2 * (Zz * vx - X * vz), cz = 2 * (X * vy - Y * vx);
      gp[i * 3] = gp[p * 3] + vx + W * cx + Y * cz - Zz * cy; gp[i * 3 + 1] = gp[p * 3 + 1] + vy + W * cy + Zz * cx - X * cz; gp[i * 3 + 2] = gp[p * 3 + 2] + vz + W * cz + X * cy - Y * cx;
    }
  }
  /* кост x обратна bind матрица → матрици за GPU */
  bake() {
    const { gq, gp, boneMatrices: M } = this, ib = invBind();
    for (let i = 0; i < this.n; i++) {
      const a = i * 4, x = gq[a], y = gq[a + 1], z = gq[a + 2], w = gq[a + 3], o = i * 16;
      const m0 = 1 - 2 * (y * y + z * z), m1 = 2 * (x * y + w * z), m2 = 2 * (x * z - w * y), m4 = 2 * (x * y - w * z), m5 = 1 - 2 * (x * x + z * z), m6 = 2 * (y * z + w * x), m8 = 2 * (x * z + w * y), m9 = 2 * (y * z - w * x), m10 = 1 - 2 * (x * x + y * y);
      for (let c = 0; c < 4; c++) { const b0 = ib[o + c * 4], b1 = ib[o + c * 4 + 1], b2 = ib[o + c * 4 + 2], b3 = c === 3 ? 1 : 0; M[o + c * 4] = m0 * b0 + m4 * b1 + m8 * b2 + b3 * gp[i * 3]; M[o + c * 4 + 1] = m1 * b0 + m5 * b1 + m9 * b2 + b3 * gp[i * 3 + 1]; M[o + c * 4 + 2] = m2 * b0 + m6 * b1 + m10 * b2 + b3 * gp[i * 3 + 2]; M[o + c * 4 + 3] = b3; }
    }
    if (this.boneTexture) this.boneTexture.needsUpdate = true;
  }
}
let IB = null; function invBind() { if (IB) return IB; const n = D.skel.names.length; IB = new Float32Array(n * 16); const m = new T.Matrix4(); for (let i = 0; i < n; i++) { m.fromArray(D.skel.bind, i * 16).invert(); IB.set(m.elements, i * 16); } return IB; }
PP.bone = n => D.skel.names.indexOf(n);

/* ================= надписи по екипа ================= */
PP.KITS = {
  bib: { A: '#98a3b9', B: '#69758f', C: '#222939', D: '#191e29', E: '#b9c1cf', pat: 5, ink: '#0a0f1d' },
  a: { A: '#7fb8ea', B: '#f7fafd', C: '#142a52', D: '#10182b', E: '#f3f6fb', pat: 1, ink: '#0f2347' },
  b: { A: '#c4122f', B: '#8f0c22', C: '#0b5c36', D: '#0b5c36', E: '#c4122f', pat: 5, ink: '#ffffff' }
};
function drawDecal(P) {
  const S = PP.low ? 256 : 512, c = P.decal || (P.decal = Z.canvas(S * 2, S * 2)), x = c.getContext('2d'), nm = (P.name || '').toUpperCase(); x.clearRect(0, 0, S * 2, S * 2); x.textAlign = 'center'; x.textBaseline = 'middle';
  const fit = (t, cx, cy, w, h, col, st) => { let f = h; x.font = `700 ${f}px Oswald, sans-serif`; const m = x.measureText(t).width; if (m > w) f *= w / m; x.font = `700 ${f}px Oswald, sans-serif`; if (st) { x.lineWidth = f * .13; x.lineJoin = 'round'; x.strokeStyle = st; x.strokeText(t, cx, cy); } x.fillStyle = col; x.fillText(t, cx, cy); };
  const K = PP.KITS, tk = K[P.team || 'a'];
  fit(nm, S * .5, S * .40, S * .62, S * .17, K.bib.ink); fit(nm, S * 1.5, S * .34, S * .66, S * .17, K.bib.ink);
  if (P.num) { const st = tk.pat === 1 ? '#ffffff' : null; fit(String(P.num), S * .5, S + S * .47, S * .3, S * .27, tk.ink, st); fit(nm, S * 1.5, S + S * .20, S * .62, S * .105, tk.ink, st); fit(String(P.num), S * 1.5, S + S * .52, S * .6, S * .46, tk.ink, st); }
  const cx = S * .70, cy = S + S * .27, r = S * .055; x.beginPath(); x.moveTo(cx - r, cy - r); x.lineTo(cx + r, cy - r); x.quadraticCurveTo(cx + r, cy + r * .7, cx, cy + r * 1.35); x.quadraticCurveTo(cx - r, cy + r * .7, cx - r, cy - r); x.closePath(); x.fillStyle = tk.C; x.fill(); x.lineWidth = r * .22; x.strokeStyle = '#f5c451'; x.stroke(); fit('★', cx, cy + r * .1, r * 1.5, r * 1.5, '#f5c451');
  if (!P.decTex) { P.decTex = Z.canvasTex(c, { aniso: 8 }); } P.decTex.needsUpdate = true;
}
PP.drawDecal = drawDecal;

/* ================= човек ================= */
let uid = 0;
class Person {
  constructor(name, look, o = {}) {
    this.id = uid++; this.name = name; this.lod = o.lod === undefined ? (PP.low ? 1 : 0) : o.lod; this.root = new T.Group(); this.root.name = 'person ' + name; this.rig = new Rig(); this.ex = new Float32Array(MORPHS); this.exT = {}; this.look2 = [0, 0]; this.eye = [0, 0, 0, 0]; this.num = o.num || 0; this.team = o.team || 'a';
    const V3 = (...a) => new T.Vector3(...a), C = () => new T.Color();
    this.u = { tMorph: { value: morph }, uMo: { value: Array.from({ length: MO }, () => new T.Vector2()) } };
    this.hu = { ...this.u, tFaceD: { value: tex.faceD }, tFaceN: { value: tex.faceN }, tMask: { value: tex.mask }, tBrow: { value: tex.brow }, uSkin: { value: new T.Vector4() }, uTone: { value: V3() }, uLip: { value: V3(1, 1, 1) }, uBrow: { value: V3() }, uBrowC: { value: C() }, uScalp: { value: V3() }, uHairC: { value: C() }, uWr: { value: V3() }, uIris: { value: C() }, uJaw: { value: 0 }, uSweat: { value: 0 }, uEyeRot: { value: new T.Vector4() }, uEyeC: { value: [V3(), V3()] }, uEyeR: { value: H.eyeR } };
    this.ru = { ...this.u, tHair: { value: tex.hair }, uHair: { value: C() }, uBeard: { value: C() }, uLash: { value: C() } };
    this.bu = { tBodyD: { value: tex.bodyD }, tBodyN: { value: tex.bodyN }, tDec: { value: null }, uTone: this.hu.uTone, uShoe: { value: C() }, uGlow: { value: C() }, uArm: { value: new T.Vector4(1, .8, .1, 0) }, uKit: { value: Array.from({ length: 10 }, C) }, uKitP: { value: new T.Vector4(0, 0, 0, 0) } };
    const mk = (Cl, m) => { const x = new Cl(new T.BufferGeometry(), m); x.castShadow = x.receiveShadow = true; x.frustumCulled = false; this.root.add(x); return x; };
    this.head = mk(T.SkinnedMesh, headMaterial(this.hu)); this.body = mk(T.SkinnedMesh, bodyMaterial(this.bu)); this.hair = mk(T.Mesh, hairMaterial(this.ru)); this.hair.matrixAutoUpdate = false; this.acc = null;
    for (const m of [this.head, this.body]) { m.bindMode = 'detached'; m.bindMatrix.identity(); m.bindMatrixInverse.identity(); m.skeleton = this.rig; m.boundingSphere = new T.Sphere(new T.Vector3(0, 95, 0), 160); }
    this.setLook(look); this.setKit(this.team); this.rig.bake(); this.sync();
  }
  setLook(look) {
    this.look = look; const g = look.g, hb = this.hb = bakeHead(look), c3 = (u, h, k = 1) => { u.value.set(h); u.value.multiplyScalar(k); }, HC = PP.HAIRCOL[look.hc] || look.hc, BC = PP.HAIRCOL[look.bc] || look.bc || HC;
    for (const [m, G] of [[this.head, headGeometry(hb, hb.ec)], [this.body, bodyGeometry(look, this.lod)], [this.hair, hairGeometry(look, hb, PP.low ? .62 : 1)]]) { m.geometry.dispose(); m.geometry = G; }
    const u = this.hu, stub = look.beard === 'none' ? .12 : look.beard === 'stubble' ? .95 : .85, dark = ['black', 'dark', 'brown', 'chestnut'].includes(look.bc) ? 1 : .55;
    u.uSkin.value.set(look.skinA, stub * dark, look.blush, look.beard === 'none' ? 0 : look.beard === 'stubble' ? .35 * dark : .75 * dark); u.uTone.value.fromArray(PP.tone(look.tone)); u.uLip.value.set(1, 1, 1); u.uBrow.value.set(look.browB, look.browA, ['blond', 'sand', 'white', 'red'].includes(look.hc) ? .72 : .93); c3(u.uBrowC, HC, look.hc === 'blond' ? .5 : .62); c3(u.uHairC, HC); const sc = SCALP[look.hair] || [1, 0, .9]; u.uScalp.value.set(...sc); u.uIris.value.set(PP.EYECOL[look.eye] || look.eye); u.uEyeC.value[0].fromArray(hb.ec[0].c); u.uEyeC.value[1].fromArray(hb.ec[1].c); u.uEyeR.value = H.eyeR * hb.ec[0].sc;
    c3(this.ru.uHair, HC, 1.25); c3(this.ru.uBeard, BC, 1.15); this.ru.uLash.value.set('#120c09'); c3(this.bu.uShoe, look.shoe || '#eeeeee');
    this.scale = (1 + (look.h || 0) * .045) * .01; this.root.scale.setScalar(this.scale); if (PP.accessories) PP.accessories(this);
  }
  setKit(team, num) {
    if (team) this.team = team; if (num) this.num = num; const K = PP.KITS, a = K.bib, b = K[this.team], u = this.bu; [a.A, a.B, a.C, a.D, a.E, b.A, b.B, b.C, b.D, b.E].forEach((c, i) => u.uKit.value[i].set(c)); u.uKitP.value.y = a.pat; u.uKitP.value.z = b.pat; drawDecal(this); u.tDec.value = this.decTex;
  }
  set kitT(v) { this.bu.uKitP.value.x = v; } get kitT() { return this.bu.uKitP.value.x; }
  /* мимика: this.ex[име] 0..1; сливаме с мигане и поглед */
  sync(blink = 0) {
    const E = PP.EX, x = this.ex, A = this.look.g.A || 0, bl = Math.max(blink, 0), L = clamp(Math.max(x[E.blinkL], bl), 0, 1), R = clamp(Math.max(x[E.blinkR], bl), 0, 1), l = [];
    for (let i = 0; i < 18; i++) { let w = i === E.blinkL ? L : i === E.blinkR ? R : i === E.wide ? x[i] * (1 - Math.max(L, R)) : i === E.squint ? x[i] * (1 - .7 * Math.max(L, R)) : x[i]; if (Math.abs(w) > .003) l.push([i, w]); }
    if (L > .003) l.push([E.blinkL_A, L * A]); if (R > .003) l.push([E.blinkR_A, R * A]);
    l.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])); const mo = this.u.uMo.value; for (let i = 0; i < MO; i++) { if (l[i]) mo[i].set(l[i][0], l[i][1]); else mo[i].set(0, 0); }
    const ag = this.look.age || 0, up = Math.max(x[E.browInner], (x[E.browOutL] + x[E.browOutR]) * .5), sm = (x[E.smileL] + x[E.smileR]) * .5; this.hu.uWr.value.set(.06 + ag * .62 + up * .95, .02 + ag * .30 + x[E.browDown] * 1.0 + x[E.sneer] * .4, .05 + ag * .58 + sm * .75 + x[E.squint] * .3); this.hu.uJaw.value = clamp(x[E.jawOpen] * 2.2 + x[E.upperLip] * .9 + x[E.lowerLip] * .9, 0, 1); this.hu.uEyeRot.value.fromArray(this.eye);
    const hi = PP.bone('Head') * 16; if (!this._hm) this._hm = new T.Matrix4(); this._hm.fromArray(this.rig.boneMatrices, hi); this.hair.matrix.copy(this._hm); this.hair.matrixWorldNeedsUpdate = true; if (this.acc) { this.acc.matrix.copy(this._hm); this.acc.matrixWorldNeedsUpdate = true; }
  }
  setExpr(o, k = 1) { this.ex.fill(0); for (const n in o) { if (n === 'smile') { this.ex[PP.EX.smileL] = this.ex[PP.EX.smileR] = o[n] * k; } else if (n === 'browOut') { this.ex[PP.EX.browOutL] = this.ex[PP.EX.browOutR] = o[n] * k; } else if (n === 'blink') { this.ex[PP.EX.blinkL] = this.ex[PP.EX.blinkR] = o[n] * k; } else if (n in PP.EX) this.ex[PP.EX[n]] = o[n] * k; } }
  dispose() { for (const m of [this.head, this.body, this.hair]) { m.geometry.dispose(); m.material.dispose(); } if (PP.dropGear) PP.dropGear(this); if (this.decTex) this.decTex.dispose(); if (this.rig.boneTexture) this.rig.boneTexture.dispose(); this.root.removeFromParent(); }
}
PP.Person = Person; PP.Rig = Rig; PP.normals = normals;
})();
