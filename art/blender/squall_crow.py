# Squall's house crow (Corvus splendens): a chunky storybook crow, rigged, with one clip per thing it does in the game.
# Run: blender -b -P art/blender/squall_crow.py -- --out public/art/squall/crow.glb [--preview sheet.png]
#
# Built like chinchilla.py: every part is a smooth mesh weighted fully to one bone, all joined into one skinned mesh.
# Glossy blue-black body, wings, tail, face and throat; a paler smoky grey hood (nape, neck, upper breast) that is the
# read from across the estate; a heavy black beak. 0.45 m from beak tip to tail tip, origin between the feet on the
# ground (or on the top of the pole it perches on), beak towards -Y (+Z in three.js after the Y-up export).
#
# Bones: root, body, neck, head, wing.L/R, wingtip.L/R, tail, leg.L/R, peg. The rest pose has the wings spread flat
# out to the sides; every clip poses them. Wing bones turn in YXZ order (twist, then flap, then sweep):
#   X  flaps (positive raises the wing, the same sign on both sides)
#   Z  sweeps (positive sweeps the left wing back; the right takes the negative, see W())
#   Y  twists the wing about its own length (the left's leading edge goes up for negative, mirrored on the right)
# body, neck, head: X pitches nose-down, Y turns left/right, Z rolls (body). legs: X swings them back. tail: X lifts it, scale X fans it.
# peg: a blue plastic clothes peg held crosswise in the beak; its scale is 0 in every clip but carry-peg.
# Clips: fly, hop, peck, carry-peg, flap-off, idle. The perched ones (hop, peck, idle) stand across a pole that runs
# left-right (X) under the origin. Materials: crow (black), crow-grey, beak, eye, shine, peg.
import bpy, sys, math, argparse, os
from mathutils import Vector, Euler

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
ap = argparse.ArgumentParser()
ap.add_argument('--out', required=True)
ap.add_argument('--preview', default='')
args = ap.parse_args(argv)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = 24
r = math.radians

mats = {}
def mat(name, rgb, rough=0.8, emit=0.0):
    if name in mats: return mats[name]
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = rough
    if emit:
        b.inputs['Emission Color'].default_value = (*rgb, 1); b.inputs['Emission Strength'].default_value = emit
    mats[name] = m
    return m

black = mat('crow', (0.022, 0.026, 0.045), 0.3)      # glossy blue-black
grey = mat('crow-grey', (0.25, 0.255, 0.27), 0.65)    # the smoky hood
beak = mat('beak', (0.012, 0.012, 0.014), 0.35)      # beak, legs and feet
eye = mat('eye', (0.045, 0.028, 0.022), 0.1)         # dark brown eye
shine = mat('shine', (1, 1, 1), 0.1, 0.8)            # eye highlight
peg = mat('peg', (0.08, 0.38, 0.95), 0.35)           # bright blue plastic peg

PARTS = []
def attach(o, bname):
    """mark a part as moving rigidly with one bone; parts are joined into one skinned mesh later"""
    PARTS.append((o, bname)); return o

def ball(name, loc, scale, m, bname, seg=12, ring=8, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=ring, radius=1, location=loc)
    o = bpy.context.object; o.name = name; o.scale = scale; o.rotation_euler = Euler(rot)
    o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth = True
    return attach(o, bname)

def cyl(name, loc, r1, depth, m, bname, rot=(0, 0, 0), r2=None, verts=12):
    if r2 is None: bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r1, depth=depth, location=loc, rotation=rot)
    else: bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth, location=loc, rotation=rot)
    o = bpy.context.object; o.name = name; o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth = True
    return attach(o, bname)

