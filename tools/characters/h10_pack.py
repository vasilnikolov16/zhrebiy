# Packs geometry, genes, expressions, hair, skeleton and clips into people.json + people.bin(.gz)
import numpy as np, sys, json, pickle, gzip, os
S=sys.argv[1]; sys.path.insert(0,S); from rast import *; from topo2 import Topo; import h9_mouth
b=np.load(S+'/head/base.npz'); P,A,bag=b['P'],b['A'],b['bag']; t=Topo(b); t.lips(); zb=np.load(S+'/dump/b_mesh.npz'); info=json.load(open(S+'/dump/b_info.json')); SK=json.load(open(S+'/anim/skel.json')); J=SK['b']['J']; jn={q['n']:i for i,q in enumerate(J)}; rm=np.array([jn[n] for n in info['bones']])
FG=json.load(open(S+'/anim/fingers.json'))
def q_of(m):
    t=m[0,0]+m[1,1]+m[2,2]
    if t>0: k=.5/np.sqrt(t+1); return [(m[2,1]-m[1,2])*k,(m[0,2]-m[2,0])*k,(m[1,0]-m[0,1])*k,.25/k]
    i=int(np.argmax(np.diag(m[:3,:3]))); j,l=(i+1)%3,(i+2)%3; k=2*np.sqrt(1+m[i,i]-m[j,j]-m[l,l]); q=[0,0,0,(m[l,j]-m[j,l])/k]; q[i]=.25*k; q[j]=(m[j,i]+m[i,j])/k; q[l]=(m[l,i]+m[i,l])/k; return q
for q in J:
    if q['n'] in FG['j']: q['b']=list(FG['rot'][q['n']])+list(FG['j'][q['n']])+[1.0]
Bm=[np.array(q['b']).reshape(4,4).T for q in J]
for i,q in enumerate(J):
    L=Bm[i] if q['p']<0 else np.linalg.inv(Bm[q['p']])@Bm[i]; R=L[:3,:3]/np.linalg.norm(L[:3,:3],axis=0); q['t']=L[:3,3].tolist(); q['r']=q_of(R)
GENES=['A','wide','long','jaw','chin','chinW','cheek','bone','noseL','noseW','noseH','noseUp','eyeGap','eyeBig','eyeTilt','hood','brow','mouthW','lips','mouthY','ears','skullH','neckW','asym','sag']
EXPR=['jawOpen','smileL','smileR','upperLip','lowerLip','frown','pucker','press','puff','sneer','browInner','browOutL','browOutR','browDown','blinkL','blinkR','wide','squint']
HAIR=['messy','slick','crew','big','quiff','receding','horseshoe','mohawk','curly','afro','long','mullet','bun','topknot','bowl','dreads','beard','beardShort','beardLong','goatee','mustache','chinstrap','lashes']
buf=bytearray(); H={}
def add(name,a,kind,scale=None):
    a=np.asarray(a); 
    if kind=='i16s': s=float(np.abs(a).max()) or 1.0; q=np.round(a/s*32767).astype('<i2'); m={'s':s/32767}
    elif kind=='u16n': q=np.round(np.clip(a,0,1)*65535).astype('<u2'); m={'s':1/65535}
    elif kind=='u8n': q=np.round(np.clip(a,0,1)*255).astype('u1'); m={'s':1/255}
    elif kind=='i8n': q=np.round(np.clip(a,-1,1)*127).astype('i1'); m={'s':1/127}
    elif kind=='u16': q=a.astype('<u2'); m={}
    elif kind=='u8': q=a.astype('u1'); m={}
    elif kind=='f32': q=a.astype('<f4'); m={}
    while len(buf)%4: buf.append(0)
    H[name]={'o':len(buf),'n':int(q.size),'k':q.dtype.str[1:],'sh':list(a.shape),**m}; buf.extend(q.tobytes())
