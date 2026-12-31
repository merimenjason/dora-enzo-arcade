# Lend Me Your Thunder

Game 159 in the arcade menu, added on 31-12-2026. Route `/lend-me-your-thunder`. Built on 30-12-2026 and 31-12-2026, and changed after three strangers played it.

Dora catches a bolt from the sky on a rod, with Enzo on her back, and throws it through a crowd. It jumps from one to the next. Five islands, each a crossing (three floors with three different jobs) and a beast.

## The rules in short

- **Arrows** run, always, and mean the same with the rod up. **Hold Space** calls the bolt, **let go** throws it. **Shift** dashes. **Esc** pauses.
- **Long enough, and it touches the goal.** What counts is the length of the whole lit chain, and that any part of it, a lit creature or the line between two, meets the ring of the goal (`meets`, `goalR`). It is judged when she throws and again until the thunder comes (event `met`), so a goal that moves into the bolt is hit too. It does not have to end there. Where there are several goals at once (`goal.all`), every one has to be touched. `tests/thunder.mjs` judges every throw by exactly this.
- **A longer chain counts twice, a very long one three times**: two or three wounds, masts or steps from one throw. `Goal.steps` holds what each asks: twice is double the need or nine tenths of the whole crowd, whichever is less, and never less than three more; three times is offered only where the crowd is long enough (spirals and `snake`, which ask for 9 to 11). So whatever is shown can be reached. Under the goal's number stand as many small lamps as there are steps, the ones that are won lit, with the next number beside them.
- **Nothing won is lost**: what counts twice or three times takes that many crowds, and on the last crowd of a floor the rest goes ahead to the next floor (`g.ahead`). A long line that can count three times is never the one that is skipped.
- **A throw that does nothing says why**, where all her words are, top left: "Too short: 9 of 12", "Did not touch a hoof". Only a break in the row is said at the break itself: "A gap!" (`gapOf`), and while she holds, its two broken ends are drawn there.
- **What is lit is what flies.** The path (`g.path.links`) is kept from tick to tick and only grows; `lit` of its links are thrown. In the tick of letting go nothing is chosen.
- **Crowds stand in lines** (`thunder-shapes.ts`): wave, zig, hook, eight, spiral, stairs, horns and so on. The chain begins at the murk nearest to her, and only there; while she holds and walks, the beginning walks with her, and what holding has added stays. A line lies so that every goal can be reached from its end (`lean`). Starting at an end gives the whole line, starting in the middle about half. `cuts` are breaks that only a bolt held long goes over. So the hand looks for the end of the line, and that is why standing still loses. A ring must therefore never lie at the end of its line: where it did (the first floor of Heron Island), running to the ring and throwing from there won two times in three. `tests/thunder.mjs` tries that on every round from the third on, with the goods one has by then.
- **A finished chain is never wasted without a warning.** The place where the Eel's head or a leg of the Storm comes next opens beforehand (`COMING`: 1.5 s and 0.6 s, `opened()`): its ring draws itself closed, the water boils, a tone rises, and the goal counts from the first moment. No head leaves while a throw is on its way.
- Whatever hurts is marked a full second or more before. While her own bolt flies and strikes nothing hurts, and nothing new begins under her for another 0.6 s (`Game.lull`). What would fall in that time is not left lying there: pink that is drawn hurts, in the dark too (`spared`). While she holds a bolt nothing new comes down on her unless a dash still leads out of all of it (`fair`), and a dash keeps the bolt and the beginning of the chain (`Player.pin`); running out of pink does not turn it. Lime circles never hurt.
- From the third island on the murk hunts together: one jumps at her and more of them come down in a ring round her, with gaps to run out through (`volley`, `SIDES`, `PACK`, `HUNT`); on Heron Island they land wider, and two more jump for where she has run to (`WIDE`, `MORE`). While the rival aims, one jumps for the nearest way out of its line. And from there on no floor hands out a heart: only a chain that counts three times brings one. After a big blow of a beast the next one jumps for the nearest way out (`pin`, `wayOut`): there is always another.
- Leap, Homecoming, Anchor, Bolt Ride: one from each of the first four beasts, two are carried. Homecoming: a chain that ends beside her comes back, and the next one is free and twice as strong. Bolt Ride: whoever she knocks over on the ride adds to the next chain, 6 at most. The road (`roadOf`, `STAYS`, `NEAR`) is drawn only where it can be ridden, on firm ground and near enough, and never on the boat. With a bolt in her hand Shift is always the dash that keeps the bolt, and the road is dim; a ride ends with 0.9 s of calm. Without these two the Storm was won 40% of the time with Bolt Ride and 66% without; with them it is 65% either way. Leap (`fork` in the code): whoever takes a whole line to its end goes on to the nearest end of the next one; from the middle nothing leaps.
- A lost stage goes on from the last floor, or with the wounds the beast already has, less one. Each loss in a row lowers what is asked by 9%, three times at most.

