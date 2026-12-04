// Skyline Guardians, Free Flight: the whole city with no timer and no fail screen: Marina Bay, the Singapore River,
// Chinatown, Kallang and Gardens by the Bay. Pop-up events spawn close to the hero, in whichever district they are in (a
// SwarmCo pack at a hawker centre, a cat or a kid's kite stuck up high, a tourist slipping off a ledge, a runaway delivery
// drone); eight ring courses race round the landmarks, golden Merlion tokens hide on rooftops and under bridges, and
// rooftop pads count first landings. Every verb is one the story teaches: fly, land, blast, carry. Deterministic like the
// story: events come from a seeded generator of their own, so the story's draws are untouched.
import {
  CBD, DT, GLUTTONS, PADS, SOLIDS, SUPERTREES, TPS, WORLD, SkylineGame, BODY_Y, fwdOf, insideSolid, rng,
  type Drone, type Ev, type Goal, type Pad, type Shape, type Who,
} from './skyline-game.js';
import { DISTRICTS, SUPERTREES_MORE, districtAt, districtById, districtPads } from './skyline-districts.js';

/** v2 (the districts) keeps every v1 id and token index, so a v1 save carries over as it is (migrateFree) */
export const FREE_KEY = 'skyline-free-v2', FREE_KEY_V1 = 'skyline-free-v1';
export type EventKind = 'pack' | 'cat' | 'kite' | 'fall' | 'runaway';
export const EVENT_KINDS: EventKind[] = ['pack', 'cat', 'kite', 'fall', 'runaway'];
export const EVENT_NAMES: Record<EventKind, string> = { pack: 'Satay snatchers', cat: 'Stuck cat', kite: 'Stuck kite', fall: 'Falling tourist', runaway: 'Runaway drone' };

/** the rooftop pads Free Flight adds to the story's five: CBD towers, two Supertrees and the Gluttons Bay roof */
const cbd = (i: number) => CBD[i];
export const ROOF_PADS: Pad[] = [
  { id: 'guoco', name: 'Guoco Tower roof', x: cbd(5)[0], y: cbd(5)[4] + 1.2, z: cbd(5)[1], r: 5 },
  { id: 'raffles', name: 'One Raffles Place roof', x: cbd(1)[0], y: cbd(1)[4] + 1.2, z: cbd(1)[1], r: 5 },
  { id: 'republic', name: 'Republic Plaza roof', x: cbd(6)[0], y: cbd(6)[4] + 1.2, z: cbd(6)[1], r: 5 },
  { id: 'uob', name: 'UOB Plaza roof', x: cbd(0)[0], y: cbd(0)[4] + 1.2, z: cbd(0)[1], r: 5 },
  { id: 'fullerton', name: 'Fullerton Bay roof', x: cbd(3)[0], y: cbd(3)[4] + 1.2, z: cbd(3)[1], r: 5 },
  { id: 'tree-tall', name: 'the tallest Supertree', x: SUPERTREES[3][0], y: SUPERTREES[3][2] + 1, z: SUPERTREES[3][1], r: 5.5 },
  { id: 'tree-skyway', name: 'the Skyway Supertree', x: SUPERTREES[1][0], y: SUPERTREES[1][2] + 1, z: SUPERTREES[1][1], r: 5.5 },
  { id: 'gluttons', name: 'Gluttons Bay roof', x: (GLUTTONS.x0 + GLUTTONS.x1) / 2, y: GLUTTONS.h + 0.05, z: (GLUTTONS.z0 + GLUTTONS.z1) / 2, r: 5 },
];
/** and the districts' rooftops: the Fullerton Hotel, Clarke Quay, Boat Quay, the Pinnacle@Duxton, Maxwell, the Flyer terminal and more */
ROOF_PADS.push(...districtPads());
export const FREE_PADS: Pad[] = [...PADS, ...ROOF_PADS];
/** the rooftops that count ("landed on 7 of 25 rooftops"): every pad but the Merlion Park one at ground level */
export const ROOFTOPS = FREE_PADS.filter((p) => p.id !== 'merlion').map((p) => p.id);
export const freePad = (id: string) => FREE_PADS.find((p) => p.id === id)!;

/** the hawker centres the satay snatchers raid: Gluttons Bay is the story's; Satay by the Bay and Lau Pa Sat are stall rows
 * Free Flight adds (`build`); Maxwell Food Centre and Clarke Quay are district buildings already */
export interface Stall { id: string; name: string; x0: number; x1: number; z0: number; z1: number; h: number; build: boolean }
export const STALLS: Stall[] = [
  { id: 'gluttons', ...GLUTTONS, build: false },
  { id: 'sbtb', name: 'Satay by the Bay', x0: 120, x1: 138, z0: 88, z1: 94, h: 4, build: true },
  { id: 'lps', name: 'Lau Pa Sat', x0: -108, x1: -94, z0: 68, z1: 76, h: 4, build: true },
  { id: 'maxwell', name: 'Maxwell Food Centre', x0: -222, x1: -190, z0: 88, z1: 112, h: 7, build: false },
  { id: 'clarke-quay', name: 'Clarke Quay', x0: -275, x1: -253, z0: -141, z1: -127, h: 10, build: false },
];
/** Free Flight's solids: the story's (the districts' included), the two new hawker stalls, and the CBD roof slabs (the scene draws them 1.2 m thick; the rooftop pads sit on them), flush with the walls so a hero climbing a wall never catches under a lip */
export const FREE_SOLIDS: Shape[] = [
  ...SOLIDS, ...STALLS.filter((s) => s.build).map((s): Shape => ({ k: 'box', x0: s.x0, x1: s.x1, y0: 0, y1: s.h, z0: s.z0, z1: s.z1 })),
  ...CBD.map(([x, z, w, d, h]): Shape => ({ k: 'box', x0: x - w / 2, x1: x + w / 2, y0: h, y1: h + 1.2, z0: z - d / 2, z1: z + d / 2 })),
];

