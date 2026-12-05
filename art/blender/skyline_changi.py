# Skyline Guardians, chapters round (packet A-changi): builds Jewel Changi's models, stylised toon low-poly like the
# districts round (art/blender/skyline_city.py) and Sentosa (art/blender/skyline_sentosa.py, whose helpers this copies), and
# exports them as one meshopt glb, public/art/skyline/changi.glb. The node names are the contract with
# lib/skyline-district-changi.ts (docs/skyline-chapters.md, "Jewel Changi" and "Models"):
#   jewel (+ -lod1)          Jewel's glass doughnut, exactly the engine's `shell` (rx 55, ry 36, rz 45, the oculus r 9, the west
#                            door 16 wide and 10 tall): the diamond-gridded glass, its steel ribs, the oculus rim and the door
#                            frame. Once this node is loaded the city marks the shell as modelled and the scene stops drawing its own
#   vortex                   the Rain Vortex: a water column r 4 from the oculus to its pool r 10, a splash skirt and the pool rim
#   forest-valley (+ -lod1)  the four terraces, as the data's boxes (open on the west), the floor, and the trees on them
#   canopy-park              the deck 20 x 14 on the east side; its origin is the deck's top (the data places it at y 18)
#   terminal                 Terminal 1, 120 x 40 x 16, its jet bridges, and the apron north of it where the jets park
#   tower                    the control tower: shaft r 3 to 38, cab r 7 from 38 to 45 (the pad on its roof), a catwalk
#   skytrain                 the Skytrain guideway T1 to Jewel; its origin the data's axis (y 8), 72 m along z
#   jet                      a Singapore Airlines jet, NOSE ALONG +x (three.js), wheels at y 0: the movers' way (MOVER_NODE
#                            plane: changi.glb#jet). Parked at a gate with its nose to the terminal (+z), it wants yaw -PI/2
#   jet-lod1                 the same jet, far
# and one extra the data may place: changi-runway (the runway along the east shore, 30 x 550, with its taxiway to the apron;
# origin its middle, (1157, 0, 20) in the city).
#   blender -b -P art/blender/skyline_changi.py -- [--out public/art/skyline] [--sheets DIR] [--only name,name]
# --sheets renders the review sheets into DIR: every model alone (front, quarter, far) and the whole district laid out at
# its real spots (front, quarter, far, and Jewel's inside through the oculus), each by day and by night (the night tiles from
# public/art/skyline/night/changi/, their -lit maps glowing), plus stats.json (triangles, bounds, materials).
#
# Contract with the scene, as skyline_city.py:
# - Each model is one node at the origin, unturned, its origin the middle of its base (canopy-park: its deck top; skytrain:
#   its axis), in metres, three.js +z being Blender -Y. Built for the data's yaw 0.
# - A material named for a Changi tile (jewel-glass, vortex-water, terminal, tower, jet-sia, runway) carries no image: the
#   scene loads public/art/skyline/changi/<name>.webp, the UVs being in tile units; at night night/changi/<name>.webp and its
#   <name>-lit.webp. jet-sia is an atlas (art/skyline_changi_tex.py): the fuselage in its top half, the fin in its bottom.
# - grass is the districts round's own tile (public/art/skyline/grass.webp); c-* are flat colours, glass-clear is see-through.
import bpy, bmesh, math, os, sys, json, random
from mathutils import Vector, Matrix
A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def arg(k, d=None): return A[A.index(k) + 1] if k in A else d
HERE = os.path.dirname(os.path.abspath(__file__)); ART = os.path.normpath(os.path.join(HERE, '..', '..', 'public', 'art', 'skyline'))
TEX = os.path.join(ART, 'changi'); NIGHT = os.path.join(ART, 'night', 'changi')
OUT = arg('--out', ART); SHEETS = arg('--sheets'); ONLY = set(arg('--only', '').split(',')) - {''}
PI = math.pi
bpy.ops.wm.read_factory_settings(use_empty=True); C = bpy.context; SC = C.scene

# the engine's numbers (lib/skyline-district-changi.ts): Jewel's shell, and where the others sit relative to its middle
JEWEL = (1050, 20); RX, RY, RZ, HOLE, T = 55.0, 36.0, 45.0, 9.0, 1.2; DOOR_W, DOOR_H = 16.0, 10.0
CANOPY = (35.0, 18.0, 0.0)   # canopy-park's origin from Jewel's middle (three.js x, y, z)

# ---------------------------------------------------------------------------------------------------------- materials
COLOURS = {
    'c-white': (0.95, 0.94, 0.9), 'c-dark': (0.12, 0.14, 0.17), 'c-glass': (0.32, 0.52, 0.62), 'c-concrete': (0.74, 0.73, 0.7),
    'c-steel': (0.8, 0.83, 0.87), 'c-leaf': (0.2, 0.42, 0.16), 'c-water': (0.78, 0.93, 1.0), 'c-light': (1.0, 0.93, 0.62),
    'c-granite': (0.55, 0.53, 0.5), 'glass-clear': (0.7, 0.88, 0.95), 'c-gold': (0.95, 0.7, 0.22),
    # Changi's own flat colours
    'c-navy': (0.07, 0.13, 0.33), 'c-moss': (0.2, 0.33, 0.18), 'c-bark': (0.4, 0.28, 0.18), 'c-leaf2': (0.42, 0.66, 0.22),
    'c-flower': (0.95, 0.42, 0.6), 'c-paving': (0.86, 0.82, 0.74), 'c-wood': (0.66, 0.47, 0.3), 'c-net': (0.98, 0.55, 0.2),
    'c-roof': (0.82, 0.84, 0.86), 'c-rubber': (0.16, 0.16, 0.17),
}
TILES = ['jewel-glass', 'vortex-water', 'terminal', 'tower', 'jet-sia', 'runway']   # in changi/
SHARED = ['grass']                                                                   # the districts round's, at the top level
TILE = {'terminal': (20, 16), 'tower': (6, 10), 'grass': (6, 6), 'runway': (30, 30)}
MATS = {}
def tex_file(name, night=False):
    if name in SHARED: return os.path.join(ART, name + '.webp')
    return os.path.join(NIGHT if night else TEX, name + '.webp')
