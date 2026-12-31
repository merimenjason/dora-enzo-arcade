// A Nice Quiet Hill: the beds. Folk only ever move in where a street has a bed free, and beds only come from change: a street
// that has not stood today, or one more floor on it. A street that stands where it stood yesterday opens with a few.
import { KINDS, LAST_PLOT, STREETS, bridged, lanes, suits, type Lane, type Mark } from './hill-town.js';
import { town, type Game } from './hill-state.js';

/** beds and guests of one street today */
export interface Beds {
  n: number;
  in: number;
}
/** beds that one more floor makes in every street the house stands in */
export const FLOOR_BEDS = 2;
/** beds more for a street that is known for its company */
export const COMPANY = 3;
/** and for one that hangs between two heads: folk move over from both */
export const SPAN = 20;
/** a house on a plot that is good for it today makes room for twice as many */
export const GLAD = 2;

/** a street is the same as long as it has the same kinds on the same three plots, whichever house stands on which */
export const bedKey = (l: Lane) => l.s + ':' + [...l.at].sort((a, b) => a - b).join('-');
/** the room one house makes in a new street */
export const room = (kind: number, floor: number, luck: number) =>
  (KINDS[kind].folk + FLOOR_BEDS * (floor - 1)) * (luck === 3 ? GLAD : 1);

export interface Ground {
  t: number[];
  f: number[];
  l: Lane[];
  ms: Mark[];
  /** beds more in a new street for every other street that one of its houses stands in: 0 before the pepper wood */ cross: number;
}
/** from day 4 on it is worth the most where streets cross */
export const CROSS = 2,
  CROSSDAY = 4;
const lucky = (o: Ground, i: number) => (o.ms.length && i < LAST_PLOT ? suits(o.t, o.l, i, o.ms) : 1);
/** beds a new street has because others cross it */
export const crossing = (o: Ground, l: Lane) => (o.cross ? o.cross * l.at.reduce((n, i) => n + o.l.filter((q) => q.at.includes(i)).length - 1, 0) : 0);
/** the beds of a street that has not stood today */
export const bedsNew = (o: Ground, l: Lane) =>
  l.at.reduce((n, i) => n + room(o.t[i], o.f[i], lucky(o, i)), (STREETS[l.s].use === 'folk' ? COMPANY : 0) + (bridged(l) ? SPAN : 0)) + crossing(o, l);
/** the beds of a street that stood there yesterday already: one a house, and all of them where the day is good for it */
export const bedsOld = (o: Ground, l: Lane) =>
  l.at.reduce((n, i) => {
    const q = lucky(o, i);
    return n + (q === 3 ? room(o.t[i], o.f[i], q) : 1);
  }, 0);

export const ground = (g: Game, ms: Mark[], t = town(g), f = g.houses.map((h) => h?.floor ?? 1)): Ground => ({
  t,
  f,
  l: lanes(t),
  ms,
  cross: g.day >= CROSSDAY ? CROSS : 0,
});
export const bedsOf = (g: Game, l: Lane): Beds => g.beds[bedKey(l)] ?? { n: 0, in: 0 };
export const freeBeds = (g: Game, l: Lane) => {
  const b = bedsOf(g, l);
  return Math.max(0, b.n - b.in);
};
/** on the first day nobody counts beds yet */
export const counted = (g: Game) => g.awake;
/** folk who come with one ring: one for every floor of the street, as long as there are beds */
export const guests = (g: Game, l: Lane) => {
  const n = l.at.reduce((s, i) => s + (g.houses[i]?.floor ?? 0), 0);
  return counted(g) ? Math.min(n, freeBeds(g, l)) : n;
};
/** what a house pays when nobody moves in with the ring, because all its streets are full */
export const HALF = 0.5;
/** every street that has not stood today opens its beds; answers which ones did */
export function openBeds(g: Game, ms: Mark[], morning = false): Lane[] {
  const o = ground(g, ms),
    out: Lane[] = [];
  for (const l of g.lanes) {
    const k = bedKey(l);
    if (g.beds[k]) continue;
    g.beds[k] = { n: morning ? bedsOld(o, l) : bedsNew(o, l), in: 0 };
    out.push(l);
  }
  return out;
}
