# Blender models

Scripts that build 3D models in Blender, headless, and export them as `.glb` for the three.js games.

## `chinchilla.py`

Builds a chibi Dora (cream-white fur) or Enzo (grey fur) in a game's outfit, rigged and with one animation clip per action.

```sh
blender -b -P art/blender/chinchilla.py -- --who dora --outfit squall --out public/art/squall/dora.glb --preview /tmp/dora.png
```

- Each body part is a smooth mesh weighted fully to one bone, so the figure moves like a jointed toy and needs no weight painting. All parts are joined into one skinned mesh.
- Bones: `root`, `body`, `head`, `ear.L/R`, `arm.L/R`, `leg.L/R`, `tail`. Character faces -Y in Blender (+Z in three.js after the Y-up export), about 1 unit tall.
- Clips: `idle`, `run`, `jump`, `land`. A game adds its own clips (one per action, never a reused pose) with `clip()`.
- Outfits are named per game in the `--outfit` branch at the end of the build section. Dora has nothing on her head unless the game names her headwear.
- Materials carry base colours only; the game shades them (toon ramp, outlines). Leave whiskers out of any outline pass.
- Keep every exported `.glb` well under Cloudflare's 25 MiB per-file limit; a figure is about 3.5 MB at the current subdivision.

## Jong (`/jong`)

```sh
blender -b -P art/blender/jong-build.py -- dora enzo lion set
```

`jong-build.py` runs the scripts below (and `chinchilla.py --outfit jong --fluff` for Dora and Enzo) with meshopt compression on, writing to `public/art/jong/`. Each figure comes out at about 1.85 MB and the set at about 0.36 MB; three.js loads them with `MeshoptDecoder`.

- `chinchilla.py --outfit jong --fluff`: red silk tunics with long sleeves (so raised paws reach the lion head), gold sash and cuffs, black trousers. The `jong-*` clips are one per action (ready, hop, leap, land, stumble, balance, bow, pluck, celebrate, blink, jaw and shake for Dora; ready, hop, lift, leap, land, stumble, balance, bow and celebrate for Enzo). Dora's arms stay raised in all of them. `--fluff` adds bigger glossy eyes with two highlights, puffier cheeks and a fuller tail; it is off by default so the other games keep their look.
- `jong-lion.py`: the lion, a big round head held above Dora. A forehead mirror, a horn, eyelids (`lid.L/R`), a jaw (`jaw`, with the `beard` under it), a fur crest (`crest`) and ears (`ear.L/R`) on bones, and a long scaled body cloth skinned to a chain of bones (`cloth.0` to `cloth.5`, then `tail` with its tuft) that the game bends from the head over Enzo's back every frame. Each cloth bone has hem bones (`hem.L.N`, `hem.R.N`) under the fringe, which the game swings on springs with the crest, beard and ears. Clips: `idle`, `blink`, `jaw`, `shake`, `roar`.
- `jong-set.py`: one `set.glb` of named pieces the game places itself: the slim pole shaft, cap and foot, a `brace` bar (no longer placed: the game dropped the braces), the `stage` platform with its pleated skirt, a shophouse `pillar`, a `lantern-string` of three lanterns, the mat, the shophouse facade, lanterns, the drum and cymbal, firecrackers, the lettuce gantry and the lettuce, and rope posts.
- three.js drops the dots from glTF names, so `arm.L` is `armL` in the game.

### Painted Dora, Enzo and lion face

The shipped `dora.glb`, `enzo.glb` and `lion.glb` are now made from Codex paintings, not from the scripts above (running `jong-build.py -- dora enzo lion` puts the ball-built ones back; build them first, since the painted ones take their bones and clips from them).

- Dora and Enzo: four paintings each in the Jong outfit, made into one mesh with Hunyuan3D-2mv and rigged onto the ball-built model's bones and `jong-*` clips with `painted_rig.py` (prep each painting with `painted_prep.py`; the steps and `views.json` are written up in the Squall branch's README, `_fur.rgb` is `[0.93, 0.86, 0.76]` for Dora and `[0.72, 0.73, 0.78]` for Enzo; run `painted_cleanback.py views.json` first so the back painting's own tail is taken out, from a Codex repaint `notail-<back>.png` when there is one (prompt in the Squall README), since `painted_rig.py` swaps the flat image-to-3D tail for a plump, smooth one, and cleans the pale rim off the ears and crown). The material is `painted`, and the scene keeps its texture.
- The lion: `painted_lion.py` takes a single front-on painting of the head, turned into a relief by Hunyuan3D, and sets it on the ball-built lion as the face (material `painted`, mapped flat from the painting). It folds the old front flat into a red silk wall just behind the relief and inside its outline (so no gap shows round the face from the side), drops the old ears, keeps the back of the head, cloth, tail and every clip, cuts the face open along the painted mouth so the jaw opens a gap onto a dark red `mouth`, and moves the eyes and lid bones out onto the painting's eye domes. It prints `EYE_X`, which must match `EYE_X` in `lib/jong-scene.ts` (the lash line on the lids).

