#!/usr/bin/env python3
"""Lapis art pipeline: Codex paintings -> public/art/lapis and lib/lapis-art.ts.

  python3 scripts/lapis-art.py <paint-dir>

Figure sheets are painted on flat green (Enzo's on magenta, props on flat blue). Every connected figure is given to the cell its middle is
in, the key colour is removed and pulled out of the fringe, and each frame is set on one foot line with its tail edge in
the same place, so the figures don't jitter. The jelly
in their paws becomes a grey layer of its own (<name>-jelly), tinted by the page. Pictures, the leaf, the emboss height maps and the bubbles go through at web size.
"""
import os, sys, json
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); SRC = sys.argv[1]; OUT = os.path.join(ROOT, 'public/art/lapis'); os.makedirs(OUT, exist_ok=True)
CW, FOOT = 372, 352
HERO = {'dora': 'idle breath blink think reach pull snap sway bite chew yum point cheer jump sad slump', 'enzo': 'idle breath blink wait pinch lift peer tell reach pull snap chew cheer jump sad slump'}
RIVAL = 'idle breath blink think reach pull snap bite chew win laugh lose'

def key(rgb, ch):
  if ch == 3: # flat magenta
    f = rgb.astype(np.float32); lo = np.minimum(f[..., 0], f[..., 2]); dom = lo - f[..., 1]; a = 1 - np.clip((dom - 40) / 110, 0, 1); out = f.copy(); e = ndimage.grey_dilation(1 - a, size=(9, 9)) * np.clip(dom, 0, None); out[..., 0] -= e; out[..., 2] -= e
    return out, a
  f = rgb.astype(np.float32); o = [i for i in range(3) if i != ch]; mx = np.maximum(f[..., o[0]], f[..., o[1]]); dom = f[..., ch] - mx
  a = 1 - np.clip((dom - 14) / 56, 0, 1); out = f.copy(); out[..., ch] = np.where(dom > 4, mx + 4, f[..., ch]) if ch == 1 else np.where(dom > 4, mx + 4, f[..., ch])
  return out, a

