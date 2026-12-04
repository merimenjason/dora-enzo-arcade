# Skyline Guardians, districts round: builds the city kit, every landmark, building, tree and mover as a stylised toon
# low-poly model with clear silhouettes, and exports them as six meshopt-compressed glbs into public/art/skyline/:
#   bay.glb        merlion, merlion-spout, mbs, artscience, esplanade-dome, esplanade-terrace, helix, cbd-0 .. cbd-11
#   river.glb      fullerton, anderson, cavenagh, warehouse, canopy
#   chinatown.glb  mariamman, buddha-tooth, maxwell, peoples-park, pinnacle
#   kallang.glb    flyer (its wheel is the child node flyer-wheel, which the scene turns), flyer-terminal, stadium, indoor-stadium, viaduct
#   gardens.glb    supertree-trunk, supertree-crown, skyway, flower-dome, cloud-forest
#   props.glb      shophouse-a .. -d, hdb, tower-c, tower-d, raintree, palm, bumboat ('bob' clip), car, taxi, bus, mrt
# plus a '<name>-lod1' copy (about a third of the triangles) of every model over 1500 triangles.
#   blender -b -P art/blender/skyline_city.py -- [--out public/art/skyline] [--renders DIR] [--only name,name]
# --renders writes a three-quarter render of every model (<name>.png) and stats.json (triangles, bounds, materials).
#
# Contract with the scene (lib/skyline-scene.ts swaps every material for its toon one by name):
# - Each model is one node, its origin the middle of its base, its front facing +z in three.js (-Y in Blender), in metres.
# - A material named after a texture in public/art/skyline/ (hdb, shophouse-a, glass-c, ...) carries no image in the glb:
#   the scene loads <name>.webp with RepeatWrapping and repeat (1, 1), since the UVs are already in tiles. The unique
#   paintings (gopuram, waterfall, warehouse) are embedded, as webp. A material named c-<colour> is a flat
#   colour (its base colour). 'glass-clear' is see-through (alpha 0.35) and 'c-water' 0.7.
# - The sizes match lib/skyline-districts.ts and, for Marina Bay, the engine's numbers in lib/skyline-game.ts.
import bpy, bmesh, math, os, sys, json
from mathutils import Vector, Matrix
A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def arg(k, d=None): return A[A.index(k) + 1] if k in A else d
HERE = os.path.dirname(os.path.abspath(__file__)); TEX = os.path.normpath(os.path.join(HERE, '..', '..', 'public', 'art', 'skyline'))
OUT = arg('--out', TEX); RENDERS = arg('--renders'); ONLY = set(arg('--only', '').split(',')) - {''}
PI = math.pi
bpy.ops.wm.read_factory_settings(use_empty=True); C = bpy.context; SC = C.scene

# ---------------------------------------------------------------------------------------------------------- materials
COLOURS = {
    'c-white': (0.95, 0.94, 0.9), 'c-cream': (0.96, 0.89, 0.76), 'c-dark': (0.12, 0.14, 0.17), 'c-glass': (0.32, 0.52, 0.62), 'c-gold': (0.95, 0.7, 0.22),
    'c-red': (0.75, 0.13, 0.1), 'c-roofgreen': (0.33, 0.5, 0.42), 'c-concrete': (0.74, 0.73, 0.7), 'c-steel': (0.8, 0.83, 0.87), 'c-leaf': (0.2, 0.42, 0.16),
    'c-purple': (0.48, 0.2, 0.62), 'c-sign': (0.86, 0.24, 0.16), 'c-tyre': (0.07, 0.07, 0.08), 'c-orange': (0.98, 0.52, 0.12), 'c-water': (0.78, 0.93, 1.0),
    'c-light': (1.0, 0.93, 0.62), 'c-pink': (0.95, 0.55, 0.62), 'c-blue': (0.22, 0.42, 0.78), 'c-yellow': (0.98, 0.82, 0.25), 'c-teal': (0.12, 0.62, 0.6), 'c-granite': (0.55, 0.53, 0.5),
    'glass-clear': (0.7, 0.88, 0.95),
    # each shophouse look's side and back walls, the colour of its painted front
    'c-shop-a': (0.402, 0.687, 0.434), 'c-shop-b': (0.855, 0.305, 0.216), 'c-shop-c': (0.888, 0.644, 0.181), 'c-shop-d': (0.332, 0.539, 0.776),
}
EMBED = {'gopuram', 'waterfall', 'warehouse'}
# tile size in metres (width, height) for textures that repeat; paintings are fitted instead (uv 'fit')
TILE = {
    'hdb': (12, 12), 'glass-a': (12, 12), 'glass-b': (12, 12), 'glass-c': (14, 14), 'glass-d': (12, 12), 'colonial': (10, 8), 'roof-tile': (4, 4), 'canopy': (6, 6),
    'temple-red': (10, 10), 'peoples-park': (14, 14), 'pinnacle': (10, 12), 'hawker-roof': (8, 8), 'stadium': (14, 14), 'indoor-stadium': (10, 6), 'dome-glass': (10, 10),
    'cloud-forest': (10, 10), 'bridge-iron': (4, 4), 'stone': (3, 3), 'scales': (1.6, 1.6), 'bark': (2, 3), 'bumboat': (6, 2.2), 'mbs-facade': (14, 14),
    'lotus': (8, 10), 'esplanade': (8, 8), 'steel': (6, 2), 'plaza': (6, 6), 'roof': (8, 8), 'supertree': (6, 6), 'supertree-lattice': (5, 5), 'grass': (6, 6), 'raintree': (3, 3),
}
MATS = {}
def mat(name, uv='box', axis='y'):
    """a material named for its texture or colour; uv: box (tiles), fit (the painting once over the faces' extent, seen along axis), cyl (round the z axis)"""
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = 0.6
    m['uv'] = uv; m['axis'] = axis
    if name in COLOURS:
        b.inputs['Base Color'].default_value = (*COLOURS[name], 1)
        if name in ('glass-clear', 'c-water'):
            b.inputs['Alpha'].default_value = 0.35 if name == 'glass-clear' else 0.7; m.surface_render_method = 'BLENDED'
        if name == 'c-light':  # the canopy lights glow (exported as an emissive factor; the scene keeps it bright)
            b.inputs['Emission Color'].default_value = (*COLOURS[name], 1); b.inputs['Emission Strength'].default_value = 2.5
    else:
        im = bpy.data.images.load(os.path.join(TEX, name + '.webp'), check_existing=True); t = nt.nodes.new('ShaderNodeTexImage'); t.image = im
        nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
        if name in ('raintree', 'palm', 'supertree-lattice'):
            nt.links.new(t.outputs['Alpha'], b.inputs['Alpha']); m.surface_render_method = 'DITHERED'; m.use_backface_culling = False
    MATS[name] = m; return m

# ---------------------------------------------------------------------------------------------------------- geometry
def obj_from_bm(bm, name, m):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); SC.collection.objects.link(o)
    ms = m if isinstance(m, (list, tuple)) else [m]
    for mm in ms: me.materials.append(mat(mm) if isinstance(mm, str) else mm)
    return o
def box(sx, sy, sz, x=0, y=0, z=0, m='c-white', top=None, bottom=None):
    """a box sx (X) by sy (Y) by sz (Z), its base at z; top/bottom get their own material if given"""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = Vector((v.co.x * sx + x, v.co.y * sy + y, v.co.z * sz + z + sz / 2))
    ms = [m] + ([top] if top else []) + ([bottom] if bottom else [])
    for f in bm.faces:
        n = f.normal
        if top and n.z > 0.9: f.material_index = 1
        elif bottom and n.z < -0.9: f.material_index = ms.index(bottom)
    return obj_from_bm(bm, 'box', ms)
def cyl(r1, r2, h, seg=12, x=0, y=0, z=0, m='c-white', cap=None, caps=True):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=caps, cap_tris=False, segments=seg, radius1=r1, radius2=r2, depth=h)
    bmesh.ops.translate(bm, verts=bm.verts, vec=(x, y, z + h / 2))
    ms = [m] + ([cap] if cap else [])
    if cap:
        for f in bm.faces:
            if abs(f.normal.z) > 0.9: f.material_index = 1
    return obj_from_bm(bm, 'cyl', ms)
def poly(pts, faces, m='c-white'):
    bm = bmesh.new(); vs = [bm.verts.new(p) for p in pts]
    for f in faces: bm.faces.new([vs[i] for i in f])
    bm.normal_update(); return obj_from_bm(bm, 'poly', m)
def prism(profile, length, axis='x', x=0, y=0, z=0, m='c-white', caps=None):
    """a 2D profile [(a, b)] extruded `length` along axis (x: profile in Y-Z, y: profile in X-Z), centred on the axis"""
    n = len(profile); pts = []
    for s in (-length / 2, length / 2):
        for a, b in profile: pts.append((s + x, a + y, b + z) if axis == 'x' else (a + x, s + y, b + z))
    faces = [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)] + [list(range(n))[::-1], list(range(n, 2 * n))]
    o = poly(pts, faces, [m] + ([caps] if caps else []))
    if caps:
        for p in o.data.polygons[-2:]: p.material_index = 1
    fix_normals(o); return o
