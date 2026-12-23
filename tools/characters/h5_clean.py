# Cleans both skins (removes painted brows / scalp hair), tone-matches them and extracts masks + wrinkle heights.
import numpy as np, sys, time
S=sys.argv[1]; sys.path.insert(0,S); from npimg import *
L=np.load(S+'/tex/lookup.npz'); ok=L['tid']>=0; H,W=ok.shape; PP=np.load(S+'/tex/pos.npy'); X3,Y3,Z3=PP[...,0],PP[...,1],PP[...,2]; ax=np.abs(X3)
B=np.load(S+'/tex/bake_b.npz'); A=np.load(S+'/tex/bake_a.npz')
sst=lambda a,b,v:(lambda q:q*q*(3-2*q))(np.clip((v-a)/(b-a),0,1))
lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4); srgb=lambda c:np.where(c<=.0031308,c*12.92,1.055*np.clip(c,0,None)**(1/2.4)-.055)
def down(a): return (a[0::2,0::2]+a[1::2,0::2]+a[0::2,1::2]+a[1::2,1::2])/4
def up(a,h,w):
    r=np.repeat(np.repeat(a,2,0),2,1)[:h,:w]; p=np.pad(r,((1,1),(1,1))+((0,0),)*(r.ndim-2),mode='edge'); return (p[1:-1,1:-1]*2+p[:-2,1:-1]+p[2:,1:-1]+p[1:-1,:-2]+p[1:-1,2:])/6
def pushpull(img,m,levels=9):
    st=[(img*m[...,None],m)]
    for _ in range(levels):
        a,w=st[-1]
        if min(a.shape[:2])<4 or a.shape[0]%2 or a.shape[1]%2: break
        st.append((down(a),down(w)))
    a,w=st[-1]; cur=a/np.maximum(w,1e-6)[...,None]
    if (w<=1e-6).any(): cur=np.where((w<=1e-6)[...,None],a.sum((0,1))/max(w.sum(),1e-6),cur)
    for a,w in st[-2::-1]:
        u=up(cur,*w.shape); k=np.clip(w,0,1)[...,None]; cur=np.where(w[...,None]>1e-6,a/np.maximum(w,1e-6)[...,None],u)*k+u*(1-k)
    return cur
def blur(a,n):
    s=[]; c=a
    for _ in range(n):
        s.append(c.shape[:2]); c=down(c)
    for h,w in s[::-1]: c=up(c,h,w)
    return c
