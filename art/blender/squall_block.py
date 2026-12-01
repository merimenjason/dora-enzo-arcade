# Squall's set: the pieces of a 1970s HDB slab block in Ang Mo Kio, and the estate round it, exported as one .glb kit.
# Run: blender -b -P art/blender/squall_block.py -- --out public/art/squall/block.glb [--preview out.png]
#
# The game builds the block from these pieces (lib/squall-scene.ts places one facade module per bay and floor along
# the curve, from the layout in lib/squall-game.ts), so each piece is its own named mesh with its origin where the game
# expects it:
#   mod-window, mod-ledge, mod-aircon, mod-stair, mod-pipe  one bay of one floor of the facade (3.2 m wide, 2.8 m tall),
#       origin at the bottom middle of the bay on the outside face of the wall; outside is -Y (+Z in three.js)
#   corridor     the strip of corridor and flat behind one bay, where Enzo runs
#   voiddeck     one bay of the open void deck under the block (3.4 m tall)
#   roof         one bay of the roof parapet; tank a water tank on the roof
#   pole         a stout bamboo laundry pole, sticking straight out (-Y) from the wall, 2.6 m (its holder is in mod-window)
#   peg          a plastic clothes peg clipped over the pole (the washing itself is drawn from Codex's laundry.webp)
#   crow, crow-wing   a house crow and one wing (the game mirrors it and flaps both)
#   basket       Enzo's rattan laundry basket
#   grounds      the estate in front of the block: grass, paths, the playground; tree and lamp, instanced round it
# Materials are flat colours named for what they are; the game paints the wall, the louvre windows, the vent blocks, the
# bamboo, the grounds, the washing and the sky with Codex's textures (public/art/squall/*.webp). The block's pieces carry
# baked ambient occlusion in a vertex colour (see the end of this file). Sizes in metres.
import bpy, bmesh, sys, math, argparse, os
from mathutils import Vector, Matrix

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
ap = argparse.ArgumentParser()
ap.add_argument('--out', required=True)
ap.add_argument('--preview', default='')
args = ap.parse_args(argv)

BAY_W, FLOOR_H, VOID_H = 3.2, 2.8, 3.4
W2 = BAY_W / 2
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

mats = {}
def mat(name, rgb, rough=0.8, emit=0.0, alpha=1.0):
    if name in mats: return mats[name]
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = rough
    if emit:
        b.inputs['Emission Color'].default_value = (*rgb, 1); b.inputs['Emission Strength'].default_value = emit
    if alpha < 1:
        b.inputs['Alpha'].default_value = alpha
    mats[name] = m
    return m

M = {
    'facade': mat('facade', (0.96, 0.92, 0.82)), 'trim': mat('trim', (0.9, 0.88, 0.82)), 'frame': mat('frame', (0.45, 0.58, 0.6), 0.4),
    'glass': mat('glass', (0.62, 0.78, 0.82), 0.1, alpha=0.55), 'interior': mat('interior', (0.95, 0.86, 0.7)), 'floor': mat('floor', (0.78, 0.74, 0.68), 0.5),
    'door': mat('door', (0.55, 0.32, 0.2)), 'gate': mat('gate', (0.3, 0.34, 0.36), 0.4), 'lamp': mat('lamp', (1.0, 0.96, 0.82), 0.3, emit=3.0),
    'metal': mat('metal', (0.62, 0.64, 0.66), 0.35), 'bamboo': mat('bamboo', (0.83, 0.68, 0.38), 0.55), 'bamboo-node': mat('bamboo-node', (0.66, 0.5, 0.26), 0.6),
    'pipe': mat('pipe', (0.55, 0.62, 0.68), 0.5), 'aircon': mat('aircon', (0.93, 0.93, 0.9), 0.5), 'grille': mat('grille', (0.35, 0.37, 0.4), 0.5),
    'vent': mat('vent', (0.88, 0.86, 0.8)), 'shadow': mat('shadow', (0.25, 0.24, 0.26)), 'pot': mat('pot', (0.75, 0.4, 0.25)), 'leaf': mat('leaf', (0.3, 0.6, 0.28)),
    'grass': mat('grass', (0.42, 0.62, 0.3)), 'path': mat('path', (0.68, 0.66, 0.62), 0.4), 'rubber': mat('rubber', (0.78, 0.3, 0.26)), 'tile': mat('tile', (0.82, 0.78, 0.72), 0.4),
    'play-red': mat('play-red', (0.88, 0.2, 0.16), 0.4), 'play-yellow': mat('play-yellow', (0.98, 0.78, 0.15), 0.4), 'play-blue': mat('play-blue', (0.2, 0.45, 0.85), 0.4),
    'bark': mat('bark', (0.38, 0.28, 0.2)), 'canopy': mat('canopy', (0.28, 0.52, 0.26)), 'tank': mat('tank', (0.8, 0.8, 0.78)), 'letterbox': mat('letterbox', (0.75, 0.2, 0.18)),
    'cloth': mat('cloth', (1, 1, 1), 0.9), 'cloth-b': mat('cloth-b', (1, 1, 1), 0.9), 'crow': mat('crow', (0.12, 0.12, 0.14), 0.6), 'crow-grey': mat('crow-grey', (0.32, 0.32, 0.34), 0.6),
    'beak': mat('beak', (0.18, 0.17, 0.17), 0.4), 'crow-eye': mat('crow-eye', (0.8, 0.7, 0.3), 0.2), 'rattan': mat('rattan', (0.78, 0.58, 0.3), 0.8),
    # painted in the game: a louvre window, the vent-block wall, the estate's grounds, a plastic clothes peg
    'louvre': mat('louvre', (1, 1, 1), 0.3), 'ventwall': mat('ventwall', (1, 1, 1)), 'ground': mat('ground', (1, 1, 1)), 'peg': mat('peg', (1, 1, 1), 0.4),
}

def quad(group, corners, m, uv=((0, 0), (1, 0), (1, 1), (0, 1))):
    """a flat four-cornered face with its own uvs (for the painted window, vent-block and ground textures)"""
    me = bpy.data.meshes.new(group); me.from_pydata([Vector(c) for c in corners], [], [(0, 1, 2, 3)])
    me.uv_layers.new(name='UVMap')
    for li, l in enumerate(me.uv_layers[0].data): l.uv = uv[li]
    o = bpy.data.objects.new(group, me); scene.collection.objects.link(o); o.data.materials.append(M[m])
    o['own_uv'] = True
    return keep(group, o)

PARTS = {}
def keep(group, o):
    PARTS.setdefault(group, []).append(o); return o

def box(group, x, y, z, m, rot=None):
    """a box spanning x=(x0,x1), y=(y0,y1), z=(z0,z1)"""
    bpy.ops.mesh.primitive_cube_add(size=1, location=((x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2))
    o = bpy.context.object; o.scale = (x[1] - x[0], y[1] - y[0], z[1] - z[0])
    if rot: o.rotation_euler = rot
    o.data.materials.append(M[m]); return keep(group, o)

def cyl(group, loc, r, depth, m, rot=(0, 0, 0), verts=12, r2=None):
    if r2 is None: bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=depth, location=loc, rotation=rot)
    else: bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=r2, depth=depth, location=loc, rotation=rot)
    o = bpy.context.object; o.data.materials.append(M[m])
    for p in o.data.polygons: p.use_smooth = True
    return keep(group, o)

def ball(group, loc, scale, m, seg=12, ring=8):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=ring, radius=1, location=loc)
    o = bpy.context.object; o.scale = scale; o.data.materials.append(M[m])
    for p in o.data.polygons: p.use_smooth = True
    return keep(group, o)

