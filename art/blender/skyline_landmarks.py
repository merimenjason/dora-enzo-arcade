# Skyline Guardians, landmarks round: high-quality stylised models of Singapore's icons, drop-in replacements for the
# districts round's landmark nodes (art/blender/skyline_city.py). Each landmark is its own meshopt glb in
# public/art/skyline/hd/, with the same node names as before plus a '<name>-lod1' at about a third of the triangles:
#   merlion.glb       merlion, merlion-lod1, merlion-spout        (sculpted, baked albedo + normal map, embedded)
#   mbs.glb           mbs, mbs-lod1
#   esplanade.glb     esplanade-dome (spikes as geometry), esplanade-dome-lod1 (a smooth shell, the spikes baked in)
#   helix.glb         helix, helix-lod1
#   artscience.glb    artscience, artscience-lod1
#   fullerton.glb     fullerton, fullerton-lod1
#   buddha-tooth.glb  buddha-tooth, buddha-tooth-lod1
#   mariamman.glb     mariamman, mariamman-lod1
#   flyer.glb         flyer (child flyer-wheel), flyer-lod1 (child flyer-wheel-lod1), flyer-terminal, flyer-terminal-lod1
#   stadium.glb       stadium, stadium-lod1
#
#   blender -b -P art/blender/skyline_landmarks.py -- [--src DIR] [--out public/art/skyline/hd] [--only merlion,mbs]
#                                                     [--sheets DIR] [--fast]
# --src     the Codex paintings (<name>.png, see docs/skyline-landmarks.md); they are turned into 1024 webp tiles in --out
#           when the webp is missing. Defaults to $SKYLINE_LANDMARKS_SRC.
# --sheets  renders every landmark, new and old, from the re-imported glbs, from six views (four turntable angles, one at
#           game distance, 120 m, and one from the chase camera close up), into DIR/renders/, with check.json.
# --fast    lower bake samples and a coarser sculpt, for quick looks.
# Every glb is loaded back after export and checked: it decodes, every mesh has UVs, the node names and materials are
# as the contract says; the report is printed (CHECK ...) and written to the sheets folder as check.json when --sheets is given.
#
# Contract with the scene (lib/skyline-city.ts swaps every material for its toon one by name), as skyline_city.py, plus:
# - Each model is one node, its origin the middle of its base, its front facing +z in three.js (-Y in Blender), metres.
# - A material named hd-<tex> carries no image: the scene loads hd/<tex>.webp (in public/art/skyline/) with
#   RepeatWrapping and repeat (1, 1), the UVs being in tile units like every other tile.
# - hd-merlion and hd-esplanade carry their baked albedo (ambient occlusion and cavity already multiplied in, so it reads
#   with the base colour map alone) and a tangent-space normal map, embedded as webp.
# - Other names (c-*, glass-clear, c-water, c-light, palm, plaza, steel, stadium, skypark-top, gopuram) mean what they
#   mean in skyline_city.py, with the same colours, since the scene caches one material per name across every glb.
import bpy, bmesh, math, os, sys, json, random, time
from mathutils import Vector, Matrix, noise
import numpy as np
A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def arg(k, d=None): return A[A.index(k) + 1] if k in A else d
HERE = os.path.dirname(os.path.abspath(__file__)); TEX = os.path.normpath(os.path.join(HERE, '..', '..', 'public', 'art', 'skyline'))
OUT = arg('--out', os.path.join(TEX, 'hd')); SRC = arg('--src', os.environ.get('SKYLINE_LANDMARKS_SRC')); SHEETS = arg('--sheets')
ONLY = set(arg('--only', '').split(',')) - {''}; FAST = '--fast' in A
PI = math.pi
os.makedirs(OUT, exist_ok=True)
def reset():
    global C, SC
    bpy.ops.wm.read_factory_settings(use_empty=True); C = bpy.context; SC = C.scene
reset()

# ---------------------------------------------------------------------------------------------------------- textures
# the Codex tiles (prompts in docs/skyline-landmarks.md): name -> tile size in metres (width, height)
HD = {'mbs-glass': (11, 11), 'esplanade-glass': (3.2, 3.2), 'frp': (7, 7), 'fullerton-wall': (2.4, 5.0), 'temple-wall': (8, 4.6), 'temple-roof': (4, 4),
      'merlion-concrete': (1.6, 1.6), 'merlion-mosaic': (1.17, 1.2), 'merlion-granite': (3.1, 1.67)}
# every tile lives in hd/; the merlion-* tiles (concrete, mosaic, granite) are only the bake's sources (the Merlion's own albedo is baked from them), kept so
# the script reruns without the Codex folder
GRADE = {'mbs-glass': (0.5, 1.12)}   # MBS's glass is a pale blue-grey, the painting came out teal
def textures():
    for n in HD:
        dst = tex_path('hd-' + n)
        if os.path.exists(dst): continue
        if not SRC: raise SystemExit(f'{dst} is missing: pass --src with the Codex paintings')
        im = bpy.data.images.load(os.path.join(SRC, n + '.png')); im.scale(1024, 1024)
        if n in GRADE:   # a colour grade on the painting: (saturation, gain)
            sat, gain = GRADE[n]; px = np.array(im.pixels[:], dtype=np.float32).reshape(-1, 4); g = px[:, :3].mean(1, keepdims=True)
            px[:, :3] = np.clip((g + (px[:, :3] - g) * sat) * gain, 0, 1); im.pixels.foreach_set(px.ravel())
        im.filepath_raw = dst; im.file_format = 'WEBP'; im.save(quality=90); bpy.data.images.remove(im)
        print('TEXTURE', n)
def tex_path(n):
    if n.startswith('hd-') and n[3:] in HD: return os.path.join(OUT, n[3:] + '.webp')
    return os.path.join(TEX, n + '.webp')
textures()

# ---------------------------------------------------------------------------------------------------------- materials
COLOURS = {
    'c-white': (0.95, 0.94, 0.9), 'c-cream': (0.96, 0.89, 0.76), 'c-dark': (0.12, 0.14, 0.17), 'c-glass': (0.32, 0.52, 0.62), 'c-gold': (0.95, 0.7, 0.22),
    'c-red': (0.75, 0.13, 0.1), 'c-concrete': (0.74, 0.73, 0.7), 'c-steel': (0.8, 0.83, 0.87), 'c-leaf': (0.2, 0.42, 0.16), 'c-water': (0.78, 0.93, 1.0),
    'c-light': (1.0, 0.93, 0.62), 'c-pink': (0.95, 0.55, 0.62), 'c-blue': (0.22, 0.42, 0.78), 'c-yellow': (0.98, 0.82, 0.25), 'c-teal': (0.12, 0.62, 0.6),
    'c-granite': (0.55, 0.53, 0.5), 'c-orange': (0.98, 0.52, 0.12), 'c-purple': (0.48, 0.2, 0.62), 'glass-clear': (0.7, 0.88, 0.95),
    # new this round (names the districts glbs don't use, so the scene's per-name cache can't mix them up)
    'c-alu': (0.64, 0.65, 0.66), 'c-charcoal': (0.2, 0.2, 0.22), 'c-pitch': (0.3, 0.6, 0.28), 'c-seat': (0.78, 0.2, 0.22), 'c-ivory': (0.93, 0.9, 0.84),
    'c-hull': (0.88, 0.89, 0.9), 'c-glow': (1.0, 0.78, 0.45), 'c-louvre': (0.42, 0.45, 0.5), 'c-jet': (0.9, 0.97, 1.0),
}
TILE = {'plaza': (6, 6), 'steel': (6, 2), 'stadium': (14, 14), 'grass': (6, 6), 'stone': (3, 3), 'lotus': (8, 10)}
TILE.update({'hd-' + k: v for k, v in HD.items()})
EMBED = {'gopuram', 'hd-merlion', 'hd-esplanade'}
MATS = {}
def mat(name, uv='box', axis='y'):
    """a material named for its texture or colour; uv: box (tiles), fit (a painting once over the faces), keep (set by hand)"""
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = 0.6; m['uv'] = uv; m['axis'] = axis
    if name in COLOURS:
        b.inputs['Base Color'].default_value = (*COLOURS[name], 1)
        if name in ('glass-clear', 'c-water'):
            b.inputs['Alpha'].default_value = 0.35 if name == 'glass-clear' else 0.7; m.surface_render_method = 'BLENDED'
        if name == 'c-light':
            b.inputs['Emission Color'].default_value = (*COLOURS[name], 1); b.inputs['Emission Strength'].default_value = 2.5
    elif name in ('hd-merlion', 'hd-esplanade'):
        pass   # the bake fills these in
    else:
        im = bpy.data.images.load(tex_path(name), check_existing=True); t = nt.nodes.new('ShaderNodeTexImage'); t.image = im
        nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
        if name == 'palm':
            nt.links.new(t.outputs['Alpha'], b.inputs['Alpha']); m.surface_render_method = 'DITHERED'; m.use_backface_culling = False
    MATS[name] = m; return m

# ---------------------------------------------------------------------------------------------------------- geometry
def link(o): SC.collection.objects.link(o); return o
def obj_from_bm(bm, name, m):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = link(bpy.data.objects.new(name, me))
    for mm in (m if isinstance(m, (list, tuple)) else [m]): me.materials.append(mat(mm) if isinstance(mm, str) else mm)
    return o
def box(sx, sy, sz, x=0, y=0, z=0, m='c-white', top=None, bottom=None):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = Vector((v.co.x * sx + x, v.co.y * sy + y, v.co.z * sz + z + sz / 2))
    ms = [m] + ([top] if top else []) + ([bottom] if bottom else [])
    for f in bm.faces:
        if top and f.normal.z > 0.9: f.material_index = 1
        elif bottom and f.normal.z < -0.9: f.material_index = ms.index(bottom)
    return obj_from_bm(bm, 'box', ms)
def cyl(r1, r2, h, seg=12, x=0, y=0, z=0, m='c-white', cap=None, caps=True):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=caps, cap_tris=False, segments=seg, radius1=r1, radius2=r2, depth=h)
    bmesh.ops.translate(bm, verts=bm.verts, vec=(x, y, z + h / 2))
    if cap:
        for f in bm.faces:
            if abs(f.normal.z) > 0.9: f.material_index = 1
    return obj_from_bm(bm, 'cyl', [m] + ([cap] if cap else []))
def poly(pts, faces, m='c-white'):
    bm = bmesh.new(); vs = [bm.verts.new(p) for p in pts]
    for f in faces: bm.faces.new([vs[i] for i in f])
    bm.normal_update(); return obj_from_bm(bm, 'poly', m)
def fix_normals(o):
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); return o
def prism(profile, length, axis='x', x=0, y=0, z=0, m='c-white', caps=None):
    """a 2D profile [(a, b)] extruded `length` along axis (x: profile in Y-Z, y: profile in X-Z), centred"""
    n = len(profile); pts = []
    for s in (-length / 2, length / 2):
        for a, b in profile: pts.append((s + x, a + y, b + z) if axis == 'x' else (a + x, s + y, b + z))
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
def place(o, loc=(0, 0, 0), rot=(0, 0, 0), scale=None):
    o.location = Vector(loc) + o.location; o.rotation_euler = rot
    if scale: o.scale = scale
    return o
def sel(objs, active=None):
    for s in list(bpy.context.selected_objects): s.select_set(False)
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = active or objs[0]
def apply(o):
    sel([o]); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); return o

def frames(P, hint=None):
    """tangent, normal and binormal along a polyline: parallel transport, or the normal taken from hint(i) if given"""
    n = len(P); T = []
    for i in range(n): T.append((P[min(i + 1, n - 1)] - P[max(i - 1, 0)]).normalized())
    N = []
    for i in range(n):
        if hint is not None:
            h = Vector(hint(i)); v = (h - T[i] * h.dot(T[i]))
            N.append(v.normalized() if v.length > 1e-6 else (N[-1] if N else Vector((0, 0, 1))))
        elif i == 0:
            a = Vector((0, 0, 1)) if abs(T[0].z) < 0.9 else Vector((1, 0, 0)); N.append((a - T[0] * a.dot(T[0])).normalized())
        else:
            v = N[-1] - T[i] * N[-1].dot(T[i]); N.append(v.normalized())
    return T, N, [t.cross(nn) for t, nn in zip(T, N)]
def sweep(P, R, seg=8, m='c-white', hint=None, cap=True, mod=None, name='sweep', uvs=None):
    """a tube along P with an elliptic section R[i] = (half-width along the binormal, half-thickness along the normal);
    mod(i, k, a) -> radius factor (grooves, scales), uvs(i, k) -> (u, v) for hand-set UVs"""
    P = [Vector(p) for p in P]; T, N, B = frames(P, hint); bm = bmesh.new(); rings = []
    for i, p in enumerate(P):
        w, t = R[i]; ring = []
        for k in range(seg):
            a = k / seg * 2 * PI; f = mod(i, k, a) if mod else 1.0
            ring.append(bm.verts.new(p + (B[i] * math.cos(a) * w + N[i] * math.sin(a) * t) * f))
        rings.append(ring)
    for i in range(len(rings) - 1):
        for k in range(seg): bm.faces.new([rings[i][k], rings[i][(k + 1) % seg], rings[i + 1][(k + 1) % seg], rings[i + 1][k]])
    if cap:
        for ring, rev in ((rings[0], True), (rings[-1], False)):
            c = bm.verts.new(sum((v.co for v in ring), Vector()) / len(ring))
            for k in range(seg): bm.faces.new([ring[k], ring[(k + 1) % seg], c][::-1] if rev else [ring[k], ring[(k + 1) % seg], c])
    if uvs:
        lay = bm.loops.layers.uv.verify(); idx = {}
        for i, ring in enumerate(rings):
            for k, v in enumerate(ring): idx[v] = (i, k)
        for f in bm.faces:
            ks = [idx[l.vert][1] for l in f.loops if l.vert in idx]
            for l in f.loops:
                if l.vert in idx:
                    i, k = idx[l.vert]
                    if k == 0 and max(ks, default=0) == seg - 1: k = seg
                    l[lay].uv = uvs(i, k)
    bm.normal_update(); o = obj_from_bm(bm, name, m); return fix_normals(o)
def tube(pts, r, seg=6, m='c-steel', closed=False, cap=True):
    """a round tube along pts (r a number or a list per point)"""
    P = [Vector(p) for p in pts]
    if closed: P = P + [P[0]]
    rr = r if isinstance(r, (list, tuple)) else [r] * len(P)
    o = sweep(P, [(q, q) for q in rr], seg, m, cap=cap and not closed, name='tube')
    if closed:
        bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bm.to_mesh(o.data); bm.free()
    return o
def smooth_path(pts, n=8):
    """a Catmull-Rom curve through pts, n points per span"""
    P = [Vector(p) for p in pts]; out = []
    for i in range(len(P) - 1):
        p0, p1, p2, p3 = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
        for j in range(n):
            t = j / n; t2, t3 = t * t, t * t * t
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
    out.append(P[-1]); return out
