# Skyline Guardians' SwarmCo machines: the satay-thief delivery drone and the crane-mech boss, rigged, one clip per state.
#   blender -b -P art/blender/skyline_swarm.py -- --tex <dir> --out <dir>
# <dir> for --tex holds the Codex paintings as PNGs (drone-shell, drone-eye, fan, mech-metal, hazard, mech-face, lattice,
# steel); writes drone.glb and mech.glb to --out (public/art/skyline). Built like squall_crow.py: every part is a mesh
# moving rigidly with one bone, joined into one skinned mesh per machine. Fronts face -Y (+Z in three.js after export).
#
# Drone (1.7 m rotor to rotor): bones root, body, rotor.FL/FR/BL/BR (each spins about Z), claw (the satay basket).
#   Clips (24 fps): idle, move, windup, attack, hurt, defeat. The game draws the satay in the basket.
# Crane-mech (34 m from the water to the top of the boom, origin at the waterline): bones root, torso, cab, boom.R, jib.R,
#   hook, arm.L, fist.L, leg.L, leg.R. The cab's painted face is the weak point the game lights up.
#   Clips: rise, idle, move, windup-slam, slam, windup-launch, launch, windup-sweep, sweep, hurt, defeat.
import bpy, sys, math, argparse, os
from mathutils import Vector, Euler

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
ap = argparse.ArgumentParser(); ap.add_argument('--tex', required=True); ap.add_argument('--out', required=True); args = ap.parse_args(argv)
r = math.radians

def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.scene.render.fps = 24

mats = {}
def tex(name, alpha=False):
    """a material painted with one of the Codex textures"""
    if name in mats: return mats[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    im = nt.nodes.new('ShaderNodeTexImage'); im.image = bpy.data.images.load(os.path.join(args.tex, name + '.png')); im.image.scale(512, 512 * im.image.size[1] // im.image.size[0])
    nt.links.new(im.outputs['Color'], b.inputs['Base Color']); b.inputs['Roughness'].default_value = 0.7
    if alpha: nt.links.new(im.outputs['Alpha'], b.inputs['Alpha']); m.blend_method = 'CLIP' if hasattr(m, 'blend_method') else None
    mats[name] = m; return m
def flat(name, rgb, emit=0.0):
    if name in mats: return mats[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = 0.6
    if emit: b.inputs['Emission Color'].default_value = (*rgb, 1); b.inputs['Emission Strength'].default_value = emit
    mats[name] = m; return m

PARTS = []
def done(o, m, bname, tile=None):
    o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth = False
    if tile:  # repeat the texture by size: one tile per `tile` metres
        bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.cube_project(cube_size=tile); bpy.ops.object.mode_set(mode='OBJECT'); o.select_set(False)
    PARTS.append((o, bname)); return o
def box(name, c, size, m, bname, tile=None, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=c, rotation=rot); o = bpy.context.object; o.name = name; o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True); return done(o, m, bname, tile)
def cyl(name, c, rad, depth, m, bname, rot=(0, 0, 0), tile=None, verts=16, r2=None):
    if r2 is None: bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=rad, depth=depth, location=c, rotation=rot)
    else: bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=rad, radius2=r2, depth=depth, location=c, rotation=rot)
    o = bpy.context.object; o.name = name; return done(o, m, bname, tile)
def ball(name, c, size, m, bname, tile=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=1, location=c); o = bpy.context.object; o.name = name; o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); o = done(o, m, bname, tile)
    for p in o.data.polygons: p.use_smooth = True
    return o
def decal(name, c, w, h, m, bname, rot=(r(90), 0, 0)):
    """a painted picture on a flat card (UVs 0..1), facing -Y by default"""
    bpy.ops.mesh.primitive_plane_add(size=1, location=c, rotation=rot); o = bpy.context.object; o.name = name; o.scale = (w, h, 1)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True); return done(o, m, bname)

def rig(name, bones):
    """bones: [(name, head, tail, parent)]; root first"""
    bpy.ops.object.armature_add(location=(0, 0, 0)); a = bpy.context.object; a.name = name
    bpy.ops.object.mode_set(mode='EDIT'); eb = a.data.edit_bones; root = eb[0]
    root.name = bones[0][0]; root.head = bones[0][1]; root.tail = bones[0][2]
    for n, h, t, p in bones[1:]: b = eb.new(n); b.head = h; b.tail = t; b.parent = eb[p]
    bpy.ops.object.mode_set(mode='OBJECT'); return a
