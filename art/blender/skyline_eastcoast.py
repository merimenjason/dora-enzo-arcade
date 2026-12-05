# Skyline Guardians, chapters round (packet A-eastcoast): builds East Coast Park's models, stylised toon low-poly like the
# districts round (art/blender/skyline_city.py) and Sentosa (art/blender/skyline_sentosa.py, whose helpers this copies), and
# exports them as one meshopt glb, public/art/skyline/eastcoast.glb. The node names are the contract with
# lib/skyline-district-eastcoast.ts (docs/skyline-chapters.md, "East Coast Park" and "Models"):
#   hdb-slab            a Marine Parade HDB slab block, 40 x 12 x 36: a void deck, eleven storeys of corridors, a flat roof (y 36)
#   shelter             an East Coast Park shelter, 6 x 6 x 4, its flat roof the pad (y 4)
#   jetty               Bedok Jetty: the deck 6 wide at y 2.2..3 on piles, 97 m from the shore, then a 12 x 12 head; lamp posts
#                       both sides. At the data's yaw (pi) it runs out to sea: built along three.js -z (Blender +Y)
#   lagoon              East Coast Lagoon Food Village, 40 x 22: a hip roof from 4 m to a flat top at 6 m (the pad), stalls under it
#   ship (+ -lod1)      a container ship at anchor: hull 70 x 12 x 8, two container stacks to 13, the bridge 10 x 12 to 18 (the
#                       pad) with wings out to +-8, and a mast 6.5 m forward of the bridge's middle. At the data's yaw (pi / 2) it
#                       lies along x: built along three.js z (Blender Y), the bow at three.js +z
#   playtower           the Marine Cove play tower, a red-and-white lighthouse 8 x 8, its lookout deck the pad (y 12), a
#                       balcony out east at y 9.8 (the cat call's perch) and a tube slide down from it
#   bike                one cyclist on a bicycle, the movers' kind (S's MOVER_NODE points `bike` at eastcoast.glb#bike): its
#                       length along x, front wheel at +x, origin on the ground
# and three extras nothing places yet (prefixed, since the city looks bare names up across every glb):
#   eastcoast-casuarina  a casuarina tree, 13 m: the `casuarina` tile on drooping tiers (the tile is solid foliage: the city's
#                        cut-out set is only raintree, palm and the Supertree lattice)
#   eastcoast-bbq        a park barbecue pit, 2.4 x 1.2
#   eastcoast-beach      a 120 x 14 m length of the beach, 0.25 high on its land side, sloping into the sea on +z
#   blender -b -P art/blender/skyline_eastcoast.py -- [--out public/art/skyline] [--sheets DIR] [--only name,name]
# --sheets renders the review sheets into DIR: every model alone (front, quarter, far) and the whole district laid out at
# the data's spots and yaws (front, quarter, far and close-ups), each by day and by night (the night tiles from
# public/art/skyline/night/eastcoast/, their -lit maps glowing), plus stats.json (triangles, bounds, materials).
#
# Contract with the scene, as skyline_city.py: each model is one node at the origin, unturned, its origin the middle of its
# base, its front facing +z in three.js (-Y in Blender), in metres. A material named for an East Coast tile carries no image:
# the scene loads public/art/skyline/eastcoast/<name>.webp (UVs in tile units); at night night/eastcoast/<name>.webp and its
# -lit.webp. grass and bark are Marina Bay's tiles; c-* are flat colours (c-light glows at night).
import bpy, bmesh, math, os, sys, json
from mathutils import Vector, Matrix, noise
A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def arg(k, d=None): return A[A.index(k) + 1] if k in A else d
HERE = os.path.dirname(os.path.abspath(__file__)); ART = os.path.normpath(os.path.join(HERE, '..', '..', 'public', 'art', 'skyline'))
TEX = os.path.join(ART, 'eastcoast'); NIGHT = os.path.join(ART, 'night', 'eastcoast')
OUT = arg('--out', ART); SHEETS = arg('--sheets'); ONLY = set(arg('--only', '').split(',')) - {''}
PI = math.pi
bpy.ops.wm.read_factory_settings(use_empty=True); C = bpy.context; SC = C.scene

