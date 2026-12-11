# Takraw

Built 09-12-2026. Route `/takraw`, game 130. Action sepak takraw, three a side, at Toa Payoh CC under the floodlights, seen from behind our baseline like a tennis broadcast. Keyboard or gamepad, for desktop.

Ported from a plain-HTML prototype (one `game.js`, `data.js`, `style.css` and `img/`). The engine is that prototype's simulation moved line for line into a closure, with `Math.random` replaced by a seeded mulberry32. Every timing, number and piece of AI is unchanged. Two later additions (09-12-2026: the extra poses and the stats sheet) only pick pictures and count events, never draw from the random stream; the point logs for three seeds a club still match the port's byte for byte. A differential run is described under **Tests**: one shared random stream drove the prototype in Chromium and the port in Node, and both gave identical point logs for all seven clubs.

## Rules

- Each side has three players and up to three touches: receive, set, then spike or kick over. We control one of Dora (spiker, at the net), Enzo (setter) and the chosen teammate (back), and control passes to whoever the ball is coming to.
- **No timing.** Takraw is a reaction game: when a ball is coming to us, a white ring marks where it lands. A player standing in the ring when it arrives plays it by themselves (`arrive` in the engine). Changed on 09-12-2026; before that, a gold ring shrank onto the white one and every kick was a timed Space press.
  - Reach (the white ring) is 0.66 m, 0.72 m with assist, plus 0.1 m and 0.15 m a knee-guard level on digs.
  - The middle of the ring is the perfect spot (`PERF_R`, 0.2 m; 0.24 m with assist, 0.04 m more a tape level, bigger on digs with knee guards or Mochi). It fills gold while the player stands in it, and a touch there is perfect.
  - Outside the ring is a miss, named "Just outside the ring" (within 0.9 m of it) or "Too far from the ring".
  - In the last 0.35 s (`PLANT`), a player already in the ring plants their feet: the arrows aim and no longer move them.
- **Space** is for three things only:
  - **The spike call.** While Enzo's set is in the air, press Space at any time; the arrow held then, or tapped within 0.35 s either side of the press (`AIM_LATCH`), aims (← or → for a corner, ↓ for a soft drop, ↑ deep). Once Dora is in the ring after the call, her feet stay put. Without a call she plays a safe kick over, a free ball for the rivals.
  - **The block**, below.
  - **The toss.** On our serve, Space tosses and the serve plays itself, aimed like the spike: by the arrow held or tapped with the press, else the one held as it lands. If nobody presses for 4 s, Enzo tosses anyway and the serve is a soft lob (a free ball). A serve is perfect 55% of the time with Tupai and 35% with anyone else.
- On our set (the second touch), press ↑ for a **high set** or ↓ for a **quick set** once the setter's feet are planted (the first six sets of a match prompt it on screen); nothing pressed, or an arrow held from running in, is the normal set. `SETS` holds the numbers: the time to Dora's spike (1.05 s normal, 1.45 s high, 0.75 s quick), the ball's peak, and multipliers on the blockers' read (high 1.25, quick 0.45), their stuff (quick 0.8) and their dig odds against the spike (high 0.8). The first set of each match puts the choice in the ticker. Only an arrow pressed after the feet plant counts, so a casual bot that just plays (holding arrows only to run) picks the normal set every time. (With the timed kick it picked a non-normal set 5 times in about 1,690 sets.) Bots that always set high or always quick both still beat the first six clubs: quick set did best against the Macaques and Pangolins (21–6.9 and 21–4.9, against 21–9.3 and 21–9.0 with the normal set) and worst against the Otters and Mousedeer; high set did best against the Pangolins (21–7.0) and was worse elsewhere for a bot that never needs the extra time.
- **Gamepad**: any standard-mapping pad. `padCodes` in the engine turns it into keys: the left stick (past half-way) or the D-pad are the arrows, A is Space, B is Back and Start is Esc. The page polls it every frame and sends each change through the keyboard's own handlers, so aiming, the spike call, soft drops and set choice work the same way. On a menu, dialogue, result or pause screen, the stick moves the focus between buttons, A presses the focused one and B presses Back, Skip or Menu.
- When the rivals set up a spike, a red lane lights up. Move Dora into it and press Space once the lane by the net turns gold to block: it turns gold 0.5 s before the kick (`BLOCK_EARLY`), and a press from then until 0.15 s after it (0.19 s with assist) counts, so it is a reaction, not a timed press. Dora must be within 0.4 m of the lane (wider with Kopi or Ah Boon); the press lunges her up to 0.25 m toward it. Some clubs fake the lane or switch it late, and a fake is called out ("A fake! Wait for the lane to move").
- Each perfect kick fills the Sepak meter. A full meter (5) turns Dora's next spike into the Gunting scissor kick, which is far harder to return.
- A match goes to 21. The team that scores serves, you must win by two, and the cap is 25. We serve first: Enzo tosses when you press Space and the back player serves.
- Coins:
  - 2 for each of our points;
  - a win adds 10 in a quick match, 25 in the story's first season or 35 in season two;
  - a loss adds 5.

