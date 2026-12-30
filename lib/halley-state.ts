// Halley's Backhand: what a match is made of. Its numbers, its state, and what help and habits are in force.
import { LEARNT, RIVALS, type Trick, type Rival } from './halley-rivals.js';
import { turnOf } from './halley-shots.js';
/* eslint-disable @typescript-eslint/no-explicit-any */

export const TICK = 1 / 60,
  W = 4.9,
  D = 8.4;
/** the ring, its gold middle, how early her feet plant, the stretch just past the ring, how long a tapped arrow still aims */
export const RING = 1.15,
  GOLD = 0.36,
  PLANT = 0.32,
  STRETCH = 0.32,
  LATCH = 0.35;
/** this near the ring she takes the last steps by herself and stays: from then on the arrows only aim. A comet without a ring
 *  has to be met more closely; one that has been called for a smash is run down from further off */
export const GRAB = 2.0,
  GRAB_DARK = 1.35,
  NEAR = 3.4,
  GRAB_SMASH = 3.2;
/** no habit is shown unless there is half a second to see it in before her feet set and the arrows count */
export const SEE = 0.52 + PLANT;
/** a dive: how fast, how far, how long she lies there with the bat up, how long to get up. Space is the whole of it: she
 *  runs at `rush` until she is near enough, and then throws herself */
export const DIVE = {
  v: 15,
  far: 2.8,
  lie: 0.42,
  up: 0.2,
  rush: 10,
  /** as quick as that she can be when it is late */ most: 14,
};
/** what a person needs before the legs move, and the least time a comet that takes a dive is in the air: so the prompt is there
 *  for seven tenths of a second and more */
export const START = 0.32,
  /** and somebody who takes their time: what they cannot run to is shown as a dive from the first moment */ START_SLOW = 0.48,
  DIVE_T = 0.82;
/** the heat it bursts at, the heat for the shot to the sky, the last moment in which a brace counts, the hole in the middle */
export const BURST = 18,
  SKY = 14,
  BRACE = 0.8,
  HARD = 7,
  HOLE = 1.55,
  DENT = 1.15,
  SPLIT = 0.8,
  DRAG = 3.7,
  GHOST = 2.7,
  HEATS = [5, 9, 13];

export interface Input {
  l: boolean;
  r: boolean;
  u: boolean;
  d: boolean;
  hit: boolean;
}
export const NONE: Input = {
  l: false,
  r: false,
  u: false,
  d: false,
  hit: false,
};
export type Kind =
  | 'plain'
  | 'serve'
  | 'puff'
  | 'drop'
  | 'lob'
  | 'counter'
  | 'heavy'
  | 'backhand'
  | 'dig'
  | 'flub'
  | 'smash'
  | 'mate'
  | 'bounce'
  | 'kick';
export interface Flight {
  by: 0 | 1;
  kind: Kind;
  x0: number;
  y0: number;
  z0: number;
  x1: number;
  y1: number;
  z1: number;
  T: number;
  t: number;
  h: number;
  at: number;
  high: boolean;
  gold: boolean;
  dark: boolean;
  out: boolean;
  mate: boolean;
  bend: number;
  sink: boolean;
  burst: boolean;
  doom: boolean;
  /** it plays on his own habit: this one opens him */ trick: boolean;
  /** hit flat and hard with the pan */ drive: boolean;
  /** braced too soon: no second go at this one */ spoilt: boolean;
  /** too far to run to: only a dive gets there. The ring looks different, and Space never does harm */ far: boolean;
  /** it became one on the way, because she did not run: too late to ask for a key, the ring alone says it */ late?: boolean;
  /** the one she learns it with: it waits for her */ teach: boolean;
  ax: number;
  az: number;
}
export interface Hold {
  who: 0 | 1;
  t: number;
  d: number;
  q: number;
  how: Touch;
  crush: boolean;
  sm: boolean;
  brace: boolean;
  high: boolean;
  from: Kind;
  drive: boolean;
  /** she used his own habit against him with this one */ trick: boolean;
}
export type Touch = 'clean' | 'lunge' | 'flop' | 'mate';
/** how a point ends. The drawing has its own scene for each */
export type End =
  | 'squash'
  | 'drag'
  | 'fence'
  | 'bury'
  | 'pass'
  | 'skid'
  | 'burst'
  | 'sky'
  | 'hole'
  | 'out'
  | 'home';
