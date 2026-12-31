// Lend Me Your Thunder: what there is to do on a floor. Each job says where the chain has to go, how the crowd stands for it, and what
// happens when it got there: masts, two masts at once, a thief with the lamp, a friend to bring across, a way of glass, a duel.
import { along, places, runs } from './thunder-shapes.js';
import { beside, formOf, muster, spawn } from './thunder-foes.js';
import {
  GOALR, beatOf, bridgeX, clamp, dist, edge, finale, keepIn, needOf, roomOf, zOf, type Ent, type Form, type Game, type Goal, type Mast, type Pal, type Spot, type Throw,
} from './thunder-state.js';
import type { Room } from './thunder-world.js';

export const mastAt = (id: number, x: number, z: number, lit = false): Mast => ({ x, z, lit, t: 9, hit: 0, spot: { id, x, y: 1, z, live: true }, bare: false });
/** beside the line, and on the far side of it: there a mast hides nobody */
function behind(g: Game, f: Form, u: number, off: number) {
  const a = beside(g, f, u, off),
    c = beside(g, f, u, -off);
  return f.line && c.z < a.z - 0.5 ? c : a;
}
/** where the mast of a floor stands at first */
export function firstMast(g: Game, i: number): [number, number] {
  const o = g.L.rooms[i];
  if (o.job === 'glass') {
    // on the other side of the water
    const n = roomOf(g, i + 1);
    return [n.x + 3, zOf(i + 1) + n.d - 3.2];
  }
  const at = o.beats[0].at?.[0];
  if (at) {
    const b = o.beats[0],
      was = g.room;
    g.room = i;
    const q = behind(g, formOf(g, b.shape, b.n, b.flip, b.cuts), at[0], at[1]);
    g.room = was;
    return [q.x, q.z];
  }
  return [bridgeX(g, i, zOf(i) - o.d) + (i % 2 ? -4 : 4), zOf(i) - o.d + 2.8];
}
export const stepsOf = (o: Room) => o.beats.length;
/** how much of this floor is done */
export const stepOf = (g: Game) => Math.min(g.beat, roomOf(g).beats.length);

