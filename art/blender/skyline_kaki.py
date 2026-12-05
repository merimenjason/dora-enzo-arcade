# Skyline Guardians, chapters round (packet K1): Kaki, SwarmCo's cheerful delivery assistant, the boss rigs it docks into
# for chapters 2 to 5, and the chapters' story props. See docs/skyline-chapters.md (Kaki, the boss stages, the art list)
# and docs/skyline-chapters-notes/K1.md (the bones, clips, anchors and the face atlas, for the chapter drawers and K2).
#
# Three steps, each rerunnable:
#   python3 art/blender/skyline_kaki.py --paint <src> [name ...]   Codex paints the tiles and the eight faces into <src>
#   python3 art/blender/skyline_kaki.py --tex <src>                 <src>/*.png -> public/art/skyline/kaki/*.webp (the atlas too)
#   blender -b -P art/blender/skyline_kaki.py -- [--only kaki,tug,locker,kite,crawler,props] [--sheet <dir>]
#   python3 art/blender/skyline_kaki.py --compose <dir>             tiles a --sheet folder into sheet-<glb>.png
# The build reads the tiles from public/art/skyline/kaki/ (and the shared hazard and steel tiles from public/art/skyline/),
# so K2 can rebuild from the repo alone. --sheet renders the review sheets (front, quarter and side, and every clip at
# eight frames, toon-shaded with an outline) from the exported glbs.
#
# Imported by K2 (art/blender/skyline_kaki_rigs2.py): put art/blender on sys.path and `import skyline_kaki as K` inside
# Blender. That loads the helpers (fresh, tex, flat, box, cyl, ball, ring, decal, rig, anchor, skin, clips, P, export, cab,
# faces_mat, FACE_UV, stat) and builds nothing; K.OUT is public/art/skyline/kaki/ unless --out is given.
import sys, os, math, json, subprocess
try:
    import bpy
    from mathutils import Vector, Euler, Matrix
except ImportError:
    bpy = None
HERE = os.path.dirname(os.path.abspath(__file__)); GAME = os.path.normpath(os.path.join(HERE, '..', '..', 'public', 'art', 'skyline')); KAKI = os.path.join(GAME, 'kaki')
# the face atlas: 4 columns by 2 rows of 512 x 512 cells, in this order (see the notes for the UV offsets)
FACES = ['happy', 'blink', 'wink', 'wow', 'sulk', 'grin', 'dizzy', 'love']
TILES = ['swarm-panel', 'kaki-bag', 'locker', 'kite-sail', 'lantern', 'crate-wood', 'gift-wrap']

# ======================= painting (plain python, Codex) =======================
STYLE = (" Style: match the attached Skyline Guardians SwarmCo textures exactly: soft painted 3D-cartoon look, chunky readable shapes, "
         "warm Singapore daylight, clean rich colour, soft brushwork. No text, no letters, no numbers, no logos, no watermark.")
TILE = "Seamless tileable texture (the left edge continues into the right edge and the top into the bottom), flat front-on, evenly lit, no perspective, filling the whole square: "
FACE = ("A SQUARE 1024x1024 picture of ONE cartoon robot face shown on a glowing screen, filling the whole frame edge to edge: the screen is a deep navy-black "
        "glass panel with a faint dark-blue scanline sheen and a soft vignette, and the face is drawn in bright glowing warm-white and SwarmCo orange (#ff7a1a) "
        "light, like a friendly delivery robot's display: simple bold rounded shapes, thick soft glowing strokes, two big eyes in the upper middle and a mouth "
        "below them, centred, the face taking about 70% of the frame width. Flat front-on, no bezel, no frame, no screen edge visible, nothing else. Expression: ")
SWARM = ['ref-mech-metal', 'ref-hazard', 'ref-drone-shell']
PAINT = [
    ['face-happy', ['ref-mech-face', 'ref-drone-eye'], FACE + "HAPPY: two tall rounded oval eyes and a wide open cheerful smile, like a delivery app's mascot saying 'Order picked up!'."],
    # the other seven copy face-happy's look (it is passed as the first reference)
    ['face-blink', ['face-happy'], FACE + "BLINK: both eyes closed as two short gently curved horizontal lines, the same wide smile as the reference. Same drawing style, colours, glow and screen as the attached face."],
    ['face-wink', ['face-happy'], FACE + "WINK: the left eye a tall rounded oval as in the reference, the right eye closed as a happy upward arc, a cheeky lopsided grin. Same drawing style, colours, glow and screen as the attached face."],
    ['face-wow', ['face-happy'], FACE + "SURPRISED: both eyes big perfect circles with a small highlight dot, a small round open 'o' mouth, two little exclamation sparks above the eyes. Same drawing style, colours, glow and screen as the attached face."],
    ['face-sulk', ['face-happy'], FACE + "SULKING: eyes as half-closed droopy flat ovals looking down, a small wobbly downturned frown, one small glowing teardrop under one eye. Same drawing style, colours, glow and screen as the attached face."],
    ['face-grin', ['face-happy'], FACE + "SMUG GRIN, speeding away: eyes as two confident forward-leaning chevrons '> <' style, a huge toothy grin, three little speed lines at the right side. Same drawing style, colours, glow and screen as the attached face."],
    ['face-dizzy', ['face-happy'], FACE + "DIZZY, just knocked: each eye a glowing spiral swirl, a wavy zigzag mouth, two tiny stars circling. Same drawing style, colours, glow and screen as the attached face."],
    ['face-love', ['face-happy'], FACE + "DELIGHTED, a new order has come in: both eyes are glowing heart shapes, a wide open smile with blushing cheek marks. Same drawing style, colours, glow and screen as the attached face."],
    ['swarm-panel', SWARM, TILE + "SwarmCo machine armour: bright SwarmCo orange (#ff7a1a) painted sheet-metal plates in a grid of two by two big panels with thick dark seams, rows of round domed rivets along every seam, a narrow yellow-and-black hazard-stripe band across the middle, a few scuffs and chipped paint showing grey metal, small vent slots in one panel. The same rivet and seam style as the attached yellow mech-metal texture, but orange." + STYLE],
    ['kaki-bag', SWARM, TILE + "the side of an insulated food-delivery backpack box: bright SwarmCo orange (#ff7a1a) padded waterproof fabric quilted in big soft rectangles, a horizontal reflective silver safety strip across the middle, piped darker-orange edges and a little stitched carry loop, slightly puffy, clean." + STYLE],
    ['locker', SWARM, TILE + "the front of a bank of self-service parcel lockers: a grid of three by three small square locker doors in warm light-grey metal with SwarmCo orange (#ff7a1a) frames between them, each door with a small dark keypad panel, a tiny green status light and a short bar handle, rivets at the frame corners." + STYLE],
    ['kite-sail', SWARM, TILE + "taut kite-sail ripstop fabric: big diagonal panels of SwarmCo orange (#ff7a1a) and cream-white nylon with a fine ripstop grid weave, stitched seams with darker orange binding tape, a soft sheen." + STYLE],
    ['lantern', ['ref-lotus', 'ref-satay'], TILE + "the paper of a red Chinese festival lantern seen up close, as on Pagoda Street in Chinatown at Mid-Autumn: glowing warm red waxed paper stretched over thin vertical bamboo ribs, gold painted bands near the top and bottom with a simple cloud scroll pattern, a soft inner glow." + STYLE],
    ['crate-wood', ['ref-parcel', 'ref-satay'], TILE + "the side of a sturdy wooden delivery crate: pale pine planks running horizontally with darker gaps, a diagonal brace, iron corner brackets with round bolts, a stamped yellow-and-black hazard corner mark, slight weathering." + STYLE],
    ['gift-wrap', ['ref-parcel', 'ref-lotus'], TILE + "festive Christmas wrapping paper as on gifts under Orchard Road's light-up: glossy deep red paper with a scattered pattern of gold stars, little white snowflakes and green holly sprigs, evenly spaced." + STYLE],
]

def paint(src, only):
    from concurrent.futures import ThreadPoolExecutor
    from PIL import Image
    os.makedirs(src, exist_ok=True)
    for n in ('mech-metal', 'hazard', 'mech-face', 'drone-shell', 'drone-eye', 'parcel', 'satay', 'lotus'):
        p = os.path.join(src, f'ref-{n}.png')
        if not os.path.exists(p): Image.open(os.path.join(GAME, n + '.webp')).convert('RGB').save(p)
    def go(j):
        name, refs, prompt = j
        for _ in range(2):
            if os.path.exists(os.path.join(src, name + '.png')): break
            c = ['codex', 'exec', '--skip-git-repo-check', '-C', src, '-s', 'workspace-write', '-o', os.path.join(src, f'last-{name}.txt'),
                 f"Generate ONE image with your image generation tool and save it in this folder as {name}.png. Do not commit or push anything and do not touch any git repository. "
                 f"Do not edit or post-process the image with code; save exactly what the image tool produced. {prompt}"]
            for r in refs: c += ['-i', os.path.join(src, r + '.png')]
            try: subprocess.run(c, stdin=subprocess.DEVNULL, stdout=open(os.path.join(src, f'log-{name}.txt'), 'w'), stderr=subprocess.STDOUT, timeout=900)
            except subprocess.TimeoutExpired: pass
        print(name, os.path.exists(os.path.join(src, name + '.png')), flush=True)
    todo = [j for j in PAINT if not only or j[0] in only]
    for j in todo:   # the other faces copy face-happy, so it goes first
        if j[0] == 'face-happy': go(j)
    with ThreadPoolExecutor(6) as ex: list(ex.map(go, [j for j in todo if j[0] != 'face-happy']))

