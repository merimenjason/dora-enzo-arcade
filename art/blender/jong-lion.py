# Builds Jong's lion in Blender and exports a .glb: a big fluffy southern (Foshan) lion head in red, gold and white
# with a round forehead mirror, a horn, huge eyes with eyelids on bones, a jaw on a bone and ears on bones, and the
# fringed body cloth on a chain of bones that drapes from the back of the head to the tail dancer.
# Run: blender -b -P art/blender/jong-lion.py -- --out public/art/jong/lion.glb [--preview out.png]
#
# Like the chinchillas, every part of the head is a smooth mesh weighted fully to one bone. The cloth is one sheet
# whose vertices blend between the two nearest bones of the chain, so the game can bend it between the two dancers.
# Materials carry base colours; the game toon-shades them and lays the painted textures on by material name: `silk`
# (the red brocade), `face` (the painted face panel, planar-mapped onto the front), `fur` (the white trim), `gold`,
# `mirror`, `eye`, `pupil`, `lid`, `teeth`, `tongue`, `fringe`.
import bpy, sys, math, argparse, os
from mathutils import Vector, Euler

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
ap = argparse.ArgumentParser()
ap.add_argument('--out', required=True)
ap.add_argument('--preview', default='')
args = ap.parse_args(argv)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = 30
r = math.radians

mats = {}
def mat(name, rgb, rough=0.7, metal=0.0):
    if name in mats: return mats[name]
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    mats[name] = m; return m

def ball(name, loc, scale, m, seg=24, ring=16):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=ring, radius=1, location=loc)
    o = bpy.context.object; o.name = name; o.scale = scale; o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth = True
    return o

def cyl(name, loc, r1, depth, m, rot=(0, 0, 0), r2=None, verts=24):
    if r2 is None: bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r1, depth=depth, location=loc, rotation=rot)
    else: bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth, location=loc, rotation=rot)
    o = bpy.context.object; o.name = name; o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth = True
    return o

def torus(name, loc, R, rr, m, rot=(0, 0, 0), scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=rr, location=loc, rotation=rot, major_segments=36, minor_segments=10)
    o = bpy.context.object; o.name = name; o.scale = scale; o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth = True
    return o

def planar_uv(o, x0, x1, z0, z1):
    """lay the texture flat on the part from the front (Blender -Y), so a painting maps on as painted"""
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    me = o.data
    if not me.uv_layers: me.uv_layers.new()
    uv = me.uv_layers.active.data
    for poly in me.polygons:
        for li in poly.loop_indices:
            v = me.vertices[me.loops[li].vertex_index].co
            uv[li].uv = ((v.x - x0) / (x1 - x0), (v.z - z0) / (z1 - z0))

silk = mat('silk', (0.8, 0.1, 0.08), 0.45)
scales = mat('scales', (0.8, 0.12, 0.08), 0.45)
face = mat('face', (0.9, 0.2, 0.12), 0.4)
fur = mat('fur', (0.98, 0.97, 0.94), 0.95)
gold = mat('gold', (0.95, 0.72, 0.18), 0.3, 0.6)
mirror = mat('mirror', (0.85, 0.9, 0.95), 0.05, 1.0)
eye = mat('eye', (0.98, 0.98, 0.96), 0.2)
pupil = mat('pupil', (0.05, 0.04, 0.05), 0.2)
lid = mat('lid', (0.85, 0.12, 0.1), 0.4)
teeth = mat('teeth', (0.99, 0.98, 0.94), 0.3)
tongue = mat('tongue', (0.95, 0.42, 0.45), 0.6)
fringe = mat('fringe', (0.98, 0.78, 0.2), 0.5)
black = mat('trim', (0.08, 0.06, 0.06), 0.5)

# ---- armature: Z up, the lion faces -Y. The root is the grip under the head where Dora's paws hold it.
bpy.ops.object.armature_add(location=(0, 0, 0))
arm = bpy.context.object; arm.name = 'lion-rig'
bpy.ops.object.mode_set(mode='EDIT')
eb = arm.data.edit_bones
root = eb[0]; root.name = 'root'; root.head = (0, 0, 0); root.tail = (0, 0, 0.1)
def bone(name, head, tail, parent):
    b = eb.new(name); b.head = head; b.tail = tail; b.parent = eb[parent]; return b
