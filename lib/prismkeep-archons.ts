// Shared, deterministic arena geometry. The renderer reads the same shapes as the damage checks.
import type { EnemyEntity as Enemy, PreviewSegment as Ray, PrismkeepState as Game } from './prismkeep-game.js';

export const MATERIALS = [
  'Amber Pinion',
  'Sun Halo',
  'Sapphire Antler',
  'Escapement',
  'Furnace Plate',
  'Ruby Heart',
  'Constellation Ring',
  'Solar Core',
] as const;

export const HINTS = [
  'Sever a wing to make a mirror. Bank through the halo to break it.',
  'Cut the antlers to slow the pendulums. Your last slice comes back in red.',
  'Slice across a fist as it falls. A counter drives it back into his armour.',
  'Break the orbiting stars. Dodge the red copy of your own rose.',
] as const;

type Point = { x: number; y: number };
type Rotor = Point & { id: number; swing: number; lock: number; heat: number };
export interface Part extends Point {
  hp: number;
  max: number;
  radius: number;
  flash: number;
}
export type Shape = 'sweep' | 'echo' | 'fist' | 'fissure' | 'rewind' | 'burst' | 'fallen' | 'charge' | 'orbit' | 'star' | 'bolt';
export interface Mark extends Ray {
  kind: Shape;
  age: number;
  warn: number;
  life: number;
  r: number;
  arc: number;
  fired: boolean;
}
export interface ArchonState {
  parts: Part[];
  threats: Mark[];
  rotors: Rotor[];
  panes: Point[];
  attack: string;
  attacks: number;
  open: number;
  reverse: number;
  stage: number;
  clock: number;
  last: Ray[];
  past: Point[];
  counter: number;
  layout: number;
  copies: number;
}
export function createArchon(): ArchonState {
  return {
    parts: [],
    threats: [],
    rotors: [],
    panes: [],
    attack: '',
    attacks: 0,
    open: 0,
    reverse: 0,
    stage: 0,
    clock: 0,
    last: [],
    past: [],
    counter: 0,
    layout: 0,
    copies: 0,
  };
}

const { cos, sin, PI, hypot, max, min, atan2 } = Math;
const clamp = (v: number, lo: number, hi: number) => max(lo, min(hi, v));
const pos = (x: number, y: number) => ({ x, y });
const dist = (p: Point, a: Point) => hypot(p.x - a.x, p.y - a.y);
const boss = (s: Game) => s.enemies.find((e) => e.isBoss && e.alive);
const bypass = (s: Game) => s.chamberKind === 'puzzle' || s.mode === 'puzzle';

