// Guardians are part of the deterministic simulation. Keep all poses, tells and
// hazards in world coordinates so that a replay or suspended fight is identical.
import type { EnemyEntity, GoldveinState } from './goldvein-game.js';
import type { EnemyArchetypeId } from './goldvein-data.js';

type Point = { x: number; y: number };
type Move =
  | 'charge'
  | 'tangle'
  | 'flood'
  | 'swim'
  | 'song'
  | 'brood'
  | 'hunt'
  | 'breath'
  | 'collapse'
  | 'lure'
  | 'snap'
  | 'shoal'
  | 'roll'
  | 'press'
  | 'piston'
  | 'pulse'
  | 'prism'
  | 'memory';
type Field =
  | 'root'
  | 'pool'
  | 'eddy'
  | 'resin'
  | 'cocoon'
  | 'wave'
  | 'boulder'
  | 'mine'
  | 'ray'
  | 'flame'
  | 'piston'
  | 'memory';

export interface GuardianField extends Point {
  kind: Field;
  tx: number;
  ty: number;
  r: number;
  age: number;
  delay: number;
  duration: number;
  spent: boolean;
}

export interface GuardianPart extends Point {
  r: number;
  name: string;
  hp: number;
  maxHp: number;
  flash: number;
}

export interface GuardianState {
  kind: number;
  age: number;
  turn: number;
  facing: number;
  cue: string;
  move: Move;
  enraged: boolean;
  vulnerable: number;
  parts: GuardianPart[];
  fields: GuardianField[];
  trail: Point[];
  route: Point[];
  stride: number;
  distance: number;
  attackTime: number;
  partCd: number;
  nextCarve: number;
  pressure: number;
  orbit: number;
  grounded: boolean;
  parryCd: number;
}

interface Hooks {
  hurt(amount: number): void;
  carve(x: number, y: number, r: number): void;
  spawn(archetype: EnemyArchetypeId, x: number, y: number): void;
  damage?(raw: number): void;
  counter?(): void;
}

export const STAG_BURY_ANGLE = 0.91;
const SURFACE = 290;
const WIDTH = 1280;
const HEIGHT = 760;
const CELL = 10;
const AIR = 0,
  DENSE = 2,
  WATER = 7,
  LAVA = 8,
  ROOT = 9;
const MINT = '#8bffdb',
  GOLD = '#ffe691',
  RED = '#ff795a';
const TAU = Math.PI * 2;
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(n, hi));
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const intact = (g: GuardianState) => g.parts.filter((part) => part.hp > 0).length;
const plan: Move[][] = [
  ['charge', 'tangle', 'charge'],
  ['flood', 'swim', 'swim'],
  ['brood', 'song', 'song'],
  ['hunt', 'breath', 'hunt', 'collapse'],
  ['lure', 'snap', 'shoal', 'snap'],
  ['roll', 'press', 'roll', 'piston'],
  ['prism', 'pulse', 'memory', 'pulse'],
];
const titles: Record<Move, string> = {
  charge: 'Sidestep the charge',
  tangle: 'Leave the roots',
  flood: 'Drill the drain plugs',
  swim: 'Dodge the current',
  brood: 'Crush the cocoons',
  song: 'Parry the sound wave',
  hunt: 'Clear your trail',
  breath: 'Dodge the molten breath',
  collapse: 'Slip between the rocks',
  lure: 'Break the lantern',
  snap: 'Dodge the jaws',
  shoal: 'Burst the mines',
  roll: 'Parry the rolling shell',
  press: 'Dodge the presses',
  piston: 'Cross the rails',
  pulse: 'Parry the pulse',
  prism: 'Evade the rays',
  memory: 'Escape your echo',
};
// Name, number of independently breakable pieces, resistance, contact radius.
const pieces: [string, number, number, number][] = [
  ['Antler', 2, 2, 20],
  ['Scale', 3, 2, 21],
  ['Wing', 2, 3, 26],
  ['Spine', 7, 2, 30],
  ['Lantern', 1, 3, 25],
  ['Gear', 3, 3, 23],
  ['Prism', 3, 4, 30],
];

