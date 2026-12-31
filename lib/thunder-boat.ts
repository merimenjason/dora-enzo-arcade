// Lend Me Your Thunder: the nights on the boat, one before every island from the second on. The boat sails by itself; she runs on the
// deck and throws from there. The sea has a rule of its own each time: a swell that lifts the murk up and hides them again, a drowned town
// where only the ship's own mast closes the gap between two rows of roofs and a wave comes over the rail when its bell tolls, the back of the Eel that comes up in arches and goes down
// again, and spouts, with the first bolts out of the sky to be caught.
import { formOf, muster } from './thunder-foes.js';
import { along, places, runs, type Line } from './thunder-shapes.js';
import { RAIL } from './thunder-shape-it.js';
import { beatOf, clamp, edge, ent, fair, needOf, roomOf, swell, under, type Ask, type Form, type Game, type Goal, type Sail, type Spot, type Throw } from './thunder-state.js';

/** how far a crowd in the water spreads round the boat */
const WATER = { x: 0, w: 15.8, d: 11.2 },
  /** what stands in the sea in groups is so far apart */ APART = 28,
  /** a group is worth throwing at from here to there */ FROM = -9,
  PAST = 8;
/** where the mast of the boat stands, how high the roofs are, and how high the swell goes */
export const MASTZ = -0.6,
  ROOF = 1.4,
  SWELL = 1.45;
/** what a bolt out of the sky adds */
export const SKY = 8;
/** the back of the Eel: the water boils, it comes up, stands and goes down */
export const BOIL = 1.3,
  STANDS = 5.2,
  /** and it trembles so long before it goes */ SOON = 1.1;
/** the three lanterns of the boat, by the kerb: where one stands to light them */
export const LANTERNS: [x: number, z: number][] = [[-4.7, 3.1], [2.7, -2.7], [4.7, 3.1]],
  /** and so near one has to be */ TOUCH = 1.7,
  /** the Eel looks over the rail for so long */ HUSH = 6.4,
  /** where one stands to catch whoever jumps, and how near */ RAILX = 6,
  CATCHES = 2.6;
/** the bell of the town tolls, and a wave comes over the rail of the side where she is: whoever stands within this round stands in it */
export const SURGE = { x: 8.6, r: 9.4, d: 2 };
/** before which street of the drowned town somebody sits on a roof, and before which crowd of the others something happens */
const ASKS: Record<Sail['sea'], [first: number, then: number]> = { swell: [99, 99], town: [2, 4], backs: [2, 5], spouts: [2, 4] },
  /** so much more water lies before such a street */ MORE = 24;
/** how far the street n lies behind the one before it */
const gapAt = (S: Sail, n: number) => APART + (S.sea === 'town' && ASKS.town.includes(n) ? MORE : 0);
/** where the k-th street or buoy from here on is */
export const aheadAt = (S: Sail, k: number) => {
  let z = S.at;
  for (let i = 1; i <= k; i++) z -= gapAt(S, S.n + i);
  return z;
};
export const backUp = (q: { t: number; up: number }) => q.t > BOIL && q.t < BOIL + q.up;

