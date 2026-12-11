// Lost and Found, Changi (game 135): the rules. Deterministic and DOM-free. Every checkable statement claims one fact
// (attribute = value) and every item shows facts; a present catches a fib when the items show the same attribute with a
// different value. The wrong-present lines are generated from the facts, so they never drift from the script.
// The page (app/lost-and-found/page.tsx) animates around this; tests/lost-and-found.mjs and the bot drive it directly.

export const SAVE_KEY = 'lost-and-found-v1';
export const SAVE_VERSION = 1;
export const MAX_PATIENCE = 4;
export const POCKETS_TO_OPEN = 5;

export type Facts = Record<string, string>;
export interface Item { id: string; name: string; pocket: string; cue: string; caption: string; shows: Facts; half?: string }
export interface Pair { id: string; name: string; a: string; b: string; shows: Facts; caption: string }
/** break: ends the claim. white: a fib about something else, cracks only. story: cracks, then the claimant tells a new story */
export type Kind = 'break' | 'white' | 'story';
export interface Stmt { id: string; text: string; press: string; attr?: string; value?: string; kind?: Kind; hidden?: boolean; reveals?: string; caught?: string }
export interface Claimant { id: string; name: string; short: string; he: 'he' | 'she'; owner: boolean; opening: string; stories: Stmt[][]; breakLine: string; newStory?: string }
export interface Case {
  id: string; n: number; title: string; item: string; found: string; stage: 'counter' | 'bridge'; teach: string; newThing: string;
  claimants: [Claimant, Claimant]; pockets: Item[]; pairs: Pair[]; topics: Record<string, string>; whiteJudge?: string;
}

const I = (id: string, name: string, pocket: string, cue: string, caption: string, shows: Facts = {}, half?: string): Item => (half ? { id, name, pocket, cue, caption, shows, half } : { id, name, pocket, cue, caption, shows });
const S = (id: string, text: string, press: string, o: Partial<Stmt> = {}): Stmt => ({ id, text, press, ...o });
const F = (attr: string, value: string, kind?: Kind) => (kind ? { attr, value, kind } : { attr, value });

// ---------------------------------------------------------------------------------------------------------------- cases

