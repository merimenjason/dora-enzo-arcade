# Builds every arcade game icon at 512x512 with smooth transparent edges.
#
# Source: the original sheets and individual illustrations in art/arcade-icons. Cut at source resolution, remove
# transparent gutter haze and specks, then centre and resize with Lanczos. Do not reduce icons to the menu chrome's
# 64-pixel drawing grid, quantize their colours, or harden their alpha: those steps discard illustration detail.
#
# Four formerly pixel-corrected icons now have their own high-resolution illustrations in HIGH_RES_SINGLES:
#  - Night Survivors: predators' eyes glow in the dark around Enzo.
#  - Paw Buster X: Dora has the buster and Enzo the saber, so the blaster becomes a whisker saber.
#  - Dusty Hollow: a cosy seaside village, not a cave: Dora fishing off a jetty below the cottages.
#  - Fluff Forge: a course maker, not a smithy: Dora's hammer builds bricks, a spring and a cloud.
#
# Games 17 to 114 come from sheet-02.png to sheet-08.png in the same folder (see SHEETS), whose cells are found
# automatically. CAST_SHEETS replace the cells of icons that had neither Dora nor Enzo, and an icon listed in SINGLES
# is cut from its own picture instead.
#
# Also draws public/arcade/dora.png and enzo.png, the two mascots peeking over the menu's marquee.
#
# Run: python3 scripts/arcade-icons.py            (writes the icons and mascots)
#      python3 scripts/arcade-icons.py --preview  (also writes an 8x contact sheet to .checks/arcade-icons.png)
import sys
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SHEET = ROOT / 'art/arcade-icons/sheet.webp'
OUT = ROOT / 'public/arcade/icons'
N = 64
ICON_SIZE = 512

# Sheet rows (y ranges) and the x ranges of the four icons in each, found from the transparent gutters.
ROWS = [(13, 268), (274, 539), (543, 807), (817, 1077)]
COLS = [
 [(6, 359), (369, 704), (760, 1046), (1089, 1446)],
 [(7, 348), (382, 694), (732, 1057), (1079, 1439)],
 [(7, 339), (364, 680), (703, 1060), (1079, 1446)],
 [(7, 347), (354, 707), (721, 1065), (1089, 1435)],
]
# Arcade order; the file name is the game's route without the slash.
SLUGS = ['fighter', 'checkpoint-remake', 'checkpoint', 'escape', 'adventure', 'chin-x-pit', 'survival', 'kart',
 'soccer', 'hop', 'dust-bath', 'mountain-retreat', 'paw-buster', 'burrow-town', 'dusty-hollow', 'fluff-forge']

# Arcade order, like SLUGS: the games on each extra sheet, left to right and top to bottom, four to a row.
SHEETS = {
 'sheet-02.png': [
  'fluffstevania', 'clash', 'hay-maze', 'chinchillas-vs-zombies', 'scribble', 'tactics', 'barrage', 'summit',
  'poof', 'express', 'moonlight', 'pinball', 'detectives', 'frontier', 'moonpond', 'saga',
 ],
 'sheet-03.png': [
  'kitchen', 'acorn-hand', 'whisker-ware', 'brawl', 'trek', 'cave', 'hunt', 'putt',
  'roll', 'pawhaven', 'disco', 'pebble', 'safari', 'dungeon', 'command', 'hayloft',
 ],
 'sheet-04.png': [
  'parade', 'prism', 'seedstorm', 'driftwood', 'ropeclimb', 'echo', 'snowdrift', 'meadow',
  'bridges', 'pottery', 'stars', 'orbit', 'pips', 'fold', 'fort', 'curl',
 ],
 'sheet-05.png': [
  'honey', 'powder', 'cubby', 'kite', 'shadow', 'clatter', 'market', 'band',
  'tide', 'rally', 'pass', 'smash', 'deep', 'skate', 'balloon', 'glider',
 ],
 'sheet-06.png': [
  'clocktower', 'tether', 'frame', 'order', 'coin', 'smith', 'combo', 'space',
  'rulebook', 'snowball', 'league', 'misprint', 'clinic', 'bellspire', 'overclock', 'cloudsteel',
 ],
 'sheet-07.png': [
  'salt-dust', 'brinelight', 'above-and-below', 'every-creature', 'after-dark', 'highburrow', 'cloudpop', 'straits',
  'jade-street', 'tembusu', 'lookout-ridge', 'kopi', 'dragon-playground', 'moth-hoop', 'tambak', 'neon-lane',
 ],
 'sheet-08.png': [
  'jong', 'squall',
 ],
}
# Redrawn sheets that put Dora or Enzo into icons that had neither, or too small. They replace the cells above.
CAST_SHEETS = {
 'cast-01.png': [
  'hay-maze', 'scribble', 'tactics', 'summit', 'poof', 'pinball', 'frontier', 'acorn-hand',
  'brawl', 'putt', 'pawhaven', 'pebble', 'command', 'hayloft', 'parade', 'prism',
 ],
 'cast-02.png': [
  'meadow', 'bridges', 'stars', 'pips', 'fold', 'honey', 'cubby', 'shadow',
  'clatter', 'band', 'tide', 'pass', 'deep', 'clocktower', 'order', 'combo',
 ],
 'cast-03.png': [
  'rulebook', 'league', 'bellspire', 'salt-dust', 'highburrow', 'cloudpop', 'straits', 'tembusu',
  'moth-hoop', 'jong', 'ropeclimb', 'squall',
 ],
}
# Icons redrawn on their own because their sheet cell came out wrong: slug -> picture in art/arcade-icons.
SINGLES = {
 'pebble': 'single-pebble.webp',
 'bridges': 'single-bridges.webp',
 'cosmic-odyssey': 'single-cosmic-odyssey.webp',
 'coin': 'single-coin.webp',
 'durian-runtuh': 'single-durian-runtuh.webp',
 'clocktower': 'single-clocktower.webp',
 'poof': 'single-poof.webp',
 'whisker-ware': 'single-whisker-ware.webp',
 'rally': 'single-rally.webp',
 'snowball': 'single-snowball.webp',
 'clinic': 'single-clinic.webp',
 'every-creature': 'single-every-creature.webp',
 'lapis': 'single-lapis.webp',
 'still-warm': 'single-still-warm.webp',
 'chope': 'single-chope.webp',
 'skyline': 'single-skyline.webp',
}
HIGH_RES_SINGLES = {
 'survival': 'single-survival.png',
 'paw-buster': 'single-paw-buster.png',
 'dusty-hollow': 'single-dusty-hollow.png',
 'fluff-forge': 'single-fluff-forge.png',
 'iron-whisker': 'single-iron-whisker.png',
 'whiskerwatch': 'single-whiskerwatch.png',
 'whisker-smash': 'single-whisker-smash.png',
 'critter-cup': 'single-critter-cup.png',
 'velvet-drift': 'single-velvet-drift.png',
 'bullet-slice': 'single-bullet-slice.png',
 'gourd-fever': 'single-gourd-fever.png',
 'andes-wings': 'single-andes-wings.png',
 'ancient-gourd': 'single-ancient-gourd.png',
 'takraw': 'single-takraw.png',
 'the-ship': 'single-the-ship.png',
 'haw-par': 'single-haw-par.png',
 'court-clerk': 'single-court-clerk.png',
 'lost-and-found': 'single-lost-and-found.png',
 'otter-defence': 'single-otter-defence.png',
 'karung-guni': 'single-karung-guni.png',
 'shadow-parade': 'single-shadow-parade.png',
 'battle-chins': 'single-battle-chins.png',
 'nine-lives-high': 'single-nine-lives-high.png',
 'hawker-heights': 'single-hawker-heights.png',
 'platform-pals': 'single-platform-pals.png',
 'same-rain': 'single-same-rain.png',
 'matchbox': 'single-matchbox.png',
 'block-88': 'single-block-88.png',
 'merlion': 'single-merlion.png',
 'black-ice': 'single-black-ice.png',
 'sunspoke': 'single-sunspoke.png',
 'lotus-leap': 'single-lotus-leap.png',
 'claw-current': 'single-claw-current.png',
 'bao-belt': 'single-bao-belt.png',
 'copper-canyon': 'single-copper-canyon.png',
 'kelong': 'single-kelong.png',
 'borrowed-trouble': 'single-borrowed-trouble.png',
 'estate-sale': 'single-estate-sale.png',
 'last-jam': 'single-last-jam.png',
 'two-tonne': 'single-two-tonne.png',
 'road-has-teeth': 'single-road-has-teeth.png',
 'halleys-backhand': 'single-halleys-backhand.png',
 'lend-me-your-thunder': 'single-lend-me-your-thunder.png',
 'crown-of-the-gasing': 'single-crown-of-the-gasing.png',
 'nice-quiet-hill': 'single-nice-quiet-hill.png',
 'goldvein': 'single-goldvein.png',
 'definitely-not-sheep': 'single-definitely-not-sheep.png',
 'silkspine': 'single-silkspine.png',
 'prismkeep': 'single-prismkeep.png',
 'tinkervale': 'single-tinkervale.png',
}
# Icons that never came out right. Their games keep the menu's cabinet.
LEFT_OUT = set()

