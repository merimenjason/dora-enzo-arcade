// Skyline Guardians, chapter 2: Up the river (docs/skyline-chapters.md, 'Chapter 2'). Kaki has ordered 12 bumboats, and
// the Guardians follow its riders up the Singapore River from the Anderson Bridge to Clarke Quay. Four stages, one new
// idea each: stay near a moving thing (escort a tagged bumboat inside its gold ring), a blasted drone drops what it
// carries (catch the falling cooler and land it on the Clarke Quay rooftop), attackers that come from off screen (riders
// diving from behind, shown by red edge pips), and a boss whose weak spot is on its back (the Tug-locker turns to keep its
// glowing hatch away). Nothing here fails a stage except a knock-out; nothing is timed.
// The stages' state lives in a RiverState per game (riverOf), made fresh in begin(), so a retry resets it and the drawer
// (lib/skyline-chapter-river-scene.ts) can read it. Runtime imports: the kit only. Pure numbers, no DOM.
import { type Chapter, type ChapterBot, type ChapterRules, type StageSpec } from './skyline-story-kit.js';
import type { ChapterGame } from './skyline-story.js';
import type { Drone, Ev, Goal, Input, Pad, Shape } from './skyline-game.js';
import type { Mind } from './skyline-ai.js';

// the engine's numbers this file needs (lib/skyline-game.ts), copied so the file imports nothing that runs
const TPS = 60, DT = 1 / TPS, BODY_Y = 1.0, PI = Math.PI;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const NONE: Input = { mx: 0, sx: 0, up: false, down: false, boost: false, turn: 0, look: 0, fire: false, swap: false };

// ---- the river ----
/** the tagged bumboat's trip: just upstream of the Anderson Bridge, up the river's centre line to Clarke Quay (about 220 m) */
export const BOAT_PATH: [number, number][] = [[-92, -63], [-130, -76], [-180, -82], [-230, -86], [-268, -100], [-296, -122]];
/** the carriers' beat: the same line, on past Clarke Quay towards the bend */
export const CARRIER_PATH: [number, number][] = [[-130, -76], [-180, -82], [-230, -86], [-268, -100], [-296, -122], [-320, -150]];
const lengths = (P: [number, number][]) => { const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); return L; };
const BOAT_L = lengths(BOAT_PATH), CARRIER_L = lengths(CARRIER_PATH);
/** a point s metres along a path, and the heading there (yaw: 0 is north, -z) */
export function along(P: [number, number][], L: number[], s: number): { x: number; z: number; yaw: number } {
  const t = Math.max(0, Math.min(L[L.length - 1], s)); let i = 1; while (i < L.length - 1 && L[i] < t) i++;
  const [ax, az] = P[i - 1], [bx, bz] = P[i], k = (t - L[i - 1]) / Math.max(1e-6, L[i] - L[i - 1]);
  return { x: ax + (bx - ax) * k, z: az + (bz - az) * k, yaw: Math.atan2(-(bx - ax), -(bz - az)) };
}
export const BOAT_TRIP = BOAT_L[BOAT_L.length - 1];
/** the Clarke Quay rooftop (lib/skyline-districts.ts): the coolers go back here */
export const QUAY_PAD = { id: 'clarke-quay', x: -264, y: 10, z: -134 };
/** where the Tug-locker sits, at Clarke Quay's bend, and its size: the hull runs HULL metres each way from the middle */
export const TUG = { x: -262, z: -98, hull: 9, hatchY: 5, hatchBack: 8.5 };

// ---- the numbers that change with help (docs/skyline-chapters.md, 'Chapter 2') ----
export const ESCORT = { on: { ring: 25, speed: 4 }, off: { ring: 15, speed: 5 } };
export const COOLER_NEAR = 22;
export const COOLERS = { on: { n: 4, fall: 3, drift: 0.8, col: { r: 9, below: 14, above: 6 }, catchR: 6.5 }, off: { n: 5, fall: 4.5, drift: 1.2, col: { r: 6, below: 9, above: 4 }, catchR: 4.5 } };
/** the carriers: how high and how fast they fly up the river */
export const CARRIER = { y: 16, on: 4, off: 5 };
export const RIDERS = { on: { n: 8, atOnce: 2, hp: 1 }, off: { n: 10, atOnce: 2, hp: 1 } };
/** the boss: hits to sink it, how fast it turns (rad/s), the arc's red warning (ticks), the gap between arcs (ticks), and
 *  how far round from dead astern (rad) the hatch still shows */
