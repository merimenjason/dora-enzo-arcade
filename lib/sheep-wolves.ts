// Definitely Not Sheep: the wolves. They believe what they see. Smaller than they are: they laugh and come. A big beast: they
// back away; if it stands still they creep up to have a look, and a loud baa from close by sends them home for good.
import { meets } from './sheep-way.js';
import { clamp, smooth } from './sheep-beast.js';
import { inGap, inRock, keep, type Field } from './sheep-field.js';
import type { PackDef } from './sheep-places.js';
import { carries } from './sheep-road.js';
import { dream } from './sheep-sleep.js';
import { BELIEVE, CARRY, HERD, SEAT, SHUT, freed, lose, wrap, type Game } from './sheep-game.js';

const { sin, cos, max, min, atan2, hypot, floor } = Math;
export interface Wolf {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  ph: number;
  go: number;
  spin: number;
  roll: number;
  /** laughing, 1 falling to 0 */ ha: number;
  /** afraid, 0..1 */ fear: number;
  cool: number;
  seed: number;
  /** the sheep in its mouth, or -1 */ prey: number;
  /** it believes in a beast of so many */ need: number;
  st: 'here' | 'flee' | 'gone';
  /** which bubble on the screen is its */ id: number;
  /** its own place, asleep or not */ hx: number;
  hz: number;
  /** 1 = asleep, 0 = awake, and in between it sits up or lies down */ sleep: number;
  /** how far it is from waking, 0..1 */ wake: number;
  /** seconds since it fell over stiff; 0 = it stands */ stiff: number;
  /** sheep counted in its sleep */ sum: number;
  /** seconds since it woke, and how long it has not believed its eyes */ up: number;
  doubt: number;
  /** seconds until it shakes the next one awake, and whom it has in its arms */ bites: number;
  arms: number[];
  /** how often it has carried: the more, the deeper it sleeps */ tired: number;
  /** he has read the sign and stands there with an umbrella */ brolly?: boolean;
  /** in a block of it, and seconds it still shakes there */ ice?: boolean;
  shake?: number;
}
export interface Pack {
  home: { x: number; z: number };
  guard: boolean;
  /** they believe in a beast of so many */ need: number;
  w: Wolf[];
  /** lie: at rest; come: after sheep; back: away from something big; creep: curious; full: has had enough for now */
  mood: 'lie' | 'come' | 'back' | 'creep' | 'full' | 'flee';
  t: number;
  /** seconds the beast has stood still before them */ still: number;
  bites: number;
  seen: boolean;
  /** seconds they have been standing on each other's shoulders; 0 = they are not */ tower: number;
  /** asleep, and what wakes them; crew: they push a machine and see nothing else */ nap: '' | 'faint' | 'camp' | 'crew';
}
/** where each of them stands in it: behind, beside, how high */
const STACK = [
  [2, 1.7, 0],
  [2, -1.7, 0],
  [-2.2, 1.7, 0],
  [-2.2, -1.7, 0],
  [1.4, 1, 1],
  [1.4, -1, 1],
  [-1.6, 0, 1],
  [0.6, 0.7, 2],
  [0.4, -0.7, 2],
  [0.8, 0, 3],
];
export const TOWER = STACK.length;
export function packs(rnd: () => number, L: PackDef[]): Pack[] {
  let id = 0;
  return L.map(({ x, z, n, guard = false, need, nap = '' as const, at: own, brolly }): Pack => ({
    home: { x, z },
    guard,
    need,
    mood: 'lie' as const,
    t: 0,
    still: 0,
    bites: 0,
    seen: false,
    tower: 0,
    nap,
    w: Array.from({ length: n }, (_, i) => {
      const q = guard ? 0.35 + (i / (n - 1)) * 2.4 : (i / n) * 6.28,
        r = guard ? 13 : 4;
      const hx = own?.[i]?.x ?? x + (n > 1 ? cos(q) * r : 0),
        hz = own?.[i]?.z ?? z + (n > 1 ? sin(q) * r : 0);
      return {
        x: hx,
        y: 0,
        z: hz,
        vx: 0,
        vy: 0,
        vz: 0,
        yaw: q,
        ph: rnd() * 6,
        go: 0,
        spin: 0,
        roll: 0,
        ha: 0,
        fear: 0,
        cool: 0,
        seed: rnd(),
        prey: -1,
        need,
        st: 'here' as const,
        id: id++,
        hx,
        hz,
        sleep: nap && nap !== 'crew' ? 1 : 0,
        wake: 0,
        stiff: 0,
        sum: 0,
        up: 0,
        doubt: 0,
        bites: 0,
        arms: [],
        tired: 0,
        brolly,
      };
    }),
  }));
}
/** what a wolf thinks of what it sees: laughs, is no longer sure, is terrified. null = has not seen anything */
export type Thought = 'laugh' | 'unsure' | 'terror' | 'sleep';
export function thought(g: Game, w: Wolf): Thought | null {
  // of the tower only the top one says what all of them think
  if (g.packs.some((k) => k.tower && k.w.includes(w) && w !== k.w[TOWER - 1])) return null;
  if (w.st === 'gone' || hypot(w.x - g.p.x, w.z - g.p.z) > 52) return null;
  if (w.st === 'flee' || w.stiff) return 'terror';
  if (w.sleep > 0.5) return w.wake > 0.45 ? 'unsure' : 'sleep';
  if (g.packs.some((k) => k.nap === 'faint' && k.w.includes(w))) return 'terror';
  // at night it is all a dream
  if (g.packs.some((k) => k.nap === 'camp' && k.w.includes(w))) return 'laugh';
  const n = g.b.on ? g.b.n : 0;
  return n >= w.need ? 'terror' : n >= w.need * 0.7 ? 'unsure' : 'laugh';
}
/** what those who stand nearest want to see before they believe it */
export function needOf(g: Game): number {
  let d = 53,
    n = BELIEVE;
  for (const k of g.packs)
    for (const w of k.w) {
      const e = hypot(w.x - g.p.x, w.z - g.p.z);
      if (w.st === 'here' && (!w.sleep || k.nap === 'camp') && !w.stiff && e < d) {
        d = e;
        n = w.need;
      }
    }
  return n;
}
/** somebody here to say baa to */
export const wolvesNear = (g: Game) => g.place.voice && g.packs.some((k) => k.nap !== 'crew' && k.w.some((w) => w.st === 'here' && !w.stiff && hypot(w.x - g.p.x, w.z - g.p.z) < 46));
/** it opens its mouth: the sheep runs */
export function letGo(g: Game, w: Wolf) {
  const { a } = g,
    i = w.prey;
  if (i < 0) return;
  w.prey = -1;
  a.y[i] = 0.5;
  freed(g, i);
}
/** the nearest of hers that a wolf can reach from the ground */
export function nearest(g: Game, w: Wolf, off: number) {
  const { a } = g;
  let d = 1e9,
    who = -1;
  for (let j = off; j < a.n; j += 3)
    if (a.mine[j] && (a.st[j] === HERD || (a.st[j] === SEAT && a.y[j] < 4))) {
      const e = hypot(a.x[j] - w.x, a.z[j] - w.z);
      if (e < d) {
        d = e;
        who = j;
      }
    }
  return { who, d };
}
/** takes one and carries it off */
export function grab(g: Game, w: Wolf, i: number) {
  const { a } = g;
  g.ev.push({ type: 'bite', x: w.x, z: w.z });
  lose(g, i);
  a.st[i] = CARRY;
  a.t[i] = 0;
  w.prey = i;
  g.ev.push({ type: 'grab', x: w.x, z: w.z });
}
export function wolves(g: Game, dt: number) {
  const { a, b, p, f } = g,
    v = hypot(p.vx, p.vz);
  let said = false;
  for (const e of g.ev) if (e.type === 'baa') said = true;
  if (g.back && !g.out && !g.place.id) {
    g.back += dt;
    if (g.back > 24 && !b.alt && !g.packs.some((k) => k.w.length === TOWER)) {
      const k = rise(g);
      g.packs.push(k);
      g.ev.push({ type: 'tower', x: k.home.x, z: k.home.z });
    }
  }
  const { tower } = g.place;
  if (tower && hypot(p.x - tower.x, p.z - tower.z) < 58 && !b.alt && !g.packs.some((k) => k.w.length === TOWER)) {
    g.packs.push(rise(g, tower));
    g.ev.push({ type: 'tower', x: tower.x, z: tower.z });
  }
  for (const k of g.packs) {
    if (k.tower) {
      sway(g, k, dt, said);
      continue;
    }
    if (k.nap === 'crew') {
      away(g, k, dt);
      continue;
    }
    if (k.nap) {
      dream(g, k, dt, said);
      away(g, k, dt);
      continue;
    }
    const big = b.on && b.n >= k.need;
    const alive = k.w.filter((w) => w.st === 'here');
    if (alive.length) {
      let cx = 0,
        cz = 0;
      for (const w of alive) {
        cx += w.x / alive.length;
        cz += w.z / alive.length;
      }
      const d = hypot(cx - p.x, cz - p.z),
        home = hypot(k.home.x - p.x, k.home.z - p.z),
        leash = k.guard ? 34 : k.mood === 'come' ? 44 : 31,
        was = k.mood;
      k.t += dt;
      // ---- what they think ----
      if (k.mood === 'full') {
        if (k.t > 7) k.mood = 'lie';
      } else if (home > leash || g.done || g.count < 14 || (g.stood < 5 && g.time < 75)) k.mood = 'lie';
      else if (big) {
        if (v > 5 || b.deed) {
          k.still = 0;
          k.mood = d < 30 ? 'back' : k.mood === 'lie' ? 'lie' : 'back';
        } else {
          k.still += dt;
          if (k.still > 0.5) k.mood = 'creep';
        }
      } else {
        k.still = 0;
        k.mood = 'come';
      }
      if (k.mood !== was) {
        k.t = 0;
        if (k.mood === 'come') {
          for (const w of alive) w.ha = 0.9 + w.seed * 0.5;
          g.ev.push({ type: 'laugh', x: cx, z: cz });
        }
        if (k.mood === 'lie' || k.mood === 'full') k.bites = 0;
      }
      if (said) {
        // the bluff
        const near = alive.filter((w) => hypot(w.x - p.x, w.z - p.z) < carries(g, b.n));
        if (near.length && big) {
          for (const w of near.length * 2 >= alive.length ? alive : near) scare(g, w, 17);
        } else if (d < 45) {
          for (const w of alive) w.ha = big ? 0 : 1.3;
          if (!big) g.ev.push({ type: 'laugh', x: cx, z: cz });
        }
      }
      for (const w of alive) {
        w.cool -= dt;
        w.ha = max(0, w.ha - dt);
        const i = k.w.indexOf(w),
          dx = p.x - w.x,
          dz = p.z - w.z,
          l = hypot(dx, dz) || 1;
        let tx = 0,
          tz = 0,
          face = atan2(dz, dx);
        if (w.y > 0 || w.vy > 0) {
          fly(w, dt);
          continue;
        }
        if (w.prey >= 0) {
          // home with it, whatever else goes on
          const hx = k.home.x + cos(w.seed * 40) * 2.5 - w.x,
            hz = k.home.z - (k.guard ? 3 : 0) + sin(w.seed * 40) * 2.5 - w.z,
            h = hypot(hx, hz) || 1,
            j = w.prey;
          tx = (hx / h) * 12.5;
          tz = (hz / h) * 12.5;
          face = atan2(hz, hx);
          a.x[j] = w.x + cos(w.yaw) * 3.3;
          a.z[j] = w.z + sin(w.yaw) * 3.3;
          a.y[j] = 1.5 + 0.3 * sin(w.ph * 2);
          a.yaw[j] = w.yaw + 1.57;
          a.go[j] = 1;
          a.ph[j] += dt * 30;
          if (h < 2.5) {
            w.prey = -1;
            w.cool = 2.5;
            w.ha = 1;
            a.st[j] = SHUT;
            a.vx[j] = a.vz[j] = 0;
          }
        } else if (k.mood === 'lie' || k.mood === 'full') {
          const q = k.guard ? 0.35 + (i / (k.w.length - 1)) * 2.4 : (i / k.w.length) * 6.28 + g.time * 0.12,
            r = k.guard ? 13 : 5,
            hx = k.home.x + cos(q) * r - w.x,
            hz = k.home.z + sin(q) * r - w.z,
            h = hypot(hx, hz);
          if (h > 1.5) {
            tx = (hx / h) * min(12, h * 2);
            tz = (hz / h) * min(12, h * 2);
          } else face = q;
        } else if (k.mood === 'back') {
          const far = 21 + 5 * w.seed;
          if (l < far) {
            const s = min(17, (far - l) * 2.2);
            tx = (-dx / l) * s;
            tz = (-dz / l) * s;
          }
        } else if (k.mood === 'creep') {
          // nearer and nearer, in small steps
          // and if it only stands there for long, one of them helps itself
          const bold = k.t > 5 && floor(k.t / 3) % k.w.length === i && w.cool <= 0,
            to = bold ? 0 : max(11 + b.q!.s * 2, 26 - k.t * 3.6) + w.seed * 3,
            s = clamp((l - to) * 1.4, -6, 6) * (0.4 + 0.6 * max(0, sin(g.time * 4 + w.seed * 9)));
          tx = (dx / l) * s;
          tz = (dz / l) * s;
          if (bold) {
            const o = nearest(g, w, (g.tick + i) % 3);
            if (o.who >= 0) {
              tx = ((a.x[o.who] - w.x) / o.d) * 8;
              tz = ((a.z[o.who] - w.z) / o.d) * 8;
              if (o.d < 2.8) grab(g, w, o.who);
            }
          }
        } else if (k.mood === 'come' && w.ha < 0.5) {
          // the nearest one of the flock
          const { who, d: bd } = nearest(g, w, (g.tick + i * 7) % 3);
          if (w.cool <= 0 && who >= 0) {
            // not so sure any more: slower
            const s = b.on && b.n >= k.need * 0.7 ? 9 : 15.5;
            tx = ((a.x[who] - w.x) / bd) * s;
            tz = ((a.z[who] - w.z) / bd) * s;
            if (bd < 2.6) {
              grab(g, w, who);
              w.cool = 1.7;
              if (++k.bites >= 3 + k.w.length) {
                k.mood = 'full';
                k.t = 0;
              }
            }
          }
        }
        w.fear += ((k.mood === 'back' || k.mood === 'creep' ? 1 : 0) - w.fear) * min(1, dt * 6);
        const e = min(1, dt * 9);
        w.vx += (tx - w.vx) * e;
        w.vz += (tz - w.vz) * e;
        // a charge does not ask what they believe
        if (b.on && b.deed === 1 && b.dt > 0.15) {
          const s = b.q!.s,
            ux = w.x - p.x - cos(p.yaw) * 4.5 * s,
            uz = w.z - p.z - sin(p.yaw) * 4.5 * s;
          if (hypot(ux, uz) < 3 * s + 1.6) {
            if (big) scare(g, w, 26);
            else {
              w.vx = p.vx * 0.7;
              w.vz = p.vz * 0.7;
              w.vy = 9;
              w.spin = 9;
              w.y = 0.02;
              w.cool = 2;
              letGo(g, w);
              g.ev.push({ type: 'yelp', x: w.x, z: w.z });
            }
            continue;
          }
        }
        if (b.on && b.kind === 1 && b.deed === 2 && b.struck && b.dt < 0.34) {
          const r = b.q!.r,
            ux = w.x - p.x - cos(p.yaw) * (b.P.out + r * 2),
            uz = w.z - p.z - sin(p.yaw) * (b.P.out + r * 2);
          if (hypot(ux, uz) < r * 2 + 1.5) {
            if (big) scare(g, w, -24);
            else {
              w.vx = -cos(p.yaw) * 18;
              w.vz = -sin(p.yaw) * 18;
              w.vy = 12;
              w.spin = 12;
              letGo(g, w);
              w.y = 0.02;
              w.cool = 2;
            }
            continue;
          }
        }
        walk(f, w, dt, face);
      }
      // keep apart
      for (const w of alive)
        for (const o of alive)
          if (o !== w) {
            const dx = w.x - o.x,
              dz = w.z - o.z,
              l = hypot(dx, dz) || 1;
            if (l < 4.2) {
              w.x += (dx / l) * (4.2 - l) * 0.15;
              w.z += (dz / l) * (4.2 - l) * 0.15;
            }
          }
      // half of them gone: the others see reason
      const left = k.w.filter((w) => w.st === 'here');
      if (left.length && left.length < k.w.length && left.length * 2 <= k.w.length) for (const w of left) scare(g, w, 12);
    }
    // the last one has gone, whatever it was that frightened them
    if (k.mood !== 'flee' && !k.w.some((w) => w.st === 'here')) {
      k.mood = 'flee';
      g.stats.won++;
      g.back ||= dt;
      // those they kept are free
      for (let i = 0; i < a.n; i++)
        if (a.st[i] === SHUT && hypot(a.x[i] - k.home.x, a.z[i] - k.home.z) < 14) {
          freed(g, i);
        }
    }
    away(g, k, dt);
  }
}
/** off they run, until nobody sees them */
function away(g: Game, k: Pack, dt: number) {
  const { p, f } = g;
  for (const w of k.w)
    if (w.st === 'flee') {
      w.fear = 1;
      w.sleep = w.wake = 0;
      if (w.y > 0 || w.vy > 0) {
        fly(w, dt);
        continue;
      }
      w.cool += dt;
      if (w.ice) {
        // a block of ice does not run, it slides, and turns while it does
        w.roll = w.go = 0;
        w.yaw += dt * (2.6 - w.cool * 0.4);
        if (meets(f, w.x, w.z, w.x + w.vx * 0.1, w.z + w.vz * 0.1)) w.vx = -w.vx * 0.8;
        w.x += w.vx * dt;
        w.z += w.vz * dt;
        if (w.cool > 5) w.st = 'gone';
        continue;
      }
      const q = atan2(w.z - p.z, w.x - p.x) + sin(w.seed * 60) * 0.3,
        e = min(1, dt * 8);
      w.vx += (cos(q) * 25 - w.vx) * e;
      w.vz += (sin(q) * 25 - w.vz) * e;
      // a fence or a wall before him: over it, heels over head
      if (meets(f, w.x, w.z, w.x + w.vx * 0.42, w.z + w.vz * 0.42)) Object.assign(w, { vy: 31, y: 0.02, spin: 8 });
      walk(f, w, dt, atan2(w.vz, w.vx), false);
      if (w.cool > 3.2) w.st = 'gone';
    }
}
/** They come back, twice as many, and with an idea: if a heap of sheep is a beast, so is a heap of wolves */
function rise(g: Game, at?: PackDef): Pack {
  const { p } = g,
    x = at?.x ?? clamp(p.x + (p.x > 0 ? -34 : 34), 12 - g.f.hx, g.f.hx - 12),
    need = at?.need ?? BELIEVE,
    // over the fence behind the meadow, where one sees them come
    z = at?.z ?? 9 - g.f.hz,
    id = g.packs.reduce((n, k) => n + k.w.length, 0);
  return {
    home: { x, z },
    guard: false,
    need,
    mood: 'lie',
    t: 0,
    still: 0,
    bites: 0,
    seen: false,
    tower: 0.01,
    nap: '',
    w: STACK.map(([u, v, h], i) => ({ x: x + u, y: h * 4.1, z: z + v, vx: 0, vy: 0, vz: 0, yaw: 1.57, ph: g.rnd() * 6, go: 0, spin: 0, roll: 0, ha: 0, fear: 0, cool: 0, seed: g.rnd(), prey: -1, need, st: 'here' as const, id: id + i, hx: x, hz: z, sleep: 0, wake: 0, stiff: 0, sum: 0, up: 0, doubt: 0, bites: 0, arms: [], tired: 0 })),
  };
}
/** They walk, they wobble; a loud baa from something bigger, or any deed that hits them, and all of it comes down. Left alone it comes
 *  down as well, only later and on the flock */
