import { C, tau, line, disk, glow, actor, type Cast, hud, label, box } from './cabinet-art';
import { Dive, angle, mines } from './claw-current-game';
export function draw(c: C, s: Dive, t: number, cast: Cast) {
  for (let j = 0; j < 60; j++) {
    const r = 2 + (j % 7);
    disk(
      c,
      (j * 323 + 13 * Math.sin(t * 0.03 + j)) % 1200,
      675 - ((j * 113 + t * (0.4 + (j % 4) * 0.25)) % 675),
      r,
      '#aaffff12',
      r,
      '#e3ffff70',
      1,
    );
  }
  for (const p of s.loot) {
    const color = p.value === 100 ? '#afffff' : p.value === 200 ? '#ffa3ce' : '#ffce43';
    glow(c, p.x, p.y, p.r * 2, color);
    disk(c, p.x, p.y, p.r, color, p.r, '#fff', 3);
    disk(c, p.x - 8, p.y - 10, 7, '#fff');
    disk(c, p.x + 9, p.y + 6, 4, '#ffffffaa');
    label(c, String(p.value), p.x, p.y + 40, 21, '#fff', '#051a40');
  }
  if (!s.dir) {
    const a = angle(s);
    for (let j = 1; j <= 24; j++) disk(c, 600 + Math.sin(a) * j * 23, 160 + Math.cos(a) * j * 23, 3, '#fffdb9ab');
  }
  line(c, '#142839', 8, 600, 136, s.x, s.y);
  line(c, '#ffda80', 3, 600, 136, s.x, s.y);
  box(c, 473, 56, 254, 87, 44, '#f6822b', '#452238', 6);
  box(c, 489, 63, 222, 64, 32, '#135478', '#ffc852', 6);
  const caught = (s.haul > 0 && s.y < 350) || (s.landedAt > 0 && s.t - s.landedAt < 40);
  const tilt = (s.x - 600) * 0.00013;
  actor(c, caught ? cast['dora-action'] : cast.dora, 548, 131, 98, false, tilt);
  actor(c, caught ? cast['enzo-action'] : cast.enzo, 652, 131, 98, false, tilt);
  for (const d of [-1, 1]) {
    disk(c, 600 + d * 113, 104, 11, '#ffeb8e');
    glow(c, 600 + d * 113, 104, 29, '#ffe899');
  }
  for (const m of mines(s)) {
    for (let k = 0; k < 8; k++) {
      const a = t * 0.018 + (k * tau) / 8;
      line(c, '#ff3d58', 8, m.x, m.y, m.x + 29 * Math.cos(a), m.y + 29 * Math.sin(a));
    }
    disk(c, m.x, m.y, 20, '#581735', 20, '#ff8077');
    label(c, '!', m.x, m.y + 1, 26);
  }
  if (s.haul) disk(c, s.x, s.y + 15, 18, '#ffda7b', 18, '#fff');
  for (const d of [-1, 1]) {
    const dx = d * (s.haul ? 21 : 29);
    line(c, '#281f36', 13, s.x, s.y - 9, s.x + dx, s.y + 10, s.x + dx * 0.65, s.y + 29);
    line(c, '#ffc95c', 7, s.x, s.y - 9, s.x + dx, s.y + 10, s.x + dx * 0.65, s.y + 29);
  }
  disk(c, s.x, s.y - 8, 11, '#ff9348', 11, '#5a3740');
  hud(c, s.score + ' / ' + s.goal, s.drops + ' drops  ·  ×' + s.streak);
}
