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
REST0={b.name:b.matrix_local.to_3x3().copy() for b in arm.data.bones}; DIR0={b.name:(b.tail_local-b.head_local).normalized() for b in arm.data.bones}
sel(arm); bpy.ops.object.mode_set(mode='EDIT')
for b in arm.data.edit_bones:
  if b.name in P:
    roll=b.roll; b.use_connect=False; b.head,b.tail=P[b.name]; b.roll=roll
bpy.ops.object.mode_set(mode='OBJECT')
for n in ('hem.L','hem.R','hemback'):
  if n in arm.data.bones: arm.data.bones[n].use_deform=False
# ---- retarget: the clips are authored on the old rest pose, so each key is turned into the same motion on the new one.
# Every bone keeps its turn in body axes; a raised or reaching arm points where the old arm pointed (a resting one keeps the painted A-pose).
REST1={b.name:b.matrix_local.to_3x3().copy() for b in arm.data.bones}; DIR1={b.name:(b.tail_local-b.head_local).normalized() for b in arm.data.bones}
from mathutils import Quaternion, Matrix
def fcs(act):
  if getattr(act,'layers',None):
    return [fc for l in act.layers for st in l.strips for cb in st.channelbags for fc in cb.fcurves]
  return list(act.fcurves)
def smooth01(a,b,x):
  t=max(0.0,min(1.0,(x-a)/(b-a))); return t*t*(3-2*t)
for act in bpy.data.actions:
  by={}
  for fc in fcs(act): by.setdefault((fc.data_path),{})[fc.array_index]=fc
  for pth,ch in by.items():
    if not pth.startswith('pose.bones["'): continue
    n=pth.split('"')[1]
    if n not in REST1 or n=='tail': continue
    R0,R1=REST0[n],REST1[n]
    if pth.endswith('rotation_quaternion') and len(ch)==4:
      fr=sorted({round(k.co.x,3) for fc in ch.values() for k in fc.keyframe_points}); out=[]; prev=None
      for f in fr:
        q=Quaternion([ch[i].evaluate(f) for i in range(4)]).normalized()
        A=R0@q.to_matrix()@R0.inverted()
        if n.startswith('arm.'):
          w=smooth01(math.radians(20),math.radians(70),(A@DIR0[n]).angle(DIR0[n]))
          Q=DIR1[n].rotation_difference(DIR0[n]); A=A@Quaternion().slerp(Q,w).to_matrix()
        q1=(R1.inverted()@A@R1).to_quaternion()
        if prev and prev.dot(q1)<0: q1.negate()
        prev=q1; out.append(q1)
      for i in range(4):
        fc=ch[i]; fc.keyframe_points.clear(); fc.keyframe_points.add(len(fr))
        for kp,f,q in zip(fc.keyframe_points,fr,out): kp.co=(f,q[i]); kp.interpolation='LINEAR'
        fc.update()
    elif pth.endswith('location') and len(ch)==3:
      fr=sorted({round(k.co.x,3) for fc in ch.values() for k in fc.keyframe_points})
      out=[R1.inverted()@(R0@Vector([ch[i].evaluate(f) for i in range(3)])) for f in fr]
      for i in range(3):
        fc=ch[i]; fc.keyframe_points.clear(); fc.keyframe_points.add(len(fr))
        for kp,f,v in zip(fc.keyframe_points,fr,out): kp.co=(f,v[i]); kp.interpolation='LINEAR'
        fc.update()
# ---- skin (before the bake: the tail weights mark the tail for its fur paint) ----
bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); arm.select_set(True); bpy.context.view_layer.objects.active=arm
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
def ss(a,b,x):
  t=max(0.0,min(1.0,(x-a)/(b-a))); return t*t*(3-2*t)
