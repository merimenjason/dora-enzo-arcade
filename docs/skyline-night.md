# Skyline Guardians: Marina Bay Lights

Round 7 (05-12-2026, branch `claude/skyline-night`). Free Flight gets a fourth sky, **Night**, picked on the log's sky picker (L). The city lights up, and every three minutes or so Marina Bay puts on a fireworks show that SwarmCo tries to hijack. Clearing the show pays stars and, the first time, the **Marina lights** paint job in the Workshop.

The same branch also fixes the story's stage 4 worker catch (see the Fixed entry in `CHANGELOG.md` for 05-12-2026 and `tests/skyline-catch.mjs`).

## Decisions

- **Free Flight only, night only.** The show runs only when `save.sky === 'night'`, on its own seeded stream (`nr`, seeded from the visit's seed), so a day flight and the story are unchanged. The story fingerprint (`tests/skyline-print.mjs`) changed only for the stage 4 catch fix.
- **One new thing per step.** The show is a fixed sequence, and each step has a single verb the player already knows: fly to the bay, blast (J), fly through hoops (W), then watch. The marker always points at the current step.
- **Nothing is lost for good.** A barge left alone is lost and the show goes on. A hoop not flown is skipped after 20 s. The finale and the photo always come. The first finished show counts for the paint job even if nothing was saved.
- **The chase camera stays fixed.** The one exception is the photo: for 3 s the camera holds in front of the hero, looking back past them at the bay, and the HUD fades. Controls do nothing while it holds (the engine feeds no input and the hero poses), then the chase camera comes back.
- **Desktop only**, like the rest of the game.

## The show

Data and numbers are in `lib/skyline-night.ts` (`SHOW`, `BARGES`, `TRAIL`, `SHOW_AT`). The rules are in `FreeFlight.tickShow` and its helpers in `lib/skyline-free.ts`.

| Step | What happens | Ends |
| --- | --- | --- |
| Wait | Night falls; the first show is 20 s away, then every 3 minutes after a show ends. No rescue call starts in the 30 s before a show. | Time |
| Call | Pop "Fireworks over Marina Bay", the HUD show panel, and the marker to the bay. | The hero is within 110 m of the bay (after at least 4 s), or 45 s pass |
| Barges | SwarmCo hijackers fly to the three launch barges (Esplanade, Helix, Merlion): 2 per barge with help on, 3 with help off, 2 hits each. Once a hijacker settles on its barge, that barge's meter fills (50 s with help on, 35 s off). Blast the hijackers off with J. | Every barge is saved or lost |
| Light trail | Seven hoops of light circle the bay, each lit by a burst. Fly through each one; the next is bright and the one after is faint. A hoop not flown is skipped after 20 s. | The last hoop |
| Finale | The saved barges fire a 6 s barrage, ending on a big burst that frames the skyline. The marker says "face the bay and watch the sky". | 6 s |
| Photo | The camera holds for 3 s in front of the hero, who waves (`sk-photo` clip), and the HUD fades. | 3 s |

**Stars:** 2 for each saved barge, 1 for each hoop and 3 for saving every barge, so 16 at most (`SHOW_MAX`). Each barge and hoop pays as it comes, so the star counter climbs through the show; the bonus comes at the end, followed by 20 s with no new call so the end lands. The first finished show unlocks **Marina lights** (`PAINTS` in `lib/skyline-suits.ts`, `show: true`), which opens on `FreeSave.shows > 0`, not on stars. Turning the sky back to day ends a show quietly.

## Art

All new art was painted with Codex (`art/skyline_night_paint.sh`), then cut and packed by `art/skyline_night_tex.py` into `public/art/skyline/night/`: the night sky, a night painting and a lit-window emissive map for each of 15 facades, eight burst sprites, the shell, flash, lamp, reflection, spark, hoop, smoke and star cards, the barge deck, and the Marina lights suit textures and icon in `public/art/skyline/suit/`. The photo pose is its own clip, `sk-photo` (a wave with one paw and a bob), in `public/art/skyline/night/clips-<hero>.glb`, built by `art/blender/skyline_suit_clips.py` with `SKYLINE_CLIPS=sk-photo`.

## Scene

`lib/skyline-night-scene.ts` (`NightScene`) draws the night:

- **Windows.** Each facade material swaps to its night painting, and its lit-window map is added as emissive, so the windows glow.
- **Lights.** One instanced mesh of camera-facing glow cards for every light: lamps along the promenades, the MBS SkyPark rim, the Helix, the Supertrees, the Flyer rim, and floodlights on the Merlion. A second instanced mesh draws their reflections on the bay.
- **The show.** The three barges, the hoops, and a pool of 18 burst slots (shell trail, flash, burst sprite and a glow on the water). Each burst tints the sky light for a moment.
- **The heroes.** A soft lamp rides between the camera and the hero, so Dora's cream fur and Enzo's grey read against the dark city.

The page (`app/skyline/page.tsx`) adds the show panel with the three barge meters, the pops, and the `sg-photo` fade. The sound (`app/skyline/sound.ts`) adds a night ambience (a hush and crickets), a whistle then a boom and crackle for each burst, a crowd cheering the call, each saved barge, the trail and the finale, and a camera shutter for the photo.

## Frame rate

Measured on 06-12-2026 with all ten districts switched on, in muted Chromium on an Apple-silicon Mac (Metal, 1280x720), flying and turning in each district by day and at night the way `tests/e2e/skyline-night.mjs` does (it checks the night column at the spots in its `DIST`):

| Where | Day fps | Day draw calls | Day triangles | Night fps | Night draw calls | Night triangles |
| --- | --- | --- | --- | --- | --- | --- |
| Marina Bay | 60.0 | 555 | 491,359 | 60.0 | 559 | 492,237 |
| Singapore River | 60.0 | 683 | 434,923 | 59.0 | 741 | 443,033 |
| Chinatown | 60.0 | 850 | 533,863 | 60.0 | 868 | 536,131 |
| Kallang | 60.0 | 328 | 322,989 | 60.0 | 330 | 324,975 |
| Gardens by the Bay | 60.0 | 419 | 390,447 | 60.0 | 416 | 392,355 |
| Sentosa | 60.0 | 544 | 406,315 | 60.0 | 576 | 409,303 |
| Orchard Road | 60.0 | 574 | 394,025 | 60.0 | 601 | 405,759 |
| Little India & Kampong Glam | 60.0 | 396 | 327,115 | 60.0 | 398 | 329,101 |
| East Coast Park | 60.0 | 371 | 327,278 | 60.0 | 373 | 329,264 |
| Jewel Changi | 60.0 | 164 | 285,525 | 60.0 | 166 | 287,511 |

The draw calls are higher than in the five-district table this replaces (Chinatown drew 507 at night then); the extra calls have not been traced to one source yet. On a heavily loaded machine (load average over 20) the Chinatown check in `tests/e2e/skyline-suits.mjs` read 33 to 38 fps; on a quiet one every district holds 60.

## Tests

- `tests/skyline-night.mjs` (in `npm test` and `npm run test:skyline`): no show by day, each step in turn for an idle hero, barges lost when left alone, skipped hoops, the finale and the photo (the hero holds still and poses), the stars and the paint unlock, the sky turned to day, the same seed giving the same show, and the human-delay bots (casual and steady, help on and off, three seeds each) clearing the whole show for 16 stars in about 61 to 66 s. A slow player with half-second reactions still saves at least two barges.
- `tests/skyline-models.mjs` checks the `sk-photo` clips start from each hero's rest pose and move the arms.
- `tests/e2e/skyline-night.mjs` (in `npm run test:e2e:skyline`) plays it in a muted browser: Night on the sky picker, the announcement, blasting the hijackers off the barges with J, the trail with W, the finale, the photo (the camera held, the HUD faded), the stars, the paint job unlocked and worn by both heroes in the Workshop, readable text at every step, and the frame rate above.

## Blind play

Two first-timer agents were given only the URL and "play this game; try the night sky", in muted Chromium with keys and screenshots only.

- The first one tripped over:
  - the Night hint, which showed only in the opening banner;
  - a long call label that pushed the banner over the show panel;
  - barge stars that did not appear in the counter until the show ended.
  
  Fixes: the start card now mentions Night, the labels are shorter, and stars pay as each barge and hoop is earned. (Its run was also cut short when the dev server hot-reloaded mid-show.)
- The second one found Night from the start card and finished the show.
  - It tripped over a long toast covering the barge panel, the last trail hoop saying "Finish!", and a new call arriving seconds after the photo.
  - Fixes: a shorter toast, "Hoop 7 of 7 +1 ★", the 20 s quiet spell, and a line in the log counting the night shows finished and pointing at the Marina lights paint job in the Workshop.
  - Still open: the trail's rainbow hoops can be confused with the time trials' gold start hoops, which stay on screen during the show.
