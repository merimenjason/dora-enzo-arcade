#!/bin/zsh
# Skyline Guardians, chapters round (packet A-changi): paints Jewel Changi's tiles with Codex (built-in image generation),
# one job per picture, all in parallel: first the day paintings, then each one's night pair, painted from its own day
# painting so the panels, windows and markings line up.
#   zsh art/skyline_changi_paint.sh <src> [name ...]
# <src> is a folder outside the repo; the PNGs land there as <name>.png and night-<name>.png (log-<name>.txt beside each).
# A name that already has its PNG is skipped, so rerunning only fills the gaps; delete a PNG to have it painted again.
# The day paintings take the districts round's facades as the style reference (ref-glass-a, ref-esplanade), like
# art/skyline_sentosa_paint.sh. Then: python3 art/skyline_changi_tex.py <src> turns them into webp, and
# blender -b -P art/blender/skyline_changi.py builds public/art/skyline/changi.glb.
#
# The tiles (docs/skyline-chapters.md, "Tiles"): jewel-glass (1024), vortex-water, terminal, tower, jet-sia and runway.
# jet-sia is an atlas the tex script puts together from two paintings: jet-body (the fuselage's side, its top half) and
# jet-tail (the tail fin on a green screen, its bottom half).
D=${1:?src folder}; shift; R=${0:A:h:h}/public/art/skyline; mkdir -p $D; cd $D
for f in glass-a esplanade; do [[ -f ref-$f.png ]] || python3 -c "from PIL import Image; Image.open('$R/$f.webp').convert('RGB').save('ref-$f.png')"; done
STYLE="Style: painted storybook 3D-animation look like the attached reference textures, bright tropical daylight, rich clean colour, soft brushwork."
NOTEXT="No text, no letters, no numbers, no logos, no signs with writing, no watermark."
TILE="Image: SQUARE 1024x1024. A seamless tileable texture (the left edge continues into the right edge and the top into the bottom), flat front-on, evenly lit, no perspective, filling the whole canvas edge to edge:"
typeset -A P
P[jewel-glass]="$TILE a close-up of the glass roof of Jewel Changi Airport, Singapore: a fine diamond lattice of slim pale silver-white steel members crossing diagonally (about four diamonds across the canvas), each diamond a pane of very pale clear aqua-blue glass with a soft bright sky reflection and a gentle gradient, the steel nodes where the members cross shown as small round silver bosses. Light, airy and mostly pale, the glass much lighter than the steel. $STYLE $NOTEXT"
P[vortex-water]="Image: SQUARE 1024x1024. A seamless tileable texture (edges wrap left-right and top-bottom), flat front-on, evenly lit: a sheet of falling water seen straight on, as in the Rain Vortex indoor waterfall at Jewel Changi: many long vertical streaks and ribbons of white foam and clear aqua-turquoise water running from the top edge to the bottom edge, soft bright highlights, misty white spray between the ribbons, cool and fresh, no background showing through. Only vertical motion, no horizon, no rocks, no pool. $STYLE $NOTEXT"
P[terminal]="$TILE the landside facade of Changi Airport Terminal 1, Singapore: two storeys of tall floor-to-ceiling pale blue-green tinted glass curtain wall in a regular grid, slim vertical white aluminium fins every panel, a deep white canopy band along the top with a soft shadow under it, a few faint travellers' shapes and warm lights behind the glass on the lower floor. $STYLE $NOTEXT"
P[tower]="$TILE the round concrete shaft of the Changi Airport control tower, Singapore, unrolled flat: smooth off-white and pale warm grey precast concrete panels in neat horizontal courses with fine joint lines, a column of narrow vertical slot windows of dark blue glass running up the middle, a few soft weather streaks, sunlit. $STYLE $NOTEXT"
P[jet-body]="Image: WIDE 1536x1024. A seamless tileable texture that wraps left to right (the left edge continues into the right edge), flat side-on, evenly lit: the side of a Singapore Airlines airliner's fuselage, filling the whole canvas: glossy clean white paint over the upper two-thirds, one long straight row of small rounded passenger windows (dark blue-grey glass with a thin silver surround) running horizontally across the canvas a little above the middle, faint panel lines and rivet rows, and the lower third a soft pale silver-grey belly with a slim dark navy-blue pinstripe separating it from the white. No doors, no wings, no engines. $STYLE $NOTEXT"
P[jet-tail]="Image: SQUARE 1024x1024. On a perfectly flat pure green #00FF00 background: the tail fin of a Singapore Airlines airliner seen straight from the side, flat, no perspective, filling most of the canvas: a tall swept-back fin, its leading edge sloping up to the right, painted deep glossy navy blue, with a large stylised golden-yellow bird in flight across the middle of the fin (the airline's simple bird emblem, wings swept up, a single bold gold shape), a thin gold line along the fin's base. Nothing else: no fuselage, no rudder lines, no words. No green anywhere on the fin. $STYLE"
P[runway]="$TILE seen straight from above, a stretch of airport runway and apron at Changi Airport: smooth dark charcoal-grey asphalt with fine aggregate speckle and faint tyre marks, one broad crisp white dashed centre line running straight up the middle of the canvas from the top edge to the bottom edge (dashes about a fifth of the canvas long), and a thin solid yellow taxi line running parallel near the left edge. Only these markings, no numbers, no arrows. $STYLE $NOTEXT"
NIGHT="Paint the attached tile (the reference) again: exactly the same surface with the same layout, the same panels, windows and lines in the same places, so the new tile lines up with the old one, but at night in Singapore"
P[night-jewel-glass]="Image: SQUARE 1024x1024. $NIGHT: the glass panes deep blue night shade, faintly showing the warm light of the garden inside, and the steel lattice lit by a soft cool white glow, the round nodes catching small bright highlights. No sky, no moon. The same soft painted cartoon style. A flat, straight-on, seamless tileable texture filling the whole canvas edge to edge, no perspective. $NOTEXT"
P[night-vortex-water]="Image: SQUARE 1024x1024. $NIGHT, during the Rain Vortex's evening light show: the same vertical streaks and ribbons of falling water now lit from within in glowing violet, magenta and electric blue, the foam bright white-pink, the gaps between the ribbons deep blue. Only vertical motion. The same soft painted cartoon style. A flat, straight-on, seamless tileable texture filling the whole canvas edge to edge, no perspective. $NOTEXT"
P[night-terminal]="Image: SQUARE 1024x1024. $NIGHT: the white fins and canopy band in deep blue night shade, and the glass glowing from inside, most panels warm yellow-white and soft amber with the departure hall lit up, a few cool white. No sky reflections, no moon, no people. The same soft painted cartoon style. A flat, straight-on, seamless tileable texture filling the whole canvas edge to edge, no perspective. $NOTEXT"
P[night-tower]="Image: SQUARE 1024x1024. $NIGHT: the concrete panels deep blue-grey in night shade, softly washed by cool white uplight, and the column of slot windows glowing warm yellow-white from the stair lights inside. No sky, no moon. The same soft painted cartoon style. A flat, straight-on, seamless tileable texture filling the whole canvas edge to edge, no perspective. $NOTEXT"
P[night-jet-body]="Image: WIDE 1536x1024. $NIGHT: the white paint in cool blue night shade lit softly by apron floodlights, the belly darker, and the row of windows glowing warm yellow-white from the cabin lights inside. The same soft painted cartoon style. A flat, side-on texture filling the whole canvas edge to edge, wrapping left to right, no perspective. $NOTEXT"
P[night-jet-tail]="Image: SQUARE 1024x1024. Paint the attached image (the reference) again with exactly the same fin and bird in the same place and size, and the same pure green #00FF00 background, but at night: the fin a deep midnight navy, and the gold bird lit by the tail's logo floodlights so it glows bright warm gold. Nothing else changes. No green on the fin. The same soft painted cartoon style."
P[night-runway]="Image: SQUARE 1024x1024. $NIGHT: the asphalt deep blue-black, the white centre dashes and yellow taxi line faintly lit, and a row of small bright white runway centreline lights glowing along the centre line, one between each pair of dashes, plus a few soft green taxiway lights along the yellow line. No sky. The same soft painted cartoon style. A flat, top-down, seamless tileable texture filling the whole canvas edge to edge. $NOTEXT"
DAY=(jewel-glass vortex-water terminal tower jet-body jet-tail runway)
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
for id in $GO; do [[ $id != night-* ]] && { [[ $id == jet-tail ]] && run $id ref-esplanade || run $id ref-glass-a ref-esplanade; } & done; wait
for id in $GO; do [[ $id == night-* && -f $D/${id#night-}.png ]] && run $id ${id#night-} & done; wait
for id in $GO; do echo "$id $(ls -la $D/$id.png 2>&1 | awk '{print $5}')"; done