# ---- the tail: image-to-3D gives a flat paddle there, so it goes, and a bushy chinchilla tail grows in its place ----
# (the paddle is whatever the first automatic skin gives mostly to the tail bone; the new tail is a core along a
# curling spine with fur clumps swept back along it, all voxel-remeshed into the body so it joins without a seam)
SPINE=[]
def TR(t): return max(0.03,0.052+0.056*ss(0,0.45,t)-0.022*ss(0.4,1.0,t))
if FUR.get('tail',True):
  import random
  ti=ob.vertex_groups['tail'].index
  for v in ob.data.vertices: v.select=False
  # the body's back, read on the side the paddle doesn't reach
  sg_=-1 if tc.x>0 else 1
  yback=max(v.co.y for v in ob.data.vertices if 0.10<sg_*v.co.x<0.16 and 0.18*H<v.co.z<0.30*H)
  # ...and at each height, since the back curves in towards the shoulders
  _yb={}
  for v in ob.data.vertices:
    if 0.06<sg_*v.co.x<0.16: k_=int(v.co.z/(0.02*H)); _yb[k_]=max(_yb.get(k_,-1),v.co.y)
  def YB(z):
    k_=int(z/(0.02*H)); return min(_yb.get(k_+j,yback) for j in (-1,0,1))
  # fold the paddle into the body (no cut, so the surface stays closed): each vertex the tail bone owns slides,
  # by that share, to a point inside the hips
  moved_=0
  for v in ob.data.vertices:
    tot=sum(g.weight for g in v.groups) or 1; sh=sum(g.weight for g in v.groups if g.group==ti)/tot
    f=ss(0.2,0.5,sh)
    if f<=0: continue
    c=v.co; zt=min(max(c.z,0.12*H),0.45*H); tgt=Vector((c.x*0.4,min(c.y,YB(zt)-0.05),zt))
    v.co=c+(tgt-c)*f; moved_+=1; v.select=True
  # the fold's rim crumples where the paddle met the back: smooth it (and a ring round it) out
  for e in ob.data.edges: e.select=all(ob.data.vertices[i].select for i in e.vertices)
  for f_ in ob.data.polygons: f_.select=all(ob.data.vertices[i].select for i in f_.vertices)
  sel(ob); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_more(); bpy.ops.mesh.select_more()
  bpy.ops.mesh.vertices_smooth(factor=1.0,repeat=40); bpy.ops.object.mode_set(mode='OBJECT')
  L_=FUR.get('tail_len',0.3); n=48; p=Vector((0,yback-0.035,0.2*H))
  for i in range(n+1):
    t=i/n; th=0.55+1.15*t**1.5; T=Vector((0,math.cos(th),math.sin(th)))   # back, then up, the tip just past upright
    SPINE.append((t,p.copy(),T)); p=p+T*(L_/n)
  bm=bmesh.new(); rnd=random.Random(3); X=Vector((1,0,0))
  for t,c,T in SPINE[::2]:
    bmesh.ops.create_icosphere(bm,subdivisions=3,radius=TR(t),matrix=mathutils.Matrix.Translation(c))
  def cone(base,d,ln,rb):
    M=mathutils.Matrix.Translation(base+d*ln/2)@d.to_track_quat('Z','Y').to_matrix().to_4x4()
    bmesh.ops.create_cone(bm,cap_ends=True,segments=8,radius1=rb,radius2=0.005,depth=ln,matrix=M)
  def at(t):
    i=min(n,int(round(t*n))); return SPINE[i]
  # soft, rounded clumps lying along the tail: a plump, scalloped plume (as the paintings draw it), not a brush of spikes
  for j in range(23):
    t=0.04+0.7*j/22; _,c,T=at(t); Nv=X.cross(T)
    for k in range(7):
      ph=k*math.tau/7+j*1.1+rnd.uniform(-0.3,0.3); o=math.cos(ph)*Nv+math.sin(ph)*X
      fd=1-ss(0.15,0.65,t); d=(T*0.9+o*0.28*fd).normalized(); ln=TR(t)*0.6*rnd.uniform(0.8,1.2)
      M=mathutils.Matrix.Translation(c+o*TR(t)*(0.25+0.27*fd)+d*ln/2)@d.to_track_quat('Z','Y').to_matrix().to_4x4()
      bmesh.ops.create_cone(bm,cap_ends=True,segments=10,radius1=TR(t)*0.55,radius2=TR(t)*0.25,depth=ln,matrix=M)
  # a round end
  bmesh.ops.create_icosphere(bm,subdivisions=2,radius=TR(1.0)*1.02,matrix=mathutils.Matrix.Translation(SPINE[-1][1]))
  tme=bpy.data.meshes.new('tailfur'); bm.to_mesh(tme); bm.free()
  to=bpy.data.objects.new('tailfur',tme); sc.collection.objects.link(to)
  # the tail is remeshed on its own (clumps and core fuse into one fur surface), then joined; its root sinks into the hips
  to.data.remesh_voxel_size=0.005; sel(to); bpy.ops.object.voxel_remesh()
  sm=to.modifiers.new('s','SMOOTH'); sm.factor=1.0; sm.iterations=24; bpy.ops.object.modifier_apply(modifier='s')
  d=to.modifiers.new('d','DECIMATE'); d.ratio=min(1,8000/len(to.data.polygons)); bpy.ops.object.modifier_apply(modifier='d')
  sm=to.modifiers.new('s2','SMOOTH'); sm.factor=0.5; sm.iterations=4; bpy.ops.object.modifier_apply(modifier='s2')
  # tag the tail's own vertices; the tag rides through the join and the crumb cleanup (indices do not)
  ta_=to.data.attributes.new('istail','FLOAT','POINT')
  for i_ in range(len(to.data.vertices)): ta_.data[i_].value=1.0
  bpy.ops.object.select_all(action='DESELECT'); to.select_set(True); ob.select_set(True); bpy.context.view_layer.objects.active=ob; bpy.ops.object.join()
  sel(ob); bpy.ops.object.shade_smooth()
  # crumbs: loose bits under 300 vertices (stray fragments from the shape) go
  bm=bmesh.new(); bm.from_mesh(ob.data); bm.verts.ensure_lookup_table(); seen=set(); crumbs=[]
  for v0 in bm.verts:
    if v0.index in seen: continue
    st=[v0]; part=[]; seen.add(v0.index)
    while st:
      v=st.pop(); part.append(v)
      for e in v.link_edges:
        w_=e.other_vert(v)
        if w_.index not in seen: seen.add(w_.index); st.append(w_)
    if len(part)<300: crumbs+=part
  bmesh.ops.delete(bm,geom=crumbs,context='VERTS'); bm.to_mesh(ob.data); bm.free(); print('CRUMBS',len(crumbs))
  dead=[None]*moved_
  vs=[v.co.copy() for v in ob.data.vertices]
  mn=Vector([min(v[i] for v in vs) for i in range(3)]); mx=Vector([max(v[i] for v in vs) for i in range(3)])
  print('TAIL dead',len(dead),'yback',round(yback,3),'bounds',mn,mx)
  sel(arm); bpy.ops.object.mode_set(mode='EDIT')
  b=arm.data.edit_bones['tail']; roll=b.roll; b.head=at(0.08)[1]; b.tail=at(0.5)[1]; b.roll=roll
  bpy.ops.object.mode_set(mode='OBJECT')
  # the body keeps its first skin (skinning again with the tail's overlapping shells in place makes the heat solver give up)
