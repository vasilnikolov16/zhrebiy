# Identity axes ("genes"): smooth, symmetric shape changes of the head. +1 = strong but believable.
import numpy as np, sys, pickle
S=sys.argv[1]; _a=sys.argv; sys.argv=[_a[0],S]; exec(open(S+'/expr.py').read().split("def make(name):")[0]); sys.argv=_a
A=b['A']; X=A-P; ring0=t.lids(0); mirr=np.array([t.near((-p[0],p[1],p[2])) for p in P]); ring1=np.full(N,99); q_=np.where(ring0<99)[0]; ring1[mirr[q_]]=ring0[q_]; RG=[ring0,ring1]
lidm=[RG[s]<=11 for s in (0,1)]; allLips=np.where(lipU|lipL)[0]
def eyeRigid(f,dx=0,dy=0,dz=0,sc=1.0,tilt=0,w=1.0):
    ev=[]
    for s in (0,1):
        sg=1-2*s; m=lidm[s]; c=t.eyec[s]; q=P[m]-c; an=np.radians(tilt)*sg; r=q.copy(); r[:,0]=np.cos(an)*q[:,0]-np.sin(an)*q[:,1]; r[:,1]=np.sin(an)*q[:,0]+np.cos(an)*q[:,1]
        f.add(m,r*sc-q+np.array([sg*dx,dy,dz]),w); ev.append([sg*dx,dy,dz,sc])
    return np.array(ev)
_ball0=ball
def ball(p,r):
    i=np.where(outer)[0]; c=P[i[np.argmin(np.linalg.norm(P[i]-np.array(p,float),axis=1))]]; return _ball0(c,r)
def both(f,p,r,d,w=1.0):
    for sg in (1,-1): f.add(ball((sg*p[0],p[1],p[2]),r),[sg*d[0],d[1],d[2]],w)
far=(z<1.0)|(y>171.5); collar=(y<150.6)
E0=np.array([[0,0,0,1.0]]*2)
def core(f,lips=True,eyes=True,nose=True,brow=True,ears=True,skullfix=True):
    f.fix(collar)
    if skullfix: f.fix(far)
    if lips: f.fix(np.concatenate([allLips,UC,LC])); f.fix(bag,.3)
    if eyes: 
        for s in (0,1): f.fix(lidm[s])
    if nose: f.fix((ax<1.9)&(y>160.2)&(y<164.5)&(z>11.6))
    if brow: f.fix((y>166.6)&(y<171.5)&(z>4))
    if ears: f.fix((ax>7.6)&(y>159)&(y<166.5)&(z<4))
def lipmove(f,fn,w=1.0):
    I=np.concatenate([allLips,UC,LC]); f.add(I,fn(P[I]),w); B_=np.where(bag)[0]; f.add(B_,fn(P[B_]),.3*w)
