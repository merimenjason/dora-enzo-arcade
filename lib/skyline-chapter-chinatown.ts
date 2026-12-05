// Skyline Guardians, chapter 3: Lantern night (docs/skyline-chapters.md, 'Chapter 3'). Packet C-chinatown owns this file.
// Four stages in Chinatown, one new idea each, under a dusk sky:
//   3.1 Hang them back: carry lanterns from Kaki's dropped crate and touch each to a glowing hook on Pagoda Street, mid-air;
//   3.2 Firecracker foam: the Workshop lends the Bubble shield; hold K to block foam pellets lobbed at Mdm Lim's stall;
//   3.3 Maxwell lunch guard: keep riders perched on Maxwell Food Centre's roof from filling the meter for 90 s;
//   3.4 Boss, the Pinnacle locker: bounce its cannon bolts back with the shield to open its doors, then blast inside.
// The rules run through the kit (lib/skyline-story-kit.ts) and keep their own state per game (ctState, read by the drawer
// in lib/skyline-chapter-chinatown-scene.ts). Value imports come only from the kit, so the few engine numbers used here are
// local copies (tests/skyline-ch-chinatown.mjs checks they equal the engine's), and the bot is this file's own. It stays
// `ready: false` until packet I turns it on through LIVE. Pure numbers, no DOM.
import type { Drone, Ev, Goal, Input, Pad, Shape } from './skyline-game.js';
import type { Mind } from './skyline-ai.js';
import type { ChapterGame } from './skyline-story.js';
import type { Chapter, ChapterBot, ChapterRules, StageSpec, StorySky } from './skyline-story-kit.js';

// ---- engine numbers (copies: a chapter file imports values only from the kit) ----
export const TPS = 60, DT = 1 / TPS, BODY_Y = 1.0;
/** the bubble's radius (VERBS.shield.radius) and how close a pellet must come to hit an unshielded hero (as Free Flight's bolts) */
export const SHIELD_R = 1.6, HIT_R = 1.3;
/** the chapter's skies: golden hour for 3.1 (the lanterns go back "before dark"), then the dusk sky the owner approved */
export const SKY_FIRST: StorySky = 'golden', SKY: StorySky = 'dusk';

type P3 = [number, number, number];
const dist = (a: { x: number; y: number; z: number }, x: number, y: number, z: number) => Math.hypot(a.x - x, a.y - y, a.z - z);
const body = (g: ChapterGame) => ({ x: g.hero.x, y: g.hero.y + BODY_Y, z: g.hero.z });
const flat = (g: ChapterGame, x: number, z: number) => Math.hypot(g.hero.x - x, g.hero.z - z);
const NOPADS: Pad[] = [];
/** the yaw that faces from a to b (yaw 0 looks north, -z) */
const face = (ax: number, az: number, bx: number, bz: number) => Math.atan2(-(bx - ax), -(bz - az));

// ---- 3.1 Hang them back: the crate in Pagoda Street's east end, the hooks on the lantern lines across the street ----
/** the crate of dropped lanterns, on the street; flying within PICK of it takes one */
export const CRATE: P3 = [-232, 1.4, 8], PICK = 4;
/** the hooks, east to west along Pagoda Street (z 0..16 between the shophouse rows), at 9 m under the 12 m roofs; help on uses the first 5 */
export const HOOKS: P3[] = [[-245, 9, 5], [-253, 9, 11], [-261, 9, 5], [-269, 9, 11], [-277, 9, 5], [-285, 9, 11]];
/** how close the carried lantern must come to the hook (help on, off); it hangs about LANTERN_OFF from the hero's middle */
export const HOOK_REACH = { on: 3, off: 2 }, LANTERN_OFF = 1;

// ---- 3.2 Firecracker foam: Mdm Lim's stall behind the guard spot, three riders down the street ----
/** where the hero guards from (the gold ring), and the stall behind it */
export const GUARD: P3 = [-244, 8, 8], STALL: P3 = [-236, 0, 8], GUARD_R = 8.5;
export const RIDERS: P3[] = [[-258, 8, 3.5], [-259, 10.5, 8], [-258, 8, 12.5]];
export const FOAM = {
  on: { need: 5, speed: 9, wind: 72, gap: 150, hurts: false },
  off: { need: 7, speed: 12, wind: 48, gap: 110, hurts: true },
};

