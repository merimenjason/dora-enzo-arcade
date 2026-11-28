# Builds Jong's set pieces in Blender and exports them as one .glb of named pieces that the game places and clones:
# the steel pole (shaft, cap and foot, so the game can stand poles of any height), the red mat with its gold border,
# a row of three Peranakan shophouses (the painted facade planar-mapped onto its front, a clay-tile roof, cornice and
# five-foot-way ledge), a red paper lantern, the lion drum on its stand, the cymbal pair, a string of firecrackers, the
# lettuce gantry with the lettuce and its red packet (cai qing) on a hook, the gold rope posts that hold the crowd, and
# (round 2) a crossbar for joined poles, the skirted stage, a void deck pillar and a string of three small lanterns.
# Run: blender -b -P art/blender/jong-set.py -- --out public/art/jong/set.glb [--preview out.png]
# Materials carry base colours; the game shades them and lays the painted textures on by material name (`facade`,
# `mat`, `cracker`, `roof`, `drum`).
import bpy, sys, math, argparse, os
from mathutils import Vector, Euler

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
ap = argparse.ArgumentParser()
ap.add_argument('--out', required=True)
ap.add_argument('--preview', default='')
args = ap.parse_args(argv)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
r = math.radians

mats = {}
def mat(name, rgb, rough=0.7, metal=0.0):
    if name in mats: return mats[name]
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    mats[name] = m; return m
steel = mat('steel', (0.62, 0.64, 0.68), 0.35, 0.9)
gold = mat('gold', (0.95, 0.72, 0.18), 0.3, 0.7)
red = mat('lantern', (0.9, 0.1, 0.08), 0.5)
tassel = mat('tassel', (0.98, 0.78, 0.2), 0.8)
matm = mat('mat', (0.75, 0.06, 0.06), 0.95)
plaster = mat('plaster', (0.97, 0.94, 0.88), 0.8)
roof = mat('roof', (0.82, 0.4, 0.22), 0.8)
facade = mat('facade', (1, 1, 1), 0.8)
drum = mat('drum', (0.78, 0.08, 0.06), 0.45)
hide = mat('drumhead', (0.95, 0.9, 0.78), 0.8)
wood = mat('wood', (0.42, 0.24, 0.12), 0.8)
leaf = mat('leaf', (0.45, 0.78, 0.3), 0.7)
leaf2 = mat('leafpale', (0.78, 0.92, 0.55), 0.7)
packet = mat('packet', (0.86, 0.06, 0.08), 0.4)
cracker = mat('cracker', (0.85, 0.08, 0.08), 0.5)
cord = mat('cord', (0.25, 0.08, 0.06), 0.8)
velvet = mat('velvet', (0.7, 0.04, 0.08), 0.9)
brass = mat('cymbal', (0.96, 0.78, 0.3), 0.25, 0.9)

def smooth(o):
    for p in o.data.polygons: p.use_smooth = True
    return o
def cyl(loc, r1, depth, m, rot=(0, 0, 0), r2=None, verts=32, fill=True):
    if r2 is None: bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r1, depth=depth, location=loc, rotation=rot, end_fill_type='NGON' if fill else 'NOTHING')
    else: bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth, location=loc, rotation=rot)
    o = bpy.context.object; o.data.materials.append(m); return smooth(o)
def ball(loc, scale, m, seg=20, ring=12):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=ring, radius=1, location=loc)
    o = bpy.context.object; o.scale = scale; o.data.materials.append(m); return smooth(o)
def box(loc, size, m, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object; o.scale = size; o.data.materials.append(m); return o
def torus(loc, R, rr, m, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=rr, location=loc, rotation=rot, major_segments=32, minor_segments=8)
    o = bpy.context.object; o.data.materials.append(m); return smooth(o)
def bevel(o, w=0.01, seg=2):
    md = o.modifiers.new('bev', 'BEVEL'); md.width = w; md.segments = seg; return o
def group(name, parts):
    """bake the parts and join them into one named object"""
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts:
        bpy.context.view_layer.objects.active = o; o.select_set(True)
        for md in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=md.name)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if len(parts) > 1: bpy.ops.object.join()
    o = bpy.context.object; o.name = name; o.data.name = name
    bpy.ops.object.select_all(action='DESELECT')
    return o
