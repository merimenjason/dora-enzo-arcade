import { buildModifiers } from './goldvein-builds.js';
import { art, glow, oval, stroke, TAU, type Ink } from './goldvein-art.js';
import {
  breachSpeed,
  slamCooldown,
  slamLanding,
  slamRadius,
  surfaceAt,
  WORLD_W,
  CELL_OBSIDIAN,
  CELL_GRANITE,
  CELL_SIZE,
  GRID_W,
  FIXED_DT,
  hasRelic,
  type InputState,
  type GoldveinState,
  type PlayerState,
} from './goldvein-game.js';

const shade = '#160f24dc';
const hot = '#ff643c';
const gold = '#ffdb6e';
const ice = '#7bffec';

function tag(c: Ink, x: number, y: number, s: string, color: string) {
  c.save();
  c.font = '900 16px system-ui,sans-serif';
  const m = Math.ceil(c.measureText(s).width / 2) + 11;
  c.translate(Math.max(m + 4, Math.min(WORLD_W - m - 4, x)), y);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = shade;
  c.strokeStyle = color;
  c.lineWidth = 2;
  c.beginPath();
  c.roundRect(-m, -13, m * 2, 26, 8);
  c.fill();
  c.stroke();
  c.fillStyle = color;
  c.fillText(s, 0, -0.6);
  c.restore();
}

function arc(c: Ink, r: number, a: number, span: number, width: number, color: string) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  c.arc(0, 0, r, a, a + span);
  c.stroke();
}

// Dot the launch arc, assuming the pilot keeps the present heading. Shooting
// straight up can rebound from the ceiling, which substantially alters the arc.
function forecast(c: Ink, s: GoldveinState, input?: InputState) {
  const p = s.player;
  if (p.slamming || p.vy >= -70 || (p.inSoil && p.depth < 32)) return;
  let { x, y, vx, vy } = p;
  if (p.inSoil) {
    if (y - surfaceAt(s, x) > 150) return;
    let i = 0;
    while (y > surfaceAt(s, x) - 4 && i < 30) {
      i++;
      x += vx / 30;
      y += vy / 30;
      if (x < 26 || x > 1254) return;
      const cell = s.terrain[Math.floor(y / CELL_SIZE) * GRID_W + Math.floor(x / CELL_SIZE)];
      if (
        cell === CELL_OBSIDIAN ||
        (cell === CELL_GRANITE && p.lungeTimer < i / 30 && !(p.boosting && p.overdriveHeat > 0.52))
      )
        return;
      if (i % 3 === 0) oval(c, x, y, 2.7, 2.7, ice, shade, 1.3);
    }
    if (i === 30) return;
    vy = -breachSpeed(s, p.depth, p.vy);
    vx *= 1.12;
    glow(c, x, y, 37, ice, 0.51);
    oval(c, x, y, 15, 6, '#07292077', ice, 2);
  }
  // Integrate the air segment at simulation cadence. A pointer is a world
  // target, so the steering vector must be recomputed after each projected step.
  const response = (1 - Math.exp(-FIXED_DT * 6 * buildModifiers(s).turn)) * (hasRelic(s, 'nectar-dew') ? 1.25 : 1);
  for (let i = 0; i < 84; i++) {
    let steerY = 0;
    if (input) {
      let sx = input.steerX,
        sy = input.steerY;
      if (Math.hypot(sx, sy) < 0.1 && input.aimX != null && input.aimY != null) {
        sx = input.aimX - x;
        sy = input.aimY - y;
        if (Math.hypot(sx, sy) < 22) sx = sy = 0;
      }
      const d = Math.max(1, Math.hypot(sx, sy));
      steerY = sy / d;
      vx += ((sx / d) * (p.boosting ? 550 : 405) - vx) * response;
    }
    vy += (1010 + steerY * 440) * FIXED_DT;
    y += vy * FIXED_DT;
    x += vx * FIXED_DT;
    if (y < 58) {
      y = 58;
      vy *= -0.32;
    }
    if (x < 26 || x > 1254) {
      vx *= -0.57;
      x = Math.max(26, Math.min(1254, x));
    }
    if (y > surfaceAt(s, x) + 3) break;
    const r = 2.9 - i * 0.019;
    if (i % 4 === 0) oval(c, x, y, r, r, '#fff6b8', shade, 1.3);
  }
}

