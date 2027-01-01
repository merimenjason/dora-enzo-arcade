// Definitely Not Sheep: what the places of the road have besides the meadow: clover, checkpoints, ways out with a number, who is still
// left behind.
import { CRANE, SNAKE } from './sheep-beast.js';
import { AIR, FLOOR, CARRY, HERD, SHUT, WILD, freed, openDoor, openGate, pour, type Game } from './sheep-game.js';
import type { Goal } from './sheep-places.js';
import { inBarn, keep, level, type Field, type How } from './sheep-field.js';
import { clear, steps } from './sheep-way.js';
import { drop } from './sheep-sleep.js';
import { sweep } from './sheep-wolves.js';

const { hypot, max, min, floor, round } = Math;
/** what has been bought with wool */
export interface Gear {
  /** brass horns: a charge counts for a quarter more */ horns: boolean;
  /** a collar with a bell: a baa carries half as far again */ collar: boolean;
  /** a rattle at the tail: the strike reaches a third further */ rattle: boolean;
  /** longer wings: the crane flies further */ wings: boolean;
  /** iron shoes: a charge goes on through what it has broken */ shoes: boolean;
  /** a lantern at the nose: whoever grazes near the snake follows it */ lantern: boolean;
  /** a second bell: a baa calls everybody who grazes or is lost */ bells: boolean;
  /** what it wears on its head */ hat: number;
}
export const PLAIN: Gear = { horns: false, collar: false, rattle: false, wings: false, shoes: false, lantern: false, bells: false, hat: 0 };
export interface Patch {
  x: number;
  z: number;
  r: number;
  /** wool still in it, and in all */ n: number;
  max: number;
}
export interface Road {
  patch: Patch[];
  /** new wool from here so far, eaten and earned */ wool: number;
  /** what has paid, now or on an earlier visit, and how much: nothing pays twice */ paid: Record<string, number>;
  /** the last bell: where she stands again if the flock is scattered, and how many she had */ bell: { x: number; z: number; n: number };
  /** seconds since the flock was scattered; 0 = it is not */ fell: number;
  /** how often */ falls: number;
  /** which of the goals have been reached: whoever goes back once more is not sent there again */ did: number;
}
export const makeRoad = (g: Pick<Game, 'place' | 'p'>, n: number, paid: Record<string, number> = {}): Road => ({
  // clover eaten on an earlier visit has not grown again
  patch: (g.place.clover ?? []).map((q, i) => ({ ...q, n: max(0, q.n - (paid[`c${i}`] ?? 0)), max: q.n })),
  paid: { ...paid },
  wool: 0,
  bell: { x: g.p.x, z: g.p.z, n },
  fell: 0,
  falls: 0,
  did: 0,
});
/** wool for big moments: whoever crosses as a beast earns it too. A hidden flock pays most */
const WAGE: Record<string, number> = { break: 4, latch: 3, faint: 4, brolly: 3, bell: 3, topple: 6, camp: 10, hook: 3, wreck: 4, merge: 8, net: 4, rise: 8, sledge: 2, split: 10, breath: 6, plate: 3, cards: 10, done: 5 };
export const HIDDEN = 12;
/** once and for all: the number is seen where it is earned */
export function pay(g: Game, key: string, n: number, x: number, z: number) {
  const { road: r } = g;
  if (r.paid[key]) return;
  r.paid[key] = n;
  r.wool += n;
  g.ev.push({ type: 'wool', n, x, z });
}
function wages(g: Game) {
  const { a, p } = g;
  for (const e of [...g.ev]) {
    const n = WAGE[e.type];
    // (of the machines each pays by itself)
    if (n) pay(g, e.type + (e.type === 'wreck' ? g.siege!.E.findIndex((q) => q.x === e.x && q.z === e.z) : 'i' in e ? e.i : ''), n, 'x' in e ? e.x : e.type === 'latch' ? g.f.doors[e.i].x : p.x, 'z' in e ? e.z : e.type === 'latch' ? g.f.doors[e.i].z : p.z);
  }
  const l = g.place.larder;
  if (l && g.f.doors[l.door].open) pay(g, 'l', l.wool, g.f.doors[l.door].x, g.f.doors[l.door].z);
  if (g.tick % 15) return;
  g.groups.forEach((q, i) => {
    if (!q.later || r0(g, `h${i}`)) return;
    let n = 0;
    for (let k = q.from; k < q.from + q.n; k++) n += a.mine[k];
    if (n > q.n / 2) pay(g, `h${i}`, HIDDEN, p.x, p.z);
  });
}
const r0 = (g: Game, k: string) => g.road.paid[k] ?? 0;
/** what a door takes from this bull; brass horns are no help where a voice is wanted */
export const takes = (g: Game, o: { need: number; how?: string }) => (g.gear.horns && (o.how ?? 'ram') === 'ram' ? round(o.need * 0.8) : o.need);
/** how far a baa is believed */
export const carries = (g: Game, n: number) => min(44, 24 + n / 30) * (g.gear.collar ? 1.5 : 1);
/** the nearest thing that opens to a voice and is still shut */
export function ear(g: Game, r = 40): { x: number; z: number; need: number; how: How } | null {
  let o: { x: number; z: number; need: number; how: How } | null = null;
  const { gate } = g.f;
  for (const q of gate.open ? g.f.doors : [...g.f.doors, gate]) {
    if (q.open || q.how !== 'ear') continue;
    const d = hypot(q.x - g.p.x, q.z - g.p.z);
    if (d < r) {
      r = d;
      o = q;
    }
  }
  return o;
}
/** the first thing on her way that is not done */
export const aim = (g: Game): Goal | null => {
  const o = g.goals.find((q, i) => !((g.road.did >> i) & 1) && !q.done(g)) ?? null,
    m = o?.now?.(g);
  return o && m ? { ...o, his: undefined, ...m } : o;
};
/** where some are grazing whom she could fetch now, the nearest place first */
export function pasture(g: Game): { x: number; z: number; n: number } | null {
  let d = 1e9,
    o: { x: number; z: number; n: number } | null = null;
  for (const q of g.groups) {
    if (q.later || !within(g, q)) continue;
    let n = 0,
      x = 0,
      z = 0;
    for (let i = q.from; i < q.from + q.n; i++)
      if (g.a.st[i] === WILD && !g.a.mine[i]) {
        n++;
        x += g.a.x[i];
        z += g.a.z[i];
      }
    if (n < 4) continue;
    x /= n;
    z /= n;
    const l = level(g.f, x, z);
    if (l !== level(g.f, g.p.x, g.p.z)) continue;
    // not where the wind lets nobody through yet
    if (g.f.gale?.on && x > g.f.gale.x && g.p.x < g.f.gale.x) continue;
    // on foot, or through the crack in a hedge
    const foot = steps(g.ways, x, z) >= 0;
    if (q.crack < 0 && !(g.f.isles.length && g.place.kinds > 2) && !foot && !(g.place.kinds > 1 && g.f.rocks.some((o) => o.box && o.way.length && level(g.f, o.way[0].x, o.way[0].z) === l))) continue;
    // (first of all those one can walk to: the nearest as the crow flies may stand behind a wall that still stands)
    const e = hypot(x - g.p.x, z - g.p.z) + (foot || q.crack >= 0 || g.f.isles.length ? 0 : 1000);
    if (e < d) {
      d = e;
      o = { x, z, n };
    }
  }
  return o;
}
/** nothing in the way that she cannot open with the beasts she has */
const within = (g: Game, q: Game['groups'][number]) => (q.door < 0 || g.f.doors[q.door].open) && (q.crack < 0 || g.place.kinds > 1);
/** hers, and somebody has it: in a wolf's arms, behind a door that is shut, or in a pen with a wolf beside it */
export const held = (g: Game, i: number) => g.a.st[i] === CARRY || g.a.st[i] === SHUT;
/** a wolf's pen without a wolf holds nobody */
function loose(g: Game) {
  const { a, f } = g;
  for (let i = 0; i < a.n; i++)
    if (a.tag[i] && a.st[i] === SHUT && !g.packs.some((k) => k.w.some((w) => w.st === 'here' && hypot(w.x - a.x[i], w.z - a.z[i]) < 34)) && !f.barns.some((b) => b.door >= 0 && !f.doors[b.door].open && inBarn({ barns: [b] } as Field, a.x[i], a.z[i], 1))) freed(g, i);
}
/** for the card at the end: who did not come, and where they are */
export function behind(g: Game): { where: string; n: number; later: boolean }[] {
  const L: { where: string; n: number; later: boolean }[] = [],
    add = (where: string, n: number, later: boolean) => {
      const o = L.find((q) => q.where === where && q.later === later);
      if (o) o.n += n;
      else L.push({ where, n, later });
    },
    { a } = g;
  for (const q of g.groups) {
    let n = 0;
    for (let i = q.from; i < q.from + q.n; i++) if (!a.mine[i] && !a.tag[i]) n++;
    if (n) add(q.where, n, q.later);
  }
  // the same two kinds that hang over them in the meadow: a wolf's face, a sheep's face
  let wolf = 0,
    lost = 0;
  for (let i = 0; i < a.n; i++) if (a.tag[i] && !a.mine[i]) held(g, i) ? wolf++ : lost++;
  if (wolf) add('with the wolves', wolf, false);
  if (lost) add('on their way to you', lost, false);
  return L.sort((x, y) => y.n - x.n);
}
/** what a larger flock would have opened, and how large; null = it is open */
export function larder(g: Game): { need: number; what: string } | null {
  const l = g.place.larder;
  return l && !g.f.doors[l.door].open ? { need: takes(g, g.f.doors[l.door]), what: l.what } : null;
}
export function road(g: Game, dt: number) {
  const { a, b, road: r } = g;
  // (whoever has been rolled down a slope has all of it before them again)
  if (!g.slope) g.goals.forEach((q, i) => {
    if ((q.how === 'crack' || q.how === 'down' || q.how === 'over') && q.done(g)) r.did |= 1 << i;
  });
  // ---- clover: whoever runs loose eats it ----
  if (!b.on && g.drop <= 0)
    for (const q of r.patch) {
      if (q.n <= 0 || hypot(q.x - g.p.x, q.z - g.p.z) > q.r + g.R + 4) continue;
      let m = 0;
      for (let i = g.tick % 4; i < a.n; i += 4) if (a.st[i] === HERD && hypot(a.x[i] - q.x, a.z[i] - q.z) < q.r) m += 4;
      if (!m) continue;
      const was = q.n;
      q.n = max(0, q.n - m * 0.11 * dt);
      for (let k = floor(was - 1e-6); k >= q.n; k--) {
        r.wool++;
        const c = `c${r.patch.indexOf(q)}`;
        r.paid[c] = (r.paid[c] ?? 0) + 1;
        const w = k * 2.4,
          o = q.r * (0.25 + 0.6 * ((k * 0.618) % 1));
        g.ev.push({ type: 'munch', x: q.x + Math.cos(w) * o, z: q.z + Math.sin(w) * o });
      }
    }
  // ---- shut in by thorns on all sides: nobody lands there, but whoever sees the bird go over jumps after it ----
  if (b.on && b.kind === CRANE && b.alt > 3)
    for (const q of g.f.rocks) {
      const h = q.way.length ? null : q.hollow;
      if (!h || hypot(h.x - g.p.x, h.z - g.p.z) > h.r + 4) continue;
      for (let i = 0; i < a.n; i++) if (a.st[i] === WILD && !a.mine[i] && hypot(a.x[i] - h.x, a.z[i] - h.z) < h.r + 3) freed(g, i);
    }
  // ---- whoever stands at the foot of a ledge when they come down ----
  if (g.f.ledges.length)
    for (const k of g.packs)
      for (const w of k.w) {
        if (w.st !== 'here' || w.y > 0) continue;
        let m = 0;
        for (let i = 0; i < a.n; i++) if (a.st[i] === AIR && a.mine[i] && a.y[i] < 6 && hypot(a.x[i] - w.x, a.z[i] - w.z) < 4) m++;
        if (m > 2) sweep(g, w);
      }
  // ---- everybody has woken up at once: the tents go with them ----
  if (g.f.tents.length)
    for (const e of g.ev)
      if (e.type === 'baa' && g.packs.some((k) => k.nap === 'camp' && e.n >= g.f.gate.need) && g.f.walls.some((w) => w.tent && w.on)) {
        for (const w of g.f.walls) if (w.tent) w.on = false;
        g.f.rev++;
        g.ev.push({ type: 'camp' });
        // and it is over: every pen flies open, whoever is in one runs to her, and the way out is free
        g.f.doors.forEach((o, i) => o.how === 'latch' && !o.open && openDoor(g, i));
        for (let i = 0; i < a.n; i++) if (a.st[i] === SHUT) freed(g, i);
        openGate(g, true);
        break;
      }
  // ---- a light at the nose, a second bell: they come by themselves ----
  if (g.gear.lantern && b.on && b.kind === SNAKE && b.t > b.T && g.tick % 6 === 0) call(g, 17, 6);
  if (g.gear.bells) for (const e of g.ev) if (e.type === 'baa') call(g, carries(g, e.n) + 12, 999);
  // ---- what has ears ----
  for (const e of g.ev) {
    if (e.type !== 'baa') continue;
    const o = ear(g, carries(g, e.n) + 4);
    if (!o || e.n < o.need) continue;
    const i = g.f.doors.findIndex((q) => q === (o as unknown));
    // (up on the pass it is not the gate that listens, but the mountain)
    if (i < 0 && g.slope) break;
    if (i < 0) openGate(g);
    else openDoor(g, i);
    break;
  }
  if (g.tick % 30 === 0) loose(g);
  wages(g);
  scatter(g, dt);
}
/** whoever grazes there, or is on the way, comes to her: so many at the most */
function call(g: Game, r: number, most: number) {
  const { a, p } = g;
  for (let i = 0; i < a.n && most > 0; i++) {
    if (a.st[i] !== WILD || a.mine[i] || hypot(a.x[i] - p.x, a.z[i] - p.z) > r || level(g.f, a.x[i], a.z[i]) !== level(g.f, p.x, p.z) || !clear(g.f, a.x[i], a.z[i], p.x, p.z)) continue;
    freed(g, i);
    most--;
  }
}
/** too few left: they run in all directions, and she stands at the last bell again with half of what she had there. Nobody is gone: the
 *  others graze round about */
