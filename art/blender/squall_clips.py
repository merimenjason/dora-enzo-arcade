# Squall's own clips for chinchilla.py: one clip per action, never a reused pose. chinchilla.py runs this file (in its own
# namespace, so clip(), P(), r and the rig are in scope) when it builds an outfit named 'squall':
#   blender -b -P art/blender/chinchilla.py -- --who dora --outfit squall --out public/art/squall/dora.glb
# Clip names match the states in lib/squall-clips.ts; tests/squall.mjs checks that every state has its own clip and that
# no two clips carry the same keys.
#
# Arms: a negative X turn lifts an arm forwards and up (-150 is straight overhead); Z spreads it out to the side.
# Legs: X swings them forwards (negative) and back. The root's location moves the whole figure (Z up, -Y forwards).
#
# The four holds Dora is seen in most (hang, grab, catch, caught) each have their own silhouette at gameplay size, a
# few dozen pixels tall: hanging is a tall I (arms straight up, legs dangling together); a grab is lopsided (one arm
# straight out to the side with the cloth in the paw, the body leaning after it); a catch is a ball (arms hugging the
# chest, knees tucked up in a hop); caught is a wide X (one paw up on the hold, the other arm and both legs flung out,
# the raincoat's hem flaring). They reach their shape in the first few frames and hold it, because the game shows a grab
# or a catch only briefly.

# Chibi arms are short and the head is big, so an arm raised the ordinary way hides behind the cheeks. The clips below
# also key the bones' scale: an arm stretched along its length (Y) reads at a distance, toon style. SP() is P() with an
# optional third entry, the bone's scale; clipS() keys rotation, location and scale.
def keyS(frame, poses):
    for b in pb:
        rr, ll, ss = poses.get(b.name, ((0, 0, 0), (0, 0, 0), (1, 1, 1)))
        b.rotation_euler = Euler(rr); b.location = Vector(ll); b.scale = Vector(ss)
        for k in ('rotation_euler', 'location', 'scale'): b.keyframe_insert(k, frame=frame)
def SP(**kw):
    return {k.replace('_L', '.L').replace('_R', '.R'): (v[0], v[1] if len(v) > 1 else (0, 0, 0), v[2] if len(v) > 2 else (1, 1, 1)) for k, v in kw.items()}
def clipS(name, frames):
    act = bpy.data.actions.new(name)
    arm.animation_data_create(); arm.animation_data.action = act
    for f, poses in frames: keyS(f, poses)
    act.use_fake_user = True
    trk = arm.animation_data.nla_tracks.new(); trk.name = name
    trk.strips.new(name, int(frames[0][0]), act)
    arm.animation_data.action = None
_O, _S = (0, 0, 0), lambda k: (1, k, 1)
UP_L, UP_R = ((r(-22), 0, r(-148)), _O, _S(2.2)), ((r(-22), 0, r(148)), _O, _S(2.2))

# the raincoat's hem: three flaps round the bottom of the coat on bones of their own, so a fright can flare them out
bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode='EDIT')
eb = arm.data.edit_bones
for n, hd, tl in (('hem.L', (0.14, 0, 0.2), (0.2, 0, 0.08)), ('hem.R', (-0.14, 0, 0.2), (-0.2, 0, 0.08)), ('hemback', (0, 0.13, 0.2), (0, 0.19, 0.08))):
    bone(n, hd, tl, 'body')
bpy.ops.object.mode_set(mode='OBJECT')
pb = arm.pose.bones
for b in pb: b.rotation_mode = 'XYZ'
if args.who == 'dora':
    _coat = bpy.data.materials['raincoat']
    for n, loc, sc, rz in (('hem.L', (0.15, -0.02, 0.12), (0.075, 0.15, 0.08), 0), ('hem.R', (-0.15, -0.02, 0.12), (0.075, 0.15, 0.08), 0),
                           ('hemback', (0, 0.12, 0.12), (0.16, 0.07, 0.08), 0)):
        attach(ball(f'hemflap.{n}', loc, sc, _coat, 16, 10), n)