# ---------------------------------------------------------------------------------------------------------- materials
COLOURS = {
    'c-white': (0.95, 0.94, 0.9), 'c-cream': (0.96, 0.89, 0.76), 'c-dark': (0.12, 0.14, 0.17), 'c-glass': (0.32, 0.52, 0.62), 'c-gold': (0.95, 0.7, 0.22),
    'c-red': (0.75, 0.13, 0.1), 'c-roofgreen': (0.33, 0.5, 0.42), 'c-concrete': (0.74, 0.73, 0.7), 'c-steel': (0.8, 0.83, 0.87), 'c-leaf': (0.2, 0.42, 0.16),
    'c-orange': (0.98, 0.52, 0.12), 'c-water': (0.78, 0.93, 1.0), 'c-light': (1.0, 0.93, 0.62), 'c-blue': (0.22, 0.42, 0.78), 'c-yellow': (0.98, 0.82, 0.25),
    'c-teal': (0.12, 0.62, 0.6), 'c-granite': (0.55, 0.53, 0.5), 'glass-clear': (0.7, 0.88, 0.95),
    # East Coast's own flat colours
    'c-sand': (0.93, 0.83, 0.6), 'c-terracotta': (0.78, 0.36, 0.22), 'c-seagreen': (0.42, 0.72, 0.6), 'c-deck': (0.62, 0.22, 0.18),
    'c-skin': (0.93, 0.74, 0.58), 'c-shade': (0.36, 0.38, 0.36), 'c-timber': (0.62, 0.44, 0.28),
}
TILES = ['hdb-slab', 'casuarina', 'ship-hull', 'containers', 'jetty-deck']   # in eastcoast/
SHARED = ['grass', 'bark']                                                    # the districts round's (Marina Bay's tex), at the top level
EMBED = set()
# tile sizes in metres: hdb-slab is four 3 m storeys, containers four 2.6 m rows, ship-hull its 8 m side (the red third at the waterline)
TILE = {'hdb-slab': (12, 12), 'casuarina': (3, 3), 'ship-hull': (12, 8), 'containers': (16, 10.4), 'jetty-deck': (6, 6), 'grass': (6, 6), 'bark': (2, 3)}
MATS = {}
def tex_file(name, night=False):
    if name in SHARED: return os.path.join(ART, name + '.webp')
    return os.path.join(NIGHT if night else TEX, name + '.webp')
def image(path):
    if os.path.exists(path): return bpy.data.images.load(path, check_existing=True)
    im = bpy.data.images.get('missing') or bpy.data.images.new('missing', 4, 4); im.pixels = [1, 0, 1, 1] * 16; return im
def mat(name, uv='box', axis='y'):
    """a material named for its tile or colour; uv: box (tiles in metres), cyl (round the z axis), keep (set by hand)"""
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = 0.6; m['uv'] = uv; m['axis'] = axis
    if name in COLOURS:
        b.inputs['Base Color'].default_value = (*COLOURS[name], 1)
        if name in ('glass-clear', 'c-water'):
            b.inputs['Alpha'].default_value = 0.35 if name == 'glass-clear' else 0.7; m.surface_render_method = 'BLENDED'
        if name == 'c-light':
            b.inputs['Emission Color'].default_value = (*COLOURS[name], 1); b.inputs['Emission Strength'].default_value = 2.5
    else:
        t = nt.nodes.new('ShaderNodeTexImage'); t.name = 'day'; t.image = image(tex_file(name)); nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
    MATS[name] = m; return m

# ---------------------------------------------------------------------------------------------------------- geometry
def obj_from_bm(bm, name, m):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); SC.collection.objects.link(o)
    for mm in (m if isinstance(m, (list, tuple)) else [m]): me.materials.append(mat(mm) if isinstance(mm, str) else mm)
    return o
def box(sx, sy, sz, x=0, y=0, z=0, m='c-white', top=None, bottom=None):
    """a box sx (X) by sy (Y) by sz (Z), its base at z; top/bottom get their own material if given"""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = Vector((v.co.x * sx + x, v.co.y * sy + y, v.co.z * sz + z + sz / 2))
    ms = [m] + ([top] if top else []) + ([bottom] if bottom else [])
    for f in bm.faces:
        if top and f.normal.z > 0.9: f.material_index = 1
        elif bottom and f.normal.z < -0.9: f.material_index = ms.index(bottom)
    return obj_from_bm(bm, 'box', ms)
def cyl(r1, r2, h, seg=12, x=0, y=0, z=0, m='c-white', cap=None, caps=True, sy=1.0):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=caps, cap_tris=False, segments=seg, radius1=r1, radius2=r2, depth=h)
    for v in bm.verts: v.co = Vector((v.co.x + x, v.co.y * sy + y, v.co.z + z + h / 2))
    ms = [m] + ([cap] if cap else [])
    if cap:
        for f in bm.faces:
            if abs(f.normal.z) > 0.9: f.material_index = 1
    return obj_from_bm(bm, 'cyl', ms)
def poly(pts, faces, m='c-white'):
    bm = bmesh.new(); vs = [bm.verts.new(p) for p in pts]
    for f in faces: bm.faces.new([vs[i] for i in f])
    bm.normal_update(); return obj_from_bm(bm, 'poly', m)
def fix_normals(o):
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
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
def tube(pts, r, seg=6, m='c-steel', closed=False):
    """a straight-segment tube along pts: a ring of seg vertices at each point (no curve object, so the count stays exact)"""
    bm = bmesh.new(); P = [Vector(p) for p in pts]; rings = []
    for i, q in enumerate(P):
        t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]) if not closed else (P[(i + 1) % len(P)] - P[i - 1])
        t.normalize(); u = t.cross(Vector((0, 0, 1))) if abs(t.z) < 0.95 else t.cross(Vector((1, 0, 0))); u.normalize(); v = t.cross(u)
        rings.append([bm.verts.new(q + (u * math.cos(k / seg * 2 * PI) + v * math.sin(k / seg * 2 * PI)) * r) for k in range(seg)])
    n = len(rings) if closed else len(rings) - 1
    for i in range(n):
        a, b = rings[i], rings[(i + 1) % len(rings)]
        for k in range(seg): bm.faces.new([a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]])
    if not closed:
        for ring in (rings[0], rings[-1][::-1]): bm.faces.new(ring[::-1])
    bm.normal_update(); o = obj_from_bm(bm, 'tube', m); fix_normals(o); return o
