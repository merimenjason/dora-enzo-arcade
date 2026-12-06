// Skyline Guardians, chapter 9: Wheels up (docs/skyline-chapters.md, 'Chapter 9'). Kaki has ordered the Rain Vortex,
// bottled, and the Guardians follow it east along East Coast Park to Jewel Changi. Four stages, one new idea each: tell
// friend from foe (blast only the red-tagged riders among the real delivery drones at East Coast Lagoon), the MRT hop
// (land on Marine Parade station and ride to Changi Airport), fly inside a building (drop through Jewel's oculus, or fly in
// at its west door, and land on Canopy Park), and a pull towards the boss (the vortex bottler's funnel sucks the hero in
// while its valves are shut one by one, then Kaki's cab). Only 9.1 is timed; nothing fails but a knock-out or the clock.
// The chapter is not a finale: after the bottler Kaki escapes on a cargo jet, and the page shows "Chapter 10: coming soon".
// The stages' state lives in a ChangiState per game (changiOf), made fresh in begin(), so a retry resets it and the drawer
// (lib/skyline-chapter-changi-scene.ts) can read it. Runtime imports: the kit only. Pure numbers, no DOM.
//
// The MRT hop (9.2): the page's ride card is drawn for Free Flight only (app/skyline/page.tsx checks `instanceof
// FreeFlight`), so the chapter runs the hop itself: landing on Marine Parade station raises the same 'ride' events as Free
// Flight ('open', then 'go' and 'arrive'), offers only Changi Airport, boards by itself after a short countdown (or at once
// through rideTo, for a page that draws the card), holds the hero on the platform for the 3 s ride and sets them down on
// Changi Airport station's pad. See docs/skyline-chapters-notes/C-changi.md for what the page needs to show the card here.
import { type Chapter, type ChapterBot, type ChapterRules, type StageSpec } from './skyline-story-kit.js';
import type { ChapterGame } from './skyline-story.js';
import type { Drone, Ev, Goal, Input, Shape } from './skyline-game.js';
import type { Mind } from './skyline-ai.js';

// the engine's numbers this file needs (lib/skyline-game.ts, lib/skyline-mrt.ts), copied so the file imports nothing that
// runs; tests/skyline-ch-changi.mjs checks them against the originals
const TPS = 60, DT = 1 / TPS, BODY_Y = 1.0, PI = Math.PI;
export const RIDE_T = 180;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const NONE: Input = { mx: 0, sx: 0, up: false, down: false, boost: false, turn: 0, look: 0, fire: false, swap: false };
// drone, blast and hero positions are rounded to the millimetre every tick: Linux x86 and macOS arm64 trig can differ in
// the last bit, and the hit and miss events that carry them moved the chapters fingerprint on CI (docs/.../C-river.md)
const um = (v: number) => Math.round(v * 1e3) / 1e3;
const flat = (ax: number, az: number, bx: number, bz: number) => Math.hypot(ax - bx, az - bz);

// ---- the places ----
/** East Coast Lagoon Food Village (lib/skyline-district-eastcoast.ts): the delivery drones circle its roof */
export const LAGOON = { x: 860, z: 92 };
/** the two stations (lib/skyline-district-eastcoast.ts, -changi.ts): the hop's ends; `yaw` is the way Changi's gate faces */
export const MARINE = { id: 'marine-parade-mrt', name: 'Marine Parade station', x: 600, y: 4, z: 20 };
export const CHANGI = { id: 'changi-airport-mrt', name: 'Changi Airport', x: 980, y: 4, z: 40, yaw: -PI / 2 };
/** Jewel (lib/skyline-district-changi.ts): the glass doughnut's middle and size, its oculus, its west door and Canopy Park */
export const JEWEL = { x: 1050, z: 20, rx: 55, ry: 36, rz: 45, t: 1.2, hole: 9, door: { w: 16, h: 10 } };
export const CANOPY = { id: 'canopy-park', x: 1085, y: 18, z: 20 };
/** is a point inside Jewel's glass (inside the shell's inner face) */
export function inJewel(x: number, y: number, z: number): boolean {
  const k = JEWEL.t; return ((x - JEWEL.x) / (JEWEL.rx - k)) ** 2 + (y / (JEWEL.ry - k)) ** 2 + ((z - JEWEL.z) / (JEWEL.rz - k)) ** 2 < 1;
}

// ---- the numbers that change with help (docs/skyline-chapters.md, 'Chapter 9') ----
/** 9.1: riders to down, how many are up at once, the real delivery drones among them, and the seconds a wrong hit costs */
export const DELIVERY = { on: { riders: 6, atOnce: 3, friends: 4, cost: 0 }, off: { riders: 8, atOnce: 3, friends: 6, cost: 5 } };
/** 9.1's delivery lanes round the lagoon: radius, height, and which way round (the riders and real drones share them,
 *  spaced along each lane: four slots a lane, at least 18 m apart) */
