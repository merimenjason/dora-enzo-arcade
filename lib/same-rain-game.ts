// Same Rain: the rules. After the rain, the reflection in a wet street in Geylang Serai is the same spot in 1965. Dora
// walks tonight's street; under her feet, upside down and touching her soles, Enzo walks the kampong that stood there.
// The two share one x (one set of keys moves both) and each has their own height and their own things in the way. What is
// changed in 1965 changes tonight at once. No fail state, no timers. Deterministic, no DOM, fixed 60 ticks.
// Drawing is in lib/same-rain-scene.ts.
export const TPS = 60, SAVE_KEY = 'same-rain-v2';
export type Era = 'now' | 'then';
export type Who = 'dora' | 'enzo';
export interface Input { left?: boolean; right?: boolean; up?: boolean; down?: boolean; act?: boolean; /** the thumb key: does the thing here if there is one, or else hops */ space?: boolean }
export const SPEED = 6.2, SAIL = 8.2, SAIL_BACK = 12, HOP = 11.6, GRAV = 32, FLOAT = 5.2, /** under the open umbrella she drifts: this much of her walking speed, everywhere */ DRIFT = 0.45, STEP = 0.45, HALF = 0.35, TALL = 1.5, BOUNCE = 13.6, BOUNCE_UP = 15.6;
/** how long the hands take, then how long the present takes to answer */
export const PEEK = 190, SINK = 34, TOSS = 60, HANDS = 26, CHANGE = 122, REACH = 1.75, REARM = 45;

/** the street, left to right (metres) */
export const L = {
  left: 1.2, right: 391,
  tree1: 20.3, hoarding: [22, 22.7, 4.8] as const,
  mural: 31,
  // a stack of fruit crates across the pavement: too high to walk over, and just right to hop
  box: [40.6, 41.9, 1.3] as const,
  // the old fig that fills tonight's street, the three holes its seedling could go in, and the gangway lying over the middle one
  fig: 58.2, holeBack: 62.3, gangway: [64, 77.4] as const, holeMid: 74.8, holeEdge: 78.5, pit: [80.1, 95.1] as const, bridge: 95.6,
  sapTin: 100.6, palmTin: 103.5, boatPost: 106.5, river: [107.9, 137.9] as const, canal: [109.9, 120.4] as const, mound3: 140.9, tall: [144.9, 146.3, 8.3] as const,
  hens: 152.9,
  dryA: [159.9, 174.9] as const, bucket: 163.1, stall: 168.9, gate: [174.9, 175.8, 4.2] as const,
  drainC: 196.9, dryC: [193.9, 214.5] as const, buffalo: [202.5, 206.7, 3] as const, tap: 209.2, tin4: 211.8,
  dryB: [223.9, 244.9] as const, cord: 227.5, mound4: 233.5, drainB: 237.3, fence: [239.3, 239.8, 3.3] as const, wall: [240.5, 241.9, 5] as const,
  // the lock: one lot of water between two dips, three wheels on one pipe, and in 1965 a fence in the first and a loaded cart in the second
  dipD: [248, 263] as const, dipE: [263, 286] as const, tin5: 254.6, wheels: [258, 264.8, 275.2] as const, fence2: [260.6, 261.1, 3.3] as const, cart: [268.8, 272.4, 3.1] as const, mound5: 279.2, wall2: [283, 284.4, 5] as const,
  // two walls and two tins: one tree to get over the first, and the right one still in his arms for the second
  sapTin2: 290.2, palmTin2: 293.2, mound6: 297.4, wallA: [299.3, 300.5, 5] as const, crates: [[300.5, 302.4, 3.4], [302.4, 304.3, 1.7]] as const, mound7: 311, wallB: [315, 316.4, 8.3] as const,
  // the river that is still there: a boat with earth in it, a flyover across the middle, and no hole on the far bank
  tin6: 321.4, river2: [328, 354] as const, flyover: [337, 345, 6.3, 7.7] as const, wallC: [357.6, 359, 8.3] as const,
  cat: 367, deep: [371, 391] as const, stop: 382.5, girl: 383.95,
} as const;
export const BOAT_HALF = 3, BOAT_MIN = L.river[0] + BOAT_HALF, BOAT_MAX = L.river[1] - BOAT_HALF, DECK_NOW = 1.5, DECK_THEN = 0.35;
/** the second boat's ends; and how near the flyover its mast of a tree can come */
export const PUNT_MIN = L.river2[0] + BOAT_HALF, PUNT_MAX = L.river2[1] - BOAT_HALF, CLEAR = 0.9, /** and its deck tonight, a lower one */ PUNT_DECK = 0.95;
/** the bazaar's canopies: x0, x1, height. They bounce. */
export const CANOPIES: readonly (readonly [number, number, number])[] = [[167.3, 170.6, 1.7], [171.2, 174.6, 1.9], [176.7, 179.8, 2.6], [180.6, 183.7, 1.9], [184.5, 187.6, 2.4], [188.4, 191.5, 1.7]];
/** where each part starts (Continue, and the tests) */
export const STARTS = [3.6, 52, 98.9, 156.9, 192.9, 244.6, 287.4, 319, 363] as const;

export type PlantId = 'tree1' | 'fig' | 'sap' | 'palm' | 'tree4' | 'tree5' | 'sap2' | 'palm2' | 'palm3';
/** the patches of street that are dry, or can be: under the covered way, the drained dip, under the big canopy, and the lock's two dips */
export type ZoneId = 'A' | 'B' | 'C' | 'D' | 'E';
export interface Zone { x0: number; x1: number; src: number; k: number; wet: boolean }
export type ThingId = PlantId | 'mural' | 'boat' | 'hens' | 'bucket' | 'stall' | 'cord' | 'drainB' | 'drainC' | 'tap' | 'wheel' | 'cat' | 'granny' | 'girl';
/** `holes` are the places it may go; `mound` is where it is, or was last */
export interface Plant { id: PlantId; tin: number; mound: number; holes: readonly number[]; state: 'tin' | 'carried' | 'planted'; k: number; h: number; reach: readonly [number, number]; palm?: boolean }
/** how far a tree's bough goes, left and right of its trunk, when it grows in the hole at `at`. What is painted and what is
 * solid both come from here. At the very edge of the worksite the piles have cut the fig's roots: a short bough, a hopeless gap */
export const bough = (p: Plant, at = p.mound): readonly [number, number] => [p.reach[0], p.id === 'fig' && at === L.holeEdge ? 2.6 : p.reach[1]];
export interface Switch { on: boolean; k: number }
export interface Body { y: number; vy: number; ground: boolean; state: 'stand' | 'walk' | 'hop' | 'fall' | 'float' | 'climb' | 'lift' | 'act' | 'carry' | 'bump' | 'teeter' | 'dive' | 'bounce' | 'touch' | 'toss' | 'look' | 'gone'; st: number; bounceK: number }
export interface Block { x0: number; x1: number; y0: number; y1: number; kind: 'wall' | 'plat' | 'edge' | 'bounce'; ramp?: number; id: string }
export interface Thing { id: ThingId; x: number; era: Era; key: 'act'; main: boolean; undo: boolean }
/** what E means here: the picture beside the key */
export type Kind = 'plant' | 'pick' | 'pull' | 'boat' | 'tip' | 'cord' | 'drain' | 'fill' | 'stall' | 'paint' | 'hens' | 'cat' | 'talk' | 'give';
export type Ev =
  | { type: 'step'; era: Era; x: number; wet: boolean } | { type: 'hop'; era: Era; x: number } | { type: 'land'; era: Era; x: number; v: number; on: string }
  | { type: 'bump'; era: Era; x: number; id: string } | { type: 'teeter'; era: Era; x: number } | { type: 'bounce'; x: number; i: number } | { type: 'float'; x: number }
  | { type: 'hands'; id: ThingId; era: Era; x: number; on: boolean } | { type: 'pick'; id: PlantId; x: number } | { type: 'change'; id: ThingId; x: number; on: boolean } | { type: 'settle'; id: ThingId; x: number; on: boolean }
  | { type: 'mew'; x: number } | { type: 'nothing'; x: number } | { type: 'touch'; x: number; wet: boolean } | { type: 'point'; x: number } | { type: 'gone'; x: number } | { type: 'back'; x: number }
  | { type: 'peek'; x: number } | { type: 'sink'; x: number } | { type: 'toss'; x: number } | { type: 'sail'; x: number; dir: number } | { type: 'dock'; x: number } | { type: 'shove'; x: number; i: number } | { type: 'climb'; x: number }
  | { type: 'dive'; x: number } | { type: 'under'; x: number; to: Era } | { type: 'surface'; x: number; to: Era } | { type: 'busgo'; x: number } | { type: 'reveal'; x: number } | { type: 'years'; i: number } | { type: 'finale'; beat: number } | { type: 'done' };