# ---- unique head vertices: skin + eyes + teeth + tongue
U,L,G=h9_mouth.make(); EB=b['EB']; parts=[('skin',P,None),('eyeL',EB[0],None),('eyeR',EB[1],None),('tu',U[0],U[1]),('tl',L[0],L[1]),('to',G[0],G[1])]
off={};n=0
for k,p,_ in parts: off[k]=n; n+=len(p)
nU=n; PU=np.concatenate([p for _,p,_ in parts]); part=np.concatenate([np.full(len(p),{'skin':0,'eyeL':1,'eyeR':2,'tu':4,'tl':4,'to':4}[k]) for k,p,_ in parts]); col=np.ones((nU,3)); 
dep=np.clip((12.9-P[:,2])/4.5,0,1); col[:len(P)][bag]=(np.array([.50,.20,.19])*(1-dep[bag,None])**1.6+np.array([.10,.025,.02])*(1-(1-dep[bag,None])**1.6)); part[:len(P)][bag]=3
cont=np.array(sorted(set(t.UC+t.LC))); 
for k,_,c in parts:
    if c is not None: m=slice(off[k],off[k]+len(c)); col[m]=c
eyec=t.eyec; r0=t.lids(0); mir=np.array([t.near((-p[0],p[1],p[2])) for p in P]); r1=np.full(len(P),99); q=np.where(r0<99)[0]; r1[mir[q]]=r0[q]; lid=np.zeros(nU)
for s,r in ((0,r0),(1,r1)): d=np.linalg.norm(P-eyec[s],axis=1); lid[:len(P)][(r>=7)&(r<=13)&(d<2.2)]=1
def mouthfollow(p,D):   # teeth / tongue follow the lips
    w=np.exp(-((p[:,0:1]-P[cont][:,0][None])/.7)**2)+1e-4; w/=w.sum(1,keepdims=True); return w@D[cont]
gen=np.zeros((len(GENES),nU,3)); EV=[]
for i,g in enumerate(GENES):
    z=np.load(S+'/head/gene_'+g+'.npz'); gen[i,:len(P)]=z['d']; EV.append(z['ev'])
    for s,k in ((0,'eyeL'),(1,'eyeR')): e=EB[s]; gen[i,off[k]:off[k]+len(e)]=(e-eyec[s])*(z['ev'][s][3]-1)+z['ev'][s][:3]
    for k in ('tu','tl','to'): p=dict((a,b_) for a,b_,_ in parts)[k]; gen[i,off[k]:off[k]+len(p)]=mouthfollow(p,z['d'].astype(float))
def rx(p,deg):
    c=np.array([0,161.4,3.4]); a=np.radians(deg); q=p-c; return np.stack([q[:,0],np.cos(a)*q[:,1]-np.sin(a)*q[:,2],np.sin(a)*q[:,1]+np.cos(a)*q[:,2]],1)+c
ex=np.zeros((len(EXPR),nU,3)); 
for i,e in enumerate(EXPR): ex[i,:len(P)]=np.load(S+'/head/expr_'+e+'.npy')
for k,p in (('tl',L[0]),('to',G[0])): ex[0,off[k]:off[k]+len(p)]=rx(p,17)-p
bd=np.stack([np.load(S+'/head/expr_'+e+'_A.npy')-np.load(S+'/head/expr_'+e+'.npy') for e in ('blinkL','blinkR')])
# weights
wi=np.zeros((nU,4),int); ww=np.zeros((nU,4)); hd=b['head']; wi[:len(P)]=rm[zb['Body_wi'][hd]]; ww[:len(P)]=zb['Body_ww'][hd]; wi[len(P):,0]=jn['Head']; ww[len(P):,0]=1
def w8(w): q=np.floor(w*255+.5).astype(int); q[:,0]+=255-q.sum(1); return np.clip(q,0,255)
# render vertices
fu=pickle.load(open(S+'/head/faces_uv.pkl','rb')); key={}; src=[];uvs=[];idx=[]
def rv(v,u):
    k=(int(v),round(float(u[0]),5),round(float(u[1]),5))
    if k not in key: key[k]=len(src); src.append(int(v)); uvs.append(u)
    return key[k]
for f,u in zip(fu['faces'],fu['uv']):
    ix=[rv(a,c) for a,c in zip(f,u)]
    for i in range(1,len(ix)-1): idx.append((ix[0],ix[i],ix[i+1]))
