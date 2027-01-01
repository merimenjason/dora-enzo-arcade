// Definitely Not Sheep: what else moves: barrels and crates, Dora and Enzo, the bells and the gate.
import { FR, SNAKE, clamp, smooth } from './sheep-beast.js';
import { doorAt, inBarn, inGap } from './sheep-field.js';
import { keepOut, leap } from './sheep-flock.js';
import { tiptoe } from './sheep-latch.js';
import { clear } from './sheep-way.js';
import { COME, G, HERD, LEAP, SHUT, WILD, freed, here, toGate, watched, wrap, type Game } from './sheep-game.js';
import { drop } from './sheep-sleep.js';
import { letGo } from './sheep-wolves.js';

const { sin, cos, sqrt, max, min, PI, hypot } = Math;
/** washing, pans and the fire: whoever runs through them, small or enormous, gets an answer */
export function toys(g: Game, dt: number) {
  const v = hypot(g.p.vx, g.p.vz),
    r = g.b.on ? 5 + 4 * (g.b.q?.s ?? 1) : g.R + 3;
  g.toys.forEach((q, i) => {
    q.t += dt;
    if (v < 5 || q.t < 1.1 || g.b.alt > 6 || hypot(q.x - g.p.x, q.z - g.p.z) > r) return;
    Object.assign(q, { t: 0, vx: g.p.vx, vz: g.p.vz });
    g.ev.push({ type: 'toy', x: q.x, z: q.z, i });
  });
}
export function props(g: Game, dt: number) {
  const { p } = g,
    R = g.b.on ? 0 : g.R + 1.2,
    v = hypot(p.vx, p.vz);
  for (const o of g.props) {
    // so many wool shoulders push a barrel along
    if (R && o.y < 0.5) {
      const dx = o.x - p.x,
        dz = o.z - p.z,
        d = hypot(dx, dz) || 1;
      if (d < R) {
        const out = 5 + 7 * (1 - d / R),
          to = v * 1.05 * max(0, (dx * p.vx + dz * p.vz) / (d * (v || 1)));
        o.vx = (dx / d) * (out + to);
        o.vz = (dz / d) * (out + to);
        o.spin = o.vx * 0.12;
      }
    }
    if (o.y <= 0 && !o.vx && !o.vz) continue;
    o.vy -= G * dt;
    o.x += o.vx * dt;
    o.y += o.vy * dt;
    o.z += o.vz * dt;
    o.tip += o.spin * dt;
    o.yaw += o.spin * dt * 0.3;
    if (o.y <= 0) {
      if (inGap(g.f, o.x, o.z)) {
        // gone; another one is brought
        if (o.y > -14) continue;
        o.x = clamp(g.place.start.x + (g.rnd() - 0.5) * 60, 6 - g.f.hx, g.f.hx - 6);
        o.z = g.place.start.z + (g.rnd() - 0.5) * 20;
        o.y = 16;
        o.vx = o.vz = o.vy = 0;
        continue;
      }
      o.y = 0;
      if (o.vy < -9) {
        o.vy *= -0.4;
        o.vx *= 0.7;
        o.vz *= 0.7;
      } else {
        o.vy = 0;
        const k = Math.exp(-dt * 6);
        o.vx *= k;
        o.vz *= k;
        o.spin *= k;
        o.tip += wrap(-o.tip) * min(1, dt * 6);
        if (hypot(o.vx, o.vz) < 0.3) o.vx = o.vz = 0;
      }
    }
    keepOut(g.f, o);
  }
}
/** Dora rides between the horns, on the snake's head, on the crane's back; Enzo further behind */
const RIDE: [number, number, number, number][][] = [
  [
    // she on the shoulders, he on the head between the horns
    [0, 0.6, 8, 0],
    [3, 4.7, 7.5, 0],
  ],
  [
    // she right behind its head, where the neck comes down; he on the head behind its eyes
    [-6.4, 0, 0.9, 0],
    [FR, -0.75, 1.15, 0],
  ],
  [
    [1, 1.9, 7.7, 0],
    [5, 3.75, 13.4, 0],
  ],
  [
    // everybody: she on its brow, he behind her, where the curls are
    [3, 7.2, 10.5, 0],
    [3, 5.5, 10.2, 0],
  ],
];
/** the last one that is hers and not with her: behind it he pushes */
function fetch(g: Game): { x: number; z: number } | null {
  const { a, p } = g;
  let d = 0,
    o = -1;
  for (let i = 0; i < a.n; i++) {
    if (!(a.st[i] === COME || (a.st[i] === HERD && a.mine[i] && a.late[i] > 0.15))) continue;
    const e = hypot(a.x[i] - p.x, a.z[i] - p.z);
    if (e > d && e < 70) {
      d = e;
      o = i;
    }
  }
  if (o < 0) return null;
  if (g.enzoOf !== 1) g.ev.push({ type: 'whistle' });
  g.enzoOf = 1;
  g.enzoT = 0.5;
  return { x: a.x[o] + ((a.x[o] - p.x) / (d || 1)) * 1.6, z: a.z[o] + ((a.z[o] - p.z) / (d || 1)) * 1.6 };
}
export function riders(g: Game, dt: number, mv: boolean) {
  const { b, p } = g;
  if ((g.enzoT -= dt) <= 0) g.enzoOf = 0;
  for (let k = 0; k < 2; k++) {
    const d = k ? g.enzo : g.dora;
    // with a flock of his own he is nobody's rider
    if (k && g.siege?.on) continue;
    if (!k && g.slope && (g.slope.out || g.slope.roll?.dora)) {
      // down there all by herself
      const o = g.slope.d,
        v = hypot(o.vx, o.vz);
      d.up = 0;
      d.j = 1;
      d.y = max(0, d.y - (d.y > 0.01 ? 26 * dt : 0));
      const u = min(1, dt * 14);
      Object.assign(d, { vx: o.vx, vy: 0, vz: o.vz, x: d.y > 0 ? d.x + (o.x - d.x) * u : o.x, z: d.y > 0 ? d.z + (o.z - d.z) * u : o.z, yaw: o.yaw });
      d.go += ((v > 1 ? 1 : 0) - d.go) * min(1, dt * 14);
      d.ph += v * dt * 1.05;
      continue;
    }
    if (k && g.sneak) {
      // on tiptoe to the latch
      const o = tiptoe(g);
      d.up = b.on ? 1 : 0;
      d.j = 1;
      Object.assign(d, { vx: (o.x - d.x) / dt, vy: (o.y - d.y) / dt, vz: (o.z - d.z) / dt, x: o.x, y: o.y, z: o.z, go: 1 });
      d.yaw = wrap(d.yaw + wrap(o.yaw - d.yaw) * min(1, dt * 18));
      d.ph += dt * 13;
      g.enzoHas = 0;
      continue;
    }
    if (b.on !== d.up > 0.5) {
      d.up = b.on ? 1 : 0;
      d.j = 0;
      d.fx = d.x;
      d.fy = d.y;
      d.fz = d.z;
      // down as fast as those they sat on
      d.T = b.on ? b.T * 0.95 : g.drop > 0 ? g.sail : clamp(sqrt((2 * d.y) / g.fall) + 0.12, 0.3, 0.75);
    }
    d.j = min(1, d.j + dt / d.T);
    // the start goes with them, or they hang in the air while the others run off below
    d.fx += p.vx * dt;
    d.fz += p.vz * dt;
    let x,
      y,
      z,
      yaw = p.yaw;
    if (b.on) {
      const q = b.q!,
        sn = b.kind === SNAKE,
        [b0, rx, ry] = RIDE[b.all ? 3 : b.kind][k],
        // below 0: so many of its thicknesses behind the head
        bn = b0 < 0 ? min(FR - 2, Math.round(((-b0 * q.r) / q.len) * 33)) : b0,
        o = bn * 12,
        M = b.M,
        s = sn ? 1 : q.s,
        X = sn ? (bn === FR ? rx * q.r : (-bn / 33) * q.len) : rx * s,
        Y = sn ? ry * q.r : ry * s,
        add = 0.45;
      x = M[o] * X + M[o + 1] * Y + M[o + 3];
      y = M[o + 4] * X + M[o + 5] * Y + M[o + 7] + add;
      z = M[o + 8] * X + M[o + 9] * Y + M[o + 11];
      yaw = p.yaw;
    } else if (k) {
      // he runs at the tail of the flock, and where somebody has stayed behind, there he is
      const o = fetch(g),
        v = hypot(p.vx, p.vz) || 1;
      if (d.j < 1) {
        x = p.x - cos(p.yaw - 0.6) * 3.4;
        z = p.z - sin(p.yaw - 0.6) * 3.4;
      } else {
        const tail = g.R + 1.4,
          tx = o ? o.x : v > 3 ? g.ax - (p.vx / v) * tail : g.dora.x - cos(p.yaw - 0.6) * 3.4,
          tz = o ? o.z : v > 3 ? g.az - (p.vz / v) * tail : g.dora.z - sin(p.yaw - 0.6) * 3.4,
          far = hypot(tx - d.x, tz - d.z),
          go = min(far, min(33, far * 5 + 4) * dt) / (far || 1);
        x = d.x + (tx - d.x) * go;
        z = d.z + (tz - d.z) * go;
        if (far > 1) yaw = Math.atan2(tz - d.z, tx - d.x);
        // there: one under his arm, and back with it
        if (o && far < 3) g.enzoHas = 1.6;
      }
      if (!o) g.enzoHas = max(0, g.enzoHas - dt);
      y = 0;
      if (hypot(x - d.x, z - d.z) < 0.02) yaw = p.yaw;
    } else {
      x = p.x;
      y = g.hop;
      z = p.z;
      yaw = p.yaw;
    }
    const ox = d.x,
      oy = d.y,
      oz = d.z;
    if (d.j < 1) {
      const u = d.j,
        e = u * (2 - u),
        sail = !b.on && d.T === g.sail,
        hop = b.on ? 1 : sail ? 3.5 : min(1.6, 0.5 + d.fy * 0.15);
      d.x = d.fx + (x - d.fx) * e;
      d.z = d.fz + (z - d.fz) * e;
      d.y = d.fy + (y - d.fy) * (b.on ? smooth(u) : sail ? u : u * u) + sin(u * PI) * hop;
    } else {
      d.x = x;
      d.y = y;
      d.z = z;
    }
    d.vx = (d.x - ox) / dt;
    d.vy = (d.y - oy) / dt;
    d.vz = (d.z - oz) / dt;
    d.yaw = wrap(d.yaw + wrap(yaw - d.yaw) * min(1, dt * 18));
    const v = b.on ? 0 : hypot(d.vx, d.vz);
    d.go += ((k ? (v > 2 ? 1 : 0) : mv && !b.on ? 1 : 0) - d.go) * min(1, dt * 14);
    d.ph += v * dt * 1.05;
  }
}
/** a bell of the road: here she stands again if the flock is scattered. And it is heard everywhere: whoever is lost comes home at once, out
 *  of any pen and out of any wolf's arms */