bone('head', (0, 0.02, 0.1), (0, 0.02, 0.5), 'root')
bone('jaw', (0, 0.06, 0.17), (0, -0.28, 0.12), 'head')
EYE = {'L': (0.15, -0.26, 0.44), 'R': (-0.15, -0.26, 0.44)}
for n, (x, y, z) in EYE.items():
    s = 1 if n == 'L' else -1
    bone(f'lid.{n}', (x, y, z), (x + s * 0.06, y, z), 'head')
    bone(f'ear.{n}', (s * 0.27, 0.04, 0.55), (s * 0.36, 0.06, 0.66), 'head')
CLOTH_Y = [0.12, 0.3, 0.5, 0.7, 0.9, 1.1, 1.28]
CLOTH_Z = [0.36, 0.36, 0.34, 0.31, 0.27, 0.23, 0.2]
prev = 'head'
for i in range(len(CLOTH_Y) - 1):
    bone(f'cloth.{i}', (0, CLOTH_Y[i], CLOTH_Z[i]), (0, CLOTH_Y[i + 1], CLOTH_Z[i + 1]), prev); prev = f'cloth.{i}'
bone('tail', (0, CLOTH_Y[-1], CLOTH_Z[-1]), (0, CLOTH_Y[-1] + 0.15, CLOTH_Z[-1] + 0.05), prev)
# a hem bone each side of every cloth segment, lying along it at the spine: turning one about its own length swings
# that side's skirt and fringe out and back
for i in range(len(CLOTH_Y) - 1):
    for sd in 'LR':
        hb = bone(f'hem.{sd}.{i}', (0, CLOTH_Y[i], CLOTH_Z[i]), (0, CLOTH_Y[i + 1], CLOTH_Z[i + 1]), f'cloth.{i}')
bone('crest', (0, -0.08, 0.6), (0, -0.1, 0.75), 'head')
bone('beard', (0, -0.22, 0.1), (0, -0.24, -0.02), 'jaw')
bpy.ops.object.mode_set(mode='OBJECT')
NCLOTH = len(CLOTH_Y) - 1

PARTS = []
def attach(o, bname): PARTS.append((o, bname)); return o

