# Skyline Guardians, landmarks round: high-quality stylised models of Singapore's icons, drop-in replacements for the
# districts round's landmark nodes (art/blender/skyline_city.py). Each landmark is its own meshopt glb in
# public/art/skyline/hd/, with the same node names as before plus a '<name>-lod1' at about a third of the triangles:
#   merlion.glb       merlion, merlion-lod1, merlion-spout        (from a generated mesh, baked albedo + normal map, embedded)
#   mbs.glb           mbs, mbs-lod1
#   esplanade.glb     esplanade-dome (spikes as geometry), esplanade-dome-lod1 (a smooth shell, the spikes baked in)
#   helix.glb         helix, helix-lod1
#   artscience.glb    artscience, artscience-lod1
#   fullerton.glb     fullerton, fullerton-lod1
#   buddha-tooth.glb  buddha-tooth, buddha-tooth-lod1
#   mariamman.glb     mariamman, mariamman-lod1                   (the gopuram from a generated mesh, baked albedo, embedded)
#   flyer.glb         flyer (child flyer-wheel), flyer-lod1 (child flyer-wheel-lod1), flyer-terminal, flyer-terminal-lod1
#   stadium.glb       stadium, stadium-lod1
#
#   blender -b -P art/blender/skyline_landmarks.py -- [--src DIR] [--out public/art/skyline/hd] [--only merlion,mbs]
#                                                     [--sheets DIR] [--fast] [--from-mesh name=mesh.glb,...] [--paintings DIR]
# --src     the Codex paintings (<name>.png, see docs/skyline-landmarks.md); they are turned into 1024 webp tiles in --out
#           when the webp is missing. Defaults to $SKYLINE_LANDMARKS_SRC.
# --sheets  renders every landmark, new and old, from the re-imported glbs, from six views (four turntable angles, one at
#           game distance, 120 m, and one from the chase camera close up), into DIR/renders/, with check.json.
# --fast    lower bake samples, for quick looks.
# --from-mesh  the generated meshes (Hunyuan3D-2.1 glbs, see docs/skyline-landmarks.md), as name=path pairs for merlion
#           and mariamman; a bare path is the Merlion's. Each may also come from $SKYLINE_<NAME>_MESH
#           (SKYLINE_MARIAMMAN_MESH, ...). A landmark without its mesh is not rebuilt and its glb is
#           left as it is (and --only naming it stops with a message).
# --paintings  the folder with the Codex paintings the meshes were made from (painted-mariamman.png, ...), projected back
#           onto them for their colour; defaults to $SKYLINE_LANDMARKS_PAINTINGS, then each mesh's own folder.
# Every glb is loaded back after export and checked: it decodes, every mesh has UVs, the node names and materials are
# as the contract says; the report is printed (CHECK ...) and written to the sheets folder as check.json when --sheets is given.
#
# Contract with the scene (lib/skyline-city.ts swaps every material for its toon one by name), as skyline_city.py, plus:
# - Each model is one node, its origin the middle of its base, its front facing +z in three.js (-Y in Blender), metres.
# - A material named hd-<tex> carries no image: the scene loads hd/<tex>.webp (in public/art/skyline/) with
#   RepeatWrapping and repeat (1, 1), the UVs being in tile units like every other tile.
# - hd-merlion and hd-esplanade carry their baked albedo (ambient occlusion (and cavity) already multiplied in, so it reads
#   with the base colour map alone) and a tangent-space normal map, embedded as webp.
# - hd-mariamman (LOD0) and its -far twin (LOD1) carry an embedded albedo only.
# - Other names (c-*, glass-clear, c-water, c-light, palm, plaza, steel, stadium, skypark-top) mean what they
#   mean in skyline_city.py, with the same colours, since the scene caches one material per name across every glb.
import bpy, bmesh, math, os, sys, json, random, time
from mathutils import Vector, Matrix, noise
import numpy as np
A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def arg(k, d=None): return A[A.index(k) + 1] if k in A else d
HERE = os.path.dirname(os.path.abspath(__file__)); TEX = os.path.normpath(os.path.join(HERE, '..', '..', 'public', 'art', 'skyline'))
OUT = arg('--out', os.path.join(TEX, 'hd')); SRC = arg('--src', os.environ.get('SKYLINE_LANDMARKS_SRC')); SHEETS = arg('--sheets')
ONLY = set(arg('--only', '').split(',')) - {''}; FAST = '--fast' in A
GENERATED = ('merlion', 'mariamman')   # the landmarks made from a generated mesh
def mesh_sources():
    """name -> generated mesh, from --from-mesh (name=path pairs; a bare path is the Merlion's) and $SKYLINE_<NAME>_MESH"""
    out = {}
    for part in (arg('--from-mesh') or '').split(','):
        if part: k, p = part.split('=', 1) if '=' in part else ('merlion', part); out[k] = p
    for k in GENERATED:
        e = os.environ.get('SKYLINE_' + k.upper().replace('-', '_') + '_MESH')
        if e and k not in out: out[k] = e
    bad = set(out) - set(GENERATED)
    if bad: raise SystemExit(f'--from-mesh: no generated landmark called {sorted(bad)}')
    return out
