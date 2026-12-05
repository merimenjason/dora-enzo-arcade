# Skyline Guardians, chapters round (packet A-sentosa): builds Sentosa's models, stylised toon low-poly like the districts
# round (art/blender/skyline_city.py, whose helpers and conventions this copies), and exports them as one meshopt glb,
# public/art/skyline/sentosa.glb. The node names are the contract with lib/skyline-district-sentosa.ts
# (docs/skyline-chapters.md, "Sentosa" and "Models"):
#   faber (+ -lod1)        Mount Faber's hill (rx 40, 30 high, rz 30) and Faber Peak station on top (14 x 10 x 4, roof y 34)
#   vivocity               the mall, 80 x 26 x 14, its wavy roof
#   cable-tower (+ -lod1)  HarbourFront's lattice tower, 6 m base, 42 tall; its head turned onto the line's bend at yaw 0
#   cable-cabin, cablecar  one Singapore Cable Car cabin (the same mesh under both names); origin 3 m under the cable
#   imbiah (+ -lod1)       Imbiah's hill (18 high) and Sentosa station on top (16 x 12 x 12, roof y 30)
#   uss-globe (+ -lod1)    the Universal Studios globe: plinth r 8 to y 3, globe r 5 at y 9; its lettered ring is the child
#                          node uss-ring (uss-ring-lod1 under uss-globe-lod1), origin the globe's middle, turned about y
#   hardrock               Hard Rock Hotel Singapore, 40 x 20 x 20
#   crockfords             Crockfords Tower, elliptical 18 x 12, 24 tall
#   rws-canopy             Resorts World's crystal canopy, 30 x 16, glass at 7.5..8.5 on thin columns
#   skywalk (+ -lod1)      Fort Siloso Skywalk: lift tower 6 x 6 x 18 and its level bridge, heading south-west at yaw 0
#   lifeguard              Siloso Beach's lifeguard tower, 3 x 3 x 6 (its deck, the pad, at y 6)
#   beach-hut              a beach shack, 4 x 4, 6 high
# and two extras the data may place (or the scene may use): siloso-sand (the beach's sand strip, 140 x 35, 0.4 high) and
# cable-span (the two cables of one line, 4 m apart, 1 m long along local +z: the scene scales it along z between towers).
#   blender -b -P art/blender/skyline_sentosa.py -- [--out public/art/skyline] [--sheets DIR] [--only name,name]
# --sheets renders the review sheets into DIR: every model alone (front, quarter, far) and the whole district laid out at
# its real spots (front, quarter, far), each by day and by night (the night tiles from public/art/skyline/night/sentosa/,
# their -lit maps glowing), plus stats.json (triangles, bounds, materials).
#
# Contract with the scene, as skyline_city.py:
# - Each model is one node at the origin, unturned, its origin the middle of its base, its front facing +z in three.js
#   (-Y in Blender), in metres. Built for yaw 0: Faber Peak's cable hall opens east (+x, towards the tower), Sentosa
#   station's halls open north (-z, the Mount Faber Line) and west (-x, the Sentosa Line).
# - A material named for a Sentosa tile (vivocity, hardrock, crockfords, sand, beach-hut, cabin-red, uss-band) carries no
#   image: the scene loads public/art/skyline/sentosa/<name>.webp, the UVs being in tile units; at night
#   night/sentosa/<name>.webp and its <name>-lit.webp. uss-globe's painting is embedded (like gopuram), so it needs no tex entry.
# - grass is the districts round's own tile (public/art/skyline/grass.webp); c-* are flat colours and glass-clear is
#   see-through, with skyline_city.py's colours, since the scene keeps one material per name across every glb.
import bpy, bmesh, math, os, sys, json
from mathutils import Vector, Matrix, noise
A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def arg(k, d=None): return A[A.index(k) + 1] if k in A else d
HERE = os.path.dirname(os.path.abspath(__file__)); ART = os.path.normpath(os.path.join(HERE, '..', '..', 'public', 'art', 'skyline'))
TEX = os.path.join(ART, 'sentosa'); NIGHT = os.path.join(ART, 'night', 'sentosa')
OUT = arg('--out', ART); SHEETS = arg('--sheets'); ONLY = set(arg('--only', '').split(',')) - {''}
PI = math.pi
bpy.ops.wm.read_factory_settings(use_empty=True); C = bpy.context; SC = C.scene

# ---------------------------------------------------------------------------------------------------------- materials
COLOURS = {
    'c-white': (0.95, 0.94, 0.9), 'c-cream': (0.96, 0.89, 0.76), 'c-dark': (0.12, 0.14, 0.17), 'c-glass': (0.32, 0.52, 0.62), 'c-gold': (0.95, 0.7, 0.22),
    'c-red': (0.75, 0.13, 0.1), 'c-roofgreen': (0.33, 0.5, 0.42), 'c-concrete': (0.74, 0.73, 0.7), 'c-steel': (0.8, 0.83, 0.87), 'c-leaf': (0.2, 0.42, 0.16),
    'c-orange': (0.98, 0.52, 0.12), 'c-water': (0.78, 0.93, 1.0), 'c-light': (1.0, 0.93, 0.62), 'c-blue': (0.22, 0.42, 0.78), 'c-yellow': (0.98, 0.82, 0.25),
    'c-teal': (0.12, 0.62, 0.6), 'c-granite': (0.55, 0.53, 0.5), 'glass-clear': (0.7, 0.88, 0.95),
    # Sentosa's own flat colours
    'c-thatch': (0.78, 0.6, 0.34), 'c-rock': (0.58, 0.5, 0.42), 'c-coral': (0.96, 0.45, 0.4),
}
TILES = ['vivocity', 'hardrock', 'crockfords', 'sand', 'beach-hut', 'cabin-red', 'uss-band']   # in sentosa/
SHARED = ['grass']                                                                            # the districts round's, at the top level
EMBED = {'uss-globe'}
TILE = {'vivocity': (14, 12), 'hardrock': (16, 18), 'crockfords': (12, 12), 'sand': (8, 8), 'beach-hut': (4, 3), 'cabin-red': (2.4, 2.6), 'grass': (6, 6)}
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

