// Definitely Not Sheep: the loose flock. Everybody runs where Dora runs, the far ones a blink later, so that a turn goes through
// the flock like a wave; nobody slides, nobody stands in somebody else.
import { clamp } from './sheep-beast.js';
import { MX, MZ, SLOPE, above, across, onThin, riftAt, gapAt, ground, hit, level, onSlope, inGap, inRock, keep, offIsle, onWay, wayOut, type Field } from './sheep-field.js';
import { AIR, CARRY, CHUTE, COME, G, HERD, LEAP, ROLL, SEAT, SHUT, SMALL, WILD, freed, here, join, wrap, type Game } from './sheep-game.js';
import { clear, lead, ways, meets } from './sheep-way.js';

const { sin, cos, sqrt, max, min, abs, atan2, hypot, floor, exp } = Math;
const CELL = 1.9,
  GX = Math.ceil((MX * 2 + 12) / CELL),
  GZ = Math.ceil((MZ * 2 + 12) / CELL),
  heads = new Int32Array(GX * GZ),
  next = new Int32Array(4600),
  /** where each stood before they made room */ wasX = new Float32Array(4600),
  wasZ = new Float32Array(4600),
  /** as far as one is pushed in one tick */ SHOVE = 0.8;
/** where Dora has been going: the last third of a second */
const HIST = 24;
interface Memory {
  vx: Float32Array;
  vz: Float32Array;
  i: number;
}
const past = new WeakMap<Game, Memory>();
/** for things that are neither beast nor Dora */
export function keepOut(f: Field, w: { x: number; z: number }) {
  keep(f, w, 0.6, -1, true);
}
const q = { x: 0, z: 0 };
/** seconds with something in between: then it jumps over it (HOP), or, too far off for that, no longer counts as with her and comes on
 *  its own, and jumps then (JUMP). Together with the jump it is under 3 s */
const HOP = 0.9,
  JUMP = 1.35,
  /** the jump itself */ FLY = 1.05;
