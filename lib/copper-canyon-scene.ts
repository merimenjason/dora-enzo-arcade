import { C, line, disk, actor, type Cast, hud, label, box, poly, glow } from './cabinet-art';
import { Cart, Obstacle } from './copper-canyon-game';
function item(c: C, k: Obstacle) {
  if (k === 'gem') {
    glow(c, 0, -60, 94, '#00fbec');
    poly(c, '#0c645e', 0, -132, 46, -72, 0, -8, -46, -72);
    poly(c, '#a2ffee', 0, -122, 37, -72, 0, -18, -37, -72);
    poly(c, '#0cb5b7', 0, -122, 37, -72, 0, -18);
    poly(c, '#fcfffa', 0, -122, 0, -76, -37, -72);
  } else if (k === 'rock') {
    poly(c, '#4a222c', -104, 0, -98, -65, -56, -108, 36, -116, 98, -64, 107, 0);
    poly(c, '#ac5242', -93, -9, -89, -61, -53, -99, 30, -107, 90, -58, 96, -9);
    poly(c, '#fa9757', -89, -61, -53, -99, 30, -107, 14, -65);
    poly(c, '#77343b', 14, -65, 30, -107, 90, -58, 96, -9);
    label(c, '↑', 0, -52, 65, '#fff', '#471f30');
  } else if (k === 'gate') {
    box(c, -105, -199, 210, 198, 8, '#9e2d26', '#431f2a', 8);
    for (const x of [-85, 85]) line(c, '#ff6848', 8, x, -183, x, -7);
    for (const d of [-1, 1]) line(c, '#fff4c2', 20, 50 * d, -149, -50 * d, -49);
  } else if (k === 'beam') {
    for (const x of [-117, 117]) box(c, x - 8, -208, 16, 208, 4, '#391e2b');
    box(c, -138, -208, 276, 86, 8, '#ffbc37', '#421d28', 6);
    for (let j = -2; j <= 2; j++) line(c, '#532636', 18, j * 49 - 13, -134, j * 49 + 13, -196);
    label(c, '↓', 0, -165, 75, '#fff', '#361825');
  }
}
export function draw(c: C, s: Cart, t: number, cast: Cast) {
  const duration = 155 + 6 * s.level;
  const project = (dt: number, lane: number) => {
    const k = 1 / (1 + Math.max(-0.32, dt / duration) * 2.7);
    return { x: 600 + 310 * (lane - 1) * k + Math.sin((t + dt) * 0.023) * 175 * (1 - k), y: 247 + 320 * k, k };
  };
  for (let j = 0; j < 22; j++) {
    const x = (j * 317 + t * 0.11) % 1200;
    disk(c, x, 135 + ((j * 41) % 165), 2, '#ffdd91');
  }
  for (let j = duration; j >= -23; j--) {
    const a = project(j, 1);
    if ((s.t + j) % 7 === 0)
      line(c, '#512433', 38 * a.k, a.x - 480 * a.k, a.y + 20 * a.k, a.x + 480 * a.k, a.y + 20 * a.k);
    if ((s.t + j) % 7 === 0) line(c, '#bd6342', 19 * a.k, a.x - 480 * a.k, a.y, a.x + 480 * a.k, a.y);
  }
  for (const lane of [0, 1, 2])
    for (const d of [-0.27, 0.27]) {
      for (const [w, color] of [
        [11, '#361e30'],
        [5, '#ffcb87'],
      ] as const) {
        c.beginPath();
        for (const sign of [1, -1])
          for (let j = -23; j <= duration; j++) {
            const p = project(sign === 1 ? j : duration - 23 - j, lane + d);
            c.lineTo(p.x + sign * w * p.k, p.y);
          }
        c.closePath();
        c.fillStyle = color;
        c.fill();
      }
    }
  for (let j = 0; j < 16; j++) {
    const v = ((t * 3 + j * 79) % 160) / 160;
    const dx = (j % 2 ? 1 : -1) * (420 + v * 190),
      y = 320 + v * 340;
    line(c, '#ffdf993d', 2, 600 + dx, y, 600 + dx * 1.09, y + 53);
  }
  for (const row of s.rows.slice().reverse()) {
    const dt = row.at - s.t;
    if (dt > duration) continue;
    row.lanes.forEach((k, l) => {
      const p = project(dt, l);
      c.save();
      c.translate(p.x, p.y);
      c.scale(p.k, p.k);
      item(c, k);
      c.restore();
    });
  }
  const x = 600 + (s.x - 1) * 310,
    jump = Math.sin((s.jump / 36) * Math.PI) * 187;
  disk(c, x, 579, 114, '#37182db0', 23);
  c.save();
  c.translate(x, 565 - jump + Math.sin(t * 0.6) * 2);
  c.rotate((s.lane - s.x) * 0.13);
  for (const d of [-1, 1]) {
    disk(c, 76 * d, 0, 24, '#261c32', 24, '#cf6b4a', 6);
    disk(c, 76 * d, 0, 9, '#ffd086');
  }
  const base = s.duck ? -51 : -62;
  actor(c, s.duck ? cast['dora-action'] : cast.dora, -57, base, s.duck ? 72 : 117, false, -0.04);
  actor(c, s.duck ? cast['enzo-action'] : cast.enzo, 57, base, s.duck ? 72 : 117, false, 0.04);
  poly(c, '#481c2a', -116, -91, 116, -91, 96, -5, -96, -5);
  poly(c, '#d34a28', -109, -82, 109, -82, 87, -16, -87, -16);
  box(c, -117, -90, 234, 18, 8, '#ff9153', '#59202a', 4);
  for (const d of [-1, 1]) disk(c, 77 * d, -47, 7, '#ffbf6f');
  poly(c, '#ffcc77', -35, -60, 35, -60, 0, -25);
  poly(c, '#451e2b', -17, -54, 17, -54, 0, -38);
  c.restore();
  const next = s.rows[0];
  if (next && next.at - s.t < 65) {
    const k = next.lanes[s.lane];
    if (k === 'rock' || k === 'beam' || k === 'gate') {
      box(c, 488, 26, 224, 52, 22, '#471c2be6');
      label(c, k === 'rock' ? '↑   JUMP' : k === 'beam' ? '↓   DUCK' : '↔   SWITCH', 600, 53, 27, '#ffdf88');
    }
  }
  hud(c, '♥ '.repeat(s.hp) + '   ◆ ' + s.gems + ' / ' + s.possible, s.score + '  ·  ' + s.rows.length + ' left');
}