export const CASES: Case[] = [
  {
    id: 't1', n: 1, title: 'The blue suitcase', item: 'suitcase', found: 'T1 arrival belt', stage: 'counter',
    newThing: 'Open and present',
    teach: 'Enzo opens five pockets. Then pick a statement and present an item that shows it can\'t be true.',
    claimants: [
      {
        id: 'flamingo', name: 'Flora the flamingo', short: 'Flora', he: 'she', owner: false,
        opening: 'That\'s my ski-trip suitcase, darling. Hand it over.',
        stories: [[
          S('f1', 'I flew in from the Alps this morning.', 'Snowy mountains, darling! I came straight off the slopes.', F('from', 'alps', 'break')),
          S('f2', 'It\'s packed for my ski trip: thick, woolly things.', 'Woolly jumpers, scarves, big socks. All very warm.', F('packed', 'winter', 'break')),
          S('f3', 'I bought a snow globe of the mountains to remember it.', 'With a tiny skier inside. Gorgeous.', F('souvenir', 'mountains', 'break')),
          S('f4', 'And I never let my bags out of my sight.', 'Well... except at the coffee shop. Briefly.'),
        ]],
        breakLine: 'Fine! Mine\'s the pink one with the feathers. I just liked the blue one better.',
      },
      {
        id: 'pangolin', name: 'Ping the pangolin', short: 'Ping', he: 'he', owner: true,
        opening: 'Um... I think it\'s mine. I\'ve just come back from the beach.',
        stories: [[
          S('p1', 'I\'ve just come back from a beach holiday in Bali.', 'Sun, sand, and I curled up in a ball on a towel all week.', F('from', 'bali')),
          S('p2', 'I bought pineapple tarts for my grandma.', 'She loves them. She\'ll scold me if I lose them.', F('gift', 'grandma')),
          S('p3', 'I was so tired I left it by the belt. I\'m sorry.', 'I sat down for one minute and it rolled away.'),
        ]],
        breakLine: '',
      },
    ],
    pockets: [
      I('shirt', 'batik shirt', 'front pocket', 'something soft and folded', 'A thin summer shirt with a bright batik print.', { packed: 'summer' }),
      I('globe', 'snow globe', 'inside pocket', 'something round on a little stand', 'A snow globe with a sunny beach and a palm tree inside. No mountains, no snow.', { souvenir: 'beach' }),
      I('tarts', 'pineapple tarts', 'side pocket', 'a round tin', 'A tin of pineapple tarts with a little card: "For Grandma".', { gift: 'grandma' }),
      I('pass', 'boarding pass', 'zip pocket', 'a stiff paper corner', 'Boarding pass: from Bali (a beach and a palm tree) to Singapore, landed this morning.', { from: 'bali' }),
      I('flops', 'flip-flops', 'shoe pocket', 'two flat floppy shapes', 'Flip-flops, still sandy from the beach.', { packed: 'summer' }),
      I('keychain', 'durian keychain', 'mesh pocket', 'a little spiky ball on a ring', 'A durian keychain. Cute, and very Singapore.'),
      I('crossword', 'crossword book', 'lid pocket', 'a slim book', 'A crossword book, half done in pencil.'),
    ],
    pairs: [],
    topics: { from: 'where {who} flew in from', packed: 'what kind of clothes are packed', souvenir: 'the souvenir', gift: 'who the tarts are for' },
  },
  {
    id: 't2', n: 2, title: 'The double pram', item: 'pram', found: 'T2 taxi stand', stage: 'counter',
    newThing: 'Press for more',
    teach: 'Some claims are too vague to catch. Press a statement and the claimant says more: the fib is in the detail.',
    claimants: [
      {
        id: 'otter', name: 'Bishan the otter', short: 'Bishan', he: 'she', owner: true,
        opening: 'My pram! I put my two pups down for one second at the taxi stand!',
        stories: [[
          S('b1', 'I put it down for one second at the taxi stand.', 'I was waving for a taxi with both paws.'),
          S('b2', 'It\'s a double pram, for my two pups.', 'Two seats, side by side. They hold paws.', F('babies', 'two')),
          S('b3', 'They love their fish biscuits.', 'Crunch, crunch, all day long.', F('snack', 'fish')),
        ]],
        breakLine: '',
      },
      {
        id: 'hornbill', name: 'Harry the hornbill', short: 'Harry', he: 'he', owner: false,
        opening: 'Nonsense. That pram is mine, and I push my baby in it every day.',
        stories: [[
          S('h1', 'That pram is mine; I push my baby in it every day.', 'My one and only baby, little Hettie.', { reveals: 'h1b' }),
          S('h1b', 'I have just one baby, little Hettie.', 'Just the one. One is plenty.', { hidden: true, ...F('babies', 'one', 'break') }),
          S('h2', 'My baby looks just like me.', 'Same eyes, same beak.', { reveals: 'h2b' }),
          S('h2b', 'Hettie\'s a hornbill chick, with a beak like mine.', 'A fine big beak, even at her age.', { hidden: true, ...F('baby', 'hornbill', 'break') }),
          S('h3', 'I\'d know that pram anywhere. It\'s blue.', 'Blue as the sky, with a hood.', F('colour', 'blue')),
        ]],
        breakLine: 'All right, all right. Mine\'s the green one. With one seat.',
      },
    ],
    pockets: [
      I('blankets', 'two blankets', 'under-seat basket', 'two soft shapes, the same size', 'Two matching baby blankets, one with a blue fish, one with a yellow fish.', { babies: 'two' }),
      I('bottles', 'two bottles', 'cup holder', 'two bottles side by side', 'Two baby bottles, one for each baby.', { babies: 'two' }),
      I('strip', 'photo strip', 'hood pocket', 'a flat card', 'A photo-booth strip: an otter mum with two otter pups, all smiling.', { babies: 'two', baby: 'otter' }),
      I('biscuits', 'fish biscuits', 'side pouch', 'a crinkly packet', 'Fish-shaped biscuits for little ones, half eaten.', { snack: 'fish' }),
      I('rattle', 'fish rattle', 'handle bag', 'something that rattles', 'A rattle shaped like a little fish.'),
      I('cream', 'nappy cream', 'seat pocket', 'a small round tub', 'A tub of nappy cream.'),
      I('duck', 'rubber duck', 'footmuff pocket', 'something squeaky', 'A squeaky rubber duck.'),
    ],
    pairs: [],
    topics: { babies: 'how many babies ride in the pram', baby: 'what kind of baby it is', snack: 'the snacks', colour: 'the colour of the pram' },
  },
  {
    id: 't3', n: 3, title: 'The pet carrier', item: 'pet carrier', found: 'T3 departure hall', stage: 'counter',
    newThing: 'Two halves together',
    teach: 'Kopi the tortoise nibbles paper, so some things are torn in two. Pick one half, then its other half, and present both together.',
    claimants: [
      {
        id: 'tapir', name: 'Teo the tapir', short: 'Teo', he: 'she', owner: true,
        opening: 'My Kopi! I\'ve looked after him since he was an egg.',
        stories: [[
          S('t1', 'Kopi hatched in my garden, and I kept his egg warm.', 'I sat by that egg for weeks. Very still.', F('hatched', 'tapir')),
          S('t2', 'We live in a little stilt house in the jungle.', 'He has his own round window.', F('home', 'jungle')),
          S('t3', 'He nibbles paper. Sorry about the mess.', 'Photos, postcards, my drawings. Everything.'),
        ]],
        breakLine: '',
      },
      {
        id: 'monitor', name: 'Monty the monitor lizard', short: 'Monty', he: 'he', owner: false,
        opening: 'Your Kopi? That\'s my tortoise, in my carrier.',
        stories: [[
          S('m1', 'Kopi\'s been mine since the day he hatched.', 'I kept his egg warm myself. Under my tail.', F('hatched', 'monitor', 'break')),
          S('m2', 'We live on a houseboat by the sea.', 'Waves, seagulls, the lot.', F('home', 'boat', 'break')),
          S('m3', 'Kopi has never even met that tapir.', 'Never! He\'s shy of tapirs.', F('friends', 'strangers', 'break')),
          S('m4', 'He eats only lettuce, like any good tortoise.', 'Crunchy and green.', F('food', 'lettuce')),
        ]],
        breakLine: 'Okay. I just wanted a tortoise. Kopi seemed so calm.',
      },
    ],
    pockets: [
      I('photoL', 'half a photo (tapir)', 'lid pocket', 'a glossy photo card', 'Half a photo, torn down the middle: a smiling tapir.', {}, 'photo'),
      I('photoR', 'half a photo (tortoise)', 'side pocket', 'a glossy photo card', 'Half a photo: a little tortoise in a party hat.', {}, 'photo'),
      I('postL', 'half a postcard (house)', 'back pocket', 'a stiff postcard with a stamp', 'Half a postcard: a wooden house on stilts in a jungle.', {}, 'postcard'),
      I('postR', 'half a postcard (window)', 'front pocket', 'a stiff postcard with a stamp', 'Half a postcard: a tortoise peeking out of a round window.', {}, 'postcard'),
      I('drawL', 'half a drawing (egg)', 'mat pocket', 'crinkly crayon paper', 'Half a crayon drawing: a smiling tapir\'s head and a big egg in a nest of leaves.', {}, 'drawing'),
      I('drawR', 'half a drawing (back)', 'strap pocket', 'crinkly crayon paper', 'Half a crayon drawing: a tapir\'s back and tail, sitting very still.', {}, 'drawing'),
      I('lettuce', 'lettuce', 'bottom pocket', 'something leafy and crunchy', 'A bag of fresh lettuce: tortoise lunch.', { food: 'lettuce' }),
    ],
    pairs: [
      { id: 'photo', name: 'photo', a: 'photoL', b: 'photoR', shows: { friends: 'friends' }, caption: 'Put together: the tapir hugging Kopi at his birthday party.' },
      { id: 'postcard', name: 'postcard', a: 'postL', b: 'postR', shows: { home: 'jungle' }, caption: 'Put together: Kopi at the round window of the jungle stilt house.' },
      { id: 'drawing', name: 'drawing', a: 'drawL', b: 'drawR', shows: { hatched: 'tapir' }, caption: 'Put together: the tapir keeping Kopi\'s egg warm.' },
    ],
    topics: { hatched: 'who kept Kopi\'s egg warm', home: 'where Kopi lives', friends: 'whether Kopi knows the tapir', food: 'what Kopi eats' },
  },
  {
    id: 't4', n: 4, title: 'The bag of durians', item: 'durians', found: 'T4 heritage zone', stage: 'counter',
    newThing: 'Both of them fib',
    teach: 'Both of them fib. A small fib only cracks a claim; a fib about whose durians they are breaks it.',
    whiteJudge: 'A fib, but not about whose durians they are. Your claim is cracked, Auntie, not broken.',
    claimants: [
      {
        id: 'macaque', name: 'Mac the macaque', short: 'Mac', he: 'he', owner: false,
        opening: 'Those durians are mine. Fresh off my own tree.',
        stories: [[
          S('x1', 'I picked them from my own tree this morning.', 'Climbed up myself. Very spiky.', F('got', 'picked', 'break')),
          S('x2', 'There are eight of them; I counted twice.', 'Eight. Definitely eight.', F('count', '8', 'break')),
          S('x3', 'I\'m taking them home to eat all by myself.', 'Every last one. No sharing.', F('for', 'self', 'break')),
        ]],
        breakLine: 'Fine. My tree only grows rambutans anyway.',
      },
      {
        id: 'civet', name: 'Auntie Musang the civet', short: 'Auntie Musang', he: 'she', owner: true,
        opening: 'Aiyo, my durians! Six of them, for the family dinner.',
        stories: [[
          S('a1', 'I bought them at a durian stall this morning.', 'Best stall in Geylang, you know.', F('got', 'bought')),
          S('a2', 'They\'re for our family dinner tonight.', 'The whole family is coming.', F('for', 'family')),
          S('a3', 'And I haven\'t eaten a single one. Not even a taste!', 'Not one. I promise.', { ...F('eaten', 'none', 'white'), caught: 'Aiyo, okay lah. I ate ONE on the train. But they\'re still my durians!' }),
        ]],
        breakLine: '',
      },
    ],
    pockets: [
      I('receipt', 'stall receipt', 'lid flap', 'a small paper slip', 'A receipt from a durian stall: 6 durians, paid this morning.', { got: 'bought', count: '6' }),
      I('bag', 'stall bag', 'side pocket', 'a folded paper bag', 'A paper bag with a picture of a durian stall on it.', { got: 'bought' }),
      I('tags', 'price tags', 'ribbon pouch', 'little paper tags', 'Six little price tags, snipped off the durians.', { got: 'bought', count: '6' }),
      I('husk', 'empty husk', 'corner pocket', 'something spiky and light', 'An empty durian husk. Someone has eaten one already!', { eaten: 'one' }),
      I('napkin', 'sticky napkin', 'napkin pocket', 'something soft and sticky', 'A napkin with a sticky durian smear and a civet paw print.', { eaten: 'one' }),
      I('card', 'dinner card', 'back pocket', 'a folded card', 'A card: "Family dinner tonight! Bring durians." with a drawing of a civet family.', { for: 'family' }),
      I('ice', 'ice pack', 'strap pocket', 'something cold', 'An ice pack, still a little cold.'),
    ],
    pairs: [],
    topics: { got: 'where the durians came from', count: 'how many durians there are', for: 'who the durians are for', eaten: 'whether anyone has eaten one' },
  },
  {
    id: 'bridge', n: 5, title: 'The camera bag', item: 'camera bag', found: 'the Canopy Bridge', stage: 'bridge',
    newThing: 'A new story',
    teach: 'Some claimants don\'t give up after one crack. Catch a fib and they tell a new story: catch a fib in that one too.',
    claimants: [
      {
        id: 'kingfisher', name: 'Kiki the kingfisher', short: 'Kiki', he: 'she', owner: true,
        opening: 'My camera bag! I was taking pictures of the rain vortex from up here.',
        stories: [[
          S('k1', 'I was taking pictures of the vortex from this bridge.', 'The spray makes rainbows from up here.', F('where', 'bridge')),
          S('k2', 'I dropped a feather when I put the bag down.', 'I always do. I moult when I\'m excited.', F('feather', 'blue')),
          S('k3', 'I always sign my sketches with a little kingfisher.', 'A tiny bird with a long beak.', F('signed', 'kingfisher')),
        ]],
        breakLine: '',
      },
      {
        id: 'peacock', name: 'Percy the peacock', short: 'Percy', he: 'he', owner: false,
        opening: 'Your bag? Darling, I am the photographer here.',
        newStory: 'Fine! I WAS up here. But it\'s still my bag.',
        stories: [
          [
            S('q1', 'I\'ve been photographing the gardens downstairs all morning.', 'Flowers, fountains, all on the ground floor.', F('where', 'downstairs', 'story')),
            S('q2', 'I never set foot on this bridge today.', 'Heights make my tail droop.', F('where', 'downstairs', 'story')),
            S('q3', 'And I\'d never leave my lovely bag behind.', 'Never ever.'),
          ],
          [
            S('r1', 'Every feather in that bag is one of mine: green and gold.', 'Look at me. Green and gold everywhere.', F('feather', 'green', 'break')),
            S('r2', 'I signed my sketchbook with my lovely tail.', 'A little fan of feathers on every page.', F('signed', 'peacock', 'break')),
            S('r3', 'I only came up at 4 o\'clock, after the rain.', 'Four on the dot.', F('time', '4', 'break')),
          ],
        ],
        breakLine: 'Oh, all right. I only wanted to look like a real photographer.',
      },
    ],
    pockets: [
      I('lens', 'zoom lens', 'lens pocket', 'a heavy round tube', 'A long zoom lens for faraway things.'),
      I('photos', 'instant photos', 'photo sleeve', 'a stack of flat squares', 'Instant photos of the rain vortex, taken from high up on the bridge. A blue wing tip sneaks into one corner.', { where: 'bridge', feather: 'blue' }),
      I('ticket', 'Canopy Park ticket', 'ticket pocket', 'a stiff paper corner', 'A Canopy Park ticket for the bridge, stamped 2 o\'clock today.', { where: 'bridge', time: '2' }),
      I('feather', 'blue feather', 'strap pocket', 'something small and fluffy', 'A small, bright blue feather.', { feather: 'blue' }),
      I('fish', 'fish snacks', 'inner pocket', 'a crinkly packet', 'A packet of dried fish snacks.'),
      I('sketch', 'sketchbook', 'side pocket', 'a small notebook', 'A sketchbook of birds, signed with a little drawing of a kingfisher.', { signed: 'kingfisher' }),
      I('map', 'park map', 'lid pocket', 'a folded paper', 'A map of the Canopy Park with the bridge circled in pen.', { where: 'bridge' }),
    ],
    pairs: [],
    topics: { where: 'where {who} was today', feather: 'whose feathers are in the bag', signed: 'how the sketchbook is signed', time: 'what time {who} came up' },
  },
];

