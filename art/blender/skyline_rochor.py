# Skyline Guardians, chapters round (packet A-rochor): builds Little India and Kampong Glam's models, stylised toon low-poly
# like the districts round (art/blender/skyline_city.py, whose helpers and conventions this copies, by way of
# art/blender/skyline_sentosa.py), and exports them as one meshopt glb, public/art/skyline/rochor.glb. The node names are the
# contract with lib/skyline-district-rochor.ts (docs/skyline-chapters.md, "Little India & Kampong Glam" and "Models"):
#   sultan-mosque (+ -lod1)  the Sultan Mosque, scenery only: prayer hall 30 x 24 x 12, gold onion dome to 26 at the finial,
#                            corner minarets r 1.5 to 22 at (+-15, +-12). From the Hunyuan3D-2.1 mesh (--mosque), else hand-built
#   raffles (+ -lod1)        the Raffles Hotel, 40 x 22 x 14, its verandas on local -z (south at the data's yaw pi)
#   bugis-junction           Bugis Junction, 50 x 30 x 16, its shophouse street front on local +z (north at yaw pi)
#   tekka                    Tekka Centre's L: 60 x 20 x 10 along x, its leg 24 x 20 on local -z at the west end
#   ihc                      the Indian Heritage Centre, a glass box 20 x 20 x 18 in its stepwell lattice
#   tan-teng-niah (+ -lod1)  the House of Tan Teng Niah, 16 x 12 x 9, its rainbow front and balcony on local -z
#   heritage                 the Malay Heritage Centre (Istana Kampong Gelam), 24 x 16 x 8, its porch on local -z (south at yaw pi)
#   mural-a .. mural-f       six Haji Lane mural shophouse units, 6 x 12, 12 to the ridge, like props.glb's shophouse-a (the
#                            rows' looks; the data asks for them in props.glb, see docs/skyline-chapters-notes/A-rochor.md)
# and two extras nothing places yet, prefixed so they can't clash with a Kaki prop's name:
#   rochor-arch              one Deepavali light arch for Serangoon Road, spanning 14 m along local z, 12.4 high
#   rochor-bunting           one line of Haji Lane bunting, 13 m along local z, its ends at y 0 (place it at y 9)
#   blender -b -P art/blender/skyline_rochor.py -- [--out public/art/skyline] [--sheets DIR] [--only name,name] [--mosque mosque-hf.glb]
# --mosque builds the mosque from the Space's mesh (art/skyline_rochor_tex.py --mosque): welded, cleared of floaters, fitted
# to the data's footprint and height, decimated to LOD0 and LOD1, its painting embedded as the material sultan-mosque. Without
# it the hand-built mosque is used.
# --sheets renders the review sheets into DIR: every model alone (front, back, quarter, far) with the data's solids as red
# ghosts, and the district laid out at the data's spots (with props.glb's shophouses, HDB blocks and tower), by day and night.
#
# Contract with the scene, as skyline_city.py:
# - Each model is one node at the origin, unturned, its origin the middle of its base, in metres; three.js +z is Blender -Y.
#   The landmarks with the data's yaw pi (sultan-mosque, raffles, bugis-junction, heritage) are built so they face the right
#   way once turned: the mosque's entrance, the Raffles verandas and the heritage centre's porch face south (world +z, local
#   -z), Bugis Junction's street front faces north to the station (world -z, local +z).
# - A material named for a rochor tile (mural-a .. -f, tekka, ihc-lattice, tan-teng-niah, raffles, heritage) carries no image:
#   the scene loads public/art/skyline/rochor/<name>.webp, the UVs in tile units (or the painting fitted once, 'fit'); at night
#   night/rochor/<name>.webp and its -lit.webp. roof-tile, glass-a and shophouse-b are the districts round's own tiles. c-* are
#   flat colours; a new district's c-* are its own. sultan-mosque (the generated mesh's painting) is embedded.
import bpy, bmesh, math, os, sys, json
from mathutils import Vector, Matrix
A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def arg(k, d=None): return A[A.index(k) + 1] if k in A else d
HERE = os.path.dirname(os.path.abspath(__file__)); ART = os.path.normpath(os.path.join(HERE, '..', '..', 'public', 'art', 'skyline'))
TEX = os.path.join(ART, 'rochor'); NIGHT = os.path.join(ART, 'night', 'rochor')
OUT = arg('--out', ART); SHEETS = arg('--sheets'); ONLY = set(arg('--only', '').split(',')) - {''}; MOSQUE = arg('--mosque')
PI = math.pi
bpy.ops.wm.read_factory_settings(use_empty=True); C = bpy.context; SC = C.scene

# ---------------------------------------------------------------------------------------------------------- materials
COLOURS = {
    'c-white': (0.95, 0.94, 0.9), 'c-cream': (0.96, 0.89, 0.76), 'c-dark': (0.12, 0.14, 0.17), 'c-glass': (0.32, 0.52, 0.62), 'c-gold': (0.86, 0.5, 0.06),
    'c-red': (0.75, 0.13, 0.1), 'c-roofgreen': (0.33, 0.5, 0.42), 'c-concrete': (0.74, 0.73, 0.7), 'c-steel': (0.8, 0.83, 0.87), 'c-leaf': (0.2, 0.42, 0.16),
    'c-orange': (0.98, 0.52, 0.12), 'c-light': (1.0, 0.93, 0.62), 'c-blue': (0.22, 0.42, 0.78), 'c-yellow': (0.98, 0.82, 0.25),
    'c-teal': (0.12, 0.62, 0.6), 'c-granite': (0.55, 0.53, 0.5), 'c-sign': (0.86, 0.24, 0.16), 'glass-clear': (0.7, 0.88, 0.95),
    # Little India and Kampong Glam's own flat colours
    'c-mosque': (0.97, 0.9, 0.72), 'c-sand': (0.9, 0.78, 0.52), 'c-terracotta': (0.72, 0.3, 0.2), 'c-mint': (0.42, 0.74, 0.6), 'c-magenta': (0.86, 0.18, 0.55),
    'c-violet': (0.48, 0.24, 0.7), 'c-lilac': (0.74, 0.62, 0.86), 'c-roofred': (0.66, 0.24, 0.17), 'c-roofbrown': (0.42, 0.3, 0.24),
    'c-mural-a': (0.16, 0.7, 0.66), 'c-mural-b': (0.84, 0.16, 0.45), 'c-mural-c': (0.97, 0.74, 0.16), 'c-mural-d': (0.42, 0.2, 0.62), 'c-mural-e': (0.3, 0.55, 0.9),
    'c-mural-f': (0.95, 0.42, 0.14),
}
TILES = ['mural-a', 'mural-b', 'mural-c', 'mural-d', 'mural-e', 'mural-f', 'tekka', 'ihc-lattice', 'tan-teng-niah', 'raffles', 'heritage']   # in rochor/
SHARED = ['roof-tile', 'glass-a', 'shophouse-b', 'grass']                                                                                     # the districts round's
EMBED = {'sultan-mosque'}
TILE = {'tekka': (12, 10), 'ihc-lattice': (10, 9), 'raffles': (13.4, 13.4), 'heritage': (8, 7.2), 'roof-tile': (4, 4), 'glass-a': (12, 12), 'shophouse-b': (6, 9), 'grass': (6, 6)}
MATS = {}
def tex_file(name, night=False):
    if name in SHARED: return os.path.join(ART, 'night' if night and name not in ('grass', 'roof-tile') else '', name + '.webp')
    return os.path.join(NIGHT if night else TEX, name + '.webp')