def box(name, x, y, z, m, bname):
    """a box spanning x=(x0,x1), y=(y0,y1), z=(z0,z1)"""
    bpy.ops.mesh.primitive_cube_add(size=1, location=((x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2))
    o = bpy.context.object; o.name = name; o.scale = (x[1] - x[0], y[1] - y[0], z[1] - z[0]); o.data.materials.append(m)
    return attach(o, bname)

# ---- armature (Z up, beak towards -Y) ----
SH = (0.062, -0.035, 0.205)      # shoulder
EL = 0.19                        # wrist, where the hand (wingtip) starts
TIP = (0.0, -0.234, 0.283)       # beak tip
bpy.ops.object.armature_add(location=(0, 0, 0))
arm = bpy.context.object; arm.name = 'crow-rig'
bpy.ops.object.mode_set(mode='EDIT')
eb = arm.data.edit_bones
root = eb[0]; root.name = 'root'; root.head = (0, 0, 0); root.tail = (0, 0.05, 0)   # along +Y, so its axes are the world's
def bone(name, head, tail, parent):
    b = eb.new(name); b.head = head; b.tail = tail; b.parent = eb[parent]; return b
bone('body', (0, 0, 0.1), (0, 0, 0.2), 'root')            # pivots at the hips, so the feet stay put as it leans
bone('neck', (0, -0.04, 0.2), (0, -0.07, 0.26), 'body')
bone('head', (0, -0.07, 0.26), (0, -0.07, 0.36), 'neck')
bone('peg', TIP, (0, -0.274, 0.283), 'head')
for s, n in ((1, 'L'), (-1, 'R')):
    bone(f'wing.{n}', (s * SH[0], SH[1], SH[2]), (s * EL, SH[1], SH[2]), 'body')
    bone(f'wingtip.{n}', (s * EL, SH[1], SH[2]), (s * 0.34, SH[1], SH[2]), f'wing.{n}').use_connect = True
    bone(f'leg.{n}', (s * 0.032, 0, 0.1), (s * 0.032, 0, 0.0), 'body')
bone('tail', (0, 0.095, 0.135), (0, 0.22, 0.11), 'body')
bpy.ops.object.mode_set(mode='OBJECT')

# ---- body: a round, slightly front-up barrel, the grey breast over its front ----
ball('torso', (0, 0.02, 0.155), (0.074, 0.115, 0.082), black, 'body', 18, 12, rot=(r(-18), 0, 0))
ball('rump', (0, 0.09, 0.14), (0.05, 0.05, 0.045), black, 'body')
ball('breast', (0, -0.058, 0.2), (0.064, 0.05, 0.062), grey, 'body', 16, 10)
ball('mantle', (0, 0.0, 0.215), (0.06, 0.06, 0.035), grey, 'body')         # the grey running down the upper back
# ---- neck and head: the grey hood wraps the neck and the back of the head; face, crown and throat are black ----
ball('neck', (0, -0.06, 0.235), (0.066, 0.066, 0.06), grey, 'neck', 16, 10)
ball('head', (0, -0.1, 0.305), (0.082, 0.088, 0.08), black, 'head', 20, 14)
ball('crown', (0, -0.115, 0.345), (0.064, 0.066, 0.044), black, 'head')       # the domed crow forehead
ball('nape', (0, -0.052, 0.3), (0.077, 0.064, 0.074), grey, 'head', 16, 10)
ball('throat', (0, -0.14, 0.25), (0.042, 0.04, 0.04), black, 'head')
# beak: heavy, a little hooked; the upper half overhangs the lower
cyl('beak.up', (0, -0.196, 0.288), 0.034, 0.08, beak, 'head', rot=(r(97), 0, 0), r2=0.003)
cyl('beak.lo', (0, -0.19, 0.27), 0.022, 0.064, beak, 'head', rot=(r(84), 0, 0), r2=0.003)
for s, n in ((1, 'L'), (-1, 'R')):
    ball(f'eye.{n}', (s * 0.062, -0.152, 0.316), (0.016, 0.015, 0.018), eye, 'head', 12, 8)
    ball(f'shine.{n}', (s * 0.072, -0.161, 0.323), (0.0055, 0.0055, 0.006), shine, 'head', 8, 6)
# ---- wings (spread in the rest pose): a broad inner wing and four fingered primaries on the hand ----
for s, n in ((1, 'L'), (-1, 'R')):
    ball(f'arm.{n}', (s * 0.125, 0.0, SH[2]), (0.075, 0.058, 0.014), black, f'wing.{n}')
    ball(f'covert.{n}', (s * 0.11, -0.022, SH[2] + 0.006), (0.06, 0.03, 0.013), black, f'wing.{n}')
    ball(f'hand.{n}', (s * 0.215, 0.005, SH[2]), (0.045, 0.045, 0.011), black, f'wingtip.{n}')
    for k, (a, ln) in enumerate(((3, 0.15), (11, 0.145), (19, 0.13), (27, 0.115))):
        d = Vector((s * math.cos(r(a)), math.sin(r(a)), 0))
        c = Vector((s * 0.205, -0.015 + k * 0.012, SH[2])) + d * (ln / 2)
        ball(f'primary.{n}{k}', c, (ln / 2, 0.016, 0.007), black, f'wingtip.{n}', 10, 6, rot=(0, 0, s * r(a)))
# ---- tail: five feathers in a wedge, fanned wider by the tail bone's X scale ----
for k, a in enumerate((-14, -7, 0, 7, 14)):
    ln = 0.116 if k == 2 else 0.108
    d = Vector((math.sin(r(a)), math.cos(r(a)) * math.cos(r(11)), -math.sin(r(11))))
    c = Vector((0, 0.1, 0.135)) + d * (ln / 2)
    ball(f'tail{k}', c, (0.019, ln / 2, 0.006), black, 'tail', 10, 6, rot=(r(-11), 0, r(-a)))
# ---- legs: feathered thighs, thin black shanks, three toes forward and one back ----
for s, n in ((1, 'L'), (-1, 'R')):
    ball(f'thigh.{n}', (s * 0.034, 0.005, 0.085), (0.026, 0.032, 0.03), black, f'leg.{n}')
    cyl(f'shank.{n}', (s * 0.032, 0, 0.042), 0.0065, 0.07, beak, f'leg.{n}', verts=8)
    for k, a in enumerate((-22, 0, 22)):
        d = Vector((math.sin(r(a)) * s, -math.cos(r(a)), 0))
        ball(f'toe.{n}{k}', Vector((s * 0.032, 0, 0.006)) + d * 0.018, (0.0055, 0.02, 0.0055), beak, f'leg.{n}', 6, 4, rot=(0, 0, -s * r(a)))
    ball(f'toe.{n}3', (s * 0.032, 0.014, 0.006), (0.005, 0.016, 0.005), beak, f'leg.{n}', 6, 4)
# ---- the clothes peg, crosswise in the beak: two prongs stacked round the beak tip and the spring ----
px, py, pz = TIP
box('peg.top', (px - 0.07, px + 0.06), (py - 0.008, py + 0.008), (pz + 0.004, pz + 0.018), peg, 'peg')
box('peg.bot', (px - 0.07, px + 0.06), (py - 0.008, py + 0.008), (pz - 0.018, pz - 0.004), peg, 'peg')
cyl('peg.spring', (px + 0.008, py, pz), 0.016, 0.02, peg, 'peg', rot=(r(90), 0, 0), verts=10)

# ---- clips ----
pb = arm.pose.bones
for b in pb: b.rotation_mode = 'YXZ' if b.name.startswith('wing') else 'XYZ'
def key(frame, poses):
    for p in pb:
        rot, loc, scl = poses.get(p.name, ((0, 0, 0), (0, 0, 0), (1, 1, 1)))
        p.rotation_euler = Euler(rot); p.location = Vector(loc); p.scale = Vector(scl)
        for path in ('rotation_euler', 'location', 'scale'): p.keyframe_insert(path, frame=frame)
def D(rot=(0, 0, 0), loc=(0, 0, 0), scl=(1, 1, 1)):
    return (tuple(r(a) for a in rot), loc, scl)
def W(up=0, sweep=0, twist=0, tip_up=0, tip_sweep=0, tip_scale=1.0):
    """both wings, mirrored: up flaps, sweep pulls them back, twist turns the leading edge up"""
    out = {}
    for n, sg in (('L', 1), ('R', -1)):
        out[f'wing.{n}'] = D((up, sg * twist, sg * sweep))
        out[f'wingtip.{n}'] = D((tip_up, 0, sg * tip_sweep), scl=(tip_scale,) * 3)
    return out
FOLD = dict(up=-12, sweep=104, twist=-82, tip_sweep=6, tip_scale=0.72)
def pose(root=(0, 0, 0), lift=(0, 0, 0), body=0, body_turn=0, neck=(0, 0, 0), head=(0, 0, 0), tail=0, fan=1.0, legs=None,
         wings=None, peg_on=False, roll=0):
    """one key: root location, body pitch (legs counter-rotate to keep the feet planted unless legs= is given)"""
    p = {'root': D(root, lift), 'body': D((body, body_turn, roll)), 'neck': D(neck), 'head': D(head),
         'tail': D((tail, 0, 0), scl=(fan, 1, 1)), 'peg': D(scl=(1, 1, 1) if peg_on else (0, 0, 0))}
    lg = legs if legs is not None else (-body, -body)
    p['leg.L'] = D((lg[0], 0, 0)); p['leg.R'] = D((lg[1], 0, 0))
    p.update(W(**(wings or FOLD)))
    return p
def clip(name, frames):
    act = bpy.data.actions.new(name)
    arm.animation_data_create(); arm.animation_data.action = act
    for f, poses in frames: key(f - frames[0][0], poses)   # keys start at frame 0, so the glTF clip starts at t=0 and loops clean
    act.use_fake_user = True
    trk = arm.animation_data.nla_tracks.new(); trk.name = name
    trk.strips.new(name, 0, act)
    arm.animation_data.action = None

# fly: level, big beats, legs tucked back, tail fanned; 12 frames (0.5 s)
UP = dict(up=62, sweep=8, twist=-6, tip_up=18, tip_sweep=0, tip_scale=1.2)
MIDD = dict(up=12, sweep=-6, twist=8, tip_up=10, tip_sweep=-4, tip_scale=1.2)
DOWN = dict(up=-42, sweep=-8, twist=6, tip_up=-16, tip_sweep=0, tip_scale=1.2)
MIDU = dict(up=8, sweep=18, twist=-14, tip_up=-30, tip_sweep=28, tip_scale=1.2)
def flight(body, neck, head, tail, fan, legs, peg_on, bob, beats):
    out = []
    for f, w, dz in beats:
        out.append((f, pose(lift=(0, 0, dz * bob), body=body, neck=neck, head=head, tail=tail, fan=fan, legs=legs, wings=w, peg_on=peg_on)))
    return out
clip('fly', flight(16, (-8, 0, 0), (-10, 0, 0), -4, 1.55, (75, 75), False, 0.012,
                   ((1, UP, -1), (4, MIDD, 0), (7, DOWN, 1), (10, MIDU, 0), (13, UP, -1))))
# carry-peg: flying off with a peg, climbing, head held high, harder beats; 12 frames
CUP = dict(UP, up=70, tip_up=22); CDOWN = dict(DOWN, up=-50, tip_up=-20)
clip('carry-peg', flight(-10, (-12, 0, 0), (-10, 0, 0), -12, 1.35, (55, 55), True, 0.016,
                         ((1, CUP, -1), (4, MIDD, 0), (7, CDOWN, 1), (10, MIDU, 0), (13, CUP, -1))))
# flap-off: startled, near upright, wings flung high over the back and wide, legs dangling, head back; 8 frames
FUP = dict(up=64, sweep=-26, twist=-10, tip_up=26, tip_sweep=-10, tip_scale=1.25)
FDOWN = dict(up=-34, sweep=-20, twist=14, tip_up=-16, tip_sweep=6, tip_scale=1.25)
clip('flap-off', [
    (1, pose(lift=(0, 0, -0.01), body=-38, neck=(-24, 0, 0), head=(-18, 0, 0), tail=-22, fan=1.85, legs=(40, 30), wings=FUP)),
    (5, pose(lift=(0, 0, 0.015), body=-34, neck=(-20, 0, 0), head=(-14, 0, 0), tail=-14, fan=1.85, legs=(28, 42), wings=FDOWN)),
    (9, pose(lift=(0, 0, -0.01), body=-38, neck=(-24, 0, 0), head=(-18, 0, 0), tail=-22, fan=1.85, legs=(40, 30), wings=FUP)),
])
# hop: perched on the pole, a hop out to the side and back with a head bob at each landing; 19 frames
clip('hop', [
    (1, pose(body=4, head=(4, 0, 0))),
    (3, pose(lift=(0, 0, -0.012), body=24, neck=(10, 0, 0), head=(18, 0, 0), tail=16)),
    (6, pose(lift=(0.035, 0, 0.09), body=-8, body_turn=0, neck=(-8, 0, 0), head=(-14, 0, -10), tail=-10, legs=(-6, 26), wings=dict(FOLD, up=8, sweep=96), roll=-22)),
    (9, pose(lift=(0.07, 0, -0.012), body=22, neck=(12, 0, 0), head=(22, 0, 0), tail=16)),
    (11, pose(lift=(0.07, 0, 0), body=4, head=(4, 0, 0))),
    (13, pose(lift=(0.07, 0, -0.012), body=24, neck=(10, 0, 0), head=(18, 0, 0), tail=16)),
    (16, pose(lift=(0.035, 0, 0.09), body=-8, neck=(-8, 0, 0), head=(-14, 0, 10), tail=-10, legs=(26, -6), wings=dict(FOLD, up=8, sweep=96), roll=22)),
    (18, pose(lift=(0, 0, -0.012), body=22, neck=(12, 0, 0), head=(22, 0, 0), tail=16)),
    (20, pose(body=4, head=(4, 0, 0))),
])
# peck: leaning right down over the pole, two sharp jabs and a tug back, the tail flicking up as the head goes down; 22 frames
UPR = pose(body=10, neck=(0, 0, 0), head=(0, 0, 0), tail=-4)
def jab(k=1.0): return pose(body=38, neck=(30, 0, 0), head=(42 * k, 0, 0), tail=32, legs=(-38, -38))
def tug(): return pose(body=30, neck=(14, 0, 0), head=(18, 0, 0), tail=12, legs=(-30, -30))
clip('peck', [
    (1, UPR), (5, jab()), (8, tug()), (11, jab()), (14, tug()), (16, jab(1.08)), (19, pose(body=24, neck=(6, 0, 0), head=(-8, 0, 0), tail=6)), (23, UPR),
])
# idle: perched, folded, looking round, left then right, with a cock of the head; 38 frames (1.6 s)
clip('idle', [
    (1, pose(body=2)),
    (8, pose(body=2, neck=(0, 14, 0), head=(-4, 38, 8), tail=2)),
    (16, pose(body=2, neck=(0, 14, 0), head=(-2, 42, 12), tail=-2)),
    (24, pose(body=2, neck=(0, -14, 0), head=(-6, -38, -10), tail=4)),
    (32, pose(body=2, neck=(0, -12, 0), head=(-2, -42, -6))),
    (39, pose(body=2)),
])

# bake each part, give it one full-weight vertex group, and join into one skinned mesh
bpy.ops.object.select_all(action='DESELECT')
for o, bname in PARTS:
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])   # flat colours: no uvs, no seams
    vg = o.vertex_groups.new(name=bname); vg.add(list(range(len(o.data.vertices))), 1.0, 'REPLACE')
    o.select_set(False)
