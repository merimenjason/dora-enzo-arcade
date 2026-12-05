// Skyline Guardians, chapter 6: Island hop (docs/skyline-chapters.md, 'Chapter 6'). Packet C-sentosa owns this file
// and fills in the stages (StageSpec) and the rules (ChapterRules) through the kit in lib/skyline-story-kit.ts; it never
// edits lib/skyline-game.ts or lib/skyline-ai.ts. The contract is in docs/skyline-chapters.md, 'P0 contracts'. It stays
// `ready: false` (shown as 'Coming soon') until packet I turns it on.
//
// Kaki has ordered the Universal Studios globe, gift-wrapped. Four stages, one new idea each:
//  1. Cable car tow: tow along a line. A cabin of tourists is jammed on the Mount Faber Line over the channel. Hold I on
//     it and fly towards Sentosa station: it slides along the cable behind you (at most 5 m/s) and stops when you let go.
//  2. Globe guard: tap X to dash through a line. The Workshop lends the Sonic dash. Riders hang round the globe in neat
//     lines and blasts bounce off them; a dash along the gold arrow stuns the line, and a stunned rider falls to one blast.
//  3. Siloso breeze: wind pushes you. Free 4 kites from the palms on Siloso Beach (fly into each) and land them on the
//     lifeguard tower; gusts from the sea push the hero sideways while they blow (a push on position, never the heading).
//  4. Boss, the globe-lifter: a boss that travels. Kaki flies the globe along the cable line for the sea under a rotor
//     lifter. Pop its rotor pods; when the last pops, the globe drops: catch it on the tractor beam and land it on its plinth.
// The tractor beam is lent from the first stage on (chapter 4 taught it) and the rockets in the boss (chapter 5 taught
// them), with g.lend in `begin`, so neither is marked trained here; only the dash is the spec's `lends`.
// Pure numbers, no DOM. Each game's stage state lives in a WeakMap here, so a seed replays the chapter exactly.
import { BODY_Y, BODY_R, DT, TPS, fwdOf, insideSolid, wrap, NONE, type Drone, type Ev, type Goal, type Input, type Pad, type Shape } from './skyline-game.js';
import { VERBS } from './skyline-suits.js';
import { FABER_LINE } from './skyline-district-sentosa.js';
import type { Mind } from './skyline-ai.js';
import type { ChapterGame } from './skyline-story.js';
import type { Chapter, ChapterBot, ChapterRules, StageSpec } from './skyline-story-kit.js';

const PI = Math.PI;
/** the yaw that faces from (x, z) towards (tx, tz) (the game's: forward is -z at yaw 0) */
const yawTo = (x: number, z: number, tx: number, tz: number) => Math.atan2(-(tx - x), -(tz - z));
/** positions rounded to the millimetre: Math.sin and Math.cos can differ in the last bit between CPUs (x86 CI, arm64 Macs),
 *  and the chapters' fingerprint hashes the events, which carry drone positions */
const q3 = (v: number) => Math.round(v * 1000) / 1000;
const snap = (d: Drone) => { d.x = q3(d.x); d.y = q3(d.y); d.z = q3(d.z); };
type V3 = [number, number, number];
const A = (g: ChapterGame) => g.assist;
const pick = <T>(g: ChapterGame, o: { assist: T; strict: T }) => (g.assist ? o.assist : o.strict);

// ---- 6.1 the cable car tow ----
/** the Mount Faber Line from the HarbourFront tower to Sentosa station at Imbiah: the jammed cabin hangs under its outbound
 *  cable (2 m to the side, 3 m down, as the district's cabins), and slides along it */
const [CA, CB] = [FABER_LINE[1], FABER_LINE[2]];
const CFLAT = Math.hypot(CB[0] - CA[0], CB[2] - CA[2]);
export const CABLE_LEN = Math.hypot(CB[0] - CA[0], CB[1] - CA[1], CB[2] - CA[2]);
const SIDE: [number, number] = [-(CB[2] - CA[2]) / CFLAT * 2, (CB[0] - CA[0]) / CFLAT * 2];
export const TOW = {
  /** where the cabin is stuck (over the channel) and where it docks, as fractions along the cable; it only slides on
   *  towards Sentosa (a ratchet: the jammed grip won't let it roll back) */
  from: 0.22, dock: 0.9, hang: 3,
  /** the cabin slides at most this fast; the beam takes hold within `reach` (the engine's beam reaches 40 m) */
  speed: 5, reach: { assist: 30, strict: 20 },
  /** while towing, the hero covers this share of each tick's move (the cabin is heavy: 15 m/s becomes 5) */
  drag: 1 / 3,
  /** the cabin trails this far behind the point on the cable level with the hero, and the hero is kept this far off it */
  trail: 4, clear: 3.4,
};
export const cabinAt = (t: number): V3 => [CA[0] + (CB[0] - CA[0]) * t + SIDE[0], CA[1] + (CB[1] - CA[1]) * t - TOW.hang, CA[2] + (CB[2] - CA[2]) * t + SIDE[1]];
/** where along the cable (a fraction) a point is level with */
const alongOf = (x: number, z: number) => ((x - CA[0]) * (CB[0] - CA[0]) + (z - CA[2]) * (CB[2] - CA[2])) / (CFLAT * CFLAT);
/** Sentosa station's roof at Imbiah (a district pad): the goal's marker while towing */
export const STATION = { id: 'imbiah', x: -330, y: 30, z: 400 };

// ---- 6.2 the globe guard ----
/** the Universal Studios globe (the district's landmark): its plinth (r 8, 3 m) and the ball (r 5, its middle at 9 m) */
export const GLOBE = { x: -262, z: 335, y: 9, r: 5 };
/** the riders' lines round the globe: each at this angle (degrees, x towards z) and distance out, along the tangent */
export const LINES = { at: [250, 10, 130], out: 17, y: 12, gap: 2.8, n: { assist: 3, strict: 4 },
  /** how long a stunned rider stays stunned (the engine's dash stuns for 3 s; the chapter counts it down itself) */
  stun: { assist: 6, strict: 3.5 },
  /** the arrow: its tail sits `lead` metres before the first rider; within `near` of it the line says to dash */
  lead: 3, near: { assist: 5, strict: 4 } };
