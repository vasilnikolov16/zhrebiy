# Teeth, gums and tongue in the space of the base head.
import numpy as np, sys
S=sys.argv[1]; sys.path.insert(0,S); from rast import *
sst=lambda a,c,v:(lambda q:q*q*(3-2*q))(np.clip((np.asarray(v,float)-a)/(c-a),0,1))
W=[.86,.66,.78,.70,.68,.98]; Lw=[.56,.60,.70,.70,.70,1.02]
def arch(a,bz,zf,yc,edge,h,widths,upper):
    # ellipse arc-length table
    th=np.linspace(0,1.5,400); X=a*np.sin(th); Z=zf-bz*(1-np.cos(th)); s=np.concatenate([[0],np.cumsum(np.hypot(np.diff(X),np.diff(Z)))])
    P=[];C=[];T=[];n=0; sg_=1 if upper else -1
    for side in (1,-1):
        s0=.012
        for i,w in enumerate(widths):
            nu=5; u=np.linspace(0,1,nu); sv=s0+u*(w-.02); s0+=w; t=np.interp(sv,s,th); x=a*np.sin(t); z=zf-bz*(1-np.cos(t)); nx=np.sin(t)/a; nz_=np.cos(t)/bz; l=np.hypot(nx,nz_); nx/=l; nz_/=l
            can=.06 if (i==2) else 0; hh=h*(1.0 if i<3 else .88 if i<5 else .80); rows=[(-.02,.0,0),(.10,.035,0),(.45,.055,0),(.86,.035,0),(1.0,.0,0),(1.12,.05,1),(1.75,.09,1)]
            for k,(f,b,g) in enumerate(rows):
                rnd=.075*(np.abs(2*u-1)**2.6) if k==0 else (.03*(np.abs(2*u-1)**2.6) if k==1 else 0); point=can*(1-np.abs(2*u-1)*1.2) if k<2 else 0; scal=(.10*(1-(2*u-1)**2) if k in(3,4,5) else 0)
                y=edge+sg_*(f*hh+rnd-point+scal); bul=b*(1-.75*np.abs(2*u-1)**3)-(.07*(k==0))
                for q in range(nu):
                    P.append([side*(x[q]+nx[q]*bul[q]),y[q] if np.ndim(y) else y,z[q]+nz_[q]*bul[q]]); e=abs(2*u[q]-1); shade=(1-.38*e**5)*(1-.18*i/5)*(.93 if k==3 else .86 if k==4 else 1.0); C.append(np.array([.92,.885,.80])*shade*(1 if upper else .93) if not g else np.array([.66,.27,.27])*(1-.25*i/5)*(1 if k==5 else .85))
            for k in range(len(rows)-1):
                for q in range(nu-1):
                    a0=n+k*nu+q; quad=[a0,a0+1,a0+nu+1,a0+nu]; 
                    flip=(side==1)!=(sg_==1); quad=quad[::-1] if flip else quad; T+=[[quad[0],quad[1],quad[2]],[quad[0],quad[2],quad[3]]]
            n+=len(rows)*nu
    return np.array(P),np.array(C),np.array(T)
def make():
    U=arch(2.62,3.9,12.02,0,157.62,1.0,W,True); L=arch(2.42,3.6,11.72,0,157.70,.82,Lw,False)
    # tongue
    nu,nv=11,9; P=[];C=[];T=[]
    for i in range(nu):
        for j in range(nv):
            a=i/(nu-1); b=j/(nv-1)*2-1; z=11.25-4.6*a; w=1.65*np.sqrt(np.clip(1-(1-np.clip(a*3.0+.12,0,1))**2,0,1)); x=b*w; y=156.75+.42*np.sin(np.clip(a*1.5+.15,0,1)*np.pi*.6)-.30*b*b-.10*np.exp(-(b/.18)**2); P.append([x,y,z]); C.append(np.array([.70,.31,.31])*(1-.45*a)*(1-.12*np.exp(-(b/.2)**2)))
    for i in range(nu-1):
        for j in range(nv-1): q=i*nv+j; T+=[[q,q+1,q+nv+1],[q,q+nv+1,q+nv]]
    P=np.array(P);T=np.array(T); n=vnormals(P,T); 
    if n[:,1].mean()<0: T=T[:,::-1]
    return U,L,(P,np.array(C),T)
if __name__=='__main__':
    from npimg import *; b=np.load(S+'/head/base.npz'); P,Tr,bag=b['P'],b['T'],b['bag']; U,L,G=make(); print('teeth',len(U[0]),len(L[0]),'tongue',len(G[0]),'tris',len(U[2])+len(L[2])+len(G[2]))
    def rx(p,deg):
        c=np.array([0,161.4,3.4]); a=np.radians(deg); q=p-c; return np.stack([q[:,0],np.cos(a)*q[:,1]-np.sin(a)*q[:,2],np.sin(a)*q[:,1]+np.cos(a)*q[:,2]],1)+c
    ims=[]
    for spec,j in (('smileL+smileR+upperLip+lowerLip*.7+squint',0),('smileL+smileR+upperLip*.8+lowerLip*.5+jawOpen*.35',.35),('jawOpen+browInner',1.0),('jawOpen*.55+pucker*.2',.55)):
        d=0
        for q in spec.split('+'): k,w=(q.split('*')+['1'])[:2]; d=d+float(w)*np.load(S+'/head/expr_'+k+'.npy')
        J=lambda p:p+(rx(p,17)-p)*j; V=np.concatenate([P+d,U[0],J(L[0]),J(G[0])]); col=np.tile([.86,.68,.58],(len(V),1)).astype(float); col[:len(P)][bag]=[.30,.07,.07]; n=len(P); col[n:]=np.concatenate([U[1],L[1],G[1]]); T=np.concatenate([Tr,U[2]+n,L[2]+n+len(U[0]),G[2]+n+len(U[0])+len(L[0])])
        ims.append(np.concatenate([render(V,T,(-5,5,151,165),(400,560),col=col,center=[0,158,6]),render(V,T,(-5,12,151,165),(400,560),yaw=-35,col=col,center=[0,158,4])],1))
    sheet(S+'/view/teeth.png',ims,2)