# ---------------------------------------------------------------------------------------------------------- HarbourFront
def hill(rx, ry, h, seed, seg=28, rings=9):
    """a grassy hill: a half ellipsoid, flattened a little on top, roughened, with rocky outcrops"""
    o = ellipsoid(rx, ry, h, seg=seg, rings=rings, m='grass', half=True)
    for v in o.data.vertices: v.co.z = min(v.co.z, h * 0.97)
    bumpy(o, h * 0.06, rx * 0.35, seed)
    return o

def faber_station(lod=False):
    """Faber Peak station on the hilltop at z 30: a white pavilion 14 x 10 x 4 with a glass band, a flat roof 14.4 x 11 (the pad, y 34),
    the cable hall open on +x (east, to the HarbourFront tower) and the lookout deck on +Y (three.js -z, north: the district's
    "Faber Peak's lookout" call is at z -6.5)"""
    Z = 30; p = [box(16, 12, 1.0, z=Z - 1.0, m='c-concrete'), box(14, 10, 3.4, z=Z, m='c-white')]
    p += [box(14.05, 10.05, 1.4, z=Z + 1.0, m='c-glass'), box(14.4, 11, 0.6, z=Z + 3.4, m='c-white', top='c-concrete')]
    p.append(box(0.3, 6.5, 2.6, 7.0, 0, Z, m='c-dark'))                                        # the cable hall's mouth, facing east
    p.append(box(3.0, 7.5, 0.4, 8.4, 0, Z + 3.0, m='c-red'))                                    # its red hood
    p.append(box(10, 3.5, 0.3, 0, 6.6, Z - 0.3, m='c-concrete'))                               # the lookout deck
    if not lod:
        p += railing([(-5, 8.3, Z), (-1.7, 8.3, Z), (1.7, 8.3, Z), (5, 8.3, Z)])
        p += [box(0.25, 0.25, 4, x, 4.9, Z, m='c-white') for x in (-6.8, -2.3, 2.3, 6.8)]    # the lookout's columns
        p.append(box(14.6, 11.2, 0.15, z=Z + 3.95, m='c-light'))                                # the roof's light line (glows at night)
    return p

@model('faber', smooth=False)
def faber():
    # Mount Faber, about 1:3: a wooded hill 80 x 60 and 30 high, a winding path up its south face, and Faber Peak station on top
    p = [hill(40, 30, 30, 0.3)]
    for k, (a, r) in enumerate([(0.4, 34), (1.9, 30), (3.1, 33), (4.4, 28), (5.6, 31)]):  # rocky outcrops low on the slopes
        x, y = math.cos(a) * r, math.sin(a) * r * 0.74; z = 30 * math.sqrt(max(0, 1 - (x / 40) ** 2 - (y / 30) ** 2)) - 1.5
        p.append(place(ellipsoid(3.2, 2.4, 2.0, x, y, max(0, z), 8, 5, 'c-rock'), rot=(0, 0, a)))
    pts = []
    for k in range(13):   # the road up, a spiral round the south face
        t = k / 12; a = -PI * 0.15 - t * PI * 1.1; r = 37 - 31 * t
        x, y = math.cos(a) * r, math.sin(a) * r * 0.74; z = 30 * math.sqrt(max(0, 1 - (x / 40) ** 2 - (y / 30) ** 2)) + 0.35
        pts.append((x, y, z))
    p.append(tube(pts, 0.7, 4, 'c-concrete'))
    return p + faber_station()

@model('faber-lod1')
def faber_lod():
    return [hill(40, 30, 30, 0.3, seg=16, rings=5)] + faber_station(lod=True)

@model('vivocity')
def vivocity():
    # VivoCity: the long mall on the HarbourFront waterfront, 80 (x) by 26 and 14 high: three storeys of glass behind slim white
    # columns, a deep white roof that rolls in waves along its length, and the rooftop park's lawns and kids' pool
    W, D = 80, 26; p = [box(W - 2, D - 2, 10.2, m='vivocity', top='c-concrete'), box(W, D, 0.6, m='c-granite')]
    for x in range(-36, 37, 8): p.append(box(0.6, 0.6, 10.2, x, -D / 2 + 0.6, 0, m='c-white'))   # the colonnade on the front (three.js +z)
    # the wavy roof: a slab whose top and underside run in waves along x, between y 11 and 14
    bm = bmesh.new(); N = 28; top, bot = [], []
    for i in range(N + 1):
        x = -W / 2 - 1 + (W + 2) * i / N; zt = 12.6 + 1.4 * math.sin(i / N * PI * 4); zb = zt - 1.2
        top.append([bm.verts.new((x, -D / 2 - 1.2, zt)), bm.verts.new((x, D / 2 + 1.2, zt))])
        bot.append([bm.verts.new((x, -D / 2 - 1.2, zb)), bm.verts.new((x, D / 2 + 1.2, zb))])
    for i in range(N):
        bm.faces.new([top[i][0], top[i + 1][0], top[i + 1][1], top[i][1]]); bm.faces.new([bot[i][1], bot[i + 1][1], bot[i + 1][0], bot[i][0]])
        bm.faces.new([bot[i][0], bot[i + 1][0], top[i + 1][0], top[i][0]]); bm.faces.new([top[i][1], top[i + 1][1], bot[i + 1][1], bot[i][1]])
    for e in (0, N): bm.faces.new([bot[e][0], bot[e][1], top[e][1], top[e][0]])
    bm.normal_update(); roof = obj_from_bm(bm, 'roof', 'c-white'); fix_normals(roof); p.append(roof)
    p.append(box(W - 4, D - 4, 1.2, z=10.2, m='c-white'))                                   # the roof's bearing wall
    for x, w in ((-26, 14), (22, 18)): p.append(box(w, 10, 0.3, x, 2, 14.0, m='c-leaf'))    # the rooftop lawns, on the wave crests
    p.append(box(9, 6, 0.32, -2, 3, 12.6, m='c-water'))                                     # the kids' pool in the trough between them
    p.append(box(18, 0.2, 2.0, 0, -D / 2 - 0.02, 7.0, m='c-coral'))                         # the coral banner over the main doors
    return p