# ---------------------------------------------------------------- the facade modules
def wall_with_window(g, hole=(-1.15, 1.15, 0.8, 2.45)):
    x0, x1, z0, z1 = hole
    box(g, (-W2, W2), (0, 0.25), (0, z0), 'facade')
    box(g, (-W2, W2), (0, 0.25), (z1, FLOOR_H), 'facade')
    box(g, (-W2, x0), (0, 0.25), (z0, z1), 'facade')
    box(g, (x1, W2), (0, 0.25), (z0, z1), 'facade')
    # the slab edge: a band at every floor, and the sill
    box(g, (-W2, W2), (-0.09, 0), (0, 0.24), 'trim')
    box(g, (x0 - 0.1, x1 + 0.1), (-0.13, 0.25), (z0 - 0.07, z0 + 0.01), 'trim')
    box(g, (x0 - 0.1, x1 + 0.1), (-0.06, 0.02), (z1, z1 + 0.06), 'trim')
    # the frame: sides, top, bottom and the middle mullion
    for (a, b) in ((x0, x0 + 0.05), (x1 - 0.05, x1), (-0.025, 0.025)):
        box(g, (a, b), (-0.02, 0.06), (z0, z1), 'frame')
    box(g, (x0, x1), (-0.02, 0.06), (z0, z0 + 0.05), 'frame'); box(g, (x0, x1), (-0.02, 0.06), (z1 - 0.05, z1), 'frame')
    # left half: the painted glass louvres (Codex's louvre.webp), set just behind the frame
    quad(g, ((x0 + 0.05, 0.03, z0 + 0.05), (-0.025, 0.03, z0 + 0.05), (-0.025, 0.03, z1 - 0.05), (x0 + 0.05, 0.03, z1 - 0.05)), 'louvre')
    # right half: a casement window swung open outwards on its hinge
    hw = x1 - 0.05
    pane = 1.05
    ang = math.radians(62)
    cx, cy = hw - math.cos(ang) * pane / 2, -math.sin(ang) * pane / 2
    for (dz0, dz1) in ((z0 + 0.03, z0 + 0.08), (z1 - 0.08, z1 - 0.03)):
        box(g, (cx - pane / 2, cx + pane / 2), (cy - 0.02, cy + 0.02), (dz0, dz1), 'frame', rot=(0, 0, ang))
    o = box(g, (cx - pane / 2, cx + pane / 2), (cy - 0.006, cy + 0.006), (z0 + 0.08, z1 - 0.08), 'glass', rot=(0, 0, ang))
    for s in (-1, 1):
        ex, ey = hw - math.cos(ang) * (pane / 2 + s * pane / 2), -math.sin(ang) * (pane / 2 + s * pane / 2)
        box(g, (ex - 0.025, ex + 0.025), (ey - 0.025, ey + 0.025), (z0 + 0.03, z1 - 0.03), 'frame')

def holder(g):
    # the pole holder: a steel plate bolted under the sill, a stout bracket arm, and the sleeve the bamboo pole slots into
    box(g, (-0.16, 0.16), (-0.03, 0.0), (0.4, 0.84), 'metal')
    for z in (0.46, 0.78):
        for x in (-0.11, 0.11): cyl(g, (x, -0.04, z), 0.022, 0.03, 'grille', rot=(math.radians(90), 0, 0), verts=8)
    box(g, (-0.03, 0.03), (-0.3, 0.0), (0.38, 0.47), 'metal', rot=(math.radians(-24), 0, 0))
    cyl(g, (0, -0.18, 0.62), 0.1, 0.34, 'metal', rot=(math.radians(90), 0, 0), verts=14)
    cyl(g, (0, -0.35, 0.62), 0.112, 0.03, 'grille', rot=(math.radians(90), 0, 0), verts=14)

wall_with_window('mod-window'); holder('mod-window')

wall_with_window('mod-ledge')
box('mod-ledge', (-W2, W2), (-0.62, 0), (0.02, 0.17), 'trim')
box('mod-ledge', (-W2, W2), (-0.64, -0.56), (0.17, 0.32), 'trim')
for x in (-1.1, 1.05):
    cyl('mod-ledge', (x, -0.35, 0.3), 0.12, 0.26, 'pot', r2=0.09)
    ball('mod-ledge', (x, -0.35, 0.5), (0.17, 0.15, 0.17), 'leaf')

wall_with_window('mod-aircon')
box('mod-aircon', (-1.3, 1.3), (-0.75, 0), (0.0, 0.14), 'trim')
box('mod-aircon', (-1.0, 0.1), (-0.62, -0.12), (0.14, 0.78), 'aircon')
cyl('mod-aircon', (-0.45, -0.63, 0.46), 0.24, 0.03, 'grille', rot=(math.radians(90), 0, 0), verts=20)
for k in range(5):
    box('mod-aircon', (-0.69, -0.21), (-0.655, -0.645), (0.27 + k * 0.08, 0.285 + k * 0.08), 'aircon')
cyl('mod-aircon', (0.0, -0.4, 0.95), 0.02, 0.9, 'pipe', rot=(0, math.radians(90), 0), verts=6)

# the stairwell: a wall of decorative breeze blocks (vent blocks) that Dora climbs like a ladder
g = 'mod-stair'
box(g, (-W2, W2), (0.05, 0.25), (0, FLOOR_H), 'shadow')
box(g, (-W2, -1.35), (-0.05, 0.25), (0, FLOOR_H), 'facade'); box(g, (1.35, W2), (-0.05, 0.25), (0, FLOOR_H), 'facade')
box(g, (-W2, W2), (-0.09, 0.05), (0, 0.24), 'trim')
# Codex's vent-block painting, four blocks across; a frame of concrete round it
quad(g, ((-1.35, -0.04, 0.24), (1.35, -0.04, 0.24), (1.35, -0.04, FLOOR_H), (-1.35, -0.04, FLOOR_H)), 'ventwall', ((0, 0), (1, 0), (1, 0.95), (0, 0.95)))
for x in (-1.35, 1.35):
    box(g, (x - 0.06, x + 0.06), (-0.1, 0.05), (0.24, FLOOR_H), 'trim')

# a stretch of plain wall with the drainpipe, and a small bathroom louvre window
g = 'mod-pipe'
box(g, (-W2, W2), (0, 0.25), (0, 1.6), 'facade'); box(g, (-W2, W2), (0, 0.25), (2.35, FLOOR_H), 'facade')
box(g, (-W2, 0.5), (0, 0.25), (1.6, 2.35), 'facade'); box(g, (1.2, W2), (0, 0.25), (1.6, 2.35), 'facade')
box(g, (0.5, 1.2), (0.1, 0.25), (1.6, 2.35), 'shadow')
quad(g, ((0.5, 0.05, 1.6), (1.2, 0.05, 1.6), (1.2, 0.05, 2.35), (0.5, 0.05, 2.35)), 'louvre', ((0.52, 0.05), (0.95, 0.05), (0.95, 0.95), (0.52, 0.95)))
box(g, (0.45, 1.25), (-0.1, 0.25), (1.55, 1.6), 'trim')
box(g, (-W2, W2), (-0.09, 0), (0, 0.24), 'trim')
cyl(g, (-0.2, -0.16, FLOOR_H / 2), 0.075, FLOOR_H, 'pipe', verts=14)
for z in (0.6, 2.1):
    box(g, (-0.32, -0.08), (-0.1, 0.0), (z - 0.03, z + 0.03), 'metal')
cyl(g, (-0.2, -0.16, 0.26), 0.09, 0.06, 'pipe', verts=14)

# ---------------------------------------------------------------- inside: the corridor strip behind each bay
g = 'corridor'
box(g, (-W2, W2), (0.25, 2.8), (0.5, 0.56), 'floor')
box(g, (-W2, W2), (0.25, 2.8), (0.0, 0.5), 'interior')
box(g, (-W2, W2), (2.8, 2.95), (0, FLOOR_H), 'interior')
box(g, (-W2, W2), (0.25, 2.95), (FLOOR_H - 0.08, FLOOR_H), 'interior')
box(g, (-0.55, 0.45), (2.76, 2.8), (0.56, 2.45), 'door')
box(g, (-0.6, 0.5), (2.72, 2.76), (2.45, 2.52), 'gate')
for k in range(7):
    x = -0.55 + k * 0.16
    box(g, (x, x + 0.025), (2.7, 2.72), (0.56, 2.45), 'gate')
