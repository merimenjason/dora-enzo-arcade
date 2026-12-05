// Skyline Guardians, chapter 4: Grove lights (docs/skyline-chapters.md, 'Chapter 4'). Kaki has ordered the Supertree lights.
// Four stages at dusk, one new idea each: fly into the switches on the Supertree crowns to light the grove; hold I to reel in
// tangled riders (the Workshop lends the tractor beam from here on); tow a heavy crate of orchids to the Flower Dome; and the
// boss, the Cloud Forest kite-rig, whose anchor pins are pulled with the beam before its core can be blasted. Untimed, as the
// design's table has no timers. Packet C-gardens owns this file; it never edits lib/skyline-game.ts or lib/skyline-ai.ts.
// What the scene and the tests read is `gardensOf(g)`. Pure numbers, no DOM.
import { BODY_Y, DT, fwdOf, insideSolid, rng, wrap, NONE, type Drone, type Ev, type Goal, type Input, type Pad, type Shape } from './skyline-game.js';
import { SUPERTREES_MORE } from './skyline-districts.js';
import { VERBS } from './skyline-suits.js';
import type { Mind } from './skyline-ai.js';
import type { ChapterGame } from './skyline-story.js';
import type { Chapter, ChapterBot, ChapterRules, StageSpec } from './skyline-story-kit.js';

const PI = Math.PI;
/** the six Supertrees whose crown switches are thrown in 4.1, as [x, z, h] (the crown's top is at h + 1) */
export const SWITCH_TREES: [number, number, number][] = [SUPERTREES_MORE[1], SUPERTREES_MORE[3], SUPERTREES_MORE[2], [158, 78, 40], [176, 56, 28], SUPERTREES_MORE[5]];
/** a switch sits on top of its crown, in the middle */
export const SWITCHES: [number, number, number][] = SWITCH_TREES.map(([x, z, h]) => [x, h + 2.5, z]);
export const SWITCH_REACH = { assist: 4, strict: 2.5 } as const;
/** 4.2: the riders tangled in the canopy lights, beside a crown (help on takes the first three) */
export const RIDERS: [number, number, number][] = [[158, 38, 90], [187, 26, 56], [198, 22, 51], [174, 24, 90]];
export const RIDER_COUNT = { assist: 3, strict: 4 } as const;
/** 4.3: the orchid crate in the grove, and the drop-off by the Flower Dome's west door (a gold spot on the lawn, not a landing
 *  pad: landing would end the beam's hold, so C only brings the hero and the crate down) */
export const CRATE_AT: [number, number, number] = [160, 0.8, 38];
export const DOME_PAD: Pad = { id: 'gardens-flower-lawn', name: 'the Flower Dome lawn', x: 198, y: 0.6, z: 16, r: 5 };
export const DROP_REACH = { assist: 6, strict: 4 } as const;
/** the crate hangs this far behind and below the hero's body on the beam, and drags the hero to this share of their speed */
export const CRATE_HANG = { back: 1.5, below: 4.5 }, CRATE_DRAG = VERBS.tractor.towSpeed;
/** 4.4: the Cloud Forest dome the kite-rig is pinned to, and the rig over it */
export const CLOUD = { x: 236, z: 92, rx: 24, ry: 30, rz: 22 };
export const RIG = { x: 236, z: 92, y: 50, sagY: 42, r: 7, h: 4, reach: 70 };
export const PIN_COUNT = { assist: 4, strict: 6 } as const, CORE_HP = { assist: 8, strict: 14 } as const;
/** ticks of beam on a pin to pull it (1.5 s) */
export const PIN_HOLD = 90;
/** the red band: how long it warns before it sweeps (as the crane-mech's wind-up), how long it sweeps (with help off it goes
 *  round twice, so staying in it costs two cells), the wait between, its half-height, and the sag's safe pause */