def uv_planar(o, axis, a0, a1, b0, b1, su=1.0, sv=1.0):
    """planar texture coordinates: `axis` 'xz' (front) or 'xy' (top), mapped from the given ranges"""
    me = o.data
    if not me.uv_layers: me.uv_layers.new()
    uv = me.uv_layers.active.data
    for poly in me.polygons:
        for li in poly.loop_indices:
            v = me.vertices[me.loops[li].vertex_index].co
            a, b = (v.x, v.z) if axis == 'xz' else (v.x, v.y)
            uv[li].uv = ((a - a0) / (a1 - a0) * su, (b - b0) / (b1 - b0) * sv)

# Pieces are laid out along X a few metres apart so the preview shows them all; the game places them itself.
# Blender is Z up and the export turns it Y up; each piece stands on z = 0 at its own origin.
def at(o, x): o.location.x += x; return o

# ---- the pole: a shaft one metre tall (scaled to height by the game), a flat cap with a rim, and a flared foot
# slim: a 9 cm pillar under a small round 32 cm top, the size of the real competition poles
shaft = group('pole-shaft', [cyl((0, 0, 0.5), 0.045, 1.0, steel, verts=20)])
cap = group('pole-cap', [bevel(cyl((0, 0, 0.02), 0.16, 0.04, steel, verts=36), 0.01), torus((0, 0, 0.04), 0.15, 0.01, steel), cyl((0, 0, -0.05), 0.055, 0.1, steel, r2=0.045, verts=20)])
foot = group('pole-foot', [bevel(cyl((0, 0, 0.02), 0.2, 0.04, steel, verts=32), 0.01), cyl((0, 0, 0.09), 0.09, 0.12, steel, r2=0.048, verts=20)])
# a crossbar that joins two poles a little below their tops: one metre long along X, the game scales and turns it
group('brace', [cyl((0.5, 0, 0), 0.022, 1.0, steel, rot=(0, r(90), 0), verts=12)])
for o, x in ((shaft, 0), (cap, 0), (foot, 0)): at(o, x)

# ---- the mat: 6 x 11 metres of red felt (the texture repeats every metre and a half) with a gold border
m = box((0, 0, 0.01), (6, 11, 0.02), matm)
group_mat = group('mat', [m]); uv_planar(group_mat, 'xy', -3, 3, -5.5, 5.5, 4, 7.3)
border = []
for s in (1, -1):
    border.append(box((s * 3.04, 0, 0.015), (0.08, 11.16, 0.03), gold)); border.append(box((0, s * 5.54, 0.015), (6.0, 0.08, 0.03), gold))
group('mat-border', border)
for n in ('mat', 'mat-border'): at(bpy.data.objects[n], 8)

# ---- three shophouses in a row: 10.5 m wide, 7 m to the eaves. The painted elevation goes on the front face.
W, H, D = 10.5, 7.0, 1.2
front = box((0, 0, H / 2), (W, D, H), facade)
bpy.context.view_layer.objects.active = front; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
uv_planar(front, 'xz', -W / 2, W / 2, 0, H)
fac = group('facade', [front])
trim = [box((0, -0.65, H + 0.12), (W + 0.3, 0.5, 0.24), plaster), box((0, -0.7, 3.62), (W + 0.1, 0.35, 0.12), plaster)]
for k in range(4):
    x = -W / 2 + k * (W / 3)
    trim.append(box((x, -0.66, H / 2), (0.16, 0.18, H), plaster))
group('facade-trim', trim)
# the clay roof: a slope back from the eaves, with a ridge, in rows the texture lays on
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0.6, H + 1.0), rotation=(r(-58), 0, 0))
rf = bpy.context.object; rf.scale = (W + 0.4, 4.0, 1); rf.data.materials.append(roof)
bpy.context.view_layer.objects.active = rf; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
me = rf.data; me.uv_layers.new() if not me.uv_layers else None
uv = me.uv_layers.active.data
for poly in me.polygons:
    for li in poly.loop_indices:
        v = me.vertices[me.loops[li].vertex_index].co; uv[li].uv = ((v.x + W / 2) / 2.0, (v.z - H) / 1.0)
group('roof', [rf, box((0, 1.6, H + 1.75), (W + 0.4, 0.25, 0.25), roof)])
for n in ('facade', 'facade-trim', 'roof'): at(bpy.data.objects[n], 20)

# ---- a red paper lantern: ribbed, gold caps, a gold tassel
lp = [ball((0, 0, 0), (0.22, 0.22, 0.19), red, 24, 14)]
for k in range(8):
    a = r(k * 22.5); lp.append(torus((0, 0, 0), 0.215, 0.006, gold, rot=(r(90), 0, a)))
lp += [cyl((0, 0, 0.19), 0.09, 0.05, gold), cyl((0, 0, -0.19), 0.09, 0.05, gold), cyl((0, 0, 0.28), 0.006, 0.14, cord, verts=6), cyl((0, 0, -0.33), 0.04, 0.2, tassel, r2=0.015, verts=12)]
lan = group('lantern', lp); at(lan, 4)