export const TUGBOSS = { on: { hp: 12, turn: 0.3, wind: 150, gap: 270, open: 1.15 }, off: { hp: 20, turn: 0.5, wind: 84, gap: 170, open: 1.0 }, arcR: 7, brace: 40, rise: 100, pause: 90, sink: 150 };

// ---- the state of a stage, per game ----
export interface Cooler { x: number; y: number; z: number; state: 'carried' | 'fall' | 'held' | 'splash'; t: number }
export interface RiverState {
  /** 2.1: how far along the trip the boat is, where it is, its heading, whether the hero is in the ring, honks */
  boat: { s: number; x: number; z: number; yaw: number; inside: boolean; honkT: number; bob: number };
  /** 2.2: coolers returned, the cooler in play (on its carrier, falling, held, or in the water), the carrier's id, the
   *  wait until the next carrier, and where it will come from */
  back: number; cooler: Cooler | null; carrier: number | null; wait: number; next: number; dir: number; carrierS: number;
  /** 2.3: riders sent and downed */
  sent: number; downed: number; seen: Set<number>; spawnT: number;
  /** 2.4: the Tug-locker */
  tug: { yaw: number; hp: number; max: number; phase: number; state: 'rise' | 'idle' | 'windup' | 'pause' | 'sink'; t: number; cd: number; tx: number; tz: number; hatch: number; clangT: number; exposed: boolean } | null;
}
const STATES = new WeakMap<ChapterGame, RiverState>();
const fresh = (): RiverState => ({
  boat: { s: 0, x: BOAT_PATH[0][0], z: BOAT_PATH[0][1], yaw: along(BOAT_PATH, BOAT_L, 0).yaw, inside: false, honkT: 0, bob: 0 },
  back: 0, cooler: null, carrier: null, wait: 60, next: 0, dir: 1, carrierS: 0,
  sent: 0, downed: 0, seen: new Set(), spawnT: 0, tug: null,
});
/** the chapter's state for a game (the drawer and the tests read it; it is made in begin, so absent before a stage starts) */
export const riverOf = (g: ChapterGame): RiverState | null => STATES.get(g) ?? null;
const st = (g: ChapterGame): RiverState => { let s = STATES.get(g); if (!s) { s = fresh(); STATES.set(g, s); } return s; };

const on = (g: ChapterGame) => g.assist;
export const escort = (g: ChapterGame) => (on(g) ? ESCORT.on : ESCORT.off);
export const coolers = (g: ChapterGame) => (on(g) ? COOLERS.on : COOLERS.off);
export const riders = (g: ChapterGame) => (on(g) ? RIDERS.on : RIDERS.off);
export const tugBoss = (g: ChapterGame) => (on(g) ? TUGBOSS.on : TUGBOSS.off);
const flat = (ax: number, az: number, bx: number, bz: number) => Math.hypot(ax - bx, az - bz);

// ---- 2.1 Bumboat escort ----
/** is the hero inside the gold ring round the boat (across, and not far over it) */
export function inRing(g: ChapterGame): boolean { const b = st(g).boat, h = g.hero; return flat(h.x, h.z, b.x, b.z) < escort(g).ring && h.y < 40; }
function tickEscort(g: ChapterGame, ev: Ev[]) {
  const S = st(g), b = S.boat, was = b.inside; b.inside = inRing(g); b.bob += DT;
  if (b.inside) { b.s = Math.min(BOAT_TRIP, b.s + escort(g).speed * DT); const p = along(BOAT_PATH, BOAT_L, b.s); b.x = p.x; b.z = p.z; b.yaw = p.yaw; }
  else if (b.s > 0 || g.stageT > 90) {
    // out of the ring: it stops and honks (a toast the first time, and again every few seconds while you stay out)
    if (was || b.honkT <= 0) { if (b.honkT <= 0) g.pop('Honk! The bumboat stops when you leave its gold ring', 'info'); b.honkT = 6 * TPS; }
  }
  if (b.honkT > 0) b.honkT--;
  g.meter('trip', 'Bumboat to Clarke Quay', Math.floor((b.s / BOAT_TRIP) * 100), 100, !b.inside, ev);
  if (b.s >= BOAT_TRIP) { g.pop('Bumboat delivered home. Return to sender!', 'info'); g.clear(ev); }
}

