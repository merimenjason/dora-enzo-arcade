// Skyline Guardians, chapter 5: Match day (docs/skyline-chapters.md, 'Chapter 5'). Packet C-kallang owns this file
// and fills in the stages (StageSpec) and the rules (ChapterRules) through the kit in lib/skyline-story-kit.ts; it never
// edits lib/skyline-game.ts or lib/skyline-ai.ts. The contract is in docs/skyline-chapters.md, 'P0 contracts'. It stays
// `ready: false` (shown as 'Coming soon') until packet I turns it on.
//
// Kaki has ordered the National Stadium's match ball. Four stages, one new idea each:
//  1. Basin race: a rival in the race. Fly 8 gold hoops round the Kallang Basin before Kaki's fastest rider; losing is
//     "So close! Again?", never a knock-out.
//  2. Armoured haulers: tap U to crack armour. The Workshop lends the Rocket pods here; blasts clang off the haulers'
//     shells, one volley locks up to four and cracks them, then a blast downs each.
//  3. Capsule hop: land on a moving pad. A Flyer capsule's roof rises with the wheel (about 1.4 m/s); land on it, the
//     engineer climbs on, land at the Flyer terminal.
//  4. Boss, the roof-crawler: get in while the gap is open. The stadium's roof slides open for a while every 20 s; fly in
//     and blast the crawler. While it is shut a hero inside is sprayed (a red column, as the crane-mech's slam).
// Pure numbers, no DOM. Each game's stage state lives in a WeakMap here, so a seed replays the chapter exactly.
import type { Drone, Ev, Goal, Input, Pad, Shape } from './skyline-game.js';
import type { Mind } from './skyline-ai.js';
import type { ChapterGame } from './skyline-story.js';
import type { Chapter, ChapterBot, ChapterRules, StageSpec } from './skyline-story-kit.js';

const TPS = 60, DT = 1 / TPS, BODY_Y = 1.0, PI = Math.PI;
const wrap = (a: number) => { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; };
const fwd = (yaw: number): [number, number] => [-Math.sin(yaw), -Math.cos(yaw)];
/** the yaw that faces from (x, z) towards (tx, tz) (the game's: forward is -z at yaw 0) */
const yawTo = (x: number, z: number, tx: number, tz: number) => Math.atan2(-(tx - x), -(tz - z));
const r1 = (v: number) => Math.round(v * 10) / 10;

// ---- the places ----
/** the Kallang Basin (the district's water ellipse) and the race's hoops round it, anticlockwise from the station side */
export const BASIN = { x: 165, z: -235, rx: 60, rz: 45 };
const HOOP_AT = [60, 105, 150, 195, 240, 285, 330, 15];
export const HOOPS: [number, number, number][] = HOOP_AT.map((a, i) => [r1(BASIN.x + 50 * Math.cos(a * PI / 180)), i % 2 ? 12 : 9, r1(BASIN.z + 36 * Math.sin(a * PI / 180))]);
/** the hoop's reach (as chapter 1's rings: 7.5 with help on, 5.5 off) */
export const HOOP_R = { assist: 7.5, strict: 5.5 };
/** the rival rider's speed (the hero flies 15), and its lane: the hoops' line pushed out this far, so it never cuts a hoop */
export const RIDER = { assist: 12.5, strict: 14, lane: 6 };
const RACE_START: [number, number, number] = [216, 10, -186];
/** the rider's line: from beside the start, through the outer lane past every hoop */
const LANE: [number, number, number][] = [[RACE_START[0] + 4, RACE_START[1] + 2, RACE_START[2] + 3], ...HOOP_AT.map((a, i): [number, number, number] => [BASIN.x + (50 + RIDER.lane) * Math.cos(a * PI / 180), HOOPS[i][1] + 2, BASIN.z + (36 + RIDER.lane) * Math.sin(a * PI / 180)])];
const LANE_AT: number[] = LANE.map(() => 0); for (let i = 1; i < LANE.length; i++) LANE_AT[i] = LANE_AT[i - 1] + Math.hypot(LANE[i][0] - LANE[i - 1][0], LANE[i][1] - LANE[i - 1][1], LANE[i][2] - LANE[i - 1][2]);
export const LANE_LEN = LANE_AT[LANE_AT.length - 1];
/** where along its lane the rider is after `m` metres */
export function riderAt(m: number): [number, number, number, number] {
  const d = Math.max(0, Math.min(LANE_LEN, m)); let i = 1; while (i < LANE.length - 1 && LANE_AT[i] < d) i++;
  const a = LANE[i - 1], b = LANE[i], k = (d - LANE_AT[i - 1]) / Math.max(1e-6, LANE_AT[i] - LANE_AT[i - 1]);
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, yawTo(a[0], a[2], b[0], b[2])];
}

