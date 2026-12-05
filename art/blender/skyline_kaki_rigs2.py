# Skyline Guardians, chapters round (packet K2): the boss rigs Kaki docks into for chapters 6 to 9. See
# docs/skyline-chapters.md (the boss stages 6.4, 7.4, 8.4 and 9.4, and the art list) and docs/skyline-chapters-notes/K2.md
# (the bones, clips and anchors, for the chapter drawers). Built on packet K1's helpers (art/blender/skyline_kaki.py).
#
#   python3 art/blender/skyline_kaki_rigs2.py --paint <src> [name ...]   Codex paints K2's tiles into <src>
#   python3 art/blender/skyline_kaki_rigs2.py --tex <src>                 <src>/*.png -> public/art/skyline/kaki/*.webp
#   blender -b -P art/blender/skyline_kaki_rigs2.py -- [--only lifter,ribbon,spray,bottler] [--sheet <dir>]
#   python3 art/blender/skyline_kaki.py --compose <dir>                    tiles a --sheet folder into sheet-<glb>.png
#
# Each rig is made from its own district, in the K1 family (orange `swarm-panel` plates, hazard trim, Kaki's screen in a
# SwarmCo cab): the globe-lifter from Sentosa (a cable-car cabin for a cab, beach-parasol rotor pods, the gift-wrapped
# Universal Studios globe slung under it), the ribbon-mech from Orchard (a ribbon spool and bauble antennas over a
# wrapped Christmas tree), the spray-mech from Haji Lane (mural panels, spray cans, bunting) and the vortex bottler from
# Jewel (a glass bottle under a funnel, valve wheels round its rim).
import sys, os, math, json, subprocess
HERE = os.path.dirname(os.path.abspath(__file__)); GAME = os.path.normpath(os.path.join(HERE, '..', '..', 'public', 'art', 'skyline')); KAKI = os.path.join(GAME, 'kaki')
try:
    import bpy
except ImportError:
    bpy = None
TILES = ['beach-stripe', 'ribbon-satin', 'mural', 'bottle-glass']

# ======================= painting (plain python, Codex), as K1 paints its tiles =======================
STYLE = (" Style: match the attached Skyline Guardians SwarmCo textures exactly: soft painted 3D-cartoon look, chunky readable shapes, "
         "warm Singapore daylight, clean rich colour, soft brushwork. No text, no letters, no numbers, no logos, no watermark.")
TILE = "Seamless tileable texture (the left edge continues into the right edge and the top into the bottom), flat front-on, evenly lit, no perspective, filling the whole square: "
PAINT = [
    ['beach-stripe', ['ref-swarm-panel', 'ref-palm'], TILE + "the canvas of a Siloso Beach (Sentosa) parasol and deckchair: broad vertical stripes of SwarmCo orange (#ff7a1a), cream-white and sea teal, "
     "a soft woven canvas weave, a stitched hem with a little scalloped fringe along the bottom, bleached a touch by the sun." + STYLE],
    ['ribbon-satin', ['ref-swarm-panel', 'ref-gift-wrap'], TILE + "a wide Christmas satin ribbon as wrapped round Orchard Road's giant Christmas tree: glossy deep red satin running horizontally with soft "
     "highlights, a gold woven edge stripe top and bottom, and a row of tiny warm fairy lights stitched along the middle. The SwarmCo orange (#ff7a1a) shows as a thin inner stripe." + STYLE],
    ['mural', ['ref-swarm-panel', 'ref-shophouse'], TILE + "a Haji Lane street-art mural on a painted metal panel in Kampong Glam: bold cheerful shapes in turquoise, magenta, sunny yellow and leaf green, "
     "big flowers, wavy stripes and dots, overpainted in places with fresh SwarmCo orange (#ff7a1a) spray-paint drips and splatters, rivets along the panel edges." + STYLE],
    ['bottle-glass', ['ref-swarm-panel', 'ref-dome-glass'], TILE + "the side of a giant clear plastic water bottle full of water, as if Jewel Changi's Rain Vortex were bottled: pale aqua-blue "
     "water seen through clear moulded plastic with gentle horizontal ribs, rising bubbles, soft refracted light streaks and a few droplets on the outside." + STYLE],
]
REFS = {'swarm-panel': os.path.join(KAKI, 'swarm-panel.webp'), 'gift-wrap': os.path.join(KAKI, 'gift-wrap.webp'), 'palm': os.path.join(GAME, 'palm.webp'),
        'shophouse': os.path.join(GAME, 'shophouse-b.webp'), 'dome-glass': os.path.join(GAME, 'dome-glass.webp')}

def paint(src, only):
    from concurrent.futures import ThreadPoolExecutor
    from PIL import Image
    os.makedirs(src, exist_ok=True)
    for n, p in REFS.items():
        q = os.path.join(src, f'ref-{n}.png')
        if not os.path.exists(q): Image.open(p).convert('RGB').save(q)
    def go(j):
        name, refs, prompt = j
        for _ in range(2):
            if os.path.exists(os.path.join(src, name + '.png')): break
            c = ['codex', 'exec', '--skip-git-repo-check', '-C', src, '-s', 'workspace-write', '-o', os.path.join(src, f'last-{name}.txt'),
                 f"Generate ONE image with your image generation tool and save it in this folder as {name}.png. Do not commit or push anything and do not touch any git repository. "
                 f"Do not edit or post-process the image with code; save exactly what the image tool produced. {prompt}"]
            for r_ in refs: c += ['-i', os.path.join(src, r_ + '.png')]
            try: subprocess.run(c, stdin=subprocess.DEVNULL, stdout=open(os.path.join(src, f'log-{name}.txt'), 'w'), stderr=subprocess.STDOUT, timeout=900)
            except subprocess.TimeoutExpired: pass
        print(name, os.path.exists(os.path.join(src, name + '.png')), flush=True)
    with ThreadPoolExecutor(4) as ex: list(ex.map(go, [j for j in PAINT if not only or j[0] in only]))

def tiles(src):
    from PIL import Image
    for n in TILES:
        Image.open(os.path.join(src, n + '.png')).convert('RGB').resize((512, 512), Image.LANCZOS).save(os.path.join(KAKI, n + '.webp'), 'WEBP', quality=84, method=6); print(n)

if bpy is None:
    a = sys.argv[1:]
    if a[:1] == ['--paint']: paint(os.path.abspath(a[1]), set(a[2:]))
    elif a[:1] == ['--tex']: tiles(os.path.abspath(a[1]))
    else: print('usage: see the header of art/blender/skyline_kaki_rigs2.py'); sys.exit(1)
    sys.exit(0)

# ======================= Blender: the rigs =======================
# Every rule of K1's rigs holds (docs/skyline-chapters-notes/K1.md, "How the rigs are built"): rigid parts weighted 1.0
# to one bone, the top bone carries a part, bones along +Y with no roll (pose rotations are degrees about world X, Y, Z),
# a clip that layers is named <verb>-<n> and keys only its own bones, the body clips list the body bones only, and
# `defeat` keys every bone, with each part at the pose its own clip leaves it in (popped pods stay gone, and so on).
sys.path.insert(0, HERE)
import skyline_kaki as K
from mathutils import Vector, Matrix
r = math.radians
ONLY = set(K.opt('--only', 'lifter,ribbon,spray,bottler').split(','))
SHEET = K.opt('--sheet')

def strut(name, p0, p1, rad, m, bone, verts=8):
    """a round bar from p0 to p1"""
    p0, p1 = Vector(p0), Vector(p1); d = p1 - p0
    return K.cyl(name, tuple((p0 + p1) / 2), rad, d.length, m, bone, rot=d.to_track_quat('Z', 'Y').to_euler(), verts=verts)
def wrap_uv(o, rep=1.0):
    """UVs round a cylinder or cone, by hand: u runs round it (rep tiles a turn), v up it, so a ribbon's edges stay on
    its edges (cube projection would smear them)"""
    me = o.data; zs = [v.co.z for v in me.vertices]; z0, z1 = min(zs), max(zs); uv = me.uv_layers.active.data
    for p in me.polygons:
        us = []
        for li in p.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co; us.append((li, (math.atan2(co.y, co.x) / (2 * math.pi) + 0.5) * rep, (co.z - z0) / max(1e-6, z1 - z0)))
        hi = max(u for _, u, _ in us)
        for li, u, v in us: uv[li].uv = (u + rep if hi - u > rep / 2 else u, v)
    return o
def band(name, c, r1, r2, depth, m, bone, verts=24, rep=3.0, thick=0.0):
    """an open-ended cone or tube (no caps): ribbon bands round the tree, the funnel"""
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth, end_fill_type='NOTHING', location=c); o = bpy.context.object; o.name = name
    wrap_uv(o, rep)
    if thick:
        md = o.modifiers.new('s', 'SOLIDIFY'); md.thickness = thick; md.offset = 0; bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='s')
    return K.done(o, m, bone)
def pennant(name, c, size, m, bone, yaw=0.0):
    """a bunting flag: a thin triangle, point down, facing -Y (turned by yaw about Z)"""
    return K.cyl(name, c, size, 0.05, m, bone, rot=(r(90), r(90), yaw), verts=3)
