// Articulated bosses, shared telegraphs and collision-accurate break points.
// All animation clocks are supplied by the scene or simulation.
import { art, glint, glow, layer, oval, stroke, TAU, wash, type Ink, type Paint } from './goldvein-art.js';
import type { EnemyEntity, GoldveinState } from './goldvein-game.js';
import {
  STAG_BURY_ANGLE,
  type GuardianField,
  type GuardianPart,
  type GuardianState,
} from './goldvein-guardians.js';

type Pose = Pick<GuardianState, 'parts' | 'move' | 'age' | 'kind' | 'grounded'>;
type Face = Pick<EnemyEntity, 'x' | 'y' | 'radius' | 'phase'>;

const AMBER = '#ffca57';
const MINT = '#71ffd4';
const DANGER = '#ff633f';
const PALE = '#fff3c2';
const BRASS = '#f7b654';
const INK = '#201321';
const OCEAN = '#111433';
const ICE = '#71faff';
const LILAC = '#dd8aff';
const BURGUNDY = '#461736';
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(n, hi));

function ring(c: Ink, x: number, y: number, r: number, color: Paint, w = 2, portion = 1, start = -Math.PI / 2) {
  c.beginPath();
  c.arc(x, y, Math.max(0, r), start, start + TAU * portion);
  c.strokeStyle = color;
  c.lineWidth = w;
  c.stroke();
}

function tag(c: Ink, x: number, y: number, text: string, color: string) {
  c.save();
  c.font = '800 15px system-ui, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const w = Math.ceil(c.measureText(text).width / 2) + 12;
  c.translate(clamp(x, w + 6, 1274 - w), clamp(y, 55, 736));
  c.fillStyle = '#170e21ee';
  c.strokeStyle = color;
  c.lineWidth = 1.5;
  c.beginPath();
  c.roundRect(-w, -14, w * 2, 28, 9);
  c.fill();
  c.stroke();
  c.fillStyle = color;
  c.fillText(text, 0, -0.5);
  c.restore();
}

function gem(c: Ink, x: number, y: number, size: number, fill: string, dark: string) {
  c.save();
  c.translate(x, y);
  c.scale(size / 20, size / 20);
  art(c, 'M0 -25 17 -9 14 14 0 24 -16 10 -17 -8Z', wash(c, -20, 21, PALE, fill, dark), INK, 3);
  art(c, 'M0 -24 6 -6 0 22 -7 -6Z', fill);
  art(c, 'M0 -24 -7 -6 -16 -8Z M-7 -6 -15 10 0 22Z', '#ffffff93');
  art(c, 'M6 -6 16 -9 13 14 0 22Z', '#40034e55');
  art(c, 'M-16 -8 -7 -6 6 -6 16 -9 M0 -24 6 -6 0 20', null, '#fffee589', 1.5);
  glint(c, -7, -8, 8, '#ffffff');
  c.restore();
}

function cog(c: Ink, x: number, y: number, r: number, a: number) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.scale(r / 20, r / 20);
  const edge = wash(c, -20, 19, '#fff6c4', BRASS, '#9f4926');
  const path = new Path2D();
  for (let i = 0; i < 40; i++) {
    const j = (i * TAU) / 40;
    const k = i % 4 < 2 ? 20 : 15;
    path.lineTo(Math.cos(j) * k, Math.sin(j) * k);
  }
  path.closePath();
  art(c, path, edge, INK, 2);
  oval(c, 0, 0, 11, 11, '#492742', '#fff1b1', 1.1);
  for (let i = 0; i < 6; i++) {
    stroke(c, BRASS, 2.4, 0, 0, 10, 0);
    c.rotate(TAU / 6);
  }
  oval(c, 0, 0, 5, 5, MINT, INK, 1.7);
  c.restore();
}