// ---- 3.3 Maxwell lunch guard: Maxwell Food Centre's roof (x -222..-190, z 88..112, 7 m) ----
export const MAXWELL = { x: -206, y: 7, z: 100 }, SURVIVE = 90;
export const PERCH: P3[] = [[-216, 8, 93], [-198, 8, 93], [-213, 8, 107], [-199, 8, 107], [-207, 8, 91], [-207, 8, 109]];
export const LUNCH = {
  on: { at: 2, fill: 40, hp: 1, speed: 5, every: 150 },
  off: { at: 3, fill: 28, hp: 1, speed: 5, every: 150 },
};

// ---- 3.4 Boss: the Pinnacle locker, docked on the Pinnacle@Duxton's top sky bridge (y 50), east of its rooftop pad ----
/** the locker's box: its north face (z0) carries the doors, a cannon over each, Kaki's cab on top */
/** (the size of K1's rig-locker.glb: 16 m wide, 5 deep, 12 tall with its cab on top to 15 m, doors 1 to 4 at x -5.4,
 *  -1.8, 1.8 and 5.4 from its middle; help on uses doors 1 to 3) */
export const LOCKER = { x0: -235, x1: -219, y0: 50, y1: 62, z0: 159, z1: 164, x: -227, doorY: 55.5 };
export const DOOR_X = [-5.4, -1.8, 1.8, 5.4];
/** where a hero stands off to fight it (the stage's start is here) */
export const STANDOFF: P3 = [-227, 57, 135];
export const BOSS3 = {
  on: { doors: 3, hp: 3, wind: 72, gap: 168, speed: 18, open: 480, pause: 120 },
  off: { doors: 4, hp: 4, wind: 48, gap: 132, speed: 20, open: 360, pause: 90 },
};
const LOCKER_SOLID: Shape[] = [{ k: 'box', x0: LOCKER.x0, x1: LOCKER.x1, y0: LOCKER.y0, y1: LOCKER.y1, z0: LOCKER.z0, z1: LOCKER.z1 }];
const NOSOLIDS: Shape[] = [];
/** a door's middle (on the locker's north face) and its cannon's muzzle (on the roof above it) */
export const doorAt = (i: number, _n: number): P3 => [LOCKER.x + DOOR_X[i], LOCKER.doorY, LOCKER.z0 - 0.6];
export const cannonAt = (i: number, n: number): P3 => { const [x] = doorAt(i, n); return [x, LOCKER.y1 + 1.2, LOCKER.z0 + 1]; };

/** the shield bar gets an extra top-up in this chapter while K is up (a lent suit is charged for the story): per second */
export const TOPUP = { on: 25, off: 15 }, REFUND = 30;

// ---- the chapter's state, per game (rebuilt by begin) ----
/** a thrown thing: a foam pellet (3.2) or a cannon bolt (3.4); `back` is a bolt bounced off the shield, flying home */
export interface Shot3 { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; from: number; back: boolean }
export interface Door3 { i: number; x: number; y: number; z: number; hp: number; open: number; done: boolean; drone: number | null }
export interface CtState {
  stage: number;
  // 3.1
  hooks: P3[]; hung: number; holding: boolean;
  // 3.2
  riders: number[]; turn: number; phase: 'gap' | 'glow' | 'fly'; pt: number; red: number | null; blocked: number;
  // 3.2 and 3.4
  shots: Shot3[];
  // 3.3
  fill: number; spawnT: number; perch: (number | null)[];
  // 3.4
  doors: Door3[]; cur: number; glow: number; pause: number; end: number;
}
const STATE = new WeakMap<ChapterGame, CtState>();
const fresh = (n: number): CtState => ({ stage: n, hooks: [], hung: 0, holding: false, riders: [], turn: 0, phase: 'gap', pt: 0, red: null, blocked: 0, shots: [], fill: 0, spawnT: 0, perch: [], doors: [], cur: 0, glow: 0, pause: 0, end: 0 });
/** the chapter's state for a game (the drawer and the tests read it) */
export function ctState(g: ChapterGame): CtState { let s = STATE.get(g); if (!s) { s = fresh(g.stage); STATE.set(g, s); } return s; }