box(g, (-0.6, 0.6), (1.4, 1.5), (FLOOR_H - 0.14, FLOOR_H - 0.08), 'lamp')
box(g, (1.0, 1.45), (2.6, 2.8), (1.2, 1.7), 'letterbox')

# ---------------------------------------------------------------- the void deck, the roof
g = 'voiddeck'
box(g, (-W2, W2), (-1.2, 7.0), (-0.05, 0.05), 'tile')
box(g, (-W2, W2), (-0.15, 7.0), (VOID_H - 0.25, VOID_H), 'trim')
box(g, (-W2 - 0.25, -W2 + 0.25), (0.0, 0.5), (0, VOID_H - 0.25), 'facade')
box(g, (-W2, W2), (7.0, 7.2), (0, VOID_H), 'interior')
box(g, (-W2, W2), (-0.09, 0), (VOID_H - 0.25, VOID_H), 'trim')
box(g, (-0.5, 0.6), (2.4, 2.6), (VOID_H - 0.32, VOID_H - 0.26), 'lamp')

g = 'end'
box(g, (-0.3, 0.3), (-0.1, 7.2), (0, FLOOR_H), 'facade')
box(g, (-0.34, 0.34), (-0.14, 7.2), (0, 0.24), 'trim')
g = 'roof'
box(g, (-W2, W2), (-0.1, 0.25), (0, 1.05), 'facade')
box(g, (-W2, W2), (-0.16, 0.3), (1.05, 1.15), 'trim')
box(g, (-W2, W2), (0.25, 5.0), (0.0, 0.1), 'trim')
g = 'tank'
box(g, (-1.0, 1.0), (1.0, 3.0), (0.1, 1.6), 'tank'); box(g, (-1.05, 1.05), (0.95, 3.05), (1.6, 1.7), 'trim')
box(g, (0.3, 0.6), (0.6, 1.0), (0.1, 1.8), 'metal')

# ---------------------------------------------------------------- the bamboo pole
g = 'pole'
L = 2.6
# a stout bamboo pole: the painted bamboo (bamboo.webp) runs along it, swollen nodes, a cut end showing the hollow
o = cyl(g, (0, -L / 2, 0), 0.068, L, 'bamboo', rot=(math.radians(90), 0, 0), verts=16); o['bamboo_uv'] = True
for k in range(1, 6):
    cyl(g, (0, -k * L / 6 + 0.1, 0), 0.077, 0.05, 'bamboo-node', rot=(math.radians(90), 0, 0), verts=16)
cyl(g, (0, -L - 0.005, 0), 0.07, 0.012, 'bamboo-node', rot=(math.radians(90), 0, 0), verts=16)
cyl(g, (0, -L - 0.012, 0), 0.045, 0.006, 'shadow', rot=(math.radians(90), 0, 0), verts=16)

# a plastic clothes peg, clipped over the pole (origin at the pole's centre); the game tints each one
g = 'peg'
for x in (-0.014, 0.014):
    box(g, (x - 0.011, x + 0.011), (-0.018, 0.018), (-0.14, 0.035), 'peg', rot=(0, math.radians(8 if x > 0 else -8), 0))
cyl(g, (0, 0, -0.03), 0.02, 0.05, 'metal', rot=(0, math.radians(90), 0), verts=8)

# ---------------------------------------------------------------- a house crow
g = 'crow'
ball(g, (0, 0, 0.2), (0.11, 0.2, 0.1), 'crow')
ball(g, (0, -0.2, 0.3), (0.075, 0.08, 0.075), 'crow-grey')
cyl(g, (0, -0.31, 0.29), 0.025, 0.1, 'beak', rot=(math.radians(90), 0, 0), r2=0.004, verts=8)
for s in (-1, 1):
    ball(g, (s * 0.05, -0.25, 0.32), (0.014, 0.01, 0.014), 'crow-eye', 8, 6)
bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=0.09, radius2=0.02, depth=0.22, location=(0, 0.27, 0.22), rotation=(math.radians(-80), 0, math.radians(45)))
o = bpy.context.object; o.scale = (1, 0.35, 1); o.data.materials.append(M['crow']); keep(g, o)
for s in (-1, 1):
    cyl(g, (s * 0.04, -0.02, 0.06), 0.012, 0.12, 'beak', verts=6)
g = 'crow-wing'
bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=0.12, radius2=0.03, depth=0.36, location=(0.18, 0.02, 0), rotation=(0, math.radians(90), 0))
o = bpy.context.object; o.scale = (0.25, 1, 1); o.data.materials.append(M['crow']); keep(g, o)

# ---------------------------------------------------------------- Enzo's basket
g = 'basket'
cyl(g, (0, 0, 0.14), 0.22, 0.28, 'rattan', verts=18, r2=0.26)
bpy.ops.mesh.primitive_torus_add(major_radius=0.26, minor_radius=0.025, location=(0, 0, 0.28)); o = bpy.context.object; o.data.materials.append(M['rattan']); keep(g, o)
for k, (x, y, c) in enumerate(((-0.08, 0, 'play-blue'), (0.08, 0.05, 'cloth'), (0.0, -0.07, 'play-red'), (0.06, -0.06, 'play-yellow'))):
    ball(g, (x, y, 0.3), (0.13, 0.11, 0.07), c)

# ---------------------------------------------------------------- the estate
g = 'grounds'
# Codex's painting of the estate seen from above (ground.webp): the wet footpath, the car park, the playground, the
# grass; its top strip (the void deck's tiles) is left off, the block's own void deck is there
quad(g, ((-40, -61.2, -0.04), (40, -61.2, -0.04), (40, -1.2, -0.04), (-40, -1.2, -0.04)), 'ground', ((0, 0), (1, 0), (1, 0.76), (0, 0.76)))
# a stone table and stools under the block's end, and the dragon playground's slide in 3D where the painting has it
cyl(g, (-9, -9, 0.4), 0.55, 0.08, 'tile', verts=16); cyl(g, (-9, -9, 0.2), 0.12, 0.4, 'tile', verts=8)
for k in range(4):
    a = k * math.pi / 2
    cyl(g, (-9 + math.cos(a) * 0.95, -9 + math.sin(a) * 0.95, 0.2), 0.16, 0.4, 'tile', verts=10)

g = 'tree'
cyl(g, (0, 0, 1.8), 0.22, 3.6, 'bark', verts=8, r2=0.16)
for (x, y, z, r) in ((0, 0, 4.2, 2.4), (1.6, 0.4, 3.8, 1.7), (-1.5, -0.3, 3.9, 1.8), (0.3, 1.4, 4.0, 1.6), (-0.4, -1.4, 3.9, 1.5), (0.5, 0.2, 5.0, 1.6)):
    ball(g, (x, y, z), (r, r, r * 0.55), 'canopy', 10, 6)
g = 'lamp-post'
cyl(g, (0, 0, 2.2), 0.06, 4.4, 'metal', verts=6)
box(g, (-0.18, 0.18), (-0.18, 0.18), (4.4, 4.6), 'lamp')

# ---------------------------------------------------------------- more helpers: free-form meshes, rods, leaf cards
def mesh(group, verts, faces, m):
    me = bpy.data.meshes.new(group); me.from_pydata([Vector(v) for v in verts], [], faces)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(group, me); scene.collection.objects.link(o); o.data.materials.append(M[m])
    return keep(group, o)

def prism(group, bot, top, m):
    """a box whose bottom and top are different rectangles, each (x0, x1, y0, y1, z): car cabins, the dragon's head"""
    (a0, a1, b0, b1, z0), (c0, c1, d0, d1, z1) = bot, top
    v = [(a0, b0, z0), (a1, b0, z0), (a1, b1, z0), (a0, b1, z0), (c0, d0, z1), (c1, d0, z1), (c1, d1, z1), (c0, d1, z1)]
    return mesh(group, v, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], m)

