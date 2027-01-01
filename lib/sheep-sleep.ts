// Definitely Not Sheep: wolves asleep. The one at the stall wakes when an enormous bull stands before him, and faints. Those of the camp
// sleep as long as nobody treads on them and nothing heavy walks by. Whoever wakes takes every beast for a dream, wakes the others and
// carries sheep back to the pens by the armful, until it goes quiet round him: then he counts them and nods off.
import { BULL } from './sheep-beast.js';
import { inBarn, place, type Field } from './sheep-field.js';
import { CARRY, HERD, SEAT, SHUT, freed, lose, type Game } from './sheep-game.js';
import { carries } from './sheep-road.js';
import { alsoWays, clear, lead, ways, type Ways } from './sheep-way.js';
import { fall, nearest, scare, walk, type Pack, type Wolf } from './sheep-wolves.js';

const { hypot, max, min, atan2, sin, cos, floor } = Math;
/** somebody of the camp is up, and near to there */
export const awake = (g: Game, x: number, z: number, r: number) => g.packs.some((k) => k.nap === 'camp' && k.w.some((w) => w.st === 'here' && w.wake > 0 && w.sleep < 1 && hypot(w.x - x, w.z - z) < r));
export function dream(g: Game, k: Pack, dt: number, said: boolean) {
  if (k.nap === 'camp') return camp(g, k, dt, said);
  const { b, p } = g;
  for (const w of k.w) {
    if (w.stiff) {
      w.stiff += dt;
      continue;
    }
    const dx = p.x - w.x,
      dz = p.z - w.z,
      d = hypot(dx, dz),
      // half a second of looking, and then
      seen = d < 30 && b.on && b.t > b.T;
    if (w.sleep >= 1 && seen) {
      w.sleep = 0.99;
      g.ev.push({ type: 'wake', x: w.x, z: w.z });
    }
    if (w.sleep < 1) {
      w.sleep = max(0, w.sleep - dt * 5);
      w.yaw += sin(atan2(dz, dx) - w.yaw) * min(1, dt * 10);
      w.wake += dt;
      if (w.wake > 0.85) {
        w.stiff = dt;
        g.ev.push({ type: 'faint', x: w.x, z: w.z });
      }
    }
  }
}
/** how much of a noise it hears, a second's worth. 1 = awake after one second */
function noise(g: Game, w: Wolf, d: number) {
  const { a, b, p } = g;
  let n = 0;
  // somebody treads on him (whoever only stands there is a warm blanket)
  let m = 0;
  for (let i = (g.tick + w.id) % 2; i < a.n; i += 2) if (a.mine[i] && (a.st[i] === SEAT || (a.st[i] === HERD && a.go[i] > 0.3)) && a.y[i] < 3 && hypot(a.x[i] - w.x, a.z[i] - w.z) < 2.7) m++;
  if (m) n += 1.5 + min(1.5, m * 0.2);
  if (!b.on) return n;
  if (b.kind === BULL) {
    const v = hypot(p.vx, p.vz);
    if (b.deed === 1 && d < 36) n += 4;
    else if (d < 25) n += v > 4 ? 1.1 : 0.12;
  } else if (b.deed && d < 18 && !b.hook) n += 4;
  return n;
}
/** the thing it takes to make all of them believe it */
export const enough = (g: Game) => g.f.gate.need;
/** so many fit into one wolf's arms */
const ARMFUL = 10;
/** she is loose and stands still: that is quiet, and nothing else is */
export const hushed = (g: Game) => !g.b.on && g.drop <= 0 && hypot(g.p.vx, g.p.vz) < 2.5;
/** the way to each pen, worked out once */
const maps = new WeakMap<Game, Ways[]>();
/** the pen he takes them to: the nearest that is there */
function penOf(g: Game, w: Wolf) {
  let d = 1e9,
    o = -1;
  g.f.doors.forEach((q, i) => {
    const e = hypot(q.x - w.x, q.z - w.z);
    if (q.how === 'latch' && e < d) {
      d = e;
      o = i;
    }
  });
  return o;
}
/** lets all of them fall that he has in his arms */
export function drop(g: Game, w: Wolf) {
  for (const j of w.arms) {
    g.a.y[j] = 1;
    freed(g, j);
  }
  w.arms = [];
}
/** into the pen with them, and the pen is shut, whatever has happened to it */
function shutIn(g: Game, w: Wolf, i: number) {
  const { f, a } = g,
    o = f.doors[i],
    b = f.barns.find((q) => q.door === i)!;
  for (const j of w.arms) {
    const q = place(b, (g.rnd() - 0.5) * b.hx, (g.rnd() - 0.5) * b.hz);
    Object.assign(q, { x: q.x, z: q.z });
    a.x[j] = q.x;
    a.z[j] = q.z;
    a.y[j] = 5 + 3 * g.rnd();
    a.vy[j] = 5;
    a.vx[j] = a.vz[j] = 0;
    a.st[j] = SHUT;
  }
  w.arms = [];
  // (not while she is in it herself)
  if (!inBarn({ barns: [b] } as Field, g.p.x, g.p.z, 2) && (o.open || f.walls.some((q) => q.barn && !q.tent && !q.on && inBarn({ barns: [b] } as Field, (q.ax + q.bx) / 2, (q.az + q.bz) / 2, 2)))) {
    o.open = false;
    for (const q of f.walls) if (q.door === i || (q.barn && !q.tent && inBarn({ barns: [b] } as Field, (q.ax + q.bx) / 2, (q.az + q.bz) / 2, 2))) q.on = true;
    f.rev++;
  }
  o.been = true;
  g.ev.push({ type: 'penned', x: o.x, z: o.z, i });
}
function camp(g: Game, k: Pack, dt: number, said: boolean) {
  const { a, b, p, f } = g,
    v = hypot(p.vx, p.vz),
    big = b.on && b.n >= enough(g),
    quiet = hushed(g);
  for (const w of k.w) {
    if (w.st !== 'here') continue;
    const dx = p.x - w.x,
      dz = p.z - w.z,
      d = hypot(dx, dz) || 1;
    w.cool = max(0, w.cool - dt);
    // louder than any dream: the whole mountain has heard that
    if (said && big) {
      drop(g, w);
      scare(g, w, 15);
      continue;
    }
    if (w.y > 0 || w.vy > 0) {
      fall(w, dt);
      continue;
    }
    if (w.sleep >= 1) {
      if ((said && d < carries(g, b.n)) || g.ev.some((e) => e.type === 'crush' && hypot(e.x - w.x, e.z - w.z) < 40)) w.wake = 1;
      w.wake = max(0, w.wake + (w.cool > 0 ? -0.5 : noise(g, w, d) / (1 + w.tired) || -0.3) * dt);
      // he counts whoever goes by
      if (v > 4 && d < 60) {
        let n = 0;
        for (let i = 0; i < a.n; i++) if (a.mine[i] && hypot(a.x[i] - w.x, a.z[i] - w.z) < 15) n++;
        if (n > w.sum) w.sum = min(n, w.sum + dt * 9);
      }
      if (w.wake < 1) continue;
      Object.assign(w, { sleep: 0.99, up: 0, doubt: 0, sum: 0, bites: 0 });
      g.ev.push({ type: 'wake', x: w.x, z: w.z });
      continue;
    }
    // ---- awake, or on the way there or back ----
    w.up += dt;
    if (w.wake <= 0) {
      w.sleep = min(1, w.sleep + dt * 1.6);
      w.go *= 0.8;
      // carrying is hard work: whoever has done it sleeps like a stone for a while
      if (w.sleep >= 1) w.cool = w.tired ? 10 + 5 * w.tired : 2.5;
      continue;
    }
    w.sleep = max(0, w.sleep - dt * 4);
    if (w.up < 0.7) {
      w.yaw += sin(atan2(dz, dx) - w.yaw) * min(1, dt * 10);
      continue;
    }
    // a charge knocks him over, and what he had in his arms runs. He is no more awake for it than before
    if (b.on && b.kind === BULL && b.deed === 1 && b.dt > 0.15 && hypot(w.x - p.x - cos(p.yaw) * 4.5 * b.q!.s, w.z - p.z - sin(p.yaw) * 4.5 * b.q!.s) < 3 * b.q!.s + 1.8) {
      drop(g, w);
      Object.assign(w, { vx: p.vx * 0.7, vz: p.vz * 0.7, vy: 9, y: 0.02, spin: 9, cool: 2 });
      g.ev.push({ type: 'yelp', x: w.x, z: w.z });
      continue;
    }
    // a beast of wool, in the middle of the night? He knows what that is
    w.doubt = b.on && d < 34 && !w.arms.length ? min(1, w.doubt + dt * 2) : max(0, w.doubt - dt);
    let tx = 0,
      tz = 0;
    const hx = w.hx - w.x,
      hz = w.hz - w.z,
      h = hypot(hx, hz) || 1,
      go = (x: number, z: number, s: number) => {
        const l = hypot(x, z) || 1;
        tx = (x / l) * s;
        tz = (z / l) * s;
      };
    if (w.arms.length && (w.bites += dt) > 9) {
      // too far, or something stands in his way: his arms are tired, and all of them are off
      drop(g, w);
      Object.assign(w, { cool: 2, bites: 0 });
    }
    if (w.arms.length) {
      // with all of them to the nearest pen
      const i = penOf(g, w),
        o = f.doors[i],
        c = cos(o.yaw),
        s = sin(o.yaw),
        x = o.x + c * 4.5,
        z = o.z + s * 4.5;
      let M = maps.get(g);
      if (!M) maps.set(g, (M = f.doors.map(() => alsoWays(g.ways))));
      if (hypot(x - w.x, z - w.z) < 3.4) {
        shutIn(g, w, i);
        w.bites = 0;
        w.tired++;
        w.cool = 1.6;
        w.yaw = atan2(-s, -c);
        continue;
      }
      if (clear(f, w.x, w.z, x, z)) go(x - w.x, z - w.z, 15);
      else {
        // (the flock's own map knows where one can walk; it is the same for him)
        ways(g.ways, f, p.x, p.z);
        if (M[i].of !== g.ways.of) Object.assign(M[i], { of: g.ways.of, from: -1 });
        ways(M[i], f, x, z);
        const e = lead(M[i], w.x, w.z) ?? { x: x - w.x, z: z - w.z };
        go(e.x, e.z, 15);
      }
      const u = cos(w.yaw),
        q = sin(w.yaw);
      w.arms.forEach((j, n) => {
        // three wide, and up over his head
        const r = floor(n / 3),
          m = (n % 3) - 1;
        a.x[j] = w.x + u * (3.6 + 0.2 * r) - q * m * 1.35;
        a.z[j] = w.z + q * (3.6 + 0.2 * r) + u * m * 1.35;
        a.y[j] = 1.2 + r * 1.15 + 0.14 * sin(w.ph * 2 + n);
        a.yaw[j] = w.yaw + 1.57 + 0.3 * m;
        a.ph[j] += dt * 26;
        a.go[j] = 1;
      });
      w.wake = 1;
    } else if (quiet || d > 62) {
      // sheep, only sheep: he counts them, and that has always helped
      w.wake = max(0, w.wake - dt / 1.7);
      w.sum = quiet ? min(g.count, w.sum + dt * 11) : 0;
      if (w.wake <= 0) g.ev.push({ type: 'doze', x: w.x, z: w.z });
      if (d > 62 && h > 2) go(hx, hz, 9);
    } else {
      w.wake = 1;
      w.sum = 0;
      if (w.cool <= 0) {
        const { who, d: e } = nearest(g, w, (g.tick + w.id) % 3);
        if (who >= 0) go(a.x[who] - w.x, a.z[who] - w.z, 16);
        if (who >= 0 && e < 3) {
          // as many as his arms will hold
          g.ev.push({ type: 'bite', x: w.x, z: w.z });
          for (let i = 0; i < a.n && w.arms.length < ARMFUL; i++)
            if (a.mine[i] && (a.st[i] === HERD || (a.st[i] === SEAT && a.y[i] < 5)) && hypot(a.x[i] - a.x[who], a.z[i] - a.z[who]) < 6) {
              lose(g, i);
              a.st[i] = CARRY;
              a.t[i] = 0;
              w.arms.push(i);
            }
          w.bites = 0;
          g.ev.push({ type: 'grab', x: w.x, z: w.z });
        }
      }
      // and he does not go alone: every now and then one more is shaken awake
      if ((w.bites += dt) > 2.6) {
        w.bites = 0;
        let near = 46,
          o: Wolf | null = null;
        for (const q of g.packs)
          for (const e of q.w) {
            const l = hypot(e.x - w.x, e.z - w.z);
            if (e.st === 'here' && q.nap === 'camp' && e.sleep >= 1 && !(e.tired && e.cool > 0) && l < near) {
              near = l;
              o = e;
            }
          }
        // (a little over 1: he nods off again in the same instant otherwise)
        if (o) o.wake = 1.2;
      }
    }
    const e = min(1, dt * 9);
    w.vx += (tx - w.vx) * e;
    w.vz += (tz - w.vz) * e;
    walk(f, w, dt, tx || tz ? atan2(tz, tx) : atan2(dz, dx));
    if (!w.arms.length && w.wake > 0) w.fear = 0;
  }
}