# ---- the head
attach(ball('shell', (0, 0.0, 0.34), (0.37, 0.33, 0.29), silk, 40, 24), 'head')
# the painted face panel, bulging out at the front
fp = ball('facepanel', (0, -0.15, 0.36), (0.33, 0.17, 0.25), face, 40, 24)
planar_uv(fp, -0.33, 0.33, 0.11, 0.61); attach(fp, 'head')
# the forehead mirror in its gold rim, and the horn above it
attach(cyl('mirror', (0, -0.31, 0.53), 0.065, 0.02, mirror, rot=(r(78), 0, 0)), 'head')
attach(torus('mirror.rim', (0, -0.31, 0.53), 0.068, 0.014, gold, rot=(r(78), 0, 0)), 'head')
attach(cyl('horn', (0, -0.2, 0.68), 0.04, 0.15, gold, rot=(r(-30), 0, 0), r2=0.008), 'crest')
attach(ball('horn.ball', (0, -0.24, 0.61), (0.05, 0.05, 0.05), fur), 'crest')
attach(ball('horn.pom', (0, -0.16, 0.76), (0.045, 0.045, 0.045), lid), 'crest')
# eyes: big white balls with black pupils in gold rims, under eyelids fringed with white fur
for n, (x, y, z) in EYE.items():
    s = 1 if n == 'L' else -1
    attach(ball(f'eye.{n}', (x, y, z), (0.105, 0.08, 0.105), eye), 'head')
    attach(ball(f'iris.{n}', (x - s * 0.006, y - 0.07, z - 0.006), (0.065, 0.018, 0.07), gold, 20, 12), 'head')
    attach(ball(f'pupil.{n}', (x - s * 0.006, y - 0.082, z - 0.006), (0.045, 0.014, 0.05), pupil, 16, 10), 'head')
    attach(ball(f'glint.{n}', (x + s * 0.012, y - 0.094, z + 0.022), (0.016, 0.005, 0.016), mirror, 8, 6), 'head')
    attach(ball(f'glint2.{n}', (x - s * 0.022, y - 0.092, z - 0.025), (0.008, 0.004, 0.008), mirror, 8, 6), 'head')
    attach(torus(f'eyerim.{n}', (x, y - 0.01, z), 0.108, 0.014, gold, rot=(r(90), 0, 0)), 'head')
    # the lid: the top half of a shell just bigger than the eye, hinged on the eye's sideways axis; at rest it is
    # tipped back (open), and the blink clip swings it down over the eye
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=14, radius=1, location=(x, y, z))
    lo = bpy.context.object; lo.name = f'lid.{n}'; lo.scale = (0.114, 0.09, 0.114); lo.data.materials.append(lid)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.bisect(plane_co=(x, y, z), plane_no=(0, 0, 1), clear_inner=True); bpy.ops.object.mode_set(mode='OBJECT')
    for p in lo.data.polygons: p.use_smooth = True
    lo.rotation_euler = Euler((r(-70), 0, 0)); lo.location = (x, y, z)
    attach(lo, f'lid.{n}')
    for k in range(5):
        a = r(-60 + k * 30)
        attach(ball(f'lash.{n}{k}', (x + math.sin(a) * 0.11, y + 0.02, z + 0.11 + math.cos(a) * 0.015 - 0.012 * abs(k - 2)), (0.038, 0.036, 0.032), fur, 12, 8), 'head')
# the nose and gold cheeks, the upper lip with its teeth
attach(ball('nose', (0, -0.35, 0.31), (0.075, 0.06, 0.055), lid), 'head')
attach(ball('nose.tip', (0, -0.395, 0.32), (0.035, 0.02, 0.025), pupil, 12, 8), 'head')
for s in (1, -1):
    attach(ball(f'cheek{s}', (s * 0.2, -0.27, 0.27), (0.08, 0.06, 0.07), gold), 'head')
attach(ball('lip', (0, -0.29, 0.22), (0.25, 0.09, 0.045), gold), 'head')
for k in range(8):
    x = -0.17 + k * 0.0485
    attach(cyl(f'tooth{k}', (x, -0.34 + abs(x) * 0.35, 0.19), 0.016, 0.04, teeth, r2=0.004, rot=(r(180), 0, 0), verts=8), 'head')
# the fur: a thick white ruff round the back rim of the head and along the brows, gold tufts on top
for k in range(22):
    a = r(-100 + k * (200 / 21))
    attach(ball(f'ruff{k}', (math.sin(a) * 0.36, 0.12, 0.34 + math.cos(a) * 0.3), (0.075, 0.07, 0.075), fur, 16, 10), 'head')
for k in range(7):
    a = r(-75 + k * 25)
    attach(ball(f'brow{k}', (math.sin(a) * 0.3, -0.22 + abs(math.sin(a)) * 0.04, 0.53 + math.cos(a) * 0.08), (0.055, 0.05, 0.045), fur, 14, 8), 'head')
for k, x in enumerate((-0.12, 0.12)):
    attach(ball(f'topgold{k}', (x, -0.05, 0.63), (0.06, 0.06, 0.05), gold), 'crest')
# a fluffy white topknot behind the horn that bounces on the crest bone
for k, (x, y, z, rr) in enumerate(((0, 0.02, 0.68, 0.08), (-0.07, 0.06, 0.66, 0.06), (0.07, 0.06, 0.66, 0.06), (0, 0.1, 0.64, 0.06))):
    attach(ball(f'topknot{k}', (x, y, z), (rr, rr, rr * 0.9), fur, 14, 8), 'crest')
