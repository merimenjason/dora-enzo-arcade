# blender -b -P rig.py -- shape.glb old.glb views.json out.glb
import bpy, sys, json, math, bmesh, mathutils
from mathutils import Vector
A=sys.argv[sys.argv.index('--')+1:]; SHAPE,OLD,VIEWS,OUT=A
V=json.load(open(VIEWS)); FUR=V.pop('_fur',{})
if 'rgb' in FUR: FUR['rgb']=[((c+0.055)/1.055)**2.4 for c in FUR['rgb']]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
def sel(o):
  bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o
# ---- the old rig (bones + clips) ----
bpy.ops.import_scene.gltf(filepath=OLD)
arm=[o for o in sc.objects if o.type=='ARMATURE'][0]
for o in list(sc.objects):
  if o.type=='MESH': bpy.data.objects.remove(o)
# ---- the new mesh ----
before=set(sc.objects); bpy.ops.import_scene.gltf(filepath=SHAPE)
ob=[o for o in sc.objects if o not in before and o.type=='MESH'][0]
ob.parent=None; sel(ob); bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
vs=[v.co.copy() for v in ob.data.vertices]
mnz=min(v.z for v in vs); mxz=max(v.z for v in vs); H0=mxz-mnz; s=0.99/H0
band=[v for v in vs if mnz+0.58*H0<v.z<mnz+0.66*H0]
cx=(min(v.x for v in band)+max(v.x for v in band))/2; cy=(min(v.y for v in band)+max(v.y for v in band))/2
for v in ob.data.vertices: v.co=Vector(((v.co.x-cx)*s,(v.co.y-cy)*s,(v.co.z-mnz)*s))
ob.data.update()
# optional: copy one half onto the other when the shape came back lopsided (views.json _fur.mirror = 'NEGATIVE_X' etc.)
if FUR.get('mirror'):
  zc=FUR.get('mirror_above',0.0)*0.99
  for v in ob.data.vertices: v.select=v.co.z>zc
  for e in ob.data.edges: e.select=all(ob.data.vertices[i].select for i in e.vertices)
  for f in ob.data.polygons: f.select=all(ob.data.vertices[i].select for i in f.vertices)
  sel(ob); bpy.ops.object.mode_set(mode='EDIT')
  bpy.ops.mesh.symmetrize(direction=FUR['mirror'],threshold=0.002); bpy.ops.object.mode_set(mode='OBJECT')
# clean manifold surface: voxel remesh then decimate
ob.data.remesh_voxel_size=0.0045; sel(ob); bpy.ops.object.voxel_remesh()
d=ob.modifiers.new('d','DECIMATE'); d.ratio=min(1,30000/len(ob.data.polygons)); bpy.ops.object.modifier_apply(modifier='d')
bpy.ops.object.shade_smooth()
ob.name='dora'; ob.data.name='dora'
H=0.99
vs=[v.co.copy() for v in ob.data.vertices]
mn=Vector([min(v[i] for v in vs) for i in range(3)]); mx=Vector([max(v[i] for v in vs) for i in range(3)])
print('NEWBOUNDS',mn,mx,len(ob.data.polygons))
def zc(z0,z1,xf=lambda v:True):
  b=[v for v in vs if z0*H<v.z<z1*H and xf(v)]
  return Vector(((min(v.x for v in b)+max(v.x for v in b))/2,(min(v.y for v in b)+max(v.y for v in b))/2,(z0+z1)/2*H)), b
bodyc,_=zc(0.25,0.35,lambda v:abs(v.x)<0.12)
yb=0.0
# extreme points for paws (arms out at ~0.3-0.4 H), ears, feet, tail
def ext(f,key): b=[v for v in vs if f(v)]; return max(b,key=key)
pawL=ext(lambda v:0.28*H<v.z<0.42*H and v.x>0 and -0.12<v.y<0.05,lambda v:v.x); pawR=ext(lambda v:0.28*H<v.z<0.42*H and v.x<0 and -0.12<v.y<0.05,lambda v:-v.x)
earL=ext(lambda v:v.x>0,lambda v:v.z); earR=ext(lambda v:v.x<0,lambda v:v.z)
tailp=[v for v in vs if v.y>yb+0.14 and v.z<0.6*H]
tc=sum(tailp,Vector())/max(1,len(tailp)) if tailp else Vector((0,0.2,0.3))
print('LAND paw',pawL,pawR,'ear',earL,earR,'tail',tc,len(tailp))
P={
 'root':(Vector((0,yb,0)),Vector((0,yb,0.18*H))),
 'body':(Vector((0,yb,0.18*H)),Vector((0,yb,0.42*H))),
 'head':(Vector((0,yb,0.45*H)),Vector((0,yb,0.80*H))),
 'arm.L':(Vector((0.13*H,yb-0.02,0.40*H)),Vector((pawL.x-0.02,pawL.y,pawL.z))),
 'arm.R':(Vector((-0.13*H,yb-0.02,0.40*H)),Vector((pawR.x+0.02,pawR.y,pawR.z))),
 'ear.L':(Vector((0.11*H,yb,0.74*H)),Vector((earL.x*0.8,earL.y,earL.z-0.03))),
 'ear.R':(Vector((-0.11*H,yb,0.74*H)),Vector((earR.x*0.8,earR.y,earR.z-0.03))),
 'leg.L':(Vector((0.08*H,yb,0.17*H)),Vector((0.085*H,yb-0.02,0.0))),
 'leg.R':(Vector((-0.08*H,yb,0.17*H)),Vector((-0.085*H,yb-0.02,0.0))),
 'tail':(Vector((tc.x*0.3,yb+0.08,0.2*H)),Vector((tc.x*1.6,tc.y+0.06,tc.z+0.12))),
 'hem.L':(Vector((0.14*H,yb,0.24*H)),Vector((0.17*H,yb,0.2*H))),
 'hem.R':(Vector((-0.14*H,yb,0.24*H)),Vector((-0.17*H,yb,0.2*H))),
 'hemback':(Vector((0,yb+0.12,0.24*H)),Vector((0,yb+0.16,0.2*H))),
}
sel(arm); bpy.ops.object.mode_set(mode='EDIT')
for b in arm.data.edit_bones:
  if b.name in P:
    roll=b.roll; b.use_connect=False; b.head,b.tail=P[b.name]; b.roll=roll
