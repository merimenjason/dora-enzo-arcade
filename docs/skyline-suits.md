# Skyline Guardians: suit upgrades

The owner asked to "add the ability to upgrade the costume with new powers etc, and make the upgrades visible". This round adds a Workshop where stars buy upgrades for the heroes' home-made hover-suits. Every upgrade is a part you can see on the suit from the chase camera. The data and the Workshop's rules are in `lib/skyline-suits.ts`; the engine reads them in `lib/skyline-game.ts` and `lib/skyline-free.ts`, the scene draws the parts and effects in `lib/skyline-scene.ts`, and the page has the Workshop and the power HUD in `app/skyline/page.tsx`. The last two sections say how it is built and what changed from the first design.

## Decisions

- **Shared, not per hero.** There is one Workshop and one set of upgrades, and both heroes wear it, each in their own trim (Dora orange, Enzo lime). Tab swaps heroes mid-flight, so per-hero upgrades would halve progress and make a swap feel like a downgrade. The heroes already differ in boost (2x and 1.7x) and in aim (Enzo's wider cone and splash), and that stays. Their rigs match: the bone heads are identical and the arm tails are within 1.5 cm, so one set of parts fits both.
- **Currency: stars, spent from a wallet.** `FreeSave.stars` stays the lifetime total: the jet colours and paint jobs unlock on it, and `parseFree` re-locks a jet if the total drops. Upgrades instead add to `spent` in a new save, `skyline-suit-v1`. The wallet is lifetime minus spent, so buying never re-locks a jet.
- **The story pays a few stars.** Each story stage pays 3 stars the first time it is cleared, with 5 more for the first whole run from Stage 1: 20 in all, a gentle nudge rather than a second economy. They are kept in the suit save (`story`, `full`) and count towards the wallet and the paint jobs.
- **Upgrades apply everywhere.** The story and Free Flight fly the same suit. The bots that guard the story's balance run with a fresh save (base suit), so their thresholds still hold. Add one bot run with the full suit to check nothing breaks.
- **One verb at a time.** The owner is confused when many verbs arrive at once. The four new verbs come in a fixed order: shield, tractor, rockets, dash. Each needs the one before it bought *and* its training run done. Stat upgrades (thrusters, armour, cells) are one tier after another, in any order, and teach nothing new.
- **Energy stays as hits.** Today's 7 energy cells (5 with help off) are hit points, and boost is free. That stays. Armour adds cells to it. The verbs use a new **power** bar: a battery meter that appears only once the shield is bought. Power Cells need the shield first, so they are never a dead purchase.
- **Controls stay direct.** Nothing adds momentum. The dash is a fixed 12 m hop over a quarter of a second, and then the hero stops dead as always.

## The upgrade tree

Costs are in stars. Tiers are cumulative, so a tier's parts stay on when the next tier is bought.

| Upgrade | Tier | Cost | Effect | Visible part |
| --- | --- | --- | --- | --- |
| Thrusters | I | 15 | Fly, climb and boost 8% faster | Fat ducts with a trim lip and a grille on top of the pack's canisters (`thruster-1`) |
| | II | 45 | 16% faster | A jet nozzle under each canister, glowing inside (`thruster-2`) |
| | III | 90 | 24% faster | A glowing afterburner hoop round each nozzle (`thruster-3`) |
| Armour | I | 25 | +1 energy cell | A chest plate, trimmed top and bottom, with a rice-cooker dial for a badge (`armour-chest-1`) |
| | II | 60 | +2 energy cells | Domed pauldrons and ankle guards with a shin plate (`armour-shoulder-2-L/R`, `armour-shin-2-L/R`) |
| Bubble shield | verb | 30 | Hold **K** | A cuff on the outside of each wrist with a glowing ring and lens (`emitter-L/R`) |
| Power cells (needs shield) | I | 35 | Power 100 → 130; refill 14 → 18 a second | A utility belt with a glowing cell either side of its front (`cells-1`) |
| | II | 70 | Power 165; refill 24 a second | Two more cells between them, a glowing charge strip along the belt (`cells-2`) |
| Tractor beam | verb | 60 | Hold **I** | A small winch dish on the belly, facing forward, with its drum (`winch-dish`) |
| Rocket pods | verb | 90 | Tap **U** | A rice-cooker pot on the outside of each thigh, rockets poking up through the lid (`pod-L/R`) |
| Sonic dash | verb | 110 | Tap **X** | A swept fin out of each canister and a fin on each calf (`fin-back`, `fin-calf-L/R`) |

The whole tree costs **630 stars**.

### The curve

Rates are worked out from Free Flight's payouts in `lib/skyline-free.ts`:

- **Calls.** A call pays 3 stars; satay snatchers pay up to 5. The next call comes 4 to 7 s after one ends. The casual bot clears a call in 4 to 19 s, and a person with travel takes 25 to 40 s. That is about one call every 35 to 45 s, or about 4 stars a minute with some misses.
- **One-off stars.** 70 tokens, 25 rooftops and 8 courses at up to 5 each add about 135 stars. They come thick in the first half hour (about +2 a minute) and then dry up.
- **Rate.** A casual player earns about 6 stars a minute in the first 20 minutes and about 3.5 after that.
- **Training.** Each training run pays 3 stars the first time.

Along the path the Workshop suggests ("Next up" on one card, shown only when that card can be bought now):

| Buy | Cost | Running total | Rough time |
| --- | --- | --- | --- |
| Thrusters I | 15 | 15 | 3 min |
| **Bubble shield** (first new power) | 30 | 45 | **8 to 10 min** |
| Armour I | 25 | 70 | 14 min |
| Tractor beam | 60 | 130 | 30 min |
| Power cells I | 35 | 165 | 40 min |
| Thrusters II | 45 | 210 | 55 min |
| Rocket pods | 90 | 300 | 1 h 20 |
| Armour II | 60 | 360 | 1 h 35 |
| Power cells II | 70 | 430 | 1 h 55 |
| Sonic dash | 110 | 540 | 2 h 25 |
| Thrusters III | 90 | 630 | **about 2 h 50** |

Jet colours stay at 15, 40 and 75 lifetime stars. The paint jobs unlock at 100, 250 and 450 lifetime stars. Neither is spent.

## The new verbs

The numbers are in `VERBS` in `lib/skyline-suits.ts`. All four draw on the power bar. It refills once it has gone unused for 45 ticks, at 14, 18 or 24 a second depending on the Power cells tier.

- **Bubble shield (hold K).** A bubble of radius 1.6 m blocks every hit: drone dashes, the crane-mech's slam and sweep, and bolts. It drains 30 power a second, so a base bar holds for about 3.3 s. At 0 it pops, and it needs 30 power to go up again. Flying is unchanged while it is up.
- **Tractor beam (hold I).** A beam from the dish to the nearest target within 40 m, in a 0.5 rad cone round the view's centre, drains 16 a second.
  - Drones are reeled in at 14 m/s and downed when they arrive.
  - Stuck cats and kites are caught from range.
  - Heavy crates (new, below) follow the hero at 0.6x speed while the beam holds.
- **Rocket pods (tap U).** 40 power and a 2 s cooldown. Up to four rockets each lock on to a target within 80 m and a 1.1 rad cone, one rocket per target, spread over fewer if there are fewer. Each does 2 damage and cracks drone armour.
- **Sonic dash (tap X).** 30 power and a 1 s cooldown.
  - The hero goes 12 m over 15 ticks in the held move direction, forward if no key is held. Solids still push them round.
  - No hit lands during the dash.
  - Every drone within 3 m of the path is stunned for 3 s: it drops its satay and takes double damage.

### Keys

Taken in flight: WASD, the arrows, Q and E, Space, C, Ctrl, Shift, Tab, J, L, M, P, Esc, left click and right-drag. Enter, F, N, T and R are used on the start, pause and fail cards.

The new keys sit round J for the right hand (U, I, J, K) plus X for the left:

| Key | Does |
| --- | --- |
| **K** | Shield (hold) |
| **I** | Tractor (hold) |
| **U** | Rockets (tap) |
| **X** | Dash (tap) |
| **G** | Workshop, from the start card and the pause card |

Each key does nothing until its verb is bought.

### HUD

- **Power panel.** Bottom left, shown only once a power is worn: the power bar, and under it one tile per power worn (its Workshop icon, its key in a `<kbd>` and its name). A tile glows while its power is on, and the rockets and dash tiles shade from the top while they cool down. A power with too little charge says so in a pop-up line.
- **New powers.** A power bought but not yet trained pulses gold and says "New: train it".
- **Help line.** The bottom help line adds `K hold: shield` and the others as they are worn, and always `G Workshop`.
- **Training prompt.** In Free Flight, a power bought but not trained puts a gold beacon out in open air nearby, and the line says "New power: Bubble shield. Fly into the gold beacon to train". Calls wait while a power is waiting to be learnt, and a beacon never goes out while a call is on, so the marker only ever points one way. A power key pressed while standing says to take off first.

## Training runs

Each one is 20 to 35 s, teaches one verb and nothing else, and starts when the hero flies into its gold beacon. It pays 3 stars the first time and can be flown again from the log ("Fly it again", no stars). Calls wait while a beacon is out or a run is on. The power bar stays full during a run: it teaches the key, not the bar. Running out of time puts the beacon back.

| Verb | Run | Length | What you do |
| --- | --- | --- | --- |
| Shield | Umbrella drill | 35 s | Three practice drones take turns to flash red and fire a slow foam pellet. Hold K to block five (a pellet that hits is a harmless splat). |
| Tractor | Reel them in | 25 s | Face one of three sleepy drones 26 m ahead and hold I to reel it in. All three. |
| Rockets | Lock and launch | 20 s | Four balloons hang in a row; palm blasts bounce off them. One tap of U pops them all. |
| Dash | Through the gap | 25 s | Three drones hang in a line ahead. One tap of X dashes through and stuns all three. |

## Free Flight content that needs the powers

Four calls were built: heavy lift, armoured snatchers, drone storm and speedy snatchers. Each joins the bag only once its power is worn *and* trained, so a base suit never meets a call it can't do and a new power is practised before it is needed. The long tow, kite in the gale, tank drone and pro par below were left out to keep one new thing per power; they are ideas for a later round.

- **Heavy lift (tractor).** A durian crate, a hawker's gas cylinder or a sampan's catch is too heavy to carry. Tow it on the beam to the pad named in the call. 4 stars.
- **Long tow (tractor plus Power cells).** A crate from one district to another, past a gate. It only fits in the bar's time with Power cells I or II. 6 stars.
- **Kite in the gale (tractor).** A kite snagged among the Supertree crowns, where a gust pushes anyone who flies close. Pull it free from range.
- **Armoured snatchers (rockets).** Satay snatchers in riveted shells: palm blasts clang off until rockets crack them. 1 star a drone, +3 if none get away.
- **Tank drone (rockets).** A slow, big SwarmCo hauler with four weak points. One volley at four locks, then blast the core.
- **Drone storm (shield).** Three SwarmCo drones (four with help off) circle the hero in charged shells that turn blasts and rockets away. One at a time they glow red and fire a bolt; hold K as it comes and the shield bounces it back, breaking that drone's shell and stunning it, and then blasts bring it down. (Changed in the polish round, 04-12-2026: before, blasting alone cleared it.)
- **Speedy snatchers (dash).** Snatchers at 9 m/s outrun the hero. Dash through them to stun them and catch the dropped satay.
- **Pro par (thrusters).** Each course gets a second, tighter par that is reachable only with Thrusters II or III. +2 stars.
- **Armour.** It has no call of its own. It makes the drone storm and the crane-mech's harder rematch possible without a shield.

## Art

All in `public/art/skyline/suit/` (53 files, 3.0 MB).

### Part models

`art/blender/skyline_suit_parts.py` builds every part and exports one meshopt glb per slot:

```sh
blender -b -P art/blender/skyline_suit_parts.py -- [--out public/art/skyline/suit]
```

The parts are rigid. Each one rides a single bone, so nothing is skinned or needs weights.

The v2 rig has only ten bones: `root`, `body`, `head`, `ear.L/R`, `arm.L/R`, `leg.L/R` and `tail`. There is no separate chest, spine, forearm or shin bone. So the chest, back, belt, dish and back fins ride `body`; the wrist emitters and pauldrons ride `arm.*`; and the shin guards, pods and calf fins ride `leg.*`. Three.js drops the dot, so `arm.L` is `armL` in the game.

| Part | glb | Bone (three.js) | Tris | Materials |
| --- | --- | --- | --- | --- |
| thruster-1 | suit-thrusters.glb | body | 1448 | suit-panel, suit-metal, trim, c-dark |
| thruster-2 | suit-thrusters.glb | body | 680 | suit-metal, trim, glow-cyan |
| thruster-3 | suit-thrusters.glb | body | 1528 | suit-metal, c-dark, glow-burner |
| armour-chest-1 | suit-armour.glb | body | 852 | suit-panel, suit-metal, trim, c-dark, c-red |
| armour-shoulder-2-L / -R | suit-armour.glb | armL / armR | 590 each | suit-panel, suit-metal, trim |
| armour-shin-2-L / -R | suit-armour.glb | legL / legR | 478 each | suit-panel, trim |
| cells-1 | suit-cells.glb | body | 756 | suit-metal, suit-cell, glow-cyan |
| cells-2 | suit-cells.glb | body | 756 | suit-metal, suit-cell, glow-cyan |
| emitter-L / -R | suit-shield.glb | armL / armR | 518 each | suit-metal, trim, glow-cyan |
| winch-dish | suit-tractor.glb | body | 356 | suit-metal, suit-dish, trim, glow-cyan |
| pod-L / -R | suit-pods.glb | legL / legR | 660 each | suit-metal, suit-pot, trim, c-red |
| fin-back | suit-dash.glb | body | 488 | suit-metal, suit-fin |
| fin-calf-L / -R | suit-dash.glb | legL / legR | 260 each | suit-metal, suit-fin, trim |

The full suit is **11,876 triangles** per hero, against a budget of 20k. The seven glbs total 350 KB.

### Fit

Every part sits on the body and moves with its bone, and nothing is squeezed at load: what `art/blender/skyline_suit_parts.py` models is what the game draws. The parts were fitted to the swept body, both heroes skinned through every clip the game plays:

- **The back is the tail's.** At rest the tail lies up the spine (|x| under 0.10, from the back out to y 0.35, z 0.16 to 0.52) and it swings out to |x| 0.17. So the fan pack (`PACK` in `lib/skyline-suits.ts`, built by the scene) is two upright canisters on the shoulder blades, centre x ±0.143 and y 0.143, with the tail free between them (it only reaches a canister in sk-charge, where the bare tail is already 0.09 into the body), each on a dark pad on the back and topped with a fan ring. The old pack was one box across the spine, inside the tail, with the fans out beside the head.
- **The arms** swing back to y 0.12 beside the canisters; the pauldrons sit on top of each arm and the shield cuffs on the outside of each wrist.
- **The head** tips back over the shoulders down to z 0.42 in flight, so nothing on the back rises above the canister tops.
- **The pods** ride the thighs, not the body: the old pods sat out beside the head.
- **The belly** below the chest plate is only about 45 to 65% `body`-weighted (the rest is the legs), so it draws back from the body bone by up to 0.1 when the legs tuck. The belt, its cells and the winch dish there part from it or press into it by up to 0.045 when landing; it would take a reweighted belly to fix.

`node tests/skyline-fit.mjs` measures every part in every clip: how far it floats from its bone's skin, how deep it sinks into the body, how deep a limb or the tail goes through it, and how deep it runs into another part. `tests/skyline-models.mjs` holds the suit to those limits in the clips seen most (idle, flying, the dash, landing, the powers and the photo wave) and to looser ones in the rest (turns, the charge, carrying, hurt, knocked out, cheering), where the arms and tail swing further than any rigid part can follow. The bare heroes' own arms go up to 0.1 into the torso in some clips; a part is not blamed for going where its limb already goes.

### The contract with the scene

- **Placement.** Every part is a node at the origin, and its vertices already sit where the part goes on the hero at rest, in model space before the scene's `HERO` scale of 2.3. Attach a part exactly as `fig()` attaches the fan pack, while the model is still at rest: `model.add(part); model.updateMatrixWorld(true); bone.attach(part)`.
- **Extras.** Each node's glTF extras carry `bone` (Blender's name, with the dot), `slot` and `tier`.
- **Anchors.** Empties mark where effects start. In three.js each anchor's local **+y** is the direction the effect goes (Blender's local +z before the y-up export):
  - `anchor-jet-L/R`: the nozzle exits, pointing down and back.
  - `anchor-beam`: the dish's feed horn, pointing forward.
  - `anchor-pod-L/R`: above the pot lids, pointing up and leaning forward, riding the leg.
  - `anchor-shield-L/R`: the emitter lenses, pointing out, forward and up.
