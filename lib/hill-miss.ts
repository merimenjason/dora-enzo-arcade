// A Nice Quiet Hill: what a lost evening teaches. The one move that was still there to make in this very town, in words that name
// the house and the place; and when a day is settled long before the evening.
import { KINDS, OWN, PLOTS, STREETS, marks } from './hill-town.js';
import { DAYS } from './hill-days.js';
import { town, type Game } from './hill-state.js';
import { beaten, calm, cost, crowd, free, goal, shelf } from './hill-now.js';
import { freeIn, netCard, netMove, type Net } from './hill-net.js';

export interface Miss {
  /** beds that nobody had */ n: number;
  /** where the house stands, or -1 for one that would have been bought, and where it should have gone */ from: number;
  to: number;
  kind: number;
  /** the best new street */ street: string;
  at: readonly number[];
  say: string;
}
/** as one sees the head: right and front, his head is turned a little */
const TURN = (-21 * Math.PI) / 180,
  right = (i: number) => PLOTS[i].x * Math.cos(TURN) - PLOTS[i].z * Math.sin(TURN),
  front = (i: number) => PLOTS[i].x * Math.sin(TURN) + PLOTS[i].z * Math.cos(TURN);
export const seenAt = (i: number): [number, number] => [right(i), front(i)];
/** left, right, front, back: whichever sets this place apart most from the others; the middle if none does */
function side(i: number, of: number[]) {
  const o = of.filter((j) => j !== i);
  if (!o.length) return '';
  const all: [string, number][] = [
    ['left', Math.min(...o.map(right)) - right(i)],
    ['right', right(i) - Math.max(...o.map(right))],
    ['front', front(i) - Math.max(...o.map(front))],
    ['back', Math.min(...o.map(front)) - front(i)],
  ];
  const [w, d] = all.sort((a, b) => b[1] - a[1])[0];
  return d > 0.3 ? w : 'middle';
}
/** the part of his head a plot lies on */
function place(i: number) {
  const x = right(i),
    z = front(i);
  if (Math.hypot(x, z) < 4.6) return 'the middle';
  return Math.abs(x) > Math.abs(z) * 1.2 ? (x < 0 ? 'the left' : 'the right') : z > 0 ? 'the front' : 'the back';
}
const name = (g: Game, i: number) => {
  const k = g.houses[i]!.kind,
    w = side(i, g.houses.flatMap((h, j) => (h && j < OWN && h.kind === k ? [j] : [])));
  return `the ${w ? w + ' ' : ''}${KINDS[k].name.toLowerCase()}`;
};
const up = (s: string) => s[0].toUpperCase() + s.slice(1);
/** the best that could still have been done this evening, or null if there was next to nothing */
export function missed(g: Game, least = 6): Miss | null {
  const ms = marks(g.day),
    t = town(g);
  let b: { from: number; to: number; kind: number; w: Net } | null = null;
  for (let i = 1; i < OWN; i++)
    for (let j = 1; j < OWN; j++) {
      if (i === j || t[i] < 0 || !free(g, j)) continue;
      const w = netMove(g, i, j, ms);
      // of two that change places the one with the better street is the one to speak of
      if (!b || w.n > b.w.n) b = { from: i, to: j, kind: t[i], w };
    }
  for (const k of shelf(g)) {
    if (cost(g, k) > g.coins) continue;
    for (let j = 1; j < OWN; j++) {
      if (t[j] >= 0 || !free(g, j)) continue;
      const w = netCard(g, j, k, ms);
      if (!b || w.n > b.w.n) b = { from: -1, to: j, kind: k, w };
    }
  }
  if (!b || b.w.n < least || !b.w.made[0]) return null;
  let { from, to } = b;
  const { w } = b,
    l = w.made[0].l;
  if (from > 0 && t[to] >= 0 && !l.at.includes(to)) [from, to] = [to, from];
  const kind = from > 0 ? t[from] : b.kind,
    beds = `${w.n} new beds`,
    say =
      from < 0
        ? `A ${KINDS[kind].name.toLowerCase()} at ${place(to)}: ${beds}. The coins were there`
        : t[to] >= 0
          ? `${up(name(g, from))} in the place of ${name(g, to)}: ${beds}`
          : `${up(name(g, from))} on the free plot at ${place(to)}: ${beds}`;
  return { n: w.n, from, to, kind, street: STREETS[l.s].name, at: l.at, say };
}
/** a day that is won, or so far behind that nothing will change it: then the evening may be rung in */
export function settled(g: Game): '' | 'won' | 'lost' {
  const d = DAYS[g.day];
  if (g.state !== 'day' || !g.awake || !d.folk) return '';
  if (beaten(g)) return 'won';
  if (g.dayT < d.len * 0.6) return '';
  const n = crowd(g);
  // she still has a look to give on day 8, and what stands empty may yet be filled
  if (g.day === 8 && g.part < 2) return '';
  return n + Math.max((n / g.dayT) * (d.len - g.dayT) * 2.8, freeIn(g)) < goal(g) * 0.92 ? 'lost' : '';
}
export function ringIn(g: Game) {
  if (!settled(g) || !calm(g)) return false;
  g.dayT = Math.max(g.dayT, DAYS[g.day].len);
  g.ev.push({ type: 'bong', wake: false });
  return true;
}