function fx(s: GoldveinState, at: Point, radius: number, color: string, text?: string) {
  const { x, y } = at;
  s.shockwaves.push({ x, y, radius: 0, maxRadius: radius, age: 0, maxAge: 0.42, color });
  if (text)
    s.popups.push({
      id: s.nextId++,
      x: clamp(x, 92, WIDTH - 92),
      y: y - 24,
      vy: -48,
      text,
      color,
      scale: 1.08,
      age: 0,
      maxAge: 1.05,
    });
}

function pin(g: GuardianState, e: EnemyEntity, dt: number) {
  // The renderer consumes these same anchors. A detached scale, wing or tooth
  // can never hover a few pixels away from its collision circle.
  const f = g.facing;
  const buried = g.move === 'charge' && e.aiState === 'recover';
  const biting = g.move === 'lure' && e.aiState === 'attack';
  for (let i = 0; i < g.parts.length; i++) {
    const part = g.parts[i];
    part.flash = Math.max(0, part.flash - dt);
    let x = 0,
      y = 0;
    switch (g.kind) {
      case 0:
        x = 64 - 33 * i;
        y = -36 - 13 * i;
        if (buried) {
          const cos = Math.cos(STAG_BURY_ANGLE),
            sin = Math.sin(STAG_BURY_ANGLE);
          [x, y] = [x * cos - y * sin, x * sin + y * cos];
        }
        break;
      case 1:
        x = 13 - 31 * i;
        y = i === 1 ? -17 : 8;
        break;
      case 2:
        x = i ? -52 : -66;
        y = i ? 4 : -43 + Math.sin(g.age * 15) * 7;
        break;
      case 3: {
        // A rope with a fixed distance constraint bends around old turns in
        // the tunnel. Keep its normal when the head doubles back on itself.
        const prev = i === 0 ? e : g.parts[i - 1];
        const d = distance(prev, part) || 1;
        const length = i === 0 ? 76 : 55 - i * 2;
        part.x = prev.x + ((part.x - prev.x) * length) / d;
        part.y = prev.y + ((part.y - prev.y) * length) / d;
        continue;
      }
      case 4:
        x = biting ? 131 : 87 + 10 * Math.sin(g.age * 2);
        y = (biting ? -21 : -74) + Math.sin(g.age * 4) * 8;
        break;
      case 5: {
        const spin = g.move === 'roll' && e.aiState === 'attack';
        const a = spin ? (i * TAU) / 3 + g.stride / 57 : (i - 1) * 1.02 - Math.PI / 2;
        x = Math.cos(a) * 55;
        y = Math.sin(a) * 53;
        break;
      }
      case 6: {
        const a = g.orbit + (i * TAU) / 3;
        x = Math.cos(a) * (163 + 15 * Math.sin(g.orbit * 3));
        y = Math.sin(a) * 132;
        break;
      }
    }
    part.x = e.x + f * x;
    part.y = e.y + y;
  }
}

export function createGuardian(s: GoldveinState, e: EnemyEntity): GuardianState {
  const kind = e.bossBiomeIndex;
  const [name, count, maxHp, r] = pieces[kind];
  const facing = s.player.x < e.x ? -1 : 1;
  const g: GuardianState = {
    kind,
    facing,
    age: 0,
    turn: 0,
    cue: '',
    move: plan[kind][0],
    enraged: false,
    vulnerable: 0,
    fields: [],
    trail: [],
    route: [],
    stride: 0,
    distance: 0,
    nextCarve: 0,
    attackTime: 0,
    partCd: 0,
    pressure: 0,
    orbit: 0,
    grounded: false,
    parryCd: 0,
    parts: Array.from({ length: count }, (_, i) => ({
      name,
      hp: maxHp,
      maxHp,
      flash: 0,
      r: kind === 3 ? r - i : r,
      x: e.x - facing * (i + 1) * 48,
      y: e.y + (kind === 3 ? 95 * Math.sin(i * 0.54) : 0),
    })),
  };
  e.aiState = 'patrol';
  e.aiTimer = 1.6;
  e.vx = e.vy = 0;
  e.armored = false;
  pin(g, e, 0);
  return g;
}

function mark(
  g: GuardianState,
  kind: Field,
  at: Point,
  r: number,
  delay: number,
  duration: number,
  to: Point = at
) {
  g.fields.push({ kind, x: at.x, y: at.y, tx: to.x, ty: to.y, r, delay, age: -delay, duration, spent: false });
}

