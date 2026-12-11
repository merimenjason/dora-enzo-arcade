// Otter Defence (game 134): the five cases as data. docs/otter-defence.md has the same tables with the reasoning.
// Every item says what its card shows (`card`) and, in one sentence, what it proves (`shows`), which also starts the
// line for a wrong present. Each statement names its topic, which ends that line, so no wrong line is generic.
// `facts` and `claims` are tags for the reasoning bot (tests/otter-defence-bot.mjs); the engine never reads them.

export type GuideId = 'otter' | 'monitor' | 'macaque' | 'civet' | 'junglefowl' | 'koel' | 'boar' | 'rabbit' | 'crow' | 'myna' | 'cat';
export type Who = 'civet' | 'squirrel' | 'gecko' | 'robin' | 'sparrow' | 'myna' | 'cat';
export type Accused = 'otters' | 'macaques' | 'rooster' | 'boar' | 'crow';
export type Kind = 'tracks' | 'photo' | 'feather' | 'droppings' | 'bite' | 'thing';

export interface Item { id: string; name: string; kind: Kind; card: string; shows: string; facts: string[] }
export interface Hotspot { label: string; x: number; y: number; item: string; guide?: GuideId; find: string }
export interface Statement { id: string; text: string; press: string; topic: string; claims: string[]; reveals?: string; hidden?: boolean }
export interface Nudge { s: string; item: string; line: string; whileHidden?: string }
export interface Testimony { who: Who; intro: string; statements: Statement[]; breaks: { s: string; item: string; line: string }[]; nudges: Nudge[]; after: string }
export interface Compare { a: string; b: string; make: Item; line: string }
export interface CulpritPick { prompt: string; options: GuideId[]; answer: GuideId; wrong: Partial<Record<GuideId, string>> }
export interface CaseDef {
  n: number; title: string; place: string; news: string; accused: Accused; accusedName: string;
  newThing: string; teach: string; teachAt: 'hearing' | 'second' | 'bag' | 'culprit';
  hotspots: Hotspot[]; items: Item[]; compares: Compare[]; testimonies: Testimony[];
  culprit?: CulpritPick; lurker: string; reveal: string; free: string;
}

export const GUIDE: Record<GuideId, { name: string; facts: string[] }> = {
  otter: { name: 'Smooth-coated otter', facts: ['Print: round, five toes, webbed between the toes.', 'No tail drag: it holds its tail up off the ground.', 'Out by day, in family groups.'] },
  monitor: { name: 'Water monitor lizard', facts: ['Print: long thin toes with long claw marks.', 'Drags its tail: a wavy line between the prints.', 'Loves fish.'] },
  macaque: { name: 'Long-tailed macaque', facts: ['Tail: long and plain grey-brown, with no rings or stripes.', 'Out by day.', 'Sleeps high in tall trees at night.'] },
  civet: { name: 'Common palm civet', facts: ['Face like a mask.', 'Tail with dark rings.', 'Out at night. Loves sweet fruit like rambutans.'] },
  junglefowl: { name: 'Red junglefowl (rooster)', facts: ['Neck feathers golden-orange.', 'Sleeps in low bushes: it can only flutter up a little way.', 'Crows "cock-a-doodle-doo".'] },
  koel: { name: 'Asian koel', facts: ['All glossy black, with red eyes.', 'Calls "ko-EL! ko-EL!", louder and louder, before dawn.', 'Sits high up in tall trees.'] },
  boar: { name: 'Wild boar', facts: ['Droppings: big lumpy clumps.', 'Roams the scrub at night.', 'Wallows in mud to keep cool.'] },
  rabbit: { name: 'Rabbit', facts: ['Droppings: tiny round pellets, like peas.', 'Loves flowers.', 'Pet rabbits that are let go end up living wild.'] },
  crow: { name: 'House crow', facts: ['Beak: thick and pointed.', 'Its beak leaves V-shaped stab marks in food.', 'Black body with a grey neck.'] },
  myna: { name: 'Javan myna', facts: ['Brown-black with a yellow beak.', 'Its beak pecks small dents.', 'Walks about in pairs.'] },
  cat: { name: 'Cat', facts: ['Bites with two fangs: two neat round holes.', 'Paw print: round, four toes, no claw marks.', 'Naps in warm spots.'] },
};

