# Skyline Guardians, suit upgrades: builds the hover-suit's upgrade parts as rigid pieces that ride the v2 hero bones, and
# exports one meshopt glb per slot into public/art/skyline/suit/.
#   blender -b -P art/blender/skyline_suit_parts.py -- [--out public/art/skyline/suit] [--tex public/art/skyline/suit]
# Frame: Blender, hero model space at rest, the units of dora-v2.glb / enzo-v2.glb (about 1 tall, feet at z 0, facing -y,
# so the back is +y and the hero's left, arm.L, is +x). Both heroes share one rig (bone heads identical, arm tails within
# 1.5 cm), so one set of parts fits both.
# Contract with the scene (docs/skyline-suits.md):
# - every part is a mesh node at the origin, its vertices already where they sit on the hero at rest; extras carry
#   bone, slot and tier. The scene does model.add(part); model.updateMatrixWorld(true); bone.attach(part), as for the
#   fan pack. three.js drops the dot from bone names (arm.L is armL).
# - empties named anchor-* mark where effects start (jet exits, beam, rocket muzzles, shield centre).
# - materials: suit-panel, suit-metal, suit-pot, suit-dish, suit-cell, suit-fin carry no image (the scene loads
#   suit/<name>.webp, repeat 1, the UVs are already in tile units); trim is the hero's trim colour (Dora 0xff9a3a,
#   Enzo 0x9be84a); c-dark and c-red are flat; glow-cyan and glow-burner are unlit glows.
import bpy, bmesh, sys, os, json, math
from mathutils import Vector, Matrix
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
def arg(n, d): return argv[argv.index(n) + 1] if n in argv else d
OUT = os.path.abspath(arg('--out', os.path.join(ROOT, 'public', 'art', 'skyline', 'suit'))); TEX = os.path.abspath(arg('--tex', OUT))
os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True); C = bpy.context; SC = C.scene

# ------------------------------------------------------------------------------------------------------------ materials
TEXMATS = {'suit-panel': 0.3, 'suit-metal': 0.12, 'suit-fin': 0.2, 'suit-dish': 0, 'suit-pot': 0, 'suit-cell': 0}  # tile size (m, model units); 0 = fitted once
FLAT = {'trim': (1.0, 0.6, 0.23), 'c-dark': (0.2, 0.25, 0.29), 'c-red': (0.85, 0.16, 0.12), 'glow-cyan': (0.12, 0.9, 1.0), 'glow-burner': (1.0, 0.16, 0.03)}  # linear, as glTF stores them
MATS = list(TEXMATS) + list(FLAT)
def mk_mat(n):
    m = bpy.data.materials.new(n); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = 0.55
    if n in FLAT:
        b.inputs['Base Color'].default_value = (*FLAT[n], 1)
        if n.startswith('glow'): b.inputs['Emission Color'].default_value = (*FLAT[n], 1); b.inputs['Emission Strength'].default_value = 3.0
    else:
        p = os.path.join(TEX, n + '.webp')
        if os.path.exists(p):
            t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(p); nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
    return m
MAT = {n: mk_mat(n) for n in MATS}