function angler(c: Ink, g: Pose, attacking: boolean, t: number) {
  const sway = Math.sin(t * 5);
  const biting = attacking && g.move === 'snap';
  const sucking = attacking && g.move === 'lure';
  const skin = wash(c, -68, 65, '#4bd6db', '#265785', '#2b2959', '#161738');
  const fins = wash(c, -50, 50, ICE, '#3baac9', '#453780');
  c.save();
  c.translate(46, 0);
  c.rotate(0.28 * sway);
  art(
    c,
    'M0 -9 Q39 -28 59 -58 Q68 -49 62 -24 L82 -31 Q74 -12 60 -4 L77 7 Q68 26 50 23 L56 42 Q21 35 -5 12Z',
    fins,
    OCEAN,
    4
  );
  art(c, 'M2 0 Q38 -16 56 -47 M2 0 Q47 -9 71 -25 M1 3 Q49 -1 67 8 M1 5 Q42 21 49 35', null, '#90edff90', 3);
  c.restore();

  const lure = g.parts[0];
  // Long luminous filament drawn in relative space, flexing as the bait drops.
  if (lure.hp) {
    const endX = sucking ? -131 : -87 - 10 * Math.sin(g.age * 2);
    const endY = (sucking ? -21 : -74) + Math.sin(g.age * 4) * 8;
    c.beginPath();
    c.moveTo(-11, -39);
    c.bezierCurveTo(-5, -107, -95, -143 + sway * 6, endX, endY);
    for (const [hue, w] of [
      [OCEAN, 10],
      ['#4d9bb6', 6],
      [ICE, 2],
    ] as const) {
      c.lineWidth = w;
      c.strokeStyle = hue;
      c.stroke();
    }
  }
  art(c, 'M-18 -40 Q2 -52 18 -82 L21 -64 44 -76 40 -58 67 -62 Q60 -38 54 -23Z', fins, OCEAN, 4);
  art(c, 'M-79 -6 C-66 -64 -23 -74 24 -57 C96 -30 77 30 29 53 Q-43 90 -75 39Z', skin, OCEAN, 5);
  art(c, 'M-74 -12 Q-55 -58 -7 -59 Q-54 -48 -74 -12Z', '#a8fffbe0');
  art(c, 'M5 -55 C51 -48 67 -21 62 6 Q45 -22 5 -55', '#248fad');
  art(c, 'M-21 -50 Q9 -58 39 -34 M-16 -45 Q-2 -48 7 -44', null, '#97edff64', 2);
  for (let i = 0; i < 9; i++) {
    const a = i * 0.25;
    oval(c, 42 - 31 * a, -30 - Math.sin(a) * 14, 1.8, 1.3, '#a8ffffaa');
    oval(c, 58 - 12 * a, -4 - Math.cos(a) * 10, 1.6, 1.5, '#ddffe578');
  }
  for (let j = 0; j < 3; j++) {
    c.save();
    c.translate(11 + j * 12, -4 + j * 3);
    c.rotate(0.2 + 0.1 * sway);
    art(c, 'M0 -28 Q15 -6 2 13 Q7 -8 0 -28', ICE, '#2b2d61', 2);
    c.restore();
  }
  for (let i = 0; i < 8; i++) {
    const a = i * 0.21;
    oval(c, 54 - a * 44, 7 + Math.sin(a) * 39, 4 - i * 0.18, 3.8 - i * 0.17, ICE);
  }
  c.save();
  c.translate(12, 17);
  c.rotate(0.2 * sway);
  art(c, 'M0 0 Q30 -8 66 17 L40 21 56 32 Q21 35 0 0', fins, OCEAN, 3);
  art(c, 'M5 2 Q34 6 57 16 M6 6 45 27', null, ICE, 1.6);
  c.restore();
  c.save();
  c.translate(-31, 22);
  c.scale(biting ? 1.25 : 1, sucking ? 1.35 : 0.92 + 0.09 * sway);
  art(
    c,
    'M-51 -25 Q-17 -8 34 -21 Q17 38 -43 35 Q-66 29 -51 -25Z',
    wash(c, -22, 32, '#120e31', '#691849', '#ff7693'),
    OCEAN,
    4
  );
  art(c, 'M-43 31 Q-41 12 -12 21 L-34 31Z', '#f9799e');
  for (let i = 0; i < 7; i++) {
    const x = -48 + 11 * i;
    c.save();
    c.translate(x, -21 + Math.sin(i * 0.53) * 7);
    c.scale(1, i % 3 ? 0.79 : 1.22);
    art(c, 'M0 0 5 19 12 0Z', PALE, '#321a3d', 1.5);
    c.restore();
    if (i === 6) continue;
    c.save();
    c.translate(x + 1, 31 - i * i * 0.65);
    art(c, 'M0 0 6 -14 11 -2Z', PALE, '#321a3d', 1.5);
    c.restore();
  }
  art(c, 'M-48 30 Q-6 40 31 -15', null, '#7ae6df', 5);
  c.restore();
  oval(c, -38, -24, 18, 18, '#131331', '#9ff8fa', 3.5);
  oval(c, -42, -23, 11, 13, '#ff7249', '#ffea83', 3);
  oval(c, -45, -22, 3.9, 10, INK);
  glint(c, -47, -30, 7, 'white');
  art(c, 'M-66 -45 Q-51 -48 -21 -32 L-26 -25 Q-41 -36 -66 -45Z', skin, OCEAN, 3);
}

