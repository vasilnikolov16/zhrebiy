# Small software rasteriser for quick geometry checks (numpy only).
import numpy as np
from npimg import write_png
DIG={'0':[7,5,5,5,7],'1':[2,6,2,2,7],'2':[7,1,7,4,7],'3':[7,1,7,1,7],'4':[5,5,7,1,1],'5':[7,4,7,1,7],'6':[7,4,7,5,7],'7':[7,1,2,2,2],'8':[7,5,7,5,7],'9':[7,5,7,1,7],'-':[0,0,7,0,0],'.':[0,0,0,0,2]}
def text(img,x,y,s,c=(255,255,0),k=2):
    for ch in s:
        if ch in DIG:
            for r,row in enumerate(DIG[ch]):
                for b in range(3):
                    if row>>(2-b)&1: img[y+r*k:y+r*k+k,x+b*k:x+b*k+k]=c
        x+=4*k
def tri(faces):
    t=[]
    for f in faces:
        for i in range(1,len(f)-1): t.append((f[0],f[i],f[i+1]))
    return np.array(t)
def vnormals(co,T):
    n=np.cross(co[T[:,1]]-co[T[:,0]],co[T[:,2]]-co[T[:,0]]); vn=np.zeros_like(co)
    for k in range(3): np.add.at(vn,T[:,k],n)
    return vn/np.maximum(np.linalg.norm(vn,axis=1,keepdims=True),1e-9)
def render(co,T,box,size=(500,600),yaw=0,pitch=0,center=None,col=None,light=(-.35,.45,.85),uv=None,tex=None,wire=None,grid=None,bg=(46,50,62),cull=True):
    """box=(x0,x1,y0,y1) view window in rotated coords (cm)."""
    W,H=size; c=np.array(center if center is not None else [0,0,0],float)
    ry,rx=np.radians(yaw),np.radians(pitch)
    R=np.array([[np.cos(ry),0,-np.sin(ry)],[0,1,0],[np.sin(ry),0,np.cos(ry)]])
    Rx=np.array([[1,0,0],[0,np.cos(rx),-np.sin(rx)],[0,np.sin(rx),np.cos(rx)]]); M=Rx@R
    p=(co-c)@M.T+c; vn=vnormals(co,T)@M.T
    x0,x1,y0,y1=box; sx=W/(x1-x0); sy=H/(y1-y0)
    X=(p[:,0]-x0)*sx; Y=H-(p[:,1]-y0)*sy; Z=p[:,2]
    img=np.zeros((H,W,3),np.float32); img[:]=np.array(bg)/255; zb=np.full((H,W),-1e9)
    L=np.array(light,float); L/=np.linalg.norm(L); L2=np.array([.7,.1,.4]); L2/=np.linalg.norm(L2)
    base=np.array([.86,.68,.58]) if col is None else None
    for t in T:
        a,b,d=t; xa,xb,xd=X[a],X[b],X[d]; ya,yb,yd=Y[a],Y[b],Y[d]
        ar=(xb-xa)*(yd-ya)-(xd-xa)*(yb-ya)
        if abs(ar)<1e-6 or (cull and ar>0): continue
        ix0=max(int(np.floor(min(xa,xb,xd))),0); ix1=min(int(np.ceil(max(xa,xb,xd))),W-1); iy0=max(int(np.floor(min(ya,yb,yd))),0); iy1=min(int(np.ceil(max(ya,yb,yd))),H-1)
        if ix1<ix0 or iy1<iy0: continue
        gx,gy=np.meshgrid(np.arange(ix0,ix1+1)+.5,np.arange(iy0,iy1+1)+.5)
        w1=((gx-xa)*(yd-ya)-(xd-xa)*(gy-ya))/ar; w2=((xb-xa)*(gy-ya)-(gx-xa)*(yb-ya))/ar; w0=1-w1-w2
        m=(w0>=-1e-4)&(w1>=-1e-4)&(w2>=-1e-4)
        if not m.any(): continue
        z=w0*Z[a]+w1*Z[b]+w2*Z[d]; zz=zb[iy0:iy1+1,ix0:ix1+1]; m&=z>zz
        if not m.any(): continue
        n=w0[...,None]*vn[a]+w1[...,None]*vn[b]+w2[...,None]*vn[d]; n/=np.maximum(np.linalg.norm(n,axis=2,keepdims=True),1e-6)
        s=np.clip(n@L,0,1)*.8+np.clip(n@L2,0,1)*.18+.2+np.clip(n[...,2]*.5+.5,0,1)*.06
        cc=base if col is None else (w0[...,None]*col[a]+w1[...,None]*col[b]+w2[...,None]*col[d])
        zz[m]=z[m]; img[iy0:iy1+1,ix0:ix1+1][m]=(s[...,None]*cc)[m]
    out=(np.clip(img,0,1)**(1/1.6)*255).astype(np.uint8)
    if wire is not None:
        for a,b in wire:
            if vn[a,2]<0.05 and vn[b,2]<0.05: continue
            n=int(max(abs(X[a]-X[b]),abs(Y[a]-Y[b]),1))+1; xs=np.linspace(X[a],X[b],n).astype(int); ys=np.linspace(Y[a],Y[b],n).astype(int); zs=np.linspace(Z[a],Z[b],n)
            k=(xs>=0)&(xs<W)&(ys>=0)&(ys<H); k[k]&=zs[k]>zb[ys[k],xs[k]]-.15; out[ys[k],xs[k]]=(30,30,30)
    if grid:
        for v in np.arange(np.ceil(x0/grid)*grid,x1,grid):
            x=int((v-x0)*sx); 
            if 0<=x<W: out[:,x]=(out[:,x]*.6+np.array([0,90,160])*.4).astype(np.uint8); text(out,x+2,2,('%g'%v))
        for v in np.arange(np.ceil(y0/grid)*grid,y1,grid):
            y=int(H-(v-y0)*sy)
            if 0<=y<H: out[y]=(out[y]*.6+np.array([0,90,160])*.4).astype(np.uint8); text(out,2,y+2,('%g'%v))
    return out
def sheet(path,imgs,cols):
    h,w=imgs[0].shape[:2]; r=(len(imgs)+cols-1)//cols; S=np.zeros((r*h,cols*w,3),np.uint8)
    for i,im in enumerate(imgs): S[(i//cols)*h:(i//cols+1)*h,(i%cols)*w:(i%cols+1)*w]=im
    write_png(path,S)
