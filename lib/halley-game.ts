// Halley's Backhand: the rules. One against one with a comet that gets hotter with every hit. No DOM, no clock of its own,
// 60 ticks a second, all chance from one seed kept in the state, and the state is plain data: a copy of it plays on by itself
// (that is how the replay works). x runs left to right, z towards the camera. Our half is z > 0, theirs z < 0.
import {
  LAST,
  LEARNT,
  RIVALS,
  type Rival,
  type Trick,
} from './halley-rivals.js';

export const TICK = 1 / 60,
  W = 4.9,
  D = 8.4;
/** the ring, its gold middle, how early her feet plant, the stretch just past the ring, how long a tapped arrow still aims */
export const RING = 1.15,
  GOLD = 0.36,
  PLANT = 0.32,
  STRETCH = 0.32,
  LATCH = 0.35;
/** no habit is shown unless there is half a second to see it in before her feet set and the arrows count */
export const SEE = 0.52 + PLANT;
/** a dive: how fast, how far, how long she lies there with the bat up, how long to get up */
export const DIVE = { v: 15, far: 2.6, lie: 0.42, up: 0.2 };
/** the heat it bursts at, the heat for the shot to the sky, the last moment in which a brace counts, the hole in the middle */
export const BURST = 18,
  SKY = 14,
  BRACE = 0.42,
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
  /** thrown long before it comes down: she lies there longer */ soon: boolean;
  plant: boolean;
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
  was: Input;
  key: { l: number; r: number; u: number; d: number };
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
  /** the heron has called in this point: he shows his habit from now on */ called: boolean;
  /** the pan has driven one in this point */ drove: boolean;
  /** points to win this match */ need: number;
  /** the boots have thrown her up once in this point: that is all they do */ sprung: boolean;
  /** how often he has been undone in this point: nothing else lets the comet burst on him */ open: number;
  /** times he will still throw himself at a lost one in this point: none early on, more as the match goes on */ guts: number;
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

const clamp = (a: number, l: number, h: number) => Math.max(l, Math.min(h, a)),
  hyp = Math.hypot,
  sgn = (v: number): -1 | 0 | 1 => (v > 0 ? 1 : v < 0 ? -1 : 0);