def image(path):
    if os.path.exists(path): return bpy.data.images.load(path, check_existing=True)
    im = bpy.data.images.get('missing') or bpy.data.images.new('missing', 4, 4); im.pixels = [1, 0, 1, 1] * 16; return im
def mat(name, uv='box', axis='y'):
    """a material named for its tile or colour; uv: box (tiles in metres), fit (the painting fitted once to the faces), keep"""
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = 0.6; m['uv'] = uv; m['axis'] = axis
    if name in COLOURS:
        b.inputs['Base Color'].default_value = (*COLOURS[name], 1)
        if name == 'glass-clear': b.inputs['Alpha'].default_value = 0.35; m.surface_render_method = 'BLENDED'
        if name == 'c-light': b.inputs['Emission Color'].default_value = (*COLOURS[name], 1); b.inputs['Emission Strength'].default_value = 2.5
    elif name not in EMBED:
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
    """a straight-segment tube along pts: a ring of seg vertices at each point"""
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
def lathe(profile, seg=16, x=0, y=0, m='c-gold', smooth=True):
    """a solid of revolution about the vertical: profile [(r, z)] from the bottom up; r 0 at an end closes it to a point"""
    bm = bmesh.new(); rings = []
    for r, z in profile:
        rings.append([bm.verts.new((x, y, z))] if r < 1e-6 else [bm.verts.new((x + r * math.cos(2 * PI * k / seg), y + r * math.sin(2 * PI * k / seg), z)) for k in range(seg)])
    for a, b in zip(rings, rings[1:]):
        for k in range(seg):
            k1 = (k + 1) % seg
            if len(a) == 1: bm.faces.new([a[0], b[k], b[k1]])
            elif len(b) == 1: bm.faces.new([a[k], a[k1], b[0]])
            else: bm.faces.new([a[k], a[k1], b[k1], b[k]])
    if len(rings[0]) > 1: bm.faces.new(rings[0][::-1])
    if len(rings[-1]) > 1: bm.faces.new(rings[-1])
    bm.normal_update(); o = obj_from_bm(bm, 'lathe', m); fix_normals(o)
    for p in o.data.polygons: p.use_smooth = smooth
    return o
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
    keep = {p.index: p.use_smooth for p in o.data.polygons}
    for p in o.data.polygons: p.use_smooth = smooth or (keep[p.index] and o.material_slots[p.material_index].material.name.startswith('c-gold'))
    uniq = []
    for s in o.material_slots:
        if s.material not in uniq: uniq.append(s.material)
    remap = [uniq.index(s.material) for s in o.material_slots]; idx = [remap[p.material_index] for p in o.data.polygons]
    o.data.materials.clear()
    for mm in uniq: o.data.materials.append(mm)
    for p, i in zip(o.data.polygons, idx): p.material_index = i
    uv(o); return o
def uv(o):
    """UVs from each face's material: tiles in metres (box), the painting fitted once to all its faces (fit), or set by hand (keep)"""
    me = o.data; bm = bmesh.new(); bm.from_mesh(me); lay = bm.loops.layers.uv.verify(); mats = me.materials; ext = {}
    for f in bm.faces:
        m = mats[f.material_index]
        if m.get('uv') == 'fit':
            ax = 'x' if abs(f.normal.x) > abs(f.normal.y) else 'y'; e = ext.setdefault((m.name, ax), [1e9, -1e9, 1e9, -1e9])
            for v in f.verts:
                a, b = (v.co.x, v.co.z) if ax == 'y' else (v.co.y, v.co.z)
                e[0] = min(e[0], a); e[1] = max(e[1], a); e[2] = min(e[2], b); e[3] = max(e[3], b)
    for f in bm.faces:
        m = mats[f.material_index]; mode = m.get('uv', 'box'); tw, th = TILE.get(m.name, (4, 4)); n = f.normal
        if mode == 'keep': continue
        if mode == 'fit':   # one painting across the faces of each axis, read from outside (mirrored back on a +Y or -X face)
            ax = 'x' if abs(n.x) > abs(n.y) else 'y'; e = ext[(m.name, ax)]
            for l in f.loops:
                c = l.vert.co; u = ((c.x if ax == 'y' else c.y) - e[0]) / max(1e-6, e[1] - e[0]); flip = n.y > 0 if ax == 'y' else n.x < 0
                l[lay].uv = (1 - u if flip else u, (c.z - e[2]) / max(1e-6, e[3] - e[2]))
            continue
        ax = max(range(3), key=lambda i: abs(n[i]))
        for l in f.loops:
            c = l.vert.co
            if ax == 2: l[lay].uv = (c.x / tw, c.y / th)
            elif ax == 0: l[lay].uv = ((c.y if n.x > 0 else -c.y) / tw, c.z / th)
            else: l[lay].uv = ((-c.x if n.y > 0 else c.x) / tw, c.z / th)
    bm.to_mesh(me); bm.free()

MODELS = {}   # name -> object (a top node)
def model(name, smooth=False):
    def deco(fn):
        if ONLY and name not in ONLY and name.replace('-lod1', '') not in ONLY: return fn
        parts = fn(); o = join(parts, name, smooth) if isinstance(parts, list) else parts
        o.name = name; MODELS[name] = o; return fn
    return deco
def tris(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)

def rail(x0, y0, x1, y1, z, h=1.0, m='c-white', posts=4, r=0.05):
    """a balustrade: a top rail at z + h from (x0, y0) to (x1, y1), with posts"""
    p = [tube([(x0, y0, z + h), (x1, y1, z + h)], r, 4, m)]
    for k in range(posts + 1):
        t = k / posts; p.append(tube([(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z), (x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z + h)], r, 4, m))
    return p
def hip_skirt(W, D, z, out, drop, m, inset=0.0):
    """a tiled hip skirt round a flat roof: from the wall line (W x D, inset) at z, sloping down and out by `out` to z - drop.
    The flat roof inside stays clear (the pads)"""
    a, b = W / 2 - inset, D / 2 - inset; A2, B2 = W / 2 + out, D / 2 + out
    inner = [(-a, -b, z), (a, -b, z), (a, b, z), (-a, b, z)]; outer = [(-A2, -B2, z - drop), (A2, -B2, z - drop), (A2, B2, z - drop), (-A2, B2, z - drop)]
    pts = inner + outer + [(x, y, zz - 0.25) for x, y, zz in outer]
    faces = [[i, 4 + i, 4 + (i + 1) % 4, (i + 1) % 4] for i in range(4)] + [[4 + i, 8 + i, 8 + (i + 1) % 4, 4 + (i + 1) % 4] for i in range(4)]
    o = poly(pts, faces, m); fix_normals(o)
    for p in o.data.polygons:   # the skirt's slopes face up and out
        if p.normal.z < -0.5: p.flip()
    return o
def arch_win(w, h, x, y, z, face, m='c-dark', depth=0.12, pointed=False, seg=4):
    """an arched window or door set on a wall: a dark panel w x h whose top is a round (or pointed) arch, on the face with
    normal +Y (face 1) or -Y (face -1), or +X/-X ('x', 1 / -1) through (x, y)"""
    r = w / 2; prof = [(-r, 0), (r, 0), (r, h - r)]
    for k in range(1, seg):
        t = k / seg * PI / 2
        prof.append((r * math.cos(t), h - r + r * math.sin(t) * (1.35 if pointed else 1)) if not pointed else (r - r * math.sin(t) ** 0.8 * 1.0 if False else r * math.cos(t), h - r + r * math.sin(t) * 1.35))
    prof.append((0, h + (0.35 * r if pointed else 0)))
    for k in range(seg - 1, 0, -1):
        t = k / seg * PI / 2; prof.append((-r * math.cos(t), h - r + r * math.sin(t) * (1.35 if pointed else 1)))
    prof.append((-r, h - r))
    if isinstance(face, tuple):   # on an X face
        o = prism([(a, b) for a, b in prof], depth, 'x', x, y, z, m=m)
    else:
        o = prism([(a, b) for a, b in prof], depth, 'y', x, y, z, m=m)
    return o

