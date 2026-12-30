import { initial, finish, signal, random, Input, clamp } from './cabinet.js';
export const levels = [
  'Dry Creek',
  'Coal chute',
  'Needle Rock',
  'Twin trestles',
  'The long drop',
  'Last train west',
];
export type Obstacle = 'gem' | 'rock' | 'beam' | 'gate' | 'clear';
export function create(l: number, seed = 0) {
  const rng = random(817 + l + Math.imul(seed, 73013)),
    rows = [] as { at: number; lanes: Obstacle[] }[];
  let safe = 1;
  for (let n = 0; n < 24 + l * 5; n++) {
    safe = clamp(safe + Math.floor(rng() * 3) - 1, 0, 2);
    const lanes: Obstacle[] = Array.from({ length: 3 }, () =>
      rng() < 0.36 ? 'clear' : rng() < 0.5 ? 'gate' : 'rock',
    );
    lanes[safe] = 'gem';
    if (n % 5 === 3 || (l > 2 && n % 5 === 1)) lanes.fill(l > 0 && n % 3 === 0 ? 'beam' : 'rock');
    rows.push({ at: 145 + n * (63 - 6 * l), lanes });
  }
  return {
    ...initial(l),
    rows,
    lane: 1,
    x: 1,
    jump: 0,
    duck: false,
    hp: 3,
    streak: 0,
    gems: 0,
    possible: rows.filter((r) => r.lanes.includes('gem')).length,
  };
}
export type Cart = ReturnType<typeof create>;
export function step(s: Cart, i: Input) {
  if (s.status !== 'play') return;
  s.t++;
  s.lane = clamp(s.lane + Number(!!i.tap.right) - Number(!!i.tap.left), 0, 2);
  if (i.point) s.lane = clamp(Math.floor(i.point.x / 400), 0, 2);
  s.x += clamp(s.lane - s.x, -0.15, 0.15);
  if (s.jump) s.jump--;
  s.duck = !!(i.held.down || i.held.b);
  if (s.duck) s.jump = 0;
  if ((i.tap.a || i.tap.up) && !s.jump && !s.duck) s.jump = 36;
  const row = s.rows[0];
  if (row && row.at === s.t) {
    s.rows.shift();
    const thing = row.lanes[Math.round(s.x)],
      x = 600 + 310 * (s.x - 1);
    if (thing === 'gem') {
      s.gems++;
      s.streak++;
      const p = 50 * Math.min(5, s.streak);
      s.score += p;
      signal(s, x, 470, '+' + p);
    } else if (
      thing === 'gate' ||
      (thing === 'rock' && (s.jump < 5 || s.jump > 31)) ||
      (thing === 'beam' && !s.duck)
    ) {
      s.hp--;
      s.streak = 0;
      signal(s, x, 450, thing === 'beam' ? 'Duck!' : thing === 'rock' ? 'Jump!' : 'Switch!', true);
    } else if (thing !== 'clear') {
      s.score += 100;
      signal(s, x, 450, 'Clean!');
    } else s.streak = 0;
  }
  if (!s.hp || !s.rows.length)
    finish(s, !!s.hp, s.gems >= s.possible * 0.6, s.gems >= s.possible * 0.9 && s.hp === 3);
}