def lattice(B, T, H, levels, r=0.28, br=0.12, seg=6):
    """a four-legged tapering steel lattice from half-width B at the foot to T at H: legs, a ring at each level and X braces"""
    p = []; hw = lambda z: B + (T - B) * z / H
    for sx in (-1, 1):
        for sy in (-1, 1): p.append(tube([(sx * B, sy * B, 0), (sx * T, sy * T, H)], r, seg, 'c-white'))
    zs = [H * k / levels for k in range(levels + 1)]
    for z0, z1 in zip(zs, zs[1:]):
        a, b = hw(z0), hw(z1)
        for (x0, y0), (x1, y1) in (((-1, -1), (1, -1)), ((1, -1), (1, 1)), ((1, 1), (-1, 1)), ((-1, 1), (-1, -1))):
            p.append(tube([(x0 * a, y0 * a, z0), (x1 * b, y1 * b, z1)], br, 4, 'c-white'))
            p.append(tube([(x1 * a, y1 * a, z0), (x0 * b, y0 * b, z1)], br, 4, 'c-white'))
        p.append(tube([(-b, -b, z1), (b, -b, z1), (b, b, z1), (-b, b, z1)], br, 4, 'c-white', closed=True))
    return p

def tower_head(lod=False):
    """the tower's head: a red crossbar 9 m wide along x at y 40..41 carrying the two cables' sheaves at x +-2 (the cables run
    along y here, three.js z), a service deck under it and the beacon on top"""
    p = [box(9, 1.4, 1.0, z=40, m='c-red'), box(4.2, 4.2, 0.4, z=37.6, m='c-steel'), box(3.0, 3.0, 2.0, z=38.0, m='c-white')]
    for s in (-1, 1):
        p.append(place(cyl(0.9, 0.9, 0.35, 10 if not lod else 6, m='c-dark'), (s * 2, -0.6, 42), (PI / 2, 0, 0)))   # the sheaves
        p.append(place(cyl(0.9, 0.9, 0.35, 10 if not lod else 6, m='c-dark'), (s * 2, 0.95, 42), (PI / 2, 0, 0)))
        p.append(box(0.3, 2.4, 1.2, s * 2, 0, 41, m='c-steel'))
    p.append(cyl(0.12, 0.12, 2.4, 4, z=41, m='c-steel')); p.append(ellipsoid(0.35, 0.35, 0.35, 0, 0, 43.5, 6, 4, 'c-red'))
    if not lod: p += railing([(-2.1, -2.1, 38), (2.1, -2.1, 38), (2.1, 2.1, 38), (-2.1, 2.1, 38), (-2.1, -2.1, 38)], posts=False)
    return p

# the Mount Faber Line bends at the tower: Faber Peak (-470, 215) -> tower (-390, 240) -> Imbiah (-330, 400), three.js (x, z). The head is
# built with its cables along Blender y; the whole tower is turned so they lie on the bisector of the bend at yaw 0 (the data's yaw)
def _bisector():
    a, b, c = Vector((-470, -215)), Vector((-390, -240)), Vector((-330, -400))   # Blender (x, y) = three.js (x, -z)
    d = (b - a).normalized() + (c - b).normalized(); return math.atan2(-d.x, d.y)  # the turn taking +y onto d
TOWER_TURN = _bisector()
@model('cable-tower')
def cable_tower():
    # HarbourFront's cable car tower, 42 m: a white four-legged lattice 6 m across at the foot, its concrete footings, and the
    # red crossbar head the two cables cross 2 m either side of the tower's middle at y 42 (three.js), on the line's bend
    p = [box(2, 2, 1.2, sx * 3, sy * 3, 0, m='c-concrete') for sx in (-1, 1) for sy in (-1, 1)]
    return turned(p + lattice(3, 1.5, 38, 7) + tower_head(), 'cable-tower', TOWER_TURN)

@model('cable-tower-lod1')
def cable_tower_lod():
    p = [box(2, 2, 1.2, sx * 3, sy * 3, 0, m='c-concrete') for sx in (-1, 1) for sy in (-1, 1)]
    for sx in (-1, 1):
        for sy in (-1, 1): p.append(tube([(sx * 3, sy * 3, 0), (sx * 1.5, sy * 1.5, 38)], 0.35, 4, 'c-white'))
    for z, b in ((12.7, 2.5), (25.3, 2.0), (38, 1.5)): p.append(tube([(-b, -b, z), (b, -b, z), (b, b, z), (-b, b, z)], 0.15, 4, 'c-white', closed=True))
    return turned(p + tower_head(lod=True), 'cable-tower-lod1', TOWER_TURN)

