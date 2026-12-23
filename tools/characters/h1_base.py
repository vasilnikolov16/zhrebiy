# Step 1: head in B topology, A shape transferred onto it.
import numpy as np, sys, os, time, pickle
S=sys.argv[1]; sys.path.insert(0,S); from rast import *; from npimg import *; from biharm import *
zb=np.load(S+'/dump/b_mesh.npz'); za=np.load(S+'/dump/a_mesh.npz'); corr=np.load(S+'/dump/corr_head.npy')
def comps(z):
    lv=z['Body_lv']; n=len(z['Body_co']); par=np.arange(n)
    def find(x):
        while par[x]!=x: par[x]=par[par[x]]; x=par[x]
        return x
    F=[lv[s:s+c] for s,c in zip(z['Body_ps'],z['Body_pt'])]
    for f in F:
        for a in f[1:]:
            ra,rb=find(f[0]),find(a)
            if ra!=rb: par[rb]=ra
    r=np.array([find(i) for i in range(n)]); u,c=np.unique(r,return_counts=True); o=np.argsort(-c)
    return F,[np.where(r==u[i])[0] for i in o]
coB=zb['Body_co'].astype(float); coA=za['Body_co'].astype(float); n=len(coB)
faces,cB=comps(zb); _,cA=comps(za); head=cB[0]
eB=sorted([k for k in cB if len(k)==449],key=lambda k:-coB[k,0].mean()); eA=sorted([k for k in cA if len(k)==449],key=lambda k:-coA[k,0].mean())
g2l=-np.ones(n,int); g2l[head]=np.arange(len(head)); P=coB[head]; hf=[g2l[f] for f in faces if g2l[f[0]]>=0]; T=tri(hf); N=len(P)
t=time.time(); B=Biharm(P,T); print('solver',round(time.time()-t,1),'s levels',len(B.levels),'max',max(len(q) for q in B.levels))
m=corr[head]; ok=m>=0; D=np.zeros((N,3)); D[ok]=coA[m[ok]]-P[ok]
off=np.array([np.sort(D[ok&(P[:,1]>156)][:,k])[(ok&(P[:,1]>156)).sum()//2] for k in range(3)]); off[0]=0; print('A offset',off)
D[ok]-=off
bad=ok&(np.linalg.norm(D,axis=1)>2.6); ok&=~bad; print('rejected',bad.sum(),'missing',(~ok).sum())
low=P[:,1]<152.8
fix=np.where(ok&~low)[0]; col=np.where(P[:,1]<150.4)[0]
t=time.time(); X=B.solve(np.concatenate([fix,col]),np.concatenate([D[fix],np.zeros((len(col),3))])); print('solve',round(time.time()-t,1),'s'); A=P+X
np.savez(S+'/head/base.npz',P=P,A=A,T=T,head=head,eyeL=eB[0],eyeR=eB[1],EB=np.stack([coB[eB[0]],coB[eB[1]]]),EA=np.stack([coA[eA[0]]-off,coA[eA[1]]-off]),offA=off,okA=ok,
    hf=np.array([list(f)+[-1]*(4-len(f)) for f in hf]))
pickle.dump(B,open(S+'/head/solver.pkl','wb'))
imgs=[render(q,T,(-10,10,148,178),(400,600),center=[0,160,2]) for q in (P,(P+A)/2,A,P+1.35*X,P-.45*X)]
imgs+=[render(q,T,(-10,14,148,178),(400,600),yaw=-55,center=[0,160,2]) for q in (P,(P+A)/2,A,P+1.35*X,P-.45*X)]
sheet(S+'/view/ab.png',imgs,5)
