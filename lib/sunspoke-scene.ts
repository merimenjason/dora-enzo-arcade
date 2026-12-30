import { C, tau, line, disk, glow, actor, type Cast, hud, label, poly } from './cabinet-art';
import { Sun } from './sunspoke-game';
export function draw(c: C, s: Sun, t: number, cast: Cast) {
  const { cos, sin } = Math;
  c.save();
  c.translate(600, 351);
  for (let j = 0; j < 86; j++) {
    const a = j * 9.27 + t * 0.0007,
      r = 174 + ((j * 171) % 419);
    disk(c, cos(a) * r, sin(a) * r, 1.6 + sin(j + t * 0.03), '#fffacc99');
  }
  disk(c, 0, 0, 296, '#140e3440', 296, '#ffb07a52', 1);
  for (let j = 0; j < 60; j++) {
    c.rotate(tau / 60);
    line(c, '#fff9cb7a', 2, 284, 0, j % 5 ? 288 : 295, 0);
  }
  glow(c, 0, 0, 180, '#ff7028');
  c.save();
  c.rotate(t * 0.004);
  for (let j = 0; j < 16; j++) {
    c.rotate(tau / 16);
    poly(c, j % 2 ? '#ff7923' : '#ffac2b', 53, -14, 80 + sin(t * 0.06 + j) * 6, 0, 53, 14);
  }
  c.restore();
  disk(c, 0, 0, 56, '#ffcf37', 56, '#fff799', 5);
  disk(c, 0, -8, 47, '#ffeb69');
  for (const d of [-1, 1]) {
    disk(c, 20 * d, 0, 5, '#562143', 8);
    disk(c, 31 * d, 12, 8, '#ff9266', 5);
  }
  line(c, '#682243', 4, -7, 12, 0, s.hp > 1 ? 17 : 7, 7, 12);
  disk(c, 0, 0, 151, '#0000', 151, '#ffeccd55', 2);
  for (const d of [0, 1]) {
    const a = s.angle + d * Math.PI,
      w = s.flash ? 1.04 : 0.46,
      col = d ? '#ff9189' : '#65ffeb';
    c.save();
    c.rotate(a);
    for (const [width, color] of [
      [28, col + '44'],
      [15, col],
      [5, '#fffdea'],
    ] as const) {
      c.beginPath();
      c.arc(0, 0, 151, -w, w);
      c.lineWidth = width;
      c.strokeStyle = color;
      c.stroke();
    }
    c.restore();
    const suit = d ? (s.flash ? cast['enzo-action'] : cast.enzo) : s.flash ? cast['dora-action'] : cast.dora;
    const r = 117 + 2 * sin(t * 0.08);
    actor(c, suit, r * cos(a), r * sin(a) + 33, 67, d ? cos(a) < 0 : cos(a) > 0, 0.09 * sin(a * 2));
  }
  for (const b of s.rocks) {
    const color = b.ice ? '#60efff' : '#ff5b43';
    for (let j = 0; j < 15; j++) {
      const f = (((b.r - 151) / b.v) * j) / 14,
        a = b.a + b.w * f;
      disk(c, cos(a) * (b.r - f * b.v), sin(a) * (b.r - f * b.v), j === 14 ? 7 : 2.4, '#ffefa6');
    }
    for (let j = 8; j >= 0; j--) {
      const a = b.a - b.w * j * 2,
        r = b.r + j * 5;
      disk(c, cos(a) * r, sin(a) * r, 18 - j * 2, color + '66');
    }
    const x = cos(b.a) * b.r,
      y = sin(b.a) * b.r;
    glow(c, x, y, 50, color);
    disk(c, x, y, 16, color, 16, '#fff2bd');
    disk(c, x - 4, y - 4, 6, '#fff');
  }
  c.restore();
  hud(
    c,
    '♥ '.repeat(Math.max(0, s.hp)) + '   ' + s.sent + ' / ' + s.count,
    s.score + '   ·   ×' + Math.max(1, Math.min(5, s.combo)),
  );
  label(c, s.cool ? 'Charging…' : 'Flare ready', 162, 612, 26, '#fff', '#2a163e');
  line(c, '#ffffff50', 9, 65, 640, 259, 640);
  line(c, '#6fffea', 9, 65, 640, 259 - (194 * s.cool) / 65, 640);
}