// ------------------------------------------------------------------------------------------------------------- the facts

/** the facts a set of presented pockets shows: a matching pair shows its whole picture, halves alone show nothing */
export function factsOf(c: Case, pockets: number[]): { facts: Facts; pair: Pair | null } {
  const items = pockets.map((p) => c.pockets[p]);
  if (items.length === 2) {
    const pair = c.pairs.find((q) => (q.a === items[0].id && q.b === items[1].id) || (q.a === items[1].id && q.b === items[0].id)) ?? null;
    if (pair) return { facts: { ...pair.shows }, pair };
  }
  const facts: Facts = {};
  for (const it of items) Object.assign(facts, it.shows);
  return { facts, pair: null };
}
export type Verdict = 'vague' | 'fits' | 'nothing' | 'half' | 'nopair' | 'caught';
/** what presenting these pockets against this statement does */
export function judge(c: Case, st: Stmt, pockets: number[]): Verdict {
  const { facts, pair } = factsOf(c, pockets);
  if (!st.attr) return 'vague';
  const v = facts[st.attr];
  if (v === undefined) {
    if (pockets.length === 1 && c.pockets[pockets[0]].half) return 'half';
    if (pockets.length === 2 && !pair && pockets.every((p) => !Object.keys(c.pockets[p].shows).length)) return 'nopair';
    return 'nothing';
  }
  return v === st.value ? 'fits' : 'caught';
}
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const theName = (c: Case, pockets: number[]) => {
  const { pair } = factsOf(c, pockets);
  if (pair) return `the two halves of the ${pair.name}`;
  return pockets.map((p) => 'the ' + c.pockets[p].name).join(' and ');
};
export const topicOf = (c: Case, attr: string, who: Claimant) => (c.topics[attr] ?? attr).replace('{who}', who.short);
/** the generated line for a wrong present */
export function wrongLine(c: Case, who: Claimant, st: Stmt, pockets: number[]): string {
  const v = judge(c, st, pockets), it = theName(c, pockets), him = who.he === 'he' ? 'him' : 'her';
  const plural = pockets.length > 1;
  switch (v) {
    case 'vague': return `${who.short}'s words are too vague to clash with anything. Press ${him} for details.`;
    case 'fits': return `${cap(it)} ${plural ? 'fit' : 'fits'} that: ${who.short}'s story holds up there.`;
    case 'half': return `Half a ${c.pairs.find((q) => q.id === c.pockets[pockets[0]].half)!.name} doesn't show enough on its own. Present it with its other half.`;
    case 'nopair': return `Those two don't go together, and neither says anything about ${topicOf(c, st.attr!, who)}.`;
    case 'nothing': return `${cap(it)} ${plural ? 'say' : 'says'} nothing about ${topicOf(c, st.attr!, who)}.`;
    default: return '';
  }
}
/** the caption of what was presented, for the caught card */
export function shownLine(c: Case, pockets: number[]): string {
  const { pair } = factsOf(c, pockets);
  if (pair) return pair.caption;
  return pockets.map((p) => c.pockets[p].caption).join(' ');
}