def gene(n):
    f=Fld(); ev=E0.copy()
    if n=='A':
        D=X.copy(); ux=P[UC,0]; o=np.argsort(ux); tg=np.stack([np.interp(P[LC,0],ux[o],D[UC][o,k]) for k in range(3)],1); f.add(LC,tg-D[LC]); f.fix(UC); f.fix((np.minimum(t.du,t.dl)>1.5)); D=D+f.solve()
        for s in (0,1): e=b['EA'][s]; e0=b['EB'][s]; c1=(e.min(0)+e.max(0))/2; c0=(e0.min(0)+e0.max(0))/2; ev[s]=[*(c1-c0),(e.max(0)-e.min(0))[0]/(e0.max(0)-e0.min(0))[0]]
        return D,ev
    if n=='wide':
        w=sst(151,157,y); D=np.c_[x*.075*w,0*x,0*x]; 
        for s in (0,1): m=lidm[s]; sg=1-2*s; D[m]=[sg*3.15*.075,0,0]; ev[s]=[sg*3.15*.075,0,0,1]
        f.add(np.arange(N)[(RG[0]>16)&(RG[1]>16)],D[(RG[0]>16)&(RG[1]>16)]); 
        for s in (0,1): f.add(lidm[s],D[lidm[s]])
        return f.solve(),ev
    if n=='long':
        g=lambda p:np.c_[0*p[:,0],-.95*sst(161.5,154.0,p[:,1])*0+(-.95*(1-sst(153.5,161.5,p[:,1])))*sst(150.6,153.5,p[:,1])*sst(1.5,6,p[:,2]),0*p[:,0]]; f.add(np.arange(N),g(P)); return f.solve(),ev
    if n=='jaw': core(f); both(f,(6.2,156.6,4.6),.9,(.85,-.10,.0),.3); both(f,(4.9,154.9,7.6),.7,(.55,-.10,.05),.15); both(f,(6.4,159.0,4.0),.8,(.40,0,0),.1); f.fix(ball((0,154.4,12.5),.8),.3)
    elif n=='chin': core(f); f.add(ball((0,154.2,12.5),.8),[0,-.50,.62]); f.add(ball((0,152.9,10.6),.6),[0,-.42,.45],.3)
    elif n=='chinW': core(f); both(f,(1.9,154.0,11.4),.6,(.62,-.05,-.02)); f.add(ball((0,154.4,12.5),.5),[0,0,-.12],.4)
    elif n=='cheek':
        core(f,ears=False); both(f,(5.4,158.8,7.6),1.0,(.78,-.05,.42),.2); both(f,(4.3,156.6,9.0),.9,(.70,-.18,.42),.2); both(f,(5.6,156.0,5.2),.9,(.85,-.25,.1),.15); f.add(ball((0,152.4,8.2),1.2),[0,-.85,.35],.2); both(f,(2.6,152.9,8.4),1.0,(.25,-.75,.25),.2); f.add(ball((0,151.0,6.0),.9),[0,-.1,.35],.05); both(f,(3.6,161.2,10.6),.7,(.12,0,.22),.1)
    elif n=='bone': core(f); both(f,(5.6,162.9,8.4),.8,(.42,.05,.26),.3); both(f,(5.0,158.9,8.7),.9,(-.42,0,-.26),.2)
    elif n=='noseL': core(f,nose=False); f.add(ball((0,161.2,14.3),.7),[0,-.32,.62]); both(f,(1.6,160.9,12.4),.45,(.05,-.22,.18)); f.add(ball((0,163.3,13.3),.45),[0,-.05,.30],.5); f.fix(ball((0,165.4,11.9),.5))
    elif n=='noseW': core(f,nose=False); both(f,(1.7,161.0,12.3),.5,(.38,0,.03)); both(f,(.8,161.2,13.9),.35,(.20,0,.02)); both(f,(.85,163.6,12.4),.3,(.16,0,.02),.5); f.fix(ball((0,165.4,11.9),.4))
    elif n=='noseH': core(f,nose=False); f.add(ball((0,163.9,13.0),.5),[0,.05,.44]); f.add(ball((0,161.2,14.3),.55),[0,-.28,-.02]); both(f,(1.6,160.9,12.4),.4,(0,-.02,0)); f.fix(ball((0,165.6,11.9),.4),.5)
    elif n=='noseUp': core(f,nose=False); f.add(ball((0,161.2,14.3),.6),[0,.46,-.04]); f.add(ball((0,160.3,13.4),.3),[0,.30,.12]); both(f,(1.6,160.9,12.4),.4,(0,.10,0)); f.fix(ball((0,164.6,12.4),.5))
    elif n=='eyeGap': core(f,eyes=False); ev=eyeRigid(f,dx=.24)
    elif n=='eyeBig': core(f,eyes=False); ev=eyeRigid(f,sc=1.13,dz=.04)
    elif n=='eyeTilt': core(f,eyes=False); ev=eyeRigid(f,tilt=7.0)
    elif n=='hood':
        core(f,eyes=False); d=lids(0,'squint')[0]*0
        for s in (0,1):
            m=lidm[s]; c=t.eyec[s]; q=P[m]-c; up=(q[:,1]>.12); an=np.where(up,np.radians(6.5),0)*np.clip(1-(q[:,0]/1.5)**2,0,1); r=q.copy(); r[:,1]=np.cos(an)*q[:,1]-np.sin(an)*q[:,2]; r[:,2]=np.sin(an)*q[:,1]+np.cos(an)*q[:,2]; f.add(m,r-q)
        both(f,(3.7,166.15,10.6),.4,(.03,-.36,.12),.5)
    elif n=='brow': core(f,brow=False); both(f,(2.7,167.0,11.5),.6,(0,-.26,.42)); both(f,(4.5,166.9,9.9),.5,(.05,-.10,.26)); f.add(ball((0,166.7,12.0),.5),[0,-.05,.30],.6); f.fix((y>169.6)&(y<172))
    elif n=='mouthW':
        core(f,lips=False); f.fix(ball((0,161,13.5),1.2)); lipmove(f,lambda p:np.c_[p[:,0]*.17,0*p[:,0],-.03*np.abs(p[:,0])**1.5])
    elif n=='lips':
        core(f,lips=False); f.add(np.concatenate([UC,LC]),np.tile([0,0,.16],(len(UC)+len(LC),1))); f.fix(bag,.3); m=lipU&(ax<2.0); k=(1-(ax[m]/2.3)**2)*np.clip(t.du[m]/.8,0,1); f.add(m,np.c_[0*k,.24*k,.16+.10*k]); m=lipL&(ax<2.0); k=(1-(ax[m]/2.3)**2)*np.clip(t.dl[m]/.9,0,1); f.add(m,np.c_[0*k,-.26*k,.16+.14*k]); f.fix(ball((0,161,13.5),.9))
    elif n=='mouthY': core(f,lips=False); lipmove(f,lambda p:np.c_[0*p[:,0],0*p[:,0]+.38,0*p[:,0]]); f.fix(ball((0,154.0,12.5),.7))
    elif n=='ears':
        core(f,ears=False); 
        for sg in (1,-1):
            m=(x*sg>7.0)&(y>158.8)&(y<166.2)&(z<4.2)&(z>-1.5); r=np.array([sg*7.2,162.4,3.4]); q=P[m]-r; an=np.radians(17)*sg; s_,c_=np.sin(an),np.cos(an); nq=np.c_[c_*q[:,0]-s_*q[:,2],q[:,1],s_*q[:,0]+c_*q[:,2]]*1.10; k=sst(7.2,8.0,x[m]*sg)[:,None]; g=k[:,0]>.4; f.add(np.where(m)[0][g],((nq-q)*k)[g])
        f.fix((ax<6.9)&(y>157))
    elif n=='skullH': 
        k=sst(166.5,176,y); D=np.c_[0*x,1.15*k,-.35*sst(168,173,y)*sst(4,10,z)]; f.add(np.arange(N),D); return f.solve(),ev
    elif n=='neckW':
        k=sst(150.6,152.6,y)*(1-sst(155.5,159.5,y+np.clip(z-3,0,9)*.75)); D=np.c_[x*.15*k,0*x,(z-1.0)*.13*k]; f.add(np.arange(N),D); return f.solve(),ev
    elif n=='asym':
        core(f,lips=False,eyes=False,nose=False,brow=False); f.add(ball((0,161.2,14.3),.6),[.20,0,0]); f.add(ball((0,163.4,13.2),.4),[.13,0,0]); lipmove(f,lambda p:np.c_[0*p[:,0]+.07,.055*p[:,0],0*p[:,0]]); 
        for s in (0,1): d=[0,.07*(1-2*s),0]; f.add(lidm[s],np.tile(d,(lidm[s].sum(),1))); ev[s]=[*d,1]
        f.add(ball((3.2,167.2,11.2),.5),[0,.16,0]); f.add(ball((-3.2,167.2,11.2),.5),[0,-.08,0]); f.add(ball((0,154.3,12.5),.6),[.13,0,0])
    elif n=='sag':
        core(f); both(f,(3.5,155.6,9.8),.6,(.12,-.42,.16),.4); both(f,(3.2,163.1,10.75),.35,(0,-.10,.16),.5); both(f,(3.9,160.4,10.4),.6,(.05,-.25,.10),.2); both(f,(2.4,159.7,11.9),.3,(.02,-.05,-.14),.4); f.add(ball((0,152.3,7.6),.9),[0,-.45,.2],.1)
    d=f.solve(); d[np.linalg.norm(d,axis=1)<.003]=0; return d,ev
GENES=['A','wide','long','jaw','chin','chinW','cheek','bone','noseL','noseW','noseH','noseUp','eyeGap','eyeBig','eyeTilt','hood','brow','mouthW','lips','mouthY','ears','skullH','neckW','asym','sag']
if __name__=='__main__':
    for n in (_a[2:] or GENES):
        d,ev=gene(n); np.savez(S+'/head/gene_'+n+'.npz',d=d.astype(np.float32),ev=ev); print(n,np.linalg.norm(d,axis=1).max().round(2),end=' | ')
