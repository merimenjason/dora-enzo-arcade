# Last Jam at Kallang

**One player · desktop · keyboard or standard gamepad · /last-jam**

Singapore, 1988. The office whistle cost too much. The rink rent is due Friday. Dora and Enzo have signed Mr Goh from Accounts, a student porcupine called Pip and the fastest grandmother in Kallang.

Take Kallang Voltage through a full league and cup run, pick any of seven opponents for a short exhibition, or try the six scored drills. A run to the cup takes 18–23 fixtures, about 45–60 minutes on the rink before transfers, decisions, replays and breaks. Defeat can end a season earlier. Returning clubs keep their roster, money, training, rivalries, cups and records.

## Getting moving

**Fresh Wheels** teaches how to slip a wall. **Human Catapult** lets you practise the whip. In **The Last Line**, keep an eye on the pink approach trail and tap just as the wheels enter the bright zone. The first clear of each drill earns $12 for the club.

| Action                                | Keyboard         | Standard pad        |
| ------------------------------------- | ---------------- | ------------------- |
| Move across the track                 | ↑ ↓ or W S       | D-pad or left stick |
| Sprint or coast                       | → ← or D A       | Right or left       |
| Charge the whip and release in yellow | Space            | A                   |
| Brace on defence                      | Tap Space        | Tap A               |
| Shoulder check                        | X                | X                   |
| Pass the scoring sash                 | C                | B                   |
| Pause or resume                       | P or Escape      | Start               |
| Select and go back                    | Enter and Escape | A and B             |

The gold star marks your skater. Arrows also navigate the menus. The guide is available during a pause. The title settings control music, sound effects, motion effects and assist. Assist opens lane gaps, increases the range of checks, shortens throws’ wind-up and widens the brace window. Results count as usual.

## How to steal a match

- **Attack** twice for 42 seconds each. You open with Dora and close with Enzo. A clear wall scores 2 points. Every third uninterrupted pass adds 1. Move before the red line reaches your wheels. Watch your stamina and coast or switch skaters before it runs out.
- **Sell a fake** by committing to one side against a tracking wall. Once the blockers take the bait, cut back over the centre. **Check** in close to spend speed and plough through, or **pass** the sash when the other skater is already clear of the blockers. A well-timed whip lets you sprint straight through.
- **Thunder Lap** starts after three special plays without a collision. A cut, a successful check, a sash steal or a whip through the wall lights one segment. You get four seconds of unstoppable speed. Siva extends the burst.
- **Defend** in two ten-rush shifts between attacks. Control rotates among your four starters. Match the pink trail and brace for a perfect stop. A glance concedes 1 or 2 points. A miss costs 3. Watch the warning mark before a late switch.
- **Change formation** between shifts. Arrowhead helps sprints and throws. Picket Fence extends checks and defensive coverage. Switchback favours cuts and sash passes.
- **Break ties** over three more defensive rushes and an 11-second reply. A dead heat goes to Voltage if at least half the match’s rushes were perfect stops.
- **Replay** the last few seconds of a shift in slow motion at the interval or in the post-match newspaper. Quick Jam uses a single 24-second attack and six defensive rushes. It leaves the club ledger untouched.

## The club office

Each of the seven opponents has a wall pattern, a captain and a sponsor challenge. The second leg adds close pairs of walls. Scouts watch the lanes, throws, passes and checks you use most. Check the fixture report and make your opponent guess. One loss or two wins against a club ignites a rivalry, with heavier hits, changes of pace and a $20 win bonus.

Every completed competitive fixture earns $35, plus $35 for a win, $15 for the coach’s challenge and up to $17 for perfect blocks. Mr Goh can earn extra check bonuses. The four starters gain one training point each. Training lifts every rating, with an extra point for the most recent speciality. Five upgrades are available per skater. A knock lowers ratings for two nights. Treatment costs $25.

Dora and Enzo always skate. Pick two supporting starters from the squad. Each starter has an individual talent. The market rotates up to four offers, including two free agents and captains from clubs you have already faced. If a captain signs with Voltage, a stand-in leads the opposition.

Play each opponent twice. The top six advance, with ties favouring Voltage. The top two bypass the quarter-finals. Win two matches in each series to advance. After a cup or elimination the next season grants another $80 and tougher opponents.

## Implementation and checks

The career and preferences save locally under `kallang-voltage-v1` and `kallang-fm-v1`. Closing or leaving an unfinished match restarts the fixture. The settings screen explains this. A storage error leaves the current session playable. Losing window focus pauses the match.

- `lib/last-jam-game.ts` advances a deterministic simulation at 60 steps per second. The club ledger and schedule live in `lib/last-jam-club.ts`.
- `lib/last-jam-scene.ts` paints the broadcast from the current state. A rolling buffer of up to 70 snapshots supplies replays. `lib/last-jam-story.ts` holds the weekly dialogue and playbook.
- `app/last-jam/` owns the menus, controller mapping, canvas loop, settings and sound. `public/last-jam/` contains 36 original illustrated skater frames, five illustrated scenes and the looping music track. Web Audio supplies the skate, crowd, collision and whistle effects.

From the project root, compile the engine and run the deterministic tests. Set `BASE_URL` to the running app for the Chromium smoke test. An optional `SHOTS` directory receives screenshot captures.

```sh
node_modules/.bin/tsc lib/last-jam-game.ts --target es2022 --module es2022 --moduleResolution bundler --skipLibCheck --outDir .checks --strict
node tests/last-jam.mjs
BASE_URL=http://localhost:3182 node tests/e2e/last-jam.mjs
```
