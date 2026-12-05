# Skyline Guardians, chapters round, Orchard Road (packet A-orchard): every Orchard model as a stylised toon low-poly
# node, exported as one meshopt glb, public/art/skyline/orchard.glb, with the node names lib/skyline-district-orchard.ts
# asks for (docs/skyline-chapters.md, "P0 contracts"):
#   fort-canning   the hill (the district's dome solid) with the Fort Gate on its north side and the old fort's walls
#   istana         the Istana (from a generated mesh) on its lawn, the drive curving to the gate; istana-lod1
#   istana-gate    the white gate piers and black iron gates on Orchard Road
#   plaza-sing     Plaza Singapura                 mandarin   Mandarin Orchard and its crown
#   tangs          Tangs and the Marriott, pagoda roofs (from a generated mesh); tangs-lod1
#   ngee-ann       Ngee Ann City, its podium and twin towers
#   xmas-tree      the Christmas tree in Ngee Ann City's civic plaza, garland, baubles and star; xmas-tree-lod1
#   wisma          Wisma Atria (blue glass)        paragon    Paragon
#   ion            ION Orchard: the curved LED front, the canopy and the residential tower; ion-lod1
#   newton         Newton Food Centre              light-arch one Christmas light-up arch (the city places eight)
#   blender -b -P art/blender/skyline_orchard.py -- [--out public/art/skyline] [--renders DIR] [--only a,b] [--fast]
#                                                    [--from-mesh istana=<glb>,tangs=<glb>] [--paintings DIR]
# --from-mesh  the Hunyuan3D-2.1 meshes (the Space's /shape_generation, untextured; see docs/skyline-chapters-notes/A-orchard.md);
#              also $SKYLINE_ISTANA_MESH and $SKYLINE_TANGS_MESH. Without them only an --only run that leaves both out
#              works (it writes orchard-only.glb, for looking at the hand-built models).
# --paintings  the Codex folder with painted-istana.png and painted-tangs.png (art/skyline_orchard_paint.sh), projected
#              back onto the meshes for their colour; defaults to $SKYLINE_ORCHARD_SRC.
# --renders    two looks at every node (<name>-0.png from the front right, <name>-1.png from the back left) and stats.json.
#
# Contract with the scene (lib/skyline-city.ts), as art/blender/skyline_city.py:
# - Each model is one node at the origin, unturned, its base's middle at the origin, its front facing +z in three.js
#   (-Y here), in metres; the district data places and turns it.
# - A material named for one of Orchard's tiles (TILES) carries no image: the scene loads orchard/<name>.webp (and its
#   night pair night/orchard/<name>.webp and -lit.webp), the UVs in tile units. Shared tiles (grass, hawker-roof, glass-d,
#   plaza, bark) load from public/art/skyline/ as for the old districts. c-<colour> is a flat colour, c-light glows.
# - istana-paint and tangs-paint (and their -far twins on the -lod1 nodes) carry their baked albedo, embedded as webp.
import bpy, bmesh, math, os, sys, json, time
import numpy as np
from mathutils import Vector, Matrix
A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def arg(k, d=None): return A[A.index(k) + 1] if k in A else d
HERE = os.path.dirname(os.path.abspath(__file__)); TEX = os.path.normpath(os.path.join(HERE, '..', '..', 'public', 'art', 'skyline'))
OUT = arg('--out', TEX); RENDERS = arg('--renders'); ONLY = set(arg('--only', '').split(',')) - {''}; FAST = '--fast' in A
PAINTINGS = arg('--paintings', os.environ.get('SKYLINE_ORCHARD_SRC')); DEBUG = None
SOURCES = {}
for part in (arg('--from-mesh') or '').split(','):
    if part: k, p = part.split('=', 1); SOURCES[k] = p
for k in ('istana', 'tangs'):
    if k not in SOURCES and os.environ.get(f'SKYLINE_{k.upper()}_MESH'): SOURCES[k] = os.environ[f'SKYLINE_{k.upper()}_MESH']
MISSING = sorted(k for k in ('istana', 'tangs') if (not ONLY or k in ONLY) and k not in SOURCES)
if MISSING: sys.exit(f'skyline_orchard: no generated mesh for {", ".join(MISSING)}: pass --from-mesh istana=<glb>,tangs=<glb> (or --only without them)')
PAINTED = {'istana': 'painted-istana.png', 'tangs': 'painted-tangs.png'}
PI = math.pi
bpy.ops.wm.read_factory_settings(use_empty=True); C = bpy.context; SC = C.scene

# ---------------------------------------------------------------------------------------------------------- materials
COLOURS = {
    'c-white': (0.95, 0.94, 0.9), 'c-cream': (0.96, 0.89, 0.76), 'c-dark': (0.12, 0.14, 0.17), 'c-glass': (0.32, 0.52, 0.62), 'c-gold': (0.95, 0.7, 0.22),
    'c-red': (0.75, 0.13, 0.1), 'c-concrete': (0.74, 0.73, 0.7), 'c-steel': (0.8, 0.83, 0.87), 'c-leaf': (0.2, 0.42, 0.16), 'c-light': (1.0, 0.93, 0.62),
    'c-orange': (0.98, 0.52, 0.12), 'c-yellow': (0.98, 0.82, 0.25), 'c-teal': (0.12, 0.62, 0.6), 'c-blue': (0.22, 0.42, 0.78), 'c-pink': (0.95, 0.55, 0.62),
    'glass-clear': (0.7, 0.88, 0.95),
    # Orchard's own (a new district's flat colours are its own in the city's cache, lib/skyline-city.ts)
    'c-fir': (0.12, 0.36, 0.2), 'c-brick': (0.62, 0.3, 0.22), 'c-rose': (0.6, 0.34, 0.28), 'c-path': (0.86, 0.8, 0.68), 'c-iron': (0.08, 0.09, 0.1),
    'c-sage': (0.46, 0.58, 0.5), 'c-silver': (0.86, 0.88, 0.92), 'c-ruby': (0.85, 0.1, 0.16), 'c-emerald': (0.1, 0.55, 0.3),
}
# Orchard's tiles (public/art/skyline/orchard/<name>.webp): the size of one tile in metres (width, height)
TILES = {'ion-led': (14, 14), 'ngee-ann': (12, 12), 'wisma-blue': (10, 10), 'paragon': (12, 12), 'mandarin': (10, 10), 'plaza-sing': (12, 9),
         'istana-wall': (8, 5), 'xmas-bulbs': (4, 4)}
SHARED = {'grass': (6, 6), 'hawker-roof': (8, 8), 'glass-d': (12, 12), 'plaza': (6, 6), 'bark': (2, 3), 'roof-tile': (4, 4)}
TILE = {**TILES, **SHARED}
EMBED = {'istana-paint', 'istana-paint-far', 'tangs-paint', 'tangs-paint-far'}
def tex_path(n): return os.path.join(TEX, 'orchard', n + '.webp') if n in TILES else os.path.join(TEX, n + '.webp')
MATS = {}
def mat(name, uv='box', axis='y'):
    """a material named for its tile or colour; uv: box (tiles in metres), cyl (round the z axis), keep (set by hand)"""
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = 0.6; m['uv'] = uv; m['axis'] = axis
    if name in COLOURS:
        b.inputs['Base Color'].default_value = (*COLOURS[name], 1)
        if name == 'glass-clear': b.inputs['Alpha'].default_value = 0.35; m.surface_render_method = 'BLENDED'
        if name == 'c-light': b.inputs['Emission Color'].default_value = (*COLOURS[name], 1); b.inputs['Emission Strength'].default_value = 2.5
    elif name not in EMBED and os.path.exists(tex_path(name)):
        im = bpy.data.images.load(tex_path(name), check_existing=True); t = nt.nodes.new('ShaderNodeTexImage'); t.image = im
        nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
    MATS[name] = m; return m

# ---------------------------------------------------------------------------------------------------------- geometry
def link(o): SC.collection.objects.link(o); return o
def obj_from_bm(bm, name, m):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = link(bpy.data.objects.new(name, me))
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
def cyl(r1, r2, h, seg=12, x=0, y=0, z=0, m='c-white', cap=None, caps=True):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=caps, cap_tris=False, segments=seg, radius1=r1, radius2=r2, depth=h)
    bmesh.ops.translate(bm, verts=bm.verts, vec=(x, y, z + h / 2)); ms = [m] + ([cap] if cap else [])
    if cap:
        for f in bm.faces:
            if abs(f.normal.z) > 0.9: f.material_index = 1
    return obj_from_bm(bm, 'cyl', ms)
