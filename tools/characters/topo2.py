# Shared topology helpers: adjacency, edge loops, lip contact lines, upper/lower labels, eyelid rings.
import numpy as np, heapq
class Topo:
    def __init__(s,b):
        s.P=b['P']; s.T=b['T']; s.hf=[[int(v) for v in f if v>=0] for f in b['hf']]; N=s.N=len(s.P)
        s.adj=[set() for _ in range(N)]; s.ef={}
        for i,f in enumerate(s.hf):
            for k in range(len(f)):
                a,c=f[k],f[(k+1)%len(f)]; s.adj[a].add(c); s.adj[c].add(a); s.ef.setdefault((min(a,c),max(a,c)),[]).append(i)
        s.eyec=[np.array([3.15,164.957,9.333]),np.array([-3.149,164.957,9.333])]; s.eyeR=1.526
    def nextloop(s,a,b):
        if len(s.adj[b])!=4: return None
        fs=set(s.ef[(min(a,b),max(a,b))])
        for c in s.adj[b]:
            if c==a: continue
            if not (set(s.ef[(min(b,c),max(b,c))])&fs): return c
        return None
    def loop(s,a,b,maxn=60,stop=None):
        L=[a,b]
        while len(L)<maxn:
            c=s.nextloop(L[-2],L[-1])
            if c is None or c==a or (stop and stop(c)): 
                if c is not None and stop and stop(c): L.append(c)
                break
            L.append(c)
        return L
    def near(s,p): return int(np.argmin(np.linalg.norm(s.P-np.array(p),axis=1)))
    def geo(s,src):
        d=np.full(s.N,1e9); h=[]
        for v in src: d[v]=0; h.append((0,int(v)))
        heapq.heapify(h)
        while h:
            x,v=heapq.heappop(h)
            if x>d[v]: continue
            for w in s.adj[v]:
                y=x+np.linalg.norm(s.P[v]-s.P[w])
                if y<d[w]: d[w]=y; heapq.heappush(h,(y,w))
        return d
    def lips(s):
        P=s.P; c=[v for v in range(s.N) if np.linalg.norm(P[v]-np.array([0,157.9,12.83]))<.03]
        sc=lambda v: np.mean([P[w,1]-157.9 for w in s.adj[v]]); c=sorted(c,key=sc); lo,up=c[0],c[-1]
        U=[up]; Lw=[lo]
        for sg in (1,-1):
            n=[w for w in s.adj[up] if P[w,0]*sg>.15 and abs(P[w,1]-157.9)<.12][0]
            q=s.loop(up,n,stop=lambda c:c==lo); k=int(np.argmax(np.abs(P[q,0]))); U+=q[1:k+1]; Lw+=[v for v in q[k:] if v!=lo]
        res=[U,Lw]
        s.UC,s.LC=res
        du,dl=s.geo(s.UC),s.geo(s.LC); s.du,s.dl=du,dl; s.upper=du<=dl; s.corner=[max(U,key=lambda v:P[v,0]),min(U,key=lambda v:P[v,0])]
        return res
    def lids(s,side):
        P=s.P; c=s.eyec[side]; r=np.linalg.norm(P-c,axis=1); ins=np.where((r<1.5)&(np.abs(P[:,1]-c[1])<1))[0]
        s0=int(ins[np.argmin(np.abs(P[ins]-(c+np.array([.1,.1,.3]))).sum(1))]); ring=np.full(s.N,99); ring[s0]=0; fr=[s0]; n=0
        while fr and n<26:
            nx=[]
            for v in fr:
                for w in s.adj[v]:
                    if ring[w]==99: ring[w]=n+1; nx.append(w)
            fr=nx; n+=1
        return ring
if __name__=='__main__':
    import sys
    S=sys.argv[1]; sys.path.insert(0,S); b=np.load(S+'/head/base.npz'); t=Topo(b); u,l=t.lips()
    print('UC',len(u),'x',t.P[u][:,0].min().round(2),t.P[u][:,0].max().round(2)); print('LC',len(l),'x',t.P[l][:,0].min().round(2),t.P[l][:,0].max().round(2))
    for v in u[:20]: print('U',v,t.P[v].round(2),len(t.adj[v]))
    for v in l[:20]: print('L',v,t.P[v].round(2),len(t.adj[v]))
    for sd in (0,1):
        r=t.lids(sd); 
        for k in (6,7,8,9): 
            q=np.where(r==k)[0]; p=t.P[q]-t.eyec[sd]; ph=np.degrees(np.arctan2(p[:,1],p[:,2])); rr=np.linalg.norm(p,axis=1); up=p[:,1]>(-.02 if True else 0); print('eye',sd,'ring',k,len(q),'phi up max',ph.max().round(1),'min',ph.min().round(1),'radius',rr.min().round(2),rr.max().round(2))