def ellipsoid(rx, ry, rz, x=0, y=0, z=0, seg=24, rings=12, m='c-white', half=False):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1)
    if half: bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -1e-4], context='VERTS')
    for v in bm.verts: v.co = Vector((v.co.x * rx + x, v.co.y * ry + y, v.co.z * rz + z))
    return obj_from_bm(bm, 'ell', m)
def place(o, loc=(0, 0, 0), rot=(0, 0, 0), scale=None):
    o.location = Vector(loc) + o.location; o.rotation_euler = rot
    if scale: o.scale = scale
    return o
def sel(objs, active=None):
    for s in SC.objects: s.select_set(False)
    for o in objs: o.select_set(True)
    C.view_layer.objects.active = active or objs[0]
def apply(o):
    sel([o]); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); return o
def join(objs, name, smooth=False):
    objs = [apply(o) for o in objs]; sel(objs); bpy.ops.object.join(); o = C.view_layer.objects.active; o.name = name; o.data.name = name
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bm.to_mesh(o.data); bm.free()
    for p in o.data.polygons: p.use_smooth = smooth
    uniq = []
    for s in o.material_slots:
        if s.material not in uniq: uniq.append(s.material)
    remap = [uniq.index(s.material) for s in o.material_slots]; idx = [remap[p.material_index] for p in o.data.polygons]
    o.data.materials.clear()
    for mm in uniq: o.data.materials.append(mm)
    for p, i in zip(o.data.polygons, idx): p.material_index = i
    uv(o); return o
def uv(o):
    """UVs from each face's material: tiles in metres (box/cyl); 'keep' faces were set by hand"""
    me = o.data; bm = bmesh.new(); bm.from_mesh(me); lay = bm.loops.layers.uv.verify(); mats = me.materials
    for f in bm.faces:
        m = mats[f.material_index]; mode = m.get('uv', 'box'); tw, th = TILE.get(m.name, (4, 4)); n = f.normal
        if mode == 'keep': continue
        if mode == 'sphere':   # an equirectangular painting round a sphere centred at (0, 0, m['cz'])
            cz = m.get('cz', 0.0); us, vs = [], []
            for l in f.loops:
                d = Vector((l.vert.co.x, l.vert.co.y, l.vert.co.z - cz)); r = max(d.length, 1e-6)
                us.append(0.5 + math.atan2(d.y, d.x) / (2 * PI)); vs.append(0.5 + math.asin(max(-1, min(1, d.z / r))) / PI)
            if max(us) - min(us) > 0.5: us = [u + 1 if u < 0.5 else u for u in us]
            polar = [abs(v - 0.5) > 0.499 for v in vs]
            if any(polar) and not all(polar):   # a pole's own vertex takes the middle of its neighbours' u
                mid = sum(u for u, q in zip(us, polar) if not q) / sum(1 for q in polar if not q); us = [mid if q else u for u, q in zip(us, polar)]
            for l, u, v in zip(f.loops, us, vs): l[lay].uv = (u, v)
            continue
        if mode == 'cyl':
            us = [math.atan2(l.vert.co.y, l.vert.co.x) / (2 * PI) for l in f.loops]
            if max(us) - min(us) > 0.5: us = [u + 1 if u < 0 else u for u in us]
            circ = 2 * PI * max(0.5, max(Vector((l.vert.co.x, l.vert.co.y)).length for l in f.loops))
            for l, u in zip(f.loops, us): l[lay].uv = (u * round(max(1, circ / tw)), l.vert.co.z / th)
        else:
            ax = max(range(3), key=lambda i: abs(n[i]))
            for l in f.loops:
                c = l.vert.co
                if ax == 2: l[lay].uv = (c.x / tw, c.y / th)
                elif ax == 0: l[lay].uv = ((c.y if n.x > 0 else -c.y) / tw, c.z / th)
                else: l[lay].uv = ((-c.x if n.y > 0 else c.x) / tw, c.z / th)
    bm.to_mesh(me); bm.free()
def shift(o, dz):
    """move a joined model's mesh up or down after its UVs are set (so a tile lines up with the part, not the origin)"""
    o.data.transform(Matrix.Translation((0, 0, dz))); return o
def turned(parts, name, a):
    """join a model and turn its mesh about the vertical by a (the node itself stays unturned)"""
    o = join(parts, name); o.data.transform(Matrix.Rotation(a, 4, 'Z')); return o
def bumpy(o, amp, scale, seed=0.0, keep_base=True):
    """roughen a hill: push each vertex out along its normal by a little noise, the base ring left where it is"""
    o.data.update()
    for v in o.data.vertices:
        if keep_base and v.co.z < 0.05: continue
        k = noise.noise(Vector((v.co.x / scale + seed, v.co.y / scale, v.co.z / scale)))
        v.co += v.normal * amp * k * min(1, v.co.z / 4)
    return o

MODELS = {}   # name -> object (a top node; children ride along)
def model(name, smooth=False):
    def deco(fn):
        if ONLY and name not in ONLY and name.replace('-lod1', '') not in ONLY: return fn
        parts = fn(); o = join(parts, name, smooth) if isinstance(parts, list) else parts
        o.name = name; MODELS[name] = o; return fn
    return deco
def tris(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)