# ---------------------------------------------------------------------------------------------------------- Haji Lane murals
def mural_unit(look, lod=False):
    """one Haji Lane shophouse unit, as props.glb's shophouse (skyline_city.py): 6 wide (x) by 12 deep, 9 to the eaves and 12 to
    the ridge, the mural painting fitted to the whole front (local +z, Blender -Y), its sides in the mural's ground colour.
    An awning over the five-foot way, 1.7 m out at y 4.75..5.15 (the data's Haji Lane cat sits on one, 1.5 m out at y 5)"""
    W, D, p, wall = 6, 12, [], 'c-' + look
    p.append(box(W, D, 9, m=wall))
    p.append(poly([(-W / 2, -D / 2 - 0.02, 0), (W / 2, -D / 2 - 0.02, 0), (W / 2, -D / 2 - 0.02, 9), (-W / 2, -D / 2 - 0.02, 9)], [[0, 1, 2, 3]], mat(look, uv='fit', axis='y')))
    for s in (-1, 1):   # the mural carries round onto the side walls, so a row's end shows it (inside a row they are back to back)
        q = [(s * (W / 2 + 0.02), -D / 2, 0), (s * (W / 2 + 0.02), D / 2, 0), (s * (W / 2 + 0.02), D / 2, 8.8), (s * (W / 2 + 0.02), -D / 2, 8.8)]
        p.append(poly(q if s > 0 else q[::-1], [[0, 1, 2, 3]], look))
    p.append(prism([(-D / 2 - 0.7, 8.8), (D / 2 + 0.3, 8.8), (D / 2 + 0.3, 9.1), (0, 12), (-D / 2 - 0.7, 9.1)], W + 0.05, 'x', m='roof-tile', caps=wall))
    for s in (-1, 1): p.append(prism([(-D / 2, 8.8), (D / 2, 8.8), (D / 2, 9.6), (0, 12.35), (-D / 2, 9.75)], 0.3, 'x', x=s * (W / 2 - 0.15), m='c-white'))
    p += [box(W + 0.1, 0.6, 0.5, 0, -D / 2 - 0.25, 8.5, m='c-white'), box(W + 0.1, D + 0.1, 0.45, 0, 0, 8.4, m='c-white')]
    for s in (-1, 1): p.append(box(0.35, 0.35, 9, s * (W / 2 - 0.15), -D / 2 - 0.12, 0, m='c-white'))
    # the awning: a canvas slope from the wall at 5.15 to 1.7 m out at 4.75, with a short valance; striped by two colours
    cols = {'mural-a': 'c-orange', 'mural-b': 'c-yellow', 'mural-c': 'c-magenta', 'mural-d': 'c-gold', 'mural-e': 'c-red', 'mural-f': 'c-teal'}
    aw = poly([(-2.7, -D / 2, 5.15), (2.7, -D / 2, 5.15), (2.7, -D / 2 - 1.7, 4.75), (-2.7, -D / 2 - 1.7, 4.75),
               (-2.7, -D / 2, 4.95), (2.7, -D / 2, 4.95), (2.7, -D / 2 - 1.7, 4.55), (-2.7, -D / 2 - 1.7, 4.55)],
              [[0, 3, 2, 1], [4, 5, 6, 7], [3, 7, 6, 2], [0, 1, 5, 4], [0, 4, 7, 3], [1, 2, 6, 5]], cols[look]); fix_normals(aw); p.append(aw)
    p.append(box(5.4, 0.06, 0.4, 0, -D / 2 - 1.72, 4.2, m='c-white'))
    if not lod:
        for x in (-1.4, 1.4):  # the back's shuttered windows
            for z in (1.6, 5.6): p.append(box(1.0, 0.12, 1.6, x, D / 2 + 0.04, z, m='c-roofgreen'))
    return p
for _look in ('mural-a', 'mural-b', 'mural-c', 'mural-d', 'mural-e', 'mural-f'): model(_look)(lambda look=_look: mural_unit(look))

# ---------------------------------------------------------------------------------------------------------- Little India
@model('tekka')
def tekka():
    # Tekka Centre: a two-storey market and hawker centre in terracotta and mint green, an L of 60 x 20 (local x -30..30, z -10..10)
    # and a leg 24 x 20 on local -z at the west end (x -30..-6, z -30..-10), 10 high. The roof is flat at 10 (the pad at the middle,
    # the token at x +15 above it, both kept clear). A mint eave runs round at y 8.6..9.0, 1.6 m out: the east end's is the data's
    # cat perch (x +31.5, y 9). The front (local +z, Serangoon Road) has an open ground floor under a canopy.
    p = [box(60, 20, 10, m='tekka', top='c-concrete'), box(24, 20, 10, -18, 20, m='tekka', top='c-concrete')]
    p.append(box(56, 0.3, 3.0, 0, -10.05, 0, m='c-dark'))                                          # the open market floor behind the columns
    p += [box(0.6, 0.6, 3.2, x, -10.2, 0, m='c-terracotta') for x in range(-27, 28, 6)]
    p.append(box(58, 3.2, 0.35, 0, -11.6, 3.2, m='c-mint'))                                        # the front canopy
    for (w, d, x, y) in ((60, 20, 0, 0), (24, 20, -18, 20)):                                       # the eaves, 1.6 m out at 8.6..9.0
        p.append(box(w + 3.2, d + 3.2, 0.4, x, y, 8.6, m='c-mint'))
    p += [box(60.2, 0.3, 0.6, 0, s * 10.0, 10, m='c-terracotta') for s in (-1, 1)]                # low parapets
    p += [box(0.3, 40, 0.6, 30.0 if False else -30.0, 10, 10, m='c-terracotta'), box(0.3, 20, 0.6, 30.0, 0, 10, m='c-terracotta')]
    p.append(box(8, 6, 2.2, -18, 22, 10, m='c-concrete', top='c-mint'))                            # the lift and fan house on the leg
    p.append(box(1.2, 4, 1.4, -24, -3, 10, m='c-steel'))                                           # rooftop units, off the pad and token
    return p

@model('ihc')
def ihc():
    # the Indian Heritage Centre: a glass box 20 x 20 x 18 in its golden stepwell lattice, on a granite podium with a recessed
    # entrance on the front (local +z, towards Serangoon Road); a flat roof at 18 (the pad at the middle)
    p = [box(20, 20, 3, m='c-granite', top='c-concrete'), box(19.6, 19.6, 15, 0, 0, 3, m='ihc-lattice', top='c-concrete')]
    p.append(box(8, 0.3, 2.6, 0, -10.1, 0, m='c-glass'))
    p.append(box(10, 2.4, 0.3, 0, -11.2, 2.8, m='c-gold'))                                          # the entrance canopy
    for sx in (-1, 1):
        for sy in (-1, 1): p.append(box(0.5, 0.5, 15.4, sx * 9.8, sy * 9.8, 3, m='c-gold'))      # the corner frames
    p.append(box(20.4, 20.4, 0.4, 0, 0, 17.6, m='c-gold', top='c-concrete'))
    return p

