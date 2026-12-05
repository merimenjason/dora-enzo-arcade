// Skyline Guardians, chapter 8: Lane colours (docs/skyline-chapters.md, 'Chapter 8'). Packet C-rochor owns this file.
// Kaki has ordered Haji Lane's walls repainted in SwarmCo orange. Four stages in Little India and Kampong Glam, one new idea
// each, by day:
//   8.1 Bunting lane: fly the length of Haji Lane through its hoops, under the weekend bunting (a low ceiling: touching it
//       bounces you back 3 m, with no harm);
//   8.2 Peekaboo sprayers: riders hide behind rooftop water tanks and peek out to spray the murals; blast each while it peeks;
//   8.3 Tekka lunch rush: riders raid Tekka Centre and the House of Tan Teng Niah, one side at a time; keep both meters from
//       filling for 100 s;
//   8.4 Boss, the spray-mech: over Kampong Glam Park, beside the Malay Heritage Centre and well away from the Sultan Mosque.
//       Its shield turns orange or lime, and only the matching hero's blasts get through: Tab to swap heroes.
// The rules run through the kit (lib/skyline-story-kit.ts) and keep their own state per game (rochorOf, read by the drawer
// in lib/skyline-chapter-rochor-scene.ts and by the tests). Value imports come only from the kit, so the few engine numbers
// used here are local copies (tests/skyline-ch-rochor.mjs checks they equal the engine's), and the bot is this file's own.
// It stays `ready: false` until packet I turns it on through LIVE. Pure numbers, no DOM.
import type { Drone, Ev, Goal, Input, Pad, Shape, Who } from './skyline-game.js';
import type { Mind } from './skyline-ai.js';
import type { ChapterGame } from './skyline-story.js';
import type { Chapter, ChapterBot, ChapterRules, StageSpec } from './skyline-story-kit.js';

// ---- engine numbers (copies: a chapter file imports values only from the kit) ----
export const TPS = 60, DT = 1 / TPS, BODY_Y = 1.0, BODY_R = 1.1, BLAST_SPEED = 70, BEAM_T = 22, BLAST_LIFE = 90;

type P3 = [number, number, number];
const PI = Math.PI;
const dist = (a: { x: number; y: number; z: number }, x: number, y: number, z: number) => Math.hypot(a.x - x, a.y - y, a.z - z);
const body = (g: ChapterGame) => ({ x: g.hero.x, y: g.hero.y + BODY_Y, z: g.hero.z });
const flat = (g: ChapterGame, x: number, z: number) => Math.hypot(g.hero.x - x, g.hero.z - z);
/** the yaw that faces from a to b (yaw 0 looks north, -z) */
const face = (ax: number, az: number, bx: number, bz: number) => Math.atan2(-(bx - ax), -(bz - az));
const H = (g: ChapterGame) => (g.assist ? 'on' : 'off') as 'on' | 'off';
/** positions are rounded to the millimetre: Math.sin, Math.cos and Math.hypot can differ in the last bit between CPUs (x86
 *  CI, arm64 Macs), and the chapters' fingerprint hashes events that carry them */
const q3 = (v: number) => Math.round(v * 1000) / 1000;

// ---- the places (lib/skyline-district-rochor.ts: Haji Lane runs x -84..-24 at z -358, 13 m between its 12 m rows) ----
/** the Sultan Mosque's footprint (the prayer hall and its minarets): scenery only. Nothing in this chapter fights at it or
 *  over it, and every set piece keeps at least MOSQUE_CLEAR from it */
export const MOSQUE = { x0: -25, x1: 5, z0: -432, z1: -408 }, MOSQUE_CLEAR = 30;
/** how far a point is from the mosque's footprint, flat */
export const fromMosque = (x: number, z: number) => Math.hypot(Math.max(MOSQUE.x0 - x, 0, x - MOSQUE.x1), Math.max(MOSQUE.z0 - z, 0, z - MOSQUE.z1));

// ---- 8.1 Bunting lane ----
/** the lane between the rows' fronts; the bunting is strung over x0..x1 at CEIL (help on, off) */
export const LANE = { x0: -82, x1: -28, z: -358, half: 6.5, roof: 12 };
export const CEIL = { on: 9, off: 8 } as const;
/** the bunting lines across the lane (drawn; the ceiling is all along it), and the lane's hoops, east to west, then the
 *  gold end hoop out on Victoria Street */
export const BUNTING_X = [-80, -73, -66, -59, -52, -45, -38, -31];
export const HOOPS: P3[] = [[-34, 4.5, -358], [-46, 4.5, -357], [-58, 4.5, -359], [-70, 4.5, -358], [-92, 5, -358]];
export const HOOP_R = { on: 4, off: 3 } as const;
/** touching the bunting puts you back this far (towards the lane's start) and this far under it */
export const BOUNCE = { back: 3, under: 2, over: 3.5 };

