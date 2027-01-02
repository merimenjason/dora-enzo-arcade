// The red glass is dangerous. Brass, mint and blue communicate interactable objects.
import type { PrismkeepState as Game, EnemyEntity as Enemy } from './prismkeep-game.js';
import { type Mark, coreReady, exposed, gap, markGeometry, orbit, pendulum, reversed, well } from './prismkeep-archons.js';

type C = CanvasRenderingContext2D;
const { sin, cos, PI, atan2, hypot, min } = Math;
const tau = PI * 2;
const gold = '#ffdf89',
  ruby = '#ff6351',
  brass = '#c38744',
  brown = '#31202b',
  pale = '#fff5bf',
  white = '#fffde8',
  mint = '#76ffe6',
  blue = '#86eaff';

function stage(c: C, x: number, y: number, angle = 0) {
  c.save();
  c.translate(x, y);
  if (angle) c.rotate(angle);
}
function ring(c: C, x: number, y: number, r: number, color: string, width = 1, start = -PI / 2, length = tau) {
  c.beginPath();
  c.arc(x, y, r, start, start + length);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}
function disc(c: C, x: number, y: number, r: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.fill();
}
function line(c: C, x: number, y: number, u: number, v: number, color: string, width = 1) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(u, v);
  c.stroke();
}
function badge(c: C, x: number, y: number, label: string, color: string) {
  c.save();
  c.font = '800 11px system-ui,sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const w = c.measureText(label).width / 2 + 9;
  c.fillStyle = '#201623ed';
  c.strokeStyle = color;
  c.lineWidth = 1;
  c.beginPath();
  c.roundRect(x - w, y - 10, w * 2, 20, 5);
  c.fill();
  c.stroke();
  c.fillStyle = color;
  c.fillText(label, x, y + 0.5);
  c.restore();
}
function petal(c: C, x: number, y: number, r: number, h: number, color: string) {
  c.beginPath();
  c.moveTo(x, y - h);
  c.lineTo(x + r, y);
  c.lineTo(x, y + h);
  c.lineTo(x - r, y);
  c.closePath();
  c.fillStyle = color;
  c.fill();
}
function glow(c: C, r: number, tint: string) {
  const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, tint);
  g.addColorStop(1, 'transparent');
  c.fillStyle = g;
  c.fillRect(-r, -r, r * 2, r * 2);
}

function rose(c: C, x: number, y: number, t: number) {
  stage(c, x, y, 0.08 * sin(t * 2));
  glow(c, 44, '#ffb7337a');
  // Mullioned rose panes have a bright crack instead of the circular mirror frame.
  const p = [gold, '#ad522e', '#ffbd36', pale, '#de822b', '#ffbd36'];
  for (let i = 0; i < 8; i++) {
    const k = (i * PI) / 4;
    const u = cos(k) * 14,
      v = sin(k) * 14;
    disc(c, u, v, 11, brown);
    disc(c, u, v, 8, p[i % 6]);
  }
  ring(c, 0, 0, 26, gold, 1.5);
  disc(c, 0, 0, 13, brown);
  disc(c, 0, 0, 11, '#cd4f2a');
  petal(c, 0, 0, 6, 9, gold);
  for (let i = 0; i < 4; i++) {
    c.rotate(PI / 2);
    petal(c, 0, -29, 3, 6, pale);
  }
  c.beginPath();
  c.moveTo(-17, -20);
  c.lineTo(-5, -10);
  c.lineTo(-8, 2);
  c.lineTo(9, 7);
  c.lineTo(8, 13);
  c.lineTo(19, 19);
  c.strokeStyle = brown;
  c.lineWidth = 3;
  c.stroke();
  c.translate(1, 0);
  c.strokeStyle = white;
  c.lineWidth = 1.5;
  c.stroke();
  c.restore();
}