export const LANES: { r: number; y: number; dir: number }[] = [{ r: 24, y: 13, dir: 1 }, { r: 34, y: 18, dir: -1 }, { r: 44, y: 23, dir: 1 }];
export const LANE_SPEED = 4, SLOTS_PER_LANE = 4;
/** a real delivery drone is never downed: a hit costs it this much hp, and it is topped back up */
export const FRIEND_HP = 1000;
/** 9.2: how long the doors stay open on the platform before the train leaves for Changi Airport (ticks) */
export const BOARD_T = 90;
/** 9.4: the vortex bottler. Its origin is the pool's middle; it faces east (its cab towards Canopy Park). `pull` is the
 *  funnel's steady suction (m/s), `gulp` the multiple of it while it gulps; `wind` and `gulpT` the warning and the gulp
 *  (ticks), `gap` the wait between gulps; valves, hits on each valve, hits on Kaki's cab, and how long one valve glows
 *  before the glow moves round the rim (ticks) */
export const BOTTLER = {
  on: { pull: 2, gulp: 3, wind: 150, gulpT: 90, gap: 420, valves: 4, valveHp: 3, cab: 8, hop: 360 },
  off: { pull: 3, gulp: 4, wind: 90, gulpT: 180, gap: 150, valves: 6, valveHp: 5, cab: 14, hop: 240 },
  /** the funnel's mouth (16 m up, r 5.6): within `bite` metres of it the hero is gulped (a hit) and spat out to `spit`;
   *  `first` is the calm before the first gulp of each part */
  mouthY: 16, bite: 6.5, spit: 16, reach: 70, rise: 100, pause: 90, down: 150, first: 180, yaw: -PI / 2,
};
/** the rig's parts in its own frame (glTF, from kaki/rig-bottler.glb's bones; +z is its front): valves 1 to 6 and the cab */
const RIG_VALVES: [number, number, number][] = [[-4.667, 14.3, 4.667], [4.667, 14.3, 4.667], [-4.667, 14.3, -4.667], [4.667, 14.3, -4.667], [-6.6, 14.3, 0], [6.6, 14.3, 0]];
const RIG_CAB: [number, number, number] = [0, 13, 7.2];
/** a point of the rig in the world: the glb is turned half round (it faces +z, the game's forward is -z), then by its yaw */
export function rigPoint([lx, ly, lz]: [number, number, number]): [number, number, number] {
  const Y = BOTTLER.yaw, c = Math.cos(Y), s = Math.sin(Y);
  return [um(JEWEL.x - lx * c - lz * s), ly, um(JEWEL.z + lx * s - lz * c)];
}
export const VALVE_AT = RIG_VALVES.map(rigPoint), CAB_AT = rigPoint(RIG_CAB);
export const MOUTH: [number, number, number] = [JEWEL.x, BOTTLER.mouthY, JEWEL.z];

// ---- the state of a stage, per game ----
export interface Slot { lane: number; a: number; drone: number | null; role: 'rider' | 'friend' | null; wait: number }
export interface Hop { phase: 'card' | 'ride'; at: string; to: string | null; t: number }
/** a valve: `hp` the hits it still takes (its drone carries them only while it glows) */
export interface Valve { i: number; id: number; at: [number, number, number]; shut: boolean; hp: number }
export interface Bottler {
  state: 'rise' | 'valves' | 'pause' | 'cab' | 'down'; t: number;
  /** the gulp cycle: 'calm' (counting down cd), 'windup' (the funnel spins up: the warning), 'gulp' (the strong pull) */
  gulp: 'calm' | 'windup' | 'gulp'; gt: number; cd: number;
  /** `lit` the glowing valve (its index, -1 for none) and how long it has glowed */
  valves: Valve[]; lit: number; litT: number; cab: number | null; hp: number; max: number; half: boolean; bites: number; clangT: number;
}
export interface ChangiState {
  /** 9.1: the lanes' slots, riders sent and downed, wrong hits, the real drones' hp as last seen, a wrong-hit toast's cooldown */
  slots: Slot[]; sent: number; downed: number; wrong: number; seen: Set<number>; sorryT: number;
  /** 9.2: the MRT hop (as Free Flight's Ride), and whether the hero has ridden it */
  hop: Hop | null; rode: boolean;
  /** 9.3: inside Jewel yet, and how they came in */
  inside: boolean; way: 'oculus' | 'door' | '';
  /** 9.4 */
  boss: Bottler | null;
}
const STATES = new WeakMap<ChapterGame, ChangiState>();
const fresh = (): ChangiState => ({ slots: [], sent: 0, downed: 0, wrong: 0, seen: new Set(), sorryT: 0, hop: null, rode: false, inside: false, way: '', boss: null });
/** the chapter's state for a game (the drawer and the tests read it; it is made in begin, so absent before a stage starts) */
export const changiOf = (g: ChapterGame): ChangiState | null => STATES.get(g) ?? null;
const st = (g: ChapterGame): ChangiState => { let s = STATES.get(g); if (!s) { s = fresh(); STATES.set(g, s); } return s; };

const on = (g: ChapterGame) => g.assist;
export const delivery = (g: ChapterGame) => (on(g) ? DELIVERY.on : DELIVERY.off);
export const bottler = (g: ChapterGame) => (on(g) ? BOTTLER.on : BOTTLER.off);

