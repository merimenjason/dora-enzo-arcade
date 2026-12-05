#!/bin/zsh
# Skyline Guardians, chapters round (packet A-rochor): paints Little India and Kampong Glam's tiles with Codex (built-in
# image generation), one job per picture, all in parallel: first the day pictures, then each tile's night pair, painted
# from its own day tile so the windows and shutters line up.
#   zsh art/skyline_rochor_paint.sh <src> [name ...]
# <src> is a folder outside the repo; the PNGs land there as <name>.png and night-<name>.png (log-<name>.txt beside each).
# A name that already has its PNG is skipped, so rerunning only fills the gaps; delete a PNG to have it painted again.
# The day tiles take the districts round's facades as the style reference (ref-shophouse-a, ref-glass-a, ref-esplanade),
# like art/skyline_districts_paint.py. Then: python3 art/skyline_rochor_tex.py <src> turns them into webp, and
# blender -b -P art/blender/skyline_rochor.py builds public/art/skyline/rochor.glb.
#
# The tiles (docs/skyline-chapters.md, "Tiles"): mural-a .. mural-f (six Haji Lane mural frontages, each a whole shophouse
# front like shophouse-a), tekka, ihc-lattice, tan-teng-niah (the rainbow villa's front), raffles and heritage. Also
# painted-sultan-mosque, the picture the Hunyuan3D-2.1 Space turns into the mosque's mesh (art/skyline_rochor_tex.py --mosque),
# with the design's brief and the landmarks round's fixed suffix; it has no night pair.
D=${1:?src folder}; shift; R=${0:A:h:h}/public/art/skyline; mkdir -p $D; cd $D
for f in glass-a esplanade shophouse-a; do [[ -f ref-$f.png ]] || python3 -c "from PIL import Image; Image.open('$R/$f.webp').convert('RGB').save('ref-$f.png')"; done
STYLE="Style: painted storybook 3D-animation look like the attached reference textures, bright tropical daylight, rich clean colour, soft brushwork."
NOTEXT="No text, no letters, no numbers, no logos, no signs with writing, no watermark."
TILE="Image: SQUARE 1024x1024. A seamless tileable texture (the left edge continues into the right edge and the top into the bottom), flat front-on, evenly lit, no perspective, filling the whole canvas edge to edge:"
FRONT="Image: SQUARE 1024x1024. Flat front-on elevation, orthographic, no perspective, filling the whole canvas edge to edge with no sky and no neighbours, so units can be placed side by side in a row:"
SHOP="the front of ONE two-storey shophouse on Haji Lane in Kampong Glam, Singapore, the upper floor with three tall timber-shuttered French windows and a moulded cornice along the top, the ground floor a shaded five-foot-way with a rounded arch and an open shop door, the whole frontage (walls, pilasters and shutters alike) covered edge to edge by one bold hand-painted street-art mural:"
typeset -A P
P[mural-a]="$FRONT $SHOP a tropical jungle of giant teal and emerald monstera leaves with a big orange-beaked hornbill and two little sunbirds, on a sunny turquoise ground. $STYLE $NOTEXT"
P[mural-b]="$FRONT $SHOP huge hot-pink and coral hibiscus and frangipani flowers with swirling lime-green vines, on a deep magenta ground. $STYLE $NOTEXT"
P[mural-c]="$FRONT $SHOP a proud blue-and-green peacock with its tail fanned out across both floors, strings of white jasmine and marigold garlands, on a saffron-yellow ground. $STYLE $NOTEXT"
P[mural-d]="$FRONT $SHOP a giant kolam rangoli: concentric rings of lotus petals and dots in white, crimson, gold and violet, on a deep royal-purple ground. $STYLE $NOTEXT"
P[mural-e]="$FRONT $SHOP a playful sea of rolling cobalt and sky-blue waves with orange koi fish, a little wooden sampan and a smiling sun, on a cream ground. $STYLE $NOTEXT"
P[mural-f]="$FRONT $SHOP bright geometric Malay songket patterns: zig-zag diamonds and stripes of tangerine, lime, scarlet and gold, with two cheeky cartoon cats lounging on the window ledges. $STYLE $NOTEXT"
P[tekka]="$TILE the facade of Tekka Centre, the hawker centre and market in Little India, Singapore: walls of warm terracotta-red brick tiles, wide bands of open windows with mint-green metal railings and grilles, white concrete floor ledges, a few hanging shop banners in plain colours with no writing. $STYLE $NOTEXT"
P[ihc-lattice]="$TILE the glass facade of the Indian Heritage Centre in Singapore: clear and blue-tinted glass held in a bold stepwell lattice of interlocking golden-bronze stepped diamonds and zig-zags, with faint colourful mural shapes glowing behind the glass. $STYLE $NOTEXT"
P[tan-teng-niah]="$FRONT the front of the House of Tan Teng Niah in Little India, Singapore, a two-storey Chinese villa: every part painted a different bright rainbow colour, its walls in lilac, lemon and sky blue, rows of tall timber windows and doors in red, orange, green, blue and purple, ornate painted pillars, a covered balcony along the upper floor with a little railing, a grey-green tiled eave along the top. $STYLE $NOTEXT"
P[raffles]="$TILE the facade of the Raffles Hotel in Singapore: brilliant white colonial walls, two storeys of deep shaded verandas with white arches and slim white columns, dark green timber louvred shutters and doors behind, white balustrades along the upper veranda, cream moulded cornices. $STYLE $NOTEXT"
P[heritage]="$TILE the facade of the Malay Heritage Centre (Istana Kampong Gelam) in Singapore: a two-storey palace wall in warm golden yellow with crisp white trims and cornices, tall green timber louvred windows with white frames, a white stair balustrade along the bottom. $STYLE $NOTEXT"
P[painted-sultan-mosque]="Subject: the Sultan Mosque (Masjid Sultan) in Kampong Glam, Singapore, the whole building as a museum miniature. A large golden onion dome on a tall many-sided drum with a black band of glass-bottle decoration at the dome's base, smaller golden domes on the corner minarets, a cream and sand-yellow prayer hall with tall arched windows, a crenellated parapet and small pointed finials, and the stepped entrance facing the viewer's left. Smooth painted finish, warm cream walls, bright gold domes. Image: SQUARE 1024x1024. A single detailed collectible scale model of the subject, whole and centred, filling about 75% of the frame with clear empty margin on every side, nothing cut off. Three-quarter view from slightly above (about 25 degrees), so the front, one side and the top all show. Plain flat pure white seamless studio background, no floor texture, no ground plane, no water, no people, no trees, no railings, no text, no watermark, no props. Soft even overcast studio lighting from all sides with only a faint soft contact shadow directly under the base, no strong cast shadows, no specular glare, no rim glow. Accurate real-world proportions and silhouette, crisp readable forms, gently stylised painted look in soft warm colours like a high-quality 3D-printed and hand-painted museum miniature."
NIGHT="Paint the attached picture (the reference) again: exactly the same surface with the same layout, the same windows, shutters, arches and panels in the same places, so the new one lines up with the old one, but at night in Singapore:"
SHOPN="the mural's colours deepened into night shade but still readable, and the shophouse lit up from inside: about half the upper windows' shutters open and glowing warm yellow-white and soft amber, the five-foot-way under the arch glowing warm orange from the shop's lamps, the rest of the frontage in deep blue night shade. No sky, no moon, no people. The same soft painted cartoon style, flat front-on, filling the whole canvas edge to edge, no perspective. $NOTEXT"
for m in a b c d e f; do P[night-mural-$m]="Image: SQUARE 1024x1024. $NIGHT $SHOPN"; done
LITN="lit from inside: roughly half the windows glowing warm yellow-white and soft amber, the rest dark blue, scattered irregularly so it looks lived in, the walls and frames in deep blue night shade. No sky, no moon, no people. The same soft painted cartoon style. A flat, straight-on, seamless tileable texture filling the whole canvas edge to edge, no perspective. $NOTEXT"
P[night-tekka]="Image: SQUARE 1024x1024. $NIGHT the brick walls in deep night shade, and the market $LITN"
P[night-ihc-lattice]="Image: SQUARE 1024x1024. $NIGHT the golden lattice glowing softly as if uplit, and the glass behind it glowing in warm and jewel colours (gold, magenta, teal) from the galleries inside, the frames in deep blue night shade. No sky, no moon, no people. The same soft painted cartoon style. A flat, straight-on, seamless tileable texture filling the whole canvas edge to edge, no perspective. $NOTEXT"
P[night-tan-teng-niah]="Image: SQUARE 1024x1024. $NIGHT the rainbow colours deepened into night shade but still readable, warm lantern light glowing in about half the windows and doors and along the balcony, the rest in deep blue shade. No sky, no moon, no people. The same soft painted cartoon style, flat front-on, filling the whole canvas edge to edge, no perspective. $NOTEXT"
P[night-raffles]="Image: SQUARE 1024x1024. $NIGHT the white walls a soft floodlit blue-white, and the verandas $LITN"
P[night-heritage]="Image: SQUARE 1024x1024. $NIGHT the yellow walls in warm night shade, and the palace $LITN"
DAY=(mural-a mural-b mural-c mural-d mural-e mural-f tekka ihc-lattice tan-teng-niah raffles heritage painted-sultan-mosque)
NIGHTS=(${DAY:#painted-sultan-mosque})
GO=($@); (( $#GO )) || GO=($DAY ${NIGHTS/#/night-})
run() {  # one Codex job: <id> <ref ...>
  local id=$1; shift; local refs=(); for r in $@; do refs+=(-i $D/$r.png); done
  [[ -f $D/$id.png ]] && { echo "$id exists"; return; }
  for try in 1 2; do
    [[ -f $D/$id.png ]] && break
    print -r -- "Generate ONE image with your built-in image generation tool, then copy it unmodified to $id.png in this folder. Do not draw it with code, do not edit it afterwards, write no other files and touch no git repository. ${P[$id]}" | codex exec --skip-git-repo-check -s workspace-write -C $D $refs -o $D/last-$id.txt - > $D/log-$id.txt 2>&1
  done
  echo "$id $([[ -f $D/$id.png ]] && echo ok || echo MISSING)"
}
for id in $GO; do [[ $id != night-* ]] && {
  case $id in
    painted-sultan-mosque) run $id ;;
    mural-*|tan-teng-niah) run $id ref-shophouse-a ref-esplanade ;;
    *) run $id ref-glass-a ref-esplanade ;;
  esac } & done; wait
for id in $GO; do [[ $id == night-* && -f $D/${id#night-}.png ]] && run $id ${id#night-} & done; wait
for id in $GO; do echo "$id $(ls -la $D/$id.png 2>&1 | awk '{print $5}')"; done