function drawClock(c: C, s: Game, i: number) {
  const w = pendulum(s, i),
    theta = atan2(w.y - 105, w.x - w.base);
  const path = pendulum(s, i, 0.4),
    future = atan2(path.y - 105, path.x - w.base);
  if (!w.stop) {
    c.save();
    c.setLineDash([2, 8]);
    ring(c, w.base, 105, 335, '#ffc67277', 4, PI / 2 - 0.55, 1.1);
    c.setLineDash([]);
    const start = min(theta, future),
      span = Math.abs(theta - future);
    ring(c, w.base, 105, 335, '#ee3d502e', 60, start, span);
    ring(c, w.base, 105, 335, '#ff8763b3', 2, start, span);
    c.restore();
  }
  stage(c, w.base, 105, theta - PI / 2);
  line(c, 0, 0, 0, 316, brown, 10);
  line(c, 0, 0, 0, 316, brass, 6);
  line(c, -1, 0, -1, 316, pale, 1.5);
  for (const y of [61, 202, 296]) {
    petal(c, 0, y, 10, 23, brown);
    petal(c, 0, y, 8, 20, gold);
    petal(c, 0, y, 6, 16, '#22688d');
  }
  disc(c, 0, 0, 17, brown);
  ring(c, 0, 0, 14, gold, 3);
  disc(c, 0, 0, 7, brass);
  c.translate(0, 335);
  glow(c, 62, w.stop ? '#276da8a0' : '#ff3a36df');
  if (!w.stop)
    for (let j = 0; j < 16; j++) {
      c.rotate(PI / 8);
      petal(c, 0, -30, 6, 11, brown);
      petal(c, 0, -30, 4, 9, ruby);
    }
  disc(c, 0, 0, 31, brown);
  disc(c, 0, 0, 28, brass);
  disc(c, 0, 0, 24, w.stop ? '#13324a' : '#78202f');
  ring(c, 0, 0, 27, gold, 2);
  ring(c, 0, 0, 21, w.stop ? blue : ruby, 2);
  for (let j = 0; j < 12; j++) {
    c.rotate(PI / 6);
    line(c, 0, -20, 0, j % 3 ? -17 : -14, gold, 1.6);
  }
  c.rotate(s.archon.clock);
  line(c, 0, 0, 0, -15, pale, 2);
  line(c, 0, 0, 10, -3, pale, 2);
  disc(c, 0, 0, 4, gold);
  c.restore();
}

function vortex(c: C, s: Game, t: number, i: number) {
  const p = well(s, i);
  const gravity = s.sanctumIndex === 3;
  stage(c, p.x, p.y);
  glow(c, gravity ? 143 : 71, gravity ? '#1a0734ef' : '#287feab5');
  const r = gravity ? 84 : 53;
  for (let j = 0; j < 3; j++) {
    ring(c, 0, 0, r - j * 13, gravity ? '#eabaff9e' : '#78f2ffb3', 1.7, t * (j + 1), 4);
    const z = t * (j + 1) + 4;
    petal(c, (r - j * 13) * cos(z), (r - j * 13) * sin(z), 3, 5, gravity ? '#f0bfff' : mint);
  }
  if (gravity) {
    c.rotate(-0.4);
    c.scale(1.5, 0.46);
    ring(c, 0, 0, 40, '#fbe3ff99', 5);
    ring(c, 0, 0, 34, '#eb91e7cc', 3);
    disc(c, 0, 0, 28, '#190f2e');
  } else {
    const u = sin(t * 3) * 2;
    petal(c, 0, u, 9, 15, blue);
    petal(c, 0, u, 6, 10, '#182640');
    line(c, -4, u, 4, u, mint, 2);
    line(c, 0, u - 4, 0, u + 4, mint, 2);
  }
  c.restore();
}

function platform(c: C, h: Mark, f: number) {
  const x = h.x1 - 117,
    y = h.y1 - 101;
  c.save();
  c.translate(x, y);
  c.beginPath();
  c.roundRect(0, 0, 234, 202, 12);
  c.clip();
  if (f < 1) {
    c.fillStyle = '#f3314e20';
    c.fillRect(0, 0, 234, 202);
    for (let i = 0; i < 8; i++) {
      const a = i * 0.814,
        b = 100 * f;
      const X = 117 + cos(a) * b * 0.53,
        Y = 101 + sin(a) * b * 0.57;
      line(c, 117, 101, X, Y, ruby, 3);
      line(c, X, Y, X + cos(a + 0.45) * b, Y + sin(a + 0.45) * b, ruby, 1.4);
    }
    ring(c, 117, 101, 33, ruby, 3, -PI / 2, tau * (1 - f));
  } else {
    c.fillStyle = '#0b0c22ed';
    c.fillRect(0, 0, 234, 202);
    for (let j = 1; j < 41; j++) disc(c, (j * 97) % 234, (j * 71) % 202, 1.1, j % 3 ? '#926396' : white);
    for (let j = 1; j <= 8; j++) petal(c, 14 + j * 25, 23 + ((h.age * 69 + j * 57) % 178), 4, 10, '#884671');
  }
  c.strokeStyle = ruby;
  c.lineWidth = 5;
  c.strokeRect(1, 1, 232, 200);
  c.restore();
}