def lerp_list(vals, m):
    """vals (one per control point) spread over m samples"""
    out = []
    for j in range(m):
        u = j / (m - 1) * (len(vals) - 1); i = min(int(u), len(vals) - 2); f = u - i
        a, b = vals[i], vals[i + 1]
        out.append(tuple(x + (y - x) * f for x, y in zip(a, b)) if isinstance(a, tuple) else a + (b - a) * f)
    return out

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
    """UVs from each face's material: tiles in metres (box), the painting fitted once (fit), or as built (keep)"""
    me = o.data; bm = bmesh.new(); bm.from_mesh(me); lay = bm.loops.layers.uv.verify(); mats = me.materials; ext = {}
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
                a0, a1 = (-e[1], -e[0]) if ax == 'x' else (e[0], e[1])
                l[lay].uv = ((a - a0) / max(1e-6, a1 - a0), (b - e[2]) / max(1e-6, e[3] - e[2]))
                if ax == 'y' and n.y > 0: l[lay].uv.x = 1 - l[lay].uv.x
        else:
            ax = max(range(3), key=lambda i: abs(n[i]))
            for l in f.loops:
                c = l.vert.co
                if ax == 2: l[lay].uv = (c.x / tw, c.y / th)
                elif ax == 0: l[lay].uv = ((c.y if n.x > 0 else -c.y) / tw, c.z / th)
                else: l[lay].uv = ((-c.x if n.y > 0 else c.x) / tw, c.z / th)
    bm.to_mesh(me); bm.free()
def turn(objs, ang=-PI / 2):
    """built facing +X, turned to face -Y (three.js +z) like every model, about the origin"""
    for o in objs:
        apply(o); o.data.transform(Matrix.Rotation(ang, 4, 'Z'))
    return objs
def tris(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)

MODELS = {}   # node name -> (glb file, object)
def model(file, *names):
    """registers a builder: fn(lod) returns a list of parts (joined) or a finished object"""
    def deco(fn):
        if ONLY and file not in ONLY: return fn
        for lod, name in ((0, names[0]), (1, names[0] + '-lod1')):
            t0 = time.time(); parts = fn(lod)
            o = join(parts, name, getattr(fn, 'smooth', False)) if isinstance(parts, list) else parts
            o.name = name; MODELS[name] = (file, o); print('BUILT', name, tris(o), f'{time.time() - t0:.1f}s', flush=True)
        return fn
    return deco
def smooth(fn): fn.smooth = True; return fn

# ---------------------------------------------------------------------------------------------------------- sculpt and bake
def remesh(o, voxel, smooth_iter=0):
    sel([o]); m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel; m.adaptivity = 0; m.use_smooth_shade = True
    bpy.ops.object.modifier_apply(modifier='r')
    if smooth_iter:
        m = o.modifiers.new('s', 'SMOOTH'); m.factor = 0.5; m.iterations = smooth_iter; bpy.ops.object.modifier_apply(modifier='s')
    return o
