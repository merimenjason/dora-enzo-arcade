# Prismkeep

Play at [`/prismkeep`](/prismkeep). Start with **Enter Sanctum**. Dora carries the blade. Enzo carries the astrolabe and a very optimistic estimate of what the repairs will cost.

## Your first cut

Hold the left mouse button. Time slows to 14% while the blue reserve lasts. Aim just off the centre of a brass mirror. The dotted line turns gold after a bounce. Move your pointer until you see brackets around several enemies, then check where the diamond lands. Red warns of danger. Release when the ring around Dora says **RELEASE**.

A quick cut gets you out of trouble. Charging adds reach, and a perfect cut adds another possible bounce and longer protection. The gold interval starts about 0.56 seconds into the charge and ends at 0.76 seconds. Holding past it still gives a power cut. Let go between shots to refill the reserve. You can charge even when time is moving normally.

The forecast estimates direct damage, knockouts and possible collisions. Critical hits, secondary effects and enemies moving after the slice can change the result. Land three consecutive bank shots that hit enemies to recover one Ward. A Ward absorbs an incoming hit before you lose a heart.

| Input | Action |
| --- | --- |
| WASD or arrows | Move and face a direction |
| Hold left click or Shift, then release | Aim, charge and cut |
| A / D while aiming with the mouse | Curve the ray left or right |
| Space | Cut immediately |
| Q or scroll wheel | Turn the nearest available mirror to the pointer by 15°. Reverse the wheel to turn it back |
| E or right click | Enzo drops a mirror and fires a web of beams. Keep three placed mirrors at once |
| R | Recall along the last path and damage enemies again. Recharges in three seconds |
| P or Escape | Pause, inspect your loadout, change aim and motion settings |
| M | Toggle sound |

**Assisted** corrects near misses after a mirror bounce. **Classic** seeks the nearest eligible enemy. **Precision** uses exact reflections and adds 14% slice damage. Change this in **How to play** or while paused.

## Choose a passage

Each of four sanctums has four rooms. Win the opening fight, choose two passages and face the Archon. Watch the wave counter before spending a cooldown. Ordinary rooms can hide a reliquary that heals a heart and pays 50 Lumina.

- **Vault** gives you five slices to reach two reliquaries before they vanish.
- **Bell tower duel** puts a guarded giant between two attendants. Aim for a perfect bank.
- **Fracture storm** closes a ring around you. A clear shot can still land outside it.
- **The last light** rewards each remaining point of lantern strength with 25 Lumina.
- **Gambler’s chapel** offers 30 Lumina for walking away, 145 for one heart, or a mythic draft and a redraw for two hearts. Taking a wager toughens the next enemy formation.
- **The perfect line** asks you to hit all three targets in one shot. It pays 90 Lumina.
- **Glassworks cart and altar** let you trade for shards, heal or restore Ward between fights.

### Build a blade

Choose from 60 shards across eight colours, including 12 curses with a benefit and a cost. You can carry eight shards. Choose which to retire when full. Skipping a regular draft pays 25 Lumina. Banish a card to exclude it from later hands in that run. Both banishing and redrawing use a redraw.

Open **Loadout** between rooms. Spend 45 then 90 Lumina to upgrade a shard to ranks II and III, or consume another shard of its colour to fuse a rank. Sacrifice one upgraded rank for a damage boost over the next two fights. Each pair of compatible colours can unlock a rose evolution. Equip two at once from 20 possibilities. Four different shards of one colour trigger its legendary transformation.

### Hunt the Archons

Break an outer part to expose the core. Ignis-Rose needs two breaks. Use a perfect or banked shot through the core. A part and a core each give one material per Archon per run or endless loop. Open **Glassworks** to turn both into a permanent lens. You keep recovered materials even if the fight ends badly.

| Archon | Tactic | Lens |
| --- | --- | --- |
| Vitrarius | Sever a wing and use its fallen mirror to bank through the halo. Cut amber panes to recover time. | Sunwing |
| Horologium | Cut the antlers to slow the pendulums. Move off the red copy of your last shot. | Clockhorn |
| Ignis-Rose | Cut through a falling fist to counter. Banking twice off a hot mirror can set off a burst. | Rosefire |
| Sol-Astrum | Break the orbiting stars, watch for reversed reflections and evade the red copy of your build. | Ecliptic |

## More ways to play

- **Hunts & Trials** lets you start with a single boss or fight all four in **The shattered cathedral**. Choose Apprentice, Knight, Master or Sovereign. Boss rush restores up to three hearts between duels and offers a draft. **Ascension** runs the campaign at Knight or higher.
- **Daily Seeded Sanctum** uses a UTC date, a fixed lens and a bonus shard. Permanent Glassworks upgrades are disabled.
- **Daily geometry** uses two flat gold mirror faces. Move the pointer or adjust with left and right, then use Space. Hold Shift for finer keyboard adjustments. After three misses a star hints at the first direction. Your best result is the fewest attempts. Misses never damage targets for the next shot.
- **Endless Observatory** continues a completed campaign with your build and stronger enemies. Each completed loop pays out once.

## A window from your run

View your rose window between passages. The coloured panes use your shards, up to 36 recent shot paths and the Archons you defeated. On the results screen, replay the highest-rated shot or export a 2560 × 1440 PNG. Six workshop honours unlock decorative frames. **Frame in gallery** keeps the last eight selected windows. Pick a frame again when exporting a saved window.

The browser keeps the bank, lenses, upgrades, records, materials, collection, settings and gallery under the existing `prismkeep-v1` key. Active runs and shot replays last only for the current session. Daily records use UTC. Timed records count active combat, including Time-Still, and exclude menus and pauses.

## Verification

- `npm run test:prismkeep` runs the deterministic engine, build, Archon, combat and quick bot checks.
- `npm run bot:prismkeep` runs three longer campaigns and an idle control.
- With the development server running, use `npm run test:e2e:prismkeep`. Set `BASE_URL` when the server is on a port other than 3000.