def sweep_x(group, prof, x0, x1, m):
    """a closed (y, z) outline swept along x from x0 to x1: the drain's channel, the linkway's curved roof"""
    n = len(prof)
    v = [(x0, y, z) for (y, z) in prof] + [(x1, y, z) for (y, z) in prof]
    f = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))]
    return mesh(group, v, f, m)

def rod(group, a, b, r, m, r2=None, verts=8):
    """a round rod (tapering to r2) from point a to point b: branches, bicycle tubes, horns"""
    a, b = Vector(a), Vector(b); d = b - a
    return cyl(group, tuple((a + b) / 2), r, d.length, m, rot=d.to_track_quat('Z', 'Y').to_euler(), verts=verts, r2=r2)

def card(g, c, w, h, yaw, tilt=0.0, m='leaves'):
    """a leaf card: a w x h quad standing up and facing along yaw, tipped back by tilt (90 degrees lies flat); uvs 0..1"""
    R = Matrix.Rotation(yaw, 3, 'Z') @ Matrix.Rotation(tilt, 3, 'X')
    return quad(g, [tuple(Vector(c) + R @ Vector(p)) for p in ((-w / 2, 0, -h / 2), (w / 2, 0, -h / 2), (w / 2, 0, h / 2), (-w / 2, 0, h / 2))], m)

def tuft(g, c, s, rnd):
    """a clump of leaves: two crossed upright cards and one lying nearly flat across them (it is what reads from above)"""
    a = rnd.uniform(0, math.pi)
    card(g, c, s, s * 0.7, a); card(g, c, s, s * 0.7, a + math.pi / 2)
    card(g, c, s * 1.15, s * 1.15, rnd.uniform(0, math.pi), math.radians(90 + rnd.uniform(-22, 22)))

import random
for k, v in {
    # painted in the game: the leaf clusters (transparent), the dragon's mosaic tiles, the corridor parapet
    'leaves': ((1, 1, 1), 0.6), 'mosaic': ((1, 1, 1), 0.35), 'parapet': ((1, 1, 1), 0.8),
    'canopy-dark': ((0.1, 0.22, 0.12), 0.7), 'sand': ((0.84, 0.74, 0.54), 0.9), 'play-orange': ((0.96, 0.45, 0.12), 0.4),
    'car-red': ((0.7, 0.09, 0.07), 0.25), 'car-white': ((0.9, 0.9, 0.87), 0.25), 'car-glass': ((0.16, 0.22, 0.26), 0.08),
    'tyre': ((0.07, 0.07, 0.08), 0.7), 'chrome': ((0.82, 0.84, 0.86), 0.15), 'car-light': ((1.0, 0.95, 0.75), 0.2), 'car-tail': ((0.85, 0.12, 0.08), 0.3),
    'linkway-roof': ((0.13, 0.3, 0.22), 0.4), 'concrete': ((0.6, 0.6, 0.57), 0.85),
    'drain-water': ((0.42, 0.5, 0.5), 0.05), 'puddle': ((0.2, 0.24, 0.28), 0.03),
}.items(): M[k] = mat(k, v[0], v[1])

# ---------------------------------------------------------------- the estate's big trees
# A rain tree: a short thick trunk forking into wide limbs, under a huge flat-topped umbrella (14 m across, 7-10 m up)
g = 'raintree-trunk'
cyl(g, (0, 0, 0.3), 0.9, 0.6, 'bark', r2=0.58, verts=10)
cyl(g, (0, 0, 1.2), 0.58, 1.2, 'bark', r2=0.5, verts=10)
for k in range(5):
    a = k * 2 * math.pi / 5 + 0.4
    at = lambda r, z, da=0.0: (r * math.cos(a + da), r * math.sin(a + da), z)
    rod(g, at(0.15, 1.6), at(2.1, 4.5), 0.38, 'bark', r2=0.28)
    ball(g, at(2.1, 4.5), (0.29, 0.29, 0.29), 'bark', 8, 6)
    rod(g, at(2.1, 4.5), at(4.3, 7.0), 0.28, 'bark', r2=0.15)
    for da in (-0.4, 0.4): rod(g, at(3.0, 5.6), at(5.0, 7.6, da), 0.15, 'bark', r2=0.07, verts=6)
g = 'raintree-canopy'
rnd = random.Random(5)
for k in range(64):
    r = 5.6 * math.sqrt((k + 0.5) / 64) + rnd.uniform(-0.3, 0.3); a = k * 2.39996  # a golden-angle spiral over the disc
    tuft(g, (r * math.cos(a), r * math.sin(a), 9.0 - 1.3 * (r / 5.6) ** 2 + rnd.uniform(-0.25, 0.25)), rnd.uniform(2.5, 3.0), rnd)
for k in range(14):  # a lower layer, to fill the underside seen from the ground
    r = rnd.uniform(1.0, 4.5); a = rnd.uniform(0, 2 * math.pi)
    tuft(g, (r * math.cos(a), r * math.sin(a), 7.7), 2.6, rnd)
# the dark wet heart of the crown, showing between the leaf clusters
ball(g, (0, 0, 8.4), (3.4, 3.4, 0.95), 'canopy-dark', 10, 6)
for k in range(6):
    a = k * math.pi / 3 + 0.3
    ball(g, (3.6 * math.cos(a), 3.6 * math.sin(a), 8.1), (2.3, 2.3, 0.75), 'canopy-dark', 10, 6)

# An angsana: a taller trunk, a rounded dome of a crown (9 m across, top about 11 m) with weeping edges
g = 'angsana-trunk'
cyl(g, (0, 0, 0.25), 0.7, 0.5, 'bark', r2=0.4, verts=10)
cyl(g, (0, 0, 2.3), 0.4, 3.6, 'bark', r2=0.32, verts=10)
for k in range(4):
    a = k * math.pi / 2 + 0.6
    at = lambda r, z, da=0.0: (r * math.cos(a + da), r * math.sin(a + da), z)
    rod(g, at(0.1, 3.8), at(1.8, 6.4), 0.27, 'bark', r2=0.16)
    for da in (-0.45, 0.45): rod(g, at(1.4, 5.9), at(3.0, 7.6, da), 0.13, 'bark', r2=0.06, verts=6)
g = 'angsana-canopy'
rnd = random.Random(11)
n = 48
for k in range(n):
    el = math.asin(-0.25 + 1.25 * (k + 0.5) / n); a = k * 2.39996  # spread over the dome, from a little below its belt
    tuft(g, (4.0 * math.cos(el) * math.cos(a), 4.0 * math.cos(el) * math.sin(a), 7.6 + 2.8 * math.sin(el)), rnd.uniform(2.1, 2.5), rnd)
for row, (r, top) in enumerate(((4.1, 7.8), (3.5, 7.4))):  # the weeping fringe, hanging round the rim
    for k in range(22 - row * 6):
        a = (k + row * 0.5) * 2 * math.pi / (22 - row * 6) + rnd.uniform(-0.08, 0.08)
        h = rnd.uniform(2.2, 2.9)
        card(g, (r * math.cos(a), r * math.sin(a), top - h / 2), 1.7, h, a + math.pi / 2, math.radians(rnd.uniform(-14, -6)))
ball(g, (0, 0, 8.2), (3.4, 3.4, 2.3), 'canopy-dark', 12, 8)

# ---------------------------------------------------------------- the dragon playground
# A 1970s mosaic dragon like Toa Payoh's: a blocky tiled head on a tower looking out along -X, a body of steel hoops
# in red, yellow and blue running behind it, a slide out of the tower, all in a sand pit (about 14 m by 7.5 m)
g = 'playground'
box(g, (-7.2, 6.6), (-5.0, 2.4), (0, 0.05), 'sand')
for (x, y) in (((-7.4, 6.8), (-5.2, -5.0)), ((-7.4, 6.8), (2.4, 2.6)), ((-7.4, -7.2), (-5.0, 2.4)), ((6.6, 6.8), (-5.0, 2.4))):
    box(g, x, y, (0, 0.3), 'mosaic')
