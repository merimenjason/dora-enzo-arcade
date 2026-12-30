import { initial, finish, signal, Input, random } from './cabinet.js';
export const levels = [
  'Morning market',
  'Tea for two',
  'Three baskets',
  'Lunch rush',
  'The banquet',
  'Last orders',
];
export const flavours = ['Char siu', 'Pandan', 'Taro', 'Custard'];
export function create(l: number, seed = 0) {
  const rng = random(899 + 17 * l + Math.imul(seed, 73013)),
    types = Math.min(4, l + 2);
  const orders = Array.from({ length: 6 + l * 2 }, (_, k) =>
    Array.from({ length: 2 + Number(k % 3 === 2 || l >= 2) + Number(l >= 4 && k % 2 === 0) }, () =>
      Math.floor(rng() * types),
    ),
  );
  return {
    ...initial(l),
    servedAt: 0,
    orders,
    types,
    index: 0,
    slot: 2,
    filled: 0,
    streak: 0,
    mistakes: 0,
    time: 60 * (42 + 5 * l),
    period: 140 - l * 15,
    offset: 0,
    belt: 0,
    brake: 0,
    charge: 0,
  };
}
export type Bao = ReturnType<typeof create>;
export const bun = (s: Bao, n: number) => (n + s.offset) % s.types;
export function step(s: Bao, i: Input) {
  if (s.status !== 'play') return;
  s.t++;
  s.time--;
  if (i.tap.b && s.charge === 3) {
    s.brake = 240;
    s.charge = 0;
    signal(s, 600, 400, 'Belt stopped');
  }
  if (s.brake) s.brake--;
  else if (++s.belt === s.period) {
    s.offset++;
    s.belt = 0;
  }
  s.slot = (s.slot + 6 + Number(!!i.tap.right) - Number(!!i.tap.left)) % 6;
  const pick = i.point && i.point.y > 370 && i.point.y < 600 ? Math.floor((i.point.x - 60) / 180) : -1;
  if (pick >= 0 && pick < 6) s.slot = pick;
  if (i.tap.a || (pick >= 0 && pick < 6)) {
    const order = s.orders[s.index],
      x = 150 + s.slot * 180;
    if (bun(s, s.slot) === order[s.filled]) {
      s.filled++;
      s.score += 25;
      if (s.filled === order.length) {
        s.streak++;
        s.charge = Math.min(3, s.charge + 1);
        s.score += 100 * Math.min(5, s.streak);
        s.time += 90;
        s.index++;
        s.servedAt = s.t;
        s.filled = 0;
        signal(s, x, 420, 'Served ×' + s.streak);
      } else signal(s, x, 420, '+25');
    } else {
      s.streak = 0;
      s.mistakes++;
      s.time = Math.max(0, s.time - 120);
      signal(s, x, 420, '−2 sec', true);
    }
  }
  if (s.index === s.orders.length || s.time <= 0) {
    const win = s.index === s.orders.length;
    if (win) s.score += Math.floor(s.time / 6);
    finish(s, win, s.mistakes <= 2, !s.mistakes);
  }
}