lum=lambda c:c@np.array([.2126,.7152,.0722],np.float32)
Db,Da=[lin(q['D'].astype(np.float32)/255) for q in (B,A)]; Gb,Ga=[q['G'][...,0].astype(np.float32)/255 for q in (B,A)]
skin=ok&(((Y3>168.2)&(Y3<170.2)&(ax<3))|((Y3>160.6)&(Y3<163.0)&(ax>3.0)&(ax<5.2)&(Z3>5)))
mb,ma=Db[skin].mean(0),Da[skin].mean(0); print('mean skin linear B',mb,'A',ma); Da*=(mb/ma)
# --- neck: replace the painted collar shadow of B and the flat fill of A
rows,cols=np.mgrid[0:H,0:W]; bot0=np.where(ok.any(0),H-1-np.argmax(ok[::-1],axis=0),H)[None,:]; good=ok&(rows<bot0-178)
fill=pushpull(Db,(good&(Y3<157.5)&(lum(Db)>.16)).astype(np.float32)); bot=np.where(ok.any(0),H-1-np.argmax(ok[::-1],axis=0),H)[None,:]; k=np.maximum(sst(-172,-128,rows-bot),0)*ok; band=k>.01; Db=Db*(1-k[...,None])+fill*k[...,None]
curve=1424-262*(np.abs(cols-1024)/974)**1.12; k=sst(-78,-26,rows-curve)*ok; Da=Da*(1-k[...,None])+Db*k[...,None]; Ga=Ga*(1-k)+Gb*k
def donor(D):       # high frequency skin detail from the forehead, mirrored tile
    y0,y1,x0,x1=300,428,800,1248; p=D[y0:y1,x0:x1]; d=p-blur(p,4); d=np.concatenate([d,d[::-1]],0); d=np.concatenate([d,d[:,::-1]],1); r=np.tile(d,(H//d.shape[0]+1,W//d.shape[1]+1,1))[:H,:W]; return r
out={}
detB=donor(Db)
for n,D in (('b',Db),('a',Da)):
    l=lum(D); det=donor(D)
    # brows
    yl=165.98+.16*np.exp(-((ax-1.3)/.7)**2)-.50*sst(3.7,5.2,ax); box=ok&(ax>.55)&(ax<5.9)&(Y3>yl)&(Y3<168.0)&(Z3>5.5); soft=sst(.55,.85,ax)*sst(5.9,5.3,ax)*sst(0,.14,Y3-yl)*sst(168.0,167.7,Y3)*box
    keep=ok&~((ax>.45)&(ax<6.1)&(Y3>yl-.06)&(Y3<168.15)&(Z3>5.3))&(Y3>165.4)&(l>.72*np.median(l[skin])); base=pushpull(D,keep.astype(np.float32)); lb=np.maximum(lum(base),1e-3); d=np.clip((lb-l)/(lb*.86)-.03,0,1); brow=np.clip(d,0,1)**1.15*soft
    cover=np.clip(blur(np.clip(brow*2.2,0,1),3)*2.4,0,1)*sst(.45,.75,ax)*sst(-.10,.06,Y3-yl)*box; D2=D*(1-cover[...,None])+np.clip(base+det*.9,0,1)*cover[...,None]
    # scalp
    ear=(ax>7.0)&(Z3>-1.2)&(Z3<4.6)&(Y3>158.9)&(Y3<166.3); neutral=D[...,0]<1.75*np.maximum(D[...,1],1e-3); cand=ok&((Y3>167.6)|((ax>5.6)&(Y3>158.5)&~ear)|(ear&neutral&(Y3>163.6)&(l<.16))|((Z3<1.0)&~ear))&~band&(Y3>153.0); ls=np.median(l[ok&(Y3>173.5)]); sk=lb*0+np.median(l[skin]); 
    d=np.clip((sk*.93-l)/(sk*.93-ls),0,1)*cand; sc=np.clip(blur(d,2)*1.02,0,1)
    wide=np.clip(blur(sc,5)*5.0,0,1); keep=ok&(wide<.03)&(Y3>156)&~ear&(ax<7.2)&(Z3>1.5)&(l>sk*.7); fore=np.median(D[ok&(Y3>168.8)&(Y3<170.0)&(ax<3)],axis=0); base=pushpull(D2,keep.astype(np.float32)); far=np.clip(blur((sc>.6).astype(np.float32),6)*1.1,0,1)[...,None]; base=base*(1-far)+fore*np.array([.98,.965,.95],np.float32)*far; m=np.clip(np.maximum(sc*1.6,wide*np.clip((sk*.97-l)/(sk*.12),0,1)),0,1); earin=((ax>7.0)&(Z3>-1.6)&(Z3<4.6)&(Y3>158.9)&(Y3<166.4)|((ax>5.4)&(Z3>.6)&(Z3<3.6)&(Y3>160.3)&(Y3<164.2)))&~(neutral&(Y3>163.6)&(l<.16)); m=np.clip(blur(m*(1-earin),1),0,1)[...,None]; n1=np.random.default_rng(3).normal(size=(H//128,W//128,1)); nz=np.repeat(np.repeat(n1,128,0),128,1).astype(np.float32); nz=blur(blur(nz,7),6)*.07
    D3=D2*(1-m)+np.clip(base*(1+nz)+detB*1.1,0,1)*m
    # fill the outside for clean mip-maps
    D3=np.where(ok[...,None],D3,pushpull(D3,ok.astype(np.float32))); out[n]=(D3,brow,sc); print(n,'scalp lum',ls,'skin lum',np.median(l[skin]))
    write_png(S+'/view/clean_'+n+'.png',srgb(D3)[::2,::2]); write_png(S+'/view/mask_'+n+'.png',np.stack([brow,sc,0*sc],2)[::2,::2])
# --- wrinkle heights painted in 3D face coordinates
def groove(d,w,ridge=.45): w=w*2.0; return -np.exp(-(d/w)**2)+ridge*.35*np.exp(-((np.abs(d)-2.0*w)/(1.3*w))**2)
sx=np.sign(X3)+(X3==0); h1=np.zeros((H,W),np.float32); front=ok&(Z3>3)
for y0,am,ph,wd in ((168.35,.75,.3,.075),(169.25,1.0,1.7,.085),(170.25,.95,3.1,.085),(171.25,.6,4.4,.075)):
    yy=y0+.10*np.sin(X3*1.35+ph)+.05*np.sin(X3*3.1+ph*2)+.22*np.cos(X3*.62)-.12; h1+=am*groove(Y3-yy,wd)*np.exp(-(X3/(3.9+.3*np.sin(ph)))**4)*(.62+.38*np.sin(X3*2.3+ph*3)*np.cos(X3*.9+ph))
h2=np.zeros_like(h1)
for s,am in ((1,1.0),(-1,.85)):
    xx=s*(.50+.10*(Y3-166.6)); h2+=am*groove(X3-xx,.07)*sst(165.7,166.2,Y3)*sst(168.0,167.3,Y3)
h2+=.7*groove(Y3-(165.35-.12*X3**2),.075)*np.exp(-(X3/.85)**4)
h3=np.zeros_like(h1)
for ang,am in ((30,.7),(10,1.0),(-9,1.0),(-28,.8)):
    a=np.radians(ang); px=(ax-4.72); py=Y3-164.85; u=px*np.cos(a)+py*np.sin(a); v=-px*np.sin(a)+py*np.cos(a)-.10*u*u*np.sign(ang); h3+=.62*am*groove(v,.048)*sst(.10,.55,u)*sst(1.5,.6,u)
t=np.clip((161.1-Y3)/3.5,0,1); nx=1.98+1.25*t**.8+.12*np.sin(t*3.1); h3+=1.05*groove(ax-nx,.13,.5)*sst(161.3,160.7,Y3)*sst(157.2,158.3,Y3)
for r0,am in ((1.62,.8),(1.95,.5)):
    dx=ax-3.15; dy=Y3-164.96; r=np.hypot(dx,dy*1.05); th=np.degrees(np.arctan2(dy,dx)); h3+=.7*am*groove(r-r0,.07,.3)*sst(-160,-135,th)*sst(-25,-50,th)
WR=np.stack([h1,h2,h3],2)*front[...,None]; WR=np.clip(WR*.34+.5,0,1)
# lips + stubble region masks (soft)
lips=np.zeros((H,W),np.float32); c=np.minimum(1,1); 
np.savez(S+'/tex/clean.npz',Db=(srgb(out['b'][0])*255+.5).clip(0,255).astype(np.uint8),Da=(srgb(out['a'][0])*255+.5).clip(0,255).astype(np.uint8),brB=(out['b'][1]*255).astype(np.uint8),brA=(out['a'][1]*255).astype(np.uint8),scB=(out['b'][2]*255).astype(np.uint8),scA=(out['a'][2]*255).astype(np.uint8),WR=(WR*255).astype(np.uint8),Gb=(Gb*255).astype(np.uint8),Ga=(Ga*255).astype(np.uint8),Nb=B['N'],Na=A['N'],ok=ok)
write_png(S+'/view/wrinkle.png',WR[::2,::2])
