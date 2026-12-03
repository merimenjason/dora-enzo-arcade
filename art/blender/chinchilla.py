# Builds a chibi Dora or Enzo in Blender and exports a .glb with one clip per action.
# Run: blender -b -P art/blender/chinchilla.py -- --who dora --outfit squall --out public/art/squall/dora.glb [--preview out.png]
#
# The model is a toy-like figure: each body part is its own smooth mesh, parented rigidly to one bone, so there is no
# weight painting to go wrong. Fur and outfit colours are flat vertex-free materials (base colour only); the game
# shades them with a toon ramp. Faces are modelled (eyes, highlights, nose, whiskers), not painted.
import bpy, sys, math, argparse
from mathutils import Vector, Euler

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
ap = argparse.ArgumentParser()
ap.add_argument('--who', default='dora')
ap.add_argument('--outfit', default='plain')
ap.add_argument('--out', required=True)
ap.add_argument('--preview', default='')
ap.add_argument('--fluff', action='store_true', help='bigger glossy eyes, fluffier cheeks and tail (Jong round 2); off by default so other games keep their look')
args = ap.parse_args(argv)

FUR = {'dora': ((0.95, 0.91, 0.84), (0.99, 0.97, 0.93)), 'enzo': ((0.56, 0.57, 0.60), (0.80, 0.80, 0.82))}[args.who]
PINK = (0.96, 0.62, 0.66)
EYE = (0.06, 0.04, 0.05) if args.who == 'enzo' else (0.42, 0.07, 0.07)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = 30

mats = {}
def mat(name, rgb, rough=0.8, emit=0.0):
    if name in mats: return mats[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1)
    b.inputs['Roughness'].default_value = rough
    if emit:
        b.inputs['Emission Color'].default_value = (*rgb, 1)
        b.inputs['Emission Strength'].default_value = emit
    mats[name] = m
    return m

def smooth(o, levels=2):
    for p in o.data.polygons: p.use_smooth = True
    if levels:
        md = o.modifiers.new('sub', 'SUBSURF'); md.levels = levels; md.render_levels = levels
    return o

def ball(name, loc, scale, m, seg=24, ring=16):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=ring, radius=1, location=loc)
    o = bpy.context.object; o.name = name; o.scale = scale
    o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth = True
    return o

def cyl(name, loc, r, depth, m, rot=(0, 0, 0), r2=None, verts=20):
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=depth, location=loc, rotation=rot)
    else:
        bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=r2, depth=depth, location=loc, rotation=rot)
    o = bpy.context.object; o.name = name
    o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth = True
    return o

fur = mat('fur', FUR[0]); belly = mat('belly', FUR[1]); pink = mat('pink', PINK)
eye = mat('eye', EYE, 0.2); shine = mat('shine', (1, 1, 1), 0.1, 0.6); nose = mat('nose', (0.85, 0.45, 0.5))
whisk = mat('whisker', (0.25, 0.22, 0.22))

# ---- armature (Z up, character faces -Y, height ~1.0) ----
bpy.ops.object.armature_add(location=(0, 0, 0))
arm = bpy.context.object; arm.name = f'{args.who}-rig'
bpy.ops.object.mode_set(mode='EDIT')
eb = arm.data.edit_bones
root = eb[0]; root.name = 'root'; root.head = (0, 0, 0); root.tail = (0, 0, 0.12)
def bone(name, head, tail, parent):
    b = eb.new(name); b.head = head; b.tail = tail; b.parent = eb[parent]; return b
bone('body', (0, 0, 0.18), (0, 0, 0.42), 'root')
bone('head', (0, 0, 0.42), (0, 0, 0.72), 'body')
bone('ear.L', (0.13, 0, 0.78), (0.2, 0, 0.98), 'head')
bone('ear.R', (-0.13, 0, 0.78), (-0.2, 0, 0.98), 'head')
bone('arm.L', (0.15, -0.04, 0.36), (0.2, -0.08, 0.22), 'body')
bone('arm.R', (-0.15, -0.04, 0.36), (-0.2, -0.08, 0.22), 'body')
bone('leg.L', (0.09, 0, 0.16), (0.09, 0, 0.02), 'root')
bone('leg.R', (-0.09, 0, 0.16), (-0.09, 0, 0.02), 'root')
bone('tail', (0, 0.14, 0.2), (0, 0.3, 0.34), 'body')
bpy.ops.object.mode_set(mode='OBJECT')

PARTS = []
def attach(o, bname):
    """mark a part as moving rigidly with one bone (weight 1.0); parts are joined into one skinned mesh later"""
    PARTS.append((o, bname))
    return o

# ---- body ----
attach(ball('torso', (0, 0, 0.27), (0.19, 0.17, 0.17), fur), 'body')
attach(ball('belly', (0, -0.07, 0.25), (0.13, 0.11, 0.12), belly), 'body')
# head: big, a little wider than tall, with plump cheeks
attach(ball('head', (0, -0.01, 0.56), (0.26, 0.22, 0.205), fur, 32, 20), 'head')
# fluff: tufts on the crown and a soft chest ruff, so the silhouette reads as fur, not a smooth mouse
for k, (x, z, rr) in enumerate(((0, 0.76, 0.06), (0.06, 0.745, 0.045), (-0.06, 0.745, 0.045), (0.035, 0.775, 0.035))):
    attach(ball(f'tuft{k}', (x, -0.06, z), (rr, rr * 0.9, rr), fur, 16, 10), 'head')

attach(ball('cheek.L', (0.12, -0.11, 0.49), (0.12, 0.09, 0.085), belly), 'head')
attach(ball('cheek.R', (-0.12, -0.11, 0.49), (0.12, 0.09, 0.085), belly), 'head')
attach(ball('muzzle', (0, -0.19, 0.505), (0.06, 0.04, 0.04), belly), 'head')
# ears: huge, round, thin discs, tilted out, with pink insides
for s, n in ((1, 'L'), (-1, 'R')):
    e = ball(f'ear.{n}', (s * 0.17, 0.0, 0.84), (0.13, 0.03, 0.15), fur)
    e.rotation_euler = Euler((0, s * -0.42, 0)); attach(e, f'ear.{n}')
    i = ball(f'earin.{n}', (s * 0.17, -0.02, 0.84), (0.1, 0.02, 0.12), pink)
    i.rotation_euler = Euler((0, s * -0.42, 0)); attach(i, f'ear.{n}')
# face
for s, n in ((1, 'L'), (-1, 'R')):
    ey = ball(f'eye.{n}', (s * 0.1, -0.17, 0.585), (0.058, 0.03, 0.068), eye)
    ey.rotation_euler = Euler((0, 0, s * -0.3)); attach(ey, 'head')
    attach(ball(f'shine.{n}', (s * 0.085, -0.198, 0.615), (0.02, 0.01, 0.022), shine, 12, 8), 'head')
    attach(ball(f'shine2.{n}', (s * 0.115, -0.197, 0.56), (0.009, 0.006, 0.009), shine, 10, 6), 'head')
    attach(ball(f'blush.{n}', (s * 0.17, -0.185, 0.5), (0.035, 0.012, 0.02), pink, 12, 8), 'head')
    for k, dz in enumerate((0.01, -0.012)):
        w = cyl(f'whisker.{n}{k}', (s * 0.15, -0.2, 0.5 + dz), 0.0025, 0.13, whisk, (0, math.pi / 2, s * 0.25 + (dz * 6)), verts=6)
        attach(w, 'head')