# ------------------------------------------------------------------------------------------------------------ geometry kit
# Each piece is made in its own frame, UV-mapped there, then moved into place by a matrix and appended to its part.
class Part:
    def __init__(s, name, bone, slot, tier): s.name, s.bone, s.slot, s.tier, s.bm = name, bone, slot, tier, bmesh.new()
    def add(s, bm, mat, M, uvmode='box', tile=None, smooth=True):
        uv = bm.loops.layers.uv.verify(); t = tile or TEXMATS.get(mat) or 0.15
        zs = [v.co.z for v in bm.verts]; z0, z1 = min(zs), max(zs); xs = [v.co.x for v in bm.verts]; ys = [v.co.y for v in bm.verts]
        for f in bm.faces:
            f.material_index = MATS.index(mat); f.smooth = smooth; n = f.normal; ax = max(range(3), key=lambda i: abs(n[i]))
            for l in f.loops:
                c = l.vert.co
                if uvmode == 'cyl':  # wrap once round local z (the seam on -x), v up the height
                    a = math.atan2(c.y, c.x) / (2 * math.pi) + 0.5; l[uv].uv = (a, (c.z - z0) / max(z1 - z0, 1e-4) * 0.9 + 0.05)
                elif uvmode == 'disc':  # planar over the piece's xy box, fitted once
                    l[uv].uv = ((c.x - min(xs)) / max(max(xs) - min(xs), 1e-4), (c.y - min(ys)) / max(max(ys) - min(ys), 1e-4))
                else:  # box projection in tile units
                    u, v = [(c.y, c.z), (c.x, c.z), (c.x, c.y)][ax]; l[uv].uv = (u / t, v / t)
        if uvmode == 'cyl':  # a face across the wrap's seam: carry its low u past 1 (the skins repeat) so it doesn't squeeze the whole wrap in
            for f in bm.faces:
                us = [l[uv].uv.x for l in f.loops]
                if max(us) - min(us) > 0.5:
                    for l in f.loops:
                        if l[uv].uv.x < 0.5: l[uv].uv.x += 1.0
        bmesh.ops.transform(bm, matrix=M, verts=bm.verts)
        if M.to_3x3().determinant() < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces[:])  # a mirrored piece keeps its faces outwards
        me = bpy.data.meshes.new('tmp'); bm.to_mesh(me); bm.free(); s.bm.from_mesh(me); bpy.data.meshes.remove(me)
    def build(s):  # only the materials the part uses, in MATS order
        used = sorted({f.material_index for f in s.bm.faces}); remap = {u: i for i, u in enumerate(used)}
        for f in s.bm.faces: f.material_index = remap[f.material_index]
        me = bpy.data.meshes.new(s.name); s.bm.normal_update(); s.bm.to_mesh(me); s.bm.free()
        for u in used: me.materials.append(MAT[MATS[u]])
        o = bpy.data.objects.new(s.name, me); SC.collection.objects.link(o)
        o['bone'], o['slot'], o['tier'] = s.bone, s.slot, s.tier
        return o

def cyl(r1, r2, h, n=16, cap=True):  # along z, centred
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=cap, cap_tris=False, segments=n, radius1=r1, radius2=r2, depth=h); return bm
def tube(r, h, th, n=20):  # open tube with a wall
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=False, segments=n, radius1=r, radius2=r, depth=h)
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=th); return bm
def torus(R, r, n=24, m=8, sx=1.0, sy=1.0):
    bm = bmesh.new(); vs = []
    for i in range(n):
        a = 2 * math.pi * i / n; ring = []
        for j in range(m):
            b = 2 * math.pi * j / m; rr = R + r * math.cos(b); ring.append(bm.verts.new((rr * math.cos(a) * sx, rr * math.sin(a) * sy, r * math.sin(b))))
        vs.append(ring)
    for i in range(n):
        for j in range(m): bm.faces.new((vs[i][j], vs[(i + 1) % n][j], vs[(i + 1) % n][(j + 1) % m], vs[i][(j + 1) % m]))
    return bm
def box(w, d, h, bev=0.006):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(w, d, h), verts=bm.verts)
    if bev: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bev, segments=2, affect='EDGES', profile=0.5)
    return bm
def sphere(r, seg=16, rings=8, zmin=-1.0):  # zmin > -1 cuts a cap off the bottom (a dome)
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=r)
    if zmin > -1:
        cut = [v for v in bm.verts if v.co.z < zmin * r - 1e-6]; bmesh.ops.delete(bm, geom=cut, context='VERTS')
        edge = [e for e in bm.edges if e.is_boundary]; bmesh.ops.holes_fill(bm, edges=edge, sides=0)
    return bm