export const BAND = { warn: { assist: 150, strict: 84 }, sweep: { assist: 36, strict: 110 }, gap: { assist: 200, strict: 110 }, half: 3.6, halfOff: 5, sag: 80 };
/** the pins, where the four (or six) cables meet the dome, 1.8 m off its skin at 18 m up */
export function pinSpots(n: number): [number, number, number][] {
  const y = 18, k = Math.sqrt(1 - (y / CLOUD.ry) ** 2), out: [number, number, number][] = [];
  for (let i = 0; i < n; i++) { const a = -PI / 2 - PI / 4 + (i * 2 * PI) / n; out.push([CLOUD.x + Math.cos(a) * (CLOUD.rx * k + 1.8), y, CLOUD.z + Math.sin(a) * (CLOUD.rz * k + 1.8)]); }
  return out;
}

/** what a stage of this chapter is doing: the scene draws it, the tests read it */
export interface Gardens {
  /** 4.1: which switches are on */
  lit: boolean[];
  /** 4.2 to 4.4: the drones standing in for riders, the crate, the pins and the core, by id */
  riders: number[]; reeled: number;
  crate: { id: number; x: number; y: number; z: number; held: boolean; done: boolean } | null;
  pins: { id: number; x: number; y: number; z: number; hold: number; out: boolean }[];
  /** the kite-rig: idle, warn (the red band is shown), sweep, sag (the safe pause after the last pin), down; the band's height */
  rig: { state: 'idle' | 'warn' | 'sweep' | 'sag' | 'down'; t: number; bandY: number; y: number; core: number | null; coreMax: number } | null;
  /** where the hero was at the end of the last tick (the crate's drag) */
  px: number; py: number; pz: number;
}
const STATE = new WeakMap<ChapterGame, Gardens>();
const fresh = (): Gardens => ({ lit: [], riders: [], reeled: 0, crate: null, pins: [], rig: null, px: 0, py: 0, pz: 0 });
export const gardensOf = (g: ChapterGame): Gardens => { let s = STATE.get(g); if (!s) { s = fresh(); STATE.set(g, s); } return s; };

const yawTo = (fx: number, fz: number, tx: number, tz: number) => Math.atan2(-(tx - fx), -(tz - fz));
const S = (n: number, o: Omit<StageSpec, 'id' | 'sky'>): StageSpec => ({ id: `gardens-${n}`, sky: 'dusk', ...o });
export const STAGES_4: StageSpec[] = [
  S(1, { name: 'Switch the grove on', idea: 'fly into a switch to turn it on', beacon: [194, 12, 102], start: [194, 12, 102, yawTo(194, 102, SWITCHES[0][0], SWITCHES[0][2])],
    news: 'Kaki unplugged the Supertree Grove. Each tree has a switch on its crown: fly into the six teal switches to light the grove again.',
    keys: 'Fly into a teal switch · WASD fly · Space up · C down · Q/E turn' }),
  S(2, { name: 'Reel them in', idea: 'hold I to reel a drone in', lends: 'tractor', beacon: [178, 32, 74], start: [178, 32, 74, yawTo(178, 74, RIDERS[0][0], RIDERS[0][2])],
    news: 'Sleepy riders are tangled in the canopy lights. The Workshop lends you the Tractor beam: face a rider and hold I to reel it in.',
    keys: 'Face a rider, then hold I · the dotted line shows which one the beam takes' }),
  S(3, { name: 'Orchid tow', idea: 'tow a heavy thing on the beam', beacon: [170, 14, 52], start: [170, 14, 52, yawTo(170, 52, CRATE_AT[0], CRATE_AT[2])],
    news: 'Kaki dropped a crate of orchids too heavy to carry. Hold I on it to tow it, and fly it to the gold pad by the Flower Dome. Let go of I and it settles where it is.',
    keys: 'Face the crate and hold I · keep holding and fly to the gold pad · C to bring it lower' }),
  S(4, { name: 'Cloud Forest kite-rig', idea: 'pull its anchor pins with the beam', beacon: [206, 22, 74], start: [206, 22, 74, yawTo(206, 74, CLOUD.x, CLOUD.z)],
    news: 'Kaki has docked into a giant SwarmCo kite-rig pinned to the Cloud Forest. Pull its gold anchor pins with the beam, then blast its core. A red band: go up or down!',
    keys: 'Face a gold pin and hold I · then J or click to blast the core · red band: Space or C' }),
];