- **Materials.**
  - `suit-panel`, `suit-metal`, `suit-fin`, `suit-dish`, `suit-pot` and `suit-cell` carry no image. Load `suit/<name>.webp` with `RepeatWrapping` and repeat (1, 1): the UVs are in tile units (0.3 for the panel, 0.12 for the metal, 0.2 for the fin) or fitted once (the dish, pot and cell).
  - `trim` takes the hero's trim colour, the same as the plume colours in `fig()`: Dora `0xff9a3a`, Enzo `0x9be84a`.
  - `c-dark` and `c-red` keep their base colour.
  - `glow-cyan` and `glow-burner` should be `MeshBasicNodeMaterial` in their base colour (the names contain "glow", as in the existing convention), with no outline.
- **Per tier in the scene.**
  - **Thruster I and up:** hide the code-built fan rings (the new ducts replace them) and scale the two fan discs by 1.25.
  - **Thruster II and up:** move the jets and plumes to `anchor-jet-L/R`, under the nozzles.
  - **Thruster III:** add an `fx-burner` sprite at each nozzle mouth that pulses with boost.
  - Nothing else in the fan pack changes.

### Textures, effects and the Workshop

Codex painted everything with `zsh art/skyline_suit_paint.sh <src>`. The style references, built from `public/art/skyline/`, are panel, panel-dora, panel-enzo, drone-shell, the fan, the energy cell, the star, the thrust, blast and beam sprites, and the start card. `python3 art/skyline_suit_tex.py <src>` turns the paintings into webp.