def skin(a, mesh_name):
    """join the parts into one mesh, every vertex fully on its part's bone"""
    for o, bn in PARTS:
        g = o.vertex_groups.new(name=bn); g.add(list(range(len(o.data.vertices))), 1.0, 'REPLACE')
    bpy.ops.object.select_all(action='DESELECT')
    for o, _ in PARTS: o.select_set(True)
    bpy.context.view_layer.objects.active = PARTS[0][0]; bpy.ops.object.join(); m = bpy.context.object; m.name = mesh_name
    m.parent = a; mod = m.modifiers.new('rig', 'ARMATURE'); mod.object = a; PARTS.clear(); return m
def clips(a, table, keys):
    pb = a.pose.bones
    for b in pb: b.rotation_mode = 'XYZ'
    a.animation_data_create()
    for name, frames in table:
        act = bpy.data.actions.new(name); a.animation_data.action = act
        for f, poses in frames:
            for p in pb:
                rot, loc, scl = poses.get(p.name, ((0, 0, 0), (0, 0, 0), (1, 1, 1)))
                p.rotation_euler = Euler(tuple(r(v) for v in rot)); p.location = Vector(loc); p.scale = Vector(scl)
                for path in ('rotation_euler', 'location', 'scale'): p.keyframe_insert(path, frame=f - frames[0][0])
        if keys.get(name) == 'linear':
            for fc in (act.fcurves if hasattr(act, 'fcurves') else []):
                for k in fc.keyframe_points: k.interpolation = 'LINEAR'
        act.use_fake_user = True; trk = a.animation_data.nla_tracks.new(); trk.name = name; trk.strips.new(name, 0, act); a.animation_data.action = None
def export(path):
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_animations=True, export_nla_strips=True, export_force_sampling=True, export_apply=False, export_image_format='WEBP')
    print('WROTE', path)
def P(**kw):
    """a pose: bone=(rot) or bone=(rot, loc) or bone=(rot, loc, scale), names with _ for ."""
    out = {}
    for k, v in kw.items():
        n = k.replace('_', '.'); v = v if isinstance(v[0], tuple) else (v,)
        out[n] = (v[0], v[1] if len(v) > 1 else (0, 0, 0), v[2] if len(v) > 2 else (1, 1, 1))
    return out

# ======================= the drone =======================
fresh()
shell, metal, haz, eye, fan = tex('drone-shell'), tex('mech-metal'), tex('hazard'), tex('drone-eye', True), tex('fan', True)
dark = flat('drone-dark', (0.08, 0.08, 0.1)); glow = flat('drone-glow', (1.0, 0.15, 0.3), 2.0)
R = [('FL', -0.62, -0.62), ('FR', 0.62, -0.62), ('BL', -0.62, 0.62), ('BR', 0.62, 0.62)]
a = rig('drone-rig', [('root', (0, 0, 0), (0, 0.2, 0), None), ('body', (0, 0, 0), (0, 0, 0.3), 'root'), ('claw', (0, 0, -0.18), (0, 0, -0.5), 'body')]
        + [(f'rotor.{n}', (x, y, 0.16), (x, y, 0.36), 'body') for n, x, y in R])
box('hull', (0, 0, 0), (0.62, 0.7, 0.34), shell, 'body', tile=0.7)
box('lid', (0, 0.02, 0.2), (0.5, 0.56, 0.08), haz, 'body', tile=0.6)
decal('eye', (0, -0.356, 0.0), 0.3, 0.3, eye, 'body')
for n, x, y in R:
    box(f'arm.{n}', (x / 2, y / 2, 0.08), (0.08, math.hypot(x, y), 0.06), dark, 'body', rot=(0, 0, math.atan2(-x, y)))
    cyl(f'motor.{n}', (x, y, 0.13), 0.07, 0.1, dark, 'body')
    cyl(f'guard.{n}', (x, y, 0.16), 0.36, 0.035, shell, 'body', verts=20, tile=0.4)
    decal(f'fan.{n}', (x, y, 0.185), 0.62, 0.62, fan, f'rotor.{n}', rot=(0, 0, 0))
for s in (-1, 1): box(f'claw.{s}', (s * 0.2, 0, -0.32), (0.05, 0.4, 0.26), dark, 'claw')
box('basket', (0, 0, -0.42), (0.44, 0.38, 0.12), metal, 'claw', tile=0.5)
skin(a, 'drone')
def D(frame, rotk, body=(0, 0, 0), lift=0.0, claw=(0, 0, 0), cs=1.0):
    p = {'body': (body, (0, 0, 0), (1, 1, 1)), 'root': ((0, 0, 0), (0, 0, lift), (1, 1, 1)), 'claw': (claw, (0, 0, 0), (1, 1, 1))}
    for n, _, _ in R: p[f'rotor.{n}'] = ((0, rotk * (1 if n in ('FL', 'BR') else -1), 0), (0, 0, 0), (cs, cs, cs))
    return (frame, p)