/** line k's riders, tail and head (the gold arrow, from tail to head along the line) */
export function lineOf(k: number, n: number) {
  const a = LINES.at[k] * PI / 180, cx = GLOBE.x + LINES.out * Math.cos(a), cz = GLOBE.z + LINES.out * Math.sin(a), dx = -Math.sin(a), dz = Math.cos(a), half = ((n - 1) / 2) * LINES.gap;
  const at = (s: number): V3 => [q3(cx + dx * s), LINES.y, q3(cz + dz * s)];
  return { riders: Array.from({ length: n }, (_, i) => at(-half + i * LINES.gap)), tail: at(-half - LINES.lead), head: at(half + LINES.lead + 4), dir: [dx, dz] as [number, number] };
}

// ---- 6.3 Siloso breeze ----
/** the kites, caught in Siloso Beach's palms (the district's palm line, palm k at x -538 + 136k/29, z 478), east to west */
export const KITES: V3[] = [27, 21, 11, 4].map((k): V3 => [q3(-538 + (136 * k) / 29), 9.5, 478]);
export const KITE_R = { assist: 4, strict: 3 };
/** the kids wait on the lifeguard tower (a district pad) */
export const TOWER = 'siloso-lifeguard';
/** the gusts: speed (m/s), seconds on and off, the first one this many seconds in; a 1 s warning before each */
export const GUST = { speed: { assist: 2, strict: 3.5 }, on: { assist: 3, strict: 4 }, off: { assist: 5, strict: 4 }, first: 3, warn: 1 };
/** the gust k: from the sea, pushing north, slanting east and west by turns (a unit vector in x, z) */
export const gustDir = (k: number): [number, number] => { const sx = k % 2 ? 0.6 : -0.6, L = Math.hypot(sx, 1); return [sx / L, -1 / L]; };
/** the gust at tick t of the stage: blowing (and which), about to blow, or calm */
export function gustOf(assist: boolean, t: number) {
  const on = (assist ? GUST.on.assist : GUST.on.strict) * TPS, off = (assist ? GUST.off.assist : GUST.off.strict) * TPS, t0 = GUST.first * TPS;
  if (t < t0) return { blowing: false, soon: t >= t0 - GUST.warn * TPS, k: 0, left: Math.ceil((t0 - t) / TPS) };
  const P = on + off, k = Math.floor((t - t0) / P), p = (t - t0) % P;
  return { blowing: p < on, soon: p >= P - GUST.warn * TPS, k: p < on ? k : k + 1, left: Math.ceil((p < on ? on - p : P - p) / TPS) };
}

// ---- 6.4 the globe-lifter ----
/** the lifter's flight (it has already lifted the globe off its plinth to the first point's height when the stage starts):
 *  over Imbiah, along the Sentosa Line to Siloso Point and out to the sea edge; it
 *  turns back there (and at the top of the climb) */
export const LIFT_PATH: V3[] = [[-262, 18, 335], [-262, 42, 335], [-318, 48, 390], [-420, 44, 424], [-500, 40, 452], [-525, 38, 505]];
const LIFT_AT: number[] = LIFT_PATH.map(() => 0); for (let i = 1; i < LIFT_PATH.length; i++) LIFT_AT[i] = LIFT_AT[i - 1] + Math.hypot(LIFT_PATH[i][0] - LIFT_PATH[i - 1][0], LIFT_PATH[i][1] - LIFT_PATH[i - 1][1], LIFT_PATH[i][2] - LIFT_PATH[i - 1][2]);
export const LIFT_LEN = LIFT_AT[LIFT_AT.length - 1];
/** where along its path the lifter's hub is after `m` metres, and its heading (the rig's front, +z, along the way) */
export function liftAt(m: number): [number, number, number, number] {
  const d = Math.max(0, Math.min(LIFT_LEN, m)); let i = 1; while (i < LIFT_PATH.length - 1 && LIFT_AT[i] < d) i++;
  const a = LIFT_PATH[i - 1], b = LIFT_PATH[i], k = (d - LIFT_AT[i - 1]) / Math.max(1e-6, LIFT_AT[i] - LIFT_AT[i - 1]);
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, i === 1 ? 0 : Math.atan2(b[0] - a[0], b[2] - a[2])];
}
export const LIFTER = {
  /** cruising speed (m/s), help on and off */
  speed: { assist: 5, strict: 6 },
  /** the rotor pods (kaki/rig-lifter.glb: pods 1 to 4 at the corners, 5 and 6 at the sides, 0.3 m over the hub), in the
   *  rig's frame: x right, z front. Four with help on, six off; off, they are armoured (rockets crack them) */
  pods: [[-7, 0.3, 7], [7, 0.3, 7], [-7, 0.3, -7], [7, 0.3, -7], [-11, 0.3, 0], [11, 0.3, 0]] as V3[],
  n: { assist: 4, strict: 6 }, hp: { assist: 5, strict: 12 },
  /** the confetti cannon: a red column at the hero, every so often, its warning, its radius; only within `range` */
  shot: { assist: 4.5, strict: 2.3 }, warn: { assist: 1.8, strict: 1.2 }, R: 5, range: 70, first: { assist: 4, strict: 1.5 },
  /** with help off the cannon leads a moving hero: it aims where they will be at the strike if they keep going (a turn or
   *  a sidestep clears it); with help on it aims where they are */
  lead: { assist: 0, strict: 1 },
  /** the safe pause at each phase change (ticks) */
  safe: 90,
  /** the globe hangs this far under the hub; once dropped it falls this fast (m/s) to the ground (its middle at 5 m) */
  below: 8.6, fall: { assist: 3, strict: 4.5 },
  /** the beam catches the globe within this reach of its skin (the ball is 5 m round) */
  catch: { assist: 6, strict: 4 },
};
/** the pod i's place, for a hub at (x, y, z) heading `yaw` */
export const podAt = (i: number, x: number, y: number, z: number, yaw: number): V3 => {
  const [ox, oy, oz] = LIFTER.pods[i], c = Math.cos(yaw), s = Math.sin(yaw);
  return [x + ox * c + oz * s, y + oy, z - ox * s + oz * c];
};
/** the globe's plinth: a story-only pad (not in the district's pads), the boss stage's landing spot. It is the plinth's
 *  south rim (the plinth is r 8, the ball r 5), so the hero stands beside the globe once it is set back, not inside it */
