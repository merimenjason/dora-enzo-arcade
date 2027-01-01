import { buildModifiers } from './goldvein-builds.js';
import { art, glint, glow, oval, stroke, TAU, wash, type Ink } from './goldvein-art.js';
import type { BuriedSecret, GoldveinState } from './goldvein-game.js';

const dark = '#251325';
const pale = '#fff0c3';
const gold = '#ffcb63';
const mint = '#69f9d2';

function pump(c: Ink, t: number, highlight: boolean) {
  const col = highlight ? mint : gold;
  art(
    c,
    'M-16 13 H16 V18 H-16Z M-10 13 V-9 H10 V13Z',
    wash(c, -8, 15, '#efb96b', '#86454f', '#a35739'),
    dark,
    2.2
  );
  art(c, 'M-10 -6 L-18 -6 L-18 2', null, dark, 7);
  art(c, 'M-10 -6 L-18 -6 L-18 2', null, gold, 3.8);
  oval(c, 0, 1, 7, 7, dark, gold, 2);
  oval(c, 0, 1, 4, 4, col);
  stroke(c, dark, 6, 0, -9, 0, -16);
  stroke(c, gold, 3, 0, -9, 0, -16);
  c.save();
  c.translate(0, -16);
  c.rotate(highlight ? Math.sin(t * 5) * 0.35 : 0.24);
  stroke(c, dark, 8, -6, 0, 16, 0);
  stroke(c, col, 4, -6, 0, 16, 0);
  oval(c, 16, 0, 4, 4, '#ff714a', dark, 1.4);
  c.restore();
}

export function treasure(
  c: Ink,
  a: Pick<BuriedSecret, 'kind'>,
  sprite: HTMLImageElement | undefined,
  t: number,
  active: boolean
) {
  const g = wash(c, -18, 17, pale, gold, '#cd652a');
  if (sprite?.naturalWidth) {
    c.drawImage(sprite, -24, -24, 48, 48);
  } else if (a.kind === 'fossil') {
    oval(c, 0, 0, 19, 18, '#a5724f', dark, 2);
    art(c, 'M1 0 Q4 -5 -1 -5 C-12 -5 -9 11 0 10 Q20 9 12 -10 Q-1 -25 -14 -5 L-5 0', null, pale, 3);
    for (let i = 0; i < 7; i++) {
      c.rotate(0.6);
      stroke(c, pale, 1.5, 4, 1, 13 - i, 2);
    }
  } else if (a.kind === 'map') {
    art(c, 'M-17 -13 L-5 -17 L5 -11 L18 -16 L16 13 L6 17 L-5 12 L-18 16Z', g, dark, 2.8);
    stroke(c, '#804936', 1.2, -5, -15, -5, 12);
    stroke(c, '#804936', 1.2, 6, -10, 6, 15);
    c.setLineDash([1, 4]);
    art(c, 'M-14 5 Q-12 -10 -4 1 Q3 12 10 -4', null, dark, 2);
    c.setLineDash([]);
    art(c, 'M6 -7 L14 1 M6 1 L14 -7', null, '#bc372a', 3.5);
  } else if (a.kind === 'machine') pump(c, t, active);
  else if (a.kind === 'rescue') {
    art(c, 'M-16 18 Q-19 -18 0 -18 Q19 -18 16 18Z', dark, gold, 2);
    oval(c, 0, -20, 4, 4, dark, gold, 2);
    oval(c, 0, 2, 11, 11, '#eed1a1');
    oval(c, -4, 1, 2, 3, dark);
    oval(c, 4, 1, 2, 3, dark);
    oval(c, 0, 6, 2, 1.7, '#bd6355');
    art(c, 'M-9 15 V-12 M9 15 V-12 M-17 14 H17', null, '#b98454', 3);
  } else if (a.kind === 'shrine' || a.kind === 'acorn') {
    art(c, 'M-15 17 H15 L12 -8 H-12Z', dark, gold, 2);
    art(c, 'M-20 -9 Q-6 -12 0 -20 Q6 -12 20 -9 L16 -5 L-16 -5Z', '#ff6441', dark, 2);
    art(c, 'M-8 1 H-3 V-3 H3 V1 H8 V7 H3 V12 H-3 V7 H-8Z', mint);
  } else if (a.kind === 'gate') {
    art(c, 'M0 -23 L19 -4 L13 12 L0 23 L-13 12 L-19 -4Z', g, dark, 3);
    art(c, 'M0 13 C-26 -5 -7 -17 0 -8 C7 -17 26 -5 0 13Z', '#ff4777', dark, 2);
    glint(c, -6, -6, 5, pale);
  } else {
    c.rotate(Math.sin(t * 3) * 0.2);
    art(c, 'M0 -21 L6 -7 L20 0 L6 7 L0 21 L-6 7 L-20 0 L-6 -7Z', g, dark, 2);
    oval(c, 0, 0, 6, 7, '#dc6aff', dark, 1.8);
    glint(c, 1, -1, 5, pale);
  }
}