// ---- 8.2 Peekaboo sprayers: water tanks on the north row's roofs (y 12), the hero watching from over the south row ----
export const WATCH: P3 = [-55, 20, -341];
/** the tanks, [x, z]; help on uses the first six */
export const TANKS: [number, number][] = [[-77, -370], [-31, -371], [-65, -372], [-43, -369], [-54, -371], [-71, -373], [-37, -374], [-59, -368]];
export const TANK_TOP = 15.5;
/** where a rider peeks out: up over its tank's lane side */
export const peekAt = (i: number): P3 => [TANKS[i][0], TANK_TOP + 1.3, TANKS[i][1] + 1.6];
export const PEEK = {
  on: { riders: 6, rattle: 100, peek: 150, gap: 60 },
  off: { riders: 8, rattle: 72, peek: 90, gap: 45 },
};

// ---- 8.3 Tekka lunch rush: Tekka Centre's roof (y 10) and the House of Tan Teng Niah's (y 9) ----
export const SIDES = [
  { id: 'tekka', name: 'Tekka Centre', short: 'Tekka', x: -190, y: 10, z: -475, perch: [[-208, 11.6, -478], [-186, 11.6, -470], [-168, 11.6, -479]] as P3[] },
  { id: 'ttn', name: 'the House of Tan Teng Niah', short: 'Tan Teng Niah', x: -150, y: 9, z: -520, perch: [[-155, 10.6, -517], [-145, 10.6, -523], [-150, 10.6, -521]] as P3[] },
];
export const SURVIVE = 100;
export const RUSH = {
  on: { at: 2, fill: 40, every: 150, speed: 5, side: 25 * 60 },
  off: { at: 3, fill: 28, every: 120, speed: 5.5, side: 20 * 60 },
};
/** where the bot (and a sensible player) hangs between the two roofs */
export const RUSH_WATCH: P3 = [-170, 24, -497];

// ---- 8.4 the spray-mech, over Kampong Glam Park's north-west corner, beside the Malay Heritage Centre (x 18..42) ----
// (the park's east side is inside the haze line's 40 m: the map ends at x 55 up here, so the mech keeps west of x 14)
export const MECH = { x: 12, y: 24, z: -472, r: 5.6, h: 6 };
/** where a hero fights it from: west of it, facing east, so the mosque (south) is never behind it */
export const MECH_WATCH: P3 = [-14, 26, -476];
export const BOSS8 = {
  on: { hits: 15, phase: 5, gap: 240, warn: 150, strike: 40, col: 5, reel: 100 },
  off: { hits: 24, phase: 6, gap: 170, warn: 95, strike: 40, col: 5.5, reel: 80 },
};
/** the red column is aimed where the hero was, but never further than this from the mech, nor south of COL_Z1 (so it
 *  stays at least 30 m off the mosque) */
export const COL_REACH = 40, COL_Z1 = -462;
/** a hero this close to the mosque gets no fight: the shield turns every blast and the mech holds its spray */
export const MOSQUE_NEAR = 22;
const MECH_SOLID: Shape[] = [{ k: 'cyl', x: MECH.x, z: MECH.z, r: MECH.r, y0: MECH.y - MECH.h, y1: MECH.y + MECH.h }];
const NOSOLIDS: Shape[] = [];
const NOPADS: Pad[] = [];
/** the hero each colour belongs to, and its name in the lines */
export const COLOUR: Record<Who, string> = { dora: 'orange', enzo: 'lime' };
export const HERO: Record<Who, string> = { dora: 'Dora', enzo: 'Enzo' };
const other = (w: Who): Who => (w === 'dora' ? 'enzo' : 'dora');

// ---- the chapter's state, per game (rebuilt by begin) ----
export interface Mech8 {
  drone: number; col: Who; hits: number; max: number; phaseHits: number;
  /** the red column's clock (idle, warn, strike), and how long it still reels after a run of hits (its shield turning) */
  state: 'idle' | 'warn' | 'strike' | 'down'; t: number; reel: number; tx: number; tz: number; y: number;
  /** blasts that glanced off the shield (the drawer sparks them), and when the last toast about it was */
  glance: { x: number; y: number; z: number; t: number }[]; toastAt: number;
}
export interface Rochor {
  stage: number;
  // 8.1
  hoop: number; bumpT: number;
  // 8.2
  riders: { i: number; down: boolean }[]; cur: number; phase: 'gap' | 'rattle' | 'peek'; pt: number; peeker: number | null; downed: number; turn: number;
  // 8.3
  fill: [number, number]; busy: 0 | 1; spawnT: number; perch: (number | null)[][];
  // 8.4
  mech: Mech8 | null; end: number;
  /** who fired each of the hero's blasts and rockets now in the air (by id): the drawer colours them, the shield reads them */
  blast: Map<number, Who>;
}
const STATE = new WeakMap<ChapterGame, Rochor>();
const fresh = (n: number): Rochor => ({ stage: n, hoop: 0, bumpT: 0, riders: [], cur: 0, phase: 'gap', pt: 0, peeker: null, downed: 0, turn: 0, fill: [0, 0], busy: 0, spawnT: 0, perch: [[], []], mech: null, end: 0, blast: new Map() });
/** the chapter's state for a game (the drawer and the tests read it) */
export function rochorOf(g: ChapterGame): Rochor { let s = STATE.get(g); if (!s) { s = fresh(g.stage); STATE.set(g, s); } return s; }