def detach(name, since, a, bone):
    """join the parts built since PARTS[since] into one plain mesh node with its origin at its centre, riding `bone` (in the
    glb a child node of the joint): something the drawer lifts off the rig with scene.attach (the lifter's globe)"""
    objs = [o for o, _ in K.PARTS[since:]]; del K.PARTS[since:]
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); o = bpy.context.object; o.name = name; o.data.name = name
    o.data.transform(o.matrix_basis); o.matrix_basis = Matrix.Identity(4)
    c = sum((Vector(b) for b in o.bound_box), Vector()) / 8; o.data.transform(Matrix.Translation(-c))
    o.parent = a; o.parent_type = 'BONE'; o.parent_bone = bone; bpy.context.view_layer.update(); o.matrix_world = Matrix.Translation(c)
    return o
GONE = (0.001, 0.001, 0.001)

# ---- chapter 6: the globe-lifter (Sentosa). A heavy SwarmCo lifter flying the gift-wrapped Universal Studios globe (r 5,
# as the landmark) along the cable line. Origin at the middle of its hub. Six rotor pods: 1 to 4 on the corners (help on,
# "a four-rotor lifter"), 5 and 6 on the sides (help off adds them). Each pod is a ducted fan wrapped in Siloso Beach
# parasol canvas with a glowing ring (the weak spot). Kaki's cab is a Sentosa cable-car cabin hung off the hub's nose, with
# a confetti cannon on its chin; a beach parasol shades the hub. The globe hangs below in a four-tined claw on a sling.
# The globe is its own plain mesh node, `globe-gift` (centre at its origin), riding the `globe` bone: when the last pod
# pops, play drop-1 (the claw springs open) and lift it off the rig (scene.attach) to fall and be caught.
PODS = [(-7, -7), (7, -7), (-7, 7), (7, 7), (-11, 0), (11, 0)]
GLOBE_R, GLOBE_Z = 5.0, -8.6
def build_lifter():
    K.fresh(); panel, haz, steel, dark, rubber, glow, weak = K.swarm_kit()
    beach, gift, fan = K.tex('beach-stripe'), K.tex('gift-wrap'), K.tex('fan', alpha=True)
    gold = K.flat('c-gold', (1.0, 0.76, 0.2)); cabin = K.flat('c-cabin-glass', (0.32, 0.5, 0.62))
    bones = [('frame', (0, 0, 0), (0, 2, 0), None), ('cab', (0, -4.0, 2.2), (0, -3.0, 2.2), 'frame'), ('globe', (0, 0, -0.9), (0, 1, -0.9), 'frame'), ('claw', (0, 0, -3.2), (0, 1, -3.2), 'globe')]
    for i, (x, y) in enumerate(PODS, 1): bones += [(f'pod.{i}', (x, y, 0.3), (x, y + 1, 0.3), 'frame'), (f'rotor.{i}', (x, y, 0.7), (x, y + 1, 0.7), f'pod.{i}')]
    a = K.rig('lifter-rig', bones)
    # the hub: a riveted orange block with a hazard skirt, a beach parasol on a pole over it, and arms out to the pods
    K.box('hub', (0, 0, 0), (5.2, 5.2, 1.8), panel, 'frame', tile=3, bevel=0.25, seg=1)
    K.box('skirt', (0, 0, -1.0), (5.4, 5.4, 0.3), haz, 'frame', tile=1.5)
    K.cyl('pole', (0, 0, 1.8), 0.12, 2.0, steel, 'frame', verts=6)
    K.cyl('parasol', (0, 0, 3.0), 3.8, 1.2, beach, 'frame', verts=16, r2=0.15); K.ball('finial', (0, 0, 3.6), (0.22, 0.22, 0.22), gold, 'frame', seg=8, rings=4)
    for i, (x, y) in enumerate(PODS, 1):
        L = math.hypot(x, y); d = Vector((x, y, 0)) / L; p0, p1 = d * 2.0, d * (L - 2.1)
        K.box(f'arm.{i}', tuple((p0 + p1) / 2 + Vector((0, 0, 0.25))), (0.75, (p1 - p0).length, 0.55), panel, 'frame', rot=(0, 0, math.atan2(-x, y)), tile=2)
        K.box(f'armstripe.{i}', tuple((p0 + p1) / 2 + Vector((0, 0, 0.5))), (0.3, (p1 - p0).length * 0.8, 0.08), haz, 'frame', rot=(0, 0, math.atan2(-x, y)), tile=1)
        # the pod: a parasol-canvas duct, a glowing ring round its rim (the weak spot), a motor on cross spokes, a nacelle below
        K.ring(f'duct.{i}', (x, y, 0.5), 2.4, 0.45, beach, f'pod.{i}', seg=14, tseg=4)
        K.ring(f'podglow.{i}', (x, y, 0.98), 2.42, 0.2, weak, f'pod.{i}', seg=14, tseg=3)
        for k in range(2): K.box(f'spoke.{i}.{k}', (x, y, 0.45), (4.6, 0.18, 0.14), dark, f'pod.{i}', rot=(0, 0, r(45 + 90 * k)))
        K.cyl(f'motor.{i}', (x, y, 0.4), 0.38, 0.7, dark, f'pod.{i}', verts=8)
        K.cyl(f'nacelle.{i}', (x, y, -0.4), 0.8, 0.9, panel, f'pod.{i}', verts=10, r2=0.35, tile=1.5)
        K.decal(f'fan.{i}', (x, y, 0.7), 4.4, 4.4, fan, f'rotor.{i}', rot=(0, 0, r(15 * i)))
        K.ball(f'cap.{i}', (x, y, 0.85), (0.3, 0.3, 0.2), gold, f'rotor.{i}', seg=8, rings=4)
    # Kaki's cab: a Sentosa cable-car cabin hung off the hub's nose by a grip arm, with windows and a confetti cannon
    dock = K.cab('cab', (0, -4.0, -0.8), w=3.4, h=3.0, d=2.4)
    for s in (-1, 1):
        K.box(f'window.{s}', (s * 1.73, -4.0, 1.1), (0.06, 1.8, 1.0), cabin, 'cab')
        K.box(f'cabinstripe.{s}', (s * 1.73, -4.0, -0.2), (0.07, 2.2, 0.55), beach, 'cab', tile=1)
    strut('grip', (0, -4.0, 2.2), (0, -4.0, 2.9), 0.16, steel, 'cab', verts=6); strut('grip.arm', (0, -4.0, 2.9), (0, -2.0, 1.4), 0.16, steel, 'cab', verts=6)
    K.cyl('cannon', (0, -5.6, -0.4), 0.34, 1.2, steel, 'cab', rot=(r(90), 0, 0), verts=8); K.cyl('cannon.tip', (0, -6.25, -0.4), 0.42, 0.25, glow, 'cab', rot=(r(90), 0, 0), verts=8)
    # the sling: a winch block, a cable and a shackle (on `globe`, which swings), and the claw's four tines hugging the globe
    K.box('winch', (0, 0, -1.5), (1.6, 1.6, 0.9), dark, 'globe', bevel=0.1, seg=1)
    K.cyl('sling', (0, 0, -2.4), 0.12, 1.2, dark, 'globe', verts=6)
    K.ring('shackle', (0, 0, -2.9), 0.45, 0.12, steel, 'globe', rot=(r(90), 0, 0), seg=10, tseg=4)
    K.ring('clawring', (0, 0, -3.2), 1.2, 0.22, panel, 'claw', seg=12, tseg=4)
    for k in range(4):
        an = r(45 + 90 * k); c, s = math.cos(an), math.sin(an)
        strut(f'tine.{k}.a', (c * 1.2, s * 1.2, -3.2), (c * 3.2, s * 3.2, -4.3), 0.22, panel, 'claw', verts=6)
        strut(f'tine.{k}.b', (c * 3.2, s * 3.2, -4.3), (c * 4.6, s * 4.6, -6.3), 0.2, haz, 'claw', verts=6)
        K.ball(f'tine.{k}.knuckle', (c * 3.2, s * 3.2, -4.3), (0.3, 0.3, 0.3), dark, 'claw', seg=6, rings=4)
    m = K.skin(a, 'rig-lifter')
    # the gift-wrapped globe: its own node, lifted off when it drops (gold ribbon round it both ways and a bow on top)
    K.ball('globe', (0, 0, GLOBE_Z), (GLOBE_R, GLOBE_R, GLOBE_R), gift, 'globe', tile=3.5, seg=18, rings=12)
    for k, rot in enumerate(((r(90), 0, 0), (0, r(90), 0))): K.ring(f'giftribbon.{k}', (0, 0, GLOBE_Z), GLOBE_R + 0.04, 0.22, gold, 'globe', rot=rot, seg=20, tseg=3)
    for s in (-1, 1): K.ball(f'bow.{s}', (s * 0.75, 0, GLOBE_Z + GLOBE_R + 0.35), (0.8, 0.3, 0.5), gold, 'globe', seg=8, rings=5)
    K.ball('bow.knot', (0, 0, GLOBE_Z + GLOBE_R + 0.2), (0.3, 0.3, 0.3), gold, 'globe', seg=6, rings=4)
    g = detach('globe-gift', 0, a, 'globe')
    K.STATS['rig-lifter'] = K.tris_of(m) + K.tris_of(g); print('TRIS rig-lifter', K.STATS['rig-lifter'])
    K.anchor(a, 'dock', 'cab', dock); K.anchor(a, 'muzzle', 'cab', (0, -6.45, -0.4))
    def LF(f, frame=(0, 0, 0), loc=(0, 0, 0), cab=(0, 0, 0), cs=1.0, globe=(0, 0, 0), spin=0.0, pods=None, claw=1.0, gone=False):
        p = {'frame': (frame, loc, (1, 1, 1)), 'cab': (cab, (0, 0, 0), (cs, cs, cs)), 'globe': (globe, (0, 0, 0), (1, 1, 1)), 'claw': ((0, 0, 0), (0, 0, 0), (claw, claw, 1))}
        for i in range(1, 7):
            p[f'pod.{i}'] = (pods or {}).get(i, ((0, 0, 0), (0, 0, 0), GONE if gone else (1, 1, 1)))
            p[f'rotor.{i}'] = ((0, 0, spin * (1 if i % 2 else -1)), (0, 0, 0), (1, 1, 1))
        return (f, p)
    body = {'frame', 'cab', 'globe'} | {f'rotor.{i}' for i in range(1, 7)}
    table = [
        # dock: Kaki drops into the cabin; it swings on its grip, the lifter dips under the weight and the rotors spin up
        ('dock', [LF(1, cs=0.85, loc=(0, 0, -0.6)), LF(6, cs=1.12, cab=(-10, 0, 0), frame=(3, 0, 0), loc=(0, 0, -0.9), spin=90), LF(12, cab=(8, 0, 0), loc=(0, 0, 0.3), globe=(-5, 0, 0), spin=400),
                  LF(20, cab=(-3, 0, 0), globe=(3, 0, 0), spin=900), LF(30, spin=1440)], body),
        # idle: hovering, a slow bob and drift, the globe swaying on its sling, the rotors a blur
        ('idle', [LF(1, frame=(2, -2, 0), globe=(-3, 2, 0)), LF(13, loc=(0, 0, 0.35), frame=(0, 1, 0), globe=(0, -3, 0), spin=720, cab=(2, 0, 0)),
                  LF(25, frame=(-2, 2, 0), globe=(3, -2, 0), spin=1440), LF(37, loc=(0, 0, -0.35), frame=(0, -1, 0), globe=(0, 3, 0), spin=2160, cab=(-2, 0, 0)), LF(49, frame=(2, -2, 0), globe=(-3, 2, 0), spin=2880)], body),
        # move: flying the line, nose down and banking a little, the globe trailing back
        ('move', [LF(1, frame=(12, 4, 0), globe=(-16, 0, 0), cab=(-6, 0, 0), spin=0), LF(7, frame=(13, 0, 2), globe=(-19, 3, 0), cab=(-8, 0, 0), loc=(0, 0, 0.2), spin=1080),
                  LF(13, frame=(12, -4, 0), globe=(-16, 0, 0), cab=(-6, 0, 0), spin=2160), LF(19, frame=(13, 0, -2), globe=(-19, -3, 0), cab=(-8, 0, 0), loc=(0, 0, 0.2), spin=3240), LF(25, frame=(12, 4, 0), globe=(-16, 0, 0), cab=(-6, 0, 0), spin=4320)], body),
        # windup: it rears back and the cabin swings its cannon down at you (the drawer lights the tip red); hold the last pose
        ('windup', [LF(1), LF(10, frame=(-8, 0, 0), loc=(0, 0.6, 0.8), cab=(18, 0, 0), globe=(8, 0, 0), spin=600), LF(20, frame=(-10, 0, 0), loc=(0, 0.8, 1.0), cab=(24, 0, 0), globe=(6, 0, 0), spin=1200),
                    LF(24, frame=(-10, 0, 2), loc=(0, 0.8, 1.0), cab=(25, 0, 0), globe=(6, 0, 0), spin=1440)], body),
        # attack: the confetti cannon fires: the cabin kicks back on its grip, the lifter lurches
        ('attack', [LF(1, frame=(-10, 0, 0), loc=(0, 0.8, 1.0), cab=(25, 0, 0), globe=(6, 0, 0)), LF(4, frame=(4, 0, 0), loc=(0, 1.4, 0.6), cab=(-12, 0, 0), cs=1.06, globe=(-10, 0, 0), spin=360),
                    LF(12, frame=(-2, 0, 0), cab=(6, 0, 0), globe=(5, 0, 0), spin=1080), LF(24, spin=2160)], body),
        # hurt: a pod has been hit: it rolls hard and wobbles back, the globe swinging
        ('hurt', [LF(1), LF(3, frame=(-4, 14, 0), cab=(-14, 0, 8), cs=1.08, globe=(10, -12, 0), spin=180), LF(9, frame=(3, -8, 0), cab=(8, 0, -5), globe=(-6, 10, 0), spin=540),
                  LF(16, frame=(-1, 3, 0), globe=(3, -4, 0), spin=900), LF(24, spin=1440)], body),
        # defeat: every pod is gone and the claw is open; it lurches, rolls over and sinks 7 m, the rotor stubs winding down
        ('defeat', [LF(1, gone=True, claw=1.6), LF(8, frame=(10, 20, 10), loc=(0, 0, -1.0), cab=(-20, 0, 10), globe=(-20, 20, 0), spin=360, gone=True, claw=1.6),
                    LF(30, frame=(28, 50, 30), loc=(1, 0, -6), cab=(30, 0, 20), globe=(-10, -30, 0), spin=600, gone=True, claw=1.6),
                    LF(48, frame=(30, 56, 34), loc=(1, 0, -7), cab=(34, 0, 22), globe=(-8, -34, 0), spin=640, gone=True, claw=1.6)], None),
        # drop-1: the claw springs open (the drawer lifts globe-gift off the rig and lets it fall)
        ('drop-1', [LF(1), LF(4, claw=1.25), LF(8, claw=1.7), LF(12, claw=1.6)], {'claw'}),
    ]
    for i, (x, y) in enumerate(PODS, 1):
        out = Vector((x, y, 0)).normalized()
        # pop-i: pod i cracks: it bulges, kicks, tumbles out and down 6 m and shrinks away (it stays gone at the last frame)
        table.append((f'pop-{i}', [LF(1), LF(3, pods={i: ((0, 0, 25), (0, 0, 0.2), (1.25, 1.25, 1.25))}), LF(7, pods={i: ((25, 35, 60), tuple(out * 0.8 + Vector((0, 0, -0.6))), (1.1, 1.1, 1.1))}),
                                   LF(13, pods={i: ((70, 100, 140), tuple(out * 1.8 + Vector((0, 0, -3))), (0.6, 0.6, 0.6))}), LF(18, pods={i: ((95, 150, 210), tuple(out * 2.4 + Vector((0, 0, -6))), GONE)})], {f'pod.{i}'}))
    K.clips(a, table, linear=('idle', 'move'))
    K.export(os.path.join(K.OUT, 'rig-lifter.glb'), {'weak': [f'pod.{i}' for i in range(1, 7)], 'anchors': ['dock', 'muzzle'], 'globe': {'node': 'globe-gift', 'r': GLOBE_R, 'below': -GLOBE_Z},
                                                     'pods': {'helpOn': [1, 2, 3, 4], 'helpOff': [1, 2, 3, 4, 5, 6]}, 'tris': K.STATS['rig-lifter']})

