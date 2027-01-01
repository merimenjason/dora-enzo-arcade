// Definitely Not Sheep: afterwards, anywhere. Once all of them have come home together they come whenever they are called: from every side,
// and together with the flock they are the beast with wings again. On the ground it does what the bull does, and in the air what the crane
// does, only that it stays up for as long as one likes. Let go of, they run home again.
import { BULL, CRANE, FRIEND, clamp, seatsBit, smooth, type Seats } from './sheep-beast.js';
import { noLand, type Field } from './sheep-field.js';
import { MANY, SMALL, keepMob, makeMob, type Mob } from './sheep-high.js';
import { SLAM, roofUnder } from './sheep-slam.js';
import type { Game } from './sheep-game.js';

const { sin, cos, min, max, hypot, atan2, abs, PI } = Math;
/** key 4 */
export const ALL = FRIEND;
/** so long until the last one sits: the first time one sees them come, later it is quicker */
export const LONG = [2.9, 2.1];
/** X held for so long means: up */
const MEANT = 0.34;
export interface Crowd {
  /** so many come */ n: number;
  mob: Mob;
  /** the seats, as soon as they are worked out, and the working out */ q: Seats | null;
  job: Generator<void, Seats> | null;
  /** how many of the seats are made for her own */ own: number;
  /** which seat each has. -1 = none left: it runs along between the feet */ seat: Int32Array;
  /** 0 nobody is here, 1 they come or sit, 2 they run home */ st: 0 | 1 | 2;
  t: number;
  vx: Float32Array;
  vy: Float32Array;
  vz: Float32Array;
  /** seconds X has been down */ up: number;
  /** how long it takes this time, and how often they have come */ T: number;
  calls: number;
}
/** so much room in every direction: in so many of them, and no further than this */
const RAYS = 48,
  FAR = 84;
