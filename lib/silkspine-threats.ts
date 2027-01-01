import type { SilkspineState } from './silkspine-game.js';
import { fan, inverted, pulseRadius, seaLevel, thermalX, type Hazard } from './silkspine-guardians.js';

type C = CanvasRenderingContext2D;
const { PI, sin, cos } = Math;
const TAU = PI * 2;

function line(c: C, color: string, width: number) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}
function circle(c: C, x: number, y: number, r: number) {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
}
function mote(c: C, x: number, y: number, r: number) {
  c.beginPath();
  c.moveTo(x - r, y);
  c.lineTo(x, y + r * 1.7);
  c.lineTo(x + r, y);
  c.lineTo(x, y - r * 1.7);
  c.fill();
}

// Ridges move in the same phase as the physical spring surface.
function waves(c: C, t: number) {
  const g = c.createLinearGradient(0, 488, 0, 678);
  g.addColorStop(0, '#68c4ccbb');
  g.addColorStop(0.46, '#276991da');
  g.addColorStop(1, '#0a203fff');
  c.beginPath();
  c.moveTo(-20, 683);
  for (let x = -20; x <= 1300; x += 8) c.lineTo(x, seaLevel(t, x));
  c.lineTo(1300, 683);
  c.closePath();
  c.fillStyle = g;
  c.fill();
  c.save();
  c.clip();
  for (let j = 0; j < 5; j++) {
    c.beginPath();
    for (let x = -24; x <= 1304; x += 8) {
      const y = seaLevel(t, x) + 19 + j * 26 + (j * 4 + 6) * sin(x * 0.017 + t * 1.84 + j);
      c.lineTo(x, y);
    }
    line(c, '#092b5099', 6);
    line(c, '#90d3de9a', 1.75);
  }
  // Crest curls and broken bands of foam, in the style of the printed backdrop.
  for (let i = 0; i < 11; i++) {
    const x = ((i * 132 + t * 74) % 1452) - 90,
      y = seaLevel(t, x) + 40 + 18 * sin(i * 41);
    c.beginPath();
    c.moveTo(x + 70, y + 9);
    c.quadraticCurveTo(x + 12, y + 14, x - 3, y - 13);
    c.bezierCurveTo(x - 12, y - 26, x - 29, y - 10, x - 13, y - 6);
    c.bezierCurveTo(x - 28, y - 11, x - 35, y + 6, x - 63, y + 2);
    line(c, '#134577', 9);
    line(c, '#b7e7dcab', 3);
  }
  c.restore();
  c.beginPath();
  for (let x = -20; x <= 1300; x += 5) c.lineTo(x, seaLevel(t, x));
  line(c, '#062a50', 10);
  line(c, '#81c4d3', 7);
  line(c, '#fff9d3', 3);
  c.fillStyle = '#fffde4';
  for (let i = 0; i < 106; i++) {
    const x = ((i * 98.7 + t * 45) % 1320) - 20,
      y = seaLevel(t, x) + sin(i * 38 + t * 2.3) * 5 - 3;
    const k = sin(t * 3 + i);
    circle(c, x, y, 2.6 + k);
    c.fill();
    if (k > 0) {
      circle(c, x + 2, y - k * 11, 1.5 * k);
      c.fill();
    }
  }
}

function lift(c: C, t: number) {
  for (let i = 0; i < 2; i++) {
    const x = thermalX(i, t);
    const glow = c.createLinearGradient(x - 64, 0, x + 64, 0);
    glow.addColorStop(0, '#ffe09900');
    glow.addColorStop(0.5, '#ffdc863c');
    glow.addColorStop(1, '#ffe09900');
    c.fillStyle = glow;
    c.fillRect(x - 64, 245, 128, 433);
    // Split wind lines mark both edges of the updraft.
    for (let j = 0; j < 12; j++) {
      const k = (t * 0.61 + j * 0.309) % 1,
        a = x + sin(t * 3 + j * 56) * 55,
        y = 676 - 360 * k;
      c.beginPath();
      c.moveTo(a, y);
      const dx = 17 * cos(t * 3 + j);
      c.bezierCurveTo(a + dx, y - 32, a - dx, y - 70, a + dx, y - 89);
      c.quadraticCurveTo(a + dx * 1.5, y - 99, a + dx * 1.5 - 6, y - 100);
      c.globalAlpha = 0.64 * sin(k * PI);
      line(c, '#ffebae', j % 3 === 0 ? 2 : 1);
      c.fillStyle = '#fff4b2';
      mote(c, a + dx, y - 99, 2.1);
    }
    c.globalAlpha = 1;
    for (let j = 0; j < 3; j++) {
      const k = (t * 0.9 + j / 3) % 1;
      const y = 658 - k * 174,
        w = 23 - 5 * k;
      c.globalAlpha = sin(k * PI);
      c.beginPath();
      c.moveTo(x - w, y);
      c.lineTo(x, y - 12);
      c.lineTo(x + w, y);
      line(c, '#632814', 6);
      line(c, '#ffe994', 3);
    }
    c.globalAlpha = 1;
  }
}