function pangolin(c: Ink, rolling: boolean, t: number) {
  const copper = wash(c, -52, 42, '#f8c279', '#a95837', '#542638');
  const metal = wash(c, -59, 41, '#64b5a6', '#29555e', '#1a243b');
  if (rolling) {
    oval(c, 0, 0, 70, 70, metal, INK, 5);
    cog(c, 0, 0, 43, -t * 3);
    for (let i = 0; i < 12; i++) {
      art(c, 'M-25 -50 Q-24 -74 8 -74 L24 -51 8 -35Z', copper, INK, 2.8);
      art(c, 'M-18 -59 Q-13 -70 5 -70 L13 -54', null, BRASS, 2.4);
      oval(c, 2, -58, 3, 3, MINT);
      c.rotate(TAU / 12);
    }
    return;
  }
  // Telescoping copper tail and paired piston feet.
  for (let i = 4; i >= 0; i--) {
    c.save();
    c.translate(49 + i * 14, 3 + i * 7 + Math.sin(t * 4 - i * 0.44) * 5);
    c.rotate(0.45);
    const k = 1 - i * 0.136;
    c.scale(k, k);
    art(c, 'M-18 -22 9 -23 33 -6 5 23 -19 18Z', copper, INK, 3.5);
    art(c, 'M-9 -19 7 -18 22 -8', null, BRASS, 3);
    c.restore();
  }
  for (let j = -1; j <= 1; j += 2) {
    c.save();
    c.translate(j * 31, 29);
    c.rotate(0.13 * Math.sin(t * 7 + j * 1.45));
    art(c, 'M-16 -10 18 -10 13 31 -9 30 -21 22Z', metal, INK, 4);
    for (let i = 0; i < 3; i++) {
      art(c, 'M-17 30 -29 41 -6 34 -6 27Z', PALE, INK, 2);
      c.translate(10, 0);
    }
    c.restore();
  }
  oval(c, 0, -2, 70, 56, metal, INK, 5);
  c.save();
  c.translate(-58, 10);
  c.rotate(0.06 * Math.sin(t * 3));
  art(c, 'M-8 -39 C-30 -37 -28 -2 -59 8 Q-68 15 -47 24 Q-6 44 17 21 L22 -26Z', copper, INK, 4);
  art(c, 'M-56 16 Q-14 30 9 3 Q-9 39 -56 16Z', '#ffd88c');
  oval(c, -57, 13, 8, 6, INK);
  oval(c, -19, -3, 13, 13, INK, BRASS, 3);
  oval(c, -23, -2, 6, 7, ICE);
  glint(c, -26, -5, 5, 'white');
  art(c, 'M-43 -21 Q-16 -18 0 -9 L-5 -1 -28 -11Z', metal, INK, 3);
  c.restore();
  for (let j = 0; j < 3; j++) {
    for (let i = -2; i <= 2; i++) {
      c.save();
      c.translate(i * 24 + j * 3, -49 + j * 27 + 5 * i * i);
      c.rotate(-i * 0.23);
      art(c, 'M-20 -8 Q-14 -21 7 -13 L23 4 1 26 -17 8Z', j % 2 ? metal : copper, INK, 3);
      art(c, 'M-16 -7 Q-6 -17 5 -10 L17 3', null, BRASS, 2.7);
      art(c, 'M-12 6 1 18 15 5', null, '#261634a8', 2);
      oval(c, 0, 3, 3.1, 3.1, MINT);
      c.restore();
    }
  }
}