// ---- 9.1 Real deliveries ----
/** where a slot is now: on its lane round the lagoon */
export function slotAt(s: Slot): [number, number, number] {
  const L = LANES[s.lane]; return [um(LAGOON.x + Math.cos(s.a) * L.r), L.y, um(LAGOON.z + Math.sin(s.a) * L.r)];
}
const liveRiders = (g: ChapterGame) => g.drones.filter((d) => d.tag === 'rider' && d.state !== 'defeat');
function beginDeliveries(g: ChapterGame) {
  const S = st(g), k = delivery(g);
  // twelve slots, four a lane, a quarter turn apart; each lane's slots offset so the lanes don't line up
  for (let l = 0; l < LANES.length; l++) for (let i = 0; i < SLOTS_PER_LANE; i++) S.slots.push({ lane: l, a: (i * PI) / 2 + l * 0.7, drone: null, role: null, wait: 0 });
  // the riders take every other slot first (one a lane, then round again), the real drones the slots between
  const order = [0, 4, 8, 2, 6, 10, 1, 5, 9, 3, 7, 11];
  for (let i = 0; i < k.atOnce; i++) S.slots[order[i]].role = 'rider';
  for (let i = 0; i < k.friends; i++) S.slots[order[k.atOnce + i]].role = 'friend';
  for (const s of S.slots) if (s.role) spawnIn(g, s, false);
  g.meter('riders', 'Red-tagged riders down', 0, k.riders);
}
/** help on in 9.1: the auto-aim locks onto riders only, never a real delivery drone (a blast fired straight into a green
 *  bag still hits it). The game's target() is wrapped on this game only, and unwrapped for every other stage and for help
 *  off, where the aim takes whichever drone is nearest the middle of the view, friend or foe */
type Aims = { target(): number | null; drones: Drone[] };
function aimPastFriends(g: ChapterGame, yes: boolean) {
  const a = g as unknown as Aims; delete (a as Partial<Aims>).target; if (!yes) return;
  const base = Object.getPrototypeOf(g).target as (this: Aims) => number | null;
  a.target = function (this: Aims) { const all = this.drones; this.drones = all.filter((d) => d.tag !== 'friend'); try { return base.call(this); } finally { this.drones = all; } };
}
function spawnIn(g: ChapterGame, s: Slot, ev: Ev[] | false) {
  const S = st(g), [x, y, z] = slotAt(s), L = LANES[s.lane], face = s.a + (L.dir > 0 ? 0 : PI);
  const d = s.role === 'rider' ? g.addDrone(x, y, z, { tag: 'rider', hp: 1, state: 'move', face }) : g.addDrone(x, y, z, { tag: 'friend', hp: FRIEND_HP, state: 'move', face });
  s.drone = d.id; if (s.role === 'rider') S.sent++; if (ev) ev.push({ k: 'drone' });
}
function tickDeliveries(g: ChapterGame, ev: Ev[]) {
  const S = st(g), k = delivery(g); if (S.sorryT > 0) S.sorryT--;
  for (const s of S.slots) {
    const L = LANES[s.lane]; s.a = wrap(s.a + (L.dir * LANE_SPEED * DT) / L.r);
    if (s.drone === null) {
      // a downed rider's slot waits, then (if any are left to send) another rider flies in
      if (s.role === 'rider' && S.sent < k.riders && --s.wait <= 0) spawnIn(g, s, ev);
      continue;
    }
    const d = g.drones.find((q) => q.id === s.drone); if (!d) { s.drone = null; continue; }
    const [x, y, z] = slotAt(s); d.x = x; d.y = y + Math.sin(g.stageT / 35 + s.lane) * 0.4; d.z = z; d.face = s.a + (L.dir > 0 ? 0 : PI); d.t++;
    if (d.tag === 'friend') {
      // a real delivery drone hit: "Sorry ah, wrong order!" It flies on, and with help off the clock loses a few seconds
      if (d.hp < FRIEND_HP) {
        d.hp = FRIEND_HP; d.state = 'move'; d.t = 0; S.wrong++;
        if (S.sorryT <= 0) { g.pop(k.cost ? `Sorry ah, wrong order! That one is a real delivery (-${k.cost} s)` : 'Sorry ah, wrong order! Only the red-tagged ones', 'info'); S.sorryT = 60; }
        if (k.cost && g.timer !== null) g.timer = Math.max(1, g.timer - k.cost * TPS);
      }
      if (d.state === 'hurt' && d.t >= 14) { d.state = 'move'; d.t = 0; }
    } else {
      if (d.state === 'hurt' && d.t >= 14) { d.state = 'move'; d.t = 0; }
      if (d.state === 'defeat' && !S.seen.has(d.id)) { S.seen.add(d.id); S.downed++; s.drone = null; s.wait = 150; }
    }
  }
  for (const q of g.drones) if (q.state === 'defeat') q.t++;
  g.drones = g.drones.filter((q) => q.state !== 'defeat' || q.t < 50);
  g.meter('riders', 'Red-tagged riders down', S.downed, k.riders, false, ev);
  if (S.downed >= k.riders) { g.pop('Every rider is down. The real deliveries fly on!', 'info'); g.clear(ev); }
}