def fix_normals(o):
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
def tube(pts, r, seg=6, m='c-steel', closed=False):
    cu = bpy.data.curves.new('t', 'CURVE'); cu.dimensions = '3D'; sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1)
    for p, q in zip(sp.points, pts): p.co = (*q, 1)
    sp.use_cyclic_u = closed; cu.bevel_depth = r; cu.bevel_resolution = max(0, seg // 2 - 2); cu.use_fill_caps = True
    o = bpy.data.objects.new('t', cu); SC.collection.objects.link(o); C.view_layer.objects.active = o
    for s in SC.objects: s.select_set(False)
    o.select_set(True); bpy.ops.object.convert(target='MESH'); o = C.view_layer.objects.active; o.data.materials.clear(); o.data.materials.append(mat(m)); return o
def ellipsoid(rx, ry, rz, x=0, y=0, z=0, seg=24, rings=12, m='c-white', half=False):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1)
    if half:
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -1e-4], context='VERTS')
    for v in bm.verts: v.co = Vector((v.co.x * rx + x, v.co.y * ry + y, v.co.z * rz + z))
    return obj_from_bm(bm, 'ell', m)
def place(o, loc=(0, 0, 0), rot=(0, 0, 0), scale=None):
    o.location = Vector(loc) + o.location; o.rotation_euler = rot
    if scale: o.scale = scale
    return o
def apply(o):
    for s in SC.objects: s.select_set(False)
    o.select_set(True); C.view_layer.objects.active = o; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); return o
def join(objs, name, smooth=False):
    objs = [apply(o) for o in objs]
    for s in SC.objects: s.select_set(False)
    for o in objs: o.select_set(True)
    C.view_layer.objects.active = objs[0]; bpy.ops.object.join(); o = C.view_layer.objects.active; o.name = name; o.data.name = name
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bm.to_mesh(o.data); bm.free()
    for p in o.data.polygons: p.use_smooth = smooth
    # merge duplicate material slots (same material twice after a join)
    uniq = []
    for s in o.material_slots:
        if s.material not in uniq: uniq.append(s.material)
    remap = [uniq.index(s.material) for s in o.material_slots]
    idx = [remap[p.material_index] for p in o.data.polygons]
    o.data.materials.clear()  # this resets every face's material index, so they are set again after
    for mm in uniq: o.data.materials.append(mm)
    for p, i in zip(o.data.polygons, idx): p.material_index = i
    uv(o); return o

def uv(o):
    """UVs from each face's material: tiles in metres (box/cyl) or the painting fitted once (fit)"""
    me = o.data; bm = bmesh.new(); bm.from_mesh(me); lay = bm.loops.layers.uv.verify(); mats = me.materials
    ext = {}
    for f in bm.faces:
        m = mats[f.material_index]
        if m.get('uv') == 'fit':
            ax = m.get('axis', 'y'); e = ext.setdefault(m.name, [1e9, -1e9, 1e9, -1e9])
            for v in f.verts:
                a, b = (v.co.x, v.co.z) if ax == 'y' else (v.co.y, v.co.z) if ax == 'x' else (v.co.x, v.co.y)
                e[0] = min(e[0], a); e[1] = max(e[1], a); e[2] = min(e[2], b); e[3] = max(e[3], b)
    for f in bm.faces:
        m = mats[f.material_index]; mode = m.get('uv', 'box'); tw, th = TILE.get(m.name, (4, 4)); n = f.normal
        if mode == 'keep': continue
        if mode == 'fit':
            ax = m.get('axis', 'y'); e = ext[m.name]
            for l in f.loops:
                c = l.vert.co; a, b = (c.x, c.z) if ax == 'y' else (-c.y, c.z) if ax == 'x' else (c.x, c.y)
                if ax == 'x': a0, a1 = -e[1], -e[0]
                else: a0, a1 = e[0], e[1]
                l[lay].uv = ((a - a0) / max(1e-6, a1 - a0), (b - e[2]) / max(1e-6, e[3] - e[2]))
                if ax == 'y' and n.y > 0: l[lay].uv.x = 1 - l[lay].uv.x
        elif mode == 'cyl':
            us = []
            for l in f.loops:
                c = l.vert.co; us.append(math.atan2(c.y, c.x) / (2 * PI))
            if max(us) - min(us) > 0.5: us = [u + 1 if u < 0 else u for u in us]
            circ = 2 * PI * max(0.5, max(Vector((l.vert.co.x, l.vert.co.y)).length for l in f.loops))
            for l, u in zip(f.loops, us):
                l[lay].uv = (u * round(max(1, circ / tw)), l.vert.co.z / th)
        else:
            ax = max(range(3), key=lambda i: abs(n[i]))
            for l in f.loops:
                c = l.vert.co
                if ax == 2: l[lay].uv = (c.x / tw, c.y / th)
                elif ax == 0: l[lay].uv = ((c.y if n.x > 0 else -c.y) / tw, c.z / th)
                else: l[lay].uv = ((-c.x if n.y > 0 else c.x) / tw, c.z / th)
    bm.to_mesh(me); bm.free()

MODELS = {}  # name -> (file, object)
def model(file, name, smooth=False):
    def deco(fn):
        if ONLY and name not in ONLY: return fn
        before = set(SC.objects); parts = fn()
        o = join(parts, name, smooth) if isinstance(parts, list) else parts
        if isinstance(parts, list) is False and o.name != name: o.name = name
        MODELS[name] = (file, o); return fn
    return deco

# ---------------------------------------------------------------------------------------------------------- Marina Bay
# the engine's numbers (lib/skyline-game.ts): MERLION, MBS, ARTSCIENCE, ESPLANADE, HELIX, CBD
CBD = [(-120, -40, 14, 14, 78), (-122, -12, 12, 16, 96), (-124, 18, 16, 12, 70), (-120, 46, 14, 14, 58), (-142, -56, 16, 14, 64), (-146, -26, 14, 14, 104),
       (-144, 6, 18, 16, 88), (-140, 36, 14, 18, 72), (-162, -40, 16, 16, 84), (-166, -6, 14, 14, 66), (-164, 26, 16, 14, 92), (-160, 58, 14, 14, 54)]

def turn(parts, k=1.0):
    """built facing +X, turned to face -Y (three.js +z) like every other model, and scaled by k about the origin"""
    for o in parts:
        o.location = (o.location @ Matrix.Rotation(PI / 2, 3, 'Z')) * k; o.rotation_euler.z -= PI / 2; o.scale = Vector(o.scale) * k
    return parts
MERLION_K = 0.8  # fits the engine's Merlion solid (a cylinder r 3, 10 high): the plinth r 3, the head 10.7 m up
def loft(spine, seg=10, m='c-white', cap=True):
    """a tube along spine [(point, radius)], its rings turned to follow the curve, closed at both ends"""
    bm = bmesh.new(); rings = []; P = [Vector(q) for q, _ in spine]
    for i, (q, r) in enumerate(spine):
        t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
        u = t.cross(Vector((0, 1, 0))) if abs(t.y) < 0.9 else t.cross(Vector((1, 0, 0))); u.normalize(); v = t.cross(u)
        rings.append([bm.verts.new(P[i] + (u * math.cos(k / seg * 2 * PI) + v * math.sin(k / seg * 2 * PI)) * r) for k in range(seg)])
    for i in range(len(rings) - 1):
        for k in range(seg): bm.faces.new([rings[i][k], rings[i][(k + 1) % seg], rings[i + 1][(k + 1) % seg], rings[i + 1][k]])
    if cap:
        for ring in (rings[0], rings[-1]): bm.faces.new(ring)
    bm.normal_update(); o = obj_from_bm(bm, 'loft', m); fix_normals(o); return o

@model('bay', 'merlion', smooth=True)
def merlion():
    # 13.4 m to the top of the mane before MERLION_K scales it to 10.7; built facing +X, then turned to face -Y like the rest (the yaw in the data turns it to the bay): a scaled fish body rising from
    # the waves, its tail curling up behind, a lion head with the painted face, a spiked stone mane, and the open mouth
    # the spout (merlion-spout) leaves from
    p = [cyl(3.4, 3.7, 1.6, 20, m='c-granite', cap='stone'), cyl(2.9, 3.1, 1.4, 20, z=1.6, m='stone', cap='stone')]
    for k in range(10):  # wave crests round the plinth, curling outward
        a = k / 10 * 2 * PI; d = Vector((math.cos(a), math.sin(a), 0))
        p.append(loft([(tuple(d * 2.2 + Vector((0, 0, 3.0))), 0.75), (tuple(d * 3.0 + Vector((0, 0, 3.5))), 0.55), (tuple(d * 3.4 + Vector((0, 0, 3.4))), 0.3)], 8, 'stone'))
    body = [((0, 0, 2.8), 2.0), ((0.1, 0, 4.4), 1.95), ((0.3, 0, 6.0), 1.75), ((0.5, 0, 7.6), 1.5), ((0.7, 0, 8.8), 1.35)]
    p.append(loft(body, 14, 'scales'))
    tail = [((-1.0, 0, 3.4), 1.3), ((-2.2, 0.3, 4.2), 1.05), ((-2.9, 0.7, 5.4), 0.8), ((-2.9, 1.0, 6.6), 0.6), ((-2.3, 1.2, 7.5), 0.4)]
    p.append(loft(tail, 10, 'scales'))
    p.append(place(ellipsoid(0.25, 1.1, 1.0, seg=10, rings=6, m='stone'), (-2.1, 1.3, 8.2), (0.5, 0, 0.4)))      # tail fin
    for s in (1, -1): p.append(place(ellipsoid(1.1, 0.2, 0.7, seg=10, rings=6, m='stone'), (0.9, s * 1.75, 5.8), (s * 0.5, -0.4, 0)))  # pectoral fins
    p.append(ellipsoid(1.75, 1.65, 1.8, 0.9, 0, 10.6, 16, 10, 'stone'))
    # the face is modelled, not painted: deep-set eyes under heavy brows, a broad nose pad, and the open mouth the spout leaves
    for s in (1, -1):
        p.append(ellipsoid(0.24, 0.24, 0.24, 2.22, s * 0.72, 11.45, 10, 6, 'c-dark'))
        p.append(ellipsoid(0.07, 0.07, 0.07, 2.42, s * 0.64, 11.56, 6, 4, 'c-white'))
        p.append(place(ellipsoid(0.3, 0.5, 0.15, seg=10, rings=5, m='stone'), (2.18, s * 0.74, 11.8), (s * -0.12, 0, 0)))
    p.append(ellipsoid(0.26, 0.36, 0.2, 3.3, 0, 11.05, 10, 5, 'c-dark'))
    p.append(ellipsoid(1.0, 0.95, 0.65, 2.4, 0, 10.75, 12, 6, 'stone'))   # the snout
    p.append(ellipsoid(0.85, 0.8, 0.35, 2.3, 0, 9.85, 12, 6, 'stone'))    # the lower jaw, open
    p.append(ellipsoid(0.8, 0.66, 0.3, 2.55, 0, 10.2, 12, 6, 'c-dark'))    # inside the mouth
    for k in range(13):  # the mane: stone locks fanning back from the face
        a = -PI * 0.85 + k / 12 * PI * 1.7; d = Vector((-0.35, math.cos(a), math.sin(a))).normalized()
        base = Vector((0.4, 0, 10.6)) + Vector((0, d.y, d.z)) * 1.4
        p.append(loft([(tuple(base), 0.75), (tuple(base + d * 1.0 + Vector((-0.5, 0, 0))), 0.5), (tuple(base + d * 1.7 + Vector((-1.0, 0, -0.2))), 0.12)], 8, 'stone'))
    for s in (1, -1): p.append(place(ellipsoid(0.45, 0.2, 0.5, seg=8, rings=5, m='stone'), (0.6, s * 1.25, 12.2)))  # ears
    return turn(p, MERLION_K)