// ---------------------------------------------------------------------------------------------------------------- state

export type Phase = 'pockets' | 'hearing' | 'won';
export interface Event { kind: 'open' | 'press' | 'wrong' | 'crack' | 'story' | 'break' | 'recess' | 'reveal'; who?: 0 | 1; stmt?: string; pockets?: number[]; line: string; shown?: string; judge?: string }
export interface Hearing {
  ci: number; phase: Phase; opened: number[]; patience: number; speaker: 0 | 1; sel: number; picked: number[];
  round: [number, number]; revealed: string[]; pressed: string[]; caught: string[]; crack: [boolean, boolean]; broken: 0 | 1 | null;
  wrongs: number; recesses: number; last: Event | null;
}
export const caseOf = (s: Hearing) => CASES[s.ci];
export const canPair = (s: Hearing) => caseOf(s).n >= 3;

function freshHearing(s: Hearing) {
  s.patience = MAX_PATIENCE; s.speaker = 0; s.sel = 0; s.picked = []; s.round = [0, 0]; s.revealed = []; s.pressed = []; s.caught = []; s.crack = [false, false]; s.broken = null;
}
/** start a case; pockets already opened (from a save) carry over, and five open pockets go straight to the hearing */
export function startCase(ci: number, opened: number[] = []): Hearing {
  if (!CASES[ci]) throw new Error('no case ' + ci);
  const ok = [...new Set(opened.filter((p) => Number.isInteger(p) && p >= 0 && p < CASES[ci].pockets.length))].slice(0, POCKETS_TO_OPEN);
  const s = { ci, phase: 'pockets', opened: ok, wrongs: 0, recesses: 0, last: null } as unknown as Hearing;
  freshHearing(s);
  if (ok.length === POCKETS_TO_OPEN) s.phase = 'hearing';
  return s;
}
export function openPocket(s: Hearing, p: number): boolean {
  const c = caseOf(s);
  if (s.phase !== 'pockets' || p < 0 || p >= c.pockets.length || s.opened.includes(p) || s.opened.length >= POCKETS_TO_OPEN) return false;
  s.opened.push(p);
  s.last = { kind: 'open', pockets: [p], line: `Enzo unzips the ${c.pockets[p].pocket}: ${c.pockets[p].name}.` };
  return true;
}
export const pocketsLeft = (s: Hearing) => POCKETS_TO_OPEN - s.opened.length;
export function beginHearing(s: Hearing): boolean {
  if (s.phase !== 'pockets' || s.opened.length < POCKETS_TO_OPEN) return false;
  s.phase = 'hearing'; s.last = null; return true;
}
/** the statements a claimant is showing now: their current story, with pressed-out details in place */
export function visible(s: Hearing, who: 0 | 1): Stmt[] {
  const cl = caseOf(s).claimants[who];
  return cl.stories[Math.min(s.round[who], cl.stories.length - 1)].filter((st) => !st.hidden || s.revealed.includes(st.id));
}
export const selected = (s: Hearing): Stmt | null => visible(s, s.speaker)[s.sel] ?? null;
export function setSpeaker(s: Hearing, who: 0 | 1): boolean {
  if (s.phase !== 'hearing') return false;
  if (s.speaker !== who) { s.speaker = who; s.sel = 0; }
  return true;
}
export function selectStmt(s: Hearing, i: number): boolean {
  if (s.phase !== 'hearing') return false;
  const n = visible(s, s.speaker).length;
  if (i < 0 || i >= n) return false;
  s.sel = i; return true;
}
/** pick an item in the strip; from case 3 a second pick adds it, and picking a picked item again drops it */
export function pickItem(s: Hearing, p: number): boolean {
  if (s.phase !== 'hearing' || !s.opened.includes(p)) return false;
  if (s.picked.includes(p)) s.picked = s.picked.filter((x) => x !== p);
  else if (canPair(s) && s.picked.length === 1) s.picked = [s.picked[0], p];
  else s.picked = [p];
  return true;
}
/** press the picked statement: always free, and may add a detail statement */
export function press(s: Hearing): Event | null {
  const st = selected(s);
  if (s.phase !== 'hearing' || !st) return null;
  if (!s.pressed.includes(st.id)) s.pressed.push(st.id);
  const ev: Event = { kind: 'press', who: s.speaker, stmt: st.id, line: st.press };
  if (st.reveals && !s.revealed.includes(st.reveals)) { s.revealed.push(st.reveals); ev.kind = 'reveal'; }
  s.last = ev; return ev;
}
/** present the picked items against the picked statement */
export function present(s: Hearing): Event | null {
  const st = selected(s), c = caseOf(s);
  if (s.phase !== 'hearing' || !st || !s.picked.length || s.caught.includes(st.id)) return null;
  const who = s.speaker, cl = c.claimants[who], pk = [...s.picked];
  const v = judge(c, st, pk);
  if (v === 'caught') {
    s.caught.push(st.id); s.picked = [];
    const shown = shownLine(c, pk);
    if (st.kind === 'white') { s.crack[who] = true; s.last = { kind: 'crack', who, stmt: st.id, pockets: pk, line: st.caught ?? '', shown, judge: c.whiteJudge }; }
    else if (st.kind === 'story' && s.round[who] < cl.stories.length - 1) {
      s.crack[who] = true; s.round[who]++; s.sel = 0;
      s.last = { kind: 'story', who, stmt: st.id, pockets: pk, line: cl.newStory ?? '', shown, judge: 'Cracked! But listen: a new story.' };
    } else {
      s.broken = who; s.phase = 'won';
      const owner = c.claimants[1 - who];
      s.last = { kind: 'break', who, stmt: st.id, pockets: pk, line: cl.breakLine, shown, judge: `${cl.short}'s claim is broken. ${owner.short} gets the ${c.item} back!` };
    }
    return s.last;
  }
  s.wrongs++; s.patience--; s.picked = [];
  const line = wrongLine(c, cl, st, pk);
  if (s.patience <= 0) {
    const opened = s.opened; freshHearing(s); s.opened = opened; s.recesses++;
    s.last = { kind: 'recess', who, stmt: st.id, pockets: pk, line, judge: 'That\'s enough for now. A short recess, then we start the hearing again.' };
  } else s.last = { kind: 'wrong', who, stmt: st.id, pockets: pk, line, judge: 'The mousedeer loses a little patience.' };
  return s.last;
}
export const starEarned = (s: Hearing) => s.phase === 'won' && s.wrongs === 0;
export const ownerOf = (c: Case): 0 | 1 => (c.claimants[0].owner ? 0 : 1);

