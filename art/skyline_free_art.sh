#!/bin/zsh
# Skyline Guardians, Free Flight: paints the new sprite sheets with Codex, on flat green so art/skyline_tex.py can key them out.
#   zsh art/skyline_free_art.sh <src> [sheet]
# The style references are built here from public/art/skyline/ when missing: ref-strip.png (the worker, drone and satay
# sprites side by side on green) and start.png (the start card). Each sheet is a 2x2 or 3x2 grid of square cells;
# art/skyline_free_tex.py cuts them apart and keys the green out.
D=${1:?src folder}; R=${0:A:h:h}/public/art/skyline; mkdir -p $D; cd $D
[[ -f start.png ]] || python3 -c "from PIL import Image; Image.open('$R/start.webp').convert('RGB').save('start.png')"
[[ -f ref-strip.png ]] || python3 -c "
from PIL import Image
ims = [Image.open('$R/' + n).convert('RGBA') for n in ('worker-fall.webp', 'hud-drone.webp', 'satay.webp')]
ims = [i.resize((int(i.width * 384 / i.height), 384)) for i in ims]
out = Image.new('RGBA', (sum(i.width for i in ims) + 64 * (len(ims) + 1), 512), (0, 255, 0, 255)); x = 64
for i in ims: out.alpha_composite(i, (x, 64)); x += i.width + 64
out.convert('RGB').save('ref-strip.png')"
STYLE="Match the attached Skyline Guardians art exactly: soft painted 3D cartoon style, warm Singapore daylight, chunky readable shapes, gentle rim light, same rendering as the otter construction worker and the yellow drone in ref-strip.png. Every cell holds one centred subject filling about 80% of the cell, no cropping, on a perfectly flat pure green #00FF00 background with no grid lines, no cast shadows on the background, no text, no green anywhere on the subjects and no green light on them."
typeset -A P
P[cat]="Image: a SQUARE 1024x1024 sheet of exactly 2 columns by 2 rows of equal square cells. The same small ginger-and-white Singapore community cat (tipped left ear, white socks, big amber eyes) in all four cells. Cell 1 (top left): clinging to a thick metal branch with all four paws, body hanging down, ears flat, scared wide eyes, holding still. Cell 2 (top right): the same cat on the same branch struggling, back legs kicking in the air, mouth open in a loud meow, tail bristled. Cell 3 (bottom left): the cat being carried, curled snugly as if held in arms, calm half-closed eyes, paws tucked, no arms or person shown. Cell 4 (bottom right): the cat sitting safe and happy on the ground, tail curled round its feet, purring smile."
P[kite]="Image: a SQUARE 1024x1024 sheet of exactly 2 columns by 2 rows of equal square cells. Cell 1 (top left): a child's diamond kite painted like a red-and-white Singapore flag kite with a crescent and five stars motif simplified to a crescent and stars, its tail of red and white bows and its string tangled in a loop, tilted left as if snagged and flapping. Cell 2 (top right): the very same kite snagged and tilted the other way, its tail streaming right, flapping. Cell 3 (bottom left): the same kite folded half shut and held upright as if carried, tail and string bundled neatly, no hands shown. Cell 4 (bottom right): a small cardboard delivery parcel with yellow and black hazard-stripe tape and a little handle, for a runaway delivery drone to carry."
P[tourist]="Image: a SQUARE 1024x1024 sheet of exactly 2 columns by 2 rows of equal square cells. The same young smooth-coated otter tourist in all four cells: a bright floral Hawaiian-style shirt, a sun hat, a small camera on a strap. Cell 1 (top left): falling through the air, arms and legs flailing, mouth open in a yelp, hat flying off. Cell 2 (top right): still falling, a different flail, spinning the other way, camera swinging. Cell 3 (bottom left): held safe as if carried in someone's arms, curled up, relieved grin, eyes shut, hugging the camera, no arms or person shown. Cell 4 (bottom right): standing on its feet waving thank-you with both arms, big happy smile."
P[icons]="Image: a WIDE 1536x1024 sheet of exactly 3 columns by 2 rows of equal square cells, bold HUD icons. Cell 1: a fat shiny gold star with a soft glow. Cell 2: a gold coin-like token with a tiny Merlion statue embossed on it, seen slightly from the side, shiny. Cell 3: a round gold stopwatch with a teal face. Cell 4: a rooftop helipad seen at an angle, teal disc with a white paw print, a small orange flag on a pole at its edge. Cell 5: a small open teal logbook with a gold star bookmark ribbon. Cell 6: a gold hoop ring with a big red exclamation mark inside it, like a pop-up alert marker."
GO=(${=${2:-cat kite tourist icons}})
for id in $GO; do
  [[ -f $D/$id.png ]] && { echo "$id exists"; continue; }
  print -r -- "Generate ONE image with your built-in image generation tool, then copy it unmodified to $id.png in this folder. Do not draw it with code, do not edit it afterwards, write no other files and touch no git repository. ${P[$id]} $STYLE" | codex exec --skip-git-repo-check -s workspace-write -C $D -i $D/ref-strip.png -i $D/start.png -o $D/last-$id.txt - > $D/log-$id.txt 2>&1 &
done
wait
for id in $GO; do echo "$id $(ls -la $D/$id.png 2>&1 | awk '{print $5}')"; done