// ---- 2.2 Return to sender ----
/** is the hero where a falling cooler is caught: the catch sphere, or under it in its column of light */
export function underCooler(g: ChapterGame): boolean {
  const c = st(g).cooler, h = g.hero; if (!c || c.state !== 'fall') return false;
  const k = coolers(g), up = c.y - (h.y + BODY_Y);
  return Math.hypot(h.x - c.x, h.y + BODY_Y - c.y, h.z - c.z) < k.catchR || (flat(h.x, h.z, c.x, c.z) < k.col.r && up < k.col.below && up > -k.col.above);
}
function tickCoolers(g: ChapterGame, ev: Ev[]) {
  const S = st(g), k = coolers(g), h = g.hero, sp = on(g) ? CARRIER.on : CARRIER.off;
  // the next carrier comes up the river once the last cooler is back or in the water
  if (S.carrier === null && !S.cooler) {
    if (--S.wait <= 0) {
      const s = S.next, p = along(CARRIER_PATH, CARRIER_L, s), d = g.addDrone(p.x, CARRIER.y, p.z, { tag: 'carrier', hp: 1, state: 'move', face: p.yaw + PI });
      S.carrier = d.id; S.carrierS = s; S.dir = 1; S.cooler = { x: p.x, y: CARRIER.y - 0.9, z: p.z, state: 'carried', t: 0 }; ev.push({ k: 'drone' });
    }
  }
  const d = S.carrier === null ? null : g.drones.find((q) => q.id === S.carrier) ?? null, c = S.cooler;
  if (d) {
    d.t++;
    if (d.state === 'defeat') { if (c && c.state === 'carried') { c.state = 'fall'; c.t = 0; ev.push({ k: 'slip' }); } S.carrier = null; }
    else {
      if (d.state === 'hurt' && d.t >= 14) { d.state = 'move'; d.t = 0; }
      // up the river and back, a beat along its centre line
      S.carrierS += S.dir * sp * DT; if (S.carrierS >= CARRIER_L[CARRIER_L.length - 1] - 1) S.dir = -1; else if (S.carrierS <= 1) S.dir = 1;
      const p = along(CARRIER_PATH, CARRIER_L, S.carrierS); d.x = p.x; d.y = CARRIER.y + Math.sin(g.stageT / 40) * 0.4; d.z = p.z; d.face = S.dir > 0 ? p.yaw + PI : p.yaw;
      if (c) { c.x = d.x; c.y = d.y - 0.9; c.z = d.z; }
    }
  }
  g.drones = g.drones.filter((q) => q.state !== 'defeat' || q.t < 50); for (const q of g.drones) if (q.state === 'defeat' && q.id !== S.carrier) q.t++;
  if (c) {
    c.t++;
    if (c.state === 'fall') {
      // it drifts down slowly while she is still far off (a carrier blasted from across the river is fair play), and
      // falls at its own speed once she is within NEAR metres: the catch is the test, not the dash
      c.y -= (flat(h.x, h.z, c.x, c.z) > COOLER_NEAR ? k.drift : k.fall) * DT;
      if (underCooler(g) && h.state !== 'ko') { c.state = 'held'; c.t = 0; g.carrying = true; ev.push({ k: 'catch' }); }
      else if (c.y <= 0.4) { c.y = 0.4; c.state = 'splash'; c.t = 0; g.stats.misses++; ev.push({ k: 'splash' }); g.pop('Splash! Another carrier is coming up the river', 'info'); }
    } else if (c.state === 'held') {
      c.x = h.x; c.y = h.y + 0.6; c.z = h.z; if (!g.carrying) { c.state = 'fall'; c.t = 0; }
    } else if (c.state === 'splash' && c.t > 60) { S.cooler = null; S.wait = 90; S.next = nextSpot(g); }
  }
  g.meter('coolers', 'Coolers back', S.back, k.n, false, ev);
}
/** where the next carrier sets off: somewhere along the river below Clarke Quay */
const nextSpot = (g: ChapterGame) => 20 + g.rand() * 110;
function deliver(g: ChapterGame, p: Pad, ev: Ev[]) {
  const S = st(g); if (!g.carrying || p.id !== QUAY_PAD.id) return;
  g.carrying = false; S.cooler = null; S.back++; ev.push({ k: 'deliver', pad: p.id });
  g.meter('coolers', 'Coolers back', S.back, coolers(g).n, false, ev);
  if (S.back >= coolers(g).n) { g.pop('Every cooler is back at Clarke Quay!', 'info'); g.clear(ev); return; }
  if (S.back === 2) g.pop('Your delivery is running late. Sorry lah!', 'kaki');
  S.wait = 60; S.next = nextSpot(g);
}

