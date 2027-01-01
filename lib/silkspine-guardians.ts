import type { SilkspineState as Game, EnemyEntity as Enemy } from './silkspine-game.js';

export const PARTS = [
  ['Resonant bronze', 'Bell', 'Perfect cuts send a second wave.'],
  ['Red filament', 'Spinneret', 'A transfer restores a quarter of your focus.'],
  ['Blue porcelain', 'Crown', 'All charged cuts reflect incoming orbs.'],
  ['Sea glass', 'Tail', 'Leave an ink blade on every dash.'],
  ['Kiln feather', 'Wing', 'Latching scorches enemies near the anchor.'],
  ['Eternal ember', 'Core', 'Survive one lethal hit per run.'],
  ['Jade shard', 'Mask', 'A perfect cut launches a flight of cranes.'],
  ['Eclipse paper', 'Fan', 'Stay in focus for twice as long.'],
] as const;
export const ACT_HINTS = [
  'Slice the red silk before it tightens. Jump through the bell rings.',
  'Ride the water to refresh your dash. Dodge the red plumes.',
  'Golden currents lift you. Dive between the red pillars.',
  'When the paper turns white, your own strokes become springboards.',
];

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export interface Hazard {
  kind: 'web' | 'tide' | 'kiln' | 'cut' | 'bell' | 'mirror' | 'spring';
  x: number;
  y: number;
  endX: number;
  endY: number;
  age: number;
  warn: number;
  span: number;
  width: number;
}
export function distanceToStroke(x: number, y: number, h: Hazard) {
  const a = h.endX - h.x,
    b = h.endY - h.y;
  const f = clamp(((x - h.x) * a + (y - h.y) * b) / (a * a + b * b || 1), 0, 1);
  return Math.hypot(x - h.x - f * a, y - h.y - f * b);
}

export function pulseRadius(h: Hazard) {
  return Math.max(0, h.age - h.warn) * 290 + 12;
}
export function seaLevel(t: number, x = 0) {
  return 561 + Math.sin(t * 1.45) * 50 + Math.cos(x * 0.011 - t * 2) * 22 + Math.sin(x * 0.024 + t * 1.2) * 6;
}
export function thermalX(i: number, t: number) {
  return 318 + i * 646 + Math.sin(t * 0.75 + i) * 124;
}
export function inverted(t: number) {
  return Math.sin(t * 0.82) > 0.63;
}

function pad(s: Game, b: Enemy) {
  if (b.phase !== 3 || !s.events.some((e) => e.type === 'cleave')) return;
  const { x, y } = s.player;
  const line = (kind: Hazard['kind'], cx: number, cy: number, warn: number, span: number) => {
    s.hazards.push({ kind, x: cx - 105, y: cy, endX: cx + 105, endY: cy, width: 9, age: 0, warn, span });
  };
  line('spring', x, Math.min(y + 42, 667), 0, 4.5);
  // The mirrored counterstroke only appears once there is room to read it.
  if (!s.hazards.some((h) => h.kind === 'mirror')) line('mirror', 1280 - x, y, 1.25, 0.35);
}

export function environment(s: Game, dt: number, hit: () => void) {
  const p = s.player,
    t = s.chamberElapsed,
    b = s.chamberKind === 'boss' ? s.enemies[0] : undefined;
  if (s.actIndex === 1 && p.y > seaLevel(t, p.x) - 8 && p.vy > 0) {
    p.vy = -455;
    p.vx += 95 * Math.cos(t);
    p.dashCd = 0;
    s.events.push({ type: 'wave', x: p.x, y: p.y, intensity: 0.45 });
  }
  if (s.actIndex === 2 && p.y > 239 && (Math.abs(p.x - thermalX(0, t)) < 64 || Math.abs(p.x - thermalX(1, t)) < 64)) {
    p.vy = Math.max(-460, p.vy - 1690 * dt);
  }
  if (s.actIndex === 3 && !p.tetherActive && inverted(t)) p.vy -= 1270 * dt;
  if (b) pad(s, b);
  if (!s.hazards.length) return;
  for (const h of s.hazards) {
    h.age += dt;
    if (h.age >= h.warn + h.span) continue;
    const dist = h.kind === 'bell' ? Math.abs(Math.hypot(p.x - h.x, p.y - h.y) - pulseRadius(h)) : distanceToStroke(p.x, p.y, h);
    if (h.kind === 'spring') {
      if (dist < 26 && p.vy > 0 && p.y <= h.y && h.age > 0.32 && !p.tetherActive) {
        p.vy = -475;
        p.dashCd = 0;
        h.age = Infinity;
        s.events.push({ type: 'tether', x: p.x, y: p.y, intensity: 0.45 });
      }
      continue;
    }
    if (h.kind === 'web' && p.cleaveTimer > 0 && p.grade && dist < 41) {
      h.age = Infinity;
      p.focusMeter = Math.min(1, p.focusMeter + 0.14);
      s.runScore += 90;
      if (b) {
        b.stunTimer = Math.max(0.38, b.stunTimer);
        b.sealCd = Math.max(0, b.sealCd - 0.42);
      }
      s.events.push({ type: 'parry', x: p.x, y: p.y, intensity: 0.6 });
    } else if (h.age >= h.warn && dist < h.width + p.radius * 0.62) {
      if (p.cleaveTimer > 0 && p.grade === 2) {
        h.age = Infinity;
        s.runScore += 120;
        s.events.push({ type: 'parry', x: p.x, y: p.y, intensity: 0.7 });
      } else hit();
    }
  }
  s.hazards = s.hazards.filter((h) => h.age < h.warn + h.span);
}

