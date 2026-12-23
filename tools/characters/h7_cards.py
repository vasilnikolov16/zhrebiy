import numpy as np, sys
S=sys.argv[1]; sys.path.insert(0,S); from rast import *
b=np.load(S+'/head/base.npz'); off=b['offA']
def cards(z,n,o):
    co=z[n+'_co'].astype(float)-o; lv=z[n+'_lv']; uv=z[n+'_uv']; F=[(lv[s:s+c],uv[s:s+c]) for s,c in zip(z[n+'_ps'],z[n+'_pt'])]; N=len(co); par=np.arange(N)
    def f(x):
        while par[x]!=x: par[x]=par[par[x]]; x=par[x]
        return x
    for v,_ in F:
        for a in v[1:]:
            r,q=f(v[0]),f(a)
            if r!=q: par[q]=r
    r=np.array([f(i) for i in range(N)]); d={}
    for i,(v,u) in enumerate(F): d.setdefault(r[v[0]],[]).append(i)
    return co,F,[d[k] for k in d]
for t,n,shape in (('b','Hair','P'),('a','Hair','A'),('a','Beard','A'),('b','Eyelashes','P')):
    z=np.load(S+'/dump/'+t+'_mesh.npz'); co,F,C=cards(z,n,np.zeros(3) if t=='b' else off); H=b[shape]; sz=[len(c) for c in C]; u,cn=np.unique(sz,return_counts=True)
    print(t,n,'cards',len(C),'faces/card',dict(zip(u.tolist(),cn.tolist())))
    ex=[]
    for c in C:
        vs=np.unique(np.concatenate([F[i][0] for i in c])); p=co[vs]; uv=np.concatenate([F[i][1] for i in c]); ds=np.array([np.min(np.linalg.norm(H-q,axis=1)) for q in p[::max(1,len(p)//6)]]); ex.append((len(vs),np.linalg.norm(p.max(0)-p.min(0)),ds.min(),ds.max(),*uv.min(0),*uv.max(0)))
    ex=np.array(ex); print('  verts/card median',np.median(ex[:,0]),'size cm min/med/max',ex[:,1].min().round(1),np.median(ex[:,1]).round(1),ex[:,1].max().round(1),'dist to skin min/max',ex[:,2].min().round(2),ex[:,3].max().round(2)); 
    k=np.round(ex[:,4:]*20)/20; q,cc=np.unique(k,axis=0,return_counts=True); o=np.argsort(-cc)[:14]; print('  uv rects',[(q[i].round(2).tolist(),int(cc[i])) for i in o])
