// A Nice Quiet Hill: what he does all day, and what that does to the town. Waves, boughs, stones, an itch, a dream, a picture for
// somebody across the valley, and the friends who walk along.
import { KINDS, OWN, PLOTS, STREETS, bridged, has, headOf, roadTo, streetOf } from './hill-town.js';
import { DAYS, LAST } from './hill-days.js';
import { own, relay, roll, town, type Drop, type Game } from './hill-state.js';
import { BIGFLY, FLY, calm, hush, loose, luck, mean, over, ripe, sight, today } from './hill-now.js';
import { openBeds } from './hill-beds.js';
import { dream, ev, join } from './hill-ring.js';

/** how often a wave comes (or a bough, or her breath), and how long those who do not like it stay shut */
export const SURGE = 7.5,
  SHUT = 6;
export const between = (t: number, dt: number, at: number) => t >= at && t - dt < at;

/** where a jumping fish, a falling fruit or a drifting dream is */
export function dropAt(d: Drop, t = d.t): [number, number, number] {
  if (d.kind === 'fish') {
    const u = Math.min(1, t / d.life);
    return [d.x + (d.x1 - d.x) * u, -6 + 52 * u * (1 - u) + (d.y1 + 6) * u, d.z + (d.z1 - d.z) * u];
  }
  if (d.kind === 'dream' || d.kind === 'heart') {
    const u = t / d.life;
    return [d.x + Math.sin(t * 1.7 + d.id) * 0.9, d.y1 + 2.5 + u * 7, d.z + Math.cos(t * 1.3 + d.id) * 0.6];
  }
  const f = Math.min(1, t / 0.75);
  return [d.x1, d.y1 + 0.5 + (1 - f * f) * 15, d.z1];
}
/** the quietest houses dream even when nobody moves in; the first one of the night comes over a house in front, and it waits */
function doze(g: Game) {
  const c = g.houses.flatMap((h, i) => (h && own(i) ? [{ i, v: (KINDS[h.kind].loud > 1 ? 40 : 0) + (g.dreams ? KINDS[h.kind].loud * 3 + roll(g) * 4 : -PLOTS[i].z) }] : []));
  if (c.length) dream(g, c.sort((a, b) => a.v - b.v)[0].i, 0, g.dreams ? 6.5 : 14);
}
function throwOne(g: Game) {
  if (g.day === 5) return doze(g);
  const kind = ({ 3: 'fish', 4: 'fruit' } as const)[g.day as 3];
  if (!kind) return;
  // always beside the town, so that nobody has to choose between a fish and a house
  const side = roll(g) < 0.5 ? -1 : 1,
    r = roll(g),
    fish = kind === 'fish',
    // fish leap on the right only: at the left they would vanish behind the cards
    x = fish ? 13.4 + r * 1.2 : side > 0 ? 12.4 + r : -11.4 - r * 0.6,
    z = fish ? 6 - r * 4 : 5 - roll(g) * 11;
  g.drops.push({
    id: ++g.dropId,
    kind,
    x,
    z,
    x1: x + (fish ? 4 : side < 0 ? 3 : 0),
    z1: fish ? z - 11 : z,
    y1: fish ? -6 : -2.6,
    t: 0,
    life: fish ? 4 : 4.2,
    val: mean(g) * 1.5,
  });
  ev(g, 'drop', { d: g.drops.at(-1) });
}
/** when it itches. Once on each of the first two walks, so that the drumming foot is known before the pepper wood */
const ITCH: Record<number, number[]> = { 2: [34], 3: [34], 4: [5, 24, 43, 60] };
/** those who like it are full at once, all others shut for a while */
function hit(g: Game, on: number[], secs: number) {
  for (const i of on) {
    const h = g.houses[i];
    if (!h) continue;
    if (luck(g, i) === 3) h.fill = 1;
    else h.shut = secs * (1 - 0.3 * g.ups.broom) * (has(g.lanes, i, 'dry') ? 0.45 : 1);
  }
}
/** no stone knocks this house over: a theatre and a smithy hold wherever they stand */
export const holds = (g: Game, i: number) => has(g.lanes, i, 'sturdy') || luck(g, i) === 3 || today(g).some((m) => m.what === 'stone' && m.like.includes(g.houses[i]!.kind));
export function flat(g: Game, i: number) {
  const h = g.houses[i];
  if (!h || holds(g, i)) return [];
  h.down = 3;
  h.fill = 0;
  g.flats++;
  return [i];
}
/** on day 9 the waves wait no longer than this for the first street over a bridge */
const ALOOF = 30;
export function habits(g: Game, dt: number) {
  const len = DAYS[g.day].len,
    ms = today(g);
  g.dropT -= dt;
  if (g.dropT <= 0 && !over(g) && g.dayT < len - 3) {
    g.dropT = 2.4 + roll(g) * 2.2;
    throwOne(g);
  }
  // the great walk begins with the bridges alone: the waves come in with the first street over one, the stones some time after
  if (g.day === 9 && !g.tide && (g.lanes.some(bridged) || g.dayT > ALOOF)) {
    g.tide = g.dayT;
    g.surge = SURGE * 0.6;
  }
  const dry = g.day === 9 && !g.tide,
    calmSky = g.day === 9 && (dry || g.dayT < g.tide + ALOOF * 0.6);
  const m = ms.filter((o) => ['wave', 'bough', 'mist', 'dream'].includes(o.what));
  if (m.length && !hush(g) && !dry) {
    g.surge -= dt;
    if (g.surge <= 0) {
      g.surge += SURGE;
      g.surges++;
      for (const o of m) {
        hit(g, o.on, SHUT);
        ev(g, 'surge', { what: o.what, on: o.on, n: g.surges });
      }
    } else if (g.surge < 1.2 && g.surge + dt >= 1.2) ev(g, 'surging', { what: m[0].what });
  }
  // an itch that comes while he sneezes waits until they are down again
  const it = ITCH[g.day]?.[g.itches];
  if (it !== undefined && calm(g) && g.dayT >= it && g.dayT < len - 6) {
    const c = PLOTS.flatMap((p, i) => (own(i) && g.houses[i] && p.zone !== 'nape' ? [i] : []));
    if (c.length) {
      g.itches++;
      g.itch = { i: c[(roll(g) * c.length) | 0], n: 0, need: 6, t: 0, lim: 5.5 };
      ev(g, 'itch', { i: g.itch.i });
    }
  }
  const st = ms.find((o) => o.what === 'stone');
  if (st && !calmSky && !g.nose.phase && !g.stone && st.on.some((i) => g.houses[i])) {
    g.stoneT -= dt;
    // the last one is as big as a house. On day 7 they come faster and faster
    const end = len * 0.8 - 5,
      big = g.day === 7 && g.dayT > end;
    if (g.stoneT <= 0) {
      // he aims at what it would hurt; where nothing would be hurt he throws all the same
      const a = st.on.filter((i) => g.houses[i]),
        w = a.filter((i) => !holds(g, i)),
        c = w.length ? w : a;
      g.stone = { i: c[(roll(g) * c.length) | 0], t: 0, lim: big || !g.hits ? BIGFLY : FLY, hit: false, big };
      g.stoneT = big ? 99 : g.day === 7 ? 6 - 2.6 * (g.dayT / len) : 9;
      ev(g, 'throw', { i: g.stone.i, big });
      hit(g, st.on, SHUT + 0.8);
    }
  }
  if (g.day === 5) g.noise = Math.max(0, g.noise - 0.1 * dt);
  if (g.day === 8) {
    const p = Math.min(2, Math.floor(g.dayT / (len / 3)));
    if (p !== g.part && !g.itch) look(g, p);
  }
  if (g.day === LAST && g.headT > 0) {
    g.headT -= dt;
    // two at once are enough to look after
    if (g.headT <= 0 && loose(g).length > 1) g.headT = 0.1;
    else if (g.headT <= 0) arrive(g);
  }
}
/** she looks across, and says what she sees in the lights: folk come for the size of the picture, and more if both sides are
 *  alike. A picture she has seen today brings little */
