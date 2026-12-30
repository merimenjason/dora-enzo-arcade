# blender -b -P rigfit.py -- rig/<name>.json     mesh -> trimmed, boned, weighted glb + a sheet of test poses
# Space: the figure's box centred on 0 and 1.8 across its longest side, front towards -Y, z up. Joints are given in it.
import bpy,sys,json,math,os,mathutils
V=mathutils.Vector
J=json.load(open(sys.argv[sys.argv.index('--')+1])); D=os.path.dirname(os.path.abspath(__file__))+'/'; n=J['name']
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
bpy.ops.import_scene.gltf(filepath=D+J['mesh'])
M=[o for o in bpy.data.objects if o.type=='MESH']
for o in bpy.data.objects: o.select_set(o in M)
bpy.context.view_layer.objects.active=M[0]
if len(M)>1: bpy.ops.object.join()
o=M[0]; bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM'); bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
for q in [q for q in bpy.data.objects if q!=o]: bpy.data.objects.remove(q)
def box(): 
  P=[v.co for v in o.data.vertices]; return [min(p[k] for p in P) for k in range(3)],[max(p[k] for p in P) for k in range(3)]
if 'floor' in J:   # a sheet of ground welded to the feet
  import bmesh
  zz=min(v.co.z for v in o.data.vertices); hh=max(v.co.z for v in o.data.vertices)-zz; b=bmesh.new(); b.from_mesh(o.data)
  bmesh.ops.bisect_plane(b,geom=b.verts[:]+b.edges[:]+b.faces[:],plane_co=(0,0,zz+hh*J['floor']),plane_no=(0,0,1),clear_inner=True)
  bmesh.ops.holes_fill(b,edges=[e for e in b.edges if e.is_boundary],sides=0); b.to_mesh(o.data); b.free()
lo,hi=box(); s=1.8/max(hi[k]-lo[k] for k in range(3)); c=V([(lo[k]+hi[k])/2 for k in range(3)])
for v in o.data.vertices: v.co=(v.co-c)*s
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=.0004); bpy.ops.object.mode_set(mode='OBJECT')
if 'shift' in J:
  for v in o.data.vertices: v.co+=V(J['shift'])
if 'cut' in J:   # drop a part: everything beyond y and below z, then close the hole
  import bmesh
  b=bmesh.new(); b.from_mesh(o.data); y,z=J['cut']; b.verts.ensure_lookup_table()
  bmesh.ops.delete(b,geom=[v for v in b.verts if v.co.y>y and v.co.z<z],context='VERTS')
  seen=set(); best=[]     # keep the biggest piece
  for v in b.verts:
    if v in seen: continue
    st=[v]; seen.add(v); g=[]
    while st:
      q=st.pop(); g.append(q)
      for e in q.link_edges:
        w=e.other_vert(q)
        if w not in seen: seen.add(w); st.append(w)
    if len(g)>len(best): best=g
  keep=set(best); bmesh.ops.delete(b,geom=[v for v in b.verts if v not in keep],context='VERTS')
  bmesh.ops.holes_fill(b,edges=[e for e in b.edges if e.is_boundary],sides=0); b.to_mesh(o.data); b.free()
f0=len(o.data.polygons); want=J.get('tris',18000)
if J.get('voxel'):
  r=o.modifiers.new('r','REMESH'); r.mode='VOXEL'; r.voxel_size=J['voxel']; r.use_smooth_shade=True; bpy.ops.object.modifier_apply(modifier='r')
  import bmesh
  b=bmesh.new(); b.from_mesh(o.data); seen=set(); keep=set()   # outer skins stay (a tail may stand apart); inner shells and crumbs go
  for v in b.verts:
    if v in seen: continue
    st=[v]; seen.add(v); g=[]
    while st:
      q=st.pop(); g.append(q)
      for e in q.link_edges:
        w=e.other_vert(q)
        if w not in seen: seen.add(w); st.append(w)
    F={f for q in g for f in q.link_faces}; vol=0
    for f in F:
      p=[q.co for q in f.verts]
      for i in range(1,len(p)-1): vol+=p[0].dot(p[i].cross(p[i+1]))/6
    if len(g)>400 and vol>0: keep|=set(g); print('PIECE',len(g),round(vol,4))
  bmesh.ops.delete(b,geom=[v for v in b.verts if v not in keep],context='VERTS'); b.to_mesh(o.data); b.free()
  sm=o.modifiers.new('s','SMOOTH'); sm.factor=.5; sm.iterations=2; bpy.ops.object.modifier_apply(modifier='s')
tri=sum(len(p.vertices)-2 for p in o.data.polygons)
if tri>want: d=o.modifiers.new('d','DECIMATE'); d.ratio=want/tri; bpy.ops.object.modifier_apply(modifier='d')
bpy.ops.object.shade_smooth()
A=bpy.data.armatures.new('rig'); a=bpy.data.objects.new('rig',A); S.collection.objects.link(a); bpy.context.view_layer.objects.active=a; a.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
B={}
for k,(par,h,t) in J['bones'].items():
  for sd in ((1,-1) if k.endswith('.L') else (0,)):
    m=k if sd>=0 else k[:-1]+'R'; g=lambda v:V((v[0]*(sd or 1),v[1],v[2])); b=A.edit_bones.new(m); b.head=g(h); b.tail=g(t)
    if par: b.parent=A.edit_bones[par if sd>=0 or not par.endswith('.L') else par[:-1]+'R']
    if k in J.get('soft',{}): b.use_deform=False