const NOSOLIDS: Shape[] = [];
const rigSolid: Shape[] = [{ k: 'cyl', x: RIG.x, z: RIG.z, r: RIG.r, y0: RIG.y - RIG.h, y1: RIG.y + RIG.h }];
const sagSolid: Shape[] = [{ k: 'cyl', x: RIG.x, z: RIG.z, r: RIG.r, y0: RIG.sagY - RIG.h, y1: RIG.sagY + RIG.h }];
const drone = (g: ChapterGame, id: number | null) => (id === null ? undefined : g.drones.find((d) => d.id === id));
/** a chapter drone that blasts only ruffle: its health stays full, and it never leaves its spot unless the rules move it */
/** events carry positions rounded to the millimetre: Math.sin and Math.cos can differ in the last bit between CPUs
 *  (x86 CI, arm64 Macs), and the chapters' fingerprint hashes the events */
const q3 = (v: number) => Math.round(v * 1000) / 1000;
const snap = (d: Drone) => { d.x = q3(d.x); d.y = q3(d.y); d.z = q3(d.z); };
const calm = (d: Drone, hp: number) => { d.hp = hp; if (d.state === 'hurt') { d.state = 'idle'; d.t = 0; } };
const body = (g: ChapterGame) => ({ x: g.hero.x, y: g.hero.y + BODY_Y, z: g.hero.z });
const dist = (a: { x: number; y: number; z: number }, x: number, y: number, z: number) => Math.hypot(a.x - x, a.y - y, a.z - z);

