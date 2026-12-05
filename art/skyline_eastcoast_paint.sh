#!/bin/zsh
# Skyline Guardians, chapters round (packet A-eastcoast): paints East Coast Park's tiles with Codex (built-in image
# generation), one job per picture, all in parallel: first the day tiles, then each tile's night pair, painted from its own
# day tile so the windows, planks and containers line up.
#   zsh art/skyline_eastcoast_paint.sh <src> [name ...]
# <src> is a folder outside the repo; the PNGs land there as <name>.png and night-<name>.png (log-<name>.txt beside each).
# A name that already has its PNG is skipped, so rerunning only fills the gaps; delete a PNG to have it painted again.
# The day tiles take the districts round's facades as the style reference (ref-hdb, ref-glass-a), like
# art/skyline_sentosa_paint.sh. Then: python3 art/skyline_eastcoast_tex.py <src> turns them into webp, and
# blender -b -P art/blender/skyline_eastcoast.py builds public/art/skyline/eastcoast.glb.
#
# The tiles (docs/skyline-chapters.md, "Tiles"): hdb-slab, casuarina, ship-hull, containers and jetty-deck.
D=${1:?src folder}; shift; R=${0:A:h:h}/public/art/skyline; mkdir -p $D; cd $D
for f in hdb glass-a; do [[ -f ref-$f.png ]] || python3 -c "from PIL import Image; Image.open('$R/$f.webp').convert('RGB').save('ref-$f.png')"; done
STYLE="Style: painted storybook 3D-animation look like the attached reference textures, bright tropical daylight, rich clean colour, soft brushwork."
NOTEXT="No text, no letters, no numbers, no logos, no signs with writing, no watermark."
TILE="Image: SQUARE 1024x1024. A seamless tileable texture (the left edge continues into the right edge and the top into the bottom), flat front-on, evenly lit, no perspective, filling the whole canvas edge to edge:"
typeset -A P
P[hdb-slab]="$TILE the long side of a 1970s Marine Parade HDB slab block in Singapore: exactly four storeys of the long common corridor in this tile, each storey a cream-white corridor parapet wall with a soft sea-green stripe along its top, above it a row of flat doors and louvred windows in pale green and cream set back in the shade of the corridor, a few potted plants and bamboo laundry poles with bright clothes, slim cream columns every few metres. $STYLE $NOTEXT"
P[casuarina]="Image: SQUARE 1024x1024. A seamless tileable texture (edges wrap), flat front-on, evenly lit, filling the whole canvas edge to edge with no gaps and no background showing: the dense drooping foliage of the casuarina trees along East Coast Park in Singapore, masses of fine wispy grey-green and olive-green needle-like twigs hanging down in soft feathery curtains, small brown cones here and there, light sage tips catching the sun, deeper green shade between the tufts. $STYLE $NOTEXT"
P[ship-hull]="$TILE the steel side of a big container ship's hull at anchor in the Singapore Strait, seen square-on: the upper two thirds painted deep navy blue with faint horizontal weld seams and a few streaks of rust, a thin white line, then the bottom third below the waterline in dark brick-red antifouling paint; a couple of small round mooring holes near the top edge, no markings. $STYLE $NOTEXT"
P[containers]="$TILE a wall of stacked shipping containers seen side-on as on a container ship's deck: exactly four rows of containers in this tile, each container's long corrugated side with its fine vertical ridges, in a cheerful mix of colours (brick red, ocean blue, sea green, orange, mustard yellow, grey and white), the containers' dark corner posts and the thin gaps between them lining up in a regular grid, soft sunlight from above. $STYLE $NOTEXT"
P[jetty-deck]="Image: SQUARE 1024x1024. A seamless tileable top-down texture (edges wrap), evenly lit: the walking deck of Bedok Jetty in Singapore, a long concrete pier: wide pale grey-beige precast concrete slabs laid across the width with dark expansion joints between them, light sea-salt weathering, a few small fishing-line scuffs and drying patches, a faint darker stripe along each edge. No people, no objects, no railings. $STYLE $NOTEXT"
NIGHT="Paint the attached tile (the reference) again: exactly the same surface with the same layout, the same number of storeys, windows, panels and containers in the same places, so the new tile lines up with the old one, but at night in Singapore"
P[night-hdb-slab]="Image: SQUARE 1024x1024. $NIGHT: the parapets and walls in deep blue night shade, each corridor lit by warm white fluorescent tube lights along its ceiling so the corridors glow, and the flats' windows behind lit irregularly, about half glowing warm yellow and soft amber, a few cool white TV-blue, the rest dark. No sky, no moon, no people. The same soft painted cartoon style. A flat, straight-on, seamless tileable texture filling the whole canvas edge to edge, no perspective. $NOTEXT"
P[night-casuarina]="Image: SQUARE 1024x1024. Paint the attached foliage tile (the reference) again, exactly the same tufts and twigs in the same places, but at night under the moon: deep blue-green and teal shade, the wispy tips picking up a soft silvery moonlight, nothing glowing. No sky, no light sources. The same soft painted cartoon style. A flat, seamless tileable texture filling the whole canvas edge to edge. $NOTEXT"
P[night-ship-hull]="Image: SQUARE 1024x1024. $NIGHT: the navy hull a deep midnight blue and the red below the waterline a dark wine red, the white line faint, and a short row of small round portholes glowing warm yellow along the top edge, nothing else lit. No sky, no moon. The same soft painted cartoon style. A flat, straight-on, seamless tileable texture filling the whole canvas edge to edge, no perspective. $NOTEXT"
P[night-containers]="Image: SQUARE 1024x1024. $NIGHT: the containers' colours darkened to deep night shades of the same hues, and the ship's deck floodlights throwing pools of warm orange-white light on the tops of some of the rows so those patches glow, the gaps between containers deep shadow. No sky, no moon. The same soft painted cartoon style. A flat, straight-on, seamless tileable texture filling the whole canvas edge to edge, no perspective. $NOTEXT"
P[night-jetty-deck]="Image: SQUARE 1024x1024. Paint the attached deck tile (the reference) again, exactly the same slabs and joints in the same places, but at night: cool blue-grey concrete in soft moonlight, gentle shade in the joints, nothing glowing. No objects, no light sources. The same soft painted cartoon style. A flat, top-down, seamless tileable texture filling the whole canvas edge to edge. $NOTEXT"
DAY=(hdb-slab casuarina ship-hull containers jetty-deck)
GO=($@); (( $#GO )) || GO=($DAY ${DAY/#/night-})
run() {  # one Codex job: <id> <ref ...>
  local id=$1; shift; local refs=(); for r in $@; do refs+=(-i $D/$r.png); done
  [[ -f $D/$id.png ]] && { echo "$id exists"; return; }
  for try in 1 2; do
    [[ -f $D/$id.png ]] && break
    print -r -- "Generate ONE image with your built-in image generation tool, then copy it unmodified to $id.png in this folder. Do not draw it with code, do not edit it afterwards, write no other files and touch no git repository. ${P[$id]}" | codex exec --skip-git-repo-check -s workspace-write -C $D $refs -o $D/last-$id.txt - > $D/log-$id.txt 2>&1
  done
  echo "$id $([[ -f $D/$id.png ]] && echo ok || echo MISSING)"
}
for id in $GO; do [[ $id != night-* ]] && run $id ref-hdb ref-glass-a & done; wait
for id in $GO; do [[ $id == night-* && -f $D/${id#night-}.png ]] && run $id ${id#night-} & done; wait
for id in $GO; do echo "$id $(ls -la $D/$id.png 2>&1 | awk '{print $5}')"; done