# ears: red discs with fur edges, on their own bones
for s, n in ((1, 'L'), (-1, 'R')):
    e = ball(f'ear.{n}', (s * 0.32, 0.04, 0.6), (0.09, 0.03, 0.11), silk); e.rotation_euler = Euler((0, s * r(-35), 0)); attach(e, f'ear.{n}')
    attach(ball(f'earfur.{n}', (s * 0.36, 0.05, 0.69), (0.05, 0.04, 0.05), fur, 14, 8), f'ear.{n}')
# ---- the jaw: a red lower lip lined with gold and fur, a pink tongue, white teeth and a fluffy beard
attach(ball('jaw', (0, -0.2, 0.13), (0.26, 0.16, 0.06), silk, 32, 16), 'jaw')
attach(ball('jaw.gold', (0, -0.3, 0.15), (0.22, 0.07, 0.035), gold), 'jaw')
attach(ball('tongue', (0, -0.2, 0.165), (0.14, 0.1, 0.025), tongue), 'jaw')
for k in range(6):
    x = -0.13 + k * 0.052
    attach(cyl(f'ltooth{k}', (x, -0.33 + abs(x) * 0.35, 0.19), 0.014, 0.035, teeth, r2=0.004, verts=8), 'jaw')
for k in range(9):
    a = r(-80 + k * 20)
    attach(ball(f'beard{k}', (math.sin(a) * 0.22, -0.2 - math.cos(a) * 0.1, 0.07 - math.cos(a) * 0.03), (0.065, 0.065, 0.09), fur, 14, 8), 'beard')

# ---- the body cloth: a cape that drapes from the back of the head over Enzo's head and back, like a cloak, so both
# dancers' legs (and Enzo's tail) show beneath it. Its cross-section is a shallow arch over the spine with the sides
# hanging straight down to a scalloped hem; a white fur trim, gold piping and a long gold fringe run along the hem.
CLOTH = []
L0, L1 = CLOTH_Y[0], CLOTH_Y[-1]
def chain_z(t):
    """the cloth's spine height along the body (t 0..1)"""
    i = min(NCLOTH - 1, int(t * NCLOTH)); k = t * NCLOTH - i
    return CLOTH_Z[i] + (CLOTH_Z[i + 1] - CLOTH_Z[i]) * k
def width(t): return 0.27 + 0.1 * math.sin(math.pi * min(1, t * 1.25)) - 0.08 * t
def arch(t): return 0.1 + 0.03 * math.sin(math.pi * t)
def drop(t, side=0): return 0.13 + 0.12 * math.sin(math.pi * min(1, t * 1.15)) + 0.025 * abs(math.sin(t * math.pi * 6 + side))
NA, NV = 28, 36   # samples across (hem to hem) and along
def cross(t, a, side_phase=0):
    """a point of the cloth at t along and a in -1..1 across: the arch over the top (|a| < 0.6), then the side hanging down"""
    w, h, d = width(t), arch(t), drop(t, side_phase)
    z0 = chain_z(t) - 0.02; s = 1 if a >= 0 else -1; aa = abs(a)
    if aa <= 0.6:
        th = aa / 0.6 * math.pi / 2
        return Vector((s * math.sin(th) * w, 0, z0 - (1 - math.cos(th)) * h)), (aa / 0.6) * (math.pi / 2 * (w + h) / 2)
    k = (aa - 0.6) / 0.4
    return Vector((s * (w + 0.03 * k * k), 0, z0 - h - k * d)), (math.pi / 2 * (w + h) / 2) + k * d
verts, faces, uvs = [], [], []
for j in range(NV + 1):
    t = j / NV; y = L0 + t * (L1 - L0)
    for i in range(NA + 1):
        a = -1 + 2 * i / NA
        p, arc = cross(t, a, 0 if a >= 0 else 1.3); p.y = y; verts.append(p)
        uvs.append(((arc if a >= 0 else -arc) / 0.42 + 4, (y - L0) / 0.42))
for j in range(NV):
    for i in range(NA):
        q = j * (NA + 1) + i; faces.append((q, q + 1, q + NA + 2, q + NA + 1))