G={g.name:g.index for g in ob.vertex_groups}
print('GROUPS',list(G))
def tailpos(co,i):
  if not SPINE or 'istail' not in ob.data.attributes or ob.data.attributes['istail'].data[i].value<0.5: return None
  t,c,T=min(SPINE,key=lambda s_:(co-s_[1]).length_squared); dd=(co-c).length
  o=co-c; ph=math.atan2(o.dot(Vector((1,0,0))),o.dot(Vector((1,0,0)).cross(T)))
  return (t,dd,ph)
ts=ob.data.attributes.new('tailshade','FLOAT','POINT')
tuv=ob.data.attributes.new('tailuv','FLOAT2','POINT')
pmr=ob.data.attributes.new('pmirror','FLOAT','POINT')
pzn=ob.data.attributes.new('pzone','FLOAT','POINT')
psd=ob.data.attributes.new('pside','FLOAT','POINT')   # where the side paintings don't count: the rump, and the head behind the ears (they bleed the ear's pink and rim there)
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
  tp=tailpos(v.co,v.index); ts.data[v.index].value=1.0
  # only the tail itself follows the tail bone: the hips around its root stay with the body
  if SPINE and not tp and 'tail' in w: w['body']=w.get('body',0.0)+w['tail']; w['tail']=0.0
  # the back painting has its own tail curled over the -x half of the back: there the back is painted from the clean +x half
  # (the side paintings show their tails over the rump too, so in that zone the back painting alone paints it)
  c_=v.co; pz=ss(0.08*H,0.14*H,c_.z)*(1-ss(0.58*H,0.66*H,c_.z))*ss(-0.02,0.04,c_.y) if SPINE else 0.0
  psd.data[v.index].value=max(pz,ss(0.0,0.06,c_.y)*ss(0.56*H,0.62*H,c_.z)) if SPINE else 0.0
  pzn.data[v.index].value=pz; pmr.data[v.index].value=ss(0.02,-0.03,c_.x)*pz
  if tp:
    wt=ss(0.0,0.18,tp[0]); w={'tail':wt,'body':1-wt}
    # the clumps' tips catch the light, the roots between them sit in shade
    ts.data[v.index].value=0.9+0.3*ss(0.2,1.0,tp[0])*ss(TR(tp[0])*0.6,TR(tp[0])*1.3,min(tp[1],TR(tp[0])))   # paler at the fluffy rim, as painted
    # fur runs along the tail: across it by angle round the spine (mirrored, so no seam), along it by length
    tuv.data[v.index].vector=(abs(tp[2])/math.pi*1.3,tp[0]*2.6)
  tot=sum(w.values()) or 1
  for n,x in w.items():
    vg=ob.vertex_groups[n]
    if x/tot<0.002: vg.remove([v.index])
    else: vg.add([v.index],x/tot,'REPLACE')
  tm.data[v.index].value=1.0 if tp else (0.0 if SPINE else ss(0.35,0.7,w.get('tail',0.0)/tot))
