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

# Fitted to the swept body (docs/skyline-suits.md, "Fit"): both heroes skinned through every clip the game plays, in each
# bone's frame, so nothing here sits where a tail, an arm, the head or an ear goes. The back is mostly the tail's: at rest
# it lies up the spine (|x| < 0.10, from the back out to y 0.35, z 0.16 to 0.52) and it swings out to |x| 0.17; the arms
# swing back to y 0.12 beside it; in flight the head tips back over the shoulders down to z 0.42. Every piece is a closed
# solid (tests/skyline-fit.mjs counts inside by winding), sits on its own bone's skin or on a part that does, and needs
# no squeezing in the scene: what is modelled here is what is drawn.

# The fan pack as the scene builds it from PACK (lib/skyline-suits.ts): two upright canisters on the shoulder blades,
# either side of the tail (centre x +-0.143, y 0.143, z 0.29 to 0.41, r 0.032), each on a pad on the back, a fan in a
# lip ring on top, the jet out of the bottom.
CX = 0.143; CYB = 0.143; CR = 0.032; CTOP = 0.41; CBOT = 0.29

# ---- Thrusters ---------------------------------------------------------------------------------------- body, cumulative tiers
p = part('thruster-1', 'body', 'thrusters', 1)  # bigger ducted fans: a deeper duct on each canister's top, a trim lip and a grille
for s in (-1, 1):
    p.add(tube(0.044, 0.034, 0.008, 22), 'suit-panel', T(s * CX, CYB, CTOP + 0.012), 'box')
    p.add(torus(0.044, 0.006, 22, 6), 'trim', T(s * CX, CYB, CTOP + 0.029))
    p.add(cyl(0.035, 0.035, 0.012, 18), 'suit-metal', T(s * CX, CYB, CTOP - 0.002))  # the collar it sits on, round the canister's top
    for a in (45, -45): p.add(box(0.074, 0.008, 0.006, 0.002), 'c-dark', T(s * CX, CYB, CTOP + 0.024) @ R('Z', a))
p = part('thruster-2', 'body', 'thrusters', 2)  # twin jet nozzles: a bell under each canister, tipped a little back
for s in (-1, 1):
    M = T(s * CX, CYB, CBOT) @ R('X', -12)
    p.add(cyl(0.027, 0.027, 0.012, 16), 'suit-metal', M @ T(0, 0, 0.002))
    p.add(cyl(0.035, 0.022, 0.03, 16), 'suit-metal', M @ T(0, 0, -0.018), 'cyl')
    p.add(torus(0.024, 0.005, 16, 5), 'trim', M @ T(0, 0, -0.006))
    p.add(cyl(0.03, 0.03, 0.004, 16), 'glow-cyan', M @ T(0, 0, -0.034))
    anchor(f'anchor-jet-{"L" if s > 0 else "R"}', 'body', (M @ Vector((0, 0, -0.045))), (M.to_3x3() @ Vector((0, 0, -1))))
p = part('thruster-3', 'body', 'thrusters', 3)  # afterburner rings: a glowing hoop on three struts round each nozzle mouth
for s in (-1, 1):
    M = T(s * CX, CYB, CBOT) @ R('X', -12)
    p.add(torus(0.038, 0.006, 22, 6), 'glow-burner', M @ T(0, 0, -0.042))
    p.add(torus(0.036, 0.004, 22, 4), 'c-dark', M @ T(0, 0, -0.033))
    for a in (0, 120, 240): p.add(box(0.006, 0.006, 0.03, 0.001), 'suit-metal', M @ R('Z', a) @ T(0.038, 0, -0.03))