function paint(s: GoldveinState, at: Point, radius: number, cell: number, replace: number) {
  // Only convert existing voids or liquid. No destruction of unmined valuables.
  const gridW = WIDTH / CELL;
  for (
    let gy = Math.max(SURFACE / CELL, Math.floor((at.y - radius) / CELL));
    gy <= Math.min(HEIGHT / CELL - 1, Math.floor((at.y + radius) / CELL));
    gy++
  ) {
    for (
      let gx = Math.max(0, Math.floor((at.x - radius) / CELL));
      gx <= Math.min(gridW - 1, Math.floor((at.x + radius) / CELL));
      gx++
    ) {
      const idx = gy * gridW + gx;
      if (s.terrain[idx] === replace && Math.hypot(gx * CELL + 5 - at.x, gy * CELL + 5 - at.y) <= radius) {
        s.terrain[idx] = cell;
        s.carvedThisTick.push({ gx, gy });
        if (cell === ROOT && !s.roots.includes(idx)) s.roots.push(idx);
      }
    }
  }
}

function crack(s: GoldveinState, e: EnemyEntity, g: GuardianState, part: GuardianPart, power: number) {
  part.hp = Math.max(0, part.hp - power);
  part.flash = 0.18;
  if (part.hp > 0) {
    fx(s, part, 47, GOLD);
    return;
  }
  const p = s.player;
  const salvage = p.shield < p.maxShield;
  if (salvage) p.shield++;
  fx(s, part, 106, MINT, part.name.toUpperCase() + (salvage ? ' +1 SHIELD' : ' BROKEN'));
  s.hitStop = Math.max(s.hitStop, 0.056);
  s.cameraShake = Math.max(s.cameraShake, 0.48);
  s.events.push({ type: 'crit', x: part.x, y: part.y, intensity: 1.3 });
  g.vulnerable = Math.max(g.vulnerable, 1.6);
  if (g.kind === 2 && intact(g) === 0) g.grounded = true;
  if (g.kind === 4 && g.move === 'lure') recover(g, e, 2.6, true);
  if (g.kind === 6) {
    // Knocking out a prism mid-tell really cancels its beam.
    g.fields = g.fields.filter((h) => h.kind !== 'ray' || distance(h, part) > part.r);
  }
}

function parry(s: GoldveinState, e: EnemyEntity, g: GuardianState, hooks: Hooks) {
  const p = s.player;
  if (p.parryTimer <= 0) return false;
  if (g.parryCd > 0) return true; // crossing simultaneous rays counts as one perfect parry
  g.parryCd = 0.16;
  p.invulnTimer = Math.max(p.invulnTimer, 0.68);
  g.vulnerable = Math.max(g.vulnerable, 2.25);
  if (hooks.counter) hooks.counter();
  else {
    fx(s, p, 126, MINT, 'PARRY');
    s.events.push({ type: 'parry', x: p.x, y: p.y, intensity: 1.3 });
  }
  if (e.aiState === 'attack') recover(g, e, 2.25, true);
  return true;
}

function contact(s: GoldveinState, e: EnemyEntity, g: GuardianState, hooks: Hooks) {
  const p = s.player;
  const hard = p.slamming || p.lungeTimer > 0 || p.breachSurgeTimer > 0;
  const drilling = hard || p.boosting || Math.hypot(p.vx, p.vy) > 250;
  const gap = distance(e, p);
  if (e.aiState === 'attack' && g.route.length && gap < p.radius + e.radius + 3) {
    parry(s, e, g, hooks);
  }
  if (!drilling || g.partCd > 0) return;
  // In a tight turn adjacent plates can overlap. Hit the closest piece to
  // the drill tip, independent of its index in the chain.
  const parts = g.parts.slice().sort((a, b) => distance(p, a) - distance(p, b));
  for (const part of parts) {
    if (distance(part, p) > part.r + p.radius) continue;
    // Plate-less segments remain runnable. Slinging off the back lets Dora
    // continue the combo with an airborne slam directly into the head.
    if (g.kind === 3 && p.slamming) {
      p.slamming = false;
      p.vy = -525;
      p.breachSurgeTimer = Math.max(0.9, p.breachSurgeTimer);
      fx(s, p, 72, GOLD, 'SPINE VAULT');
    }
    if (part.hp === 0) continue;
    g.partCd = 0.23;
    crack(s, e, g, part, hard ? 2 : 1);
    if (gap >= e.radius + p.radius) hooks.damage?.(hard ? 56 : 30);
    p.invulnTimer = Math.max(p.invulnTimer, 0.18);
    break;
  }
}