# climbing a drainpipe or the louvres: hand over hand upwards, the body rising a little with each reach
clip('climb-up', [
    (1, P(root=((0, 0, 0), (0, 0, 0)), body=((r(-6), 0, 0),), arm_L=((r(-165), 0, r(-8)),), arm_R=((r(-70), 0, r(10)),), leg_L=((r(-35), 0, 0),), leg_R=((r(15), 0, 0),), head=((r(-12), 0, 0),), tail=((r(20), 0, 0),))),
    (8, P(root=((0, 0, 0), (0, 0, 0.05)), body=((r(-4), 0, r(3)),), arm_L=((r(-110), 0, r(-8)),), arm_R=((r(-120), 0, r(10)),), leg_L=((r(-10), 0, 0),), leg_R=((r(-10), 0, 0),), head=((r(-14), 0, 0),), tail=((r(10), 0, 0),))),
    (15, P(root=((0, 0, 0), (0, 0, 0)), body=((r(-6), 0, 0),), arm_L=((r(-70), 0, r(-10)),), arm_R=((r(-165), 0, r(8)),), leg_L=((r(15), 0, 0),), leg_R=((r(-35), 0, 0),), head=((r(-12), 0, 0),), tail=((r(20), 0, 0),))),
    (22, P(root=((0, 0, 0), (0, 0, 0.05)), body=((r(-4), 0, r(-3)),), arm_L=((r(-120), 0, r(-10)),), arm_R=((r(-110), 0, r(8)),), leg_L=((r(-10), 0, 0),), leg_R=((r(-10), 0, 0),), head=((r(-14), 0, 0),), tail=((r(10), 0, 0),))),
    (29, P(root=((0, 0, 0), (0, 0, 0)), body=((r(-6), 0, 0),), arm_L=((r(-165), 0, r(-8)),), arm_R=((r(-70), 0, r(10)),), leg_L=((r(-35), 0, 0),), leg_R=((r(15), 0, 0),), head=((r(-12), 0, 0),), tail=((r(20), 0, 0),))),
])
# climbing down: feet feel for the next hold first, the head looks down
clip('climb-down', [
    (1, P(root=((0, 0, 0), (0, 0, 0.03)), body=((r(8), 0, 0),), arm_L=((r(-140), 0, r(-12)),), arm_R=((r(-95), 0, r(12)),), leg_L=((r(25), 0, r(6)),), leg_R=((r(-20), 0, 0),), head=((r(16), 0, 0),), tail=((r(-10), 0, 0),))),
    (10, P(root=((0, 0, 0), (0, 0, -0.03)), body=((r(10), 0, r(-2)),), arm_L=((r(-120), 0, r(-12)),), arm_R=((r(-120), 0, r(12)),), leg_L=((r(5), 0, 0),), leg_R=((r(5), 0, 0),), head=((r(20), 0, 0),), tail=((r(-4), 0, 0),))),
    (19, P(root=((0, 0, 0), (0, 0, 0.03)), body=((r(8), 0, 0),), arm_L=((r(-95), 0, r(-12)),), arm_R=((r(-140), 0, r(12)),), leg_L=((r(-20), 0, 0),), leg_R=((r(25), 0, r(-6)),), head=((r(16), 0, 0),), tail=((r(-10), 0, 0),))),
    (28, P(root=((0, 0, 0), (0, 0, -0.03)), body=((r(10), 0, r(2)),), arm_L=((r(-120), 0, r(-12)),), arm_R=((r(-120), 0, r(12)),), leg_L=((r(5), 0, 0),), leg_R=((r(5), 0, 0),), head=((r(20), 0, 0),), tail=((r(-4), 0, 0),))),
    (37, P(root=((0, 0, 0), (0, 0, 0.03)), body=((r(8), 0, 0),), arm_L=((r(-140), 0, r(-12)),), arm_R=((r(-95), 0, r(12)),), leg_L=((r(25), 0, r(6)),), leg_R=((r(-20), 0, 0),), head=((r(16), 0, 0),), tail=((r(-10), 0, 0),))),
])
# shuffling sideways along a ledge, back to the wall: both hands up on the lip above, feet stepping out and together
clip('shimmy', [
    (1, P(root=((0, 0, 0), (0, 0, 0)), arm_L=((r(-150), 0, r(-30)),), arm_R=((r(-150), 0, r(10)),), leg_L=((0, 0, r(18)),), leg_R=((0, 0, 0),), body=((0, 0, r(4)),), tail=((0, 0, r(-12)),))),
    (6, P(root=((0, 0, 0), (0.03, 0, 0.02)), arm_L=((r(-150), 0, r(-20)),), arm_R=((r(-150), 0, r(20)),), leg_L=((0, 0, r(8)),), leg_R=((0, 0, r(-8)),), body=((0, 0, 0),), tail=((0, 0, 0),))),
    (11, P(root=((0, 0, 0), (0, 0, 0)), arm_L=((r(-150), 0, r(-10)),), arm_R=((r(-150), 0, r(30)),), leg_L=((0, 0, 0),), leg_R=((0, 0, r(-18)),), body=((0, 0, r(-4)),), tail=((0, 0, r(12)),))),
    (16, P(root=((0, 0, 0), (-0.03, 0, 0.02)), arm_L=((r(-150), 0, r(-20)),), arm_R=((r(-150), 0, r(20)),), leg_L=((0, 0, r(8)),), leg_R=((0, 0, r(-8)),), body=((0, 0, 0),), tail=((0, 0, 0),))),
    (21, P(root=((0, 0, 0), (0, 0, 0)), arm_L=((r(-150), 0, r(-30)),), arm_R=((r(-150), 0, r(10)),), leg_L=((0, 0, r(18)),), leg_R=((0, 0, 0),), body=((0, 0, r(4)),), tail=((0, 0, r(-12)),))),
])
# hanging from a bamboo pole: both arms stretched straight up either side of the head, the body long under them, legs
# dangling together and swinging a little like a pendulum, toes down, the tail hanging
_hang = lambda k: SP(root=((r(4 * k), 0, 0),), arm_L=((r(-22), 0, r(-140)), _O, _S(2.3)), arm_R=((r(-22), 0, r(140)), _O, _S(2.3)), body=((r(-2 * k), 0, 0),), head=((r(6), 0, 0),),
                     leg_L=((r(8 * k), 0, r(-3)),), leg_R=((r(8 * k), 0, r(3)),), tail=((r(65), 0, 0),), ear_L=((r(10), 0, 0),), ear_R=((r(10), 0, 0),))
