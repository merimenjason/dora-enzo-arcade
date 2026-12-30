import { initial, finish, signal, Input, clamp, random } from './cabinet.js';
export const levels = ['Sea glass', 'Pink reef', 'Old wreck', 'Crosscurrent', 'Black smokers', 'Crown trench'];
export function create(l: number, seed = 0) {
  const rng = random(322 + l + Math.imul(seed, 73013));
  const loot = Array.from({ length: 15 }, (_, k) => ({
    x: 145 + (k % 5) * 226 + rng() * 48,
    y: 270 + Math.floor(k / 5) * 145 + rng() * 35,
    value: [100, 200, 400][Math.floor(k / 5)],
    r: 29 - Math.floor(k / 5) * 3,
  }));
  return {
    ...initial(l),
    landedAt: 0,
    seed,
    loot,
    x: 600,
    y: 160,
    vx: 0,
    dir: 0,
    haul: 0,
    drops: 10 + l,
    goal: 900 + 320 * l,
    streak: 0,
    aim: null as number | null,
  };
}
export type Dive = ReturnType<typeof create>;
export function angle(s: Dive) {
  return s.aim ?? Math.sin(s.t * (0.021 + s.level * 0.002)) * 1.15;
}
export function mines(s: Dive) {
  return Array.from({ length: s.level }, (_, j) => ({
    x: 600 + 440 * Math.sin(s.seed * 1.55 + j * 2.8 + s.t * (0.008 + j * 0.001)),
    y: 220 + j * 78,
  }));
}
export function step(s: Dive, i: Input) {
  if (s.status !== 'play') return;
  s.t++;
  const steer = Number(!!i.held.right) - Number(!!i.held.left);
  if (!s.dir) {
    if (steer) s.aim = clamp(angle(s) + steer * 0.028, -1.26, 1.26);
    if (i.tap.b) s.aim = null;
    if (i.point || i.tap.a || i.tap.down) {
      if (i.point) s.aim = clamp(Math.atan2(i.point.x - 600, Math.max(1, i.point.y - 160)), -1.26, 1.26);
      s.vx = Math.tan(angle(s)) * 5;
      s.dir = 1;
      s.drops--;
      s.aim = null;
    }
    return;
  }
  if (s.dir > 0) {
    s.y += 5;
    s.x += s.vx + steer * 2;
    const found = s.loot.findIndex((p) => Math.hypot(p.x - s.x, p.y - s.y) < p.r + 14);
    if (found >= 0) {
      s.haul = s.loot.splice(found, 1)[0].value;
      s.dir = -1;
    } else if (s.y >= 626 || s.x < 40 || s.x > 1160 || i.tap.a || i.point) s.dir = -1;
  } else {
    const speed = s.haul ? 4 : 9;
    s.x += (600 - s.x) * Math.min(1, speed / Math.max(1, s.y - 160));
    s.y -= speed;
    if (s.y > 190) s.x = clamp(s.x + steer * 4, 30, 1170);
    if (s.y <= 160) {
      if (s.haul) {
        s.streak++;
        const points = s.haul + 50 * (s.streak - 1);
        s.score += points;
        s.landedAt = s.t;
        signal(s, 600, 235, '+' + points);
      } else s.streak = 0;
      s.x = 600;
      s.y = 160;
      s.dir = 0;
      s.haul = 0;
      if (!s.drops || s.score >= s.goal || !s.loot.length)
        finish(s, s.score >= s.goal, s.drops >= 2, s.drops >= 4);
      return;
    }
  }
  if ((s.dir > 0 || s.haul) && mines(s).some((m) => Math.hypot(s.x - m.x, s.y - m.y) < 34)) {
    signal(s, s.x, s.y, 'Zapped!', true);
    s.dir = -1;
    s.haul = 0;
  }
}