def ellip_band(rx, ry, h, th, a0=0.0, a1=2 * math.pi, n=32):  # a vertical band round an ellipse (a cuirass, a belt, a shin guard)
    bm = bmesh.new(); full = abs(a1 - a0 - 2 * math.pi) < 1e-6; k = n if full else n + 1; top, bot = [], []
    for i in range(k):
        a = a0 + (a1 - a0) * i / n; x, y = rx * math.cos(a), ry * math.sin(a); bot.append(bm.verts.new((x, y, -h / 2))); top.append(bm.verts.new((x, y, h / 2)))
    for i in range(n if full else n):
        j = (i + 1) % k; bm.faces.new((bot[i], bot[j], top[j], top[i]))
    bm.normal_update()
    for f in bm.faces:  # face outwards
        c = f.calc_center_median();
        if f.normal.dot(Vector((c.x, c.y, 0))) < 0: f.normal_flip()
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=th); return bm
def fin(root, tip, span, th=0.018):  # a swept aerofoil in the xz plane: root chord along z at x 0, tip chord at x span, swept back by tip's offset
    bm = bmesh.new(); (r0, r1), (t0, t1, sweep) = root, tip
    pts = [(0, 0, r0), (0, 0, r1), (span, sweep, t1), (span, sweep, t0)]
    f = [bm.verts.new((x, y, z)) for x, y, z in pts]; bm.faces.new(f); bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=th)
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=0.004, segments=1, affect='EDGES'); return bm

def T(x=0, y=0, z=0): return Matrix.Translation((x, y, z))
def R(ax, deg): return Matrix.Rotation(math.radians(deg), 4, ax)
def S(x, y, z): return Matrix.Diagonal((x, y, z, 1))
def aim(d):  # rotation taking local +z onto direction d
    return Vector((0, 0, 1)).rotation_difference(Vector(d).normalized()).to_matrix().to_4x4()

PARTS, ANCHORS = {}, []
def part(name, bone, slot, tier): p = Part(name, bone, slot, tier); PARTS[name] = p; return p
def anchor(name, bone, at, d=(0, 0, -1)):
    e = bpy.data.objects.new(name, None); e.location = at; e.rotation_euler = Vector((0, 0, 1)).rotation_difference(Vector(d).normalized()).to_euler(); e['bone'] = bone; e.empty_display_size = 0.03
    SC.collection.objects.link(e); ANCHORS.append(e); return e

# Fan pack as the scene builds it (lib/skyline-scene.ts fig()): box centre (0, 0.20, 0.47), fans at (+-0.32, 0.22, 0.55),
# ring r 0.11, jets under them at z 0.35.
FAN = 0.33; FY = 0.22; FZ = 0.55

# ---- Thrusters ---------------------------------------------------------------------------------------- body, cumulative tiers
p = part('thruster-1', 'body', 'thrusters', 1)  # bigger ducted fans: a fat duct with a trim lip and a grille, on a sturdier arm
for s in (-1, 1):
    p.add(tube(0.155, 0.10, 0.026, 24), 'suit-panel', T(s * FAN, FY, FZ), 'box')
    p.add(torus(0.158, 0.022, 28, 8), 'trim', T(s * FAN, FY, FZ + 0.055))
    p.add(torus(0.152, 0.016, 28, 6), 'suit-metal', T(s * FAN, FY, FZ - 0.052))
    for a in (45, -45): p.add(box(0.30, 0.016, 0.014, 0.003), 'c-dark', T(s * FAN, FY, FZ + 0.062) @ R('Z', a))
    p.add(cyl(0.03, 0.03, 0.03, 12), 'suit-metal', T(s * FAN, FY, FZ + 0.06))
    p.add(box(0.12, 0.06, 0.06), 'suit-metal', T(s * 0.185, FY, FZ - 0.01))
p = part('thruster-2', 'body', 'thrusters', 2)  # twin jet nozzles under the ducts, tipped a little back
for s in (-1, 1):
    M = T(s * FAN, FY + 0.01, 0.455) @ R('X', 18)
    p.add(cyl(0.05, 0.065, 0.035, 16), 'suit-metal', M @ T(0, 0, 0.045))
    p.add(cyl(0.085, 0.05, 0.13, 18, cap=False), 'suit-metal', M @ T(0, 0, -0.03), 'cyl', smooth=True)
    p.add(torus(0.07, 0.014, 20, 6), 'trim', M @ T(0, 0, 0.03))
    p.add(cyl(0.075, 0.075, 0.01, 18), 'glow-cyan', M @ T(0, 0, -0.085))
    anchor(f'anchor-jet-{"L" if s > 0 else "R"}', 'body', (M @ Vector((0, 0, -0.1))), (M.to_3x3() @ Vector((0, 0, -1))))