clipS('hang', [(1, _hang(1)), (24, _hang(-1)), (48, _hang(1))])
# grabbing a piece off a pole: the left paw keeps hold overhead, the right arm shoots straight out to the side and
# closes on the cloth (the game puts the piece in that paw), the body leaning out after it, the far leg kicked out to
# balance; then she reels it in
# (at gameplay size the reaching arm has to be unmistakable: stretched to nearly three times its length, the whole body
# slung out after it like a flag, the far leg kicked straight out the other way)
_reach = SP(root=((0, 0, 0), (-0.09, 0, -0.05)), arm_L=UP_L, arm_R=((r(-6), 0, r(92)), _O, _S(2.9)), body=((r(4), 0, r(-28)),), head=((r(-4), 0, r(-20)),),
            leg_L=((0, 0, r(-62)),), leg_R=((r(6), 0, r(14)),), tail=((r(30), 0, r(45)),), ear_L=((r(10), 0, r(-25)),), ear_R=((r(10), 0, r(-25)),))
clipS('grab', [
    (1, SP(arm_L=UP_L, arm_R=((r(-60), 0, r(60)), _O, _S(1.5)), body=((0, 0, r(-8)),))),
    (3, _reach), (16, _reach),
    (19, SP(arm_L=UP_L, arm_R=((r(-80), 0, r(-60)), _O, _S(1.3)), body=((r(4), 0, r(-4)),), head=((r(4), 0, 0),), leg_L=((0, 0, r(-8)),))),
])
# catching a piece out of the air: a little hop with the knees tucked right up, both arms wrapped across the chest
# hugging it, chin down on it, ears up in delight; she comes down and gives it a squeeze
_hug = lambda z: SP(root=((0, 0, 0), (0, 0, z)), arm_L=((r(-80), 0, r(62)), _O, _S(1.45)), arm_R=((r(-80), 0, r(-62)), _O, _S(1.45)), body=((r(16), 0, 0),),
                    head=((r(14), 0, 0),), leg_L=((r(-80), 0, r(-10)),), leg_R=((r(-80), 0, r(10)),), tail=((r(-35), 0, 0),), ear_L=((r(-20), 0, r(-8)),), ear_R=((r(-20), 0, r(8)),))
