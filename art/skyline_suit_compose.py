# Skyline Guardians, suit upgrades: lays the renders from art/blender/skyline_suit_sheets.py out as contact sheets.
#   python3 art/skyline_suit_compose.py <renders> <sheets>
# <who>-tiers-chase.png: every configuration from the game's chase camera at true size (the judging sheet), with a 2x
# nearest-neighbour row under it; <who>-tiers-close.png and <who>-tiers-front.png: the same from close behind and the
# front three-quarter; <who>-clips.png: the full suit in each clip, three frames, close and front.
import os, sys, glob
from PIL import Image, ImageDraw
src, out = sys.argv[1], sys.argv[2]; os.makedirs(out, exist_ok=True)
CONF = ['base', 'thrusters-1', 'thrusters-2', 'thrusters-3', 'armour-1', 'armour-2', 'cells-1', 'cells-2', 'shield', 'tractor', 'pods', 'dash', 'full']
def label(im, t):
    d = ImageDraw.Draw(im); d.rectangle((0, 0, 8 + 7 * len(t), 16), fill=(0, 0, 0)); d.text((4, 2), t, fill=(255, 255, 255)); return im
for who in ('dora', 'enzo'):
    for v in ('chase', 'close', 'front'):
        ims = [(c, os.path.join(src, f'{who}-{c}-{v}.png')) for c in CONF + (['full-fly'] if v == 'chase' else [])]; ims = [(c, Image.open(p).convert('RGB')) for c, p in ims if os.path.exists(p)]
        if not ims: continue
        w, h = ims[0][1].size; cols = 7
        if v == 'chase':
            sheet = Image.new('RGB', (max(w * len(ims), w * 2 * cols), h + h * 2 * 2), (30, 30, 30))
            for k, (c, im) in enumerate(ims): sheet.paste(label(im.copy(), c), (k * w, 0))
            for k, (c, im) in enumerate(ims): sheet.paste(label(im.resize((w * 2, h * 2), Image.NEAREST), c), ((k % cols) * w * 2, h + (k // cols) * h * 2))
        else:
            sheet = Image.new('RGB', (w * cols, h * -(-len(ims) // cols)), (30, 30, 30))
            for k, (c, im) in enumerate(ims): sheet.paste(label(im, c), ((k % cols) * w, (k // cols) * h))
        sheet.save(os.path.join(out, f'{who}-tiers-{v}.png')); print(who, v, sheet.size)
    clips = sorted(glob.glob(os.path.join(src, f'{who}-clip-*-close.png')))
    if clips:
        names = []; [names.append(p.split('-clip-')[1].rsplit('-', 2)[0]) for p in clips if p.split('-clip-')[1].rsplit('-', 2)[0] not in names]
        w, h = Image.open(clips[0]).size; sheet = Image.new('RGB', (w * 9, h * len(names)), (30, 30, 30))
        for r, n in enumerate(names):
            for k in range(3):
                for j, v in enumerate(('close', 'front', 'side')):
                    p = os.path.join(src, f'{who}-clip-{n}-{k}-{v}.png')
                    if os.path.exists(p): sheet.paste(label(Image.open(p).convert('RGB'), f'{n} {k} {v}'), ((k * 3 + j) * w, r * h))
        sheet.save(os.path.join(out, f'{who}-clips.png')); print(who, 'clips', sheet.size)
# paint jobs (skyline_suit_sheets.py --paint): both heroes, full suit, close and front, one column per job
JOBS = ['stock', 'chilli', 'peranakan', 'safari']
rows = [(who, v) for who in ('dora', 'enzo') for v in ('close', 'front') if os.path.exists(os.path.join(src, f'{who}-paint-stock-{v}.png'))]
if rows:
    w, h = Image.open(os.path.join(src, f'{rows[0][0]}-paint-stock-{rows[0][1]}.png')).size; sheet = Image.new('RGB', (w * 4, h * len(rows)), (30, 30, 30))
    for r, (who, v) in enumerate(rows):
        for k, j in enumerate(JOBS): sheet.paste(label(Image.open(os.path.join(src, f'{who}-paint-{j}-{v}.png')).convert('RGB'), f'{who} {j}'), (k * w, r * h))
    sheet.save(os.path.join(out, 'paint-jobs.png')); print('paint', sheet.size)
