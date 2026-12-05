// Skyline Guardians, Free Flight: the whole city with no timer and no fail screen: Marina Bay, the Singapore River,
// Chinatown, Kallang and Gardens by the Bay. Pop-up events spawn close to the hero, in whichever district they are in (a
// SwarmCo pack at a hawker centre, a cat or a kid's kite stuck up high, a tourist slipping off a ledge, a runaway delivery
// drone); eight ring courses race round the landmarks, golden Merlion tokens hide on rooftops and under bridges, and
// rooftop pads count first landings. Every verb is one the story teaches: fly, land, blast, carry. Deterministic like the
// story: events come from a seeded generator of their own, so the story's draws are untouched.
import {
  CBD, DT, GLUTTONS, NONE, PADS, SOLIDS, SUPERTREES, TPS, WORLD, SkylineGame, BODY_Y, fwdOf, rightOf, insideSolid, rng,
  type Drone, type Ev, type Goal, type Input, type Pad, type Shape, type Tow, type Who,
} from './skyline-game.js';
import { BARGES, BARGE_DECK, BURSTS, SHOW, SHOW_AT, TRAIL, freshShow, type Show } from './skyline-night.js';
import { TRAINING, VERBS, untrained, type SuitSave, type VerbId } from './skyline-suits.js';
import { DISTRICTS, SUPERTREES_MORE, TOKEN_BASE, districtAt, districtById, districtPads, liveDistricts, type DistrictId } from './skyline-districts.js';
import { edgeOf } from './skyline-world.js';
import { MRT_ON, RIDE_T, arrival, liveStations, rideChoices, stationById, stationSolid, type Ride } from './skyline-mrt.js';
/** the new districts in play (lib/skyline-districts.ts): their Free Flight data goes after the lists below, in DISTRICTS order */
const NEW_LIVE = liveDistricts().filter((d) => d.free);

/** v2 (the districts) keeps every v1 id and token index, so a v1 save carries over as it is (migrateFree); v3 (05-12-2026)
 *  adds where the hero last was, so Free Flight carries on there (from the nearest pad) and not back at Merlion Park */
export const FREE_KEY = 'skyline-free-v3', FREE_KEY_V2 = 'skyline-free-v2', FREE_KEY_V1 = 'skyline-free-v1';
export type EventKind = 'pack' | 'cat' | 'kite' | 'fall' | 'runaway' | 'storm' | 'lift' | 'armoured' | 'speedy';
/** the calls every hero gets */
export const EVENT_KINDS: EventKind[] = ['pack', 'cat', 'kite', 'fall', 'runaway'];
/** the calls that need a suit power, and the power: they join the bag only once it is worn and trained */
export const SUIT_KINDS: [EventKind, VerbId][] = [['storm', 'shield'], ['lift', 'tractor'], ['armoured', 'pods'], ['speedy', 'dash']];
export const ALL_KINDS: EventKind[] = [...EVENT_KINDS, ...SUIT_KINDS.map(([k]) => k)];
export const EVENT_NAMES: Record<EventKind, string> = {
  pack: 'Satay snatchers', cat: 'Stuck cat', kite: 'Stuck kite', fall: 'Falling tourist', runaway: 'Runaway drone',
  storm: 'Drone storm', lift: 'Heavy lift', armoured: 'Armoured snatchers', speedy: 'Speedy snatchers',
};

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
/** the MRT stations in play (lib/skyline-mrt.ts): pads on their canopies. Only a game made with the MRT on (FreeOpts.mrt,
 *  MRT_ON when left out, false until packet I) has them, after every other pad; they are not rooftops */
export const STATION_PADS: Pad[] = liveStations().map(({ id, name, x, y, z, r }) => ({ id, name, x, y, z, r }));
/** the rooftops that count ("landed on 7 of 25 rooftops"): every pad but the Merlion Park one at ground level */
/** Free Flight's start heading on the Merlion pad (the story starts square to the bay, -π/2) */
export const FREE_START_YAW = -0.95;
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
  ...NEW_LIVE.flatMap((d) => d.free!.stalls),
];
/** Free Flight's solids: the story's (the districts' included), the two new hawker stalls, and the CBD roof slabs (the scene draws them 1.2 m thick; the rooftop pads sit on them), flush with the walls so a hero climbing a wall never catches under a lip */
export const FREE_SOLIDS: Shape[] = [
  ...SOLIDS, ...STALLS.filter((s) => s.build).map((s): Shape => ({ k: 'box', x0: s.x0, x1: s.x1, y0: 0, y1: s.h, z0: s.z0, z1: s.z1 })),
  ...CBD.map(([x, z, w, d, h]): Shape => ({ k: 'box', x0: x - w / 2, x1: x + w / 2, y0: h, y1: h + 1.2, z0: z - d / 2, z1: z + d / 2 })),
];
/** with the MRT on: the station canopies and pads too */
const MRT_SOLIDS: Shape[] = [...FREE_SOLIDS, ...liveStations().map(stationSolid)], MRT_PADS: Pad[] = [...FREE_PADS, ...STATION_PADS];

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
for (const d of NEW_LIVE) for (const k of ['cat', 'kite', 'fall'] as const) SITES[k].push(...d.free![k]);

/** the runaway delivery drone's loop: this wide, at 10 m/s with help on (12 off), so the hero (15 m/s) can chase it down */
export const RUN_R = 18;
/** open-air loops for a runaway drone when nothing round the hero is clear (deep among the CBD towers) */
export const LOOPS: [number, number, number][] = [[-100, 40, -70], [-100, 40, 95], [-60, 30, -40], [0, 30, 0], [60, 30, -20], [130, 40, 0], [150, 30, 120], [40, 30, 115], [-40, 30, 60], [-150, 112, -30], [-150, 112, 40],
  [-200, 30, -110], [-300, 30, -130], [-260, 40, 40], [-260, 70, 120], [165, 30, -235], [200, 40, -170], [215, 45, 60], [250, 50, 110],
  ...NEW_LIVE.flatMap((d) => d.free!.loops)];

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
  // the new districts' courses, once ready (the id is the district's)
  ...NEW_LIVE.filter((d) => d.free!.course && d.course.length).map((d): Course => ({ id: d.id, name: d.free!.course!.name, par: d.free!.course!.par, hoops: d.course })),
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
  ...DISTRICTS.filter((d) => d.id !== 'bay' && !d.free).flatMap((d) => d.collectibles),
  // and ten in each new district in play
  ...NEW_LIVE.flatMap((d) => d.collectibles),
];
/** what the save calls each of TOKENS (FreeSave.tokens holds these): its index for the first seventy, and for a new
 *  district's ten, TOKEN_BASE onwards (70 for Sentosa ... 110 for Changi), whichever districts are in play */
export const TOKEN_KEYS: number[] = [...TOKENS.slice(0, 70).map((_, i) => i), ...NEW_LIVE.flatMap((d) => d.collectibles.map((_, i) => TOKEN_BASE[d.id] + i))];
/** every key a save may hold, ready or not: the first seventy and ten for each new district */
export const TOKEN_KEY_MAX = 120;

/** jet colours: cosmetic, unlocked by the stars total */
export const JETS = [
  { id: 'teal', name: 'Teal jets', stars: 0, color: 0xd8fbff },
  { id: 'gold', name: 'Gold jets', stars: 15, color: 0xffd45a },
  { id: 'coral', name: 'Coral jets', stars: 40, color: 0xff8a78 },
  { id: 'violet', name: 'Violet jets', stars: 75, color: 0xc49aff },
];

