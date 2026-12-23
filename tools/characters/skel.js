// Canonical skeleton (bind pose from inverse binds) + clips resampled to 30 fps as local quaternions.
const fs=require('fs');const S=process.argv[2],M=process.argv[3];
function load(f){const b=fs.readFileSync(f);const jl=b.readUInt32LE(12);const j=JSON.parse(b.slice(20,20+jl).toString());const bin=b.slice(20+jl+8);
 const acc=i=>{const a=j.accessors[i],v=j.bufferViews[a.bufferView];const n={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}[a.type];const o=(v.byteOffset||0)+(a.byteOffset||0);const T={5126:Float32Array,5123:Uint16Array,5125:Uint32Array,5121:Uint8Array}[a.componentType];return new T(bin.buffer.slice(bin.byteOffset+o,bin.byteOffset+o+a.count*n*T.BYTES_PER_ELEMENT));};return{j,acc};}
const nm=s=>(s||'?').replace(/^mixamorig\d*:?/,'').replace(/_\d+$/,m=>/_End/.test(s)?m:'');
const mul=(a,b)=>{const r=new Array(16).fill(0);for(let c=0;c<4;c++)for(let i=0;i<4;i++)for(let k=0;k<4;k++)r[c*4+i]+=a[k*4+i]*b[c*4+k];return r;};
function inv(m){const a=[];for(let i=0;i<4;i++){a.push([]);for(let k=0;k<4;k++)a[i][k]=m[k*4+i];for(let k=0;k<4;k++)a[i].push(i==k?1:0);}for(let c=0;c<4;c++){let p=c;for(let r=c;r<4;r++)if(Math.abs(a[r][c])>Math.abs(a[p][c]))p=r;[a[c],a[p]]=[a[p],a[c]];const d=a[c][c];for(let k=0;k<8;k++)a[c][k]/=d;for(let r=0;r<4;r++)if(r!=c){const f=a[r][c];for(let k=0;k<8;k++)a[r][k]-=f*a[c][k];}}const o=[];for(let k=0;k<4;k++)for(let i=0;i<4;i++)o.push(a[i][4+k]);return o;}
function quat(m){const sx=Math.hypot(m[0],m[1],m[2]),sy=Math.hypot(m[4],m[5],m[6]),sz=Math.hypot(m[8],m[9],m[10]);const a=m[0]/sx,b=m[1]/sx,c=m[2]/sx,d=m[4]/sy,e=m[5]/sy,f=m[6]/sy,g=m[8]/sz,h=m[9]/sz,i=m[10]/sz,t=a+e+i;let q;if(t>0){const s=.5/Math.sqrt(t+1);q=[(f-h)*s,(g-c)*s,(b-d)*s,.25/s];}else if(a>e&&a>i){const s=2*Math.sqrt(1+a-e-i);q=[.25*s,(b+d)/s,(g+c)/s,(f-h)/s];}else if(e>i){const s=2*Math.sqrt(1+e-a-i);q=[(b+d)/s,.25*s,(f+h)/s,(g-c)/s];}else{const s=2*Math.sqrt(1+i-a-e);q=[(g+c)/s,(f+h)/s,.25*s,(b-d)/s];}return q;}
function slerp(a,b,t){let d=a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3];const s=d<0?-1:1;d=Math.abs(d);let k0=1-t,k1=t;if(d<.9995){const o=Math.acos(d),so=Math.sin(o);k0=Math.sin((1-t)*o)/so;k1=Math.sin(t*o)/so;}const r=a.map((v,i)=>v*k0+b[i]*k1*s);const l=Math.hypot(...r);return r.map(v=>v/l);}
const res={};
for(const id of ['b','a']){const {j,acc}=load(M+'/'+id+'.glb');const parent={};j.nodes.forEach((n,i)=>(n.children||[]).forEach(c=>parent[c]=i));
 const bind={};for(const s of j.skins){const ib=acc(s.inverseBindMatrices);s.joints.forEach((n,k)=>{const x=nm(j.nodes[n].name);const m=inv(Array.from(ib.slice(k*16,k*16+16)));if(bind[x]){const d=Math.max(...m.map((v,i)=>Math.abs(v-bind[x][i])));if(d>.05)console.log('bind mismatch',id,x,d.toFixed(2));}else bind[x]=m;});}
 const an=j.animations[0];const roots=an.channels.map(c=>c.target.node).filter(n=>nm(j.nodes[n].name)==='Hips');let root=roots[0];
 const list=[];(function walk(n,p){const name=nm(j.nodes[n].name);let me=p;if(!list.some(q=>q.n===name)){me=list.length;list.push({n:name,p,node:n});}for(const c of (j.nodes[n].children||[]))walk(c,me);})(root,-1);
 const world={};for(const q of list){const n=j.nodes[q.node];if(!bind[q.n]){ // end bones without skin weights: extend parent
   const P=world[list[q.p].n];const t=n.translation||[0,0,0];const L=[1,0,0,0,0,1,0,0,0,0,1,0,...t,1];bind[q.n]=mul(P,L);}
  world[q.n]=bind[q.n];}
 const J=list.map(q=>{const B=world[q.n];const L=q.p<0?B:mul(inv(world[list[q.p].n]),B);return{n:q.n,p:q.p,t:[L[12],L[13],L[14]],r:quat(L),b:B};});
 const clips={};for(const a of j.animations){const tr={};for(const ch of a.channels){const s=a.samplers[ch.sampler];const key=nm(j.nodes[ch.target.node].name);(tr[key]=tr[key]||{})[ch.target.path]={t:acc(s.input),v:acc(s.output)};}
  const dur=Math.max(...tr.Hips.rotation.t),F=Math.round(dur*30)+1;const samp=(k,n,t)=>{let i=0;while(i<k.t.length-2&&k.t[i+1]<t)i++;const f=k.t.length<2?0:Math.min(1,Math.max(0,(t-k.t[i])/(k.t[i+1]-k.t[i])));const A=Array.from(k.v.slice(i*n,i*n+n)),B=k.t.length<2?A:Array.from(k.v.slice(i*n+n,i*n+2*n));return n==4?slerp(A,B,f):A.map((v,q)=>v+(B[q]-v)*f);};
  const q=[],h=[];for(let f=0;f<F;f++){const t=Math.min(dur,f/30);for(const x of J){const k=tr[x.n]&&tr[x.n].rotation;q.push(...(k?samp(k,4,t):x.r));}h.push(...samp(tr.Hips.translation,3,t));}
  clips[a.name]={frames:F,dur,q,h};}
 res[id]={J,clips};console.log(id,'joints',J.length,'hips bind',J[0].t.map(v=>v.toFixed(1)));}
const A=res.a.J,B=res.b.J;let out=[];for(const x of B){const y=A.find(q=>q.n===x.n);const d=Math.abs(x.r.reduce((s,v,i)=>s+v*y.r[i],0));const g=2*Math.acos(Math.min(1,d))*57.3;if(g>2.5)out.push(x.n+':'+g.toFixed(1));}
console.log('rest differences A vs B >2.5deg:',out.join(' ')||'none');
for(const n of ['LeftArm','LeftForeArm','LeftHand','LeftHandIndex1','LeftUpLeg','LeftLeg','LeftFoot','Neck','Head']){const x=B.find(q=>q.n===n);const m=x.b;console.log(n.padEnd(15),'pos',[m[12],m[13],m[14]].map(v=>v.toFixed(1)).join(','),' X',m.slice(0,3).map(v=>v.toFixed(2)).join(','),' Y',m.slice(4,7).map(v=>v.toFixed(2)).join(','),' Z',m.slice(8,11).map(v=>v.toFixed(2)).join(','));}
fs.writeFileSync(S+'/anim/skel.json',JSON.stringify(res));