export const makeSail = (g: Game): Sail => {
  const sea = g.L.boat!.sea;
  return { sea, v: 5, way: 0, dir: 1, high: sea === 'swell' ? 1 : 0, at: -16, n: 0, iron: sea === 'town' ? ent(g, 'iron', 0, MASTZ, { y: 7.2, worth: 1, st: 'walk' }) : null, backs: [], spouts: sea === 'spouts' ? [{ a: 0, t: 0.7, r: 12.5 }] : [], next: 3, done: [], ask: null, asked: 0, aboard: [] };
};
/** two rows of roofs with a gap between them that is as wide as the boat. z counts from the gap */
export function street(flip: number, n: number): Form {
  const c: [number, number][][] = [
      // the far end lies beside the stern, and the row comes back to the hull at the gap
      [[-11.4, 7.6], [-15.4, 7.4], [-16.6, 3.6], [-14.4, -0.4], [-9.7, 0]],
      [[9.7, 0], [14.2, -0.8], [16.4, -5.4], [16.8, -11], [15, -16.5]],
    ],
    p: [number, number][] = [];
  let gap: [number, number] = [0, 0];
  const s: number[] = [];
  c.forEach((row, r) => {
    row.forEach((q, i) => {
      const a = row[Math.max(0, i - 1)];
      for (let k = i ? 1 : 8; k <= 8; k++) {
        const x = (a[0] + ((q[0] - a[0]) * k) / 8) * (flip & 1 ? -1 : 1),
          z = a[1] + ((q[1] - a[1]) * k) / 8,
          l = p.length ? Math.hypot(x - p[p.length - 1][0], z - p[p.length - 1][1]) : 0;
        if (r && !i) gap = [s[s.length - 1], s[s.length - 1] + l];
        s.push((s[s.length - 1] ?? 0) + l);
        p.push([x, z]);
      }
    });
  });
  const line: Line = { p, s, len: s[s.length - 1], loop: false, gap },
    at = places(line, n, 0);
  return { shape: 'line', line, pts: [], at, run: runs(at), n: at.length, t: 0, x: 0, z: 0, k: 1, sea: true, bend: [] };
}
/** the crowd and the goal of what comes next */
export function setSail(g: Game) {
  const b = beatOf(g),
    S = g.sail!,
    G: Goal = { need: needOf(g, b.need), steps: [], spots: [], all: false, r: 4.6, key: `s${g.isle}.${g.beat}` },
    spot = (x: number, y: number, z: number, id = 0): Spot => ({ id, x, y, z, live: true });
  g.goal = G;
  let f: Form;
  if (S.sea === 'town') {
    f = street(S.n & 1, b.n);
    f.z = S.at;
    const e = along(f.line!, f.line!.len);
    G.spots = [spot(e[0] - Math.sign(e[0]) * 2.4, 4.4, S.at + e[1] - 2)];
  } else {
    f = formOf(g, b.shape, b.n, b.flip, b.cuts, WATER);
    f.sea = true;
    f.z = 0;
    if (S.sea === 'swell') {
      // half way the wind turns, and the swell with it
      S.dir = g.beat < roomOf(g).beats.length / 2 ? 1 : -1;
      G.spots = [spot((S.n % 2 ? -1 : 1) * 12.4, 2, S.at)];
    } else if (S.sea === 'backs') {
      G.each = true;
      G.r = 3.6;
      S.backs = [];
      G.spots = [0, 1, 2].map((i) => ({ ...spot(0, 2.6, 0, i), live: false }));
      [0, 1, 2].forEach((i) => rise(g, f, i, i * 1.5));
    } else G.spots = S.spouts.map((_, i) => spot(0, 3, 0, i));
  }
  muster(g, f);
  G.steps = [G.need];
  if (S.sea === 'spouts') G.steps.push(G.need + 10, G.need + 20);
  else if (!G.each) {
    G.steps.push(Math.min(2 * G.need, Math.max(G.need + 3, Math.round((f.n + (S.iron ? 1 : 0)) * 0.9))));
    if (2.6 * G.need <= f.n) G.steps.push(Math.max(G.steps[1] + 3, Math.round(f.n * 0.85)));
  }
}
/** the Eel's back comes up at another part of the line: the three of them never close together */
function rise(g: Game, f: Form, i: number, wait: number) {
  if (!f.line) {
    // no line of their own: the arch stands by the rail, where they will line up
    // on both sides and over the bow, never before the eye
    const a = Math.PI * 0.72 + ((i + 0.15 + 0.7 * g.R()) / 3) * Math.PI * 1.56,
      o = roomOf(g),
      k = edge(g, 0, o.x + Math.cos(a), Math.sin(a)) || 1;
    g.sail!.backs[i] = { x: o.x + (Math.cos(a) / k) * RAIL, z: (Math.sin(a) / k) * RAIL, a, t: -wait, up: STANDS + 2.6 };
    return;
  }
  const u = (i + 0.2 + 0.6 * g.R()) / 3,
    s = (f.at[0] ?? 0) + u * ((f.at[f.at.length - 1] ?? 1) - (f.at[0] ?? 0)),
    a = along(f.line!, s - 0.5),
    b = along(f.line!, s + 0.5);
  g.sail!.backs[i] = { x: f.x + (a[0] + b[0]) / 2, z: f.z + (a[1] + b[1]) / 2, a: Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2, t: -wait, up: STANDS };
}
/** one tick of the sea */
export function sails(g: Game, dt: number) {
  const S = g.sail!,
    G = g.goal,
    p = g.p,
    busy = p.lit > 0 || g.throws.length > 0,
    live = g.state === 'play';
  // it goes by quickly while there is nothing to do, and slowly while there is
  const want = !live ? 2.5 : S.ask?.kind === 'save' && !S.ask.ok && Math.abs(S.ask.z) < 9 ? 3.4 : G && S.at > FROM ? (S.sea === 'town' ? (busy ? 0.8 : 1.5) : busy ? 0.4 : 1.15) : 7;
  S.v += (want - S.v) * (1 - Math.exp(-dt * (want > S.v ? 1.6 : 3)));
  const d = S.v * dt;
  S.way += d;
  const drift = S.sea === 'swell' || S.sea === 'town';
  if (drift) {
    S.at += d;
    if (S.sea === 'town') {
      g.form.z += d;
      for (const e of g.foes) if (e.st !== 'leap') e.z += d;
      for (const T of g.throws) for (const q of T.at) if (q.y < 7) q.z += d;
    }
    if (G) {
      G.spots[0].z += d;
      // they keep near the buoy
      if (S.sea === 'swell' && !p.lit) g.form.z += (clamp(S.at, -9, 9) * 0.4 - g.form.z) * (1 - Math.exp(-dt));
    }
    // nobody threw in time: there is another one
    if (live && G && S.at > PAST && !busy) miss(g);
  }
  for (const q of S.done) ((q.z += d), (q.t += dt));
  S.done = S.done.filter((q) => q.z < 40);
  if (S.sea === 'swell') {
    // the swell dies down before it runs the other way
    const way = g.beat < roomOf(g).beats.length / 2 ? 1 : -1;
    S.high = clamp(S.high + (S.dir === way ? dt : -dt), 0, 1);
  }
  for (const e of g.foes) {
    if (e.st !== 'leap') e.y = S.sea === 'town' ? ROOF + 0.8 : 0.1 + swell(g, e.x) * SWELL + (e.held ? 0.4 : 0);
    // how far it has gone under
    e.up += ((under(g, e) ? 1 : 0) - e.up) * (1 - Math.exp(-dt * 9));
  }
  // round the mast, not through it
  const m = Math.hypot(p.x, p.z - MASTZ) || 0.01;
  if (m < 1 && !p.ride) {
    p.x += (p.x / m) * (1 - m);
    p.z += ((p.z - MASTZ) / m) * (1 - m);
    // and whoever runs straight at it slides past, on the side she is nearer to
    const nx = p.x,
      nz = p.z - MASTZ,
      into = -(p.vx * nx + p.vz * nz),
      s = Math.sign(p.vx * -nz + p.vz * nx + nx * -nz * 0.01) || 1;
    if (into > 0) ((p.x += -nz * s * into * 0.8 * dt), (p.z += nx * s * into * 0.8 * dt));
  }
  for (const q of S.aboard) q.t += dt;
  if (!live) return;
  if (S.ask) asks(g, S.ask, dt, d);
  if (S.sea === 'backs' && G) {
    S.backs.forEach((q, i) => {
      const was = backUp(q);
      q.t += dt;
      const on = backUp(q);
      if (on && !was) g.ev.push({ type: 'arch', x: q.x, z: q.z });
      if (q.t > BOIL + q.up + 1) rise(g, g.form, i, 0.4 + g.R());
      Object.assign(G.spots[i], { x: S.backs[i].x, z: S.backs[i].z, live: on });
    });
  }
  if (S.sea === 'spouts' && G)
    S.spouts.forEach((q, i) => {
      // it wanders to and fro round the bow, never before the eye, and all but stands still while she holds a bolt
      q.t += dt * (busy ? 0.05 : 0.3);
      q.a = -Math.PI / 2 + 1.85 * Math.sin(q.t);
      Object.assign(G.spots[i], { x: Math.cos(q.a) * q.r * 1.05, z: Math.sin(q.a) * q.r * 0.76 });
    });
  if (!G || (g.beatT < 1 && S.sea !== 'town')) return;
  S.next -= dt;
  if (S.next > 0 || (g.lull > 0 && S.sea !== 'spouts')) return;
  if (S.sea === 'spouts') {
    // a bolt is on its way: never where she is, and never too far to run to
    S.next = p.lit ? 1 : 1.7;
    let x = 0,
      z = 0;
    for (let k = 0; k < 20; k++) {
      x = (g.R() - 0.5) * 11;
      z = (g.R() - 0.5) * 7.4;
      const e = Math.hypot(x - p.x, z - p.z);
      if (e > 3 && e < 8 && !g.marks.some((m) => m.kind === 'bolt' && Math.hypot(m.x - x, m.z - z) < 3)) break;
    }
    g.marks.push({ x, z, r: 2.1, t: 0, d: 1.55, kind: 'bolt' });
  } else if (S.sea === 'backs') {
    // its tail comes down across the deck
    S.next = 4 + g.R() * 1.6;
    const a = g.R() * Math.PI;
    for (const k of [-2, -1, 0, 1, 2]) {
      const x = p.x + Math.cos(a) * k * 3,
        z = p.z + Math.sin(a) * k * 3;
      if (Math.abs(x) < 9 && Math.abs(z) < 7 && fair(g, x, z, 1.7)) g.marks.push({ x, z, r: 1.7, t: 0, d: 1.5, kind: 'snap' });
    }
    g.ev.push({ type: 'tail', x: p.x, z: p.z, a });
  } else if (S.sea === 'town' && S.n > 0 && !S.ask && S.at > -20) {
    // once for every street: then the bell is silent, and she has the deck to herself
    S.next = 99;
    const side = Math.abs(p.x) < 1 ? (g.R() < 0.5 ? -1 : 1) : Math.sign(p.x);
    g.marks.push({ x: side * SURGE.x, z: 0, r: SURGE.r, t: 0, d: SURGE.d, kind: 'surge' });
    g.ev.push({ type: 'toll', x: side * 6, z: 0, side });
  } else S.next = 1;
}
/** what happens between two crowds */
function asks(g: Game, A: Ask, dt: number, d: number) {
  const S = g.sail!,
    p = g.p,
    was = A.t,
    done = (n: number) => {
      g.won += n;
      g.ev.push({ type: 'pay', n, x: p.x, z: p.z });
    };
  A.t += dt;
  if (was < 0 && A.t >= 0) g.ev.push({ type: 'ask', kind: A.kind, x: A.side * 9, z: A.z, i: S.asked });
  if (A.kind === 'save') {
    // the roof drifts by at the speed of the boat, and whoever sits on it jumps when she is there
    A.z += d;
    if (Math.abs(A.z) < 5.5 && p.flat <= 0 && Math.hypot(p.x - A.side * RAILX, p.z - clamp(A.z, -3.6, 3.6)) < CATCHES) {
      A.ok = true;
      S.aboard.push({ side: A.side, swam: false, t: 0 });
      g.ev.push({ type: 'aboard', x: A.side * RAILX, z: clamp(A.z, -3.6, 3.6), n: 1 });
      done(20);
      S.ask = null;
    } else if (A.z > 7) {
      // nobody there: then they swim, and climb up at the stern by themselves
      S.aboard.push({ side: A.side, swam: true, t: 0 });
      g.ev.push({ type: 'aboard', x: A.side * 5, z: 6, n: 0 });
      S.ask = null;
    }
    return;
  }
  // for these two the next crowd waits
  g.beatT = Math.min(g.beatT, -0.9);
  if (A.t < 0) return;
  if (A.kind === 'hush') {
    if (was < 0) {
      g.marks.push({ x: A.side * 6.5, z: 2, r: 2.3, t: 0, d: 1.15, kind: 'gaze', who: g.time + HUSH });
      A.z = 0;
    }
    if (A.t > HUSH) {
      A.ok = true;
      g.ev.push({ type: 'hushed', x: A.side * 9, z: 0 });
      done(20);
      S.ask = null;
    }
    return;
  }
  LANTERNS.forEach(([x, z], i) => {
    if (A.lit[i] || !(p.lit || A.t > 25) || Math.hypot(p.x - x, p.z - z) > (A.t > 25 ? 99 : TOUCH)) return;
    A.lit[i] = true;
    g.ev.push({ type: 'lantern', x, z, i, n: A.lit.filter(Boolean).length });
  });
  if (A.lit.every(Boolean)) {
    A.ok = true;
    done(20);
    S.ask = null;
  }
}
/** the group is past, and the next one is on its way: the same number again */
function miss(g: Game) {
  g.ev.push({ type: 'past', x: g.goal!.spots[0].x, z: g.goal!.spots[0].z });
  g.goal = null;
  g.beatT = -0.2;
  onward(g);
}
/** to the next group, buoy or steeple */
function onward(g: Game) {
  const S = g.sail!;
  S.n++;
  if (g.beat < roomOf(g).beats.length && S.asked < 2 && S.n >= ASKS[S.sea][S.asked] && !(S.sea === 'backs' && beatOf(g).moth)) {
    S.asked++;
    S.ask = { kind: S.sea === 'town' ? 'save' : S.sea === 'backs' ? 'hush' : 'lamps', t: -1.1, side: (S.asked + (g.seed & 1)) % 2 ? 1 : -1, z: S.at - MORE - 3, lit: [false, false, false], ok: false };
  }
  if (S.sea !== 'town' && S.sea !== 'swell') return;
  S.at -= gapAt(S, S.n);
  // the bell is heard before the street is there: the wave is over when it is worth throwing
  S.next = 0.05 + g.R() * 0.5;
  if (S.sea === 'town')
    // whoever sat on these roofs goes under with them
    for (const f of g.foes) if (f.st !== 'struck' && f.st !== 'dead') ((f.st = 'dead'), g.ev.push({ type: 'burst', x: f.x, z: f.z, kind: f.kind, i: 0, n: 0 }));
}
/** a chain got there. True if this was the last of it */
export function moored(g: Game, T: Throw): boolean {
  const S = g.sail!;
  for (const h of T.hit!.all) {
    S.done.push({ x: h.spot.x, z: h.spot.z, t: 0 });
    if (S.sea === 'backs') S.backs[h.spot.id].t = 99;
  }
  if (S.sea === 'backs') S.backs = [];
  g.beat += T.hit!.times;
  onward(g);
  return g.beat >= roomOf(g).beats.length;
}
/** seconds until the next crowd stands there */
export const nextIn = (g: Game) => (g.sail!.sea === 'town' || g.sail!.sea === 'swell' ? -1.6 : -0.9);
export { APART, swell, under };