export interface Save { v: 1; stage: number; done: boolean; muted: boolean; calm: boolean }
export const parseSave = (s: string | null): Save => {
  const d: Save = { v: 1, stage: 0, done: false, muted: false, calm: false };
  try { const o = JSON.parse(s ?? 'null'); if (o?.v !== 1) return d; return { v: 1, stage: Math.max(0, Math.min(STARTS.length - 1, Math.floor(Number(o.stage) || 0))), done: !!o.done, muted: !!o.muted, calm: !!o.calm }; } catch { return d; }
};

export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const smooth = (u: number) => { const k = clamp(u, 0, 1); return k * k * (3 - 2 * k); };
/** a tree going up: it gathers, bursts, runs past its height, and settles. 0..1 in, about 0..1.1..1 out */
export const surge = (k: number) => {
  if (k <= 0) return 0; if (k >= 1) return 1;
  if (k < 0.14) return 0.05 * smooth(k / 0.14);
  if (k < 0.3) return 0.05 + 0.2 * smooth((k - 0.14) / 0.16);
  if (k < 0.66) { const u = (k - 0.3) / 0.36; return 0.25 + 0.87 * (1 - Math.pow(1 - u, 2.6)); }
  const u = (k - 0.66) / 0.34; return 1 + 0.12 * Math.exp(-4.2 * u) * Math.cos(u * 8.5) * (1 - u);
};
/** the wreck's deck above the street while it comes up out of the canal */
export const surfaced = (k: number) => DECK_NOW - 4.4 * (1 - smooth((k - 0.06) / 0.34));
/** the cars and cones the wreck shoves along the street: where each starts */
export const SHOVED: readonly { x: number; half: number }[] = [{ x: 123.4, half: 0.3 }, { x: 125.7, half: 2 }, { x: 130.5, half: 0.3 }, { x: 132.9, half: 0.9 }];
export const YEARS = [1965, 1978, 1989, 2003, 2015] as const, YEAR_T = 96, DIVE_T = 118, UNDER_T = 54;
/** the finale, in ticks after she surfaces: rises, walks over, opens the umbrella, says her line, the title */
export const FINALE = [40, 130, 250, 340, 560, 760] as const;
export const INTRO = { pan: 250, out: 285, go: 330, reveal: 372, end: 420 } as const;

const body = (): Body => ({ y: 0, vy: 0, ground: true, state: 'stand', st: 0, bounceK: 0 });
const sw = (): Switch => ({ on: false, k: 0 });

export class SameRainGame {
  t = 0; x: number = STARTS[0]; face = 1; moving = 0; maxX = 0; idle = 0;
  /** the era Dora is in: always the upper one on the screen. Enzo is in the other. */
  top: Era = 'now';
  phase: 'intro' | 'play' | 'finale' | 'done' = 'play'; phaseT = 0;
  bodies: Record<Era, Body> = { now: body(), then: body() };
  plants: Record<PlantId, Plant> = {
    tree1: { id: 'tree1', tin: L.tree1, mound: L.tree1, holes: [L.tree1], state: 'tin', k: 0, h: 5.9, reach: [-2.2, 9.4] },
    fig: { id: 'fig', tin: -99, mound: L.fig, holes: [L.holeBack, L.holeMid, L.holeEdge], state: 'planted', k: 1, h: 5.9, reach: [-2.2, 7.4] },
    sap: { id: 'sap', tin: L.sapTin, mound: L.mound3, holes: [L.mound3], state: 'tin', k: 0, h: 5.3, reach: [-2.2, 3.4] },
    palm: { id: 'palm', tin: L.palmTin, mound: L.mound3, holes: [L.mound3], state: 'tin', k: 0, h: 8.8, reach: [-2.2, 7], palm: true },
    tree4: { id: 'tree4', tin: L.tin4, mound: L.mound4, holes: [L.mound4], state: 'tin', k: 0, h: 6.4, reach: [-2.2, 9.4] },
    tree5: { id: 'tree5', tin: L.tin5, mound: L.mound5, holes: [L.mound5], state: 'tin', k: 0, h: 5.8, reach: [-2.2, 7.4] },
    sap2: { id: 'sap2', tin: L.sapTin2, mound: L.mound6, holes: [L.mound6, L.mound7], state: 'tin', k: 0, h: 5.5, reach: [-2.2, 3.6] },
    palm2: { id: 'palm2', tin: L.palmTin2, mound: L.mound6, holes: [L.mound6, L.mound7], state: 'tin', k: 0, h: 8.8, reach: [-2.2, 7], palm: true },
    // this one grows in the boat, and goes where the boat goes
    palm3: { id: 'palm3', tin: L.tin6, mound: PUNT_MIN, holes: [PUNT_MIN], state: 'tin', k: 0, h: 8.8, reach: [-2.2, 7], palm: true },
  };
  mural = sw(); hens = sw(); stall = sw(); bucket = sw(); cord = sw(); drainB = sw(); drainC = sw(); tap = sw(); cat = sw(); gift = sw(); wreck = sw();
  zones: Record<ZoneId, Zone> = { A: { x0: L.dryA[0], x1: L.dryA[1], src: L.bucket, k: 0, wet: false }, B: { x0: L.dryB[0], x1: L.dryB[1], src: L.cord, k: 0, wet: false }, C: { x0: L.dryC[0], x1: L.dryC[1], src: L.drainC, k: 1, wet: true }, D: { x0: L.dipD[0], x1: L.dipD[1], src: L.dipD[1], k: 0, wet: false }, E: { x0: L.dipE[0], x1: L.dipE[1], src: L.dipE[0], k: 1, wet: true } };
  boat = { x: BOAT_MIN as number, free: false, v: 0, front: 0, /** it has crossed once: from then on it is quick */ back: false };
  /** the boat with earth in it: nothing holds it */
  punt = { x: PUNT_MIN as number, v: 0 };
  /** where the lock's water is: on, in the second dip */
  wheel: Switch = { on: true, k: 1 };
  /** the running act: hands first, then the change */
  act: { id: ThingId; era: Era; t: number; on: boolean; kind: Kind; pick?: boolean } | null = null;
  dive: { t: number; to: Era; years: boolean; len: number } | null = null;
  /** the first time at the boat they look across at what is waiting there, before anything is decided */
  peek: { t: number; x: number } | null = null; private peeked = false;
  /** she glided out over the worksite and came down in the water: it holds her a moment, and Enzo pushes her back up */
  toss: { t: number; x: number } | null = null; private from = 0; private hopped = false; private sailed = false; private heading = 1;
  /** how much of the partner is there: 0 over dry ground */
  here = 1; reveal = 1; granny = { point: 0, beat: -1, told: false }; years = -1;
  shoved = SHOVED.map((s) => s.x);
  /** ticks since anything new was reached or done, since something stopped them, and that Dora has had her hand on the water */
  lost = 0; stopped = 1e9; touch = 0; uses: Partial<Record<Kind, number>> = {}; private news = new Set<string>();
  events: Ev[] = [];
  private prev: Input = {}; private thumb: 'act' | 'up' | null = null; private hopBuf = 0; private actBuf = 0; private rearm: Partial<Record<ThingId, number>> = {}; private stride = 0; private up = false; private bumpT = 0; private sailing = 0; private wasHere = true; private climb: PlantId | null = null; private shoveHit = SHOVED.map(() => false);