me = bpy.data.meshes.new('cloth'); me.from_pydata([tuple(v) for v in verts], [], faces); me.update()
c = bpy.data.objects.new('cloth', me); bpy.context.collection.objects.link(c); c.data.materials.append(scales)
uvl = me.uv_layers.new()
for poly in me.polygons:
    for li in poly.loop_indices: uvl.data[li].uv = uvs[me.loops[li].vertex_index]
    poly.use_smooth = True
bpy.context.view_layer.objects.active = c
md = c.modifiers.new('solid', 'SOLIDIFY'); md.thickness = 0.014; md.offset = 1
CLOTH.append(c)
# the hems: gold piping, a white fur trim and a long gold fringe hanging from each side, and round the tail end
NF = 44
for s, ph in ((1, 0), (-1, 1.3)):
    for k in range(NF):
        t = (k + 0.5) / NF; y = L0 + t * (L1 - L0)
        p, _ = cross(t, s * 1.0, ph); p.y = y
        CLOTH.append(cyl(f'fringe{s}{k}', (p.x + s * 0.004, y, p.z - 0.07), 0.009, 0.13, fringe, verts=5))
        if k % 2 == 0: CLOTH.append(ball(f'hemfur{s}{k}', (p.x + s * 0.01, y, p.z + 0.012), (0.03, 0.036, 0.026), fur, 12, 8))
        if k % 4 == 1: CLOTH.append(ball(f'piping{s}{k}', (p.x + s * 0.008, y, p.z + 0.045), (0.012, 0.05, 0.012), gold, 8, 6))
# the spine: a crest of white fur tufts with gold scales between, down the back
for k in range(14):
    t = (k + 0.5) / 14; y = L0 + t * (L1 - L0)
    CLOTH.append(ball(f'spine{k}', (0, y, chain_z(t) + 0.0), (0.045, 0.055, 0.04) if k % 2 == 0 else (0.03, 0.04, 0.025), fur if k % 2 == 0 else gold, 14, 8))

def bake(o):
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    for md in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=md.name)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    o.select_set(False)

# weights: along the body each vertex blends between the two nearest bones of the chain (the first segment also leans
# on the head, so the cloth stays tucked into the head's ruff); down each side, the lower part of the cape and its
# fringe hang more and more from that side's hem bone, which the game swings so the skirts flutter and bounce
for o in CLOTH: bake(o)
bpy.ops.object.select_all(action='DESELECT')
for o in CLOTH: o.select_set(True)
bpy.context.view_layer.objects.active = CLOTH[0]
bpy.ops.object.join()
cloth = CLOTH[0]; cloth.name = 'lion-cloth'
names = ['head'] + [f'cloth.{i}' for i in range(NCLOTH)]
groups = {n: cloth.vertex_groups.new(name=n) for n in names}
for i in range(NCLOTH):
    for sd in 'LR': groups[f'hem.{sd}.{i}'] = cloth.vertex_groups.new(name=f'hem.{sd}.{i}')
joints = [CLOTH_Y[0]] + [CLOTH_Y[i] + (CLOTH_Y[i + 1] - CLOTH_Y[i]) * 0.5 for i in range(NCLOTH)]
for v in cloth.data.vertices:
    y = v.co.y; t = max(0.0, min(1.0, (y - L0) / (L1 - L0)))
    hang = max(0.0, min(1.0, (chain_z(t) - arch(t) - v.co.z + 0.02) / (drop(t) + 0.15))) if abs(v.co.x) > 0.12 else 0.0
    hang = hang ** 1.3
    side = 'L' if v.co.x > 0 else 'R'
    if y <= joints[0]: groups['head'].add([v.index], 1.0, 'REPLACE'); continue
    for j in range(len(joints) - 1):
        if joints[j] <= y <= joints[j + 1] or j == len(joints) - 2:
            k = max(0.0, min(1.0, (y - joints[j]) / (joints[j + 1] - joints[j])))
            for nb, wb in ((names[j], 1 - k), (names[j + 1], k)):
                if wb <= 0: continue
                seg = int(nb.split('.')[1]) if nb.startswith('cloth') else 0
                groups[nb].add([v.index], wb * (1 - hang), 'ADD')
                if hang > 0: groups[f'hem.{side}.{seg}'].add([v.index], wb * hang, 'ADD')
            break
