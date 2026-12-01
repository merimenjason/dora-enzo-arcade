# blender -b -P posecheck.py -- old.glb new.glb : arm direction per clip, plus every other bone's turn in body axes
import bpy,sys,math
A=sys.argv[sys.argv.index('--')+1:]
def load(f):
  bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f)
  sc=bpy.context.scene; a=[o for o in sc.objects if o.type=='ARMATURE'][0]
  if not a.animation_data: a.animation_data_create()
  for t in list(a.animation_data.nla_tracks): a.animation_data.nla_tracks.remove(t)
  rest={b.name:((b.tail_local-b.head_local).normalized(),b.matrix_local.to_3x3().copy()) for b in a.data.bones}; R={}
  for act in bpy.data.actions:
    a.animation_data.action=act
    if hasattr(a.animation_data,'action_slot') and act.slots: a.animation_data.action_slot=act.slots[0]
    s,e=act.frame_range; L=[]
    for i in range(17):
      f=s+(e-s)*i/16; sc.frame_set(int(f),subframe=f-int(f))
      L.append({p.name:((p.tail-p.head).normalized().copy(),p.matrix.to_3x3().normalized()@rest[p.name][1].inverted()) for p in a.pose.bones})
    R[act.name]=L
  return rest,R
ro,o=load(A[0]); rn,n=load(A[1]); bad=0
print('CLIPS',sorted(o)==sorted(n),sorted(set(o)^set(n)))
for c in sorted(o):
  if c not in n: continue
  w={}
  for x,y in zip(o[c],n[c]):
    for b in x:
      if b not in y or b.startswith('tail') or b=='neutral_bone': continue
      if b.startswith('arm.'):
        # only raised/reaching arms must match
        rel=math.degrees(x[b][0].angle(x['body'][1]@ro[b][0]))
        if rel<70: continue
        d=math.degrees(x[b][0].angle(y[b][0]))
      else:
        q=(x[b][1].inverted()@y[b][1]).to_quaternion(); d=math.degrees(2*math.acos(min(1,abs(q.w))))
      w[b]=max(w.get(b,0),d)
  m={k:round(v,1) for k,v in w.items() if v>10}
  if m: bad+=1; print('OFF',c,m)
print('POSE',A[1].split('/')[-1],'clips',len(o),'off',bad)