# ---- Armour ------------------------------------------------------------------------------------------------------------
# The torso's front is y -0.14 to -0.155 from z 0.28 to 0.39, and the arms hang from |x| 0.179: the chest plate is a
# shell on the front only (|x| under 0.13), so the arm roots and the tail are left free.
p = part('armour-chest-1', 'body', 'armour', 1)  # a chest plate on the front, trimmed top and bottom, the rice-cooker dial as its badge
FR = (math.radians(-136), math.radians(-44))
p.add(ellip_band(0.182, 0.154, 0.076, 0.012, *FR, 16), 'suit-panel', T(0, 0.0, 0.35), 'box')
for z in (0.312, 0.388): p.add(ellip_band(0.186, 0.16, 0.012, 0.008, *FR, 16), 'trim', T(0, 0.0, z), 'box')
p.add(cyl(0.04, 0.042, 0.016, 16), 'trim', T(0, -0.168, 0.352) @ R('X', 90))  # the dial: chrome bezel, red knob with a pointer
p.add(cyl(0.03, 0.032, 0.014, 14), 'suit-metal', T(0, -0.178, 0.352) @ R('X', 90))
p.add(cyl(0.02, 0.02, 0.014, 12), 'c-red', T(0, -0.186, 0.352) @ R('X', 90))
p.add(box(0.006, 0.006, 0.018, 0.001), 'c-dark', T(0, -0.194, 0.36))
for x, z in ((-0.09, 0.374), (0.09, 0.374), (-0.09, 0.328), (0.09, 0.328)): p.add(sphere(0.009, 8, 4), 'suit-metal', T(x, -0.159, z))
for side, s in (('L', 1), ('R', -1)):
    p = part(f'armour-shoulder-2-{side}', f'arm.{side}', 'armour', 2)  # a domed pauldron with a trim rim and bolts, on the arm's top
    M = T(s * 0.224, -0.024, 0.42) @ R('Y', s * 50)
    p.add(sphere(0.058, 16, 10, 0.0), 'suit-panel', M @ S(0.92, 0.95, 0.62), 'box')
    p.add(torus(0.055, 0.007, 24, 6, 0.92, 0.95), 'trim', M @ T(0, 0, 0.004))
    for a in (30, 150, 270): p.add(sphere(0.008, 8, 4), 'suit-metal', M @ R('Z', a) @ T(0.033, 0, 0.03))
    # the lower leg is stubby (z 0 to 0.06, x 0.065 to 0.177, y -0.08 to 0.05): a cuff round the ankle and a plate on the shin
    p = part(f'armour-shin-2-{side}', f'leg.{side}', 'armour', 2)
    p.add(ellip_band(0.064, 0.074, 0.036, 0.01, 0, 2 * math.pi, 24), 'suit-panel', T(s * 0.121, -0.015, 0.03), 'box')
    p.add(ellip_band(0.068, 0.078, 0.008, 0.006, 0, 2 * math.pi, 24), 'trim', T(s * 0.121, -0.015, 0.05), 'box')
    p.add(sphere(0.034, 12, 8, 0.0), 'suit-panel', T(s * 0.121, -0.078, 0.034) @ R('X', 90) @ S(1, 1.2, 0.45))

# ---- Power cells --------------------------------------------------------------------------------------------------------
# The hips at z 0.23 are |x| 0.19 wide, the front y -0.14, the tail behind; the thighs swing forward to y -0.17 at |x|
# 0.08 to 0.17. The belt runs round the front and sides only and stops short of the tail.
def cell(p, at, r=0.03, h=0.06, glow_big=False):
    x, y, z = at
    p.add(cyl(r, r, h, 14), 'suit-cell', T(x, y, z), 'cyl')
    p.add(cyl(r + 0.004, r + 0.004, 0.01, 14), 'suit-metal', T(x, y, z - h / 2 - 0.003))
    p.add(cyl(r * 0.8, r * 0.8, 0.014 if not glow_big else 0.022, 12), 'glow-cyan', T(x, y, z + h / 2 + 0.005))
