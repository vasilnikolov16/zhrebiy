# Robust head correspondence: several topology walks seeded on the centre line, merged by local plausibility.
import numpy as np, sys, os
from collections import deque
S=sys.argv[1]; sys.path.insert(0,S)
def load(t):
    z=np.load(S+'/dump/'+t+'_mesh.npz'); co=z['Body_co'].astype(float); lv=z['Body_lv']; F=[tuple(int(v) for v in lv[s:s+c]) for s,c in zip(z['Body_ps'],z['Body_pt'])]; return co,F
coB,fB=load('b'); coA,fA=load('a'); coA=coA-np.array([0,.0879,-.0475])
def em(F):
    m={}
    for i,f in enumerate(F):
        for j in range(len(f)): m[(f[j],f[(j+1)%len(f)])]=(i,j)
    return m
eB,eA=em(fB),em(fA)
base=np.load(S+'/head/base.npz'); head=base['head']; inh=np.zeros(len(coB),bool); inh[head]=True
def walk(s,t,cap=None,maxd=2.2):
    m={};inv={};q=deque([(s,t)]);seen=set();bad=0
    while q:
        (a,b),(c,d)=q.popleft()
        if (a,b) in seen or (a,b) not in eB or (c,d) not in eA: continue
        i,j=eB[(a,b)];i2,j2=eA[(c,d)];F,G=fB[i],fA[i2]; k=len(F)
        if k!=len(G): bad+=1; seen.add((a,b)); continue
        pr=[(F[(j+n)%k],G[(j2+n)%k]) for n in range(k)]
        if any((x in m and m[x]!=y) or (y in inv and inv[y]!=x) or np.abs(coB[x]-coA[y]).max()>maxd for x,y in pr): bad+=1; seen.add((a,b)); continue
        for x,y in pr: m[x]=y;inv[y]=x
        for n in range(k):
            e=(F[(j+n)%k],F[(j+n+1)%k]);g=(G[(j2+n)%k],G[(j2+n+1)%k]);seen.add(e);q.append(((e[1],e[0]),(g[1],g[0])))
        if cap and len(m)>cap: break
    return m,bad
def score(m):
    k=np.array(list(m));v=np.array(list(m.values()));return np.linalg.norm(coB[k]-coA[v],axis=1)
nbB={};nbA={}
for a,b in eB: nbB.setdefault(a,[]).append(b)
for a,b in eA: nbA.setdefault(a,[]).append(b)
midB=[int(v) for v in head if abs(coB[v,0])<.13 and coB[v,2]>3 and coB[v,1]>150]
midA=[int(v) for v in range(len(coA)) if abs(coA[v,0])<.15 and coA[v,2]>3 and coA[v,1]>150]
sols=[]
for b in sorted(midB,key=lambda v:-coB[v,1])[::4]:
    up=[x for x in nbB[b] if abs(coB[x,0])<.13]
    if not up: continue
    x=up[0]; best=None
    for a in midA:
        if np.linalg.norm(coB[b]-coA[a])>1.3: continue
        for y in nbA[a]:
            if abs(coA[y,0])>=.15: continue
            u=coB[x]-coB[b]; w=coA[y]-coA[a]
            if u@w<.3*np.linalg.norm(u)*np.linalg.norm(w): continue
            m,bad=walk((b,x),(a,y),cap=500); 
            if len(m)<60: continue
            e=score(m).mean()+bad*.004
            if best is None or e<best[0]: best=(e,a,y)
    if best: sols.append((b,x,best[1],best[2],best[0]))
full=[]; sig=set()
for b,x,a,y,e in sols:
    m,bad=walk((b,x),(a,y)); key=(len(m),bad)
    if key in sig: continue
    sig.add(key); full.append(m); print('seed y=%.1f z=%.1f -> n=%d bad=%d mean=%.3f'%(coB[b,1],coB[b,2],len(m),bad,score(m).mean()))
# merge: per vertex choose the walk with the lowest local distortion (edge vectors kept + centre line kept)
N=len(coB); val=np.full((len(full),N),9.0); mp=-np.ones((len(full),N),int)
for w,m in enumerate(full):
    for k,v in m.items(): mp[w,k]=v
    d=np.full(N,9.0)
    for k in m:
        r=[]; 
        for j in nbB[k]:
            if j in m: r.append(np.linalg.norm((coB[j]-coB[k])-(coA[m[j]]-coA[m[k]]))/(np.linalg.norm(coB[j]-coB[k])+.05))
        d[k]=(np.mean(r) if r else 3)+.35*np.linalg.norm(coB[k]-coA[m[k]])
    # smooth the score over the surface so that whole regions switch together
    for _ in range(14):
        e=d.copy()
        for k in head: 
            e[k]=.5*d[k]+.5*np.mean([d[j] for j in nbB[k]])
        d=e
    val[w]=d
pick=val.argmin(0); out=np.where(val.min(0)<8.5,mp[pick,np.arange(N)],-1); out[~inh]=-1
# drop vertices where neighbouring picks disagree
for k in head:
    if out[k]<0: continue
    r=[np.linalg.norm((coB[j]-coB[k])-(coA[out[j]]-coA[out[k]])) for j in nbB[k] if out[j]>=0]
    if r and np.mean(r)>.55: out[k]=-2
out[out==-2]=-1
print('usage',[int((pick[head]==w).sum()) for w in range(len(full))],'matched',int((out[head]>=0).sum()),'of',len(head)); np.save(S+'/dump/corr_head.npy',out)
