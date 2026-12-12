#!/usr/bin/env python3
"""Karung Guni art pipeline: Codex paintings -> web sprites and backdrops.

  python3 scripts/karung-guni-art.py <paint-dir> [--debug <dir>]

Every picture in Karung Guni is a Codex painting matched to the approved mock-up. The sprite sheets (Enzo, Dora, the
neighbours, the junk, the cart, the props and the roadside things) were painted on flat #FF00FF; this script keys the
magenta out by how far the lower of red and blue beats green (so pink ears, salmon paint and the lizard's olive stay),
softens the edge, pulls the magenta spill out of the fringe, finds each sprite as a blob (blobs closer than a few
pixels are one sprite: the Kopi Twins, the shards), checks the count, and writes every sprite trimmed to its painted
area at about twice the size the scene draws it. The backdrops go through at stage size (1280 wide); the ride's
estate strip and the road surface are cross-blended at their ends so they tile.

Outputs: public/karung-guni/*.webp, and lib/karung-guni-art.ts (each sprite's size, so the scene can place it before
it loads, and the measured band edges of the painted tilt arc).
"""
import os, sys, json, subprocess, tempfile
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'public/karung-guni')
OUT_TS = os.path.join(ROOT, 'lib/karung-guni-art.ts')
SIZES = {}


def key(rgb, decast=0.0, lo=60):
  """alpha from magenta dominance: min(red, blue) over green. Pure key is gone; pinks, salmons and purples stay.
  decast pulls the magenta bounce light out of the whole sprite (Enzo's grey fur came out lilac)."""
  r, g, b = (rgb[..., i].astype(np.float32) for i in range(3))
  dom = np.minimum(r, b) - g
  # solid below `lo`; above it, the alpha falls linearly to nothing at pure key (with a small floor cut, so the faint
  # unevenness of the painted magenta doesn't leave a haze)
  a = np.clip(((255 - dom) / (255 - lo) - 0.15) / 0.85, 0, 1)
  a[dom <= lo] = 1
  solid = a > 0.5
  out = rgb.astype(np.float32).copy()
  # despill the fringe: near the edge, red and blue may not beat green by more than a little
  edge = (ndimage.binary_dilation(~solid, iterations=3) & solid) | (a < 1)
  ex = np.clip(np.minimum(out[..., 0], out[..., 2]) - out[..., 1] - 18, 0, None)
  for c in (0, 2): out[..., c] = np.where(edge, out[..., c] - ex, out[..., c])
  # unmix the see-through fringe: a part-transparent pixel is the sprite's colour blended with the key
  soft = (a < 1) & (a > 0.02)
  K = np.array([255.0, 0, 255.0])
  af = np.maximum(a, 0.08)[..., None]
  unmixed = (out - (1 - af) * K) / af
  out = np.where(soft[..., None], np.clip(unmixed, 0, 255), out)
  if decast:
    cast = np.clip(np.minimum(out[..., 0], out[..., 2]) - out[..., 1], 0, None) * decast
    out[..., 0] -= cast; out[..., 2] -= cast
  # drop specks of stray paint out on the magenta
  lab, n = ndimage.label(solid)
  if n:
    sizes = ndimage.sum(np.ones_like(lab), lab, range(1, n + 1))
    small = np.isin(lab, [i + 1 for i, s in enumerate(sizes) if s < 40])
    a[small] = 0
  # soften the very edge by a half pixel
  a = np.minimum(a, ndimage.uniform_filter(a, 2) * 1.15)
  return np.dstack([np.clip(out, 0, 255), np.clip(a, 0, 1) * 255]).astype(np.uint8)


def blobs(rgba, merge=6, min_area=1500):
  """sprites as boxes in reading order: rows by vertical centre, then left to right"""
  solid = rgba[..., 3] > 128
  grown = ndimage.binary_dilation(solid, iterations=merge)
  lab, n = ndimage.label(grown)
  boxes = []
  for i, sl in enumerate(ndimage.find_objects(lab), 1):
    if sl is None: continue
    m = (lab[sl] == i) & solid[sl]
    if m.sum() < min_area: continue
    ys, xs = np.nonzero(m)
    boxes.append((sl[1].start + xs.min(), sl[0].start + ys.min(), sl[1].start + xs.max() + 1, sl[0].start + ys.max() + 1))
  boxes.sort(key=lambda b: (b[1] + b[3]) / 2)
  rows, cur = [], []
  for b in boxes:
    if cur and (b[1] + b[3]) / 2 > max((c[1] + c[3]) / 2 for c in cur) + 0.5 * min(c[3] - c[1] for c in cur): rows.append(cur); cur = []
    cur.append(b)
  if cur: rows.append(cur)
  return [b for r in rows for b in sorted(r, key=lambda b: b[0])]