const H = (g: ChapterGame) => (g.assist ? 'on' : 'off') as 'on' | 'off';
const live = (g: ChapterGame, tag: string) => g.drones.filter((d) => d.tag === tag && d.state !== 'defeat');
/** the chapter's drones get no ticking from the engine: their clock, getting over a hit, and clearing away once downed */
function tickDrones(g: ChapterGame) {
  for (const d of g.drones) { d.t++; if (d.state === 'hurt' && d.t >= 14) { d.state = d.prev === 'hurt' || d.prev === 'defeat' ? 'idle' : d.prev; d.t = 0; } }
  g.drones = g.drones.filter((d) => d.state !== 'defeat' || d.t < 50);
}
/** the lent shield's bar, topped up while it is down (on top of the suit's own refill) */
function topUp(g: ChapterGame) { if (!g.shieldOn && g.powerMax > 0) g.power = Math.min(g.powerMax, g.power + TOPUP[H(g)] * DT); }
function throwAt(g: ChapterGame, from: P3, sp: number, who: number): Shot3 {
  const b = body(g), dx = b.x - from[0], dy = b.y - from[1], dz = b.z - from[2], L = Math.hypot(dx, dy, dz) || 1;
  return { x: from[0], y: from[1], z: from[2], vx: (dx / L) * sp, vy: (dy / L) * sp, vz: (dz / L) * sp, t: 0, from: who, back: false };
}
/** fly a thrown thing one tick, bending gently after the hero; 'block' (shield up), 'hit', 'gone', or null still flying */
function flyShot(g: ChapterGame, s: Shot3): 'block' | 'hit' | 'gone' | null {
  s.t++; const b = body(g), dx = b.x - s.x, dy = b.y - s.y, dz = b.z - s.z, L = Math.hypot(dx, dy, dz) || 1, sp = Math.hypot(s.vx, s.vy, s.vz), k = 0.06;
  s.vx += ((dx / L) * sp - s.vx) * k; s.vy += ((dy / L) * sp - s.vy) * k; s.vz += ((dz / L) * sp - s.vz) * k;
  s.x += s.vx * DT; s.y += s.vy * DT; s.z += s.vz * DT;
  const d = dist(b, s.x, s.y, s.z), hs = g.hero.state;
  if (g.shieldOn && d < SHIELD_R + 0.4) return 'block';
  if (d < HIT_R && hs !== 'ko' && hs !== 'stand' && hs !== 'land') return 'hit';
  if (s.t > 200 || s.y < 0) return 'gone';
  return null;
}

// ---- the stages ----
const STAGES3: StageSpec[] = [
  { id: 'chinatown-1', name: 'Hang them back', idea: 'Deliver mid-air, without landing',
    news: 'Kaki dropped every lantern on Pagoda Street into a crate. Fly into the crate to take one, then touch it to the gold hook. Hang them all back before dark: no need to land.',
    keys: 'Fly into the crate: take a lantern · touch it to the gold hook · WASD fly · Space up · C down',
    beacon: [-225, 10, 30], start: [-225, 10, 30, face(-225, 30, CRATE[0], CRATE[2])], sky: SKY_FIRST },
  { id: 'chinatown-2', name: 'Firecracker foam', idea: 'Hold K for a bubble shield',
    news: 'Kaki\'s riders are lobbing foam "firecrackers" at Mdm Lim\'s stall. The Workshop lends you the Bubble shield: guard the stall, and hold K as the red one throws.',
    keys: 'Hold K: bubble shield · it blocks the foam · let go to save power',
    beacon: [GUARD[0], GUARD[1], GUARD[2]], start: [GUARD[0], GUARD[1], GUARD[2], Math.PI / 2], lends: 'shield', sky: SKY },
  { id: 'chinatown-3', name: 'Maxwell lunch guard', idea: 'Defend a meter over time',
    news: 'Riders are perching on Maxwell Food Centre\'s roof to scoop up the chicken rice. Blast them off until the lunch rush is over: 90 seconds. Don\'t let the meter fill!',
    keys: 'J or click: blast (aims for you) · perched riders glow orange',
    beacon: [-206, 22, 66], start: [-206, 22, 66, Math.PI], sky: SKY },
  { id: 'chinatown-4', name: 'The Pinnacle locker', idea: 'Bounce its bolts back with the shield',
    news: 'Kaki has docked a giant parcel locker on the Pinnacle@Duxton\'s sky bridge, full of lanterns. Its doors only open to their own bolts: hold K as a bolt comes, it bounces back and opens a door. Then blast inside!',
    keys: 'Hold K as the bolt comes: it bounces back · J or click: blast the open door',
    beacon: [STANDOFF[0], STANDOFF[1], STANDOFF[2] - 6], start: [STANDOFF[0], STANDOFF[1], STANDOFF[2] - 6, Math.PI], sky: SKY },
];