- **Part skins.**
  - `suit-panel`: teal and white bolted panels.
  - `suit-metal`: brushed steel with rivets and hazard tape.
  - `suit-fin`: a white signboard skin with teal racing stripes.
  - `suit-dish`: an eight-panel teal and white umbrella canopy.
  - The first four are 512. `suit-pot` (a 1980s rice cooker's side: cream enamel, a red peony band, chrome rims) and `suit-cell` (a battery wrap with a lightning bolt) are 1024 × 512.
- **Effects.** Painted on black and keyed by brightness, so the soft glow survives (green keying would eat it, and Enzo's lime).
  - `fx-shield` (512): a cyan bubble with umbrella-rib lines; billboard it at 3.2 m round the hero.
  - `fx-tractor` (1024 × 110): a beam strip with rings that tiles along its length; scroll it.
  - `fx-rocket` (1024 × 129): a flame and puffy smoke trail.
  - `fx-dash` (1024 × 242): a sonic streak with a shock cone.
  - `fx-burner` (512): the afterburner hoop seen end on.
  - Plus `rocket` (384, keyed from green): a thermos-flask mini-rocket with a red cap and tin fins.
- **Workshop.** `workshop.webp` (1536 × 1024) is the Toa Payoh void-deck workshop: HDB pillars, a stone chess table, letterboxes, a pegboard of spare parts, a rice cooker on the bench and a kopi in a plastic bag. A round teal mat in the middle is left empty for the hero, who turns on it in 3D.
- **Icons.** `icon-thrusters`, `-armour`, `-cells`, `-shield`, `-tractor`, `-pods`, `-dash`, `-paint` and `-workshop`, at 192 px.

### Paint jobs

The body suit is baked into each hero's painted texture, so a paint job is a recolour of that texture, not a new painting. `python3 art/skyline_suit_paintjobs.py` reads the baked texture out of `dora-v2.glb` and `enzo-v2.glb`. It swings only the hawker-teal pixels (hue 0.42 to 0.56, with real saturation, on a soft edge) to the job's colour and keeps their shading, so the fur, the face, the white panels, the metal and the trim are untouched. It does the same to the part skins (`suit-panel`, `suit-fin`, `suit-dish`, `suit-cell`) and the pack skins (`panel-dora`, `panel-enzo`).

The jobs are **Chilli crab** (red), **Peranakan pink** and **Night Safari** (indigo), unlocked at 100, 250 and 450 lifetime stars.

The files are `paint-<job>-<who>.webp` (1024, half the stock bake's 2048, so a paint job softens the face a little; repaint at 2048 if that shows; the scene swaps it in as the `painted` material's map) and `<skin>-<job>.webp`. `paintFiles()` in the data lists them.

## Checks

- **Renders.** `art/blender/skyline_suit_sheets.py` renders from the **exported glbs**, reloaded and attached to each hero's bones as the scene will do it. It rebuilds the code fan pack, so the base suit matches the game. `python3 art/skyline_suit_compose.py <renders> <sheets>` lays them out:

  ```sh
  blender -b -P art/blender/skyline_suit_sheets.py -- --who dora --out <dir>             # each tier: chase, close, front
  blender -b -P art/blender/skyline_suit_sheets.py -- --who dora --clips --out <dir>     # full suit in six clips
  blender -b -P art/blender/skyline_suit_sheets.py -- --who dora --paint --out <dir>     # full suit in each paint job
  ```

- **The chase sheet.** It uses the game's own camera, 62° vertical at 1280 × 720, 9 m back and 3.2 m up at hero scale, cropped to the hero at true size (about 145 px tall). Under it is a 2x row.
  - Every tier tells apart from base and from the tier before at true size. Thruster I has fat ducts with a trim lip, II hangs nozzles under them and III adds orange hoops. Armour I shows trim-edged plates beside the tail, and II adds shoulder bumps and shin guards. Cells I puts cells on the belt, and II adds two more and a glowing strip. The shield shows cyan cuffs, the tractor the dish on the belly, the pods the pots on the thighs, and the dash the canister fins and calf fins. Nothing sits on either hero's head.
- **Clips.** The sheet shows the full suit on both heroes in `sk-hover`, `sk-fly`, `sk-boost`, `sk-blast`, `sk-strafe-l` and `sk-carry`, from behind, the front three-quarter and the side. The parts follow their bones through the clips; `tests/skyline-fit.mjs` measures the fit (see **Fit**). The chase sheet's last cell is the full suit in `sk-fly` at true size.
- **UVs.** Cylinder wraps carry the face across the seam past u 1 (the skins repeat), so the pot, cell, nozzle and cuff wraps aren't squeezed into one segment.
- **Budget and load-back.**
  - Every glb was read back. Each has its nodes with extras and its anchors, uses `EXT_meshopt_compression`, carries no images and has no `.001` names.
  - The part triangles are under 20k per hero, and the textures are 512 to 1024 webp.
- **Data.** `lib/skyline-suits.ts` compiles with `tsc --strict` on its own. It has no imports.

The sheets were checked outside the repo (`dora-` and `enzo-tiers-chase`, `-close`, `-front` and `-clips`, `paint-jobs` and `workshop-icons-fx`).

## In the game

- **Engine.** `SkylineGame` takes a `suit` option (a `SuitSave`) and `wear()` puts it on: `SPEED_MUL` scales flying, climbing and boost, `ARMOUR_HP` adds energy cells, `POWER_MAX` and `POWER_REFILL` set the bar, and the verbs are on the `Input` as `shield`, `tractor`, `pods` and `dash` (rockets and dash fire on the press). Nothing in the suit code runs unless an upgrade is worn, so with no upgrades the story is the same tick for tick: `tests/skyline-print.mjs` keeps a fingerprint of ten bot runs taken before the suit and checks it is unchanged. Free Flight draws its training spots and power calls from its own seeded generator, so a hero with no upgrades sees the same city too.
- **Scene.** The seven part glbs and the two clip glbs load with the heroes. Each part is cloned for each hero and put on its bone at rest with `model.add(part); model.updateMatrixWorld(true); bone.attach(part)`. The part skins take the hero's fur tint (Dora cream `0xf0e4d4`, Enzo grey `0xc8c8d0`) as the heroes' own panels do, `trim` takes the hero's trim colour (Dora orange, Enzo lime) and the glows are unlit. The fan pack follows the tiers above. Effects: the bubble (`fx-shield`, 3.4 m, flaring on a block), the tractor strip from `anchor-beam` to what it holds (scrolling `fx-tractor`), each rocket a `rocket` sprite with an `fx-rocket` trail and a boom where it ends, a muzzle puff at each pod, the dash smear (`fx-dash`) along its path, stun sparks, an armoured drone's riveted shell and its crack, a speedy snatcher's streak, the drill balloons, the storm's bolts and the drill's foam, the heavy-lift crate, and the gold training beacon. Drones closer than 5 m to the camera are hidden, so one the dash went through doesn't fill the screen.
- **Clips.** Every power has its own clip: `sk-shield` (a braced loop, forearms up), `sk-tractor` (a pulling loop), `sk-rockets` (a one-shot launch, 24 ticks) and `sk-dash` (a one-shot lunge, as long as the dash). They are in `suit/clips-<who>.glb`, made on each hero's v2 rest pose, so the hero glbs are untouched; `tests/skyline-models.mjs` checks the rest matches and that each clip moves the body, head, legs, tail and ears (and the arms in the first three).
- **Workshop.** G on the start card or the pause card (or in flight, which pauses first) draws the Workshop in place of the city: its own little scene with the void-deck painting behind, cropped to the screen, and the hero swinging slowly on the mat in `sk-stand`, with sparks when a part is bought. The panel on the right has the wallet, one card per slot (icon, tier pips, the next tier's line, Buy with its cost or the reason it can't be bought, "Next up" on the suggested card, and Worn or Taken off for each owned upgrade), the paint jobs and Show Enzo or Dora (Tab). Every text colour is set in `skyline.css`. With no stars it says where to earn them.
- **Save.** `skyline-suit-v1`, written on every purchase, equip, paint, training pass and story clear.
- **Checks.** `tests/skyline-suits.mjs` (126 checks, with the storm's shells played with help on and off at two reaction speeds: the Workshop's rules, each tier and verb, determinism, the gated calls, the storm, armoured and speedy calls played through with their powers, each training run passed the obvious first-timer way) and the fingerprint run with `npm test`; `npm run bot:skyline` also flies a full-suit casual run. `tests/e2e/skyline-suits.mjs` plays it in muted Chromium: the Workshop from both cards, buying every upgrade by click, taking one off and on, each paint job on both heroes, each power by its key with its clip and effect, a training beacon and its drill, story stars, parts on the right bones, and the frame rate with the full suit in all five districts (60 fps; 320 to 610 draws).

## Changes from the first design

- The tractor dish moved from over the head to over the right shoulder, with a short boom, so no part sits on Dora's head.
- The training runs are trimmed to one thing each (the kite, armoured drones and gate parts are gone), and the bar stays full while one runs.
- Free Flight's power calls are cut to four (no long tow, kite in the gale, tank drone or pro par), and a call needs its power trained as well as worn.
- The story pays stars (3 a stage the first time, 5 for a whole run).
- Each owned upgrade can be taken off and put back on in the Workshop (the save's `off` list).
- The power clips live in their own glbs rather than in the hero glbs.
- The power HUD is one panel bottom left rather than a bar under the cells and a strip bottom right.
- From the blind first-timer tests: a power waiting to be learnt holds back new calls until its beacon is flown, the shield drill runs 35 s, the Buy button says "level 2" rather than "II" (the I read as the I key), the HUD star count says "earned" beside the Workshop's "to spend", and the Workshop says where a power is learnt.