def poly(pts, faces, m='c-white'):
    bm = bmesh.new(); vs = [bm.verts.new(p) for p in pts]
    for f in faces: bm.faces.new([vs[i] for i in f])
    bm.normal_update(); return obj_from_bm(bm, 'poly', m)
def fix_normals(o):
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); return o
def prism(profile, length, axis='x', x=0, y=0, z=0, m='c-white', caps=None):
    """a 2D profile [(a, b)] extruded `length` along axis (x: profile in Y-Z, y: profile in X-Z, z: profile in X-Y from z up)"""
    n = len(profile); pts = []
    for s in ((-length / 2, length / 2) if axis != 'z' else (0, length)):
        for a, b in profile: pts.append((s + x, a + y, b + z) if axis == 'x' else (a + x, s + y, b + z) if axis == 'y' else (a + x, b + y, s + z))
    faces = [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)] + [list(range(n))[::-1], list(range(n, 2 * n))]
    o = poly(pts, faces, [m] + ([caps] if caps else []))
    if caps:
        for p in o.data.polygons[-2:]: p.material_index = 1
    return fix_normals(o)
def ellipsoid(rx, ry, rz, x=0, y=0, z=0, seg=24, rings=12, m='c-white', half=False):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1)
    if half: bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -1e-4], context='VERTS')
    for v in bm.verts: v.co = Vector((v.co.x * rx + x, v.co.y * ry + y, v.co.z * rz + z))
    return obj_from_bm(bm, 'ell', m)
def gem(r, x, y, z, m):
    """a little bauble or bulb: an icosahedron (20 triangles)"""
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=0, radius=r); bmesh.ops.translate(bm, verts=bm.verts, vec=(x, y, z))
    return fix_normals(obj_from_bm(bm, 'gem', m))
def star(r, t, x, y, z, m='c-light', pts=5, axis='y'):
    """a flat star (pts points, outer r, inner r * 0.45), t thick, upright, facing along axis (y or x), centred at (x, y, z)"""
    prof = [((r if i % 2 == 0 else r * 0.45) * math.sin(i * PI / pts), (r if i % 2 == 0 else r * 0.45) * math.cos(i * PI / pts)) for i in range(2 * pts)]
    return prism(prof, t, axis, x, y, z, m=m)
def place(o, loc=(0, 0, 0), rot=(0, 0, 0)):
    o.location = Vector(loc) + o.location; o.rotation_euler = rot; return o
def sel(objs, active=None):
    for s in list(bpy.context.selected_objects): s.select_set(False)
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = active or objs[0]
def apply(o):
    sel([o]); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); return o
def frames(P):
    n = len(P); T = [(P[min(i + 1, n - 1)] - P[max(i - 1, 0)]).normalized() for i in range(n)]; N = []
    for i in range(n):
        if i == 0: a = Vector((0, 0, 1)) if abs(T[0].z) < 0.9 else Vector((1, 0, 0)); N.append((a - T[0] * a.dot(T[0])).normalized())
        else: v = N[-1] - T[i] * N[-1].dot(T[i]); N.append(v.normalized())
    return T, N, [t.cross(nn) for t, nn in zip(T, N)]
def tube(pts, r, seg=6, m='c-steel', cap=True):
    """a round tube along pts (r a number or a list per point)"""
    P = [Vector(p) for p in pts]; rr = r if isinstance(r, (list, tuple)) else [r] * len(P); T, N, B = frames(P); bm = bmesh.new(); rings = []
    for i, p in enumerate(P): rings.append([bm.verts.new(p + (B[i] * math.cos(k / seg * 2 * PI) + N[i] * math.sin(k / seg * 2 * PI)) * rr[i]) for k in range(seg)])
    for i in range(len(rings) - 1):
        for k in range(seg): bm.faces.new([rings[i][k], rings[i][(k + 1) % seg], rings[i + 1][(k + 1) % seg], rings[i + 1][k]])
    if cap:
        for ring in (rings[0], rings[-1]): bm.faces.new(ring)
    bm.normal_update(); return fix_normals(obj_from_bm(bm, 'tube', m))
def join(objs, name, smooth=False, auto_uv=True):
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
    if auto_uv: uv(o)
    return o
def uv(o):
    """UVs from each face's material: tiles in metres (box: along the face's main axis; cyl: round the z axis), or as built (keep)"""
    me = o.data; bm = bmesh.new(); bm.from_mesh(me); lay = bm.loops.layers.uv.verify(); mats = me.materials
    for f in bm.faces:
        m = mats[f.material_index]; mode = m.get('uv', 'box'); tw, th = TILE.get(m.name, (4, 4)); n = f.normal
        if mode == 'keep': continue
        if mode == 'cyl' and abs(n.z) < 0.7:
            cx, cy = m.get('cx', 0.0), m.get('cy', 0.0); us = [math.atan2(l.vert.co.y - cy, l.vert.co.x - cx) / (2 * PI) for l in f.loops]
            if max(us) - min(us) > 0.5: us = [u + 1 if u < 0 else u for u in us]
            circ = 2 * PI * max(0.5, max(Vector((l.vert.co.x - cx, l.vert.co.y - cy)).length for l in f.loops))
            for l, u in zip(f.loops, us): l[lay].uv = (u * round(max(1, circ / tw)), l.vert.co.z / th)
            continue
        ax = max(range(3), key=lambda i: abs(n[i]))
        for l in f.loops:
            c = l.vert.co
            if ax == 2: l[lay].uv = (c.x / tw, c.y / th)
            elif ax == 0: l[lay].uv = ((c.y if n.x > 0 else -c.y) / tw, c.z / th)
            else: l[lay].uv = ((-c.x if n.y > 0 else c.x) / tw, c.z / th)
    bm.to_mesh(me); bm.free()
def tris(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)
def wall_ring(w, d, z0, h, m, tw, th=None, x=0.0, y=0.0, sides=(0, 1, 2, 3)):
    """the four walls of a w by d storey from z0, h high, UVs by hand: each face a whole number of tw-wide bays,
    v = (z - z0) / th (th None: the tile once over the storey)"""
    hw, hd = w / 2, d / 2; c = [(-hw, -hd), (hw, -hd), (hw, hd), (-hw, hd)]; bm = bmesh.new(); lay = bm.loops.layers.uv.verify()
    for k in sides:
        (x0, y0), (x1, y1) = c[k], c[(k + 1) % 4]; L = math.hypot(x1 - x0, y1 - y0); n = max(1, round(L / tw))
        vs = [bm.verts.new((x0 + x, y0 + y, z0)), bm.verts.new((x1 + x, y1 + y, z0)), bm.verts.new((x1 + x, y1 + y, z0 + h)), bm.verts.new((x0 + x, y0 + y, z0 + h))]
        f = bm.faces.new(vs); top = 1.0 if th is None else h / th
        for l, uv_ in zip(f.loops, ((0, 0), (n, 0), (n, top), (0, top))): l[lay].uv = uv_
    bm.normal_update(); return obj_from_bm(bm, 'wall', mat(m, uv='keep') if isinstance(m, str) else m)

MODELS = {}   # node name -> object
def model(name, lods=False, smooth=False):
    """registers a builder fn(lod) -> parts (joined) or a finished object; lods: also a -lod1 from fn(1)"""
    def deco(fn):
        if ONLY and name not in ONLY: return fn
        for lod in ((0, 1) if lods else (0,)):
            nm = name + ('-lod1' if lod else ''); t0 = time.time(); parts = fn(lod)
            o = join(parts, nm, smooth) if isinstance(parts, list) else parts; o.name = nm; o.data.name = nm
            MODELS[nm] = o; print('BUILT', nm, tris(o), f'{time.time() - t0:.1f}s', flush=True)
        return fn
    return deco

# ---------------------------------------------------------------------------------------------------------- generated meshes
# (the same steps as the gopuram in art/blender/skyline_landmarks.py: import and clean, fit, find the painting's camera,
# decimate, unwrap, bake occlusion, position and normal, and colour each texel from the painting)
def decimate(o, target, name):
    lo = o.copy(); lo.data = o.data.copy(); lo.name = name; lo.data.name = name; link(lo)
    sel([lo]); m = lo.modifiers.new('d', 'DECIMATE'); m.ratio = min(1.0, target / max(1, tris(lo))); m.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier='d'); return lo
def unwrap(o, margin=0.004):
    sel([o]); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=margin, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
    bpy.ops.uv.pack_islands(margin=margin); bpy.ops.object.mode_set(mode='OBJECT')
