// Lend Me Your Thunder: what there is in a stage, and the ground it stands on. No DOM, no drawing, seeded.
import type { Line, Shape } from './thunder-shapes.js';
import { GAP, ISLES, type BeastKind, type Beat, type Isle, type LookId, type Sea, type PowerId, type Room, type WareId } from './thunder-world.js';

export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export type Kind = 'murk' | 'brute' | 'dud' | 'bead' | 'rod' | 'giant' | 'thief' | 'cub' | 'iron';
export type St = 'rise' | 'walk' | 'crouch' | 'leap' | 'struck' | 'dead';
/** anything the bolt can jump to */
export interface Ent {
  id: number;
  kind: Kind;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  r: number;
  /** what it adds to the number */ worth: number;
  st: St;
  t: number;
  stun: number;
  seed: number;
  face: number;
  walk: number;
  /** its place in the line, or -1 */ slot: number;
  hx: number;
  hz: number;
  /** held by the bolt: it cannot stir */ held: boolean;
  /** where it will come down */ tx: number;
  tz: number;
  /** a dud: how full, and still flying */ fat: number;
  fly: number;
  /** a bead: which limb, and how far up */ limb: number;
  up: number;
  shy: number;
  /** her light draws it here */ lure?: { x: number; z: number } | null;
  /** the thief: which way round it runs, and seconds until it can think again */ way?: number;
  again?: number;
}
export interface Link {
  e: Ent;
  /** the link before it: -1 is her own rod */ from: number;
  /** the number once the bolt is here */ sum: number;
  /** which way it is running when it gets here */ dx: number;
  dz: number;
  /** it got here by a leap: from the end of one line on to the next */ leap?: boolean;
}
/** where the bolt will go. What is charged of it is a promise: exactly that is thrown */
export interface Path {
  links: Link[];
  /** links that can still grow on */ tails: number[];
  /** how many of them the bolt has reached so far */ lit: number;
  part: number;
  /** how it was planned: how much it keeps its way, and when the goal draws it */ sw: number;
  pull: 0 | 1;
  /** the way she looked when it set out */ aim: number;
  /** seconds since it was last sent another way */ age: number;
  /** seconds to the next look ahead */ think?: number;
  /** what bolts out of the sky have added to the number */ plus: number;
}
export interface Hit {
  /** the link that touches it */ from: number;
  spot: Spot;
  /** all that is touched */ all: { from: number; spot: Spot }[];
  /** a chain of twice the number counts twice */ times: number;
}
/** a place on the ground from which the bolt climbs into the mast or the beast */
export interface Spot {
  id: number;
  x: number;
  y: number;
  z: number;
  live: boolean;
}
export interface Mark {
  x: number;
  z: number;
  r: number;
  t: number;
  d: number;
  kind: 'leap' | 'stamp' | 'sting' | 'peck' | 'coil' | 'bolt' | 'snap' | 'chain' | 'gaze' | 'surge';
  who?: number;
  /** it goes with this one */ on?: { x: number; z: number };
  done?: boolean;
}
export interface Throw {
  links: Link[];
  /** the places they were in when it was let go */ at: { x: number; y: number; z: number }[];
  n: number;
  hit: Hit | null;
  need: number;
  i: number;
  t: number;
  gap: number;
  end: number;
  hush: number;
  climb: number;
  x: number;
  z: number;
  shock: boolean;
  done: boolean;
  goalKey: string;
  /** a gap in the row, and nothing else, is why it went no further */ gapAt?: { x: number; z: number } | null;
}
export interface Beast {
  kind: BeastKind;
  st: 'far' | 'fight' | 'reel' | 'fall' | 'down';
  t: number;
  /** wounds so far */ i: number;
  x: number;
  z: number;
  spots: Spot[];
  /** the limb in the air, where from and where to */ limb: number;
  lt: number;
  ld: number;
  fx: number;
  fz: number;
  gx: number;
  gz: number;
  /** seconds to the next thing it does */ next: number;
  turn: number;
  look: number;
  /** the eel: how far round, and which way */ a: number;
  dir: number;
  /** jumps it takes from the ground to the top */ bones: number;
  /** the bell: where its three strings hang, from the middle of the floor */ feet: number[][];
  /** past its half: it does something else now */ turned: boolean;
  /** how far that change has come, 0 to 1 */ tt: number;
  /** what it has in hand for it */ seq: number;
  wx: number;
}
export interface Pool {
  x: number;
  z: number;
  r: number;
  hx: number;
  drift: number;
  /** where it is running to */ gx: number;
  gz: number;
}
export type Ev = { type: string; x?: number; y?: number; z?: number; n?: number; i?: number; [k: string]: unknown };
export interface Kit {
  wares: Partial<Record<WareId, number>>;
  powers: PowerId[];
  hard?: boolean;
  /** stages lost in a row here: the storm lets up a little */ ease?: number;
}
export interface Input {
  l?: boolean;
  r?: boolean;
  u?: boolean;
  d?: boolean;
  /** Space went down in this tick */ press?: boolean;
  held?: boolean;
  dash?: boolean;
}
export interface Player {
  x: number;
  z: number;
  vx: number;
  vz: number;
  face: number;
  hold: boolean;
  held: number;
  /** 0 none, 1 to 3: how much of the sky she has */ lit: number;
  /** let go before it came */ early: boolean;
  want: boolean;
  dash: number;
  dcd: number;
  dq: number;
  dx: number;
  dz: number;
  inv: number;
  flat: number;
  hp: number;
  kx: number;
  kz: number;
  /** a bolt that has come home */ free: boolean;
  /** how many she knocked over on her last ride: they go on top of the next chain */ spoils: number;
  /** seconds she has looked at another first one */ turn: number;
  /** riding along her own chain */ ride: { p: { x: number; z: number }[]; i: number } | null;
  /** in the water with the end of the bolt */ wet: boolean;
  /** seconds she has pushed on at the edge of a hole */ teeter: number;
  /** blows the rod still takes for her */ guard: number;
  /** how long she has been about the same spot, and where that is */ stay: number;
  sx: number;
  sz: number;
  /** nothing can hurt her: a big throw is being looked at */ calm: number;
  /** seconds after a dash with a bolt in which the chain still begins where it began: she has time to run back to it */ pin: number;
}
export interface Goal {
  need: number;
  /** what counts once, twice and three times. Only what this crowd can give stands here */ steps: number[];
  spots: Spot[];
  /** every one of them has to be touched */ all: boolean;
  /** or every one that is touched counts */ each?: boolean;
  /** how near counts as touched */ r: number;
  key: string;
}
export interface Mast {
  x: number;
  z: number;
  lit: boolean;
  t: number;
  hit: number;
  spot: Spot;
  /** somebody has gone off with its lamp */ bare: boolean;
}
/** the line in which a crowd stands */
export interface Form {
  shape: Shape;
  line: Line | null;
  pts: [number, number][];
  n: number;
  /** how far along the line each place is: there are breaks in it that only a bolt held long can jump */ at: number[];
  /** which line each place belongs to */ run: number[];
  t: number;
  /** its middle */ x: number;
  z: number;
  k: number;
  /** out over the water: these places are not kept on the floor */ sea: boolean;
  /** where the big ones stand on guard */ post?: { x: number; z: number }[];
  /** how far each place leans towards the goal, so that somebody always stands by it */ bend: { x: number; z: number }[];
}
/** the friend who wants to get across */
export interface Pal {
  x: number;
  z: number;
  /** the way is free: they are running */ run: boolean;
  /** how far along, 0 to 1, and how far they get this time */ u: number;
  far: number;
  from: [number, number];
  to: [number, number];
  spot: Spot;
}
/** the way of glass a bolt leaves on the water, and how far it has broken off behind her */
export interface Glass {
  p: { x: number; z: number }[];
  s: number[];
  /** since she stepped on it, and since it is there */ t: number;
  wait: number;
  gone: number;
  /** where the last piece broke off */ under: { x: number; z: number } | null;
}
/** a small beast that throws too */
export interface Cub {
  e: Ent;
  /** 'flee': beaten, it runs off over the edge and swims */ st: 'trot' | 'aim' | 'rest' | 'dizzy' | 'flee';
  t: number;
  tx: number;
  tz: number;
  /** what it is going to throw through */ path: Ent[];
}
/** the way she runs with the bolt in the dark, and who stands on it */
export interface Moth {
  way: { x: number; z: number }[];
  len: number;
  /** how far along the next one will stand */ at: number;
  line: Ent[];
  wait: number;
}
/** how the stone is tipped, and who stands where in the row at its low side */
export interface Tip {
  x: number;
  z: number;
  a: number;
  rank: number[];
}
/** a night on the boat. It sails by itself; the sea and what stands in it goes past */
export interface Sail {
  sea: Sea;
  /** how fast it goes, and how much sea has gone past */ v: number;
  way: number;
  /** which way the swell runs, and how high: it dies down before it turns */ dir: number;
  high: number;
  /** what stands in the sea in groups: where the next one is, and how many there have been */ at: number;
  n: number;
  /** the ship's own mast is iron: in the drowned town the bolt goes over it */ iron: Ent | null;
  /** the back of the Eel comes up here: seconds since, and how long it stands */ backs: { x: number; z: number; a: number; t: number; up: number }[];
  /** spouts: how far round the boat */ spouts: { a: number; t: number; r: number }[];
  /** seconds to the next blow or bolt */ next: number;
  /** buoys, steeples that burn already */ done: { x: number; z: number; t: number }[];
  /** something else that wants doing between two crowds */ ask: Ask | null;
  /** how many times that has been */ asked: number;
  /** whoever was picked up sits by the stern: on which side, and whether they had to swim */ aboard: { side: number; swam: boolean; t: number }[];
}
/** `save`: somebody on a roof, and she has to be at the rail when it goes by. `hush`: the Eel looks over the rail. `lamps`: the wind has
 *  blown the lanterns out, and a bolt has to be carried to each */