# ---- texture: bake a multi-view projection into an atlas ----
sel(ob); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(66),island_margin=0.008); bpy.ops.object.mode_set(mode='OBJECT')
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
  if name=='back':
    pma=N.new('ShaderNodeAttribute'); pma.attribute_name='pmirror'
    hcomp=m('MULTIPLY',hcomp,m('SUBTRACT',1.0,m('MULTIPLY',pma.outputs['Fac'],2.0)))
  ci=0 if comp=='X' else 1
  hb=[v[ci] for v in vs if 0.60*H<v.z<0.68*H]; lo,hi=min(hb),max(hb)
  t=m('DIVIDE',m('SUBTRACT',hcomp,lo),hi-lo)
  if sg<0: t=m('SUBTRACT',1.0,t)
  u=m('MULTIPLY_ADD',t,bb[5]-bb[4],bb[4])
  tz=m('DIVIDE',m('SUBTRACT',sep.outputs['Z'],mn.z),mx.z-mn.z)
  v=m('MULTIPLY_ADD',tz,bb[3]-bb[1],1-bb[3])
  cmb=N.new('ShaderNodeCombineXYZ'); L.new(u,cmb.inputs[0]); L.new(v,cmb.inputs[1])
  import os
  if name=='back' and SPINE and os.path.exists(img[:-4]+'-clean.png'): img=img[:-4]+'-clean.png'   # cleanback.py: the painted tail taken out
  tex=N.new('ShaderNodeTexImage'); tex.image=bpy.data.images.load(img); tex.extension='EXTEND'; L.new(cmb.outputs[0],tex.inputs[0])
  dp=vm('DOT_PRODUCT',geo.outputs['Normal'],dirv).outputs['Value']
  # above the brow (the ears): side paintings hide the far ear and foreshorten the near one,
  # so there the front and back paintings own every surface that faces their way at all
  hi_=m('DIVIDE',m('SUBTRACT',sep.outputs['Z'],mn.z+0.70*(mx.z-mn.z)),0.06*(mx.z-mn.z)); hi_.node.use_clamp=True
  pzo=N.new('ShaderNodeAttribute'); pzo.attribute_name='pzone'; pz_=pzo.outputs['Fac']
  pso=N.new('ShaderNodeAttribute'); pso.attribute_name='pside'
  if comp=='Y':
    w=m('MULTIPLY',m('MULTIPLY',m('MULTIPLY',m('POWER',m('MAXIMUM',dp,0.0),10.0),gain),m('SUBTRACT',1.0,hi_)),m('SUBTRACT',1.0,pso.outputs['Fac']))
  elif name=='back':
    # (the tops of the ears and the crown face neither painting: they lean to the back one, whose rim cleanback.py filled with fur)
    db=m('DIVIDE',m('ADD',dp,m('MULTIPLY',hi_,0.5)),m('ADD',1.0,m('MULTIPLY',hi_,0.5)))
    w=m('MULTIPLY',m('POWER',m('MAXIMUM',db,0.0),m('SUBTRACT',m('SUBTRACT',10.0,m('MULTIPLY',hi_,9.0)),m('MULTIPLY',pz_,8.0))),gain)
  else:
    w=m('MULTIPLY',m('POWER',m('MAXIMUM',dp,0.0),m('SUBTRACT',10.0,m('MULTIPLY',hi_,7.0))),gain)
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
sha=N.new('ShaderNodeAttribute'); sha.attribute_name='tailshade'
frs=N.new('ShaderNodeVectorMath'); frs.operation='SCALE'; L.new(sha.outputs['Fac'],frs.inputs['Scale'])
import os
FURIMG=V['back'][0][:-4]+'-fur.png'
if SPINE and os.path.exists(FURIMG):
  # the tail wears the fur painted on the back of the head (cleanback.py crops it), strands along the tail
  tua=N.new('ShaderNodeAttribute'); tua.attribute_name='tailuv'; tua.attribute_type='GEOMETRY'
  ftx=N.new('ShaderNodeTexImage'); ftx.image=bpy.data.images.load(FURIMG); ftx.extension='MIRROR'
  L.new(tua.outputs['Vector'],ftx.inputs['Vector']); L.new(ftx.outputs['Color'],frs.inputs[0])