FB=[zb['Body_lv'][s:s+c] for s,c in zip(zb['Body_ps'],zb['Body_pt'])]
for s,k in ((0,'eyeL'),(1,'eyeR')):
    g=b[k]; m={int(v):i for i,v in enumerate(g)}; 
    for f in FB:
        if int(f[0]) in m:
            l=[m[int(v)] for v in f]; e=EB[s][l]; uv=np.stack([.5+(e[:,0]-eyec[s][0])/3.2*(1 if s==0 else -1),.5+(e[:,1]-eyec[s][1])/3.2],1); ix=[rv(off[k]+a,c) for a,c in zip(l,uv)]
            for i in range(1,len(ix)-1): idx.append((ix[0],ix[i],ix[i+1]))
for k,q in (('tu',U),('tl',L),('to',G)):
    for f in q[2]: idx.append(tuple(rv(off[k]+a,(.002,.002)) for a in f))
print('head unique',nU,'render',len(src),'tris',len(idx))
add('h.p',PU,'i16s'); add('h.gen',gen,'i16s'); add('h.ex',ex,'i16s'); add('h.bd',bd,'i16s'); add('h.wi',wi,'u8'); add('h.ww',w8(ww),'u8'); add('h.col',col,'u8n'); add('h.part',part,'u8'); add('h.lid',lid,'u8'); add('h.src',np.array(src),'u16'); add('h.uv',np.array(uvs),'u16n'); add('h.idx',np.array(idx),'u16'); add('h.ev',np.array(EV),'f32')
sst=lambda a,c,v:(lambda q:q*q*(3-2*q))(np.clip((np.asarray(v,float)-a)/(c-a),0,1))
x,y,z=P.T; ax=np.abs(x); msk=np.zeros((nU,4)); lp=np.where(t.upper,1-sst(.72,1.12,t.du),1-sst(.85,1.30,t.dl))*(z>10.6)*(~bag); line=158.75+np.clip(ax-2.4,0,9)*.80+.9*sst(6.0,7.2,ax); brd=(1-sst(-.5,.7,y-line)); brd=np.maximum(brd,(1-sst(2.5,3.1,ax))*sst(158.5,158.9,y)*(1-sst(159.9,160.4,y))*(z>10)); brd*=(1-lp)*sst(150.6,153.6,y)*sst(1.2,3.4,z); g=lambda c,r:np.exp(-(((P-np.array(c))**2).sum(1))/r**2)
msk[:len(P),0]=brd; msk[:len(P),1]=np.clip(.95*(g((4.2,161.4,9.8),1.9)+g((-4.2,161.4,9.8),1.9))+.8*g((0,161.3,14.2),1.3)+.5*(g((8.3,162.5,2),2.6)+g((-8.3,162.5,2),2.6)),0,1); msk[:len(P),2]=lp; msk[:len(P),3]=sst(165.5,168.5,y)*(z>0)
add("h.msk",msk,"u8n")
# ---- body
for l in (0,1):
    z=np.load(S+'/dump/body_lod%d.npz'%l); rb=np.array([jn[str(n)] for n in z['bones']]); src=[];uvs=[];idx=[];pos=[];pt=[];WI=[];WW=[];n0=0
    for pn,pid in (('Body',0),('Shirt',1),('Shorts',2),('Socks',3),('Shoes',4)):
        key={}; co=z[pn+'_co']; pos.append(co); pt.append(np.full(len(co),pid)); wi_,ww_=rb[z[pn+'_wi']].copy(),z[pn+'_ww'].copy()
        if pn=='Body':
            ks=np.array([int(k) for k in FG['w']]); ob=zb['Body_co'][ks]
            for i in np.where(np.abs(co[:,0])>67)[0]:
                fl=FG['w'][str(ks[np.argmin(((ob-co[i])**2).sum(1))])]; fl=sorted(fl,key=lambda q:-q[1])[:4]; t_=sum(q[1] for q in fl); wi_[i]=0; ww_[i]=0
                for kk,(fn,w) in enumerate(fl): wi_[i,kk]=jn[fn]; ww_[i,kk]=w/t_
        WI.append(wi_); WW.append(ww_); lv,uv=z[pn+'_lv'],z[pn+'_uv']
        for tr in z[pn+'_lt']:
            r=[]
            for q in tr:
                k=(int(lv[q]),round(float(uv[q,0]),5),round(float(uv[q,1]),5))
                if k not in key: key[k]=len(src); src.append(n0+int(lv[q])); uvs.append(uv[q])
                r.append(key[k])
            idx.append(r)
        n0+=len(co)
    pos=np.concatenate(pos); print('body lod',l,'unique',len(pos),'render',len(src),'tris',len(idx)); k='b%d.'%l
    add(k+'p',pos,'i16s'); add(k+'part',np.concatenate(pt),'u8'); add(k+'wi',np.concatenate(WI),'u8'); add(k+'ww',w8(np.concatenate(WW)),'u8'); add(k+'src',np.array(src),'u16'); add(k+'uv',np.array(uvs),'u16n'); add(k+'idx',np.array(idx),'u16')