def carve(o, cutters):
    """boolean difference of each cutter from o (cutters deleted after)"""
    for c in cutters:
        apply(c); sel([o]); m = o.modifiers.new('b', 'BOOLEAN'); m.operation = 'DIFFERENCE'; m.object = c; m.solver = 'MANIFOLD' if 'MANIFOLD' in [i.identifier for i in m.bl_rna.properties['solver'].enum_items] else 'EXACT'
        bpy.ops.object.modifier_apply(modifier='b'); bpy.data.objects.remove(c)
    return o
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
def bake_maps(hi, lo, name, size=1024, extrude=0.08, ray=0.25, ao_dist=0.6, cavity=(0.8, 1.1), ao_floor=0.45, cool=None):
    """bakes hi onto lo's UVs: base colour x ambient occlusion x cavity (pointiness) into one albedo, and a tangent-space
    normal map. lo gets the material `name` with both, which the glb export embeds as webp."""
    SC.render.engine = 'CYCLES'; SC.cycles.device = 'CPU'; SC.cycles.samples = 16 if FAST else 64; SC.render.bake.margin = 8
    SC.world = SC.world or bpy.data.worlds.new('w'); SC.world.light_settings.distance = ao_dist
    m = mat(name); nt = m.node_tree; b = nt.nodes['Principled BSDF']
    ims = {}
    for k, cs in (('albedo', 'sRGB'), ('normal', 'Non-Color'), ('ao', 'Non-Color'), ('cav', 'Non-Color')):
        im = bpy.data.images.new(f'{name}-{k}', size, size, alpha=False, float_buffer=k != 'albedo'); im.colorspace_settings.name = cs; ims[k] = im
    lo.data.materials.clear(); lo.data.materials.append(m)
    t = nt.nodes.new('ShaderNodeTexImage'); t.name = 'bake'
    def run(kind, key, **kw):
        t.image = ims[key]; nt.nodes.active = t; sel([hi, lo], lo)
        bpy.ops.object.bake(type=kind, use_selected_to_active=True, cage_extrusion=extrude, max_ray_distance=ray, margin=8, **kw)
    t0 = time.time()
    run('DIFFUSE', 'albedo', pass_filter={'COLOR'}); run('NORMAL', 'normal', normal_space='TANGENT'); run('AO', 'ao'); run('EMIT', 'cav')
    print('BAKED', name, f'{time.time() - t0:.0f}s', flush=True)
    al, ao, cv = img_np(ims['albedo']), img_np(ims['ao'])[..., :1], img_np(ims['cav'])[..., :1]
    lo_, hi_ = np.percentile(cv, 4), np.percentile(cv, 96); cvn = np.clip((cv - lo_) / max(1e-4, hi_ - lo_), 0, 1)
    shade = (ao_floor + (1 - ao_floor) * ao) * (cavity[0] + (cavity[1] - cavity[0]) * cvn)
    if cool: shade = np.concatenate([shade ** c for c in cool], axis=-1)   # per-channel exponents: the occlusion goes cool, not grey
    out = al.copy(); out[..., :3] = np.clip(al[..., :3] * shade, 0, 1); ims['albedo'].pixels.foreach_set(out.ravel())
    nt.nodes.remove(t)
    ta = nt.nodes.new('ShaderNodeTexImage'); ta.image = ims['albedo']; nt.links.new(ta.outputs['Color'], b.inputs['Base Color'])
    tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = ims['normal']; nm = nt.nodes.new('ShaderNodeNormalMap')
    nt.links.new(tn.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    # pack the two shipped maps (8-bit), drop the working ones
    for k in ('albedo', 'normal'):
        im = ims[k]; im.file_format = 'PNG'
        if k == 'normal':
            px = img_np(im); im8 = bpy.data.images.new(f'{name}-normal8', size, size, alpha=False); im8.colorspace_settings.name = 'Non-Color'
            im8.pixels.foreach_set(px.ravel()); tn.image = im8; bpy.data.images.remove(im); ims[k] = im8
        ims[k].pack()
    for k in ('ao', 'cav'): bpy.data.images.remove(ims[k])
    SC.render.engine = 'BLENDER_EEVEE'
    return m
def bake_material(base_rgb_fn):
    """the high-poly's material for the bake: base colour from base_rgb_fn(nodes, links) -> socket, pointiness as emission"""
    m = bpy.data.materials.new('hi'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    nt.links.new(base_rgb_fn(nt.nodes, nt.links), b.inputs['Base Color'])
    g = nt.nodes.new('ShaderNodeNewGeometry'); nt.links.new(g.outputs['Pointiness'], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 1.0
    return m

# ---------------------------------------------------------------------------------------------------------- the Merlion
# Real: 8.6 m tall, cement-fibre (Lim Nang Seng, 1972), at Merlion Park since 2002. An upright column: a lion's head in a
# hood of straight fluted locks that falls in stepped tiers to the chest, the mouth wide open with the jet; a fish body of
# big fan-shaped scales below, the tail rising up the front with its fin curling into a spiral on each flank and a pair of
# fins raised under the chin; it stands on a wave base of blue glazed mosaic stripes on a grey granite pedestal.
# Here it fits the engine's solid, a cylinder r 3 and 10 high: the pedestal r 2.95 and 1.25 m high, the waves up to about
# 2.1 m, then the statue's 8.6 m to the crown at 10.7 (as before). Built facing +X in metres, turned to -Y at the end.
MER_H, MER_R, MER_PED = 10.7, 2.95, 1.25
MERLION_K = [1.0]
# the face is modelled at the hood's scale, then pushed forward and enlarged with FACE_T: on the statue the face is big
# and its muzzle stands well out in front of the hood
FACE_T = Matrix.Translation((0.24, 0, -0.04)) @ Matrix.Translation((0.7, 0, 9.3)) @ Matrix.Scale(1.14, 4) @ Matrix.Translation((-0.7, 0, -9.3))
MOUTH = FACE_T @ Vector((1.46, 0, 8.98))  # the middle of the open mouth (built frame), where the jet leaves
EYES = [FACE_T @ Vector((1.2, s * 0.43, 9.8)) for s in (1, -1)]
def smoothstep(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def interp(tab, z):
    """piecewise-linear lookup: tab [(z, a, b, ...)] sorted by z -> the values at z"""
    if z <= tab[0][0]: return tab[0][1:]
    for (z0, *a), (z1, *b) in zip(tab, tab[1:]):
        if z <= z1: f = (z - z0) / (z1 - z0); return tuple(x + (y - x) * f for x, y in zip(a, b))
    return tab[-1][1:]
def grid_solid(fn, nt, ns, name, m='c-white', caps=(True, True), uvfn=None):
    """a closed loft: fn(t, s) -> point for t in 0..1 (ring by ring) and s in 0..1 round each ring, capped with fans;
    uvfn(t, s) -> (u, v) sets UVs on the sides"""
    bm = bmesh.new(); rings = [[bm.verts.new(fn(i / nt, j / ns)) for j in range(ns)] for i in range(nt + 1)]
    lay = bm.loops.layers.uv.verify() if uvfn else None
    for i in range(nt):
        for j in range(ns):
            f = bm.faces.new([rings[i][j], rings[i][(j + 1) % ns], rings[i + 1][(j + 1) % ns], rings[i + 1][j]])
            if uvfn:
                for l, (a, b) in zip(f.loops, ((i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j))): l[lay].uv = uvfn(a / nt, b / ns)
    for ring, do, rev in ((rings[0], caps[0], True), (rings[-1], caps[1], False)):
        if not do: continue
        c = bm.verts.new(sum((v.co for v in ring), Vector()) / ns)
        for j in range(ns): bm.faces.new([ring[j], ring[(j + 1) % ns], c][::-1] if rev else [ring[j], ring[(j + 1) % ns], c])
    bm.normal_update(); return fix_normals(obj_from_bm(bm, name, m))
def superellipse(th, a_front, a_back, b, p):
    c, s = math.cos(th), math.sin(th); a = a_front if c > 0 else a_back
    return 1.0 / ((abs(c) / a) ** p + (abs(s) / b) ** p) ** (1 / p)
def fan_scale(a, b, sx=0.56, sb=0.4, R=0.37, depth=0.085, ribs=13):
    """big fan-shaped fish scales in staggered rows: (a across, b down from the top) -> height. Each scale rises from its
    root, tucked under the row above, to a proud rounded free rim at the bottom, with ribs fanning out from the root"""
    j0 = int(math.floor(b / sb))
    for j in range(j0 - 1, j0 + 3):
        off = 0.5 * sx * (j % 2); bc = j * sb; c0 = int(math.floor((a - off) / sx))
        best = None
        for c in (c0 - 1, c0, c0 + 1):
            ac = c * sx + off + sx / 2; d = math.hypot(a - ac, (b - bc) * 1.1)
            if d <= R and (best is None or d < best[0]): best = (d, b - bc, a - ac)
        if best:
            d, db, da = best; t = min(1.0, max(0.0, (db + R) / (2 * R)))          # 0 at the root, 1 at the rim
            rim = min(1.0, (R - d) / (0.13 * R)); rim = rim * rim * (3 - 2 * rim)
            phi = math.atan2(da, db + 0.95 * R); rib = 0.5 + 0.5 * math.cos(phi * ribs)
            return depth * (0.12 + 0.88 * t ** 1.4) * rim * (1 - 0.22 * rib * smoothstep(0.25, 0.8, t))
    return 0.0

BODY_C = [(1.95, -0.3, 0), (3.2, -0.38, 0), (4.6, -0.22, 0), (6.0, -0.05, 0), (7.4, 0.05, 0), (8.9, 0.15, 0)]   # the belly swells out behind
BODY_R = [(1.95, 1.6, 1.48), (2.8, 1.76, 1.58), (3.9, 1.72, 1.54), (5.0, 1.52, 1.38), (6.2, 1.3, 1.2), (7.3, 1.13, 1.07), (8.9, 0.98, 0.96)]
def body_at(z, th):
    """the fish body's surface (no scales) at height z and angle th: (centre x, radius along th)"""
    cx = interp(BODY_C, z)[0]; rx, ry = interp(BODY_R, z)
    return cx, superellipse(th, rx, rx, ry, 2.3)
def body_point(z, th, out=0.0):
    cx, r = body_at(z, th); return Vector((cx + (r + out) * math.cos(th), (r + out) * math.sin(th), z))
def merlion_body(nt, ns):
    z0, z1 = 1.95, 8.9
    def fn(t, s):
        z = z0 + t * (z1 - z0); th = 2 * PI * s; cx, r = body_at(z, th)
        a = (th / (2 * PI)) * 14 * 0.62                                         # 14 scales round the body exactly
        d = fan_scale(a, (z1 - z) - 0.15, sx=0.62, sb=0.46, R=0.41, depth=0.12) * (1 - smoothstep(7.2, 7.9, z))    # the hood covers the top
        return Vector((cx + (r + d) * math.cos(th), (r + d) * math.sin(th), z))
    return grid_solid(fn, nt, ns, 'body')
HOOD_TOP, HOOD_DOME = 10.7, 9.35
def merlion_hood(zb, zf, k, nt, ns, grooves=11):
    """one tier of the hood: a solid of straight fluted locks from the crown down to a hem that is high at the back and
    low at the front, each lock's tip hanging a little lower than its edges (a scalloped hem), with a rolled lip"""
    def hem(th):
        ph = th * grooves / (2 * PI); lock = 0.5 - 0.5 * math.cos(2 * PI * ph)   # 0 at a groove, 1 mid-lock
        return zf + (zb - zf) * ((1 - math.cos(th)) / 2) ** 1.3
    def fn(t, s):
        th = 2 * PI * s; zh = hem(th)
        if t >= 1.0: z = zh; plug = True
        else: z = HOOD_TOP - (t / 0.985) * (HOOD_TOP - zh) if t < 0.985 else zh; plug = False
        z = min(z, HOOD_TOP)
        if z > HOOD_DOME: f = max(0.0, 1 - ((z - HOOD_DOME) / (HOOD_TOP - HOOD_DOME)) ** 2.2) ** (1 / 2.2)
        else: f = 1 + 0.16 * ((HOOD_DOME - z) / (HOOD_DOME - 6.4)) ** 1.3
        r = superellipse(th, 1.1, 1.45, 1.4, 2.6) * f * k
        cx = -0.3 + 0.28 * smoothstep(HOOD_DOME, HOOD_TOP, z)                   # the crown is highest over the brow and falls away behind
        ph = th * grooves / (2 * PI); dg = abs(ph - round(ph)) / grooves * 2 * PI   # angle to the nearest groove
        g = math.exp(-(dg / 0.09) ** 2) * smoothstep(HOOD_TOP - 0.1, HOOD_TOP - 0.6, z)
        r = r - 0.13 * g + 0.03 * math.cos(2 * PI * ph) * smoothstep(HOOD_TOP - 0.1, HOOD_TOP - 0.6, z)
        r += 0.1 * smoothstep(zh + 0.5, zh + 0.04, z) ** 1.5                    # each tier flares out to a crisp hem
        if plug: r *= 0.55
        return Vector((cx + r * math.cos(th), r * math.sin(th), z))
    return grid_solid(fn, nt, ns, 'hood', caps=(False, True))
def merlion_fin(base, tip, side, w=0.26, th=0.085, ridges=4):
    """a raised fin: a flat paddle from base to tip, thin across `side`, with ridges along it and a curled-over tip"""
    base, tip = Vector(base), Vector(tip); P = smooth_path([base, base.lerp(tip, 0.45) + Vector((0.06, 0, 0)), tip, tip + Vector((0.12, 0, -0.12))], 6)
    n = len(P); R = [(w * (0.75 + 0.5 * math.sin(PI * min(1, i / (n - 3)))) * (1 - 0.7 * max(0, (i - n + 4) / 4)), th * (1 - 0.4 * i / n)) for i in range(n)]
    def mod(i, k, a): return 1 - 0.1 * abs(math.sin(a * ridges)) ** 2 * (1 if abs(math.cos(a)) > 0.3 else 0)
    return sweep(P, R, 16, 'c-white', hint=lambda i: Vector(side), mod=mod, name='fin')
def merlion_spiral(c, side, r0=0.56, turns=1.6, tube_r=0.13):
    """the tail fin's curl on a flank: a tube winding inward in the flank's plane, standing proud of it"""
    c = Vector(c); n = Vector(side).normalized(); u = Vector((1, 0, 0)); u = (u - n * u.dot(n)).normalized(); v = n.cross(u)
    P, R = [], []
    for i in range(61):
        q = i / 60; a = -PI * 0.5 + q * turns * 2 * PI * (1 if side[1] > 0 else -1); r = r0 * (1 - 0.82 * q)
        P.append(c + (u * math.cos(a) + v * math.sin(a)) * r + n * (0.05 + 0.04 * (1 - q))); rr = tube_r * (1 - 0.6 * q); R.append((rr, rr * 0.8))
    return sweep(P, R, 10, 'c-white', hint=lambda i: n, name='curl')
def merlion_statue(fast):
    """the statue above the waves: body, hood, face, fins, tail, as solids for the voxel remesh"""
    p = []
    p.append(merlion_body(140 if fast else 300, 160 if fast else 300))
    for zb, zf, k in ((6.45, 6.95, 1.0), (7.55, 7.1, 1.06), (8.15, 7.3, 1.12)):
        p.append(merlion_hood(zb, zf, k, 70 if fast else 150, 192 if fast else 384))
    # the face (then pushed forward and enlarged by FACE_T): brow, broad cheeks, a square muzzle, the jaw dropped wide open
    f0 = len(p)
    p.append(E(0.78, 0.82, 0.62, (0.55, 0, 9.95)))                              # forehead
    p.append(E(0.72, 0.88, 0.72, (0.72, 0, 9.3)))                               # cheeks
    p.append(E(0.55, 0.62, 0.36, (1.2, 0, 9.48)))                               # upper muzzle
    p.append(E(0.55, 0.3, 0.24, (1.1, 0, 9.86), pitch=math.radians(14)))        # nose bridge
    p.append(E(0.2, 0.33, 0.18, (1.62, 0, 9.6), seg=32, rings=16))              # nose pad
    for s in (1, -1):
        p.append(E(0.3, 0.3, 0.27, (1.44, s * 0.28, 9.3), seg=32, rings=16))   # whisker pads
        brow = smooth_path([(1.3, s * 0.1, 10.0), (1.16, s * 0.5, 10.1), (0.85, s * 0.82, 9.98)], 6)
        p.append(sweep(brow, lerp_list([(0.12, 0.1), (0.16, 0.13), (0.1, 0.08)], len(brow)), 16, name='brow'))
        ear = E(0.18, 0.11, 0.3, (0.3, s * 0.66, 10.3), pitch=math.radians(-18), seg=24, rings=12)
        ear.data.transform(Matrix.Translation((0.3, s * 0.66, 10.3)) @ Matrix.Rotation(s * 0.35, 4, 'X') @ Matrix.Translation((-0.3, -s * 0.66, -10.24))); p.append(ear)
    p.append(E(0.55, 0.52, 0.24, (1.08, 0, 8.6), pitch=math.radians(-16)))      # lower jaw, dropped wide
    p.append(E(0.62, 0.72, 0.5, (0.78, 0, 8.55)))                               # chin into the chest
    for o in p[f0:]: apply(o); o.data.transform(FACE_T)
    # the pair of fins raised under the chin, and the tail rising up the front with its fin and curls on each flank
    for s in (1, -1): p.append(merlion_fin((1.0, s * 0.42, 6.85), (1.5, s * 0.44, 8.2), (0, 1, 0)))
    tail = smooth_path([(0.75, 0, 2.15), (1.25, 0, 2.45), (1.52, 0, 3.15), (1.56, 0, 3.95), (1.42, 0, 4.65), (1.25, 0, 5.05)], 10)
    nT = len(tail); L = [0.0]
    for i in range(1, nT): L.append(L[-1] + (tail[i] - tail[i - 1]).length)
    def tmod(i, k, a): rr = 0.7 - 0.42 * i / (nT - 1); return 1 + fan_scale(a * rr * 1.6, L[-1] - L[i], sx=0.42, sb=0.3, R=0.28, depth=0.07) / rr
    p.append(sweep(tail, [(0.7 - 0.42 * i / (nT - 1), (0.62 - 0.36 * i / (nT - 1))) for i in range(nT)], 64, 'c-white', hint=lambda i: Vector((1, 0, 0)), mod=tmod, name='tail'))
    tip = Vector((1.25, 0, 5.05))
    for s in (1, -1):
        for j, (zz, ang) in enumerate(((6.7, 0.95), (6.35, 1.1), (5.95, 1.25), (5.55, 1.38), (5.15, 1.48))):   # fin rays fanning up and back over the flank
            pts = [tip + Vector((0, s * 0.15, 0.05))]
            for q in (0.33, 0.66, 1.0):
                th = s * (0.35 + (ang - 0.35) * q); pts.append(body_point(tip.z + (zz - tip.z) * q, th, 0.05))
            P = smooth_path(pts, 5); n = len(P)
            p.append(sweep(P, [(0.14 * (1 - 0.5 * i / n) + 0.04, 0.09) for i in range(n)], 10, 'c-white', hint=lambda i, P=P: P[i] - Vector((0, 0, P[i].z)), name='ray'))
        c = body_point(3.95, s * 1.0, 0.0); p.append(merlion_spiral(c, (math.cos(s * 1.0), math.sin(s * 1.0), 0), r0=0.66, tube_r=0.15))
    return p
def merlion_details():
    """added after the carve: eyeballs in their sockets and the fangs at the corners of the open mouth"""
    p = []
    for s in (1, -1):
        p.append(sweep([(1.66, s * 0.3, 9.16), (1.68, s * 0.3, 8.92)], [(0.05, 0.05), (0.01, 0.01)], 8, name='fang'))
        p.append(sweep([(1.52, s * 0.28, 8.72), (1.54, s * 0.28, 8.9)], [(0.045, 0.045), (0.008, 0.008)], 8, name='fang'))
    for o in p: apply(o); o.data.transform(FACE_T)
    for e in EYES: p.append(E(0.12, 0.14, 0.11, (e.x - 0.05, e.y, e.z), seg=24, rings=12))
    return p
def merlion_base():
    """the wave base: a mound of waves swelling up round the body to a crest ring that rises and falls round the rim in
    three big waves, each rolling over outward at its peak"""
    def fn(t, s):
        th = 2 * PI * s; w = 0.5 + 0.5 * math.sin(3 * th + 0.6); w2 = 0.5 + 0.5 * math.sin(3 * th + 0.6 - 0.9)   # crest height round the rim
        hc = 1.75 + 1.0 * w ** 1.6                                              # the crest's height here
        prof = [(1.0, 2.1), (1.7, 2.05), (2.15, 1.95 + 0.3 * w2), (2.45, hc - 0.2), (2.62, hc), (2.8, hc - 0.25 - 0.15 * w), (2.9, 1.7 - 0.05 * w),
                (2.92, 1.4), (2.92, MER_PED - 0.05), (1.0, MER_PED - 0.05)]
        u = t * (len(prof) - 1); i = min(int(u), len(prof) - 2); f = u - i
        f = f * f * (3 - 2 * f) if i < 6 else f
        r = prof[i][0] + (prof[i + 1][0] - prof[i][0]) * f; z = prof[i][1] + (prof[i + 1][1] - prof[i][1]) * f
        return Vector((r * math.cos(th), r * math.sin(th), z))
    return [grid_solid(fn, 120, 512, 'waves', uvfn=lambda t, s: (s * 7, t * 1.7))]   # the mosaic's stripes run along the waves
def merlion_pedestal():
    bm = bmesh.new(); seg = 128; rings = []
    for r, z in [(MER_R, 0), (MER_R, MER_PED - 0.08), (MER_R - 0.06, MER_PED), (2.6, MER_PED)]:
        rings.append([bm.verts.new((r * math.cos(k / seg * 2 * PI), r * math.sin(k / seg * 2 * PI), z)) for k in range(seg)])
    for i in range(len(rings) - 1):
        for k in range(seg): bm.faces.new([rings[i][k], rings[i][(k + 1) % seg], rings[i + 1][(k + 1) % seg], rings[i + 1][k]])
    bm.normal_update(); o = obj_from_bm(bm, 'pedestal', 'c-white')
    for pp in o.data.polygons: pp.use_smooth = True
    return o

def E(rx, ry, rz, loc, pitch=0.0, seg=48, rings=24):
    """an ellipsoid turned about its own centre (pitch about y), then placed"""
    o = ellipsoid(rx, ry, rz, seg=seg, rings=rings); o.data.transform(Matrix.Rotation(pitch, 4, 'Y')); o.data.transform(Matrix.Translation(Vector(loc))); return o
def ell_mask(N, L, coord, centre, radii, soft=0.3):
    """a bake-material factor: 1 inside the ellipsoid (centre, radii), fading to 0 over `soft` of its radius"""
    sub = N.new('ShaderNodeVectorMath'); sub.operation = 'SUBTRACT'; L.new(coord, sub.inputs[0]); sub.inputs[1].default_value = tuple(centre)
    mul = N.new('ShaderNodeVectorMath'); mul.operation = 'MULTIPLY'; L.new(sub.outputs[0], mul.inputs[0]); mul.inputs[1].default_value = tuple(1 / r for r in radii)
    ln = N.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; L.new(mul.outputs[0], ln.inputs[0])
    mr = N.new('ShaderNodeMapRange'); L.new(ln.outputs['Value'], mr.inputs['Value']); mr.inputs['From Min'].default_value = 1 - soft; mr.inputs['From Max'].default_value = 1.0
    mr.inputs['To Min'].default_value = 1.0; mr.inputs['To Max'].default_value = 0.0; return mr.outputs['Result']
def mix_rgb(N, L, fac, a, b, blend='MIX'):
    m = N.new('ShaderNodeMix'); m.data_type = 'RGBA'; m.blend_type = blend
    for sock, v in ((m.inputs['Factor'], fac), (m.inputs['A'], a), (m.inputs['B'], b)):
        if isinstance(v, (int, float)): sock.default_value = v
        elif isinstance(v, tuple): sock.default_value = v
        else: L.new(v, sock)
    return m.outputs['Result']
def polar_tex(N, L, image, per_turn, height):
    """an image wrapped round the z axis: per_turn tiles round a full turn (whole, so it meets itself), `height` metres a tile"""
    tc = N.new('ShaderNodeTexCoord'); sep = N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Object'], sep.inputs['Vector'])
    at = N.new('ShaderNodeMath'); at.operation = 'ARCTAN2'; L.new(sep.outputs['Y'], at.inputs[0]); L.new(sep.outputs['X'], at.inputs[1])
    u = N.new('ShaderNodeMath'); u.operation = 'MULTIPLY'; L.new(at.outputs[0], u.inputs[0]); u.inputs[1].default_value = per_turn / (2 * PI)
    v = N.new('ShaderNodeMath'); v.operation = 'MULTIPLY'; L.new(sep.outputs['Z'], v.inputs[0]); v.inputs[1].default_value = 1 / height
    cv = N.new('ShaderNodeCombineXYZ'); L.new(u.outputs[0], cv.inputs['X']); L.new(v.outputs[0], cv.inputs['Y'])
    it = N.new('ShaderNodeTexImage'); it.image = bpy.data.images.load(tex_path(image), check_existing=True); it.extension = 'REPEAT'; L.new(cv.outputs['Vector'], it.inputs['Vector'])
    return it.outputs['Color']
def merlion_mats():
    """the three sculpt materials for the bake: the statue's cream concrete (the Codex tile, box-projected) with the mouth
    and eyes darkened, the waves' blue mosaic stripes and the pedestal's granite blocks (Codex tiles wrapped round)"""
    def concrete(N, L):
        tc = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / 1.6,) * 3
        L.new(tc.outputs['Object'], mp.inputs['Vector']); it = N.new('ShaderNodeTexImage'); it.image = bpy.data.images.load(tex_path('hd-merlion-concrete'), check_existing=True)
        it.projection = 'BOX'; it.projection_blend = 0.35; L.new(mp.outputs['Vector'], it.inputs['Vector'])
        col = mix_rgb(N, L, 1.0, it.outputs['Color'], (0.95, 0.96, 0.97, 1), 'MULTIPLY')   # cool off-white
        co = tc.outputs['Object']
        col = mix_rgb(N, L, ell_mask(N, L, co, MOUTH + Vector((-0.12, 0, 0)), (0.6, 0.4, 0.24), 0.45), col, (0.07, 0.05, 0.05, 1))   # the throat, near black
        for e in EYES: col = mix_rgb(N, L, ell_mask(N, L, co, e + Vector((0.08, 0, 0)), (0.08, 0.08, 0.08), 0.4), col, (0.16, 0.1, 0.07, 1))  # the irises
        return col
    def mosaic(N, L):
        tc = N.new('ShaderNodeTexCoord'); it = N.new('ShaderNodeTexImage'); it.image = bpy.data.images.load(tex_path('hd-merlion-mosaic'), check_existing=True)
        L.new(tc.outputs['UV'], it.inputs['Vector']); return it.outputs['Color']
    def granite(N, L): return polar_tex(N, L, 'hd-merlion-granite', 6, (MER_PED + 0.42) )
    return bake_material(concrete), bake_material(mosaic), bake_material(granite)
def merlion_unwrap(lo):
    """smart UVs with the pedestal and waves given less of the map than the statue: unwrap a copy with them shrunk, then
    copy its UVs back (same topology)"""
    tmp = lo.copy(); tmp.data = lo.data.copy(); link(tmp)
    for v in tmp.data.vertices:
        z = v.co.z; k = 0.42 if z < MER_PED + 0.02 else 0.7 if (z < 2.5 and math.hypot(v.co.x - 0.2, v.co.y) > 1.75) else 1.0
        if k < 1: v.co = Vector((v.co.x * k, v.co.y * k, v.co.z * k))
    unwrap(tmp)
    src, dst = tmp.data.uv_layers.active.data, (lo.data.uv_layers.active or lo.data.uv_layers.new()).data
    buf = np.empty(len(src) * 2, np.float32); src.foreach_get('uv', buf); dst.foreach_set('uv', buf)
    bpy.data.objects.remove(tmp)

@model('merlion', 'merlion')
def merlion(lod):
    if lod == 1:   # the far model: the near one, decimated, wearing the same baked maps
        lo = decimate(MODELS['merlion'][1], 7500, 'merlion-lod1'); return lo
    v = 0.035 if FAST else 0.02
    statue = join(merlion_statue(FAST), 'merlion-statue', smooth=True, auto_uv=False); remesh(statue, v)
    cut = [E(0.6, 0.4, 0.24, (MOUTH.x - 0.05, 0, MOUTH.z), pitch=math.radians(4), seg=32, rings=16)]            # the open mouth, wide
    cut += [E(0.15, 0.17, 0.12, (e.x + 0.02, e.y, e.z), seg=24, rings=12) for e in EYES]                         # eye sockets
    cut += [E(0.07, 0.06, 0.06, tuple(FACE_T @ Vector((1.76, s * 0.14, 9.55))), seg=16, rings=8) for s in (1, -1)]   # nostrils
    carve(statue, cut)
    statue = join([statue] + merlion_details(), 'merlion-statue', smooth=True, auto_uv=False); remesh(statue, v, smooth_iter=1)
    base = join(merlion_base(), 'merlion-waves', smooth=True, auto_uv=False)
    ped = merlion_pedestal()
    m_con, m_mos, m_gra = merlion_mats()
    for o, mm in ((statue, m_con), (base, m_mos), (ped, m_gra)): o.data.materials.clear(); o.data.materials.append(mm)
    hi = join([statue, base, ped], 'merlion-hi', smooth=True, auto_uv=False)
    mx = Vector([max(vv.co[i] for vv in hi.data.vertices) for i in range(3)]); rmax = max(math.hypot(vv.co.x, vv.co.y) for vv in hi.data.vertices)
    k = MER_H / mx.z; MERLION_K[0] = k
    if abs(k - 1) > 1e-3: hi.data.transform(Matrix.Scale(k, 4))
    print('MERLION hi', tris(hi), 'k', round(k, 4), 'rmax', round(rmax * k, 3), flush=True)
    lo = decimate(hi, 23000, 'merlion'); merlion_unwrap(lo)
    for pp in lo.data.polygons: pp.use_smooth = True
    bake_maps(hi, lo, 'hd-merlion', 1024, extrude=0.1, ray=0.3, ao_dist=0.45, cavity=(0.7, 1.12), ao_floor=0.35, cool=(1.12, 1.0, 0.8))
    bpy.data.objects.remove(hi)
    lo.data.transform(Matrix.Rotation(-PI / 2, 4, 'Z'))
    return lo

def merlion_mouth():
    """where the jet leaves, after the fit and the turn (Blender coords)"""
    m = MOUTH * MERLION_K[0]; return Vector((m.y, -m.x, m.z))
@model('merlion', 'merlion-spout')
def spout(lod):
    # the jet: from inside the open mouth, a long arc out over the bay (13 m) that rises a little, then falls, swelling and
    # breaking up as it goes (a ragged, lumpy section); the scene pulses it. Built along +X, turned like the statue.
    k = MERLION_K[0]; m0 = MOUTH * k; L = 13.0; z0 = m0.z - 0.07; zend = 0.4; x0 = m0.x - 0.14
    n = 40 if lod == 0 else 14; seg = 12 if lod == 0 else 6; P, R = [], []
    for j in range(n + 1):
        u = j / n; P.append(Vector((x0 + u * L, 0, z0 + 1.6 * u - (z0 - zend + 1.6) * u * u))); r = 0.1 + 0.42 * u ** 1.25; R.append((r, r * 0.8))
    def mod(i, kk, a):
        u = i / n; return 1 + (0.22 * u + 0.04) * noise.noise(Vector((math.cos(a) * 1.4, math.sin(a) * 1.4, u * 9.0)))
    o = sweep(P, R, seg, 'c-jet', mod=mod if lod == 0 else None, name='spout'); o.data.transform(Matrix.Rotation(-PI / 2, 4, 'Z'))
    for pp in o.data.polygons: pp.use_smooth = True
    return [o]
spout.smooth = True


# ---------------------------------------------------------------------------------------------------------- Marina Bay Sands
# Real: three 55-storey hotel towers, 194 m, each two legs that splay apart at the base round an atrium and lean together
# (the east leg curved), under the 340 m SkyPark, which cantilevers 67 m past the north tower; the infinity pool, 150 m,
# along its west (bay) edge. Here, the engine's numbers: towers 12 (x) by 10 (z) by 56 at world z 10, 30, 50, the SkyPark
# x 100..112, z -14..66, y 56..60 (Blender y = -(z - 30): the north cantilever is +y here).
def palm_card(base, h=3.0, n=7, seed=0):
    """a small coconut palm: a bent trunk and drooping frond cards (the shared palm sprite)"""
    random.seed(seed); b = Vector(base); top = b + Vector((0.25 * h / 9 * 4, 0, h)); p = [tube([b, b + Vector((0.1 * h / 3, 0, h * 0.5)), top], 0.09 * h / 3, 5, 'c-dark')]
    for k in range(n):
        a = k / n * 2 * PI + random.random() * 0.4; d = Vector((math.cos(a), math.sin(a), 0)); nn = Vector((-d.y, d.x, 0)); L = h * 0.42
        bm = bmesh.new(); vs = []
        for j in range(4):
            u = j / 3; c = top + d * L * u + Vector((0, 0, L * (0.25 * u - 0.55 * u * u))); vs.append((bm.verts.new(c - nn * 0.12 * h), bm.verts.new(c + nn * 0.12 * h)))
        for j in range(3): bm.faces.new([vs[j][0], vs[j][1], vs[j + 1][1], vs[j + 1][0]])
        o = obj_from_bm(bm, 'f', mat('palm', uv='keep')); lay = o.data.uv_layers.new(name='UVMap')
        for pg in o.data.polygons:
            for li, vi in zip(pg.loop_indices, pg.vertices): lay.data[li].uv = ((vi // 2) / 3 * 0.85 + 0.05, 0.1 + 0.8 * (vi % 2))
        p.append(o)
    return p
def mbs_hw(y):
    """the SkyPark's half-width along its length: a ship's bow at the north tip, a rounded stern at the south"""
    if y > 26: u = (y - 26) / 18; return 6.0 * math.sqrt(max(0.0, 1 - u ** 2.2)) * 0.88 + 0.6 * (1 - u)
    if y < -30: u = (-30 - y) / 6; return 6.0 * math.sqrt(max(0.0, 1 - u ** 2)) * 0.6 + 2.4 * (1 - u)
    return 6.0
def mbs_keel(y):
    """the underside's lowest line: 56 over the towers, curving up to a thin tip at both ends"""
    if y > 25: return 56 + 2.7 * ((y - 25) / 19) ** 1.5
    if y < -25: return 56 + 1.8 * ((-25 - y) / 11) ** 1.5
    return 56.0
def mbs_slab(xa, xb, zs, ty, m='hd-mbs-glass', nx=6, g=0.0):
    """one leg or the upper block: horizontal sections from xa(z) to xb(z), the north and south faces bowed gently
    out (5 m from the tower's centre line at x 0, 4.5 at x \u00b16), lofted up through the heights zs, capped"""
    bm = bmesh.new(); rings = []
    for z in zs:
        x0, x1 = xa(z), xb(z); xs = [x0 + (x1 - x0) * i / nx for i in range(nx + 1)]; yh = lambda x: 5.0 + g - 0.5 * (x / 6) ** 2
        ring = [(x, ty - yh(x)) for x in xs] + [(x, ty + yh(x)) for x in xs[::-1]]
        rings.append([bm.verts.new((x, y, z)) for x, y in ring])
    n = len(rings[0])
    for i in range(len(rings) - 1):
        for k in range(n): bm.faces.new([rings[i][k], rings[i][(k + 1) % n], rings[i + 1][(k + 1) % n], rings[i + 1][k]])
    bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1]); bm.normal_update()
    return fix_normals(obj_from_bm(bm, 'slab', m))
# the legs from the north: the west slab leans in straight, the east slab curves; they meet at 30 over a gap that opens
# to 6 m at the ground, so the wishbone reads from the side with sky through it
MBS_WO = lambda z: -6.0 + 1.6 * min(z, 30) / 30                        # west leg, outer face: leaning in straight, then plumb
MBS_WI = lambda z: -2.9 * (1 - (min(z, 30) / 30) ** 1.3)                # west leg, inner face
MBS_EI = lambda z: 2.9 * (1 - (min(z, 30) / 30) ** 1.1)                 # east leg, inner face
MBS_EO = lambda z: 4.2 + 1.8 * (1 - min(z, 30) / 30) ** 1.5             # east leg, outer face (curved), then plumb
@model('mbs', 'mbs')
def mbs(lod):
    p = []
    lo = [0, 6, 12, 18, 24, 30] if lod == 0 else [0, 10, 20, 30]; up = [30, 38, 46, 55.4] if lod == 0 else [30, 55.4]
    for ty in (20, 0, -20):
        p.append(mbs_slab(MBS_WO, MBS_WI, lo, ty)); p.append(mbs_slab(MBS_EI, MBS_EO, lo, ty))
        p.append(mbs_slab(MBS_WO, MBS_EO, up, ty))
        p.append(prism([(-2.9, 0), (2.9, 0), (2.48, 4.5), (-2.48, 4.5)], 6.0, 'y', y=ty, m='c-dark'))           # the atrium's low glass lobby, set back
        p.append(mbs_slab(lambda z: MBS_WO(55.4) + 0.05, lambda z: MBS_EO(55.4) - 0.05, [55.4, 56.3], ty, m='c-white'))   # roof cap under the deck
        p.append(box(12.5, 10.5, 0.5, 0, ty, 0.0, m='c-white'))                                                     # plinth band
        if lod == 0:   # floor bands: a slim white spandrel every 2.75 m (every other band the glass tile paints) round each leg and the block, standing proud of the glass
            for z in [1.6 + 2.75 * i for i in range(20)]:
                for xa, xb in (((MBS_WO, MBS_WI), (MBS_EI, MBS_EO)) if z < 29.8 else ((MBS_WO, MBS_EO),)):
                    if xb(z) - xa(z) < 0.4: continue
                    p.append(mbs_slab(lambda _z, f=xa, z=z: f(z) - 0.07, lambda _z, f=xb, z=z: f(z) + 0.07, [z, z + 0.22], ty, m='c-white', nx=3, g=0.07))
    # the SkyPark: lofted sections along its length, flat on top at 60, the underside a gentle curve rising to both tips
    ys = [44 - 80 * j / (40 if lod == 0 else 16) for j in range((40 if lod == 0 else 16) + 1)]
    bm = bmesh.new(); secs = []
    for y in ys:
        hw = max(0.05, mbs_hw(y)); zk = mbs_keel(y); ze = min(59.2, zk + 2.0)
        sec = [(hw, 60.0), (hw * 0.99, 59.3), (hw * 0.93, ze), (hw * 0.55, zk + 0.35), (0, zk), (-hw * 0.55, zk + 0.35), (-hw * 0.93, ze), (-hw * 0.99, 59.3), (-hw, 60.0)]
        secs.append([bm.verts.new((x, y, z)) for x, z in sec])
    n = len(secs[0])
    for i in range(len(secs) - 1):
        for k in range(n - 1): bm.faces.new([secs[i][k], secs[i][k + 1], secs[i + 1][k + 1], secs[i + 1][k]])
    hull = fix_normals(obj_from_bm(bm, 'hull', 'c-hull')); p.append(hull)
    # the deck: the SkyPark painting (pool, gardens, palms) fitted over the plan, its pool on the west (bay) side, -x
    bm = bmesh.new(); edge = [(mbs_hw(y), y) for y in ys]; L_ = [bm.verts.new((x, y, 60.0)) for x, y in edge]; R_ = [bm.verts.new((-x, y, 60.0)) for x, y in edge]
    for i in range(len(ys) - 1): bm.faces.new([R_[i], L_[i], L_[i + 1], R_[i + 1]])
    lay = bm.loops.layers.uv.verify()
    for f in bm.faces:
        for l in f.loops: l[lay].uv = ((6 - l.vert.co.x) / 12, (l.vert.co.y + 36) / 80)
    bm.normal_update(); dk = obj_from_bm(bm, 'deck', mat('skypark-top', uv='keep')); fix_normals(dk); p.append(dk)
    for v in dk.data.vertices: v.co.z = 60.0
    if lod == 0:
        for s in (-1, 1):   # glass balustrades along both edges, and the infinity edge's overflow lip on the west side
            pts = [Vector((s * (mbs_hw(y) - 0.05), y, 60.0)) for y in ys if mbs_hw(y) > 0.8]
            for a, b in zip(pts, pts[1:]):
                q = poly([a, b, b + Vector((0, 0, 0.8)), a + Vector((0, 0, 0.8))], [[0, 1, 2, 3]], 'glass-clear'); p.append(q)
        p.append(prism([(-6.02, 59.35), (-5.8, 59.35), (-5.8, 59.95), (-6.02, 59.95)], 54, 'y', y=-2, m='c-water'))
        for i, (x, y) in enumerate(((3.6, -12), (4.2, -18), (3.2, -24), (4.4, -29), (3.8, 12), (4.2, 18), (3.4, 23), (2.6, 30), (-2.0, 33), (1.8, 36))):
            p += palm_card((x, y, 60.0), 2.6 + 0.4 * (i % 3), seed=i)
        p.append(box(4.5, 5, 1.8, 0, 38, 59.9, m='glass-clear', top='c-white'))     # the observation deck's pavilion on the cantilever
    return p

# ---------------------------------------------------------------------------------------------------------- Esplanade
# Real: Esplanade - Theatres on the Bay (2002), two shells about 60 m across clad in 7,139 triangular aluminium
# sunshades over a glass skin. Here a unit dome the scene scales to each dome's (rx, ry, rz) = (15, 13, 13) and
# (12, 10, 11); the spikes are sized for those (about 0.9 m panels, 0.6 m out).
def esp_f(v):
    """the unit hemisphere pressed into the shells' shape: lower (0.7), narrower across (0.9), and lopsided, the -x end
    fuller and higher and the crown leaning towards it, so it reads as a durian, not a bowl; all inside the unit dome"""
    x, y, z = v; return Vector((x - 0.1 * z, y * 0.9 * (1 - 0.08 * x), z * 0.7 * (1 - 0.07 * x)))
def esplanade_shell(seg=48, rings=16):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings * 2, radius=1)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -1e-4], context='VERTS')
    lay = bm.loops.layers.uv.verify(); k = 13 / HD['esplanade-glass'][0]
    for f in bm.faces:
        us = [math.atan2(l.vert.co.y, l.vert.co.x) / (2 * PI) for l in f.loops]
        if max(us) - min(us) > 0.5: us = [u + 1 if u < 0 else u for u in us]
        for l, u in zip(f.loops, us): l[lay].uv = (u * 2 * PI * k, math.asin(max(-1, min(1, l.vert.co.z))) * k)
    for v in bm.verts: v.co = esp_f(v.co)
    o = obj_from_bm(bm, 'shell', mat('hd-esplanade-glass', uv='keep'))
    for pg in o.data.polygons: pg.use_smooth = True
    return o