attach(ball('nose', (0, -0.228, 0.52), (0.018, 0.012, 0.013), nose, 12, 8), 'head')
# arms, legs, feet
for s, n in ((1, 'L'), (-1, 'R')):
    a = ball(f'arm.{n}', (s * 0.18, -0.07, 0.29), (0.045, 0.045, 0.08), fur); attach(a, f'arm.{n}')
    attach(ball(f'paw.{n}', (s * 0.2, -0.09, 0.22), (0.04, 0.04, 0.035), belly), f'arm.{n}')
    attach(ball(f'leg.{n}', (s * 0.09, -0.02, 0.1), (0.06, 0.06, 0.07), fur), f'leg.{n}')
    attach(ball(f'foot.{n}', (s * 0.09, -0.06, 0.03), (0.055, 0.08, 0.03), belly), f'leg.{n}')
# tail: a big fluffy plume of overlapping balls
for k, (y, z, r) in enumerate(((0.17, 0.2, 0.08), (0.24, 0.28, 0.11), (0.28, 0.38, 0.12), (0.27, 0.47, 0.1))):
    attach(ball(f'tail{k}', (0, y, z), (r, r * 0.9, r), fur if k < 3 else belly), 'tail')

# ---- outfits ----
def coat(rgb, name, sleeves=True, length=0.15):
    m = mat(name, rgb, 0.55)
    attach(ball(f'{name}.body', (0, 0, 0.27), (0.205, 0.185, 0.185), m), 'body')
    if sleeves:
        for s, n in ((1, 'L'), (-1, 'R')):
            attach(ball(f'{name}.sleeve.{n}', (s * 0.18, -0.07, 0.31), (0.052, 0.052, 0.065), m), f'arm.{n}')
    return m

if args.outfit == 'squall' and args.who == 'dora':
    m = coat((0.98, 0.78, 0.12), 'raincoat')
    hood = ball('hood', (0, 0.1, 0.44), (0.14, 0.07, 0.07), m); attach(hood, 'body')
    for k, z in enumerate((0.33, 0.26, 0.19)):
        attach(ball(f'button{k}', (0, -0.19, z), (0.014, 0.008, 0.014), mat('button', (1, 1, 1), 0.3), 10, 6), 'body')
elif args.outfit == 'squall' and args.who == 'enzo':
    m = coat((0.97, 0.97, 0.95), 'singlet', sleeves=False)
    shorts = mat('shorts', (0.15, 0.3, 0.7), 0.7)
    attach(ball('shorts', (0, 0, 0.17), (0.19, 0.17, 0.09), shorts), 'root')
    towel = mat('towel', (0.98, 0.98, 0.98), 0.95)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.13, minor_radius=0.035, location=(0, -0.01, 0.42))
    t = bpy.context.object; t.name = 'towel'; t.scale = (1, 0.95, 0.6); t.data.materials.append(towel); smooth(t, 1); attach(t, 'body')
    stripe = mat('stripe', (0.25, 0.45, 0.85), 0.9)
    for s in (1, -1):
        attach(ball(f'towel.end{s}', (s * 0.07, -0.15, 0.33), (0.035, 0.015, 0.07), towel, 12, 8), 'body')
        attach(ball(f'towel.stripe{s}', (s * 0.07, -0.163, 0.3), (0.036, 0.006, 0.01), stripe, 12, 6), 'body')
elif args.outfit == 'jong':
    red = mat('tunic', (0.82, 0.08, 0.08), 0.45)
    coat((0.82, 0.08, 0.08), 'tunic')
    gold = mat('sash', (0.95, 0.72, 0.18), 0.35)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.18, minor_radius=0.025, location=(0, 0, 0.2))
    t = bpy.context.object; t.name = 'sash'; t.scale = (1, 0.92, 1); t.data.materials.append(gold); smooth(t, 1); attach(t, 'body')
    trou = mat('trousers', (0.07, 0.07, 0.08), 0.8)
    for s, n in ((1, 'L'), (-1, 'R')):
        attach(ball(f'trouser.{n}', (s * 0.09, -0.02, 0.11), (0.068, 0.068, 0.075), trou), f'leg.{n}')
    for k, z in enumerate((0.36, 0.3)):
        attach(ball(f'frog{k}', (0, -0.19, z), (0.03, 0.008, 0.008), gold, 10, 6), 'body')
    # jong: long sleeves reaching up to hold the lion head (the paw at the end of each sleeve; the short arm's own paw is
    # the elbow, under the sleeve), gold cuffs and trouser hems, a mandarin collar, and the sash's knotted tails
    for s, n in ((1, 'L'), (-1, 'R')):
        sh = Vector((s * 0.15, -0.04, 0.36)); d = (Vector((s * 0.2, -0.08, 0.22)) - sh).normalized()
        attach(ball(f'elbow.{n}', tuple(sh + d * 0.15), (0.05, 0.05, 0.05), red), f'arm.{n}')
        attach(ball(f'forearm.{n}', tuple(sh + d * 0.24), (0.042, 0.042, 0.075), red), f'arm.{n}')
        bpy.ops.mesh.primitive_torus_add(major_radius=0.04, minor_radius=0.011, location=tuple(sh + d * 0.3))
        c = bpy.context.object; c.name = f'cuff.{n}'; c.data.materials.append(gold); c.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); smooth(c, 1); attach(c, f'arm.{n}')
        attach(ball(f'longpaw.{n}', tuple(sh + d * 0.34), (0.04, 0.04, 0.038), belly), f'arm.{n}')
        bpy.ops.mesh.primitive_torus_add(major_radius=0.06, minor_radius=0.012, location=(s * 0.09, -0.025, 0.045))
        h = bpy.context.object; h.name = f'hem.{n}'; h.data.materials.append(gold); smooth(h, 1); attach(h, f'leg.{n}')
    bpy.ops.mesh.primitive_torus_add(major_radius=0.1, minor_radius=0.018, location=(0, -0.01, 0.43))
    cl = bpy.context.object; cl.name = 'collar'; cl.scale = (1, 0.9, 0.7); cl.data.materials.append(red); smooth(cl, 1); attach(cl, 'body')
    for k, (x, z) in enumerate(((0.12, 0.15), (0.14, 0.1))):
        attach(ball(f'sashtail{k}', (x, -0.15, z), (0.025, 0.012, 0.05), gold, 10, 6), 'body')

# ---- clips ----
pb = arm.pose.bones
for b in pb: b.rotation_mode = 'XYZ'
def key(frame, poses):
    for name in [b.name for b in pb]:
        p = pb[name]
        r, l = poses.get(name, ((0, 0, 0), (0, 0, 0)))
        p.rotation_euler = Euler(r); p.location = Vector(l)
        p.keyframe_insert('rotation_euler', frame=frame); p.keyframe_insert('location', frame=frame)