bpy.ops.object.mode_set(mode='OBJECT')
for n in ('hem.L','hem.R','hemback'):
  if n in arm.data.bones: arm.data.bones[n].use_deform=False
# ---- skin (before the bake: the tail weights mark the tail for its fur paint) ----
bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); arm.select_set(True); bpy.context.view_layer.objects.active=arm
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
G={g.name:g.index for g in ob.vertex_groups}
print('GROUPS',list(G))
def ss(a,b,x):
  t=max(0.0,min(1.0,(x-a)/(b-a))); return t*t*(3-2*t)
SH=FUR.get('shoulder',0.15)*H
tm=ob.data.attributes.new('tailmask','FLOAT','POINT')
# head ball: the ears move only what sticks out of it, so a flopping ear never drags the scalp
_hb=[v.co.x for v in ob.data.vertices if 0.60*H<v.co.z<0.68*H]; HR=(max(_hb)-min(_hb))/2; HC=Vector((0,yb,0.64*H))
for v in ob.data.vertices:
  w={ob.vertex_groups[g.group].name:g.weight for g in v.groups}
  moved=0.0
  for side,sg in (('L',1),('R',-1)):
    n='arm.'+side
    if n in w:
      f=ss(SH,SH+0.06*H,sg*v.co.x) if v.co.y<0.12 else 0.0
      moved+=w[n]*(1-f); w[n]*=f
  # the head never moves the jacket below the chin; the ears only their own ear
  if 'head' in w and v.co.z<0.44*H: moved+=w['head']; w['head']=0.0
  hd=(v.co-HC).length; fe=ss(HR*0.92,HR*1.08,hd)
  for n in ('ear.L','ear.R'):
    if n in w: w['head']=w.get('head',0.0)+w[n]*(1-fe); w[n]*=fe
  w['body']=w.get('body',0.0)+moved
  tot=sum(w.values()) or 1
  for n,x in w.items():
    vg=ob.vertex_groups[n]
    if x/tot<0.002: vg.remove([v.index])
    else: vg.add([v.index],x/tot,'REPLACE')
  tm.data[v.index].value=ss(0.35,0.7,w.get('tail',0.0)/tot)
# ---- texture: bake a multi-view projection into an atlas ----
sel(ob); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(66),island_margin=0.004); bpy.ops.object.mode_set(mode='OBJECT')
atlas=bpy.data.images.new('dora_tex',2048,2048)
mat=bpy.data.materials.new('dora'); mat.use_nodes=True; nt=mat.node_tree; N=nt.nodes; L=nt.links
for n in list(N): N.remove(n)
out=N.new('ShaderNodeOutputMaterial'); em=N.new('ShaderNodeEmission'); L.new(em.outputs[0],out.inputs[0])
tc_=N.new('ShaderNodeTexCoord'); sep=N.new('ShaderNodeSeparateXYZ'); L.new(tc_.outputs['Object'],sep.inputs[0])
geo=N.new('ShaderNodeNewGeometry')
def m(op,a,b=None,c=None):
  n=N.new('ShaderNodeMath'); n.operation=op
  for i,x in enumerate((a,b,c)):
    if x is None: continue
    if isinstance(x,(int,float)): n.inputs[i].default_value=x
    else: L.new(x,n.inputs[i])
  return n.outputs[0]
def vm(op,a,b):
  n=N.new('ShaderNodeVectorMath'); n.operation=op
  for i,x in enumerate((a,b)):
    if isinstance(x,(tuple,list)): n.inputs[i].default_value=x
    else: L.new(x,n.inputs[i])
  return n