SOURCES = mesh_sources(); PAINTINGS = arg('--paintings', os.environ.get('SKYLINE_LANDMARKS_PAINTINGS'))
PI = math.pi
os.makedirs(OUT, exist_ok=True)
def reset():
    global C, SC
    bpy.ops.wm.read_factory_settings(use_empty=True); C = bpy.context; SC = C.scene
reset()

# ---------------------------------------------------------------------------------------------------------- textures
# the Codex tiles (prompts in docs/skyline-landmarks.md): name -> tile size in metres (width, height)
HD = {'mbs-glass': (11, 11), 'esplanade-glass': (3.2, 3.2), 'frp': (7, 7), 'fullerton-wall': (2.4, 5.0), 'temple-wall': (8, 4.6), 'temple-roof': (4, 4),
      'merlion-mosaic': (1.17, 1.2), 'merlion-granite': (3.1, 1.67)}
# every tile lives in hd/; the merlion-* tiles (mosaic, granite) are only the bake's sources (the Merlion's own albedo is graded with them), kept so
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
EMBED = {'hd-merlion', 'hd-esplanade', 'hd-mariamman', 'hd-mariamman-far'}   # baked here, embedded in the glb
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
    elif name in EMBED:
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
# ---------------------------------------------------------------------------------------------------------- generated meshes
# The Merlion and Sri Mariamman's gopuram are made from generated meshes: a Codex painting of each, turned into a mesh
# by Hunyuan3D-2.1 (docs/skyline-landmarks.md). The Merlion's mesh came with its own texture. The gopuram's is
# untextured, so its colour is its painting, projected back onto them
# from the view it was painted from (found by matching the mesh's silhouette to the painting's), mirrored or turned onto
# the sides the painting doesn't show, over colour zones by height and slope for what no view reaches.
PAINTED = {'mariamman': 'painted-mariamman.png'}
def gen_import(path, name, cut=None):
    """a generated mesh: imported (the glTF importer turns it Z-up, glTF's front, +z, on -Y), welded and its floating bits
    dropped (any loose part under 2% of the main one's vertices). cut(co) -> a mask of vertices to delete first"""
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]; ms = [o for o in new if o.type == 'MESH']
    for o in ms: o.data.transform(o.matrix_world); o.parent = None; o.matrix_world = Matrix()
    for o in new:
        if o.type != 'MESH': bpy.data.objects.remove(o)
    hi = join(ms, name, smooth=True, auto_uv=False) if len(ms) > 1 else ms[0]; hi.name = name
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
def gen_model(file, node, key, fn):
    """registers a landmark made from a generated mesh, like the Merlion: only when its mesh is given"""
    if key in SOURCES: model(file, node)(fn)
    elif key in ONLY: raise SystemExit(f'{key} is made from its generated mesh: pass --from-mesh {key}=<glb> (docs/skyline-landmarks.md)')
    elif not ONLY: print(f'SKIP {key}: no --from-mesh, so hd/{file}.glb is kept as it is', flush=True)