/** the line over the water: from the back of this floor to the first post out there, the second one, or all the way over */
function overWater(g: Game, n: number, cuts: number, far = 3): Form {
  const i = g.room,
    o = roomOf(g, i),
    q = roomOf(g, i + 1),
    z0 = zOf(i),
    za = z0 - o.d,
    zb = zOf(i + 1) + q.d,
    c: [number, number][] = [
      [o.x - 11, z0 + 5.5],
      [o.x - 2, z0 + 6],
      [o.x + 7, z0 + 1.5],
      [bridgeX(g, i, za) + 1, za + 2],
    ];
  for (let k = 1; k < (far < 3 ? far * 2 + 2 : 8); k++) {
    const z = za + ((zb - za) * k) / 8;
    c.push([bridgeX(g, i, z) + Math.sin(k * 1.25) * 3.6, z]);
  }
  if (far > 2) c.push([g.masts[i].x - 1.5, g.masts[i].z + 1]);
  // round the corners
  const p: [number, number][] = [];
  for (let k = 0; k < c.length - 1; k++) {
    const a = c[Math.max(0, k - 1)],
      b = c[k],
      d = c[k + 1],
      e = c[Math.min(c.length - 1, k + 2)];
    for (let u = 0; u < 1; u += 0.1) {
      const f = (w: 0 | 1) => 0.5 * (2 * b[w] + (d[w] - a[w]) * u + (2 * a[w] - 5 * b[w] + 4 * d[w] - e[w]) * u * u + (3 * b[w] - a[w] - 3 * d[w] + e[w]) * u * u * u);
      p.push([f(0), f(1)]);
    }
  }
  p.push(c[c.length - 1]);
  const s = [0];
  for (let k = 1; k < p.length; k++) s.push(s[k - 1] + Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]));
  const line = { p, s, len: s[s.length - 1], loop: false },
    // it has to come all the way over
    at = places(line, n, cuts);
  return { shape: 'line', line, pts: [], at, run: runs(at), n: at.length, t: 0, x: 0, z: 0, k: 1, sea: true, bend: [] };
}
/** the goal and the crowd for what comes next */
export function setUp(g: Game) {
  const b = beatOf(g),
    o = roomOf(g),
    z0 = zOf(g.room),
    m = g.masts[g.room],
    G: Goal = { need: needOf(g, b.need), steps: [], spots: [], all: false, r: GOALR, key: `${g.room}.${g.beat}` };
  let f = formOf(g, b.shape, b.n, b.flip, b.cuts);
  g.goal = G;
  if (g.fight) {
    G.spots = g.b.spots;
    if (b.leg && g.b.spots.length > 1) {
      // one leg only: the other one is no way up this time
      const [p, q] = [...g.b.spots].sort((s, t) => dist(s, g.p) - dist(t, g.p)),
        s = b.leg === 'other' ? q : p;
      G.spots = [s];
      if (b.leg === 'guard') {
        // two big ones stand between her and it
        const a = Math.atan2(g.p.z - s.z, g.p.x - s.x);
        f.post = [-0.55, 0.55].map((w) => {
          const t = { x: s.x + Math.cos(a + w) * 4.2, z: s.z + Math.sin(a + w) * 4.2 };
          keepIn(g, t, g.room, 1.6);
          return t;
        });
      }
    }
    if (g.b.kind === 'bell' && g.b.turned) G.r = 5.4;
  } else if (o.job === 'mast' || o.job === 'pair') {
    const at = (b.at ?? [[0.5, 2.6]]).map(([u, off]) => behind(g, f, u, off));
    [m.x, m.z] = [m.spot.x, m.spot.z] = [at[0].x, at[0].z];
    G.spots = [m.spot];
    g.twins = at.slice(1).map(({ x, z }, i) => {
      const t = g.twins[i] ?? mastAt(10 + i, x, z);
      [t.x, t.z] = [t.spot.x, t.spot.z] = [x, z];
      G.spots.push(t.spot);
      return t;
    });
    G.all = G.spots.length > 1;
  } else if (o.job === 'thief') {
    m.bare = true;
    if (!g.thief) {
      g.thief = spawn(g, 'thief', o.x + o.w * 0.7, z0 - 3, { up: 0.2 });
      g.ev.push({ type: 'steal', x: g.thief.x, z: g.thief.z, ax: m.x, az: m.z });
    }
    G.spots = [{ id: 0, x: g.thief.x, y: 2.4, z: g.thief.z, live: true }];
    G.r = 2.5;
  } else if (o.job === 'escort') {
    if (!g.pal) {
      const side = -1,
        from: [number, number] = [o.x + side * o.w * 0.66, z0 + o.d * 0.42],
        to: [number, number] = [m.x + side * 1.6, m.z + 1];
      g.pal = { x: from[0], z: from[1], run: false, u: 0, far: 0, from, to, spot: { id: 0, x: from[0], y: 1, z: from[1], live: true } };
    }
    f = about(g, f);
    G.spots = [g.pal.spot];
    G.r = 3.4;
  } else if (o.job === 'glass') {
    // a post stands in the water. The chain has to go there first, and then all the way
    f = overWater(g, b.n, b.cuts ?? 0, g.beat ? 3 : 2);
    G.spots = [m.spot];
    if (!g.twins.length)
      g.twins = [2].map((k) => {
        const q = overWater(g, 9, 0, k).line!.p.at(-1)!;
        return mastAt(9 + k, q[0] + 3.2, q[1] - 0.6);
      });
    g.twins.forEach((t, i) => (t.lit = i < g.beat));
    if (!g.beat) G.spots = [g.twins[0].spot];
    G.r = 4;
  } else {
    if (!g.cub) {
      const e = spawn(g, 'cub', o.x, z0 - o.d * 0.6);
      g.cub = { e, st: 'trot', t: 0, tx: e.x, tz: e.z, path: [] };
    }
    G.spots = [{ id: 0, x: g.cub.e.x, y: 2, z: g.cub.e.z, live: true }];
    G.r = 3.2;
  }
  muster(g, f);
  // twice is twice as many, or as good as all of them; three times only where there are so many
  const all = f.n + 2 * (b.brutes ?? 0);
  G.steps = [G.need];
  if (!(o.job === 'glass' && !g.fight) && !finale(g)) {
    G.steps.push(Math.min(2 * G.need, Math.max(G.need + 3, Math.round(all * (g.isle > 1 && f.line ? 1 : 0.9)))));
    if (2.6 * G.need <= all) G.steps.push(Math.max(G.steps[1] + 3, Math.min(3 * G.need, Math.round(all * 0.8))));
  }
}
/** the crowd stands about the friend, wherever that is */
function about(g: Game, f: Form) {
  const o = roomOf(g),
    q = g.pal!;
  f.k = 0.78;
  f.x = clamp(q.x, o.x - o.w * 0.42, o.x + o.w * 0.42);
  f.z = clamp(q.z, zOf(g.room) - o.d * 0.34, zOf(g.room) + o.d * 0.34);
  return f;
}
/** a chain got there. True if the floor is done */
export function reached(g: Game, T: Throw): boolean {
  const o = roomOf(g),
    m = g.masts[g.room],
    times = T.hit!.times;
  if (o.job === 'escort') {
    // the way is free as far as the next stone, or the one after it
    g.beat += times;
    g.pal!.run = true;
    g.pal!.far = Math.min(1, g.beat / o.beats.length);
    g.ev.push({ type: 'brave', x: g.pal!.x, z: g.pal!.z });
    return false;
  }
  if (o.job === 'glass' && !g.beat) {
    g.beat++;
    return false;
  }
  if (o.job === 'glass') {
    lay(g, T);
    m.lit = true;
    m.t = 0;
    return false;
  }
  if (o.job === 'thief') {
    g.thief!.stun = 1.6;
    g.thief!.up = 0.2 + g.R() * 0.6;
  }
  if (o.job === 'duel') {
    const c = g.cub!;
    c.st = 'dizzy';
    c.t = 0;
    c.path = [];
  }
  g.beat += times;
  return g.beat >= o.beats.length;
}
/** sand under lightning turns to glass, and so does this sea: the way the bolt went can be walked on */
function lay(g: Game, T: Throw) {
  const p: { x: number; z: number }[] = [];
  let i = T.hit!.from;
  while (i >= 0) {
    p.unshift({ x: T.at[i].x, z: T.at[i].z });
    i = T.links[i].from;
  }
  p.push({ x: g.masts[g.room].x - 1, z: g.masts[g.room].z + 0.5 });
  const out = [p[0]],
    s = [0];
  for (let k = 1; k < p.length; k++) {
    const d = dist(p[k], p[k - 1]),
      n = Math.max(1, Math.round(d / 0.7));
    for (let q = 1; q <= n; q++) {
      out.push({ x: p[k - 1].x + ((p[k].x - p[k - 1].x) * q) / n, z: p[k - 1].z + ((p[k].z - p[k - 1].z) * q) / n });
      s.push(s[s.length - 1] + d / n);
    }
  }
  // what lies on the sand is not needed
  let a = out.findIndex((q) => edge(g, g.room, q.x, q.z, 1.2) > 1);
  a = Math.max(0, a - 2);
  g.glass = { p: out.slice(a), s: s.slice(a).map((v) => v - s[a]), t: 0, wait: 0, gone: 0, under: null };
  g.ev.push({ type: 'glass', x: out[a].x, z: out[a].z, n: out.length - a });
}
/** where the friends are at u of their way: a little round about, so that it is not a line drawn with a ruler */
export function palAt(g: Game, q: Pal, u: number) {
  const w = Math.sin(u * Math.PI) * 3,
    o = { x: q.from[0] + (q.to[0] - q.from[0]) * u + w, z: q.from[1] + (q.to[1] - q.from[1]) * u + w * 0.6 };
  for (const h of g.holes) {
    const d = Math.hypot(o.x - h.x, o.z - h.z) || 0.01;
    if (d < h.r + 0.8) ((o.x = h.x + ((o.x - h.x) / d) * (h.r + 0.8)), (o.z = h.z + ((o.z - h.z) / d) * (h.r + 0.8)));
  }
  return o;
}
/** seconds the glass stands once she is on it (or, if she never comes, in all), and how fast the cracks come after her */
export const GLASSY = 0.9,
  WAITS = 7,
  CRACKS = 6.2;