p = part('thruster-3', 'body', 'thrusters', 3)  # afterburner rings: two glowing hoops on struts round each nozzle mouth
for s in (-1, 1):
    M = T(s * FAN, FY + 0.01, 0.455) @ R('X', 18)
    p.add(torus(0.105, 0.016, 24, 6), 'glow-burner', M @ T(0, 0, -0.115))
    p.add(torus(0.09, 0.013, 24, 6), 'glow-burner', M @ T(0, 0, -0.16))
    for a in (0, 120, 240): p.add(box(0.012, 0.012, 0.11, 0.002), 'suit-metal', M @ R('Z', a) @ T(0.1, 0, -0.1))
    p.add(torus(0.096, 0.01, 24, 4), 'c-dark', M @ T(0, 0, -0.09))

# ---- Armour ------------------------------------------------------------------------------------------------------------
p = part('armour-chest-1', 'body', 'armour', 1)  # a cuirass round the torso with an open back for the tail, a chest plate and trim
CY = -0.02
p.add(ellip_band(0.194, 0.152, 0.12, 0.02, math.radians(-232), math.radians(52), 36), 'suit-panel', T(0, CY, 0.335), 'box')
for z in (0.278, 0.392): p.add(ellip_band(0.2, 0.158, 0.016, 0.01, math.radians(-232), math.radians(52), 36), 'trim', T(0, CY, z), 'box')
p.add(sphere(0.12, 16, 10, -0.05), 'suit-panel', T(0, -0.14, 0.33) @ S(1.25, 0.45, 0.85) @ R('X', 90))
p.add(cyl(0.045, 0.045, 0.02, 16), 'trim', T(0, -0.198, 0.345) @ R('X', 90))  # a rice-cooker dial as the chest badge: chrome bezel, red knob with a pointer
p.add(cyl(0.032, 0.034, 0.02, 14), 'suit-metal', T(0, -0.207, 0.345) @ R('X', 90))
p.add(cyl(0.022, 0.022, 0.02, 12), 'c-red', T(0, -0.215, 0.345) @ R('X', 90))
p.add(box(0.006, 0.006, 0.02, 0.001), 'c-dark', T(0, -0.226, 0.355))
for x, z in ((-0.1, 0.39), (0.1, 0.39), (-0.11, 0.27), (0.11, 0.27)): p.add(sphere(0.012, 8, 4), 'suit-metal', T(x, -0.18, z))
for s in (-1, 1):  # side plates over the hips that show from behind, beside the tail
    p.add(box(0.05, 0.1, 0.12), 'suit-panel', T(s * 0.19, 0.06, 0.28) @ R('Z', s * 25))
    p.add(box(0.054, 0.104, 0.02, 0.003), 'trim', T(s * 0.19, 0.06, 0.345) @ R('Z', s * 25))
for s in (-1, 1):  # shoulder-blade plates either side of the tail, edged in trim: what armour-1 shows the chase camera
    M = T(s * 0.15, 0.115, 0.36) @ R('Z', s * 28) @ R('X', -8)
    p.add(box(0.08, 0.03, 0.15), 'suit-panel', M)
    p.add(box(0.092, 0.02, 0.022, 0.004), 'trim', M @ T(0, 0.012, 0.075)); p.add(box(0.092, 0.02, 0.022, 0.004), 'trim', M @ T(0, 0.012, -0.075))
    p.add(box(0.02, 0.02, 0.15, 0.004), 'trim', M @ T(s * 0.042, 0.012, 0))
    for z in (-0.04, 0.04): p.add(sphere(0.011, 8, 4), 'suit-metal', M @ T(0, 0.018, z))
