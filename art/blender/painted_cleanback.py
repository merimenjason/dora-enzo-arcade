# python3 cleanback.py views.json : writes <back>-clean.png next to the back painting, with its painted tail taken out.
# The tail is what breaks the painting's left-right symmetry: where a pixel and its mirror differ and it is the one
# nearer the fur colour, it takes its mirror's colour. painted_rig.py uses the -clean file when it is there.
import json, sys
from PIL import Image
V = json.load(open(sys.argv[1])); img, bb, _ = V['back']
im = Image.open(img).convert('RGB'); W, H = im.size; px = im.load()
x0, y0, x1, y1, hx0, hx1 = bb[0]*W, bb[1]*H, bb[2]*W, bb[3]*H, bb[4]*W, bb[5]*H
cx = (hx0 + hx1) / 2; fw = x1 - x0
# fur colour: the back of the head
hs = sorted(px[int(cx + dx), int(y0 + 0.30*(y1-y0) + dy)] for dx in range(-20, 21, 4) for dy in range(-20, 21, 4))
fur = hs[len(hs)//2]
def isfur(c): return sum((a-b)**2 for a, b in zip(c, fur)) < 48**2
def d(a, b): return sum((p-q)**2 for p, q in zip(a, b)) ** 0.5
out = im.copy(); po = out.load(); mask = set()
# the painting is near enough symmetric that the tail is what differs from its mirror: of the two, the one nearer fur is tail
for y in range(int(y0 + 0.38*(y1-y0)), int(y0 + 0.92*(y1-y0))):
    for x in range(int(cx - 0.08*fw), int(cx + 0.31*fw)):   # the tail's reach: the centre line to past its curl, short of the arm
        p = px[x, y]; q = px[int(2*cx - x), y]
        if d(p, q) > 40 and d(p, fur) < d(q, fur) - 10 and d(p, fur) < 120: mask.add((x, y))
grow = set(mask)
for (x, y) in mask:
    for dx in (-2, -1, 0, 1, 2):
        for dy in (-2, -1, 0, 1, 2): grow.add((x+dx, y+dy))
for (x, y) in grow: po[x, y] = px[int(2*cx - x), y]
# on the centre line the tail's root is its own mirror, so the pass above leaves it. The clothes run in horizontal bands
# (tunic, sash, trousers), so along each row, fur-like pixels (pale and grey) near the centre are filled from the cloth
# either side. A row that is pale all the way across (a white singlet) is cloth, and is left alone.
def furlike(c): return max(c) - min(c) < 48 and sum(c) > 300
px2 = out.copy().load(); hw = int(0.13*fw)
for y in range(int(y0 + 0.38*(y1-y0)), int(y0 + 0.92*(y1-y0))):
    xs = [x for x in range(int(cx) - hw, int(cx) + hw) if furlike(px2[x, y])]
    if not xs: continue
    a, b = xs[0] - 4, xs[-1] + 4
    if furlike(px2[a - 6, y]) or furlike(px2[b + 6, y]): continue
    ca = tuple(sum(px2[a - k, y][i] for k in range(4)) // 4 for i in range(3))
    cb = tuple(sum(px2[b + k, y][i] for k in range(4)) // 4 for i in range(3))
    for x in range(a + 1, b):
        t = (x - a) / (b - a); po[x, y] = tuple(int(ca[i]*(1-t) + cb[i]*t) for i in range(3))
import os
from PIL import ImageDraw, ImageFilter
rp = os.path.join(os.path.dirname(img), 'notail-' + os.path.basename(img)[2:])
if os.path.exists(rp):
    # best: a Codex repaint of the same painting with the tail painted out (prompt in p-notail-*.txt). Only the
    # tail's area is taken from it, feathered, so the head and the edges stay exactly as the other views painted them.
    rim = Image.open(rp).convert('RGB').resize((W, H))
    m = Image.new('L', (W, H), 0)
    ImageDraw.Draw(m).rectangle((int(cx - 0.30*fw), int(y0 + 0.33*(y1-y0)), int(cx + 0.36*fw), int(y0 + 0.97*(y1-y0))), fill=255)
    out = Image.composite(rim, im, m.filter(ImageFilter.GaussianBlur(10))); print('repaint', rp)
out.save(img[:-4] + '-clean.png')
# a square of the painted fur from the back of the head, for painted_rig.py to wrap round the tail
r = int(0.11*fw); fy = int(y0 + 0.30*(y1-y0))
im.crop((int(cx) - r, fy - r, int(cx) + r, fy + r)).save(img[:-4] + '-fur.png'); print('cleaned', img, len(grow), 'fur', fur)