def esplanade_spikes(sub=4, h=0.085):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1.0); out = bmesh.new()
    for f in bm.faces:
        c = f.calc_center_median()
        if c.z < 0.07: continue
        n = c.normalized(); down = (Vector((0, 0, -1)) - n * (-n.z)).normalized() if n.z < 0.999 else Vector((1, 0, 0))
        base = [esp_f((n + (v.co.normalized() - n) * 0.9).normalized() * 1.004) for v in f.verts]
        nd = (base[1] - base[0]).cross(base[2] - base[0]).normalized(); nd = nd if nd.dot(n) > 0 else -nd
        apex = (base[0] + base[1] + base[2]) / 3 + nd * h * (0.75 + 0.25 * n.z) + down * 0.02
        vs = [out.verts.new(b) for b in base]; a = out.verts.new(apex)
        for i in range(3): out.faces.new([vs[i], vs[(i + 1) % 3], a])
    bm.free(); out.normal_update(); o = obj_from_bm(out, 'spikes', 'c-alu'); fix_normals(o)
    lay = o.data.uv_layers.new(name='UVMap'); return o
def esp_ring(n):
    """the glazed band round the shell's foot, following its lopsided plan"""
    o = cyl(1.0, 1.0, 0.07, n, m='c-glass', caps=False)
    for v in o.data.vertices: q = esp_f(Vector((v.co.x, v.co.y, 0))); v.co.x, v.co.y = q.x * 1.01, q.y * 1.01
    return o
