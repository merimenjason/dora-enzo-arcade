#!/bin/zsh
# Skyline Guardians, suit upgrades: paints the suit-part textures, the power effects, the Workshop backdrop and the upgrade
# icons with Codex (built-in image generation), one job per picture, all in parallel.
#   zsh art/skyline_suit_paint.sh <src> [name ...]
# <src> is a folder outside the repo. The style references are made there from public/art/skyline/ when missing:
# ref-panels.png (panel, panel-dora, panel-enzo, drone-shell), ref-kit.png (the fan, the energy cell, the star and the
# drone on green) and ref-fx.png (the thrust, blast and beam sprites on black), plus start.png (the start card).
# Then: python3 art/skyline_suit_tex.py <src> turns the paintings into webp under public/art/skyline/suit/.
D=${1:?src folder}; shift; R=${0:A:h:h}/public/art/skyline; mkdir -p $D; cd $D
[[ -f start.png ]] || python3 -c "from PIL import Image; Image.open('$R/start.webp').convert('RGB').save('start.png')"
[[ -f ref-panels.png ]] || python3 -c "
from PIL import Image
o = Image.new('RGB', (2048, 512))
for k, n in enumerate(('panel', 'panel-dora', 'panel-enzo', 'drone-shell')): o.paste(Image.open('$R/' + n + '.webp').convert('RGB').resize((512, 512)), (k * 512, 0))
o.save('ref-panels.png')"
[[ -f ref-kit.png ]] || python3 -c "
from PIL import Image
o = Image.new('RGBA', (2048, 512), (0, 255, 0, 255))
for k, n in enumerate(('fan', 'hud-cell', 'hud-star', 'hud-drone')):
    i = Image.open('$R/' + n + '.webp').convert('RGBA'); i.thumbnail((448, 448)); o.alpha_composite(i, (k * 512 + (512 - i.width) // 2, (512 - i.height) // 2))
o.convert('RGB').save('ref-kit.png')"
[[ -f ref-fx.png ]] || python3 -c "
from PIL import Image
o = Image.new('RGBA', (1536, 512), (0, 0, 0, 255))
for k, n in enumerate(('fx-thrust', 'fx-blast', 'fx-beam')):
    i = Image.open('$R/' + n + '.webp').convert('RGBA'); i.thumbnail((480, 480)); o.alpha_composite(i, (k * 512 + (512 - i.width) // 2, (512 - i.height) // 2))
o.convert('RGB').save('ref-fx.png')"
TILE="Match the attached Skyline Guardians textures exactly (ref-panels.png): the same soft painted cartoon rendering, chunky hand-made look, hawker-centre teal #1fa89a and warm white enamel, slightly scuffed paint, round silver bolt heads. A flat, straight-on texture filling the whole canvas edge to edge, evenly lit, no perspective, no shadows falling across it, no text, no letters, no logos."
FX="Match the attached glowing effect sprites exactly (ref-fx.png): soft painted cartoon glow, bright white-hot core fading to colour, wispy painted edges. On a perfectly flat pure black #000000 background: everything that is not the effect must be pure black. No text, no objects, no characters."
KIT="Match the attached Skyline Guardians art exactly (ref-kit.png, start.png): soft painted 3D cartoon style, chunky readable shapes, warm daylight, gentle rim light, hawker-teal and white enamel with round silver bolts, home-made from real everyday kit. On a perfectly flat pure green #00FF00 background with no cast shadows, no grid lines, no text, and no green anywhere on the subjects."
typeset -A P
P[suit-panel]="Image: SQUARE 1024x1024, a seamless tileable texture. Bolted armour plating for a home-made hover-suit: a grid of rectangular panels of different sizes, about half hawker-teal and half warm white enamel in a loose checker, separated by thin white seams, a round silver bolt at every panel corner, a few small vent slots and a couple of riveted repair patches. $TILE"
P[suit-metal]="Image: SQUARE 1024x1024, a seamless tileable texture. Worn brushed steel for brackets, nozzles and fittings: soft blue-grey metal with fine horizontal brushing, rows of round rivets along two bands, small scuffs and a few flecks of hawker-teal paint, a strip of yellow-and-black hazard tape across the lower quarter. $TILE"
P[suit-pot]="Image: WIDE 1536x1024, a texture that tiles left to right. The side wall of a classic 1980s Singapore electric rice cooker, unrolled flat: glossy cream-white enamel, a wide band of red and pink peony flowers with dark red leaves across the middle, a polished chrome rim along the top edge and a thinner chrome rim along the bottom edge, a small round orange indicator light on the left. $TILE"
P[suit-dish]="Image: SQUARE 1024x1024. A round folding umbrella canopy seen straight on from the front, filling the canvas as a full circle touching all four edges: eight wedge-shaped fabric panels alternating hawker-teal and warm white, thin silver steel ribs along every seam, a chrome hub cap with a bolt in the centre, small silver tips at the rim. The four corners outside the circle are plain dark grey. $TILE"
P[suit-cell]="Image: WIDE 1536x1024, a texture that tiles left to right. The paper wrap of a big chunky home-made battery cell, unrolled flat: warm white with a broad hawker-teal band, a big bright yellow lightning bolt, a plus sign and a minus sign, a row of four small glowing cyan level bars, and a silver metal band with ridges along the top and the bottom edges. $TILE"
P[suit-fin]="Image: SQUARE 1024x1024, a seamless tileable texture. The skin of a home-made aerofoil fin cut from an old aluminium signboard and repainted: warm white enamel with two bold diagonal hawker-teal racing stripes, a row of small rivets along the top and the bottom edges, light scratches, a little patch of yellow-and-black hazard tape. $TILE"
P[fx-shield]="Image: SQUARE 1024x1024. A protective energy bubble seen front on, a perfect circle filling about 92% of the canvas: a bright glowing cyan-white rim, the inside nearly clear (very faint), faint glowing lines like the ribs and panels of an umbrella canopy spreading from the centre, a soft highlight crescent at the top left, a few sparkles on the rim. $FX"
P[fx-tractor]="Image: WIDE 1536x512, a texture that tiles left to right. A horizontal tractor beam running the full width: a soft glowing column of pale cyan and lilac light, brightest along its centre line, with evenly spaced glowing rings around it like ripples and small sparkles drifting along it. $FX"
P[fx-rocket]="Image: WIDE 1536x512. A mini-rocket's exhaust trail running horizontally: at the right end a small hot white-yellow flame core, turning orange, then a long trail of puffy round cartoon smoke balls in warm white and pale grey that thin out and fade towards the left end. $FX"
P[fx-dash]="Image: WIDE 1536x512. A sonic dash streak running horizontally: a long tapered streak of white and pale cyan speed lines, widest and brightest at the right end where a curved glowing shock cone sits, thinning to nothing at the left end, with a few small streaks above and below. $FX"
P[fx-burner]="Image: SQUARE 1024x1024. An afterburner ring seen end on: a glowing circular ring of hot light, white-hot on its inner edge, orange then magenta-pink on its outer edge, filling about 80% of the canvas, with a soft heat shimmer haze inside and around it. $FX"
P[rocket]="Image: SQUARE 1024x1024. One small home-made mini-rocket, side view pointing right, filling about 80% of the canvas: the body is a stainless steel thermos flask, a red plastic cap as the nose cone, four little hawker-teal fins cut from an old tin, white hand-painted stripes, a short flame at the tail. $KIT"
P[workshop]="Image: WIDE 1536x1024. The Toa Payoh HDB void deck workshop where Dora and Enzo build their home-made hover-suits, seen from inside, mid afternoon: square concrete pillars with the cream and terracotta paint of a 1970s HDB block, a stone chess table, a row of letterboxes, pegboard walls of tools, a workbench with a soldering iron, a rice cooker, an old standing fan and an open toolbox, spare suit parts on hooks (fins, jet nozzles, an umbrella frame, battery cells), a kopi cup in a plastic bag, hawker-teal paint tins, sunlight and the void deck's open edge with trees outside on the left and right. Keep the centre of the picture an open, uncluttered floor space with a round teal mat (where a hero will stand) and no characters anywhere. Match the attached Skyline Guardians start card exactly (start.png): soft painted 3D cartoon style, warm Singapore light. No text, no signs with letters."
P[icons]="Image: SQUARE 1536x1536 sheet of exactly 3 columns by 3 rows of equal square cells, bold HUD upgrade icons, each one object centred filling about 80% of its cell. Cell 1: two chunky hover-suit jet nozzles side by side blasting blue-white flames. Cell 2: a bolted teal-and-white chest armour plate. Cell 3: three chunky glowing battery cells strapped together, teal and white with yellow lightning bolts. Cell 4: a glowing cyan bubble shield in front of a chunky wrist gauntlet with a round lens. Cell 5: a satellite dish made from a teal-and-white umbrella with a winch, shooting a pale lilac beam. Cell 6: a cream rice-cooker pot with a red flower band turned into a rocket pod, three little rocket noses peeking out. Cell 7: a curved white aerofoil fin with teal stripes and a white sonic speed streak. Cell 8: a spray-paint can with orange, red and pink swatches. Cell 9: a big spanner crossed over a small teal rooftop fan. $KIT"
GO=(${@:-${(k)P}})
for id in $GO; do
  [[ -f $D/$id.png ]] && { echo "$id exists"; continue; }
  refs=(-i $D/ref-panels.png); [[ $id == fx-* ]] && refs=(-i $D/ref-fx.png); [[ $id == rocket || $id == icons ]] && refs=(-i $D/ref-kit.png -i $D/start.png); [[ $id == workshop ]] && refs=(-i $D/start.png -i $D/ref-panels.png)
  print -r -- "Generate ONE image with your built-in image generation tool, then copy it unmodified to $id.png in this folder. Do not draw it with code, do not edit it afterwards, write no other files and touch no git repository. ${P[$id]}" | codex exec --skip-git-repo-check -s workspace-write -C $D $refs -o $D/last-$id.txt - > $D/log-$id.txt 2>&1 &
done
wait
for id in $GO; do echo "$id $(ls -la $D/$id.png 2>&1 | awk '{print $5}')"; done
