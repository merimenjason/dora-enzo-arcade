# Skyline Guardians: turns the Codex paintings into the game's webp files in public/art/skyline/.
#   python3 art/skyline_tex.py <src>
# <src> holds the PNGs Codex painted (one per name below; see art/blender/README.md, "Skyline Guardians").
# Tiles (repeating surfaces) go to 512 px, sprites and props keep their alpha, the menu screens stay wide.
import os, sys
from PIL import Image
src = sys.argv[1]; out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'art', 'skyline'); os.makedirs(out, exist_ok=True)
TILES = ['drone-shell', 'mech-metal', 'hazard', 'panel', 'glass-a', 'glass-b', 'mbs-facade', 'esplanade', 'lotus', 'supertree', 'water', 'plaza', 'steel', 'roof']
SPRITES = ['drone-eye', 'fan', 'lattice', 'mech-face', 'pad', 'ring', 'satay', 'worker-fall', 'worker-held', 'arrow',
           'fx-beam', 'fx-blast', 'fx-boom', 'fx-spark', 'fx-thrust', 'fx-warn']
WIDE = {'sky': 2048, 'hawker': 1024, 'start': 1600, 'results': 1600, 'fail': 1600}
HUD = ['hud-dora', 'hud-enzo', 'hud-ring', 'hud-pad', 'hud-drone', 'hud-worker', 'hud-boss', 'hud-cell']
def save(name, im, q=82):
    im.save(os.path.join(out, name + '.webp'), 'WEBP', quality=q, method=6); print(name, im.size)
for n in TILES: save(n, Image.open(os.path.join(src, n + '.png')).convert('RGB').resize((512, 512), Image.LANCZOS))
for n in SPRITES:
    im = Image.open(os.path.join(src, n + '.png')).convert('RGBA'); im.thumbnail((512, 512), Image.LANCZOS); save(n, im, 85)
for n, w in WIDE.items():
    im = Image.open(os.path.join(src, n + '.png')); im = im.convert('RGBA' if im.mode == 'RGBA' else 'RGB'); im.thumbnail((w, w), Image.LANCZOS); save(n, im)
for n in HUD:
    im = Image.open(os.path.join(src, n + '.png')).convert('RGBA'); im.thumbnail((192, 192), Image.LANCZOS); save(n, im, 88)
# the SkyPark deck seen from above: the deck strip of the SkyPark painting, turned to run along the deck's length
im = Image.open(os.path.join(src, 'skypark.png')).convert('RGB'); w, h = im.size
save('skypark-top', im.crop((round(w * 0.03), round(h * 0.17), round(w * 0.975), round(h * 0.71))).transpose(Image.Transpose.ROTATE_90).resize((384, 2048), Image.LANCZOS))