  constructor(o: { stage?: number; intro?: boolean } = {}) {
    const s = clamp(o.stage ?? 0, 0, STARTS.length - 1); this.x = STARTS[s]; this.maxX = this.x;
    const grown = (id: PlantId, at?: number) => { const p = this.plants[id]; p.state = 'planted'; p.k = 1; if (at) p.mound = at; };
    if (s > 0) { grown('tree1'); this.uses = { plant: 1 }; }
    if (s > 1) { grown('fig', L.holeMid); this.uses.pull = 1; this.uses.plant = 2; }
    if (s > 2) { grown('palm'); this.uses.pick = 2; this.boat = { x: BOAT_MAX, free: true, v: 0, front: BOAT_MAX + BOAT_HALF, back: true }; this.wreck = { on: true, k: 1 }; this.shove(false); this.uses.boat = 1; this.peeked = true; }
    if (s > 3) { this.stall = { on: true, k: 1 }; this.bucket = { on: true, k: 1 }; this.zones.A.wet = true; this.zones.A.k = 1; this.uses.tip = this.uses.stall = 1; }
    if (s > 4) { grown('tree4'); this.cord = { on: true, k: 1 }; this.drainB = { on: true, k: 1 }; this.uses.cord = this.uses.drain = this.uses.fill = 1; }
    if (s > 5) { grown('tree5'); }
    if (s > 6) { grown('sap2', L.mound6); grown('palm2', L.mound7); }
    if (s > 7) { this.punt.x = PUNT_MAX; grown('palm3', PUNT_MAX); this.moor(); }
    if (o.intro && s === 0) { this.phase = 'intro'; this.reveal = 0; }
  }
  get stage() { let s = 0; for (let i = 1; i < STARTS.length; i++) if (this.maxX >= STARTS[i] - 0.5) s = i; return s; }
  whoIn(era: Era): Who { return era === this.top ? 'dora' : 'enzo'; }
  eraOf(who: Who): Era { return who === 'dora' ? this.top : this.top === 'now' ? 'then' : 'now'; }
  get dora() { return this.bodies[this.top]; }
  get enzo() { return this.bodies[this.top === 'now' ? 'then' : 'now']; }
  private emit(e: Ev) { this.events.push(e); }

  // ---------------------------------------------------------------- water
  /** how far the water's edge has run from where it was let go */
  static front(k: number) { return smooth(k) * 24; }
  /** is the street wet here? A filling patch is wet from its source out; a draining one dries from its drain out. */
  wet(x: number) {
    for (const z of Object.values(this.zones)) {
      if (x <= z.x0 || x >= z.x1) continue; const d = Math.abs(x - z.src);
      return z.wet ? z.k > 0 && d <= SameRainGame.front(z.k) : z.k > 0 && d > SameRainGame.front(1 - z.k);
    }
    return true;
  }
  get deep() { return this.x > L.deep[0]; }

  // ---------------------------------------------------------------- what is solid
  onPunt(x = this.x) { return Math.abs(x - this.punt.x) <= BOAT_HALF + 0.05; }
  /** the flyover is over the boat: nothing can be grown here */
  get beneath() { return this.punt.x > L.flyover[0] - CLEAR && this.punt.x < L.flyover[1] + CLEAR; }
  onBoat(x = this.x) { return this.boat.free && Math.abs(x - this.boat.x) <= BOAT_HALF + 0.05; }
  /** the fig before anyone touches it: sixty years old, and all across the pavement */
  old(p: Plant) { return p.mound === L.fig; }
  /** the gangway lies on the pavement over the middle hole, and what lies on a hole comes up with the tree */
  get bridged() { const f = this.plants.fig; return f.state === 'planted' && f.mound === L.holeMid; }
  /** the bough, and past its tip the gangway it has lifted */
  farEnd(p: Plant) { return p.mound === L.holeMid ? L.bridge - p.mound : bough(p)[1]; }
  /** a grown plant's branch, or its crown while it is on the way up */
  crown(p: Plant): Block | null {
    if (p.state !== 'planted' || p.k <= 0 || this.old(p)) return null;
    const u = smooth((p.k - 0.55) / 0.4), y = p.h * surge(p.k), far = this.farEnd(p);
    return { x0: p.mound + (-1.3 + (p.reach[0] + 1.3) * u), x1: p.mound + (1.3 + (far - 1.3) * u), y0: y - 0.3, y1: y, kind: 'plat', id: p.id };
  }
  blocks(era: Era): Block[] {
    const b: Block[] = [];
    const wall = (w: readonly [number, number, number], id: string) => b.push({ x0: w[0], x1: w[1], y0: 0, y1: w[2], kind: 'wall', id });
    if (era === 'now') {
      if (this.old(this.plants.fig) && this.plants.fig.k > 0.3) wall([L.fig - 1.2, L.fig + 1.2, 11], 'fig'); if (!this.bridged) b.push({ x0: L.gangway[0], x1: L.gangway[1], y0: 0, y1: 0.24, kind: 'wall', ramp: 0.7, id: 'gangway' });
      wall(L.hoarding, 'hoarding'); wall(L.tall, 'tall'); wall(L.gate, 'gate'); wall(L.box, 'box'); wall(L.wall, 'wall'); wall(L.wall2, 'wall2'); wall(L.wallC, 'wallC'); b.push({ x0: L.flyover[0], x1: L.flyover[1], y0: L.flyover[2], y1: L.flyover[3], kind: 'wall', id: 'flyover' }, { x0: this.punt.x - BOAT_HALF - 0.9, x1: this.punt.x + BOAT_HALF + 0.9, y0: -3, y1: PUNT_DECK, kind: 'wall', ramp: 1.2, id: 'punt' }); wall(L.wallA, 'wallA'); for (const c of L.crates) wall(c, 'crate'); wall(L.wallB, 'wallB');
      for (const p of Object.values(this.plants)) { const c = this.crown(p); if (c) b.push(c); }
      if (surfaced(this.wreck.k) > 0) b.push({ x0: this.boat.x - BOAT_HALF - 0.9, x1: this.boat.x + BOAT_HALF + 0.9, y0: -3, y1: surfaced(this.wreck.k), kind: 'wall', ramp: 1.5, id: 'wreck' });
      if (this.stall.k > 0.25) CANOPIES.forEach(([x0, x1, y], i) => { const k = clamp((this.stall.k - 0.25 - i * 0.05) * 5, 0, 1); if (k > 0) b.push({ x0, x1, y0: y - 0.2, y1: y * k, kind: 'bounce', id: `canopy${i}` }); });
      if (!this.onBoat()) b.push({ x0: L.canal[0] - 0.15, x1: L.canal[1] + 0.15, y0: -9, y1: 99, kind: 'edge', id: 'canal' });
    } else {
      wall(L.buffalo, 'buffalo'); wall(L.fence, 'fence'); wall(L.fence2, 'fence2'); wall(L.cart, 'cart'); b.push({ x0: this.punt.x - BOAT_HALF, x1: this.punt.x + BOAT_HALF, y0: -1, y1: DECK_THEN, kind: 'wall', id: 'punt' });
      if (this.boat.free) b.push({ x0: this.boat.x - BOAT_HALF, x1: this.boat.x + BOAT_HALF, y0: -1, y1: DECK_THEN, kind: 'wall', id: 'boat' });
      if (!this.boat.free) b.push({ x0: L.river[0], x1: L.river[1], y0: -9, y1: 99, kind: 'edge', id: 'river' });
      else { b.push({ x0: L.river[0], x1: this.boat.x - BOAT_HALF, y0: -9, y1: 99, kind: 'edge', id: 'river' }); b.push({ x0: this.boat.x + BOAT_HALF, x1: L.river[1], y0: -9, y1: 99, kind: 'edge', id: 'river' }); }
    }
    // the second river is in both years, and only the boat crosses it
    b.push({ x0: L.river2[0], x1: this.punt.x - BOAT_HALF, y0: -9, y1: 99, kind: 'edge', id: 'river2' }, { x0: this.punt.x + BOAT_HALF, x1: L.river2[1], y0: -9, y1: 99, kind: 'edge', id: 'river2' });
    return b;
  }
  private topAt(b: Block, x: number) { if (!b.ramp) return b.y1; return b.y1 * clamp(Math.min(x - b.x0, b.x1 - x) / b.ramp, 0, 1); }

