# Hair / beard / lash library. Every style = cards bound to the head surface. Usage: h8_hair.py S style...
import numpy as np, sys, pickle, os
S=sys.argv[1]; sys.path.insert(0,S); from rast import *
b=np.load(S+'/head/base.npz'); P,A,T,bag=b['P'],b['A'],b['T'],b['bag']; off=b['offA']; rng=np.random.default_rng(7)
sst=lambda a,c,v:(lambda q:q*q*(3-2*q))(np.clip((np.asarray(v,float)-a)/(c-a),0,1))
nz=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
NP,NA=vnormals(P,T),vnormals(A,T); C0=np.array([0,166.5,2.0])
eyec=[np.array([3.15,164.957,9.333]),np.array([-3.149,164.957,9.333])]
skinv=np.where(~bag&(np.minimum(*[np.linalg.norm(P-e,axis=1) for e in eyec])>1.62)|(~bag&(P[:,2]>10.9)))[0]
# per-vertex scalp amount from the painted masks
fu=pickle.load(open(S+'/head/faces_uv.pkl','rb')); cl=np.load(S+'/tex/clean.npz'); 
def pervert(img):
    h,w=img.shape; a=np.zeros(len(P)); n=np.zeros(len(P))
    for f,u,g in zip(fu['faces'],fu['uv'],fu['bag']):
        if g: continue
        x=np.clip((u[:,0]*w).astype(int),0,w-1); y=np.clip(((1-u[:,1])*h).astype(int),0,h-1); a[f]+=img[y,x]/255; n[f]+=1
    return a/np.maximum(n,1)
scB,scA=pervert(cl['scB']),pervert(cl['scA'])
def knn(p,shape,k=4):
    V=(P if shape=='P' else A)[skinv]; I=np.zeros((len(p),k),int); D=np.zeros((len(p),k))
    for s in range(0,len(p),512):
        d=((p[s:s+512,None]-V[None])**2).sum(2); i=np.argpartition(d,k,axis=1)[:,:k]; I[s:s+512]=i; D[s:s+512]=np.take_along_axis(d,i,1)
    w=1/(D+.05); return skinv[I],w/w.sum(1,keepdims=True),np.sqrt(D.min(1))
def surf(p,shape='P',k=7):
    V=(P if shape=='P' else A)[skinv]; N=(NP if shape=='P' else NA)[skinv]; out=np.zeros_like(p); on=np.zeros_like(p)
    for s in range(0,len(p),512):
        q=p[s:s+512]; d=((q[:,None]-V[None])**2).sum(2); i=np.argpartition(d,k,axis=1)[:,:k]; dd=np.take_along_axis(d,i,1); w=1/(dd+.12)**1.5; w/=w.sum(1,keepdims=True); out[s:s+512]=(V[i]*w[...,None]).sum(1); on[s:s+512]=(N[i]*w[...,None]).sum(1)
    return out,nz(on)
