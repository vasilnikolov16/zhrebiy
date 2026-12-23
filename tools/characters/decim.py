# Body parts of the football kit character at two levels of detail (Blender decimate keeps UVs and weights).
import bpy, sys, os, numpy as np
a=sys.argv[sys.argv.index('--')+1:]; src,out,lod=a[0],a[1],int(a[2])
R={0:dict(Shirt=1,Shorts=.5,Socks=1,Shoes=.7,Body=.6),1:dict(Shirt=.36,Shorts=.2,Socks=.5,Shoes=.3,Body=.25)}[lod]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.wm.fbx_import(filepath=src); strip=lambda n:n.split(':')[-1]
arm=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]; bones=[strip(b.name) for b in arm.data.bones]; bi={n:i for i,n in enumerate(bones)}; data={}
import bmesh
for o in list(bpy.data.objects):
    nm=o.name.split('_')[-1]
    if o.type!='MESH' or nm not in R: continue
    if nm=='Body':   # hands + knees only
        bm=bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table(); dl=[v for v in bm.verts if v.co.y>146.5]; bmesh.ops.delete(bm,geom=dl,context='VERTS'); bm.to_mesh(o.data); bm.free()
    for m in list(o.modifiers): o.modifiers.remove(m)
    if R[nm]<1: m=o.modifiers.new('d','DECIMATE'); m.ratio=R[nm]; m.use_collapse_triangulate=True
    dg=bpy.context.evaluated_depsgraph_get(); ev=o.evaluated_get(dg); me=bpy.data.meshes.new_from_object(ev,preserve_all_data_layers=True,depsgraph=dg); me.calc_loop_triangles()
    n=len(me.vertices); co=np.zeros(n*3,np.float32); me.vertices.foreach_get('co',co); lt=np.zeros(len(me.loop_triangles)*3,np.int32); me.loop_triangles.foreach_get('loops',lt); lv=np.zeros(len(me.loops),np.int32); me.loops.foreach_get('vertex_index',lv); uv=np.zeros(len(me.loops)*2,np.float32); me.uv_layers[0].data.foreach_get('uv',uv)
    gi=[bi.get(strip(g.name),-1) for g in o.vertex_groups]; wi=np.zeros((n,4),np.int16); ww=np.zeros((n,4),np.float32)
    for v in me.vertices:
        gs=sorted(((g.weight,gi[g.group]) for g in v.groups if gi[g.group]>=0),reverse=True)[:4]; s=sum(g[0] for g in gs) or 1
        for k,(w,b) in enumerate(gs): wi[v.index,k]=b; ww[v.index,k]=w/s
    data.update({nm+'_co':co.reshape(-1,3),nm+'_lt':lt.reshape(-1,3),nm+'_lv':lv,nm+'_uv':uv.reshape(-1,2),nm+'_wi':wi,nm+'_ww':ww}); print('LOD',lod,nm,n,'tris',len(lt)//3)
np.savez(os.path.join(out,'body_lod%d.npz'%lod),bones=np.array(bones),**data)
