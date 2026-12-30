// The Road Has Teeth: who races, what can be bolted on, and the roads themselves. Only facts here, no rules.
import type { Stretch } from './teeth-road.js';
import { TATTERS_1, TATTERS_2, TATTERS_3, LOW_1, LOW_2, LOW_3, CORK_1, CORK_2, CORK_3, GRAN_1, GRAN_2, GRAN_3 } from './teeth-roads.js';

// ---------------------------------------------------------------- the drivers: what they are is how they drive
export type Who = 'slipper' | 'nib' | 'clatter' | 'fandango' | 'wick' | 'ballast' | 'thunder' | 'quicksilver';
export interface Driver {
  name: string;
  line: string;
  /** size of the picture, and how far a knock throws them */ size: number;
  weight: number;
  /** mirrors your line this much, this many ticks late */ block?: number;
  late?: number;
  /** swings from side to side */ weave?: number;
  /** loses this share of speed in bends, in the dark, close behind (cannot stand being watched) */ bends?: number;
  dark?: number;
  watched?: number;
  /** picks up the coins ahead of you, and drops them when knocked */ thief?: 1;
  /** sits in your wake and slings past */ drafts?: 1;
  /** leans on you when alongside */ shoves?: 1;
  says: { pass: string[]; passed: string[]; knock: string[]; win: string; lose: string };
}
export const CAST: Record<Who, Driver> = {
  slipper: {
    name: 'Slipper',
    line: 'Brakes for every bend',
    size: 1.3,
    weight: 1,
    bends: 0.09,
    says: {
      pass: ['Slow and steady!', 'So sorry, excuse me!'],
      passed: ['Oh, dear me.', 'Is it a bend?'],
      knock: ['My shell!'],
      win: 'Well! Nobody is more surprised than I am.',
      lose: 'I knew I should have left yesterday.',
    },
  },
  nib: {
    name: 'Nib',
    line: 'Never sits still',
    size: 1.05,
    weight: 1.6,
    weave: 1,
    says: {
      pass: ['Can’t stop can’t stop!', 'Zip!'],
      passed: ['Wait wait wait!', 'Not fair!'],
      knock: ['Wheee!'],
      win: 'Again again again!',
      lose: 'Best of three? Best of nine?',
    },
  },
  clatter: {
    name: 'Clatter',
    line: 'Takes your coins',
    size: 1.2,
    weight: 1.1,
    thief: 1,
    says: {
      pass: ['Finders keepers!', 'Ooh, shiny!'],
      passed: ['That’s mine!', 'Oi!'],
      knock: ['My lovely money!'],
      win: 'A pleasure doing business.',
      lose: 'You’ll want to count your spoons.',
    },
  },
  fandango: {
    name: 'Fandango',
    line: 'Can’t bear being watched',
    size: 1.35,
    weight: 1,
    watched: 0.075,
    says: {
      pass: ['Admire me!', 'Do try to keep up!'],
      passed: ['How very DARE you!', 'My good side!'],
      knock: ['Not the feathers!'],
      win: 'Applause, please.',
      lose: 'The light was all wrong.',
    },
  },
  wick: {
    name: 'Wick',
    line: 'Slows down in the dark',
    size: 1.15,
    weight: 1.35,
    dark: 0.1,
    says: {
      pass: ['Leave a light on!', 'So bright up here!'],
      passed: ['Don’t leave me!', 'Is it dark? It’s dark.'],
      knock: ['My lamp!'],
      win: 'I found the way! Me!',
      lose: 'It was ever so dark.',
    },
  },
  ballast: {
    name: 'Ballast',
    line: 'Won’t move over',
    size: 1.8,
    weight: 0.4,
    block: 1,
    late: 27,
    says: {
      pass: ['Coming through.', 'Mind your backs.'],
      passed: ['Hrmph.', 'You’ll tire.'],
      knock: ['Was that you?'],
      win: 'Told you.',
      lose: 'Hrm. Take the keel, then.',
    },
  },
  thunder: {
    name: 'Old Thunder',
    line: 'Taught all the others',
    size: 2.0,
    weight: 0.45,
    block: 0.7,
    late: 20,
    drafts: 1,
    shoves: 1,
    says: {
      pass: ['Watch and learn!', 'Boom!'],
      passed: ['Cheek!', 'Who taught you that?'],
      knock: ['Ha! Better!'],
      win: 'Come back when you’ve grown.',
      lose: 'Well, well. She’s going to like you.',
    },
  },
  quicksilver: {
    name: 'Quicksilver',
    line: 'You hear it first',
    size: 1.3,
    weight: 1,
    drafts: 1,
    says: { pass: ['...'], passed: ['Oh. Hello.'], knock: ['...!'], win: 'Tomorrow, then.', lose: 'At last. Somebody.' },
  },
};

