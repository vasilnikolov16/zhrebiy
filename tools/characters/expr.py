# Facial expression fields ("muscles") as smooth deformations of the head surface. Units: cm, full activation.
import numpy as np, sys, pickle, time
S=sys.argv[1]; sys.path.insert(0,S); from topo2 import *; from biharm import *
b=np.load(S+'/head/base.npz'); t=Topo(b); t.lips(); Bh=pickle.load(open(S+'/head/solver.pkl','rb')); P=t.P; N=t.N; x,y,z=P.T; bag=b['bag']; ax=np.abs(x)
sst=lambda a,c,v: (lambda q:q*q*(3-2*q))(np.clip((v-a)/(c-a),0,1))
def ball(p,r): return np.where(np.linalg.norm(P-np.array(p,float),axis=1)<r)[0]
C=[P[t.corner[0]],P[t.corner[1]]]; UC,LC=np.array(t.UC),np.array(t.LC)
outer=~bag
lipU=outer&t.upper&(t.du<1.15)&(z>10.8); lipL=outer&~t.upper&(t.dl<1.25)&(z>10.8)      # visible lips incl. border
class Fld:
    def __init__(s): s.i=[];s.t=[];s.w=[]
    def add(s,idx,d,w=1.0):
        idx=np.asarray(idx); 
        if idx.dtype==bool: idx=np.where(idx)[0]
        if len(idx)==0: return
        d=np.broadcast_to(np.asarray(d,float),(len(idx),3)) if np.ndim(d)<2 else d
        s.i.append(idx); s.t.append(d); s.w.append(np.full(len(idx),w) if np.ndim(w)==0 else w)
    def fix(s,m,w=1.0): s.add(m,[0,0,0],w)
    def solve(s): return Bh.solve(np.concatenate(s.i),np.concatenate(s.t),np.concatenate(s.w))
skull=(z<2.2)|(y>173.2); neck=(y<152.0)
eyeArea=(np.minimum(np.linalg.norm(P-t.eyec[0],axis=1),np.linalg.norm(P-t.eyec[1],axis=1))<1.95)
def rotx(p,ang,c):
    q=p-c; s_,c_=np.sin(ang),np.cos(ang); r=q.copy(); r[:,1]=c_*q[:,1]-s_*q[:,2]; r[:,2]=s_*q[:,1]+c_*q[:,2]; return r+c
def base(f,mouth=False,brow=False):
    f.fix(skull); f.fix(neck)
    if not mouth: f.fix((y<160.2)&(z>4)); 
    if not brow: f.fix((y>166.3)); f.fix(eyeArea)
def jawrot(p,deg=17.0): 
    c=np.array([0,161.4,3.4]); return rotx(p,np.radians(deg),c)-p
def lids(side,mode,shape='B'):
    ring=t.lids(0); mir=np.array([t.near((-p[0],p[1],p[2])) for p in P]) if side else None
    Q=P if shape=='B' else b['A']; cen=t.eyec[side].copy()
    if shape=='A': e=b['EA'][side]; cen=np.array([(e[:,0].min()+e[:,0].max())/2,(e[:,1].min()+e[:,1].max())/2,cen[2]+(e[:,2].max()-b['EB'][side][:,2].max())])
    r=ring.copy()
    if side: r=np.full(N,99); m=ring<99; idx=np.where(m)[0]; r[mir[idx]]=ring[idx]
    p=Q-cen; ph=np.arctan2(p[:,1],p[:,2]); sg=1 if side==0 else -1; xs=p[:,0]*sg
    mr=np.where(r==8)[0]; mid=(ph[mr].max()+ph[mr].min())/2
    ord_=mr[np.argsort(xs[mr])]; 
    # opening centre line between the two corners
    a_,c_=ord_[0],ord_[-1]; line=lambda q:np.interp(q,[xs[a_],xs[c_]],[ph[a_],ph[c_]])
    up=mr[ph[mr]>line(xs[mr])]; lo=mr[ph[mr]<=line(xs[mr])]
    def curve(idx):
        o=idx[np.argsort(xs[idx])]; X=np.concatenate([[xs[a_]],xs[o],[xs[c_]]]); Y=np.concatenate([[ph[a_]],ph[o],[ph[c_]]]); return lambda q:np.interp(q,X,Y)
    fu,fl=curve(up),curve(lo); isU=ph>line(xs)
    al=np.zeros(N); 
    if mode=='blink':
        close=lambda q: fl(q)+.10*(fu(q)-fl(q)); au=close(xs)-fu(xs)-.02; alow=close(xs)-fl(xs)+.01
    elif mode=='wide': k=np.clip(1-(xs/1.45)**2,0,1); au=np.radians(6.5)*k; alow=np.radians(-2.5)*k
    elif mode=='squint': k=np.clip(1-(xs/1.55)**2,0,1); au=np.radians(-5.0)*k; alow=np.radians(8.5)*k
    I=[];A=[];W=[]
    m=(r<=8)&isU; I.append(np.where(m)[0]); A.append(au[m]); m=(r<=8)&~isU; I.append(np.where(m)[0]); A.append(alow[m])
    far=((r>=15)&(np.linalg.norm(p,axis=1)<4.5))|(np.linalg.norm(p,axis=1)>=2.55)|((xs<-1.55)&(r>=10))|((xs>1.75)&(r>=11)); I.append(np.where(far)[0]); A.append(np.zeros(far.sum()))
    i=np.concatenate(I); a=np.concatenate(A)[:,None]; al=Bh.solve(i,a)[:,0]
    al=np.where(np.linalg.norm(p,axis=1)<3.2,al,0)
    d=np.zeros((N,3)); m=np.abs(al)>1e-5; q=p[m]; an=-al[m]; s_,c__=np.sin(an),np.cos(an)   # +angle lifts towards +y
    nq=q.copy(); nq[:,1]=c__*q[:,1]-s_*q[:,2]; nq[:,2]=s_*q[:,1]+c__*q[:,2]; d[m]=nq-q
    return d,al,cen
