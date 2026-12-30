# Borrowed Trouble

A solo action roguelite at `/borrowed-trouble`. Dora catches attacks in a red mitt. Enzo runs the receipt printer. The district boss is your last collection of the night.

## First job

Choose **Open agency**, **Temple Street**, then **Take job**. Move with WASD or arrows. Automatic aim tracks the nearest enemy. Hold the left mouse button to aim manually. Tap **Space** or right click as a coloured shot enters Dora’s ring. A successful catch hurts the sender. Every sixth catch restores a heart. A miss leaves the mitt cooling for almost a second. Dash with **Shift** to cross a charge or escape a warning circle.

The first catch fills the third printing slot. Subsequent catches enter a six-stamp spare roll, oldest out first. Press **E** or **Tab** to stop the fight. Click any two stamps or hit their number keys to exchange them. Resume with the same hotkey. **P** and **Esc** pause, **M** toggles sound. The motion toggle removes rain, dash afterimages and camera shake.

## The receipt is an instruction list

Each volley reads left to right as it travels. A fork inherits the remaining list. Return suspends the printer until the shot reaches Dora. Orbit holds it for just under a second. This makes timing and order matter.

| Receipt | Result |
| --- | --- |
| Split → Seek → Detonate | Two curving blasts. Best with the Sundry expenses perk in a crowd. |
| Freeze → Split → Seek | A hit primes the target for another frozen hit. Cold storage adds shatter damage. |
| Bank → Split → Repeat | Four chances at a charged bank shot. Aim at the wall behind a pack. |
| Orbit → Return → Seek | Keep a defensive ring close, then relaunch. Loose change fires a bonus coin on the way back. |
| Infect → Split → Seek | The marked victim spreads damage on defeat. Late fee increases range and propagates the mark. |

Repeat copies the previous stamp, or the next when placed first. Adjacent Repeats cannot copy one another. Bank adds three rebounds and each rebound raises power. An early Return may bring your shots home short of their target. Rearrange the receipt for the range you need.

## Collections

There are five districts, each with seven ordinary rooms and a boss. Room clauses change the rules from delayed dash explosions to rotating receipts. The Auditor can seize slot two and turn that stamp against you.

At the shop, edit the receipt, sign one perk or skip for healing. Everyone gets one heart back on departure. After rooms one, three and five, you can sign an optional duel before choosing the perk. A collector who reads your receipt replaces the next room’s last wave. Defeat earns nothing extra. Victory pays $8, a reroll and a special ability for the rest of the job. The Pawnbroker adds a coin on each catch. Tax Fax blasts foes when Dora dashes. Small Change adds Bank to every third volley.

Each cleared district unlocks a new starting receipt with a perk and a permanent health cost for that job. Overtime rematches add waves, corner strikes and tougher enemies. Collect five overtime stars and all nine stamps. Spend cash in the agency on five four-level upgrades. A failed job still banks your cash and best score.

## Saving and verification

The browser stores the agency under `borrowed-trouble-v1`, the last shop under the same key with `-job`, and audio under `-sound`. Reloading returns you to the title. **Resume job** restores the last shop. **Replace job** discards it. A loss ends the job.

The 60 Hz simulation is in [the engine](../lib/borrowed-trouble-game.ts). [The painter](../lib/borrowed-trouble-scene.ts) draws the five arenas, crew frames and sixteen enemies from WebP art. Run `npm run test:indie` for simulation, checkpoint, stamp-order and campaign checks. With the arcade running, `node tests/e2e/borrowed-trouble.mjs` exercises browser input and menus. Set `BASE_URL` for a custom port.