export function ring(g: Game, i: number, far = false) {
  const q = g.bells[i],
    { a, p } = g;
  let home = 0;
  q.rung = true;
  q.t = 0;
  for (const k of g.packs)
    for (const w of k.w) {
      if (w.arms.length) drop(g, w);
      if (w.prey >= 0) letGo(g, w);
    }
  for (let k = 0; k < a.n; k++)
    if (a.tag[k] && !a.mine[k]) {
      home++;
      if (a.st[k] === SHUT || a.st[k] === WILD || a.st[k] === COME) {
        a.st[k] = COME;
        leap(g, k);
      }
    }
  g.road.bell = far ? { x: p.x, z: p.z, n: g.count } : { x: q.x, z: q.z, n: g.count };
  g.ev.push({ type: 'bell', i, left: 0, home });
}
export function bells(g: Game, dt: number) {
  const { p, b } = g,
    d = toGate(g);
  if (g.done) g.done += dt;
  // the end is where the way goes on, and only when she walks there
  if (watched(g) && !g.at && d < 11 && b.alt < 0.5) {
    g.at = true;
    g.out = dt;
    g.ev.push({ type: 'leave' });
  } else if (g.at && !g.out && d > 27) g.at = false;
  g.bells.forEach((q, i) => {
    q.t += dt;
    // on a needle: only the strike gets there
    if (g.hooks.some((h) => h.kind === 'rope' && h.of === i)) return;
    const e = b.on ? 5 + (b.kind === SNAKE ? 2 : b.q!.s * 3) : 4.5;
    if (hypot(q.x - p.x, q.z - p.z) > (g.place.id ? e + 13 : e) || b.alt > 3) return;
    if (g.place.id && !clear(g.f, q.x, q.z, p.x, p.z)) return;
    // not through the shut door
    const o = doorAt(g.f, q.x, q.z);
    if (o && inBarn(g.f, q.x, q.z) && hypot(o.x - q.x, o.z - q.z) < 26) return;
    // once more, as soon as somebody is lost
    if (g.place.id && q.rung && q.t > 4 && g.tick % 20 === 0) for (let k = 0; k < g.a.n; k++) if (g.a.tag[k] && !g.a.mine[k] && !here(g, k) && g.a.st[k] !== LEAP) return ring(g, i);
    if (!q.rung) {
      q.rung = true;
      q.t = 0;
      const left = g.bells.filter((o) => !o.rung).length;
      // on the road a bell is where she stands again if the flock is scattered
      if (g.place.id) {
        ring(g, i);
        return;
      }
      g.stats.bells.push(Math.round(g.time * 10) / 10);
      g.ev.push({ type: 'bell', i, left });
      // whoever grazes round it hears it and comes along
      for (let k = 0; k < g.a.n; k++) if (g.a.st[k] === WILD && hypot(g.a.x[k] - q.x, g.a.z[k] - q.z) < 24) freed(g, k);
      if (!left && !g.done) {
        g.done = dt;
        g.f.gate.open = true;
        g.ev.push({ type: 'done' });
      }
    } else if (q.t > 2.2 && hypot(p.vx, p.vz) > 6) q.t = 1;
  });
}