def image(path):
    if os.path.exists(path): return bpy.data.images.load(path, check_existing=True)
    im = bpy.data.images.get('missing') or bpy.data.images.new('missing', 4, 4); im.pixels = [1, 0, 1, 1] * 16; return im
def mat(name, uv='box'):
    """a material named for its tile or colour; uv: box (tiles in metres), cyl (round the z axis), keep (set by hand)"""
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = 0.6; m['uv'] = uv
    if name in COLOURS:
        b.inputs['Base Color'].default_value = (*COLOURS[name], 1)
        if name in ('glass-clear', 'c-water'):
            b.inputs['Alpha'].default_value = 0.35 if name == 'glass-clear' else 0.7; m.surface_render_method = 'BLENDED'
        if name == 'c-light':
            b.inputs['Emission Color'].default_value = (*COLOURS[name], 1); b.inputs['Emission Strength'].default_value = 2.5
    else:
        t = nt.nodes.new('ShaderNodeTexImage'); t.name = 'day'; t.image = image(tex_file(name)); nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
        if name == 'jewel-glass':   # as the scene draws it: see-through, both sides
            b.inputs['Alpha'].default_value = 0.55; m.surface_render_method = 'BLENDED'; m.use_backface_culling = False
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
def span(x0, x1, y0, y1, z0, z1, m='c-white', top=None):
    """a box from its extents (Blender x, y, z)"""
    return box(x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, (y0 + y1) / 2, z0, m, top)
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
def ellipsoid(rx, ry, rz, x=0, y=0, z=0, seg=24, rings=12, m='c-white', half=False):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1)
    if half: bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -1e-4], context='VERTS')
    for v in bm.verts: v.co = Vector((v.co.x * rx + x, v.co.y * ry + y, v.co.z * rz + z))
    return obj_from_bm(bm, 'ell', m)
def blob(r, x, y, z, m='c-leaf', sq=0.8):
    """a low-poly leafy blob (an icosphere, squashed a little)"""
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=1, radius=r)
    for v in bm.verts: v.co = Vector((v.co.x + x, v.co.y + y, v.co.z * sq + z))
    return obj_from_bm(bm, 'blob', m)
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
def uv_mesh(bm, name, m, uvs):
    """a bmesh whose UVs are given per loop (uvs: face index -> [uv per loop]) and its material set to keep them"""
    lay = bm.loops.layers.uv.verify()
    for f, fu in zip(bm.faces, uvs):
        for l, q in zip(f.loops, fu): l[lay].uv = q
    mat(m, uv='keep'); return obj_from_bm(bm, name, m)

MODELS = {}   # name -> object (a top node)
def model(name, smooth=False):
    def deco(fn):
        if ONLY and name not in ONLY and name.replace('-lod1', '') not in ONLY: return fn
        parts = fn(); o = join(parts, name, smooth) if isinstance(parts, list) else parts
        o.name = name; MODELS[name] = o; return fn
    return deco
def tris(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)
def railing(pts, h=1.1, posts=True, m='c-white', r=0.05):
    p = [tube([(x, y, z + h) for x, y, z in pts], r, 4, m)]
    if posts: p += [tube([(x, y, z), (x, y, z + h)], r, 4, m) for x, y, z in pts]
    return p

# ---------------------------------------------------------------------------------------------------------- Jewel
def glass_y(x, z):
    """the shell's height over (x, z) from Jewel's middle (three.js), or 0 outside it"""
    q = 1 - (x / RX) ** 2 - (z / RZ) ** 2; return RY * math.sqrt(q) if q > 0 else 0.0
def inside(o, off=(0.0, 0.0, 0.0), lim=0.985):
    """every vertex of o (placed at `off` from Jewel's middle, three.js) is under the glass"""
    worst = 0.0
    for v in o.data.vertices:
        x, y, z = v.co.x + off[0], v.co.z + off[1], -v.co.y + off[2]; worst = max(worst, (x / RX) ** 2 + (max(0, y) / RY) ** 2 + (z / RZ) ** 2)
    assert worst < lim, f'{o.name} pokes through the glass ({worst:.3f})'; return worst

def shell_glass(NU, NV):
    """the glass: the upper half of the ellipsoid, as lib/skyline-scene.ts's shellMesh draws it, but with its rings fitted so the
    top ring is the oculus's circle r 9 exactly; the door's cells are left out (by their middle, as shellMesh does). UVs in
    10 m tiles: u round the dome, v down from the oculus"""
    bm = bmesh.new(); V = {}; circ = PI * (RX + RZ); TS = 10.0
    for i in range(NU):
        ph = i / NU * 2 * PI; ex, ez = math.sin(ph) * RX, math.cos(ph) * RZ; R = math.hypot(ex, ez); th0 = math.asin(HOLE / R)
        for j in range(NV + 1):
            th = th0 + (PI / 2 - th0) * j / NV; x, y, z = math.sin(th) * ex, math.cos(th) * RY, math.sin(th) * ez
            V[i, j] = (bm.verts.new((x, -z, y)), (i / NU * circ / TS, -th * (RX + RZ) / 2 / TS))
    lay = bm.loops.layers.uv.verify()
    def is_open(x, y, z):   # three.js, as shellMesh's open(): only the door here (the oculus is the top ring)
        return x * -1 > 0 and abs(z) < DOOR_W / 2 and y < DOOR_H
    for i in range(NU):
        for j in range(NV):
            q = [V[i, j], V[(i + 1) % NU, j], V[(i + 1) % NU, j + 1], V[i, j + 1]]
            for tri in ((0, 1, 2), (0, 2, 3)):
                vs = [q[k][0] for k in tri]; c = sum((v.co for v in vs), Vector()) / 3
                if is_open(c.x, c.z, -c.y): continue
                f = bm.faces.new(vs)
                for l, k in zip(f.loops, tri):
                    u, vv = q[k][1]
                    if i + 1 == NU and k in (1, 2): u = circ / TS   # the seam: the last column runs on to the full round
                    l[lay].uv = (u, vv)
    bm.normal_update(); mat('jewel-glass', uv='keep'); o = obj_from_bm(bm, 'glass', 'jewel-glass')
    for p in o.data.polygons: p.use_smooth = True
    return o