/** the haulers' loop over the north of the basin, and how many (help on and off); each carries a piece of the crate */
export const HAUL = { x: 172, y: 21, z: -168, r: 9, w: 0.22, hp: 3, assist: 4, strict: 6 };

/** the Singapore Flyer's hub (the wheel turns in the x-y plane at z -140), the marked capsule's track (hung off the wheel's
 *  north face, `face` metres out, so a hero on its roof is clear of the rim and the legs) and its roof pad */
export const WHEEL = { x: 95, y: 30, z: -140, r: 29.5, roof: 2.3, from: -50 * PI / 180, face: -6.5 };
/** the capsule's roof moves about 1.4 m/s along the wheel */
export const CAPSULE = { speed: 1.4, assist: 5, strict: 4 };
export const capsuleAt = (t: number): [number, number, number] => { const a = WHEEL.from + (CAPSULE.speed / WHEEL.r) * (t / TPS); return [WHEEL.x + WHEEL.r * Math.cos(a), WHEEL.y + WHEEL.r * Math.sin(a), WHEEL.z + WHEEL.face]; };
/** the Flyer terminal's roof, where the engineer is dropped off (a Kallang pad in Free Flight's city) */
export const TERMINAL = 'flyer';

/** the National Stadium (its dome, as lib/skyline-districts.ts has it) and the boss's numbers */
export const STADIUM = { x: 265, z: -215, rx: 40, ry: 26, rz: 40 };
export const ROOF = {
  /** the opening's radius, and how long it takes to slide shut (ticks) */
  gap: 13, shut: 60,
  /** a cycle: the roof opens for `open` seconds every `every` seconds; the first opening comes `first` seconds in */
  every: 20, first: 6, open: { assist: 8, strict: 5 },
  hits: { assist: 10, strict: 18 },
  /** the spray while the roof is shut: every so often, its warning, and the red column's radius */
  spray: { assist: 4.5, strict: 3 }, warn: { assist: 1.8, strict: 1.2 }, sprayR: 5,
  /** the safe pause at each phase change (ticks) */
  safe: 90,
};
/** where the crawler clings, under the roof just off the gap; and the gap's middle, where the marker sits */
export const CRAWLER: [number, number, number] = [STADIUM.x + 9, 17, STADIUM.z];
export const GAP: [number, number, number] = [STADIUM.x, STADIUM.ry, STADIUM.z];

// ---- per-game state ----
interface St {
  hoop: number; rider: number; done: boolean;
  aboard: boolean; capsule: Pad;
  shell: Extract<Shape, { k: 'shell' }>; base: Shape[] | null; crawler: Drone | null; spray: { t: number; x: number; z: number } | null; sprayCd: number; safe: number; phase: number;
  capsuleList?: Pad[];
}
const ST = new WeakMap<ChapterGame, St>();
const st = (g: ChapterGame): St => {
  let s = ST.get(g);
  if (!s) {
    s = { hoop: 0, rider: 0, done: false, aboard: false, capsule: { id: 'flyer-capsule', name: 'the marked Flyer capsule', x: 0, y: 0, z: 0, r: CAPSULE.assist },
      shell: { k: 'shell', x: STADIUM.x, z: STADIUM.z, rx: STADIUM.rx, ry: STADIUM.ry, rz: STADIUM.rz, t: 1.2, hole: 0 }, base: null, crawler: null, spray: null, sprayCd: 0, safe: 0, phase: 0 };
    ST.set(g, s);
  }
  return s;
};
const A = (g: ChapterGame) => g.assist;