  // ---------------------------------------------------------------- the things E does
  carrying(): Plant | null { for (const p of Object.values(this.plants)) if (p.state === 'carried') return p; return null; }
  things(): Thing[] {
    const out: Thing[] = [], add = (id: ThingId, x: number, era: Era, main = true, undo = false) => out.push({ id, x, era, key: 'act', main, undo });
    const held = this.carrying(), pair = (p: Plant) => p.id === 'sap' || p.id === 'palm' || p.id === 'sap2' || p.id === 'palm2';
    for (const p of Object.values(this.plants)) {
      // with his arms full he can still put one tin down and take up the other
      if (p.state === 'tin' && (!held || (pair(held) && pair(p)))) add(p.id, p.tin, 'then');
      else if (p.state === 'carried') { for (const h of p.holes) if (this.wet(h) && !(p.id === 'palm3' && this.beneath)) add(p.id, h, 'then'); }
      else if (p.state === 'planted' && !held) { if (this.old(p)) add(p.id, L.fig - 1.3, 'then'); else add(p.id, p.mound, 'then', false, true); }
    }
    add('mural', L.mural, 'then', false, this.mural.on); add('hens', L.hens, 'then', false, this.hens.on); add('cat', L.cat, 'then', false, this.cat.on);
    if (!this.boat.free) add('boat', L.boatPost, 'then'); else if (Math.abs(this.boat.x - BOAT_MIN) < 0.05) add('boat', L.boatPost, 'then', false, true);
    if (!this.bucket.on) add('bucket', L.bucket, 'now');
    if (this.wet(L.stall)) add('stall', L.stall, 'then', !this.stall.on, this.stall.on);
    if (!this.cord.on) add('cord', L.cord, 'now'); else add('drainB', L.drainB, 'now', !this.drainB.on, this.drainB.on);
    if (this.zones.C.wet) add('drainC', L.drainC, 'now'); else { add('drainC', L.drainC, 'now', false, true); add('tap', L.tap, 'now'); }
    for (const x of L.wheels) add('wheel', x, 'now');
    if (this.top === 'then' && !this.gift.on) add('girl', L.girl, 'then');
    if (this.top === 'now' && !this.gift.on && !this.granny.told) add('granny', L.stop, 'now', false);
    return out;
  }
  kind(th: { id: ThingId; undo?: boolean }): Kind {
    const p = (this.plants as Record<string, Plant | undefined>)[th.id]; if (p) return p.state === 'carried' ? 'plant' : p.state === 'planted' ? 'pull' : p.tin === p.mound ? 'plant' : 'pick';
    switch (th.id) { case 'drainB': case 'drainC': return this[th.id].on ? 'fill' : 'drain'; case 'wheel': return this.wet(this.x) ? 'drain' : 'fill'; case 'tap': return 'fill'; case 'bucket': return 'tip'; case 'mural': return 'paint'; case 'granny': return 'talk'; case 'girl': return 'give'; default: return th.id as Kind; }
  }
  /** an idea they have used is not pointed out again, unless they have been stuck a good while */
  known(th: Thing) { const k = this.kind(th), n = this.uses[k] ?? 0; return this.lost < 2400 && (k === 'pull' || k === 'fill' || n >= (k === 'plant' || k === 'pick' ? 2 : 1)); }
  private can(th: Thing) {
    if (th.era === 'then' && !this.wet(this.x)) return false;
    // what is in tonight's street is worked from the street, not from up a tree
    if (th.era === 'now' && (this.top === 'then' || this.bodies.now.y > 1)) return false;
    if (th.undo && ((this.rearm[th.id] ?? 0) > 0 || this.bodies.now.y > PUNT_DECK + 0.1 || !this.bodies.now.ground)) return false;
    // nor while she is still in the air: she could not stop for it
    return this.bodies.now.ground && this.bodies.then.ground;
  }
  /** the thing here that is worth a key cap: anything to do, and taking back only where it would help */
  hint(): Thing | null {
    const th = this.hereThing(), P = this.plants; if (th?.id === 'palm2' && P.palm2.state === 'carried' && th.x === L.mound6 && P.sap2.state === 'planted' && P.sap2.mound === L.mound6) return null; if (!th || !th.undo) return th;
    if (th.id === 'fig') return this.bridged ? null : th; if (th.id === 'sap' || (th.id === 'sap2' && this.plants.sap2.mound === L.mound7) || (th.id === 'palm2' && this.plants.palm2.mound === L.mound6)) return th;
    if (th.id === 'palm3') return this.held3 ? th : null;
    if (th.id === 'drainB') return this.plants.tree4.state === 'carried' ? th : null; return null;
  }
  /** the tree in the boat has come up against the flyover, from either side */
  get held3() { const x = this.punt.x; return this.plants.palm3.state === 'planted' && (Math.abs(x - L.flyover[0] + CLEAR) < 0.6 || Math.abs(x - L.flyover[1] - CLEAR) < 0.6); }
  /** they are at an empty hole with empty hands, and what grows there is still in its tin: whatever could go in, for them to choose from */
  want(): Plant[] {
    if (this.phase !== 'play' || this.busy || this.carrying() || !this.bodies.now.ground || this.bodies.now.y > 1 || !this.wet(this.x)) return []; const all = Object.values(this.plants);
    return all.filter((p) => p.state === 'tin' && p.holes.some((h) => h !== p.tin && Math.abs(h - this.x) < 1.6 && Math.abs(p.tin - this.x) > REACH && !all.some((q) => q.state === 'planted' && q.mound === h)));
  }
  /** the thing E would do right here */
  hereThing(): Thing | null {
    if (this.busy) return null;
    let best: Thing | null = null, bd = REACH;
    for (const th of this.things()) { const d = (Math.abs(th.x - this.x) + (th.undo ? 0.4 : 0)) * (th.id === 'girl' || th.id === 'cat' ? 0.55 : 1); if (d < bd && this.can(th)) { bd = d; best = th; } }
    return best;
  }
  get busy() { return !!this.act || !!this.dive || !!this.peek || !!this.toss || this.phase === 'finale' || this.phase === 'done' || (this.phase === 'intro' && this.phaseT < INTRO.out); }
  canDive() { return this.phase === 'play' && !this.busy && this.deep && this.bodies.now.ground && this.bodies.then.ground; }