def shell_steel(lod=False):
    """the steel: the oculus's rim ring (r 9, where the glass meets it), meridian ribs from it to the ground, a base ring round
    the foot, and the door's frame (two posts and a lintel where the door meets the glass)"""
    p = []; seg = 24 if lod else 48
    rim = []
    for k in range(seg):
        ph = k / seg * 2 * PI; ex, ez = math.sin(ph) * RX, math.cos(ph) * RZ; s = HOLE / math.hypot(ex, ez); y = RY * math.sqrt(1 - s * s)
        rim.append((math.sin(ph) * HOLE, -math.cos(ph) * HOLE, y))
    p.append(tube(rim, 0.6, 4 if lod else 6, 'c-steel', closed=True))
    p.append(tube([(x * 1.04, y * 1.04, z + 0.5) for x, y, z in rim], 0.15, 4, 'c-light', closed=True) if not lod else tube(rim, 0.1, 3, 'c-steel', closed=True))
    ribs = 12 if lod else 24
    for k in range(ribs):
        ph = (k + 0.5) / ribs * 2 * PI; ex, ez = math.sin(ph) * RX, math.cos(ph) * RZ; R = math.hypot(ex, ez); th0 = math.asin(HOLE / R); pts = []
        if ex < 0 and abs(ez * math.sin(PI / 2)) < DOOR_W / 2 + 3: continue   # none through the door
        for j in range(7 if lod else 13):
            th = th0 + (PI / 2 - th0) * j / (6 if lod else 12); pts.append((math.sin(th) * ex * 1.006, -math.sin(th) * ez * 1.006, math.cos(th) * RY * 1.006))
        p.append(tube(pts, 0.22, 3 if lod else 4, 'c-steel'))
    # the base ring: a low granite kerb round the foot, broken at the door
    pts, run = [], []
    for k in range(seg * 2 + 1):
        ph = k / (seg * 2) * 2 * PI; x, z = math.sin(ph) * (RX + 0.9), math.cos(ph) * (RZ + 0.9)
        if x < 0 and abs(z) < DOOR_W / 2 + 0.9:
            if len(run) > 1: pts.append(run)
            run = []; continue
        run.append((x, -z, 0.35))
    if len(run) > 1: pts.append(run)
    for r in pts: p.append(tube(r, 0.6, 4, 'c-granite'))
    # the door's frame where it meets the glass (as shellMesh's posts and lintel)
    along = math.sqrt(max(0, RX ** 2 - (DOOR_W / 2) ** 2)) * math.sqrt(max(0, 1 - (DOOR_H / 2 / RY) ** 2))
    for sd in (-1, 1): p.append(box(1.0, 1.0, DOOR_H, -along, sd * (DOOR_W / 2 + 0.5), 0, m='c-steel'))
    p.append(box(1.4, DOOR_W + 2, 1.0, -along, 0, DOOR_H, m='c-steel'))
    if not lod:
        p.append(box(0.3, DOOR_W + 1.6, 0.25, -along - 0.6, 0, DOOR_H + 0.35, m='c-light'))   # the door's light line
        p.append(box(6, DOOR_W + 6, 0.12, -along - 3.5, 0, 0, m='c-paving'))                  # its threshold, out to the station's plaza
    return p

@model('jewel', smooth=True)
def jewel(): return [shell_glass(96, 24)] + shell_steel()
@model('jewel-lod1', smooth=True)
def jewel_lod(): return [shell_glass(48, 12)] + shell_steel(lod=True)

@model('vortex')
def vortex():
    # the Rain Vortex: a column of water r 4 falling from just under the oculus's rim to its pool, flaring into a splash skirt at
    # the bottom; the pool r 10 inside a granite rim. The column's UVs run down the fall (v from the top, 8 m a tile), so a
    # scroll in v makes it fall
    top = RY * math.sqrt(1 - (HOLE / RZ) ** 2) - 0.4; seg = 16; bm = bmesh.new(); rows = []
    prof = [(4.0, top), (4.0, top * 0.7), (4.0, top * 0.4), (4.2, 6.0), (5.2, 2.4), (7.0, 0.4)]
    for r, z in prof: rows.append([bm.verts.new((r * math.cos(k / seg * 2 * PI), r * math.sin(k / seg * 2 * PI), z)) for k in range(seg)])
    uvs = []
    for a, b, (ra, za), (rb, zb) in zip(rows, rows[1:], prof, prof[1:]):
        for k in range(seg):
            k1 = (k + 1) % seg; bm.faces.new([a[k], b[k], b[k1], a[k1]])   # wound to face out
            u0, u1 = 3 * k / seg, 3 * (k + 1) / seg; uvs.append([(u0, (top - za) / 8), (u0, (top - zb) / 8), (u1, (top - zb) / 8), (u1, (top - za) / 8)])
    bm.normal_update(); col = uv_mesh(bm, 'fall', 'vortex-water', uvs)
    for pp in col.data.polygons: pp.use_smooth = True
    p = [col]
    p.append(cyl(10, 10, 0.25, 28, z=0.05, m='c-water', caps=True))                            # the pool
    p.append(tube([(11 * math.cos(k / 28 * 2 * PI), 11 * math.sin(k / 28 * 2 * PI), 0.45) for k in range(28)], 0.55, 4, 'c-granite', closed=True))
    p.append(tube([(4.05 * math.cos(k / 12 * 2 * PI), 4.05 * math.sin(k / 12 * 2 * PI), top) for k in range(12)], 0.25, 3, 'c-white', closed=True))  # the lip it pours from
    return p

def terrace_boxes():
    """the data's terraces (three.js x, z from Jewel's middle): four square rings, open on the west, 2.5 m a step"""
    OX, OZ, DOOR, out = 36, 28, 9, []
    for k in range(4):
        ix, iz, h = 18 + 4.5 * k, 14 + 3.5 * k, 2.5 * (k + 1)
        out += [(-OX, OX, -OZ, -iz, h), (-OX, OX, iz, OZ, h), (ix, OX, -iz, iz, h), (-OX, -ix, -iz, -DOOR, h), (-OX, -ix, DOOR, iz, h)]
    return out
def terrace_h(x, z):
    return max([h for x0, x1, z0, z1, h in terrace_boxes() if x0 <= x <= x1 and z0 <= z <= z1] or [0])
