#!/usr/bin/env python3
"""Chope! art pipeline: Codex miniature photographs -> web atlases and frame boxes.

  python3 scripts/chope-art.py <paint-dir>

The figure, prop and interface sheets were painted on flat green or magenta. This keys that colour out by how far it
leads the other channels relative to brightness (so baked shadows on the key go too), despills the fringe, finds each
figure as a connected blob, assigns it to its grid cell, scales the whole sheet by one factor and writes a webp atlas.
Frame boxes and anchors (body centre, lowest point) go to lib/chope-art.ts. Floors and pictures are only resized.
"""
import os, sys, json
import numpy as np
from PIL import Image
from scipy import ndimage
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); SRC = sys.argv[1]
OUT = os.path.join(ROOT, 'public/art/chope'); os.makedirs(OUT, exist_ok=True)
STR = 'stand blink walk1 walk2 walk3 down sit sitblink eat1 eat2 huff leave'
KIN = 'stand blink walk1 walk2 walk3 down sit sitblink eat1 eat2 cheer sad'
# sheet -> (file, cols, rows, key, frame names, height in px of the scale frame, scale frame)
SHEETS = {
  'otter': ('otter', 4, 3, 'g', STR, 285, 'stand'), 'lizard': ('lizard', 4, 3, 'm', STR, 285, 'stand'),
  'pangolin': ('pangolin', 4, 3, 'g', STR, 270, 'stand'), 'myna': ('myna', 4, 3, 'g', STR, 252, 'stand'),
  'rooster': ('rooster', 4, 3, 'm', STR, 294, 'stand'),
  'ama': ('amaC', 4, 3, 'g', KIN, 262, 'stand'), 'gong': ('gongC', 4, 3, 'g', KIN, 280, 'stand'),
  'kid': ('kidC', 4, 3, 'g', KIN, 222, 'stand'), 'civet': ('civet', 4, 3, 'm', KIN, 276, 'stand'),
  'robot': ('robot', 4, 2, 'g', 'stand blink roll1 roll2 strike grab lift tray', 285, 'stand'),
  'dora': ('doraC', 4, 3, 'g', 'stand blink walk1 walk2 walk3 reach drop after no pick think point', 286, 'stand'),
  'dora2': ('doraD', 3, 3, 'g', 'sit sitblink eat1 eat2 down cheer1 cheer2 sad1 sad2', 276, 'cheer2'),
  'enzo': ('enzoC', 4, 3, 'g', 'stand blink take walk1 walk2 walk3 set after point nod worry wave', 300, 'stand'),
  'enzo2': ('enzoD', 3, 3, 'g', 'sit sitblink eat1 eat2 down cheer1 cheer2 sad1 sad2', 286, 'cheer2'),
  'tables': ('tables', 3, 1, 'm', 't2 t3 t4', 0, ''),
  'props': ('props1', 4, 3, 'm', 'stoolO stoolT stoolY wobbly packB packP packG fan1 fan2 drain mat bag', 0, ''),
  'room': ('props3', 3, 2, 'm', 'door rack bins pillar plant stools', 0, ''),
  'food': ('props2', 4, 3, 'm', 'rice laksa satay kacang kway fishball prata kopi lime tray stand bell', 0, ''),
}
OLD = {'ama': 'ama', 'gong': 'gong', 'kid': 'kid', 'dora': 'doraA', 'dora2': 'doraB', 'enzo': 'enzo', 'enzo2': 'enzo2'}
def key(rgb, k):
  a = rgb.astype(np.float32); r, g, b = a[..., 0], a[..., 1], a[..., 2]; mx = np.maximum(a.max(-1), 24)
  lead = ((g - np.maximum(r, b)) if k == 'g' else (np.minimum(r, b) - g)) / mx
  lo, hi = (0.30, 0.62) if k == 'g' else (0.32, 0.62)
  alpha = 1 - np.clip((lead - lo) / (hi - lo), 0, 1)
  # only what joins the sheet's background (or is pure key, like the gaps in the fan's cage) goes: pink print stays
  bg = lead > hi; lab, n = ndimage.label(bg); edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]])))
  deep = ndimage.maximum(lead, lab, range(1, n + 1)) if n else []; keep = np.zeros(n + 1, bool)
  for i in range(1, n + 1): keep[i] = i in edge or deep[i - 1] > 0.8
  near = ndimage.binary_dilation(keep[lab] & bg, iterations=4); alpha = np.where(near, alpha, 1)
  out = a.copy(); soft = ndimage.grey_dilation(1 - alpha, size=5) > 0.05
  if k == 'g': out[..., 1] = np.where(soft, np.minimum(g, np.maximum(r, b)), g)
  else:
    lim = np.maximum(g, np.minimum(r, b) * 0.0 + g) * 1.08 + 6
    spill = soft & (np.minimum(r, b) > lim) & (lead > 0.12)
    out[..., 0] = np.where(spill, np.minimum(r, lim), r); out[..., 2] = np.where(spill, np.minimum(b, lim), b)
  return np.dstack([np.clip(out, 0, 255), alpha * 255]).astype(np.uint8)
