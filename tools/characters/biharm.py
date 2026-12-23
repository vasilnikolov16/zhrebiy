# Fast smooth-deformation solver: block-tridiagonal Cholesky on BFS levels of the bi-Laplacian (no BLAS needed).
import numpy as np
class Biharm:
    def __init__(s,P,T,start=None):
        N=len(P); s.N=N
        from collections import defaultdict
        W=defaultdict(float)
        for k in range(3):
            i,j,l=T[:,k],T[:,(k+1)%3],T[:,(k+2)%3]
            a=P[i]-P[l]; b=P[j]-P[l]; cot=(a*b).sum(1)/np.maximum(np.linalg.norm(np.cross(a,b),axis=1),1e-9); cot=np.clip(cot,.05,6)*.5
            for x,y,c in zip(i.tolist(),j.tolist(),cot.tolist()): W[(x,y)]+=c; W[(y,x)]+=c
        nb=[[] for _ in range(N)]
        for (x,y),c in W.items(): nb[x].append((y,c))
        v=P[T]; ar=np.linalg.norm(np.cross(v[:,1]-v[:,0],v[:,2]-v[:,0]),axis=1)/6; M=np.zeros(N)
        for k in range(3): np.add.at(M,T[:,k],ar)
        s.M=np.maximum(M,1e-3)
        d=max(len(q) for q in nb)+1; I=np.zeros((N,d),int); V=np.zeros((N,d)); 
        for i,q in enumerate(nb):
            I[i,:]=i; V[i,0]=sum(c for _,c in q)
            for k,(j,c) in enumerate(q): I[i,k+1]=j; V[i,k+1]=-c
        s.I,s.V=I,V
        # two-ring BFS levels
        two=[set() for _ in range(N)]
        for i,q in enumerate(nb):
            r=[i]+[j for j,_ in q]
            for x in r: two[x].update(r)
        st=int(np.argmin(P[:,1])) if start is None else start
        lev=-np.ones(N,int); lev[st]=0; fr=[st]; L=0
        while fr:
            nx=[]
            for x in fr:
                for y in two[x]:
                    if lev[y]<0: lev[y]=L+1; nx.append(y)
            fr=nx; L+=1
        lev[lev<0]=L-1
        s.levels=[np.where(lev==k)[0] for k in range(lev.max()+1)]; pos=np.zeros(N,int)
        for q in s.levels: pos[q]=np.arange(len(q))
        s.D=[np.zeros((len(q),len(q))) for q in s.levels]; s.E=[np.zeros((len(a),len(b))) for a,b in zip(s.levels,s.levels[1:])]
        for i in range(N):
            idx=I[i]; val=V[i]; m=np.unique(idx,return_index=True)[1]; keep=[k for k in range(d) if k in set(m.tolist()) or val[k]!=0]
            idx=idx[keep]; val=val[keep]; O=np.outer(val,val)/s.M[i]
            for a,x in enumerate(idx):
                for b,y in enumerate(idx):
                    la,lb=lev[x],lev[y]
                    if la==lb: s.D[la][pos[x],pos[y]]+=O[a,b]
                    elif lb==la+1: s.E[la][pos[x],pos[y]]+=O[a,b]
        s.scale=np.median(np.concatenate([np.diag(q) for q in s.D]))
    def solve(s,idx,tgt,w=None,stiff=1e3):
        """minimise bending energy with (soft) positional targets; idx/tgt/w arrays"""
        N=s.N; lam=np.zeros(N); b=np.zeros((N,tgt.shape[1])); w=np.ones(len(idx)) if w is None else w
        np.add.at(lam,idx,w); np.add.at(b,idx,w[:,None]*tgt); k=s.scale*stiff; lam*=k; b*=k
        Si=[]; y=[]; 
        for n,q in enumerate(s.levels):
            A=s.D[n].copy(); A[np.arange(len(q)),np.arange(len(q))]+=lam[q]+s.scale*1e-9; r=b[q].copy()
            if n: 
                E=s.E[n-1]; X=Si[-1]@E; A-=E.T@X; r-=X.T@y[-1]
            Si.append(np.linalg.inv(A)); y.append(r)
        x=np.zeros((N,tgt.shape[1])); nxt=None
        for n in range(len(s.levels)-1,-1,-1):
            r=y[n] if nxt is None else y[n]-s.E[n]@nxt
            nxt=Si[n]@r; x[s.levels[n]]=nxt
        return x