// A pair of lacquer streamers at the frame edges reverses when gravity inverts.
function eclipse(c: C, s: SilkspineState, t: number) {
  const inverse = inverted(t);
  const last = s.enemies.some((e) => e.isBoss && e.phase === 3);
  if (last) {
    const paper = c.createRadialGradient(640, 310, 45, 640, 340, 704);
    paper.addColorStop(0, '#fff2c9ba');
    paper.addColorStop(0.5, '#dfd4b2cd');
    paper.addColorStop(1, '#f2e9d4a3');
    c.fillStyle = paper;
    c.fillRect(-20, -20, 1320, 698);
    c.save();
    c.translate(640, 275);
    c.rotate(t * -0.07);
    for (let j = 0; j < 11; j++) {
      const r = 142 + j * 7,
        k = sin(j * 61);
      c.beginPath();
      c.arc(0, 0, r, k * 1.22 + 2.6, k * 1.22 + 5.6 + cos(2 * j));
      line(c, j % 3 ? '#1d131630' : '#fff6caa0', j % 3 ? 4 : 1.5);
    }
    c.restore();
  }
  const near = inverted(t + 0.6) !== inverse;
  if (!inverse && !near) return;
  const color = inverse ? '#c6e6ff' : '#ffe89e';
  const wash = c.createLinearGradient(0, 0, 0, 670);
  wash.addColorStop(0, '#548aff4b');
  wash.addColorStop(0.55, '#bb9eff00');
  wash.addColorStop(1, '#b27aff4a');
  if (inverse) {
    c.fillStyle = wash;
    c.fillRect(0, 0, 1280, 678);
  }
  for (const x of [25, 1255]) {
    c.beginPath();
    c.moveTo(x, 104);
    c.lineTo(x, 672);
    line(c, '#130f2a80', 2);
    for (let i = 0; i < 5; i++) {
      const k = (t * 0.62 + i * 0.2) % 1,
        y = 113 + (inverse ? 1 - k : k) * 551;
      c.globalAlpha = sin(k * PI);
      c.beginPath();
      c.moveTo(x - 9, y);
      c.lineTo(x, y + (inverse ? -12 : 12));
      c.lineTo(x + 9, y);
      line(c, '#1a1832', 6);
      line(c, color, 3);
    }
  }
  if (inverse) {
    c.fillStyle = color;
    for (let i = 0; i < 36; i++) {
      const k = (t * 0.48 + i * 0.713) % 1;
      c.globalAlpha = sin(k * PI);
      mote(c, 640 + sin(i * 84) * 620, 675 - k * 562, 1.5 + (i % 3));
    }
  }
  c.globalAlpha = 1;
}