// ---- 9.2 Next stop: Changi Airport ----
/** the stations the ride card offers from Marine Parade in this stage: only Changi Airport */
export const rides = (g: ChapterGame): string[] => (st(g).hop?.phase === 'card' ? [CHANGI.id] : []);
/** pick a station on the card (for a page that draws it): the train leaves at once */
export function rideTo(g: ChapterGame, id: string, ev?: Ev[]): boolean {
  const h = st(g).hop; if (!h || h.phase !== 'card' || id !== CHANGI.id) return false;
  h.phase = 'ride'; h.to = id; h.t = 0; const e: Ev = { k: 'ride', phase: 'go', at: h.at, to: id };
  if (ev) ev.push(e); else g.pop(`The train to ${CHANGI.name} is leaving`, 'info');
  return true;
}
function tickHop(g: ChapterGame, ev: Ev[]) {
  const S = st(g), h = g.hero, on = h.pad === MARINE.id;
  if (!S.hop) {
    if (h.state === 'stand' && on) {
      S.hop = { phase: 'card', at: MARINE.id, to: null, t: 0 }; ev.push({ k: 'ride', phase: 'open', at: MARINE.id, to: null });
      g.pop('Marine Parade station. The train to Changi Airport is in: doors closing!', 'info');
    }
    return;
  }
  const r = S.hop; r.t++;
  if (r.phase === 'card') {
    // taking off from the platform cancels the hop, as in Free Flight; landing again opens it again
    if (h.state !== 'stand' || !on) { S.hop = null; ev.push({ k: 'ride', phase: 'cancel', at: MARINE.id, to: null }); g.meter('mrt', '', null, 1, false, ev); return; }
    g.meter('mrt', 'Doors closing', Math.min(100, Math.round((r.t / BOARD_T) * 100)), 100, false, ev);
    if (r.t >= BOARD_T) rideTo(g, CHANGI.id, ev);
    return;
  }
  // on the train: the hero stays aboard (a key pressed now takes nothing off: the doors are shut), and arrives after RIDE_T
  if (h.state === 'takeoff' || h.state === 'fly') {
    Object.assign(h, { x: MARINE.x, y: MARINE.y, z: MARINE.z, vx: 0, vy: 0, vz: 0, state: 'stand', t: 0, pad: MARINE.id, padFrom: null, left: null });
    for (let i = ev.length - 1; i >= 0; i--) if (ev[i].k === 'takeoff') ev.splice(i, 1);
  }
  g.meter('mrt', `Next station: ${CHANGI.name}`, Math.min(100, Math.round((r.t / RIDE_T) * 100)), 100, false, ev);
  if (r.t < RIDE_T) return;
  Object.assign(h, { x: CHANGI.x, y: CHANGI.y, z: CHANGI.z, yaw: CHANGI.yaw, vx: 0, vy: 0, vz: 0, state: 'stand', t: 0, pad: CHANGI.id, padFrom: null, left: null });
  S.hop = null; S.rode = true; ev.push({ k: 'ride', phase: 'arrive', at: MARINE.id, to: CHANGI.id });
  g.pop('Doors opening: Changi Airport. Jewel is just ahead!', 'info'); g.clear(ev);
}

// ---- 9.3 Into Jewel ----
function tickInto(g: ChapterGame, ev: Ev[]) {
  const S = st(g), h = g.hero;
  if (!S.inside && inJewel(h.x, h.y + BODY_Y, h.z)) {
    S.inside = true; S.way = h.y > JEWEL.ry - 10 ? 'oculus' : 'door';
    g.pop(S.way === 'oculus' ? 'Through the oculus: you are inside Jewel, beside the Rain Vortex!' : 'In at the west door: you are inside Jewel!', 'info');
  }
  if (S.inside && !inJewel(h.x, h.y + BODY_Y, h.z) && h.state === 'fly') S.inside = false;
  void ev;
}

