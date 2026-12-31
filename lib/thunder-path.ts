// Lend Me Your Thunder: where the bolt goes. There is one path, it is kept from tick to tick, and it only changes for a reason that can
// be seen. While she holds a bolt the ones on the path cannot stir, so the number stands still or goes up, and what is lit is thrown.
import { draw, mothy } from './thunder-shape-it.js';
import { FIRST, LEAP, clamp, dist, goalR, has, poolAt, reachOf, under, type Ent, type Game, type Goal, type Hit, type Link, type Path, type Spot, type Throw } from './thunder-state.js';

export const noPath = (): Path => ({ links: [], tails: [], lit: 0, part: 0, sw: 0.62, pull: 0, aim: 0, age: 0, plus: 0 });
const able = (e: Ent) => e.st === 'walk' || e.st === 'crouch' || (e.st === 'rise' && e.t > 0.3);
/** the bolt can go through this one now */
const open = (g: Game, e: Ent) => {
  if (e.kind === 'rod') return dist(e, g.p) > 5;
  if (e.kind === 'bead' || e.kind === 'giant') return e.st === 'walk';
  if (e.kind === 'iron') return true;
  return able(e) && !(e.fly > 0) && !under(g, e);
};
/** the bolt always goes to the one that is nearest to her first, wherever she looks */
function score(g: Game, e: Ent) {
  const p = g.p,
    d = dist(e, p);
  return d > FIRST + 0.8 * g.p.lit ? 1e9 : d;
}
const all = (g: Game): Ent[] => {
  const a = g.foes.filter((e) => open(g, e));
  if (g.rod && open(g, g.rod)) a.push(g.rod);
  for (const b of g.beads) if (open(g, b)) a.push(b);
  a.push(...g.giants);
  if (g.sail?.iron) a.push(g.sail.iron);
  return a;
};
export const sum = (p: Path) => {
  let s = p.plus;
  for (const l of p.links) {
    s += l.e.worth;
    l.sum = s;
  }
};
/** whoever sits right at the gap between the two rows */
const jut = (g: Game, e: Ent) => !!g.form.line?.gap && e.slot >= 0 && [g.form.run.lastIndexOf(0), g.form.run.lastIndexOf(0) + 1].includes(e.slot);
/** how far the bolt goes to the mast of the boat, and from it */
export const IRON = 10.6;
/** near enough to jump: by distance, or through the water both stand in */
function hop(g: Game, a: Ent, b: Ent, R: number) {
  const d = dist(a, b);
  // the big ones are easy to reach, and stand hand in hand
  if (a.kind === 'giant' || b.kind === 'giant') return d < (a.kind === b.kind ? 16 : R + 2.6) ? d * 0.8 : 1e9;
  if (d <= R) return d;
  // the mast of the boat is tall
  if (a.kind === 'iron' || b.kind === 'iron') return d < IRON && jut(g, a.kind === 'iron' ? b : a) ? d * 0.6 : 1e9;
  if (g.pools.length && a.kind !== 'bead' && b.kind !== 'bead') {
    const i = poolAt(g, a.x, a.z);
    if (i >= 0 && poolAt(g, b.x, b.z) === i) return R + d * 0.02;
  }
  return 1e9;
}
/** a bolt goes on the way it was going, if it can: what lies to the side counts as further, and what lies behind as much further */
function swing(l: Link, e: Ent, sw: number) {
  const x = e.x - l.e.x,
    z = e.z - l.e.z,
    d = Math.hypot(x, z) || 1;
  return 1 + sw * (1 - (x * l.dx + z * l.dz) / d);
}
/** is this one near enough to the goal for the bolt to go over? */
export function touches(g: Game, e: Ent, s: Spot) {
  if (e.kind === 'dud' || e.kind === 'iron' || !s.live) return false;
  if (g.beads.length) return e.kind === 'bead' && e.up === 4;
  if (Math.hypot(e.x - s.x, e.z - s.z) < goalR(g)) return true;
  if (!g.pools.length || e.kind === 'bead') return false;
  const i = poolAt(g, e.x, e.z);
  return i >= 0 && i === poolAt(g, s.x, s.z);
}
/** how far the ring round one of them reaches out: where two rings meet on the ground, they touch */
const BRIM = 0.6;
/** what the eye sees touch, counts: link k of a chain, or the way to it, meets the ring of this goal */
export function meets(g: Game, links: Link[], k: number, s: Spot, from: { x: number; z: number }) {
  const l = links[k],
    b = l.e;
  if (!s.live || b.kind === 'dud' || b.kind === 'iron') return false;
  if (touches(g, b, s)) return true;
  if (g.beads.length || b.kind === 'bead' || b.kind === 'giant') return false;
  const R = goalR(g) + BRIM;
  if (Math.hypot(b.x - s.x, b.z - s.z) < R) return true;
  const a = l.from < 0 ? from : links[l.from].e;
  if (l.from >= 0 && links[l.from].e.kind === 'iron') return false;
  const x = b.x - a.x,
    z = b.z - a.z,
    u = clamp(((s.x - a.x) * x + (s.z - a.z) * z) / (x * x + z * z || 1), 0, 1);
  return Math.hypot(a.x + x * u - s.x, a.z + z * u - s.z) < R - 0.3;
}
/** the goals the path has not been to yet */
const missing = (g: Game) => (g.goal?.spots ?? []).filter((s) => s.live && !g.path.links.some((_, k) => meets(g, g.path.links, k, s, g.p)));
/** it feels the iron: whoever leads to a mast or a hoof it has not been to counts as closer */
function drawn(todo: Spot[], a: Ent, b: Ent) {
  let k = 1;
  for (const s of todo) k = Math.min(k, 1 + 0.2 * (dist(b, s) - dist(a, s)));
  return Math.max(0.25, k);
}
const run = (l: Link, e: Ent) => {
  const x = e.x - l.e.x,
    z = e.z - l.e.z,
    d = Math.hypot(x, z) || 1,
    dx = l.dx * 0.6 + (x / d) * 0.6,
    dz = l.dz * 0.6 + (z / d) * 0.6,
    m = Math.hypot(dx, dz) || 1;
  return { dx: dx / m, dz: dz / m };
};
/** Leap: whoever takes a whole line gets the next one too. From the end of it the bolt leaps on to the nearest end of a line it has not
 *  been to, once. Whoever starts in the middle has only half of the line, and so there is no leap */