# ---- chapter 7: the ribbon-mech (Orchard Road). A SwarmCo ribbon spool hovering over the giant Christmas tree in Ngee
# Ann City's plaza (the tree: a cone r 6, 18 m tall), wrapping it like a present. Origin at the tree's foot, the middle
# of the plaza ring. The top bone `frame` is the wrapping track on the plaza (a hazard ring with four ribbon reels on
# posts); the mech's `body` hovers at 25 m: a ribbon spool drum between orange flanges, four hover fans, fairy lights,
# two ribbon booms (`arm.1` left, `arm.2` right) that sweep the red band, and two antennas topped with glowing Christmas
# baubles (`antenna.1`, `antenna.2`: the two weak spots, hit both inside the window). The tree wears three ribbon
# layers (`wrap.1` low, `wrap.2`, `wrap.3` high), each a pair of satin bands with a bow; unwrap-i spins layer i off.
TREE_H, TREE_R, BODY_Z = 18.0, 6.0, 25.0
WRAPS = [(2.8, 5.2), (8.0, 10.2), (12.8, 14.8)]
def build_ribbon():
    K.fresh(); panel, haz, steel, dark, rubber, glow, weak = K.swarm_kit()
    satin, fan = K.tex('ribbon-satin'), K.tex('fan', alpha=True)
    gold = K.flat('c-gold', (1.0, 0.76, 0.2)); bowred = K.flat('c-ribbon-red', (0.78, 0.08, 0.12)); fairy = K.flat('fairy-glow', (1.0, 0.85, 0.45), 3.0)
    tr = lambda z: TREE_R * (1 - z / TREE_H) + 0.35   # the tree's radius at height z, plus the ribbon's clearance
    Z = BODY_Z
    bones = [('frame', (0, 0, 0.3), (0, 2, 0.3), None), ('body', (0, 0, Z), (0, 2, Z), 'frame'), ('cab', (0, -3.2, Z - 1.2), (0, -2.2, Z - 1.2), 'body'), ('spool', (0, 0, Z), (0, 1, Z), 'body'),
             ('arm.1', (-3.4, 0, Z), (-3.4, 1, Z), 'body'), ('arm.2', (3.4, 0, Z), (3.4, 1, Z), 'body'),
             ('antenna.1', (-1.2, 0.6, Z + 2.0), (-1.2, 1.6, Z + 2.0), 'body'), ('antenna.2', (1.2, 0.6, Z + 2.0), (1.2, 1.6, Z + 2.0), 'body')]
    bones += [(f'wrap.{i}', (0, 0, (z0 + z1) / 2), (0, 1, (z0 + z1) / 2), 'frame') for i, (z0, z1) in enumerate(WRAPS, 1)]
    a = K.rig('ribbon-rig', bones)
    # the plaza track: a hazard ring round the tree's foot, four posts with ribbon reels and lamp tips
    K.ring('track', (0, 0, 0.3), 7.8, 0.35, panel, 'frame', seg=24, tseg=3)
    for k in range(4):
        an = r(45 + 90 * k); x, y = 7.8 * math.cos(an), 7.8 * math.sin(an)
        K.box(f'foot.{k}', (x, y, 0.35), (1.2, 1.2, 0.7), haz, 'frame', tile=1, rot=(0, 0, an))
        K.cyl(f'post.{k}', (x, y, 1.9), 0.18, 2.6, steel, 'frame', verts=6)
        wrap_uv(K.cyl(f'reel.{k}', (x, y, 2.9), 0.55, 0.6, satin, 'frame', verts=10), 1)
        K.ball(f'postlamp.{k}', (x, y, 3.4), (0.22, 0.22, 0.22), fairy, 'frame', seg=6, rings=4)
    # the body: the spool drum (it turns) between two flanges, a dome on top, a hazard cone underneath
    wrap_uv(K.cyl('drum', (0, 0, Z), 2.8, 2.2, satin, 'spool', verts=20), 3)
    for k in range(3): K.box(f'drumclip.{k}', (2.82 * math.cos(r(120 * k)), 2.82 * math.sin(r(120 * k)), Z), (0.3, 0.3, 2.2), gold, 'spool', rot=(0, 0, r(120 * k)))
    for s in (-1, 1): K.cyl(f'flange.{s}', (0, 0, Z + s * 1.25), 3.5, 0.35, panel, 'body', verts=20, tile=3)
    K.ball('dome', (0, 0, Z + 1.5), (2.8, 2.8, 1.0), panel, 'body', tile=3, seg=16, rings=6)
    K.cyl('belly', (0, 0, Z - 2.3), 2.6, 1.6, haz, 'body', verts=16, r2=0.7, tile=1.5)
    for k in range(10): K.ball(f'fairy.{k}', (3.55 * math.cos(r(k * 36)), 3.55 * math.sin(r(k * 36)), Z + 1.25), (0.16, 0.16, 0.16), fairy, 'body', seg=6, rings=3)
    # four hover fans on outriggers, between the booms
    for k, an in enumerate((r(50), r(130), r(230), r(310))):
        x, y = 5.0 * math.cos(an), 5.0 * math.sin(an)
        K.box(f'outrigger.{k}', (x * 0.62, y * 0.62, Z - 0.9), (0.4, 2.6, 0.3), dark, 'body', rot=(0, 0, math.atan2(-x, y)))
        K.ring(f'fanduct.{k}', (x, y, Z - 0.9), 1.25, 0.2, panel, 'body', seg=14, tseg=3)
        K.decal(f'fan.{k}', (x, y, Z - 0.85), 2.2, 2.2, fan, 'body', rot=(0, 0, r(20 * k)))
    # Kaki's cab on the front, with a red bow on its roof
    dock = K.cab('cab', (0, -3.6, Z - 1.2), w=2.8, h=2.2, d=1.6)
    for s in (-1, 1): K.ball(f'cabbow.{s}', (s * 0.5, -3.6, Z + 1.25), (0.5, 0.18, 0.32), bowred, 'cab', seg=8, rings=4)
    # the booms: long arms with a ribbon reel at the tip and a length of satin streaming down from it, fairy lights along them
    for i, s in ((1, -1), (2, 1)):
        K.box(f'boom.{i}', (s * 7.2, 0, Z), (7.6, 0.6, 0.6), panel, f'arm.{i}', tile=2)
        K.box(f'boomstripe.{i}', (s * 7.2, -0.31, Z), (7.0, 0.05, 0.25), haz, f'arm.{i}', tile=1)
        wrap_uv(K.cyl(f'tipreel.{i}', (s * 11.2, 0, Z), 0.8, 0.7, satin, f'arm.{i}', rot=(r(90), 0, 0), verts=12), 1)
        K.ring(f'tipring.{i}', (s * 11.2, 0, Z), 0.85, 0.12, gold, f'arm.{i}', rot=(r(90), 0, 0), seg=12, tseg=3)
        K.box(f'streamer.{i}', (s * 11.2, -0.1, Z - 3.2), (0.9, 0.06, 5.6), satin, f'arm.{i}', tile=1.2)
        for k in range(3): K.ball(f'boomlight.{i}.{k}', (s * (4.6 + 2.4 * k), 0, Z + 0.4), (0.15, 0.15, 0.15), fairy, f'arm.{i}', seg=6, rings=3)
    # the antennas: steel masts splayed out from the dome, each topped with a big glowing bauble and a gold cap
    for i, s in ((1, -1), (2, 1)):
        p0, p1 = Vector((s * 1.2, 0.6, Z + 2.0)), Vector((s * 2.6, 0.6, Z + 5.4)); strut(f'mast.{i}', p0, p1, 0.14, steel, f'antenna.{i}', verts=6)
        K.ball(f'bauble.{i}', (s * 2.75, 0.6, Z + 6.3), (0.95, 0.95, 0.95), weak, f'antenna.{i}', seg=12, rings=8)
        K.cyl(f'baublecap.{i}', (s * 2.75, 0.6, Z + 7.25), 0.32, 0.4, gold, f'antenna.{i}', verts=8)
        K.ring(f'baubleloop.{i}', (s * 2.75, 0.6, Z + 7.55), 0.2, 0.06, gold, f'antenna.{i}', rot=(r(90), 0, 0), seg=8, tseg=3)
    # the wraps round the tree: each layer two satin bands and a bow on the front
    for i, (z0, z1) in enumerate(WRAPS, 1):
        for k, z in enumerate((z0, z1)): band(f'wrap.{i}.{k}', (0, 0, z), tr(z - 0.7), tr(z + 0.7), 1.4, satin, f'wrap.{i}', verts=18, rep=4)
        zb = (z0 + z1) / 2; rb = tr(zb)
        for s in (-1, 1): K.ball(f'bow.{i}.{s}', (s * 0.75, -rb - 0.15, zb), (0.8, 0.25, 0.5), bowred, f'wrap.{i}', seg=8, rings=4)
        K.ball(f'bowknot.{i}', (0, -rb - 0.25, zb), (0.3, 0.25, 0.3), bowred, f'wrap.{i}', seg=6, rings=4)
        K.box(f'bowtail.{i}', (0, -rb - 0.1, zb - 0.9), (0.3, 0.06, 1.6), bowred, f'wrap.{i}')
    m = K.skin(a, 'rig-ribbon'); K.stat('rig-ribbon', m)
    K.anchor(a, 'dock', 'cab', dock); K.anchor(a, 'muzzle', 'arm.1', (-11.2, -0.5, Z))
    for i, s in ((1, -1), (2, 1)): K.anchor(a, f'bulb.{i}', f'antenna.{i}', (s * 2.75, 0.6, Z + 6.3))
    def RB(f, frame=(0, 0, 0), body=(0, 0, 0), loc=(0, 0, 0), cab=(0, 0, 0), cs=1.0, spool=0.0, a1=(0, 0, 0), a2=(0, 0, 0), ants=None, wraps=None):
        p = {'frame': (frame, (0, 0, 0), (1, 1, 1)), 'body': (body, loc, (1, 1, 1)), 'cab': (cab, (0, 0, 0), (cs, cs, cs)), 'spool': ((0, 0, spool), (0, 0, 0), (1, 1, 1)),
             'arm.1': (a1, (0, 0, 0), (1, 1, 1)), 'arm.2': (a2, (0, 0, 0), (1, 1, 1))}
        for i in (1, 2): p[f'antenna.{i}'] = (ants or {}).get(i, ((0, 0, 0), (0, 0, 0), (1, 1, 1)))
        for i in (1, 2, 3): p[f'wrap.{i}'] = (wraps or {}).get(i, ((0, 0, 0), (0, 0, 0), (1, 1, 1)))
        return (f, p)
    body = {'frame', 'body', 'cab', 'spool', 'arm.1', 'arm.2'}
    table = [
        # dock: Kaki drops into the cab; the body dips and the spool winds up, the booms flex
        ('dock', [RB(1, cs=0.85, loc=(0, 0, -0.8)), RB(6, cs=1.12, cab=(-8, 0, 0), loc=(0, 0, -1.2), a1=(0, -14, 0), a2=(0, 14, 0)), RB(12, cab=(5, 0, 0), loc=(0, 0, 0.4), spool=120, a1=(0, 8, 0), a2=(0, -8, 0)),
                  RB(20, spool=300, a1=(0, -3, 0), a2=(0, 3, 0)), RB(30, spool=480)], body),
        # idle: hovering over the tree, bobbing, the spool paying out ribbon, the booms bobbing with their streamers
        ('idle', [RB(1, body=(0, 0, -4)), RB(13, loc=(0, 0, 0.4), body=(2, 0, 0), spool=180, a1=(0, 6, 0), a2=(0, -6, 0)), RB(25, body=(0, 0, 4), spool=360),
                  RB(37, loc=(0, 0, -0.4), body=(-2, 0, 0), spool=540, a1=(0, -6, 0), a2=(0, 6, 0)), RB(49, body=(0, 0, -4), spool=720)], body),
        # move: circling the tree: it leans into the turn, the booms trail
        ('move', [RB(1, body=(8, 6, 0), a1=(0, 0, 10), a2=(0, 0, -10), spool=0), RB(13, body=(10, -6, 0), loc=(0, 0, 0.3), a1=(0, 0, 14), a2=(0, 0, -14), spool=360), RB(25, body=(8, 6, 0), a1=(0, 0, 10), a2=(0, 0, -10), spool=720)], body),
        # windup: both booms swing right back and lift, the body coils the other way; hold the last pose (the red band shows)
        ('windup', [RB(1), RB(12, body=(0, 0, 20), a1=(0, 12, -45), a2=(0, -12, 45), spool=-120), RB(24, body=(0, 0, 25), a1=(0, 14, -55), a2=(0, -14, 55), spool=-180)], body),
        # attack: the sweep: it whirls a full turn with the booms flung forward, the streamers lashing round
        ('attack', [RB(1, body=(0, 0, 25), a1=(0, 14, -55), a2=(0, -14, 55)), RB(6, body=(0, 4, -40), a1=(0, -6, 30), a2=(0, 6, -30), spool=240),
                    RB(14, body=(0, 4, -200), a1=(0, -8, 35), a2=(0, 8, -35), spool=600), RB(22, body=(0, 0, -330), a1=(0, 0, 10), a2=(0, 0, -10), spool=840), RB(28, body=(0, 0, -360), spool=960)], body),
        # hurt: a jolt and a wobble, the cab flinching
        ('hurt', [RB(1), RB(3, body=(-8, 10, 6), cab=(-14, 0, 8), cs=1.08, a1=(0, -18, 0), a2=(0, -12, 0)), RB(9, body=(5, -6, -4), cab=(6, 0, -5), a1=(0, 10, 0), a2=(0, 14, 0)), RB(16, body=(-1, 2, 0)), RB(24)], body),
        # defeat: the tree is unwrapped (every layer gone); the baubles droop, it tips over and sinks 6 m, the booms sagging
        ('defeat', [RB(1, wraps={i: ((0, 0, 0), (0, 0, 0), GONE) for i in (1, 2, 3)}),
                    RB(10, body=(14, 18, 20), loc=(0, 0, -1.5), cab=(-16, 0, 0), a1=(0, -30, 0), a2=(0, 30, 0), ants={1: ((0, 30, 0), (0, 0, 0), (1, 1, 1)), 2: ((0, -30, 0), (0, 0, 0), (1, 1, 1))}, spool=90, wraps={i: ((0, 0, 0), (0, 0, 0), GONE) for i in (1, 2, 3)}),
                    RB(30, body=(30, 34, 50), loc=(2, 0, -5.5), cab=(20, 0, 10), a1=(0, -50, 10), a2=(0, 55, -10), ants={1: ((0, 55, 0), (0, 0, 0), (1, 1, 1)), 2: ((0, -50, 0), (0, 0, 0), (1, 1, 1))}, spool=150, wraps={i: ((0, 0, 0), (0, 0, 0), GONE) for i in (1, 2, 3)}),
                    RB(48, body=(32, 36, 54), loc=(2, 0, -6), cab=(22, 0, 10), a1=(0, -52, 10), a2=(0, 57, -10), ants={1: ((0, 58, 0), (0, 0, 0), (1, 1, 1)), 2: ((0, -53, 0), (0, 0, 0), (1, 1, 1))}, spool=160, wraps={i: ((0, 0, 0), (0, 0, 0), GONE) for i in (1, 2, 3)})], None),
    ]
    for i, s in ((1, -1), (2, 1)):
        # ping-i: bauble i is hit: the antenna whips out and back and the bauble swells (play on every hit)
        table.append((f'ping-{i}', [RB(1), RB(3, ants={i: ((0, -s * 22, 0), (0, 0, 0), (1.2, 1.2, 1.2))}), RB(7, ants={i: ((0, s * 12, 0), (0, 0, 0), (1.05, 1.05, 1.05))}), RB(11, ants={i: ((0, -s * 4, 0), (0, 0, 0), (1, 1, 1))}), RB(16)], {f'antenna.{i}'}))
    for i in (1, 2, 3):
        # unwrap-i: layer i springs loose: it spins up the tree, swells and is gone (it stays gone at the last frame)
        table.append((f'unwrap-{i}', [RB(1), RB(5, wraps={i: ((0, 0, 90), (0, 0, 0.6), (1.08, 1.08, 1.0))}), RB(12, wraps={i: ((0, 0, 300), (0, 0, 2.5), (1.35, 1.35, 1.1))}),
                                      RB(18, wraps={i: ((0, 0, 480), (0, 0, 4.5), (1.6, 1.6, 0.6))}), RB(24, wraps={i: ((0, 0, 600), (0, 0, 6), GONE)})], {f'wrap.{i}'}))
    K.clips(a, table, linear=('idle',))
    K.export(os.path.join(K.OUT, 'rig-ribbon.glb'), {'weak': ['antenna.1', 'antenna.2'], 'anchors': ['dock', 'muzzle', 'bulb.1', 'bulb.2'], 'tree': {'h': TREE_H, 'r': TREE_R}, 'bodyHeight': BODY_Z,
                                                     'layers': 3, 'tris': K.STATS['rig-ribbon']})