clips(a, [
    # idle: hovering in place, a slow bob, rotors turning steadily
    ('idle', [D(1, 0, lift=0), D(7, 180, lift=0.05, body=(2, 0, 2)), D(13, 360, lift=0, body=(0, 0, 0)), D(19, 540, lift=-0.05, body=(-2, 0, -2)), D(25, 720)]),
    # move: nose down, flying off with the basket swinging behind, rotors fast
    ('move', [D(1, 0, body=(-18, 0, 0), claw=(14, 0, 0)), D(4, 360, body=(-20, 0, 3), claw=(20, 0, 0)), D(7, 720, body=(-18, 0, 0), claw=(14, 0, 0)), D(10, 1080, body=(-20, 0, -3), claw=(8, 0, 0)), D(13, 1440, body=(-18, 0, 0), claw=(14, 0, 0))]),
    # windup: rearing back, claw opening, shaking (a clear warning before it dashes)
    ('windup', [D(1, 0, body=(16, 0, 0)), D(3, 300, body=(22, 0, 6), claw=(-30, 0, 0)), D(5, 600, body=(22, 0, -6), claw=(-34, 0, 0)), D(7, 900, body=(24, 0, 6), claw=(-30, 0, 0)), D(9, 1200, body=(22, 0, -6), claw=(-34, 0, 0)), D(11, 1500, body=(16, 0, 0))]),
    # attack: the dash, nose right down, claw thrust forward
    ('attack', [D(1, 0, body=(-36, 0, 0), claw=(-40, 0, 0)), D(4, 540, body=(-40, 0, 0), claw=(-46, 0, 0)), D(7, 1080, body=(-36, 0, 0), claw=(-40, 0, 0))]),
    # hurt: knocked sideways, spinning half a turn, a rotor stuttering
    ('hurt', [D(1, 0, body=(10, 0, 30)), D(4, 60, body=(-8, 30, -24), lift=0.1), D(8, 200, body=(6, 10, 12)), D(12, 400, body=(0, 0, 0))]),
    # defeat: rotors stall, tipping over and tumbling down
    ('defeat', [D(1, 0, body=(0, 0, 20)), D(6, 80, body=(40, 30, 90), lift=-0.3), D(12, 100, body=(120, 60, 180), lift=-1.0, cs=0.6), D(20, 100, body=(200, 90, 260), lift=-2.2, cs=0.3)]),
], {'idle': 'linear', 'move': 'linear', 'attack': 'linear'})
export(os.path.join(args.out, 'drone.glb'))

# ======================= the crane-mech =======================
fresh(); mats.clear()
metal, haz, face, lat, steel = tex('mech-metal'), tex('hazard'), tex('mech-face', True), tex('lattice', True), tex('steel')
dark = flat('mech-dark', (0.12, 0.12, 0.14)); eyes = flat('mech-eye', (1.0, 0.2, 0.25), 3.0)
SHO = (-8.5, 0, 22); BOOM = (8.5, 0, 23)
a = rig('mech-rig', [
    ('root', (0, 0, 0), (0, 2, 0), None), ('torso', (0, 0, 11), (0, 0, 22), 'root'), ('cab', (0, 0, 24), (0, 0, 30), 'torso'),
    ('boom.R', BOOM, (BOOM[0], 0, BOOM[2] + 14), 'torso'), ('jib.R', (BOOM[0], 0, BOOM[2] + 14), (BOOM[0], -16, BOOM[2] + 14), 'boom.R'),
    ('hook', (BOOM[0], -16, BOOM[2] + 14), (BOOM[0], -16, BOOM[2] + 6), 'jib.R'),
    ('arm.L', SHO, (SHO[0] - 2, 0, SHO[2] - 8), 'torso'), ('fist.L', (SHO[0] - 2, 0, SHO[2] - 8), (SHO[0] - 2, 0, SHO[2] - 13), 'arm.L'),
    ('leg.L', (-4, 0, 11), (-4, 0, 0), 'root'), ('leg.R', (4, 0, 11), (4, 0, 0), 'root')])