// A line of broken lacquer closes to a solid edge the moment it becomes dangerous.
// Paired arrowheads converge on both edges of the hit area.
function windup(c: C, h: Hazard, length: number) {
  const f = h.age / h.warn;
  const width = h.width;
  c.fillStyle = 'rgba(179,21,26,' + (0.1 + f * 0.19) + ')';
  c.fillRect(0, -width, length, width * 2);
  c.beginPath();
  for (const y of [-width, width]) {
    c.moveTo(0, y);
    c.lineTo(length, y);
  }
  line(c, '#351112e0', 4);
  c.setLineDash([14, 8]);
  c.lineDashOffset = -h.age * 52;
  line(c, '#ffc7a0', 2.3);
  c.setLineDash([]);
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(length, 0);
  line(c, '#4b161ccb', 7);
  line(c, '#ff3c28', 4.5);
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(length * 0.5 * f, 0);
  c.moveTo(length, 0);
  c.lineTo(length - length * 0.5 * f, 0);
  line(c, '#fff2b9', 2.3);
  const step = length / Math.max(1, Math.floor(length / 160));
  for (let x = step / 2; x < length; x += step) {
    const w = width + (1 - f) * 17;
    c.beginPath();
    for (const side of [-1, 1]) {
      c.moveTo(x - 6, side * (w + 8));
      c.lineTo(x, side * w);
      c.lineTo(x + 6, side * (w + 8));
    }
    line(c, '#611b23', 4.5);
    line(c, '#ffe7c5', 2);
  }
}

function web(c: C, h: Hazard, length: number, warning: boolean) {
  const wobble = warning ? Math.sin(14 * h.age) * 6 * (1 - h.age / h.warn) : 0;
  if (!warning) {
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(length, 0);
    line(c, '#280a18b8', 18);
    line(c, '#b81a34', 11);
    line(c, '#ff9161', 6);
    line(c, '#fffbcd', 2);
  }
  // Taut main cord and secondary spiral strands.
  for (const side of [-1, 1]) {
    c.beginPath();
    for (let i = 0; i <= length; i += 4) c.lineTo(i, side * (6 * sin(i * 0.064 + 1.8 * h.age) + wobble));
    line(c, warning ? '#ffb288' : '#fff1c4', 1.4);
  }
  for (let i = 55; i < length - 15; i += 100) {
    for (const sign of [-1, 1]) {
      c.beginPath();
      c.moveTo(i - 36, sign * 4);
      c.quadraticCurveTo(i - 18, sign * 5, i, sign * 16);
      c.quadraticCurveTo(i + 18, sign * 5, i + 36, sign * 4);
      c.moveTo(i, sign * 16);
      c.lineTo(i, 0);
      line(c, warning ? '#e1d6bdc0' : '#ffe6ba', 1.5);
    }
    c.fillStyle = '#5e1324';
    mote(c, i, 0, 6.6);
    c.fillStyle = '#fff6bb';
    mote(c, i, 0, 4.1);
  }
}

function bell(c: C, h: Hazard) {
  c.save();
  c.translate(h.x, h.y);
  if (h.age < h.warn) {
    const f = h.age / h.warn;
    for (let i = 0; i < 3; i++) {
      const k = (1 - f + i / 3) % 1;
      circle(c, 0, 0, 126 + 92 * k);
      c.setLineDash([25, 8]);
      c.lineDashOffset = h.age * 48;
      c.globalAlpha = 1 - k;
      line(c, '#64241d', 9);
      line(c, '#ffb078', 4);
    }
    c.restore();
    return;
  }
  const r = pulseRadius(h);
  circle(c, 0, 0, r);
  line(c, '#3f1a23', h.width * 2);
  line(c, '#d73227', h.width * 1.5);
  line(c, '#ffd887', 6);
  line(c, '#fffdd6', 2);
  for (let i = 0; i < 16; i++) {
    const a = (i * TAU) / 16 + h.age * 0.22;
    c.beginPath();
    c.arc(0, 0, r + 9 + 5 * sin(3 * a), a, a + 0.31);
    line(c, '#ffbb6a', 2);
    c.fillStyle = '#fff4ba';
    mote(c, r * cos(a), r * sin(a), 3.5);
  }
  c.restore();
}