function lane(c: C, h: Mark, t: number) {
  const seg = h.age < h.warn ? h : markGeometry(h);
  const f = min(1, h.age / h.warn);
  const len = hypot(seg.x2 - seg.x1, seg.y2 - seg.y1);
  if (!len) return;
  const angle = atan2(seg.y2 - seg.y1, seg.x2 - seg.x1);
  stage(c, seg.x1, seg.y1, angle);
  const r = h.r;
  if (h.kind === 'bolt') {
    if (f < 1) {
      for (let x = 149 + 34 * f; x < len; x += 52) {
        disc(c, x, 0, 4, '#4b2033');
        disc(c, x, 0, 2 + f * 1.6, ruby);
      }
      ring(c, 126, 0, 16 - 6 * f, pale, 2);
      disc(c, 126, 0, 10 * f, ruby);
    }
    c.restore();
    return;
  }
  if (f < 1) {
    // The shaded arc shows sweep direction. The bright dashed line is the starting ray.
    if (h.arc) {
      c.beginPath();
      c.moveTo(0, 0);
      c.arc(0, 0, len, 0, h.arc, h.arc < 0);
      c.closePath();
      c.fillStyle = '#ff374817';
      c.fill();
      ring(c, 0, 0, 138, '#ff826690', 3, min(h.arc, 0), Math.abs(h.arc));
      petal(c, 138 * cos(h.arc), 138 * sin(h.arc), 5, 5, ruby);
    }
    c.fillStyle = '#ff57412a';
    c.fillRect(0, -r, len, r * 2);
    c.setLineDash([9, 7]);
    c.lineDashOffset = -20 * t;
    line(c, 0, 0, len, 0, '#3f0c1c', 5);
    line(c, 0, 0, len, 0, f > 0.8 ? '#ffb689' : '#ff5468', 2.6);
    c.setLineDash([]);
    if (len > 110) {
      const d = r + 11 * (1 - f);
      for (let x = 52; x < len - 15; x += 96) {
        line(c, x, -d, x + 11, 0, ruby, 2);
        line(c, x, d, x + 11, 0, ruby, 2);
      }
    }
  } else {
    const lava = h.kind === 'fissure';
    line(c, 0, 0, len, 0, '#4f0c2394', r * 2 + 10);
    line(c, 0, 0, len, 0, lava ? '#c92928' : '#ff3e4bdd', r * 2);
    line(c, 0, 0, len, 0, lava ? '#fd8a29' : '#ff9387', r * 1.3);
    if (lava) {
      for (let x = 3; x < len; x += 15) petal(c, x, sin(x + t * 4) * 8, 11, 6, '#ffe176');
    } else line(c, 0, 0, len, 0, '#fff9d6', min(r, 0.52 * r + 1));
  }
  c.restore();
}

// A clenched gauntlet follows its warning all the way to the impact point.
function gauntlet(c: C, h: Mark, f: number) {
  const phase = f * f;
  const dx = h.x2 - h.x1,
    dy = h.y2 - h.y1;
  stage(c, h.x1 + dx * phase, h.y1 + dy * phase, atan2(dy, dx));
  const scale = 0.72 + 0.52 * f;
  c.scale(scale, scale);
  glow(c, 42, '#ff682dca');
  for (let j = -1; j < 2; j++) line(c, -18, 10 * j, -40 - (j ? 0 : 18), 7 * j, '#ff7a4eee', 4);
  function plate(x: number, y: number, w: number, h: number) {
    c.fillStyle = '#8a2836';
    c.strokeStyle = '#341627';
    c.lineWidth = 2.5;
    c.beginPath();
    c.roundRect(x, y, w, h, 4);
    c.fill();
    c.stroke();
    line(c, x + 4, y + 2, x + w - 4, y + 2, '#ffb263', 2);
    line(c, x + 3, y + h - 3, x + w - 3, y + h - 3, '#541a2f', 2.5);
  }
  plate(-25, -16, 22, 32);
  plate(-15, -18, 30, 36);
  for (let k = 0; k < 4; k++) plate(4, -20 + k * 10, k === 0 || k === 3 ? 17 : 20, 10);
  petal(c, -11, 0, 8, 11, '#491c32');
  petal(c, -11, 0, 5, 8, ruby);
  petal(c, -12, -1, 2, 5, gold);
  c.rotate(-0.42);
  plate(-15, 10, 26, 11);
  c.restore();
}