function lineGap(p: Point, a: GuardianField) {
  const dx = a.tx - a.x,
    dy = a.ty - a.y;
  const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}

function fields(s: GoldveinState, e: EnemyEntity, g: GuardianState, hooks: Hooks, dt: number) {
  const p = s.player;
  for (const h of g.fields) {
    h.age += dt;
    if (h.age < 0 || h.spent) continue;
    const start = h.age < dt;
    const d = distance(p, h);
    const touched = d < h.r + p.radius;
    const drilling = p.boosting || p.slamming || p.breachSurgeTimer > 0 || p.lungeTimer > 0;
    switch (h.kind) {
      case 'pool': {
        const plug = { x: h.x, y: h.y + h.r + 14 };
        if (start) {
          hooks.carve(h.x, h.y, h.r);
          paint(s, h, h.r, WATER, AIR);
        }
        if (distance(plug, p) < p.radius + 21 && (drilling || p.vy > 100)) {
          h.spent = true;
          paint(s, h, h.r * 2.2, AIR, WATER);
          hooks.carve(plug.x, plug.y + 36, 56);
          for (const eddy of g.fields) {
            if (eddy.kind === 'eddy' && distance(h, eddy) < 225) eddy.spent = true;
          }
          fx(s, plug, 150, MINT, 'DRAINED');
          const scale = g.parts.find((piece) => piece.hp);
          if (scale) crack(s, e, g, scale, scale.maxHp);
          g.vulnerable = Math.max(g.vulnerable, 2.8);
        }
        break;
      }
      case 'eddy':
        if (d < h.r && p.lungeTimer <= 0 && !p.slamming) {
          const force = (dt * 1180 * (1 - d / h.r)) / (d || 1);
          p.vx += (p.y - h.y + (h.x - p.x) * 0.5) * force;
          p.vy += (h.x - p.x + (h.y - p.y) * 0.5) * force;
        }
        break;
      case 'root':
        if (start) paint(s, h, h.r, ROOT, AIR);
        if (touched && drilling) {
          h.spent = true;
          hooks.carve(h.x, h.y, h.r + 5);
          fx(s, h, 62, MINT);
        } else if (touched && h.age < 0.48) hooks.hurt(1);
        break;
      case 'resin':
        if (touched) {
          if (p.lungeTimer > 0 || p.slamming) {
            fx(s, h, 72, GOLD);
            h.spent = true;
          } else {
            p.vx *= Math.exp(-dt * 6);
            p.vy *= Math.exp(-dt * 6);
            p.overdriveHeat = Math.min(1, p.overdriveHeat + dt * 0.2);
          }
        }
        break;
      case 'cocoon':
      case 'mine':
        if (touched && drilling) {
          fx(s, h, 89, MINT, h.kind === 'mine' ? 'DEFUSED' : 'CRUSHED');
          h.spent = true;
          g.vulnerable = Math.max(g.vulnerable, 1.1);
        } else if (h.kind === 'mine' && touched) {
          hooks.hurt(1);
          h.spent = true;
        } else if (h.age >= h.duration) {
          if (h.kind === 'cocoon' && s.enemies.filter((o) => o.alive).length < 5) hooks.spawn('wasp', h.x, h.y);
          fx(s, h, 59, RED);
        }
        break;
      case 'wave':
        if (Math.abs((h.r * h.age) / h.duration - d) < p.radius + 8) {
          if (!parry(s, e, g, hooks) && p.lungeTimer <= 0) hooks.hurt(1);
          h.spent = true;
        }
        break;
      case 'ray':
      case 'piston':
      case 'flame':
        if (h.kind === 'flame' && start) {
          const length = Math.hypot(h.tx - h.x, h.ty - h.y);
          for (let at = 0; at < length; at += 32) {
            const spot = { x: h.x + ((h.tx - h.x) * at) / length, y: h.y + ((h.ty - h.y) * at) / length };
            hooks.carve(spot.x, spot.y, 36);
            paint(s, spot, 20, LAVA, AIR);
          }
        }
        if (h.kind === 'flame' && h.age > 0.67) {
          // The flame jet is brief. The lava it leaves behind stays hot for
          // a few seconds, then the tunnel can safely be used again.
          if (h.age >= h.duration) {
            const length = Math.hypot(h.tx - h.x, h.ty - h.y);
            for (let i = 0; i < length; i += 42) {
              paint(
                s,
                { x: h.x + ((h.tx - h.x) * i) / length, y: h.y + ((h.ty - h.y) * i) / length },
                70,
                AIR,
                LAVA
              );
            }
          }
          break;
        }
        if (lineGap(p, h) < h.r + p.radius) {
          if (parry(s, e, g, hooks)) {
            if (h.kind === 'flame') h.age = h.duration - dt;
            else h.spent = true;
          } else if (p.lungeTimer <= 0) hooks.hurt(1);
        }
        break;
      case 'boulder':
      case 'memory':
        if (start) {
          fx(s, h, h.r * 1.2, RED);
          if (h.kind === 'boulder') {
            hooks.carve(h.x, h.y, h.r);
            paint(s, h, h.r * 0.68, DENSE, AIR);
          }
        }
        if (touched && p.lungeTimer <= 0) hooks.hurt(1);
        break;
    }
  }
  g.fields = g.fields.filter((h) => !h.spent && h.age < h.duration);
}

