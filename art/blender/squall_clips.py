# Squall's own clips for chinchilla.py: one clip per action, never a reused pose. chinchilla.py runs this file (in its own
# namespace, so clip(), P(), r and the rig are in scope) when it builds an outfit named 'squall':
#   blender -b -P art/blender/chinchilla.py -- --who dora --outfit squall --out public/art/squall/dora.glb
# Clip names match the states in lib/squall-clips.ts; tests/squall.mjs checks that every state has its own clip and that
# no two clips carry the same keys.
#
# Arms: a negative X turn lifts an arm forwards and up (-150 is straight overhead); Z spreads it out to the side.
# Legs: X swings them forwards (negative) and back. The root's location moves the whole figure (Z up, -Y forwards).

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
# hanging from a bamboo pole by both paws, feet dangling and swinging a little
clip('hang', [
    (1, P(root=((0, 0, 0), (0, 0, -0.02)), arm_L=((r(-172), 0, r(-6)),), arm_R=((r(-172), 0, r(6)),), leg_L=((r(-12), 0, 0),), leg_R=((r(6), 0, 0),), body=((r(-3), 0, 0),), tail=((r(-25), 0, 0),), head=((r(-6), 0, 0),))),
    (24, P(root=((0, 0, 0), (0, 0, -0.03)), arm_L=((r(-168), 0, r(-6)),), arm_R=((r(-168), 0, r(6)),), leg_L=((r(8), 0, 0),), leg_R=((r(-10), 0, 0),), body=((r(4), 0, 0),), tail=((r(-35), 0, 0),), head=((r(-2), 0, 0),))),
    (48, P(root=((0, 0, 0), (0, 0, -0.02)), arm_L=((r(-172), 0, r(-6)),), arm_R=((r(-172), 0, r(6)),), leg_L=((r(-12), 0, 0),), leg_R=((r(6), 0, 0),), body=((r(-3), 0, 0),), tail=((r(-25), 0, 0),), head=((r(-6), 0, 0),))),
])
# grabbing a piece off a pole: one paw reaches out, closes, and tucks the cloth under the other arm
clip('grab', [
    (1, P(arm_R=((r(-60), 0, 0),), arm_L=((r(-20), 0, 0),), body=((0, 0, 0),))),
    (5, P(arm_R=((r(-125), 0, r(25)),), arm_L=((r(-30), 0, r(-10)),), body=((r(8), 0, r(-8)),), head=((r(-8), 0, r(-10)),), ear_L=((r(15), 0, 0),), ear_R=((r(15), 0, 0),))),
    (9, P(arm_R=((r(-110), 0, r(20)),), arm_L=((r(-30), 0, r(-10)),), body=((r(6), 0, r(-6)),), head=((r(-4), 0, r(-6)),))),
    (15, P(arm_R=((r(-45), 0, r(-35)),), arm_L=((r(-55), 0, r(30)),), body=((r(-4), 0, 0),), head=((r(4), 0, 0),))),
])
# catching a piece out of the air: both arms flung up wide, then hugged in to the chest
clip('catch', [
    (1, P(arm_L=((r(-140), 0, r(-45)),), arm_R=((r(-140), 0, r(45)),), body=((r(-10), 0, 0),), head=((r(-18), 0, 0),), ear_L=((r(-20), 0, 0),), ear_R=((r(-20), 0, 0),), leg_L=((r(-20), 0, 0),))),
    (6, P(arm_L=((r(-155), 0, r(-15)),), arm_R=((r(-155), 0, r(15)),), body=((r(-14), 0, 0),), head=((r(-22), 0, 0),), leg_L=((r(-25), 0, 0),), leg_R=((r(10), 0, 0),))),
    (12, P(arm_L=((r(-70), 0, r(35)),), arm_R=((r(-70), 0, r(-35)),), body=((r(10), 0, 0),), head=((r(8), 0, 0),), ear_L=((r(25), 0, 0),), ear_R=((r(25), 0, 0),))),
    (18, P(arm_L=((r(-60), 0, r(30)),), arm_R=((r(-60), 0, r(-30)),), body=((r(4), 0, 0),))),
])
# pulling up onto a ledge or pole: hands on top, elbows push down, the body comes up and over
clip('pull-up', [
    (1, P(root=((0, 0, 0), (0, 0, -0.12)), arm_L=((r(-175), 0, 0),), arm_R=((r(-175), 0, 0),), body=((r(-8), 0, 0),), leg_L=((r(10), 0, 0),), leg_R=((r(10), 0, 0),), head=((r(-15), 0, 0),))),
    (7, P(root=((0, 0, 0), (0, 0, -0.04)), arm_L=((r(-100), 0, r(-20)),), arm_R=((r(-100), 0, r(20)),), body=((r(18), 0, 0),), leg_L=((r(-45), 0, 0),), leg_R=((r(5), 0, 0),), head=((r(-5), 0, 0),))),
    (12, P(root=((0, 0, 0), (0, 0, 0)), arm_L=((r(-25), 0, r(-25)),), arm_R=((r(-25), 0, r(25)),), body=((r(8), 0, 0),), leg_L=((r(-20), 0, 0),), leg_R=((r(-20), 0, 0),))),
    (16, P()),
])
# a missed jump, caught: one paw snags the hold, the body swings under it, legs kicking, ears pinned back
clip('caught', [
    (1, P(root=((0, 0, 0), (0, 0, -0.08)), arm_L=((r(-178), 0, r(-4)),), arm_R=((r(-40), 0, r(60)),), body=((r(-20), 0, r(8)),), leg_L=((r(-40), 0, 0),), leg_R=((r(30), 0, 0),), ear_L=((r(-40), 0, 0),), ear_R=((r(-40), 0, 0),), tail=((r(-40), 0, 0),), head=((r(-20), 0, 0),))),
    (8, P(root=((0, 0, 0), (0, 0, -0.04)), arm_L=((r(-176), 0, r(-4)),), arm_R=((r(-90), 0, r(40)),), body=((r(15), 0, r(-6)),), leg_L=((r(25), 0, 0),), leg_R=((r(-30), 0, 0),), ear_L=((r(-25), 0, 0),), ear_R=((r(-25), 0, 0),), tail=((r(-10), 0, 0),))),
    (16, P(root=((0, 0, 0), (0, 0, -0.05)), arm_L=((r(-176), 0, r(-4)),), arm_R=((r(-150), 0, r(10)),), body=((r(-8), 0, r(3)),), leg_L=((r(-15), 0, 0),), leg_R=((r(10), 0, 0),), ear_L=((r(-10), 0, 0),), ear_R=((r(-10), 0, 0),), tail=((r(-20), 0, 0),))),
    (26, P(root=((0, 0, 0), (0, 0, -0.02)), arm_L=((r(-170), 0, r(-6)),), arm_R=((r(-170), 0, r(6)),), body=((r(2), 0, 0),), leg_L=((r(-6), 0, 0),), leg_R=((r(4), 0, 0),))),
])
# falling after a missed jump: arms and legs flailing, ears straight up
clip('fall', [
    (1, P(arm_L=((r(-160), 0, r(-50)),), arm_R=((r(-120), 0, r(60)),), leg_L=((r(-40), 0, r(10)),), leg_R=((r(30), 0, r(-10)),), ear_L=((r(-45), 0, r(-10)),), ear_R=((r(-45), 0, r(10)),), body=((r(-15), 0, 0),), tail=((r(-50), 0, 0),))),
    (5, P(arm_L=((r(-120), 0, r(-60)),), arm_R=((r(-160), 0, r(50)),), leg_L=((r(30), 0, r(-10)),), leg_R=((r(-40), 0, r(10)),), ear_L=((r(-50), 0, r(10)),), ear_R=((r(-50), 0, r(-10)),), body=((r(-10), 0, 0),), tail=((r(-55), 0, 0),))),
    (9, P(arm_L=((r(-160), 0, r(-50)),), arm_R=((r(-120), 0, r(60)),), leg_L=((r(-40), 0, r(10)),), leg_R=((r(30), 0, r(-10)),), ear_L=((r(-45), 0, r(-10)),), ear_R=((r(-45), 0, r(10)),), body=((r(-15), 0, 0),), tail=((r(-50), 0, 0),))),
])
# Enzo pushing a bamboo pole out of a window: both paws on the pole, leaning in, a big shove
clip('push', [
    (1, P(root=((0, 0, 0), (0, 0.04, 0)), arm_L=((r(-70), 0, r(12)),), arm_R=((r(-70), 0, r(-12)),), body=((r(-6), 0, 0),), leg_L=((r(-15), 0, 0),), leg_R=((r(20), 0, 0),))),
    (9, P(root=((0, 0, 0), (0, -0.06, -0.01)), arm_L=((r(-95), 0, r(6)),), arm_R=((r(-95), 0, r(-6)),), body=((r(22), 0, 0),), leg_L=((r(-30), 0, 0),), leg_R=((r(35), 0, 0),), head=((r(8), 0, 0),), ear_L=((r(20), 0, 0),), ear_R=((r(20), 0, 0),), tail=((r(-15), 0, 0),))),
    (14, P(root=((0, 0, 0), (0, -0.07, -0.01)), arm_L=((r(-100), 0, r(4)),), arm_R=((r(-100), 0, r(-4)),), body=((r(24), 0, 0),), leg_L=((r(-30), 0, 0),), leg_R=((r(35), 0, 0),))),
    (22, P(root=((0, 0, 0), (0, 0, 0)), arm_L=((r(-30), 0, 0),), arm_R=((r(-30), 0, 0),), body=((r(2), 0, 0),))),
])
# pulling a pole in: paws reach out, grip, and haul back hand over hand, leaning back
clip('pull', [
    (1, P(root=((0, 0, 0), (0, -0.05, 0)), arm_L=((r(-100), 0, r(8)),), arm_R=((r(-100), 0, r(-8)),), body=((r(18), 0, 0),), head=((r(6), 0, 0),))),
    (8, P(root=((0, 0, 0), (0, 0.04, -0.01)), arm_L=((r(-40), 0, r(20)),), arm_R=((r(-85), 0, r(-8)),), body=((r(-14), 0, 0),), leg_L=((r(-25), 0, 0),), leg_R=((r(20), 0, 0),), head=((r(-6), 0, 0),), tail=((r(25), 0, 0),))),
    (14, P(root=((0, 0, 0), (0, 0.06, -0.01)), arm_L=((r(-85), 0, r(8)),), arm_R=((r(-40), 0, r(-20)),), body=((r(-18), 0, 0),), leg_L=((r(-25), 0, 0),), leg_R=((r(20), 0, 0),), head=((r(-8), 0, 0),), tail=((r(28), 0, 0),))),
    (22, P(root=((0, 0, 0), (0, 0.02, 0)), arm_L=((r(-30), 0, r(25)),), arm_R=((r(-30), 0, r(-25)),), body=((r(-4), 0, 0),))),
])
# carrying the laundry basket in front, arms round it, a quick waddle
clip('carry', [
    (1, P(root=((0, 0, 0), (0, 0, 0)), arm_L=((r(-75), 0, r(30)),), arm_R=((r(-75), 0, r(-30)),), body=((r(-8), 0, 0),), leg_L=((r(-30), 0, 0),), leg_R=((r(30), 0, 0),), head=((r(-4), 0, r(4)),))),
    (5, P(root=((0, 0, 0), (0, 0, 0.025)), arm_L=((r(-78), 0, r(30)),), arm_R=((r(-78), 0, r(-30)),), body=((r(-10), 0, 0),))),
    (9, P(root=((0, 0, 0), (0, 0, 0)), arm_L=((r(-75), 0, r(30)),), arm_R=((r(-75), 0, r(-30)),), body=((r(-8), 0, 0),), leg_L=((r(30), 0, 0),), leg_R=((r(-30), 0, 0),), head=((r(-4), 0, r(-4)),))),
    (13, P(root=((0, 0, 0), (0, 0, 0.025)), arm_L=((r(-78), 0, r(30)),), arm_R=((r(-78), 0, r(-30)),), body=((r(-10), 0, 0),))),
    (17, P(root=((0, 0, 0), (0, 0, 0)), arm_L=((r(-75), 0, r(30)),), arm_R=((r(-75), 0, r(-30)),), body=((r(-8), 0, 0),), leg_L=((r(-30), 0, 0),), leg_R=((r(30), 0, 0),), head=((r(-4), 0, r(4)),))),
])
# cheering at the end of the round: hops with both arms pumping
clip('cheer', [
    (1, P(root=((0, 0, 0), (0, 0, -0.03)), arm_L=((r(-150), 0, r(-35)),), arm_R=((r(-100), 0, r(35)),), body=((r(5), 0, 0),), ear_L=((r(10), 0, 0),), ear_R=((r(10), 0, 0),))),
    (7, P(root=((0, 0, 0), (0, 0, 0.12)), arm_L=((r(-170), 0, r(-25)),), arm_R=((r(-170), 0, r(25)),), body=((r(-8), 0, 0),), leg_L=((r(20), 0, 0),), leg_R=((r(20), 0, 0),), ear_L=((r(-25), 0, 0),), ear_R=((r(-25), 0, 0),), tail=((r(-30), 0, 0),), head=((r(-10), 0, 0),))),
    (13, P(root=((0, 0, 0), (0, 0, -0.03)), arm_L=((r(-100), 0, r(-35)),), arm_R=((r(-150), 0, r(35)),), body=((r(5), 0, 0),), ear_L=((r(10), 0, 0),), ear_R=((r(10), 0, 0),))),
    (19, P(root=((0, 0, 0), (0, 0, 0.12)), arm_L=((r(-170), 0, r(-25)),), arm_R=((r(-170), 0, r(25)),), body=((r(-8), 0, 0),), leg_L=((r(20), 0, 0),), leg_R=((r(20), 0, 0),), ear_L=((r(-25), 0, 0),), ear_R=((r(-25), 0, 0),), tail=((r(-30), 0, 0),), head=((r(-10), 0, 0),))),
    (25, P(root=((0, 0, 0), (0, 0, -0.03)), arm_L=((r(-150), 0, r(-35)),), arm_R=((r(-100), 0, r(35)),), body=((r(5), 0, 0),), ear_L=((r(10), 0, 0),), ear_R=((r(10), 0, 0),))),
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