def railing(pts, h=1.1, posts=True, m='c-white', r=0.05):
    """a hand rail along pts at height h, with posts at each point"""
    p = [tube([(x, y, z + h) for x, y, z in pts], r, 4, m)]
    if posts: p += [tube([(x, y, z), (x, y, z + h)], r, 4, m) for x, y, z in pts]
    return p

# ---------------------------------------------------------------------------------------------------------- Marine Parade
@model('hdb-slab')
def hdb_slab():
    # a Marine Parade slab, 40 x 12 and 36 high: a void deck 3 m high (a shaded core behind cream pillars), then eleven storeys
    # of corridors in the tile from y 3 (each tile is four 3 m storeys, so they line up), cream ends with a sea-green stripe,
    # a parapet, and two lift motor rooms at the ends with a water tank on one (the roof's middle is clear: the pad, y 36)
    W, D, H = 40, 12, 36
    p = [box(W, D, H - 3, z=3, m='hdb-slab', top='c-concrete'), box(W - 2, D - 3, 3, m='c-shade')]
    for x in (-19.5, -10, 0, 10, 19.5):
        for s in (-1, 1): p.append(box(0.8, 0.8, 3, x, s * (D / 2 - 0.4), 0, m='c-cream'))
    for s in (-1, 1):
        p.append(box(0.3, 3, H - 3, s * (W / 2 + 0.1), 0, 3, m='c-seagreen'))                   # the stripe up each end
        p.append(box(W + 0.2, 0.3, 0.9, 0, s * (D / 2 - 0.05), H, m='c-cream'))                 # the parapet
        p.append(box(0.3, D, 0.9, s * (W / 2 - 0.05), 0, H, m='c-cream'))
        p.append(box(5, 6, 3, s * 15, 0, H, m='c-cream', top='c-concrete'))                      # the lift motor rooms
    p.append(cyl(1.4, 1.4, 2.2, 8, 15, 0, H + 3, m='c-steel'))                                   # the water tank
    return p

# ---------------------------------------------------------------------------------------------------------- the park strip
@model('shelter')
def shelter():
    # an East Coast Park shelter: four timber posts, a flat roof slab 6.2 x 6.2 with its top at y 4 (the pad) and a sea-green
    # fascia, a picnic table under it and a lamp (glows at night)
    p = [box(0.35, 0.35, 3.5, sx * 2.6, sy * 2.6, 0, m='c-timber') for sx in (-1, 1) for sy in (-1, 1)]
    p.append(box(6.2, 6.2, 0.5, z=3.5, m='c-seagreen', top='c-concrete'))
    p.append(box(2.4, 1.0, 0.1, z=0.75, m='c-timber')); p.append(box(0.3, 0.3, 0.75, m='c-concrete'))
    p.append(box(0.5, 0.5, 0.15, z=3.35, m='c-light'))
    return p

@model('lagoon')
def lagoon():
    # East Coast Lagoon Food Village, 40 x 22: a ring of hawker stalls under a terracotta hip roof on timber columns, the roof
    # rising from its eaves at 4 m to a flat top 20 x 10 at 6 m (the pad's r 5, and the token 10 m west is clear), a light line
    # round the eaves, and round tables in the middle
    W, D = 40, 22; p = [box(W, D, 0.3, m='c-concrete')]
    for x in (-19, -9.5, 0, 9.5, 19):
        for s in (-1, 1): p.append(box(0.5, 0.5, 3.7, x, s * 10.5, 0.3, m='c-timber'))
    for s in (-1, 1): p.append(box(0.5, 0.5, 3.7, s * 19, 0, 0.3, m='c-timber'))
    ex, ey, tx, ty = W / 2 + 0.5, D / 2 + 0.5, 10, 5
    pts = [(-ex, -ey, 4), (ex, -ey, 4), (ex, ey, 4), (-ex, ey, 4), (-tx, -ty, 6), (tx, -ty, 6), (tx, ty, 6), (-tx, ty, 6)]
    roof = poly(pts, [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7], [3, 2, 1, 0]], ['c-terracotta', 'c-concrete', 'c-timber']); fix_normals(roof)
    for f in roof.data.polygons:
        f.material_index = 1 if f.normal.z > 0.99 else 2 if f.normal.z < -0.99 else 0
    p.append(roof)
    p.append(tube([(-ex, -ey, 3.95), (ex, -ey, 3.95), (ex, ey, 3.95), (-ex, ey, 3.95)], 0.12, 4, 'c-light', closed=True))
    # the stalls: five along each long side and one at each end, each with a coloured signboard (no words) and a steel counter
    cols = ['c-yellow', 'c-teal', 'c-orange', 'c-red', 'c-blue', 'c-seagreen']
    for k, x in enumerate((-14, -7, 0, 7, 14)):
        for s in (-1, 1):
            p.append(box(6, 3, 3, x, s * 8.5, 0.3, m='c-cream', top='c-concrete')); p.append(box(5.4, 0.1, 0.7, x, s * 6.95, 2.4, m=cols[(k + (s > 0) * 3) % 6]))
            p.append(box(5.4, 0.6, 1.0, x, s * 6.7, 0.3, m='c-steel'))
    for s in (-1, 1): p.append(box(3, 8, 3, s * 17, 0, 0.3, m='c-cream', top='c-concrete')); p.append(box(0.1, 7, 0.7, s * 15.45, 0, 2.4, m=cols[2 + s]))
    for x in (-9, -3, 3, 9):
        for y in (-2.5, 2.5): p.append(cyl(0.7, 0.7, 0.75, 6, x, y, 0.3, m='c-white'))
    return p