function begin(g: ChapterGame, n: number) {
  const s = fresh(n); STATE.set(g, s); const h = H(g);
  if (n === 0) { s.hooks = HOOKS.slice(0, g.assist ? 5 : 6); g.meter('lanterns', 'Lanterns hung', 0, s.hooks.length); }
  if (n === 1) {
    s.riders = RIDERS.map(([x, y, z]) => g.addDrone(x, y, z, { tag: 'foam', shell: true, hp: 99, state: 'idle', ey: y, face: face(x, z, GUARD[0], GUARD[2]) }).id);
    s.pt = 60; g.meter('foam', 'Foam blocked', 0, FOAM[h].need);
  }
  if (n === 2) { s.perch = PERCH.map(() => null); s.spawnT = 60; g.meter('maxwell', 'Chicken rice taken', 0, 100); g.meter('lunch', 'Lunch rush', 0, SURVIVE); }
  if (n === 3) {
    const B = BOSS3[h]; s.doors = Array.from({ length: B.doors }, (_, i) => { const [x, y, z] = doorAt(i, B.doors); return { i, x, y, z, hp: B.hp, open: 0, done: false, drone: null }; });
    s.pause = 90; g.meter('doors', 'Locker doors open', 0, B.doors);
    g.pop('Pickup at the Pinnacle@Duxton! Lanterns locked in.', 'kaki');
  }
}

/** positions are rounded to the millimetre each tick: Math.sin, Math.cos and Math.hypot can differ in the last bit
 *  between CPUs (x86 CI and an arm64 Mac), and the events carry these positions (the Gardens chapter found this) */
