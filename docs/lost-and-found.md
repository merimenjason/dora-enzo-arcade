# Lost and Found, Changi

Game 135, at `/lost-and-found`. A courtroom-argument game at the lost-property counter under the Jewel's rain vortex at Changi Airport. Two travellers claim the same lost item, and Dora works out whose it really is. The neat mousedeer at the counter (airport staff waistcoat, lanyard) hears both sides. Each claimant testifies as a short row of statements. Dora can **press** a statement to hear more, or **present** an item from the luggage when a statement can't be true. A caught fib breaks that claimant's claim bar, and the other traveller gets the item back.

The twist is that the luggage is the witness. Before the hearing Enzo opens pockets, but only **five per case**, so choosing pockets is part of the game.

Everything else in the game is an animal: there are no Grumbles. Dora (cream-white fur, ruby eyes, pink inner ears) wears a navy blazer with an airport ID lanyard; Enzo (grey fur, dark eyes, pink inner ears) wears an orange hi-vis baggage handler's vest. Nothing on their heads.

## Where it happens

Cases 1 to 4 are named after the terminal each item was found in (T1 to T4). All four hearings take place at the same lost-property counter under the rain vortex. Case 5 moves up to the Canopy Bridge on the Jewel's top floor, where its item was found. That makes two painted stages, each a fixed camera with no scrolling.

## A case, step by step

1. **Intro card.** It names the item, where it was found and the case's one new thing, in one line.
2. **Opening claims.** Each claimant says one line about why the item is theirs. Both lines stay on screen during the pocket choice.
3. **Pockets.** The luggage shows its **seven** pockets. Each pocket has a name ("inside pocket") and an outward cue: the item's shape shows through the fabric as a soft shadow, and a one-line hint says what it feels like ("something round on a little stand"). Click a pocket and Enzo unzips it, playing his own unzip animation. The item drops into the strip at the bottom. Five pockets open, then the hearing starts. The choice is final for the case: an opened pocket stays open through restarts and saved games.
4. **Hearing.** One claimant testifies at a time. Both testimonies can always be switched to: click the other claimant, or press `Tab`. Pick a statement, then:
   - **Press** (free) asks for more. The claimant answers, and in case 2 onward a press can add a new statement to the testimony.
   - **Present** an item, or from case 3 two items together, against the picked statement. If the item shows the statement can't be true, the fib is caught. If not, the judge loses a little patience and says why that item doesn't fit.
5. **Verdict.** When a claim **breaks**, the mousedeer bangs her gavel, and the other claimant gets the item back with a happy pose. The card shows the case stamp, plus a star when no present went wrong.

## Five pockets: every choice wins

**The rule chosen: every choice of five pockets out of seven still has a way to win.** There is no re-open and no extra verb. Each fib that has to be caught has breakers in at least three different pockets (or, in case 3, three separate pairs). Leaving two pockets shut can never remove all of them. Choosing pockets still matters, because it decides which fibs you can catch and how you catch them. A pocket's cue tells you roughly what is inside, so the choice is informed, not a blind guess.

`tests/lost-and-found-bot.mjs` proves this. It plays every one of the 21 five-pocket choices in every case through the engine's own actions, and wins each one. The engine suite also checks the breaker counts directly.

## Fibs are facts, not hand-labelled pairs

Every statement that can be checked claims one fact, written as `attribute = value` (for example `from = alps`). Every item shows facts of its own (the boarding pass shows `from = bali`). A present **catches a fib** when the presented items show the same attribute with a different value. If the values match, the item **fits**, and that counts as a wrong present. If the item says nothing about that attribute, it is also a wrong present. The engine works this out every time, so no line or pair is hand-labelled. The tests check that:

- no item, and no pair, contradicts a statement the script marks as true;
- every fib has at least one breaker (and enough that every five-pocket choice keeps one);
- every wrong (statement, item) present gets a line that names what the item shows or doesn't show.

**Pairs (case 3 on).** Some things were torn in two. Each half shows nothing useful on its own. Presented together, the two halves show a fact.

**Kinds of fib.**

- A **break** fib ends the claim: the other claimant gets the item.
- A **white** fib (case 4 on) is a fib about something that isn't whose the item is. Catching it **cracks** the claim bar, the claimant owns up, and the hearing goes on.
- A **story** fib (case 5) cracks the claim. The claimant then tells a **new story**: the testimony is replaced by a second round of statements. Catching a break fib in the new story breaks the claim.

