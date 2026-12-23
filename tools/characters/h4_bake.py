# Bakes diffuse/normal/gloss of one source head (B or A) into the shared layout.
import numpy as np, sys, time
S,who=sys.argv[1],sys.argv[2]; sys.path.insert(0,S); from npimg import *; from rast import text
L=np.load(S+'/tex/lookup.npz'); tid,bc,tris,nu,su=L['tid'],L['bc'],L['tris'],L['nu'],L['bu'] if who=='b' else L['au']; b=np.load(S+'/head/base.npz'); P=b['P'] if who=='b' else b['A']
pre={'b':'Ch38_1001_','a':'Ch08_1001_'}[who]; H,W=tid.shape; ok=tid>=0; t=tid[ok]; w1,w2=bc[ok][:,0],bc[ok][:,1]; w0=1-w1-w2
def lerp3(q): return q[t,0]*w0[:,None]+q[t,1]*w1[:,None]+q[t,2]*w2[:,None]
uv=lerp3(su); pos=lerp3(b['P'][tris]); 
def sample(name,ch):
    im=np.load(S+'/dump/'+pre+name+'.npy',mmap_mode='r'); h,w=im.shape[:2]; out=np.zeros((len(t),ch),np.float32); n=0
    for ox,oy in ((-.25,-.25),(.25,-.25),(-.25,.25),(.25,.25)):
        x=np.clip(uv[:,0]*w-.5+ox,0,w-1.001); y=np.clip((1-uv[:,1])*h-.5+oy,0,h-1.001); x0=x.astype(int); y0=y.astype(int); fx=(x-x0)[:,None].astype(np.float32); fy=(y-y0)[:,None].astype(np.float32)
        g=lambda a,c: im[a,c][:,:ch].astype(np.float32)/255
        out+=(g(y0,x0)*(1-fx)+g(y0,x0+1)*fx)*(1-fy)+(g(y0+1,x0)*(1-fx)+g(y0+1,x0+1)*fx)*fy; n+=1
    return out/n
def grads(p,u):
    e1,e2=p[:,1]-p[:,0],p[:,2]-p[:,0]; d1,d2=u[:,1]-u[:,0],u[:,2]-u[:,0]; det=d1[:,0]*d2[:,1]-d2[:,0]*d1[:,1]; det=np.where(np.abs(det)<1e-12,1e-12,det)[:,None]
    return (e1*d2[:,1:2]-e2*d1[:,1:2])/det,(e2*d1[:,0:1]-e1*d2[:,0:1])/det   # dP/du, dP/dv
nz=lambda v: v/np.maximum(np.linalg.norm(v,axis=1,keepdims=True),1e-9)
p3=P[tris]; N=nz(np.cross(p3[:,1]-p3[:,0],p3[:,2]-p3[:,0])); Tu,Tv=grads(p3,su); T1=nz(Tu); sg=np.sign((np.cross(N,T1)*Tv).sum(1))[:,None]; B1=np.cross(N,T1)*sg
Nu,Nv=grads(p3,nu); T2=nz(Nu); s2=np.sign((np.cross(N,T2)*Nv).sum(1))[:,None]; B2=np.cross(N,T2)*s2
R=np.stack([(T1*T2).sum(1),(B1*T2).sum(1),(T1*B2).sum(1),(B1*B2).sum(1)],1)
t0=time.time(); dif=sample('Diffuse',3); nrm=sample('Normal',3)*2-1; gl=sample('Glossiness',1); r=R[t]; nx=r[:,0]*nrm[:,0]+r[:,1]*nrm[:,1]; ny=r[:,2]*nrm[:,0]+r[:,3]*nrm[:,1]; print(who,'sampled',round(time.time()-t0,1),'s')
def img(v,c): 
    o=np.zeros((H,W,c),np.float32); o[ok]=v; return o
D=img(dif,3); NN=img(np.stack([nx,ny,np.sqrt(np.clip(1-nx*nx-ny*ny,0,1))],1),3); G=img(gl,1); PP=img(pos,3)
# green channel convention test (curl of slopes)
px=-NN[...,0]/np.maximum(NN[...,2],.2); py=-NN[...,1]/np.maximum(NN[...,2],.2); a=np.gradient(px,axis=0)*-1; c=np.gradient(py,axis=1); m=ok&(np.abs(PP[...,0])<4)&(PP[...,1]>158)&(PP[...,1]<172); print(who,'normal Y convention corr',(a[m]*c[m]).sum()/np.sqrt((a[m]**2).sum()*(c[m]**2).sum()))
np.savez(S+'/tex/bake_'+who+'.npz',D=(D*255+.5).astype(np.uint8),N=((NN*.5+.5)*255+.5).astype(np.uint8),G=(G*255+.5).astype(np.uint8)); 
if who=='b': np.save(S+'/tex/pos.npy',PP.astype(np.float32))
v=D.copy()
for k in range(-9,10):
    e=np.abs(PP[...,0]-k)<.02; v[e&ok]=[0,.8,1]
for k in range(148,178):
    e=np.abs(PP[...,1]-k)<.02; v[e&ok]=[1,.9,0] if k%5 else [1,.2,.2]
write_png(S+'/view/bake_'+who+'.png',v[::1,::1][:,300:1750][::1]); write_png(S+'/view/bake_'+who+'_s.png',D[::2,::2])