// The renderer previews the same rays the volley will travel. Losing a part
// during the windup can shrink the fan before it fires.
export function fan(s: Game, b: Enemy) {
  const late = b.phase >= 2,
    extra = s.rank > 0 ? 2 : 0;
  let n: number, speed: number, spread: number;
  let angle = Math.atan2(b.targetY - b.y, b.targetX - b.x);
  switch (s.actIndex) {
    case 0:
      if (s.attacks % 2 === 0) return null;
      n = (late ? 5 : 3) + extra;
      speed = 200;
      spread = 1.1;
      break;
    case 1:
      n = (late ? 9 : 6) + extra - (s.broken.includes(2) ? 2 : 0);
      angle = -Math.PI / 2;
      speed = 265;
      spread = 2.95;
      break;
    case 2:
      n = (late ? 7 : 3) + extra;
      speed = 255;
      spread = 2.2;
      break;
    default:
      n = (b.phase === 3 ? 7 : late ? 5 : 3) + extra - (s.broken.includes(6) ? 2 : 0);
      speed = 325;
      spread = 1.45;
  }
  speed *= (s.seals.includes('abyssal-surge') ? 0.68 : 1) * (1 + s.rank * 0.065);
  const rays = Array.from({ length: n }, (_, i) => angle + spread * (n === 1 ? 0 : i / (n - 1) - 0.5));
  return { rays, speed };
}

function volley(s: Game, b: Enemy) {
  const pattern = fan(s, b);
  if (!pattern) return;
  const { speed, rays } = pattern;
  for (const a of rays) {
    if (s.projectiles.length >= 96) break;
    s.projectiles.push({
      id: s.nextId++,
      friendly: false,
      kind: 'enemy_orb',
      x: b.x,
      y: b.y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      radius: 10,
      damage: 1,
      homing: false,
      pierce: 0,
      age: 0,
      maxAge: 4,
      color: '#ff5437',
    });
  }
}