def tree_spots(n, seed):
    """trees on the terraces: kept off the door's corridor, from under Canopy Park, out of the spiral round the Vortex, and low
    enough to stay 2.5 m under the glass"""
    rnd = random.Random(seed); out = []
    while len(out) < n:
        x, z = rnd.uniform(-35, 35), rnd.uniform(-27, 27); h = terrace_h(x, z)
        if h == 0 or (x < -10 and abs(z) < 12) or (x > 20 and abs(z) < 10) or math.hypot(x, z) < 17: continue
        if any(math.hypot(x - a, z - b) < 4.2 for a, b, _, _ in out): continue
        room = glass_y(x, z) - h - 2.5
        if room < 3: continue
        out.append((x, z, h, min(room, rnd.uniform(4.5, 8.0))))
    return out
def tree(x, z, h, tall, k, lod=False):
    """a toon tree on a terrace: a trunk and two or three leafy blobs (or a cone, far), three.js x, z -> Blender"""
    X, Y = x, -z; p = [cyl(0.32, 0.22, tall * 0.55, 5, X, Y, h, m='c-bark', caps=False)]
    leaf = 'c-leaf' if k % 3 else 'c-leaf2'
    if lod: return p + [cyl(tall * 0.32, 0.2, tall * 0.7, 5, X, Y, h + tall * 0.3, m=leaf)]
    r = tall * 0.26; p.append(blob(r * 1.2, X, Y, h + tall - r * 0.9, leaf))
    p.append(blob(r * 0.9, X + r * 0.7, Y - r * 0.3, h + tall - r * 1.6, 'c-leaf2' if leaf == 'c-leaf' else 'c-leaf'))
    if k % 4 == 0: p.append(blob(r * 0.55, X - r * 0.8, Y + r * 0.4, h + tall - r * 1.5, 'c-flower'))
    return p
def forest(lod):
    # the floor of Jewel's ground level (paving, within the foot), then the terraces: a grassy top and mossy faces each
    p = [cyl(RX - 0.6, RX - 0.6, 0.08, 32 if lod else 64, z=-0.02, m='c-paving', caps=True, sy=(RZ - 0.6) / (RX - 0.6))]
    for x0, x1, z0, z1, h in terrace_boxes(): p.append(span(x0, x1, -z1, -z0, 0, h, m='c-moss', top='grass'))
    for i, (x, z, h, tall) in enumerate(tree_spots(22 if lod else 46, 7)): p += tree(x, z, h, tall, i, lod)
    if not lod:
        # shrubs along the terraces' edges, and little falls of water down the east steps (as Forest Valley's streams)
        rnd = random.Random(3)
        for k in range(4):
            ix, iz, h = 18 + 4.5 * k, 14 + 3.5 * k, 2.5 * (k + 1)
            for s in range(10):
                t = rnd.uniform(-1, 1); x, z = (ix + 0.8, t * (iz - 1)) if s < 3 else (t * (ix - 1), (iz + 0.8) * (1 if s % 2 else -1))
                if x < -10 and abs(z) < 12: continue
                p.append(blob(0.9, x, -z, h + 0.2, 'c-leaf2' if s % 2 else 'c-leaf', 0.6))
        for z in (-6.0, 6.0):
            for k in range(4):
                ix, h = 18 + 4.5 * k, 2.5 * (k + 1); p.append(span(ix - 0.05, ix + 0.08, -z - 1.2, -z + 1.2, max(0, h - 2.5), h + 0.02, m='c-water'))
        # garden lamps along the trail at each terrace's inner edge (they glow at night), off the door's corridor
        for k in range(4):
            ix, iz, h = 18 + 4.5 * k, 14 + 3.5 * k, 2.5 * (k + 1)
            for x, z in ((ix + 1.2, iz - 2), (ix + 1.2, -iz + 2), (-ix * 0.5, iz + 1.2), (ix * 0.5, -iz - 1.2)):
                p += [tube([(x, -z, h), (x, -z, h + 1.6)], 0.07, 3, 'c-steel'), blob(0.28, x, -z, h + 1.75, 'c-light', 1.0)]
    return p

@model('forest-valley')
def forest_valley():
    o = join(forest(False), 'forest-valley'); inside(o); return o
@model('forest-valley-lod1')
def forest_valley_lod():
    o = join(forest(True), 'forest-valley-lod1'); inside(o); return o

@model('canopy-park')
def canopy_park():
    # Canopy Park's deck, 20 x 14, its top at the origin (the data places it at y 18): a timber deck on a steel slab, a glass
    # rail round it, topiary in its four corners (the middle clear, r 5, for the pad), the Discovery Net sagging off its north
    # side, and hangers up to the glass. Built for the east side: x 25..45 from Jewel's middle
    p = [box(20, 14, 0.25, z=-0.25, m='c-wood'), box(20.4, 14.4, 0.8, z=-1.0, m='c-steel')]
    edge = [(-10, -7, 0), (10, -7, 0), (10, 7, 0), (-10, 7, 0), (-10, -7, 0)]
    p += railing(edge, 1.0, posts=False, m='c-steel', r=0.06)
    p += [box(20, 0.08, 0.9, 0, s * 7, 0.05, m='glass-clear') for s in (-1, 1)] + [box(0.08, 14, 0.9, s * 10, 0, 0.05, m='glass-clear') for s in (-1, 1)]
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = sx * 7.6, sy * 4.6; p += [cyl(0.9, 0.7, 0.7, 6, x, y, 0, m='c-white'), blob(1.1, x, y, 1.6, 'c-leaf', 1.0), blob(0.7, x, y, 2.9, 'c-leaf2', 1.0)]
    # the net: a sagging sheet off the north side (three.js -z, Blender +y), and its frame
    bm = bmesh.new(); N, M = 5, 3; V = {}
    for i in range(N + 1):
        for j in range(M + 1):
            x = -7 + 14 * i / N; y = 7 + 5 * j / M; sag = 1.4 * math.sin(PI * i / N) * math.sin(PI * j / M)
            V[i, j] = bm.verts.new((x, y, -0.3 - sag))
    for i in range(N):
        for j in range(M): bm.faces.new([V[i, j], V[i + 1, j], V[i + 1, j + 1], V[i, j + 1]])
    bm.normal_update(); net = obj_from_bm(bm, 'net', 'c-net'); p.append(net)
    p.append(tube([(-7, 7, -0.3), (-7, 12, -0.3), (7, 12, -0.3), (7, 7, -0.3)], 0.12, 4, 'c-steel'))
    # hangers to the glass (three.js: up to 1.5 m under the shell)
    for x, y in ((-8, 6.5), (8, 6.5), (-8, -6.5), (8, -6.5)):
        jx, jz = CANOPY[0] + x, -y; top = glass_y(jx, jz) - CANOPY[1] - 1.5
        p.append(tube([(x, y, 0), (x, y, top)], 0.07, 4, 'c-steel'))
    p.append(box(20.2, 14.2, 0.1, z=-1.08, m='c-light'))                                       # the deck's underglow
    o = join(p, 'canopy-park'); inside(o, CANOPY); return o