# legs wading in the bay: thick hydraulic columns with hazard-striped knees
for s, n in ((-1, 'L'), (1, 'R')):
    cyl(f'thigh.{n}', (s * 4, 0, 7), 2.4, 9, steel, f'leg.{n}', tile=4)
    box(f'knee.{n}', (s * 4, -0.6, 4), (5.4, 5.6, 2.6), haz, f'leg.{n}', tile=3)
    box(f'foot.{n}', (s * 4, -1, -0.5), (5.6, 7.6, 2.4), metal, f'leg.{n}', tile=8)
# the body: a chunky yellow site-machine block, hazard stripes round the waist
box('hips', (0, 0, 11.5), (12, 8, 3), dark, 'torso')
box('chest', (0, 0, 17.5), (15, 10, 10), metal, 'torso', tile=10)
box('belt', (0, 0, 13), (15.4, 10.4, 1.8), haz, 'torso', tile=3)
box('vent', (0, 5.1, 18), (9, 0.6, 6), steel, 'torso', tile=3)
for s in (-1, 1): cyl(f'shoulder.{s}', (s * 8, 0, 22), 2.4, 3, dark, 'torso', rot=(0, r(90), 0))
# the cab (head) with its painted angry face on the front: the weak point
box('cab', (0, 0, 27), (8.4, 7.2, 6), metal, 'cab', tile=8)
decal('face', (0, -3.65, 27), 8.0, 5.4, face, 'cab')
box('cab.roof', (0, 0, 30.4), (9, 7.8, 0.8), haz, 'cab', tile=3)
cyl('beacon', (0, 0, 31.3), 0.7, 1.2, eyes, 'cab')
# the right arm is the crane: a lattice boom rising from the shoulder, a jib out over the front, cable and hook
box('boom', (BOOM[0], 0, BOOM[2] + 7), (2.2, 2.2, 14), lat, 'boom.R', tile=2.2)
box('jib', (BOOM[0], -8, BOOM[2] + 14), (1.8, 16, 1.8), lat, 'jib.R', tile=1.8)
box('counter', (BOOM[0], 3.5, BOOM[2] + 14), (2.6, 4, 2.6), dark, 'jib.R')
cyl('cable', (BOOM[0], -16, BOOM[2] + 10), 0.15, 8, dark, 'hook')
cyl('hookblock', (BOOM[0], -16, BOOM[2] + 6), 1.0, 1.6, haz, 'hook', tile=1.5)
cyl('hook.c', (BOOM[0], -16, BOOM[2] + 4.6), 0.9, 0.5, steel, 'hook', rot=(r(90), 0, 0), verts=12)
# the left arm is a piston with a huge slam-fist
cyl('upper.L', (SHO[0] - 1, 0, SHO[2] - 4), 1.4, 8, steel, 'arm.L', rot=(0, r(14), 0), tile=3)
box('fist.L', (SHO[0] - 2, 0, SHO[2] - 11), (5, 5, 5), metal, 'fist.L', tile=8)
box('knuckle.L', (SHO[0] - 2, -2.6, SHO[2] - 11), (5.2, 0.6, 3), haz, 'fist.L', tile=3)
skin(a, 'mech')
def M(frame, root=(0, 0, 0), lift=0.0, torso=(0, 0, 0), cab=(0, 0, 0), boom=(0, 0, 0), jib=(0, 0, 0), hook=(0, 0, 0), arm=(0, 0, 0), fist=(0, 0, 0), legL=(0, 0, 0), legR=(0, 0, 0), cabs=1.0):
    return (frame, {'root': (root, (0, 0, lift), (1, 1, 1)), 'torso': (torso, (0, 0, 0), (1, 1, 1)), 'cab': (cab, (0, 0, 0), (cabs, cabs, cabs)), 'boom.R': (boom, (0, 0, 0), (1, 1, 1)),
                    'jib.R': (jib, (0, 0, 0), (1, 1, 1)), 'hook': (hook, (0, 0, 0), (1, 1, 1)), 'arm.L': (arm, (0, 0, 0), (1, 1, 1)), 'fist.L': (fist, (0, 0, 0), (1, 1, 1)),
                    'leg.L': (legL, (0, 0, 0), (1, 1, 1)), 'leg.R': (legR, (0, 0, 0), (1, 1, 1))})