/** one tick of whatever goes on here. Returns 'done' when the floor is, 'fell' when she went into the water */
export function jobs(g: Game, dt: number): '' | 'done' | 'fell' {
  const p = g.p,
    o = roomOf(g);
  if (g.fight) return '';
  if (g.glass) {
    const G = g.glass,
      off = edge(g, g.room, p.x, p.z, 0.6) > 1 && edge(g, g.room + 1, p.x, p.z, 0.6) > 1;
    G.wait += dt;
    if (off || G.t || G.wait > WAITS) G.t += dt;
    if (G.t > GLASSY) G.gone += CRACKS * dt;
    while (G.s.length && G.s[0] < G.gone) {
      const q = G.p.shift()!;
      G.s.shift();
      g.ev.push({ type: 'crack', x: q.x, z: q.z });
      // the water is where the last piece was: behind her, or under her
      G.under = q;
    }
    if (off && (!G.p.length || (G.under && dist(G.under, p) < 1.3 && dist(G.p[0], p) > 1.2))) {
      g.ev.push({ type: 'splash', x: p.x, z: p.z });
      keepIn(g, p, g.room, 1.4);
      g.glass = null;
      g.masts[g.room].lit = false;
      return 'fell';
    }
    if (!G.p.length) {
      g.glass = null;
      if (edge(g, g.room + 1, p.x, p.z, 0.6) > 1) {
        g.masts[g.room].lit = false;
        return 'fell';
      }
    }
    return '';
  }
  if (g.pal) {
    const q = g.pal;
    if (q.run && g.state === 'play') {
      q.u = Math.min(q.far, q.u + (5 * dt) / (Math.hypot(q.to[0] - q.from[0], q.to[1] - q.from[1]) || 1));
      Object.assign(q, palAt(g, q, q.u));
      q.spot.x = q.x;
      q.spot.z = q.z;
      if (q.u >= q.far) {
        q.run = false;
        if (q.u >= 1) {
          g.ev.push({ type: 'across', x: q.x, z: q.z });
          return 'done';
        }
      }
    }
    return '';
  }
  if (g.thief && g.goal) {
    thief(g, g.thief, dt);
    Object.assign(g.goal.spots[0], { x: g.thief.x, z: g.thief.z, live: g.thief.st !== 'rise' });
  }
  if (g.cub) cub(g, dt);
  return '';
}
/** seconds the thief takes over his first fright: he stands and looks round, and then he hops away from her light, slowly, to be seen */
export const FRIGHT = 1.7;
/** and after so many seconds without a hit he gets tired */
const TIRED = 40;
/** he runs to and fro beside the line with the lamp on his head. From her light he runs away, and quicker: so he can be driven, on to
 *  the chain that lies behind her. The chain has to go past where he is */