# ---------------------------------------------------------------------------------------------------------- the Merlion
# Real: 8.6 m tall, cement-fibre (Lim Nang Seng, 1972), at Merlion Park since 2002: a lion's head in a hood of fluted
# locks, the mouth wide open with the jet, on a fish body of big scales; it stands on a wave base of blue glazed mosaic on
# a grey granite pedestal.
# Made from a generated mesh (--from-mesh, see docs/skyline-landmarks.md): a Codex painting of the statue, turned into a
# textured 40k-triangle mesh by Hunyuan3D-2.1. Here that mesh is welded and cleared of floating bits, fitted to the
# engine's solid (a cylinder r 3 and 10 high): the pedestal's rim made a circle of r 2.95 (the generated one came out
# oval, deeper than wide) and the crown at 10.7 (as before); the face is on -Y as the importer leaves it. Then it is
# decimated to 23k (LOD0) and 7.5k (LOD1), and its painting baked onto fresh UVs and regraded to the arcade's look: cool
# off-white concrete, the waves' troughs in blue mosaic, the pedestal grey granite. The jet leaves the mouth, found on
# the mesh by casting rays at the face.
MER_H, MER_R = 10.7, 2.95
MER_PED = 1.3      # the pedestal's top (m), after the fit
MER_WAVES = 3.4    # the waves reach no higher than this; above it is all statue
MER_LIMIT = (2.6, 2.98)   # a soft radial limit above the pedestal: nothing pokes out past the engine's solid
LOD0, LOD1 = 23000, 7500
MESH = SOURCES.get('merlion')
DEBUG = os.environ.get('SKYLINE_MERLION_DEBUG')   # a folder for the raw bakes and the mouth's depth map
MOUTH = [None]     # the middle of the open mouth (Blender coords, after the fit), measured on the mesh
def merlion_source(path):
    """the generated mesh (gen_import), fitted: the pedestal's rim made a circle of r MER_R round the origin, its foot at 0
    and the crown at MER_H"""
    hi = gen_import(path, 'merlion-hi'); me = hi.data
    co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    z0, z1 = co[:, 2].min(), co[:, 2].max(); foot = co[co[:, 2] < z0 + 0.02 * (z1 - z0)]
    cx, cy = (foot[:, 0].min() + foot[:, 0].max()) / 2, (foot[:, 1].min() + foot[:, 1].max()) / 2
    sx, sy = MER_R / ((foot[:, 0].max() - foot[:, 0].min()) / 2), MER_R / ((foot[:, 1].max() - foot[:, 1].min()) / 2); sz = MER_H / (z1 - z0)
    co = (co - (cx, cy, z0)) * (sx, sy, sz)
    head = co[co[:, 2] > 0.75 * MER_H]
    if head[:, 1].min() > -0.5 * MER_R: raise SystemExit('the generated Merlion does not face -Y (glTF +z): turn it before the fit')
    # the soft radial limit: past MER_LIMIT[0] the reach is eased in so it never passes MER_LIMIT[1] (the tail's fin tips)
    r0, r1 = MER_LIMIT; r = np.hypot(co[:, 0], co[:, 1]); out = (r > r0) & (co[:, 2] > MER_PED + 0.2)
    k = np.ones_like(r); k[out] = (r0 + (r1 - r0) * np.tanh((r[out] - r0) / (r1 - r0))) / r[out]; co[:, :2] *= k[:, None]
    me.vertices.foreach_set('co', co.ravel()); me.update()
    print('MERLION fit', 'scale', [round(float(x), 3) for x in (sx, sy, sz)], 'limited', int(out.sum()), 'verts', flush=True)
    return hi
