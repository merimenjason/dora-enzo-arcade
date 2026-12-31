// A Nice Quiet Hill: questions about this moment. Nothing in here changes anything, so the picture may ask as well.
import {
  BELL_PLOT,
  FIRST,
  KINDS,
  OWN,
  PLOTS,
  SHELF,
  STREETS,
  bridged,
  glad,
  has,
  headOf,
  lanes,
  marks,
  rent,
  roadTo,
  streetOf,
  suits,
  type Lane,
  type Mark,
} from './hill-town.js';
import { BELL, DAYS, LAST } from './hill-days.js';
import { FLOOR_BEDS, GLAD, bedKey, bedsNew, bedsOf, crossing, freeBeds, ground } from './hill-beds.js';
import { own, town, type Game } from './hill-state.js';
import { figure } from './hill-love.js';

/** seconds until a house can be rung again: less while there are only a few of them to look after */
export const FILL = 3.4;
export const fillS = (g: Game, oil = g.ups.lamp) => Math.min(FILL, 2.4 + 0.1 * built(g)) * (1 - 0.12 * oil);
export const MAXF = 4;
/** how long it takes until he has to sneeze, and how long the houses hang in the air */
export const NOSE = 22,
  HANG = 6;
/** a stone flies this long; the bell heads it back in the last part of the way, and that is a long part */
export const FLY = 2.6,
  HEAD = 0.95;
/** the last one of the day is a big one and takes its time */
export const BIGFLY = 3.6;
export const headed = (g: Game) => !!g.stone && g.stone.t >= g.stone.lim - HEAD;

/** once every street is full his nose tickles this many times as fast; on the first walk very fast, so that one sees why */
export const hurry = (g: Game) => (g.day === 2 ? 6 : 4);

export const live = (g: Game) => g.state === 'day' || g.state === 'wake' || g.state === 'meet';
export const flying = (g: Game) => g.nose.phase === 'up' || g.nose.phase === 'hang' || g.nose.phase === 'fall';
export const built = (g: Game) => g.houses.reduce((n, h, i) => n + (h && own(i) ? 1 : 0), 0);
export const count = (g: Game, k: number) => g.houses.reduce((n, h, i) => n + (h && own(i) && h.kind === k ? 1 : 0), 0);
/** each further house of a kind costs this many times as much */
export const RISE = 1.6;
export const cost = (g: Game, k: number) =>
  Math.round(KINDS[k].cost * Math.pow(RISE, count(g, k)) * Math.pow(1.05, Math.max(0, built(g) - 3)));
/** what the next one of that kind will cost after this one */
export const nextCost = (g: Game, k: number) => Math.round(cost(g, k) * RISE * (built(g) > 2 ? 1.05 : 1));
/** the part of the price of a floor that a carpenter saves */
export const CARVE = 0.25;
/** what one more floor costs on the house that stands there: so much for every bed it makes. 0 if it cannot grow */
export function storey(g: Game, i: number) {
  const h = g.houses[i];
  if (!h || !own(i) || h.floor >= MAXF) return 0;
  const n = g.lanes.filter((l) => l.at.includes(i)).length;
  return Math.round(Math.max(1, n) * FLOOR_BEDS * (3 + 6 * latest(g)) * (0.5 + 0.5 * h.floor) * (1 - CARVE * g.ups.floor));
}
/** the day that says what can be bought and where one can build: the farthest one, also when an old day is walked again */
export const latest = (g: Game) => Math.min(LAST, Math.max(g.day, g.far));
export const shelf = (g: Game) => SHELF[g.free ? LAST : latest(g)];
/** can one build there, or drop a house there */
export function free(g: Game, i: number) {
  if (!own(i)) return false;
  if (g.awake || g.bell) return PLOTS[i].from <= (g.free ? LAST : Math.max(latest(g), g.awake ? 2 : 1));
  return built(g) < 3 ? FIRST.includes(i) : PLOTS[i].from === 1;
}