export interface Ask {
  kind: 'save' | 'hush' | 'lamps';
  /** seconds since it began */ t: number;
  /** left or right */ side: number;
  z: number;
  /** the lanterns that burn again */ lit: boolean[];
  /** it went well */ ok: boolean;
}
export interface Game {
  seed: number;
  R: () => number;
  stage: number;
  isle: number;
  L: Isle;
  fight: boolean;
  kit: Kit;
  tick: number;
  time: number;
  state: 'play' | 'win' | 'lose' | 'day' | 'over';
  st: number;
  stop: number;
  slow: number;
  slowTo: number;
  ts: number;
  ev: Ev[];
  nid: number;
  foes: Ent[];
  rod: Ent | null;
  beads: Ent[];
  /** those that were beaten, come to help */ giants: Ent[];
  p: Player;
  room: number;
  beat: number;
  /** which crowd stands there: the next one, or one that was skipped and is too good for that */ pick: number;
  /** the last one that has been shown or passed over */ seen: number;
  /** seconds since the crowd of this beat turned up; below 0 it is still to come */ beatT: number;
  masts: Mast[];
  /** her own bolt has just been in the picture: seconds in which nothing new begins under her */ lull: number;
  /** more of them, when one is not enough */ twins: Mast[];
  form: Form;
  pal: Pal | null;
  glass: Glass | null;
  cub: Cub | null;
  thief: Ent | null;
  moth: Moth | null;
  tip: Tip;
  sail: Sail | null;
  goal: Goal | null;
  path: Path;
  hit: Hit | null;
  throws: Throw[];
  marks: Mark[];
  pools: Pool[];
  holes: { x: number; z: number; r: number }[];
  b: Beast;
  biteT: number;
  /** more of them jump right after the first, and these are the places they go for */ volley: { x: number; z: number }[];
  /** the Storm has put out every light but hers */ shade: boolean;
  /** a blow of the beast is on its way: one of them jumps to where she would run from it */ pin: boolean;
  topT: number;
  /** throws at this crowd that did not reach the goal */ missed: number;
  /** what the last throw on a floor was worth beyond it: that goes ahead to the next */ ahead: number;
  /** nothing can hurt her before her first good throw */ safe: boolean;
  glow: { p: { x: number; z: number }[]; t: number } | null;
  near: string;
  won: number;
  stats: { throws: number; links: number; best: number; hurt: number; catches: number; tiny: number; first: number; big: number; wrong: number };
}
export const GOALR = 4.8,
  /** the eel is out at sea: it can be further off */ GOALE = 6.6,
  FIRST = 9,
  CATCH = 0.28,
  LV2 = 1.15,
  LV3 = 2.1,
  WALK = 7.8,
  HP = 3;