function plume(c: C, h: Hazard, length: number, warning: boolean) {
  const fire = h.kind === 'kiln',
    w = h.width;
  const core = fire ? '#fff2a4' : '#c3fafd';
  const rim = fire ? '#ff6432' : '#6ee3f8';
  if (!warning) {
    // Water and flame jets have the same danger-red outer keyline.
    const beam = c.createLinearGradient(0, -w, 0, w);
    beam.addColorStop(0, '#b71722');
    beam.addColorStop(0.14, fire ? '#ed5324' : '#19355c');
    beam.addColorStop(0.5, fire ? '#ffd229' : '#2796b5');
    beam.addColorStop(0.86, fire ? '#ed5324' : '#19355c');
    beam.addColorStop(1, '#b71722');
    const curl = (x: number) => w + 3 * sin(x * 0.043 - h.age * 21) + 2 * sin(x * 0.12 - h.age * 12);
    c.fillStyle = beam;
    c.beginPath();
    for (let x = 0; x < length; x += 6) c.lineTo(x, -curl(x));
    c.quadraticCurveTo(length + w * 0.24, -w, length + w * 0.3, 0);
    c.quadraticCurveTo(length + w * 0.22, w, length, curl(length));
    for (let x = length; x >= 0; x -= 6) c.lineTo(x, curl(x));
    c.fill();
    line(c, '#3c1224', 8);
    line(c, '#fb4830', 6);
    line(c, '#ffbe96', 2);
    for (let i = 0; i < 6; i++) {
      const a = i % 2 === 1 ? 1 : -1;
      c.beginPath();
      for (let x = 0; x <= length; x += 8) {
        const dy =
          a * w * (i / 9 + 0.1) + sin(x * 0.049 - h.age * 10 + i * 0.67) * w * 0.11 + cos(x * 0.032 - h.age * 17) * w * 0.13;
        c.lineTo(x, dy);
      }
      line(c, i < 2 ? core : rim, i < 2 ? 5 : 2.3);
    }
    // Woodcut tongues of flame or whitecaps curling over the edge of a breach.
    const clock = h.age - h.warn;
    for (const side of [-1, 1]) {
      c.save();
      c.scale(1, side);
      for (let i = 0; i < 8; i++) {
        const x = ((i * length) / 8 + clock * 185) % length;
        const size = 0.5 + 0.35 * sin(i * 1.4 + clock * 8);
        c.save();
        c.translate(x, w - 3);
        c.scale(size, size);
        c.beginPath();
        c.moveTo(-16, -6);
        if (fire) {
          c.bezierCurveTo(8, -6, 4, 25, 50, 18);
          c.bezierCurveTo(13, 13, 35, 2, 17, -7);
        } else {
          c.bezierCurveTo(18, -4, -8, 27, 23, 21);
          c.bezierCurveTo(40, 14, 25, 0, 20, 12);
          c.quadraticCurveTo(21, 1, 57, -4);
        }
        c.fillStyle = fire ? '#ff841d' : '#3ca3c9';
        c.fill();
        line(c, core, 3.5);
        c.fillStyle = core;
        if (fire) mote(c, 23, 26, 3);
        else {
          circle(c, 5, 30, 4);
          c.fill();
          circle(c, 12, 36, 2);
          c.fill();
        }
        c.restore();
      }
      c.restore();
    }
  }
  const count = warning ? 9 : 21;
  for (let i = 0; i < count; i++) {
    const k = (h.age * (warning ? 0.68 : 1.14) + i * 0.47) % 1;
    const x = k * (warning ? length * 0.42 : length);
    const y = w * 0.83 * sin(i * 18 + h.age * 3);
    c.globalAlpha = sin(k * PI);
    c.fillStyle = core;
    if (fire) {
      c.beginPath();
      c.moveTo(x - 18, y);
      c.lineTo(x, y + 3.8);
      c.lineTo(x + 14, y);
      c.lineTo(x, y - 3.8);
      c.fill();
    } else {
      c.beginPath();
      c.ellipse(x, y, 8, 3, 0, 0, TAU);
      c.fill();
      circle(c, x + 11, y + 3, 2);
      c.fill();
    }
  }
  c.globalAlpha = 1;
}

