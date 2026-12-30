# King of the Kelong

A solo action RPG at `/kelong` (#153). Dora inherits a fishing house in the Singapore Straits. Uncle is missing and something with eight legs has walked off with the wok. Enzo handles the cables.

## First hunt

Choose **Set sail**, pick a weapon and go ashore at Tin Roof Pier. Start with the cleavers for fast hits or the rod for reach. Walk east to find Uncle’s log in a chest before you ring the bell. Press **E** in open water when you’re ready.

Close on the crab and hold **J**. Hold **K** while Enzo runs to a piling. Watch the top-right meter. Release at about 75% and tap to keep the gauge in gold. If the meter is gold when the red warning expires, the line tears off the armour, stuns the crab and opens it to heavy hits. Going past 99 snaps the cable. Use **Space** to evade when the cable is out of action. Save your **L** technique for an opening.

After a win, choose a trophy or a pact. The reward equips immediately. The first choice also banks your catch, so make a selection before closing the tab. Repeat a hunt to collect the other reward. The wok shield gives Dora twelve more frames of protection on landing. With the crab pact equipped too, clean vaults heal her.

## Controls

| Action | Keyboard | Standard gamepad |
| --- | --- | --- |
| Walk, steer or navigate a menu | WASD or arrows in play, arrows in menus | Left stick or D-pad |
| Attack, brake on a crossing | J | X |
| Send line and reel, cast on a crossing | K | LT |
| Vault, jump the skiff | Space | A |
| Weapon technique | L | RB |
| Eat a lunch | U | B |
| Ring bell, interact, launch boat | E | Y |
| Select a menu item | Enter, E, Space or J | A |
| Pause or back | Esc or P | Start, B in menus |
| Pick weapon on chart or in workshop | 1 / 2 / 3 | Select on the rack |
| Mute | M | Sound button |

Click any menu button to select it directly. Switching tabs pauses play. **Settings** has music, sound, combat hints, reduced shake and spray, and Gentle water. Gentle water applies to the next launch, reduces monster health and incoming damage and caps the award at two stars.

### Weapon notes

- **Iron anchor**. Hold J until the gold spark and release, or hold for automatic heavy swings. L grapples toward the quarry. Keep holding L to brace against incoming damage.
- **Twin cleavers**. Hold J for a four-hit string and swing in a vault for a critical. L launches a sky cut. It harvests extra parts during a break.
- **Castaway rod**. Harpoon targets from a distance. Each connected shot also adds tension to a bound line. L sets a net where Dora stands. Lure a monster across the net to trip it.

Techniques normally cost 50. Clean vaults and sustained attacks charge the gauge. Lunch restores 52 HP. Enzo rescues Dora once on regular hunts.

## Follow the bells

Each of eight grounds has a low-water and a high-water contract. Clear both to reach the next ground. Open **Tide chart** to pick a destination or walk off the western or eastern side of a shore and press E when the travel prompt appears. Wait by the centre piling for the opposite tide after unlocking it. Each of the sixteen story shores has one log, three shell and one brass in a chest.

| Island | Grounds | Local trick |
| --- | --- | --- |
| Sambal Sound | Tin Roof Pier, Blowfish Market, Boxing Jetty | Bait the slam, weave through volleys and time the second punch. |
| Rootwater | The Reed Chapel, Lantern Gorge, The Sawtooth Wreck | Watch the locked dive, stay inside the eye of a pulse and keep moving around delayed charges. |
| The Teeth | Old Customs House, Crown of the Deep | Tear the turtle’s armour and save a dodge for the Regent’s chained attacks. |

After the first hunt, breaking through the marks on the boss health bar starts a **tide test**. Read the prompt and watch the lower timer. Passing gives a stun, 19 HP, a plate break, brass and technique. A missed deadline returns you to the fight. Each species introduces its own test, from timing three vaults to following the real Admiral, returning pearls and chasing a moving safe spot among beams. High water and storms combine tests from different species.

Each cleared pair opens a **Black squall** variant with fewer lunches, a stronger current, falling lightning and a three-test fight. Storms are optional. Earn a star for victory, a second for breaking armour and a third for clearing in standard water with a break, 35 or less damage and a time under two minutes. The logbook tracks best stars, time, weapons used to win and the most tests passed for each tide.

## Life on the water

- **Crossings** take place on the first visit to a route after the starter hunt. Steer for fish. Hold K to widen the net at the cost of turning speed. A gold fish counts for three. Five catches without a spill earn a shell. A clean passage pays three more. Vault over mines, logs and whirlpools. A buoy resets the vault. Landing saves your haul and unlocks direct travel. Choose **Fish run** to revisit any charted route.
- **Village** takes fish and shell for four projects. The auction improves passage income, the noodle counter packs another meal, the sea post adds technique and the diving school unlocks one rescue on storm hunts once you find Uncle.
- **Workshop** spends brass and shell on six upgrades per weapon and five life jacket upgrades. Wear one trophy and one pact from any rows or match a pair for a set effect. There are eight sets.
- **Supper Club** opens four orders after 4, 10, 14 and 16 story tides. Draft one of three dishes before each course from a pool of twelve. Effects last for the entire order. Health, lunches, technique and remaining rescues carry over. Finish all courses in one sitting for shell, brass and a clear time. The final family reunion takes all eight storms in a row.

## Implementation and checks

`lib/kelong-game.ts` runs the deterministic 60 Hz simulation. The renderer uses the same aim points, widths, radii and test timers as hit detection. `kelong-logbook.ts` defines monsters, patterns and lore. `kelong-passage.ts` handles the seeded crossings and village. `kelong-supper.ts` handles multi-fight orders. The client at `app/kelong/page.tsx` handles menus, input and local saves. All illustrations, pose sprites and music are local to `public/kelong`. Web Audio provides gameplay cues.

Local storage key `kelong-king-v1` stores progression and settings on this browser. In-flight hunts, unfinished orders and unbanked catches are transient. If browser storage is blocked, progress lasts for the tab session.

From the repository root, run the isolated checks with the dev server already listening at the selected URL for the browser test.

```sh
node_modules/.bin/tsc lib/kelong-game.ts --target es2022 --module es2022 --moduleResolution bundler --outDir .checks --skipLibCheck --strict
node tests/kelong.mjs
node_modules/.bin/oxlint app/kelong lib/kelong*.ts
BASE_URL=http://localhost:3182 node tests/e2e/kelong.mjs
```

The deterministic test plays 24 contracts per weapon with a fresh profile, clears all 46 tide tests on each route through the campaign, completes the four Supper Club orders with each weapon, checks progression and exercises all 24 crossings. The browser test uses a fresh Chromium context for the starter hunt, pause, settings, trophy selection, persistence and first crossing. It then seeds a completed test profile in that context to exercise Supper Club and a high-water test. Set `SHOTS` to an existing directory to save screenshots.
