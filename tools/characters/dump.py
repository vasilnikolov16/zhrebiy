# Dumps meshes (rest/bind pose, Y-up cm), weights, bones and packed textures of a Mixamo FBX to disk.
import bpy, sys, json, os
import numpy as np
argv = sys.argv[sys.argv.index('--')+1:]
src, out, tag = argv[0], argv[1], argv[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.wm.fbx_import(filepath=src)
arm=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]
strip=lambda n: n.split(':')[-1]
bones=[strip(b.name) for b in arm.data.bones]
bi={n:i for i,n in enumerate(bones)}
data={}
names=[]
for o in bpy.data.objects:
    if o.type!='MESH': continue
    me=o.data; nm=o.name.split('_')[-1]; names.append(nm)
    n=len(me.vertices)
    co=np.zeros(n*3,np.float32); me.vertices.foreach_get('co',co)
    nl=len(me.loops); lv=np.zeros(nl,np.int32); me.loops.foreach_get('vertex_index',lv)
    uv=np.zeros(nl*2,np.float32); me.uv_layers[0].data.foreach_get('uv',uv)
    ln=np.zeros(nl*3,np.float32); me.corner_normals.foreach_get('vector',ln)
    ps=np.zeros(len(me.polygons),np.int32); me.polygons.foreach_get('loop_start',ps)
    pt=np.zeros(len(me.polygons),np.int32); me.polygons.foreach_get('loop_total',pt)
    gi=[bi.get(strip(g.name),-1) for g in o.vertex_groups]
    wi=np.zeros((n,4),np.int16); ww=np.zeros((n,4),np.float32)
    for v in me.vertices:
        gs=sorted(((g.weight,gi[g.group]) for g in v.groups if gi[g.group]>=0),reverse=True)[:4]
        s=sum(g[0] for g in gs) or 1
        for k,(w,b) in enumerate(gs): wi[v.index,k]=b; ww[v.index,k]=w/s
    data.update({nm+'_co':co.reshape(-1,3),nm+'_lv':lv,nm+'_uv':uv.reshape(-1,2),nm+'_ln':ln.reshape(-1,3),nm+'_ps':ps,nm+'_pt':pt,nm+'_wi':wi,nm+'_ww':ww})
    print('MESH',nm,n,nl,len(ps))
np.savez(os.path.join(out,tag+'_mesh.npz'),**data)
json.dump({'meshes':names,'bones':bones,'parents':[bi[strip(b.parent.name)] if b.parent else -1 for b in arm.data.bones],'rest':[[list(r) for r in b.matrix_local] for b in arm.data.bones]},open(os.path.join(out,tag+'_info.json'),'w'))
if len(argv)>3:
    for im in bpy.data.images:
        if im.packed_file:
            open(os.path.join(out,im.name),'wb').write(im.packed_file.data); print('IMG',im.name,list(im.size))