# ---------------------------------------------------------------------------------------------------------- the airport
@model('terminal')
def terminal():
    # Terminal 1, 120 x 40 x 16: two tall storeys of glass in the terminal tile under a white roof band, a flat roof (the pad in its
    # middle, r 6, and 30 m east of it clear), the drop-off canopy on the landside (south, three.js +z), four jet bridges on the
    # airside (north) to the gates at x -40, -10, 20, 50, and the apron the jets park on, in the runway tile with each gate's lead-in
    # line under its jet
    W, D, H = 120, 40, 16; p = [box(W, D, 14.4, m='terminal', top='c-roof'), box(W + 1.6, D + 1.6, 1.6, z=14.4, m='c-white', top='c-roof')]
    p.append(box(W + 1.8, D + 1.8, 0.15, z=14.3, m='c-light'))                                  # the light line under the roof band
    for s in (-1, 1): p.append(box(W + 1.6, 0.4, 0.6, 0, s * (D / 2 + 0.6), 16, m='c-white')); p.append(box(0.4, D + 1.6, 0.6, s * (W / 2 + 0.6), 0, 16, m='c-white'))
    for x in (-50, 50): p.append(box(10, 14, 2.4, x, 0, 16, m='c-concrete', top='c-roof'))    # plant rooms at the ends (the pad and token clear)
    for x in (-38, -14, 14):
        p.append(box(8, 26, 0.12, x, 0, 16, m='c-glass'))                                      # skylights, flush
    p.append(box(W - 8, 8, 0.5, 0, -D / 2 - 4, 8.0, m='c-white', top='c-roof'))                # the drop-off canopy
    p += [box(0.5, 0.5, 8.0, x, -D / 2 - 7.5, 0, m='c-white') for x in range(-50, 51, 20)]
    for gx in (-40, -10, 20, 50):   # the jet bridges: from the north wall out to the jet's front door (port side, x +3)
        p.append(box(2.6, 7.5, 2.6, gx + 3.6, D / 2 + 3.75, 3.4, m='c-white', top='c-roof'))
        p.append(box(0.6, 0.6, 3.4, gx + 3.6, D / 2 + 6.5, 0, m='c-steel')); p.append(box(1.6, 1.0, 0.6, gx + 3.6, D / 2 + 6.5, 0, m='c-rubber'))
    # the apron: three.js z -140..-200 north of the terminal (Blender y 20..80), x -70..70
    bm = bmesh.new(); x0, x1, y0, y1 = -70, 70, D / 2, D / 2 + 62; vs = [bm.verts.new(q) for q in ((x0, y0, 0.04), (x1, y0, 0.04), (x1, y1, 0.04), (x0, y1, 0.04))]
    bm.faces.new(vs); apron = uv_mesh(bm, 'apron', 'runway', [[((x + 25) / 30, y / 30) for x, y, _ in ((x0, y0, 0), (x1, y0, 0), (x1, y1, 0), (x0, y1, 0))]])
    p.append(apron)
    return p

@model('changi-runway')
def runway():
    # the runway along the east shore, 30 wide and 550 long (three.js z -255..295; origin its middle at (1157, 0, 20)), in the
    # runway tile, its centre line down the middle; threshold bars at both ends; and the taxiway west to the apron at z -170
    # (x 1080..1142; Blender y 190 from here)
    bm = bmesh.new(); L, Wd = 550, 30; q = [(-Wd / 2, -L / 2, 0.04), (Wd / 2, -L / 2, 0.04), (Wd / 2, L / 2, 0.04), (-Wd / 2, L / 2, 0.04)]
    bm.faces.new([bm.verts.new(v) for v in q]); rw = uv_mesh(bm, 'runway', 'runway', [[((x + 15) / 30, y / 30) for x, y, _ in q]])
    bm = bmesh.new(); ty = 190; q2 = [(-77, ty - 6, 0.035), (-15, ty - 6, 0.035), (-15, ty + 6, 0.035), (-77, ty + 6, 0.035)]
    bm.faces.new([bm.verts.new(v) for v in q2]); tw = uv_mesh(bm, 'taxi', 'runway', [[(y / 30 + 0.5 - ty / 30, -(x + 77) / 30) for x, y, _ in q2]])
    p = [rw, tw]
    for s in (-1, 1):
        for k in range(8): p.append(box(1.4, 9, 0.05, -12 + k * 3.4 + (1.7 if k >= 4 else 0), s * (L / 2 - 8), 0.04, m='c-white'))
        p.append(box(Wd, 0.8, 0.06, 0, s * (L / 2 - 0.6), 0.04, m='c-light'))                  # the end lights
    return p