// ---- 2.3 Rider rush ----
const live = (g: ChapterGame, tag: string) => g.drones.filter((d) => d.tag === tag && d.state !== 'defeat');
/** is a point outside the view ahead (more than about 50 degrees off where the hero faces): where the red pips point */
export function offView(g: ChapterGame, x: number, z: number): boolean {
  const h = g.hero, fx = -Math.sin(h.yaw), fz = -Math.cos(h.yaw), dx = x - h.x, dz = z - h.z, L = Math.hypot(dx, dz);
  return L > 3 && (dx * fx + dz * fz) / L < Math.cos(0.9);
}
function tickRiders(g: ChapterGame, ev: Ev[]) {
  const S = st(g), k = riders(g), h = g.hero;
  // a new rider every second or so while fewer than allowed are up: from behind the hero, where the screen doesn't show
  if (S.spawnT > 0) S.spawnT--;
  if (g.stageT > 60 && S.sent < k.n && live(g, 'rider').length < k.atOnce && S.spawnT <= 0) {
    const fx = -Math.sin(h.yaw), fz = -Math.cos(h.yaw), side = (g.rand() * 2 - 1) * 22;
    const x = h.x - fx * 36 + fz * side, z = h.z - fz * 36 - fx * side, y = Math.max(10, Math.min(40, h.y + 5));
    g.addDrone(x, y, z, { tag: 'rider', hp: k.hp, boss: true, state: 'move', face: Math.atan2(h.x - x, h.z - z) });
    S.sent++; S.spawnT = 70; ev.push({ k: 'drone' });
  }
  for (const d of g.drones) if (d.tag === 'rider') g.chase(d, ev);
  for (const d of g.drones) if (d.tag === 'rider' && d.state === 'defeat' && !S.seen.has(d.id)) { S.seen.add(d.id); S.downed++; }
  g.drones = g.drones.filter((d) => d.state !== 'defeat' || d.t < 50);
  g.meter('riders', 'Riders down', S.downed, k.n, false, ev);
  if (S.downed >= k.n) g.clear(ev);
}

