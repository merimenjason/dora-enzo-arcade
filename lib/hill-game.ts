// A Nice Quiet Hill: the rules. Sixty ticks a second, seeded, no picture. A click rings a house, and the ring runs through every
// street that house belongs to. Houses are built on free ground at any time, but they can only change places while he sneezes.
import { BELL_PLOT, KINDS, OWN, PLOTS, has, type Lane } from './hill-town.js';
import { BELL, DAYS, LAST, PRICE, UPS, type Up } from './hill-days.js';
import { STEP, TICK, own, relay, type By, type Game } from './hill-state.js';
import {
  AGAIN,
  HANG,
  HEAD,
  NOSE,
  SECOND,
  beaten,
  built,
  calm,
  chain,
  cost,
  count,
  crowd,
  allFull,
  hurry,
  lit,
  freeBeds,
  over,
  dusk,
  extra,
  fillS,
  goal,
  flying,
  free,
  frozen,
  crosses,
  hush,
  live,
  loose,
  luck,
  looks,
  mean,
  open,
  presents,
  reachable,
  ringing,
  ready,
  ripe,
  rung,
  shelf,
  storey,
  stuck,
  today,
  useful,
} from './hill-now.js';
import { openBeds } from './hill-beds.js';
import { called, ev, grow, join, pay, pop, put, run } from './hill-ring.js';
import { hot, sneeze } from './hill-sneeze.js';
import { arrive, between, flat, habits, look } from './hill-habits.js';
export { TICK, STEP, create, town, type Game } from './hill-state.js';
export * from './hill-now.js';
export { put } from './hill-ring.js';
export { hold, nose, swap, hot } from './hill-sneeze.js';
export { dropAt } from './hill-habits.js';