function impact(c: C, h: Mark) {
  const f = min(1, h.age / h.warn),
    r = h.r;
  const fist = h.kind === 'fist';
  const rewind = h.kind === 'rewind';
  if (fist && f < 1) {
    c.setLineDash([3, 6]);
    line(c, h.x1, h.y1, h.x2, h.y2, ruby, 3);
    c.setLineDash([]);
    gauntlet(c, h, f);
  }
  stage(c, fist ? h.x2 : h.x1, fist ? h.y2 : h.y1);
  if (f >= 1) {
    disc(c, 0, 0, r, rewind ? '#67c4ffd9' : '#f93e38bf');
    disc(c, 0, 0, r * 0.75, rewind ? '#b9dfff' : '#ff8c48cd');
    ring(c, 0, 0, r, white, 3);
    ring(c, 0, 0, (r * (h.age - h.warn)) / h.life, rewind ? blue : gold, 6);
  } else {
    const counter = fist && h.age >= h.warn - 0.56;
    disc(c, 0, 0, r, rewind ? '#63c5ff26' : '#ed1c4933');
    c.setLineDash([8, 6]);
    ring(c, 0, 0, r, rewind ? blue : ruby, 3);
    c.setLineDash([]);
    ring(c, 0, 0, r * (1 - f) + 0.1, rewind ? blue : '#ffab75', 2.5);
    if (counter) {
      line(c, -28, 14, 28, -14, mint, 4);
      badge(c, 0, 32, 'CUT FIST', mint);
    } else if (rewind) badge(c, 0, 0, 'REWIND', blue);
  }
  c.restore();
}

function archonPath(c: C, s: Game, b: Enemy, t: number) {
  const a = s.archon;
  if (s.sanctumIndex === 3) {
    for (let j = 0; j < 3; j++) {
      if (!a.parts[j].hp) continue;
      c.beginPath();
      for (let i = 0; i <= 60; i++) {
        const p = orbit(s, j, (tau * i) / 60);
        c.lineTo(b.x + p.x, b.y + p.y);
      }
      c.lineWidth = 4;
      c.strokeStyle = '#271b29b5';
      c.stroke();
      c.lineWidth = 1.5;
      c.strokeStyle = ['#ffc493', '#daabff', '#72d9ff'][j];
      c.stroke();
    }
  }
  if (s.sanctumIndex === 0 && !exposed(s)) {
    for (let j = 0; j < 3; j++) {
      const turn = t * 0.68 + (tau * j) / 3;
      ring(c, b.x, b.y, 114, '#45322b', 8, turn, 1.32);
      ring(c, b.x, b.y, 114, gold, 3, turn, 1.32);
      petal(c, b.x + 114 * cos(turn), b.y + 114 * sin(turn), 5, 8, pale);
    }
  }
}

export function drawArena(c: C, s: Game, t: number) {
  if (s.chamberKind === 'puzzle' || s.mode === 'puzzle') return;
  const a = s.archon,
    b = s.enemies.find((e) => e.isBoss && e.alive);
  c.save();
  c.beginPath();
  c.rect(48, 92, 1184, 616);
  c.clip();
  if (s.sanctumIndex === 0) for (const v of a.panes) rose(c, v.x, v.y, t);
  if (s.sanctumIndex === 1)
    for (let i = 0; i < 2; i++) {
      vortex(c, s, t, i);
      drawClock(c, s, i);
    }
  if (s.sanctumIndex === 3) vortex(c, s, t, 1);
  if (b && a.parts.length) archonPath(c, s, b, t);
  for (const h of a.threats) if (h.kind === 'fallen') platform(c, h, min(1, h.age / h.warn));
  c.restore();
}