const q3 = (v: number) => Math.round(v * 1000) / 1000;
function tick(g: ChapterGame, n: number, ev: Ev[]) {
  play(g, n, ev); const s = ctState(g);
  for (const d of g.drones) { d.x = q3(d.x); d.y = q3(d.y); d.z = q3(d.z); }
  for (const p of s.shots) { p.x = q3(p.x); p.y = q3(p.y); p.z = q3(p.z); p.vx = q3(p.vx); p.vy = q3(p.vy); p.vz = q3(p.vz); }
  // the hero's blasts too: their 'miss' events carry where they ended
  for (const p of g.shots) { p.x = q3(p.x); p.y = q3(p.y); p.z = q3(p.z); p.vx = q3(p.vx); p.vy = q3(p.vy); p.vz = q3(p.vz); }
}
function play(g: ChapterGame, n: number, ev: Ev[]) {
  const s = ctState(g), h = H(g); tickDrones(g);
  if (n === 0) {
    const b = body(g);
    if (!s.holding) { if (dist(b, ...CRATE) < PICK && s.hung < s.hooks.length) { s.holding = true; ev.push({ k: 'pickup', kind: 'lantern' }); } return; }
    const k = s.hooks[s.hung];
    if (k && dist(b, ...k) < HOOK_REACH[h] + LANTERN_OFF) {
      s.holding = false; s.hung++; ev.push({ k: 'deliver', pad: `hook-${s.hung}` }); g.meter('lanterns', 'Lanterns hung', s.hung, s.hooks.length, false, ev);
      if (s.hung >= s.hooks.length) g.clear(ev);
    }
    return;
  }
  if (n === 1) {
    const F = FOAM[h]; topUp(g);
    for (const d of g.drones) if (d.tag === 'foam') { d.y = d.ey + Math.sin((g.t + d.id * 20) * 0.04) * 0.4; d.face = face(d.x, d.z, g.hero.x, g.hero.z); }
    const near = flat(g, GUARD[0], GUARD[2]) < GUARD_R && (g.hero.state === 'fly' || g.hero.state === 'switch' || g.hero.state === 'hurt');
    if (s.phase === 'gap') { if (near && --s.pt <= 0) { s.red = s.riders[s.turn % s.riders.length]; s.turn++; s.phase = 'glow'; s.pt = F.wind; const d = g.drones.find((q) => q.id === s.red); if (d) { d.state = 'windup'; d.t = 0; } } }
    else if (s.phase === 'glow') {
      if (--s.pt <= 0) { const d = g.drones.find((q) => q.id === s.red); if (d) { d.state = 'attack'; d.t = 0; s.shots.push(throwAt(g, [d.x, d.y, d.z], F.speed, d.id)); } s.phase = 'fly'; }
    } else {
      for (const d of g.drones) if (d.tag === 'foam' && d.state === 'attack' && d.t > 20) { d.state = 'idle'; d.t = 0; }
      const p = s.shots[0]; const r = p ? flyShot(g, p) : 'gone';
      if (r) {
        s.shots = []; s.red = null; s.phase = 'gap'; s.pt = F.gap;
        if (r === 'block') { s.blocked++; ev.push({ k: 'block' }); g.power = Math.min(g.powerMax, g.power + REFUND); g.meter('foam', 'Foam blocked', s.blocked, F.need, false, ev); if (s.blocked >= F.need) { g.clear(ev); return; } }
        else if (r === 'hit') { if (F.hurts) g.hurtHero(ev); else ev.push({ k: 'splat' }); }
      }
    }
    return;
  }
  if (n === 2) {
    const L = LUNCH[h], riders = live(g, 'lunch');
    if (--s.spawnT <= 0 && riders.length < L.at) {
      const free = s.perch.map((v, i) => (v === null ? i : -1)).filter((i) => i >= 0);
      if (free.length) {
        const i = free[Math.floor(g.rand() * free.length)], [px, py, pz] = PERCH[i], a = -Math.PI / 2 + (g.rand() - 0.5) * 2.2;
        const d = g.addDrone(px + Math.cos(a) * 30, py + 16 + g.rand() * 6, pz + Math.sin(a) * 30, { tag: 'lunch', hp: L.hp, state: 'move', ex: px, ey: py, ez: pz });
        s.perch[i] = d.id; s.spawnT = L.every;
      }
    }
    let perched = 0;
    for (const d of riders) {
      if (d.state === 'hurt') continue;
      if (d.state === 'move') {
        const dx = d.ex - d.x, dy = d.ey - d.y, dz = d.ez - d.z, Ld = Math.hypot(dx, dy, dz), sp = L.speed * DT; d.face = Math.atan2(dx, dz);
        if (Ld <= sp) { d.x = d.ex; d.y = d.ey; d.z = d.ez; d.state = 'attack'; d.t = 0; } else { d.x += (dx / Ld) * sp; d.y += (dy / Ld) * sp; d.z += (dz / Ld) * sp; }
      }
      if (d.state === 'attack') perched++;
    }
    // a downed rider frees its perch
    for (let i = 0; i < s.perch.length; i++) { const id = s.perch[i]; if (id !== null && !g.drones.some((d) => d.id === id && d.state !== 'defeat')) s.perch[i] = null; }
    s.fill = Math.min(1, s.fill + (perched * DT) / L.fill);
    const pct = Math.floor(s.fill * 100), secs = Math.min(SURVIVE, Math.floor(g.stageT / TPS));
    g.meter('maxwell', 'Chicken rice taken', pct, 100, pct >= 70, ev); g.meter('lunch', 'Lunch rush', secs, SURVIVE, false, ev);
    if (s.fill >= 1) { g.fail('The riders scooped up Maxwell\'s chicken rice! Try again', ev); return; }
    if (g.stageT >= SURVIVE * TPS) g.clear(ev);
    return;
  }
  // 3.4: the Pinnacle locker
  const B = BOSS3[h]; topUp(g);
  if (s.end > 0) { if (++s.end >= 150) g.clear(ev); return; }
  const door = s.doors[s.cur];
  // an open door: blast it; it shuts again if the time runs out (its damage stays)
  if (door.open > 0) {
    const d = g.drones.find((q) => q.id === door.drone);
    if (!d || d.state === 'defeat') {
      door.done = true; door.open = 0; door.drone = null; door.hp = 0; s.cur++; s.pause = B.pause;
      const left = s.doors.length - s.cur; g.meter('doors', 'Locker doors open', s.cur, s.doors.length, false, ev);
      if (!left) { s.end = 1; s.shots = []; g.pop('Delivery problem: locker empty!', 'kaki'); return; }
      g.pop(left === 1 ? 'Delivery problem: 1 locker left!' : `Delivery problem: ${left} lockers left!`, 'kaki'); return;
    }
    door.hp = d.hp;
    if (--door.open <= 0) { g.drones = g.drones.filter((q) => q !== d); door.drone = null; s.pause = 60; }
    return;
  }
  // a bolt in flight: towards the hero, or bounced back towards its door
  if (s.shots.length) {
    const b = s.shots[0];
    if (b.back) {
      const dx = door.x - b.x, dy = door.y - b.y, dz = door.z - b.z, Ld = Math.hypot(dx, dy, dz), sp = 30 * DT;
      if (Ld < sp + 0.8) {
        s.shots = []; door.open = B.open; ev.push({ k: 'shellbreak', x: door.x, y: door.y, z: door.z });
        door.drone = g.addDrone(door.x, door.y, door.z, { tag: 'door', hp: door.hp, state: 'idle', face: Math.PI }).id;
      } else { b.vx = (dx / Ld) * 30; b.vy = (dy / Ld) * 30; b.vz = (dz / Ld) * 30; b.x += b.vx * DT; b.y += b.vy * DT; b.z += b.vz * DT; }
      return;
    }
    const r = flyShot(g, b);
    if (r === 'block') { b.back = true; g.power = Math.min(g.powerMax, g.power + REFUND); ev.push({ k: 'bounce' }); return; }
    if (r) { s.shots = []; s.pause = B.gap; if (r === 'hit') g.hurtHero(ev); }
    return;
  }
  if (s.glow > 0) { if (--s.glow === 0) s.shots.push(throwAt(g, cannonAt(door.i, s.doors.length), B.speed, door.i)); return; }
  // the cannon over the next door winds up (glows red) once the hero is in front of the locker and close enough
  const inFront = g.hero.z < LOCKER.z0 && flat(g, LOCKER.x, LOCKER.z0) < 50 && g.hero.state !== 'ko';
  if (s.pause > 0) { s.pause--; return; }
  if (inFront) s.glow = B.wind;
}