export const PLINTH: Pad = { id: 'uss-plinth', name: "the globe's plinth", x: -262, y: 3, z: 341.5, r: 2.5 };
/** the globe hangs this far under a hero carrying it on the beam */
export const HANG = 10;
const isGlobeSolid = (s: Shape) => s.k === 'cap' && s.a[0] === GLOBE.x && s.a[2] === GLOBE.z;

// ---- per-game state ----
interface Cabin { t: number; held: boolean; d: Drone | null }
interface Rider { id: number; line: number }
interface St {
  cabin: Cabin;
  riders: Rider[]; stunned: Set<number>; bounce: number; tailAt: number | null;
  kite: number; carrying: boolean; lastGust: number;
  lift: { m: number; dir: number; x: number; y: number; z: number; yaw: number; turned: number };
  pods: number[]; popped: number; phase: number; safe: number; shot: { t: number; x: number; z: number } | null; shotCd: number;
  globe: Drone | null; caught: boolean; home: boolean;
  base: Shape[] | null; plinthList: Pad[];
}
const ST = new WeakMap<ChapterGame, St>();
const st = (g: ChapterGame): St => {
  let s = ST.get(g);
  if (!s) {
    s = { cabin: { t: TOW.from, held: false, d: null }, riders: [], stunned: new Set(), bounce: 0, tailAt: null, kite: 0, carrying: false, lastGust: -1,
      lift: { m: LIFT_AT[1], dir: 1, x: LIFT_PATH[1][0], y: LIFT_PATH[1][1], z: LIFT_PATH[1][2], yaw: 0, turned: 0 }, pods: [], popped: 0, phase: 0, safe: 0, shot: null, shotCd: 0,
      globe: null, caught: false, home: false, base: null, plinthList: [PLINTH] };
    ST.set(g, s);
  }
  return s;
};

/** the globe lifted off its plinth (6.4 only): the district's ball solid comes out of this game's own copy of the city's
 *  solids, and goes back for every other stage and on the win. Nothing outside this game sees it (as Kallang's roof) */
type Bases = { baseSolids: Shape[] };
function globeOff(g: ChapterGame, off: boolean) {
  const s = st(g), b = g as unknown as Bases;
  if (!s.base) s.base = b.baseSolids;
  b.baseSolids = off ? s.base.filter((q) => !isGlobeSolid(q)) : s.base;
}
/** blasts that hit the chapter's own props (the cabin, the globe): no sparks, no damage */
const scrub = (ev: Ev[], d: Drone | null, k: Ev['k'] = 'hit') => {
  if (!d) return; for (let i = ev.length - 1; i >= 0; i--) { const e = ev[i] as { k: string; x?: number; z?: number }; if (e.k === k && e.x === d.x && e.z === d.z) ev.splice(i, 1); }
};
/** the engine's "Reeled in!" when the beam pulls the cabin or the globe close: they are held, not downed */
const dropReeled = (ev: Ev[]) => { for (let i = ev.length - 1; i >= 0; i--) if (ev[i].k === 'reeled') ev.splice(i, 1); };
const calm = (d: Drone) => { d.hp = 999; if (d.state === 'defeat' || d.state === 'hurt') { d.state = 'idle'; d.t = 0; } };
const live = (g: ChapterGame, tag: string) => g.drones.filter((d) => d.tag === tag && d.state !== 'defeat');
const heldBy = (g: ChapterGame, d: Drone | null) => !!d && g.tow?.k === 'drone' && g.tow.id === d.id;
/** move the hero by (dx, dy, dz) unless that puts them in a solid (the wind, the cabin's side) */
function nudge(g: ChapterGame, dx: number, dy: number, dz: number) {
  const h = g.hero; if (!insideSolid(h.x + dx, h.y + BODY_Y + dy, h.z + dz, BODY_R, g.solids)) { h.x = q3(h.x + dx); h.y = q3(h.y + dy); h.z = q3(h.z + dz); }
}
/** this tick's start: where the hero was, so the cabin's weight can take back part of the move */
const prev = new WeakMap<ChapterGame, V3>();

// ---- the stages ----
const at = ([x, y, z]: readonly number[], label: string, kind: Goal['kind']): Goal => ({ x, y, z, label, kind });
const CAB0 = cabinAt(TOW.from);
const S1_START: [number, number, number, number] = [-386, 30, 252, yawTo(-386, 252, CAB0[0], CAB0[2])];
const L0 = lineOf(0, 4);
const S2_START: [number, number, number, number] = [q3(L0.tail[0] - L0.dir[0] * 12), 12, q3(L0.tail[2] - L0.dir[1] * 12), yawTo(L0.tail[0] - L0.dir[0] * 12, L0.tail[2] - L0.dir[1] * 12, L0.tail[0], L0.tail[2])];
const S3_START: [number, number, number, number] = [-396, 13, 468, yawTo(-396, 468, KITES[0][0], KITES[0][2])];
const S4_START: [number, number, number, number] = [-236, 36, 312, yawTo(-236, 312, GLOBE.x, GLOBE.z)];
const STAGES: StageSpec[] = [
  { id: 'sentosa-1', name: 'Cable car tow', idea: 'Tow along a line',
    news: 'Kaki has jammed the Mount Faber Line, and a cabin of tourists hangs over the channel. Face the cabin and hold I: the tractor beam takes hold, and it slides along the cable behind you as you fly to Sentosa station. Let go and it stops.',
    keys: 'Hold I on the cabin: tractor beam · keep holding and fly to Sentosa station', beacon: [S1_START[0], S1_START[1], S1_START[2]], start: S1_START },
  { id: 'sentosa-2', name: 'Globe guard', idea: 'Tap X to dash through a line', lends: 'dash',
    news: 'Kaki\'s riders are unbolting the Universal Studios globe in neat lines, and blasts bounce off them. The Workshop lends you its Sonic dash: fly to the start of the gold arrow, face along it and tap X to dash through the line and stun them all. Then blast them.',
    keys: 'X: dash forward (stuns every rider you pass) · then J blasts the stunned ones', beacon: [S2_START[0], S2_START[1], S2_START[2]], start: S2_START },
  { id: 'sentosa-3', name: 'Siloso breeze', idea: 'Wind pushes you',
    news: 'Kids\' kites have blown into the palms on Siloso Beach, and the sea breeze is gusty. Fly into each kite to free it, then land on the lifeguard tower to hand it back. When blue wind streaks rush past, a gust is pushing you: lean into it.',
    keys: 'Fly into a kite to free it · C over the lifeguard tower to land · Space takes off', beacon: [S3_START[0], S3_START[1], S3_START[2]], start: S3_START },
  { id: 'sentosa-4', name: 'Boss: the globe-lifter', idea: 'A boss that travels',
    news: 'Kaki has lifted the whole globe under a rotor lifter and is flying it along the cable line for the sea. Chase it and pop its rotor pods. When the last one pops the globe drops: catch it with the tractor beam (hold I) and land it on its plinth. Red means move!',
    keys: 'J blast · U rockets · hold I to catch the globe · C over the plinth · a red column: fly sideways (A or D)', beacon: [S4_START[0], S4_START[1], S4_START[2]], start: S4_START },
];

