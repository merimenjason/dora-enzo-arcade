"""Still Warm art: python3 scripts/still-warm-art.py <folder of Codex paintings>

Sprite sheets are greyscale thermal paintings on flat green. Each is keyed by how far green leads red and blue, forced to
neutral grey, cut into figures (a figure belongs to the cell its middle is in, so nothing is clipped at a cell edge),
anchored at the row's ground line and the figure's middle, scaled by one factor per sheet, given the sheet's temperature
levels, and packed into public/art/still-warm/<sheet>.webp with the frame boxes in lib/still-warm-art.ts.
Grounds and scenes are forced to grey and saved whole. Album plates keep their colours.
"""
import sys, json
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage

SRC, ROOT = Path(sys.argv[1]), Path(__file__).resolve().parent.parent
OUT = ROOT / 'public/art/still-warm'; OUT.mkdir(parents=True, exist_ok=True)
PX = 2.0  # atlas pixels per world pixel

def key(p):
    a = np.asarray(Image.open(p).convert('RGB')).astype(np.float32)
    lead = a[..., 1] - np.maximum(a[..., 0], a[..., 2]); al = np.clip(1 - (lead - 18) / 150, 0, 1)
    g = np.maximum(a[..., 0], a[..., 2])                    # green spill only lifts the green channel
    g = np.where(al > 0.04, np.clip(g / np.maximum(al, 0.04), 0, 255), 0)
    al[al < 0.06] = 0
    return g, al

def curve(g, pts):
    xs, ys = zip(*pts); return np.interp(g / 255, xs, ys) * 255