  /** the next thing to do: one place and one key. The waterline shimmers towards it. */
  cue(): { x: number; key: 'act' | 'right' | 'left' | 'down' | 'up' } { // the answer, from the state alone; the scene keeps it back while there is something to work out
    const m = this.x, P = this.plants, act = (x: number) => ({ x, key: 'act' as const }), right = (x: number) => ({ x, key: 'right' as const });
    const low = this.bodies.now.y < 2.2 || !!this.climb;
    // over a wall by its tree: the tin, the hole, then up the trunk if she is back on the ground, then on
    const over = (p: Plant, x: number) => (p.state === 'tin' ? act(p.tin) : p.state === 'carried' ? act(p.mound) : low && p.k >= 1 ? { x: p.mound, key: 'up' as const } : right(x));
    if (m < L.hoarding[1] + 0.3) return over(P.tree1, L.hoarding[1] + 2);
    if (m < L.pit[1]) {
      const f = P.fig; if (f.state === 'planted' && this.old(f)) return act(L.fig - 1.3); if (f.state === 'carried') return act(L.holeMid);
      if (!this.bridged) return low ? act(f.mound) : { x: f.mound, key: 'down' }; return low && !this.overPit(m) ? { x: L.holeMid, key: 'up' } : right(L.pit[1] + 1);
    }
    if (m < L.tall[1]) {
      const p = P.palm; if (p.state === 'tin' && this.maxX > L.river[1] + 1) return act(p.tin);
      if (m < L.river[1]) return this.boat.free ? right(L.river[1] + 1) : act(L.boatPost); return over(p, L.tall[1] + 1);
    }
    if (m < L.gate[1] + 0.3) return !this.bucket.on ? act(L.bucket) : !this.stall.on ? act(L.stall) : this.bodies.now.ground && this.bodies.now.y < 1 && m > L.stall - 1 ? { x: L.stall, key: 'up' } : right(L.gate[1] + 1);
    if (m < L.buffalo[1] + 0.3) return this.zones.C.wet ? act(L.drainC) : right(L.tap);
    if (m < L.wall[1]) {
      const p = P.tree4; if (p.state === 'tin') return act(this.zones.C.wet ? L.tin4 : L.tap); if (!this.cord.on) return act(L.cord);
      if (p.state === 'carried') return act(this.drainB.on ? L.drainB : L.mound4);
      return this.drainB.on ? over(p, L.wall[1] + 1) : low ? act(L.drainB) : { x: L.drainB, key: 'down' };
    }
    if (m < L.wall2[1]) {
      // the lock: he can pass the fence only while the first dip is dry, and the cart only while the second is
      const p = P.tree5, d = this.zones.D.wet, w = L.wheels, part = m < L.fence2[1] ? 0 : m < L.cart[1] ? 1 : 2, left = (x: number) => ({ x, key: 'left' as const });
      if (!low && this.x > L.mound5 - 2) return right(L.wall2[1] + 1);
      if (p.state === 'tin') return part === 0 ? act(d ? p.tin : w[0]) : part === 1 ? (d ? act(w[1]) : left(w[0])) : d ? left(w[1]) : act(w[2]);
      if (part === 0) return d ? act(w[0]) : right(w[1]); if (part === 1) return d ? right(w[2]) : act(w[1]);
      return p.state === 'carried' ? act(d ? w[2] : L.mound5) : { x: L.mound5, key: 'up' };
    }
    if (m < L.wallB[1]) {
      const s = P.sap2, p = P.palm2, up = (h: Plant, x: number) => (low && this.bodies.now.y < h.h - 0.3 ? { x: h.mound, key: 'up' as const } : right(x)), at = (h: Plant, x: number) => h.state === 'planted' && h.mound === x;
      if (m < L.wallA[1]) {
        if (s.state === 'carried') return act(L.mound6);
        if (p.state === 'carried') return at(s, L.mound6) ? up(s, L.wallA[1] + 2) : act(s.state === 'tin' ? s.tin : L.mound6);
        if (at(s, L.mound6)) return p.state === 'tin' ? act(p.tin) : up(s, L.wallA[1] + 2);
        if (at(p, L.mound6)) return s.state === 'tin' ? (low ? act(L.mound6) : { x: L.mound6, key: 'down' }) : up(p, L.wallA[1] + 2);
        return act(s.state === 'tin' ? s.tin : p.tin);
      }
      if (at(p, L.mound7)) return up(p, L.wallB[1] + 1); if (p.state === 'carried') return act(L.mound7);
      return at(s, L.mound7) ? (low ? act(L.mound7) : { x: L.mound7, key: 'down' }) : { x: L.mound6, key: 'left' };
    }
    if (m < L.wallC[1]) {
      const p = P.palm3; if (p.state === 'tin') return act(p.tin); const past = this.punt.x > L.flyover[1] + CLEAR - 0.05;
      if (p.state === 'carried') return this.punt.x > PUNT_MAX - 0.05 ? act(p.mound) : right(L.river2[1]);
      return past ? (low ? { x: p.mound, key: 'up' } : right(L.wallC[1] + 1)) : this.held3 ? (low ? act(p.mound) : { x: p.mound, key: 'down' }) : right(L.river2[1]);
    }
    if (this.top === 'now') { if (this.gift.on) return right(L.stop); return this.deep ? { x: this.x, key: 'down' } : right(L.deep[0] + 1); }
    return this.gift.on ? { x: this.x, key: 'down' } : act(L.girl);
  }

  /** the arrow worth a key cap here: up at a trunk that leads on, down over deep water or off a branch that did not */
  arrow(): 'up' | 'down' | 'right' | null {
    if (this.phase !== 'play' || this.busy) return null; const c = this.cue(), y = this.bodies.now.y, c1 = L.crates[1];
    // what a hop is for: the first crates, until one has been made; and the stack that leads back over the wall
    if (this.bodies.now.ground && ((!this.hopped && y < 0.3 && this.x > L.box[0] - 1.5 && this.x < L.box[0]) || (y < 1 && this.x > c1[1] && this.x < c1[1] + 1.3 && this.face < 0) || (y > 1 && y < 4 && this.x > L.wallA[1] - HALF && this.x < c1[1] + HALF && this.face < 0))) return 'up';
    // the boat with earth in it: nobody has said yet that it goes where they walk
    if (!this.sailed && c.key === 'right' && this.bodies.now.ground && this.onPunt() && this.punt.x < PUNT_MIN + 0.1) return 'right';
    if (c.key === 'down') return this.canDive() || (y > 2.2 && this.stopped > 30 && this.stopped < 900) ? 'down' : null;
    return c.key === 'up' && Math.abs(c.x - this.x) < 1.15 && y < 2.4 && !this.climb ? 'up' : null;
  }