function weakPoints(c: C, s: Game, b: Enemy) {
  const a = s.archon;
  if (!a.parts.length) return;
  const core = a.parts.length - 1,
    focus = s.player.aiming;
  for (const [i, p] of a.parts.entries()) {
    if (!p.hp) continue;
    const locked = i === core && !coreReady(s);
    const targeted = focus && s.player.previewRay.some((seg) => gap(p, seg) < p.radius + 18);
    const color = locked ? '#d0cfcb' : p.flash > 0 ? white : targeted ? mint : i === core ? gold : blue;
    stage(c, p.x, p.y);
    const r = (targeted || p.flash > 0 ? 1.14 : 1) * (i === core ? 14 : 10);
    c.globalAlpha = focus || p.flash > 0 || s.sanctumIndex === 3 ? 1 : 0.79;
    disc(c, 0, 0, r, brown);
    if (p.flash > 0) glow(c, 52, '#ffffe9fc');
    const unit = tau / p.max;
    for (let k = 0; k < p.max; k++) {
      ring(c, 0, 0, r, k < p.hp ? color : '#312238', 3, -PI / 2 + unit * k + 0.12, unit - 0.24);
    }
    if (locked) {
      ring(c, 0, -1, 4, color, 1.7, PI, PI);
      c.fillStyle = color;
      c.fillRect(-5, 0, 10, 6);
    } else {
      petal(c, 0, 0, r * 0.5, r * 0.73, color);
      petal(c, 0, 0, 2, 4, white);
    }
    if (targeted && i === core) {
      const label = locked ? (s.sanctumIndex === 2 ? 'BREAK TWO PLATES' : 'BREAK A PART') : 'BANK OR PERFECT';
      badge(c, 0, p.y < 217 ? 42 : -40, label, color);
    }
    c.restore();
  }
  if (exposed(s) && !focus) {
    const y = b.y + b.radius * 1.86;
    badge(c, b.x, y < 690 ? y : b.y - b.radius * 1.86, 'EXPOSED', mint);
  }
}
export function drawThreats(c: C, s: Game, t: number) {
  if (s.chamberKind === 'puzzle' || s.mode === 'puzzle') return;
  c.save();
  c.beginPath();
  c.rect(48, 92, 1184, 616);
  c.clip();
  const a = s.archon,
    b = s.enemies.find((e) => e.isBoss && e.alive);
  const flipped = reversed(s);
  // One label on the nearest mirror leaves room for the eclipse and floor warnings.
  const nearest = flipped
    ? s.mirrors.reduce((best, m) => {
        const d = (p: typeof m) => hypot(p.x - s.player.x, p.y - s.player.y);
        return d(m) < d(best) ? m : best;
      }, s.mirrors[0])
    : undefined;
  for (const m of s.mirrors) {
    const track = a.rotors.find((r) => r.id === m.id);
    if (track?.lock) {
      const frost = s.sanctumIndex === 1;
      disc(c, m.x, m.y, 33, '#170f27db');
      ring(c, m.x, m.y, 31, frost ? blue : ruby, 3, -PI / 2, min(1, track.lock / 3.2) * tau);
      stage(c, m.x, m.y);
      for (let i = 0; i < 3; i++) {
        c.rotate(PI / 3);
        line(c, 0, -18, 0, 18, frost ? blue : ruby, 2.7);
        if (frost) {
          line(c, 0, -11, 5, -16, blue, 2);
          line(c, 0, -11, -5, -16, blue, 2);
        }
      }
      c.restore();
    } else if (track?.heat) {
      ring(c, m.x, m.y, 33, '#ffa637', 4, -PI / 2, PI);
      badge(c, m.x, m.y + 40, 'HOT', gold);
    } else if (flipped) {
      stage(c, m.x, m.y, -t * 0.9);
      for (let i = 0; i < 2; i++) {
        c.rotate(PI);
        ring(c, 0, 0, 34, '#e597ff', 3, 0, 2.62);
        line(c, 34, 0, 29, 6, '#fbb8ff', 3);
        line(c, 34, 0, 39, 6, '#fbb8ff', 3);
      }
      c.restore();
      if (m === nearest) badge(c, m.x, m.y > 648 ? m.y - 46 : m.y + 46, 'REVERSED', '#ebb6ff');
    }
  }
  for (const h of a.threats) {
    if (h.kind === 'fallen') continue;
    if (h.kind === 'rewind' || h.kind === 'fist' || h.kind === 'burst') impact(c, h);
    else lane(c, h, t);
  }
  if (b) weakPoints(c, s, b);
  c.restore();
}
