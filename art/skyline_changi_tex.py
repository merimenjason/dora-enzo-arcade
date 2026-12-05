# Skyline Guardians, chapters round (packet A-changi): turns the Codex paintings from art/skyline_changi_paint.sh into
# Jewel Changi's webp files.
#   python3 art/skyline_changi_tex.py <src>
# Writes into public/art/skyline/changi/:
#   jewel-glass                          Jewel's diamond-gridded glass, 1024 square
#   vortex-water, terminal, tower, runway the tiles, 512 square
#   jet-sia      the jet's livery, a 1024 square atlas: the fuselage's side in the top half (it wraps left to right) and the
#                tail fin, cut out of its green-screen painting with the green filled in navy, in the bottom half
# and into public/art/skyline/night/changi/, as art/skyline_night_tex.py does for the city's facades:
#   <tile>.webp       each tile at night (the scene swaps it in for the day tile's map)
#   <tile>-lit.webp   the same tile's lit windows, lamps and lights only, the rest black: the emissive map
import os, sys
import numpy as np
from PIL import Image
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); ART = os.path.join(ROOT, 'public', 'art', 'skyline')
OUT = os.path.join(ART, 'changi'); NIGHT = os.path.join(ART, 'night', 'changi'); src = sys.argv[1]
os.makedirs(OUT, exist_ok=True); os.makedirs(NIGHT, exist_ok=True)
TILES = {'jewel-glass': 1024, 'vortex-water': 512, 'terminal': 512, 'tower': 512, 'runway': 512}
# the jet-sia atlas: where the fin sits in its bottom half (u0, v0, u1, v1 in uv, v up), for art/blender/skyline_changi.py
FIN_BOX = (0.0, 0.0, 1.0, 0.5)

def save(d, name, im, q=82):
    p = os.path.join(d, name + '.webp'); im.save(p, 'WEBP', quality=q, method=6); print(os.path.relpath(p, ART), im.size, os.path.getsize(p))

def lit(im, lo=0.36, span=0.22):
    """the lit parts of a night painting: bright pixels kept, the dark walls and frames black (as art/skyline_night_tex.py)"""
    a = np.asarray(im).astype(np.float32) / 255; lum = a @ np.array([0.3, 0.55, 0.15], np.float32)
    m = np.clip((lum - lo) / span, 0, 1) ** 1.4
    return Image.fromarray((a * m[..., None] * 255).clip(0, 255).astype(np.uint8))

def fin(path):
    """the tail fin: the painting's non-green part cropped to its box, the green round it filled with the fin's navy (so a uv
    that strays past the painted edge shows navy, not green), squeezed to 1024 x 512"""
    a = np.asarray(Image.open(path).convert('RGB')).astype(np.int32); g = (a[..., 1] - np.maximum(a[..., 0], a[..., 2])) > 60
    ys, xs = np.where(~g); a = a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; g = g[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    navy = np.median(a[~g & (a[..., 2] > a[..., 0] + 30)], axis=0) if (~g & (a[..., 2] > a[..., 0] + 30)).any() else np.array([24, 40, 92])
    a[g] = navy
    return Image.fromarray(a.astype(np.uint8)).resize((1024, 512), Image.LANCZOS), (xs.max() - xs.min() + 1) / (ys.max() - ys.min() + 1)

def atlas(body, tail):
    im = Image.new('RGB', (1024, 1024)); im.paste(Image.open(os.path.join(src, body + '.png')).convert('RGB').resize((1024, 512), Image.LANCZOS), (0, 0))
    f, aspect = fin(os.path.join(src, tail + '.png')); im.paste(f, (0, 512)); return im, aspect

for n, s in TILES.items():
    save(OUT, n, Image.open(os.path.join(src, n + '.png')).convert('RGB').resize((s, s), Image.LANCZOS), 84 if s > 512 else 82)
    im = Image.open(os.path.join(src, f'night-{n}.png')).convert('RGB').resize((s, s), Image.LANCZOS); save(NIGHT, n, im)
    save(NIGHT, n + '-lit', lit(im, *((0.42, 0.25) if n == 'jewel-glass' else (0.36, 0.22))), 80)
day, aspect = atlas('jet-body', 'jet-tail'); save(OUT, 'jet-sia', day, 84)
night, _ = atlas('night-jet-body', 'night-jet-tail'); save(NIGHT, 'jet-sia', night, 84)
# lit: the cabin windows and the floodlit gold bird only (the body's floodlit white stays unlit)
a = np.asarray(night).astype(np.float32) / 255; warm = np.clip((a[..., 0] - a[..., 2] - 0.1) / 0.2, 0, 1) * np.clip((a.max(2) - 0.45) / 0.2, 0, 1)
save(NIGHT, 'jet-sia-lit', Image.fromarray((a * warm[..., None] * 255).clip(0, 255).astype(np.uint8)), 80)
print('fin aspect (w/h)', round(float(aspect), 3))