def P(**kw):
    out = {}
    for k, v in kw.items():
        n = k.replace('_L', '.L').replace('_R', '.R')
        out[n] = (v[0], v[1] if len(v) > 1 else (0, 0, 0))
    return out
def clip(name, frames):
    act = bpy.data.actions.new(name)
    arm.animation_data_create(); arm.animation_data.action = act
    for f, poses in frames: key(f, poses)
    act.use_fake_user = True
    trk = arm.animation_data.nla_tracks.new(); trk.name = name
    trk.strips.new(name, int(frames[0][0]), act)
    arm.animation_data.action = None

r = math.radians
clip('idle', [
    (1, P(body=((0, 0, 0),), head=((0, 0, 0),), tail=((0, 0, 0),))),
    (30, P(body=((r(2), 0, 0), (0, 0, -0.005)), head=((r(-3), 0, r(3)),), ear_L=((0, r(-6), 0),), ear_R=((0, r(6), 0),), tail=((r(-8), 0, 0),))),
    (60, P(body=((0, 0, 0),), head=((0, 0, 0),), tail=((0, 0, 0),))),
])
clip('run', [
    (1, P(root=((0, 0, 0), (0, 0, 0)), body=((r(10), 0, 0),), leg_L=((r(-40), 0, 0),), leg_R=((r(40), 0, 0),), arm_L=((r(40), 0, 0),), arm_R=((r(-40), 0, 0),), tail=((r(15), 0, 0),), ear_L=((r(20), 0, 0),), ear_R=((r(20), 0, 0),))),
    (5, P(root=((0, 0, 0), (0, 0, 0.04)), body=((r(12), 0, 0),), tail=((r(-5), 0, 0),), ear_L=((r(28), 0, 0),), ear_R=((r(28), 0, 0),))),
    (9, P(root=((0, 0, 0), (0, 0, 0)), body=((r(10), 0, 0),), leg_L=((r(40), 0, 0),), leg_R=((r(-40), 0, 0),), arm_L=((r(-40), 0, 0),), arm_R=((r(40), 0, 0),), tail=((r(15), 0, 0),), ear_L=((r(20), 0, 0),), ear_R=((r(20), 0, 0),))),
    (13, P(root=((0, 0, 0), (0, 0, 0.04)), body=((r(12), 0, 0),), tail=((r(-5), 0, 0),), ear_L=((r(28), 0, 0),), ear_R=((r(28), 0, 0),))),
    (17, P(root=((0, 0, 0), (0, 0, 0)), body=((r(10), 0, 0),), leg_L=((r(-40), 0, 0),), leg_R=((r(40), 0, 0),), arm_L=((r(40), 0, 0),), arm_R=((r(-40), 0, 0),), tail=((r(15), 0, 0),), ear_L=((r(20), 0, 0),), ear_R=((r(20), 0, 0),))),
])
clip('jump', [
    (1, P(root=((0, 0, 0), (0, 0, -0.04)), body=((r(15), 0, 0),), leg_L=((r(-30), 0, 0),), leg_R=((r(-30), 0, 0),), arm_L=((r(30), 0, 0),), arm_R=((r(30), 0, 0),))),
    (6, P(body=((r(-8), 0, 0),), leg_L=((r(25), 0, 0),), leg_R=((r(10), 0, 0),), arm_L=((r(-150), 0, r(-20)),), arm_R=((r(-150), 0, r(20)),), ear_L=((r(35), 0, 0),), ear_R=((r(35), 0, 0),), tail=((r(-25), 0, 0),))),
    (14, P(body=((r(-4), 0, 0),), leg_L=((r(20), 0, 0),), leg_R=((r(-15), 0, 0),), arm_L=((r(-130), 0, r(-30)),), arm_R=((r(-120), 0, r(30)),), ear_L=((r(-15), 0, 0),), ear_R=((r(-15), 0, 0),), tail=((r(10), 0, 0),))),
])
clip('land', [
    (1, P(root=((0, 0, 0), (0, 0, -0.06)), body=((r(18), 0, 0),), leg_L=((r(-35), 0, 0),), leg_R=((r(-35), 0, 0),), arm_L=((r(20), 0, r(-30)),), arm_R=((r(20), 0, r(30)),), ear_L=((r(30), 0, 0),), ear_R=((r(30), 0, 0),))),
    (8, P(root=((0, 0, 0), (0, 0, 0.0)), body=((r(-3), 0, 0),), ear_L=((r(-8), 0, 0),), ear_R=((r(-8), 0, 0),))),
    (14, P()),
])

