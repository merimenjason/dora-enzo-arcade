// A Nice Quiet Hill: those who play it for us. First the three towns that differ in nothing but where the houses stand (pass
// mark 1), then players of different skill, with a hand that is late and has to travel.
import {
  KINDS,
  bridged,
  suits,
  OWN,
  PLOTS,
  ROWS,
  STREETS,
  lanes,
  marks,
  value,
  type Lane,
  type Mark,
} from './hill-town.js';
import { BELL, DAYS, LAST } from './hill-days.js';
import {
  HEAD,
  TICK,
  bell,
  begin,
  build,
  built,
  buyUp,
  canSneeze,
  canSwap,
  chain,
  click,
  cost,
  count,
  create,
  crowd,
  flying,
  free,
  go,
  grab,
  hush,
  nose,
  offers,
  pick,
  price,
  put,
  ready,
  shelf,
  step,
  storey,
  swap,
  today,
  town,
  type Game,
} from './hill-game.js';
import { bedKey, bedsNew, bedsOld, freeBeds, ground } from './hill-beds.js';
import { SOFT, bridgeMove, firstFly, goal, golden, showMe, ifBuilt, ifMoved, ifTaller, soon, spare } from './hill-now.js';
import { figure } from './hill-love.js';
import { bests, netCard, netMove } from './hill-net.js';
import type { Ev } from './hill-state.js';

