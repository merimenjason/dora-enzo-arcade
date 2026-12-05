# Skyline Guardians, chapters round (packet A-sentosa): turns the Codex paintings from art/skyline_sentosa_paint.sh into
# Sentosa's webp files.
#   python3 art/skyline_sentosa_tex.py <src>
# Writes into public/art/skyline/sentosa/:
#   vivocity, hardrock, crockfords, sand, beach-hut, cabin-red   the tiles, 512 square
#   uss-band     the globe's lettered ring, 1024 x 128: the band cut out of its green-screen painting
#   uss-globe    the globe's map, 1024 x 512 (embedded in sentosa.glb too; kept here as the source art/skyline_sentosa.py loads)
# and into public/art/skyline/night/sentosa/, as art/skyline_night_tex.py does for the city's facades:
#   <tile>.webp       each tile at night (the scene swaps it in for the day tile's map)
#   <tile>-lit.webp   the same tile's lit windows, lamps and letters only, the rest black: the emissive map
import os, sys
import numpy as np
from PIL import Image
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); ART = os.path.join(ROOT, 'public', 'art', 'skyline')
OUT = os.path.join(ART, 'sentosa'); NIGHT = os.path.join(ART, 'night', 'sentosa'); src = sys.argv[1]
os.makedirs(OUT, exist_ok=True); os.makedirs(NIGHT, exist_ok=True)
TILES = ['vivocity', 'hardrock', 'crockfords', 'sand', 'beach-hut', 'cabin-red']

def save(d, name, im, q=82):
    p = os.path.join(d, name + '.webp'); im.save(p, 'WEBP', quality=q, method=6); print(os.path.relpath(p, ART), im.size, os.path.getsize(p))

def band(im):
    """the ring's band: the rows that are mostly not green screen, cut out and stretched to 1024 x 128"""
    a = np.asarray(im.convert('RGB')).astype(np.int32); g = (a[..., 1] - np.maximum(a[..., 0], a[..., 2])) > 60
    rows = np.where((~g).mean(axis=1) > 0.6)[0]; cols = np.where((~g[rows]).mean(axis=0) > 0.5)[0]
    return im.convert('RGB').crop((cols[0], rows[0], cols[-1] + 1, rows[-1] + 1)).resize((1024, 128), Image.LANCZOS)

def lit(im, lo=0.36, span=0.22):
    """the lit parts of a night painting: bright pixels kept, the dark walls and frames black (as art/skyline_night_tex.py)"""
    a = np.asarray(im).astype(np.float32) / 255; lum = a @ np.array([0.3, 0.55, 0.15], np.float32)
    m = np.clip((lum - lo) / span, 0, 1) ** 1.4
    return Image.fromarray((a * m[..., None] * 255).clip(0, 255).astype(np.uint8))

for n in TILES:
    save(OUT, n, Image.open(os.path.join(src, n + '.png')).convert('RGB').resize((512, 512), Image.LANCZOS))
    im = Image.open(os.path.join(src, f'night-{n}.png')).convert('RGB').resize((512, 512), Image.LANCZOS); save(NIGHT, n, im)
    # moonlit sand has nothing lit: its emissive is black, kept so every night tile has its pair
    save(NIGHT, n + '-lit', lit(im) if n != 'sand' else Image.new('RGB', (64, 64)), 80)
save(OUT, 'uss-band', band(Image.open(os.path.join(src, 'uss-band.png'))), 86)
# the ring at night: Codex kept the band bright, so it is shaded down to night blue here, and only the chrome letters and
# rims (bright and grey, where the band is saturated blue) light up
nb = band(Image.open(os.path.join(src, 'night-uss-band.png'))); a = np.asarray(nb).astype(np.float32) / 255
sat = (a.max(2) - a.min(2)) / (a.max(2) + 1e-4); chrome = np.clip((a.mean(2) - 0.45) / 0.25, 0, 1) * np.clip((0.55 - sat) / 0.25, 0, 1)
night = a * (0.35 + 0.65 * chrome[..., None]) * np.array([0.8, 0.85, 1.0], np.float32)
save(NIGHT, 'uss-band', Image.fromarray((night * 255).clip(0, 255).astype(np.uint8)), 86)
save(NIGHT, 'uss-band-lit', Image.fromarray((a * chrome[..., None] * 255).clip(0, 255).astype(np.uint8)), 84)
save(OUT, 'uss-globe', Image.open(os.path.join(src, 'uss-globe.png')).convert('RGB').resize((1024, 512), Image.LANCZOS), 84)
ng = Image.open(os.path.join(src, 'night-uss-globe.png')).convert('RGB').resize((1024, 512), Image.LANCZOS); save(NIGHT, 'uss-globe', ng, 84); save(NIGHT, 'uss-globe-lit', lit(ng, 0.4, 0.3), 80)