@model('bay', 'merlion-spout')
def spout():
    # the water from the mouth, arcing 16 m out in front (built along +X, turned like the merlion); the scene can scroll or pulse it
    pts = [(2.6 + u * 16, 0, 10.4 + 2.5 * math.sin(u * PI * 0.8) - u * u * 10) for u in [k / 16 for k in range(17)]]
    return turn([tube(pts, 0.35, 6, 'c-water')], MERLION_K)

@model('bay', 'mbs')
def mbs():
    # three towers (x 100..112, depth 10, 56 high; centred here at x 106, z 30) as two slabs that lean together, the SkyPark ship across their tops
    parts = []
    for tz in (-20, 0, 20):  # tower centres along the length (world z 10, 30, 50 -> here y = -(z - 30))
        y = -tz
        parts.append(prism([(-6, 0), (-1.2, 0), (-1.2, 56), (-6, 56)], 10, 'y', y=y, m='mbs-facade'))                       # the straight west leg
        prof = [(1.2 + 4.8 * (1 - (k / 8) ** 1.6), 56 * k / 8) for k in range(9)]                                          # the east leg curves in at the top
        parts.append(prism([(0.6, 0)] + prof + [(0.6, 56)], 10, 'y', y=y, m='mbs-facade'))
        parts.append(box(1.8, 10.4, 56, 0, y, 0, m='c-glass'))                                                              # the glass slot between them
        for zz in (14, 28, 42): parts.append(box(12.2, 10.3, 0.35, 0, y, zz, m='c-white'))                                  # floor bands
    # the SkyPark: x 100..112, world z -14..66 (y here +44 .. -36), y 56..60, with a bow at the north cantilever end
    hull = [(-6, 0), (6, 0), (6, 4), (-6, 4)]
    deck = prism(hull, 70, 'y', y=-1, z=56, m='steel'); parts.append(deck)
    bow = poly([(-6, 34, 56), (6, 34, 56), (6, 34, 60), (-6, 34, 60), (-3, 44, 58.6), (3, 44, 58.6), (3, 44, 60), (-3, 44, 60)],
               [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7], [0, 3, 2, 1]], 'steel'); fix_normals(bow); parts.append(bow)
    top = poly([(-6, -36, 60.02), (6, -36, 60.02), (6, 34, 60.02), (-6, 34, 60.02)], [[0, 1, 2, 3]], mat('skypark-top', uv='fit', axis='z')); parts.append(top)
    btop = poly([(-6, 34, 60.02), (6, 34, 60.02), (3, 44, 60.02), (-3, 44, 60.02)], [[0, 1, 2, 3]], 'c-leaf'); parts.append(btop)
    for s in (-1, 1): parts.append(box(0.3, 80, 0.9, s * 6.1, 4, 60, m='glass-clear'))                                       # glass balustrades
    return parts

@model('bay', 'artscience', smooth=True)
def artscience():
    # the lotus: a low rounded bowl on a lily pond, and ten broad white fingers of varied heights rising from it, curving
    # outward and tapering to rounded tips. At the root the fingers fill the whole ring, so the building reads as one
    # flower; their inner edges slope down to the roof pool in the middle at 18 m (the engine's cylinder top, under the
    # pad). Everything stays inside the engine's r 13; the finger tips rise past its 18 m to 26 m as thin decoration.
    p = [ellipsoid(7.4, 7.4, 5.0, 0, 0, 5.0, 28, 10, 'lotus'), cyl(4.2, 4.2, 0.6, 20, m='c-concrete')]
    p.append(cyl(4.0, 4.0, 18, 20, m='lotus', cap='c-water'))                       # the core under the roof pool
    p.append(cyl(4.3, 4.3, 0.4, 20, z=17.8, m='c-white', caps=False))                # the pool's rim
    half = PI / 10
    for k in range(10):
        a = k / 10 * 2 * PI; tip = 20 + 6 * (0.5 + 0.5 * math.cos(a - 0.6)) + 0.8 * ((k * 7) % 3 - 1); tip = min(tip, 26)
        bm = bmesh.new(); rows = []; S = 12
        for j in range(S + 1):
            s_ = j / S * 0.97
            rb = 6.6 + 5.8 * s_ ** 2.0; zb = 4.6 + (tip - 4.6) * s_ ** 1.0         # the outer, lower edge
            rt = 3.9 + (6.6 + 5.8 * 0.97 ** 2.0 - 3.9) * s_ ** 1.2; zt = 18 + (tip - 18) * s_   # the inner, upper edge
            ph = half * 0.985 * math.sqrt(max(0.0, 1 - s_ ** 1.7))                   # tapering to a rounded tip
            ring = []
            for t in (-1, -0.5, 0, 0.5, 1):
                bulge = 0.45 * (1 - t * t) * (1 - s_)
                ring.append(bm.verts.new(((rb + bulge) * math.cos(a + t * ph), (rb + bulge) * math.sin(a + t * ph), zb)))
            for t in (1, 0.5, 0, -0.5, -1):
                ring.append(bm.verts.new((rt * math.cos(a + t * ph), rt * math.sin(a + t * ph), zt)))
            rows.append(ring)
        n = len(rows[0])
        for i in range(S):
            for q in range(n): bm.faces.new([rows[i][q], rows[i][(q + 1) % n], rows[i + 1][(q + 1) % n], rows[i + 1][q]])
        bm.faces.new(rows[0][::-1]); bm.faces.new(rows[-1])
        bm.normal_update(); o = obj_from_bm(bm, 'petal', 'lotus'); fix_normals(o); p.append(o)
    p.append(cyl(12.8, 12.8, 0.25, 40, m='c-water'))                                  # the lily pond
    for k in range(14):
        a = k * 2.4; r = 9.5 + (k * 5 % 3); p.append(cyl(0.9, 0.9, 0.05, 8, r * math.cos(a), r * math.sin(a), 0.26, m='c-leaf'))
    return p

@model('bay', 'esplanade-dome', smooth=False)
def esplanade_dome():
    # a unit dome (the scene scales it to each dome's rx, ry, rz): every facet poked into a small spike, the durian shell
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=36, v_segments=16, radius=1)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -1e-4], context='VERTS')
    top = [f for f in bm.faces if all(v.co.z > 0.02 for v in f.verts)]
    r = bmesh.ops.poke(bm, faces=top, offset=0.035)
    o = obj_from_bm(bm, 'esplanade-dome', 'esplanade')
    return [o, cyl(1.01, 1.01, 0.08, 36, m='c-glass', caps=False)]

