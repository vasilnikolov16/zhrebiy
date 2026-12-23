# Assembles final texture atlases and writes WebP (run inside Blender for the encoder).
import bpy, sys, os, numpy as np
a=sys.argv[sys.argv.index('--')+1:]; S=a[0]; job=a[1]; sys.path.insert(0,S); from npimg import write_png
def save(name,arr,q):
    arr=np.asarray(arr); 
    if arr.dtype==np.uint8: arr=arr.astype(np.float32)/255
    if arr.ndim==2: arr=np.repeat(arr[...,None],3,2)
    h,w=arr.shape[:2]; im=bpy.data.images.new(name,w,h,alpha=False,float_buffer=False); im.colorspace_settings.name='Non-Color'; px=np.ones((h,w,4),np.float32); px[...,:3]=np.clip(arr[...,:3],0,1); im.pixels.foreach_set(px[::-1].ravel()); im.update()
    p=os.path.join(S,'out',name+'.webp'); im.file_format='WEBP'; im.filepath_raw=p; im.save(filepath=p,quality=q); print('SAVED',name,w,h,os.path.getsize(p)//1024,'KB')
def half(x): x=x.astype(np.float32); return (x[0::2,0::2]+x[1::2,0::2]+x[0::2,1::2]+x[1::2,1::2])/4
def down(a): return half(a)
def up(a,h,w): 
    r=np.repeat(np.repeat(a,2,0),2,1)[:h,:w]; p=np.pad(r,((1,1),(1,1))+((0,0),)*(r.ndim-2),mode='edge'); return (p[1:-1,1:-1]*2+p[:-2,1:-1]+p[2:,1:-1]+p[1:-1,:-2]+p[1:-1,2:])/6
def pushpull(img,m):
    st=[(img*m[...,None],m)]
    while min(st[-1][1].shape)>8: x,w=st[-1]; st.append((down(x),down(w)))
    x,w=st[-1]; g=x.sum((0,1))/max(w.sum(),1e-6); cur=np.where(w[...,None]>1e-6,x/np.maximum(w,1e-6)[...,None],g)
    for x,w in st[-2::-1]: u=up(cur,*w.shape); k=np.clip(w,0,1)[...,None]; cur=np.where(w[...,None]>1e-6,x/np.maximum(w,1e-6)[...,None],u)*k+u*(1-k)
    return cur
if job=='head':
    c=np.load(S+'/tex/clean.npz'); D=np.concatenate([c['Db'],c['Da']],1); save('head_d',D,93); save('head_d_m',half(D)/255,90)
elif job=='headn':
    c=np.load(S+'/tex/clean.npz'); ok=c['ok'].astype(np.float32); T=[]
    for n,g in (('Nb','Gb'),('Na','Ga')):
        t=np.concatenate([c[n][...,:2],c[g][...,None]],2).astype(np.float32)/255; t=np.where(ok[...,None]>0,t,np.array([.5,.5,.35],np.float32)); T.append(t)
    N=np.concatenate(T,1); save('head_n',N,93); save('head_n_m',half(N),91)
elif job=='mask':
    c=np.load(S+'/tex/clean.npz'); m=np.stack([half(c['scB']),half(c['scA']),half(c['scA'])*0],2)/255; w=half(c['WR'])/255; save('head_m',np.concatenate([m,w],1),92)
    b=np.concatenate([c['brB'][440:600,640:1408],c['brA'][440:600,640:1408]],0); save('brows',b,90)
elif job=='body':
    D=np.load(S+'/dump/Ch38_1001_Diffuse.npy')[...,:3].astype(np.float32)/255; N=np.load(S+'/dump/Ch38_1001_Normal.npy')[...,:3].astype(np.float32)/255; G=np.load(S+'/dump/Ch38_1001_Glossiness.npy')[...,0].astype(np.float32)/255
    # remove printed crest, brand marks and the number (diffuse + normal)
    m=np.ones(D.shape[:2],np.float32)
    for x0,y0,x1,y1 in ((800,1000,945,1175),(1432,1645,1615,1795),(3590,2385,3765,2540),(2130,2880,2390,3330)): m[y0:y1,x0:x1]=0
    ys,xs=np.where(m==0); y0,y1,x0,x1=ys.min(),ys.max(),xs.min(),xs.max()
    fD=pushpull(D,m); fN=pushpull(N,m); fG=pushpull(G[...,None],m)[...,0]; rng=np.random.default_rng(1); k=(1-m)[...,None]; D=D*(1-k)+(fD+rng.normal(0,.006,D.shape[:2]+(1,)).astype(np.float32))*k; N=N*(1-k)+fN*k; G=G*m+fG*(1-m)
    D2=half(D); N2=half(N); G2=half(G[...,None]); hx0,hy1=int(.5075*2048),int((1-.6835)*2048)
    D2[:hy1,hx0:]=[.55,.42,.36]; N2[:hy1,hx0:]=[.5,.5,1]; save('body_d',D2,91); save('body_n',np.concatenate([N2[...,:2],G2],2),92); save('body_d_m',half(D2),88); save('body_n_m',half(N2*np.array([1,1,0],np.float32)+G2*np.array([0,0,1],np.float32)),84)
    write_png(S+'/view/body_d.png',half(D2))
elif job=='hair':
    out=[]
    for f in ('Ch38_1002_Diffuse','Ch08_1003_Diffuse'):
        t=np.load(S+'/dump/'+f+'.npy').astype(np.float32)/255; al=t[...,3]; l=(t[...,:3]@np.array([.3,.59,.11],np.float32)); l=half(l*al)/np.maximum(half(al),1e-4); al=half(al); med=np.median(l[al>.6]); p95=np.percentile(l[al>.6],97); print(f,'median',med,'p97',p95)
        l=np.clip(l/p95,0,1)**.75; l=pushpull(l[...,None],(al>.12).astype(np.float32)*al)[...,0]; out.append((l,al))
    img=np.concatenate([np.concatenate([out[0][0],out[1][0]],1),np.concatenate([out[0][1],out[1][1]],1)],0); save('hair',img,90); save('hair_m',half(img),84)
