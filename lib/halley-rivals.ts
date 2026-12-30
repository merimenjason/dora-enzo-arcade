// Halley's Backhand: who you play, in order, and what is on the shelf. Data only; the rules that use it are in halley-game.ts.

/** A trick is a habit with a hole in it. Each one has its own few lines in the rules, its own tell in the drawing, and one
 *  thing the hand does about it (weakAim in halley-game.ts names it). */
export type Trick =
  | 'flop'
  | 'guess'
  | 'dents'
  | 'gap'
  | 'dark'
  | 'spin'
  | 'hole'
  | 'orbit'
  | 'heavy'
  | 'backhand'
  | 'borrow';

export interface Rival {
  id: string;
  name: string;
  /** for the row of nine on the card */ short: string;
  /** how much of a later year's gain is his: 1 if nothing is said */ grows?: number;
  tricks: Trick[];
  /** m/s, seconds before a move, metres of clean reach and of the lunge past it */
  speed: number;
  react: number;
  reach: number;
  lunge: number;
  /** share of that speed he keeps running to the net or away from it */
  fwd: number;
  /** seconds on the floor after a lunge that had nothing to do with his habit; how long the high ball hangs */
  down: number;
  lob: number;
  /** the heat at which it starts to be too much, and how fast it flies here (more is slower) */
  grit: number;
  pace: number;
  /** share of returns played to your open side; how wide; share of big ones and of drops */
  cross: number;
  wide: number;
  puff: number;
  drop: number;
  /** how near every return is kept: 1 is just within reach of somebody `grace` seconds late */
  fair: number;
  grace: number;
  /** the time he leaves her to start running in, in seconds: 0.48 if nothing is said */ start?: number;
  /** how early he runs, in metres off the middle, and what a wrong guess costs in seconds */
  cheat?: number;
  turn?: number;
  /** metres more that he throws himself for a smash: the later ones do not lie down for one */
  save: number;
  /** points to win, 6 if not given */
  need?: number;
  /** last-ditch saves in a point by the end of the match, times 7/8 or so */
  guts?: number;
  /** share of heavy ones */
  heavy?: number;
  /** what he taught you, on the card after you beat him, and the way to beat him, shown once you have lost two points */
  /** the habit is hidden for this many hits, and for this many more by match point (6 if not given) */
  wait?: number;
  grow?: number;
  mate?: boolean;
  line: string;
  tip: string;
}