@model('bay', 'esplanade-terrace')
def esplanade_terrace():
    # the Esplanade's roof terrace block (the engine's box x -28..-18, z -90..-80, 9 high, kept exactly) and, in front of
    # it on the waterfront, the Outdoor Theatre: seating steps down to a stage under a curved canopy. The block has the
    # Esplanade's spiky sunshade fins on its glass, a roof garden with tree planters at the corners (the pad's middle
    # stays clear) and glass railings. The steps and the stage (local +z, south, out to 13.5 m) are low decoration
    # with no collision.
    p = [box(10, 10, 8.6, m='c-glass', top='c-concrete'), box(10.2, 10.2, 0.5, z=0, m='c-granite'), box(10, 10, 0.4, z=8.6, m='c-white', top='plaza')]
    for z0 in (2.9, 5.8): p.append(box(10.05, 10.05, 0.3, z=z0, m='c-cream'))
    for sx, sy, ax in ((0, -5.06, 'x'), (5.06, 0, 'y'), (-5.06, 0, 'y'), (0, 5.06, 'x')):  # triangular sunshade fins
        for k in range(-4, 5):
            for z0 in (0.6, 3.5, 6.3):
                x, y = (sx + k * 1.05, sy) if ax == 'x' else (sx, sy + k * 1.05)
                out = Vector((sx, sy, 0)).normalized() * 0.5
                p.append(poly([(x - (0.45 if ax == 'x' else 0), y - (0.45 if ax == 'y' else 0), z0), (x + (0.45 if ax == 'x' else 0), y + (0.45 if ax == 'y' else 0), z0),
                               (x + out.x, y + out.y, z0 + 1.9)], [[0, 1, 2]], 'c-steel'))
    for s in (-1, 1): p += [box(10, 0.12, 1.0, 0, s * 4.94, 9, m='glass-clear'), box(0.12, 10, 1.0, s * 4.94, 0, 9, m='glass-clear')]
    for sx in (-3.6, 3.6):
        for sy in (-3.6, 3.6):
            p += [box(1.6, 1.6, 0.7, sx, sy, 9, m='c-concrete', top='grass'), cyl(0.15, 0.12, 1.2, 6, sx, sy, 9.7, m='bark')]
            p.append(ellipsoid(1.3, 1.3, 1.0, sx, sy, 11.4, 10, 6, 'c-leaf'))
    for k, (h, d) in enumerate(((3.0, 1.3), (2.25, 1.3), (1.5, 1.3), (0.75, 1.3))):        # seating steps to the stage
        p.append(box(10, d, h, 0, -5 - d / 2 - k * d, 0, m='c-concrete', top='plaza'))
    p.append(box(9, 3.6, 0.7, 0, -12.0, 0, m='c-dark', top='c-dark'))                       # the stage
    for sx in (-4.2, 4.2): p.append(cyl(0.18, 0.18, 5.6, 8, sx, -10.4, 0, m='c-steel'))
    shell = [(math.cos(t) * 2.6 - 10.9, 3.6 + math.sin(t) * 2.2) for t in [PI * 0.1 + j / 10 * PI * 0.8 for j in range(11)]]
    prof = [(y, z) for y, z in shell] + [(y, z - 0.3) for y, z in shell[::-1]]
    p.append(prism(prof, 10, 'x', m='c-white', caps='c-white'))                              # the curved stage canopy
    return p

@model('bay', 'helix')
def helix():
    # along X, 55.5 m long (a to b), the two steel spirals round a walkway; the axis 7 m up, as in the engine
    L, R, parts = 55.5, 3.4, []
    for ph in (0, PI):
        pts = [(-L / 2 + u * L, R * math.cos(u * PI * 14 + ph), 7 + R * math.sin(u * PI * 14 + ph)) for u in [k / 160 for k in range(161)]]
        parts.append(tube(pts, 0.22, 6, 'steel'))
    for k in range(29):  # the struts tying the spirals together
        u = k / 28; x = -L / 2 + u * L; a = u * PI * 14
        parts.append(tube([(x, R * math.cos(a), 7 + R * math.sin(a)), (x, -R * math.cos(a), 7 - R * math.sin(a))], 0.07, 4, 'c-steel'))
    parts.append(box(L, 4, 0.5, z=5.15, m='c-concrete', top='plaza'))
    for x in (-14, 14): parts.append(cyl(0.9, 0.9, 5.2, 10, x, 0, -0.2, m='c-concrete'))
    for s in (-1, 1): parts.append(box(L, 0.1, 1.0, 0, s * 2, 5.65, m='glass-clear'))
    for x in (-18, 0, 18): parts.append(ellipsoid(2.2, 1.4, 1.3, x, -3.6, 6.2, 12, 6, 'glass-clear'))  # the viewing pods
    return parts

def tower(w, d, h, face, crown='roof', seed=0):
    """an office tower inside its w by d by h box: a podium, the shaft with ledges every few floors, a setback top and a crown"""
    p = [box(w, d, 8, m='c-granite', top='c-concrete'), box(w - 0.8, d - 0.8, h * 0.82 - 8, z=8, m=face)]
    for zz in range(20, int(h * 0.82), 16 + seed % 3 * 4): p.append(box(w - 0.4, d - 0.4, 0.5, z=zz, m='c-white'))
    p.append(box(w - 0.8, d - 0.8, 0.6, z=h * 0.82, m='c-white', top=crown))
    sw, sd = w - 3.2, d - 3.2; p.append(box(sw, sd, h * 0.18 - 2.6, z=h * 0.82 + 0.6, m=face, top=crown))
    kind = seed % 4
    if kind == 0: p.append(cyl(0.25, 0.05, 5, 6, z=h - 2, m='c-steel'))                                          # an antenna
    elif kind == 1: p.append(prism([(-sd / 2, 0), (sd / 2, 0), (0, 2)], sw, 'x', z=h - 2, m='c-steel'))            # a pitched glass crown
    elif kind == 2: p.append(box(sw - 2, sd - 2, 2, z=h - 2, m='c-glass'))                                          # a plant floor
    else:
        for s in (-1, 1): p.append(box(0.4, sd, 2.5, s * (sw / 2 - 0.3), 0, h - 2, m='c-white'))                    # crown fins
    return p
for i, (x, z, w, d, h) in enumerate(CBD):
    model('bay', f'cbd-{i}')(lambda w=w, d=d, h=h, i=i: tower(w, d, h, ['glass-a', 'glass-b', 'glass-c'][i % 3], seed=i))

# ---------------------------------------------------------------------------------------------------------- Singapore River
@model('river', 'fullerton')
def fullerton():
    # 18 (x) by 22 (z) by 14, its front (the -Y face here) to the river: a granite podium, a colonnade of Doric columns, cornices, a flat roof for the pad
    W, D, p = 18, 22, []
    p += [box(W, D, 3, m='c-granite'), box(W - 2.4, D - 2.4, 10, z=3, m='colonial'), box(W + 0.4, D + 0.4, 0.7, z=3, m='c-white'), box(W + 0.6, D + 0.6, 1.0, z=12.6, m='c-white', top='c-concrete')]
    for (ax, n, span, off) in (('x', 8, W - 1.6, D / 2 - 0.6), ('y', 9, D - 1.6, W / 2 - 0.6)):
        for k in range(n):
            t = -span / 2 + span * k / (n - 1)
            for s in (-1, 1):
                cx, cy = (t, s * off) if ax == 'x' else (s * off, t)
                p.append(cyl(0.45, 0.4, 9.6, 8, cx, cy, 3.0, m='c-white'))
    for s in (-1, 1): p += [box(W + 0.6, 0.3, 0.9, 0, s * (D / 2 + 0.15), 13.6, m='c-white'), box(0.3, D + 0.6, 0.9, s * (W / 2 + 0.15), 0, 13.6, m='c-white')]  # parapet
    p.append(prism([(-3, 0), (3, 0), (0, 1.6)], 7, 'x', y=-D / 2 + 0.2, z=12.0, m='c-white'))  # the pediment over the river entrance
    p.append(box(4, 0.6, 3.2, 0, -D / 2 - 0.1, 3.0, m='c-dark'))
    return p

def arch(x, y0, y1, rise, z0, n=10):
    return [(x, y0 + (y1 - y0) * k / n, z0 + rise * math.sin(PI * k / n)) for k in range(n + 1)]
@model('river', 'anderson')
def anderson():
    # deck 8 wide (x) and 30 long (world z -74..-44), 2.2..3.6 up; three steel arches a side rising to 10 m
    p = [box(8, 30, 1.4, z=2.2, m='c-concrete', top='plaza')]
    for s in (-1, 1):
        x = s * 4
        for k in range(3):
            y0 = -11 + k * 22 / 3; y1 = y0 + 22 / 3
            pts = arch(x, y0, y1, 6.2, 3.6); p.append(tube(pts, 0.28, 6, 'bridge-iron'))
            for j in range(1, 10): q = pts[j]; p.append(tube([(x, q[1], 3.6), q], 0.07, 4, 'c-white'))
        p.append(box(0.5, 30, 0.9, x, 0, 3.6, m='bridge-iron'))
        for y in (-14, 14): p += [cyl(0.7, 0.8, 2.2, 8, x, y, 0, m='c-granite'), cyl(0.12, 0.12, 4, 6, x, y, 3.6, m='c-dark'), ellipsoid(0.4, 0.4, 0.5, x, y, 7.8, 8, 5, 'c-yellow')]
    return p

@model('river', 'cavenagh')
def cavenagh():
    # deck 6 wide and 32 long (world z -86..-54), 2.2..3.4 up; four white pylons to 9 m and the hanging chains
    p = [box(6, 32, 1.2, z=2.2, m='bridge-iron', top='plaza')]
    for sx in (-3, 3):
        for sy in (-12, 12): p += [cyl(0.8, 0.8, 9, 8, sx, sy, 0, m='c-white'), cyl(1.0, 1.0, 0.5, 8, sx, sy, 9, m='c-white')]
        chain = [(sx, -12 + 24 * k / 12, 3.4 + 5.6 * ((2 * k / 12 - 1) ** 2)) for k in range(13)]
        p.append(tube(chain, 0.16, 6, 'c-white'))
        for q in chain[1:-1]: p.append(tube([(sx, q[1], 3.4), q], 0.05, 4, 'c-white'))
        for sy in (-1, 1): p.append(tube([(sx, sy * 12, 9), (sx, sy * 16, 3.4)], 0.14, 6, 'c-white'))
        p.append(box(0.3, 32, 1.0, sx, 0, 3.4, m='bridge-iron'))
    return p