clipS('catch', [
    (1, SP(root=((0, 0, 0), (0, 0, 0.03)), arm_L=((r(-20), 0, r(-120)), _O, _S(1.8)), arm_R=((r(-20), 0, r(120)), _O, _S(1.8)), body=((r(-8), 0, 0),), leg_L=((r(-30), 0, 0),), leg_R=((r(-30), 0, 0),))),
    (3, _hug(0.14)), (9, _hug(0.12)),
    (15, SP(arm_L=((r(-80), 0, r(55)), _O, _S(1.35)), arm_R=((r(-80), 0, r(-55)), _O, _S(1.35)), body=((r(10), 0, 0),), head=((r(8), 0, 0),), leg_L=((r(-15), 0, 0),), leg_R=((r(-15), 0, 0),))),
])
# a missed jump, caught: one paw snatched up onto the hold, the other arm and both legs flung wide in a fright, the
# raincoat's hem flaring out, ears pinned back, the tail bushed straight out; a shudder, then she gets her other paw up
# (a star shape at gameplay size, nothing like a grab's one long arm: both arms flung up and out in a wide V, both legs
# splayed out in a wide A, symmetric, the coat flared)
_flail = lambda k: SP(root=((0, r(6 * k), 0), (0.02 * k, 0, -0.1)), arm_L=((r(-8), 0, r(-128 - 8 * k)), _O, _S(2.2)), arm_R=((r(-8), 0, r(128 - 8 * k)), _O, _S(2.2)), body=((r(-14), 0, r(6 * k)),),
                      head=((r(-24), 0, r(-8 * k)),), leg_L=((r(-15), 0, r(-72 - 6 * k)),), leg_R=((r(-15), 0, r(72 - 6 * k)),), tail=((r(-75), 0, r(10 * k)),),
                      ear_L=((r(-55), 0, r(-15)),), ear_R=((r(-55), 0, r(15)),), hem_L=((0, r(-75), 0),), hem_R=((0, r(75), 0),), hemback=((r(80), 0, 0),))
clipS('caught', [
    (1, SP(root=((0, 0, 0), (0, 0, -0.04)), arm_L=UP_L, arm_R=((r(-40), 0, r(90)), _O, _S(1.6)), leg_L=((r(-30), 0, 0),), leg_R=((r(20), 0, 0),), hem_L=((0, r(-25), 0),), hem_R=((0, r(25), 0),), hemback=((r(25), 0, 0),))),
    (3, _flail(1)), (8, _flail(-1)), (13, _flail(1)), (18, _flail(-0.5)),
    (26, _hang(1)),
])
# Enzo pushing a bamboo pole out of a window: he leans right out over the sill, both arms driving straight out in
# front at shoulder height, the back leg pushing off, ears flat with effort
_shove = SP(root=((0, 0, 0), (0, -0.1, -0.02)), arm_L=((r(-95), 0, r(6)), _O, _S(1.9)), arm_R=((r(-95), 0, r(-6)), _O, _S(1.9)), body=((r(38), 0, 0),), head=((r(-22), 0, 0),),
            leg_L=((r(-20), 0, 0),), leg_R=((r(55), 0, 0),), tail=((r(-35), 0, 0),), ear_L=((r(45), 0, 0),), ear_R=((r(45), 0, 0),))