def tan_teng_niah_parts(lod=False):
    """the House of Tan Teng Niah: a two-storey villa 16 x 12 x 9. Its rainbow front (the painting, fitted) and a balcony run along
    local -z (Blender +Y): the balcony's deck at y 5.7..6.0, 1.9 m out (the data's cat sits on it, 1.5 m out at y 6), under a
    tiled eave. The roof is flat at 9 (the pad, r 4.5 at the middle) inside a grey-green tiled hip skirt"""
    W, D = 16, 12; p = [box(W, D, 9, m='c-lilac', top='c-concrete'), box(W + 0.4, D + 0.4, 0.4, m='c-granite')]
    p.append(poly([(W / 2, D / 2 + 0.02, 0), (-W / 2, D / 2 + 0.02, 0), (-W / 2, D / 2 + 0.02, 9), (W / 2, D / 2 + 0.02, 9)], [[0, 1, 2, 3]], mat('tan-teng-niah', uv='fit', axis='y')))
    p.append(box(W + 0.4, 2.1, 0.3, 0, D / 2 + 1.0, 5.7, m='c-red'))                              # the balcony deck
    p.append(box(W + 1.0, 2.6, 0.25, 0, D / 2 + 1.2, 8.7, m='c-roofgreen'))                      # its eave
    for x in (-W / 2, -W / 4, W / 4, W / 2): p.append(box(0.3, 0.3, 8.7, x, D / 2 + 1.9, 0, m='c-gold'))   # the posts, the door kept clear
    if not lod:
        p += rail(-W / 2, D / 2 + 1.95, W / 2, D / 2 + 1.95, 6.0, 0.9, 'c-teal', 8)
        cols = ['c-red', 'c-yellow', 'c-blue', 'c-orange', 'c-teal', 'c-violet', 'c-magenta']
        for k, x in enumerate((-6, -3, 0, 3, 6)):                                                # the sides' and back's coloured shutters
            p.append(box(1.4, 0.12, 2.0, x, -D / 2 - 0.05, 1.2, m=cols[k % 7])); p.append(box(1.4, 0.12, 2.0, x, -D / 2 - 0.05, 5.6, m=cols[(k + 3) % 7]))
        for s in (-1, 1):
            for k, y in enumerate((-3, 0, 3)): p.append(box(0.12, 1.4, 2.0, s * (W / 2 + 0.05), y, 5.6, m=cols[(k + 2 + (s > 0)) % 7])); p.append(box(0.12, 1.4, 2.0, s * (W / 2 + 0.05), y, 1.2, m=cols[(k + 5) % 7]))
    p.append(hip_skirt(W, D, 9.6, 1.0, 1.1, 'c-roofgreen', inset=1.2))
    if not lod:
        for sx in (-1, 1):   # the upturned ridge ends at the corners
            for sy in (-1, 1): p.append(place(cyl(0.25, 0.05, 1.0, 5, m='c-roofgreen'), (sx * (W / 2 + 0.8), sy * (D / 2 + 0.8), 8.4), (sy * 0.6, -sx * 0.6, 0)))
    return p
@model('tan-teng-niah')
def tan_teng_niah(): return tan_teng_niah_parts()
@model('tan-teng-niah-lod1')
def tan_teng_niah_lod(): return tan_teng_niah_parts(lod=True)

# ---------------------------------------------------------------------------------------------------------- Kampong Glam
@model('heritage')
def heritage():
    # the Malay Heritage Centre (Istana Kampong Gelam): a two-storey palace 24 x 16 x 8 in golden yellow, on a white plinth, a
    # flat roof at 8 (the pad, r 5 at the middle) in a brown hip skirt, and a white porch with a stair on local -z (Blender +Y):
    # at the data's yaw pi that faces south, over Kampong Glam Park
    W, D = 24, 16; p = [box(W + 0.6, D + 0.6, 0.8, m='c-white', top='c-concrete'), box(W, D, 7.2, 0, 0, 0.8, m='heritage', top='c-concrete')]
    p.append(box(W + 0.3, D + 0.3, 0.35, 0, 0, 4.4, m='c-white')); p.append(box(W + 0.5, D + 0.5, 0.4, 0, 0, 7.6, m='c-white'))
    p.append(hip_skirt(W, D, 8.6, 0.9, 1.2, 'c-roofbrown', inset=1.0))
    p.append(box(7, 2.4, 0.3, 0, D / 2 + 1.2, 4.6, m='c-white', top='c-roofbrown'))              # the porch roof
    p += [box(0.4, 0.4, 4.6, x, D / 2 + 2.2, 0.8, m='c-white') for x in (-3.2, 3.2)]
    for k in range(4): p.append(box(5, 0.5, 0.2 * (k + 1), 0, D / 2 + 2.6 + 0.5 * (3 - k), 0, m='c-white'))   # the stair
    p.append(prism([(-3.6, 0), (3.6, 0), (0, 1.6)], 0.3, 'y', 0, D / 2 + 2.3, 4.9, m='c-white'))  # its gable
    return p

def raffles_parts(lod=False):
    """the Raffles Hotel: three storeys of white verandas, 40 x 22, the walls (the painting, repeating) to 13.4 and a flat roof at
    14 (the pad, r 5.5 at the middle) inside a red hip skirt. Its front is local -z (Blender +Y): at the data's yaw pi that faces
    south, where the veranda token is (local (0, 8, -13), 2 m out), so nothing sticks out there above the ground-floor porch"""
    W, D = 40, 22; p = [box(W, D, 13.4, m='raffles', top='c-concrete'), box(W + 0.4, D + 0.4, 0.6, m='c-white')]
    p.append(box(W + 0.5, D + 0.5, 0.6, 0, 0, 13.4, m='c-white', top='c-concrete'))
    p.append(hip_skirt(W, D, 14.6, 0.9, 1.0, 'c-roofred', inset=1.5))
    for s in (-1, 1): p.append(box(5, 5, 2.4, s * 15, 0, 14, m='c-white', top='c-roofred'))       # the end pavilions on the roof, clear of the pad
    p.append(box(8, 1.0, 4.0, 0, D / 2 + 0.5, 0, m='c-white', top='c-roofred'))                   # the porch (1 m out, to 4 m)
    p.append(prism([(-4.5, 0), (4.5, 0), (0, 2.0)], 0.4, 'y', 0, D / 2 + 0.2, 13.4, m='c-white'))  # the pediment, flush on the front
    if not lod:
        for x in (-2.5, 2.5): p.append(box(0.5, 0.5, 4.0, x, D / 2 + 0.75, 0, m='c-white'))
        p.append(box(9, 0.2, 0.5, 0, D / 2 + 1.05, 3.5, m='c-white'))
        for s in (-1, 1):
            for x in (-14, -7, 7, 14): p.append(box(1.6, 0.12, 2.4, x, s * (D / 2 + 0.03), 0.6, m='c-roofgreen'))   # the ground floor's shutters
    return p
@model('raffles')
def raffles(): return raffles_parts()
@model('raffles-lod1')
def raffles_lod(): return raffles_parts(lod=True)