/** the hero's body is in Haji Lane, between its rows and under their roofs */
export const inLane = (x: number, z: number) => x > LANE.x0 - 2 && x < LANE.x1 + 2 && Math.abs(z - LANE.z) < LANE.half;
/** the shield's colour line, and its chip: "Lime shield · Tab: Enzo" */
export const chipOf = (m: Mech8, who: Who) => (m.col === who ? `${COLOUR[m.col][0].toUpperCase()}${COLOUR[m.col].slice(1)} shield · ${HERO[who]} gets through` : `${COLOUR[m.col][0].toUpperCase()}${COLOUR[m.col].slice(1)} shield · Tab: ${HERO[m.col]}`);

// ---- the stages ----
const STAGES8: StageSpec[] = [
  { id: 'rochor-1', name: 'Bunting lane', idea: 'A low ceiling: stay under the bunting',
    news: 'Haji Lane\'s bunting is up for the weekend, and Kaki\'s spray cans are at the far end. Fly the length of the lane through its hoops, under the bunting: touch it and it bounces you back.',
    keys: 'Fly through the hoops · keep low: C down · WASD fly · Q/E turn',
    beacon: [-16, 7, -358], start: [-16, 5, -358, PI / 2], sky: 'day' },
  { id: 'rochor-2', name: 'Peekaboo sprayers', idea: 'Targets that hide: wait for one to peek out',
    news: 'Kaki\'s riders hide behind the water tanks on Haji Lane\'s roofs and peek out to spray the murals. A tank that rattles has a rider about to pop up: blast it while it peeks.',
    keys: 'Watch the rattling tank · J or click: blast it as it peeks out',
    beacon: [-55, 20, -336], start: [WATCH[0], WATCH[1], WATCH[2], 0], sky: 'day' },
  { id: 'rochor-3', name: 'Tekka lunch rush', idea: 'Two places to guard at once',
    news: 'Riders are raiding Tekka Centre and the House of Tan Teng Niah for lunch, one side at a time. Blast them off both roofs and keep both meters from filling until the rush is over: 100 seconds.',
    keys: 'J or click: blast · the flashing meter is the side under attack',
    beacon: [RUSH_WATCH[0], RUSH_WATCH[1], RUSH_WATCH[2] - 6], start: [RUSH_WATCH[0], RUSH_WATCH[1], RUSH_WATCH[2], face(RUSH_WATCH[0], RUSH_WATCH[2], SIDES[0].x, SIDES[0].z)], sky: 'day' },
  { id: 'rochor-4', name: 'The spray-mech', idea: 'Swap heroes to match its colour (Tab)',
    news: 'Kaki\'s spray-mech hovers over Kampong Glam Park. Its shield turns orange or lime, and only the matching blasts get through: Dora\'s are orange, Enzo\'s are lime. Press Tab to swap heroes.',
    keys: 'Tab: swap to the hero whose colour the shield shows · J or click: blast · red column: fly sideways (A or D)',
    beacon: [MECH_WATCH[0] - 9, MECH_WATCH[1], MECH_WATCH[2]], start: [MECH_WATCH[0], MECH_WATCH[1], MECH_WATCH[2], -PI / 2], sky: 'day' },
];

function begin(g: ChapterGame, n: number) {
  const s = fresh(n); STATE.set(g, s); const h = H(g);
  if (n === 0) g.meter('hoops', 'Hoops', 0, HOOPS.length);
  if (n === 1) { s.riders = TANKS.slice(0, PEEK[h].riders).map((_, i) => ({ i, down: false })); s.pt = 50; g.meter('riders', 'Sprayers stopped', 0, s.riders.length); }
  if (n === 2) {
    s.perch = SIDES.map((x) => x.perch.map(() => null)); s.spawnT = 60;
    g.meter('tekka', 'Tekka Centre', 0, 100, true); g.meter('ttn', 'Tan Teng Niah', 0, 100); g.meter('lunch', 'Lunch rush', 0, SURVIVE);
  }
  if (n === 3) {
    const B = BOSS8[h], col = other(g.who), d = g.addDrone(MECH.x, MECH.y, MECH.z, { tag: 'mech', hp: 99, boss: false, face: PI });
    // it starts in the other hero's colour, so the first thing it asks is a swap
    s.mech = { drone: d.id, col, hits: 0, max: B.hits, phaseHits: 0, state: 'idle', t: 0, reel: 0, tx: MECH.x, tz: MECH.z, y: MECH.y, glance: [], toastAt: -999 };
    g.meter('mech', 'Spray-mech', B.hits, B.hits); g.meter('tab', chipOf(s.mech, g.who), B.phase, B.phase, true);
    g.pop('Order update: your rider is docking into the spray-mech', 'kaki');
  }
}