def save(im, name, q=86):
  os.makedirs(OUT, exist_ok=True)
  path = os.path.join(OUT, name + '.webp')
  im.save(path, 'WEBP', quality=q, method=6)
  SIZES[name] = list(im.size)
  return path


def grid_boxes(rgba, cols, rows):
  """sprites one per grid cell (for sheets whose figures sit close, or come in pairs like the Kopi Twins)"""
  a = rgba[..., 3] > 128
  H, W = a.shape
  out = []
  for j in range(rows):
    for i in range(cols):
      x0, y0, x1, y1 = W * i // cols, H * j // rows, W * (i + 1) // cols, H * (j + 1) // rows
      # drop pieces of a neighbouring cell's sprite that reach in (the buffalo's horn tips): keep the big blobs only
      lab, n = ndimage.label(ndimage.binary_dilation(a[y0:y1, x0:x1], iterations=4))
      sizes = ndimage.sum(a[y0:y1, x0:x1], lab, range(1, n + 1))
      keep = np.isin(lab, [k + 1 for k, sz in enumerate(sizes) if sz >= 0.15 * sizes.max()])
      rgba[y0:y1, x0:x1, 3] *= keep
      a[y0:y1, x0:x1] &= keep
      ys, xs = np.nonzero(a[y0:y1, x0:x1])
      out.append((x0 + xs.min(), y0 + ys.min(), x0 + xs.max() + 1, y0 + ys.max() + 1))
  return out


def trim_regions(rgba, regions):
  """sprites inside hand-measured rough regions of the sheet, each trimmed to its painted pixels"""
  a = rgba[..., 3] > 128
  out = []
  for x0, y0, x1, y1 in regions:
    ys, xs = np.nonzero(a[y0:y1, x0:x1])
    out.append((x0 + xs.min(), y0 + ys.min(), x0 + xs.max() + 1, y0 + ys.max() + 1))
  return out


def sprite_sheet(src, names, height, dbg=None, merge=6, min_area=1500, pad=2, boxes=None, decast=0.0, grid=None, lo=60):
  """key a sheet, find its sprites and save each trimmed sprite at `height` px tall (a number, or a dict per name)"""
  rgba = key(np.array(Image.open(src).convert('RGB')), decast, lo)
  bx = boxes or (grid_boxes(rgba, *grid) if grid else blobs(rgba, merge, min_area))
  if dbg: Image.fromarray(rgba).save(os.path.join(dbg, os.path.basename(src).replace('.png', '-key.png')))
  if len(bx) != len(names):
    raise SystemExit(f'{src}: found {len(bx)} sprites, expected {len(names)}: {bx}')
  im = Image.fromarray(rgba)
  out = {}
  for nm, (x0, y0, x1, y1) in zip(names, bx):
    if nm is None: continue
    c = im.crop((max(0, x0 - pad), max(0, y0 - pad), x1 + pad, y1 + pad))
    h = height[nm] if isinstance(height, dict) else height
    if isinstance(h, tuple): c = c.resize(h, Image.LANCZOS)   # an exact (w, h): items fill their slot footprint
    elif h and c.height > h: c = c.resize((max(1, round(c.width * h / c.height)), h), Image.LANCZOS)
    save(c, nm)
    out[nm] = (x0, y0, x1, y1)
  return out


def backdrop(src, name, crop_top=0, q=80, w=1280):
  im = Image.open(src).convert('RGB')
  s = w / im.width
  im = im.resize((w, round(im.height * s)), Image.LANCZOS)
  im = im.crop((0, crop_top, w, crop_top + 800))
  return save(im, name, q)