// ---- 2.4 Boss: the Tug-locker ----
/** the tug's bow, as a unit vector on the ground (yaw 0 points north) */
export const bowOf = (yaw: number): [number, number] => [-Math.sin(yaw), -Math.cos(yaw)];
// drone and hatch positions are rounded to the millimetre: Linux and macOS trig can differ in the last bit, and the hit
// and miss events that carry them moved the chapters fingerprint on CI
const um = (v: number) => Math.round(v * 1e3) / 1e3;
/** where the hatch is: at the stern, over the deck */
export const hatchAt = (yaw: number): [number, number, number] => { const [bx, bz] = bowOf(yaw); return [um(TUG.x - bx * TUG.hatchBack), TUG.hatchY, um(TUG.z - bz * TUG.hatchBack)]; };
/** how far round the hero is from the tug's bow (0 dead ahead of it, ±π dead astern) */
export const roundFromBow = (g: ChapterGame, yaw: number) => { const h = g.hero; return wrap(Math.atan2(-(h.x - TUG.x), -(h.z - TUG.z)) - yaw); };
/** does the hatch face the hero: they are round behind the tug */
export const hatchShows = (g: ChapterGame, yaw: number) => Math.abs(roundFromBow(g, yaw)) > PI - tugBoss(g).open;
/** whether the hero stands in the red column of a water arc about to land */
export function inArc(g: ChapterGame): boolean { const t = st(g).tug; return !!t && t.state === 'windup' && flat(g.hero.x, g.hero.z, t.tx, t.tz) < TUGBOSS.arcR + 0.55; }
const TUG_SOLIDS: Shape[] = [
  { k: 'cap', a: [0, 1.6, 0], b: [0, 1.6, 0], r: 3.6 },
  { k: 'cap', a: [0, 6, 0], b: [0, 6, 0], r: 2.8 },
  { k: 'cyl', x: TUG.x, z: TUG.z, r: 2.6, y0: 0, y1: 9 },
];
function placeTug(yaw: number) {
  const [bx, bz] = bowOf(yaw), h = TUG.hull, a = TUG_SOLIDS[0] as Extract<Shape, { k: 'cap' }>, l = TUG_SOLIDS[1] as Extract<Shape, { k: 'cap' }>;
  a.a = [TUG.x + bx * h, 1.6, TUG.z + bz * h]; a.b = [TUG.x - bx * (h - 1), 1.6, TUG.z - bz * (h - 1)];
  // the locker stack, aft of the cab
  l.a = [TUG.x - bx * 1.5, 6, TUG.z - bz * 1.5]; l.b = [TUG.x - bx * 6, 6, TUG.z - bz * 6];
}
function beginTug(g: ChapterGame) {
  const S = st(g), k = tugBoss(g), h = g.hero, yaw = Math.atan2(-(h.x - TUG.x), -(h.z - TUG.z)); placeTug(yaw);
  const [x, y, z] = hatchAt(yaw), d = g.addDrone(x, y, z, { tag: 'hatch', hp: k.hp, state: 'idle', face: yaw + PI });
  S.tug = { yaw, hp: k.hp, max: k.hp, phase: 0, state: 'rise', t: 0, cd: 60, tx: 0, tz: 0, hatch: d.id, clangT: 0, exposed: false };
  g.meter('tug', 'Tug-locker', k.hp, k.hp, false);
  g.pop('Rider: me 😊 Now docking into: Tug-locker', 'kaki');
}
function tickTug(g: ChapterGame, ev: Ev[]) {
  const S = st(g), t = S.tug!, k = tugBoss(g), h = g.hero; t.t++; if (t.clangT > 0) t.clangT--;
  const d = g.drones.find((q) => q.id === t.hatch);
  if (t.state === 'sink') { if (d && d.state !== 'defeat') { d.state = 'defeat'; d.t = 0; } if (d) d.t++; if (t.t >= TUGBOSS.sink) g.clear(ev); return; }
  // it turns, slowly, to keep its bow (and so its hatch's back) to the hero
  const want = Math.atan2(-(h.x - TUG.x), -(h.z - TUG.z)), turn = wrap(want - t.yaw), maxT = k.turn * DT;
  // (it holds still to aim a water arc, and for a moment after: the hatch's chance, if you dodge the arc)
  if (t.state !== 'rise' && t.state !== 'windup' && !(t.state === 'idle' && t.t < TUGBOSS.brace)) t.yaw = wrap(t.yaw + Math.max(-maxT, Math.min(maxT, turn)));
  placeTug(t.yaw); t.exposed = hatchShows(g, t.yaw);
  if (d) {
    const [x, y, z] = hatchAt(t.yaw); d.x = x; d.y = y; d.z = z; d.face = t.yaw + PI; d.t++;
    if (d.state === 'hurt' && d.t >= 14) { d.state = 'idle'; d.t = 0; }
    // a blast that found the hatch from in front glances off the lockers (the hatch is round the back): nothing lost
    if (d.hp < t.hp) {
      if (t.exposed && t.state !== 'rise') {
        t.hp = Math.max(0, d.hp); g.meter('tug', 'Tug-locker', t.hp, t.max, t.hp <= t.max / 3, ev);
        if (t.hp <= 0) { t.state = 'sink'; t.t = 0; g.pop('Order failed. Kaki pops out of the cab!', 'kaki'); for (const q of g.drones) if (q.state !== 'defeat') { q.state = 'defeat'; q.t = 0; } return; }
        const ph = t.hp <= t.max / 3 ? 2 : t.hp <= (t.max * 2) / 3 ? 1 : 0;
        if (ph > t.phase) { t.phase = ph; t.state = 'pause'; t.t = 0; g.pop(ph === 1 ? 'Your delivery is running late. Sorry lah!' : 'Rerouting… rerouting… please hold!', 'kaki'); }
      } else {
        d.hp = t.hp; if (d.state === 'defeat') { d.state = 'idle'; d.t = 0; }
        if (t.clangT <= 0) { t.clangT = 3 * TPS; g.pop('Clang! The hatch is on its back: fly round behind the tug', 'info'); }
      }
    }
  }
  if (t.state === 'rise') { if (t.t >= TUGBOSS.rise) { t.state = 'idle'; t.t = 0; } return; }
  if (t.state === 'pause') { if (t.t >= TUGBOSS.pause) { t.state = 'idle'; t.t = 0; t.cd = k.gap / 2; } return; }
  if (t.state === 'idle') { if (--t.cd <= 0) { t.state = 'windup'; t.t = 0; t.tx = h.x; t.tz = h.z; ev.push({ k: 'windup', a: 'slam' }); } return; }
  // the water arc lands where the red column was: anyone still inside is hit (its strike reads as 'sweep': the page's hiss
  // of water; 'slam' makes the scene look for chapter 1's crane-mech)
  if (t.state === 'windup' && t.t >= k.wind) { ev.push({ k: 'strike', a: 'sweep' }); if (inArc(g)) g.hurtHero(ev); t.state = 'idle'; t.t = 0; t.cd = k.gap; }
}