# ---- jong clips: one per action of the lion dance, never a reused pose. Dora (the head) holds the lion head up with both
# paws in every clip but the bow; Enzo (the tail) crouches behind her, paws forward on her waist. A beat is 20 frames.
if args.outfit == 'jong':
    def J(base, **kw):
        out = dict(base); out.update(P(**kw)); return out
    # the arm bones swing out on +Z (left) and -Z (right) when raised overhead: for a raised arm, mirror the authored
    # outward angle and add 26 degrees, so the paws reach up beside the head instead of into it
    def fixarms(p):
        q = dict(p)
        for n, sg in (('arm.L', 1), ('arm.R', -1)):
            if n in q and q[n][0][0] < r(-130):
                (x, y, z), l = q[n]; q[n] = ((x, y, -z + sg * r(26)), l)
        return q
    def clipD(name, frames): clip(name, [(f, fixarms(p)) for f, p in frames])
    if args.who == 'dora':
        UP = P(arm_L=((r(-168), 0, r(-14)),), arm_R=((r(-168), 0, r(14)),))
        clipD('jong-ready', [
            (1, J(UP, root=((0, 0, 0), (0, -0.02, 0)), body=((r(6), 0, 0),), leg_L=((r(-12), 0, r(4)),), leg_R=((r(-12), 0, r(-4)),), tail=((r(-10), 0, 0),))),
            (11, J(UP, root=((0, 0, 0), (0, 0.01, 0)), body=((r(2), 0, 0),), head=((r(-4), 0, 0),), leg_L=((r(-4), 0, r(4)),), leg_R=((r(-4), 0, r(-4)),), tail=((r(6), 0, 0),))),
            (21, J(UP, root=((0, 0, 0), (0, -0.02, 0)), body=((r(6), 0, 0),), leg_L=((r(-12), 0, r(4)),), leg_R=((r(-12), 0, r(-4)),), tail=((r(-10), 0, 0),))),
        ])
        clipD('jong-hop', [
            (1, J(UP, root=((0, 0, 0), (0, -0.05, 0)), body=((r(14), 0, 0),), leg_L=((r(-35), 0, 0),), leg_R=((r(-35), 0, 0),))),
            (6, J(UP, root=((0, 0, 0), (0, 0.03, 0)), body=((r(-6), 0, 0),), leg_L=((r(30), 0, 0),), leg_R=((r(-20), 0, 0),), tail=((r(-25), 0, 0),), ear_L=((r(30), 0, 0),), ear_R=((r(30), 0, 0),))),
            (14, J(UP, body=((r(4), 0, 0),), leg_L=((r(-25), 0, 0),), leg_R=((r(15), 0, 0),), tail=((r(15), 0, 0),), ear_L=((r(-10), 0, 0),), ear_R=((r(-10), 0, 0),))),
            (20, J(UP, root=((0, 0, 0), (0, -0.02, 0)), body=((r(8), 0, 0),), leg_L=((r(-15), 0, 0),), leg_R=((r(-15), 0, 0),))),
        ])
        clipD('jong-leap', [
            (1, J(UP, root=((0, 0, 0), (0, -0.07, 0)), body=((r(20), 0, 0),), leg_L=((r(-45), 0, 0),), leg_R=((r(-45), 0, 0),), tail=((r(20), 0, 0),))),
            (8, P(root=((0, 0, 0), (0, 0.12, 0)), body=((r(-14), 0, 0),), head=((r(-10), 0, 0),), arm_L=((r(-180), 0, r(-24)),), arm_R=((r(-180), 0, r(24)),), leg_L=((r(70), 0, 0),), leg_R=((r(-60), 0, 0),), tail=((r(-40), 0, 0),), ear_L=((r(40), 0, 0),), ear_R=((r(40), 0, 0),))),
            (22, P(root=((0, 0, 0), (0, 0.16, 0)), body=((r(-8), 0, 0),), arm_L=((r(-175), 0, r(-20)),), arm_R=((r(-175), 0, r(20)),), leg_L=((r(60), 0, r(12)),), leg_R=((r(-70), 0, r(-12)),), tail=((r(-30), 0, 0),), ear_L=((r(30), 0, 0),), ear_R=((r(30), 0, 0),))),
            (34, J(UP, root=((0, 0, 0), (0, 0.04, 0)), body=((r(10), 0, 0),), leg_L=((r(-30), 0, 0),), leg_R=((r(-10), 0, 0),), tail=((r(20), 0, 0),), ear_L=((r(-15), 0, 0),), ear_R=((r(-15), 0, 0),))),
            (40, J(UP, root=((0, 0, 0), (0, -0.02, 0)), body=((r(12), 0, 0),), leg_L=((r(-25), 0, 0),), leg_R=((r(-25), 0, 0),))),
        ])
        clipD('jong-land', [
            (1, J(UP, root=((0, 0, 0), (0, -0.08, 0)), body=((r(24), 0, 0),), head=((r(8), 0, 0),), leg_L=((r(-50), 0, r(10)),), leg_R=((r(-50), 0, r(-10)),), ear_L=((r(35), 0, 0),), ear_R=((r(35), 0, 0),), tail=((r(30), 0, 0),))),
            (7, J(UP, root=((0, 0, 0), (0, 0.01, 0)), body=((r(-4), 0, 0),), ear_L=((r(-10), 0, 0),), ear_R=((r(-10), 0, 0),))),
            (14, J(UP, body=((r(4), 0, 0),))),
        ])
        clipD('jong-stumble', [
            (1, J(UP, body=((r(5), r(-14), r(10)),), head=((r(10), 0, r(-12)),), leg_L=((r(-30), 0, r(20)),), leg_R=((r(10), 0, r(-5)),), tail=((0, 0, r(30)),))),
            (6, P(body=((r(-10), r(16), r(-14)),), head=((r(-12), 0, r(16)),), arm_L=((r(-120), 0, r(-50)),), arm_R=((r(-175), 0, r(10)),), leg_L=((r(15), 0, r(5)),), leg_R=((r(-35), 0, r(-25)),), ear_L=((0, r(-30), 0),), ear_R=((0, r(30), 0),), tail=((0, 0, r(-35)),))),
            (12, P(body=((r(8), r(-10), r(12)),), head=((r(8), 0, r(-10)),), arm_L=((r(-175), 0, r(-10)),), arm_R=((r(-125), 0, r(50)),), leg_L=((r(-25), 0, r(15)),), leg_R=((r(5), 0, 0),), tail=((0, 0, r(25)),))),
            (20, J(UP, body=((r(4), 0, 0),))),
        ])
        clipD('jong-balance', [
            (1, P(body=((r(3), r(-8), r(-6)),), head=((0, 0, r(6)),), arm_L=((r(-150), 0, r(-30)),), arm_R=((r(-175), 0, r(8)),), leg_L=((r(-8), 0, r(10)),), leg_R=((r(-8), 0, r(-2)),), tail=((0, 0, r(25)),))),
            (20, P(body=((r(3), r(8), r(6)),), head=((0, 0, r(-6)),), arm_L=((r(-175), 0, r(-8)),), arm_R=((r(-150), 0, r(30)),), leg_L=((r(-8), 0, r(2)),), leg_R=((r(-8), 0, r(-10)),), tail=((0, 0, r(-25)),))),
            (40, P(body=((r(3), r(-8), r(-6)),), head=((0, 0, r(6)),), arm_L=((r(-150), 0, r(-30)),), arm_R=((r(-175), 0, r(8)),), leg_L=((r(-8), 0, r(10)),), leg_R=((r(-8), 0, r(-2)),), tail=((0, 0, r(25)),))),
        ])
        clipD('jong-bow', [
            (1, J(UP, body=((r(4), 0, 0),))),
            (12, P(root=((0, 0, 0), (0, -0.03, 0)), body=((r(24), 0, 0),), head=((r(10), 0, 0),), arm_L=((r(-95), 0, r(-10)),), arm_R=((r(-95), 0, r(10)),), leg_L=((r(-10), 0, 0),), leg_R=((r(-10), 0, 0),), tail=((r(-30), 0, 0),), ear_L=((r(25), 0, 0),), ear_R=((r(25), 0, 0),))),
            (30, P(root=((0, 0, 0), (0, -0.03, 0)), body=((r(26), 0, 0),), head=((r(12), 0, 0),), arm_L=((r(-92), 0, r(-10)),), arm_R=((r(-92), 0, r(10)),), leg_L=((r(-10), 0, 0),), leg_R=((r(-10), 0, 0),), tail=((r(-35), 0, 0),), ear_L=((r(28), 0, 0),), ear_R=((r(28), 0, 0),))),
        ])
        clipD('jong-pluck', [
            (1, J(UP, root=((0, 0, 0), (0, -0.04, 0)), body=((r(10), 0, 0),), leg_L=((r(-25), 0, 0),), leg_R=((r(-25), 0, 0),))),
            (10, P(root=((0, 0, 0), (0, 0.2, 0)), body=((r(-18), 0, 0),), head=((r(-18), 0, 0),), arm_L=((r(-185), 0, r(-6)),), arm_R=((r(-185), 0, r(6)),), leg_L=((r(10), 0, 0),), leg_R=((r(10), 0, 0),), tail=((r(-30), 0, 0),), ear_L=((r(-25), 0, 0),), ear_R=((r(-25), 0, 0),))),
            (22, P(root=((0, 0, 0), (0, 0.22, 0)), body=((r(-14), r(10), 0),), head=((r(-14), 0, r(8)),), arm_L=((r(-178), 0, r(-18)),), arm_R=((r(-178), 0, r(18)),), leg_L=((r(10), 0, 0),), leg_R=((r(10), 0, 0),), tail=((r(-20), 0, r(20)),))),
            (40, P(root=((0, 0, 0), (0, 0.18, 0)), body=((r(-10), r(-10), 0),), head=((r(-10), 0, r(-8)),), arm_L=((r(-172), 0, r(-14)),), arm_R=((r(-172), 0, r(14)),), leg_L=((r(8), 0, 0),), leg_R=((r(8), 0, 0),), tail=((r(-20), 0, r(-20)),))),
        ])
        clipD('jong-celebrate', [
            (1, P(root=((0, 0, 0), (0, 0.0, 0)), body=((r(-6), r(12), 0),), head=((r(-10), 0, r(10)),), arm_L=((r(-160), 0, r(-35)),), arm_R=((r(-175), 0, r(5)),), leg_L=((r(-20), 0, 0),), leg_R=((r(10), 0, 0),), tail=((r(-20), 0, r(25)),), ear_L=((0, r(-12), 0),), ear_R=((0, r(12), 0),))),
            (10, P(root=((0, 0, 0), (0, 0.05, 0)), body=((r(-6), r(-12), 0),), head=((r(-10), 0, r(-10)),), arm_L=((r(-175), 0, r(-5)),), arm_R=((r(-160), 0, r(35)),), leg_L=((r(10), 0, 0),), leg_R=((r(-20), 0, 0),), tail=((r(-20), 0, r(-25)),), ear_L=((0, r(12), 0),), ear_R=((0, r(-12), 0),))),
            (20, P(root=((0, 0, 0), (0, 0.0, 0)), body=((r(-6), r(12), 0),), head=((r(-10), 0, r(10)),), arm_L=((r(-160), 0, r(-35)),), arm_R=((r(-175), 0, r(5)),), leg_L=((r(-20), 0, 0),), leg_R=((r(10), 0, 0),), tail=((r(-20), 0, r(25)),), ear_L=((0, r(-12), 0),), ear_R=((0, r(12), 0),))),
        ])
        # the lion-head moves: Dora's paws work the cords and tip the head
        clipD('jong-blink', [
            (1, J(UP, body=((r(4), 0, 0),))),
            (4, P(body=((r(6), 0, 0),), head=((r(6), 0, 0),), arm_L=((r(-150), 0, r(-8)),), arm_R=((r(-150), 0, r(8)),), ear_L=((r(15), 0, 0),), ear_R=((r(15), 0, 0),))),
            (8, J(UP, body=((r(3), 0, 0),), head=((r(-4), 0, 0),))),
            (14, J(UP, body=((r(4), 0, 0),))),
        ])
        clipD('jong-jaw', [
            (1, J(UP, body=((r(4), 0, 0),))),
            (5, P(root=((0, 0, 0), (0, -0.03, 0)), body=((r(16), 0, 0),), head=((r(10), 0, 0),), arm_L=((r(-130), 0, r(-4)),), arm_R=((r(-130), 0, r(4)),), leg_L=((r(-18), 0, 0),), leg_R=((r(-18), 0, 0),), tail=((r(25), 0, 0),))),
            (9, P(root=((0, 0, 0), (0, 0.02, 0)), body=((r(-8), 0, 0),), head=((r(-10), 0, 0),), arm_L=((r(-178), 0, r(-18)),), arm_R=((r(-178), 0, r(18)),), tail=((r(-15), 0, 0),))),
            (16, J(UP, body=((r(4), 0, 0),))),
        ])
        clipD('jong-shake', [
            (1, J(UP, body=((r(4), 0, 0),))),
            (4, P(body=((r(4), r(-18), r(-8)),), head=((0, 0, r(14)),), arm_L=((r(-150), 0, r(-40)),), arm_R=((r(-175), 0, r(-6)),), tail=((0, 0, r(30)),), ear_L=((0, r(-25), 0),), ear_R=((0, r(-25), 0),))),
            (8, P(body=((r(4), r(18), r(8)),), head=((0, 0, r(-14)),), arm_L=((r(-175), 0, r(6)),), arm_R=((r(-150), 0, r(40)),), tail=((0, 0, r(-30)),), ear_L=((0, r(25), 0),), ear_R=((0, r(25), 0),))),
            (12, P(body=((r(4), r(-12), r(-5)),), head=((0, 0, r(9)),), arm_L=((r(-155), 0, r(-32)),), arm_R=((r(-175), 0, r(-2)),), tail=((0, 0, r(20)),))),
            (18, J(UP, body=((r(4), 0, 0),))),
        ])
    else:
        # Enzo bends forward under the cloth, paws out to Dora's waist
        HOLD = P(body=((r(34), 0, 0),), head=((r(-26), 0, 0),), arm_L=((r(-78), 0, r(-6)),), arm_R=((r(-78), 0, r(6)),))
        clipD('jong-ready', [
            (1, J(HOLD, root=((0, 0, 0), (0, -0.03, 0)), leg_L=((r(-16), 0, r(4)),), leg_R=((r(-16), 0, r(-4)),), tail=((r(-12), 0, 0),))),
            (11, J(HOLD, root=((0, 0, 0), (0, 0.0, 0)), body=((r(30), 0, 0),), leg_L=((r(-6), 0, r(4)),), leg_R=((r(-6), 0, r(-4)),), tail=((r(8), 0, 0),))),
            (21, J(HOLD, root=((0, 0, 0), (0, -0.03, 0)), leg_L=((r(-16), 0, r(4)),), leg_R=((r(-16), 0, r(-4)),), tail=((r(-12), 0, 0),))),
        ])
        clipD('jong-hop', [
            (1, J(HOLD, root=((0, 0, 0), (0, -0.05, 0)), body=((r(40), 0, 0),), leg_L=((r(-40), 0, 0),), leg_R=((r(-40), 0, 0),))),
            (7, J(HOLD, root=((0, 0, 0), (0, 0.02, 0)), body=((r(26), 0, 0),), leg_L=((r(35), 0, 0),), leg_R=((r(-15), 0, 0),), tail=((r(-30), 0, 0),), ear_L=((r(30), 0, 0),), ear_R=((r(30), 0, 0),))),
            (14, J(HOLD, body=((r(30), 0, 0),), leg_L=((r(-25), 0, 0),), leg_R=((r(20), 0, 0),), tail=((r(15), 0, 0),))),
            (20, J(HOLD, root=((0, 0, 0), (0, -0.03, 0)), leg_L=((r(-18), 0, 0),), leg_R=((r(-18), 0, 0),))),
        ])
        clipD('jong-lift', [
            (1, P(root=((0, 0, 0), (0, -0.08, 0)), body=((r(30), 0, 0),), head=((r(-30), 0, 0),), arm_L=((r(-100), 0, r(-8)),), arm_R=((r(-100), 0, r(8)),), leg_L=((r(-50), 0, r(8)),), leg_R=((r(-50), 0, r(-8)),), tail=((r(25), 0, 0),))),
            (8, P(root=((0, 0, 0), (0, 0.04, 0)), body=((r(-6), 0, 0),), head=((r(-20), 0, 0),), arm_L=((r(-170), 0, r(-12)),), arm_R=((r(-170), 0, r(12)),), leg_L=((r(4), 0, 0),), leg_R=((r(4), 0, 0),), tail=((r(-25), 0, 0),), ear_L=((r(25), 0, 0),), ear_R=((r(25), 0, 0),))),
            (20, P(root=((0, 0, 0), (0, 0.05, 0)), body=((r(-8), 0, 0),), head=((r(-24), 0, 0),), arm_L=((r(-176), 0, r(-8)),), arm_R=((r(-176), 0, r(8)),), leg_L=((r(2), 0, 0),), leg_R=((r(2), 0, 0),), tail=((r(-20), 0, 0),), ear_L=((r(20), 0, 0),), ear_R=((r(20), 0, 0),))),
        ])
        clipD('jong-leap', [
            (1, P(root=((0, 0, 0), (0, 0.04, 0)), body=((r(10), 0, 0),), head=((r(-20), 0, 0),), arm_L=((r(-140), 0, r(-10)),), arm_R=((r(-140), 0, r(10)),), leg_L=((r(40), 0, 0),), leg_R=((r(-30), 0, 0),), tail=((r(-35), 0, 0),), ear_L=((r(35), 0, 0),), ear_R=((r(35), 0, 0),))),
            (14, P(root=((0, 0, 0), (0, 0.06, 0)), body=((r(20), 0, 0),), head=((r(-24), 0, 0),), arm_L=((r(-110), 0, r(-10)),), arm_R=((r(-110), 0, r(10)),), leg_L=((r(70), 0, r(10)),), leg_R=((r(-50), 0, r(-10)),), tail=((r(-45), 0, 0),), ear_L=((r(40), 0, 0),), ear_R=((r(40), 0, 0),))),
            (26, J(HOLD, root=((0, 0, 0), (0, 0.02, 0)), leg_L=((r(-35), 0, 0),), leg_R=((r(-20), 0, 0),), tail=((r(20), 0, 0),), ear_L=((r(-15), 0, 0),), ear_R=((r(-15), 0, 0),))),
        ])
        clipD('jong-land', [
            (1, J(HOLD, root=((0, 0, 0), (0, -0.09, 0)), body=((r(46), 0, 0),), leg_L=((r(-55), 0, r(10)),), leg_R=((r(-55), 0, r(-10)),), ear_L=((r(35), 0, 0),), ear_R=((r(35), 0, 0),), tail=((r(35), 0, 0),))),
            (7, J(HOLD, root=((0, 0, 0), (0, 0.0, 0)), body=((r(28), 0, 0),), ear_L=((r(-10), 0, 0),), ear_R=((r(-10), 0, 0),))),
            (14, J(HOLD)),
        ])
        clipD('jong-stumble', [
            (1, J(HOLD, body=((r(34), r(12), r(-10)),), leg_L=((r(10), 0, r(15)),), leg_R=((r(-35), 0, r(-10)),), tail=((0, 0, r(-30)),))),
            (6, P(body=((r(20), r(-16), r(14)),), head=((r(-10), 0, r(-18)),), arm_L=((r(-60), 0, r(-50)),), arm_R=((r(-120), 0, r(40)),), leg_L=((r(-40), 0, r(20)),), leg_R=((r(20), 0, r(-5)),), ear_L=((0, r(30), 0),), ear_R=((0, r(-30), 0),), tail=((0, 0, r(35)),))),
            (12, J(HOLD, body=((r(38), r(10), r(-8)),), leg_L=((r(5), 0, r(10)),), leg_R=((r(-25), 0, 0),), tail=((0, 0, r(-20)),))),
            (20, J(HOLD)),
        ])
        clipD('jong-balance', [
            (1, J(HOLD, body=((r(30), r(8), r(8)),), arm_L=((r(-60), 0, r(-35)),), leg_L=((r(-10), 0, r(12)),), leg_R=((r(-10), 0, 0),), tail=((0, 0, r(-30)),))),
            (20, J(HOLD, body=((r(30), r(-8), r(-8)),), arm_R=((r(-60), 0, r(35)),), leg_L=((r(-10), 0, 0),), leg_R=((r(-10), 0, r(-12)),), tail=((0, 0, r(30)),))),
            (40, J(HOLD, body=((r(30), r(8), r(8)),), arm_L=((r(-60), 0, r(-35)),), leg_L=((r(-10), 0, r(12)),), leg_R=((r(-10), 0, 0),), tail=((0, 0, r(-30)),))),
        ])
        clipD('jong-bow', [
            (1, J(HOLD)),
            (12, P(root=((0, 0, 0), (0, -0.04, 0)), body=((r(40), 0, 0),), head=((r(10), 0, 0),), arm_L=((r(-40), 0, r(-10)),), arm_R=((r(-40), 0, r(10)),), leg_L=((r(-12), 0, 0),), leg_R=((r(-12), 0, 0),), tail=((r(-35), 0, 0),), ear_L=((r(25), 0, 0),), ear_R=((r(25), 0, 0),))),
            (30, P(root=((0, 0, 0), (0, -0.04, 0)), body=((r(42), 0, 0),), head=((r(12), 0, 0),), arm_L=((r(-38), 0, r(-10)),), arm_R=((r(-38), 0, r(10)),), leg_L=((r(-12), 0, 0),), leg_R=((r(-12), 0, 0),), tail=((r(-40), 0, 0),), ear_L=((r(28), 0, 0),), ear_R=((r(28), 0, 0),))),
        ])
        clipD('jong-celebrate', [
            (1, P(body=((r(10), r(-14), 0),), head=((r(-16), 0, r(-10)),), arm_L=((r(-170), 0, r(-30)),), arm_R=((r(-80), 0, r(10)),), leg_L=((r(10), 0, 0),), leg_R=((r(-20), 0, 0),), tail=((r(-20), 0, r(-30)),), ear_L=((0, r(14), 0),), ear_R=((0, r(-14), 0),))),
            (10, P(root=((0, 0, 0), (0, 0.06, 0)), body=((r(10), r(14), 0),), head=((r(-16), 0, r(10)),), arm_L=((r(-80), 0, r(-10)),), arm_R=((r(-170), 0, r(30)),), leg_L=((r(-20), 0, 0),), leg_R=((r(10), 0, 0),), tail=((r(-20), 0, r(30)),), ear_L=((0, r(-14), 0),), ear_R=((0, r(14), 0),))),
            (20, P(body=((r(10), r(-14), 0),), head=((r(-16), 0, r(-10)),), arm_L=((r(-170), 0, r(-30)),), arm_R=((r(-80), 0, r(10)),), leg_L=((r(10), 0, 0),), leg_R=((r(-20), 0, 0),), tail=((r(-20), 0, r(-30)),), ear_L=((0, r(14), 0),), ear_R=((0, r(-14), 0),))),
        ])