**End condition.** The hearing ends the moment a claim breaks, and the other claimant gets the item. Only the thief has break fibs. In the cases where both claimants fib, the owner's fibs are all white, so catching them only cracks the owner's bar. The owner always ends up with the item.

## Patience

The mousedeer's patience is four orchids, shown at the top centre between the claim bars. A **wrong present** wilts one orchid and shows a line saying why that item doesn't fit. Pressing, switching claimants, inspecting items and opening pockets are all free. When the last orchid wilts, the mousedeer calls a short **recess** (she sips her teh tarik). The hearing restarts: testimonies go back to the start, cracks are mended and all four orchids are back. **The opened pockets stay as they are.** Nothing else is lost.

## Wrong-present lines (generated)

| Situation | Line |
|---|---|
| The statement is vague (no fact) | "Harry's words are too vague to clash with anything. Press him for details." |
| The item fits the statement | "The pineapple tarts fit that: Ping's story holds up there." |
| The item says nothing about the statement's fact | "The durian keychain says nothing about where Flora flew in from." |
| Half of a torn pair on its own | "Half a postcard doesn't show enough on its own. Present it with its other half." |
| Two items that are not a pair | "Those two don't go together, and neither says anything about where Kopi lives." |

Each line is followed by "The mousedeer loses a little patience." The orchid count updates as it shows.

## Progression and the cases

There are five cases, unlocked in order. Each teaches one new thing, and its intro card says that thing in one line.

| Case | Item | Found at | New thing | Fibber |
|---|---|---|---|---|
| 1 | blue hard-shell suitcase | T1 arrival belt | open, press, present | left (flamingo) |
| 2 | double pram | T2 taxi stand | press for more: the fib only comes out when pressed | right (hornbill) |
| 3 | pet carrier (Kopi the tortoise asleep inside) | T3 departure hall | present two torn halves together | right (monitor lizard) |
| 4 | carry-bag of six durians | T4 heritage zone | both fib: a white fib only cracks a claim | left (macaque), plus a white fib from the right (civet) |
| 5 | camera bag | Canopy Bridge | a cracked claimant tells a new story | right (peacock), two stories |

Below, the **Shows** column is the facts an item shows. **Why a first-timer sees it** names the picture or caption on screen. Every caption is game text, shown under the item in the strip and full-size on inspect. Every picture is painted to match it.

### Case 1 · T1: the blue suitcase

Flora the flamingo (left, neck pillow, travel clothes) against Ping the pangolin (right, nervous, holding a passport).

Opening claims: Flora: "That's my ski-trip suitcase, darling. Hand it over." Ping: "Um... I think it's mine. I've just come back from the beach."

| # | Pocket | Cue | Item | Caption | Shows |
|---|---|---|---|---|---|
| 1 | front pocket | something soft and folded | batik shirt | A thin summer shirt with a bright batik print. | packed = summer |
| 2 | inside pocket | something round on a little stand | snow globe | A snow globe with a sunny beach and a palm tree inside. No mountains, no snow. | souvenir = beach |
| 3 | side pocket | a round tin | pineapple tarts | A tin of pineapple tarts with a little card: "For Grandma". | gift = grandma |
| 4 | zip pocket | a stiff paper corner | boarding pass | Boarding pass: from Bali (a beach and a palm tree) to Singapore, landed this morning. | from = bali |
| 5 | shoe pocket | two flat floppy shapes | flip-flops | Flip-flops, still sandy from the beach. | packed = summer |
| 6 | mesh pocket | a little spiky ball on a ring | durian keychain | A durian keychain. Cute, and very Singapore. | (nothing) |
| 7 | lid pocket | a slim book | crossword book | A crossword book, half done in pencil. | (nothing) |