// ---- the stages ----
const STAGES: StageSpec[] = [
  { id: 'river-1', name: 'Bumboat escort', idea: 'Stay near a moving thing',
    news: 'Kaki has tagged a bumboat for pickup, and it can\'t be grabbed while a Guardian flies beside it. Stay inside its gold ring all the way to Clarke Quay.',
    keys: 'Stay inside the gold ring · out of it, the boat stops and honks', beacon: [-100, 12, -68], start: [-100, 12, -68, PI / 2] },
  { id: 'river-2', name: 'Return to sender', idea: 'A blasted drone drops what it carries',
    news: 'Rider drones are carrying stolen coolers of satay up the river. Blast a carrier, catch the cooler as it falls, and land it on the Clarke Quay rooftop.',
    keys: 'J or click: blast the carrier · get under the cooler in its light · C over the rooftop: land', beacon: [-250, 16, -100], start: [-250, 16, -100, PI / 2] },
  { id: 'river-3', name: 'Rider rush', idea: 'Attackers that come from off screen',
    news: 'Kaki\'s riders are diving at the Guardians round the Clarke Quay canopies. A rider glows red, then dashes at where you were.',
    keys: 'Red pips at the edge: a rider off screen · turn (Q/E) to face it · J to blast', beacon: [-262, 18, -150], start: [-262, 18, -150, 0] },
  { id: 'river-4', name: 'Tug-locker', idea: 'The weak spot is on its back',
    news: 'Kaki has docked into a river tug stacked with parcel lockers. Its glowing hatch is at the stern: fly round behind it and blast. Red means move!',
    keys: 'Fly round behind the tug · blast the glowing hatch · a red column: fly sideways', beacon: [-226, 20, -84], start: [-226, 20, -84, PI / 2] },
];