# each view: horizontal axis (component, sign), its world range; vertical is z; look direction (towards camera)
axes={'front':('X',1,(0,-1,0)),'back':('X',-1,(0,1,0)),'left':('Y',1,(1,0,0)),'right':('Y',-1,(-1,0,0))}
rng={'X':(mn.x,mx.x),'Y':(mn.y,mx.y)}
acc=None; wsum=None
for name,(img,bb,gain) in V.items():
  comp,sg,dirv=axes[name]; lo,hi=rng[comp]
  hcomp=sep.outputs[comp]
  ci=0 if comp=='X' else 1
  hb=[v[ci] for v in vs if 0.60*H<v.z<0.68*H]; lo,hi=min(hb),max(hb)
  t=m('DIVIDE',m('SUBTRACT',hcomp,lo),hi-lo)
  if sg<0: t=m('SUBTRACT',1.0,t)
  u=m('MULTIPLY_ADD',t,bb[5]-bb[4],bb[4])
  tz=m('DIVIDE',m('SUBTRACT',sep.outputs['Z'],mn.z),mx.z-mn.z)
  v=m('MULTIPLY_ADD',tz,bb[3]-bb[1],1-bb[3])
  cmb=N.new('ShaderNodeCombineXYZ'); L.new(u,cmb.inputs[0]); L.new(v,cmb.inputs[1])
  tex=N.new('ShaderNodeTexImage'); tex.image=bpy.data.images.load(img); tex.extension='EXTEND'; L.new(cmb.outputs[0],tex.inputs[0])
  dp=vm('DOT_PRODUCT',geo.outputs['Normal'],dirv).outputs['Value']
  # above the brow (the ears): side paintings hide the far ear and foreshorten the near one,
  # so there the front and back paintings own every surface that faces their way at all
  hi_=m('DIVIDE',m('SUBTRACT',sep.outputs['Z'],mn.z+0.70*(mx.z-mn.z)),0.06*(mx.z-mn.z)); hi_.node.use_clamp=True
  if comp=='Y':
    w=m('MULTIPLY',m('MULTIPLY',m('POWER',m('MAXIMUM',dp,0.0),10.0),gain),m('SUBTRACT',1.0,hi_))
  else:
    w=m('MULTIPLY',m('POWER',m('MAXIMUM',dp,0.0),m('SUBTRACT',10.0,m('MULTIPLY',hi_,9.0))),gain)
  w=m('ADD',w,0.0001)
  c=vm('SCALE',tex.outputs['Color'],(0,0,0)); L.new(w,c.inputs['Scale'])
  acc=c.outputs[0] if acc is None else vm('ADD',acc,c.outputs[0]).outputs[0]
  wsum=w if wsum is None else m('ADD',wsum,w)
div=vm('DIVIDE',acc,(1,1,1)); cw=N.new('ShaderNodeCombineXYZ')
for i in range(3): L.new(wsum,cw.inputs[i])
L.new(cw.outputs[0],div.inputs[1])
attr=N.new('ShaderNodeAttribute'); attr.attribute_name='tailmask'
nz=N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=60; nz.inputs['Detail'].default_value=6
L.new(tc_.outputs['Object'],nz.inputs['Vector'])
fr=N.new('ShaderNodeMix'); fr.data_type='RGBA'; fr.inputs['A'].default_value=[c*0.86 for c in FUR.get('rgb',(0.93,0.86,0.76))]+[1]; fr.inputs['B'].default_value=[min(1,c*1.06) for c in FUR.get('rgb',(0.93,0.86,0.76))]+[1]
L.new(nz.outputs['Fac'],fr.inputs['Factor'])
mx_=N.new('ShaderNodeMix'); mx_.data_type='RGBA'; L.new(attr.outputs['Fac'],mx_.inputs['Factor']); L.new(div.outputs[0],mx_.inputs['A']); L.new(fr.outputs['Result'],mx_.inputs['B'])
L.new(mx_.outputs['Result'],em.inputs['Color'])
bk=N.new('ShaderNodeTexImage'); bk.image=atlas; N.active=bk
ob.data.materials.clear(); ob.data.materials.append(mat)
sc.render.engine='CYCLES'; sc.cycles.samples=4; sc.cycles.device='CPU'
arm.data.pose_position='REST'; sel(ob); bpy.ops.object.bake(type='EMIT',margin=8); arm.data.pose_position='POSE'
print('BAKED')
atlas.filepath_raw=OUT[:-4]+'-tex.png'; atlas.file_format='PNG'; atlas.save()
# final material: the baked atlas
for n in list(N): N.remove(n)
out=N.new('ShaderNodeOutputMaterial'); bs=N.new('ShaderNodeBsdfPrincipled'); L.new(bs.outputs[0],out.inputs[0])
tx=N.new('ShaderNodeTexImage'); tx.image=atlas; L.new(tx.outputs['Color'],bs.inputs['Base Color']); bs.inputs['Roughness'].default_value=0.85
mat.name='painted'
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_skins=True, export_animations=True,
  export_animation_mode='NLA_TRACKS', export_force_sampling=True, export_yup=True, export_image_format='WEBP')
print('DONE')
