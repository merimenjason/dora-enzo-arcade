# Skyline Guardians, chapters round (packet A-eastcoast): turns the Codex paintings from art/skyline_eastcoast_paint.sh into
# East Coast Park's webp files.
#   python3 art/skyline_eastcoast_tex.py <src>
# Writes into public/art/skyline/eastcoast/ the five tiles at 512 square: hdb-slab, casuarina, ship-hull, containers and
# jetty-deck; and into public/art/skyline/night/eastcoast/, as art/skyline_night_tex.py does for the city's facades:
#   <tile>.webp       each tile at night (the scene swaps it in for the day tile's map)
#   <tile>-lit.webp   the same tile's lit windows, portholes and floodlit patches only, the rest black: the emissive map
# The moonlit casuarina foliage and jetty deck have nothing lit, so their -lit maps are black (kept so every tile has its pair).
import os, sys
import numpy as np
from PIL import Image
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); ART = os.path.join(ROOT, 'public', 'art', 'skyline')
OUT = os.path.join(ART, 'eastcoast'); NIGHT = os.path.join(ART, 'night', 'eastcoast'); src = sys.argv[1]
os.makedirs(OUT, exist_ok=True); os.makedirs(NIGHT, exist_ok=True)
TILES = ['hdb-slab', 'casuarina', 'ship-hull', 'containers', 'jetty-deck']
DARK = {'casuarina', 'jetty-deck'}   # nothing lit at night

def save(d, name, im, q=82):
    p = os.path.join(d, name + '.webp'); im.save(p, 'WEBP', quality=q, method=6); print(os.path.relpath(p, ART), im.size, os.path.getsize(p))

def lit(im, lo=0.36, span=0.22):
    """the lit parts of a night painting: bright pixels kept, the dark walls and frames black (as art/skyline_night_tex.py)"""
    a = np.asarray(im).astype(np.float32) / 255; lum = a @ np.array([0.3, 0.55, 0.15], np.float32)
    m = np.clip((lum - lo) / span, 0, 1) ** 1.4
    return Image.fromarray((a * m[..., None] * 255).clip(0, 255).astype(np.uint8))

for n in TILES:
    save(OUT, n, Image.open(os.path.join(src, n + '.png')).convert('RGB').resize((512, 512), Image.LANCZOS))
    im = Image.open(os.path.join(src, f'night-{n}.png')).convert('RGB').resize((512, 512), Image.LANCZOS); save(NIGHT, n, im)
    save(NIGHT, n + '-lit', Image.new('RGB', (64, 64)) if n in DARK else lit(im), 80)
