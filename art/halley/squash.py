# blender -b -P squash.py -- in out y0 f     everything behind y0 (box-centred, 1.8 across) is drawn in to f of its length, narrowing a little
import bpy,sys
a=sys.argv[sys.argv.index('--')+1:]; y0,f=float(a[2]),float(a[3])
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=a[0]); o=[o for o in bpy.data.objects if o.type=='MESH'][0]
bpy.context.view_layer.objects.active=o; o.select_set(True); bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM'); bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
P=[v.co for v in o.data.vertices]; lo=[min(p[k] for p in P) for k in range(3)]; hi=[max(p[k] for p in P) for k in range(3)]; s=1.8/max(hi[k]-lo[k] for k in range(3)); c=[(lo[k]+hi[k])/2 for k in range(3)]
for v in o.data.vertices:
  for k in range(3): v.co[k]=(v.co[k]-c[k])*s
  if v.co.y>y0: v.co.y=y0+(v.co.y-y0)*f
bpy.ops.export_scene.gltf(filepath=a[1],export_format='GLB')