@model('bugis-junction')
def bugis_junction():
    # Bugis Junction: 50 x 30 x 16. A podium of restored shophouse fronts (the districts round's shophouse-b, repeating) to 9,
    # the glass mall above it set back 1 m, a flat roof at 16 (the pad, r 5.5 at the middle) and a glass barrel skylight along the
    # back (local -z), off the pad. Its street front, with the glass-roofed entrance, faces local +z (north at the data's yaw pi)
    W, D = 50, 30; p = [box(W, D, 9, m='shophouse-b', top='c-concrete'), box(W - 2, D - 2, 7, 0, 0, 9, m='glass-a', top='c-concrete')]
    p.append(box(W + 0.4, D + 0.4, 0.5, 0, 0, 8.8, m='c-white')); p.append(box(W - 1.6, D - 1.6, 0.5, 0, 0, 15.6, m='c-white', top='c-concrete'))
    sk = prism([(-2.6, 0), (2.6, 0), (2.2, 1.2), (1.2, 2.0), (0, 2.2), (-1.2, 2.0), (-2.2, 1.2)], 36, 'x', 0, 10, 16, m='glass-clear'); p.append(sk)
    ent = prism([(-4, 0), (4, 0), (3.4, 1.6), (0, 2.6), (-3.4, 1.6)], 3.0, 'y', 0, -D / 2 - 1.5, 6.5, m='glass-clear'); p.append(ent)   # the entrance's glass vault
    p += [box(0.4, 0.4, 6.5, x, -D / 2 - 2.8, 0, m='c-white') for x in (-3.8, 3.8)]
    return p

# ---------------------------------------------------------------------------------------------------------- the Sultan Mosque
def onion(r, z0, h, seg, x=0, y=0, tip=0.0, m='c-gold'):
    """an onion dome of radius r at the bulge: from r*0.82 at z0, swelling to r, closing to a point at z0 + h"""
    prof = [(r * 0.82, z0), (r * 0.97, z0 + h * 0.12), (r, z0 + h * 0.28), (r * 0.9, z0 + h * 0.48), (r * 0.62, z0 + h * 0.68), (r * 0.3, z0 + h * 0.86), (r * 0.1, z0 + h * 0.96), (0, z0 + h)]
    return lathe(prof, seg, x, y, m)

def minaret(x, y, lod=False):
    """a corner minaret: an octagonal cream shaft r 1.4 to 16, a gallery and its ring, a slimmer stage to 18, a small gold onion to 21.4
    and its finial to 22 (the data's cylinder, r 1.5, to 22)"""
    s = 6 if lod else 8
    p = [cyl(1.4, 1.3, 16, s, x, y, 0, m='c-mosque'), cyl(1.75, 1.75, 0.35, s, x, y, 15.6, m='c-white'), cyl(1.05, 1.0, 2.0, s, x, y, 15.95, m='c-mosque')]
    p.append(cyl(1.78, 1.78, 0.1, s, x, y, 15.95, m='c-light', caps=False))   # the gallery's light ring
    p.append(cyl(1.3, 1.3, 0.3, s, x, y, 17.9, m='c-dark')); p.append(onion(1.2, 18.2, 3.2, s, x, y))
    p.append(cyl(0.06, 0.06, 0.6, 4, x, y, 21.4, m='c-gold'))
    if not lod:
        for z in (5.0, 10.0): p.append(cyl(1.5, 1.5, 0.25, s, x, y, z, m='c-white'))
        for a in range(4):   # the gallery's little arched openings
            ang = a * PI / 2 + PI / 4; p.append(box(0.5, 0.5, 1.1, x + math.cos(ang) * 0.92, y + math.sin(ang) * 0.92, 16.3, m='c-dark'))
    return p

def mosque_parts(lod=False):
    """the hand-built Sultan Mosque: the prayer hall 30 x 24 x 12 (Blender x +-15, y +-12) in cream and sand, two rows of tall
    arched windows, a crenellated parapet with small finials, corner minarets at (+-15, +-12), and over the middle the big gold onion
    dome on its many-sided drum with the black glass-bottle band, its finial to 26. The stepped entrance is on local -z
    (Blender +Y): at the data's yaw pi it faces south, down Bussorah Street's palms"""
    W, D = 30, 24; seg = 16 if lod else 32
    p = [box(W, D, 12, m='c-mosque', top='c-concrete'), box(W + 0.6, D + 0.6, 0.8, m='c-sand')]
    p += [box(W + 0.4, D + 0.4, 0.4, 0, 0, z, m='c-sand') for z in ((4.8, 11.6) if not lod else (11.6,))]
    if not lod:
        for s in (-1, 1):   # tall arched windows, two rows on each face
            for x in (-10.5, -7, -3.5, 3.5, 7, 10.5): p.append(arch_win(1.6, 3.4, x, s * (D / 2 + 0.02), 1.0, s, pointed=True)); p.append(arch_win(1.4, 3.6, x, s * (D / 2 + 0.02), 6.2, s, pointed=True))
            for y in (-8, -4, 0, 4, 8): p.append(arch_win(1.6, 3.4, s * (W / 2 + 0.02), y, 1.0, (s,), pointed=True)); p.append(arch_win(1.4, 3.6, s * (W / 2 + 0.02), y, 6.2, (s,), pointed=True))
        n = 0
        for (x0, y0, x1, y1) in ((-W / 2, -D / 2, W / 2, -D / 2), (W / 2, -D / 2, W / 2, D / 2), (W / 2, D / 2, -W / 2, D / 2), (-W / 2, D / 2, -W / 2, -D / 2)):
            L = math.hypot(x1 - x0, y1 - y0); k = int(L / 1.6)
            for i in range(1, k):   # the crenellations, with a little finial on every third
                t = i / k; x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
                if abs(abs(x) - W / 2) < 2.2 and abs(abs(y) - D / 2) < 2.2: continue
                p.append(box(0.7, 0.7, 0.9, x, y, 12, m='c-sand')); n += 1
                if n % 3 == 0: p.append(cyl(0.18, 0.02, 0.8, 4, x, y, 12.9, m='c-gold'))
        for s in (-1, 1):   # sand pilasters between the window bays
            for x in (-12.4, -8.75, -5.25, 0, 5.25, 8.75, 12.4): p.append(box(0.5, 0.25, 11.6, x, s * (D / 2 + 0.1), 0.8, m='c-sand'))
            for y in (-10, -6, -2, 2, 6, 10): p.append(box(0.25, 0.5, 11.6, s * (W / 2 + 0.1), y, 0.8, m='c-sand'))
    else:
        p.append(box(W + 0.2, D + 0.2, 0.9, 0, 0, 12, m='c-sand'))
        for z in (1.4, 6.6):   # the windows, as dark bands from afar
            for s in (-1, 1): p.append(box(23, 0.1, 3.0, 0, s * (D / 2 + 0.03), z, m='c-dark')); p.append(box(0.1, 18, 3.0, s * (W / 2 + 0.03), 0, z, m='c-dark'))
    # the entrance on +Y: a stepped porch 10 wide with three pointed arches under a crenellated front and two small domed turrets
    p.append(box(10, 3, 7.5, 0, D / 2 + 1.5, 0, m='c-mosque', top='c-concrete'))
    for k in range(3): p.append(box(10.6 - k * 0.6, 0.7, 0.25 * (k + 1), 0, D / 2 + 3.0 + 0.7 * (2 - k), 0, m='c-sand'))   # the steps
    if not lod:
        for x in (-3, 0, 3): p.append(arch_win(2.0, 4.6, x, D / 2 + 3.02, 0.8, 1, pointed=True))
        for x in (-4.5, -1.5, 1.5, 4.5): p.append(box(0.6, 0.6, 0.7, x, D / 2 + 2.7, 7.5, m='c-sand'))
    for x in (-5.2, 5.2): p.append(cyl(0.7, 0.7, 8.6, 6 if lod else 8, x, D / 2 + 2.6, 0, m='c-mosque')); p.append(onion(0.75, 8.6, 1.8, 6 if lod else 8, x, D / 2 + 2.6))
    # the drum and the dome: a many-sided cream drum r 5.4 from 12 to 15.4 with arched windows, the black bottle band to 16.2, and
    # the gold onion (r 7 at its bulge, about y 18.2) to 24.8, its finial and crescent to 26
    p.append(cyl(5.6, 5.6, 0.5, seg, 0, 0, 12, m='c-sand')); p.append(cyl(5.4, 5.4, 3.4, seg, 0, 0, 12.5, m='c-mosque'))
    if not lod:
        for k in range(12):
            a = k / 12 * 2 * PI; p.append(place(box(0.8, 0.2, 1.9, 0, 0, 0, m='c-dark'), (math.cos(a) * 5.42, math.sin(a) * 5.42, 13.1), (0, 0, a + PI / 2)))
    p.append(cyl(5.9, 5.9, 0.8, seg, 0, 0, 15.9, m='c-dark')); p.append(cyl(6.0, 6.0, 0.14, seg, 0, 0, 16.62, m='c-light', caps=False))
    for (x0, y0, x1, y1) in ((-W / 2, -D / 2, W / 2, -D / 2), (W / 2, -D / 2, W / 2, D / 2), (W / 2, D / 2, -W / 2, D / 2), (-W / 2, D / 2, -W / 2, -D / 2)):
        p.append(tube([(x0, y0, 11.75), (x1, y1, 11.75)], 0.1, 4, 'c-light'))   # the parapet's light line
    p.append(onion(7.0, 16.7, 8.1, seg + 8 if not lod else seg))
    p.append(cyl(0.12, 0.12, 1.2, 6, 0, 0, 24.6, m='c-gold')); p.append(place(lathe([(0, 0), (0.3, 0.12), (0.3, 0.48), (0, 0.6)], 6, m='c-gold'), (0, 0, 25.2)))
    p.append(place(tube([(0.0, 0, 25.85), (0.18, 0, 25.75), (0.28, 0, 25.6)], 0.05, 4, 'c-gold'), (0, 0, 0)))
    for sx in (-1, 1):
        for sy in (-1, 1): p += minaret(sx * W / 2, sy * D / 2, lod)
    return p