| Statement (Flora) | Fact | Press | Breakers | Why a first-timer sees it |
|---|---|---|---|---|
| I flew in from the Alps this morning. | from = alps | "Snowy mountains, darling! I came straight off the slopes." | boarding pass | The pass shows a palm-tree beach and says Bali. |
| It's packed for my ski trip: thick, woolly things. | packed = winter | "Woolly jumpers, scarves, big socks. All very warm." | batik shirt, flip-flops | A thin summer shirt; sandy flip-flops. |
| I bought a snow globe of the mountains to remember it. | souvenir = mountains | "With a tiny skier inside. Gorgeous." | snow globe | The globe shows a beach and a palm tree. |
| And I never let my bags out of my sight. | (vague) | "Well... except at the coffee shop. Briefly." | none | |

Ping's statements, all true: "I've just come back from a beach holiday in Bali." (from = bali), "I bought pineapple tarts for my grandma." (gift = grandma), "I was so tired I left it by the belt. I'm sorry." (vague).

Breakers are in 4 of the 7 pockets, so every five keeps at least two. When she breaks, Flora says: "Fine! Mine's the pink one with the feathers. I just liked the blue one better."

### Case 2 · T2: the double pram

Bishan the otter mum (left) against Harry the hornbill (right).

Opening claims: Bishan: "My pram! I put my two pups down for one second at the taxi stand!" Harry: "Nonsense. That pram is mine, and I push my baby in it every day."

| # | Pocket | Cue | Item | Caption | Shows |
|---|---|---|---|---|---|
| 1 | under-seat basket | two soft shapes, the same size | two blankets | Two matching baby blankets, one with a blue fish, one with a yellow fish. | babies = two |
| 2 | cup holder | two bottles side by side | two bottles | Two baby bottles, one for each baby. | babies = two |
| 3 | hood pocket | a flat card | photo strip | A photo-booth strip: an otter mum with two otter pups, all smiling. | babies = two, baby = otter |
| 4 | side pouch | a crinkly packet | fish biscuits | Fish-shaped biscuits for little ones, half eaten. | snack = fish |
| 5 | handle bag | something that rattles | fish rattle | A rattle shaped like a little fish. | (nothing) |
| 6 | seat pocket | a small round tub | nappy cream | A tub of nappy cream. | (nothing) |
| 7 | footmuff pocket | something squeaky | rubber duck | A squeaky rubber duck. | (nothing) |

Harry's starting statements are all vague. A present against them gets the "too vague, press him" line. Pressing adds the statement that can be caught.

| Statement (Harry) | Fact | Press | Breakers | Why a first-timer sees it |
|---|---|---|---|---|
| That pram is mine; I push my baby in it every day. | (vague) | "My one and only baby, little Hettie." Adds: **I have just one baby, little Hettie.** | | |
| ↳ I have just one baby, little Hettie. | babies = one | "Just the one. One is plenty." | two blankets, two bottles, photo strip | Two of everything; the photo shows two pups. |
| My baby looks just like me. | (vague) | "Same eyes, same beak." Adds: **Hettie's a hornbill chick, with a beak like mine.** | | |
| ↳ Hettie's a hornbill chick, with a beak like mine. | baby = hornbill | "A fine big beak, even at her age." | photo strip | The photo shows otter pups, not a chick. |
| I'd know that pram anywhere. It's blue. | colour = blue (true: the pram is blue) | "Blue as the sky, with a hood." | none | |

Bishan's statements, all true: "I put it down for one second at the taxi stand." (vague), "It's a double pram, for my two pups." (babies = two), "They love their fish biscuits." (snack = fish).

Breakers are in 3 of the 7 pockets, so every five keeps at least one. When he breaks, Harry says: "All right, all right. Mine's the green one. With one seat."

### Case 3 · T3: the pet carrier

Teo the tapir (left) against Monty the monitor lizard (right). Kopi the tortoise is asleep in the carrier under a blanket, so nobody can see him. The intro card says: "Kopi the tortoise nibbles paper, so some things in here are torn in two. Click one half, then its other half, and present both together."

Opening claims: Teo: "My Kopi! I've looked after him since he was an egg." Monty: "Your Kopi? That's my tortoise, in my carrier."