@model('cablecar')
@model('cable-cabin')
def cable_cabin():
    # one cabin, 2.4 x 2.4 and 2.6 tall with chamfered corners in the red cabin tile, a white roof cap, hung from its grip on a
    # 3 m hanger. Origin: the roof's middle, 3 m under the cable, as the district's cabin paths are (FABER_LINE and SENTOSA_LINE
    # less 3 m); the grip sits on the cable at y +3, the floor at y -2.6. Its length (and the grip) runs along x, the way the scene
    # turns a mover. Built with the floor at 0 (so the tile's window band lines up), then moved down. Shipped twice, as
    # cable-cabin (S's MOVER_NODE) and as cablecar (the movers' kind), so either name finds it.
    w, c, H = 2.4, 0.35, 2.6; q = w / 2
    pts2 = [(-q + c, -q), (q - c, -q), (q, -q + c), (q, q - c), (q - c, q), (-q + c, q), (-q, q - c), (-q, -q + c)]
    bm = bmesh.new(); lo = [bm.verts.new((x, y, 0.25)) for x, y in pts2]; hi = [bm.verts.new((x, y, H)) for x, y in pts2]
    fl = [bm.verts.new((x * 0.8, y * 0.8, 0)) for x, y in pts2]
    for i in range(8):
        j = (i + 1) % 8; bm.faces.new([lo[i], lo[j], hi[j], hi[i]]); bm.faces.new([fl[i], fl[j], lo[j], lo[i]])
    bm.faces.new(fl[::-1]); bm.faces.new(hi)
    bm.normal_update(); body = obj_from_bm(bm, 'cab', 'cabin-red'); fix_normals(body)
    for f in body.data.polygons:
        if abs(f.normal.z) > 0.5: f.material_index = 0
    p = [body, cyl(1.0, 0.55, 0.35, 8, z=H, m='c-white')]
    p.append(tube([(0, 0, H + 0.3), (0, 0, H + 2.85)], 0.1, 4, 'c-steel'))
    p.append(tube([(-0.5, 0, H + 2.85), (0.5, 0, H + 2.85)], 0.1, 4, 'c-steel'))
    p.append(box(1.2, 0.5, 0.4, 0, 0, H + 2.8, m='c-dark'))                                  # the grip, along the cable (x), on it at y +3
    o = join(p, 'cable-cabin')
    # the roof cap and floor wear flat colours: re-slot the body's horizontal faces to c-white
    slots = [s.material.name for s in o.material_slots]; wi = slots.index('c-white')
    for f in o.data.polygons:
        if slots[f.material_index] == 'cabin-red' and abs(f.normal.z) > 0.5: f.material_index = wi
    return shift(o, -H)

@model('cable-span')
def cable_span():
    # the two cables of one line, 4 m apart (x +-2), at y 0, 1 m long along three.js +z: the scene scales z to a span's length
    return [tube([(s * 2, 0, 0), (s * 2, -1, 0)], 0.12, 5, 'c-dark') for s in (-1, 1)]

# ---------------------------------------------------------------------------------------------------------- the island
def imbiah_station(lod=False):
    """Sentosa station at Imbiah, on the hilltop at z 18: 16 x 12 x 12, two storeys of glass between white decks, a flat roof (the
    pad, y 30), the Mount Faber Line's hall open north (+Y here, three.js -z) and the Sentosa Line's open west (-x)"""
    Z = 18; p = [box(20, 16, 1.2, z=Z - 1.2, m='c-concrete'), box(16, 12, 11.4, z=Z, m='c-glass')]
    for z in (Z, Z + 5.6): p.append(box(16.4, 12.4, 0.6, z=z, m='c-white'))
    p.append(box(17.2, 13.2, 0.7, z=Z + 11.3, m='c-white', top='c-concrete'))
    p += [box(0.7, 0.7, 11.4, sx * 7.7, sy * 5.7, Z, m='c-white') for sx in (-1, 1) for sy in (-1, 1)]
    p += [box(7.5, 0.4, 4.0, 0, 6.05, Z + 6.6, m='c-dark'), box(0.4, 7.5, 4.0, -8.05, 0, Z + 6.6, m='c-dark')]   # the cable halls' mouths
    p += [box(9, 2.6, 0.4, 0, 7.0, Z + 10.6, m='c-red'), box(2.6, 9, 0.4, -9.0, 0, Z + 10.6, m='c-red')]        # and their red hoods
    if not lod: p.append(box(17.4, 13.4, 0.15, z=Z + 12.0, m='c-light'))
    return p

@model('imbiah')
def imbiah():
    # Imbiah hill, 18 m high and 70 x 60 (the data's dome), with a path up the south face and Sentosa station on top
    p = [hill(35, 30, 18, 1.7, seg=26, rings=8)]
    for a in (0.8, 2.6, 4.1, 5.3):
        x, y = math.cos(a) * 30, math.sin(a) * 25; p.append(place(ellipsoid(2.6, 2.0, 1.8, x, y, 3.0, 8, 5, 'c-rock'), rot=(0, 0, a)))
    pts = []
    for k in range(10):
        t = k / 9; a = -PI * 0.5 + t * PI * 0.9; r = 34 - 24 * t
        x, y = math.cos(a) * r, math.sin(a) * r * 0.87; z = 18 * math.sqrt(max(0, 1 - (x / 35) ** 2 - (y / 30) ** 2)) + 0.35; pts.append((x, y, z))
    p.append(tube(pts, 0.6, 4, 'c-concrete'))
    return p + imbiah_station()

@model('imbiah-lod1')
def imbiah_lod():
    return [hill(35, 30, 18, 1.7, seg=14, rings=5)] + imbiah_station(lod=True)

