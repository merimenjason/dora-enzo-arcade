# Skyline Guardians' own clips for chinchilla.py: one clip per state of a flying hero, never a reused pose. chinchilla.py
# runs this file (in its own namespace, so clip(), P(), r and the rig are in scope) when it builds an outfit named
# 'skyline':
#   blender -b -P art/blender/chinchilla.py -- --who dora --outfit skyline --out old-dora-sk.glb
# The painted Dora and Enzo take their bones and these clips from that ball-built model (painted_rig.py). Clip names
# match HERO_CLIPS in lib/skyline-game.ts; tests/skyline.mjs checks every state has its own clip.
#
# Arms: a negative X turn lifts an arm forwards and up (-150 is straight overhead); Z spreads it out to the side.
# Legs: X swings them forwards (negative) and back. Body: positive X leans forwards. The root bone points up, so its
# location's Y lifts the whole figure and a turn about its Y spins it. The game pitches and banks the whole figure in flight; these clips carry the limbs.
def L(*parts, **kw):
    out = {}
    for b in parts: out.update(b)
    out.update(P(**kw)); return out
def loop(name, frames, last): clip(name, frames + [(last, frames[0][1])])

# a hovering hero's legs hang loose and a little apart, paws relaxed: the base most flight poses start from
DANGLE = P(leg_L=((r(14), 0, r(8)),), leg_R=((r(10), 0, r(-8)),))

# idle hover: a slow breath, the body bobbing on the fan pack, legs swaying, ears and tail drifting
loop('sk-hover', [
    (1, L(DANGLE, root=((0, 0, 0), (0, 0, 0)), body=((r(4), 0, 0),), head=((r(-4), 0, 0),), arm_L=((r(-10), 0, r(18)),), arm_R=((r(-10), 0, r(-18)),), tail=((r(-6), 0, 0),), ear_L=((0, r(-4), 0),), ear_R=((0, r(4), 0),))),
    (24, L(DANGLE, root=((0, 0, 0), (0, 0.035, 0)), body=((r(1), 0, r(2)),), head=((r(-7), 0, r(3)),), arm_L=((r(-16), 0, r(24)),), arm_R=((r(-16), 0, r(-24)),), leg_L=((r(22), 0, r(10)),), leg_R=((r(16), 0, r(-10)),), tail=((r(8), 0, r(10)),), ear_L=((r(8), r(-8), 0),), ear_R=((r(8), r(8), 0),))),
], 48)
# standing on a pad: feet down, weight shifting, a look round
loop('sk-stand', [
    (1, P(body=((r(2), 0, 0),), head=((0, 0, r(-6)),), arm_L=((r(4), 0, r(8)),), arm_R=((r(4), 0, r(-8)),), tail=((r(-4), 0, 0),))),
    (30, P(root=((0, 0, 0), (0, -0.01, 0)), body=((r(3), 0, r(-2)),), head=((r(-4), 0, r(8)),), arm_L=((r(0), 0, r(12)),), arm_R=((r(0), 0, r(-12)),), tail=((r(6), 0, r(8)),))),
], 60)
# fly forward: leaning into it, arms swept back along the body, legs trailing, ears streaming
loop('sk-fly', [
    (1, P(body=((r(30), 0, 0),), head=((r(-22), 0, 0),), arm_L=((r(40), 0, r(40)),), arm_R=((r(40), 0, r(-40)),), leg_L=((r(38), 0, r(4)),), leg_R=((r(28), 0, r(-4)),), tail=((r(-30), 0, 0),), ear_L=((r(40), 0, 0),), ear_R=((r(40), 0, 0),))),
    (10, P(body=((r(32), 0, 0),), head=((r(-24), 0, 0),), arm_L=((r(46), 0, r(34)),), arm_R=((r(46), 0, r(-34)),), leg_L=((r(28), 0, r(4)),), leg_R=((r(40), 0, r(-4)),), tail=((r(-38), 0, r(6)),), ear_L=((r(48), 0, 0),), ear_R=((r(48), 0, 0),))),
], 20)
# boost: flat out like a dart, arms tight to the sides, legs straight back together, ears pinned, a fast flutter
loop('sk-boost', [
    (1, P(body=((r(44), 0, 0),), head=((r(-34), 0, 0),), arm_L=((r(70), 0, r(6)),), arm_R=((r(70), 0, r(-6)),), leg_L=((r(60), 0, r(2)),), leg_R=((r(56), 0, r(-2)),), tail=((r(-50), 0, 0),), ear_L=((r(70), 0, 0),), ear_R=((r(70), 0, 0),))),
    (4, P(body=((r(46), 0, r(2)),), head=((r(-35), 0, 0),), arm_L=((r(74), 0, r(4)),), arm_R=((r(74), 0, r(-4)),), leg_L=((r(54), 0, r(2)),), leg_R=((r(62), 0, r(-2)),), tail=((r(-54), 0, r(-6)),), ear_L=((r(76), 0, 0),), ear_R=((r(76), 0, 0),))),
], 8)
# backing off: upright, paws out in front as if braking, legs forward
loop('sk-back', [
    (1, P(body=((r(-24), 0, 0),), head=((r(6), 0, 0),), arm_L=((r(-70), 0, r(50)),), arm_R=((r(-70), 0, r(-50)),), leg_L=((r(-30), 0, 0),), leg_R=((r(-20), 0, 0),), tail=((r(20), 0, 0),), ear_L=((r(-20), 0, 0),), ear_R=((r(-20), 0, 0),))),
    (14, P(body=((r(-26), 0, 0),), head=((r(8), 0, 0),), arm_L=((r(-78), 0, r(46)),), arm_R=((r(-78), 0, r(-46)),), leg_L=((r(-22), 0, 0),), leg_R=((r(-30), 0, 0),), tail=((r(26), 0, 0),), ear_L=((r(-26), 0, 0),), ear_R=((r(-26), 0, 0),))),
], 28)
# strafing: banked over to one side, the leading arm out for balance, the legs swinging the other way
for side, s in (('l', 1), ('r', -1)):
    loop(f'sk-strafe-{side}', [
        (1, P(body=((r(6), 0, r(-32 * s)),), head=((r(-8), 0, r(10 * s)),), arm_L=((r(-20), 0, r(60 if s > 0 else 14)),), arm_R=((r(-20), 0, r(-14 if s > 0 else -60)),), leg_L=((r(16), 0, r(-16 * s)),), leg_R=((r(16), 0, r(-16 * s)),), tail=((0, 0, r(-30 * s)),), ear_L=((0, r(-20 * s), 0),), ear_R=((0, r(-20 * s), 0),))),
        (12, P(body=((r(6), 0, r(-36 * s)),), head=((r(-8), 0, r(12 * s)),), arm_L=((r(-26), 0, r(66 if s > 0 else 18)),), arm_R=((r(-26), 0, r(-18 if s > 0 else -66)),), leg_L=((r(22), 0, r(-20 * s)),), leg_R=((r(12), 0, r(-20 * s)),), tail=((r(6), 0, r(-36 * s)),), ear_L=((0, r(-26 * s), 0),), ear_R=((0, r(-26 * s), 0),))),
    ], 24)