@model('playtower')
def playtower():
    # the Marine Cove play tower, a lighthouse 8 x 8: an octagonal tower in red and white bands, a lookout deck at y 12 (the pad,
    # r 4.3 with a rail round it), a balcony out east at y 9.8 (x 3.7..6.3: the cat call is at x +5.5) and a tube slide from it
    p = []
    for k in range(6):
        p.append(cyl(3.6 - k * 0.08, 3.6 - (k + 1) * 0.08, 2, 8, z=k * 2, m='c-red' if k % 2 == 0 else 'c-white', caps=False))
    p.append(cyl(4.3, 4.3, 0.4, 8, z=11.6, m='c-white', cap='c-concrete'))
    oct8 = [(4.2 * math.cos(k * PI / 4), 4.2 * math.sin(k * PI / 4)) for k in range(8)]
    p.append(tube([(x, y, 13.0) for x, y in oct8], 0.07, 4, 'c-white', closed=True))
    p += [tube([(x, y, 12), (x, y, 13.0)], 0.06, 4, 'c-white') for x, y in oct8[1::2]]
    p.append(box(2.6, 2.6, 0.3, 5.0, 0, 9.5, m='c-yellow', top='c-concrete'))                   # the balcony
    p.append(tube([(6.2, -1.2, 10.6), (6.2, 1.2, 10.6)], 0.06, 4, 'c-white'))
    p.append(box(1.6, 1.0, 2.2, 3.4, 0, 9.8, m='c-dark'))                                       # the door onto it
    pts = [(5.5, 1.4, 9.6), (7.4, 3.0, 7.4), (7.6, 5.6, 5.0), (5.8, 7.4, 2.8), (3.2, 7.6, 1.0), (1.6, 7.6, 0.4)]
    p.append(tube(pts, 0.55, 8, 'c-yellow'))                                                     # the tube slide
    p.append(box(1.4, 0.15, 1.8, 0, -3.5, 0, m='c-dark'))                                        # the way in
    for z in (4.5, 8.0): p.append(box(1.0, 0.12, 1.2, 0, -3.42, z, m='c-glass'))
    p.append(cyl(5.5, 5.5, 0.1, 12, m='c-sand'))                                                 # its sandpit
    return p

@model('eastcoast-bbq')
def bbq():
    # a park barbecue pit: a concrete trough 2.4 x 1.2 at waist height with a dark grill and a back wall
    return [box(2.4, 1.2, 0.8, m='c-concrete'), box(2.0, 0.9, 0.05, z=0.8, m='c-dark'), box(2.6, 0.2, 0.3, 0, 0.7, 0.8, m='c-concrete')]

@model('eastcoast-casuarina')
def casuarina():
    # a casuarina, 13 m: a slim bark trunk and three drooping tiers of the casuarina tile, narrowing upward (a tall soft spire)
    mat('casuarina', uv='cyl')
    p = [cyl(0.32, 0.18, 9, 6, m='bark', caps=False)]
    for z, r0, r1, h in ((3.2, 3.0, 1.6, 4.0), (6.0, 2.5, 1.2, 3.6), (8.6, 1.8, 0.1, 4.4)):
        p.append(cyl(r0, r1, h, 9, z=z, m='casuarina'))
    return p

@model('eastcoast-beach')
def beach():
    # a 120 (x) by 14 length of the beach: flat at 0.25 on its land side (three.js -z), sloping into the sea on +z
    W, D = 120, 14
    o = poly([(-W / 2, D / 2, 0.25), (W / 2, D / 2, 0.25), (W / 2, -2, 0.25), (-W / 2, -2, 0.25), (-W / 2, -D / 2, -0.5), (W / 2, -D / 2, -0.5)],
             [[0, 1, 2, 3], [3, 2, 5, 4]], 'c-sand'); fix_normals(o); return [o]

