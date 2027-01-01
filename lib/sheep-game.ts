// Definitely Not Sheep: the rules. A flock runs with Dora; while Space is held it stands up as a beast and moves as one. Fixed
// 60 ticks a second, seeded, typed arrays, no page and no picture.
import { SLAM, falling, plunge, type Onto } from './sheep-slam.js';
import { latch, type Sneak } from './sheep-latch.js';
import {
  loosen,
  BULL,
  CRANE,
  KINDS,
  SNAKE,
  STRIDE,
  readyOf,
  seatsIn,
  seatsOf,
  bones,
  clamp,
  coil,
  crawl,
  frames,
  pose,
  seatsFor,
  sit,
  smooth,
  track,
  type Pose,
  type Seats,
} from './sheep-beast.js';
import { aside,
  barnAt,
  SLOPE,
  above,
  doorAt,
  ground,
  level,
  hit as blocked,
  hitDoor,
  hitWall,
  HOLE,
  inGap,
  inRock,
  inBarn,
  keep,
  noLand,
  onSlope,
  onThin,
  riftAt,
  place as spotOf,
  rockAt,
  slip,
  wayOut,
  type Door,
  type Field,
  type Spot,
} from './sheep-field.js';
import { flock, keepOut, leap } from './sheep-flock.js';
import { MEADOW, type Goal, type PlaceDef, type Toy } from './sheep-places.js';
import { bells, props, riders, toys } from './sheep-rest.js';
import { PLAIN, carries, ear, makeRoad, road, takes, type Gear, type Road } from './sheep-road.js';
import { soar, type Air } from './sheep-soar.js';
import { assigner, settle } from './sheep-seat.js';
import { lake, makeLake, wide, type Lake } from './sheep-lake.js';
import { ALL, allReady, aloft, call, crowd, drops, makeCrowd, seatsOfHers, strong, wantsUp, type Crowd } from './sheep-crowd.js';
import { answer, lever, roomy, shrug, type Ask, type Huh } from './sheep-answer.js';
import { glide, gone, off } from './sheep-off.js';
import { castle, makeCastle, type Castle } from './sheep-castle.js';
import { APART, after, bound, high, hovers, makeHigh, sore, type High } from './sheep-high.js';
import { hands, makeSlope, slope, type Slope } from './sheep-slope.js';
import { inLine, makeSiege, siege, type Siege } from './sheep-siege.js';
import { hookNear, hooks, makeHook, reach as strikes, type Hook } from './sheep-hook.js';
import { clear, makeWays, type Ways } from './sheep-way.js';
import { letGo, packs, wolves, wolvesNear, type Pack } from './sheep-wolves.js';

const { sin, cos, sqrt, max, min, abs, PI, atan2, hypot, floor } = Math;
export const TICK = 1 / 60,
  MAX = 2600,
  /** how large one of the small ones is */ SMALL = 0.62;
/** what a sheep is doing: grazing wild, running with Dora, in its seat (or on the way there), in the air, rolling, shut in */
export const WILD = 0,
  HERD = 1,
  SEAT = 2,
  AIR = 3,
  ROLL = 4,
  SHUT = 5,
  /** in a wolf's mouth; under a parachute of its own wool */ CARRY = 6,
  CHUTE = 7,
  /** hers, but not with her: it is on its way; jumping over what is in the way */ COME = 8,
  LEAP = 9;
/** Dora with the loose flock; each beast */
export const RUN = 17.5,
  PACE = [15.5, 15, 13.5],
  /** the smallest number at which one sees at once what the beast is: so many she starts with */ FLOOR = 120,
  /** wolves back away from this many and more */ BELIEVE = 240,
  G = 42;
export type Ev =
  | { type: 'form' | 'swap' | 'stand' | 'pour'; n: number; kind: number }
  | { type: 'join' | 'lose' | 'land' | 'fall' | 'leap'; x: number; z: number }
  | { type: 'baa'; n: number; big: boolean }
  | { type: 'charge' | 'strike' | 'flap' | 'touch' | 'chute'; n: number }
  | { type: 'grow'; n: number; more: number }
  | { type: 'peep' | 'gate' | 'gust' | 'leave' }
  | { type: 'tower' | 'topple'; x: number; z: number }
  | { type: 'grab'; x: number; z: number }
  | { type: 'clang'; x: number; z: number; left: number }
  | { type: 'break'; x: number; z: number; left: number; i: number }
  | { type: 'bump'; x: number; z: number; v: number }
  | { type: 'shy'; what: What; why: Why; need?: number; /** the thing itself */ x: number; z: number }
  | { type: 'bell'; i: number; left: number; /** so many lost ones it has called */ home?: number }
  | { type: 'laugh' | 'flee' | 'bite' | 'yelp'; x: number; z: number }
  /** the thousandth has come */
  | { type: 'thousand'; n: number }
  | { type: 'done' | 'whistle' | 'scatter' }
  | { type: 'spill'; x: number; z: number; i: number }
  | { type: 'sneak' | 'latch'; i: number }
  | { type: 'pluck' | 'unbolt'; x: number; z: number; i: number }
  /** a bull lets itself fall; it is down */
  | { type: 'plunge'; n: number }
  /** blown back */
  | { type: 'gale' }
  | { type: 'slam'; x: number; z: number; n: number }
  | { type: 'toy'; x: number; z: number; i: number }
  | { type: 'hook'; x: number; z: number; i: number }
  | { type: 'wool'; n: number; x: number; z: number }
  | { type: 'penned'; x: number; z: number; i: number }
  /** the siege: Enzo has a flock of his own; machines come; one breaks; two flocks are one */
  | { type: 'enlist' | 'thump' | 'lob' | 'splat' | 'merge'; x: number; z: number }
  | { type: 'wave'; i: number }
  /** the lake: the ice creaks, somebody knocks, it gives; a wolf in a block of ice; it looks out, comes up, lays its back across */
  | { type: 'knock' | 'cube' | 'eyes' | 'rise' | 'bridge'; x: number; z: number }
  | { type: 'crackle'; x: number; z: number; v: number }
  | { type: 'net'; i: number; x: number; z: number; left: number }
  | { type: 'plop'; x: number; z: number; n: number }
  | { type: 'wreck' | 'thanks'; x: number; z: number; i: number }
  | { type: 'camp' | 'echo' }
  | { type: 'skid' | 'crush'; x: number; z: number; i: number }
  | { type: 'heave'; x: number; z: number; left: number }
  /** whoever tries something gets an answer, also where there is nothing */
  | { type: 'huh'; what: Huh; x: number; z: number }
  /** the slope: birds go up, it rumbles, the white sets off, and has gone over them; who was caught; the ground tears open */
  | { type: 'birds' | 'rumble' | 'white' | 'great' | 'split' | 'landed' | 'ski' | 'snowman' | 'solo'; x: number; z: number }
  /** the castle: he is one room further; the bridge comes down, goes up; a bull on the plate; the second and the third in a row; all of it in one breath; the whole of it comes down */
  | { type: 'inside' | 'inrow' | 'breath'; x: number; z: number; i: number }
  | { type: 'down' | 'lift' | 'plate' | 'cards' | 'boing' | 'dread' | 'manners'; x: number; z: number }
  /** the high pasture: a hill opens an eye; it lifts itself for a blow, strikes, sits fast, does what she does, is torn, is something else */
  | { type: 'eye' | 'howl' | 'stomp' | 'loose' | 'bonk' | 'puff' | 'apart' | 'woof' | 'sits' | 'duck' | 'softly' | 'home10'; x: number; z: number }
  | { type: 'staggers'; x: number; z: number }
  | { type: 'windup' | 'fast' | 'mock' | 'torn' | 'becomes'; x: number; z: number; i: number }
  | { type: 'hush' }
  | { type: 'yay' | 'friend'; x: number; z: number; n: number }
  | { type: 'called'; n: number }
  | { type: 'everybody' | 'away'; n: number }
  | { type: 'cloud'; i: number }
  | { type: 'over'; x: number; z: number; how: string }
  | { type: 'rolled' | 'lamb' | 'home'; x: number; z: number; n: number }
  | { type: 'tear' | 'pull' | 'sledge' | 'skifall'; x: number; z: number; i: number }
  | { type: 'munch' | 'faint' | 'wake' | 'brolly' | 'doze'; x: number; z: number };