function scatter(g: Game, dt: number) {
  const { a, p, road: r } = g,
    least = max(FLOOR, floor(r.bell.n / 2));
  if (!r.fell) {
    if (g.out || g.drop > 0 || g.count >= least) return;
    if (g.b.on) pour(g);
    r.fell = dt;
    r.falls++;
    g.ev.push({ type: 'scatter' });
    for (let i = 0; i < a.n; i++)
      if (a.mine[i]) {
        const w = g.rnd() * 6.283;
        a.st[i] = AIR;
        a.vx[i] = Math.cos(w) * 22;
        a.vz[i] = Math.sin(w) * 22;
        a.vy[i] = 9 + 9 * g.rnd();
        a.spin[i] = 9;
      }
    return;
  }
  r.fell += dt;
  if (r.fell < 1.6) return;
  r.fell = 0;
  Object.assign(p, { x: r.bell.x, z: r.bell.z, vx: 0, vz: 0 });
  g.ax = p.x;
  g.az = p.z;
  g.safe = { x: p.x, z: p.z };
  for (const k of g.packs) {
    if (k.nap === 'camp') for (const w of k.w) if (w.st === 'here') { drop(g, w); Object.assign(w, { x: w.hx, z: w.hz, y: 0, vx: 0, vz: 0, vy: 0, sleep: 1, wake: 0, cool: 3, prey: -1 }); }
    if (k.nap) continue;
    k.mood = 'lie';
    k.bites = 0;
    for (const w of k.w) {
      w.prey = -1;
      if (w.st === 'here' && !k.tower) Object.assign(w, { x: w.hx, z: w.hz, y: 0, vx: 0, vz: 0, vy: 0, ha: 0 });
    }
  }
  let n = 0;
  const L: number[] = [];
  for (let i = 0; i < a.n; i++) if (a.mine[i]) L.push(i);
  for (let i = 0; i < a.n; i++) if (a.tag[i]) L.push(i);
  const q = { x: 0, z: 0 };
  for (const i of L) {
    const to = n++ < least,
      w = n * 2.39996,
      d = to ? 0.95 * Math.sqrt(n) : 0,
      // in little heaps of a dozen, a short way off
      h = floor(n / 12) * 2.1;
    q.x = p.x + (to ? Math.cos(w) * d : Math.cos(h) * 27 + Math.cos(w) * 3);
    q.z = p.z + (to ? Math.sin(w) * d : Math.sin(h) * 27 + Math.sin(w) * 3);
    keep(g.f, q, 1, 9);
    if (!clear(g.f, p.x, p.z, q.x, q.z)) Object.assign(q, { x: p.x + Math.cos(w) * 3, z: p.z + Math.sin(w) * 3 });
    a.x[i] = q.x;
    a.z[i] = q.z;
    a.y[i] = a.vx[i] = a.vz[i] = a.vy[i] = a.roll[i] = a.late[i] = 0;
    a.tag[i] = 0;
    a.mine[i] = to ? 1 : 0;
    a.st[i] = to ? HERD : WILD;
    a.t[i] = 0;
  }
}