for o, _ in PARTS: o.select_set(True)
crow = PARTS[0][0]
bpy.context.view_layer.objects.active = crow
bpy.ops.object.join()
crow.name = 'crow'
md = crow.modifiers.new('rig', 'ARMATURE'); md.object = arm
crow.parent = arm

os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=args.out, export_format='GLB', export_apply=False, export_skins=True, export_animations=True,
                          export_animation_mode='NLA_TRACKS', export_force_sampling=True, export_yup=True)
print('EXPORTED', args.out, os.path.getsize(args.out))

if args.preview:
    # a contact sheet: a large hero shot on the left, then one cell per clip at its telling frame
    import numpy as np
    for t in arm.animation_data.nla_tracks: t.mute = True
    bamboo = mat('bamboo', (0.83, 0.68, 0.38), 0.55)
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.068, depth=0.8, location=(0, 0, -0.068), rotation=(0, r(90), 0))
    pole = bpy.context.object; pole.data.materials.append(bamboo)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); scene.collection.objects.link(cam); scene.camera = cam
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); scene.collection.objects.link(sun)
    sun.rotation_euler = Euler((r(45), r(15), r(-35))); sun.data.energy = 3.2
    w = bpy.data.worlds.new('w'); scene.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.214, 0.214, 0.214, 1)
    scene.render.engine = 'BLENDER_EEVEE_NEXT' if 'BLENDER_EEVEE_NEXT' in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items] else 'BLENDER_EEVEE'
    scene.view_settings.view_transform = 'Standard'
    def aim(eye_at, look, lens):
        cam.location = eye_at; cam.data.lens = lens
        cam.rotation_euler = (Vector(look) - Vector(eye_at)).to_track_quat('-Z', 'Y').to_euler()
    def shot(clipname, frame, size, path, perched):
        act = bpy.data.actions[clipname]
        arm.animation_data.action = act; arm.animation_data.action_slot = act.slots[0]
        pole.hide_render = not perched
        scene.frame_set(frame - 1)
        scene.render.resolution_x = scene.render.resolution_y = size
        scene.render.filepath = path
        bpy.ops.render.render(write_still=True)
        im = bpy.data.images.load(path); px = np.array(im.pixels[:]).reshape(size, size, 4); bpy.data.images.remove(im)
        return px
    tmp = os.path.splitext(args.preview)[0]
    CELL = 400
    aim((1.15, -1.75, 0.95), (0, 0, 0.19), 100)
    hero = shot('idle', 1, 2 * CELL, f'{tmp}-hero.png', True)
    aim((1.4, -2.1, 1.15), (0, 0, 0.22), 118)
    cells = [('fly', 1, False), ('hop', 6, True), ('peck', 5, True), ('carry-peg', 7, False), ('flap-off', 1, False), ('idle', 8, True)]
    sheet = np.zeros((2 * CELL, 5 * CELL, 4), dtype=np.float32)
    sheet[:, :2 * CELL] = hero
    for i, (c, f, perched) in enumerate(cells):
        px = shot(c, f, CELL, f'{tmp}-{c}.png', perched)
        row, col = divmod(i, 3)
        y0 = (1 - row) * CELL   # image rows run bottom up
        sheet[y0:y0 + CELL, (2 + col) * CELL:(3 + col) * CELL] = px
    out = bpy.data.images.new('sheet', 5 * CELL, 2 * CELL, alpha=True)
    out.pixels[:] = sheet.ravel(); out.filepath_raw = args.preview; out.file_format = 'PNG'; out.save()
    for c in [x[0] for x in cells] + ['hero']: os.remove(f'{tmp}-{c}.png')
    print('PREVIEW', args.preview)