// ---------------------------------------------------------------- the hand
export function pick(g: Game, k: number) {
  if (!shelf(g).includes(k)) return;
  g.sel = k;
  ev(g, 'pick', { k });
}
/** a house on free ground, another one in the place of one that stands there, or one more floor on one of the same kind */
export function build(g: Game, i: number, k = g.sel): boolean {
  if (!live(g) || g.state === 'wake' || g.nose.phase || hush(g)) return false;
  if (!free(g, i) || !shelf(g).includes(k)) return false;
  const old = g.houses[i],
    up = old?.kind === k,
    c = up ? storey(g, i) : cost(g, k);
  if (!c) return false;
  if (g.coins < c) {
    ev(g, 'poor', { i, k, short: c - g.coins });
    return false;
  }
  g.coins -= c;
  if (up) {
    ev(g, 'storey', { i });
    grow(g, i);
    return true;
  }
  put(g, i, k);
  g.stats.builds++;
  // the first three come to hand by themselves
  if (!g.awake && built(g) < 3) {
    const n = shelf(g).find((q) => !count(g, q));
    if (n !== undefined) pick(g, n);
  }
  return true;
}
/** the bell stands on the crown: buy it, ring it, and see */
export function bell(g: Game, by: 'you' | 'enzo' = 'you') {
  if (!live(g) || g.state === 'wake' || flying(g)) return;
  if (!g.bell) {
    if (built(g) < 3) return ev(g, 'kept');
    if (g.coins < BELL) {
      ev(g, 'poor', { bell: true, short: BELL - g.coins });
      return;
    }
    g.coins -= BELL;
    g.bell = true;
    ev(g, 'bellset');
    return;
  }
  if (g.time < g.bellT) return;
  g.bellT = g.time + 0.45;
  ev(g, 'bong', { wake: !g.awake, last: hush(g), by });
  if (!g.awake) {
    g.awake = true;
    g.state = 'wake';
    g.stateT = 0;
    return;
  }
  if (g.state === 'meet' && g.won === null && g.stateT > 0.8) {
    // the bell never costs a day, nor a present: as long as those who are missing can still come it only says how many
    const w = waits(g);
    return w ? ev(g, 'stay', { more: w.more }) : greet(g);
  }
  if (g.state !== 'day') return;
  // the last ring of all runs through every street, from head to head
  if (hush(g)) {
    if (g.headT > 0) return;
    g.pops = [];
    g.calls = [];
    for (const h of g.houses) if (h) Object.assign(h, { fill: 1, shut: 0, down: 0 });
    const c = lastRing(g);
    ev(g, 'last', { n: run(g, c, 'you', 0.3, LASTBEAT), at: c.at, heads: g.heads, by });
    // the road is done: from now on he goes wherever one likes
    Object.assign(g, { state: 'end', stateT: 0, won: true, free: true });
    return;
  }
  if (g.day === 5) g.noise = Math.min(0.95, g.noise + 0.4);
  const s = g.stone;
  if (!s) return;
  if (s.t < s.lim - HEAD) {
    ev(g, 'early', { wait: s.lim - HEAD - s.t });
    return;
  }
  g.stone = null;
  g.hits++;
  const n = pay(g, mean(g) * (s.big ? 30 : 10)),
    f = s.big ? BONK * 3 : BONK;
  ev(g, 'header', { i: s.i, n, folk: f, big: !!s.big });
  // it bounces off his own head, and some of his folk think twice about living there
  join(g, f, -1);
}
/** folk who come over with every stone that is headed back */
export const BONK = 6;
/** the last ring takes its time */
export const LASTBEAT = 0.13;
/** from the bell over the crown and out to every friend, whatever the streets are like by then */
export function lastRing(g: Game) {
  const at: number[] = [];
  const c = chain(g, g.lanes[0]?.at[0] ?? 1);
  for (const j of [...c.at, ...g.houses.keys()]) if (g.houses[j] && !at.includes(j)) at.push(j);
  return { at, through: g.lanes };
}
/** the part of the other town that moves in with him */
export const COME = 0.25;
function greet(g: Game) {
  const d = DAYS[g.day];
  g.tally = crowd(g);
  g.won = beaten(g);
  g.greetT = g.stateT;
  if (g.won) {
    g.joined = Math.round(d.folk * COME);
    ev(g, 'join', { n: g.joined });
  } else ev(g, 'shrug', { short: d.folk - crowd(g) });
}
/** a click on a house rings it. That is all a click on a house ever does, but for the one that itches or lies flat */
export function click(g: Game, i: number, by: By = 'you') {
  if (!live(g) || g.state === 'wake') return;
  if (by === 'you') g.stats.clicks++;
  if (i === BELL_PLOT) return bell(g);
  const h = g.houses[i];
  if (g.itch && by === 'you' && i === g.itch.i) return scratch(g);
  if (!h) {
    if (by === 'you') build(g, i);
    return;
  }
  if (flying(g)) return hot(g, i);
  if (h.down) {
    h.down--;
    if (!h.down) h.fill = 1;
    ev(g, 'mend', { i, left: h.down });
    return;
  }
  if (!open(g, i)) {
    ev(g, 'thunk', { i });
    return;
  }
  const c = chain(g, i),
    n = run(g, c, by);
  if (!n) {
    // nothing is spent: the lantern that is still dark swings, and says whose it is
    if (by !== 'you' || g.pops.some((q) => q.i === i)) return;
    // somebody was quicker by a moment: that is an answer, not a mistake
    if (g.time - g.quick.t < QUICK && g.quick.at.includes(i)) return void ev(g, 'quick', { i, by: g.quick.by });
    ev(g, 'dark', { i, at: c.dark });
    return;
  }
  if (by !== 'you') return;
  g.nose.v = Math.min(ripe(g), g.nose.v + 0.08);
  g.longest = Math.max(g.longest, c.through.length);
  ev(g, 'ring', { i, n, lanes: c.through.length });
}
/** seconds from one friend tied to the next one coming alongside */
const NEXT = 1.2;
/** on the last day: a street that hangs over a bridge ties the friend over there. It does not have to ring for it, and it does not
 *  matter how it came to be; only the friend has to stand there already, and the houses on the ground */
const HOLDS = 0.5,
  ALONG = 3.6;