# the tower, with arched openings (its ladder is inside)
box(g, (-5.2, -3.0), (-1.2, 1.2), (0, 2.6), 'mosaic')
for s in (-1, 1):
    box(g, (-4.6, -3.6), sorted((s * 1.23, s * 1.0)), (0, 1.3), 'shadow')
    cyl(g, (-4.1, s * 1.11, 1.3), 0.5, 0.24, 'shadow', rot=(math.radians(90), 0, 0), verts=14)
box(g, (-5.23, -5.0), (-0.5, 0.5), (0, 1.3), 'shadow'); cyl(g, (-5.11, 0, 1.3), 0.5, 0.24, 'shadow', rot=(0, math.radians(90), 0), verts=14)
# the head: a tiled block, an orange snout with an open mouth and teeth, big eyes, yellow horns, a red and yellow mane
prism(g, (-5.6, -2.7, -1.4, 1.4, 2.6), (-5.3, -3.0, -1.15, 1.15, 3.9), 'mosaic')
prism(g, (-7.2, -5.5, -0.95, 0.95, 2.75), (-7.1, -5.5, -0.8, 0.8, 3.55), 'play-orange')
box(g, (-7.0, -5.5), (-0.88, 0.88), (2.4, 2.78), 'play-red')  # the lower jaw
box(g, (-7.26, -6.9), (-0.62, 0.62), (2.84, 3.17), 'shadow')
for y in (-0.42, 0, 0.42): box(g, (-7.28, -7.1), (y - 0.1, y + 0.1), (3.03, 3.17), 'aircon')
box(g, (-5.45, -3.85), (-1.24, 1.24), (3.68, 3.95), 'play-red')  # a red brow over the eyes
for s in (-1, 1):
    box(g, (-6.95, -6.7), sorted((s * 0.25, s * 0.5)), (3.5, 3.6), 'shadow')  # nostrils
    box(g, (-4.9, -4.1), sorted((s * 1.0, s * 1.38)), (3.0, 3.65), 'aircon')
    box(g, (-4.85, -4.45), sorted((s * 1.0, s * 1.42)), (3.1, 3.5), 'tyre')
    rod(g, (-3.7, s * 0.7, 3.7), (-2.9, s * 1.15, 4.8), 0.16, 'play-yellow', r2=0.06)
    prism(g, (-3.6, -3.0, s * 1.0 - 0.1, s * 1.0 + 0.1, 3.4), (-3.4, -3.1, s * 1.35 - 0.06, s * 1.35 + 0.06, 4.1), 'play-red')  # ears
for k, (x, z, c) in enumerate(((-3.1, (3.4, 4.3), 'play-red'), (-2.6, (2.6, 3.6), 'play-yellow'), (-2.1, (1.8, 2.8), 'play-red'))):
    box(g, (x, x + 0.6), (-0.28, 0.28), z, c)
# the body: half hoops, each lower than the last, with a tiled spine over their tops and a tail
cols = ('play-red', 'play-yellow', 'play-blue')
tops = []
for k in range(7):
    x, R = -1.6 + k * 1.1, 1.75 - k * 0.13
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=0.18, major_segments=20, minor_segments=8, location=(x, 0, 0), rotation=(math.radians(90), 0, math.radians(90)))
    o = bpy.context.object
    bm = bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.y < -0.15], context='VERTS'); bm.to_mesh(o.data); bm.free()
    o.data.materials.append(M[cols[k % 3]]); keep(g, o)
    tops.append((x, 0, R))
for a, b in zip([(-2.0, 0, 2.2)] + tops, tops + [(6.0, 0, 0.3)]):
    rod(g, a, b, 0.2, 'mosaic', r2=0.17 if b != (6.0, 0, 0.3) else 0.08, verts=8)
for (x, _, z) in tops:
    box(g, (x - 0.12, x + 0.12), (-0.08, 0.08), (z + 0.15, z + 0.45), 'play-yellow')  # spines along the back
# the slide, from the tower's front down into the sand
L, ang = math.hypot(3.0, 1.9), math.atan2(1.9, 3.0)
for (x, z, c) in (((-4.55, -3.75), (1.31, 1.39), 'metal'), ((-4.65, -4.55), (1.31, 1.6), 'play-yellow'), ((-3.75, -3.65), (1.31, 1.6), 'play-yellow')):
    box(g, x, (-2.7 - L / 2, -2.7 + L / 2), z, c, rot=(ang, 0, 0))
box(g, (-4.55, -3.75), (-4.85, -4.1), (0.32, 0.4), 'metal')
box(g, (-4.6, -3.7), (-1.23, -1.0), (2.0, 2.55), 'shadow')

# ---------------------------------------------------------------- parked cars, a bicycle
def wheels(g, xs, y, r=0.31):
    for x in xs:
        for s in (-1, 1):
            cyl(g, (x, s * y, r), r, 0.22, 'tyre', rot=(math.radians(90), 0, 0), verts=16)
            cyl(g, (x, s * y, r), r * 0.55, 0.235, 'chrome', rot=(math.radians(90), 0, 0), verts=12)

def car(g, paint, L, cab_b, cab_t, wx):
    """a chunky 80s family car, front at +X: a body, a glass cabin (bottom and top x ranges), a roof, bumpers and lamps"""
    h = L / 2
    prism(g, (-h, h, -0.83, 0.83, 0.24), (-h + 0.06, h - 0.04, -0.8, 0.8, 0.86), paint)
    prism(g, (*cab_b, -0.78, 0.78, 0.86), (*cab_t, -0.64, 0.64, 1.38), 'car-glass')
    box(g, (cab_t[0] - 0.03, cab_t[1] + 0.03), (-0.67, 0.67), (1.38, 1.45), paint)
    xm = (cab_t[0] + cab_t[1]) / 2 - 0.05
    prism(g, (xm, xm + 0.14, -0.79, 0.79, 0.86), (xm, xm + 0.14, -0.65, 0.65, 1.39), paint)  # the door pillar
    for x in (h, -h):
        box(g, sorted((x, x + math.copysign(0.13, x))), (-0.82, 0.82), (0.28, 0.44), 'chrome')
    for s in (-1, 1):
        box(g, (h - 0.03, h + 0.02), sorted((s * 0.45, s * 0.75)), (0.58, 0.74), 'car-light')
        box(g, (-h - 0.02, -h + 0.03), sorted((s * 0.5, s * 0.78)), (0.58, 0.76), 'car-tail')
        box(g, (-0.6, 0.6), sorted((s * 0.8, s * 0.84)), (0.5, 0.56), 'chrome')  # the side trim
    box(g, (h - 0.02, h + 0.02), (-0.4, 0.4), (0.55, 0.75), 'grille')
    wheels(g, wx, 0.72)

car('car-a', 'car-red', 4.2, (-1.15, 1.0), (-0.75, 0.6), (-1.35, 1.35))  # a small boxy saloon with a boot
car('car-b', 'car-white', 4.0, (-1.95, 0.8), (-1.82, 0.3), (-1.3, 1.25))  # a hatchback, cabin to the tail

g = 'bicycle'  # an upright bicycle with a front basket, front at +X, 1.75 m long
for x in (-0.53, 0.53):
    bpy.ops.mesh.primitive_torus_add(major_radius=0.33, minor_radius=0.03, major_segments=20, minor_segments=6, location=(x, 0, 0.36), rotation=(math.radians(90), 0, 0))
    o = bpy.context.object; o.data.materials.append(M['tyre']); keep(g, o)
    cyl(g, (x, 0, 0.36), 0.04, 0.1, 'metal', rot=(math.radians(90), 0, 0), verts=8)
    rod(g, (x - 0.31, 0, 0.36), (x + 0.31, 0, 0.36), 0.01, 'metal', verts=4); rod(g, (x, 0, 0.05), (x, 0, 0.67), 0.01, 'metal', verts=4)
    box(g, (x - 0.3, x + 0.25), (-0.05, 0.05), (0.7, 0.73), 'play-blue', rot=(0, math.radians(-12 if x < 0 else 12), 0))  # mudguards