export const RIVALS: Rival[] = [
  {
    id: 'gulp',
    name: 'GULP',
    short: 'Gulp',
    tricks: ['flop'],
    guts: 5,
    speed: 5.4,
    react: 0.26,
    reach: 1.25,
    lunge: 1.5,
    save: 0,
    fwd: 0.5,
    down: 1.25,
    lob: 2.1,
    grit: 13,
    pace: 1.1,
    cross: 0.5,
    wide: 0.6,
    puff: 0.14,
    drop: 0,
    fair: 0.98,
    grace: 0.34,
    line: 'Short ones. Every time. My poor belly.',
    tip: 'He belly-flops on short ones',
  },
  {
    id: 'stilts',
    name: 'STILTS',
    short: 'Stilts',
    tricks: ['guess'],
    guts: 6,
    speed: 7.2,
    react: 0.2,
    reach: 1.3,
    lunge: 1.0,
    save: 0.6,
    fwd: 1,
    down: 0.95,
    lob: 1.85,
    grit: 13.5,
    pace: 0.98,
    cross: 0.62,
    wide: 0.9,
    puff: 0,
    drop: 0.3,
    fair: 0.98,
    grace: 0.3,
    cheat: 3.3,
    turn: 0.55,
    line: 'I was sure you would go the other way.',
    tip: 'Watch where he runs. Hit where he was',
  },
  {
    id: 'quarry',
    name: 'QUARRY',
    short: 'Quarry',
    tricks: ['dents', 'heavy'],
    guts: 7,
    heavy: 0.3,
    wait: 2,
    speed: 4.0,
    react: 0.36,
    reach: 1.4,
    lunge: 0.9,
    save: 0.4,
    fwd: 1,
    down: 1.25,
    lob: 1.95,
    grit: 13,
    pace: 0.94,
    cross: 0.6,
    wide: 0.9,
    puff: 0,
    drop: 0.06,
    fair: 0.95,
    grace: 0.36,
    line: 'You broke my floor. Nobody breaks my floor.',
    tip: 'Hit the slab that has come loose',
  },
  {
    id: 'twins',
    name: 'THE TWINS',
    short: 'Twins',
    tricks: ['gap'],
    guts: 5,
    grow: 4,
    speed: 6.6,
    react: 0.2,
    reach: 1.7,
    lunge: 0.9,
    save: 1,
    fwd: 1,
    down: 1.0,
    lob: 1.85,
    grit: 13,
    pace: 1.2,
    cross: 0.6,
    wide: 1.0,
    puff: 0,
    drop: 0.12,
    fair: 1.0,
    start: 0.29,
    grace: 0.34,
    mate: true,
    line: 'It was yours. No, it was yours.',
    tip: 'Left, right, then through the middle',
  },
  {
    id: 'eclipse',
    name: 'MADAM ECLIPSE',
    short: 'Eclipse',
    need: 7,
    tricks: ['dark'],
    guts: 6,
    wait: 2,
    speed: 6.4,
    react: 0.2,
    reach: 1.45,
    lunge: 1.0,
    save: 1,
    fwd: 1,
    down: 1.0,
    lob: 1.85,
    grit: 12,
    pace: 1.18,
    cross: 0.6,
    wide: 0.75,
    puff: 0,
    drop: 0.1,
    fair: 0.92,
    start: 0.33,
    grow: 3,
    grace: 0.37,
    line: 'You looked at the floor. How clever.',
    tip: 'Her light has no shadow. Hit the light',
  },
  {
    id: 'champion',
    name: 'THE OLD CHAMPION',
    short: 'Champion',
    need: 7,
    tricks: ['spin'],
    guts: 6,
    wait: 4,
    speed: 6.0,
    react: 0.24,
    reach: 1.5,
    lunge: 0.9,
    save: 2.2,
    fwd: 1,
    down: 1.5,
    lob: 1.95,
    grit: 13.5,
    pace: 0.8,
    cross: 0.8,
    wide: 1.1,
    puff: 0.18,
    drop: 0.08,
    fair: 0.95,
    start: 0.1,
    grow: 4,
    grace: 0.2,
    line: 'I held her backhand for one second. Plant your feet, late. Like this.',
    tip: 'He leans one way. Hit the other side',
  },
  {
    id: 'tide',
    name: 'LOW TIDE',
    short: 'Low Tide',
    wait: 3,
    grows: 0.45,
    need: 7,
    tricks: ['hole', 'heavy'],
    guts: 6,
    speed: 8.6,
    react: 0.18,
    reach: 1.35,
    lunge: 1.0,
    save: 1.6,
    fwd: 0.28,
    down: 1.0,
    lob: 1.85,
    grit: 14,
    pace: 0.85,
    cross: 0.75,
    wide: 1.04,
    puff: 0.18,
    drop: 0.16,
    heavy: 0.32,
    fair: 1.0,
    start: 0.15,
    grow: 4,
    grace: 0.28,
    line: 'Sideways I am perfect. Sideways.',
    tip: 'She only runs sideways. Short to a corner, then deep',
  },
  {
    id: 'gulp2',
    name: 'GULP AGAIN',
    short: 'Gulp again',
    need: 7,
    tricks: ['borrow', 'heavy'],
    guts: 7,
    grow: 4,
    speed: 7.0,
    react: 0.18,
    reach: 1.35,
    lunge: 1.0,
    save: 2.6,
    fwd: 1,
    down: 1.0,
    lob: 1.8,
    grit: 13.5,
    pace: 0.88,
    cross: 0.75,
    wide: 0.96,
    puff: 0.2,
    drop: 0.12,
    heavy: 0.4,
    fair: 1.05,
    start: 0.13,
    wait: 3,
    grace: 0.24,
    cheat: 3.3,
    turn: 0.4,
    line: 'I trained all year for that. Go on. She is waiting.',
    tip: 'See whose trick he is using',
  },
  {
    id: 'halley',
    name: 'HALLEY',
    short: 'Halley',
    need: 7,
    tricks: ['orbit'],
    guts: 10,
    speed: 7.6,
    react: 0.14,
    reach: 1.7,
    lunge: 1.0,
    save: 3,
    fwd: 1,
    down: 0.8,
    lob: 1.6,
    grit: 13,
    pace: 0.937,
    cross: 0.75,
    wide: 1.02,
    puff: 0.18,
    drop: 0.14,
    heavy: 0.27,
    fair: 1.1,
    start: 0.08,
    wait: 2,
    grow: 4,
    grace: 0.2,
    turn: 0.4,
    line: 'I only come this way once in a long while. I am glad it was you.',
    tip: 'Hit where she has just come from',
  },
];
export const LAST = RIVALS.length - 1;
/** what somebody usually owns when they first get to each of the nine: so many off the shelf, from the left, and so much in the
 *  purse. The checks play with this, and so does whoever starts later on */