manifest = {}
def sheet(name, cols, rows, ref, height, pts, baseline='row'):
    p = SRC / f'{name}.png'
    if not p.exists(): print('missing', name); return
    g, al = key(p); H, W = al.shape; lab, n = ndimage.label(al > 0.25); idx = range(1, n + 1)
    area = ndimage.sum(al > 0.25, lab, idx); com = ndimage.center_of_mass(al > 0.25, lab, idx); own = {}
    for i in idx:
        if area[i - 1] < 60: continue
        cy, cx = com[i - 1]; own.setdefault(min(rows - 1, int(cy / H * rows)) * cols + min(cols - 1, int(cx / W * cols)), []).append(i)
    frames = []
    for c in range(cols * rows):
        ids = own.get(c, [])
        if not ids: print('empty cell', name, c); frames.append(None); continue
        big = max(ids, key=lambda i: area[i - 1]); ids = [i for i in ids if i == big or area[i - 1] > 0.004 * area[big - 1]]
        m = ndimage.binary_dilation(np.isin(lab, ids), iterations=3); others = ndimage.binary_dilation((lab > 0) & ~np.isin(lab, ids), iterations=1); a = np.where(m & ~others, al, 0); ys, xs = np.where(a > 0.05)
        frames.append((g, a, xs.min(), xs.max() + 1, ys.min(), ys.max() + 1, (a.sum(0) * np.arange(W)).sum() / a.sum()))
    if baseline == 'row': base = {r: float(np.median([f[5] for f in frames[r * cols:(r + 1) * cols] if f])) for r in range(rows)}
    s = height * PX / (frames[ref][5] - frames[ref][4]); cells = []
    for c, f in enumerate(frames):
        if not f: cells.append(None); continue
        g, a, x0, x1, y0, y1, mx = f; by = base[c // cols] if baseline == 'row' else y1
        G = curve(g[y0:y1, x0:x1], pts); A = a[y0:y1, x0:x1]; w, h = max(1, round((x1 - x0) * s)), max(1, round((y1 - y0) * s))
        # scale with premultiplied alpha so no green or black fringe comes in
        pm = np.asarray(Image.fromarray((G * A).astype(np.float32), 'F').resize((w, h), Image.LANCZOS)); aa = np.clip(np.asarray(Image.fromarray(A.astype(np.float32), 'F').resize((w, h), Image.LANCZOS)), 0, 1)
        L = np.clip(np.where(aa > 0.02, pm / np.maximum(aa, 0.02), 0), 0, 255).astype(np.uint8); im = Image.merge('LA', (Image.fromarray(L), Image.fromarray((aa * 255).astype(np.uint8)))).convert('RGBA')
        cells.append((im, (mx - x0) * s, (by - y0) * s))
    cw, ch = max(c[0].width for c in cells if c) + 4, max(c[0].height for c in cells if c) + 4; at = Image.new('RGBA', (cw * cols, ch * rows)); out = []
    for i, c in enumerate(cells):
        if not c: out.append([0, 0, 1, 1, 0, 0]); continue
        x, y = (i % cols) * cw + 2, (i // cols) * ch + 2; at.paste(c[0], (x, y)); out.append([x, y, c[0].width, c[0].height, round(c[1], 1), round(c[2], 1)])
    at.save(OUT / f'{name}.webp', quality=88, method=6); manifest[name] = out; print(name, at.size)

WARM = [(0, 0.02), (0.1, 0.06), (0.3, 0.4), (0.5, 0.66), (0.7, 0.83), (0.85, 0.94), (1, 1)]
FUR = [(0, 0.0), (0.2, 0.1), (0.4, 0.4), (0.6, 0.62), (0.75, 0.76), (0.9, 0.93), (1, 1)]
sheet('dora1', 6, 4, 18, 41, FUR)
sheet('dora2', 6, 4, 11, 41, FUR)
sheet('enzo', 4, 4, 4, 66, [(0, 0.02), (0.08, 0.1), (0.16, 0.3), (0.24, 0.44), (0.35, 0.52), (0.5, 0.64), (0.7, 0.76), (0.9, 0.92), (1, 1)])
for k, h in dict(loris=27, civet=30, mousedeer=31, porcupine=28, otter=29, colugo=30, fishingcat=32, pangolin=26, binturong=33, cub=31).items():
    sheet(k, 4, 3, 4 if k != 'pangolin' else 4, h, WARM if k != 'pangolin' else [(0, 0.02), (0.3, 0.14), (0.6, 0.5), (0.8, 0.8), (1, 0.97)])
def props(name, dims, pts):
    """props of one sheet have their own heights, so each row of dims is a world height"""
    global manifest
    sheet(name, 4, 3, 0, 60, pts, baseline='own')
props('props1', None, [(0, 0.0), (0.15, 0.04), (0.3, 0.17), (0.45, 0.34), (0.6, 0.46), (1, 0.6)])
props('props2', None, [(0, 0.0), (0.15, 0.03), (0.3, 0.12), (0.45, 0.27), (0.65, 0.6), (0.8, 0.8), (1, 1)])
sheet('props3', 4, 3, 0, 60, [(0, 0.0), (0.2, 0.06), (0.4, 0.27), (0.6, 0.44), (0.8, 0.54), (1, 0.6)], baseline='own')
sheet('paws', 4, 3, 1, 30, [(0, 0), (1, 1)], baseline='own')
sheet('fx', 4, 3, 1, 40, [(0, 0), (1, 1)], baseline='own')
def grey(name, size, pts, q=80):
    p = SRC / f'{name}.png'
    if not p.exists(): print('missing', name); return
    im = Image.open(p).convert('L'); tw, th = size; s = max(tw / im.width, th / im.height); im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS); x, y = (im.width - tw) // 2, (im.height - th) // 2
    a = curve(np.asarray(im.crop((x, y, x + tw, y + th))).astype(np.float32), pts); Image.fromarray(a.astype(np.uint8)).save(OUT / f'{name}.webp', quality=q, method=6)
for i in range(1, 11):
    p = SRC / f'ground{i}.png'
    if not p.exists(): print('missing ground', i); continue
    # every ground is stretched to the same cool range, so prints read the same on all of them
    a = np.asarray(Image.open(p).convert('L').resize((1200, 800), Image.LANCZOS).crop((0, 70, 1200, 730))).astype(np.float32); lo, hi = np.percentile(a, 2), np.percentile(a, 98); a = np.clip(0.11 + (a - lo) / (hi - lo) * 0.14, 0.08, 0.27) * 255
    Image.fromarray(a.astype(np.uint8)).save(OUT / f'ground{i}.webp', quality=80, method=6)
p = SRC / 'tiles.png'
if p.exists():
    im = Image.open(p).convert('L'); w, h = im.width // 2, im.height // 2
    for n, (x, y, lo, hi) in dict(water=(0, 0, 0.05, 0.3), boards=(w, 0, 0.2, 0.36), hot=(0, h, 0.5, 0.64), road=(w, h, 0.05, 0.16)).items():
        a = np.asarray(im.crop((x + 4, y + 4, x + w - 4, y + h - 4)).resize((600, 400), Image.LANCZOS)).astype(np.float32); l, u = np.percentile(a, 2), np.percentile(a, 98); Image.fromarray((np.clip(lo + (a - l) / (u - l) * (hi - lo), 0, 1) * 255).astype(np.uint8)).save(OUT / f'tile-{n}.webp', quality=82, method=6)
for n in ('title', 'win', 'win2', 'win3', 'lose', 'howto'): grey(n, (1320, 726), [(0, 0.02), (1, 1)])
# the passengers of the win picture: each animal's happy frame, large
P_ = []
for k in ('loris', 'civet', 'mousedeer', 'porcupine', 'otter', 'colugo', 'fishingcat', 'pangolin', 'binturong', 'cub'):
    g, al = key(SRC / f'{k}.png'); H, W = al.shape; lab, n = ndimage.label(al > 0.25); best = max((i for i in range(1, n + 1) if (lambda c: c[0] > H * 2 / 3 and c[1] > W * 0.75)(ndimage.center_of_mass(lab == i))), key=lambda i: (lab == i).sum()); m = ndimage.binary_dilation(lab == best, iterations=3); a = np.where(m, al, 0); ys, xs = np.where(a > 0.05); G = curve(g, WARM if k != 'pangolin' else [(0, 0.02), (0.3, 0.14), (0.6, 0.5), (0.8, 0.8), (1, 0.97)]); P_.append(Image.merge('LA', (Image.fromarray(np.clip(G, 0, 255).astype(np.uint8)), Image.fromarray((a * 255).astype(np.uint8)))).convert('RGBA').crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)))