for side, s in (('L', 1), ('R', -1)):
    p = part(f'armour-shoulder-2-{side}', f'arm.{side}', 'armour', 2)  # a domed pauldron with a trim rim and bolts
    M = T(s * 0.205, -0.02, 0.425) @ R('Y', s * 32)
    p.add(sphere(0.092, 16, 10, 0.0), 'suit-panel', M @ S(1.1, 1.15, 0.75), 'box')
    p.add(torus(0.095, 0.014, 24, 6, 1.1, 1.15), 'trim', M @ T(0, 0, 0.004))
    for a in (30, 150, 270): p.add(sphere(0.012, 8, 4), 'suit-metal', M @ R('Z', a) @ T(0.06, 0, 0.05))
    p = part(f'armour-shin-2-{side}', f'leg.{side}', 'armour', 2)  # a shin guard all round the lower leg, a knee cap in front
    p.add(ellip_band(0.11, 0.115, 0.09, 0.016, 0, 2 * math.pi, 28), 'suit-panel', T(s * 0.1, 0.012, 0.075), 'box')
    p.add(ellip_band(0.116, 0.121, 0.018, 0.01, 0, 2 * math.pi, 28), 'trim', T(s * 0.1, 0.012, 0.125), 'box')
    p.add(sphere(0.05, 12, 8, 0.0), 'suit-panel', T(s * 0.1, -0.1, 0.165) @ R('X', 80) @ S(1, 1, 0.5))
    p.add(box(0.07, 0.03, 0.06), 'suit-metal', T(s * 0.1, 0.13, 0.08))

# ---- Power cells --------------------------------------------------------------------------------------------------------
def cell(p, at, glow_big=False):
    x, y, z = at
    p.add(cyl(0.05, 0.05, 0.12, 16, cap=False), 'suit-cell', T(x, y, z), 'cyl')
    p.add(cyl(0.054, 0.054, 0.016, 16), 'suit-metal', T(x, y, z - 0.065))
    p.add(cyl(0.04, 0.04, 0.026 if not glow_big else 0.04, 14), 'glow-cyan', T(x, y, z + 0.068))
p = part('cells-1', 'body', 'cells', 1)  # a utility belt with a big cell on each hip
p.add(ellip_band(0.178, 0.168, 0.036, 0.014, 0, 2 * math.pi, 36), 'suit-metal', T(0, -0.01, 0.228), 'box')
p.add(box(0.07, 0.02, 0.05), 'trim', T(0, -0.185, 0.228))
for s in (-1, 1): cell(p, (s * 0.215, -0.01, 0.24)); p.add(box(0.03, 0.05, 0.03), 'suit-metal', T(s * 0.185, -0.01, 0.23))
p = part('cells-2', 'body', 'cells', 2)  # two more cells at the front hips, bigger glowing caps, a glowing charge ring round the belt
for s in (-1, 1): cell(p, (s * 0.17, 0.105, 0.235), True); p.add(box(0.03, 0.04, 0.03), 'suit-metal', T(s * 0.16, 0.08, 0.23))  # two more on the back hips, beside the tail
p.add(torus(0.185, 0.009, 40, 5, 1.0, 0.95), 'glow-cyan', T(0, -0.01, 0.252))
for s in (-1, 1): p.add(cyl(0.036, 0.036, 0.02, 14), 'glow-cyan', T(s * 0.215, -0.01, 0.306))

# ---- Shield: wrist emitters ---------------------------------------------------------------------------------------------
BONE = {'arm.L': ((0.129, -0.02, 0.396), (0.246, -0.029, 0.326)), 'arm.R': ((-0.129, -0.02, 0.396), (-0.246, -0.029, 0.326))}
for side, s in (('L', 1), ('R', -1)):
    h, t = map(Vector, BONE[f'arm.{side}']); d = (t - h); at = h + d * 0.82; A = T(*at) @ aim(d)
    p = part(f'emitter-{side}', f'arm.{side}', 'shield', 1)
    p.add(cyl(0.082, 0.076, 0.07, 18), 'suit-metal', A, 'cyl')
    p.add(torus(0.083, 0.012, 22, 5), 'trim', A @ T(0, 0, 0.034))
    p.add(torus(0.08, 0.011, 22, 5), 'glow-cyan', A @ T(0, 0, -0.03))
    out = Vector((s, 0.5, 0.6)).normalized(); up = (out - d.normalized() * out.dot(d.normalized())).normalized()  # the lens faces out, back and up
    L = T(*(at + up * 0.078)) @ aim(up)
    p.add(cyl(0.045, 0.05, 0.026, 14), 'suit-metal', L)
    p.add(sphere(0.036, 12, 6, 0.0), 'glow-cyan', L @ T(0, 0, 0.01))
    anchor(f'anchor-shield-{side}', f'arm.{side}', at + up * 0.09, up)