# ---------------------------------------------------------------------------------------------------------- Bedok Jetty
@model('jetty')
def jetty():
    # Bedok Jetty, built along Blender +Y (three.js -z; the data's yaw pi turns it out to sea): a short ramp up from the beach, the
    # deck 6 wide (x +-3) at y 2.2..3 from 0 to 97 m, then the head 12 x 12 to 109 m; pairs of piles, a rail each side, and ten
    # lamp posts at x +-2.6 from 12 to 92 m (the data's lamp cylinders, z 130..210)
    L, H = 97, 109
    p = [box(6, L, 0.8, 0, L / 2, 2.2, m='c-concrete', top='jetty-deck'), box(12, H - L, 0.8, 0, (L + H) / 2, 2.2, m='c-concrete', top='jetty-deck')]
    ramp = poly([(-3, -6, 0), (3, -6, 0), (3, 0, 3), (-3, 0, 3), (-3, 0, 2.2), (3, 0, 2.2)], [[0, 1, 2, 3], [1, 5, 2], [0, 3, 4], [0, 4, 5, 1]], 'c-concrete'); fix_normals(ramp); p.append(ramp)
    for y in range(6, 97, 13):
        for s in (-1, 1): p.append(cyl(0.35, 0.35, 2.6, 6, s * 2.4, y, -0.4, m='c-concrete', caps=False))
    for sx in (-1, 1):
        for sy in (L + 1, H - 1): p.append(cyl(0.45, 0.45, 2.6, 6, sx * 5, sy, -0.4, m='c-concrete', caps=False))
    for s in (-1, 1):   # the rails along the deck, then round the head (open where the deck comes in)
        p.append(tube([(s * 2.95, 0, 4.0), (s * 2.95, L, 4.0)], 0.06, 4, 'c-white'))
        p += [tube([(s * 2.95, y, 3.0), (s * 2.95, y, 4.0)], 0.05, 4, 'c-white') for y in range(0, L + 1, 12)]
        p.append(tube([(s * 3, L, 4.0), (s * 5.95, L, 4.0), (s * 5.95, H - 0.05, 4.0), (0, H - 0.05, 4.0)], 0.06, 4, 'c-white'))
        p += [tube([(s * x, y, 3.0), (s * x, y, 4.0)], 0.05, 4, 'c-white') for x, y in ((5.95, L), (5.95, L + 6), (5.95, H - 0.05), (3, H - 0.05))]
    for y in range(12, 93, 20):   # the lamp posts: a pole to 7 m and a lantern (glows at night)
        for s in (-1, 1):
            p.append(cyl(0.12, 0.1, 3.6, 5, s * 2.6, y, 3, m='c-dark', caps=False))
            p.append(box(0.5, 0.5, 0.6, s * 2.6, y, 6.5, m='c-light')); p.append(box(0.7, 0.7, 0.15, s * 2.6, y, 7.1, m='c-dark'))
    return p

# ---------------------------------------------------------------------------------------------------------- the Strait
def hull(lod=False):
    """the hull, 70 along Blender Y (three.js z), 12 wide, deck at 8: a flat stern at +Y 35, the sides drawn in to a raked bow at
    -Y 35. It goes 0.6 m under the water, so the ship-hull tile's red third shows at the waterline"""
    L, B = 35, 6
    plan = [(-B, L), (B, L), (B, -22), (B * 0.55, -31.5), (0, -35), (-B * 0.55, -31.5), (-B, -22)] if not lod else [(-B, L), (B, L), (B, -24), (0, -35), (-B, -24)]
    n = len(plan); bm = bmesh.new()
    lo = [bm.verts.new((x * 0.92, y * 0.97 if y < 0 else y, -0.6)) for x, y in plan]; hi = [bm.verts.new((x, y, 8)) for x, y in plan]
    for i in range(n):
        j = (i + 1) % n; bm.faces.new([lo[i], lo[j], hi[j], hi[i]])
    bm.faces.new(hi); bm.faces.new(lo[::-1]); bm.normal_update(); o = obj_from_bm(bm, 'hull', ['ship-hull', 'c-deck']); fix_normals(o)
    for f in o.data.polygons:
        if abs(f.normal.z) > 0.9: f.material_index = 1
    return o

def ship_parts(lod=False):
    p = [hull(lod)]
    # the container stacks, 7..33 m either side of the bridge, from the deck (8) to 13 (in three bays of slightly different heights)
    for s in (-1, 1):
        bays = ((7, 15.5, 4.6), (15.5, 24.5, 5.0), (24.5, 33, 4.4)) if not lod else ((7, 33, 5.0),)
        for a, b, h in bays: p.append(box(11.4, b - a - 0.3, h, 0, s * (a + b) / 2, 8.0, m='containers', top='containers'))
    # the bridge: 10 long (Y) by 12 wide, to 18 (the pad), a band of windows near the top, wings out to x +-8 at its front
    p += [box(12, 10, 9.4, 0, 0, 8.0, m='c-white'), box(12.4, 10.4, 0.6, 0, 0, 17.4, m='c-white', top='c-concrete')]
    p.append(box(12.05, 10.05, 1.2, 0, 0, 15.6, m='c-glass'))
    p.append(box(16, 2.2, 0.4, 0, -4.0, 15.4, m='c-white'))
    if not lod:
        p.append(box(16.4, 0.12, 0.9, 0, -5.0, 15.8, m='c-white'))                             # the wings' screens
        for z in (10.5, 13.0): p.append(box(12.05, 10.05, 0.5, 0, 0, z, m='c-glass'))         # the cabins' windows
        # the mast forward of the bridge (three.js z +6.5, Blender Y -6.5), its yard at 16.6 (the cat's perch at 17) and a radar
        p.append(cyl(0.22, 0.16, 9.6, 6, 0, -6.5, 8.0, m='c-white'))
        p.append(tube([(-2.2, -6.5, 16.6), (2.2, -6.5, 16.6)], 0.1, 4, 'c-white'))
        p.append(box(2.4, 0.4, 0.2, 0, -6.5, 17.6, m='c-dark')); p.append(box(0.3, 0.3, 0.3, 0, -6.5, 18.0, m='c-light'))
        p.append(box(1.4, 1.4, 1.2, 0, 34, 8.0, m='c-red'))                                     # the stern's deckhouse
        p.append(box(0.2, 0.2, 2.2, 0, -33.6, 8.0, m='c-white')); p.append(box(0.3, 0.3, 0.3, 0, -33.6, 10.2, m='c-light'))   # the anchor light
        p += railing([(-5.6, -22, 8), (-3.3, -31, 8), (0, -34.4, 8), (3.3, -31, 8), (5.6, -22, 8)], h=1.0, posts=False)
    return p