// ---- 9.4 Boss: the vortex bottler ----
const BOT_SOLIDS: Shape[] = [
  // the giant bottle standing in the pool, the rim ring the valves sit on, and the funnel up to its mouth
  { k: 'cyl', x: JEWEL.x, z: JEWEL.z, r: 4, y0: 0, y1: 12 },
  { k: 'cyl', x: JEWEL.x, z: JEWEL.z, r: 7.4, y0: 12, y1: 13.4 },
  { k: 'cyl', x: JEWEL.x, z: JEWEL.z, r: 5.6, y0: 13.4, y1: BOTTLER.mouthY },
];
const SHUT_HP = 99;
function beginBottler(g: ChapterGame) {
  const S = st(g), k = bottler(g), valves: Valve[] = [];
  for (let i = 0; i < k.valves; i++) { const at = VALVE_AT[i], d = g.addDrone(at[0], at[1], at[2], { tag: 'valve', hp: SHUT_HP, boss: true, state: 'idle', face: BOTTLER.yaw }); valves.push({ i: i + 1, id: d.id, at, shut: false, hp: k.valveHp }); }
  S.boss = { state: 'rise', t: 0, gulp: 'calm', gt: 0, cd: BOTTLER.first, valves, lit: -1, litT: 0, cab: null, hp: k.cab, max: k.cab, half: false, bites: 0, clangT: 0 };
  g.meter('valves', 'Valves shut', 0, k.valves);
  g.pop('Rider: me. Now docking into: the vortex bottler', 'kaki');
}
/** is the funnel pulling now, and how hard (m/s) */
export function pullOf(g: ChapterGame): number {
  const b = st(g).boss; if (!b || b.state === 'rise' || b.state === 'pause' || b.state === 'down') return 0;
  const k = bottler(g); return b.gulp === 'gulp' ? k.pull * k.gulp : k.pull;
}
const mouthDist = (g: ChapterGame) => { const h = g.hero; return Math.hypot(h.x - MOUTH[0], h.y + BODY_Y - MOUTH[1], h.z - MOUTH[2]); };
/** light the next open valve round the rim after `from`: its drone carries its real hits, the others are shut tight */
function light(g: ChapterGame, b: Bottler, from: number) {
  const n = b.valves.length; b.litT = 0; b.lit = -1;
  for (let j = 1; j <= n; j++) { const i = (((from + j) % n) + n) % n; if (!b.valves[i].shut) { b.lit = i; break; } }
  for (let i = 0; i < n; i++) { const v = b.valves[i], d = g.drones.find((q) => q.id === v.id); if (d && !v.shut) d.hp = i === b.lit ? v.hp : SHUT_HP; }
}
function say(g: ChapterGame, b: Bottler, text: string) { if (b.clangT <= 0) { g.pop(text, 'info'); b.clangT = 150; } }
const flying = (s: string) => s === 'fly' || s === 'switch' || s === 'hurt' || s === 'takeoff';
function tickBottler(g: ChapterGame, ev: Ev[]) {
  const S = st(g), b = S.boss!, k = bottler(g), h = g.hero; b.t++; if (b.clangT > 0) b.clangT--;
  if (b.state === 'down') { if (b.t >= BOTTLER.down) g.clear(ev); return; }
  if (b.state === 'rise') { if (b.t < BOTTLER.rise) return; b.state = 'valves'; b.t = 0; light(g, b, -1); }
  // the valves: one glows at a time and takes the hits; the glow moves round the rim every so often, so the hero has to
  // fly round the funnel against its pull. A shut valve's drone stays (shut) for the drawer
  if (b.state === 'valves') {
    for (let i = 0; i < b.valves.length; i++) {
      const v = b.valves[i], d = g.drones.find((q) => q.id === v.id); if (!d || v.shut) continue;
      d.t++; if (d.state === 'hurt' && d.t >= 14) { d.state = 'idle'; d.t = 0; }
      if (i !== b.lit) { if (d.hp < SHUT_HP) { d.hp = SHUT_HP; say(g, b, 'Clang! That valve is not glowing. Blast the glowing one'); } continue; }
      v.hp = Math.max(0, d.hp);
      if (d.state === 'defeat') {
        v.shut = true; const n = b.valves.filter((q) => q.shut).length; g.meter('valves', 'Valves shut', n, k.valves, false, ev);
        if (n < k.valves) { g.pop(`Valve shut! ${k.valves - n} to go: the next one glows`, 'info'); light(g, b, i); }
      }
    }
    if (b.valves.every((v) => v.shut)) {
      b.state = 'pause'; b.t = 0; b.gulp = 'calm'; b.gt = 0; b.lit = -1; g.meter('valves', '', null, 1, false, ev);
      g.pop('Your delivery is running late. Sorry lah!', 'kaki'); g.pop('Every valve is shut: the funnel splutters. Now blast Kaki\'s cab!', 'info'); return;
    }
    if (++b.litT >= k.hop) { light(g, b, b.lit); say(g, b, 'The glow moved: fly round to the glowing valve'); }
  }
  if (b.state === 'pause') {
    if (b.t < BOTTLER.pause) return;
    b.state = 'cab'; b.t = 0; b.cd = BOTTLER.first;
    if (b.cab === null) { const d = g.addDrone(CAB_AT[0], CAB_AT[1], CAB_AT[2], { tag: 'cab', hp: b.hp, boss: true, state: 'idle', face: BOTTLER.yaw }); b.cab = d.id; g.meter('bottler', 'Vortex bottler', b.hp, b.max, false, ev); }
    return;
  }
  if (b.state === 'cab') {
    const d = g.drones.find((q) => q.id === b.cab);
    if (d) {
      d.t++; if (d.state === 'hurt' && d.t >= 14) { d.state = 'idle'; d.t = 0; }
      // while the funnel winds up and gulps, Kaki shuts the cab: a blast clangs off it (the page says so)
      d.armour = b.gulp !== 'calm';
      if (d.hp < b.hp) {
        b.hp = Math.max(0, d.hp); g.meter('bottler', 'Vortex bottler', b.hp, b.max, b.hp > 0 && b.hp <= b.max / 3, ev);
        if (b.hp <= 0) { b.state = 'down'; b.t = 0; b.gulp = 'calm'; d.armour = false; g.pop('Order failed. Kaki pops out of the cab!', 'kaki'); for (const q of g.drones) if (q.state !== 'defeat') { q.state = 'defeat'; q.t = 0; } return; }
        if (!b.half && b.hp <= b.max / 2) { b.half = true; b.state = 'pause'; b.t = 0; b.gulp = 'calm'; d.armour = false; g.pop('Rerouting… rerouting… please hold!', 'kaki'); return; }
      }
    }
  }
  // the gulp cycle: calm, a warning (the funnel spins up and glows red), then a gulp that pulls hard
  if (b.gulp === 'calm') { if (--b.cd <= 0) { b.gulp = 'windup'; b.gt = 0; ev.push({ k: 'windup', a: 'sweep' }); } }
  else if (b.gulp === 'windup') { if (++b.gt >= k.wind) { b.gulp = 'gulp'; b.gt = 0; ev.push({ k: 'strike', a: 'sweep' }); } }
  else if (++b.gt >= k.gulpT) { b.gulp = 'calm'; b.gt = 0; b.cd = k.gap; }
  // the suction: a push on the hero's position towards the funnel's mouth, while flying inside its reach
  const p = pullOf(g), d0 = mouthDist(g);
  if (p > 0 && flying(h.state) && d0 < BOTTLER.reach && d0 > 0.01) {
    const s = Math.min(d0, p * DT), by = h.y + BODY_Y;
    h.x = um(h.x + ((MOUTH[0] - h.x) / d0) * s); h.y = um(h.y + ((MOUTH[1] - by) / d0) * s); h.z = um(h.z + ((MOUTH[2] - h.z) / d0) * s);
  }
  // too close to the mouth: gulped (a hit), and spat back out across the pool
  if (mouthDist(g) < BOTTLER.bite && flying(h.state)) {
    const was = g.hp; g.hurtHero(ev); if (g.hp < was) b.bites++;
    let dx = h.x - MOUTH[0], dz = h.z - MOUTH[2], L = Math.hypot(dx, dz); if (L < 0.5) { dx = 1; dz = 0; L = 1; }
    h.x = um(MOUTH[0] + (dx / L) * BOTTLER.spit); h.z = um(MOUTH[2] + (dz / L) * BOTTLER.spit); h.y = Math.max(h.y, 18);
    if ((h.state as string) !== 'ko') { b.clangT = 0; say(g, b, 'Gulp! The funnel spat you out. Fly against the pull!'); }
  }
}
/** the valve the goal points at: the glowing one */
export function nextValve(g: ChapterGame): Valve | null {
  const b = st(g).boss; return b && b.lit >= 0 && !b.valves[b.lit].shut ? b.valves[b.lit] : null;
}

