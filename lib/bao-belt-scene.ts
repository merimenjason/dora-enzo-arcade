import { C, line, disk, actor, type Cast, hud, label, box } from './cabinet-art';
import { Bao, bun, flavours } from './bao-belt-game';
function pastry(c: C, x: number, y: number, f: number, scale: number) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  const base = ['#ff9c94', '#94da80', '#c8a5ff', '#ffcb43'][f],
    edge = ['#9c423d', '#39703e', '#754988', '#9f580c'][f];
  disk(c, 0, 5, 53, '#713926', 38);
  disk(c, 0, 0, 51, base, 38, edge);
  for (let j = -2; j <= 2; j++) {
    disk(c, j * 16, -17 + Math.abs(j) * 4, 16, base, 22);
    line(c, edge + '99', 3, j * 5, -30, j * 12, -19, j * 16, -11);
  }
  disk(c, 0, -35, 13, base, 7, edge);
  for (let j = 0; j <= f; j++) disk(c, (j - f / 2) * 14, 10, 5, edge);
  disk(c, -32, -11, 7, '#fff8', 5);
  c.restore();
}
export function draw(c: C, s: Bao, t: number, cast: Cast) {
  const order = s.orders[Math.min(s.index, s.orders.length - 1)];
  const serving = s.servedAt > 0 && s.t - s.servedAt < 45;
  const hop = serving ? 16 * Math.sin((Math.PI * (s.t - s.servedAt)) / 45) : 0;
  actor(c, serving ? cast['dora-action'] : cast.dora, 202, 424 - hop, 220, false, 0.03 * Math.sin(t * 0.05));
  actor(c, serving ? cast['enzo-action'] : cast.enzo, 999, 424 - hop, 220, false, -0.03 * Math.sin(t * 0.05));
  box(c, 344, 83, 512, 278, 34, '#5f2317', '#4b1c15', 6);
  box(c, 351, 88, 498, 259, 28, '#fff2cb', '#ffcc76', 5);
  label(c, 'ORDER  ' + Math.min(s.index + 1, s.orders.length) + ' / ' + s.orders.length, 600, 126, 24, '#9e3924');
  line(c, '#d6975a', 2, 391, 153, 809, 153);
  order.forEach((f, j) => {
    const x = 600 + (j - (order.length - 1) / 2) * 116;
    if (j === s.filled) box(c, x - 56, 167, 112, 103, 17, '#ffdc83', '#ca4a27', 4);
    pastry(c, x, 217, f, 0.88);
    if (j < s.filled) {
      disk(c, x, 217, 35, '#1c674edb');
      label(c, '✓', x, 219, 42);
    }
  });
  label(c, 'Pack  ' + flavours[order[s.filled]], 600, 304, 29, '#652f28');
  box(c, 21, 415, 1158, 175, 58, '#3c2429', '#ffb958', 6);
  box(c, 34, 428, 1132, 149, 51, '#905034');
  for (let j = 0; j < 28; j++) line(c, '#633628', 4, 56 + j * 40, 459, 56 + j * 40, 543);
  for (let j = 0; j < 6; j++) {
    const x = 150 + j * 180,
      y = j === s.slot ? 459 : 483,
      f = bun(s, j);
    if (j === s.slot) box(c, x - 85, 387, 170, 180, 38, '#fff1aa', '#ffb62d', 6);
    disk(c, x, y + 34, 73, '#642c1b', 41);
    box(c, x - 73, y, 146, 35, 12, '#dc8546');
    disk(c, x, y + 2, 73, '#91522d', 47, '#f8bf69', 7);
    pastry(c, x, y - 9, f, 1.04);
    label(c, flavours[f], x, y + 75, 22, '#fff', '#62321d');
    for (let k = 0; k < 3; k++) {
      const h = (t * 0.65 + 43 * k + 17 * j) % 90;
      disk(c, x + 18 * Math.sin(k * 4 + h * 0.03), y - 51 - h, 7 + h * 0.08, '#fff3', 12);
    }
  }
  hud(c, Math.ceil(s.time / 60) + 's   ·   ' + s.score, 'Streak   ×' + s.streak);
  const soon = s.belt > s.period - 27;
  const ink = soon && !s.brake ? '#ff9268' : '#ffdc79';
  box(c, 122, 602, 956, 60, 24, '#481e1be6');
  label(c, s.brake ? 'Stopped' : soon ? '←  Shifting!' : '←  Belt shift', 275, 633, 26, ink);
  line(c, '#885041', 16, 409, 631, 703, 631);
  line(c, ink, 10, 409, 631, 409 + 294 * (s.brake ? s.brake / 240 : 1 - s.belt / s.period), 631);
  label(
    c,
    s.charge === 3 ? 'X   Brake ready' : 'Brake   ' + s.charge + ' / 3',
    882,
    633,
    26,
    s.charge === 3 ? '#aaffa9' : '#fff',
  );
}