def tile(arr, blend):
  """make a strip tile: its last `blend` columns fade into its first, and the result is `blend` shorter"""
  a = arr.astype(np.float32)
  W = a.shape[1]
  t = np.linspace(0, 1, blend)[None, :, None]
  head = a[:, W - blend:] * (1 - t) + a[:, :blend] * t
  return np.concatenate([head, a[:, blend:W - blend]], axis=1).clip(0, 255).astype(np.uint8)


ENZO = 'pedal1 pedal2 pedal3 pedal4 leanL leanR idle1 idle2 wobble1 wobble2 cheer1 cheer2'.split()
DORA = 'walk1 walk2 walkL stand offer pleased putout shut carry1 carry2 cheer wave'.split()
ITEM_IDS = 'papers tv chair cooker fan tins radio keyboard comics sewing jars cardboard birdcage jars-broken birdcage-broken'.split()
# slot footprint (w slots x h rows) of every item, from lib/karung-guni-game.ts; the broken ones use their whole one's
FOOT = dict(papers=(2, 1), tv=(2, 2), chair=(2, 2), cooker=(1, 1), fan=(1, 2), tins=(1, 1), radio=(1, 1), keyboard=(3, 1),
            comics=(2, 1), sewing=(2, 1), jars=(1, 1), cardboard=(3, 1), birdcage=(1, 2))
FOOT['jars-broken'] = FOOT['jars']; FOOT['birdcage-broken'] = FOOT['birdcage']


def fit_box(c, bw, bh):
  """scale a sprite to fit inside bw x bh, keeping its shape"""
  s = min(bw / c.width, bh / c.height)
  return c.resize((max(1, round(c.width * s)), max(1, round(c.height * s))), Image.LANCZOS)