def merlion_find_mouth(hi):
    """the open mouth, from rays cast at the face from the front (-Y): below the nose, a deep hole between the jaws. Returns
    its middle at the lips (Blender coords)"""
    from mathutils.bvhtree import BVHTree
    bvh = BVHTree.FromPolygons([v.co for v in hi.data.vertices], [p.vertices for p in hi.data.polygons])
    st = 0.04; xs = np.arange(-1.6, 1.6, st); zs = np.arange(0.7 * MER_H, 0.95 * MER_H, st); D = np.full((len(zs), len(xs)), np.nan)
    for i, z in enumerate(zs):
        for j, x in enumerate(xs):
            h = bvh.ray_cast(Vector((x, -20, z)), Vector((0, 1, 0)))
            if h[0] is not None: D[i, j] = h[0].y
    ni, nj = np.unravel_index(np.nanargmin(D), D.shape); yn = D[ni, nj]     # the nose: the front-most point
    # below the nose, near the face's middle: cells far deeper than the muzzle with the face above and below them
    deep = np.zeros_like(D, bool)
    for i in range(len(zs)):
        if not (zs[ni] - 1.6 < zs[i] < zs[ni] - 0.15): continue
        for j in range(len(xs)):
            if abs(xs[j] - xs[nj]) > 0.7 or np.isnan(D[i, j]) or D[i, j] - yn < 0.6: continue
            col = D[:, j]; up, dn = col[i + 1:i + 30], col[max(0, i - 30):i]
            if np.nanmin(up, initial=99) - yn < 0.45 and np.nanmin(dn, initial=99) - yn < 0.6: deep[i, j] = True
    if deep.sum() < 4: raise SystemExit('no open mouth found on the generated Merlion')
    ii, jj = np.nonzero(deep); mx, mz = float(xs[jj].mean()), float(zs[ii].mean())
    rim = [D[i, j] for i, j in zip(*np.nonzero(~deep & ~np.isnan(D))) if abs(xs[j] - mx) < 0.5 and abs(zs[i] - mz) < 0.5]
    my = float(np.percentile(rim, 30))   # the lips' plane
    if DEBUG:
        img = np.nan_to_num((D - yn) / 2.0, nan=1.0).clip(0, 1); rgb = np.stack([img, img, img], -1); rgb[deep] = (1, 0, 0)
        im = bpy.data.images.new('mouth-depth', len(xs), len(zs)); im.pixels.foreach_set(np.concatenate([rgb, np.ones_like(img)[..., None]], -1).astype(np.float32).ravel())
        im.filepath_raw = os.path.join(DEBUG, 'mouth-depth.png'); im.file_format = 'PNG'; im.save()
    print('MERLION nose', round(float(xs[nj]), 2), round(float(yn), 2), round(float(zs[ni]), 2), 'mouth', round(mx, 2), round(my, 2), round(mz, 2), 'cells', int(deep.sum()), flush=True)
    return Vector((mx, my, mz))
def merlion_unwrap(lo):
    """smart UVs with the pedestal given less of the map than the statue: unwrap a copy with it shrunk, then copy its UVs
    back (same topology)"""
    tmp = lo.copy(); tmp.data = lo.data.copy(); link(tmp)
    for v in tmp.data.vertices:
        if v.co.z < MER_PED + 0.02: v.co = v.co * 0.45
    unwrap(tmp, 0.003)
    src, dst = tmp.data.uv_layers.active.data, (lo.data.uv_layers.active or lo.data.uv_layers.new()).data
    buf = np.empty(len(src) * 2, np.float32); src.foreach_get('uv', buf); dst.foreach_set('uv', buf)
    bpy.data.objects.remove(tmp)
def tile_np(name):
    im = bpy.data.images.load(tex_path(name), check_existing=True); a = img_np(im)[..., :3].copy(); return a