# going up: looking up, one fist raised, the other arm down, legs pulled together and pointing down
loop('sk-up', [
    (1, P(body=((r(-16), 0, 0),), head=((r(-20), 0, 0),), arm_L=((r(-150), 0, r(-20)),), arm_R=((r(20), 0, r(-50)),), leg_L=((r(8), 0, r(-4)),), leg_R=((r(8), 0, r(4)),), tail=((r(36), 0, 0),), ear_L=((r(-10), 0, 0),), ear_R=((r(-10), 0, 0),))),
    (8, P(body=((r(-18), 0, 0),), head=((r(-22), 0, 0),), arm_L=((r(-156), 0, r(-16)),), arm_R=((r(24), 0, r(-56)),), leg_L=((r(14), 0, r(-4)),), leg_R=((r(4), 0, r(4)),), tail=((r(42), 0, 0),), ear_L=((r(-14), 0, 0),), ear_R=((r(-14), 0, 0),))),
], 16)
# going down: looking down, both arms raised out like wings, knees bent up, ears blown upwards
loop('sk-down', [
    (1, P(body=((r(24), 0, 0),), head=((r(20), 0, 0),), arm_L=((r(-60), 0, r(70)),), arm_R=((r(-60), 0, r(-70)),), leg_L=((r(-70), 0, r(14)),), leg_R=((r(-64), 0, r(-14)),), tail=((r(-40), 0, 0),), ear_L=((r(-22), 0, 0),), ear_R=((r(-22), 0, 0),))),
    (10, P(body=((r(26), 0, 0),), head=((r(22), 0, 0),), arm_L=((r(-66), 0, r(76)),), arm_R=((r(-66), 0, r(-76)),), leg_L=((r(-64), 0, r(14)),), leg_R=((r(-72), 0, r(-14)),), tail=((r(-46), 0, 0),), ear_L=((r(-28), 0, 0),), ear_R=((r(-28), 0, 0),))),
], 20)
# take-off: a deep crouch, then a spring off the ground with both arms thrown up
clip('sk-takeoff', [
    (1, P(root=((0, 0, 0), (0, -0.08, 0)), body=((r(26), 0, 0),), head=((r(-6), 0, 0),), arm_L=((r(30), 0, r(20)),), arm_R=((r(30), 0, r(-20)),), leg_L=((r(-60), 0, r(8)),), leg_R=((r(-60), 0, r(-8)),), tail=((r(-20), 0, 0),), ear_L=((r(30), 0, 0),), ear_R=((r(30), 0, 0),))),
    (7, P(root=((0, 0, 0), (0, 0.1, 0)), body=((r(-10), 0, 0),), head=((r(-18), 0, 0),), arm_L=((r(-160), 0, r(-24)),), arm_R=((r(-160), 0, r(24)),), leg_L=((r(20), 0, 0),), leg_R=((r(24), 0, 0),), tail=((r(40), 0, 0),), ear_L=((r(-30), 0, 0),), ear_R=((r(-30), 0, 0),))),
    (16, L(DANGLE, body=((r(4), 0, 0),), head=((r(-6), 0, 0),), arm_L=((r(-14), 0, r(20)),), arm_R=((r(-14), 0, r(-20)),))),
])
# landing: feet first, a big squash on touch-down, arms flung out, then straighten up
clip('sk-land', [
    (1, P(body=((r(-4), 0, 0),), arm_L=((r(-40), 0, r(60)),), arm_R=((r(-40), 0, r(-60)),), leg_L=((r(-10), 0, 0),), leg_R=((r(-10), 0, 0),), ear_L=((r(-30), 0, 0),), ear_R=((r(-30), 0, 0),))),
    (5, P(root=((0, 0, 0), (0, -0.1, 0)), body=((r(28), 0, 0),), head=((r(8), 0, 0),), arm_L=((r(-20), 0, r(70)),), arm_R=((r(-20), 0, r(-70)),), leg_L=((r(-64), 0, r(10)),), leg_R=((r(-64), 0, r(-10)),), tail=((r(-30), 0, 0),), ear_L=((r(46), 0, 0),), ear_R=((r(46), 0, 0),))),
    (12, P(root=((0, 0, 0), (0, 0.015, 0)), body=((r(-4), 0, 0),), arm_L=((r(0), 0, r(20)),), arm_R=((r(0), 0, r(-20)),), ear_L=((r(-10), 0, 0),), ear_R=((r(-10), 0, 0),))),
    (18, P(body=((r(2), 0, 0),))),
])
# palm blast: the right paw punched straight out, palm forwards, the body twisting into it, a kick back on recoil
clip('sk-blast', [
    (1, P(body=((r(6), r(-20), 0),), head=((r(-6), 0, 0),), arm_L=((r(10), 0, r(30)),), arm_R=((r(-30), 0, r(-30)),), leg_L=((r(14), 0, 0),), leg_R=((r(20), 0, 0),))),
    (4, P(body=((r(14), r(30), r(-10)),), head=((r(-10), r(-10), 0),), arm_L=((r(30), 0, r(30)),), arm_R=((r(-92), 0, r(-48)),), leg_L=((r(26), 0, 0),), leg_R=((r(6), 0, 0),), tail=((r(-20), 0, r(-20)),), ear_L=((r(20), 0, 0),), ear_R=((r(20), 0, 0),))),
    (8, P(body=((r(4), r(16), 0),), head=((r(-6), r(-6), 0),), arm_L=((r(20), 0, r(26)),), arm_R=((r(-80), 0, r(-40)),), leg_L=((r(16), 0, 0),), leg_R=((r(12), 0, 0),))),
    (14, L(DANGLE, body=((r(4), 0, 0),), arm_L=((r(-10), 0, r(18)),), arm_R=((r(-10), 0, r(-18)),))),
])
# charging: both paws pulled back to one hip, cupped together, the body coiled and trembling
loop('sk-charge', [
    (1, P(body=((r(-14), 0, 0),), head=((r(-16), 0, 0),), arm_L=((r(-50), 0, r(80)),), arm_R=((r(-50), 0, r(-80)),), leg_L=((r(-20), 0, r(6)),), leg_R=((r(10), 0, r(-6)),), tail=((r(10), 0, r(20)),), ear_L=((r(30), 0, 0),), ear_R=((r(30), 0, 0),))),
    (3, P(body=((r(-15), 0, r(2)),), head=((r(-17), 0, r(2)),), arm_L=((r(-54), 0, r(84)),), arm_R=((r(-54), 0, r(-84)),), leg_L=((r(-22), 0, r(6)),), leg_R=((r(8), 0, r(-6)),), tail=((r(12), 0, r(24)),), ear_L=((r(34), 0, 0),), ear_R=((r(34), 0, 0),))),
], 6)
# the charged beam: both palms thrust out together, legs braced back, pushed backwards by it
loop('sk-beam', [
    (1, P(root=((0, 0, 0), (0, 0.03, 0)), body=((r(-12), 0, 0),), head=((r(-12), 0, 0),), arm_L=((r(-92), 0, r(34)),), arm_R=((r(-92), 0, r(-34)),), leg_L=((r(34), 0, r(10)),), leg_R=((r(34), 0, r(-10)),), tail=((r(-40), 0, 0),), ear_L=((r(56), 0, 0),), ear_R=((r(56), 0, 0),))),
    (3, P(root=((0, 0, 0), (0, 0.045, 0)), body=((r(-14), 0, 0),), head=((r(-13), 0, 0),), arm_L=((r(-96), 0, r(38)),), arm_R=((r(-96), 0, r(-38)),), leg_L=((r(38), 0, r(12)),), leg_R=((r(30), 0, r(-12)),), tail=((r(-46), 0, 0),), ear_L=((r(62), 0, 0),), ear_R=((r(62), 0, 0),))),
], 6)
# carrying the rescued worker: both arms wrapped round the chest in a hug, legs kicking slowly
loop('sk-carry', [
    (1, P(body=((r(-12), 0, 0),), head=((r(-10), 0, 0),), arm_L=((r(-80), 0, r(20)),), arm_R=((r(-80), 0, r(-20)),), leg_L=((r(20), 0, 0),), leg_R=((r(4), 0, 0),), tail=((r(-10), 0, 0),))),
    (14, P(root=((0, 0, 0), (0, 0.02, 0)), body=((r(-14), 0, 0),), head=((r(-12), 0, 0),), arm_L=((r(-84), 0, r(16)),), arm_R=((r(-84), 0, r(-16)),), leg_L=((r(4), 0, 0),), leg_R=((r(22), 0, 0),), tail=((r(-4), 0, r(10)),))),
], 28)
# hurt: knocked backwards, head snapped back, arms and legs flung forwards
clip('sk-hurt', [
    (1, P(body=((r(-28), 0, r(10)),), head=((r(24), 0, r(-10)),), arm_L=((r(-60), 0, r(70)),), arm_R=((r(-50), 0, r(-60)),), leg_L=((r(-50), 0, r(10)),), leg_R=((r(-36), 0, r(-14)),), tail=((r(40), 0, 0),), ear_L=((0, r(40), 0),), ear_R=((0, r(-40), 0),))),
    (8, P(body=((r(-20), 0, r(-6)),), head=((r(16), 0, r(6)),), arm_L=((r(-50), 0, r(60)),), arm_R=((r(-60), 0, r(-70)),), leg_L=((r(-30), 0, r(10)),), leg_R=((r(-44), 0, r(-10)),), tail=((r(30), 0, 0),), ear_L=((0, r(36), 0),), ear_R=((0, r(-36), 0),))),
    (18, L(DANGLE, body=((r(4), 0, 0),), arm_L=((r(-10), 0, r(18)),), arm_R=((r(-10), 0, r(-18)),))),
])
# knocked out: thrown back, then flopping into a limp slump that holds (the scene plays it once and keeps the last frame)
clip('sk-ko', [
    (1, P(body=((r(-24), 0, r(8)),), head=((r(20), 0, r(-8)),), arm_L=((r(-60), 0, r(70)),), arm_R=((r(-50), 0, r(-60)),), leg_L=((r(-40), 0, r(10)),), leg_R=((r(-30), 0, r(-14)),), tail=((r(40), 0, 0),), ear_L=((0, r(40), 0),), ear_R=((0, r(-40), 0),))),
    (14, P(root=((0, 0, 0), (0, -0.04, 0)), body=((r(56), 0, r(20)),), head=((r(40), 0, r(26)),), arm_L=((r(50), 0, r(50)),), arm_R=((r(56), 0, r(-36)),), leg_L=((r(50), 0, r(24)),), leg_R=((r(30), 0, r(-14)),), tail=((r(60), 0, 0),), ear_L=((0, r(70), 0),), ear_R=((0, r(-70), 0),))),
    (24, P(root=((0, 0, 0), (0, -0.05, 0)), body=((r(60), 0, r(22)),), head=((r(44), 0, r(30)),), arm_L=((r(56), 0, r(54)),), arm_R=((r(60), 0, r(-40)),), leg_L=((r(54), 0, r(26)),), leg_R=((r(34), 0, r(-16)),), tail=((r(64), 0, 0),), ear_L=((0, r(74), 0),), ear_R=((0, r(-74), 0),))),
])
# recover: shaking the head clear, then a fist pump and back to a hover
clip('sk-recover', [
    (1, P(root=((0, 0, 0), (0, -0.05, 0)), body=((r(60), 0, r(22)),), head=((r(44), 0, r(30)),), arm_L=((r(56), 0, r(54)),), arm_R=((r(60), 0, r(-40)),), leg_L=((r(54), 0, r(26)),), leg_R=((r(34), 0, r(-16)),), tail=((r(64), 0, 0),), ear_L=((0, r(74), 0),), ear_R=((0, r(-74), 0),))),
    (6, P(body=((r(10), 0, 0),), head=((r(0), 0, r(-22)),), ear_L=((0, r(30), 0),), ear_R=((0, r(-30), 0),))),
    (11, P(body=((r(8), 0, 0),), head=((r(0), 0, r(22)),), ear_L=((0, r(-20), 0),), ear_R=((0, r(20), 0),))),
    (18, P(root=((0, 0, 0), (0, 0.04, 0)), body=((r(-8), 0, 0),), head=((r(-14), 0, 0),), arm_L=((r(-10), 0, r(20)),), arm_R=((r(-160), 0, r(-20)),), tail=((r(-20), 0, 0),), ear_L=((r(-10), 0, 0),), ear_R=((r(-10), 0, 0),))),
    (26, L(DANGLE, body=((r(4), 0, 0),), arm_L=((r(-10), 0, r(18)),), arm_R=((r(-10), 0, r(-18)),))),
])
# switch-in: arrives with a spin and a thumbs-up pose, one arm up, one leg tucked
clip('sk-switch', [
    (1, P(root=((0, r(-160), 0), (0, -0.05, 0)), body=((r(20), 0, 0),), arm_L=((r(30), 0, r(10)),), arm_R=((r(30), 0, r(-10)),), leg_L=((r(-40), 0, 0),), leg_R=((r(-40), 0, 0),), ear_L=((r(40), 0, 0),), ear_R=((r(40), 0, 0),))),
    (7, P(root=((0, r(-40), 0), (0, 0.06, 0)), body=((r(-6), 0, 0),), arm_L=((r(-60), 0, r(60)),), arm_R=((r(-60), 0, r(-60)),), leg_L=((r(10), 0, r(10)),), leg_R=((r(10), 0, r(-10)),), ear_L=((r(-20), 0, 0),), ear_R=((r(-20), 0, 0),))),
    (12, P(root=((0, 0, 0), (0, 0.03, 0)), body=((r(-4), 0, r(-6)),), head=((r(-10), 0, r(10)),), arm_L=((r(-10), 0, r(30)),), arm_R=((r(-164), 0, r(-16)),), leg_L=((r(-30), 0, r(8)),), leg_R=((r(16), 0, r(-6)),), tail=((r(-20), 0, r(20)),))),
    (22, L(DANGLE, body=((r(4), 0, 0),), arm_L=((r(-10), 0, r(18)),), arm_R=((r(-10), 0, r(-18)),))),
])
# cheer: both fists up, bouncing in the air, tail swishing
loop('sk-cheer', [
    (1, P(root=((0, 0, 0), (0, 0, 0)), body=((r(-6), r(10), 0),), head=((r(-14), 0, r(8)),), arm_L=((r(-160), 0, r(-30)),), arm_R=((r(-160), 0, r(30)),), leg_L=((r(-20), 0, r(10)),), leg_R=((r(20), 0, r(-10)),), tail=((r(-20), 0, r(25)),), ear_L=((r(20), 0, 0),), ear_R=((r(20), 0, 0),))),
    (9, P(root=((0, 0, 0), (0, 0.08, 0)), body=((r(-6), r(-10), 0),), head=((r(-14), 0, r(-8)),), arm_L=((r(-150), 0, r(-40)),), arm_R=((r(-150), 0, r(40)),), leg_L=((r(20), 0, r(10)),), leg_R=((r(-20), 0, r(-10)),), tail=((r(-20), 0, r(-25)),), ear_L=((r(30), 0, 0),), ear_R=((r(30), 0, 0),))),
], 18)