bb, seat, head = (0.0, 0, 0.33), (-0.16, 0, 0.88), (0.38, 0, 0.82)
for a, b in ((head, bb), (bb, seat), (bb, (-0.53, 0, 0.36)), (seat, (-0.53, 0, 0.36))):
    rod(g, a, b, 0.032, 'play-blue')
rod(g, head, (0.53, 0, 0.36), 0.026, 'metal'); rod(g, head, (0.34, 0, 1.08), 0.022, 'metal')
rod(g, (0.3, -0.3, 1.08), (0.3, 0.3, 1.08), 0.02, 'metal')
for s in (-1, 1): rod(g, (0.3, s * 0.3, 1.08), (0.24, s * 0.32, 1.08), 0.03, 'tyre')
box(g, (-0.28, -0.06), (-0.08, 0.08), (0.9, 0.97), 'tyre')
cyl(g, bb, 0.1, 0.03, 'metal', rot=(math.radians(90), 0, 0), verts=12)
# the wire basket, over the front wheel
for (x, y, z) in (((0.5, 0.86), (-0.19, -0.17), (0.82, 1.08)), ((0.5, 0.86), (0.17, 0.19), (0.82, 1.08)), ((0.5, 0.52), (-0.19, 0.19), (0.82, 1.08)),
                  ((0.84, 0.86), (-0.19, 0.19), (0.82, 1.08)), ((0.5, 0.86), (-0.19, 0.19), (0.82, 0.84))):
    box(g, x, y, z, 'metal')

# ---------------------------------------------------------------- the covered linkway, the monsoon drain, a puddle
g = 'linkway'  # one 6 m segment along X: four steel posts, a gently arched dark green roof (underside 2.6 m), a gutter
box(g, (-3, 3), (-1.1, 1.1), (0, 0.04), 'path')
for x in (-1.5, 1.5):
    for y in (-1.05, 1.05): cyl(g, (x, y, 1.3), 0.05, 2.6, 'metal', verts=8)
    box(g, (x - 0.06, x + 0.06), (-1.15, 1.15), (2.5, 2.6), 'linkway-roof')
arc = [(1.32 * math.cos(t), 2.6 + 0.3 * math.sin(t)) for t in [math.pi * k / 8 for k in range(9)]]
sweep_x(g, [(y, z + 0.06) for (y, z) in arc] + [(y, z) for (y, z) in reversed(arc)], -3, 3, 'linkway-roof')
for s in (-1, 1):  # the gutter at each eave, and a down pipe on one post
    sweep_x(g, [(s * 1.28, 2.62), (s * 1.28, 2.5), (s * 1.44, 2.5), (s * 1.44, 2.64), (s * 1.41, 2.64), (s * 1.41, 2.53), (s * 1.31, 2.53), (s * 1.31, 2.62)], -3, 3, 'metal')
cyl(g, (1.5, -1.36, 1.25), 0.04, 2.5, 'pipe', verts=8)

g = 'drain'  # one 3.2 m stretch of the open concrete drain along the void deck's edge, its top flush with the ground
sweep_x(g, [(-0.42, 0), (-0.25, 0), (-0.25, -0.34), (-0.19, -0.4), (0.19, -0.4), (0.25, -0.34), (0.25, 0), (0.42, 0), (0.42, -0.5), (-0.42, -0.5)], -W2, W2, 'concrete')
# the running water: u across, v along the drain (two repeats a stretch; the game scrolls it)
quad(g, ((-W2, -0.25, -0.3), (W2, -0.25, -0.3), (W2, 0.25, -0.3), (-W2, 0.25, -0.3)), 'drain-water', ((0, 0), (0, 2), (1, 2), (1, 0)))

g = 'puddle'  # a rainwater puddle, about 1.6 by 1.0 m, just above the ground
rnd = random.Random(3)
pts = [(0.8 * math.cos(t) * (1 + 0.14 * math.sin(3 * t + 1) + rnd.uniform(-0.05, 0.05)), 0.5 * math.sin(t) * (1 + 0.16 * math.cos(2 * t) + rnd.uniform(-0.05, 0.05)), 0.015)
       for t in [2 * math.pi * k / 20 for k in range(20)]]
mesh(g, pts, [tuple(range(20))], 'puddle')

# ---------------------------------------------------------------- block 2: the open common corridor, seen from outside
# One bay of one floor, like the mod-* pieces (origin at the bottom middle of the bay, on the parapet's outer face;
# outside is -Y). The corridor floor is the slab top at 0.24 m, the parapet's top is 1.05 m, and the corridor is open
# from the parapet to the edge beam (2.5 m) and clear back to the flats' front wall 2.4 m in, where Enzo runs.
CD = 2.4
def corr_bay(g):
    box(g, (-W2, W2), (-0.09, 0), (0, 0.24), 'trim')
    box(g, (-W2, W2), (0, CD), (0, 0.24), 'floor')
    box(g, (-W2, W2), (0, CD + 0.15), (FLOOR_H - 0.06, FLOOR_H), 'interior')  # the ceiling: the slab above's underside
    box(g, (-W2, W2), (-0.09, 0.28), (FLOOR_H - 0.3, FLOOR_H), 'trim')  # the edge beam
    box(g, (-W2, W2), (CD, CD + 0.15), (0.24, FLOOR_H - 0.06), 'facade')  # the flats' front wall
    box(g, (-0.4, 0.4), (1.1, 1.26), (FLOOR_H - 0.13, FLOOR_H - 0.06), 'lamp')

def corr_flat(g):
    # a flat's front door behind its steel gate, and its kitchen louvre window beside it
    box(g, (-1.0, -0.05), (CD - 0.03, CD), (0.24, 2.3), 'door'); box(g, (-1.08, 0.03), (CD - 0.05, CD), (2.3, 2.38), 'trim')
    box(g, (-1.05, 0.0), (CD - 0.16, CD - 0.12), (2.24, 2.3), 'gate'); box(g, (-1.05, 0.0), (CD - 0.16, CD - 0.12), (0.26, 0.32), 'gate')
    for k in range(7):
        x = -1.03 + k * 0.165
        box(g, (x, x + 0.03), (CD - 0.16, CD - 0.12), (0.24, 2.3), 'gate')
    quad(g, ((0.4, CD - 0.005, 1.1), (1.35, CD - 0.005, 1.1), (1.35, CD - 0.005, 2.05), (0.4, CD - 0.005, 2.05)), 'louvre')
    box(g, (0.33, 1.42), (CD - 0.08, CD), (1.04, 1.1), 'trim'); box(g, (0.33, 1.42), (CD - 0.05, CD), (2.05, 2.11), 'trim')
    cyl(g, (-1.35, CD - 0.25, 0.4), 0.17, 0.32, 'pot', r2=0.13); ball(g, (-1.35, CD - 0.25, 0.75), (0.24, 0.22, 0.26), 'leaf')

def parapet(g):
    # the chest-high parapet, its outer face painted (uvs 0..1 across the bay and up the face), a coping on top
    box(g, (-W2, W2), (0, 0.15), (0.24, 0.99), 'facade')
    quad(g, ((-W2, -0.004, 0.24), (W2, -0.004, 0.24), (W2, -0.004, 0.99), (-W2, -0.004, 0.99)), 'parapet')
    box(g, (-W2, W2), (-0.05, 0.2), (0.99, 1.05), 'trim')

for g in ('corr-window', 'corr-planter', 'corr-meter'):
    corr_bay(g); corr_flat(g); parapet(g)
# a pole holder on the parapet's face: the sleeve is at z 0.62, as at the windows
holder('corr-window')