def make(name):
    f=Fld()
    if name=='jawOpen':
        J=jawrot(P); base(f,mouth=True); f.fix(y>162.0)
        f.fix(outer&t.upper&(y>159.3)&(ax<1.5)&(z>10)); f.fix(lipU&(ax<.9),.2); 
        el=lambda I:np.sqrt(np.clip(1-(np.abs(P[I,0])/2.33)**2,0,1)); fl=.44+.56*el(LC); fu=.44*(1-el(UC)**.8)
        inw=lambda I,k:np.c_[-np.sign(P[I,0])*.16*k,0*k,0*k]
        f.add(LC,J[LC]*fl[:,None]+inw(LC,sst(1.0,2.35,np.abs(P[LC,0])))); f.add(UC[(np.abs(P[UC,0])<2.25)],(J[UC]*fu[:,None]+inw(UC,sst(1.2,2.35,np.abs(P[UC,0]))))[np.abs(P[UC,0])<2.25])
        chin=outer&~t.upper&(y<156.3)&(y>152.7)&(z>8.6)&(ax<3.6); f.add(chin,J[chin]*1.0); jl=outer&(y<157.5)&(y>152.9)&(z>4.5)&(z<=8.6); f.add(jl,J[jl]*.92,.02)
        lb=bag&~t.upper&(t.dl>.35)&(ax<2.2); f.add(lb,J[lb]*.95,.3); ub=bag&t.upper&(t.du>.6)&(ax<2.2); f.fix(ub,.3); f.add(ball((3.6,157.4,10.4),.5),J[ball((3.6,157.4,10.4),.5)]*.45,.02); f.add(ball((-3.6,157.4,10.4),.5),J[ball((-3.6,157.4,10.4),.5)]*.45,.02)
    elif name in('smileL','smileR'):
        s=0 if name=='smileL' else 1; sg=1-2*s; base(f,mouth=True); f.fix((y>163.2)&(ax>.2)&~((y<165)&(x*sg>1.5)),.6); f.fix((y>166)); f.fix(outer&(y<154.6)); f.fix(ball((0,162.5,13.8),1.0)); f.fix((x*sg<-1.2))
        cd=np.array([sg*.98,.70,-.95])
        for I in (UC,LC):
            k=np.clip(P[I,0]*sg/2.3,0,1); q=k**1.25; f.add(I,q[:,None]*cd+np.c_[0*q,.04*(1-q)*(P[I,0]*sg>-1),-.12*(1-np.abs(k-.35))*(P[I,0]*sg>-.6)])
        L=(lipU|lipL)&(x*sg>.0); k=np.clip(x[L]*sg/2.3,0,1)**1.25; f.add(L,k[:,None]*cd*np.array([.9,.92,.9]),.05)
        f.add(ball((sg*4.3,160.9,10.0),.75),[sg*.10,.50,.42],.15); f.add(ball((sg*2.9,160.0,11.4),.5),[sg*.36,.50,.16],.25); f.add(ball((sg*3.5,159.0,10.7),.4),[sg*.55,.55,-.10],.06); f.add(ball((sg*3.3,163.7,10.6),.5),[0,.12,.06],.3); f.add(ball((sg*5.4,158.6,8.0),.7),[sg*.18,.18,.0],.05)
    elif name=='upperLip':
        base(f,mouth=True); f.fix(y>162.6); f.fix(outer&~t.upper&(t.dl>.02)); f.fix(LC)
        a=np.abs(P[UC,0]); k=1-sst(.7,2.3,a)*.92; f.add(UC,np.c_[0*k,.50*k,.10*k]); m=lipU&(ax<2.1); k=1-sst(.7,2.3,ax[m])*.9; f.add(m,np.c_[0*k,.44*k,.10*k],.03); f.add(ball((1.7,161.0,12.2),.4),[.04,.12,.02],.2); f.add(ball((-1.7,161.0,12.2),.4),[-.04,.12,.02],.2)
        ub=bag&t.upper&(t.du>.9); f.fix(ub,.2)
    elif name=='lowerLip':
        base(f,mouth=True); f.fix(outer&t.upper&(t.du>.02)); f.fix(UC); f.fix(y<154.2)
        a=np.abs(P[LC,0]); k=1-sst(.8,2.3,a)*.92; f.add(LC,np.c_[0*k,-.50*k,.06*k]); m=lipL&(ax<2.1); k=1-sst(.8,2.3,ax[m])*.9; f.add(m,np.c_[0*k,-.42*k,.12*k],.03); lb=bag&~t.upper&(t.dl>.9); f.fix(lb,.2)
    elif name=='frown':
        base(f,mouth=True); f.fix(y>161.8); f.fix(outer&(y<153.2))
        for I in (UC,LC):
            k=np.clip(np.abs(P[I,0])/2.3,0,1)**1.7; f.add(I,np.c_[np.sign(P[I,0])*.12*k,-.72*k+.14*(1-k),-.12*k+.05*(1-k)])
        f.add(ball((0,155.0,12.6),.7),[0,.26,.16],.2); f.add(ball((3.1,156.0,10.4),.5),[.05,-.35,.05],.1); f.add(ball((-3.1,156.0,10.4),.5),[-.05,-.35,.05],.1); f.add(ball((2.6,159.6,11.6),.4),[0,-.12,0],.1); f.add(ball((-2.6,159.6,11.6),.4),[0,-.12,0],.1)
    elif name=='pucker':
        base(f,mouth=True); f.fix(y>161.9); f.fix(outer&(y<153.0))
        for I,dy in ((UC,.10),(LC,-.12)):
            k=np.clip(np.abs(P[I,0])/2.3,0,1); f.add(I,np.c_[-np.sign(P[I,0])*1.12*k**1.1,dy*(1-k**2),.62-.05*k+.45*k**2])
        for m,dy in ((lipU,.10),(lipL,-.06)):
            k=np.clip(ax[m]/2.3,0,1); f.add(m,np.c_[-np.sign(x[m])*.95*k**1.1,dy+0*k,.55+.35*k**2],.04)
        f.add(ball((3.9,158.0,10.0),.6),[-.45,.0,.12],.05); f.add(ball((-3.9,158.0,10.0),.6),[.45,.0,.12],.05)
    elif name=='press':
        base(f,mouth=True); f.fix(y>161.2); f.fix(outer&(y<154.0)); f.add(np.concatenate([UC,LC]),np.c_[np.sign(P[np.concatenate([UC,LC]),0])*.14*np.clip(np.abs(P[np.concatenate([UC,LC]),0])/2.3,0,1),.02-.10*np.clip(np.abs(P[np.concatenate([UC,LC]),0])/2.3,0,1)**2,np.full(len(UC)+len(LC),-.16)])
        m=lipU&(ax<1.7); k=1-(ax[m]/2.0)**2; f.add(m,np.c_[0*k,-.36*np.clip(t.du[m]/.9,0,1)*k,-.20+0*k],.05); m=lipL&(ax<1.7); k=1-(ax[m]/2.0)**2; f.add(m,np.c_[0*k,.36*np.clip(t.dl[m]/.9,0,1)*k,-.18+0*k],.05)
    elif name=='puff':
        base(f,mouth=True); f.fix(y>162.8); f.fix(outer&(y<152.9)); f.fix(ball((0,161.0,14.3),1.2))
        for sg in (1,-1): f.add(ball((sg*4.7,158.0,8.7),1.1),[sg*.95,.0,.62],.1); f.add(ball((sg*2.7,159.4,11.5),.5),[sg*.12,.0,.45],.1)
        k=np.concatenate([UC,LC]); f.add(k,np.c_[-np.sign(P[k,0])*.18*np.clip(np.abs(P[k,0])/2.3,0,1),0*k,.16+.12*np.clip(np.abs(P[k,0])/2.3,0,1)])
    elif name=='sneer':
        base(f,mouth=True,brow=True); f.fix(y>169.5); f.fix(outer&~t.upper); f.fix(LC); f.fix(eyeArea,.3)
        a=np.abs(P[UC,0]); k=np.exp(-((a-1.2)/.8)**2); f.add(UC,np.c_[0*k,.30*k,.05*k])
        for sg in (1,-1): f.add(ball((sg*1.65,161.1,12.3),.45),[sg*.10,.42,-.02]); f.add(ball((sg*2.2,160.4,12.0),.35),[sg*.05,.36,.12],.2); f.add(ball((sg*1.3,166.6,11.3),.45),[-sg*.16,-.26,.06],.2)
        f.add(ball((0,161.4,14.4),.4),[0,.10,-.03]); f.add(ball((0,165.0,11.9),.35),[0,-.06,.05],.2)
    elif name=='browInner':
        base(f,brow=True); f.fix(y<164.4); f.fix(eyeArea,.5); f.add(ball((0,167.3,12.0),.6),[0,.55,.03],.3)
        for sg in (1,-1): f.add(ball((sg*1.15,166.9,11.6),.45),[-sg*.06,.95,.04]); f.add(ball((sg*2.5,167.1,11.4),.4),[0,.42,.02],.4); f.add(ball((sg*4.7,166.8,9.6),.5),[0,-.10,0],.4)
        f.add(ball((0,169.8,11.8),.7),[0,.40,-.03],.05); f.fix(y>172.2)
    elif name in('browOutL','browOutR'):
        sg=1 if name=='browOutL' else -1; base(f,brow=True); f.fix(y<164.2); f.fix(eyeArea,.35); f.fix(x*sg<.2); f.add(ball((sg*3.4,167.2,11.1),.5),[0,.92,.02]); f.add(ball((sg*4.7,166.9,9.8),.5),[sg*.04,.78,.02]); f.add(ball((sg*2.1,167.0,11.5),.4),[0,.42,.03],.5); f.add(ball((sg*3.8,169.6,10.8),.7),[0,.40,-.02],.05); f.fix(y>172.2)
    elif name=='browDown':
        base(f,brow=True); f.fix(y<163.6); f.fix(eyeArea,.12)
        for sg in (1,-1): f.add(ball((sg*1.15,166.7,11.6),.5),[-sg*.34,-.58,.18]); f.add(ball((sg*2.6,167.0,11.4),.45),[-sg*.20,-.46,.12]); f.add(ball((sg*4.4,166.9,9.9),.5),[-sg*.05,-.22,.02],.5)
        f.add(ball((0,165.9,11.9),.35),[0,-.18,.12],.3); f.fix(y>171.0)
    elif name in('blinkL','blinkR','wide','squint'):
        if name[:5]=='blink': d,al,_=lids(0 if name[-1]=='L' else 1,'blink')
        else:
            d=lids(0,name)[0]+lids(1,name)[0]
            if name=='squint':
                base(f,mouth=True); f.fix(y>166.2); f.fix(y<159.6); f.fix(eyeArea&(np.minimum(np.linalg.norm(P-t.eyec[0],axis=1),np.linalg.norm(P-t.eyec[1],axis=1))<1.75))
                for sg in (1,-1): f.add(ball((sg*4.0,162.3,10.2),.7),[0,.30,.12],.2); f.add(ball((sg*5.3,164.7,8.7),.4),[-sg*.10,.04,.05],.2)
                d=d+f.solve()
        return d
    elif name in('blinkL_A','blinkR_A'): return lids(0 if name[5]=='L' else 1,'blink','A')[0]
    d=f.solve(); cap=np.linalg.norm(np.concatenate(f.t),axis=1).max()*1.05; ln=np.linalg.norm(d,axis=1); m=bag&(ln>cap); d[m]*=(cap/ln[m])[:,None]; d[ln<.004]=0; return d
ALL=['jawOpen','smileL','smileR','upperLip','lowerLip','frown','pucker','press','puff','sneer','browInner','browOutL','browOutR','browDown','blinkL','blinkR','wide','squint','blinkL_A','blinkR_A']
if __name__=='__main__':
    for n in (sys.argv[2:] or ALL):
        s=time.time(); d=make(n); np.save(S+'/head/expr_'+n+'.npy',d.astype(np.float32)); print(n,'max',np.linalg.norm(d,axis=1).max().round(2),'t',round(time.time()-s,1))
