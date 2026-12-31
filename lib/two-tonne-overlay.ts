import type { Port } from './two-tonne-scene';
import { target, polar, dist, TAU, pivot, dock, traffic, rule, type Tow } from './two-tonne-game';
type C = CanvasRenderingContext2D;
type Point = { x: number; y: number };
function label(c: C, p: Point, s: string, col = '#fff', size = 20) {
  c.font = '900 ' + size + 'px Trebuchet MS, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.strokeStyle = '#0b233b';
  c.lineWidth = 6;
  c.strokeText(s, p.x, p.y);
  c.fillStyle = col;
  c.fillText(s, p.x, p.y);
}
function circle(c: C, p: Point, r: number, col: string, w: number, h = r, arc = TAU) {
  c.beginPath();
  c.ellipse(p.x, p.y, r, h, 0, -Math.PI / 2, arc - Math.PI / 2);
  c.strokeStyle = col;
  c.lineWidth = w;
  c.stroke();
}
function line(c: C, a: Point, b: Point, color: string, w: number) {
  c.lineWidth = w;
  c.strokeStyle = color;
  c.beginPath();
  c.moveTo(a.x, a.y);
  c.lineTo(b.x, b.y);
  c.stroke();
}
const yellow = '#ffeb60',
  white = '#fff8e6',
  mint = '#6cfff0',
  tomato = '#ff5236';
export function overlay(c: C, s: Tow, q: Port) {
  const project = q.project,
    m = s.crab,
    b = s.boat,
    v = project(b),
    t = s.t,
    towing = s.mode === 'tow',
    h = project(m);
  c.clearRect(0, 0, 1440, 900);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  for (const w of s.wake) {
    c.globalAlpha = w.life / 110;
    circle(c, project(w), 8 + (70 - w.life) * 0.35, '#e6ffff', 5, 6 + (70 - w.life) * 0.29);
  }
  c.globalAlpha = 1;
  if (!towing) {
    if (s.phase === 'aim') {
      const a = project(polar(m, s.dir, 6)),
        end = project(polar(m, s.dir, 33));
      if ((s.k === 3 || s.k === 5) && s.turns % 2) circle(c, h, 134, '#ff4425bd', 14, 112);
      else {
        line(c, a, end, '#ff321c58', 132);
        c.setLineDash([22, 13]);
        line(c, a, end, white, 4);
        c.setLineDash([]);
      }
      label(
        c,
        { x: h.x, y: h.y + 112 },
        (s.k === 3 || s.k === 5) && s.turns % 2 ? 'SPIN!' : 'CHARGE!',
        yellow,
        23,
      );
    }
    for (const w of s.wave) {
      circle(c, project(w), 14.4 * w.r, '#e3fdff', 9, w.r * 12.12);
      circle(c, project(w), 14.4 * w.r - 8, '#0af1ff', 3, w.r * 12.12 - 7);
    }
    for (const u of s.shots) {
      const pos = project(u, 1);
      circle(c, pos, 12, white, 4);
      c.fillStyle = tomato;
      c.fill();
    }
    for (let j = 0; j < 3; j++) {
      const a = project(target(s, j), 2.2),
        gold = j === s.removed % 3;
      circle(c, a, 13, '#131b3e', 6);
      circle(c, a, 13, gold ? yellow : white, 3);
      if (j === s.focus) {
        circle(c, a, 21 + 2 * Math.sin(t * 0.13), dist(b, target(s, j)) < 30 ? mint : tomato, 3);
      }
      if (gold) label(c, { x: a.x, y: a.y - 30 }, '▼', yellow, 18);
    }
  } else {
    if (s.rush) {
      for (const ship of traffic(s)) {
        const here = project(ship),
          a = project({ x: ship.x + ship.dir * 10, z: ship.z });
        c.setLineDash([8, 7]);
        line(c, here, a, '#ff411bcc', 6);
        c.setLineDash([]);
        label(c, a, ship.dir === 1 ? '»' : '«', white, 30);
      }
      if (s.gates[s.gate + 1]) {
        const pt = project(s.gates[s.gate + 1]);
        circle(c, pt, 86, '#ffffff70', 4, 69);
        label(c, pt, 'NEXT', white, 17);
      }
    }
    const mark = s.gates[s.gate] ?? dock,
      pt = project(mark);
    c.setLineDash([12, 12]);
    line(c, project(s.cargo), pt, '#fffdd0aa', 5);
    c.setLineDash([]);
    circle(c, pt, 119, '#132c39aa', 12, 98);
    circle(c, pt, 119, mint, 6, 98);
    label(c, pt, s.gate === s.gates.length ? 'PIER' : 'TOW HERE   ' + (s.gate + 1), white, 25);
  }
  for (const [j, l] of s.cables.entries()) {
    const points = [project(polar(b, b.a, 3), 2.2)];
    if (l.around >= 0) points.push(project(s.moorings[l.around], 2.2));
    points.push(project(target(s, l.hook), towing ? 0.7 : 2.2));
    const color = l.heat > 0.4 ? tomato : l.load > 1 ? yellow : j ? '#51fff5' : white;
    for (let n = 1; n < points.length; n++) {
      const p = points[n - 1],
        r = points[n];
      line(c, p, r, '#112641', 7);
      line(c, p, r, color, 4);
    }
    if (!j && !towing) {
      const at = l.around >= 0 ? l.around : pivot(s, l);
      if (at >= 0) {
        const pt = project(s.moorings[at], 2);
        circle(c, pt, 27, yellow, 3);
        label(c, { x: pt.x, y: pt.y - 43 }, l.around >= 0 ? 'Q • FREE' : 'Q • WRAP', yellow, 16);
      }
    }
  }
  if (!towing && rule(s) === 2 && !s.latch)
    for (const p of s.moorings) circle(c, project(p, 2), 23 + Math.sin(t * 0.15) * 4, '#ffed77b0', 2);
  if (s.inv || s.boost) circle(c, v, 51, s.boost ? mint : white, 3, 43);
  const a = project(polar(b, b.a, 5.45));
  c.save();
  c.translate(a.x, a.y);
  c.rotate(Math.atan2(a.y - v.y, a.x - v.x));
  c.fillStyle = '#ffffea';
  c.beginPath();
  c.moveTo(11, 0);
  c.lineTo(-6, 8);
  c.lineTo(-2, 0);
  c.lineTo(-6, -8);
  c.fill();
  c.strokeStyle = '#253847';
  c.lineWidth = 2;
  c.stroke();
  c.restore();
  for (const fx of s.events) {
    const a = project(fx, 3);
    c.globalAlpha = Math.min(1, fx.life / 18);
    label(
      c,
      { x: Math.max(122, Math.min(1310, a.x)), y: a.y + fx.life * 0.66 - 93 },
      fx.text,
      fx.good ? yellow : '#ffb39c',
      24,
    );
  }
  c.globalAlpha = 1;
}
