// The Road Has Teeth: what a race is made of, the numbers it is tuned with, and the push every trick ends in.
import { BASE, type Car, type CarSpec } from './teeth-car.js';
import type { PartId, Race } from './teeth-world.js';
import type { Rival } from './teeth-rivals.js';
import { DS, NEAR, grow, hump, max, min, nodeAt, place, type Body, type Dot, type Ring, type Spot, type Track } from './teeth-road.js';

export const CRUISE = 27,
  SPEC: CarSpec = { ...BASE, ratios: BASE.ratios.slice(), drag: 3.6 };
/** The slide: how fast it fills, the marks for a small, a middling and a full boost, and how long each lasts. Full, it screams for a moment and then the tail steps out. */
export const SLIDE = { fill: 0.55, marks: [0.33, 0.67, 1], secs: [0, 0.5, 0.95, 1.75], mul: 3.3, scream: 0.62, spin: 0.8 };
export const TOW = { near: 4.5, far: 27, side: 1.25, fill: 1.4, pull: 6.5 };
/** Rings catch you this wide; each one throws you on. */
export const RING = { wide: 2.6, secs: 0.4, kick: 1.4 };
/** Space on a glowing crest springs you off it: from this many metres before the lip to this many after, which is just what is painted gold. For `wait` metres before that Space does nothing at all: the gold is coming. */
export const SPRING = { wait: 80, from: 46, to: 6, up: 9, secs: 0.8, kick: 4 };
/** So many coins fit in a thief's cart. Pass him or knock him and you have them back. */
export const CART = 12;
/** the finish line, so many metres before the end of the road */
export const LINE = 5;
/** So many coins in a row in the dark make a boost. */
export const LAMPS = { run: 6, secs: 3.4, kick: 17 };
/** Landing with Space held, before a bend. */
export const SIDEWAYS = { secs: 1, kick: 6 };
export type Input = { x: number; press: boolean; held: boolean };
export type Fit = Partial<Record<PartId, number>>;
export type Ev =
  | {
      type:
        | 'drop'
        | 'roar'
        | 'spin'
        | 'fall'
        | 'back'
        | 'ghosted'
        | 'wake'
        | 'mouth'
        | 'snap'
        | 'gulp'
        | 'chase'
        | 'scream'
        | 'side'
        | 'early'
        | 'spring'
        | 'shiver';
    }
  | { type: 'loot'; n: number; r: Rival }
  | { type: 'steal'; r: Rival; q: Dot }
  | { type: 'drift'; dir: number }
  | { type: 'tier'; tier: number }
  | { type: 'letgo'; tier: number; long: number }
  | { type: 'boost'; why: 'sling' | 'ring' | 'bell' | 'horns' | 'lamps' }
  | { type: 'land'; v: number; big: boolean; air: number }
  | { type: 'lip'; side: number }
  | { type: 'dot'; n: number; q: Dot }
  | { type: 'ring'; q: Ring; n: number }
  | { type: 'pass' | 'lost'; r: Rival; first: boolean }
  | { type: 'knock'; r: Rival; big: boolean; side: number }
  | { type: 'toss' | 'rland' | 'honk' | 'rfall'; r: Rival }
  | { type: 'say'; r: Rival; text: string }
  | { type: 'place'; k: string }
  | { type: 'hop' | 'hopped' }
  | { type: 'leap'; won: boolean }
  | { type: 'over'; won: boolean };
