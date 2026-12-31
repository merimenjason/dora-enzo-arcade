// A Nice Quiet Hill: everything that is true at one moment, as plain data. A copy of it plays on by itself, and a save is one.
import { BELL_PLOT, OWN, PLOTS, lanes, type Lane } from './hill-town.js';
import type { Up } from './hill-days.js';

export const TICK = 1 / 60;
/** seconds from footfall to footfall */
export const STEP = 1.5;
export interface House {
  /** it keeps this number when it moves: the picture follows it */ id: number;
  kind: number;
  floor: number;
  /** 0 to 1: 1 is ready to ring */ fill: number;
  /** rung in the air: pays when it lands */ hot: boolean;
  /** seconds until it opens again after a wave, a bough, a stone */ shut: number;
  /** knocked flat: so many clicks put it up again */ down: number;
  /** when it was rung last */ last: number;
}
export type Phase = '' | 'in' | 'up' | 'hang' | 'fall';
export type DropKind = 'fish' | 'fruit' | 'dream' | 'spark' | 'heart';
export interface Drop {
  id: number;
  kind: DropKind;
  x: number;
  z: number;
  x1: number;
  z1: number;
  /** the ground under it */ y1: number;
  t: number;
  life: number;
  val: number;
}
export type State = 'day' | 'wake' | 'meet' | 'night' | 'end';
/* eslint-disable @typescript-eslint/no-explicit-any */
export interface Ev {
  type: string;
  [k: string]: any;
}
export interface Game {
  v: 1;
  /** the dice */ dice: number;
  time: number;
  day: number;
  /** how often this day was begun */ tries: number;
  /** the road is done: any day may be walked again */ free: boolean;
  state: State;
  stateT: number;
  /** seconds he has walked today */ dayT: number;
  part: number;
  coins: number;
  /** all he has taken today, and what the street rings brought of it */ earned: number;
  folk: number;
  folk0: number;
  /** the card that is up */ sel: number;
  bell: boolean;
  awake: boolean;
  houses: (House | null)[];
  ids: number;
  lanes: Lane[];
  /** the streets that have stood today, with their beds and who sleeps in them */ beds: Record<string, { n: number; in: number }>;
  /** streets ever seen, by number, and how often each was rung through */ book: number[];
  /** how many streets the longest ring ran through */ longest: number;
  pops: { i: number; at: number; link: number; by: By; of: number; half: boolean }[];
  calls: { at: number; lane: Lane; by: By }[];
  drops: Drop[];
  dropId: number;
  dropT: number;
  nose: { v: number; taps: number; phase: Phase; t: number; /** when it was tickled last */ at: number };
  /** what is in the hand while the houses fly: from, and the plot below it (-1: none) */ held: {
    i: number;
    to: number;
  } | null;
  moves: number;
  /** the order in which they come down, and how many have */ order: number[];
  landed: number;
  itch: { i: number; n: number; need: number; t: number; lim: number } | null;
  /** how often it has itched today */ itches: number;
  thump: number;
  thumpT: number;
  stone: { i: number; t: number; lim: number; hit: boolean; big?: boolean } | null;
  hits: number;
  stoneT: number;
  /** the tide, the boughs, her breath: when they come next, and how often they did */ surge: number;
  surges: number;
  /** day 9 begins with the bridges alone: when the waves came in, 0 before */ tide: number;
  noise: number;
  grump: number;
  /** dreams caught in one sweep of the hand, and when the last one was */ sweep: number;
  sweepT: number;
  /** the pictures she has seen today */ seen: string[];
  /** dreams caught tonight */ dreams: number;
  /** friends who walk alongside; how many of them one ring has reached; when the next one comes */ heads: number;
  joinedUp: number;
  /** which of them: the ones a street over their bridge has reached */ ties: number[];
  headT: number;
  /** the last day: when the last friend came alongside, and for how long a street has hung over a bridge */ cameT: number;
  tieT: number;
  looks: number[];
  stepT: number;
  steps: number;
  enzoT: number;
  bellT: number;
  /** today */ sneezes: number;
  /** today: streets that came true, houses knocked flat, tens of folk more than were needed */ opened: number;
  flats: number;
  tens: number;
  /** the farthest day he has come to; and where he goes on after an old day is walked once more (0: this is no old day) */ far: number;
  home: number;
  homeTries: number;
  /** how often the presents were looked at anew tonight */ looked: number;
  won: boolean | null;
  joined: number;
  /** folk of the day as counted when they met */ tally: number;
  greetT: number;
  /** what the evening card needs to know: seconds with every street full, seconds with one shut, when all were full first */ full: number;
  dull: number;
  fullAt: number;
  bought: number;
  /** the house he rang last, and when: whoever clicks there at the same moment was not wrong */ quick: { at: number[]; t: number; by: By };
  ups: Record<Up['id'], number>;
  /** what was taken this evening */ got: string[];
  best: Record<number, number>;
  ev: Ev[];
  stats: {
    clicks: number;
    rung: number;
    builds: number;
    swaps: number;
    /** the longest time with nothing to do, and on which day */ idle: number;
    idleMax: number;
    idleAt: number;
    dead: Record<number, number>;
  };
}
export type By = 'you' | 'enzo' | 'self' | 'thump';
export function create(seed = 1): Game {
  return {
    v: 1,
    dice: (seed * 977 + 5) | 0,
    time: 0,
    day: 1,
    tries: 1,
    free: false,
    state: 'day',
    stateT: 0,
    dayT: 0,
    part: 0,
    coins: 32,
    earned: 0,
    folk: 0,
    folk0: 0,
    sel: 0,
    bell: false,
    awake: false,
    houses: PLOTS.map(() => null),
    ids: 0,
    lanes: [],
    beds: {},
    book: [],
    longest: 0,
    pops: [],
    calls: [],
    drops: [],
    dropId: 0,
    dropT: 0,
    nose: { v: 0, taps: 0, phase: '', t: 0, at: -9 },
    held: null,
    moves: 0,
    order: [],
    landed: 0,
    itch: null,
    itches: 0,
    thump: 0,
    thumpT: 0,
    stone: null,
    hits: 0,
    stoneT: 0,
    surge: 0,
    surges: 0,
    tide: 0,
    noise: 0,
    grump: 0,
    sweep: 0,
    sweepT: -9,
    seen: [],
    dreams: 0,
    heads: 0,
    joinedUp: 0,
    ties: [],
    headT: 0,
    cameT: 0,
    tieT: 0,
    looks: [],
    stepT: 0,
    steps: 0,
    enzoT: 1.5,
    bellT: 0,
    sneezes: 0,
    opened: 0,
    flats: 0,
    tens: 0,
    far: 1,
    home: 0,
    homeTries: 1,
    looked: 0,
    won: null,
    joined: 0,
    tally: 0,
    greetT: 0,
    full: 0,
    dull: 0,
    fullAt: -1,
    bought: 0,
    quick: { at: [], t: -9, by: 'self' },
    ups: { sneeze: 0, rope: 0, enzo: 0, pepper: 0, broom: 0, floor: 0, lamp: 0 },
    got: [],
    best: {},
    ev: [],
    stats: {
      clicks: 0,
      rung: 0,
      builds: 0,
      swaps: 0,
      idle: 0,
      idleMax: 0,
      idleAt: 0,
      dead: {},
    },
  };
}
/** a number from 0 to 1; the dice are part of the state */
export function roll(g: { dice: number }) {
  g.dice = (g.dice + 0x6d2b79f5) | 0;
  let t = Math.imul(g.dice ^ (g.dice >>> 15), 1 | g.dice);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const town = (g: Game) => g.houses.map((h) => (h ? h.kind : -1));
/** after anything was built or moved */
export function relay(g: Game) {
  g.lanes = lanes(town(g));
}
export const own = (i: number) => i !== BELL_PLOT && i < OWN;