export function drawTrajectory(c: Ink, s: GoldveinState, t: number, input?: InputState) {
  const p = s.player;
  forecast(c, s, input);
  if (p.inSoil || (p.slamCd > 0 && !p.slamming)) return false;
  const { x, y } = p.slamming ? { x: p.slamTarget, y: surfaceAt(s, p.slamTarget) } : slamLanding(s);
  const r = slamRadius(s);
  const target = s.enemies.some((e) => e.alive && Math.hypot(x - e.x, y - e.y) <= r + e.radius);
  const now = !p.slamming && p.apex > 45 && (target || p.vy > -110);
  const col = now ? gold : '#fff0b0';
  const dy = y - p.y;
  c.save();
  c.translate(x, y);
  if (dy > 55) {
    c.setLineDash([4, 9]);
    c.lineDashOffset = -t * 29;
    stroke(c, shade, 5, p.x - x, -dy, 0, 0);
    stroke(c, col, 2.2, p.x - x, -dy, 0, 0);
    c.setLineDash([]);
  }
  c.fillStyle = now ? '#ffcc4720' : '#fff09b0d';
  c.beginPath();
  c.arc(0, 0, r, 0, TAU);
  c.fill();
  c.setLineDash([8, 9]);
  arc(c, r, 0, TAU, 3, '#36211e87');
  arc(c, r, 0, TAU, 1.8, now ? gold : '#fff8c49c');
  c.setLineDash([]);
  glow(c, 0, 0, 65, gold, 0.52);
  oval(c, 0, 0, 35, 10, shade, col, 2.7);
  oval(c, 0, 0, 23, 5, col);
  c.translate(0, -12 - Math.sin(t * 8) * 2);
  art(c, 'M-14 -15 L0 -9 L14 -15 L0 0Z', col, shade, 2);
  c.restore();
  return now;
}

function impending(p: PlayerState, x: number, y: number, vx: number, vy: number, r: number) {
  const dx = x - p.x,
    dy = y - p.y;
  const u = vx - p.vx,
    v = vy - p.vy;
  const close = -(dx * u + dy * v) / (u * u + v * v + 1);
  if (close < 0) return false;
  const dt = Math.min(0.28, close);
  return Math.hypot(dx + dt * u, dy + dt * v) < p.radius + r + 13;
}

function shouldCounter(s: GoldveinState) {
  const p = s.player;
  return (
    s.projectiles.some((e) => !e.friendly && impending(p, e.x, e.y, e.vx, e.vy, e.radius)) ||
    s.enemies.some(
      (e) =>
        e.alive &&
        e.aiState === 'attack' &&
        e.stunTimer <= 0 &&
        !s.guardian?.vulnerable &&
        impending(p, e.x, e.y, e.vx, e.vy, e.radius)
    )
  );
}

export function drawVitals(c: Ink, s: GoldveinState, t: number, slam: boolean) {
  const p = s.player;
  const parry = p.inSoil && !p.overheated && !p.lungeCooldown;
  const counter = parry && shouldCounter(s);
  const cd = p.inSoil ? Math.max(p.lungeCooldown / 1.15, p.overheated / 1.38) : p.slamCd / slamCooldown(s);
  const heat = p.overdriveHeat;
  const color = p.overheated || heat > 0.77 ? hot : heat > 0.42 ? '#ffab42' : gold;
  c.save();
  c.translate(p.x, p.y);
  if (heat > 0.025 || p.overheated) {
    const y = p.y > 692 ? -56 : 56;
    c.translate(0, y);
    stroke(c, shade, 10, -28, 0, 28, 0);
    stroke(c, '#b0847591', 5, -28, 0, 28, 0);
    stroke(c, color, 5, -28, 0, 56 * heat - 28, 0);
    if (heat > 0.77) glow(c, heat * 56 - 28, 0, 19, hot, 0.6 + 0.35 * Math.cos(t * 10));
    art(c, 'M-36 4 Q-42 1 -36 -4 L-35 -7 Q-29 1 -36 4Z', color, shade, 1);
    c.translate(0, -y);
  }
  if (p.parryTimer > 0 || p.invulnTimer > 0) {
    const active = p.parryTimer > 0;
    oval(c, 0, 0, 44, 44, active ? '#66ffe921' : '#ffffff06', active ? ice : '#fff7cc97', active ? 4 : 1.5);
    if (active) arc(c, 49, -Math.PI / 2, TAU * (p.parryTimer / 0.16), 3, '#fffde0');
  }
  if (!p.slamming) {
    const a = 0.5,
      span = 1.22;
    const fill = p.inSoil ? ice : gold;
    // Cooldown tracks the action the next press will actually perform.
    const angle = p.x > 1212 ? Math.PI : 0;
    c.rotate(angle);
    arc(c, 57, -a, span, 8, shade);
    if (cd < 1) arc(c, 57, -a, span * (1 - cd), 4, fill);
    c.rotate(-angle);
    if (cd <= 0) {
      c.translate(Math.cos(angle) * 57, 4);
      art(c, 'M0 -8 L7 0 L0 8 L-7 0Z', fill, shade, 1.8);
      if (parry) art(c, 'M-2 3 L0 -3 L2 3', null, shade, 1.6);
      else stroke(c, shade, 1.6, -2, -2, 0, 3, 2, -2);
    }
  }
  c.restore();
  if (counter || slam) {
    const y = p.y < 90 ? p.y + 81 : p.y - 81;
    tag(c, p.x, y, counter ? 'COUNTER' : 'SLAM NOW', counter ? ice : gold);
  }
}
