import numpy as np, zlib, struct
def write_png(path,a):
    a=np.asarray(a); 
    if a.dtype!=np.uint8: a=(np.clip(a,0,1)*255+.5).astype(np.uint8)
    if a.ndim==2: a=a[...,None]
    h,w,c=a.shape; ct={1:0,2:4,3:2,4:6}[c]
    raw=np.zeros((h,w*c+1),np.uint8); raw[:,1:]=a.reshape(h,-1)
    def ch(t,d): return struct.pack('>I',len(d))+t+d+struct.pack('>I',zlib.crc32(t+d)&0xffffffff)
    open(path,'wb').write(b'\x89PNG\r\n\x1a\n'+ch(b'IHDR',struct.pack('>IIBBBBB',w,h,8,ct,0,0,0))+ch(b'IDAT',zlib.compress(raw.tobytes(),6))+ch(b'IEND',b''))
class Canvas:
    def __init__(s,w,h,bg=(255,255,255)): s.a=np.zeros((h,w,3),np.uint8); s.a[:]=bg; s.w=w; s.h=h
    def line(s,x0,y0,x1,y1,c=(0,0,0),t=1):
        n=int(max(abs(x1-x0),abs(y1-y0),1))*2; xs=np.linspace(x0,x1,n); ys=np.linspace(y0,y1,n)
        for dx in range(t):
            for dy in range(t):
                xi=(xs+dx-t//2).astype(int); yi=(ys+dy-t//2).astype(int); k=(xi>=0)&(xi<s.w)&(yi>=0)&(yi<s.h); s.a[yi[k],xi[k]]=c
    def dot(s,x,y,c=(255,0,0),r=2):
        x,y=int(x),int(y); s.a[max(0,y-r):y+r+1,max(0,x-r):x+r+1]=c
    FONT={'0':'757','1':'262','2':'','-':''}
    def save(s,p): write_png(p,s.a)