BELT = (math.radians(-200), math.radians(20))
p = part('cells-1', 'body', 'cells', 1)  # a utility belt round the waist with a big cell either side of its front
p.add(ellip_band(0.168, 0.146, 0.026, 0.008, *BELT, 30), 'suit-metal', T(0, -0.01, 0.262), 'box')
for s in (-1, 1): cell(p, (s * 0.106, -0.164, 0.268), 0.018, 0.042); p.add(box(0.026, 0.012, 0.02, 0.003), 'suit-metal', T(s * 0.106, -0.151, 0.268))
p = part('cells-2', 'body', 'cells', 2)  # two more cells clipped to the belt's front, bigger glowing caps, a charge strip along the belt
for s in (-1, 1): cell(p, (s * 0.06, -0.174, 0.268), 0.017, 0.042, True); p.add(box(0.026, 0.016, 0.02, 0.003), 'suit-metal', T(s * 0.06, -0.16, 0.268))
p.add(ellip_band(0.171, 0.149, 0.005, 0.004, *BELT, 30), 'glow-cyan', T(0, -0.01, 0.277), 'box')

# ---- Shield: wrist cuffs ------------------------------------------------------------------------------------------------
# The arm is round, r 0.06 near the wrist, and its inner side lies against the torso: the cuff wraps the outer side only.
BONE = {'arm.L': ((0.129, -0.02, 0.396), (0.246, -0.029, 0.326)), 'arm.R': ((-0.129, -0.02, 0.396), (-0.246, -0.029, 0.326))}
def frame(at, z, x):  # a matrix at `at` with local z along z and local x toward x (made square to z)
    z = Vector(z).normalized(); x = (Vector(x) - z * Vector(x).dot(z)).normalized(); y = z.cross(x)
    return Matrix(((x.x, y.x, z.x, at[0]), (x.y, y.y, z.y, at[1]), (x.z, y.z, z.z, at[2]), (0, 0, 0, 1)))
for side, s in (('L', 1), ('R', -1)):
    h, t = map(Vector, BONE[f'arm.{side}']); d = (t - h); at = h + d * 0.92; up = Vector((s, -0.1, -0.35)); A = frame(at, d, up)
    p = part(f'emitter-{side}', f'arm.{side}', 'shield', 1)
    p.add(ellip_band(0.058, 0.058, 0.03, 0.006, math.radians(-80), math.radians(80), 16), 'suit-metal', A, 'box')
    for k in (-1, 1): p.add(ellip_band(0.06, 0.06, 0.005, 0.004, math.radians(-80), math.radians(80), 16), 'trim' if k > 0 else 'glow-cyan', A @ T(0, 0, k * 0.017), 'box')
    L = A @ T(0.058, 0, 0) @ R('Y', 90)  # the lens on top of the cuff, facing out, back and up
    p.add(cyl(0.02, 0.023, 0.012, 14), 'suit-metal', L)
    p.add(sphere(0.016, 12, 6, 0.0), 'glow-cyan', L @ T(0, 0, 0.005))
    anchor(f'anchor-shield-{side}', f'arm.{side}', L @ Vector((0, 0, 0.03)), L.to_3x3() @ Vector((0, 0, 1)))

# ---- Tractor beam: the winch dish ---------------------------------------------------------------------------------------
# A small dish on the belly between the belt and the chest plate, looking forward: the beam goes out the front.
p = part('winch-dish', 'body', 'tractor', 1)
WD = Vector((0, -0.17, 0.294))
p.add(box(0.05, 0.03, 0.026, 0.004), 'suit-metal', T(0, -0.152, 0.294))  # its block on the belly
p.add(cyl(0.012, 0.012, 0.03, 10), 'trim', T(0, -0.163, 0.294) @ R('Y', 90))  # the winch drum across the block, wound with line
D = T(*WD) @ R('X', 90)  # local +z looks forward (-y)
cap = bmesh.new(); bmesh.ops.create_uvsphere(cap, u_segments=12, v_segments=8, radius=0.04)
bmesh.ops.delete(cap, geom=[v for v in cap.verts if v.co.z > -0.02], context='VERTS')  # a shallow bowl, open towards +z
for v in cap.verts: v.co.z += 0.04
bmesh.ops.solidify(cap, geom=cap.faces[:], thickness=0.006)
p.add(cap, 'suit-dish', D, 'disc', smooth=False)
p.add(cyl(0.004, 0.004, 0.03, 5), 'suit-metal', D @ T(0, 0, 0.018))
p.add(sphere(0.009, 10, 6), 'glow-cyan', D @ T(0, 0, 0.033))
anchor('anchor-beam', 'body', D @ Vector((0, 0, 0.042)), (0, -1, 0))