const rules: ChapterRules = {
  begin(g, n) {
    const s = fresh(); STATE.set(g, s); const a = g.assist ? 'assist' : 'strict', h = g.hero; s.px = h.x; s.py = h.y; s.pz = h.z;
    if (n === 0) { s.lit = SWITCHES.map(() => false); g.meter('switches', 'Switches on', 0, SWITCHES.length); }
    if (n === 1) { for (const [x, y, z] of RIDERS.slice(0, RIDER_COUNT[a])) s.riders.push(g.addDrone(x, y, z, { tag: 'rider', hp: 99, face: 0 }).id); g.meter('riders', 'Riders reeled in', 0, s.riders.length); }
    if (n === 2) { const [x, y, z] = CRATE_AT, d = g.addDrone(x, y, z, { tag: 'crate', hp: 999 }); s.crate = { id: d.id, x, y, z, held: false, done: false }; }
    if (n === 3) {
      for (const [x, y, z] of pinSpots(PIN_COUNT[a])) s.pins.push({ id: g.addDrone(x, y, z, { tag: 'pin', hp: 999 }).id, x, y, z, hold: 0, out: false });
      s.rig = { state: 'idle', t: 0, bandY: 0, y: RIG.y, core: null, coreMax: CORE_HP[a] };
      g.meter('pins', 'Kite-rig pins left', s.pins.length, s.pins.length); g.pop('Order update: your rider is docking into the kite-rig 😊', 'kaki');
    }
  },
  tick(g, n, ev) {
    const s = gardensOf(g), h = g.hero, b = body(g), a = g.assist ? 'assist' : 'strict';
    if (n === 0) {
      SWITCHES.forEach(([x, y, z], i) => { if (!s.lit[i] && dist(b, x, y, z) < SWITCH_REACH[a]) { s.lit[i] = true; ev.push({ k: 'hit', x: q3(x), y: q3(y), z: q3(z), kill: false, boss: false }); } });
      const on = s.lit.filter(Boolean).length; g.meter('switches', 'Switches on', on, SWITCHES.length, false, ev);
      if (on === SWITCHES.length) g.clear(ev);
    }
    if (n === 1) {
      let left = 0;
      for (const id of s.riders) { const d = drone(g, id); if (!d) continue; if (d.state === 'defeat') continue; calm(d, 99); snap(d); left++; }
      s.reeled = s.riders.length - left; g.meter('riders', 'Riders reeled in', s.reeled, s.riders.length, false, ev);
      if (!left) g.clear(ev);
    }
    if (n === 2 && s.crate) {
      const c = s.crate, d = drone(g, c.id)!; calm(d, 999); if (d.state === 'defeat') { d.state = 'idle'; d.t = 0; }
      c.held = g.tow?.k === 'drone' && g.tow.id === c.id;
      if (c.held) {
        // the crate's weight: the hero covers only CRATE_DRAG of this tick's move
        // and the beam holds it on half the usual drain, so a full bar carries it well past the Flower Dome
        g.power = Math.min(g.powerMax, g.power + VERBS.tractor.drain * 0.5 * DT);
        h.x = s.px + (h.x - s.px) * CRATE_DRAG; h.y = s.py + (h.y - s.py) * CRATE_DRAG; h.z = s.pz + (h.z - s.pz) * CRATE_DRAG;
        const [fx, fz] = fwdOf(h.yaw), tx = h.x - fx * CRATE_HANG.back, ty = h.y + BODY_Y - CRATE_HANG.below, tz = h.z - fz * CRATE_HANG.back;
        const dx = tx - c.x, dy = ty - c.y, dz = tz - c.z, L = Math.hypot(dx, dy, dz), sp = 12 * DT;
        if (L <= sp) { c.x = tx; c.y = ty; c.z = tz; } else { c.x += dx / L * sp; c.y += dy / L * sp; c.z += dz / L * sp; }
        if (c.y < CRATE_AT[1]) c.y = CRATE_AT[1];
      } else if (c.y > CRATE_AT[1] && !insideSolid(c.x, c.y - 0.6, c.z, 0.3, g.solids)) c.y = Math.max(CRATE_AT[1], c.y - 7 * DT);
      // put the drone back where the crate is (the beam's own reel pulled it at the hero)
      d.x = c.x; d.y = c.y; d.z = c.z;
      const p = DOME_PAD;
      if (Math.hypot(c.x - p.x, c.z - p.z) < DROP_REACH[a] && c.y - p.y < 4) { c.done = true; if (c.held) g.tow = null; d.state = 'defeat'; d.t = 0; ev.push({ k: 'deliver', pad: p.id }); g.clear(ev); }
    }
    if (n === 3 && s.rig) bossTick(g, s, ev);
    s.px = h.x; s.py = h.y; s.pz = h.z;
  },
  goal(g, n) {
    const s = gardensOf(g), h = g.hero, a = g.assist ? 'assist' : 'strict', at = (x: number, y: number, z: number, label: string, kind: Goal['kind']): Goal => ({ x, y, z, label, kind });
    if (n === 0) {
      let best = -1, bd = Infinity; SWITCHES.forEach(([x, y, z], i) => { const d = Math.hypot(x - h.x, y - h.y, z - h.z); if (!s.lit[i] && d < bd) { bd = d; best = i; } });
      const on = s.lit.filter(Boolean).length; if (best < 0) return at(h.x, h.y, h.z, 'The grove is lit!', 'none');
      const [x, y, z] = SWITCHES[best]; return at(x, y, z, `Fly into the teal switch on top of the Supertree (switches ${on} of ${SWITCHES.length} on)`, 'ring');
    }
    if (n === 1) {
      const live = s.riders.map((id) => drone(g, id)).filter((d): d is Drone => !!d && d.state !== 'defeat');
      if (!live.length) return at(h.x, h.y, h.z, 'All the riders are down!', 'none');
      const held = g.tow?.k === 'drone' ? live.find((d) => d.id === g.tow!.id) : undefined;
      if (held) return at(held.x, held.y, held.z, 'Keep holding I: it\'s coming in!', 'item');
      const d = live.reduce((p, q) => (Math.hypot(q.x - h.x, q.y - h.y, q.z - h.z) < Math.hypot(p.x - h.x, p.y - h.y, p.z - h.z) ? q : p));
      return at(d.x, d.y, d.z, `Face the tangled rider and hold I to reel it in (${s.reeled} of ${s.riders.length})`, 'item');
    }
    if (n === 2) {
      const c = s.crate; if (!c || c.done) return at(h.x, h.y, h.z, 'Orchids delivered!', 'none');
      if (!c.held) return at(c.x, c.y, c.z, 'Face the orchid crate and hold I to lift it on the beam', 'item');
      const p = DOME_PAD, flat = Math.hypot(c.x - p.x, c.z - p.z);
      return at(p.x, p.y, p.z, flat < DROP_REACH[a] + 4 ? 'Keep holding I and come down (C): set the crate on the gold pad' : 'Hold I and fly to the Flower Dome: the gold pad', 'pad');
    }
    const r = s.rig!; if (!r) return at(h.x, h.y, h.z, '', 'none');
    const q = bossGoal(g, s, h, at);
    // the red band's warning takes over the line (the marker stays on what you were doing)
    if (r.state === 'warn' && inBand(g, r.bandY, 2)) return { ...q, label: 'Red band! Go up (Space) or down (C), out of the red' };
    return q;
  },
  solids: (g, n) => { if (n !== 3) return NOSOLIDS; const r = gardensOf(g).rig; return !r ? NOSOLIDS : r.y === RIG.y ? rigSolid : sagSolid; },
  knockedOut: (g, n) => (n === 3 ? 'The kite-rig\'s red band knocked you out of the sky.' : 'Knocked out.'),
  bot: (m, seed) => gardensBot(m, seed),
};
/** the band's half-height: thicker with help off */
export const bandHalf = (g: ChapterGame) => (g.assist ? BAND.half : BAND.halfOff);
/** is the hero in (or within `more` metres of) the red band, and within its reach round the dome */
export const inBand = (g: ChapterGame, y: number, more = 0) => Math.abs(g.hero.y + BODY_Y - y) < bandHalf(g) + more && Math.hypot(g.hero.x - RIG.x, g.hero.z - RIG.z) < RIG.reach;
function bossGoal(g: ChapterGame, s: Gardens, h: ChapterGame['hero'], at: (x: number, y: number, z: number, label: string, kind: Goal['kind']) => Goal): Goal {
  const r = s.rig!;
  if (r.state === 'sag') return at(RIG.x, r.y, RIG.z, 'The kite-rig sags! Get ready to blast its core', 'drone');
  if (r.core !== null) { const d = drone(g, r.core); return at(d?.x ?? RIG.x, d?.y ?? r.y, d?.z ?? RIG.z, 'Blast the kite-rig\'s glowing core: J, or click', 'drone'); }
  const left = s.pins.filter((p) => !p.out), held = left.find((p) => g.tow?.k === 'drone' && g.tow.id === p.id);
  if (held) return at(held.x, held.y, held.z, 'Keep holding I: the pin is coming loose!', 'item');
  const p = left.reduce((q, o) => (Math.hypot(o.x - h.x, o.y - h.y, o.z - h.z) < Math.hypot(q.x - h.x, q.y - h.y, q.z - h.z) ? o : q), left[0]);
  return at(p.x, p.y, p.z, `Pull the gold pins: face one and hold I (${s.pins.length - left.length} of ${s.pins.length} out)`, 'item');
}
/** the boss's tick (4.4): the pins, the red band, the sag, the core */
function bossTick(g: ChapterGame, s: Gardens, ev: Ev[]) {
  const r = s.rig!, h = g.hero, a = g.assist ? 'assist' : 'strict';
  r.t++;
  // the pins: held on the beam for PIN_HOLD ticks (or reeled right in) and they come out
  for (const p of s.pins) {
    if (p.out) continue; const d = drone(g, p.id)!;
    if (d.state === 'defeat') p.hold = PIN_HOLD; else { calm(d, 999); d.x = p.x; d.y = p.y; d.z = p.z; if (g.tow?.k === 'drone' && g.tow.id === p.id) p.hold++; }
    if (p.hold >= PIN_HOLD) { p.out = true; if (d.state !== 'defeat') { d.state = 'defeat'; d.t = 0; } if (g.tow?.id === p.id) g.tow = null; ev.push({ k: 'hit', x: q3(p.x), y: q3(p.y), z: q3(p.z), kill: true, boss: false }); }
    else if (p.hold > 0) g.meter('pull', 'Pulling the pin', p.hold, PIN_HOLD, false, ev);
  }
  const left = s.pins.filter((p) => !p.out).length;
  if (r.core === null && r.state !== 'sag') g.meter('pins', 'Kite-rig pins left', left, s.pins.length, left === 1, ev);
  if (!s.pins.some((p) => !p.out && p.hold > 0)) g.meter('pull', '', null, 1, false, ev);
  // the last pin: the rig sags (a safe pause), then its core opens
  if (!left && r.core === null && r.state !== 'sag') { r.state = 'sag'; r.t = 0; ev.push({ k: 'phase', n: 1 }); g.meter('pins', '', null, 1, false, ev); }
  if (r.state === 'sag') { r.y = RIG.y + (RIG.sagY - RIG.y) * Math.min(1, r.t / BAND.sag); if (r.t >= BAND.sag) { r.state = 'idle'; r.t = 0; r.core = g.addDrone(RIG.x, RIG.sagY, RIG.z, { tag: 'core', hp: r.coreMax }).id; } return; }
  if (r.core !== null) {
    const d = drone(g, r.core)!; d.x = RIG.x; d.y = r.y; d.z = RIG.z; if (d.state === 'hurt' && d.t >= 14) { d.state = 'idle'; d.t = 0; } else d.t++;
    g.meter('core', 'Kite-rig core', Math.max(0, d.hp), r.coreMax, d.hp <= 3, ev);
    if (d.state === 'defeat') { r.state = 'down'; g.meter('core', '', null, 1, false, ev); g.clear(ev); return; }
  }
  // the red band: a warning at the hero's height, then a sweep round the dome
  if (r.state === 'idle' && r.t >= BAND.gap[a]) { r.state = 'warn'; r.t = 0; r.bandY = Math.max(4, h.y + BODY_Y); ev.push({ k: 'windup', a: 'sweep' }); }
  else if (r.state === 'warn' && r.t >= BAND.warn[a]) { r.state = 'sweep'; r.t = 0; ev.push({ k: 'strike', a: 'sweep' }); }
  else if (r.state === 'sweep') {
    if (inBand(g, r.bandY)) g.hurtHero(ev);
    if (r.t >= BAND.sweep[a]) { r.state = 'idle'; r.t = 0; }
  }
}