# ---- chapter 8: the spray-mech (Little India & Kampong Glam). A hovering SwarmCo paint tin over Kampong Glam Park: its
# drum wears a Haji Lane mural half sprayed over in SwarmCo orange, bunting (as strung over Haji Lane) runs between its
# four fan outriggers, it holds two giant spray cans out on arms (`can.1` orange, `can.2` lime: the two colours) and
# sprays the red column down from the `nozzle` under its belly. Origin at the drum's middle. Round it all is the
# `shield`: a cage of three hoops and eight ribs in the material `shield-glow`, which nothing else uses. It ships in
# Dora's trim orange; the drawer clones that material per rig and sets its colour to the hero trim that gets through
# (TRIM in lib/skyline-suits.ts: Dora #ff9a3a, Enzo #9be84a), swapping it halfway through swap-1. The two lamps on the
# lid wear it too, so the colour also shows when the cage is side-on.
SHIELD_R = 5.6
def build_spray():
    K.fresh(); panel, haz, steel, dark, rubber, glow, weak = K.swarm_kit()
    mural, fan = K.tex('mural'), K.tex('fan', alpha=True)
    shield = K.flat('shield-glow', (1.0, 0.323, 0.042), 3.0); orange = K.flat('c-can-orange', (1.0, 0.323, 0.042)); lime = K.flat('c-can-lime', (0.332, 0.807, 0.068))
    white = K.flat('c-white', (0.95, 0.95, 0.92)); rope = K.flat('c-rope', (0.85, 0.75, 0.5))
    flags = [K.flat(f'c-flag-{n}', c) for n, c in (('magenta', (0.85, 0.06, 0.35)), ('teal', (0.02, 0.55, 0.55)), ('yellow', (1.0, 0.75, 0.05)), ('green', (0.1, 0.55, 0.12)), ('orange', (1.0, 0.32, 0.04)))]
    bones = [('body', (0, 0, 0), (0, 2, 0), None), ('cab', (0, -3.0, -1.4), (0, -2.0, -1.4), 'body'), ('shield', (0, 0, 0), (0, 1, 0), 'body'),
             ('can.1', (-2.9, 0, 0.6), (-2.9, 1, 0.6), 'body'), ('can.2', (2.9, 0, 0.6), (2.9, 1, 0.6), 'body'), ('nozzle', (0, 0, -2.2), (0, 1, -2.2), 'body')]
    a = K.rig('spray-rig', bones)
    # the paint tin: a mural drum with an orange lid and a hazard base, a tin's wire bail over the top, two shield lamps
    wrap_uv(K.cyl('drum', (0, 0, 0), 2.8, 3.4, mural, 'body', verts=20), 2)
    K.cyl('lid', (0, 0, 1.9), 3.0, 0.4, panel, 'body', verts=20, tile=3); K.cyl('lidtop', (0, 0, 2.2), 2.2, 0.3, steel, 'body', verts=16, tile=2)
    K.cyl('base', (0, 0, -1.9), 3.0, 0.4, haz, 'body', verts=20, tile=1.5)
    K.ring('bail', (0, 0, 1.9), 2.95, 0.1, steel, 'body', rot=(0, r(90), 0), seg=16, tseg=3)
    for s in (-1, 1): K.ball(f'lamp.{s}', (s * 1.2, -0.6, 2.5), (0.4, 0.4, 0.4), shield, 'body', seg=8, rings=5)
    # four fan outriggers on the diagonals, with Haji Lane bunting strung tip to tip
    tips = []
    for k, an in enumerate((r(45), r(135), r(225), r(315))):
        x, y = 4.0 * math.cos(an), 4.0 * math.sin(an); tips.append(Vector((x, y, 0.3)))
        K.box(f'outrigger.{k}', (x * 0.7, y * 0.7, -1.2), (0.4, 2.2, 0.3), dark, 'body', rot=(0, 0, math.atan2(-x, y)))
        K.ring(f'fanduct.{k}', (x, y, -1.2), 1.0, 0.2, panel, 'body', seg=12, tseg=3)
        K.decal(f'fan.{k}', (x, y, -1.15), 1.8, 1.8, fan, 'body', rot=(0, 0, r(25 * k)))
        K.cyl(f'bunting.post.{k}', (x, y, -0.45), 0.07, 1.5, steel, 'body', verts=5)
    for k in range(4):
        p0, p1 = tips[k], tips[(k + 1) % 4]; strut(f'bunting.line.{k}', p0, p1, 0.04, rope, 'body', verts=4)
        d = p1 - p0; yaw = math.atan2(d.y, d.x)
        for j in range(6):
            t = (j + 0.5) / 6; c = p0 + d * t; pennant(f'flag.{k}.{j}', tuple(c + Vector((0, 0, -0.32))), 0.38, flags[(k + j) % 5], 'body', yaw=yaw)
    # Kaki's cab on the front, under the lid
    dock = K.cab('cab', (0, -3.0, -1.4), w=2.8, h=2.4, d=1.8)
    # the spray cans: an orange one on the left arm, a lime one on the right, each with a white cap and a black nozzle
    for i, s, col in ((1, -1, orange), (2, 1, lime)):
        strut(f'canarm.{i}', (s * 2.6, 0, 0.6), (s * 3.6, 0, 0.6), 0.22, dark, f'can.{i}', verts=6)
        K.cyl(f'can.{i}', (s * 4.0, 0, 0.6), 0.6, 2.6, col, f'can.{i}', verts=12)
        K.ring(f'canband.{i}', (s * 4.0, 0, 0.2), 0.62, 0.1, steel, f'can.{i}', seg=12, tseg=3)
        K.ball(f'cancap.{i}', (s * 4.0, 0, 2.0), (0.55, 0.55, 0.45), white, f'can.{i}', seg=10, rings=5)
        K.box(f'cannozzle.{i}', (s * 4.0, -0.4, 2.3), (0.25, 0.4, 0.25), dark, f'can.{i}')
    # the belly nozzle (the red column comes out of it)
    K.cyl('nozzle', (0, 0, -2.6), 0.55, 1.0, steel, 'nozzle', verts=10); K.cyl('nozzle.tip', (0, 0, -3.2), 0.7, 0.3, haz, 'nozzle', verts=10, tile=1)
    # the shield cage: an equator hoop, two smaller hoops above and below, and eight ribs between them
    K.ring('hoop.mid', (0, 0, 0), SHIELD_R, 0.28, shield, 'shield', seg=28, tseg=4)
    for s in (-1, 1): K.ring(f'hoop.{s}', (0, 0, s * 3.0), SHIELD_R * 0.72, 0.22, shield, 'shield', seg=22, tseg=3)
    for k in range(8):
        an = r(22.5 + 45 * k); c, sn = math.cos(an), math.sin(an)
        for s in (-1, 1): strut(f'rib.{k}.{s}', (c * SHIELD_R, sn * SHIELD_R, 0), (c * SHIELD_R * 0.72, sn * SHIELD_R * 0.72, s * 3.0), 0.16, shield, 'shield', verts=5)
    m = K.skin(a, 'rig-spray'); K.stat('rig-spray', m)
    K.anchor(a, 'dock', 'cab', dock); K.anchor(a, 'muzzle', 'nozzle', (0, 0, -3.5))
    def SP(f, body=(0, 0, 0), loc=(0, 0, 0), cab=(0, 0, 0), cs=1.0, c1=(0, 0, 0), c2=(0, 0, 0), noz=(0, 0, 0), ns=1.0, sh=((0, 0, 0), (0, 0, 0), (1, 1, 1))):
        return (f, {'body': (body, loc, (1, 1, 1)), 'cab': (cab, (0, 0, 0), (cs, cs, cs)), 'can.1': (c1, (0, 0, 0), (1, 1, 1)), 'can.2': (c2, (0, 0, 0), (1, 1, 1)),
                    'nozzle': (noz, (0, 0, 0), (ns, ns, ns)), 'shield': sh})
    body = {'body', 'cab', 'can.1', 'can.2', 'nozzle'}
    shake = lambda k: (0, 18 if k % 2 else -18, 0)   # a can rattling (the "about to spray" rattle)
    table = [
        # dock: Kaki drops into the cab; the tin dips, the cans swing up, the lid lamps come on
        ('dock', [SP(1, cs=0.85, loc=(0, 0, -0.6), c1=(0, 40, 0), c2=(0, -40, 0)), SP(6, cs=1.12, cab=(-8, 0, 0), loc=(0, 0, -0.9), c1=(0, -15, 0), c2=(0, 15, 0)), SP(12, cab=(5, 0, 0), loc=(0, 0, 0.3), c1=(0, 8, 0), c2=(0, -8, 0)),
                  SP(20, c1=(0, -3, 0), c2=(0, 3, 0)), SP(30)], body),
        # idle: bobbing and turning a little, the cans swaying, the tin rocking
        ('idle', [SP(1, body=(0, 3, -6)), SP(13, loc=(0, 0, 0.35), body=(2, 0, 0), c1=(0, 8, 0), c2=(0, 8, 0)), SP(25, body=(0, -3, 6)), SP(37, loc=(0, 0, -0.35), body=(-2, 0, 0), c1=(0, -8, 0), c2=(0, -8, 0)), SP(49, body=(0, 3, -6))], body),
        ('move', [SP(1, body=(12, 4, 0), c1=(-14, 0, 0), c2=(-14, 0, 0)), SP(13, body=(14, -4, 0), loc=(0, 0, 0.3), c1=(-20, 0, 0), c2=(-20, 0, 0)), SP(25, body=(12, 4, 0), c1=(-14, 0, 0), c2=(-14, 0, 0))], body),
        # windup: the cans rattle hard and the nozzle swells and aims down, the tin rising; hold the last pose
        ('windup', [SP(1)] + [SP(1 + 3 * k, loc=(0, 0, 0.12 * k), c1=shake(k), c2=shake(k + 1), ns=1 + 0.05 * k, noz=(0, 0, 4 * k)) for k in range(1, 8)] + [SP(24, loc=(0, 0, 0.9), c1=shake(0), c2=shake(1), ns=1.4, noz=(0, 0, 30))], body),
        # attack: the spray: it shoves down, the nozzle juddering, the cans flung out
        ('attack', [SP(1, loc=(0, 0, 0.9), ns=1.4, noz=(0, 0, 30)), SP(4, loc=(0, 0, -0.6), ns=1.1, noz=(8, 0, 0), c1=(0, -30, 0), c2=(0, 30, 0)), SP(8, loc=(0, 0, -0.5), noz=(-8, 0, 0)),
                    SP(12, loc=(0, 0, -0.55), noz=(8, 0, 0), c1=(0, -20, 0), c2=(0, 20, 0)), SP(16, loc=(0, 0, -0.5), noz=(-8, 0, 0)), SP(28)], body),
        ('hurt', [SP(1), SP(3, body=(-10, 14, 8), cab=(-14, 0, 8), cs=1.08, c1=(0, 30, 0), c2=(0, 20, 0)), SP(9, body=(6, -8, -5), cab=(6, 0, -5), c1=(0, -14, 0), c2=(0, -20, 0)), SP(16, body=(-1, 3, 0)), SP(24)], body),
        # defeat: the shield shatters away, the cans droop, the tin keels over and sinks 6 m
        ('defeat', [SP(1), SP(6, body=(10, 14, 20), loc=(0, 0, -0.8), sh=((20, 30, 40), (0, 0, -1.0), (1.3, 1.3, 1.3)), c1=(0, 40, 0), c2=(0, -40, 0)),
                    SP(14, body=(24, 30, 60), loc=(0, 0, -2.5), sh=((40, 60, 80), (0, 0, -3.0), GONE), c1=(0, 70, 0), c2=(0, -70, 0), cab=(-14, 0, 0)),
                    SP(34, body=(40, 50, 110), loc=(1, 0, -5.5), sh=((40, 60, 80), (0, 0, -3.0), GONE), c1=(0, 85, 0), c2=(0, -85, 0), cab=(20, 0, 10)),
                    SP(48, body=(42, 52, 114), loc=(1, 0, -6), sh=((40, 60, 80), (0, 0, -3.0), GONE), c1=(0, 88, 0), c2=(0, -88, 0), cab=(22, 0, 10))], None),
        # swap-1: the shield changes colour: it flexes and spins half a turn (swap the material's colour at the middle)
        ('swap-1', [SP(1), SP(4, sh=((0, 0, 50), (0, 0, 0), (1.15, 1.15, 0.9))), SP(7, sh=((0, 0, 110), (0, 0, 0), (0.88, 0.88, 1.12))), SP(10, sh=((0, 0, 165), (0, 0, 0), (1.05, 1.05, 0.97))),
                    SP(13, sh=((0, 0, 180), (0, 0, 0), (1, 1, 1)))], {'shield'}),
    ]
    K.clips(a, table, linear=())
    K.export(os.path.join(K.OUT, 'rig-spray.glb'), {'weak': 'body', 'anchors': ['dock', 'muzzle'], 'shield': {'bone': 'shield', 'material': 'shield-glow', 'r': SHIELD_R, 'dora': '#ff9a3a', 'enzo': '#9be84a', 'swapAt': 0.25},
                                                    'tris': K.STATS['rig-spray']})