const at = (x: number, y: number, z: number, label: string, kind: Goal['kind']): Goal => ({ x, y, z, label, kind });
const NOSOLIDS: Shape[] = [];
const rules: ChapterRules = {
  begin(g, n) {
    STATES.set(g, fresh()); const S = st(g);
    if (n === 0) { g.meter('trip', 'Bumboat to Clarke Quay', 0, 100); }
    if (n === 1) { S.next = 30; g.meter('coolers', 'Coolers back', 0, coolers(g).n); }
    if (n === 2) { S.spawnT = 0; g.meter('riders', 'Riders down', 0, riders(g).n); }
    if (n === 3) beginTug(g);
  },
  tick(g, n, ev) {
    if (n === 0) tickEscort(g, ev); else if (n === 1) tickCoolers(g, ev); else if (n === 2) tickRiders(g, ev); else tickTug(g, ev);
    // (hits and misses report these: see um; a blast's speed is rounded too, as its last step lands unrounded)
    for (const d of g.drones) { d.x = um(d.x); d.y = um(d.y); d.z = um(d.z); }
    for (const s of g.shots) { s.x = um(s.x); s.y = um(s.y); s.z = um(s.z); s.vx = um(s.vx); s.vy = um(s.vy); s.vz = um(s.vz); }
  },
  goal(g, n) {
    const S = st(g), h = g.hero;
    if (n === 0) {
      const b = S.boat;
      return at(b.x, 4, b.z, b.inside || (b.s === 0 && g.stageT <= 90) ? 'Stay inside the gold ring: escort the bumboat to Clarke Quay' : 'Honk! Fly back inside the gold ring round the bumboat', 'item');
    }
    if (n === 1) {
      const k = coolers(g), c = S.cooler;
      if (g.carrying) return at(QUAY_PAD.x, QUAY_PAD.y, QUAY_PAD.z, g.padUnder()?.id === QUAY_PAD.id ? 'Hold C to land on the Clarke Quay rooftop' : `Land the cooler on the Clarke Quay rooftop (${S.back + 1} of ${k.n})`, 'pad');
      if (c && c.state === 'fall') return at(c.x, c.y, c.z, 'Catch the cooler: get under it in its column of light!', 'worker');
      const d = S.carrier === null ? null : g.drones.find((q) => q.id === S.carrier);
      if (d && d.state !== 'defeat') return at(d.x, d.y, d.z, `Blast the carrier: J or click (cooler ${S.back + 1} of ${k.n})`, 'drone');
      const p = along(CARRIER_PATH, CARRIER_L, S.next);
      return at(p.x, CARRIER.y, p.z, c?.state === 'splash' ? 'Splash! Another carrier is coming up the river' : 'A carrier is coming up the river', 'drone');
    }
    if (n === 2) {
      const L = live(g, 'rider'); let best: Drone | null = null, bd = Infinity;
      for (const d of L) { const q = Math.hypot(d.x - h.x, d.y - h.y, d.z - h.z); if (q < bd) { bd = q; best = d; } }
      const left = riders(g).n - S.downed;
      if (!best) return at(h.x, h.y + 4, h.z, `More riders coming: watch the edges for red pips (${left} left)`, 'none');
      if (L.some((d) => offView(g, d.x, d.z))) return at(best.x, best.y, best.z, `Riders behind you: turn to face the red pips (${left} left)`, 'drone');
      return at(best.x, best.y, best.z, `Blast the riders: J or click (${left} left)`, 'drone');
    }
    const t = S.tug, [x, y, z] = t ? hatchAt(t.yaw) : [TUG.x, TUG.hatchY, TUG.z];
    if (!t) return at(x, y, z, 'The Tug-locker', 'boss');
    if (t.state === 'sink') return at(TUG.x, 6, TUG.z, 'The Tug-locker is sinking! Return to sender!', 'none');
    if (t.state === 'rise') return at(x, y, z, 'Kaki is docking into the Tug-locker!', 'boss');
    if (t.state === 'windup') { const inside = inArc(g); return at(x, y, z, inside ? 'Red column! You are in it: fly sideways (A or D)' : 'Red column: you are clear, stay out of it', 'boss'); }
    if (!t.exposed) return at(x, y, z, 'Fly round behind the tug: its glowing hatch is on its back', 'boss');
    return at(x, y, z, 'The hatch faces you! Blast it: J or click', 'boss');
  },
  landed(g, n, p, ev) { if (n === 1) deliver(g, p, ev); },
  solids(g, n) { return n === 3 && st(g).tug && st(g).tug!.state !== 'sink' ? TUG_SOLIDS : NOSOLIDS; },
  knockedOut(g, n) { return n === 3 ? 'The Tug-locker\'s water arcs knocked you out of the sky.' : n === 2 ? 'The riders knocked you out of the sky.' : 'Knocked out.'; },
  bot: (m, seed) => riverBot(m, seed),
};