/** where one may come down beside her: she herself stands there, or was the last to stand on firm ground */
const home = (g: Game) => (g.b.alt > 0.4 || g.drop > 0 || inRock(g.f, g.p.x, g.p.z) === 1 ? g.safe : g.p);
/** over whatever is in the way, in a silly arc */
export function leap(g: Game, i: number) {
  const { a } = g;
  a.st[i] = LEAP;
  a.t[i] = -0.16 * a.seed[i];
  a.sx[i] = a.x[i];
  a.sy[i] = a.y[i];
  a.sz[i] = a.z[i];
  a.late[i] = 0;
  g.ev.push({ type: 'leap', x: a.x[i], z: a.z[i] });
}
const spot = { x: 0, z: 0 };
function vault(g: Game, i: number, dt: number) {
  const { a, f } = g,
    h = home(g),
    w = a.seed[i] * 71,
    o = min(g.R * 0.8, 7) * sqrt((a.seed[i] * 13) % 1) + 1.5;
  a.t[i] += dt;
  const u = clamp(a.t[i] / FLY, 0, 1);
  spot.x = h.x + cos(w) * o;
  spot.z = h.z + sin(w) * o;
  keep(f, spot, 0.8, 9);
  if (abs(spot.x) > f.hx - 1 || abs(spot.z) > f.hz - 1 || !clear(f, spot.x, spot.z, h.x, h.z)) {
    spot.x = h.x + cos(w) * 0.6;
    spot.z = h.z + sin(w) * 0.6;
  }
  // a wall on the way: up first, and over it, never through
  const w0 = u > 0 && u < 1 && (f.walls.length ? meets(f, a.sx[i], a.sz[i], spot.x, spot.z) : null),
    um = w0 ? clamp(w0.u, 0.3, 0.6) : 0,
    s = w0 ? (u < um ? w0.u * (u / um) ** 1.3 : w0.u + ((1 - w0.u) * (u - um)) / (1 - um)) : u,
    x = a.sx[i] + (spot.x - a.sx[i]) * s,
    z = a.sz[i] + (spot.z - a.sz[i]) * s,
    far = hypot(spot.x - a.sx[i], spot.z - a.sz[i]);
  if (far > 2) a.yaw[i] = atan2(spot.z - a.sz[i], spot.x - a.sx[i]);
  a.vx[i] = (x - a.x[i]) / dt;
  a.vz[i] = (z - a.z[i]) / dt;
  a.x[i] = x;
  a.z[i] = z;
  // over a wall it goes high, over a step it hops
  a.y[i] = a.sy[i] * (1 - u) + (w0 ? (w0.low ? 6.5 : 11 + 3 * a.seed[i]) * (1 - (u < um ? 1 - u / um : (u - um) / (1 - um)) ** 2) : min(17, 5 + far * 0.4) * 4 * u * (1 - u));
  a.roll[i] = -u * Math.PI * 2 * (far > 14 ? 2 : 1);
  a.go[i] = 1;
  a.ph[i] += dt * 30;
  a.size[i] += (a.own[i] - a.size[i]) * 0.12;
  if (u < 1) return;
  a.y[i] = 0;
  a.roll[i] = 0;
  a.vx[i] = a.vz[i] = 0;
  a.vy[i] = 6;
  if ((i & 3) === 0) g.ev.push({ type: 'land', x, z });
  if (a.mine[i]) a.st[i] = HERD;
  else freed(g, i);
}
export function flock(g: Game, dt: number) {
  const { a, p, b, f } = g,
    n = a.n;
  let m = past.get(g);
  if (!m)
    past.set(g, (m = { vx: new Float32Array(HIST), vz: new Float32Array(HIST), i: 0 }));
  m.i = (m.i + 1) % HIST;
  m.vx[m.i] = p.vx;
  m.vz[m.i] = p.vz;
  const v = hypot(p.vx, p.vz),
    run = v > 2,
    R = g.R,
    // the flock's middle trails a little: Dora runs in its front third
    back = run ? min(R * 0.42, 9) : 0,
    e = 1 - exp(-dt * 7),
    room = inRock(f, p.x, p.z);
  g.ax += (p.x - (run ? (p.vx / v) * back : 0) - g.ax) * e + p.vx * dt * (1 - e);
  g.az += (p.z - (run ? (p.vz / v) * back : 0) - g.az) * e + p.vz * dt * (1 - e);
  ways(g.ways, f, p.x, p.z);
  const ax = g.ax,
    az = g.az,
    tame = b.on ? 0 : min(R + 3.5, 22);
  for (let i = 0; i < n; i++) {
    const st = a.st[i];
    if (a.hot[i] > 0) a.hot[i] = max(0, a.hot[i] - dt * 1.6);
    if (st === SEAT || st === CARRY) continue;
    if (st === CHUTE) {
      sail(g, i, dt);
      continue;
    }
    if (st === LEAP) {
      vault(g, i, dt);
      continue;
    }
    if (st === AIR || st === ROLL) {
      tumble(g, i, dt);
      continue;
    }
    let tx = 0,
      tz = 0,
      k = 10;
    const x = a.x[i],
      z = a.z[i];
    if (st === HERD || st === COME) {
      const by = here(g, i),
        // a bird above it: it waits below until she is down again
        up = b.on && b.alt > 0.4;
      // hers and touched by any of them: in (while a beast stands it grows by them, all at once)
      if (st === COME && !b.on && (by || (a.y[i] < 3 && touch(g, i, hypot(x - p.x, z - p.z))))) {
        join(g, i);
        continue;
      }
      if (g.out > 0) {
        // through the gate, all at once
        const e = f.gate,
          // along the way out, and across it
          u = (x - e.x) * e.ux + (z - e.z) * e.uz,
          q = (z - e.z) * e.ux - (x - e.x) * e.uz,
          pu = (p.x - e.x) * e.ux + (p.z - e.z) * e.uz,
          pq = (p.z - e.z) * e.ux - (p.x - e.x) * e.uz,
          inn = u < 2,
          du = (inn ? 6 : pu - 6 - a.seed[i] * 16) - u,
          dq = (inn ? (a.seed[i] - 0.5) * 9 : pq + (((a.seed[i] * 31) % 1) - 0.5) * 24) - q,
          dx = du * e.ux - dq * e.uz,
          dz = du * e.uz + dq * e.ux,
          d = hypot(dx, dz) || 1,
          w = 1 - exp(-dt * 9),
          v = inn ? 27 : min(24, d * 3);
        // the last ones cannot wait
        if (inn && g.out > 3.6 + a.seed[i]) {
          leap(g, i);
          continue;
        }
        a.vx[i] += ((dx / d) * v - a.vx[i]) * w;
        a.vz[i] += ((dz / d) * v - a.vz[i]) * w;
        a.x[i] = x + a.vx[i] * dt;
        a.z[i] = z + a.vz[i] * dt;
        a.y[i] = max(0, a.y[i] - 9 * dt);
        continue;
      }
      if (by) a.late[i] = max(0, a.late[i] - dt * 2);
      else if (!up) a.late[i] += dt;
      // a wall between them and not far: over it, and it is with her all the while
      if (st === HERD && a.late[i] > HOP && hypot(x - p.x, z - p.z) < R + 60) {
        leap(g, i);
        continue;
      }
      if (st === HERD && a.late[i] > HOP) {
        // no longer with her, and nobody says so
        a.st[i] = COME;
        a.mine[i] = 0;
        a.tag[i] = 1;
      }
      if (a.late[i] > JUMP) {
        leap(g, i);
        continue;
      }
      if (f.ledges.length) {
        const l = onSlope(f, x, z);
        if (l) {
          spill(g, i, above(l, x, z));
          continue;
        }
      }
      const dx = ax - x,
        dz = az - z,
        d = sqrt(dx * dx + dz * dz) || 1,
        late = min(HIST - 1, floor((d / 95) * 60 + a.seed[i] * 4)),
        j = (m.i - late + HIST) % HIST,
        s = 0.96 + a.seed[i] * 0.1,
        core = b.on ? 5 + R * 0.3 : R * 0.74;
      tx = m.vx[j] * s;
      tz = m.vz[j] * s;
      // whoever is outside runs in, faster the further
      if (d > core) {
        const w = min(20, (d - core) * 3);
        tx += (dx / d) * w;
        tz += (dz / d) * w;
      } else if (run) {
        tx += dx * 0.35;
        tz += dz * 0.35;
      }
      // (on ice they slide; she never does)
      k = (run ? 12 + a.seed[i] * 6 : 11) * (g.wide > 1.2 ? 0.4 : 1);
      // in the crack they follow it, one behind the other
      const where = inRock(f, x, z);
      if (where === 1) {
        const o = wayOut(f, x, z, room === 2 ? 1 : 0);
        tx = o.x * 24;
        tz = o.z * 24;
        k = 20;
      } else if (where === 2 && room !== 2) {
        const w = onWay(f, x, z);
        const l = w.d || 1;
        tx = ((w.x - x) / l) * 20;
        tz = ((w.z - z) / l) * 20;
      } else if (!by && !up) {
        // round the wall
        const o = lead(g.ways, x, z);
        if (o) {
          tx = o.x * 25;
          tz = o.z * 25;
        }
      }
      const l = hypot(tx, tz);
      if (l > 30) {
        tx *= 30 / l;
        tz *= 30 / l;
      }
      // at the edge they wait until she goes
      if (tz > 0)
        for (const q of f.ledges) {
          const e = above(q, x, z);
          if (e > SLOPE && e < SLOPE + 3 && above(q, p.x, p.z) > SLOPE + 5) tz = min(tz, (e - SLOPE - 1.2) * 4);
        }
    } else {
      // wild: it grazes, wanders, comes along when the flock comes by, and is afraid of beasts
      const dx = x - p.x,
        dz = z - p.z,
        d = hypot(dx, dz) || 1;
      a.t[i] += dt;
      if (st === WILD) {
        if (!b.on && g.drop <= 0 && a.t[i] > 0 && d < tame + 4 && touch(g, i, d)) {
          join(g, i);
          continue;
        }
        if (b.on && d < 13 + b.q!.s * 3) {
          tx = (dx / d) * 11;
          tz = (dz / d) * 11;
        } else if (a.t[i] < 0) {
          const y = a.yaw[i];
          tx = cos(y) * 9;
          tz = sin(y) * 9;
        }
      }
      if (!tx && !tz) {
        const c = g.time * 0.23 + a.seed[i] * 9,
          w = max(0, sin(c * 3 + a.seed[i] * 40) - 0.72) * 5;
        tx = cos(c * 0.7 + a.seed[i] * 50) * w;
        tz = sin(c * 0.7 + a.seed[i] * 50) * w;
      }
      k = 7;
    }
    const w = 1 - exp(-dt * k);
    a.vx[i] += (tx - a.vx[i]) * w;
    a.vz[i] += (tz - a.vz[i]) * w;
    // a hop now and then: when it joins, when the flock sets off
    if (a.y[i] > 0 || a.vy[i] > 0) {
      a.vy[i] -= G * dt;
      a.y[i] = max(0, a.y[i] + a.vy[i] * dt);
      if (a.y[i] <= 0) a.vy[i] = 0;
    }
    a.x[i] = x + a.vx[i] * dt;
    a.z[i] = z + a.vz[i] * dt;
  }
  spread(g);
  for (let i = 0; i < n; i++) {
    const st = a.st[i];
    if (st > HERD && st !== SHUT && st !== COME) continue;
    q.x = a.x[i];
    q.z = a.z[i];
    keep(f, q, 0.6, inRock(f, q.x, q.z) === 1 ? -1 : 9);
    if (!hit) {
      // between the posts of a hole or a gate it is led, and hits nothing
      a.x[i] += clamp(q.x - a.x[i], -0.4, 0.4);
      a.z[i] += clamp(q.z - a.z[i], -0.4, 0.4);
    } else if (hypot(q.x - a.x[i], q.z - a.z[i]) > 2.4 && st !== SHUT && (abs(a.x[i]) > f.hx || abs(a.z[i]) > f.hz)) {
      // outside, and past the post: over the fence with it
      leap(g, i);
      continue;
    } else {
      // to the other side of the rock? then rather where it was
      const far = hypot(q.x - wasX[i], q.z - wasZ[i]) > 3 && inRock(f, wasX[i], wasZ[i]) > 0;
      a.x[i] = far ? wasX[i] : q.x;
      a.z[i] = far ? wasZ[i] : q.z;
    }
    const s = hypot(a.vx[i], a.vz[i]);
    if (s > 1.2)
      a.yaw[i] = wrap(a.yaw[i] + wrap(atan2(a.vz[i], a.vx[i]) - a.yaw[i]) * min(1, dt * 15));
    a.go[i] += (clamp(s / 11, 0, 1) - a.go[i]) * 0.25;
    a.ph[i] += dt * (s * 1.5);
    a.ux[i] *= 0.8;
    a.uz[i] *= 0.8;
    a.roll[i] *= 0.8;
    a.size[i] += (a.own[i] - a.size[i]) * 0.12;
  }
}
/** over the edge, head first */
function spill(g: Game, i: number, e: number) {
  const { a } = g,
    r = a.seed[i];
  if (a.vz[i] < 0 && e < 1.5) {
    // from below nobody gets up
    a.z[i] += e + 0.05;
    a.vz[i] = 0;
    return;
  }
  a.st[i] = AIR;
  a.t[i] = 0;
  a.vz[i] = 13 + 7 * r;
  a.vx[i] = a.vx[i] * 0.6 + (((r * 17) % 1) - 0.5) * 7;
  a.vy[i] = 3 + 6 * ((r * 29) % 1);
  a.spin[i] = 5 + 8 * ((r * 11) % 1);
  g.fall = G;
}
/** a wild one comes along when the flock (or Dora) really reaches it */
function touch(g: Game, i: number, d: number) {
  const { a } = g;
  if (d < 6 && clear(g.f, a.x[i], a.z[i], g.p.x, g.p.z)) return true;
  // only a few are asked each tick
  if ((i + g.tick) % 6) return false;
  const x = a.x[i],
    z = a.z[i],
    cx = floor((x + MX + 6) / CELL),
    cz = floor((z + MZ + 6) / CELL);
  for (let u = -2; u <= 2; u++)
    for (let w = -2; w <= 2; w++) {
      const c = (cz + w) * GX + cx + u;
      if (c < 0 || c >= heads.length) continue;
      for (let j = heads[c] - 1; j >= 0; j = next[j] - 1)
        if (a.st[j] === HERD && (a.x[j] - x) ** 2 + (a.z[j] - z) ** 2 < 12 && clear(g.f, x, z, a.x[j], a.z[j])) return true;
    }
  return false;
}
/** nobody inside anybody */
function spread(g: Game) {
  const { a, p, b } = g;
  heads.fill(0);
  for (let i = 0; i < a.n; i++) {
    wasX[i] = a.x[i];
    wasZ[i] = a.z[i];
    const s = a.st[i];
    if (s === SEAT || (s >= CARRY && s !== COME) || ((s === AIR || s === ROLL) && a.y[i] > 1)) continue;
    const cx = clamp(floor((a.x[i] + MX + 6) / CELL), 0, GX - 1),
      cz = clamp(floor((a.z[i] + MZ + 6) / CELL), 0, GZ - 1),
      c = cz * GX + cx;
    next[i] = heads[c];
    heads[c] = i + 1;
  }
  const bub = b.on ? 0 : 2.7;
  for (let i = 0; i < a.n; i++) {
    const s = a.st[i];
    if (s === SEAT || (s >= CARRY && s !== COME) || ((s === AIR || s === ROLL) && a.y[i] > 1)) continue;
    const cx = clamp(floor((a.x[i] + MX + 6) / CELL), 0, GX - 1),
      cz = clamp(floor((a.z[i] + MZ + 6) / CELL), 0, GZ - 1);
    let x = a.x[i],
      z = a.z[i],
      many = 0;
    for (let w = -1; w <= 1; w++)
      for (let u = -1; u <= 1; u++) {
        const X = cx + u,
          Z = cz + w;
        if (X < 0 || Z < 0 || X >= GX || Z >= GZ) continue;
        // (the last of a cell comes first; and where hundreds are crammed into one pen, a few dozen neighbours are enough)
        for (let j = heads[Z * GX + X] - 1; j > i && many < 48; j = next[j] - 1, many++) {
          const dx = x - a.x[j],
            dz = z - a.z[j],
            d2 = dx * dx + dz * dz,
            // two small ones stand closer
            m = a.kin[i] + a.kin[j] ? 0.7 * ((a.kin[i] ? SMALL : 1) + (a.kin[j] ? SMALL : 1)) : 1.4 * g.wide;
          if (d2 >= m * m) continue;
          const d = sqrt(d2) || 0.01,
            // a little play, or a standing flock never comes to rest
            k = ((m - d) / d) * (d < m * 0.82 ? 0.3 : 0.1),
            ex = dx * k,
            ez = dz * k;
          // those who are shut up stay where they are, whoever pushes past
          const t = a.st[j];
          if ((s === SHUT) !== (t === SHUT)) {
            if (s === SHUT) {
              a.x[j] -= ex * 2;
              a.z[j] -= ez * 2;
            } else {
              x += ex * 2;
              z += ez * 2;
            }
            continue;
          }
          x += ex;
          z += ez;
          a.x[j] -= ex;
          a.z[j] -= ez;
        }
      }
    if (bub) {
      // she has room round her: one must always see her
      const dx = x - p.x,
        dz = z - p.z,
        d = hypot(dx, dz) || 0.1;
      if (d < bub) {
        x += (dx / d) * (bub - d) * 0.4;
        z += (dz / d) * (bub - d) * 0.4;
      }
    }
    a.x[i] = x;
    a.z[i] = z;
  }
  // many who land on one spot push each other apart, but nobody through a wall
  for (let i = 0; i < a.n; i++) {
    const dx = a.x[i] - wasX[i],
      dz = a.z[i] - wasZ[i],
      d = hypot(dx, dz);
    if (d > SHOVE) {
      a.x[i] = wasX[i] + (dx / d) * SHOVE;
      a.z[i] = wasZ[i] + (dz / d) * SHOVE;
    }
  }
}
/** under its own wool: up with a jolt, head over heels, then it hangs, swings and comes down where Dora comes down */
function sail(g: Game, i: number, dt: number) {
  const { a } = g;
  a.t[i] += dt;
  const t = a.t[i],
    left = g.sail + 0.1 + a.seed[i] * 0.4 - t;
  if (t < 0.25) {
    a.vy[i] -= 20 * dt;
    a.roll[i] -= a.spin[i] * dt;
  } else {
    const k = 1 / max(left, dt),
      e = min(1, dt * 5);
    a.vx[i] += ((a.sx[i] - a.x[i]) * k - a.vx[i]) * e;
    a.vz[i] += ((a.sz[i] - a.z[i]) * k - a.vz[i]) * e;
    a.vy[i] += (-a.y[i] * k - a.vy[i]) * e;
    a.roll[i] = wrap(a.roll[i]) * (1 - e);
    a.ux[i] = 0.35 * sin(t * 5 + a.seed[i] * 6);
    a.uz[i] = 0.25 * cos(t * 4 + a.seed[i] * 9);
  }
  a.x[i] += a.vx[i] * dt;
  a.y[i] = max(0, a.y[i] + a.vy[i] * dt);
  a.z[i] += a.vz[i] * dt;
  a.go[i] = 1;
  a.ph[i] += dt * 22;
  a.size[i] += (a.own[i] - a.size[i]) * 0.12;
  if (left <= 0) {
    a.x[i] = a.sx[i];
    a.z[i] = a.sz[i];
    a.y[i] = 0;
    a.vx[i] = a.vz[i] = 0;
    a.vy[i] = 5;
    a.st[i] = HERD;
    a.roll[i] = 0;
    if ((i & 7) === 0) g.ev.push({ type: 'land', x: a.x[i], z: a.z[i] });
  }
}
/** thrown: it flies, lands, rolls over once and runs */
function tumble(g: Game, i: number, dt: number) {
  const { a, b, f } = g;
  if (a.st[i] === AIR) {
    a.vy[i] -= g.fall * dt;
    if (a.mine[i] && g.glide > 0) {
      // still hers in the air: the whole wave bends where she goes
      const e = 3.2 * dt;
      a.vx[i] += (g.p.vx * 1.12 - a.vx[i]) * e;
      a.vz[i] += (g.p.vz * 1.12 - a.vz[i]) * e;
    }
    const ox = a.x[i],
      oz = a.z[i];
    a.x[i] += a.vx[i] * dt;
    a.y[i] += a.vy[i] * dt;
    a.z[i] += a.vz[i] * dt;
    a.roll[i] -= a.spin[i] * dt;
    // the ground falls away under it: it stays as high as it was
    if (f.ledges.length) a.y[i] += max(-1, ground(f, ox, oz) - ground(f, a.x[i], a.z[i]));
    q.x = a.x[i];
    q.z = a.z[i];
    keep(f, q, 0.6, -1, true, a.y[i]);
    if (a.mine[i] && !b.on && !clear(f, q.x, q.z, g.p.x, g.p.z) && !(f.ledges.length && level(f, q.x, q.z) < level(f, g.p.x, g.p.z))) {
      // off the wall it goes, back to her side; and who is on the wrong one jumps
      if (clear(f, ox, oz, g.p.x, g.p.z)) {
        q.x = ox;
        q.z = oz;
        a.vx[i] *= -0.35;
        a.vz[i] *= -0.35;
      } else {
        leap(g, i);
        return;
      }
    }
    a.x[i] = q.x;
    a.z[i] = q.z;
    a.ux[i] *= 0.92;
    a.uz[i] *= 0.92;
    if (a.y[i] <= 0) {
      if (inGap(f, a.x[i], a.z[i])) {
        if (a.y[i] > -12) return;
        // off an island: up again on the nearest one, hers at her side
        if (offIsle(f, a.x[i], a.z[i])) {
          const o = a.mine[i] && !offIsle(f, g.p.x, g.p.z) ? { x: g.p.x, z: g.p.z, r: 6 } : f.isles.reduce((b, q) => (hypot(q.x - a.x[i], q.z - a.z[i]) - q.r < hypot(b.x - a.x[i], b.z - a.z[i]) - b.r ? q : b)),
            w = a.mine[i] ? g.rnd() * 6.283 : atan2(a.z[i] - o.z, a.x[i] - o.x);
          a.x[i] = o.x + cos(w) * (o.r - 3);
          a.z[i] = o.z + sin(w) * (o.r - 3);
          a.y[i] = 0.1;
          a.vx[i] = -cos(w) * 5;
          a.vz[i] = -sin(w) * 5;
          a.vy[i] = 13;
          return;
        }
        // out of a crack, on her side of it; off a crust that does not carry it
        const e = riftAt(f, a.x[i], a.z[i]),
          t = e ? null : onThin(f, a.x[i], a.z[i]);
        if (e || t) {
          if (e) a.z[i] += (across(e, g.p.x, g.p.z) > 0 ? 1 : -1) * (e.half + 1.5) - across(e, a.x[i], a.z[i]);
          else {
            const d = hypot(a.x[i] - t!.x, a.z[i] - t!.z) || 1;
            a.x[i] = t!.x + ((a.x[i] - t!.x) / d) * (t!.r + 1);
            a.z[i] = t!.z + ((a.z[i] - t!.z) / d) * (t!.r + 1);
          }
          a.y[i] = 0.1;
          a.vx[i] *= 0.2;
          a.vz[i] = 0;
          a.vy[i] = 13;
          return;
        }
        // it climbs out again, on Dora's side if it is hers
        const c = gapAt(f, a.x[i], a.z[i])!,
          mine = a.mine[i],
          r = mine && hypot(g.p.x - c.x, g.p.z - c.z) < c.r0 + 2 ? c.r0 - 2 : c.r1 + 2,
          w = mine ? atan2(g.p.z - c.z, g.p.x - c.x) + (g.rnd() - 0.5) * 1.1 : atan2(a.z[i] - c.z, a.x[i] - c.x);
        a.x[i] = c.x + cos(w) * r;
        a.z[i] = c.z + sin(w) * r;
        a.y[i] = 0.1;
        a.vx[i] = cos(w) * (r > c.r0 ? 5 : -5);
        a.vz[i] = sin(w) * (r > c.r0 ? 5 : -5);
        a.vy[i] = 13;
        return;
      }
      a.y[i] = 0;
      if ((i & 7) === 0) g.ev.push({ type: 'land', x: a.x[i], z: a.z[i] });
      if (a.vy[i] < -13) {
        a.vy[i] *= -0.32;
        a.vx[i] *= 0.82;
        a.vz[i] *= 0.82;
        a.spin[i] *= 0.8;
      } else {
        a.st[i] = ROLL;
        a.late[i] = 0;
        a.vy[i] = 0;
        a.spin[i] = 0.1 + a.seed[i] * 0.2;
      }
    }
    return;
  }
  // rolls on to its feet
  a.spin[i] -= dt;
  const v = hypot(a.vx[i], a.vz[i]),
    left = wrap(a.roll[i]);
  a.roll[i] = abs(left) < 0.35 ? left * 0.7 : a.roll[i] - (5 + v * 0.55) * dt;
  a.vx[i] *= 1 - 1.6 * dt;
  a.vz[i] *= 1 - 1.6 * dt;
  a.x[i] += a.vx[i] * dt;
  a.z[i] += a.vz[i] * dt;
  q.x = a.x[i];
  q.z = a.z[i];
  keep(f, q, 0.6, inRock(f, q.x, q.z) === 1 ? -1 : 9);
  a.x[i] = q.x;
  a.z[i] = q.z;
  a.size[i] += (a.own[i] - a.size[i]) * 0.12;
  // rolling on the other side of a wall is time away from her as well
  a.late[i] = a.mine[i] && !here(g, i) ? a.late[i] + dt : 0;
  if (a.spin[i] <= 0) {
    a.st[i] = a.mine[i] ? HERD : WILD;
    a.vy[i] = 4.5 + 3 * a.seed[i];
    if (v > 2) a.yaw[i] = atan2(a.vz[i], a.vx[i]);
    // a lost one runs off first
    if (!a.mine[i]) a.t[i] = -0.7;
  }
}