# ---- Mini-rocket pods: rice-cooker pots on the hips ---------------------------------------------------------------------
# On the outer thighs, riding the legs: the thigh is |x| 0.205 at z 0.15, the arms never reach below z 0.24.
for side, s in (('L', 1), ('R', -1)):
    p = part(f'pod-{side}', f'leg.{side}', 'pods', 1); P0 = Vector((s * 0.243, -0.005, 0.115)); Pm = T(*P0)  # upright: the pot, the domed lid on top
    p.add(cyl(0.034, 0.034, 0.06, 16), 'suit-pot', Pm @ R('Z', 90 + 90 * s), 'cyl')
    p.add(cyl(0.036, 0.032, 0.01, 16), 'suit-metal', Pm @ T(0, 0, -0.034))
    p.add(torus(0.035, 0.005, 18, 5), 'trim', Pm @ T(0, 0, 0.03))
    p.add(sphere(0.036, 16, 8, 0.0), 'suit-metal', Pm @ T(0, 0, 0.029) @ S(1, 1, 0.42))
    for k in range(3):  # rockets loaded nose up through the lid
        a = math.radians(-90 + 120 * k + 60); q = Vector((math.cos(a) * 0.016, math.sin(a) * 0.016, 0.045)); M = Pm @ T(*q)
        p.add(cyl(0.008, 0.008, 0.022, 8), 'suit-metal', M)
        p.add(cyl(0.0085, 0.0, 0.018, 8), 'c-red', M @ T(0, 0, 0.02))
    p.add(box(0.03, 0.04, 0.03, 0.004), 'suit-metal', T(s * 0.208, -0.005, 0.115))  # bracket to the thigh
    anchor(f'anchor-pod-{side}', f'leg.{side}', Pm @ Vector((0, 0, 0.08)), (0, -0.3, 1))

# ---- Sonic dash: wings on the canisters and fins on the calves -----------------------------------------------------------
p = part('fin-back', 'body', 'dash', 1)
for s in (-1, 1):  # a swept wing out of each canister's outer side, on a clamp ring
    p.add(fin((0.0, 0.06), (0.03, 0.08, -0.02), 0.085, 0.012), 'suit-fin', T(s * (CX + CR - 0.004), CYB - 0.03, 0.405) @ S(s, 1, 1) @ R('X', -90), 'box')
    p.add(torus(CR + 0.003, 0.005, 20, 5), 'suit-metal', T(s * CX, CYB, 0.405))
for side, s in (('L', 1), ('R', -1)):
    p = part(f'fin-calf-{side}', f'leg.{side}', 'dash', 1)  # a fin sticking out and back from the outer ankle, on a plate
    p.add(fin((0.0, 0.05), (0.02, 0.05, 0.05), 0.07, 0.012), 'suit-fin', T(s * 0.19, 0.0, 0.008) @ S(s, 1, 1) @ R('Y', -30), 'box')
    p.add(box(0.016, 0.05, 0.044, 0.003), 'suit-metal', T(s * 0.182, 0.0, 0.03))
    p.add(box(0.004, 0.05, 0.044, 0.001), 'trim', T(s * 0.191, 0.0, 0.03))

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