# Shared palette for hand-drawn pixels, picked from the sheet.
OUTLINE = (38, 26, 34, 255)
P = {
 'ink': OUTLINE, 'cream': (246, 214, 176, 255), 'cream2': (226, 184, 146, 255), 'pink': (240, 150, 160, 255),
 'ruby': (120, 22, 36, 255), 'grey': (172, 164, 170, 255), 'grey2': (130, 122, 132, 255),
 'steel': (222, 230, 238, 255), 'steel2': (150, 164, 182, 255), 'gold': (250, 206, 74, 255), 'gold2': (214, 146, 40, 255),
 'brown': (150, 92, 52, 255), 'brown2': (104, 62, 38, 255), 'wood': (196, 132, 76, 255),
 'red': (220, 72, 60, 255), 'red2': (160, 44, 44, 255), 'brick': (204, 96, 64, 255), 'brick2': (150, 62, 46, 255),
 'mortar': (236, 196, 160, 255), 'green': (122, 186, 84, 255), 'green2': (72, 132, 64, 255), 'green3': (44, 92, 52, 255),
 'sea': (72, 150, 206, 255), 'sea2': (44, 104, 168, 255), 'foam': (206, 236, 246, 255), 'sky': (150, 206, 236, 255),
 'white': (255, 250, 240, 255), 'cloud2': (206, 214, 236, 255), 'yellowglow': (255, 236, 120, 255),
 'cyan': (140, 236, 255, 255), 'cyan2': (60, 180, 236, 255), 'seed': (170, 236, 96, 255), 'seed2': (96, 190, 70, 255),
 'roof': (214, 98, 78, 255), 'roof2': (164, 64, 58, 255), 'roofb': (98, 132, 196, 255), 'roofb2': (66, 92, 150, 255),
 'wall': (246, 230, 196, 255), 'wall2': (214, 190, 150, 255), 'win': (255, 214, 110, 255),
}


def cut(i):
  """Icon i from the first sheet, trimmed at source resolution before resizing."""
  r, c = divmod(i, 4)
  (y0, y1), (x0, x1) = ROWS[r], COLS[r][c]
  img = Image.open(SHEET).convert('RGBA')
  return cut_cell(img, solid_mask(img), x0, y0, x1, y1)


