# Skyline Guardians, suit upgrades: the four power clips (sk-shield, sk-tractor, sk-rockets, sk-dash), one per power,
# built on the same ball rig and in the same conventions as skyline_clips.py, and exported as a skeleton with only these
# four clips: public/art/skyline/suit/clips-<who>.glb. The scene adds them to the hero's mixer beside the clips in
# <who>-v2.glb (three.js binds tracks by bone name), so the painted heroes are not rebuilt.
#   blender -b -P art/blender/skyline_suit_clips.py -- --who dora --outfit skyline --fluff --out public/art/skyline/suit/clips-dora.glb
# Run that way, it runs chinchilla.py (with skyline_clips_v2.py, as skyline_hero_v2.py does, so the rig is the one the v2
# heroes carry), adds the four clips, then throws away the meshes and every other clip and writes the skeleton over --out.
# Arms: negative X lifts an arm forwards and up (-150 overhead), Z spreads it out (positive for arm.L, negative for
# arm.R). Body: positive X leans forwards. Root location Y lifts. Each power has its own clip: never a reused pose.
import os
SUIT_CLIPS = ('sk-shield', 'sk-tractor', 'sk-rockets', 'sk-dash')
# SKYLINE_CLIPS=sk-photo picks other clips defined below: the night show's photo pose, written to night/clips-<who>.glb
#   SKYLINE_CLIPS=sk-photo blender -b -P art/blender/skyline_suit_clips.py -- --who dora --outfit skyline --fluff --out public/art/skyline/night/clips-dora.glb
if os.environ.get('SKYLINE_CLIPS'): SUIT_CLIPS = tuple(os.environ['SKYLINE_CLIPS'].split(','))
if 'clip' not in globals():
    # ---- run from the command line: build the rig with chinchilla.py, then keep the skeleton and the four clips ----
    import bpy
    HERE = os.path.dirname(os.path.abspath(__file__)); path = os.path.join(HERE, 'chinchilla.py'); me = os.path.abspath(__file__)
    code = open(path).read()
    old = "exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'skyline_clips.py')).read())"
    assert old in code
    code = code.replace(old, old.replace("'skyline_clips.py'", "'skyline_clips_v2.py'") + f"; exec(open({me!r}).read())")
    ns = {'__name__': '__main__', '__file__': path}
    exec(compile(code, path, 'exec'), ns)
    # chinchilla.py has written the ball-built hero, every clip on it, to --out. Now the same retarget painted_rig.py does
    # when it moves the bones into the painting: import that rig, give each bone the rest it has in <who>-v2.glb, and turn
    # each key into the same motion on the new rest. painted_rig.py's own code is reused, so the four clips sit on the v2
    # heroes exactly as the clips made with them do (tests/skyline-models.mjs checks it on sk-hover with --check).
    import sys, math
    from mathutils import Quaternion, Vector
    args = ns['args']; out = args.out; who = args.who
    keep = SUIT_CLIPS + (('sk-hover', 'sk-fly') if os.environ.get('SUIT_CLIPS_CHECK') else ())
    hero = os.path.join(HERE, '..', '..', 'public', 'art', 'skyline', f'{who}-v2.glb')
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
    bpy.ops.import_scene.gltf(filepath=hero); a1 = [o for o in sc.objects if o.type == 'ARMATURE'][0]
    REST = {b.name: (b.head_local.copy(), b.tail_local.copy(), b.matrix_local.copy()) for b in a1.data.bones}
    for o in list(sc.objects): bpy.data.objects.remove(o)
    for x in list(bpy.data.actions): bpy.data.actions.remove(x)
    bpy.ops.import_scene.gltf(filepath=out); arm = [o for o in sc.objects if o.type == 'ARMATURE'][0]
    for o in list(sc.objects):
        if o is not arm: bpy.data.objects.remove(o)
    for x in list(bpy.data.actions):
        if x.name not in keep: bpy.data.actions.remove(x)
    if arm.animation_data:
        for t in list(arm.animation_data.nla_tracks):
            if t.name not in keep: arm.animation_data.nla_tracks.remove(t)
    REST0 = {b.name: b.matrix_local.to_3x3().copy() for b in arm.data.bones}; DIR0 = {b.name: (b.tail_local - b.head_local).normalized() for b in arm.data.bones}
    bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT')
    for b in arm.data.edit_bones:
        if b.name in REST: h, t, m = REST[b.name]; b.use_connect = False; b.head, b.tail = h, t; b.matrix = m
    bpy.ops.object.mode_set(mode='OBJECT')
    REST1 = {b.name: b.matrix_local.to_3x3().copy() for b in arm.data.bones}; DIR1 = {b.name: (b.tail_local - b.head_local).normalized() for b in arm.data.bones}
    def fcs(act):
        if getattr(act, 'layers', None): return [fc for l in act.layers for st in l.strips for cb in st.channelbags for fc in cb.fcurves]
        return list(act.fcurves)
    def smooth01(a, b, x): t = max(0.0, min(1.0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
    for act in bpy.data.actions:  # painted_rig.py's retarget, line for line
        by = {}
        for fc in fcs(act): by.setdefault(fc.data_path, {})[fc.array_index] = fc
        for pth, ch in by.items():
            if not pth.startswith('pose.bones["'): continue
            n = pth.split('"')[1]
            if n not in REST1 or n == 'tail': continue
            R0, R1 = REST0[n], REST1[n]
            if pth.endswith('rotation_quaternion') and len(ch) == 4:
                fr = sorted({round(k.co.x, 3) for fc in ch.values() for k in fc.keyframe_points}); res = []; prev = None
                for f in fr:
                    q = Quaternion([ch[i].evaluate(f) for i in range(4)]).normalized(); A = R0 @ q.to_matrix() @ R0.inverted()
                    if n.startswith('arm.'):
                        w = smooth01(math.radians(20), math.radians(70), (A @ DIR0[n]).angle(DIR0[n])); Q = DIR1[n].rotation_difference(DIR0[n]); A = A @ Quaternion().slerp(Q, w).to_matrix()
                    q1 = (R1.inverted() @ A @ R1).to_quaternion()
                    if prev and prev.dot(q1) < 0: q1.negate()
                    prev = q1; res.append(q1)
                for i in range(4):
                    fc = ch[i]; fc.keyframe_points.clear(); fc.keyframe_points.add(len(fr))
                    for kp, f, q in zip(fc.keyframe_points, fr, res): kp.co = (f, q[i]); kp.interpolation = 'LINEAR'
                    fc.update()
            elif pth.endswith('location') and len(ch) == 3:
                fr = sorted({round(k.co.x, 3) for fc in ch.values() for k in fc.keyframe_points})
                res = [R1.inverted() @ (R0 @ Vector([ch[i].evaluate(f) for i in range(3)])) for f in fr]
                for i in range(3):
                    fc = ch[i]; fc.keyframe_points.clear(); fc.keyframe_points.add(len(fr))
                    for kp, f, v in zip(fc.keyframe_points, fr, res): kp.co = (f, v[i]); kp.interpolation = 'LINEAR'
                    fc.update()
    # a one-triangle stub skinned to the root, so importers (Blender's included, for skyline_suit_sheets.py) read the
    # nodes as a skeleton and the clips as bone clips; the scene takes only the clips
    me = bpy.data.meshes.new('clip-stub'); me.from_pydata([(0, 0, 0), (0.001, 0, 0), (0, 0, 0.001)], [], [(0, 1, 2)]); stub = bpy.data.objects.new('clip-stub', me)
    sc.collection.objects.link(stub); stub.parent = arm; stub.vertex_groups.new(name='root').add([0, 1, 2], 1.0, 'REPLACE'); stub.modifiers.new('arm', 'ARMATURE').object = arm
    bpy.ops.object.select_all(action='DESELECT'); arm.select_set(True); stub.select_set(True)
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_skins=True, export_animations=True,
                              export_animation_mode='NLA_TRACKS', export_force_sampling=True, export_yup=True)
    print('SUIT_CLIPS', out, sorted(x.name for x in bpy.data.actions), os.path.getsize(out))
else:
    # ---- run inside chinchilla.py: the clips ----
    # sk-shield (hold K): the brace. Both forearms come up and out in front of the face so the wrist emitters face out,
    # the body hunches a little behind them, ears flat back, knees tucked up, tail curled under; a small shudder as the
    # bubble takes the hits.
    loop('sk-shield', [
        (1, L(root=((0, 0, 0), (0, 0, 0)), body=((r(12), 0, 0),), head=((r(10), 0, 0),), arm_L=((r(-88), 0, r(38)),), arm_R=((r(-88), 0, r(-38)),),
              leg_L=((r(-46), 0, r(10)),), leg_R=((r(-42), 0, r(-10)),), tail=((r(30), 0, 0),), ear_L=((r(44), r(-10), 0),), ear_R=((r(44), r(10), 0),))),
        (5, L(root=((0, 0, 0), (0, -0.012, 0)), body=((r(15), 0, r(2)),), head=((r(13), 0, 0),), arm_L=((r(-94), 0, r(32)),), arm_R=((r(-82), 0, r(-44)),),
              leg_L=((r(-52), 0, r(12)),), leg_R=((r(-46), 0, r(-12)),), tail=((r(36), 0, r(-6)),), ear_L=((r(50), r(-12), 0),), ear_R=((r(50), r(12), 0),))),
        (10, L(root=((0, 0, 0), (0, 0.006, 0)), body=((r(11), 0, r(-2)),), head=((r(9), 0, 0),), arm_L=((r(-84), 0, r(42)),), arm_R=((r(-92), 0, r(-34)),),
               leg_L=((r(-44), 0, r(9)),), leg_R=((r(-48), 0, r(-9)),), tail=((r(26), 0, r(6)),), ear_L=((r(40), r(-8), 0),), ear_R=((r(40), r(8), 0),))),
    ], 15)
    # sk-tractor (hold I): both paws straight out at the target, leaning back against the pull with the legs braced
    # forwards, and a slow hand-over-hand tug as the beam reels in.
    loop('sk-tractor', [
        (1, L(body=((r(-14), 0, 0),), head=((r(-6), 0, 0),), arm_L=((r(-96), 0, r(10)),), arm_R=((r(-84), 0, r(-14)),),
              leg_L=((r(-34), 0, r(8)),), leg_R=((r(-26), 0, r(-8)),), tail=((r(24), 0, 0),), ear_L=((r(-18), 0, 0),), ear_R=((r(-18), 0, 0),))),
        (12, L(root=((0, 0, 0), (0, 0.01, 0)), body=((r(-20), r(-6), 0),), head=((r(-8), 0, 0),), arm_L=((r(-78), 0, r(16)),), arm_R=((r(-100), 0, r(-8)),),
               leg_L=((r(-26), 0, r(8)),), leg_R=((r(-36), 0, r(-8)),), tail=((r(32), 0, r(8)),), ear_L=((r(-24), 0, 0),), ear_R=((r(-24), 0, 0),))),
        (24, L(body=((r(-14), r(6), 0),), head=((r(-6), 0, 0),), arm_L=((r(-100), 0, r(8)),), arm_R=((r(-80), 0, r(-16)),),
               leg_L=((r(-36), 0, r(8)),), leg_R=((r(-28), 0, r(-8)),), tail=((r(22), 0, r(-8)),), ear_L=((r(-18), 0, 0),), ear_R=((r(-18), 0, 0),))),
    ], 36)
    # sk-rockets (tap U, once, 24 ticks): a crouch, then both fists punched up and out as the pods fire, the body
    # rocking back with the kick, ears blown back, then settling.
    clip('sk-rockets', [
        (1, L(DANGLE, body=((r(18), 0, 0),), head=((r(-8), 0, 0),), arm_L=((r(30), 0, r(10)),), arm_R=((r(30), 0, r(-10)),), tail=((r(-10), 0, 0),),
              ear_L=((r(10), 0, 0),), ear_R=((r(10), 0, 0),))),
        (5, P(root=((0, 0, 0), (0, -0.02, 0)), body=((r(-16), 0, 0),), head=((r(-24), 0, 0),), arm_L=((r(-150), 0, r(34)),), arm_R=((r(-150), 0, r(-34)),),
              leg_L=((r(30), 0, r(12)),), leg_R=((r(26), 0, r(-12)),), tail=((r(-34), 0, 0),), ear_L=((r(60), 0, 0),), ear_R=((r(60), 0, 0),))),
        (11, P(root=((0, 0, 0), (0, -0.01, 0)), body=((r(-10), 0, 0),), head=((r(-18), 0, 0),), arm_L=((r(-136), 0, r(44)),), arm_R=((r(-136), 0, r(-44)),),
               leg_L=((r(22), 0, r(10)),), leg_R=((r(18), 0, r(-10)),), tail=((r(-20), 0, 0),), ear_L=((r(40), 0, 0),), ear_R=((r(40), 0, 0),))),
        (24, L(DANGLE, body=((r(4), 0, 0),), head=((r(-4), 0, 0),), arm_L=((r(-20), 0, r(26)),), arm_R=((r(-20), 0, r(-26)),), tail=((r(-6), 0, 0),),
               ear_L=((r(4), 0, 0),), ear_R=((r(4), 0, 0),))),
    ])
    # sk-dash (tap X, once, 15 ticks): a dart. One fist thrown forward overhead, the other swept back along the side,
    # the body flat out, legs straight back together, ears pinned flat; a whip of the tail at the end.
    clip('sk-dash', [
        (1, P(body=((r(36), 0, 0),), head=((r(-28), 0, 0),), arm_L=((r(-60), 0, r(30)),), arm_R=((r(30), 0, r(-30)),), leg_L=((r(20), 0, r(6)),), leg_R=((r(20), 0, r(-6)),),
              tail=((r(-20), 0, 0),), ear_L=((r(50), 0, 0),), ear_R=((r(50), 0, 0),))),
        (4, P(body=((r(58), 0, 0),), head=((r(-44), 0, 0),), arm_L=((r(-168), 0, r(6)),), arm_R=((r(76), 0, r(-8)),), leg_L=((r(66), 0, r(2)),), leg_R=((r(64), 0, r(-2)),),
              tail=((r(-60), 0, 0),), ear_L=((r(84), 0, 0),), ear_R=((r(84), 0, 0),))),
        (11, P(body=((r(56), 0, r(-3)),), head=((r(-42), 0, 0),), arm_L=((r(-164), 0, r(8)),), arm_R=((r(72), 0, r(-6)),), leg_L=((r(60), 0, r(4)),), leg_R=((r(68), 0, r(-4)),),
               tail=((r(-54), 0, r(18)),), ear_L=((r(80), 0, 0),), ear_R=((r(80), 0, 0),))),
        (15, P(body=((r(34), 0, 0),), head=((r(-26), 0, 0),), arm_L=((r(-40), 0, r(36)),), arm_R=((r(20), 0, r(-36)),), leg_L=((r(32), 0, r(6)),), leg_R=((r(26), 0, r(-6)),),
               tail=((r(-30), 0, r(-10)),), ear_L=((r(40), 0, 0),), ear_R=((r(40), 0, 0),))),
    ])
    # sk-photo (the night show, 3 s after the finale): posing for the photo. Half turned to the camera, one paw high in a
    # slow wave, the other on the hip, head tilted, knees crossed, tail curled up behind; a gentle bob. Its own clip, not
    # the cheer (both arms up).
    loop('sk-photo', [
        (1, L(root=((0, 0, 0), (0, 0, 0)), body=((r(-4), r(18), r(-4)),), head=((r(-10), r(-8), r(12)),), arm_L=((r(18), 0, r(52)),), arm_R=((r(-158), 0, r(-18)),),
              leg_L=((r(-14), 0, r(-6)),), leg_R=((r(16), 0, r(10)),), tail=((r(-44), 0, r(10)),), ear_L=((r(-8), r(-6), 0),), ear_R=((r(-2), r(6), 0),))),
        (12, L(root=((0, 0, 0), (0, 0.025, 0)), body=((r(-6), r(20), r(-2)),), head=((r(-12), r(-8), r(16)),), arm_L=((r(16), 0, r(56)),), arm_R=((r(-164), 0, r(-42)),),
               leg_L=((r(-12), 0, r(-6)),), leg_R=((r(18), 0, r(10)),), tail=((r(-50), 0, r(16)),), ear_L=((r(-10), r(-6), 0),), ear_R=((r(-4), r(6), 0),))),
        (24, L(root=((0, 0, 0), (0, 0, 0)), body=((r(-4), r(18), r(-4)),), head=((r(-10), r(-8), r(10)),), arm_L=((r(18), 0, r(52)),), arm_R=((r(-158), 0, r(-10)),),
               leg_L=((r(-14), 0, r(-6)),), leg_R=((r(16), 0, r(10)),), tail=((r(-44), 0, r(4)),), ear_L=((r(-8), r(-6), 0),), ear_R=((r(-2), r(6), 0),))),
        (36, L(root=((0, 0, 0), (0, 0.025, 0)), body=((r(-6), r(20), r(-2)),), head=((r(-12), r(-8), r(16)),), arm_L=((r(16), 0, r(56)),), arm_R=((r(-164), 0, r(-42)),),
               leg_L=((r(-12), 0, r(-6)),), leg_R=((r(18), 0, r(10)),), tail=((r(-50), 0, r(16)),), ear_L=((r(-10), r(-6), 0),), ear_R=((r(-4), r(6), 0),))),
    ], 48)
