# Skyline Guardians, chapters round, Orchard Road (packet A-orchard): turns the Codex paintings from
# art/skyline_orchard_paint.sh into the district's webp tiles.
#   python3 art/skyline_orchard_tex.py <src>
# Writes into public/art/skyline/orchard/ each day tile (512 px; ion-led, the LED front, 1024), and into
# public/art/skyline/night/orchard/ its night pair: <tile>.webp, the night painting (the scene swaps it in for the day
# tile's map), and <tile>-lit.webp, its lit windows (or bulbs, or LED wall) only, the rest black: the emissive map, faded
# in at night (lib/skyline-night-scene.ts). A pixel is lit when it is bright, as art/skyline_night_tex.py decides it.
import os, sys
import numpy as np
from PIL import Image
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); ART = os.path.join(ROOT, 'public', 'art', 'skyline')
DAY, NIGHT = os.path.join(ART, 'orchard'), os.path.join(ART, 'night', 'orchard'); src = sys.argv[1]
os.makedirs(DAY, exist_ok=True); os.makedirs(NIGHT, exist_ok=True)
TILES = {'ion-led': 1024, 'ngee-ann': 512, 'wisma-blue': 512, 'paragon': 512, 'mandarin': 512, 'plaza-sing': 512, 'istana-wall': 512, 'xmas-bulbs': 512}
# how bright a night pixel must be to glow (from, over): the LED wall and the bulbs are lit through and through, so their
# threshold is lower than the windows'
LIT = {'ion-led': (0.3, 0.2), 'xmas-bulbs': (0.42, 0.2)}

def save(d, name, im, q=82):
    p = os.path.join(d, name + '.webp'); im.save(p, 'WEBP', quality=q, method=6); print(os.path.relpath(p, ART), im.size, os.path.getsize(p))

for t, size in TILES.items():
    save(DAY, t, Image.open(os.path.join(src, t + '.png')).convert('RGB').resize((size, size), Image.LANCZOS))
    im = Image.open(os.path.join(src, f'night-{t}.png')).convert('RGB').resize((size, size), Image.LANCZOS); save(NIGHT, t, im)
    a = np.asarray(im).astype(np.float32) / 255; lum = a @ np.array([0.3, 0.55, 0.15], np.float32)
    lo, span = LIT.get(t, (0.36, 0.22)); m = np.clip((lum - lo) / span, 0, 1) ** 1.4
    save(NIGHT, t + '-lit', Image.fromarray((a * m[..., None] * 255).clip(0, 255).astype(np.uint8)), 80)
