// Extracts skeleton (rest pose, inverse binds) and clips from the existing GLBs.
const fs=require('fs');
function load(f){const b=fs.readFileSync(f);const jl=b.readUInt32LE(12);const j=JSON.parse(b.slice(20,20+jl).toString());const bin=b.slice(20+jl+8);
 const acc=i=>{const a=j.accessors[i],v=j.bufferViews[a.bufferView];const n={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}[a.type];const o=(v.byteOffset||0)+(a.byteOffset||0);const T={5126:Float32Array,5123:Uint16Array,5125:Uint32Array,5121:Uint8Array}[a.componentType];return new T(bin.buffer.slice(bin.byteOffset+o,bin.byteOffset+o+a.count*n*T.BYTES_PER_ELEMENT));};return{j,acc};}
const out={};
for(const id of ['b','a']){const {j,acc}=load(process.argv[2]+'/'+id+'.glb');const parent={};j.nodes.forEach((n,i)=>(n.children||[]).forEach(c=>parent[c]=i));
 console.log(id,'nodes',j.nodes.length,'skins',j.skins.map(s=>s.joints.length),'meshes',j.meshes.map(m=>m.name),'anims',j.animations.map(a=>a.name+':'+a.channels.length));
 const sk=j.skins[0];const names=sk.joints.map(i=>j.nodes[i].name);const uniq=new Set(names);console.log(' joints',names.length,'unique',uniq.size, names.slice(0,4), 'root chain', (()=>{let i=sk.joints[0],r=[];while(i!==undefined){r.push((j.nodes[i].name||'?')+JSON.stringify({t:j.nodes[i].translation,r:j.nodes[i].rotation&&j.nodes[i].rotation.map(v=>+v.toFixed(3)),s:j.nodes[i].scale}));i=parent[i];}return r;})());
 // animated node set
 const an=j.animations[0];const tn=[...new Set(an.channels.map(c=>c.target.node))];const nm=n=>j.nodes[n].name.replace(/^mixamorig\d*:?/,'').replace(/_\d+$/,'');
 console.log(' animated',tn.length,'in skin',tn.filter(n=>sk.joints.includes(n)).length, tn.slice(0,3).map(n=>j.nodes[n].name));
 const ib=acc(sk.inverseBindMatrices);
 const J=sk.joints.map((n,k)=>({n:nm(n),node:n,p:parent[n],t:j.nodes[n].translation||[0,0,0],r:j.nodes[n].rotation||[0,0,0,1],s:j.nodes[n].scale||[1,1,1],ib:Array.from(ib.slice(k*16,k*16+16))}));
 const clips={};for(const a of j.animations){const c={};for(const ch of a.channels){const s=a.samplers[ch.sampler];const key=nm(ch.target.node);(c[key]=c[key]||{})[ch.target.path]={t:Array.from(acc(s.input)),v:Array.from(acc(s.output)),i:s.interpolation};}clips[a.name]=c;}
 out[id]={joints:J,clips,nodeNames:j.nodes.map(n=>n.name)};}
fs.writeFileSync(process.argv[3],JSON.stringify(out));
const A=out.a.joints,B=out.b.joints;let mx=0;for(const x of B){const y=A.find(q=>q.n===x.n);if(!y){console.log('missing in A',x.n);continue;}const d=Math.abs(x.r[0]*y.r[0]+x.r[1]*y.r[1]+x.r[2]*y.r[2]+x.r[3]*y.r[3]);const ang=2*Math.acos(Math.min(1,d))*57.3;if(ang>3)console.log('rest diff',x.n,ang.toFixed(1));mx=Math.max(mx,ang);}
console.log('max rest rotation difference',mx.toFixed(2));for(const id of ['a','b'])for(const c in out[id].clips){const k=out[id].clips[c].Hips;console.log(id,c,'keys',k.quaternion?k.quaternion.t.length:(k.rotation&&k.rotation.t.length),'dur',Math.max(...(k.rotation||k.quaternion).t).toFixed(2),'hips0',k.translation.v.slice(0,3).map(v=>v.toFixed(1)));}