export interface Plan {
  kind: 'plain' | 'puff' | 'drop' | 'heavy' | 'backhand' | 'counter' | 'save';
  x: number;
  z: number;
  bend: number;
}
export interface Hole {
  x: number;
  z: number;
  r: number;
  side: 0 | 1;
  t: number;
}
export interface Point {
  w: 0 | 1;
  hits: number;
  heat: number;
  pay: number;
  how: End;
  at: number;
}
export interface Aim {
  x: -1 | 0 | 1;
  z: -1 | 0 | 1;
}
export interface Ev {
  type: string;
  heat: number;
  who?: 0 | 1;
  q?: number;
  sm?: boolean;
  hits?: number;
  how?: string;
  x?: number;
  z?: number;
  pow?: number;
  rad?: number;
  last?: boolean;
  pay?: number;
  pot?: number;
  side?: 0 | 1;
  n?: number;
  win?: boolean;
  kind?: Kind;
  a?: Aim;
  serve?: boolean;
  match?: boolean;
  high?: boolean;
  d?: number;
  trick?: Trick;
  prize?: number;
  gold?: boolean;
}
export interface Body {
  x: number;
  z: number;
  vx: number;
  vz: number;
  t: number;
  /** an ending: where it began and where it leaves them */ fx: number;
  fz: number;
  lx: number;
  lz: number;
}
export interface Dora extends Body {
  st: 'run' | 'dive' | 'lie' | 'stun' | 'hit' | 'out';
  kz: number;
  smash: boolean;
  /** Space came as it dropped into the ring, not before */ late: boolean;
  brace: boolean;
  bt: number;
  dx: number;
  dz: number;
  whiff: boolean;
  /** Space has been pressed for a dive: the rest is hers */ go: boolean;
  /** a dive nobody asked for: she could have run. It gets no more than a soft one back */ rash: boolean;
  plant: boolean;
  /** where the arrows have put the mark on his side. It stays there until the hit */ aim: Aim | null;
  /** when she got to the ring: an arrow still down some time after that is an aim as well */ here: number;
  /** she has it: the last steps are hers, and the arrows aim. And since when */ set: boolean;
  got: number;
  /** arrows still held from aiming the last shot: they do not walk her off the middle until they are let go or a new comet comes */ mute: Record<
    'l' | 'r' | 'u' | 'd',
    boolean
  >;
  serve: boolean;
  air: number;
}
export interface Foe extends Body {
  st: 'run' | 'hit' | 'down' | 'tangle' | 'dazzle' | 'topple' | 'dazed' | 'out';
  react: number;
  plan: Plan | null;
  puff: number;
  far: number;
  lean: -1 | 0 | 1;
  guess: -1 | 0 | 1;
  /** the moth: the side her shadow is on, while her light sits on the other */ ghost:
    | -1
    | 0
    | 1;
  /** Halley: the way she is running */ sweep: -1 | 0 | 1;
  /** she swings out first; then where she will be when it is hit */ back: boolean;
  goal: number;
  /** Halley: was the last one hit away from where she stood (1) or at her (-1)? Next time that is the wrong thing to do */
  /** the side she was on when Dora's feet set, which is when the arrows count */ stood:
    | -1
    | 0
    | 1;
  knows: -1 | 0 | 1;
  pace: number;
  wary: number;
  split: number;
  phase: number;
  upAt: number;
  trip: boolean;
  /** his last-ditch save has cost him his legs: no second one */ spent: boolean;
  /** his own habit, or a last-ditch save, has put him on the floor. He stays there until her next one has come down, however
   *  long that takes, and if it is a smash it wins: only a shield on the board can stop it */ out: boolean;
}
export interface Game {
  s: number;
  seed: number;
  /** 1 the first time round, 2 and more after Halley: everybody has learnt something */ year: number;
  who: number;
  kit: Record<string, boolean>;
  ev: Ev[];
  tick: number;
  time: number;
  real: number;
  stop: number;
  slow: number;
  ts: number;
  state: 'serve' | 'rally' | 'boom' | 'over';
  st: number;
  side: 0 | 1;
  score: [number, number];
  heat: number;
  pot: number;
  hits: number;
  won: number;
  /** what the points won still pay, if the match is won */ due: number;
  pow: number;
  last: boolean;
  loser: 0 | 1;
  how: End;
  bx: number;
  bz: number;
  points: Point[];
  craters: Hole[];
  dents: Hole[];
  p: Dora;
  r: Foe;
  e: {
    x: number;
    z: number;
    t: number;
    saves: number;
    mode: 'bench' | 'saver' | 'mate';
  };
  b: {
    x: number;
    y: number;
    z: number;
    r: number;
    vis: boolean;
    f: Flight | null;
    hold: Hold | null;
  };
  xs: number[];
  zs: number[];
  /** the last one she aimed: side and depth */ aimed: [number, number];
  was: Input;
  key: { l: number; r: number; u: number; d: number };
  /** when each arrow was last pressed, and whether it led to the ring then */ since: Record<
    'l' | 'r' | 'u' | 'd',
    { t: number; on: number }
  >;
  /** the last two short taps that could not have been meant for running, made before she had the comet: kept until she has it */ tap: {
    k: 'l' | 'r' | 'u' | 'd';
    t: number;
  }[];
  trick: Trick | null;
  /** the habits he goes back and forth between, if he has more than one, and whether he is about to change */ pool: Trick[];
  flip: boolean;
  /** the first two matches lost to him in a row: his habit is easier to see and pays more. He is not a bit slower for it */ show: number;
  /** from the third on he does get slower as well, a little more each time */ ease: number;
  stage: number;
  backs: number;
  wind: boolean;
  used: number;
  flops: number;
  /** how many times running she has played the very same shot, and how many wild swings this point */ rep: number;
  wild: number;
  /** he shows his habit from now on, for the rest of this point */ called: boolean;
  /** the heron's call: 0 to be had, 1 made, 2 the comet is on its way that he has to show it with, 3 used up */ call:
    | 0
    | 1
    | 2
    | 3;
  /** what the call has made him leave open: settled at once, so that the floor can light up */ sign: Aim | null;
  /** the pan has driven one in this point */ drove: boolean;
  /** he has hit one out, or tried to, in this point */ gift: boolean;
  /** how many have come at her too hot already in this point. The first can be turned; each one after that is quicker */ hot: number;
  /** points to win this match */ need: number;
  /** her last one was a dive, or a smash that came back: the next comet is one she can run to */ rest: boolean;
  /** how often he has been undone in this point: nothing else lets the comet burst on him */ open: number;
  /** no lesson in this match: for the tests that measure the match itself */ practised: boolean;
  /** times he will still throw himself at a lost one in this point: none early on, more as the match goes on. And how many it
   *  was when the point began: both are on the board */ guts: number;
  guts0: number;
  /** how many more comets she may learn to dive with, in the second match, or to brace for, in the third */ teach: number;
  stats: {
    hits: number;
    gold: number;
    smash: number;
    flub: number;
    high: number;
    dive: number;
    whiff: number;
    brace: number;
    saves: number;
    left: number;
    firstHigh: number;
    weak: number;
    lost: number;
    /** times his own habit undid him, and when it first did */ undone: number;
    firstTrick: number;
    drive: number;
    guts: number;
    calls: number;
  };
}