// ---- the roof: ChapterGame flies the chapter over Free Flight's solids, which have the stadium as a solid dome. In the
// boss stage the dome is swapped for a hollow shell (its oculus is the roof's gap), on the game's own copy of the list, and
// swapped back for every other stage and after the win. Nothing outside this game sees it.
type Bases = { baseSolids: Shape[] };
const isDome = (s: Shape) => s.k === 'dome' && s.x === STADIUM.x && s.z === STADIUM.z;
function roofIn(g: ChapterGame, on: boolean) {
  const s = st(g), b = g as unknown as Bases;
  if (!s.base) s.base = b.baseSolids;
  b.baseSolids = on ? s.base.map((q) => (isDome(q) ? s.shell : q)) : s.base;
}
/** ticks into the roof's cycle: open in its last `open` seconds */
export function roofOf(assist: boolean, t: number) {
  const P = ROOF.every * TPS, open = (assist ? ROOF.open.assist : ROOF.open.strict) * TPS, t0 = ROOF.first * TPS;
  if (t < t0) return { open: false, left: Math.ceil((t0 - t) / TPS), since: 1e9 };
  const k = (t - t0) % P, isOpen = k < open;
  return { open: isOpen, left: Math.ceil((isOpen ? open - k : P - k) / TPS), since: isOpen ? 0 : k - open };
}
/** is a point inside the stadium's bowl (under the roof) */
export const inBowl = (x: number, y: number, z: number) => y >= 0 && ((x - STADIUM.x) / STADIUM.rx) ** 2 + (y / STADIUM.ry) ** 2 + ((z - STADIUM.z) / STADIUM.rz) ** 2 < 1;
/** in the gap: over the opening, below the dome's top plus a little (blasts from here reach the crawler) */
const inGap = (x: number, y: number, z: number) => Math.hypot(x - STADIUM.x, z - STADIUM.z) < ROOF.gap && y < STADIUM.ry + 6;

// ---- the stages ----
const near = (g: ChapterGame, [x, y, z]: [number, number, number], r: number) => Math.hypot(g.hero.x - x, g.hero.y + BODY_Y - y, g.hero.z - z) < r;
const at = ([x, y, z]: readonly number[], label: string, kind: Goal['kind']): Goal => ({ x, y, z, label, kind });
const live = (g: ChapterGame, tag: string) => g.drones.filter((d) => d.tag === tag && d.state !== 'defeat');