function tick(g: ChapterGame, n: number, ev: Ev[]) {
  play(g, n, ev); const s = rochorOf(g);
  // round what moves to the millimetre (see q3): the chapter's drones, and the hero's blasts and rockets, whose 'miss' and
  // 'hit' events carry where they are
  for (const d of g.drones) { d.x = q3(d.x); d.y = q3(d.y); d.z = q3(d.z); }
  for (const p of g.shots) { p.x = q3(p.x); p.y = q3(p.y); p.z = q3(p.z); p.vx = q3(p.vx); p.vy = q3(p.vy); p.vz = q3(p.vz); }
  for (const p of g.rockets) { p.x = q3(p.x); p.y = q3(p.y); p.z = q3(p.z); p.vx = q3(p.vx); p.vy = q3(p.vy); p.vz = q3(p.vz); }
  if (s.mech) s.mech.y = q3(s.mech.y);
  // a blast fired into a tank this very step ends before the rounding above, at a spot taken from the hero (whose flight
  // differs in the last bit between x86 and ARM): round where this step's misses say they ended
  for (const e of ev) if (e.k === 'miss') { e.x = q3(e.x); e.y = q3(e.y); e.z = q3(e.z); }
}
/** the chapter's drones get no ticking from the engine: their clock, getting over a hit, and clearing away once downed */
function tickDrones(g: ChapterGame) {
  for (const d of g.drones) { d.t++; if (d.state === 'hurt' && d.t >= 14) { d.state = d.prev === 'hurt' || d.prev === 'defeat' ? 'idle' : d.prev; d.t = 0; } }
  g.drones = g.drones.filter((d) => d.state !== 'defeat' || d.t < 50);
}
function play(g: ChapterGame, n: number, ev: Ev[]) {
  const s = rochorOf(g), h = H(g); tickDrones(g);
  if (n === 0) { bunting(g, s, ev); return; }
  if (n === 1) { peekaboo(g, s, ev); return; }
  if (n === 2) { rush(g, s, ev); return; }
  mech(g, s, ev);
  void h;
}

/** 8.1: the hoops in order, and the bunting's bounce */
function bunting(g: ChapterGame, s: Rochor, ev: Ev[]) {
  const b = body(g), hero = g.hero, h = H(g), ceil = CEIL[h];
  if (s.bumpT > 0) s.bumpT--;
  if (inLane(b.x, b.z) && b.y < LANE.roof && b.y + BODY_R * 0.6 > ceil && b.y - BODY_R * 0.6 < ceil + 0.8 && (hero.state === 'fly' || hero.state === 'switch')) {
    const above = b.y > ceil + 0.4;
    if (s.bumpT === 0) {
      // bounced back 3 m towards where the lane starts (its east end), and under the bunting (or over it, from above)
      hero.x = Math.min(LANE.x1 + 3, hero.x + BOUNCE.back); hero.y = above ? ceil + BOUNCE.over - BODY_Y : ceil - BOUNCE.under - BODY_Y;
      s.bumpT = 30; ev.push({ k: 'bump' });
    } else hero.y = above ? ceil + BODY_R * 0.6 + 0.8 - BODY_Y : ceil - BODY_R * 0.6 - BODY_Y; // still pressing into it: held off it
  }
  const k = HOOPS[s.hoop]; if (!k) return;
  if (dist(b, k[0], k[1], k[2]) < HOOP_R[h]) {
    s.hoop++; ev.push({ k: 'hoop', n: s.hoop, of: HOOPS.length }); g.meter('hoops', 'Hoops', s.hoop, HOOPS.length, false, ev);
    if (s.hoop >= HOOPS.length) g.clear(ev);
  }
}

/** 8.2: one rider at a time rattles its tank, peeks out (only then can it be hit), and ducks again */
function peekaboo(g: ChapterGame, s: Rochor, ev: Ev[]) {
  const P = PEEK[H(g)], left = s.riders.filter((r) => !r.down);
  if (s.phase === 'gap') {
    if (--s.pt > 0 || !left.length) return;
    // the next rider still up, in turn
    s.cur = left[s.turn % left.length].i; s.turn++; s.phase = 'rattle'; s.pt = P.rattle; ev.push({ k: 'windup', a: 'sweep' }); return;
  }
  if (s.phase === 'rattle') {
    if (--s.pt > 0) return;
    const [x, y, z] = peekAt(s.cur), d = g.addDrone(x, y, z, { tag: 'sprayer', hp: 1, face: face(x, z, g.hero.x, g.hero.z) });
    s.peeker = d.id; s.phase = 'peek'; s.pt = P.peek; ev.push({ k: 'strike', a: 'sweep' }); return;
  }
  const d = s.peeker === null ? undefined : g.drones.find((q) => q.id === s.peeker);
  if (!d || d.state === 'defeat') {
    // blasted while it peeked
    const r = s.riders.find((q) => q.i === s.cur); if (r) r.down = true; s.downed++; s.peeker = null; s.phase = 'gap'; s.pt = P.gap;
    g.meter('riders', 'Sprayers stopped', s.downed, s.riders.length, false, ev);
    if (s.downed >= s.riders.length) g.clear(ev);
    return;
  }
  d.face = face(d.x, d.z, g.hero.x, g.hero.z);
  if (--s.pt <= 0) { g.drones = g.drones.filter((q) => q !== d); s.peeker = null; s.phase = 'gap'; s.pt = P.gap; }
}