function route(g: GuardianState, e: EnemyEntity, points: Point[], speed: number) {
  g.route = [{ x: e.x, y: e.y }];
  g.distance = 0;
  g.stride = 0;
  g.nextCarve = 0;
  for (const target of points) {
    const to = { x: clamp(target.x, 82, WIDTH - 82), y: clamp(target.y, 130, HEIGHT - 88) };
    const d = distance(to, g.route[g.route.length - 1]);
    if (d < 20) continue;
    g.distance += d;
    g.route.push(to);
  }
  g.attackTime = Math.max(0.38, g.distance / speed);
}

function finishRay(from: Point, to: Point, extra: number) {
  const ratio = extra / (distance(from, to) || 1);
  return { x: to.x + (to.x - from.x) * ratio, y: to.y + (to.y - from.y) * ratio };
}

// Freeze the *whole* target path at wind-up. All attacks, even a three-bank
// ricochet, use the same line on the board and in collision detection.
function announce(s: GoldveinState, e: EnemyEntity, g: GuardianState) {
  const p = s.player;
  const book = plan[g.kind];
  const phase2 = e.phase === 2;
  const piecesLeft = intact(g);
  const f = p.x < e.x ? -1 : 1;
  const hard = g.enraged ? 1.17 : phase2 ? 1.09 : 1;
  const wait = (g.kind === 0 ? 1.4 : 1.14) / hard;
  e.aiState = 'telegraph';
  e.aiTimer = e.telegraphMax = wait;
  e.targetX = p.x;
  e.targetY = p.y;
  g.facing = g.kind === 6 ? 1 : f;
  g.move = book[g.turn++ % book.length];
  g.attackTime = 0.54;
  if (g.move === 'lure' && !piecesLeft) g.move = 'shoal';
  if (g.move === 'collapse' && !phase2) g.move = 'breath';
  g.cue = titles[g.move];
  const px = clamp(p.x, 104, WIDTH - 104),
    py = clamp(p.y, 140, HEIGHT - 105);
  switch (g.move) {
    case 'charge': {
      const to = finishRay(e, p, 195);
      to.y = Math.max(SURFACE + 8, to.y);
      route(g, e, [to], (500 + piecesLeft * 52) * hard);
      break;
    }
    case 'tangle': {
      const count = 2 + piecesLeft + Number(phase2);
      for (let i = 0; i < count; i++) {
        const at = g.trail[Math.max(0, g.trail.length - 1 - i * 3)];
        mark(
          g,
          'root',
          at && at.y > SURFACE
            ? at
            : { x: clamp(px + Math.sin(i * 2.35) * 186, 53, 1227), y: SURFACE + 47 + 85 * (i % 3) },
          49,
          wait + i * 0.18,
          1.9
        );
      }
      break;
    }
    case 'flood': {
      g.fields = g.fields.filter((h) => h.kind !== 'pool');
      for (const x of [280, 1000]) {
        const y = 440 + (x === 280 ? 96 : 0);
        mark(g, 'pool', { x, y }, 85, wait, 18);
        if (phase2 || px < 640 === (x === 280)) {
          mark(g, 'eddy', { x, y }, 202, wait, 8);
        }
      }
      break;
    }
    case 'swim': {
      const pools = g.fields.filter((h) => h.kind === 'pool');
      const to = pools.find((h) => h.x > 640 !== e.x > 640) ?? { x: 640 + 415 * f, y: 380 };
      route(g, e, [p, to], 642 * hard);
      if (phase2) mark(g, 'eddy', { x: px, y: py }, 161, wait, 4.5);
      break;
    }
    case 'brood':
      for (let i = 0; i < 1 + Math.min(piecesLeft, Number(phase2) + 1); i++) {
        const at = { x: 236 + 388 * i + 90 * Math.cos(i + g.turn), y: 448 + (i % 2) * 127 };
        mark(g, 'cocoon', at, 30, wait, 5.8 + i * 0.65);
      }
      for (let i = -1; i < 2; i++) {
        mark(g, 'resin', { x: clamp(px + i * 176, 70, 1210), y: py - Math.abs(i) * 56 }, 56, wait, 5);
      }
      break;
    case 'song':
    case 'pulse':
      mark(g, 'wave', e, 1250, wait, (g.kind === 6 ? 3.45 : 4.2) / hard);
      if (phase2 && piecesLeft) mark(g, 'wave', e, 1150, wait + 0.94, 3.65 / hard);
      break;
    case 'hunt':
      route(g, e, [...g.trail, finishRay(e, p, 107)], 650 * hard);
      break;
    case 'breath':
      mark(g, 'flame', e, 33, wait, 2.62, finishRay(e, p, 410));
      break;
    case 'collapse':
      for (let i = 0; i < 7; i++) {
        mark(
          g,
          'boulder',
          i === 0 ? p : { x: 100 + i * 166, y: 388 + Math.sin(i + g.turn) * 225 },
          85,
          wait + i * 0.23,
          0.34
        );
      }
      break;
    case 'lure':
      g.attackTime = 2.45;
      break;
    case 'snap':
      route(g, e, [finishRay(e, p, 125)], 888 * hard);
      break;
    case 'shoal':
      for (let i = 0; i < (phase2 ? 7 : 5); i++) {
        const a = (i * TAU) / (phase2 ? 7 : 5) + g.turn;
        mark(
          g,
          'mine',
          { x: clamp(px + 185 * Math.cos(a), 52, 1228), y: clamp(py + 171 * Math.sin(a), 115, 699) },
          29,
          wait,
          5.7
        );
      }
      break;
    case 'roll': {
      const wall = f > 0 ? WIDTH - 83 : 83;
      const y = clamp(py * 1.3 - e.y * 0.3, 135, 645);
      const points = [{ x: wall, y }];
      if (piecesLeft >= (phase2 ? 2 : 3)) points.push({ x: WIDTH - wall, y: HEIGHT - y });
      if (piecesLeft === 3 && phase2) points.push({ x: wall, y: py });
      route(g, e, points, 965 * hard);
      break;
    }
    case 'press':
      for (let i = -2; i < 3; i++) {
        const x = px + i * 237;
        if (x < 0 || x > WIDTH) continue;
        mark(g, 'piston', { x, y: 0 }, 43, wait + Math.abs(i) * 0.13, 0.72, { x, y: HEIGHT });
      }
      break;
    case 'piston':
      for (let i = -1; i < 2; i++) {
        const y = py + i * 208;
        mark(g, 'piston', { x: 0, y }, 33, wait + Math.abs(i) * 0.17, 0.88, { x: WIDTH, y });
      }
      break;
    case 'prism':
      for (const part of g.parts) {
        if (part.hp > 0) mark(g, 'ray', part, 16, wait, 0.61, finishRay(part, p, 1220));
      }
      if (!piecesLeft || phase2) mark(g, 'ray', e, 26, wait + 0.31, 0.53, finishRay(e, p, 1300));
      break;
    case 'memory':
      g.trail.forEach((at, i) => {
        if (i % 2 === 0) mark(g, 'memory', at, 72, wait + i * 0.062, 0.39);
      });
      if (phase2) mark(g, 'wave', e, 1050, wait + 0.72, 3.05);
      break;
  }
}

