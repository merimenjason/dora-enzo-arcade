# Platform Pals

Run a Singapore MRT station with Dora and Enzo at `/platform-pals`. The game opens in Heartland Beginnings at Chinchilla Grove. Tap **More → New game** for seven other starting conditions, including an unlimited sandbox. Choosing a scenario only replaces your station after confirmation.

## Your first shift

1. Tap the yellow plus next to Kaya Toast. Check the preview, then press **Build Kopi**. The heart between the two shops marks Singapore Breakfast. It earns an extra 40% in the morning, but slows the gates during breakfast.
2. Spend hearts on Enzo in **Staff** to shorten gate delays. Check the sun or rain icon for the shift forecast.
3. Start rush hour. The red button opens a fast lane for five seconds or calls a train forward when the platform fills. It takes nine seconds to recharge. A fault takes priority and you can fix it immediately.
4. Watch for red exclamation marks. Tap a rider to see their patience, destination plot and spending. The queue count shows how many are still at the gates. Riders on the platform need time to reach their boarding spot.
5. Check the report and change your station before the next shift. Each shift lasts 48 seconds at normal speed, or 12 seconds at 4×. Open a panel to stop the clock. Space starts or helps, P pauses and Escape closes an ordinary panel or cancels a placement.

## Building a railway

- **Shops** has 18 buildings. Each can appear once. Plots 1 and 2, 3 and 4, and 5 and 6 form pairs in each wing. The last pair is beyond the gates. Underground City starts without the first wing’s platform plots. Tap a shop to upgrade it, sell it for 70% or swap it for free. The **My plots** list works with a keyboard, including swaps. Wing B adds six plots and shares the same platform, trains and crew.
- **More → Set book** has clues for 60 pairs. A discovery stays in the book. A pair must be together for its effect to apply. Sales bonuses gain ten percentage points at four and ten completed shifts together. Some neighbours have drawbacks. A fan next to durian raises sales at the cost of three more seconds of patience.
- **Staff** has eight crew members. Dora and Enzo start on duty. Hire with cash and train with hearts up to level five. Trains earn hearts when passengers board.
- **Lines** opens six connections in order. Each brings more demand and raises ticket prices by a dollar. Switch your home station among the connected locations, keeping your layout. Last Train Home stays at Marsey Bay. All stations host Marsey Con at the bay on convention shifts.
- **Lines → Trains & gates** adjusts frequency, carriages and gate speed. Local has more seats. Express comes more often and costs more. The till pays the timetable, rent, wages and any repairs at closing. A $100 minimum cash balance keeps the next shift playable.
- **Forecast** shows the boarding target, event and rotating rival contest. Meet the target for $100 and win the contest for another $150. The four contests measure ridership, sales, hearts and the longest gate queue. The queue contest also requires meeting the boarding target.

## Fifteen years

Four shifts make a year. Every year a commuter has a different request, visible in the forecast and stamp book. Meet it in any one shift that year for $500 and a stamp. Each stamp is worth 300 points at the final review. One reputation point per rider, plus fountain bonuses, gives stars at 28, 150, 430 and 1,100 points.

After shift 60, the review combines stamps, ridership, awards, discoveries, connections, stars and operating profit. Continue into year 16 or take your set book, 50 bonus hearts and up to $2,000 into New Game+. Sandbox continues without a review.

## Saves and checks

The arcade keeps one local save per browser and origin under `arcade-platform-pals-v1`. It includes the queue, event, train clock and random seed. A live save reloads paused. The standalone preview uses a separate save. Sound effects are optional. All station art, characters and the Jersey font are served locally from `public/platform-pals/`. The font licence is in `OFL.txt`.

- [Engine](../lib/platform-pals-game.ts) advances in fixed 40 ms steps with a seeded random stream. [Scene](../lib/platform-pals-scene.js) draws the canvas. [UI](../app/platform-pals/ui.js) handles panels, input and storage.
- `npm run test:platform-pals` checks placement, pairs, economy, faults, deterministic resumption and transitions. `npm run bot:platform-pals` also plays 60 shifts in each scenario. The bot invests in gates and capacity early and uses assistance throughout.
- With the arcade running, `npm run test:e2e:platform-pals` checks touch and keyboard controls, reloads, reports, the second wing and arcade navigation. Set `BASE_URL` if the dev server is on another port.