// ---------------------------------------------------------------- the parts: each changes what you do, and shows on the car. Two fit at once
export type PartId = 'burner' | 'nose' | 'tyres' | 'horns' | 'fan' | 'keel' | 'spurs' | 'bell';
export interface Part {
  id: PartId;
  name: string;
  line: string;
  more: string;
  cost: number;
  /** price of the second, bigger one */ cost2: number;
  /** won from this driver, never sold */ from?: Who;
}
export const PARTS: readonly Part[] = [
  {
    id: 'burner',
    name: 'Second burner',
    line: 'Every boost lasts a third longer',
    more: 'Every boost lasts more than half as long again',
    cost: 60,
    cost2: 420,
  },
  {
    id: 'nose',
    name: 'Long nose',
    line: 'Wakes reach twice as far and throw you faster',
    more: 'Swinging out of a wake gives a full boost',
    cost: 110,
    cost2: 420,
  },
  {
    id: 'tyres',
    name: 'Fat tyres',
    line: 'The slide gauge fills faster',
    more: 'The slide gauge fills faster still',
    cost: 190,
    cost2: 480,
  },
  {
    id: 'horns',
    name: 'Ram horns',
    line: 'Touch a rival and they fly',
    more: 'Every rival you send flying is a boost',
    cost: 260,
    cost2: 480,
  },
  {
    id: 'fan',
    name: 'Fandango’s fan',
    line: 'Glide when you fly, and rings push you',
    more: 'Rings push twice as hard',
    cost: 0,
    cost2: 440,
    from: 'fandango',
  },
  {
    id: 'keel',
    name: 'Ballast’s keel',
    line: 'Hold a slide as long as you like',
    more: 'Hold a full slide, and the boost keeps growing',
    cost: 0,
    cost2: 440,
    from: 'ballast',
  },
  {
    id: 'spurs',
    name: 'Nib’s spurs',
    line: 'Walls no longer slow you down',
    more: 'Slides along a wall fill twice as fast',
    cost: 0,
    cost2: 440,
    from: 'nib',
  },
  {
    id: 'bell',
    name: 'Thunder’s bell',
    line: 'Every pass is a boost',
    more: 'Every pass is a big boost',
    cost: 0,
    cost2: 500,
    from: 'thunder',
  },
];

// ---------------------------------------------------------------- the serpents
export interface Serpent {
  name: string;
  line: string;
  /** how she looks: fins, girth, sheen, what the sky does */ fin: 'rag' | 'lamp' | 'spiral' | 'plate';
  girth: number;
  shine: number;
  deck: 'low' | 'mid' | 'none';
}
export const SERPENTS: readonly Serpent[] = [
  { name: 'Tatters', line: 'Old, gentle, and ticklish', fin: 'rag', girth: 1, shine: 0, deck: 'low' },
  { name: 'Low Water', line: 'Goes under. Often', fin: 'lamp', girth: 1.1, shine: 1, deck: 'mid' },
  { name: 'Corkscrew', line: 'Rolls over in her sleep', fin: 'spiral', girth: 0.85, shine: 0.3, deck: 'low' },
  { name: 'The Grandmother', line: 'Shedding, and not in the mood', fin: 'plate', girth: 1.5, shine: 0, deck: 'low' },
];