at = Image.new('RGBA', (sum(q.width + 4 for q in P_), max(q.height for q in P_))); x = 0; out = []
for q in P_: at.paste(q, (x, 0)); out.append([x, 0, q.width, q.height, q.width / 2, q.height]); x += q.width + 4
at.save(OUT / 'riders.webp', quality=88, method=6); manifest['riders'] = out
for p in sorted(SRC.glob('album-*.png')): Image.open(p).convert('RGB').resize((960, 640), Image.LANCZOS).save(OUT / f'{p.stem}.webp', quality=82, method=6)
p = SRC / 'icon.png'
if p.exists():  # the menu emblem, through the iron palette, for public/arcade/icons/still-warm.png
    g, al = key(p); stops = [(0, (5, 3, 15)), (.15, (26, 10, 74)), (.3, (61, 15, 126)), (.45, (138, 26, 140)), (.58, (207, 58, 94)), (.7, (242, 108, 30)), (.82, (253, 178, 26)), (.92, (255, 240, 122)), (1, (255, 253, 240))]
    rgb = np.stack([np.interp((0.06 + 0.92 * np.clip((g.astype(float) - 12) / 243, 0, 1) ** 2.4), [s[0] for s in stops], [s[1][k] for s in stops]) for k in range(3)] + [al * 255], -1).astype(np.uint8); im = Image.fromarray(rgb, 'RGBA'); im = im.crop(im.getbbox()); im.thumbnail((62, 62), Image.LANCZOS); o = Image.new('RGBA', (64, 64)); o.paste(im, ((64 - im.width) // 2, (64 - im.height) // 2)); a = np.array(o); a[..., 3] = np.where(a[..., 3] > 127, 255, 0); Image.fromarray(a).save(OUT / 'icon.png')
(ROOT / 'lib/still-warm-art.ts').write_text('// Written by scripts/still-warm-art.py: each frame is [x, y, w, h, anchor x, anchor y] in atlas pixels, 2 per world pixel.\nexport const ART: Record<string, number[][]> = {\n' + ''.join(f'  {k}: {json.dumps(v)},\n' for k, v in manifest.items()) + '};\n')