def tiles(src):
    """the paintings into webp: tiles at 512, and the eight faces as one 2048 x 1024 atlas"""
    from PIL import Image
    os.makedirs(KAKI, exist_ok=True)
    for n in TILES:
        Image.open(os.path.join(src, n + '.png')).convert('RGB').resize((512, 512), Image.LANCZOS).save(os.path.join(KAKI, n + '.webp'), 'WEBP', quality=84, method=6); print(n)
    at = Image.new('RGB', (2048, 1024))
    for i, f in enumerate(FACES): at.paste(Image.open(os.path.join(src, f'face-{f}.png')).convert('RGB').resize((512, 512), Image.LANCZOS), ((i % 4) * 512, (i // 4) * 512))
    at.save(os.path.join(KAKI, 'kaki-faces.webp'), 'WEBP', quality=86, method=6); print('kaki-faces')

def compose(d):
    """tiles the renders of --sheet into one review sheet per glb: <d>/sheet-<name>.png (the rest views, then a row per clip)"""
    import glob, re
    from PIL import Image, ImageDraw
    props = sorted(glob.glob(os.path.join(d, 'props-story-*-quarter.png')))
    if props:   # one tile per prop (quarter view), labelled, 5 to a row
        w = 200; out = Image.new('RGB', (5 * w, ((len(props) + 4) // 5) * (w + 16)), (40, 44, 52)); dr = ImageDraw.Draw(out)
        for k, p in enumerate(props):
            x, y = (k % 5) * w, (k // 5) * (w + 16); out.paste(Image.open(p).convert('RGB').resize((w, w)), (x, y + 16))
            dr.text((x + 4, y + 2), os.path.basename(p)[len('props-story-'):-len('-quarter.png')], fill=(255, 255, 255))
        out.save(os.path.join(d, 'sheet-props-story.png')); print('sheet props-story', len(props))
    names = sorted({os.path.basename(p).split('-rest-')[0] for p in glob.glob(os.path.join(d, '*-rest-*.png'))} - {'props-story'})
    for n in names:
        rows = [('rest', sorted(glob.glob(os.path.join(d, f'{n}-rest-*.png'))))]
        clips = sorted({re.sub(r'-\d+\.png$', '', os.path.basename(p))[len(n) + 1:] for p in glob.glob(os.path.join(d, f'{n}-*-[0-9].png'))} - {'rest'})
        for c in clips: rows.append((c, [os.path.join(d, f'{n}-{c}-{k}.png') for k in range(8) if os.path.exists(os.path.join(d, f'{n}-{c}-{k}.png'))]))
        w = 160; out = Image.new('RGB', (110 + 8 * w, len(rows) * w), (40, 44, 52)); dr = ImageDraw.Draw(out)
        for i, (c, ps) in enumerate(rows):
            dr.text((6, i * w + w // 2 - 6), c, fill=(255, 255, 255))
            for k, p in enumerate(ps): out.paste(Image.open(p).convert('RGB').resize((w, w)), (110 + k * w, i * w))
        out.save(os.path.join(d, f'sheet-{n}.png')); print('sheet', n, len(rows))

if bpy is None:
    a = sys.argv[1:]
    if a[:1] == ['--paint']: paint(os.path.abspath(a[1]), set(a[2:]))
    elif a[:1] == ['--tex']: tiles(os.path.abspath(a[1]))
    elif a[:1] == ['--compose']: compose(os.path.abspath(a[1]))
    else: print('usage: see the header of art/blender/skyline_kaki.py'); sys.exit(1)
    sys.exit(0)

# ======================= Blender: helpers (K2 imports these) =======================
# Built like skyline_swarm.py: every part is a mesh moving rigidly with one bone, joined into one skinned mesh per
# machine. Blender is Z up with the front facing -Y (+Z in three.js after export). The top bone of every rig carries
# geometry of its own, so every joint in the skin has weight (the weights gate).
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def opt(k, d=None): return argv[argv.index(k) + 1] if k in argv else d
ONLY = set((opt('--only', 'kaki,tug,locker,kite,crawler,props')).split(','))
OUT = opt('--out', KAKI); SHEET = opt('--sheet')
r = math.radians

def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.scene.render.fps = 24; mats.clear(); PARTS.clear(); MASK.clear()

mats = {}
def tex(name, folder=None, alpha=False, emit=0.0, cap=512):
    """a material painted with one of the tiles (public/art/skyline/kaki/<name>.webp, or public/art/skyline/ for the shared ones)"""
    if name in mats: return mats[name]
    p = os.path.join(folder or KAKI, name + '.webp')
    if not os.path.exists(p): p = os.path.join(GAME, name + '.webp')
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    im = nt.nodes.new('ShaderNodeTexImage'); im.image = bpy.data.images.load(p)
    if max(im.image.size) > cap: im.image.scale(cap * im.image.size[0] // max(im.image.size), cap * im.image.size[1] // max(im.image.size))
    nt.links.new(im.outputs['Color'], b.inputs['Base Color']); b.inputs['Roughness'].default_value = 0.7
    if alpha: nt.links.new(im.outputs['Alpha'], b.inputs['Alpha'])
    if emit: nt.links.new(im.outputs['Color'], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = emit
    mats[name] = m; return m
def flat(name, rgb, emit=0.0):
    """a flat colour; a name with 'glow' in it is drawn unlit by the game"""
    if name in mats: return mats[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = 0.6
    if emit: b.inputs['Emission Color'].default_value = (*rgb, 1); b.inputs['Emission Strength'].default_value = emit
    mats[name] = m; return m
def faces_mat():
    """Kaki's screen: the 4 x 2 face atlas, lit from inside"""
    return tex('kaki-faces', emit=0.8, cap=1024)

PARTS = []
def done(o, m, bname, tile=None, smooth=False):
    o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth = smooth
    if tile:  # repeat the texture by size: one tile per `tile` metres
        bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.cube_project(cube_size=tile); bpy.ops.object.mode_set(mode='OBJECT'); o.select_set(False)
    PARTS.append((o, bname)); return o
def _apply(o, rot=True):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.transform_apply(location=False, rotation=rot, scale=True)
def box(name, c, size, m, bname, tile=None, rot=(0, 0, 0), bevel=0.0, seg=1):
    bpy.ops.mesh.primitive_cube_add(size=1, location=c, rotation=rot); o = bpy.context.object; o.name = name; o.scale = size; _apply(o)
    if bevel:
        md = o.modifiers.new('b', 'BEVEL'); md.width = bevel; md.segments = seg; md.limit_method = 'NONE'; bpy.ops.object.modifier_apply(modifier='b')
    return done(o, m, bname, tile, smooth=bevel > 0 and seg > 1)
def cyl(name, c, rad, depth, m, bname, rot=(0, 0, 0), tile=None, verts=12, r2=None):
    if r2 is None: bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=rad, depth=depth, location=c, rotation=rot)
    else: bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=rad, radius2=r2, depth=depth, location=c, rotation=rot)
    o = bpy.context.object; o.name = name; return done(o, m, bname, tile)
def ball(name, c, size, m, bname, tile=None, seg=12, rings=8):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=rings, radius=1, location=c); o = bpy.context.object; o.name = name; o.scale = size; _apply(o, rot=False)
    return done(o, m, bname, tile, smooth=True)
def ring(name, c, R, t, m, bname, rot=(0, 0, 0), seg=16, tseg=6):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=t, major_segments=seg, minor_segments=tseg, location=c, rotation=rot); o = bpy.context.object; o.name = name
    return done(o, m, bname, smooth=True)
def decal(name, c, w, h, m, bname, rot=(r(90), 0, 0), uv=None):
    """a painted picture on a flat card (UVs 0..1, or the rectangle uv=(u0, v0, u1, v1) in Blender's bottom-up terms), facing -Y by default"""
    bpy.ops.mesh.primitive_plane_add(size=1, location=c, rotation=rot); o = bpy.context.object; o.name = name; o.scale = (w, h, 1); _apply(o)
    if uv:
        u0, v0, u1, v1 = uv
        for d in o.data.uv_layers.active.data: d.uv = (u0 + d.uv[0] * (u1 - u0), v0 + d.uv[1] * (v1 - v0))
    return done(o, m, bname)
FACE_UV = (0.0, 0.5, 0.25, 1.0)   # the atlas's first cell (happy), top left: what a screen shows when nothing swaps it

def rig(name, bones):
    """bones: [(name, head, tail, parent)]; the first is the top bone, and it must carry a part. Every bone is laid along
    +Y with no roll whatever tail says (only its length is kept), so a bone's local axes are the world's: a pose's
    rotation (x, y, z) in degrees is pitch (+x tips the front, -Y, down), roll about the front axis (+y lowers +X) and
    yaw (+z swings +X towards the back), and its location is in metres along world X, Y (back) and Z (up)."""
    bpy.ops.object.armature_add(location=(0, 0, 0)); a = bpy.context.object; a.name = name
    bpy.ops.object.mode_set(mode='EDIT'); eb = a.data.edit_bones
    def lay(b, h, t):
        L = max(0.1, (Vector(t) - Vector(h)).length); b.head = h; b.tail = (h[0], h[1] + L, h[2]); b.roll = 0
    top = eb[0]; top.name = bones[0][0]; lay(top, bones[0][1], bones[0][2])
    for n, h, t, p in bones[1:]: b = eb.new(n); lay(b, h, t); b.parent = eb[p]
    bpy.ops.object.mode_set(mode='OBJECT'); return a
def anchor(a, name, bone, at):
    """an empty that rides a bone (exported as a child node of the joint): where Kaki docks, where shots leave, where tow lines tie"""
    e = bpy.data.objects.new(name, None); bpy.context.scene.collection.objects.link(e); e.empty_display_size = 0.3
    e.parent = a; e.parent_type = 'BONE'; e.parent_bone = bone
    bpy.context.view_layer.update(); e.matrix_world = Matrix.Translation(Vector(at)); return e
def skin(a, mesh_name):
    """join the parts into one mesh, every vertex fully on its part's bone"""
    for o, bn in PARTS:
        g = o.vertex_groups.new(name=bn); g.add(list(range(len(o.data.vertices))), 1.0, 'REPLACE')
    bpy.ops.object.select_all(action='DESELECT')
    for o, _ in PARTS: o.select_set(True)
    bpy.context.view_layer.objects.active = PARTS[0][0]; bpy.ops.object.join(); m = bpy.context.object; m.name = mesh_name
    m.parent = a; mod = m.modifiers.new('rig', 'ARMATURE'); mod.object = a; PARTS.clear(); return m
def fcurves(act):
    """every F-curve of an action, on the layered actions of Blender 4.4+ as well as the old ones"""
    if hasattr(act, 'layers') and len(act.layers):
        return [fc for l in act.layers for s in l.strips for cb in s.channelbags for fc in cb.fcurves]
    return list(getattr(act, 'fcurves', []))
MASK = {}   # clip -> the bones it may move (the others are dropped from it after export, so it layers over the body clips)
def clips(a, table, linear=()):
    """table: [(name, frames, bones)], bones None for every bone; frames [(frame, {bone: (rot, loc, scale)})]"""
    pb = a.pose.bones
    for b in pb: b.rotation_mode = 'XYZ'
    a.animation_data_create()
    for name, frames, bones in table:
        act = bpy.data.actions.new(name); a.animation_data.action = act
        use = [p for p in pb if bones is None or p.name in bones]
        if bones is not None: MASK[name] = sorted(bones)
        for f, poses in frames:
            for p in use:
                rot, loc, scl = poses.get(p.name, ((0, 0, 0), (0, 0, 0), (1, 1, 1)))
                p.rotation_euler = Euler(tuple(r(v) for v in rot)); p.location = Vector(loc); p.scale = Vector(scl)
                for path in ('rotation_euler', 'location', 'scale'): p.keyframe_insert(path, frame=f - frames[0][0] + 1)
        if name in linear:
            for fc in fcurves(act):
                for k in fc.keyframe_points: k.interpolation = 'LINEAR'
        act.use_fake_user = True; trk = a.animation_data.nla_tracks.new(); trk.name = name; trk.strips.new(name, 1, act); a.animation_data.action = None
    for p in pb: p.rotation_euler = (0, 0, 0); p.location = (0, 0, 0); p.scale = (1, 1, 1)
def P(**kw):
    """a pose: bone=(rot) or bone=(rot, loc) or bone=(rot, loc, scale); names use _ for . (arm_L is arm.L)"""
    out = {}
    for k, v in kw.items():
        n = k.replace('_', '.'); v = v if isinstance(v[0], tuple) else (v,)
        out[n] = (v[0], v[1] if len(v) > 1 else (0, 0, 0), v[2] if len(v) > 2 else (1, 1, 1))
    return out
def export(path, extras=None, meshopt=False):
    """a skinned glb (stored uncompressed, as drone.glb and mech.glb, so the tests can read the weights), then the masked
    clips are trimmed to their own bones; extras go on the scene's first node (the armature)"""
    if extras:
        for o in bpy.context.scene.objects:
            if o.type == 'ARMATURE': o['kaki'] = json.dumps(extras)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_animations=True, export_nla_strips=True, export_force_sampling=True, export_apply=False,
                              export_image_format='WEBP', export_extras=True, export_meshopt_compression_enable=meshopt, export_yup=True)
    if MASK: trim(path, MASK)
    print('WROTE', path)
def trim(path, mask):
    """drop every channel of a masked clip that drives a bone outside its mask (the exporter samples every bone)"""
    import struct
    b = open(path, 'rb').read(); jl = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + jl]); rest = b[20 + jl:]
    for an in j.get('animations', []):
        if an['name'] not in mask: continue
        keep = [c for c in an['channels'] if j['nodes'][c['target']['node']].get('name') in mask[an['name']]]
        used = sorted({c['sampler'] for c in keep}); remap = {s: i for i, s in enumerate(used)}
        an['samplers'] = [an['samplers'][s] for s in used]
        for c in keep: c['sampler'] = remap[c['sampler']]
        an['channels'] = keep
    js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    out = b[:12] + struct.pack('<I', len(js)) + b'JSON' + js + rest
    out = out[:8] + struct.pack('<I', len(out)) + out[12:]
    open(path, 'wb').write(out)

def cab(bname, c, w=3.0, h=2.4, d=2.0, panel=None, look=None):
    """a SwarmCo cab: an orange box with Kaki's screen (the face atlas, the happy cell) on its front, a hazard brow, a
    beacon on top. c is the middle of its base; returns the screen's centre (for the dock anchor). K2's rigs use it too."""
    panel = panel or tex('swarm-panel'); haz = tex('hazard'); dark = flat('swarm-dark', (0.1, 0.1, 0.12)); glow = flat('beacon-glow', (1.0, 0.55, 0.1), 3.0)
    x, y, z = c
    box(f'cab.{bname}', (x, y, z + h / 2), (w, d, h), panel, bname, tile=max(w, h), bevel=min(w, h) * 0.08, seg=1)
    box(f'bezel.{bname}', (x, y - d / 2 - 0.02, z + h * 0.48), (w * 0.82, 0.08, h * 0.72), dark, bname)
    s = min(w * 0.74, h * 0.64)
    decal(f'screen.{bname}', (x, y - d / 2 - 0.07, z + h * 0.48), s, s, faces_mat(), bname, uv=FACE_UV)
    box(f'brow.{bname}', (x, y - d / 2 - 0.05, z + h - h * 0.06), (w * 1.02, 0.14, h * 0.12), haz, bname, tile=h * 0.5)
    cyl(f'beacon.{bname}', (x, y, z + h + h * 0.06), h * 0.08, h * 0.12, glow, bname, verts=8)
    return (x, y - d / 2 - 0.1, z + h * 0.48)

def tris_of(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)
STATS = {}
def stat(name, mesh): STATS[name] = tris_of(mesh); print('TRIS', name, STATS[name])

# ======================= Kaki =======================
# A round, cheerful rider drone, about 1 m of insulated SwarmCo food bag with a screen for a face, four rotors on arms
# from its top corners (2 m across), two stubby mitten arms and a bobble antenna. Origin at the middle of the bag.
# Bones: body (top), screen, lid, antenna, arm.L, arm.R, rotor.FL/FR/BL/BR. Clips: idle, move, wave, pop-out, zoom-off, sulk.
KAKI_FACES = {'idle': 'happy', 'move': 'grin', 'wave': 'wink', 'pop-out': 'wow', 'zoom-off': 'grin', 'sulk': 'sulk'}
def build_kaki():
    fresh()
    bag, panel, haz, fan = tex('kaki-bag'), tex('swarm-panel'), tex('hazard'), tex('fan', alpha=True)
    dark = flat('kaki-dark', (0.1, 0.1, 0.13)); white = flat('kaki-white', (0.96, 0.95, 0.92)); silver = flat('kaki-silver', (0.78, 0.8, 0.84))
    glow = flat('kaki-glow', (1.0, 0.55, 0.12), 3.0)
    R = [('FL', -0.72, -0.62), ('FR', 0.72, -0.62), ('BL', -0.72, 0.62), ('BR', 0.72, 0.62)]
    a = rig('kaki-rig', [('body', (0, 0, -0.45), (0, 0, 0.1), None), ('screen', (0, -0.42, 0.02), (0, -0.62, 0.02), 'body'),
                         ('lid', (0, 0.4, 0.46), (0, -0.2, 0.46), 'body'), ('antenna', (0.18, 0.05, 0.56), (0.18, 0.05, 0.95), 'lid'),
                         ('arm.L', (-0.52, 0, 0.0), (-0.8, 0, -0.18), 'body'), ('arm.R', (0.52, 0, 0.0), (0.8, 0, -0.18), 'body')]
            + [(f'rotor.{n}', (x, y, 0.5), (x, y, 0.7), 'body') for n, x, y in R])
    # the bag: a soft rounded box, quilted orange, with a reflective strip, a hazard skirt and little feet
    box('bag', (0, 0, 0), (1.0, 0.8, 0.9), bag, 'body', tile=0.9, bevel=0.28, seg=4)
    box('skirt', (0, 0, -0.42), (0.92, 0.72, 0.1), haz, 'body', tile=0.5)
    for sx in (-1, 1):
        for sy in (-1, 1): ball(f'foot.{sx}{sy}', (sx * 0.32, sy * 0.24, -0.5), (0.09, 0.09, 0.06), dark, 'body', seg=8, rings=4)
    # the rotor arms reach out from the top corners to the motors
    for n, x, y in R:
        box(f'boom.{n}', (x * 0.62, y * 0.62, 0.42), (0.08, math.hypot(x, y) * 0.9, 0.07), dark, 'body', rot=(0, 0, math.atan2(-x, y)))
        cyl(f'motor.{n}', (x, y, 0.46), 0.07, 0.12, dark, 'body', verts=8)
        ring(f'guard.{n}', (x, y, 0.5), 0.33, 0.035, panel, 'body', seg=14, tseg=4)
        decal(f'fan.{n}', (x, y, 0.53), 0.6, 0.6, fan, f'rotor.{n}', rot=(0, 0, 0))
    # the screen face (the atlas's happy cell) in a dark bezel on the bag's front
    box('bezel', (0, -0.42, 0.04), (0.7, 0.08, 0.62), dark, 'screen', bevel=0.06, seg=2)
    decal('face', (0, -0.465, 0.04), 0.6, 0.54, faces_mat(), 'screen', uv=FACE_UV)
    # the lid: a padded flap with a carry handle, hinged at the back
    box('lid', (0, 0, 0.49), (0.86, 0.66, 0.12), bag, 'lid', tile=0.9, bevel=0.05, seg=2)
    box('handle', (0, 0.12, 0.6), (0.4, 0.06, 0.06), dark, 'lid')
    for s in (-1, 1): box(f'handle.{s}', (s * 0.18, 0.12, 0.56), (0.05, 0.06, 0.1), dark, 'lid')
    # the antenna and its glowing bobble (it bounces on every move)
    cyl('aerial', (0.18, 0.05, 0.75), 0.02, 0.38, silver, 'antenna', verts=6)
    ball('bobble', (0.18, 0.05, 0.97), (0.07, 0.07, 0.07), glow, 'antenna', seg=8, rings=6)
    # stubby arms with white mitten hands
    for s, n in ((-1, 'L'), (1, 'R')):
        cyl(f'arm.{n}', (s * 0.64, 0, -0.07), 0.065, 0.3, dark, f'arm.{n}', rot=(0, r(s * -60), 0), verts=8)
        ball(f'mitt.{n}', (s * 0.8, 0, -0.16), (0.13, 0.12, 0.14), white, f'arm.{n}', seg=10, rings=6)
    m = skin(a, 'kaki'); stat('kaki', m)

    def K(frame, rot=0.0, cs=1.0, body=(0, 0, 0), lift=(0, 0, 0), bs=(1, 1, 1), screen=(0, 0, 0), ss=(1, 1, 1), lid=(0, 0, 0), ant=(0, 0, 0), aL=(0, 0, 0), aR=(0, 0, 0), ars=1.0):
        p = {'body': (body, lift, bs), 'screen': (screen, (0, 0, 0), ss), 'lid': (lid, (0, 0, 0), (1, 1, 1)), 'antenna': (ant, (0, 0, 0), (1, 1, 1)),
             'arm.L': (aL, (0, 0, 0), (1, 1, 1)), 'arm.R': (aR, (0, 0, 0), (ars, ars, ars))}
        for n, _, _ in R: p[f'rotor.{n}'] = ((0, 0, rot * (1 if n in ('FL', 'BR') else -1)), (0, 0, 0), (cs, cs, cs))
        return (frame, p)
    clips(a, [
        # idle: a happy hover, a slow bob, arms swinging a little, the antenna wobbling; rotors two turns a second
        ('idle', [K(1, 0, lift=(0, 0, 0)), K(13, 360, lift=(0, 0, 0.06), body=(0, 3, 0), ant=(0, 8, 0), aL=(0, -10, 0), aR=(0, 10, 0)),
                  K(25, 720, lift=(0, 0, 0), ant=(0, -6, 0)), K(37, 1080, lift=(0, 0, -0.06), body=(0, -3, 0), ant=(0, 8, 0), aL=(0, 10, 0), aR=(0, -10, 0)), K(49, 1440)], None),
        # move: nose down, scooting along, arms tucked back, the antenna streaming behind
        ('move', [K(1, 0, body=(16, 0, 0), ant=(-30, 0, 0), aL=(0, 0, -30), aR=(0, 0, 30), lid=(-6, 0, 0)), K(7, 540, body=(18, 0, 4), ant=(-38, 0, 6), aL=(0, 0, -36), aR=(0, 0, 36)),
                  K(13, 1080, body=(16, 0, 0), ant=(-30, 0, 0), aL=(0, 0, -30), aR=(0, 0, 30), lid=(-6, 0, 0)), K(19, 1620, body=(18, 0, -4), ant=(-38, 0, -6), aL=(0, 0, -36), aR=(0, 0, 36)), K(25, 2160, body=(16, 0, 0), ant=(-30, 0, 0), aL=(0, 0, -30), aR=(0, 0, 30), lid=(-6, 0, 0))], None),
        # wave: the right mitt high, waving side to side, the body leaning into it ("Order picked up!")
        ('wave', [K(1, 0, body=(0, 8, 0), aR=(0, -100, -40), ars=1.3, screen=(0, 6, 0)), K(7, 540, body=(0, 10, 0), aR=(0, -125, -15), ars=1.3, screen=(0, 8, 4), ant=(0, 14, 0)),
                  K(13, 1080, body=(0, 8, 0), aR=(0, -95, -45), ars=1.3, screen=(0, 6, -4), ant=(0, -6, 0)), K(19, 1620, body=(0, 10, 0), aR=(0, -125, -15), ars=1.3, screen=(0, 8, 4), ant=(0, 14, 0)),
                  K(25, 2160, body=(0, 8, 0), aR=(0, -100, -40), ars=1.3, screen=(0, 6, 0))], None),
        # pop-out: squashed flat in the dock, then springing up out of it, lid flapping, arms flung wide, and settling
        ('pop-out', [K(1, 0, cs=0.4, lift=(0, 0, -0.5), bs=(1.25, 1.25, 0.55), lid=(0, 0, 0), aL=(0, -30, 0), aR=(0, 30, 0)),
                     K(6, 400, cs=1, lift=(0, 0, 0.5), bs=(0.85, 0.85, 1.3), lid=(-70, 0, 0), ant=(30, 0, 0), aL=(0, 90, 0), aR=(0, -90, 0), ss=(1.15, 1.15, 1.15)),
                     K(11, 900, lift=(0, 0, 0.3), bs=(1.1, 1.1, 0.9), lid=(-20, 0, 0), ant=(-24, 0, 0), aL=(0, 70, 0), aR=(0, -70, 0)),
                     K(16, 1400, lift=(0, 0, 0.1), bs=(0.97, 0.97, 1.04), ant=(12, 0, 0), aL=(0, 40, 0), aR=(0, -40, 0)), K(24, 2160)], None),
        # zoom-off: a crouch and a cheeky look back, then nose right down and away (forward 8 m and up 3 m: hide it after)
        ('zoom-off', [K(1, 0), K(6, 300, lift=(0, 0, -0.2), bs=(1.1, 1.1, 0.85), body=(-12, 0, 0), screen=(0, 0, 20), aL=(0, 40, 0), aR=(0, -40, 0)),
                      K(10, 900, lift=(0, -1.5, 0.6), body=(35, 0, 0), ant=(-50, 0, 0), aL=(0, 0, -50), aR=(0, 0, 50), bs=(0.9, 0.9, 1.1)),
                      K(18, 1900, lift=(0, -8, 3), body=(40, 0, 0), ant=(-55, 0, 0), aL=(0, 0, -50), aR=(0, 0, 50), bs=(0.9, 0.9, 1.1))], None),
        # sulk: slumped low and forward, arms hanging, the antenna drooping, a slow sigh from side to side, rotors idling slowly
        ('sulk', [K(1, 0, lift=(0, 0, -0.3), body=(8, 12, 0), screen=(14, 0, 0), ant=(70, 0, 0), aL=(0, -60, 0), aR=(0, 60, 0), lid=(-4, 0, 0)),
                  K(25, 180, lift=(0, 0, -0.38), body=(10, 16, 4), screen=(16, 0, 6), ant=(80, 0, 14), aL=(0, -66, 0), aR=(0, 54, 0), lid=(-8, 0, 0)),
                  K(49, 360, lift=(0, 0, -0.3), body=(8, 12, 0), screen=(14, 0, 0), ant=(70, 0, 0), aL=(0, -60, 0), aR=(0, 60, 0), lid=(-4, 0, 0))], None),
    ], linear=('idle', 'move', 'wave'))
    export(os.path.join(OUT, 'kaki.glb'), {'faces': FACES, 'grid': [4, 2], 'clipFaces': KAKI_FACES, 'tris': STATS['kaki']})

# ======================= the boss rigs (chapters 2 to 5) =======================
# Each is a SwarmCo machine made from its own district, in the crane-mech's family (riveted panels, hazard trim) but in
# SwarmCo orange, with Kaki's screen in its cab and an anchor named `dock` where Kaki sits (its pop-out starts there).
# Body clips mirror the crane-mech's names: dock (Kaki climbs in and it powers up; plays once), idle, move, windup,
# attack, hurt, defeat. Clips named <part>-<n> (open-2, pull-5 ...) move only their own bones, so a drawer plays them
# on top of the body clips; the body clips leave those bones alone (MASK), and defeat moves everything.
def swarm_kit():
    return (tex('swarm-panel'), tex('hazard'), tex('steel'), flat('swarm-dark', (0.1, 0.1, 0.12)), flat('swarm-rubber', (0.16, 0.16, 0.17)),
            flat('rig-glow', (1.0, 0.62, 0.12), 3.0), flat('weak-glow', (1.0, 0.86, 0.25), 4.0))

# ---- chapter 2: the Tug-locker. A river tug (16 m bow to stern, 6.5 m beam; the river is 24 m wide) stacked with parcel
# lockers, towing three bumboats. Origin at the waterline, in the middle. The weak spot is the stern hatch on the back of
# the locker stack; the water cannon on the stack's front fires the arcs. Anchors: dock, muzzle (the cannon's mouth),
# tow (the stern bollard, where the three tow lines tie).
def build_tug():
    fresh(); panel, haz, steel, dark, rubber, glow, weak = swarm_kit(); lock = tex('locker'); white = flat('tug-white', (0.92, 0.92, 0.9))
    a = rig('tug-rig', [('hull', (0, 0, 0), (0, 2, 0), None), ('cab', (0, -3.6, 1.4), (0, -3, 1.4), 'hull'), ('stack', (0, 3, 1.4), (0, 4, 1.4), 'hull'),
                        ('hatch', (0, 5.62, 5.0), (0, 6, 5.0), 'stack'), ('cannon', (0, 0.6, 5.9), (0, 1.6, 5.9), 'stack'), ('prop', (0, 8.1, -0.7), (0, 8.6, -0.7), 'hull')])
    # the hull: a riveted orange box with a rounded bow, black tyre fenders all round, a steel deck
    box('hull', (0, 1.2, 0), (6.4, 13.6, 2.6), panel, 'hull', tile=4, bevel=0.3, seg=1)
    cyl('bow', (0, -5.6, 0), 3.2, 2.6, panel, 'hull', tile=4, verts=24)
    box('deck', (0, 0.4, 1.36), (6.0, 14.6, 0.12), steel, 'hull', tile=3)
    box('belt', (0, 1.2, -0.7), (6.6, 13.8, 0.5), haz, 'hull', tile=1.5)
    cyl('bow.fender', (0, -5.7, 0.5), 3.45, 1.0, rubber, 'hull', verts=24)
    for s in (-1, 1):
        for y in (-2.5, 0.5, 3.5, 6.5): ring(f'tyre.{s}.{y}', (s * 3.35, y, 0.6), 0.42, 0.18, rubber, 'hull', rot=(0, r(90), 0), seg=12, tseg=6)
    box('stern.fender', (0, 7.95, 0.6), (5.6, 0.5, 0.7), rubber, 'hull')
    cyl('bollard', (0, 7.2, 1.8), 0.3, 0.8, dark, 'hull', verts=8); box('bollard.bar', (0, 7.2, 2.0), (1.2, 0.2, 0.2), dark, 'hull')
    # the funnel, SwarmCo orange with a hazard band (the drawer puffs smoke out of it)
    cyl('funnel', (2.0, -0.6, 3.0), 0.55, 3.2, panel, 'hull', verts=10, tile=2); cyl('funnel.band', (2.0, -0.6, 4.2), 0.58, 0.5, haz, 'hull', verts=10, tile=1)
    # a mast behind the wheelhouse with a radar bar, a SwarmCo pennant and a beacon; lifebuoys; deck rails; a coil of tow line
    buoy = flat('c-buoy', (0.97, 0.97, 0.95))
    cyl('mast', (0, -1.6, 5.2), 0.14, 3.6, steel, 'hull', verts=8); box('radar', (0, -1.6, 6.3), (2.2, 0.3, 0.18), dark, 'hull'); cyl('mast.top', (0, -1.6, 7.1), 0.22, 0.36, glow, 'hull', verts=8)
    box('pennant', (0.6, -1.6, 6.7), (1.1, 0.05, 0.5), panel, 'hull', tile=1)
    for s in (-1, 1):
        ring(f'buoy.{s}', (s * 2.05, -3.0, 2.6), 0.42, 0.11, buoy, 'hull', rot=(0, r(90), 0), seg=12, tseg=5)
        for y in (1.0, 2.6, 4.2, 5.8, 7.0): cyl(f'rail.{s}.{y}', (s * 2.95, y, 1.9), 0.05, 1.0, steel, 'hull', verts=5)
        box(f'railbar.{s}', (s * 2.95, 4.0, 2.38), (0.08, 6.2, 0.08), steel, 'hull')
    ring('coil', (-1.6, 6.6, 1.55), 0.45, 0.14, flat('c-rope', (0.85, 0.75, 0.5)), 'hull', seg=12, tseg=5)
    # the wheelhouse is Kaki's cab, at the bow end
    dock = cab('cab', (0, -3.6, 1.4), w=4.2, h=2.8, d=2.6)
    for s in (-1, 1): box(f'window.{s}', (s * 2.12, -3.6, 3.2), (0.06, 1.8, 0.9), flat('tug-glass', (0.3, 0.45, 0.6)), 'cab')
    # the locker stack: three tiers of parcel lockers strapped down, a beacon on top
    box('stack', (0, 3.0, 3.6), (5.0, 5.0, 4.4), lock, 'stack', tile=2.2, bevel=0.1, seg=1)
    box('stack.roof', (0, 3.0, 5.9), (5.3, 5.3, 0.25), panel, 'stack', tile=3)
    for y in (1.2, 4.8): box(f'strap.{y}', (0, y, 3.6), (5.15, 0.18, 4.5), haz, 'stack', tile=1)
    # the stern hatch: a heavy locker door with a glowing frame (the weak spot), hinged at its top edge
    box('hatch', (0, 5.72, 3.8), (2.6, 0.22, 2.4), lock, 'hatch', tile=2.6)
    for z, hgt in ((5.0, 0.2), (2.6, 0.2)): box(f'hatch.glow.{z}', (0, 5.86, z), (2.8, 0.1, hgt), weak, 'hatch')
    for x in (-1.4, 1.4): box(f'hatch.side.{x}', (x, 5.86, 3.8), (0.2, 0.1, 2.6), weak, 'hatch')
    box('hatch.handle', (0, 5.9, 3.2), (1.0, 0.16, 0.16), dark, 'hatch')
    # the water cannon on a turret at the stack's front
    cyl('turret', (0, 0.6, 6.25), 0.9, 0.7, panel, 'cannon', verts=12, tile=2)
    cyl('barrel', (0, -0.9, 6.7), 0.32, 3.0, steel, 'cannon', rot=(r(90), 0, 0), verts=10, tile=1.5)
    cyl('nozzle', (0, -2.5, 6.7), 0.45, 0.5, haz, 'cannon', rot=(r(90), 0, 0), verts=10, tile=1)
    # the propeller under the stern (seen in the wash)
    cyl('hub', (0, 8.3, -0.7), 0.25, 0.5, dark, 'prop', rot=(r(90), 0, 0), verts=8)
    for k in range(3): box(f'blade.{k}', (0, 8.3, -0.7), (0.3, 0.1, 1.5), steel, 'prop', rot=(0, r(k * 120), 0))
    m = skin(a, 'rig-tug'); stat('rig-tug', m)
    anchor(a, 'dock', 'cab', dock); anchor(a, 'muzzle', 'cannon', (0, -2.8, 6.7)); anchor(a, 'tow', 'hull', (0, 7.6, 1.8))
    def T(f, hull=(0, 0, 0), lift=0.0, cab=(0, 0, 0), cs=1.0, stack=(0, 0, 0), hatch=(0, 0, 0), can=(0, 0, 0), cl=0.0, prop=0.0):
        return (f, {'hull': (hull, (0, 0, lift), (1, 1, 1)), 'cab': (cab, (0, 0, 0), (cs, cs, cs)), 'stack': (stack, (0, 0, 0), (1, 1, 1)),
                    'hatch': (hatch, (0, 0, 0), (1, 1, 1)), 'cannon': (can, (0, cl, 0), (1, 1, 1)), 'prop': ((0, prop, 0), (0, 0, 0), (1, 1, 1))})
    clips(a, [
        # dock: Kaki drops into the wheelhouse; the cab bounces, the stack rattles, the cannon swings up out of stowed
        ('dock', [T(1, can=(40, 0, 0), cl=0.6, lift=-0.2), T(6, cab=(-4, 0, 0), cs=1.12, lift=-0.4, hull=(3, 0, 0)), T(12, cab=(3, 0, 0), stack=(0, 3, 0), can=(20, 0, 30), lift=0.1),
                  T(18, stack=(0, -3, 0), can=(-6, 0, -20), hull=(-2, 0, 0)), T(26, can=(0, 0, 0), prop=360), T(36, prop=720)], None),
        # idle: riding the river's chop, the cannon slowly scanning, the screw ticking over
        ('idle', [T(1, hull=(1.5, 2, 0)), T(13, hull=(-1, -2, 0), lift=0.15, can=(0, 0, 18), prop=360), T(25, hull=(1.5, 2, 0), can=(0, 0, 0), prop=720),
                  T(37, hull=(-1, -2, 0), lift=0.15, can=(0, 0, -18), prop=1080), T(49, hull=(1.5, 2, 0), prop=1440)], None),
        # move: under way, bow up, rolling into the turn, the screw churning
        ('move', [T(1, hull=(-4, 2, 0), lift=0.2, prop=0), T(7, hull=(-5, -2, 0), lift=0.3, prop=720), T(13, hull=(-4, 2, 0), lift=0.2, prop=1440),
                  T(19, hull=(-5, -2, 0), lift=0.3, prop=2160), T(25, hull=(-4, 2, 0), lift=0.2, prop=2880)], None),
        # windup: the cannon cranks right up and back, the hull squats at the stern (2.5 s with help on: hold the last pose)
        ('windup', [T(1), T(10, can=(-24, 0, 0), cl=0.4, hull=(-3, 0, 0), stack=(-2, 0, 0)), T(20, can=(-38, 0, 0), cl=0.6, hull=(-4, 0, 0), stack=(-3, 0, 0)),
                    T(24, can=(-40, 0, 2), cl=0.6, hull=(-4, 0, 0), stack=(-3, 0, 0))], None),
        # attack: the water arc: the cannon kicks back, the hull jolts, then settles
        ('attack', [T(1, can=(-40, 0, 0), cl=0.6, hull=(-4, 0, 0)), T(4, can=(-30, 0, 0), cl=1.4, hull=(3, 0, 0), stack=(3, 0, 0), lift=-0.2), T(12, can=(-34, 0, 0), cl=0.9, hull=(1, 0, 0)),
                    T(24)], None),
        # hurt: the hatch bangs open, the stack shudders, the hull rolls
        ('hurt', [T(1), T(3, hatch=(-70, 0, 0), stack=(4, 6, 0), hull=(0, 8, 0), cs=1.06), T(8, hatch=(-50, 0, 0), stack=(-3, -4, 0), hull=(0, -5, 0)),
                  T(14, hatch=(-20, 0, 0), stack=(1, 2, 0), hull=(0, 2, 0)), T(24)], None),
        # defeat: listing hard and settling low, the hatch hanging open, the cannon drooping, the stack slumped
        ('defeat', [T(1), T(10, hatch=(-90, 0, 0), stack=(6, 8, 0), hull=(4, 10, 0), can=(30, 0, 20), lift=-0.4),
                    T(30, hatch=(-110, 0, 0), stack=(8, 14, 4), hull=(6, 18, 0), can=(45, 0, 30), lift=-1.0, cab=(10, 0, 0)),
                    T(48, hatch=(-110, 0, 0), stack=(8, 14, 4), hull=(5, 20, 0), can=(50, 0, 30), lift=-1.1, cab=(12, 0, 0))], None),
    ], linear=('idle', 'move'))
    export(os.path.join(OUT, 'rig-tug.glb'), {'weak': 'hatch', 'anchors': ['dock', 'muzzle', 'tow'], 'tris': STATS['rig-tug']})

# ---- chapter 3: the Pinnacle locker. A giant parcel locker (16 m wide, 5 m deep, 12 m tall, Kaki's cab on top to 15 m)
# clamped onto the Pinnacle@Duxton's sky bridge at 50 m. Origin at the middle of its base. Four doors in a row (help on
# uses 1 to 3), each with a bolt cannon above it. Doors hinge at their left edge (seen from the front) and open
# outwards. Anchors: dock, muzzle.1 .. muzzle.4 (where each cannon's bolt leaves).
DOORS = [-5.4, -1.8, 1.8, 5.4]
def build_locker():
    fresh(); panel, haz, steel, dark, rubber, glow, weak = swarm_kit(); lock = tex('locker'); concrete = flat('pinnacle-grey', (0.7, 0.71, 0.72))
    bones = [('frame', (0, 0, 0), (0, 2, 0), None), ('cab', (0, 0, 12), (0, 1, 12), 'frame')]
    for i, x in enumerate(DOORS, 1): bones += [(f'door.{i}', (x - 1.5, -2.6, 2.5), (x - 1.5, -2, 2.5), 'frame'), (f'cannon.{i}', (x, -2.4, 8.4), (x, -1.4, 8.4), 'frame')]
    a = rig('locker-rig', bones)
    # the cabinet: locker-door tiles all round, orange frame, hazard plinth, and the clamps gripping the sky bridge
    box('cabinet', (0, 0, 6), (16, 5, 12), lock, 'frame', tile=4)
    box('top', (0, 0, 11.9), (16.4, 5.4, 0.4), panel, 'frame', tile=4)
    for x in (-8.1, 8.1): box(f'post.{x}', (x, 0, 6), (0.5, 5.4, 12), panel, 'frame', tile=3)
    box('plinth', (0, 0, 0.6), (16.6, 5.6, 1.2), haz, 'frame', tile=2)
    for x in (-6, 0, 6):
        box(f'clamp.{x}', (x, 0, -0.9), (1.2, 7.0, 1.0), panel, 'frame', tile=2)
        for s in (-1, 1): box(f'jaw.{x}.{s}', (x, s * 3.4, -1.9), (1.2, 0.5, 2.2), dark, 'frame')
    box('shelf', (0, -2.7, 7.6), (16, 0.6, 0.4), panel, 'frame', tile=3)
    # four big doors: a door slab with a glowing seam (lights when it's that door's turn) and a handle
    for i, x in enumerate(DOORS, 1):
        box(f'recess.{i}', (x, -2.48, 4.0), (3.2, 0.1, 3.2), dark, 'frame')
        box(f'door.{i}', (x, -2.65, 4.0), (3.0, 0.3, 3.0), panel, f'door.{i}', tile=3, bevel=0.08, seg=1)
        for z in (3.0, 5.0): cyl(f'door.{i}.hinge{z}', (x - 1.5, -2.7, z), 0.14, 0.6, steel, f'door.{i}', verts=8)
        for cx in (-1.2, 1.2):
            for cz in (2.8, 5.2): ball(f'door.{i}.rivet{cx}{cz}', (x + cx, -2.82, cz), (0.1, 0.06, 0.1), steel, f'door.{i}', seg=6, rings=4)
        box(f'door.{i}.seam', (x, -2.82, 4.0), (2.4, 0.06, 0.16), weak, f'door.{i}')
        box(f'door.{i}.handle', (x + 1.0, -2.9, 4.0), (0.2, 0.2, 1.0), dark, f'door.{i}')
        # the bolt cannon above it: a squat dome with a short barrel
        ball(f'cannon.{i}', (x, -2.6, 8.4), (0.9, 0.9, 0.7), panel, f'cannon.{i}', seg=14, rings=8); ring(f'cannon.{i}.ring', (x, -2.6, 8.0), 0.85, 0.1, haz, f'cannon.{i}', seg=14, tseg=4)
        cyl(f'cannon.{i}.barrel', (x, -3.6, 8.3), 0.28, 1.4, steel, f'cannon.{i}', rot=(r(90), 0, 0), verts=8)
        cyl(f'cannon.{i}.tip', (x, -4.3, 8.3), 0.34, 0.3, glow, f'cannon.{i}', rot=(r(90), 0, 0), verts=8)
    # a keypad beside each door, warning lamps on the top corners, cable runs up the sides, a dish on the cab
    for i, x in enumerate(DOORS, 1):
        box(f'keypad.{i}', (x - 1.0, -2.56, 6.0), (0.6, 0.12, 0.7), dark, 'frame'); box(f'keypad.{i}.lit', (x - 1.0, -2.63, 6.1), (0.4, 0.04, 0.3), flat('keypad-glow', (0.3, 1.0, 0.5), 2.5), 'frame')
    for x in (-7.6, 7.6):
        cyl(f'lamp.{x}', (x, -2.2, 12.5), 0.35, 0.7, glow, 'frame', verts=8)
        for yy in (-1.5, 1.5): cyl(f'conduit.{x}.{yy}', (x * 1.04, yy, 6), 0.14, 11.5, steel, 'frame', verts=6)
    cyl('dish.post', (1.6, 0.8, 15.5), 0.1, 1.2, steel, 'cab', verts=6); ball('dish', (1.6, 0.8, 16.2), (0.7, 0.7, 0.25), panel, 'cab', seg=10, rings=5)
    dock = cab('cab', (0, 0, 12), w=4.4, h=3.0, d=3.0)
    m = skin(a, 'rig-locker'); stat('rig-locker', m)
    anchor(a, 'dock', 'cab', dock)
    for i, x in enumerate(DOORS, 1): anchor(a, f'muzzle.{i}', f'cannon.{i}', (x, -4.5, 8.3))
    def L(f, frame=(0, 0, 0), lift=0.0, cab=(0, 0, 0), cs=1.0, doors=None, cans=None, sc=(1, 1, 1)):
        p = {'frame': (frame, (0, 0, lift), sc), 'cab': (cab, (0, 0, 0), (cs, cs, cs))}
        for i in range(1, 5):
            p[f'door.{i}'] = ((0, 0, -(doors or {}).get(i, 0)), (0, 0, 0), (1, 1, 1))
            c = (cans or {}).get(i, ((0, 0, 0), 0.0)); p[f'cannon.{i}'] = (c[0], (0, c[1], 0), (1, 1, 1))
        return (f, p)
    body = {'frame', 'cab'}
    table = [
        ('dock', [L(1, cs=0.9, lift=-0.3), L(5, cab=(-6, 0, 0), cs=1.15, sc=(1.02, 1.02, 0.97)), L(10, cab=(4, 0, 0), frame=(0, 1.5, 0)), L(16, frame=(0, -1, 0)), L(24)], body),
        ('idle', [L(1), L(25, cab=(0, 0, 6), sc=(1.0, 1.0, 1.01), frame=(0, 0.6, 0)), L(49)], body),
        ('hurt', [L(1), L(3, frame=(-3, 2, 0), cab=(-14, 0, 8), cs=1.08, sc=(1.03, 1.03, 0.97)), L(8, frame=(2, -1.5, 0), cab=(6, 0, -6)), L(16, frame=(-0.5, 0.5, 0)), L(24)], body),
        # defeat: every door flies open, the cannons droop, the cabinet sags on its clamps
        ('defeat', [L(1), L(8, doors={1: 95, 2: 110, 3: 100, 4: 120}, cans={i: ((30, 0, 10 * (i - 2.5)), 0.0) for i in range(1, 5)}, frame=(4, 3, 0), cab=(16, 0, 10)),
                    L(30, doors={1: 120, 2: 135, 3: 125, 4: 140}, cans={i: ((50, 0, 14 * (i - 2.5)), 0.0) for i in range(1, 5)}, frame=(6, 5, 0), cab=(28, 0, 14), lift=-0.4),
                    L(48, doors={1: 118, 2: 130, 3: 128, 4: 138}, cans={i: ((52, 0, 14 * (i - 2.5)), 0.0) for i in range(1, 5)}, frame=(6, 5, 0), cab=(30, 0, 14), lift=-0.45)], None),
    ]
    for i in range(1, 5):
        cb, db = {f'cannon.{i}'}, {f'door.{i}'}
        # windup-i: the cannon over door i draws back and swells (the drawer lights its tip red); hold the last pose
        table.append((f'windup-{i}', [L(1), L(10, cans={i: ((-12, 0, 0), 0.5)}), L(20, cans={i: ((-16, 0, 0), 0.7)}), L(24, cans={i: ((-16, 0, 4), 0.7)})], cb))
        # fire-i: the bolt leaves; the barrel kicks back and returns
        table.append((f'fire-{i}', [L(1, cans={i: ((-16, 0, 0), 0.7)}), L(3, cans={i: ((8, 0, 0), 1.2)}), L(10, cans={i: ((2, 0, 0), 0.3)}), L(18)], cb))
        # open-i: the door swings open (the bounced bolt sprang it) and stays open (clamp the last frame) (doors swing out about Z: negative, as +Z would swing the free edge into the locker)
        table.append((f'open-{i}', [L(1), L(5, doors={i: 125}), L(9, doors={i: 100}), L(14, doors={i: 112}), L(20, doors={i: 110})], db))
    clips(a, table, linear=())
    export(os.path.join(OUT, 'rig-locker.glb'), {'weak': ['door.1', 'door.2', 'door.3', 'door.4'], 'anchors': ['dock', 'muzzle.1', 'muzzle.2', 'muzzle.3', 'muzzle.4'], 'tris': STATS['rig-locker']})

# ---- chapter 4: the Cloud Forest kite-rig. A huge SwarmCo kite-drone (24 m across, 29 m tall) over the Cloud Forest
# dome (rx 24, ry 30), held by six cables (help on uses 1 to 4) running down to anchor pins on the dome. Origin at the
# kite's centre, where the core sits; Kaki's screen is the core's face (the core is the cab: blast it once it sags).
# Each cable bone points from its socket on the kite's rim to its pin, 26 m away; to reach a real pin spot, a drawer
# turns the cable bone and scales it along its length (and gives pin.N the inverse scale). Anchors: dock.
CABLES = [(-9, -1, -6, -0.55), (9, -1, -6, 0.55), (-4.5, -1, -12, -0.25), (4.5, -1, -12, 0.25), (-11, -1, 2, -0.85), (11, -1, 2, 0.85)]  # socket x, y, z and splay
CABLE_L = 26
def build_kite():
    fresh(); panel, haz, steel, dark, rubber, glow, weak = swarm_kit(); sail = tex('kite-sail'); gold = flat('pin-glow', (1.0, 0.8, 0.2), 3.0)
    bones = [('kite', (0, 0, 0), (0, 2, 0), None), ('core', (0, -0.6, 0), (0, 0.6, 0), 'kite'), ('tail.1', (0, 0.5, -14.5), (0, 1.5, -14.5), 'kite'), ('tail.2', (0, 0.5, -21), (0, 1.5, -21), 'tail.1')]
    ends = []
    for i, (x, y, z, sp) in enumerate(CABLES, 1):
        d = Vector((sp, -0.35, -1)).normalized(); e = Vector((x, y, z)) + d * CABLE_L; ends.append((Vector((x, y, z)), d, e))
        bones += [(f'cable.{i}', (x, y, z), (x, y + 1, z), 'kite'), (f'pin.{i}', tuple(e), (e.x, e.y + 1, e.z), f'cable.{i}')]
    a = rig('kite-rig', bones)
    # the sail: a diamond of orange-and-cream ripstop on a dark cross of spars, with a hazard-taped rim
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.name = 'sail'; o.scale = (17, 0.25, 17); o.rotation_euler = (0, r(45), 0); _apply(o)
    o.scale = (1.0, 1.0, 1.2); _apply(o); done(o, sail, 'kite', tile=6)
    cyl('spar.v', (0, 0.3, 0), 0.32, 28.6, dark, 'kite', verts=10); cyl('spar.h', (0, 0.3, 0.8), 0.28, 23.6, dark, 'kite', rot=(0, r(90), 0), verts=10)
    for k, (p, q) in enumerate((((0, 14.4), (12, 0)), ((12, 0), (0, -14.4)), ((0, -14.4), (-12, 0)), ((-12, 0), (0, 14.4)))):
        mx, mz = (p[0] + q[0]) / 2, (p[1] + q[1]) / 2; ln = math.hypot(q[0] - p[0], q[1] - p[1]); ang = math.atan2(q[1] - p[1], q[0] - p[0])
        box(f'rim.{k}', (mx, -0.05, mz), (ln, 0.4, 0.45), haz, 'kite', rot=(0, -ang, 0), tile=2)
    # two rotor pods at the side tips keep it up (SwarmCo would not trust the wind)
    for s in (-1, 1):
        cyl(f'pod.{s}', (s * 12.6, 0, 0), 1.2, 1.6, panel, 'kite', verts=12, tile=2); ring(f'podring.{s}', (s * 12.6, 0, 0.8), 1.9, 0.18, dark, 'kite', seg=14, tseg=4)
    # the core: an orange orb at the crossing with Kaki's screen on its front and a glowing ring (the weak spot)
    ball('core', (0, -1.2, 0), (2.6, 2.0, 2.6), panel, 'core', tile=2.5, seg=14, rings=8)
    ring('core.ring', (0, -1.6, 0), 2.7, 0.28, weak, 'core', rot=(r(90), 0, 0), seg=18, tseg=5)
    box('core.bezel', (0, -3.05, 0.2), (2.9, 0.2, 2.5), dark, 'core', bevel=0.2, seg=1)
    decal('core.screen', (0, -3.18, 0.2), 2.3, 2.3, faces_mat(), 'core', uv=FACE_UV)
    for k, (x, z) in enumerate(((0, 14.4), (12, 0), (0, -14.4), (-12, 0))):
        p0 = Vector((0, -1.5, 0)); p1 = Vector((x * 0.8, -0.3, z * 0.8)); d = p1 - p0
        cyl(f'bridle.{k}', tuple((p0 + p1) / 2), 0.07, d.length, dark, 'kite', rot=d.to_track_quat('Z', 'Y').to_euler(), verts=4)
        ball(f'tip.{k}', (x, -0.2, z), (0.7, 0.5, 0.7), glow, 'kite', seg=8, rings=5)
    for s in (-1, 1): cyl(f'pod.{s}.fan', (s * 12.6, 0, 0.85), 1.6, 0.1, steel, 'kite', verts=14)
    # the tail: bows of orange and white on two swinging lengths
    cyl('tail.line1', (0, 0.5, -17.7), 0.08, 6.4, dark, 'tail.1', verts=5); cyl('tail.line2', (0, 0.5, -24.2), 0.08, 6.4, dark, 'tail.2', verts=5)
    for k, z in enumerate((-16, -19, -22.5, -25.5)):
        box(f'bow.{k}', (0, 0.5, z), (2.2, 0.15, 0.9), sail if k % 2 else panel, 'tail.1' if z > -20 else 'tail.2', tile=2)
    # the cables (thin dark lines) and, at the bottom of each, a gold anchor pin clamped into the dome
    for i, (s, d, e) in enumerate(ends, 1):
        mid = s + d * CABLE_L / 2; q = d.to_track_quat('Z', 'Y').to_euler()
        cyl(f'cable.{i}', tuple(mid), 0.12, CABLE_L, dark, f'cable.{i}', rot=q, verts=6)
        for t in (0.25, 0.5, 0.75): ball(f'cable.{i}.bead{t}', tuple(s + d * CABLE_L * t), (0.4, 0.4, 0.4), haz, f'cable.{i}', seg=8, rings=5)
        cyl(f'pin.{i}', tuple(e), 0.35, 2.6, gold, f'pin.{i}', rot=q, verts=10); ring(f'pin.{i}.band', tuple(e - d * 0.6), 0.42, 0.1, dark, f'pin.{i}', rot=q, seg=10, tseg=4)
        cyl(f'pin.{i}.head', tuple(e - d * 1.4), 0.75, 0.5, gold, f'pin.{i}', rot=q, verts=10)
        box(f'pin.{i}.clamp', tuple(e + d * 0.6), (1.6, 1.6, 0.3), panel, f'pin.{i}', rot=q, tile=1.5)
    m = skin(a, 'rig-kite'); stat('rig-kite', m)
    anchor(a, 'dock', 'core', (0, -3.4, 0.2))
    def KT(f, kite=(0, 0, 0), loc=(0, 0, 0), core=(0, 0, 0), cs=1.0, t1=(0, 0, 0), t2=(0, 0, 0), cables=None, pins=None):
        p = {'kite': (kite, loc, (1, 1, 1)), 'core': (core, (0, 0, 0), (cs, cs, cs)), 'tail.1': (t1, (0, 0, 0), (1, 1, 1)), 'tail.2': (t2, (0, 0, 0), (1, 1, 1))}
        for i in range(1, 7):
            p[f'cable.{i}'] = ((cables or {}).get(i, (0, 0, 0)), (0, 0, 0), (1, 1, 1))
            pr = (pins or {}).get(i, ((0, 0, 0), (0, 0, 0))); p[f'pin.{i}'] = (pr[0], pr[1], (1, 1, 1))
        return (f, p)
    body = {'kite', 'core', 'tail.1', 'tail.2'}
    table = [
        ('dock', [KT(1, cs=0.7, loc=(0, 0, -1.5)), KT(6, cs=1.2, core=(0, 0, 20), loc=(0, 0, 0.6), t1=(0, 15, 0)), KT(12, cs=0.95, core=(0, 0, -8), t1=(0, -12, 0), t2=(0, 20, 0)), KT(20, t1=(0, 6, 0), t2=(0, -10, 0)), KT(30)], body),
        # idle: riding the wind, swaying and lifting, the tail streaming
        ('idle', [KT(1, kite=(-14, 4, 0), t1=(10, 12, 0), t2=(6, -14, 0)), KT(25, kite=(-18, -4, 3), loc=(0, 0, 1.2), t1=(14, -12, 0), t2=(8, 16, 0)), KT(49, kite=(-14, 4, 0), t1=(10, 12, 0), t2=(6, -14, 0))], body),
        ('move', [KT(1, kite=(-8, 10, -8), t1=(20, 20, 0), t2=(10, -10, 0)), KT(13, kite=(-10, 14, -12), loc=(0, 0, 0.8), t1=(24, 26, 0), t2=(14, -18, 0)), KT(25, kite=(-8, 10, -8), t1=(20, 20, 0), t2=(10, -10, 0))], body),
        # windup: the sweep's warning: it heels right over to one side and hangs there
        ('windup', [KT(1, kite=(-14, 0, 0)), KT(12, kite=(-20, -32, -14), loc=(-3, 0, 1.5), t1=(0, 30, 0), t2=(0, 20, 0)), KT(24, kite=(-22, -36, -16), loc=(-3.5, 0, 1.8), t1=(0, 34, 0), t2=(0, 24, 0))], body),
        # attack: the sweep: it scythes across to the other side (the red band) and rights itself
        ('attack', [KT(1, kite=(-22, -36, -16), loc=(-3.5, 0, 1.8), t1=(0, 34, 0)), KT(8, kite=(-10, 0, 0), loc=(0, 0, -1.5), t1=(0, 0, 0), t2=(0, -20, 0)),
                    KT(16, kite=(-20, 36, 16), loc=(3.5, 0, 1.8), t1=(0, -34, 0), t2=(0, -24, 0)), KT(30, kite=(-14, 0, 0))], body),
        ('hurt', [KT(1, kite=(-14, 0, 0)), KT(3, kite=(-4, 8, 10), core=(-20, 0, 14), cs=1.12, t1=(-10, 0, 0)), KT(9, kite=(-20, -6, -6), core=(10, 0, -8), t1=(16, 10, 0)), KT(20, kite=(-14, 0, 0))], body),
        # sag: once the last pin is out, it slumps forward and sinks 6 m, the tail hanging limp (hold the last pose)
        ('sag', [KT(1, kite=(-14, 0, 0)), KT(12, kite=(18, 6, 6), loc=(0, 0, -3), t1=(-6, 0, 0), t2=(-4, 0, 0)), KT(24, kite=(34, 4, 10), loc=(0, 0, -6), core=(-14, 0, 0), t1=(-22, 0, 0), t2=(-10, 0, 0)),
                 KT(36, kite=(32, 4, 10), loc=(0, 0, -6), core=(-12, 0, 0), t1=(-20, 0, 0), t2=(-10, 0, 0))], body),
        # defeat: it crumples and spins down, cables and all
        ('defeat', [KT(1, kite=(32, 4, 10), loc=(0, 0, -6)), KT(20, kite=(70, 40, 120), loc=(2, 0, -16), core=(30, 0, 40), t1=(40, 30, 0), t2=(50, 30, 0), cables={i: (20, 0, 30) for i in range(1, 7)}),
                    KT(40, kite=(90, 60, 250), loc=(3, 0, -30), core=(40, 0, 60), t1=(60, 50, 0), t2=(70, 50, 0), cables={i: (40, 0, 60) for i in range(1, 7)})], None),
    ]
    for i, (s, d, e) in enumerate(ends, 1):
        # pull-i: the tractor yanks pin i out of the dome: it shakes, pops up 4 m spinning, and the cable whips slack outward
        # (about Y, so a hanging cable's free end swings out to its side: -Y swings it to +X)
        side = 1 if CABLES[i - 1][3] > 0 else -1
        table.append((f'pull-{i}', [KT(1), KT(8, pins={i: ((6, 0, 12), (0, 0, 0))}), KT(14, pins={i: ((-8, 0, -12), (0, 0, 0.3))}),
                                    KT(20, pins={i: ((60, 0, 180), tuple(-d * 4)), }, cables={i: (10, side * -30, 0)}),
                                    KT(30, pins={i: ((90, 0, 300), tuple(-d * 3)), }, cables={i: (22, side * -48, 0)}), KT(36, pins={i: ((90, 0, 320), tuple(-d * 3)), }, cables={i: (24, side * -46, 0)})],
                      {f'cable.{i}', f'pin.{i}'}))
    clips(a, table, linear=())
    export(os.path.join(OUT, 'rig-kite.glb'), {'weak': ['pin.1', 'pin.2', 'pin.3', 'pin.4', 'pin.5', 'pin.6', 'core'], 'anchors': ['dock'], 'cableLength': CABLE_L, 'tris': STATS['rig-kite']})

# ---- chapter 5: the roof-crawler. A six-legged SwarmCo crawler clinging under the National Stadium's roof (dome rx 40,
# ry 26), holding the match ball in a cage under its belly. Origin at the roof where its feet grip (z 0); it hangs
# below, to 5.5 m down, 13 m across the legs. Kaki's cab is its head, tipped down at the pitch. The nozzle under the
# head sprays the red column straight down. Anchors: dock, muzzle (the nozzle's mouth), ball (the cage's middle).
LEGS = [('L1', -1, -2.6), ('L2', -1, 0), ('L3', -1, 2.6), ('R1', 1, -2.6), ('R2', 1, 0), ('R3', 1, 2.6)]
def build_crawler():
    fresh(); panel, haz, steel, dark, rubber, glow, weak = swarm_kit(); white = flat('ball-white', (0.96, 0.96, 0.94)); black = flat('ball-black', (0.12, 0.12, 0.14))
    bones = [('body', (0, 0, -3.2), (0, 1, -3.2), None), ('cab', (0, -3.4, -3.4), (0, -2.4, -3.4), 'body'), ('nozzle', (0, -3.2, -4.8), (0, -2.2, -4.8), 'body'), ('cage', (0, 0.6, -4.4), (0, 1.6, -4.4), 'body')]
    for n, s, y in LEGS:
        bones += [(f'leg.{n}', (s * 2.4, y, -3.0), (s * 2.4, y + 1, -3.0), 'body'), (f'foot.{n}', (s * 5.2, y * 1.4, -1.0), (s * 5.2, y * 1.4 + 1, -1.0), f'leg.{n}')]
    a = rig('crawler-rig', bones)
    # the body: a flattened orange shell with a hazard skirt and a stubby rear thruster
    ball('shell', (0, 0.4, -3.0), (3.0, 3.8, 1.5), panel, 'body', tile=3, seg=14, rings=8)
    cyl('skirt', (0, 0.4, -3.3), 2.9, 0.5, haz, 'body', verts=14, tile=1.5)
    box('spine', (0, 0.6, -1.6), (1.2, 5.0, 0.4), dark, 'body')
    cyl('thruster', (0, 4.2, -3.0), 0.7, 1.0, steel, 'body', rot=(r(90), 0, 0), verts=10)
    # six legs: a thigh out and up from the shell to the knee, and a shin from the knee up to a gripping foot on the roof
    for n, s, y in LEGS:
        k = Vector((s * 5.2, y * 1.4, -1.0)); h = Vector((s * 2.4, y, -3.0)); f = Vector((s * 6.4, y * 1.6, 0.0))
        for part, p0, p1, bn, rad, mt in (('thigh', h, k, f'leg.{n}', 0.38, panel), ('shin', k, f, f'foot.{n}', 0.28, steel)):
            d = p1 - p0; cyl(f'{part}.{n}', tuple((p0 + p1) / 2), rad, d.length, mt, bn, rot=d.to_track_quat('Z', 'Y').to_euler(), verts=10, tile=1.5)
        ball(f'knee.{n}', tuple(k), (0.5, 0.5, 0.5), haz, f'leg.{n}', seg=8, rings=5, tile=0.8)
        cyl(f'pad.{n}', tuple(f + Vector((0, 0, -0.1))), 0.6, 0.2, rubber, f'foot.{n}', verts=10)
    for k in range(10):
        an = k * math.pi / 5; ball(f'rivet.{k}', (math.cos(an) * 2.7, 0.4 + math.sin(an) * 3.4, -2.7), (0.18, 0.18, 0.18), steel, 'body', seg=8, rings=5)
    for n, s, y in LEGS: cyl(f'kneelamp.{n}', (s * 5.2, y * 1.4, -0.45), 0.18, 0.2, glow, f'leg.{n}', verts=10)
    for s in (-1, 1): cyl(f'feeler.{s}', (s * 0.9, -3.6, -2.0), 0.05, 1.4, steel, 'cab', rot=(r(-20), r(s * 20), 0), verts=5); ball(f'feeler.{s}.tip', (s * 1.15, -3.85, -1.35), (0.14, 0.14, 0.14), glow, 'cab', seg=6, rings=4)
    # the head is Kaki's cab, tipped down so its screen looks at the pitch
    dock = cab('cab', (0, -3.4, -4.6), w=3.0, h=2.2, d=2.0)
    # the spray nozzle under the head
    cyl('nozzle', (0, -3.2, -5.2), 0.5, 1.0, steel, 'nozzle', verts=10); cyl('nozzle.tip', (0, -3.2, -5.8), 0.65, 0.3, haz, 'nozzle', verts=10, tile=1)
    # the cage under the belly with the match ball in it (the stolen thing)
    for k in range(6):
        an = k * math.pi / 3; cyl(f'bar.{k}', (math.cos(an) * 1.0, 0.6 + math.sin(an) * 1.0, -4.6), 0.07, 1.6, dark, 'cage', verts=4)
    ring('cage.ring', (0, 0.6, -5.4), 1.0, 0.1, weak, 'cage', seg=12, tseg=4)
    ball('ball', (0, 0.6, -4.6), (0.6, 0.6, 0.6), white, 'cage', seg=10, rings=6)
    for k, (x, y, z) in enumerate(((0.45, 0.2, 0.3), (-0.4, 0.1, -0.35), (0, -0.55, 0.1), (0.05, 0.4, -0.45))):
        ball(f'patch.{k}', (x, 0.6 + y, -4.6 + z), (0.2, 0.2, 0.2), black, 'cage', seg=6, rings=4)
    m = skin(a, 'rig-crawler'); stat('rig-crawler', m)
    a_rot = (r(-35), 0, 0)
    anchor(a, 'dock', 'cab', dock); anchor(a, 'muzzle', 'nozzle', (0, -3.2, -6.0)); anchor(a, 'ball', 'cage', (0, 0.6, -4.6))
    def C(f, body=(0, 0, 0), loc=(0, 0, 0), cab=(-35, 0, 0), cs=1.0, noz=(0, 0, 0), ns=1.0, cage=(0, 0, 0), legs=None, feet=None):
        p = {'body': (body, loc, (1, 1, 1)), 'cab': (cab, (0, 0, 0), (cs, cs, cs)), 'nozzle': (noz, (0, 0, 0), (ns, ns, ns)), 'cage': (cage, (0, 0, 0), (1, 1, 1))}
        for n, s, y in LEGS:
            p[f'leg.{n}'] = ((legs or {}).get(n, (0, 0, 0)), (0, 0, 0), (1, 1, 1)); p[f'foot.{n}'] = ((feet or {}).get(n, (0, 0, 0)), (0, 0, 0), (1, 1, 1))
        return (f, p)
    A, B = ('L1', 'R2', 'L3'), ('R1', 'L2', 'R3')   # the two tripods of the crawl
    def lift(group, amt, swing): return {n: ((0, amt * (1 if n[0] == 'L' else -1), swing * (1 if n[0] == 'L' else -1))) for n in group}
    clips(a, [
        # dock: Kaki drops into the head; the cab nods and lights, the legs flex their grip
        ('dock', [C(1, cs=0.85, cab=(-10, 0, 0), loc=(0, 0, -0.4)), C(6, cs=1.15, cab=(-50, 0, 0), legs={n: (0, 6 if n[0] == 'L' else -6, 0) for n, _, _ in LEGS}), C(12, cab=(-28, 0, 0), loc=(0, 0, 0.3)), C(20, cab=(-38, 0, 0)), C(28)], None),
        # idle: hanging and swaying a little, the head looking about, the ball rocking in its cage
        ('idle', [C(1, body=(0, 3, 0), cab=(-35, 0, 10), cage=(6, 0, 0)), C(25, body=(0, -3, 0), loc=(0, 0, -0.2), cab=(-30, 0, -10), cage=(-6, 0, 0)), C(49, body=(0, 3, 0), cab=(-35, 0, 10), cage=(6, 0, 0))], None),
        # move: the crawl, a tripod gait: three feet let go and swing while the other three pull
        ('move', [C(1, legs=lift(A, -14, -14), loc=(0, 0, -0.15)), C(7, legs={**lift(A, -4, 14), **lift(B, 0, -10)}), C(13, legs=lift(B, -14, -14), loc=(0, 0, -0.15)),
                  C(19, legs={**lift(B, -4, 14), **lift(A, 0, -10)}), C(25, legs=lift(A, -14, -14), loc=(0, 0, -0.15))], None),
        # windup: it hugs the roof, the nozzle swelling and swivelling down to aim (hold the last pose)
        ('windup', [C(1), C(10, loc=(0, 0, 0.8), noz=(10, 0, 0), ns=1.25, cab=(-45, 0, 0), legs={n: (0, 10 if n[0] == 'L' else -10, 0) for n, _, _ in LEGS}),
                    C(20, loc=(0, 0, 1.0), noz=(14, 0, 0), ns=1.4, cab=(-50, 0, 0), legs={n: (0, 14 if n[0] == 'L' else -14, 0) for n, _, _ in LEGS}),
                    C(24, loc=(0, 0, 1.0), noz=(14, 0, 4), ns=1.4, cab=(-50, 0, 0), legs={n: (0, 14 if n[0] == 'L' else -14, 0) for n, _, _ in LEGS})], None),
        # attack: the spray: it shoves down off the roof, the nozzle juddering
        ('attack', [C(1, loc=(0, 0, 1.0), ns=1.4, noz=(14, 0, 0)), C(4, loc=(0, 0, -0.8), ns=1.0, noz=(-6, 0, 4), cab=(-30, 0, 0), legs={n: (0, -10 if n[0] == 'L' else 10, 0) for n, _, _ in LEGS}),
                    C(8, loc=(0, 0, -0.6), noz=(6, 0, -4)), C(12, loc=(0, 0, -0.7), noz=(-6, 0, 4)), C(16, loc=(0, 0, -0.6), noz=(6, 0, -4)), C(28)], None),
        ('hurt', [C(1), C(3, body=(10, 12, 0), cab=(-10, 0, 20), cs=1.1, legs={n: (0, -18 if n[0] == 'L' else 18, 0) for n, _, _ in LEGS}, cage=(20, 0, 0)),
                  C(9, body=(-6, -8, 0), cab=(-45, 0, -10), cage=(-14, 0, 0)), C(16, body=(2, 3, 0)), C(24)], None),
        # defeat: it lets go: the legs curl in and it drops 8 m, turning over
        ('defeat', [C(1), C(8, legs={n: (0, -50 if n[0] == 'L' else 50, 0) for n, _, _ in LEGS}, feet={n: (0, -50 if n[0] == 'L' else 50, 0) for n, _, _ in LEGS}, loc=(0, 0, -1.5), cab=(-10, 0, 0)),
                    C(24, legs={n: (0, -80 if n[0] == 'L' else 80, 0) for n, _, _ in LEGS}, feet={n: (0, -70 if n[0] == 'L' else 70, 0) for n, _, _ in LEGS}, loc=(0, 0, -8), body=(40, 30, 20), cab=(20, 0, 0)),
                    C(36, legs={n: (0, -80 if n[0] == 'L' else 80, 0) for n, _, _ in LEGS}, feet={n: (0, -70 if n[0] == 'L' else 70, 0) for n, _, _ in LEGS}, loc=(0, 0, -9), body=(50, 40, 30), cab=(20, 0, 0))], None),
    ], linear=('move',))
    export(os.path.join(OUT, 'rig-crawler.glb'), {'weak': 'cab', 'anchors': ['dock', 'muzzle', 'ball'], 'tris': STATS['rig-crawler']})

# ======================= the story props =======================
# props-story.glb (meshopt, like props.glb): one node per prop, at the origin and unturned (the drawer places it).
# Things that hang hang from their origin; things that fall, are carried or towed sit centred on it; things that stand
# stand on it. Fronts face -Y (+Z in three.js). Child nodes (the switch's lever, the delivery drone's rotors) move.
PROPS = {}
def node(name, children=()):
    """join the parts built since the last node into one object called name, at the origin"""
    objs = [o for o, _ in PARTS]; PARTS.clear()
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); o = bpy.context.object; o.name = name; o.data.name = name
    o.data.transform(o.matrix_basis); o.matrix_basis = Matrix.Identity(4)
    for c in children: c.parent = o
    PROPS[name] = o; STATS[name] = tris_of(o) + sum(tris_of(c) for c in children); print('TRIS', name, STATS[name]); return o
def child(name, at):
    objs = [o for o, _ in PARTS]; PARTS.clear(); bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); o = bpy.context.object; o.name = name; o.data.name = name
    o.data.transform(o.matrix_basis); o.matrix_basis = Matrix.Identity(4)
    # the child's own origin at its pivot
    o.data.transform(Matrix.Translation(-Vector(at))); o.location = at; return o
def build_props():
    fresh()
    lan, wood, gift, panel, bag, haz = tex('lantern', emit=0.6), tex('crate-wood'), tex('gift-wrap'), tex('swarm-panel'), tex('kaki-bag'), tex('hazard')
    gold, iron, white = flat('c-gold', (0.95, 0.74, 0.2)), flat('c-iron', (0.16, 0.16, 0.18)), flat('c-white', (0.95, 0.95, 0.93))
    # lantern: a red paper lantern 0.85 m tall hanging from its loop (the origin), gold caps and a tassel
    ring('l.loop', (0, 0, -0.06), 0.06, 0.015, gold, 'x', rot=(r(90), 0, 0), seg=8, tseg=3)
    cyl('l.cap', (0, 0, -0.16), 0.2, 0.1, gold, 'x', verts=10); ball('l.paper', (0, 0, -0.5), (0.4, 0.4, 0.34), lan, 'x', seg=12, rings=8)
    cyl('l.base', (0, 0, -0.84), 0.2, 0.1, gold, 'x', verts=10); cyl('l.tassel', (0, 0, -1.02), 0.08, 0.28, flat('c-tassel', (0.85, 0.12, 0.1)), 'x', r2=0.02, verts=6)
    node('lantern')
    # lantern-hook: an iron wall bracket reaching 1 m out from the wall (the origin) with a curled hook; the lantern hangs at (0, 1.0, -0.15) in three.js terms
    box('h.plate', (0, 0.03, 0), (0.24, 0.06, 0.4), iron, 'x', bevel=0.02); ball('h.knob', (0, -1.0, 0.09), (0.04, 0.04, 0.04), gold, 'x', seg=6, rings=4); box('h.arm', (0, -0.5, 0.05), (0.06, 1.0, 0.06), iron, 'x')
    box('h.brace', (0, -0.25, -0.12), (0.05, 0.6, 0.05), iron, 'x', rot=(r(-35), 0, 0)); ring('h.curl', (0, -1.0, -0.06), 0.09, 0.02, gold, 'x', rot=(0, r(90), 0), seg=10, tseg=3)
    node('lantern-hook')
    # cooler: a stolen satay cooler box (0.8 x 0.5 x 0.5), blue with a white lid, SwarmCo tape round it; centred
    box('c.box', (0, 0, -0.04), (0.8, 0.5, 0.42), flat('c-cooler', (0.15, 0.45, 0.85)), 'x', bevel=0.04)
    box('c.lid', (0, 0, 0.2), (0.84, 0.54, 0.1), white, 'x', bevel=0.03); box('c.handle', (0, 0, 0.29), (0.36, 0.06, 0.06), iron, 'x')
    box('c.tape', (0, 0, 0), (0.12, 0.52, 0.52), haz, 'x', tile=0.3)
    node('cooler')
    # orchid-crate: a heavy wooden crate (1.6 x 1.2 x 1.0) of potted orchids; centred
    box('o.crate', (0, 0, 0), (1.6, 1.2, 1.0), wood, 'x', tile=1.0)
    pink, purple, leaf = flat('c-orchid', (0.93, 0.45, 0.75)), flat('c-orchid-2', (0.66, 0.35, 0.82)), flat('c-leaf', (0.25, 0.6, 0.25))
    for k, (x, y) in enumerate(((-0.45, -0.25), (0.05, -0.3), (0.5, -0.2), (-0.35, 0.28), (0.3, 0.25))):
        cyl(f'o.stem{k}', (x, y, 0.75), 0.03, 0.5, leaf, 'x', verts=4); ball(f'o.bloom{k}', (x, y, 1.02), (0.16, 0.16, 0.12), pink if k % 2 else purple, 'x', seg=6, rings=4)
        box(f'o.leaf{k}', (x, y, 0.56), (0.36, 0.08, 0.04), leaf, 'x', rot=(0, 0, r(k * 50)))
    node('orchid-crate')
    # gift-box: a wrapped present (0.7 m cube) with a gold ribbon and bow; centred
    box('g.box', (0, 0, 0), (0.7, 0.7, 0.7), gift, 'x', tile=0.7)
    box('g.rib1', (0, 0, 0), (0.12, 0.72, 0.72), gold, 'x'); box('g.rib2', (0, 0, 0), (0.72, 0.12, 0.72), gold, 'x')
    for s in (-1, 1): ball(f'g.bow{s}', (s * 0.13, 0, 0.42), (0.14, 0.06, 0.09), gold, 'x', seg=8, rings=4)
    node('gift-box')
    # basket-ring: the big rattan basket at the Christmas tree's foot (r 2.2, 0.8 tall) that the gifts drop into; on the ground
    # open at the top: the wall is three woven rattan bands, so a gift dropped in reads as going inside
    rattan = flat('c-rattan', (0.78, 0.58, 0.32))
    for k, z in enumerate((0.16, 0.4, 0.64)): ring(f'b.band{k}', (0, 0, z), 2.2, 0.13, rattan, 'x', seg=16, tseg=4)
    cyl('b.floor', (0, 0, 0.05), 2.1, 0.1, flat('c-rattan-dark', (0.55, 0.38, 0.2)), 'x', verts=16)
    ring('b.rim', (0, 0, 0.84), 2.2, 0.1, gold, 'x', seg=16, tseg=4)
    node('basket-ring')
    # grove-switch: the switch box SwarmCo unplugged on a Supertree crown: stands on its origin; its lamp (switch-glow) is
    # teal while off (the drawer turns it warm white when on). The lever (a child, its origin at its pivot on the plate)
    # sticks straight out of the plate's front; it rests tipped 40 degrees down (off) and the drawer turns it to 40 up (on)
    box('s.lever', (0, -0.6, 0.55), (0.12, 0.5, 0.12), haz, 'x', tile=0.3); ball('s.knob', (0, -0.88, 0.55), (0.13, 0.13, 0.13), flat('c-red', (0.9, 0.15, 0.12)), 'x', seg=8, rings=4)
    cyl('s.pivot', (0, -0.33, 0.55), 0.1, 0.24, iron, 'x', rot=(0, r(90), 0), verts=8)
    lever = child('grove-switch-lever', (0, -0.33, 0.55)); lever.rotation_euler = (r(40), 0, 0)
    box('s.box', (0, 0, 0.5), (0.8, 0.5, 1.0), panel, 'x', tile=1.0, bevel=0.04); box('s.plate', (0, -0.26, 0.55), (0.6, 0.04, 0.6), iron, 'x')
    ball('s.lamp', (0, -0.1, 1.08), (0.18, 0.18, 0.14), flat('switch-glow', (0.15, 0.95, 0.85), 3.0), 'x', seg=8, rings=5)
    node('grove-switch', [lever])
    # anchor-pin: a gold anchor pin clamped into a dome (stands on its origin, the pin 1.6 m tall)
    box('p.clamp', (0, 0, 0.1), (1.2, 1.2, 0.2), panel, 'x', tile=1.0); cyl('p.pin', (0, 0, 0.9), 0.22, 1.6, gold, 'x', verts=8)
    cyl('p.head', (0, 0, 1.75), 0.5, 0.3, gold, 'x', verts=10); ring('p.eye', (0, 0, 2.05), 0.25, 0.06, iron, 'x', rot=(r(90), 0, 0), seg=10, tseg=4)
    node('anchor-pin')
    # ball-crate: the match ball's armoured crate (1.4 m cube, riveted SwarmCo bands) that the haulers carry; centred
    box('k.crate', (0, 0, 0), (1.4, 1.4, 1.4), wood, 'x', tile=1.4, bevel=0.05, seg=1)
    for sx in (-1, 1):
        for sy in (-1, 1): ball(f'k.rivet{sx}{sy}', (sx * 0.73, sy * 0.73, 0), (0.07, 0.07, 0.07), flat('c-iron', (0.16, 0.16, 0.18)), 'x', seg=6, rings=4)
    for z in (-0.5, 0.5): box(f'k.band{z}', (0, 0, z), (1.46, 1.46, 0.22), panel, 'x', tile=1.5)
    box('k.tape', (0, 0, 0), (0.25, 1.44, 1.44), haz, 'x', tile=0.5)
    node('ball-crate')
    # match-ball: the National Stadium's match ball (r 0.35); centred
    ball('m.ball', (0, 0, 0), (0.35, 0.35, 0.35), white, 'x', seg=12, rings=8)
    # small black patches at eight of an icosahedron's corners, sitting into the surface (a football, not a panda)
    g = (1 + 5 ** 0.5) / 2
    for k, v in enumerate(((0, 1, g), (0, -1, g), (g, 0, 1), (-g, 0, -1), (1, g, 0), (-1, -g, 0), (0, 1, -g), (1, -g, 0))):
        n = Vector(v).normalized() * 0.33; ball(f'm.patch{k}', tuple(n), (0.075, 0.075, 0.075), flat('c-ball-black', (0.12, 0.12, 0.14)), 'x', seg=6, rings=4)
    node('match-ball')
    # foam-pellet: a foam "firecracker" a rider lobs: a red cartridge with yellow foam puffs at both ends (0.55 m); centred
    cyl('f.body', (0, 0, 0), 0.12, 0.4, flat('c-pellet', (0.92, 0.18, 0.15)), 'x', rot=(0, r(90), 0), verts=8)
    for s in (-1, 1): ball(f'f.puff{s}', (s * 0.24, 0, 0), (0.1, 0.14, 0.14), flat('c-foam', (1.0, 0.88, 0.3)), 'x', seg=6, rings=4)
    cyl('f.band', (0, 0, 0), 0.125, 0.08, gold, 'x', rot=(0, r(90), 0), verts=8)
    node('foam-pellet')
    # bumboat-tag: Kaki's "pickup" tag, a sign on a pole for the tagged bumboat's canopy roof (stands on its origin, 2 m)
    cyl('t.pole', (0, 0, 0.9), 0.04, 1.8, iron, 'x', verts=8); cyl('t.foot', (0, 0, 0.05), 0.2, 0.1, iron, 'x', verts=10); ball('t.knob', (0, 0, 1.95), (0.07, 0.07, 0.07), flat('c-gold', (0.95, 0.74, 0.2)), 'x', seg=8, rings=5); box('t.board', (0, -0.02, 1.6), (0.9, 0.06, 0.6), panel, 'x', tile=0.9)
    box('t.trim', (0, -0.06, 1.6), (0.96, 0.03, 0.66), flat('tag-glow', (1.0, 0.8, 0.2), 3.0), 'x')
    decal('t.face', (0, -0.09, 1.6), 0.42, 0.42, faces_mat(), 'x', uv=(0.25 * 3, 0.0, 0.25 * 4, 0.5))   # Kaki's heart eyes (the love cell)
    node('bumboat-tag')
    # delivery-drone: a real (friendly) food-delivery drone with a green bag, for 9.1; centred, 1.4 m across; its four
    # rotors are child nodes (delivery-drone-rotor-fl/fr/bl/br) for the drawer to spin about their own Z (Y in three.js)
    green, grey = flat('c-bag-green', (0.2, 0.68, 0.32)), flat('c-drone-grey', (0.86, 0.87, 0.9))
    R = [('fl', -0.55, -0.55), ('fr', 0.55, -0.55), ('bl', -0.55, 0.55), ('br', 0.55, 0.55)]
    rotors = []
    for n, x, y in R:
        box(f'd.blade{n}', (x, y, 0.32), (0.56, 0.06, 0.02), iron, 'x'); rotors.append(child(f'delivery-drone-rotor-{n}', (x, y, 0.32)))
    box('d.body', (0, 0, 0.18), (0.5, 0.5, 0.16), grey, 'x', bevel=0.05)
    for n, x, y in R:
        box(f'd.arm{n}', (x / 2, y / 2, 0.2), (0.05, math.hypot(x, y), 0.04), grey, 'x', rot=(0, 0, math.atan2(-x, y))); cyl(f'd.mot{n}', (x, y, 0.26), 0.05, 0.1, iron, 'x', verts=6)
    box('d.bag', (0, 0, -0.12), (0.46, 0.42, 0.42), green, 'x', bevel=0.04); box('d.stripe', (0, 0, -0.08), (0.47, 0.43, 0.06), white, 'x')
    node('delivery-drone', rotors)
    bpy.ops.object.select_all(action='DESELECT')
    for o in PROPS.values():
        o.select_set(True)
        for c in o.children: c.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'props-story.glb'), export_format='GLB', use_selection=True, export_apply=False, export_animations=False,
                              export_image_format='WEBP', export_meshopt_compression_enable=True, export_yup=True, export_extras=True)
    print('WROTE props-story.glb')

# ======================= review sheets =======================
# Every glb is imported back from public/art/skyline/kaki/, toon-shaded (a three-step ramp and an outline, close to the
# game's MeshToonNodeMaterial and toonOutlinePass), and rendered: the rest pose from the front, the quarter and the side,
# then every clip at eight frames from the quarter. mech.glb joins the first sheet, for the family look.
def toonify():
    for m in bpy.data.materials:
        if not m.use_nodes: continue
        nt = m.node_tree; b = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None); out = next((n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'), None)
        if not b or not out: continue
        src = b.inputs['Base Color'].links[0].from_socket if b.inputs['Base Color'].links else None; col = tuple(b.inputs['Base Color'].default_value)
        glow = 'glow' in m.name or 'faces' in m.name
        mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'; mix.inputs['Factor'].default_value = 1
        if src: nt.links.new(src, mix.inputs['A'])
        else: mix.inputs['A'].default_value = col
        if glow: mix.inputs['B'].default_value = (1, 1, 1, 1)
        else:
            d = nt.nodes.new('ShaderNodeBsdfDiffuse'); s2r = nt.nodes.new('ShaderNodeShaderToRGB'); ramp = nt.nodes.new('ShaderNodeValToRGB')
            nt.links.new(d.outputs[0], s2r.inputs[0]); nt.links.new(s2r.outputs['Color'], ramp.inputs['Fac'])
            ramp.color_ramp.interpolation = 'CONSTANT'; e = ramp.color_ramp.elements; e[0].position = 0; e[0].color = (0.42, 0.42, 0.48, 1); e[1].position = 0.12; e[1].color = (0.75, 0.75, 0.78, 1)
            e3 = e.new(0.4); e3.color = (1, 1, 1, 1)
            nt.links.new(ramp.outputs['Color'], mix.inputs['B'])
        em = nt.nodes.new('ShaderNodeEmission'); nt.links.new(mix.outputs['Result'], em.inputs['Color'])
        if b.inputs['Alpha'].links:
            tr = nt.nodes.new('ShaderNodeBsdfTransparent'); mx = nt.nodes.new('ShaderNodeMixShader')
            nt.links.new(b.inputs['Alpha'].links[0].from_socket, mx.inputs['Fac']); nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(em.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], out.inputs['Surface'])
        else: nt.links.new(em.outputs[0], out.inputs['Surface'])
def stage():
    sc = bpy.context.scene; sc.render.engine = 'BLENDER_EEVEE'; sc.view_settings.view_transform = 'Standard'; sc.render.resolution_x = 320; sc.render.resolution_y = 320; sc.eevee.taa_render_samples = 4
    sc.render.use_freestyle = True; sc.render.line_thickness_mode = 'ABSOLUTE'; sc.render.line_thickness = 1.2
    ls = sc.view_layers[0].freestyle_settings.linesets[0] if sc.view_layers[0].freestyle_settings.linesets else sc.view_layers[0].freestyle_settings.linesets.new('l')
    if ls.linestyle is None: ls.linestyle = bpy.data.linestyles.new('ink')
    ls.linestyle.color = (0.1, 0.14, 0.19); ls.select_by_visibility = True; ls.select_silhouette = True; ls.select_border = True; ls.select_crease = False
    w = bpy.data.worlds.new('w'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.62, .72, .82, 1); sc.world = w
    L = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); L.data.energy = 3; L.rotation_euler = (r(50), r(10), r(-35)); sc.collection.objects.link(L)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'; cam.data.clip_end = 2000
    return sc, cam