@model('river', 'warehouse')
def warehouse():
    # one Clarke Quay godown terrace, 22 (x) by 14 (y): the painted front on -Y, a tiled roof band round a flat roof deck at 10 m (pad), awnings
    W, D, p = 22, 14, []
    p.append(box(W, D, 8, m='c-cream'))
    p.append(poly([(-W / 2, -D / 2 - 0.02, 0), (W / 2, -D / 2 - 0.02, 0), (W / 2, -D / 2 - 0.02, 8), (-W / 2, -D / 2 - 0.02, 8)], [[0, 1, 2, 3]], mat('warehouse', uv='fit', axis='y')))
    p.append(poly([(W / 2, D / 2 + 0.02, 0), (-W / 2, D / 2 + 0.02, 0), (-W / 2, D / 2 + 0.02, 8), (W / 2, D / 2 + 0.02, 8)], [[0, 1, 2, 3]], mat('warehouse', uv='fit', axis='y')))
    roof = poly([(-W / 2 - 0.5, -D / 2 - 0.5, 8), (W / 2 + 0.5, -D / 2 - 0.5, 8), (W / 2 + 0.5, D / 2 + 0.5, 8), (-W / 2 - 0.5, D / 2 + 0.5, 8),
                 (-W / 2 + 1.5, -D / 2 + 1.5, 10), (W / 2 - 1.5, -D / 2 + 1.5, 10), (W / 2 - 1.5, D / 2 - 1.5, 10), (-W / 2 + 1.5, D / 2 - 1.5, 10)],
                [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], 'roof-tile'); fix_normals(roof); p.append(roof)
    p.append(poly([(-W / 2 + 1.5, -D / 2 + 1.5, 10), (W / 2 - 1.5, -D / 2 + 1.5, 10), (W / 2 - 1.5, D / 2 - 1.5, 10), (-W / 2 + 1.5, D / 2 - 1.5, 10)], [[0, 1, 2, 3]], 'c-concrete'))
    for k, c in enumerate(('c-pink', 'c-yellow', 'c-teal')):
        x = -W / 2 + W / 6 * (2 * k + 1)
        for s in (-1, 1): p.append(prism([(0, 0), (1.6 * s, -0.5), (1.6 * s, -0.7), (0, -0.2)], W / 3 - 1, 'x', x=x, y=s * D / 2, z=3.4, m=c))
    for s in (-1, 1): p.append(cyl(0.1, 0.1, 1.6, 6, s * 9, 3, 10, m='c-steel'))  # a rooftop bar's umbrella poles
    return p

@model('river', 'canopy')
def canopy():
    # one of Clarke Quay's 'angsana' umbrellas: a steel stem and a wide shallow canopy from 8 to 10 m
    p = [cyl(0.35, 0.25, 8, 8, m='c-steel')]
    bm = bmesh.new(); seg = 8; c0 = bm.verts.new((0, 0, 8)); rim = []
    for k in range(seg):
        a = k / seg * 2 * PI; rim.append(bm.verts.new((6 * math.cos(a), 6 * math.sin(a), 10 - 0.6 * (k % 2))))
    for k in range(seg): bm.faces.new([c0, rim[k], rim[(k + 1) % seg]])
    bm.normal_update(); o = obj_from_bm(bm, 'c', 'canopy'); fix_normals(o); p.append(o)
    for k in range(seg): a = k / seg * 2 * PI; p.append(tube([(0, 0, 7.6), (5.8 * math.cos(a), 5.8 * math.sin(a), 9.9 - 0.6 * (k % 2))], 0.08, 4, 'c-steel'))
    return p

# ---------------------------------------------------------------------------------------------------------- Chinatown
@model('chinatown', 'mariamman')
def mariamman():
    # the compound (local 28 x along the street, 26 deep), its striped wall, the hall with small domes, and the six-tier gopuram at the front (-Y)
    W, D, p = 28, 26, []
    for s in (-1, 1): p += [box(W, 0.6, 5, 0, s * D / 2 - s * 0.3, m='c-cream', top='c-red'), box(0.6, D, 5, s * W / 2 - s * 0.3, 0, m='c-cream', top='c-red')]
    for k in range(-13, 14, 2): p.append(box(0.8, 0.62, 4.2, k, D / 2 - 0.3, 0.4, m='c-red'))
    p += [box(14, 16, 7, 0, 2, m='c-cream', top='c-concrete'), box(14.4, 16.4, 0.6, 0, 2, 7, m='c-red')]
    for x, y in ((-4, -2), (4, -2), (0, 6)): p += [cyl(1.6, 1.6, 1.2, 10, x, y, 7.6, m='c-yellow'), ellipsoid(1.6, 1.6, 2.2, x, y, 8.8, 10, 6, 'c-gold', half=True)]
    p.append(box(W - 2, D - 2, 0.2, m='plaza'))
    gm = mat('gopuram', uv='fit', axis='y')
    gy = -D / 2 + 1  # the gopuram: 12 wide (x) by 6 deep, 18 high, stepping in at each tier, the painting over its whole front
    tiers = [(12, 6, 0, 6)] + [(12 - 1.5 * k, 6 - 0.6 * k, 6 + 2 * (k - 1), 2) for k in range(1, 7)]
    for w, d, z, h in tiers:
        b = box(w, d, h, 0, gy, z, m=gm)
        p.append(b)
    p += [box(2.6, 2.0, 1.2, 0, gy, 18, m='c-cream')] + [cyl(0.25, 0.05, 1.2, 6, x, gy, 19.2, m='c-gold') for x in (-0.9, 0, 0.9)]
    return p

def hip_roof(w, d, z, rise, over=1.2, m='c-roofgreen', lift=0.6):
    """a flared hip roof over a w by d storey at height z: eaves `over` out, corners tipped up by `lift`"""
    W, D = w / 2 + over, d / 2 + over
    pts = [(-W, -D, z + lift), (W, -D, z + lift), (W, D, z + lift), (-W, D, z + lift), (-W * 0.55, -D * 0.4, z + rise), (W * 0.55, -D * 0.4, z + rise),
           (W * 0.55, D * 0.4, z + rise), (-W * 0.55, D * 0.4, z + rise), (0, -D, z), (W, 0, z), (0, D, z), (-W, 0, z)]
    f = [[0, 8, 4], [8, 1, 5, 4], [1, 9, 5], [9, 2, 6, 5], [2, 10, 6], [10, 3, 7, 6], [3, 11, 7], [11, 0, 4, 7], [4, 5, 6, 7],
         [0, 11, 3, 10, 2, 9, 1, 8]]
    o = poly(pts, f, m); fix_normals(o); return o
@model('chinatown', 'buddha-tooth')
def buddha_tooth():
    # 24 (x) by 26 (y), 24 high: four red storeys stepping in, each under a flared green tiled roof with gold ridges
    p, z = [], 0
    for k, (w, d, h) in enumerate(((24, 26, 6), (20, 22, 5), (16, 18, 5), (11, 12, 4))):
        p.append(box(w - 2.4, d - 2.4, h, 0, 0, z, m='temple-red'))
        p.append(box(w - 1.0, d - 1.0, 0.5, 0, 0, z, m='c-granite') if k == 0 else box(w - 2.2, d - 2.2, 0.4, 0, 0, z, m='c-gold'))
        z += h; rise = 2.2 if k < 3 else 3.8
        p.append(hip_roof(w - 2.4, d - 2.4, z, rise, over=1.5, m='c-roofgreen', lift=0.9))
        z += rise * 0.4 if k < 3 else rise
    p += [cyl(0.5, 0.2, 2.2, 8, 0, 0, z - 0.5, m='c-gold'), box(1.2, 0.5, 4, 0, -12.2, 0, m='c-gold')]
    for s in (-1, 1): p.append(cyl(0.6, 0.6, 5, 8, s * 3, -13.6, 0, m='c-red'))
    return p

@model('chinatown', 'maxwell')
def maxwell():
    # 32 (x) by 24 (y) by 7: an open hall on columns under a long pitched roof with a raised vent along the ridge
    W, D, p = 32, 24, [box(30, 22, 4.2, m='c-dark', top='c-dark'), box(32, 24, 0.3, m='c-concrete')]
    for x in range(-15, 16, 5):
        for s in (-1, 1): p.append(box(0.5, 0.5, 4.6, x, s * 11.5, 0, m='c-cream'))
    p.append(prism([(-12.8, 4.4), (12.8, 4.4), (12.8, 4.6), (0, 6.4), (-12.8, 4.6)], 33, 'x', m='hawker-roof', caps='c-cream'))
    p.append(prism([(-1.4, 6.0), (1.4, 6.0), (1.4, 6.5), (0, 7.0), (-1.4, 6.5)], 30, 'x', m='hawker-roof', caps='c-cream'))
    for x in (-10, 0, 10): p.append(box(6, 0.3, 1.0, x, -12.2, 3.2, m='c-sign'))
    return p

@model('chinatown', 'peoples-park')
def peoples_park():
    # the podium 44 (x) by 32 (y) by 10 with a shop band, the striped slab 36 by 8 rising to 46, a roof garden on the podium
    p = [box(44, 32, 10, m='c-concrete', top='c-concrete'), box(44.4, 32.4, 2.2, z=4, m='c-glass')]
    p += [box(36, 8, 36, 0, 0, 10, m='peoples-park', top='c-concrete'), box(10, 6, 3, 8, 0, 46, m='c-concrete')]
    p += [box(12, 5, 0.6, -14, -11, 10, m='grass'), box(12, 5, 0.6, 14, -11, 10, m='grass'), box(10, 4, 0.6, -14, 12, 10, m='grass')]
    for s in (-1, 1): p.append(box(0.3, 32, 1.0, s * 22.1, 0, 10, m='c-white'))
    return p

@model('chinatown', 'pinnacle')
def pinnacle():
    # seven slim towers 9 (x) by 12 (y), 50 high, 12 apart along x, tied by sky bridges at 25..28 and 47..50 (the roof one carries the pad)
    p = []
    for k in range(7):
        x = -36 + k * 12
        p += [box(9, 12, 50, x, 0, 0, m='pinnacle', top='c-concrete'), box(9.3, 12.3, 0.4, x, 0, 10, m='c-white')]
    for z in (25, 47):
        p += [box(82, 12, 3, 0, 0, z, m='c-concrete', top='grass'), box(82, 0.2, 1.2, 0, -6, z + 3, m='glass-clear'), box(82, 0.2, 1.2, 0, 6, z + 3, m='glass-clear')]
    return p