function recover(g: GuardianState, e: EnemyEntity, time: number, exposed: boolean) {
  g.route.length = 0;
  e.aiState = 'recover';
  e.aiTimer = time;
  if (exposed) g.vulnerable = Math.max(g.vulnerable, time);
  g.cue = exposed ? (g.move === 'charge' ? 'Breach the belly!' : 'Strike now!') : '';
}

function attack(s: GoldveinState, e: EnemyEntity, g: GuardianState, hooks: Hooks, dt: number) {
  const p = s.player;
  if (g.route.length) {
    g.stride = g.distance * clamp(1 - e.aiTimer / g.attackTime, 0, 1);
    let remaining = g.stride;
    for (let i = 1; i < g.route.length; i++) {
      const from = g.route[i - 1],
        to = g.route[i];
      const d = distance(from, to);
      if (remaining > d && i < g.route.length - 1) {
        remaining -= d;
        continue;
      }
      e.x = from.x + ((to.x - from.x) * remaining) / d;
      e.y = from.y + ((to.y - from.y) * remaining) / d;
      if (Math.abs(from.x - to.x) > 22) g.facing = Math.sign(to.x - from.x);
      if (g.stride >= g.nextCarve && e.y > SURFACE - 36) {
        hooks.carve(e.x, e.y, e.radius * 0.85);
        g.nextCarve = g.stride + 24;
        if (g.move === 'swim') paint(s, e, 31, WATER, AIR);
      }
      break;
    }
  } else if (g.move === 'lure') {
    const d = distance(p, e);
    if (d < 610 && p.lungeTimer <= 0) {
      const pull = (dt * (p.boosting ? 455 : 1260)) / (d || 1);
      p.vx += (e.x - p.x) * pull;
      p.vy += (e.y - p.y) * pull;
    }
  }
  if (e.aiTimer > 0) return;
  if (g.move === 'charge') {
    hooks.carve(e.x, e.y + 26, 76);
    fx(s, e, 141, GOLD);
    s.cameraShake = Math.max(s.cameraShake, 0.47);
  }
  const stopped = g.move === 'charge' || g.move === 'roll' || g.move === 'snap' || g.move === 'hunt';
  recover(g, e, stopped ? (g.kind === 0 ? 2.35 : 1.42) : 0.96, stopped);
}