function onward(g: Game, l: Link, pool: Ent[], used: Set<number>, R: number): Ent | null {
  const f = g.form,
    of = (e: Ent) => (e.kind === 'murk' || e.kind === 'brute' ? (f.run[e.slot] ?? -1) : -1),
    r = of(l.e);
  if (r < 0 || !has(g, 'fork') || g.path.links.some((q) => q.leap)) return null;
  const mine = pool.filter((e) => of(e) === r);
  if (mine.length < 4 || mine.filter((e) => used.has(e.id)).length < mine.length * 0.85) return null;
  const been = new Set(g.path.links.map((q) => of(q.e)));
  let best: Ent | null = null,
    bd = R + LEAP;
  for (const e of pool) {
    const q = of(e);
    if (q < 0 || been.has(q) || !able(e) || (f.run[e.slot - 1] === q && f.run[e.slot + 1] === q)) continue;
    const d = dist(e, l.e);
    if (d < bd) ((bd = d), (best = e));
  }
  return best;
}
/** put one more link on the path, at an end or in between. False if there is nobody left to reach */
export function grow(g: Game, pool = all(g), squeeze = true): boolean {
  const P = g.path,
    R = reachOf(g),
    used = new Set(P.links.map((l) => l.e.id));
  if (P.links.length > 120) return false;
  // the goal draws it from the start, or only when it is nearly long enough
  const left = missing(g),
    todo = g.goal && (g.goal.all ? left.length : left.length === g.goal.spots.filter((s) => s.live).length) ? left : [],
    from0 = P.pull ? 0 : (g.goal?.need ?? 1e9) - 4;
  for (let k = 0; k < P.tails.length; k++) {
    const ti = P.tails[0],
      from = P.links[ti].e,
      n = P.links[ti].sum;
    P.tails.push(P.tails.shift()!);
    if (from.kind === 'dud') continue;
    let best: Ent | null = null,
      bd = 1e9;
    if (from.kind === 'bead') {
      // up one limb, over the top, and down the nearest other one
      const last = P.links[ti].from < 0 ? null : P.links[P.links[ti].from].e,
        up = last?.kind !== 'bead' ? 1 : last.up === from.up ? -1 : from.up - last.up,
        top = Math.max(...g.beads.map((b) => b.up));
      if (up > 0 && from.up === top) {
        for (const b of g.beads) if (b.up === top && !used.has(b.id) && b.st === 'walk' && dist(b, from) < bd) ((bd = dist(b, from)), (best = b));
      } else if (!(up < 0 && from.up === 0)) best = g.beads.find((b) => b.limb === from.limb && b.up === from.up + up && !used.has(b.id)) ?? null;
    }
    if (!best)
      for (const e of pool) {
        if (used.has(e.id) || (e.kind === 'bead' && (e.up || from.kind === 'bead'))) continue;
        const d = hop(g, from, e, e.kind === 'rod' ? R + 2 : R);
        if (d > 1e8) continue;
        const w = d * swing(P.links[ti], e, P.sw) * (n >= from0 && todo.length ? drawn(todo, from, e) : 1);
        if (w < bd) ((bd = w), (best = e));
      }
    let leap = false;
    if (!best) leap = !!(best = onward(g, P.links[ti], pool, used, R));
    if (best) {
      P.links.push({ e: best, from: ti, sum: 0, ...run(P.links[ti], best), ...(leap ? { leap } : {}) });
      P.tails[P.tails.length - 1] = P.links.length - 1;
      sum(P);
      return true;
    }
  }
  // nobody at the ends: somebody who stands beside the path is taken in
  if (!squeeze) return false;
  for (const e of pool) {
    if (used.has(e.id) || e.kind === 'dud' || e.kind === 'bead' || e.kind === 'giant' || e.kind === 'iron' || !able(e)) continue;
    for (let i = 1; i < P.links.length; i++) {
      const l = P.links[i],
        a = P.links[l.from].e,
        b = l.e;
      if (a.kind === 'bead' || b.kind === 'bead' || b.kind === 'dud') continue;
      const u = dist(a, e),
        v = dist(e, b);
      if (u > R || v > R || u + v - dist(a, b) > 3.4) continue;
      for (const q of P.links) if (q.from >= i) q.from++;
      P.tails = P.tails.map((q) => (q >= i ? q + 1 : q));
      P.links.splice(i, 0, { e, from: l.from, sum: 0, dx: l.dx, dz: l.dz });
      P.links[i + 1].from = i;
      sum(P);
      if (P.lit >= i) P.lit++;
      return true;
    }
  }
  return false;
}
/** cut everything from link i on, and whatever hung on it */
function cut(P: Path, i: number) {
  const gone = new Set<number>();
  P.links.forEach((l, k) => {
    if (k === i || gone.has(l.from)) gone.add(k);
  });
  const map: number[] = [],
    keep: Link[] = [];
  P.links.forEach((l, k) => {
    map[k] = gone.has(k) ? -1 : keep.push(l) - 1;
  });
  for (const l of keep) if (l.from >= 0) l.from = map[l.from];
  P.lit = P.links.slice(0, P.lit).filter((_, k) => !gone.has(k)).length;
  const at = P.links[i].from;
  P.tails = [...new Set(P.tails.map((t) => (gone.has(t) ? map[at] : map[t])))].filter((t) => t >= 0);
  P.links = keep;
  sum(P);
}
function start(g: Game, e: Ent) {
  const P = g.path;
  P.aim = g.p.face;
  P.age = 0;
  // where she looks counts for more than where the first one happens to stand
  const x = Math.cos(P.aim) + (e.x - g.p.x) / (2 * (dist(e, g.p) || 1)),
    z = Math.sin(P.aim) + (e.z - g.p.z) / (2 * (dist(e, g.p) || 1)),
    m = Math.hypot(x, z) || 1;
  P.links = [{ e, from: -1, sum: 0, dx: x / m, dz: z / m }];
  P.tails = [0];
  sum(P);
}
/** how good a path is: long enough and past the goal before everything, and then the longer the better */
function worth(g: Game, P: Path) {
  const G = g.goal,
    n = P.links.length ? P.links[P.links.length - 1].sum : 0;
  if (!G) return n;
  const h = over(g, P.links, P.links.length, g.p),
    ok = G.all ? h.length === G.spots.length : h.length > 0;
  if (G.each) return n + (ok && n >= G.need ? 1000 : 0) + 100 * h.length;
  return n + (ok && n >= G.need ? 1000 + 100 * G.steps.filter((s) => n >= s).length : h.length * 2);
}
const WAYS: [number, 0 | 1][] = [[0.62, 0], [0.62, 1], [0.3, 1], [1.2, 0], [1.2, 1]];
/** think ahead: from the links that stand already (keep of them), which way on is the best? True if the path was changed */
export function plan(g: Game, keep: number, pool = all(g), better = 0): boolean {
  const was = g.path,
    base = was.links.slice(0, keep),
    ends = base.map((_, i) => i).filter((i) => !base.some((l) => l.from === i));
  if (!keep) return false;
  let best: Path | null = null,
    bw = worth(g, was) + better;
  const look = (back: 1 | -1, over = 0) => {
    for (const [sw, pull] of WAYS) {
      const P: Path = { ...was, links: base.map((l) => ({ ...l })), tails: [...ends], sw, pull };
      if (back < 0) ((P.links[0].dx *= -1), (P.links[0].dz *= -1));
      g.path = P;
      for (let k = 0; k < 70; k++) if (!grow(g, pool, false)) break;
      const w = worth(g, P);
      if (w > bw && w > over) ((bw = w), (best = P));
    }
  };
  look(1);
  // the way she looks leads to nothing much, and the other way does what is asked: then it goes there
  if (keep === 1 && bw < 1000) look(-1, 1000);
  g.path = best ?? was;
  return !!best;
}
/** one tick: who is first, does every link still hold, and a little growth */
export function follow(g: Game, dt: number) {
  if (mothy(g)) {
    draw(g, dt);
    g.hit = hitOf(g, g.goal);
    g.p.wet = false;
    return;
  }
  let P = g.path;
  const p = g.p,
    lit = p.lit > 0,
    pool = all(g);
  // ---- the first one
  let best: Ent | null = null,
    bs = 1e9;
  for (const e of pool) {
    if (e.kind === 'dud' || e.kind === 'rod' || e.kind === 'giant' || e.kind === 'iron' || (e.kind === 'bead' && e.up)) continue;
    const s = score(g, e);
    if (s < bs) ((bs = s), (best = e));
  }
  const cur = P.links[0]?.e,
    // she runs or dashes out of the pink with the bolt in her hand: the chain waits for her, and which way she flees does not turn it
    pin = lit && (p.pin > 0 || g.marks.some((m) => m.kind !== 'bolt' && m.kind !== 'gaze' && m.kind !== 'surge' && dist(m, p) < m.r)),
    holds = cur && open(g, cur) && dist(cur, p) < (steady(g) || pin ? 40 : lit ? 15 : FIRST + 1);
  if (cur && !holds) {
    const want = P.lit;
    P.links = [];
    P.tails = [];
    P.lit = 0;
    if (best) again(g, best, want, pool);
  } else if (!cur) {
    if (best) again(g, best, 0, pool);
  } else if (best && best !== cur && !pin) {
    // whoever stands nearest to her is the first, before the bolt is caught and while she holds it: she runs to the end of a row, and
    // the bolt begins there. What it has gathered so far it keeps
    p.turn = bs < score(g, cur) - 0.12 ? p.turn + dt : 0;
    if (p.turn > (lit ? 0.09 : 0.06)) {
      // whoever is new and stands within a jump of the first one goes in before them, and nothing is lost. If that cannot be, the bolt
      // sets out anew, but only when it is she who has moved
      if (lit && !P.links.some((l) => l.e === best) && hop(g, best, cur, reachOf(g)) < 1e8) before(g, best);
      else if (!lit || Math.hypot(p.vx, p.vz) > 1) again(g, best, P.lit, pool);
      p.turn = 0;
    }
  } else p.turn = 0;
  // she has turned: the bolt goes where she looks now
  P.age += dt;
  if (pin) g.path.aim = p.face;
  // but not away from a chain that is ready: then she may look where she wants to run
  if (best && g.path.links.length && !(lit && (g.hit || pin || steady(g))) && g.path.age > (lit ? 0.28 : 0.05) && Math.abs(Math.atan2(Math.sin(p.face - P.aim), Math.cos(p.face - P.aim))) > 0.6) again(g, best, P.lit, pool);
  // ---- the rest: a link breaks when it is gone, or when it has walked too far (before the bolt is there to hold it)
  P = g.path;
  const R = reachOf(g) * 1.3;
  for (let i = 1; i < P.links.length; i++) {
    const l = P.links[i],
      a = P.links[l.from].e;
    // a leap that a longer arm can do as a jump is free again
    if (l.leap && dist(a, l.e) <= reachOf(g)) delete l.leap;
    if (!open(g, l.e) || (l.e.kind !== 'bead' && a.kind !== 'bead' && !lit && hop(g, a, l.e, R + (l.leap ? LEAP * 1.3 : l.e.kind === 'rod' ? 2 : 0)) > 1e8)) {
      cut(P, i);
      i--;
    }
  }
  // ---- every now and then a look ahead: is there a better way on from what is lit?
  P.think = (P.think ?? 0) - dt;
  if (P.links.length && P.think <= 0 && !g.hit) {
    P.think = lit ? 0.2 : 0.3;
    plan(g, lit ? Math.max(1, P.lit) : 1, pool, lit ? 1 : 4);
    P = g.path;
  }
  // ---- growth. The path on the ground is always there; the bolt runs along it while she holds
  for (let k = lit ? 4 : 3; k > 0 && P.links.length < (lit ? 120 : 40); k--) if (!grow(g, pool)) break;
  if (lit) {
    P.part += dt * 17 * (p.lit > 1 ? 1.25 : 1);
    while (P.part >= 1) {
      P.part--;
      if (P.lit < P.links.length) P.lit++;
    }
    if (!P.lit && P.links.length) P.lit = 1;
  } else P.lit = P.part = 0;
  for (const e of g.foes) e.held = false;
  if (lit) for (const l of P.links) l.e.held = true;
  g.hit = hitOf(g, g.goal);
  p.wet = false;
  if (lit && g.pools.length) {
    const i = poolAt(g, p.x, p.z);
    p.wet = i >= 0 && P.links.slice(0, P.lit).some((l) => l.e.kind !== 'bead' && poolAt(g, l.e.x, l.e.z) === i);
  }
}
/** a bolt out of the sky is about to be caught: she runs to it, and the chain stays as it is meanwhile */
const steady = (g: Game) => g.p.lit > 0 && g.marks.some((m) => m.kind === 'bolt');
/** one more at the very beginning */
function before(g: Game, e: Ent) {
  const P = g.path,
    f = P.links[0],
    d = dist(e, f.e) || 1;
  for (const l of P.links) l.from++;
  P.links.unshift({ e, from: -1, sum: 0, dx: (f.e.x - e.x) / d, dz: (f.e.z - e.z) / d });
  P.tails = P.tails.map((t) => t + 1);
  P.lit++;
  sum(P);
}
/** the same number as before, by another way */
function again(g: Game, e: Ent, lit: number, pool: Ent[]) {
  start(g, e);
  plan(g, 1, pool, -1e4);
  g.path.think = 0.3;
  // the ones that hung on it are let go, the new ones are held from this tick on
  g.path.lit = Math.min(lit, g.path.links.length);
}
/** what the first n links of a chain go past */
function over(g: Game, links: Link[], n: number, at: { x: number; z: number }) {
  const out: Hit['all'] = [];
  for (const s of g.goal?.spots ?? []) {
    const i = links.findIndex((_, k) => k < n && meets(g, links, k, s, at));
    if (i >= 0) out.push({ from: i, spot: s });
  }
  return out;
}
/** THE rule: what is lit is long enough, and it touches the goal, wherever in the chain that is */
export function hitOf(g: Game, G: Goal | null): Hit | null {
  const P = g.path;
  if (!G || !P.lit) return null;
  return found(g, G, P.links, P.lit, P.links[P.lit - 1].sum, g.p);
}
/** the same for a bolt that is on its way: whatever comes to it before the thunder is hit as well */
export const flying = (g: Game, T: Throw): Hit | null => (g.goal && g.goal.key === T.goalKey && T.links.length ? found(g, g.goal, T.links, T.links.length, T.n, T) : null);
function found(g: Game, G: Goal, links: Link[], m: number, n: number, at: { x: number; z: number }): Hit | null {
  if (n < G.need) return null;
  const all = over(g, links, m, at);
  if (G.all ? all.length < G.spots.length : !all.length) return null;
  return { ...all[all.length - 1], all, times: G.each ? all.length : G.steps.filter((s) => n >= s).length };
}
export const promised = (g: Game) => (g.path.lit ? g.path.links[g.path.lit - 1].sum : 0);
/** the bolt has gone as far as it can, and the row goes on beyond its reach: that is where it stops, and between whom */
export function gapOf(g: Game): { at: { x: number; z: number }; a: Ent; b: Ent } | null {
  const P = g.path,
    a = P.links[P.lit - 1]?.e;
  if (!a || P.lit < P.links.length || mothy(g) || g.sail || g.giants.length || g.beads.length || (a.kind !== 'murk' && a.kind !== 'brute')) return null;
  const on = new Set(P.links.map((l) => l.e.id)),
    R = reachOf(g);
  let b: Ent | null = null,
    bd = R + 5;
  for (const e of g.foes) {
    if (on.has(e.id) || !able(e) || (e.kind !== 'murk' && e.kind !== 'brute')) continue;
    const d = dist(e, a);
    // somebody it would still have jumped to: it was let go too early
    if (d <= R) return null;
    if (d < bd) ((bd = d), (b = e));
  }
  return b && { at: { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }, a, b };
}
/** Homecoming: does the lit end lie near her? */
export const comesHome = (g: Game) => {
  const P = g.path;
  return has(g, 'home') && P.lit >= 8 && P.links[P.lit - 1].e.kind !== 'dud' && dist(P.links[P.lit - 1].e, g.p) < 6;
};
export { clamp };