# ---------------------------------------------------------------------------------------------------------- Kallang
@model('kallang', 'flyer-terminal')
def flyer_terminal():
    # 50 (x) by 14 (y) by 8: a glass hall under a curved white roof, a garden on top (the pad)
    p = [box(50, 14, 6.4, m='c-glass', top='c-white'), box(50.6, 14.6, 1.6, z=6.4, m='c-white', top='grass')]
    for x in range(-24, 25, 6): p.append(box(0.4, 14.2, 6.4, x, 0, 0, m='c-white'))
    return p

@model('kallang', 'flyer')
def flyer():
    # the legs and hub stay put; the wheel (child node flyer-wheel) turns about the hub, 30 m up, radius 26, in the x-z plane here
    legs = [tube([(sx, sy, 0), (0, sy * 0.3, 30)], 0.9, 8, 'c-white') for sx in (-15, 15) for sy in (-3, 3)]
    legs.append(cyl(1.6, 1.6, 7, 12, 0, 0, 26.5, m='c-steel'))
    base = join(legs, 'flyer')
    w = []
    R, H = 26, 30
    for sy in (-1.2, 1.2): w.append(tube([(R * math.cos(a), sy, H + R * math.sin(a)) for a in [k / 48 * 2 * PI for k in range(48)]], 0.45, 6, 'c-white', closed=True))
    for k in range(24):
        a = k / 24 * 2 * PI
        w.append(tube([(R * math.cos(a), -1.2, H + R * math.sin(a)), (R * math.cos(a + PI / 24), 1.2, H + R * math.sin(a + PI / 24))], 0.12, 4, 'c-white'))
    for k in range(32):
        a = k / 32 * 2 * PI; sy = 1 if k % 2 else -1
        w.append(tube([(0, sy * 3, H), (R * math.cos(a), sy * 1.2, H + R * math.sin(a))], 0.06, 4, 'c-steel'))
    for k in range(28):
        a = k / 28 * 2 * PI; cx, cz = (R + 1.8) * math.cos(a), H + (R + 1.8) * math.sin(a)
        w.append(ellipsoid(1.6, 2.4, 1.3, cx, 0, cz, 10, 6, 'glass-clear'))
        w.append(cyl(0.9, 0.9, 0.3, 8, cx, 0, cz - 1.25, m='c-white'))
    wheel = join(w, 'flyer-wheel')
    # the wheel's origin is the hub: the scene turns flyer-wheel about its z axis (three.js), about one turn in two minutes
    me = wheel.data; me.transform(Matrix.Translation((0, 0, -H))); wheel.location = (0, 0, H); wheel.parent = base
    return base

@model('kallang', 'stadium', smooth=False)
def stadium():
    # the National Stadium: a dome 80 across and 26 high with ribs running over it, a dark opening at the crown and the bowl's base band
    d = ellipsoid(40, 40, 26, seg=40, rings=14, m='stadium', half=True)
    p = [d, cyl(40.4, 40.4, 4, 40, m='c-concrete', caps=False)]
    for k in range(14):
        x = -36 + k * 72 / 13; h = 26 * math.sqrt(max(0, 1 - (x / 40) ** 2)); rr = 40 * math.sqrt(max(0, 1 - (x / 40) ** 2))
        p.append(tube([(x, rr * math.cos(a), 26 * math.sqrt(max(0, 1 - (x / 40) ** 2 - (rr * math.cos(a) / 40) ** 2)) + 0.3) for a in [j / 16 * PI for j in range(17)]], 0.3, 4, 'c-steel'))
    p.append(ellipsoid(14, 20, 0.6, 0, 0, 25.6, 16, 4, 'c-dark', half=True))
    return p

@model('kallang', 'indoor-stadium')
def indoor_stadium():
    # 36 (x) by 32 (y) by 16: a glass base under three stepped pagoda-like roof tiers, a flat top 14 by 12 at 16 m for the pad
    p = [box(34, 30, 7, m='c-glass', top='c-dark'), box(36, 32, 0.6, m='c-concrete')]
    tiers = [(36, 32, 7, 10), (28, 24, 10, 13), (20, 17, 13, 15.6)]
    for (w, d, z0, z1), (w2, d2) in zip(tiers, [(28, 24), (20, 17), (14, 12)]):
        o = poly([(-w / 2, -d / 2, z0), (w / 2, -d / 2, z0), (w / 2, d / 2, z0), (-w / 2, d / 2, z0), (-w2 / 2, -d2 / 2, z1), (w2 / 2, -d2 / 2, z1), (w2 / 2, d2 / 2, z1), (-w2 / 2, d2 / 2, z1)],
                 [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [0, 3, 2, 1]], 'indoor-stadium'); fix_normals(o); p.append(o)
        if z1 < 15: p.append(box(w2 + 0.4, d2 + 0.4, 0.4, z=z1 - 0.2, m='c-white'))
    p.append(box(14, 12, 0.4, z=15.6, m='c-white', top='c-concrete'))
    return p

@model('kallang', 'viaduct')
def viaduct():
    # 200 m of MRT viaduct along x, the deck 6 wide from 7 to 10 m, piers every 25 m, two rails on top
    p = [box(200, 6, 1.6, z=7, m='c-concrete', top='c-concrete'), box(200, 6.4, 0.6, z=8.6, m='c-purple'), box(200, 0.3, 1.0, 0, -3.1, 9.2, m='c-concrete'), box(200, 0.3, 1.0, 0, 3.1, 9.2, m='c-concrete')]
    for x in range(-100, 101, 25): p += [cyl(1.1, 1.3, 7, 10, x, 0, 0, m='c-concrete'), box(4, 3, 0.8, x, 0, 6.4, m='c-concrete')]
    for s in (-1, 1): p.append(box(200, 0.15, 0.2, 0, s * 0.75, 9.2, m='c-steel'))
    return p

# ---------------------------------------------------------------------------------------------------------- Gardens by the Bay
@model('gardens', 'supertree-trunk')
def supertree_trunk():
    # 30 m tall here (the scene scales it in y by h / 30 and sets the crown on top at h - 3): a trunk flared at the foot and
    # wrapped in planted panels (the painted 'supertree' texture, tiled every 6 m), with purple steel ribs spiralling up it
    H = 30; p = []
    bm = bmesh.new(); seg = 16; rings = []
    for j in range(11):
        u = j / 10; r = 1.9 + 1.6 * (1 - u) ** 5
        rings.append([bm.verts.new((r * math.cos(k / seg * 2 * PI), r * math.sin(k / seg * 2 * PI), u * H)) for k in range(seg)])
    for j in range(10):
        for k in range(seg): bm.faces.new([rings[j][k], rings[j][(k + 1) % seg], rings[j + 1][(k + 1) % seg], rings[j + 1][k]])
    bm.normal_update(); p.append(obj_from_bm(bm, 's', mat('supertree', uv='cyl')))
    for k in range(8):
        a0 = k / 8 * 2 * PI
        pts = [((1.9 + 1.6 * (1 - u) ** 5 + 0.12) * math.cos(a0 + u * 1.2), (1.9 + 1.6 * (1 - u) ** 5 + 0.12) * math.sin(a0 + u * 1.2), u * H) for u in [j / 12 for j in range(13)]]
        p.append(tube(pts, 0.14, 4, 'c-purple'))
    return p

@model('gardens', 'supertree-crown')
def supertree_crown():
    # the canopy, placed at the tree's height minus 3: a wide inverted cone of purple-magenta steel lattice (the alpha-cut
    # supertree-lattice texture over radial ribs and rings) flaring from the trunk 10 m below to its 8 m rim at +4 (the
    # engine's crown solid is r 8 from -0 to +4), a lattice deck across the rim to land on, and warm canopy lights
    p = []; seg = 24; R0, R1, Z0, Z1 = 1.9, 8.0, -10.0, 4.0
    prof = [(R0 + (R1 - R0) * t ** 1.7, Z0 + (Z1 - Z0) * t) for t in [j / 10 for j in range(11)]]
    bm = bmesh.new(); rings = [[bm.verts.new((r * math.cos(k / seg * 2 * PI), r * math.sin(k / seg * 2 * PI), z)) for k in range(seg)] for r, z in prof]
    for j in range(len(rings) - 1):
        for k in range(seg): bm.faces.new([rings[j][k], rings[j][(k + 1) % seg], rings[j + 1][(k + 1) % seg], rings[j + 1][k]])
    bm.normal_update(); p.append(obj_from_bm(bm, 'funnel', mat('supertree-lattice', uv='cyl')))
    for k in range(12):
        a = k / 12 * 2 * PI; p.append(tube([(r * math.cos(a), r * math.sin(a), z) for r, z in prof], 0.2, 4, 'c-purple'))
    for j in (4, 6, 8, 10):
        r, z = prof[j]; p.append(tube([(r * math.cos(a), r * math.sin(a), z) for a in [k / 24 * 2 * PI for k in range(24)]], 0.28 if j == 10 else 0.16, 4, 'c-purple', closed=True))
    for k in range(12):  # the deck across the rim: spokes and rings of steel, open to the sky like the canopy
        a = k / 12 * 2 * PI; p.append(tube([(0, 0, 3.9), (7.9 * math.cos(a), 7.9 * math.sin(a), 3.9)], 0.12, 4, 'c-purple'))
    for r in (2.6, 5.2): p.append(tube([(r * math.cos(a), r * math.sin(a), 3.9) for a in [k / 32 * 2 * PI for k in range(32)]], 0.12, 4, 'c-purple', closed=True))
    p.append(cyl(2.2, 2.2, 0.5, 16, z=Z0 - 0.3, m='c-purple'))
    for k in range(20):
        a = k / 20 * 2 * PI + 0.13; p.append(ellipsoid(0.24, 0.24, 0.24, 8.1 * math.cos(a), 8.1 * math.sin(a), 4.25, 6, 3, 'c-light'))
    for k in range(8):
        a = k / 8 * 2 * PI + 0.13; r, z = prof[6]; p.append(ellipsoid(0.24, 0.24, 0.24, r * math.cos(a), r * math.sin(a), z, 6, 3, 'c-light'))
    return p