g = 'corr-planter'  # a long concrete planter on the parapet, out 0.6 m: a flat lip to stand on (1.2 m), plants behind
box(g, (-1.35, 1.35), (-0.62, 0.18), (0.92, 1.12), 'trim')
box(g, (-1.35, 1.35), (-0.62, -0.25), (1.12, 1.2), 'trim')
for x in (-1.35, 1.29): box(g, (x, x + 0.06), (-0.25, 0.18), (1.12, 1.3), 'trim')
box(g, (-1.29, 1.29), (-0.25, 0.12), (1.12, 1.24), 'shadow')
box(g, (-1.29, 1.29), (0.12, 0.18), (1.12, 1.3), 'trim')
for (x, s) in ((-1.0, 0.3), (-0.35, 0.22), (0.4, 0.28), (1.0, 0.24)):
    ball(g, (x, -0.05, 1.3 + s * 0.6), (s, s * 0.8, s), 'leaf', 10, 6)
for x in (-0.68, 0.72): rod(g, (x, -0.05, 1.22), (x + 0.05, -0.05, 1.75), 0.02, 'leaf', verts=5); ball(g, (x + 0.05, -0.05, 1.8), (0.1, 0.1, 0.07), 'play-red', 8, 6)
for x in (-1.1, 1.1): box(g, (x - 0.06, x + 0.06), (-0.5, 0.0), (0.7, 0.92), 'trim', rot=(math.radians(-28), 0, 0))  # brackets

g = 'corr-meter'  # a steel ledge bolted outside the parapet (top 0.39 m, out 0.7 m) with the meter cupboard on it
box(g, (-1.4, 1.4), (-0.7, 0), (0.26, 0.39), 'aircon')
box(g, (-1.4, 1.4), (-0.72, -0.62), (0.39, 0.47), 'metal')
for x in (-1.2, 1.2): box(g, (x - 0.04, x + 0.04), (-0.62, 0.0), (0.06, 0.26), 'metal', rot=(math.radians(-20), 0, 0))
box(g, (0.55, 1.35), (-0.36, 0.0), (0.39, 1.0), 'aircon')
box(g, (0.6, 1.3), (-0.37, -0.36), (0.45, 0.94), 'grille')
for z in (0.55, 0.75): box(g, (0.75, 1.15), (-0.38, -0.37), (z, z + 0.1), 'lamp')
cyl(g, (-0.2, -0.08, 0.7), 0.04, 0.62, 'pipe', verts=8)

g = 'corr-pipe'  # solid wall between corridor bays, with the drainpipe where mod-pipe has it
corr_bay(g)
box(g, (-W2, W2), (0, 0.25), (0.24, FLOOR_H - 0.3), 'facade')
cyl(g, (-0.2, -0.16, FLOOR_H / 2), 0.075, FLOOR_H, 'pipe', verts=14)
for z in (0.6, 2.1):
    box(g, (-0.32, -0.08), (-0.1, 0.0), (z - 0.03, z + 0.03), 'metal')
cyl(g, (-0.2, -0.16, 0.26), 0.09, 0.06, 'pipe', verts=14)
box(g, (0.6, 1.2), (-0.03, 0.0), (1.5, 1.9), 'vent')

# ---------------------------------------------------------------- uvs for the painted facade, then one mesh a piece
def facade_uvs(o, tile=3.2, tile_v=FLOOR_H):
    """world-scaled box-projected uvs, so the painted wall keeps one scale on every face (one storey a tile, upright)"""
    me = o.data
    if not me.uv_layers: me.uv_layers.new(name='UVMap')
    uv = me.uv_layers.active.data
    mw = o.matrix_world
    for poly in me.polygons:
        n = poly.normal
        ax = max(range(3), key=lambda i: abs(n[i]))
        for li in poly.loop_indices:
            co = mw @ me.vertices[me.loops[li].vertex_index].co
            u, v = (co.y, co.z) if ax == 0 else (co.x, co.z) if ax == 1 else (co.x, co.y)
            uv[li].uv = (u / tile, v / (tile_v if ax != 2 else tile))

def bamboo_uvs(o):
    """the bamboo painting along the pole (u, three repeats over its length) and round it (v)"""
    me = o.data; uv = me.uv_layers.active.data
    for poly in me.polygons:
        for li in poly.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            uv[li].uv = (-co.y / L * 3, (math.atan2(co.z, co.x) / (2 * math.pi)) % 1)

def densify(o, step=0.35):
    """split long edges until none is longer than `step`, so the baked shade has vertices to land on"""
    bm = bmesh.new(); bm.from_mesh(o.data)
    for _ in range(8):
        long = [e for e in bm.edges if e.calc_length() > step]
        if not long: break
        bmesh.ops.subdivide_edges(bm, edges=long, cuts=1, use_grid_fill=True)
    bm.to_mesh(o.data); bm.free()

bpy.ops.object.select_all(action='DESELECT')
out = []
for name, objs in PARTS.items():
    for o in objs:
        bpy.context.view_layer.objects.active = o; o.select_set(True)
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        o.select_set(False)
        if o.get('bamboo_uv'): bamboo_uvs(o)
        elif any(m.name == 'mosaic' for m in o.data.materials): facade_uvs(o, 2.0, 2.0)  # the dragon's tiles, a repeat per 2 m
        elif not o.get('own_uv'): facade_uvs(o)
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1: bpy.ops.object.join()
    j = bpy.context.view_layer.objects.active; j.name = name; j.data.name = name
    j.select_set(False); out.append(j)
# ---------------------------------------------------------------- baked ambient occlusion, into vertex colours
# Each piece of the block is laid out on its own, split finely, and Cycles bakes its ambient occlusion into a colour
# attribute: the soft shade in the corners of the window reveals, under the slab bands and ledges, behind the aircon
# units and inside the corridor. The game multiplies it into the paint. The estate, the crow and the basket skip it.
AO = [o for o in out if o.name.startswith(('mod-', 'corr-')) or o.name in ('corridor', 'voiddeck', 'roof', 'end', 'tank', 'pole')]
for i, o in enumerate(AO):
    densify(o, 0.3 if o.name.startswith('mod-') else 0.5 if o.name.startswith('corr-') else 0.45)
    o.location = (i * 40, 0, 0)
    o.data.color_attributes.new('AO', 'BYTE_COLOR', 'CORNER'); o.data.color_attributes.active_color_name = 'AO'
scene.render.engine = 'CYCLES'; scene.cycles.samples = int(os.environ.get('AO_SAMPLES', '96')); scene.cycles.device = 'CPU'
w = bpy.data.worlds.new('ao'); scene.world = w; w.light_settings.distance = 0.9
bpy.ops.object.select_all(action='DESELECT')
for o in AO: o.select_set(True)
bpy.context.view_layer.objects.active = AO[0]
scene.render.bake.target = 'VERTEX_COLORS'
bpy.ops.object.bake(type='AO')
print('AO baked', sum(len(o.data.vertices) for o in AO), 'vertices')
for o in AO: o.select_set(False)
# put the pieces back on the origin; the game reads each mesh's geometry, not where it sits
for i, o in enumerate(out):
    o.location = (0, 0, 0)

os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=args.out, export_format='GLB', export_apply=True, export_yup=True, export_animations=False, export_draco_mesh_compression_enable=False, export_vertex_color='ACTIVE')
print('EXPORTED', args.out, os.path.getsize(args.out))