# the tail: a big fluffy plume of red, gold and white at the end of the chain, flicked up
for k, (dy, dz, rr, m) in enumerate(((0.02, 0.0, 0.1, fur), (0.09, 0.05, 0.11, silk), (0.17, 0.11, 0.1, fur), (0.23, 0.18, 0.08, gold), (0.27, 0.25, 0.065, fur), (0.13, 0.13, 0.07, gold))):
    attach(ball(f'tail{k}', (0, L1 + dy, CLOTH_Z[-1] + dz), (rr, rr * 1.1, rr), m, 16, 10), 'tail')
for k in range(7):
    a = r(-60 + k * 20)
    attach(cyl(f'tailfringe{k}', (math.sin(a) * 0.1, L1 + 0.02, CLOTH_Z[-1] - 0.09), 0.009, 0.13, fringe, verts=5), 'tail')

# ---- clips
pb = arm.pose.bones
for b in pb: b.rotation_mode = 'XYZ'
LID_OPEN = 0.0  # the lid mesh is modelled tipped back; the bone at rest keeps it open
def key(frame, poses):
    for b in pb:
        rr, l = poses.get(b.name, ((0, 0, 0), (0, 0, 0)))
        b.rotation_euler = Euler(rr); b.location = Vector(l)
        b.keyframe_insert('rotation_euler', frame=frame); b.keyframe_insert('location', frame=frame)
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
# the lid bones point sideways (L along +X, R along -X): a turn about the bone's own Y axis swings the lid down
SHUT = r(72)
def lids(a): return dict(lid_L=((0, a, 0),), lid_R=((0, -a, 0),))
# idle is the lion alive between moves (four seconds, looped): it breathes, looks round at the crowd one way and then
# the other, blinks twice, flicks an ear and chatters its jaw
def E(l=0, rr=0): return dict(ear_L=((0, r(l), 0),), ear_R=((0, r(-rr), 0),))
clip('idle', [
    (1, P(head=((r(-2), 0, 0),), jaw=((r(-6), 0, 0),), **E())),
    (14, P(head=((r(-5), r(4), 0),), jaw=((r(-10), 0, 0),), **E(8, 4))),
    (28, P(head=((r(-3), r(16), r(-4)),), jaw=((r(-5), 0, 0),), **E(-6, 10))),
    (32, P(head=((r(-3), r(17), r(-4)),), jaw=((r(-5), 0, 0),), **E(24, 10))),
    (36, P(head=((r(-3), r(17), r(-4)),), jaw=((r(-5), 0, 0),), **E(-4, 10))),
    (46, P(head=((r(-6), r(10), r(-2)),), jaw=((r(-12), 0, 0),), **E(4, 4))),
    (52, P(head=((r(-4), r(4), 0),), jaw=((r(-6), 0, 0),), **lids(0), **E())),
    (55, P(head=((r(-3), r(2), 0),), jaw=((r(-6), 0, 0),), **lids(SHUT), **E())),
    (59, P(head=((r(-3), 0, 0),), jaw=((r(-6), 0, 0),), **lids(0), **E())),
    (72, P(head=((r(-2), r(-16), r(4)),), jaw=((r(-14), 0, 0),), **E(10, -6))),
    (76, P(head=((r(-2), r(-17), r(4)),), jaw=((r(-4), 0, 0),), **E(10, 26))),
    (80, P(head=((r(-2), r(-17), r(4)),), jaw=((r(-14), 0, 0),), **E(10, -4))),
    (92, P(head=((r(-5), r(-8), r(2)),), jaw=((r(-6), 0, 0),), **E(4, 4))),
    (100, P(head=((r(-6), r(-2), 0),), jaw=((r(-8), 0, 0),), **lids(0), **E())),
    (103, P(head=((r(-5), 0, 0),), jaw=((r(-8), 0, 0),), **lids(SHUT), **E())),
    (107, P(head=((r(-3), 0, 0),), jaw=((r(-6), 0, 0),), **lids(0), **E())),
    (120, P(head=((r(-2), 0, 0),), jaw=((r(-6), 0, 0),), **E())),
])
clip('blink', [
    (1, P()),
    (4, P(**lids(SHUT), head=((r(3), 0, 0),))),
    (7, P(**lids(SHUT))),
    (11, P(**lids(r(10)))),
    (14, P()),
])
clip('jaw', [
    (1, P()),
    (4, P(jaw=((r(-34), 0, 0),), head=((r(-8), 0, 0),), ear_L=((0, r(20), 0),), ear_R=((0, r(-20), 0),))),
    (7, P(jaw=((r(2), 0, 0),), head=((r(4), 0, 0),))),
    (10, P(jaw=((r(-22), 0, 0),), head=((r(-4), 0, 0),))),
    (14, P(jaw=((r(0), 0, 0),))),
])
clip('shake', [
    (1, P()),
    (4, P(head=((0, r(-14), r(22)),), jaw=((r(-12), 0, 0),), ear_L=((0, r(25), 0),), ear_R=((0, r(25), 0),))),
    (8, P(head=((0, r(14), r(-22)),), jaw=((r(-6), 0, 0),), ear_L=((0, r(-25), 0),), ear_R=((0, r(-25), 0),))),
    (12, P(head=((0, r(-8), r(14)),), jaw=((r(-10), 0, 0),))),
    (16, P(head=((0, r(4), r(-6)),))),
    (19, P()),
])
clip('roar', [
    (1, P()),
    (8, P(head=((r(-16), 0, 0),), jaw=((r(-40), 0, 0),), ear_L=((0, r(30), 0),), ear_R=((0, r(-30), 0),), **lids(r(-8)))),
    (24, P(head=((r(-14), r(6), 0),), jaw=((r(-38), 0, 0),), ear_L=((0, r(20), 0),), ear_R=((0, r(-20), 0),))),
    (40, P(head=((r(-4), 0, 0),), jaw=((r(-10), 0, 0),))),
])