clipS('push', [
    (1, SP(root=((0, 0, 0), (0, 0.05, 0)), arm_L=((r(-60), 0, r(14)), _O, _S(1.3)), arm_R=((r(-60), 0, r(-14)), _O, _S(1.3)), body=((r(-10), 0, 0),), leg_L=((r(-15), 0, 0),), leg_R=((r(20), 0, 0),))),
    (5, _shove), (15, _shove),
    (22, SP(arm_L=((r(-30), 0, 0),), arm_R=((r(-30), 0, 0),), body=((r(4), 0, 0),))),
])
# pulling a pole in: he leans back hard against it, heels dug in in front, both paws gripping it at chest height, and
# hauls it in hand over hand
_haul = lambda a, b: SP(root=((0, 0, 0), (0, 0.08, -0.03)), arm_L=((r(a), 0, r(10)), _O, _S(1.7)), arm_R=((r(b), 0, r(-10)), _O, _S(1.7)), body=((r(-32), 0, 0),), head=((r(18), 0, 0),),
                        leg_L=((r(-45), 0, 0),), leg_R=((r(-30), 0, 0),), tail=((r(40), 0, 0),), ear_L=((r(-25), 0, 0),), ear_R=((r(-25), 0, 0),))
clipS('pull', [
    (1, SP(root=((0, 0, 0), (0, -0.06, 0)), arm_L=((r(-100), 0, r(8)), _O, _S(1.6)), arm_R=((r(-100), 0, r(-8)), _O, _S(1.6)), body=((r(20), 0, 0),))),
    (5, _haul(-120, -75)), (10, _haul(-75, -120)), (15, _haul(-120, -75)), (20, _haul(-75, -120)),
    (26, SP(arm_L=((r(-30), 0, r(25)),), arm_R=((r(-30), 0, r(-25)),), body=((r(-4), 0, 0),))),
])
# Enzo taking the washing Dora hands in: leaning right out of the window, both arms reaching out and down for the
# bundle, then gathering it in to his chest
_take = SP(root=((0, 0, 0), (0, -0.08, 0)), arm_L=((r(-60), 0, r(-30)), _O, _S(2.0)), arm_R=((r(-60), 0, r(30)), _O, _S(2.0)), body=((r(42), 0, 0),), head=((r(-12), 0, 0),),
           leg_R=((r(40), 0, 0),), leg_L=((r(-10), 0, 0),), tail=((r(-30), 0, 0),), ear_L=((r(30), 0, 0),), ear_R=((r(30), 0, 0),))
