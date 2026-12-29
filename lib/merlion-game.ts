// Merlion on Leave: the rules. Seventy tonnes of statue that hops the tick you press, one jet of water that lands where you
// point, and about five hundred toys that tumble, float, right themselves and go home. Fixed 60 ticks a second, seeded, no DOM.
// The world is in lib/merlion-boards.ts, the words in lib/merlion-lines.ts, the drawing in lib/merlion-scene.ts.
import { BOARDS, BUSTOP, CUB, SPLOSH, DOMES, FLYER, LAWN, LORRY, MBS, NAP, NEST, PHOTO, PITCH, PITS, PLINTH, QUEUE, ROOF, STUCK, TABLES, TUBS, WOK, pathLen, rng, type Board, type BoardId, type Kind, type Role, type Solid } from './merlion-boards.js';
import { BARKS, FEATS, STORY, VOICED, type Line, type Who } from './merlion-lines.js';
export const TPS = 60, DT = 1 / 60, SAVE_KEY = 'merlion-v1';
/** one hop: ticks in the air, ticks on the ground before the next, its length and height. 26 ticks is one beat of the music */
export const AIR = 22, GROUND = 5, HOP = 6.6, HOP_H = 3.1, BODY_R = 2.7;
/** the mouth, in the statue's own frame (from the model, without its pedestal) */
export const MOUTH = { up: 5.95, out: 2.95 };
export const RANGE = 52, WG = 70, WATER_Y = -0.75, TANK_T = 14 * TPS;
/** ticks of puffed cheeks before the water comes */
export const PUFF = 5;
export type V3 = [number, number, number];
export type Ray = [number, number, number, number, number, number];
/** mx, mz: where to hop (screen right, screen down). ray: from the camera through the pointer; null aims by facing */
export interface Input { mx: number; mz: number; jet: boolean; ray: Ray | null }
export const NONE: Input = { mx: 0, mz: 0, jet: false, ray: null };
export const GO = 0, HOME = 1, LOOSE = 2, FLOAT = 3, RIGHT = 4, BACK = 5, POSE = 6, FALL = 7;
export interface Toy {
  i: number; k: Kind; role: Role | null; col: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; yaw: number; vyaw: number; tilt: number; vt: number; tax: number;
  st: number; t: number; hx: number; hy: number; hz: number; hyaw: number; path: number; s: number; dir: 1 | -1; lane: number; roam: number; tx: number; tz: number; wait: number; v: number;
  wet: number; umb: boolean; /** not on the board at present */ off: boolean; /** the line of the form it belongs to, and whether its part is done */ job: string; done: boolean; sq: number; lift: number; held: number; air: number; chute: number; alarm: number; dirt: number; cheer: number; n: number;
}
/** m: how hard it is to push. r: its size as a circle. h: how tall. v: how fast it goes home */
export const KIT: Record<Kind, { m: number; r: number; h: number; v: number; bounce: number }> = {
  car: { m: 1, r: 1.15, h: 1.1, v: 7, bounce: 0.3 }, bus: { m: 2, r: 1.9, h: 2, v: 6, bounce: 0.22 }, person: { m: 0.38, r: 0.4, h: 1, v: 4.6, bounce: 0.35 }, otter: { m: 0.36, r: 0.45, h: 0.5, v: 7, bounce: 0.4 },
  bike: { m: 0.5, r: 0.5, h: 0.9, v: 6, bounce: 0.2 }, durian: { m: 0.36, r: 0.42, h: 0.8, v: 6, bounce: 0.45 }, cone: { m: 0.32, r: 0.35, h: 0.7, v: 6, bounce: 0.4 }, ball: { m: 0.4, r: 0.75, h: 1.4, v: 6, bounce: 0.72 },
  duck: { m: 1.5, r: 2.5, h: 4, v: 5, bounce: 0.6 }, boat: { m: 1.6, r: 1.7, h: 1.4, v: 4, bounce: 0.3 }, parasol: { m: 0.42, r: 0.8, h: 2, v: 6, bounce: 0.3 }, stool: { m: 0.26, r: 0.3, h: 0.5, v: 6, bounce: 0.4 },
  table: { m: 0.7, r: 0.9, h: 1, v: 6, bounce: 0.2 }, tissue: { m: 0.3, r: 0.6, h: 0.6, v: 6, bounce: 0.4 }, nut: { m: 0.34, r: 0.4, h: 0.8, v: 6, bounce: 0.45 }, lid: { m: 1.1, r: 2.1, h: 1.2, v: 5, bounce: 0.25 },
  tent: { m: 0.8, r: 1.3, h: 1.4, v: 6, bounce: 0.35 }, bin: { m: 0.45, r: 0.4, h: 0.9, v: 6, bounce: 0.3 },
};
/** how long the ones that must not overlap are */
const LONG: Partial<Record<Kind, number>> = { car: 2.6, bus: 5.4, boat: 4.4, duck: 5 };
export const living = (k: Kind) => k === 'person' || k === 'otter', vehicle = (k: Kind) => k === 'car' || k === 'bus', afloat = (k: Kind) => k === 'duck' || k === 'boat';
export interface Slug { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; seq: number; /** sent at something that wants water: nothing in between stops it */ sure: boolean; /** sent at this one toy (-1: none), or at this spot: it goes past everybody standing in between */ own: number; to: V3 | null; /** over the roofs */ over: boolean }
export interface Hit { x: number; y: number; z: number; on: 'ground' | 'water' | 'toy' | 'solid' | 'flyer' | 'pool' | 'fire' | 'puff' | 'splat'; nx: number; nz: number }
export interface Ring { x: number; z: number; r: number; max: number; p: number; wet: boolean; bike: boolean }
export interface Splat { x: number; y: number; z: number; nx: number; ny: number; nz: number; hp: number; dome: number; r: number }
export interface Puff { x: number; y: number; z: number; r: number; /** its place in the cloud, and its size there */ ox: number; oy: number; oz: number; r0: number; hp: number; on: boolean; pop: number; hot: number }
/** a spark on its way from one pit to the next */
export interface Ember { from: number; to: number; t: number; x: number; y: number; z: number }
/** something the water is wanted on: aim assist snaps to it, the scene marks it, the bots play by it */
export interface Target { kind: 'splat' | 'flyer' | 'pool' | 'fire' | 'puff' | 'peek' | 'mouth' | 'ember' | 'thing' | 'spot' | 'tub'; i: number; p: V3; r: number; lob?: boolean; /** only for aiming without a pointer */ soft?: boolean }
export interface Aim { /** the toy under the pointer, when nothing is wanted */ own: number; p: V3; lob: boolean; lock: '' | Target['kind'] | 'toy'; toy: number; short: boolean; i: number }
export type Ev =
  | { t: 'hop'; big: boolean; wet: boolean } | { t: 'thump'; x: number; z: number; p: number; wet: boolean } | { t: 'jet'; on: boolean } | { t: 'dry' } | { t: 'hm' } | { t: 'cub'; in: boolean } | { t: 'look' } | { t: 'teeter' } | { t: 'tip' } | { t: 'cart'; on: boolean } | { t: 'tag' } | { t: 'tap'; on: boolean } | { t: 'spotted' } | { t: 'phew' } | { t: 'gulp'; full: boolean } | { t: 'boing'; k: Kind; v: number }
  | { t: 'plop'; k: Kind; x: number; z: number } | { t: 'umb' } | { t: 'honk'; bus: boolean } | { t: 'alarm' } | { t: 'birds'; n: number; x: number; z: number } | { t: 'clean'; i: number } | { t: 'splat'; i: number; left: number } | { t: 'poop' }
  | { t: 'done'; id: GoalId } | { t: 'goal'; id: GoalId } | { t: 'feat'; id: string } | { t: 'say'; who: Who; text: string } | { t: 'ring' } | { t: 'flash'; i: number } | { t: 'yay'; n: number } | { t: 'eek' } | { t: 'topple' } | { t: 'squash'; k: Kind }
  | { t: 'fire'; i: number } | { t: 'out'; i: number } | { t: 'pop'; i: number; left: number } | { t: 'sneeze' } | { t: 'poof'; x: number } | { t: 'rain' } | { t: 'rainbow' } | { t: 'bowland' } | { t: 'overflow' } | { t: 'flip' } | { t: 'flick'; i: number } | { t: 'count'; n: number } | { t: 'nut'; i: number; ape: boolean } | { t: 'snap' } | { t: 'tub'; i: number; over: boolean } | { t: 'load'; i: number; n: number } | { t: 'kick' } | { t: 'save' } | { t: 'wheel'; k: 'off' | 'land' | 'bump' | 'home' } | { t: 'ember'; hit: boolean } | { t: 'oil'; wet: boolean } | { t: 'clang' } | { t: 'slide'; i: number } | { t: 'quack' } | { t: 'inhale' } | { t: 'blow' } | { t: 'cough' } | { t: 'grow' } | { t: 'found' } | { t: 'puff' } | { t: 'bump'; id: string } | { t: 'board'; id: BoardId } | { t: 'stamp'; stop: number } | { t: 'leap' } | { t: 'whee' } | { t: 'score' };
export type GoalId = 'hop' | 'umb' | 'bus' | 'class' | 'wed' | 'domes' | 'cub' | 'chope' | 'bikes' | 'durian' | 'photo' | 'pool' | 'goal' | 'cross' | 'flyer' | 'drink' | 'fire' | 'oil' | 'nuts' | 'slide' | 'tubs' | 'hide' | 'duck' | 'haze' | 'bow';
/** what the jet or the tail is for in a job: no two jobs in a row may be the same */
export type Use = 'hop' | 'sweep' | 'carry' | 'beat' | 'rinse' | 'lift' | 'knock' | 'block' | 'measure' | 'tap' | 'bounce' | 'pose' | 'fill' | 'push' | 'spin' | 'drink' | 'douse' | 'shake' | 'paint' | 'wave' | 'freeze' | 'lead' | 'chase' | 'watch';
export interface Goal { id: GoalId; use: Use; /** the form's line */ form: string; /** what to do, on screen */ do: string; /** how, said once under the feet until it works */ tip: string }
export const STOPS: { board: BoardId; title: string; sub: string; goals: Goal[] }[] = [
  { board: 'bay', title: 'Marina Bay', sub: 'Things I have been looking at since 1972', goals: [
    { id: 'hop', use: 'hop', form: 'Get off this plinth', do: 'Hop off the plinth', tip: '' }, { id: 'umb', use: 'sweep', form: 'Test the water (sorry ah)', do: 'Spray the tourists', tip: '' },
    { id: 'bus', use: 'carry', form: 'Catch a bus', do: 'Carry the aunties’ bus to their lawn', tip: 'Hold the water on the bus to lift it. Move it to the ring, then let go' }, { id: 'class', use: 'beat', form: 'Morning exercise', do: 'Hop where Auntie Mei says', tip: 'Follow the class' }, { id: 'wed', use: 'lift', form: 'Attend a wedding', do: 'Lift the couple onto the Fullerton’s roof', tip: 'Hold the water under one, point at the roof, let go' },
    { id: 'chope', use: 'tap', form: 'Find a seat at Lau Pa Sat', do: 'Flick the tissue packets off the tables', tip: 'A quick squirt is enough' }, { id: 'domes', use: 'rinse', form: 'Wash the bird mess off the Esplanade', do: 'Hose the bird mess off the domes', tip: '' }, { id: 'cub', use: 'lead', form: 'Take the small one out', do: 'Hop the cub into the puddles', tip: 'It hops the way you hop, one beat later' }, { id: 'bikes', use: 'knock', form: 'Tidy up the shared bikes', do: 'Push over the first bike', tip: '' }, { id: 'durian', use: 'bounce', form: 'Help with the durians', do: 'Bounce the durians into the lorry', tip: 'Land behind them and they jump the other way' }, { id: 'photo', use: 'pose', form: 'One photo (only one)', do: 'Stand still for a photo', tip: '' },
    { id: 'pool', use: 'fill', form: 'Top up the pool at MBS', do: 'Fill the rooftop pool from down here', tip: 'Point at the roof and hold' }, { id: 'goal', use: 'push', form: 'Football (any side)', do: 'Hose the ball into a goal', tip: 'Water pushes the ball. Stand behind it' }, { id: 'cross', use: 'block', form: 'Direct some traffic', do: 'Stand on the crossing so the otters can cross', tip: 'Cars stop for a Merlion' },
    { id: 'flyer', use: 'spin', form: 'See the Flyer go fast', do: 'Push the big wheel round at its rim', tip: 'The rim turns easily. The middle does not' } ] },
  { board: 'coast', title: 'East Coast Park', sub: 'Sea, satay, no photographs please', goals: [
    { id: 'drink', use: 'drink', form: 'Drink the sea (some of it)', do: 'Hop into the sea to fill up', tip: '' }, { id: 'fire', use: 'douse', form: 'Barbecue, but less on fire', do: 'Put out the barbecue pits', tip: 'Shoot the sparks down before they land' },
    { id: 'oil', use: 'carry', form: 'Find the satay uncle', do: 'Drop the big lid on the oil fire', tip: 'Not water! Lift the lid, carry it over the fire, let go' }, { id: 'nuts', use: 'shake', form: 'Coconuts for everybody', do: 'Shake the marked palms with a big landing', tip: 'Land beside a palm. No water needed' }, { id: 'slide', use: 'paint', form: 'Take the otters to the beach', do: 'Wet a slide from the otters to the sea', tip: 'Paint a wet path down to the water. Otters slide on anything wet' }, { id: 'tubs', use: 'measure', form: 'Paddling pools, not too full', do: 'Fill each tub up to its line', tip: 'Let go when the water reaches the red line' }, { id: 'hide', use: 'freeze', form: 'Do not meet the boss', do: 'Sneak past Officer Lim to the jetty', tip: 'Hop while he looks away. Stand still when he turns round' },
    { id: 'duck', use: 'wave', form: 'Bring back the big duck', do: 'Make waves to push the duck ashore', tip: 'Hop into the sea behind the duck. Big splash, big wave' } ] },
  { board: 'bay', title: 'The Haze', sub: 'Somebody is sitting on Marina Bay', goals: [ { id: 'haze', use: 'chase', form: 'Ask the Haze to leave', do: 'Hose holes in the Haze', tip: '' }, { id: 'bow', use: 'watch', form: 'One rainbow', do: 'Mind the rainbow', tip: '' } ] },
];
export type Phase = 'plinth' | 'play' | 'stamp' | 'leap' | 'drop' | 'end';
const PI = Math.PI, clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v), wrap = (a: number) => a - Math.round(a / (2 * PI)) * 2 * PI;
export const FLYER_FAST = 2.4, HAZE_N = 58, NEED: Partial<Record<GoalId, number>> = { umb: 8, class: 8, wed: 2, chope: 8, durian: 8, cross: 6, tubs: 3, goal: 3, fire: 4, nuts: 4, slide: 7 };
/** what Auntie Mei calls, in order: right, left, down and up the lawn, as far as it goes and back */
export const CALLS: [number, number, string][] = [[1, 0, 'Right!'], [-1, 0, 'Left!'], [-1, 0, 'Left again!'], [0, -1, 'Up!'], [1, 0, 'Right!'], [0, 1, 'Down!'], [0, 1, 'Down again!'], [0, -1, 'And UP!']];
/** where the rim takes the water best: low on the left, where the wheel is on its way up */
export const RIM: V3 = [FLYER.x - 13.2, FLYER.hub - 8.2, FLYER.z];
/** where the jetty begins: past Officer Lim */
/** how he turns round, in order: he looks; he wants to see it spout; he pretends to look away; he comes right up */
export const TURNS = ['look', 'fountain', 'close', 'fake', 'look', 'fountain', 'fake'] as const;
/** where the trolley takes it back to at the furthest, and how long each turn of the tap lasts */
const POSTS = [-40, -16, 6, 26], TAPS = [100, 80, 70, 60, 120, 60];
export const SAFE = { x: 46, z: 9, r: 5.4 };
/** where the Haze hides, and the bits of it that stick out */
export const HIDES: { x: number; y: number; z: number; k: number; peeks: V3[]; say: string }[] = [
  { x: 52, y: 15, z: -47, k: 0.4, peeks: [[31.5, 21, -41], [72, 17, -41], [52, 31.5, -42]], say: 'hide0' }, { x: -45, y: 4, z: -53, k: 0.34, peeks: [[-61, 8, -46], [-31.5, 9.5, -46], [-45, 14, -46]], say: 'hide1' }, { x: 11, y: 16.5, z: -45, k: 0.4, peeks: [[1, 25, -42], [21, 24, -42], [11, 8, -42]], say: 'hide2' },
];
/** the stop between the two boards, for Free Leave */
export const PAD: Record<BoardId, { x: number; z: number; to: BoardId; name: string }> = { bay: { x: 70, z: -8, to: 'coast', name: 'East Coast Park' }, coast: { x: -68, z: 7, to: 'bay', name: 'Marina Bay' } };

export class MerlionGame {
  t = 0; phase: Phase = 'plinth'; pt = 0; stop = 0; goal = 0; free: boolean; board!: Board; ev: Ev[] = []; private r: () => number;
  m = { x: 0, y: 0, z: 0, px: 0, py: 0, pz: 0, dx: 0, dz: 1, air: 0, land: 99, y0: 0, face: 0, wet: false, spout: 0, hops: 0, idle: 0, big: false, bump: 0, on: true, buf: 0, tank: 1, drink: 0, /** which way the arrows last pointed it, for aiming without a pointer */ dir: 0, /** cheeks filling, 0..PUFF */ puff: 0 };
  aim: Aim = { own: -1, p: [0, 0, 0], lob: false, lock: '', toy: -1, short: false, i: -1 }; aiming = false; private keep: { kind: string; i: number } | null = null;
  slugs: Slug[] = []; hits: Hit[] = []; private seq = 0; rings: Ring[] = []; toys: Toy[] = []; trees: { gone: number; birds: number }[] = [];
  /** the wet streets: how wet each cell is, 0 to 1 */
  wetN = { w: 0, h: 0, cell: 1.6, x0: 0, z0: 0 }; wet!: Float32Array; hold = -1; private anchor: V3 = [0, 0, 0]; private holdY = 0;
  splats: Splat[] = []; flyer = { w: 0.12, a: 0, best: 0 }; pool = { level: 0, over: 0 }; fires: { f: number; hp: number; done: boolean; t: number; hot: number }[] = []; embers: Ember[] = []; oil = { on: 0, f: 0, wet: 0, lid: false };
  /** the wheel's own leave: 0 at home, else ticks since it hopped off its legs */
  roll = { t: 0, x: FLYER.x, y: FLYER.hub, z: FLYER.z, up: 0 };
  /** a cloud: the satay smoke, then the Haze. The puffs keep their places in it, `k` is its size */
  cloud = { x: 0, y: 0, z: 0, k: 1, tx: 0, ty: 0, tz: 0, tk: 1, v: 0.03 }; smoke: Puff[] = []; haze: Puff[] = []; peeks: Puff[] = []; hazeOn = 0; hazeMood: 'none' | 'grump' | 'tickle' | 'hide' | 'inhale' | 'blow' | 'cough' | 'sneeze' | 'cry' | 'happy' = 'none'; gust = 0; raining = 0; bow = 0; /** where it is in the fight */ hz = 0; private hide = 0; private bt = 0; mouthHp = 0; private coughs = 0; private grew = 0;
  /** the present job's own count */
  /** the toy that is Enzo, while he is off having a go; -1 when he is on the head */
  enzo = -1; job = { n: 0, k: 0, t: 0 }; private trail: number[] = []; private side = -1; nuts: number[] = []; tubs: { x: number; z: number; k: number; level: number; quiet: number; done: boolean }[] = []; private go: BoardId | null = null; private gust0 = false;
  tank = false; feats: Record<string, number> = {}; got: string[] = []; stats = { toys: 0, hops: 0, water: 0, ticks: 0 }; plinth: 0 | 1 | 2 = 0;
  line: { who: Who; text: string; left: number; /** the toy that is speaking, or -1 */ at: number } | null = null; private said = new Set<string>(); private queue: Line[] = []; private barkAt = 0; private called = 0; private sayGap = 0;
  private head!: Int32Array; private next!: Int32Array; private gw = 0; private gh = 0; private spouted = 0; freeze = 0;

  constructor(seed = 1, free = false, got: string[] = [], after = false) { this.r = rng(seed); this.free = free; this.after = free && after; this.m.dir = 0.75; this.got = got.slice(); this.load('bay'); if (free) this.phase = this.after ? 'play' : 'plinth'; }
  /** the leave has been finished once: the rainbow is up, the Haze is a small smiling cloud, and Officer Lim is on the plinth */
  after = false;
  /** go on hopping from where the ending left off, with nothing put back */
  stay() { this.free = this.after = true; this.queue = []; this.line = null; this.tank = false; this.raining = 0; for (const t of this.toys) t.off = false; this.settle(); this.setPhase('play'); }
  private settle() { this.plinth = 2; this.splats = []; this.pool.level = 1; this.bow = Math.max(this.bow, 461); if (!this.haze.length) this.summon(); for (const p of this.haze) { p.on = false; p.pop = 99; } const C = this.cloud; C.tx = -14; C.ty = 30; C.tz = -30; C.tk = 0.6; this.hazeOn = 0; this.hazeMood = 'happy'; this.hz = 5; if (this.t < 5) { C.x = C.tx; C.y = C.ty; C.z = C.tz; C.k = C.tk; } }

