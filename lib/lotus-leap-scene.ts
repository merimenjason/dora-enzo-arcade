import { C, tau, line, disk, actor, type Cast, hud, label } from './cabinet-art';
import { Pond, options, spot } from './lotus-leap-game';
export function draw(c: C, s: Pond, t: number, cast: Cast) {
  const opts = options(s),
    exit = s.route[s.route.length - 1];
  for (let j = 0; j < 46; j++) {
    const x = (j * 381 + t * 0.25) % 1200,
      y = (j * 107 + t * 0.11) % 675;
    disk(c, x, y, 4 + 3 * Math.sin(t * 0.03 + j), j % 3 ? '#fffcbb90' : '#ffacb8', 2.5);
  }
  s.pads.forEach((count, n) => {
    if (!count) return;
    const { x, y } = spot(s, n),
      a = y + Math.sin(n + t * 0.04) * 2;
    disk(c, x, a + 5, 65, '#002c3d80', 47, '#b9ffdf66', 2);
    if (opts.includes(n))
      disk(c, x, a, 62, '#fff88844', 47, n === s.hint ? '#fff' : '#ffe68b', n === s.hint ? 9 : 4);
    c.save();
    c.translate(x, a);
    c.scale(1, 0.74);
    c.rotate(n * 2);
    for (const [r, color] of [
      [56, '#207157'],
      [52, count > 1 ? '#47c295' : '#a5cf57'],
      [44, count > 1 ? '#3fae81' : '#8dbf4e'],
    ] as const) {
      c.beginPath();
      c.moveTo(0, 0);
      c.arc(0, 0, r, 0.16, tau - 0.16);
      c.fillStyle = color;
      c.fill();
    }
    for (let j = 0; j < 7; j++) {
      c.rotate(0.79);
      line(c, '#fcffba55', 2, 0, 0, 45, 0);
    }
    c.restore();
    if (n === exit && count === 1) {
      for (let j = 0; j < 8; j++) {
        const v = (j * tau) / 8;
        disk(c, x + Math.cos(v) * 19, a + Math.sin(v) * 12, 12, '#ffb2ce', 10, '#fff4df', 2);
      }
      disk(c, x, a, 10, '#ffb838');
      const cheering = s.route.length - s.trail.length < 4;
      actor(c, cheering ? cast['enzo-action'] : cast.enzo, x, a - 8, 73, false, 0.055 * Math.sin(t * 0.06));
    }
    for (let j = 0; j < count; j++) disk(c, x + (j - (count - 1) / 2) * 17, a + 23, 6, '#ffffe2', 6, '#266344', 2);
  });
  const p = spot(s, s.pos),
    q = spot(s, s.last),
    f = s.jump / 12;
  const inFlight = f > 0 && f < 1;
  actor(
    c,
    inFlight ? cast['dora-action'] : cast.dora,
    p.x + (q.x - p.x) * f,
    p.y + 12 + (q.y - p.y) * f - 47 * Math.sin(Math.PI * f),
    inFlight ? 72 : 88,
    p.x < q.x,
    inFlight ? (f - 0.5) * 0.35 : 0,
  );
  hud(c, s.route.length - s.trail.length + ' hops left', s.undos + ' undos  ·  ' + s.hints + ' hints');
  if (!opts.length && s.status === 'play') label(c, 'Dead end  ·  Undo a hop', 600, 76, 30, '#ffe59c', '#103831');
  else if (s.hint >= 0) {
    const h = spot(s, s.hint);
    label(c, '▼', h.x, h.y - 56, 30, '#fff', '#103831');
  }
}
