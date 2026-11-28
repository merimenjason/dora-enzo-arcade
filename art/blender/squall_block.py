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
AO = [o for o in out if o.name.startswith('mod-') or o.name in ('corridor', 'voiddeck', 'roof', 'end', 'tank', 'pole')]
for i, o in enumerate(AO):
    densify(o, 0.3 if o.name.startswith('mod-') else 0.45)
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