/** 8.3: riders fly in to the busy side's roof and fill its meter while perched; the busy side switches */
function rush(g: ChapterGame, s: Rochor, ev: Ev[]) {
  const R = RUSH[H(g)], live = g.drones.filter((d) => d.tag === 'luncher' && d.state !== 'defeat');
  if (g.stageT > 0 && g.stageT % R.side === 0) { s.busy = s.busy ? 0 : 1; g.pop(`The riders are heading for ${SIDES[s.busy].name}!`, 'info'); }
  if (--s.spawnT <= 0 && live.length < R.at) {
    const free = s.perch[s.busy].map((v, i) => (v === null ? i : -1)).filter((i) => i >= 0);
    if (free.length) {
      const i = free[Math.floor(g.rand() * free.length)], [px, py, pz] = SIDES[s.busy].perch[i], a = PI * (0.5 + g.rand());
      const d = g.addDrone(px + Math.cos(a) * 30, py + 16 + g.rand() * 6, pz + Math.sin(a) * 30, { tag: 'luncher', hp: 1, state: 'move', ex: px, ey: py, ez: pz });
      s.perch[s.busy][i] = d.id; s.spawnT = R.every;
    }
  }
  const perched = [0, 0];
  for (const d of live) {
    if (d.state === 'hurt') continue;
    if (d.state === 'move') {
      const dx = d.ex - d.x, dy = d.ey - d.y, dz = d.ez - d.z, L = Math.hypot(dx, dy, dz), sp = R.speed * DT; d.face = Math.atan2(dx, dz);
      if (L <= sp) { d.x = d.ex; d.y = d.ey; d.z = d.ez; d.state = 'attack'; d.t = 0; } else { d.x += (dx / L) * sp; d.y += (dy / L) * sp; d.z += (dz / L) * sp; }
    }
    if (d.state === 'attack') { const side = s.perch[0].includes(d.id) ? 0 : 1; perched[side]++; }
  }
  // a downed rider frees its perch
  for (const side of s.perch) for (let i = 0; i < side.length; i++) { const id = side[i]; if (id !== null && !g.drones.some((d) => d.id === id && d.state !== 'defeat')) side[i] = null; }
  for (const k of [0, 1] as const) s.fill[k] = Math.min(1, s.fill[k] + (perched[k] * DT) / R.fill);
  const pct = s.fill.map((f) => Math.floor(f * 100)), secs = Math.min(SURVIVE, Math.floor(g.stageT / TPS));
  g.meter('tekka', 'Tekka Centre', pct[0], 100, s.busy === 0 || pct[0] >= 70, ev); g.meter('ttn', 'Tan Teng Niah', pct[1], 100, s.busy === 1 || pct[1] >= 70, ev);
  g.meter('lunch', 'Lunch rush', secs, SURVIVE, false, ev);
  const lost = s.fill.findIndex((f) => f >= 1);
  if (lost >= 0) { g.fail(`The riders cleaned out ${SIDES[lost].name}! Try again`, ev); return; }
  if (g.stageT >= SURVIVE * TPS) g.clear(ev);
}

/** 8.4: the spray-mech. Its shield shows one hero's colour; that hero's blasts (and only theirs) get through. The colour
 *  flips after each run of hits, so the fight takes several swaps (and a player who never swaps never scores) */