# ---- ubin clips (Durian Runtuh): one per thing she or he does, never a reused pose. Dora carries a basket on her head and
# holds it with both paws whenever there is fruit in it; Enzo stands by the lorry.
if args.outfit == 'ubin':
    def U(*parts, **kw):
        out = {}
        for b in parts: out.update(b)
        out.update(P(**kw)); return out
    CARRY = P(arm_L=((r(-168), 0, r(40)),), arm_R=((r(-168), 0, r(-40)),))
    def loop(name, frames, last): clip(name, frames + [(last, frames[0][1])])
    if args.who == 'dora':
        loop('hold', [(1, U(CARRY, body=((r(4), r(-5), r(-3)),), leg_L=((r(-6), 0, r(6)),), leg_R=((r(-6), 0, r(-6)),), tail=((0, 0, r(14)),))),
                      (14, U(CARRY, body=((r(4), r(5), r(3)),), leg_L=((r(-6), 0, r(6)),), leg_R=((r(-6), 0, r(-6)),), tail=((0, 0, r(-14)),)))], 28)
        def stride(s, up): return U(CARRY, root=((0, 0, 0), (0, up, 0)), body=((r(12), r(6 * s), 0),), head=((r(-8), 0, 0),), leg_L=((r(-52 * s), 0, 0),), leg_R=((r(52 * s), 0, 0),), tail=((r(-20), 0, r(18 * s)),), ear_L=((r(24), 0, 0),), ear_R=((r(24), 0, 0),))
        loop('holdrun', [(1, stride(1, 0)), (5, stride(0, 0.05)), (9, stride(-1, 0)), (13, stride(0, 0.05))], 17)
        clip('ub-catch', [(1, U(CARRY, root=((0, 0, 0), (0, 0.03, 0)), body=((r(-8), 0, 0),), head=((r(-14), 0, 0),))),
                          (4, U(CARRY, root=((0, 0, 0), (0, -0.09, 0)), body=((r(16), 0, 0),), head=((r(6), 0, 0),), leg_L=((r(-40), 0, r(14)),), leg_R=((r(-40), 0, r(-14)),), ear_L=((0, r(34), 0),), ear_R=((0, r(-34), 0),), tail=((r(30), 0, 0),))),
                          (12, U(CARRY, body=((r(2), 0, 0),)))])
        clip('throw', [(1, P(body=((r(-16), r(24), 0),), head=((r(-6), 0, 0),), arm_L=((r(-168), 0, r(40)),), arm_R=((r(-200), 0, r(-50)),), leg_R=((r(25), 0, 0),), leg_L=((r(-25), 0, 0),), tail=((r(20), 0, r(-20)),))),
                       (5, P(body=((r(26), r(-30), 0),), head=((r(-18), 0, 0),), arm_L=((r(-150), 0, r(50)),), arm_R=((r(-60), 0, r(20)),), leg_R=((r(-30), 0, 0),), leg_L=((r(25), 0, 0),), tail=((r(-25), 0, r(25)),), ear_L=((r(30), 0, 0),), ear_R=((r(30), 0, 0),))),
                       (11, U(CARRY, body=((r(4), 0, 0),)))])
        loop('bonk', [(1, P(root=((0, 0, 0), (0, -0.08, 0)), body=((r(-14), r(12), r(10)),), head=((r(14), 0, r(16)),), arm_L=((r(-70), 0, r(60)),), arm_R=((r(-70), 0, r(-60)),), leg_L=((r(-70), 0, r(20)),), leg_R=((r(-70), 0, r(-20)),), ear_L=((0, r(40), 0),), ear_R=((0, r(-40), 0),), tail=((r(30), 0, 0),))),
                      (12, P(root=((0, 0, 0), (0, -0.08, 0)), body=((r(-14), r(-12), r(-10)),), head=((r(14), 0, r(-16)),), arm_L=((r(-60), 0, r(50)),), arm_R=((r(-60), 0, r(-50)),), leg_L=((r(-70), 0, r(20)),), leg_R=((r(-70), 0, r(-20)),), ear_L=((0, r(40), 0),), ear_R=((0, r(-40), 0),), tail=((r(30), 0, 0),)))], 24)
        loop('hand', [(1, U(CARRY, body=((r(-4), 0, 0),), tail=((r(10), 0, 0),))),
                      (5, P(body=((r(24), 0, 0),), head=((r(-14), 0, 0),), arm_L=((r(-100), 0, r(8)),), arm_R=((r(-100), 0, r(-8)),), leg_L=((r(-14), 0, 0),), leg_R=((r(14), 0, 0),), tail=((r(-25), 0, 0),)))], 9)
        loop('ub-cheer', [(1, P(root=((0, 0, 0), (0, 0, 0)), body=((r(-6), r(16), 0),), head=((r(-12), 0, r(12)),), arm_L=((r(-168), 0, r(60)),), arm_R=((r(-100), 0, r(-30)),), leg_L=((r(-14), 0, 0),), leg_R=((r(14), 0, 0),), tail=((r(-20), 0, r(25)),))),
                          (8, P(root=((0, 0, 0), (0, 0.16, 0)), body=((r(-6), r(-16), 0),), head=((r(-12), 0, r(-12)),), arm_L=((r(-100), 0, r(30)),), arm_R=((r(-168), 0, r(-60)),), leg_L=((r(20), 0, 0),), leg_R=((r(-20), 0, 0),), tail=((r(-20), 0, r(-25)),), ear_L=((r(25), 0, 0),), ear_R=((r(25), 0, 0),)))], 16)
        loop('sad', [(1, P(body=((r(20), 0, 0),), head=((r(18), 0, r(6)),), ear_L=((0, r(45), 0),), ear_R=((0, r(-45), 0),), tail=((r(40), 0, 0),))),
                     (20, P(body=((r(24), 0, 0),), head=((r(22), 0, r(-6)),), ear_L=((0, r(52), 0),), ear_R=((0, r(-52), 0),), tail=((r(44), 0, 0),)))], 40)
    else:
        loop('beckon', [(1, P(body=((r(6), r(-8), 0),), head=((r(-10), 0, 0),), arm_L=((r(-20), 0, r(10)),), arm_R=((r(-160), 0, r(-50)),), tail=((0, 0, r(18)),))),
                        (8, P(body=((r(12), r(8), 0),), head=((r(-14), 0, 0),), arm_L=((r(-20), 0, r(10)),), arm_R=((r(-90), 0, r(-10)),), tail=((0, 0, r(-18)),), ear_L=((r(14), 0, 0),), ear_R=((r(14), 0, 0),)))], 16)
        loop('receive', [(1, P(body=((r(22), 0, 0),), head=((r(-16), 0, 0),), arm_L=((r(-95), 0, r(6)),), arm_R=((r(-95), 0, r(-6)),), leg_L=((r(-16), 0, 0),), leg_R=((r(-16), 0, 0),))),
                         (5, P(body=((r(4), r(40), 0),), head=((r(-4), 0, 0),), arm_L=((r(-130), 0, r(24)),), arm_R=((r(-110), 0, r(10)),), tail=((0, 0, r(-25)),)))], 9)
        loop('worry', [(1, P(body=((r(8), 0, 0),), head=((r(-6), 0, r(10)),), arm_L=((r(-150), 0, r(70)),), arm_R=((r(-150), 0, r(-70)),), ear_L=((0, r(35), 0),), ear_R=((0, r(-35), 0),))),
                       (8, P(body=((r(8), 0, 0),), head=((r(-6), 0, r(-10)),), arm_L=((r(-140), 0, r(60)),), arm_R=((r(-140), 0, r(-60)),), ear_L=((0, r(45), 0),), ear_R=((0, r(-45), 0),)))], 16)
        loop('ub-cheer', [(1, P(root=((0, 0, 0), (0, 0.14, 0)), body=((r(-10), 0, 0),), head=((r(-16), 0, 0),), arm_L=((r(-168), 0, r(60)),), arm_R=((r(-168), 0, r(-60)),), leg_L=((r(16), 0, r(14)),), leg_R=((r(16), 0, r(-14)),), tail=((r(-30), 0, 0),))),
                          (8, P(root=((0, 0, 0), (0, -0.05, 0)), body=((r(14), 0, 0),), head=((r(-6), 0, 0),), arm_L=((r(-120), 0, r(40)),), arm_R=((r(-120), 0, r(-40)),), leg_L=((r(-30), 0, r(10)),), leg_R=((r(-30), 0, r(-10)),), tail=((r(20), 0, 0),)))], 16)
        loop('sad', [(1, P(body=((r(12), r(10), 0),), head=((r(24), 0, 0),), arm_L=((r(-30), 0, r(-10)),), arm_R=((r(-30), 0, r(10)),), ear_L=((0, r(40), 0),), ear_R=((0, r(-40), 0),), tail=((r(36), 0, 0),))),
                     (24, P(body=((r(16), r(-10), 0),), head=((r(28), 0, 0),), arm_L=((r(-24), 0, r(-10)),), arm_R=((r(-24), 0, r(10)),), ear_L=((0, r(48), 0),), ear_R=((0, r(-48), 0),), tail=((r(40), 0, 0),)))], 48)