const NOPADS: Pad[] = [];
const rules: ChapterRules = {
  begin(g, n) {
    const s = st(g), a = A(g); globeOff(g, n === 3); prev.delete(g);
    g.lend('tractor'); if (n === 3) g.lend('pods');
    Object.assign(s, { riders: [], bounce: 0, tailAt: null, kite: 0, carrying: false, lastGust: -1, pods: [], popped: 0, phase: 0, safe: 0, shot: null, shotCd: Math.round(pick(g, LIFTER.first) * TPS), globe: null, caught: false, home: false });
    s.stunned.clear(); s.cabin = { t: TOW.from, held: false, d: null };
    s.lift = { m: LIFT_AT[1], dir: 1, x: LIFT_PATH[1][0], y: LIFT_PATH[1][1], z: LIFT_PATH[1][2], yaw: 0, turned: 0 };
    if (n === 0) {
      const [x, y, z] = cabinAt(TOW.from); s.cabin.d = g.addDrone(q3(x), q3(y), q3(z), { tag: 'cabin', hp: 999 });
      g.meter('cabin', 'Cabin to Sentosa station', 0, 1);
      g.pop('Your cable car is delayed. Reason: Kaki parked on the line 😊', 'kaki');
    }
    if (n === 1) {
      const k = a ? LINES.n.assist : LINES.n.strict;
      for (let l = 0; l < LINES.at.length; l++) for (const [x, y, z] of lineOf(l, k).riders) s.riders.push({ id: g.addDrone(q3(x), q3(y), q3(z), { tag: 'rider', hp: 2, armour: true }).id, line: l });
      g.meter('riders', 'Riders', s.riders.length, s.riders.length);
      g.pop('Unbolting your globe… riders standing in neat lines 😊', 'kaki');
    }
    if (n === 2) { g.meter('kites', 'Kites back', 0, KITES.length); g.pop('Weather alert: gusty at Siloso Beach. Your delivery may be blown off course.', 'kaki'); }
    if (n === 3) {
      const k = a ? LIFTER.n.assist : LIFTER.n.strict, [x, y, z] = LIFT_PATH[1];
      for (let i = 0; i < k; i++) { const [px, py, pz] = podAt(i, x, y, z, 0); s.pods.push(g.addDrone(q3(px), q3(py), q3(pz), { tag: 'pod', hp: pick(g, LIFTER.hp), armour: !a }).id); }
      g.meter('pods', 'Rotor pods', k, k);
      g.pop('Order picked up! 1 × globe, gift-wrapped. Rider: me 😊', 'kaki');
    }
  },
  tick(g, n, ev) {
    const s = st(g), h = g.hero, a = A(g), p0 = prev.get(g) ?? [h.x, h.y, h.z];
    if (n === 0) tickTow(g, s, ev, p0);
    if (n === 1) tickGuard(g, s, ev);
    if (n === 2) tickBreeze(g, s, ev);
    if (n === 3) tickLifter(g, s, ev, a);
    // blasts too, to the millimetre (the engine reports a miss from a blast's last step): the same on every CPU
    for (const b of g.shots) { b.x = q3(b.x); b.y = q3(b.y); b.z = q3(b.z); b.vx = q3(b.vx); b.vy = q3(b.vy); b.vz = q3(b.vz); }
    prev.set(g, [h.x, h.y, h.z]);
  },
  goal(g, n) {
    const s = st(g), h = g.hero, a = A(g);
    if (n === 0) {
      const c = s.cabin, d = c.d!, reach = pick(g, TOW.reach), dist = Math.hypot(d.x - h.x, d.y - h.y - BODY_Y, d.z - h.z);
      if (c.t >= TOW.dock - 1e-6) return at(cabinAt(c.t), 'Docked! The tourists are safe', 'none');
      if (c.held) return at([STATION.x, STATION.y, STATION.z], `Towing! Keep holding I and fly to Sentosa station (${Math.round((TOW.dock - c.t) * CABLE_LEN)} m)`, 'pad');
      if (dist > reach) return at([d.x, d.y, d.z], `Fly within ${reach} m of the stuck cabin`, 'item');
      return at([d.x, d.y, d.z], 'Face the stuck cabin and hold I to take hold of it', 'item');
    }
    if (n === 1) {
      const ds = live(g, 'rider'); if (!ds.length) return at([GLOBE.x, GLOBE.y, GLOBE.z], 'The globe is safe!', 'none');
      const stunned = ds.filter((d) => d.stun);
      if (stunned.length) {
        let d = stunned[0], bd = Infinity; for (const q of stunned) { const v = Math.hypot(q.x - h.x, q.y - h.y, q.z - h.z); if (v < bd) { bd = v; d = q; } }
        return at([d.x, d.y, d.z], `Stunned! Blast them now: J (${ds.length} left, ${Math.ceil(Math.max(...stunned.map((q) => q.stun ?? 0)) / TPS)} s)`, 'drone');
      }
      const l = lineNow(s, g), L = lineOf(l, a ? LINES.n.assist : LINES.n.strict);
      if (s.tailAt !== null) return at(L.head, `Face along the gold arrow and tap X to dash through! (line ${l + 1} of ${LINES.at.length})`, 'ring');
      return at(L.tail, `Line ${l + 1} of ${LINES.at.length}: fly to the start of the gold arrow`, 'ring');
    }
    if (n === 2) {
      const gu = gustOf(a, g.stageT), wind = gu.blowing ? 'Gust from the sea: lean into it! · ' : '';
      if (s.kite >= KITES.length) return at(KITES[KITES.length - 1], 'Every kite is back!', 'none');
      const p = g.padOf(TOWER);
      if (s.carrying) {
        if (g.padUnder()?.id === TOWER) return at([p.x, p.y, p.z], `${wind}Hold C to land on the lifeguard tower`, 'pad');
        return at([p.x, p.y, p.z], `${wind}Take the kite to the kids on the lifeguard tower`, 'pad');
      }
      if (h.state === 'stand') return at(KITES[s.kite], `Kite back! Space to take off: kite ${s.kite + 1} of ${KITES.length} is in the palms`, 'item');
      return at(KITES[s.kite], `${wind}Free kite ${s.kite + 1} of ${KITES.length}: fly into it in the palms`, 'item');
    }
    // the boss
    if (s.home) return at([PLINTH.x, PLINTH.y, PLINTH.z], 'The globe is home!', 'none');
    if (s.globe) {
      const gl = s.globe;
      if (s.caught) {
        if ((h.state === 'stand' || h.state === 'land') && h.pad === PLINTH.id) return at([PLINTH.x, PLINTH.y, PLINTH.z], 'Setting the globe down…', 'pad');
        if (h.state === 'stand' || h.state === 'land') return at([PLINTH.x, PLINTH.y, PLINTH.z], 'Not this roof: Space to take off, then fly the globe to its gold plinth', 'pad');
        if (g.padUnder()?.id === PLINTH.id) return at([PLINTH.x, PLINTH.y, PLINTH.z], 'Hold C to set the globe down on its plinth', 'pad');
        return at([PLINTH.x, PLINTH.y, PLINTH.z], 'Caught! Fly the globe home to its gold plinth', 'pad');
      }
      const reach = pick(g, LIFTER.catch);
      if (Math.hypot(gl.x - h.x, gl.y - h.y - BODY_Y, gl.z - h.z) - GLOBE.r > reach) return at([gl.x, gl.y, gl.z], `The globe is falling! Fly within ${reach} m of it, then hold I`, 'item');
      return at([gl.x, gl.y, gl.z], 'Catch the globe: face it and hold I', 'item');
    }
    if (s.shot && near3(g, s.shot)) return at([s.shot.x, 4, s.shot.z], inRed(g, s.shot) ? 'Red column! You are in it: fly sideways (A or D)' : 'Red column: you are clear, stay out of it', 'boss');
    const ps = live(g, 'pod'), L = s.lift;
    if (s.safe > 0 || !ps.length) return at([L.x, L.y, L.z], 'The lifter is wobbling! Get ready', 'boss');
    let d = ps[0], bd = Infinity; for (const q of ps) { const v = Math.hypot(q.x - h.x, q.y - h.y, q.z - h.z) + (q.armour ? 0 : -1000); if (v < bd) { bd = v; d = q; } }
    if (a) return at([d.x, d.y, d.z], `Pop the rotor pods: blast them, J, or rockets, U (${ps.length} left)`, 'drone');
    if (g.podCd > 0 || g.power < VERBS.pods.cost) return at([d.x, d.y, d.z], `Rockets reloading: J blasts the cracked pods (${ps.length} left)`, 'drone');
    return at([d.x, d.y, d.z], `Armoured pods! Face them and tap U for rockets (${ps.length} left)`, 'drone');
  },
  landed(g, n, p, ev) {
    const s = st(g);
    if (n === 2 && p.id === TOWER && s.carrying) {
      s.carrying = false; g.carrying = false; s.kite++; ev.push({ k: 'deliver', pad: p.id });
      g.meter('kites', 'Kites back', s.kite, KITES.length, false, ev);
      if (s.kite >= KITES.length) { g.pop('Every kite is flying again. Terima kasih, Guardians!'); g.clear(ev); }
      else g.pop(`"Thank you!" Kite ${s.kite} of ${KITES.length} is back`);
    }
    if (n === 3 && p.id === PLINTH.id && s.caught && !s.home) {
      s.home = true; g.carrying = false; g.tow = null; if (s.globe) { s.globe.state = 'defeat'; s.globe.t = 0; }
      ev.push({ k: 'deliver', pad: p.id }); g.pop('Return to sender! The globe is home on its plinth.');
      globeOff(g, false); g.clear(ev);
    }
  },
  pads(g, n) { return n === 3 ? st(g).plinthList : NOPADS; },
  knockedOut(g, n) { return n === 3 ? 'The globe-lifter\'s confetti cannon knocked you out of the sky.' : 'Knocked out.'; },
  bot: (m, seed) => sentosaBot(m, seed),
};