## Colours

One look per meaning: **lime** is the bolt and everything it will hit; one thin **pale** ring is the goal, lime once letting go works; filled **magenta** (`#ff2fd0`) is danger, its edge where it hurts, and nothing else is magenta. The time left while holding is on Dora herself. No other rings on the ground.

## The jobs

No job follows itself. `lib/thunder-jobs.ts` holds what each one does.

| Job | What to do |
| --- | --- |
| Mast | One chain through the mast |
| Pair | One chain through both masts at once; the last one of all has three |
| Thief | The lamp is carried through the crowd, and its bearer runs from her light (`FRIGHT`): drive it into the line, then throw |
| Escort | A chain opens a lane, and two friends run on through it to their next stop. Three throws |
| Mast, by her light | The crowd has no line of its own: it comes after her light and stands where she ran. She draws the line herself (`Beat.moth`) |
| Mast and pair, on the tipping stone | The stone tips to where she stands, and the crowd slides there. She heaps it up on the goal and then finds an end to begin at (`Beat.tilt`) |
| Glass | A chain over the water to the first post, then one all the way to the far mast; the water turns to glass, and she runs over it before it breaks |
| Duel | The rival is the goal, and throws through the same crowd at her. Whoever throws first through those it aims with has beaten it to it. It also steals from the crowd |

| Island | First floor | Second floor | Third floor | The beast, and what it does after 6 wounds (the Eel 7) |
| --- | --- | --- | --- | --- |
| Elk | mast | thief | pair | hooves; then it rears, and the hooves come three times running, left and right in turns |
| Bell | mast (sleepers) | glass | escort | strings; then it turns over: the crown is the goal, and the strings whip across the floor |
| Heron | pair (water) | duel | mast, the last crowd by her light | one leg; then it takes off and comes back with the wind |
| Eel (dark) | mast by her light | glass | thief by her light | the head; then its back closes a ring round her, with one way out |
| The Eye | mast on the tipping stone | duel | pair on the tipping stone | legs, and its own bolts fall in lime circles: caught with the rod up each adds 8 to the chain at once; then its shadow puts out every light but hers, and the crowd comes after her (`shade`): three throws, to the nearer leg, to the other one, and past two big ones (`Beat.leg`); then it looks at her, and its look follows her; last, one chain through all four friends |

`Isle.pace` is how much sooner everything comes at her than on the first island, `Isle.ask` how much longer the chains must be than the table says (spirals and snakes stay as they are). `Isle.fury` belongs to the beast alone: how much sooner its next blow comes, how much of the warning is left (never less than 1.1 s), how wide it strikes.

## The nights on the boat

Before every island from the second on, once: a night of about a minute on a boat that sails by itself (`Game.sail`, `Isle.boat`, `lib/thunder-boat.ts`; drawn by `lib/thunder-sea.ts`). Nobody steers and nothing is raced. She runs about on the deck and throws from there with the same keys. The next beast stands ahead and comes nearer with everything that burns. There is no card: it goes straight on to the island, and a lost night starts again at once from the crowd she was knocked down by (`Save.sea` keeps which nights are over, `Save.from` how far).