// ---------------------------------------------------------------- the ground
/** the last part of the day: the waves (or the boughs, the snow, the stones) lie behind him. On day 8 she looks to the end */
export const over = (g: Game) => g.awake && g.state === 'day' && g.day !== 8 && g.day < LAST && g.dayT > DAYS[g.day].len * 0.8;
/** what lies on the plots now: today's marks until the danger is over, then tomorrow's */
export const today = (g: Game): Mark[] => (g.awake && g.state === 'day' && !over(g) ? marks(g.day) : []);
/** the evening comes near, and one hears about tomorrow */
export const dusk = (g: Game) => g.awake && g.state === 'day' && g.dayT > DAYS[g.day].len * 0.62;
export const soon = (g: Game): Mark[] => (dusk(g) && !g.free && g.day < LAST ? marks(g.day + 1) : []);
export const ahead = (g: Game): Mark[] => (over(g) && !g.free ? marks(g.day + 1) : []);
/** 0 shut today, 1 as ever, 3 at its best */
export const luck = (g: Game, i: number) => {
  const m = today(g);
  return m.length && i < OWN ? suits(town(g), g.lanes, i, m) : 1;
};
export const what = (g: Game, i: number) => today(g).find((m) => m.on.includes(i))?.what;
/** snow lies on it */
export const frozen = (g: Game, i: number) => g.dayT > 4 && what(g, i) === 'snow' && luck(g, i) === 0;

// ---------------------------------------------------------------- houses and rings
export const open = (g: Game, i: number) => {
  const h = g.houses[i];
  return !!h && !h.down && h.shut <= 0 && !flying(g) && !frozen(g, i);
};
export const ready = (g: Game, i: number) => {
  const h = g.houses[i];
  return !!h && h.fill >= 1 && open(g, i);
};
/** what one ring brings */
export function worth(g: Game, i: number) {
  const h = g.houses[i];
  if (!h) return 0;
  const l = luck(g, i);
  return (
    KINDS[h.kind].pay *
    // most of what friends take stays with them
    (own(i) ? 1 : 0.3) *
    rent(h.floor) *
    glad(h.kind, i) *
    (l || 1) *
    (has(g.lanes, i, 'coins') ? 1.5 : 1)
  );
}
export const mean = (g: Game) => {
  let s = 0,
    n = 0;
  g.houses.forEach((h, i) => {
    if (h && own(i)) {
      s += worth(g, i);
      n++;
    }
  });
  return n ? s / n : 1;
};
/** can this street be rung at all, or is one of its houses shut, snowed in or flat */
export const barred = (g: Game, l: Lane) => l.at.find((i) => !open(g, i));
/** the first house of a street whose lantern is dark; undefined: all lit, one click rings all of it */
export const darkOf = (g: Game, l: Lane) => l.at.find((i) => !ready(g, i) || g.pops.some((p) => p.i === i));
export const lit = (g: Game, l: Lane) => darkOf(g, l) === undefined;
/** how many more streets a ring runs into, besides those of the house that was clicked */
export const reach = (g: Game) => (g.day === LAST ? 99 : g.ups.rope);
const touches = (a: number, b: number) =>
  PLOTS[a].near.includes(b) || (PLOTS[a].zone === 'crown' && PLOTS[b].zone === 'crown');
const far = (a: number, b: number) => Math.hypot(PLOTS[a].x - PLOTS[b].x, PLOTS[a].z - PLOTS[b].z);
/** a street with a bed free that can be rung before long needs this house */
const wanted = (g: Game, j: number) =>
  g.lanes.some((l) => l.at.includes(j) && freeBeds(g, l) > 0 && barred(g, l) === undefined);
/** what a click on that house rings: every street through it whose lanterns are all lit, and with longer ropes some that share a
 *  house with those. A house that has no street, or only streets that are shut, rings alone. Nothing in `at`: nothing happens,
 *  and `dark` is the house that is not ready. On the last day streets that only touch ring each other too */
export function chain(g: Game, i: number, more = reach(g)): { at: number[]; through: Lane[]; dark: number } {
  const at = [i],
    through: Lane[] = [],
    none = { at: [], through, dark: i },
    touch = g.day === LAST && more > 1;
  if (!open(g, i)) return none;
  const mine = g.lanes.filter((l) => l.at.includes(i) && barred(g, l) === undefined);
  const add = (l: Lane, from: number) => {
    through.push(l);
    // along the road, not across it
    for (const j of [...l.at].sort((a, b) => far(a, from) - far(b, from) || a - b)) if (!at.includes(j)) at.push(j);
  };
  for (const l of mine) if (lit(g, l)) add(l, i);
  if (!through.length) {
    if (!ready(g, i) || !mine.length) return ready(g, i) ? { at, through, dark: -1 } : none;
    return { at: [], through, dark: darkOf(g, mine[0])! };
  }
  // full streets only: they ring for coins, but leave alone a house that a street with a bed free is waiting for
  if (g.awake && through.every((l) => !freeBeds(g, l))) {
    const wait = g.lanes.find((l) => l.at.includes(i) && freeBeds(g, l) > 0 && barred(g, l) === undefined);
    if (wait) return { at: [], through: [], dark: darkOf(g, wait)! };
    const kept = at.filter((j) => !wanted(g, j));
    at.splice(0, at.length, ...kept);
  }
  for (let n = 0; n < at.length && more > 0; n++)
    for (const l of g.lanes) {
      if (more <= 0) break;
      if (through.includes(l) || !lit(g, l)) continue;
      if (!l.at.includes(at[n]) && !(touch && l.at.some((j) => touches(at[n], j)))) continue;
      add(l, at[n]);
      more--;
    }
  return { at, through, dark: -1 };
}
/** beds still free in the whole town, and what they would bring to the count of the evening */
export const spare = (g: Game) => g.lanes.reduce((n, l) => n + freeBeds(g, l), 0);
/** no street has a bed free that a ring could fill: time to tickle him, or to build */
export const allFull = (g: Game) =>
  !g.lanes.some((l) => freeBeds(g, l) > 0 && !l.at.some((i) => frozen(g, i)));