def img_np(im):
    a = np.empty(im.size[0] * im.size[1] * 4, np.float32); im.pixels.foreach_get(a); return a.reshape(im.size[1], im.size[0], 4)
def decimate_to(o, target, name):
    """decimate() to at most `target` triangles (the collapse lands near, not on, its ratio)"""
    r = 1.0
    for _ in range(8):
        lo = decimate(o, target * r, name)
        if tris(lo) <= target: return lo
        r *= target / tris(lo) * 0.998; bpy.data.objects.remove(lo)
    raise SystemExit(f'{name}: could not decimate to {target}')

def gen_import(path, name, cut=None):
    """a generated mesh: imported (the glTF importer turns it Z-up, glTF's front, +z, on -Y), welded and its floating bits
    dropped (any loose part under 2% of the main one's vertices). cut(co) -> a mask of vertices to delete first"""
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]; ms = [o for o in new if o.type == 'MESH']
    for o in ms: o.data.transform(o.matrix_world); o.parent = None; o.matrix_world = Matrix()
    for o in new:
        if o.type != 'MESH': bpy.data.objects.remove(o)
    hi = join(ms, name, smooth=True, auto_uv=False) if len(ms) > 1 else ms[0]; hi.name = name
    if tris(hi) > 200000:   # the Space's mesh is about 500k triangles: 150k keeps every detail the bakes can see
        sel([hi]); dm = hi.modifiers.new('d', 'DECIMATE'); dm.ratio = 150000 / tris(hi); bpy.ops.object.modifier_apply(modifier='d')
    me = hi.data
    if me.has_custom_normals: sel([hi]); bpy.ops.mesh.customdata_custom_splitnormals_clear()
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)   # the UV seams split it
    if cut:
        co = np.array([v.co[:] for v in bm.verts]); bm.verts.ensure_lookup_table(); m = cut(co)
        bmesh.ops.delete(bm, geom=[bm.verts[i] for i in np.nonzero(m)[0]], context='VERTS'); print(name, 'cut', int(m.sum()), 'verts', flush=True)
    parts, seen = [], set()
    for v in bm.verts:
        if v in seen: continue
        st, part = [v], []; seen.add(v)
        while st:
            x = st.pop(); part.append(x)
            for e in x.link_edges:
                y = e.other_vert(x)
                if y not in seen: seen.add(y); st.append(y)
        parts.append(part)
    parts.sort(key=len, reverse=True); drop = [v for p in parts[1:] if len(p) < 0.02 * len(parts[0]) for v in p]
    if drop: bmesh.ops.delete(bm, geom=drop, context='VERTS')
    print(name, 'source', len(parts), 'parts,', len(parts) - 1 - sum(1 for p in parts[1:] if len(p) >= 0.02 * len(parts[0])), 'floating bits dropped', flush=True)
    bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    return hi