def main():
  if len(sys.argv) < 2: raise SystemExit(__doc__)
  P = sys.argv[1]
  dbg = sys.argv[sys.argv.index('--debug') + 1] if '--debug' in sys.argv else None
  if dbg: os.makedirs(dbg, exist_ok=True)
  p = lambda n: os.path.join(P, n)
  only = sys.argv[sys.argv.index('--only') + 1].split(',') if '--only' in sys.argv else None
  want = lambda n: not only or n in only

  if want('enzo'): sprite_sheet(p('enzo.png'), ['enzo-' + n for n in ENZO], 256, dbg, decast=0.8)
  if want('dora'): sprite_sheet(p('dora.png'), ['dora-' + n for n in DORA], 200, dbg, decast=0.4)
  if want('items'):
    rgba = key(np.array(Image.open(p('items.png')).convert('RGB')), 0.5)
    bx = blobs(rgba, 10)
    if len(bx) != len(ITEM_IDS): raise SystemExit(f'items: found {len(bx)} sprites: {bx}')
    im = Image.fromarray(rgba)
    for nm, (x0, y0, x1, y1) in zip(ITEM_IDS, bx):
      w, h = FOOT[nm]
      save(fit_box(im.crop((x0 - 2, y0 - 2, x1 + 2, y1 + 2)), w * 64 * 2, h * 36 * 2), 'item-' + nm)

  for sheet, who in (('nbA', ('siew', 'ahhock', 'rosnah')), ('nbB', ('pillai', 'twins'))):
    if not want(sheet): continue
    names = [f'nb-{w}-{m}' for w in who for m in ('cheer', 'neutral', 'frown', 'shut')]
    if sheet == 'nbB': names += ['buffalo-idle', 'buffalo-pay', 'buffalo-inspect', 'buffalo-thumbs']
    sprite_sheet(p(sheet + '.png'), names, {n: 340 if n.startswith('buffalo') else 230 for n in names}, dbg, grid=(4, 3), decast=0.3)
  if want('props'):
    names = ('gate-closed gate-open arc needle wallet coin coin-edge laundry1 laundry2 bump kerb sign-bump sign-kerb sign-corner '
             'bird1 bird2 dust1 dust2 shards').split()
    hs = dict.fromkeys(names, 160)
    hs.update({'arc': None, 'needle': 200, 'gate-closed': 240, 'gate-open': 240, 'bump': 40, 'kerb': 60, 'coin': 48, 'coin-edge': 48,
               'wallet': 120, 'bird1': 90, 'bird2': 90, 'dust1': 90, 'dust2': 120, 'shards': 90, 'laundry1': 140, 'laundry2': 140})
    rgba = key(np.array(Image.open(p('props.png')).convert('RGB')), 0.6, lo=15)
    regions = [(110, 0, 370, 290), (500, 0, 600, 290), (700, 40, 1175, 250), (1310, 30, 1390, 255), (55, 320, 275, 510),
               (325, 340, 475, 495), (505, 340, 600, 495), (665, 325, 1065, 490), (1110, 325, 1515, 495), (35, 610, 410, 700),
               (425, 605, 765, 700), (805, 515, 970, 770), (1040, 515, 1205, 770), (1265, 515, 1430, 770), (60, 770, 325, 980),
               (355, 830, 605, 1000), (660, 850, 800, 955), (865, 815, 1175, 975), (1240, 815, 1455, 965)]
    sprite_sheet(p('props.png'), names, hs, dbg, decast=0.6, lo=15, boxes=trim_regions(rgba, regions))
    measure_arc()
  if want('cart'):
    rgba = key(np.array(Image.open(p('cart.png')).convert('RGB')), 0.4)
    bx = blobs(rgba)
    if len(bx) != 2: raise SystemExit(f'cart: found {len(bx)} sprites: {bx}')
    im = Image.fromarray(rgba)
    (fx0, fy0, fx1, fy1), (wx0, wy0, wx1, wy1) = bx
    save(im.crop((fx0, fy0, fx1, fy1)), 'cart-frame')
    save(im.crop((wx0, wy0, wx1, wy1)).resize((150, round(150 * (wy1 - wy0) / (wx1 - wx0))), Image.LANCZOS), 'cart-wheel')
    a = rgba[..., 3] > 128
    top = int(np.nonzero(a[:, (fx0 + fx1) // 2 + 120])[0].min())   # the tray's top, through the planks
    row = np.nonzero(a[top + 12, :])[0]; row = row[(row > fx0 + (fx1 - fx0) * 0.35) & (row < fx1)]
    CART.update(trayL=int(row.min() - fx0), trayR=int(row.max() + 1 - fx0), trayTop=int(top - fy0),
                hubs=[[int(x - fx0), int(688 - fy0)] for x in (95, 553, 990)], seat=[int(200 - fx0), int(392 - fy0)], grip=[int(372 - fx0), int(314 - fy0)],
                crank=[int(312 - fx0), int(655 - fy0)])
  if want('backs'):
    backdrop(p('bg-block.png'), 'bg-block', 53)
    backdrop(p('yard.png'), 'bg-yard', 53)
    src = np.array(Image.open(p('road.png')).convert('RGB'))
    t = Image.fromarray(tile(src, 160))
    t = t.resize((round(t.width * 1280 / 1536), 853), Image.LANCZOS).crop((0, 53, round(t.width * 1280 / 1536), 853))
    save(t, 'bg-road', 80)
    # the road surface, tiled, from the block painting's own road (game y 693 to 800)
    blk = np.array(Image.open(p('bg-block.png')).convert('RGB'))[896:1024]
    r = Image.fromarray(tile(blk, 200))
    save(r.resize((round(r.width * 1280 / 1536), 107), Image.LANCZOS), 'road', 80)
  if want('near'):
    src = np.array(Image.open(p('near.png')).convert('RGB'))
    rgba = key(src, 0.3, lo=30)
    rgba[690:970, 775:1095] = key(src, 0.3, lo=90)[690:970, 775:1095]   # the bougainvillea's pink flowers need the gentler key
    regions = [(10, 0, 810, 590), (820, 150, 1225, 590), (1255, 40, 1500, 590), (10, 650, 480, 970), (500, 670, 760, 970),
               (775, 690, 1095, 970), (1120, 810, 1320, 970), (1360, 740, 1500, 970)]
    names = 'tree1 tree2 lamp busstop roadsign bush bollards bin'.split()
    hs = {'tree1': 600, 'tree2': 420, 'lamp': 500, 'busstop': 300, 'roadsign': 300, 'bush': 200, 'bollards': 90, 'bin': 120}
    im = Image.fromarray(rgba)
    for nm, (x0, y0, x1, y1) in zip(names, trim_regions(rgba, regions)):
      c = im.crop((x0, y0, x1, y1))
      if c.height > hs[nm]: c = c.resize((round(c.width * hs[nm] / c.height), hs[nm]), Image.LANCZOS)
      save(c, nm)

  # the sizes of everything in the folder (sprites from earlier runs too), for the scene
  for f in sorted(os.listdir(OUT)):
    if f.endswith('.webp') and f[:-5] not in SIZES: SIZES[f[:-5]] = list(Image.open(os.path.join(OUT, f)).size)
  with open(OUT_TS, 'w') as fh:
    fh.write('// Generated by scripts/karung-guni-art.py: the size of every Karung Guni sprite in public/karung-guni/, so the\n')
    fh.write('// scene can place a sprite before its image has loaded. Do not edit by hand.\n')
    fh.write('export const SIZES: Record<string, [number, number]> = {\n')
    for k in sorted(SIZES): fh.write(f"  '{k}': [{SIZES[k][0]}, {SIZES[k][1]}],\n")
    fh.write('};\n')
    fh.write('/** the painted tilt arc: its centre and mid-band radius in sprite pixels, and the band edges in degrees from upright */\n')
    fh.write('export const ARC = ' + json.dumps(ARC) + ';\n')
    fh.write('/** the painted cart frame: the tray, the three axle hubs, the saddle, the grip and the crank in sprite pixels */\n')
    fh.write('export const CART = ' + json.dumps(CART) + ';\n')


ARC, CART = {}, {}
PREV = os.path.join(ROOT, 'lib/karung-guni-art.ts')
if os.path.exists(PREV):   # keep the measurements of sheets not rebuilt this run
  for line in open(PREV):
    for nm, d in (('ARC', ARC), ('CART', CART)):
      if line.startswith(f'export const {nm} = '): d.update(json.loads(line.split(' = ', 1)[1].rstrip(';\n')))


def measure_arc():
  """fit a circle to the painted arc's outer edge, then walk its mid-band and find where green turns amber and amber red"""
  im = np.array(Image.open(os.path.join(OUT, 'arc.webp')).convert('RGBA')).astype(np.float32)
  a = im[..., 3] > 128
  H, W = a.shape
  # the outer edge: the first solid pixel down each column
  xs, ys = [], []
  for x in range(4, W - 4):
    r = np.nonzero(a[:, x])[0]
    if len(r): xs.append(x); ys.append(r[0])
  xs, ys = np.array(xs, float), np.array(ys, float)
  A = np.c_[2 * xs, 2 * ys, np.ones_like(xs)]
  cx, cy, c = np.linalg.lstsq(A, xs ** 2 + ys ** 2, rcond=None)[0]
  ro = float(np.sqrt(c + cx ** 2 + cy ** 2))
  # the inner edge straight up from the centre
  col = np.nonzero(a[:, int(round(cx))])[0]
  ri = cy - col.max()
  rm = (ro + ri) / 2
  def kind(deg):
    t = np.radians(deg); x, y = cx + rm * np.sin(t), cy - rm * np.cos(t)
    if not (0 <= int(y) < H and 0 <= int(x) < W) or not a[int(y), int(x)]: return 'none'
    r, g, b = im[int(y) - 2:int(y) + 3, int(x) - 2:int(x) + 3, :3].reshape(-1, 3).mean(0)
    return 'green' if g > r * 1.05 else 'amber' if g > r * 0.62 else 'red'
  out = {}
  for side in (1, -1):
    seq = [(d, kind(side * d)) for d in np.arange(0, 100, 0.5)]
    g_end = next(d for d, k in seq if k != 'green')
    a_end = next(d for d, k in seq if d > g_end and k not in ('amber', 'green'))
    end = next((d for d, k in seq if d > a_end and k == 'none'), 90.0)
    out[side] = (g_end, a_end, end)
  ARC.update(cx=round(float(cx), 1), cy=round(float(cy), 1), r=round(float(rm), 1), ro=round(ro, 1), ri=round(float(ri), 1),
             green=round((out[1][0] + out[-1][0]) / 2, 1), amber=round((out[1][1] + out[-1][1]) / 2, 1), end=round((out[1][2] + out[-1][2]) / 2, 1))
  print('arc', ARC, out)

if __name__ == '__main__':
  main()