function goal(g: ChapterGame, n: number): Goal {
  const s = ctState(g), at = (p: P3 | number[], label: string, kind: Goal['kind']): Goal => ({ x: p[0], y: p[1], z: p[2], label, kind });
  if (n === 0) {
    if (!s.holding) return at(CRATE, s.hung ? `Fly into the crate for the next lantern (${s.hung} of ${s.hooks.length} hung)` : 'Fly into the crate to take a lantern', 'ring');
    return at(s.hooks[s.hung], `Touch the lantern to the gold hook (${s.hung + 1} of ${s.hooks.length})`, 'ring');
  }
  if (n === 1) {
    const F = FOAM[H(g)];
    if (flat(g, GUARD[0], GUARD[2]) >= GUARD_R) return at(GUARD, 'Back to Mdm Lim\'s stall: guard it from the gold ring', 'ring');
    const red = s.red !== null ? g.drones.find((d) => d.id === s.red) : null, mid = g.drones.find((d) => d.id === s.riders[1]);
    const left = `${s.blocked} of ${F.need} blocked`;
    if (s.phase === 'fly' && s.shots[0]) return at([s.shots[0].x, s.shots[0].y, s.shots[0].z], g.shieldOn ? `Shield up! Keep holding K (${left})` : `Foam coming! Hold K now (${left})`, 'drone');
    if (red) return at([red.x, red.y, red.z], `Hold K as the red one throws (${left})`, 'drone');
    return mid ? at([mid.x, mid.y, mid.z], `Watch the riders: when one glows red, hold K (${left})`, 'drone') : at(GUARD, 'Guard the stall', 'ring');
  }
  if (n === 2) {
    const ds = live(g, 'lunch'), perched = ds.filter((d) => d.state === 'attack' || (d.state === 'hurt' && d.prev === 'attack')), pool = perched.length ? perched : ds;
    const left = Math.max(0, SURVIVE - Math.floor(g.stageT / TPS));
    let best: Drone | null = null, bd = Infinity; for (const d of pool) { const q = dist(body(g), d.x, d.y, d.z); if (q < bd) { bd = q; best = d; } }
    if (best) return at([best.x, best.y, best.z], perched.length ? `Blast the riders off the roof: J or click (${left} s of lunch rush left)` : `A rider is coming in: blast it before it lands (${left} s left)`, 'drone');
    return at([MAXWELL.x, MAXWELL.y + 3, MAXWELL.z], `Guard Maxwell's roof: more riders coming (${left} s left)`, 'drone');
  }
  const door = s.doors[s.cur], N = s.doors.length;
  if (s.end > 0 || !door) return at([LOCKER.x, LOCKER.y1 + 2, LOCKER.z0], 'The locker is open! Kaki is popping out…', 'none');
  if (door.open > 0) { const d = g.drones.find((q) => q.id === door.drone); if (d) return at([d.x, d.y, d.z], `Door open! Blast inside: J or click (door ${s.cur + 1} of ${N})`, 'drone'); }
  if (flat(g, LOCKER.x, LOCKER.z0) > 50 || g.hero.z >= LOCKER.z0) return at(STANDOFF, 'Fly in front of the Pinnacle locker', 'ring');
  const c = cannonAt(door.i, N);
  if (s.shots[0]?.back) return at([door.x, door.y, door.z], 'It bounced! The bolt flies back to its door', 'drone');
  if (s.shots[0]) return at([s.shots[0].x, s.shots[0].y, s.shots[0].z], g.shieldOn ? 'Shield up! Keep holding K: it bounces back' : 'Hold K as the bolt comes: it bounces back', 'drone');
  if (s.glow > 0) return at(c, 'The cannon glows red: hold K as the bolt comes, it bounces back', 'drone');
  return at([door.x, door.y, door.z], `Face the locker: its cannon will glow red (door ${s.cur + 1} of ${N})`, 'drone');
}