// ---- the stages ----
const STAGES: StageSpec[] = [
  { id: 'changi-1', name: 'Real deliveries', idea: 'Tell friend from foe',
    news: 'At East Coast Lagoon, Kaki\'s riders are hiding among the real food-delivery drones. The real ones carry green bags; Kaki\'s riders wear red tags and SwarmCo orange.',
    keys: 'Only the red-tagged ones · J or click: blast · the green bags are real deliveries: leave them', beacon: [800, 16, 70], start: [800, 16, 70, -1.92],
    timer: { assist: 180, strict: 120 } },
  { id: 'changi-2', name: 'Next stop: Changi Airport', idea: 'The MRT hop',
    news: 'Kaki\'s cargo drone is heading for the airport, too far to chase on thrusters. Land on Marine Parade station\'s pad and ride the MRT to Changi Airport.',
    keys: 'Fly to the teal MRT pad · C over it: land · stay on the platform: the train takes you', beacon: [660, 16, 44], start: [660, 16, 44, PI / 2 - 0.35] },
  { id: 'changi-3', name: 'Into Jewel', idea: 'Fly inside a building',
    news: 'Kaki is inside Jewel, at the Rain Vortex. Fly up over the glass and drop through the hole in its roof (or fly in at the west door), then land on Canopy Park.',
    keys: 'Space: climb over the glass · C: down through the gold ring · C over Canopy Park: land', beacon: [986, 16, 52], start: [986, 16, 52, -PI / 2 - 0.3] },
  { id: 'changi-4', name: 'Vortex bottler', idea: 'A pull towards the boss',
    news: 'Kaki\'s bottler sits over the Rain Vortex\'s pool, sucking the water into a giant bottle. Its funnel pulls you in: fly against it, shut its glowing valves, then blast Kaki\'s cab.',
    keys: 'Fly against the pull (S backs off) · J: blast the glowing valves · red funnel: get clear!', beacon: [1066, 21, 28], start: [1066, 21, 28, 1.107] },
];