// ----------------------------------------------------------------------------------------------------------------- save

export interface Save { v: number; done: number[]; stars: number[]; sound: boolean; open: Record<string, number[]> }
export const freshSave = (): Save => ({ v: SAVE_VERSION, done: [], stars: [], sound: true, open: {} });
export function parseSave(raw: string | null | undefined): Save {
  try {
    if (!raw) return freshSave();
    const o = JSON.parse(raw);
    if (!o || o.v !== SAVE_VERSION || !Array.isArray(o.done) || !Array.isArray(o.stars)) return freshSave();
    const ok = (a: unknown[]) => [...new Set(a.filter((n): n is number => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= CASES.length))].sort((a, b) => a - b);
    const done = ok(o.done);
    const open: Record<string, number[]> = {};
    if (o.open && typeof o.open === 'object') for (const c of CASES) {
      const a = o.open[c.id];
      if (!Array.isArray(a)) continue;
      const ps = [...new Set(a.filter((p: unknown) => Number.isInteger(p) && (p as number) >= 0 && (p as number) < c.pockets.length))] as number[];
      if (ps.length && ps.length <= POCKETS_TO_OPEN && ps.length === a.length) open[c.id] = ps;
    }
    return { v: SAVE_VERSION, done, stars: ok(o.stars).filter((n) => done.includes(n)), sound: o.sound !== false, open };
  } catch { return freshSave(); }
}
/** remember the pockets opened in a case (so a reload keeps them) */
export function notePockets(save: Save, s: Hearing): Save {
  if (s.phase === 'won') return save;
  return { ...save, open: { ...save.open, [caseOf(s).id]: [...s.opened] } };
}
export function finishCase(save: Save, s: Hearing): Save {
  if (s.phase !== 'won') return save;
  const n = caseOf(s).n;
  const done = [...new Set([...save.done, n])].sort((a, b) => a - b);
  const stars = starEarned(s) ? [...new Set([...save.stars, n])].sort((a, b) => a - b) : save.stars;
  const open = { ...save.open }; delete open[caseOf(s).id];
  return { ...save, done, stars, open };
}
/** case n opens once case n-1 is stamped */
export const caseOpen = (save: Save, n: number) => n === 1 || save.done.includes(n - 1);