function brush(c: C, h: Hazard, length: number) {
  const safe = h.kind === 'spring',
    dual = h.kind === 'mirror';
  const pigment = safe ? '#6cdddf' : dual ? '#ffa1af' : '#ffd594';
  const age = (h.age - h.warn) / h.span;
  if (safe) c.globalAlpha = Math.min(1, 4 * (1 - age));
  const w = h.width;
  c.beginPath();
  c.moveTo(0, -w);
  c.lineTo(length, -w * 0.73);
  c.lineTo(length + 4, w);
  c.bezierCurveTo(length * 0.71, w * 0.85, length * 0.23, w * 1.16, 0, w * 0.78);
  c.closePath();
  c.fillStyle = safe ? '#163540' : dual ? '#481233' : '#271325';
  c.fill();
  line(c, safe ? '#74eef0' : '#f42d28', 4);
  c.beginPath();
  c.moveTo(0, -w * 0.46);
  c.quadraticCurveTo(length / 3, w * 0.6, length, -w * 0.39);
  c.moveTo(4, w * 0.77);
  c.quadraticCurveTo(length * 0.68, w * 0.29, length, w * 0.8);
  line(c, pigment, safe ? 1 : 2.4);
  c.beginPath();
  c.moveTo(4, 0);
  c.lineTo(length, 0);
  line(c, '#fffee1', safe ? 2 : 6);
  if (safe) {
    for (let i = 1; i < 4; i++) {
      const x = (i * length) / 4;
      c.beginPath();
      c.moveTo(x - 9, -w - 5);
      c.lineTo(x, -w - 11);
      c.lineTo(x + 9, -w - 5);
      line(c, '#183242', 5);
      line(c, '#98fbff', 2.5);
    }
  } else {
    for (let i = 0; i < 27; i++) {
      c.fillStyle = i % 3 ? pigment : '#131023';
      const x = length * ((i * 0.883) % 1);
      const y = (i % 2 ? -1 : 1) * w * (1 + age * (1.4 + 0.75 * sin(i * 13)));
      mote(c, x, y, 4.4 * (1 - age));
    }
  }
}

function stroke(c: C, h: Hazard) {
  if (h.kind === 'bell') {
    bell(c, h);
    return;
  }
  const dx = h.endX - h.x,
    dy = h.endY - h.y,
    length = Math.hypot(dx, dy);
  const warning = h.age < h.warn;
  c.save();
  c.translate(h.x, h.y);
  c.rotate(Math.atan2(dy, dx));
  if (warning) windup(c, h, length);
  switch (h.kind) {
    case 'web':
      web(c, h, length, warning);
      break;
    case 'kiln':
    case 'tide':
      plume(c, h, length, warning);
      break;
    default:
      if (!warning) brush(c, h, length);
  }
  c.restore();
}

export function drawThreats(ctx: C, state: SilkspineState) {
  const t = state.chamberElapsed;
  ctx.save();
  ctx.beginPath();
  ctx.rect(-8, 0, 1296, 678);
  ctx.clip();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (state.actIndex === 1) waves(ctx, t);
  if (state.actIndex === 2) lift(ctx, t);
  if (state.actIndex === 3) eclipse(ctx, state, t);
  // Place active damage in front of warnings and safe springboards.
  for (const h of state.hazards) if (h.kind === 'spring') stroke(ctx, h);
  for (const h of state.hazards) if (h.age < h.warn) stroke(ctx, h);
  for (const h of state.hazards) if (h.age >= h.warn && h.kind !== 'spring') stroke(ctx, h);
  const boss = state.enemies.find((e) => e.alive && e.isBoss && e.aiState === 'telegraph');
  if (boss) {
    const pattern = fan(state, boss);
    const progress = 1 - boss.aiTimer / boss.telegraphMax;
    ctx.translate(boss.x, boss.y);
    ctx.globalAlpha = 0.52 + progress * 0.48;
    for (const a of pattern?.rays ?? []) {
      ctx.save();
      ctx.rotate(a);
      const d = boss.radius + 36 + progress * 39;
      ctx.beginPath();
      ctx.moveTo(boss.radius, 0);
      ctx.lineTo(d, 0);
      line(ctx, '#3f1620', 4);
      line(ctx, '#ff946b', 1.7);
      ctx.beginPath();
      ctx.moveTo(d - 9, -6);
      ctx.lineTo(d + 5, 0);
      ctx.lineTo(d - 9, 6);
      ctx.closePath();
      ctx.fillStyle = progress > 0.75 ? '#fff0ae' : '#ff462f';
      ctx.fill();
      line(ctx, '#461226', 2.5);
      ctx.restore();
    }
  }
  ctx.restore();
}