const at = (x: number, y: number, z: number, label: string, kind: Goal['kind']): Goal => ({ x, y, z, label, kind });
const NOSOLIDS: Shape[] = [];
const rules: ChapterRules = {
  begin(g, n) {
    STATES.set(g, fresh());
    aimPastFriends(g, n === 0 && g.assist);
    if (n === 0) beginDeliveries(g);
    if (n === 2) { const h = g.hero; st(g).inside = inJewel(h.x, h.y + BODY_Y, h.z); }
    if (n === 3) beginBottler(g);
  },
  tick(g, n, ev) {
    if (n === 0) tickDeliveries(g, ev); else if (n === 1) tickHop(g, ev); else if (n === 2) tickInto(g, ev); else tickBottler(g, ev);
    for (const d of g.drones) { d.x = um(d.x); d.y = um(d.y); d.z = um(d.z); }
    for (const s of g.shots) { s.x = um(s.x); s.y = um(s.y); s.z = um(s.z); s.vx = um(s.vx); s.vy = um(s.vy); s.vz = um(s.vz); }
  },
  goal(g, n) {
    const S = st(g), h = g.hero;
    if (n === 0) {
      const k = delivery(g), left = k.riders - S.downed; let best: Drone | null = null, bd = Infinity;
      for (const d of liveRiders(g)) { const q = Math.hypot(d.x - h.x, d.y - h.y, d.z - h.z); if (q < bd) { bd = q; best = d; } }
      if (!best) return at(LAGOON.x, 16, LAGOON.z, `Another rider is coming to East Coast Lagoon (${left} left)`, 'drone');
      return at(best.x, best.y, best.z, `Only the red-tagged ones: blast Kaki's riders, J (${left} left)`, 'drone');
    }
    if (n === 1) {
      const r = S.hop;
      if (r?.phase === 'ride') return at(CHANGI.x, CHANGI.y, CHANGI.z, `On the MRT: next station, ${CHANGI.name}`, 'none');
      if (r?.phase === 'card') return at(MARINE.x, MARINE.y, MARINE.z, `MRT to ${CHANGI.name}: doors closing, stay on the platform`, 'none');
      return at(MARINE.x, MARINE.y, MARINE.z, g.padUnder()?.id === MARINE.id ? 'Hold C to land on the MRT pad' : 'Land on the MRT pad: Marine Parade station, the teal ring', 'pad');
    }
    if (n === 2) {
      if (S.inside) return at(CANOPY.x, CANOPY.y, CANOPY.z, g.padUnder()?.id === CANOPY.id ? 'Hold C to land on Canopy Park' : 'You are inside! Land on Canopy Park, the deck by the glass', 'pad');
      // over the oculus: the marker drops inside, so "down" is the way
      if (flat(h.x, h.z, JEWEL.x, JEWEL.z) < JEWEL.hole - 1 && h.y > JEWEL.ry - 6) return at(JEWEL.x, 24, JEWEL.z, 'Fly down through the hole: hold C', 'item');
      return at(JEWEL.x, JEWEL.ry + 4, JEWEL.z, 'Fly up over Jewel and down through the hole in its roof (the gold ring)', 'item');
    }
    const b = S.boss;
    if (!b) return at(MOUTH[0], MOUTH[1], MOUTH[2], 'The vortex bottler', 'boss');
    if (b.state === 'down') return at(MOUTH[0], MOUTH[1], MOUTH[2], 'The bottler is down! The Rain Vortex pours again', 'none');
    if (b.state === 'rise') return at(MOUTH[0], MOUTH[1], MOUTH[2], 'Kaki is docking into the vortex bottler!', 'boss');
    if (b.gulp === 'windup' || b.gulp === 'gulp') { const v = nextValve(g), p = b.cab !== null ? CAB_AT : v?.at ?? MOUTH; return at(p[0], p[1], p[2], b.gulp === 'windup' ? 'Red funnel: a big gulp is coming! Fly away from it (S)' : 'Gulp! Fly away from the funnel: hold S', 'boss'); }
    if (b.state === 'pause') return at(CAB_AT[0], CAB_AT[1], CAB_AT[2], b.cab === null ? 'Every valve is shut! Kaki\'s cab is next' : 'Kaki is rerouting… get ready', 'boss');
    if (b.state === 'cab') return at(CAB_AT[0], CAB_AT[1], CAB_AT[2], `Blast Kaki's cab: J (${b.hp} hits left)`, 'boss');
    const v = nextValve(g), left = b.valves.filter((q) => !q.shut).length;
    return v ? at(v.at[0], v.at[1], v.at[2], `Fly against the pull and blast the valves (${left} left)`, 'boss') : at(MOUTH[0], MOUTH[1], MOUTH[2], 'The valves are shut', 'boss');
  },
  landed(g, n, p, ev) {
    if (n === 2 && p.id === CANOPY.id) { g.pop('Canopy Park! Kaki is down at the Rain Vortex\'s pool', 'info'); g.clear(ev); }
  },
  solids(g, n) { return n === 3 && st(g).boss && st(g).boss!.state !== 'down' ? BOT_SOLIDS : NOSOLIDS; },
  knockedOut(g, n) { return n === 3 ? 'The bottler\'s funnel gulped you out of the sky.' : 'Knocked out.'; },
  bot: (m, seed) => changiBot(m, seed),
  ride: { now: (g) => changiOf(g)?.hop ?? null, list: rides, to: (g, id) => rideTo(g, id) },
};

