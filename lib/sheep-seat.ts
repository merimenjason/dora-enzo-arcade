// Definitely Not Sheep: who takes which place in the beast, and how everybody gets there and holds on. Typed arrays, no page.
import { PALE, SNAKE, clamp, smooth, type Seats } from './sheep-beast.js';
import { SMALL, wrap, type Herd } from './sheep-game.js';

const { sin, cos, sqrt, max, min, abs, PI, atan2, floor } = Math;
// ---- becoming ----
/** Everybody finds a seat: slices from front to back, in each slice from left to right, then neighbours change places as long
 *  as that makes the ways shorter. Short ways do not cross. Whoever stands far out climbs higher: the near ones stand first */
export function assign(...o: Parameters<typeof assigner>) {
  for (const k of assigner(...o)) void k;
}
/** the same in bites: thousands at once must not cost a picture. slots = only these seats, for a herd of two sizes */
export function* assigner(
  a: Herd,
  list: number[],
  now: Float32Array,
  q: Seats,
  who: Int16Array,
  x: number,
  z: number,
  yaw: number,
  rnd: () => number,
  slots?: number[],
): Generator<void> {
  const n = list.length,
    at = slots ?? Array.from({ length: n }, (_, i) => i),
    c = cos(yaw),
    s = sin(yaw),
    F = new Float32Array(n),
    L = new Float32Array(n),
    F2 = new Float32Array(n),
    L2 = new Float32Array(n),
    H = new Float32Array(n),
    O = new Float32Array(n),
    I = Array.from({ length: n }, (_, i) => i),
    K = Array.from({ length: n }, (_, i) => i);
  for (let i = 0; i < n; i++) {
    const w = list[i],
      dx = a.x[w] - x,
      dz = a.z[w] - z,
      ex = now[at[i] * 7] - x,
      ez = now[at[i] * 7 + 2] - z;
    F[i] = dx * c + dz * s;
    L[i] = -dx * s + dz * c;
    O[i] = sqrt(dx * dx + dz * dz);
    F2[i] = ex * c + ez * s;
    L2[i] = -ex * s + ez * c;
    H[i] = q.high[at[i]];
  }
  I.sort((u, v) => F[u] - F[v]);
  K.sort((u, v) => F2[u] - F2[v]);
  if (n > 1500) yield;
  const m = max(3, Math.round(sqrt(n / 2.2)));
  for (let i = 0; i < n; i += m) {
    const A = I.slice(i, i + m).sort((u, v) => L[u] - L[v]),
      B = K.slice(i, i + m).sort((u, v) => L2[u] - L2[v]);
    for (let j = 0; j < A.length; j++) {
      I[i + j] = A[j];
      K[i + j] = B[j];
    }
  }
  const cost = (i: number, k: number) => {
      const e = F[i] - F2[k],
        d = L[i] - L2[k];
      return e * e + d * d - 7 * O[i] * H[k];
    },
    near = m * 2 + 3;
  for (let r = 0; r < (n > 1500 ? 16 : n > 700 ? 24 : 34); r++) {
    if (n > 1500 && r % 8 === 0) yield;
    for (let i = 0; i < n; i++) {
      const j =
        r % 4 === 3
          ? floor(rnd() * n)
          : clamp(i + 1 + floor(rnd() * near), 0, n - 1);
      if (i === j) continue;
      const A = I[i],
        B = I[j];
      if (cost(A, K[i]) + cost(B, K[j]) > cost(B, K[i]) + cost(A, K[j])) {
        I[i] = B;
        I[j] = A;
      }
    }
  }
  if (n > 1500) yield;
  if (list.some((i) => a.dark[i])) dye(a, list, q, I, K, cost, at);
  for (let i = 0; i < n; i++) {
    who[at[K[i]]] = list[I[i]];
    a.seat[list[I[i]]] = at[K[i]];
  }
}
/** Black ones go where the drawing wants them, the most wanted places first; where only white ones may stand (white horns, a pale
 *  nose) every black one changes with the nearest white */