function heart(c: Ink, target: { x: number; y: number }, e: Face, t: number) {
  const beat = Math.pow(Math.max(0, Math.cos(t * (e.phase === 2 ? 8.8 : 6.1))), 3);
  glow(c, 0, 0, 176, '#fa3b90', 0.83);
  for (let i = 0; i < 9; i++) {
    c.save();
    c.rotate((i * TAU) / 9 + Math.sin(t + i) * 0.07);
    c.translate(0, -88 - Math.sin(2 * t + i) * 8);
    const length = i % 3 ? 1 : 1.38;
    c.scale(1, length);
    art(
      c,
      'M-23 33 -20 -17 1 -47 22 -13 20 31 0 48Z',
      wash(c, -45, 41, '#fbd6fd', '#ac5fec', '#41236d', INK),
      BURGUNDY,
      3
    );
    art(c, 'M1 -46 6 -11 -4 36 -19 -17Z', '#ffc6e355');
    art(c, 'M1 -43 6 -10 19 -12 M6 -10 0 34', null, '#ffc2feb0', 2);
    art(c, 'M-15 26 Q-8 18 -11 -4 Q5 17 8 1 Q10 22 19 31Z', '#cd347c');
    c.restore();
  }
  c.save();
  c.scale(1 + beat * 0.078, 1 + beat * 0.094);
  for (let i = 0; i < 8; i++) {
    c.rotate(TAU / 8);
    art(
      c,
      'M-38 -48 Q-51 -82 10 -95 Q-7 -78 20 -56 L0 -26Z',
      wash(c, -100, -25, '#ff8aad', '#bf2967', '#610036'),
      BURGUNDY,
      3
    );
    art(c, 'M-29 -57 Q-38 -74 0 -89', null, '#ffdc9a', 2.5);
  }
  oval(c, 0, 0, 64, 64, '#771655', INK, 6);
  ring(c, 0, 0, 58, '#fc80ac', 4);
  art(c, 'M-62 0 Q-5 -73 61 0 Q0 71 -62 0Z', wash(c, -35, 30, '#ff7883', '#ffe09e', '#ff5588'), INK, 4);
  c.save();
  c.translate(clamp((target.x - e.x) * 0.03, -18, 18), clamp((target.y - e.y) * 0.022, -7, 7));
  oval(c, 0, 0, 24, 29, '#300e3b', '#fb4c95', 4);
  gem(c, 0, 0, 17 + 3 * beat, MINT, '#1a468f');
  c.restore();
  for (const side of [-1, 1]) {
    c.save();
    c.scale(1, side);
    art(c, 'M-53 -33 Q0 -64 53 -33 M-33 -43 -26 -53 M33 -43 27 -52', null, '#ffab6f', 2);
    glint(c, 0, -50, 11, PALE);
    c.restore();
  }
  c.restore();
}

function spine(c: Ink, g: GuardianState, e: EnemyEntity, t: number) {
  for (let i = g.parts.length - 1; i >= 0; i--) {
    const part = g.parts[i];
    const next = i === 0 ? e : g.parts[i - 1];
    const r = part.r;
    stroke(c, '#441726', r * 1.4, part.x, part.y, next.x, next.y);
    stroke(c, '#ae4b2d', r, part.x, part.y, next.x, next.y);
    c.save();
    c.translate(part.x, part.y);
    c.rotate(Math.atan2(part.y - next.y, part.x - next.x));
    c.scale(r / 30, r / 30);
    oval(c, 0, 0, 34, 28, wash(c, -28, 28, '#ee8755', '#b54b32', '#531f31'), '#471820', 3);
    for (let side = -1; side <= 1; side += 2) {
      c.save();
      c.scale(1, side);
      if (part.hp) {
        art(
          c,
          'M-7 -13 Q-1 -38 22 -45 Q16 -28 29 -16 L7 -5Z',
          wash(c, -42, -9, '#fff0b2', '#ce6f34', '#6d2932'),
          '#462029',
          3
        );
        art(c, 'M-16 -9 Q-12 -30 11 -30 Q11 -13 24 -7', '#a54830', '#6c2926', 2);
      }
      art(c, 'M-20 -3 -12 -16 -1 -18 13 -24 M-12 -16 2 -5 16 -10', null, '#ffb355', 1.6);
      c.restore();
    }
    if (part.hp) {
      art(
        c,
        'M-30 0 -13 -23 17 -20 29 0 17 20 -13 23Z',
        wash(c, -24, 24, '#ffdb8a', '#be5436', '#6d2a2a'),
        '#5b1c20',
        3.5
      );
      art(c, 'M-25 0 -11 -17 13 -15 M-25 0 -11 17 13 15', null, '#ffbd6b', 2);
      gem(c, 1, 0, 13, '#ffbb38', '#9f1028');
    } else {
      glow(c, 0, 0, 37, DANGER);
      oval(c, 0, 0, 16, 10, '#ff853d', '#4d1722', 3);
      glint(c, 0, 0, 12 + Math.cos(t * 7 + i) * 4, PALE);
    }
    c.restore();
  }
}

// Give the painted bosses the same dark ink rim as the moving mechanical
// bosses. Cache the eight silhouette offsets once per source, never per frame.
const outlines = new WeakMap<HTMLImageElement, HTMLCanvasElement>();
function outlined(source: HTMLImageElement) {
  const cached = outlines.get(source);
  if (cached) return cached;
  const c = layer(448, 448);
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8;
    c.drawImage(source, 5 * Math.cos(a), 5 * Math.sin(a), 448, 448);
  }
  c.globalCompositeOperation = 'source-in';
  c.fillStyle = '#34162b';
  c.fillRect(0, 0, 448, 448);
  c.globalCompositeOperation = 'source-over';
  c.drawImage(source, 0, 0, 448, 448);
  outlines.set(source, c.canvas);
  return c.canvas;
}

