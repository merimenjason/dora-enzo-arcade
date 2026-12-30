import { initial, finish, signal, Input, random } from './cabinet.js';
export const levels = [
  'The first bloom',
  'Snail trail',
  'Dragonfly',
  'The long way',
  'Rain twice',
  'Pinwheel',
  'Two islands',
  'Koi crossing',
  'Woven rain',
  'Last lotus',
];
// Each walk is a constructive proof. Revisiting a square gives it another layer.
const walks = [
  'RRDRRU',
  'RRRDLLDRRR',
  'RRUURRDLDLDRR',
  'URRRDDLLLDRRRRUUU',
  'RRURDDLLDRRRU',
  'RRUURDDRRUULL',
  'RRUULLDRRRRDDRRUUL',
  'RRUURRDDLLDDRRRRUULL',
  'RRRRUULLLLDRRDDLLDRRRRU',
  'RRRRRRDDLLLLLLUURRDDDDRRUURRDD',
];
const moves: Record<string, number> = { R: 1, L: -1, U: -8, D: 8 };
export function path(l: number) {
  let x = 0,
    y = 0;
  const cells = [{ x, y }];
  for (const k of walks[l]) {
    const d = moves[k];
    x += d % 8;
    y += Math.trunc(d / 8);
    cells.push({ x, y });
  }
  const left = Math.min(...cells.map((p) => p.x)),
    top = Math.min(...cells.map((p) => p.y));
  return cells.map((p) => p.x - left + (p.y - top) * 8);
}
// Build a fresh simple walk with no repeated pads for the daily puzzle.
function dailyPath(seed: number) {
  const rng = random(Math.imul(seed, 982451653));
  const route = [Math.floor(rng() * 5) * 8 + Math.floor(rng() * 7)];
  function extend(): boolean {
    if (route.length === 24) return true;
    const p = route[route.length - 1];
    const neighbors = [p - 1, p + 1, p - 8, p + 8].filter(
      (n) => n >= 0 && n < 40 && n % 8 < 7 && !route.includes(n),
    );
    while (neighbors.length) {
      const [n] = neighbors.splice(Math.floor(rng() * neighbors.length), 1);
      route.push(n);
      if (extend()) return true;
      route.pop();
    }
    return false;
  }
  extend();
  return route;
}
export function create(l: number, seed = 0) {
  const route = seed ? dailyPath(seed) : path(l),
    pads = Array(48).fill(0) as number[];
  for (const n of route) pads[n]++;
  return {
    ...initial(l),
    pads,
    route,
    trail: [route[0]],
    pos: route[0],
    last: route[0],
    jump: 0,
    undos: 0,
    hints: 0,
    hint: -1,
  };
}
export type Pond = ReturnType<typeof create>;
export function spot(s: Pond, n: number) {
  const w = Math.max(...s.route.map((v) => v % 8)),
    h = Math.floor(Math.max(...s.route) / 8);
  return { x: 600 + ((n % 8) - w / 2) * 134, y: 374 + (Math.floor(n / 8) - h / 2) * 107 };
}
function adjacent(pos: number, pads: number[], end: number, left: number) {
  return [1, -1, 8, -8]
    .map((d) => pos + d)
    .filter((n) => pads[n] > 0 && Math.abs((n % 8) - (pos % 8)) < 2 && (n !== end || pads[n] > 1 || left === 1));
}
export function options(s: Pond) {
  return adjacent(s.pos, s.pads, s.route[s.route.length - 1], s.route.length - s.trail.length);
}
// Follow the player's route, even when it differs from the authored solution.
export function suggest(s: Pond) {
  const pads = s.pads.slice(),
    end = s.route[s.route.length - 1],
    dead = new Set<string>();
  function search(pos: number, left: number): number {
    if (left === 0) return pos === end ? end : -1;
    const key = pos + ':' + pads.join('');
    if (dead.has(key)) return -1;
    pads[pos]--;
    for (const n of adjacent(pos, pads, end, left)) {
      if (search(n, left - 1) >= 0) {
        pads[pos]++;
        return n;
      }
    }
    pads[pos]++;
    dead.add(key);
    return -1;
  }
  return search(s.pos, s.route.length - s.trail.length);
}
export function step(s: Pond, i: Input) {
  if (s.status !== 'play') return;
  s.t++;
  if (s.jump) s.jump--;
  if (i.tap.b && s.trail.length > 1) {
    s.last = s.trail.pop()!;
    s.pos = s.trail[s.trail.length - 1];
    s.pads[s.pos]++;
    s.undos++;
    s.hint = -1;
    s.jump = 12;
    return;
  }
  if (i.tap.a) {
    s.hints++;
    s.hint = suggest(s);
    if (s.hint < 0) signal(s, 600, 150, 'Undo to the fork', true);
    return;
  }
  const possible = options(s);
  let dest = s.pos + (i.tap.left ? -1 : i.tap.right ? 1 : i.tap.up ? -8 : i.tap.down ? 8 : 0);
  if (i.point)
    dest =
      possible.find((n) => {
        const p = spot(s, n);
        return Math.hypot(i.point!.x - p.x, i.point!.y - p.y) < 64;
      }) ?? -1;
  if (!possible.includes(dest)) {
    const end = s.route[s.route.length - 1],
      flower = spot(s, end);
    if (dest === end || (i.point && Math.hypot(i.point.x - flower.x, i.point.y - flower.y) < 60))
      signal(s, 600, 145, 'Save the flower for last', true);
    return;
  }
  const p = spot(s, s.pos);
  signal(s, p.x, p.y, '');
  s.last = s.pos;
  s.pads[s.pos]--;
  s.pos = dest;
  s.trail.push(dest);
  s.jump = 12;
  s.hint = -1;
  if (s.trail.length === s.route.length) {
    s.score = Math.max(100, s.route.length * 100 - 50 * s.undos - 100 * s.hints);
    finish(s, true, !s.hints, !s.undos && !s.hints);
  }
}