export interface Hop {
  s0: number;
  s1: number;
  t: number;
  T: number;
  a: Spot;
  b: Spot;
  high: number;
}
export interface Fly extends Spot {
  x0: number;
  y0: number;
  z0: number;
  vx: number;
  vy: number;
  vz: number;
  side: number;
}
export interface Stats {
  slides: number;
  tiers: number[];
  spins: number;
  lipT: number;
  knocks: number;
  tosses: number;
  dots: number;
  rings: number;
  top: number;
  slings: number;
  veinT: number;
  hops: number;
  falls: number;
  caught: number;
  sideways: number;
  springs: number;
  airT: number;
}
export interface Game {
  seed: number;
  index: number;
  race: Race;
  ease: number;
  fit: Fit;
  t: Track;
  b: Body;
  rand: () => number;
  state: 'ready' | 'play' | 'leap' | 'over';
  tick: number;
  time: number;
  stateT: number;
  ev: Ev[];
  /** ticks of hit-stop left */ stop: number;
  /** seconds of slow motion the page should show */ slow: number;
  c: Car;
  S: number;
  d: number;
  psi: number;
  h: number;
  vh: number;
  vd: number;
  lam: number;
  heat: number;
  air: number;
  squash: number;
  lip: number;
  onLip: boolean;
  press: number;
  drift: number;
  charge: number;
  tier: number;
  over: number;
  rel: number;
  relWet: boolean;
  driftT: number;
  want: boolean;
  hand: number;
  lastDir: number;
  spin: number;
  spinDir: number;
  boost: number;
  boostT: number;
  boostN: number;
  tow: number;
  towing: number;
  vein: boolean;
  walled: boolean;
  /** Space pressed on the gold: at the lip she springs you off */ wind: boolean;
  /** the last crest that threw you */ sprung: number;
  pit: number;
  hop: Hop | null;
  rearing: boolean;
  rearT: number;
  woken: boolean;
  seen: Record<string, 1>;
  run: number;
  runT: number;
  /** coins in a row in the dark */ lamps: number;
  coins: number;
  bonus: number;
  place: number;
  won: boolean;
  /** seconds behind the winner at the line */ behind: number;
  dist: number;
  fly: Fly | null;
  lunge: number;
  snapped: boolean;
  ts: number;
  rivals: Rival[];
  chase: { gap: number; v: number; on: boolean; done: boolean; tries: number } | null;
  stats: Stats;
  trace: number[];
  /** tests only: hold this speed */ hold?: number;
}
export const level = (g: Game, p: PartId) => g.fit[p] ?? 0;
/** how long a full slide may be held before the tail steps out: longer on the first road and in the wet */
export const roomOf = (g: Game) => (g.index === 0 ? 1.0 : SLIDE.scream) * (g.t.wet[nodeAt(g.t, g.S)] ? 1.35 : 1);
/** a slide fills only while the road goes round with it: 1 it does, 0 the road is straight, -1 it goes the other way */
export const round = (g: Game) => {
  const k = g.t.k[nodeAt(g.t, g.S)] * g.drift;
  return k > 0.0015 ? 1 : k < -0.0015 ? -1 : 0;
};
export const ev = (g: Game, e: Ev) => {
  g.ev.push(e);
};

const BOOST_CAP = 4.5;
export function push(g: Game, secs: number, kickBy: number, n: number, more = false) {
  const B = level(g, 'burner'),
    s = secs * (1 + (B > 1 ? 0.58 : 0.36 * B));
  // a slide's boost starts afresh; what a trick earns (`more`) goes on top of what is still burning, up to a point
  g.boost = more ? max(g.boost, min(BOOST_CAP, g.boost + s)) : max(g.boost, s);
  g.boostN = more ? max(n, g.boost > s ? g.boostN : 0) : n;
  g.boostT = 0;
  g.c.u += kickBy * (1 + (B > 1 ? 0.3 : 0.2 * B));
}
export function ripple(g: Game, A: number, w = 17) {
  g.b.ripples.push({ s: g.S + 14, v: g.vd + 95, A, w, t: 0, life: 2.4, in: false, hit: new Set() });
  if (g.b.ripples.length > 6) g.b.ripples.shift();
}

export function near(g: Game) {
  const i = min(g.t.n - 2, ((g.S / DS) | 0) + 3),
    j = min(g.t.n - 1, i + ((NEAR / DS) | 0));
  g.b.time = g.time;
  grow(g.b, g.S, i, j);
  hump(g.b, i - 30, j);
}