# ---- hair
lash=np.load(S+'/hair/lashes.npz'); 
for n in HAIR:
    z=np.load(S+'/hair/'+n+'.npz'); k='hair.'+n+'.'; add(k+'p',z['p'],'i16s'); add(k+'n',z['n'],'i8n'); add(k+'uv',z['uv'],'u16n'); add(k+'ao',z['ao'],'u8n'); add(k+'rnd',z['rnd'],'u8n'); add(k+'v',z['v'],'u8n'); add(k+'t',z['t'],'u16'); add(k+'I',z['I'],'u16'); add(k+'w',z['w'],'u8n'); H[k+'p']['ref']=str(z['ref'])
# lashes rotate with the lid instead of just sliding
lp=lash['p'].astype(float); LO=np.zeros((4,len(lp),3))
for i,e in enumerate(('blinkL','blinkR','wide','squint')):
    D=np.load(S+'/head/expr_'+e+'.npy').astype(float)
    for s in (0,1):
        m=np.where(lp[:,0]*(1-2*s)>0)[0]; mr=np.where((r0 if s==0 else r1)==8)[0]; c=eyec[s]; q=P[mr]-c; q2=q+D[mr]; an=np.arctan2(q2[:,1],q2[:,2])-np.arctan2(q[:,1],q[:,2]); d=((lp[m][:,None,:2]-P[mr][None,:,:2])**2).sum(2)+4*((lp[m][:,None,1]>c[1]-.35)!=(P[mr][None,:,1]>c[1]-.25)); ii=np.argsort(d,1)[:,:3]; a=an[ii].mean(1); v=lp[m]-c; y=np.cos(a)*v[:,1]+np.sin(a)*v[:,2]; zz=-np.sin(a)*v[:,1]+np.cos(a)*v[:,2]; LO[i,m]=np.stack([v[:,0],y,zz],1)-v
add('lash.ex',LO,'i16s')
# ---- skeleton + clips
add('sk.bind',np.array([q['b'] for q in J]),'f32'); add('sk.t',np.array([q['t'] for q in J]),'f32'); add('sk.r',np.array([q['r'] for q in J]),'f32'); clips={}
for c in ('a','b'):
    names=[q['n'] for q in SK[c]['J']]; o=[names.index(q['n']) for q in J]; hb=SK[c]['J'][0]['t'][1]
    for cn,v in SK[c]['clips'].items(): F=v['frames']; qa=np.array(v['q']).reshape(F,len(names),4)[:,o]; add('cl.'+c+'_'+cn+'.q',qa,'i16s'); add('cl.'+c+'_'+cn+'.h',np.array(v['h']).reshape(F,3),'f32'); clips[c+'_'+cn]={'frames':F,'dur':v['dur'],'hip':hb}
hdr={'arrays':H,'genes':GENES,'expr':EXPR,'hair':HAIR,'joints':[q['n'] for q in J],'parents':[q['p'] for q in J],'clips':clips,'eyec':[list(map(float,e)) for e in eyec],'eyeR':1.526,'nSkin':len(P),'off':off}
json.dump(hdr,open(S+'/out/people.json','w'),separators=(',',':')); gz=gzip.compress(bytes(buf),9,mtime=0); open(S+'/out/people.bin.gz','wb').write(gz); print('raw',len(buf)//1024,'KB gz',len(gz)//1024,'KB json',os.path.getsize(S+'/out/people.json')//1024,'KB')