type Site = [number, number, number, string];
const tree = (i: number) => SUPERTREES[i], more = (i: number) => SUPERTREES_MORE[i];
/** the Singapore Flyer's wheel: 28 capsules this far round the hub, one turn every two minutes; the scene turns its model by flyerSpin too */
export const FLYER = { x: 95, y: 30, z: -140, r: 27.8, caps: 28, turn: 120, front: 3.8 };
export const flyerSpin = (t: number) => -((t / TPS) / FLYER.turn) * Math.PI * 2;
export const FLYER_SITE = 'a Singapore Flyer capsule';
/** where a cat clings (a pipe under a Supertree canopy, a tower ledge), where a kite snags, where a tourist slips from */
export const SITES: Record<'cat' | 'kite' | 'fall', Site[]> = {
  cat: [
    ...SUPERTREES.map(([x, z, h]): Site => [x + 9.5, h - 1, z, 'a Supertree']),
    [-111.5, 76, -40, 'the UOB Plaza ledge'], [-111.5, 56, 46, 'the Fullerton Bay ledge'], [-114.5, 94, -12, 'the One Raffles Place ledge'],
    [113.5, 50, 10, 'a Marina Bay Sands ledge'], [-16.5, 8, -85, 'the Esplanade terrace'], [10, 51.5, 64, 'the crane jib'], [-77, 13, 12, 'the Merlion'],
    [-47, 5.5, -62.5, 'the Gluttons Bay awning'],
    // the districts
    [-115, 10.2, -82, 'a Cavenagh Bridge lamp post'], [-111.5, 12, -37, 'the Fullerton Hotel ledge'], [-252, 11.4, -152, 'a Clarke Quay canopy'],
    [-192.5, 16, 10, 'the Sri Mariamman gopuram'], [-230.5, 22, 98, 'the Buddha Tooth Relic Temple eaves'], [-280.5, 40, -30, "the People's Park Complex"],
    [FLYER.x + FLYER.r, FLYER.y, FLYER.z + FLYER.front, FLYER_SITE], [66.5, 30, -265, 'a Kallang HDB block'],
    ...SUPERTREES_MORE.map(([x, z, h]): Site => [x + 9.5, h - 1, z, 'a Supertree']), [238, 21.5, 22, 'the Flower Dome'],
  ],
  kite: [
    [78.8, 12, -29, 'the Helix Bridge'], [79, 20, 60, 'the ArtScience lotus'], [45, 20, 60, 'the ArtScience lotus'],
    [-2, 12.5, -88, 'the Esplanade dome'], [24, 10.2, -94, 'the Esplanade dome'], [tree(2)[0], tree(2)[2] + 2.5, tree(2)[1], 'a Supertree'], [tree(5)[0], tree(5)[2] + 2.5, tree(5)[1], 'a Supertree'],
    [-80, 14, 12, 'the Merlion'], [-114.5, 68, 18, 'a CBD tower'], [10, 60, 94, 'the crane'],
    [-84, 11.5, -59, 'the Anderson Bridge arches'], [-299, 11.5, -89, 'a Clarke Quay warehouse roof'], [-186, 13.5, -62, 'a Boat Quay shophouse roof'],
    [-261, 13.5, -6, 'a Pagoda Street shophouse roof'], [-276, 13.5, 74, 'a Temple Street shophouse roof'], [-230, 51.5, 164, 'the Pinnacle@Duxton sky garden'],
    [265, 28, -215, 'the National Stadium roof'], [60, 37.5, -262, 'a Kallang HDB block roof'],
    [more(0)[0], more(0)[2] + 2.5, more(0)[1], 'a Supertree'], [more(4)[0], more(4)[2] + 2.5, more(4)[1], 'a Supertree'], [155, 24.5, 64, 'the OCBC Skyway'],
  ],
  fall: [
    [106, 55, -16.5, 'the Marina Bay Sands SkyPark'], [106, 55, 68.5, 'the Marina Bay Sands SkyPark'], [-111.5, 52, 40, 'the Fullerton Bay tower'], [-114.5, 62, 12, 'a CBD tower'],
    [-111.5, 60, -46, 'the UOB Plaza tower'], [10, 48, 52, 'the crane hook'], [158, 33, 87.5, 'the tallest Supertree'], [62, 16, 74.5, 'the ArtScience Museum'], [-2, 13.5, -88, 'the Esplanade dome'],
    [-101, 12, -49.5, 'the Fullerton Hotel'], [-290, 9, -164.5, 'a Clarke Quay warehouse'],
    [-207.5, 45, 164, 'The Pinnacle@Duxton'], [-245, 22, 111.5, 'the Buddha Tooth Relic Temple'], [-318.5, 32, 55, 'a Chinatown HDB block'],
    [230.5, 14, -150, 'the Singapore Indoor Stadium'], [66.5, 32, -212, 'a Kallang HDB block'],
    [236, 31.5, 92, 'the Cloud Forest dome'], [184, 28, 46.5, 'a Supertree by the Flower Dome'],
  ],
};