export const clamp = (a: number, l: number, h: number) =>
    Math.max(l, Math.min(h, a)),
  hyp = Math.hypot,
  sgn = (v: number): -1 | 0 | 1 => (v > 0 ? 1 : v < 0 ? -1 : 0);
export const rnd = (g: Game) => {
  g.s = (g.s + 0x6d2b79f5) | 0;
  let t = Math.imul(g.s ^ (g.s >>> 15), 1 | g.s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
export const rivalOf = (g: Game): Rival => RIVALS[g.who];
export const BORROW: Trick[] = ['spin', 'dents', 'dark', 'guess'];
export const poolOf = (who: number, year: number): Trick[] => {
  const own = RIVALS[who].tricks[0],
    more = year > 1 ? [LEARNT[RIVALS[who].id]] : [];
  return own === 'borrow'
    ? [...BORROW, ...more]
    : more.length
      ? [own, ...more]
      : [];
};
/** the way he serves up his places in the row: the first two let anything through, but only the first time round */
/** each year after the first they hit quicker and wider, up to the fourth: the early ones have the most to catch up */
export const YEAR = { pace: 0.3, wide: 0.26, guts: 2 };
export const years = (g: Game) =>
  g.year < 2
    ? 0
    : (0.7 + 0.3 * Math.min(3, g.year - 1)) *
      (1.4 - 0.1 * g.who) *
      (rivalOf(g).grows ?? 1);
/** the first match, until she has won a point: a miss costs nothing, the comet bounces on */
export const lesson = (g: Game) =>
  g.who === 0 && g.year < 2 && g.score[0] === 0 && !g.practised;
/** and if that point is long in coming he tires, a little more every second, without a word about it */
export const tired = (g: Game) =>
  lesson(g) ? clamp((g.real - 20) / 15, 0, 1) : 0;
export const easy = (g: Game) => g.year < 2 && g.who < 3;
/** from the third match on: a rival whose habit has not been used against him gets to everything that is not smashed */
export const gated = (g: Game) => g.who > 1 || g.year > 1;
/** where he seems to be. The moth's light is not where the moth is */
export const seemsAt = (g: Game) => (g.r.ghost ? -g.r.ghost * GHOST : g.r.x);
/** is this habit in play right now? The last two rivals change theirs as the match goes on */
export function has(g: Game, t: Trick) {
  const R = rivalOf(g);
  if (t === g.trick && !(g.stage === 3 && t !== 'orbit')) return true;
  // with two habits to choose from only one is out at a time
  if (g.year > 1 && t === R.tricks[0] && g.stage < 3) return false;
  if (
    R.tricks.includes('orbit') &&
    !(g.year > 1 && g.stage < 3 && g.trick !== 'orbit')
  )
    return t === 'dark'
      ? g.stage === 2
      : t === 'backhand'
        ? g.stage === 3
        : t === 'heavy'
          ? g.stage < 3
          : R.tricks.includes(t);
  if (t === 'heavy' && R.tricks[0] === 'dents') return g.points.length >= 3;
  return R.tricks.includes(t);
}
/** in the match they play together: where Enzo's part of the floor begins, and how long both parts are shown before the first
 *  serve of all */
export const HIS = 6.75,
  INTRO = 2.4;
export const intro = (g: Game) =>
  g.e.mode === 'mate' && !g.points.length && !g.show;
export const flightTime = (heat: number, pace = 1) =>
  Math.max(0.62, 1.5 * Math.exp(-0.056 * heat)) * pace;
export const reachOf = (_g: Game) => RING;
/** how far the ring is from her as the picture has it. She is drawn upwards from her feet, over a ring that lies behind her: what
 *  she can be seen to touch, she touches */
export const looks = (dx: number, dz: number) =>
  hyp(dx, dz < 0 ? dz * 0.62 : dz);
/** how long before a heavy one lands Space holds it. Halley's own is quicker, and longer for somebody who keeps losing here */
export const braceOf = (g: Game) =>
  (g.wind ? 0.4 : BRACE) + 0.06 * Math.min(4, g.show + g.ease);
export const goldOf = (_g: Game) => GOLD;
export const speedOf = (_g: Game) => 7.2;
export const holdTime = (heat: number) => 0.045 + 0.02 * Math.max(0, heat - 2);
export const radius = (heat: number) => 0.34 + 0.043 * Math.min(heat, 16);
/** What losing gives her. The first two in a row only help with his habit: it shows sooner, that one flight takes longer, and
 *  the place to hit is painted on his floor, what he leaves open stays open longer, and he has one save less for each. From the
 *  second on he slows down too: pace, grace, slips and grit */
export const HELP = {
  show: 0.4,
  look: 0.2,
  start: 0.06,
  give: 4,
  tired: 0.5,
  pace: 0.12,
  grace: 0.06,
  slip: 0.25,
  grit: 0.8,
  cool: 0.14,
};
/** the first three dig in when she is well ahead */
/** how slowly it flies: his own pace towards us, never quicker than the plain one towards him */
export const paceOf = (g: Game) =>
    rivalOf(g).pace *
    (g.kit.tea ? 1.08 : 1) *
    (1 + HELP.pace * g.ease) *
    // the very first match: heat does not quicken it as much
    (g.who === 0 && g.year < 2 ? 1 + 0.02 * g.heat : 1) *
    (1 - YEAR.pace * years(g)) *
    (easy(g) ? 1 - 0.05 * clamp(g.score[0] - g.score[1] - 1, 0, 3) : 1),
  ours = (g: Game) => Math.max(1, rivalOf(g).pace);
/** how far into the match we are, 0 to 1: they warm up, and rallies grow */
export const deep = (g: Game) =>
  Math.min(1, (g.score[0] + g.score[1]) / (g.need * 1.4));

export function create(
  seed = 7,
  who = 0,
  kit: Record<string, boolean> = {},
  lost = 0,
  year = 1,
): Game {
  const body = (z: number): Body => ({
    x: 0,
    z,
    vx: 0,
    vz: 0,
    t: 0,
    fx: 0,
    fz: z,
    lx: 0,
    lz: z,
  });
  const g: Game = {
    s: (seed * 2654435761) >>> 0,
    seed,
    year,
    who,
    kit: { ...kit },
    ev: [],
    tick: 0,
    time: 0,
    real: 0,
    stop: 0,
    slow: 0,
    ts: 1,
    state: 'serve',
    st: 0,
    side: 0,
    score: [0, 0],
    heat: 0,
    pot: 0,
    hits: 0,
    won: 0,
    due: 0,
    pow: 0,
    last: false,
    loser: 0,
    how: 'pass',
    bx: 0,
    bz: 0,
    points: [],
    craters: [],
    dents: [],
    p: {
      ...body(5.6),
      st: 'run',
      kz: 0,
      smash: false,
      late: false,
      brace: false,
      bt: 9,
      dx: 0,
      dz: 0,
      whiff: false,
      go: false,
      rash: false,
      plant: false,
      aim: null,
      here: 9e9,
      set: false,
      got: -9,
      mute: { l: false, r: false, u: false, d: false },
      serve: false,
      air: 0,
    },
    r: {
      ...body(-5.4),
      st: 'run',
      react: 0,
      plan: null,
      puff: 0,
      far: 0,
      lean: 0,
      guess: 0,
      ghost: 0,
      sweep: 0,
      back: false,
      goal: 0,
      knows: 0,
      stood: 0,
      pace: 5,
      wary: 0,
      split: 0,
      phase: 0,
      upAt: -9,
      trip: false,
      spent: false,
      out: false,
    },
    e: { x: 7.4, z: 4.2, t: 9, saves: kit.enzo ? 2 : 0, mode: 'bench' },
    b: { x: 0, y: 2.1, z: 4.4, r: 0.36, vis: true, f: null, hold: null },
    xs: [],
    zs: [],
    aimed: [9, 9],
    was: { ...NONE },
    key: { l: -9, r: -9, u: -9, d: -9 },
    since: {
      l: { t: -9, on: 0 },
      r: { t: -9, on: 0 },
      u: { t: -9, on: 0 },
      d: { t: -9, on: 0 },
    },
    tap: [],
    trick: null,
    pool: poolOf(who, year),
    flip: false,
    show: Math.min(2, lost),
    ease: Math.min(8, Math.max(0, lost - 1)),
    stage: 1,
    backs: 0,
    wind: false,
    used: 0,
    flops: 0,
    rep: 0,
    wild: 0,
    called: false,
    call: 0,
    sign: null,
    drove: false,
    hot: 0,
    gift: false,
    rest: false,
    need: RIVALS[who].need ?? 6,
    open: 0,
    practised: false,
    guts: 0,
    guts0: 0,
    teach: year < 2 && !lost ? (who === 1 ? 3 : who === 2 ? 1 : 0) : 0,
    stats: {
      hits: 0,
      gold: 0,
      smash: 0,
      flub: 0,
      high: 0,
      dive: 0,
      whiff: 0,
      brace: 0,
      saves: 0,
      left: 0,
      firstHigh: -1,
      weak: 0,
      lost: 0,
      undone: 0,
      firstTrick: -1,
      drive: 0,
      guts: 0,
      calls: 0,
    },
  };
  g.e.mode = RIVALS[who].mate ? 'mate' : kit.enzo ? 'saver' : 'bench';
  if (g.e.mode === 'mate') Object.assign(g.e, { x: 1.6, z: 7.6 });
  turnOf(g);
  return g;
}
/** has his habit undone him in this point? */
export const beaten = (g: Game) => g.open > 0;
/** help that only counts once his own habit has undone him in this point */
export const caught = (g: Game) => (g.open ? g.show : 0);
export const UNDO = new Set([
  'tangle',
  'topple',
  'dazzle',
  'through',
  'kick',
  'beach',
]);
export const ev = (g: Game, type: string, o: Partial<Ev> = {}) => {
  if (
    UNDO.has(type) ||
    (type === 'touch' && o.how === 'flop' && has(g, 'flop'))
  ) {
    g.stats.undone++;
    g.open++;
    if (g.year > 1) g.flip = true;
    if (g.stats.firstTrick < 0) g.stats.firstTrick = g.real;
  }
  g.ev.push({ type, heat: g.heat, ...o });
};
