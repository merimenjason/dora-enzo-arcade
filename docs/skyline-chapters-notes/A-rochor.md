# Packet A-rochor: Little India and Kampong Glam's art (06-12-2026)

Files: `art/blender/skyline_rochor.py`, `art/skyline_rochor_paint.sh`, `art/skyline_rochor_tex.py`, `public/art/skyline/rochor.glb`, `public/art/skyline/rochor/`, `public/art/skyline/night/rochor/` and `tests/skyline-models-rochor.mjs`.

## How it is made

1. **Paint.** Run `zsh art/skyline_rochor_paint.sh <src>`, where `<src>` is a folder outside the repo.
   - Codex paints the eleven day tiles, taking `glass-a`, `esplanade` and `shophouse-a` as the style reference.
   - It then paints each tile's night pair, using the day tile as the reference so the windows line up.
   - It also paints `painted-sultan-mosque.png`, the picture for the Hunyuan Space (it has no night pair).
   - A picture that already exists is skipped.
2. **Convert.** Run `python3 art/skyline_rochor_tex.py <src>`. It writes:
   - the tiles at 512 square, into `rochor/`;
   - each tile's night painting and its `-lit` emissive map (the bright windows and lamps only), into `night/rochor/`.
3. **Build.** Run `blender -b -P art/blender/skyline_rochor.py -- [--sheets DIR]`. It writes `public/art/skyline/rochor.glb`, meshopt-compressed, and prints `STATS`.
   - `--sheets` renders each model alone (front, back, quarter and far by day; front and quarter by night). The design's solids show as red ghosts and the data's calls and tokens as yellow markers.
   - It also renders the district laid out at the data's spots with `props.glb`'s rows, by day and by night.
   - `--only a,b` builds a subset into `rochor-only.glb`, for quick looks. Don't ship that file.

## The Sultan Mosque and the Hunyuan Space

The design marks the Sultan Mosque as Hunyuan-generated. `python3 art/skyline_rochor_tex.py <src> --mosque` asked the public Space `tencent/Hunyuan3D-2.1` (`/generation_all`, with the Merlion's settings) on 06-12-2026, and it was refused: "You have exceeded your free ZeroGPU quota (270s requested vs. 149s left). Try again in 11:19:22." It was tried once only.

**So the shipped mosque is hand-built in Blender**, to the design's solids. Its parts:

- a 30 × 24 × 12 hall with two rows of arched windows and sand pilasters;
- a crenellated parapet;
- a drum (r 5.4) with a black band;
- a gold onion dome (r 7, to y 24.8) with a finial to y 26;
- four minarets at (±15, ±12) to y 22;
- an entrance porch.

To swap in a generated mesh later:

1. Run `--mosque` again once the quota allows.
2. Build with `blender -b -P art/blender/skyline_rochor.py -- --mosque <src>/mosque-hf.glb [--mosque-turn RAD]`.
   - The mesh is fitted to the hall's footprint and the dome's height.
   - `--mosque-turn` brings its entrance onto Blender +Y (local -z).
   - Its painting is embedded as material `sultan-mosque`, which the test already allows.

## The nodes (`rochor.glb`)

Triangle counts: LOD0, then LOD1 in brackets where there is one. The cap is the design's (the test's).