function thief(g: Game, e: Ent, dt: number) {
  if (e.st !== 'walk' || e.held) return;
  if (e.stun > 0) {
    e.vx *= 0.9;
    e.vz *= 0.9;
    return;
  }
  const p = g.p,
    lit = p.lit > 0,
    near = dist(e, p) < (lit ? 7 : 5),
    f = g.form,
    // up counts there and back again
    at = (up: number) => {
      const u = 1 - Math.abs(1 - (((up % 2) + 2) % 2));
      return f.line ? beside(g, f, u, 1.7) : { x: f.x + Math.cos(u * 5.6) * roomOf(g).w * 0.62, z: f.z + Math.sin(u * 5.6) * roomOf(g).d * 0.62 };
    };
  if (!e.shy && lit && dist(e, p) < 12) {
    e.shy = FRIGHT;
    g.ev.push({ type: 'squeak', x: e.x, z: e.z });
  }
  e.again = (e.again ?? 0) - dt;
  if (near && (e.again <= 0 || e.shy > 0)) {
    // away from her, whichever way that is
    e.way = dist(at(e.up + 0.12), p) >= dist(at(e.up - 0.12), p) ? 1 : -1;
    e.again = 0.7;
  }
  if (e.shy > 0) {
    e.shy -= dt;
    if (e.shy <= 0) e.shy = -1;
    if (e.shy > FRIGHT - 0.8) {
      e.vx *= 0.8;
      e.vz *= 0.8;
      e.face = Math.atan2(p.z - e.z, p.x - e.x);
      return;
    }
  }
  const slow = e.shy > 0;
  e.up = (e.up + ((e.way ?? 1) * dt * (slow ? 0.8 : near ? 2 : 1) * (g.beatT > TIRED + 8 ? 0.6 : 1)) / 9 + 2) % 2;
  // where they stand all over the floor he runs round among them
  const q = at(e.up),
    dx = q.x - e.x,
    dz = q.z - e.z,
    d = Math.hypot(dx, dz) || 1,
    // the lamp is heavy: whoever has been after him for so long finds him out of breath
    worn = clamp((g.beatT - TIRED) / 15, 0, 1) * 0.5,
    v = Math.min(d * 4, (slow ? 4 : near ? 9.5 : 6.5) * (1 - worn));
  e.vx += ((dx / d) * v - e.vx) * 0.12;
  e.vz += ((dz / d) * v - e.vz) * 0.12;
  e.x += e.vx * dt;
  e.z += e.vz * dt;
  for (const h of g.holes) {
    const q = Math.hypot(e.x - h.x, e.z - h.z) || 0.01;
    if (q < h.r + 1.4) ((e.x = h.x + ((e.x - h.x) / q) * (h.r + 1.4)), (e.z = h.z + ((e.z - h.z) / q) * (h.r + 1.4)));
  }
  keepIn(g, e, g.room, 1.2);
  e.walk += v * dt;
  if (v > 0.6) e.face = Math.atan2(e.vz, e.vx);
}
export const AIM = 2.1;
/** it does what she does: it looks for a way through the same crowd, that way stands on the ground for two seconds, and then it throws.
 *  Whoever throws first through any of them takes it away */