function hangs(g: Game, dt: number) {
  const l = g.dayT - g.cameT < ALONG ? undefined : g.lanes.find((o) => loose(g).some((n) => crosses(n, [o])));
  g.tieT = l ? g.tieT + dt : 0;
  if (l && g.tieT > HOLDS) tie(g, l);
}
function tie(g: Game, l: Lane) {
  if (g.state !== 'day') return;
  const n = loose(g).find((m) => crosses(m, [l]));
  if (n === undefined) return;
  g.ties.push(n);
  g.joinedUp = g.ties.length;
  ev(g, 'tied', { n });
  join(g, 60, -1);
  // the next one is there at once, if he is not here already
  if (g.heads < 4) g.headT = Math.min(g.headT > 0 ? g.headT : 9, NEXT);
  else if (g.joinedUp > 3) g.headT = 2.5;
  if (hush(g)) ev(g, 'hush');
}
function scratch(g: Game) {
  const t = g.itch!;
  t.n++;
  ev(g, 'scratch', { i: t.i, n: t.n, need: t.need });
  if (t.n < t.need) return;
  g.itch = null;
  g.thump = 3;
  g.thumpT = 0.35;
  // in the pepper wood a good scratch leaves his nose tickling: the next sneeze is there at once
  if (g.day === 4) g.nose.v = ripe(g);
  ev(g, 'bliss', { i: t.i });
}
export function grab(g: Game, id: number) {
  const d = g.drops.find((o) => o.id === id);
  if (!d || !live(g)) return;
  g.stats.clicks++;
  g.drops = g.drops.filter((o) => o !== d);
  if (d.kind === 'dream') {
    // one sweep of the hand catches many: every fifth is a sweet one
    g.dreams++;
    g.sweep = g.time - g.sweepT < 1.2 ? g.sweep + 1 : 1;
    g.sweepT = g.time;
    const sweet = g.sweep % 5 === 0;
    ev(g, 'grab', { d, n: 0, sweep: g.sweep, sweet });
    // whoever dreamt it tells a friend
    join(g, sweet ? 3 : 1, -1);
  } else ev(g, 'grab', { d, n: pay(g, d.val) });
}

// ---------------------------------------------------------------- the night
/** how much of it the town had this morning */
const had = (g: Game, u: Up) => g.ups[u.id] - (g.got.includes(u.id) ? 1 : 0);
const left = (g: Game) => UPS.filter((u) => u.from <= Math.max(g.day, g.far) && had(g, u) < u.max);
/** the shelf of tonight: one that the town has none of yet comes first, the newest before all; the others take turns */
function row(g: Game) {
  const a = left(g),
    n = a.filter((u) => !had(g, u)).sort((p, q) => q.from - p.from)[0] ?? a[g.day % Math.max(1, a.length)],
    o = a.filter((u) => u !== n);
  return n ? [n, ...o.map((_, i) => o[(i + g.day * 2) % o.length])] : [];
}
/** is there something else to look at, and are there two presents to be had: nothing is promised that will not come */
export const others = (g: Game) => !g.home && left(g).length > 3;
export const twoLeft = (g: Game) => !g.home && left(g).length > 1;
/** the three things on the shelf tonight, also those that have been taken. A second look shows others; an old day walked once more
 *  has none */
export function wares(g: Game): Up[] {
  if (g.home) return [];
  const a = row(g);
  return a.length <= 3 || !g.looked ? a.slice(0, 3) : [...a.slice(3), ...a].slice(0, 3);
}
/** those that can still be taken */
export const offers = (g: Game) => wares(g).filter((u) => !g.got.includes(u.id));
/** what the next one of it changes, in numbers: from, to */
export function brings(g: Game, u: Up): string {
  const n = had(g, u),
    s = (v: number) => String(+v.toFixed(1)),
    two = (f: (k: number) => number) => `${s(f(n))} to ${s(f(n + 1))}`;
  switch (u.id) {
    case 'sneeze': return `Houses hang in the air longer: ${two((k) => HANG + 2 * k)} seconds`;
    case 'rope': return n ? `One click also rings ${n + 1} lit streets next to it` : 'One click also rings a lit street next to it';
    case 'enzo': return `Enzo rings a street sooner: every ${two((k) => 3.4 / (1 + 0.6 * k))} seconds`;
    case 'pepper': return `The next sneeze is ready sooner: ${two((k) => NOSE - 3 * k)} seconds`;
    case 'broom': return `Shut houses open again sooner: ${two((k) => 6 * (1 - 0.3 * k))} seconds`;
    case 'floor': return `Floors cost less: 100 coins become ${n ? 50 : 75}`;
    default: return `Lanterns are lit again sooner: ${two((k) => fillS(g, k))} seconds`;
  }
}
/** the step it would be, or has just become */
export const level = (g: Game, u: Up) => had(g, u) + 1;
export const canLook = (g: Game) => g.state === 'night' && looks(g) > 0 && others(g) && !g.got.length;
export function lookAgain(g: Game) {
  if (!canLook(g)) return false;
  g.looked++;
  ev(g, 'look2');
  return true;
}
/** what a few folk more would bring tonight: one answer for the bar, the words and the evening */
export function lure(g: Game): { more: number; what: string } | null {
  const x = extra(g);
  if (x < AGAIN && others(g)) return { more: AGAIN - x, what: 'other presents' };
  return x < SECOND && twoLeft(g) ? { more: SECOND - x, what: 'two presents' } : null;
}
/** so long after a ring a click on the same street was meant for that ring */
const QUICK = 1.2;
/** in the evening he waits for folk who are on their way: so many seconds at most */
export const WAIT = 15;
/** how many are still missing, for what, and how long he waits for them; null: nothing to wait for, the bell may ring. Only as
 *  many as there are beds for are worth waiting for */