// Clip the actual painted silhouettes. Breaking a wing removes the wing,
// not just the break marker, and the dragon head has a free-moving neck.
function painted(c: Ink, e: Face, g: Pose, source: HTMLImageElement, t: number) {
  const image = outlined(source);
  c.save();
  if (g.kind === 3) {
    c.scale(1.07, 1.07);
    c.clip(new Path2D('M-85 -78H44L54 -25 45 2 26 7 11 5 -4 22 -6 52 -69 52Z'));
    c.drawImage(image, -73, -75, 201, 201);
  } else {
    const z = e.radius * 2.85;
    c.scale(z / 200, z / 200);
    c.translate(-100, -100);
    if (g.kind === 0) {
      if (!g.parts[0].hp && !g.parts[1].hp) c.clip(new Path2D('M0 88H34L60 68 83 49 96 0H201V201H0Z'));
      else if (!g.parts[0].hp) c.clip(new Path2D('M23 0H201V201H0V85H32L46 70 28 43Z'));
      else if (!g.parts[1].hp) c.clip(new Path2D('M0 0H28L42 69 67 65 78 50 83 0H201V201H0Z'));
    }
    if (g.kind === 2) {
      const wing = new Path2D('M68 93 75 57 91 0H200V81L154 87 166 100 141 128 104 116Z');
      c.save();
      c.clip(new Path2D('M0 0H92L75 57 68 93 104 116 172 133 200 111V200H0Z'));
      c.drawImage(image, 0, 0, 200, 200);
      c.restore();
      if (!g.grounded) {
        c.translate(77, 98);
        c.rotate(0.075 * Math.sin(t * 16));
        c.translate(-77, -98);
        c.clip(wing);
        if (!g.parts[0].hp) c.clip(new Path2D('M65 92 185 79V139H64Z'));
        if (!g.parts[1].hp) c.clip(new Path2D('M65 0H200V67L68 104Z'));
        c.drawImage(image, 0, 0, 200, 200);
      }
    } else {
      c.drawImage(image, 0, 0, 200, 200);
    }
  }
  c.restore();
}

function marker(c: Ink, g: Pose, p: GuardianPart, t: number) {
  const { x, y, r } = p;
  if (!p.hp) {
    if (g.kind === 1) {
      c.save();
      c.translate(x, y);
      art(c, 'M-12 -14 1 -4 -6 3 2 18 M-6 3 10 0', null, INK, 4);
      art(c, 'M-12 -14 1 -4 -6 3 2 18 M-6 3 10 0', null, ICE, 1.6);
      c.restore();
    } else if (g.kind === 5) {
      oval(c, x, y, 13, 13, INK, '#7a4c3c', 2);
      glint(c, x, y, 6, DANGER);
    }
    return;
  }
  if (g.kind === 4) {
    glow(c, x, y, 69 + 6 * Math.sin(t * 7), ICE);
    oval(c, x, y, 18, 19, wash(c, y - 18, y + 17, '#ffffff', ICE, '#199ea8'), OCEAN, 3);
    glint(c, x - 6, y - 4, 13, 'white');
  }
  if (g.kind === 5) cog(c, x, y, r, t * 1.4 + x * 0.02);
  if (g.kind === 6) {
    glow(c, x, y, 58, LILAC);
    gem(c, x, y, 23, LILAC, '#592baf');
  }
  if (p.flash > 0) {
    glow(c, x, y, r * 2, PALE);
    glint(c, x, y, r * 1.4, '#ffffff');
  }
  // Each gold notch is one pip of guard. Dim notches stay for damaged pieces.
  const span = g.kind === 3 ? 0.245 : 0.34;
  const base = -Math.PI / 2 - span * Math.PI;
  for (let i = 0; i < p.maxHp; i++) {
    const angle = base + (TAU * span * i) / p.maxHp;
    const section = span / p.maxHp - 0.032;
    ring(c, x, y, r, '#211023de', 6, section, angle);
    ring(c, x, y, r, i < p.hp ? '#ffde78' : '#7a6368', 3, section, angle);
  }
}

function whirl(c: Ink, h: GuardianField, t: number) {
  c.save();
  c.translate(h.x, h.y);
  c.rotate(-t * 2.2);
  c.scale(h.r / 100, h.r / 100);
  for (let i = 0; i < 4; i++) {
    art(c, 'M-12 1 C-72 -26 -23 -115 59 -80 Q-48 -77 -12 1', '#82ffff75');
    c.rotate(Math.PI / 2);
  }
  c.restore();
}

