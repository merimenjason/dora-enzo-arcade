import { initial, finish, signal, Input } from './cabinet.js';
export const levels = ['First light', 'West wind', 'The split', 'Blue hour', 'Long shadows', 'Total eclipse'];
const tau = Math.PI * 2;
export const delta = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
export function create(l: number, seed = 0) {
  return {
    ...initial(l),
    seed,
    hp: 4,
    angle: Math.PI,
    target: null as number | null,
    combo: 0,
    flash: 0,
    cool: 0,
    sent: 0,
    count: 14 + l * 4,
    rocks: [] as { a: number; r: number; w: number; v: number; ice: boolean }[],
  };
}
export type Sun = ReturnType<typeof create>;
export function step(s: Sun, i: Input) {
  if (s.status !== 'play') return;
  const l = s.level;
  s.t++;
  s.flash = Math.max(0, s.flash - 1);
  s.cool = Math.max(0, s.cool - 1);
  if (i.point) s.target = Math.atan2(i.point.y - 351, i.point.x - 600);
  const d = Number(!!(i.held.right || i.tap.right)) - Number(!!(i.held.left || i.tap.left));
  if (d) s.target = null;
  if (s.target !== null) s.angle += Math.min(0.09, Math.max(-0.09, delta(s.target, s.angle)));
  else s.angle += d * 0.072;
  if ((i.tap.a || i.tap.up) && !s.cool) {
    s.flash = 17;
    s.cool = 65;
  }
  if (s.sent < s.count && (s.t - 1) % (85 - 8 * l) === 0) {
    const j = s.sent++,
      a = Math.PI + Math.sin(j * 2.1 + s.seed * 3.71) * (0.92 + 0.13 * l) + j * 0.45;
    const w = l && j % 3 === 1 ? 0.009 * (j % 2 ? 1 : -1) : 0;
    const v = 1.45 + 0.16 * l;
    s.rocks.push({ a: a % tau, r: 295, v, w, ice: l >= 3 && j % 5 === 4 });
    if (l >= 2 && j % 4 === 3) s.rocks.push({ a: a + Math.PI, r: 295, v, w, ice: false });
  }
  for (const b of s.rocks) {
    b.r -= b.v;
    b.a += b.w;
    if (b.r > 151) continue;
    const gap = Math.abs(delta(b.a, s.angle)),
      hit = Math.min(gap, Math.PI - gap) < (s.flash ? 1.04 : 0.46);
    const x = 600 + 151 * Math.cos(b.a),
      y = 351 + 151 * Math.sin(b.a);
    if (hit) {
      const perfect = s.flash > 0 || Math.min(gap, Math.PI - gap) < 0.12;
      s.combo++;
      const points = (perfect ? 100 : 50) * Math.min(5, s.combo);
      s.score += points;
      if (b.ice) s.hp = Math.min(4, s.hp + 1);
      signal(s, x, y, b.ice ? 'Repair' : perfect ? 'Perfect +' + points : '+' + points);
    } else {
      s.combo = 0;
      s.hp--;
      signal(s, x, y, '−1', true);
    }
  }
  s.rocks = s.rocks.filter((b) => b.r > 151);
  if (s.hp <= 0 || (!s.rocks.length && s.sent === s.count)) finish(s, s.hp > 0, s.hp >= 2, s.hp === 4);
}