# ---- chapter 9: the vortex bottler (Jewel Changi). A SwarmCo bottling rig standing in the Rain Vortex's pool (r 10):
# four splayed legs carry a rim ring at 13 m, braced in the triangle grid of Jewel's glass roof, with Forest Valley ferns
# on it; the `funnel` on top (mouth r 5.6 at 16 m, wider than the falling column's r 4) swallows the vortex and feeds a
# giant water `bottle` standing in the pool under it. Origin at the pool's surface, in the middle. Six valves on the rim
# (`valve.1` to `valve.4` on the diagonals, used with help on; `valve.5` and `valve.6` on the sides, added with help
# off), each a big glowing handwheel on a tall stem above the funnel's lip; shut-i spins wheel i shut and pulls it down into its housing, out of sight.
# Kaki's cab hangs off the rim's front (blast it last). Anchors: dock, muzzle (the funnel's mouth, where the suction
# pulls to; the same point as `mouth`, kept so every rig has a muzzle).
POOL_R, RIM_Z, RIM_R, MOUTH_Z, MOUTH_R = 10.0, 13.0, 6.6, 16.0, 5.6
VALVES = [225, 315, 135, 45, 180, 0]   # degrees from +X, anticlockwise seen from above (the cab is at 270, the front)
def build_bottler():
    K.fresh(); panel, haz, steel, dark, rubber, glow, weak = K.swarm_kit()
    glass = K.tex('bottle-glass'); fern = K.flat('c-fern', (0.12, 0.5, 0.16)); water = K.flat('suck-glow', (0.35, 0.85, 1.0), 2.0)
    bones = [('frame', (0, 0, 0.5), (0, 2, 0.5), None), ('bottle', (0, 0, 0.3), (0, 1, 0.3), 'frame'), ('funnel', (0, 0, 10.6), (0, 1, 10.6), 'frame'),
             ('cab', (0, -RIM_R - 0.6, RIM_Z), (0, -RIM_R + 0.4, RIM_Z), 'frame')]
    vp = [(RIM_R * math.cos(r(d)), RIM_R * math.sin(r(d))) for d in VALVES]
    bones += [(f'valve.{i}', (x, y, RIM_Z + 1.3), (x, y + 1, RIM_Z + 1.3), 'frame') for i, (x, y) in enumerate(vp, 1)]
    a = K.rig('bottler-rig', bones)
    # the stand: four legs from foot pads in the pool up to the rim, the rim ring and a lower ring, braced in a triangle grid
    for k in range(4):
        an = r(45 + 90 * k); c, s = math.cos(an), math.sin(an)
        strut(f'leg.{k}', (c * 8.6, s * 8.6, 0.2), (c * RIM_R, s * RIM_R, RIM_Z), 0.42, panel, 'frame', verts=8)
        K.cyl(f'legpad.{k}', (c * 8.6, s * 8.6, 0.25), 1.0, 0.5, rubber, 'frame', verts=10)
        K.cyl(f'legband.{k}', (c * 8.0, s * 8.0, 3.0), 0.5, 0.6, haz, 'frame', rot=(0, 0, 0), verts=8)
    K.ring('rim', (0, 0, RIM_Z), RIM_R, 0.4, panel, 'frame', seg=24, tseg=4)
    K.ring('rim.low', (0, 0, RIM_Z - 1.6), RIM_R - 0.4, 0.18, steel, 'frame', seg=24, tseg=3)
    for k in range(12):   # the Jewel grid: zigzag struts between the two rings
        a0, a1 = r(k * 30), r(k * 30 + 15)
        strut(f'grid.{k}', (RIM_R * math.cos(a0), RIM_R * math.sin(a0), RIM_Z), ((RIM_R - 0.4) * math.cos(a1), (RIM_R - 0.4) * math.sin(a1), RIM_Z - 1.6), 0.1, steel, 'frame', verts=4)
        strut(f'grid.{k}.b', ((RIM_R - 0.4) * math.cos(a1), (RIM_R - 0.4) * math.sin(a1), RIM_Z - 1.6), (RIM_R * math.cos(a0 + r(30)), RIM_R * math.sin(a0 + r(30)), RIM_Z), 0.1, steel, 'frame', verts=4)
    for k, d in enumerate((270 + 30, 270 - 30, 90 + 25, 90 - 25)):
        K.ball(f'fern.{k}', (RIM_R * math.cos(r(d)), RIM_R * math.sin(r(d)), RIM_Z + 0.7), (0.9, 0.9, 0.6), fern, 'frame', seg=8, rings=4)
    # the valves: a pipe from the funnel out to a dark housing on the rim, and the glowing handwheel on its stem above
    for i, ((x, y), d) in enumerate(zip(vp, VALVES), 1):
        c, s = math.cos(r(d)), math.sin(r(d))
        strut(f'pipe.{i}', (c * 3.6, s * 3.6, RIM_Z + 0.6), (c * RIM_R, s * RIM_R, RIM_Z + 0.6), 0.32, steel, 'frame', verts=8)
        K.box(f'housing.{i}', (x, y, RIM_Z + 0.6), (2.2, 2.2, 1.4), dark, 'frame', rot=(0, 0, r(d)), bevel=0.1, seg=1)
        K.cyl(f'stem.{i}', (x, y, RIM_Z + 2.45), 0.2, 2.3, steel, f'valve.{i}', verts=6)
        K.ring(f'collar.{i}', (x, y, RIM_Z + 2.0), 0.5, 0.16, weak, f'valve.{i}', seg=10, tseg=3)
        K.ring(f'wheel.{i}', (x, y, RIM_Z + 3.6), 1.25, 0.2, weak, f'valve.{i}', seg=14, tseg=3)
        for k in range(2): K.box(f'spoke.{i}.{k}', (x, y, RIM_Z + 3.6), (2.5, 0.16, 0.14), dark, f'valve.{i}', rot=(0, 0, r(d + 90 * k)))
        K.cyl(f'hub.{i}', (x, y, RIM_Z + 3.65), 0.3, 0.35, dark, f'valve.{i}', verts=6)
    # the funnel: an open orange cone (walls both sides) with a hazard lip and a glowing water ring inside its throat
    band('funnel', (0, 0, (10.6 + MOUTH_Z) / 2), 1.3, MOUTH_R, MOUTH_Z - 10.6, panel, 'funnel', verts=20, rep=4, thick=0.25)
    K.ring('lip', (0, 0, MOUTH_Z), MOUTH_R + 0.1, 0.3, haz, 'funnel', seg=24, tseg=3)
    K.ring('throat', (0, 0, 12.0), 2.3, 0.2, water, 'funnel', seg=14, tseg=3)
    for k in range(4): K.box(f'vane.{k}', (0, 0, 13.6), (MOUTH_R * 1.1, 0.12, 0.3), dark, 'funnel', rot=(r(-18), 0, r(45 * k)))
    # the bottle: a giant water bottle on a cradle in the pool, a SwarmCo label round its middle, a neck into the funnel
    K.cyl('cradle', (0, 0, 0.5), 4.1, 0.8, dark, 'bottle', verts=16)
    wrap_uv(K.cyl('bottle', (0, 0, 4.9), 3.8, 8.0, glass, 'bottle', verts=20), 3)
    wrap_uv(K.cyl('shoulder', (0, 0, 9.7), 3.8, 1.6, glass, 'bottle', verts=20, r2=1.4), 3)
    K.cyl('neck', (0, 0, 10.8), 1.4, 0.8, glass, 'bottle', verts=12)
    K.cyl('label', (0, 0, 5.2), 3.86, 2.2, panel, 'bottle', verts=20, tile=3)
    for z in (4.0, 6.4): K.ring(f'labelband.{z}', (0, 0, z), 3.88, 0.1, haz, 'bottle', seg=16, tseg=3)
    # Kaki's cab on a bracket off the rim's front
    K.box('bracket', (0, -RIM_R - 0.2, RIM_Z - 0.2), (2.2, 1.6, 0.4), dark, 'frame')
    dock = K.cab('cab', (0, -RIM_R - 1.4, RIM_Z - 0.3), w=3.2, h=2.6, d=2.0)
    m = K.skin(a, 'rig-bottler'); K.stat('rig-bottler', m)
    K.anchor(a, 'dock', 'cab', dock); K.anchor(a, 'muzzle', 'funnel', (0, 0, MOUTH_Z)); K.anchor(a, 'mouth', 'funnel', (0, 0, MOUTH_Z))
    def BT(f, frame=(0, 0, 0), loc=(0, 0, 0), bot=(0, 0, 0), bs=(1, 1, 1), fun=(0, 0, 0), fl=(0, 0, 0), fs=1.0, cab=(0, 0, 0), cs=1.0, valves=None, shut=False):
        p = {'frame': (frame, loc, (1, 1, 1)), 'bottle': (bot, (0, 0, 0), bs), 'funnel': (fun, fl, (fs, fs, 1)), 'cab': (cab, (0, 0, 0), (cs, cs, cs))}
        for i in range(1, 7): p[f'valve.{i}'] = (valves or {}).get(i, ((0, 0, 720), (0, 0, -0.3), GONE) if shut else ((0, 0, 0), (0, 0, 0), (1, 1, 1)))
        return (f, p)
    body = {'frame', 'bottle', 'funnel', 'cab'}
    table = [
        # dock: Kaki drops into the cab; the stand shudders, the funnel starts to turn and the bottle gulps
        ('dock', [BT(1, cs=0.85, loc=(0, 0, -0.3)), BT(6, cs=1.12, cab=(-8, 0, 0), frame=(1.5, 0, 0)), BT(12, cab=(5, 0, 0), fun=(0, 0, 60), bs=(1.04, 1.04, 0.97)), BT(20, fun=(0, 0, 150), frame=(-1, 0, 0)), BT(30, fun=(0, 0, 240))], body),
        # idle: the funnel turns, slurping; the bottle swells a little with each gulp, the cab bobs
        ('idle', [BT(1), BT(13, fun=(0, 0, 90), fs=1.04, bs=(1.03, 1.03, 0.99), cab=(3, 0, 0)), BT(25, fun=(0, 0, 180)), BT(37, fun=(0, 0, 270), fs=1.04, bs=(1.03, 1.03, 0.99), cab=(-3, 0, 0)), BT(49, fun=(0, 0, 360))], body),
        # windup: the funnel spins up and flares, the stand braces down (the pull is about to get strong); hold the last pose
        ('windup', [BT(1), BT(12, fun=(0, 0, 240), fs=1.12, loc=(0, 0, -0.3), cab=(-6, 0, 0)), BT(24, fun=(0, 0, 600), fs=1.2, loc=(0, 0, -0.4), cab=(-8, 0, 0), bs=(1.02, 1.02, 1.0))], body),
        # attack: the big gulp: the funnel whirls and sucks in, the bottle bulges and the stand rattles
        ('attack', [BT(1, fun=(0, 0, 0), fs=1.2, loc=(0, 0, -0.4)), BT(5, fun=(0, 0, 300), fs=0.92, fl=(0, 0, -0.4), bs=(1.08, 1.08, 0.95), frame=(1, 1, 0)), BT(9, fun=(0, 0, 560), fs=1.08, frame=(-1, -1, 0), bs=(1.05, 1.05, 0.97)),
                    BT(14, fun=(0, 0, 820), frame=(0.5, 0.5, 0)), BT(24, fun=(0, 0, 1080))], body),
        # hurt: the stand lurches, the funnel wobbles, the cab flinches
        ('hurt', [BT(1), BT(3, frame=(-2, 3, 0), fun=(8, -6, 20), cab=(-14, 0, 8), cs=1.08, bs=(0.96, 0.96, 1.04)), BT(9, frame=(1.5, -2, 0), fun=(-5, 4, 40), cab=(6, 0, -5)), BT(16, frame=(-0.5, 0.5, 0), fun=(0, 0, 50)), BT(24, fun=(0, 0, 60))], body),
        # defeat: every valve is shut; the funnel tips off and splashes down, the bottle keels over in the pool (the Vortex pours again)
        ('defeat', [BT(1, shut=True), BT(10, shut=True, fun=(25, 10, 40), fl=(1.5, 0.5, -1.0), bot=(4, 6, 0), cab=(-16, 0, 0), frame=(1, 2, 0)),
                    BT(28, shut=True, fun=(70, 30, 80), fl=(5, 2, -6.5), bot=(10, 30, 0), cab=(24, 0, 10), frame=(2, 5, 0), loc=(0, 0, -0.6)),
                    BT(48, shut=True, fun=(78, 32, 84), fl=(5.5, 2, -7), bot=(12, 34, 0), cab=(26, 0, 12), frame=(2, 5, 0), loc=(0, 0, -0.7))], None),
    ]
    for i in range(1, 7):
        # shut-i: handwheel i spins two turns shut and is pulled down into its housing, glow and all (it stays gone at the last frame)
        table.append((f'shut-{i}', [BT(1), BT(4, valves={i: ((0, 0, 120), (0, 0, 0.15), (1.1, 1.1, 1.1))}), BT(12, valves={i: ((0, 0, 420), (0, 0, 0), (1, 1, 1))}),
                                    BT(19, valves={i: ((0, 0, 660), (0, 0, -0.2), (0.45, 0.45, 0.45))}), BT(24, valves={i: ((0, 0, 720), (0, 0, -0.3), GONE)})], {f'valve.{i}'}))
    K.clips(a, table, linear=('idle',))
    K.export(os.path.join(K.OUT, 'rig-bottler.glb'), {'weak': [f'valve.{i}' for i in range(1, 7)] + ['cab'], 'anchors': ['dock', 'muzzle', 'mouth'], 'valves': {'helpOn': [1, 2, 3, 4], 'helpOff': [1, 2, 3, 4, 5, 6]},
                                                      'vortex': {'poolR': POOL_R, 'columnR': 4, 'mouthR': MOUTH_R, 'mouthZ': MOUTH_Z}, 'tris': K.STATS['rig-bottler']})

