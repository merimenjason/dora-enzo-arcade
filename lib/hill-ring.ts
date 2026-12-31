// A Nice Quiet Hill: how a ring runs, what it brings, and how houses come to stand where they stand.
import { KINDS, LINK, PLOTS, STREETS, has, type Lane } from './hill-town.js';
import { own, relay, roll, type By, type Game, type House } from './hill-state.js';
import { dreamy, luck, ready, today, worth } from './hill-now.js';
import { FLOOR_BEDS, GLAD, HALF, bedKey, bedsOf, freeBeds as bedsLeft, guests, openBeds } from './hill-beds.js';

export const ev = (g: Game, type: string, o: object = {}) => g.ev.push({ type, ...o });
/** from house to house along a street */
export const BEAT = 0.075;

export function pay(g: Game, n: number) {
  n = Math.max(1, Math.round(n));
  g.coins = Math.min(9999, g.coins + n);
  g.earned += n;
  return n;
}
export function join(g: Game, n: number, i: number) {
  const was = Math.floor(g.folk);
  g.folk += n;
  const now = Math.floor(g.folk) - was;
  if (now > 0) ev(g, 'folk', { n: now, i });
}
export function pop(g: Game, i: number, link: number, by: By, of: number, half = false) {
  const h = g.houses[i];
  if (!h) return;
  const n = pay(g, worth(g, i) * (1 + LINK * (Math.min(link, 6) - 1)) * (half ? HALF : 1)),
    glad = luck(g, i) === 3;
  h.fill = 0;
  h.last = g.time;
  g.stats.rung++;
  ev(g, 'pop', { i, n, link, by, of, id: h.id, glad, half });
  if (!own(i)) return;
  if (g.day === 5 && g.state === 'day') night(g, i, h);
}
/** one more floor: more room in every street the house stands in */
export function grow(g: Game, i: number) {
  const h = g.houses[i]!;
  h.floor++;
  const n = FLOOR_BEDS * (luck(g, i) === 3 ? GLAD : 1),
    on = g.lanes.filter((l) => l.at.includes(i));
  for (const l of on) bedsOf(g, l).n += n;
  ev(g, 'floor', { i, floor: h.floor, beds: n * on.length });
}
/** at night, when nothing has risen for so many seconds, one comes by itself: no town is without dreams */
export const ALONE = 8;
/** whoever has just gone to bed in a quiet street sends one up */
export function dream(g: Game, i: number, late = 0, life = 6.5) {
  if (g.drops.length > 26) return;
  g.dropT = ALONE;
  const p = PLOTS[i],
    x = p.x + (roll(g) - 0.5) * 2.4,
    d = { id: ++g.dropId, kind: 'dream' as const, x, z: p.z, x1: p.x, z1: p.z, y1: p.y, t: -late, life, val: 0 };
  g.drops.push(d);
  ev(g, 'drop', { d });
}
/** he sleeps, and every loud house stirs him */
function night(g: Game, i: number, h: House) {
  if (has(g.lanes, i, 'hush')) return;
  const z = PLOTS[i].zone;
  g.noise += KINDS[h.kind].loud * (0.5 + 0.25 * h.floor) * (z === 'ear' ? 2 : z === 'nape' ? 0.15 : 1) * 0.05;
  if (g.noise < 1) return;
  // he turns over in his sleep: the dreams in the air burst, and for a moment everybody holds their breath. Nobody leaves
  g.noise = 0;
  g.grump = 2;
  g.houses.forEach((o, j) => {
    if (o && own(j)) o.shut = 2;
  });
  g.pops = [];
  g.calls = [];
  g.drops = [];
  ev(g, 'grump');
}
/** a whole street has rung: folk move in as long as it has beds */
export function called(g: Game, l: Lane, by: By) {
  g.book[l.s] = (g.book[l.s] ?? 0) + 1;
  if (by !== 'you') g.quick = { at: g.time - g.quick.t < 0.3 ? [...g.quick.at, ...l.at] : [...l.at], t: g.time, by };
  const n = guests(g, l),
    b = bedsOf(g, l),
    had = b.n > b.in;
  b.in += n;
  ev(g, 'lane', { s: l.s, at: l.at, by, n });
  if (n) join(g, n, l.at[1]);
  // the quieter the street, the more they dream
  if (n && g.state === 'day' && dreamy(g, l))
    l.at.forEach((i, k) => {
      dream(g, i, k * 0.12);
      if (luck(g, i) === 3) dream(g, i, 0.5 + k * 0.12);
    });
  if (g.awake && had && b.in >= b.n) ev(g, 'filled', { s: l.s, at: l.at });
}
/** lets a ring run: every house in its turn, and every whole street has its folk */
export function run(g: Game, c: { at: number[]; through: Lane[] }, by: By, from = 0, beat = BEAT) {
  const half = g.awake && c.through.length > 0 && c.through.every((l) => !bedsLeft(g, l)),
    go = c.at.filter((j) => ready(g, j) && !g.pops.some((p) => p.i === j));
  go.forEach((j, n) => g.pops.push({ i: j, at: g.time + from + n * beat, link: n + 1, by, of: go.length, half }));
  for (const l of c.through)
    if (l.at.every((j) => go.includes(j)))
      g.calls.push({ at: g.time + from + Math.max(...l.at.map((j) => go.indexOf(j))) * beat + 0.06, lane: l, by });
  return go.length;
}
/** streets that have not stood today open their beds and ring by themselves */
export function fresh(g: Game, from: number) {
  const now = openBeds(g, today(g));
  g.opened += now.length;
  const at: number[] = [];
  now.forEach((l, n) => {
    const first = (g.book[l.s] ?? -1) < 0;
    if (first) g.book[l.s] = 0;
    ev(g, 'true', { s: l.s, at: l.at, first, n, beds: g.beds[bedKey(l)].n });
    for (const i of l.at) {
      const h = g.houses[i];
      if (h && h.shut <= 0 && !h.down) h.fill = 1;
      if (!at.includes(i)) at.push(i);
    }
  });
  // one ring for all of them together, as one click would do it
  if (now.length) run(g, { at, through: now }, 'self', from);
  return now.length;
}
/** a house comes to stand there, without paying: for those who have paid, and for the bots that only measure layouts */
export function put(g: Game, i: number, k: number, floor?: number) {
  const old = g.houses[i];
  g.houses[i] = {
    id: ++g.ids,
    kind: k,
    floor: floor ?? old?.floor ?? 1,
    fill: 0.5,
    hot: false,
    shut: 0,
    down: 0,
    last: g.time,
  };
  g.pops = g.pops.filter((p) => p.i !== i);
  relay(g);
  ev(g, 'build', { i, k, old: old ? old.kind : -1, id: g.ids });
  fresh(g, 0.45);
}
export const useOf = (l: Lane) => STREETS[l.s].use;