function goldenMole(c: Ink, t: number, m: NonNullable<GoldveinState['mole']>) {
  const { x, y, vx } = m;
  glow(c, x, y, 52, gold, 0.62);
  c.save();
  c.translate(x, y);
  c.scale(vx > 0 ? 1 : -1, 1);
  for (let i = 0; i < 4; i++) glint(c, -18 - i * 8, Math.sin(t * 9 + i * 2) * 10, 5 - i, pale);
  c.translate(0, Math.sin(t * 17) * 2);
  oval(c, 0, 1, 22, 15, wash(c, -15, 15, pale, '#edab36', '#a55e26'), dark, 2.1);
  oval(c, 16, 4, 9, 6, pale, dark, 1.6);
  oval(c, 24, 2, 5, 4, '#ee817e', dark, 1.5);
  oval(c, 11, -4, 3, 3, dark);
  oval(c, 12, -5, 1, 1, pale);
  c.translate(Math.cos(t * 14) * 4, 0);
  art(c, 'M-4 5 Q8 2 15 11 L14 17 L10 13 L8 18 L5 13 L1 17Z', pale, dark, 1.4);
  art(c, 'M-14 7 Q-24 6 -25 12 L-17 17 L-15 12Z', pale, dark, 1.4);
  c.restore();
}

export function drawFinds(c: Ink, s: GoldveinState, t: number, cast: HTMLImageElement[]) {
  const p = s.player;
  const range = 200 + 35 * (s.mode === 'daily' ? 0 : s.save.upgrades.compass) + buildModifiers(s).sonar;
  const ordered = s.chamberKind === 'treasure' || s.chamberKind === 'pursuit';
  let bearing = 0;
  let nearest = Infinity;
  for (let i = 0; i < s.secrets.length; i++) {
    const a = s.secrets[i];
    if (a.found) continue;
    const dist = Math.hypot(a.x - p.x, a.y - p.y);
    if (dist < nearest) {
      bearing = Math.atan2(a.y - p.y, a.x - p.x);
      nearest = dist;
    }
    const numbered = ordered && a.kind === 'machine' && i < 3;
    const next = numbered && s.seals === i;
    const objective = numbered || a.kind === 'gate' || s.chamberKind === 'merchant';
    if (!s.exploring && !objective && !s.sonarTime && dist > range) continue;
    const color = next ? mint : a.kind === 'gate' ? '#ff97b6' : gold;
    const pulse = 0.5 + 0.5 * Math.sin(t * 5 + a.id);
    c.save();
    c.translate(a.x, a.y);
    const alpha = numbered && !next ? 0.72 : 1;
    c.globalAlpha = alpha;
    glow(c, 0, 0, next ? 73 : 46, color, 0.5 + pulse * 0.18);
    oval(c, 0, 0, 25, 25, '#201729d9', color, next ? 3 : 1.8);
    if (next || s.sonarTime) {
      const cycle = (t * 1.25) % 1;
      c.globalAlpha = 1 - cycle;
      oval(c, 0, 0, 29 + cycle * 19, 29 + cycle * 19, '#ffffff00', color, 2);
      c.globalAlpha = alpha;
    }
    c.save();
    c.translate(0, 2 * pulse - 1);
    treasure(c, a, a.kind === 'chest' ? cast[7] : a.kind === 'acorn' ? cast[8] : undefined, t, next);
    c.restore();
    if (numbered) {
      oval(c, 0, -32, 12, 12, dark, color, 2);
      c.font = '900 15px system-ui,sans-serif';
      c.fillStyle = color;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(String(i + 1), 0, -32);
      if (next) {
        c.translate(0, -53 - 5 * pulse);
        art(c, 'M-10 -6 L0 -1 L10 -6 L0 5Z', color, dark, 1.7);
      }
    } else glint(c, 18, -17, 4 + pulse * 5, pale);
    c.restore();
  }
  if (s.mole) goldenMole(c, t, s.mole);
  if (s.sonarTime > 0) {
    const distance = 1 - (s.sonarTime % 1);
    c.save();
    c.globalAlpha = (1 - distance) * 0.58;
    c.beginPath();
    c.arc(p.x, p.y, 400 * distance, 0, TAU);
    c.strokeStyle = mint;
    c.lineWidth = 2.5;
    c.stroke();
    c.restore();
  }
  return bearing;
}