| # | Pocket | Cue | Item | Caption | Shows |
|---|---|---|---|---|---|
| 1 | lid pocket | a glossy photo card | photo, left half | Half a photo, torn down the middle: a smiling tapir. | (half of the photo) |
| 2 | side pocket | a glossy photo card | photo, right half | Half a photo: a little tortoise in a party hat. | (half of the photo) |
| 3 | back pocket | a stiff postcard with a stamp | postcard, left half | Half a postcard: a wooden house on stilts in a jungle. | (half of the postcard) |
| 4 | front pocket | a stiff postcard with a stamp | postcard, right half | Half a postcard: a tortoise peeking out of a round window. | (half of the postcard) |
| 5 | mat pocket | crinkly crayon paper | drawing, left half | Half a crayon drawing: a smiling tapir's head and a big egg in a nest of leaves. | (half of the drawing) |
| 6 | strap pocket | crinkly crayon paper | drawing, right half | Half a crayon drawing: a tapir's back and tail, sitting very still. | (half of the drawing) |
| 7 | bottom pocket | something leafy and crunchy | lettuce | A bag of fresh lettuce: tortoise lunch. | food = lettuce |

Each pair is painted as one whole picture and torn in two by the cutter along a jagged line. The torn edges match on screen.

| Pair together | Shows |
|---|---|
| photo halves | the tapir hugging the tortoise at his birthday: kopi-and-tapir = friends |
| postcard halves | Kopi at the window of the jungle stilt house: home = jungle |
| drawing halves | the tapir keeping the egg warm: hatched-with = tapir |

| Statement (Monty) | Fact | Press | Breakers | Why a first-timer sees it |
|---|---|---|---|---|
| Kopi's been mine since the day he hatched. | hatched-with = monitor | "I kept his egg warm myself. Under my tail." | drawing halves together | Put together, the drawing shows a tapir keeping the egg warm. |
| We live on a houseboat by the sea. | home = boat | "Waves, seagulls, the lot." | postcard halves together | Put together, Kopi is at the window of a jungle house. |
| Kopi has never even met that tapir. | kopi-and-tapir = strangers | "Never! He's shy of tapirs." | photo halves together | Put together, the tapir is hugging Kopi at his party. |
| He eats only lettuce, like any good tortoise. | food = lettuce (true) | "Crunchy and green." | none (the lettuce fits) | |

Teo's statements, all true: "Kopi hatched in my garden, and I kept his egg warm." (hatched-with = tapir), "We live in a little stilt house in the jungle." (home = jungle), "He nibbles paper. Sorry about the mess." (vague).

There are three disjoint pairs. Leaving two pockets shut breaks at most two pairs, so one whole pair is always left. When he breaks, Monty says: "Okay. I just wanted a tortoise. Kopi seemed so calm."

### Case 4 · T4: the bag of durians

Mac the macaque (left) against Auntie Musang the civet (right). Both are fibbing. The intro card says: "Both of them fib. A small fib only cracks a claim; a fib about whose durians they are breaks it." Catching Auntie Musang's small fib is optional: it shows the crack, but the case is won by breaking Mac.

Opening claims: Mac: "Those durians are mine. Fresh off my own tree." Auntie Musang: "Aiyo, my durians! Six of them, for the family dinner."

The bag on the counter visibly holds six durians.

| # | Pocket | Cue | Item | Caption | Shows |
|---|---|---|---|---|---|
| 1 | lid flap | a small paper slip | stall receipt | A receipt from a durian stall: 6 durians, paid this morning. | got = bought, count = 6 |
| 2 | side pocket | a folded paper bag | stall bag | A paper bag with a picture of a durian stall on it. | got = bought |
| 3 | ribbon pouch | little paper tags | price tags | Six little price tags, snipped off the durians. | got = bought, count = 6 |
| 4 | corner pocket | something spiky and light | empty husk | An empty durian husk. Someone has eaten one already! | eaten = one |
| 5 | napkin pocket | something soft and sticky | sticky napkin | A napkin with a sticky durian smear and a civet paw print. | eaten = one |
| 6 | back pocket | a folded card | dinner card | A card: "Family dinner tonight! Bring durians." with a drawing of a civet family. | for = family |
| 7 | strap pocket | something cold | ice pack | An ice pack, still a little cold. | (nothing) |

| Statement (Mac) | Fact | Kind | Press | Breakers | Why a first-timer sees it |
|---|---|---|---|---|---|
| I picked them from my own tree this morning. | got = picked | break | "Climbed up myself. Very spiky." | receipt, stall bag, price tags | All three show they were bought at a stall. |
| There are eight of them; I counted twice. | count = 8 | break | "Eight. Definitely eight." | receipt, price tags | The receipt and the six tags say six (and six sit on the counter). |
| I'm taking them home to eat all by myself. | for = self | break | "Every last one. No sharing." | dinner card | The card is an invitation to a family dinner. |