@model('ship')
def ship(): return ship_parts()
@model('ship-lod1')
def ship_lod(): return ship_parts(lod=True)

# ---------------------------------------------------------------------------------------------------------- the mover
@model('bike')
def bike():
    # one cyclist, about 1.8 long and 1.7 tall: two dark wheels, a blue frame, a rider in an orange top and a white helmet leaning
    # into the bars. Length along x, the front wheel at +x (the way the city turns a mover), origin on the ground
    p = [place(cyl(0.34, 0.34, 0.05, 8, m='c-dark'), (x, 0.025, 0.34), (PI / 2, 0, 0)) for x in (-0.55, 0.55)]
    for a, b in (((-0.55, 0, 0.34), (-0.05, 0, 0.36)), ((-0.05, 0, 0.36), (-0.17, 0, 0.84)), ((-0.17, 0, 0.84), (0.42, 0, 0.86)),
                 ((-0.05, 0, 0.36), (0.42, 0, 0.86)), ((0.42, 0, 0.98), (0.55, 0, 0.34))):
        p.append(tube([a, b], 0.035, 3, 'c-blue'))
    p.append(tube([(0.42, -0.24, 0.98), (0.42, 0.24, 0.98)], 0.03, 3, 'c-dark'))
    # the rider: legs to the pedals, a leaning torso, arms to the bars, head and helmet
    for s, (kx, fx, fz) in ((-1, (0.12, -0.05, 0.25)), (1, (0.02, 0.05, 0.45))):
        p.append(tube([(-0.17, s * 0.1, 0.9), (kx + 0.12, s * 0.12, 0.72), (fx, s * 0.14, fz)], 0.07, 4, 'c-dark'))
    p.append(place(ellipsoid(0.17, 0.15, 0.3, 0, 0, 0, 6, 4, 'c-orange'), (0.0, 0, 1.15), (0, 0.75, 0)))
    for s in (-1, 1): p.append(tube([(0.18, s * 0.15, 1.32), (0.42, s * 0.22, 0.99)], 0.045, 3, 'c-skin'))
    p.append(ellipsoid(0.12, 0.11, 0.13, 0.33, 0, 1.47, 6, 4, 'c-skin'))
    p.append(ellipsoid(0.15, 0.13, 0.1, 0.31, 0, 1.53, 6, 3, 'c-white', half=True))
    return p

# ---------------------------------------------------------------------------------------------------------- stats, sheets, export
stats = {}
for name, o in MODELS.items():
    obs = [o] + list(o.children); mn = Vector((1e9,) * 3); mx = Vector((-1e9,) * 3)
    for ob in obs:
        for v in ob.data.vertices: w = ob.matrix_world @ v.co; mn = Vector(map(min, mn, w)); mx = Vector(map(max, mx, w))
    stats[name] = {'tris': sum(tris(ob) for ob in obs), 'mats': sorted({s.material.name for ob in obs for s in ob.material_slots}),
                   'three_min': [round(mn.x, 2), round(mn.z, 2), round(-mx.y, 2)], 'three_max': [round(mx.x, 2), round(mx.z, 2), round(-mn.y, 2)]}
print('STATS', json.dumps({k: v['tris'] for k, v in stats.items()}), 'TOTAL', sum(v['tris'] for k, v in stats.items() if not k.endswith('-lod1')))

# the district laid out as lib/skyline-district-eastcoast.ts places it: three.js (x, z, yaw) -> Blender (x, -z, yaw), for the sheets
LAYOUT = ([('hdb-slab', (a + b) / 2, -5, PI) for a, b in ((340, 380), (430, 470), (540, 580), (700, 740), (790, 830), (860, 900))]
          + [('shelter', x, 60, 0) for x in (330, 380, 430, 480, 610, 660, 740, 790, 830, 900)]
          + [('jetty', 700, 118, PI), ('lagoon', 860, 92, 0), ('playtower', 520, 80, 0), ('ship', 450, 250, PI / 2), ('ship', 640, 270, PI / 2), ('ship', 820, 245, PI / 2)]
          + [('eastcoast-beach', x, 118, 0) for x in range(360, 900, 120)] + [('eastcoast-casuarina', x, 98, 0) for x in range(320, 915, 36) if abs(x - 700) > 8 and not 836 < x < 884]
          + [('eastcoast-bbq', x, 66, 0) for x in (355, 455, 585, 685, 765, 815)] + [('bike', x, 106.5, 0) for x in (400, 560, 690, 840)] + [('bike', x, 109.5, PI) for x in (470, 610, 760)])
