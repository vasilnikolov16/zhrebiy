# Refit of A's lower face: reliable matches + surface fitting (non-rigid ICP) where the topologies differ.
import numpy as np, sys, pickle, time
S=sys.argv[1]; sys.path.insert(0,S); from rast import *; from biharm import *
zb=np.load(S+'/dump/b_mesh.npz'); za=np.load(S+'/dump/a_mesh.npz'); corr=np.load(S+'/dump/corr_head.npy'); b=dict(np.load(S+'/head/base.npz')); Bh=pickle.load(open(S+'/head/solver.pkl','rb'))
P,T,head,off=b['P'],b['T'],b['head'],b['offA']; N=len(P); coA=za['Body_co'].astype(float)-off
FA=[za['Body_lv'][s:s+c] for s,c in zip(za['Body_ps'],za['Body_pt'])]; TA=tri([f for f in FA if coA[f,1].min()>147 and np.abs(coA[f,0]).max()<12]); nA=vnormals(coA,TA)
m=corr[head]; ok=m>=0; D=np.zeros((N,3)); D[ok]=coA[m[ok]]-P[ok]
nb=[set() for _ in range(N)]
for t in T:
    for i in range(3): nb[t[i]].update((int(t[(i+1)%3]),int(t[(i+2)%3])))
# distortion per vertex
dist=np.full(N,9.0)
for i in range(N):
    if ok[i]:
        r=[np.linalg.norm(D[i]-D[j])/(np.linalg.norm(P[i]-P[j])+.05) for j in nb[i] if ok[j]]; dist[i]=np.max(r) if r else 9
badv=dist>.42
for _ in range(2): badv=badv|np.array([any(badv[j] for j in nb[i]) for i in range(N)])
x,y,z=P.T
lowlip=(y<157.95)&(y>156.75)&(np.abs(x)<2.3)&(z>11.4)
bag=(z<12.6)&(y>155.9)&(y<160.6)&(np.abs(x)<3.0)&(z>7)&(np.array([len(nb[i]) for i in range(N)])>0)
face=(y>157.2)|(z<-1)
rel=ok&~badv&((y>158.2)|lowlip|((y>153.5)&(z<2.5)))
rel&=~((y<158.2)&(z>2.5)&~lowlip)
print('reliable',rel.sum(),'lowlip',(rel&lowlip).sum())
col=y<150.4
U=(~rel)&(y>151.8)&(y<158.6)&(z>1.5)
# inner mouth verts never get projected
vn=vnormals(P,T); inner=(np.abs(x)<3.1)&(y>155.9)&(y<160.6)&(z<12.5)&(z>7.2)
seen=np.zeros(N,bool)
c=int(np.argmin(np.linalg.norm(P-np.array([0,158.0,7.85]),axis=1))); st=[c]; seen[c]=True
rim=set(np.where((np.abs(y-157.9)<.35)&(z>11.0)&(np.abs(x)<2.75)&(np.abs(z-12.83+0.21*np.abs(x)**1.35/1.0)<.6))[0].tolist())
while st:
    q=st.pop()
    for j in nb[q]:
        if not seen[j] and j not in rim: seen[j]=True; st.append(j)
print('mouth bag verts',seen.sum()); bagv=seen if seen.sum()<600 else inner
U&=~bagv
idx=np.where(rel&~bagv|(rel&bagv))[0]; I0=np.concatenate([idx,np.where(col)[0]]); D0=np.concatenate([D[idx],np.zeros((col.sum(),3))]); w0=np.ones(len(I0))
# chin landmarks: front-most and lowest points on both centre lines
def prof(co,sel): 
    q=co[sel]; f=q[(q[:,1]<156)&(q[:,1]>151.5)&(q[:,2]>8)]; return f
def chin(co,used):
    c=np.where((np.abs(co[:,0])<.35)&(co[:,1]<155.6)&(co[:,1]>150)&(co[:,2]>7))[0]; c=np.array([i for i in c if i in used]); front=c[np.argmax(co[c,2])]; d=co[c]@np.array([0,-.8,.6]); low=c[np.argmax(d)]; return front,low
ub=set(range(N)); ua=set(np.unique(TA).tolist())
fb,lb=chin(P,ub); fa,la=chin(coA,ua); print('chin B',P[fb],P[lb],'A',coA[fa],coA[la])
X=Bh.solve(np.concatenate([I0,[fb,lb]]),np.concatenate([D0,[coA[fa]-P[fb],coA[la]-P[lb]]]),np.concatenate([w0,[.05,.05]]))
sub=TA[(coA[TA,1].max(1)<162)&(coA[TA,2].max(1)>0)]; a0,a1,a2=coA[sub[:,0]],coA[sub[:,1]],coA[sub[:,2]]; fn=np.cross(a1-a0,a2-a0); fn/=np.maximum(np.linalg.norm(fn,axis=1,keepdims=True),1e-9)
# drop A's own mouth bag triangles: faces whose normal points inward relative to a ray to the front
cen=(a0+a1+a2)/3; bagA=(np.abs(cen[:,0])<3.0)&(cen[:,1]>155.9)&(cen[:,1]<160.8)&(cen[:,2]<12.35-0.16*cen[:,0]**2)&(cen[:,2]>7)
keep=~bagA; a0,a1,a2,fn=a0[keep],a1[keep],a2[keep],fn[keep]
def closest(p,n):
    ab,ac,ap=a1-a0,a2-a0,p-a0; d1=(ab*ap).sum(1); d2=(ac*ap).sum(1); d00=(ab*ab).sum(1); d01=(ab*ac).sum(1); d11=(ac*ac).sum(1); den=d00*d11-d01*d01+1e-12
    v=(d11*d1-d01*d2)/den; w=(d00*d2-d01*d1)/den; v=np.clip(v,0,1); w=np.clip(w,0,1); s=v+w; k=s>1; v[k]/=s[k]; w[k]/=s[k]
    q=a0+v[:,None]*ab+w[:,None]*ac; d=np.linalg.norm(q-p,axis=1)+np.where(fn@n<.45,5,0); i=d.argmin(); return q[i],d[i]
Ui=np.where(U)[0]; print('fitting',len(Ui)); t=time.time()
for it,wt in enumerate([.0004,.0015,.006,.02,.05]):
    Q=P+X; vnn=vnormals(Q,T); tg=[];ii=[]
    for i in Ui:
        q,d=closest(Q[i],vnn[i])
        if d<1.6: tg.append(q-P[i]); ii.append(i)
    X=Bh.solve(np.concatenate([I0,ii]),np.concatenate([D0,tg]),np.concatenate([w0,np.full(len(ii),wt)])); print(' iter',it,'fit',len(ii),'t',round(time.time()-t,1))
A=P+X; b['A']=A; b['bag']=bagv; np.savez(S+'/head/base.npz',**b)
imgs=[render(q,T,(-10,10,148,178),(400,600),center=[0,160,2]) for q in (P,(P+A)/2,A,P+1.35*X,P-.45*X)]
imgs+=[render(q,T,(-10,14,148,178),(400,600),yaw=-55,center=[0,160,2]) for q in (P,(P+A)/2,A,P+1.35*X,P-.45*X)]
sheet(S+'/view/ab.png',imgs,5)