const S1_START: [number, number, number, number] = [...RACE_START, yawTo(RACE_START[0], RACE_START[2], HOOPS[0][0], HOOPS[0][2])];
const S2_START: [number, number, number, number] = [206, 18, -196, yawTo(206, -196, HAUL.x, HAUL.z)];
const S3_START: [number, number, number, number] = [150, 22, -152, yawTo(150, -152, WHEEL.x + 20, WHEEL.z)];
const S4_START: [number, number, number, number] = [212, 34, -196, yawTo(212, -196, STADIUM.x, STADIUM.z)];
const STAGES: StageSpec[] = [
  { id: 'kallang-1', name: 'Basin race', idea: 'A rival in the race',
    news: 'Kaki\'s fastest rider bets it can lap the Kallang Basin before a Guardian. Fly the 8 gold hoops round the basin before it does!',
    keys: 'WASD fly · Space up · C down · Shift boost · the bright hoop is next', beacon: [RACE_START[0], RACE_START[1], RACE_START[2]], start: S1_START },
  { id: 'kallang-2', name: 'Armoured haulers', idea: 'Tap U to crack armour', lends: 'pods',
    news: 'Kaki\'s haulers carry the match ball\'s crate in riveted shells, and blasts just clang off. The Workshop lends you its Rocket pods: one tap of U locks up to four haulers and cracks them, then blast them.',
    keys: 'U: rockets (lock up to four) · then J blasts the cracked ones', beacon: [S2_START[0], S2_START[1], S2_START[2]], start: S2_START },
  { id: 'kallang-3', name: 'Capsule hop', idea: 'Land on a moving pad',
    news: 'A Singapore Flyer engineer is stuck in a capsule going round. Land on the marked capsule\'s roof as the wheel lifts it, then bring the engineer to the Flyer terminal.',
    keys: 'Over the capsule: hold C to land · Space takes off', beacon: [S3_START[0], S3_START[1], S3_START[2]], start: S3_START },
  { id: 'kallang-4', name: 'Boss: the roof-crawler', idea: 'Get in while the gap is open',
    news: 'Kaki\'s roof-crawler clings under the National Stadium\'s roof with the match ball. The roof slides open for a while every 20 seconds: fly in through the gap and blast it. Red means move!',
    keys: 'Fly in through the gold gap · J blast · a red column: fly sideways (A or D)', beacon: [S4_START[0], S4_START[1], S4_START[2]], start: S4_START },
];

