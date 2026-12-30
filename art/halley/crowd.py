import bpy,os
D=os.path.dirname(os.path.abspath(__file__))+'/'
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=D+'mesh/crowd.glb')
o=[o for o in bpy.data.objects if o.type=='MESH'][0]; bpy.context.view_layer.objects.active=o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True)
bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM'); bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
for q in [q for q in bpy.data.objects if q!=o]: bpy.data.objects.remove(q)
P=[v.co for v in o.data.vertices]; lo=[min(p[k] for p in P) for k in range(3)]; hi=[max(p[k] for p in P) for k in range(3)]; s=1.8/max(hi[k]-lo[k] for k in range(3))
for v in o.data.vertices: v.co=[(v.co[k]-(lo[k]+hi[k])/2)*s for k in range(3)]
r=o.modifiers.new('r','REMESH'); r.mode='VOXEL'; r.voxel_size=.015; bpy.ops.object.modifier_apply(modifier='r')
hi_=o.copy(); hi_.data=o.data.copy(); bpy.context.collection.objects.link(hi_)
q=hi_.modifiers.new('s','SMOOTH'); q.factor=.5; q.iterations=6
q=o.modifiers.new('s','SMOOTH'); q.factor=.5; q.iterations=6; bpy.ops.object.modifier_apply(modifier='s')
n=sum(len(p.vertices)-2 for p in o.data.polygons); d=o.modifiers.new('d','DECIMATE'); d.ratio=1300/n; bpy.ops.object.modifier_apply(modifier='d'); bpy.ops.object.shade_smooth(); o.data.materials.clear()
w=o.modifiers.new('w','DATA_TRANSFER'); w.object=hi_; w.use_loop_data=True; w.data_types_loops={'CUSTOM_NORMAL'}; w.loop_mapping='POLYINTERP_NEAREST'; bpy.ops.object.modifier_apply(modifier='w'); bpy.data.objects.remove(hi_)
bpy.ops.export_scene.gltf(filepath=D+'rig/crowd.glb',export_format='GLB',export_yup=True); print('TRIS',sum(len(p.vertices)-2 for p in o.data.polygons),os.path.getsize(D+'rig/crowd.glb'))
