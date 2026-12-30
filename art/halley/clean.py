# blender -b -P clean.py -- in.glb out.glb   drops stray sheets (tiny pieces) and prints the figure's width at each height
import bpy,sys,bmesh
a=sys.argv[sys.argv.index('--')+1:]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=a[0]); o=[o for o in bpy.data.objects if o.type=='MESH'][0]
b=bmesh.new(); b.from_mesh(o.data); seen=set(); bad=[]
for v in b.verts:
  if v in seen: continue
  st=[v]; seen.add(v); g=[]
  while st:
    q=st.pop(); g.append(q)
    for e in q.link_edges:
      w=e.other_vert(q)
      if w not in seen: seen.add(w); st.append(w)
  if len(g)<200: bad+=g
print('dropped',len(bad)); bmesh.ops.delete(b,geom=bad,context='VERTS'); b.to_mesh(o.data); b.free()
bpy.ops.export_scene.gltf(filepath=a[1],export_format='GLB')
P=[o.matrix_world@v.co for v in o.data.vertices]; lo=[min(p[k] for p in P) for k in range(3)]; hi=[max(p[k] for p in P) for k in range(3)]
s=1.8/max(hi[k]-lo[k] for k in range(3)); c=[(lo[k]+hi[k])/2 for k in range(3)]; P=[[(p[k]-c[k])*s for k in range(3)] for p in P]
for z in [i/10 for i in range(-9,9)]:
  Q=[p for p in P if z<=p[2]<z+.1]
  if Q: print('z %.1f'%z,'x %.2f %.2f'%(min(p[0] for p in Q),max(p[0] for p in Q)),'y %.2f %.2f'%(min(p[1] for p in Q),max(p[1] for p in Q)))