@model('esplanade', 'esplanade-dome')
def esplanade_dome(lod):
    if lod == 1:
        hi = [esplanade_shell(), esplanade_spikes()]; hi = join(hi, 'esp-hi', auto_uv=False)
        lo = esplanade_shell(40, 10); lo.name = 'esplanade-dome-lod1'; unwrap(lo, 0.01)
        bake_maps(hi, lo, 'hd-esplanade', 1024, extrude=0.11, ray=0.15, ao_dist=0.04, cavity=(1.0, 1.0), ao_floor=0.75)
        bpy.data.objects.remove(hi); ring = esp_ring(48)
        return join([lo, ring], 'esplanade-dome-lod1', smooth=True, auto_uv=False)
    p = [esplanade_shell(), esplanade_spikes(), esp_ring(64)]
    o = join(p, 'esplanade-dome', auto_uv=False)
    for pg in o.data.polygons: pg.use_smooth = o.data.materials[pg.material_index].name != 'c-alu'
    return o

# ---------------------------------------------------------------------------------------------------------- Helix Bridge
# Real: 280 m, a double helix of stainless steel (the major helix about 10.8 m across, the minor 9.4 m), tied by struts
# and rings, the walkway inside under glass and mesh canopies, LED letters c, g, a, t; four viewing pods. Here along local
# x, 55.5 m, the axis 7 m up (the engine's capsule r 3.4), with a gentle 0.9 m bow in plan.
HELIX_L, HELIX_BOW = 55.5, 0.9
def hx(x): return HELIX_BOW * (1 - (2 * x / HELIX_L) ** 2)
@model('helix', 'helix')
def helix(lod):
    L, turns, p = HELIX_L, 6, []
    per = 24 if lod == 0 else 12; N = turns * per
    def strand(r, ph, rad, sides, m='c-steel'):
        pts = [Vector((-L / 2 + u * L, hx(-L / 2 + u * L) + r * math.cos(u * turns * 2 * PI + ph), 7 + r * math.sin(u * turns * 2 * PI + ph))) for u in [k / N for k in range(N + 1)]]
        return tube(pts, rad, sides, m)
    for ph in (0, PI): p.append(strand(3.2, ph, 0.24, 8 if lod == 0 else 5))                  # the major helix
    for ph in (PI / 2, 3 * PI / 2): p.append(strand(2.55, ph, 0.13, 6 if lod == 0 else 4))   # the minor helix
    nh = 24 if lod == 0 else 12
    for k in range(nh + 1):   # rings round both helices, and struts tying each major strand to the minor ones
        x = -L / 2 + L * k / nh; yc = hx(x)
        if k % 2 == 0: p.append(tube([(x, yc + 3.2 * math.cos(a), 7 + 3.2 * math.sin(a)) for a in [j / 16 * 2 * PI for j in range(16)]], 0.04, 4, 'c-steel', closed=True))
        if lod == 0:
            u = (x + L / 2) / L; a0 = u * turns * 2 * PI
            for ph in (0, PI):
                a = a0 + ph; q = Vector((x, yc + 3.2 * math.cos(a), 7 + 3.2 * math.sin(a))); r_ = Vector((x, yc + 2.55 * math.cos(a + PI / 2), 7 + 2.55 * math.sin(a + PI / 2)))
                p.append(tube([q, r_], 0.05, 4, 'c-steel'))
    # the walkway: 4.4 wide at 5.2, granite-grey paving, glass railings; the ends ramp down to the banks
    segs = 16 if lod == 0 else 8
    for j in range(segs):
        x0, x1 = -L / 2 + L * j / segs, -L / 2 + L * (j + 1) / segs; ym = hx((x0 + x1) / 2)
        p.append(box(x1 - x0 + 0.02, 4.4, 0.5, (x0 + x1) / 2, ym, 4.95, m='c-concrete', top='plaza'))
        if lod == 0:
            for s in (-1, 1): p.append(box(x1 - x0, 0.08, 1.0, (x0 + x1) / 2, ym + s * 2.15, 5.45, m='glass-clear'))
    for x in (-14, 14): p += [cyl(0.8, 1.0, 4.95, 10, x, hx(x), 0, m='c-concrete'), box(1.4, 4.4, 0.6, x, hx(x), 4.4, m='c-concrete')]
    if lod == 0:
        # the canopies: glass panels over the top of the walkway, in bays between the rings
        for k in range(0, nh, 2):
            x0 = -L / 2 + L * k / nh + 0.3; x1 = -L / 2 + L * (k + 1) / nh - 0.3; yc = hx((x0 + x1) / 2)
            bm = bmesh.new(); rows = []
            for x in (x0, x1): rows.append([bm.verts.new((x, yc + 2.45 * math.cos(a), 7 + 2.45 * math.sin(a))) for a in [math.radians(40 + 100 * j / 5) for j in range(6)]])
            for j in range(5): bm.faces.new([rows[0][j], rows[0][j + 1], rows[1][j + 1], rows[1][j]])
            p.append(fix_normals(obj_from_bm(bm, 'canopy', 'glass-clear')))
        # LED points along the minor helix
        for ph in (PI / 2, 3 * PI / 2):
            for k in range(48):
                u = (k + 0.5) / 48; x = -L / 2 + u * L; a = u * turns * 2 * PI + ph
                q = Vector((x, hx(x) + 2.4 * math.cos(a), 7 + 2.4 * math.sin(a)))
                bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=0, radius=0.12); bmesh.ops.translate(bm, verts=bm.verts, vec=q); p.append(obj_from_bm(bm, 'led', 'c-light'))
        # the viewing pods: four round platforms cantilevered off the bay side (-y), with glass rails
        for x in (-19, -6.5, 6.5, 19):
            yc = hx(x) - 4.6
            p += [cyl(1.9, 1.9, 0.45, 16, x, yc, 4.95, m='c-concrete', cap='plaza'), cyl(1.9, 1.9, 1.0, 16, x, yc, 5.4, m='glass-clear', caps=False)]
            p.append(tube([(x - 1.2, yc + 1.0, 4.95), (x, hx(x) - 2.0, 3.4), (x + 1.2, yc + 1.0, 4.95)], 0.12, 5, 'c-steel'))
    return p

# ---------------------------------------------------------------------------------------------------------- ArtScience Museum
# Real: 2011, Moshe Safdie; ten 'fingers' of a lotus rising from a round base, their skins of fibre-reinforced polymer
# with stainless-steel seams, skylights at the tips, and a dished roof that channels rain down through the middle into a
# pool. Here: inside the engine's r 13; the roof's dish and pool at 18 (the pad at 19 lands on it), the tips to 26.
AS_TIPS = []
for _k in range(10):   # (angle, tip height, reach): the tallest fingers on the far side from the SkyPark, the shortest
    _a = _k / 10 * 2 * PI + 0.16; _c = 0.5 - 0.5 * math.cos(_a - 0.61)          # facing it, so the dish shows over them
    _t = max(17.2, min(26.0, 17.2 + 8.8 * _c ** 0.9 + 0.9 * ((_k * 7) % 3 - 1))); AS_TIPS.append((_a, _t, 10.6 + 1.3 * (_t - 17.2) / 8.8))
def as_centre(s, tip, reach): return 4.3 + (reach - 4.3) * s ** 1.05, 2.6 + (tip - 2.6) * s ** 1.35     # (radius, height): out, then up
def as_petal(a, tip, reach, S, nu, lod):
    """one finger: a broad petal, cupped (its edges curling in towards the middle), thick at the root and thinning out,
    widening from 2.7 m at the base to near touching its neighbours, its end rounded; FRP up to 89%, the skylight glass
    after it. Returns (frp, glass)"""
    d = Vector((math.cos(a), math.sin(a), 0)); tg = Vector((-d.y, d.x, 0)); tw = HD['frp'][0]; n0 = round(0.89 * S)
    C = [Vector(tuple(d * as_centre(j / S, tip, reach)[0])[:2] + (as_centre(j / S, tip, reach)[1],)) for j in range(S + 1)]
    out = []
    for j in range(S + 1):   # the outward normal: the centre line's tangent turned out from the axis
        t = (C[min(S, j + 1)] - C[max(0, j - 1)]).normalized(); out.append((d - t * d.dot(t)).normalized())
    arc = [0.0]
    for j in range(1, S + 1): arc.append(arc[-1] + (C[j] - C[j - 1]).length)
    def sec(j):
        s_ = j / S; r = as_centre(s_, tip, reach)[0]; wmax = min(3.0, r * math.sin(PI / 10) * 0.76)
        w = (1.3 + (wmax - 1.3) * min(1, s_ / 0.7) ** 0.7) * (1 - s_ ** 9) ** 0.3 + 0.08; th = 0.75 * (1 - s_) + 0.24; cup = (0.2 + 0.22 * s_) * w
        pts = []
        for side, sg in ((1, 1), (-1, -1)):   # the outer face across, then the inner face back
            us = [-1 + 2 * i / nu for i in range(nu + 1)]
            if side < 0: us = us[::-1]
            for u in us:
                lens = (1 - abs(u) ** 3) ** 0.5
                pts.append((C[j] + tg * (u * w) + out[j] * (-cup * u * u + sg * th / 2 * max(0.12, lens)), (u + 1) / 2 * 2 * w / tw, arc[j] / tw))
        return pts
    def build(j0, j1, m, uv_scale):
        bm = bmesh.new(); lay = bm.loops.layers.uv.verify(); rings = [sec(j) for j in range(j0, j1 + 1)]; V = [[bm.verts.new(q[0]) for q in rg] for rg in rings]; n = len(V[0])
        for i in range(len(V) - 1):
            for k in range(n):
                f = bm.faces.new([V[i][k], V[i][(k + 1) % n], V[i + 1][(k + 1) % n], V[i + 1][k]])
                for l, (ii, kk) in zip(f.loops, ((i, k), (i, (k + 1) % n), (i + 1, (k + 1) % n), (i + 1, k))):
                    l[lay].uv = (rings[ii][kk][1], rings[ii][kk][2]) if uv_scale else (kk / n, ii / max(1, len(V) - 1))
        if j1 == S:
            c = bm.verts.new(sum((v.co for v in V[-1]), Vector()) / n)
            for k in range(n): bm.faces.new([V[-1][k], V[-1][(k + 1) % n], c])
        bm.normal_update(); o = fix_normals(obj_from_bm(bm, 'finger', mat(m, uv='keep') if uv_scale else m))
        for pg in o.data.polygons: pg.use_smooth = True
        return o
    return build(0, n0, 'hd-frp', True), build(n0, S, 'c-glass', False)