/** the same, or what has beds free is shut just now */
export const stuck = (g: Game) => !g.lanes.some((l) => freeBeds(g, l) > 0 && barred(g, l) === undefined);
/** does this ring run over the bridge to friend n */
export const crosses = (n: number, through: Lane[]) => through.some((l) => bridged(l) && l.at.includes(headOf(n)[0]));

// ---------------------------------------------------------------- the sneeze
/** in the pepper wood he sneezes twice as often, but not as high; on the last day nobody has to wait for his nose; on day 8 he has butterflies in his nose */
export const ripe = (g: Game) => (NOSE - 3 * g.ups.pepper) * (g.day === 4 ? 0.55 : g.day === 8 ? 0.8 : g.day === LAST ? 0.2 : 1);
/** the first time one sees it, it takes twice as long */
export const FIRSTHANG = 12;
export const firstFly = (g: Game) => g.day === 2 && g.far === 2 && g.sneezes === 1 && g.tries === 1;
export const hangs = (g: Game) => (firstFly(g) ? FIRSTHANG : g.day === 4 ? HANG - 1 : HANG) + 2 * g.ups.sneeze;
/** all four friends are tied to him: now the bell, and nothing else */
export const hush = (g: Game) => g.day === LAST && g.joinedUp >= 4;
/** the friends who are here and not tied to him yet, the one who has waited longest first */
export const loose = (g: Game) => (g.day === LAST ? Array.from({ length: g.heads }, (_, n) => n).filter((n) => !g.ties.includes(n)) : []);
/** the shop is shut on the last day, unless the town has nothing a bridge could be made of */
export const shop = (g: Game) => g.day < LAST || loose(g).some((n) => !g.lanes.some((l) => crosses(n, [l])) && !bridgeMove(g, n));
/** nothing is going on that the end of the day would cut short */
export const calm = (g: Game) =>
  g.state === 'day' && !g.nose.phase && !g.itch && !g.stone && !g.thump && !hush(g) && (!g.nose.taps || g.time - g.nose.at > 1.5);
/** whenever the ring is gold a tickle works, whatever else is going on */
export const canSneeze = (g: Game) => g.state === 'day' && g.awake && !g.nose.phase && !hush(g) && g.nose.v >= ripe(g);
/** may the house from i come down on j */
export const canSwap = (g: Game, i: number, j: number) => i !== j && !!g.houses[i] && own(i) && free(g, j);
/** the streets there would be if the house from i came down on j. Shown before anything is let go */
export function wouldBe(g: Game, i: number, j: number): Lane[] {
  const t = town(g);
  if (i !== j) [t[i], t[j]] = [t[j], t[i]];
  return lanes(t);
}

// ---------------------------------------------------------------- the evening
/** what is counted in the evening: the folk who came today */
export const crowd = (g: Game) =>
  g.won !== null && (g.state === 'meet' || g.state === 'night') ? g.tally : Math.floor(g.folk - g.folk0);
/** how many it takes today: after a lost day the visitor comes with a tenth fewer, after two with a fifth fewer */
export const goal = (g: Game, tries = g.tries) => Math.round(DAYS[g.day].folk * (tries > 2 ? 0.8 : tries > 1 ? 0.9 : 1));
export const beaten = (g: Game) => crowd(g) >= goal(g);
/** how many more than were needed: at 10 a second look at the presents, at 25 a second present, and coins at every ten */
export const AGAIN = 10,
  SECOND = 25;