def globe_parts(lod=False):
    """the plinth and the globe: a fountain basin r 8 to y 3 with jets, a pedestal, and the painted globe r 5 at y 9"""
    s = 20 if lod else 36
    p = [cyl(8, 8, 1.4, s, m='c-white', cap='c-concrete'), cyl(7.4, 7.4, 1.3, s, z=0.2, m='c-water', caps=True)]
    p.append(cyl(8.3, 8.3, 0.25, s, z=1.35, m='c-granite'))                                   # the basin's rim
    p.append(cyl(3.4, 2.6, 2.0, s // 2, z=1.0, m='c-granite', cap='c-concrete'))              # the pedestal, to y 3
    p.append(cyl(1.2, 0.8, 1.6, 12, z=3.0, m='c-steel'))                                      # the stem the globe sits on
    if not lod:
        for k in range(8):   # the fountain's bubblers, low foaming domes round the basin
            a = k / 8 * 2 * PI + PI / 8; d = Vector((math.cos(a), math.sin(a), 0))
            p.append(ellipsoid(0.75, 0.75, 0.55, *(d * 5.6)[:2], 1.4, 8, 4, 'c-white', half=True))
    # the globe: its own sphere UVs (the painting is an equirectangular map, embedded)
    seg, rings = (24, 12) if lod else (40, 20)
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=5)
    bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 0, 9))
    gm = mat('uss-globe', uv='sphere'); gm['cz'] = 9.0; g = obj_from_bm(bm, 'globe', gm)
    for pp in g.data.polygons: pp.use_smooth = True
    p.append(g)
    return p

def ring(name, lod=False):
    """the turning UNIVERSAL ring round the globe's middle: a band r 6.4, 1.4 tall, the lettered tile outside (repeated 4 times
    round), steel inside and on its edges, on four arms to the globe. Its origin is the globe's middle (y 9), turned about y"""
    seg = 32 if lod else 64; R, h = 6.4, 1.4; bm = bmesh.new()
    lo = [bm.verts.new((R * math.cos(2 * PI * k / seg), R * math.sin(2 * PI * k / seg), -h / 2)) for k in range(seg)]
    hi = [bm.verts.new((R * math.cos(2 * PI * k / seg), R * math.sin(2 * PI * k / seg), h / 2)) for k in range(seg)]
    lay = bm.loops.layers.uv.new('UVMap'); fs = []
    for k in range(seg):
        j = (k + 1) % seg; f = bm.faces.new([lo[k], lo[j], hi[j], hi[k]]); fs.append(f)
        u0, u1 = 4 * k / seg, 4 * (k + 1) / seg
        for l, (u, v) in zip(f.loops, ((u0, 0), (u1, 0), (u1, 1), (u0, 1))): l[lay].uv = (u, v)   # reads left to right from outside
    bm.normal_update(); band = obj_from_bm(bm, 'band', mat('uss-band', uv='keep')); fix_normals(band)
    inner = cyl(R - 0.12, R - 0.12, h, seg, z=-h / 2, m='c-steel', caps=False)
    for pp in inner.data.polygons: pp.vertices  # (faces point outward; flipped below so the inside shows steel)
    bmi = bmesh.new(); bmi.from_mesh(inner.data); bmesh.ops.reverse_faces(bmi, faces=bmi.faces); bmi.to_mesh(inner.data); bmi.free()
    p = [band, inner]
    for z in ((-h / 2, h / 2) if not lod else ()): p.append(tube([(R * math.cos(2 * PI * k / seg), R * math.sin(2 * PI * k / seg), z) for k in range(seg)], 0.09, 4, 'c-steel', closed=True))
    if not lod:
        for k in range(4):
            a = k / 4 * 2 * PI + PI / 4; p.append(tube([(math.cos(a) * 4.98, math.sin(a) * 4.98, 0), (math.cos(a) * (R - 0.1), math.sin(a) * (R - 0.1), 0)], 0.1, 4, 'c-steel'))
    o = join(p, name, smooth=False)
    for pp in o.data.polygons:
        if o.material_slots[pp.material_index].material.name == 'uss-band': pp.use_smooth = True
    return o

def uss(name, lod):
    base = join(globe_parts(lod), name)
    rg = ring(name.replace('uss-globe', 'uss-ring'), lod); rg.location = (0, 0, 9); rg.parent = base
    return base

@model('uss-globe')
def uss_globe(): return uss('uss-globe', False)
@model('uss-globe-lod1')
def uss_globe_lod(): return uss('uss-globe-lod1', True)

@model('hardrock')
def hardrock():
    # Hard Rock Hotel Singapore, 40 x 20 and 20 high: six floors of balconies over a glass lobby, a porte-cochere on the front
    # (three.js +z), a parapet round a clear flat roof (the pad's middle), the pool deck's sun shades on one end
    W, D = 40, 20; p = [box(W, D, 3.6, m='c-glass', top='c-concrete'), box(W, D, 15.6, z=3.6, m='hardrock'), box(W + 0.6, D + 0.6, 0.6, z=3.4, m='c-white')]
    p.append(box(W + 0.4, D + 0.4, 0.8, z=19.2, m='c-white', top='c-concrete'))
    for s in (-1, 1): p.append(box(W + 0.4, 0.3, 0.9, 0, s * (D / 2 + 0.05), 20.0, m='c-white')); p.append(box(0.3, D + 0.4, 0.9, s * (W / 2 + 0.05), 0, 20.0, m='c-white'))
    p.append(box(14, 6, 0.5, 0, -D / 2 - 3, 4.2, m='c-white', top='c-coral'))                 # the porte-cochere
    p += [box(0.5, 0.5, 4.2, x, -D / 2 - 5.5, 0, m='c-white') for x in (-6.5, 6.5)]
    p.append(box(6, 8, 2.6, W / 2 - 4, 0, 20.0, m='c-white', top='c-concrete'))              # the plant room, off to one end
    for x in (-15, -11): p.append(place(cyl(1.4, 0.05, 0.6, 8, m='c-orange'), (x, 5.5, 21.4))); p.append(cyl(0.06, 0.06, 1.4, 4, x, 5.5, 20.0, m='c-steel'))
    return p