/** 6.1: the beam's hold on the cabin, its slide along the cable, and its weight on the hero */
function tickTow(g: ChapterGame, s: St, ev: Ev[], p0: V3) {
  const c = s.cabin, d = c.d!, h = g.hero; scrub(ev, d); calm(d);
  // out of reach, the beam can't take hold (a shell: the engine's beam skips it, and the blasts' "zing" is scrubbed)
  const reach = pick(g, TOW.reach); scrub(ev, d, 'deflect'); dropReeled(ev);
  const was = c.held; c.held = heldBy(g, d);
  if (c.held && !was) g.pop('Got it! Keep holding I and fly to Sentosa station');
  if (c.held) {
    // the beam holds it on no power at all (the bar is for the fights), and the cabin is heavy: the hero covers a third
    g.power = Math.min(g.powerMax, g.power + VERBS.tractor.drain * DT);
    if (h.state === 'fly' || h.state === 'switch') { h.x = q3(p0[0] + (h.x - p0[0]) * TOW.drag); h.y = q3(p0[1] + (h.y - p0[1]) * TOW.drag); h.z = q3(p0[2] + (h.z - p0[2]) * TOW.drag); }
    const want = Math.max(c.t, Math.min(TOW.dock, alongOf(h.x, h.z) - TOW.trail / CFLAT)), step = (TOW.speed * DT) / CABLE_LEN;
    c.t += Math.max(-step, Math.min(step, want - c.t));
  }
  const [x, y, z] = cabinAt(c.t); d.x = q3(x); d.y = q3(y); d.z = q3(z); d.face = q3(yawTo(CA[0], CA[2], CB[0], CB[2]));
  d.shell = !c.held && Math.hypot(d.x - h.x, d.y - h.y - BODY_Y, d.z - h.z) > reach;
  // the cabin is solid enough: the hero is kept off it
  const dx = h.x - d.x, dy = h.y + BODY_Y - d.y, dz = h.z - d.z, L = Math.hypot(dx, dy, dz);
  if (L < TOW.clear) { const k = (TOW.clear - L) / Math.max(L, 1e-6); nudge(g, L > 1e-6 ? dx * k : 0, L > 1e-6 ? dy * k : TOW.clear, L > 1e-6 ? dz * k : 0); }
  g.meter('cabin', 'Cabin to Sentosa station', Math.round(((c.t - TOW.from) / (TOW.dock - TOW.from)) * 100) / 100, 1, false, ev);
  if (c.t >= TOW.dock - 1e-6) { g.tow = null; c.held = false; d.state = 'defeat'; d.t = 0; ev.push({ k: 'deliver', pad: STATION.id }); g.pop('Docked at Sentosa station! The tourists wave you on.'); g.clear(ev); }
}