/** the rungs of that ladder */
export const rung = (n: number) => (n < 3 ? n * 10 : n === 3 ? SECOND : (n - 1) * 10);
export const extra = (g: Game) => (DAYS[g.day].folk ? Math.max(0, crowd(g) - goal(g)) : 0);
/** one after every day, also after a lost one; two if there were many more than it took */
export const presents = (g: Game) => (g.won === null || g.home ? 0 : g.won && extra(g) >= SECOND ? 2 : 1);
export const looks = (g: Game) => (g.won && !g.home && extra(g) >= AGAIN ? 1 : 0) - g.looked;
/** folk who may still move in before the bell: beds in streets that nothing keeps shut */
export const reachable = (g: Game) => g.lanes.reduce((n, l) => n + (barred(g, l) === undefined ? freeBeds(g, l) : 0), 0);
/** a ring that has begun is always heard out */
export const ringing = (g: Game) => g.pops.length + g.calls.length > 0;
/** what she would see now */
export const sight = (g: Game, t = town(g), l = g.lanes) => figure(t, l, g.seen);
/** how loud a street is at night: up to 1 the folk in it dream */
export const loud = (g: Game, l: Lane) =>
  STREETS[l.s].use === 'hush' ? 0 : l.at.reduce((n, i) => n + (g.houses[i] ? KINDS[g.houses[i]!.kind].loud : 0), 0);
export const SOFT = 2;
/** he sleeps, and folk in this street dream when somebody moves in */
export const dreamy = (g: Game, l: Lane) => g.day === 5 && loud(g, l) <= SOFT;
/** is there a house or a floor that can be paid now */
export const canBuy = (g: Game) =>
  shelf(g).some((k) => cost(g, k) <= g.coins && g.houses.some((h, i) => i > 0 && free(g, i) && h?.kind !== k)) ||
  g.houses.some((h, i) => h && shelf(g).includes(h.kind) && storey(g, i) > 0 && storey(g, i) <= g.coins);
/** is there anything worth a click just now. Coins from a full street do not count, nor does a passing fish */
export function useful(g: Game): string {
  if ((g.day === 5 && g.drops.length) || g.itch || g.stone || g.nose.phase || g.thump) return 'giant';
  if (canSneeze(g)) return 'nose';
  if (!g.bell && g.coins >= BELL && built(g) >= 3) return 'bell';
  if ((g.bell && !g.awake) || g.state === 'meet' || hush(g)) return 'bell';
  if (g.houses.some((h) => h?.down)) return 'mend';
  if (g.awake ? g.lanes.some((l) => freeBeds(g, l) > 0 && lit(g, l)) : g.houses.some((_, i) => ready(g, i))) return 'ring';
  return canBuy(g) ? 'build' : '';
}
export { BELL_PLOT };

