#!/bin/zsh
# Skyline Guardians, the polish round: paints the new effect sprites with Codex (built-in image generation), one job per
# picture, all in parallel: the landing dust puff, the landing target ring, the dash's speed lines and its shock ring.
#   zsh art/skyline_polish_paint.sh <src> [name ...]
# <src> is a folder outside the repo; the style reference ref-fx.png (the thrust, blast and beam sprites on black) is made
# there from public/art/skyline/ when missing. Then: python3 art/skyline_polish_tex.py <src> turns the paintings into webp.
D=${1:?src folder}; shift; R=${0:A:h:h}/public/art/skyline; mkdir -p $D; cd $D
[[ -f ref-fx.png ]] || python3 -c "
from PIL import Image
o = Image.new('RGBA', (1536, 512), (0, 0, 0, 255))
for k, n in enumerate(('fx-thrust', 'fx-blast', 'fx-beam')):
    i = Image.open('$R/' + n + '.webp').convert('RGBA'); i.thumbnail((480, 480)); o.alpha_composite(i, (k * 512 + (512 - i.width) // 2, (512 - i.height) // 2))
o.convert('RGB').save('ref-fx.png')"
FX="Match the attached glowing effect sprites exactly (ref-fx.png): soft painted cartoon style, wispy painted edges. On a perfectly flat pure black #000000 background: everything that is not the effect must be pure black. No text, no objects, no characters."
typeset -A P
P[fx-dust]="Image: SQUARE 1024x1024. One soft puffy cartoon dust cloud, the kind kicked up when a hero lands on a stone rooftop: a round cluster of five or six overlapping billowy puffs, warm sandy white and pale beige with soft cream highlights on top and slightly darker beige undersides, filling about 80% of the canvas, its edges soft and wispy. $FX"
P[fx-landring]="Image: SQUARE 1024x1024. A glowing landing target seen straight down from above, centred and filling about 90% of the canvas: a bright thick ring of white-hot light fading to hawker-teal #1fa89a at its edges, with four bold glowing chevron arrows just inside the ring pointing in to the centre (top, bottom, left, right), and a soft faint glow filling the middle. $FX"
P[fx-speedlines]="Image: WIDE 1536x1024. Anime speed lines for a burst of speed, seen as a full-screen overlay: many thin sharp white and pale cyan streaks radiating outwards from the centre towards every edge, long and bright at the edges of the canvas, tapering to nothing well before the centre, so the middle half of the canvas is empty pure black. $FX"
P[fx-shock]="Image: SQUARE 1024x1024. A sonic boom shock ring seen front on: a thin crisp ring of bright white and pale cyan light filling about 85% of the canvas, with a fainter second ring just inside it, a soft heat-haze shimmer between them, and short bright streaks flicking outwards from the ring. $FX"
GO=(${@:-${(k)P}})
for id in $GO; do
  [[ -f $D/$id.png ]] && { echo "$id exists"; continue; }
  print -r -- "Generate ONE image with your built-in image generation tool, then copy it unmodified to $id.png in this folder. Do not draw it with code, do not edit it afterwards, write no other files and touch no git repository. ${P[$id]}" | codex exec --skip-git-repo-check -s workspace-write -C $D -i $D/ref-fx.png -o $D/last-$id.txt - > $D/log-$id.txt 2>&1 &
done
wait
for id in $GO; do echo "$id $(ls -la $D/$id.png 2>&1 | awk '{print $5}')"; done