export function waits(g: Game): { more: number; secs: number; what: string } | null {
  if (g.state !== 'meet' || g.won !== null || g.stateT > WAIT) return null;
  const n = goal(g) - crowd(g),
    w = n > 0 ? { more: n, what: '' } : lure(g);
  return w && w.more <= reachable(g) ? { ...w, secs: Math.ceil(WAIT - g.stateT) } : null;
}
/** how many of them may be taken for nothing: never more than there are */
export const tonight = (g: Game) => (g.home ? 0 : Math.min(extra(g) >= SECOND ? 2 : 1, wares(g).length));
/** the first one is a present, after a good day the first two; what the next one costs is known all day */
export const dear = (g: Game, n = 0) => Math.round((PRICE[Math.min(9, g.day)] || PRICE[9]) * (1 + 0.6 * n));
export const price = (g: Game) => (g.bought < presents(g) ? 0 : dear(g, g.bought - presents(g)));
export function buyUp(g: Game, id: string) {
  const u = offers(g).find((o) => o.id === id);
  if (g.state !== 'night' || !u) return false;
  if (g.coins < price(g)) {
    ev(g, 'poor', { up: id, short: price(g) - g.coins });
    return false;
  }
  const free = !price(g);
  g.coins -= price(g);
  g.ups[u.id]++;
  g.got.push(u.id);
  g.bought++;
  ev(g, 'up', { id, free });
  return true;
}
/** the part of a lost day's folk (or dreams) that stays */
export const STAY = 0.25;
/** on to the next day, or the same one again */
export function go(g: Game, day?: number) {
  if (g.state !== 'night') return;
  if (homeward(g)) return;
  const next = g.free && day ? day : g.won ? Math.min(LAST, g.day + 1) : g.day;
  g.tries = next === g.day ? g.tries + 1 : 1;
  const morning = g.folk0,
    stay = Math.floor(crowd(g) * STAY);
  begin(g, next, next === LAST && g.tries > 1);
  // a lost day is begun again with a quarter of what was there in the evening. Coins, houses and floors stay too; but the
  // streets have stood there before, so the town needs a change to win
  if (g.tries > 1 && !g.free && next < LAST) {
    g.folk0 = morning;
    g.folk = morning + stay;
  }
  ev(g, 'dawn', { day: next });
}
/** from an old day walked once more back to the road */
export function homeward(g: Game) {
  if (!g.home) return false;
  const to = g.home;
  g.home = 0;
  // a day that was lost before is still a day that was lost before
  g.tries = g.homeTries;
  begin(g, to);
  ev(g, 'dawn', { day: to });
  return true;
}
/** a day that lies behind him, once more, with the town as it is; afterwards the road goes on where it was left */
export function visit(g: Game, day: number) {
  if (!g.awake || day < 2 || day >= LAST || (day >= g.far && !g.free)) return false;
  const to = g.home || (g.state === 'night' && g.won ? Math.min(LAST, g.day + 1) : g.day);
  if (!g.home) g.homeTries = to === g.day ? g.tries + (g.state === 'night' ? 1 : 0) : 1;
  g.tries = 1;
  begin(g, day);
  g.home = to;
  ev(g, 'dawn', { day });
  return true;
}
/** when the road is done: along any day of it, with the town as it is */
export function stroll(g: Game, day: number) {
  if (!g.free || day < 2 || day > LAST || !['end', 'night'].includes(g.state)) return false;
  if (g.state === 'end') g.best[LAST] = Math.max(g.best[LAST] ?? 0, crowd(g));
  Object.assign(g, { tries: 1, home: 0 });
  g.pops = [];
  g.calls = [];
  begin(g, day);
  ev(g, 'dawn', { day });
  return true;
}
/** a new morning. On the last day the friends who are there stay there if it has to be begun again */
export function begin(g: Game, day: number, stay = false) {
  const n = stay ? g.heads : 0,
    ties = stay ? g.ties.slice() : [];
  Object.assign(g, {
    day,
    state: 'day',
    stateT: 0,
    dayT: 0,
    part: 0,
    won: null,
    joined: 0,
    bought: 0,
    earned: 0,
    folk0: g.folk,
    beds: {},
    full: 0,
    dull: 0,
    fullAt: -1,
    sneezes: 0,
    opened: 0,
    flats: 0,
    tens: -1,
    looked: 0,
    got: [],
    far: Math.max(g.far, day),
    drops: [],
    dropT: day === 5 ? 3 : 2,
    pops: [],
    calls: [],
    held: null,
    itch: null,
    itches: 0,
    thump: 0,
    stone: null,
    stoneT: 5,
    hits: 0,
    surge: 4,
    surges: 0,
    tide: 0,
    noise: 0,
    grump: 0,
    sweep: 0,
    sweepT: -9,
    seen: [],
    dreams: 0,
    looks: [],
    heads: n,
    joinedUp: ties.length,
    ties,
    cameT: 0,
    tieT: 0,
    headT: day === LAST && n < 4 ? 3 : 0,
    // after a lost day the town stands as the evening left it, so he can sneeze at once
    nose: { v: day === 2 ? 8 : ripe(g) * (g.tries > 1 || day === 6 ? 1 : 0.5), taps: 0, phase: '', t: 0, at: -9 },
  } satisfies Partial<Game>);
  if (!shelf(g).includes(g.sel)) g.sel = shelf(g)[0];
  g.houses.forEach((h, i) => {
    if (h) Object.assign(h, { fill: 1, shut: 0, down: 0, hot: false });
    if (i >= OWN + 3 * n) g.houses[i] = null;
  });
  relay(g);
  // on the first walk nothing counts as old yet
  // and when a day is walked again its good plots have had their guests: one bed a house, and that is all
  openBeds(g, g.tries > 1 ? [] : today(g), day > 2 || g.tries > 1);
  if (day === 9) for (let k = 0; k < 2; k++) arrive(g);
}

