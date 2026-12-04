#!/bin/zsh
# Skyline Guardians, Marina Bay Lights (the night sky in Free Flight): paints the night art with Codex (built-in image
# generation), one job per picture, all in parallel: the night sky, a night version of each facade tile (the same tile,
# lit windows), the MBS glass at night, the fireworks sprite atlas, the launch barge's deck tile, the "Marina lights"
# paint job's pattern and its Workshop icon.
#   zsh art/skyline_night_paint.sh <src> [name ...]
# <src> is a folder outside the repo. Each facade job gets its own day tile as the reference (ref-<name>.png), so the
# night tile keeps the same layout; the effects get ref-fx.png (the thrust, blast and beam sprites on black), the icon
# ref-kit.png and the sky the dusk sky. Then: python3 art/skyline_night_tex.py <src> turns the paintings into webp.
D=${1:?src folder}; shift; R=${0:A:h:h}/public/art/skyline; mkdir -p $D; cd $D
FACADES=(glass-a glass-b glass-c glass-d hdb shophouse-a shophouse-b shophouse-c shophouse-d mbs-facade colonial pinnacle peoples-park warehouse)
for f in $FACADES; do [[ -f ref-$f.png ]] || python3 -c "from PIL import Image; Image.open('$R/$f.webp').convert('RGB').save('ref-$f.png')"; done
[[ -f ref-mbs-glass.png ]] || python3 -c "from PIL import Image; Image.open('$R/hd/mbs-glass.webp').convert('RGB').save('ref-mbs-glass.png')"
[[ -f ref-sky.png ]] || python3 -c "from PIL import Image; Image.open('$R/sky-dusk.webp').convert('RGB').save('ref-sky.png')"
[[ -f ref-fx.png ]] || python3 -c "
from PIL import Image
o = Image.new('RGBA', (1536, 512), (0, 0, 0, 255))
for k, n in enumerate(('fx-thrust', 'fx-blast', 'fx-beam')):
    i = Image.open('$R/' + n + '.webp').convert('RGBA'); i.thumbnail((480, 480)); o.alpha_composite(i, (k * 512 + (512 - i.width) // 2, (512 - i.height) // 2))
o.convert('RGB').save('ref-fx.png')"
[[ -f ref-kit.png ]] || python3 -c "
from PIL import Image
o = Image.new('RGBA', (1536, 512), (0, 255, 0, 255))
for k, n in enumerate(('suit/icon-paint', 'suit/icon-shield', 'hud-star')):
    i = Image.open('$R/' + n + '.webp').convert('RGBA'); i.thumbnail((448, 448)); o.alpha_composite(i, (k * 512 + (512 - i.width) // 2, (512 - i.height) // 2))
o.convert('RGB').save('ref-kit.png')"
[[ -f ref-panel.png ]] || python3 -c "from PIL import Image; Image.open('$R/suit/suit-panel.webp').convert('RGB').save('ref-panel.png')"
NIGHT="Paint the attached facade tile (the reference) again, exactly the same building face with the same layout, the same number of floors and windows in the same places, the same frames, ledges, shutters and details, so the new tile lines up with the old one, but at night in Singapore: the walls and frames in deep blue night shade, and the windows lit from inside: roughly half of them glowing warm yellow-white and soft amber (a few in cool office white), the rest dark blue glass, scattered irregularly so it looks lived in, not a pattern. No sky reflections, no moon, no stars, no people. The same soft painted cartoon style. A flat, straight-on, seamless tileable texture filling the whole canvas edge to edge, no perspective, no text, no letters, no logos."
FX="Match the attached glowing effect sprites exactly (ref-fx.png): soft painted cartoon glow, bright white-hot cores fading to colour, wispy painted edges. On a perfectly flat pure black #000000 background: everything that is not the effect must be pure black. No text, no objects, no characters, no buildings, no sky."
typeset -A P
P[sky-night]="Image: WIDE 1536x1024. A night sky over Singapore's Marina Bay, painted to match the attached dusk sky exactly (ref-sky.png): the same soft painted cartoon style and the same layout, a wide panorama with a thin far skyline along a low horizon band about two thirds of the way down. Now it is a clear warm tropical night: deep midnight blue at the top fading to a soft violet-indigo glow over the horizon from the city lights, a scattering of small stars, a bright full moon high on the left with a soft halo, a few thin wispy clouds lit faintly from below. The far skyline along the horizon is a dark silhouette dotted with tiny warm window lights, the Marina Bay Sands towers and SkyPark outlined in light, a lit ferris wheel ring and glowing Supertrees, and calm dark water below the horizon with faint light reflections. No text."
for f in $FACADES; do P[night-$f]="Image: SQUARE 1024x1024. $NIGHT"; done
P[night-mbs-glass]="Image: SQUARE 1024x1024. Paint the attached glass curtain-wall tile of the Marina Bay Sands hotel towers (the reference) again with exactly the same layout of panels and floor lines, but at night: dark blue-black glass and steel, and rows of hotel room windows lit warm amber and soft white, roughly half lit in an irregular lived-in way, with a thin cool white line of light along every fourth floor edge. The same soft painted cartoon style. A flat, straight-on, seamless tileable texture filling the whole canvas edge to edge, no perspective, no sky reflections, no text."
P[fireworks]="Image: SQUARE 1536x1536 sprite sheet of exactly 4 columns by 4 rows of equal square cells, each holding ONE glowing firework or light effect centred in its cell, filling about 85% of the cell, never touching the cell edges, with pure black between them. Row 1: a round gold peony burst (hundreds of glowing gold star trails radiating evenly from the centre, drooping slightly at the tips); a round magenta-pink chrysanthemum burst with long glittering trails; a round cyan-teal peony burst; a gold willow burst whose long trails droop down like a weeping willow. Row 2: a crisp ring burst (a perfect circle of bright white and violet stars with an empty middle); a lime-green crossette burst (stars that split into little crosses); a white glitter strobe cloud (many tiny twinkling white sparks); a red and gold palm burst (a few thick comet arms curving out and down). Row 3: a rising firework shell, a thin bright vertical streak of sparks with a white-hot head at the top and a fading gold tail at the bottom; a big soft round white-gold flash (the bright core of a burst); a soft round warm street-lamp glow (amber, fading smoothly to black); a long vertical shimmering reflection of light on water (a wavy column of broken gold and white ripples, brighter at the top). Row 4: a single bright white-gold spark with a tiny star glint; a soft glowing ring of light, white with a pink and cyan edge (a light-trail hoop seen front on); a soft puff of drifting smoke lit pink and violet from inside; a cluster of three small bright magenta and gold stars. $FX"
P[barge]="Image: SQUARE 1024x1024, a seamless tileable texture. The steel deck and side of a fireworks launch barge on Marina Bay: dark navy-grey painted steel plates with rows of round rivets, yellow-and-black hazard stripes along one edge, scuffed paint, a few painted white deck markings (circles, not letters). Match the attached Skyline Guardians panel texture exactly (ref-panel.png): the same soft painted cartoon rendering. A flat, straight-on texture filling the whole canvas edge to edge, evenly lit, no perspective, no shadows falling across it, no text, no letters, no logos."
P[lights-pattern]="Image: SQUARE 1024x1024, a seamless tileable texture. A custom 'Marina lights' paint job on a hover-suit panel: glossy deep midnight-blue enamel with long sweeping light-trail streaks painted across it in glowing gold, magenta-pink and cyan, like long-exposure photos of fireworks and the Helix Bridge lights at night, little starbursts where trails cross, a soft sparkle in the clear coat. Match the attached Skyline Guardians suit panel texture's painted cartoon rendering (ref-panel.png). Flat, straight-on, evenly lit, filling the whole canvas edge to edge, no perspective, no text, no letters, no logos."
P[icon-lights]="Image: SQUARE 1024x1024. One bold HUD upgrade icon, centred, filling about 80% of the canvas: a chunky spray-paint can in glossy midnight blue with gold, pink and cyan light-trail swirls on it, spraying a little cloud that bursts into a small gold and pink firework above it. Match the attached Skyline Guardians icons exactly (ref-kit.png): soft painted 3D cartoon style, chunky readable shape, gentle rim light. On a perfectly flat pure green #00FF00 background with no cast shadows, no grid lines, no text, and no green anywhere on the subject."
GO=(${@:-${(k)P}})
for id in $GO; do
  [[ -f $D/$id.png ]] && { echo "$id exists"; continue; }
  refs=(-i $D/ref-fx.png)
  [[ $id == night-* ]] && refs=(-i $D/ref-${id#night-}.png); [[ $id == sky-night ]] && refs=(-i $D/ref-sky.png)
  [[ $id == icon-lights ]] && refs=(-i $D/ref-kit.png); [[ $id == barge || $id == lights-pattern ]] && refs=(-i $D/ref-panel.png)
  print -r -- "Generate ONE image with your built-in image generation tool, then copy it unmodified to $id.png in this folder. Do not draw it with code, do not edit it afterwards, write no other files and touch no git repository. ${P[$id]}" | codex exec --skip-git-repo-check -s workspace-write -C $D $refs -o $D/last-$id.txt - > $D/log-$id.txt 2>&1 &
done
wait
for id in $GO; do echo "$id $(ls -la $D/$id.png 2>&1 | awk '{print $5}')"; done