/** the sky to fly under, picked in the log */
export const SKIES = [{ id: 'day', name: 'Day' }, { id: 'golden', name: 'Golden hour' }, { id: 'dusk', name: 'Dusk' }, { id: 'night', name: 'Night' }] as const;
export type SkyId = (typeof SKIES)[number]['id'];
export interface FreeSave { v: 3; stars: number; events: Record<EventKind, number>; bests: Record<string, number>; finished: string[]; par: string[]; tokens: number[]; roofs: string[]; jet: string; sky: SkyId;
  /** night shows finished (the first unlocks the Marina lights paint job); added on 05-12-2026, 0 in older saves */
  shows: number;
  /** where the hero last was (x, z and heading): Free Flight starts again on the pad nearest it; null on a fresh save (Merlion Park) */
  at: { x: number; z: number; yaw: number } | null;
  /** the MRT stations visited (landed on, or flown over their district): the ride card lists these; [] in older saves */
  stations: string[] }
export const freshFree = (): FreeSave => ({ v: 3, stars: 0, events: Object.fromEntries(ALL_KINDS.map((k) => [k, 0])) as Record<EventKind, number>, bests: {}, finished: [], par: [], tokens: [], roofs: [], jet: 'teal', sky: 'day', shows: 0, at: null, stations: [] });
export function parseFree(raw: string | null): FreeSave {
  const f = freshFree(); let s: Partial<FreeSave> | null = null; try { s = JSON.parse(raw ?? ''); } catch { /* a bad save */ }
  if (!s || typeof s !== 'object' || ![1, 2, 3].includes(s.v as number)) return f;
  const n = (v: unknown) => Math.max(0, Math.round(Number(v)) || 0), ids = (v: unknown, ok: (x: string) => boolean) => Array.isArray(v) ? [...new Set(v.map(String).filter(ok))] : [];
  f.stars = n(s.stars); for (const k of ALL_KINDS) f.events[k] = n((s.events as Record<string, unknown> | undefined)?.[k]);
  for (const c of COURSES) { const b = n((s.bests as Record<string, unknown> | undefined)?.[c.id]); if (b) f.bests[c.id] = b; }
  f.finished = ids(s.finished, (x) => COURSES.some((c) => c.id === x)); f.par = ids(s.par, (x) => COURSES.some((c) => c.id === x)); f.roofs = ids(s.roofs, (x) => ROOFTOPS.includes(x));
  f.tokens = Array.isArray(s.tokens) ? [...new Set(s.tokens.map(Number).filter((i) => TOKEN_KEYS.includes(i)))] : [];
  f.stations = ids(s.stations, (x) => !!stationById(x));
  f.jet = JETS.some((j) => j.id === s!.jet && j.stars <= f.stars) ? String(s.jet) : 'teal';
  f.sky = SKIES.find((k) => k.id === s!.sky)?.id ?? 'day'; f.shows = n(s.shows);
  const a = s.at as { x?: unknown; z?: unknown; yaw?: unknown } | null | undefined, ax = Number(a?.x), az = Number(a?.z), ay = Number(a?.yaw);
  f.at = a && [ax, az, ay].every(Number.isFinite) && ax >= WORLD.x0 && ax <= WORLD.x1 && az >= WORLD.z0 && az <= WORLD.z1 ? { x: ax, z: az, yaw: ay } : null;
  return f;
}
/** the save to load: the newest key there is (v3, else v2, else a v1 carried over: every older id and token index is still the
 *  same, and an older save has no last spot, so it starts at Merlion Park), else a fresh one */
export function migrateFree(...raws: (string | null)[]): FreeSave { const r = raws.find((x) => x != null); return parseFree(r ?? null); }
/** the pad Free Flight starts again on: the one nearest where the hero last was (Merlion Park on a fresh save) */
export function resumePad(at: FreeSave['at']): Pad {
  if (!at) return freePad('merlion');
  let best = FREE_PADS[0], bd = Infinity; for (const p of FREE_PADS) { const d = Math.hypot(p.x - at.x, p.z - at.z); if (d < bd) { bd = d; best = p; } }
  return best;
}
/** where that is, for the start card and the log: the pad and its district */
export const resumeWhere = (at: FreeSave['at']) => { const p = resumePad(at); return { pad: p.name, district: districtById(districtAt(p.x, p.z)).name }; };

export interface FreeEvent {
  kind: EventKind; where: string; t: number; limit: number;
  /** the item (cat, kite, tourist) and where it came from; the drones' ids for the pack and the runaway */
  x: number; y: number; z: number; hx: number; hy: number; hz: number; item: 'stuck' | 'fall' | 'held' | 'splash' | 'none';
  pad: string | null; ids: number[]; downed: number; escaped: number; cx: number; cy: number; cz: number; a0: number; misses: number; wait: number;
}
export interface CourseRun { id: string; n: number; t: number; since: number }
export interface FreeOpts { seed?: number; assist?: boolean; who?: Who; save?: FreeSave | null; suit?: SuitSave | null;
  /** the MRT stations and their ride card (lib/skyline-mrt.ts); MRT_ON when left out */
  mrt?: boolean }