function stage(s: GoldveinState, e: EnemyEntity, g: GuardianState) {
  if (e.phase === 1 && (e.hp <= e.maxHp * 0.52 || g.grounded)) {
    e.phase = 2;
    s.hitStop = Math.max(s.hitStop, 0.086);
    s.cameraShake = Math.max(s.cameraShake, 0.84);
    s.bannerText = e.name.toUpperCase() + ' • II';
    s.bannerSubtext = g.grounded ? 'Wings clipped! The Queen is grounded.' : s.biome.bossPhase2Line;
    s.bannerTimer = 2.35;
    s.events.push({ type: 'boss_phase2', x: e.x, y: e.y, intensity: 1.4 });
    fx(s, e, 253, GOLD);
    g.fields = g.fields.filter(
      (h) => h.age >= 0 && (h.kind === 'pool' || h.kind === 'cocoon' || h.kind === 'flame')
    );
    recover(g, e, 1.2, true);
    if (g.kind === 3) g.turn = 3;
  }
  if (!g.enraged && e.hp <= e.maxHp * 0.18) {
    g.enraged = true;
    fx(s, e, 155, RED, 'ENRAGED');
  }
}

export function updateGuardian(s: GoldveinState, e: EnemyEntity, dt: number, hooks: Hooks): void {
  if (!e.alive) return;
  const g = s.guardian ?? (s.guardian = createGuardian(s, e));
  const p = s.player;
  e.hitCooldown = Math.max(0, e.hitCooldown - dt);
  e.hitFlash = Math.max(0, e.hitFlash - dt);
  e.stunTimer = Math.max(0, e.stunTimer - dt);
  g.partCd = Math.max(0, g.partCd - dt);
  g.parryCd = Math.max(0, g.parryCd - dt);
  g.vulnerable = Math.max(0, g.vulnerable - dt);
  g.age += dt;
  if (g.kind === 6 && !(g.move === 'prism' && (e.aiState === 'attack' || e.aiState === 'telegraph'))) {
    g.orbit += dt * (e.phase === 2 ? 0.85 : 0.48);
  }
  g.pressure *= Math.exp(-dt / 1.3);
  if (!g.trail.length || distance(p, g.trail[g.trail.length - 1]) >= 47) {
    g.trail.push({ x: p.x, y: p.y });
    if (g.trail.length > 15) g.trail.shift();
  }
  stage(s, e, g);
  if (g.kind === 3 && g.enraged && Math.floor(g.age / 2.55) !== Math.floor((g.age - dt) / 2.55)) {
    mark(g, 'boulder', p, 67, 1.45, 0.36);
  }
  const oldX = e.x,
    oldY = e.y;
  e.aiTimer -= dt;
  if (e.aiState === 'patrol') {
    const side = p.x < WIDTH / 2 ? 1 : -1;
    const descending = g.kind === 2 && g.turn % 3 === 1;
    const tx = g.kind === 6 ? 640 : clamp(p.x + side * (descending ? 12 : 223), 150, 1130);
    const ty = g.grounded
      ? SURFACE + 36
      : g.kind === 6
        ? 389
        : descending
          ? SURFACE + 18
          : g.kind === 2
            ? 176
            : g.kind === 0
              ? SURFACE - 21
              : clamp(p.y, 226, 559);
    const d = Math.hypot(tx - e.x, ty - e.y) || 1;
    const approach = Math.min(1, (dt * (g.kind === 6 ? 245 : 192)) / d);
    e.x += (tx - e.x) * approach;
    e.y += (ty - e.y) * approach;
    if (Math.abs(p.x - e.x) > 39) g.facing = g.kind === 6 ? 1 : Math.sign(p.x - e.x);
    if (e.aiTimer <= 0) announce(s, e, g);
  } else if (e.aiState === 'telegraph' && e.aiTimer <= 0) {
    e.aiState = 'attack';
    e.aiTimer = g.attackTime;
    g.cue = g.move === 'lure' ? 'Break the lantern' : '';
  } else if (e.aiState === 'attack') attack(s, e, g, hooks, dt);
  else if (e.aiState === 'recover' && e.aiTimer <= 0) {
    e.aiState = 'patrol';
    e.aiTimer = g.enraged ? 0.54 : e.phase === 2 ? 0.79 : 1.18;
    g.cue = '';
  }
  if (g.grounded) e.y += (SURFACE + 32 - e.y) * Math.min(1, 4 * dt);
  e.vx = (e.x - oldX) / dt;
  e.vy = (e.y - oldY) / dt;
  pin(g, e, dt);
  fields(s, e, g, hooks, dt);
  contact(s, e, g, hooks);
}