// ---------------------------------------------------------------- time goes on
export function step(g: Game) {
  const dt = TICK,
    air = flying(g);
  g.time += dt;
  g.stateT += dt;
  if (g.grump > 0) g.grump -= dt;
  if (!air) houses(g, dt);
  if (g.state === 'wake') wake(g, dt);
  if (g.state === 'day' && g.awake) walk(g, dt, air);
  for (const d of g.drops) d.t += dt;
  if (g.drops.length) g.drops = g.drops.filter((d) => d.t < d.life);
  troubles(g, dt);
  sneeze(g, dt);
  if (g.state === 'meet') evening(g, dt);
  if ((g.state === 'day' || g.state === 'meet') && built(g) > 2 && !g.nose.phase) enzo(g, dt);
  if (live(g) && g.state !== 'wake') idle(g, dt);
}
function houses(g: Game, dt: number) {
  const each = fillS(g);
  if (live(g))
    g.houses.forEach((h, i) => {
      if (!h || h.down) return;
      if (h.shut > 0) {
        h.shut -= dt;
        if (h.shut > 0) return;
        h.shut = 0;
        h.fill = Math.max(h.fill, 0.5);
        ev(g, 'reopen', { i });
        return;
      }
      if (frozen(g, i) || h.fill >= 1) return;
      h.fill += (dt / each) * (has(g.lanes, i, 'quick') ? 1.35 : 1);
      if (h.fill < 1) return;
      h.fill = 1;
      ev(g, 'full', { i });
    });
  const now = g.pops.filter((p) => p.at <= g.time);
  g.pops = g.pops.filter((p) => p.at > g.time);
  for (const p of now) pop(g, p.i, p.link, p.by, p.of, p.half);
  const c = g.calls.filter((p) => p.at <= g.time);
  g.calls = g.calls.filter((p) => p.at > g.time);
  for (const p of c) called(g, p.lane, p.by);
}
/** so many seconds the great bell waits for the hand */
const LONGED = 10;
/** he walks. While the houses fly the day stands still, and so it does when only the last ring is missing */
function walk(g: Game, dt: number, air: boolean) {
  // the last ring of all: where nobody comes to it Enzo does it. He has waited for this since the first day
  if (hush(g) && (g.headT -= dt) < -LONGED) return bell(g, 'enzo');
  if (g.day === LAST && !g.nose.phase) hangs(g, dt);
  if (!air) {
    g.stepT += dt;
    if (g.stepT >= STEP) {
      g.stepT -= STEP;
      g.steps++;
      ev(g, 'step', { foot: g.steps % 2 });
    }
  }
  const n = g.nose;
  if (n.phase || hush(g)) return;
  const was = n.v,
    d0 = dusk(g),
    o0 = over(g);
  g.dayT += dt;
  // nothing left to ring: it tickles him faster
  const none = allFull(g);
  if (none && g.fullAt < 0) {
    g.fullAt = g.dayT;
    ev(g, 'allfull');
  }
  if (none && g.nose.v < ripe(g) + 1) g.full += dt;
  if (g.lanes.some((l) => freeBeds(g, l) > 0 && l.at.some((i) => !open(g, i)))) g.dull += dt;
  n.v = Math.min(ripe(g), n.v + dt * (stuck(g) ? hurry(g) : 1));
  if (!d0 && dusk(g)) {
    if (g.day < LAST) ev(g, 'sign', { day: g.day + 1 });
  }
  if (!o0 && over(g)) {
    // the danger is past: every house opens, and what is on the plots now is tomorrow's
    for (const h of g.houses) if (h) h.shut = 0;
    n.v = ripe(g);
    ev(g, 'over');
  }
  if (was < ripe(g) && n.v >= ripe(g)) ev(g, 'nose');
  habits(g, dt);
  passed(g);
  if (g.dayT < DAYS[g.day].len || !calm(g)) return;
  if (g.day === 8) look(g, 2);
  g.stateT = 0;
  g.won = null;
  g.drops = [];
  if (g.day === LAST) {
    g.state = 'night';
    g.won = false;
    ev(g, 'night', { won: false });
  } else {
    g.state = 'meet';
    ev(g, 'meet');
  }
}
/** more folk than the visitor has: every ten beyond that bring something at once */
function passed(g: Game) {
  while (DAYS[g.day].folk && beaten(g) && extra(g) >= rung(g.tens + 1)) {
    g.tens++;
    ev(g, 'tens', { n: g.tens, more: rung(g.tens), coins: g.tens ? pay(g, DAYS[g.day].gift / 6) : 0 });
  }
}
/** an itch that is not scratched, a drumming foot, a stone in the air. All of it waits while he sneezes */
function troubles(g: Game, dt: number) {
  if (g.nose.phase) return;
  const it = g.itch;
  if (it && (it.t += dt) > it.lim) {
    g.itch = null;
    // on the first walk a miss costs nothing: his hand comes down beside the house
    // later it is the whole hand, and it is as wide as a street
    const wide = g.day === 2 ? [] : g.day === 3 ? [it.i] : [it.i, ...PLOTS[it.i].near.filter((j) => own(j) && g.houses[j]).slice(0, 3)];
    ev(g, 'slam', { i: it.i, hit: wide.flatMap((j) => flat(g, j)) });
  }
  if (g.thump && (g.thumpT -= dt) <= 0) {
    g.thump--;
    g.thumpT = 0.3;
    // first every house jingles; in the end the whole town is full and every street rings
    g.houses.forEach((h, i) => {
      if (!h || !own(i) || h.down) return;
      // the drumming shakes water, snow and leaves off every door
      h.shut = 0;
      if (g.thump === 2) pop(g, i, 0, 'thump', 1);
      h.fill = 1;
    });
    if (!g.thump)
      g.lanes.forEach((l, n) => {
        if (l.at.every((i) => open(g, i))) run(g, { at: [...l.at], through: [l] }, 'self', 0.1 + n * 0.12);
      });
    ev(g, 'thump', { left: g.thump });
  }
  const s = g.stone;
  if (s && (s.t += dt) > s.lim + 0.06) {
    // always the same answer: a house it comes down on lies flat. Only one that can take stones holds it
    g.stone = null;
    ev(g, 'crash', { i: s.i, hit: flat(g, s.i) });
  }
}
/** Enzo takes one street at a time, all of it lit, those with a bed free first; at night only what makes no noise. Where there is
 *  no street yet he rings a house that has waited */
