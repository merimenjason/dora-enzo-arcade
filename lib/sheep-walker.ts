// Definitely Not Sheep: players made of rules for the places of the road. They know what stands where, not what is hidden behind it, and
// do one thing after the other: gather until it is enough, then open what comes next.
import { hookNear } from './sheep-hook.js';
import { SLAM, roofUnder } from './sheep-slam.js';
import { BULL, CRANE, SNAKE } from './sheep-beast.js';
import { eight, type Player } from './sheep-bot.js';
import { target, type Engine } from './sheep-siege.js';
import { RAM, SHIELDS, SLING, across, dry, gapAt, inRock, level, onWay, rockAt, type Spot } from './sheep-field.js';
import { COME, NONE, SHUT, WILD, random, type Game, type Input } from './sheep-game.js';
import { aim, takes } from './sheep-road.js';
import { awake } from './sheep-sleep.js';
import { belly, holdAt, safe, warned } from './sheep-slope.js';
import { BOTH, FIGHTS, HUSH, RISES, ROUNDS, SITS, SLEEPS, sore } from './sheep-high.js';
import { clear, lead, makeWays, steps, ways } from './sheep-way.js';

const max0 = (t: number) => Math.max(0, t);
const b0 = (g: Game) => g.b.on && g.b.t > g.b.T;
const { cos, sin, hypot, floor, PI } = Math;
/** wide = never the snake where it is not a must: runs through the camp with all of them.
 *  first = somebody who sees it for the first time: slow hand, looks about after everything new, tries things that cannot work yet */