// ---------------------------------------------------------------- what would be, for the hand
export interface Would {
  /** the streets the house would stand in there, with the beds each would open; stood: it has had its beds today; shut: the
   *  house in it that the day keeps shut, or -1; other: a street of the house that has to make room */
  streets: { l: Lane; beds: number; stood: boolean; shut: number; other: boolean }[];
  /** 0 shut, 1 as ever, 3 at its best: today, or tomorrow once that picture lies there */ luck: number;
  /** the same tomorrow, once one hears of it; 1 as long as one does not */ next: number;
  /** beds more in every new street, because the day is good for it there */ plus: number;
  /** beds more because its new streets cross others */ cross: number;
  /** coins a ring */ pays: number;
}
/** worth a gold plot: a new street with beds that the day leaves open */
export const golden = (w: Would) => w.streets.some((q) => q.beds > 0 && !q.stood && q.shut < 0);
function would(g: Game, t: number[], f: number[], i: number, also = -1): Would {
  const o = ground(g, today(g), t, f),
    a = ahead(g),
    later = a.length ? a : o.ms,
    luck = later.length && i < OWN ? suits(t, o.l, i, later) : 1,
    s = a.length ? [] : soon(g),
    k = t[i];
  return {
    streets: o.l
      .filter((l) => l.at.includes(i) || (also > 0 && l.at.includes(also)))
      .map((l) => ({
        l,
        beds: g.beds[bedKey(l)] ? freeBeds(g, l) : bedsNew(o, l),
        stood: !!g.beds[bedKey(l)],
        shut: o.ms.length ? (l.at.find((j) => j < OWN && !suits(t, o.l, j, o.ms)) ?? -1) : -1,
        other: !l.at.includes(i),
      })),
    luck,
    next: s.length && i < OWN ? suits(t, o.l, i, s) : 1,
    plus: luck === 3 ? KINDS[k].folk + FLOOR_BEDS * (f[i] - 1) : 0,
    cross: o.cross ? o.l.filter((l) => l.at.includes(i) && !g.beds[bedKey(l)]).reduce((n, l) => n + crossing(o, l), 0) : 0,
    pays: Math.round(KINDS[k].pay * rent(f[i]) * glad(k, i) * (luck || 1)) || 1,
  };
}
const heights = (g: Game) => g.houses.map((h) => h?.floor ?? 1);
/** a house of kind k on plot i, or one more floor if one of that kind stands there */
export function ifBuilt(g: Game, i: number, k: number): Would {
  const t = town(g),
    f = heights(g);
  // another house in its place keeps the floors
  t[i] = k;
  return would(g, t, f, i);
}
/** the house from i on plot j */
export function ifMoved(g: Game, i: number, j: number): Would {
  const t = town(g),
    f = heights(g);
  if (i !== j) {
    [t[i], t[j]] = [t[j], t[i]];
    [f[i], f[j]] = [f[j], f[i]];
  }
  // where both change places, the one that makes room may come into a street as well
  return would(g, t, f, j, i !== j && t[i] >= 0 ? i : -1);
}
/** the house and the plot that make most new beds just now: for the first time one sees them fly */
export function showMe(g: Game): { i: number; j: number } | null {
  let best: { i: number; j: number } | null = null,
    b = 0;
  for (let i = 1; i < OWN; i++)
    for (let j = 1; j < OWN; j++) {
      if (!canSwap(g, i, j)) continue;
      const w = ifMoved(g, i, j),
        n = w.streets.reduce((s, q) => s + (q.stood || q.shut >= 0 || q.other ? 0 : q.beds), 0) - (g.houses[j] ? 0.5 : 0);
      if (n > b) {
        b = n;
        best = { i, j };
      }
    }
  return best;
}
/** on the last day: the next change of places on the way to a street over a bridge that has none. For the bots */
export function bridgeMove(g: Game, n = loose(g).find((m) => !g.lanes.some((l) => crosses(m, [l]))) ?? -1): { i: number; j: number } | null {
  if (n < 0) return null;
  const [a, b] = roadTo(n),
    t = town(g),
    k = t[headOf(n)[0]],
    // what holds the other bridges stays
    keep = new Set(Array.from({ length: g.heads }, (_, m) => m).filter((m) => m !== n && g.lanes.some((l) => crosses(m, [l]))).flatMap(roadTo));
  if (streetOf(t[a], t[b], k) >= 0) return null;
  let best: [number, number][] | null = null;
  for (let p = 1; p < OWN; p++)
    for (let q = 1; q < OWN; q++) {
      if (p === q || t[p] < 0 || t[q] < 0 || keep.has(p) || keep.has(q) || streetOf(t[p], t[q], k) < 0) continue;
      // p goes to the crown, q to the corner
      const m: [number, number][] = [];
      if (p !== a) m.push([p, a]);
      if (q !== b && !(p === b && q === a)) m.push([q === a ? p : q, b]);
      if (!best || m.length < best.length) best = m;
    }
  return best?.length ? { i: best[0][0], j: best[0][1] } : null;
}
/** beds that one more floor on plot i would make */
export const ifTaller = (g: Game, i: number) =>
  g.lanes.filter((l) => l.at.includes(i)).length * FLOOR_BEDS * (luck(g, i) === 3 ? GLAD : 1);

export type Why = 'still' | 'full' | 'barred' | 'beds' | 'flat' | 'few';
/** what was missing on a lost day: every reason in folk, the biggest one first. n: what the card says of it */
export function why(g: Game): { why: Why; n: number } {
  const all0 = goal(g),
    a = Object.values(g.beds),
    // beds of a street as they are today, and how many streets it takes
    each = Math.max(6, a.reduce((s, b) => s + b.n, 0) / Math.max(1, a.length)),
    need = Math.ceil((all0 * 0.9) / each),
    rate = all0 / DAYS[g.day].len,
    all: { why: Why; n: number; folk: number }[] = [
      // whoever never tickled him had the same streets stand all day
      { why: g.sneezes ? 'few' : 'still', n: g.opened, folk: Math.max(0, need - g.opened) * each + (g.sneezes ? 0 : 5) },
      { why: 'full', n: Math.round(g.full), folk: Math.max(0, g.full - 5) * rate },
      { why: 'barred', n: Math.round(g.dull), folk: Math.max(0, g.dull - 8) * rate * 0.5 },
      { why: 'beds', n: spare(g), folk: spare(g) },
      { why: 'flat', n: g.flats, folk: g.flats * 7 },
    ];
  return all.sort((p, q) => q.folk - p.folk)[0];
}
export { bedKey, bedsOf, freeBeds };