| Statement (Auntie Musang) | Fact | Kind | Press | Breakers | Why a first-timer sees it |
|---|---|---|---|---|---|
| I bought them at a durian stall this morning. | got = bought (true) | | "Best stall in Geylang, you know." | none | |
| They're for our family dinner tonight. | for = family (true) | | "The whole family is coming." | none | |
| And I haven't eaten a single one. Not even a taste! | eaten = none | **white** | "Not one. I promise." | empty husk, sticky napkin | An empty husk; a smear with a civet paw print. |

When the white fib is caught, Auntie Musang's bar **cracks**: "Aiyo, okay lah. I ate ONE on the train. But they're still my durians!" The mousedeer: "A fib, but not about whose durians they are. Your claim is cracked, Auntie, not broken." Mac's breakers are in 4 of the 7 pockets. When he breaks, Mac says: "Fine. My tree only grows rambutans anyway."

### Case 5 · Canopy Bridge: the camera bag

The hearing moves up to the Canopy Bridge. Kiki the kingfisher (left, owner) against Percy the peacock (right). The intro card says: "Some claimants don't give up after one crack. Catch a fib and they'll tell a new story; catch a fib in that one too."

Opening claims: Kiki: "My camera bag! I was taking pictures of the rain vortex from up here." Percy: "Your bag? Darling, I am the photographer here."

| # | Pocket | Cue | Item | Caption | Shows |
|---|---|---|---|---|---|
| 1 | lens pocket | a heavy round tube | zoom lens | A long zoom lens for faraway things. | (nothing) |
| 2 | photo sleeve | a stack of flat squares | instant photos | Instant photos of the rain vortex, taken from high up on the bridge. A blue wing tip sneaks into one corner. | where = bridge, feather = blue |
| 3 | ticket pocket | a stiff paper corner | Canopy Park ticket | A Canopy Park ticket for the bridge, stamped 2 o'clock today. | where = bridge, time = 2 |
| 4 | strap pocket | something small and fluffy | blue feather | A small, bright blue feather. | feather = blue |
| 5 | inner pocket | a crinkly packet | fish snacks | A packet of dried fish snacks. | (nothing) |
| 6 | side pocket | a small notebook | sketchbook | A sketchbook of birds, signed with a little drawing of a kingfisher. | signed = kingfisher |
| 7 | lid pocket | a folded paper | park map | A map of the Canopy Park with the bridge circled in pen. | where = bridge |

**Percy's first story:**

| Statement | Fact | Kind | Press | Breakers |
|---|---|---|---|---|
| I've been photographing the gardens downstairs all morning. | where = downstairs | story | "Flowers, fountains, all on the ground floor." | instant photos, ticket, map |
| I never set foot on this bridge today. | where = downstairs | story | "Heights make my tail droop." | instant photos, ticket, map |
| And I'd never leave my lovely bag behind. | (vague) | | "Never ever." | none |

When it cracks, Percy says: "Fine! I WAS up here. But it's still my bag." His **new story** replaces the testimony:

| Statement | Fact | Kind | Press | Breakers |
|---|---|---|---|---|
| Every feather in that bag is one of mine: green and gold. | feather = green | break | "Look at me. Green and gold everywhere." | blue feather, instant photos |
| I signed my sketchbook with my lovely tail. | signed = peacock | break | "A little fan of feathers on every page." | sketchbook |
| I only came up at 4 o'clock, after the rain. | time = 4 | break | "Four on the dot." | ticket |

Kiki's statements, all true: "I was taking pictures of the vortex from the bridge." (where = bridge), "I dropped a feather when I put the bag down." (feather = blue), "I always sign my sketches with a little kingfisher." (signed = kingfisher).

The first story's breakers are in 3 pockets (photos, ticket, map), and the new story's are in 4 (feather, photos, sketchbook, ticket), so every five pockets keeps one of each. When he breaks, Percy says: "Oh, all right. I only wanted to look like a real photographer."

When case 5 is won, the ending card plays. Every owner has their item back, waving under the vortex.