@model('gardens', 'skyway')
def skyway():
    # the OCBC Skyway in world x and z (its node sits at the origin): a 2.4 m walkway at 20 m between the trunks, with railings
    W = [(152, 50), (158, 78), (176, 56), (152, 50)]
    p = []
    for (x0, z0), (x1, z1) in zip(W, W[1:]):
        a, b = Vector((x0, -z0, 0)), Vector((x1, -z1, 0)); d = (b - a); L = d.length; d.normalize(); n = Vector((-d.y, d.x, 0))
        a2, b2 = a + d * 2.2, b - d * 2.2
        q = [a2 - n * 1.2, b2 - n * 1.2, b2 + n * 1.2, a2 + n * 1.2]
        deck = poly([(v.x, v.y, 19.6) for v in q] + [(v.x, v.y, 20.0) for v in q], [[0, 1, 2, 3], [4, 7, 6, 5], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]], 'c-steel'); fix_normals(deck); p.append(deck)
        for s in (-1, 1): p.append(tube([(*(a2 + n * 1.2 * s)[:2], 21.1), (*(b2 + n * 1.2 * s)[:2], 21.1)], 0.05, 4, 'c-white'))
        for k in range(1, 6): c = a2 + (b2 - a2) * k / 6; p.append(tube([(c.x, c.y, 19.6), (c.x, c.y, 15)], 0.08, 4, 'c-steel')) if k == 3 else None
    return p

@model('gardens', 'flower-dome', smooth=True)
def flower_dome():
    # a glass shell 64 (x) by 44 (y) by 20 high, eleven white steel arches across it, on a planted plinth
    p = [ellipsoid(32, 22, 20, seg=40, rings=12, m='dome-glass', half=True), cyl(1, 1, 1.4, 40, m='c-concrete', caps=False)]
    p[-1].scale = (32.3, 22.3, 1)
    for k in range(11):
        x = -28 + k * 5.6; f = math.sqrt(max(0, 1 - (x / 32) ** 2))
        p.append(tube([(x, 22 * f * math.cos(a) * 1.01, 20 * f * math.sin(a) * 1.01) for a in [j / 14 * PI for j in range(15)]], 0.32, 4, 'c-white'))
    return p

@model('gardens', 'cloud-forest', smooth=True)
def cloud_forest():
    # a taller see-through dome 48 by 44 by 30 over the planted mountain and its waterfall (the water faces -Y, south)
    p = [ellipsoid(24, 22, 30, seg=32, rings=12, m='glass-clear', half=True)]
    for k in range(8):
        a = k / 8 * PI
        p.append(tube([(24 * math.cos(t) * math.cos(a) * 1.01, 22 * math.cos(t) * math.sin(a) * 1.01, 30 * math.sin(t) * 1.01) for t in [j / 16 * PI for j in range(17)]], 0.28, 4, 'c-white'))
    mtn = cyl(15, 5, 25, 14, 0, 3, 0, m='cloud-forest', cap='c-leaf')
    p.append(mtn); p.append(cyl(5.4, 4.4, 1.2, 14, 0, 3, 25, m='c-steel', cap='c-leaf'))
    wf = poly([(-3, -9.8, 1), (3, -9.8, 1), (2.4, -5.8, 24), (-2.4, -5.8, 24)], [[0, 1, 2, 3]], mat('waterfall', uv='fit', axis='y')); p.append(wf)
    p.append(cyl(1, 1, 1.2, 32, m='c-concrete', caps=False)); p[-1].scale = (24.3, 22.3, 1)
    return p

# ---------------------------------------------------------------------------------------------------------- props
def shophouse(look):
    # one unit 6 wide (x) by 12 deep by 9 to the eaves, 12 to the ridge, the painted front on -Y: ledges, pilasters, a signboard, a tiled roof.
    # The sides and back wear the front's colour, with the white string courses wrapped round them, and a white party wall on
    # each side follows the gable 0.35 m over the tiles, so every unit's roof reads whole and a row's end shows a proper gable.
    W, D, p, wall = 6, 12, [], 'c-shop-' + look[-1]
    p.append(box(W, D, 9, m=wall))
    p.append(poly([(-W / 2, -D / 2 - 0.02, 0), (W / 2, -D / 2 - 0.02, 0), (W / 2, -D / 2 - 0.02, 9), (-W / 2, -D / 2 - 0.02, 9)], [[0, 1, 2, 3]], mat(look, uv='fit', axis='y')))
    p.append(prism([(-D / 2 - 0.7, 8.8), (D / 2 + 0.3, 8.8), (D / 2 + 0.3, 9.1), (0, 12), (-D / 2 - 0.7, 9.1)], W + 0.05, 'x', m='roof-tile', caps=wall))
    for s in (-1, 1): p.append(prism([(-D / 2, 8.8), (D / 2, 8.8), (D / 2, 9.6), (0, 12.35), (-D / 2, 9.75)], 0.3, 'x', x=s * (W / 2 - 0.15), m='c-white'))
    p += [box(W + 0.1, 0.5, 0.35, 0, -D / 2 - 0.2, 4.4, m='c-white'), box(W + 0.1, 0.6, 0.5, 0, -D / 2 - 0.25, 8.5, m='c-white')]
    p += [box(W + 0.1, D + 0.1, 0.35, 0, 0, 4.4, m='c-white'), box(W + 0.1, D + 0.1, 0.45, 0, 0, 8.4, m='c-white')]
    for x in (-1.4, 1.4):  # the back's shuttered windows, two a floor
        for z in (1.6, 5.6): p.append(box(1.0, 0.12, 1.6, x, D / 2 + 0.04, z, m='c-roofgreen'))
    for s in (-1, 1): p.append(box(0.35, 0.35, 9, s * (W / 2 - 0.15), -D / 2 - 0.12, 0, m='c-white'))
    p.append(box(3.6, 0.15, 0.7, 0, -D / 2 - 0.12, 3.45, m='c-sign'))
    return p
for look in ('shophouse-a', 'shophouse-b', 'shophouse-c', 'shophouse-d'): model('props', look)(lambda look=look: shophouse(look))

@model('props', 'hdb')
def hdb():
    # an HDB slab block 30 (x) by 10 (y) by 36: a void deck on pillars, eleven floors of flats, a lift core and water tanks on the roof
    p = [box(29, 9, 3.2, m='c-dark'), box(30, 10, 0.3, m='c-concrete')]
    for x in range(-14, 15, 4):
        for s in (-1, 1): p.append(box(0.6, 0.6, 3.2, x, s * 4.6, 0, m='c-cream'))
    p += [box(30, 10, 31.6, 0, 0, 3.2, m='hdb', top='c-concrete'), box(30.4, 10.4, 0.5, 0, 0, 34.8, m='c-white'), box(4, 11, 36.5, 0, 0.2, 0, m='c-cream', top='c-concrete')]
    p += [box(6, 3, 2.4, -8, 0, 35.3, m='c-concrete'), box(6, 3, 2.4, 8, 0, 35.3, m='c-concrete'), box(30.6, 0.3, 0.4, 0, -5.2, 3.2, m='c-teal')]
    return p

@model('props', 'tower-c')
def tower_c(): return tower(14, 14, 60, 'glass-c', seed=1)
@model('props', 'tower-d')
def tower_d(): return tower(12, 12, 44, 'glass-d', seed=2)

@model('props', 'raintree', smooth=True)
def raintree():
    # a rain tree 10 m tall and 14 across: a short trunk with three limbs and a wide umbrella of leafy clumps over a dark core
    p = [cyl(0.55, 0.4, 4, 7, m='bark')]
    for k in range(3):
        a = k / 3 * 2 * PI; p.append(tube([(0, 0, 3.6), (2.2 * math.cos(a), 2.2 * math.sin(a), 6.0), (3.2 * math.cos(a), 3.2 * math.sin(a), 7.0)], 0.28, 5, 'bark'))
    p.append(ellipsoid(6.0, 6.0, 1.8, 0, 0, 7.6, 10, 5, 'c-leaf'))
    for k, (x, y, z, r) in enumerate([(0, 0, 8.6, 3.6), (3.6, 0.8, 7.9, 3.0), (-3.2, 2.2, 8.0, 3.0), (-0.8, -3.6, 7.8, 3.0), (2.0, 3.6, 8.2, 2.6)]):
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1)
        for v in bm.verts: v.co = Vector((v.co.x * r + x, v.co.y * r + y, v.co.z * r * 0.55 + z))
        p.append(obj_from_bm(bm, 'l', 'raintree'))
    return p

