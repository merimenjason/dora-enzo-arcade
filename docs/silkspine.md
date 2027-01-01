# Silkspine

Play at [`/silkspine`](/silkspine). Dora carries the brush. Enzo holds the other end of the silk. Four guardians stand between them and dawn.

## First swing

Start **Unroll Scroll**. Hold Space until the ring around Dora reaches its gold segment and **RELEASE** appears. Let go to cut. Point at the next enemy while you swing. To line up a hard shot, hold Shift just before the ring reaches gold. **How to play** leads to a practice course without enemies.

| Input | Action |
| --- | --- |
| Space or left mouse | Hold to tether to a lantern, enemy, seal or lotus. Release to cut. |
| Mouse | Point to pick an anchor, then aim the release along the painted arrow. |
| WASD or arrows | Steer, pump a swing, reel in with up or extend with down. Press up and away as you hit a wall to kick off. |
| Q | Transfer to another target during a swing, retaining charge. |
| E | Dash and cut. The dash has its own cooldown. |
| Shift or right mouse | Slow the world to 35% speed while focus lasts. Release to rearm after exhaustion. |
| P or Escape | Pause, inspect seals, switch dual scrolls or change aim. |
| M | Toggle sound. |

**Assisted** corrects near misses. With no aim input it steers toward an enemy’s body. **Classic** gives wider correction and tracks an exposed guardian seal automatically. **Precision** follows your aim and carries more of your swing’s momentum. These preferences persist between visits.

Early releases give short, light cuts. At 49% charge a full cleave can parry shots and shatter seals. From 74% until the ring fills, a perfect cut hits harder, reflects shots, restores a little focus and cuts through active hazards. Waiting past gold gives an ordinary charged cut. A focused charged cut can reflect orbs too.

## The Painted Pilgrimage

Each act opens with combat, offers two branching rooms, then ends with a guardian. Look for the lotus in combat rooms. Choose between extra waves in a vault, a bounty on a lacquer ronin, a lantern to protect, an ink storm that clears in focus, a shrine or Enzo’s cart. At half health or lower, look for a shrine after combat. The first three campaign guardians restore up to three hearts each.

There are 48 ink-seals across six schools. Carry up to eight, choosing which to retire when full. Spend a redraw to replace the hand or **Banish & redraw** to exclude one choice for the run. Storm rooms grant another redraw. Skipping a combat draft pays 20 gold. The first card in a guardian draft is mythic while supplies last.

Open **Upgrade & equip** between rooms. Ranks II and III cost 40 and 80 run gold. Each extra rank adds its school bonus. Retiring the seal removes its ranks.

| School | Per additional rank |
| --- | --- |
| Silk | 8% more reach |
| Gold | 8% more cleave damage |
| Ink | 18% faster focus recovery |
| Wave | 6 more pixels of parry radius |
| Origami | One extra crane per perfect release |
| Thunder | 12% faster dash recovery |

Twelve pairs of schools unlock dual scrolls. The first two available pairs equip automatically. Select a scroll to replace when a third pair becomes available. Try **Gilded Thread** to cut shots with the tether, or **Kite Festival** to send cranes after enemies with every transfer. **Frayed Cord** doubles perfect damage and strips your Ward if a perfect cut misses.

## Guardians and the Paper Atelier

Aim through the orbiting seal while it is above or below the guardian. Breaking a part weakens the guardian and supplies a crafting material. Each distinct part drops once per run or Endless loop. Spend one part in the Atelier to craft its permanent relic. Equip one relic alongside one of four stances.

| Guardian | Upper / lower part | What to watch |
| --- | --- | --- |
| Kurokumo | Bell / spinneret | Cut the web with a charged stroke and clear the expanding bell rings. |
| Namikiri | Crown / tail | Bounce off the water to reset your dash. Move out of the marked plumes. |
| Hi-Daruma | Wing / core | Use the rising thermals to cross between fire columns. |
| Kintsugi Shogun | Mask / fan | Gravity shifts in the eclipse. In phase three, bounce off your own strokes and dodge the mirrored cuts. |

## Challenges and records

- **Daily Seeded Scroll** uses a UTC date, a fixed stance and a bonus seal. Permanent upgrades and relics are inactive. The best score for each date stays on this browser.
- **Guardian Hunt** jumps straight to any guardian. Apprentice and Adept bring Kintsugi Mending. Master trades it for New Lacquer and rewards perfect breaks. Eclipse offers only Gold Fracture alongside your stance.
- **The Black Scroll** uses the hunt rules across all four guardians. Draft a seal and recover two hearts between fights.
- **Eclipse Ascension** runs the campaign at Adept, Master or Eclipse difficulty.
- **Endless Eclipse** follows a campaign victory. Carry your build into harder loops. Run gold resets after the payout.
- **Brushstroke Trials** time a route through 12 marked lanterns in any arena. **Hundred Lanterns** starts with 12 seconds and cycles arenas every six catches. Each catch buys 3.3 seconds through the first 40, then 1.8. Chase the highest count. Both use fixed layouts and the starting stance without permanent bonuses.

After a run, **Save painting** downloads a 1920 × 1128 PNG made from your recent cuts and impacts. Progress, discoveries, aim, mute and records use the existing `silkspine-v1` local save. A reload ends the current run.

## Verification

Run `npm run test:silkspine` for the engine, seal builds, guardian attacks, crafting, trials, daily parity, fixed-rhythm balance checks and a quick campaign simulation. Run `npm run bot:silkspine` for three upgraded campaigns and the idle baseline. With the arcade running, use `BASE_URL=http://localhost:3000 npm run test:e2e:silkspine` to check Chromium controls, art, persistence, hunts, trials, PNG export and narrow-screen layout.

The [simulation](../lib/silkspine-game.ts) uses fixed 1/60 second steps. [Guardians](../lib/silkspine-guardians.ts) and the [danger indicators](../lib/silkspine-threats.ts) share attack geometry. The [renderer](../lib/silkspine-scene.ts) draws the [articulated characters](../lib/silkspine-art.ts). [Painting export](../lib/silkspine-painting.ts) records strokes separately from particles and UI.