/** the runaway delivery drone's loop: this wide, at 10 m/s with help on (12 off), so the hero (15 m/s) can chase it down */
export const RUN_R = 18;
/** open-air loops for a runaway drone when nothing round the hero is clear (deep among the CBD towers) */
export const LOOPS: [number, number, number][] = [[-100, 40, -70], [-100, 40, 95], [-60, 30, -40], [0, 30, 0], [60, 30, -20], [130, 40, 0], [150, 30, 120], [40, 30, 115], [-40, 30, 60], [-150, 112, -30], [-150, 112, 40],
  [-200, 30, -110], [-300, 30, -130], [-260, 40, 40], [-260, 70, 120], [165, 30, -235], [200, 40, -170], [215, 45, 60], [250, 50, 110]];

// par: about 1.2 times the casual bot's time with help off, as for the bay's four (bot times 18.6, 27.0, 23.7, 14.4 s)
const PAR = { river: 22, chinatown: 32, kallang: 28, gardens: 17 };
/** the ring courses: the first hoop starts the clock, the last stops it; par is the time to beat for the bonus */
export interface Course { id: string; name: string; hoops: [number, number, number][]; par: number }
export const COURSES: Course[] = [
  { id: 'helix', name: 'Helix Bridge zig-zag', par: 13, hoops: [[89.6, 13, -6.5], [90.5, 13, -25.4], [69.5, 9, -27.6], [80.9, 13, -45.4], [59.9, 9, -47.6], [71.3, 13, -65.4], [58.4, 11, -71.5]] },
  { id: 'trees', name: 'Supertree loop', par: 16, hoops: [[126, 16, 18], [153, 16, 28], [172, 16, 42], [166, 16, 68], [146, 16, 88], [128, 16, 60], [156, 50, 52]] },
  { id: 'cbd', name: 'CBD tower slalom', par: 14, hoops: [[-100, 34, -30], [-121, 34, -26.5], [-104, 34, -12], [-122, 34, 4], [-104, 34, 18], [-121, 34, 31.5], [-100, 34, 31.5]] },
  { id: 'skypark', name: 'SkyPark dive', par: 16, hoops: [[106, 72, -22], [106, 66, 22], [126, 40, 40], [106, 30, 40], [86, 24, 30], [106, 18, 20], [126, 8, 18]] },
  // the districts' courses (their hoops are in lib/skyline-districts.ts)
  ...([['river', 'Singapore River run', PAR.river], ['chinatown', 'Chinatown rooftops', PAR.chinatown], ['kallang', 'Kallang Flyer loop', PAR.kallang], ['gardens', 'Gardens glide', PAR.gardens]] as const)
    .map(([id, name, par]): Course => ({ id, name, par, hoops: districtById(id).course })),
];

/** thirty golden Merlion tokens: CBD rooftops, under the Helix, atop the Supertrees, on the ArtScience lotus, and about */
export const TOKENS: [number, number, number][] = [
  [-120, 81.5, -40], [-122, 99.5, -12], [-124, 73.5, 18], [-146, 107.5, -26], [-164, 95.5, 26], [-160, 57.5, 58],
  [80, 1.8, -26.5], [74, 1.8, -39], [68, 1.8, -51.5],
  ...SUPERTREES.map(([x, z, h]): [number, number, number] => [x, h + 3, z]),
  [62, 21.5, 60], [79, 20, 60], [45, 20, 60],
  [-2, 15.5, -88], [24, 12.5, -94],
  [106, 62, 0], [106, 62, 56], [106, 30, 20], [106, 30, 40],
  [10, 57.5, 50], [-80, 14.5, 12], [30, 8.5, 86], [-40, 7, -68], [0, 3, 40], [-30, 40, 10],
  // ten more in each district, after the bay's thirty (a v1 save's indices still mean the same tokens)
  ...DISTRICTS.filter((d) => d.id !== 'bay').flatMap((d) => d.collectibles),
];

/** jet colours: cosmetic, unlocked by the stars total */
export const JETS = [
  { id: 'teal', name: 'Teal jets', stars: 0, color: 0xd8fbff },
  { id: 'gold', name: 'Gold jets', stars: 15, color: 0xffd45a },
  { id: 'coral', name: 'Coral jets', stars: 40, color: 0xff8a78 },
  { id: 'violet', name: 'Violet jets', stars: 75, color: 0xc49aff },
];