def generated_mosque(path, name, target):
    """the Space's mesh, fitted: imported (glTF +Y up becomes Blender +Z), joined, welded, cleared of floating bits, turned so the
    entrance is on Blender +Y (MOSQUE_TURN), its foot put at 0, scaled to the hall and minarets' footprint (x +-16.5, y +-13.5)
    and the finial's height, 26, then decimated to target triangles. Its painting is kept on its own UVs, embedded"""
    before = set(SC.objects); bpy.ops.import_scene.gltf(filepath=path); new = [o for o in SC.objects if o not in before and o.type == 'MESH']
    for o in SC.objects:
        if o not in before and o.type != 'MESH': bpy.data.objects.remove(o, do_unlink=True)
    for o in new: o.parent = None
    o = new[0]
    if len(new) > 1: sel(new); bpy.ops.object.join(); o = C.view_layer.objects.active
    apply(o); o.name = name
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    # drop loose parts under 2% of the biggest
    left = set(bm.verts); parts = []
    while left:
        v0 = left.pop(); stack = [v0]; part = {v0}
        while stack:
            v = stack.pop()
            for e in v.link_edges:
                w = e.other_vert(v)
                if w not in part: part.add(w); stack.append(w)
        left -= part; parts.append(part)
    big = max(len(q) for q in parts); drop = [v for q in parts if len(q) < big * 0.02 for v in q]
    if drop: bmesh.ops.delete(bm, geom=drop, context='VERTS')
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(MOSQUE_TURN, 3, 'Z'))
    xs = [v.co.x for v in bm.verts]; ys = [v.co.y for v in bm.verts]; zs = [v.co.z for v in bm.verts]
    sx = 33 / (max(xs) - min(xs)); sy = 27 / (max(ys) - min(ys)); sz = 26 / (max(zs) - min(zs)); cx = (max(xs) + min(xs)) / 2; cy = (max(ys) + min(ys)) / 2; z0 = min(zs)
    for v in bm.verts: v.co = Vector(((v.co.x - cx) * sx, (v.co.y - cy) * sy, (v.co.z - z0) * sz))
    bm.to_mesh(o.data); bm.free()
    print('GENERATED', name, 'parts', len(parts), 'dropped', len(drop), 'scale', round(sx, 2), round(sy, 2), round(sz, 2), 'tris', tris(o), flush=True)
    sel([o]); md = o.modifiers.new('d', 'DECIMATE'); md.ratio = min(1.0, target / max(1, tris(o))); md.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier='d')
    # its painting becomes the embedded material sultan-mosque (one material, its image at 1024)
    src = o.data.materials[0] if o.data.materials else None; m = mat('sultan-mosque', uv='keep'); nt = m.node_tree; b = nt.nodes['Principled BSDF']
    img = None
    if src and src.use_nodes:
        for n in src.node_tree.nodes:
            if n.type == 'TEX_IMAGE' and n.image: img = n.image; break
    if img:
        im2 = img.copy(); im2.name = 'sultan-mosque'
        if im2.size[0] > 1024: im2.scale(1024, 1024)
        t = nt.nodes.new('ShaderNodeTexImage'); t.name = 'day'; t.image = im2; nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.7
    o.data.materials.clear(); o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth = True
    return o

MOSQUE_TURN = float(arg('--mosque-turn', '0'))   # radians about the vertical that bring the generated mesh's entrance onto Blender +Y
if MOSQUE:
    @model('sultan-mosque')
    def sultan_mosque(): return generated_mosque(MOSQUE, 'sultan-mosque', 14000)
    @model('sultan-mosque-lod1')
    def sultan_mosque_lod(): return generated_mosque(MOSQUE, 'sultan-mosque-lod1', 4800)
else:
    @model('sultan-mosque')
    def sultan_mosque(): return mosque_parts()
    @model('sultan-mosque-lod1')
    def sultan_mosque_lod(): return mosque_parts(lod=True)

# ---------------------------------------------------------------------------------------------------------- extras
@model('rochor-arch')
def rochor_arch():
    # one Deepavali light arch over Serangoon Road: two posts 14 m apart along local z (Blender y +-7) rising to a lotus-pointed
    # arch at 12.4, framed in magenta and gold, strung with c-light bulbs that glow at night, a peacock-blue lotus at the crown
    p = []
    def curve(off, rr):
        pts = []
        for k in range(13):
            t = k / 12; y = -7 + 14 * t; z = 7.0 + 4.8 * math.sin(t * PI) ** 0.7 + (0.6 * (1 - abs(2 * t - 1)) ** 6)
            pts.append((0, y * rr, z + off))
        return [(0, -7 * rr, off)] + pts + [(0, 7 * rr, off)]
    p.append(tube(curve(0, 1.0), 0.24, 5, 'c-magenta')); p.append(tube(curve(-1.0, 0.86), 0.16, 4, 'c-gold'))
    p.append(tube(curve(0.5, 1.0)[1:-1], 0.13, 4, 'c-light')); p.append(tube(curve(-0.5, 0.93)[1:-1], 0.11, 4, 'c-light'))
    for k in range(1, 12):   # the hanging diya lamps along the inner arch, and the struts between the arches
        t = k / 12; y = -7 + 14 * t; z = 7.0 + 4.8 * math.sin(t * PI) ** 0.7 + (0.6 * (1 - abs(2 * t - 1)) ** 6)
        p.append(tube([(0, y * 0.86, z - 1.0), (0, y, z)], 0.06, 3, 'c-gold'))
        if k % 2: p.append(tube([(0, y * 0.86, z - 1.15), (0, y * 0.86, z - 1.9)], 0.03, 3, 'c-gold')); p.append(cyl(0.28, 0.12, 0.35, 4, 0, y * 0.86, z - 2.25, m='c-light'))
    for s in (-1, 1): p.append(cyl(0.45, 0.35, 0.6, 6, 0, s * 7, 0, m='c-gold'))
    for k in range(5):   # the lotus at the crown
        a = (k - 2) * 0.45; p.append(place(cyl(0.5, 0.02, 1.6, 4, m='c-blue' if k % 2 else 'c-magenta'), (0, math.sin(a) * 0.6, 12.6), (a, 0, 0)))
    return p