// ---- the human-delay bot ----
// It sees the world `lag` ticks late (12 to 15, as makeBot in lib/skyline-ai.ts), aims with a wobble and uses only the
// keys a person has. Per stage it does what the goal line says: fly to the lagoon and blast the marked rider, land on the
// MRT pad and stay put on the platform, climb over Jewel and drop through the oculus to Canopy Park, and at the bottler
// keep a stand-off against the pull, blasting the marked valve or the cab and backing off when the funnel winds up.
// `dodge: false` (the player who never dodges) never backs off from the gulp: it hovers and keeps blasting.
function rngOf(seed: number) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
interface Seen { gx: number; gy: number; gz: number; kind: string; label: string; active: boolean; stage: number; inside: boolean; gulp: string }
export function changiBot(m: Mind, seed: number): ChapterBot {
  const r = rngOf(seed * 31 + 7), past: Seen[] = []; let wob = 0, fireT = 0, stuck = 0, lastX = 0, lastZ = 0, climb = 0, lag = m.delay[0];
  return (g) => {
    const h = g.hero, q = g.goal(), S = changiOf(g);
    past.push({ gx: q.x, gy: q.y, gz: q.z, kind: q.kind, label: q.label, active: g.active, stage: g.stage, inside: !!S?.inside, gulp: S?.boss?.gulp ?? '' });
    if (past.length > 40) past.shift();
    if (g.t % 30 === 0) lag = m.delay[0] + Math.floor(r() * (m.delay[1] - m.delay[0] + 1));
    const s = past[Math.max(0, past.length - 1 - lag)]; if (g.t % 45 === 0) wob = (r() * 2 - 1) * m.noise;
    const inp: Input = { ...NONE }, act = s.active && g.active && s.stage === g.stage && !g.won;
    // on the MRT platform (9.2) it stays put: the train takes it
    if (h.state === 'stand') { if (!(act && s.stage === 1 && h.pad === MARINE.id)) inp.up = true; return inp; }
    if (h.state !== 'fly' && h.state !== 'switch') return inp;
    let tx = s.gx, ty = s.gy, tz = s.gz, near = 0, hold = false, aim = false;
    const fl = Math.hypot(tx - h.x, tz - h.z);
    if (act && s.stage === 0) { aim = true; hold = fl < 18; }
    if (act && s.stage === 2 && !s.inside && s.kind === 'item') {
      // over the glass first: climb before heading in, then drop down the middle
      const d = Math.hypot(JEWEL.x - h.x, JEWEL.z - h.z);
      if (s.label.startsWith('Fly down')) { ty = 20; near = 99; }
      else { ty = JEWEL.ry + 6; if (d < 70 && h.y < JEWEL.ry + 2) near = 99; }
    }
    let face = Math.atan2(-(tx - h.x), -(tz - h.z));
    if (act && s.stage === 3) {
      // the bottler: a stand-off ring round the funnel's middle, working round it towards the marked valve (or the cab)
      // while facing it, so the keys fly against the pull; when the funnel winds up, back away out of its reach
      const warn = s.gulp === 'windup' || s.gulp === 'gulp', ha = Math.atan2(h.z - JEWEL.z, h.x - JEWEL.x);
      const ta = Math.atan2(s.gz - JEWEL.z, s.gx - JEWEL.x), step = Math.max(-0.7, Math.min(0.7, wrap(ta - ha)));
      let keep = 19, a = ha + step;
      if (warn && m.dodge !== false) { keep = 34; a = ha; }
      const px = JEWEL.x + Math.cos(a) * keep, pz = JEWEL.z + Math.sin(a) * keep, vx = px - h.x, vz = pz - h.z;
      const [fx, fz] = [-Math.sin(h.yaw), -Math.cos(h.yaw)], [rx, rz] = [Math.cos(h.yaw), -Math.sin(h.yaw)], vf = vx * fx + vz * fz, vr = vx * rx + vz * rz;
      if (!(warn && m.dodge === false)) { inp.mx = vf > 1.5 ? 1 : vf < -1.5 ? -1 : 0; inp.sx = vr > 1.5 ? 1 : vr < -1.5 ? -1 : 0; }
      ty = 20; hold = true; aim = s.kind === 'boss';
    }
    const turn = wrap(face + wob - h.yaw); if (Math.abs(turn) > 0.08) inp.turn = turn > 0 ? -1 : 1;
    if (!(act && s.stage === 3)) {
      inp.mx = Math.abs(turn) < 0.7 && fl > near && !hold ? 1 : 0;
      if (m.boost && fl > 40 && Math.abs(turn) < 0.3) inp.boost = true;
    }
    const dy = ty - (h.y + (s.kind === 'pad' ? 0 : BODY_Y)); if (dy > 1) inp.up = true; else if (dy < -1) inp.down = true;
    if (act && s.kind === 'pad') { if (fl > 10) { inp.up = h.y < s.gy + 6; inp.down = h.y > s.gy + 14; } else if (fl < 3) { inp.down = true; inp.up = false; inp.mx = 0; } }
    if (g.t % 30 === 0) { const mv = Math.hypot(h.x - lastX, h.z - lastZ); stuck = (inp.mx || inp.sx) && mv < 2 ? stuck + 1 : 0; lastX = h.x; lastZ = h.z; if (stuck >= 2) climb = 50; }
    if (climb > 0 && !(act && s.stage === 3)) { climb--; inp.up = true; inp.down = false; }
    if (aim) {
      const fx = -Math.sin(h.yaw), fz = -Math.cos(h.yaw), ax = s.gx - h.x, az = s.gz - h.z, L = Math.hypot(ax, az);
      const c = (ax * fx + az * fz) / Math.max(L, 1e-6);
      // help off, the aim takes a green bag as readily as a red tag: hold fire while a real delivery is nearer the middle
      const bag = act && s.stage === 0 && !g.assist && g.drones.some((d) => d.tag === 'friend' && ((dx, dz, q) => q < 70 && (dx * fx + dz * fz) / Math.max(q, 1e-6) > c - 0.04)(d.x - h.x, d.z - h.z, Math.hypot(d.x - h.x, d.z - h.z)));
      if (L < 80 && c > 0.8 && !bag && ++fireT >= m.tap) { fireT = 0; inp.fire = true; }
    }
    return inp;
  };
}

export const CHAPTER: Chapter = {
  n: 9, id: 'changi', district: 'eastcoast', also: ['changi'], name: 'Wheels up', station: 'marine-parade-mrt', ready: false,
  kaki: { open: 'Order placed! 1 × Rain Vortex, bottled. Then: wheels up.', done: 'Order failed.', next: 'Order rescheduled. New ETA: soon lah!' },
  stages: STAGES,
  rules,
};