# ---- bake each head part, weight it fully to its bone, and join everything into one skinned mesh
bpy.ops.object.select_all(action='DESELECT')
for o, bname in PARTS:
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    if not o.modifiers and len(o.data.polygons) < 400:
        md = o.modifiers.new('sub', 'SUBSURF'); md.levels = 1
    for md in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=md.name)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    vg = o.vertex_groups.new(name=bname); vg.add(list(range(len(o.data.vertices))), 1.0, 'REPLACE')
    o.select_set(False)
for o, _ in PARTS: o.select_set(True)
cloth.select_set(True)
first = PARTS[0][0]
bpy.context.view_layer.objects.active = first
bpy.ops.object.join()
first.name = 'lion'
md = first.modifiers.new('rig', 'ARMATURE'); md.object = arm
first.parent = arm

os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=args.out, export_format='GLB', export_apply=False, export_skins=True, export_animations=True,
                          export_animation_mode='NLA_TRACKS', export_force_sampling=True, export_yup=True)
print('EXPORTED', args.out, os.path.getsize(args.out))

if args.preview:
    for t in arm.animation_data.nla_tracks: t.mute = True
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); scene.collection.objects.link(cam)
    cam.location = (1.5, -1.9, 0.9); cam.rotation_euler = Euler((r(76), 0, r(38))); cam.data.lens = 40
    scene.camera = cam
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); scene.collection.objects.link(sun)
    sun.rotation_euler = Euler((r(50), r(10), r(30))); sun.data.energy = 3.5
    w = bpy.data.worlds.new('w'); scene.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.55, 0.6, 0.68, 1)
    scene.render.engine = 'BLENDER_EEVEE_NEXT' if 'BLENDER_EEVEE_NEXT' in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items] else 'BLENDER_EEVEE'
    scene.view_settings.view_transform = 'Standard'
    scene.render.resolution_x = 640; scene.render.resolution_y = 640
    scene.render.filepath = args.preview
    bpy.ops.render.render(write_still=True)
    print('PREVIEW', args.preview)