def cells(src, cols, rows, ch):
  im = np.asarray(Image.open(src).convert('RGB')); H, W = im.shape[:2]; rgb, a = key(im, ch); lab, n = ndimage.label(a > 0.35); sw, sh = W / cols, H / rows
  size = ndimage.sum(np.ones_like(lab), lab, range(1, n + 1)); com = ndimage.center_of_mass(np.ones_like(lab), lab, range(1, n + 1)); own = np.full(n + 1, -1)
  for j, (c, s) in enumerate(zip(com, size), 1):
    if s > 60: own[j] = min(rows - 1, int(c[0] / sh)) * cols + min(cols - 1, int(c[1] / sw))
  near = ndimage.distance_transform_edt(lab == 0, return_distances=False, return_indices=True); reg = own[lab[near[0], near[1]]]
  for i in range(cols * rows):
    m = (reg == i) & (a > 0.02); ys, xs = np.nonzero(m & (a > 0.4)); x0, x1, y0, y1 = max(0, xs.min() - 2), xs.max() + 3, max(0, ys.min() - 2), ys.max() + 3
    al = np.where(m, a, 0)[y0:y1, x0:x1]; yield np.dstack([np.clip(rgb[y0:y1, x0:x1], 0, 255), al * 255]).astype(np.uint8), (x0 - (i % cols) * sw, y0 - (i // cols) * sh, sw, sh)

def tidy(p):
  """whiskers that stick out past the fur go, a soft edge stays, and no key colour is left in it"""
  al = p[..., 3].astype(np.float32); core = ndimage.binary_opening(al > 110, iterations=4); lab, n = ndimage.label(core)
  if n: size = ndimage.sum(core, lab, range(1, n + 1)); core = np.isin(lab, [j + 1 for j in range(n) if size[j] > 400])
  near = ndimage.distance_transform_edt(~core); q = p.copy(); q[..., 3] = (al * np.clip((7 - near) / 3, 0, 1)).astype(np.uint8); rim = (al < 250) | (ndimage.distance_transform_edt(al > 128) < 4); g = q[..., 1].astype(int); mx = np.maximum(q[..., 0], q[..., 2]).astype(int); q[..., 1] = np.where(rim, np.minimum(g, (q[..., 0].astype(int) + q[..., 2]) // 2 + 2), g).astype(np.uint8); return q

# where the jelly is in each frame (a cell is 186 across here), and the hues it was painted in
ROI = {'dora': {'reach': [(92, 136, 186, 186)], 'pull': [(90, 84, 186, 186)], 'snap': [(100, 8, 180, 72)], 'sway': [(106, 84, 170, 134)], 'bite': [(112, 78, 140, 106)]},
  'enzo': {'pinch': [(95, 150, 178, 186)], 'lift': [(90, 106, 182, 186)], 'peer': [(84, 106, 182, 186)], 'reach': [(98, 136, 178, 186)], 'pull': [(70, 98, 175, 186)], 'snap': [(80, 6, 165, 68)]}}
BOX = {'myna': ((0, 20, 72, 82), (22, 48, 70, 86)), 'hornbill': ((0, 35, 54, 125), (26, 48, 62, 84)), 'civet': ((0, 25, 58, 125), (14, 62, 62, 100)), 'otters': ((20, 64, 124, 130), (34, 74, 125, 126)), 'colugo': ((0, 22, 74, 108), (20, 54, 66, 98)), 'pangolin': ((0, 60, 70, 140), (30, 76, 66, 112)), 'monitor': ((0, 20, 60, 130), (38, 30, 90, 74)), 'tapir': ((0, 42, 66, 138), (36, 58, 82, 100))}
for n, (a, z) in BOX.items(): ROI[n] = {'reach': [(0, 118, 84 if n == 'otters' else 66, 186)], 'pull': [(0, 70, 60 if n in ('hornbill', 'tapir') else 72, 186)], 'snap': [a], 'bite': [z]}
ROI['tapir']['reach'] = [(0, 127, 76, 186)]; ROI['tapir']['pull'] = [(0, 86, 60, 186)]; ROI['colugo']['pull'] = [(0, 70, 72, 158), (0, 158, 50, 186)]; ROI['otters']['chew'] = [(36, 80, 51, 99), (98, 92, 113, 109), (67, 123, 84, 139)]; ROI['otters']['bite'] = [(35, 69, 51, 86), (89, 82, 105, 99), (62, 123, 80, 139)]; ROI['colugo']['bite'] = [(27, 64, 52, 96)]; ROI['civet']['bite'] = [(21, 72, 51, 101)]; ROI['pangolin']['bite'] = [(31, 78, 55, 102)]; ROI['pangolin']['snap'] = [(0, 60, 60, 140)]
HUES = {'hornbill': (338, 385, .22), 'tapir': (312, 374, .20), 'otters': (312, 371, .18), 'monitor': (312, 376, .24), 'pangolin': (318, 368, .18), 'colugo': (318, 373, .18), 'civet': (318, 374, .18)}
def jelly(atlas, name, fr, cols, rows):
  """lifts the painted jelly out into a layer of its own, in neutral grey, so the page can tint it to the sheet that was peeled"""
  a = np.asarray(atlas).astype(np.float32); out = np.zeros_like(a); k = CW / 186
  for f, boxes in ROI[name].items():
    i = fr.index(f); oy, ox = (i // cols) * CW, (i % cols) * CW; c = a[oy:oy + CW, ox:ox + CW]; r, g, b = c[..., 0] / 255, c[..., 1] / 255, c[..., 2] / 255; mx = np.maximum(np.maximum(r, g), b); d = mx - np.minimum(np.minimum(r, g), b) + 1e-6
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60; sat = d / (mx + 1e-6); roi = np.zeros(h.shape, bool)
    for x0, y0, x1, y1 in boxes: roi[int(y0 * k):int(y1 * k), int(x0 * k):int(x1 * k)] = True
    if name == 'enzo': lo, hi, ms = (196, 262, .30) if f in ('reach', 'pull', 'snap') else (28, 64, .55)
    else: lo, hi, ms = HUES.get(name, (312, 364, .24))
    if f in ('bite', 'chew') and name == 'monitor': hi, ms = 350, .24
    if f in ('bite', 'chew') and name in ('otters', 'colugo', 'civet', 'pangolin'): hi, ms = 374, .16
    if (name, f) in (('tapir', 'snap'), ('tapir', 'bite')): hi, ms = 354, .22
    if name == 'pangolin' and f in ('snap', 'pull'): hi, ms = 363, .18
    hh = np.where(h < lo - 300, h + 360, h); m = roi & (hh >= lo) & (hh <= hi) & (sat > ms) & (mx > .28) & (c[..., 3] > 30); m = ndimage.binary_opening(m, iterations=1); lab, n = ndimage.label(ndimage.binary_dilation(m, iterations=3)); size = ndimage.sum(m, lab, range(1, n + 1)) if n else []
    m &= np.isin(lab, [j + 1 for j in range(n) if size[j] > max(30, (.02 if f in ('bite', 'chew') else .1) * max(size))]); m = ndimage.binary_closing(np.pad(m, 8), iterations=5)[8:-8, 8:-8] & roi; m = ndimage.binary_fill_holes(m) & (c[..., 3] > 12) if f in ('pull', 'snap', 'lift', 'peer', 'sway') else m & (c[..., 3] > 12); m = ndimage.binary_dilation(m, iterations=1)
    if not m.any(): continue
    e = ndimage.gaussian_filter(m.astype(np.float32), 1.0); lum = .35 * r + .4 * g + .25 * b; p, q = np.percentile(lum[m], (4, 97)); n01 = np.clip((lum - p) / (q - p), 0, 1); v = 255 * (.16 + .84 * n01)
    cell = out[oy:oy + CW, ox:ox + CW]; cell[..., :3] = v[..., None]; cell[..., 3] = c[..., 3] * e; c[..., :3] = c[..., :3] * (1 - e[..., None]) + (v * .8 + 30)[..., None] * e[..., None]
  Image.fromarray(out.clip(0, 255).astype(np.uint8)).save(os.path.join(OUT, name + '-jelly.webp'), 'WEBP', quality=86, method=6); return Image.fromarray(a.clip(0, 255).astype(np.uint8))

def sheet(name, frames, cols, rows, face, ch=1):
  fr = frames.split(); got = list(cells(os.path.join(SRC, name + '.png'), cols, rows, ch)); H0 = got[0][0].shape[0]; scale = 300 / H0; base = got[0][1][1] + H0
  if name in ('otters', 'civet', 'pangolin'): scale = 290 / got[0][0].shape[1] if got[0][0].shape[1] > got[0][0].shape[0] else 290 / H0
  atlas = Image.new('RGBA', (CW * cols, CW * rows)); ref = None
  for i, (p, (x, y, sw, sh)) in enumerate(got):
    lift, sc = (base - (y + p.shape[0])) if fr[i] in ('jump', 'laugh') else 0, scale
    if name in HERO: p = tidy(p)
    w, h = round(p.shape[1] * sc), round(p.shape[0] * sc)
    k = min(1, (CW - 4) / w, (FOOT - 4) / h); w, h = round(w * k), round(h * k); im = Image.fromarray(p).resize((w, h), Image.LANCZOS)
    cx = CW // 2
    if ref is None: ref = cx + w // 2 if face < 0 else cx - w // 2
    px = (ref - w if face < 0 else ref) if fr[i] not in ('win', 'laugh', 'cheer', 'jump', 'sad', 'slump', 'lose') else cx - w // 2
    px = max(1, min(CW - w - 1, px)); py = max(1, FOOT - h - max(0, round(lift * sc))); atlas.paste(im, ((i % cols) * CW + px, (i // cols) * CW + py))
  atlas = jelly(atlas, name, fr, cols, rows); atlas.save(os.path.join(OUT, name + '.webp'), 'WEBP', quality=86, method=6); return {'cols': cols, 'rows': rows, 'f': fr}

meta = {}; meta['dora'] = sheet('dora', HERO['dora'], 4, 4, 1); meta['enzo'] = sheet('enzo', HERO['enzo'], 4, 4, 1, 3)
for r in 'myna hornbill civet otters colugo pangolin monitor tapir'.split(): meta[r] = sheet(r, RIVAL, 4, 3, -1)
for i, (p, _) in enumerate(cells(os.path.join(SRC, 'props.png'), 4, 2, 2)):
  im = Image.fromarray(p); im.thumbnail((240, 240), Image.LANCZOS); im.save(os.path.join(OUT, 'p-' + 'pick seed double coco red lift slab medal'.split()[i] + '.webp'), 'WEBP', quality=88)
for n in ('title', 'win', 'lose', 'champion', 'table'): Image.open(os.path.join(SRC, n + '.png')).convert('RGB').resize((1536, 1024), Image.LANCZOS).save(os.path.join(OUT, n + '.webp'), 'WEBP', quality=84, method=6)
# the six emboss patterns: each cell shrunk and set in a 3x2 atlas with its own wrapped gutter left to the shader's clamp
Image.open(os.path.join(SRC, 'emboss.png')).convert('L').filter(ImageFilter.GaussianBlur(2)).resize((768, 512), Image.LANCZOS).save(os.path.join(OUT, 'emboss.webp'), 'WEBP', quality=92)
Image.open(os.path.join(SRC, 'bubbles.png')).convert('L').resize((1024, 1024), Image.LANCZOS).save(os.path.join(OUT, 'bubbles.webp'), 'WEBP', quality=88)
open(os.path.join(ROOT, 'lib/lapis-art.ts'), 'w').write(f'// Made by scripts/lapis-art.py from the Codex paintings: do not edit by hand.\nexport const CELL = {CW}, FOOT = {FOOT};\nexport const SHEETS: Record<string, {{ cols: number; rows: number; f: string[] }}> = ' + json.dumps(meta) + ';\n')