## Scoring and the save

Winning a case stamps it in the lost-property logbook. A case won with no wrong presents also earns a star. Case N+1 opens when case N is stamped. A recess is never a loss.

`localStorage` key `lost-and-found-v1`:

```ts
{ v: 1, done: number[], stars: number[], sound: boolean, open: Record<string, number[]> }
```

`open` maps a case id to the pockets opened in it, so leaving mid-case and coming back keeps the pockets. The hearing itself restarts. `open` is cleared for a case when it is won, so replaying a case starts at the pocket choice. The loader drops anything malformed, out of range or more than five long. Bump the key's version if the shape changes.

## Controls

Desktop only, mouse and keyboard; there is no phone layout.

- **Mouse:**
  - Pockets: click a pocket to open it.
  - Hearing: click a claimant or their bar to hear their testimony, click a statement to pick it, then **Press** or **Present**. Click an item in the strip to pick it (from case 3, click a second item to add it), and click **Inspect** to see it full size.
- **Keyboard:**
  - Pockets: `1`–`7` open a pocket, and `Enter` starts the hearing once five are open.
  - Hearing: `↑`/`↓` pick a statement, `Tab` (or `←`/`→`) switches claimant, `1`–`5` pick an item (from case 3, a second number adds a second item, and pressing a picked number again drops it), `Q` presses, `E` or `Enter` presents, `I` inspects, `Esc` pauses.
  - `Enter` or `Space` closes any card.

## Checks the tests must make

- `tests/lost-and-found.mjs`, the engine suite:
  - the fact rules;
  - no item or pair contradicts a true statement;
  - every fib has a breaker;
  - breaker counts keep every five-pocket choice winnable;
  - every wrong present has a generated line;
  - press reveals, white cracks and story rounds;
  - patience and recess, where a recess keeps the pockets;
  - the progression and the first case of each new thing;
  - the save loader and determinism.
- `tests/lost-and-found-bot.mjs`, the solver bot:
  - for every case, plays all 21 five-pocket choices with the engine's actions only (press everything, then present only facts it has seen) and wins each without a wrong present;
  - a careless player presents everything at random, gets recesses, and still wins with the same pockets;
  - an idle player loses nothing.
- `tests/e2e/lost-and-found.mjs`: muted Chromium from the menu card. It clicks every player action, checks that poses change and that the text on every card reaches 4.5:1 contrast.

## Art manifest

Everything visible is painted with Codex. The references are the mock-up `arcade-protos/court-mock/changi.png` and `ref-pair.png`, with sources, prompts and the cutter in `arcade-protos/lost-and-found/`. Output goes to `public/lost-and-found/*.webp`, with the frame table in `lib/lost-and-found-atlas.ts`. Sheets are batched to save painter quota.

| Sheet | Frames |
|---|---|
| `bg` | the lost-property counter under the rain vortex (cases 1 to 4) |
| `bridge` | the Canopy Bridge, with the vortex falling beside it (case 5) |
| `title`, `ending` | title painting; ending: every owner reunited with their item under the vortex |
| `doraA`, `doraB` | Dora: idle ×2, press (leaning in, paw at chin) ×2; present (both paws held up) ×2, inspect (peering close with a magnifier) ×2; cheer ×2, oops ×2 |
| `enzoA`, `enzoB` | Enzo: idle ×2, unzipping a pocket ×2; handing an item over ×2, cheer ×2; shrug ×2, peeking into the bag ×2 |
| `judge` | the mousedeer: calm, blink, listening, frown, gavel up, gavel down, recess (teh tarik), smile |
| `clA`–`clE` | per case, both claimants: testify, pressed (nervous), shock (crack), end (owner hugs the item / fibber sheepish) |
| `goods` | the five disputed items: suitcase, pram, pet carrier, durian bag, camera bag |
| `itemsA`–`itemsC` | the 35 evidence items (case 3's three pictures painted whole, then torn by the cutter) |
| `ui` | claim bar, crack overlay, broken bar, orchid, wilted orchid, zipped pocket, open pocket, testimony card, inspect tag, gavel burst, star, case stamp |

The menu icon is `art/arcade-icons/single-lost-and-found.png`, painted with the house-style prompt and Pips and Market as references.