export type What = 'door' | 'rock' | 'gap' | 'gate' | 'ledge' | 'engine';
/** why not: every one of these is true for the one who hears it */
export type Why = 'shut' | 'solid' | 'one' | 'narrow' | 'thorns' | 'ground' | 'wall' | 'bells' | 'few' | 'ear' | 'push' | 'steep' | 'jump' | 'latch' | 'bolt' | 'deep' | 'roof' | 'shield' | 'heavy' | 'net' | 'solo' | 'crust' | 'x' | 'fence';
export interface Input {
  x: number;
  z: number;
  hold: boolean;
  /** X has gone down */ deed: boolean;
  /** 0..3 = another beast has been chosen, 4 = everybody */ pick: number;
  /** X is still down */ more?: boolean;
}
export const NONE: Input = { x: 0, z: 0, hold: false, deed: false, pick: -1 };
export interface Bell {
  x: number;
  z: number;
  rung: boolean;
  t: number;
}
export interface Prop {
  kind: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  tip: number;
  spin: number;
  r: number;
}
export interface Herd {
  n: number;
  x: Float32Array;
  y: Float32Array;
  z: Float32Array;
  vx: Float32Array;
  vy: Float32Array;
  vz: Float32Array;
  yaw: Float32Array;
  /** which way its back points */ ux: Float32Array;
  uz: Float32Array;
  /** tumbling */ roll: Float32Array;
  spin: Float32Array;
  ph: Float32Array;
  /** how much its legs run, 0..1 */ go: Float32Array;
  size: Float32Array;
  own: Float32Array;
  seed: Float32Array;
  t: Float32Array;
  st: Uint8Array;
  mine: Uint8Array;
  /** a black one */ dark: Uint8Array;
  /** 1 = one of the small ones */ kin: Uint8Array;
  /** hers, but not with her: left behind, or held by a wolf */ tag: Uint8Array;
  /** seconds something has been between it and her */ late: Float32Array;
  seat: Int16Array;
  /** where it was when the call came */ sx: Float32Array;
  sy: Float32Array;
  sz: Float32Array;
  /** just joined, 1 falling to 0 */ hot: Float32Array;
}
export function makeHerd(cap: number): Herd {
  const F = () => new Float32Array(cap);
  return {
    n: 0,
    x: F(),
    y: F(),
    z: F(),
    vx: F(),
    vy: F(),
    vz: F(),
    yaw: F(),
    ux: F(),
    uz: F(),
    roll: F(),
    spin: F(),
    ph: F(),
    go: F(),
    size: F(),
    own: F(),
    seed: F(),
    t: F(),
    st: new Uint8Array(cap),
    mine: new Uint8Array(cap),
    dark: new Uint8Array(cap),
    kin: new Uint8Array(cap),
    tag: new Uint8Array(cap),
    late: F(),
    seat: new Int16Array(cap).fill(-1),
    sx: F(),
    sy: F(),
    sz: F(),
    hot: F(),
  };
}
/** a beast: its seats, who sits there, and how it holds itself */
export interface Beast {
  on: boolean;
  kind: number;
  /** seconds since the call */ t: number;
  /** when the last one sits */ T: number;
  q: Seats | null;
  who: Int16Array;
  /** seats taken */ n: number;
  P: Pose;
  M: Float32Array;
  /** seats now and one tick ago */ now: Float32Array;
  was: Float32Array;
  tr: ReturnType<typeof track>;
  sqv: number;
  rollv: number;
  pitv: number;
  /** the deed: what, and how long it has been going on */ deed: number;
  dt: number;
  cool: number;
  /** direction of the charge */ aim: number;
  /** the shut thing the charge is meant for */ meant: Meant | null;
  /** seconds left of its silly turn after a miss, and which way */ slide: number;
  spinTo: number;
  /** looks there while it speaks */ face: number;
  struck: boolean;
  /** what this charge has gone through already */ row: number;
  /** no room to fly: seconds left of the shrug */ shrug: number;
  /** what the head is after */ hook: Hook | null;
  /** what the bull is falling on */ onto: Onto | null;
  /** the door of the roof it has been asked to fall through, a little early; -1 = none */ over: number;
  /** how high the crane is */ alt: number;
  altv: number;
  /** the wind outside the fence: how long still, and which way */ gust: number;
  wx: number;
  wz: number;
  weave: number;
  /** the voice opens the mouth */ say: number;
  catch: number[];
  /** thousands: the seats are still being given out */ job: Generator<void> | null;
  /** two sizes: the seats of the next beast, worked out a bite in each tick */ prep: { key: string; it: Generator<void, Seats> } | null;
  /** snake: 1 = on its way in through the crack, -1 = out */ slip: number;
  /** everybody is in it, and it has wings: on the ground it counts as a bull, in the air as a crane */ all: boolean;
  /** over which shoulder the bull looks */ side: number;
  /** how far its body stands off its way */ veer: number;
}
const makeBeast = (cap: number): Beast => ({
  on: false,
  kind: BULL,
  all: false,
  t: 0,
  T: 0.8,
  q: null,
  who: new Int16Array(cap),
  n: 0,
  P: pose(),
  M: frames(),
  now: new Float32Array(cap * 7),
  was: new Float32Array(cap * 7),
  tr: track(),
  sqv: 0,
  rollv: 0,
  pitv: 0,
  deed: 0,
  dt: 0,
  cool: 0,
  aim: 0,
  meant: null,
  slide: 0,
  spinTo: 1,
  face: 0,
  struck: false,
  row: 0,
  shrug: 0,
  hook: null,
  onto: null,
  over: -1,
  alt: 0,
  altv: 0,
  gust: 0,
  wx: 0,
  wz: 0,
  weave: 0,
  say: 0,
  catch: [],
  job: null,
  prep: null,
  slip: 0,
  side: 1,
  veer: 0,
});
export interface Game {
  place: PlaceDef;
  /** the flocks that stood there at the start, for the card at the end */ groups: { where: string; later: boolean; alone?: boolean; from: number; n: number; door: number; crack: number; pack: number }[];
  goals: Goal[];
  road: Road;
  gear: Gear;
  /** what she has done in each place on earlier visits */ been: Record<string, number>[];
  /** what only the strike reaches */ hooks: Hook[];
  /** seconds since somebody ran through it, and which way */ toys: (Toy & { t: number; vx: number; vz: number })[];
  seed: number;
  rnd: () => number;
  tick: number;
  time: number;
  f: Field;
  a: Herd;
  b: Beast;
  /** Dora on the ground, or the middle of the beast */ p: {
    x: number;
    z: number;
    vx: number;
    vz: number;
    yaw: number;
    /** she is pushing against something */ stuck: number;
  };
  /** where Dora and Enzo are seen */ dora: Rider;
  enzo: Rider;
  /** he has gone for somebody left behind (1), how long he still counts as gone, and how long he still carries one */ enzoOf: number;
  enzoT: number;
  enzoHas: number;
  kind: number;
  /** the one number: those who are with her. The beast is made of exactly these, and the counter, the baa, the wolves and the door ask
   *  for nothing else */ count: number;
  ways: Ways;
  /** seconds since the beast last grew */ grew: number;
  /** seconds in which she still goes as fast as the beast went, and that speed */ glide: number;
  gv: number;
  /** how hard those in the air fall: a hill must not come down in slow motion */ fall: number;
  /** the flock's radius */ R: number;
  ev: Ev[];
  /** ticks for which everything stands still */ stop: number;
  bells: Bell[];
  packs: Pack[];
  props: Prop[];
  /** Dora over the edge of a ledge: how high she is above the ground, and how fast */ hop: number;
  hopv: number;
  /** how long nobody has made a noise, and Enzo on his way to a latch */ still: number;
  sneak: Sneak | null;
  /** machines, and Enzo with a flock of his own */ siege: Siege | null;
  /** ice, and who lives under it */ lake: Lake | null;
  /** a mountain that sends its snow down, and Dora all alone on it */ slope: Slope | null;
  /** a castle, and Enzo in its kitchen */ castle: Castle | null;
  /** a hill that is none */ high: High | null;
  /** how far apart they run: 1 = as always */ wide: number;
  /** it has just been taken apart: Space counts again once it was let go */ spent: boolean;
  /** knocked over: for so long nobody can stand up, and then whoever holds Space does */ dizzy: number;
  /** Space is down, whatever comes of it */ held: boolean;
  /** seconds until the next heave at a dam */ heave: number;
  /** tries that came to nothing, at each place */ tries: Record<What, number>;
  shyT: number;
  /** seconds since an arrow was last down */ rest: number;
  /** a thousand have been cheered */ kilo: boolean;
  /** a deed that has not been answered yet */ ask: Ask | null;
  want: number;
  safe: { x: number; z: number };
  /** how many of hers are small ones */ few: number;
  done: number;
  /** she stands at the open gate */ at: boolean;
  /** seconds since they began to pour out through it */ out: number;
  /** where the bird left the ground for good */ offx: number;
  offz: number;
  /** seconds since the first pack ran away: they come back */ back: number;
  /** seconds a beast has stood so far; the wolves leave her alone until she has seen what she has there */ stood: number;
  /** coming down by parachute: seconds left, and seconds in all */ drop: number;
  sail: number;
  /** those who come when everybody is called, if they do */ crowd: Crowd | null;
  /** it is everybody she has chosen */ all: boolean;
  /** X is still down */ more: boolean;
  /** the arrows as they are now */ inp: { x: number; z: number };
  stats: {
    forms: number;
    deeds: number;
    bluffs: number;
    won: number;
    lost: number;
    bells: number[];
  };
  /** the flock's middle, a little behind Dora */ ax: number;
  az: number;
}
export interface Rider {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  /** 0 on the ground, 1 riding */ up: number;
  /** jump: 0..1 */ j: number;
  /** seconds of it */ T: number;
  fx: number;
  fy: number;
  fz: number;
  ph: number;
  go: number;
}
const rider = (x: number, z: number): Rider => ({
  x,
  y: 0,
  z,
  vx: 0,
  vy: 0,
  vz: 0,
  yaw: 0,
  up: 0,
  j: 1,
  T: 1,
  fx: x,
  fy: 0,
  fz: z,
  ph: 0,
  go: 0,
});
export function random(seed: number) {
  let s = (seed * 7919 + 13) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function addSheep(g: { a: Herd; rnd: () => number }, x: number, z: number, st: number, kin = 0) {
  const { a, rnd } = g,
    i = a.n;
  if (i >= a.x.length) return -1;
  a.n++;
  a.x[i] = x;
  a.z[i] = z;
  a.st[i] = st;
  a.yaw[i] = rnd() * 6.283;
  a.ph[i] = rnd() * 6.283;
  a.seed[i] = rnd();
  a.kin[i] = kin;
  a.size[i] = a.own[i] = (0.92 + rnd() * 0.18) * (kin ? SMALL : 1);
  a.mine[i] = st === HERD ? 1 : 0;
  // two in nine are black
  a.dark[i] = !kin && [3, 7].includes((i * 5) % 9) ? 1 : 0;
  return i;
}
export interface Options {
  /** how many sheep to begin with */ start?: number;
  /** no wolves, no wild sheep, nothing in the way */ empty?: boolean;
  /** so many small ones besides: for the speed test and for the end of the road */ small?: number;
  /** where; the test meadow if nothing is said */ place?: PlaceDef;
  gear?: Gear;
  /** more beasts than one has here the first time */ kinds?: number;
  /** what has paid wool on earlier visits */ paid?: Record<string, number>;
  /** the same for every place: on the way home one sees what she broke there */ been?: Record<string, number>[];
  /** so many more come when she calls everybody; 0 = she does not know them yet */ crowd?: number;
}
export function create(seed = 1, o: Options = {}): Game {
  const rnd = random(seed),
    // whoever comes back brings the beasts she has by now
    here0 = o.place ?? MEADOW,
    here = (o.kinds ?? 0) > here0.kinds ? { ...here0, kinds: o.kinds! } : here0,
    at = here.start,
    f = here.field(),
    start = o.start ?? FLOOR,
    small = o.small ?? 0,
    small2 = here.high ? 0 : (o.crowd ?? 0),
    // (and his own, who come out with him)
    cap = MAX + small + ((here.siege ?? here.castle?.siege)?.n ?? 0),
    // Whoever comes back with 2,400 finds fewer on the grass: there is room for 2,600. Each flock is smaller by the same share then, and the
    // way out asks for fewer still: those who stayed behind are not worth walking back for
    flocks = o.empty ? [] : here.flocks(f),
    fit = min(1, max(0, MAX - start) / max(1, flocks.reduce((n, q) => n + q.n, 0))),
    share = fit < 1 ? 0.6 * fit * fit : 1,
    asks = here.asks && Math.ceil((start + (here.asks(start) - start) * share) / 10) * 10;
  if (fit < 1) for (const q of flocks) q.n = max(1, floor(q.n * fit));
  if (asks) {
    f.gate.need = asks;
    if (here.larder) f.doors[here.larder.door].need = asks + here.larder.plus;
    // and doors that always ask for a few more than she brings
    for (const [i, more] of here.more ?? []) f.doors[i].need = Math.ceil((start + more * share) / 10) * 10;
  }
  const g: Game = {
      place: here,
      groups: [],
      goals: here.goals(f),
      road: null as unknown as Road,
      gear: o.gear ?? PLAIN,
      been: o.been ?? [],
      hooks: [],
      toys: (here.toys ?? []).map((q) => ({ ...q, t: 99, vx: 0, vz: 0 })),
      seed,
      rnd,
      tick: 0,
      time: 0,
      f,
      a: makeHerd(cap),
      b: makeBeast(cap + small2),
      p: { x: at.x, z: at.z, vx: 0, vz: 0, yaw: 0, stuck: 0 },
      dora: rider(at.x, at.z),
      enzo: rider(at.x - 3, at.z + 2),
      enzoOf: 0,
      enzoT: 0,
      enzoHas: 0,
      kind: BULL,
      count: 0,
      ways: makeWays(),
      grew: 9,
      fall: G,
      glide: 0,
      gv: 0,
      R: 6,
      ev: [],
      stop: 0,
      bells: [],
      packs: [],
      props: [],
      tries: { door: 0, rock: 0, gap: 0, gate: 0, ledge: 0, engine: 0 },
      hop: 0,
      heave: 0,
      still: 0,
      sneak: null,
      siege: null,
      lake: here.lake ? makeLake(asks ? { ...here.lake, need: asks } : here.lake) : null,
      slope: here.slope && !o.empty ? makeSlope(here.slope) : null,
      castle: here.castle && !o.empty ? makeCastle(here.castle) : null,
      high: here.high && !o.empty ? makeHigh(here.high, random(seed + 9)) : null,
      wide: 1,
      spent: false,
      dizzy: 0,
      held: false,
      hopv: 0,
      shyT: 0,
      rest: 9,
      kilo: start >= 1000,
      ask: null,
      want: 0,
      safe: { x: at.x, z: at.z },
      few: 0,
      done: 0,
      at: false,
      out: 0,
      offx: 0,
      offz: 0,
      back: 0,
      stood: 0,
      drop: 0,
      sail: 1,
      crowd: small2 ? makeCrowd(small2, start, random(seed + 5)) : null,
      all: false,
      more: false,
      inp: { x: 0, z: 0 },
      stats: { forms: 0, deeds: 0, bluffs: 0, won: 0, lost: 0, bells: [] },
      ax: at.x,
      az: at.z,
    },
    group = (x: number, z: number, n: number, st = WILD, k = 1.15) => {
      for (let i = 0; i < n; i++) {
        const d = sqrt(i + 0.6) * k,
          q = i * 2.39996 + rnd() * 0.5;
        addSheep(g, x + cos(q) * d, z + sin(q) * d, st);
      }
    };
  group(g.p.x, g.p.z + 1, start, HERD, 0.95);
  for (let i = 0; i < small; i++) {
    const d = sqrt(start * 1.1 + i * 0.42) * 0.9,
      q = i * 2.39996;
    addSheep(g, g.p.x + cos(q) * d, g.p.z + sin(q) * d, HERD, 1);
  }
  if (!o.empty) {
    g.hooks = (here.hooks?.(f) ?? []).map(makeHook);
    // her own, should they ever be scattered and graze somewhere
    g.groups.push({ where: 'on the grass', later: false, from: 0, n: g.a.n, door: -1, crack: -1, pack: -1 });
    for (const q of flocks) {
      g.groups.push({ where: q.where, later: !!q.later, alone: q.alone, from: g.a.n, n: q.n, door: q.door ?? -1, crack: q.crack ?? -1, pack: q.pack ?? -1 });
      if (q.hook !== undefined) Object.assign(g.hooks[q.hook], { from: g.a.n, n: q.n });
      group(q.x, q.z, q.n, q.hook !== undefined ? CARRY : q.shut ? SHUT : WILD, q.k);
      // (lambs)
      if (here.slope?.lambs.includes(g.groups.length - 2)) for (let i = g.a.n - q.n; i < g.a.n; i++) g.a.size[i] = g.a.own[i] *= 0.62;
    }
    g.packs = packs(rnd, here.packs(f));
    // whoever sleeps before a gate wants to hear exactly as much as it does: one number
    if (asks) for (const k of g.packs) if (k.nap === 'camp') {
      k.need = asks;
      for (const w of k.w) w.need = asks;
    }
    g.bells = here.bells(f).map((q) => ({ x: q.x, z: q.z, rung: false, t: 9 }));
    // things to knock over, for no reason
    for (let i = 0; i < here.props; i++) {
      const c = here.heaps[i % here.heaps.length],
        x = c[0] + (rnd() - 0.5) * 13,
        z = c[1] + (rnd() - 0.5) * 11;
      g.props.push({
        kind: i % 3 === 2 ? 1 : 0,
        x,
        y: 0,
        z,
        vx: 0,
        vy: 0,
        vz: 0,
        yaw: rnd() * 6.28,
        tip: 0,
        spin: 0,
        r: 1.3,
      });
    }
  }
  if (here.siege && !o.empty) g.siege = makeSiege(g, here.siege);
  if (here.castle && !o.empty) g.siege = makeSiege(g, here.castle.siege);
  count(g);
  g.road = makeRoad(g, g.count, o.paid);
  return g;
}
/** The one number: whoever is with her. While a beast stands these are the ones in it */
export function count(g: Game) {
  const { a, b } = g;
  let n = 0,
    few = 0,
    room = 0;
  for (let i = 0; i < a.n; i++)
    if (a.mine[i]) {
      n++;
      few += a.kin[i];
      room += a.kin[i] ? 0.42 : 1;
    }
  g.count = n;
  g.few = few;
  if (b.on) b.n = n + (b.all ? g.crowd!.n : 0);
  g.R = (0.84 * sqrt(room) + 1.4) * g.wide;
}
export function join(g: Game, i: number) {
  const { a } = g;
  a.st[i] = HERD;
  a.mine[i] = 1;
  a.tag[i] = 0;
  a.late[i] = 0;
  a.hot[i] = 1;
  a.vy[i] = 7;
  a.t[i] = 0;
  g.ev.push({ type: 'join', x: a.x[i], z: a.z[i] });
}
/** let out of a pen, out of a wolf's mouth, called by a bell: it is hers and comes to her by itself */
export function freed(g: Game, i: number) {
  const { a } = g;
  a.st[i] = COME;
  a.tag[i] = 1;
  a.late[i] = 0;
  a.t[i] = 0;
  a.y[i] = max(0, a.y[i]);
  a.vy[i] = 6 + 3 * a.seed[i];
}
/** out of the flock or out of the beast */
export function lose(g: Game, i: number) {
  const { a, b } = g;
  if (a.seat[i] >= 0) {
    b.who[a.seat[i]] = -1;
    a.seat[i] = -1;
  }
  a.mine[i] = 0;
  a.tag[i] = 1;
  a.late[i] = 0;
  g.stats.lost++;
  g.ev.push({ type: 'lose', x: a.x[i], z: a.z[i] });
}

/** seconds until the last one sits */
export const long = (n: number) => clamp(0.44 + 0.014 * sqrt(n), 0.48, 0.86);
export function form(g: Game, kind: number, all = false) {
  const { a, b, p } = g,
    list: number[] = [],
    swap = b.on;
  // every one of hers, and nobody else
  for (let i = 0; i < a.n; i++)
    if (a.mine[i]) {
      a.seat[i] = -1;
      a.late[i] = 0;
      list.push(i);
    }
  if (list.length < 4) return;
  const n = list.length,
    few = list.filter((i) => a.kin[i]),
    q = all ? g.crowd!.q! : few.length ? seatsOf(kind, n - few.length, few.length) : seatsFor(kind, n),
    grows = swap && all && b.all;
  Object.assign(b, {
    on: true,
    kind,
    all,
    q,
    n: n + (all ? g.crowd!.n : 0),
    t: 0,
    // half of them still in the air: then it stands the sooner. Pressing it over and over is a drum
    T: all ? g.crowd!.T : long(n) * (swap ? 0.85 : 1 - 0.3 * min(1, (1.6 * list.filter((i) => a.y[i] > 1.2).length) / n)),
    deed: 0,
    dt: 0,
    cool: 0,
    sqv: 0,
    catch: [],
    slip: 0,
    });
  // (changed in the last hand's breadth above the ground: it is down)
  if (swap && b.alt < 0.2) b.alt = b.altv = b.gust = 0;
  if (!swap) {
    b.alt = b.altv = b.rollv = b.pitv = b.say = b.veer = 0;
    Object.assign(b.P, pose());
    // standing still, it shows its side: that is where one knows it by
    if (hypot(p.vx, p.vz) < 2) {
      const e = cos(p.yaw);
      p.yaw = e >= 0 ? clamp(wrap(p.yaw), -0.42, 0.42) : PI + clamp(wrap(p.yaw - PI), -0.42, 0.42);
    }
  }
  b.who.fill(-1, 0, q.n);
  const at = all ? seatsOfHers(g.crowd!, n) : undefined;
  if (at) {
    call(g, at);
    if (!grows) b.T = g.crowd!.T;
  }
  b.job = seating(g, list, few, q, at);
  // whoever stands in the ring is thrown aside
  const ring = min(g.R + 2, q.kind === SNAKE ? 8 : q.s * 6 + 3);
  if (b.alt < 2) shove(g, p.x, p.z, ring, 16, true);
  g.stats.forms++;
  g.ev.push({ type: swap ? 'swap' : 'form', n: b.n, kind });
  if (all && !grows) g.ev.push({ type: 'called', n: g.crowd!.n });
  work(b);
}
/** a beast of two sizes is worked out beforehand, first the one she has chosen. true = it can stand up now */
function prepare(g: Game): boolean {
  const { b } = g,
    n = g.count - g.few;
  for (let i = 0; i < g.place.kinds; i++) {
    const kind = (g.kind + i) % g.place.kinds;
    if (kind === SNAKE || readyOf(kind, n, g.few)) continue;
    const key = `${kind} ${n} ${g.few}`;
    if (b.prep?.key !== key) b.prep = { key, it: seatsIn(kind, n, g.few) };
    if (b.prep.it.next().done) b.prep = null;
    break;
  }
  return g.kind === SNAKE || !!readyOf(g.kind, n, g.few);
}
/** one bite of it; up to 1,500 are seated in the tick of the press */
function work(b: Beast) {
  if (b.job?.next().done) b.job = null;
}
/** gives out the seats. Thousands take four or five ticks, and while that lasts they run on as they were */
function* seating(g: Game, list: number[], few: number[], q: Seats, at?: number[]): Generator<void> {
  const { a, b, p } = g,
    n = list.length;
  b.P.x = p.x;
  b.P.z = p.z;
  b.P.yaw = p.yaw;
  if (b.kind === SNAKE) {
    coil(b.tr, p.x, p.z, p.yaw, (w) => keepOut(g.f, w), q.r);
    b.weave = 0;
  }
  bones(b.M, q, b.P, b.tr);
  sit(b.now, q, b.M);
  if (few.length) {
    const L: number[][] = [[], []];
    for (let k = 0; k < n; k++) L[q.kin![k]].push(k);
    yield* assigner(a, list.filter((i) => !a.kin[i]), b.now, q, b.who, p.x, p.z, p.yaw, g.rnd, L[0]);
    yield;
    yield* assigner(a, few, b.now, q, b.who, p.x, p.z, p.yaw, g.rnd, L[1]);
    yield;
    // they ran on meanwhile
    b.P.x = p.x;
    b.P.z = p.z;
    b.P.yaw = p.yaw;
    bones(b.M, q, b.P, b.tr);
    sit(b.now, q, b.M);
  } else yield* assigner(a, list, b.now, q, b.who, p.x, p.z, p.yaw, g.rnd, at);
  b.was.set(b.now.subarray(0, q.n * 7));
  for (let k = 0; k < q.n; k++) {
    const i = b.who[k];
    if (i < 0) continue;
    a.st[i] = SEAT;
    a.sx[i] = a.x[i];
    a.sy[i] = a.y[i];
    a.sz[i] = a.z[i];
    a.spin[i] = 0;
    a.t[i] = 0;
  }
}
/** near her and nothing between */
export const here = (g: Game, i: number) => hypot(g.a.x[i] - g.p.x, g.a.z[i] - g.p.z) < g.R + 9 + (g.b.on ? g.b.q!.s * 6 : 0) && clear(g.f, g.a.x[i], g.a.z[i], g.p.x, g.p.z);
export const wrap = (d: number) => {
  d = (d + PI) % (2 * PI);
  return d < 0 ? d + PI : d - PI;
};
export function shove(g: Game, x: number, z: number, r: number, v: number, up = false) {
  for (const o of g.props) {
    const dx = o.x - x,
      dz = o.z - z,
      d = hypot(dx, dz) || 1;
    if (d > r + o.r || o.y > 6) continue;
    const k = v * (0.6 + 0.4 * g.rnd());
    o.vx = (dx / d) * k;
    o.vz = (dz / d) * k;
    if (up) {
      o.vy = 9 + g.rnd() * 7;
      o.spin = (g.rnd() - 0.5) * 16;
    }
    o.y = max(o.y, 0.02);
    g.ev.push({ type: 'bump', x: o.x, z: o.z, v });
  }
  for (const k of g.packs)
    for (const w of k.w) {
      const dx = w.x - x,
        dz = w.z - z,
        d = hypot(dx, dz) || 1;
      if (d < r && up && w.st !== 'gone') {
        w.vx = (dx / d) * v;
        w.vz = (dz / d) * v;
        w.vy = 10;
        w.y = max(w.y, 0.02);
        w.spin = 10;
        letGo(g, w);
        g.ev.push({ type: 'yelp', x: w.x, z: w.z });
      }
    }
}
// ---- falling apart ----
/** Where those come down who let go in the air: below them. If nobody can stand there, at the ring that lies on the ground, or on the
 *  first firm ground the way they fly; never back */
function below(g: Game, fx: number, fz: number, ring: { x: number; z: number } | null) {
  const { p, f, b } = g,
    firm = (x: number, z: number) => !noLand(f, x, z) && !noLand(f, x + 2, z) && !noLand(f, x - 2, z) && !noLand(f, x, z + 2) && !noLand(f, x, z - 2),
    on = min(3, b.alt * 0.3);
  if (firm(p.x + fx * on, p.z + fz * on) && clear(f, p.x, p.z, p.x + fx * on, p.z + fz * on)) return { x: p.x + fx * on, z: p.z + fz * on };
  if (!noLand(f, p.x, p.z)) return { x: p.x, z: p.z };
  if (ring && firm(ring.x, ring.z)) return ring;
  // straight on, then a little to either side; and whatever is nearest where there is nothing ahead, as beyond the fence
  for (const q of [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1])
    for (let r = 2; r < 90; r += 2) {
      const x = p.x + (fx * cos(q) - fz * sin(q)) * r,
        z = p.z + (fz * cos(q) + fx * sin(q)) * r;
      if (firm(x, z)) return { x, z };
    }
  for (let r = 1; r < 120; r++)
    for (let k = 0; k < 16; k++) {
      const x = p.x + cos(k * 0.3927) * r,
        z = p.z + sin(k * 0.3927) * r;
      if (firm(x, z)) return { x, z };
    }
  return g.safe;
}
export function pour(g: Game) {
  const { a, b, p } = g,
    n = b.q!.n,
    v = hypot(p.vx, p.vz),
    // in the air every one of them blows up its wool
    sail = b.alt > 1.6 || (b.alt > 0.1 && noLand(g.f, p.x, p.z)),
    ring = sail ? landing(g) : null,
    fx = v > 1 ? p.vx / v : 0,
    fz = v > 1 ? p.vz / v : 0,
    crack = inRock(g.f, p.x, p.z) === 1,
    q = b.q!,
    k = min(1.25, 0.55 + q.s * 0.4);
  if (sail) {
    const o = below(g, v > 1 ? fx : cos(p.yaw), v > 1 ? fz : sin(p.yaw), ring);
    // from here on this is where they stand
    g.safe = { x: o.x, z: o.z };
    g.sail = clamp(max(b.alt / 8, hypot(o.x - p.x, o.z - p.z) / 24), 0.75, 2.8);
  }
  for (let s = 0; s < n; s++) {
    const i = b.who[s];
    if (i < 0) continue;
    const h = q.high[s],
      r = g.rnd(),
      dx = a.x[i] - p.x,
      dz = a.z[i] - p.z,
      d = hypot(dx, dz) || 1,
      // from standing it slumps to all sides; running it pours forward, the top furthest
      out = (v > 1 ? 1.5 + 2.5 * h : 3 + 7 * h) * k * (0.6 + 0.8 * r),
      // the front goes first and highest: it breaks like a wave
      lead = v > 1 ? clamp((dx * fx + dz * fz) / (6 * q.s + 1), -1, 1) : 0,
      on = v * (q.kind === SNAKE ? 0.35 : 0.1 + 0.85 * h + 0.2 * lead) * (0.7 + 0.6 * r) * min(1, 16 / max(v, 1));
    a.seat[i] = -1;
    if (sail) {
      const w = s * 2.39996,
        far = 0.8 * sqrt(s + 1);
      let o = far;
      // beside her, but nobody into the gap or on to the roof
      while (o > 0.5 && (noLand(g.f, g.safe.x + cos(w) * o, g.safe.z + sin(w) * o) || !clear(g.f, g.safe.x, g.safe.z, g.safe.x + cos(w) * o, g.safe.z + sin(w) * o))) o *= 0.7;
      a.st[i] = CHUTE;
      a.t[i] = -0.3 * r;
      a.sx[i] = g.safe.x + cos(w) * o;
      a.sz[i] = g.safe.z + sin(w) * o;
      a.vx[i] = p.vx * 0.4 + (dx / d) * 9;
      a.vz[i] = p.vz * 0.4 + (dz / d) * 9;
      a.vy[i] = 6 + 9 * g.rnd();
      a.spin[i] = 5 + 9 * g.rnd();
      continue;
    }
    // whoever hung over the wall jumps back to her side
    if (crack || !clear(g.f, p.x, p.z, a.x[i], a.z[i])) {
      a.yaw[i] = p.yaw;
      leap(g, i);
      continue;
    }
    a.st[i] = AIR;
    a.t[i] = 0;
    a.vx[i] = p.vx + (dx / d) * out + fx * on;
    a.vz[i] = p.vz + (dz / d) * out + fz * on;
    a.vy[i] = max(a.vy[i] * 0.3, 0) + (2.5 + 5 * g.rnd() + 6.5 * h * g.rnd() + 2.5 * lead) * k;
    a.spin[i] = (4 + 9 * g.rnd()) * (0.4 + h);
    a.yaw[i] = v > 1 ? p.yaw + (r - 0.5) * 0.7 : atan2(dz, dx);
  }
  g.fall = G * clamp(0.85 + 0.42 * (q.s - 0.8), 0.95, 1.9);
  // she keeps the swing, or the flock flies off without her
  g.glide = 0.6;
  g.gv = v;
  if (sail) {
    g.glide = 0;
    g.drop = g.sail;
    p.vx = (g.safe.x - p.x) / g.sail;
    p.vz = (g.safe.z - p.z) / g.sail;
    g.ev.push({ type: 'chute', n: b.n });
  }
  b.on = false;
  b.q = null;
  b.job = null;
  g.ev.push({ type: 'pour', n: b.n, kind: b.kind });
  b.n = 0;
  // let go inside the crack or over the gap
  g.p.stuck = 0;
}

export type Act = 'none' | 'charge' | 'strike' | 'fly' | 'baa';
/** What X does at this moment. The rules ask here and so does the tile on the screen: what it shows is what happens. A bull that stands
 *  still says baa, anywhere; the others only to those who have ears. With an arrow it is always the deed */
export const does = (g: Game, moving: boolean): Act =>
  !g.b.on ? 'none' : g.b.all && hookNear(g) ? 'strike' : !moving && g.rest >= GRACE && !g.b.alt && g.place.voice && (g.b.kind === BULL || ((wolvesNear(g) || !!ear(g)) && !hookNear(g))) ? 'baa' : (['charge', 'strike', 'fly'] as const)[g.b.kind];
/** so long after the last step it is still running: whoever lets go of an arrow and presses X means the charge */
export const GRACE = 0.5;
/** it would answer at once, or as soon as it stands */
export const free = (g: Game) => g.b.on && !g.b.deed && g.b.cool < WANT;
const WANT = 0.24;

export function shy(g: Game, what: What, why: Why, need = 0) {
  if (g.time < g.shyT) return;
  g.shyT = g.time + 1.3;
  const { b } = g;
  // the right beast is told what to press, not no
  if (b.on && b.alt < 0.6 && ((b.kind === BULL && why === 'shut') || (b.kind === CRANE && why === 'ground'))) why = 'x';
  else g.tries[what]++;
  // a hole with something in the middle that a long neck could reach
  if (why === 'ground' && onThin(g.f, g.p.x, g.p.z, 9 + (b.on ? 4 * (b.q?.s ?? 1) : 0)) && !riftAt(g.f, g.p.x, g.p.z, 12)) why = 'crust';
  if (why === 'ground' && g.hooks.some((h) => !h.done && hypot(h.x - g.p.x, h.z - g.p.z) < 24)) why = 'deep';
  const o = what === 'gate' ? g.f.gate : what === 'door' && why !== 'solid' ? doorAt(g.f, g.p.x, g.p.z) : null,
    s = b.on ? (b.kind === SNAKE ? b.q!.r * 2 : b.q!.s * 5) : 2;
  g.ev.push({ type: 'shy', what, why, need, x: o?.x ?? g.p.x + cos(g.p.yaw) * s, z: o?.z ?? g.p.z + sin(g.p.yaw) * s });
}
/** the thorny rock says no: too narrow is only said at the crack and only to those who do not fit */
function thorny(g: Game) {
  const { p, b } = g,
    q = rockAt(g.f, p.x, p.z)!;
  if (q.bare) return b.on && b.deed ? shy(g, 'rock', 'solid') : undefined;
  if (!q.way.length) return shy(g, 'rock', 'thorns');
  const // the nearer of its two mouths
    e = q.way[q.way.length - 2],
    m = !q.hollow && hypot(p.x - e.x, p.z - e.z) < hypot(p.x - q.way[1].x, p.z - q.way[1].z) ? e : q.way[1];
  if (hypot(p.x - m.x, p.z - m.z) > 13 + (b.on && b.kind !== SNAKE ? b.q!.s * 3 : 0) || (b.on && b.kind === SNAKE)) shy(g, 'rock', 'thorns');
  else shy(g, 'rock', b.on ? 'narrow' : 'one');
}

export function step(g: Game, inp: Input) {
  g.tick++;
  g.held = inp.hold;
  g.more = !!inp.more;
  // (a snake of two sizes is not made yet)
  if (inp.pick >= 0 && inp.pick < g.place.kinds && !(g.few && inp.pick === SNAKE)) {
    g.kind = inp.pick;
    g.all = false;
  }
  // (everybody is a bull as far as doors and wolves are concerned)
  if (inp.pick === ALL && g.crowd) {
    g.kind = BULL;
    g.all = true;
  }
  if (inp.deed) {
    g.want = WANT;
    if (!g.b.on && !(g.high && g.high.stage >= APART)) g.ev.push({ type: 'peep' });
  }
  if (!g.out) {
    g.inp.x = inp.x;
    g.inp.z = inp.z;
  }
  if (g.stop > 0) {
    g.stop--;
    return;
  }
  const dt = TICK,
    { a, b, p, f } = g;
  g.time += dt;
  if (g.high) {
    if (after(g, inp, dt)) return;
    inp = bound(g.high) ?? inp;
  }
  // pressed while it is still being built: then as soon as it stands
  if (g.want > 0 && !(b.on && b.t <= b.T * 0.8)) g.want -= dt;
  if (g.few) prepare(g);
  if (f.gale) f.gale.on = strong(g) < f.gale.need && !f.doors[f.gale.door].open;
  if (g.out > 0) inp = g.place.off ? off(g, dt) : leave(g, dt, inp.hold);
  if (g.road?.fell) inp = NONE;
  if (g.slope && !g.out) inp = hands(g, inp, dt);
  if (!inp.hold) g.spent = false;
  else if (g.spent || g.dizzy > 0) inp = { ...inp, hold: false };
  g.dizzy = max(0, g.dizzy - dt);
  if (g.drop > 0) {
    // under the parachute nobody steers
    g.drop -= dt;
    inp = NONE;
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    if (g.drop <= 0) {
      p.x = g.safe.x;
      p.z = g.safe.z;
      p.vx = p.vz = 0;
      // (and nothing of the flight is left)
      b.alt = b.altv = 0;
    }
  }
  g.rest = inp.x || inp.z ? 0 : g.rest + dt;
  // ---- Space ----
  if (inp.hold) {
    if (g.all) {
      if ((!b.on || (!b.all && b.alt < 0.2)) && allReady(g)) form(g, BULL, true);
    } else if ((!b.on || ((b.all || b.kind !== g.kind) && b.alt < 0.2)) && (!g.few || prepare(g))) form(g, g.kind);
  } else if (b.on) pour(g);
  // a bull does not fly
  if (b.on && b.kind === CRANE && g.kind === BULL && b.alt > 0 && !g.all) plunge(g);
  else b.over = -1;
  // those who came while it stood climb in: it grows before one's eyes
  g.grew += dt;
  if (b.on && !b.job && !g.few && b.t > b.T + 0.2 && !b.deed && b.alt <= 0 && b.cool <= 0 && b.say <= 0 && g.grew > 0.7) {
    let k = 0;
    for (let i = 0; i < a.n; i++) if (a.st[i] === COME && here(g, i)) k++;
    if (k) {
      for (let i = 0; i < a.n; i++) if (a.st[i] === COME && here(g, i)) join(g, i);
      g.grew = 0;
      form(g, b.kind, b.all);
      // most of them stay where they are: quicker than from the ground, and X waits a quarter of a second at the most
      b.T = b.all ? 0.6 : b.T * 0.6;
      g.ev.push({ type: 'grow', n: b.n, more: k });
    }
  }

  const il = hypot(inp.x, inp.z),
    mv = il > 0.1,
    ix = mv ? inp.x / il : 0,
    iz = mv ? inp.z / il : 0;
  if (b.on) beast(g, ix, iz, mv);
  else if (g.drop <= 0) {
    // ---- Dora on foot ----
    const k = 1 - Math.exp(-dt * (mv ? 26 : 20));
    g.glide = max(0, g.glide - dt);
    const go = RUN + max(0, g.gv - RUN) * smooth(g.glide / 0.6);
    p.vx += (ix * go - p.vx) * k;
    p.vz += (iz * go - p.vz) * k;
    const where = inRock(f, p.x, p.z);
    if (where === 1) {
      // the thorns do not like this: out at the nearer end
      const o = wayOut(f, p.x, p.z);
      p.vx = o.x * 30;
      p.vz = o.z * 30;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      shy(g, 'rock', 'one');
    } else {
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      const ox = p.x,
        oz = p.z;
      keep(f, p, 1.1, 9);
      if (blocked && mv) stuck(g, ox, oz, dt);
      else p.stuck = 0;
      g.heave = max(0, g.heave - dt);
      if (f.ledges.length) brink(g, ox - p.vx * dt, oz - p.vz * dt, dt);
      outside(g, dt);
    }
    if (mv) p.yaw += wrap(atan2(iz, ix) - p.yaw) * min(1, dt * 18);
  }
  if (g.drop <= 0 && b.alt < 0.5 && !inGap(f, p.x, p.z) && inRock(f, p.x, p.z) !== 1) {
    g.safe.x = p.x;
    g.safe.z = p.z;
  }
  if (g.lake) wide(g, dt);
  flock(g, dt);
  if (b.job) work(b);
  else if (b.on) seats(g, dt);
  wolves(g, dt);
  props(g, dt);
  if (g.toys.length) toys(g, dt);
  if (g.f.doors.some((o) => o.how === 'latch')) latch(g, dt);
  riders(g, dt, mv);
  if (g.hooks.length) hooks(g, dt);
  if (g.castle) castle(g, dt);
  else if (g.siege) siege(g, dt);
  if (g.lake) lake(g, dt);
  if (g.slope) slope(g, dt);
  if (g.high) high(g, dt);
  bells(g, dt);
  if (g.place.id) road(g, dt);
  answer(g);
  count(g);
  if (g.crowd) crowd(g, dt);
  // the seats for the next call, ahead of time
  if (!b.on && g.count > 3 && !g.few) seatsFor(g.kind, g.count);
}
/** On foot at a ledge: down it goes in one jump, up it nobody gets */
function brink(g: Game, ox: number, oz: number, dt: number) {
  const { p, f } = g,
    l = onSlope(f, p.x, p.z);
  if (l && above(l, ox, oz) <= 0.2) {
    // from below
    p.z += above(l, p.x, p.z) + 0.05;
    shy(g, 'ledge', 'steep');
  } else if (l) {
    if (!g.hop && !g.hopv) {
      g.hopv = 9;
      g.ev.push({ type: 'spill', x: p.x, z: p.z, i: level(f, p.x, p.z) });
    }
    p.vz = max(p.vz, 15);
    p.z += max(0, 15 * dt - (p.z - oz));
  }
  if (g.hop > 0 || g.hopv) {
    g.hopv -= G * dt;
    g.hop = max(0, g.hop + g.hopv * dt + ground(f, ox, oz) - ground(f, p.x, p.z));
    if (g.hop <= 0) g.hopv = 0;
  }
}
/** Out through the gate, all of them, and nobody steers: she runs ahead and waits outside until the last one is through */
function leave(g: Game, dt: number, hold: boolean): Input {
  const { a, p, f } = g,
    e = f.gate,
    was = g.out;
  g.out += dt;
  f.gate.pass = true;
  let left = 0;
  for (let i = 0; i < a.n; i++) if ((a.mine[i] || a.st[i] === COME || a.st[i] === LEAP) && (a.x[i] - e.x) * e.ux + (a.z[i] - e.z) * e.uz < 3) left++;
  if (was <= OUT && (g.out > OUT || (g.out > 3 && !left))) {
    g.out = max(g.out, OUT + dt);
    g.ev.push({ type: 'gate' });
  }
  const u = (p.x - e.x) * e.ux + (p.z - e.z) * e.uz,
    v = u > 4 ? 0 : clamp(((p.z - e.z) * e.ux - (p.x - e.x) * e.uz) * -0.6, -1.5, 1.5);
  // outside, beside the card, it may stand up once more and show its new hat: as a bull, which is all in the picture and has a brow for it
  if (g.out > OUT && !g.b.on) g.kind = BULL;
  return u < 34 ? { ...NONE, x: e.ux - v * e.uz, z: e.uz + v * e.ux } : { ...NONE, hold: g.out > OUT && hold };
}
/** at the latest then the card comes */
const OUT = 7;
/** she would rather stay: all of them jump back over the fence */
export function stay(g: Game) {
  const { a, p, f } = g;
  g.out = 0;
  f.gate.pass = false;
  p.x = f.gate.x - 24 * f.gate.ux;
  p.z = f.gate.z - 24 * f.gate.uz;
  p.vx = p.vz = 0;
  g.safe = { x: p.x, z: p.z };
  g.ax = p.x;
  g.az = p.z;
  if (g.place.off) {
    if (g.b.on) pour(g);
    for (let i = 0, k = 0; i < a.n; i++) {
      if (!a.mine[i]) continue;
      const w = k * 2.39996,
        d = 0.9 * sqrt(k++);
      a.st[i] = HERD;
      a.x[i] = p.x + cos(w) * d;
      a.z[i] = p.z + sin(w) * d;
      a.y[i] = a.vx[i] = a.vz[i] = 0;
      a.vy[i] = 6;
    }
    return;
  }
  for (let i = 0; i < a.n; i++)
    if ((a.mine[i] || a.tag[i]) && (a.x[i] - f.gate.x) * f.gate.ux + (a.z[i] - f.gate.z) * f.gate.uz > -3) {
      a.st[i] = HERD;
      leap(g, i);
    }
}
/** all of them lean on it: no beast can, a flock can, if there are enough */
function push(g: Game, i: number, dt: number) {
  const o = g.f.doors[i];
  if (o.bolt) return shy(g, 'door', 'bolt');
  if (o.how === 'solo') return shy(g, 'door', 'solo');
  if (g.b.on) return shy(g, 'door', 'push');
  if (g.count < o.need) return shy(g, 'door', 'few', o.need);
  // the great one takes longer
  o.lean += dt / (o.w > 12 ? 0.9 : 0.7);
  // he blows the time to it
  if (g.heave <= 0) {
    g.heave = 0.4;
    g.ev.push({ type: 'heave', x: o.x, z: o.z, left: max(0, 1 - o.lean) });
  }
  if (o.lean > 1) openDoor(g, i);
}
/** So far she is from the gate. A beast of 2,500 stands 21 away from it when its horns touch the wood: what counts is its head */
export function toGate(g: Game) {
  const { b, p } = g,
    { gate } = g.f,
    e = !b.on || !b.q || b.kind === SNAKE ? 0 : b.q.s * (b.kind === BULL ? 5.8 : 2.5);
  return min(hypot(p.x - gate.x, p.z - gate.z), hypot(p.x + cos(p.yaw) * e - gate.x, p.z + sin(p.yaw) * e - gate.z));
}
/** so long what happens when the gate opens is watched before anybody leaves: the tents fly off, the castle comes down */
export const watched = (g: Game) => g.done > (g.f.tents.length ? 3.4 : g.castle ? 6.4 : 1.5);
/** pushing against the shut gate */
const atGate = (g: Game) => blocked === 1 && !g.f.gate.open && (g.bells.length > 0 || g.f.gate.need > 0) && toGate(g) < 16;
/** Beyond the fence on the gate's side, and enough of them for the gate: then that was the way out, and the gate goes over as well */
function slipped(g: Game, x: number, z: number, dt: number) {
  const { gate } = g.f;
  if ((x - gate.x) * gate.ux + (z - gate.z) * gate.uz <= -1 || !(gate.open || (gate.need > 0 && gate.how === 'ram' && g.count >= takes(g, gate)))) return false;
  // (the gate has opened by itself a moment ago: she waits where she is until that has been seen)
  if (gate.open && !g.out && !watched(g)) return true;
  openGate(g);
  if (!g.out) {
    g.at = true;
    g.out = dt;
    g.ev.push({ type: 'leave' });
  }
  return true;
}
/** On foot through a hole in the fence. Beside the gate, and enough of them: then that was the way out. Anywhere else she turns round */
function outside(g: Game, dt: number) {
  const { f, p } = g,
    { gate } = f,
    ex = abs(p.x) - f.hx,
    ez = abs(p.z) - f.hz;
  if (!f.holes.length || gate.pass || max(ex, ez) < -0.5) return;
  if (slipped(g, p.x, p.z, dt)) return;
  if (ex > ez) p.x -= Math.sign(p.x) * 44 * dt;
  else p.z -= Math.sign(p.z) * 44 * dt;
  shy(g, 'gate', 'fence');
}
function stuck(g: Game, ox: number, oz: number, dt: number) {
  const { p, f } = g,
    nx = p.x - ox,
    nz = p.z - oz,
    l = hypot(nx, nz) || 1,
    into = -(p.vx * nx + p.vz * nz) / l;
  if (into < 4) return;
  p.stuck += dt;
  // running along a wall is no try
  if (p.stuck < 0.12) return;
  if (blocked === 2) {
    const o = f.doors[hitDoor];
    if (o.how === 'push') push(g, hitDoor, dt);
    else if (o.how === 'solo') shy(g, 'door', 'solo');
    else if (o.how === 'latch') shy(g, 'door', o.bolt ? 'bolt' : 'latch');
    else shy(g, 'door', o.how === 'roof' ? 'roof' : o.how === 'ear' ? 'ear' : 'shut');
  }
  // beside the gate in a palisade that goes over with it: that is pushing, too
  else if (blocked === 1 && hitWall?.fall && hitWall.of !== undefined && f.doors[hitWall.of]?.how === 'push' && !f.doors[hitWall.of].open) push(g, hitWall.of, dt);
  else if (atGate(g)) shy(g, 'gate', f.gate.how === 'roof' ? 'roof' : !f.gate.need ? 'bells' : f.gate.how === 'ear' && g.count >= f.gate.need ? 'ear' : 'few', f.gate.need && takes(g, f.gate));
  else if (blocked === 1 && roofed(g)) shy(g, 'door', 'roof');
  else if (blocked === 1 && inBarn(f, p.x, p.z, 9) && !inBarn(f, p.x, p.z)) shy(g, 'door', 'wall');
  else if (blocked === 4) shy(g, 'gap', 'ground');
  else if (blocked === 5) shy(g, 'ledge', into > 0 && p.vz < 0 ? 'steep' : 'jump');
  else if (blocked === 3) thorny(g);
}

// ---- the beast under the hand ----
const head = { x: 0, z: 0 };
function beast(g: Game, ix: number, iz: number, mv: boolean) {
  const { b, p, f } = g,
    dt = TICK,
    P = b.P,
    q = b.q!,
    old = b.t < b.T;
  // (down again: a bull with wings on its back)
  if (b.all && b.kind === CRANE && !b.deed) b.kind = BULL;
  if (!b.job) b.t += dt;
  b.cool -= dt;
  P.t = g.time;
  if (b.t > b.T) g.stood += dt;
  if (old && b.t >= b.T) {
    b.sqv = -6.5;
    g.ev.push({ type: 'stand', n: b.n, kind: b.kind });
  }
  const s = b.kind === SNAKE ? q.r * 0.75 : q.s,
    // a hill turns a little slower than a calf
    turn = (b.kind === BULL ? 9.5 : b.kind === SNAKE ? 6.2 : 11) / (0.75 + 0.25 * s);
  // while it is being built it goes at half speed: legs that stand are legs one sees
  let want = mv ? PACE[b.kind] * (0.55 + 0.45 * smooth(b.t / b.T)) : 0,
    ax = ix,
    az = iz;
  if (b.shrug > 0) want = 0;
  if (b.kind === SNAKE) {
    // near its crack it knows the way
    const o = slip(f, p.x, p.z, ix, iz, b.slip, q.r);
    b.slip = o ? o.to : 0;
    if (o && mv) {
      ax = o.x;
      az = o.z;
    }
  }
  // ---- X ----
  if (g.want > 0 && b.t > b.T * 0.8 && b.cool <= 0 && !b.deed) {
    if (does(g, mv) !== 'baa') {
      g.want = 0;
      b.deed = (b.all && hookNear(g) ? SNAKE : b.kind) + 1;
      b.dt = 0;
      b.struck = false;
      b.row = 0;
      b.catch = [];
      b.aim = mv ? atan2(iz, ix) : p.yaw;
      b.meant = b.kind === BULL ? meant(g, b.aim) : null;
      b.hook = b.deed === SNAKE + 1 ? hookNear(g, b.aim) ?? hookNear(g) : null;
      b.slide = 0;
      g.stats.deeds++;
      if (b.kind === CRANE && !roomy(g, b.aim)) shrug(g);
    } else {
      g.want = 0;
      b.say = 1;
      b.cool = 0.5;
      b.sqv = 3.2;
      b.face = listener(g);
      g.stats.bluffs++;
      g.ev.push({ type: 'baa', n: b.n, big: b.n >= BELIEVE });
      // nobody about: then the mountains answer
      if (!wolvesNear(g) && !ear(g, carries(g, b.n) + 4)) g.ev.push({ type: 'echo' });
    }
  }
  // X stays down, and an arrow too: up
  if (b.all && !b.deed && b.t > b.T && b.cool <= 0 && b.shrug <= 0 && wantsUp(g)) {
    b.aim = atan2(iz, ix);
    if (roomy(g, b.aim)) up(g);
    else shrug(g);
  }
  // let go of over a roof: through it
  if (b.all && b.kind === CRANE && !aloft(g)) drops(g);
  b.say = max(0, b.say - dt / 0.75);
  b.shrug = max(0, b.shrug - dt);
  let headT = 0,
    look = 0,
    pitch = 0,
    jaw = b.say > 0 ? sin(min(1, (1 - b.say) * 1.25) * PI) : 0,
    out = 0,
    fly = 0,
    air = false;
  if (b.say > 0) headT = b.say > 0.8 ? -0.45 : 0.35 * jaw;
  if (b.shrug > 0) headT = b.shrug > 0.35 ? -0.7 : 0.3;
  if (b.deed === SLAM) {
    b.dt += dt;
    want = 0;
    air = true;
    // belly first, all four legs out, and it looks down
    pitch = b.dt < 0.2 ? 0.25 : -0.12;
    headT = b.dt < 0.2 ? 0.4 : -0.5;
    jaw = 0.8;
    fly = 1;
    falling(g);
  } else if (b.deed) {
    b.dt += dt;
    const t = b.dt;
    if (b.deed === BULL + 1) {
      if (t < 0.15) {
        // it gathers itself: head up, weight back
        want = 0;
        pitch = 0.2;
        headT = 0.5;
        if (t + dt >= 0.15) {
          g.ev.push({ type: 'charge', n: b.n });
          g.stop = 3;
          b.sqv = 2.5;
        }
      } else if (t < (b.meant && !b.struck ? 1.35 : b.all && !b.struck && aloft(g) ? 0.5 : 0.9)) {
        want = 35;
        if (mv && !b.meant) b.aim += clamp(wrap(atan2(iz, ix) - b.aim), -2.4 * dt, 2.4 * dt);
        if (mv && !b.struck) b.meant = meant(g, atan2(iz, ix)) ?? b.meant;
        const o = b.meant;
        // drawn to what it is meant for, sooner the nearer it is
        if (o && !b.struck && hypot(o.x - p.x, o.z - p.z) > 5) b.aim += clamp(wrap(atan2(o.z - p.z, o.x - p.x) - b.aim), -5 * dt, 5 * dt);
        headT = -0.95;
        pitch = -0.1;
      } else if (b.all && aloft(g) && roomy(g, b.aim)) up(g);
      else {
        b.deed = 0;
        b.cool = 0.16;
        // past something: round it goes once, and looks as if that had been the plan
        if (!b.struck) {
          const o = passed(g);
          b.slide = o ? 0.62 : 0.3;
          b.spinTo = o ? (o < 0 ? -1 : 1) : 0;
          g.ev.push({ type: 'skid', x: p.x, z: p.z, i: o ? 1 : 0 });
        }
      }
      ax = cos(b.aim);
      az = sin(b.aim);
    } else if (b.deed === SNAKE + 1) {
      const h = b.hook,
        far = h ? hypot(h.x - p.x, h.z - p.z) : 0,
        // to the thing itself, and no further
        R = h ? min(strikes(g), max(2, far - q.r * 2)) : strikes(g);
      if (h) {
        ax = (h.x - p.x) / (far || 1);
        az = (h.z - p.z) / (far || 1);
        if (t >= 0.2 && !h.done) {
          h.done = true;
          g.stop = 3;
          g.ev.push({ type: 'hook', x: h.x, z: h.z, i: g.hooks.indexOf(h) });
        }
      }
      if (t < 0.13) {
        out = -q.r * 1.6 * smooth(t / 0.13);
        jaw = t / 0.13;
      } else if (t < 0.24) {
        out = -q.r * 1.6 + (R + q.r * 1.6) * smooth((t - 0.13) / 0.11);
        jaw = 1;
        if (!b.struck) {
          b.struck = true;
          g.ev.push({ type: 'strike', n: b.n });
        }
      } else if (t < 0.32) {
        out = R;
        jaw = 0.4;
      } else if (t < 0.62) out = R * (1 - smooth((t - 0.32) / 0.3));
      else {
        b.deed = 0;
        b.cool = 0.12;
      }
      want *= 0.25;
      // (a short neck, and a long bow)
      if (b.all) headT = -1.1 * smooth(t * 6) * (1 - smooth((t - 0.32) * 4));
      strike(g, out, t);
    } else {
      // one great beat, then it glides as long as there is no ground
      if (t < 0.12) {
        want *= 0.6;
        P.beat = 1;
        if (t + dt >= 0.12) {
          b.altv = 22 + 5 * s;
          b.sqv = 3;
          g.ev.push({ type: 'flap', n: b.n });
          shove(g, p.x, p.z, 5 * s + 4, 14, true);
        }
      } else {
        fly = 1;
        air = true;
      }
    }
  }
  // ---- moving ----
  let yaw = mv || b.deed ? atan2(az, ax) : b.say > 0.35 ? b.face : p.yaw,
    d = wrap(yaw - p.yaw);
  const yaw0 = p.yaw;
  const rate = turn * (b.deed === BULL + 1 ? 1.4 : b.deed && b.hook ? 4 : 1),
    dy = air ? 0 : clamp(d * 14, -rate, rate) * dt;
  p.yaw = wrap(p.yaw + dy);
  d = abs(wrap(yaw - p.yaw));
  // the snake goes where its head points, the others go where the hand says and turn as they go
  const sn = b.kind === SNAKE,
    // bull and snake go where the head points, never sideways
    nose = sn || b.kind === BULL,
    sp = want * (sn ? 0.55 + 0.45 * max(0, cos(d)) : 0.4 + 0.6 * max(0, cos(d))),
    tx = nose ? cos(p.yaw) * sp : ax * sp,
    tz = nose ? sin(p.yaw) * sp : az * sp,
    k = 1 - Math.exp(-dt * (want > 30 ? 16 : sn ? 18 : want ? 11 : 10)),
    ovx = p.vx,
    ovz = p.vz;
  if (b.deed === SLAM || (air && b.kind === BULL)) {
    // (falling has moved it)
  } else if (gone(g) >= 0) {
    glide(g, dt);
  } else if (air) {
    // (asked for early: to that roof it flies by itself)
    const hang = hovers(g),
      o = b.over < 0 ? hang : f.barns.find((q) => q.door === b.over)!,
      l = o ? hypot(o.x - p.x, o.z - p.z) || 1 : 1;
    if (o) wind(g, l < 4 ? 0 : (o.x - p.x) / l, l < 4 ? 0 : (o.z - p.z) / l, s);
    else wind(g, ix, iz, s);
    // over the one that is stuck it hangs in the air, and above its tail
    if (hang && b.over < 0) {
      const k = 1 - max(0.12, min(1, l / 14));
      p.x -= p.vx * dt * k;
      p.z -= p.vz * dt * k;
      b.alt += max(0, HANG * g.high!.foe.q.tall - b.alt) * min(1, dt * 3.4);
    }
  } else {
    p.vx += (tx - p.vx) * k;
    p.vz += (tz - p.vz) * k;
    p.x += p.vx * dt;
    p.z += p.vz * dt;
  }
  const r = sn ? q.r : min(3.4, 1.1 + 1.5 * s);
  let ox = p.x,
    oz = p.z;
  let hitW = 0;
  if (!air) {
    keep(f, p, r, b.kind);
    hitW = blocked;
    // a house is a house: round it goes the whole of it, not only its middle
    if (!sn) for (const q of f.blocks) aside(p, q, 2.7 * s);
  }
  if (!sn && !air) {
    // the head must not go through walls either; out of one it is drawn back, not thrown
    const e = b.kind === BULL ? 5.8 * s : 2.5 * s,
      first = hitW;
    head.x = p.x + cos(p.yaw) * e;
    head.z = p.z + sin(p.yaw) * e;
    const hx = head.x,
      hz = head.z;
    keep(f, head, 1.4, b.kind);
    const u = head.x - hx,
      w = head.z - hz,
      far = min(1, (b.deed ? 9 : 0.45) / (hypot(u, w) || 1));
    if (blocked && hypot(u, w) < e) {
      p.x += u * far;
      p.z += w * far;
      if (!first) {
        hitW = blocked;
        ox = p.x - u * far;
        oz = p.z - w * far;
      }
    }
  }
  // its head well out through a hole beside the gate: it does not tread on the spot there, it is out
  if (!sn && !air && f.holes.length && !f.gate.pass && b.t > b.T && max(abs(head.x) - f.hx, abs(head.z) - f.hz) > 3) slipped(g, head.x, head.z, dt);
  // what is knee-high to a bull does not stop it
  if (hitW === 1 && b.kind === BULL && b.t > b.T && crush(g, p.x + cos(p.yaw) * 5 * s, p.z + sin(p.yaw) * 5 * s)) hitW = 0;
  if (hitW) {
    if (b.deed === BULL + 1 && b.dt > 0.15 && !b.struck) smash(g, hitW, s);
    else if (mv && (!b.deed)) {
      const nx = p.x - ox,
        nz = p.z - oz;
      // a snake on its way in or out brushes past thorns: nothing to say, as long as it gets on
      if ((nx || nz) && !(sn && b.slip && hypot(nx, nz) > 2 * dt)) stuck(g, ox, oz, dt);
    }
  } else p.stuck = 0;
  if (sn) {
    crawl(b.tr, p.x, p.z);
    b.weave += hypot(p.vx, p.vz) * dt;
    if (hitW && mv && !b.slip) {
      // nose against a wall: it turns along it, and so never piles up behind its own head
      const nx = p.x - ox,
        nz = p.z - oz,
        l = hypot(nx, nz) || 1,
        side = -nz * ax + nx * az >= 0 ? 1 : -1;
      if (l > 1e-4) p.yaw += clamp(wrap(atan2((nx / l) * side, (-nz / l) * side) - p.yaw), -4 * dt, 4 * dt);
    }
    if (inRock(f, p.x, p.z) !== 1) loosen(b.tr, q.len, q.r, (w) => keepOut(f, w), (w) => inRock(f, w.x, w.z) === 1);
  }
  // ---- how it holds itself: springs, so that all of it swings ----
  const v = hypot(p.vx, p.vz),
    acc = ((p.vx - ovx) * cos(p.yaw) + (p.vz - ovz) * sin(p.yaw)) / dt,
    w = 13 / sqrt(max(0.5, s));
  P.go += (min(1, v / 9) * smooth((b.t / b.T) * 1.6 - 0.6) - P.go) * min(1, dt * 14);
  P.ph += (v * dt * 1.25) / (max(0.4, s) * (STRIDE[b.kind] || 1));
  b.rollv += (clamp(wrap(p.yaw - yaw0) / dt / rate, -1, 1) * -0.2 * min(1, v / 8) - P.roll) * w * w * dt - b.rollv * w * 0.7 * dt;
  P.roll += b.rollv * dt;
  b.pitv += (pitch + clamp(acc * 0.0011, -0.16, 0.16) - P.pitch) * w * w * dt - b.pitv * w * 0.75 * dt;
  P.pitch += b.pitv * dt;
  b.sqv += (1 - P.sq) * w * w * 2.2 * dt - b.sqv * w * 0.5 * dt;
  P.sq = clamp(P.sq + b.sqv * dt, 0.66, 1.35);
  P.head += (headT - P.head) * min(1, dt * 18);
  const veer = wrap(p.yaw - yaw0) / dt / rate;
  look = clamp(veer, -1, 1) * 0.8;
  // the bull turns its face to whoever watches: two horns say bull, one does not
  if (b.kind === BULL && !b.deed) {
    // walking away it looks back over its shoulder, or one would see a back with two arms
    if (abs(cos(p.yaw)) > 0.3) b.side = cos(p.yaw) > 0 ? 1 : -1;
    // (on the move only a little: it looks where it goes)
    const e = b.say > 0 ? 0 : 1 - 0.65 * min(1, v / 8);
    look = clamp(look + cos(p.yaw) * 0.72 * e, -1, 1) * (1 - max(0, -sin(p.yaw)) ** 2 * e) + max(0, -sin(p.yaw)) ** 2 * b.side * 1.75 * e;
  }
  // the snake going away looks round as well: a head from behind is a ball
  // (with something before it that a strike would get it looks at that, and stays so)
  const eyes = sn && !b.deed ? hookNear(g, p.yaw, 6) ?? lever(g) : null;
  if (eyes) look = clamp(wrap(atan2(eyes.z - p.z, eyes.x - p.x) - p.yaw), -1.2, 1.2);
  else if (sn && !b.deed && !b.slip) {
    if (abs(cos(p.yaw)) > 0.3) b.side = cos(p.yaw) > 0 ? 1 : -1;
    look += max(0, -sin(p.yaw)) ** 3 * b.side * 1.7;
    // and coming, it shows a little of its cheek and of the neck behind it
    look -= max(0, sin(p.yaw)) * b.side * 0.85;
  }
  // and so does the crane: its bill is what says bird
  if (b.kind === CRANE && !b.deed && !b.alt) {
    if (abs(cos(p.yaw)) > 0.3) b.side = cos(p.yaw) > 0 ? 1 : -1;
    look += max(0, -sin(p.yaw)) ** 3 * b.side * 0.75;
  }
  P.cant += ((b.kind === BULL && !b.deed ? cos(p.yaw) * -0.42 * (1 - 0.5 * min(1, v / 8)) : 0) - P.cant) * min(1, dt * 10);
  P.look += (look - P.look) * min(1, dt * 10);
  P.jaw += (jaw - P.jaw) * min(1, dt * 26);
  P.out = out;
  P.way = b.weave;
  P.fly += (fly - P.fly) * min(1, dt * 12);
  P.up += ((sn && b.slip ? 0.45 : 1) - P.up) * min(1, dt * 6);
  P.x = p.x;
  P.z = p.z;
  P.y = b.alt;
  // going away from the watcher bull and crane go a little askew, so that the head shows beside the back
  b.veer += ((!sn && !b.deed && !b.alt && !b.say ? max(0, -sin(p.yaw)) ** 3 * b.side * (b.kind === BULL ? 0.62 * (1 - 0.85 * min(1, v / 8)) : 0.8) : 0) - b.veer) * min(1, dt * 7);
  // in the wind it goes round like a leaf
  P.yaw = p.yaw + b.veer + (b.gust > 0 ? (0.8 - b.gust) * 15.7 : 0);
  if (b.slide > 0) {
    b.slide = max(0, b.slide - dt);
    if (b.spinTo) P.yaw += smooth(1 - b.slide / 0.62) * 2 * PI * b.spinTo;
    else P.yaw += sin((b.slide / 0.3) * PI) * 0.45 * b.side;
  }
  // what it runs against
  const reach = sn ? q.r + 0.6 : 2.6 * s + 0.8;
  if (v > 3)
    for (const o of g.props) {
      if (o.y > 3 + s * 4) continue;
      const e = b.deed === BULL + 1 ? 4.6 * s : 1.4 * s,
        dx = o.x - p.x - cos(p.yaw) * e,
        dz = o.z - p.z - sin(p.yaw) * e,
        l = hypot(dx, dz) || 1;
      if (l > reach + o.r) continue;
      const z = v * (b.deed === BULL + 1 ? 1.15 : 1.05);
      if (hypot(o.vx, o.vz) < z * 0.7) g.ev.push({ type: 'bump', x: o.x, z: o.z, v });
      o.vx = p.vx * 1.1 + (dx / l) * z * 0.4;
      o.vz = p.vz * 1.1 + (dz / l) * z * 0.4;
      o.vy = 4 + v * 0.32 * (0.6 + g.rnd() * 0.8);
      o.spin = (g.rnd() - 0.5) * v * 0.9;
      o.y = max(o.y, 0.02);
    }
}
/** it gives way: whoever was shut in behind it comes to her */
export function openDoor(g: Game, i: number) {
  const { f, a } = g,
    o = f.doors[i],
    b = f.barns.find((q) => q.door === i);
  o.hp = min(o.hp, 0);
  o.open = true;
  f.rev++;
  for (const w of f.walls) if (w.door === i || (w.fall && w.door < 0 && w.of === i)) w.on = false;
  // through the roof: then the four walls fall over as well
  if (o.how === 'roof' && b) for (const w of f.walls) if (w.barn && w.of === i) w.on = false;
  if (b) for (let k = 0; k < a.n; k++) if (a.st[k] === SHUT && inBarn({ barns: [b] } as Field, a.x[k], a.z[k])) freed(g, k);
  if (o.how === 'latch') g.ev.push({ type: 'latch', i });
  else g.ev.push({ type: 'break', x: o.x, z: o.z, left: 0, i });
  if (g.place.opens === i) openGate(g, true);
}
export function openGate(g: Game, quiet = false) {
  const { gate } = g.f;
  if (gate.open) return;
  gate.open = true;
  g.done = TICK;
  g.f.rev++;
  if (!quiet) g.ev.push({ type: 'break', x: gate.x, z: gate.z, left: 0, i: -1 });
  g.ev.push({ type: 'done' });
}
function smash(g: Game, what: number, s: number) {
  const { b, p, f, a } = g,
    x = p.x + cos(p.yaw) * 6 * s,
    z = p.z + sin(p.yaw) * 6 * s;
  let left: Door | null = null;
  b.struck = true;
  // (iron shoes: it has just gone through something. What stands behind that only stops it)
  // (and a gate that stands open is no wall: she is on her way out)
  if ((b.row > 0 && what !== 2 && !(what === 1 && atGate(g))) || (what === 1 && f.gate.open && toGate(g) < 11)) {
    b.deed = 0;
    b.cool = 0.16;
    b.sqv = -3;
    b.meant = null;
    p.vx *= 0.1;
    p.vz *= 0.1;
    return;
  }
  // beside the door it was meant for is the door
  if (what === 1 && b.meant && b.meant.i >= 0 && !f.doors[b.meant.i].open && hypot(b.meant.x - p.x, b.meant.z - p.z) < 8 * s + 7) return batter(g, b.meant.i, s, x, z);
  if (what === 2) return batter(g, hitDoor, s, x, z);
  if (what === 1 && atGate(g)) {
    const { need, how } = f.gate;
    if (need && (how === 'ram' || (how === 'push' && b.all)) && b.n >= takes(g, f.gate)) {
      // the way out
      openGate(g);
      g.stop = 7;
      b.sqv = -5;
      b.dt = min(b.dt, 0.55);
      again(g);
      return;
    }
    if (how === 'roof') shy(g, 'gate', 'roof');
    else if (how === 'ear') shy(g, 'gate', 'ear');
    else if (how === 'push') shy(g, 'gate', 'push');
    else if (need) shy(g, 'gate', 'few', takes(g, f.gate));
    else shy(g, 'gate', 'bells');
  }
  else if (what === 1) shy(g, 'door', roofed(g) ? 'roof' : inBarn(f, p.x, p.z, 9) && doorNear(g) < 30 ? 'wall' : 'solid');
  else if (what === 3) thorny(g);
  else if (what === 4) shy(g, 'gap', 'ground');
  else if (what === 5) shy(g, 'ledge', p.vz < 0 ? 'steep' : 'jump');
  thrown(g, what, left, x, z);
}
/** iron shoes: through that, and straight on for the next */
export function again(g: Game) {
  const { b } = g;
  if (!g.gear.shoes || ++b.row > 2) return;
  b.struck = false;
  b.dt = 0.2;
  b.meant = meant(g, b.aim);
}
/** beside something that has no door at all */
const roofed = (g: Game) => {
  const b = barnAt(g.f, g.p.x, g.p.z, 14);
  return !!b && g.f.doors[b.door].how === 'roof' && !g.f.doors[b.door].open;
};
const doorNear = (g: Game) => g.f.doors.reduce((d, o) => (o.open ? d : min(d, hypot(o.x - g.p.x, o.z - g.p.z))), 1e9);
/** a bull against a door */
function batter(g: Game, i: number, s: number, x: number, z: number) {
  const { b, f } = g,
    o = f.doors[i];
  // (so many at once need not take it apart to lean on it)
  if (o.how === 'push' && b.all && b.n >= o.need) o.hp = 0;
  else if (o.how !== 'ram') o.hp = max(1, o.hp);
  else if (o.need) o.hp = b.n >= takes(g, o) ? 0 : o.hp;
  else o.hp -= b.n;
  if (o.hp <= 0) {
    openDoor(g, i);
    g.stop = 7;
    b.sqv = -5;
    b.dt = 0.55;
    b.meant = null;
    again(g);
    return;
  }
  if (o.how === 'roof') shy(g, 'door', 'roof');
  else if (o.how === 'solo') shy(g, 'door', 'solo');
  else if (o.how === 'ear') shy(g, 'door', 'ear');
  else if (o.how === 'push') shy(g, 'door', 'push');
  else if (o.how === 'latch') shy(g, 'door', 'latch');
  else if (o.need) shy(g, 'door', 'few', takes(g, o));
  else g.tries.door++;
  thrown(g, 2, o, x, z);
}
/** back off what did not give; those in front lose their hold for a moment and climb up again */
export function thrown(g: Game, what: number, left: Door | null, x: number, z: number) {
  const { a, b, p } = g,
    q = b.q!,
    c = cos(p.yaw),
    e = sin(p.yaw),
    s = q.s;
  for (let k = 0; k < q.n; k++) {
    const i = b.who[k];
    if (i < 0 || (a.x[i] - p.x) * c + (a.z[i] - p.z) * e < 3.6 * s || g.rnd() > 0.4) continue;
    a.vx[i] += -c * 26 + (g.rnd() - 0.5) * 34;
    a.vz[i] += -e * 26 + (g.rnd() - 0.5) * 34;
    a.vy[i] += 16 + 22 * g.rnd();
  }
  g.stop = what === 4 ? 0 : 4;
  p.vx = -cos(p.yaw) * 20;
  p.vz = -sin(p.yaw) * 20;
  b.deed = 0;
  b.cool = 0.3;
  b.sqv = -7;
  b.meant = null;
  g.ev.push({ type: 'clang', x, z, left: left ? left.hp / left.max : 1 });
}
export interface Meant extends Spot {
  /** which door; -1 = the gate */ i: number;
}
/** The shut thing a charge that way is meant for. Nobody need aim at the middle of a door: it is as wide as it is and half a bull more on
 *  either side. The place is where the bull is to hit it */
export function meant(g: Game, aim: number, far = 44): Meant | null {
  const { p, f } = g,
    s = g.b.q?.s ?? 1,
    c = cos(aim),
    e = sin(aim);
  let d = far,
    o: Meant | null = null;
  const look = (x: number, z: number, yaw: number, w: number, i: number) => {
    const nx = cos(yaw),
      nz = sin(yaw),
      k = c * nx + e * nz,
      n = (x - p.x) * nx + (z - p.z) * nz;
    // along the wall is not at the door
    if (abs(k) < 0.3) return;
    const l = n / k;
    if (l < 0 || l > d) return;
    const v = (p.x + c * l - x) * -nz + (p.z + e * l - z) * nx;
    if (abs(v) > w + 1.5 + 3 * s) return;
    const u = clamp(v, -w * 0.5, w * 0.5),
      q = { x: x - nz * u, z: z + nx * u, i },
      side = n > 0 ? -1 : 1;
    // and nothing else in between
    if (!clear(f, p.x, p.z, q.x + nx * side * 3, q.z + nz * side * 3)) return;
    d = l;
    o = q;
  };
  f.doors.forEach((q, i) => q.open || q.how === 'roof' || look(q.x, q.z, q.yaw, q.w, i));
  const { gate: t } = f;
  if (!t.open && (t.need || g.bells.length)) look(t.x, t.z, atan2(t.uz, t.ux), 6, -1);
  const m = g.siege && inLine(g, aim, d);
  return m ? { x: m.x, z: m.z, i: -2 } : o;
}
/** which side something lies that the charge has just gone past (1 right, -1 left); 0 = there was nothing */
function passed(g: Game): number {
  const { p, f, b } = g,
    c = cos(b.aim),
    e = sin(b.aim);
  let d = 22,
    o = 0;
  const look = (x: number, z: number) => {
    const u = (x - p.x) * c + (z - p.z) * e,
      v = (z - p.z) * c - (x - p.x) * e,
      l = hypot(u, v);
    // (not what lies far ahead: that is still to come)
    if (u > 6 || l > d) return;
    d = l;
    o = v < 0 ? -1 : 1;
  };
  for (const q of f.doors) if (!q.open) look(q.x, q.z);
  for (const k of g.packs) for (const w of k.w) if (w.st === 'here') look(w.x, w.z);
  return o;
}
/** whoever it says baa to: the nearest wolf, the thing with ears; else straight on */
function listener(g: Game): number {
  const { p } = g;
  let d = 46,
    o: Spot | null = null;
  for (const k of g.packs)
    for (const w of k.w) {
      const l = hypot(w.x - p.x, w.z - p.z);
      if (w.st === 'here' && !w.stiff && l < d) {
        d = l;
        o = w;
      }
    }
  o ??= ear(g);
  return o ? atan2(o.z - p.z, o.x - p.x) : p.yaw;
}
/** a low fence in front of a bull: through it. Round it all there is one as well, and a pen may be low. true = it was one */
function crush(g: Game, x: number, z: number): boolean {
  const { f, a } = g,
    w = hitWall;
  if (w) {
    if (!w.low) return false;
    const b = f.barns.find((q) => f.doors[q.door].how === 'latch' && inBarn({ barns: [q] } as Field, (w.ax + w.bx) / 2, (w.az + w.bz) / 2, 2));
    if (!b) return false;
    const i = b.door;
    for (const q of f.walls) if (q.low && q.on && inBarn({ barns: [b] } as Field, (q.ax + q.bx) / 2, (q.az + q.bz) / 2, 2)) q.on = false;
    f.doors[i].open = true;
    f.rev++;
    for (let k = 0; k < a.n; k++) if (a.st[k] === SHUT && inBarn({ barns: [b] } as Field, a.x[k], a.z[k], 1)) freed(g, k);
    g.ev.push({ type: 'crush', x, z, i });
    return true;
  }
  const { hx, hz, gate } = f,
    ex = hx - abs(x),
    ez = hz - abs(z);
  // the gate is a gate
  if (min(ex, ez) > 6 || hypot(gate.x - x, gate.z - z) < 20) return false;
  const h = ex < ez ? { x: x < 0 ? -hx : hx, z: clamp(z, HOLE - hz, hz - HOLE) } : { x: clamp(x, HOLE - hx, hx - HOLE), z: z < 0 ? -hz : hz };
  if (f.holes.some((q) => hypot(q.x - h.x, q.z - h.z) < 4)) return false;
  f.holes.push(h);
  f.rev++;
  g.ev.push({ type: 'crush', x: h.x, z: h.z, i: -1 });
  return true;
}
/** everybody: as long as X and an arrow are down it stays up there; then it comes down */
/** so high, of the height of the other */
const HANG = 1.2;
const upFor = (g: Game, t: number) => (!g.b.all ? (g.b.over < 0 && !hovers(g) ? t : min(t, 0.6)) : aloft(g) ? min(t, 0.6) : max(t, 1.5));
function up(g: Game) {
  Object.assign(g.b, { kind: CRANE, deed: CRANE + 1, dt: 0, struck: false, meant: null, hook: null });
  g.want = 0;
}
const airOf = (g: Game): Air => ({ x: g.p.x, z: g.p.z, vx: g.p.vx, vz: g.p.vz, yaw: g.p.yaw, far: g.gear.wings ? 1.5 : 1, alt: g.b.alt, altv: g.b.altv, dt: upFor(g, g.b.dt - TICK), gust: g.b.gust, wx: g.b.wx, wz: g.b.wz });
function wind(g: Game, ix: number, iz: number, s: number) {
  const { b, p } = g,
    m = airOf(g),
    what = soar(g.f, m, s, ix, iz, TICK),
    t = b.dt;
  Object.assign(p, { x: m.x, z: m.z, vx: m.vx, vz: m.vz, yaw: m.yaw });
  Object.assign(b, { alt: m.alt, altv: m.altv, gust: m.gust, wx: m.wx, wz: m.wz });
  b.P.beat = m.gust > 0 ? sin(t * 40) : t < 0.42 ? 1 - 2.1 * smooth((t - 0.12) / 0.2) : t > 1.1 && noLand(g.f, m.x, m.z) ? sin(t * 13) * 0.7 : sin(t * 7) * 0.16 + 0.1;
  if (what === -1) {
    b.deed = 0;
    if (b.all) b.kind = BULL;
    b.gust = 0;
    b.cool = 0.15;
    b.sqv = -8;
    g.ev.push({ type: 'touch', n: b.n });
  } else if (what === -4) {
    g.stop = 2;
    b.sqv = -9;
    g.ev.push({ type: 'boing', x: p.x, z: p.z });
  } else if (what === -3) {
    g.stop = 3;
    b.sqv = -5;
    g.ev.push({ type: 'gale' });
  } else if (what === -2) {
    g.stop = 3;
    b.sqv = -5;
    g.ev.push({ type: 'gust' });
  }
}
/** where the bird comes down if the arrows stay as they are: the ring on the ground. null = nowhere yet */
/** (three ask for it in every picture) */
const known = new WeakMap<Game, { tick: number; o: Spot | null }>();
export function landing(g: Game): { x: number; z: number } | null {
  const k = known.get(g);
  if (k?.tick === g.tick) return k.o;
  const o = lands(g);
  known.set(g, { tick: g.tick, o });
  return o;
}
function lands(g: Game): Spot | null {
  const { b } = g;
  // (the beast that is stuck in the last place: there, and that before it flies)
  const q = g.high && b.on && b.kind === CRANE && sore(g.high);
  if (q && q.need === CRANE && (!b.alt || hovers(g) || hypot(q.x - g.p.x, q.z - g.p.z) < 24)) return { x: q.x, z: q.z };
  if (!b.on || b.deed !== CRANE + 1 || b.dt < 0.12) return null;
  // (on its way to a roof: there, and nowhere else)
  const o = b.over < 0 ? null : g.f.barns.find((q) => q.door === b.over);
  if (o) return { x: o.x, z: o.z };
  const m = airOf(g);
  m.dt = b.all ? 1.5 : b.dt;
  for (let i = 0; i < 420; i++) if (soar(g.f, m, b.q!.s, g.inp.x, g.inp.z, TICK) === -1) return noLand(g.f, m.x, m.z) ? null : { x: m.x, z: m.z };
  return null;
}
const near = (g: Game, i: number, s: { x: number; z: number }, r: number) =>
  hypot(g.a.x[i] - s.x, g.a.z[i] - s.z) < r;
/** the head shoots out: whatever it meets comes back with it */
function strike(g: Game, out: number, t: number) {
  const { a, b, p } = g,
    c = cos(p.yaw),
    s = sin(p.yaw),
    hx = p.x + c * (out + b.q!.r * 2),
    hz = p.z + s * (out + b.q!.r * 2),
    R = b.q!.r * 1.7 + 1;
  if (t > 0.13 && t < 0.34) {
    // teeth on a barn door: that only makes a noise
    const o = doorAt(g.f, hx, hz);
    if (o && g.time > g.shyT && hypot(o.x - hx, o.z - hz) < R + 4) {
      b.sqv = -4;
      g.stop = 2;
      g.ev.push({ type: 'clang', x: hx, z: hz, left: 1 });
      shy(g, 'door', 'shut');
    }
    for (let i = 0; i < a.n && b.catch.length < 9; i++)
      if (a.st[i] === WILD && near(g, i, { x: hx, z: hz }, R) && !b.catch.includes(i)) b.catch.push(i);
    for (const o of g.props)
      if (hypot(o.x - hx, o.z - hz) < R + 0.6 && o.y < 5) {
        o.vx = -c * 26 + (g.rnd() - 0.5) * 8;
        o.vz = -s * 26 + (g.rnd() - 0.5) * 8;
        o.vy = 11 + g.rnd() * 5;
        o.y = max(o.y, 0.02);
        o.spin = (g.rnd() - 0.5) * 20;
        g.ev.push({ type: 'bump', x: o.x, z: o.z, v: 24 });
      }
  }
  for (const i of b.catch) {
    a.x[i] = hx + (a.seed[i] - 0.5) * R;
    a.z[i] = hz + (((a.seed[i] * 7) % 1) - 0.5) * R;
    a.y[i] = 1.4 + a.seed[i];
    if (t > 0.56 && a.st[i] === WILD) freed(g, i);
  }
}

// ---- the sheep in it ----
export function seats(g: Game, dt: number) {
  const { a, b } = g,
    q = b.q!,
    { now, was, who } = b;
  was.set(now.subarray(0, q.n * 7));
  bones(b.M, q, b.P, b.tr);
  sit(now, q, b.M);
  settle(a, q, now, was, who, b.t, b.T, dt, b.P.go);
}
export const hypotTo = (g: Game, x: number, z: number) =>
  hypot(x - g.p.x, z - g.p.z);