# ---- Tractor beam: the umbrella winch dish ------------------------------------------------------------------------------
# Held up on a boom over the right shoulder, out past the ear, like an umbrella: it never sits on the head's outline.
p = part('winch-dish', 'body', 'tractor', 1)
DC = Vector((-0.44, 0.28, 0.76)); DD = Vector((-0.15, -0.75, 0.6)).normalized()  # dish centre over the right fan, looking forward and up
D = T(*DC) @ aim(DD) @ S(0.72, 0.72, 0.72)
cap = bmesh.new(); bmesh.ops.create_uvsphere(cap, u_segments=8, v_segments=6, radius=0.2)
bmesh.ops.delete(cap, geom=[v for v in cap.verts if v.co.z > -0.1], context='VERTS')  # a shallow octagonal bowl, open towards +z: an umbrella canopy
for v in cap.verts: v.co.z += 0.17
bmesh.ops.solidify(cap, geom=cap.faces[:], thickness=0.012)
p.add(cap, 'suit-dish', D @ R('Z', 22.5), 'disc', smooth=False)
for k in range(8):  # steel ribs out to the canopy's tips
    a = math.radians(45 * k + 22.5); tip = Vector((math.cos(a) * 0.175, math.sin(a) * 0.175, 0.07)); mid = tip * 0.5
    p.add(cyl(0.006, 0.006, tip.length, 5, False), 'suit-metal', D @ T(*mid) @ aim(tip))
    p.add(sphere(0.011, 6, 4), 'suit-metal', D @ T(*tip))
p.add(cyl(0.008, 0.008, 0.17, 6), 'suit-metal', D @ T(0, 0, 0.09))  # the umbrella shaft as the feed horn
p.add(sphere(0.022, 10, 6), 'glow-cyan', D @ T(0, 0, 0.18))
anchor('anchor-beam', 'body', D @ Vector((0, 0, 0.2)), DD)
mast0, mast1 = Vector((-0.13, 0.27, 0.6)), DC + DD * -0.01  # the boom, from the pack's top corner out to the dish
p.add(cyl(0.016, 0.016, (mast1 - mast0).length, 8), 'suit-metal', T(*((mast0 + mast1) / 2)) @ aim(mast1 - mast0))
W = Vector((-0.14, 0.29, 0.64))  # the winch drum at the boom's foot, wound with line
p.add(cyl(0.032, 0.032, 0.08, 14), 'trim', T(*W) @ R('Y', 90), 'cyl')
p.add(cyl(0.038, 0.038, 0.012, 14), 'suit-metal', T(*(W + Vector((0.045, 0, 0)))) @ R('Y', 90)); p.add(cyl(0.038, 0.038, 0.012, 14), 'suit-metal', T(*(W - Vector((0.045, 0, 0)))) @ R('Y', 90))
p.add(box(0.012, 0.012, 0.05, 0.002), 'c-dark', T(*(W + Vector((0.058, 0, -0.02))))); p.add(cyl(0.01, 0.01, 0.025, 6), 'c-red', T(*(W + Vector((0.07, 0, -0.045)))) @ R('Y', 90))