# ---- optional extra fluff (--fluff). Each pass finds parts by name and only grows or adds, so the base rig is untouched.
def _part(name):
    for o, bn in PARTS:
        if o.name == name: return o, bn
    return None, None

def fluff_eyes():
    """bigger, glossier eyes: each eye a fifth larger and a little forward, a big soft highlight and a small sharp one"""
    for s, n in ((1, 'L'), (-1, 'R')):
        ey, _ = _part(f'eye.{n}')
        if ey: ey.scale = (ey.scale[0] * 1.22, ey.scale[1] * 1.1, ey.scale[2] * 1.22); ey.location.y -= 0.004
        sh, _ = _part(f'shine.{n}')
        if sh: sh.scale = (sh.scale[0] * 1.35, sh.scale[1], sh.scale[2] * 1.35); sh.location = (s * 0.082, -0.203, 0.625)
        sh2, _ = _part(f'shine2.{n}')
        if sh2: sh2.scale = (sh2.scale[0] * 1.5, sh2.scale[1], sh2.scale[2] * 1.5); sh2.location = (s * 0.118, -0.213, 0.552)  # just proud of the bigger eye

def fluff_cheeks():
    """puffier cheeks: a ring of small fur tufts round each cheek so the face reads round and soft"""
    for s, n in ((1, 'L'), (-1, 'R')):
        ck, bn = _part(f'cheek.{n}')
        if not ck: continue
        ck.scale = (ck.scale[0] * 1.08, ck.scale[1] * 1.05, ck.scale[2] * 1.1)
        for k in range(5):
            a = math.radians(-70 + k * 35)
            attach(ball(f'cheekfluff.{n}{k}', (s * (0.17 + 0.06 * math.cos(a)), -0.08, 0.49 + 0.05 * math.sin(a)), (0.032, 0.028, 0.03), ck.data.materials[0], 12, 8), bn)

