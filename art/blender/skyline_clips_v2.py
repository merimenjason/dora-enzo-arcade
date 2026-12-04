# Skyline Guardians, districts round: the hero clips with a new strafe. Runs in chinchilla.py's namespace like
# skyline_clips.py (skyline_hero_v2.py points chinchilla.py here instead): every clip of skyline_clips.py except the two
# strafes, then a strafe that leans rather than tumbles. The scene already banks the whole figure about 22 degrees
# (tilt.r = sx * 0.38 in lib/skyline-scene.ts), so the clip only adds a small lean of its own: the body tips 12 to 15
# degrees into the slide and a little forwards, the head stays almost level, the arms stay close (the leading one a
# little out for balance), and the legs and tail trail together behind the slide with a slow sway.
import os
_clip = clip
def clip(name, frames):  # noqa: F811 (skip the old strafes; everything else as before)
    if not name.startswith('sk-strafe-'): _clip(name, frames)
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'skyline_clips.py')).read())
clip = _clip
for side, s in (('l', 1), ('r', -1)):
    lead, tuck = (('arm_L', 'arm_R') if s > 0 else ('arm_R', 'arm_L'))
    def pose(roll, sway, legx, lead=lead, tuck=tuck, s=s):
        return P(**{
            'body': ((r(8), r(4 * s), r(-roll * s)),), 'head': ((r(-6), 0, r((roll - 3) * s)),),
            lead: ((r(-16), 0, r(30 * s)),), tuck: ((r(8), 0, r(10 * s)),),
            'leg_L': ((r(legx), 0, r((6 + sway) * s)),), 'leg_R': ((r(legx - 6), 0, r((6 + sway) * s)),),
            'tail': ((r(-12), 0, r((14 + sway) * s)),), 'ear_L': ((r(10), r(12 * s), 0),), 'ear_R': ((r(10), r(12 * s), 0),),
        })
    loop(f'sk-strafe-{side}', [(1, pose(12, 0, 18)), (18, pose(15, 5, 24))], 36)