@model('artscience', 'artscience')
def artscience(lod):
    S = 22 if lod == 0 else 9; nu = 8 if lod == 0 else 4; rs = 48 if lod == 0 else 24
    # the core, a goblet well inside the fingers' cupped inner faces (so each petal stands clear), and the roof's dish: a broad ivory bowl from a rim at 19.2 down
    # to the rain pool at 18, ribbed with steel on the near model, so it reads from the air and over the short fingers
    prof = []
    for j in range(12):
        z = 1.0 + 18.0 * j / 11; rmin = 99.0
        for a_, t_, R_ in AS_TIPS:
            if z > t_ - 0.3: continue
            s_ = max(0.0, (z - 2.6) / (t_ - 2.6)) ** (1 / 1.35); r_ = as_centre(s_, t_, R_)[0]; w_ = min(3.0, r_ * math.sin(PI / 10) * 0.76)
            rmin = min(rmin, r_ - (0.75 * (1 - s_) + 0.24) / 2 - (0.2 + 0.22 * s_) * w_ - 0.25)
        prof.append((max(3.4, min(rmin, 4.6 + 3.0 * max(0.0, (z - 8) / 11) ** 2.2)), z))   # a goblet: a slim stem, the dish's rim flaring out at the top, sky between the petals
    dish = [(prof[-1][0] + 0.2, 19.2), (6.6, 18.95), (5.2, 18.6), (3.8, 18.3), (2.5, 18.1)]
    bm = bmesh.new(); rings_ = []
    for r, z in [(5.6, 0.0), (5.9, 0.9), (5.4, 2.0)] + prof + dish:
        rings_.append([bm.verts.new((r * math.cos(k / rs * 2 * PI), r * math.sin(k / rs * 2 * PI), z)) for k in range(rs)])
    for i in range(len(rings_) - 1):
        for k in range(rs): bm.faces.new([rings_[i][k], rings_[i][(k + 1) % rs], rings_[i + 1][(k + 1) % rs], rings_[i + 1][k]])
    core = fix_normals(obj_from_bm(bm, 'core', 'c-ivory'))
    for pg in core.data.polygons: pg.use_smooth = True
    p = [core, cyl(2.5, 2.5, 0.08, rs, z=18.06, m='c-water', caps=True)]
    if lod == 0:   # steel ribs down the dish into the pool
        for k in range(20):
            a = k / 20 * 2 * PI; u = Vector((math.cos(a), math.sin(a), 0))
            p.append(tube([u * r + Vector((0, 0, z + 0.06)) for r, z in dish], 0.06, 4, 'c-steel'))
    for a, tip, reach in AS_TIPS: p += list(as_petal(a, tip, reach, S, nu, lod))
    p.append(cyl(12.8, 12.8, 0.25, rs, m='c-water'))                                   # the lily pond
    if lod == 0:
        for k in range(16):
            a = k * 2.4; r = 9.6 + (k * 5 % 3); p.append(cyl(0.9, 0.9, 0.05, 10, r * math.cos(a), r * math.sin(a), 0.26, m='c-leaf'))
    return p
artscience.smooth = True

# ---------------------------------------------------------------------------------------------------------- shared: walls and roofs
def wall_ring(w, d, z0, h, m, tw, th=None, y=0.0, sides=(0, 1, 2, 3)):
    """the four walls of a w by d storey from z0, h high, UVs by hand: each face a whole number of tw-wide bays,
    v = (z - z0) / th (th None: the tile once over the storey)"""
    hw, hd = w / 2, d / 2; c = [(-hw, -hd), (hw, -hd), (hw, hd), (-hw, hd)]; bm = bmesh.new(); lay = bm.loops.layers.uv.verify()
    for k in sides:
        (x0, y0), (x1, y1) = c[k], c[(k + 1) % 4]; L = math.hypot(x1 - x0, y1 - y0); n = max(1, round(L / tw))
        vs = [bm.verts.new((x0, y0 + y, z0)), bm.verts.new((x1, y1 + y, z0)), bm.verts.new((x1, y1 + y, z0 + h)), bm.verts.new((x0, y0 + y, z0 + h))]
        f = bm.faces.new(vs); top = 1.0 if th is None else h / th
        for l, uv_ in zip(f.loops, ((0, 0), (n, 0), (n, top), (0, top))): l[lay].uv = uv_
    bm.normal_update(); return obj_from_bm(bm, 'wall', mat(m, uv='keep') if isinstance(m, str) else m)
def eave_roof(w, d, z, over, rise, inset, lift, m='hd-temple-roof', n=6, rings=5, y=0.0, fascia='c-gold', soffit='c-red', ridge='c-charcoal'):
    """a curved tiled roof skirt over a w by d storey: from the eave line (over out, at z) up a concave curve to an inner
    rectangle inset from the wall and rise higher; the corners swept up by lift (the upturned eaves); a gold fascia,
    a red soffit under it, dark hip ridges"""
    hw, hd = w / 2 + over, d / 2 + over; iw, id_ = w / 2 - inset, d / 2 - inset
    unit = []
    for (ax, ay), (bx, by) in (((-1, -1), (1, -1)), ((1, -1), (1, 1)), ((1, 1), (-1, 1)), ((-1, 1), (-1, -1))):
        for j in range(n): t = j / n; unit.append((ax + (bx - ax) * t, ay + (by - ay) * t, abs(2 * t - 1)))
    bm = bmesh.new(); lay = bm.loops.layers.uv.verify(); R = []
    for r in range(rings + 1):
        t = r / rings; W_, D_ = hw + (iw - hw) * t, hd + (id_ - hd) * t; zz = z + rise * t ** 1.7
        R.append([bm.verts.new((ux * W_, uy * D_ + y, zz + lift * s ** 3.5 * (1 - t) ** 2)) for ux, uy, s in unit])
    per = [0.0]
    for j in range(1, len(unit) + 1): a, b = R[0][j - 1].co, R[0][j % len(unit)].co; per.append(per[-1] + (b - a).length)
    sl = [0.0]
    for r in range(1, rings + 1): sl.append(sl[-1] + (R[r][0].co - R[r - 1][0].co).length)
    N = len(unit)
    for r in range(rings):
        for j in range(N):
            f = bm.faces.new([R[r][j], R[r][(j + 1) % N], R[r + 1][(j + 1) % N], R[r + 1][j]])
            for l, (rr, jj) in zip(f.loops, ((r, j), (r, j + 1), (r + 1, j + 1), (r + 1, j))): l[lay].uv = (per[jj] / 4, sl[rr] / 4)
    if inset > 0 or True:
        f = bm.faces.new(R[-1]); [setattr(l[lay], 'uv', (l.vert.co.x / 4, l.vert.co.y / 4)) for l in f.loops]
    Rc = [[v.co.copy() for v in ring] for ring in R]
    bm.normal_update(); o = fix_normals(obj_from_bm(bm, 'roof', mat(m, uv='keep'))); p = [o]
    # the fascia: a band down from the eave line, and the soffit back to the wall
    bm = bmesh.new(); top = Rc[0]; a = [bm.verts.new(c) for c in top]; b = [bm.verts.new(c - Vector((0, 0, 0.32))) for c in top]
    wl = [bm.verts.new((ux * w / 2, uy * d / 2 + y, z - 0.5)) for ux, uy, s in unit]
    fas = []
    for j in range(N): fas.append(bm.faces.new([a[j], a[(j + 1) % N], b[(j + 1) % N], b[j]]))
    sof = [bm.faces.new([b[j], b[(j + 1) % N], wl[(j + 1) % N], wl[j]]) for j in range(N)]
    for f in sof: f.material_index = 1
    bm.normal_update(); q = fix_normals(obj_from_bm(bm, 'eave', [fascia, soffit])); p.append(q)
    if ridge:
        for ux, uy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            j = next(i for i, (a_, b_, s) in enumerate(unit) if a_ == ux and b_ == uy)
            pts = [Rc[r][j] + Vector((0, 0, 0.12)) for r in range(rings + 1)]
            p.append(tube(pts, 0.16, 5, ridge))
            p.append(tube([pts[0], pts[0] + (pts[0] - pts[1]).normalized() * 0.5 + Vector((0, 0, 0.45))], [0.16, 0.05], 5, 'c-gold'))
    return p

# ---------------------------------------------------------------------------------------------------------- Fullerton
# Real: The Fullerton Building (1928, now the hotel), Palladian, faced in grey granite, a giant order of Doric columns
# along its river front, a heavy cornice and attic, and on the roof the lantern that was once the lighthouse beam for the
# harbour. Here the engine's block 18 (x) by 22 (y) by 14, the front (-Y) to the river; the flat roof is the pad
# (r 5.5 round the middle), so the lantern sits at the front edge, its centre 9.4 m out from the pad's.
@model('fullerton', 'fullerton')
def fullerton(lod):
    W, D, p = 18, 22, []; cs = 12 if lod == 0 else 6
    p.append(box(W, D, 3.0, m='c-granite', top='c-granite'))                                   # the rusticated podium
    if lod == 0:
        for z in (0.75, 1.5, 2.25): p.append(box(W + 0.08, D + 0.08, 0.07, z=z, m='c-charcoal'))
    p.append(box(W + 0.3, D + 0.3, 0.45, z=3.0, m='c-white'))                                  # the string course
    p.append(wall_ring(W - 1.6, D - 1.6, 3.45, 9.15, 'hd-fullerton-wall', 2.4, th=5.0))     # the granite walls, a window in each bay
    p.append(box(W - 1.6, D - 1.6, 0.1, z=12.5, m='c-concrete'))
    # the colonnade: front and back every 2.4 m; the sides every 2.4 m too, set on the podium's edge
    cols = [(x, s * (D / 2 - 0.5)) for x in [-8.4 + 2.4 * k for k in range(8)] for s in (-1, 1)]
    cols += [(s * (W / 2 - 0.5), y) for y in [-8.4 + 2.4 * k for k in range(8)] for s in (-1, 1)]
    for x, y in cols:
        p.append(cyl(0.44, 0.38, 8.4, cs, x, y, 3.45, m='c-white'))
        if lod == 0: p += [cyl(0.5, 0.5, 0.3, cs, x, y, 3.45, m='c-white'), cyl(0.38, 0.52, 0.3, cs, x, y, 11.85, m='c-white'), box(1.1, 1.1, 0.25, x, y, 12.15, m='c-white')]
    # the entablature, the cornice (stepping out) and the attic with its parapet
    p += [box(W + 0.1, D + 0.1, 0.9, z=12.4, m='c-white'), box(W + 0.7, D + 0.7, 0.3, z=13.3, m='c-white'), box(W + 0.3, D + 0.3, 0.5, z=13.6, m='c-white', top='c-concrete')]
    if lod == 0:
        for s in (-1, 1):
            for k in range(36): p.append(box(0.18, 0.2, 0.18, -W / 2 + 0.25 + k * (W - 0.5) / 35, s * (D / 2 + 0.17), 13.12, m='c-white'))   # dentils
    # the river entrance: a projecting bay with a round-headed doorway, steps, and the gilt name band
    for sx in (-1, 1): p.append(box(1.2, 1.4, 12.4, sx * 3.0, -D / 2 - 0.1, 0, m='c-white'))
    p += [box(2.4, 0.2, 4.2, 0, -D / 2 + 0.48, 3.45, m='c-dark'), prism([(1.2 * math.cos(a), 7.65 + 1.2 * math.sin(a)) for a in [k / 8 * PI for k in range(9)]], 0.2, 'y', y=-D / 2 + 0.48, m='c-dark'),
          box(7.4, 1.6, 0.5, 0, -D / 2 - 0.1, 12.4, m='c-white'), box(4.4, 0.08, 0.45, 0, -D / 2 - 0.12, 12.45, m='c-gold')]
    for k in range(3): p.append(box(5 - k * 0.6, 0.45, 0.2, 0, -D / 2 - 0.95 + k * 0.4, k * 0.2, m='c-granite'))
    # the lantern: square base, two octagonal drums stepping in, a domed cap and finial; glass between the posts
    ly = -D / 2 + 1.6; lz = 14.1
    p += [box(3.0, 3.0, 1.0, 0, ly, lz, m='c-white'), box(3.3, 3.3, 0.2, 0, ly, lz + 1.0, m='c-white'),
          cyl(1.15, 1.15, 1.4, 8, 0, ly, lz + 1.2, m='c-glow'), cyl(1.35, 1.35, 0.2, 8, 0, ly, lz + 2.6, m='c-white'),
          cyl(0.8, 0.8, 1.0, 8, 0, ly, lz + 2.8, m='c-glow'), cyl(0.95, 0.95, 0.18, 8, 0, ly, lz + 3.8, m='c-white'),
          ellipsoid(0.85, 0.85, 0.7, 0, ly, lz + 3.95, 8 if lod else 12, 4 if lod else 6, 'c-white', half=True), cyl(0.06, 0.03, 0.9, 6, 0, ly, lz + 4.6, m='c-gold')]
    if lod == 0:
        for k in range(8):
            a = k / 8 * 2 * PI + PI / 8
            p += [box(0.18, 0.18, 1.4, 1.18 * math.cos(a), ly + 1.18 * math.sin(a), lz + 1.2, m='c-white'), box(0.14, 0.14, 1.0, 0.83 * math.cos(a), ly + 0.83 * math.sin(a), lz + 2.8, m='c-white')]
    return p

# ---------------------------------------------------------------------------------------------------------- Buddha Tooth Relic Temple
# Real: 2007, Tang-dynasty style, four storeys of vermilion walls and lattice windows with gold trim under dark grey
# tiled roofs whose eaves sweep up at the corners, a hip-and-gable roof on top. Here the engine's box 24 (x) by 26 (y) by
# 24, the front (-Y) to South Bridge Road; the old model topped out at 28.1, this one at about 27.
@model('buddha-tooth', 'buddha-tooth')
def buddha_tooth(lod):
    p, z = [], 0.0; n = 6 if lod == 0 else 3; rings = 5 if lod == 0 else 2
    p += [box(24, 26, 0.9, m='c-granite', top='c-granite'), box(25, 3.0, 0.3, 0, -13.6, 0, m='c-granite'), box(24.4, 1.4, 0.6, 0, -13.2, 0.3, m='c-granite')]
    z = 0.9
    storeys = ((20.4, 22.4, 5.4, 1.9, 1.6, 2.2), (17.2, 19.2, 4.2, 1.6, 1.3, 1.6), (14.0, 16.0, 4.2, 1.5, 1.2, 1.5), (10.4, 12.0, 3.8, 1.5, 0.9, 0))
    for k, (w, d, h, over, rise, inset) in enumerate(storeys):
        p.append(wall_ring(w, d, z, h, 'hd-temple-wall', 8.0 * w / 20.4 if k else 8.0))
        p.append(box(w + 0.3, d + 0.3, 0.35, z=z + h - 0.35, m='c-gold'))                   # the gilt beam under the eaves
        if lod == 0:
            for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)): p.append(cyl(0.35, 0.35, h, 8, sx * (w / 2 + 0.05), sy * (d / 2 + 0.05), z, m='c-red'))
            if k < 3:   # the balcony railing round the next storey
                p.append(box(storeys[k + 1][0] + 1.6, storeys[k + 1][1] + 1.6, 0.12, z=z + h + rise + 0.6, m='c-red'))
        z += h
        if k < 3:
            p += eave_roof(w, d, z, over, rise, inset, 1.0, n=n, rings=rings, ridge='c-charcoal' if lod == 0 else None)
            z += rise * 0.75
        else:
            p += eave_roof(w, d, z, over, 1.8, 2.2, 1.1, n=n, rings=rings, ridge='c-charcoal' if lod == 0 else None)
            # the hip-and-gable top: a steep gable roof along x, the ridge with upturned gold ends
            zg = z + 1.8; gw, gd = w - 4.4 + 1.0, d - 4.4 + 0.4
            o = prism([(-gd / 2 - 0.6, zg - 0.2), (gd / 2 + 0.6, zg - 0.2), (0, zg + 3.2)], gw + 1.6, 'x', m=mat('hd-temple-roof', uv='box'), caps='c-red'); p.append(o)
            p.append(box(gw + 1.8, 0.5, 0.6, 0, 0, zg + 3.05, m='c-charcoal'))
            for s in (-1, 1): p.append(tube([(s * (gw / 2 + 0.9), 0, zg + 3.5), (s * (gw / 2 + 1.5), 0, zg + 4.2), (s * (gw / 2 + 1.2), 0, zg + 4.6)], [0.3, 0.22, 0.08], 5, 'c-gold'))
            p.append(cyl(0.35, 0.15, 1.0, 8, 0, 0, zg + 3.3, m='c-gold'))
    # the front: a gilt doorway and two red columns under a porch roof
    p += [box(4.4, 0.3, 4.2, 0, -11.25, 0.9, m='c-gold'), box(3.2, 0.32, 3.6, 0, -11.27, 0.9, m='c-red')]
    for s in (-1, 1): p.append(cyl(0.45, 0.45, 4.6, 10, s * 3.4, -12.6, 0.9, m='c-red'))
    p += eave_roof(8.4, 3.0, 5.5, 0.9, 0.9, 0.6, 0.6, n=4, rings=2, y=-12.2, ridge=None)
    return p