bpy.ops.object.mode_set(mode='OBJECT')
for q in bpy.data.objects: q.select_set(q in (o,a))
bpy.context.view_layer.objects.active=a; bpy.ops.object.parent_set(type='ARMATURE_AUTO')
for k,cen,r,pw in [(k,*(h if len(h)>2 else [*h,2])) for k,hs in J.get('hold',{}).items() for h in (hs if isinstance(hs[0][0],list) else [hs])]:   # a region that belongs to one bone (a belly, a skirt): legs may pass, not pull
  g=o.vertex_groups[k]
  for v in o.data.vertices:
    d=sum(abs((v.co[i]-cen[i])/r[i])**pw for i in range(3))**(1/pw); w=max(0,min(1,(1-d)/J.get('edge',.3))); w=w*w*(3-2*w)
    if w>0:
      own=0
      for e in v.groups:
        if e.group==g.index: own=e.weight
        else: e.weight*=1-w
      g.add([v.index],own*(1-w)+w,'REPLACE')
gi={g.name:g.index for g in o.vertex_groups}
for pre,(rad,to) in J.get('near',{}).items():   # a limb holds only the skin close to it; the rest goes back to the trunk
  for bn in [b.name for b in A.bones if b.name.startswith(pre)]:
    p0,p1=A.bones[bn].head_local,A.bones[bn].tail_local; ax=p1-p0; L2=ax.length_squared
    for v in o.data.vertices:
      for e in v.groups:
        if e.group==gi[bn] and e.weight>0:
          u=max(0,min(1,(v.co-p0).dot(ax)/L2)); d=(v.co-(p0+ax*u)).length; k=max(0,min(1,(rad-d)/(rad*.3))); lost=e.weight*(1-k); e.weight*=k
          if lost>1e-4: o.vertex_groups[to].add([v.index],lost,'ADD')
          break
bpy.context.view_layer.objects.active=o
for q in bpy.data.objects: q.select_set(q==o)
bpy.ops.object.mode_set(mode='WEIGHT_PAINT'); bpy.ops.object.vertex_group_smooth(group_select_mode='ALL',factor=.5,repeat=J.get('smooth',6)); bpy.ops.object.mode_set(mode='OBJECT')
# soft bones (belly, throat) are swollen by scale: a round falloff takes its share from whatever held the skin before
for k,(cen,r) in J.get('soft',{}).items():
  g=o.vertex_groups.new(name=k)
  for v in o.data.vertices:
    d=math.sqrt(sum(((v.co[i]-cen[i])/r[i])**2 for i in range(3)))
    if d<1:
      w=(1-d*d)**2*J.get('softmax',.9)
      for e in v.groups:
        if e.group!=g.index: e.weight*=1-w
      g.add([v.index],w,'REPLACE')
bpy.context.view_layer.objects.active=o; bpy.ops.object.vertex_group_limit_total(limit=4); bpy.ops.object.vertex_group_normalize_all(lock_active=False)
name={g.index:g.name for g in o.vertex_groups}; T={}; empty=0
for v in o.data.vertices:
  if sum(e.weight for e in v.groups)<.5: empty+=1
  for e in v.groups: T[name[e.group]]=T.get(name[e.group],0)+e.weight
print('BOX',[[round(x,2) for x in q] for q in box()]);print('WEIGHTS',{b.name:round(T.get(b.name,0)) for b in A.bones},'| loose',empty,'of',len(o.data.vertices),'| tris',tri,'->',len(o.data.polygons))
bad=[b.name for b in A.bones if b.name!='root' and T.get(b.name,0)<5]; print('BAD BONES' if bad else 'BONES OK',bad)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=D+f'rig/{n}.glb',export_format='GLB',export_yup=True,export_animations=False,export_image_format='WEBP',export_image_quality=82)
print('SIZE',os.path.getsize(D+f'rig/{n}.glb'))
# ---- test poses, front three-quarter
S.render.engine=[e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items if 'EEVEE' in e.identifier][0]
W=bpy.data.worlds.new('w'); S.world=W; W.use_nodes=True; W.node_tree.nodes['Background'].inputs[0].default_value=(.45,.5,.6,1); W.node_tree.nodes['Background'].inputs[1].default_value=.8; S.view_settings.view_transform='Standard'
for e,rot in [(3,(.8,.1,.6)),(1.2,(1.0,0,-2.2))]:
  l=bpy.data.objects.new('s',bpy.data.lights.new('s','SUN')); l.data.energy=e; l.rotation_euler=rot; S.collection.objects.link(l)
cam=bpy.data.objects.new('c',bpy.data.cameras.new('c')); S.collection.objects.link(cam); S.camera=cam; cam.data.type='ORTHO'; cam.data.ortho_scale=2.6
an=math.radians(J.get('cam',28)); cam.location=(math.sin(an)*9,-math.cos(an)*9,1.2); cam.rotation_euler=(V((0,0,0))-cam.location).to_track_quat('-Z','Y').to_euler()
S.render.resolution_x=S.render.resolution_y=480; F=[]
for i,(pn,P) in enumerate(J['poses'].items()):
  for b in a.pose.bones: b.matrix_basis.identity()
  for k,v in P.items():
    if k=='move': a.pose.bones['root'].location=a.pose.bones['root'].bone.matrix_local.to_3x3().inverted()@V(v); continue
    b=a.pose.bones[k]
    if isinstance(v,dict): b.scale=v['s']; continue
    R=b.bone.matrix_local.to_3x3(); q=mathutils.Euler([math.radians(x) for x in v]).to_matrix(); b.rotation_mode='QUATERNION'; b.rotation_quaternion=(R.inverted()@q@R).to_quaternion()
  S.render.filepath=D+f'rig/{n}-p{i}.png'; bpy.ops.render.render(write_still=True); F.append(S.render.filepath)
json.dump(F,open(D+f'rig/{n}-poses.json','w'))
