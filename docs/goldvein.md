# Goldvein 2.0

[Arcade cabinet 162](/goldvein) · Solo action roguelite · Desktop

Dora drives. Enzo has the compass, a set of tools and some opinions about the warranty.

## Your first expedition

Drill into monsters nose first. Dig below a target, turn upwards and let the breach carry you out of the soil. A deep launch buys time to line up the gold landing ring. Press **E** near the apex for a wide, hard slam that also clears shots in its blast. The dotted forecast assumes you hold your current steering input.

Underground the same button lunges. The first 0.16 seconds can turn an incoming hit into a perfect counter. A counter cools the engine, shortens the recovery and can expose a guardian. Watch the cue beside the drill. The blue arc shows lunge readiness, gold means slam. The thin bar beneath the rig is heat.

| Input | Action |
| --- | --- |
| WASD or arrows | Steer. Releasing slows the rig underground. |
| Space or primary drag | Boost. Drag also steers toward the pointer. |
| E, Shift or right-click | Lunge underground or slam in the air |
| Q | Enzo’s active skill |
| F or Enter | Leave a cleared chamber |
| 1–3 | Choose a relic or a route |
| H at a shrine | Full repair and one shield instead of a relic |
| Enter at a shop | Leave |
| B | Inspect relics, replace duos and switch legendary |
| P or Esc | Pause, resume or close a panel |
| M | Toggle audio |

Preferences offer lunge assist when you press strike without a direction, optional continuous auto-steering, banter and reduced motion. Manual steering takes priority. Gamepad combat uses left stick, A for boost or departure, B to strike, X for Enzo and Start to pause. Use mouse or keyboard for menus.

## Read the ground

* A tunnel you already cut is a cooler, faster return lane. Roots gradually reclaim it. Dense earth slows the auger.
* Boost gets harder to steer near the red zone. A full gauge forces a vent. Release early, swim in water, breach or slam to cool down.
* Granite yields to lunges, blasts and hot boosts. Obsidian kicks you back. Water runs down open shafts. Magma heats the hull and can burn through it. Where the two meet they can crystallise.
* Jade goes in the pouch. Amber explodes and can set off a chain with Amber Bomb. Crystal splits into seeking shards.
* Follow Enzo’s pings. After a clear you can dig without enemy pressure for as long as you want. A Golden Mole will still escape if you wait too long.

## Pick a path

Each regular stratum has five rooms. The first is a fight and the last is a guardian. Along the way you can take an elite pack, follow a lost caravan, visit a bazaar or shrine, open a vault, race a cave-in, hunt Old Gilt, hold out for 30 seconds, try a flawless fight or survey a treasure site. Gilded champions can charge faster, fire a fan of shots or lay burning trails.

Find map fragments in three opening rooms to earn a hoard. Drill numbered pumps in sequence. In a vault, find the pink seal to wake its keeper. **Three seals from different strata** let you continue past the Clockwork City. You can also recover a seal under the guardian if you missed the vault. Check the count before you leave the sixth guardian.

Gold markers identify breakable parts. Breaking one can restore a shield. A guardian’s shell hardens under sustained damage, then softens when you back off. Use the breathing room to set up a breach. The journal and pre-fight route card show each guardian and a specific tactic.

| Guardian | Opening |
| --- | --- |
| Banyan Stag-King | Evade the charge and breach into the belly while its antlers are stuck. |
| Sunken Porcelain Koi | Punch through a pool’s drain plug. |
| Amber Cicada Queen | Crush cocoons, clip both wings and counter the sonar. |
| Clay Dragon of Bukit Timah | Bait the hunt into old tunnels and grind along the spine. |
| Lantern Angler | Break the lantern to escape the pull. |
| Clockwork Pangolin | Jam the rolling shell with a counter and break gears to shorten its route. |
| Heart of the Vein | Shatter prisms to cut their rays. Counter the pulse. |

## Build a rig and a home

The 72 relics belong to eight families. New families can unlock duos. You have three sockets. Press **B**, choose a socket, then select a pairing. A duplicate adds 4% damage per upgrade and rank III grants a family perk. Five ranks in one family unlock its legendary. Only one legendary can run at a time.

Loose jade pays for the current expedition. A portion is banked on victory or defeat. Endless starts a new ledger while keeping the build. A successful campaign opens the first loop. Each loop toughens the inhabitants.

In Root Camp, spend banked jade on six rigs, permanent equipment and six buildings with three levels each. Choose an Enzo role, pin one of nine hunts and return to collect its reward. A rescued neighbour discounts a building. Complete fossil pairs to earn extra jade. The journal records fourteen fossils and six residents.

| Enzo role | Active ability |
| --- | --- |
| Prospector | Reveal buried objects and burst nearby ore |
| Engineer | Repair hull and add a shield |
| Stormcaller | Chain lightning through a pack |
| Naturalist | Bind ordinary foes or expose a guardian |
| Demolitionist | Blast a crater around the rig |
| Gambler | Guarantee critical hits for four seconds |

## Other ways to play

* **Treasure Hunt** visits three peaceful survey sites. Power the pumps and hunt for fossils.
* **Daily Seeded Dig** uses the UTC date, fixed chassis, a different bonus relic, Prospector Enzo and no permanent stat bonuses.
* **Save & exit** keeps one expedition in this browser. The game also checkpoints every three seconds and when the tab loses focus. A new run requires confirmation if it would replace a suspended one. Camp progress carries over from the original `goldvein-v1` profile. The in-flight snapshot uses `goldvein-run-v2`.

## Verification

Run `npm run test:goldvein` for the seeded engine, save, build, camp and guardian suites. Run `npm run bot:goldvein` for idle, standard and seal-route playtests. The bot records actual attack transitions and per-guardian time. Append `-- --sweep` to the bot command for 150 matched seeds on both fresh and partly upgraded profiles. With the local server running, use `BASE_URL=http://localhost:3194 npm run test:e2e:goldvein` or set the port to match your server. Set `BROWSER=webkit` for WebKit instead of Chromium.

The [engine](../lib/goldvein-game.ts) steps at 60 Hz. [Guardians](../lib/goldvein-guardians.ts), [builds](../lib/goldvein-builds.ts), [camp](../lib/goldvein-camp.ts) and [snapshots](../lib/goldvein-save.ts) share the same state in browser and tests. The [scene](../lib/goldvein-scene.ts) draws from that state without advancing the random stream.