/** the line now asked for: the first with a rider still up */
function lineNow(s: St, g: ChapterGame) {
  for (let l = 0; l < LINES.at.length; l++) if (s.riders.some((r) => r.line === l && g.drones.find((d) => d.id === r.id)?.state !== 'defeat')) return l;
  return LINES.at.length - 1;
}
/** 6.2: the riders bob on their lines, armoured unless stunned; the chapter counts their stun down itself */
function tickGuard(g: ChapterGame, s: St, ev: Ev[]) {
  const a = A(g), h = g.hero, n = a ? LINES.n.assist : LINES.n.strict, stunT = Math.round(pick(g, LINES.stun) * TPS);
  // a blast on an un-stunned rider bounces off: no clang (the page would say "needs rockets"), a line of our own instead
  let bounced = false; for (let i = ev.length - 1; i >= 0; i--) { const e = ev[i]; if (e.k === 'armor' && e.x !== undefined && g.drones.some((d) => d.tag === 'rider' && d.x === e.x && d.z === e.z)) { ev.splice(i, 1, { k: 'miss', x: e.x, y: e.y!, z: e.z! }); bounced = true; } }
  if (s.bounce > 0) s.bounce--; else if (bounced) { s.bounce = 180; g.pop('Bounced off! Dash through them first: tap X'); }
  const lines = LINES.at.map((_, l) => lineOf(l, n));
  s.riders.forEach((r, i) => {
    const d = g.drones.find((q) => q.id === r.id)!; d.t++;
    if (d.state === 'defeat') { d.y = Math.max(0.5, d.y - 6 * DT); snap(d); return; }
    if (d.state === 'hurt' && d.t > 16) { d.state = 'idle'; d.t = 0; }
    if (d.stun && !s.stunned.has(d.id)) { s.stunned.add(d.id); d.stun = stunT; }
    if (d.stun) { d.stun--; if (!d.stun) { s.stunned.delete(d.id); d.stun = undefined; } }
    d.armour = !d.stun;
    const [x, y, z] = lines[r.line].riders[i % n]; d.x = q3(x); d.z = q3(z); d.y = q3(y + (d.stun ? -0.6 : Math.sin(g.stageT / 35 + i) * 0.4)); d.face = q3(yawTo(x, z, GLOBE.x, GLOBE.z));
  });
  const left = live(g, 'rider').length; g.meter('riders', 'Riders', left, s.riders.length, false, ev);
  // the arrow's start: close enough to dash from (and a little more to leave it)
  const L = lines[lineNow(s, g)], dt = Math.hypot(h.x - L.tail[0], h.y + BODY_Y - L.tail[1], h.z - L.tail[2]), r = pick(g, LINES.near);
  if (s.tailAt === null && dt < r) s.tailAt = g.stageT; else if (s.tailAt !== null && dt > r + 4) s.tailAt = null;
  if (!left) { g.pop('Unbolting cancelled. Riders all stunned 😵', 'kaki'); g.clear(ev); }
}

/** 6.3: the gusts push a flying hero; flying into the bright kite frees it */
function tickBreeze(g: ChapterGame, s: St, ev: Ev[]) {
  const h = g.hero, gu = gustOf(A(g), g.stageT);
  if (gu.blowing && (h.state === 'fly' || h.state === 'switch')) { const [wx, wz] = gustDir(gu.k), v = pick(g, GUST.speed) * DT; nudge(g, wx * v, 0, wz * v); }
  if (gu.blowing && gu.k !== s.lastGust) { s.lastGust = gu.k; ev.push({ k: 'toast', text: 'Gust from the sea: lean into it!', from: 'info' }); }
  if (!s.carrying && s.kite < KITES.length && h.state === 'fly') {
    const [x, y, z] = KITES[s.kite];
    if (Math.hypot(h.x - x, h.y + BODY_Y - y, h.z - z) < pick(g, KITE_R)) { s.carrying = true; g.carrying = true; ev.push({ k: 'catch' }); g.pop(`Kite ${s.kite + 1} freed! Take it to the lifeguard tower`); }
  }
}

const near3 = (g: ChapterGame, sh: { x: number; z: number }) => Math.hypot(g.hero.x - sh.x, g.hero.z - sh.z) < LIFTER.R + 12;
const inRed = (g: ChapterGame, sh: { x: number; z: number }) => Math.hypot(g.hero.x - sh.x, g.hero.z - sh.z) < LIFTER.R + 1.1;
/** 6.4: the lifter flies its line (turning back at the sea edge), carries its pods, fires its confetti cannon (its events
 *  say 'sweep', not 'slam': the scene's slam strike reads the chapter-1 boss, which isn't here); when the
 *  last pod pops the globe drops, the beam catches it, and it hangs under the hero until it is landed on its plinth */