function obstacle(c: Ink, h: GuardianField, t: number) {
  c.save();
  c.translate(h.x, h.y);
  const { r } = h;
  switch (h.kind) {
    case 'root':
      for (let i = 0; i < 6; i++) {
        art(c, 'M-12 4 Q-20 -27 5 -47 Q-3 -17 13 2Z', wash(c, -47, 0, '#ffc847', '#964d2b', '#492026'), INK, 2.5);
        art(c, 'M-6 -6 -9 -22 1 -40', null, '#cdf277', 2.2);
        c.rotate(TAU / 6);
      }
      gem(c, 0, 0, 14, MINT, '#308856');
      break;
    case 'cocoon':
      oval(c, 0, 0, 21, 29, wash(c, -27, 27, '#ffed8d', '#df771c', '#9c3320'), INK, 3);
      art(c, 'M-17 -13 20 2 M-19 -2 15 16 M-19 9 8 23 M-20 3 17 -14 M-17 15 19 -3', null, '#ffe593', 3.5);
      ring(c, 0, 0, r + 5, INK, 6);
      ring(c, 0, 0, r + 5, AMBER, 4, 1 - h.age / h.duration);
      break;
    case 'resin':
      oval(c, 0, 0, r, r, '#ffad2564', '#ffdc68cc', 2);
      for (let i = 0; i < 6; i++) {
        oval(c, 24, 0, 23, 13, '#ffc55a69', '#fff6b487', 1.5, i);
        c.rotate(TAU / 6);
      }
      break;
    case 'mine':
      c.rotate(t);
      for (let i = 0; i < 8; i++) {
        art(c, 'M-6 -14 0 -30 6 -14Z', PALE, INK, 2);
        c.rotate(TAU / 8);
      }
      oval(c, 0, 0, 20, 20, '#371658', ICE, 2);
      gem(c, 0, 0, 11, DANGER, '#a12b53');
      break;
    case 'boulder':
      c.scale(r / 52, r / 52);
      art(c, 'M-48 -8 -22 -44 18 -51 47 -7 28 40 -15 47Z', wash(c, -55, 48, '#ffc878', '#ab553f', INK), INK, 3);
      art(c, 'M-44 -8 -7 -19 17 -49 M-7 -19 21 13 45 -6 M21 13 -15 45', null, '#ffb772', 3);
      break;
    case 'memory':
      glow(c, 0, 0, r * 1.2, LILAC);
      glint(c, 0, 0, r * 0.9, PALE);
      ring(c, 0, 0, r, '#f69be3', 3);
      break;
  }
  c.restore();
}

function field(c: Ink, h: GuardianField, t: number) {
  const { kind, x, y, r, tx, ty, age, duration } = h;
  const ready = age >= 0;
  const progress = ready ? 1 : 1 + age / h.delay;
  const friendly = kind === 'pool' || kind === 'eddy' || kind === 'cocoon';
  const color = friendly ? ICE : ready ? DANGER : AMBER;
  if (kind === 'flame' && age > 0.67) return;
  if (kind === 'flame' || kind === 'ray' || kind === 'piston') {
    const live = kind === 'ray' ? LILAC : DANGER;
    c.save();
    c.lineCap = 'butt';
    stroke(c, ready ? live + 'c0' : '#ff582f3e', r * 2, x, y, tx, ty);
    if (!ready) {
      c.setLineDash([17, 11]);
      c.lineDashOffset = -t * 72;
    }
    stroke(c, ready ? PALE : AMBER, ready ? 6 : 2 + 2 * progress, x, y, tx, ty);
    const d = Math.hypot(tx - x, ty - y) || 1;
    const dx = ((ty - y) * r) / d,
      dy = ((x - tx) * r) / d;
    for (const k of [1, -1]) {
      stroke(c, ready ? live : '#ffb676bc', 2, x + dx * k, y + dy * k, tx + dx * k, ty + dy * k);
    }
    c.restore();
    return;
  }
  if (kind === 'wave') {
    const radius = ready ? (r * age) / duration : 104 - progress * 22;
    ring(c, x, y, radius, '#331c3b9c', 16);
    ring(c, x, y, radius, ready ? DANGER : AMBER, 10);
    ring(c, x, y, radius, PALE, 3);
    if (ready) ring(c, x, y, radius - 16, '#ffc991ab', 2);
    return;
  }
  if (!ready) {
    oval(c, x, y, r, r, color + '1e', color + '88', 2);
    ring(c, x, y, r, color, 3, progress);
    if (kind !== 'eddy' && kind !== 'pool') {
      stroke(c, color, 3, x, y - 13, x, y);
      oval(c, x, y + 7, 2.3, 2.3, color);
    }
  } else if (kind === 'pool') {
    ring(c, x, y, r, '#a1fffda9', 3);
    const plug = y + r + 14;
    glow(c, x, plug, 46, MINT);
    gem(c, x, plug, 19, ICE, '#2c4588');
    stroke(c, PALE, 3, x - 9, plug - 27, x, plug - 20, x + 9, plug - 27);
    tag(c, x, plug + 33, 'DRAIN', ICE);
  } else if (kind === 'eddy') whirl(c, h, t);
  else obstacle(c, h, t);
}

