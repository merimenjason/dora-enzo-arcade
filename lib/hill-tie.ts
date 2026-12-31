// A Nice Quiet Hill: what ties a friend. Two plots of his own lead to every bridge, and the house over there makes the third of the
// row. Which move closes such a row, and which comes one house short of it: the tags, the box, the glow and the checks all ask here.
import { FRIENDS, LAST } from './hill-days.js';
import { KINDS, OWN, headOf, roadTo, streetOf } from './hill-town.js';
import { town, type Game } from './hill-state.js';
import { canSwap, crosses, free, loose, shelf } from './hill-now.js';

export interface Tie {
  /** the friend */ n: number;
  /** how many houses are still missing then: 0 ties, 1 is one plot short */ left: number;
}
/** Bramble; the one from the next valley is only ever her */
export const called = (n: number) => (n === 3 ? 'her' : FRIENDS[n]);
/** the friends who stand here and have no street over their bridge */
export const open = (g: Game) =>
  (g.day === LAST ? loose(g) : g.day === LAST - 1 && g.awake ? Array.from({ length: g.heads }, (_, n) => n) : []).filter((n) => !g.lanes.some((l) => crosses(n, [l])));
/** the friend whose row stands in this town and did not before */
export const reached = (g: Game, t: number[], ns = open(g)) => ns.find((n) => streetOf(t[roadTo(n)[0]], t[roadTo(n)[1]], t[headOf(n)[0]]) >= 0);
/** every change of places that ties a friend, and, where none does, those after which one more is enough. Key: from * 64 + to */
export function moves(g: Game): Map<number, Tie> {
  const all = new Map<number, Tie>(),
    t = town(g),
    ns = open(g),
    put = (i: number, j: number, n: number, left: number) => {
      for (const [a, b] of [[i, j], [j, i]]) {
        const old = all.get(a * 64 + b);
        if (canSwap(g, a, b) && (!old || old.left > left)) all.set(a * 64 + b, { n, left });
      }
    };
  for (const n of ns) {
    const [a, b] = roadTo(n),
      k = t[headOf(n)[0]];
    let one = false;
    // one move: any house to the inner plot, or any to the outer one, or the two of them at once
    for (const [to, other] of [[a, b], [b, a]])
      for (let i = 1; i < OWN; i++) {
        if (i === to || t[i] < 0 || i === other || t[other] < 0) continue;
        if (streetOf(t[i], t[other], k) < 0) continue;
        put(i, to, n, 0);
        one = true;
      }
    if (one) continue;
    // two moves: whatever goes to one of the plots and finds a partner somewhere in the town
    const keep = new Set(Array.from({ length: g.heads }, (_, m) => m).filter((m) => m !== n && g.lanes.some((l) => crosses(m, [l]))).flatMap(roadTo));
    for (let i = 1; i < OWN; i++) {
      if (t[i] < 0 || keep.has(i)) continue;
      for (const [to, other] of [[a, b], [b, a]]) {
        if (i === to || i === other) continue;
        for (let j = 1; j < OWN; j++)
          if (j !== i && j !== to && t[j] >= 0 && !keep.has(j) && streetOf(t[i], t[j], k) >= 0) {
            put(i, to, n, 1);
            break;
          }
      }
    }
  }
  return all;
}
/** the same for a card of kind k that comes down on plot i */
export function card(g: Game, i: number, k: number): Tie | null {
  if (!free(g, i)) return null;
  const t = town(g);
  for (const n of open(g)) {
    const r = roadTo(n),
      at = r.indexOf(i);
    if (at < 0 || t[i] === k) continue;
    const o = t[r[1 - at]],
      far = t[headOf(n)[0]];
    if (streetOf(k, o, far) >= 0) return { n, left: 0 };
    if (KINDS.some((_, x) => (shelf(g).includes(x) || t.slice(1, OWN).includes(x)) && streetOf(k, x, far) >= 0)) return { n, left: 1 };
  }
  return null;
}