# ---- Mini-rocket pods: rice-cooker pots on the shoulders ----------------------------------------------------------------
for side, s in (('L', 1), ('R', -1)):
    p = part(f'pod-{side}', 'body', 'pods', 1); P0 = Vector((s * 0.33, -0.035, 0.59)); Pm = T(*P0)  # upright: the pot, the domed lid on top
    p.add(cyl(0.08, 0.08, 0.13, 18, cap=False), 'suit-pot', Pm @ R('Z', 90 + 90 * s), 'cyl')
    p.add(cyl(0.08, 0.072, 0.02, 18), 'suit-metal', Pm @ T(0, 0, -0.072))
    p.add(torus(0.082, 0.011, 22, 5), 'trim', Pm @ T(0, 0, 0.065))
    p.add(sphere(0.085, 18, 8, 0.0), 'suit-metal', Pm @ T(0, 0, 0.062) @ S(1, 1, 0.42))
    p.add(torus(0.022, 0.008, 12, 5), 'c-dark', Pm @ T(0, 0.035, 0.1) @ R('X', 90))  # the lid handle
    for k in range(3):  # rockets loaded nose up through the lid, leaning forward a little
        a = math.radians(-90 + 120 * k + 60); q = Vector((math.cos(a) * 0.04, math.sin(a) * 0.04 - 0.01, 0.1)); M = Pm @ T(*q) @ R('X', 12)
        p.add(cyl(0.017, 0.017, 0.05, 10), 'suit-metal', M)
        p.add(cyl(0.018, 0.0, 0.04, 10), 'c-red', M @ T(0, 0, 0.045))
    p.add(box(0.1, 0.05, 0.04), 'suit-metal', T(s * 0.23, -0.035, 0.52))  # bracket to the suit
    anchor(f'anchor-pod-{side}', 'body', Pm @ Vector((0, -0.01, 0.17)), (0, -0.3, 1))

# ---- Sonic dash: aerofoil fins on the back and the calves ---------------------------------------------------------------
p = part('fin-back', 'body', 'dash', 1)
for s in (-1, 1):  # a V of swept fins rising from the pack's top corners
    p.add(fin((0.0, 0.15), (0.03, 0.1, 0.13), 0.24, 0.02), 'suit-fin', T(s * 0.11, 0.27, 0.56) @ S(s, 1, 1) @ R('Y', -40), 'box')
    p.add(box(0.05, 0.08, 0.03), 'suit-metal', T(s * 0.11, 0.3, 0.6))
for side, s in (('L', 1), ('R', -1)):
    p = part(f'fin-calf-{side}', f'leg.{side}', 'dash', 1)  # a fin sticking out and back from the outer calf
    p.add(fin((0.0, 0.12), (0.03, 0.08, 0.1), 0.12, 0.016), 'suit-fin', T(s * 0.19, 0.04, 0.03) @ S(s, 1, 1) @ R('Y', -20), 'box')
    p.add(box(0.03, 0.06, 0.1), 'suit-metal', T(s * 0.195, 0.04, 0.09))
    p.add(box(0.008, 0.06, 0.1, 0.002), 'trim', T(s * 0.212, 0.04, 0.09))

# ------------------------------------------------------------------------------------------------------------ build, stats, export
FILES = {'thrusters': 'suit-thrusters', 'armour': 'suit-armour', 'cells': 'suit-cells', 'shield': 'suit-shield', 'tractor': 'suit-tractor', 'pods': 'suit-pods', 'dash': 'suit-dash'}
OBJ = {n: p.build() for n, p in PARTS.items()}
def tris(o): return sum(len(q.vertices) - 2 for q in o.data.polygons)
stats = {n: {'bone': o['bone'], 'slot': o['slot'], 'tier': o['tier'], 'tris': tris(o), 'mats': [m.name for m in o.data.materials]} for n, o in OBJ.items()}
print('STATS', json.dumps(stats)); print('TOTAL_TRIS', sum(v['tris'] for v in stats.values()))
for m in bpy.data.materials:  # tile skins stay out of the glb: the scene loads suit/<name>.webp by material name
    if m.node_tree:
        for n in [n for n in m.node_tree.nodes if n.type == 'TEX_IMAGE']: m.node_tree.nodes.remove(n)
        if m.name in TEXMATS: m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (1, 1, 1, 1)
for slot, f in FILES.items():
    for o in SC.objects: o.select_set(False)
    for o in list(OBJ.values()) + ANCHORS:
        if (o.get('slot') == slot) or (o in ANCHORS and o.name.split('-')[1] == {'thrusters': 'jet', 'shield': 'shield', 'tractor': 'beam', 'pods': 'pod'}.get(slot)): o.select_set(True)
    for o in ANCHORS:
        if o.select_get(): o['slot'] = slot
    path = os.path.join(OUT, f + '.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=False, export_animations=False, export_extras=True,
                              export_image_format='NONE', export_meshopt_compression_enable=True, export_yup=True)
    print('EXPORTED', f, os.path.getsize(path))