function sway(g: Game, k: Pack, dt: number, said: boolean) {
  const { b, p, f } = g,
    h = k.home,
    dx = p.x - h.x,
    dz = p.z - h.z,
    d = hypot(dx, dz) || 1,
    s = b.on ? b.q!.s : 1;
  k.tower += dt;
  const near = 14 + 4 * s,
    v = g.stood < 5 || g.done > 0 ? 0 : clamp((d - near) * 1.5, 0, 9.5);
  k.seen ||= d < 40;
  // near her it only gets worse
  if (d < near + 6) k.t += dt;
  h.x += (dx / d) * v * dt;
  h.z += (dz / d) * v * dt;
  // the one that keeps the way stays before it
  const at = g.place.tower;
  if (at) {
    const u = h.x - at.x,
      w = h.z - at.z,
      e = max(1, hypot(u, w) / 12);
    h.x = at.x + u / e;
    h.z = at.z + w / e;
  }
  keep(f, h, 4, 9);
  const yaw = atan2(dz, dx),
    c = cos(yaw),
    e = sin(yaw),
    bad = 0.05 + min(0.16, k.t * 0.012);
  k.w.forEach((w, i) => {
    const [u, q, y] = STACK[i],
      a = sin(k.tower * 2.3 + y * 0.5) * bad * y * y * 2.2,
      o = sin(k.tower * 1.7 + 1 + y * 0.4) * bad * y * y * 1.8;
    w.x = h.x + c * (u + o) - e * (q + a);
    w.z = h.z + e * (u + o) + c * (q + a);
    w.y = y * 3.9 + 0.12 * sin(k.tower * 9 + i);
    w.yaw = yaw + sin(k.tower * 3 + i) * 0.12;
    w.go += ((y ? 0 : v / 9.5) - w.go) * min(1, dt * 8);
    w.ph += v * dt * 0.85;
    w.vx = w.vz = w.vy = 0;
    w.ha = max(0, w.ha - dt);
    w.fear = b.on && b.n >= k.need ? 1 : 0;
  });
  const front = (r: number) => b.on && hypot(p.x + cos(p.yaw) * r - h.x, p.z + sin(p.yaw) * r - h.z),
    hit =
      // (any part of the bull that is running into it)
      (b.on && b.deed === 1 && b.dt > 0.1 && min(front(5.5 * s) as number, front(2.5 * s) as number, front(0) as number) < 3 * s + 5) ||
      (b.on && b.deed === 2 && b.struck && b.dt < 0.4 && (front(b.P.out + b.q!.r * 2) as number) < b.q!.r * 2 + 5) ||
      (b.on && b.deed === 3 && b.dt < 0.4 && d < 9 * s + 9),
    told = said && b.on && b.n >= k.need && d < carries(g, b.n) + 5;
  if (hit || told || k.t > (at ? 26 : 13)) {
    const fled = !!hit || told;
    k.tower = 0;
    k.t = 0;
    k.mood = fled ? 'back' : 'come';
    k.home = { x: h.x, z: h.z };
    g.stop = 5;
    g.ev.push({ type: 'topple', x: h.x, z: h.z });
    for (const w of k.w) {
      const q = g.rnd() * 6.283,
        r = 6 + 11 * g.rnd() * (w.y > 0 ? 1 : 0.5);
      if (fled) scare(g, w, 14);
      w.vx = cos(q) * r + (fled ? (-dx / d) * 8 : (dx / d) * 6);
      w.vz = sin(q) * r + (fled ? (-dz / d) * 8 : (dz / d) * 6);
      w.vy = 5 + 9 * g.rnd();
      w.y = max(w.y, 0.02);
      w.spin = 8 + 8 * g.rnd();
      if (!fled) w.cool = 1.6 + g.rnd();
    }
  }
  if (said && !told) for (const w of k.w) w.ha = 1.2;
}
export function scare(g: Game, w: Wolf, v: number) {
  const { p } = g,
    dx = w.x - p.x,
    dz = w.z - p.z,
    l = hypot(dx, dz) || 1;
  letGo(g, w);
  w.st = 'flee';
  w.cool = 0;
  w.vx = (dx / l) * v;
  w.vz = (dz / l) * v;
  w.vy = 9 + w.seed * 5;
  w.y = 0.02;
  w.spin = v > 20 || v < 0 ? 13 : 0;
  w.ha = 0;
  g.ev.push({ type: 'flee', x: w.x, z: w.z });
}
/** a flock comes down on him. The one with the umbrella had seen it coming, and is carried off by it */
export function sweep(g: Game, w: Wolf) {
  scare(g, w, 13);
  w.vz = Math.abs(w.vz) + 9;
  if (!w.brolly) return;
  w.spin = 0;
  w.vx = 3;
  w.vz = 5;
  w.vy = 13;
  g.ev.push({ type: 'brolly', x: w.x, z: w.z });
}
export { fly as fall };
function fly(w: Wolf, dt: number) {
  if (w.brolly && w.st === 'flee') {
    // up and away, swinging
    w.cool += dt;
    w.vy += (7.5 - w.vy) * min(1, dt * 1.6);
    w.x += (w.vx + 5 * sin(w.cool * 2.1)) * dt;
    w.y += w.vy * dt;
    w.z += w.vz * dt;
    w.roll = 0.3 * sin(w.cool * 2.6);
    if (w.cool > 8) w.st = 'gone';
    return;
  }
  w.vy -= 38 * dt;
  w.x += w.vx * dt;
  w.y += w.vy * dt;
  w.z += w.vz * dt;
  w.roll += w.spin * dt;
  if (w.y <= 0 && w.vy < 0) {
    w.y = w.vy = 0;
    w.spin = 0;
    w.roll = 0;
  }
}
export function walk(f: Field, w: Wolf, dt: number, face: number, stay = true) {
  w.x += w.vx * dt;
  w.z += w.vz * dt;
  if (stay || inGap(f, w.x, w.z) || inRock(f, w.x, w.z)) keep(f, w, 1.4, 8);
  const s = hypot(w.vx, w.vz),
    to = s > 4 && stay && w.fear > 0.5 ? face : s > 1.5 ? atan2(w.vz, w.vx) : face;
  w.yaw = wrap(w.yaw + wrap(to - w.yaw) * min(1, dt * 10));
  w.go += (smooth(s / 9) - w.go) * min(1, dt * 10);
  w.ph += s * dt * 0.85;
}