class Hair:
    def __init__(s,ref): s.ref=ref; s.p=[];s.uv=[];s.r=[];s.t=[];s.n=0;s.tint=[];s.v=[]
    def add(s,p,uv,tri,rnd,tint=0.0): s.p.append(p); s.uv.append(uv); s.t.append(np.asarray(tri)+s.n); s.r.append(np.full(len(p),rnd)); s.tint.append(np.full(len(p),tint)); s.n+=len(p); vv=np.asarray(uv)[:,1]; s.v.append((vv-vv.min())/max(np.ptp(vv),1e-6))
    def ribbon(s,path,side,width,rect,which='b',rnd=None,arch=.12,flip=False):
        """path (K,3), side (K,3) unit across vectors, width scalar or (K,), rect u0,v0,u1,v1 (root at v0)"""
        K=len(path); w=np.broadcast_to(width,(K,))[:,None]; up=nz(np.cross(np.gradient(path,axis=0),side)); c=path+up*w*arch; a=path-side*w/2; d=path+side*w/2; u0,v0,u1,v1=rect
        if flip: u0,u1=u1,u0
        t=np.linspace(0,1,K); v=v0+(v1-v0)*t; o=.5 if which=='a' else 0; uv=np.stack([np.stack([np.full(K,u0*.5+o),v*.5+.5],1),np.stack([np.full(K,(u0+u1)*.25+o),v*.5+.5],1),np.stack([np.full(K,u1*.5+o),v*.5+.5],1)],1).reshape(-1,2)
        p=np.stack([a,c,d],1).reshape(-1,3); tr=[]
        for k in range(K-1):
            i=3*k
            for q in (0,1): tr+=[(i+q,i+q+1,i+3+q),(i+q+1,i+4+q,i+3+q)]
        s.add(p,uv,tr,rng.random() if rnd is None else rnd)
    def save(s,name,soft=.75,aoR=2.0,keepn=False):
        p=np.concatenate(s.p); uv=np.concatenate(s.uv); r=np.concatenate(s.r); t=np.concatenate(s.t); I,w,d=knn(p,s.ref); sp,sn=surf(p,s.ref); g=vnormals(p,t); out=nz(p-C0)*.5+sn*.5; g=np.where(((g*out).sum(1)<0)[:,None],-g,g); n=nz(out*soft+g*(1-soft)); h=((p-sp)*sn).sum(1); ao=.32+.68*sst(-.05,aoR,h)
        o=np.argsort(np.array([r[q[0]] for q in t]),kind='stable'); t=t[o]
        np.savez(S+'/hair/'+name+'.npz',p=p.astype(np.float32),n=n.astype(np.float32),uv=uv.astype(np.float32),ao=ao.astype(np.float32),rnd=r.astype(np.float32),v=np.concatenate(s.v).astype(np.float32),t=t,I=I,w=w.astype(np.float32),ref=s.ref); print('%-10s verts %5d tris %5d'%(name,len(p),len(t)))
# ---------- existing cards
def source(tag,part):
    z=np.load(S+'/dump/'+tag+'_mesh.npz'); co=z[part+'_co'].astype(float)-(off if tag=='a' else 0); lv=z[part+'_lv']; uv=z[part+'_uv']; F=[(lv[s:s+c],uv[s:s+c]) for s,c in zip(z[part+'_ps'],z[part+'_pt'])]; N=len(co); par=np.arange(N)
    def f(x):
        while par[x]!=x: par[x]=par[par[x]]; x=par[x]
        return x
    for v,_ in F:
        for a in v[1:]:
            r,q=f(v[0]),f(a)
            if r!=q: par[q]=r
    g={}
    for v,u in F: g.setdefault(f(v[0]),[]).append((v,u))
    ref='P' if tag=='b' else 'A'; sp,sn=surf(co,ref); out=[]
    for k,fs in g.items():
        key={}; p=[];q=[];tr=[]
        for v,u in fs:
            ix=[]
            for a,c in zip(v,u):
                h=(int(a),round(float(c[0]),4),round(float(c[1]),4))
                if h not in key: key[h]=len(p); p.append(a); q.append(c)
                ix.append(key[h])
            for i in range(1,len(ix)-1): tr.append((ix[0],ix[i],ix[i+1]))
        p=np.array(p); q=np.array(q); dist=((co[p]-sp[p])*sn[p]).sum(1); lo=q[:,1]<q[:,1].min()+.02; rt=co[p][lo].mean(0); out.append(dict(p=co[p],s=sp[p],n=sn[p],uv=np.stack([q[:,0]*.5+(.5 if tag=='a' else 0),q[:,1]*.5+.5],1),t=tr,root=rt,v=(q[:,1]-q[:,1].min())/max(np.ptp(q[:,1]),1e-6)))
    return ref,out
def derive(name,tag,part,keep=lambda c:True,move=None,soft=.75,aoR=2.0,extra=None):
    ref,cs=source(tag,part); h=Hair(ref)
    for c in cs:
        if not keep(c): continue
        p=c['p'] if move is None else move(c)
        h.add(p,c['uv'],c['t'],rng.random())
    if extra: extra(h)
    h.save(name,soft,aoR)