function dye(a: Herd, list: number[], q: Seats, I: number[], K: number[], cost: (i: number, k: number) => number, at: number[]) {
  const n = list.length,
    H = at.map((k) => q.hue[k]),
    when = (i: number) => q.when[at[K[i]]],
    black = (i: number) => a.dark[list[I[i]]] === 1,
    spare: number[] = [],
    has: number[][] = Array.from({ length: PALE }, () => []),
    wish: number[] = [],
    trade = (i: number, L: number[]) => {
      let best = -1,
        bc = 1e9;
      for (let j = 0; j < L.length; j++) {
        const c = cost(I[L[j]], K[i]) + cost(I[i], K[L[j]]);
        if (c < bc) {
          bc = c;
          best = j;
        }
      }
      if (best < 0) return;
      const o = L[best],
        w = I[o];
      I[o] = I[i];
      I[i] = w;
      L.splice(best, 1);
    };
  for (let i = 0; i < n; i++) {
    const h = H[K[i]];
    if (black(i)) (h % PALE ? has[h] : spare).push(i);
    else if (h % PALE) wish.push(i);
  }
  wish.sort((u, v) => H[K[v]] - H[K[u]] || when(v) - when(u));
  for (const i of wish) {
    const h = H[K[i]];
    let L = spare;
    // nobody free: a hoof can be white, a brow cannot
    for (let k = 1; k < h && !L.length; k++) L = has[k];
    if (!L.length) break;
    trade(i, L);
  }
  const white: number[] = [];
  for (let i = 0; i < n; i++) if (!black(i) && H[K[i]] === 0) white.push(i);
  for (let i = 0; i < n; i++) if (black(i) && H[K[i]] === PALE) trade(i, white);
}
/** Until its turn is over a sheep is on its way: along the ground to the foot of the beast, then up on the others, hop by hop.
 *  It aims at where the seat is now, so the beast can walk and turn while it is still being built. After that a spring holds it,
 *  and the spring only feels changes: no lag while running, a swing at every turn */