/** the sky to fly under, picked in the log */
export const SKIES = [{ id: 'day', name: 'Day' }, { id: 'golden', name: 'Golden hour' }, { id: 'dusk', name: 'Dusk' }] as const;
export type SkyId = (typeof SKIES)[number]['id'];
export interface FreeSave { v: 2; stars: number; events: Record<EventKind, number>; bests: Record<string, number>; finished: string[]; par: string[]; tokens: number[]; roofs: string[]; jet: string; sky: SkyId }
export const freshFree = (): FreeSave => ({ v: 2, stars: 0, events: { pack: 0, cat: 0, kite: 0, fall: 0, runaway: 0 }, bests: {}, finished: [], par: [], tokens: [], roofs: [], jet: 'teal', sky: 'day' });
export function parseFree(raw: string | null): FreeSave {
  const f = freshFree(); let s: Partial<FreeSave> | null = null; try { s = JSON.parse(raw ?? ''); } catch { /* a bad save */ }
  if (!s || typeof s !== 'object' || ((s.v as number) !== 2 && (s.v as number) !== 1)) return f;
  const n = (v: unknown) => Math.max(0, Math.round(Number(v)) || 0), ids = (v: unknown, ok: (x: string) => boolean) => Array.isArray(v) ? [...new Set(v.map(String).filter(ok))] : [];
  f.stars = n(s.stars); for (const k of EVENT_KINDS) f.events[k] = n((s.events as Record<string, unknown> | undefined)?.[k]);
  for (const c of COURSES) { const b = n((s.bests as Record<string, unknown> | undefined)?.[c.id]); if (b) f.bests[c.id] = b; }
  f.finished = ids(s.finished, (x) => COURSES.some((c) => c.id === x)); f.par = ids(s.par, (x) => COURSES.some((c) => c.id === x)); f.roofs = ids(s.roofs, (x) => ROOFTOPS.includes(x));
  f.tokens = Array.isArray(s.tokens) ? [...new Set(s.tokens.map(Number).filter((i) => Number.isInteger(i) && i >= 0 && i < TOKENS.length))] : [];
  f.jet = JETS.some((j) => j.id === s!.jet && j.stars <= f.stars) ? String(s.jet) : 'teal';
  f.sky = SKIES.find((k) => k.id === s!.sky)?.id ?? 'day';
  return f;
}
/** the save to load: the v2 one, else a v1 save carried over (every v1 id and token index is still the same), else a fresh one */
export function migrateFree(v2: string | null, v1: string | null): FreeSave { return v2 ? parseFree(v2) : parseFree(v1); }