def gen_fit(hi, yaw=0.0, box=None, r=None, h=1.0):
    """turns hi by yaw (degrees about Z; the importer leaves glTF's front on -Y), then scales each axis to fill box
    (x0, x1, y0, y1) in plan, or a circle of radius r round the origin, its foot at 0 and its top at h. Returns the fit:
    q, the mesh turned and centred in its own units (the painting's camera is found there), lands at q * S + off"""
    me = hi.data; co = np.empty(len(me.vertices) * 3, np.float64); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    a = math.radians(yaw); R = np.array([[math.cos(a), -math.sin(a), 0], [math.sin(a), math.cos(a), 0], [0, 0, 1]]); q = co @ R.T
    mn, mx = q.min(0), q.max(0); q = q - ((mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, mn[2])
    if r:
        s = r / np.hypot(q[:, 0], q[:, 1]).max(); S = np.array([s, s, h / q[:, 2].max()]); off = np.zeros(3)
    else:
        S = np.array([(box[1] - box[0]) / (mx[0] - mn[0]), (box[3] - box[2]) / (mx[1] - mn[1]), h / (mx[2] - mn[2])]); off = np.array([(box[0] + box[1]) / 2, (box[2] + box[3]) / 2, 0])
    me.vertices.foreach_set('co', (q * S + off).astype(np.float32).ravel()); me.update()
    print(hi.name, 'fit', 'scale', [round(float(x), 2) for x in S], 'yaw', yaw, flush=True)
    return {'q': q, 'S': S, 'off': off}
def paint_np(key):
    """the painting (rows from the top, sRGB) the mesh was made from"""
    path = os.path.join(PAINTINGS or os.path.dirname(SOURCES[key]), PAINTED[key])
    if not os.path.exists(path): raise SystemExit(f'{path} is missing: pass --paintings with the Codex paintings (docs/skyline-landmarks.md)')
    im = bpy.data.images.load(path); a = img_np(im)[::-1, :, :3].copy(); bpy.data.images.remove(im); return a
def paint_mask(px, n=256):
    """the painting's subject at n x n: all but the white background reached from the edges"""
    s = px[((np.arange(n) + 0.5) * px.shape[0] / n).astype(int)][:, ((np.arange(n) + 0.5) * px.shape[1] / n).astype(int)]; light = s.min(-1) > 0.9
    bg = np.zeros_like(light); st = [(i, j) for i in (0, n - 1) for j in range(n)] + [(i, j) for j in (0, n - 1) for i in range(n)]; st = [p for p in st if light[p]]
    for p in st: bg[p] = True
    while st:
        i, j = st.pop()
        for a, b in ((i + 1, j), (i - 1, j), (i, j + 1), (i, j - 1)):
            if 0 <= a < n and 0 <= b < n and light[a, b] and not bg[a, b]: bg[a, b] = True; st.append((a, b))
    return ~bg
def cam_basis(yaw, pitch):
    """an orthographic view: yaw about Z (0 from the front, -Y; positive from the front-right), pitch down from level.
    Returns (right, up, view direction)"""
    y, p = math.radians(yaw), math.radians(pitch)
    d = np.array([-math.sin(y) * math.cos(p), math.cos(y) * math.cos(p), -math.sin(p)]); r = np.array([math.cos(y), math.sin(y), 0.0]); return r, np.cross(r, d), d
def paint_camera(q, px, yaws, pitches, n=96):
    """the view the painting was made from: the yaw and pitch in the given ranges (degrees, 1 apart) whose silhouette of
    q best matches the painting's (intersection over union), each framed to the painting's by its bounds"""
    M = paint_mask(px); n0 = M.shape[0]; ys, xs = np.nonzero(M)
    mc = np.array([(xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2]); ms = max(xs.max() - xs.min(), ys.max() - ys.min()) * 1.02
    yy, xx = np.mgrid[0:n, 0:n]; MG = M[np.clip((((yy + 0.5) / n - 0.5) * ms + mc[1]).astype(int), 0, n0 - 1), np.clip((((xx + 0.5) / n - 0.5) * ms + mc[0]).astype(int), 0, n0 - 1)]
    def frame(r, u):
        uv = np.stack([q @ r, -(q @ u)], -1); lo, hi = uv.min(0), uv.max(0); return uv, (lo + hi) / 2, (hi - lo).max() * 1.02
    best = (-1.0, 0, 0)
    for yaw in range(yaws[0], yaws[1] + 1):
        for pitch in range(pitches[0], pitches[1] + 1):
            r, u, d = cam_basis(yaw, pitch); uv, c, s = frame(r, u); g = np.clip(((uv - c) / s + 0.5) * n, 0, n - 1).astype(int)
            S = np.zeros((n, n), bool); S[g[:, 1], g[:, 0]] = True; S = S | np.roll(S, 1, 0) | np.roll(S, 1, 1) | np.roll(S, -1, 0) | np.roll(S, -1, 1)
            iou = (S & MG).sum() / (S | MG).sum()
            if iou > best[0]: best = (float(iou), yaw, pitch)
    r, u, d = cam_basis(best[1], best[2]); _, c, s = frame(r, u)
    print('PAINTING camera', 'yaw', best[1], 'pitch', best[2], 'iou', round(best[0], 3), flush=True)
    return {'r': r, 'u': u, 'd': d, 'c': c, 's': s, 'mc': mc, 'ms': ms, 'n0': n0, 'wh': np.array([px.shape[1], px.shape[0]])}
def cam_px(cam, q):
    """where points q land on the painting, in pixels (x, y from the top left)"""
    uv = np.stack([q @ cam['r'], -(q @ cam['u'])], -1); return (((uv - cam['c']) / cam['s']) * cam['ms'] + cam['mc']) / cam['n0'] * cam['wh']
def paint_depth(cam, q, faces, n=384):
    """the depth along the view of the nearest surface of q (faces) behind each of n x n cells over the painting"""
    from mathutils.bvhtree import BVHTree
    bvh = BVHTree.FromPolygons([Vector(p) for p in q], faces); r, u, d = cam['r'], cam['u'], cam['d']; Z = np.full((n, n), np.inf)
    j, i = np.meshgrid(np.arange(n), np.arange(n)); P = np.stack([(j + 0.5) / n, (i + 0.5) / n], -1) * cam['n0']
    uv = ((P - cam['mc']) / cam['ms']) * cam['s'] + cam['c']; O = uv[..., :1] * r - uv[..., 1:] * u - d * 10; D = Vector(d)
    for a in range(n):
        for b in range(n):
            h = bvh.ray_cast(Vector(O[a, b]), D)
            if h[0] is not None: Z[a, b] = h[0].dot(D)
    return Z
def paint_project(cam, Z, px, q, nq, twins, tol):
    """the painting's colour at points q (normals nq), each taken where it, or one of its symmetric twins (3x3 maps), is
    seen best; and how well (0..1: facing the camera and not hidden behind the rest)"""
    n = Z.shape[0]; H, W = px.shape[:2]; d = cam['d']; col = np.zeros(q.shape[:-1] + (3,), np.float32); best = np.zeros(q.shape[:-1], np.float32)
    bg = ~paint_mask(px, 512); nb = bg.shape[0]
    for _ in range(3): bg = bg | np.roll(bg, 1, 0) | np.roll(bg, -1, 0) | np.roll(bg, 1, 1) | np.roll(bg, -1, 1)   # the background, and the silhouette's rim
    for T in twins:
        q2, n2 = q @ T.T, nq @ T.T; P = cam_px(cam, q2)
        f = np.clip((-(n2 @ d) - 0.08) / 0.35, 0, 1)
        zi = Z[np.clip((P[..., 1] / H * n).astype(int), 0, n - 1), np.clip((P[..., 0] / W * n).astype(int), 0, n - 1)]
        w = f * ((q2 @ d) <= zi + tol) * ~bg[np.clip((P[..., 1] / H * nb).astype(int), 0, nb - 1), np.clip((P[..., 0] / W * nb).astype(int), 0, nb - 1)]; take = w > best + 1e-3
        col[take] = px[np.clip(P[..., 1].astype(int), 0, H - 1), np.clip(P[..., 0].astype(int), 0, W - 1)][take]; best = np.maximum(best, w)
    return col, best
MIRRORS = [np.diag(v).astype(float) for v in ((1, 1, 1), (-1, 1, 1), (1, -1, 1), (-1, -1, 1))]   # left-right and front-back
def gen_bake(hi, lo, name, size=1024, ao=(2.0, 0.35), ray=0.4):
    """bakes ambient occlusion (broad and fine, ao in metres), the position and the object-space normal from hi onto lo's
    UVs; lo gets the material `name`. Returns the bakes"""
    SC.render.engine = 'CYCLES'; SC.cycles.device = 'CPU'; SC.cycles.samples = 16 if FAST else 64; SC.render.bake.margin = 8
    SC.world = SC.world or bpy.data.worlds.new('w')
    hm = bpy.data.materials.new(name + '-src'); hm.use_nodes = True; N, L = hm.node_tree.nodes, hm.node_tree.links; b = N['Principled BSDF']
    tc = N.new('ShaderNodeTexCoord'); L.new(tc.outputs['Object'], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 1.0
    hi.data.materials.clear(); hi.data.materials.append(hm)
    m = mat(name, uv='keep'); nt = m.node_tree; ims = {}
    for k in ('ao', 'aof', 'pos', 'nob'):
        ims[k] = bpy.data.images.new(f'{name}-{k}', size, size, alpha=False, float_buffer=True); ims[k].colorspace_settings.name = 'Non-Color'
    lo.data.materials.clear(); lo.data.materials.append(m)
    tb = nt.nodes.new('ShaderNodeTexImage')
    def run(kind, key, **kw):
        tb.image = ims[key]; nt.nodes.active = tb; sel([hi, lo], lo)
        bpy.ops.object.bake(type=kind, use_selected_to_active=True, cage_extrusion=0.15, max_ray_distance=ray, margin=8, **kw)
    t0 = time.time(); others = [o for o in SC.objects if o not in (hi, lo) and not o.hide_render]   # the models built before stand at the origin too
    for o in others: o.hide_render = True
    lo.visible_shadow = lo.visible_diffuse = False   # the occlusion is the source's own, not the cage's
    SC.world.light_settings.distance = ao[0]; run('AO', 'ao'); SC.world.light_settings.distance = ao[1]; run('AO', 'aof')
    run('EMIT', 'pos'); run('NORMAL', 'nob', normal_space='OBJECT')
    for o in others: o.hide_render = False
    lo.visible_shadow = lo.visible_diffuse = True
    print('BAKED', name, f'{time.time() - t0:.0f}s', flush=True)
    out = {'ao': img_np(ims['ao'])[..., 0], 'aof': img_np(ims['aof'])[..., 0], 'pos': img_np(ims['pos'])[..., :3].astype(np.float64), 'nob': img_np(ims['nob'])[..., :3] * 2 - 1}
    nt.nodes.remove(tb)
    for k in ims: bpy.data.images.remove(ims[k])
    bpy.data.materials.remove(hm); SC.render.engine = 'BLENDER_EEVEE'
    return out
def gen_albedo(lo, name, al, size=1024):
    """the albedo (sRGB) as the material's embedded base colour"""
    m = lo.data.materials[0]; nt = m.node_tree
    im = bpy.data.images.new(name + '-albedo', size, size, alpha=False); im.pixels.foreach_set(np.concatenate([np.clip(al, 0, 1), np.ones_like(al[..., :1])], -1).astype(np.float32).ravel())
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = im; nt.links.new(t.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color']); im.file_format = 'PNG'; im.pack()
def sat(c, k):
    g = c.mean(-1, keepdims=True); return np.clip(g + (c - g) * k, 0, 1)
GEN = {}   # key -> the fitted source, its painting and the painting's camera, kept from the near model for the far one
def gen_part(key, spec, lod):
    """a generated landmark's mesh part: imported, fitted (spec: yaw, box or r, h, cut), decimated to spec's lod0 (lod1),
    unwrapped, baked and coloured (spec['colour'](proj, seen, bakes, q, nq) -> sRGB) into its material, spec's mat (the far
    one's mat-far, at half the size: its own unwrap, as decimating the near one stalls at its UV seams)"""
    if lod == 0:
        hi = gen_import(SOURCES[key], key + '-hi', spec.get('cut'))
        while hi.data.uv_layers: hi.data.uv_layers.remove(hi.data.uv_layers[0])   # its texture's seams would stall the decimation
        fit = gen_fit(hi, spec['yaw'], spec.get('box'), spec.get('r'), spec['h'])
        px = paint_np(key); cam = paint_camera(fit['q'], px, spec['cam_yaw'], spec['cam_pitch'])
        GEN[key] = (hi, fit, px, cam, paint_depth(cam, fit['q'], [p.vertices[:] for p in hi.data.polygons]))
    hi, fit, px, cam, Z = GEN[key]; name = spec['mat'] + ('-far' if lod else ''); size = 512 if lod else 1024
    src = hi
    if lod and spec.get('far_voxel'):   # a voxel remesh first, closing the little holes (each a handle the collapse won't undo)
        src = hi.copy(); src.data = hi.data.copy(); link(src); sel([src]); m = src.modifiers.new('v', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = spec['far_voxel']
        bpy.ops.object.modifier_apply(modifier='v')
    lo = decimate_to(src, spec['lod1' if lod else 'lod0'], key + ('-far' if lod else '-near')); unwrap(lo, 0.006 if lod else 0.003)
    if src is not hi: bpy.data.objects.remove(src)
    for pp in lo.data.polygons: pp.use_smooth = True
    B = gen_bake(hi, lo, name, size, ray=0.8 if lod else 0.4)   # the far model strays further from the source
    q = (B['pos'] - fit['off']) / fit['S']; nq = B['nob'] * fit['S']; nq /= np.maximum(1e-6, np.linalg.norm(nq, axis=-1, keepdims=True))
    proj, seen = paint_project(cam, Z, px, q, nq, spec['twins'], 0.012 * np.ptp(fit['q'], 0).max())
    if DEBUG: np.savez_compressed(os.path.join(DEBUG, f'{name}-bakes.npz'), proj=proj, seen=seen, q=q, nq=nq, **B)
    gen_albedo(lo, name, spec['colour'](proj, seen, B, q, nq), size)
    if lod: bpy.data.objects.remove(hi); del GEN[key]
    return lo
def gen_colour(proj, seen, B, down, ao=(0.7, 0.85)):
    """the albedo: the projected painting where it is seen, and under it, where it isn't, the painting's typical colour for
    the height (1.5 m bands) and the facing (up, sideways, down; `down`, the undersides no view reaches, given), all
    under the ambient occlusion (broad, fine: their floors)"""
    nz, z = B['nob'][..., 2], B['pos'][..., 2]; cls = np.where(nz > 0.45, 1, np.where(nz < -0.35, 2, 0)); band = np.floor(z / 1.5).astype(int)
    good = seen > 0.5; fb = np.zeros_like(proj); allc = np.median(proj[good], 0) if good.any() else np.array(down)
    for c in (0, 1, 2):
        med = {b: np.median(proj[good & (cls == c) & (band == b)], 0) for b in np.unique(band) if (good & (cls == c) & (band == b)).sum() > 40}
        for b in np.unique(band[cls == c]):
            if med: fb[(cls == c) & (band == b)] = med[min(med, key=lambda x: abs(x - b))]
            else: fb[(cls == c) & (band == b)] = down if c == 2 else allc
    w = np.clip((seen - 0.1) / 0.4, 0, 1)[..., None]; al = proj * w + fb * (1 - w)
    sh = (ao[0] + (1 - ao[0]) * B['ao']) * (ao[1] + (1 - ao[1]) * B['aof']); return al * sh[..., None]
def gen_join(parts, lo, name, smooth=False):
    """the parametric parts joined, then the generated mesh joined to them, keeping its smooth shading"""
    o = join(parts, name, smooth); lo.data.uv_layers[0].name = o.data.uv_layers[0].name   # one UV map, not two
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.triangulate(bm, faces=bm.faces[:]); bm.to_mesh(o.data); bm.free()   # here, not on export (whose n-gon split varies from run to run)
    sel([o, lo], o); bpy.ops.object.join(); o = C.view_layer.objects.active; o.name = name; o.data.name = name; return o

MIRRORS = [np.diag(v).astype(float) for v in ((1, 1, 1), (-1, 1, 1), (1, -1, 1), (-1, -1, 1))]   # left-right and front-back

# ---------------------------------------------------------------------------------------------------------- Fort Canning
# Real: the hill the colonial town grew round, green and wooded, with the white Fort Gate (1859, all that is left of Fort
# Canning) and the old brick walls. Here the district's dome solid (rx 35, rz 30, ry 16; three.js z is -Y here), the gate
# at its northern foot facing Orchard Road (the token sits in it at (0, 3, -34)), a path climbing to a flagstaff on top.
@model('fort-canning')
def fort_canning(lod):
    p = []
    # the hill: a half ellipsoid, its top a little flattened and lumpy so it reads as earth, not a dome
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=28, v_segments=14, radius=1)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -1e-4], context='VERTS')
    for v in bm.verts:
        a = math.atan2(v.co.y, v.co.x); lump = 1 + 0.035 * math.sin(3 * a + 1) * v.co.z * (1 - v.co.z) * 4
        v.co = Vector((v.co.x * 35 * lump, v.co.y * 30 * lump, v.co.z * 16 * (1 - 0.06 * v.co.z ** 4)))
    p.append(obj_from_bm(bm, 'hill', 'grass'))
    # the Fort Gate: a white stone gatehouse with a round-arched passage and a crenellated top, set into the slope
    gy = 32.5
    p += [box(4.0, 4.0, 7.0, -4.8, gy, 0, m='c-white'), box(4.0, 4.0, 7.0, 4.8, gy, 0, m='c-white'), box(5.6, 4.0, 2.2, 0, gy, 4.8, m='c-white'),
          prism([(2.8 * math.cos(a), 4.8 + 0.9 * math.sin(a)) for a in [k / 6 * PI for k in range(7)]] + [(-2.8, 4.8)], 4.0, 'y', 0, gy, 0, m='c-white'),
          box(14.0, 4.4, 0.45, 0, gy, 7.0, m='c-cream')]
    for k in range(7): p.append(box(1.0, 4.4, 0.9, -6.3 + k * 2.1, gy, 7.45, m='c-cream'))   # the battlements
    p += [box(5.4, 0.3, 4.6, 0, gy + 2.15, 0, m='c-dark'), box(1.6, 0.3, 2.2, 0, gy - 2.15, 2.0, m='c-dark')]
    # the old brick walls running off either side along the hill's foot, and the stone steps up
    for s in (-1, 1): p.append(place(box(16, 1.6, 2.6, m='c-brick', top='c-concrete'), (s * 14.5, 29.0, 0), (0, 0, s * -0.32)))
    for k in range(6): p.append(box(3.0, 1.2, 0.5 + k * 0.5, 0, 27.6 - k * 1.2, 0, m='c-path'))
    # a path to the top (a ribbon over the slope) and the flagstaff on the summit
    for t0 in range(0, 7):
        a0 = PI / 2 - t0 * 0.38; a1 = a0 - 0.38; e0, e1 = 0.9 - t0 * 0.11, 0.9 - (t0 + 1) * 0.11
        pts = []
        for a, e in ((a0, e0), (a1, e1)):
            z = 16 * math.sqrt(max(0, 1 - e * e)); pts.append((35 * e * math.cos(a), 30 * e * math.sin(a), z + 0.12))
        d = Vector(pts[1]) - Vector(pts[0]); n = Vector((-d.y, d.x, 0)).normalized() * 1.1
        q = [Vector(pts[0]) - n, Vector(pts[0]) + n, Vector(pts[1]) + n, Vector(pts[1]) - n]
        p.append(poly([tuple(v) for v in q], [[0, 1, 2, 3]], 'c-path'))
    p += [cyl(0.12, 0.08, 9, 6, 2, -3, 15.6, m='c-white'), box(1.8, 0.05, 1.1, 2.9, -3, 23.4, m='c-red'), box(1.8, 0.06, 0.55, 2.9, -3, 23.4, m='c-white')]
    return p

# ---------------------------------------------------------------------------------------------------------- the Istana
# Real: Government House (1869), the President's official residence: a white Palladian house of three storeys with deep
# colonnaded verandas, a central tower with a cupola, set back across a long lawn from its gate on Orchard Road. The
# building is a generated mesh (Hunyuan3D-2.1 from the Codex miniature painted-istana.png), fitted to the district's box
# (34 by 20, the tower to 22) with its own white plinth, coloured from the painting. Around it: the lawn, out to the gate
# 87 m south (-Y), and the drive curving from the gate to the porch.
ISTANA = {'yaw': 0.0, 'box': (-18.0, 18.0, -11.0, 11.0), 'h': 22.5, 'cam_yaw': (5, 70), 'cam_pitch': (6, 40), 'mat': 'istana-paint', 'lod0': 11600, 'lod1': 3800,
          'twins': MIRRORS, 'colour': lambda proj, seen, B, q, nq: np.clip(gen_colour(proj, seen, B, COLOURS['c-white'], (0.75, 0.88)), 0, 1) ** 0.85}
def istana_grounds(lod):
    p = [box(76, 104, 0.12, 2, -40, 0, m='grass')]   # x -36 .. 40, y +12 .. -92 (the gate is at (30, -87))
    # the drive: from the gate north, then curving west to the porch, in short straight runs
    pts = [(30, -85), (30, -60), (26, -40), (16, -26), (4, -16), (0, -12)]
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        d = Vector((x1 - x0, y1 - y0, 0)); n = Vector((-d.y, d.x, 0)).normalized() * 2.6
        a, b = Vector((x0, y0, 0.16)), Vector((x1, y1, 0.16)); p.append(poly([tuple(a - n), tuple(a + n), tuple(b + n), tuple(b - n)], [[0, 1, 2, 3]], 'c-path'))
    p.append(cyl(5, 5, 0.17, 16 if lod == 0 else 8, 0, -16, 0, m='c-path'))   # the turning circle under the porch
    return p
@model('istana', lods=True)
def istana(lod):
    return gen_join(istana_grounds(lod), gen_part('istana', ISTANA, lod), 'istana' + ('-lod1' if lod else ''))

@model('istana-gate')
def istana_gate(lod):
    # the main gate on Orchard Road: two square white piers with lamps on top, black wrought-iron gates between them
    # under an iron arch with the gilt crest, and a little white sentry lodge each side, out to 8 m (16 by 3 by 7)
    p = []
    for s in (-1, 1):
        p += [box(2.2, 2.2, 5.6, s * 4.4, 0, 0, m='c-white'), box(2.6, 2.6, 0.4, s * 4.4, 0, 5.6, m='c-white'), cyl(0.5, 0.3, 0.6, 6, s * 4.4, 0, 6.0, m='c-iron', caps=False),
              cyl(0.42, 0.42, 0.7, 6, s * 4.4, 0, 6.3, m='c-light'), box(2.8, 2.6, 3.6, s * 6.6, 0, 0, m='istana-wall', top='c-concrete'), box(3.2, 3.0, 0.35, s * 6.6, 0, 3.6, m='c-white')]
    for k in range(9): p.append(box(0.1, 0.1, 4.6 + 0.6 * math.sin(k / 8 * PI), -3.0 + k * 0.75, 0, 0, m='c-iron'))
    p += [box(6.6, 0.12, 0.14, 0, 0, 1.0, m='c-iron'), box(6.6, 0.12, 0.14, 0, 0, 3.6, m='c-iron')]
    p.append(tube([(-3.3, 0, 4.6), (-1.6, 0, 5.6), (0, 0, 5.9), (1.6, 0, 5.6), (3.3, 0, 4.6)], 0.08, 4, 'c-iron', cap=False))
    p.append(place(cyl(0.6, 0.6, 0.14, 10, m='c-gold'), (0, 0.07, 6.1), (PI / 2, 0, 0)))
    return p

# ---------------------------------------------------------------------------------------------------------- Plaza Singapura
# Real: the mall at Dhoby Ghaut, white and grey panels with long bands of green glass and an orange trim. 50 by 30 by 18,
# its front (-Y) on Orchard Road; the roof is a pad (r 5.5 round the middle), so the plant on it keeps to the corners.
@model('plaza-sing')
def plaza_sing(lod):
    W, D, H = 50, 30, 18; p = [box(W, D, H, m='plaza-sing', top='c-concrete')]
    p += [box(16, 2.4, 14, 0, -D / 2 - 1.0, 0, m='glass-clear'), box(17, 3.6, 0.6, 0, -D / 2 - 1.4, 14, m='c-white'), box(W + 0.6, D + 0.6, 0.8, 0, 0, H - 0.3, m='c-white')]
    p += [box(W + 0.2, 0.4, 0.5, 0, -D / 2 - 0.1, 12.2, m='c-orange'), box(10, 0.5, 2.0, -16, -D / 2 - 0.3, 14.6, m='c-orange'), box(10, 0.5, 2.0, 16, -D / 2 - 0.3, 14.6, m='c-white')]
    p += [box(4.5, 1.2, 4, s * 9, -D / 2 - 0.6, 0, m='c-dark') for s in (-1, 1)]
    for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)): p.append(box(7, 5, 2.2, sx * 19, sy * 10, H, m='c-concrete', top='c-steel'))
    return p