/** dice of its own, so that where a house goes never changes what the giant does */
export function dice(seed: number) {
  let a = (seed * 7919 + 13) | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// ---------------------------------------------------------------- where to put things
const floors = (g: Game) => g.houses.map((h) => h?.floor ?? 1);
/** streets that lack one house are worth something too: one step of looking ahead */
function hope(t: number[]) {
  let v = 0;
  for (const [a, b, c] of ROWS) {
    const k = [t[a], t[b], t[c]].filter((x) => x >= 0);
    if (k.length === 2 && k[0] !== k[1] && STREETS.some((s) => s.kinds.includes(k[0]) && s.kinds.includes(k[1])))
      v += 0.25 * (KINDS[k[0]].pay + KINDS[k[1]].pay);
  }
  return v;
}
/** what a town is good for just now: beds that are or would be free, tomorrow's too once one hears of it, and a little for coins */
export function good(g: Game, t: number[], f: number[], ms: Mark[]) {
  const o = ground(g, ms, t, f),
    a = soon(g),
    m = a.length ? { ...o, ms: a } : null;
  let v = 0;
  for (const l of o.l) {
    // a street that has had its beds today is worth what is still free in it; one on a bad plot can be rung only now and then
    const b = g.beds[bedKey(l)],
      n = b ? Math.max(0, b.n - b.in) : bedsNew(o, l),
      bad = ms.length ? l.at.some((i) => i < OWN && suits(t, o.l, i, ms) === 0) : false;
    v += n * (bad ? 0.3 : 1);
    if (m) v += bedsOld(m, l) * (l.at.some((i) => i < OWN && suits(t, m.l, i, a) === 0) ? 0.2 : 0.8);
    if (g.day === LAST && bridged(l)) v += 40;
    // at night a quiet street sends up its dreams as often as folk move in
    if (g.day === 5 && g.state === 'day' && !b && dreams(t, l)) v += 3 + l.at.filter((i) => i < OWN && suits(t, o.l, i, ms) === 3).length;
  }
  if (g.day === 8 && g.state === 'day') v += figure(t, o.l, g.seen).folk;
  return v + 0.12 * value(t, ms, f) + 0.3 * hope(t);
}
const dreams = (t: number[], l: Lane) => STREETS[l.s].use === 'hush' || l.at.reduce((n, i) => n + KINDS[t[i]].loud, 0) <= SOFT;
/** the free plot where a new house does most good */
export function bestSpot(g: Game, k: number, ms: Mark[], among = 1, r: () => number = () => 0) {
  const t = town(g),
    f = floors(g),
    all: [number, number][] = [];
  for (let i = 1; i < OWN; i++) {
    if (!free(g, i) || t[i] >= 0) continue;
    t[i] = k;
    all.push([good(g, t, f, ms), i]);
    t[i] = -1;
  }
  all.sort((a, b) => b[0] - a[0]);
  return all.length ? all[Math.min(all.length - 1, (r() * among) | 0)][1] : -1;
}
/** the one change of places that gains most, or null */
export function bestMove(g: Game, ms: Mark[], least = 1.02, among = 1, r = Math.random) {
  const t = town(g),
    f = floors(g),
    v0 = good(g, t, f, ms),
    all: [number, number, number][] = [];
  for (let i = 1; i < OWN; i++)
    for (let j = 1; j < OWN; j++) {
      if (t[i] < 0 || (j < i && t[j] >= 0) || t[i] === t[j] || !canSwap(g, i, j)) continue;
      [t[i], t[j]] = [t[j], t[i]];
      [f[i], f[j]] = [f[j], f[i]];
      const v = good(g, t, f, ms);
      [t[i], t[j]] = [t[j], t[i]];
      [f[i], f[j]] = [f[j], f[i]];
      if (v > v0 * least) all.push([v, i, j]);
    }
  if (!all.length) return null;
  all.sort((a, b) => b[0] - a[0]);
  const [, i, j] = all[Math.min(all.length - 1, (r() * among) | 0)];
  return { i, j };
}
/** what the ground is like for whoever is moving house now */
export const target = (g: Game) => {
  return today(g);
};

// ---------------------------------------------------------------- pass mark 1: nothing differs but the layout
export interface Buy {
  day: number;
  at: number;
  kind: number;
}
export type Layout = 'random' | 'thoughtful' | 'yesterday';
interface Hand {
  t: number;
  job: (() => void) | null;
}
/** everybody rings with this hand: whatever has been ready longest, a quarter of a second late, and it has to get there */
function ringer(g: Game, h: Hand, since: number[], move: () => boolean) {
  h.t -= TICK;
  for (let i = 1; i < PLOTS.length; i++) since[i] = ready(g, i) ? since[i] + TICK : 0;
  if (h.t > 0) return;
  if (h.job) {
    h.job();
    h.job = null;
    h.t = 0.1;
    return;
  }
  const act = (f: () => void, t = 0.35) => {
    h.job = f;
    h.t = 0.25 + t;
  };
  if (g.nose.phase) {
    if (g.nose.phase === 'hang') {
      if (g.nose.t > 0.6 && !move()) h.t = 0.2;
      else h.t = 1.5;
    }
    return;
  }
  if (g.itch) return act(() => g.itch && click(g, g.itch.i), g.itch.n ? 0 : 0.3);
  if (g.stone) {
    if (g.stone.t >= g.stone.lim - HEAD + 0.05) {
      bell(g);
      h.t = 0.3;
    }
    return;
  }
  if (g.state === 'meet') return act(() => bell(g));
  if (canSneeze(g)) return act(() => nose(g), g.nose.taps ? 0 : 0.3);
  let b = -1;
  for (let i = 1; i < PLOTS.length; i++) if (since[i] > 0.25 && (b < 0 || since[i] > since[b])) b = i;
  if (b > 0) return act(() => click(g, b), 0.3);
}
/** plays one day after another with houses that arrive by the book. Coins are counted, never spent, and floors go by the book */
export function town1(how: Layout, seed: number, book: Buy[], upTo = LAST, each?: (g: Game, e: Ev) => void) {
  const r = dice(seed * 31 + 1),
    out: { day: number; coins: number; folk: number; streets: number }[] = [];
  let g = create(seed);
  g.awake = g.bell = true;
  g.dice = (seed * 104729) | 0;
  const place = (o: Game, k: number, who: Layout, ms: Mark[]) => {
    const spots = PLOTS.flatMap((_, i) => (free(o, i) && !o.houses[i] ? [i] : []));
    let i: number;
    if (!spots.length) {
      // no ground left: it takes the place of the oldest of whatever there is most of, the same one in every town
      const p = o.houses
        .flatMap((h, j) => (h && j < OWN && h.kind !== k ? [{ j, v: count(o, h.kind) * 1e5 - h.kind * 1000 - h.id }] : []))
        .sort((a, b) => b.v - a.v)[0];
      if (count(o, o.houses[p.j]!.kind) < 2) return;
      i = p.j;
    } else i = who === 'random' ? spots[(r() * spots.length) | 0] : bestSpot(o, k, ms);
    put(o, i, k, 1);
  };
  const grow = (o: Game, day: number) => {
    for (const h of o.houses) if (h && h.id < 900) {
      h.floor = Math.min(4, 1 + Math.floor((day - (born[h.id] ?? 1)) / 2));
    }
  };
  const born: Record<number, number> = {};
  const day = (o: Game, d: number, who: Layout) => {
    begin(o, d);
    grow(o, d);
    const buys = book.filter((b) => b.day === d),
      h: Hand = { t: 0.5, job: null },
      since = PLOTS.map(() => 0);
    let n = 0;
    for (let i = 0; i < 60 * 400 && o.state === 'day'; i++) {
      while (n < buys.length && o.dayT >= buys[n].at && !o.nose.phase) {
        born[o.ids + 1] = d;
        place(o, buys[n++].kind, who, who === 'yesterday' ? [] : target(o));
        grow(o, d);
      }
      // on the last day the friends come by the clock here, and nobody wakes her: the day is as long for everyone
      if (d === LAST) {
        o.joinedUp = Math.min(3, o.heads);
        o.ties = Array.from({ length: o.joinedUp }, (_, n) => n);
        if (o.heads < 4 && o.headT > 25) o.headT = 25;
      }
      ringer(o, h, since, () => {
        if (who !== 'thoughtful' || o.moves >= 3) return false;
        const m = bestMove(o, target(o));
        if (m) swap(o, m.i, m.j);
        return !!m;
      });
      step(o);
      if (each && who === how) for (const e of o.ev) each(o, e);
      o.ev.length = 0;
      if (who === 'thoughtful' && !eve && soon(o).length) eve = structuredClone(o);
    }
    out.push({ day: d, coins: o.earned, folk: Math.round(o.folk - o.folk0), streets: o.lanes.length });
    return o;
  };
  let eve: Game | null = null;
  // houses of day 1
  for (const b of book.filter((x) => x.day === 1)) {
    g.day = 2;
    born[g.ids + 1] = 1;
    place(g, b.kind, how, []);
  }
  for (let d = 2; d <= upTo; d++) {
    if (how === 'yesterday') {
      // the thoughtful town as it stood when tomorrow's picture came, with the houses bought after that, and nothing moved since
      const e: Game | null = eve;
      eve = null;
      day(g, d, 'thoughtful');
      out.pop();
      if (e && d > 2) {
        const o: Game = e;
        for (const b of book) if (b.day === d - 1 && b.at > o.dayT) place(o, b.kind, 'yesterday', []);
        day(o, d, 'yesterday');
      }
    } else g = day(g, d, how);
  }
  return out;
}

// ---------------------------------------------------------------- players
export interface Skill {
  /** seconds from seeing to doing, and across the screen */ late: number;
  way: number;
  /** how many houses it moves in one sneeze, and among how many good moves it picks one */ moves: number;
  among: number;
  /** how often it rings the house with the longest way to run, not just any */ eye: number;
  /** how often a stone is headed, a drop caught */ aim: number;
  /** puts houses down where they do good */ plan: boolean;
  /** clicks anything as fast as it can */ mash?: boolean;
  /** tickles whenever it can and lets houses change places without looking */ blind?: boolean;
  /** keeps to three cheap kinds, laid out so that every row is a street */ clump?: boolean;
  /** buys nothing, moves nothing: rings what stands there */ idle?: boolean;
  /** answers an itch and a stone with a sneeze only, or not at all */
  nosey?: boolean;
  /** after a lost day it leaves the town as it is and only rings */ again?: boolean;
  /** somebody who has never seen it: how many houses it looks at in a sneeze, the seconds between two rings, the part of the day's
   *  new thing it catches, and whether the plots tell it what a move brings */
  look?: number;
  pace?: number;
  gets?: number;
  told?: boolean;
}
export const SKILLS: Record<string, Skill> = {
  slow: { late: 0.35, way: 0.6, moves: 1, among: 4, eye: 0.35, aim: 0.6, plan: true },
  newcomer: { late: 0.4, way: 0.65, moves: 1, among: 1, eye: 0, aim: 0.5, plan: false, look: 3, pace: 3, gets: 0.5, told: true },
  /** the same one while the plots only say which street would be new, and not which one breaks */ untold: { late: 0.4, way: 0.65, moves: 1, among: 1, eye: 0, aim: 0.5, plan: false, look: 3, pace: 3, gets: 0.5 },
  casual: { late: 0.25, way: 0.4, moves: 2, among: 3, eye: 0.6, aim: 0.8, plan: true },
  good: { late: 0.2, way: 0.28, moves: 3, among: 1, eye: 0.95, aim: 0.95, plan: true },
  /** never moves a house */ still: { late: 0.25, way: 0.4, moves: 0, among: 3, eye: 0.6, aim: 0.8, plan: true },
  /** nothing but mills, bakeries and tearooms in one dense pattern, and moved like the casual */ clump: { late: 0.25, way: 0.4, moves: 2, among: 3, eye: 0.6, aim: 0.8, plan: true, clump: true },
  /** the same as still, and buys nothing after the second day either */ alone: { late: 0.25, way: 0.4, moves: 0, among: 3, eye: 0.6, aim: 0.8, plan: true, idle: true },
  /** plays like the slow one until it loses a day, then rings the same town again and touches nothing */ again: { late: 0.25, way: 0.4, moves: 1, among: 4, eye: 0.6, aim: 0.8, plan: true, again: true },
  /** buys well, tickles whenever it can, swaps blindly */ blind: { late: 0.25, way: 0.4, moves: 0, among: 3, eye: 0.6, aim: 0.8, plan: true, blind: true },
  /** the laziest answer to his hand and to the stones: never scratches */ nosey: { late: 0.25, way: 0.4, moves: 2, among: 3, eye: 0.6, aim: 0, plan: true, nosey: true },
  /** clicks as fast as it can, puts houses anywhere */ mash: { late: 0.05, way: 0.12, moves: 0, among: 1, eye: 0, aim: 0.5, plan: false, mash: true },
};
export interface Log {
  day: number;
  tries: number;
  won: boolean;
  /** seconds of real time, folk, what they needed, coins taken, in the purse at night */ secs: number;
  folk: number;
  need: number;
  took: number;
  purse: number;
  streets: number;
  moves: number;
  sneezes: number;
  /** beds left free in the evening; the part of the day after which every street was full for the first time (9: never) */ spare: number;
  fullAt: number;
  dead: number;
}
/** one player on the whole road */
export function player(seed: number, sk: Skill, g = create(seed)) {
  const r = dice(seed * 17 + 3);
  let t = 1,
    job: (() => void) | null = null,
    fail = false;
  const act = (f: () => void, way = sk.way) => {
    job = f;
    t = sk.late + way * (0.7 + r() * 0.6);
  };
  const step1 = () => {
    t -= TICK;
    if (t > 0) return;
    if (job) {
      job();
      job = null;
      t = sk.mash ? 0.02 : 0.08;
      return;
    }
    think();
  };
  function shop() {
    const o = offers(g);
    if (g.coins >= price(g) && o.length && !fail) return act(() => buyUp(g, o[(r() * o.length) | 0].id), 1.2);
    act(() => go(g), 2);
  }
  function buy(): boolean {
    if ((sk.idle && g.day > 2) || (sk.again && g.tries > 1)) return false;
    const s = shelf(g).filter((k) => cost(g, k) <= g.coins && (!sk.clump || k < 3));
    if (sk.clump && s.length) {
      const c = PLOTS.flatMap((p, i) => {
        const k = (((p.q - p.r) % 3) + 3) % 3;
        return i < OWN && free(g, i) && s.includes(k) && g.houses[i]?.kind !== k && !g.houses[i] ? [{ i, k }] : [];
      })[0];
      if (!c) return PLOTS.some((_, i) => free(g, i) && !g.houses[i]) ? false : taller();
      act(() => {
        pick(g, c.k);
        build(g, c.i, c.k);
      }, sk.way * 2);
      return true;
    }
    if (!s.length) return false;
    const spots = PLOTS.flatMap((_, i) => (free(g, i) && !g.houses[i] ? [i] : []));
    if (!g.bell && built(g) >= 5) return false;
    if (spots.length) {
      // the dearest it can pay; the newest first, but some of each
      const k = [...s].sort((a, b) => count(g, a) - count(g, b) || b - a)[0];
      const i = sk.plan && !fail ? bestSpot(g, k, target(g), sk.among, r) : spots[(r() * spots.length) | 0];
      act(() => {
        pick(g, k);
        build(g, i);
      }, sk.way * 2);
      return true;
    }
    // full: something it has few of, in the place of something it has plenty of
    const top = shelf(g).filter((k) => count(g, k) < 2 && cost(g, k) <= g.coins);
    if (!top.length) return taller();
    const k = top.sort((a, b) => count(g, a) - count(g, b) || b - a)[0],
      old = g.houses.flatMap((h, i) => (h && i < OWN && h.kind !== k && count(g, h.kind) > count(g, k) + 1 ? [i] : []));
    if (!old.length) return taller();
    let i = old[(r() * old.length) | 0];
    if (sk.plan) {
      const ms = target(g);
      i = old
        .map((o) => {
          const q = town(g);
          q[o] = k;
          return { o, v: good(g, q, floors(g), ms) };
        })
        .sort((x, y) => y.v - x.v)[0].o;
    }
    act(() => {
      pick(g, k);
      build(g, i, k);
    }, sk.way * 2);
    return true;
  }
  /** money left: one more floor, where it makes most beds for the coins */
  function taller(): boolean {
    const s = shelf(g),
      c = g.houses.flatMap((h, i) => {
        const p = storey(g, i);
        return h && p && p <= g.coins && s.includes(h.kind) ? [{ i, k: h.kind, v: ifTaller(g, i) / p }] : [];
      });
    if (!c.length) return false;
    const { i, k, v } = sk.plan ? c.sort((a, b) => b.v - a.v)[0] : c[(r() * c.length) | 0];
    if (sk.plan && !v) return false;
    act(() => {
      pick(g, k);
      build(g, i, k);
    }, sk.way * 2);
    return true;
  }
  /** takes three houses in turn and lets go of the first that is good for something */
  function peek(): boolean {
    // the very first time the game shows one house and one plot
    const m = firstFly(g) && !g.moves ? showMe(g) : null;
    if (m) {
      act(() => flying(g) && swap(g, m.i, m.j), sk.way * 4);
      return true;
    }
    const own = g.houses.flatMap((h, i) => (h && i > 0 && i < OWN ? [i] : [])),
      some: number[] = [];
    // after a lost day a few houses glow, and it takes one of those
    const b = sk.told && g.tries > 1 ? bests(g).flatMap((o) => (o && o.n > 0 ? [o] : [])).sort((x, y) => y.n - x.n).slice(0, 4).map((o) => o.i) : [];
    while (some.length < Math.min(sk.look!, own.length)) {
      const from = b.length > some.length ? b.filter((i) => !some.includes(i)) : own.filter((i) => !some.includes(i));
      some.push(from[(r() * from.length) | 0]);
    }
    for (let n = 0; n < some.length; n++) {
      const i = some[n],
        to = PLOTS.flatMap((_, j) => (canSwap(g, i, j) ? [j] : []));
      let j = -1;
      if (sk.told) {
        const v = to.map((q) => netMove(g, i, q).n),
          m = Math.max(...v);
        if (m > 0) j = to[v.indexOf(m)];
      } else {
        // it drags the house about: every other plot on the way, until one shines
        const s = to.filter((q) => r() < 0.5 && golden(ifMoved(g, i, q)));
        if (s.length) j = s[(r() * s.length) | 0];
      }
      if (j < 0) continue;
      act(() => flying(g) && swap(g, i, j), sk.way * (n + 2));
      return true;
    }
    return false;
  }
  /** what it can pay, wherever a plot shines */
  function stroll(): boolean {
    const s = shelf(g).filter((k) => cost(g, k) <= g.coins);
    if (!s.length || (!g.bell && built(g) >= 3)) return false;
    const k = s[(r() * s.length) | 0],
      spots = PLOTS.flatMap((_, i) => (free(g, i) && !g.houses[i] ? [i] : []));
    let i: number;
    if (spots.length) {
      const v = spots.map((q) => (sk.told ? netCard(g, q, k).n : golden(ifBuilt(g, q, k)) ? 1 : 0)),
        m = Math.max(...v),
        c = spots.filter((_, q) => v[q] === m);
      i = c[(r() * c.length) | 0];
    } else {
      const c = g.houses.flatMap((h, q) => (h && h.kind === k && storey(g, q) && storey(g, q) <= g.coins && ifTaller(g, q) ? [q] : []));
      if (!c.length) return false;
      i = c[(r() * c.length) | 0];
    }
    act(() => {
      pick(g, k);
      build(g, i, k);
    }, sk.way * 3);
    return true;
  }
  let rang = -9,
    peeked = -1,
    asked = 0,
    missed = false;
  const again = (f: () => void) => {
    job = f;
    t = 0.25;
  };
  /** the newcomer between two things that shout: rings the house with most streets every few seconds, and buys now and then */
  function dawdle() {
    if ((g.bell || built(g) < 3) && r() < 0.35 && stroll()) return;
    if (g.time - rang < sk.pace!) return void (t = 0.25);
    let b = -1,
      bn = 0;
    for (let i = 1; i < PLOTS.length; i++) {
      const c = chain(g, i),
        n = c.at.length ? c.through.length + 0.1 + r() * 0.5 : 0;
      if (n > bn) {
        bn = n;
        b = i;
      }
    }
    if (b < 0) return void (t = 0.3);
    rang = g.time;
    act(() => click(g, b));
  }
  function think() {
    if (g.state === 'night') return g.stateT > 2 ? shop() : undefined;
    if (g.state === 'wake' || g.state === 'end') return;
    if (g.state === 'meet') return g.won === null ? act(() => bell(g)) : undefined;
    const n = g.nose;
    if (n.phase) {
      if (n.phase === 'hang') {
        if (sk.look) {
          if (n.t < 1 || g.moves >= sk.moves || peeked === g.sneezes) return void (t = 0.2);
          peeked = g.sneezes;
          if (!peek()) t = 0.2;
          return;
        }
        // first a look at everything, then one house after another
        if (sk.blind && n.t > 0.5) {
          const from = g.houses.flatMap((h, i) => (h && i > 0 && i < OWN ? [i] : [])),
            to = PLOTS.flatMap((_, i) => (free(g, i) ? [i] : [])),
            i = from[(r() * from.length) | 0],
            j = to[(r() * to.length) | 0];
          return act(() => flying(g) && swap(g, i, j), sk.way * 3);
        }
        if (g.moves < sk.moves && n.t > 0.8 && !(sk.again && g.tries > 1)) {
          const m = (sk.plan && g.day === LAST && bridgeMove(g)) || bestMove(g, target(g), 1.03, sk.among, r);
          if (m) return act(() => flying(g) && swap(g, m.i, m.j), sk.way * 3 + 0.5);
        }
        t = 0.2;
      }
      return;
    }
    if (sk.look) {
      // half of what the day throws at it goes by
      if (g.itch && asked !== g.itches) {
        asked = g.itches;
        missed = r() >= sk.gets!;
      }
      if (g.itch && missed) return void (t = 0.4);
      // a second and a third click on the same thing come quickly, by anybody's hand
      const h = g.itch?.n ? g.itch.i : g.itch ? -1 : g.houses.findIndex((o) => o && o.down > 0 && o.down < 3);
      if (h > 0) return again(() => click(g, h));
      if (!g.itch && n.taps && canSneeze(g)) return again(() => nose(g));
    }
    if (g.itch && sk.nosey && canSneeze(g)) return act(() => nose(g), n.taps ? 0.05 : sk.way);
    if (g.itch && !sk.nosey) {
      const i = g.itch.i;
      return act(() => click(g, i), g.itch.n ? 0.02 : sk.way);
    }
    // it goes on ringing until the shadow is close
    if (g.stone && g.stone.t > g.stone.lim - HEAD - 0.4 && !sk.mash) {
      const s = g.stone;
      if (sk.nosey && canSneeze(g)) return act(() => nose(g), 0.05);
      if (s.t >= s.lim - HEAD + 0.12) {
        if (r() < sk.aim) bell(g);
        t = 0.7;
      }
      return;
    }
    if (hush(g)) return g.headT <= 0 ? act(() => bell(g)) : undefined;
    if (g.drops.length && r() < (g.day === 5 ? 1 : 0.6) * sk.aim) {
      const d = g.drops.find((o) => o.life - o.t > sk.late + sk.way && o.t > 0);
      // at night one sweep of the hand takes some that drift side by side
      if (d && g.day === 5)
        return act(() => {
          const near = g.drops.filter((o) => o.t > 0 && Math.hypot(o.x - d.x, o.z - d.z) < 7).slice(0, 2 + Math.round(4 * sk.eye));
          for (const o of near) grab(g, o.id);
        });
      if (d) return act(() => grab(g, d.id));
    }
    if (!g.bell && built(g) >= 3 && g.coins >= BELL) return act(() => bell(g));
    if (g.bell && !g.awake) return act(() => bell(g));
    const down = g.houses.findIndex((h) => h?.down);
    if (down > 0) return act(() => click(g, down), sk.way * 0.5);
    if (canSneeze(g) && !sk.mash) return act(() => nose(g), n.taps ? 0.05 : sk.way);
    if (sk.look) return dawdle();
    if ((g.bell || built(g) < 3 || g.coins > cost(g, shelf(g)[0]) * 2.2) && buy()) return;
    // a street with all its lanterns lit: those with free beds first, and with a good eye the house that fills most of them
    const list: { i: number; n: number }[] = [];
    for (let i = 1; i < PLOTS.length; i++) {
      const c = chain(g, i);
      if (!c.at.length) continue;
      // at night it keeps its hands off the loud ones once he stirs
      if (g.day === 5 && g.noise > 0.55 && c.at.some((j) => KINDS[g.houses[j]!.kind].loud > 0)) continue;
      list.push({ i, n: c.through.reduce((v, l) => v + freeBeds(g, l), 0) + c.through.length * 0.1 });
    }
    // it cannot read lanterns well: now and then a click goes to one that is still dark
    if (sk.mash) {
      const all = g.houses.flatMap((h, i) => (h && i < OWN ? [i] : []));
      return act(() => click(g, all[(r() * all.length) | 0]));
    }
    if (!list.length) {
      t = 0.15;
      return;
    }
    // nothing but full streets lit: most of the time it leaves alone what a street with a bed free is waiting for
    if (list.every((o) => o.n < 1) && r() < sk.eye) {
      const wait = new Set(g.lanes.filter((l) => freeBeds(g, l) > 0).flatMap((l) => l.at));
      for (let q = list.length - 1; q >= 0; q--) if (chain(g, list[q].i).at.some((j) => wait.has(j))) list.splice(q, 1);
      if (!list.length) {
        t = 0.15;
        return;
      }
    }
    const best = Math.max(...list.map((o) => o.n)),
      from = r() < sk.eye ? list.filter((o) => o.n === best) : list,
      i = from[(r() * from.length) | 0].i;
    act(() => click(g, i));
  }
  return { g, step: step1 };
}
/** the whole road, days that were lost played again. Stops after `cap` tries at one day */
export function road(seed: number, sk: Skill, o: { upTo?: number; cap?: number; book?: Buy[]; g?: Game; each?: (g: Game) => void } = {}) {
  const p = player(seed, sk, o.g),
    g = p.g,
    logs: Log[] = [];
  let from = g.time,
    first = true;
  for (let n = 0; n < 60 * 7200; n++) {
    p.step();
    step(g);
    o.each?.(g);
    for (const e of g.ev) {
      if (e.type === 'build' && o.book) o.book.push({ day: g.day, at: g.dayT, kind: e.k });
      if (e.type === 'walk' || e.type === 'night' || e.type === 'last') {
        const d = e.type === 'walk' ? 1 : g.day;
        logs.push({
          day: d,
          tries: d === 1 ? 1 : g.tries,
          won: e.type !== 'night' || !!g.won,
          secs: Math.round(g.time - from),
          folk: crowd(g),
          need: d === g.day ? goal(g) : DAYS[d].folk,
          took: g.earned,
          purse: g.coins,
          streets: g.lanes.length,
          moves: g.stats.swaps,
          sneezes: g.sneezes,
          spare: spare(g),
          fullAt: g.fullAt < 0 ? 9 : g.fullAt / Math.max(1, DAYS[d].len),
          dead: g.stats.dead[d] ?? 0,
        });
        if (e.type === 'last') return { logs, g };
        if (g.won && g.day >= (o.upTo ?? LAST)) first = false;
        if (!g.won && e.type === 'night' && g.tries >= (o.cap ?? 6)) first = false;
      }
      if (e.type === 'dawn' || e.type === 'walk') from = g.time;
    }
    g.ev.length = 0;
    if (!first) break;
  }
  return { logs, g };
}
export { lanes, marks };