export const rnd = (g: Game) => {
  g.s = (g.s + 0x6d2b79f5) | 0;
  let t = Math.imul(g.s ^ (g.s >>> 15), 1 | g.s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
export const rivalOf = (g: Game): Rival => RIVALS[g.who];
const BORROW: Trick[] = ['spin', 'dents', 'dark', 'guess'];
const poolOf = (who: number, year: number): Trick[] => {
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
export const YEAR = { pace: 0.2, wide: 0.13, guts: 1 };
const years = (g: Game) =>
  g.year < 2 ? 0 : (0.7 + 0.3 * Math.min(3, g.year - 1)) * (1.4 - 0.1 * g.who);
const easy = (g: Game) => g.year < 2 && g.who < 3;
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
export const flightTime = (heat: number, pace = 1) =>
  Math.max(0.62, 1.5 * Math.exp(-0.056 * heat)) * pace;
export const reachOf = (_g: Game) => RING;
/** how late Space may come against a heavy one, in seconds before it lands: longer for somebody who keeps losing here */
export const braceOf = (g: Game) => BRACE + 0.06 * Math.min(4, g.show + g.ease);
export const goldOf = (_g: Game) => GOLD;
export const speedOf = (_g: Game) => 7.2;
export const holdTime = (heat: number) => 0.045 + 0.02 * Math.max(0, heat - 2);
const radius = (heat: number) => 0.34 + 0.043 * Math.min(heat, 16);
/** What losing gives her. The first two in a row only help with his habit: it shows sooner, that one flight takes longer, and
 *  once it has undone him he has fewer last saves left. From the third on he slows down too: pace, grace, slips and grit */
export const HELP = {
  show: 0.4,
  look: 0.2,
  spent: 2,
  give: 4,
  tired: 0.5,
  pace: 0.12,
  grace: 0.06,
  slip: 0.25,
  grit: 0.8,
};
/** the first three dig in when she is well ahead */
/** how slowly it flies: his own pace towards us, never quicker than the plain one towards him */
const paceOf = (g: Game) =>
    rivalOf(g).pace *
    (g.kit.tea ? 1.08 : 1) *
    (1 + HELP.pace * g.ease) *
    (1 - YEAR.pace * years(g)) *
    (easy(g) ? 1 - 0.05 * clamp(g.score[0] - g.score[1] - 1, 0, 3) : 1),
  ours = (g: Game) => Math.max(1, rivalOf(g).pace);
/** how far into the match we are, 0 to 1: they warm up, and rallies grow */
const deep = (g: Game) =>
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
      soon: false,
      plant: false,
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
    },
    e: { x: 7.4, z: 4.2, t: 9, saves: kit.enzo ? 2 : 0, mode: 'bench' },
    b: { x: 0, y: 2.1, z: 4.4, r: 0.36, vis: true, f: null, hold: null },
    xs: [],
    zs: [],
    was: { ...NONE },
    key: { l: -9, r: -9, u: -9, d: -9 },
    trick: null,
    pool: poolOf(who, year),
    flip: false,
    show: Math.min(2, lost),
    ease: Math.min(8, Math.max(0, lost - 2)),
    stage: 1,
    backs: 0,
    wind: false,
    used: 0,
    flops: 0,
    rep: 0,
    wild: 0,
    called: false,
    drove: false,
    sprung: false,
    need: RIVALS[who].need ?? 6,
    open: 0,
    guts: 0,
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
/** has his habit undone him in this point? Halley takes two */
const beaten = (g: Game) => g.open >= (has(g, 'orbit') ? 2 : 1);
/** help that only counts once his own habit has undone him in this point. Halley gives nothing away: with her it is the sweep
 *  that takes longer, and two backhands instead of three */
const caught = (g: Game) => (g.open && !has(g, 'orbit') ? g.show : 0);
const UNDO = new Set([
  'tangle',
  'topple',
  'dazzle',
  'through',
  'kick',
  'beach',
]);
const ev = (g: Game, type: string, o: Partial<Ev> = {}) => {
  if (
    UNDO.has(type) ||
    (type === 'touch' && o.how === 'flop' && has(g, 'flop'))
  ) {
    g.stats.undone++;
    g.open++;
    if (g.year > 1) g.flip = true;
    if (g.stats.firstTrick < 0) g.stats.firstTrick = g.real;
    g.guts = Math.max(0, g.guts - HELP.spent * caught(g));
  }
  g.ev.push({ type, heat: g.heat, ...o });
};

// ---- aiming ----
/** the arrow held as it leaves the bat, or tapped just before */
export function aim(g: Game, inp: Input): Aim {
  const on = (k: 'l' | 'r' | 'u' | 'd') =>
    inp[k] || (g.time - g.key[k] < LATCH && g.key[k] > (g.b.f?.at ?? -9));
  return {
    x: ((on('r') ? 1 : 0) - (on('l') ? 1 : 0)) as Aim['x'],
    z: on('d') ? 1 : on('u') ? -1 : 0,
  };
}
export function aimSpot(a: Aim, gold = false, smash = false) {
  return {
    x: a.x * (gold ? 3.95 : 3.3),
    z: a.z > 0 ? -2.0 : a.z < 0 ? -7.3 : smash ? -5.9 : a.x ? -5.2 : -5.4,
  };
}
/** where the comet will come down as it looks now: a spun one moves its ring once, on the way */
export function landing(f: Flight) {
  return { x: f.x1 - f.bend * (1 - bendAt(f)), z: f.z1 };
}
const bendAt = (f: Flight) => {
  const u = clamp((f.t / f.T - 0.4) / 0.2, 0, 1);
  return u * u * (3 - 2 * u);
};
/** the shot his habit leaves open, going by what anybody can see. Bots read it, and so do the hints on the court */
export function weakAim(g: Game): Aim {
  const r = g.r,
    away = (sgn(-r.x) || 1) as Aim['x'];
  if (r.st === 'down' || r.st === 'topple') return { x: away, z: 0 };
  if (has(g, 'flop')) return r.wary > 0 ? { x: away, z: -1 } : { x: 0, z: 1 };
  if (has(g, 'guess'))
    return { x: r.guess ? (-r.guess as Aim['x']) : away, z: 0 };
  if (has(g, 'dents') && g.dents[0]) return zone(g.dents[0].x, g.dents[0].z);
  if (has(g, 'gap'))
    return r.split >= SPLIT
      ? { x: 0, z: 0 }
      : { x: (-sgn(g.xs[g.xs.length - 1] ?? -1) || 1) as Aim['x'], z: 0 };
  if (has(g, 'spin') && r.lean) return { x: -r.lean as Aim['x'], z: 0 };
  if (has(g, 'dark') && r.ghost) return { x: -r.ghost as Aim['x'], z: 0 };
  if (has(g, 'hole')) return { x: away, z: r.z > -4.6 ? -1 : 1 };
  if (has(g, 'orbit') && r.sweep) return { x: -r.sweep as Aim['x'], z: 0 };
  return { x: away, z: 0 };
}

const zone = (x: number, z: number): Aim => ({
  x: Math.abs(x) < 1.7 ? 0 : sgn(x),
  z: z > -3.6 ? 1 : z < -6.4 ? -1 : 0,
});
const same = (q: { x: number; z: number }, x: number, z: number) => {
  const a = zone(q.x, q.z),
    b = zone(x, z);
  return a.x === b.x && a.z === b.z;
};
/** which way his habit points this time: never the same answer three times running */
const swap = (g: Game, side: -1 | 1): -1 | 1 =>
  g.rep >= 1 && -side === g.xs[g.xs.length - 1] ? (-side as -1 | 1) : side;

// ---- the comet in the air ----
function fly(
  g: Game,
  by: 0 | 1,
  kind: Kind,
  x1: number,
  z1: number,
  T: number,
  h: number,
  o: Partial<Flight> = {},
) {
  const b = g.b;
  b.f = {
    by,
    kind,
    x0: b.x,
    y0: b.y,
    z0: b.z,
    x1,
    y1: 0.55 + b.r * 0.7,
    z1,
    T,
    t: 0,
    h,
    at: g.time,
    high: false,
    gold: false,
    dark: false,
    out: false,
    mate: false,
    bend: 0,
    sink: false,
    burst: false,
    doom: false,
    trick: false,
    drive: false,
    spoilt: false,
    ax: 0,
    az: 0,
    ...o,
  };
  b.hold = null;
}
/** a habit shows a little later in each point as the match goes on: rallies grow, and the tell is hidden until it is true */
export const shows = (g: Game) =>
  g.called ||
  g.hits >=
    Math.floor(
      (rivalOf(g).wait ?? 0) +
        (rivalOf(g).grow ?? 6) * deep(g) * (1 - HELP.show * g.show),
    );
/** how high the arc goes for a flight of this length: about moon gravity */
const arc = (T: number) => 1.9 * T * T + 0.3;
function heatUp(g: Game, n: number) {
  const a = g.heat;
  g.heat = Math.min(20, g.heat + n * (1 - 0.18 * deep(g)));
  g.pot += Math.round(n + Math.floor(g.heat / 3));
  g.b.r = radius(g.heat);
  HEATS.forEach((m, i) => {
    if (a < m && g.heat >= m) ev(g, 'stage', { n: i + 1 });
  });
}

// ---- a point starts ----
function turnOf(g: Game) {
  const R = rivalOf(g),
    n = g.score[0] + g.score[1];
  g.flip = false;
  if (g.pool.length) {
    const t = g.pool[n % g.pool.length];
    if (t !== g.trick) {
      g.trick = t;
      ev(g, 'trick', { trick: t });
    }
  }
  if (R.tricks.includes('orbit')) {
    const s = g.score[0] >= g.need - 1 ? 3 : g.score[0] >= g.need - 4 ? 2 : 1;
    if (s !== g.stage) {
      g.stage = s;
      ev(g, 'act', { n: s });
    }
  }
}
function serve(g: Game, side: 0 | 1) {
  const r = g.r,
    b = g.b,
    match = Math.max(...g.score) === g.need - 1;
  g.state = 'serve';
  g.st = 0;
  g.side = side;
  g.heat = 0;
  g.pot = match ? 10 : g.score[0] + g.score[1];
  g.hits = 0;
  g.xs = [];
  g.zs = [];
  g.sprung = g.called = g.drove = false;
  g.rep = g.wild = g.open = 0;
  g.guts = Math.floor(
    deep(g) *
      ((rivalOf(g).guts ?? 0) + YEAR.guts * years(g)) *
      Math.max(0, 1 - 0.35 * g.ease) +
      0.01,
  );
  g.wind = false;
  b.f = b.hold = null;
  b.r = radius(0);
  b.vis = true;
  g.last = false;
  Object.assign(g.p, {
    smash: false,
    brace: false,
    serve: false,
    whiff: false,
  });
  if (g.p.st === 'out') {
    g.p.st = 'run';
    g.p.x = g.p.lx;
    g.p.z = g.p.lz;
  }
  if (r.st === 'out') {
    r.st = 'dazed';
    r.t = 0;
    r.x = r.lx;
    r.z = r.lz;
  }
  Object.assign(r, {
    plan: null,
    puff: 0,
    guess: 0,
    wary: has(g, 'flop') && g.flops ? 3 : 0,
    split: 0,
    lean: 0,
    ghost: 0,
    sweep: 0,
  });
  g.flops = 0;
  g.dents = [];
  if (r.st !== 'dazed') r.st = 'run';
  turnOf(g);
  ev(g, 'ready', { side, match });
}

// ---- what he does with it, decided early so that his body can show it ----
function plan(g: Game) {
  const r = g.r,
    R = rivalOf(g),
    p = g.p,
    k = rnd(g),
    open = (sgn(-p.x) || (rnd(g) < 0.5 ? -1 : 1)) as -1 | 1,
    w = 1.3 + (W * R.wide - 1.3) * Math.min(1, 0.3 + g.heat / 9);
  let q: Plan;
  if (has(g, 'backhand') && g.hits >= 9 && !g.wind) {
    g.wind = true;
    r.plan = { kind: 'backhand', x: 0, z: 5.2, bend: 0 };
    ev(g, 'wind9');
    return;
  }
  if (g.wind) {
    r.plan = { kind: 'backhand', x: (rnd(g) - 0.5) * 3, z: 5.2, bend: 0 };
    return;
  }
  if (g.heat > 2 && k < R.puff)
    q = { kind: 'puff', x: open * w * 0.8, z: 6.3, bend: 0 };
  else if (g.hits > 1 && k < R.puff + R.drop)
    q = { kind: 'drop', x: (rnd(g) - 0.5) * 5, z: 2.0, bend: 0 };
  else if (has(g, 'heavy') && g.heat > 3 && k > 1 - (R.heavy ?? 0))
    q = { kind: 'heavy', x: (rnd(g) - 0.5) * 4, z: 5 + rnd(g), bend: 0 };
  else
    q = {
      kind: 'plain',
      x: (rnd(g) < R.cross ? open : -open * 0.6) * w * (0.7 + 0.3 * rnd(g)),
      z: 4.0 + 2.4 * rnd(g),
      bend: 0,
    };
  if (R.mate && q.kind === 'plain' && rnd(g) < 0.4) q.z = 7.3; // over her head: Enzo's
  // the Champion leans over the side he has left open, and his comet bends the way he leans. Once in a while he does it the other way round
  r.lean = 0;
  if (has(g, 'spin') && q.kind === 'plain' && shows(g)) {
    const out = g.heat > 4 && rnd(g) < 0.13,
      l = (out ? sgn(q.x) || 1 : swap(g, rnd(g) < 0.5 ? 1 : -1)) as -1 | 1;
    r.lean = l;
    if (out) {
      q.x = l * 3.5;
      q.bend = l * 2.5;
    } else {
      q.bend = l * (1.5 + 0.7 * rnd(g));
      q.x = clamp(
        q.x,
        -W + 0.4 - Math.min(0, q.bend),
        W - 0.4 - Math.max(0, q.bend),
      );
    }
  }
  r.plan = q;
  if (r.lean) ev(g, 'tell', { trick: 'spin', x: -r.lean });
}
/** the same shot a third time running: anybody after the first match sees it coming, and hits it back harder each time */
const read = (g: Game) => (g.who > 0 || g.year > 1) && g.rep >= 2;
/** the comet leaves our bat: he sees it, and his habit answers */
function seen(g: Game) {
  const r = g.r,
    R = rivalOf(g),
    f = g.b.f!,
    side = sgn(Math.abs(f.x1) < 1.2 ? 0 : f.x1),
    up = r.st === 'run' && !f.high && !read(g);
  r.react = R.react * (f.kind === 'smash' ? 0.6 : 1);
  r.far = hyp(f.x1 - r.x, f.z1 - r.z);
  let covered = read(g);
  const undo = (type: string, st: Foe['st'], more = 0) => {
      f.trick = true;
      r.react += more;
      r.st = st;
      r.t = 0;
      ev(g, type);
    },
    turn = R.turn ?? 0.5;
  if (has(g, 'guess') && up && r.guess && Math.abs(r.x) > 0.8) {
    if (side === -r.guess) undo('tangle', 'tangle', turn);
    else if (side === r.guess) covered = true;
  }
  if (has(g, 'orbit') && r.sweep)
    r.knows = side ? ((side === -r.stood ? 1 : -1) as -1 | 1) : 0;
  if (has(g, 'orbit') && up && r.sweep) {
    if (side === -r.sweep) undo('tangle', 'tangle', turn);
    else if (side === r.sweep) {
      covered = true;
      g.open = 0;
    }
  }
  if (has(g, 'spin') && up && r.lean) {
    if (side === -r.lean) undo('topple', 'topple');
    else if (side === r.lean) covered = true;
  }
  if (has(g, 'dark') && up && r.ghost) {
    if (side === -r.ghost) undo('dazzle', 'dazzle', turn);
    else if (side === r.ghost) covered = true;
  }
  if (
    has(g, 'hole') &&
    up &&
    shows(g) &&
    Math.abs(f.z1 - r.z) > 2.4 &&
    f.kind !== 'serve'
  )
    undo('beach', 'tangle', 0.2);
  if (has(g, 'flop') && gated(g) && up && f.az > 0 && r.wary <= 0)
    f.trick = true;
  if (has(g, 'gap')) {
    const last = sgn(g.xs[g.xs.length - 1] ?? 0);
    if (!side && r.split >= SPLIT && up) f.trick = true;
    else if (side && last && side !== last && shows(g)) {
      r.split = 1;
      ev(g, 'split');
      ev(g, 'tell', { trick: 'gap', x: 0 });
    }
  }
  // who has lost to him before finds him clumsier: now and then he slips on any shot that sends him running
  if (
    gated(g) &&
    up &&
    !f.trick &&
    !covered &&
    side &&
    r.far > 2 &&
    f.kind !== 'serve' &&
    rnd(g) < HELP.slip * g.ease
  ) {
    f.trick = true;
    r.react += 0.3;
    r.st = 'tangle';
    r.t = 0;
    g.open++;
    ev(g, 'slip');
  }
  if (f.kind === 'plain')
    g.rep =
      side === g.xs[g.xs.length - 1] && f.az === g.zs[g.zs.length - 1]
        ? g.rep + 1
        : 0;
  g.xs.push(side);
  g.zs.push(f.az);
  r.wary = Math.max(0, r.wary - 1);
  const lean = r.st === 'topple' ? r.lean : 0;
  r.ghost = 0;
  r.sweep = 0;
  plan(g);
  if (lean) r.lean = lean;
  // he is there already, and he makes you pay for it
  if (
    (covered || (g.who > 0 && read(g))) &&
    r.st === 'run' &&
    r.plan &&
    (read(g) || g.ease < 1) &&
    !['heavy', 'backhand'].includes(r.plan.kind) &&
    g.heat > 2
  )
    r.plan = { kind: 'puff', x: (sgn(-g.p.x) || 1) * W * 0.8, z: 6, bend: 0 };
}

// ---- hits ----
function playerHit(g: Game, q: number) {
  const p = g.p,
    b = g.b,
    f = b.f!,
    drive = p.smash && !f.high && !!g.kit.pan && !g.drove && q > 0 && p.late,
    flub = p.smash && !f.high && !(g.kit.pan && p.late);
  g.hits++;
  g.stats.hits++;
  if (q === 2) g.stats.gold++;
  if (q === 0) g.wild += 0.6;
  if (p.smash) {
    if (flub) {
      g.stats.flub++;
      g.wild++;
    } else if (drive) {
      g.stats.drive++;
      g.drove = true;
    } else if (f.high) g.stats.smash++;
  }
  const back = f.kind === 'heavy' || f.kind === 'backhand',
    braced = back && p.brace;
  if (braced) g.stats.brace++;
  b.hold = {
    who: 0,
    t: 0,
    d: back
      ? braced
        ? f.kind === 'backhand'
          ? 0.85
          : 0.5
        : 0.55
      : holdTime(g.heat) * (p.smash ? 0.8 : 1),
    q,
    how: 'clean',
    crush: back && !braced && (f.kind === 'backhand' || g.who >= LAST - 1),
    sm: p.smash && (f.high || flub),
    brace: braced,
    high: f.high,
    from: f.kind,
    drive,
  };
  b.f = null;
  p.st = 'hit';
  p.t = 0;
  ev(g, 'touch', {
    who: 0,
    q,
    sm: p.smash && !flub,
    hits: g.hits,
    kind: f.kind,
    how: back
      ? braced
        ? 'brace'
        : 'heavy'
      : flub
        ? 'flub'
        : drive
          ? 'drive'
          : '',
  });
}
function playerLaunch(g: Game, inp: Input) {
  const p = g.p,
    b = g.b,
    h = b.hold!,
    back = h.from === 'heavy' || h.from === 'backhand',
    weak = h.q === 0 || (back && !h.brace),
    sm = h.sm && h.high && !weak,
    flub = h.sm && !h.high && !weak && !h.drive,
    gold = h.q === 2 && !weak,
    a: Aim = weak || flub ? { x: 0, z: 0 } : aim(g, inp),
    t = aimSpot(a, gold, sm),
    w = weakAim(g);
  if (!weak && !flub && a.x === w.x && (a.z === w.z || !w.z)) g.stats.weak++;
  heatUp(g, 1 + (sm ? 1 : 0) + (gold ? 0.5 : 0) + (h.brace ? 1.5 : 0));
  let T = flightTime(g.heat, ours(g));
  p.smash = p.brace = false;
  p.st = weak && h.q === 0 ? 'lie' : flub || weak ? 'stun' : 'run';
  p.t = weak && h.q === 0 ? DIVE.lie : 0;
  p.soon = false;
  p.air = sm ? 0.3 : 0;
  p.kz = 1.6 + g.heat * 0.35;
  b.y = Math.max(b.y, sm ? 2.6 : 0.7);
  const jx = (rnd(g) - 0.5) * 0.4,
    jz = (rnd(g) - 0.5) * 0.4,
    sink = rivalOf(g).tricks.includes('hole') && Math.abs(t.x) < 1.2 && a.z > 0;
  if (weak || flub)
    fly(
      g,
      0,
      flub ? 'flub' : 'dig',
      (rnd(g) - 0.5) * 3,
      -4.6 + jz,
      T * 1.3 + 0.1,
      4.2,
      { high: true },
    );
  else if (sm && gold && g.heat >= SKY) {
    fly(g, 0, 'smash', t.x, -30, 1.2, 9, { gold: true });
    g.b.f!.y1 = 34;
    ev(g, 'hit', { who: 0, q: h.q, sm, a, hits: g.hits, kind: 'smash' });
    point(g, 1, g.r.x, g.r.z, 'sky');
    return;
  } else
    fly(
      g,
      0,
      sm ? 'smash' : 'plain',
      t.x + jx,
      t.z + jz,
      (T *= sm
        ? g.kit.hammer
          ? 0.46
          : 0.52
        : h.brace
          ? 0.62
          : h.drive
            ? 0.72
            : 1),
      sm ? 0.25 : h.drive ? 0.9 * T : a.z > 0 ? 2.6 * T : arc(T),
      { gold, sink, ax: a.x, az: a.z, drive: h.drive },
    );
  if (h.from === 'backhand') g.backs++;
  ev(g, 'hit', {
    who: 0,
    q: h.q,
    sm,
    a,
    hits: g.hits,
    kind: g.b.f!.kind,
    gold,
    how: h.brace ? 'brace' : '',
  });
  seen(g);
  /* a burst is earned: not off the same shot again, nor out of a point spent on her belly */ if (
    g.heat >= BURST &&
    !g.wind &&
    !read(g) &&
    g.wild < 2 &&
    (beaten(g) || !gated(g))
  )
    g.b.f!.burst = true;
}
/** Enzo's: over her head when they play together, or the one she could not get to when she has hired him */
function enzoHit(g: Game, save: boolean) {
  const e = g.e,
    f = g.b.f!;
  e.t = 0;
  e.x = f.x1;
  e.z = f.z1;
  g.hits++;
  if (save) {
    e.saves--;
    g.stats.saves++;
  }
  heatUp(g, 1);
  const s = save ? 0 : rnd(g) < 0.5 ? -1 : 1,
    T = flightTime(g.heat, ours(g)) * (save ? 1.25 : 1.05);
  fly(
    g,
    0,
    'mate',
    s * 3.1 + (rnd(g) - 0.5) * 0.4,
    save ? -6.4 : -5.4,
    T,
    save ? 4.4 : arc(T) + 0.4,
    { ax: s },
  );
  g.p.smash = g.p.brace = false;
  ev(g, 'enzo', { x: f.x1, z: f.z1, how: save ? 'save' : 'mate' });
  ev(g, 'hit', { who: 0, q: 1, hits: g.hits, kind: 'mate' });
  seen(g);
}
function rivalTouch(g: Game, how: Touch) {
  const b = g.b,
    r = g.r,
    R = rivalOf(g),
    f = b.f!,
    grit =
      R.grit +
      2.2 * deep(g) -
      HELP.grit * g.ease -
      (g.kit.furnace ? 2 : 0) -
      caught(g) * HELP.give;
  g.hits++;
  // too hot to hold: the hotter it is and the further he had to run, the likelier
  const over =
      how === 'mate'
        ? 0
        : Math.max(0, g.heat - grit) * 0.17 * clamp(r.far / 3 - 0.3, 0, 1.2) +
          (f.kind === 'smash' && g.heat > grit - 2 ? 0.12 : 0),
    crush =
      g.stage < 3 &&
      f.kind !== 'dig' &&
      f.kind !== 'flub' &&
      !read(g) &&
      ((f.trick && !has(g, 'orbit')) || beaten(g) || !gated(g)) &&
      rnd(g) < over;
  if (how !== 'clean' && r.plan?.kind !== 'backhand') r.plan = null;
  b.hold = {
    who: 1,
    t: 0,
    d: crush ? 0.95 : holdTime(g.heat) * (how === 'flop' ? 0.6 : 1.15),
    q: 1,
    how,
    crush,
    sm: f.kind === 'smash',
    brace: f.kind === 'plain' && f.gold,
    high: f.high,
    from: f.kind,
    drive: !!f.drive,
  };
  b.f = null;
  r.st = how === 'clean' ? 'hit' : 'down';
  r.t = how === 'clean' ? 0 : 9;
  ev(g, 'touch', {
    who: 1,
    how,
    hits: g.hits,
    kind: r.plan?.kind === 'puff' ? 'puff' : 'plain',
  });
  if (crush) ev(g, 'strain', { d: 0.95 });
}
/** how he stands while the comet is on its way to us: this is where his habit can be seen */
function waits(g: Game, T: number) {
  const r = g.r;
  r.ghost = r.sweep = 0;
  if (!shows(g) || (gated(g) && T < SEE)) return;
  // a slab works loose, short or deep, and stays loose until it is hit
  if (has(g, 'dents') && !g.dents.length) {
    const x = (Math.floor(rnd(g) * 3) - 1) as Aim['x'],
      t = aimSpot({ x, z: !x || rnd(g) < 0.5 ? 1 : -1 });
    /* never deep in the middle: he would hide it */ g.dents = [
      { x: t.x, z: t.z, r: 0.85, side: 1, t: 0 },
    ];
    ev(g, 'dent', { x: t.x, z: t.z });
    ev(g, 'tell', { trick: 'dents', x: t.x, z: t.z });
  }
  if (has(g, 'dark') && !has(g, 'orbit')) {
    if (rnd(g) < 0.85) {
      r.ghost = swap(g, rnd(g) < 0.5 ? -1 : 1);
      ev(g, 'ghost', { x: -r.ghost * GHOST });
      ev(g, 'tell', { trick: 'dark', x: -r.ghost * GHOST });
    }
  }
  if (has(g, 'guess')) ev(g, 'tell', { trick: 'guess', x: r.x });
  // Halley swings out to one side and then sweeps across. Where she is when Dora has to choose says nothing about which way she runs
  if (has(g, 'orbit')) {
    r.sweep = swap(g, (-sgn(r.x) || (rnd(g) < 0.5 ? -1 : 1)) as -1 | 1);
    r.back = true;
    // whoever always hits away from her, or always at her, was right once. She sees to it that it is wrong the next time
    r.goal = r.sweep * (rnd(g) < 0.5 - 0.46 * r.knows ? 1.3 : -1.1);
    ev(g, 'sweep', { x: r.sweep });
    ev(g, 'tell', { trick: 'orbit', x: -r.sweep });
  }
}
function rivalLaunch(g: Game) {
  const b = g.b,
    r = g.r,
    R = rivalOf(g),
    h = b.hold!,
    p = g.p;
  heatUp(g, 1);
  // caught at the one, he goes over to the other
  if (g.flip && g.pool.length > 1 && g.stage < 3) {
    g.flip = false;
    g.trick = g.pool[(g.pool.indexOf(g.trick!) + 1) % g.pool.length];
    g.dents = [];
    Object.assign(r, { split: 0, guess: 0, ghost: 0, sweep: 0 });
    if (r.st !== 'topple') r.lean = 0;
    ev(g, 'trick', { trick: g.trick });
  }
  b.y = Math.max(b.y, 0.7);
  const high = (how: string) => {
    const x = (rnd(g) - 0.5) * 3.4,
      z = 4.3 + rnd(g) * 1.3;
    g.stats.high++;
    if (g.stats.firstHigh < 0) g.stats.firstHigh = g.real;
    fly(g, 1, 'lob', x, z, R.lob * (g.heat > 9 ? 0.9 : 1), 5.0, {
      high: true,
      dark: false,
    });
    ev(g, 'high', { how, x, z });
    ev(g, 'hit', { who: 1, high: true, hits: g.hits, kind: 'lob' });
  };
  if (h.how !== 'clean') {
    r.st = 'down';
    r.t = R.down * (h.how === 'flop' ? 1 - 0.3 * deep(g) : 0.6);
    if (h.how === 'flop') {
      r.wary = 3;
      g.flops++;
    }
    high(h.how);
    return;
  }
  r.st = 'run';
  const P = r.plan ?? { kind: 'plain', x: 0, z: 5, bend: 0 },
    dug = h.sm && P.kind !== 'heavy' && P.kind !== 'save',
    loose =
      dug ||
      (P.kind !== 'save' && h.high && (h.from === 'dig' || h.from === 'flub')); // a smash he gets a clean paw to comes back flat
  if (P.kind === 'backhand') {
    g.heat = Math.max(g.heat, 12 + g.backs * 2);
    b.r = radius(g.heat);
    if (g.backs >= (g.show > 1 ? 2 : 3)) {
      b.vis = true;
      point(g, 1, r.x, r.z, 'home');
      return;
    }
    fly(g, 1, 'backhand', P.x, P.z, 1.25 - g.backs * 0.1, 0.7);
    ev(g, 'hit', { who: 1, hits: g.hits, kind: 'backhand' });
    return;
  }
  // the first match gives one away if none has come yet: the big swell goes wrong, and up it goes
  if (
    g.who === 0 &&
    g.year < 2 &&
    g.stats.high === 0 &&
    g.hits >= 6 &&
    P.kind !== 'drop'
  ) {
    r.st = 'down';
    r.t = 0.9;
    ev(g, 'oops');
    high('oops');
    return;
  }
  let { x, z } = P,
    T =
      flightTime(g.heat, paceOf(g)) *
      (P.kind === 'save'
        ? 1.3
        : P.kind === 'puff'
          ? 0.84 - (read(g) ? 0.06 * Math.min(5, g.rep - 1) : 0)
          : h.from === 'flub' && g.who > 0
            ? 0.52 - 0.05 * Math.min(4, g.wild)
            : dug
              ? 0.78
              : loose
                ? (h.from === 'dig' ? 0.74 : 0.62) -
                  (g.who > 0 ? 0.05 * clamp(g.wild - 1, 0, 4) : 0)
                : h.drive
                  ? 1.4
                  : h.brace
                    ? 1.06
                    : 1) *
      (shows(g) && gated(g)
        ? 1 + HELP.look * Math.min(2, g.show + (g.called ? 1 : 0))
        : 1),
    kind: Kind = P.kind === 'save' ? 'plain' : loose ? 'counter' : P.kind;
  if (loose) {
    x = (sgn(-p.x) || 1) * W * 0.82;
    z = 6.2;
  }
  if (P.kind === 'puff') heatUp(g, 1);
  if (kind === 'heavy') T *= 1.12;
  if (gated(g) && shows(g) && kind === 'plain') T = Math.max(T, SEE);
  const mate = !!R.mate && z > 6.7 && !loose;
  // every ball can be reached from where she stands by somebody who sees it late, until it gets really hot
  if (!mate) {
    const wild = Math.abs(x + P.bend) > W + 0.2,
      tx = x + (loose ? 0 : P.bend),
      need = hyp(tx - p.x, z - p.z),
      can =
        Math.max(
          0.8,
          (T -
            (loose
              ? 0.2
              : R.grace +
                HELP.grace * g.ease -
                (easy(g)
                  ? 0.05 * clamp(g.score[0] - g.score[1] - 1, 0, 3)
                  : 0))) *
            7.2,
        ) *
          R.fair *
          (1 + YEAR.wide * years(g)) *
          (1 +
            Math.max(0, g.heat - HARD) * 0.09 +
            (read(g)
              ? 0.12 * Math.min(5, g.rep - 1)
              : loose && !dug && g.who > 0
                ? (h.from === 'flub' ? 0.3 : 0) +
                  0.3 * Math.max(0, h.from === 'flub' ? g.wild : g.wild - 1)
                : 0)) +
        RING * 0.8 +
        (kind === 'drop' ? 1.1 : 0);
    if (!wild && need > can) {
      const k = can / need;
      x = p.x + (tx - p.x) * k - (loose ? 0 : P.bend);
      z = p.z + (z - p.z) * k;
    }
  }
  const bend = loose || kind !== 'plain' ? 0 : P.bend,
    x1 = x + bend;
  if (kind === 'plain' && P.kind === 'drop') kind = 'drop';
  fly(
    g,
    1,
    kind,
    x1,
    z,
    T,
    kind === 'puff'
      ? 0.5
      : kind === 'drop'
        ? 2.6 * T
        : kind === 'counter'
          ? 0.2
          : arc(T),
    {
      bend,
      mate,
      dark: has(g, 'dark') && kind !== 'counter',
      out: Math.abs(x1) > W + 0.25,
    },
  );
  if (g.heat >= BURST && !g.wind) b.f!.burst = true;
  p.smash = p.brace = false;
  waits(g, T);
  ev(g, 'hit', { who: 1, hits: g.hits, kind, sm: loose });
}

// ---- a point ends ----
function point(g: Game, side: 0 | 1, x: number, z: number, how: End) {
  // side: who loses it
  const b = g.b,
    w = (1 - side) as 0 | 1,
    r = g.r,
    p = g.p,
    spin = rnd(g) < 0.5 ? -1 : 1;
  g.score[w]++;
  const last = g.score[w] >= g.need,
    second = last && w === 1 && !!g.kit.wind && !g.used;
  if (second) {
    g.used = 1;
    g.score[w]--;
  }
  const over = last && !second,
    pow =
      clamp((g.heat + (over ? 5 : 0)) / 16, 0.14, 1.35) *
      (how === 'out' || how === 'hole' ? 0.6 : 1),
    rad = 1.0 + 1.6 * pow;
  if (how !== 'sky' && how !== 'home' && how !== 'hole' && how !== 'burst')
    g.craters.push({ x, z, r: rad, side: z < 0 ? 1 : 0, t: 0 });
  if (side === 0) g.stats.lost++;
  const pay = Math.round(
    (side ? g.pot : g.pot / 4) * (how === 'sky' || how === 'home' ? 2 : 1),
  );
  g.won += pay;
  g.points.push({
    w,
    hits: g.hits,
    heat: g.heat,
    pay,
    how,
    at: +g.real.toFixed(1),
  });
  Object.assign(g, {
    state: 'boom',
    st: 0,
    last: over,
    loser: side,
    how,
    bx: x,
    bz: z,
    stop: 0.07 + 0.09 * pow,
    slow: 0.35 + 0.4 * pow,
    pow,
  });
  if (how !== 'sky' && how !== 'home') {
    b.vis = false;
    b.f = null;
  }
  b.hold = null;
  if (b.vis) b.f ??= null;
  else {
    b.x = x;
    b.z = z;
    b.y = 0.3;
  }
  // where the loser is left lying: the drawing takes them there its own way
  const v: Body = side ? r : p,
    s = side ? -1 : 1;
  v.t = 0;
  v.fx = v.x;
  v.fz = v.z;
  v.vx = v.vz = 0;
  const home = (hx: number, hz: number) => {
    v.lx = clamp(hx, -W, W);
    v.lz = side ? clamp(hz, -D + 0.6, -1.6) : clamp(hz, 1.8, D - 0.6);
  };
  if (how === 'fence' || how === 'burst') home(v.x * 0.3 + spin * 1.2, s * 5.5);
  else if (how === 'drag') home(v.x * 0.8, s * 7.6);
  else if (how === 'skid') home(v.x + spin, s * 5);
  else if (how === 'pass')
    home(v.x + clamp(x - v.x, -1.6, 1.6), v.z + clamp(z - v.z, -1, 1));
  else home(v.x, v.z);
  if (side) {
    r.st = 'out';
    r.puff = 0;
  } else {
    p.st = 'out';
    p.smash = p.brace = false;
  }
  ev(g, 'boom', {
    side,
    x,
    z,
    pow,
    rad,
    last: over,
    pay,
    pot: g.pot,
    how,
    hits: g.hits,
  });
  if (second) ev(g, 'wind');
}
/** seconds an ending takes before the next comet drops */
export const endTime = (g: Game) =>
  g.last
    ? 1.9
    : g.how === 'fence' || g.how === 'sky' || g.how === 'burst'
      ? 1.55
      : 1.3;

// ---- one tick ----
export function step(g: Game, inp: Input) {
  g.tick++;
  g.real += TICK;
  for (const k of ['l', 'r', 'u', 'd'] as const)
    if (inp[k] && !g.was[k]) g.key[k] = g.time;
  g.was = { ...inp };
  const p = g.p,
    r = g.r,
    b = g.b,
    R = rivalOf(g);
  if (inp.hit) press(g, inp);
  if (g.stop > 0) {
    g.stop -= TICK;
    return;
  }
  // time slows only as a point is being lost or won, and while Halley's backhand is on the bat
  let ts = 1;
  if (g.slow > 0) {
    g.slow -= TICK;
    ts = 0.22 + 0.5 * (1 - Math.min(1, g.slow / 0.35));
  } else if (
    b.f &&
    g.heat >= 4 &&
    !b.f.mate &&
    !b.f.out &&
    b.f.kind !== 'bounce' &&
    b.f.T - b.f.t < 0.13
  ) {
    const v = b.f.by === 0 ? r : p,
      far = b.f.by === 0 ? R.reach + R.lunge : reachOf(g) + STRETCH;
    if (
      hyp(v.x - b.f.x1, v.z - b.f.z1) > far + 0.3 &&
      !(b.f.by === 1 && g.e.saves > 0)
    ) {
      ts = 0.3;
      if (!b.f.doom) {
        b.f.doom = true;
        ev(g, 'doom', { who: b.f.by === 0 ? 1 : 0 });
      }
    }
  }
  g.ts = ts;
  const dt = TICK * ts;
  g.time += dt;
  g.st += dt;
  for (const c of g.craters) c.t += dt;
  for (const c of g.dents) c.t += dt;
  dora(g, inp, dt);
  foe(g, dt);
  comet(g, inp, dt);
  g.e.t += dt;
}
/** Space answers the ring. High ball: smash. Outside the ring: dive. A heavy one: brace, late. Any other: a smash that goes wrong */
function press(g: Game, inp: Input) {
  const p = g.p,
    f = g.b.f;
  if (g.state === 'serve') {
    if (g.side === 0) p.serve = true;
    return;
  }
  // while it is on its way to him: the heron calls, he looks round and gives his habit away
  if (g.state === 'rally' && f?.by === 0) {
    if (g.kit.eye && !g.called && f.t > 0.08) {
      g.called = true;
      g.stats.calls++;
      ev(g, 'heron');
    }
    return;
  }
  if (g.state !== 'rally' || f?.by !== 1 || p.st !== 'run') return;
  if (f.high) {
    if (!p.smash) {
      p.smash = true;
      ev(g, 'call');
    }
    return;
  }
  const q = landing(f),
    left = f.T - f.t,
    dx = q.x - p.x,
    dz = q.z - p.z,
    d = hyp(dx, dz);
  if (f.kind === 'heavy' || f.kind === 'backhand') {
    if (d <= reachOf(g) + 0.15) {
      if (left <= braceOf(g) && !f.spoilt) {
        p.brace = true;
        p.bt = 0;
        ev(g, 'brace');
      } else if (!f.spoilt) {
        f.spoilt = true;
        p.st = 'stun';
        p.t = 0.12;
        ev(g, 'early');
      }
      return;
    }
  }
  if (d > reachOf(g) + (left <= PLANT + 0.04 ? STRETCH : 0)) {
    if (f.mate) return;
    const ix = (inp.r ? 1 : 0) - (inp.l ? 1 : 0),
      iz = (inp.d ? 1 : 0) - (inp.u ? 1 : 0),
      m = hyp(ix, iz),
      at = !m || (ix * dx + iz * dz) / (m * d) > 0.2;
    p.dx = at ? dx / d : ix / m;
    p.dz = at ? dz / d : iz / m;
    p.st = 'dive';
    p.t = 0;
    p.bt = Math.min(DIVE.far * 1.1, at ? d : 9) / DIVE.v;
    p.whiff = true;
    p.soon = left > 0.6;
    if (p.soon) ev(g, 'early');
    g.stats.dive++;
    ev(g, 'dive');
    return;
  }
  if (!p.smash) {
    p.smash = true;
    p.late = left <= PLANT + 0.04;
    ev(g, 'call', { how: 'low' });
  }
}
function dora(g: Game, inp: Input, dt: number) {
  const p = g.p,
    b = g.b,
    f = b.f,
    inc = f && f.by === 1 ? f : null,
    left = inc ? inc.T - inc.t : 9,
    q = inc ? landing(inc) : null,
    dx = q ? q.x - p.x : 0,
    dz = q ? q.z - p.z : 0,
    dist = hyp(dx, dz);
  p.plant = false;
  p.air = Math.max(0, p.air - dt);
  p.t += dt;
  if (p.st === 'out') return;
  let vx = 0,
    vz = 0;
  if (p.st === 'dive') {
    if (p.t < p.bt) {
      vx = p.dx * DIVE.v;
      vz = p.dz * DIVE.v;
    } else {
      p.st = 'lie';
      p.t = 0;
      ev(g, 'slide');
    }
  } else if (p.st === 'lie') {
    if (
      p.soon ? p.t > 0.95 : g.kit.boots ? p.t > 0.28 : p.t > DIVE.lie + DIVE.up
    ) {
      p.st = 'run';
      if (p.whiff && inc) g.stats.whiff++;
      p.whiff = false;
    }
  } else if (p.st === 'stun') {
    if (p.t > 0.34) p.st = 'run';
  }
  if (b.hold?.who === 0) {
    const back = b.hold.from === 'heavy' || b.hold.from === 'backhand';
    vx = 0;
    vz = back ? (b.hold.brace ? 1.7 : 5.5) : 1.2 + g.heat * 0.2;
  } else if (p.st === 'run') {
    vx = (inp.r ? 1 : 0) - (inp.l ? 1 : 0);
    vz = (inp.d ? 1 : 0) - (inp.u ? 1 : 0);
    const m = hyp(vx, vz) || 1,
      sp = speedOf(g) * (p.air > 0 ? 0.4 : 1);
    vx *= sp / m;
    vz *= sp / m;
    // once she is in the ring her feet set themselves for the last third of a second, so that the arrows can aim
    if (inc && !inc.mate && !inc.out && dist <= reachOf(g) && left < PLANT) {
      p.plant = true;
      const k = Math.min(1, (1.3 * dt) / (dist || 1));
      vx = (dx * k) / dt;
      vz = (dz * k) / dt;
    }
  }
  p.vx = vx;
  p.vz = vz;
  p.kz *= Math.exp(-9 * dt);
  p.x = clamp(p.x + vx * dt, -W - 1.3, W + 1.3);
  p.z = clamp(p.z + (vz + p.kz) * dt, 0.9, D + 1);
}
function foe(g: Game, dt: number) {
  const r = g.r,
    b = g.b,
    f = b.f,
    R = rivalOf(g),
    mine = f && f.by === 0 ? f : null;
  r.t += r.st === 'down' ? -dt : dt;
  r.react -= dt;
  r.phase += dt * (g.state === 'rally' && !g.wind ? 1.5 : 0.8);
  r.trip = false;
  if (r.st === 'out') {
    r.vx = r.vz = 0;
    return;
  }
  if (r.st === 'down' && r.t <= 0 && b.hold?.who !== 1) {
    r.st = 'run';
    r.upAt = g.time;
  }
  if ((r.st === 'tangle' || r.st === 'dazzle') && r.react <= 0) r.st = 'run';
  if (r.st === 'dazed' && r.t > 0.5) r.st = 'run';
  if (r.st === 'topple' && r.t > R.down) {
    r.st = 'run';
    r.lean = 0;
  }
  let gx = 0,
    gz = -5.4,
    sp = R.speed * (1 - 0.035 * g.ease),
    wait = false;
  if (mine) {
    gx = mine.x1;
    gz = mine.z1;
    if (has(g, 'dents') && mine.kind !== 'kick') gz -= 0.9;
    if (
      gated(g) &&
      !mine.trick &&
      !mine.high &&
      mine.kind !== 'smash' &&
      mine.kind !== 'kick' &&
      r.st !== 'down' &&
      r.react <= 0
    )
      sp = clamp(
        hyp(gx - r.x, gz - r.z) / Math.max(0.05, mine.T - mine.t - 0.06),
        sp,
        15,
      );
  } else if (g.state === 'rally' && b.hold?.who !== 1) {
    wait = true;
    if (has(g, 'flop') && r.wary > 0) gz = -3.7;
    if (has(g, 'guess')) {
      const [a, c] = g.xs.slice(-2);
      r.guess =
        g.xs.length < 1 || !shows(g) || (gated(g) && f && f.T < SEE)
          ? 0
          : g.xs.length > 1 && a && a === c
            ? (c as -1 | 1)
            : (-sgn(g.xs[g.xs.length - 1]) as -1 | 0 | 1);
      gx = r.guess * (R.cheat ?? 3.3);
      sp = 5.2;
    }
    if (has(g, 'dents')) {
      gx = r.x * 0.8;
      gz = -6;
      sp = 1.6;
    }
    if (has(g, 'hole')) gz = r.z;
    if (has(g, 'spin') && r.lean) {
      gx = -r.lean * 0.5;
      sp = 7;
    }
    if (has(g, 'dark') && r.ghost) {
      gx = r.ghost * GHOST;
      sp = 6.5;
    }
    if (has(g, 'orbit') && r.sweep) {
      if (r.back && r.x * -r.sweep >= 2.5) {
        r.back = false;
        r.pace = clamp(
          Math.abs(r.goal - r.x) / Math.max(0.12, (f ? f.T - f.t : 0) - 0.3),
          1.2,
          14,
        );
      }
      if (f && f.T - f.t > PLANT - 0.04) r.stood = sgn(r.x);
      gx = r.sweep * (r.back ? -2.7 : 3.4);
      gz = -5.4 - 0.9 * Math.cos((r.x / 3.4) * 1.5);
      sp = r.back ? 11 : r.pace;
    }
  } else if (g.state === 'rally') {
    gx = r.x;
    gz = r.z;
  }
  const can = (r.st === 'run' || r.st === 'hit') && !(mine && r.react > 0),
    ex = gx - r.x,
    ez = gz - r.z,
    el = hyp(ex, ez);
  if (
    g.craters.some(
      (c) => c.side === 1 && c.t > 0.5 && hyp(r.x - c.x, r.z - c.z) < c.r * 0.8,
    )
  ) {
    r.trip = true;
    sp *= 0.85;
  }
  if (el && !wait) sp *= 1 - (1 - R.fwd) * (Math.abs(ez) / el);
  const mv = can ? Math.min(sp, el / dt) : 0;
  r.vx = el ? (ex / el) * mv : 0;
  r.vz = el ? (ez / el) * mv : 0;
  if (has(g, 'gap') && !mine) r.split = Math.max(0, r.split - dt * 0.08);
  r.x += r.vx * dt;
  r.z += r.vz * dt;
  if (b.hold?.who === 1)
    r.z = Math.max(
      -D - 1.6,
      r.z - (b.hold.crush ? 4.2 : 0.8 + g.heat * 0.14) * dt,
    );
  r.puff +=
    ((mine && r.plan?.kind === 'puff' && r.st === 'run' ? 1 : 0) - r.puff) *
    (1 - Math.exp(-(mine ? 5 : 12) * dt));
}
function comet(g: Game, inp: Input, dt: number) {
  const p = g.p,
    r = g.r,
    b = g.b,
    R = rivalOf(g);
  if (g.state === 'serve') {
    const v = g.side ? r : p,
      s = g.side ? -1 : 1,
      drop = Math.max(0, 1 - g.st / 0.45),
      up = v === p ? p.st === 'run' : r.st === 'run';
    b.x = v.x;
    b.z = v.z - s * 0.95;
    b.y = 1.75 + 13 * drop * drop + Math.sin(g.time * 3) * 0.08;
    if (g.side === 0 && p.serve && g.st > 0.3 && up) {
      p.serve = false;
      g.state = 'rally';
      g.hits = 1;
      g.stats.hits++;
      const a = aim(g, inp),
        t = aimSpot(a),
        T = flightTime(1, ours(g)) * 1.02;
      heatUp(g, 1);
      b.y = 1.75;
      if (a.z > 0) t.z = -3.4;
      fly(g, 0, 'serve', t.x * 0.75, t.z, T, arc(T), { ax: a.x, az: a.z });
      ev(g, 'hit', { who: 0, q: 2, serve: true, hits: 1, a, kind: 'serve' });
      seen(g);
    } else if (g.side === 1 && g.st > 0.95 && up && p.st === 'run') {
      g.state = 'rally';
      g.hits = 1;
      heatUp(g, 1);
      b.y = 1.75;
      const x = (rnd(g) < 0.5 ? -1 : 1) * (0.9 + rnd(g) * 1.6),
        T = 1.5 * paceOf(g);
      fly(g, 1, 'serve', x, 4.4 + rnd(g) * 1.6, T, arc(T), {
        dark: has(g, 'dark'),
      });
      ev(g, 'hit', { who: 1, serve: true, hits: 1, kind: 'serve' });
    }
    return;
  }
  if (g.state === 'boom') {
    if (b.f && b.vis) {
      const f = b.f;
      f.t += dt;
      const u = Math.min(1, f.t / f.T);
      b.x = f.x0 + (f.x1 - f.x0) * u;
      b.z = f.z0 + (f.z1 - f.z0) * u;
      b.y = f.y0 + (f.y1 - f.y0) * u * u;
      if (u >= 1) {
        b.vis = false;
        b.f = null;
      }
    } else if (g.how === 'home' && b.vis) {
      b.y += (4 + g.st * 26) * dt;
      b.z -= g.st * 14 * dt;
      if (g.st > 2.2) b.vis = false;
    }
    if (g.st < endTime(g) + (g.how === 'home' ? 1.6 : 0)) return;
    if (g.last) {
      g.state = 'over';
      g.st = 0;
      const win = g.score[0] >= g.need,
        prize = win ? 40 + g.who * 12 : 30 + g.who * 6;
      g.won += prize;
      ev(g, 'over', { win, prize });
    } else serve(g, (1 - g.loser) as 0 | 1);
    return;
  }
  if (g.state !== 'rally') return;
  p.serve = false;
  if (b.hold) {
    const h = b.hold,
      v = h.who ? r : p,
      s = h.who ? 1 : -1;
    h.t += dt;
    if (h.crush && h.who === 1) {
      b.x += (v.x - b.x) * 0.35;
      b.z = v.z + 0.05;
      b.y += (2.45 * (1 - (0.36 * h.t) / h.d) + b.r * 0.9 - b.y) * 0.45;
    } else {
      const lift =
        h.sm && !h.who && h.high
          ? 2.6
          : h.how !== 'clean' || h.q === 0
            ? 0.7
            : h.who
              ? 0.8 + b.r * 0.25
              : 1.35;
      b.x += (v.x - b.x) * 0.35;
      b.z = v.z + s * (0.85 + b.r * 0.75);
      b.y += (lift - b.y) * 0.45;
    }
    if (h.t < h.d) return;
    if (h.who === 0) {
      if (h.crush) {
        p.z = Math.min(D + 1, p.z);
        point(g, 0, p.x, p.z, 'drag');
      } else playerLaunch(g, inp);
    } else if (h.crush)
      point(g, 1, clamp(r.x, -W, W), r.z, r.far > DRAG ? 'drag' : 'squash');
    else rivalLaunch(g);
    return;
  }
  const f = b.f;
  if (!f) return;
  f.t += dt;
  const u = Math.min(1, f.t / f.T);
  b.x = f.x0 + (f.x1 - f.bend - f.x0) * u + f.bend * bendAt(f);
  b.z = f.z0 + (f.z1 - f.z0) * u;
  b.y = f.y0 + (f.y1 - f.y0) * u + 4 * f.h * u * (1 - u);
  if (f.burst && b.z * (f.by ? 1 : -1) > -0.2) {
    point(g, f.by ? 0 : 1, b.x, b.z, 'burst');
    return;
  }
  if (f.sink && b.z < 0.6) {
    point(g, 0, 0, 0, 'hole');
    return;
  }
  if (u < 1) return;
  if (f.by === 1) lands(g, f);
  else meets(g, f);
}
/** it comes down on our side */
function lands(g: Game, f: Flight) {
  const p = g.p,
    d = hyp(p.x - f.x1, p.z - f.z1),
    low = p.st === 'dive' || p.st === 'lie',
    reach = reachOf(g) + (low ? 0.35 : 0),
    clean = !low || (!!g.kit.boots && !p.soon && !g.sprung);
  if (f.out && d > reachOf(g)) {
    g.stats.left++;
    point(g, 1, f.x1, f.z1, 'out');
    return;
  }
  if (f.mate && !(d <= goldOf(g) && p.st === 'run')) {
    enzoHit(g, false);
    return;
  }
  if (d <= reach) {
    p.whiff = false;
    if (low && clean) {
      g.sprung = true;
      ev(g, 'spring');
    }
    playerHit(g, !clean ? 0 : d <= goldOf(g) && !low ? 2 : 1);
    return;
  }
  if (d <= reach + STRETCH && p.st === 'run') {
    p.dx = f.x1 - p.x;
    p.dz = f.z1 - p.z;
    p.x += p.dx * 0.7;
    p.z += p.dz * 0.7;
    p.smash = false;
    ev(g, 'dive', { how: 'stretch' });
    playerHit(g, 0);
    return;
  }
  if (g.e.mode === 'saver' && g.e.saves > 0) {
    enzoHit(g, true);
    return;
  }
  point(g, 0, f.x1, f.z1, low && d < 2.2 ? 'bury' : d < 2.3 ? 'fence' : 'pass');
}
/** Beaten for place is not beaten yet: while it is cool enough to touch he throws himself at it and up it goes. Only a hot one,
 *  a golden one or a smash gets clean past. So a point is read first, and won after */
const scramble = (g: Game, f: Flight, d: number) =>
  f.kind !== 'smash' &&
  d <
    7.4 -
      (f.drive ? 3.2 : 0) -
      Math.max(0, g.heat - 7 - 1.5 * deep(g)) * 1.05 -
      (f.gold ? 0.8 : 0);
/** it comes down on his */
function meets(g: Game, f: Flight) {
  const r = g.r,
    R = rivalOf(g),
    d = hyp(r.x - f.x1, r.z - f.z1),
    out = r.st === 'down' || r.st === 'topple',
    short = f.z1 > -3;
  const to = (k: number, dz = 0) => {
      r.x += (f.x1 - r.x) * k;
      r.z += (f.z1 + dz - r.z) * k;
    },
    lose = (how?: End) => {
      if (!out && scramble(g, f, d)) {
        to(0.75);
        rivalTouch(g, 'lunge');
        return;
      }
      if (g.guts > 0 && !(f.drive && f.trick)) {
        g.guts--;
        g.stats.guts++;
        to(0.92);
        ev(g, 'guts');
        rivalTouch(g, 'clean');
        g.heat = Math.max(2, g.heat - 4);
        r.plan = { kind: 'save', x: (rnd(g) - 0.5) * 5, z: 4.6, bend: 0 };
        return;
      }
      point(
        g,
        1,
        f.x1,
        f.z1,
        how ??
          (out && d < 2.6
            ? 'bury'
            : f.kind !== 'smash'
              ? 'pass'
              : f.az > 0
                ? 'skid'
                : g.heat < 6.5
                  ? 'pass'
                  : f.az < 0 || f.gold
                    ? 'fence'
                    : d < 5
                      ? 'drag'
                      : 'pass'),
      );
    };
  if (has(g, 'backhand')) {
    to(0.9);
    rivalTouch(g, 'clean');
    return;
  } // match point against Halley: nothing gets past her. It has to be the backhand
  if (f.kind === 'kick') {
    if (d <= 0.9 || scramble(g, f, d + 1.5)) {
      to(0.8);
      rivalTouch(g, 'flop');
      return;
    }
    lose('skid');
    return;
  }
  if (out) {
    if (r.st === 'topple' && scramble(g, f, d)) {
      to(0.7);
      rivalTouch(g, 'flop');
      r.lean = 0;
    } else lose();
    return;
  }
  if (has(g, 'gap') && Math.abs(f.x1) < 1.2) {
    const open = f.trick;
    r.split = 0;
    if (open) {
      ev(g, 'through');
      if (scramble(g, f, 3)) {
        rivalTouch(g, 'flop');
        return;
      }
      lose('pass');
      return;
    }
  }
  // Quarry's floor: one slab has worked loose. Hit it and it kicks
  const q = g.dents[0];
  if (
    q &&
    has(g, 'dents') &&
    f.kind !== 'smash' &&
    !f.high &&
    !read(g) &&
    same(q, f.x1, f.z1)
  ) {
    g.dents = [];
    const s = sgn(f.x1 - r.x) || (rnd(g) < 0.5 ? -1 : 1);
    g.b.x = f.x1;
    g.b.z = f.z1;
    g.b.y = 0.5;
    ev(g, 'kick', { x: q.x, z: q.z });
    r.react = 0.25;
    fly(
      g,
      0,
      'kick',
      clamp(f.x1 + s * 2.1, -W - 1, W + 1),
      f.z1 - 0.6,
      0.42,
      1.2,
      { trick: true, drive: f.drive },
    );
    return;
  }
  if (gated(g) && !f.trick && !f.high && f.kind !== 'smash') {
    to(0.6);
    rivalTouch(g, 'clean');
    return;
  }
  const reach =
    R.reach +
    (f.high ? 0.5 : 0) +
    (f.kind === 'smash'
      ? R.save * (0.6 + 0.4 * deep(g)) * (1 - HELP.tired * caught(g)) - 0.15
      : 0) -
    (has(g, 'hole') && Math.abs(f.z1 - r.z) > 1.7 ? 0.25 : 0);
  if (has(g, 'flop') && short && r.z < f.z1 - R.reach * 0.7) {
    if (d <= 4) {
      to(0.8, -0.9);
      rivalTouch(g, 'flop');
    } else lose();
    return;
  }
  if (gated(g) && f.trick) {
    // Halley laughs off the first one. Caught again before one goes straight to her, she is beaten like anybody else
    if (!beaten(g) && has(g, 'orbit')) {
      to(0.9);
      ev(g, 'once');
      rivalTouch(g, 'clean');
      r.plan = { kind: 'save', x: (rnd(g) - 0.5) * 5, z: 4.6, bend: 0 };
      return;
    }
    lose();
    return;
  }
  if (d <= reach) {
    rivalTouch(g, 'clean');
    return;
  }
  if (d <= reach + R.lunge + (f.kind === 'smash' ? 0.3 + 1.5 * deep(g) : 0)) {
    to(0.6);
    rivalTouch(g, 'lunge');
    return;
  }
  lose();
}