// --------------------------------------------------------------------------------------------------------------- solver

/** every way to choose k of n pockets */
export function combos(n: number, k: number): number[][] {
  const out: number[][] = [];
  const go = (start: number, acc: number[]) => { if (acc.length === k) { out.push(acc); return; } for (let i = start; i < n; i++) go(i + 1, [...acc, i]); };
  go(0, []); return out;
}
/** a careful player's next move from what is on screen: an unpressed statement to press, or a (statement, items) present
 *  whose items visibly show the same fact with another value. Reads only opened items and visible statements. */
export function nextMove(s: Hearing): { kind: 'press'; who: 0 | 1; i: number } | { kind: 'present'; who: 0 | 1; i: number; pockets: number[] } | null {
  const c = caseOf(s);
  for (const who of [0, 1] as const) {
    const vs = visible(s, who);
    for (let i = 0; i < vs.length; i++) if (!s.pressed.includes(vs[i].id)) return { kind: 'press', who, i };
  }
  const sets: number[][] = s.opened.map((p) => [p]);
  if (canPair(s)) for (const a of s.opened) for (const b of s.opened) if (a < b) sets.push([a, b]);
  // break fibs first, then the rest: a careful player still catches a white fib if it is the only one in sight
  for (const pass of ['break', 'any'] as const) for (const who of [0, 1] as const) {
    const vs = visible(s, who);
    for (let i = 0; i < vs.length; i++) {
      const st = vs[i];
      if (s.caught.includes(st.id) || !st.attr) continue;
      if (pass === 'break' && st.kind === 'white') continue;
      for (const ps of sets) if (judge(c, st, ps) === 'caught') return { kind: 'present', who, i, pockets: ps };
    }
  }
  return null;
}
