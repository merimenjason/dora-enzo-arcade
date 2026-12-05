# Skyline Guardians, suit upgrades: renders the suit parts on the heroes for checking, from the exported glbs (not the source
# objects), attached to the hero bones the way the scene will attach them.
#   blender -b -P art/blender/skyline_suit_sheets.py -- --who dora --out <dir> [--clips] [--only tractor,full]
# Writes <dir>/<who>-<config>-<view>.png for every configuration (base, each tier of each slot, full) and view:
#   chase  - the game's own chase camera (62 deg vertical, 9 m back and 3.2 m up at hero scale 2.3), 1280 x 720, cropped
#            to the hero at true size: what the player sees;
#   close  - the same direction from a third of the distance;
#   front  - front three-quarter.
# With --paint it renders the full suit in each paint job (close and front). With --clips it renders the full suit in sk-hover, sk-fly, sk-boost, sk-blast, sk-strafe-l, sk-carry and the four power clips instead (three frames each, close and front).
# The fan pack is rebuilt here from the numbers in lib/skyline-scene.ts fig(), so the base matches the game.
import bpy, sys, os, math
from mathutils import Vector, Matrix
from bpy_extras.object_utils import world_to_camera_view
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def arg(n, d=None): return argv[argv.index(n) + 1] if n in argv else d
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
ART = os.path.join(ROOT, 'public', 'art', 'skyline'); SUIT = os.path.join(ART, 'suit')
WHO = arg('--who', 'dora'); OUT = arg('--out'); CLIPS = '--clips' in argv; PAINT = '--paint' in argv; os.makedirs(OUT, exist_ok=True)
TRIM = {'dora': 0xff9a3a, 'enzo': 0x9be84a}[WHO]
def rgb(h): return tuple(((h >> s) & 255) / 255 for s in (16, 8, 0))
def lin(c): return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)
bpy.ops.wm.read_factory_settings(use_empty=True); C = bpy.context; SC = C.scene

bpy.ops.import_scene.gltf(filepath=os.path.join(ART, f'{WHO}-v2.glb'))
for o in list(SC.objects):
    if o.name.startswith('Icosphere') or o.name == 'world': bpy.data.objects.remove(o)
ARM = next(o for o in SC.objects if o.type == 'ARMATURE'); ARM.data.pose_position = 'REST'; C.view_layer.update()
_before = set(SC.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(SUIT, f'clips-{WHO}.glb'))  # the four power clips (skyline_suit_clips.py)
for a in bpy.data.actions: a.use_fake_user = True
for o in set(SC.objects) - _before: bpy.data.objects.remove(o)
SLOTS = ['thrusters', 'armour', 'cells', 'shield', 'tractor', 'pods', 'dash']
PARTS = {}
for sl in SLOTS:
    before = set(SC.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(SUIT, f'suit-{sl}.glb'))
    for o in set(SC.objects) - before:
        assert '.' not in o.name, o.name
        PARTS[o.name] = o

# materials as the scene binds them: suit-* to suit/<name>.webp, trim to the hero's trim colour, glow unlit
IMG = {}
def tex(path):
    if path not in IMG: IMG[path] = bpy.data.images.load(path)
    return IMG[path]
def setmat(m):
    base = m.name.split('.')[0]; nt = m.node_tree; b = nt.nodes.get('Principled BSDF')
    if not b: return
    if base.startswith('suit-'):
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = tex(os.path.join(SUIT, base + '.webp')); nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
    elif base == 'trim': b.inputs['Base Color'].default_value = (*lin(rgb(TRIM)), 1)
    elif base.startswith('glow'):
        col = b.inputs['Base Color'].default_value[:]; b.inputs['Emission Color'].default_value = col; b.inputs['Emission Strength'].default_value = 1.2
for o in PARTS.values():
    if o.type == 'MESH':
        for s in o.material_slots: setmat(s.material)

def to_bone(o, bone):
    mw = o.matrix_world.copy(); o.parent = ARM; o.parent_type = 'BONE'; o.parent_bone = bone; C.view_layer.update(); o.matrix_world = mw
for n, o in PARTS.items(): to_bone(o, o['bone'])