# ---------------------------------------------------------------------------------------------------------- Sri Mariamman
# Real: Singapore's oldest Hindu temple (1827; the gopuram 1925), its six-tier gopuram crowded with painted plaster
# figures of deities, stepping in at every tier under a projecting cornice, a barrel-vaulted crown with kalasams. The
# compound as the old model (28 by 26, the striped wall, the hall's small domes); the gopuram 12 wide by 6 deep at the
# front (-Y), 18 high to its crown (kalasams to 19.6), the painting kept.
FIG_COLS = ('c-gold', 'c-teal', 'c-pink', 'c-yellow', 'c-red', 'c-purple', 'c-orange')
def figure(x, y, z, h, col, face=-1):
    """a little painted plaster figure: body, head, crown"""
    return [ellipsoid(0.17 * h, 0.13 * h, 0.32 * h, x, y, z + 0.32 * h, 6, 4, col), ellipsoid(0.11 * h, 0.11 * h, 0.12 * h, x, y, z + 0.74 * h, 6, 4, 'c-cream'),
            cyl(0.08 * h, 0.01, 0.2 * h, 5, x, y, z + 0.84 * h, m='c-gold')]
@model('mariamman', 'mariamman')
def mariamman(lod):
    W, D, p = 28, 26, []
    for s in (-1, 1): p += [box(W, 0.6, 5, 0, s * D / 2 - s * 0.3, m='c-cream', top='c-red'), box(0.6, D, 5, s * W / 2 - s * 0.3, 0, m='c-cream', top='c-red')]
    for k in range(-13, 14, 2): p.append(box(0.8, 0.62, 4.2, k, D / 2 - 0.3, 0.4, m='c-red'))
    p += [box(14, 16, 7, 0, 2, m='c-cream', top='c-concrete'), box(14.4, 16.4, 0.6, 0, 2, 7, m='c-red')]
    for x, y in ((-4, -2), (4, -2), (0, 6)):
        p += [cyl(1.6, 1.6, 1.2, 10, x, y, 7.6, m='c-yellow'), ellipsoid(1.6, 1.6, 2.2, x, y, 8.8, 10 if lod == 0 else 8, 6 if lod == 0 else 4, 'c-gold', half=True)]
    p.append(box(W - 2, D - 2, 0.2, m='plaza'))
    gm = mat('gopuram', uv='fit', axis='y'); gy = -D / 2 + 1
    # the base: two plain storeys with the great doorway
    p += [box(12, 6, 6, 0, gy, 0, m=gm), box(3.0, 0.2, 4.4, 0, gy - 3.02, 0, m='c-dark'), box(12.5, 6.5, 0.5, 0, gy, 5.6, m='c-cream')]
    # six tiers, each set back on all sides, each a painted band under a projecting cornice with figures along its ledge
    z = 6.1
    for k in range(6):
        w, d, h = 11.0 - 1.3 * k, 5.4 - 0.45 * k, 1.36
        p.append(box(w, d, h, 0, gy, z, m=gm))
        p += [box(w + 0.6, d + 0.6, 0.2, 0, gy, z + h, m='c-cream'), box(w + 0.35, d + 0.35, 0.12, 0, gy, z + h + 0.2, m='c-red')]
        if lod == 0:
            nf = max(3, int(w / 0.95)); hf = 1.0 - 0.05 * k
            for j in range(nf):
                x = -w / 2 + 0.55 + j * (w - 1.1) / (nf - 1)
                p += figure(x, gy - d / 2 - 0.12, z + 0.05, hf, FIG_COLS[(j + k * 3) % len(FIG_COLS)])
                if j % 2 == 0: p += figure(x, gy + d / 2 + 0.12, z + 0.05, hf, FIG_COLS[(j + k) % len(FIG_COLS)])
            for s in (-1, 1): p += figure(s * (w / 2 + 0.12), gy, z + 0.05, hf, FIG_COLS[(k + 2) % len(FIG_COLS)])
        z += h + 0.32
    # the crown: a barrel vault along x with horseshoe gable ends and five gold kalasams
    zc = z; bw = 11.0 - 1.3 * 6 + 0.6
    arc_ = [(math.cos(a) * 1.2, zc + math.sin(a) * 1.2) for a in [k / 10 * PI for k in range(11)]]
    p.append(prism(arc_, bw, 'x', y=gy, m='c-orange', caps='c-yellow'))
    for j in range(5): x = -bw / 2 + 0.35 + j * (bw - 0.7) / 4; p += [cyl(0.2, 0.2, 0.22, 6, x, gy, zc + 1.15, m='c-gold'), ellipsoid(0.18, 0.18, 0.26, x, gy, zc + 1.6, 6, 4, 'c-gold'), cyl(0.05, 0.01, 0.45, 5, x, gy, zc + 1.8, m='c-gold')]
    return p

# ---------------------------------------------------------------------------------------------------------- Singapore Flyer
# Real: 2008, 165 m, a white tubular truss rim on cable spokes, 28 air-conditioned capsules hung outside the rim, the
# wheel carried on a spindle between A-frame legs over the terminal. Here the engine's numbers: the hub 30 m up, the rim
# R 26, the capsules' centres on r 27.8 (each 3.6 deep, under the 3.8 m the cat stands off), the wheel in Blender's x-z
# plane; flyer-wheel (and flyer-wheel-lod1) is a child of the legs with its origin at the hub, as before.
@model('flyer', 'flyer')
def flyer(lod):
    H, R = 30.0, 26.0; seg = 96 if lod == 0 else 48; ts = 8 if lod == 0 else 5
    legs = []
    for sx in (-15, 15):
        for sy in (-3, 3):
            legs.append(tube([(sx, sy, 0), (sx * 0.5, sy * 0.65, 15), (0, sy * 0.3, H)], [1.0, 0.8, 0.6], ts, 'c-white'))
        if lod == 0:
            for z in (8, 18): f = 1 - z / H; legs.append(tube([(sx * f, -3 * (1 - 0.7 * z / H), z), (sx * f, 3 * (1 - 0.7 * z / H), z)], 0.25, 6, 'c-white'))
            legs.append(tube([(sx * 0.73, -2.2, 8), (sx * 0.4, 1.8, 18)], 0.18, 6, 'c-white'))
    legs.append(tube([(-15, 0, 0.5), (15, 0, 0.5)], 0.5, 6, 'c-white'))
    legs.append(tube([(0, -3.4, H), (0, 3.4, H)], 1.3, 16 if lod == 0 else 8, 'c-steel'))   # the spindle
    for s in (-1, 1): legs.append(tube([(0, s * 2.2, H), (0, s * 2.8, H)], 2.0, 16 if lod == 0 else 8, 'c-white'))   # the hub's bearing discs
    base = join(legs, 'flyer' if lod == 0 else 'flyer-lod1')
    w = []
    ring = lambda r, y: [(r * math.cos(a), y, H + r * math.sin(a)) for a in [k / seg * 2 * PI for k in range(seg)]]
    for y in (-1.3, 1.3): w.append(tube(ring(R, y), 0.42, ts, 'c-white', closed=True))      # the rim truss's two outer chords
    w.append(tube(ring(R - 1.7, 0), 0.32, ts - 2, 'c-white', closed=True))                  # and its inner chord
    nl = 32 if lod == 0 else 24
    for k in range(nl):   # the lacing: zigzag diagonals between the three chords
        a0, a1 = k / nl * 2 * PI, (k + 0.5) / nl * 2 * PI
        p0 = lambda a, r, y: (r * math.cos(a), y, H + r * math.sin(a))
        if lod == 0:
            for y in (-1.3, 1.3): w.append(tube([p0(a0, R, y), p0(a1, R - 1.7, 0)], 0.1, 4, 'c-white')); w.append(tube([p0(a1, R - 1.7, 0), p0(a0 + 2 * PI / nl, R, y)], 0.1, 4, 'c-white'))
            w.append(tube([p0(a0, R, -1.3), p0(a0, R, 1.3)], 0.1, 4, 'c-white'))
        else:
            w.append(tube([p0(a0, R, -1.3), p0(a1, R, 1.3)], 0.12, 3, 'c-white'))
    ns = 32 if lod == 0 else 16
    for k in range(ns):   # cable spokes from the hub's ends to the rim, crossing
        a = k / ns * 2 * PI; sy = 1 if k % 2 else -1
        w.append(tube([(0, sy * 2.6, H), ((R - 1.7) * math.cos(a), -sy * 0.2, H + (R - 1.7) * math.sin(a))], 0.07, 3, 'c-steel'))
    for k in range(28):   # the capsules: a glass pill along y in a white frame, hung on the rim
        a = k / 28 * 2 * PI; cx, cz = 27.8 * math.cos(a), H + 27.8 * math.sin(a)
        q = 10 if lod == 0 else 6
        bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=q, v_segments=q // 2 + 2, radius=1)
        for v in bm.verts: v.co = Vector((v.co.x * 1.25, (v.co.y * 0.55 + (0.95 if v.co.y > 0 else -0.95 if v.co.y < 0 else 0)) * 1.0, v.co.z * 1.25)) + Vector((cx, 0, cz))
        w.append(obj_from_bm(bm, 'capsule', 'glass-clear'))
        if lod == 0:
            for y in (-0.95, 0.95): w.append(tube([(cx + 1.28 * math.cos(b), y, cz + 1.28 * math.sin(b)) for b in [j / 10 * 2 * PI for j in range(10)]], 0.08, 3, 'c-white', closed=True))
            w.append(box(1.6, 1.4, 0.12, cx, 0, cz - 0.9, m='c-white'))
            w.append(tube([(cx, 0, cz), (R * math.cos(a), 0, H + R * math.sin(a))], 0.12, 4, 'c-steel'))
    wheel = join(w, 'flyer-wheel' if lod == 0 else 'flyer-wheel-lod1')
    wheel.data.transform(Matrix.Translation((0, 0, -H))); wheel.location = (0, 0, H); wheel.parent = base
    return base

@model('flyer', 'flyer-terminal')
def flyer_terminal(lod):
    # 50 (x) by 14 (y) by 8: a three-storey glass hall with white floor slabs and fins, a white roof edge curving out over
    # the glass, a garden on the roof (the pad, at local x 17)
    p = [box(49, 13, 6.8, m='c-glass', top='c-white'), box(50.6, 14.6, 0.5, z=7.5, m='c-white', top='grass')]
    p.append(prism([(-7.3, 6.8), (7.3, 6.8), (7.6, 7.2), (7.3, 7.6), (-7.3, 7.6), (-7.6, 7.2)], 50.8, 'x', m='c-white'))
    if lod == 0:
        for z in (2.3, 4.6): p.append(box(49.3, 13.3, 0.25, z=z, m='c-white'))
        for x in [-24 + 2 * k for k in range(25)]: p += [box(0.12, 13.2, 6.8, x, 0, 0, m='c-white')]
        p.append(box(8, 1.4, 0.3, -14, -7.0, 3.2, m='c-white'))   # the entrance canopy, within the block
        for x in (-20, -8, 3, 23): p.append(cyl(1.4, 1.2, 0.6, 10, x, 4.5, 8.0, m='c-leaf'))
    else:
        for x in range(-24, 25, 6): p.append(box(0.3, 13.2, 6.8, x, 0, 0, m='c-white'))
    return p