def aim(cam, view, size, mid):
    an = {'front': 0, 'quarter': 35, 'side': 90, 'back': 180, 'backq': 145, 'below': 20}[view]; up = {'below': -0.9}.get(view, 0.35)
    c = Vector(mid); d = Vector((math.sin(r(an)), -math.cos(r(an)), up)).normalized() * size * 4
    cam.location = c + d; cam.data.ortho_scale = size; cam.rotation_euler = (c - cam.location).to_track_quat('-Z', 'Y').to_euler()
def sheet(file, outdir, size, mid, clipview='quarter', views=('front', 'quarter', 'side', 'back'), frames=8):
    """renders <outdir>/<name>-rest-<view>.png and <name>-<clip>-<k>.png"""
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=file); toonify(); sc, cam = stage()
    name = os.path.basename(file)[:-4]; arms = [o for o in sc.objects if o.type == 'ARMATURE']
    for a in arms:
        if not a.animation_data: a.animation_data_create()
        for t in list(a.animation_data.nla_tracks): a.animation_data.nla_tracks.remove(t)
        a.animation_data.action = None
    if name.startswith('props'):   # the props all sit at the origin: lay them out in a row of grids for the sheet, one sheet per prop too
        tops = sorted([o for o in sc.objects if o.parent is None and o.type in ('MESH', 'EMPTY')], key=lambda o: o.name)
        for o in sc.objects: o.hide_render = o.type in ('MESH', 'EMPTY')
        sc.frame_set(1)
        for o in tops:
            o.hide_render = False
            for c in o.children_recursive: c.hide_render = False
            from mathutils import Vector as V
            pts = [w.matrix_world @ V(b) for w in [o] + list(o.children_recursive) if w.type == 'MESH' for b in w.bound_box]
            lo = V((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts))); hi = V((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
            sz = max((hi - lo).length * 1.1, 0.6)
            for v in ('front', 'quarter'):
                aim(cam, v, sz, tuple((lo + hi) / 2)); sc.render.filepath = f'{outdir}/{name}-{o.name}-{v}.png'; bpy.ops.render.render(write_still=True)
            o.hide_render = True
            for c in o.children_recursive: c.hide_render = True
        return
    sc.frame_set(1)
    for v in views:
        aim(cam, v, size, mid); sc.render.filepath = f'{outdir}/{name}-rest-{v}.png'; bpy.ops.render.render(write_still=True)
    if not arms: return
    a = arms[0]; aim(cam, clipview, size, mid)
    for act in sorted(bpy.data.actions, key=lambda x: x.name):
        for b in a.pose.bones: b.location = (0, 0, 0); b.rotation_quaternion = (1, 0, 0, 0); b.scale = (1, 1, 1)
        a.animation_data.action = act
        if hasattr(a.animation_data, 'action_slot') and act.slots: a.animation_data.action_slot = act.slots[0]
        s, e = act.frame_range
        for k in range(frames):
            f = s + (e - s) * k / (frames - 1)
            sc.frame_set(int(f), subframe=f - int(f)); sc.render.filepath = f'{outdir}/{name}-{act.name}-{k}.png'; bpy.ops.render.render(write_still=True)
SHEETS = {'kaki': (2.6, (0, 0, 0.1)), 'rig-tug': (19, (0, 0, 3), 'backq'), 'rig-locker': (20, (0, 0, 8)), 'rig-kite': (62, (0, 0, -8)), 'rig-crawler': (16, (0, 0, -3), 'below'), 'props-story': (6, (0, 0, 1))}

# ======================= main =======================
BUILDS = {'kaki': lambda: build_kaki(), 'tug': lambda: build_tug(), 'locker': lambda: build_locker(), 'kite': lambda: build_kite(), 'crawler': lambda: build_crawler(), 'props': lambda: build_props()}
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    if not SHEET:
        for k in BUILDS:
            if k in ONLY: BUILDS[k]()
        print('STATS', json.dumps(STATS))
    else:
        os.makedirs(SHEET, exist_ok=True)
        files = {'kaki': 'kaki', 'tug': 'rig-tug', 'locker': 'rig-locker', 'kite': 'rig-kite', 'crawler': 'rig-crawler', 'props': 'props-story'}
        for k, f in files.items():
            if k in ONLY and os.path.exists(os.path.join(OUT, f + '.glb')): sheet(os.path.join(OUT, f + '.glb'), SHEET, *SHEETS[f])
        if 'mech' in ONLY: sheet(os.path.join(GAME, 'mech.glb'), SHEET, 40, (0, 0, 17), frames=0)