export type Who = 'good' | 'casual' | 'slow' | 'first' | 'loose' | 'bull' | 'snake' | 'random' | 'wide';
export const WHO: Who[] = ['good', 'casual', 'slow', 'first', 'loose', 'bull', 'random'];
const LATE = { good: 0, casual: 15, slow: 21, first: 21, loose: 0, bull: 0, snake: 0, random: 0, wide: 15 };
export function walker(who: Who, seed = 1): Player {
  const rnd = random(seed * 57 + who.length),
    W = makeWays(),
    late: Input[] = [],
    tried = new Set<string>(),
    only = who === 'bull' ? BULL : who === 'snake' ? SNAKE : -1;
  let over: Spot | null = null;
  let look = 0,
    lx = 0,
    did = '',
    run = false,
    left = 0,
    any: Input = NONE;
  if (who === 'random')
    return (g) => {
      if (--left > 0) return { ...any, deed: false, pick: -1 };
      left = 12 + floor(rnd() * 50);
      const a = floor(rnd() * 9);
      any = { ...(a === 8 ? NONE : eight(cos((a * PI) / 4), sin((a * PI) / 4))), hold: rnd() < 0.55, deed: rnd() < 0.45, pick: rnd() < 0.3 ? floor(rnd() * g.place.kinds) : -1 };
      return any;
    };
  /** straight there through the air, from island to island */
  const flight = (g: Game, x: number, z: number): Input => ({ ...eight(x - g.p.x, z - g.p.z), hold: who !== 'loose', pick: only >= 0 ? only : CRANE, deed: b0(g) && g.b.kind === CRANE && !g.b.alt && g.tick % 9 === 0 });
  /** and through a roof: up at some distance, over it, and there it is a bull */
  const smash = (g: Game, i: number): Input => {
    const o = g.f.doors[i],
      { p, b } = g,
      d = hypot(o.x - p.x, o.z - p.z);
    if (b.on && b.alt > 0) {
      const u = b.deed === CRANE + 1 && b.dt > 0.25 ? roofUnder(g, 5) : null;
      if (u?.door === i || b.deed === SLAM) return { ...eight(o.x - p.x, o.z - p.z), hold: true, pick: BULL };
      return { ...eight(o.x - p.x, o.z - p.z), hold: true };
    }
    // too near to get up in time: a few steps back
    if (d < 30 && !b.on && steps(g.ways, o.x + (p.x - o.x) * (34 / d), o.z + (p.z - o.z) * (34 / d)) >= 0) return eight(p.x - o.x, p.z - o.z);
    return flight(g, o.x, o.z);
  };
  /** on foot to there, round whatever stands in the way */
  let deep = 0;
  const walk = (g: Game, x: number, z: number, o: Partial<Input> = {}): Input => {
    // (two places that each want the other first: straight on)
    if (deep > 3) return eight(x - g.p.x, z - g.p.z, o);
    deep++;
    const q = route(g, x, z, o);
    deep--;
    return q;
  };
  const route = (g: Game, x: number, z: number, o: Partial<Input>): Input => {
    const { p, f } = g;
    // whoever flies does not let go up there
    if (g.b.on && g.b.alt > 0) return { ...eight(x - p.x, z - p.z), hold: true };
    // a crack that has torn open lies between: over it, with a run
    const r = f.rifts.find((q) => q.on && !(dry(q, p.x) && dry(q, x)) && across(q, p.x, p.z) > 0 !== across(q, x, z) > 0 && level(f, p.x, p.z) === level(f, p.x, q.z));
    if (r) {
      const e = Math.abs(across(r, p.x, p.z)) - r.half,
        s = across(r, p.x, p.z) > 0 ? 1 : -1;
      if (e < 9 && !g.b.on) return eight(0, s);
      if (e < 34 || g.b.on) return flight(g, p.x + (x - p.x) * 0.2, r.z - s * 40);
      return walk(g, p.x + (x - p.x) * 0.3, r.z + s * (r.half + 26));
    }
    if (clear(f, p.x, p.z, x, z) && clear(f, p.x + 1.5, p.z + 1.5, x, z) && clear(f, p.x - 1.5, p.z - 1.5, x, z)) return eight(x - p.x, z - p.z, o);
    ways(W, f, x, z);
    // nothing but air between: the crane
    if (f.isles.length && steps(W, p.x, p.z) < 0 && steps(W, p.x + 3, p.z) < 0 && steps(W, p.x - 3, p.z) < 0) return flight(g, x, z);
    // on a hill with water round it: the way one came
    if (f.gaps.some((q) => hypot(p.x - q.x, p.z - q.z) < q.r1 && hypot(x - q.x, z - q.z) > q.r1)) return flight(g, x, z);
    // no way round: through the crack, then
    const L = near(g, p);
    if (steps(W, p.x, p.z) < 0 && steps(W, p.x + 3, p.z) < 0 && steps(W, p.x - 3, p.z) < 0 && !(g.castle && (steps(W, p.x, p.z - 3) >= 0 || steps(W, p.x, p.z + 3) >= 0)) && L.length && level(f, x, z) === level(f, p.x, p.z) && level(f, L[0].x, L[0].z) === level(f, x, z)) {
      const e = hypot(L[0].x - p.x, L[0].z - p.z) < hypot(L[L.length - 1].x - p.x, L[L.length - 1].z - p.z) ? L[L.length - 1] : L[0];
      over = { x: e.x, z: e.z };
      return slip(g, L, over);
    }
    // as far along the way as one can see from here
    let q = { x: p.x, z: p.z },
      to: Spot | null = null;
    for (let i = 0; i < 9; i++) {
      const e = lead(W, q.x, q.z);
      if (!e) break;
      q = { x: q.x + e.x * 3, z: q.z + e.z * 3 };
      if (!to || (clear(f, p.x + 1.6, p.z, q.x, q.z) && clear(f, p.x - 1.6, p.z, q.x, q.z) && clear(f, p.x, p.z + 1.6, q.x, q.z) && clear(f, p.x, p.z - 1.6, q.x, q.z))) to = q;
    }
    return to ? eight(to.x - p.x, to.z - p.z, o) : eight(x - p.x, z - p.z, o);
  };
  /** between those who sleep: as the snake, and well round each of them */
  const N = makeWays(),
    asleep = (g: Game) => who !== 'loose' && only < 0 && g.packs.some((k) => k.nap === 'camp' && k.w.some((w) => w.st === 'here'));
  const sneak = (g: Game, x: number, z: number): Input => {
    const { p, f } = g,
      L = g.packs.flatMap((k) => k.w.filter((w) => w.st === 'here')),
      free = (ax: number, az: number, bx: number, bz: number) => {
        const n = floor(hypot(bx - ax, bz - az) / 2) + 1;
        for (let i = 1; i <= n; i++) if (L.some((w) => hypot(w.hx - ax - ((bx - ax) * i) / n, w.hz - az - ((bz - az) * i) / n) < 6)) return false;
        return clear(f, ax, az, bx, bz) && clear(f, ax + 2, az, bx + 2, bz) && clear(f, ax - 2, az, bx - 2, bz);
      };
    ways(N, f, x, z, (u, v) => L.some((w) => hypot(w.hx - u, w.hz - v) < 7));
    let q = { x: p.x, z: p.z },
      to: Spot = { x, z };
    if (!free(p.x, p.z, x, z))
      for (let i = 0; i < 9; i++) {
        const e = lead(N, q.x, q.z);
        if (!e) break;
        q = { x: q.x + e.x * 3, z: q.z + e.z * 3 };
        if (i < 2 || free(p.x, p.z, q.x, q.z)) to = q;
      }
    return who === 'wide' ? walk(g, x, z) : eight(to.x - p.x, to.z - p.z, { hold: true, pick: SNAKE });
  };
  /** near the ones that graze it lets go: nobody comes along with a snake */
  const quiet = (g: Game, x: number, z: number) => hypot(x - g.p.x, z - g.p.z) < 34 && !g.packs.some((k) => k.w.some((w) => w.st === 'here' && hypot(w.hx - x, w.hz - z) < 14));
  /** before a pen: stand still, and Enzo does the rest */
  const wait = (g: Game, i: number): Input => {
    const { p, f } = g,
      o = f.doors[i],
      x = o.x + cos(o.yaw) * 9,
      z = o.z + sin(o.yaw) * 9;
    if (hypot(p.x - x, p.z - z) > (g.sneak ? 9 : 5) && !(hypot(p.x - o.x, p.z - o.z) < 11 && g.b.on)) return sneak(g, x, z);
    // as the bull nobody gets down from the horns: let go, as the prompt says
    return { ...NONE, hold: g.b.on && g.b.kind !== BULL };
  };
  const far = (g: Game, x: number, z: number) => {
    // a door itself is no place to stand: before it, then
    let n = -1;
    if (level(g.f, x, z) !== level(g.f, g.p.x, g.p.z)) return 1e6;
    for (const [u, v] of [[0, 0], [7, 0], [-7, 0], [0, 7], [0, -7]]) {
      const e = steps(g.ways, x + u, z + v);
      if (e >= 0 && (n < 0 || e < n)) n = e;
    }
    return n < 0 ? (g.f.isles.length ? hypot(x - g.p.x, z - g.p.z) * 1.2 + 30 : 1e6) : n * 3;
  };
  /** a run-up and a charge */
  const ram = (g: Game, o: Spot, ux: number, uz: number): Input => {
    const { p, b } = g,
      // from whichever side she is on
      B = g.f.barns.find((q) => q.door >= 0 && g.f.doors[q.door].x === o.x && g.f.doors[q.door].z === o.z),
      out = B && (Math.abs((p.x - B.x) * cos(B.yaw) + (p.z - B.z) * sin(B.yaw)) > B.hx || Math.abs((p.z - B.z) * cos(B.yaw) - (p.x - B.x) * sin(B.yaw)) > B.hz),
      s = out || (p.x - o.x) * ux + (p.z - o.z) * uz >= 0 ? 1 : -1,
      a = ((p.x - o.x) * ux + (p.z - o.z) * uz) * s,
      side = (p.x - o.x) * -uz + (p.z - o.z) * ux,
      free = clear(g.f, p.x, p.z, o.x + ux * s * 4, o.z + uz * s * 4),
      room = s < 0 && g.f.barns.some((q) => q.door >= 0 && hypot(q.x - p.x, q.z - p.z) < 16) ? 9 : 17;
    if (!free || Math.abs(side) > 6 || a < 6) run = false;
    if (free && Math.abs(side) < 4 && a > room) run = true;
    if (!run && !b.deed) return walk(g, o.x + ux * s * (room + 6), o.z + uz * s * (room + 6), {});
    return { ...eight(o.x - p.x, o.z - p.z), hold: true, pick: BULL, deed: b.on && b.t > b.T && a < 27 && g.tick % 6 === 0 };
  };
  /** near enough, stand up, stand still, and say it */
  const speak = (g: Game, o: Spot): Input => {
    const d = hypot(o.x - g.p.x, o.z - g.p.z);
    if (d > (g.b.on && g.b.kind === BULL ? 27 : 23)) return asleep(g) ? sneak(g, o.x, o.z) : walk(g, o.x, o.z);
    return { ...NONE, hold: true, pick: BULL, deed: g.b.on && g.b.t > g.b.T + 0.3 && hypot(g.p.vx, g.p.vz) < 2 && g.tick % 40 === 0 };
  };
  const through = (g: Game, inn: boolean): Input => {
    const { p, f } = g,
      q = rockAt(f, p.x, p.z)!,
      L = q.way,
      w = onWay(f, p.x, p.z, q),
      t = inn ? L[Math.min(L.length - 1, w.leg + (w.u > 0.85 ? 2 : 1))] : L[Math.max(0, w.leg - (w.u < 0.15 ? 1 : 0))];
    return eight(t.x - p.x, t.z - p.z, { hold: who !== 'loose', pick: only >= 0 ? only : SNAKE });
  };
  const nearestOf = (g: Game, from: number, n: number) => {
    let d = 1e9,
      k = -1;
    // (whoever sits in a pen with wolves round it is not fetched by walking there)
    const pens = g.packs.filter((q) => !q.nap && q.w.some((w) => w.st === 'here')).map((q) => q.home);
    for (let i = from; i < from + n; i++)
      if ((g.a.st[i] === WILD || g.a.st[i] === SHUT) && !g.a.mine[i]) {
        const e = hypot(g.a.x[i] - g.p.x, g.a.z[i] - g.p.z);
        if (e < d && !(g.a.st[i] === SHUT && pens.some((q) => hypot(q.x - g.a.x[i], q.z - g.a.z[i]) < 12))) {
          d = e;
          k = i;
        }
      }
    return k;
  };
  // what to do next is thought over three times a second, and at once when the number has changed
  let plan: { k: number; brk: number; foe: number; what: string } = { k: -1, brk: -1, foe: -1, what: '' },
    when = -99,
    of = -1;
  const choose = (g: Game, what: string) => {
    const { p, f, a } = g;
    let best = 1e5;
    plan = { k: -1, brk: -1, foe: -1, what };
    // wolves that would believe it, and have somebody shut up
    if (g.place.voice && only < 0 && who !== 'loose')
      g.packs.forEach((o, i) => {
        if (g.count < o.need || o.nap || o.tower || !o.w.some((w) => w.st === 'here')) return;
        let k = -1;
        for (let j = 0; j < a.n; j++) if (a.st[j] === SHUT && !a.mine[j] && hypot(a.x[j] - o.home.x, a.z[j] - o.home.z) < 22) k = j;
        const d = far(g, o.home.x, o.home.z) - 10;
        // (behind a wall that still stands nobody hears her)
        if (k < 0 || d >= best || d > 9e5) return;
        best = d;
        plan = { k, brk: -1, foe: i, what: `p${i}` };
      });
    for (const q of g.groups) {
      if (q.later || q.alone || (q.crack >= 0 && (g.place.kinds < 2 || only === BULL || who === 'loose'))) continue;
      const i = nearestOf(g, q.from, q.n);
      if (i < 0 || (f.gale?.on && a.x[i] > f.gale.x && p.x < f.gale.x)) continue;
      // in a wolves' pen: they come out when the wolves run
      if (q.pack >= 0 && g.packs[q.pack].w.some((w) => w.st === 'here')) continue;
      const shut = q.door >= 0 && !f.doors[q.door].open;
      if (shut && f.doors[q.door].bolt) continue;
      if (shut && takes(g, f.doors[q.door]) > g.count) continue;
      const d = shut ? far(g, f.doors[q.door].x, f.doors[q.door].z)  : q.crack >= 0 ? hypot(a.x[i] - p.x, a.z[i] - p.z) + 30 : far(g, a.x[i], a.z[i]);
      if (d < best) {
        best = d;
        plan = { k: i, brk: shut ? q.door : -1, foe: -1, what: q.where + q.from };
      }
    }
  };
  /** the crack right through a hedge that is nearest to there */
  const near = (g: Game, o: Spot) => {
    let L: Spot[] = [],
      d = 1e9;
    for (const q of g.f.rocks)
      if (q.way.length && !q.hollow && hypot(q.x - o.x, q.z - o.z) < d) {
        d = hypot(q.x - o.x, q.z - o.z);
        L = q.way;
      }
    return L;
  };
  /** through it, to the end that lies nearer to there */
  const slip = (g: Game, L: Spot[], to: Spot): Input => {
    const { p } = g,
      end = hypot(L[0].x - to.x, L[0].z - to.z) < hypot(L[L.length - 1].x - to.x, L[L.length - 1].z - to.z);
    if (inRock(g.f, p.x, p.z) === 1) return through(g, !end);
    const out0 = end ? L[L.length - 1] : L[0],
      in0 = end ? L[L.length - 2] : L[1];
    if (hypot(p.x - out0.x, p.z - out0.z) > 7 && !(g.b.on && hypot(p.x - in0.x, p.z - in0.z) < 14)) return pause(g, `${out0.x}`) ?? walk(g, out0.x, out0.z);
    return eight(in0.x - p.x, in0.z - p.z, { hold: who !== 'loose', pick: only >= 0 ? only : SNAKE });
  };
  /** at the machines: a log and the wooden one are run at, shields are pulled over, to a sling one flies. Whoever is new to it runs at
   *  everything first */
  const fight = (g: Game, e: Engine): Input => {
    const { p, b } = g,
      dx = e.x - p.x,
      dz = e.z - p.z,
      d = hypot(dx, dz),
      wrong = who === 'first' && e.kind !== RAM && !tried.has(`k${e.kind}`);
    if (wrong && g.tries.engine + g.tries.gap > fails) tried.add(`k${e.kind}`);
    fails = g.tries.engine + g.tries.gap;
    const kind = only >= 0 ? only : wrong || e.kind !== SHIELDS && e.kind !== SLING ? BULL : e.kind === SHIELDS ? SNAKE : CRANE;
    if (kind === CRANE) {
      const o = gapAt(g.f, e.x, e.z)!;
      // round it to the near side is where one is anyway
      return d > o.r1 + (b.on ? 22 : 9) && !b.alt ? walk(g, e.x - (dx / d) * (o.r1 + 5), e.z - (dz / d) * (o.r1 + 5)) : flight(g, e.x, e.z);
    }
    if (kind === SNAKE) {
      const h = hookNear(g);
      if (h && b0(g)) return { ...eight(dx, dz), hold: true, pick: SNAKE, deed: g.tick % 12 === 0 };
      return d > 24 ? walk(g, e.x, e.z) : { ...eight(dx, dz), hold: true, pick: SNAKE };
    }
    if (d < 13 && !b.on) return eight(-dx, -dz);
    if (d > 30) return walk(g, e.x, e.z);
    return { ...eight(dx, dz), hold: true, pick: kind, deed: b0(g) && d < 27 && g.tick % 6 === 0 };
  };
  /** the slope: to the rock when birds go up, behind it as the bull, and Dora out and home again */
  let greedy = 0;
  const climb = (g: Game, to: ReturnType<typeof aim>): Input | null => {
    const s = g.slope!,
      { p, f, b } = g,
      fuss = who === 'good' ? 1.3 : who === 'casual' ? 1.8 : 2.6,
      // seconds until it is where that is
      left = (z: number) => (s.z < 1e4 ? (s.z > z ? 99 : (z - s.z) / 92) : max0(s.T) + 250 / 92),
      stay: Input = { ...NONE, hold: who !== 'loose', pick: only >= 0 ? only : BULL };
    if (s.roll) return NONE;
    if (s.big && !s.split) return { ...stay, deed: b0(g) && b.kind === BULL && s.big > (who === 'first' && !s.thrown ? 9 : 2) && g.tick % 40 === 0 };
    if (s.out) {
      const far = hypot(s.d.x - p.x, s.d.z - p.z),
        home = left(s.d.z) < far / 17.5 + (who === 'first' && !greedy ? 0.4 : fuss * 0.8),
        lamb = (): Spot | null => {
          let d = who === 'good' ? 13 : 24,
            o: Spot | null = null;
          for (const q of g.groups) if (q.alone) for (let i = q.from; i < q.from + q.n; i++) {
            const e = hypot(g.a.x[i] - s.d.x, g.a.z[i] - s.d.z);
            if (g.a.st[i] === SHUT && e < d) { d = e; o = { x: g.a.x[i], z: g.a.z[i] }; }
          }
          return o;
        },
        near = far < belly(g) * 0.7;
      if (home && near) return stay;
      if (home || s.tail.length > 7) return { ...stay, ...eight(p.x - s.d.x, p.z + 2 - s.d.z), hold: true };
      if (to?.how === 'solo') return { ...eight(to.x - s.d.x, to.z - s.d.z), hold: true, pick: BULL };
      const L = lamb() ?? (who === 'good' ? null : s.def.sledges.find((q, i) => !s.slid[i] && hypot(q.x - p.x, q.z - p.z) < 74) ?? null);
      if (L && s.out < 40) return { ...eight(L.x - s.d.x, L.z - s.d.z), hold: true, pick: BULL };
      if (!near) return { ...eight(p.x - s.d.x, p.z + 2 - s.d.z), hold: true, pick: BULL };
      greedy++;
      // on they go, but not into the white
      return left(p.z) < 6 ? stay : NONE;
    }
    // is it worth going to a rock?
    if (warned(g) && !safe(g) && p.z < s.def.base && left(p.z) < 90) {
      const h = s.def.holds.filter((q) => level(f, q.x, q.z) === level(f, p.x, p.z) && steps(g.ways, q.x, q.z) >= 0).sort((a, c) => hypot(a.x - p.x, a.z - p.z) - hypot(c.x - p.x, c.z - p.z))[0],
        t = left(p.z);
      // (into the gully, if that is nearer)
      const q = to?.how === 'crack' ? near(g, to)[0] : null;
      if (q && hypot(q.x - p.x, q.z - p.z) / 15 + 1.4 < t) return null;
      if (h && hypot(h.x - p.x, h.z - p.z) / 16 + (who === 'first' ? 0 : 0.6) < t + 1) {
        if (hypot(h.x - p.x, h.z - p.z) > 6) return walk(g, h.x, h.z);
        return stay;
      }
      if (to?.how === 'over' && t < 2.4 && b0(g) && b.kind === CRANE) return flight(g, to.x, to.z);
      return null;
    }
    if (holdAt(g, 7) >= 0 && b.on && b.kind === BULL && warned(g)) return stay;
    if (to?.how === 'solo') return hypot(p.x - to.by!.x, p.z - to.by!.z) > 5 ? pause(g, `${to.x}`) ?? walk(g, to.by!.x, to.by!.z) : stay;
    // too few up there: who still sits on a crust is as good as anybody
    return null;
  };
  /** on the last hill: is looked at, falls apart, runs behind it, stands up again */
  const duel = (g: Game): Input => {
    const h = g.high!,
      { p, b } = g,
      { P } = h.foe,
      hold = who !== 'loose',
      dx = P.x - p.x,
      dz = P.z - p.z,
      d = hypot(dx, dz) || 1;
    if (h.stage === SLEEPS) return pause(g, 'hill') ?? eight(dx, dz);
    if (h.stage === RISES) return NONE;
    if (h.stage === FIGHTS) {
      const R = ROUNDS[Math.min(2, h.round)],
        s = sore(h);
      // whoever knows only one thing does it, and never lets go
      if (only >= 0) return { ...eight(dx, dz), hold: true, pick: only, deed: b0(g) && g.tick % 30 === 0 };
      if (s) {
        const u = s.x - P.x,
          w = s.z - P.z,
          l = hypot(u, w) || 1,
          far = hypot(s.x - p.x, s.z - p.z);
        if (who === 'first' && !tried.has(`s${h.round}`)) {
          // looks at it for a while first
          if (h.at > 2.2) tried.add(`s${h.round}`);
          return NONE;
        }
        if (R.need === BULL) {
          const x = s.x + (u / l) * 15,
            z = s.z + (w / l) * 15,
            back = (p.x - s.x) * u + (p.z - s.z) * w > 0;
          if (!b.on && !(back && far < 24)) {
            // round it, not through it
            const side = (p.x - P.x) * -w + (p.z - P.z) * u > 0 ? 1 : -1,
              front = (p.x - P.x) * u + (p.z - P.z) * w < 0;
            return front ? eight(P.x + (-w / l) * side * 24 - p.x, P.z + (u / l) * side * 24 - p.z) : eight(x - p.x, z - p.z);
          }
          return { ...eight(s.x - p.x, s.z - p.z), hold, pick: BULL, deed: b0(g) && b.kind === BULL && g.tick % 6 === 0 };
        }
        if (R.need === SNAKE) return far > 22 && !b.on ? eight(s.x - p.x, s.z - p.z) : { ...eight(s.x - p.x, s.z - p.z), hold, pick: SNAKE, deed: b0(g) && b.kind === SNAKE && far < 27 && g.tick % 6 === 0 };
        if (b.on && b.alt > 0) return { ...eight(s.x - p.x, s.z - p.z), hold: true, pick: far < 14 || b.deed === SLAM ? BULL : -1 };
        return { ...flight(g, s.x, s.z), hold };
      }
      if (h.act === 'wind') {
        const know = who !== 'first' || h.hits || h.tries.some((t) => t);
        if (who === 'first' && !know) return { ...NONE, hold: true };
        return { ...eight(p.x - h.ring.x || 1, p.z - h.ring.z), hold: false };
      }
      if (h.act !== 'idle') return NONE;
      // somebody new tries it with force first
      if (who === 'first' && h.shown[h.round] < 1 && d < 70) return { ...eight(dx, dz), hold: true, pick: h.round, deed: b0(g) && g.tick % 20 === 0 };
      return { ...(d < 42 ? eight(-dx, -dz) : d > 78 ? eight(dx, dz) : NONE), hold, pick: R.need };
    }
    if (h.stage === HUSH) {
      const x = h.slot[h.first * 2] - h.d.x,
        z = h.slot[h.first * 2 + 1] - h.d.z;
      return h.woof ? NONE : (pause(g, 'hush') ?? eight(x, z));
    }
    if (h.stage === SITS) {
      if (who === 'first' && !tried.has('horn')) {
        if (h.t > 2) tried.add('horn');
        return { ...NONE, hold: h.t > 1.8 };
      }
      return { ...NONE, deed: h.t > 1 && g.tick % 40 === 0 };
    }
    if (h.stage === BOTH) return { ...NONE, hold: h.t > 0.8 };
    return { ...NONE, x: sin(g.time * 0.7) > 0.3 ? 1 : sin(g.time * 0.7) < -0.3 ? -1 : 0 };
  };
  let fails = 0;
  const think = (g: Game): Input => {
    if (g.high) return duel(g);
    // (the ways are not known before the first tick)
    if (!g.tick) return NONE;
    const { p, f, a } = g,
      at = inRock(f, p.x, p.z),
      to = aim(g);
    if (g.slope) {
      const q = climb(g, to);
      if (q) return q;
    }
    if (g.castle && to) {
      const c = g.castle,
        { bridge, z } = f.rifts[c.def.rift];
      // what he needs in there, wherever she is; and over the bridge only while he holds it
      if (c.stage === 3) {
        const near = hypot(p.x - bridge!.x, p.z - z - 22) < 12,
          crane: Input = { ...NONE, hold: who !== 'loose', pick: only >= 0 ? only : CRANE };
        if (!c.hold && !g.b.on && !near) return walk(g, bridge!.x, z + 20);
        if (who === 'first' && !tried.has('net') && g.b.on && g.b.kind === CRANE && c.down < 0.3) {
          if (g.b.alt > 0) tried.add('net');
          return { ...crane, z: -1, deed: b0(g) && g.tick % 9 === 0 };
        }
        if (c.down < 1) return pause(g, 'in3') ?? crane;
        return Math.abs(p.x - bridge!.x) > 3 && p.z > z + 12 ? { ...crane, ...eight(bridge!.x - p.x, z + 14 - p.z), hold: true } : { ...crane, x: 0, z: -1 };
      }
      if (to.his !== undefined && c.stage) {
        if (c.stage === 4 && hypot(p.x - to.x, p.z - to.z) > (g.b.on ? 9 : 5)) return walk(g, to.x, to.z);
        return pause(g, `in${c.stage}`) ?? { ...NONE, hold: who !== 'loose', pick: only >= 0 ? only : to.his, deed: b0(g) && c.stage === 2 && g.tick % 20 === 0 };
      }
    }
    // one of them is up: everybody down, and still
    if (asleep(g) && who !== 'wide' && g.count < g.f.gate.need && awake(g, p.x, p.z, 48)) return NONE;
    if (to?.how === 'crack') return slip(g, near(g, to), to);
    if (to?.how === 'hook' && at !== 1) {
      const d = hypot(p.x - to.x, p.z - to.z),
        h = hookNear(g);
      if (h && hypot(h.x - to.x, h.z - to.z) < 9 && b0(g)) return pause(g, `${to.x}`) ?? { ...eight(h.x - p.x, h.z - p.z), hold: true, pick: SNAKE, deed: g.tick % 12 === 0 };
      if (asleep(g)) return sneak(g, to.x + 14, to.z);
      if (d > 18) return walk(g, to.x + 4, to.z + 14);
      return { ...eight(to.x - p.x, to.z - p.z), hold: true, pick: SNAKE };
    }
    if (to?.how === 'down') {
      if (hypot(p.x - to.x, p.z - to.z) > 16) return pause(g, `${to.x}`) ?? walk(g, to.x, to.z - 11);
      return eight(0, 1);
    }
    if (at === 1) {
      const q = rockAt(f, p.x, p.z)!;
      if (!q.hollow) return slip(g, q.way, over ?? to ?? q.way[0]);
      return through(g, g.groups.some((o) => o.crack >= 0 && f.rocks[o.crack] === q && nearestOf(g, o.from, o.n) >= 0));
    }
    if (over && level(f, p.x, p.z) === level(f, over.x, over.z)) {
      const L = near(g, over),
        e = hypot(L[0].x - over.x, L[0].z - over.z) < 1 ? L[L.length - 1] : L[0];
      if (hypot(p.x - over.x, p.z - over.z) > hypot(p.x - e.x, p.z - e.z)) return slip(g, L, over);
    }
    over = null;
    if (!to) return NONE;
    const need = takes(g, to),
      enough = g.count >= need,
      door = f.doors.findIndex((q) => q.x === to.x && q.z === to.z);
    let what = `${to.x}`;
    // ---- gather ----
    if (!enough) {
      if (g.tick - when > 20 || of !== g.count || (plan.k >= 0 && a.mine[plan.k])) {
        choose(g, what);
        when = g.tick;
        of = g.count;
      }
      const { k, brk, foe } = plan;
      what = plan.what;
      if (foe >= 0) {
        const w = g.packs[foe].w.find((o) => o.st === 'here');
        return w ? pause(g, what) ?? speak(g, w) : walk(g, a.x[k], a.z[k]);
      }
      if (brk >= 0 && f.doors[brk].how === 'latch') return wait(g, brk);
      if (brk >= 0 && f.doors[brk].how === 'roof') return pause(g, `b${brk}`) ?? smash(g, brk);
      if (brk >= 0) {
        const o = f.doors[brk];
        return pause(g, `b${brk}`) ?? ram(g, o, cos(o.yaw), sin(o.yaw));
      }
      // a first-timer runs at the door once although it says more
      if (who === 'first' && door >= 0 && !tried.has(what) && to.need && k >= 0 && hypot(to.x - p.x, to.z - p.z) < 45) {
        const top = f.doors[door].how === 'roof';
        if (g.b.deed && left <= 0) left = top ? 170 : 40;
        if (left > 0 && --left === 1) tried.add(what);
        const o = f.doors[door];
        if (top) return smash(g, door);
        return ram(g, o, cos(o.yaw), sin(o.yaw));
      }
      if (k >= 0) return pause(g, what) ?? (asleep(g) && !quiet(g, a.x[k], a.z[k]) ? sneak(g, a.x[k], a.z[k]) : walk(g, a.x[k], a.z[k]));
      // some are on their way to her: let go, and they are in
      if (g.b.alt <= 0 && g.a.st.some((s, i) => s === COME && hypot(a.x[i] - p.x, a.z[i] - p.z) < 50)) return NONE;
      // nothing left on this side: back through the crack, there is more over there
      const L = near(g, p),
        l = level(f, p.x, p.z);
      if (L.length && level(f, L[0].x, L[0].z) === l && g.groups.some((q) => !q.later && nearestOf(g, q.from, q.n) >= 0 && level(f, a.x[q.from], a.z[q.from]) === l)) {
        const e = hypot(L[0].x - p.x, L[0].z - p.z) < hypot(L[L.length - 1].x - p.x, L[L.length - 1].z - p.z) ? L[L.length - 1] : L[0];
        over = { x: e.x, z: e.z };
        return slip(g, L, over);
      }
    }
    // on the lake: a bull on their nets, which is too much for the ice; at the pier, a snake
    if (to.who) {
      const d = hypot(to.x - p.x, to.z - p.z);
      if (g.drop > 0) return NONE;
      if (d > 9) return walk(g, to.x, to.z);
      const kind = only >= 0 ? only : to.who === 'net' ? BULL : SNAKE;
      return pause(g, what) ?? { ...NONE, hold: who !== 'loose', pick: kind };
    }
    const foe = g.siege ? target(g) : null;
    if (foe && foe.x === to.x && foe.z === to.z) return pause(g, `e${g.siege!.E.indexOf(foe)}`) ?? fight(g, foe);
    // between two waves: whoever grazes about is fetched meanwhile
    if (g.siege && g.siege.wave >= 0 && !f.gate.open) {
      if (who !== 'good') choose(g, what);
      return plan.k >= 0 && who !== 'good' ? walk(g, a.x[plan.k], a.z[plan.k]) : hypot(p.x - to.x, p.z - to.z) > 34 ? walk(g, to.x, to.z + 22) : NONE;
    }
    if (to.how === 'over') return pause(g, what) ?? walk(g, to.x, to.z);
    if (to.how === 'roof' && door >= 0) return pause(g, what) ?? smash(g, door);
    if (to.how === 'latch' && door >= 0) return pause(g, what) ?? wait(g, door);
    if (to.how === 'push' && door >= 0) return pause(g, what) ?? (hypot(p.x - to.x, p.z - to.z) > 13 ? walk(g, to.x, to.z - 8) : eight(to.x - p.x, to.z + 4 - p.z));
    if (to.how === 'ear' && !(f.gate.open && to.x === f.gate.x && to.z === f.gate.z)) return pause(g, what) ?? speak(g, to);
    if (door >= 0) {
      const o = f.doors[door];
      return pause(g, what) ?? ram(g, o, cos(o.yaw), sin(o.yaw));
    }
    if (!f.gate.open) return pause(g, 'gate') ?? ram(g, f.gate, f.gate.ux, f.gate.uz);
    return walk(g, f.gate.x + f.gate.ux * 2, f.gate.z + f.gate.uz * 2);
  };
  /** whoever is here for the first time looks round after everything new */
  const pause = (g: Game, what: string): Input | null => {
    if (what !== did) {
      did = what;
      run = false;
      if (who === 'first') {
        look = 60 + floor(rnd() * 150);
        const w = rnd() * 6.28;
        lx = w;
      }
      if (who === 'slow') look = 30;
      if (who === 'casual') look = 15;
    }
    if (look-- <= 0) return null;
    return who === 'first' && look > 70 ? eight(cos(lx), sin(lx), { hold: look % 200 < 60 }) : NONE;
  };
  // caught on a corner it goes along the wall for a moment
  let slow = 0,
    side = 0;
  return (g) => {
    let inp = think(g);
    if (g.high && g.high.stage >= HUSH) return inp;
    slow = (inp.x || inp.z) && !g.b.on && g.drop <= 0 && hypot(g.p.vx, g.p.vz) < 5 ? slow + 1 : 0;
    if (slow > 12) {
      slow = 0;
      side = 22;
      lx = floor(rnd() * 8) * (PI / 4);
    }
    if (side-- > 0) inp = eight(cos(lx), sin(lx));
    if (LATE[who]) {
      late.push(inp);
      inp = late.length > LATE[who] ? late.shift()! : NONE;
    }
    if (who === 'loose') inp = { ...inp, hold: false, deed: false };
    if (only >= 0) inp = { ...inp, hold: true, pick: only };
    return inp;
  };
}