@model('crockfords')
def crockfords():
    # Crockfords Tower: an elliptical tower 18 x 12 and 24 high in gold-banded glass, a gold crown ring, and a ledge round it at y 19.5 (the cat call's perch)
    mat('crockfords', uv='cyl')
    p = [cyl(9, 9, 22.6, 28, m='crockfords', sy=12 / 18), cyl(9.3, 9.3, 1.4, 28, z=22.6, m='c-gold', cap='c-concrete', sy=12.4 / 18.6)]
    p.append(cyl(10.9, 10.9, 0.5, 28, z=19.5, m='c-white', sy=13 / 21.8))                      # the ledge
    p.append(cyl(9.6, 9.6, 1.0, 28, m='c-granite', sy=12.6 / 19.2))
    p.append(cyl(4, 4, 1.4, 16, z=24, m='c-white', cap='c-concrete', sy=0.7))                 # the roof's lift house
    return p

@model('rws-canopy')
def rws_canopy():
    # Resorts World's crystal canopy: a faceted glass roof 30 x 16 between y 7.5 and 8.5 in a white steel frame, on eight thin columns
    W, D, N, M = 30, 16, 6, 3; bm = bmesh.new(); V = {}
    for i in range(N + 1):
        for j in range(M + 1):
            z = 7.5 + (0.0 if (i + j) % 2 else 0.95) if 0 < i < N and 0 < j < M else 7.5 + 0.5 * ((i + j) % 2)
            V[i, j] = bm.verts.new((-W / 2 + W * i / N, -D / 2 + D * j / M, z))
    for i in range(N):
        for j in range(M):
            a, b, c, d = V[i, j], V[i + 1, j], V[i + 1, j + 1], V[i, j + 1]
            if (i + j) % 2: bm.faces.new([a, b, c]); bm.faces.new([a, c, d])
            else: bm.faces.new([a, b, d]); bm.faces.new([b, c, d])
    V = {k: v.co.copy() for k, v in V.items()}; bm.normal_update(); glass = obj_from_bm(bm, 'glass', 'glass-clear'); fix_normals(glass)
    edge = [V[i, 0] for i in range(N + 1)] + [V[N, j] for j in range(1, M + 1)] + [V[i, M] for i in range(N - 1, -1, -1)] + [V[0, j] for j in range(M - 1, 0, -1)]
    p = [glass, tube([tuple(e) for e in edge], 0.16, 4, 'c-white', closed=True)]
    for i in (1, 3, 5): p.append(tube([tuple(V[i, j]) for j in range(M + 1)], 0.08, 4, 'c-white'))
    for x in (-13.5, -4.5, 4.5, 13.5):
        for y in (-6.5, 6.5): p.append(tube([(x, y, 0), (x, y, 7.6)], 0.16, 5, 'c-white')); p.append(cyl(0.5, 0.5, 0.3, 6, x, y, 0, m='c-granite'))
    return p

def skywalk_parts(lod=False):
    """the lift tower 6 x 6 and 18 tall (a glass lift shaft in a white steel frame, its top deck 9 x 9 the pad) and the bridge,
    2.4 wide, from the tower for 34 m and level, its deck top at y 16.5 (the data's capsule), to a landing on the fort's bluff.
    Built along -x, then the whole model is turned (SKYWALK_TURN) so at yaw 0 the bridge heads south-west, as the data's does"""
    p = [box(4, 4, 16, m='c-glass'), box(9, 9, 0.5, z=17.5, m='c-white', top='c-concrete'), box(6.4, 6.4, 0.6, m='c-concrete')]
    for sx in (-1, 1):
        for sy in (-1, 1): p.append(box(0.5, 0.5, 18, sx * 2.8, sy * 2.8, 0, m='c-white'))
    for z in (4, 8, 12, 16): p.append(box(6.0, 6.0, 0.35, z=z, m='c-white'))
    if not lod:
        p += railing([(-4.4, -4.4, 18), (4.4, -4.4, 18), (4.4, 4.4, 18), (-4.4, 4.4, 18), (-4.4, -4.4, 18)], posts=False)
        p += [tube([(x, y, 18), (x, y, 19.1)], 0.05, 4, 'c-white') for x, y in ((-4.4, -4.4), (4.4, -4.4), (4.4, 4.4), (-4.4, 4.4))]
    L, x0, z0, z1 = 34, -3, 16.5, 16.5
    deck = poly([(x0, -1.2, z0), (x0 - L, -1.2, z1), (x0 - L, 1.2, z1), (x0, 1.2, z0), (x0, -1.2, z0 - 0.5), (x0 - L, -1.2, z1 - 0.5), (x0 - L, 1.2, z1 - 0.5), (x0, 1.2, z0 - 0.5)],
                [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [0, 4, 7, 3], [1, 2, 6, 5]], 'c-concrete'); fix_normals(deck); p.append(deck)
    for s in (-1, 1):
        n = 2 if lod else 6
        p += railing([(x0 - L * k / n, s * 1.2, z0 + (z1 - z0) * k / n) for k in range(n + 1)], posts=not lod)
        p.append(tube([(x0, s * 1.2, z0 - 0.55), (x0 - L, s * 1.2, z1 - 0.55)], 0.12, 4, 'c-white'))   # the edge girders
    for t in (0.35, 0.7):   # the bridge's V supports
        x = x0 - L * t; z = z0 + (z1 - z0) * t
        for s in (-1, 1): p.append(tube([(x + s * 3, 0, 0), (x, 0, z - 0.5)], 0.3, 5 if not lod else 4, 'c-white'))
    p.append(box(5, 5, z1, x0 - L - 2.5, 0, 0, m='c-rock', top='c-concrete'))                 # the landing on the fort's bluff
    return p