clipS('hand-in', [
    (1, SP(arm_L=((r(-60), 0, r(10)), _O, _S(1.3)), arm_R=((r(-60), 0, r(-10)), _O, _S(1.3)), body=((r(10), 0, 0),))),
    (4, _take), (11, _take),
    (17, SP(root=((0, 0, 0), (0, 0.03, 0)), arm_L=((r(-80), 0, r(55)), _O, _S(1.4)), arm_R=((r(-80), 0, r(-55)), _O, _S(1.4)), body=((r(-6), 0, 0),), head=((r(6), 0, 0),))),
])
if args.who == 'dora':
    # cheering at the end of the round: hops with both arms pumping
    clip('cheer', [
        (1, P(root=((0, 0, 0), (0, 0, -0.03)), arm_L=((r(-150), 0, r(-35)),), arm_R=((r(-100), 0, r(35)),), body=((r(5), 0, 0),), ear_L=((r(10), 0, 0),), ear_R=((r(10), 0, 0),))),
        (7, P(root=((0, 0, 0), (0, 0, 0.12)), arm_L=((r(-170), 0, r(-25)),), arm_R=((r(-170), 0, r(25)),), body=((r(-8), 0, 0),), leg_L=((r(20), 0, 0),), leg_R=((r(20), 0, 0),), ear_L=((r(-25), 0, 0),), ear_R=((r(-25), 0, 0),), tail=((r(-30), 0, 0),), head=((r(-10), 0, 0),))),
        (13, P(root=((0, 0, 0), (0, 0, -0.03)), arm_L=((r(-100), 0, r(-35)),), arm_R=((r(-150), 0, r(35)),), body=((r(5), 0, 0),), ear_L=((r(10), 0, 0),), ear_R=((r(10), 0, 0),))),
        (19, P(root=((0, 0, 0), (0, 0, 0.12)), arm_L=((r(-170), 0, r(-25)),), arm_R=((r(-170), 0, r(25)),), body=((r(-8), 0, 0),), leg_L=((r(20), 0, 0),), leg_R=((r(20), 0, 0),), ear_L=((r(-25), 0, 0),), ear_R=((r(-25), 0, 0),), tail=((r(-30), 0, 0),), head=((r(-10), 0, 0),))),
        (25, P(root=((0, 0, 0), (0, 0, -0.03)), arm_L=((r(-150), 0, r(-35)),), arm_R=((r(-100), 0, r(35)),), body=((r(5), 0, 0),), ear_L=((r(10), 0, 0),), ear_R=((r(10), 0, 0),))),
    ])
else:
    # Enzo's cheer: one fist pumping high, the other paw on his hip, a stamp from foot to foot and a big lean back
    _up = lambda k: SP(root=((0, 0, 0), (0, 0, 0.06 if k > 0 else 0)), arm_L=((r(-22), 0, r(-150 if k > 0 else -120)), _O, _S(2.3 if k > 0 else 1.8)), arm_R=((r(-10), 0, r(-60)),), body=((r(-14), 0, r(6 * k)),),
                      head=((r(-20), 0, r(-6 * k)),), leg_L=((r(-30 if k > 0 else 10), 0, 0),), leg_R=((r(10 if k > 0 else -30), 0, 0),), tail=((r(-40), 0, r(15 * k)),),
                      ear_L=((r(-20), 0, 0),), ear_R=((r(-20), 0, 0),))
    clipS('cheer', [(1, _up(1)), (7, _up(-1)), (13, _up(1)), (19, _up(-1)), (25, _up(1))])