# ---- the lion drum: a red barrel with gold studs and pale heads on a wooden stand (the drum's top is at 0.95 m)
bpy.ops.mesh.primitive_cylinder_add(vertices=40, radius=0.42, depth=0.5, location=(0, 0, 0.7))
b = bpy.context.object; b.data.materials.append(drum)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.subdivide(number_cuts=4); bpy.ops.object.mode_set(mode='OBJECT')
for v in b.data.vertices:
    k = 1 + 0.12 * (1 - ((v.co.z) / 0.25) ** 2)
    v.co.x *= k; v.co.y *= k
smooth(b)
dp = [b, cyl((0, 0, 0.955), 0.4, 0.012, hide, verts=40), cyl((0, 0, 0.445), 0.4, 0.012, hide, verts=40), torus((0, 0, 0.95), 0.41, 0.015, gold), torus((0, 0, 0.45), 0.41, 0.015, gold)]
for k in range(20):
    a = r(k * 18)
    for z in (0.91, 0.49): dp.append(ball((math.cos(a) * 0.425, math.sin(a) * 0.425, z), (0.016, 0.016, 0.016), gold, 8, 6))
for k in range(4):
    a = r(45 + k * 90)
    dp.append(box((math.cos(a) * 0.38, math.sin(a) * 0.38, 0.22), (0.06, 0.06, 0.48), wood, rot=(0, 0, a)))
dp.append(torus((0, 0, 0.12), 0.38, 0.025, wood))
dr = group('drum', dp); at(dr, 6)
# cymbals (the pair, for the cymbal player's card to hold)
group('cymbal', [cyl((0, 0, 0), 0.2, 0.02, brass, r2=0.17, verts=32), ball((0, 0, 0.03), (0.05, 0.05, 0.025), brass, 12, 6)])
at(bpy.data.objects['cymbal'], 7.5)

# ---- a string of firecrackers: red paper tubes plaited on a cord, a gold foil band on each, about a metre long
fc = [cyl((0, 0, -0.5), 0.006, 1.0, cord, verts=6)]
for k in range(24):
    z = -0.06 - k * 0.04; s = 1 if k % 2 else -1
    fc.append(cyl((s * 0.035, 0, z), 0.014, 0.08, cracker, rot=(0, s * r(70), 0), verts=10))
    fc.append(cyl((s * 0.035, 0, z), 0.0145, 0.012, gold, rot=(0, s * r(70), 0), verts=10))
crk = group('firecrackers', fc)
at(crk, 9)

# ---- the lettuce gantry: a tall steel post with an arm out over the last pole, a red cord and the cai qing on a hook
gp = [cyl((0, 0, 2.0), 0.07, 4.0, steel, verts=24), bevel(cyl((0, 0, 0.03), 0.3, 0.06, steel, verts=32), 0.01), cyl((-0.65, 0, 3.95), 0.05, 1.4, steel, rot=(0, r(90), 0), verts=16),
      ball((0, 0, 4.02), (0.09, 0.09, 0.09), gold, 16, 10), cyl((-1.3, 0, 3.75), 0.008, 0.4, cord, verts=6)]
group('gantry', gp); at(bpy.data.objects['gantry'], 11)
# the lettuce: a round head of crinkled leaves, pale at the heart, with the red packet tied under it; origin at the hook
lt = []
for k in range(14):
    a = r(k * 51.4); t = k / 14
    rr = 0.11 + 0.03 * math.sin(k * 1.7)
    o = ball((math.cos(a) * 0.08 * (1 - t), math.sin(a) * 0.08 * (1 - t), -0.16 + t * 0.06), (rr, rr * 0.8, rr * 0.55), leaf if k % 3 else leaf2, 16, 10)
    o.rotation_euler = Euler((r(25) * math.sin(a), r(25) * math.cos(a), a)); lt.append(o)
lt += [ball((0, 0, -0.1), (0.07, 0.07, 0.08), leaf2, 12, 8), box((0, -0.02, -0.34), (0.11, 0.025, 0.17), packet), box((0, -0.034, -0.3), (0.06, 0.004, 0.06), gold), cyl((0, 0, -0.04), 0.006, 0.08, cord, verts=6)]
let = group('lettuce', lt); at(let, 12.3)