const NOPADS: Pad[] = [];
const rules: ChapterRules = {
  begin(g, n) {
    const s = st(g); roofIn(g, n === 3);
    s.hoop = 0; s.rider = 0; s.done = false; s.aboard = false; s.crawler = null; s.spray = null; s.sprayCd = 0; s.safe = 0; s.phase = 0; s.shell.hole = 0;
    if (n === 0) g.pop('Kaki\'s rider: "First round the basin wins. Ready, set, deliver!"', 'kaki');
    if (n === 1) {
      const k = A(g) ? HAUL.assist : HAUL.strict;
      for (let i = 0; i < k; i++) { const a = (i / k) * 2 * PI; g.addDrone(HAUL.x + HAUL.r * Math.cos(a), HAUL.y + (i % 2) * 2, HAUL.z + HAUL.r * Math.sin(a), { tag: 'hauler', hp: HAUL.hp, armour: true, parcel: true }); }
      g.meter('haulers', 'Haulers', k, k);
    }
    if (n === 2) { s.capsule.r = A(g) ? CAPSULE.assist : CAPSULE.strict; const [x, y, z] = capsuleAt(0); Object.assign(s.capsule, { x, y: y + WHEEL.roof, z }); }
    if (n === 3) {
      const hp = A(g) ? ROOF.hits.assist : ROOF.hits.strict;
      s.crawler = g.addDrone(CRAWLER[0], CRAWLER[1], CRAWLER[2], { tag: 'crawler', hp, boss: true, shell: true });
      g.meter('crawler', 'Roof-crawler', hp, hp);
      g.pop('Your match ball is inside the stadium. The roof opens soon!', 'kaki');
    }
  },
  tick(g, n, ev) {
    const s = st(g), h = g.hero;
    for (const d of g.drones) { d.t++; if (d.state === 'hurt' && d.t > 16) { d.state = d.prev === 'hurt' ? 'idle' : d.prev; d.t = 0; } }
    if (n === 0) {
      if (!s.done) s.rider += (A(g) ? RIDER.assist : RIDER.strict) * DT;
      const [x, y, z] = HOOPS[s.hoop];
      if (Math.hypot(h.x - x, h.y + BODY_Y - y, h.z - z) < (A(g) ? HOOP_R.assist : HOOP_R.strict)) {
        s.hoop++; g.stats.rings++; g.pop(`Hoop ${s.hoop} of ${HOOPS.length}`); // not a 'ring' event: the page and scene read that as chapter 1's RINGS
        if (s.hoop === HOOPS.length) { s.done = true; g.clear(ev); return; }
      }
      if (s.rider >= LANE_LEN) { s.done = true; g.fail('So close! Kaki\'s rider got there first. Again?', ev); }
      return;
    }
    if (n === 1) {
      HAUL_MOVE(g);
      const left = live(g, 'hauler').length, k = A(g) ? HAUL.assist : HAUL.strict;
      g.meter('haulers', 'Haulers', left, k, false, ev);
      if (!left) { g.pop('Crate dropped! The match ball is safe… for now.', 'kaki'); g.clear(ev); }
      return;
    }
    if (n === 2) {
      const [x, y, z] = capsuleAt(g.stageT); g.mover(s.capsule, x, y + WHEEL.roof, z);
      return;
    }
    if (n === 3) {
      const c = s.crawler!; if (g.tow && g.tow.id === c.id) g.tow = null;
      if (c.state === 'defeat') { roofIn(g, false); g.clear(ev); return; }
      const roof = roofOf(A(g), g.stageT), inside = inBowl(h.x, h.y + BODY_Y, h.z), there = inside || inGap(h.x, h.y + BODY_Y, h.z);
      // the gap: open, then sliding shut over ROOF.shut ticks (a hero half in it is pushed whichever way they are)
      s.shell.hole = roof.open ? ROOF.gap : Math.max(0, ROOF.gap * (1 - roof.since / ROOF.shut));
      if (s.safe > 0) s.safe--;
      c.shell = !(roof.open && there) || s.safe > 0;
      // the crawler scuttles a little under the roof
      c.x = CRAWLER[0] + Math.sin(g.stageT / 70) * 3; c.z = CRAWLER[2] + Math.cos(g.stageT / 90) * 4; c.face = yawTo(c.x, c.z, h.x, h.z) + PI;
      const hp = c.hp, max = A(g) ? ROOF.hits.assist : ROOF.hits.strict, ph = hp <= max / 3 ? 2 : hp <= (max * 2) / 3 ? 1 : 0;
      g.meter('crawler', 'Roof-crawler', Math.max(0, hp), max, ph === 2, ev);
      if (ph > s.phase) { s.phase = ph; s.safe = ROOF.safe; s.spray = null; s.sprayCd = Math.round((A(g) ? ROOF.spray.assist : ROOF.spray.strict) * TPS); ev.push({ k: 'phase', n: ph }); g.pop(ph === 1 ? 'Delivery delayed. Rider is upset 😠' : 'Your rider is almost out of battery!', 'kaki'); }
      // shut (or shutting) with a hero inside: the crawler sprays a red column where they are, and strikes after the warning
      if (s.spray) {
        if (--s.spray.t <= 0) { ev.push({ k: 'strike', a: 'slam' }); if (Math.hypot(h.x - s.spray.x, h.z - s.spray.z) < ROOF.sprayR + 1.1 && inBowl(h.x, h.y + BODY_Y, h.z)) g.hurtHero(ev); s.spray = null; }
      } else if (!roof.open && inside && s.safe === 0 && --s.sprayCd <= 0) {
        s.sprayCd = Math.round((A(g) ? ROOF.spray.assist : ROOF.spray.strict) * TPS);
        s.spray = { t: Math.round((A(g) ? ROOF.warn.assist : ROOF.warn.strict) * TPS), x: h.x, z: h.z }; ev.push({ k: 'windup', a: 'slam' });
      }
      if (roof.open) { s.sprayCd = Math.min(s.sprayCd, 90); s.spray = null; }
    }
  },
  goal(g, n) {
    const s = st(g), h = g.hero;
    if (n === 0) {
      const k = Math.min(s.hoop, HOOPS.length - 1), place = progressOf(g) >= s.rider ? '1st' : '2nd';
      return at(HOOPS[k], `Hoop ${k + 1} of ${HOOPS.length}: beat Kaki's rider · You ${place}`, 'ring');
    }
    if (n === 1) {
      const ds = live(g, 'hauler'); if (!ds.length) return at([HAUL.x, HAUL.y, HAUL.z], 'Crate dropped!', 'none');
      let d = ds[0], bd = Infinity; for (const q of ds) { const v = Math.hypot(q.x - h.x, q.y - h.y, q.z - h.z) + (q.armour ? 0 : -1000); if (v < bd) { bd = v; d = q; } }
      if (!d.armour) return at([d.x, d.y, d.z], `Cracked! Blast it: J (${ds.length} left)`, 'drone');
      if (g.podCd > 0 || g.power < 40) return at([d.x, d.y, d.z], `Armoured! Rockets reloading: then tap U (${ds.length} left)`, 'drone');
      return at([d.x, d.y, d.z], `Armoured! Face them and tap U for rockets (${ds.length} left)`, 'drone');
    }
    if (n === 2) {
      const c = s.capsule;
      if (!s.aboard) {
        if (h.state === 'stand' && h.pad === c.id) return at([c.x, c.y, c.z], 'The engineer is climbing on…', 'pad');
        if (g.padUnder()?.id === c.id) return at([c.x, c.y, c.z], 'Hold C to land on the capsule\'s roof', 'pad');
        return at([c.x, c.y, c.z], 'Fly over the marked capsule as the wheel lifts it', 'pad');
      }
      const p = g.padOf(TERMINAL);
      if (h.state === 'stand') return at([p.x, p.y, p.z], 'Engineer aboard! Space to take off, then land at the Flyer terminal', 'pad');
      if (g.padUnder()?.id === TERMINAL) return at([p.x, p.y, p.z], 'Hold C to land and drop the engineer off', 'pad');
      return at([p.x, p.y, p.z], 'Fly the engineer to the Flyer terminal pad', 'pad');
    }
    const c = s.crawler; if (!c || c.state === 'defeat') return at(GAP, 'The roof-crawler is going down!', 'none');
    const roof = roofOf(A(g), g.stageT), inside = inBowl(h.x, h.y + BODY_Y, h.z), there = inside || inGap(h.x, h.y + BODY_Y, h.z);
    if (s.spray && inside) { const inRed = Math.hypot(h.x - s.spray.x, h.z - s.spray.z) < ROOF.sprayR + 1.1; return at([s.spray.x, 4, s.spray.z], inRed ? 'Red column! You are in it: fly sideways (A or D)' : 'Red column: you are clear, stay out of it', 'boss'); }
    if (s.safe > 0) return at([c.x, c.y, c.z], 'It\'s rattled! Get ready', 'boss');
    if (roof.open && there) return at([c.x, c.y, c.z], `Blast the crawler: J (${roof.left} s before the roof shuts)`, 'boss');
    if (roof.open) return at(GAP, `The roof is opening: fly in! (${roof.left} s)`, 'ring');
    if (inside) return at([c.x, c.y, c.z], `The roof is shut: keep clear of the red spray (opens in ${roof.left} s)`, 'boss');
    return at(GAP, `The roof opens in ${roof.left} s: wait by the gold ring`, 'ring');
  },
  landed(g, n, p, ev) {
    const s = st(g);
    if (n !== 2) return;
    if (p.id === s.capsule.id && !s.aboard) { s.aboard = true; g.carrying = true; ev.push({ k: 'catch' }); g.pop('The engineer climbs on: "Terima kasih! Get me down lah!"'); }
    else if (p.id === TERMINAL && s.aboard) { g.carrying = false; ev.push({ k: 'deliver', pad: p.id }); g.clear(ev); }
  },
  pads(g, n) { return n === 2 ? (st(g).capsuleList ??= [st(g).capsule]) : NOPADS; },
  knockedOut(g, n) { return n === 3 ? 'The roof-crawler sprayed you out of the sky.' : 'Knocked out.'; },
  bot: (m, seed) => kallangBot(m, seed),
};