# the data's bridge runs from (-514, 382) to (-538, 410): heading (-24, 28) in three.js (x, z), so Blender (-24, -28). The bridge is
# built along Blender -x, so turn it by the angle that takes (-1, 0) onto that heading
SKYWALK_TURN = math.atan2(28, 24)
@model('skywalk')
def skywalk(): return turned(skywalk_parts(), 'skywalk', SKYWALK_TURN)
@model('skywalk-lod1')
def skywalk_lod(): return turned(skywalk_parts(lod=True), 'skywalk-lod1', SKYWALK_TURN)

@model('lifeguard')
def lifeguard():
    # Siloso Beach's lifeguard tower: four legs, a yellow cabin 3 x 3 at y 2.4..4.8, a red-and-white sunshade deck at y 6 (the pad)
    # and a ladder up the front (three.js +z)
    p = [tube([(sx * 1.3, sy * 1.3, 0), (sx * 1.2, sy * 1.2, 2.4)], 0.12, 4, 'c-white') for sx in (-1, 1) for sy in (-1, 1)]
    p += [box(3, 3, 2.4, z=2.4, m='c-yellow'), box(3.2, 3.2, 0.2, z=2.3, m='c-white'), box(2.0, 0.1, 0.9, 0, -1.52, 3.6, m='c-dark')]
    p += [box(0.15, 0.15, 1.2, sx * 1.4, sy * 1.4, 4.8, m='c-white') for sx in (-1, 1) for sy in (-1, 1)]
    p.append(box(4.4, 4.4, 0.3, z=5.7, m='c-red', top='c-white'))
    for s in (-1, 1): p.append(tube([(s * 0.4, -3.4, 0), (s * 0.4, -1.6, 2.4)], 0.06, 4, 'c-white'))
    p.append(tube([(0, -2.2, 6), (0, -2.2, 8.2)], 0.05, 4, 'c-steel')); p.append(box(0.1, 0.8, 0.5, 0.05, -2.2, 7.7, m='c-red'))
    return p

@model('beach-hut')
def beach_hut():
    # a Siloso beach shack: plank walls 4 x 4 and 3 high in the painted tile, a thatched hip roof to 6 m, and four corner posts
    p = [box(4, 4, 3, m='beach-hut', top='c-thatch'), box(4.4, 4.4, 0.25, m='c-concrete')]
    bm = bmesh.new(); e = 2.6; vs = [bm.verts.new((x, y, 2.8)) for x, y in ((-e, -e), (e, -e), (e, e), (-e, e))]; t = [bm.verts.new((-0.6, 0, 6)), bm.verts.new((0.6, 0, 6))]
    bm.faces.new([vs[0], vs[1], t[1], t[0]]); bm.faces.new([vs[2], vs[3], t[0], t[1]]); bm.faces.new([vs[1], vs[2], t[1]]); bm.faces.new([vs[3], vs[0], t[0]])
    bm.faces.new(vs[::-1]); bm.normal_update(); roof = obj_from_bm(bm, 'roof', 'c-thatch'); fix_normals(roof); p.append(roof)
    p += [tube([(sx * 2.4, sy * 2.4, 0), (sx * 2.4, sy * 2.4, 2.85)], 0.1, 4, 'c-thatch') for sx in (-1, 1) for sy in (-1, 1)]
    return p

@model('siloso-sand')
def siloso_sand():
    # Siloso Beach's strip, 140 (x) by 35: a low sand bank 0.4 high that slopes into the sea on its south side (three.js +z)
    W, D = 140, 35; bm = bmesh.new(); N = 14; top, bot = [], []
    for i in range(N + 1):
        x = -W / 2 + W * i / N; wob = 1.6 * math.sin(i * 1.3)
        top.append([bm.verts.new((x, -D / 2 + 4 + wob, 0.4)), bm.verts.new((x, D / 2 - 2, 0.4))]); bot.append([bm.verts.new((x, -D / 2 + wob, -0.6)), bm.verts.new((x, D / 2 + 1.5, -0.2))])
    for i in range(N):
        bm.faces.new([top[i][0], top[i + 1][0], top[i + 1][1], top[i][1]]); bm.faces.new([bot[i][0], bot[i + 1][0], top[i + 1][0], top[i][0]])
        bm.faces.new([top[i][1], top[i + 1][1], bot[i + 1][1], bot[i][1]])
    for e in (0, N): bm.faces.new([bot[e][0], top[e][0], top[e][1], bot[e][1]])
    bm.normal_update(); o = obj_from_bm(bm, 'siloso-sand', 'sand'); fix_normals(o)
    return [o]

# ---------------------------------------------------------------------------------------------------------- stats, sheets, export
stats = {}
for name, o in MODELS.items():
    obs = [o] + list(o.children); mn = Vector((1e9,) * 3); mx = Vector((-1e9,) * 3)
    for ob in obs:
        for v in ob.data.vertices: w = ob.matrix_world @ v.co; mn = Vector(map(min, mn, w)); mx = Vector(map(max, mx, w))
    stats[name] = {'tris': sum(tris(ob) for ob in obs), 'mats': sorted({s.material.name for ob in obs for s in ob.material_slots}),
                   'three_min': [round(mn.x, 2), round(mn.z, 2), round(-mx.y, 2)], 'three_max': [round(mx.x, 2), round(mx.z, 2), round(-mn.y, 2)]}
print('STATS', json.dumps({k: v['tris'] for k, v in stats.items()}), 'TOTAL', sum(v['tris'] for k, v in stats.items() if not k.endswith('-lod1')))