  // ---------------------------------------------------------------- a tick
  step(raw: Input = {}) {
    this.events = []; this.t++; this.phaseT++;
    const i: Input = { ...raw }; if (!raw.space) this.thumb = null; else { if (!this.thumb) { this.thumb = this.hint() ? 'act' : 'up'; } i[this.thumb] = true; }
    const tapUp = !!i.up && !this.prev.up, tapAct = !!i.act && !this.prev.act, tapDown = !!i.down && !this.prev.down;
    this.prev = { ...i };
    if (i.left || i.right || i.up || i.act || i.down) this.idle = 0; else this.idle++;
    this.lost++; this.stopped++;
    this.hopBuf = tapUp ? 7 : Math.max(0, this.hopBuf - 1); this.actBuf = tapAct ? 9 : Math.max(0, this.actBuf - 1);
    for (const k of Object.keys(this.rearm) as ThingId[]) this.rearm[k] = Math.max(0, (this.rearm[k] ?? 0) - 1);
    if (this.phase === 'intro') this.intro(i);
    if (this.phase === 'finale') this.finale();
    this.grow();
    if (this.dive) { this.diving(); return; }
    if (this.toss) { this.tossing(); return; }
    if (this.peek && ++this.peek.t >= PEEK) { this.peek = null; for (const e of ['now', 'then'] as const) this.set(this.bodies[e], 'stand'); }
    if (this.act) this.acting();
    else if (this.canDive() && tapDown) { this.startDive(); return; }
    else if (this.actBuf > 0 && !this.busy) {
      const th = this.hereThing();
      if (th) { this.actBuf = 0; this.begin(th); } else if (this.actBuf === 1 || tapAct) { if (this.bodies.now.ground && this.bodies.then.ground) { if (tapAct) { this.emit({ type: 'nothing', x: this.x }); } } }
    }
    // a hand on the water: down does this anywhere there is nothing deeper to do
    if (tapDown && !this.busy && !this.climb && this.bodies.now.ground && this.bodies.then.ground && this.dora.y < 1) { this.touch = 1; this.emit({ type: 'touch', x: this.x, wet: this.wet(this.x) }); }
    else if (this.touch > 0) this.touch = i.left || i.right || i.up || this.act || (!i.down && this.touch > 38) ? 0 : this.touch + 1;
    this.walk(i); this.fall('now', i); this.fall('then', i); this.partner();
    // the kitten on its crate calls until somebody has seen to it
    if (this.phase === 'play' && this.top === 'now' && !this.cat.on && !this.act && Math.abs(this.x - L.cat) < 8 && this.t % 110 === 0) this.emit({ type: 'mew', x: L.cat });
    if (this.x > this.maxX + 0.01) this.lost = 0; this.maxX = Math.max(this.maxX, this.dora.ground || this.enzo.ground ? this.x : this.maxX);
  }
  private intro(i: Input) {
    if (this.phaseT < INTRO.pan && this.phaseT > 20 && (i.left || i.right || i.act || i.up)) this.phaseT = INTRO.pan;
    if (this.phaseT === INTRO.go) this.emit({ type: 'busgo', x: this.x });
    if (this.phaseT === INTRO.reveal) this.emit({ type: 'reveal', x: this.x });
    if (this.phaseT > INTRO.reveal) this.reveal = clamp((this.phaseT - INTRO.reveal) / 80, 0, 1);
    if (this.reveal >= 1) { this.phase = 'play'; this.phaseT = 0; }
  }
  /** everything that takes its time: trees, canopies, water, paint */
  private grow() {
    const to = (s: { k: number }, on: boolean, up: number, down = 70) => { s.k = on ? Math.min(1, s.k + 1 / up) : Math.max(0, s.k - 1 / down); };
    for (const p of Object.values(this.plants)) to(p, p.state === 'planted', CHANGE);
    to(this.mural, this.mural.on, CHANGE); to(this.hens, this.hens.on, CHANGE); to(this.cat, this.cat.on, CHANGE); to(this.stall, this.stall.on, CHANGE);
    to(this.bucket, this.bucket.on, 84); to(this.cord, this.cord.on, 110); to(this.drainB, this.drainB.on, 60, 60); to(this.drainC, this.drainC.on, 60, 60); to(this.tap, this.tap.on, 100); to(this.wheel, this.wheel.on, 100, 100);
    for (const z of Object.values(this.zones)) to(z, z.wet, 100, 100); to(this.wreck, this.wreck.on, CHANGE); to(this.gift, this.gift.on, 200);
    if (this.granny.point > 0) this.granny.point--;
    for (const e of ['now', 'then'] as const) { this.bodies[e].st++; this.bodies[e].bounceK *= 0.88; }
  }
  private set(b: Body, s: Body['state']) { if (b.state !== s) { b.state = s; b.st = 0; } }

  // ---- E
  private begin(th: Thing) {
    const p = (this.plants as Record<string, Plant | undefined>)[th.id];
    if (th.id === 'granny') { this.granny.point = 170; this.granny.told = true; this.emit({ type: 'point', x: th.x }); return; }
    if (th.id === 'boat' && !this.peeked) { this.peeked = true; this.peek = { t: 0, x: (L.mound3 + L.tall[1]) / 2 }; this.moving = 0; this.face = 1; this.touch = 0; for (const e of ['now', 'then'] as const) this.set(this.bodies[e], 'look'); this.emit({ type: 'peek', x: this.peek.x }); return; }
    const kind = this.kind(th), on = p ? kind !== 'pull' : !th.undo; this.act = { id: th.id, era: th.era, t: 0, on, kind }; this.moving = 0; this.touch = 0; this.uses[kind] = (this.uses[kind] ?? 0) + 1;
    if (!this.news.has(th.id + kind)) { this.news.add(th.id + kind); this.lost = 0; }
    // they only turn round for what is well behind them, and turn back when it is done; to the girl she always gives it face to face
    this.heading = this.face; if (th.id === 'girl') this.face = this.heading = this.x < L.girl + 0.3 ? 1 : -1; else if (Math.abs(th.x - this.x) > 0.9) this.face = Math.sign(th.x - this.x);
    this.set(this.bodies[th.era], 'act');
    // a tin that is not already beside its hole is only picked up: nothing changes tonight until it is planted
    if (kind === 'pick' && p) { const was = this.carrying(); if (was) { was.state = 'tin'; was.tin = p.tin; } p.state = 'carried'; this.act.pick = true; this.emit({ type: 'pick', id: p.id, x: this.x }); return; }
    if (p && kind === 'plant') p.mound = th.x;
    this.emit({ type: 'hands', id: th.id, era: th.era, x: th.x, on });
  }
  private acting() {
    const a = this.act!; a.t++;
    const p = (this.plants as Record<string, Plant | undefined>)[a.id];
    if (a.pick) { if (a.t >= 16) this.finish(); return; }
    // they step to the spot itself while the hands work, so the tree comes up right under her
    const tx = p ? (this.old(p) ? this.x : p.mound) : a.id === 'stall' ? L.stall : a.id === 'girl' ? L.girl - this.face * 1.42 : a.id === 'cat' ? L.cat - 1.2 : a.id === 'hens' ? L.hens - 1.4 : this.x; if (a.t <= HANDS || (a.id === 'girl' && a.t < 70)) this.x += clamp(tx - this.x, -0.08, 0.08);
    if (a.t === HANDS) this.change(a);
    const len = a.id === 'bucket' || a.id === 'cord' || a.id === 'drainB' || a.id === 'drainC' || a.id === 'tap' || a.id === 'wheel' ? 44 : a.id === 'girl' ? 200 : a.id === 'stall' && a.on ? 40 : a.id === 'mural' || a.id === 'hens' || a.id === 'cat' ? 60 : a.on ? CHANGE - 12 : 40;
    if (a.id === 'boat' && a.t > HANDS) { const goal = a.on ? this.boat.x : L.boatPost - 0.4; this.x += clamp(goal - this.x, -0.13, 0.13); }
    if (a.t >= HANDS + len) { this.emit({ type: 'settle', id: a.id, x: this.x, on: a.on }); this.rearm[a.id] = REARM; this.finish(); }
  }
  private finish() { const a = this.act; this.act = null; this.face = this.heading; if (a) for (const e of ['now', 'then'] as const) this.set(this.bodies[e], this.bodies[e].ground ? 'stand' : 'fall'); }
  private change(a: { id: ThingId; on: boolean }) {
    const p = (this.plants as Record<string, Plant | undefined>)[a.id];
    if (p) { if (a.on) for (const q of Object.values(this.plants)) if (q !== p && q.state === 'planted' && q.mound === p.mound) q.state = 'tin'; p.state = a.on ? 'planted' : p.tin === p.mound ? 'tin' : 'carried'; if (a.on) { this.bodies.now.vy = 0; this.set(this.bodies.now, 'lift'); } }
    else if (a.id === 'boat') { this.boat.free = a.on; this.wreck.on = a.on; }
    else if (a.id === 'girl') this.gift.on = true;
    else if (a.id === 'drainB' || a.id === 'drainC') { this[a.id].on = !this[a.id].on; const z = this.zones[a.id === 'drainB' ? 'B' : 'C']; z.wet = !this[a.id].on; z.src = L[a.id]; z.k = z.wet ? 0 : 1; }
    else if (a.id === 'wheel') { const { D, E } = this.zones; D.wet = !D.wet; E.wet = !D.wet; for (const z of [D, E]) z.k = z.wet ? 0 : 1; this.wheel.on = E.wet; }
    else if (a.id === 'tap') { this.tap = { on: true, k: 0 }; this.drainC.on = false; const z = this.zones.C; z.wet = true; z.src = L.tap; z.k = 0; }
    else if (a.id === 'bucket' || a.id === 'cord') { this[a.id].on = true; const z = this.zones[a.id === 'bucket' ? 'A' : 'B']; z.wet = true; z.src = L[a.id]; z.k = 0; }
    else (this as unknown as Record<string, Switch>)[a.id].on = a.on;
    this.emit({ type: 'change', id: a.id, x: p ? p.mound : a.id === 'boat' ? this.boat.x : this.x, on: a.id === 'drainB' || a.id === 'drainC' || a.id === 'wheel' ? this[a.id].on : a.on });
  }