export function makeCrowd(n: number, own: number, rnd: () => number): Crowd {
  const F = () => new Float32Array(n),
    c: Crowd = { n, mob: makeMob(n, rnd), q: null, job: seatsBit(FRIEND, own, n), own, seat: new Int32Array(n).fill(-1), st: 0, t: 0, vx: F(), vy: F(), vz: F(), up: 0, T: LONG[0], calls: 0 };
  c.mob.fur.fill(0);
  c.mob.size.fill(0.0001);
  return c;
}
/** everybody who is in it */
export const strong = (g: Game) => g.count + (g.b.on && g.b.all ? g.crowd!.n : 0);
/** it can stand up now */
export const allReady = (g: Game) => !!g.crowd?.q;
/** it is in the air, and is to stay there */
export const aloft = (g: Game) => g.b.all && g.more && (g.inp.x !== 0 || g.inp.z !== 0);
/** how far one can run from here, that way */
function room(f: Field, x: number, z: number, a: number): number {
  let r = 0;
  while (r < FAR && !noLand(f, x + cos(a) * (r + 3), z + sin(a) * (r + 3))) r += 3;
  return r;
}
const rooms = (g: Game, x: number, z: number) => Array.from({ length: RAYS }, (_, i) => room(g.f, x, z, (i / RAYS) * 2 * PI));
/** which seats are hers, one for each of k sheep: her own first, and if there are more of them than that, some of the others' */
export function seatsOfHers(c: Crowd, k: number): number[] {
  const L: number[] = [],
    all = c.q!.n;
  if (k <= c.own) for (let i = 0; i < k; i++) L.push(Math.floor((i * c.own) / k));
  else {
    for (let i = 0; i < c.own; i++) L.push(i);
    const more = min(k - c.own, c.n);
    for (let i = 0; i < more; i++) L.push(c.own + Math.floor((i * (all - c.own)) / more));
  }
  return L;
}
/** they are called: each gets what is left of the seats, and comes from as far away as one can come from */
export function call(g: Game, taken: number[]) {
  const c = g.crowd!,
    { mob: m } = c,
    { p } = g,
    hers = new Uint8Array(c.q!.n);
  for (const k of taken) hers[k] = 1;
  if (c.st === 1) {
    // (more of hers climb in: those who sat there get down, and nobody else stirs)
    for (let i = 0; i < c.n; i++) if (c.seat[i] >= 0 && hers[c.seat[i]]) c.seat[i] = -1;
    return;
  }
  let j = c.own;
  for (let i = 0; i < c.n; i++) {
    while (j < c.q!.n && hers[j]) j++;
    c.seat[i] = j < c.q!.n ? j++ : -1;
  }
  const R = rooms(g, p.x, p.z);
  for (let i = 0; i < c.n; i++) {
    const s = m.seed[i],
      a = i * 2.39996 + s;
    // (who is still about turns round where it is)
    if (c.st !== 2 || m.size[i] < 0.1) {
      const r = R[Math.floor((((a % (2 * PI)) + 2 * PI) % (2 * PI)) / (2 * PI) * RAYS) % RAYS] * (0.62 + 0.38 * ((s * 17) % 1));
      m.x[i] = p.x + cos(a) * r;
      m.z[i] = p.z + sin(a) * r;
      m.y[i] = 0;
      m.size[i] = 0.02;
    }
    m.sx[i] = m.x[i];
    m.sy[i] = m.y[i];
    m.sz[i] = m.z[i];
  }
  keepMob(m);
  c.st = 1;
  c.t = 0;
  c.T = LONG[min(1, c.calls++)];
}
/** and off they go again, to all sides */
function scatter(g: Game, c: Crowd) {
  const { mob: m } = c,
    { p } = g;
  for (let i = 0; i < c.n; i++) {
    const s = m.seed[i],
      dx = m.x[i] - p.x,
      dz = m.z[i] - p.z,
      a = atan2(dz, dx) + (s - 0.5) * 0.9,
      v = 5 + 9 * ((s * 31) % 1) + 0.25 * hypot(dx, dz);
    c.vx[i] = cos(a) * v + p.vx * 0.5;
    c.vz[i] = sin(a) * v + p.vz * 0.5;
    c.vy[i] = 4 + 9 * ((s * 53) % 1);
    m.roll[i] = 0;
  }
  c.st = 2;
  c.t = 0;
}
/** after each tick of the beast: where they all are */
export function crowd(g: Game, dt: number) {
  const c = g.crowd!,
    { mob: m } = c,
    { b, p } = g;
  // the seats, one bite in each tick, from the first moment on
  if (c.job) {
    const r = c.job.next();
    if (r.done) {
      c.q = r.value;
      c.job = null;
    }
  }
  c.up = g.more && b.on && b.all ? c.up + dt : 0;
  if (!c.st) return;
  keepMob(m);
  c.t += dt;
  if (c.st === 1 && !(b.on && b.all)) scatter(g, c);
  if (c.st === 1) return sits(g, c, dt);
  // ---- home ----
  const gone = smooth((c.t - 2.1) / 0.9);
  for (let i = 0; i < c.n; i++) {
    if (m.y[i] > 0.01 || c.vy[i] > 0) {
      c.vy[i] -= 46 * dt;
      m.y[i] += c.vy[i] * dt;
      m.roll[i] += dt * 9 * (m.seed[i] - 0.5);
      if (m.y[i] <= 0) {
        m.y[i] = c.vy[i] = 0;
        m.roll[i] = 0;
        const a = atan2(m.z[i] - p.z, m.x[i] - p.x) + (m.seed[i] - 0.5) * 0.7,
          v = 22 + 12 * ((m.seed[i] * 7) % 1);
        c.vx[i] = cos(a) * v;
        c.vz[i] = sin(a) * v;
      }
    }
    let x = m.x[i] + c.vx[i] * dt,
      z = m.z[i] + c.vz[i] * dt;
    // (nobody runs over water or into nothing: there it is down a hole already)
    if (!m.y[i] && (i + g.tick) % 6 === 0 && noLand(g.f, x + c.vx[i] * 0.12, z + c.vz[i] * 0.12)) {
      c.vx[i] *= -0.3;
      c.vz[i] *= -0.3;
      m.size[i] = min(m.size[i], 0.4);
      x = m.x[i];
      z = m.z[i];
    }
    m.x[i] = x;
    m.z[i] = z;
    m.ux[i] *= 0.85;
    m.uz[i] *= 0.85;
    m.yaw[i] = atan2(c.vz[i], c.vx[i]);
    m.go[i] = m.y[i] ? 0 : 1;
    m.ph[i] += dt * 18;
    const to = m.size[i] < 0.5 && c.t > 0.3 ? 0.0001 : SMALL * (1 - gone);
    m.size[i] += (to - m.size[i]) * min(1, dt * 12);
  }
  if (c.t > 3.1) {
    c.st = 0;
    m.size.fill(0.0001);
  }
}
function sits(g: Game, c: Crowd, dt: number) {
  const { mob: m } = c,
    { b, p } = g,
    q = b.q!,
    { now } = b,
    { T } = c;
  for (let i = 0; i < c.n; i++) {
    const k = c.seat[i],
      s = m.seed[i];
    if (k < 0) {
      // no seat: between its feet, and proud of it
      const a = i * 2.39996 + g.time * (0.5 + s),
        r = 6 + 9 * ((s * 11) % 1);
      const e = min(1, dt * 5),
        x = p.x + cos(a) * r - m.x[i],
        z = p.z + sin(a) * r - m.z[i];
      m.x[i] += x * e;
      m.z[i] += z * e;
      m.y[i] = 0;
      m.go[i] = 1;
      m.ph[i] += dt * 16;
      m.yaw[i] = atan2(z, x);
      m.size[i] += ((b.alt > 1 ? 0.0001 : SMALL) - m.size[i]) * min(1, dt * 8);
      continue;
    }
    const j = k * 7,
      w = q.when[k],
      // (not all of them at once: one sees them come)
      t0 = T * (0.5 + 0.27 * w - 0.1 * s),
      t1 = T * (0.74 + 0.26 * w);
    if (c.t < t1) {
      // along the ground to its foot, as fast as they can, and then up over the others
      const u = clamp(c.t / t0, 0, 1),
        e = u * (1.25 - 0.25 * u),
        h = clamp((c.t - t0) / (t1 - t0), 0, 1),
        out = (1 - h) * 2.6,
        X = now[j] + now[j + 3] * out,
        Z = now[j + 2] + now[j + 5] * out,
        ox = m.x[i],
        oz = m.z[i];
      m.x[i] = m.sx[i] + (X - m.sx[i]) * e;
      m.z[i] = m.sz[i] + (Z - m.sz[i]) * e;
      m.y[i] = h ? now[j + 1] * smooth(h) + 2.2 * abs(sin(h * PI * 2)) * (1 - h) : m.sy[i] * (1 - u) ** 2 + 0.9 * abs(sin(c.t * 15 + s * 9)) * (1 - 0.5 * u);
      m.yaw[i] = h > 0.6 ? now[j + 6] : atan2(m.z[i] - oz, m.x[i] - ox);
      m.ux[i] = now[j + 3] * h;
      m.uz[i] = now[j + 5] * h;
      m.go[i] = 1;
      m.ph[i] += dt * 24;
      m.roll[i] *= 0.8;
      m.size[i] += ((h ? SMALL + (q.size[k] - SMALL) * h : SMALL) - m.size[i]) * min(1, dt * 10);
      continue;
    }
    m.x[i] = now[j];
    m.y[i] = now[j + 1];
    m.z[i] = now[j + 2];
    m.ux[i] = now[j + 3];
    m.uz[i] = now[j + 5];
    m.yaw[i] = now[j + 6];
    m.size[i] = q.size[k];
    m.go[i] *= 0.8;
    m.ph[i] += dt * 7;
    m.roll[i] = 0;
  }
}
/** X is held and so is an arrow: its run is long enough, or it stands there and is asked to */
export const wantsUp = (g: Game) => aloft(g) && g.crowd!.up > MEANT;
/** let go of above a roof that is still whole: through it, all of them. true = it falls */
export function drops(g: Game): boolean {
  const { b } = g;
  if (b.deed !== CRANE + 1 || b.alt < 2.5 || b.gust) return false;
  const o = roofUnder(g);
  if (!o) return false;
  Object.assign(b, { kind: BULL, deed: SLAM, dt: 0, struck: false, onto: { x: o.x, z: o.z, i: o.door }, altv: max(b.altv, 5) });
  g.want = 0;
  g.ev.push({ type: 'plunge', n: b.n });
  return true;
}
export { MANY };