def tile_at(t, u, v):
    """samples a tile (h, w, 3) at UV (u, v) in tile units, wrapping, nearest"""
    h, w = t.shape[:2]; return t[(np.floor((v % 1) * h).astype(int)) % h, (np.floor((u % 1) * w).astype(int)) % w]
def merlion_grade(src, ao, pos, nob):
    """the generated painting, regraded: src (linear RGB from the bake), ao, pos (metres, Blender) -> the albedo (sRGB, as
    an 8-bit image's pixels hold it; the tiles' pixels are sRGB too).
    The concrete keeps the painting's light and shade only as a soft detail (its warm cream and any light baked into it go),
    tinted a cool off-white; the waves' blue troughs become the Codex mosaic tile, their crests stay concrete; the
    pedestal is the Codex granite tile, keeping the painting's block joints"""
    srgb = np.clip(src, 0, 1) ** (1 / 2.2); lum = srgb @ np.array([0.3, 0.55, 0.15], np.float32)
    lum = lum / (1 + 0.06 * (nob[..., 2] * 2 - 1))   # the painting is lit a little from above (tops 12% brighter): evened out
    x, y, z = pos[..., 0], pos[..., 1], pos[..., 2]; th = np.arctan2(y, x)
    ped = z < MER_PED; waves = ~ped & (z < MER_WAVES); statue = ~ped & ~waves
    ref = np.median(lum[statue | waves]) if (statue | waves).any() else 0.7
    det = np.clip(lum / ref, 0.3, 1.15) ** 0.85                                    # soft light and shade, the dark holes kept
    con = np.array([0.87, 0.89, 0.91], np.float32)[None, None] * det[..., None]      # cool off-white (sRGB)
    # the troughs are painted a cooler grey-blue than the cream (blue - red about -0.08 against -0.25)
    blue = srgb[..., 2] - srgb[..., 0]; wv = np.clip((blue + 0.17) / 0.08, 0, 1) * smooth_np(MER_WAVES, MER_WAVES - 0.5, z) * ~ped
    mos = tile_at(tile_np('hd-merlion-mosaic'), th / (2 * PI) * 16, z / 1.2) * np.clip(lum / ref, 0.6, 1.1)[..., None] ** 0.8
    out = con * (1 - wv[..., None]) + mos * wv[..., None]
    gr = tile_at(tile_np('hd-merlion-granite'), th / (2 * PI) * 6, z / (MER_PED + 0.42))
    pl = np.median(lum[ped]) if ped.any() else 0.5
    out[ped] = (gr * np.clip(lum / pl, 0.5, 1.1)[..., None] ** 0.8)[ped]
    shade = 0.5 + 0.5 * ao                                                           # the fresh occlusion, tinted cool
    out = out * np.stack([shade ** 1.12, shade, shade ** 0.8], -1)
    return np.clip(out, 0, 1)