// ---- the human-delay bot ----
// It sees the world `lag` ticks late (12 to 15, as makeBot in lib/skyline-ai.ts), aims with a wobble and uses only the
// keys a person has. Per stage it does what the goal line says: hover inside the ring, blast the carrier, get under the
// cooler and land it, turn to the riders, or circle the tug sideways (strafing, facing it) until the hatch shows.
// `dodge: false` (the reckless player) ignores the red columns.
function rngOf(seed: number) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
interface Seen { gx: number; gy: number; gz: number; kind: string; label: string; active: boolean; stage: number; ring: number; inside: boolean; cooler: Cooler['state'] | ''; wind: boolean; tx: number; tz: number; exposed: boolean; round: number; riderWind: boolean }
export function riverBot(m: Mind, seed: number): ChapterBot {
  const r = rngOf(seed * 31 + 7), past: Seen[] = []; let wob = 0, fireT = 0, stuck = 0, lastX = 0, lastZ = 0, climb = 0, lag = m.delay[0], side = 1;
  return (g) => {
    const h = g.hero, q = g.goal(), S = riverOf(g), t = S?.tug ?? null;
    past.push({ gx: q.x, gy: q.y, gz: q.z, kind: q.kind, label: q.label, active: g.active, stage: g.stage, ring: escort(g).ring, inside: !!S?.boat.inside, cooler: S?.cooler?.state ?? '',
      wind: t?.state === 'windup', tx: t?.tx ?? 0, tz: t?.tz ?? 0, exposed: !!t?.exposed, round: t ? roundFromBow(g, t.yaw) : 0,
      riderWind: g.drones.some((d) => d.tag === 'rider' && d.state === 'windup' && d.t > 20) });
    if (past.length > 40) past.shift();
    if (g.t % 30 === 0) lag = m.delay[0] + Math.floor(r() * (m.delay[1] - m.delay[0] + 1));
    const s = past[Math.max(0, past.length - 1 - lag)]; if (g.t % 45 === 0) wob = (r() * 2 - 1) * m.noise;
    const inp: Input = { ...NONE };
    if (h.state === 'stand') { inp.up = true; return inp; }
    if (h.state !== 'fly' && h.state !== 'switch') return inp;
    let tx = s.gx, ty = s.gy, tz = s.gz, near = 0, hold = false, aim = false;
    const fl = Math.hypot(tx - h.x, tz - h.z), act = s.active && g.active && s.stage === g.stage;
    if (act && s.stage === 0) { ty = 9; hold = fl < s.ring * 0.4; }
    if (act && s.stage === 1) {
      if (s.kind === 'pad') { ty = fl > 10 ? Math.max(s.gy + 8, Math.min(h.y, s.gy + 30)) : s.gy + 4; near = 1.5; }
      else if (s.kind === 'worker') { ty = s.gy - 3; near = 1.2; }
      else { aim = true; hold = fl < 22; }
    }
    if (act && s.stage === 2 && s.kind === 'drone') { aim = true; hold = fl < 25; }
    let face = Math.atan2(-(tx - h.x), -(tz - h.z));
    if (act && s.stage === 3) {
      // face the tug, hold a stand-off, and slide sideways round to its stern; once the hatch shows, hover and blast
      face = Math.atan2(-(TUG.x - h.x), -(TUG.z - h.z)); ty = 14; const d = Math.hypot(TUG.x - h.x, TUG.z - h.z), keep = g.assist ? 24 : 19;
      inp.mx = d > keep + 5 ? 1 : d < keep - 5 ? -1 : 0;
      if (!s.exposed) { inp.sx = Math.abs(s.round) < 0.2 ? side : s.round >= 0 ? 1 : -1; side = inp.sx; }
      if (m.dodge !== false && s.wind && Math.hypot(h.x - s.tx, h.z - s.tz) < TUGBOSS.arcR + 4) { inp.sx = s.round >= 0 ? 1 : -1; inp.mx = 0; }
      aim = s.exposed && !s.wind;
      if (s.exposed && s.wind && m.dodge === false) aim = true;
      hold = true;
    }
    const turn = wrap(face + wob - h.yaw); if (Math.abs(turn) > 0.08) inp.turn = turn > 0 ? -1 : 1;
    if (!(act && s.stage === 3)) {
      inp.mx = Math.abs(turn) < 0.7 && fl > near && !hold ? 1 : 0;
      if (m.boost && fl > 40 && Math.abs(turn) < 0.3) inp.boost = true;
    }
    if (act && s.stage === 2 && m.dodge !== false && s.riderWind) { inp.sx = side; if (g.t % 90 === 0) side = -side; }
    const dy = ty - (h.y + (s.kind === 'pad' ? 0 : BODY_Y)); if (dy > 1) inp.up = true; else if (dy < -1) inp.down = true;
    if (act && s.stage === 1 && s.kind === 'pad' && fl < 3.5) { inp.down = true; inp.up = false; inp.mx = 0; }
    if (g.t % 30 === 0) { const mv = Math.hypot(h.x - lastX, h.z - lastZ); stuck = (inp.mx || inp.sx) && mv < 2 ? stuck + 1 : 0; lastX = h.x; lastZ = h.z; if (stuck >= 2) climb = 50; }
    if (climb > 0) { climb--; inp.up = true; inp.down = false; }
    if (aim) {
      const fx = -Math.sin(h.yaw), fz = -Math.cos(h.yaw), ax = s.gx - h.x, az = s.gz - h.z, L = Math.hypot(ax, az);
      if (L < 80 && (ax * fx + az * fz) / Math.max(L, 1e-6) > 0.75 && ++fireT >= m.tap) { fireT = 0; inp.fire = true; }
    }
    return inp;
  };
}

export const CHAPTER: Chapter = {
  n: 2, id: 'river', district: 'river', name: 'Up the river', station: 'clarke-quay-mrt', ready: false,
  kaki: { open: 'Order placed! 12 × bumboat. Pickup: Singapore River.', done: 'Order failed.', next: 'Rerouting to: Chinatown.' },
  stages: STAGES,
  rules,
};