| Before | Name | What is its own |
| --- | --- | --- |
| Bell | The Swell | The crowd swims in lines that rise and fall. Whoever is in a trough is out of reach, and bites nobody; whoever is lit already stays lit. Buoys go by left and right. Half way the swell turns round |
| Heron | The Drowned Town | Two rows of roofs with a gap as wide as the boat. Only the ship's iron mast closes it, when the gap is beside it. The end to begin at is astern, the steeple ahead |
| Eel | The Long Back | Three arches come up along the line, tremble for a second and go down. Every arch one chain touches counts (`Goal.each`). In the second half the crowd swims after her light and lines up along the rail where she runs. The tail comes down across the deck |
| The Eye | The First Bolts | Bolts fall on the deck in lime circles. Caught with the rod up, each adds 8 to the number. The goal is a spout. The four beasts of before swim along |

Each night has one more thing to do than throwing, and is over after 65 to 80 seconds. In The Drowned Town it is a danger: from the second street on the bell tolls once in every street, and two seconds later a wave comes over the rail on the side where she stood (`SURGE`, the event `toll`).

What is seen: `thunder-hull.ts` (the boat, carved), `thunder-swell.ts` (the swell, and the wave that curls over the rail), `thunder-ship.ts` (mast, sail, lantern, rudder), `thunder-sea.ts` (what comes past).

After a boat night the island keeps still for three seconds (`QUIET`).

Buoys and roofs that go by are not lost: another one comes with the same number (event `past`).

## Coins and presents

Coins come from throws; the shelf stands on the card after every stage, one screen, prices fixed. The numbers are in `WARES` (`thunder-world.ts`); they are set so that every visit offers something to buy, and most a choice of two.

| Ware | Prices | What it does |
| --- | --- | --- |
| Long Arm (`reach`) | 200, 700, 1300 | Wider gaps; from the second step on every chain gets 2 more |
| Thick Fur (`heart`) | 300, 1000 | One more heart |
| Second Strike (`quick`) | 250, 950 | Hold on, and every further bolt from the sky adds 2, then 4 |
| Firm Paws (`grip`) | 250, 900 | Holds longer; once in a fight the rod takes a blow for her; from the second step on a blow still costs a heart, but the bolt stays |

After the Storm there is no card and nothing to buy: it goes down into the sea behind the island (`thunder-fall.ts`), and where it sank the light comes up; then Dora and Enzo from near, with the first line, then the open sky over all five islands, the other line, and the end; from then on the title is by day. The stall by day sells nothing: Nib gives one thing on every island, once (three colours for the bolt, then 300 coins).

## Files

- `lib/thunder-world.ts`: islands, crowds, wares, powers. Data only. `B(need, shape, how many, { cuts, bite, at, … })`.
- `lib/thunder-state.ts` (numbers and state), `thunder-shapes.ts` (the lines crowds stand in), `thunder-path.ts` (which way the bolt goes, and what counts), `thunder-jobs.ts` (the jobs), `thunder-foes.ts` (the murk), `thunder-beasts.ts` (the five), `thunder-boat.ts` (the nights at sea), `thunder-game.ts` (one tick). 60 ticks a second, seeded, no DOM. What the picture and the sound need comes out as events in `g.ev`.
- `lib/thunder-bot.ts`: players made of code, slow to answer, and lazy ones. `lib/thunder-save.ts`: the save (`lend-me-your-thunder-1`).
- `lib/thunder-scene.ts` (what is drawn, camera), `thunder-land.ts` (sky, sea, sand, daylight), `thunder-bolts.ts` (lightning, rings, numbers), `thunder-bits.ts` (dust, sparks, coins), `thunder-crowd.ts` (the murk, instanced), `thunder-sea.ts` (the boat and what comes past it), `thunder-glass.ts` (the road of glass), `thunder-jelly.ts` (what glows in the water beside the stepping stones of the dark island), `thunder-light.ts` (the one door for flashes), `thunder-load.ts` (shaders made ready without holding up the page).
- `lib/thunder-rig.ts`: **every joint and pivot of every character**, and the order in which the bolt climbs them. `thunder-chin.ts` poses Dora, Enzo and the islanders, `thunder-figs.ts` the beasts.
- `lib/thunder-sound.ts`: all sound is made in code. It is opened while the page loads: opening it takes a tenth of a second, which was a hitch when the first key did it.
- `app/lend-me-your-thunder/`: page and loop, `hud.tsx` (what is said, and when), `panels.tsx` (title, pause, card, shelf, board, ending).