  // ---- the board ----
  load(id: BoardId) {
    const b = (this.board = BOARDS(id)), r = this.r; this.toys = []; this.slugs = []; this.rings = []; this.hits = []; this.hold = -1; this.keep = null;
    const N = this.wetN; N.x0 = b.bounds.x0; N.z0 = b.bounds.z0; N.w = Math.ceil((b.bounds.x1 - b.bounds.x0) / N.cell); N.h = Math.ceil((b.bounds.z1 - b.bounds.z0) / N.cell); this.wet = new Float32Array(N.w * N.h);
    this.gw = Math.ceil((b.bounds.x1 - b.bounds.x0) / 4) + 1; this.gh = Math.ceil((b.bounds.z1 - b.bounds.z0) / 4) + 1; this.head = new Int32Array(this.gw * this.gh);
    b.spawns.forEach((s, i) => {
      const p = s.path === undefined ? -1 : s.path, dir = s.dir ?? 1, road = p >= 0 && b.paths[p].kind === 'road';
      const t: Toy = { i, k: s.k, role: s.role ?? null, col: s.col ?? Math.floor(r() * 9), x: s.x, y: s.y ?? 0, z: s.z, vx: 0, vy: 0, vz: 0, yaw: s.yaw ?? r() * 6.28, vyaw: 0, tilt: 0, vt: 0, tax: 0, st: p >= 0 ? GO : afloat(s.k) ? FLOAT : HOME, t: 0, hx: s.x, hy: s.y ?? 0, hz: s.z, hyaw: s.yaw ?? 0, path: p, s: s.s ?? 0, dir,
        lane: road ? 1.55 : s.k === 'person' ? 0.6 : 0, roam: s.roam ?? 0, tx: s.x, tz: s.z, wait: Math.floor(r() * 200), v: 0, wet: 0, umb: false, off: !!s.off && !this.free && this.stop < 2, job: s.job ?? '', done: false, sq: 0, lift: 0, held: 0, air: 0, chute: 0, alarm: 0, dirt: vehicle(s.k) && r() < 0.5 ? 1 : 0, cheer: 0, n: 0 };
      if (p >= 0) { this.along(t, true); t.hx = t.x; t.hz = t.z; } if (s.k === 'duck') t.y = WATER_Y; if (s.role === 'sleeper') { t.tilt = 1.5; t.tax = 0; } this.toys.push(t);
    });
    const bk = this.toys.filter((t) => t.k === 'bike'); this.row = [bk[0].i, bk[bk.length - 1].i]; this.eye = null;
    this.next = new Int32Array(this.toys.length); this.trees = b.trees.map((t) => ({ gone: 0, birds: t.birds }));
    this.fires = b.pits.map(() => ({ f: 0, hp: 1, done: false, t: 0, hot: 0 })); this.embers = []; this.oil = { on: 0, f: 0, wet: 0, lid: false }; this.roll = { t: 0, x: FLYER.x, y: FLYER.hub, z: FLYER.z, up: 0 }; this.smoke = []; this.haze = []; this.peeks = []; this.tubs = id === 'coast' ? TUBS.map((t) => ({ ...t, level: 0, quiet: 0, done: false })) : []; this.hazeOn = 0; this.hazeMood = 'none'; this.job = { n: 0, k: 0, t: 0 }; this.pool = { level: 0, over: 0 }; this.flyer = { w: 0.12, a: this.flyer.a, best: 0 }; this.splats = []; this.plinth = this.stop === 2 ? 2 : 0;
    if (id === 'bay' && this.free) { if (this.after) this.settle(); else this.mess(); }
    const m = this.m; m.x = m.px = b.start.x; m.z = m.pz = b.start.z; m.y = m.py = id === 'bay' && this.stop === 0 ? PLINTH.h : 0; m.face = m.dir = b.start.face; m.on = id === 'bay' && this.stop === 0; m.air = 0; m.land = 99; m.wet = false; if (id === 'bay' && this.after) { m.x = m.px = PLINTH.x + 9; m.z = m.pz = PLINTH.z + 5; m.y = m.py = 0; m.on = false; }
    this.ev.push({ t: 'board', id });
  }
  private splatAt(dome: number, a: number, e: number, hp = 1): Splat { const D = DOMES[dome], c = Math.cos(e), nx = Math.cos(a) * c, nz = Math.sin(a) * c, ny = Math.sin(e); return { x: D.x + nx * D.rx * 0.96, y: ny * D.ry * 0.97, z: D.z + nz * D.rz * 0.96, nx, ny, nz, hp, dome, r: 1.5 + this.r() * 0.8 }; }
  private mess(n = 9) { this.splats = []; for (let d = 0; d < 2; d++) for (let i = 0; i < n; i++) this.splats.push(this.splatAt(d, 0.4 + (i * 2.35) / (n - 1) + (this.r() - 0.5) * 0.16, [0.36, 0.82, 1.12][i % 3] + this.r() * 0.12)); }

  // ---- helpers ----
  get goals() { return STOPS[this.stop].goals; }
  get now(): Goal | null { return this.free ? null : this.goals[this.goal] ?? null; }
  /** is the point under water, on this board */
  sea(x: number, z: number) { return this.board.water(x, z) > 0; }
  wetAt(x: number, z: number) { const N = this.wetN, i = Math.floor((x - N.x0) / N.cell), j = Math.floor((z - N.z0) / N.cell); return i < 0 || j < 0 || i >= N.w || j >= N.h ? 0 : this.wet[j * N.w + i]; }
  private soak(x: number, z: number, rad: number, v: number) { const N = this.wetN, n = Math.ceil(rad / N.cell), ci = Math.floor((x - N.x0) / N.cell), cj = Math.floor((z - N.z0) / N.cell); for (let j = Math.max(0, cj - n); j <= Math.min(N.h - 1, cj + n); j++) for (let i = Math.max(0, ci - n); i <= Math.min(N.w - 1, ci + n); i++) { const d = Math.hypot(N.x0 + (i + 0.5) * N.cell - x, N.z0 + (j + 0.5) * N.cell - z); if (d < rad) { const k = j * N.w + i; this.wet[k] = Math.min(1, this.wet[k] + v * (1 - d / rad)); } } }
  /** how high the floor is under a point that is at height y */
  floor(x: number, z: number, y: number) { let f = this.sea(x, z) ? WATER_Y : 0; for (const s of this.board.solids) { if (s.kind === 'dome' || y < s.y1 - 0.7) continue; if (s.kind === 'box' ? Math.abs(x - s.x) < s.rx && Math.abs(z - s.z) < s.rz : Math.hypot(x - s.x, z - s.z) < s.rx) f = Math.max(f, s.y1); } return f; }
  /** push a circle out of the solids; returns the solid it met */
  private shove(o: { x: number; z: number }, y: number, h: number, rad: number): Solid | null {
    let met: Solid | null = null;
    for (const s of this.board.solids) {
      if (y >= s.y1 - 0.6 || y + h <= s.y0) continue;
      if (s.kind === 'box') { const dx = o.x - s.x, dz = o.z - s.z, ox = s.rx + rad - Math.abs(dx), oz = s.rz + rad - Math.abs(dz); if (ox <= 0 || oz <= 0) continue; met = s; if (ox < oz) o.x += dx < 0 ? -ox : ox; else o.z += dz < 0 ? -oz : oz; }
      else { const k = s.kind === 'dome' ? Math.sqrt(Math.max(0, 1 - (Math.max(0, y) / s.y1) ** 2)) : 1, rx = s.rx * k + rad, rz = s.rz * k + rad, dx = (o.x - s.x) / rx, dz = (o.z - s.z) / rz, d = Math.hypot(dx, dz); if (d >= 1) continue; met = s; const q = d < 1e-4 ? 1 : 1 / d; o.x = s.x + (d < 1e-4 ? 0 : dx * q * rx); o.z = s.z + (d < 1e-4 ? rz : dz * q * rz); }
    }
    return met;
  }
  mouth(): V3 { const m = this.m; return [m.x + Math.sin(m.face) * MOUTH.out, m.y + MOUTH.up, m.z + Math.cos(m.face) * MOUTH.out]; }
  say(key: string) { for (const l of STORY[key] ?? []) this.queue.push(l); }
  /** a passing remark: only about things close by, only when nobody is speaking, and never the same one twice */
  bark(key: string, x = this.m.x, z = this.m.z) { if (this.t < this.barkAt || this.line || this.queue.length || this.gust0 || Math.hypot(x - this.m.x, z - this.m.z) > 32) return; const L = (BARKS[key] ?? []).filter((l) => !this.said.has(l[1])); if (!L.length) return; const l = L[Math.floor(this.r() * L.length)]; this.said.add(l[1]); this.barkAt = this.t + 8 * TPS; this.queue.push(l); }
  /** the toy who says it: the nearest of its kind */
  private speaker(who: Who): number { const role: Role[] = who === 'uncle' ? ['uncle'] : who === 'auntie' ? ['coach', 'auntie'] : who === 'cat' ? ['sleeper'] : who === 'officer' ? ['officer'] : who === 'tourist' ? ['tourist', 'walker', 'camper'] : []; let b = -1, d = Infinity; for (const t of this.toys) if (!t.off && t.role && role.includes(t.role)) { const q = Math.hypot(t.x - this.m.x, t.z - this.m.z) - (t.role === 'coach' || t.col === 9 ? 60 : 0); if (q < d) { d = q; b = t.i; } } return b; }
  feat(id: string, n = 1, max = false) { const F = FEATS.find((f) => f.id === id)!, had = this.feats[id] ?? 0, v = max ? Math.max(had, n) : had + n; this.feats[id] = v; if (had < F.need && v >= F.need && !this.got.includes(id)) { this.got.push(id); this.ev.push({ t: 'feat', id }); } }
  private near(x: number, z: number, rad: number, f: (t: Toy, d: number) => void) {
    const b = this.board.bounds, i0 = clamp(Math.floor((x - rad - b.x0) / 4), 0, this.gw - 1), i1 = clamp(Math.floor((x + rad - b.x0) / 4), 0, this.gw - 1), j0 = clamp(Math.floor((z - rad - b.z0) / 4), 0, this.gh - 1), j1 = clamp(Math.floor((z + rad - b.z0) / 4), 0, this.gh - 1);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (let k = this.head[j * this.gw + i]; k >= 0; k = this.next[k]) { const t = this.toys[k], d = Math.hypot(t.x - x, t.z - z); if (d < rad) f(t, d); }
  }
  private grid() { const b = this.board.bounds; this.head.fill(-1); for (const t of this.toys) { if (t.off) continue; const c = clamp(Math.floor((t.z - b.z0) / 4), 0, this.gh - 1) * this.gw + clamp(Math.floor((t.x - b.x0) / 4), 0, this.gw - 1); this.next[t.i] = this.head[c]; this.head[c] = t.i; } }

  // ---- one tick ----
  step(inp: Input): Ev[] {
    this.ev = []; this.hits = []; this.t++; this.pt++; const m = this.m; m.px = m.x; m.py = m.y; m.pz = m.z;
    this.talk(); if (this.freeze > 0) { this.freeze--; return this.ev; }
    if (this.phase === 'play' || this.phase === 'plinth') this.stats.ticks++;
    this.grid(); this.move(inp); this.water(inp); this.ringsStep(); for (const t of this.toys) if (!t.off) this.toy(t); this.apart(); this.world(); this.story();
    return this.ev;
  }
  private talk() {
    if (this.line) { if (--this.line.left <= 0) { this.line = null; this.sayGap = 14; } } else if (this.sayGap > 0) this.sayGap--;
    else if (this.queue.length) { const [who, text] = this.queue.shift()!; this.line = { who, text, left: Math.max(64 + text.length * 2.3, (VOICED[text]?.[1] ?? 0) * 60 + 6), at: this.speaker(who) }; this.ev.push({ t: 'say', who, text }); }
  }
  private setPhase(p: Phase) { this.phase = p; this.pt = 0; }

  // ---- hopping ----
  private move(inp: Input) {
    const m = this.m; if (this.now?.id === 'hide' && this.lim.st === 6) inp = NONE; if (this.phase === 'end') { const dx = PLINTH.x + 8 - m.x, dz = PLINTH.z + 1 - m.z, d = Math.hypot(dx, dz); inp = d > 4 && this.pt > 40 && this.pt < 900 ? { mx: dx / d, mz: dz / d, jet: false, ray: null } : NONE; } const mag = Math.hypot(inp.mx, inp.mz), can = this.phase === 'play' || this.phase === 'plinth' || this.phase === 'end'; let ux = 0, uz = 0; const push = can && mag > 0.25; if (push) { ux = inp.mx / mag; uz = inp.mz / mag; }
    if (this.phase === 'leap') { m.y += 0.6 + this.pt * 0.09; return; }
    if (this.phase === 'drop') { const T = 62, k = Math.min(1, this.pt / T); m.y = 74 * (1 - k * k); if (k >= 1) { m.y = 0; m.land = 0; m.big = true; this.thump(3.4); this.freeze = 7; this.setPhase('play'); this.arrive(); } return; }
    m.bump = Math.max(0, m.bump - 1);
    // the ground first, so a hop is already moving on the tick its key goes down
    if (!m.air) {
      m.land++; if (!m.on) { const sea = this.board.water(m.x, m.z) > 1; m.wet = sea; if (!m.air) m.y = sea ? -2.2 + Math.sin(this.t * 0.07) * 0.18 : 0; }
      if ((push || m.buf > 4) && (m.land >= GROUND || m.on)) {
        if (push) { m.dx = ux; m.dz = uz; } m.buf = 0; m.air = 1; this.from = [m.x, m.z]; m.y0 = m.y; m.hops++; m.idle = 0; this.ev.push({ t: 'hop', big: m.on, wet: m.wet });
        if (m.on) { m.big = true; if (this.phase === 'plinth') { this.setPhase('play'); if (!this.free) this.say('off'); } }
      } else m.idle++;
    }
    if (m.air > 0) {
      // in the air: the arrows still steer, at once; letting go finishes the hop
      if (push) { m.dx = ux; m.dz = uz; m.buf = 8; } else if (m.buf > 0) m.buf--;
      m.air++; const p = (m.air - 1) / AIR, len = HOP / AIR; m.x += m.dx * len; m.z += m.dz * len; const w = this.board.walk; m.x = clamp(m.x, w.x0, w.x1); m.z = clamp(m.z, w.z0, w.z1);
      const met = this.shove(m, 0, 10, BODY_R); if (met && !m.bump) { m.bump = 24; this.ev.push({ t: 'bump', id: met.id }); }
      const sea = this.board.water(m.x, m.z) > 1, fl = sea ? -2.2 : 0, H = m.big ? 5.5 : HOP_H; m.y = m.y0 + (fl - m.y0) * p + (p < 0.42 ? H * (1 - (1 - p / 0.42) ** 2) : H * (1 - ((p - 0.42) / 0.58) ** 2.5));
      if (m.air > AIR) { if (this.now?.id === 'cub') { const X = m.x - this.from[0], Z = m.z - this.from[1], ok = Math.hypot(X, Z) > 3; this.cub.q.push([ok ? X : m.dx * HOP, ok ? Z : m.dz * HOP, 5]); } m.air = 0; m.land = 0; m.y = fl; m.wet = sea; m.on = false; this.thump(m.big ? 2 : 1); if (m.big) this.freeze = 5; m.big = false; if (sea) this.feat('swim'); this.stats.hops++; if (this.feats.swim === 8) this.bark('swim'); }
    }
    if (push) m.dir = Math.atan2(m.dx, m.dz); if (inp.jet) m.idle = 0;
    // the Haze blows: the whole statue slides back, though it can still hop against it
    if (this.hazeMood === 'blow' && m.z < this.board.walk.z1 - 2) { m.z += m.air ? 0.1 : 0.17; this.shove(m, 0, 10, BODY_R); m.wet = !m.air && this.board.water(m.x, m.z) > 1; if (!m.air) m.y = m.wet ? -2.2 : 0; }
    if (m.wet && m.tank < 1 && this.tank) { m.tank = Math.min(1, m.tank + 1 / 75); if (m.drink++ % 15 === 0) this.ev.push({ t: 'gulp', full: m.tank > 0.9 }); } else m.drink = 0;
    if (!this.aiming && m.air) this.turn(Math.atan2(m.dx, m.dz), 0.34);
  }
  private turn(to: number, k: number) { const m = this.m, d = wrap(to - m.face); m.face = wrap(m.face + clamp(d, -k, k)); }
  private thump(p: number) {
    const m = this.m, g = this.phase === 'play' ? this.now?.id : undefined; this.rings.push({ x: m.x, z: m.z, r: 1, max: 15 + 13 * p, p, wet: m.wet, bike: false }); if (this.rings.length > 8) this.rings.shift(); this.ev.push({ t: 'thump', x: m.x, z: m.z, p, wet: m.wet });
    this.near(m.x, m.z, 3.4, (t, d) => {
      if (t.y > 3.5 || t.st === FALL || (t.job && !this.free && t.job === g)) return; if (!living(t.k) && d < 2.9) { t.sq = 34; this.ev.push({ t: 'squash', k: t.k }); if (vehicle(t.k)) this.feat('flat'); }
      const dx = t.x - m.x || 0.1, dz = t.z - m.z || 0.1, q = Math.hypot(dx, dz) || 1, M = KIT[t.k].m; this.loosen(t); t.vx += (dx / q) * (11 / (0.5 + M)); t.vz += (dz / q) * (11 / (0.5 + M)); t.vy = 9 + 3 / (0.4 + M);
    });
    if (g === 'class' && Math.hypot(m.x - LAWN.x, m.z - LAWN.z) < LAWN.r && this.job.n < NEED.class! && this.gt > 150) { const [cx, cz] = CALLS[this.job.n]; if (m.dx * cx + m.dz * cz > 0.8) { this.job.n++; this.ev.push({ t: 'count', n: this.job.n }); for (const t of this.toys) if ((t.role === 'auntie' || t.role === 'coach') && t.st === HOME) { t.vy = 7 + this.job.n * 0.5; t.cheer = 34; t.x += 0; } if (this.job.n < NEED.class!) this.call(); } else if (this.t - this.job.t > 90) { this.job.t = this.t; this.bark('wrong', m.x, m.z); } }
    if (g === 'nuts' && !m.wet) for (const q of this.nuts) { const P = this.board.trees[q]; if (Math.hypot(P.x - m.x, P.z - m.z) < 8) { this.nuts = this.nuts.filter((x) => x !== q); const n = ++this.job.n, ape = n === 3, t = this.toys.find((o) => o.job === 'nuts' && o.off && (o.k === 'person') === ape)!; t.off = false; t.x = P.x + 0.6; t.z = P.z + 0.9; t.y = 5.4 * P.k; t.st = LOOSE; t.t = 0; t.air = 0; t.vx = (m.x - P.x) * 0.25; t.vz = 3; t.vy = 3; t.vt = 4; t.hx = t.tx = WOK.x + 5 + n * 1.3; t.hz = t.tz = WOK.z + 5; if (ape) t.umb = false; this.ev.push({ t: 'nut', i: t.i, ape }); this.queue = []; if (ape) this.say('nuts3'); break; } }
    if (g === 'chope') for (const t of this.toys) if (t.role === 'sleeper' && !t.done && Math.hypot(t.x - m.x, t.z - m.z) < 9) { t.done = true; /* off to the next table, on the side the Merlion is not, so that it is seen going */ const w = m.x > t.x - 0.5 ? TABLES[2] : TABLES[5]; t.hx = t.tx = w[0]; t.hz = t.tz = w[1]; t.hy = 1.1; this.loosen(t); t.vy = 19; t.vx = (w[0] - t.x) * 0.78; t.vz = (w[1] - t.z) * 0.78; t.vyaw = 5; t.umb = true; this.eye = { p: [(t.x + w[0]) / 2, 0, NAP.z - 2], zoom: 34, pitch: 0.4, y: 4, left: 230, i: t.i }; t.wet = 1; this.job.n++; this.ev.push({ t: 'flick', i: t.i }); this.queue = []; this.say('nap'); }
    void 0;
    if (g === 'durian') for (const t of this.toys) if (t.job === 'durian' && !t.done && t.st !== LOOSE) {
      const dx = t.x - m.x, dz = t.z - m.z, d = Math.hypot(dx, dz); if (d > 9.5) continue; const lx = LORRY.x - t.x, lz = LORRY.z - t.z, L = Math.hypot(lx, lz) || 1, good = d < 2.6 || (dx * lx + dz * lz) / (d * L) > 0.05; this.loosen(t); t.chute = 0;
      // on the far side of the lorry from you it jumps in; otherwise it only jumps away
      const far = good ? Math.min(1, 17 / L) : 0, tx = good ? t.x + lx * far : clamp(t.x + (dx / d) * 4, 32, 49), tz = good ? t.z + lz * far : clamp(t.z + (dz / d) * 4, 37, 51), T = good ? 0.62 + L * far * 0.022 : 0.5; t.vx = (tx - t.x) / T; t.vz = (tz - t.z) / T; t.vy = ((good && far === 1 ? LORRY.h : 0) - t.y) / T + 15 * T; t.held = 0; t.lane = 9; t.hx = tx; t.hz = tz; }
    if (g === 'duck' && m.wet) { const t = this.toys.find((q) => q.k === 'duck')!, dx = t.x - m.x, dz = t.z - m.z, d = Math.hypot(dx, dz); if (d < 15 && !t.done) { const nx = NEST.x - t.x, nz = NEST.z - t.z, L = Math.hypot(nx, nz) || 1, a = (dx * nx + dz * nz) / ((d || 1) * L), k = a > 0.1 ? 0.75 : 0.3, ux = (dx / (d || 1)) * (1 - k) + (nx / L) * k, uz = (dz / (d || 1)) * (1 - k) + (nz / L) * k, f = 13 * (1.25 - d / 15); t.vx += ux * f; t.vz += uz * f; t.vt += 3; t.t = 0; this.job.k++; } }
    if (this.free && !m.wet && Math.hypot(m.x - PAD[this.board.id].x, m.z - PAD[this.board.id].z) < 4 && p < 3) { this.go = PAD[this.board.id].to; this.setPhase('leap'); this.ev.push({ t: 'leap' }); }
  }
  private ringsStep() {
    for (const R of this.rings) {
      const a = R.r; R.r += 1.05; const b = R.r;
      this.near(R.x, R.z, b, (t, d) => {
        if (d < a || t.y > 0.7 || t.held || (t.job && t.job === this.now?.id) || t.role === 'sleeper' || (t.k === 'ball' && t.col === 0 && this.now?.id === 'goal')) return; const f = (1 - d / R.max) * Math.min(1.7, R.p); if (f <= 0) return; const M = KIT[t.k].m;
        if (t.k === 'bike' && t.st === HOME) { if (d < 11 && !R.bike) { R.bike = true; this.topple(t, t.x >= R.x ? 1 : -1); } else if (d >= 11) t.vy = 3 * f; return; }
        if (R.wet && !this.sea(t.x, t.z)) return; // a splash only rocks what floats
        t.vy = Math.max(t.vy, (3.4 + 6.2 * f) * f / (0.55 + M * 0.4)); t.n++; this.stats.toys++;
        if (living(t.k)) { t.cheer = 70 + Math.floor(this.r() * 50); if (t.st === POSE) t.st = BACK; } if (vehicle(t.k) && f > 0.6 && !t.alarm && this.r() < 0.35) { t.alarm = 150; this.ev.push({ t: 'alarm' }); }
        if (d < 7.5 && t.st !== FLOAT) { this.loosen(t); const q = d || 1; t.vx += ((t.x - R.x) / q) * 5 * f; t.vz += ((t.z - R.z) / q) * 5 * f; } else if (t.st === LOOSE) t.vt += (this.r() - 0.5) * 6;
        else if ((t.k === 'durian' || t.k === 'ball' || t.k === 'stool' || t.k === 'cone' || t.k === 'parasol') && t.st === HOME) this.loosen(t);
        if (t.st === FLOAT) { const q = d || 1; t.vx += ((t.x - R.x) / q) * 6 * f; t.vz += ((t.z - R.z) / q) * 6 * f; }
      });
      if (!R.wet) this.board.trees.forEach((q, i) => { const T = this.trees[i]; if (T.gone || !T.birds) return; const d = Math.hypot(q.x - R.x, q.z - R.z); if (d >= a && d < b && d < 19 * Math.min(1.6, R.p)) { T.gone = 420 + Math.floor(this.r() * 260); this.ev.push({ t: 'birds', n: T.birds, x: q.x, z: q.z }); this.feat('birds', T.birds); } });
    }
    this.rings = this.rings.filter((R) => R.r < R.max);
    for (const T of this.trees) if (T.gone > 0) T.gone--;
  }
  private topple(t: Toy, dir: number, next = false) { if (t.st !== HOME) return; if (this.now?.id === 'bikes') { if (!next && t.i > this.row[0] + 2) { t.vy = Math.max(t.vy, 3); return; } dir = 1; } t.st = FALL; t.t = 0; t.dir = dir < 0 ? -1 : 1; t.tax = PI / 2; this.ev.push({ t: 'topple' }); }