## Modes

- **Night league** (story): seven clubs, one a week. Each week opens when the one before is beaten. There is dialogue before the match (the twist is on its last line) and after a win or loss, and beating the Bangkok Tokay Geckos the first time plays the finale.
  - Monitors: a wall at the net.
  - Otters: two hitters.
  - Macaques: fake lanes.
  - Hornbills: steep serves and headers.
  - Mousedeer: late lane switches.
  - Pangolins: dig everything.
  - Geckos: the final.

  **Season two** opens once the Geckos are beaten, and the league screen then shows it first. The same seven clubs come back one a week, sharper, each mixing tricks season one already taught; no new rules. `SEASON2` in `lib/takraw-data.ts` builds them from `CLUBS` with an id ending in `2`, so wins and bests are kept apart, and `chapterOpen` walks one ladder over both seasons (`ALL_CLUBS`). Old saves load unchanged.
  - Monitors: the wall, and now they dig the corners too.
  - Otters: two hitters and fake lanes.
  - Macaques: more fakes, and the lane can switch again.
  - Hornbills: steep serves, and either bird can head it.
  - Mousedeer: faster, with more soft drops.
  - Pangolins: dig everything and wall the middle.
  - Geckos: the rematch, with stickier blocks, more fakes and fewer errors.
- **Training with Cikgu Salleh**: six drills of three passes each (receive, run to it, spike, aim, block, serve). Finishing all six by playing them pays 15 coins once. Skipping gives nothing.
- **Quick match**: any club, at any time.

## Coach's challenges

Every story week, in both seasons, has an optional challenge from Cikgu Salleh (`CHALLENGES` in `lib/takraw-data.ts`). It is shown under the club's twist on the last line of the week's intro and in the ticker about five seconds into the match, and the ticker cheers once it is reached mid-match (except for win-by challenges). A Coach row on the scorebug counts progress all match, so it is there even if the intro was skipped. The match (win, coins, star, bests) is saved at the final point, before the replay, so closing the page then loses nothing. It counts only when you win the week. The first time, it pays a bonus (15 coins, 20 in season two) and a star, saved in `stars` and shown beside the week in the league list. The result screen shows the challenge and how far you got. Quick matches have none.

Each challenge counts one thing the match records: a stats-sheet number (soft drops, stuff blocks, aces, Gunting kicks, the longest rally, perfect touches), a set kind (quick or high sets) or the winning margin. Season one: Monitors 3 soft drops, Otters 3 stuff blocks, Macaques win by 12, Hornbills 8 aces, Mousedeer 2 Gunting kicks, Pangolins a 20-touch rally, Geckos 28 perfect touches. Season two: Monitors 5 quick sets, Otters 4 stuff blocks, Macaques 26 perfect touches, Hornbills 5 high sets, Mousedeer 3 Gunting kicks, Pangolins 4 soft drops, Geckos win by 6. The numbers were set so the casual bot (which never plays soft drops or set choices) completes each of the others in a third to two thirds of its wins.

## Kit and teammates

- **Shoes**:
  - Bata (free);
  - Asics (30 coins), which must be bought before Mizuno;
  - Mizuno (70 coins).

  Better shoes run faster and jump higher. Shoes bought once can be worn again for free.
- **Upgrades**, three levels each:
  - McDavid knee guards (15/30/50): bigger perfect spot and reach on digs;
  - Mueller ankle tape (10/25/45): bigger perfect spot;
  - Marathon competition ball (20/40/70): faster spikes and a quicker meter;
  - Under Armour compression sleeves (15/35/60): Dora's block reaches 0.12 m wider a level;
  - 100PLUS isotonic drink (12/30/55): the Sepak meter starts each match at 0.6 a level (of 5).

  Sleeves and 100PLUS were added on 09-12-2026; saves from before load with both at level 0.