function warning(c: Ink, e: EnemyEntity, g: GuardianState, t: number) {
  const winding = e.aiState === 'telegraph';
  if (g.route.length > 1 && (winding || e.aiState === 'attack')) {
    c.save();
    if (!winding) c.globalAlpha = 0.72;
    let first = 1;
    let advanced = g.stride;
    while (first < g.route.length - 1) {
      const a = g.route[first - 1],
        b = g.route[first];
      const span = Math.hypot(a.x - b.x, a.y - b.y);
      if (advanced < span) break;
      advanced -= span;
      first++;
    }
    const path = new Path2D();
    path.moveTo(e.x, e.y);
    for (let i = first; i < g.route.length; i++) path.lineTo(g.route[i].x, g.route[i].y);
    const progress = winding ? 1 - e.aiTimer / e.telegraphMax : 1;
    const color = progress > 0.74 ? '#ff8462' : '#ffdd84';
    c.lineJoin = 'round';
    art(c, path, null, '#ff432030', e.radius * 2);
    // Short, paired rails separate a charge lane from a harmless trail.
    for (let i = first; i < g.route.length; i++) {
      const a = i === first ? e : g.route[i - 1],
        b = g.route[i];
      const dx = b.x - a.x,
        dy = b.y - a.y;
      const length = Math.hypot(dx, dy);
      if (length < 145) continue;
      c.save();
      c.translate(a.x, a.y);
      c.rotate(Math.atan2(dy, dx));
      c.setLineDash([15, 8]);
      c.lineDashOffset = -t * 56;
      for (const edge of [-e.radius, e.radius]) {
        stroke(c, '#ff985995', 1.75, 0, edge, length, edge);
      }
      c.restore();
    }
    art(c, path, null, '#22152b90', 7);
    c.setLineDash([22, 14]);
    c.lineDashOffset = -t * 106;
    art(c, path, null, color, 3.5);
    c.restore();
    const end = g.route[g.route.length - 1];
    ring(c, end.x, end.y, e.radius, color, 3, progress);
    glint(c, end.x, end.y, 13, color);
  }
  if (g.move === 'lure' && (winding || e.aiState === 'attack')) {
    c.save();
    c.translate(e.x, e.y);
    for (let i = 0; i < 14; i++) {
      const d = 100 + (1 - ((t + i * 0.376) % 1)) * 453;
      const w = winding ? 10 : 25;
      stroke(c, '#b9fbff8a', 3, d + w, -w * 0.56, d, 0, d + w, w * 0.56);
      c.rotate(TAU / 14);
    }
    c.restore();
  }
}

function body(
  c: Ink,
  g: Pose,
  e: Face,
  target: { x: number; y: number },
  img: HTMLImageElement | undefined,
  t: number,
  attacking: boolean,
  angle: number
) {
  if (g.kind === 4) angler(c, g, attacking, t);
  else if (g.kind === 5) {
    const rolling = attacking && g.move === 'roll';
    if (rolling) c.rotate(-angle);
    pangolin(c, rolling, t);
  } else if (g.kind === 6) heart(c, target, e, t);
  else if (img && img.complete && img.naturalWidth) painted(c, e, g, img, t);
  else gem(c, 0, 0, e.radius * 0.86, AMBER, BURGUNDY);
}