// ---- the bot: a human-delay player (makeBot's reaction delay, wobble and wall-climbing) who uses the tractor beam ----
interface Seen { x: number; y: number; z: number; yaw: number; gx: number; gy: number; gz: number; kind: string; label: string; stage: number; active: boolean; warn: boolean; bandY: number; held: boolean }
/** what each stage asks of the bot: fly into it, stand off and beam it, tow it, or blast it */
export const need = (g: ChapterGame): 'fly' | 'touch' | 'beam' | 'tow' | 'blast' | 'wait' => {
  if (!g.active) return 'fly'; const q = g.goal();
  if (g.stage === 0) return 'touch';
  if (g.stage === 2 && gardensOf(g).crate?.held) return 'tow';
  if (q.kind === 'item') return 'beam';
  if (q.kind === 'drone') return gardensOf(g).rig?.state === 'sag' ? 'wait' : 'blast';
  return 'wait';
};
/** is a point where the beam would take it: the engine's cone (VERBS.tractor, wider with help on) and range */
export function beamWouldTake(g: ChapterGame, x: number, y: number, z: number) {
  const T = VERBS.tractor, h = g.hero, [fx, fz] = fwdOf(h.yaw), dx = x - h.x, dy = y - (h.y + BODY_Y), dz = z - h.z, flat = Math.hypot(dx, dz), d = Math.hypot(flat, dy);
  if (d > T.range || d < 0.5) return false; const yaw = Math.acos(Math.max(-1, Math.min(1, (dx * fx + dz * fz) / Math.max(flat, 1e-6))));
  return (flat <= 3 || yaw <= T.cone + (g.assist ? 0.25 : 0)) && Math.atan2(Math.abs(dy), flat) <= 1.1;
}
export function gardensBot(m: Mind, seed: number): ChapterBot {
  const r = rng(seed * 53 + 11), past: Seen[] = []; let wob = 0, lag = m.delay[0], tap = 0, stuck = 0, lastX = 0, lastZ = 0, climb = 0, dodgeT = 0, dodgeUp = true, rest = false;
  return (g) => {
    const h = g.hero, q = g.goal(), s = gardensOf(g), rg = s.rig;
    past.push({ x: h.x, y: h.y, z: h.z, yaw: h.yaw, gx: q.x, gy: q.y, gz: q.z, kind: need(g), label: q.label, stage: g.stage, active: g.active, warn: rg?.state === 'warn' || rg?.state === 'sweep', bandY: rg?.bandY ?? 0, held: !!g.tow });
    if (past.length > 40) past.shift();
    if (g.t % 30 === 0) lag = m.delay[0] + Math.floor(r() * (m.delay[1] - m.delay[0] + 1));
    if (g.t % 45 === 0) wob = (r() * 2 - 1) * m.noise;
    const o = past[Math.max(0, past.length - 1 - lag)], inp: Input = { ...NONE };
    if (h.state === 'stand') { inp.up = true; return inp; }
    if (h.state !== 'fly' && h.state !== 'switch') return inp;
    let tx = o.gx, ty = o.gy, tz = o.gz, standoff = 0; const flat0 = Math.hypot(tx - h.x, tz - h.z);
    let hold = false;
    if (o.kind === 'touch') {
      ty = flat0 > 9 ? o.gy + 3 : o.gy - 0.5;
      // below the crown: out from under it first, then up past its rim, then in over the top
      if (h.y + BODY_Y < o.gy - 1.5 && flat0 < 11) { const k = 12.5 / Math.max(flat0, 0.5); tx = o.gx + (h.x - o.gx) * k; tz = o.gz + (h.z - o.gz) * k; ty = flat0 < 10 ? h.y + BODY_Y : o.gy + 3; hold = flat0 >= 10; }
    }
    if (o.kind === 'beam' || o.kind === 'blast' || o.kind === 'wait') {
      // stand off: back along the line from the target to the hero (out from the dome's middle for a pin), level with it
      standoff = o.kind === 'beam' ? 16 : 28; let ox = h.x - o.gx, oz = h.z - o.gz;
      if (o.stage === 3 && o.kind === 'beam') { ox = o.gx - CLOUD.x; oz = o.gz - CLOUD.z; }
      const L = Math.hypot(ox, oz) || 1; tx = o.gx + ox / L * standoff; tz = o.gz + oz / L * standoff; ty = o.kind === 'beam' ? o.gy : Math.max(o.gy - 4, 24);
      if (o.stage === 3 && Math.hypot(h.x - CLOUD.x, h.z - CLOUD.z) < 30 && Math.hypot(h.x - tx, h.z - tz) > 12) ty = Math.max(ty, 36); // round the dome, not through it
    }
    if (o.kind === 'tow') { const p = DOME_PAD, fl = Math.hypot(p.x - h.x, p.z - h.z); tx = p.x; tz = p.z; ty = fl > 6 ? p.y + 10 : p.y + 3; }
    const flat = Math.hypot(tx - h.x, tz - h.z), aimX = standoff ? o.gx : tx, aimZ = standoff ? o.gz : tz;
    let face = standoff && flat < 6 ? Math.atan2(-(aimX - h.x), -(aimZ - h.z)) : Math.atan2(-(tx - h.x), -(tz - h.z));
    if (flat < 1.5 && !standoff) face = h.yaw;
    const turn = wrap(face + wob - h.yaw); if (Math.abs(turn) > 0.08) inp.turn = turn > 0 ? -1 : 1;
    // strafe-free, direct flight: W when roughly facing the way, never W past the spot
    const go = !hold && (standoff ? flat > 2 : o.kind === 'touch' ? flat > 0.6 : flat > 1);
    if (go) { const [fx, fz] = fwdOf(h.yaw), along = ((tx - h.x) * fx + (tz - h.z) * fz) / Math.max(flat, 1e-6); if (Math.abs(turn) < 0.7 || standoff) { if (along > 0.3) inp.mx = 1; else if (along < -0.3 && standoff) inp.mx = -1; } }
    if (m.boost && flat > 40 && Math.abs(turn) < 0.3 && o.kind !== 'tow') inp.boost = true;
    const dy = ty - (h.y + BODY_Y); if (dy > 1) inp.up = true; else if (dy < -1) inp.down = true;
    // the beam: held while what it would take is the one asked for (and always while towing); with the power bar empty, let
    // go until it has filled up again (it refills only while nothing draws on it)
    if (g.power <= 1 && !g.tow) rest = true; else if (g.power >= g.powerMax * 0.7) rest = false;
    if (!rest && o.kind === 'beam' && beamWouldTake(g, o.gx, o.gy, o.gz)) inp.tractor = true;
    if (!rest && (o.kind === 'tow' || (o.kind === 'beam' && o.held))) inp.tractor = true;
    // reeling something in: stay put and keep it in front
    if (o.kind === 'beam' && o.held && g.tow) { inp.mx = 0; inp.up = inp.down = false; inp.boost = false; const t2 = wrap(Math.atan2(-(o.gx - h.x), -(o.gz - h.z)) - h.yaw); inp.turn = Math.abs(t2) > 0.1 ? (t2 > 0 ? -1 : 1) : 0; }
    // the red band (its warning, then the sweep), seen late: keep out of it (a careless player doesn't), on the side nearer where you're going
    if (m.dodge !== false && o.warn) {
      const by = h.y + BODY_Y, gap = bandHalf(g) + 2.5;
      if (dodgeT === 0) { dodgeT = 1; dodgeUp = by > o.bandY ? true : o.bandY < 12 ? true : by < o.bandY - gap ? false : ty > o.bandY; }
      if (dodgeUp && by < o.bandY + gap) { inp.up = true; inp.down = false; } else if (!dodgeUp && by > o.bandY - gap) { inp.down = true; inp.up = false; }
      else if (dodgeUp && by + (inp.down ? -1 : 0) < o.bandY + gap + 1 && inp.down) inp.down = false;
      else if (!dodgeUp && inp.up && by > o.bandY - gap - 1) inp.up = false;
    } else dodgeT = 0;
    // the core: tap J when it is roughly in front
    if (o.kind === 'blast') { const [fx, fz] = fwdOf(h.yaw), ax = o.gx - h.x, az = o.gz - h.z, L = Math.hypot(ax, az); if (L < 80 && (ax * fx + az * fz) / Math.max(L, 1e-6) > 0.8 && ++tap >= m.tap) { tap = 0; inp.fire = true; } }
    if (g.t % 30 === 0) { const mv = Math.hypot(h.x - lastX, h.z - lastZ); stuck = inp.mx && mv < 2 ? stuck + 1 : 0; lastX = h.x; lastZ = h.z; if (stuck >= 2) climb = 50; }
    if (climb > 0) { climb--; inp.up = true; inp.down = false; }
    return inp;
  };
}

export const CHAPTER: Chapter = {
  n: 4, id: 'gardens', district: 'gardens', name: 'Grove lights', station: 'gardens-mrt', ready: false,
  kaki: { open: 'Order placed! Supertree lights × 18.', done: 'Order failed.', next: 'Rerouting to: Kallang.' },
  stages: STAGES_4,
  rules,
};