# the scene's fan pack (three.js numbers turned into Blender's frame: (x, y, z) three -> (x, -z, y) here)
def mat(name, col=None, img=None, alpha=False, offset=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    if col: b.inputs['Base Color'].default_value = (*lin(rgb(col)), 1)
    if img:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = tex(img); nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
        if offset:
            mp = nt.nodes.new('ShaderNodeMapping'); tc = nt.nodes.new('ShaderNodeTexCoord'); mp.inputs['Location'].default_value = offset; nt.links.new(tc.outputs['UV'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], t.inputs['Vector'])
        if alpha: nt.links.new(t.outputs['Alpha'], b.inputs['Alpha'])
    return m
skin = os.path.join(ART, f'panel-{WHO}.webp')
PACK = {}
def add(name, prim, loc, mt, **kw):
    getattr(bpy.ops.mesh, prim)(location=loc, **kw); o = C.active_object; o.name = name; o.data.materials.append(mt); to_bone(o, 'body'); PACK[name] = o; return o
# PACK in lib/skyline-suits.ts: a canister either side of the spine (the tail free between them), a dark pad holding each
# to the back, a fan ring on top
top = mat('pack-top', img=skin, offset=(0, -0.32, 0)); dark = mat('dark', 0x34404a); panel = mat('panel', img=skin); fanm = mat('fan', img=os.path.join(ART, 'fan.webp'), alpha=True)
for s in (-1, 1):
    add(f'pack-can{s}', 'primitive_cylinder_add', (s * 0.143, 0.143, 0.35), top, radius=0.032, depth=0.12, vertices=20)
    a = add(f'pack-pad{s}', 'primitive_cube_add', (s * 0.134, 0.09, 0.35), dark); a.scale = (0.01, 0.02, 0.05)
    r = add(f'pack-ring{s}', 'primitive_cylinder_add', (s * 0.143, 0.143, 0.417), panel, radius=0.036, depth=0.016, vertices=20, end_fill_type='NOTHING')
    f = add(f'pack-fan{s}', 'primitive_circle_add', (s * 0.143, 0.143, 0.424), fanm, radius=0.031, vertices=20, fill_type='NGON')
    r.data.polygons.foreach_set('use_smooth', [True] * len(r.data.polygons))

# ----------------------------------------------------------------------------------------------------- configurations
# cumulative tiers: a slot at tier n shows its parts of tiers 1..n
def parts_for(cfg):
    on = set()
    for n, o in PARTS.items():
        if o.type != 'MESH': continue
        if o['tier'] <= cfg.get(o['slot'], 0): on.add(n)
    return on
FULL = {'thrusters': 3, 'armour': 2, 'cells': 2, 'shield': 1, 'tractor': 1, 'pods': 1, 'dash': 1}
CONFIGS = [('base', {}), ('thrusters-1', {'thrusters': 1}), ('thrusters-2', {'thrusters': 2}), ('thrusters-3', {'thrusters': 3}),
           ('armour-1', {'armour': 1}), ('armour-2', {'armour': 2}), ('cells-1', {'cells': 1}), ('cells-2', {'cells': 2}),
           ('shield', {'shield': 1}), ('tractor', {'tractor': 1}), ('pods', {'pods': 1}), ('dash', {'dash': 1}), ('full', FULL)]
def apply(cfg):
    on = parts_for(cfg)
    for n, o in PARTS.items():
        if o.type == 'MESH': o.hide_render = n not in on
    big = cfg.get('thrusters', 0) >= 1  # the scene hides its own rings under the new ducts and scales the fans 1.25
    for n, o in PACK.items():
        if n.startswith('pack-ring'): o.hide_render = big
        if n.startswith('pack-fan'): o.scale = (1.25,) * 3 if big else (1,) * 3

# ----------------------------------------------------------------------------------------------------- render setup
SC.render.engine = 'BLENDER_EEVEE'; SC.view_settings.view_transform = 'Standard'; SC.render.film_transparent = False
wd = bpy.data.worlds.new('w'); wd.use_nodes = True; bg = wd.node_tree.nodes['Background']; bg.inputs[0].default_value = (*lin(rgb(0x8fcdf0)), 1); bg.inputs[1].default_value = 0.8; SC.world = wd
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 4.5; sun.rotation_euler = (math.radians(40), 0, math.radians(150)); SC.collection.objects.link(sun)
SC.render.use_freestyle = True; SC.render.line_thickness = 1.0
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); SC.collection.objects.link(cam); SC.camera = cam
cam.data.sensor_fit = 'VERTICAL'; cam.data.angle = math.radians(62); cam.data.clip_start = 0.05
def look(pos, tgt): cam.location = pos; cam.rotation_euler = (Vector(tgt) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
CHASE = (Vector((0, 3.91, 1.83)), Vector((0, -3.48, 0.96)))
def render(path, view, crop_px=None):
    if view == 'chase':
        SC.render.resolution_x, SC.render.resolution_y = 1280, 720; look(*CHASE); C.view_layer.update()
        c = world_to_camera_view(SC, cam, Vector((0, 0, 0.55))); half = 110 / 720  # a 220 px square round the hero
        SC.render.use_border = True; SC.render.use_crop_to_border = True
        SC.render.border_min_x, SC.render.border_max_x = c.x - half * 720 / 1280, c.x + half * 720 / 1280; SC.render.border_min_y, SC.render.border_max_y = c.y - half, c.y + half
    else:
        SC.render.use_border = False; SC.render.resolution_x, SC.render.resolution_y = 480, 480
        cam.data.angle = math.radians(30)
        if view == 'close': look(Vector((0, 2.6, 1.6)) * 0.95, Vector((0, 0, 0.5)))
        elif view == 'side': look(Vector((3.0, 0.15, 0.75)), Vector((0, 0, 0.5)))
        else: look(Vector((1.7, -2.5, 1.05)), Vector((0, 0, 0.5)))
    SC.render.filepath = path; bpy.ops.render.render(write_still=True); cam.data.angle = math.radians(62)

def pose(clip, frame):
    ad = ARM.animation_data or ARM.animation_data_create()
    if clip is None: ARM.data.pose_position = 'REST'; return
    ARM.data.pose_position = 'POSE'; act = bpy.data.actions[clip]; ad.action = act
    if getattr(act, 'slots', None) and len(act.slots): ad.action_slot = act.slots[0]
    f0, f1 = act.frame_range; SC.frame_set(int(f0 + (f1 - f0) * frame))

def paint(job):  # swap every teal skin (hero texture, part skins, pack skin) for the paint job's recolour, as the scene would
    suf = '' if job == 'stock' else '-' + job
    for im in list(IMG.values()) + [i for i in bpy.data.images if i.name not in [x.name for x in IMG.values()]]:
        if im.get('orig') is None: im['orig'] = im.filepath_raw if im.filepath_raw else ''
    for m in bpy.data.materials:
        if not m.node_tree: continue
        for n in m.node_tree.nodes:
            if n.type != 'TEX_IMAGE' or not n.image: continue
            if 'key' not in n: n['key'] = os.path.basename(n.image.filepath_raw) if n.image.filepath_raw else 'hero'
            k = n['key']
            if k == 'hero': n.image = tex(os.path.join(SUIT, f'paint-{job}-{WHO}.webp')) if job != 'stock' else n.image if 'stock' not in IMG else IMG['stock']
            elif k.startswith(('suit-panel', 'suit-fin', 'suit-dish', 'suit-cell', 'panel-')):
                base = k.split('.webp')[0]; d = SUIT if base.startswith('suit-') else ART
                n.image = tex(os.path.join(SUIT if suf else d, base + suf + '.webp'))
if PAINT:
    for m in bpy.data.materials:  # remember the hero's own baked image
        if m.node_tree:
            for n in m.node_tree.nodes:
                if n.type == 'TEX_IMAGE' and n.image and not n.image.filepath_raw: IMG['stock'] = n.image
    apply(FULL); pose('sk-hover', 0.0)
    for job in ('stock', 'chilli', 'peranakan', 'safari'):
        paint(job)
        for v in ('close', 'front'): render(os.path.join(OUT, f'{WHO}-paint-{job}-{v}.png'), v)
elif not CLIPS:
    only = arg('--only', '').split(',') if arg('--only') else None  # --only tractor,full renders just those
    for name, cfg in CONFIGS:
        if only and name not in only: continue
        apply(cfg); pose('sk-hover', 0.0)
        for v in ('chase', 'close', 'front'): render(os.path.join(OUT, f'{WHO}-{name}-{v}.png'), v)
else:
    apply({} if '--bare' in argv else FULL)  # --bare: the clips without the suit, to see the limbs move
    for clip in (arg('--only').split(',') if arg('--only') else ('sk-hover', 'sk-fly', 'sk-boost', 'sk-blast', 'sk-strafe-l', 'sk-carry', 'sk-shield', 'sk-tractor', 'sk-rockets', 'sk-dash')):
        for k, fr in enumerate((0.0, 0.35, 0.7)):
            pose(clip, fr)
            for v in ('close', 'front', 'side'): render(os.path.join(OUT, f'{WHO}-clip-{clip}-{k}-{v}.png'), v)
    pose('sk-fly', 0.35)  # the pose seen most, at true size from the chase camera
    render(os.path.join(OUT, f'{WHO}-full-fly-chase.png'), 'chase')
print('SHEETS_DONE')