function enzo(g: Game, dt: number) {
  g.enzoT -= dt;
  if (g.enzoT > 0 || hush(g)) return;
  const quiet = (i: number) => g.day !== 5 || !KINDS[g.houses[i]!.kind].loud,
    spare = (i: number) => own(i) && g.itch?.i !== i && g.time - g.houses[i]!.last > 5.5 && quiet(i);
  // a full street has to wait if one of its houses is wanted by a street with a bed free
  const wanted = (o: (typeof g.lanes)[0]) =>
    !freeBeds(g, o) && g.lanes.some((q) => freeBeds(g, q) > 0 && q.at.some((i) => o.at.includes(i)));
  const l = g.lanes
    .filter((o) => lit(g, o) && o.at.every(spare) && !wanted(o))
    .sort((p, q) => +(freeBeds(g, q) > 0) - +(freeBeds(g, p) > 0) || g.houses[p.at[0]]!.last - g.houses[q.at[0]]!.last)[0];
  if (l) {
    ev(g, 'enzo', { i: l.at[1], s: l.s });
    run(g, { at: [...l.at], through: [l] }, 'enzo');
  } else {
    const i = g.lanes.length ? -1 : g.houses.findIndex((h, j) => h && spare(j) && ready(g, j));
    if (i < 0) {
      g.enzoT = 0.25;
      return;
    }
    ev(g, 'enzo', { i });
    click(g, i, 'enzo');
  }
  g.enzoT = 3.4 / (1 + 0.6 * g.ups.enzo);
}
/** he gets up. These times are the test loop's: they are not to be touched */
function wake(g: Game, dt: number) {
  const at = (t: number) => between(g.stateT, dt, t);
  if (at(0.95)) ev(g, 'eyes');
  if (at(2.3)) ev(g, 'rise');
  if (at(5.3)) {
    ev(g, 'stood');
    g.houses.forEach((h, i) => {
      if (h && own(i)) pop(g, i, 1, 'thump', 1);
    });
  }
  if (at(6.35)) ev(g, 'step', { foot: 1, first: true });
  if (g.stateT > 8.2) {
    begin(g, 2);
    ev(g, 'walk');
  }
}
function evening(g: Game, dt: number) {
  if (g.won === null) {
    if (g.stateT > 6 && !waits(g) && !ringing(g)) bell(g);
    return;
  }
  const t = g.stateT - g.greetT,
    all = goal(g) * COME;
  if (g.won && g.joined > 0 && t > 0.9) {
    const n = Math.min(g.joined, Math.max(1, Math.ceil((all * dt) / 2.4)));
    g.joined -= n;
    g.folk += n;
  }
  if (t < (g.won ? 5 : 3)) return;
  g.folk += g.joined;
  if (g.won) pay(g, DAYS[g.day].gift);
  g.best[g.day] = Math.max(g.best[g.day] ?? 0, g.tally);
  Object.assign(g, { joined: 0, state: 'night', stateT: 0, itch: null, stone: null });
  ev(g, 'night', { won: g.won });
}
function idle(g: Game, dt: number) {
  const s = g.stats;
  if (useful(g)) {
    s.idle = 0;
    return;
  }
  s.idle += dt;
  s.dead[g.day] = Math.max(s.dead[g.day] ?? 0, s.idle);
  if (s.idle > s.idleMax) {
    s.idleMax = s.idle;
    s.idleAt = g.time;
  }
}