/** the haulers' slow loop (they don't attack: the stage's one idea is the rockets) */
function HAUL_MOVE(g: ChapterGame) {
  const ds = g.drones.filter((d) => d.tag === 'hauler'), k = ds.length;
  ds.forEach((d, i) => {
    if (d.state === 'defeat') { d.y = Math.max(0.5, d.y - 6 * DT); return; }
    const a = (i / k) * 2 * PI + HAUL.w * (g.stageT / TPS);
    const x = HAUL.x + HAUL.r * Math.cos(a), z = HAUL.z + HAUL.r * Math.sin(a), y = HAUL.y + (i % 2) * 2 + Math.sin(g.stageT / 40 + i) * 0.6;
    d.face = yawTo(d.x, d.z, x, z); d.x = x; d.y = y; d.z = z; if (d.state === 'idle') d.state = 'move';
  });
}

/** how far round the race the hero is, in the rider's metres (for the place tag) */
export function progressOf(g: ChapterGame): number {
  const s = st(g), h = g.hero; if (s.hoop >= HOOPS.length) return LANE_LEN;
  const k = s.hoop + 1, from = LANE_AT[k - 1], to = LANE_AT[k], [x, y, z] = HOOPS[s.hoop], d = Math.hypot(h.x - x, h.y - y, h.z - z);
  return Math.max(from, to - d * ((to - from) / Math.max(1, Math.hypot(LANE[k][0] - LANE[k - 1][0], LANE[k][2] - LANE[k - 1][2]))));
}
/** for the scene and tests: the race, the capsule, the roof */
export const view = (g: ChapterGame) => {
  const s = st(g), roof = roofOf(g.assist, g.stageT);
  return { hoop: s.hoop, rider: riderAt(s.rider), riderM: s.rider, you: progressOf(g), aboard: s.aboard, capsule: s.capsule, roof, hole: s.shell.hole, spray: s.spray, safe: s.safe, crawler: s.crawler };
};