function mech(g: ChapterGame, s: Rochor, ev: Ev[]) {
  const m = s.mech!, B = BOSS8[H(g)], d = g.drones.find((q) => q.id === m.drone);
  // who fired each blast and rocket in the air: seen the tick it is fired, so the hero who fired it
  const was = s.blast; s.blast = new Map();
  for (const p of g.shots) s.blast.set(p.id, was.get(p.id) ?? g.who);
  for (const p of g.rockets) s.blast.set(p.id, was.get(p.id) ?? g.who);
  m.glance = m.glance.filter((q) => ++q.t < 20);
  if (s.end > 0 || !d) { if (++s.end >= 150) g.clear(ev); return; }
  // the mech bobs over the park; its weak spot (the drone) rides in its middle, and nothing else moves it
  m.y = MECH.y + Math.sin(g.stageT * 0.03) * 0.6; d.x = MECH.x; d.y = m.y; d.z = MECH.z; d.face = face(MECH.x, MECH.z, g.hero.x, g.hero.z);
  if (g.tow && g.tow.k === 'drone' && g.tow.id === d.id) g.tow = null;
  d.stun = 0; if (d.state === 'hurt') { d.state = 'idle'; d.t = 0; } if (d.state === 'defeat') { d.state = 'idle'; d.t = 0; }
  const near = fromMosque(g.hero.x, g.hero.z) < MOSQUE_NEAR, open = m.reel === 0 && !near, match = open && g.who === m.col;
  // what got through since last tick: the hero's own-colour blasts that reached it (every other blast was turned away
  // before it could, below), and a charged beam fired this tick in the right colour
  if (m.reel > 0) m.reel--;
  let lost = 99 - d.hp; d.hp = 99; let got = 0;
  const beam = g.beam === BEAM_T && g.beamHits.includes(d.id);
  if (beam) { lost -= 5; if (match) got += 2; else glance(g, m, d.x, d.y + 2, d.z, ev); }
  got += Math.max(0, lost);
  // turn away any blast or rocket about to reach it in the wrong colour (or while it reels, or from over the mosque)
  // (a blast moves 1.2 m a tick and strikes from within 2.8 m, so anything inside 3.6 m now would strike next tick)
  const turned = (p: { id: number; x: number; y: number; z: number }) => {
    if (dist(p, d.x, d.y, d.z) > 3.6 || (open && s.blast.get(p.id) === m.col)) return false;
    glance(g, m, p.x, p.y, p.z, ev); return true;
  };
  g.shots = g.shots.filter((p) => !turned(p)); g.rockets = g.rockets.filter((p) => !turned(p));
  if (got > 0 && m.reel === 0) {
    got = Math.min(got, B.phase - m.phaseHits, m.max - m.hits); m.hits += got; m.phaseHits += got;
    if (m.hits >= m.max) ev.push({ k: 'hit', x: q3(d.x), y: q3(d.y), z: q3(d.z), kill: true, boss: true });
    g.meter('mech', 'Spray-mech', m.max - m.hits, m.max, m.max - m.hits <= 3, ev);
    if (m.hits >= m.max) {
      m.state = 'down'; d.state = 'defeat'; d.t = 0; s.end = 1; g.meter('tab', '', null, 1, false, ev);
      g.pop('Delivery problem: paint everywhere!', 'kaki'); return;
    }
    // a run of hits: it reels, and its shield flips to the other colour
    if (m.phaseHits >= B.phase) { m.phaseHits = 0; m.reel = B.reel; flip(m, ev); g.pop(`Order update: repainting in ${COLOUR[m.col]}`, 'kaki'); }
  }
  g.meter('tab', chipOf(m, g.who), B.phase - m.phaseHits, B.phase, g.who !== m.col, ev);
  // the red column: aimed where the hero is (kept over the park), a warning, then the spray
  m.t++;
  if (m.state === 'idle') {
    if (m.t >= B.gap && !near && g.hero.state !== 'ko') {
      let tx = g.hero.x, tz = g.hero.z; const dx = tx - MECH.x, dz = tz - MECH.z, L = Math.hypot(dx, dz);
      if (L > COL_REACH) { tx = MECH.x + (dx / L) * COL_REACH; tz = MECH.z + (dz / L) * COL_REACH; }
      tz = Math.min(COL_Z1, tz); m.tx = q3(tx); m.tz = q3(tz); m.state = 'warn'; m.t = 0; ev.push({ k: 'windup', a: 'sweep' });
    }
    return;
  }
  if (m.state === 'warn') { if (m.t >= B.warn) { m.state = 'strike'; m.t = 0; ev.push({ k: 'strike', a: 'sweep' }); } return; }
  if (m.state === 'strike') {
    if (inColumn(g, m)) g.hurtHero(ev);
    if (m.t >= B.strike) { m.state = 'idle'; m.t = 0; }
  }
}
function flip(m: Mech8, ev: Ev[]) { m.col = other(m.col); ev.push({ k: 'windup', a: 'launch' }); }
function glance(g: ChapterGame, m: Mech8, x: number, y: number, z: number, ev: Ev[]) {
  // (no position on the event: the page reads a positioned 'armor' as Free Flight's "that shell needs rockets"; the
  // drawer sparks the glance itself)
  m.glance.push({ x: q3(x), y: q3(y), z: q3(z), t: 0 }); ev.push({ k: 'armor' });
  if (g.stageT - m.toastAt > 4 * TPS) {
    m.toastAt = g.stageT;
    const near = fromMosque(g.hero.x, g.hero.z) < MOSQUE_NEAR;
    g.pop(near ? 'Not over the Sultan Mosque! Fly back over Kampong Glam Park' : m.reel > 0 ? 'It is changing colour: watch the shield' : `Clang! ${COLOUR[m.col][0].toUpperCase()}${COLOUR[m.col].slice(1)} shield: only ${HERO[m.col]}'s blasts get through (Tab)`, 'info');
  }
}
/** is the hero in the red column (its radius plus the body's) */
export const inColumn = (g: ChapterGame, m: Mech8, more = 0) => Math.hypot(g.hero.x - m.tx, g.hero.z - m.tz) < BOSS8[H(g)].col + BODY_R + more && g.hero.y < 60;