// All marks lock to world coordinates at the start of the windup.
// Timers are measured in simulation time, so focus and hit-stop affect both the line and the strike.
function windup(s: Game, b: Enemy) {
  const { x, y } = s.player,
    even = s.attacks % 2 === 0,
    late = b.phase >= 2;
  const pair = s.rank >= 2,
    awakened = s.rank === 3;
  b.aiState = 'telegraph';
  b.telegraphMax = b.aiTimer = (late ? 0.91 : 1.14) / (1 + s.rank * 0.075);
  b.targetX = x;
  b.targetY = y;
  const mark = (
    kind: Hazard['kind'],
    x: number,
    y: number,
    endX: number,
    endY: number,
    width: number,
    span: number,
    delay = 0,
  ) => {
    s.hazards.push({ kind, x, y, endX, endY, width, span, age: 0, warn: b.telegraphMax + delay });
  };
  switch (s.actIndex) {
    case 0: {
      // A broken spinneret weakens the silk. Breaking the bell suppresses its echo.
      const duration = s.broken.includes(1) ? 1.1 : 2.3;
      if (even) {
        const a = clamp(x, 135, 1145),
          tilt = clamp((y - 100) / 580, 0, 1) * 384;
        mark('web', a - tilt, 100, a + 384 - tilt, 680, 9, duration);
        if (late || pair) mark('web', a + tilt, 100, a - 384 + tilt, 680, 9, duration, 0.24);
        if (awakened) mark('web', 0, y, 1280, y, 8, duration, 0.58);
      } else {
        mark('bell', b.x, b.y, b.x, b.y, 10, 2.7);
        if ((late || pair) && !s.broken.includes(0)) mark('bell', b.x, b.y, b.x, b.y, 8, 2.7, 0.76);
      }
      break;
    }
    case 1: {
      if (even) {
        mark('tide', x, 675, x, 85, 49, 0.48);
        if (late || pair) mark('tide', 1280 - x, 675, 1280 - x, 85, 41, 0.45, 0.55);
        if (awakened) mark('tide', 640, 675, 640, 85, 38, 0.45, 0.94);
      } else {
        const crest = seaLevel(s.chamberElapsed + b.telegraphMax, 640);
        mark('tide', 0, crest, 1280, crest, 37, 0.64);
        if (late && !s.broken.includes(3)) mark('tide', 0, crest - 170, 1280, crest - 170, 22, 0.36, 0.55);
      }
      break;
    }
    case 2: {
      const slots = 3 + Number(late) + Number(pair);
      const span = s.broken.includes(5) ? 0.64 : 1.08;
      for (let i = 0; i < slots; i++) {
        const col = (x + (i * 1280) / slots) % 1280;
        mark('kiln', col, 675, col + (even ? 0 : 145), 85, 40, span, i * 0.11);
      }
      if (awakened) mark('kiln', 0, 222, 1280, 222, 27, 0.52, 0.75);
      break;
    }
    case 3: {
      const d = even ? 310 : -310;
      mark('cut', x - d, 68, x + d, 679, 18, 0.26);
      if (late || pair) mark('cut', x + d, 68, x - d, 679, 18, 0.26, 0.46);
      if (b.phase === 3 || awakened) {
        mark('mirror', 0, y, 1280, y, 17, 0.24, 0.89);
        if (!s.broken.includes(7)) mark('mirror', 1280 - x, 80, 1280 - x, 690, 17, 0.24, 1.24);
      }
      break;
    }
  }
  s.events.push({ type: 'warning', x: b.x, y: b.y, intensity: 1 });
}

export function guardianAI(s: Game, b: Enemy, dt: number) {
  const p = s.player,
    t = s.chamberElapsed,
    act = s.actIndex,
    late = b.phase >= 2,
    fin = b.phase === 3;
  b.sealAngle += dt * (late ? 0.94 : 0.64) * (act === 1 ? -1 : 1);
  b.sealCd = Math.max(0, b.sealCd - dt);
  b.stunTimer = Math.max(0, b.stunTimer - dt);
  // Stagger pins the exposed body. It never rewinds a trap already laid.
  const move = (x: number, y: number, rate: number) => {
    if (b.stunTimer > 0) return;
    b.vx = (x - b.x) * rate;
    b.vy = (y - b.y) * rate;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
  };
  b.vx = b.vy = 0;
  if (!s.attacks && b.aiState === 'patrol') b.aiTimer = Math.min(0.21, b.aiTimer);
  b.aiTimer -= dt;
  switch (b.aiState) {
    case 'patrol': {
      switch (act) {
        case 0:
          move(670 + 320 * Math.sin(t * 0.64), 225 + 68 * Math.cos(t * 1.5), 1.45);
          break;
        case 1:
          move(630 + 440 * Math.cos(t * 0.82), 410 + 102 * Math.sin(t * 1.64), 2.3);
          break;
        case 2:
          move(640 + 350 * Math.sin(t * 0.65), 234 + 75 * Math.sin(3 * t), 1.5);
          break;
        case 3:
          move(p.x < 640 ? 895 : 385, clamp(p.y, 175, 488), 1.8);
          break;
      }
      if (b.aiTimer <= 0) windup(s, b);
      break;
    }
    case 'telegraph': {
      if (b.aiTimer > 0) return;
      b.aiState = 'attack';
      b.aiTimer = 0.64;
      volley(s, b);
      s.attacks++;
      break;
    }
    case 'attack': {
      if (act === 0 && late && s.attacks % 2 === 1) move(b.targetX, 499, 3);
      if (act === 1 && s.attacks % 2 === 1) move(b.targetX, 172, 5);
      if (act === 3) move(b.targetX, b.targetY, 5);
      if (act === 2 && !s.broken.includes(4) && !b.stunTimer) p.vx += Math.sign(p.x - b.x) * 460 * dt;
      if (b.aiTimer <= 0) {
        b.aiState = 'recover';
        b.aiTimer = late ? 0.62 : 1.05;
      }
      break;
    }
    case 'recover': {
      if (act === 1) move(b.x, 550, 3.5);
      if (b.aiTimer <= 0) {
        b.aiState = 'patrol';
        b.aiTimer = fin ? 0.5 : late ? 0.87 : 1.2;
      }
    }
  }
  b.x = clamp(b.x, 115, 1165);
  b.y = clamp(b.y, 158, 558);
}