export interface FreeEvent {
  kind: EventKind; where: string; t: number; limit: number;
  /** the item (cat, kite, tourist) and where it came from; the drones' ids for the pack and the runaway */
  x: number; y: number; z: number; hx: number; hy: number; hz: number; item: 'stuck' | 'fall' | 'held' | 'splash' | 'none';
  pad: string | null; ids: number[]; downed: number; escaped: number; cx: number; cy: number; cz: number; a0: number; misses: number; wait: number;
}
export interface CourseRun { id: string; n: number; t: number; since: number }
export interface FreeOpts { seed?: number; assist?: boolean; who?: Who; save?: FreeSave | null }
const dist = (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => Math.hypot(ax - bx, ay - by, az - bz);
export const fmtT = (ticks: number) => (ticks / TPS).toFixed(1);

export class FreeFlight extends SkylineGame {
  override readonly free: boolean = true;
  save: FreeSave; event: FreeEvent | null = null; course: CourseRun | null = null; guide: string | null = null; gap = 100; lastSite = ''; nearT = 0; done = 0; missed = 0;
  private fr: () => number; private bag: EventKind[] = [];
  constructor(o: FreeOpts = {}) {
    super({ seed: o.seed, assist: o.assist, who: o.who, stage: 0 });
    this.fr = rng((o.seed ?? 1) * 104729 + 71); this.save = o.save ? { ...o.save, events: { ...o.save.events }, bests: { ...o.save.bests }, finished: [...o.save.finished], par: [...o.save.par], tokens: [...o.save.tokens], roofs: [...o.save.roofs] } : freshFree();
  }
  override get pads() { return FREE_PADS; }
  override get solids() { return FREE_SOLIDS; }
  get pickR() { return this.assist ? 6 : 4.5; }
  get tokensLeft() { return TOKENS.length - this.save.tokens.length; }
  get jetColor() { return (JETS.find((j) => j.id === this.save.jet) ?? JETS[0]).color; }

  // ---- the tick: events, courses, tokens ----
  protected override tickMode(ev: Ev[]) {
    const h = this.hero;
    if (this.event) this.tickEvent(this.event, ev);
    else if (!this.course && !this.guide && --this.gap <= 0) this.spawn(undefined, ev);
    for (const d of this.drones) this.tickFreeDrone(d, ev);
    this.drones = this.drones.filter((d) => d.state !== 'defeat' || d.t < 50);
    this.tickCourse(ev);
    // golden tokens: fly into one to pick it up; a soft ping every couple of seconds while one is close
    let near = Infinity;
    TOKENS.forEach(([x, y, z], i) => {
      if (this.save.tokens.includes(i)) return; const d = dist(h.x, h.y + BODY_Y, h.z, x, y, z);
      if (d < this.pickR) { this.save.tokens.push(i); this.addStars(1, ev); ev.push({ k: 'token', n: this.save.tokens.length, of: TOKENS.length }); } else near = Math.min(near, d);
    });
    if (this.nearT > 0) this.nearT--; if (near < 30 && this.nearT === 0) { this.nearT = 150; ev.push({ k: 'near' }); }
  }
  /** the nearest uncollected token and how far it is (for the hint) */
  nearestToken(): { i: number; d: number } | null {
    const h = this.hero; let bi = -1, bd = Infinity;
    for (let i = 0; i < TOKENS.length; i++) { if (this.save.tokens.includes(i)) continue; const [x, y, z] = TOKENS[i], d = dist(h.x, h.y + BODY_Y, h.z, x, y, z); if (d < bd) { bd = d; bi = i; } }
    return bi < 0 ? null : { i: bi, d: bd };
  }
  private addStars(n: number, ev: Ev[]) {
    const before = this.save.stars; this.save.stars += n;
    for (const j of JETS) if (j.stars > before && j.stars <= this.save.stars) ev.push({ k: 'unlock', name: j.name });
  }

  /** start an event near the hero: the next kind from a shuffled bag whose nearest site is close enough, else a runaway drone */
  spawn(kind?: EventKind, ev: Ev[] = []): FreeEvent {
    if (!this.bag.length) { this.bag = [...EVENT_KINDS]; for (let i = this.bag.length - 1; i > 0; i--) { const j = Math.floor(this.fr() * (i + 1)); [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]]; } }
    const order = kind ? [kind] : [...this.bag]; let e: FreeEvent | null = null;
    for (const k of order) { e = this.make(k, !!kind); if (e) { const i = this.bag.indexOf(k); if (i >= 0) this.bag.splice(i, 1); break; } }
    if (!e) e = this.make('runaway', true)!;
    this.event = e; this.lastSite = `${e.kind}:${e.where}:${e.hx}`;
    ev.push({ k: 'call', kind: e.kind, text: this.callText(e) }); return e;
  }
  /** how far a site is for spawning: across counts fully, height half (climbing is quick) */
  private far(x: number, y: number, z: number) { const h = this.hero; return Math.hypot(x - h.x, z - h.z) + Math.abs(y - h.y) * 0.5; }
  static readonly REACH = 80;
  private make(k: EventKind, force: boolean): FreeEvent | null {
    const h = this.hero, base = { kind: k, t: 0, item: 'none' as FreeEvent['item'], pad: null as string | null, ids: [] as number[], downed: 0, escaped: 0, cx: 0, cy: 0, cz: 0, a0: 0, misses: 0, wait: 0 };
    if (k === 'pack') {
      const s = [...STALLS].sort((a, b) => this.far((a.x0 + a.x1) / 2, 0, (a.z0 + a.z1) / 2) - this.far((b.x0 + b.x1) / 2, 0, (b.z0 + b.z1) / 2))[0];
      const sx = (s.x0 + s.x1) / 2, sz = (s.z0 + s.z1) / 2; if (!force && this.far(sx, 6, sz) > FreeFlight.REACH) return null;
      const e: FreeEvent = { ...base, where: s.name, limit: 60 * TPS, x: sx, y: s.h + 4, z: sz, hx: sx, hy: s.h + 4, hz: sz };
      const n = this.assist ? 3 : 4;
      for (let i = 0; i < n; i++) { const gx = s.x0 + this.fr() * (s.x1 - s.x0), gz = sz, a = this.fr() * Math.PI * 2; const d: Drone = { id: this.nextId(), x: gx, y: s.h + 3 + this.fr() * 2, z: gz, hp: 2, state: 'idle', t: -i * 20, satay: true, ex: gx + Math.cos(a) * 95, ey: 26 + this.fr() * 14, ez: gz + Math.sin(a) * 80, boss: false, face: 0, prev: 'idle' }; this.drones.push(d); e.ids.push(d.id); }
      return e;
    }
    if (k === 'runaway') {
      // a loop in open air a short flight ahead (or to the side, or a bit further), never inside a building or off the map
      const [fx, fz] = fwdOf(h.yaw), R = RUN_R, j = (this.fr() - 0.5) * 0.3;
      for (const far of [44, 30, 60]) for (const cy of [Math.max(10, Math.min(60, h.y + 4)), Math.min(110, h.y + 20), 30]) for (let k2 = 0; k2 < 8; k2++) {
        const a = Math.atan2(fz, fx) + (k2 % 2 ? 1 : -1) * Math.ceil(k2 / 2) * (Math.PI / 4) + j, cx = h.x + Math.cos(a) * far, cz = h.z + Math.sin(a) * far;
        if (cx < WORLD.x0 + R + 6 || cx > WORLD.x1 - R - 6 || cz < WORLD.z0 + R + 6 || cz > WORLD.z1 - R - 6) continue;
        let clear = true; for (let q = 0; q < 12 && clear; q++) { const b = (q / 12) * Math.PI * 2; for (const dy of [-3, 0, 3]) if (insideSolid(cx + Math.cos(b) * R, cy + dy, cz + Math.sin(b) * R, 3, FREE_SOLIDS)) clear = false; }
        if (!clear) continue; return this.runaway(base, cx, cy, cz);
      }
      const [lx, ly, lz] = [...LOOPS].sort((p, q) => this.far(p[0], p[1], p[2]) - this.far(q[0], q[1], q[2]))[0]; return this.runaway(base, lx, ly, lz);
    }
    // cat, kite, tourist: the nearest site (or the second nearest, for variety), never the last one again straight away
    const sites = SITES[k].filter((s) => `${k}:${s[3]}:${s[0]}` !== this.lastSite && this.far(s[0], s[1], s[2]) > 16).sort((a, b) => this.far(a[0], a[1], a[2]) - this.far(b[0], b[1], b[2]));
    const pick = sites.length > 1 && this.far(sites[1][0], sites[1][1], sites[1][2]) <= FreeFlight.REACH * 0.75 && this.fr() < 0.4 ? sites[1] : sites[0];
    if (!pick || (!force && this.far(pick[0], pick[1], pick[2]) > FreeFlight.REACH)) return null;
    const [x, y, z, where] = pick, e: FreeEvent = { ...base, where, limit: 60 * TPS, x, y, z, hx: x, hy: y, hz: z, item: 'stuck' };
    if (pick[3] === FLYER_SITE) { this.onFlyer(e, true); }
    if (k === 'kite') { let bp = FREE_PADS[0], bd = Infinity; for (const p of FREE_PADS) { const d = Math.hypot(p.x - x, p.z - z) + Math.abs(p.y - y) * 0.3; if (d < bd && d > 8) { bd = d; bp = p; } } e.pad = bp.id; }
    return e;
  }
  /** the cat on a Flyer capsule rides the wheel round: on the call it is on the capsule nearest the east side, at the hub's height */
  private onFlyer(e: FreeEvent, pick = false) {
    const sp = flyerSpin(this.t), step = (Math.PI * 2) / FLYER.caps;
    if (pick) e.a0 = Math.round(-sp / step) * step;
    const a = e.a0 + sp; e.hx = e.x = FLYER.x + Math.cos(a) * FLYER.r; e.hy = e.y = FLYER.y + Math.sin(a) * FLYER.r; e.hz = e.z = FLYER.z + FLYER.front;
  }
  private runaway(base: Omit<FreeEvent, 'where' | 'limit' | 'x' | 'y' | 'z' | 'hx' | 'hy' | 'hz'>, cx: number, cy: number, cz: number): FreeEvent {
    const d0 = districtAt(cx, cz), e: FreeEvent = { ...base, where: d0 === 'bay' ? 'over the bay' : d0 === 'river' ? 'over the Singapore River' : `over ${districtById(d0).name}`, limit: 50 * TPS, x: cx, y: cy, z: cz, hx: cx, hy: cy, hz: cz, cx, cy, cz, a0: this.fr() * Math.PI * 2 };
    const d: Drone = { id: this.nextId(), x: cx + Math.cos(e.a0) * RUN_R, y: cy, z: cz + Math.sin(e.a0) * RUN_R, hp: this.assist ? 8 : 10, state: 'move', t: 0, satay: false, parcel: true, ex: 0, ey: 0, ez: 0, boss: false, face: 0, prev: 'move' };
    this.drones.push(d); e.ids.push(d.id); return e;
  }
  private idN = 5000; private nextId() { return this.idN++; }
  callText(e: FreeEvent): string {
    if (e.kind === 'pack') return `SwarmCo drones are nicking satay at ${e.where}!`;
    if (e.kind === 'runaway') return `A runaway delivery drone is loose ${e.where}! Blast it down`;
    if (e.kind === 'cat') return `A cat is stuck on ${e.where}!`;
    if (e.kind === 'kite') return `A kid's kite is stuck on ${e.where}!`;
    return `A tourist is slipping off ${e.where}!`;
  }

  private tickFreeDrone(d: Drone, ev: Ev[]) {
    d.t++; if (d.state === 'defeat') return;
    if (d.state === 'hurt') { if (d.t >= 14) { d.state = d.prev === 'hurt' ? 'move' : d.prev; d.t = 0; } return; }
    const e = this.event;
    if (d.parcel) {
      // the runaway: round and round a loop, bobbing, slower than the hero
      if (!e) return; const sp = (this.assist ? 10 : 12) / RUN_R, a = e.a0 + e.t * sp * DT;
      const nx = e.cx + Math.cos(a) * RUN_R, nz = e.cz + Math.sin(a) * RUN_R; d.face = Math.atan2(nx - d.x, nz - d.z); d.x = nx; d.z = nz; d.y = e.cy + Math.sin(e.t * 0.02) * 3; d.state = 'move'; return;
    }
    if (d.state === 'idle') { if (d.t >= (this.assist ? 180 : 120)) { d.state = 'move'; d.t = 0; } return; }
    const dx = d.ex - d.x, dy = d.ey - d.y, dz = d.ez - d.z, L = Math.hypot(dx, dy, dz), sp = (this.assist ? 4.2 : 5.5) * DT; d.face = Math.atan2(dx, dz);
    if (L < sp) { d.state = 'defeat'; d.t = 999; if (e) e.escaped++; ev.push({ k: 'escaped' }); return; }
    d.x += dx / L * sp; d.y += dy / L * sp; d.z += dz / L * sp;
  }
  protected override damageDrone(d: Drone, n: number, ev: Ev[]) {
    const was = d.state; super.damageDrone(d, n, ev); const e = this.event;
    if (was !== 'defeat' && d.state === 'defeat' && e && e.ids.includes(d.id)) e.downed++;
  }

  private tickEvent(e: FreeEvent, ev: Ev[]) {
    const h = this.hero; e.t++;
    if (e.kind === 'pack') {
      const live = this.drones.some((d) => e.ids.includes(d.id) && d.state !== 'defeat');
      if (!live) { const n = e.ids.length, ok = e.downed >= n - 1; return ok ? this.finish(e, e.downed + (e.escaped === 0 ? 2 : 0), e.escaped ? `Satay saved! ${e.downed} of ${n} drones down` : 'Every drone down: the satay is safe!', ev) : this.miss(e, `The drones got away with the satay at ${e.where}. More will come`, ev); }
      if (e.t > e.limit) return this.miss(e, 'The drones got away with the satay. More will come', ev);
      return;
    }
    if (e.kind === 'runaway') {
      const d = this.drones.find((q) => q.id === e.ids[0]); if (d) { e.x = d.x; e.y = d.y; e.z = d.z; }
      if (!d || d.state === 'defeat') return this.finish(e, 3, 'Runaway drone down! The parcel is saved', ev);
      if (e.t > e.limit) { d.state = 'defeat'; d.t = 999; return this.miss(e, 'The runaway drone got away. Another will turn up', ev); }
      return;
    }
    // cat, kite and tourist: grab (or catch), then land on a pad
    if (e.item === 'held') { e.x = h.x; e.y = h.y + 0.6; e.z = h.z; if (!this.carrying) { e.item = e.kind === 'fall' ? 'fall' : 'stuck'; if (e.kind !== 'fall') { e.x = e.hx; e.y = e.hy; e.z = e.hz; } } return; }
    if (e.where === FLYER_SITE && e.item === 'stuck') this.onFlyer(e);
    if (e.t > e.limit && e.item === 'stuck') return this.miss(e, e.kind === 'cat' ? 'The cat climbed down by itself in the end' : e.kind === 'kite' ? 'The kite blew free by itself' : 'A crane crew helped them down. Another call soon', ev);
    const grab = h.state !== 'ko' && h.state !== 'stand' && h.state !== 'land' && dist(h.x, h.y + BODY_Y, h.z, e.x, e.y, e.z) < this.catchR;
    // a pickup frees the pad just left, so the hero can set the cat or kite straight down on the roof they took off from
    if (e.kind !== 'fall') { if (grab) { e.item = 'held'; this.carrying = true; h.left = null; ev.push({ k: 'pickup', kind: e.kind }); } return; }
    if (e.item === 'stuck') { const [fx, fz] = fwdOf(h.yaw), dx = e.x - h.x, dz = e.z - h.z, dd = Math.hypot(dx, dz), seen = dd < 6 || (dx * fx + dz * fz) / dd > 0.5; if ((dd < 26 && seen && e.t > 60) || e.t > 25 * TPS) { e.item = 'fall'; ev.push({ k: 'slip' }); } return; }
    if (e.item === 'fall') {
      e.y -= (this.assist ? 4.2 : 5.5) * DT;
      if (grab) { e.item = 'held'; this.carrying = true; h.left = null; ev.push({ k: 'pickup', kind: e.kind }); ev.push({ k: 'catch' }); return; }
      if (e.y <= 0.4) { e.y = 0.4; e.item = 'splash'; e.misses++; if (e.misses === 1) e.limit = Math.max(e.limit, e.t + 25 * TPS); ev.push({ k: 'splash' }); }
      return;
    }
    if (e.item === 'splash') { e.wait++; if (e.wait > 90) { e.y = Math.min(e.hy, e.y + 14 * DT); if (e.y >= e.hy) { e.item = 'stuck'; e.wait = 0; e.t = Math.max(e.t, 25 * TPS - 120); } } }
  }
  private finish(e: FreeEvent, stars: number, text: string, ev: Ev[]) {
    this.event = null; this.done++; this.save.events[e.kind]++; this.addStars(stars, ev); this.gap = 240 + Math.floor(this.fr() * 180); ev.push({ k: 'done', kind: e.kind, stars, text });
  }
  private miss(e: FreeEvent, text: string, ev: Ev[]) {
    for (const d of this.drones) if (e.ids.includes(d.id) && d.state !== 'defeat') { d.state = 'defeat'; d.t = 999; }
    if (this.carrying) this.carrying = false; this.event = null; this.missed++; this.gap = 180 + Math.floor(this.fr() * 120); ev.push({ k: 'missed', kind: e.kind, text });
  }
  /** drop the event without a word (a course has started, or the menu is calling) */
  cancelEvent() { const e = this.event; if (!e) return; for (const d of this.drones) if (e.ids.includes(d.id)) { d.state = 'defeat'; d.t = 999; } this.event = null; this.gap = 240; }

  protected override onLanded(p: Pad, ev: Ev[]) {
    ev.push({ k: 'land', pad: p.id });
    if (ROOFTOPS.includes(p.id) && !this.save.roofs.includes(p.id)) { this.save.roofs.push(p.id); this.addStars(1, ev); ev.push({ k: 'roof', pad: p.id, n: this.save.roofs.length, of: ROOFTOPS.length }); }
    const e = this.event; if (!e || e.item !== 'held' || !this.carrying) return;
    if (e.kind === 'kite' && e.pad !== p.id) return;
    this.carrying = false; ev.push({ k: 'deliver', pad: p.id });
    this.finish(e, 3, e.kind === 'cat' ? 'The cat is safe and purring!' : e.kind === 'kite' ? 'Kite returned! The kid is over the moon' : 'The tourist is safe! They want a selfie', ev);
  }
  protected override knockedOut(ev: Ev[]) {
    // no fail screen in Free Flight: shake it off on the nearest pad with full energy; anything carried goes back
    const p = this.nearestPad(), h = this.hero; if (this.carrying) { this.carrying = false; const e = this.event; if (e) { e.item = 'stuck'; e.x = e.hx; e.y = e.hy; e.z = e.hz; e.t = 0; } }
    Object.assign(h, { x: p.x, y: p.y, z: p.z, vx: 0, vy: 0, vz: 0, state: 'stand', t: 0, pad: p.id, padFrom: null, left: null });
    this.hp = this.maxHp; this.invuln = 120; ev.push({ k: 'respawn' });
  }

  // ---- ring courses ----
  private tickCourse(ev: Ev[]) {
    const h = this.hero, c = this.course, R = this.ringR, at = (q: [number, number, number]) => dist(h.x, h.y + BODY_Y, h.z, q[0], q[1], q[2]) < R;
    if (!c) {
      if (this.carrying || h.state === 'stand') return;
      for (const k of COURSES) if (at(k.hoops[0])) { this.cancelEvent(); this.course = { id: k.id, n: 1, t: 0, since: 0 }; if (this.guide === k.id) this.guide = null; ev.push({ k: 'course', id: k.id }); return; }
      return;
    }
    const k = COURSES.find((q) => q.id === c.id)!; c.t++; c.since++;
    if (at(k.hoops[c.n])) {
      c.n++; c.since = 0; ev.push({ k: 'hoop', n: c.n - 1, of: k.hoops.length - 1 });
      if (c.n >= k.hoops.length) {
        const s = this.save, prev = s.bests[k.id] ?? 0, best = !prev || c.t < prev; if (best) s.bests[k.id] = c.t;
        let stars = 0; if (!s.finished.includes(k.id)) { s.finished.push(k.id); stars += 3; } if (c.t <= k.par * TPS && !s.par.includes(k.id)) { s.par.push(k.id); stars += 2; }
        this.addStars(stars, ev); this.course = null; this.gap = Math.max(this.gap, 240); ev.push({ k: 'finish', id: k.id, ticks: c.t, best, stars });
      }
      return;
    }
    if (c.since > 25 * TPS) { this.course = null; ev.push({ k: 'quit', id: k.id }); }
  }
  /** leave the course being raced (the log's button, or a long way off the line) */
  quitCourse(ev: Ev[] = []) { if (this.course) { ev.push({ k: 'quit', id: this.course.id }); this.course = null; } }

  override goal(): Goal {
    const h = this.hero, e = this.event, c = this.course;
    if (e) {
      if (e.kind === 'pack' || e.kind === 'runaway') {
        const ds = this.drones.filter((d) => e.ids.includes(d.id) && d.state !== 'defeat'); let d = ds[0], bd = Infinity; for (const q of ds) { const k = dist(q.x, q.y, q.z, h.x, h.y, h.z); if (k < bd) { bd = k; d = q; } }
        if (d) return { x: d.x, y: d.y, z: d.z, label: e.kind === 'pack' ? `Blast the satay snatchers at ${e.where}: J or click (${ds.length} left)` : 'Blast the runaway delivery drone: J or click', kind: 'drone' };
      } else if (e.item === 'held') {
        const what = e.kind === 'cat' ? 'the cat' : e.kind === 'kite' ? 'the kite' : 'the tourist', over = this.padUnder();
        if (e.kind === 'kite') { const p = freePad(e.pad!); return { x: p.x, y: p.y, z: p.z, label: over?.id === p.id ? 'Hold C to land: the kid is waiting' : `Take the kite to the kid on ${p.name}`, kind: 'pad' }; }
        const p = this.nearestPad(); return { x: p.x, y: p.y, z: p.z, label: over ? `Hold C to land and set ${what} down` : `Carry ${what} down to a pad: ${p.name} is nearest`, kind: 'pad' };
      } else if (e.kind === 'cat' || e.kind === 'kite') return { x: e.x, y: e.y, z: e.z, label: `${e.kind === 'cat' ? 'A cat' : 'A kite'} is stuck on ${e.where}: fly into it to grab it`, kind: 'item' };
      else if (e.item === 'stuck') return { x: e.x, y: e.y, z: e.z, label: `A tourist is slipping off ${e.where}! Fly close, ready to catch`, kind: 'worker' };
      else if (e.item === 'fall') return { x: e.x, y: e.y, z: e.z, label: 'Catch the falling tourist: fly into them!', kind: 'worker' };
      else return { x: e.x, y: e.y, z: e.z, label: 'Splash! They are fine and climbing back up: try again', kind: 'worker' };
    }
    if (c) { const k = COURSES.find((q) => q.id === c.id)!, [x, y, z] = k.hoops[c.n]; return { x, y, z, label: `${k.name}: hoop ${c.n} of ${k.hoops.length - 1} · ${fmtT(c.t)} s`, kind: 'ring' }; }
    if (this.guide) { const k = COURSES.find((q) => q.id === this.guide)!, [x, y, z] = k.hoops[0]; return { x, y, z, label: `Fly through the gold start hoop: ${k.name}`, kind: 'ring' }; }
    if (h.state === 'stand') return { x: h.x, y: h.y, z: h.z, label: 'Press Space to take off', kind: 'none' };
    const t = this.nearestToken(); if (t && t.d < 30) return { x: h.x, y: h.y, z: h.z, label: `A golden Merlion token is close (${Math.round(t.d)} m): look around`, kind: 'none' };
    return { x: h.x, y: h.y, z: h.z, label: 'Free Flight: fly anywhere. Something will turn up nearby soon', kind: 'none' };
  }
}