export const WITNESS: Record<Who, { name: string; kind: string }> = {
  civet: { name: 'Mr Musang', kind: 'a common palm civet out jogging' },
  squirrel: { name: 'Auntie Tupai', kind: 'a plantain squirrel' },
  gecko: { name: 'Chik-chak', kind: 'a house gecko' },
  robin: { name: 'Mrs Murai', kind: 'an oriental magpie-robin' },
  sparrow: { name: 'Kak Pipit', kind: 'a tree sparrow' },
  myna: { name: 'Encik Mynah', kind: 'a Javan myna' },
  cat: { name: 'Oyen', kind: 'the hawker centre\'s ginger cat' },
};

const I = (id: string, name: string, kind: Kind, card: string, shows: string, facts: string[]): Item => ({ id, name, kind, card, shows, facts });
const S = (id: string, text: string, press: string, topic: string, claims: string[] = [], o: Partial<Statement> = {}): Statement => ({ id, text, press, topic, claims, ...o });

export const CASES: CaseDef[] = [
  {
    n: 1, title: 'The koi pond raid', place: 'the koi pond by Swan Lake', accused: 'otters', accusedName: 'the otter family',
    news: 'Koi keep vanishing from the pond by Swan Lake, and the otter family has been blamed.',
    newThing: 'Press and present', teachAt: 'hearing',
    teach: 'Find the statement that can\'t be true. Select it, open the bag and present the evidence that proves it wrong. Press a statement to hear more. The field guide in your notebook (N) says what each animal leaves behind.',
    hotspots: [
      { label: 'The pond fence', x: 1010, y: 560, item: 'fenceCast', guide: 'monitor', find: 'Enzo pours plaster into the only prints at the fence.' },
      { label: 'The otters\' holt', x: 330, y: 690, item: 'holtCast', guide: 'otter', find: 'Enzo takes a cast of the otters\' own prints at their holt.' },
      { label: 'The path', x: 700, y: 860, item: 'scale', find: 'Enzo finds a koi scale on the path.' },
    ],
    items: [
      I('fenceCast', 'Fence cast', 'tracks', 'Plaster cast of the only prints at the pond fence: long thin toes with long claw marks, and a wavy line dragged between them.', 'The fence cast shows what crossed the pond fence: long claws and a tail drag.', ['fence-prints:claws', 'fence-prints:tail-drag', 'fence-prints:no-webbing']),
      I('holtCast', 'Holt cast', 'tracks', 'Plaster cast from the otters\' own holt by the river: round prints, five toes, webbed between them.', 'The holt cast shows what the otters\' own prints look like, at their home by the river.', ['otter-prints:webbed']),
      I('scale', 'Koi scale', 'thing', 'A koi scale on the path. The otter pup picked it up and won\'t let go.', 'The koi scale shows a fish was eaten, but not who ate it.', ['fish-eaten']),
    ],
    compares: [],
    testimonies: [{
      who: 'civet', intro: 'Mr Musang jogs up to the witness stump, still in his headband. Behind the gallery, the ferns rustle, though there is no wind.',
      statements: [
        S('a', 'I jog round the koi pond every morning at six.', 'Six sharp! Three laps, then a curry puff.', 'Mr Musang\'s morning jog'),
        S('b', 'At ten past six I heard a big splash by the pond fence.', 'A heavy splash, like something long sliding into the water.', 'a splash he heard', ['splash-at-fence']),
        S('c', 'I saw the otters jump the pond fence!', 'Otters, I tell you! Little feet slapping over the fence.', 'who went over the fence', ['fence-crosser:otter']),
        S('d', 'Then they gobbled the koi and ran off to the river.', 'Straight down the path. Look, there\'s a scale!', 'the otters running to the river', ['ran-to-river']),
      ],
      breaks: [{ s: 'c', item: 'fenceCast', line: 'The only prints at that fence have long claws and a tail drag, and no webbing. Otters have webbed feet and hold their tails up. Whatever came over that fence, it wasn\'t an otter!' }],
      nudges: [],
      after: 'Mr Musang\'s headband slips over his eyes. "Well, it was misty..."',
    }],
    lurker: 'monitor',
    reveal: 'Justice Kenyalang swivels round to the rustling ferns. A water monitor lizard freezes there, a koi tail hanging out of its mouth: long claws, a dragging tail, and the big splash at ten past six was it sliding into the pond.',
    free: 'The otters are free! The lizard is sent to fish in the reservoir instead.',
  },
  {
    n: 2, title: 'The Bukit Timah grocery bag', place: 'the trail gate at Bukit Timah Hill', accused: 'macaques', accusedName: 'the macaque troop',
    news: 'A bag of rambutans was torn open overnight at the Bukit Timah trail gate, and the macaques have been blamed.',
    newThing: 'Pressing can add a statement', teachAt: 'hearing',
    teach: 'Some witnesses know more than they say. Press every statement: a new one may appear in the row.',
    hotspots: [
      { label: 'The camera trap', x: 1150, y: 470, item: 'photo', guide: 'civet', find: 'Enzo opens the ranger\'s camera trap on the tree.' },
      { label: 'The bench', x: 620, y: 760, item: 'bag', find: 'Enzo looks over the torn grocery bag on the bench.' },
      { label: 'The macaques\' tree', x: 260, y: 420, item: 'sleepTree', guide: 'macaque', find: 'Enzo snaps the macaques\' sleeping tree, far up the hill.' },
    ],
    items: [
      I('photo', 'Camera-trap photo', 'photo', 'The ranger\'s camera trap at the trail gate, 2:14 a.m.: a masked face with glowing eyes, and a long tail with dark rings, at the bench.', 'The camera-trap photo shows who was at the bench in the night: a masked face and a ringed tail.', ['night-visitor:ringed-tail', 'night-visitor:masked-face']),
      I('bag', 'Torn bag', 'thing', 'The blue grocery bag, torn open. Only rambutan skins left, peeled neatly.', 'The torn bag shows something ate the rambutans, but not what.', ['rambutans-eaten']),
      I('sleepTree', 'Sleeping tree', 'photo', 'The macaques\' sleeping tree, far up the hill. The troop sleeps up here every night.', 'The sleeping tree shows where the macaques sleep at night.', ['macaques-sleep-far']),
    ],
    compares: [],
    testimonies: [{
      who: 'squirrel', intro: 'Auntie Tupai flicks her tail and clambers onto the witness stump.',
      statements: [
        S('a', 'I left my rambutans on the bench at the trail gate last night.', 'A whole kilo, in a blue grocery bag.', 'where she left her bag'),
        S('b', 'This morning the bag was torn open and every rambutan was gone.', 'Only the skins left, peeled ever so neatly.', 'what she found in the morning'),
        S('c', 'It was the macaques. Everyone knows they snatch bags.', 'Know? Of course I know! I saw it with my own eyes...', 'what everyone says about macaques', ['culprit:macaque'], { reveals: 'c2' }),
        S('c2', 'I saw its long tail swishing in the moonlight. A monkey\'s tail!', 'Long and swishy. A monkey\'s tail, sure as sure.', 'the tail she saw', ['night-visitor:plain-tail', 'culprit:macaque'], { hidden: true }),
        S('d', 'Rangers should keep those monkeys off the trail!', 'Hmph. Every week it\'s something.', 'what the rangers should do'),
      ],
      breaks: [{ s: 'c', item: 'photo', line: 'This photo is from the bench at 2:14 in the morning: a masked face and a tail with dark rings. The field guide says a macaque\'s tail is plain. That\'s a civet, not a macaque!' }, { s: 'c2', item: 'photo', line: 'This photo is from the bench at 2:14 in the morning. That tail has dark rings, and the field guide says a macaque\'s tail is plain. A ringed tail and a masked face, out at night: that\'s a civet!' }],
      nudges: [
        { s: 'c', item: 'photo', whileHidden: 'c2', line: 'Auntie Tupai sniffs: "A tail? I know what I saw!" She saw something she hasn\'t told you yet. Press her.' },
        { s: 'c', item: 'sleepTree', whileHidden: 'c2', line: '"Maybe one woke up and came down!" She saw something she hasn\'t told you yet. Press her.' },
        { s: 'c', item: 'sleepTree', line: '"Maybe one woke up and came down!" The tree can\'t show that none of them came down. Is there a picture of the tail itself?' },
        { s: 'c2', item: 'sleepTree', line: '"Maybe one woke up and came down!" The tree can\'t show that none of them came down. Is there a picture of the tail itself?' },
      ],
      after: 'Auntie Tupai\'s tail puffs up. "A ringed tail? Then who...?"',
    }],
    lurker: 'civet',
    reveal: 'Everyone turns to the gallery, where Mr Musang the jogger is licking rambutan juice off his paw. He jogs at six. He snacks at two.',
    free: 'The macaques go home up the hill. Mr Musang buys Auntie Tupai a new kilo of rambutans.',
  },
  {
    n: 3, title: 'The Sin Ming rooster', place: 'a block in Sin Ming', accused: 'rooster', accusedName: 'the void deck rooster',
    news: 'Something wakes the whole seventh floor of a Sin Ming block at five every morning, and the rooster from the void deck has been blamed.',
    newThing: 'A second witness', teachAt: 'second',
    teach: 'A second witness takes the stand. Each witness has their own testimony to break, and the evidence stays in your bag.',
    hotspots: [
      { label: 'The seventh-floor ledge', x: 1080, y: 300, item: 'ledgeFeather', guide: 'koel', find: 'Enzo climbs the stairs and finds a feather on the seventh-floor ledge.' },
      { label: 'The hibiscus bush', x: 430, y: 800, item: 'roostFeather', guide: 'junglefowl', find: 'Enzo finds a feather in the rooster\'s roost, a knee-high hibiscus bush.' },
      { label: 'The rain tree', x: 250, y: 380, item: 'rainTree', find: 'Enzo looks up the rain tree by the block.' },
    ],
    items: [
      I('ledgeFeather', 'Ledge feather', 'feather', 'A feather from the seventh-floor ledge where the noise comes from: all glossy black.', 'The ledge feather shows what sat on the seventh-floor ledge: a glossy black bird.', ['ledge-bird:black']),
      I('roostFeather', 'Roost feather', 'feather', 'A feather from the rooster\'s roost, a knee-high hibiscus bush by the void deck: golden-orange.', 'The roost feather shows the rooster sleeps in a knee-high bush, and that his feathers are golden-orange.', ['rooster:golden', 'rooster-roost:low-bush']),
      I('rainTree', 'Rain tree', 'thing', 'The tall rain tree by the block. Its top branches reach the seventh floor.', 'The rain tree shows something could reach the seventh floor from it, but not who was up there.', ['tree-reaches-seventh']),
    ],
    compares: [],
    testimonies: [{
      who: 'gecko', intro: 'Chik-chak the house gecko scurries up the witness stump. "Chik-chak! Chik-chak!"',
      statements: [
        S('a', 'I live on the wall of the seventh-floor corridor.', 'Best spot in Sin Ming for moths.', 'where Chik-chak lives'),
        S('b', 'Every morning at five, a bird lands on the ledge and makes a racket.', 'Right by my wall. Huge flapping!', 'a bird landing at five', ['ledge-bird:any']),
        S('c', 'It\'s that rooster! He perches on our ledge and crows.', 'Who else? He\'s the loudest bird around.', 'which bird sat on the ledge', ['ledge-bird:rooster']),
        S('d', 'Nobody on the floor gets any sleep.', 'Not even me, and I sleep in the day.', 'how tired the floor is'),
      ],
      breaks: [{ s: 'c', item: 'ledgeFeather', line: 'The feather on the ledge is all black. A rooster\'s neck feathers are golden-orange. Whatever sat on your ledge, it wasn\'t him!' }],
      nudges: [{ s: 'c', item: 'roostFeather', line: '"He could have flown up!" says Chik-chak. That\'s his own golden feather, from his bush. What was actually on the ledge?' }],
      after: '"Well, it was dark!" says Chik-chak. "Ask Mrs Murai. She heard it too."',
    }, {
      who: 'robin', intro: 'Mrs Murai the magpie-robin flutters onto the stump and fluffs her feathers.',
      statements: [
        S('a', 'I heard it with my own ears at five o\'clock.', 'Five sharp. I sing at six, so I know.', 'when she heard it'),
        S('b', 'That rooster sleeps up in the rain tree, right by the seventh floor.', 'Top branches! Practically in my window.', 'where the rooster sleeps', ['rooster-roost:high-tree']),
        S('c', 'So the noise has to be him. Case closed.', 'Unless you\'ve got a better idea, little ranger?', 'who made the noise', ['noise:rooster']),
      ],
      breaks: [
        { s: 'b', item: 'roostFeather', line: 'The rooster sleeps in a knee-high hibiscus bush: we found his feather there. The field guide says junglefowl can only flutter up a little way. He can\'t get anywhere near the seventh floor!' },
        { s: 'c', item: 'roostFeather', line: 'The rooster sleeps in a knee-high bush, and the field guide says he can only flutter up a little way. A noise at the seventh floor can\'t be him!' },
      ],
      nudges: [{ s: 'c', item: 'ledgeFeather', line: '"Black feather, golden feather, I heard what I heard!" Show her he can\'t even get up there.' }],
      after: 'Mrs Murai\'s beak drops open. "Then what was making that noise?"',
    }],
    lurker: 'koel',
    reveal: 'From the top of the rain tree: "KO-EL! KO-EL! KO-EL!", louder and louder. A glossy black bird with red eyes looks down.',
    free: 'The rooster goes back to his bush. The koel is asked, very politely, to sing a bit later.',
  },
  {
    n: 4, title: 'The Punggol bus stop', place: 'a bus stop by Punggol Waterway', accused: 'boar', accusedName: 'the wild boar',
    news: 'The flower planter at a Punggol bus stop was dug up and every flower eaten, and the wild boar from the scrub has been blamed.',
    newThing: 'Compare two pieces of evidence', teachAt: 'bag',
    teach: 'Some evidence only speaks side by side. In the bag, pick one item, press Compare (C), then pick another. Comparing is free.',
    hotspots: [
      { label: 'The planter', x: 760, y: 760, item: 'planterJar', guide: 'rabbit', find: 'Enzo scoops the droppings in the dug-up planter into a jar.' },
      { label: 'The boar\'s wallow', x: 220, y: 720, item: 'wallowJar', guide: 'boar', find: 'Enzo wades into the scrub and jars some droppings from the boar\'s wallow.' },
      { label: 'The bus-stop pole', x: 1200, y: 470, item: 'poster', find: 'Enzo reads the poster on the bus-stop pole.' },
    ],
    items: [
      I('planterJar', 'Planter droppings', 'droppings', 'A jar of droppings from the dug-up planter: tiny round pellets, like peas.', 'The planter droppings show what was in the planter: tiny round pellets.', ['planter-droppings:pellets']),
      I('wallowJar', 'Wallow droppings', 'droppings', 'A jar of droppings from the boar\'s own wallow: big lumpy clumps.', 'The wallow droppings show what the boar\'s own droppings look like: big lumpy clumps.', ['boar-droppings:clumps']),
      I('poster', 'Lost poster', 'thing', 'A poster on the bus-stop pole: LOST, a white pet rabbit called Bun-bun, pictured nibbling a purple flower, her favourite food.', 'The poster shows a pet rabbit is lost nearby, but not where she went.', ['lost-rabbit-nearby']),
    ],
    compares: [{
      a: 'planterJar', b: 'wallowJar', line: 'Side by side, the two jars look nothing alike. Enzo labels a new card.',
      make: I('sideBySide', 'Droppings side by side', 'droppings', 'The planter\'s droppings are tiny round pellets. The boar\'s own are big lumpy clumps. They came from two different animals.', 'The droppings side by side show the planter\'s droppings are not the boar\'s.', ['planter-droppings:not-boar']),
    }],
    testimonies: [{
      who: 'sparrow', intro: 'Kak Pipit the tree sparrow hops onto the stump, chirping crossly.',
      statements: [
        S('a', 'I wait at this bus stop every morning for crumbs.', 'The 6:12 bus drops the best ones.', 'Kak Pipit\'s mornings'),
        S('b', 'This morning the planter was dug up and the flowers were gone.', 'Every single one! Even the purple ones.', 'what happened to the planter'),
        S('c', 'And the boar\'s droppings were right there in the planter!', 'Droppings are droppings. Boars make droppings. Prove they aren\'t his!', 'whose droppings were in the planter', ['planter-droppings:boar']),
        S('d', 'So the boar did it. I flew off to tell everyone.', 'All the pigeons know by now.', 'who did it', ['culprit:boar']),
      ],
      breaks: [
        { s: 'c', item: 'sideBySide', line: 'The droppings in the planter are tiny round pellets. The boar\'s own droppings, from his wallow, are big lumpy clumps. Those didn\'t come from the same animal!' },
        { s: 'd', item: 'sideBySide', line: 'The droppings in the planter aren\'t the boar\'s: side by side, his are big lumpy clumps and these are tiny round pellets. So it wasn\'t the boar!' },
      ],
      nudges: [
        { s: 'c', item: 'planterJar', line: 'Kak Pipit: "Droppings are droppings! Have you even seen the boar\'s?" Set them beside his own: open the bag and Compare (C).' },
        { s: 'd', item: 'planterJar', line: 'Kak Pipit: "Droppings are droppings! Have you even seen the boar\'s?" Set them beside his own: open the bag and Compare (C).' },
        { s: 'c', item: 'wallowJar', line: '"So the boar makes droppings. So what?" Put his beside the planter\'s: open the bag and Compare (C).' },
        { s: 'd', item: 'wallowJar', line: '"So the boar makes droppings. So what?" Put his beside the planter\'s: open the bag and Compare (C).' },
      ],
      after: 'Kak Pipit\'s feathers puff up. "Two different animals? Oh dear. I told all the pigeons."',
    }],
    lurker: 'rabbit',
    reveal: 'A twitch under the bus-stop bench: a rabbit hops out with a purple flower in her mouth, just like the one on the lost poster.',
    free: 'The boar trots back to the scrub, and the rabbit goes home to her family.',
  },
  {
    n: 5, title: 'The hawker centre crow', place: 'the hawker centre', accused: 'crow', accusedName: 'the house crow',
    news: 'A chicken drumstick vanished from table 12 at the hawker centre at lunch, and a house crow has been blamed.',
    newThing: 'Name the culprit', teachAt: 'culprit',
    teach: 'Who really did it? Pick the culprit from the gallery. The evidence and the field guide still count.',
    hotspots: [
      { label: 'Under table 12', x: 760, y: 820, item: 'drumstick', guide: 'cat', find: 'Enzo crawls under table 12 and finds the drumstick.' },
      { label: 'The chilli spill', x: 980, y: 900, item: 'chilli', find: 'Enzo spots paw prints in the spilled chilli.' },
      { label: 'The crow\'s rafter', x: 330, y: 230, item: 'crust', guide: 'crow', find: 'Enzo fetches a bread crust from the crow\'s rafter.' },
      { label: 'The drinks stall', x: 1290, y: 560, item: 'stall', guide: 'myna', find: 'Enzo checks the drinks stall counter.' },
    ],
    items: [
      I('drumstick', 'Chewed drumstick', 'bite', 'The drumstick, found under table 12: two neat round holes in it, and no stab marks.', 'The drumstick shows what bit it, two round holes and no stabs, and that it was found under table 12.', ['drumstick:under-table', 'drumstick:fang-holes', 'drumstick:no-stabs']),
      I('chilli', 'Chilli paw prints', 'tracks', 'Paw prints in spilled chilli by table 12: round, four toes, no claw marks.', 'The chilli paw prints show who was by table 12: round prints, four toes, no claws.', ['table12-visitor:cat-prints']),
      I('crust', 'Crow\'s crust', 'bite', 'A bread crust from the crow\'s rafter, with V-shaped stab marks: how a crow\'s beak eats.', 'The crust shows how a crow\'s beak bites: V-shaped stabs.', ['crow-bite:stabs']),
      I('stall', 'Drinks stall', 'thing', 'The drinks stall counter where the cat naps. A warm spot by the ice box.', 'The drinks stall shows where Oyen naps, but not where he was at lunch.', ['cat-naps-at-stall']),
    ],
    compares: [],
    testimonies: [{
      who: 'myna', intro: 'Encik Mynah strolls onto the stump and bobs his head.',
      statements: [
        S('a', 'I was sitting on a chair at table 12 at lunch.', 'Waiting for rice. Patiently.', 'where Encik Mynah sat'),
        S('b', 'The auntie turned round to get more chilli.', 'She likes a lot of chilli.', 'the auntie getting chilli'),
        S('c', 'A black bird swooped down and grabbed the drumstick.', 'Well, I saw a black shape. I was facing the drinks stall...', 'what swooped down', ['culprit:black-bird'], { reveals: 'c2' }),
        S('c2', 'And it flew off with the drumstick in its beak!', 'Up, up and away over the stalls.', 'where the drumstick went', ['drumstick:flown-away'], { hidden: true }),
      ],
      breaks: [
        { s: 'c2', item: 'drumstick', line: 'The drumstick was found under table 12. Nothing flew off with it!' },
        { s: 'c', item: 'drumstick', line: 'Two neat round holes and no stab marks, and it was found under table 12. No bird grabbed that drumstick!' },
      ],
      nudges: [{ s: 'c', item: 'drumstick', whileHidden: 'c2', line: '"I saw it grab it!" Did he see where it went? Press him.' }],
      after: 'Encik Mynah shuffles his feet. "Then ask Oyen! He sees everything from his counter."',
    }, {
      who: 'cat', intro: 'Oyen the ginger cat strolls up, yawning, and curls up on the stump.',
      statements: [
        S('a', 'I spend lunch on my counter at the drinks stall.', 'A cat needs his rest.', 'where Oyen spends lunch', ['cat-at-stall:usually']),
        S('b', 'I saw that crow land on table 12 and peck the drumstick.', 'Peck, peck, peck. Big pointy beak.', 'what bit the drumstick', ['drumstick:pecked']),
        S('c', 'Crows are always stealing food round here.', 'Everyone says so.', 'what everyone says about crows'),
      ],
      breaks: [{ s: 'b', item: 'drumstick', line: 'Two neat round holes, and no stab marks. A crow\'s beak leaves V-shaped stabs, like on this crust. Those holes are from fangs!' }],
      nudges: [
        { s: 'a', item: 'chilli', line: '"Most of lunch, anyway." He hasn\'t said he never left. Keep listening.' },
        { s: 'b', item: 'crust', line: 'That shows what a crow\'s beak does. Now show what\'s on the drumstick.' },
      ],
      after: 'Oyen\'s tail twitches. "Fine. Let me start again."',
    }, {
      who: 'cat', intro: 'Oyen sits up very straight.',
      statements: [
        S('a', 'Fine. Maybe something bit it. Not the crow.', 'Mm. Could have been anyone.', 'what bit the drumstick'),
        S('b', 'But I never set paw near table 12.', 'Not one whisker. I was asleep.', 'where Oyen was', ['cat-near-table12:no']),
        S('c', 'I am a very good cat.', 'The best cat. Ask anyone.', 'what a good cat Oyen is'),
      ],
      breaks: [{ s: 'b', item: 'chilli', line: 'Round prints, four toes, no claws, in the chilli right by table 12. The field guide says that\'s a cat\'s paw print!' }],
      nudges: [],
      after: 'Oyen\'s ears go flat. "...Maybe one paw. A small one."',
    }],
    culprit: {
      prompt: 'Who took the drumstick? Pick the culprit from the gallery.',
      options: ['crow', 'myna', 'cat', 'civet', 'monitor'], answer: 'cat',
      wrong: {
        crow: 'A crow\'s beak leaves V-shaped stabs. The drumstick has two round holes.',
        myna: 'Encik Mynah has a beak, not fangs. And he was facing the drinks stall.',
        civet: 'Mr Musang only snacks at two in the morning. This was lunch.',
        monitor: 'The lizard is fishing in the reservoir now, remember? And it has no fangs like those.',
      },
    },
    lurker: 'cat',
    reveal: 'Oyen looks at his chilli-red paws, then up at Justice Kenyalang. "It smelled so good," he says.',
    free: 'The crow is free! Oyen is sentenced to a week of sharing his lunch.',
  },
];