def fluff_tail():
    """a fuller plume: the tail balls a little bigger, with side puffs and a soft tip"""
    for k in range(4):
        tb, _ = _part(f'tail{k}')
        if tb: tb.scale = (tb.scale[0] * 1.15, tb.scale[1] * 1.1, tb.scale[2] * 1.12)
    t0, bn = _part('tail1')
    if not t0: return
    m = t0.data.materials[0]
    for k, (x, y, z, rr) in enumerate(((0.07, 0.25, 0.32, 0.07), (-0.07, 0.25, 0.32, 0.07), (0.06, 0.29, 0.43, 0.065), (-0.06, 0.29, 0.43, 0.065), (0, 0.24, 0.55, 0.07))):
        attach(ball(f'tailfluff{k}', (x, y, z), (rr, rr * 0.9, rr), m, 14, 9), bn)

if args.fluff:
    fluff_eyes(); fluff_cheeks(); fluff_tail()

if args.outfit == 'squall':  # Squall's own clips live in art/blender/squall_clips.py
    import os; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'squall_clips.py')).read())
if args.outfit == 'skyline':  # Skyline Guardians' own clips live in art/blender/skyline_clips.py
    import os; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'skyline_clips.py')).read())

# bake each part (subsurf applied), give it one full-weight vertex group, and join into one skinned mesh
bpy.ops.object.select_all(action='DESELECT')
for o, bname in PARTS:
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    if not o.modifiers:
        md = o.modifiers.new('sub', 'SUBSURF'); md.levels = 1
    for md in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=md.name)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    vg = o.vertex_groups.new(name=bname); vg.add(list(range(len(o.data.vertices))), 1.0, 'REPLACE')
    o.select_set(False)
