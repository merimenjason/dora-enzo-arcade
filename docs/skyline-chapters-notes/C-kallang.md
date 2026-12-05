# C-kallang: chapter 5, Match day (Kallang)

Packet C-kallang, 05-12-2026. Files: `lib/skyline-chapter-kallang.ts`, `lib/skyline-chapter-kallang-scene.ts`, `tests/skyline-ch-kallang.mjs`, `tests/e2e/skyline-ch-kallang.mjs`, and the eight `kallang …` rows in `tests/skyline-chapters-print.mjs`. The chapter stays `ready: false` and out of `LIVE`.

## What was built

Starts standing on Stadium station. Kaki: "Order placed! 1 × match ball. Pickup: National Stadium." Ends with "Order failed." and "Rerouting to: Sentosa." No stage is timed.

| # | Stage | New idea | Help on / help off | How it works |
| --- | --- | --- | --- | --- |
| 5.1 | Basin race | A rival in the race | Rider 12.5 m/s; 14 m/s. Hoop reach 7.5 m; 5.5 m | 8 gold hoops round the Kallang Basin (an ellipse 50 × 36 m round the basin's middle, at 9 and 12 m), anticlockwise from the station side. Kaki's rider flies an outer lane 6 m further out (297 m in all) from beside the start. If it finishes first: "So close! Kaki's rider got there first. Again?" (a fail, not a knock-out). The goal line carries the place tag: "Hoop 3 of 8: beat Kaki's rider · You 2nd" |
| 5.2 | Armoured haulers | Tap U to crack armour (lends `pods`) | 4 haulers; 6 | Haulers (`tag: 'hauler'`, `armour`, `hp 3`) circle slowly over the basin's north at 21 to 23 m and never attack. Blasts clang (`armor`). A rocket cracks the shell and deals 2, so each cracked hauler needs one blast. The line: "Armoured! Face them and tap U for rockets", "Rockets reloading", then "Cracked! Blast it: J" |
| 5.3 | Capsule hop | Land on a moving pad | Capsule pad r 5; r 4 | The marked capsule's roof is a pad (`flyer-capsule`) moved with `g.mover` round the Flyer's hub at r 29.5, 1.4 m/s, starting 50° below level on the rising side. It hangs 6.5 m off the wheel's north face so a hero standing on it is clear of the rim and the legs. Landing on it puts the engineer aboard (`carrying`); landing on the Flyer terminal roof (`flyer`) drops them off |
| 5.4 | Boss: the roof-crawler | Get in while the gap is open | Open 8 s, 10 hits, spray every 4.5 s with a 1.8 s warning; open 5 s, 18 hits, every 3 s with a 1.2 s warning | The roof opens 6 s in, then every 20 s. The crawler (`tag: 'crawler'`, `boss: true`) clings under the roof 9 m off the middle. It can be hurt only while the roof is open and the hero is inside the bowl or in the gap; otherwise it wears `shell` (blasts deflect). While the roof is shut, a hero inside gets a red column at their spot (`windup` / `strike` with `a: 'slam'`), radius 5. Phase changes at 2/3 and 1/3 give a 1.5 s safe pause. A knock-out reads "The roof-crawler sprayed you out of the sky." |

### The stadium's roof (read this, packet I)

The city's National Stadium is a solid `dome`, and a chapter can only add solids, not take them away. So in stage 5.4 only, the rules swap that dome for a hollow `shell` (rx 40, ry 26, rz 40, t 1.2) on **this game's own copy** of `ChapterGame.baseSolids`. The shell's `hole` is the gap: 13 m while open, sliding shut over 1 s. The swap is undone at the start of any other stage and on the win. It reaches a private field by a cast (`(g as unknown as { baseSolids }).baseSolids`); nothing outside the game is touched, and the shell's extent never changes, so the solids grid stays valid. A cleaner hook would be a `ChapterRules.replaces?(g, n): Map<Shape, Shape>` in P0's kit. If someone adds it, the swap moves there.

## Numbers

Human-delay bots, five seeds each, every run won. Stage seconds (race / haulers / capsule / boss):

- casual, help on: 17 / 4 / 6 / 14 to 27
- casual, help off: 18 / 5 to 14 / 6 / 48
- steady, help on: 17 / 4 / 6 / 13
- steady, help off: 18 / 5 / 6 / 30

The rider has 217 m of its 297 m done when the casual bot finishes (help on) and 248 m (help off).

The first-timer model (screen only, 12, 20 or 28 ticks late, no boost, turn easing, a pad misjudged by up to 2 m) cleared every idea first try in 100 of 100 runs, help on and off. Average seconds: race 18 and 18, haulers 4 and 5, capsule 6 and 6, boss 23 and 48.

A player who never dodges (`RECKLESS`) beats the crawler with help on (5 of 5). With help off it is knocked out (5 of 5).

## Art: placeholders to swap (K1)

`lib/skyline-chapter-kallang-scene.ts` asks `ctx.model()` for these nodes and draws a placeholder when one is missing:

- `kaki`: an orange food-bag box with a screen face and four rotors;
- `rig-crawler`: an orange slab with six legs;
- `match-ball-crate`: a crate with a ball on it.

When K1's GLBs load under those names, they are used as they are. Also drawn, and staying: the hoops, the rider (Kaki's placeholder, a name tag "Kaki Rider · Zoom", a trail), the lock brackets, the capsule with its teal landing ring and the waving engineer, the gold gap ring with its draining bulbs, the two sliding roof panels and the red spray column. After the win, Kaki rises out of the cab and zooms off south.

The stadium GLB still shows a closed roof. Packet S or I may want to hide the roof's middle while the gap is open. Inside the bowl, the camera sits inside the stadium mesh.

## For other packets

- **U (page):** the e2e (`tests/e2e/skyline-ch-kallang.mjs`, 66 checks, muted) starts the chapter with U's `window.__skyline().playChapter(5)`. It flies into each beacon with W and checks each stage card's "New:" line. It also checks the Lent badge on the rockets, the crawler meter and the results card, and runs the 4.5:1 contrast check on every card. It imports `/lib/skyline-chapter-kallang.ts` from the dev server only to read the chapter's places. The chapter raises `meter` events (`haulers`, `crawler`), Kaki `toast`s, `lend` (pods), `catch`, `deliver`, `phase` and `windup`/`strike` (`a: 'slam'`). The results card counts the 8 hoops as "rings".
- **S (scene):** the drawer is not wired yet (`drawerFor` is never called), so the e2e cannot see it. It was typechecked only.
- **I:** add `kallang` to `LIVE` when ready. The fingerprint rows are in `tests/skyline-chapters-print.mjs`.
- **S and U:** a hoop pass raises a toast ("Hoop 3 of 8"), not a `ring` event: today the scene and page read `ring` as chapter 1's `RINGS[n - 1]`, and the scene throws when `n` is past the end. A chapter-neutral ring event (with its position) would let the hoops spark and chime.