# the district laid out at its real spots (docs/skyline-chapters.md, "Sentosa"): three.js (x, z) -> Blender (x, -z), for the sheets
LAYOUT = [('faber', -470, 215, 0), ('vivocity', -380, 215, 0), ('cable-tower', -390, 240, 0), ('imbiah', -330, 400, 0), ('uss-globe', -262, 335, 0),
          ('hardrock', -200, 370, 0), ('crockfords', -170, 405, 0), ('rws-canopy', -236, 382, 0), ('skywalk', -512, 380, 0), ('lifeguard', -450, 500, PI),
          ('siloso-sand', -470, 497, 0)] + [('beach-hut', x, 488, PI) for x in (-532, -517, -502, -487, -418, -405)]
LINES = [[(-470, 34, 215), (-390, 42, 240), (-330, 30, 400)], [(-330, 30, 400), (-505, 14, 445)]]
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
            if not m.use_nodes or 'day' not in m.node_tree.nodes: continue
            nt = m.node_tree; b = nt.nodes['Principled BSDF']; t = nt.nodes['day']
            if m.name in SHARED: continue
            t.image = image(tex_file(m.name, night)) if night else image(tex_file(m.name))
            lit = nt.nodes.get('lit')
            if night:
                if not lit: lit = nt.nodes.new('ShaderNodeTexImage'); lit.name = 'lit'; nt.links.new(nt.nodes['day'].inputs['Vector'] if False else lit.outputs['Color'], b.inputs['Emission Color'])
                lit.image = image(os.path.join(NIGHT, m.name + '-lit.webp')); b.inputs['Emission Strength'].default_value = 2.0
            else: b.inputs['Emission Strength'].default_value = 0.0 if m.name != 'c-light' else 2.5
        for n in ('c-light',):
            if n in MATS: MATS[n].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 6.0 if night else 2.5
    # (the globe's embedded painting keeps its day node name 'day'; its night pair lives in night/sentosa/ too)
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
    # the whole district, every model at its spot (copies), with the cables drawn as thin tubes
    for ob in SC.objects:
        if ob.type == 'MESH': ob.hide_render = True
    extra = []
    for name, x, z, yaw in LAYOUT:
        if name not in MODELS: continue
        src = MODELS[name]
        for ob in [src] + list(src.children):
            cp = ob.copy(); SC.collection.objects.link(cp); cp.hide_render = False; extra.append(cp)
            if ob is src: cp.location = (x, -z, 0); cp.rotation_euler = (0, 0, yaw); top = cp
            else: cp.parent = top
    for line in LINES:
        for (x0, y0, z0), (x1, y1, z1) in zip(line, line[1:]):
            for s in (-2, 2):
                d = Vector((x1 - x0, -(z1 - z0), 0)).normalized(); n = Vector((-d.y, d.x, 0)) * s
                t = tube([(x0 + n.x, -z0 + n.y, y0), (x1 + n.x, -z1 + n.y, y1)], 0.25, 4, 'c-dark'); t.hide_render = False; extra.append(t)
            if 'cable-cabin' in MODELS:
                for k in range(1, 4):
                    u = k / 4; cp = MODELS['cable-cabin'].copy(); SC.collection.objects.link(cp); cp.hide_render = False; extra.append(cp)
                    cp.location = (x0 + (x1 - x0) * u + n.x, -(z0 + (z1 - z0) * u) + n.y, y0 + (y1 - y0) * u - 3)
                    cp.rotation_euler = (0, 0, math.atan2(d.y, d.x))
    ground = box(500, 400, 0.2, -340, -360, -0.2, m='c-water'); ground.hide_render = False; extra.append(ground)
    for x0, x1, z0, z1 in ((-560, -120, 186, 250), (-545, -150, 300, 525)):
        g = box(x1 - x0, z1 - z0, 0.25, (x0 + x1) / 2, -(z0 + z1) / 2, -0.1, m='grass'); g.hide_render = False; extra.append(g)
    c = Vector((-340, -360, 10))
    for night in (False, True):
        daynight(night); tag = 'night' if night else 'day'
        for view, cc, d, dist in (('front', c, (0, 1, 0.45), 330), ('quarter', c, (0.8, 0.9, 0.6), 360), ('far', c, (0.4, 1, 0.3), 700),
                                  ('close-rws', Vector((-230, -370, 8)), (0.3, 1, 0.4), 95), ('close-harbour', Vector((-420, -225, 18)), (0.2, 1, 0.35), 120)):
            look(cc, d, dist); shoot(os.path.join(SHEETS, f'district-{view}-{tag}.png'))
    for e in extra: bpy.data.objects.remove(e, do_unlink=True)

if SHEETS: sheets()
# the glb: the shared tiles stay out (the scene loads them by material name), the globe's painting goes in
for m in bpy.data.materials:
    if m.name in COLOURS or m.name in EMBED or not m.use_nodes: continue
    for n in [n for n in m.node_tree.nodes if n.type == 'TEX_IMAGE']: m.node_tree.nodes.remove(n)
    m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (1, 1, 1, 1); m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 0
if 'uss-globe' in MATS:   # the embedded painting: day only
    nt = MATS['uss-globe'].node_tree; nt.nodes['day'].image = image(tex_file('uss-globe'))
    if nt.nodes.get('lit'): nt.nodes.remove(nt.nodes['lit'])
    nt.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 0
sel([o for o in MODELS.values()] + [ch for o in MODELS.values() for ch in o.children])
path = os.path.join(OUT, 'sentosa.glb' if not ONLY else 'sentosa-only.glb')
bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=False, export_animations=False,
                          export_image_format='WEBP', export_meshopt_compression_enable=True, export_yup=True)
print('EXPORTED', path, os.path.getsize(path))