# ---------------------------------------------------------------------------------------------------------- Mandarin Orchard
# Real: the hotel tower (1971) with its crown, a ring of arched gold-roofed pavilions round the top. 22 by 22 by 50; the
# roof is a pad (r 5 round the middle), so the crown is a band round the edge with spires on it, open in the middle.
@model('mandarin')
def mandarin(lod):
    W, H = 22, 50; p = [wall_ring(W, W, 0, 44, 'mandarin', 10, 10), box(W, W, 0.2, z=44, m='c-concrete')]
    p += [box(W + 0.6, W + 0.6, 1.2, z=7.0, m='c-cream'), box(16, 3.0, 0.5, 0, -W / 2 - 1.5, 6.0, m='c-gold'), box(8, 0.3, 5.8, 0, -W / 2 - 0.1, 0, m='c-dark')]
    for s in (-1, 1): p.append(cyl(0.3, 0.3, 6, 6, s * 7.5, -W / 2 - 2.7, 0, m='c-gold'))
    # the crown: a red arcaded drum from 44 to 49, a gold cornice, and twelve gold spires round the rim, the middle left open
    p += [wall_ring(W - 0.4, W - 0.4, 44, 5, mat('c-red'), 5), box(W + 1.2, W + 1.2, 0.8, z=49.0, m='c-gold')]
    for k in range(4):
        for j in range(3):
            t = (j - 1) * 7.0; x, y = [(t, -W / 2), (W / 2, t), (-t, W / 2), (-W / 2, -t)][k]
            p.append(prism([(-1.2, 0), (1.2, 0), (1.2, 2.6), (0, 4.2), (-1.2, 2.6)], 0.5, 'y' if k % 2 == 0 else 'x', x * 1.02, y * 1.02, 44.6, m='c-cream'))
    for k in range(12):
        a = k / 12 * 2 * PI + PI / 12; r = W / 2 * 1.05; x, y = max(-r, min(r, r * 1.42 * math.cos(a))), max(-r, min(r, r * 1.42 * math.sin(a)))
        p += [cyl(0.55, 0.0, 3.4, 6, x, y, 49.8, m='c-gold'), gem(0.32, x, y, 53.3, 'c-gold')]
    return p