# ---------------------------------------------------------------------------------------------------------- National Stadium
# Real: 2014, the world's largest free-spanning dome, 310 m across, ribbed in silver, its roof opening over the pitch
# with retractable panels, the lower dome banded in stripes of louvres. Here inside the engine's dome rx 40, h 26.
@model('stadium', 'stadium')
def stadium(lod):
    seg, rings = (64, 20) if lod == 0 else (32, 10)
    ox, oy = 15.0, 22.0   # the opening's half axes in plan
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings * 2, radius=1)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -1e-4], context='VERTS')
    for v in bm.verts: v.co = Vector((v.co.x * 40, v.co.y * 40, v.co.z * 26))
    hole = [f for f in bm.faces if (f.calc_center_median().x / ox) ** 2 + (f.calc_center_median().y / oy) ** 2 < 1]
    for f in hole: f.material_index = 2   # the opening, closed in translucent ETFE (the solid dome stays whole, so the hero can stand on it)
    for f in bm.faces:   # the stripes: alternating bands of silver cladding and darker louvres below the crown
        if f.material_index == 2: continue
        i = int(math.asin(min(1.0, f.calc_center_median().z / 26)) / (PI / 2) * rings * 2); f.material_index = 1 if (i % 4 in (1, 2) and i < rings * 1.2) else 0
    bm.normal_update(); dome = fix_normals(obj_from_bm(bm, 'dome', [mat('stadium', uv='box'), 'c-louvre', 'glass-clear'])); p = [dome]
    for pg in dome.data.polygons: pg.use_smooth = True
    def on_dome(x, y, lift=0.35):
        q = 1 - (x / 40) ** 2 - (y / 40) ** 2; return Vector((x, y, 26 * math.sqrt(max(0.0, q)) + lift))
    # the ribs: arches over the dome along y, broken by the opening, and the ring beam round it
    nr = 15 if lod == 0 else 9
    for k in range(nr):
        x = -37 + 74 * k / (nr - 1); ry = 40 * math.sqrt(max(0, 1 - (x / 40) ** 2)) * 0.995
        ys = [-ry + 2 * ry * j / 24 for j in range(25)]
        run = []
        for y in ys:
            if (x / ox) ** 2 + (y / oy) ** 2 < 1.05:
                if len(run) > 1: p.append(tube([on_dome(x, yy) for yy in run], 0.32, 5, 'c-steel'))
                run = []
            else: run.append(y)
        if len(run) > 1: p.append(tube([on_dome(x, yy) for yy in run], 0.32, 5, 'c-steel'))
    rim = [on_dome(ox * 1.04 * math.cos(a), oy * 1.04 * math.sin(a), 0.5) for a in [j / 40 * 2 * PI for j in range(40)]]
    p.append(tube(rim, 0.55, 6, 'c-white', closed=True))
    # the retractable roof's two panels, parked open each side of the opening
    for s in (-1, 1):
        bm = bmesh.new(); grid = []
        for i in range(7):
            x = s * (ox * 0.15 + ox * 0.95 * i / 6)
            grid.append([bm.verts.new(on_dome(x, -oy * 0.85 + 2 * oy * 0.85 * j / 8, 0.9 + 0.3 * (1 - abs(j / 4 - 1)))) for j in range(9)])
        for i in range(6):
            for j in range(8): bm.faces.new([grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]])
        bm.normal_update(); pan = fix_normals(obj_from_bm(bm, 'panel', 'glass-clear')); p.append(pan)
        for x in (s * ox * 0.15, s * ox * 1.1): p.append(tube([on_dome(x, -oy * 0.85 + 2 * oy * 0.85 * j / 8, 1.0) for j in range(9)], 0.25, 4, 'c-steel'))
    # inside, seen through the opening: the pitch and the red seating bowl
    p.append(ellipsoid(12, 18, 0.1, 0, 0, 0.3, 24, 4, 'c-pitch', half=True))
    bm = bmesh.new(); R_ = []
    for r, z in ((1.0, 0.4), (1.2, 3.5), (1.42, 7.0), (1.6, 10.0)):
        R_.append([bm.verts.new((12 * r * math.cos(a) + 3 * (r - 1) * math.cos(a), 18 * r * math.sin(a) + 3 * (r - 1) * math.sin(a), z)) for a in [j / 32 * 2 * PI for j in range(32)]])
    for i in range(3):
        for j in range(32): bm.faces.new([R_[i][j], R_[i][(j + 1) % 32], R_[i + 1][(j + 1) % 32], R_[i + 1][j]])
    bm.normal_update(); p.append(fix_normals(obj_from_bm(bm, 'bowl', 'c-seat')))
    p.append(cyl(40.4, 40.4, 3.0, seg, m='c-concrete', caps=False))
    if lod == 0:
        for k in range(48): a = k / 48 * 2 * PI; p.append(box(0.5, 0.5, 3.4, 40.5 * math.cos(a), 40.5 * math.sin(a), 0, m='c-white'))
    return p

# ---------------------------------------------------------------------------------------------------------- export and checks
def export_all():
    for m in bpy.data.materials:
        if m.name in COLOURS or m.name in EMBED or not m.use_nodes: continue
        for n in [n for n in m.node_tree.nodes if n.type == 'TEX_IMAGE']: m.node_tree.nodes.remove(n)
        if 'Principled BSDF' in m.node_tree.nodes: m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (1, 1, 1, 1)
    paths = {}
    for f in sorted({f for f, _ in MODELS.values()}):
        objs = [o for ff, o in MODELS.values() if ff == f]
        for o in objs: o.location = o.location if o.parent else (0, 0, 0)
        sel(objs + [c for o in objs for c in o.children_recursive])
        path = os.path.join(OUT, f + '.glb')
        bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=False, export_animations=False,
                                  export_image_format='WEBP', export_meshopt_compression_enable=True, export_yup=True)
        paths[f] = path; print('EXPORTED', path, os.path.getsize(path), flush=True)
    return paths

def check(paths):
    """loads each glb back: it decodes, every mesh has UVs, node names, materials, triangles and three.js bounds"""
    rep = {}
    for f, path in paths.items():
        reset(); bpy.ops.import_scene.gltf(filepath=path)
        for o in bpy.data.objects:
            if o.type != 'MESH': continue
            me = o.data; mw = o.matrix_world; vs = [mw @ v.co for v in me.vertices]
            mn = Vector([min(v[i] for v in vs) for i in range(3)]); mx = Vector([max(v[i] for v in vs) for i in range(3)])
            ims = sorted({n.image.name for s in o.material_slots if s.material and s.material.node_tree for n in s.material.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image})
            rep[o.name] = {'file': f'hd/{f}.glb', 'parent': o.parent.name if o.parent else None, 'tris': sum(len(p.vertices) - 2 for p in me.polygons), 'uv': len(me.uv_layers) > 0,
                           'mats': sorted({s.material.name for s in o.material_slots if s.material}), 'images': ims,
                           'three_min': [round(mn.x, 2), round(mn.z, 2), round(-mx.y, 2)], 'three_max': [round(mx.x, 2), round(mx.z, 2), round(-mn.y, 2)], 'kb': os.path.getsize(path) // 1024}
    for k, v in rep.items(): print('CHECK', k, json.dumps(v), flush=True)
    bad = [k for k, v in rep.items() if not v['uv']]
    if bad: raise SystemExit(f'no UVs on {bad}')
    return rep


# ---------------------------------------------------------------------------------------------------------- renders
# each sheet subject: the nodes drawn together (new and old), where the scene puts them relative to each other (Blender
# coords), and the scale the scene gives them (the Esplanade's unit dome)
SUBJECTS = {
    'merlion': (['merlion', 'merlion-spout'], 'bay', {}, None), 'mbs': (['mbs'], 'bay', {}, None),
    'esplanade': (['esplanade-dome'], 'bay', {}, (15, 13, 13)), 'helix': (['helix'], 'bay', {}, None), 'artscience': (['artscience'], 'bay', {}, None),
    'fullerton': (['fullerton'], 'river', {}, None), 'buddha-tooth': (['buddha-tooth'], 'chinatown', {}, None), 'mariamman': (['mariamman'], 'chinatown', {}, None),
    'flyer': (['flyer', 'flyer-terminal'], 'kallang', {'flyer-terminal': (0, -13, 0)}, None), 'stadium': (['stadium'], 'kallang', {}, None),
}
def base_name(n): return n.split('.')[0] if n.split('.')[-1].isdigit() else n
def toonify(m):
    """a stand-in for the scene's toon material: the base colour (its map, the hd/ or shared tile by name, or the flat
    colour) under a three-step light ramp, nothing else (the scene drops normal maps)"""
    n = base_name(m.name); nt = m.node_tree; img = None; col = (1, 1, 1, 1)
    if nt:
        for x in nt.nodes:
            if x.type == 'TEX_IMAGE' and x.image and 'normal' not in x.image.name.lower() and not any(l.to_node.type == 'NORMAL_MAP' for l in x.outputs['Color'].links): img = x.image
        b = next((x for x in nt.nodes if x.type == 'BSDF_PRINCIPLED'), None)
        if b: col = tuple(b.inputs['Base Color'].default_value)
    if n in COLOURS: col = (*COLOURS[n], 1)
    elif img is None and os.path.exists(tex_path(n)): img = bpy.data.images.load(tex_path(n), check_existing=True)
    m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); N, L = nt.nodes, nt.links
    out = N.new('ShaderNodeOutputMaterial'); em = N.new('ShaderNodeEmission')
    d = N.new('ShaderNodeBsdfDiffuse'); s2r = N.new('ShaderNodeShaderToRGB'); L.new(d.outputs[0], s2r.inputs[0])
    ramp = N.new('ShaderNodeValToRGB'); ramp.color_ramp.interpolation = 'CONSTANT'; e = ramp.color_ramp.elements
    e[0].position = 0.0; e[0].color = (0.5, 0.52, 0.6, 1); e[1].position = 0.08; e[1].color = (0.78, 0.78, 0.8, 1); e3 = e.new(0.3); e3.color = (1.0, 0.98, 0.95, 1)
    bw = N.new('ShaderNodeRGBToBW'); L.new(s2r.outputs['Color'], bw.inputs[0]); L.new(bw.outputs[0], ramp.inputs[0])
    mul = N.new('ShaderNodeMix'); mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.inputs['Factor'].default_value = 1.0
    if img:
        t = N.new('ShaderNodeTexImage'); t.image = img; L.new(t.outputs['Color'], mul.inputs['A'])
    else: mul.inputs['A'].default_value = col
    L.new(ramp.outputs['Color'], mul.inputs['B']); L.new(mul.outputs['Result'], em.inputs['Color'])
    alpha = 0.35 if n == 'glass-clear' else 0.7 if n == 'c-water' else None
    if n == 'c-light': em.inputs['Strength'].default_value = 1.6; L.new(em.outputs[0], out.inputs[0]); em.inputs['Color'].default_value = col; L.remove(em.inputs['Color'].links[0]); return
    if alpha is not None or (img and n == 'palm'):
        tr = N.new('ShaderNodeBsdfTransparent'); mx = N.new('ShaderNodeMixShader')
        if alpha is not None: mx.inputs['Fac'].default_value = alpha
        else: L.new(t.outputs['Alpha'], mx.inputs['Fac'])
        L.new(tr.outputs[0], mx.inputs[1]); L.new(em.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], out.inputs[0]); m.surface_render_method = 'BLENDED' if alpha else 'DITHERED'
    else: L.new(em.outputs[0], out.inputs[0])
def import_nodes(path, names, offs, scale, suffix=''):
    """imports a glb and keeps only the named nodes (and their children), placed as the scene places them"""
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=path); new = [o for o in bpy.data.objects if o not in before]
    keep = set()
    for nm in names:
        o = next((o for o in new if o.name == nm + suffix or base_name(o.name) == nm + suffix), None)
        if o is None: continue
        keep.add(o); keep.update(o.children_recursive)
        if nm in offs: o.location = Vector(offs[nm])
        if scale: o.scale = (scale[0], scale[1], scale[2])
    for o in new:
        if o not in keep and not any(o in k.children_recursive for k in keep): bpy.data.objects.remove(o)
    return [o for o in keep]
def bounds(objs):
    C.view_layer.update(); vs = [o.matrix_world @ v.co for o in objs if o.type == 'MESH' for v in o.data.vertices]
    return Vector([min(v[i] for v in vs) for i in range(3)]), Vector([max(v[i] for v in vs) for i in range(3)])
SIDE = {'mbs': (0, 1, 0)}   # the side view's axis: the Merlion's profile from +X, MBS's wishbone towers from the north (+Y)
prefix_subject = ['']
CHASE_Z = {'artscience': 22.0}   # the ArtScience chase comes in to land on its pad (19), 3 m over it,
CHASE_AZ = {'artscience': 35}    # from the SkyPark, the pad before it in stage 2
def render_set(objs, folder, prefix):
    main = [o for o in objs if o.parent is None][:1]; mn, mx = bounds(main + main[0].children_recursive); c = (mn + mx) / 2; size = (mx - mn).length; h = mx.z
    cam = SC.camera; views = []
    for k, az in enumerate((-135, -45, 45, 135)):   # front-left, front-right, back-right, back-left (front is -Y)
        a = math.radians(az); d = Vector((math.cos(a), math.sin(a), 0.42)).normalized() * size * 1.65; views.append((f'turn{k}', c + d, c, 40))
    a = math.radians(-120); views.append(('game120', Vector((c.x + 120 * math.cos(a), c.y + 120 * math.sin(a), max(14, h * 0.6))), c, 62))
    rr = max(mx.x - mn.x, mx.y - mn.y) / 2; a = math.radians(CHASE_AZ.get(prefix_subject[0], -70)); hero = Vector((c.x + (rr + 7) * math.cos(a), c.y + (rr + 7) * math.sin(a), CHASE_Z.get(prefix_subject[0], min(h * 0.55, 30))))
    views.append(('chase', hero + Vector((math.cos(a), math.sin(a), 0)) * 9 + Vector((0, 0, 3.2)), Vector((c.x, c.y, hero.z + 1)), 62))
    ax = Vector(SIDE.get(prefix_subject[0], (1, 0, 0)))   # the side profile: straight across, at mid-height
    views.append(('side', c + ax * size * 1.5, c, 40))
    for nm, at, look, fov in views:
        cam.location = at; cam.rotation_euler = (look - at).to_track_quat('-Z', 'Y').to_euler(); cam.data.sensor_fit = 'VERTICAL'; cam.data.angle_y = math.radians(fov) if fov == 62 else cam.data.angle_y
        if fov != 62: cam.data.lens = 45
        SC.render.filepath = os.path.join(folder, f'{prefix}-{nm}.png'); bpy.ops.render.render(write_still=True)
def render_all(paths):
    for subj, (names, oldf, offs, scale) in SUBJECTS.items():
        if subj not in paths: continue
        folder = os.path.join(SHEETS, 'renders', subj); os.makedirs(folder, exist_ok=True); prefix_subject[0] = subj
        for prefix, path, suffix in (('old', os.path.join(TEX, oldf + '.glb'), ''), ('new', paths[subj], ''), ('lod1', paths[subj], '-lod1')):
            reset(); scene_setup()
            nms = names if suffix == '' else [n for n in names]
            objs = import_nodes(path, nms, {k + suffix: v for k, v in offs.items()} if suffix else offs, scale, suffix)
            if suffix and not objs: continue
            if suffix:   # the lod1 subject: the far nodes, plus any node with no far version
                objs += import_nodes(path, [n for n in names if not any(base_name(o.name) == n + suffix for o in objs)], offs, scale) if len(objs) < len(names) else []
            for m in bpy.data.materials: toonify(m)
            render_set(objs, folder, prefix)
        print('RENDERED', subj, flush=True)
def scene_setup():
    SC = bpy.context.scene; SC.render.engine = 'BLENDER_EEVEE'; SC.view_settings.view_transform = 'Standard'; SC.render.resolution_x = 480; SC.render.resolution_y = 400
    wd = bpy.data.worlds.new('w'); wd.use_nodes = True; wd.node_tree.nodes['Background'].inputs[0].default_value = (0.62, 0.78, 0.92, 1); wd.node_tree.nodes['Background'].inputs[1].default_value = 0.35; SC.world = wd
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 4.0; sun.rotation_euler = (0.8, 0.15, -0.9); SC.collection.objects.link(sun)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); SC.collection.objects.link(cam); SC.camera = cam; cam.data.clip_end = 3000; cam.data.clip_start = 0.3
    gp = bpy.data.objects.new('ground', bpy.data.meshes.new('g')); SC.collection.objects.link(gp)
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=600); bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 0, -0.02)); bm.to_mesh(gp.data); bm.free()
    gm = bpy.data.materials.new('ground'); gm.use_nodes = True; gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.42, 0.5, 0.42, 1); gp.data.materials.append(gm)

# ---------------------------------------------------------------------------------------------------------- main
paths = export_all()
rep = check(paths)
if SHEETS:
    os.makedirs(SHEETS, exist_ok=True); json.dump(rep, open(os.path.join(SHEETS, 'check.json'), 'w'), indent=1)
    render_all(paths)
print('DONE', json.dumps({k: v['tris'] for k, v in rep.items()}))