@model('rochor-bunting')
def rochor_bunting():
    # one line of Haji Lane bunting: a cord 13 m along local z (Blender y +-6.5), its ends at y 0 and sagging 0.8 m in the middle,
    # with 16 little triangular flags in turn orange, lime, magenta, yellow, teal and violet (chapter 8.1's lines, at 9 m)
    pts = [(0, -6.5 + 13 * k / 16, -0.8 * (1 - (2 * k / 16 - 1) ** 2)) for k in range(17)]
    p = [tube(pts, 0.03, 3, 'c-white')]
    cols = ['c-orange', 'c-mint', 'c-magenta', 'c-yellow', 'c-teal', 'c-violet']
    for k in range(16):
        (x0, y0, z0), (x1, y1, z1) = pts[k], pts[k + 1]; ym = (y0 + y1) / 2
        p.append(poly([(0, y0 + 0.08, z0), (0, y1 - 0.08, z1), (0, ym, (z0 + z1) / 2 - 0.55)], [[0, 1, 2]], cols[k % 6]))
        p.append(poly([(0, y0 + 0.08, z0), (0, ym, (z0 + z1) / 2 - 0.55), (0, y1 - 0.08, z1)], [[0, 1, 2]], cols[k % 6]))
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

# the data's solids, in each model's own frame (three.js x, z; y up), for the sheets' red ghosts: (x0, x1, z0, z1, y0, y1) boxes and
# (x, z, r, y0, y1) cylinders
GHOST = {
    'sultan-mosque': [(-15, 15, -12, 12, 0, 12), ('c', 0, 0, 7, 8, 26)] + [('c', x, z, 1.5, 0, 22) for x in (-15, 15) for z in (-12, 12)],
    'tekka': [(-30, 30, -10, 10, 0, 10), (-30, -6, -30, -10, 0, 10)], 'ihc': [(-10, 10, -10, 10, 0, 18)], 'tan-teng-niah': [(-8, 8, -6, 6, 0, 9)],
    'heritage': [(-12, 12, -8, 8, 0, 8)], 'raffles': [(-20, 20, -11, 11, 0, 14)], 'bugis-junction': [(-25, 25, -15, 15, 0, 16)],
}
# the calls and tokens on the models, in each model's own frame (three.js x, y, z), drawn as small gold balls on the sheets
MARKS = {'tekka': [(31.5, 9, 0), (15, 12.5, 0)], 'tan-teng-niah': [(0, 6, -7.5), (0, 11.5, 0)], 'raffles': [(0, 8, -13)], 'sultan-mosque': [(0, 29, 0)],
         'mural-a': [(0, 5, 7.5)]}
# the district laid out at the data's spots (lib/skyline-district-rochor.ts): name, x, z, yaw (three.js)
HL, AS = (-84, -358, 13), (-84, -400, 13)
LAYOUT = [('sultan-mosque', -10, -420, PI), ('tekka', -190, -475, 0), ('ihc', -210, -420, 0), ('tan-teng-niah', -150, -520, 0), ('heritage', 30, -475, PI),
          ('props:hdb', -300, -500, 0), ('props:hdb', 40, -540, 0), ('raffles', -42, -205, PI), ('bugis-junction', 10, -230, PI), ('props:tower-c', -40, -250, 0)]
ROWS = [(HL[0], HL[1] - HL[2] / 2, 10, 0, ['mural-a', 'mural-b', 'mural-c', 'mural-d', 'mural-e', 'mural-f']),
        (HL[0], HL[1] + HL[2] / 2, 10, PI, ['mural-f', 'mural-e', 'mural-d', 'mural-c', 'mural-b', 'mural-a']),
        (AS[0], AS[1] - AS[2] / 2, 8, 0, ['props:shophouse-a', 'props:shophouse-b', 'props:shophouse-c', 'props:shophouse-d']),
        (AS[0], AS[1] + AS[2] / 2, 8, PI, ['props:shophouse-a', 'props:shophouse-b', 'props:shophouse-c', 'props:shophouse-d']),
        (-176, -438, 6, PI, ['props:shophouse-b', 'mural-c', 'props:shophouse-d']), (-296, -453, 10, PI, ['props:shophouse-a', 'mural-d', 'props:shophouse-c']),
        (-158, -454, 5, 0, ['mural-c', 'props:shophouse-a', 'props:shophouse-c']), (-290, -474, 10, 0, ['props:shophouse-d', 'mural-d', 'props:shophouse-b'])]
for x0, z0, n, yaw, looks in ROWS:
    for i in range(n): LAYOUT.append((looks[i % len(looks)], x0 + (i + 0.5) * 6, z0 - 6 if yaw == 0 else z0 + 6, yaw))
LAYOUT += [('rochor-arch', x, -440 + (-35) * (x + 110) / -230, -math.atan2(35, 230)) for x in (-150, -175, -200, -225, -250, -275)]   # across the road
LAYOUT += [('rochor-bunting', x, -358, 0) for x in (-70, -55, -40)]
ROADS = [((-90, -190), (-90, -470), 8), ((-90, -400), (-30, -400), 8), ((-90, -358), (-20, -358), 6), ((-110, -440), (-340, -475), 10)]
PALMS = [(-16, z) for z in range(-380, -349, 6)] + [(-4, z) for z in range(-380, -349, 6)]

def props_nodes():
    """props.glb's nodes for the sheets: imported once, their stripped tiles put back from the top-level webps"""
    before = set(SC.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(ART, 'props.glb')); out = {}
    for o in SC.objects:
        if o in before: continue
        o.hide_render = True
        if o.parent is None: out[o.name] = o
    for o in SC.objects:
        if o in before or o.type != 'MESH': continue
        for s in o.material_slots:
            m = s.material; base = m.name.split('.')[0]; f = os.path.join(ART, base + '.webp')
            if m.get('done') or not os.path.exists(f): continue
            m['done'] = 1; m['tile'] = base; nt = m.node_tree; b = nt.nodes.get('Principled BSDF')
            if not b: continue
            t = nt.nodes.new('ShaderNodeTexImage'); t.name = 'day'; t.image = image(f); nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
    return out