// ---- the bot: a human-delay player (it sees everything `lag` ticks late, aims with a wobble, uses only the keys a person
// has) who reads the goal line and the marker, as the page shows them ----
const NONE_IN: Input = { mx: 0, sx: 0, up: false, down: false, boost: false, turn: 0, look: 0, fire: false, swap: false };
interface Seen { gx: number; gy: number; gz: number; kind: string; label: string; stage: number; active: boolean }
export function kallangBot(m: Mind, seed: number): ChapterBot {
  let q = (seed * 2654435761) >>> 0; const r = () => { q = (q * 1664525 + 1013904223) >>> 0; return q / 4294967296; };
  const past: Seen[] = []; let lag = m.delay[0], wob = 0, tapT = 0, podT = 0, side = 1, sideT = 0, stuck = 0, lx = 0, lz = 0, climb = 0;
  return (g) => {
    const h = g.hero, goal = g.goal();
    past.push({ gx: goal.x, gy: goal.y, gz: goal.z, kind: goal.kind, label: goal.label, stage: g.stage, active: g.active }); if (past.length > 60) past.shift();
    if (g.t % 30 === 0) lag = m.delay[0] + Math.floor(r() * (m.delay[1] - m.delay[0] + 1));
    if (g.t % 45 === 0) wob = (r() * 2 - 1) * m.noise;
    const s = past[Math.max(0, past.length - 1 - lag)], inp: Input = { ...NONE_IN };
    if (h.state === 'stand') { if (!s.label.startsWith('The engineer is climbing')) inp.up = true; return inp; }
    if (h.state !== 'fly' && h.state !== 'switch') return inp;
    let tx = s.gx, ty = s.gy, tz = s.gz; const flat = Math.hypot(tx - h.x, tz - h.z);
    let face = yawTo(h.x, h.z, tx, tz), go = true, standOff = 0;
    if (s.kind === 'pad') ty = flat > 10 ? Math.max(s.gy + 6, Math.min(h.y, s.gy + 20)) : s.gy + 3.5;
    if (s.kind === 'drone') { standOff = 24; ty = s.gy - BODY_Y; }
    const boss = g.active && g.stage === 3 && s.stage === 3;
    if (boss) {
      const inside = inBowl(h.x, h.y + BODY_Y, h.z);
      if (s.label.startsWith('Red column! You are in it')) { if (m.dodge !== false) { if (sideT <= 0) { side = r() < 0.5 ? -1 : 1; sideT = 50; } sideT--; inp.sx = side; go = false; tx = h.x; tz = h.z; ty = h.y; } }
      else if (s.label.startsWith('The roof is opening') || (s.label.startsWith('Blast') && !inside && Math.hypot(h.x - STADIUM.x, h.z - STADIUM.z) > 4)) {
        // over the gap, then down into the bowl
        const d = Math.hypot(GAP[0] - h.x, GAP[2] - h.z); tx = GAP[0]; tz = GAP[2]; ty = d > 6 ? GAP[1] + 6 : 12;
        if (d < 6) { go = false; face = yawTo(h.x, h.z, CRAWLER[0], CRAWLER[2]); }
      } else if (s.label.startsWith('Blast')) { standOff = 9; ty = CRAWLER[1] - 4; }
      else if (s.label.startsWith('The roof opens')) { tx = GAP[0] - 16; tz = GAP[2]; ty = GAP[1] + 10; face = yawTo(h.x, h.z, GAP[0], GAP[2]); }
      else if (inside) { go = false; tx = h.x; tz = h.z; ty = 10; }
    }
    if (standOff) { face = yawTo(h.x, h.z, tx, tz); if (flat < standOff - 4) inp.mx = -1; }
    const turn = wrap(face + wob - h.yaw); if (Math.abs(turn) > 0.08) inp.turn = turn > 0 ? -1 : 1;
    const dist = Math.hypot(tx - h.x, tz - h.z);
    if (go && !inp.mx) inp.mx = Math.abs(turn) < 0.7 && dist > (s.kind === 'pad' ? 1.5 : standOff || 0.5) ? 1 : 0;
    if (m.boost && dist > 40 && Math.abs(turn) < 0.3 && s.kind !== 'drone') inp.boost = true;
    const dy = ty - (h.y + (s.kind === 'pad' ? 0 : BODY_Y)); if (dy > 1) inp.up = true; else if (dy < -1) inp.down = true;
    if (s.kind === 'pad' && flat < 3 && h.y >= s.gy - 1 && g.active) { inp.down = true; inp.up = false; inp.mx = 0; }
    if (g.t % 30 === 0) { const mv = Math.hypot(h.x - lx, h.z - lz); stuck = inp.mx && mv < 2 ? stuck + 1 : 0; lx = h.x; lz = h.z; if (stuck >= 2 && !boss) climb = 50; }
    if (climb > 0) { climb--; inp.up = true; inp.down = false; }
    // rockets when the line says so (U), blasts at a drone or the crawler roughly in front (J), every m.tap ticks
    const [fx, fz] = fwd(h.yaw), ax = s.gx - h.x, az = s.gz - h.z, L = Math.hypot(ax, az), ahead = L < 80 && (ax * fx + az * fz) / Math.max(L, 1e-6) > 0.8;
    if (s.label.includes('tap U') && !s.label.includes('reloading') && ahead && L < 60 && ++podT >= m.tap) { podT = 0; inp.pods = true; }
    else if ((s.kind === 'drone' || (boss && s.label.startsWith('Blast'))) && !s.label.includes('tap U') && !s.label.includes('reloading') && ahead && ++tapT >= m.tap) { tapT = 0; inp.fire = true; }
    return inp;
  };
}

export const CHAPTER: Chapter = {
  n: 5, id: 'kallang', district: 'kallang', name: 'Match day', station: 'stadium-mrt', ready: false,
  kaki: { open: 'Order placed! 1 × match ball. Pickup: National Stadium.', done: 'Order failed.', next: 'Rerouting to: Sentosa.' },
  stages: STAGES,
  rules,
};
