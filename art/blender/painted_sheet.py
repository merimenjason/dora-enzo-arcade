# Renders every clip of a rigged .glb at several frames, so a person can look at each pose (a model can pass every test
# and still have frozen limbs). Writes <outdir>/<clip>-<view>-<k>.png; tile them with any image tool.
#   blender -b -P art/blender/painted_sheet.py -- model.glb outdir [frames=4] [views=back,front] [size=1.7] [middle=0.5]
# size is the height of the view in metres and middle the height it centres on (the defaults fit a chinchilla).
# 'back' is the three-quarter view from behind and above that a chase camera sees; 'front' is three-quarter front.
import bpy, sys, math, os
from mathutils import Vector
A = sys.argv[sys.argv.index('--') + 1:]
src, out = A[0], A[1]; N = int(A[2]) if len(A) > 2 else 4; VIEWS = (A[3] if len(A) > 3 else 'back,front').split(',')
SIZE = float(A[4]) if len(A) > 4 else 1.7; MID = float(A[5]) if len(A) > 5 else 0.5
os.makedirs(out, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src); sc = bpy.context.scene
a = [o for o in sc.objects if o.type == 'ARMATURE'][0]
if not a.animation_data: a.animation_data_create()
for t in list(a.animation_data.nla_tracks): a.animation_data.nla_tracks.remove(t)
sc.render.engine = 'BLENDER_EEVEE'; sc.view_settings.view_transform = 'Standard'; sc.render.resolution_x = 240; sc.render.resolution_y = 280
w = bpy.data.worlds.new('w'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.55, .6, .68, 1); sc.world = w
L = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); L.data.energy = 3; L.rotation_euler = (.7, .1, -.5); sc.collection.objects.link(L)
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'; cam.data.ortho_scale = SIZE
c = Vector((0, 0, MID))
def aim(view):
    an = math.radians(150 if view == 'back' else 30); up = 1.6 if view == 'back' else .6
    cam.location = c + Vector((5 * math.sin(an), -5 * math.cos(an), up)) * max(1, SIZE / 1.7); cam.data.clip_end = 1000; cam.rotation_euler = (c - cam.location).to_track_quat('-Z', 'Y').to_euler()
for act in sorted(bpy.data.actions, key=lambda x: x.name):
    a.animation_data.action = act
    if hasattr(a.animation_data, 'action_slot') and act.slots: a.animation_data.action_slot = act.slots[0]
    s, e = act.frame_range
    for view in VIEWS:
        aim(view)
        for k in range(N):
            f = s + (e - s) * k / max(1, N - 1) * 0.999
            sc.frame_set(int(f), subframe=f - int(f)); sc.render.filepath = f'{out}/{act.name}-{view}-{k}.png'; bpy.ops.render.render(write_still=True)
print('SHEET', out)