# ---------------------------------------------------------------------------------------------------------- Tangs and the Marriott
# Real: Tangs (1982) and the Marriott Tang Plaza Hotel above it: a red-pillared store under a green glazed pagoda roof,
# and a slim cream tower crowned with a tiered green pagoda roof. A generated mesh (Hunyuan3D-2.1 from the Codex miniature
# painted-tangs.png), its street front turned to -Y and fitted to the podium's box (28 by 22) and 40 m, coloured from the
# painting. Its tower stands at the back left, as in the painting (and as the real one does to the store), not over the
# middle: the solids that fit it are in docs/skyline-chapters-notes/A-orchard.md.
TANGS = {'yaw': 90.0, 'box': (-14.0, 14.0, -11.0, 11.0), 'h': 40.0, 'cam_yaw': (-80, 80), 'cam_pitch': (6, 40), 'mat': 'tangs-paint', 'lod0': 9800, 'lod1': 3200,
         'twins': MIRRORS[:1], 'colour': lambda proj, seen, B, q, nq: np.clip(sat(gen_colour(proj, seen, B, COLOURS['c-cream'], (0.75, 0.88)), 1.08), 0, 1) ** 0.9}
@model('tangs', lods=True)
def tangs(lod):
    return gen_join([box(30, 24, 0.1, m='plaza')], gen_part('tangs', TANGS, lod), 'tangs' + ('-lod1' if lod else ''))

# ---------------------------------------------------------------------------------------------------------- Ngee Ann City
# Real: Ngee Ann City (1993, Takashimaya), a monumental block of red-brown granite with two towers rising from it, the
# civic plaza in front. Podium 60 by 30 by 14 and two towers 16 by 16 by 40 at x -15 and 15; their roofs are pads.
@model('ngee-ann')
def ngee_ann(lod):
    p = [box(60, 30, 14, m='ngee-ann', top='c-rose')]
    p += [box(61, 31, 1.0, z=13.6, m='c-rose'), box(18, 2.0, 11, 0, -15.6, 0, m='glass-clear'), box(19, 3.6, 0.8, 0, -16.6, 11, m='c-rose')]
    for s in (-1, 1): p += [box(3, 1.6, 13.4, s * 10.5, -15.6, 0, m='c-rose'), box(8, 0.4, 3.6, s * 22, -15.1, 0.4, m='c-dark')]
    for s in (-1, 1):
        x = s * 15; p += [box(16, 16, 40, x, 0, 0, m='ngee-ann', top='c-concrete'), box(16.8, 16.8, 0.8, x, 0, 26, m='c-rose'), box(16.8, 16.8, 1.0, x, 0, 39.4, m='c-rose')]
        for c in (-1, 1): p.append(box(1.4, 1.4, 26, x + c * 8.1, -8.1, 14, m='c-rose'))
        p.append(box(4, 4, 0.8, x + s * 4.5, 4.5, 40, m='c-steel'))   # roof plant, clear of the pad
    return p