  // ---- aiming ----
  targets(): Target[] {
    const out: Target[] = [], g = this.phase === 'play' ? this.now?.id : undefined, thing = (t: Toy, r: number) => { if (t.i !== this.hold) out.push({ kind: 'thing', i: t.i, p: [t.x + t.vx * 0.12, t.y + KIT[t.k].h * 0.5, t.z + t.vz * 0.12], r }); };
    this.splats.forEach((s, i) => { if (s.hp > 0) out.push({ kind: 'splat', i, p: [s.x, s.y, s.z], r: 3 }); });
    if (g === 'umb') for (const t of this.toys) { if (t.role === 'tourist' && !t.umb && t.st !== LOOSE) out.push({ kind: 'spot', i: t.i, p: [t.x, 0.5, t.z], r: 0, soft: true }); }
    if (g === 'bikes' && !this.job.k) { const t = this.toys[this.row[0]]; if (t.st === HOME) thing(t, 3); } if (g === 'tubs') this.tubs.forEach((t, i) => { if (!t.done) out.push({ kind: 'tub', i, p: [t.x, 1, t.z], r: 1.6 + t.k }); });
    if (g === 'bus' || g === 'oil' || g === 'chope' || g === 'wed') for (const t of this.toys) if (t.job === g && !t.done && !t.off && t.role !== 'sleeper' && t.role !== 'coach' && !(g === 'oil' && this.gt < 100)) thing(t, t.k === 'tissue' ? 2 : 3.2);
    if (g === 'goal') { const t = this.ball(); if (!this.job.t && t.y < 4) thing(t, 2.6); }
    this.fires.forEach((f, i) => { if (f.f > 0) out.push({ kind: 'fire', i, p: [this.board.pits[i].x, 0.9, this.board.pits[i].z], r: 3.4 }); }); this.embers.forEach((e, i) => out.push({ kind: 'ember', i, p: [e.x, e.y, e.z], r: 3.2 }));
    if (g === 'slide') { const p = this.lead(); if (p) out.push({ kind: 'spot', i: 0, p, r: 0, soft: true }); }
    this.peeks.forEach((s, i) => { if (s.on) out.push({ kind: 'peek', i, p: [s.x, s.y, s.z], r: 4.2 }); }); if (this.hazeMood === 'inhale') { const F = this.face()!; out.push({ kind: 'mouth', i: 0, p: [F.x, F.y - 5 * F.k, F.z], r: 5 }); } else if (this.hazeOn > 0.5 && !this.peeks.length && (this.hz === 0 || this.hz === 3)) this.haze.forEach((s, i) => { if (s.on) out.push({ kind: 'puff', i, p: [s.x, s.y, s.z], r: s.r * 0.8 }); });
    if (this.board.id === 'bay' && this.hazeOn < 0.5) { if ((this.free || g === 'flyer') && !this.roll.t) out.push({ kind: 'flyer', i: 0, p: RIM, r: 7 }); if ((this.free && this.pool.level < 1) || (g === 'pool' && this.pool.level < 1)) out.push({ kind: 'pool', i: 0, p: [MBS.pool.x, MBS.roof, MBS.pool.z], r: 5, lob: true }); }
    return out;
  }
  ball() { return this.toys.find((t) => t.k === 'ball' && t.col === 0)!; }
  /** where the job's thing has to go, while one is up in the jet */
  drop(): { x: number; z: number; r: number } | null { const g = this.now?.id; if (this.hold < 0 || this.toys[this.hold].job !== g) return null; return g === 'bus' ? BUSTOP : g === 'oil' ? WOK : g === 'wed' ? ROOF : null; }
  /** the next bit of ground the front otter needs wet */
  private lead(): V3 | null { let b: Toy | null = null; for (const t of this.toys) if (t.job === 'slide' && !t.done && !t.off && !this.sea(t.x, t.z) && (!b || t.z > b.z)) b = t; if (!b) return null; const t = b as Toy; const X = QUEUE.x; let z = t.z + 1.5; while (z < 15 && !this.sea(X, z) && this.wetAt(X, z) > 0.24) z += 1; return [X, 0, Math.min(z + 0.8, 15)]; }
  /** the way down to the sea, piece by piece: where it is wet and where the gaps are */
  track(): { x: number; z: number; wet: boolean }[] { const out: { x: number; z: number; wet: boolean }[] = []; if (this.now?.id !== 'slide' || this.job.n >= 7) return out; let z0 = QUEUE.z; for (const t of this.toys) if (t.job === 'slide' && !t.done && !t.off) z0 = Math.max(z0, this.sea(t.x, t.z) ? QUEUE.z : Math.min(t.z, QUEUE.z + 1)); for (let z = z0 + 1.4; z < 18 && !this.sea(QUEUE.x, z); z += 1.6) out.push({ x: QUEUE.x, z, wet: this.wetAt(QUEUE.x, z) > 0.24 }); return out; }
  /** where a ray first meets the world */
  cast(R: Ray): { p: V3; id: string } {
    const [ox, oy, oz, dx, dy, dz] = R; let best = Infinity, id = ''; const see = (t: number, n: string) => { if (t > 0 && t < best) { best = t; id = n; } };
    if (dy < -1e-4) { see(-oy / dy, 'ground'); if (this.sea(ox + dx * best, oz + dz * best)) best = (WATER_Y - oy) / dy; }
    for (const s of this.board.solids) {
      if (s.kind === 'box') { let a = 0, b = Infinity; for (const [o, d, lo, hi] of [[ox, dx, s.x - s.rx, s.x + s.rx], [oy, dy, s.y0, s.y1], [oz, dz, s.z - s.rz, s.z + s.rz]]) { if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) b = -1; continue; } let u = (lo - o) / d, v = (hi - o) / d; if (u > v) [u, v] = [v, u]; a = Math.max(a, u); b = Math.min(b, v); } if (a < b) see(a, s.id); }
      else { const ry = s.kind === 'dome' ? s.y1 : 1e9, X = (ox - s.x) / s.rx, Y = s.kind === 'dome' ? oy / ry : 0, Z = (oz - s.z) / s.rz, u = dx / s.rx, v = s.kind === 'dome' ? dy / ry : 0, w = dz / s.rz, A = u * u + v * v + w * w, B = X * u + Y * v + Z * w, C = X * X + Y * Y + Z * Z - 1, D = B * B - A * C; if (D > 0) { const t = (-B - Math.sqrt(D)) / A, y = oy + dy * t; if (y >= 0 && y <= s.y1) see(t, s.id); else if (s.kind === 'cyl' && y > s.y1) { const q = (s.y1 - oy) / dy; if (Math.hypot(ox + dx * q - s.x, oz + dz * q - s.z) < s.rx) see(q, s.id); } } }
    }
    if (this.board.id === 'bay' && Math.abs(dz) > 1e-6) { const t = (FLYER.z - oz) / dz, d = Math.hypot(ox + dx * t - FLYER.x, oy + dy * t - FLYER.hub); if (d < FLYER.r + 1.5) see(t, 'flyer'); }
    if (best === Infinity) best = 120; return { p: [ox + dx * best, Math.max(WATER_Y, oy + dy * best), oz + dz * best], id };
  }
  /** the spot in the world a press means: the wanted thing under the pointer, or whatever is there */
  spotAt(R: Ray): V3 { return this.cast(R).p; }
  private aimAt(inp: Input) {
    const m = this.m, A = this.aim, tg = this.targets(); A.own = -1; let p: V3 | null = null, lob = false, lock: Aim['lock'] = '', ti = -1; const reach = (q: V3) => Math.hypot(q[0] - m.x, q[2] - m.z);
    if (inp.ray) {
      const R = inp.ray; let bs = 1; const off = (q: V3) => { const k = (q[0] - R[0]) * R[3] + (q[1] - R[1]) * R[4] + (q[2] - R[2]) * R[5]; return Math.hypot(R[0] + R[3] * k - q[0], R[1] + R[4] * k - q[1], R[2] + R[5] * k - q[2]); };
      for (const T of tg) { if (T.soft) continue; const f = off(T.p) / (T.r + (this.keep?.kind === T.kind && this.keep.i === T.i ? 0.6 : 0)); if (f < bs) { bs = f; p = T.p; lob = !!T.lob; lock = T.kind; ti = T.i; } }
      if (lock === 'flyer') { const c = this.cast(R); if (c.id === 'flyer') p = c.p; }
      if (!p) { const c = this.cast(R); p = c.p; // somebody under the pointer is what is meant, not the ground behind them
        if (this.hold < 0 && this.now?.id !== 'slide' && this.now?.id !== 'tubs') { let bd = Math.hypot(c.p[0] - R[0], c.p[1] - R[1], c.p[2] - R[2]) + 1; for (const t of this.toys) { if (t.off || t.k === 'table') continue; const K = KIT[t.k], q: V3 = [t.x, t.y + K.h * 0.45, t.z]; if (off(q) > Math.max(K.r, K.h * 0.5) * 1.05) continue; const d = Math.hypot(q[0] - R[0], q[1] - R[1], q[2] - R[2]); if (d < bd) { bd = d; p = q; A.own = t.i; } } }
        if (c.id === 'mbs-deck') { const P = MBS.pool; p = [clamp(p[0], P.x - P.rx, P.x + P.rx), MBS.roof, P.z]; lob = true; } }
      // what is up in the jet hangs over the spot being pointed at: that is where it will come down
      if (this.hold >= 0) { const c = this.cast(R).p; this.anchor = [c[0], Math.max(this.holdY, 1), c[2]]; }
    } else {
      // no pointer: whatever is most in front of the face. A wanted target is kept until it is done, so the body never dithers
      const dir = m.dir; let bs = Infinity;
      for (const T of tg) { const d = reach(T.p); if (d > RANGE - 1 || (T.kind === 'ember' && d > 34)) continue; const a = Math.abs(wrap(Math.atan2(T.p[0] - m.x, T.p[2] - m.z) - dir)), kept = this.keep?.kind === T.kind && this.keep.i === T.i; if (a > 1.25 && !kept && m.idle + m.spout < 24) continue; const s = d * (1 + a * 1.6) * (kept ? 0.35 : 1); if (s < bs) { bs = s; p = T.p; lob = !!T.lob; lock = T.kind; ti = T.i; } }
      if (!p) { let q: Toy | null = null; bs = Infinity; if (this.hold < 0 && this.now?.id !== 'slide') this.near(m.x, m.z, 26, (t, d) => { if (d < 5) return; const a = Math.abs(wrap(Math.atan2(t.x - m.x, t.z - m.z) - dir)); if (a > 0.5) return; const s = d * (1 + 2 * a) - KIT[t.k].r * 2; if (s < bs) { bs = s; q = t; } }); const T = q as Toy | null; p = T ? [T.x, T.y + 0.4, T.z] : [m.x + Math.sin(dir) * 17, 0, m.z + Math.cos(dir) * 17]; }
      this.anchor = [m.x + Math.sin(dir) * 16, Math.max(this.holdY, 1), m.z + Math.cos(dir) * 16];
    }
    if (this.hold >= 0) { // near the ring it settles over the ring; over a roof it goes up above the roof
      const D = this.drop(), A0 = this.anchor; if (D) { const near = Math.hypot(A0[0] - D.x, A0[2] - D.z), far = reach([D.x, 0, D.z]); if (near < D.r * 1.7 || (!inp.ray && far < 30)) { A0[0] = D.x; A0[2] = D.z; } }
      for (const q of this.board.solids) if (q.kind === 'box' && q.y0 === 0 && q.y1 > 2 && q.y1 < 12 && Math.abs(A0[0] - q.x) < q.rx + 1 && Math.abs(A0[2] - q.z) < q.rz + 1) { A0[1] = Math.max(A0[1], q.y1 + 2.6); A0[0] = clamp(A0[0], q.x - q.rx + 1, q.x + q.rx - 1); A0[2] = clamp(A0[2], q.z - q.rz + 1, q.z + q.rz - 1); }
    }
    // whatever is up in the jet stays in the jet, unless the pointer is on something that wants washing
    if (this.hold >= 0 && (lock === '' || this.free || (lock === 'thing' && this.toys[this.hold].job === this.now?.id))) { const t = this.toys[this.hold]; p = [t.x + t.vx * 0.22, t.y + 0.2, t.z + t.vz * 0.22]; lock = 'toy'; ti = t.i; lob = false; } else if (lock !== '') this.release();
    this.keep = lock && lock !== 'toy' ? { kind: lock, i: ti } : null; const d = reach(p); A.short = d > RANGE; if (A.short) { const k = RANGE / d; p = [m.x + (p[0] - m.x) * k, 0, m.z + (p[2] - m.z) * k]; lob = false; }
    A.p = [p[0], p[1], p[2]]; A.lob = lob; A.lock = lock; A.toy = lock === 'toy' ? ti : -1; A.i = ti;
  }
  /** 1, or more when something stands in the way and the water has to go over it */
  private arc = 1; far = 0; private farSaid = false; private upN = 0; private upI = -1;
  private clear(p: V3): boolean { const o = this.mouth(), v = this.launch(o, p, false), T = (p[0] - o[0]) / (v[0] || 1e-6) || (p[2] - o[2]) / (v[2] || 1e-6); for (let i = 1; i < 12; i++) { const t = (T * i) / 13, x = o[0] + v[0] * t, y = o[1] + v[1] * t - (WG * t * t) / 2, z = o[2] + v[2] * t; for (const s of this.board.solids) { if (y > s.y1 || y < s.y0) continue; const dx = (x - s.x) / s.rx, dz = (z - s.z) / s.rz; if (s.kind === 'box' ? Math.abs(dx) < 1 && Math.abs(dz) < 1 : dx * dx + dz * dz < 1) return false; } } return true; }
  /** the speed that puts water from the mouth onto p */
  launch(from: V3, p: V3, lob: boolean): V3 { const dx = p[0] - from[0], dy = p[1] - from[1], dz = p[2] - from[2]; let T = 0.09 + Math.hypot(dx, dy, dz) / 98; if (this.aim.lock === 'splat') T *= 1.35; if (lob) T = Math.max(T, (13 + Math.sqrt(169 + 2 * WG * Math.max(0, dy))) / WG); else T *= this.arc; return [dx / T, dy / T + (WG * T) / 2, dz / T]; }

  // ---- the jet ----
  private water(inp: Input) {
    const m = this.m, was = m.spout, ok = this.phase === 'play' && inp.jet; this.aiming = false;
    if (this.phase === 'play') { this.aimAt(inp); if (inp.jet) { this.aiming = true; this.turn(Math.atan2(this.aim.p[0] - m.x, this.aim.p[2] - m.z), 0.5); }
      const A = this.aim; if (this.t % 6 === 0 || !m.spout) { this.arc = 1; if (inp.jet && A.lock === 'thing' && !A.short) while (this.arc < 2.6 && !this.clear(A.p)) this.arc += 0.4; }
      this.far = inp.jet && A.short ? this.far + 1 : 0; if (this.far === 10 && !this.farSaid) { this.farSaid = true; this.queue.unshift(['dora', FAR]); if (this.line) this.line.left = Math.min(this.line.left, 10); } }
    // a breath in first: the cheeks fill, then the water comes
    if (ok && m.puff < PUFF && (!this.tank || m.tank > 0)) { if (!m.puff) this.ev.push({ t: 'puff' }); m.puff++; }
    else if (ok && (!this.tank || m.tank > 0)) {
      if (this.tank && this.now?.id !== 'hide') { m.tank = Math.max(0, m.tank - 1 / TANK_T); if (m.tank <= 0) { this.ev.push({ t: 'dry' }); this.bark('dry'); } }
      m.spout++; this.spouted++; this.stats.water++; if (!was) this.ev.push({ t: 'jet', on: true }); const o = this.mouth(), v = this.launch(o, this.aim.p, this.aim.lob), q = this.aim.lob ? 0.2 : 0.9; this.slugs.push({ x: o[0], y: o[1], z: o[2], vx: v[0] + (this.r() - 0.5) * q, vy: v[1] + (this.r() - 0.5) * q, vz: v[2] + (this.r() - 0.5) * q, age: 0, seq: this.seq++, sure: this.aim.lock !== '' && this.aim.lock !== 'toy' && this.aim.lock !== 'thing' && this.aim.lock !== 'spot' && !this.aim.short, own: this.aim.lock === 'thing' || this.aim.lock === 'toy' ? this.aim.i : this.aim.own, to: inp.ray && !this.aim.short ? [this.aim.p[0], this.aim.p[1], this.aim.p[2]] : null, over: this.aim.lock === 'thing' });
    } else { if (was) { this.ev.push({ t: 'jet', on: false }); this.seq += 2; } else if (ok && this.t % 20 === 0) this.ev.push({ t: 'dry' }); m.spout = 0; if (!inp.jet) { m.puff = 0; this.release(); } }
    const g = this.gust > 0 ? 16 : 0;
    this.slugs = this.slugs.filter((s) => {
      s.age++; const ox = s.x, oz = s.z; s.vy -= WG * DT; s.vz += g * DT; s.x += s.vx * DT; s.y += s.vy * DT; s.z += s.vz * DT; const on = this.strike(s, ox, oz); if (!on) return s.age < 200;
      const q = Math.hypot(s.vx, s.vz) || 1; this.hits.push({ x: s.x, y: Math.max(s.y, WATER_Y), z: s.z, on, nx: s.vx / q, nz: s.vz / q }); if (on !== 'puff' && on !== 'pool') this.splash(s.x, s.y, s.z, s.vx / q, s.vz / q); return false;
    });
  }
  /** what a drop of the jet hits this tick */
  private strike(s: Slug, ox: number, oz: number): Hit['on'] | null {
    if (this.board.id === 'bay') {
      if (this.splats.length) for (const p of this.splats) if (p.hp > 0 && Math.hypot(s.x - p.x, s.y - p.y, s.z - p.z) < 2.6) { p.hp = Math.max(0, p.hp - 0.075); if (p.hp <= 0) { const left = this.splats.filter((q) => q.hp > 0).length; this.ev.push({ t: 'splat', i: this.splats.indexOf(p), left }); this.cheers(p.x, 24, 0); if (!left) this.feat('dome'); } return 'splat'; }
      if (!this.roll.t && (oz - FLYER.z) * (s.z - FLYER.z) <= 0 && Math.hypot(s.x - FLYER.x, s.y - FLYER.hub) < FLYER.r + 1.5) { const F = this.flyer, d = Math.min(1, Math.hypot(s.x - FLYER.x, s.y - FLYER.hub) / FLYER.r); F.w = Math.min(4.2, F.w + 0.021 * d * d * (1 - F.w / 5.5)); if (F.w > 3.3) this.feat('rpm'); if (this.t % 3) return 'flyer'; }
      const P = MBS.pool; if (s.vy < 0 && s.y < MBS.roof + 0.4 && s.y > MBS.roof - 1.8 && Math.abs(s.x - P.x) < P.rx + 2 && Math.abs(s.z - P.z) < P.rz + 1.6) { this.pool.level = Math.min(1, this.pool.level + 1 / 320); if (this.pool.level >= 1 && !this.pool.over) { this.pool.over = 1; this.ev.push({ t: 'overflow' }); } s.y = MBS.roof; return 'pool'; }
    }
    if (s.y < 3) for (let i = 0; i < this.fires.length; i++) { const f = this.fires[i], q = this.board.pits[i]; if (f.f > 0 && Math.hypot(s.x - q.x, s.z - q.z) < 2.4) { f.hp -= 1 / 105; f.hot = 70; if (f.hp <= 0) { f.f = 0; f.hp = 0; f.done = true; this.ev.push({ t: 'out', i }); this.cheers(q.x, 9, q.z); } return 'fire'; } }
    for (const e of this.embers) if (Math.hypot(s.x - e.x, s.y - e.y, s.z - e.z) < 3) { e.t = 1e6; this.ev.push({ t: 'ember', hit: true }); this.feat('ember'); this.bark('ember', e.x, e.z); return 'fire'; }
    if (this.now?.id === 'tubs' && s.y < 1.6) for (let i = 0; i < 3; i++) { const t = this.tubs[i]; if (t.done || Math.hypot(s.x - t.x, s.z - t.z) > 1 + t.k) continue; t.level += 1 / (60 + 75 * t.k); t.quiet = 0; if (t.level > 1.2) { t.level = 0.4; this.ev.push({ t: 'tub', i, over: true }); this.bark('over', t.x, t.z); this.near(t.x, t.z, 5, (o) => { if (o.k === 'person') { this.loosen(o); o.vy = 9; o.umb = true; o.wet = 1; } }); } return 'pool'; }
    if (this.oil.on && s.y < 9 && Math.hypot(s.x - WOK.x, s.z - WOK.z) < 2.6) { const O = this.oil; O.f = Math.min(1.8, O.f + 0.02); if (O.wet++ % 24 === 0) this.ev.push({ t: 'oil', wet: true }); if (O.wet === 1) { this.queue = []; if (this.line) this.line.left = 1; this.say('oilNo'); } return 'fire'; }
    if (this.hazeMood === 'inhale' && this.mouthHp > 0) { const F = this.face()!; if (Math.hypot(s.x - F.x, s.y - F.y + 5 * F.k, s.z - F.z) < 5.5) { this.mouthHp--; return 'puff'; } }
    for (const L of this.hazeOn > 0.5 ? [this.peeks, this.hz === 0 || this.hz === 3 ? this.haze : []] : []) for (let i = 0; i < L.length; i++) { const p = L[i]; if (!p.on || Math.hypot(s.x - p.x, s.y - p.y, s.z - p.z) > p.r) continue; p.hp--; p.hot = 10; if (p.hp <= 0) { p.on = false; p.pop = 1; this.ev.push({ t: 'pop', i, left: L.filter((q) => q.on).length }); } return 'puff'; }
    if (!s.sure && !s.over) for (const q of this.board.solids) { if (s.y > q.y1 || s.y < q.y0) continue; const dx = (s.x - q.x) / q.rx, dz = (s.z - q.z) / q.rz; if (q.kind === 'box' ? Math.abs(dx) < 1 && Math.abs(dz) < 1 : q.kind === 'cyl' ? dx * dx + dz * dz < 1 : dx * dx + dz * dz + (s.y / q.y1) ** 2 < 1) return 'solid'; }
    let hit: Toy | null = null; if (s.age > 2 && !s.sure) this.near(s.x, s.z, 3.2, (t, d) => { const K = KIT[t.k]; if (s.own >= 0 ? t.i !== s.own : s.to && Math.hypot(t.x - s.to[0], t.z - s.to[2]) > K.r + 1.6) return; if (!hit && d < K.r + 0.75 && s.y > t.y - 1 && s.y < t.y + K.h + 0.7) hit = t; });
    if (hit) { const t = hit as Toy; if (t.role === 'officer') { if (!t.umb) { t.umb = true; this.ev.push({ t: 'umb' }); this.bark('limwet', t.x, t.z); } t.wet = 1; } else if (t.k === 'tissue') this.flick(t, s.vx, s.vz); else if (this.now?.id === 'goal' && t.k === 'ball' && t.col === 0) this.kick(t, s.vx, s.vz); else { this.lift(t, t.job && t.job === this.now?.id ? 2 : 1); this.wash(t, 0.045); } return 'toy'; }
    if (s.y <= (this.sea(s.x, s.z) ? WATER_Y : 0)) return this.sea(s.x, s.z) ? 'water' : 'ground';
    return null;
  }
  private lift(t: Toy, k: number) { t.lift += k / (6 + KIT[t.k].m * 9); const g = this.now?.id; if (this.hold === t.i) { t.held = 20; if (t.st !== LOOSE) this.loosen(t); } else if ((g === 'bus' || g === 'oil' || g === 'wed' || g === 'umb' || g === 'slide' || g === 'tubs' || g === 'goal' || g === 'chope') && t.job !== g) t.lift = Math.min(t.lift, 0.9); else if (t.lift >= 1 && this.hold < 0 && t.role !== 'sleeper' && t.role !== 'officer' && !(t.k === 'otter' && g === 'slide') && !(t.k === 'bike' && g === 'bikes') && (this.aim.lock === '' || (this.aim.lock === 'thing' && this.aim.i === t.i))) { this.hold = t.i; t.held = 24; this.holdY = Math.max(t.y, 0); this.loosen(t); this.anchor = [t.x, t.y, t.z]; if (living(t.k)) this.ev.push({ t: 'whee' }); } }
  /** the button came up: what was in the jet drops, straight down if it is over its ring */
  /** the hop Auntie Mei is waiting for */
  get wanted(): [number, number, string] | null { return this.now?.id === 'class' && this.gt > 150 && this.job.n < NEED.class! && Math.hypot(this.m.x - LAWN.x, this.m.z - LAWN.z) < LAWN.r ? CALLS[this.job.n] : null; }
  private call() { this.queue = this.queue.filter((l) => l[0] !== 'auntie'); if (this.line?.who === 'auntie') this.line = null; this.sayGap = 0; this.queue.unshift(['auntie', CALLS[this.job.n][2]]); }
  private release() { if (this.hold < 0) return; const t = this.toys[this.hold], D = this.drop(); this.hold = -1; t.held = 0; this.upI = -1;
    if (this.free && vehicle(t.k) && !D) { const roof = this.floor(t.x, t.z, 12) > 2; if (this.floor(t.x, t.z, t.y) > 2) { t.vx = t.vz = 0; t.vy = Math.min(t.vy, 0); return; } if (roof && !this.queue.length) { if (this.line) this.line.left = 1; this.queue.push(['enzo', LOW]); } } const k = D && Math.hypot(t.x - D.x, t.z - D.z) < D.r * 1.6 ? 0 : this.floor(t.x, t.z, t.y) > 2 ? 0.05 : 0.6; t.vx *= k; t.vz *= k; t.vy = Math.min(t.vy, k < 0.5 ? 2 : 10); }
  /** a packet of tissue needs only a touch */
  private flick(t: Toy, vx: number, vz: number) { t.lift += 0.3; if (t.lift < 1 || t.st === LOOSE) return; const q = Math.hypot(vx, vz) || 1; this.loosen(t); t.lift = 0; t.vx = (vx / q) * (6 + this.r() * 5); t.vz = (vz / q) * (6 + this.r() * 5); t.vy = 12 + this.r() * 3; t.vt = 9; this.ev.push({ t: 'flick', i: t.i }); if (!t.done && this.now?.id === 'chope') { t.done = true; this.job.n++; this.cheers(t.x, 0, t.z); if (this.job.n === 3) this.bark('chope'); } }
  /** the football: pushed along, mostly towards the goal on the side you are pushing it to */
  private kick(t: Toy, vx: number, vz: number) { if (this.job.t) return; const q = Math.hypot(vx, vz) || 1, jx = vx / q, jz = vz / q, sx = Math.abs(jx) > 0.22 ? Math.sign(jx) : t.x > PITCH.x ? 1 : -1, gx = PITCH.x + sx * PITCH.rx - t.x, gz = PITCH.z - t.z, G = Math.hypot(gx, gz) || 1; if (t.st !== LOOSE) { this.loosen(t); this.ev.push({ t: 'kick' }); } t.vx += ((gx / G) * 0.7 + jx * 0.3) * 0.5; t.vz += ((gz / G) * 0.7 + jz * 0.3) * 0.5; const v = Math.hypot(t.vx, t.vz); if (v > 11) { t.vx *= 11 / v; t.vz *= 11 / v; } if (t.y < 0.1 && t.vy < 1) t.vy = 1.6; }
  private splash(x: number, y: number, z: number, jx: number, jz: number) {
    if (y < 1.5 && !this.sea(x, z)) this.soak(x, z, this.now?.id === 'slide' ? 4 : 3.6, this.now?.id === 'slide' ? 0.16 : 0.09);
    this.near(x, z, 3.9, (t, d) => {
      if (t.i === this.hold || t.y > y + 3 || t.y < y - 3) return; const K = KIT[t.k], f = 1 - d / 3.9; if (t.k === 'tissue') { if (d < 1.7) this.flick(t, jx, jz); return; } if (t.k === 'ball' && t.col === 0 && this.now?.id === 'goal') { if (d < 2.6) this.kick(t, jx, jz); return; } if (t.job === 'durian' && this.now?.id === 'durian') return; if (t.job && t.job === this.now?.id && (t.job === 'wed' || t.job === 'bus' || t.job === 'oil' || t.job === 'cross')) { if (t.job !== 'cross') this.lift(t, 0.8 * f); return; } if (d < 2 && !(t.k === 'otter' && this.now?.id === 'slide')) this.lift(t, 0.4 * f);
      if (t.k === 'person') { t.wet = Math.min(1, t.wet + 0.06 * f); if (t.wet > 0.2 && !t.umb && this.r() < 0.12) { t.umb = true; t.n = 0; this.ev.push({ t: 'umb' }); if (this.now?.id === 'umb') this.job.n++; if (t.role === 'sleeper') this.bark('nap', t.x, t.z); if (t.role === 'auntie') { this.feat('auntie'); this.bark('auntie'); } const n = this.toys.filter((q) => q.umb).length; this.feat('umb', n, true); if (n === 6) this.bark('umb'); } }
      this.wash(t, 0.04 * f); if (t.role === 'sleeper' || (t.k === 'otter' && this.now?.id === 'slide')) return;
      if (t.k === 'bike' && t.st === HOME) { this.topple(t, jx || 1); return; } if (t.st === FALL && t.t < 60) return;
      const q = d || 1, rx = (t.x - x) / q, rz = (t.z - z) / q; if (f > 0.22 && t.st !== LOOSE && t.st !== FLOAT) { this.loosen(t); if (t.k === 'otter') { t.vy = 8 + this.r() * 3; t.vt = 11; this.feat('otter'); this.ev.push({ t: 'flip' }); this.bark('otter'); } }
      const F = (1.05 * f) / K.m ** 0.8; t.vx += (jx * 0.72 + rx * 0.5) * F; t.vz += (jz * 0.72 + rz * 0.5) * F; if (t.st !== FLOAT) { t.vy += ((t.y < 0.2 ? 0.62 : 0.4) * f) / K.m; t.vy = Math.min(t.vy, 13); t.vt += (this.r() - 0.4) * 0.5 * f; } t.vyaw += (this.r() - 0.5) * 1.6 * f;
    });
  }
  private wash(t: Toy, k: number) { if (t.dirt <= 0) return; t.dirt = Math.max(0, t.dirt - k); if (t.dirt <= 0.02) { t.dirt = 0; this.ev.push({ t: 'clean', i: t.i }); this.feat('wash'); } }
  private cheers(x: number, rad: number, z: number) { let n = 0; for (const t of this.toys) if (t.k === 'person' && Math.hypot(t.x - x, t.z - z) < rad + 12) { t.cheer = 110 + Math.floor(this.r() * 60); n++; } if (n) this.ev.push({ t: 'yay', n }); }

  // ---- the toys ----
  private loosen(t: Toy) { if (t.st === LOOSE) return; if (t.st === GO || t.st === BACK) { t.vx += Math.sin(t.yaw) * t.v * 0.6; t.vz += Math.cos(t.yaw) * t.v * 0.6; } if (t.k === 'durian' && t.st === HOME) { if (!this.gust0) this.feat('durian'); this.bark('durian', t.x, t.z); } if (t.k === 'table') for (const o of this.toys) if (o.k === 'tissue' && !o.off && o.st === HOME && Math.hypot(o.hx - t.hx, o.hz - t.hz) < 0.5) { this.loosen(o); o.vy = 7; if (this.now?.id === 'chope' && !o.done) { o.done = true; this.job.n++; this.ev.push({ t: 'flick', i: o.i }); } } t.st = LOOSE; t.t = 0; t.air = 0; t.tax = vehicle(t.k) ? (this.r() < 0.8 ? PI / 2 : 0) : this.r() * 6.28; t.vt += (this.r() - 0.5) * 5; t.vyaw += (this.r() - 0.5) * 5; }
  /** put a toy at its place on its path */
  private along(t: Toy, snap: boolean): [number, number, number] {
    const P = this.board.paths[t.path], n = P.pts.length, L = (P as { len?: number }).len ?? ((P as { len?: number }).len = pathLen(P)); let s = P.loop ? ((t.s % L) + L) % L : clamp(t.s, 0, L);
    for (let i = 0; i < n; i++) { const a = P.pts[i], b = P.pts[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (s > l && i < n - 1) { s -= l; continue; } const k = l ? s / l : 0, ux = (b[0] - a[0]) / (l || 1), uz = (b[1] - a[1]) / (l || 1), x = a[0] + (b[0] - a[0]) * k - uz * t.dir * -t.lane, z = a[1] + (b[1] - a[1]) * k + ux * t.dir * -t.lane, yaw = Math.atan2(ux * t.dir, uz * t.dir); if (snap) { t.x = x; t.z = z; t.yaw = yaw; } return [x, z, yaw]; }
    return [t.x, t.z, t.yaw];
  }
  private ahead(t: Toy) { let v = 1; const m = this.m, fx = Math.sin(t.yaw), fz = Math.cos(t.yaw), r = KIT[t.k].r, q = (x: number, z: number, rad: number) => { const dx = x - t.x, dz = z - t.z, f = dx * fx + dz * fz, s = Math.abs(dx * fz - dz * fx); if (f > 0 && f < rad + r + 2.4 && s < rad * 0.75 + 0.5) v = 0; };
    if (m.y < 2.5) q(m.x, m.z, BODY_R + 0.6); if (this.now?.id === 'cross' && this.guard() && Math.abs(t.z + 23.5) < 3) q(5, t.z, 5); if (!v) { if (t.wait++ === 50 || t.wait === 170) { this.ev.push({ t: 'honk', bus: t.k === 'bus' }); if (this.r() < 0.3) this.bark('honk'); } return v; } this.near(t.x + fx * 3, t.z + fz * 3, 4.2, (o) => { if (o !== t && o.y < 1.2 && (vehicle(o.k) || (o.k === 'person' && o.st === LOOSE)) && !(o.st === GO && o.dir !== t.dir)) q(o.x, o.z, KIT[o.k].r); }); if (v) t.wait = 0; else if (++t.wait > 200) { v = 0.6; if (t.wait > 260) t.wait = 0; } return v; }
  private walkTo(t: Toy, x: number, z: number, v: number) { const dx = x - t.x, dz = z - t.z, d = Math.hypot(dx, dz); if (d < 0.05) return d; const s = Math.min(d, v * DT); t.x += (dx / d) * s; t.z += (dz / d) * s; t.yaw += wrap(Math.atan2(dx, dz) - t.yaw) * 0.2; t.v = v; return d - s; }
  private toy(t: Toy) {
    const K = KIT[t.k], m = this.m, B = this.board.bounds; if (t.sq > 0) t.sq--; if (t.alarm > 0) t.alarm--; if (t.cheer > 0) t.cheer--; if (t.i !== this.hold) t.lift = Math.max(0, t.lift - 0.012); if (t.k === 'person') { if (t.wet > 0 && !this.raining) t.wet = Math.max(0, t.wet - 0.0011); if (t.umb && t.wet < 0.05 && t.st !== LOOSE) t.umb = false; }
    t.t++; if (t.k === 'tissue' && t.done && !this.free && t.t > 70 && t.y < 0.7) { t.off = true; return; } if (t.job && this.jobToy(t)) return;
    if (t.st === LOOSE) {
      const F = this.floor(t.x, t.z, t.y), sea = F === WATER_Y;
      if (t.i === this.hold && m.spout > 6 && this.aim.toy === t.i && !this.aim.short) t.held = Math.max(t.held, 3); // what the water has hold of, it keeps
      if (t.i === this.hold && t.held > 0) {
        // up in the jet: it rides where the pointer goes
        t.held--; t.air++; if (this.upI !== t.i) { this.upI = t.i; this.upN = 0; } this.upN++; this.holdY = Math.min(6.5 + (this.anchor[1] > 9 ? 4 : 0), this.holdY + 0.16 / (0.6 + K.m * 0.5)); let ax = this.anchor[0], az = this.anchor[2]; const d = Math.hypot(ax - m.x, az - m.z) || 1, k = d > RANGE - 6 ? (RANGE - 6) / d : d < 6 ? 6 / d : 1; ax = m.x + (ax - m.x) * k; az = m.z + (az - m.z) * k;
        const S = 7.5 - K.m, cap = 21, wx = clamp((ax - t.x) * S, -cap, cap), wz = clamp((az - t.z) * S, -cap, cap); t.vx += (wx - t.vx) * 0.16; t.vz += (wz - t.vz) * 0.16; t.vy += (clamp((this.anchor[1] + Math.sin(this.t * 0.13) * 0.5 - t.y) * 6, -16, 17) - t.vy) * 0.2; t.vyaw += (2.6 - t.vyaw) * 0.05; t.vt += (1.9 - t.vt) * 0.05; if (t.k === 'person') { t.wet = Math.max(t.wet, 0.3); t.chute = 1; }
        if (t.k === 'bus' && this.upN === 60) this.bark('bus'); if (t.k === 'bus' && this.upN === 180) this.feat('bus'); if (this.upN === 480) this.feat('keep'); if (t.k === 'duck' && this.upN === 40) this.bark('duck');
      } else {
        if (t.i === this.hold) this.release(); const up = t.y > F + 0.06; if (up) t.air++; t.vy -= 30 * DT; if (t.umb && t.vy < -2.6 && t.y > F + 0.5) { t.vy = -2.6; t.chute = Math.max(1, t.chute) + 1; t.vx *= 0.97; t.vz *= 0.97; t.vt *= 0.85; t.tilt = wrap(t.tilt) * 0.9; } else if (t.k === 'person' && t.air > 24 && t.vy < -5 && t.y > F + 3.5) { t.umb = true; t.wet = Math.max(t.wet, 0.25); this.ev.push({ t: 'umb' }); }
      }
      t.x += t.vx * DT; t.y += t.vy * DT; t.z += t.vz * DT; t.yaw += t.vyaw * DT; t.tilt += t.vt * DT; const ov = t.lane === 9 ? null : this.shove(t, t.y, K.h, K.r); if (ov && t.held <= 0) { t.vx *= -0.4; t.vz *= -0.4; } if (t.k === 'ball' && t.col === 0 && this.now?.id === 'goal') this.pitch(t);
      if (t.y <= F && t.vy <= 0) {
        if (sea) { t.y = WATER_Y; t.st = FLOAT; t.t = 0; if (t.vy < -3 || t.air > 10) this.ev.push({ t: 'plop', k: t.k, x: t.x, z: t.z }); t.vy = 0; if (vehicle(t.k)) { this.wash(t, 1); this.feat('carbay'); this.bark('carbay'); } }
        else {
          if (t.chute > 40) { this.feat('chute'); t.cheer = 100; } t.chute = 0; if (afloat(t.k) && t.k === 'duck') this.feat('duck'); if (F > 2 && vehicle(t.k) && t.vy < -0.2) { this.feat('roof'); this.bark('roof', t.x, t.z); }
          t.y = F; if (t.vy < -4) { this.ev.push({ t: 'boing', k: t.k, v: -t.vy }); t.vy *= -K.bounce; t.vt = t.vt * 0.5 + (this.r() - 0.5) * 3; t.sq = Math.max(t.sq, 10); } else t.vy = 0; t.air = 0;
          if (t.job && this.landed(t)) return; const slip = this.wetAt(t.x, t.z) > 0.25 && t.k !== 'ball' ? 0.975 : t.k === 'ball' || t.k === 'durian' ? 0.98 : 0.92; t.vx *= slip; t.vz *= slip; t.vyaw *= 0.94;
          // lie on the nearest side
          const q = t.k === 'ball' || t.k === 'durian' ? null : Math.round(t.tilt / (PI / 2)) * (PI / 2); if (q === null) { t.tilt += (Math.hypot(t.vx, t.vz) / K.r) * DT; t.tax = Math.atan2(t.vx, t.vz) - t.yaw; t.vt = 0; t.vyaw = 0; } else { t.vt = t.vt * 0.8 + (q - t.tilt) * 3; }
          if (Math.hypot(t.vx, t.vz) > 0.7) t.t = 0; else if (t.t > (living(t.k) ? 26 : vehicle(t.k) ? 44 : 260)) { t.st = RIGHT; t.t = 0; t.vx = t.vz = t.vyaw = t.vt = 0; t.tilt = wrap(t.tilt); this.ev.push({ t: 'boing', k: t.k, v: 2 }); }
        }
      }
      // knock into whatever is standing there
      const sp = Math.hypot(t.vx, t.vz); if (sp > 3 && t.y < 2) this.near(t.x, t.z, K.r + 1.4, (o, d) => { if (o === t || o.y > t.y + 1.6 || d > K.r + KIT[o.k].r) return; if (o.k === 'bike' && o.st === HOME) return this.topple(o, t.vx); if (o.st === LOOSE || o.st === FALL || o.st === FLOAT) return; const M = KIT[o.k].m, k = K.m / (K.m + M); this.loosen(o); o.vx += t.vx * k * 1.1; o.vz += t.vz * k * 1.1; o.vy += sp * 0.25; t.vx *= 1 - k * 0.4; t.vz *= 1 - k * 0.4; });
      if (t.k === 'ball' && t.col === 0 && this.board.id === 'bay' && t.y < 2.4 && Math.abs(Math.abs(t.x - PITCH.x) - PITCH.rx + 0.4) < 0.9 && Math.abs(t.z - PITCH.z) < 1.9 && !t.done) { t.done = true; this.feat('goal'); this.ev.push({ t: 'score' }); this.cheers(PITCH.x, 6, PITCH.z); if (this.now?.id === 'goal') { this.job.n++; this.job.t = 1; this.side = Math.sign(t.x - PITCH.x); this.queue = []; if (this.job.n < 3) this.say(`goal${this.job.n}`); } else this.bark('goal', t.x, t.z); }
    } else if (t.st === FLOAT) {
      const sea = this.sea(t.x, t.z); t.vx *= 0.965; t.vz *= 0.965; t.vyaw *= 0.97; t.x += t.vx * DT; t.z += t.vz * DT; t.yaw += t.vyaw * DT; t.vy -= 30 * DT; t.y += t.vy * DT; if (t.y < WATER_Y) { t.y = WATER_Y; if (t.vy < -2) t.vy *= -0.3; else t.vy = 0; } t.vt = t.vt * 0.85 - wrap(t.tilt) * 2; t.tilt += t.vt * DT; t.lane = t.lane || 0;
      if (this.shove(t, 0, 1, K.r)) { t.vx *= -0.5; t.vz *= -0.5; } this.nudge(t, K.r);
      if (t.k === 'duck' && this.now?.id === 'duck') { if (this.board.water(t.x, t.z) < 1.4) this.ashore(t); else { const x = clamp(t.x, 2, 36), z = Math.min(t.z, 29); if (x !== t.x) t.vx = 0; if (z !== t.z) t.vz = 0; t.x = x; t.z = z; } return; }
      if (!sea) { if (afloat(t.k)) { const d = Math.hypot(t.hx - t.x, t.hz - t.z) || 1; t.vx += ((t.hx - t.x) / d) * 0.6; t.vz += ((t.hz - t.z) / d) * 0.6; } else { t.y = 0.1; t.vy = 6; t.st = BACK; t.t = 0; } }
      else if (t.t > 70) { if (t.k === 'boat') { const [x, z] = this.nearest(t); if (this.walkTo(t, x, z, 3.4) < 0.4) { t.st = GO; t.tilt = 0; } } else if (t.k === 'duck') { if (Math.hypot(t.hx - t.x, t.hz - t.z) > 3) this.walkTo(t, t.hx, t.hz, 1.4); else t.yaw += 0.002; } else this.walkTo(t, t.path >= 0 ? this.nearest(t)[0] : t.hx, t.path >= 0 ? this.nearest(t)[1] : t.hz, 4); }
    } else if (t.st === FALL) {
      if (this.now?.id === 'bikes' && t.i === this.row[0] + THINKER && t.n < 64) { /* one of them has to think about it */ t.n++; t.t = 0; t.tilt = Math.sin(t.n * 0.32) * 0.16 * (0.4 + t.n / 64); if (this.eye) this.eye.left = 70; if (t.n === 12) this.ev.push({ t: 'teeter' }); return; }
      const k = Math.min(1, t.t / 11); t.tilt = 1.35 * k * k * t.dir; if (t.t === 5) { const o = this.toys[t.i + t.dir]; if (o && o.k === 'bike' && Math.hypot(o.hx - t.hx, o.hz - t.hz) < 2.4 && o.st === HOME) this.topple(o, t.dir, true); else if (t.t === 5) { let n = 0; for (let j = t.i; this.toys[j]?.k === 'bike' && this.toys[j].st === FALL; j -= t.dir) n++; if (n >= 18) { this.feat('bikes'); this.bark('bikes'); } } }
      if (this.now?.id === 'bikes') { t.t = Math.min(t.t, 200); if (t.t === 1) this.eye = { p: [t.hx + 3, 0, t.hz - 1], zoom: 40, pitch: 0.34, y: 2.6, left: 70 }; } if (t.t > 480 + (t.i % 24) * 7) { t.st = RIGHT; t.t = 0; }
    } else if (t.st === RIGHT) {
      if (t.t < 1) return; const k = t.t / 16; if (t.t === 1) t.vy = 5.2 + (t.k === 'bike' ? 3 : 0); t.tilt *= 0.8; t.vy -= 30 * DT; const F = this.floor(t.x, t.z, t.y); t.y = Math.max(F, t.y + t.vy * DT); if (k >= 1 && t.y <= F + 0.01) { t.tilt = 0; t.vy = 0; t.st = BACK; t.t = 0; if (this.sea(t.x, t.z)) t.st = FLOAT; }
    } else {
      // on its feet or wheels: up and down is still physics (every thump makes it jump)
      const F = t.st === BACK ? this.floor(t.x, t.z, t.y) : this.sea(t.x, t.z) ? WATER_Y : 0, base = t.st === HOME ? Math.max(F, t.hy) : F; if (t.y > base || t.vy > 0) { t.vy -= 30 * DT; t.y += t.vy * DT; if (t.y <= base) { t.y = base; if (t.vy < -5) t.sq = Math.max(t.sq, 9); t.vy = 0; } } else t.y = base;
      if (t.st === GO) {
        const P = this.board.paths[t.path], L = (P as { len?: number }).len!, on = vehicle(t.k) ? this.ahead(t) : 1, v = (vehicle(t.k) ? (t.k === 'bus' ? 6.4 : 7.6) : t.k === 'boat' ? 2.6 : 3.4) * on; t.v += (v - t.v) * (on ? 0.06 : 0.3); t.s += t.v * DT * t.dir; if (!P.loop) { if (t.s > L) t.s = 0; if (t.s < 0) t.s = L; } this.along(t, true); if (t.k === 'boat' && m.y < 1 && Math.hypot(t.x - m.x, t.z - m.z) < BODY_R + K.r) { t.st = FLOAT; t.t = 0; }
        if (t.k === 'person') { const d = Math.hypot(t.x - m.x, t.z - m.z); if (d < 3.6 && m.y < 1) { t.st = BACK; t.t = 0; } }
      } else if (t.st === HOME) {
        if (t.role === 'keeper') this.keep1(t); else if (t.job === 'wed') { t.v = 0; t.yaw = wrap(t.yaw * 0.9); } else if (t.role === 'tourist' && this.board.id === 'bay') { t.yaw += wrap(Math.atan2((this.m.on ? m.x : PLINTH.x) - t.x, (this.m.on ? m.z : PLINTH.z) - t.z) - t.yaw) * 0.1; if (--t.wait <= 0) { t.wait = 160 + Math.floor(this.r() * 420); this.ev.push({ t: 'flash', i: t.i }); } }
        else if (t.roam) { if (this.walkTo(t, t.tx, t.tz, t.k === 'otter' ? 5 : 1.8) < 0.2) { t.v = 0; if (--t.wait <= 0) { t.wait = 30 + Math.floor(this.r() * 260); const a = this.r() * 6.28, d = this.r() * t.roam, X = t.hx + Math.cos(a) * d, Z = t.hz + Math.sin(a) * d; if (this.sea(X, Z) === this.sea(t.hx, t.hz)) { t.tx = X; t.tz = Z; } } } if (t.role !== 'tourist') this.shove(t, 0, 1, K.r); }
        else if (!t.role) t.v = 0;
        if (t.k !== 'bike' && m.y < 1.2) { const dx = t.x - m.x, dz = t.z - m.z, d = Math.hypot(dx, dz); if (d < BODY_R + K.r && !m.on) { t.x = m.x + (dx / (d || 1)) * (BODY_R + K.r); t.z = m.z + (dz / (d || 1)) * (BODY_R + K.r); } }
        // stand still a moment and somebody always wants a photo
        if (t.k === 'person' && t.role !== 'player' && t.role !== 'uncle' && t.role !== 'officer' && t.role !== 'auntie' && t.role !== 'coach' && t.role !== 'sleeper' && t.role !== 'keeper' && m.idle > (this.now?.id === 'photo' ? 14 : 110) && !m.on && (this.now?.id !== 'photo' || Math.hypot(m.x - PHOTO.x, m.z - PHOTO.z) < PHOTO.r) && !m.wet && this.phase === 'play' && !t.cheer && !t.umb && Math.hypot(t.x - m.x, t.z - m.z) < (this.now?.id === 'photo' ? 40 : 26)) { const n = this.toys.filter((o) => o.st === POSE).length; if (n < 10) { t.st = POSE; t.t = 0; t.wait = n; const a = m.face - 1.15 + (n * 2.3) / 9; t.tx = m.x + Math.sin(a) * (5.6 + (n % 2) * 1.3); t.tz = m.z + Math.cos(a) * (5.6 + (n % 2) * 1.3); if (this.sea(t.tx, t.tz)) t.st = HOME; } }
      } else if (t.st === POSE) {
        if (m.idle < 5 && !(this.now?.id === 'photo' && !m.air)) { t.st = BACK; t.t = 0; if (m.air) t.cheer = 60; } else if (this.walkTo(t, t.tx, t.tz, this.now?.id === 'photo' ? 12 : 8) < 0.15) { t.v = 0; t.yaw += wrap(m.face - t.yaw) * 0.2; t.cheer = 20; if (t.n >= 0) { t.n = -1; this.feat('selfie', this.toys.filter((o) => o.st === POSE && o.n < 0).length, true); if (t.wait === 3) this.bark('selfie', t.x, t.z); } if ((this.t + t.i * 37) % 100 === 0) this.ev.push({ t: 'flash', i: t.i }); }
      } else if (t.st === BACK) {
        const p = t.path >= 0 ? this.nearest(t) : [t.hx, t.hz], thing = !living(t.k) && !vehicle(t.k); if (thing && t.y <= base + 0.01 && t.t % 22 === 0) t.vy = 5; const away = this.walkTo(t, p[0], p[1], K.v);
        if (t.t < 900 && t.y < 3) this.shove(t, t.y, K.h, K.r); if (this.sea(t.x, t.z) && !(t.path < 0 && this.sea(t.hx, t.hz) && away < 1)) { if (this.board.water(t.x, t.z) > 0.6) { t.st = FLOAT; t.t = 60; this.ev.push({ t: 'plop', k: t.k, x: t.x, z: t.z }); } }
        else if (away < 0.3 && t.path >= 0 && vehicle(t.k) && this.busy(t)) { /* wait at the kerb for a gap */ }
        else if (away < 0.3) { t.n = 0; t.done = t.k === 'ball' ? false : t.done; t.wait = 60; t.st = t.path >= 0 ? GO : HOME; t.t = 0; if (t.path < 0) { t.x = t.hx; t.z = t.hz; t.tx = t.hx; t.tz = t.hz; if (!living(t.k)) t.yaw = t.hyaw; if (t.role === 'auntie') t.yaw = t.hyaw; t.y = Math.max(t.y, t.hy); } }
      }
    }
    if (this.gust > 0 && K.m < 0.7 && t.st !== LOOSE && t.y < 2 && this.r() < 0.02) { this.gust0 = true; this.loosen(t); this.gust0 = false; t.vz += 9; t.vy = 6; }
    // nobody walks through the plinth
    if (this.board.id === 'bay' && t.k === 'person' && t.y < 1) { const dx = t.x - PLINTH.x, dz = t.z - PLINTH.z, d = Math.hypot(dx, dz), q = PLINTH.r + 0.75; if (d < q) { t.x = PLINTH.x + (dx / (d || 1)) * q; t.z = PLINTH.z + (dz / (d || 1)) * q; } }
    if (t.x < B.x0 + 1 || t.x > B.x1 - 1) { if (t.path < 0 || t.st !== GO) { t.x = clamp(t.x, B.x0 + 1, B.x1 - 1); t.vx *= -0.6; } } if (t.z < B.z0 + 1 || t.z > B.z1 - 1) { t.z = clamp(t.z, B.z0 + 1, B.z1 - 1); t.vz *= -0.6; }
  }
  /** where the picture should be looking for a moment, because something is happening there */
  eye: { p: V3; zoom: number; pitch: number; y: number; left: number; /** the toy to follow with the see-through window */ i?: number } | null = null;
  /** the first and last of the long row of bikes */
  row: [number, number] = [0, 0];
  /** the last bike hits the lorry, and there go the durians */
  private tip() { this.ev.push({ t: 'tip' }); this.rings.push({ x: LORRY.x, z: LORRY.z, r: 1, max: 22, p: 1, wet: false, bike: true }); let n = 0; for (const t of this.toys) if (t.job === 'durian') this.spill(t, n++); this.eye = { p: [47, 0, 44], zoom: 44, pitch: 0.4, y: 3, left: 130 }; }
  private spill(t: Toy, n: number) { t.off = false; t.x = LORRY.x - 2 + (n % 4) * 0.8; t.z = LORRY.z - 0.6 + (n % 3) * 0.6; t.y = 2.4; t.st = LOOSE; t.t = 0; t.air = 0; t.lane = 9; const T = 0.9 + n * 0.07; t.vx = (t.hx - t.x) / T; t.vz = (t.hz - t.z) / T; t.vy = 15 * T - 2.4 / T; t.vt = 6; }
  /** the things a job owns: true when the job has moved this one itself this tick */
  private jobToy(t: Toy): boolean { if (t.role === 'sleeper' && t.done && t.st === LOOSE && t.y > 0.4) { t.vx = clamp((t.hx - t.x) * 2, -13, 13); t.vz = clamp((t.hz - t.z) * 2, -13, 13); }
    const g = this.now?.id;
    if (g === 'duck' && t.k === 'duck' && t.done && this.job.n) { const left = 44 - (this.gt - this.job.t); if (left > 0) { t.x += (NEST.x - t.x) / left; t.z += (NEST.z - t.z) / left; t.vy -= 30 * DT; t.y = Math.max(0, t.y + t.vy * DT); t.yaw += wrap(0.6 - t.yaw) * 0.08; } else if (left === 0) { t.st = HOME; t.y = 0; t.vx = t.vz = t.vy = t.vt = t.vyaw = t.tilt = 0; t.sq = 14; this.ev.push({ t: 'boing', k: 'duck', v: 14 }, { t: 'quack' }); this.rings.push({ x: NEST.x, z: NEST.z, r: 1, max: 22, p: 1, wet: false, bike: false }); } return true; }
    if (t.k === 'otter' && t.job === 'slide' && g === 'slide' && !t.done && !this.hold0(t)) {
      if (this.sea(t.x, t.z)) { t.done = true; this.job.n++; t.st = FLOAT; t.t = 0; t.hz = 24 + (t.i % 3) * 2; t.hx = t.x + (this.r() - 0.5) * 8; t.roam = 5; t.tilt = 0; t.vz = 5; this.ev.push({ t: 'plop', k: 'otter', x: t.x, z: t.z }); this.ev.push({ t: 'slide', i: t.i }); this.feat('otter'); if (this.job.n === 1) this.bark('slide', t.x, t.z); return true; }
      // it goes wherever the wet goes, as long as that is not uphill
      let b = 0.14, bx = 0, bz = 0; for (const a of [0, 0.45, -0.45, 0.95, -0.95, 1.3, -1.3]) { const x = t.x + Math.sin(a) * 2, z = t.z + Math.cos(a) * 2, w = this.sea(x, z) ? 1 : Math.min(0.5, Math.max(this.wetAt(x, z), this.wetAt(t.x + Math.sin(a) * 3.4, t.z + Math.cos(a) * 3.4) * 0.8)) - Math.abs(a) * 0.08; if (w > b) { b = w; bx = Math.sin(a); bz = Math.cos(a); } }
      const v = Math.hypot(t.vx, t.vz); if (bz) { if (v < 1) { this.ev.push({ t: 'whee' }); t.n = 1; } t.vx += (bx * 14 - t.vx) * 0.14; t.vz += (bz * 14 - t.vz) * 0.14; this.trail[Math.round(t.z) + 40] = t.x; } else { t.vx *= 0.88; t.vz *= 0.88; t.x += clamp(QUEUE.x + ((t.i % 3) - 1) * 0.7 - t.x, -0.04, 0.04); const T = this.trail[Math.round(t.z) + 41] ?? this.trail[Math.round(t.z) + 43]; if (T !== undefined && this.job.n) { t.x += clamp(T - t.x, -0.07, 0.07); if (Math.abs(T - t.x) < 0.5) t.z += 0.05; } if (v < 0.6 && --t.wait <= 0) { t.wait = 26 + (t.i % 4) * 9; t.vy = 4.2; } }
      t.x += t.vx * DT; t.z += t.vz * DT; if (v > 0.6) t.yaw += wrap(Math.atan2(t.vx, t.vz) - t.yaw) * 0.3; else t.yaw += wrap(-t.yaw) * 0.1; t.tilt = 0; t.st = HOME; t.hx = t.tx = t.x; t.hz = t.tz = t.z; t.vy -= 30 * DT; t.y = Math.max(0, t.y + t.vy * DT); if (t.y <= 0) t.vy = 0; const m = this.m, d = Math.hypot(t.x - m.x, t.z - m.z); if (d < BODY_R + 0.4 && m.y < 1) { t.x = m.x + ((t.x - m.x) / (d || 1)) * (BODY_R + 0.4); t.z = m.z + ((t.z - m.z) / (d || 1)) * (BODY_R + 0.4); } return true;
    }
    if (t.role === 'officer') {
      const L = this.lim, m = this.m; t.st = HOME; t.tilt = 0; t.vx = t.vz = 0; t.vy -= 30 * DT; t.y = Math.max(0, t.y + t.vy * DT); if (t.y <= 0) t.vy = 0; t.cheer = 0; const face = Math.atan2(m.x - t.x, m.z - t.z);
      if (L.st === 6 || L.st === 8 || (L.st === 3 && L.test === 'close' && L.t > 40)) { /* pushing the trolley, standing at his tap, or having a really close look */ const x = L.st === 6 ? m.x + 4.1 : L.st === 8 ? SAFE.x + 5.6 : m.x + 4, z = L.st === 6 ? m.z : L.st === 8 ? SAFE.z + 1 : m.z + 2.6, d = L.st === 6 ? 0 : this.walkTo(t, x, z, 11); if (L.st === 6) { t.x = x; t.z = z; t.v = 6; t.yaw = -PI / 2; } else if (d < 0.2) { t.v = 0; t.yaw += wrap(face - t.yaw) * 0.2; } }
      else if (L.st === 1 || L.st === 5) { /* on the near side of the statue, where he can be seen, but not in the sea */ let z0 = clamp(m.z + 5.4, 5, 24); while (z0 > 5 && this.board.water(t.x, z0 + 0.9) > 0) z0 -= 0.5; t.z += clamp(z0 - t.z, -0.09, 0.09); const x = L.st === 5 ? 90 : clamp(m.x + 17, -22, 40); if (Math.abs(x - t.x) > 0.6) { const v = L.st === 5 ? 7 : 4.4 + clamp((x - t.x) * 0.8, 0, 10); t.x += clamp(x - t.x, -v * DT, v * DT); t.v = v; } else t.v = 0; t.yaw += wrap((L.st === 5 || t.v ? PI / 2 : PI * 0.9) - t.yaw) * 0.12; if (t.x > 80) t.off = true; }
      else { t.v = 0; if (L.st >= 3) t.yaw += wrap(face - t.yaw) * 0.3; else if (L.test === 'fake') t.yaw += 0.02; else t.yaw += Math.sin(this.t * 0.5) * 0.03; } t.hx = t.tx = t.x; t.hz = t.tz = t.z; return true;
    }
    if (t.job === 'cross' && g === 'cross' && !t.done && !this.hold0(t)) {
      const held = this.guard(), i = t.i % 6, side = i % 2 ? 1 : -1; if (t.wait > 0) t.wait--; const mid = t.z < -19.6 && t.z > -27; if (held && !mid && t.lane !== 3) { t.lane = 3; t.wait = 24 * this.toys.filter((o) => o.job === 'cross' && !o.done && o.i < t.i).length; } if (held) t.n = 0; else if (!mid && ++t.n > 70) { t.lane = 0; t.wait = 0; }
      const X = 5 + side * 4.3 + (i - 2.5) * 0.12, go = mid || (t.lane === 3 && t.wait <= 0), d = go ? this.walkTo(t, X, -31.5 - (i % 3), mid && !held ? 9 : 5.5) : this.walkTo(t, X + side * (i % 3) * 0.9, -17.6 + (i % 3) * 1.1, 4); if (d < 0.2 && !go && this.t % 50 === i * 7) t.vy = 4; t.st = HOME; t.tilt = 0; t.vy -= 30 * DT; t.y = Math.max(0, t.y + t.vy * DT); if (t.y <= 0) t.vy = 0; if (t.z < -28.5) { t.done = true; t.hx = t.tx = t.x; t.hz = t.tz = -32; this.job.n++; this.ev.push({ t: 'flip' }); t.cheer = 60; } return true;
    }
    return false;
  }
  /** is the Merlion standing on the zebra crossing */
  guard() { return Math.abs(this.m.x - 5) < 5.6 && Math.abs(this.m.z + 23.5) < 4.6; }
  private hold0(t: Toy) { return this.hold === t.i || t.st === LOOSE; }
  /** landed somewhere the water cannot follow: one more bounce, high over everything, brings it back to where it can be reached */
  private toss(t: Toy, x: number, z: number): boolean { const T = 2; if (++t.n > 4) { t.x = x; t.z = z; t.y = 6; t.n = 0; } t.vx = (x - t.x) / T; t.vz = (z - t.z) / T; t.vy = 15 * T; t.y += 0.1; t.st = LOOSE; t.t = 0; t.air = 0; this.ev.push({ t: living(t.k) ? 'whee' : 'boing', k: t.k, v: 9 } as Ev); return true; }
  /** a job's thing comes down on land: true when that settles it */
  private landed(t: Toy): boolean {
    const g = this.now?.id; if (this.free || t.job !== g || t.done) return false;
    if (g === 'durian') { t.lane = 0; t.vx = t.vz = 0; if (Math.abs(t.x - LORRY.x) < LORRY.rx + 0.4 && Math.abs(t.z - LORRY.z) < LORRY.rz + 0.4) { t.done = true; const n = this.job.n++; t.hx = LORRY.x - 2.4 + (n % 4) * 1.6; t.hz = LORRY.z - 0.8 + Math.floor(n / 4) * 1.6; t.x = t.hx; t.z = t.hz; t.y = t.hy = LORRY.h; t.st = HOME; t.vy = 3; t.sq = 10; this.ev.push({ t: 'load', i: t.i, n: n + 1 }); return true; } t.hx = clamp(t.x, 31, 49.5); t.hz = clamp(t.z, 36, 51); return false; }
    if (g === 'bus' && t.k === 'bus') { t.hx = clamp(t.x, -70, 60); t.hz = t.z; if (Math.hypot(t.x - BUSTOP.x, t.z - BUSTOP.z) < BUSTOP.r + 0.8) { t.done = true; t.hx = BUSTOP.x; t.hz = BUSTOP.z; t.hyaw = 0; t.st = RIGHT; t.t = 0; t.vx = t.vz = t.vt = t.vyaw = 0; t.tilt = wrap(t.tilt); this.job.n = 1; this.job.t = this.gt; this.ev.push({ t: 'boing', k: 'bus', v: 9 }); return true; } if (t.y > 2 || t.z < -40 || t.x < -74) return this.toss(t, STUCK.x, STUCK.z); return false; }
    if (g === 'wed') { t.hx = t.tx = t.x; t.hz = t.tz = t.z; t.hy = 0; if (t.y > 6 && Math.abs(t.x - ROOF.x) < ROOF.r + 1.5) { t.done = true; t.hx = t.tx = ROOF.x + (t.col ? 0.6 : -0.6); t.hz = t.tz = ROOF.z + 6.4; t.x = t.hx; t.z = t.hz; t.y = t.hy = ROOF_Y; t.st = HOME; t.vx = t.vz = t.vy = t.vt = t.vyaw = t.tilt = 0; t.yaw = 0; t.umb = false; t.wet = 0; t.cheer = 400; this.job.n++; this.ev.push({ t: 'flash', i: t.i }); if (this.job.n === 1) this.bark('wed1', t.x, t.z); return true; }
      // thrown somewhere the water cannot follow: one more bounce brings them back in front of the hotel
      if (t.x < -72 || t.x > -40 || t.z < -6 || t.z > 14) return this.toss(t, -57.5 + (t.col ? 1 : -1), 0); return false; }
    if (g === 'oil' && t.k === 'lid') { t.hx = t.x; t.hz = t.z; if (Math.hypot(t.x - WOK.x, t.z - WOK.z) < WOK.r + 0.8 && this.oil.on) { t.done = true; t.x = t.hx = WOK.x; t.z = t.hz = WOK.z; t.y = t.hy = 1; t.st = HOME; t.vx = t.vz = t.vy = t.vt = t.vyaw = t.tilt = 0; t.sq = 12; this.oil.on = 0; this.oil.f = 0; this.oil.lid = true; this.ev.push({ t: 'clang' }); this.rings.push({ x: WOK.x, z: WOK.z, r: 1, max: 34, p: 1.3, wet: false, bike: false }); this.cheers(WOK.x, 20, WOK.z); this.queue = []; if (this.line) this.line.left = 1; this.say('oilDone'); this.gather(); this.job.t = this.gt; this.job.n = 1; return true; } return false; }
    return false;
  }
  /** the boards round the football pitch: the ball stays on, and leaves only through a goal */
  private pitch(t: Toy) { const X = PITCH.rx - 0.75, Z = PITCH.rz - 0.8, dx = t.x - PITCH.x, dz = t.z - PITCH.z; if (Math.abs(dz) > Z) { t.z = PITCH.z + Math.sign(dz) * Z; t.vz *= -0.6; } if (Math.abs(dx) > X && Math.abs(dz) > 1.75) { t.x = PITCH.x + Math.sign(dx) * X; t.vx *= -0.7; } if (this.job.t && Math.abs(dx) > PITCH.rx - 0.2) { t.x = PITCH.x + Math.sign(dx) * (PITCH.rx - 0.2); t.vx = 0; }
    for (const k of this.toys) if (k.role === 'keeper' && k.st === HOME && this.job.n > 0 && !this.job.t && Math.hypot(t.x - k.x, (t.z - k.z) * 0.8) < 1.5 && t.vx * Math.sign(k.x - PITCH.x) > 0) { t.vx *= -0.75; t.vz = (this.r() - 0.5) * 8; t.vy = 4; k.cheer = 50; k.vy = 5; this.ev.push({ t: 'save' }); this.bark('save', t.x, t.z); }
    // for the last goal they put the duck in
    if (this.job.n === 2 && !this.job.t) { const k = this.toys.find((q) => q.k === 'duck')!, X = t.x - k.x, Z = t.z - k.z, d = Math.hypot(X, Z); if (k.st === LOOSE && k.y < 1.5 && d < 3.1) { t.x = k.x + (X / (d || 1)) * 3.1; t.z = k.z + (Z / (d || 1)) * 3.1; t.vx = (X / (d || 1)) * 9; t.vz = (Z / (d || 1)) * 5; k.sq = 16; this.ev.push({ t: 'boing', k: 'duck', v: 6 }); this.ev.push({ t: 'save' }); } if (k.st === LOOSE && Math.abs(k.x - PITCH.x) < 12) k.t = Math.min(k.t, 30); } }
  /** a goalkeeper paces its line once the first goal is in */
  private keep1(t: Toy) { if (this.now?.id !== 'goal' || !this.job.n) return; const z = PITCH.z + Math.sin(this.t * 0.045 + t.col) * 1.3; t.v = 2; t.z += clamp(z - t.z, -0.08, 0.08); t.x += clamp(t.hx - t.x, -0.06, 0.06); t.yaw = t.hyaw; }
  private ashore(t: Toy) { if (!t.done) { t.done = true; t.st = LOOSE; t.t = 0; t.air = 0; t.tax = 0; const T = 0.7; t.vx = (NEST.x - t.x) / T; t.vz = (NEST.z - t.z) / T; t.vy = 11; t.vt = 0; t.hx = NEST.x; t.hz = NEST.z; t.hy = 0; this.job.n = 1; this.job.t = this.gt; this.ev.push({ t: 'quack' }); this.feat('duck'); this.cheers(NEST.x, 20, NEST.z); this.queue = []; this.say('duckDone'); } }
  /** is somebody already in the piece of lane this vehicle wants */
  private busy(t: Toy) { for (const o of this.toys) if (o !== t && o.st === GO && o.path === t.path && o.dir === t.dir) { const L = (this.board.paths[t.path] as { len?: number }).len ?? 1; let d = Math.abs(o.s - t.s) % L; d = Math.min(d, L - d); if (d < (LONG[o.k] ?? 1) / 2 + (LONG[t.k] ?? 1) / 2 + 0.8) return true; } return false; }
  /** keep vehicles and boats out of one another: along the lane when they are driving, apart when they are not */
  private apart() {
    const by: Record<string, Toy[]> = {}; for (const t of this.toys) if (LONG[t.k] && t.st === GO) (by[`${t.path},${t.dir}`] ??= []).push(t);
    for (const k in by) { const L = by[k], P = this.board.paths[L[0].path], len = (P as { len?: number }).len ?? 1, d = L[0].dir; if (L.length < 2) continue; for (const t of L) t.s = P.loop ? ((t.s % len) + len) % len : t.s; L.sort((a, b) => (a.s - b.s) * d); for (let i = 0; i < L.length; i++) { const a = L[i], b = L[(i + 1) % L.length]; if (i === L.length - 1 && !P.loop) continue; let g = (b.s - a.s) * d; if (g < 0) g += len; const need = (LONG[a.k]! + LONG[b.k]!) / 2 + 0.7; if (g < need) { a.s -= d * Math.min(0.12, need - g); a.v = Math.min(a.v, b.v * 0.9); } } }
    for (const t of this.toys) { if (!LONG[t.k] || t.off || t.st === GO || t.i === this.hold || t.y > 1.5) continue; this.near(t.x, t.z, 5.5, (o, d) => { if (o === t || !LONG[o.k] || o.y > 1.5 || o.i === this.hold) return; const need = (LONG[t.k]! + LONG[o.k]!) * 0.52; if (d >= need) return; const q = d || 0.1, k = (need - d) * 0.3, ux = d ? (t.x - o.x) / q : 1, uz = d ? (t.z - o.z) / q : 0; if (t.job && t.done) return; t.x += ux * k; t.z += uz * k; }); }
  }
  private nudge(t: Toy, r: number) { const m = this.m; if (m.y > 1 || m.on) return; const dx = t.x - m.x, dz = t.z - m.z, d = Math.hypot(dx, dz) || 0.1, o = BODY_R + r - d; if (o > 0) { t.x += (dx / d) * o * 0.3; t.z += (dz / d) * o * 0.3; t.vx += (dx / d) * 0.6; t.vz += (dz / d) * 0.6; if (t.st === FLOAT) t.t = 0; } }
  /** the nearest point of a toy's path (it rejoins there) */
  private nearest(t: Toy): [number, number] { const P = this.board.paths[t.path], L = (P as { len?: number }).len ?? 1; if (t.t % 30 === 1 || t.t === 60) { let b = Infinity, bs = t.s; const s0 = t.s; for (let k = 0; k < 60; k++) { t.s = (k / 60) * L; const p = this.along(t, false), d = Math.hypot(p[0] - t.x, p[1] - t.z); if (d < b) { b = d; bs = t.s; } } t.s = b < Infinity ? bs : s0; if (LONG[t.k] && this.busy(t)) { const c = t.s; for (let q = 1; q < 14; q++) { const a = (q % 2 ? 1 : -1) * Math.ceil(q / 2) * 2.2; t.s = P.loop ? (((c + a) % L) + L) % L : clamp(c + a, 0, L); if (!this.busy(t)) break; } } } const p = this.along(t, false); return [p[0], p[1]]; }

  // ---- the rest of the world ----
  private world() {
    const F = this.flyer; F.a += F.w * DT; F.w = Math.max(0.12, F.w - (F.w - 0.1) * 0.0016); F.best = Math.max(F.best, F.w);
    if (this.t % 6 === 0) { const w = this.wet, k = this.stop === 2 && this.bow ? 0.988 : this.now?.id === 'slide' ? 0.9972 : 0.9985; for (let i = 0; i < w.length; i++) w[i] = this.raining ? Math.min(1, w[i] + 0.02) : w[i] * k; }
    if (this.eye && --this.eye.left <= 0) this.eye = null;
    if (this.pool.over > 0) { this.pool.over++; if (this.free && this.pool.over > 900) { this.pool.over = 0; this.pool.level = 0.2; } }
    // a lit pit grows back while nobody hoses it, and now and then throws a spark at the next one
    this.fires.forEach((f, i) => { if (f.f <= 0) return; f.t++; if (f.hot > 0) f.hot--; else f.hp = Math.min(1, f.hp + 0.0016); f.f += (0.45 + 0.55 * f.hp - f.f) * 0.08; if (f.t % 330 === 130 && !this.embers.length) this.spark(i); });
    for (const e of this.embers) { const A = this.board.pits[e.from], B = this.board.pits[e.to], k = Math.min(1, ++e.t / 190); e.x = A.x + (B.x - A.x) * k; e.z = A.z + (B.z - A.z) * k; e.y = 1.5 + Math.sin(k * PI) * 9; if (e.t === 190) { this.light(e.to); this.ev.push({ t: 'ember', hit: false }); } } this.embers = this.embers.filter((e) => e.t < 190);
    if (this.oil.on) { this.oil.on++; this.oil.f += (1 - this.oil.f) * 0.01; }
    if (this.roll.t) this.rolling();
    // the cloud goes where it is going, and its puffs keep their places in it
    const C = this.cloud; C.x += (C.tx - C.x) * C.v; C.y += (C.ty - C.y) * C.v; C.z += (C.tz - C.z) * C.v; C.k += (C.tk - C.k) * 0.035;
    for (const L of [this.smoke, this.haze]) L.forEach((p, i) => { if (p.hot > 0) p.hot--; if (!p.on) p.pop++; const b = L === this.haze ? 1 : 0.4; p.x = C.x + p.ox * C.k + Math.sin(this.t * 0.011 + i * 1.7) * b; p.y = Math.max(p.r * 0.6, C.y + p.oy * C.k + Math.cos(this.t * 0.013 + i * 2.1) * b * 0.8); p.z = C.z + p.oz * C.k; p.r = p.r0 * (0.35 + 0.65 * C.k); });
    for (const p of this.peeks) { if (p.hot > 0) p.hot--; if (!p.on) p.pop++; else p.y = p.oy + Math.sin(this.t * 0.09 + p.x) * 0.5; } if (this.gust > 0) this.gust--;
    if (this.raining > 0) { this.raining++; if (this.raining % 3 === 0) { const t = this.toys[Math.floor(this.r() * this.toys.length)]; if (t.k === 'person' && !t.umb) { t.umb = true; t.wet = 1; if (this.r() < 0.3) this.ev.push({ t: 'umb' }); this.feat('umb', this.toys.filter((q) => q.umb).length, true); } } }
  }

  private light(i: number) { const f = this.fires[i]; if (!f || f.done || f.f > 0) return; f.f = 0.3; f.hp = 1; f.t = 0; this.ev.push({ t: 'fire', i }); this.ev.push({ t: 'eek' }); }

  private spark(from: number) { const o = PITS.filter((j) => j !== from && !this.fires[j].done && this.fires[j].f <= 0); if (!o.length || this.now?.id !== 'fire') return; const A = this.board.pits[from]; o.sort((a, b) => Math.hypot(this.board.pits[a].x - A.x, this.board.pits[a].z - A.z) - Math.hypot(this.board.pits[b].x - A.x, this.board.pits[b].z - A.z)); this.embers.push({ from, to: o[0], t: 0, x: A.x, y: 1.5, z: A.z }); this.ev.push({ t: 'fire', i: from }); }
  /** the Flyer takes ten minutes off: down to the road, along the front, and home */
  private rolling() {
    const R = this.roll, k = ++R.t, z1 = -25, x1 = -46, ez = (u: number) => (u < 0.5 ? 2 * u * u : 1 - (2 - 2 * u) ** 2 / 2), x0 = R.x; let y = FLYER.r + 0.3;
    if (k <= 46) { const u = k / 46; R.z = FLYER.z + (z1 - FLYER.z) * u; y = FLYER.hub + (y - FLYER.hub) * u + Math.sin(u * PI) * 9; if (k === 1) this.ev.push({ t: 'wheel', k: 'off' }); if (k === 46) this.bang('land', 2.2); }
    else if (k <= 236) R.x = FLYER.x + (x1 - FLYER.x) * ez((k - 46) / 190); else if (k <= 250) { /* a look at the Esplanade */ } else if (k <= 440) R.x = x1 + (FLYER.x - x1) * ez((k - 250) / 190);
    else { const u = Math.min(1, (k - 440) / 46); R.z = z1 + (FLYER.z - z1) * u; y = y + (FLYER.hub - y) * u + Math.sin(u * PI) * 10; if (k === 486) this.bang('home', 1.6); }
    // it bounces as it goes, and hops right over a Merlion
    if (k > 46 && k <= 440) { const q = (k - 46) % 78; if (q === 0) this.bang('bump', 0.9); y += Math.sin((q / 78) * PI) * 2.6; const d = Math.abs(R.x - this.m.x); if (this.m.z < -14 && d < 13) R.up += (12 * (1 - d / 13) - R.up) * 0.2; else R.up *= 0.9; y += R.up; } else R.up = 0;
    R.y = y; this.flyer.a += (R.x - x0) / FLYER.r; if (k >= 486) { R.x = FLYER.x; R.y = FLYER.hub; R.z = FLYER.z; }
  }
  private bang(k: 'land' | 'bump' | 'home', p: number) { this.ev.push({ t: 'wheel', k }); this.rings.push({ x: this.roll.x, z: this.roll.z, r: 1, max: 16 + 14 * p, p, wet: false, bike: false }); if (this.rings.length > 8) this.rings.shift(); }
  /** the smoke from under the lid: it goes up, and it stays */
  private gather() { const C = this.cloud; C.x = C.tx = WOK.x; C.y = 3; C.ty = 17; C.z = WOK.z; C.tz = -24; C.tx = WOK.x + 5; C.k = 0.12; C.tk = 0.36; C.v = 0.012; this.smoke = this.puffs(22, 18, 9, 5); }
  private puffs(n: number, w: number, h: number, r: number): Puff[] { return Array.from({ length: n }, (_, i) => { const a = i * 2.4, u = Math.sqrt((i + 0.5) / n); return { x: 0, y: -99, z: 0, r: 0, ox: Math.cos(a) * u * w, oy: Math.sin(a) * u * h, oz: Math.sin(a * 3.1) * 3, r0: r + this.r() * 1.6, hp: 28, on: true, pop: 0, hot: 0 }; }); }
  /** where the cloud's face is, how big, and what it is doing */
  face(): { x: number; y: number; z: number; k: number } | null { const C = this.cloud; if (this.smoke.length) return this.smoke[0].on ? { x: C.x, y: C.y + 0.5, z: C.z + 4.2, k: Math.max(0, C.k * 1.15 - 0.16) } : null; if (!this.haze.length || (this.hazeOn < 0.05 && this.hazeMood !== 'happy')) return null; return { x: C.x, y: C.y + 1, z: C.z + 7 * C.k, k: C.k }; }

  // ---- the leave form ----
  /** how far along the present line is, 0 to 1, and what to print beside it */
  progress(): { k: number; text: string } {
    const n = (a: number, b: number) => ({ k: b ? Math.min(1, a / b) : 0, text: `${Math.min(a, b)} of ${b}` }), g = this.now, J = this.job;
    switch (g?.id) {
      case 'cub': return n(J.n, SPLOSH.length); case 'hide': { const L = this.lim, T = L.test; return { k: J.n ? 1 : L.st === 8 ? 0.8 + (0.2 * L.tap) / (TAPS.length + 1) : clamp((0.8 * (this.m.x + 50)) / (SAFE.x + 50), 0.02, 0.8), text: J.n ? '' : L.st === 8 ? (this.where() ? 'Back to the tap!' : !L.tap ? 'He has found the tap' : L.tap % 2 ? 'Tap ON. Hold the water!' : 'Tap OFF. Let go!') : L.st === 6 ? 'Being tidied away' : L.st === 4 ? 'He saw that!' : T === 'fountain' && L.st > 1 ? (this.m.spout ? 'Good. Keep it running…' : 'He wants a fountain. Hold the water!') : L.st === 3 ? 'He is looking. Do not move!' : L.st === 2 ? 'Careful…' : 'He is looking away. Go!' }; } case 'umb': return { ...n(J.n, NEED.umb!), text: `${Math.min(J.n, NEED.umb!)} of ${NEED.umb} umbrellas up` }; case 'class': case 'chope': case 'durian': case 'nuts': case 'slide': case 'cross': case 'wed': return n(J.n, NEED[g.id]!); case 'bikes': { const [a, b] = this.row, d = J.n ? b - a + 1 : this.toys.slice(a, b + 1).filter((q) => q.st === FALL).length; return { k: J.n ? 1 : d / (b - a + 1), text: d ? `${d} of ${b - a + 1} bikes` : '' }; } case 'tubs': { const T = this.tubs.find((q) => !q.done && q.level > 0.05); return { ...n(J.n, 3), text: T && T.level >= 0.8 ? 'That’s the line. Let go!' : `${J.n} of 3 tubs` }; } case 'domes': return n(this.splats.filter((q) => q.hp <= 0).length, this.splats.length); case 'photo': return { k: J.n === 0 ? J.k / 250 / 2 : J.n === 1 ? 0.5 + J.k / 200 : 1, text: J.n === 1 ? 'Now spout for the camera!' : J.k > 30 && !J.n ? 'Stay still…' : '' }; case 'goal': return { ...n(J.n, 3), text: `${J.n} of 3 goals` }; case 'fire': return { ...n(this.fires.filter((f) => f.done).length, NEED.fire!), text: `${this.fires.filter((f) => f.done).length} of ${NEED.fire} out` };
      case 'bus': case 'oil': { const D = g.id === 'bus' ? BUSTOP : WOK, t = this.toys.find((q) => q.job === g.id && (q.k === 'bus' || q.k === 'lid'))!, d = Math.hypot(t.x - D.x, t.z - D.z); return { k: J.n ? 1 : clamp(1 - d / 26, 0, 0.95), text: J.n ? '' : this.hold === t.i ? (d < D.r ? 'Over the ring. Let go!' : `${Math.round(d)} m to go`) : '' }; }
      case 'duck': { const t = this.toys.find((q) => q.k === 'duck')!; return { k: J.n ? 1 : clamp(1 - Math.hypot(t.x - NEST.x, t.z - NEST.z) / 21, 0, 0.95), text: J.n ? '' : `${Math.max(1, Math.round(this.board.water(t.x, t.z)))} m from the beach` }; }
      case 'flyer': { const k = this.roll.t ? 1 : clamp((this.flyer.w - 0.12) / (FLYER_FAST - 0.12), 0, 1); return { k, text: this.roll.t ? '' : `${Math.round(k * 100)}%` }; } case 'pool': return { k: this.pool.level, text: `${Math.round(this.pool.level * 100)}% full` };
      case 'drink': return { k: this.m.tank, text: '' }; case 'haze': { const d = this.haze.filter((s) => !s.on).length, k = this.hz < 2 ? (0.25 * d) / SIT : this.hz === 2 ? 0.25 + 0.1 * this.hide : Math.min(1, 0.55 + 0.45 * clamp((d - SIT) / (LAST - SIT), 0, 1)); return { k, text: this.hz === 2 ? 'It is hiding' : `${Math.round(k * 100)}% sky` }; }
    }
    return { k: 0, text: '' };
  }
  /** where the next thing is, for the marker and the edge arrow */
  where(): V3 | null {
    const m = this.m, g = this.now?.id, J = this.job; if (this.tank && m.tank <= 0.02 && !m.wet) return this.shoreFrom(m.x, m.z); const near = (L: Target[]) => { let b: V3 | null = null, d = Infinity; for (const T of L) { const q = Math.hypot(T.p[0] - m.x, T.p[2] - m.z); if (q < d) { d = q; b = T.p; } } return b; };
    switch (g) {
      case 'umb': return near(this.targets()); case 'cub': return J.t ? null : [SPLOSH[J.n][0], J.n > 3 ? CUB.h : 0, SPLOSH[J.n][1]]; case 'hide': return J.n || this.lim.st === 8 && Math.hypot(m.x - SAFE.x, m.z - SAFE.z) < SAFE.r + 3 ? null : [SAFE.x, 0, SAFE.z]; case 'tubs': return near(this.targets()); case 'cross': return this.guard() ? null : [5, 0, -23.5]; case 'bikes': return near(this.targets()); case 'wed': return this.drop() ? [ROOF.x, 11.5, ROOF.z + 4] : near(this.targets()); case 'bus': case 'oil': { if (J.n) return null; const D = this.drop(); return D ? [D.x, g === 'oil' ? 3 : 0.5, D.z] : near(this.targets()); }
      case 'class': return Math.hypot(m.x - LAWN.x, m.z - LAWN.z) < LAWN.r - 2 ? null : [LAWN.x + 5, 0, LAWN.z - 1]; case 'domes': return near(this.targets()); case 'photo': return Math.hypot(m.x - PHOTO.x, m.z - PHOTO.z) < PHOTO.r ? null : [PHOTO.x, 0, PHOTO.z]; case 'nuts': { let b: V3 | null = null, d = Infinity; for (const i of this.nuts) { const P = this.board.trees[i], q = Math.hypot(P.x - m.x, P.z - m.z); if (q < d) { d = q; b = [P.x, 5.2 * P.k, P.z]; } } return b; } case 'chope': return near(this.targets()) ?? (J.n < NEED.chope! ? [NAP.x, 1.5, NAP.z] : null); case 'goal': return J.t ? null : near(this.targets());
      case 'durian': { let b: Toy | null = null, d = Infinity; for (const t of this.toys) if (t.job === 'durian' && !t.done) { const q = Math.hypot(t.x - m.x, t.z - m.z); if (q < d) { d = q; b = t; } } if (!b) return null; const t = b as Toy, dx = t.x - LORRY.x, dz = t.z - LORRY.z, L = Math.hypot(dx, dz) || 1; return [t.x + (dx / L) * 3.6, 0, Math.min(t.z + (dz / L) * 3.6, 51)]; }
      case 'pool': return J.t ? null : near(this.targets()); case 'flyer': return this.roll.t ? null : RIM; case 'fire': return near(this.targets().filter((t) => t.kind === 'fire')); case 'drink': return this.shoreFrom(m.x, m.z); case 'slide': return this.lead();
      case 'duck': { if (J.n) return null; const t = this.toys.find((q) => q.k === 'duck')!, dx = t.x - NEST.x, dz = t.z - NEST.z, L = Math.hypot(dx, dz) || 1; return [t.x + (dx / L) * 6.5, 0, Math.min(t.z + (dz / L) * 6.5, 35)]; }
      case 'haze': return this.hazeMood === 'blow' || this.hz >= 4 ? null : near(this.targets());
    } return null;
  }
  /** Free Leave: the silly thing you are nearest to managing, and how near. Something in the jet first, then the best begun */
  almost(): { id: string; name: string; hint: string; k: number } | null {
    const F = (id: string) => FEATS.find((f) => f.id === id)!, has = (id: string) => this.got.includes(id), out = (id: string, hint: string, k: number) => ({ id, name: F(id).name, hint, k: clamp(k, 0, 1) });
    if (this.hold >= 0) { const t = this.toys[this.hold]; if (vehicle(t.k) && !has('roof') && this.floor(t.x, t.z, 12) > 2) return this.floor(t.x, t.z, t.y) > 2 ? out('roof', 'Over a roof. Let go!', 1) : out('roof', 'Not high enough yet. Keep the water on', 0.8); if (t.k === 'bus' && !has('bus')) return out('bus', `${(this.upN / TPS).toFixed(1)} of 3 seconds up`, this.upN / 180); if (t.k === 'duck' && !has('duck')) { const d = this.board.water(t.x, t.z); return out('duck', d > 0 ? `${Math.ceil(d)} m to dry land` : 'Over land. Let go!', 1 - d / 17); } if (vehicle(t.k) && !has('roof')) return out('roof', 'Carry it over a shophouse roof, then let go', 0.4); if (!has('keep')) return out('keep', `${(this.upN / TPS).toFixed(1)} of 8 seconds up`, this.upN / 480); }
    let b: (typeof FEATS)[number] | null = null, bk = 0; for (const f of FEATS) if (!has(f.id) && f.need > 1) { const k = (this.feats[f.id] ?? 0) / f.need; if (k > bk) { bk = k; b = f; } } if (b) return out(b.id, `${b.how}: ${this.feats[b.id]} so far`, bk);
    const left = FEATS.filter((f) => !has(f.id) && f.at !== (this.board.id === 'bay' ? 'coast' : 'bay')); if (!left.length) return null; const f = left[Math.floor(this.t / 900) % left.length]; return out(f.id, f.how, 0);
  }
  /** the ring on the floor for the present job: where to stand, or where to put something */
  ring(): { x: number; y: number; z: number; r: number; put: boolean } | null {
    const g = this.now?.id, J = this.job, R = (o: { x: number; z: number }, r: number, put = false, y = 0) => ({ x: o.x, y, z: o.z, r, put }), w = this.where(); if (this.free) return R(PAD[this.board.id], 4); if (this.phase !== 'play') return null;
    switch (g) { case 'bus': return J.n ? null : R(BUSTOP, BUSTOP.r, true); case 'oil': return J.n || !this.oil.on ? null : R(WOK, WOK.r, true); case 'wed': return R(ROOF, ROOF.r, true, ROOF_Y); case 'photo': return J.n < 2 ? R(PHOTO, PHOTO.r) : null; case 'cross': return R({ x: 5, z: -23.5 }, 5); case 'hide': return J.n ? null : R(SAFE, SAFE.r, true); case 'cub': return J.t ? null : R({ x: SPLOSH[J.n][0], z: SPLOSH[J.n][1] }, 3.4, true, J.n > 3 ? CUB.h : 0); case 'durian': return w ? R({ x: w[0], z: w[2] }, 3) : null; case 'duck': return w ? R({ x: w[0], z: w[2] }, 3.4, false, WATER_Y + 0.05) : null; case 'nuts': return w ? R({ x: w[0], z: w[2] }, 5) : null; case 'chope': return w && w[1] === 1.5 ? R(NAP, 6) : null; } return null;
  }
  /** little dials over the things that fill up or go out */
  dials(): { p: V3; k: number; kind: 'fire' | 'tub' | 'mouth' }[] {
    const out: { p: V3; k: number; kind: 'fire' | 'tub' | 'mouth' }[] = []; this.fires.forEach((f, i) => { if (f.f > 0) out.push({ p: [this.board.pits[i].x, 5.4, this.board.pits[i].z], k: 1 - f.hp, kind: 'fire' }); });
    if (this.now?.id === 'tubs') this.tubs.forEach((t) => { if (!t.done) out.push({ p: [t.x, 3.4, t.z], k: Math.min(1, t.level), kind: 'tub' }); }); if (this.hazeMood === 'inhale') { const F = this.face()!; out.push({ p: [F.x, F.y - 5 * F.k, F.z], k: 1 - this.mouthHp / 30, kind: 'mouth' }); } return out;
  }
  private shoreFrom(x: number, z: number): V3 { let b: V3 = [x, 0, z], d = Infinity; const B = this.board.walk; for (let i = B.x0 + 4; i < B.x1 - 4; i += 4) for (let j = B.z0; j < B.z1; j += 4) if (this.board.water(i, j) > 4) { const q = Math.hypot(i - x, j - z); if (q < d) { d = q; b = [i, 0, j]; } } return b; }
  private begin() { if (this.enzo >= 0) { this.toys[this.enzo].off = true; this.enzo = -1; } const g = this.now; if (!g) return; this.gt = 0; this.job = { n: 0, k: 0, t: 0 }; this.ev.push({ t: 'goal', id: g.id });
    if (g.id === 'cub') Object.assign(this.cub, { x: CUB.x, y: CUB.h, z: CUB.z, face: 0.75, air: 0, sq: 0, q: [] });
    if (g.id === 'hide') { const o = this.toys.findIndex((t) => t.role === 'officer'), t = this.toys[o]; this.lim = { ...this.lim, st: 1, t: 200, n: 0, seen: 0, i: o, cp: this.m.x, tags: 0, tap: 0, ok: 0, bye: -1, test: 'look' }; t.off = false; t.x = clamp(this.m.x + 20, -22, 26); t.z = 9; t.y = 0; }
    if (g.id === 'fire') { this.light(PITS[0]); this.light(PITS[1]); }
    if (g.id === 'durian') { let n = 0; for (const t of this.toys) if (t.job === 'durian' && t.off) this.spill(t, n++); }
    if (g.id === 'domes') { this.mess(4); this.job.k = 0; } if (g.id === 'nuts') { this.nuts = this.board.trees.map((t, i) => i).filter((i) => this.board.trees[i].palm && this.board.trees[i].z > 2).sort((a, b) => Math.hypot(this.board.trees[a].x - 10, this.board.trees[a].z) - Math.hypot(this.board.trees[b].x - 10, this.board.trees[b].z)).slice(0, 4); } if (g.id === 'slide') this.trail = []; if (g.id === 'cross' || g.id === 'bikes') for (const t of this.toys) if (t.job === 'cross' || t.k === 'bike') { t.lane = 0; if (t.i >= this.row[0] && t.i <= this.row[1] && g.id === 'bikes') { Object.assign(t, { st: HOME, t: 0, n: 0, x: t.hx, y: 0, z: t.hz, vx: 0, vy: 0, vz: 0, tilt: 0, vt: 0, yaw: t.hyaw, off: false }); } if (t.st === FALL) t.t = 999; if (t.job === 'cross' && t.st === FLOAT) { t.st = LOOSE; } } if (g.id === 'umb') for (const t of this.toys) if (t.role === 'tourist') { t.umb = false; t.wet = 0; }
    if (g.id === 'goal') { const b = this.ball(); b.x = b.hx; b.z = b.hz; b.y = 0; b.vx = b.vz = b.vy = 0; b.st = HOME; b.done = false; }
    if (g.id === 'class') { const c = this.toys.find((t) => t.role === 'coach')!; c.off = false; c.x = BUSTOP.x - 3; c.z = BUSTOP.z + 1; c.st = BACK; c.t = 0; c.cheer = 60; }
    if (STORY[g.id]) { this.queue = this.queue.filter((l) => l[0] === 'officer'); if (this.line) this.line.left = Math.min(this.line.left, 60); this.say(g.id); } }
  /** Officer Lim on the beach: st 0 not here, 1 looking away, 2 about to turn, 3 looking, 4 sure that something moved, 5 going home, 6 wheeling the statue back, 8 playing with the tap. tap: which turn of it, odd is on */
  lim = { st: 0, t: 0, n: 0, seen: 0, i: -1, test: 'look' as (typeof TURNS)[number], dur: 124, cp: -99, to: 0, tags: 0, tap: 0, ok: 0, bye: -1 };
  private endN = 0; /** the ending has been seen: the form can come out */ get over() { return this.phase === 'end' && this.endN >= 190; }
  gt = 0; /** ticks since the present line began */ get since() { return this.now?.id === 'oil' && !this.oil.on && !this.job.n ? 0 : this.gt; }
  private arrive() { this.begin(); if (this.stop === 1) { this.queue = []; this.say('coast'); } }
  /** the small one behind: it does what the big one just did */
  cub = { x: CUB.x, y: CUB.h, z: CUB.z, face: 0.75, air: 0, dx: 0, dz: 0, y0: 0, sq: 0, q: [] as [number, number, number][] }; private from = [0, 0];
  private cubStep() {
    const c = this.cub, J = this.job, m = this.m; if (c.sq > 0) c.sq--; if (this.now?.id === 'cub' && !J.t && this.gt - J.k === 600) this.say('cubHint');
    if (!c.air && c.q.length && --c.q[0][2] <= 0) { let [dx, dz] = c.q.shift()!; const P = SPLOSH[J.n]; if (P && this.now?.id === 'cub') { const gx = P[0] - c.x, gz = P[1] - c.z; const keen = clamp((this.gt - J.k - 540) / 900, 0, 1), L = Math.hypot(dx, dz) || 1, along = (gx * dx + gz * dz) / L, side = Math.abs(gx * dz - gz * dx) / L; if (along > 0 && (Math.hypot(gx - dx, gz - dz) < 5.4 + keen * 9 || (along < L && side < 3.6 + keen * 6))) { dx = gx; dz = gz; } } /* it wants the puddle: a hop that nearly gets there gets there */ c.air = 1; c.dx = dx; c.dz = dz; c.y0 = c.y; if (Math.hypot(dx, dz) > 0.5) c.face = Math.atan2(dx, dz); }
    if (!c.air) return; const T = 17, p = c.air++ / T; c.x = clamp(c.x + c.dx / T, -45.5, -25.4); c.z = clamp(c.z + c.dz / T, -8, 20);
    for (const [x, z, r] of [[m.x, m.z, m.y < 4 ? BODY_R + 1 : 0], [PLINTH.x, PLINTH.z, PLINTH.r + 0.9]]) { const dx = c.x - x, dz = c.z - z, d = Math.hypot(dx, dz) || 0.1; if (d < r) { c.x = x + (dx / d) * r; c.z = z + (dz / d) * r; } }
    const home = Math.hypot(c.x - CUB.x, c.z - CUB.z) < CUB.r + 0.4, fl = home ? CUB.h : 0; c.y = c.y0 + (fl - c.y0) * p + 3.6 * 4 * p * (1 - p); if (c.air <= T) return; c.air = 0; c.y = fl; c.sq = 14; if (c.q.length > 1) c.q.length = 1;
    const P = SPLOSH[J.n], hit = this.now?.id === 'cub' && !J.t && Math.hypot(c.x - P[0], c.z - P[1]) < (J.n > 3 ? 3.5 : 4); /* wider than the big one, so standing in the puddle yourself does not keep the small one out */ this.ev.push({ t: 'cub', in: hit }); if (!hit) return;
    J.n++; J.k = this.gt; this.ev.push({ t: 'count', n: J.n + 2 }); this.rings.push({ x: P[0], z: P[1], r: 0.5, max: 9, p: 0.4, wet: false, bike: false }); if (J.n < SPLOSH.length) { if (J.n < 5) this.ev.push({ t: 'plop', k: 'person', x: P[0], z: P[1] }); if (J.n === 2) this.say('cub2'); } else { c.x = CUB.x; c.z = CUB.z; c.y = CUB.h; c.q = []; J.t = this.gt; this.cheers(c.x, 12, c.z); this.queue = []; this.say('cubDone'); }
  }
  /** grandmother's footsteps, with a statue. Each time he turns round he has another idea; caught, the statue is wheeled back */
  private limWalk() {
    const L = this.lim, m = this.m, J = this.job, go = (st: number, t: number) => { L.st = st; L.t = t; }, tell = (k: string) => { this.queue = []; if (this.line) this.line.left = 1; this.say(k); }; if (L.st === 0 || L.st === 5) return;
    const away = Math.hypot(m.x - SAFE.x, m.z - SAFE.z);
    // at the jetty there is a tap, and he likes a tap. It is the statue that has to follow it
    if (L.st === 8) {
      const on = L.tap > 0 && L.tap % 2 === 1, right = away < SAFE.r + 3 && (on ? m.spout > 0 : !m.spout); L.t++; if (right) L.ok++; if (L.tap === 0 ? L.t > 170 && !this.line : L.ok > 34 && L.t > TAPS[L.tap - 1]) { if (++L.tap > TAPS.length) { J.n = 1; J.t = 1; L.tap = 0; go(5, 0); this.queue = []; if (this.line) this.line.left = Math.min(this.line.left, 8); this.cheers(m.x, 14, m.z); this.say('hideDone'); return; } L.t = 0; L.ok = 0; this.ev.push({ t: 'tap', on: L.tap % 2 === 1 }); if (STORY[`tap${L.tap}`]) tell(`tap${L.tap}`); }
      else if (L.tap && L.t % 200 === 199 && away < SAFE.r + 3) tell(on ? 'airlock' : 'leak'); return;
    }
    if (away < SAFE.r && !m.air && L.st < 3) { go(8, 0); L.tap = 0; L.ok = 0; tell('tap'); return; }
    for (const x of POSTS) if (m.x > x && x > L.cp) L.cp = x; const T = (L.test = TURNS[L.n % TURNS.length]);
    if (L.st === 6) { const k = L.t--; if (k > 0) { const d = (L.to - m.x) / k; m.x += d; m.z += clamp(7 - m.z, -0.05, 0.05); m.y = 0.7; m.idle = 0; } else { m.y = 0; this.ev.push({ t: 'cart', on: false }); go(1, 100); } return; }
    if (L.st === 1 && T === 'fake' && L.bye !== L.n) { L.bye = L.n; L.t = 156; tell('fake'); } // he says goodbye first, and means none of it
    L.t--; if (L.st === 1 && L.t <= 0) { go(2, T === 'fake' ? 34 : T === 'fountain' ? 84 : 46); this.ev.push({ t: 'hm' }); if (T === 'fountain') tell(L.n < 3 ? 'fount' : 'fount2'); }
    else if (L.st === 2 && L.t <= 0) { go(3, (L.dur = T === 'fountain' ? 150 : T === 'close' ? 330 : T === 'fake' ? 104 : 124)); this.ev.push({ t: 'look' }); if (T === 'close') tell('close'); if (T === 'fake') tell('aha'); }
    else if (L.st === 3) {
      const since = L.dur - L.t, bad = T === 'fountain' ? since > 40 && L.t > 6 && (!m.spout || m.air > 0) : since > 16 && (m.air > 0 && since - m.air > 8 || m.spout > 20 && since > 34);
      if (bad) { go(4, 84); L.seen++; this.toys[L.i].vy = 6; this.ev.push({ t: 'spotted' }); tell(`seen${(L.seen - 1) % 3}`); }
      else if (T === 'close' && L.t === 90) { L.tags++; this.ev.push({ t: 'tag' }); } else if (T === 'look' && L.t === 92 && !this.queue.length && (!this.line || this.line.who === 'officer')) this.say(`look${L.n % 5}`); else if (T === 'fountain' && since === 60) this.say('fountOk'); else if (L.t <= 0) { L.n++; go(1, TURNS[L.n % TURNS.length] === 'fake' ? 46 : 56); this.ev.push({ t: 'phew' }); }
    } else if (L.st === 4 && L.t <= 0) { L.to = Math.max(L.cp, Math.min(m.x - 5, Math.max(L.cp, m.x - 17))); L.to = Math.max(this.board.walk.x0 + 4, Math.min(L.to, m.x - 5)); go(6, 100); m.air = 0; this.ev.push({ t: 'cart', on: true }); tell(`cart${(L.seen - 1) % 3}`); }
  }
  private finish() { const g = this.now!; this.ev.push({ t: 'done', id: g.id }); this.cheers(this.m.x, 40, this.m.z); this.goal++; if (this.goal >= this.goals.length) { this.setPhase(this.stop === 2 ? 'end' : 'stamp'); if (this.stop < 2) this.ev.push({ t: 'stamp', stop: this.stop }); } else this.begin(); }
  private phone(k: string) { this.ev.push({ t: 'ring' }); this.say(k); }
  private story() {
    if (this.free) { if (this.phase === 'leap' && this.pt > 75 && this.go) { const id = this.go; this.go = null; this.travel(id); return; } if (!this.after && this.phase === 'play' && this.t % 900 === 0 && this.splats.length && this.splats.every((s) => s.hp <= 0) && this.board.id === 'bay') { this.mess(); this.ev.push({ t: 'poop' }); } return; }
    if (this.phase === 'stamp' && this.pt > 230) { this.setPhase('leap'); this.ev.push({ t: 'leap' }); }
    if (this.phase === 'leap' && this.pt > 75) { this.stop++; this.goal = 0; this.load(STOPS[this.stop].board); const m = this.m; if (this.stop === 2) { m.x = m.px = 14; m.z = m.pz = 26; m.face = m.dir = 2.9; m.on = false; this.tank = true; m.tank = 1; this.summon(); } else { this.tank = true; m.tank = 0; } m.y = m.py = 74; this.setPhase('drop'); }
    if (this.phase !== 'play' && this.phase !== 'end') return; const g = this.now, J = this.job, need = g ? NEED[g.id] : 0; this.gt++;
    if (this.stop === 0 && this.phase === 'play' && this.stats.hops === 6 && this.called === 0) { this.called = 1; this.plinth = 1; }
    if (this.phase === 'end') { if (this.pt === 150) this.say('end'); if (this.pt > 200 && !this.line && !this.queue.length) this.endN++; if (this.endN === 100) { this.ev.push({ t: 'hop', big: false, wet: false }); this.cheers(PLINTH.x, 60, PLINTH.z); } if (this.endN === 190) this.ev.push({ t: 'stamp', stop: 2 }); return; } if (!g) return;
    // Officer Lim rings when there is a quiet moment
    if (this.called === 1 && g.id === 'chope' && this.gt === 240) { this.called = 2; this.phone('call1'); } if (this.called === 2 && g.id === 'goal' && this.gt === 200) { this.called = 3; this.phone('call2'); } if (this.called === 3 && g.id === 'slide' && this.gt === 420) { this.called = 4; this.phone('call3'); } if (this.called === 4 && this.stop === 2 && this.hz === 3 && this.gt > 60 && !this.line && !this.queue.length) { this.called = 5; this.phone('call5'); }
    switch (g.id) {
      case 'hop': if (this.stats.hops >= 3) this.finish(); break;
      case 'umb': case 'class': case 'chope': case 'durian': case 'slide': case 'wed': case 'cross': if (g.id === 'class') { if (!J.k && this.gt > 150 && this.wanted) { J.k = 1; this.call(); } if (J.n >= need! && J.t < 1000) { J.t = 1000; this.queue = []; this.say('class8'); } } if (g.id === 'chope' && J.n === need! - 1 && !J.k && !this.toys.find((t) => t.role === 'sleeper')!.done) { J.k = 1; this.queue = []; this.say('chope7'); } if (g.id === 'slide' && J.n === 6 && this.enzo < 0) { const t = this.toys.find((q) => q.k === 'otter' && q.off)!; this.enzo = t.i; t.off = false; t.x = QUEUE.x; t.z = QUEUE.z - 1; t.y = 9; t.vx = t.vz = 0; t.vy = 4; this.queue = []; this.say('enzoGo'); } if (g.id === 'durian' && J.n === 5 && !J.k) { J.k = 1; this.say('durian5'); } if (J.n >= need! && ++J.t > (g.id === 'class' ? 1130 : g.id === 'slide' ? 110 : 70)) { if (this.enzo >= 0) { this.toys[this.enzo].off = true; this.enzo = -1; } this.finish(); } break;
      case 'bus': if (J.n && this.gt - J.t > 80) this.finish(); break;
      case 'domes': if (this.splats.every((q) => q.hp <= 0)) { if (!J.k) { J.k = 1; J.t = this.gt; } else if (J.k === 1 && this.gt - J.t === 45) { J.k = 2; this.splats.push(this.splatAt(1, 1.3, 0.75)); this.ev.push({ t: 'poop' }); this.say('again'); } else if (J.k === 2) this.finish(); } break;
      case 'bikes': { const [a, b] = this.row, last = this.toys[b]; if (!J.k) { if (this.toys[a].st === FALL) J.t++; if (last.st === FALL && last.t > 9 || J.t > 720) { J.k = 1; J.n = 1; J.t = this.gt; this.tip(); this.queue = []; if (this.line) this.line.left = 1; this.say('bikes2'); } } else if (this.gt - J.t > 170) this.finish(); break; }
      case 'cub': this.cubStep(); if (J.t && this.gt - J.t > 170) this.finish(); break;
      case 'hide': this.limWalk(); if (J.t && ++J.t > 300) this.finish(); break;
      case 'tubs': for (const [i, T] of this.tubs.entries()) if (!T.done && ++T.quiet > 26 && T.level >= 0.8) { T.done = true; J.n++; this.ev.push({ t: 'tub', i, over: false }); this.cheers(T.x, 4, T.z); } if (J.n >= 3 && ++J.t > 60) this.finish(); break;
      case 'nuts': if (J.n >= need! && ++J.t > 90) this.finish(); break;
      case 'photo': { const at = Math.hypot(this.m.x - PHOTO.x, this.m.z - PHOTO.z) < PHOTO.r && !this.m.air; const still = at && this.m.idle > 6 && !this.m.spout;
        if (J.n === 0) { if (still) { if (J.k++ === 30) this.say('photo3'); } else { if (J.k > 60) this.bark('moved', this.m.x, this.m.z); J.k = Math.min(J.k, 20); } if (J.k === 250) { J.n = 1; J.k = 0; this.ev.push({ t: 'snap' }); this.queue = []; this.say('photoB'); } }
        else if (J.n === 1) { if (at && this.m.spout) J.k++; if (J.k === 100) { J.n = 2; J.k = 0; this.ev.push({ t: 'snap' }); this.queue = []; this.say('photoC'); } } else if (++J.k > 110) this.finish(); break; }
      case 'pool': if (this.pool.level >= 1) { J.t = 1; if (this.pool.over === 2) this.say('poolDone'); if (this.pool.over > 260) this.finish(); } break;
      case 'goal': if (J.t && ++J.t > 90) { if (J.n >= 3) this.finish(); else { if (J.n === 2) { const k = this.toys.find((q) => q.k === 'duck')!; k.x = PITCH.x + this.side * (PITCH.rx - 1.6); k.z = PITCH.z; k.y = 9; k.st = LOOSE; k.t = 0; k.air = 0; k.vx = k.vz = k.vt = k.vyaw = k.tilt = 0; k.vy = 0; k.tax = 0; k.yaw = -this.side * PI / 2; this.ev.push({ t: 'quack' }); } const b = this.ball(); J.t = 0; b.x = b.hx; b.z = b.hz; b.y = 5; b.vx = b.vz = b.vy = 0; b.st = LOOSE; b.t = 0; b.done = false; } } break;
      case 'flyer': if (!this.roll.t && this.flyer.w >= FLYER_FAST) { this.roll.t = 1; this.queue = []; this.say('roll'); } if (this.roll.t === 250) this.say('roll2'); if (this.roll.t === 486) { this.cheers(FLYER.x, 60, FLYER.z); this.roll.t = 487; J.t = this.gt; } if (this.roll.t > 486) { this.roll.t = 487; if (this.gt - J.t === 30) this.phone('call4'); if (this.gt - J.t > 330) { this.roll.t = 0; this.finish(); } } break;
      case 'drink': if (this.m.tank >= 1) { this.say('drank'); this.finish(); } break;
      case 'fire': { const out = this.fires.filter((f) => f.done).length, lit = this.fires.some((f) => f.f > 0); if (out >= NEED.fire! && !lit && !this.embers.length) { if (++J.t > 50) this.finish(); } else { J.t = 0; if (!lit && !this.embers.length && this.gt > 60) this.light(PITS.find((i) => !this.fires[i].done)!); } break; }
      case 'oil': if (this.gt === 100) { this.oil.on = 1; this.oil.f = 1.5; this.ev.push({ t: 'oil', wet: false }); this.ev.push({ t: 'eek' }); this.rings.push({ x: WOK.x, z: WOK.z, r: 1, max: 30, p: 1.2, wet: false, bike: false }); this.say('oilGo'); } if (J.n && this.gt - J.t > 230) this.finish(); break;
      case 'duck': if (J.n) { if (this.gt - J.t === 200) { this.say('gather'); this.cloud.tk = 0.55; } if (this.gt - J.t === 430) { this.cloud.tz = -90; this.cloud.ty = 44; this.cloud.v = 0.008; } if (this.gt - J.t > 600) this.finish(); } break;
      case 'haze': this.fight(); break;
      case 'bow': this.bow++; if (this.bow === 170) this.ev.push({ t: 'rainbow' }); if (this.bow === 220) { this.ev.push({ t: 'bowland' }); this.rings.push({ x: 0, z: -20, r: 1, max: 110, p: 1.7, wet: false, bike: false }); this.freeze = 6; for (const t of this.toys) if (t.umb && this.r() < 0.7) t.wet = Math.min(t.wet, 0.3); } if (this.bow > 460) this.finish(); break;
    }
  }
  // ---- the Haze ----
  /** a cloud that has found a warm place. It sits, hides, sulks, blows and grows back, and says so each time */
  private summon() { const C = this.cloud; C.x = C.tx = 26; C.y = C.ty = 21; C.z = C.tz = -31; C.k = C.tk = 1; C.v = 0.02; this.smoke = []; this.haze = this.puffs(HAZE_N, 27, 12, 5.2); this.haze.forEach((p, i) => { if (i % 3 === 2) p.oz -= 6; }); this.hazeOn = 1; this.hazeMood = 'grump'; this.hz = 0; this.hide = 0; this.bt = 0; this.coughs = 0; this.grew = 0; }
  private popped() { return this.haze.filter((p) => !p.on); }
  private peek() { const H = HIDES[this.hide], C = this.cloud; C.tx = H.x; C.ty = H.y; C.tz = H.z; C.tk = H.k; C.v = 0.05; this.peeks = H.peeks.map(([x, y, z]) => ({ x, y, z, r: 3.4, ox: x, oy: y, oz: z, r0: 3.4, hp: 13, on: true, pop: 0, hot: 0 })); this.hazeMood = 'hide'; this.ev.push({ t: 'poof', x: H.x }); this.bt = 0; }
  private fight() {
    const C = this.cloud, gone = this.popped().length, near = (n: number) => { const F = this.face()!; return this.haze.filter((p) => p.on).sort((a, b) => Math.hypot(a.x - F.x, a.y - F.y) - Math.hypot(b.x - F.x, b.y - F.y)).slice(0, n); }; this.bt++;
    if (this.hz === 0) { C.tx = 26 + Math.sin(this.gt * 0.009) * 16; if (gone >= SIT) { this.hz = 1; this.bt = 0; this.hazeMood = 'tickle'; this.queue = []; this.say('haze1'); } }
    else if (this.hz === 1) { if (this.bt > 150) { this.hz = 2; this.hide = 0; this.peek(); this.say(HIDES[0].say); } }
    else if (this.hz === 2) { if (this.bt === 260) this.bark('hide', this.m.x, this.m.z); if (this.peeks.every((p) => !p.on)) { if (this.hazeMood === 'hide') { this.hazeMood = 'tickle'; this.bt = 0; this.ev.push({ t: 'found' }); } if (this.bt > 55) { this.hide++; if (this.hide < HIDES.length) { this.peek(); this.queue = []; this.say(HIDES[this.hide].say); } else { this.hz = 3; this.peeks = []; this.bt = 0; this.hazeMood = 'grump'; C.tx = 0; C.ty = 19; C.tz = -30; C.tk = 0.85; C.v = 0.03; this.queue = []; this.say('sulk'); this.ev.push({ t: 'poof', x: 0 }); } } } }
    else if (this.hz === 3) {
      if (this.hazeMood !== 'inhale') C.tx = clamp(this.m.x + (this.m.x > 0 ? -16 : 16) + Math.sin(this.gt * 0.007) * 10, -34, 34);
      if (this.hazeMood === 'grump' && this.bt > 380) { this.hazeMood = 'inhale'; this.bt = 0; this.mouthHp = 30; this.ev.push({ t: 'inhale' }); if (!this.coughs && !this.grew) { this.queue = []; if (this.line) this.line.left = 1; } this.say(this.coughs + this.grew ? 'hoo' : 'inhale'); }
      if (this.hazeMood === 'inhale') { if (this.mouthHp <= 0) { this.hazeMood = 'cough'; this.bt = 0; this.coughs++; this.gust = 44; this.ev.push({ t: 'cough' }); near(9).forEach((p) => { p.on = false; p.pop = 1; }); this.queue = []; if (this.line) this.line.left = 1; this.say(this.coughs > 1 ? 'cough2' : 'cough'); } else if (this.bt > 230) { this.hazeMood = 'blow'; this.bt = 0; this.gust = 105; this.ev.push({ t: 'blow' }); this.ev.push({ t: 'eek' }); } }
      if (this.hazeMood === 'blow' && this.bt > 105) { this.hazeMood = 'grump'; this.bt = 0; if (this.grew < 3) { const L = this.popped().slice(0, 7); L.forEach((p) => { p.on = true; p.hp = 20; p.pop = 0; }); this.ev.push({ t: 'grow' }); this.queue = []; this.say(['grow', 'grow2', 'grow3'][this.grew]); } this.grew++; }
      if (this.hazeMood === 'cough' && this.bt > 100) { this.hazeMood = 'grump'; this.bt = 0; }
      if (gone >= LAST && this.hazeMood !== 'blow' && this.hazeMood !== 'inhale' && this.coughs + this.grew > 0) { this.hz = 4; this.bt = 0; this.hazeMood = 'sneeze'; this.queue = []; this.say('haze2'); C.tx = 0; }
      else if (gone >= LAST && this.hazeMood === 'grump') this.bt = Math.max(this.bt, 381);
    } else if (this.hz === 4) { if (this.bt === 120) { this.gust = 70; this.ev.push({ t: 'sneeze' }); this.ev.push({ t: 'eek' }); } if (this.bt === 215) { this.hazeMood = 'cry'; this.say('haze3'); } if (this.bt === 330) { this.hz = 5; this.bt = 0; this.raining = 1; this.ev.push({ t: 'rain' }); this.say('rain'); } }
    else { if (this.bt % 22 === 0) { const p = this.haze.filter((q) => q.on).pop(); if (p) { p.on = false; p.pop = 1; } } this.hazeOn = Math.max(0, 1 - this.bt / 400); if (this.bt > 440) { this.raining = 0; this.hazeOn = 0; this.hazeMood = 'happy'; for (const p of this.haze) p.on = false; C.tx = -14; C.ty = 30; C.tz = -30; C.tk = 0.6; this.queue = []; this.say('bow'); this.finish(); } }
  }
  /** Free Leave: go to the other board  */
  travel(id: BoardId) { this.stop = 0; this.load(id); const m = this.m; m.on = false; m.y = m.py = 74; if (id === 'bay') { m.x = m.px = 46; m.z = m.pz = 14; } else { m.x = m.px = -50; m.z = m.pz = 8; } this.setPhase('drop'); }
  /** Leave the plinth without the ceremony of a stop (tests, and a saved game): begin at this stop */
  jump(stop: number) { this.stop = stop; this.goal = 0; this.phase = 'leap'; this.pt = 76; this.stop = stop - 1; this.queue = []; this.line = null; }
}
const FAR = 'Too far, it only spits so far. Hop closer first.', LOW = 'Not high enough! It has to be ABOVE the roof first.', THINKER = 30;
/** holes in the Haze before it gets up, and before it gives in */
const ROOF_Y = 10.6, SIT = 13, LAST = 46;
/** the save: what has been done on leave, and how far the form is */
export interface Save { v: 1; stop: number; done: boolean; got: string[]; muted: boolean; calm: boolean; best: number }
export const freshSave = (): Save => ({ v: 1, stop: 0, done: false, got: [], muted: false, calm: false, best: 0 });
export function parseSave(s: string | null): Save { try { const o = JSON.parse(s ?? '') as Save; if (o?.v !== 1) return freshSave(); return { ...freshSave(), ...o, stop: clamp(Math.floor(+o.stop || 0), 0, 2), got: Array.isArray(o.got) ? o.got.filter((g) => FEATS.some((f) => f.id === g)) : [] }; } catch { return freshSave(); } }
