# The Ship: Marina Bay Sands

A side-view metroidvania in Canvas 2D, desktop only. The SkyPark on top of Marina Bay Sands is a sleeping ship that somebody built a hotel over. Dora, a hotel bellhop, and Enzo, a Keppel shipyard engineer, climb from the Shoppes basement canal up the three towers to wake it. In the last third the ship lifts off, and they cross it in the air to the bow to bring it home.

Route `/the-ship`. Engine [`lib/the-ship-game.ts`](../lib/the-ship-game.ts), rooms and dialogue [`lib/the-ship-world.ts`](../lib/the-ship-world.ts), planner [`lib/the-ship-nav.ts`](../lib/the-ship-nav.ts), asset list [`lib/the-ship-art.ts`](../lib/the-ship-art.ts), sprite anchors [`lib/the-ship-frames.ts`](../lib/the-ship-frames.ts) (generated), drawing [`lib/the-ship-scene.ts`](../lib/the-ship-scene.ts), page [`app/the-ship/page.tsx`](../app/the-ship/page.tsx).

## The peel

Every area exists twice: the **hotel** as built (a glossy architectural render of glass, travertine and brushed steel) and the **ship** underneath (red-oxide primer, navy-grey plate, welds, rivets, hazard stripes, sodium work lamps). Waking an area's system peels the whole area: Enzo starts the bilge pump or throws a tower's breaker, the render tears away across the screen, and every room in that area switches to its ship map. The ship maps open new ladders, cargo rails and doorways, and that is how you go on. The rooms of the hull and bow exist only as ship.

## Areas

| Area | Rooms | New thing | Boss | Gives |
|---|---|---|---|---|
| The Shoppes canal | s1–s4 | Enzo's spanner: valves, hatches, the pump | none | the peel opens a ladder into Tower 1 |
| Tower 1 | t1a–t1e | Dora's suitcase against housekeeping robots | the head housekeeper | trolley key |
| Tower 2 | t2a–t2e | the luggage-trolley rail ride | the window-cleaning crane | gondola harness |
| Tower 3 | t3a–t3e | the window-cleaning gondola | the lift motor | the peel opens a ladder to the SkyPark |
| The SkyPark | p1–p5 | the infinity-pool dive (pool goggles in p2) | the ship's bridge | the master breaker: liftoff |
| The hull | h1–h5, and p1–p5 in the air | Dora's line launcher (in p5 after liftoff) | none | |
| The bow | b1, b2 | everything at once | the anchor winch | the ending |

31 rooms. Each is one fixed 1280×720 screen of 32×18 tiles of 40 px; leaving the screen flips to the next room. Rooms sit on two map grids (the ground and the air); the SkyPark moves from the ground grid to the air grid when the ship lifts off. Five tiffin carriers each add a heart. All five are in ship maps (s1, s3, t1b, t2c, t3d), so you find them on a second pass through a woken area.

## Rules

- **Moving.** Direct control with no momentum: 230 px/s, an instant stop. A jump rises about 136 px (3.4 tiles) with Space held and less on release; 0.1 s coyote time and a 0.12 s jump buffer. Ladders climb at 170 px/s. Thin ledges can be jumped through from below; Down + Space drops through. Deep water needs the goggles: without them you are put back on the last ledge with "too deep"; with them the arrows swim in any direction at 170 px/s and Space at the surface jumps out.
- **Two heroes.** Tab swaps who leads; the other follows your path and can't be hurt. Swapping needs you on the ground, a ladder or in water ("Land first, then swap."). X is the action, in this order: work a machine (valve, hatch, breaker: Enzo only; Dora is told it is Enzo's job), hit a foe in reach, ride a trolley or gondola, fire the line launcher at a mooring ring (Dora only), otherwise swing (Dora's suitcase reaches 54 px, Enzo's spanner 42 px).
- **Rides.** A trolley or gondola carries you to the other end of its rail or cable (330 and 200 px/s); Space jumps off, the arrows step off at the end, and X rides back. An empty one comes to the end nearer you. Without the key or harness, X says who has it.
- **Line launcher.** Reaches a ring within 330 px, zips to it and hangs. From a ring, X reaches the next one in the direction you hold, Space jumps off and Down lets go.
- **Health.** 8 hearts with Assist (5 without), plus one per tiffin carrier. A hit knocks you a step back and makes you safe for 1.8 s with Assist (1.2 s without). Foes in a doorway can't hurt you for the first second in a room. Hazards cost a heart and put you back on the last safe ledge; falling off the bottom of the world does the same, free with Assist. At zero you wake at the last bell with full hearts. Kaya toast heals two hearts.
- **Bells** save the game and refill your hearts when you walk past them, and `X` next to one rings it again.
- **Foes.** Housekeeping carts (1 hit, patrol), hull drones (2 hits; the lamp brightens, then they lunge), gulls (1 hit, dive at you from above), mooring-line snakes (2 hits, lunge when you are close). Assist slows them by a quarter and lengthens every wind-up.
- **Bosses** take one hit per opening, then close up again: the housekeeper is dizzy after she charges into a wall; the crane's motor box opens after it slams down; the lift motor's brake opens after three counterweight drops, and only Enzo's spanner works on it; the bridge peers down after its beam sweeps the deck; at the anchor winch, when the anchor bites the deck, Dora knocks the clutch lever and then Enzo turns the brake valve. Assist gives longer openings and slower attacks, and the housekeeper, crane and bridge have 4 hearts instead of 5.
- **Never a silent failure.** Shut hatches, gates and chained trolleys say what they need; a guarded breaker says to beat the boss first; the master breaker warns, on the first X, that there is no going back to the towers until the ending.
- **The next goal** is always on screen, with an arrow at the edge you should leave by.

## Saving

`localStorage` key `the-ship-v1` (settings in `the-ship-settings-v1`): room, bell, leader, woken areas, abilities, beaten bosses, opened hatches and valves, hearts, rooms seen, play time and settings. Continue puts you at the last bell. After the ending, Keep exploring puts the ship back on its towers and every room is open again.

## Art

Everything visible is painted with Codex from sources in `arcade-protos/the-ship` (prompts in `p/`, the generator `gen.sh`) and cut to webp by `tools/cut.py`: hero strips of an anchor pose plus up to four poses each, aligned by the feet and scaled by the anchor, foe and boss strips, prop sheets, platform pieces (left cap, tileable middle, right cap), seamless textures, one hotel and one ship background per area, and three cutscenes. `tests/the-ship.mjs` fails while any file in `allAssets()` is missing, and the scene draws a magenta box in its place.

## Tests

- `npm run test:the-ship`: the rules (movement, ladders, ledges, water, rides, the line launcher, the peel, machine hints, saving, falls and KOs, every boss's weak state), a reachability sweep of every room in both states with the abilities you would have there, using the engine's own physics (the only unreachable legs are an explicit list of gates and one-way drops), and the painted-file check. Then a quick bot run.
- `npm run bot:the-ship`: a bot that plays the whole game from a new save through the input API, with a 200 ms reaction delay and key jitter, on three seeds with Assist on and one with it off. It plans moves with `lib/the-ship-nav.ts`, a search over the same physics step the game uses.
- `npm run test:e2e:the-ship`: Chromium, muted, against a running dev server; every menu button, every player action, readable text on every overlay, and a screenshot of every room in both states.
