# Per-corner UVs of the head: new layout (more pixels for the face), old B layout and A layout. Rasterised lookup for baking.
import numpy as np, sys, os, time
S=sys.argv[1]; sys.path.insert(0,S); from rast import *; from topo2 import *
b=np.load(S+'/head/base.npz'); zb=np.load(S+'/dump/b_mesh.npz'); za=np.load(S+'/dump/a_mesh.npz'); corr=np.load(S+'/dump/corr_head.npy')
P,A,head,bag=b['P'],b['A'],b['head'],b['bag']; off=b['offA']; g2l=-np.ones(len(zb['Body_co']),int); g2l[head]=np.arange(len(head))
def polys(z): 
    ps,pt=z['Body_ps'],z['Body_pt']; return [(z['Body_lv'][s:s+c],z['Body_uv'][s:s+c]) for s,c in zip(ps,pt)]
FB=[(g2l[v],u,v) for v,u in polys(zb) if g2l[v[0]]>=0]; FA=polys(za); coA=za['Body_co'].astype(float)-off
fkey={frozenset(v.tolist()):i for i,(v,u) in enumerate(FA)}
# skin faces only (mouth cavity gets vertex colours)
isbag=np.array([bag[f[0]].all() for f in FB])
sk=[f for f,q in zip(FB,isbag) if not q]
uvall=np.concatenate([f[1] for f in sk]); lo,hi=uvall.min(0),uvall.max(0); print('skin uv box',lo,hi,'faces',len(sk),'bag faces',isbag.sum())
def warp(uv):
    q=(uv-lo)/(hi-lo); u=q[:,0]; v=q[:,1]; u2=u+.42*np.sin(2*np.pi*u)/(2*np.pi)*-1.0; v2=v-.18*np.sin(2*np.pi*v)/(2*np.pi)
    u2=.5+(u-.5)+(.42/(2*np.pi))*np.sin(2*np.pi*(u-.5)); return np.stack([.004+.992*u2,.004+.992*v2],1)
# A surface for fallback lookups
TA=[];UA=[]
for v,u in FA:
    if coA[v,1].min()>146.5 and np.abs(coA[v,0]).max()<12:
        for i in range(1,len(v)-1): TA.append((v[0],v[i],v[i+1])); UA.append((u[0],u[i],u[i+1]))
TA=np.array(TA); UA=np.array(UA); a0,a1,a2=[coA[TA[:,k]] for k in range(3)]; fn=np.cross(a1-a0,a2-a0); fn/=np.maximum(np.linalg.norm(fn,axis=1,keepdims=True),1e-9); cen=(a0+a1+a2)/3
T=b['T']; vn=vnormals(A,T)
def closest(p,n,near=None):
    c=np.linalg.norm(cen-p,axis=1)<1.6
    if near is not None: c&=np.linalg.norm(UA.mean(1)-near,axis=1)<.12
    k=np.where(c)[0]
    if len(k)==0: return None
    ab,ac,ap=a1[k]-a0[k],a2[k]-a0[k],p-a0[k]; d1=(ab*ap).sum(1); d2=(ac*ap).sum(1); d00=(ab*ab).sum(1); d01=(ab*ac).sum(1); d11=(ac*ac).sum(1); den=d00*d11-d01*d01+1e-12
    v=np.clip((d11*d1-d01*d2)/den,0,1); w=np.clip((d00*d2-d01*d1)/den,0,1); s=v+w; q=s>1; v[q]/=s[q]; w[q]/=s[q]
    pt=a0[k]+v[:,None]*ab+w[:,None]*ac; d=np.linalg.norm(pt-p,axis=1)+np.where(fn[k]@n<.2,2,0); i=d.argmin(); u=UA[k[i]]; return u[0]*(1-v[i]-w[i])+u[1]*v[i]+u[2]*w[i], d[i]
tris=[];nu=[];bu=[];au=[];miss=0;exact=0
for loc,u,gl in sk:
    a=corr[gl]; ua=None
    if (a>=0).all():
        i=fkey.get(frozenset(a.tolist()))
        if i is not None:
            m={int(x):y for x,y in zip(*FA[i])}; ua=np.array([m[int(x)] for x in a])
            if np.linalg.norm(coA[a]-A[loc],axis=1).max()>.25: ua=None
            else: exact+=1
    if ua is None:
        c=closest(A[loc].mean(0),vn[loc].mean(0)/max(np.linalg.norm(vn[loc].mean(0)),1e-6)); 
        if c is None: ua=np.full((len(loc),2),np.nan); miss+=1
        else:
            ua=[]
            for x in loc:
                r=closest(A[x],vn[x],c[0]); ua.append(r[0] if r else c[0])
            ua=np.array(ua)
    n2=warp(u)
    for i in range(1,len(loc)-1): tris.append((loc[0],loc[i],loc[i+1])); nu.append((n2[0],n2[i],n2[i+1])); bu.append((u[0],u[i],u[i+1])); au.append((ua[0],ua[i],ua[i+1]))
tris=np.array(tris); nu=np.array(nu); bu=np.array(bu); au=np.array(au); print('exact faces',exact,'missing',miss,'tris',len(tris))
W,H=2048,1536; tid=np.full((H,W),-1,np.int32); bc=np.zeros((H,W,2),np.float32); t0=time.time()
X=nu[...,0]*W-.5; Y=(1-nu[...,1])*H-.5
for t in range(len(tris)):
    xa,xb,xc=X[t]; ya,yb,yc=Y[t]; ar=(xb-xa)*(yc-ya)-(xc-xa)*(yb-ya)
    if abs(ar)<1e-9: continue
    x0,x1=max(int(np.floor(min(xa,xb,xc))),0),min(int(np.ceil(max(xa,xb,xc))),W-1); y0,y1=max(int(np.floor(min(ya,yb,yc))),0),min(int(np.ceil(max(ya,yb,yc))),H-1)
    gx,gy=np.meshgrid(np.arange(x0,x1+1),np.arange(y0,y1+1)); w1=((gx-xa)*(yc-ya)-(xc-xa)*(gy-ya))/ar; w2=((xb-xa)*(gy-ya)-(gx-xa)*(yb-ya))/ar; m=(w1>=-.02)&(w2>=-.02)&(w1+w2<=1.02)
    tid[y0:y1+1,x0:x1+1][m]=t; bc[y0:y1+1,x0:x1+1][m]=np.stack([w1[m],w2[m]],1)
print('raster',round(time.time()-t0,1),'s coverage',(tid>=0).mean().round(3))
np.savez(S+'/tex/lookup.npz',tid=tid,bc=bc,tris=tris,nu=nu,bu=bu,au=au)
# corner UVs for the runtime mesh (per B face corner, same order as head faces)
import pickle
pickle.dump({'faces':[f[0] for f in FB],'uv':[warp(f[1]) if not q else np.tile([.002,.002],(len(f[0]),1)) for f,q in zip(FB,isbag)],'bag':isbag},open(S+'/head/faces_uv.pkl','wb'))