clips(a, [
    # rise: surfacing out of the bay, water pouring off, the cab snapping up
    ('rise', [M(1, lift=-22, torso=(20, 0, 0), cab=(30, 0, 0), arm=(30, 0, 0)), M(30, lift=-8, torso=(10, 0, 4), cab=(16, 0, 0), arm=(20, 0, 0)), M(50, lift=0.6, torso=(-4, 0, 0), cab=(-14, 0, 0), arm=(-30, 0, -20), boom=(0, 0, 0)), M(60, lift=0)]),
    # idle: a heavy breathing sway, the hook swinging
    ('idle', [M(1, torso=(0, 0, 2), hook=(6, 0, 0)), M(24, lift=-0.3, torso=(2, 0, -2), cab=(0, 0, 4), hook=(-6, 0, 0), arm=(4, 0, 0)), M(48, torso=(0, 0, 2), hook=(6, 0, 0))]),
    # move: wading, one leg then the other, the body rolling
    ('move', [M(1, torso=(0, 0, 4), legL=(-20, 0, 0), legR=(16, 0, 0), hook=(10, 0, 0)), M(16, lift=0.6, torso=(0, 0, -4), legL=(16, 0, 0), legR=(-20, 0, 0), hook=(-10, 0, 0)), M(32, torso=(0, 0, 4), legL=(-20, 0, 0), legR=(16, 0, 0), hook=(10, 0, 0))]),
    # windup-slam: the fist hauled right up over the cab, leaning back
    ('windup-slam', [M(1), M(12, torso=(-10, 0, -6), arm=(-150, 0, -30), fist=(-30, 0, 0), cab=(-10, 0, 0)), M(24, torso=(-14, 0, -8), arm=(-165, 0, -34), fist=(-40, 0, 0), cab=(-14, 0, 0))]),
    # slam: the fist smashes down in front, the body pitching into it
    ('slam', [M(1, torso=(-14, 0, -8), arm=(-165, 0, -34), fist=(-40, 0, 0)), M(5, torso=(24, 0, 6), arm=(-40, 0, 10), fist=(10, 0, 0), cab=(10, 0, 0)), M(14, torso=(20, 0, 4), arm=(-30, 0, 8), fist=(14, 0, 0)), M(24)]),
    # windup-launch: the boom rears back, the hook pulled up to fling drones off it
    ('windup-launch', [M(1), M(12, torso=(-6, 0, 0), boom=(-30, 0, 0), jib=(20, 0, 0), hook=(-30, 0, 0)), M(24, torso=(-8, 0, 0), boom=(-36, 0, 0), jib=(24, 0, 0), hook=(-40, 0, 0))]),
    ('launch', [M(1, torso=(-8, 0, 0), boom=(-36, 0, 0), jib=(24, 0, 0), hook=(-40, 0, 0)), M(5, torso=(8, 0, 0), boom=(30, 0, 0), jib=(-10, 0, 0), hook=(50, 0, 0)), M(14, boom=(16, 0, 0), hook=(20, 0, 0)), M(24)]),
    # windup-sweep: the body twisted far round, the boom lowered level, ready to swing
    ('windup-sweep', [M(1), M(12, torso=(0, 50, 0), boom=(40, 0, 0), jib=(0, 0, 0), hook=(-20, 0, 0)), M(24, torso=(0, 64, 0), boom=(50, 0, 0), hook=(-30, 0, 0))]),
    # sweep: the boom scythes right round across the front at the hero's height
    ('sweep', [M(1, torso=(0, 64, 0), boom=(50, 0, 0), hook=(-30, 0, 0)), M(6, torso=(0, 0, 0), boom=(54, 0, 0), hook=(40, 0, 0)), M(12, torso=(0, -64, 0), boom=(50, 0, 0), hook=(50, 0, 0)), M(24)]),
    # hurt: the cab snaps back, the whole body staggering
    ('hurt', [M(1, torso=(-12, 0, 6), cab=(-30, 0, 10), arm=(-40, 0, -30), cabs=1.08), M(6, torso=(-18, 0, -6), cab=(-36, 0, -12), arm=(-60, 0, -40), lift=-0.5), M(14, torso=(-4, 0, 4), cab=(-10, 0, 6)), M(24)]),
    # defeat: sparks, a slump, then toppling backwards into the bay
    ('defeat', [M(1, torso=(-10, 0, 0), cab=(-20, 0, 0)), M(20, torso=(10, 0, 10), cab=(30, 0, 20), arm=(30, 0, 30), boom=(-30, 0, 0), lift=-2), M(40, root=(-40, 0, 10), torso=(10, 0, 10), cab=(40, 0, 20), arm=(40, 0, 40), boom=(-50, 0, 0), lift=-10), M(60, root=(-80, 0, 16), torso=(10, 0, 10), cab=(40, 0, 20), arm=(40, 0, 40), boom=(-60, 0, 0), lift=-24)]),
], {'idle': 'bezier'})
export(os.path.join(args.out, 'mech.glb'))