export const HAVE = [0, 1, 2, 3, 4, 5, 6, 7, 7],
  PURSE = [0, 60, 120, 120, 150, 180, 200, 220, 260];

/** The second year: everybody keeps his own habit and has learnt one more from somebody he watched. Caught at one, he goes
 *  over to the other. Gulp has learnt them all */
export const LEARNT: Record<string, Trick> = {
  gulp: 'guess',
  stilts: 'dents',
  quarry: 'spin',
  twins: 'dents',
  eclipse: 'guess',
  champion: 'dents',
  tide: 'dark',
  gulp2: 'flop',
  halley: 'guess',
};
/** whose habit it was first: for the words on the court and the card */
export const WHOSE: Partial<Record<Trick, string>> = {
  flop: 'gulp',
  guess: 'stilts',
  dents: 'quarry',
  gap: 'twins',
  dark: 'eclipse',
  spin: 'champion',
  hole: 'tide',
  orbit: 'halley',
};

export interface Item {
  id: string;
  name: string;
  what: string;
  cost: number;
  /** on the shelf once this rival is beaten */ after: number;
}
export const SHOP: Item[] = [
  {
    id: 'boots',
    name: 'SPRING BOOTS',
    what: 'dive when the ring is orange: it comes back hard, where the arrow points',
    cost: 80,
    after: -1,
  },
  {
    id: 'pan',
    name: 'BIG PAN',
    what: 'Space just as it lands: breaks a save, or throws the rival back',
    cost: 220,
    after: -1,
  },
  {
    id: 'furnace',
    name: 'FURNACE BAT',
    what: 'use the rival’s trick on a hot comet: it burns straight through',
    cost: 380,
    after: 0,
  },
  {
    id: 'eye',
    name: 'HERON CALL',
    what: 'press Space after your hit: the rival shows the trick',
    cost: 500,
    after: 1,
  },
  {
    id: 'hammer',
    name: 'STONE HAMMER',
    what: 'your smashes fly faster',
    cost: 620,
    after: 2,
  },
  {
    id: 'enzo',
    name: 'ENZO STAYS',
    what: 'he stays on court and saves two you miss, every match',
    cost: 740,
    after: 3,
  },
  {
    id: 'tea',
    name: 'MOON TEA',
    what: 'the comet flies slower',
    cost: 860,
    after: 4,
  },
  {
    id: 'wind',
    name: 'SECOND WIND',
    what: 'one more chance at the point that beats you',
    cost: 980,
    after: 5,
  },
];