def square(crop):
  """A trimmed source picture on a square transparent canvas, with a little air, at ICON_SIZE."""
  w, h = crop.size
  s = round(max(w, h) * 1.06)
  sq = Image.new('RGBA', (s, s), (0, 0, 0, 0))
  sq.paste(crop, ((s - w) // 2, (s - h) // 2))
  # Premultiply before scaling so transparent pixels don't bleed dark fringes into the edge.
  return sq.resize((ICON_SIZE, ICON_SIZE), Image.Resampling.LANCZOS)


# The sheets' gutters carry an invisible haze (alpha under 16, the first sheet's too), so that counts as clear.
CLEAR, SPECK = 16, 20


def runs(v):
  """The (start, end) runs of True in a row of booleans."""
  d = np.flatnonzero(np.diff(np.concatenate(([0], v.astype(np.int8), [0]))))
  return list(zip(d[::2].tolist(), d[1::2].tolist()))


def solid_mask(img):
  """Where a picture has anything in it, without stray specks of under SPECK connected pixels."""
  m = np.array(img)[:, :, 3] >= CLEAR
  parent, size, found, prev = [], [], [], []
  def root(k):
    while parent[k] != k:
      parent[k] = parent[parent[k]]; k = parent[k]
    return k
  for y in range(m.shape[0]):
    row = []
    for x0, x1 in runs(m[y]):
      k = len(parent)
      parent.append(k); size.append(x1 - x0)
      for p0, p1, pk in prev:
        if p0 < x1 and x0 < p1 and root(k) != root(pk):
          size[root(pk)] += size[root(k)]; parent[root(k)] = root(pk)
      row.append((x0, x1, k)); found.append((y, x0, x1, k))
    prev = row
  out = np.zeros_like(m)
  for y, x0, x1, k in found:
    out[y, x0:x1] = size[root(k)] >= SPECK
  return out


def bands(filled, n, what):
  """Split a row of booleans into n bands at the clear gap nearest each of the n - 1 grid lines, since a band may have
  gaps of its own (a flying ball, falling snow). A gap over a quarter of a cell from its grid line isn't a gutter."""
  r, size = runs(filled), len(filled)
  cuts = []
  for k in range(1, n):
    line = size * k / n
    gaps = [(0 if a[1] <= line <= b[0] else min(abs(a[1] - line), abs(b[0] - line)), a[1]) for a, b in zip(r, r[1:])]
    off, at = min(gaps, default=(size, 0))
    if off > size / n / 4 or at in cuts:
      raise SystemExit(f'{what}: no clear gutter {k} of {n - 1}; filled runs are {r}')
    cuts.append(at)
  out = []
  for lo, hi in zip([0] + cuts, cuts + [size]):
    inside = [a for a in r if a[0] >= lo and a[1] <= hi]
    if not inside:
      raise SystemExit(f'{what}: an empty cell between {lo} and {hi}')
    out.append((inside[0][0], inside[-1][1]))
  return out


def cut_cell(img, mask, x0, y0, x1, y1):
  """One cell of a picture, specks removed, trimmed, squared and scaled."""
  a = np.array(img)[y0:y1, x0:x1]
  m = mask[y0:y1, x0:x1]
  a[~m] = 0
  ys, xs = np.flatnonzero(m.any(1)), np.flatnonzero(m.any(0))
  return square(Image.fromarray(a[ys[0]:ys[-1] + 1, xs[0]:xs[-1] + 1]))


def open_art(name):
  img = Image.open(SHEET.parent / name)
  if img.mode != 'RGBA' or img.getchannel('A').getextrema()[0] != 0:
    raise SystemExit(f'{name}: no transparent background')
  return img


def cut_sheet(name, slugs):
  """Every icon on an extra sheet, found by its gutters, as {slug: ICON_SIZE x ICON_SIZE image}."""
  img = open_art(name)
  mask = solid_mask(img)
  cols = min(4, len(slugs))
  boxes = []
  for y0, y1 in bands(mask.any(1), -(-len(slugs) // cols), f'{name} rows'):
    boxes += [(x0, y0, x1, y1) for x0, x1 in bands(mask[y0:y1].any(0), cols, f'{name} row at y {y0}')]
  if len(boxes) != len(slugs):
    raise SystemExit(f'{name}: {len(boxes)} cells for {len(slugs)} games')
  return {slug: cut_cell(img, mask, *box) for slug, box in zip(slugs, boxes)}


def cut_single(name):
  img = open_art(name)
  return cut_cell(img, solid_mask(img), 0, 0, *img.size)


def harden(img, colours=48):
  """Hard alpha edge and a reduced palette: no antialiasing left."""
  a = np.array(img)
  alpha = a[:, :, 3]
  solid = alpha >= 110
  rgb = Image.fromarray(a[:, :, :3])
  q = np.array(rgb.quantize(colours, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB'))
  out = np.zeros_like(a)
  out[:, :, :3] = q
  out[:, :, 3] = np.where(solid, 255, 0)
  out[~solid] = 0
  return out


class Canvas:
  """A 64x64 RGBA array with a few pixel-art drawing helpers. (x, y) from the top left."""
  def __init__(self, a=None, w=N, h=N):
    self.a = np.zeros((h, w, 4), np.uint8) if a is None else a.copy()
    self.h, self.w = self.a.shape[:2]

  def px(self, x, y, c):
    if 0 <= x < self.w and 0 <= y < self.h:
      self.a[y, x] = P[c] if isinstance(c, str) else c

  def rect(self, x0, y0, x1, y1, c):  # inclusive
    for y in range(y0, y1 + 1):
      for x in range(x0, x1 + 1):
        self.px(x, y, c)

  def clear(self, x0, y0, x1, y1):
    self.a[max(y0, 0):y1 + 1, max(x0, 0):x1 + 1] = 0

  def line(self, x0, y0, x1, y1, c):
    dx, dy = abs(x1 - x0), -abs(y1 - y0)
    sx, sy = (1 if x0 < x1 else -1), (1 if y0 < y1 else -1)
    err = dx + dy
    while True:
      self.px(x0, y0, c)
      if x0 == x1 and y0 == y1:
        break
      e2 = 2 * err
      if e2 >= dy:
        err += dy; x0 += sx
      if e2 <= dx:
        err += dx; y0 += sy

  def disc(self, cx, cy, r, c, ry=None):
    ry = r if ry is None else ry
    for y in range(int(cy - ry) - 1, int(cy + ry) + 2):
      for x in range(int(cx - r) - 1, int(cx + r) + 2):
        if ((x - cx) / (r + .01)) ** 2 + ((y - cy) / (ry + .01)) ** 2 <= 1:
          self.px(x, y, c)

  def rows(self, x0, y0, art, key):
    """Stamp a little sprite written as strings; '.' is skipped, other characters map through key."""
    for j, row in enumerate(art):
      for i, ch in enumerate(row):
        if ch != '.':
          self.px(x0 + i, y0 + j, key[ch])

  def paste(self, other, dx=0, dy=0, region=None):
    """Draw the solid pixels of another canvas (optionally only region x0,y0,x1,y1 of it) shifted by dx, dy."""
    x0, y0, x1, y1 = region or (0, 0, other.w - 1, other.h - 1)
    for y in range(y0, y1 + 1):
      for x in range(x0, x1 + 1):
        if other.a[y, x, 3]:
          self.px(x + dx, y + dy, tuple(int(v) for v in other.a[y, x]))

  def outline(self, mask=None):
    """Put the dark outline round every solid shape: transparent pixels touching a solid one go dark."""
    solid = self.a[:, :, 3] > 0
    pad = np.pad(solid, 1)
    grow = pad[:-2, 1:-1] | pad[2:, 1:-1] | pad[1:-1, :-2] | pad[1:-1, 2:]
    edge = grow & ~solid
    if mask is not None:
      edge &= mask
    self.a[edge] = OUTLINE

  def image(self):
    return Image.fromarray(self.a, 'RGBA')


# ---------------------------------------------------------------------------------------------- corrections

def sat(px):
  r, g, b = (int(v) for v in px[:3])
  return max(r, g, b) - min(r, g, b)


def fix_survival(c):
  # Glowing predator eyes in the dark round Enzo: only drawn where the night is already dark.
  for x, y in ((3, 24), (46, 46), (54, 41), (58, 33)):
    if all(c.a[y, x + k, 3] and sum(int(v) for v in c.a[y, x + k, :3]) < 300 for k in (0, 2)):
      c.px(x, y, 'yellowglow'); c.px(x + 2, y, 'yellowglow')


def fix_paw_buster(c):
  # The sheet gave Enzo a blaster, but in the game Dora has the buster and Enzo the whisker saber. The blaster's
  # blue (below the visor) is painted over with Dora's fur and Enzo holds a saber across the front instead.
  a = c.a
  for y in range(33, 46):
    for x in range(26, 56):
      px = a[y, x]
      if px[3] and px[2] > 150 and int(px[2]) > int(px[0]) + 40:
        a[y, x] = P['cream']
      elif px[3] and sum(int(v) for v in px[:3]) < 140 and x > 33 and y < 43:
        a[y, x] = P['cream2']  # the barrel's outline
  saber = Canvas()
  saber.line(33, 42, 61, 36, 'cyan')
  saber.line(33, 41, 61, 35, 'white')
  saber.line(34, 43, 61, 37, 'cyan2')
  saber.rows(27, 41, ['rrrrrr', 'RRRRRR', '.r..r.'], {'r': 'red', 'R': 'red2'})
  saber.outline()
  c.paste(saber)


def chinchilla(cv, cx, cy, dora=True):
  """A sitting chinchilla in the sheet's chibi style, head centred on (cx, cy): big round ears with pink insides, a
  round head, a plump body. Dora is cream with ruby eyes and a pink bow; Enzo is grey with dark eyes."""
  f, f2 = ('cream', 'cream2') if dora else ('grey', 'grey2')
  cv.disc(cx + 1, cy + 9, 7, f2, ry=5)  # body
  cv.disc(cx, cy + 8, 6.5, f, ry=4.5)
  for ex in (-5, 5):  # ears
    cv.disc(cx + ex, cy - 6, 3.4, f2)
    cv.disc(cx + ex, cy - 6, 2.2, 'pink')
  cv.disc(cx, cy, 7, f, ry=5.6)  # head
  cv.rect(cx - 6, cy + 4, cx + 6, cy + 4, f2)
  eye = 'ruby' if dora else 'ink'
  for ex in (-4, 2):
    cv.rect(cx + ex, cy - 1, cx + ex + 1, cy + 1, eye)
    cv.px(cx + ex + 1, cy - 1, 'white')
  cv.px(cx - 6, cy + 2, 'pink'); cv.px(cx + 5, cy + 2, 'pink')  # cheeks
  cv.px(cx - 1, cy + 2, (214, 120, 130, 255))  # nose
  if dora:  # the pink bow between her ears
    cv.rows(cx + 1, cy - 8, ['bb.bb', 'bBbBb', 'bb.bb'], {'b': 'pink', 'B': 'red2'})


def part(draw, size=None):
  """Draw one object on its own layer and give it its own dark outline, the way the sheet's art is inked."""
  layer = Canvas(w=size[0], h=size[1]) if size else Canvas()
  draw(layer)
  layer.outline()
  return layer


def make_dusty_hollow():
  c = Canvas()
  # A round vignette of the hollow: sky, a green hill of cottages, the sea.
  c.disc(32, 31, 30, 'sky', ry=27)
  c.disc(49, 13, 4, 'yellowglow')
  c.disc(49, 13, 3, (255, 246, 176, 255))
  c.disc(30, 38, 32, 'green', ry=13)
  c.disc(14, 33, 10, 'green', ry=6)
  c.disc(30, 40, 32, 'green2', ry=4)
  for x, y in ((6, 34), (54, 30), (58, 33)):
    c.disc(x, y, 2.5, 'green3')
  def cottage(x, y, roof, roof2):
    def d(l):
      l.rect(x, y + 5, x + 9, y + 12, 'wall')
      l.rect(x, y + 11, x + 9, y + 12, 'wall2')
      for k in range(6):
        l.rect(x - 1 + k, y + 5 - k, x + 10 - k, y + 5 - k, roof)
      l.rect(x - 1, y + 5, x + 10, y + 5, roof2)
      l.rect(x + 2, y + 7, x + 3, y + 8, 'win')
      l.rect(x + 6, y + 8, x + 7, y + 12, 'brown')
    c.paste(part(d))
  cottage(8, 19, 'roof', 'roof2')
  cottage(25, 15, 'roofb', 'roofb2')
  cottage(42, 21, 'roof', 'roof2')
  # The sea along the bottom, with foam and a darker swell.
  c.rect(0, 42, 63, 63, 'sea')
  c.rect(0, 42, 63, 42, 'foam')
  for x0, y0 in ((6, 47), (40, 46), (52, 52), (28, 55)):
    c.rect(x0, y0, x0 + 3, y0, 'foam')
  for x0, y0 in ((10, 56), (22, 50), (44, 58)):
    c.rect(x0, y0, x0 + 4, y0, 'sea2')
  # Cut everything to the vignette.
  for y in range(N):
    for x in range(N):
      if ((x - 32) / 31.5) ** 2 + ((y - 33) / 24.5) ** 2 > 1:
        c.a[y, x] = 0
  c.outline()
  # The jetty, from the left into the water.
  def jetty(l):
    l.rect(1, 45, 26, 47, 'wood')
    l.rect(1, 48, 26, 48, 'brown')
    for x in (4, 13, 22):
      l.rect(x, 49, x + 1, 55, 'brown2')
  c.paste(part(jetty))
  # The rod and line first, so Dora's paw sits over the rod.
  def rod(l):
    l.line(22, 42, 43, 22, 'brown')
    l.line(23, 42, 44, 22, 'wood')
  c.paste(part(rod))
  c.line(44, 22, 47, 46, (236, 236, 236, 255))
  c.rows(46, 45, ['.w.', 'rrr', 'rrr'], {'w': 'white', 'r': 'red'})
  # Dora sitting on the end of the jetty.
  def dora(l):
    chinchilla(l, 14, 33, dora=True)
    l.disc(21, 41, 1.8, 'cream')
  c.paste(part(dora))
  return c


def fix_fluff_forge(c):
  # Fluff Forge is a course maker, not a smithy. Keep Dora, her goggles and her raised hammer; drop the forge behind
  # her and the anvil in front, and let the hammer build a course of bricks, a spring, a cloud and a coin.
  a = c.a
  keep = np.zeros((N, N), bool)
  for y in range(N):
    for x in range(N):
      px = a[y, x]
      if not px[3]:
        continue
      bright = sum(int(v) for v in px[:3]) > 450
      orange = px[0] > 140 and px[2] < 90 and sat(px) > 80
      if x <= 21:
        keep[y, x] = True  # her tail and the left of her
      elif y <= 18:
        keep[y, x] = x <= 31 and bright  # her fur, not the forge's dark stone behind her head
      elif x <= 30 and y <= 39:
        keep[y, x] = x <= 28 or bright or orange  # goggles, face and body
      elif 31 <= x <= 41 and 25 <= y <= 31:
        keep[y, x] = min(px[:3]) > 100 and sat(px) < 40  # the hammer head's grey steel
      elif 31 <= x <= 37 and 32 <= y <= 36:
        keep[y, x] = orange or (px[0] > 120 and sat(px) > 50 and px[2] < 110)  # the wooden handle
      elif 28 <= x <= 35 and 36 <= y <= 40:
        keep[y, x] = bright  # the paw on the handle
      elif x <= 24:
        keep[y, x] = True
  a[~keep] = 0
  c.outline()
  def course(l):
    def brick(x, y):
      l.rect(x, y, x + 8, y + 7, 'brick')
      l.rect(x, y + 3, x + 8, y + 3, 'brick2')
      l.rect(x, y + 7, x + 8, y + 7, 'brick2')
      l.rect(x + 4, y, x + 4, y + 2, 'brick2')
      l.rect(x + 2, y + 4, x + 2, y + 6, 'brick2')
      l.rect(x + 6, y + 4, x + 6, y + 6, 'brick2')
      l.rect(x, y, x + 3, y, (236, 140, 100, 255))
    for i in range(4):
      brick(23 + i * 10, 45)
    brick(53, 36)
  c.paste(part(course))
  def spring(l):
    l.rows(43, 37, ['ggggggg', '.r...r.', '..rrr..', '.r...r.', '..rrr..', '.r...r.', 'sssssss'],
     {'g': 'gold', 'r': 'red', 's': 'steel2'})
  c.paste(part(spring))
  def sky(l):
    l.disc(47, 14, 4, 'white'); l.disc(53, 12, 5, 'white'); l.disc(58, 15, 3.4, 'white')
    l.rect(44, 15, 60, 18, 'white'); l.rect(45, 18, 59, 18, 'cloud2')
    l.disc(47, 27, 3, 'gold'); l.rect(47, 25, 47, 29, 'gold2'); l.px(46, 25, 'white')
  c.paste(part(sky))
  for x, y in ((25, 41), (28, 39), (22, 39)):  # a spark where the hammer lands
    c.px(x, y, 'yellowglow')


def mascot(dora):
  """Dora or Enzo for the marquee, in the sheet's chibi style and three-quarter view, facing right; Enzo is mirrored
  so the two face each other across the sign. One shared drawing, so their proportions always match. Dora is
  white with ruby eyes and a pink bow; Enzo is cool grey with dark eyes. Both have big round ears with pink
  insides, fluffy cheeks, paws held together and a bushy tail."""
  if dora:
    fur, shade, deep, light = (252, 238, 222, 255), (232, 206, 184, 255), (204, 172, 150, 255), (255, 250, 242, 255)
    eye = (128, 20, 38, 255)
  else:
    fur, shade, deep, light = (182, 178, 192, 255), (148, 144, 162, 255), (118, 112, 134, 255), (206, 204, 216, 255)
    eye = (34, 26, 36, 255)
  pink, pink2 = (240, 152, 166, 255), (252, 196, 202, 255)
  W, H = 48, 46
  cx, cy = 23, 21  # centre of the head
  c = Canvas(w=W, h=H)
  def tail(l):  # a bushy tail curling up behind the body
    l.disc(cx - 12, cy + 15, 4.4, shade)
    l.disc(cx - 13, cy + 11, 3.6, fur)
    l.disc(cx - 12, cy + 8, 2.6, fur)
    l.px(cx - 14, cy + 10, light); l.px(cx - 13, cy + 7, light)
  c.paste(part(tail, (W, H)))
  def body(l):  # a plump, pear-shaped body
    l.disc(cx - 1, cy + 15, 10, shade, ry=7)
    l.disc(cx - 2, cy + 14, 9, fur, ry=6)
    l.disc(cx + 1, cy + 16, 5, light, ry=3)  # pale belly
  c.paste(part(body, (W, H)))
  def ear(x, y, r, ry):
    def d(l):
      l.disc(x, y, r, shade, ry=ry)
      l.disc(x - .5, y - .5, r - 1, fur, ry=ry - 1)
      l.disc(x, y + .5, r - 2.4, pink, ry=ry - 2.4)
      l.disc(x - .6, y - .4, max(r - 3.8, .8), pink2, ry=max(ry - 4, 1))
    return d
  c.paste(part(ear(cx + 7, cy - 11, 5.4, 5.8), (W, H)))  # the far ear, a little smaller
  c.paste(part(ear(cx - 6, cy - 11, 6.4, 6.8), (W, H)))  # the near ear
  def head(l):
    l.disc(cx, cy + 1, 11.6, shade, ry=10)
    l.disc(cx - 8, cy + 5, 4.6, shade)  # fluffy jowls
    l.disc(cx + 8, cy + 6, 4.2, shade)
    l.disc(cx - .5, cy, 11, fur, ry=9.2)
    l.disc(cx - 8, cy + 4, 4, fur)
    l.disc(cx + 8, cy + 5, 3.6, fur)
    l.disc(cx - 4, cy - 5, 4.5, light, ry=2.4)  # light from the upper left
    for x, y in ((cx - 12, cy + 6), (cx - 11, cy + 8), (cx + 11, cy + 8)):  # tufts
      l.px(x, y, fur)
  c.paste(part(head, (W, H)))
  # The face, turned a little to the right: eyes and nose sit right of centre.
  for ex, tall in ((cx - 2, 5), (cx + 5, 5)):
    c.rect(ex, cy, ex + 2, cy + tall - 1, eye)
    c.rect(ex + 1, cy - 1, ex + 1, cy + tall, eye)
    c.px(ex, cy, 'white'); c.px(ex + 1, cy, 'white'); c.px(ex, cy + 1, 'white')
    c.px(ex + 2, cy + tall - 1, tuple(min(255, v + 60) for v in eye[:3]) + (255,))
  c.rect(cx - 6, cy + 5, cx - 4, cy + 5, (246, 168, 176, 255))  # blush
  c.rect(cx + 8, cy + 5, cx + 9, cy + 5, (246, 168, 176, 255))
  c.rect(cx + 2, cy + 5, cx + 3, cy + 5, (214, 108, 126, 255))  # nose
  c.px(cx + 2, cy + 6, OUTLINE); c.px(cx + 3, cy + 7, OUTLINE); c.px(cx + 4, cy + 6, OUTLINE)  # mouth
  # Paws held together in front of the chest: two soft ovals with a little ink between them.
  for x in (cx - 2, cx + 3):
    c.disc(x, cy + 12, 2.3, light, ry=1.8)
    c.px(x - 1, cy + 14, shade); c.px(x, cy + 14, shade); c.px(x + 1, cy + 14, shade)
  c.px(cx, cy + 12, shade); c.px(cx + 1, cy + 12, shade); c.px(cx + 1, cy + 13, deep)
  if dora:  # a pink bow at the base of her near ear
    def bow(l):
      l.rows(cx - 2, cy - 11, ['bb...bb', 'bbb.bbb', 'bBbkbBb', 'bbb.bbb', 'bb...bb'],
       {'b': (238, 116, 140, 255), 'B': (194, 70, 100, 255), 'k': (176, 56, 86, 255)})
    c.paste(part(bow, (W, H)))
  return c


def mascots():
  out = ROOT / 'public/arcade'
  for name, cv in (('dora', mascot(True)), ('enzo', mascot(False))):
    img = cv.image()
    if name == 'enzo':  # he sits on the right of the sign, facing Dora
      img = img.transpose(Image.FLIP_LEFT_RIGHT)
    img = img.crop(img.getbbox())
    img.save(out / f'{name}.png', optimize=True)
    print(name, img.size)


# ---------------------------------------------------------------------------------------------- menu art
# The rest of the menu's pixel art: the marquee logo, the genre icons, the cabinet that frames a game without its own
# icon yet, and a potted plant. Same outline and palette as the icons.

BIG = {  # 7x9 capitals for ARCADE, drawn at two art pixels per font pixel
 'A': ['.#####.', '##...##', '##...##', '##...##', '#######', '##...##', '##...##', '##...##', '##...##'],
 'R': ['######.', '##...##', '##...##', '##...##', '######.', '##.##..', '##..##.', '##...##', '##...##'],
 'C': ['.######', '##.....', '##.....', '##.....', '##.....', '##.....', '##.....', '##.....', '.######'],
 'D': ['######.', '##...##', '##...##', '##...##', '##...##', '##...##', '##...##', '##...##', '######.'],
 'E': ['#######', '##.....', '##.....', '##.....', '######.', '##.....', '##.....', '##.....', '#######'],
}
SMALL = {  # 5x7 for DORA & ENZO'S
 'D': ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
 'O': ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
 'R': ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
 'A': ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
 '&': ['.##..', '#..#.', '#.#..', '.#...', '#.#.#', '#..#.', '.##.#'],
 'E': ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
 'N': ['#...#', '##..#', '#.#.#', '#.#.#', '#..##', '#...#', '#...#'],
 'Z': ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
 "'": ['#', '#', '.', '.', '.', '.', '.'],
 'S': ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
 ' ': ['..', '..', '..', '..', '..', '..', '..'],
}
PAW = ['.#.#.', '#.#.#', '.....', '.###.', '#####', '.###.']


def logo():
  """The marquee: DORA & ENZO'S over a big amber ARCADE, with a paw print either side, inked and shadowed."""
  w, h = 112, 34
  c = Canvas(w=w, h=h)
  # Small line, cream with a coral shadow line.
  text = "DORA & ENZO'S"
  tw = sum(len(SMALL[ch][0]) + 1 for ch in text) - 1
  x = (w - tw) // 2
  for ch in text:
    g = SMALL[ch]
    for j, row in enumerate(g):
      for i, v in enumerate(row):
        if v == '#':
          c.px(x + i, 2 + j, (255, 240, 222, 255) if j < 5 else (246, 192, 170, 255))
    x += len(g[0]) + 1
  # ARCADE at double pixels, with a 1-pixel vertical gradient and an inner highlight.
  grad = [(255, 244, 178), (255, 236, 150), (255, 226, 120), (252, 210, 96), (250, 196, 80), (248, 184, 70),
   (246, 170, 62), (242, 156, 54), (236, 140, 48), (230, 126, 44), (222, 112, 40), (212, 98, 36)]
  word = 'ARCADE'
  ww = len(word) * 16 - 2
  x0, y0 = (w - ww) // 2, 12
  for k, ch in enumerate(word):
    for j, row in enumerate(BIG[ch]):
      for i, v in enumerate(row):
        if v == '#':
          for dy in (0, 1):
            for dx in (0, 1):
              y = y0 + j * 2 + dy
              t = (y - y0) * (len(grad) - 1) // 17
              c.px(x0 + k * 16 + i * 2 + dx, y, grad[t] + (255,))
  # Paws either side of ARCADE.
  for px0 in (x0 - 10, x0 + ww + 4):
    c.rows(px0, y0 + 6, PAW, {'#': (250, 196, 80, 255)})
  c.outline()
  # A second, plum outline outside the ink, then a drop shadow, like a lit sign's backing board.
  solid = c.a[:, :, 3] > 0
  pad = np.pad(solid, 1)
  ring = (pad[:-2, 1:-1] | pad[2:, 1:-1] | pad[1:-1, :-2] | pad[1:-1, 2:]) & ~solid
  c.a[ring] = (92, 40, 70, 255)
  shadow = np.zeros_like(c.a)
  solid = c.a[:, :, 3] > 0
  shadow[2:, 1:][solid[:-2, :-1]] = (20, 10, 24, 200)
  out = shadow.copy()
  out[solid] = c.a[solid]
  img = Image.fromarray(out, 'RGBA')
  return img.crop(img.getbbox())


GENRE_ART = {
 'all': (['.PPPPPPPPPP.', 'PPkPPPPPPrPP', 'PkkkPPPPyPrP', 'PPkPPPPPPyPP', 'PPPPPPPPPPPP', 'PPPP....PPPP', '.PP......PP.'],
  {'P': (176, 150, 214, 255), 'k': (60, 44, 80, 255), 'r': (236, 92, 84, 255), 'y': (250, 206, 74, 255)}),
 'action': None, 'puzzle': None, 'roguelite': None, 'strategy': None, 'sports': None, 'adventure': None,
 'cozy': None, 'arcade': None, 'search': None,
}


def genre_icon(key):
  c = Canvas(w=16, h=16)
  if key == 'all':
    art, pal = GENRE_ART['all']
    c.rows(2, 5, art, pal)
  elif key == 'action':  # crossed swords
    for (ax, ay), (bx, by) in (((2, 1), (11, 10)), ((13, 1), (4, 10))):
      c.line(ax, ay, bx, by, 'steel')
      c.line(ax + (1 if ax < bx else -1), ay, bx, by - 1, 'steel2')
    for x0 in (1, 10):
      c.rect(x0, 10, x0 + 4, 10, 'gold')
    c.rect(2, 11, 3, 13, 'brown'); c.rect(12, 11, 13, 13, 'brown')
    c.px(2, 14, 'gold'); c.px(13, 14, 'gold')
  elif key == 'puzzle':  # a jigsaw piece
    c.rect(2, 5, 11, 14, (122, 200, 110, 255))
    c.disc(6.5, 3.5, 2, (122, 200, 110, 255))
    c.disc(12.5, 9.5, 2, (122, 200, 110, 255))
    c.rect(3, 6, 4, 7, (176, 236, 150, 255))
    c.rect(3, 13, 11, 14, (80, 156, 84, 255))
  elif key == 'roguelite':  # a die
    c.rect(2, 3, 13, 14, (250, 244, 232, 255))
    c.rect(2, 12, 13, 14, (214, 200, 196, 255)); c.rect(12, 3, 13, 14, (214, 200, 196, 255))
    for x, y in ((4, 5), (7, 8), (10, 11), (10, 5), (4, 11)):
      c.rect(x, y, x + 1, y + 1, (200, 56, 70, 255))
  elif key == 'strategy':  # a tower with a flag
    c.rect(4, 6, 11, 14, (168, 160, 176, 255))
    for x in (4, 7, 10):
      c.rect(x, 4, x + 1, 5, (168, 160, 176, 255))
    c.rect(10, 7, 11, 14, (128, 120, 140, 255))
    c.rect(7, 11, 8, 14, (80, 52, 46, 255))
    c.rect(7, 0, 7, 3, (104, 62, 38, 255)); c.rect(8, 0, 10, 1, (236, 92, 84, 255))
  elif key == 'sports':  # a trophy
    gold, gold2, hi = (250, 206, 74, 255), (214, 146, 40, 255), (255, 244, 178, 255)
    c.rect(4, 2, 11, 6, gold); c.rect(5, 7, 10, 7, gold); c.rect(6, 8, 9, 8, gold)
    c.rect(10, 2, 11, 6, gold2); c.rect(5, 2, 5, 5, hi)
    c.px(2, 3, gold); c.px(2, 4, gold); c.px(3, 5, gold); c.px(13, 3, gold2); c.px(13, 4, gold2); c.px(12, 5, gold2)
    c.rect(7, 9, 8, 10, gold2)
    c.rect(5, 11, 10, 13, (150, 92, 52, 255)); c.rect(6, 12, 9, 12, gold)
  elif key == 'adventure':  # a map with a dotted path to an X
    c.rect(2, 3, 13, 13, (234, 206, 150, 255))
    c.rect(2, 3, 2, 13, (200, 164, 110, 255)); c.rect(13, 3, 13, 13, (200, 164, 110, 255))
    for x, y in ((4, 11), (5, 10), (7, 10), (8, 8), (8, 6)):
      c.px(x, y, (150, 92, 52, 255))
    c.px(10, 5, (220, 60, 60, 255)); c.px(12, 5, (220, 60, 60, 255)); c.px(11, 6, (220, 60, 60, 255))
    c.px(10, 7, (220, 60, 60, 255)); c.px(12, 7, (220, 60, 60, 255))
  elif key == 'cozy':  # a warm mug with steam
    c.rect(3, 7, 10, 14, (230, 120, 96, 255))
    c.rect(3, 13, 10, 14, (186, 84, 72, 255))
    c.rect(11, 9, 12, 12, (230, 120, 96, 255)); c.px(11, 10, (0, 0, 0, 0)); c.px(11, 11, (0, 0, 0, 0))
    c.rect(6, 9, 7, 10, (255, 214, 200, 255))
    for x, y in ((5, 4), (6, 3), (5, 2), (8, 5), (9, 4), (8, 3)):
      c.px(x, y, (230, 224, 240, 255))
  elif key == 'arcade':  # a joystick
    c.rect(2, 11, 13, 14, (96, 74, 120, 255)); c.rect(2, 14, 13, 14, (66, 48, 86, 255))
    c.rect(7, 6, 8, 10, (190, 186, 196, 255))
    c.disc(7.5, 4, 2.6, (236, 84, 84, 255)); c.px(6, 3, (255, 190, 180, 255))
    c.rect(11, 12, 12, 12, (250, 206, 74, 255))
  elif key == 'search':  # a magnifying glass
    c.disc(6, 6, 4.2, (150, 206, 236, 255))
    c.px(4, 4, 'white'); c.px(5, 4, 'white'); c.px(4, 5, 'white')
    c.line(9, 9, 13, 13, (150, 92, 52, 255)); c.line(10, 9, 14, 13, (150, 92, 52, 255))
  c.outline()
  return c.image()


def cabinet():
  """A small arcade cabinet for games without their own icon yet. The marquee strip and the screen are left
  transparent: the menu shows the game's colour through the marquee and its emoji on the screen."""
  c = Canvas()
  body, body2, side = (110, 72, 128, 255), (82, 50, 100, 255), (148, 104, 164, 255)
  c.rect(17, 6, 46, 60, body)
  c.rect(17, 6, 19, 60, side); c.rect(44, 6, 46, 60, body2)
  c.rect(15, 58, 48, 61, body2)
  c.clear(20, 8, 43, 13)  # marquee window
  c.rect(20, 15, 43, 16, body2)
  c.clear(22, 18, 41, 36)  # screen window
  c.rect(20, 38, 43, 39, body2)
  c.rect(18, 40, 45, 46, (64, 40, 78, 255))  # control panel
  c.rect(18, 40, 45, 40, side)
  c.rect(23, 42, 24, 43, (190, 186, 196, 255)); c.disc(23.5, 41, 1.4, (236, 84, 84, 255))
  c.rect(34, 43, 35, 44, (250, 206, 74, 255)); c.rect(38, 43, 39, 44, (96, 200, 236, 255))
  c.rect(26, 50, 37, 54, body2); c.rect(30, 51, 33, 53, (250, 206, 74, 255))  # coin door
  c.outline()
  # Ink frames inside the two windows.
  for x0, y0, x1, y1 in ((20, 8, 43, 13), (22, 18, 41, 36)):
    for x in range(x0, x1 + 1):
      c.px(x, y0, OUTLINE); c.px(x, y1, OUTLINE)
    for y in range(y0, y1 + 1):
      c.px(x0, y, OUTLINE); c.px(x1, y, OUTLINE)
  return c.image()


def plant():
  c = Canvas(w=32, h=40)
  leaf, leaf2, leaf3 = (122, 186, 84, 255), (72, 132, 64, 255), (164, 214, 120, 255)
  for (x, y, rx, ry) in ((9, 14, 5, 3), (22, 12, 6, 3), (15, 7, 4, 6), (7, 22, 5, 3), (25, 21, 5, 3), (16, 18, 6, 5)):
    c.disc(x, y, rx, leaf2, ry=ry)
    c.disc(x - 1, y - 1, rx - 1.5, leaf, ry=max(ry - 1.2, 1))
  for x, y in ((14, 5), (21, 11), (8, 13), (16, 16)):
    c.px(x, y, leaf3)
  c.rect(8, 27, 23, 38, (204, 110, 74, 255))
  c.rect(6, 25, 25, 28, (224, 134, 92, 255))
  c.rect(20, 29, 23, 38, (166, 82, 58, 255))
  c.outline()
  return c.image()


def menu_art():
  out = ROOT / 'public/arcade'
  logo().save(out / 'logo.png', optimize=True)
  (out / 'genres').mkdir(exist_ok=True)
  for key in GENRE_ART:
    genre_icon(key).save(out / 'genres' / f'{key}.png', optimize=True)
  cabinet().save(out / 'cabinet.png', optimize=True)
  plant().save(out / 'plant.png', optimize=True)
  print('wrote the logo, genre icons, cabinet and plant')


def build():
  OUT.mkdir(parents=True, exist_ok=True)
  icons = {}
  for i, slug in enumerate(SLUGS):
    if slug in HIGH_RES_SINGLES:
      continue
    img = cut(i)
    img.save(OUT / f'{slug}.png', optimize=True)
    icons[slug] = img
  cells = {}
  for name, slugs in [*SHEETS.items(), *CAST_SHEETS.items()]:
    cells |= cut_sheet(name, slugs)
  cells |= {slug: cut_single(name) for slug, name in SINGLES.items()}
  for slug, cell in cells.items():
    if slug in LEFT_OUT:
      (OUT / f'{slug}.png').unlink(missing_ok=True)
      continue
    img = cell
    img.save(OUT / f'{slug}.png', optimize=True)
    icons[slug] = img
  for slug, name in HIGH_RES_SINGLES.items():
    img = Image.open(ROOT / 'art/arcade-icons' / name).convert('RGBA')
    img = img.resize((ICON_SIZE, ICON_SIZE), Image.Resampling.LANCZOS)
    img.save(OUT / f'{slug}.png', optimize=True)
    icons[slug] = img
  print(f'wrote {len(icons)} icons to {OUT.relative_to(ROOT)}')
  return icons


def preview(icons, only=None):
  names = only or list(icons)
  z = 8 if only else 4
  cols = 4
  rows = (len(names) + cols - 1) // cols
  sheet = Image.new('RGBA', (cols * (N * z + 16) + 16, rows * (N * z + 16) + 16), (42, 30, 52, 255))
  for k, n in enumerate(names):
    big = icons[n].resize((N * z, N * z), Image.Resampling.LANCZOS)
    x, y = 16 + (k % cols) * (N * z + 16), 16 + (k // cols) * (N * z + 16)
    sheet.alpha_composite(big, (x, y))
  dest = ROOT / '.checks' / ('arcade-icons-zoom.png' if only else 'arcade-icons.png')
  dest.parent.mkdir(exist_ok=True)
  sheet.save(dest)
  print('preview', dest.relative_to(ROOT))


if __name__ == '__main__':
  icons = build()
  mascots()
  menu_art()
  if '--preview' in sys.argv:
    preview(icons)
  if '--zoom' in sys.argv:
    preview(icons, sys.argv[sys.argv.index('--zoom') + 1].split(','))