function goal(g: ChapterGame, n: number): Goal {
  const s = rochorOf(g), at = (p: P3 | number[], label: string, kind: Goal['kind']): Goal => ({ x: p[0], y: p[1], z: p[2], label, kind });
  if (n === 0) {
    const k = HOOPS[s.hoop]; if (!k) return at([g.hero.x, g.hero.y, g.hero.z], 'Through the lane!', 'none');
    const b = body(g), ceil = CEIL[H(g)];
    if (inLane(b.x, b.z) && b.y > ceil - 2.2 && b.y < LANE.roof) return at(k, 'Stay under the bunting: keep low (C)', 'ring');
    if (s.hoop === HOOPS.length - 1) return at(k, 'Out through the gold end hoop on Victoria Street!', 'ring');
    return at(k, `Fly through the hoops down Haji Lane, under the bunting (hoop ${s.hoop + 1} of ${HOOPS.length})`, 'ring');
  }
  if (n === 1) {
    const N = s.riders.length, c = `${s.downed} of ${N}`;
    if (flat(g, WATCH[0], WATCH[2]) > 30) return at(WATCH, `Fly up over Haji Lane's rooftops (${c} stopped)`, 'ring');
    const [tx, tz] = TANKS[s.cur] ?? TANKS[0];
    if (s.phase === 'peek') { const d = g.drones.find((q) => q.id === s.peeker); if (d) return at([d.x, d.y, d.z], `It's peeking out! Blast it now: J or click (${c})`, 'drone'); }
    if (s.phase === 'rattle') return at([tx, TANK_TOP, tz], `That tank is rattling: wait for it to peek out (${c})`, 'drone');
    return at([tx, TANK_TOP, tz], `Watch the water tanks: a sprayer will peek out (${c})`, 'drone');
  }
  if (n === 2) {
    const ds = g.drones.filter((d) => d.tag === 'luncher' && d.state !== 'defeat'), perched = ds.filter((d) => d.state === 'attack' || (d.state === 'hurt' && d.prev === 'attack')), pool = perched.length ? perched : ds;
    const left = Math.max(0, SURVIVE - Math.floor(g.stageT / TPS)), side = SIDES[s.busy];
    let best: Drone | null = null, bd = Infinity; for (const d of pool) { const q = dist(body(g), d.x, d.y, d.z); if (q < bd) { bd = q; best = d; } }
    if (best) { const on = SIDES[s.perch[0].includes(best.id) ? 0 : 1]; return at([best.x, best.y, best.z], perched.length ? `Blast the rider off ${on.short}'s roof: J or click (${left} s of lunch rush left)` : `A rider is heading for ${on.short}: blast it before it lands (${left} s left)`, 'drone'); }
    return at([side.x, side.y + 3, side.z], `Guard ${side.short}: more riders coming (${left} s left)`, 'drone');
  }
  const m = s.mech; if (!m) return at([g.hero.x, g.hero.y, g.hero.z], '', 'none');
  const top: P3 = [MECH.x, m.y, MECH.z];
  if (s.end > 0) return at(top, 'The spray-mech is going down! Kaki is popping out…', 'none');
  if (fromMosque(g.hero.x, g.hero.z) < MOSQUE_NEAR) return at(MECH_WATCH, 'Not over the Sultan Mosque: fly back over Kampong Glam Park', 'ring');
  if (m.state === 'warn' || m.state === 'strike') { const inside = inColumn(g, m, 1); if (inside) return at([m.tx, g.hero.y + BODY_Y, m.tz], 'Red column! You are in it: fly sideways (A or D)', 'boss'); }
  if (m.reel > 0) return at(top, 'It reels! Its shield is changing colour: watch it', 'boss');
  if (g.who !== m.col) return at(top, `${COLOUR[m.col][0].toUpperCase()}${COLOUR[m.col].slice(1)} shield: swap to ${HERO[m.col]} (Tab)`, 'boss');
  return at(top, `${COLOUR[m.col][0].toUpperCase()}${COLOUR[m.col].slice(1)} shield: ${HERO[m.col]}'s blasts get through! J or click (${m.max - m.hits} left)`, 'boss');
}