```sh
blender -b -P art/blender/painted_rig.py -- dora-mv.glb old-dora.glb views-dora.json public/art/jong/dora.glb
blender -b -P art/blender/painted_lion.py -- old-lion.glb lion-shape.glb lion-front-prepped.png public/art/jong/lion.glb
```

## `chinchilla_look.py`

Finer detail for the figures, in stand-alone functions run in `chinchilla.py`'s namespace after the parts are made and before they are joined (Squall calls them from `squall_clips.py`): `look_eyes()` (bigger eyes with a pupil and two highlights), `look_limbs()` (arms that stand clear of the body, so a reach or a pull reads), `look_fluff()` (cheek tufts, a chin ruff, crown tufts and a fuller tail), `look_raincoat()` (hood folds, collar, toggles, pockets), `look_singlet()` (straps and neckline) and `look_towel()` (striped ends hanging down the chest). A figure with all of them is about 4.5 to 4.9 MB.

## `squall_block.py`

Builds Squall's HDB block kit (`public/art/squall/block.glb`): one facade module per kind of bay for the flats side and for the corridor side (`corr-window`, `corr-planter`, `corr-meter`, `corr-pipe`: the evening block's open corridors, washing on poles out over the railing), the corridor, void deck, roof, end walls, water tanks, bamboo poles, pegs, the grounds and the basket, and the estate below: rain trees and angsanas (trunks, plus canopies of painted leaf cards that the game sways in gusts), lamp posts, the void deck's running drain, puddles, a covered linkway, two cars, a bicycle and an 80s dragon playground in mosaic tiles. The louvre windows, vent blocks, bamboo and grounds are painted textures mapped onto their own UVs; the block pieces carry ambient occlusion baked in Cycles into a vertex colour attribute (`AO_SAMPLES`, default 96).

```sh
blender -b -P art/blender/squall_block.py -- --out public/art/squall/block.glb
```

## `squall_clips.py`

Squall's own clips for Dora and Enzo, run by `chinchilla.py` when it builds the `squall` outfit, one clip per state in `lib/squall-clips.ts`. Dora's hang, grab, catch and caught each have their own silhouette at gameplay size (arms straight up with the legs dangling; one arm reaching out with the cloth; a hug to the chest with a hop; a startled flail with the raincoat flaring), and Enzo has his own shove, haul, hand-in and cheer. Arms raised past the big head are stretched along the bone so they still read.

## `squall_crow.py`

Squall's house crow: a glossy black body with a grey hood and a heavy beak, rigged like the chinchillas (one skinned mesh), with fly, hop, peck, carry-peg (a peg held in the beak), flap-off and idle clips.

```sh
blender -b -P art/blender/squall_crow.py -- --out public/art/squall/crow.glb --preview /tmp/crow.png
```

## `painted_rig.py` and `painted_prep.py`: heroes made from paintings

Squall's Dora and Enzo are no longer built from spheres. Codex paints each four times (straight-on front, back, left and right, plain grey background); Hunyuan3D-2mv turns the four paintings into one mesh; `painted_rig.py` then:

- rescales the mesh to the old figure's height (0.99, feet on the ground, head centred) and voxel-remeshes it to a clean ~50k-face surface;
- moves the old rig's bones (taken from the previous `dora.glb`, so the clips come with it) onto the new mesh's shoulders, paws, ears, legs and tail, keeping each bone's direction and roll so every clip still means the same pose;
- turns every clip onto the new rest pose, so a raised arm points where the old one did (check with `painted_posecheck.py -- old.glb new.glb`);
- skins it once with automatic weights (skinning again after the tail is joined makes Blender's heat solver give up and leaves every limb unweighted; the build now stops if a main bone is empty), then keeps the arms out of the jacket (arm weight fades in only past the shoulder), the head out of the chest, and the ear bones on the part of each ear that sticks out of the head, so a flopping ear never drags the scalp;
- replaces the flat paddle that image-to-3D makes of the tail: the vertices the first skin gives mostly to the tail bone slide into the hips (the surface stays closed, and the rim is smoothed), and a bushy tail grows from the back instead, a plump plume along a spine that curls back and then up, a core with 161 soft rounded fur clumps lying along it that sink into the core towards the round, smooth end, remeshed on its own, smoothed (before and after the decimate) and joined (the tail's vertices are tagged with an `istail` attribute, so the crumb cleanup can't shift them), the tail bone re-laid along it, and only the tail weighted to it, so the hips stay put when it swings. It wears the fur painted on the back of the head (`<back>-fur.png`, cropped by `painted_cleanback.py`), with the strands running along the tail, paler at the fluffy rim (`_fur.tail: false` keeps the old paddle; `_fur.tail_len` sets its length, default 0.3);
- bakes the four paintings into one 2048 texture (each surface takes the painting it faces most, aligned on the head; above the brow only the front and back paintings count, since the side views hide the far ear, the tops of the ears and the crown lean to the back one, and the back of the head takes nothing from the sides, which bleed the ears' pink there), with the tail filled in fur, and names the material `painted`. Round the rump only the back painting counts (the side paintings show their own tail there), and on the -x half of the back it is read mirrored from the clean half, since every back painting so far curls its tail that way.

```sh
python3 art/blender/painted_prep.py front.png v-front.png   # prints the bounding box and head band for views.json
python3 art/blender/painted_cleanback.py views.json          # writes <back>-clean.png with the painted tail taken out
```

`painted_cleanback.py` uses `notail-<back>.png` beside the back painting when it is there: a Codex repaint of that painting with the tail painted out (`codex exec` with the back painting passed with `-i`, as for the paintings themselves), with this prompt:

> Edit the attached image: remove the chinchilla's tail completely. Repaint the area the tail covered as the clothes and body that would be behind it, continuing the fabric, folds, trims, sash and waistband straight across the back exactly as they look on either side. Change nothing else: same canvas size, same framing, same pose, same position of every part, same colours, same lighting, same background. Output the edited image only.

It also replaces the head's pale rim and the background round it with the fur just inside the rim, folded outwards, because the tops of the ears read from there; it needs the unprepared painting beside the prepared one (`v-x-back.png` and `x-back.png`).

Only the back and hips are taken from the repaint, with a soft edge, so the head stays exactly as painted. Without a repaint it falls back to mirroring the clean half over the tail, which leaves a stripe on the centre line.

```sh
blender -b -P art/blender/painted_rig.py -- shape.glb old-dora.glb views.json public/art/squall/dora.glb
```

`views.json` maps `front`, `back`, `left`, `right` to `[prepared image, prep output, weight]`, plus `_fur: {"rgb": [r, g, b]}` for the tail (Dora cream `[0.93, 0.86, 0.76]`, Enzo grey `[0.72, 0.73, 0.78]`). `_fur.mirror` (`POSITIVE_X` or `NEGATIVE_X`, with `mirror_above` as a share of the height) copies one half onto the other when the mesh comes back lopsided. `painted_prep.py` cuts the figure out of a background within 10 levels of the corners' grey, so pale grey fur next to it is kept. The scene uses the texture as is for a `painted` material.

## Durian Runtuh

The four Jong paintings of each chinchilla were repainted by Codex into orchard clothes, edge for edge, so the same image-to-3D shape is reused: `painted_rig.py` bakes the new paintings onto it and takes its clips from `chinchilla.py --outfit ubin`. One clip per action; `tests/durian-models.mjs` fails if a bone carries no skin.

## Skyline Guardians

Every picture in `/skyline` is a Codex painting. Hover-suit turnarounds of each chinchilla (`<who>-sk-front/back/left/right.png`: hawker-teal and white panels, orange trim for Dora and lime for Enzo, a two-fan pack on the back, nothing on the head) are baked by `painted_rig.py` onto the Jong image-to-3D shape, and the bones and clips come from `chinchilla.py --outfit skyline`, which runs `skyline_clips.py`: one clip per state (`sk-hover`, `sk-fly`, `sk-boost`, `sk-back`, `sk-strafe-l/r`, `sk-up`, `sk-down`, `sk-takeoff`, `sk-land`, `sk-blast`, `sk-charge`, `sk-beam`, `sk-carry`, `sk-hurt`, `sk-ko`, `sk-recover`, `sk-switch`, `sk-cheer`, `sk-stand`). `zsh art/blender/skyline_heroes.sh <src>` builds both into `public/art/skyline/`.

The drone and the crane-mech are built from boxes, cylinders and painted panels by `skyline_swarm.py` (one rigid part per bone, one skinned mesh per machine, textures at 512 px as webp inside the glb), with idle, move, windup, attack, hurt and defeat clips (the mech has one windup and one strike clip per attack, and a rise). `painted_sheet.py` (now with a size and a centre height, so it frames a 34 m mech) renders every clip for a look. `python3 art/skyline_tex.py <src>` turns the rest (tiles, sprites, HUD icons, the cards, and the SkyPark deck cut from its painting) into webp. `tests/skyline-models.mjs` fails if a bone carries no skin, a clip is missing, two hero clips are the same motion, or the arms sit still in the arm clips.

Free Flight's sprites (the stuck cat, the snagged kite, the falling otter tourist, each with two struggle frames, a held frame and a safe frame; the delivery parcel; the token and the HUD icons for stars, tokens, rooftops, the course clock, the log and a call) are painted by `zsh art/skyline_free_art.sh <src> [sheet]`, which builds its two style references (`ref-strip.png` from the worker, drone and satay sprites, and `start.png`) from `public/art/skyline/` and sends them to Codex with `-i`. `python3 art/skyline_free_tex.py <src>` keys the green out of each sheet, despills the edges and writes the cells as webp.

The districts round (Free Flight's whole city) adds six meshopt glbs built by `skyline_city.py` (`bay`, `river`, `chinatown`, `kallang`, `gardens` and `props`: every landmark a node at the origin, unturned, which the game places), textures painted by `art/skyline_districts_paint.py` and turned into webp by `art/skyline_districts_tex.py` (with `art/skyline_lattice_tex.py` for the Supertree lattice), and v2 heroes from `zsh skyline_heroes_v2.sh <src> <old-src>` (`skyline_hero_v2.py` with `skyline_clips_v2.py`): the back painting with wide trim, orange for Dora and lime for Enzo, and a leaning strafe. The game draws `dora-v2.glb` and `enzo-v2.glb`; the first-round hero glbs are gone. How each step runs, and the budgets, are in `docs/skyline-districts.md`. The shophouses (`props.glb`) have sides and backs in their front's colour (`c-shop-a` to `-d`), white string courses round them and a white party wall on each side following the gable.

The chapters round adds a script per new district (`skyline_sentosa.py`, `skyline_orchard.py`, `skyline_rochor.py`, `skyline_eastcoast.py`, `skyline_changi.py`: each builds its meshopt glb in `public/art/skyline/`, every landmark a node at the origin with a `-lod1` level, following `skyline_city.py`), and Kaki with the boss rigs: `skyline_kaki.py` (Kaki, the rigs for chapters 2 to 5 and the story props) and `skyline_kaki_rigs2.py` (the rigs for chapters 6 to 9), both writing to `public/art/skyline/kaki/` with Codex-painted tiles. Each rig has idle, windup, attack, hurt and defeat clips, part clips for what breaks (`pull-n`, `pop-n`, `shut-n` and the like) and `dock` and `muzzle` anchors; see `docs/skyline-chapters-notes/K1.md` and `K2.md`.

The landmarks round adds `skyline_landmarks.py`, which builds the ten HD landmark glbs in `public/art/skyline/hd/` (with their painted `hd-*` tiles); the game draws these in place of the district glbs' landmark nodes. See `docs/skyline-landmarks.md`.

The suit upgrades round adds four scripts. `skyline_suit_parts.py` builds the seven rigid part glbs in `public/art/skyline/suit/` (each part a node at the origin with its `bone`, `slot` and `tier` in the extras, plus the effect anchors). `skyline_suit_clips.py` makes each hero's four power clips (`sk-shield` and `sk-tractor` loops, `sk-rockets` and `sk-dash` one-shots) on the v2 rest pose and exports them as `clips-<who>.glb` with the skeleton and a one-triangle stub skin; the game adds them to the hero's mixer, where the tracks bind by bone name (`SUIT_CLIPS_CHECK=1` keeps `sk-hover` and `sk-fly` in the file to compare against the hero glb). `skyline_suit_sheets.py` renders the check sheets from the exported glbs (`--only a,b` for some parts, `--bare` for the clips without the suit, `--clips` for the full suit in the flight and power clips), and `art/skyline_suit_paintjobs.py` recolours the baked suit for the paint jobs. See `docs/skyline-suits.md`.

```sh
blender -b -P art/blender/skyline_suit_parts.py -- --out public/art/skyline/suit
blender -b -P art/blender/skyline_suit_clips.py -- --who dora --outfit skyline --fluff --out public/art/skyline/suit/clips-dora.glb
blender -b -P art/blender/skyline_suit_sheets.py -- --who dora --clips --out <dir>
```