- **End-game kit** opens once the night league is won (the Geckos beaten, `proOpen()`):
  - **Pro levels 4 and 5** for every upgrade above, marked red on the level bar. Each continues the same per-level step: knee guards (70/100), ankle tape (60/90), competition ball (80/120), sleeves (70/110), 100PLUS (65/95).
  - **Tiger Balm Red** (30/60/90): while the other team leads, every perfect spot is 10% bigger a level.
  - **MILO tin** (40/70/100): after a Gunting the Sepak meter keeps 0.8 a level instead of emptying.
  - **Nike headband** (30/55/85): +7% a level to the chance a serve comes off perfect.

  Before the final, the three new items show greyed out with "Opens when you win the night league", and the five upgrades stop at level 3. Saves from before load with all of it at 0.
- **Teammates**:
  - Tupai: sharp serves;
  - Kopi: wider block;
  - Mochi: bigger perfect spot on digs;
  - Lulu: sets land on Dora's spot;
  - Ah Boon the capybara: wider block, but a slightly slower team.

  A swap during a match waits for the next rally.
- **Teammate training** opens with the end-game kit: three levels a teammate (30/60/90, `TRAIN_COSTS`), shown as a Train button under each teammate. Training only helps while that teammate is on court, and each level strengthens their own perk:
  - Tupai: +5% perfect serves, and perfect serves 4% harder to return;
  - Kopi: Dora's block 0.1 m wider;
  - Mochi: the dig perfect spot 10% bigger;
  - Lulu: Enzo's sets miss Dora's spot less (the error falls from 0.3 to 0.09 of normal);
  - Ah Boon: the block 0.08 m wider, and the team 3% less slow.

  Everything end-game together costs 2,320 coins; season two pays 35 a win plus its challenges, so finishing it takes season two and some quick matches or replays.
- **Settings**: assist, sound, replays, and Reset. Reset needs a second click, and it erases progress and kit but not settings.

## Poses

Each of the 14 sprite sets (Dora, Enzo, five teammates, seven clubs) has 15 poses, listed in `POSES`: `ready`, a four-frame run (`run1` to `run4`, a frame every 0.3 m), `kick` (receive), `serve`, `set` (the second touch), `land` (0.16 s after any jump), `spike`, `block`, `dig`, `cheer`, `sad` and `head` (the header clubs use it for sets and steep serves). Enzo also has `feed` (holding the ball) and `toss`, for the ball he tosses to our server (`EXTRA_POSES`); unlike every other pose of ours they are painted from the front, so he faces the server behind him, as a real feeder does. They were painted by Codex as strips with the ready pose first, which sets the scale (420 px tall) and is then dropped. `tests/takraw.mjs` checks every file exists and that a bot match shows every new pose on both sides.

## The crowd

Six neighbours watch from behind the far baseline (`CROWD`, in the order they first turn up): the void deck cat, an auntie with her kopi, an uncle in a singlet, twin kids with a cardboard heart, a grandma with a paper fan and a delivery rider. The auntie and the grandma sit on the painted orange chairs; `SPOTS` in the scene places each one in canvas pixels. The cat lives there, so it alone watches the drills. In the night league the crowd grows by one a week, from the cat and the auntie in week 1 to all six from week 5; quick matches and season two get everyone.

`crowd()` in the engine gives the count and the mood: `cheer` for 1.8 s after our point, `groan` after theirs, else `watch`. After the last point of a match they keep the mood through the result screen; a new match starts calm. Each spectator has a `lag` before reacting (the cat takes 0.55 s), and cheering ones bounce. The mood uses no dice, so the bots and replays are unchanged. Each has three poses (`CROWD_POSES`: `watch`, `cheer`, `groan`), painted as one strip, by Antigravity (Gemini) for five of them and Codex for the auntie, and cut with the watch pose 240 px tall.

## Match stats

`G.st` counts our touches, perfect touches, digs and missed kicks, our winning shots by kind (kills, soft drops, aces, stuff blocks, Gunting) and the longest rally, in touches by both sides, blocks included. The result screen shows them beside the club's bests from the save (`bests`, per club: winning margin, longest rally, perfect touches), and the `result` event names the bests a match improved. The first match against a club sets the bests without calling them new. `bests` was added to `takraw-save-1` without bumping the key: `parseSave` validates it field by field (unknown clubs dropped, numbers clamped), older saves load with no bests, and Reset clears them.

