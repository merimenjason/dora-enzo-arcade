# Skyline Guardians, districts round: draws supertree-lattice.webp, the Supertree canopy's steel lattice, as a tiling
# 512 px sprite with alpha (the gaps are clear, so the scene alpha-tests it and the sky shows through the canopy).
# Drawn rather than painted, so the lines stay crisp and tile exactly.
#   python3 art/skyline_lattice_tex.py
import os
from PIL import Image, ImageDraw, ImageFilter
N, CELLS = 512, 4
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'art', 'skyline', 'supertree-lattice.webp')
big = N * 2; im = Image.new('RGBA', (big, big), (0, 0, 0, 0)); d = ImageDraw.Draw(im); c = big // CELLS
DARK, MID, LIGHT = (92, 22, 88, 255), (176, 46, 150, 255), (236, 120, 210, 255)
def lines(col, w):
    for k in range(-CELLS, 2 * CELLS + 1):  # the diagonals both ways, drawn past the edges so they wrap
        d.line([(k * c, 0), (k * c + big, big)], fill=col, width=w); d.line([(k * c, big), (k * c + big, 0)], fill=col, width=w)
    for k in range(CELLS + 1): d.line([(0, k * c), (big, k * c)], fill=col, width=w)  # the rings
for col, w in ((DARK, 30), (MID, 20), (LIGHT, 6)): lines(col, w)
for i in range(CELLS + 1):  # bolted nodes where the lattice crosses
    for j in range(CELLS + 1):
        x, y = i * c, j * c; d.ellipse([x - 16, y - 16, x + 16, y + 16], fill=DARK); d.ellipse([x - 10, y - 10, x + 10, y + 10], fill=LIGHT)
im = im.resize((N, N), Image.LANCZOS)
a = im.getchannel('A').point(lambda v: 255 if v > 110 else 0); im.putalpha(a)  # a clean cut for alpha testing
im.save(out, 'WEBP', quality=90, method=6, exact=True); print(out, im.size)