for o, _ in PARTS: o.select_set(True)
body_obj = PARTS[0][0]
bpy.context.view_layer.objects.active = body_obj
bpy.ops.object.join()
body_obj.name = f'{args.who}-{args.outfit}'
md = body_obj.modifiers.new('rig', 'ARMATURE'); md.object = arm
body_obj.parent = arm

import os
os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=args.out, export_format='GLB', export_apply=False, export_skins=True, export_animations=True,
                          export_animation_mode='NLA_TRACKS', export_force_sampling=True, export_yup=True)
print('EXPORTED', args.out, os.path.getsize(args.out))

if args.preview:
    arm.animation_data.action = bpy.data.actions['idle']
    for t in arm.animation_data.nla_tracks: t.mute = True
    scene.frame_set(1)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); scene.collection.objects.link(cam)
    cam.location = (0.9, -1.9, 0.75); cam.rotation_euler = Euler((r(80), 0, r(25))); cam.data.lens = 50
    scene.camera = cam
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); scene.collection.objects.link(sun)
    sun.rotation_euler = Euler((r(50), r(10), r(30))); sun.data.energy = 3.5
    w = bpy.data.worlds.new('w'); scene.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.55, 0.6, 0.68, 1)
    w.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.9
    scene.render.engine = 'BLENDER_EEVEE_NEXT' if 'BLENDER_EEVEE_NEXT' in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items] else 'BLENDER_EEVEE'
    scene.view_settings.view_transform = 'Standard'
    scene.render.resolution_x = 640; scene.render.resolution_y = 640
    scene.render.filepath = args.preview
    bpy.ops.render.render(write_still=True)
    print('PREVIEW', args.preview)