// ---- the bot: a person's reaction time, a wobble, keys only (as makeBot in lib/skyline-ai.ts, which a chapter can't import) ----
function rng(seed: number) { let x = (seed >>> 0) || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; }
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const NO: Input = { mx: 0, sx: 0, up: false, down: false, boost: false, turn: 0, look: 0, fire: false, swap: false };
/** what the screen shows that a player reacts to, each tick */
export interface Cue8 { aim: P3 | null; shoot: boolean; swap: boolean; red: P3 | null; ceil: number | null }
export function cues(g: ChapterGame): Cue8 {
  const s = rochorOf(g), none: Cue8 = { aim: null, shoot: false, swap: false, red: null, ceil: null };
  if (!g.active || g.won) return none;
  if (g.stage === 0) return { ...none, ceil: CEIL[H(g)] };
  if (g.stage === 1) { const q = g.goal(); return { ...none, aim: q.kind === 'drone' ? [q.x, q.y, q.z] : null, shoot: s.phase === 'peek' }; }
  if (g.stage === 2) { const q = g.goal(), any = g.drones.some((d) => d.tag === 'luncher' && d.state !== 'defeat'); return { ...none, aim: [q.x, q.y, q.z], shoot: any }; }
  const m = s.mech; if (!m || s.end > 0) return none;
  return { aim: [MECH.x, m.y, MECH.z], shoot: m.reel === 0 && g.who === m.col, swap: m.reel === 0 && g.who !== m.col, red: m.state === 'warn' || m.state === 'strike' ? [m.tx, 0, m.tz] : null, ceil: null };
}
interface Seen8 extends Cue8 { gx: number; gy: number; gz: number; kind: Goal['kind']; active: boolean; stage: number }
export function rochorBot(m: Mind, seed: number): ChapterBot {
  const r = rng(seed * 37 + 5), past: Seen8[] = []; let wob = 0, lag = m.delay[0], tap = 0, stuck = 0, lx = 0, lz = 0, climb = 0, swapT = 0, side = 1, sideT = 0;
  return (g) => {
    const h = g.hero, q = g.goal(), c = cues(g);
    past.push({ gx: q.x, gy: q.y, gz: q.z, kind: q.kind, active: g.active, stage: g.stage, ...c }); if (past.length > 40) past.shift();
    if (g.t % 30 === 0) lag = m.delay[0] + Math.floor(r() * (m.delay[1] - m.delay[0] + 1));
    if (g.t % 45 === 0) wob = (r() * 2 - 1) * m.noise;
    const s = past[Math.max(0, past.length - 1 - lag)], inp: Input = { ...NO };
    if (h.state === 'stand') { inp.up = true; return inp; }
    if (h.state !== 'fly' && h.state !== 'switch' && h.state !== 'hurt') return inp;
    // where to be, and what to face
    let tx = s.gx, ty = s.gy, tz = s.gz, near = 0.6, aim: P3 | null = null;
    if (s.active && s.stage === 0 && s.ceil !== null) ty = Math.min(s.gy, s.ceil - 2.6);
    if (s.active && s.stage === 1 && s.kind !== 'ring') { [tx, ty, tz] = WATCH; near = 2.5; aim = s.aim; }
    if (s.active && s.stage === 2) {
      // hang between the two roofs, leaning towards the rider being chased
      const a = s.aim ?? RUSH_WATCH, dx = a[0] - RUSH_WATCH[0], dz = a[2] - RUSH_WATCH[2], L = Math.hypot(dx, dz) || 1, k = Math.max(0, L - 22) / L;
      tx = RUSH_WATCH[0] + dx * k; tz = RUSH_WATCH[2] + dz * k; ty = RUSH_WATCH[1]; near = 3; aim = s.aim;
    }
    if (s.active && s.stage === 3 && s.kind !== 'ring') { [tx, ty, tz] = MECH_WATCH; near = 3; aim = s.aim; }
    const fl = Math.hypot(tx - h.x, tz - h.z), go = fl > near;
    const lookAt = aim && (!go || fl < 12) ? aim : null;
    const want = lookAt ? Math.atan2(-(lookAt[0] - h.x), -(lookAt[2] - h.z)) : Math.atan2(-(tx - h.x), -(tz - h.z)), turn = wrap(want + wob - h.yaw);
    if (Math.abs(turn) > 0.08 && (fl > 1 || lookAt)) inp.turn = turn > 0 ? -1 : 1;
    if (go) {
      if (lookAt) { const fx = -Math.sin(h.yaw), fz = -Math.cos(h.yaw), rx = Math.cos(h.yaw), rz = -Math.sin(h.yaw), dx = tx - h.x, dz = tz - h.z; inp.mx = Math.sign(Math.round(((dx * fx + dz * fz) / Math.max(fl, 1)) * 2)); inp.sx = Math.sign(Math.round(((dx * rx + dz * rz) / Math.max(fl, 1)) * 2)); }
      else { inp.mx = Math.abs(turn) < 0.6 ? 1 : 0; if (m.boost && fl > 40 && Math.abs(turn) < 0.3) inp.boost = true; }
    }
    const dy = ty - (h.y + BODY_Y); if (dy > 1) inp.up = true; else if (dy < -1) inp.down = true;
    // in the lane, under the bunting: never climb into it
    if (s.active && s.stage === 0 && s.ceil !== null && inLane(h.x, h.z) && h.y + BODY_Y > s.ceil - 2) { inp.up = false; inp.down = true; }
    // stuck on a wall: climb for a moment (not in the lane, where the bunting is)
    if (g.t % 30 === 0) { const mv = Math.hypot(h.x - lx, h.z - lz); stuck = inp.mx && mv < 2 ? stuck + 1 : 0; lx = h.x; lz = h.z; if (stuck >= 2) climb = 50; }
    if (climb > 0 && !(s.active && s.stage === 0)) { climb--; inp.up = true; inp.down = false; } else if (climb > 0) climb--;
    // the red column, seen late: fly sideways out of it (a reckless player doesn't)
    if (s.red && m.dodge !== false && Math.hypot(h.x - s.red[0], h.z - s.red[2]) < BOSS8[H(g)].col + BODY_R + 2.5) {
      if (sideT <= 0) { side = r() < 0.5 ? -1 : 1; sideT = 60; }
      inp.sx = side; inp.mx = 0;
    }
    if (sideT > 0) sideT--;
    // Tab: once the shield shows the other hero's colour, a press (and let go before the next)
    if (swapT > 0) swapT--;
    if (s.swap && swapT === 0 && g.swapCd === 0) { inp.swap = true; swapT = 40; }
    // blasting: taps when the target is roughly in front, and not once the stage is over (a late cue would still say shoot)
    if (s.shoot && s.aim && g.active && !g.won) { const ax = s.aim[0] - h.x, az = s.aim[2] - h.z, L = Math.hypot(ax, az), ok = L < 80 && (ax * -Math.sin(h.yaw) + az * -Math.cos(h.yaw)) / Math.max(L, 1e-6) > 0.75; if (ok && ++tap >= m.tap) { tap = 0; inp.fire = true; } }
    return inp;
  };
}

const RULES: ChapterRules = {
  begin, tick, goal,
  pads: () => NOPADS,
  solids: (g, n) => (n === 3 && rochorOf(g).mech?.state !== 'down' ? MECH_SOLID : NOSOLIDS),
  knockedOut: (g, n) => (n === 3 ? 'The spray-mech\'s red column knocked you out. Try again!' : 'Knocked out.'),
  bot: rochorBot,
};

export const CHAPTER: Chapter = {
  n: 8, id: 'rochor', district: 'rochor', name: 'Lane colours', station: 'bugis-mrt', ready: false,
  kaki: { open: "Order placed! Haji Lane's walls, in SwarmCo orange. Pickup: Kampong Glam.", done: 'Order failed.', next: 'Rerouting to: Changi.' },
  stages: STAGES8,
  rules: RULES,
};