export const ARM = 0.3;
/** how far the bolt jumps. On a stone that tips it is short, and stays short: only those who have slid together stand near enough */
export const reachOf = (g: Game, lv = g.p.lit) => (beatOf(g).tilt ? 3.3 + 0.1 * lv : [4.4, 4.4, 5.2, 6][lv]) + ARM * (g.kit.wares.reach ?? 0) * (beatOf(g).tilt ? 0.4 : 1);
/** seconds she can hold a bolt before it goes by itself; the last WARN of them are seen and heard */
export const gripOf = (g: Game) => (beatOf(g).moth ? 9 : g.sail ? 6.4 : 4.6) + 1.2 * (g.kit.wares.grip ?? 0);
export const WARN = 1.2;
/** nothing new begins under her while her own bolt flies, and so long after it */
export const LULL = 0.6;
/** the head of the Eel, or a leg that comes down: its ring is there so long before it is, and counts from then on */
export const COMING = { eel: 1.5, leg: 0.6 };
/** how far the next place of a beast has opened, 0 to 1; 1 is open */
export const opened = (g: Game) => {
  const b = g.b;
  return !g.fight || b.limb < 0 || (b.kind !== 'eel' && b.kind !== 'elk' && b.kind !== 'heron') ? 1 : clamp(1 - (b.ld - b.lt) / (b.kind === 'eel' ? COMING.eel : COMING.leg), 0, 1);
};
/** Leap: how much further than a jump it goes */
export const LEAP = 4.6;
export const goalR = (g: Game) => (g.fight && g.L.id === 'eel' ? GOALE : (g.goal?.r ?? GOALR));
/** the last throw of all goes through the beasts, and up */
export const finale = (g: Game) => g.stage === 9 && g.beat === roomOf(g).beats.length - 1;
export const has = (g: Game, id: PowerId) => g.kit.powers.includes(id);

