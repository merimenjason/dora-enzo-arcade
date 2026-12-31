// Lend Me Your Thunder: the five beasts. Each one decides where the end of the chain has to be, and moves it, and shows that well ahead.
import { fair, spared, COMING, beatOf, clamp, dist, edge, ent, finale, gripOf, keepIn, poolAt, roomOf, zOf, type Beast, type Game, type Mark, type Spot } from './thunder-state.js';

import { touches } from './thunder-path.js';
import { placeOf } from './thunder-foes.js';
const TAU = Math.PI * 2,
  FAR = 3,
  smooth = (u: number) => u * u * (3 - 2 * u);
/** how high the first joint sits, and how many joints there are up to the top */
const BONES: Record<Beast['kind'], number> = { elk: 10, bell: 5, heron: 10, eel: 13, storm: 9 };
export const TIPS = 5;
export function makeBeast(g: Game): Beast {
  const k = g.L.id,
    o = g.L.fight,
    z = zOf(FAR),
    b: Beast = { kind: k, st: g.fight ? 'fight' : 'far', t: 0, i: 0, x: o.x, z: z - 9, spots: [], limb: -1, lt: 0, ld: 1, fx: 0, fz: 0, gx: 0, gz: 0, next: 5, turn: 0, look: 0, a: -1.2, dir: 1, bones: BONES[k], feet: [[-10, -1], [0.5, -5.5], [10, 0]], turned: false, tt: 0, seq: 0, wx: 0 },
    s = (id: number, x: number, dz: number, y = 0.6, live = true): Spot => ({ id, x: o.x + x, y, z: z + dz, live });
  if (k === 'elk') b.spots = [s(0, -6.5, -4), s(1, 6.5, -4)];
  if (k === 'bell') b.spots = [s(0, 0, -4, 13)];
  if (k === 'heron') b.spots = [s(0, 3, -3)];
  if (k === 'eel') {
    b.spots = [s(0, 0, 0)];
    [b.spots[0].x, b.spots[0].z] = rim(g, b.a);
  }
  if (k === 'storm') b.spots = [s(0, -7, -2), s(1, 7, 1)];
  return b;
}
/** each string keeps to its own third of the floor */
const THIRD = [
  [-15, -5],
  [-4, 4],
  [5, 15],
];
/** what hangs from the bell: three strings of beads, and each is a chain in itself */
export function strings(g: Game) {
  g.beads = [];
  if (g.L.id !== 'bell' || g.b.turned) return;
  g.b.feet.forEach((_, limb) => {
    for (let up = 0; up < TIPS; up++) g.beads.push(ent(g, 'bead', 0, 0, { limb, up, st: 'walk', r: 0.6 }));
  });
  hang(g);
}
const swayX = (g: Game, i: number) => Math.sin(g.time * 0.5 + i * 2.1) * 1.5,
  swayZ = (g: Game, i: number) => Math.cos(g.time * 0.43 + i) * 0.9;