else:
  L.new(fr.outputs['Result'],frs.inputs[0])
mx_=N.new('ShaderNodeMix'); mx_.data_type='RGBA'; L.new(attr.outputs['Fac'],mx_.inputs['Factor']); L.new(div.outputs[0],mx_.inputs['A']); L.new(frs.outputs[0],mx_.inputs['B'])
L.new(mx_.outputs['Result'],em.inputs['Color'])
bk=N.new('ShaderNodeTexImage'); bk.image=atlas; N.active=bk
ob.data.materials.clear(); ob.data.materials.append(mat)
sc.render.engine='CYCLES'; sc.cycles.samples=4; sc.cycles.device='CPU'
arm.data.pose_position='REST'; sel(ob); bpy.ops.object.bake(type='EMIT',margin=16); arm.data.pose_position='POSE'
print('BAKED')
atlas.filepath_raw=OUT[:-4]+'-tex.png'; atlas.file_format='PNG'; atlas.save()
# final material: the baked atlas
for n in list(N): N.remove(n)
out=N.new('ShaderNodeOutputMaterial'); bs=N.new('ShaderNodeBsdfPrincipled'); L.new(bs.outputs[0],out.inputs[0])
tx=N.new('ShaderNodeTexImage'); tx.image=atlas; L.new(tx.outputs['Color'],bs.inputs['Base Color']); bs.inputs['Roughness'].default_value=0.85
mat.name='painted'
# a model whose limbs carry no weight looks fine standing still and never moves: stop rather than ship it
_sum={}; _none=0
for v in ob.data.vertices:
  if sum(g.weight for g in v.groups)<0.5: _none+=1
  for g in v.groups: k=ob.vertex_groups[g.group].name; _sum[k]=_sum.get(k,0)+g.weight
print('WEIGHTS',{k:round(x) for k,x in _sum.items()},'loose',_none)
bad=[n for n in ('body','head','arm.L','arm.R','leg.L','leg.R','ear.L','ear.R','tail') if _sum.get(n,0)<100]
if bad or _none: print('RIGFAIL empty bones',bad,'unweighted verts',_none); sys.stdout.flush(); import os; os._exit(3)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_skins=True, export_animations=True,
  export_animation_mode='NLA_TRACKS', export_force_sampling=True, export_yup=True, export_image_format='WEBP')
print('DONE')