// ---------------------------------------------------------------- the ground
export const roomOf = (g: Game, i = g.room): Room => (g.sail && !i ? g.L.boat! : i > 2 ? g.L.fight : g.L.rooms[i]);
/** the swell: how high the water stands here, -1 to 1 */
export const swell = (g: Game, x: number) => (g.sail?.sea === 'swell' ? g.sail.high * Math.sin(0.27 * g.sail.dir * x - g.time * 2.05) : 0);
/** in a trough only the tips of their ears look out, and no bolt finds them. One that is held stays up */
export const under = (g: Game, e: Ent) => g.sail?.sea === 'swell' && !e.held && e.kind === 'murk' && swell(g, e.x) < -0.12;
export const zOf = (i: number) => -i * GAP;
/** 0 in the middle of a room, 1 at its edge */
export const edge = (g: Game, i: number, x: number, z: number, m = 0) => {
  const o = roomOf(g, i),
    u = Math.abs(x - o.x) / (o.w - m),
    v = Math.abs(z - zOf(i)) / (o.d - m);
  return Math.pow(u * u * u + v * v * v, 1 / 3);
};
/** the bridge from room i to the next: x of its middle at height z */
export const bridgeX = (g: Game, i: number, z: number) => {
  const a = roomOf(g, i),
    b = roomOf(g, i + 1),
    za = zOf(i) - a.d,
    zb = zOf(i + 1) + b.d,
    u = clamp((za - z) / (za - zb), 0, 1),
    s = u * u * (3 - 2 * u);
  return a.x + (b.x - a.x) * s;
};
export const BRIDGE = 2.6,
  /** half as wide as the glass is */ GLASS = 1.7;