export function gap(p: Point, ray: Ray): number {
  const dx = ray.x2 - ray.x1,
    dy = ray.y2 - ray.y1;
  const f = clamp(((p.x - ray.x1) * dx + (p.y - ray.y1) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return hypot(p.x - ray.x1 - f * dx, p.y - ray.y1 - f * dy);
}
export const reversed = (s: Game) => s.archon.reverse > 0;
export const frozen = (s: Game, id: number) => s.archon.rotors.some((m) => m.id === id && m.lock > 0);
export function exposed(s: Game) {
  const parts = s.archon.parts;
  return !!parts.length && (s.archon.open > 0 || parts[parts.length - 1].hp <= 0);
}

const faces = [
  [
    [81, 67],
    [66, 154],
    [90, 243],
    [305, 67],
    [311, 154],
    [291, 245],
    [192, 29],
  ],
  [
    [93, 71],
    [205, 60],
    [176, 234],
  ],
  [
    [113, 120],
    [269, 104],
    [121, 283],
    [259, 279],
    [166, 155],
  ],
  [
    [0, 0],
    [0, 0],
    [0, 0],
    [207, 147],
  ],
];
// Environmental templates are arranged for safe starts at the west gate. Preserve seeded jitter.
const halls = [
  [
    [344, 226],
    [632, 212],
    [951, 226],
    [395, 555],
    [866, 555],
  ],
  [
    [370, 289],
    [680, 181],
    [994, 331],
    [403, 568],
    [848, 603],
  ],
  [
    [345, 231],
    [603, 404],
    [962, 215],
    [354, 592],
    [969, 540],
  ],
  [
    [360, 339],
    [560, 245],
    [901, 278],
    [508, 541],
    [786, 603],
  ],
];

function partPositions(s: Game, b: Enemy) {
  const a = s.archon,
    idx = s.sanctumIndex;
  for (const [i, p] of a.parts.entries()) {
    if (!p.hp) continue;
    if (idx === 3 && i < 3) {
      const k = orbit(s, i);
      p.x = b.x + k.x;
      p.y = b.y + k.y;
    } else {
      const [x, y] = faces[idx][i];
      // Boss source anchors are pixels on the 384-square rigs.
      const k = (b.radius * 3.65) / 384;
      p.x = b.x + (x - 192) * k;
      p.y = b.y + (y - 192) * k;
    }
  }
}

export function orbit(s: Game, i: number, offset = 0) {
  const a = s.archon,
    t = a.clock * (i % 2 ? -1 : 1) * (0.68 + i * 0.14) + i * 2.1 + offset;
  const phi = (PI * i) / 3;
  const x = (104 + i * 24) * cos(t),
    y = (77 + i * 11) * sin(t);
  return pos(x * cos(phi) - y * sin(phi), x * sin(phi) + y * cos(phi));
}

export function prepareArena(s: Game) {
  const a = (s.archon = createArchon());
  if (bypass(s)) return;
  const idx = s.sanctumIndex;
  a.layout = (s.seed + s.chamberInSanctum + idx + s.endlessLoop) % 3;
  for (const [i, m] of s.mirrors.entries()) {
    if (m.userPlaced || i >= 5) continue;
    const [x, y] = halls[idx][i];
    // Jitter comes from the engine's five original seeds.
    const jx = m.x - Math.floor(m.x / 40) * 40 - 20,
      jy = m.y - Math.floor(m.y / 32) * 32 - 16;
    m.x = x + jx + (a.layout === 2 ? (i % 2 ? -85 : 70) : 0);
    m.y = (a.layout === 1 ? 800 - y : y) + jy;
    if (s.chamberKind === 'defence' && dist(m, pos(640, 380)) < 135) m.y += 155;
    a.rotors.push({ x: m.x, y: m.y, id: m.id, swing: 0, lock: 0, heat: 0 });
  }
  // Never hide a Reliquary underneath the initial gate or a mirror's travel path.
  const clearance = [72, 113, 136, 161][idx];
  for (const v of s.secrets) {
    if (dist(v, s.player) < 100 || s.mirrors.some((m) => dist(m, v) < clearance)) {
      v.x = v.x < 640 ? 142 : 1138;
      v.y = v.y < 400 ? 237 : 565;
    }
  }
  const b = boss(s);
  if (idx === 0 && s.chamberKind !== 'defence') a.panes = [pos(599, 316), pos(778, 484)];
  if (!b) return;
  b.x = 920;
  b.y = 387;
  b.aiTimer = 0.42;
  b.aiState = 'patrol';
  a.stage = b.phase;
  const anchors = faces[idx];
  a.parts = anchors.map((_, i) => {
    const core = i === anchors.length - 1;
    const hp = (core ? 8 + idx : 4 + idx) + (s.rank >= 2 ? 1 : 0);
    return { x: 0, y: 0, hp, max: hp, radius: core ? 21 : idx === 0 ? 13 : 16, flash: 0 };
  });
  partPositions(s, b);
}

function feedback(s: Game, p: Point, text: string, color: string) {
  s.popups.push({
    id: s.nextId++,
    x: clamp(p.x, 174, 1106),
    y: clamp(p.y - 13, 135, 690),
    vy: -29,
    text,
    color,
    scale: 1.02,
    age: 0,
    maxAge: 1.28,
  });
  s.shockRings.push({ x: p.x, y: p.y, radius: 12, maxRadius: 100, age: 0, maxAge: 0.4, color });
  s.events.push({ type: 'parry', x: p.x, y: p.y, intensity: 1.2 });
}

function crack(s: Game, part: Part, core: boolean) {
  const a = s.archon,
    idx = s.sanctumIndex;
  a.open = max(a.open, core ? 2.9 : 1.25);
  const key = idx * 2 + Number(core);
  if (!s.broken.includes(key)) {
    s.broken.push(key);
    s.save.parts[key]++;
    feedback(s, part, MATERIALS[key] + ' +1', '#ffe88a');
  } else feedback(s, part, 'SHATTER', '#fff5cb');
  s.hitStop = max(s.hitStop, 0.072);
  s.cameraShake = max(s.cameraShake, 0.42);
  s.runScore += core ? 320 : 125;
  s.player.timeMeter = min(1, s.player.timeMeter + 0.14);
  if (!core && idx === 0) {
    // Fallen wings settle into the nearest free radial position.
    const anchor = boss(s);
    if (!anchor) return;
    const angle = atan2(part.y - anchor.y, part.x - anchor.x);
    for (let i = 0; i < 12; i++) {
      const p = pos(
        clamp(anchor.x + 184 * cos(angle + i * 0.53), 110, 1170),
        clamp(anchor.y + 184 * sin(angle + i * 0.53), 150, 650),
      );
      if (s.mirrors.every((m) => dist(m, p) > 84)) {
        s.mirrors.push({ ...p, id: s.nextId++, radius: 22, glow: 1, userPlaced: false, age: 0 });
        break;
      }
    }
  }
}

export function coreReady(s: Game) {
  const need = s.sanctumIndex === 2 ? 2 : 1;
  return s.archon.parts.slice(0, -1).filter((p) => !p.hp).length >= need;
}
export function archonArmor(s: Game, source: string) {
  const a = s.archon;
  if (!a.parts.length) return 1;
  if (source === 'reflect') return 1.52;
  if (source === 'domino' && a.counter > 0) return 0.78;
  if (source !== 'slice') return exposed(s) ? 0.16 : 0.095;
  if (exposed(s)) return 0.36;
  if (s.shotBanks) return 0.27;
  return s.perfect ? 0.24 : 0.13;
}

function mark(s: Game, kind: Shape, from: Point, to: Point, r: number, warn: number, life: number, arc = 0) {
  const h: Mark = { kind, x1: from.x, y1: from.y, x2: to.x, y2: to.y, r, warn, life, arc, age: 0, fired: false, bounced: false };
  s.archon.threats.push(h);
  return h;
}
function cutPart(s: Game, p: Part, core: boolean, power: number) {
  p.hp = max(0, p.hp - power);
  p.flash = 0.23;
  if (!p.hp) crack(s, p, core);
}

export function cutArena(s: Game, segments: Ray[], banks: Game['mirrors'] = []) {
  if (bypass(s) || !segments.length) return;
  const a = s.archon,
    b = boss(s),
    idx = s.sanctumIndex;
  a.last = segments.map((seg) => ({ ...seg }));
  const crosses = (p: Point, r: number) => segments.some((seg) => gap(p, seg) <= r);
  if (idx === 0) {
    a.panes = a.panes.filter((p) => {
      if (!crosses(p, 32)) return true;
      s.runLumina += 12;
      s.player.timeMeter = min(1, s.player.timeMeter + 0.28);
      feedback(s, p, '+12  LUMINA', '#ffe590');
      return false;
    });
  }
  if (idx === 2) {
    for (const m of banks) {
      const rotor = a.rotors.find((r) => r.id === m.id);
      if (!rotor || rotor.lock > 0) continue;
      rotor.heat++;
      if (rotor.heat >= 2) {
        rotor.heat = 0;
        rotor.lock = 3.2;
        mark(s, 'burst', m, m, 127, 0.88, 0.34);
      }
    }
    for (const h of a.threats) {
      if (h.kind !== 'fist' || h.age < h.warn - 0.56 || h.age > h.warn + 0.14) continue;
      const impact = pos(h.x2, h.y2);
      if (crosses(impact, h.r * 0.8)) {
        h.age = Infinity;
        a.counter += 1;
        feedback(s, impact, 'RETURN TO SENDER', '#88ffea');
        break;
      }
    }
  }
  if (!b) return;
  const access = coreReady(s);
  for (const [i, p] of a.parts.entries()) {
    const core = i === a.parts.length - 1;
    if (!p.hp || !crosses(p, p.radius + 18)) continue;
    if (core && (!access || (!s.perfect && s.shotBanks === 0))) continue;
    cutPart(s, p, core, 1 + Number(s.perfect) + Number(s.shotBanks > 0));
  }
}

type Deal = (e: Enemy, amount: number) => void;
export function pendulum(s: Game, i: number, offset = 0) {
  const a = s.archon;
  const t = a.clock + offset;
  const stop = a.parts[i]?.hp === 0;
  const x = 399 + i * 490;
  const theta = sin(t * 1.23 + i * PI + 0.16) * (stop ? 0.14 : 0.55);
  return { base: x, x: x + 335 * sin(theta), y: 105 + 335 * cos(theta), stop };
}
export const well = (s: Game, i: number) =>
  pos(642 + (s.sanctumIndex === 3 ? 114 * sin(s.archon.clock * 0.61) : 0), i ? 581 : 220);
export const cell = (n: number) => pos(48 + ((n % 5) + 0.5) * 236.8, 92 + (Math.floor(n / 5) + 0.5) * 205.33);
export function markGeometry(h: Mark, t = h.age): Ray {
  if (h.kind === 'fissure') {
    const u = clamp((t - h.warn) / 0.68, 0, 1);
    return { ...h, x2: h.x1 + (h.x2 - h.x1) * u, y2: h.y1 + (h.y2 - h.y1) * u };
  }
  if (h.kind !== 'sweep' && h.kind !== 'orbit') return h;
  const angle = atan2(h.y2 - h.y1, h.x2 - h.x1) + h.arc * clamp((t - h.warn) / h.life, 0, 1);
  return { ...h, x2: h.x1 + 1550 * cos(angle), y2: h.y1 + 1550 * sin(angle) };
}
export function contains(h: Mark, p: Point, t = h.age) {
  if (t < h.warn || t >= h.warn + h.life || h.kind === 'rewind' || h.kind === 'bolt') return false;
  if (h.kind === 'fallen') return Math.abs(h.x1 - p.x) < 111 && Math.abs(h.y1 - p.y) < 95;
  if (h.kind === 'fist') return hypot(h.x2 - p.x, h.y2 - p.y) < h.r + 10;
  if (h.kind === 'burst') return hypot(p.x - h.x1, p.y - h.y1) < h.r + 10;
  return gap(p, markGeometry(h, t)) < h.r + 10;
}

const boltSpeed = (s: Game) => 365 + 35 * s.rank;
export function unsafe(s: Game, x: number, y: number) {
  if (bypass(s)) return false;
  const p = pos(x, y);
  for (const h of s.archon.threats) {
    const start = max(h.warn, h.age);
    const end = min(h.age + 0.55, h.warn + h.life - 0.000001);
    if (start > end) continue;
    if (h.kind === 'bolt' && !h.fired) {
      if (gap(p, h) < h.r + 13 && hypot(h.x1 - p.x, h.y1 - p.y) < (h.age + 0.55 - h.warn) * boltSpeed(s) + h.r + 13) return true;
      continue;
    }
    if (contains(h, p, end)) return true;
    if (!h.arc) continue;
    if (contains(h, p, start)) return true;
    // Sweeps can cross a distant landing point between samples. Test the whole arc.
    const tip = markGeometry(h, start);
    const delta = atan2(y - h.y1, x - h.x1) - atan2(tip.y2 - h.y1, tip.x2 - h.x1);
    const swept = atan2(sin(delta), cos(delta)) / h.arc;
    if (swept >= 0 && swept <= (end - start) / h.life) return true;
  }
  if (s.sanctumIndex === 1) {
    for (let k = 0; k < 6; k++) {
      for (let i = 0; i < 2; i++) {
        const w = pendulum(s, i, k * 0.11);
        if (!w.stop && dist(w, p) < 45) return true;
      }
    }
  }
  return false;
}

function controls(s: Game, b: Enemy, x: number, y: number, dt: number) {
  const idx = s.sanctumIndex;
  // Stop for every windup. The red lines remain accurate even through stagger and slow motion.
  if (b.aiState === 'telegraph' || b.aiState === 'attack' || b.stunTimer > 0) {
    b.vx = 0;
    b.vy = 0;
    return;
  }
  const speed = b.aiState === 'recover' ? 150 + idx * 34 : 108 + idx * 30;
  const factor = speed / max(102, dist(b, { x, y }));
  b.vx = (x - b.x) * factor;
  b.vy = (y - b.y) * factor;
  b.x = clamp(b.x + b.vx * dt, idx === 3 ? 221 : 162, idx === 3 ? 1059 : 1118);
  b.y = clamp(b.y + b.vy * dt, idx === 3 ? 254 : 206, idx === 3 ? 536 : 595);
}

function charge(s: Game, b: Enemy) {
  const a = s.archon,
    idx = s.sanctumIndex;
  const p = s.player;
  const late = b.phase > 1;
  const turn = a.attacks;
  const warn = ((idx === 0 ? 1.16 : 1.02) * (late ? 0.9 : 1)) / (1 + 0.065 * s.rank);
  b.aiState = 'telegraph';
  b.targetX = p.x;
  b.targetY = p.y;
  b.telegraphMax = b.aiTimer = warn;
  const angle = atan2(p.y - b.y, p.x - b.x);
  const ray = (kind: Shape, theta: number, r: number, life: number, arc = 0, delay = 0) =>
    mark(s, kind, b, pos(b.x + 1550 * cos(theta), b.y + 1550 * sin(theta)), r, warn + delay, life, arc);
  const radial = (count: number) => {
    for (let i = 0; i < count; i++) ray('star', angle + (2 * PI * i) / count, 9, 0.3);
  };
  const locked = (i: number) => a.parts[i].hp === 0;
  const intact = a.parts.filter((p) => p.hp > 0).length;
  const twist = turn % 2 ? 1 : -1;
  const extra = s.rank >= 2;
  switch (idx) {
    case 0: {
      if (turn % 3 === 1) {
        a.attack = 'Glass feathers';
        const n = 2 + Number(late) + Number(extra) + Number(intact > 3);
        for (let i = 0; i < n; i++) ray('bolt', angle + (i - Math.floor(n / 2)) * 0.26, 11, 0.08);
      } else if (turn % 3 === 2) {
        a.attack = 'Sun wheel';
        const n = locked(6) ? 3 : 4 + Number(late) + Number(extra);
        for (let i = 0; i < n; i++) ray('sweep', angle + (2 * PI * i) / n, 8, 0.89, 0.54 * twist);
      } else {
        a.attack = 'Daybreak';
        ray('sweep', angle - 0.13 * twist, 15, 1.14, 0.86 * twist);
        if (late && !locked(6)) ray('sweep', angle + 0.81 * twist, 11, 1.14, -0.7 * twist, 0.34);
      }
      break;
    }
    case 1: {
      if (turn % 3 === 0) {
        a.attack = 'Minute hand';
        const tip = pos(clamp(b.x + 920 * cos(angle), 180, 1100), clamp(b.y + 920 * sin(angle), 210, 590));
        mark(s, 'charge', b, tip, 35, warn, 0.5);
        if (late || extra) ray('star', angle + PI, 14, 0.38);
      } else if (turn % 3 === 1) {
        a.attack = 'Eleventh hour';
        // Rewind the player to the visible dial, then fire with a separate grace period.
        if (!locked(2)) {
          const back = a.past[0] ?? pos(210, 389);
          mark(s, 'rewind', back, back, 44, warn, 0.18);
          mark(s, 'burst', back, back, 106, warn + 0.88, 0.25);
        }
        if (a.last.length) {
          for (const seg of a.last) mark(s, 'echo', pos(seg.x1, seg.y1), pos(seg.x2, seg.y2), 11, warn, 0.35);
        } else radial(3);
      } else {
        a.attack = 'Frozen midnight';
        const rotors = [...a.rotors].sort((x, y) => dist(p, x) - dist(p, y));
        for (const m of rotors.slice(0, 1 + Number(!locked(2)) + Number(extra))) m.lock = warn + 2;
        for (const offset of [0, PI]) ray('sweep', angle + offset, 11, 1.05, 1.4);
        if (late || extra) {
          for (let i = 0; i < 2; i++) {
            if (locked(i)) continue;
            // Each antler covers the gap behind its clock hand. Sever one for a safe lane.
            ray('bolt', angle + i * PI - 0.35, 10, 0.08);
            ray('bolt', angle + i * PI - 0.57, 10, 0.08, 0, 0.39);
          }
        }
      }
      break;
    }
    case 2: {
      if (turn % 3 !== 2) {
        a.attack = 'Hammerfall';
        const hand = turn % 2;
        mark(s, 'fist', a.parts[hand].hp ? a.parts[hand] : b, p, locked(hand) ? 69 : 98, warn, 0.32);
        if ((late || extra) && !locked(1 - hand)) {
          const q = a.past[Math.max(0, a.past.length - 8)] ?? pos(640, 400);
          mark(s, 'fist', a.parts[1 - hand], dist(q, p) < 132 ? pos(1280 - p.x, 800 - p.y) : q, 78, warn + 0.56, 0.29);
        }
      } else {
        a.attack = 'Molten seams';
        const span = locked(4) ? 1.38 : 2.4;
        mark(s, 'fissure', pos(60, p.y), pos(1220, p.y), 20, warn, span);
        mark(s, 'fissure', pos(p.x, 692), pos(p.x, 102), 20, warn, span);
        if (late && extra) mark(s, 'fissure', pos(1220, 800 - p.y), pos(60, 800 - p.y), 14, warn + 0.4, span);
      }
      break;
    }
    case 3: {
      if (turn % 3 === 0) {
        a.attack = 'Eclipse axis';
        const n = 2 + Number(late) + Number(extra);
        for (let i = 0; i < n; i++) ray('orbit', angle + (2 * PI * i) / n, 11, 1.14, twist * (locked(3) ? 0.6 : 1.19));
        if (!locked(3)) a.reverse = warn + 1.18;
      } else if (turn % 3 === 1 && s.activeRoses.length) {
        const rose = s.activeRoses[a.copies++ % s.activeRoses.length];
        a.attack = 'Mimic · ' + rose.name;
        const mix = rose.spectrums;
        if (mix.includes('sapphire') && a.last.length) {
          for (const seg of a.last) mark(s, 'echo', pos(seg.x1, seg.y1), pos(seg.x2, seg.y2), 13, warn, 0.46);
        } else if (mix.includes('amethyst') || mix.includes('emerald')) {
          const n = Math.min(s.mirrors.length, late ? 5 : 3);
          for (let i = 0; i < n; i++) mark(s, 'star', s.mirrors[i], s.mirrors[(i + 2) % n], 11, warn, 0.64);
        } else if (mix.includes('ruby') || mix.includes('amber')) {
          for (let i = -1; i <= 1; i++) mark(s, 'burst', pos(p.x + i * 165, p.y), p, 84, warn + Math.abs(i) * 0.21, 0.34);
        } else radial(6 + Number(extra));
      } else {
        a.attack = 'Star map';
        for (const star of a.parts.slice(0, 3)) if (star.hp) mark(s, 'burst', star, star, 85, warn, 0.44);
        radial(3 + Number(late) + Number(b.phase === 3) + Number(extra));
      }
      if (b.phase === 3) {
        const cellId = Math.floor((p.y - 92) / 205.33) * 5 + Math.floor((p.x - 48) / 236.8);
        for (let i = 0; i < 3; i++) {
          const n = (cellId + i * 7) % 15;
          mark(s, 'fallen', cell(n), cell(n), 0, warn + 0.62 + i * 0.16, 2.1);
        }
      }
      break;
    }
  }
}

function moveBoss(s: Game, b: Enemy, dt: number) {
  const a = s.archon,
    t = a.clock;
  const idx = s.sanctumIndex,
    late = b.phase > 1;
  b.hitFlash = max(0, b.hitFlash - dt);
  b.stunTimer = max(0, b.stunTimer - dt);
  b.knockbackTimer = 0;
  for (const p of a.parts) p.flash = max(0, p.flash - dt);
  partPositions(s, b);
  if (a.stage !== b.phase) {
    a.stage = b.phase;
    if (b.aiState === 'patrol') b.aiTimer = min(b.aiTimer, 0.52);
  }
  // Deterministic patrol shapes. Pendulum, furnace and solar parts get explicit turning points.
  switch (idx) {
    case 0:
      controls(s, b, 694 + 305 * cos(t * 0.78), 395 + 173 * sin(t * 1.28), dt);
      break;
    case 1:
      controls(s, b, 643 + 405 * sin(t * 0.82 + 0.9), 400 + 133 * cos(t * 0.84), dt);
      break;
    case 2:
      controls(s, b, clamp(s.player.x, 385, 1010), clamp(s.player.y, 220, 576), dt);
      break;
    case 3:
      controls(s, b, 641 + 324 * cos(t), 403 + 130 * sin(t), dt);
      break;
  }
  b.aiTimer -= dt;
  if (b.aiTimer > 0) return;
  switch (b.aiState) {
    case 'patrol':
      charge(s, b);
      break;
    case 'telegraph':
      b.aiState = 'attack';
      b.aiTimer = a.attack === 'Minute hand' ? 0.5 : 0.74;
      a.attacks++;
      break;
    case 'attack':
      b.aiState = 'recover';
      b.aiTimer = (late ? 0.68 : 1.05) / (1 + s.rank * 0.06);
      break;
    case 'recover':
      b.aiState = 'patrol';
      b.aiTimer = late ? 0.49 : 0.79;
      break;
  }
}

function shiftMirrors(s: Game, dt: number) {
  const a = s.archon,
    t = a.clock;
  for (const [i, m] of a.rotors.entries()) {
    // Pause mobile mirrors on their exact trajectories when frozen or overheating.
    if (m.lock > 0 && s.sanctumIndex !== 0) m.swing += min(dt, m.lock);
    m.lock = max(0, m.lock - dt);
    const mirror = s.mirrors.find((q) => q.id === m.id);
    if (!mirror || m.lock > 0) continue;
    const theta = (s.sanctumIndex === 0 ? t : t - m.swing) * 0.68 + i * PI * 0.75;
    switch (s.sanctumIndex) {
      case 0: {
        // The tutorial chamber remains stable. Later brass mirrors rotate, retaining manual Q offsets.
        const swing = s.chamberInSanctum === 1 || i % 2 === 0 ? 0 : 0.35 * sin(theta);
        mirror.twist = (mirror.twist ?? 0) + swing - m.swing;
        m.swing = swing;
        break;
      }
      case 1:
        mirror.x = m.x + 41 * sin(theta);
        break;
      case 2: {
        if (i === 1 || i === 3) mirror.x = m.x + 64 * sin(theta);
        break;
      }
      case 3: {
        mirror.x = m.x + 89 * cos(theta);
        mirror.y = m.y + 53 * sin(theta);
        break;
      }
    }
  }
}

function strike(s: Game, b: Enemy | undefined, h: Mark, hit: () => void, damage: Deal) {
  const p = s.player;
  if (h.age < h.warn || h.age >= h.warn + h.life) return;
  const f = (h.age - h.warn) / h.life;
  if (h.kind === 'charge' && b) {
    b.x = h.x1 + (h.x2 - h.x1) * f;
    b.y = h.y1 + (h.y2 - h.y1) * f;
  }
  if (!h.fired) {
    h.fired = true;
    if (h.kind === 'bolt') {
      const theta = atan2(h.y2 - h.y1, h.x2 - h.x1);
      const speed = boltSpeed(s);
      s.projectiles.push({
        id: s.nextId++,
        kind: 'enemy_orb',
        friendly: false,
        homing: false,
        x: h.x1,
        y: h.y1,
        vx: cos(theta) * speed,
        vy: sin(theta) * speed,
        radius: h.r,
        damage: 1,
        pierce: 0,
        age: 0,
        maxAge: 4,
        color: s.sanctumIndex === 0 ? '#ff914e' : '#5edfff',
      });
      return;
    }
    if (h.kind === 'rewind') {
      p.x = h.x1;
      p.y = h.y1;
      p.invulnTimer = max(0.47, p.invulnTimer);
      feedback(s, p, 'REWIND', '#83d6ff');
      return;
    }
    if (h.kind === 'burst' && s.sanctumIndex === 2) {
      for (const e of s.enemies) {
        if (e.alive && hypot(e.x - h.x1, e.y - h.y1) < h.r + e.radius) damage(e, 115);
      }
      s.shockRings.push({ x: h.x1, y: h.y1, radius: 12, maxRadius: h.r, age: 0, maxAge: 0.35, color: '#ff8555' });
    }
  }
  if (contains(h, p)) hit();
}

export function updateArena(s: Game, dt: number, hit: () => void, damage: Deal) {
  if (bypass(s) || s.phase !== 'playing') return;
  const a = s.archon,
    p = s.player,
    idx = s.sanctumIndex,
    b = boss(s);
  // The Archons resist Time-Still. The pendulums, floor and attacks share this clock.
  if (b && p.timeSlowActive) dt *= (0.25 + idx * 0.025) / 0.14;
  a.open = max(0, a.open - dt);
  a.reverse = max(0, a.reverse - dt);
  a.clock += dt;
  shiftMirrors(s, dt);
  if (idx === 1 || idx === 2) {
    // Sample actual player coordinates for the reversal dial and the delayed offhand strike.
    if (Math.floor(a.clock * 10) !== Math.floor((a.clock - dt) * 10)) {
      a.past.push(pos(p.x, p.y));
      if (a.past.length > 23) a.past.shift();
    }
  }
  if (idx === 1) {
    for (let i = 0; i < 2; i++) {
      const w = pendulum(s, i);
      if (!w.stop && dist(w, p) < 45) hit();
      if (dist(p, well(s, i)) < 57) {
        p.timeMeter = min(1, p.timeMeter + dt * 0.46);
        for (const o of s.projectiles)
          if (!o.friendly && dist(o, p) < 108) {
            o.vx *= Math.exp(-1.2 * dt);
            o.vy *= Math.exp(-1.2 * dt);
          }
      }
    }
  }
  if (idx === 3) {
    const g = well(s, 1);
    const d = dist(p, g);
    if (d > 1 && d < 182) {
      const pull = (1 - d / 182) * dt * 76;
      p.x += ((g.x - p.x) * pull) / d;
      p.y += ((g.y - p.y) * pull) / d;
    }
  }
  // A new warning gets its full advertised duration. The attack and its hitbox start together.
  const count = a.threats.length;
  if (b && s.phase === 'playing') {
    if (a.counter > 0) {
      const plate = a.parts.find((q) => q.hp > 0);
      if (plate) cutPart(s, plate, plate === a.parts[4], 3);
      a.open = 2.4;
      damage(b, 245);
      a.counter = 0;
    }
    if (b.alive) moveBoss(s, b, dt);
  }
  for (let i = 0; i < count; i++) {
    const h = a.threats[i];
    if (s.phase !== 'playing') break;
    h.age += dt;
    strike(s, b, h, hit, damage);
  }
  a.threats = a.threats.filter((h) => h.age < h.warn + h.life);
  if (b?.alive) partPositions(s, b);
}