export function look(g: Game, next: number) {
  const f = sight(g);
  g.looks.push(f.folk);
  ev(g, 'look', { part: g.part, ...f, again: g.seen.includes(f.name) });
  g.seen.push(f.name);
  join(g, f.folk, -1);
  g.part = next;
  g.nose.v = ripe(g);
}

// ---------------------------------------------------------------- friends
/** what stands on a friend's head: the house at the bridge is one that many pairs of the town would make a street with */
function rowFor(g: Game, n: number): [number, number, number] {
  const t = town(g),
    [a, b] = roadTo(n),
    tied = new Set(Array.from({ length: n }, (_, m) => roadTo(m)).flat()),
    // those that hold the earlier bridges have to stay where they are
    have = KINDS.map((_, k) => t.filter((x, i) => i < OWN && x === k && !tied.has(i)).length),
    used = new Set(PLOTS.flatMap((_, i) => (i >= OWN && t[i] >= 0 && (i - OWN) % 3 === 0 ? [t[i]] : [])));
  let best: [number, number, number] = [6, 3, 5],
    bv = -1;
  STREETS.forEach((s) => {
    for (const k of s.kinds) {
      // the bridge must not be there already, and the four of them are to ask for different things
      let v = streetOf(t[a], t[b], k) >= 0 ? -5 : used.has(k) ? 0 : 1.5;
      for (const o of STREETS) {
        const i = o.kinds.indexOf(k);
        if (i < 0) continue;
        const [x, y] = o.kinds.filter((_, q) => q !== i);
        v += Math.min(have[x], have[y], 2) * 2;
      }
      // one house moved should do: something that fits stands at the bridge already
      if (t.some((x, i) => x >= 0 && i > 0 && i < OWN && !tied.has(i) && ((i !== a && streetOf(t[a], x, k) >= 0) || (i !== b && streetOf(x, t[b], k) >= 0)))) v += 5;
      v += roll(g) * 0.9;
      if (v > bv) {
        bv = v;
        const [x, y] = s.kinds.filter((q) => q !== k);
        best = [k, x, y];
      }
    }
  });
  return best;
}
/** another friend comes alongside with a street of his own, and a rope bridge is thrown over */
export function arrive(g: Game) {
  if (g.heads > 3) return;
  const n = g.heads++,
    row = rowFor(g, n);
  headOf(n).forEach((i, k) => {
    g.houses[i] = { id: 900 + i, kind: row[k], floor: 3, fill: 1, hot: false, shut: 0, down: 0, last: 0 };
  });
  g.cameT = g.dayT;
  relay(g);
  openBeds(g, today(g));
  g.nose.v = Math.max(g.nose.v, g.day === LAST ? ripe(g) : ripe(g) - 4);
  // while this one is being tied the next one comes into sight
  g.headT = g.day === LAST && g.heads < 4 ? 14 : 0;
  ev(g, 'friend', { n });
}