@model('tower')
def tower():
    # Changi's control tower: a tapering shaft r 3.4 -> 3 to 38 in the tower tile, a flared neck, the cab r 7 from 38 to 45 (a
    # band of sloped glass between white rings), a catwalk round it at y 43 with a railing at r 8.5 (the data's cat call), its
    # flat roof at 45 (the pad, clear to r 4.5; the masts are at its rim) and a low base block
    mat('tower', uv='cyl')
    p = [cyl(3.6, 3.6, 3.0, 16, m='c-concrete'), cyl(3.3, 3.0, 35.0, 16, z=3.0, m='tower')]
    p.append(cyl(3.0, 6.2, 3.0, 16, z=35.0, m='c-white'))                                      # the neck flaring to the cab
    p.append(cyl(6.4, 7.0, 1.0, 24, z=38.0, m='c-white', cap='c-concrete'))                    # the cab's floor ring
    bm = bmesh.new(); seg = 24; lo = [bm.verts.new((6.6 * math.cos(k / seg * 2 * PI), 6.6 * math.sin(k / seg * 2 * PI), 39.0)) for k in range(seg)]
    hi = [bm.verts.new((7.2 * math.cos(k / seg * 2 * PI), 7.2 * math.sin(k / seg * 2 * PI), 43.6)) for k in range(seg)]
    for k in range(seg): bm.faces.new([lo[k], lo[(k + 1) % seg], hi[(k + 1) % seg], hi[k]])
    bm.normal_update(); glass = obj_from_bm(bm, 'cab', 'c-glass'); fix_normals(glass); p.append(glass)
    p += [tube([(6.6 * math.cos(k / 12 * 2 * PI), 6.6 * math.sin(k / 12 * 2 * PI), 39), (7.2 * math.cos(k / 12 * 2 * PI), 7.2 * math.sin(k / 12 * 2 * PI), 43.6)], 0.12, 4, 'c-white') for k in range(12)]
    p.append(cyl(7.0, 7.0, 1.4, 24, z=43.6, m='c-white', cap='c-concrete'))                    # the roof (its top at 45)
    p.append(cyl(7.05, 7.05, 0.2, 24, z=44.3, m='c-light', caps=False))                        # its light line
    p.append(cyl(9.0, 9.0, 0.3, 24, z=42.6, m='c-steel', cap='c-concrete'))                    # the catwalk at y 43
    ring = [(8.6 * math.cos(k / 24 * 2 * PI), 8.6 * math.sin(k / 24 * 2 * PI), 42.9) for k in range(24)]
    p.append(tube([(x, y, z + 1.1) for x, y, z in ring], 0.06, 4, 'c-white', closed=True))
    p += [tube([(x, y, z), (x, y, z + 1.1)], 0.05, 3, 'c-white') for x, y, z in ring[::2]]
    for a in (0.6, 2.4, 4.3):   # masts at the roof's rim (the middle clear for the pad)
        x, y = 6.0 * math.cos(a), 6.0 * math.sin(a); p.append(tube([(x, y, 45), (x, y, 49 if a < 1 else 47)], 0.1, 4, 'c-steel'))
    p.append(ellipsoid(0.4, 0.4, 0.4, 6.0 * math.cos(0.6), 6.0 * math.sin(0.6), 49.2, 8, 4, 'c-light'))
    p.append(box(14, 10, 5, 0, 7, 0, m='c-white', top='c-roof'))                               # the ops block at its foot (south side)
    p.append(box(14.1, 10.1, 1.2, 0, 7, 2.6, m='c-glass'))
    return p

@model('skytrain')
def skytrain():
    # the Skytrain between Terminal 1 and Jewel: its origin the data's axis (y 8), 72 m along three.js z. The props MRT car rides
    # the axis (its floor on it), so the guideway's track is at the axis, with low glass screens to y +2 either side (the data's
    # capsule, r 2) and the car between them; a concrete beam under it on three pylons, and a light line along each side
    L = 72; p = [box(3.4, L, 1.6, z=-1.6, m='c-concrete', top='c-steel'), box(4.4, L, 0.3, z=-0.3, m='c-white')]
    for s in (-1, 1):
        p.append(box(0.12, L, 2.0, s * 2.05, 0, 0, m='glass-clear')); p.append(box(0.2, L, 0.15, s * 2.05, 0, 2.0, m='c-white'))
        p.append(box(0.1, L, 0.12, s * 2.22, 0, -0.25, m='c-light'))
        for r in (-0.55, 0.55): p.append(box(0.12, L, 0.12, s * 0.8 + r * 0.3, 0, 0.0, m='c-steel'))
    for y in (-26, 0, 26):
        p.append(box(1.8, 1.8, 6.4, 0, y, -8.0, m='c-concrete')); p.append(box(4.0, 2.4, 0.8, 0, y, -2.4, m='c-concrete'))
    return p