export function drawGuardian(
  c: Ink,
  s: GoldveinState,
  e: EnemyEntity,
  img: HTMLImageElement | undefined,
  t: number
) {
  const g = s.guardian;
  if (!g || !e.alive) return;
  const { x, y, radius: r } = e;
  const charging = e.aiState === 'telegraph';
  const active = e.aiState === 'attack';
  const open = g.vulnerable > 0;
  const mood = open ? MINT : charging ? AMBER : (active && g.route.length) || g.enraged ? DANGER : PALE;
  c.save();
  c.lineCap = c.lineJoin = 'round';
  for (const h of g.fields) field(c, h, t);
  warning(c, e, g, t);
  if (g.kind === 3) spine(c, g, e, t);
  if (g.kind === 6) {
    for (const part of g.parts) {
      if (!part.hp) continue;
      stroke(c, '#5c1e59', 9, x, y, part.x, part.y);
      stroke(c, LILAC, 3, x, y, part.x, part.y);
    }
  }
  const beat = Math.sin(t * 5);
  glow(c, x, y, r * 1.83, INK, 0.72);
  glow(c, x, y, r * 2.16, mood, open || active || charging ? 0.68 : 0.27);
  if (charging || (active && g.route.length) || open) {
    ring(c, x, y, r * 1.27 + beat * 2, '#1a19397d', 5);
    ring(c, x, y, r * 1.27 + beat * 2, mood, 3, charging ? 1 - e.aiTimer / e.telegraphMax : 1);
  }
  c.save();
  c.translate(x, y + (g.kind === 4 ? 0 : beat * 2.1));
  c.scale(g.kind === 6 ? 1 : -g.facing, 1);
  if (g.kind === 0 && g.move === 'charge' && e.aiState === 'recover') c.rotate(-STAG_BURY_ANGLE);
  else if (g.kind < 4) {
    c.rotate(0.026 * Math.sin(t * 4) - clamp(e.vy / 2200, -0.28, 0.28));
    c.scale(1 + beat * 0.024, 1 - beat * 0.026);
  }
  body(c, g, e, s.player, img, t, active, g.stride / 57);
  c.restore();
  for (const part of g.parts) marker(c, g, part, t);
  if (g.enraged) {
    for (let i = 0; i < 8; i++) {
      const progress = (t * 0.96 + i * 0.373) % 1;
      glint(c, x + Math.cos(i * 3.974) * (r + 20), y + r * (1 - progress * 2.6), 7 * (1 - progress), DANGER);
    }
  }
  if (e.hitFlash > 0) glow(c, x, y, r * 1.66, '#fff3e7', Math.min(1, e.hitFlash * 5));
  if (g.cue || open) {
    const gap = g.kind === 6 ? 182 : g.kind === 4 ? 131 : r * 1.65;
    tag(c, x, y - gap < 81 ? y + r + 42 : y - gap, g.cue || 'Strike now!', charging ? AMBER : mood);
  }
  c.restore();
}

const portraits: HTMLImageElement[] = [];

// The bestiary uses the same moving rig as the arena. Fixed turntable framing
// keeps the lure, shell and orbiting crystals inside the 220 px book window.
export function drawGuardianPortrait(c: Ink, index: number, t: number) {
  if (index < 0 || index > 6) return;
  if (index < 4 && !portraits[index]) {
    const img = new Image();
    img.src = '/art/goldvein/boss-' + index + '.webp';
    portraits[index] = img;
  }
  const img = portraits[index];
  c.save();
  c.translate(110, 111 + 3.2 * Math.sin(t * 3));
  c.lineJoin = c.lineCap = 'round';
  if (index === 3 && img?.naturalWidth) {
    c.rotate(0.03 * Math.sin(t * 3));
    c.drawImage(outlined(img), -98, -98, 196, 196);
  } else {
    const pose: Pose = {
      age: t,
      move: 'lure',
      kind: index,
      grounded: false,
      parts: Array.from({ length: 3 }, (_, i) => {
        const a = index === 6 ? t * 0.52 + (i * TAU) / 3 : (i - 1) * 1.02 - Math.PI / 2;
        return {
          hp: 1,
          maxHp: 1,
          name: '',
          flash: 0,
          r: 23,
          x: Math.cos(a) * (index === 6 ? 161 : 55),
          y: Math.sin(a) * (index === 6 ? 145 : 53),
        };
      }),
    };
    const face: Face = { x: 0, y: 0, radius: 69, phase: 1 };
    const scale = [1, 1, 1, 1, 0.94, 0.92, 0.56][index];
    c.scale(scale, scale);
    if (index === 4) c.translate(5, 18);
    if (index === 5) c.translate(-2, 8);
    c.rotate(0.035 * Math.sin(t * 3));
    body(c, pose, face, { x: Math.cos(t * 2) * 400, y: Math.sin(t) * 188 }, img, t, false, 0);
    if (index === 4) {
      const x = -87 - Math.sin(t * 2) * 10,
        y = -74 + 8 * Math.sin(t * 4);
      glow(c, x, y, 55, ICE);
      oval(c, x, y, 15, 15, ICE, INK, 2.5);
      glint(c, x - 4, y - 4, 11, '#ffffff');
    } else if (index === 5) {
      for (const p of pose.parts) cog(c, p.x, p.y, 23, t);
    } else if (index === 6) {
      for (const p of pose.parts) gem(c, p.x, p.y, 24, LILAC, '#592baf');
    }
  }
  c.restore();
}