function hang(g: Game) {
  const b = g.b,
    o = g.L.fight,
    zc = zOf(FAR);
  for (const e of g.beads) {
    const [fx, fz] = b.feet[e.limb],
      u = e.up / TIPS;
    let x = o.x + fx + swayX(g, e.limb),
      z = zc + fz + swayZ(g, e.limb),
      lift = 0;
    if (b.limb === e.limb) {
      // up, over to where it will come down, and down again
      const v = clamp(b.lt / b.ld, 0, 1),
        k = v < 0.82 ? smooth(v / 0.82) : 1;
      lift = v < 0.82 ? Math.sin(Math.min(1, v / 0.4) * Math.PI * 0.5) * 7 : 7 * (1 - (v - 0.82) / 0.18);
      x += (b.gx - x) * k;
      z += (b.gz - z) * k;
    }
    const tx = b.x + (e.limb - 1) * 4.5,
      tz = b.z + 5;
    e.x = x + (tx - x) * smooth(u);
    e.z = z + (tz - z) * smooth(u);
    e.y = 0.7 + lift * (1 - u) + u * 11.5;
    e.st = b.st === 'fight' && !(b.limb === e.limb) ? 'walk' : 'rise';
    e.t = 1;
  }
}
/** how long a blow is seen before it falls: shorter with the later beasts, but never under a second */
const seen = (g: Game, d: number) => Math.max(1.1, d * g.L.fury[1]);
const mark = (g: Game, x: number, z: number, r: number, d: number, kind: Mark['kind']) => {
  const q = { x, z };
  keepIn(g, q, g.room, 1);
  const R = r * g.L.fury[2];
  if (kind !== 'bolt' && !fair(g, q.x, q.z, R)) {
    // she holds a bolt and could not get away: it comes down beside her
    const o = g.L.fight,
      a = Math.atan2(zOf(FAR) - g.p.z, o.x - g.p.x);
    for (let k = 0; k < 8; k++) {
      const w = a + (k % 2 ? 1 : -1) * ((k + 1) >> 1) * (Math.PI / 4),
        t = { x: g.p.x + Math.cos(w) * (R + 0.8), z: g.p.z + Math.sin(w) * (R + 0.8) };
      keepIn(g, t, g.room, 1);
      Object.assign(q, t);
      if (Math.hypot(t.x - g.p.x, t.z - g.p.z) > R + 0.3) break;
    }
  }
  g.marks.push({ x: q.x, z: q.z, r: kind === 'bolt' ? r : R, t: 0, d: kind === 'bolt' ? d : seen(g, d), kind });
  return q;
};
/** and one of the crowd goes for the way out of it, from the third island on */
const pin = (g: Game) => {
  if (g.isle < 2 || !g.marks.length) return;
  g.pin = true;
  g.biteT = Math.min(g.biteT, 0.25);
};
/** the four that were beaten stand round the last floor: each of them is worth ten */
export function giants(g: Game) {
  g.giants = [
    [-14.5, -7.5],
    [-5.6, -10.6],
    [5.6, -10.6],
    [14.5, -7.5],
  ].map(([x, z], i) => ent(g, 'giant', g.L.fight.x + x, zOf(FAR) + z, { st: 'walk', y: 4.5, limb: i }));
  g.ev.push({ type: 'friends' });
}
/** where on the rim the eel's head is */
export function rim(g: Game, a: number, out = 1.05): [number, number] {
  const o = g.L.fight,
    c = Math.cos(a),
    s = Math.sin(a),
    k = Math.pow(Math.abs(c) ** 3 + Math.abs(s) ** 3, -1 / 3);
  return [o.x + c * k * o.w * out, zOf(FAR) + s * k * o.d * out];
}
/** one tick of a fight */
export function beast(g: Game, dt: number) {
  const b = g.b,
    p = g.p,
    o = g.L.fight,
    zc = zOf(FAR);
  b.t += dt;
  b.look += (clamp((p.x - b.x) / 14, -1, 1) - b.look) * 0.03;
  if (b.st === 'far' || b.st === 'down') return;
  if (b.st === 'reel' && b.t > 1.7) {
    b.st = 'fight';
    b.t = 0;
    // the heron does not wait: whoever stays at its foot is pecked
    b.next = b.kind === 'heron' ? 1.2 : 2.6;
    g.ev.push({ type: 'roar', x: b.x, z: b.z });
  }
  if (b.st === 'fall') {
    if (b.t > 3.6) {
      b.st = 'down';
      b.t = 0;
    }
    return;
  }
  const fight = b.st === 'fight' && g.state === 'play';
  if (b.limb >= 0) {
    b.lt += dt;
    // the wind of its wings
    if (b.kind === 'heron' && b.turned) b.wx = b.seq * 2.6 * Math.sin(clamp(b.lt / b.ld, 0, 1) * Math.PI);
    // the eel swims to the place that is marked, and there its head comes out
    if (b.kind === 'eel') b.a = b.fx + (b.gx - b.fx) * smooth(clamp(b.lt / b.ld, 0, 1));
    if (b.kind === 'storm') {
      const s = b.spots[b.limb],
        k = smooth(clamp(b.lt / b.ld, 0, 1));
      s.x = b.fx + (b.gx - b.fx) * k;
      s.z = b.fz + (b.gz - b.fz) * k;
    }
    // its ring is there before it is: whatever goes past from now on hits it when it comes
    if ((b.kind === 'elk' || b.kind === 'heron') && !b.spots[b.limb].live && b.ld - b.lt <= COMING.leg) Object.assign(b.spots[b.limb], { x: b.gx, z: b.gz, live: true });
    if (b.kind === 'eel' && !b.spots[0].live && b.ld - b.lt <= COMING.eel) {
      b.spots[0].live = true;
      g.ev.push({ type: 'boil', x: b.spots[0].x, z: b.spots[0].z });
    }
    if (b.lt >= b.ld) {
      if (b.kind === 'elk' || b.kind === 'heron') {
        const s = b.spots[b.limb];
        s.x = b.gx;
        s.z = b.gz;
        s.live = true;
      }
      if (b.kind === 'eel') b.spots[0].live = true;
      // it hangs where it came down
      if (b.kind === 'bell') b.feet[b.limb] = [b.gx - o.x - swayX(g, b.limb), b.gz - zc - swayZ(g, b.limb)];
      b.limb = -1;
    }
  }
  b.tt = clamp(b.tt + (b.turned ? dt / 1.6 : 0), 0, 1);
  b.wx *= 1 - Math.min(1, dt * 1.5);
  if (b.kind === 'bell') {
    if (b.turned) {
      // she stands on her head, and turns like a top: her crown wanders slowly round the floor
      const s = b.spots[0],
        a = b.a;
      if (!g.p.lit && !g.throws.length) b.a += dt * 0.32;
      s.x += (o.x + Math.cos(a) * 7 - s.x) * Math.min(1, dt * 2.5);
      s.z += (zc - 1 + Math.sin(a) * 4.2 - s.z) * Math.min(1, dt * 2.5);
    } else hang(g);
  }
  if (b.kind === 'heron') {
    // the water runs to the leg it stands on
    const q = g.pools[0],
      s = b.spots[0];
    if (q) {
      q.gx = b.limb >= 0 && b.lt > b.ld * 0.5 ? b.gx : s.x;
      q.gz = b.limb >= 0 && b.lt > b.ld * 0.5 ? b.gz : s.z;
    }
  }
  if (!fight) return;
  b.next -= dt * (g.kit.hard ? 1.25 : 1) * g.L.pace * g.L.fury[0];
  // the line stands somewhere else now: the eel comes to it, whatever she is doing, for there is nothing to be had where it is
  if (b.kind === 'eel' && b.limb < 0 && !beatOf(g).moth && g.beatT > 0.3 && !g.throws.length && !g.hit && !Array.from({ length: g.form.n }, (_, i) => placeOf(g, i)).some((q) => Math.hypot(q.x - b.spots[0].x, q.z - b.spots[0].z) < 5.8)) {
    swim(g, haven(g, b.a), 1.7);
    b.next = 4;
    return;
  }
  // nothing begins under her while she looks at her own bolt
  if (b.next > 0 || g.lull > 0 || spared(g) > 1.05) return;
  // while she holds a bolt, or one flies, nothing it could go to walks away. The other hoof may well come down
  const busy = p.hold || g.throws.length > 0,
    want = g.hit?.spot ?? (g.path.links.length ? b.spots.find((q) => g.path.links.some((l) => touches(g, l.e, q))) : undefined);
  if (busy && g.throws.some((t) => t.hit)) return;
  if (busy && (b.kind === 'heron' || b.kind === 'eel')) {
    // it stays where it is, and strikes at her from there
    mark(g, p.x, p.z, 2.2, 1.6, b.kind === 'eel' ? 'coil' : 'peck');
    b.next = 4.4;
    pin(g);
    g.ev.push({ type: 'jab', x: p.x, z: p.z });
    return;
  }
  if (b.kind === 'elk') {
    let n = b.turn++ % 2;
    if (busy && want === b.spots[n]) n = 1 - n;
    const s = b.spots[n],
      side = n ? 1 : -1,
      // past its half it rears, and the hooves come down three times running, left and right in turns
      quick = b.turned,
      q = mark(g, quick ? p.x + side * 1.2 : clamp(p.x, o.x + (side > 0 ? (busy ? -9 : 3) : -13), o.x + (side > 0 ? 13 : busy ? 9 : -3)), clamp(p.z, zc - 7, zc + 8.5), 3, quick ? 1.3 : 1.7, 'stamp');
    if (quick && b.seq <= 0) {
      b.seq = 3;
      g.ev.push({ type: 'rear', x: b.x, z: b.z });
    }
    lift(g, n, s, q, seen(g, quick ? 1.3 : 1.7));
    b.next = quick && --b.seq > 0 ? 1.45 : quick ? 4.6 : 5.6 - Math.min(b.i, 6) * 0.3;
  } else if (b.kind === 'heron') {
    const s = b.spots[0],
      side = s.x > o.x ? -1 : 1;
    if (b.turned) {
      // up and away, over her head with the wind, and down on the other side
      const q = { x: o.x + side * (5 + g.R() * 4), z: zc - 4 + g.R() * 6 };
      keepIn(g, q, 3, 2);
      for (let i = 0; i < 4; i++) {
        const u = (i + 0.5) / 4;
        mark(g, s.x + (q.x - s.x) * u, p.z, 2.3, 1.4 + u, 'peck');
      }
      b.seq = side;
      lift(g, 0, s, q, 2.8);
      pin(g);
      b.next = 7.4;
      g.ev.push({ type: 'wind', i: side, x: b.x, z: b.z });
    } else {
      const q = mark(g, clamp(p.x, o.x + (side > 0 ? 3 : -13), o.x + (side > 0 ? 13 : -3)), clamp(p.z, zc - 7, zc + 5), 2.6, 1.7, 'stamp');
      lift(g, 0, s, q, seen(g, 1.7));
      pin(g);
      b.next = 6.5 - Math.min(b.i, 6) * 0.35;
    }
  } else if (b.kind === 'bell' && b.turned) {
    // her strings stand up and swing round: one after another they whip across the floor from her crown outwards
    const s = b.spots[0],
      a = Math.atan2(p.z - s.z, p.x - s.x) + (b.seq % 3 ? 0.62 * (b.seq % 3 === 1 ? 1 : -1) : 0);
    for (let k = 0; k < 4; k++) {
      const x = s.x + Math.cos(a) * (3.6 + k * 3.6),
        z = s.z + Math.sin(a) * (3.6 + k * 3.6);
      if (edge(g, 3, x, z, 0.5) < 1) mark(g, x, z, 1.9, 1.35 + k * 0.1, 'sting');
    }
    b.seq++;
    b.next = b.seq % 3 ? 0.8 : 4;
    g.ev.push({ type: 'whip', a, x: s.x, z: s.z });
  } else if (b.kind === 'bell') {
    let n = b.turn++ % 3;
    if (busy) for (let k = 0; k < 3 && g.path.links.some((l) => l.e.kind === 'bead' && l.e.limb === n); k++) n = (n + 1) % 3;
    if (busy && g.path.links.some((l) => l.e.kind === 'bead' && l.e.limb === n)) return;
    const q = mark(g, clamp(p.x, o.x + THIRD[n][0], o.x + THIRD[n][1]), p.z, 2.6, 1.8, 'sting');
    b.limb = n;
    b.lt = 0;
    b.ld = seen(g, 1.8);
    b.gx = q.x;
    b.gz = q.z;
    b.next = 6.5 - Math.min(b.i, 6) * 0.35;
    g.ev.push({ type: 'lift', i: n, x: q.x, z: q.z });
  } else if (b.kind === 'eel') {
    if (b.turned && b.seq++ % 2 === 0) {
      // it closes the ring: its back comes up all round her, and then closer. There is one way out, and it is one the keys can go
      const out = Math.round(Math.atan2(zc - p.z, o.x - p.x) / (Math.PI / 4)) * (Math.PI / 4);
      for (const [r0, n, d] of [[6.4, 9, 1.4], [2.9, 5, 2.1]])
        for (let i = 0; i < n; i++) {
          const a = out + ((i + 1) / (n + 1)) * TAU;
          if (Math.abs(Math.atan2(Math.sin(a - out), Math.cos(a - out))) < 0.5) continue;
          const x = p.x + Math.cos(a) * r0,
            z = p.z + Math.sin(a) * r0;
          if (edge(g, 3, x, z, 0.5) < 1) g.marks.push({ x, z, r: 1.9, t: 0, d, kind: 'coil' });
        }
      g.marks.push({ x: p.x, z: p.z, r: 1.9, t: 0, d: 2.5, kind: 'coil' });
      b.next = 4;
      g.ev.push({ type: 'close', x: p.x, z: p.z });
      return;
    }
    // it goes under, its back breaks through along a line, and the next place for its head is marked
    const a = Math.atan2(p.z - zc, p.x - o.x) + 0.6;
    for (let i = -1; i < 2; i++) mark(g, p.x + Math.cos(a) * i * 5, p.z + Math.sin(a) * i * 4, 1.8, 1.5 + (i + 1) * 0.22, 'coil');
    swim(g, haven(g, b.a), 2.4);
    pin(g);
    b.next = 6.6 - Math.min(b.i, 8) * 0.25;
  } else if (b.turned && !g.shade && b.seq++ % 2 === 0 && !finale(g)) {
    // it looks at her
    g.marks.push({ x: o.x + (p.x > o.x ? -8 : 8), z: zc, r: 2.7, t: 0, d: 1.5, kind: 'gaze', who: g.time + 7 });
    b.next = 5;
    g.ev.push({ type: 'gaze', x: b.x, z: b.z });
  } else {
    // the storm throws its own: the one in the colour of the bolt can be caught with the rod up. It never comes down where she
    // stands, but some steps away, on the side where there is more room
    let n = b.turn++ % 2;
    if ((busy && want === b.spots[n]) || (g.goal?.spots.length === 1 && g.goal.spots[0] === b.spots[n] && (busy || beatOf(g).leg === 'guard'))) n = 1 - n;
    const a = Math.atan2(zc - p.z, o.x - p.x) + (g.R() - 0.5) * 1.9,
      c = { x: p.x + Math.cos(a) * 6, z: p.z + Math.sin(a) * 6 };
    keepIn(g, c, g.room, 2);
    // the first time there is only the bright one, to look at and to catch
    if (b.turn > 1) mark(g, p.x, p.z, 2.4, 1.6, 'stamp');
    mark(g, c.x, c.z, 2.4, b.turn > 1 ? 1.9 : 3, 'bolt');
    pin(g);
    const s = b.spots[n],
      q = { x: o.x + (n ? 1 : -1) * (2 + g.R() * 10), z: zc - 6 + g.R() * 11 };
    keepIn(g, q, g.room, 2);
    b.limb = n;
    b.lt = 0;
    b.ld = 3;
    b.fx = s.x;
    b.fz = s.z;
    b.gx = q.x;
    b.gz = q.z;
    // whoever sees the bright one for the first time has time to read what it is
    b.next = b.turn > 1 ? 6 - Math.min(b.i, 9) * 0.25 : 4 * g.L.pace * g.L.fury[0];
    g.ev.push({ type: 'lift', i: n, x: s.x, z: s.z });
  }
}
/** the head goes under, and comes up again over there */
function swim(g: Game, to: number, ld: number) {
  const b = g.b,
    s = b.spots[0];
  b.dir = Math.sign(to - b.a) || 1;
  b.fx = b.a;
  b.gx = to;
  b.limb = 0;
  b.lt = 0;
  b.ld = ld;
  [s.x, s.z] = rim(g, to);
  s.live = false;
  g.ev.push({ type: 'lift', i: 0, x: s.x, z: s.z });
}
/** a place on the rim that the line comes near, and that is not where the head is now */
function haven(g: Game, was: number) {
  const ps = Array.from({ length: g.form.n }, (_, i) => placeOf(g, i));
  let to = -1.5,
    bw = 1e9;
  for (let k = 0; k < 24; k++) {
    const a = -0.1 - g.R() * 2.95,
      [x, z] = rim(g, a),
      w = Math.max(5, Math.min(...ps.map((q) => Math.hypot(q.x - x, q.z - z)))) + (Math.abs(a - was) < 0.7 ? 3 : 0) + g.R();
    if (w < bw) ((bw = w), (to = a));
  }
  return to;
}
/** a leg goes up, and where it comes down is marked */
function lift(g: Game, n: number, s: Spot, q: { x: number; z: number }, ld: number) {
  const b = g.b;
  b.limb = n;
  b.lt = 0;
  b.ld = ld;
  b.fx = s.x;
  b.fz = s.z;
  b.gx = q.x;
  b.gz = q.z;
  s.live = false;
  g.ev.push({ type: 'lift', i: n, x: s.x, z: s.z, tx: q.x, tz: q.z });
}
/** a chain has gone all the way up */
export function wound(g: Game, times = 1) {
  const b = g.b,
    n = roomOf(g).beats.length,
    was = b.i;
  // the last throw of all is one by itself
  b.i = Math.min(b.i + times, g.stage === 9 && was < n - 1 ? n - 1 : n);
  const last = b.i >= n;
  b.t = 0;
  b.limb = -1;
  b.st = last ? 'fall' : 'reel';
  for (const s of b.spots) s.live = true;
  if (b.kind === 'eel') [b.spots[0].x, b.spots[0].z] = rim(g, b.a);
  g.marks.length = 0;
  g.slow = last ? 1.1 : 0.5;
  g.slowTo = last ? 0.3 : 0.45;
  if (!last) {
    if (!b.turned && b.i >= g.L.turn) {
      b.turned = true;
      b.seq = 0;
      if (b.kind === 'bell') {
        g.beads = [];
        b.spots[0].x = g.L.fight.x;
        b.spots[0].z = zOf(FAR) - 3;
        b.spots[0].y = 1;
        b.a = -1.5;
      }
      g.ev.push({ type: 'turn', x: b.x, z: b.z });
    }
    if (b.kind === 'heron') {
      const o = g.L.fight;
      b.spots[0].x = o.x + (b.i % 2 ? -6 : 6);
      b.spots[0].z = zOf(FAR) - 3 + b.i;
    }
  }
  return last;
}
export { TAU, dist, edge, gripOf, poolAt };