def cells(im, cols, rows):
  H, W = im.shape[:2]; mask = im[..., 3] > 70; lab, n = ndimage.label(ndimage.binary_dilation(mask, iterations=2)); sizes = ndimage.sum(mask, lab, range(1, n + 1))
  owner = np.full((H, W), -1, np.int16); com = ndimage.center_of_mass(mask, lab, range(1, n + 1))
  big = [i for i in range(n) if sizes[i] > 60]
  for i in big:
    cy, cx = com[i]; c = min(rows - 1, int(cy / H * rows)) * cols + min(cols - 1, int(cx / W * cols)); owner[lab == i + 1] = c
  out = []
  for c in range(cols * rows):
    m = owner == c; ys, xs = np.where(m & mask)
    if not len(ys): raise SystemExit(f'empty cell {c}')
    y0, y1, x0, x1 = ys.min() - 2, ys.max() + 3, xs.min() - 2, xs.max() + 3; y0, x0 = max(0, y0), max(0, x0)
    if min(y0, x0) <= 0 or y1 >= H or x1 >= W: print('  touches the edge: cell', c + 1)
    f = im[y0:y1, x0:x1].copy(); f[..., 3] = np.where(m[y0:y1, x0:x1], f[..., 3], 0); out.append(f)
  return out
meta = {}
for name, (file, cols, rows, k, names, h, ref) in SHEETS.items():
  # a repaint (doraC, kidC, ...) takes over from the first painting as soon as it is in the folder
  file = file if os.path.exists(os.path.join(SRC, file + '.png')) else OLD.get(name, file)
  if not os.path.exists(os.path.join(SRC, file + '.png')): print('not painted yet:', file); continue
  im = key(np.array(Image.open(os.path.join(SRC, file + '.png')).convert('RGB')), k); names = names.split(); fr = cells(im, cols, rows); assert len(fr) == len(names), name
  for nme, f in zip(names, fr):
    # key colour seen through water and wire goes grey
    if name == 'props' and not nme.startswith('pack'):
      p = f[..., :3].astype(int); g = p[..., 1]; m = (np.minimum(p[..., 0], p[..., 2]) - g) > 0.2 * np.maximum(p.max(-1), 24); f[..., 0] = np.where(m, g, p[..., 0]); f[..., 2] = np.where(m, g, p[..., 2])
  s = h / fr[names.index(ref)].shape[0] if h else {'tables': 0.8, 'props': 0.92, 'food': 0.75, 'room': 0.8}[name]
  ims = [Image.fromarray(f).resize((max(1, round(f.shape[1] * s)), max(1, round(f.shape[0] * s))), Image.LANCZOS) for f in fr]
  x = y = rowh = W = 0; pos = []
  for i in ims:
    if x + i.width > 1900: x = 0; y += rowh + 4; rowh = 0
    pos.append((x, y)); x += i.width + 4; rowh = max(rowh, i.height); W = max(W, x)
  at = Image.new('RGBA', (W, y + rowh)); boxes = {}
  for nme, i, p in zip(names, ims, pos):
    at.paste(i, p); a = np.array(i)[..., 3].astype(float)
    # body centre: the middle of the mass in the middle band of the figure, which tails and arms move least
    ax = float((a.sum(0) * np.arange(a.shape[1])).sum() / a.sum()) if h else i.width / 2
    boxes[nme] = [p[0], p[1], i.width, i.height, round(ax, 1)]
  at.save(os.path.join(OUT, name + '.webp'), quality=88, method=6); meta[name] = boxes; print(name, at.size)
ui = key(np.array(Image.open(os.path.join(SRC, 'ui1.png')).convert('RGB')), 'm')
for n, f in zip(('packet', 'packet2', 'tag', 'tag2'), cells(ui, 2, 2)):
  q = f[..., :3].astype(int); m = (np.minimum(q[..., 0], q[..., 2]) - q[..., 1]) > 0.08 * np.maximum(q.max(-1), 24); f[..., 0] = np.where(m, np.minimum(255, q[..., 1] + 14), q[..., 0]); f[..., 2] = np.where(m, np.minimum(255, q[..., 1] + 14), q[..., 2])
  i = Image.fromarray(f); i.thumbnail((420, 420), Image.LANCZOS); i.save(os.path.join(OUT, n + '.webp'), quality=88)
b = key(np.array(Image.open(os.path.join(SRC, 'ui2.png')).convert('RGB')), 'm'); i = Image.fromarray(cells(b, 1, 1)[0]); i.thumbnail((700, 1100), Image.LANCZOS); i.save(os.path.join(OUT, 'sign.webp'), quality=88); print('sign', i.size)
for n in ('room1', 'room2', 'room3', 'room4', 'title', 'card'):
  src = next(f for f in (os.path.join(SRC, q + '.png') for q in {'title': ('title4', 'title3'), 'card': ('card2', 'card')}.get(n, (n, n.replace('room', 'floor')))) if os.path.exists(f)); i = Image.open(src).convert('RGB')
  if n != 'card' and i.width > 1672: i = i.resize((1672, round(i.height * 1672 / i.width)), Image.LANCZOS)
  if n == 'card': i = i.resize((640, 640), Image.LANCZOS)
  i.save(os.path.join(OUT, n + '.webp'), quality=84)
open(os.path.join(ROOT, 'lib/chope-art.ts'), 'w').write('// Made by scripts/chope-art.py: every frame as [x, y, width, height, body centre].\nexport const ART: Record<string, Record<string, [number, number, number, number, number]>> = ' + json.dumps(meta, separators=(',', ':')).replace('},', '},\n') + ';\n')