function tickLifter(g: ChapterGame, s: St, ev: Ev[], a: boolean) {
  const h = g.hero, L = s.lift;
  for (const id of s.pods) { const d = g.drones.find((q) => q.id === id)!; d.t++; if (d.state === 'hurt' && d.t > 16) { d.state = 'idle'; d.t = 0; } if (d.state === 'defeat') { d.y = Math.max(0.5, d.y - 6 * DT); snap(d); } }
  if (g.tow && s.pods.includes(g.tow.id)) g.tow = null; // the beam can't pull a pod off its arm
  const left = live(g, 'pod').length, k = s.pods.length;
  if (!s.globe) {
    // the flight: ping-pong between the top of the climb and the sea edge
    const sp = pick(g, LIFTER.speed) * DT * (s.safe > 0 ? 0.3 : 1);
    L.m += L.dir * sp; if (L.m >= LIFT_LEN) { L.m = LIFT_LEN; L.dir = -1; L.turned++; g.pop('Sea edge reached. Rerouting… back again!', 'kaki'); } else if (L.dir < 0 && L.m <= LIFT_AT[1]) { L.m = LIFT_AT[1]; L.dir = 1; }
    const [x, y, z, yaw] = liftAt(L.m); L.x = q3(x); L.y = q3(y + Math.sin(g.stageT / 50) * 0.4); L.z = q3(z); L.yaw = q3(L.m > LIFT_AT[1] ? (L.dir > 0 ? yaw : yaw + PI) : 0);
    s.pods.forEach((id, i) => { const d = g.drones.find((q) => q.id === id)!; if (d.state === 'defeat') return; const [px, py, pz] = podAt(i, L.x, L.y, L.z, L.yaw); d.x = px; d.y = py; d.z = pz; d.face = L.yaw; snap(d); });
    g.meter('pods', 'Rotor pods', left, k, left <= k / 3, ev);
    if (left < k - s.popped) {
      const was = s.popped; s.popped = k - left;
      const ph = s.popped >= (2 * k) / 3 ? 2 : s.popped >= k / 3 ? 1 : 0;
      if (left && ph > s.phase) { s.phase = ph; s.safe = LIFTER.safe; s.shot = null; ev.push({ k: 'phase', n: ph }); g.pop(ph === 1 ? 'Rotor pod down. Delivery delayed 😠' : 'Running on hope lah! Please stop popping my pods', 'kaki'); }
      else if (left && s.popped > was) ev.push({ k: 'toast', text: `Pop! ${left} pod${left === 1 ? '' : 's'} to go`, from: 'info' });
    }
    if (s.safe > 0) s.safe--;
    // the confetti cannon: a red column where the hero is, then the strike
    if (left && s.shot) {
      if (--s.shot.t <= 0) { ev.push({ k: 'strike', a: 'sweep' }); if (inRed(g, s.shot)) g.hurtHero(ev); s.shot = null; }
    } else if (left && s.safe === 0 && Math.hypot(h.x - L.x, h.y - L.y, h.z - L.z) < LIFTER.range && --s.shotCd <= 0) {
      s.shotCd = Math.round(pick(g, LIFTER.shot) * TPS);
      const w = Math.round(pick(g, LIFTER.warn) * TPS), ld = pick(g, LIFTER.lead) * w * DT;
      s.shot = { t: w, x: q3(h.x + h.vx * ld), z: q3(h.z + h.vz * ld) }; ev.push({ k: 'windup', a: 'sweep' });
    }
    if (!left) {
      // the last pod: the claw springs open and the globe drops
      s.shot = null; const gl = g.addDrone(q3(L.x), q3(L.y - LIFTER.below), q3(L.z), { tag: 'globe', hp: 999 }); s.globe = gl;
      g.meter('pods', '', null, 1, false, ev); ev.push({ k: 'phase', n: 3 }); g.pop('Package dropped! Please catch 😬', 'kaki');
    }
    return;
  }
  // the globe: falling, then caught on the beam and carried
  const gl = s.globe; scrub(ev, gl); scrub(ev, gl, 'deflect'); calm(gl); dropReeled(ev);
  if (s.caught) {
    if (heldBy(g, gl)) g.power = Math.min(g.powerMax, g.power + VERBS.tractor.drain * DT);
    if ((h.state === 'land' || h.state === 'stand') && h.pad === PLINTH.id) { gl.x = GLOBE.x; gl.z = GLOBE.z; gl.y = Math.max(GLOBE.y, gl.y - 6 * DT); }
    else {
      const tx = h.x, ty = Math.max(GLOBE.r, h.y + BODY_Y - HANG), tz = h.z, dx = tx - gl.x, dy = ty - gl.y, dz = tz - gl.z, Ld = Math.hypot(dx, dy, dz), sp = 16 * DT;
      if (Ld <= sp) { gl.x = tx; gl.y = ty; gl.z = tz; } else { gl.x += dx / Ld * sp; gl.y += dy / Ld * sp; gl.z += dz / Ld * sp; }
    }
  } else {
    // where it was (the beam's reel pulls it), falling until it rests on the ground or on a roof
    gl.x = gl.ex; gl.z = gl.ez; gl.y = gl.ey; const fy = Math.max(GLOBE.r, gl.y - pick(g, LIFTER.fall) * DT);
    if (!insideSolid(gl.x, fy - GLOBE.r, gl.z, 0.5, g.solids)) gl.y = fy;
    if (heldBy(g, gl)) { s.caught = true; g.carrying = true; ev.push({ k: 'catch' }); g.pop('Caught! Now fly it home and land on the plinth'); }
  }
  snap(gl); gl.ex = gl.x; gl.ey = gl.y; gl.ez = gl.z;
  // out of the catch's reach the beam can't take hold (as the cabin)
  gl.shell = !s.caught && Math.hypot(gl.x - h.x, gl.y - h.y - BODY_Y, gl.z - h.z) - GLOBE.r > pick(g, LIFTER.catch);
  // Kaki's lifter, empty, limps off to sea
  L.y += 2 * DT;
}