if args.preview:
    # a few floors of the block, to look at
    for o in out: o.hide_render = True
    lay = ['SPWPILLS', 'SWPAIPWS', 'SPLLIWPS']
    names = {'S': 'mod-stair', 'I': 'mod-pipe', 'P': 'mod-window', 'W': 'mod-window', 'L': 'mod-ledge', 'A': 'mod-aircon'}
    src = {o.name: o for o in out}
    def inst(n, x, z, y=0.0):
        c = src[n].copy(); c.hide_render = False; scene.collection.objects.link(c); c.location = (x, y, z); return c
    for f, row in enumerate(reversed(lay)):
        for b, ch in enumerate(row):
            x, z = (b - 4) * BAY_W, VOID_H + f * FLOOR_H
            inst(names[ch], x, z); inst('corridor', x, z)
            if ch == 'P':
                inst('pole', x, z + 0.62)
        for b in range(8):
            if f == 0: inst('voiddeck', (b - 4) * BAY_W, 0)
    inst('grounds', 0, 0); inst('tree', -8, 0, -8); inst('crow', -4 * BAY_W + 1, VOID_H + 2 * FLOOR_H + 1.0, -1.2)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); scene.collection.objects.link(cam)
    cam.location = (9, -22, 9); cam.rotation_euler = (math.radians(80), 0, math.radians(28)); cam.data.lens = 35
    scene.camera = cam
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); scene.collection.objects.link(sun)
    sun.rotation_euler = (math.radians(50), math.radians(10), math.radians(-30)); sun.data.energy = 3.0
    w = bpy.data.worlds.new('w'); scene.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.55, 0.6, 0.68, 1)
    scene.render.engine = 'BLENDER_EEVEE_NEXT' if 'BLENDER_EEVEE_NEXT' in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items] else 'BLENDER_EEVEE'
    scene.view_settings.view_transform = 'Standard'
    scene.render.resolution_x = 960; scene.render.resolution_y = 640
    scene.render.filepath = args.preview
    bpy.ops.render.render(write_still=True)
    print('PREVIEW', args.preview)

    # stand-ins for the game's paintings (the .glb is already written): leaf clusters cut out of noise, mosaic tiles
    def stand_in(m, build):
        nt = m.node_tree; b = nt.nodes['Principled BSDF']; uv = nt.nodes.new('ShaderNodeTexCoord').outputs['UV']
        build(nt, b, uv)
    def leaves(nt, b, uv):
        mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Location'].default_value = (-1, -1, 0); mp.inputs['Scale'].default_value = (2, 2, 1)
        nt.links.new(uv, mp.inputs['Vector'])
        gr = nt.nodes.new('ShaderNodeTexGradient'); gr.gradient_type = 'SPHERICAL'; nt.links.new(mp.outputs['Vector'], gr.inputs['Vector'])
        no = nt.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 7; nt.links.new(uv, no.inputs['Vector'])
        ad = nt.nodes.new('ShaderNodeMath'); ad.operation = 'MULTIPLY_ADD'; ad.inputs[1].default_value = 1.3
        nt.links.new(gr.outputs['Fac'], ad.inputs[0]); nt.links.new(no.outputs['Fac'], ad.inputs[2])
        gt = nt.nodes.new('ShaderNodeMath'); gt.operation = 'GREATER_THAN'; gt.inputs[1].default_value = 0.95
        nt.links.new(ad.outputs[0], gt.inputs[0]); nt.links.new(gt.outputs[0], b.inputs['Alpha'])
        cr = nt.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].color = (0.1, 0.3, 0.1, 1); cr.color_ramp.elements[1].color = (0.42, 0.66, 0.26, 1)
        nt.links.new(no.outputs['Fac'], cr.inputs['Fac']); nt.links.new(cr.outputs['Color'], b.inputs['Base Color'])
    def tiles(nt, b, uv):
        br = nt.nodes.new('ShaderNodeTexBrick'); br.inputs['Scale'].default_value = 12; br.inputs['Mortar Size'].default_value = 0.012
        br.inputs['Color1'].default_value = (0.95, 0.5, 0.12, 1); br.inputs['Color2'].default_value = (0.98, 0.78, 0.2, 1); br.inputs['Mortar'].default_value = (0.95, 0.92, 0.85, 1)
        nt.links.new(uv, br.inputs['Vector']); nt.links.new(br.outputs['Color'], b.inputs['Base Color'])
    stand_in(M['leaves'], leaves); stand_in(M['mosaic'], tiles)
    M['parapet'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.8, 0.85, 0.78, 1)
    M['ground'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.42, 0.55, 0.32, 1)
    def look(cam, at):
        cam.rotation_euler = (Vector(at) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    def shot(path):
        scene.render.filepath = path; bpy.ops.render.render(write_still=True); print('PREVIEW', path)
    def clear():
        for o in list(scene.collection.objects):
            if o.type == 'MESH' and o not in out: bpy.data.objects.remove(o)
    stem = os.path.splitext(args.preview)[0]
    stand = lambda loc, h, m: ball('x', (loc[0], loc[1], loc[2] + h / 2), (0.3, 0.3, h / 2), m)  # a hero-sized figure, to check what shows

    # (a) the estate laid out, seen as from a 12th-floor window, 35 m up, looking down at 45 degrees
    clear()
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, -8, -0.04)); gp = bpy.context.object; gp.scale = (60, 44, 1); gp.data.materials.append(M['grass'])
    for b in range(-6, 6): inst('voiddeck', (b + 0.5) * BAY_W, 0, 16.0)
    for b in range(-6, 6): inst('drain', (b + 0.5) * BAY_W, 0, 14.35)
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 14.35, -0.03)); o = bpy.context.object; o.scale = (40, 0.84, 1); o.data.materials.append(M['concrete'])
    for x in (-9, -3, 3, 9): inst('linkway', x, 0, -5.0)
    inst('raintree-trunk', -13, 0, 5); inst('raintree-canopy', -13, 0, 5)
    inst('angsana-trunk', 13, 0, 7); inst('angsana-canopy', 13, 0, 7)
    inst('angsana-trunk', 19, 0, -12); inst('angsana-canopy', 19, 0, -12)
    inst('playground', 1.5, 0, 6.0)
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, -11.5, -0.02)); o = bpy.context.object; o.scale = (36, 6, 1); o.data.materials.append(M['path'])
    for k, n in enumerate(('car-a', 'car-b', 'car-a', 'car-b', 'car-a')):
        c = inst(n, -12 + k * 5.0, 0, -12.5); c.rotation_euler = (0, 0, math.radians(90))
    for k in range(3): inst('bicycle', 10.5 + k * 0.6, 0, -7.6).rotation_euler = (0, 0, math.radians(90))
    for (x, y) in ((-4, -8.5), (5, -10), (-9, -3), (7, 2), (-1, -6.5)): inst('puddle', x, 0, y)
    for (x, y) in ((-6, -5), (8, -9)): inst('lamp-post', x, 0, y)
    cam.location = (0, -36, 35); look(cam, (0, 0, 0)); cam.data.lens = 28
    scene.render.resolution_x = 1280; scene.render.resolution_y = 800
    shot(stem + '-estate.png')
    cam.location = (-4, -18, 9); look(cam, (0, 4, 3)); cam.data.lens = 30
    shot(stem + '-estate-low.png')

    # (b) block 2's corridor side, three floors, a pole out of one parapet holder, Enzo-sized figures in the corridor
    clear()
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, -8, -0.04)); gp = bpy.context.object; gp.scale = (60, 40, 1); gp.data.materials.append(M['grass'])
    lay = ['IWPSWMI', 'WMWSPWI', 'PWMSWWI']
    names = {'S': 'mod-stair', 'I': 'corr-pipe', 'W': 'corr-window', 'P': 'corr-planter', 'M': 'corr-meter'}
    for f, row in enumerate(reversed(lay)):
        for b, ch in enumerate(row):
            x, z = (b - 3) * BAY_W, VOID_H + f * FLOOR_H
            inst(names[ch], x, z)
            if ch == 'S': inst('corridor', x, z)
            if f == 0: inst('voiddeck', x, 0)
            if f == len(lay) - 1: inst('roof', x, z + FLOOR_H)
    inst('pole', -2 * BAY_W, VOID_H + 2 * FLOOR_H + 0.62)
    stand((1 * BAY_W, 1.1, VOID_H + 2 * FLOOR_H + 0.24), 1.15, 'play-blue')
    stand((-1 * BAY_W, 1.3, VOID_H + 1 * FLOOR_H + 0.24), 1.15, 'play-blue')
    stand((-3 * BAY_W, -0.42, VOID_H + 0 * FLOOR_H + 1.2), 1.15, 'play-red')
    cam.location = (5, -16, 15); look(cam, (0, 0, 8.5)); cam.data.lens = 32
    scene.render.resolution_x = 1100; scene.render.resolution_y = 800
    shot(stem + '-corridor.png')