def sheets():
    os.makedirs(SHEETS, exist_ok=True); json.dump(stats, open(os.path.join(SHEETS, 'stats.json'), 'w'), indent=1)
    SC.render.engine = 'BLENDER_EEVEE'; SC.view_settings.view_transform = 'Standard'; SC.render.resolution_x = 640; SC.render.resolution_y = 480; SC.eevee.taa_render_samples = 16
    wd = bpy.data.worlds.new('w'); wd.use_nodes = True; bg = wd.node_tree.nodes['Background']; SC.world = wd
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.rotation_euler = (0.75, 0.2, -0.6); SC.collection.objects.link(sun)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); SC.collection.objects.link(cam); SC.camera = cam; cam.data.lens = 40; cam.data.clip_end = 4000
    def look(c, d, dist):
        cam.location = c + Vector(d).normalized() * dist; cam.rotation_euler = (c - cam.location).to_track_quat('-Z', 'Y').to_euler()
    def daynight(night):
        bg.inputs[0].default_value = (0.05, 0.06, 0.16, 1) if night else (0.62, 0.78, 0.92, 1); bg.inputs[1].default_value = 0.5 if night else 0.9
        sun.data.energy = 0.35 if night else 3.2; sun.data.color = (0.7, 0.78, 1.0) if night else (1, 0.97, 0.9)
        for m in bpy.data.materials:
            if not m.use_nodes or 'day' not in m.node_tree.nodes or m.name in SHARED: continue
            nt = m.node_tree; b = nt.nodes['Principled BSDF']; t = nt.nodes['day']
            t.image = image(tex_file(m.name, night))
            lit = nt.nodes.get('lit')
            if night:
                if not lit: lit = nt.nodes.new('ShaderNodeTexImage'); lit.name = 'lit'; nt.links.new(lit.outputs['Color'], b.inputs['Emission Color'])
                lit.image = image(os.path.join(NIGHT, m.name + '-lit.webp')); b.inputs['Emission Strength'].default_value = 2.0
            else: b.inputs['Emission Strength'].default_value = 0.0
        if 'c-light' in MATS: MATS['c-light'].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 6.0 if night else 2.5
    def shoot(path): SC.render.filepath = path; bpy.ops.render.render(write_still=True)
    # one model at a time, at the origin
    for night in (False, True):
        daynight(night); tag = 'night' if night else 'day'
        for name, o in MODELS.items():
            for ob in SC.objects:
                if ob.type == 'MESH': ob.hide_render = not (ob == o or ob.parent == o)
            s = stats[name]; mn, mx = Vector(s['three_min']), Vector(s['three_max']); size = max((mx - mn).length, 3)
            c = Vector(((mn.x + mx.x) / 2, -(mn.z + mx.z) / 2, (mn.y + mx.y) / 2))
            for view, d, k in (('front', (0, -1, 0.25), 1.15), ('quarter', (0.75, -1.0, 0.55), 1.25), ('far', (0.6, -1.0, 0.35), 5.0)):
                look(c, d, size * k); shoot(os.path.join(SHEETS, f'{name}-{view}-{tag}.png'))
    # the whole district, every model at its spot (copies), on grass, sand, two roads and the sea
    for ob in SC.objects:
        if ob.type == 'MESH': ob.hide_render = True
    extra = []
    for name, x, z, yaw in LAYOUT:
        if name not in MODELS: continue
        cp = MODELS[name].copy(); SC.collection.objects.link(cp); cp.hide_render = False; extra.append(cp); cp.location = (x, -z, 0); cp.rotation_euler = (0, 0, yaw)
    for x0, x1, z0, z1, y, m in ((150, 1100, 118, 500, -0.3, 'c-blue'), (250, 960, -60, 118, -0.1, 'grass'), (293, 920, 24, 36, -0.05, 'c-concrete'), (293, 920, 106, 110, -0.05, 'c-concrete')):
        g = box(x1 - x0, z1 - z0, 0.2, (x0 + x1) / 2, -(z0 + z1) / 2, y, m=m); g.hide_render = False; extra.append(g)
    c = Vector((620, -110, 10))
    for night in (False, True):
        daynight(night); tag = 'night' if night else 'day'
        for view, cc, d, dist in (('front', c, (0, -1, 0.45), 420), ('quarter', c, (0.7, -0.9, 0.6), 430), ('far', c, (0.3, -1, 0.25), 800),
                                  ('close-jetty', Vector((700, -170, 4)), (0.8, -0.5, 0.35), 110), ('close-lagoon', Vector((850, -85, 6)), (-0.4, -1, 0.45), 85),
                                  ('close-ship', Vector((640, -270, 10)), (0.3, -1, 0.4), 95), ('close-park', Vector((520, -80, 6)), (0.5, -1, 0.35), 80),
                                  ('close-slab', Vector((560, 5, 18)), (0.4, -1, 0.3), 110)):
            look(cc, d, dist); shoot(os.path.join(SHEETS, f'district-{view}-{tag}.png'))
    for e in extra: bpy.data.objects.remove(e, do_unlink=True)

if SHEETS: sheets()
# the glb: the tiles stay out (the scene loads them by material name)
for m in bpy.data.materials:
    if m.name in COLOURS or m.name in EMBED or not m.use_nodes: continue
    for n in [n for n in m.node_tree.nodes if n.type == 'TEX_IMAGE']: m.node_tree.nodes.remove(n)
    m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (1, 1, 1, 1); m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 0
sel([o for o in MODELS.values()] + [ch for o in MODELS.values() for ch in o.children])
path = os.path.join(OUT, 'eastcoast.glb' if not ONLY else 'eastcoast-only.glb')
bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=False, export_animations=False,
                          export_image_format='WEBP', export_meshopt_compression_enable=True, export_yup=True)
print('EXPORTED', path, os.path.getsize(path))