# ---------- generated cards
def scalp(n,mask,shape='P',seed=1,lo=.5):
    V=P if shape=='P' else A; r=np.random.default_rng(seed); ok=(mask[T]>lo).all(1); Tr=T[ok]; ar=np.linalg.norm(np.cross(V[Tr[:,1]]-V[Tr[:,0]],V[Tr[:,2]]-V[Tr[:,0]]),axis=1); i=r.choice(len(Tr),n*4,p=ar/ar.sum()); u=r.random((n*4,2)); f=u.sum(1)>1; u[f]=1-u[f]; q=V[Tr[i,0]]*(1-u.sum(1,keepdims=True))+V[Tr[i,1]]*u[:,:1]+V[Tr[i,2]]*u[:,1:]
    R=np.sqrt(ar.sum()/2/n)*.80; keep=[]
    for p in q:
        if all(np.linalg.norm(p-k)>R for k in keep[-10**6:]) : keep.append(p)
        if len(keep)>=n: break
    k=np.array(keep); s,no=surf(k,shape); return k,no
def grow(h,roots,normals,dirs,L,K,height,width,rects,which='b',gravity=0,shape='P',wave=0,stick=1.0,taper=.55,follow=True,seed=5):
    """march cards over the skull: dirs = tangent directions, height(t)= distance from skin"""
    r=np.random.default_rng(seed); M=len(roots); L=np.broadcast_to(L,(M,)); st=(L/(K-1))[:,None]; p=roots+normals*height(0); d=dirs.copy(); path=[p]; ns=[normals]
    for k in range(1,K):
        t=k/(K-1); d=nz(d+np.array([0,-1,0])*gravity*(1/(K-1))*1.0); q=p+d*st; s,n=surf(q,shape); e=((q-s)*n).sum(1,keepdims=True); hd=height(t); 
        near=(e<6) if follow else (e<hd); q=np.where(near&((e<hd)|(stick>0)),q+n*(hd-e)*np.where(e<hd,1.0,stick),q); d=nz(q-p); d=np.where(near,nz(d-(d*n).sum(1,keepdims=True)*n*.6),d); p=q; path.append(p); ns.append(n)
    path=np.stack(path,1); ns=np.stack(ns,1); tan=np.gradient(path,axis=1); side=nz(np.cross(ns,tan))
    if wave: 
        ph=r.random((M,1))*6.28; t=np.linspace(0,1,K)[None]; path=path+side*(np.sin(t*9+ph)*wave*t)[...,None]
    for m in range(M):
        rc=rects[r.integers(len(rects))]; h.ribbon(path[m],side[m],width*(1-np.linspace(0,1,K)**2*(1-taper))*(.8+.4*r.random()),rc,which,flip=r.random()<.5)
B_spk=[(.16,.81,.30,.995),(.315,.81,.455,.995)]; B_mid=[(.01,.51,.147,.78),(.16,.51,.30,.79),(.315,.51,.455,.79)]; B_long=[(.01,.01,.15,.485),(.165,.01,.30,.49)]; B_wavy=[(.625,.51,.765,.79)]; A_long=[(.005,.01,.15,.49),(.16,.01,.30,.485),(.475,.01,.61,.49)]
def curls(h,roots,no,L,rad,turns,width,rects,K=9,seed=3,lift=.5):
    r=np.random.default_rng(seed)
    for p,n in zip(roots,no):
        a=nz(np.cross(n,r.normal(size=3))); c=np.cross(n,a); l=L*(.75+.5*r.random()); R=rad*(.7+.6*r.random()); t=np.linspace(0,1,K); th=t*turns*2*np.pi*(1 if r.random()<.5 else -1)+r.random()*6.28; rr=R*sst(0,.3,t); path=p+n*(t[:,None]*l*lift+.05)+a*(np.cos(th)*rr)[:,None]+c*(np.sin(th)*rr)[:,None]+(a*(r.random()-.5)+c*(r.random()-.5))*(t[:,None]*l*.7); tan=nz(np.gradient(path,axis=0)); side=nz(np.cross(tan,n+tan*.01)+.35*n)
        h.ribbon(path,side,width*(.8+.4*r.random()),rects[r.integers(len(rects))],'b',arch=.2)
