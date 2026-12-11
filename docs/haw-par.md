# Haw Par Afterhours

Game 132, at `/haw-par`. A side-view metroidvania in Canvas 2D, set in Haw Par Villa in Singapore after closing time. The painted concrete statues wake up, and Ah Ma's soul has wandered down the Ten Courts of Hell. Dora and Enzo go down after her and must reach her before she drinks Meng Po's tea of forgetting at Court 10. The game is family friendly: the courts are dioramas and the judges are stern but fair, with no gore and no torture shown.

The game is for desktop only. On a phone the page still loads without sideways scrolling, but there are no touch controls.

## How it plays

- **Two heroes, one at a time.** You lead one hero and the other follows your path. `Tab` (or `Q`) swaps them. Dora's action (`X` or `J`) **knocks** paint loose, which stuns a waking statue for a few seconds. Enzo's action **paints** a stunned statue still, so it freezes into a solid platform you can stand and jump on. Knocking a statue that is already stunned slides it about three tiles along the floor, which is how you move one onto a floor mark. A dizzy statue that ends a slide or a charge within about one and a half tiles of an unfinished mark is pulled onto its middle, and **the mark holds it dizzy** (a glowing gold ring at its feet, the mark pulsing) until Enzo paints it, so the puzzle is the idea, not the timing. A statue painted with any part of it on a mark settles onto the mark. Enzo's paint reaches about one and a half times as far as Dora's knock and turns him to the statue. A frozen statue stays frozen until you knock it again or leave the room. Statues hold still for a moment when you enter a room and when a dialog closes. A stunned statue shows circling stars and flashes when it is hit. A walking statue that gets close first winds up for about a third of a second (it shakes and a red `!` shows over its head), then lunges; a knock during the wind-up lands first. Only the lunge, or a charge, costs a heart. A statue that hits you costs one heart, gives you two seconds of mercy, and stops for a moment before it walks on. The follower keeps a step back and never stands on or inside the hero you lead. It only ever stops where the lead stood on the ground (never in mid-air; when she drops off a ledge and stops, it comes down beside her), is drawn behind the statues and the painted steps, and cannot be hurt. If a swap catches the follower in mid-air, the two trade places on the ground instead, so a swap is never a free climb. The mercy blink after a hit carries over a swap.
- **The knock.** `X` turns Dora to the nearest statue in reach and knocks it without stopping her run. A lively statue comes first, then a dizzy one, then a painted step, so a knock beside a step never cracks it by mistake; Enzo's paint goes to a dizzy statue first. The knock reaches about two body lengths, well past the distance at which a statue's touch hurts, and a faint dashed arc in front of Dora shows that reach whenever a statue is in it. `X` never roots her in place. A knock always restarts the stun, so knocking a dizzy statue never wakes it. A stunned statue's stars are its timer: they shrink as it runs down and blink faster and faster just before it wakes.
- **Chargers.** Ox-Head (and the painted tiger) stamp in place for a moment, which is the tell, then charge in a straight line. A charge that ends (at a wall, at the end of his walk, after he runs a few steps past you, or after he lands a blow) leaves him dazed, which is the same as a stun. A knock during the charge stuns him too. A dizzy statue knocked along the floor near a gold mark is pulled onto it and held there. In the Hall of the Mirror the mark is four tiles wide and the left end of Ox-Head's walk is on it, so a charge toward the shrine ends with him dazed on the mark. Enzo says so if a statue is painted off the mark while a mark in the room is still to do.
- **Doorways and the follower.** No statue patrols within about three tiles of a doorway, and a judge's summoned statues appear clear of the doors too. The follower always comes through a door with the lead, just behind her (on the ladder when they climb in), and walks her path one point at a time: it never teleports or floats.
- **Ladders and steps.** Painted statues are solid: walking into one says, once, that it is a step to jump on. Coming down just under the top corner of a wall you are pushing into lifts you onto it. A ladder grabs from about half a tile either side, and the ladder hint only shows where `↑` or `↓` would really grab. Coyote time is a little longer, and a jump that just clips the top corner of a painted step is set down on it.
- **The knock shows itself.** Every `X` swings a visible arc out to Dora's reach: bright when it lands, grey with "miss" when there was nothing there. A charger never charges in the first couple of seconds after you come into a room.
- **Words on screen.** Dialogue and hints sit in a compact panel along the top, just under the objective, so the floor stays clear. Entering a room with a mark puzzle (the First Court, the Hall of the Mirror, the Second Court) shows that room's rule, and the Dark Gap says straight away that its ledges need the lantern. A room's rule or hint always takes the place of a soul's flavour line; each soul speaks once, and its line does not follow you into the next room. An open gate shows a gold EXIT arrow through it. The objective names the First Court's and the Hall of the Mirror's own puzzles until they are solved. The souls in the queue are named when they speak. The map names the room you are in, and any visited room you hover over. Statues reset when you re-enter a room, and their positions are never saved.
- **Floor marks and gates.** Some gates open when a frozen statue stands on the painted mark. A dashed red line on the floor runs from each mark to its gate and turns gold once the gate is open. Bumping a locked gate always shows a caption saying what it needs.
- **One new verb per area.** Each area wakes one friendly statue, and each friend teaches one move:

| Area | Rooms | New move | Keys |
|---|---|---|---|
| The Park | p1–p5 | Dora knocks waking statues | `X` |
| Courts 1–2 | c1a–c2b, b1 | Enzo paints stunned statues into platforms | `Tab`, then `X` |
| Courts 3–4 | c3a–c4b, b2 | The Lantern Boy's lantern: lights the hidden ledges in dark rooms | `↑` standing still raises it further |
| The Mural | m1–m5 | The crane's double jump, at first only inside the mural | `Space` in the air |
| Courts 5–6 | c5a–c6b, b3 | The tiger's pounce: a long, low leap. Paw prints mark the take-off spots | `↓` + `Space` |
| Courts 7–8 | c7a–c8b, b4 | The Monkey King's staff vault, about twice the height of a jump. Staff sockets mark where you need it. After the Eighth King, the crane's double jump also works outside the mural | `↑` + `Space` |
| Courts 9–10 | c9a–c10b, b5 | The White Snake's slither: through low cracks | walk into a crack, or hold `↓` |

- **The mural.** A long painted mural is the game's second map layer and its fast travel. Mural doors in the park (room p4) and in Courts 4, 5 and 8 all lead into the same painting. You first step in from Court 4. Some doors are sealed from the outside and open only once you reach them from inside the painting. After that, the door stays open as a shortcut. Inside, the world is flat painted, and Dora and Enzo become flat painted versions of themselves.
- **After a judge.** Beating a judge fills your hearts, clears every shot and sends his summoned guards away (a guard he left painted stays a step and never wakes). His court keeps a permanent ladder up to the way on (the Second, Sixth and Tenth Kings' courts; the Fourth's already has one, and the Eighth's exits are on the floor), so the way back and forth never depends on statues only he summoned. There is a shrine just past the Second King, in the Lantern Boy's room. The seal stamp's landing ring is wide, red, pulsing and marked with a `!` for a second and a half before it lands, his guards carry a warm glow so they show in a dark doorway, and a beaten judge steps aside from the door he opened.
- **Five judges.** The Kings of the Second, Fourth, Sixth, Eighth and Tenth Courts sit at their benches and throw what is on their desks: seal stamps (a red ring shows where each will land), stone tablets, abacus beads and sweeps of ink. Each judge needs three clean hits, and each fight uses the move from its area. A beaten judge relents and lets you pass.
- **Ah Ma.** Behind the Tenth King, at Meng Po's tea stall, you find Ah Ma. Walk up to her to finish the game. The ending card shows your time, how many times you were knocked flat, and how many of the ten keepsakes you found.
- **Keepsakes.** Ten of Ah Ma's things lie along the way, such as her jade bangle, her tingkat and her kopi cup. They are optional. Each one opens a short memory.
- **Shrines.** Each shrine has a red SAVE plaque. Walking past one lights it: joss flames leap up, a toast says it saved, and the plaque turns to SAVED. When you are knocked flat, you go back to the last shrine you lit with full hearts, and the Knocked flat card names its room. The park has one at the Ticket Gate and one at the Mural Wall, and the First Court has its own.
- **Hearts.** One hit or one fall costs one heart and greys one icon. A fall straight after a hit is not charged again.
- **Assist** is on by default. It gives 8 hearts instead of 5 and gentler judges, and a fall into a pit puts you back on the last ledge you stood on, not at the doorway. Turn it off in Settings.
- **The next goal is always on screen** in the pill at the top. Pause (`Esc`) shows it too, along with the map. In every menu the arrow keys move between the buttons (and never scroll the page), and Enter or Space with no button picked presses the main one. The map labels each room you have visited, has its legend inline, and shows the mural's map only once you have been inside it.

## Controls

Arrows or `WASD` move; `Space` or `K` jumps; `X` or `J` acts (Dora knocks, Enzo paints); `Tab` or `Q` swaps heroes; `↑` or `W` climbs ladders; `Esc` pauses. A gamepad also works: the left stick or D-pad moves, A jumps, X or B acts, Y or the left shoulder button swaps, and Start pauses.

## Saving

Progress is saved in `localStorage` under `haw-par-v1`. The save holds the shrine you last lit, your abilities, flags (beaten judges, opened gates and mural doors), keepsakes, the rooms you have visited, your time and how many times you were knocked flat, and the Assist and Sound settings. A save that is missing, broken or from another version is ignored, and the game starts fresh.

## Code

- `lib/haw-par-types.ts`: the shared types (rooms, entities, abilities, the save).
- `lib/haw-par-phys.ts`: the tile physics for the hero body: running, jumping, ladders, one-way ledges, the pounce, the vault, the double jump and the low slither body.
- `lib/haw-par-world.ts`: the 36 rooms as 30×20 character grids, the areas, the judges, the keepsakes and all the dialogue lines tied to rooms.
- `lib/haw-par-plan.ts`: a movement planner that uses the real physics. The connectivity tests and the bot both use it.
- `lib/haw-par-game.ts`: the deterministic engine. It covers input, both heroes and the follower, statues (walk, stun, frozen), gates and marks, the lantern light, the mural, the judges and their shots, dialogue, goals, captions, hearts, being knocked flat, and the save format.
- `lib/haw-par-scene.ts`: the Canvas 2D drawing. Each room's still layer (backdrop, rock, painted top edges, ledges, ladders, rebar, water and cracks) is built once and cached; each frame draws the things that move over it, then the dark and the lantern's hard-edged light.
- `lib/haw-par-atlas.ts`: generated sprite-atlas frame rectangles.
- `app/haw-par/page.tsx`: the page. It handles the loop, the keys and gamepad, the HUD, the dialogue, the overlays (title, pause, map, settings, knocked flat, ending) and saving. It exposes `window.__hawpar()` for the browser tests and marks `main[data-ready="true"]` once the art has loaded.
- `app/haw-par/sound.ts`: small WebAudio sound effects.

## Art

The art is painted with Codex image generation; the menu icon was painted with the Antigravity CLI image tool while Codex was out of credit. The look is painted concrete, floodlit from the ground, with hard shadows and no glow or bloom. Every surface you can stand on has one calm painted top edge; busy rockwork stays in the backdrop. The art covers:

- full animation sets for both heroes (idle, run, jump, land, ladder, knock, paint, lantern, read, pounce, vault, slither, double jump, hurt, knocked flat, revive, crouch and cheer) and for their flat mural versions;
- every statue enemy with its walk, stun and frozen poses;
- the five judges, Meng Po, Ah Ma, the waiting souls and the five ability statues;
- the backdrops, tile kits (painted top edges and ledges) and seamless rock textures for each area and the mural;
- the title, intro and ending illustrations;
- the props, the HUD icons, the keepsakes, the judges' thrown objects (seal stamp, stone tablet, abacus bead, ink sweep) and the painted pond water.

Dora wears a red lantern-festival jacket with nothing on her head, and Enzo wears an indigo night-watch coat.

The sources and the prompts are kept outside the repo. The prompts were run with `gen.sh`, `cut.py` cut each sheet into frames and packed the shipped `.webp` atlases in `public/haw-par/`, and `tex.py` made the seamless rock textures.

## Tests

- `npm run test:haw-par` compiles the engine and runs `tests/haw-par.mjs` (movement numbers, every ability, knock and freeze-as-platform, saves, every locked gate explaining itself, paired exits and map connectivity at every stage of progress) and the quick bot.
- `npm run bot:haw-par` plays the whole game from New game to the ending through the engine's real keys, with Assist on and a human-like reaction delay. It prints per-room times, the total time, hearts lost and knock-outs. Add `--quick` for the short run that `npm test` uses.
- `npm run test:e2e:haw-par` (with `npm run dev` running) runs `tests/e2e/haw-par.mjs` in muted Chromium. It presses every player action with its real keys, clicks every button, checks text contrast on every overlay, and checks that the page does not break at phone size. It also holds Right through a doorway into a room intro and checks that the key is let go, and checks that one fall greys one heart icon. `tests/e2e/haw-par-first-rooms.mjs` then plays New game through the First Court, past Ox-Head in the Hall of the Mirror, through the Second Court's two marks and the Queue Hall to the Judge of the Second Court, the way a first-timer would: real keys only, a quarter-second reaction before each decision, and no debug hooks. It fails above 6 hearts lost by Ox-Head, 8 by the judge, or on any knock-out. `npm run test:e2e:haw-par` runs both. `SHOTS=<dir>` saves screenshots.
