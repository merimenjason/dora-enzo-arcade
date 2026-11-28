# A finer look for the chinchillas built by chinchilla.py: glossier, bigger eyes, fluffier cheeks, chest and tail, and
# outfit detail (a raincoat's hood folds, collar and toggles; a singlet's straps; a striped towel round the neck).
# chinchilla.py stays as it is: this file is run in its namespace (so ball(), cyl(), mat(), attach(), args and the
# materials are in scope) after the parts are made and before they are joined. Each function stands alone, so another
# game can call the ones it wants. Squall calls them from art/blender/squall_clips.py.
import bpy, math
from mathutils import Euler

def _obj(name):
    return bpy.data.objects.get(name)

def look_eyes(grow=1.16):
    """bigger round eyes, each with a dark pupil, a large highlight up and in and a small one low and out"""
    pupil = mat('pupil', (0.03, 0.02, 0.03), 0.05)
    for s, n in ((1, 'L'), (-1, 'R')):
        e = _obj(f'eye.{n}')
        if e is None: continue
        e.scale = (e.scale[0] * grow, e.scale[1], e.scale[2] * grow)
        e.location.y -= 0.004
        # the pupil sits just proud of the iris, a little low and towards the nose
        attach(ball(f'pupil.{n}', (s * 0.1, -0.204, 0.58), (0.036, 0.01, 0.044), pupil, 16, 10), 'head')
        for nm, loc, sc in ((f'shine.{n}', (s * 0.082, -0.214, 0.612), (0.024, 0.01, 0.026)),
                            (f'shine2.{n}', (s * 0.118, -0.212, 0.552), (0.011, 0.006, 0.011))):
            sh = _obj(nm)
            if sh is not None: sh.location = loc; sh.scale = sc

def look_fluff(rgb_tip):
    """tufts sticking out at the cheeks and the chest, and a fuller tail, so the outline reads as fur"""
    tip = mat('belly', rgb_tip)
    furm = bpy.data.materials['fur']
    # cheek tufts: three small pointed puffs fanning out past each cheek
    for s in (1, -1):
        for k, (dx, dz, rr, tilt) in enumerate(((0.235, 0.5, 0.034, 0.3), (0.225, 0.455, 0.03, -0.1), (0.215, 0.545, 0.026, 0.6))):
            t = ball(f'cheektuft.{s}{k}', (s * dx, -0.08, dz), (rr * 1.5, rr, rr * 0.8), tip, 12, 8)
            t.rotation_euler = Euler((0, s * tilt, 0)); attach(t, 'head')
    # a ruff under the chin, peeking above whatever is worn
    for k, (x, z, rr) in enumerate(((0, 0.405, 0.05), (0.06, 0.41, 0.04), (-0.06, 0.41, 0.04), (0.03, 0.39, 0.035), (-0.03, 0.39, 0.035))):
        attach(ball(f'ruff{k}', (x, -0.135, z), (rr, rr * 0.7, rr * 0.8), tip, 12, 8), 'body')
    # more crown tufts
    for k, (x, z, rr) in enumerate(((0.1, 0.735, 0.035), (-0.1, 0.735, 0.035), (0, 0.79, 0.03))):
        attach(ball(f'crown{k}', (x, -0.03, z), (rr, rr * 0.9, rr), furm, 12, 8), 'head')
    # the tail: a bigger plume, extra puffs round its sides and tip
    for k, (x, y, z, rr) in enumerate(((0.06, 0.27, 0.33, 0.085), (-0.06, 0.27, 0.33, 0.085), (0.05, 0.3, 0.45, 0.08),
                                         (-0.05, 0.3, 0.45, 0.08), (0, 0.32, 0.55, 0.075), (0, 0.22, 0.53, 0.06))):
        attach(ball(f'tailpuff{k}', (x, y, z), (rr, rr * 0.9, rr), furm if k < 4 else tip, 14, 10), 'tail')