# pulling up onto a ledge or pole: hands on top, elbows push down, the body comes up and over
clip('pull-up', [
    (1, P(root=((0, 0, 0), (0, 0, -0.12)), arm_L=((r(-175), 0, 0),), arm_R=((r(-175), 0, 0),), body=((r(-8), 0, 0),), leg_L=((r(10), 0, 0),), leg_R=((r(10), 0, 0),), head=((r(-15), 0, 0),))),
    (7, P(root=((0, 0, 0), (0, 0, -0.04)), arm_L=((r(-100), 0, r(-20)),), arm_R=((r(-100), 0, r(20)),), body=((r(18), 0, 0),), leg_L=((r(-45), 0, 0),), leg_R=((r(5), 0, 0),), head=((r(-5), 0, 0),))),
    (12, P(root=((0, 0, 0), (0, 0, 0)), arm_L=((r(-25), 0, r(-25)),), arm_R=((r(-25), 0, r(25)),), body=((r(8), 0, 0),), leg_L=((r(-20), 0, 0),), leg_R=((r(-20), 0, 0),))),
    (16, P()),
])
# falling after a missed jump: arms and legs flailing, ears straight up
clip('fall', [
    (1, P(arm_L=((r(-160), 0, r(-50)),), arm_R=((r(-120), 0, r(60)),), leg_L=((r(-40), 0, r(10)),), leg_R=((r(30), 0, r(-10)),), ear_L=((r(-45), 0, r(-10)),), ear_R=((r(-45), 0, r(10)),), body=((r(-15), 0, 0),), tail=((r(-50), 0, 0),))),
    (5, P(arm_L=((r(-120), 0, r(-60)),), arm_R=((r(-160), 0, r(50)),), leg_L=((r(30), 0, r(-10)),), leg_R=((r(-40), 0, r(10)),), ear_L=((r(-50), 0, r(10)),), ear_R=((r(-50), 0, r(-10)),), body=((r(-10), 0, 0),), tail=((r(-55), 0, 0),))),
    (9, P(arm_L=((r(-160), 0, r(-50)),), arm_R=((r(-120), 0, r(60)),), leg_L=((r(-40), 0, r(10)),), leg_R=((r(30), 0, r(-10)),), ear_L=((r(-45), 0, r(-10)),), ear_R=((r(-45), 0, r(10)),), body=((r(-15), 0, 0),), tail=((r(-50), 0, 0),))),
])
# carrying the laundry basket in front, arms round it, a quick waddle
clip('carry', [
    (1, P(root=((0, 0, 0), (0, 0, 0)), arm_L=((r(-75), 0, r(30)),), arm_R=((r(-75), 0, r(-30)),), body=((r(-8), 0, 0),), leg_L=((r(-30), 0, 0),), leg_R=((r(30), 0, 0),), head=((r(-4), 0, r(4)),))),
    (5, P(root=((0, 0, 0), (0, 0, 0.025)), arm_L=((r(-78), 0, r(30)),), arm_R=((r(-78), 0, r(-30)),), body=((r(-10), 0, 0),))),
    (9, P(root=((0, 0, 0), (0, 0, 0)), arm_L=((r(-75), 0, r(30)),), arm_R=((r(-75), 0, r(-30)),), body=((r(-8), 0, 0),), leg_L=((r(30), 0, 0),), leg_R=((r(-30), 0, 0),), head=((r(-4), 0, r(-4)),))),
    (13, P(root=((0, 0, 0), (0, 0, 0.025)), arm_L=((r(-78), 0, r(30)),), arm_R=((r(-78), 0, r(-30)),), body=((r(-10), 0, 0),))),
    (17, P(root=((0, 0, 0), (0, 0, 0)), arm_L=((r(-75), 0, r(30)),), arm_R=((r(-75), 0, r(-30)),), body=((r(-8), 0, 0),), leg_L=((r(-30), 0, 0),), leg_R=((r(30), 0, 0),), head=((r(-4), 0, r(4)),))),
])
# soaked: hugging herself, ears drooping, a fast little shiver
shiv = []
for k, f in enumerate(range(1, 26, 2)):
    s = 1 if k % 2 == 0 else -1
    shiv.append((f, P(arm_L=((r(-50), 0, r(40)),), arm_R=((r(-50), 0, r(-40)),), body=((r(6), 0, r(2.5 * s)),), head=((r(10), 0, r(-2 * s)),),
                     ear_L=((r(35), r(-20), 0),), ear_R=((r(35), r(20), 0),), tail=((r(10), 0, r(4 * s)),), leg_L=((0, 0, r(3)),), leg_R=((0, 0, r(-3)),))))
clip('shiver', shiv)

# ---- the finer look (art/blender/chinchilla_look.py): bigger glossy eyes, fluff, and the outfits' details ----
import os as _os
exec(open(_os.path.join(_os.path.dirname(_os.path.abspath(__file__)), 'chinchilla_look.py')).read())
look_eyes()
look_limbs()
look_fluff(FUR[1])
if args.who == 'dora': look_raincoat()
else: look_singlet(); look_towel()