def smooth_np(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def merlion_bake(hi, lo, size=1024):
    """bakes the generated painting, ambient occlusion, a tangent-space normal map and the position onto lo's UVs, regrades
    the painting (merlion_grade) into the albedo; lo gets 'hd-merlion' with the albedo and the normal map"""
    SC.render.engine = 'CYCLES'; SC.cycles.device = 'CPU'; SC.cycles.samples = 16 if FAST else 64; SC.render.bake.margin = 8
    SC.world = SC.world or bpy.data.worlds.new('w'); SC.world.light_settings.distance = 0.5
    old = hi.data.materials[0]; im0 = next(n.image for n in old.node_tree.nodes if n.type == 'TEX_IMAGE' and n.outputs['Color'].links and any(l.to_socket.name == 'Base Color' for l in n.outputs['Color'].links))
    hm = bpy.data.materials.new('merlion-src'); hm.use_nodes = True; N, L = hm.node_tree.nodes, hm.node_tree.links; b = N['Principled BSDF']
    t = N.new('ShaderNodeTexImage'); t.image = im0; L.new(t.outputs['Color'], b.inputs['Base Color']); b.inputs['Metallic'].default_value = 0
    tc = N.new('ShaderNodeTexCoord'); L.new(tc.outputs['Object'], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 1.0
    hi.data.materials.clear(); hi.data.materials.append(hm)
    m = mat('hd-merlion'); nt = m.node_tree; bs = nt.nodes['Principled BSDF']
    ims = {}
    for k, cs in (('src', 'Non-Color'), ('normal', 'Non-Color'), ('ao', 'Non-Color'), ('pos', 'Non-Color'), ('nob', 'Non-Color')):
        ims[k] = bpy.data.images.new(f'hd-merlion-{k}', size, size, alpha=False, float_buffer=True); ims[k].colorspace_settings.name = cs
    lo.data.materials.clear(); lo.data.materials.append(m)
    tb = nt.nodes.new('ShaderNodeTexImage')
    def run(kind, key, **kw):
        tb.image = ims[key]; nt.nodes.active = tb; sel([hi, lo], lo)
        bpy.ops.object.bake(type=kind, use_selected_to_active=True, cage_extrusion=0.1, max_ray_distance=0.3, margin=8, **kw)
    t0 = time.time()
    run('DIFFUSE', 'src', pass_filter={'COLOR'}); run('NORMAL', 'normal', normal_space='TANGENT'); run('AO', 'ao'); run('EMIT', 'pos'); run('NORMAL', 'nob', normal_space='OBJECT')
    print('BAKED hd-merlion', f'{time.time() - t0:.0f}s', flush=True)
    src, ao, pos, nob = img_np(ims['src'])[..., :3], img_np(ims['ao'])[..., 0], img_np(ims['pos'])[..., :3], img_np(ims['nob'])[..., :3]
    if DEBUG: np.savez_compressed(os.path.join(DEBUG, 'bakes.npz'), src=src, ao=ao, pos=pos, nob=nob)
    al = merlion_grade(src, ao, pos, nob)
    alb = bpy.data.images.new('hd-merlion-albedo', size, size, alpha=False); alb.pixels.foreach_set(np.concatenate([al, np.ones_like(al[..., :1])], -1).astype(np.float32).ravel())
    nrm = bpy.data.images.new('hd-merlion-normal8', size, size, alpha=False); nrm.colorspace_settings.name = 'Non-Color'; nrm.pixels.foreach_set(img_np(ims['normal']).ravel())
    nt.nodes.remove(tb)
    ta = nt.nodes.new('ShaderNodeTexImage'); ta.image = alb; nt.links.new(ta.outputs['Color'], bs.inputs['Base Color'])
    tn = nt.nodes.new('ShaderNodeTexImage'); tn.image = nrm; nm = nt.nodes.new('ShaderNodeNormalMap')
    nt.links.new(tn.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], bs.inputs['Normal'])
    for im in (alb, nrm): im.file_format = 'PNG'; im.pack()
    for k in ims: bpy.data.images.remove(ims[k])
    SC.render.engine = 'BLENDER_EEVEE'
def decimate_to(o, target, name):
    """decimate() to at most `target` triangles (the collapse lands near, not on, its ratio)"""
    r = 1.0
    for _ in range(8):
        lo = decimate(o, target * r, name)
        if tris(lo) <= target: return lo
        r *= target / tris(lo) * 0.998; bpy.data.objects.remove(lo)
    raise SystemExit(f'{name}: could not decimate to {target}')

def merlion(lod):
    if lod == 1:   # the far model: the near one, decimated, wearing the same baked maps
        return decimate_to(MODELS['merlion'][1], LOD1, 'merlion-lod1')
    hi = merlion_source(MESH); MOUTH[0] = merlion_find_mouth(hi)
    lo = decimate_to(hi, LOD0, 'merlion'); merlion_unwrap(lo)
    for pp in lo.data.polygons: pp.use_smooth = True
    merlion_bake(hi, lo)
    bpy.data.objects.remove(hi)
    return lo

def spout(lod):
    # the jet: from just inside the open mouth, a long arc out over the bay (13 m) that rises a little, then falls, swelling
    # and breaking up as it goes (a ragged, lumpy section); the scene pulses it. Built along +X, turned to face -Y like the
    # statue, so the mouth (Blender x, y) is (y, -x) here
    m = MOUTH[0]; L = 13.0; z0 = m.z - 0.07; zend = 0.4; x0 = -m.y - 0.14; y0 = m.x
    n = 40 if lod == 0 else 14; seg = 12 if lod == 0 else 6; P, R = [], []
    for j in range(n + 1):
        u = j / n; P.append(Vector((x0 + u * L, y0, z0 + 1.6 * u - (z0 - zend + 1.6) * u * u))); r = 0.1 + 0.42 * u ** 1.25; R.append((r, r * 0.8))
    def mod(i, kk, a):
        u = i / n; return 1 + (0.22 * u + 0.04) * noise.noise(Vector((math.cos(a) * 1.4, math.sin(a) * 1.4, u * 9.0)))
    o = sweep(P, R, seg, 'c-jet', mod=mod if lod == 0 else None, name='spout'); o.data.transform(Matrix.Rotation(-PI / 2, 4, 'Z'))
    for pp in o.data.polygons: pp.use_smooth = True
    return [o]
spout.smooth = True
if MESH: model('merlion', 'merlion')(merlion); model('merlion', 'merlion-spout')(spout)
elif 'merlion' in ONLY: raise SystemExit('the Merlion is made from the generated mesh: pass --from-mesh <glb> (docs/skyline-landmarks.md)')
elif not ONLY: print('SKIP merlion: no --from-mesh, so hd/merlion.glb is kept as it is', flush=True)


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
# compound as the old model (28 by 26, the striped wall, the hall's small domes); the gopuram the generated mesh in the
# old one's box, 12 wide by 6 deep at the front (-Y), 18.4 high to its kalasams.
SM_SPEC = {'yaw': 0.0, 'box': (-6.0, 6.0, -15.0, -9.0), 'h': 18.4, 'cam_yaw': (15, 50), 'cam_pitch': (8, 35), 'mat': 'hd-mariamman', 'lod0': 7000, 'lod1': 1400, 'far_voxel': 0.3,
           'twins': MIRRORS, 'colour': lambda proj, seen, B, q, nq: np.clip(gen_colour(proj, seen, B, COLOURS['c-cream'], (0.8, 0.9)), 0, 1) ** 0.75}   # lifted: the crowded figures read dark, at night most
def mariamman(lod):
    W, D, p = 28, 26, []
    for s in (-1, 1): p += [box(W, 0.6, 5, 0, s * D / 2 - s * 0.3, m='c-cream', top='c-red'), box(0.6, D, 5, s * W / 2 - s * 0.3, 0, m='c-cream', top='c-red')]
    for k in range(-13, 14, 2): p.append(box(0.8, 0.62, 4.2, k, D / 2 - 0.3, 0.4, m='c-red'))
    p += [box(14, 16, 7, 0, 2, m='c-cream', top='c-concrete'), box(14.4, 16.4, 0.6, 0, 2, 7, m='c-red')]
    for x, y in ((-4, -2), (4, -2), (0, 6)):
        p += [cyl(1.6, 1.6, 1.2, 10, x, y, 7.6, m='c-yellow'), ellipsoid(1.6, 1.6, 2.2, x, y, 8.8, 10 if lod == 0 else 8, 6 if lod == 0 else 4, 'c-gold', half=True)]
    p.append(box(W - 2, D - 2, 0.2, m='plaza'))
    return gen_join(p, gen_part('mariamman', SM_SPEC, lod), 'mariamman')   # the gopuram, 12 wide by 6 deep at the front (-Y), 18.4 high
gen_model('mariamman', 'mariamman', 'mariamman', mariamman)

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