function cub(g: Game, dt: number) {
  const c = g.cub!,
    e = c.e,
    p = g.p;
  if (g.goal) Object.assign(g.goal.spots[0], { x: e.x, z: e.z, live: true });
  c.t += dt;
  if (e.st === 'struck' || e.st === 'rise') return;
  if (c.st === 'flee') {
    // a shake of the head, and then away from her to the nearer side, in leaps, over the edge and into the sea
    const o = roomOf(g),
      side = Math.sign(e.x - o.x || o.x - p.x) || 1;
    // no bolt finds it any more
    e.fly = 1e-6;
    if (c.t < 0.5) return;
    e.face = Math.atan2(0.25, side);
    e.x += side * 11 * dt;
    e.z += 2.6 * dt;
    e.walk += 11 * dt;
    const out = edge(g, g.room, e.x, e.z);
    e.y = out < 1.04 ? 0 : e.y - 9 * dt;
    if (e.y < -2.6) {
      e.st = 'dead';
      g.foes = g.foes.filter((f) => f !== e);
      g.cub = null;
      g.ev.push({ type: 'splash', x: e.x, z: e.z });
    }
    return;
  }
  if (c.st === 'dizzy') {
    e.vx = e.vz = 0;
    if (c.t > (g.isle > 3 ? 1.2 : 2)) away(g);
    return;
  }
  if (c.st === 'trot') {
    const dx = c.tx - e.x,
      dz = c.tz - e.z,
      d = Math.hypot(dx, dz);
    if (d < 0.6 || c.t > (g.isle > 3 ? 1.3 : 2.4)) {
      if (g.state !== 'play' || !g.goal || g.beatT < 0.7 || g.lull > 0) return;
      aim(g);
      return;
    }
    if (e.held) return;
    e.x += (dx / d) * 6.5 * dt;
    e.z += (dz / d) * 6.5 * dt;
    e.walk += 6.5 * dt;
    e.face = Math.atan2(dz, dx);
    return;
  }
  e.face = Math.atan2(p.z - e.z, p.x - e.x);
  if (c.st === 'rest') {
    if (c.t > (g.isle > 3 ? 0.5 : g.kit.hard ? 0.9 : 1.2)) away(g);
    return;
  }
  // ---- it aims
  for (const q of c.path) if (q.st === 'walk') q.held = true;
  const taken = c.path.some((q) => q.st === 'struck' || q.st === 'dead') || g.state !== 'play';
  if (taken) {
    for (const m of g.marks) if (m.kind === 'chain') m.done = true;
    g.ev.push({ type: 'snatch', x: e.x, z: e.z });
    c.path = [];
    c.st = 'dizzy';
    c.t = 0;
  } else if (c.t >= AIM) {
    const at = [{ x: e.x, z: e.z }, ...c.path.map((q) => ({ x: q.x, z: q.z }))];
    g.ev.push({ type: 'rival', x: e.x, z: e.z, at });
    for (const q of c.path) {
      q.st = 'dead';
      g.ev.push({ type: 'burst', x: q.x, z: q.z, kind: q.kind, i: 0, n: 0 });
    }
    c.path = [];
    c.st = 'rest';
    c.t = 0;
  }
}
function away(g: Game) {
  const c = g.cub!;
  // always beside the line, and not where she is
  let q = beside(g, g.form, 0.5, 2.4);
  for (let k = 0; k < 6; k++) {
    const w = beside(g, g.form, 0.12 + g.R() * 0.76, g.R() < 0.5 ? 2.4 : -2.4);
    if (dist(w, g.p) > dist(q, g.p)) q = w;
  }
  keepIn(g, q, g.room, 2);
  c.tx = q.x;
  c.tz = q.z;
  c.st = 'trot';
  c.t = 0;
}
function aim(g: Game) {
  const c = g.cub!,
    pool = g.foes.filter((e) => e.kind === 'murk' && e.st === 'walk' && !e.held);
  c.st = 'aim';
  c.t = 0;
  c.path = [];
  let at: { x: number; z: number } = c.e;
  for (let k = 0; k < 14; k++) {
    let b: Ent | null = null,
      bd = 1e9;
    for (const e of pool) {
      if (c.path.includes(e)) continue;
      const d = dist(e, at);
      if (d > (k ? 5.4 : 9)) continue;
      const w = d * 0.6 + dist(e, g.p);
      if (w < bd) ((bd = w), (b = e));
    }
    // it goes at her, and stops where it would go away from her again
    if (!b || (k > 1 && dist(b, g.p) > dist(at, g.p) + 0.5)) break;
    c.path.push(b);
    at = b;
    if (dist(at, g.p) < 1.5) break;
  }
  // what it throws spreads: wider on the last island
  const r = g.isle > 3 ? 2.7 : 2.2;
  for (const e of c.path) g.marks.push({ x: e.x, z: e.z, r, t: 0, d: AIM, kind: 'chain', on: e });
  // and the last bit, from there to where she stands
  const l = dist(at, g.p),
    n = Math.max(1, Math.ceil(l / 2.6));
  if (l < 9) for (let i = 1; i <= n; i++) g.marks.push({ x: at.x + ((g.p.x - at.x) * i) / n, z: at.z + ((g.p.z - at.z) * i) / n, r, t: 0, d: AIM, kind: 'chain' });
  // while everybody looks at its line, one of the crowd jumps for the nearest way out of it: both come down together, and there is another
  g.pin = true;
  g.biteT = Math.min(g.biteT, 0.45);
  g.ev.push({ type: 'aim', x: c.e.x, z: c.e.z });
}
