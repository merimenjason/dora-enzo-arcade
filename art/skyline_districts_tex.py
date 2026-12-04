# Skyline Guardians, districts round: turns the Codex paintings (art/skyline_districts_paint.py) into the game's webp
# files in public/art/skyline/, and derives the water normal map from the bay water painting.
#   python3 art/skyline_districts_tex.py <src>
# Tiles (repeating surfaces) go to 512 px; one-off paintings keep their shape at up to 1024 px; the two skies are 2048
# wide like sky.webp; sprites keep their alpha. Hero repaints are baked into dora-v2.glb and enzo-v2.glb instead
# (art/blender/skyline_heroes_v2.sh), so they are not converted here.
import os, sys
import numpy as np
from PIL import Image, ImageFilter
src = sys.argv[1]; out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'art', 'skyline'); os.makedirs(out, exist_ok=True)
TILES = ['hdb', 'glass-c', 'glass-d', 'colonial', 'roof-tile', 'canopy', 'temple-red', 'peoples-park', 'pinnacle', 'hawker-roof', 'stadium', 'indoor-stadium',
         'dome-glass', 'cloud-forest', 'bridge-iron', 'stone', 'scales', 'water-bay', 'water-river', 'grass', 'road', 'bark', 'bumboat', 'bus', 'mrt', 'car',
         'panel-dora', 'panel-enzo', 'shophouse-a', 'shophouse-b', 'shophouse-c', 'shophouse-d']
PAINT = {'warehouse': 1024, 'gopuram': 1024, 'waterfall': 512}  # (merlion-face was dropped: the face is modelled)
SKY = ['sky-golden', 'sky-dusk']
SPRITES = ['raintree', 'palm']
def save(name, im, q=82):
    im.save(os.path.join(out, name + '.webp'), 'WEBP', quality=q, method=6); print(name, im.size)
for n in TILES: save(n, Image.open(os.path.join(src, n + '.png')).convert('RGB').resize((512, 512), Image.LANCZOS))
for n, w in PAINT.items():
    im = Image.open(os.path.join(src, n + '.png')).convert('RGB'); im.thumbnail((w, w), Image.LANCZOS); save(n, im)
for n in SKY:
    im = Image.open(os.path.join(src, n + '.png')).convert('RGB'); im.thumbnail((2048, 2048), Image.LANCZOS); save(n, im)
for n in SPRITES:
    im = Image.open(os.path.join(src, n + '.png')).convert('RGBA'); im.thumbnail((512, 512), Image.LANCZOS); save(n, im, 85)
# the water normal map: the bay painting's brightness taken as height (the ripple crests are its light bands), blurred,
# then turned into a tangent-space normal map that tiles like the painting
h = np.asarray(Image.open(os.path.join(src, 'water-bay.png')).convert('L').resize((512, 512), Image.LANCZOS).filter(ImageFilter.GaussianBlur(2.5)), dtype=np.float32) / 255
dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 2.5; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 2.5
n = np.stack([-dx, dy, np.ones_like(h)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
save('water-normal', Image.fromarray(((n * 0.5 + 0.5) * 255).astype(np.uint8)), 90)