| Node | Tris (LOD1) | Cap | Notes |
| --- | ---: | ---: | --- |
| `sultan-mosque` | 6,142 (1,686) | 15,000 (5,000) | See above. **The entrance is on local -z**, so at the data's yaw π it faces south, down Bussorah Street. At night the drum, the parapet and the minaret galleries carry `c-light` lines. The LOD1 keeps the dome and minarets, with the windows as dark bands |
| `tekka` | 264 | 1,200 | The data's L: x -30..30, z -10..10, plus the leg x -30..-6, z -10..-30, 10 high. Mint eaves 1.6 m out at y 8.6 to 9.0 (the cat call on the east edge sits on them), and a front canopy facing +z, towards Serangoon Road |
| `ihc` | 108 | 800 | 20 × 20 × 18, with the `ihc-lattice` screen all round |
| `tan-teng-niah` | 562 (114) | 1,600 (550) | 16 × 12 × 9. **The front and the balcony are on local -z** (north at yaw 0), because the data's cat call (-150, 6, -527.5) is on that side. The deck is at y 5.7 to 6.0, 1.9 m out. The sides are pink with bright window frames |
| `heritage` | 156 | 900 | 24 × 16 × 8. The porch is on local -z, so it faces south at yaw π |
| `raffles` | 228 (96) | 1,800 (600) | 40 × 22 × 14. The veranda is on local -z (south at yaw π), with a porch 1 m out to y 4, near the data's veranda token |
| `bugis-junction` | 112 | 700 | 50 × 30 × 16. **The front is on local +z**, so at yaw π it faces north, to the station side. The glass skylight runs along the back |
| `mural-a` … `mural-f` | 186 each | 200 | Haji Lane units: a shophouse unit with its mural on the front (and carried round the side walls, so a row's end shows it), an awning 1.7 m out at y 4.75 to 5.15, and a tiled roof. The front faces +z, as `props.glb`'s shophouse units do |
| `rochor-arch` (extra) | 770 | 800 | A Deepavali light arch across the road: it spans local z ±7, 12.4 high, with gold diya lamps. See "For packet I" |
| `rochor-bunting` (extra) | 114 | 150 | One 13 m length of Haji Lane bunting along local z |

LOD0 for the whole district is 9,572 triangles, against the 70k cap and the design's 30k estimate. The LOD1s are 1,896 more.

The mural units are 186, not the design table's "90". A 90-triangle unit can't carry the awning and the roof that `props.glb`'s shophouses have, so they would look flat next to them.

## Materials

- **Rochor's tiles** (in `rochor/`, each with `night/rochor/<tile>.webp` and `-lit.webp`): `mural-a` to `mural-f`, `tekka`, `ihc-lattice`, `tan-teng-niah`, `raffles` and `heritage`. That is exactly the data's `tex`.
- **Shared tiles** from the districts round: `roof-tile`, `glass-a` and `shophouse-b`.
- **Flat colours:** `c-*` and `glass-clear`. Rochor's own colours are `c-mosque`, `c-sand`, `c-terracotta`, `c-mint`, `c-magenta`, `c-violet`, `c-lilac`, `c-roofred`, `c-roofbrown` and `c-mural-a` to `c-mural-f`.
  - `c-gold` here is a deeper gold than the districts round's, so the dome reads gold rather than cream. A new district's flat colours are its own (`lib/skyline-city.ts`), so no other district changes.
  - `c-light` lines glow at night.

## Matching the district data (PR #224)

The glb was checked against `lib/skyline-district-rochor.ts` as merged. The test checks all of these:

- Every `rochor.glb#` model it names is there.
- `lods` (`sultan-mosque`, `raffles`, `tan-teng-niah`) are exactly the nodes with a `-lod1`.
- `tex` is exactly the tiles the glb uses.

No names in the data needed changing.

## For packet I (and S): the murals

The data's Haji Lane and Serangoon rows ask for `props.glb#mural-a` to `mural-f`, which `props.glb` doesn't have. **They are in `rochor.glb` as `mural-a` to `mural-f`.** Two unowned places look for row looks in `props.glb` only. Each needs a one-line change, or the data's row looks need to name the file:

- **`tests/skyline-models.mjs` line 108.** It fails with `props.glb#mural-a is there` as soon as `rochor.glb` exists, because the test checks every district whose glb is there. **This makes `test:skyline` red on this PR.** The fix, which passes with this glb (it was tried on a scratch copy):
  ```js
  for (const r of d.rows) for (const k of r.looks) refs.add(k.startsWith('mural-') ? `rochor.glb#${k}` : `props.glb#${k}`);
  ```
- **`lib/skyline-city.ts` line 174.** It bakes `props.glb#${u.look}` and skips a missing node for a new district, so the murals are silently left out in game. The fix, used for the local in-game check:
  ```ts
  for (const r of d.rows) for (const u of rowUnits(r)) { const lm = u.look.startsWith('mural-') ? `rochor.glb#${u.look}` : `props.glb#${u.look}`; if (!isNew || has(lm)) this.bake(this.placed(lm, u.x, 0, u.z, u.yaw), buckets[cellOf(u.x, u.z)]); }
  ```
  The other way round: let a row look carry its file (`'rochor.glb#mural-a'`) and teach `rowUnits`' callers to use it when there is a `#`.

## For packet I / C-rochor: the extras and the calls

- **Nothing places `rochor-arch` or `rochor-bunting` yet.**
  - The arches go across Serangoon Road (`SERANGOON`, from (-110, -440) to (-340, -475)). Place each at a point on the road with yaw about -0.151, so its span (local z) lies across the road. The review layout uses x = -150, -175, … -275.
  - The bunting's ends are at its origin's height (y 0), so place it at y 9 (the eaves) along Haji Lane, at yaw 0. The review layout uses x = -70, -55 and -40 at the lane's z.
- **The kite call "on the Serangoon arches"** (-200, 12, roadZ) names light arches the data doesn't place. With an arch at x -200, the kite sits just under its crown (12.4).
- The cat calls (the Haji awning, Tekka's east eave, the Tan Teng Niah balcony) and the tokens (above the dome at y 29, the Raffles veranda, the Tekka roof, Tan Teng Niah) all sit on or just off the modelled parts. The model sheets show them as yellow markers.

## Seen

**Review sheets.** They were rendered and looked at by day and by night, at `/private/tmp/claude-501/s/138568640129/scratchpad/a-rochor/`:

- `sheets/` (every model and the district layout);
- the grids `rev-mosque.png`, `rev-murals.png`, `rev-li.png`, `rev-kg.png`, `rev-fix2.png`, `rev-fix3.png`, `day-tiles.png` and `night-tiles.png`.

Fixes made after looking:

- a deeper dome gold;
- the murals carried round the side walls;
- the arch turned across the road;
- the mosque's LOD1 windows and night light lines.

**In game.** The check flipped `ready` locally (not committed), with the city line 174 fix above, also local. Dora flew to eleven spots by day and by night:

- Haji Lane, Bussorah Street, over Kampong Glam, the mosque park;
- Serangoon Road, Tekka, Tan Teng Niah, the IHC;
- Raffles Hospital, Bugis Junction, and high over Little India.

There were no console errors and no failed requests. Grids: `rev-game-day-*.png`, `rev-game-night-*.png` and `rev-game2.png`.

**Frame rate.** On a quiet machine it was 46 to 60 fps, with 220 to 730 draw calls and 270k to 450k triangles; the lowest was at night over Kampong Glam. A rerun under heavy load from other agents (load average over 100) gave 31 to 56. Under that same load, Marina Bay gave 30 to 31 against rochor's 34 to 35, so the district costs no more than the existing city.