export function guardianDamage(s: GoldveinState, e: EnemyEntity, dmg: number, source: string): number {
  const g = s.guardian;
  if (!g) return dmg;
  const p = s.player;
  // Heavy sustained damage gradually hardens the shell. Compute pressure
  // from *incoming* power so a single large hit and a volley of splinters
  // meet similar resistance. It relaxes during evasive manoeuvres. Burst,
  // part breaks and counters are always useful and damage is never capped.
  const load = dmg / ([21, 30, 35, 42, 51, 61, 66][g.kind] * 1.3);
  const pressure = g.pressure + load * 0.57;
  g.pressure += load;
  dmg *= Math.min(1, Math.pow(pressure, -0.84));
  const exposed = g.vulnerable > 0 || e.stunTimer > 0;
  const armor = intact(g) / g.parts.length;
  const breach = p.breachSurgeTimer > 0 && source === 'drill';
  const underside = p.y > e.y + 4 && p.vy < 0;
  if (g.kind === 0 && (breach || underside) && exposed) return dmg * 2;
  if (source === 'reflect') return dmg * 1.65;
  // A precision attack defeats plates. Passive damage still chips the shell,
  // with the same multiplier for every build once the guard is broken.
  const pierce = breach || source === 'slam' || (source === 'drill' && p.lungeTimer > 0);
  if (exposed) return dmg * 1.38;
  if (pierce) return dmg * 1.08;
  const guard = [0.15, 0.36, 0.22, 0.34, 0.28, 0.4, 0.45][g.kind];
  return dmg * (1 - guard * armor);
}
