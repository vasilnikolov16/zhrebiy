# PNG -> uint8 npy (top row first) so that numpy-only scripts can use the originals
import bpy, sys, numpy as np, os
a=sys.argv[sys.argv.index('--')+1:]
for f in a[1:]:
    im=bpy.data.images.load(f); im.colorspace_settings.name='Non-Color'; W,H=im.size; p=np.empty(W*H*4,np.float32); im.pixels.foreach_get(p); np.save(os.path.join(a[0],os.path.basename(f)[:-4]+'.npy'),(p.reshape(H,W,4)[::-1]*255+.5).astype(np.uint8))