# ---------------------------------------------------------------------------------------------------------- the jet
# the fin's outline in the atlas's fin box, measured off the painting (art/skyline_changi_tex.py puts it in the bottom half):
# (v up the fin, u of its leading edge, u of its trailing edge), u from the front
FIN = [(0.0, 0.01, 0.76), (0.1, 0.125, 0.78), (0.3, 0.28, 0.815), (0.5, 0.42, 0.855), (0.7, 0.565, 0.9), (0.9, 0.71, 0.955), (0.98, 0.81, 0.985)]
def jet_parts(lod=False):
    """a Singapore Airlines widebody at about 1:2, nose along +x, wheels on the ground: the fuselage (axis y 3, r 2.6, 37 m nose to
    tail, the data's capsule) in the atlas's top half, the tail fin in its bottom half, wings 28 m across (the gates are 30 m
    apart), two engines, the tailplane, the cockpit windows and the gear"""
    seg = 10 if lod else 16
    # stations: (x, radius, axis height)
    ST = [(18.6, 0.05, 2.7), (18.1, 1.0, 2.75), (17.2, 1.75, 2.85), (15.8, 2.3, 2.95), (13.8, 2.6, 3.0), (-8.0, 2.6, 3.0),
          (-11.5, 2.35, 3.2), (-14.5, 1.85, 3.55), (-17.0, 1.2, 3.95), (-18.6, 0.45, 4.3)]
    if lod: ST = [ST[0], ST[2], ST[4], ST[5], ST[7], ST[9]]
    bm = bmesh.new(); rings = []; uvs = []
    for x, r, zc in ST: rings.append([bm.verts.new((x, r * math.sin(k / seg * 2 * PI), zc + r * math.cos(k / seg * 2 * PI))) for k in range(seg)])
    vof = lambda k: 0.99 - 0.48 * min(k, seg - k) / (seg / 2)   # down from the crown: white, the windows, the belly
    for (xa, _, _), (xb, _, _), a, b in zip(ST, ST[1:], rings, rings[1:]):
        for k in range(seg):
            k1 = (k + 1) % seg; bm.faces.new([a[k], a[k1], b[k1], b[k]])   # wound to face out
            kk1 = k + 1
            uvs.append([(xa / 18, vof(k)), (xa / 18, vof(kk1)), (xb / 18, vof(kk1)), (xb / 18, vof(k))])
    bm.normal_update(); body = uv_mesh(bm, 'body', 'jet-sia', uvs)
    for pp in body.data.polygons: pp.use_smooth = True
    p = [body]
    # the fin: an extruded outline, both faces in the atlas's fin box; base inside the fuselage at y 4.5, tip at 12
    X0, LF, Z0, HF, TH = -10.8, 8.76, 4.5, 7.5, 0.16
    out = [(lu, v) for v, lu, _ in FIN] + [(tu, v) for v, _, tu in FIN[::-1]]
    bm = bmesh.new(); A = [bm.verts.new((X0 - u * LF, TH, Z0 + v * HF)) for u, v in out]; B = [bm.verts.new((X0 - u * LF, -TH, Z0 + v * HF)) for u, v in out]
    # (the painting's front is on its left, as the outline's u: both faces show it the same way through, so the bird flies forward
    # on either side)
    fuv = [(u, v * 0.5) for u, v in out]
    faces = [B[::-1], A]; fu = [fuv[::-1], fuv]; n = len(out)
    for i in range(n):
        j = (i + 1) % n; faces.append([A[i], A[j], B[j], B[i]]); fu.append([(0.5, 0.25)] * 4)
    for f in faces: bm.faces.new(f)
    bm.normal_update(); fin = uv_mesh(bm, 'fin', 'jet-sia', fu); fix_normals(fin); p.append(fin)
    # the wings: swept slabs from the root (x 3..-5) to the tip (x -7.5..-9.5) at y +-14, a little dihedral
    for s in (-1, 1):
        root = [(4.0, s * 2.0, 1.7), (-5.0, s * 2.0, 1.7)]; tip = [(-7.0, s * 14.0, 2.6), (-9.2, s * 14.0, 2.6)]
        pts = [root[0], tip[0], tip[1], root[1]]; th = 0.35
        o = poly([(x, y, z + th / 2) for x, y, z in pts] + [(x, y, z - th / 2) for x, y, z in pts],
                 [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]], 'c-white'); fix_normals(o); p.append(o)
        if not lod: p.append(poly([(-7.0, s * 14.0, 2.75), (-8.6, s * 14.0, 2.75), (-9.4, s * 14.25, 4.2), (-8.8, s * 14.25, 4.2)], [[0, 1, 2, 3]], 'c-navy'))
        # the engine under each wing, navy nacelle with a dark intake
        ey = s * 6.2; p.append(place(cyl(1.0, 0.8, 4.6, 10 if not lod else 6, m='c-navy', cap='c-dark'), (1.6, ey, 1.35), (0, -PI / 2, 0)))
        if not lod: p.append(box(2.0, 0.3, 0.6, -0.6, ey, 1.85, m='c-white'))
        # the tailplane
        o = poly([(-14.0, s * 1.0, 4.1), (-16.2, s * 6.6, 4.5), (-17.6, s * 6.6, 4.5), (-18.0, s * 1.0, 4.1)], [[0, 1, 2, 3]], 'c-white')
        o2 = poly([(-14.0, s * 1.0, 3.95), (-16.2, s * 6.6, 4.35), (-17.6, s * 6.6, 4.35), (-18.0, s * 1.0, 3.95)], [[3, 2, 1, 0]], 'c-white'); p += [o, o2]
    if not lod:
        # the cockpit windows, a dark band round the nose's top
        p.append(poly([(17.6, -1.1, 3.75), (17.0, -1.55, 3.85), (16.4, -1.75, 4.15), (16.4, 1.75, 4.15), (17.0, 1.55, 3.85), (17.6, 1.1, 3.75)][:3] +
                      [(16.4, 1.75, 4.15), (17.0, 1.55, 3.85), (17.6, 1.1, 3.75)], [[0, 1, 2, 3, 4, 5]], 'c-dark'))
        # the gear: a nose leg and two main bogies, so the wheels sit on the ground (y 0)
        p.append(tube([(14.5, 0, 0.5), (14.5, 0, 1.0)], 0.12, 4, 'c-steel')); p.append(place(cyl(0.45, 0.45, 0.5, 8, m='c-rubber'), (14.5, -0.25, 0.45), (PI / 2, 0, 0)))
        for s in (-1, 1):
            p.append(tube([(-1.0, s * 2.2, 0.7), (-1.0, s * 2.2, 1.4)], 0.15, 4, 'c-steel'))
            for dx in (-0.6, 0.6): p.append(place(cyl(0.6, 0.6, 0.9, 8, m='c-rubber'), (-1.0 + dx, s * 2.2 + 0.45, 0.6), (PI / 2, 0, 0)))
    return p

@model('jet')
def jet(): return jet_parts()
@model('jet-lod1')
def jet_lod(): return jet_parts(lod=True)

# ---------------------------------------------------------------------------------------------------------- stats, sheets, export
stats = {}
for name, o in MODELS.items():
    obs = [o] + list(o.children); mn = Vector((1e9,) * 3); mx = Vector((-1e9,) * 3)
    for ob in obs:
        for v in ob.data.vertices: w = ob.matrix_world @ v.co; mn = Vector(map(min, mn, w)); mx = Vector(map(max, mx, w))
    stats[name] = {'tris': sum(tris(ob) for ob in obs), 'mats': sorted({s.material.name for ob in obs for s in ob.material_slots}),
                   'three_min': [round(mn.x, 2), round(mn.z, 2), round(-mx.y, 2)], 'three_max': [round(mx.x, 2), round(mx.z, 2), round(-mn.y, 2)]}
print('STATS', json.dumps({k: v['tris'] for k, v in stats.items()}), 'TOTAL', sum(v['tris'] for k, v in stats.items() if not k.endswith('-lod1')))
print('MATS', json.dumps({k: v['mats'] for k, v in stats.items()}))

# the district laid out at the data's spots: three.js (x, y, z, yaw) -> Blender (x, -z, y), rot z = yaw. The parked jets at the
# yaw that turns this jet's +x nose onto the terminal (+z): -PI/2 (the data has PI; see docs/skyline-chapters-notes/A-changi.md)
JX, JZ = JEWEL
LAYOUT = [('jewel', JX, 0, JZ, 0), ('vortex', JX, 0, JZ, 0), ('forest-valley', JX, 0, JZ, 0), ('canopy-park', 1085, 18, 20, 0),
          ('terminal', 1010, 0, -120, 0), ('tower', 1120, 0, -140, 0), ('skytrain', 1030, 8, -61, 0), ('changi-runway', 1157, 0, 20, 0)] + \
         [('jet', x, 0, -164, -PI / 2) for x in (970, 1000, 1030, 1060)] + [('jet', 1157, 0, 120, PI / 2)]