  // ---- arrows
  private walk(i: Input) {
    if (this.act || this.busy) { this.moving = 0; return; }
    const dir = (i.right ? 1 : 0) - (i.left ? 1 : 0), now = this.bodies.now;
    if (this.climb) {
      const p = this.plants[this.climb];
      if (dir && !i.up && now.st > 6) { this.climb = null; this.set(now, 'fall'); }
      else { this.moving = 0; this.x += clamp(p.mound - this.x, -0.1, 0.1); return; }
    }
    this.moving = dir; if (dir) this.face = dir;
    if (this.bumpT > 0) this.bumpT--;
    if (!dir) { this.sail(0); this.punt.v = 0; return; }
    let nx = this.x + (dir * SPEED * (this.dora.state === 'float' ? DRIFT : 1)) / TPS;
    // aboard: from the middle of the deck on, the boat goes with them
    if (this.onBoat() && (nx - this.boat.x) * dir >= 0) {
      const bx = clamp(this.boat.x + (dir * (this.boat.back ? SAIL_BACK : SAIL)) / TPS, BOAT_MIN, BOAT_MAX);
      if (bx !== this.boat.x) { const d = bx - this.boat.x; this.boat.x = bx; this.x += d; this.sail(dir); if (bx === BOAT_MAX) this.boat.back = true; if (bx === BOAT_MIN || bx === BOAT_MAX) this.emit({ type: 'dock', x: bx }); this.maxX = Math.max(this.maxX, this.x); return; }
    }
    if (this.onPunt() && (nx - this.punt.x) * dir >= 0 && this.pole(dir)) return;
    this.sail(0); this.punt.v = 0;
    let hit: { era: Era; b: Block } | null = null;
    for (const era of ['now', 'then'] as const) {
      const me = this.bodies[era]; if (era === 'then' && !this.wet(this.x)) continue;
      for (const b of this.blocks(era)) {
        if (b.kind === 'plat' || b.kind === 'bounce') continue;
        const lead = nx + dir * HALF; if (lead <= b.x0 || lead >= b.x1) continue;
        if (b.kind === 'wall' && (me.y >= this.topAt(b, lead) - STEP || me.y + TALL < b.y0)) continue;
        const stop = dir > 0 ? b.x0 - HALF : b.x1 + HALF; if ((stop - this.x) * dir < -0.4) continue;
        if ((nx - stop) * dir > 0) { nx = stop; hit = { era, b }; }
      }
    }
    nx = clamp(nx, L.left, L.right);
    // the worksite pit: from the street she stops at its edge; off a branch she may glide out over it, and fall short
    if (this.overPit(nx) && this.from < 1 && !(this.overPit(this.x) && !this.held(this.x)) && !this.held(nx)) { nx = this.x; hit = { era: 'now', b: { x0: L.pit[0], x1: L.pit[1], y0: -9, y1: 0, kind: 'edge', id: 'pit' } }; }
    if (hit) {
      const me = this.bodies[hit.era]; if (this.stopped > 240) this.stopped = 0;
      if (this.bumpT <= 0 && me.ground) { this.bumpT = 34; this.set(me, hit.b.kind === 'edge' ? 'teeter' : 'bump'); this.emit(hit.b.kind === 'edge' ? { type: 'teeter', era: hit.era, x: this.x } : { type: 'bump', era: hit.era, x: this.x, id: hit.b.id }); }
      if (Math.abs(nx - this.x) < 1e-4) this.moving = 0;
    }
    this.stride += Math.abs(nx - this.x); this.x = nx;
    if (this.stride > 1.05) { this.stride = 0; for (const era of ['now', 'then'] as const) if (this.bodies[era].ground && (era === this.top || this.here > 0.5)) this.emit({ type: 'step', era, x: this.x, wet: this.wet(this.x) }); }
  }
  private overPit(x: number) { return x > L.pit[0] - HALF && x < L.pit[1] + HALF; }
  private held(x: number) { return Object.values(this.plants).some((p) => { const c = p.k >= 1 ? this.crown(p) : null; return !!c && x > c.x0 && x < c.x1 && c.y1 <= this.bodies.now.y + 0.12; }); }
  /** the boat with earth in it goes with them too; a tree standing in it comes up against the flyover */
  private pole(dir: number) {
    const p = this.plants.palm3, was = this.punt.x, stood = p.state === 'planted'; let to = clamp(was + (dir * SAIL) / TPS, PUNT_MIN, PUNT_MAX);
    if (stood) { const [a, b] = [L.flyover[0] - CLEAR, L.flyover[1] + CLEAR]; if (was <= a) to = Math.min(to, a); else if (was >= b) to = Math.max(to, b); }
    if (to === was) { if (stood && Math.abs(was - PUNT_MIN) > 0.01 && Math.abs(was - PUNT_MAX) > 0.01) { if (this.punt.v) { this.stopped = 0; this.bumpT = 34; this.set(this.bodies.now, 'bump'); this.emit({ type: 'bump', era: 'now', x: was, id: 'flyover' }); } } this.punt.v = 0; return false; }
    if (!this.punt.v) this.emit({ type: 'sail', x: was, dir }); this.punt.v = dir; this.sailed = true; this.punt.x = to; this.x += to - was; this.moor(); if (to === PUNT_MIN || to === PUNT_MAX) this.emit({ type: 'dock', x: to });
    this.maxX = Math.max(this.maxX, this.x); return true;
  }
  private moor() { const p = this.plants.palm3; p.mound = this.punt.x; p.holes = [this.punt.x]; }
  /** the boat's own way: the bow wave of paving it pushes along the street */
  private sail(dir: number) {
    if (dir && !this.boat.v) this.emit({ type: 'sail', x: this.boat.x, dir });
    this.boat.v = dir; if (dir) { this.sailing++; this.boat.front = Math.max(this.boat.front, this.boat.x + BOAT_HALF + 1.2); this.shove(true); } else this.sailing = 0;
  }
  private shove(ev: boolean) {
    let front = this.boat.front;
    this.shoved.forEach((x, i) => { const h = SHOVED[i].half; if (front > x - h) { this.shoved[i] = front + h; if (!this.shoveHit[i]) { this.shoveHit[i] = true; if (ev) this.emit({ type: 'shove', x, i }); } } front = Math.max(front, this.shoved[i] + h); });
  }