# ---------------------------------------------------------------------------------------------------------- the Christmas tree
# The light-up's big tree in Ngee Ann City's civic plaza: a trunk and three fir tiers with ragged hems (the cone solids
# r 6 to 8 m, r 4 to 13, r 2 to 18), wrapped in the bulb garland tile (it glows at night, night/orchard/xmas-bulbs-lit),
# baubles, a spiral string of lights and the star on top (c-light: lit by day and night), on a planter with presents.
@model('xmas-tree', lods=True)
def xmas_tree(lod):
    p = [cyl(1.0, 0.8, 4, 8, m='bark'), cyl(7.0, 7.4, 1.0, 20 if lod == 0 else 10, m='c-ruby', cap='c-fir'), cyl(7.4, 7.4, 0.25, 20 if lod == 0 else 10, z=1.0, m='c-gold')]
    seg = 28 if lod == 0 else 14
    for k, (rb, rt, z0, z1) in enumerate(((6.6, 1.2, 2.0, 10.0), (4.8, 0.8, 7.6, 14.2), (3.0, 0.2, 12.6, 18.4))):
        bm = bmesh.new(); hem, mid, top = [], [], []
        for i in range(seg):
            a = i / seg * 2 * PI; r = rb * (1.0 if i % 2 == 0 else 0.88); dz = 0 if i % 2 == 0 else 0.45
            hem.append(bm.verts.new((r * math.cos(a), r * math.sin(a), z0 + dz)))
            rm = rb * 0.62; mid.append(bm.verts.new((rm * math.cos(a), rm * math.sin(a), z0 + (z1 - z0) * 0.42)))
        tip = bm.verts.new((0, 0, z1)); inner = [bm.verts.new((rb * 0.5 * math.cos(i / seg * 2 * PI), rb * 0.5 * math.sin(i / seg * 2 * PI), z0 + 0.6)) for i in range(seg)]
        for i in range(seg):
            j = (i + 1) % seg; bm.faces.new([hem[i], hem[j], mid[j], mid[i]]); bm.faces.new([mid[i], mid[j], tip]); bm.faces.new([hem[j], hem[i], inner[i], inner[j]])
        bm.faces.new(inner[::-1]); bm.normal_update(); p.append(fix_normals(obj_from_bm(bm, 'tier', 'xmas-bulbs')))
    # the baubles: red, gold and silver, round each tier's slope
    cols = ('c-ruby', 'c-gold', 'c-silver', 'c-emerald')
    n = 0
    for rb, z0, z1, cnt in ((6.6, 2.0, 10.0, 18), (4.8, 7.6, 14.2, 12), (3.0, 12.6, 18.4, 7)):
        for i in range(cnt if lod == 0 else cnt // 3):
            a = i * 2.39996 + rb; f = 0.15 + 0.6 * ((i * 0.618) % 1); z = z0 + (z1 - z0) * f; r = rb * (1 - f) * 1.02 + 0.25
            p.append(gem(0.55 if rb > 4 else 0.42, r * math.cos(a), r * math.sin(a), z, cols[n % 4])); n += 1
    if lod == 0:   # the spiral string of lights, round and up
        pts = []
        for i in range(64):
            t = i / 63; z = 2.6 + 15.2 * t; r = (6.4 if z < 10 else 4.6 if z < 14.2 else 2.8) * (1 - ((z - (2.0 if z < 10 else 7.6 if z < 14.2 else 12.6)) / (8 if z < 10 else 6.6 if z < 14.2 else 5.8))) * 0.95 + 0.35
            a = t * 2 * PI * 4.5; pts.append((r * math.cos(a), r * math.sin(a), z))
        p.append(tube(pts, 0.11, 4, 'c-light'))
    # the star, facing the road (-Y) and the other way too, and the presents round the planter
    p += [star(2.0, 0.5, 0, 0, 18.0 + 2.0, 'c-light'), place(star(2.0, 0.5, 0, 0, 0, 'c-light'), (0, 0, 20.0), (0, 0, PI / 2))]
    for i, (a, s, c) in enumerate(((0.3, 1.1, 'c-red'), (1.4, 0.8, 'c-teal'), (2.3, 1.3, 'c-gold'), (3.6, 0.9, 'c-pink'), (4.6, 1.2, 'c-blue'), (5.5, 0.9, 'c-red'))):
        if lod and i % 2: continue
        x, y = 5.6 * math.cos(a), 5.6 * math.sin(a); p += [box(s * 1.4, s * 1.4, s, x, y, 1.25, m=c), box(s * 1.45, 0.18, s + 0.02, x, y, 1.25, m='c-white' if c != 'c-gold' else 'c-red')]
    return p

# ---------------------------------------------------------------------------------------------------------- Wisma Atria, Paragon
# Wisma Atria: the blue glass front bowing out to the road (30 by 24 by 12, the roof a pad). Paragon: cream stone with a
# bronze grid and a glass crown (30 by 24 by 24). Both front -Y (the data turns them to face the road).
def bowed(W, yb, yf, bow, H, m, seg=10):
    """a block from its straight back (y yb) to its front (y yf), which bows out (-Y) by `bow` at the middle"""
    plan = [(-W / 2, yb), (W / 2, yb)] + [(W / 2 - W * i / seg, yf - bow * math.sin(PI * i / seg)) for i in range(seg + 1)]
    return prism(plan, H, 'z', m=m, caps='c-concrete')
@model('wisma')
def wisma(lod):
    W, D, H = 30, 24, 12; p = [bowed(W, D / 2, -D / 2 + 2, 2.0, H, 'wisma-blue')]
    p += [box(W + 0.4, D - 1.6, 0.6, 0, -0.2, H - 0.3, m='c-white'), box(12, 2.6, 0.4, 0, -D / 2 - 1.6, 4.6, m='c-white'), box(10, 0.4, 4.4, 0, -D / 2 - 0.4, 0, m='c-dark')]
    for s in (-1, 1): p.append(box(1.0, D - 2, H + 0.2, s * (W / 2 - 0.5), 0, 0, m='c-white'))
    return p
@model('paragon')
def paragon(lod):
    W, D, H = 30, 24, 24; p = [box(W, D, 20, m='paragon', top='c-concrete'), box(W - 2, D - 2, 4, 0, 0, 20, m='glass-clear', top='c-concrete')]
    p += [box(W + 0.4, D + 0.4, 0.5, 0, 0, 19.7, m='c-gold'), box(W + 0.2, D + 0.2, 0.4, 0, 0, H - 0.4, m='c-cream')]
    p += [box(14, 3.2, 0.5, 0, -D / 2 - 1.5, 5.0, m='c-gold'), box(12, 0.4, 5, 0, -D / 2 - 0.1, 0, m='c-dark')]
    for s in (-1, 1): p.append(cyl(0.25, 0.25, 5.0, 6, s * 6.5, -D / 2 - 2.8, 0, m='c-gold'))
    return p

# ---------------------------------------------------------------------------------------------------------- ION Orchard
# Real: ION Orchard (2009): a podium whose street front is a sweeping curved wall of glass and a vast LED media facade under
# a wavy metal canopy, and the slim Orchard Residences tower (56 storeys) rising behind it. Podium 56 by 34 by 14 (its
# roof a pad at x 15), its front (-Y) bowing out to 17; the tower r 9 to 70 at (-13, 5), a token on its top.
@model('ion', lods=True)
def ion(lod):
    seg = 16 if lod == 0 else 8; W, D = 56, 34
    front = [(W / 2 - W * i / seg, -(13 + 4 * math.sin(PI * i / seg))) for i in range(seg + 1)]
    plan = [(-W / 2, D / 2), (W / 2, D / 2)] + front
    p = [prism(plan, 14, 'z', m='ion-led', caps='c-concrete')]
    # the canopy: a wavy metal brim along the top of the front, and the glass ground floor's dark band
    bm = bmesh.new(); a, b = [], []
    for i, (x, y) in enumerate(front):
        z = 13.4 + (0.6 * math.sin(i * 1.3) if lod == 0 else 0); out = 2.2
        a.append(bm.verts.new((x, y + 0.4, z))); b.append(bm.verts.new((x, y - out, z + 0.5)))
    a2 = [bm.verts.new(v.co + Vector((0, 0, 0.6))) for v in a]; b2 = [bm.verts.new(v.co + Vector((0, 0, 0.6))) for v in b]
    for i in range(len(front) - 1):
        bm.faces.new([a[i], a[i + 1], b[i + 1], b[i]]); bm.faces.new([a2[i], b2[i], b2[i + 1], a2[i + 1]]); bm.faces.new([b[i], b[i + 1], b2[i + 1], b2[i]])
    bm.normal_update(); p.append(fix_normals(obj_from_bm(bm, 'canopy', 'c-silver')))
    p.append(prism([(x, y - 0.15) for x, y in front] + [(x, y + 0.6) for x, y in front[::-1]], 2.2, 'z', m='c-dark'))
    # the tower: a glass drum with a slab ledge every floor (the tile), a ribbed crown, a flat top (the token above it)
    cs = 24 if lod == 0 else 12; tw = mat('glass-d', uv='cyl'); tw['cx'], tw['cy'] = -13.0, 5.0
    p += [cyl(9.0, 8.6, 66, cs, -13, 5, 0, m=tw, cap='c-concrete'), cyl(9.3, 9.3, 1.0, cs, -13, 5, 14, m='c-steel'), cyl(8.8, 8.0, 4.0, cs, -13, 5, 66, m='c-silver', cap='c-concrete')]
    if lod == 0:
        for k in range(12):
            an = k / 12 * 2 * PI; p.append(box(0.5, 0.5, 9, -13 + 8.9 * math.cos(an), 5 + 8.9 * math.sin(an), 61, m='c-silver'))
        for x in (-18, -6, 6, 18): p.append(box(5, 1.2, 4, x, -15.0 - 2.6 * math.sin(PI * (x + 28) / 56), 0, m='glass-clear'))
    return p

# ---------------------------------------------------------------------------------------------------------- Newton Food Centre
# Real: the open-air hawker centre by the Newton circus, stalls under a big pitched roof on columns, tables in the middle.
# 40 by 22 by 6; the roof's flat top (30 by 10 at 6 m) holds the pad (r 5 round the middle), its slopes down to the eaves.
@model('newton')
def newton(lod):
    W, D = 40, 22; p = []
    for x in (-18, -9, 0, 9, 18):
        for y in (-9.5, 9.5): p.append(box(0.6, 0.6, 4.4, x, y, 0, m='c-concrete'))
    # the roof: a hip from the eaves (4.4) to the flat top (6.0), the hawker roof tile, and a white fascia
    e, t = (W / 2 + 1.2, D / 2 + 1.2), (15, 5)
    pts = [(-e[0], -e[1], 4.4), (e[0], -e[1], 4.4), (e[0], e[1], 4.4), (-e[0], e[1], 4.4), (-t[0], -t[1], 6.0), (t[0], -t[1], 6.0), (t[0], t[1], 6.0), (-t[0], t[1], 6.0)]
    p.append(fix_normals(poly(pts, [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7], [3, 2, 1, 0]], 'hawker-roof')))
    p.append(box(2 * e[0] + 0.2, 2 * e[1] + 0.2, 0.4, 0, 0, 4.0, m='c-white'))
    # the stalls round three sides, each with a blank coloured signboard, and the tables in the middle
    cols = ('c-red', 'c-yellow', 'c-teal', 'c-orange', 'c-blue', 'c-pink')
    for i in range(8):
        x = -15.75 + i * 4.5; c = cols[i % 6]
        p += [box(4.2, 3.2, 2.6, x, 8.6, 0, m='c-cream', top='c-concrete'), box(4.2, 0.2, 0.7, x, 6.9, 2.7, m=c)]
    for s in (-1, 1): p += [box(3.2, 4.2, 2.6, s * 17.6, 0, 0, m='c-cream', top='c-concrete'), box(0.2, 4.2, 0.7, s * 15.9, 0, 2.7, m=cols[(s + 1) % 6])]
    if lod == 0:
        for x in (-10, -4, 2, 8):
            for y in (-5, 1): p.append(cyl(0.7, 0.55, 0.83, 6, x, y, 0, m='c-white'))   # a round table, its pedestal tapered in
    p.append(box(W + 3, D + 3, 0.1, m='plaza'))
    return p