export function settle(
  a: Herd,
  q: Seats,
  now: Float32Array,
  was: Float32Array,
  who: Int16Array,
  time: number,
  T: number,
  dt: number,
  go: number,
) {
  const big = max(0.8, q.kind === SNAKE ? q.r * 0.8 : q.s),
    soft = 1 / sqrt(big),
    lim = 0.7 + 0.5 * big;
  for (let k = 0; k < q.n; k++) {
    const i = who[k];
    if (i < 0) continue;
    const o = k * 7,
      sz = (q.size[k] * a.own[i]) / (a.kin[i] ? SMALL : 1),
      X = now[o],
      Y = now[o + 1] - 0.8 * sz,
      Z = now[o + 2],
      w = q.when[k],
      // legs stand by half time, the horns come last
      t0 = T * (0.06 + 0.6 * w),
      t1 = T * (0.36 + 0.64 * w);
    if (time < t1 + dt) {
      const u = clamp(time / (t0 + (t1 - t0) * 0.7), 0, 1),
        // off at once, and no braking before the climb
        e = u < 1 ? 1 - (1 - u) ** 1.7 * (1 - 0.35 * sin(u * PI)) : 1,
        c = clamp((time - t0) / (t1 - t0), 0, 1),
        px = a.x[i],
        py = a.y[i],
        pz = a.z[i],
        rise = Y - a.sy[i],
        hops = clamp(Math.round(abs(rise) / 2.3), 1, 5),
        f = c * hops,
        st = floor(f),
        h = f - st,
        // each hop lands on a back, a little above it first
        up = c >= 1 ? 1 : (st + smooth(h * 1.35)) / hops,
        // up the outside, not through the middle
        bulge = sin(PI * clamp(u * 0.5 + c * 0.5, 0, 1)) * (0.9 + 1.9 * big) * (q.high[k] > 0.08 ? 1 : 0.2),
        nx = now[o + 3],
        nz = now[o + 5];
      a.x[i] = a.sx[i] + (X - a.sx[i]) * e + nx * bulge;
      a.z[i] = a.sz[i] + (Z - a.sz[i]) * e + nz * bulge;
      // one that is still up in the air from the last time goes straight to its place
      const air = a.sy[i] > 1.2,
        from = air ? a.sy[i] + rise * smooth(time / t1) : c > 0 ? a.sy[i] + rise * up : a.sy[i] * max(0, 1 - time * 5);
      a.y[i] = max(0, from + (air ? 0 : 1) * ( sin(h * PI) * (c > 0 && c < 1 ? 0.75 : 0) + abs(sin(time * 17 + a.seed[i] * 6)) * 0.5 * (1 - c) * (u < 1 ? 1 : 0.3)));
      const vx = (a.x[i] - px) / dt,
        vz = (a.z[i] - pz) / dt;
      a.vx[i] = vx;
      a.vz[i] = vz;
      a.vy[i] = (a.y[i] - py) / dt;
      const face = vx * vx + vz * vz > 9 && c < 0.75 ? atan2(vz, vx) : now[o + 6];
      a.yaw[i] = wrap(a.yaw[i] + wrap(face - a.yaw[i]) * min(1, dt * 22));
      a.ux[i] += (now[o + 3] * c - a.ux[i]) * 0.3;
      a.uz[i] += (now[o + 5] * c - a.uz[i]) * 0.3;
      a.roll[i] *= 0.7;
      a.go[i] = 1;
      a.ph[i] += dt * 26;
      a.size[i] += (sz - a.size[i]) * 0.2;
      a.t[i] = 0;
      continue;
    }
    const fl = q.flex[k],
      W = (38 - 23 * fl) * (0.35 + 0.65 * soft),
      Z2 = 2 * (0.62 - 0.36 * fl) * W,
      tx = (X - was[o]) / dt,
      ty = (now[o + 1] - was[o + 1]) / dt,
      tz = (Z - was[o + 2]) / dt;
    if (a.t[i] === 0) {
      // it lands on its place a little too hard
      a.t[i] = 1;
      a.vx[i] = tx + (a.vx[i] - tx) * 0.25;
      a.vz[i] = tz + (a.vz[i] - tz) * 0.25;
      a.vy[i] = ty - 5 * fl;
    }
    let ax = X - a.x[i],
      ay = Y - a.y[i],
      az = Z - a.z[i];
    const d = sqrt(ax * ax + ay * ay + az * az);
    if (d > lim * (0.25 + fl)) {
      // never further out than this, however fast the hand is
      const m = 1 - (lim * (0.25 + fl)) / d;
      a.x[i] += ax * m;
      a.y[i] += ay * m;
      a.z[i] += az * m;
      ax *= 1 - m;
      ay *= 1 - m;
      az *= 1 - m;
    }
    a.vx[i] += (ax * W * W + (tx - a.vx[i]) * Z2) * dt;
    a.vy[i] += (ay * W * W + (ty - a.vy[i]) * Z2) * dt;
    a.vz[i] += (az * W * W + (tz - a.vz[i]) * Z2) * dt;
    a.x[i] += a.vx[i] * dt;
    a.y[i] = max(0, a.y[i] + a.vy[i] * dt);
    a.z[i] += a.vz[i] * dt;
    a.ux[i] += (now[o + 3] - ax * 0.12 - a.ux[i]) * 0.35;
    a.uz[i] += (now[o + 5] - az * 0.12 - a.uz[i]) * 0.35;
    a.yaw[i] = wrap(a.yaw[i] + wrap(now[o + 6] + (a.seed[i] - 0.5) * 0.5 - a.yaw[i]) * 0.4);
    a.roll[i] *= 0.8;
    // they hold on; the feet of the beast really run
    const run = q.high[k] < 0.16 ? go : go * 0.35;
    a.go[i] += (run - a.go[i]) * 0.2;
    a.ph[i] += dt * (6 + 16 * go);
    a.size[i] += (sz - a.size[i]) * 0.2;
  }
}