export interface Race {
  serpent: number;
  name: string;
  /** what the hand learns here, in a few words */ learn: string;
  foes: Who[];
  road: readonly Stretch[];
  flip?: 1 | -1;
  /** the parts that were measured to help here, best first: the first one within reach wears a flag on the shelf */ tips: readonly PartId[];
  /** how fast the best of them goes: 1 is a car on the throttle that never slides */ pace: number;
  /** step down in pace from one rival to the next */ spread?: number;
  /** the last stretch is the chase */ chase?: 1;
  day?: 1;
  /** who leads out of the last bend and drives cleanly cannot be passed on the last straight */ shut?: 1;
  /** comes past you once, half way, so that there is somebody to catch */ tease?: 1;
}
export const RACES: readonly Race[] = [
  {
    serpent: 0,
    name: 'The tail end',
    learn: 'Slide the bends, let go for a boost',
    foes: ['slipper'],
    road: TATTERS_1,
    pace: 1.2,
    tips: [],
    tease: 1,
  },
  {
    serpent: 0,
    name: 'Up the back',
    learn: 'Sit in a wake, then swing out',
    foes: ['fandango', 'clatter', 'nib', 'slipper'],
    road: TATTERS_2,
    flip: -1,
    pace: 1.26,
    tips: ['nose', 'burner'],
    spread: 0.02,
    shut: 1,
  },
  {
    serpent: 0,
    name: 'Fandango’s leap',
    learn: 'Press Space on the gold: fly',
    foes: ['fandango'],
    road: TATTERS_3,
    pace: 1.3,
    tips: ['fan', 'keel', 'horns'],
  },
  {
    serpent: 1,
    name: 'Lamp and wing',
    learn: 'Wet: slides run on. Follow the coins',
    foes: ['wick'],
    road: LOW_1,
    pace: 1.33,
    tips: ['horns'],
  },
  {
    serpent: 1,
    name: 'Shoulder to shoulder',
    learn: 'Boost or slide into them',
    foes: ['ballast', 'clatter', 'nib', 'wick'],
    road: LOW_2,
    flip: -1,
    pace: 1.385,
    tips: ['spurs', 'horns'],
    spread: 0.018,
  },
  {
    serpent: 1,
    name: 'Ballast won’t budge',
    learn: 'Show him one side, take the other',
    foes: ['ballast'],
    road: LOW_3,
    pace: 1.335,
    tips: ['horns'],
  },
  {
    serpent: 2,
    name: 'Turning in',
    learn: 'Stay on the glowing vein',
    foes: ['clatter'],
    road: CORK_1,
    pace: 1.315,
    tips: ['spurs', 'horns'],
  },
  {
    serpent: 2,
    name: 'Up the walls',
    learn: 'Slide with two wheels on the wall',
    foes: ['fandango', 'nib', 'wick', 'clatter'],
    road: CORK_2,
    flip: -1,
    pace: 1.54,
    tips: ['keel', 'tyres'],
    spread: 0.018,
  },
  {
    serpent: 2,
    name: 'Nib, never still',
    learn: 'Hold Space in the air: land sideways',
    foes: ['nib'],
    road: CORK_3,
    pace: 1.27,
    tips: ['horns', 'spurs', 'tyres'],
  },
  {
    serpent: 3,
    name: 'Loose plates',
    learn: 'Up a lifted plate is a short cut',
    foes: ['slipper'],
    road: GRAN_1,
    pace: 1.535,
    tips: ['spurs', 'keel', 'burner'],
  },
  {
    serpent: 3,
    name: 'Coming away',
    learn: 'Half the road is missing',
    foes: ['ballast', 'fandango', 'clatter', 'wick'],
    road: GRAN_2,
    flip: -1,
    pace: 1.265,
    tips: ['nose'],
    spread: 0.018,
  },
  {
    serpent: 3,
    name: 'Old Thunder',
    learn: 'Then she turns round',
    foes: ['thunder'],
    road: GRAN_3,
    pace: 1.325,
    tips: ['horns'],
    chase: 1,
  },
  // by day, the other way round, against the one who is faster than all of them
  {
    serpent: 0,
    name: 'Tatters by day',
    learn: 'Quicksilver, and your own ghost',
    foes: ['quicksilver'],
    road: TATTERS_3,
    flip: -1,
    pace: 1.39,
    tips: ['keel', 'fan', 'horns'],
    day: 1,
  },
  {
    serpent: 1,
    name: 'Low Water by day',
    learn: 'Quicksilver, and your own ghost',
    foes: ['quicksilver'],
    road: LOW_1,
    flip: -1,
    pace: 1.49,
    tips: ['horns', 'spurs'],
    day: 1,
  },
  {
    serpent: 2,
    name: 'Corkscrew by day',
    learn: 'Quicksilver, and your own ghost',
    foes: ['quicksilver'],
    road: CORK_3,
    flip: -1,
    pace: 1.38,
    tips: ['horns'],
    day: 1,
  },
  {
    serpent: 3,
    name: 'Grandmother by day',
    learn: 'Quicksilver, and your own ghost',
    foes: ['quicksilver'],
    road: GRAN_1,
    flip: -1,
    pace: 1.56,
    tips: ['spurs', 'keel', 'burner'],
    day: 1,
  },
];
/** the twelve that are the road; the rest open when it is done */
export const MAIN = 12;
export const lengthOf = (r: Race) => r.road.reduce((a, q) => a + q[0], 0);