/** a bolt a storm drone (or a shield drill's practice drone, with foam) fires at the hero */
/** a storm bolt bounced off the shield: how fast it flies back (m/s) and how long it stuns the drone whose shell it breaks (ticks) */
const BOUNCE_SPEED = 30, BOUNCE_STUN = 180;
/** the drone storm: ticks between bolts (one drone fires at a time, in turn), the red glow before each, and the power a bounced bolt gives back */
export const STORM = { period: { assist: 170, strict: 130 }, wind: { assist: 70, strict: 55 }, refund: 20, home: 0.08 };
export interface Bolt { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; foam: boolean; from?: number; back?: boolean }
/** a training run: which power, how long it has run, how many of its targets are done */
export interface Training { verb: VerbId; t: number; n: number; need: number; seen: number[] }
const dist = (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => Math.hypot(ax - bx, ay - by, az - bz);
export const fmtT = (ticks: number) => (ticks / TPS).toFixed(1);
const TRAINING_NAME: Record<VerbId, string> = { shield: 'Bubble shield', tractor: 'Tractor beam', pods: 'Rocket pods', dash: 'Sonic dash' };
const FLOOR_Y = 0.8;

export class FreeFlight extends SkylineGame {
  override readonly free: boolean = true;
  save: FreeSave; event: FreeEvent | null = null; course: CourseRun | null = null; guide: string | null = null; gap = 100; lastSite = ''; nearT = 0; done = 0; missed = 0;
  private fr: () => number; private bag: EventKind[] = [];
  /** the suit's own draws (training spots, the power calls), apart from the events', so a hero with no upgrades sees the same city */
  private sr: () => number; bolts: Bolt[] = []; training: Training | null = null; trainAt: [number, number, number] | null = null;
  /** the heavy crate a lift call is about (where it is, and whether it has come to rest) */
  crate: { x: number; y: number; z: number; rest: boolean } | null = null;
  /** the night show over the bay (lib/skyline-night.ts): only while the sky is night, on a stream of its own */
  show: Show | null = null; private nr: () => number;
  constructor(o: FreeOpts = {}) {
    super({ seed: o.seed, assist: o.assist, who: o.who, stage: 0, suit: o.suit ?? null });
    this.mrt = o.mrt ?? MRT_ON;
    // start on Merlion Park facing up the bay at an angle, so the statue stands left of the hero, clear of the power panel
    this.hero.yaw = FREE_START_YAW;
    // a save with a last spot carries on from there: standing on the pad nearest it, facing the way the hero last faced
    if (o.save?.at) { const p = resumePad(o.save.at); Object.assign(this.hero, { x: p.x, y: p.y, z: p.z, yaw: o.save.at.yaw, pad: p.id }); }
    this.fr = rng((o.seed ?? 1) * 104729 + 71); this.sr = rng((o.seed ?? 1) * 7867 + 29); this.nr = rng((o.seed ?? 1) * 7919 + 13); this.save = o.save ? { ...o.save, events: { ...o.save.events }, bests: { ...o.save.bests }, finished: [...o.save.finished], par: [...o.save.par], tokens: [...o.save.tokens], roofs: [...o.save.roofs], stations: [...(o.save.stations ?? [])] } : freshFree();
  }
  /** the save as it stands, with where the hero is now: what the page writes (on every event, every few seconds, and as the tab closes) */
  get saveNow(): FreeSave { const h = this.hero; return { ...this.save, at: { x: Math.round(h.x * 10) / 10, z: Math.round(h.z * 10) / 10, yaw: Math.round(h.yaw * 1000) / 1000 } }; }
  /** the MRT is on in this game: stations to land on, and the ride card */
  readonly mrt: boolean;
  override get pads() { return this.mrt ? MRT_PADS : FREE_PADS; }
  override get solids() { return this.mrt ? MRT_SOLIDS : FREE_SOLIDS; }
  get pickR() { return this.assist ? 6 : 4.5; }
  get tokensLeft() { return TOKENS.length - this.save.tokens.length; }
  get jetColor() { return (JETS.find((j) => j.id === this.save.jet) ?? JETS[0]).color; }

  // ---- the tick: events, courses, tokens ----
  protected override tickMode(ev: Ev[]) {
    const h = this.hero;
    if (this.save.sky === 'night' || this.show) this.tickShow(ev);
    if (this.suit) this.tickTraining(ev);
    if (this.event) this.tickEvent(this.event, ev);
    else if (!this.course && !this.guide && !this.training && !this.trainAt && !untrained(this.suit) && !this.showSoon && --this.gap <= 0) this.spawn(undefined, ev); // a power waiting to be learnt comes first: its beacon, then calls
    for (const d of this.drones) this.tickFreeDrone(d, ev);
    if (this.bolts.length) this.tickBolts(ev);
    this.drones = this.drones.filter((d) => d.state !== 'defeat' || d.t < 50);
    this.tickCourse(ev);
    // golden tokens: fly into one to pick it up; a soft ping every couple of seconds while one is close
    let near = Infinity;
    TOKENS.forEach(([x, y, z], i) => {
      if (this.save.tokens.includes(TOKEN_KEYS[i])) return; const d = dist(h.x, h.y + BODY_Y, h.z, x, y, z);
      if (d < this.pickR) { this.save.tokens.push(TOKEN_KEYS[i]); this.addStars(1, ev); ev.push({ k: 'token', n: this.save.tokens.length, of: TOKENS.length }); } else near = Math.min(near, d);
    });
    if (this.nearT > 0) this.nearT--; if (near < 30 && this.nearT === 0) { this.nearT = 150; ev.push({ k: 'near' }); }
  }
  /** the nearest uncollected token and how far it is (for the hint) */
  nearestToken(): { i: number; d: number } | null {
    const h = this.hero; let bi = -1, bd = Infinity;
    for (let i = 0; i < TOKENS.length; i++) { if (this.save.tokens.includes(TOKEN_KEYS[i])) continue; const [x, y, z] = TOKENS[i], d = dist(h.x, h.y + BODY_Y, h.z, x, y, z); if (d < bd) { bd = d; bi = i; } }
    return bi < 0 ? null : { i: bi, d: bd };
  }
  private addStars(n: number, ev: Ev[]) {
    const before = this.save.stars; this.save.stars += n;
    for (const j of JETS) if (j.stars > before && j.stars <= this.save.stars) ev.push({ k: 'unlock', name: j.name });
  }

  /** start an event near the hero: the next kind from a shuffled bag whose nearest site is close enough, else a runaway drone */
  spawn(kind?: EventKind, ev: Ev[] = []): FreeEvent {
    if (!this.bag.length) { this.bag = [...EVENT_KINDS, ...SUIT_KINDS.filter(([, v]) => this.has(v) && this.suit?.trained.includes(v)).map(([k]) => k)]; for (let i = this.bag.length - 1; i > 0; i--) { const j = Math.floor(this.fr() * (i + 1)); [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]]; } }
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
    if (k === 'storm' || k === 'lift' || k === 'armoured' || k === 'speedy') return this.makeSuit(k, base, force);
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
        if (edgeOf(cx, cz, this.region).inner < R + 6) continue;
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
    if (e.kind === 'armoured') return `Armoured snatchers at ${e.where}! Palm blasts bounce off: crack them with rockets (U)`;
    if (e.kind === 'speedy') return `Speedy snatchers at ${e.where}! Dash through them (X) to stun them, then blast`;
    if (e.kind === 'storm') return `A SwarmCo drone storm ${e.where}! Blasts glance off their charged shells: hold K as a bolt comes, so it bounces back and cracks one, then blast`;
    if (e.kind === 'lift') return `A crate of durians is too heavy to carry at ${e.where}: tow it with the tractor beam (hold I) to ${freePad(e.pad!).name}`;
    if (e.kind === 'runaway') return `A runaway delivery drone is loose ${e.where}! Blast it down`;
    if (e.kind === 'cat') return `A cat is stuck on ${e.where}!`;
    if (e.kind === 'kite') return `A kid's kite is stuck on ${e.where}!`;
    return `A tourist is slipping off ${e.where}!`;
  }

  private tickFreeDrone(d: Drone, ev: Ev[]) {
    d.t++; if (d.state === 'defeat') return;
    if (d.state === 'hurt') { if (d.t >= 14) { d.state = d.prev === 'hurt' ? 'move' : d.prev; d.t = 0; } return; }
    if (d.stun) { d.stun--; if (this.tow?.id !== d.id) d.y += Math.sin(d.t * 0.5) * 0.02; return; }
    if (d.kind === 'hijack') return this.tickHijacker(d);
    if (d.kind) return this.tickSuitDrone(d, ev);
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
  protected override damageDrone(d: Drone, n: number, ev: Ev[], rocket = false) {
    const was = d.state; super.damageDrone(d, n, ev, rocket); const e = this.event;
    if (was !== 'defeat' && d.state === 'defeat' && e && e.ids.includes(d.id)) e.downed++;
    const tr = this.training; if (tr && was !== 'defeat' && d.state === 'defeat' && (tr.verb === 'tractor' || tr.verb === 'pods') && d.kind && !tr.seen.includes(d.id)) { tr.seen.push(d.id); tr.n++; ev.push({ k: 'drill', n: tr.n, of: tr.need }); }
  }

  private tickEvent(e: FreeEvent, ev: Ev[]) {
    const h = this.hero; e.t++;
    if (e.kind === 'lift') return this.tickLift(e, ev);
    if (e.kind === 'storm' || e.kind === 'armoured' || e.kind === 'speedy') {
      const live = this.drones.some((d) => e.ids.includes(d.id) && d.state !== 'defeat'), n = e.ids.length;
      if (!live) return e.downed >= n - (e.kind === 'storm' ? 0 : 1) ? this.finish(e, 4 + (e.escaped === 0 ? 1 : 0), e.kind === 'storm' ? 'The drone storm is grounded!' : `Snatchers stopped! ${e.downed} of ${n} down`, ev) : this.miss(e, `The snatchers got away from ${e.where}. More will come`, ev);
      if (e.t > e.limit) return this.miss(e, e.kind === 'storm' ? 'The drone storm blew over' : 'The snatchers got away. More will come', ev);
      return;
    }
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
    if (this.crate) { this.crate = null; this.release(); }
    for (const d of this.drones) if (e.ids.includes(d.id) && d.state !== 'defeat') { d.state = 'defeat'; d.t = 999; }
    if (this.carrying) this.carrying = false; this.event = null; this.missed++; this.gap = 180 + Math.floor(this.fr() * 120); ev.push({ k: 'missed', kind: e.kind, text });
  }
  /** drop the event without a word (a course has started, or the menu is calling) */
  cancelEvent() { const e = this.event; if (!e) return; for (const d of this.drones) if (e.ids.includes(d.id)) { d.state = 'defeat'; d.t = 999; } this.event = null; this.gap = 240; if (this.crate) { this.crate = null; this.release(); } }

  protected override onLanded(p: Pad, ev: Ev[]) {
    ev.push({ k: 'land', pad: p.id });
    if (ROOFTOPS.includes(p.id) && !this.save.roofs.includes(p.id)) { this.save.roofs.push(p.id); this.addStars(1, ev); ev.push({ k: 'roof', pad: p.id, n: this.save.roofs.length, of: ROOFTOPS.length }); }
    // a station: the ride card (not while carrying something, or racing a course)
    if (this.mrt && STATION_PADS.some((q) => q.id === p.id)) { this.visit(p.id); if (!this.carrying && !this.course) { this.ride = { phase: 'card', at: p.id, to: null, t: 0 }; ev.push({ k: 'ride', phase: 'open', at: p.id, to: null }); } }
    const e = this.event; if (!e || e.item !== 'held' || !this.carrying) return;
    if (e.kind === 'kite' && e.pad !== p.id) return;
    this.carrying = false; ev.push({ k: 'deliver', pad: p.id });
    this.finish(e, 3, e.kind === 'cat' ? 'The cat is safe and purring!' : e.kind === 'kite' ? 'Kite returned! The kid is over the moon' : 'The tourist is safe! They want a selfie', ev);
  }
  protected override knockedOut(ev: Ev[]) {
    // no fail screen in Free Flight: shake it off on the nearest pad with full energy; anything carried goes back
    const p = this.nearestPad(), h = this.hero; this.release(); this.bolts = [];
    if (this.training) this.endTraining(false, ev);
    if (this.carrying) { this.carrying = false; const e = this.event; if (e) { e.item = 'stuck'; e.x = e.hx; e.y = e.hy; e.z = e.hz; e.t = 0; } }
    Object.assign(h, { x: p.x, y: p.y, z: p.z, vx: 0, vy: 0, vz: 0, state: 'stand', t: 0, pad: p.id, padFrom: null, left: null });
    this.hp = this.maxHp; this.invuln = 120; ev.push({ k: 'respawn' });
  }

  // ---- ring courses ----
  private tickCourse(ev: Ev[]) {
    const h = this.hero, c = this.course, R = this.ringR, at = (q: [number, number, number]) => dist(h.x, h.y + BODY_Y, h.z, q[0], q[1], q[2]) < R;
    if (!c) {
      if (this.carrying || h.state === 'stand' || this.showOn) return;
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

  // ---- the suit's powers in Free Flight: the beam's extra targets, the crate, the new calls, the training runs ----
  protected override get load() { return this.tow?.k === 'crate' ? VERBS.tractor.towSpeed : 1; }
  protected override towTarget(): Tow | null {
    const T = VERBS.tractor, cone = T.cone + (this.assist ? 0.25 : 0), e = this.event; let best = super.towTarget(), bs = best ? this.towScore(best) : Infinity;
    const try1 = (t: Tow, x: number, y: number, z: number) => { const s = this.inCone(x, y, z, cone, T.range); if (s >= 0 && s < bs) { bs = s; best = t; } };
    if (e && (e.kind === 'cat' || e.kind === 'kite') && e.item === 'stuck' && e.where !== FLYER_SITE && !this.carrying) try1({ k: 'item', id: 0 }, e.x, e.y, e.z);
    if (e?.kind === 'lift' && this.crate) try1({ k: 'crate', id: 0 }, this.crate.x, this.crate.y, this.crate.z);
    return best;
  }
  private towScore(t: Tow) { const d = this.drones.find((q) => q.id === t.id); return d ? this.inCone(d.x, d.y, d.z, Math.PI, 1e9) : Infinity; }
  protected override reel(t: Tow, ev: Ev[]): boolean {
    const h = this.hero, e = this.event;
    if (t.k === 'drone') { const d = this.drones.find((q) => q.id === t.id); if (d) d.armour = false; return super.reel(t, ev); }
    if (t.k === 'item') {
      if (!e || e.item !== 'stuck' || this.carrying) return false; const dx = h.x - e.x, dy = h.y + BODY_Y - e.y, dz = h.z - e.z, L = Math.hypot(dx, dy, dz); if (L > VERBS.tractor.range + 10) return false;
      if (L < this.catchR) { e.item = 'held'; this.carrying = true; h.left = null; ev.push({ k: 'pickup', kind: e.kind }); ev.push({ k: 'reeled' }); return false; }
      const sp = VERBS.tractor.reel * DT; e.x += dx / L * sp; e.y += dy / L * sp; e.z += dz / L * sp; return true;
    }
    const c = this.crate; if (!c || !e) return false; const [fx, fz] = fwdOf(h.yaw), tx = h.x - fx * 1.5, ty = h.y - 3.2, tz = h.z - fz * 1.5, dx = tx - c.x, dy = ty - c.y, dz = tz - c.z, L = Math.hypot(dx, dy, dz);
    if (L > VERBS.tractor.range + 10) return false; const sp = Math.min(L, 22 * DT); if (L > 1e-6) { c.x += dx / L * sp; c.y += dy / L * sp; c.z += dz / L * sp; } c.rest = false; return true;
  }
  protected override onStun(d: Drone, ev: Ev[]) {
    super.onStun(d, ev); d.satay = false; const tr = this.training;
    if (tr?.verb === 'dash' && d.kind === 'drill' && !tr.seen.includes(d.id)) { tr.seen.push(d.id); tr.n++; ev.push({ k: 'drill', n: tr.n, of: tr.need }); }
  }
  /** a spot in open air about `far` ahead (or round about), for a training run or a storm */
  private openSpot(far: number, R: number): [number, number, number] {
    const h = this.hero, [fx, fz] = fwdOf(h.yaw), cy = Math.max(12, Math.min(70, h.y + 2));
    for (const f of [far, far * 0.7, far * 1.4]) for (let k = 0; k < 8; k++) {
      const a = Math.atan2(fz, fx) + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 4), cx = h.x + Math.cos(a) * f, cz = h.z + Math.sin(a) * f;
      if (edgeOf(cx, cz, this.region).inner < R + 6) continue;
      let clear = true; for (let q = 0; q < 12 && clear; q++) { const b = (q / 12) * Math.PI * 2; for (const dy of [-3, 0, 3]) if (insideSolid(cx + Math.cos(b) * R, cy + dy, cz + Math.sin(b) * R, 3, FREE_SOLIDS)) clear = false; }
      if (!clear || insideSolid(cx, cy, cz, 4, FREE_SOLIDS)) continue; return [cx, cy, cz];
    }
    return [...[...LOOPS].sort((p, q) => this.far(p[0], p[1], p[2]) - this.far(q[0], q[1], q[2]))[0]] as [number, number, number];
  }
  private makeSuit(k: EventKind, base: Omit<FreeEvent, 'where' | 'limit' | 'x' | 'y' | 'z' | 'hx' | 'hy' | 'hz'>, force: boolean): FreeEvent | null {
    const r = this.sr;
    if (k === 'storm') {
      const [cx, cy, cz] = this.openSpot(40, 14), d0 = districtAt(cx, cz), e: FreeEvent = { ...base, where: d0 === 'bay' ? 'over the bay' : `over ${districtById(d0).name}`, limit: 60 * TPS, x: cx, y: cy, z: cz, hx: cx, hy: cy, hz: cz, cx, cy, cz };
      const n = this.assist ? 3 : 4;
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + r(); const d: Drone = { id: this.nextId(), x: cx + Math.cos(a) * 10, y: cy + 2, z: cz + Math.sin(a) * 10, hp: 2, state: 'move', t: -i * 40, satay: false, ex: 0, ey: 0, ez: 0, boss: false, face: 0, prev: 'move', kind: 'storm', shell: true }; this.drones.push(d); e.ids.push(d.id); }
      return e;
    }
    if (k === 'lift') {
      const near = [...FREE_PADS].filter((p) => p.id !== 'merlion' || true).sort((a, b) => this.far(a.x, a.y, a.z) - this.far(b.x, b.y, b.z));
      const from = near.find((p) => this.far(p.x, p.y, p.z) > 12) ?? near[0]; if (!force && this.far(from.x, from.y, from.z) > FreeFlight.REACH) return null;
      const to = near.filter((p) => p.id !== from.id && Math.hypot(p.x - from.x, p.z - from.z) > 45 && Math.hypot(p.x - from.x, p.z - from.z) < 140 && Math.abs(p.y - from.y) < 50)[0] ?? near.find((p) => p.id !== from.id)!;
      this.crate = { x: from.x + 1.5, y: from.y + 0.7, z: from.z, rest: true };
      return { ...base, where: from.name, limit: 90 * TPS, x: this.crate.x, y: this.crate.y, z: this.crate.z, hx: this.crate.x, hy: this.crate.y, hz: this.crate.z, pad: to.id };
    }
    // armoured or speedy snatchers raid the nearest hawker stall, like the satay pack
    const s = [...STALLS].sort((a, b) => this.far((a.x0 + a.x1) / 2, 0, (a.z0 + a.z1) / 2) - this.far((b.x0 + b.x1) / 2, 0, (b.z0 + b.z1) / 2))[0];
    const sx = (s.x0 + s.x1) / 2, sz = (s.z0 + s.z1) / 2; if (!force && this.far(sx, 6, sz) > FreeFlight.REACH) return null;
    const e: FreeEvent = { ...base, where: s.name, limit: 60 * TPS, x: sx, y: s.h + 4, z: sz, hx: sx, hy: s.h + 4, hz: sz }, n = this.assist ? 3 : 4;
    for (let i = 0; i < n; i++) {
      const gx = s.x0 + r() * (s.x1 - s.x0), a = r() * Math.PI * 2;
      const d: Drone = { id: this.nextId(), x: gx, y: s.h + 3 + r() * 2, z: sz, hp: k === 'speedy' ? 3 : 2, state: 'idle', t: -i * 20, satay: true, ex: gx + Math.cos(a) * 110, ey: 26 + r() * 14, ez: sz + Math.sin(a) * 95, boss: false, face: 0, prev: 'idle' };
      if (k === 'armoured') d.armour = true; else d.kind = 'speedy'; this.drones.push(d); e.ids.push(d.id);
    }
    return e;
  }
  /** the suit's drones: a storm circles the hero and fires bolts; speedy snatchers make off fast; drills hang still and (for the shield) fire foam */
  private tickSuitDrone(d: Drone, ev: Ev[]) {
    const h = this.hero, tr = this.training;
    if (d.kind === 'speedy') {
      if (d.state === 'idle') { if (d.t >= (this.assist ? 150 : 100)) { d.state = 'move'; d.t = 0; } return; }
      const dx = d.ex - d.x, dy = d.ey - d.y, dz = d.ez - d.z, L = Math.hypot(dx, dy, dz), sp = (this.assist ? 9 : 11) * DT; d.face = Math.atan2(dx, dz);
      if (L < sp) { d.state = 'defeat'; d.t = 999; if (this.event) this.event.escaped++; ev.push({ k: 'escaped' }); return; }
      d.x += dx / L * sp; d.y += dy / L * sp; d.z += dz / L * sp; return;
    }
    if (d.kind === 'storm') {
      if (d.t < 0) return; const wind = this.assist ? STORM.wind.assist : STORM.wind.strict, period = this.assist ? STORM.period.assist : STORM.period.strict;
      if (d.state === 'windup') { d.face = Math.atan2(h.x - d.x, h.z - d.z); if (d.t >= wind) { this.fireBolt(d, false); d.state = 'move'; d.t = 0; } return; }
      const a = d.id * 1.7 + this.t * 0.012, tx = h.x + Math.cos(a) * 16, tz = h.z + Math.sin(a) * 16, ty = h.y + 5; d.x += (tx - d.x) * 0.02; d.y += (ty - d.y) * 0.02; d.z += (tz - d.z) * 0.02; d.face = Math.atan2(h.x - d.x, h.z - d.z);
      // the storm's shelled drones fire one at a time, in turn, so each bolt can be met with the shield (and the bar refills
      // between); a drone whose shell is broken stops firing and only flees
      const e = this.event; if (e?.kind !== 'storm' || (e.t + (period >> 1)) % period) return;
      const live = e.ids.filter((id) => this.drones.some((q) => q.id === id && q.state !== 'defeat' && q.shell));
      if (live.length && !this.drones.some((q) => q.kind === 'storm' && q.state === 'windup') && live[Math.floor((e.t + (period >> 1)) / period) % live.length] === d.id) { d.state = 'windup'; d.t = 0; } return;
    }
    // a drill: hangs where it was put, bobbing; the shield drill's drones take turns to flash red and fire foam
    d.y = d.ey + Math.sin((this.t + d.id * 20) * 0.04) * 0.4; d.face = Math.atan2(h.x - d.x, h.z - d.z);
    if (tr?.verb === 'shield' && d.kind === 'drill') {
      const turn = this.assist ? 100 : 80, mine = Math.floor(tr.t / turn) % 3 === d.ex, ph = tr.t % turn;
      if (mine && ph === 1) { d.state = 'windup'; d.t = 0; } if (d.state === 'windup' && d.t >= 42) { this.fireBolt(d, true); d.state = 'idle'; d.t = 0; }
    }
  }
  private fireBolt(d: Drone, foam: boolean) {
    const h = this.hero, dx = h.x - d.x, dy = h.y + BODY_Y - d.y, dz = h.z - d.z, L = Math.hypot(dx, dy, dz) || 1, sp = foam ? 12 : 16;
    this.bolts.push({ x: d.x, y: d.y, z: d.z, vx: dx / L * sp, vy: dy / L * sp, vz: dz / L * sp, t: 0, foam, from: d.id });
  }
  private tickBolts(ev: Ev[]) {
    const h = this.hero;
    for (const b of this.bolts) {
      b.t++;
      // a storm bolt bounced off the shield flies home to the drone that fired it and breaks its shell
      if (b.back) {
        const d = this.drones.find((q) => q.id === b.from && q.state !== 'defeat'); if (!d) { b.t = 999; continue; }
        const dx = d.x - b.x, dy = d.y - b.y, dz = d.z - b.z, L = Math.hypot(dx, dy, dz), sp = BOUNCE_SPEED * DT;
        if (L < sp + 0.8) { b.t = 999; if (d.shell) { d.shell = false; d.stun = Math.max(d.stun ?? 0, BOUNCE_STUN); ev.push({ k: 'shellbreak', x: d.x, y: d.y, z: d.z }); } continue; }
        b.vx = dx / L * BOUNCE_SPEED; b.vy = dy / L * BOUNCE_SPEED; b.vz = dz / L * BOUNCE_SPEED; b.x += b.vx * DT; b.y += b.vy * DT; b.z += b.vz * DT; b.t = Math.min(b.t, 200); continue;
      }
      // a storm bolt bends after the hero (gently, so it still flies past a sharp dodge): the shield, not a dodge, is the answer
      if (!b.foam) { const dx = h.x - b.x, dy = h.y + BODY_Y - b.y, dz = h.z - b.z, L = Math.hypot(dx, dy, dz) || 1, sp = Math.hypot(b.vx, b.vy, b.vz), k = STORM.home;
        b.vx += (dx / L * sp - b.vx) * k; b.vy += (dy / L * sp - b.vy) * k; b.vz += (dz / L * sp - b.vz) * k; }
      b.x += b.vx * DT; b.y += b.vy * DT; b.z += b.vz * DT;
      if (Math.hypot(h.x - b.x, h.y + BODY_Y - b.y, h.z - b.z) < (this.shieldOn ? VERBS.shield.radius : 1.3)) {
        if (!b.foam && this.shieldOn) { b.back = true; this.power = Math.min(this.powerMax, this.power + STORM.refund); ev.push({ k: 'bounce' }); continue; }
        b.t = 999; if (!b.foam) { this.hurtHero(ev); continue; }
        const tr = this.training; if (this.shieldOn) { ev.push({ k: 'block' }); if (tr?.verb === 'shield') { tr.n++; ev.push({ k: 'drill', n: tr.n, of: tr.need }); } } else ev.push({ k: 'splat' });
        continue;
      }
      if (insideSolid(b.x, b.y, b.z, 0.01, this.solids)) b.t = 999;
    }
    this.bolts = this.bolts.filter((b) => b.t < 240);
  }
  /** the heavy crate: towed by the beam, falls when let go, delivered when it is set down by the named pad */
  private tickLift(e: FreeEvent, ev: Ev[]) {
    const c = this.crate; if (!c) return this.miss(e, 'The crate went missing', ev);
    if (this.tow?.k !== 'crate' && !c.rest) { c.y -= 7 * DT; if (c.y <= FLOOR_Y || insideSolid(c.x, c.y - 0.5, c.z, 0.3, this.solids)) c.rest = true; }
    e.x = c.x; e.y = c.y; e.z = c.z; const p = freePad(e.pad!);
    if (Math.hypot(c.x - p.x, c.z - p.z) < p.r + 2.5 && c.y - p.y < 6 && c.y - p.y > -2) { this.release(); this.crate = null; return this.finish(e, 4, `Durians delivered to ${p.name}! The stall owner is thrilled`, ev); }
    if (e.t > e.limit) { this.release(); this.crate = null; return this.miss(e, 'A lorry came for the durians in the end', ev); }
  }
  private liftGoal(e: FreeEvent): Goal {
    const p = freePad(e.pad!);
    if (this.tow?.k === 'crate') return { x: p.x, y: p.y, z: p.z, label: `Towing the durian crate: keep holding I and fly it to ${p.name}`, kind: 'pad' };
    return { x: e.x, y: e.y, z: e.z, label: `A crate of durians at ${e.where}: face it and hold I to tow it to ${p.name}`, kind: 'item' };
  }

  // the training runs: a beacon goes out for a power bought but not yet trained; flying into it starts a short drill
  private tickTraining(ev: Ev[]) {
    const h = this.hero, v = untrained(this.suit), tr = this.training;
    if (tr) {
      // a drill teaches the one key, not the power bar: it stays full until the run ends
      tr.t++; this.power = this.powerMax;
      if (tr.n >= tr.need) return this.endTraining(true, ev);
      if (tr.t > TRAINING[tr.verb].seconds * TPS) return this.endTraining(false, ev);
      return;
    }
    if (!v) { this.trainAt = null; return; }
    // the beacon waits for the call on now to end, so the marker and the line never point two ways
    if (!this.trainAt) { if (h.state === 'stand' || this.carrying || this.course || this.event || this.showOn) return; this.trainAt = this.openSpot(30, 6); ev.push({ k: 'trainbeacon', verb: v }); return; }
    const [x, y, z] = this.trainAt; if (!this.carrying && h.state !== 'stand' && dist(h.x, h.y + BODY_Y, h.z, x, y, z) < 8) this.startTraining(v, ev);
  }
  startTraining(v: VerbId, ev: Ev[] = []) {
    this.cancelEvent(); this.quitCourse(); this.guide = null; this.trainAt = null; this.bolts = []; this.power = this.powerMax;
    const h = this.hero, [fx, fz] = fwdOf(h.yaw), [rx, rz] = rightOf(h.yaw), y = h.y + BODY_Y, T = TRAINING[v];
    this.training = { verb: v, t: 0, n: 0, need: T.need, seen: [] };
    const put = (ahead: number, side: number, up: number, hp: number, kind: Drone['kind'], i: number, armour = false) => {
      const d: Drone = { id: this.nextId(), x: h.x + fx * ahead + rx * side, y: y + up, z: h.z + fz * ahead + rz * side, hp, state: 'idle', t: 0, satay: false, ex: i, ey: y + up, ez: 0, boss: false, face: 0, prev: 'idle', kind }; if (armour) d.armour = true; this.drones.push(d);
    };
    if (v === 'shield') [-7, 0, 7].forEach((s, i) => put(15, s, 1.5, 99, 'drill', i));
    if (v === 'tractor') [-9, 0, 9].forEach((s, i) => put(26, s, 1, 1, 'drill', i, true));
    if (v === 'pods') [-9, -3, 3, 9].forEach((s, i) => put(26, s, 2, 1, 'balloon', i, true));
    if (v === 'dash') [5, 8, 11].forEach((a, i) => put(a, 0, 0, 99, 'drill', i));
    ev.push({ k: 'train', verb: v });
  }
  private endTraining(ok: boolean, ev: Ev[]) {
    const tr = this.training!; this.training = null; this.bolts = []; this.release();
    for (const d of this.drones) if (d.kind === 'drill' || d.kind === 'balloon') { d.state = 'defeat'; d.t = 999; }
    if (ok) { if (this.suit && !this.suit.trained.includes(tr.verb)) { this.suit.trained.push(tr.verb); this.addStars(3, ev); ev.push({ k: 'trained', verb: tr.verb, stars: 3 }); } else ev.push({ k: 'trained', verb: tr.verb, stars: 0 }); this.gap = 240; }
    else ev.push({ k: 'trainfail', verb: tr.verb });
  }
  private trainGoal(tr: Training): Goal {
    const h = this.hero, left = Math.max(0, Math.ceil(TRAINING[tr.verb].seconds - tr.t / TPS)), tail = ` (${tr.n} of ${tr.need} · ${left} s)`;
    const ds = this.drones.filter((d) => (d.kind === 'drill' || d.kind === 'balloon') && d.state !== 'defeat' && !tr.seen.includes(d.id));
    let d = ds[0]; if (tr.verb === 'shield') d = ds.find((q) => q.state === 'windup') ?? ds[1] ?? ds[0];
    const at = d ? { x: d.x, y: d.y, z: d.z } : { x: h.x, y: h.y, z: h.z };
    const label = tr.verb === 'shield' ? (this.shieldOn ? `Shield up! Foam bounces off${tail}` : ds.some((q) => q.state === 'windup') ? `Red flash! Hold K to raise the shield${tail}` : `Wait for a red flash, then hold K${tail}`)
      : tr.verb === 'tractor' ? (this.tow ? `Reeling in: keep holding I${tail}` : `Face a drone and hold I to reel it in${tail}`)
      : tr.verb === 'pods' ? `Face the balloons and tap U: rockets lock on${tail}` : `Face the drones and tap X to dash through them${tail}`;
    return { ...at, label, kind: 'drone' };
  }

  // ---- the night show over the bay (lib/skyline-night.ts) ----
  /** a show is on (past its call): calls, course starts and training beacons wait for it */
  get showOn() { return !!this.show && this.show.phase !== 'wait'; }
  /** a show is on, or due within 30 s: no new call starts, so the show is not kept waiting */
  get showSoon() { return !!this.show && (this.show.phase !== 'wait' || this.show.next < 30 * TPS); }
  /** the photo after the finale: the hero holds still, posing; the camera holds its angle (the scene) */
  override step(inp: Input): Ev[] {
    // on the MRT: the city waits (no calls, no clock) while the train runs, then the hero stands on the far station
    if (this.ride?.phase === 'ride') { const ev = this.queued.splice(0); this.t++; this.tickRide(this.ride, ev); return ev; }
    const ev = [...this.queued.splice(0), ...(this.show?.phase !== 'photo' ? super.step(inp) : super.step(NONE))]; if (this.show?.phase === 'photo') this.pose = 'photo';
    // taking off (or anything else) from the ride card cancels it
    const r = this.ride; if (r && (this.hero.state !== 'stand' || this.hero.pad !== r.at)) { this.ride = null; ev.push({ k: 'ride', phase: 'cancel', at: r.at, to: null }); }
    if (this.mrt) for (const e of ev) if (e.k === 'district') this.visit(districtById(e.id).station?.id ?? null);
    return ev;
  }

  // ---- the MRT (lib/skyline-mrt.ts): the page draws the card and calls rideTo ----
  /** the ride card (up while standing on a station) or the ride itself */
  ride: Ride | null = null;
  /** events raised between ticks (a ride picked on the card): they come out of the next step */
  private queued: Ev[] = [];
  /** the stations the card offers from here: every other station visited, in play */
  get rides(): string[] { return this.ride ? rideChoices(this.ride.at, this.save.stations) : []; }
  /** pick a station on the card: the train leaves (false if the card isn't up or the station isn't on it) */
  rideTo(id: string): boolean {
    const r = this.ride; if (!r || r.phase !== 'card' || !this.rides.includes(id)) return false;
    r.phase = 'ride'; r.to = id; r.t = 0; this.queued.push({ k: 'ride', phase: 'go', at: r.at, to: id }); return true;
  }
  private visit(id: string | null) { if (id && !this.save.stations.includes(id)) this.save.stations.push(id); }
  private tickRide(r: Ride, ev: Ev[]) {
    if (++r.t < RIDE_T) return;
    const to = r.to!, a = arrival(to)!; this.ride = null; this.visit(to);
    Object.assign(this.hero, { x: a.x, y: a.y, z: a.z, yaw: a.yaw, vx: 0, vy: 0, vz: 0, state: 'stand', t: 0, pad: to, padFrom: null, left: null });
    this.district = districtAt(a.x, a.z); ev.push({ k: 'ride', phase: 'arrive', at: r.at, to });
  }
  /** night brings the show (its first a little later); any other sky ends it with no word */
  private tickShow(ev: Ev[]) {
    if (this.save.sky !== 'night') { this.endShow(); return; }
    if (!this.show) this.show = freshShow();
    const s = this.show, h = this.hero; s.t++;
    if (s.phase === 'wait') {
      if (s.next > 0) { s.next--; return; }
      // due: waits for a call, a course or a training run on now to end, and for anything carried to be set down
      if (this.event || this.course || this.training || this.carrying) return;
      this.guide = null; this.trainAt = null; this.go(s, 'call', 'Fireworks over Marina Bay tonight! SwarmCo is after the launch barges', ev); return;
    }
    if (s.phase === 'call') {
      if ((Math.hypot(h.x - SHOW_AT.x, h.z - SHOW_AT.z) < SHOW.near && s.t > SHOW.callMin) || s.t > SHOW.callMax) this.startBarges(s, ev);
      return;
    }
    if (s.phase === 'barges') {
      const limit = this.assist ? SHOW.hijack.assist : SHOW.hijack.strict;
      s.barges.forEach((b, i) => {
        if (b.lost || b.saved) return;
        const live = this.drones.filter((d) => b.ids.includes(d.id) && d.state !== 'defeat');
        if (!live.length) { b.saved = true; s.stars += SHOW.starsBarge; this.addStars(SHOW.starsBarge, ev); ev.push({ k: 'barge', i, saved: true }); return; }
        if (live.some((d) => d.state === 'attack')) b.held++;
        if (b.held >= limit) { b.lost = true; for (const d of live) { d.state = 'defeat'; d.t = 999; } ev.push({ k: 'barge', i, saved: false }); }
      });
      if (s.barges.every((b) => b.lost || b.saved)) {
        const n = s.barges.filter((b) => b.saved).length;
        this.go(s, 'trail', n ? `${n} of ${BARGES.length} barges saved: the show begins! Fly the light trail through the bursts` : 'The drones took every barge, but the bay fires what it can: fly the light trail', ev);
      }
      return;
    }
    if (s.phase === 'trail') {
      if (s.hoop >= TRAIL.length) { this.go(s, 'finale', 'The finale! Face the bay and watch the sky', ev); return; }
      s.since++; this.barrage(s, ev, 70);
      const [x, y, z] = TRAIL[s.hoop];
      if (Math.hypot(h.x - x, h.y + BODY_Y - y, h.z - z) < this.ringR) {
        s.hoops++; s.stars += SHOW.starsHoop; this.addStars(SHOW.starsHoop, ev); s.hoop++; s.since = 0; ev.push({ k: 'hoop', n: s.hoop, of: TRAIL.length });
        this.burst(x + (this.nr() - 0.5) * 6, y + 12 + this.nr() * 6, z + (this.nr() - 0.5) * 6, 12 + this.nr() * 4, ev);
      } else if (s.since > SHOW.hoopWait) { s.hoop++; s.since = 0; }
      if (s.hoop >= TRAIL.length) this.go(s, 'finale', 'The finale! Face the bay and watch the sky', ev);
      return;
    }
    if (s.phase === 'finale') {
      this.barrage(s, ev, 9);
      if (s.t >= SHOW.finale) { this.burst(SHOW_AT.x, SHOW_AT.y + 8, SHOW_AT.z, 34, ev, 4); this.go(s, 'photo', 'Say cheese! Marina Bay, lit up', ev); }
      return;
    }
    if (s.phase === 'photo') {
      if (s.t % 40 === 20) this.barrage(s, ev, 1);
      if (s.t >= SHOW.photo) {
        // each barge and hoop paid its stars as it came (so the HUD counts them up); the all-saved bonus comes now
        const all = s.barges.every((b) => b.saved); if (all) { s.stars += SHOW.starsAll; this.addStars(SHOW.starsAll, ev); }
        const first = this.save.shows === 0; this.save.shows++;
        ev.push({ k: 'showdone', stars: s.stars, first });
        if (first) ev.push({ k: 'unlock', name: 'the Marina lights paint job (Workshop, G)' });
        this.show = { ...freshShow(), next: SHOW.every, n: s.n + 1 }; this.gap = Math.max(this.gap, 20 * TPS); // a quiet spell, so the show's end and its stars land before the next call
      }
    }
  }
  private go(s: Show, phase: Show['phase'], text: string, ev: Ev[]) { s.phase = phase; s.t = 0; ev.push({ k: 'show', phase, text }); }
  private startBarges(s: Show, ev: Ev[]) {
    const per = this.assist ? SHOW.per.assist : SHOW.per.strict;
    BARGES.forEach((b, i) => {
      for (let k = 0; k < per; k++) {
        const a = (k / per) * Math.PI * 2 + this.nr() * 0.6, d: Drone = { id: this.nextId(), x: b.x + Math.cos(a) * 30, y: 34 + this.nr() * 8, z: b.z + Math.sin(a) * 30, hp: SHOW.hp, state: 'move', t: -k * 15, satay: false, ex: i, ey: a, ez: 0, boss: false, face: 0, prev: 'move', kind: 'hijack' };
        this.drones.push(d); s.barges[i].ids.push(d.id);
      }
    });
    this.go(s, 'barges', 'Hijackers on the barges! Blast them off: J', ev);
  }
  /** a hijacker: flies down to its barge, then circles low over the deck, tampering with the launch racks ('attack') */
  private tickHijacker(d: Drone) {
    if (d.t < 0) return;
    const b = BARGES[d.ex], a = d.ey + d.t * 0.012, tx = b.x + Math.cos(a) * 3.2, tz = b.z + Math.sin(a) * 2.2, ty = BARGE_DECK + 2.6 + Math.sin(d.t * 0.08) * 0.4;
    const dx = tx - d.x, dy = ty - d.y, dz = tz - d.z, L = Math.hypot(dx, dy, dz), sp = 9 * DT;
    if (d.state !== 'attack' && L > 0.6) { d.x += (dx / L) * Math.min(L, sp); d.y += (dy / L) * Math.min(L, sp); d.z += (dz / L) * Math.min(L, sp); d.face = Math.atan2(dx, dz); d.state = 'move'; d.prev = 'move'; }
    else { d.x = tx; d.y = ty; d.z = tz; d.face = a + Math.PI / 2; d.state = 'attack'; d.prev = 'attack'; }
  }
  /** each saved barge fires about once every `every` ticks: a burst high over it (over the bay's middle if none is saved) */
  private barrage(s: Show, ev: Ev[], every: number) {
    const live = s.barges.map((b, i) => (b.saved ? i : -1)).filter((i) => i >= 0), from = live.length ? live : [-1];
    for (const i of from) {
      if (this.nr() * every >= 1) continue;
      const b = i >= 0 ? BARGES[i] : { x: SHOW_AT.x, z: SHOW_AT.z };
      this.burst(b.x + (this.nr() - 0.5) * 24, 40 + this.nr() * 32, b.z + (this.nr() - 0.5) * 24, 13 + this.nr() * 9, ev);
    }
  }
  private burst(x: number, y: number, z: number, size: number, ev: Ev[], kind = Math.floor(this.nr() * BURSTS)) { ev.push({ k: 'burst', x, y, z, kind, size }); }
  /** the sky is no longer night: the show ends quietly, its drones gone */
  private endShow() {
    const s = this.show; if (!s) return; this.show = null;
    for (const b of s.barges) for (const d of this.drones) if (b.ids.includes(d.id) && d.state !== 'defeat') { d.state = 'defeat'; d.t = 999; }
  }
  private showGoal(s: Show): Goal {
    const h = this.hero;
    if (s.phase === 'call') return { ...SHOW_AT, y: 30, label: 'Fireworks tonight! Hijackers are coming: fly to the bay', kind: 'beacon' };
    if (s.phase === 'barges') {
      const ids = s.barges.flatMap((b) => (b.lost || b.saved ? [] : b.ids)), ds = this.drones.filter((d) => ids.includes(d.id) && d.state !== 'defeat');
      let d = ds[0], bd = Infinity; for (const q of ds) { const k = Math.hypot(q.x - h.x, q.y - h.y, q.z - h.z); if (k < bd) { bd = k; d = q; } }
      const left = s.barges.filter((b) => !b.lost && !b.saved).length;
      if (d) return { x: d.x, y: d.y, z: d.z, label: `Blast the hijackers off the barges: J (${ds.length} left)`, kind: 'drone' };
    }
    if (s.phase === 'trail' || s.phase === 'barges') { const [x, y, z] = TRAIL[Math.min(s.hoop, TRAIL.length - 1)]; return { x, y, z, label: `Light trail: fly through hoop ${s.hoop + 1} of ${TRAIL.length}`, kind: 'ring' }; }
    if (s.phase === 'finale') return { ...SHOW_AT, label: 'The finale! Face the bay and watch the sky', kind: 'beacon' };
    return { x: h.x, y: h.y, z: h.z, label: 'Say cheese! Marina Bay, lit up', kind: 'none' };
  }

  override goal(): Goal {
    const h = this.hero, e = this.event, c = this.course;
    const tr = this.training; if (tr) return this.trainGoal(tr);
    if (this.showOn) return this.showGoal(this.show!);
    if (e?.kind === 'lift') return this.liftGoal(e);
    if (e && (e.kind === 'storm' || e.kind === 'armoured' || e.kind === 'speedy')) {
      const ds = this.drones.filter((d) => e.ids.includes(d.id) && d.state !== 'defeat'), pool = e.kind === 'storm' && ds.some((q) => !q.shell) ? ds.filter((q) => !q.shell) : ds; let d = pool[0], bd = Infinity; for (const q of pool) { const k = dist(q.x, q.y, q.z, h.x, h.y, h.z); if (k < bd) { bd = k; d = q; } }
      if (d) return { x: d.x, y: d.y, z: d.z, label: e.kind === 'storm' ? (d.shell ? `Drone storm: hold K when a drone glows red, to bounce its bolt back (${ds.length} left)` : `Shell cracked: blast it now! J or click (${ds.length} left)`) : e.kind === 'armoured' ? `Armoured snatchers: tap U for rockets to crack them (${ds.length} left)` : `Speedy snatchers: tap X to dash through them, then blast (${ds.length} left)`, kind: 'drone' };
    }
    if (!e && !c && this.trainAt) { const [x, y, z] = this.trainAt, v = untrained(this.suit)!; return { x, y, z, label: `New power: ${TRAINING_NAME[v]}. Fly into the gold beacon to train`, kind: 'beacon' }; }
    if (e) {
      if (e.kind === 'pack' || e.kind === 'runaway') {
        const ds = this.drones.filter((d) => e.ids.includes(d.id) && d.state !== 'defeat'); let d = ds[0], bd = Infinity; for (const q of ds) { const k = dist(q.x, q.y, q.z, h.x, h.y, h.z); if (k < bd) { bd = k; d = q; } }
        if (d) return { x: d.x, y: d.y, z: d.z, label: e.kind === 'pack' ? `Blast the satay snatchers at ${e.where}: J or click (${ds.length} left)` : 'Blast the runaway delivery drone: J or click', kind: 'drone' };
      } else if (e.item === 'held') {
        const what = e.kind === 'cat' ? 'the cat' : e.kind === 'kite' ? 'the kite' : 'the tourist', over = this.padUnder();
        if (e.kind === 'kite') { const p = freePad(e.pad!); return { x: p.x, y: p.y, z: p.z, label: over?.id === p.id ? 'Hold C to land: the kid is waiting' : `Take the kite to the kid on ${p.name}`, kind: 'pad' }; }
        const p = this.nearestPad(); return { x: p.x, y: p.y, z: p.z, label: over ? `Hold C to land and set ${what} down` : `Carry ${what} to a pad: ${p.name} is nearest`, kind: 'pad' };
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
