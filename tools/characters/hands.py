# Transfers finger weights and finger joints from character A (properly rigged) to the kit character B.
import numpy as np, sys, json
from collections import deque
S=sys.argv[1]; sys.path.insert(0,S); from rast import *
def load(t):
    z=np.load(S+'/dump/'+t+'_mesh.npz'); co=z['Body_co'].astype(float); lv=z['Body_lv']; F=[tuple(int(v) for v in lv[s:s+c]) for s,c in zip(z['Body_ps'],z['Body_pt'])]; return z,co,F
zB,cB,FB=load('b'); zA,cA,FA=load('a'); SK=json.load(open(S+'/anim/skel.json')); JA={q['n']:q for q in SK['a']['J']}; JB={q['n']:q for q in SK['b']['J']}; bn=json.load(open(S+'/dump/a_info.json'))['bones']
out={}; new={}
for side,sg in (('Left',1),('Right',-1)):
    selB=np.where(cB[:,0]*sg>67)[0]; selA=np.where(cA[:,0]*sg>64)[0]; sb,sa=set(selB.tolist()),set(selA.tolist()); fB=[f for f in FB if f[0] in sb]; fA=[f for f in FA if f[0] in sa]
    tb=selB[np.argmax(cB[selB,0]*sg)]; ta=selA[np.argmax(cA[selA,0]*sg)]; off=cB[tb]-cA[ta]
    em=lambda F:{(f[j],f[(j+1)%len(f)]):(i,j) for i,f in enumerate(F) for j in range(len(f))}
    eB,eA=em(fB),em(fA)
    def walk(s,t):
        m={};inv={};q=deque([(s,t)]);seen=set();bad=0
        while q:
            (a,b),(c,d)=q.popleft()
            if (a,b) in seen or (a,b) not in eB or (c,d) not in eA: continue
            i,j=eB[(a,b)];i2,j2=eA[(c,d)];X,Y=fB[i],fA[i2];k=len(X)
            if k!=len(Y): bad+=1;seen.add((a,b));continue
            pr=[(X[(j+n)%k],Y[(j2+n)%k]) for n in range(k)]
            if any((x in m and m[x]!=y) or (y in inv and inv[y]!=x) or np.linalg.norm(cB[x]-cA[y]-off)>4.5 for x,y in pr): bad+=1;seen.add((a,b));continue
            for x,y in pr: m[x]=y;inv[y]=x
            for n in range(k): e=(X[(j+n)%k],X[(j+n+1)%k]);g=(Y[(j2+n)%k],Y[(j2+n+1)%k]);seen.add(e);q.append(((e[1],e[0]),(g[1],g[0])))
        return m,bad
    nbB=[b for (a,b) in eB if a==tb]; best=(0,)
    cand=selA[np.argsort(np.linalg.norm(cA[selA]+off-cB[tb],axis=1))[:14]]
    for a in cand:
        for y in [q for (p,q) in eA if p==a]:
            m,bad=walk((tb,nbB[0]),(int(a),y)); 
            if len(m)-bad>best[0]: best=(len(m)-bad,m,bad)
    m=best[1]; k=np.array(list(m)); v=np.array([m[i] for i in k]); er=np.linalg.norm(cB[k]-cA[v]-off,axis=1); print(side,'matched',len(k),'of',len(selB),'bad',best[2],'mean diff',er.mean().round(2),'max',er.max().round(2))
    # weights
    wi=np.full((len(cB),4),-1); 
    names=[b for b in bn]
    for b_,a_ in m.items():
        out[b_]=[(names[i],float(w)) for i,w in zip(zA['Body_wi'][a_],zA['Body_ww'][a_]) if w>0]
    # joints: follow the local surface displacement
    for n,q in JA.items():
        if n.startswith(side+'Hand') and n!=side+'Hand':
            p=np.array(q['b'][12:15]); d=np.linalg.norm(cA[v]-p,axis=1); w=np.exp(-(d/1.1)**2)+1e-9; new[n]=(p+((cB[k]-cA[v])*w[:,None]).sum(0)/w.sum()).tolist()
    # unmatched verts -> nearest matched
    un=[i for i in selB if i not in m]
    for i in un: out[int(i)]=out[int(k[np.argmin(np.linalg.norm(cB[k]-cB[i],axis=1))])]
for n in ('LeftHandIndex1','LeftHandIndex3','LeftHandThumb2','RightHandPinky2'): print(n,'old',np.round(JB[n]['b'][12:15],1),'new',np.round(new[n],1))
json.dump({'w':{str(k):v for k,v in out.items()},'j':new,'rot':{n:JA[n]['b'][:12] for n in new}},open(S+'/anim/fingers.json','w'))