def mk(name):
    if name=='messy': derive(name,'b','Hair')
    elif name=='slick': derive(name,'a','Hair')
    elif name=='crew': derive(name,'b','Hair',move=lambda c:c['s']+(c['p']-c['s'])*.48,aoR=1.1)
    elif name=='big': 
        def mv(c): k=1.0+.75*sst(166,172,c['root'][1]); return c['s']+(c['p']-c['s'])*k
        derive(name,'b','Hair',move=mv,aoR=3.2)
    elif name=='quiff':
        def mv(c):
            f=sst(3.5,8,c['root'][2])*sst(169.5,172,c['root'][1]); d=c['p']-c['s']; q=c['s']+d*(1+1.0*f)*(1-.45*sst(170.5,167,c['root'][1])); q=q+np.array([0,.9,-.5])*f*(c['v'][:,None]**1.5); return q
        derive(name,'a','Hair',move=mv,aoR=2.6)
    elif name=='receding': derive(name,'b','Hair',keep=lambda c:not (c['root'][2]>3.2+1.2*np.sin(c['root'][0]*.9) and c['root'][1]>168.5) and not(abs(c['root'][0])>4.4 and c['root'][2]>3.6),move=lambda c:c['s']+(c['p']-c['s'])*.62,aoR=1.3)
    elif name=='horseshoe': derive(name,'b','Hair',keep=lambda c:c['root'][1]<169.6 and c['root'][2]<5.2 and c['p'][:,1].max()<172.2,move=lambda c:c['s']+(c['p']-c['s'])*.70,aoR=1.3)
    elif name=='mohawk':
        ref,cs=source('b','Hair'); h=Hair(ref)
        for c in cs:
            x,y,z=c['root']
            if abs(x)<2.3 and (y>169 or z<-3) and y>158:
                f=1.1+1.0*sst(166,172,y); q=c['s']+(c['p']-c['s'])*f; q[:,0]*=1-.45*c['v']; h.add(q,c['uv'],c['t'],rng.random())
        r,n=scalp(230,np.where((np.abs(P[:,0])<2.0)&(P[:,1]>167.5),scB,0),seed=4); d=nz(n*np.array([.25,1,1])+np.array([0,.25,-.25])); 
        for p,q,dd in zip(r,n,d):
            L=2.6+2.2*sst(166,173,p[1])*(1-.35*sst(3,9,p[2])); t=np.linspace(0,1,5)[:,None]; path=p+dd*t*L+np.array([-p[0]*.55,0,-.5])*t**2; s=nz(np.cross(dd,[0,0,1.])+rng.normal(size=3)*.5); s=nz(s-(s*dd).sum()*dd); h.ribbon(path,np.tile(s,(5,1)),1.5,B_spk[rng.integers(2)],'b')
        h.save(name,.6,3.6)
    elif name=='curly':
        h=Hair('P'); m=np.where((P[:,1]>165.2)|(P[:,2]<0),scB,0); r,n=scalp(620,m,seed=2); hi=sst(163,171,r[:,1]); 
        k=hi>.35; curls(h,r[k],n[k],3.1,.55,1.25,1.15,B_wavy+B_mid,K=9,seed=3,lift=.62); curls(h,r[~k],n[~k],1.5,.35,1.0,.95,B_wavy+B_spk,K=6,seed=4,lift=.5); h.save(name,.55,2.2)
    elif name=='afro':
        h=Hair('P'); r,n=scalp(560,np.where((P[:,1]>163.5)|(P[:,2]<-1),scB,0),seed=6); d=nz(n*.55+nz(r-C0)*.45); hi=.55+.45*sst(160,170,r[:,1]); base=r+d*(2.3*hi)[:,None]; curls(h,base,d,2.6,.62,1.3,1.35,B_wavy+B_mid,K=8,seed=8,lift=.60); curls(h,r+d*.4,d,2.6,.6,1.2,1.5,B_mid,K=6,seed=9,lift=.7); h.save(name,.62,4.6)
    elif name=='long':
        h=Hair('P'); r,n=scalp(300,np.where(P[:,1]>167.2,scB,0),seed=11); sg=np.where(np.abs(r[:,0])<.15,np.sign(rng.normal(size=len(r))),np.sign(r[:,0])); d=nz(np.c_[sg*(1.2-.05*np.abs(r[:,0])),0*sg-.15,-.55-.05*r[:,2]]); d=nz(d-(d*n).sum(1,keepdims=True)*n)
        grow(h,r,n,d,19+3*rng.random(len(r))-.35*(173-r[:,1]),12,lambda t:.25+.75*np.sin(min(t*2.2,1)*1.57)+.25*t,2.1,B_long+B_long,'b',gravity=9.0,wave=.45,stick=.55,seed=12); h.save(name,.7,1.6)
    elif name=='mullet':
        def ex(h):
            r,n=scalp(130,np.where((P[:,2]<-1.0)&(P[:,1]<169.5)&(P[:,1]>160),scB,0),seed=13); d=nz(np.c_[r[:,0]*.05,-1+0*r[:,0],-.25+0*r[:,0]]); d=nz(d-(d*n).sum(1,keepdims=True)*n); grow(h,r,n,d,9.5+2*rng.random(len(r)),8,lambda t:.35+.9*t,1.9,B_long,'b',gravity=3.0,wave=.3,stick=.35,seed=14)
        derive(name,'b','Hair',extra=ex)
    elif name in('bun','topknot'):
        h=Hair('P'); m=np.where(P[:,1]>(168.6 if name=='topknot' else 150),scB,0); r,n=scalp(300 if name=='bun' else 210,m,seed=15); Bp=np.array([0,174.6,-5.2]); d=nz(Bp-r); d=nz(d-(d*n).sum(1,keepdims=True)*n); L=np.linalg.norm(Bp-r,axis=1)*1.06; grow(h,r,n,d,np.maximum(L,1.2),8,lambda t:.10+.30*np.sin(t*3.14)+.18*t,1.7,B_long+A_long[:0],'b',stick=1,taper=.6,seed=16)
        c=Bp+np.array([0,1.55,-1.5]); q=np.random.default_rng(17)
        for i in range(46):
            ax_=nz(q.normal(size=3)); a=nz(np.cross(ax_,[.3,1,.2])); e=np.cross(ax_,a); R=1.85*(.75+.35*q.random()); th=np.linspace(0,4.4,9)+q.random()*6.28; path=c+(a*np.cos(th)[:,None]+e*np.sin(th)[:,None])*R*np.array([1.05,.85,1.0])+ax_*(q.random()-.5)*1.1; rad=nz(path-c); tan=nz(np.gradient(path,axis=0)); h.ribbon(path,nz(np.cross(tan,rad)),1.25,B_long[q.integers(2)],'b',arch=.15)
        h.save(name,.7,.9)
    elif name=='bowl':
        h=Hair('P'); r,n=scalp(420,np.where(P[:,1]>168.3,scB,0),seed=18); cr=np.array([0,176.2,-1.5]); d=nz((r-cr)*np.array([1,0,1])+rng.normal(size=r.shape)*.25+np.array([0,-.2,0])); d=nz(d-(d*n).sum(1,keepdims=True)*n); fr=sst(2,8,r[:,2]); end=np.where(r[:,2]>1,168.0,164.0); L=np.clip((r[:,1]-end)*.95+np.linalg.norm((r-cr)[:,[0,2]],axis=1)*-.15+3.6,2.6,11.5); grow(h,r,n,d,L,8,lambda t:.25+.85*np.sin(min(t*1.6,1)*1.57),2.0,B_mid+B_long,'b',gravity=3.2,stick=.9,taper=.8,seed=19); h.save(name,.8,1.3)
    elif name=='dreads':
        h=Hair('P'); r,n=scalp(74,np.where(P[:,1]>165.5,scB,0),seed=20); q=np.random.default_rng(21); K=11; d=nz(np.c_[r[:,0]*.35,np.full(len(r),.2),-.5-.1*r[:,2]]); d=nz(n*.5+d); M=len(r); L=(11+5*q.random(M)); p=r-n*.1; path=[p]
        for k in range(1,K):
            t=k/(K-1); d=nz(d+np.array([0,-1,0])*.62*(.4+t)); s0=p+d*(L/(K-1))[:,None]; s,nn=surf(s0); e=((s0-s)*nn).sum(1,keepdims=True); s0=np.where(e<.75,s0+nn*(.75-e),s0); d=nz(s0-p); p=s0; path.append(p)
        path=np.stack(path,1)
        for m in range(M):
            W=path[m]+np.cumsum(q.normal(size=(K,3))*.09,0); tan=nz(np.gradient(W,axis=0)); a=nz(np.cross(tan,[.2,.1,1.])); c=np.cross(tan,a); rad=(.42*(.85+.3*q.random()))*np.array([.9]+[1.0]*(K-3)+[.85,.35])*(1+.12*np.sin(np.arange(K)*2.1+m)); ring=np.linspace(0,2*np.pi,7); pts=(W[:,None]+a[:,None]*np.cos(ring)[None,:,None]*rad[:,None,None]+c[:,None]*np.sin(ring)[None,:,None]*rad[:,None,None]).reshape(-1,3); uv=np.stack([np.tile((.03+.10*np.linspace(0,1,7))*.5,K),np.repeat((.06+.30*np.linspace(0,1,K))*.5+.5,7)],1); tr=[]
            for k in range(K-1):
                for j in range(6): i=k*7+j; tr+=[(i,i+1,i+7),(i+1,i+8,i+7)]
            h.add(pts,uv,tr,q.random())
        h.save(name,.35,1.4)
    # ---- beards (A's beard cards)
    elif name=='beard': derive(name,'a','Beard',soft=.6,aoR=1.1)
    elif name=='beardShort': derive(name,'a','Beard',move=lambda c:c['s']+(c['p']-c['s'])*.5,soft=.6,aoR=.7)
    elif name=='beardLong':
        def mv(c): f=sst(157.6,155.2,c['root'][1]); q=c['p'].copy(); k=c['v'][:,None]**1.2*f; q+=np.array([0,-3.4,.35])*k*(1-.08*abs(c['root'][0])); q[:,0]*=1-.18*k[:,0]; return q
        derive(name,'a','Beard',move=mv,soft=.6,aoR=1.6)
    elif name=='goatee': derive(name,'a','Beard',keep=lambda c:(abs(c['root'][0])<2.75 and c['root'][2]>8.6),move=lambda c:c['s']+(c['p']-c['s'])*.85,soft=.6,aoR=1.0)
    elif name=='mustache':
        def mv(c): return c['s']+(c['p']-c['s'])*1.15
        derive(name,'a','Beard',keep=lambda c:c['root'][1]>158.3 and abs(c['root'][0])<3.0 and c['root'][2]>9.8,move=mv,soft=.6,aoR=.9)
    elif name=='chinstrap': derive(name,'a','Beard',keep=lambda c:not (c['root'][1]>157.0 and abs(c['root'][0])<3.4 and c['root'][2]>8.8) and not(abs(c['root'][0])<2.2 and c['root'][1]>155.6),move=lambda c:c['s']+(c['p']-c['s'])*.55,soft=.6,aoR=.8)
    elif name=='lashes': derive(name,'b','Eyelashes',soft=.9,aoR=.1)
HAIR=['messy','slick','crew','big','quiff','receding','horseshoe','mohawk','curly','afro','long','mullet','bun','topknot','bowl','dreads']; BEARD=['beard','beardShort','beardLong','goatee','mustache','chinstrap','lashes']
if __name__=='__main__':
    for n in sys.argv[2:]: mk(n)