  // ---- up and down
  private fall(era: Era, i: Input) {
    const b = this.bodies[era], mine = !this.act && !this.busy;
    if (era === 'now') {
      // up at a grown trunk climbs it
      const p = Object.values(this.plants).find((q) => q.state === 'planted' && q.k >= 1 && !this.old(q) && Math.abs(q.mound - this.x) < 1.15 && b.y < q.h - 0.25);
      if (mine && !this.climb && p && i.up && (b.ground || b.vy < 2)) { this.climb = p.id; this.up = true; this.hopBuf = 0; b.ground = false; this.set(b, 'climb'); this.emit({ type: 'climb', x: this.x }); }
      if (this.climb) {
        const q = this.plants[this.climb]; if (q.state !== 'planted') this.climb = null;
        else { const base = this.climb === 'palm3' ? PUNT_DECK : 0; b.vy = 0; if (i.down || i.left || i.right) this.up = false; if (i.up || this.up) { b.y += 5.4 / TPS; if (this.t % 14 === 0) this.emit({ type: 'climb', x: this.x }); } else if (i.down) b.y = Math.max(base, b.y - 5.4 / TPS); else b.st = Math.max(7, b.st - 1);
          if (b.y >= q.h) { b.y = q.h; b.ground = true; this.climb = null; this.set(b, 'stand'); } else if (b.y <= base && !i.up && !this.up) { b.ground = true; this.climb = null; this.set(b, 'stand'); }
          return; }
      }
    }
    // the tree lifts her; nothing else does while it does
    if (b.state === 'lift' && this.act) { const p = (this.plants as Record<string, Plant | undefined>)[this.act.id]; if (p) { const y = p.h * surge(p.k); if (y >= b.y || p.k > 0.5) { b.vy = (y - b.y) * TPS; b.y = y; } b.ground = true; return; } }
    if (mine && this.hopBuf > 0 && b.ground && !(era === 'then' && this.here < 0.5)) { b.vy = HOP; b.ground = false; this.set(b, 'hop'); this.emit({ type: 'hop', era, x: this.x }); if (this.x > L.box[0] - 3) this.hopped = true; if (era === 'then' || !this.bodies.then.ground || this.here < 0.5) this.hopBuf = 0; }
    const bl = this.blocks(era), py = b.y, drop0 = mine && !!i.down && era === 'now' && b.ground && b.y > 1 && !(this.overPit(this.x) && this.bridged) && bl.some((q) => q.kind === 'plat' && Math.abs(q.y1 - b.y) < 0.05 && this.x + HALF > q.x0 && this.x - HALF < q.x1);
    if (drop0) { b.ground = false; b.vy = -1; b.y -= 0.12; this.set(b, 'fall'); return; } let floor = 0, on = 'street', soft = -1;
    for (const q of bl) {
      if (q.kind === 'edge' || this.x + HALF <= q.x0 || this.x - HALF >= q.x1) continue;
      const top = q.ramp ? this.topAt(q, this.x) : q.y1;
      if (q.kind === 'wall' ? top <= py + STEP : b.vy <= 0 && top <= py + (q.kind === 'plat' && b.ground ? STEP : 0.06)) if (top >= floor) { floor = top; on = q.id; soft = q.kind === 'bounce' ? Number(q.id.slice(6)) : -1; }
    }
    if (era === 'now' && this.overPit(this.x) && floor === 0) { floor = -9; on = 'pit'; if (!b.ground && b.y <= -0.35) { this.toss = { t: 0, x: this.x }; b.y = -0.35; b.vy = 0; this.moving = 0; this.set(b, 'toss'); this.emit({ type: 'sink', x: this.x }); return; } }
    if (b.ground) {
      if (era === 'now') this.from = b.y;
      if (floor >= py - STEP) b.y = floor; else { b.ground = false; b.vy = 0; }
      // a canopy that comes up under her throws her
      if (soft >= 0 && b.y > 0.5) { b.ground = false; b.vy = BOUNCE; b.bounceK = 1; this.set(b, 'bounce'); this.emit({ type: 'bounce', x: this.x, i: soft }); return; }
      if (this.era0(era) && this.stall.on && this.stall.k > 0.27 && this.stall.k < 0.5 && b.y < 1 && this.x > CANOPIES[0][0] && this.x < CANOPIES[0][1]) { b.y = 1.7; b.ground = false; b.vy = BOUNCE_UP; b.bounceK = 1; this.set(b, 'bounce'); this.emit({ type: 'bounce', x: this.x, i: 0 }); return; }
    }
    if (!b.ground) {
      b.vy -= GRAV / TPS; const drop = b.y - floor;
      if (era === 'now' || this.top === 'then') { if (this.whoIn(era) === 'dora' && b.vy < -3 && (drop > 2.6 || b.state === 'float') && !this.gift.on) { if (b.state !== 'float') { this.set(b, 'float'); this.emit({ type: 'float', x: this.x }); } b.vy = Math.max(b.vy, -FLOAT); } }
      const ny = b.y + b.vy / TPS;
      if (b.vy <= 0 && ny <= floor) {
        const v = -b.vy; b.y = floor;
        if (soft >= 0) { b.vy = i.up && mine ? BOUNCE_UP : BOUNCE; b.bounceK = 1; this.set(b, 'bounce'); this.emit({ type: 'bounce', x: this.x, i: soft }); return; }
        b.vy = 0; b.ground = true; this.set(b, 'stand'); this.emit({ type: 'land', era, x: this.x, v, on });
      } else { b.y = ny; if (b.vy < 0 && b.state !== 'float' && b.state !== 'bounce') this.set(b, 'fall'); return; }
    }
    if (this.act && b.state !== 'act' && b.state !== 'lift') { this.set(b, 'stand'); return; }
    if (this.act) return;
    if ((b.state === 'bump' || b.state === 'teeter') && b.st < 26) return;
    this.set(b, this.moving ? 'walk' : this.touch > 0 && b.y < 1 ? 'touch' : 'stand');
  }
  /** down in the worksite's water: a moment held, then thrown back to the street she jumped from */
  private tossing() {
    const s = this.toss!, b = this.bodies.now; s.t++; const to = L.pit[0] - HALF - 0.5;
    if (s.t < SINK) { b.y = -0.35 - 0.5 * Math.sin((s.t / SINK) * Math.PI); return; }
    if (s.t === SINK) { this.face = -1; b.st = 0; this.emit({ type: 'toss', x: this.x }); }
    const u = clamp((s.t - SINK) / TOSS, 0, 1); this.x = s.x + (to - s.x) * u; b.y = -0.35 * (1 - u) + 13.6 * u * (1 - u);
    if (u >= 1) { this.toss = null; this.from = 0; b.y = 0; b.vy = 0; b.ground = true; this.face = 1; this.set(b, 'stand'); this.emit({ type: 'land', era: 'now', x: this.x, v: 9, on: 'street' }); }
  }
  private era0(e: Era) { return e === 'now'; }
  /** over dry ground there is no reflection, and nobody in it */
  private partner() {
    const w = this.wet(this.x); this.here = clamp(this.here + (w ? 0.09 : -0.12), 0, 1);
    if (w !== this.wasHere) { this.wasHere = w; this.emit(w ? { type: 'back', x: this.x } : { type: 'gone', x: this.x }); if (!w) { const e = this.bodies.then; e.y = 0; e.vy = 0; e.ground = true; } }
  }

  // ---- through the water
  private startDive() {
    const to: Era = this.top === 'now' ? 'then' : 'now', years = to === 'now' && this.gift.on;
    this.dive = { t: 0, to, years, len: years ? DIVE_T + YEARS.length * YEAR_T : DIVE_T }; this.moving = 0;
    for (const e of ['now', 'then'] as const) this.set(this.bodies[e], 'dive'); this.emit({ type: 'dive', x: this.x });
  }
  private diving() {
    const d = this.dive!; d.t++;
    if (d.years) { const k = Math.floor((d.t - UNDER_T) / YEAR_T); if (k !== this.years && k >= 0 && k < YEARS.length) { this.years = k; this.emit({ type: 'years', i: k }); } }
    if (d.t === UNDER_T) this.emit({ type: 'under', x: this.x, to: d.to });
    const up = d.len - (DIVE_T - UNDER_T);
    if (d.t === Math.max(UNDER_T, up)) this.top = d.to;
    if (d.t >= d.len) {
      this.dive = null; for (const e of ['now', 'then'] as const) { const b = this.bodies[e]; b.y = 0; b.vy = 0; b.ground = true; this.set(b, 'stand'); }
      this.emit({ type: 'surface', x: this.x, to: d.to });
      if (d.years) { this.phase = 'finale'; this.phaseT = 0; this.years = -1; }
    }
  }
  private finale() {
    // Dora turns to the old woman on her bench, and she comes to her
    this.face = this.x < L.stop + 0.7 ? 1 : -1; this.moving = 0;
    FINALE.forEach((t, i) => { if (this.phaseT === t) { this.granny.beat = i; this.emit({ type: 'finale', beat: i }); } });
    if (this.phaseT >= FINALE[5]) { this.phase = 'done'; this.phaseT = 0; this.emit({ type: 'done' }); }
  }
  /** a digest of the state, for the determinism test */
  hash() { const b = this.bodies; return [this.t, this.x, b.now.y, b.now.vy, b.then.y, this.boat.x, this.punt.x, this.zones.D.k, this.top, this.phase, ...Object.values(this.plants).map((p) => p.state + p.mound + p.k.toFixed(3)), this.stall.k, this.cord.k].join('|'); }
}