/** keep something on the floor of room i */
export function keepIn(g: Game, o: { x: number; z: number }, i: number, m: number) {
  const k = edge(g, i, o.x, o.z, m);
  if (k > 1) {
    const q = roomOf(g, i);
    o.x = q.x + (o.x - q.x) / k;
    o.z = zOf(i) + (o.z - zOf(i)) / k;
  }
}
/** keep her on the floor, or on the bridge if it is up */
export function keepHer(g: Game) {
  const p = g.p,
    i = g.room,
    open = !g.fight && g.masts[i]?.lit && !g.sail,
    G = g.glass;
  if (G) {
    // along her own chain, over the water
    if (edge(g, i, p.x, p.z, 0.7) <= 1 || edge(g, i + 1, p.x, p.z, 0.7) <= 1) return;
    let b = 1e9,
      q = G.p[0];
    for (const o of G.p) {
      const e = dist(o, p);
      if (e < b) ((b = e), (q = o));
    }
    if (b > GLASS) {
      p.x = q.x + ((p.x - q.x) / b) * GLASS;
      p.z = q.z + ((p.z - q.z) / b) * GLASS;
    }
    return;
  }
  if (open) {
    const a = zOf(i) - roomOf(g, i).d + 1.6,
      b = zOf(i + 1) + roomOf(g, i + 1).d - 3.4;
    if (p.z < a && p.z > b - 0.01) {
      const c = bridgeX(g, i, p.z);
      // in the middle of the stones, not on their edge
      p.x = clamp(p.x, c - 1.1, c + 1.1);
      return;
    }
    // the way on to the bridge
    if (p.z < a + 1.2 && p.z >= a && Math.abs(p.x - bridgeX(g, i, p.z)) < BRIDGE) return;
  }
  keepIn(g, p, i, 0.7);
}
/** how far a dash takes her */
export const DASH = 5.1;
/** so many seconds nothing can hurt her yet: what would come down on her before that is not drawn at all. A dash is no part of it */
export const spared = (g: Game) => Math.max(g.p.calm, g.p.inv > 0.3 ? g.p.inv : 0);
/** with the rod up her eyes are on the chain. So nothing new comes down on her then unless a dash, one of the eight, still takes her clear
 *  of all that is marked, and on to the floor. True if this one may be marked there */
export function fair(g: Game, x: number, z: number, r: number) {
  const p = g.p;
  if (!p.hold || p.flat > 0) return true;
  const pink = [{ x, z, r }, ...g.marks.filter((m) => m.kind !== 'bolt' && m.kind !== 'gaze' && m.kind !== 'surge')],
    in_ = (q: { x: number; z: number }, more: number) => pink.some((m) => dist(m, q) < m.r + more);
  if (!in_(p, 0.2)) return true;
  for (let k = 0; k < 8; k++) {
    const q = { x: p.x + Math.cos((k * Math.PI) / 4) * DASH, z: p.z + Math.sin((k * Math.PI) / 4) * DASH };
    keepIn(g, q, g.room, 0.7);
    if (dist(q, p) > 2.4 && !in_(q, 0.25) && !g.holes.some((h) => dist(h, q) < h.r + 0.4)) return true;
  }
  return false;
}
export const poolAt = (g: Game, x: number, z: number) => g.pools.findIndex((q) => Math.hypot(q.x - x, q.z - z) < q.r);
export const beatOf = (g: Game): Beat => roomOf(g).beats[Math.min(g.pick, roomOf(g).beats.length - 1)];
export function needOf(g: Game, n: number) {
  const k = (g.kit.hard ? 1.25 : 1) * (1 - 0.09 * Math.min(3, g.kit.ease ?? 0)) * (beatOf(g).shape === 'spiral' || beatOf(g).shape === 'loose' || beatOf(g).shape === 'snake' || g.sail ? 1 : g.L.ask);
  return Math.max(3, Math.round(n * k));
}
export const ent = (g: Game, kind: Kind, x: number, z: number, o: Partial<Ent> = {}): Ent => ({
  id: g.nid++,
  kind,
  x,
  y: 0.8,
  z,
  vx: 0,
  vz: 0,
  r: kind === 'giant' ? 2.6 : kind === 'cub' ? 1.5 : kind === 'iron' ? 0.9 : kind === 'brute' || kind === 'thief' ? 1.25 : kind === 'dud' ? 1.1 : 0.62,
  worth: kind === 'giant' ? 10 : kind === 'brute' || kind === 'cub' || kind === 'thief' ? 3 : kind === 'dud' ? 0 : 1,
  st: 'rise',
  t: 0,
  stun: 0,
  seed: g.R(),
  face: Math.PI / 2,
  walk: 0,
  slot: -1,
  hx: x,
  hz: z,
  held: false,
  tx: 0,
  tz: 0,
  fat: 0,
  fly: 0,
  limb: -1,
  up: 0,
  shy: 0,
  ...o,
});
export type { LookId };
export { ISLES };