def look_raincoat(name='raincoat'):
    """a hood with folds lying on the back, a turned-down collar and wooden toggles on cords down the front"""
    m = bpy.data.materials.get(name)
    if m is None: return
    hood = _obj('hood')
    if hood is not None: hood.scale = (0.17, 0.09, 0.085); hood.location = (0, 0.12, 0.43)
    for k, (z, sx) in enumerate(((0.47, 0.15), (0.42, 0.16), (0.385, 0.14))):
        bpy.ops.mesh.primitive_torus_add(major_radius=1, minor_radius=0.12, location=(0, 0.13 + k * 0.01, z))
        t = bpy.context.object; t.name = f'hoodfold{k}'; t.scale = (sx, 0.06, 0.03); t.data.materials.append(m)
        for p in t.data.polygons: p.use_smooth = True
        attach(t, 'body')
    for s in (1, -1):
        c = ball(f'collar.{s}', (s * 0.08, -0.13, 0.405), (0.08, 0.025, 0.045), m, 16, 10)
        c.rotation_euler = Euler((math.radians(-35), 0, s * math.radians(-28))); attach(c, 'body')
    wood = mat('toggle', (0.45, 0.27, 0.12), 0.5)
    cord = mat('cord', (0.25, 0.2, 0.15), 0.8)
    for k, z in enumerate((0.34, 0.27, 0.2)):
        t = cyl(f'toggle{k}', (0, -0.198, z), 0.011, 0.07, wood, (0, math.pi / 2, 0), verts=10)
        attach(t, 'body')
        for s in (1, -1):
            attach(ball(f'cord{k}.{s}', (s * 0.045, -0.192, z), (0.022, 0.006, 0.005), cord, 8, 6), 'body')
    for s in (1, -1):
        attach(ball(f'pocket.{s}', (s * 0.11, -0.165, 0.2), (0.055, 0.012, 0.035), m, 12, 8), 'body')

def look_singlet(name='singlet'):
    """the straps over the shoulders and a scooped neckline that shows the fur"""
    m = bpy.data.materials.get(name)
    if m is None: return
    for s in (1, -1):
        for side, y in (('f', -0.11), ('b', 0.1)):
            st = ball(f'strap.{s}{side}', (s * 0.11, y, 0.4), (0.03, 0.028, 0.06), m, 12, 8)
            st.rotation_euler = Euler((math.radians(-25 if side == 'f' else 25), 0, 0)); attach(st, 'body')
    fur_m = bpy.data.materials['fur']
    attach(ball('neckline', (0, -0.155, 0.37), (0.07, 0.03, 0.045), fur_m, 14, 8), 'body')

def look_towel(name='towel', stripe='stripe'):
    """the towel drapes round the neck and hangs down the chest at both ends, with two blue stripes near each end"""
    t = bpy.data.materials.get(name); st = bpy.data.materials.get(stripe)
    if t is None or st is None: return
    for s in (1, -1):
        # the hanging ends: longer, flatter, falling over the chest
        for k, (z, w) in enumerate(((0.35, 0.042), (0.29, 0.042))):
            attach(ball(f'towelend.{s}{k}', (s * 0.07, -0.192 - k * 0.006, z), (w, 0.014, 0.05), t, 12, 8), 'body')
        for k, z in enumerate((0.27, 0.25)):
            attach(ball(f'towelstripe.{s}{k}', (s * 0.07, -0.205, z), (0.043, 0.006, 0.006), st, 12, 6), 'body')

def look_limbs():
    """arms that stand clear of the body: a little further out and longer, with the paw at the end, so a raised arm, a
    reach or a pull reads at gameplay size instead of vanishing into the coat"""
    for s, n in ((1, 'L'), (-1, 'R')):
        a = _obj(f'arm.{n}')
        if a is not None: a.location = (s * 0.215, -0.07, 0.27); a.scale = (0.047, 0.047, 0.1)
        p = _obj(f'paw.{n}')
        if p is not None: p.location = (s * 0.235, -0.09, 0.175); p.scale = (0.046, 0.046, 0.04)
        for nm in (f'raincoat.sleeve.{n}', f'tunic.sleeve.{n}'):
            sl = _obj(nm)
            if sl is not None: sl.location = (s * 0.215, -0.07, 0.3); sl.scale = (0.058, 0.058, 0.08)
