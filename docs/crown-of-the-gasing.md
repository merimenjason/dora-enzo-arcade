# Crown of the Gasing 2.0

Game 160 at `/crown-of-the-gasing`. Dora rides the gasing. Enzo minds the cord, the travelling workshop and his own position in the queue for breakfast.

## Start here

Pick **The Midnight Run** for the story or **Grand Tournament** to face the seven district masters directly. **How to play & practice** opens Spin School. Use the half-speed lesson to learn the launch, bank a carve, land a charged hit and time a counter. The four check marks persist across sessions. You can spar against any master or test any parts in practice without spending or earning shards.

| Action | Solo or Dora in 2P | Enzo in 2P |
| --- | --- | --- |
| Steer | WASD, or arrows in solo | Arrows |
| Lean | Q or Left Shift | Right Shift or period |
| Dash | Space | Enter |
| Silk Whip | E | / |

- Hold Space or hold the arena, aim, then release in the gold. A perfect launch banks half the momentum bar. Local versus starts both tops together.
- You can also drag to steer, click to dash or right-click to whip. Touch controls appear on the playfield. Press P or Escape to pause, R to restart a round, M to mute or T to change practice speed. Losing window focus pauses a live round.
- **Settings → Auto-steering** is off by default. Switch it on to chase the nearest real opponent during a duel. The movement indicator reads **Auto** during pursuit. Use the direction keys or drag to take control, then release to resume tracking. Both players can override pursuit independently. You still choose when to lean, dash and whip.
- Choose **Settings → Dash auto-aim** on the title screen or while paused. Release the direction keys and tap Dash. **Off** follows your momentum, **Nearby** aims at a real rival within dash range and **Classic** aims at the nearest opposing top anywhere in the bowl, including decoys. Steering always overrides auto-aim. Both players share this setting, which is saved locally. Dash distance, cooldown and spin cost stay the same.

## Win an exchange

Lean through a sweeping turn along the slope. The blue bar banks momentum. Cross the mark at 65% and an aimed dash can break a guard. Ease off the lean as wobble builds. Carve downhill and collect loose sparks for spin.

Dash in the direction you want to strike. A dash costs 40 RPM. A miss costs another 90 and briefly leaves you exposed. To land a Clang Counter, wait through the wind-up, then meet the incoming strike head-on at the flash. A gold **DASH NOW** marker points to the rival in the arena while you can dash into a counter. If Dash is unavailable, the gold lane still shows the incoming attack. Sidestepping and hitting the recovery is safer. Save the whip for a late rescue if you are near a gap. Its base refill is 90 RPM on a boost or 210 on a rescue.

Drain the opposing top or drive it out of the dish. A master’s early rim guard prevents opening ring-outs. When the guard drops, stagger the top before pushing it through an exit. Both twins must fall. At time, beat the opponent’s remaining spin percentage. You must also reach Keng’s final phase. Most rounds allow 120 seconds, Keng allows 150 and local versus allows 90. A tied versus round is replayed.

| Master | Read the bowl | Tournament mastery |
| --- | --- | --- |
| Uncle Teo | Cross brass coasters for 150 RPM. Wait out his guard or break it with a charged hit. | Land three charged hits. |
| Nyonya Lim | Dash into her plates. Break porcelain mirrors for spin. | Shatter five mirrors. |
| Ah Seng | Change direction with the thunder and dash through the puddles. | Land four hits in thunder. |
| Master Rahman | Steer against the pull or push of the brass ring. | Land five charged hits. |
| Auntie Siew | Dodge the charge to expose the hot core. | Hit the hot core four times. |
| Mei & Kai | Dash across the tether, then hit a stunned twin. | Cut the tether twice. |
| Grandmaster Keng | Adapt to three phases, including magnetic reversals and kiln attacks. | Slip through three hostile waves. |

A tournament victory earns one star. Land a counter for another, or two counters against Keng. Complete the mastery task in the same victory for the third. The pause and result screens show the objectives. Choose **Finish replay** to see the last four seconds from a closer camera, slow down at the finish, rewind, pause or scrub. Playback never advances the simulation or pays another reward.

## The Midnight Run

Start with **Pip**. Aim at him as his red line appears. When it turns gold, dash straight at him to counter. With Classic aim and Auto-steering on, release the direction keys and tap Dash on gold. Pip gives you a full second of warning and skips his halfway shockwave until you beat him. These rules carry over after a loss. Rematches, contracts and After Hours use his regular attacks.

Each district has three challengers and a master. Win the single duel and two best-of-three series in any order to challenge the master in a best-of-five. Progress is saved after each round. Inspect an opponent’s technique, read the ledger and borrow a prototype from the travelling workshop if the matchup feels wrong.

Each series unlocks a fixed-gear contract. Win under its condition to sign that rival’s top for use in other career bouts. Grudge matches respond to previous results and gear. Beat Keng to unlock **After Hours**, a second circuit with experimental kits and rotating rules. Switching circuits preserves both campaigns.

Master victories unlock materials in the Forge. Inspect all 125 combinations and compare them to your equipped top. Drag to rotate the model, save a preview to one of three slots or take it straight to practice. Forging purchases only missing parts, then equips the complete kit. A locked preview, a loaner and an equipped top are independent.

| Signature build | Crown / core / tip | Effect |
| --- | --- | --- |
| Iron Buffalo | Ironwood / Rosin / Coaster | Cushions the first heavy rim impact but turns slowly. |
| Porcelain Ghost | Porcelain / Lodestone / Spike | Angled dashes steal 60 extra RPM. Poor rim grip. |
| Thunder Needle | Teak / Monsoon / Twin-Edge | A counter refreshes Dash. The whip takes longer to recharge. |
| Sleeping Lotus | Astrolabe / Lotus / Diamond | Carving regains 24 RPM per second. Low knockback. |
| Dragon’s Debt | Dragon / Ember / Peg | Damage rises by up to 55% as RPM falls. Low spin also makes it unstable. |

**Endless Dish** chains waves with a choice of blessings between wins. **Daily Seeded Gong** uses a UTC date to choose the same bowl, modifier and gear for everyone. **2P Versus Duel** uses matching equipment on one keyboard and awards the series to the first player to win twice. **Master Codex** opens the nine original portraits and links to practice.

## Implementation and checks

- The deterministic engine in `lib/gasing-game.ts` runs at 60 ticks per simulated second. The controller in `app/crown-of-the-gasing/room.ts` owns inputs, audio, screen transitions and save settlement. `lib/gasing-replay.ts` keeps at most 240 in-memory snapshots.
- The Three.js WebGL 2 renderer in `lib/gasing-scene.ts` uses the camera, rider, neighbourhood, workshop and cue helpers. The painted title and portraits live under `public/art/gasing/`. Audio uses the existing Web Audio score and procedural effects.
- Existing gear and tournament progress use `crown-of-the-gasing-v1`. Career uses `crown-of-the-gasing-career-v1`. Presets, drill progress and settings use `crown-of-the-gasing-v1-bench`. All storage is local to the browser and origin.
- Run `npm run test:gasing` for engine, career, workshop, replay, framing and quick bot checks. Run `npm run bot:gasing` for a campaign, Endless and control policies. After compilation, `node tests/gasing-bot.mjs --sweep` runs seven policies across 50 seeds in each of seven bowls. Those results measure simulated play.
- Start the arcade and run `npm run test:e2e:gasing` with `BASE_URL` pointing to the local server. The test drives Chromium and uses the deterministic `window.__gasing()` hook to set up inventory and end conditions.