// ---- the bot: a person's reaction time, a wobble, keys only (as makeBot in lib/skyline-ai.ts, which a chapter can't import) ----
function rng(seed: number) { let x = (seed >>> 0) || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; }
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const NO: Input = { mx: 0, sx: 0, up: false, down: false, boost: false, turn: 0, look: 0, fire: false, swap: false };
interface Seen3 { x: number; y: number; z: number; yaw: number; gx: number; gy: number; gz: number; kind: string; active: boolean; stage: number; threat: boolean; aim: P3 | null; open: boolean }
/** what the screen shows that a player reacts to: a red glow or something thrown at you, and what to aim at */
export function cues(g: ChapterGame): { threat: boolean; aim: P3 | null; open: boolean } {
  const s = ctState(g); if (!g.active) return { threat: false, aim: null, open: false };
  if (g.stage === 1) { const red = s.red !== null ? g.drones.find((d) => d.id === s.red) : g.drones.find((d) => d.id === s.riders[1]); return { threat: s.phase !== 'gap', aim: red ? [red.x, red.y, red.z] : null, open: false }; }
  if (g.stage === 2) { const q = g.goal(); return { threat: false, aim: q.kind === 'drone' && g.drones.some((d) => d.tag === 'lunch' && d.state !== 'defeat') ? [q.x, q.y, q.z] : null, open: false }; }
  if (g.stage === 3) { const door = s.doors[s.cur], open = !!door && door.open > 0; return { threat: s.glow > 0 || (!!s.shots[0] && !s.shots[0].back), aim: door ? [door.x, door.y, door.z] : null, open }; }
  return { threat: false, aim: null, open: false };
}
export function chinatownBot(m: Mind, seed: number): ChapterBot {
  const r = rng(seed * 31 + 7), past: Seen3[] = []; let wob = 0, lag = m.delay[0], tap = 0, stuck = 0, lx = 0, lz = 0, climb = 0;
  return (g) => {
    const h = g.hero, q = g.goal(), c = cues(g);
    past.push({ x: h.x, y: h.y, z: h.z, yaw: h.yaw, gx: q.x, gy: q.y, gz: q.z, kind: q.kind, active: g.active, stage: g.stage, ...c }); if (past.length > 40) past.shift();
    if (g.t % 30 === 0) lag = m.delay[0] + Math.floor(r() * (m.delay[1] - m.delay[0] + 1));
    if (g.t % 45 === 0) wob = (r() * 2 - 1) * m.noise;
    const s = past[Math.max(0, past.length - 1 - lag)], inp: Input = { ...NO };
    if (h.state === 'stand') { inp.up = true; return inp; }
    if (h.state !== 'fly' && h.state !== 'switch' && h.state !== 'hurt') return inp;
    // where to be: the goal, or a stand-off spot in the fights; what to face: the goal, or what is being aimed at
    let tx = s.gx, ty = s.gy, tz = s.gz, near = 0, aim: P3 | null = null;
    if (s.active && s.stage === 1) { [tx, ty, tz] = GUARD; near = 2; aim = s.aim; }
    if (s.active && s.stage === 2) {
      const ax = s.aim ? s.aim[0] : MAXWELL.x, az = s.aim ? s.aim[2] : MAXWELL.z, dx = h.x - MAXWELL.x, dz = h.z - MAXWELL.z, L = Math.hypot(dx, dz) || 1;
      tx = MAXWELL.x + (dx / L) * 22; tz = MAXWELL.z + (dz / L) * 22; ty = 16; near = 4; aim = [ax, s.aim ? s.aim[1] : 10, az];
    }
    if (s.active && s.stage === 3 && s.kind !== 'ring') { [tx, ty, tz] = STANDOFF; near = 3; aim = s.aim; }
    const fl = Math.hypot(tx - h.x, tz - h.z), go = fl > near;
    const lookAt = !go && aim ? aim : aim && fl < 10 ? aim : null;
    const want = lookAt ? Math.atan2(-(lookAt[0] - h.x), -(lookAt[2] - h.z)) : Math.atan2(-(tx - h.x), -(tz - h.z)), turn = wrap(want + wob - h.yaw);
    if (Math.abs(turn) > 0.08) inp.turn = turn > 0 ? -1 : 1;
    if (go) {
      if (lookAt) { const fx = -Math.sin(h.yaw), fz = -Math.cos(h.yaw), rx = Math.cos(h.yaw), rz = -Math.sin(h.yaw), dx = tx - h.x, dz = tz - h.z; inp.mx = Math.sign(Math.round((dx * fx + dz * fz) / Math.max(fl, 1) * 2)) ; inp.sx = Math.sign(Math.round((dx * rx + dz * rz) / Math.max(fl, 1) * 2)); }
      else { inp.mx = Math.abs(turn) < 0.7 ? 1 : 0; if (m.boost && fl > 40 && Math.abs(turn) < 0.3) inp.boost = true; }
    }
    const dy = ty - (h.y + BODY_Y); if (dy > 1) inp.up = true; else if (dy < -1) inp.down = true;
    // stuck on a wall: climb for a moment
    if (g.t % 30 === 0) { const mv = Math.hypot(h.x - lx, h.z - lz); stuck = inp.mx && mv < 2 ? stuck + 1 : 0; lx = h.x; lz = h.z; if (stuck >= 2) climb = 50; }
    if (climb > 0) { climb--; inp.up = true; inp.down = false; }
    // the shield: held while a red glow or something thrown is seen (late, as a person sees it); RECKLESS never raises it
    if (s.active && s.threat && m.dodge !== false) inp.shield = true;
    // blasting: taps when the target is roughly in front
    const tgt = s.active && (s.stage === 2 || (s.stage === 3 && s.open)) ? s.aim : null;
    if (tgt) { const ax = tgt[0] - h.x, az = tgt[2] - h.z, L = Math.hypot(ax, az), ok = L < 80 && (ax * -Math.sin(h.yaw) + az * -Math.cos(h.yaw)) / Math.max(L, 1e-6) > 0.75; if (ok && ++tap >= m.tap) { tap = 0; inp.fire = true; } }
    return inp;
  };
}

const RULES: ChapterRules = {
  begin, tick, goal,
  pads: () => NOPADS,
  solids: (g, n) => (n === 3 ? LOCKER_SOLID : NOSOLIDS),
  knockedOut: (g, n) => (n === 3 ? 'The Pinnacle locker\'s bolts knocked you out. Try again!' : n === 1 ? 'Foamed! Too many firecrackers got through. Try again!' : 'Knocked out.'),
  bot: chinatownBot,
};

export const CHAPTER: Chapter = {
  n: 3, id: 'chinatown', district: 'chinatown', name: 'Lantern night', station: 'chinatown-mrt', ready: false,
  kaki: { open: 'Order placed! All lanterns, Pagoda Street.', done: 'Order failed.', next: 'Rerouting to: Gardens by the Bay.' },
  stages: STAGES3,
  rules: RULES,
};