Points earn a slow-motion replay, unless replays are off or the system asks for reduced motion. `replayOf` in the engine picks it, first match wins: a perfect dig of their spike in the last 8 s (from 0.6 s before the dig, labelled *Great dig*, or *Great dig, then the point* when it led to our winner); the Gunting; a kill off three perfect touches in a row (*Perfect chain*, from 2.6 s back); a kill, ace or stuff block (the last 110 frames, as before); otherwise any rally of 8 touches or more (*Long rally*, the last 2.6 s). The `replay` event carries the start time and the label, and the page plays the recorded views from there: at most 300 frames (the history is 600, 10 s deep), at 0.35× for short clips and up to 0.8× for long ones, so none runs much past 6 s. Space or a click skips the replay. Over 21 casual-bot matches (623 points) about 73% of points earned a replay, against about 60% before; the new ones are perfect digs on lost points and long rallies.

## Code

- `lib/takraw-game.ts`: the engine, a closure around one match world. It has no DOM, a fixed 1/120 s step and a seeded RNG, and it emits events (`sfx`, `save`, `hud`, `replay`, `result`, `drill*`) that the page drains. `parseSave` validates `takraw-save-1` field by field: wrong types fall back to the defaults, numbers are clamped, and you can't wear shoes you haven't bought.
- `lib/takraw-data.ts`: teammates, shoes, upgrades, clubs, the story, drills and Uncle Lim's commentary.
- `lib/takraw-scene.ts`: Canvas 2D drawing of the court, net, painted sprites, ball trail, rings, lanes and effects.
- `app/takraw/page.tsx`: input, the loop, overlays, the HUD, saving, replays and the side panel. `app/takraw/sound.ts` is the WebAudio synth. `app/takraw/takraw.css` is scoped under `.tk-root`, so the arcade's global `p` and `button` styles don't reach in.
- Painted art (Codex) is in `public/takraw/`.
- Test hooks:
  - `window.__tk()` reads the game;
  - `window.__tkBot` runs at the start of every sim step;
  - `?speed=N` (0.25–8) runs the clock faster.

## Tests

- `npm run test:takraw` runs `tests/takraw.mjs`, the rules suite: scoring, the serve, win by two, the cap, coins, story progress, the save loader, the kit shop, drills passing and failing, and determinism. It then runs a quick bot sweep.
- `npm run bot:takraw` runs `tests/takraw-bot.mjs`, with eight seeds a club by default. It uses a human-like bot: reaction delay and position noise, a spike call some time after it reacts, block timing noise, and a late block against fakes. With touches automatic, position decides most points.
  - The casual bot beats the first six clubs.
  - The Geckos are close: on 09-12-2026, after the change to automatic touches, the casual bot won 6 of 8 against the Geckos and 4 of 8 against the season-two Geckos, who spike faster (0.5 s) and aim better (0.75) than in season one.
  - An idle player loses every match, scoring at most 10 from rival errors and balls hit straight at a player.

  The thresholds are enforced. With `--season2` it plays season two instead, with the same thresholds: the Geckos rematch must stay close.
- `node tests/e2e/takraw.mjs`, with `npm run dev` running, clicks every button and mode in muted Chromium. It also checks that text is readable and that fonts and images load.

Casual-bot means over 30 seeds at the port:

| Club | Score | Wins |
|---|---|---|
| Monitors | 21–4.7 | 30/30 |
| Otters | 21–6.8 | 30/30 |
| Macaques | 21–8.8 | 30/30 |
| Hornbills | 21–7.8 | 30/30 |
| Mousedeer | 21–7.7 | 30/30 |
| Pangolins | 21–8.7 | 30/30 |
| Geckos | 20.6–14.7 | 27/30 |

The prototype's baseline was the same.

Season two, casual bot, eight seeds a club (09-12-2026): every club from the Monitors to the Pangolins won 8/8, conceding a mean of 5.6 to 10.6 points against 5.9 to 8.3 in season one. The Geckos rematch went 5/8 at 18.5–19.6, against 7/8 at 20.9–14.1 in season one. The good bot won all 56.
