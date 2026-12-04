# Skyline Guardians, districts round: builds the ball-built hero (bones and clips for painted_rig.py) with the clips of
# skyline_clips_v2.py instead of skyline_clips.py, leaving chinchilla.py untouched. Same arguments as chinchilla.py:
#   blender -b -P art/blender/skyline_hero_v2.py -- --who dora --outfit skyline --fluff --out old-dora-sk2.glb
import os
HERE = os.path.dirname(os.path.abspath(__file__)); path = os.path.join(HERE, 'chinchilla.py')
code = open(path).read().replace("'skyline_clips.py'", "'skyline_clips_v2.py'")
assert 'skyline_clips_v2.py' in code
exec(compile(code, path, 'exec'), {'__name__': '__main__', '__file__': path})