## Bodies

The sculpted bodies lie in `public/art/thunder/`: `<name>.bin` (shape, bones and weights, meshopt) and `<name>.webp` (its colours), packed by `art/thunder/pack.py`. `lib/thunder-model.ts` fetches and unpacks them.

- **The joints are the bones.** `rowsOf()` turns the bones of a file into the joints of a `Rig`, and `skinned()` hangs the skin on them. At rest every joint lies along the axes of the figure, so a pose turns about the figure's own axes. The tables in `thunder-rig.ts` stand in for a beast until its body has come, and hold the parts that are no bones: strings, coils, spouts, clouds.
- **Left and right** change sides in one place only, `other()`: L in the files is the figure's own left (+x), L in the rules is the side of -x.
- Sculpted legs do not hang straight. `step()` puts a hoof or claw on the spot the rules give, and keeps it level.
- The bolt lights bones: `boneLight()` holds one number for each, the skin mixes them by its weights, and `stone()` turns that into veins and glowing ice. Some of it stays until the beast falls.
- The murk is one draw call, moved in the shader (`thunder-crowd.ts`); the brutes and the calf have bones. The Bell's strings and the spouts are tubes bent anew every frame, the clouds are soft lumps that face the eye (`thunder-wet.ts`).
- Fetched before the title: Dora, Enzo, the tail, the Elk, the murk and the brute. Every other beast one island ahead, all of them for the last throw.

## Paint

`thunder-paint.ts` holds the materials, each for the night, for the moment of a bolt and for the day; every number they share is in `U`. Whatever could stand before Dora is made with `clearOf()`, which cuts a hole for her. Where a bolt strikes, burnt glass grows and is still there when one walks over the island in the morning (`Bits.garden`). The tiles of the cards, slate and driftwood, come from `art/thunder/cards.py`.

Dora's painted cape goes with her chest; the one that flies is a cloth of its own (`cloak` in `thunder-chin.ts`) with `blow` for the wind in it. Round her and Enzo there is a pale edge that nothing covers: both leave a mark in the stencil, and the same shapes, a little larger, are drawn over everything except that mark. The mark and the edge use two different numbers on purpose (see the note at `PAIR`).

The bolt from the sky is `strike` in `thunder-bolts.ts`: 52 pieces of uneven length whose corners are shared, so none opens.

The last look (`close` and `seen` in `thunder-scene.ts`): when the day has come after the Storm, a cut to Dora and Enzo from near for a little more than four seconds, then a cut back and out over the five islands. Dora's line is `Blue` in `panels.tsx`.

`prepare` in `thunder-scene.ts` draws the next island's beast, too small to see, while one walks in the sun, and the four friends from the last boat on, so that every shader is there before the night begins. Under WebGL 2 the last part of a shader is built when it is first drawn, so there a Start that comes too early waits on the title until the card has caught up (`settled`, five seconds at most). `Loader` leaves out whatever has no shader yet: without this a body came seconds after its head.

What a leg is told to reach (`reach` in `thunder-rig.ts`) is in the space the beast stands in, so a beast may be moved or made small.

## Flashes

`Light` lets two rises through in any 1.15 s, one with "Gentle flashes", at 0.22 of the strength. Gentle also takes the halo off bolts and rings (`U.soft`): without that, three bolts from the sky were a flash by themselves. Measured on video over a quarter of the screen: two a second at worst, one when gentle.

## Checks

- `npm run test:thunder`: the rules (quick), about two minutes. `npm run bot:thunder`: all of it, every stage and the whole road.
- `tests/thunder-bot.mjs --stage= --kinds= --n= --wares=reach:1 --powers=fork,home`, `tests/thunder-road.mjs --kinds= --n= --hard`.
- `npm run test:e2e:thunder` with `BASE_URL`: every screen and key in a browser, without a window.
- For testing: `?round=1` to `10` begins at that round with the coins, wares, presents and powers a casual player has by then; 3, 5, 7 and 9 begin with the boat, and `&land` skips it. Also `?stage= &powers= &coins= &gentle &gl &seed= &bot=`, and `window.__thunder`.