def sheets():
    os.makedirs(SHEETS, exist_ok=True); json.dump(stats, open(os.path.join(SHEETS, 'stats.json'), 'w'), indent=1)
    SC.render.engine = 'BLENDER_EEVEE'; SC.view_settings.view_transform = 'Standard'; SC.render.resolution_x = 640; SC.render.resolution_y = 480; SC.eevee.taa_render_samples = 16
    wd = bpy.data.worlds.new('w'); wd.use_nodes = True; bg = wd.node_tree.nodes['Background']; SC.world = wd
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.rotation_euler = (0.75, 0.2, -0.6); SC.collection.objects.link(sun)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); SC.collection.objects.link(cam); SC.camera = cam; cam.data.lens = 40; cam.data.clip_end = 4000
    def look(c, d, dist, lens=40):
        cam.data.lens = lens; cam.location = c + Vector(d).normalized() * dist; cam.rotation_euler = (c - cam.location).to_track_quat('-Z', 'Y').to_euler()
    def daynight(night):
        bg.inputs[0].default_value = (0.05, 0.06, 0.16, 1) if night else (0.62, 0.78, 0.92, 1); bg.inputs[1].default_value = 0.5 if night else 0.9
        sun.data.energy = 0.35 if night else 3.2; sun.data.color = (0.7, 0.78, 1.0) if night else (1, 0.97, 0.9)
        for m in bpy.data.materials:
            if not m.use_nodes or 'day' not in m.node_tree.nodes or m.name in SHARED: continue
            nt = m.node_tree; b = nt.nodes['Principled BSDF']; t = nt.nodes['day']
            t.image = image(tex_file(m.name, night)); lit = nt.nodes.get('lit')
            if night:
                if not lit: lit = nt.nodes.new('ShaderNodeTexImage'); lit.name = 'lit'; nt.links.new(lit.outputs['Color'], b.inputs['Emission Color'])
                lit.image = image(os.path.join(NIGHT, m.name + '-lit.webp')); b.inputs['Emission Strength'].default_value = 2.0
            else: b.inputs['Emission Strength'].default_value = 0.0
        if 'c-light' in MATS: MATS['c-light'].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 6.0 if night else 2.5
    def shoot(path): SC.render.filepath = path; bpy.ops.render.render(write_still=True)
    for night in (False, True):
        daynight(night); tag = 'night' if night else 'day'
        for name, o in MODELS.items():
            for ob in SC.objects:
                if ob.type == 'MESH': ob.hide_render = not (ob == o or ob.parent == o)
            s = stats[name]; mn, mx = Vector(s['three_min']), Vector(s['three_max']); size = max((mx - mn).length, 3)
            c = Vector(((mn.x + mx.x) / 2, -(mn.z + mx.z) / 2, (mn.y + mx.y) / 2))
            for view, d, k in (('front', (0, -1, 0.25), 1.15), ('quarter', (0.75, -1.0, 0.55), 1.25), ('far', (0.6, -1.0, 0.35), 5.0)):
                if name == 'changi-runway' and view != 'quarter': continue
                look(c, d, size * k); shoot(os.path.join(SHEETS, f'{name}-{view}-{tag}.png'))
    for ob in SC.objects:
        if ob.type == 'MESH': ob.hide_render = True
    extra = []
    for name, x, y, z, yaw in LAYOUT:
        if name not in MODELS: continue
        cp = MODELS[name].copy(); SC.collection.objects.link(cp); cp.hide_render = False; extra.append(cp); cp.location = (x, -z, y); cp.rotation_euler = (0, 0, yaw)
    g = box(270, 570, 0.2, 1050, -20, -0.26, m='grass'); g.hide_render = False; extra.append(g)
    sea = box(900, 400, 0.2, 1050, -500, -0.5, m='c-water'); sea.hide_render = False; extra.append(sea)
    for (ax, az), (bx, bz), w in (((930, 60), (1110, 60), 10), ((940, -90), (1100, -90), 12)):
        r = box(bx - ax, w, 0.1, (ax + bx) / 2, -az, -0.06, m='c-granite'); r.hide_render = False; extra.append(r)
    c = Vector((1050, 40, 10)); jc = Vector((JX, -JZ, 0))
    views = [('front', c, (0, -1, 0.5), 420, 40), ('quarter', c, (0.8, -0.9, 0.6), 430, 40), ('far', c, (0.4, -1, 0.3), 800, 40),
             ('close-jewel', jc + Vector((0, 0, 14)), (-0.9, -0.5, 0.45), 150, 40), ('close-airport', Vector((1040, 140, 8)), (-0.4, -1, 0.5), 170, 40),
             # through the oculus: from above, looking straight down into Jewel; then from the hoop at the oculus (y 40) down the Vortex
             ('oculus-above', jc + Vector((0, 0, 30)), (0.02, -0.06, 1), 45, 28), ('oculus-in', jc + Vector((0, 0, 8)), (0.12, -0.2, 1), 32, 18),
             ('inside', jc + Vector((8, 0, 14)), (-1, 0.35, 0.18), 46, 24), ('canopy-park', Vector((1085, -20, 19)), (-1, -0.6, 0.4), 22, 30)]
    for night in (False, True):
        daynight(night); tag = 'night' if night else 'day'
        for view, cc, d, dist, lens in views: look(cc, d, dist, lens); shoot(os.path.join(SHEETS, f'district-{view}-{tag}.png'))
    for e in extra: bpy.data.objects.remove(e, do_unlink=True)

if SHEETS: sheets()
for m in bpy.data.materials:
    if m.name in COLOURS or not m.use_nodes: continue
    for n in [n for n in m.node_tree.nodes if n.type == 'TEX_IMAGE']: m.node_tree.nodes.remove(n)
    b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (1, 1, 1, 1); b.inputs['Emission Strength'].default_value = 0
sel([o for o in MODELS.values()])
path = os.path.join(OUT, 'changi.glb' if not ONLY else 'changi-only.glb')
bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=False, export_animations=False,
                          export_image_format='WEBP', export_meshopt_compression_enable=True, export_yup=True)
print('EXPORTED', path, os.path.getsize(path))