/** for the scene and tests */
export const view = (g: ChapterGame) => {
  const s = st(g);
  return { cabin: s.cabin, kite: s.kite, carrying: s.carrying, gust: gustOf(g.assist, g.stageT), lift: s.lift, pods: s.pods, shot: s.shot, safe: s.safe, globe: s.globe, caught: s.caught, home: s.home,
    line: lineNow(s, g), tail: s.tailAt !== null, riders: s.riders };
};

// ---- the bot: a human-delay player (it sees everything `lag` ticks late, aims with a wobble, uses only the keys a person
// has) who reads the goal line and the marker, as the page shows them ----
interface Seen { gx: number; gy: number; gz: number; kind: string; label: string; stage: number; active: boolean }
export function sentosaBot(m: Mind, seed: number): ChapterBot {
  let q = (seed * 2654435761) >>> 0; const r = () => { q = (q * 1664525 + 1013904223) >>> 0; return q / 4294967296; };
  const past: Seen[] = []; let lag = m.delay[0], wob = 0, tapT = 0, podT = 0, dashT = 0, side = 1, sideT = 0, stuck = 0, lx = 0, lz = 0, climb = 0;
  return (g) => {
    const h = g.hero, goal = g.goal();
    past.push({ gx: goal.x, gy: goal.y, gz: goal.z, kind: goal.kind, label: goal.label, stage: g.stage, active: g.active }); if (past.length > 60) past.shift();
    if (g.t % 30 === 0) lag = m.delay[0] + Math.floor(r() * (m.delay[1] - m.delay[0] + 1));
    if (g.t % 45 === 0) wob = (r() * 2 - 1) * m.noise;
    const s = past[Math.max(0, past.length - 1 - lag)], inp: Input = { ...NONE };
    if (h.state === 'stand') { if (!s.label.startsWith('Setting')) inp.up = true; return inp; }
    if (h.state !== 'fly' && h.state !== 'switch') return inp;
    let tx = s.gx, ty = s.gy, tz = s.gz; const flat = Math.hypot(tx - h.x, tz - h.z);
    let face = yawTo(h.x, h.z, tx, tz), go = true, standOff = 0, wob2 = wob;
    if (s.kind === 'pad') ty = flat > 10 ? Math.max(s.gy + 6, Math.min(h.y, s.gy + 20)) : s.gy + 3.5;
    if (s.kind === 'drone') { standOff = 18; ty = s.gy - BODY_Y; }
    const L = s.label;
    // 6.1: hold I from a little way off the cabin, then tow
    if (L.includes('hold I to take hold') || L.startsWith('Fly within')) { standOff = 12; ty = s.gy - BODY_Y; if (L.includes('hold I') && flat < 24) inp.tractor = true; }
    if (L.startsWith('Towing')) { inp.tractor = true; ty = Math.max(s.gy + 8, h.y); }
    // 6.2: to the arrow's start, then face along it and dash; blast the stunned
    if (L.includes('tap X')) { go = false; wob2 = wob * 0.3; ty = s.gy - BODY_Y; }
    // 6.4: catch the globe from just inside the beam's reach
    if (L.includes('Catch the globe') || L.startsWith('The globe is falling')) { standOff = 5; ty = s.gy - BODY_Y; inp.tractor = L.includes('hold I'); }
    if (L.startsWith('Red column! You are in it')) { if (m.dodge !== false) { if (sideT <= 0) { side = r() < 0.5 ? -1 : 1; sideT = 50; } sideT--; inp.sx = side; go = false; tx = h.x; tz = h.z; ty = h.y + BODY_Y; } }
    if (standOff) { face = yawTo(h.x, h.z, tx, tz); if (flat < standOff - 4) inp.mx = -1; }
    const turn = wrap(face + wob2 - h.yaw); if (Math.abs(turn) > 0.06) inp.turn = turn > 0 ? -1 : 1;
    const dist = Math.hypot(tx - h.x, tz - h.z);
    if (go && !inp.mx) inp.mx = Math.abs(turn) < 0.7 && dist > (s.kind === 'pad' ? 1.5 : standOff || 0.5) ? 1 : 0;
    if (m.boost && dist > 40 && Math.abs(turn) < 0.3 && s.kind !== 'drone' && !inp.tractor) inp.boost = true;
    const dy = ty - (h.y + (s.kind === 'pad' ? 0 : BODY_Y)); if (dy > 1) inp.up = true; else if (dy < -1) inp.down = true;
    if (s.kind === 'pad' && flat < 3 && h.y >= s.gy - 1 && g.active && !L.startsWith('Towing')) { inp.down = true; inp.up = false; inp.mx = 0; }
    if (g.t % 30 === 0) { const mv = Math.hypot(h.x - lx, h.z - lz); stuck = inp.mx && mv < 2 && !inp.tractor ? stuck + 1 : 0; lx = h.x; lz = h.z; if (stuck >= 2) climb = 50; }
    if (climb > 0) { climb--; inp.up = true; inp.down = false; }
    // the powers when the line says so: U, X; blasts at a drone roughly in front (J), every m.tap ticks
    const [fx, fz] = fwdOf(h.yaw), ax = s.gx - h.x, az = s.gz - h.z, AL = Math.hypot(ax, az), ahead = AL < 80 && (ax * fx + az * fz) / Math.max(AL, 1e-6) > 0.8;
    if (L.includes('tap X') && Math.abs(turn) < 0.12 && ++dashT >= m.tap) { dashT = 0; inp.dash = true; }
    if (L.includes('tap U') && !L.includes('reloading') && ahead && AL < 60 && ++podT >= m.tap) { podT = 0; inp.pods = true; }
    else if (s.kind === 'drone' && !L.includes('tap U') && ahead && ++tapT >= m.tap) { tapT = 0; inp.fire = true; }
    return inp;
  };
}

export const CHAPTER: Chapter = {
  n: 6, id: 'sentosa', district: 'sentosa', name: 'Island hop', station: 'harbourfront-mrt', ready: false,
  kaki: { open: 'Order placed! 1 × Universal Studios globe, gift-wrapped. Pickup: Sentosa.', done: 'Order failed.', next: 'Rerouting to: Orchard Road.' },
  stages: STAGES,
  rules,
};