# ======================= review sheets =======================
# K1's sheet (the rest views and every clip at eight frames, toon-shaded with an outline), and a close-up of each part
# clip, since a pod, a bulb or a valve barely moves at the whole rig's scale.
SHEETS = {'rig-lifter': (30, (0, 0, -4)), 'rig-ribbon': (40, (0, 0, 14)), 'rig-spray': (16, (0, 0, 0)), 'rig-bottler': (26, (0, 0, 8))}
CLOSE = {'rig-lifter': [('pop-1', 11, (-7, -7, 0)), ('pop-5', 11, (-11, 0, 0)), ('drop-1', 16, (0, 0, -5))],
         'rig-ribbon': [('ping-1', 9, (-2.75, 0.6, 30)), ('ping-2', 9, (2.75, 0.6, 30)), ('unwrap-1', 20, (0, 0, 5)), ('unwrap-3', 16, (0, 0, 14))],
         'rig-spray': [('swap-1', 14, (0, 0, 0))], 'rig-bottler': [('shut-1', 8, (-4.67, -4.67, 15.5)), ('shut-5', 8, (-6.6, 0, 15.5))]}
def closeup(file, outdir, shots):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=file); K.toonify(); sc, cam = K.stage()
    name = os.path.basename(file)[:-4]; a = [o for o in sc.objects if o.type == 'ARMATURE'][0]
    for t in list(a.animation_data.nla_tracks): a.animation_data.nla_tracks.remove(t)
    a.animation_data.action = None; sc.frame_set(1); K.aim(cam, 'quarter', shots[0][1], shots[0][2]); sc.render.filepath = f'{outdir}/{name}-rest-quarter.png'; bpy.ops.render.render(write_still=True)
    for clip, size, mid in shots:
        act = bpy.data.actions[clip]
        for b in a.pose.bones: b.location = (0, 0, 0); b.rotation_quaternion = (1, 0, 0, 0); b.scale = (1, 1, 1)
        a.animation_data.action = act
        if hasattr(a.animation_data, 'action_slot') and act.slots: a.animation_data.action_slot = act.slots[0]
        K.aim(cam, 'quarter', size, mid); s, e = act.frame_range
        for k in range(8):
            f = s + (e - s) * k / 7; sc.frame_set(int(f), subframe=f - int(f)); sc.render.filepath = f'{outdir}/{name}-{clip}-{k}.png'; bpy.ops.render.render(write_still=True)

# ======================= main =======================
BUILDS = {'lifter': build_lifter, 'ribbon': build_ribbon, 'spray': build_spray, 'bottler': build_bottler}
if __name__ == '__main__':
    os.makedirs(K.OUT, exist_ok=True)
    if not SHEET:
        for k, fn in BUILDS.items():
            if k in ONLY: fn()
        print('STATS', json.dumps(K.STATS))
    else:
        os.makedirs(SHEET, exist_ok=True); os.makedirs(os.path.join(SHEET, 'close'), exist_ok=True)
        for k in BUILDS:
            f = f'rig-{k}'; p = os.path.join(K.OUT, f + '.glb')
            if k in ONLY and os.path.exists(p):
                K.sheet(p, SHEET, *SHEETS[f])
                if f in CLOSE: closeup(p, os.path.join(SHEET, 'close'), CLOSE[f])