@model('props', 'palm')
def palm():
    # a coconut palm about 9 m tall: a gently bent trunk and eight drooping fronds (the painted frond on bent cards)
    pts = [(0.6 * (z / 8) ** 2, 0, z) for z in range(0, 9)]
    p = [tube(pts, 0.25, 6, 'bark')]
    top = Vector(pts[-1])
    for k in range(8):
        a = k / 8 * 2 * PI + 0.2; d = Vector((math.cos(a), math.sin(a), 0)); n = Vector((-d.y, d.x, 0))
        bm = bmesh.new(); vs = []
        for j in range(4):
            u = j / 3; c = top + d * 3.6 * u + Vector((0, 0, 0.8 * u - 1.8 * u * u))
            vs.append((bm.verts.new(c - n * 0.7), bm.verts.new(c + n * 0.7)))
        for j in range(3): bm.faces.new([vs[j][0], vs[j][1], vs[j + 1][1], vs[j + 1][0]])
        o = obj_from_bm(bm, 'f', mat('palm', uv='keep'))
        lay = o.data.uv_layers.new(name='UVMap')
        for poly_ in o.data.polygons:
            for li, vi in zip(poly_.loop_indices, poly_.vertices):
                j, s = vi // 2, vi % 2; lay.data[li].uv = (j / 3 * 0.85 + 0.05, 0.1 + 0.8 * s)
        p.append(o)
    return p

def vehicle(L, Wd, H, side, cab=None, wheels=2):
    p = [box(L, Wd, H - 0.3, z=0.3, m=side, top='c-white')]
    if cab: p.append(box(cab[0], Wd - 0.2, cab[1], cab[2], 0, H - 0.1, m='c-glass', top=side if side.startswith('c-') else 'c-white'))
    for x in ([-L / 2 + 1.0, L / 2 - 1.0] if wheels == 2 else [-L / 2 + 1.2, -L / 2 + 2.4, L / 2 - 1.4]):
        for s in (-1, 1): p.append(place(cyl(0.34, 0.34, 0.26, 10, m='c-tyre'), (x, s * (Wd / 2 - 0.05) + 0.13, 0.34), (PI / 2, 0, 0)))
    return p
@model('props', 'car')
def car(): return vehicle(4.4, 1.8, 1.0, 'c-red', cab=(2.2, 0.55, -0.2))
@model('props', 'taxi')
def taxi(): return vehicle(4.6, 1.8, 1.0, 'car', cab=(2.4, 0.6, -0.2)) + [box(0.8, 0.4, 0.25, -0.2, 0, 1.55, m='c-yellow')]
@model('props', 'bus')
def bus(): return vehicle(12, 2.5, 4.2, 'bus', wheels=3)
@model('props', 'mrt')
def mrt():
    p = vehicle(23, 3.2, 3.8, 'mrt', wheels=3)
    p += [box(0.4, 3.0, 3.0, s * 11.6, 0, 0.6, m='c-dark') for s in (-1, 1)]
    return p

@model('props', 'bumboat')
def bumboat():
    # a 9 m river bumboat: a timber hull with a raised bow and stern, a red canopy roof on posts and benches; 'bob' rocks it gently
    L, W = 9, 2.6
    prof = [(-L / 2, 0.9), (-L / 2 + 0.6, 0.0), (L / 2 - 1.2, 0.0), (L / 2, 1.2)]
    bm = bmesh.new(); top, bot = [], []
    for x, z in prof:
        hw = W / 2 * (0.55 if abs(x) > L / 2 - 0.1 else 1)
        bot.append((bm.verts.new((x, -hw * 0.8, z)), bm.verts.new((x, hw * 0.8, z))))
        top.append((bm.verts.new((x, -hw, 1.3 + (0.4 if x > 0 and abs(x) > L / 2 - 0.1 else 0))), bm.verts.new((x, hw, 1.3 + (0.4 if x > 0 and abs(x) > L / 2 - 0.1 else 0)))))
    for i in range(len(prof) - 1):
        for s in (0, 1): bm.faces.new([bot[i][s], bot[i + 1][s], top[i + 1][s], top[i][s]])
        bm.faces.new([bot[i][0], bot[i][1], bot[i + 1][1], bot[i + 1][0]])
    for e in (0, -1): bm.faces.new([bot[e][0], top[e][0], top[e][1], bot[e][1]])
    bm.normal_update(); hull = obj_from_bm(bm, 'h', 'bumboat'); fix_normals(hull)
    p = [hull, box(L - 1.6, W - 0.4, 0.2, -0.2, 0, 0.6, m='c-cream')]
    for x in (-2.8, 2.4):
        for s in (-1, 1): p.append(cyl(0.06, 0.06, 1.6, 4, x, s * 1.0, 1.2, m='c-steel'))
    p.append(prism([(-1.4, 2.8), (1.4, 2.8), (1.2, 3.0), (-1.2, 3.0)], 6.2, 'x', x=-0.2, m='c-red', caps='c-red'))
    for x in (-2, -0.6, 0.8): p.append(box(0.4, W - 0.6, 0.4, x, 0, 0.8, m='c-blue'))
    for s in (-1, 1): p.append(ellipsoid(0.18, 0.05, 0.18, L / 2 - 0.8, s * 1.0, 1.1, 8, 4, 'c-white'))  # the painted eyes on the bow
    o = join(p, 'bumboat')
    o.animation_data_create(); act = bpy.data.actions.new('bob'); o.animation_data.action = act
    for f, rx, z in ((1, 0, 0), (30, 0.04, 0.06), (60, 0, 0), (90, -0.04, -0.04), (120, 0, 0)):
        o.rotation_euler = (rx, rx * 0.5, 0); o.location = (0, 0, z); o.keyframe_insert('rotation_euler', frame=f); o.keyframe_insert('location', frame=f)
    o.rotation_euler = (0, 0, 0); o.location = (0, 0, 0)
    return o

# ---------------------------------------------------------------------------------------------------------- LODs, stats, renders, export
def tris(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)
for name, (f, o) in list(MODELS.items()):
    o.location = (0, 0, 0) if o.parent is None else o.location
    if tris(o) > 1500 and not o.children and o.animation_data is None:
        lo = o.copy(); lo.data = o.data.copy(); lo.name = name + '-lod1'; lo.data.name = lo.name; SC.collection.objects.link(lo)
        dm = lo.modifiers.new('d', 'DECIMATE'); dm.ratio = 0.33; dm.use_collapse_triangulate = True
        for s in SC.objects: s.select_set(False)
        lo.select_set(True); C.view_layer.objects.active = lo; bpy.ops.object.modifier_apply(modifier='d'); MODELS[name + '-lod1'] = (f, lo)
stats = {}
for name, (f, o) in MODELS.items():
    obs = [o] + list(o.children); mn = Vector((1e9,) * 3); mx = Vector((-1e9,) * 3)
    for ob in obs:
        for v in ob.data.vertices: w = ob.matrix_world @ v.co; mn = Vector(map(min, mn, w)); mx = Vector(map(max, mx, w))
    # Blender (x, y, z) is three.js (x, z, -y)
    stats[name] = {'file': f + '.glb', 'tris': sum(tris(ob) for ob in obs), 'mats': sorted({s.material.name for ob in obs for s in ob.material_slots}),
                   'three_min': [round(mn.x, 2), round(mn.z, 2), round(-mx.y, 2)], 'three_max': [round(mx.x, 2), round(mx.z, 2), round(-mn.y, 2)]}
if RENDERS:
    os.makedirs(RENDERS, exist_ok=True); json.dump(stats, open(os.path.join(RENDERS, 'stats.json'), 'w'), indent=1)
    SC.render.engine = 'BLENDER_EEVEE'; SC.view_settings.view_transform = 'Standard'; SC.render.resolution_x = 480; SC.render.resolution_y = 400; SC.render.film_transparent = False
    wd = bpy.data.worlds.new('w'); wd.use_nodes = True; wd.node_tree.nodes['Background'].inputs[0].default_value = (0.62, 0.78, 0.92, 1); wd.node_tree.nodes['Background'].inputs[1].default_value = 0.9; SC.world = wd
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 3.2; sun.rotation_euler = (0.75, 0.2, -0.6); SC.collection.objects.link(sun)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); SC.collection.objects.link(cam); SC.camera = cam; cam.data.lens = 45; cam.data.clip_end = 2000
    for name, (f, o) in MODELS.items():
        for ob in SC.objects:
            if ob.type == 'MESH': ob.hide_render = not (ob == o or ob.parent == o)
        s = stats[name]; mn, mx = Vector(s['three_min']), Vector(s['three_max']); size = max((mx - mn).length, 2)
        c = Vector(((mn.x + mx.x) / 2, -(mn.z + mx.z) / 2, (mn.y + mx.y) / 2))
        cam.location = c + Vector((0.75, -1.0, 0.55)).normalized() * size * 1.25
        cam.rotation_euler = (c - cam.location).to_track_quat('-Z', 'Y').to_euler()
        SC.render.filepath = os.path.join(RENDERS, name + '.png'); bpy.ops.render.render(write_still=True)
# the glbs: shared tile textures stay out (the scene loads them by material name), the four unique paintings go in
for m in bpy.data.materials:
    if m.name in COLOURS or m.name in EMBED or not m.use_nodes: continue
    for n in [n for n in m.node_tree.nodes if n.type == 'TEX_IMAGE']: m.node_tree.nodes.remove(n)
    m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (1, 1, 1, 1)
for f in sorted({f for f, _ in MODELS.values()}):
    for s in SC.objects: s.select_set(False)
    for name, (ff, o) in MODELS.items():
        if ff == f:
            o.select_set(True)
            for ch in o.children: ch.select_set(True)
    path = os.path.join(OUT, f + '.glb') if not ONLY else os.path.join(OUT, f + '-only.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=False, export_animations=True, export_force_sampling=False,
                              export_image_format='WEBP', export_meshopt_compression_enable=True, export_yup=True)
    print('EXPORTED', path, os.path.getsize(path))
print('STATS', json.dumps({k: v['tris'] for k, v in stats.items()}))