def sheets():
    os.makedirs(SHEETS, exist_ok=True); json.dump(stats, open(os.path.join(SHEETS, 'stats.json'), 'w'), indent=1)
    SC.render.engine = 'BLENDER_EEVEE'; SC.view_settings.view_transform = 'Standard'; SC.render.resolution_x = 640; SC.render.resolution_y = 480; SC.eevee.taa_render_samples = 16
    wd = bpy.data.worlds.new('w'); wd.use_nodes = True; bg = wd.node_tree.nodes['Background']; SC.world = wd
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.rotation_euler = (0.75, 0.2, -0.6); SC.collection.objects.link(sun)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); SC.collection.objects.link(cam); SC.camera = cam; cam.data.lens = 40; cam.data.clip_end = 4000
    ghost = bpy.data.materials.new('ghost'); ghost.use_nodes = True; gb = ghost.node_tree.nodes['Principled BSDF']
    gb.inputs['Base Color'].default_value = (1, 0.1, 0.1, 1); gb.inputs['Alpha'].default_value = 0.18; ghost.surface_render_method = 'BLENDED'
    def look(c, d, dist):
        cam.location = c + Vector(d).normalized() * dist; cam.rotation_euler = (c - cam.location).to_track_quat('-Z', 'Y').to_euler()
    def daynight(night):
        bg.inputs[0].default_value = (0.05, 0.06, 0.16, 1) if night else (0.62, 0.78, 0.92, 1); bg.inputs[1].default_value = 0.5 if night else 0.9
        sun.data.energy = 0.35 if night else 3.2; sun.data.color = (0.7, 0.78, 1.0) if night else (1, 0.97, 0.9)
        for m in bpy.data.materials:
            if not m.use_nodes or 'day' not in m.node_tree.nodes or m.name in EMBED: continue
            nt = m.node_tree; b = nt.nodes['Principled BSDF']; t = nt.nodes['day']; base = m.get('tile', m.name)
            if base in ('grass', 'roof-tile', 'raintree', 'palm', 'bark', 'road'): continue
            shared = base in SHARED or m.get('tile')
            day_f = os.path.join(ART, base + '.webp') if shared else tex_file(base)
            night_f = os.path.join(ART, 'night', base + '.webp') if shared else tex_file(base, True)
            lit_f = os.path.join(ART, 'night', base + '-lit.webp') if shared else os.path.join(NIGHT, base + '-lit.webp')
            t.image = image(night_f if night and os.path.exists(night_f) else day_f)
            lit = nt.nodes.get('lit')
            if night and os.path.exists(lit_f):
                if not lit: lit = nt.nodes.new('ShaderNodeTexImage'); lit.name = 'lit'; nt.links.new(lit.outputs['Color'], b.inputs['Emission Color'])
                lit.image = image(lit_f); b.inputs['Emission Strength'].default_value = 2.0
            else: b.inputs['Emission Strength'].default_value = 0.0
        if 'c-light' in MATS: MATS['c-light'].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 6.0 if night else 2.5
    def shoot(path): SC.render.filepath = path; bpy.ops.render.render(write_still=True)
    ghosts = {}
    for name, gs in GHOST.items():
        obs = []
        for g in gs:
            if g[0] == 'c': _, x, z, r, y0, y1 = g; o = cyl(r, r, y1 - y0, 16, x, -z, y0, m=ghost)
            else: x0, x1, z0, z1, y0, y1 = g; o = box(x1 - x0, z1 - z0, y1 - y0, (x0 + x1) / 2, -(z0 + z1) / 2, y0, m=ghost)
            obs.append(o)
        for x, y, z in MARKS.get(name, []): obs.append(cyl(0.5, 0.5, 1.0, 8, x, -z, y - 0.5, m='c-yellow'))
        ghosts[name] = obs
    for name in list(ghosts):
        for o in ghosts[name]: o.hide_render = True
    # one model at a time, at the origin, with its data's solids as red ghosts
    for night in (False, True):
        daynight(night); tag = 'night' if night else 'day'
        for name, o in MODELS.items():
            for ob in SC.objects:
                if ob.type == 'MESH': ob.hide_render = not (ob == o or ob.parent == o or ob in ghosts.get(name, []))
            s = stats[name]; mn, mx = Vector(s['three_min']), Vector(s['three_max']); size = max((mx - mn).length, 3)
            c = Vector(((mn.x + mx.x) / 2, -(mn.z + mx.z) / 2, (mn.y + mx.y) / 2))
            for view, d, k in (('front', (0, -1, 0.25), 1.15), ('back', (0.2, 1, 0.3), 1.15), ('quarter', (0.75, -1.0, 0.55), 1.25), ('far', (0.6, -1.0, 0.35), 5.0)):
                if night and view in ('back', 'far'): continue
                look(c, d, size * k); shoot(os.path.join(SHEETS, f'{name}-{view}-{tag}.png'))
    for ob in SC.objects:
        if ob.type == 'MESH': ob.hide_render = True
    props = props_nodes(); extra = []
    def put(src, x, z, yaw, y=0.0):
        obs = [src] + list(src.children_recursive)
        top = None
        for ob in obs:
            cp = ob.copy(); SC.collection.objects.link(cp); cp.hide_render = False; extra.append(cp)
            if ob is src: cp.location = (x, -z, y); cp.rotation_euler = (0, 0, yaw); top = cp
            else: cp.parent = top if ob.parent is src else cp.parent
        return top
    for name, x, z, yaw in LAYOUT:
        src = props.get(name[6:]) if name.startswith('props:') else MODELS.get(name)
        if src is None: continue
        put(src, x, z, yaw, 9.0 if name == 'rochor-bunting' else 0.0)
    for x, z in PALMS:
        if 'palm' in props: put(props['palm'], x, z, x * 0.3)
    ground = box(420, 430, 0.2, -148, 393, -0.25, m='grass'); ground.hide_render = False; extra.append(ground)
    for (x0, z0), (x1, z1), w in ROADS:
        d = Vector((x1 - x0, -(z1 - z0), 0)); L = d.length; r = box(L, w, 0.1, (x0 + x1) / 2, -(z0 + z1) / 2, -0.08, m='c-dark'); r.rotation_euler = (0, 0, math.atan2(d.y, d.x)); r.hide_render = False; extra.append(r)
    for night in (False, True):
        daynight(night); tag = 'night' if night else 'day'
        for view, cc, d, dist in (('kg', Vector((-30, 390, 8)), (0.35, -1, 0.55), 190), ('haji', Vector((-50, 358, 6)), (1.0, -0.15, 0.25), 75),
                                  ('mosque', Vector((-10, 395, 10)), (0.1, -1, 0.3), 95), ('li', Vector((-200, 470, 8)), (0.2, -1, 0.5), 160),
                                  ('bugis', Vector((-20, 225, 8)), (0.1, 1, 0.5), 140), ('far', Vector((-150, 390, 10)), (0.4, -1, 0.6), 520)):
            look(cc, d, dist); shoot(os.path.join(SHEETS, f'district-{view}-{tag}.png'))
    for e in extra: bpy.data.objects.remove(e, do_unlink=True)

if SHEETS: sheets()
# the glb: the tiles stay out (the scene loads them by material name), the mosque's painting goes in
for m in list(MATS.values()):
    if m.name in COLOURS or m.name in EMBED or not m.use_nodes: continue
    for n in [n for n in m.node_tree.nodes if n.type == 'TEX_IMAGE']: m.node_tree.nodes.remove(n)
    m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (1, 1, 1, 1); m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 0
if 'sultan-mosque' in MATS:
    nt = MATS['sultan-mosque'].node_tree
    if nt.nodes.get('lit'): nt.nodes.remove(nt.nodes['lit'])
    nt.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 0
sel([o for o in MODELS.values()] + [ch for o in MODELS.values() for ch in o.children])
path = os.path.join(OUT, 'rochor.glb' if not ONLY else 'rochor-only.glb')
bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=False, export_animations=False,
                          export_image_format='WEBP', export_meshopt_compression_enable=True, export_yup=True)
print('EXPORTED', path, os.path.getsize(path))