# ---- the stage: a low platform the lion starts from, red felt on top with a pleated gold-and-red skirt, 3 x 2 m, 0.4 m tall
st = [bevel(box((0, 0, 0.38), (3.0, 2.0, 0.04), matm), 0.008), box((0, 0, 0.19), (2.9, 1.9, 0.34), wood)]
for k in range(30):
    t = k / 30; per = 2 * (3.0 + 2.0); d = t * per
    if d < 3.0: x, y, rot = -1.5 + d, -1.02, 0
    elif d < 5.0: x, y, rot = 1.52, -1.0 + (d - 3.0), r(90)
    elif d < 8.0: x, y, rot = 1.5 - (d - 5.0), 1.02, 0
    else: x, y, rot = -1.52, 1.0 - (d - 8.0), r(90)
    st.append(box((x, y, 0.19), (0.3, 0.035, 0.34), velvet if k % 2 else red, rot=(0, 0, rot)))
for sy in (1, -1): st.append(box((0, sy * 1.04, 0.35), (3.06, 0.02, 0.05), gold))
for sx in (1, -1): st.append(box((sx * 1.54, 0, 0.35), (0.02, 2.06, 0.05), gold))
group('stage', st); at(bpy.data.objects['stage'], 17)
# ---- a void deck pillar (square, tiled to shoulder height, painted above) for the lunchtime stage
group('pillar', [box((0, 0, 1.6), (0.6, 0.6, 3.2), plaster), box((0, 0, 0.6), (0.64, 0.64, 1.2), mat('tile', (0.55, 0.36, 0.3), 0.6))])
at(bpy.data.objects['pillar'], 20)
# ---- a short string of three small lanterns on a cord, 2 m between its ends, for over the five-foot way and the mat
ls = [cyl((1.0, 0, 0), 0.006, 2.0, cord, rot=(0, r(90), 0), verts=6)]
for k, x in enumerate((0.4, 1.0, 1.6)):
    ls += [ball((x, 0, -0.2), (0.12, 0.12, 0.15), red, 16, 10), cyl((x, 0, -0.06), 0.045, 0.03, gold, verts=12), cyl((x, 0, -0.34), 0.045, 0.03, gold, verts=12), cyl((x, 0, -0.43), 0.01, 0.14, tassel, verts=6)]
group('lantern-string', ls); at(bpy.data.objects['lantern-string'], 22)

# ---- the gold rope posts and a red velvet rope between two of them
group('post', [bevel(cyl((0, 0, 0.02), 0.13, 0.04, gold, verts=24), 0.008), cyl((0, 0, 0.45), 0.03, 0.85, gold, verts=16), ball((0, 0, 0.92), (0.06, 0.06, 0.06), gold, 14, 8)])
at(bpy.data.objects['post'], 14)
bpy.ops.curve.primitive_bezier_curve_add(location=(0, 0, 0))
cu = bpy.context.object; sp = cu.data.splines[0]
sp.bezier_points[0].co = (0, 0, 0.85); sp.bezier_points[1].co = (1.5, 0, 0.85)
sp.bezier_points[0].handle_right = (0.5, 0, 0.55); sp.bezier_points[1].handle_left = (1.0, 0, 0.55)
sp.bezier_points[0].handle_left = (-0.3, 0, 0.85); sp.bezier_points[1].handle_right = (1.8, 0, 0.85)
cu.data.bevel_depth = 0.025; cu.data.bevel_resolution = 3; cu.data.resolution_u = 16
cu.data.materials.append(velvet)
bpy.context.view_layer.objects.active = cu; cu.select_set(True); bpy.ops.object.convert(target='MESH')
rope = bpy.context.object; rope.name = 'rope'; rope.data.name = 'rope'; smooth(rope); at(rope, 15)

os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=args.out, export_format='GLB', export_apply=True, export_yup=True, export_animations=False)
print('EXPORTED', args.out, os.path.getsize(args.out))

if args.preview:
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); scene.collection.objects.link(cam)
    cam.location = (10, -26, 9); cam.rotation_euler = Euler((r(75), 0, 0)); cam.data.lens = 28; scene.camera = cam
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); scene.collection.objects.link(sun)
    sun.rotation_euler = Euler((r(50), r(10), r(30))); sun.data.energy = 3.5
    w = bpy.data.worlds.new('w'); scene.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.55, 0.6, 0.68, 1)
    scene.render.engine = 'BLENDER_EEVEE_NEXT' if 'BLENDER_EEVEE_NEXT' in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items] else 'BLENDER_EEVEE'
    scene.view_settings.view_transform = 'Standard'; scene.render.resolution_x = 1280; scene.render.resolution_y = 600
    scene.render.filepath = args.preview; bpy.ops.render.render(write_still=True)
