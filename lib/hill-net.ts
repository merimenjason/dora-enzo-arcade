// A Nice Quiet Hill: what a move is worth, as one honest number. Beds that are free after it, less the beds that are free now: a
// street that breaks takes its beds along, and a street the day keeps shut brings none. The plots, the words at the hand, the bar,
// the card after a lost day and the bots all ask here.
import { OWN, has, suits, type Lane, type Mark } from './hill-town.js';
import { FLOOR_BEDS, GLAD, bedKey, bedsNew, freeBeds, ground, type Ground } from './hill-beds.js';
import { SHUT, SURGE } from './hill-habits.js';
import { town, type Game } from './hill-state.js';
import { canSwap, free, today } from './hill-now.js';

export const heights = (g: Game) => g.houses.map((h) => h?.floor ?? 1);
/** the house the day keeps shut for more than half of the time, or -1 */
export function shutIn(g: Game, o: Ground, l: Lane) {
  if (!o.ms.length) return -1;
  return (
    l.at.find((i) => {
      if (i >= OWN || suits(o.t, o.l, i, o.ms)) return false;
      if (o.ms.find((m) => m.on.includes(i))?.what === 'snow') return true;
      return SHUT * (1 - 0.3 * g.ups.broom) * (has(o.l, i, 'dry') ? 0.45 : 1) > SURGE / 2;
    }) ?? -1
  );
}
/** beds a street has, or would have once everybody is down */
const beds = (g: Game, o: Ground, l: Lane) => (g.beds[bedKey(l)] ? freeBeds(g, l) : bedsNew(o, l));
/** beds free in the whole town, those that open with the landing counted at once */
export function freeIn(g: Game, t = town(g), f = heights(g)) {
  const o = ground(g, today(g), t, f);
  return o.l.reduce((n, l) => n + (shutIn(g, o, l) < 0 ? beds(g, o, l) : 0), 0);
}
export interface Net {
  /** beds more, or less, in the whole town */ n: number;
  /** streets that would be new and have beds, the best first; streets with free beds that would break */ made: { l: Lane; beds: number }[];
  broken: { l: Lane; beds: number }[];
  /** a new street the day keeps shut, and the plot of the house that is to blame */ shut: { l: Lane; i: number } | null;
}
const NONE: Net = { n: 0, made: [], broken: [], shut: null };
function between(g: Game, t: number[], f: number[], ms = today(g)): Net {
  const a = ground(g, ms),
    b = ground(g, ms, t, f),
    was = new Map(a.l.map((l) => [bedKey(l), l])),
    now = new Set(b.l.map(bedKey)),
    made: Net['made'] = [],
    broken: Net['broken'] = [];
  let n = 0,
    shut: Net['shut'] = null;
  for (const l of b.l) {
    const i = shutIn(g, b, l),
      v = i < 0 ? beds(g, b, l) : 0;
    n += v;
    if (was.has(bedKey(l))) continue;
    if (i >= 0) shut ??= { l, i };
    else if (v) made.push({ l, beds: v });
  }
  for (const l of a.l) {
    const v = shutIn(g, a, l) < 0 ? beds(g, a, l) : 0;
    n -= v;
    if (v && !now.has(bedKey(l))) broken.push({ l, beds: v });
  }
  made.sort((p, q) => q.beds - p.beds);
  broken.sort((p, q) => q.beds - p.beds);
  return { n, made, broken, shut };
}
/** the house from i comes down on j */
export function netMove(g: Game, i: number, j: number, ms?: Mark[]): Net {
  if (i === j || !canSwap(g, i, j)) return NONE;
  const t = town(g),
    f = heights(g);
  [t[i], t[j]] = [t[j], t[i]];
  [f[i], f[j]] = [f[j], f[i]];
  return between(g, t, f, ms);
}
/** a card of kind k on plot i: a new house, another one in its place, or one floor more */
export function netCard(g: Game, i: number, k: number, ms?: Mark[]): Net {
  const t = town(g),
    f = heights(g);
  if (t[i] === k) {
    const o = ground(g, today(g)),
      n = FLOOR_BEDS * (o.ms.length && suits(t, o.l, i, o.ms) === 3 ? GLAD : 1),
      made = o.l.filter((l) => l.at.includes(i) && shutIn(g, o, l) < 0).map((l) => ({ l, beds: n }));
    return { n: n * made.length, made, broken: [], shut: null };
  }
  t[i] = k;
  return between(g, t, f, ms);
}
export interface Best {
  i: number;
  j: number;
  n: number;
}
/** for every house that flies: the best place for it, and what that brings */
export function bests(g: Game): (Best | null)[] {
  return g.houses.map((h, i) => {
    if (!h || i >= OWN || !i) return null;
    let b: Best | null = null;
    for (let j = 1; j < OWN; j++) {
      if (!canSwap(g, i, j)) continue;
      const n = netMove(g, i, j).n;
      if (!b || n > b.n) b = { i, j, n };
    }
    return b;
  });
}
/** the numbers for every plot, with this card in the hand */
export const plotsFor = (g: Game, k: number) => g.houses.map((_, i) => (i && free(g, i) ? netCard(g, i, k).n : null));