# ---------------------------------------------------------------------------------------------------------- the light-up arch
# One of the eight arches over Orchard Road for the Christmas light-up: two poles wrapped in the bulb garland (the data's
# leg solids, r 0.8 to 12 m, at 9 m either side of the road's middle, along Y here), a garland arch to 14 m, a gold frame
# inside it, bulbs (c-light, glowing) along it and a star medallion at its crown, facing along the road (X).
@model('light-arch')
def light_arch(lod):
    p = []
    for s in (-1, 1):
        p += [cyl(0.8, 0.8, 10.5, 8, 0, s * 9, 0, m='xmas-bulbs'), cyl(1.1, 1.1, 0.6, 8, 0, s * 9, 0, m='c-gold')]
    pts = []
    for i in range(19):
        t = i / 18; a = PI * t; y = -9 * math.cos(a); z = 10.4 + 3.6 * math.sin(a) ** 0.8; pts.append((0, y, z))
    p.append(tube(pts, 0.75, 6, 'xmas-bulbs', cap=False))
    inner = [(0, y * 0.86, 10.4 + (z - 10.4) * 0.72 - 0.9) for _, y, z in pts]
    p.append(tube(inner, 0.14, 4, 'c-gold', cap=False))
    for i in range(1, 18, 2):   # bulbs hanging between the two
        _, y, z = pts[i]; p.append(gem(0.32, 0, y * 0.93, z - 1.25, 'c-light'))
    for s in (-1, 1):   # a red bow at each shoulder
        p += [place(cyl(0.9, 0.2, 0.9, 6, m='c-ruby'), (0, s * 8.6, 10.6), (0, PI / 2, 0)), place(cyl(0.9, 0.2, 0.9, 6, m='c-ruby'), (0, s * 8.6, 10.6), (0, -PI / 2, 0))]
    p.append(star(2.2, 0.4, 0, 0, 14.2, 'c-light', axis='x'))
    return p

# ---------------------------------------------------------------------------------------------------------- stats, renders, export
stats = {}
for name, o in MODELS.items():
    vs = [o.matrix_world @ v.co for v in o.data.vertices]; mn = Vector([min(v[i] for v in vs) for i in range(3)]); mx = Vector([max(v[i] for v in vs) for i in range(3)])
    stats[name] = {'tris': tris(o), 'mats': sorted({s.material.name for s in o.material_slots}),
                   'three_min': [round(mn.x, 2), round(mn.z, 2), round(-mx.y, 2)], 'three_max': [round(mx.x, 2), round(mx.z, 2), round(-mn.y, 2)]}
    print('STAT', name, json.dumps(stats[name]), flush=True)
print('TOTAL', sum(s['tris'] for s in stats.values()), 'LOD0', sum(s['tris'] for n, s in stats.items() if not n.endswith('-lod1')))
if RENDERS:
    os.makedirs(RENDERS, exist_ok=True); json.dump(stats, open(os.path.join(RENDERS, 'stats.json'), 'w'), indent=1)
    SC.render.engine = 'BLENDER_EEVEE'; SC.view_settings.view_transform = 'Standard'; SC.render.resolution_x = 560; SC.render.resolution_y = 440
    wd = bpy.data.worlds.new('w'); wd.use_nodes = True; wd.node_tree.nodes['Background'].inputs[0].default_value = (0.62, 0.78, 0.92, 1); wd.node_tree.nodes['Background'].inputs[1].default_value = 0.9; SC.world = wd
    sun = link(bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))); sun.data.energy = 3.2; sun.rotation_euler = (0.75, 0.2, -0.6)
    cam = link(bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))); SC.camera = cam; cam.data.lens = 40; cam.data.clip_end = 3000
    for name, o in MODELS.items():
        for ob in SC.objects:
            if ob.type == 'MESH': ob.hide_render = ob != o
        s = stats[name]; mn, mx = Vector(s['three_min']), Vector(s['three_max']); size = max((mx - mn).length, 2)
        c = Vector(((mn.x + mx.x) / 2, -(mn.z + mx.z) / 2, (mn.y + mx.y) / 2))
        for k, d in enumerate(((0.75, -1.0, 0.5), (-0.9, 0.7, 0.45))):
            cam.location = c + Vector(d).normalized() * size * 1.15; cam.rotation_euler = (c - cam.location).to_track_quat('-Z', 'Y').to_euler()
            SC.render.filepath = os.path.join(RENDERS, f'{name}-{k}.png'); bpy.ops.render.render(write_still=True)
# the glb: Orchard's and the shared tiles stay out (the scene loads them by material name), the baked albedos go in
for m in bpy.data.materials:
    if m.name in COLOURS or m.name in EMBED or not m.use_nodes: continue
    for n in [n for n in m.node_tree.nodes if n.type == 'TEX_IMAGE']: m.node_tree.nodes.remove(n)
    m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (1, 1, 1, 1)
for ob in SC.objects: ob.hide_render = False
for o in MODELS.values(): o.location = (0, 0, 0)
sel(list(MODELS.values()))
path = os.path.join(OUT, 'orchard.glb' if not ONLY else 'orchard-only.glb')
bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=False, export_animations=False,
                          export_image_format='WEBP', export_meshopt_compression_enable=True, export_yup=True)
print('EXPORTED', path, os.path.getsize(path))
