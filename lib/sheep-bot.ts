// Definitely Not Sheep: players made of rules, to see whether each place really needs its beast.
import { BULL, CRANE, KINDS, SNAKE } from './sheep-beast.js';
import { inGap, inRock } from './sheep-field.js';
import { carries } from './sheep-road.js';
import { BELIEVE, NONE, WILD, hypotTo, random, type Game, type Input } from './sheep-game.js';

const { atan2, cos, sin, hypot, abs, PI, floor } = Math;
export type Player = (g: Game) => Input;
export type Name = 'good' | 'casual' | 'random' | 'loose' | 'bull' | 'snake' | 'crane' | 'lazy' | 'chaos';
export const NAMES: Name[] = ['good', 'casual', 'random', 'loose', 'bull', 'snake', 'crane', 'lazy'];
/** the good one, but every few seconds its fingers slip: Space let go, X, another beast, other arrows */
export const CHAOS: Name = 'chaos';

/** eight directions, as the arrow keys give them */
export const eight = (x: number, z: number, o: Partial<Input> = {}): Input => {
  const a = Math.round(atan2(z, x) / (PI / 4)) * (PI / 4);
  return { ...NONE, x: Math.round(cos(a)), z: Math.round(sin(a)), ...o };
};
interface Mind {
  way: { x: number; z: number }[];
  goal: number;
  next: number;
  t: number;
  kind: number;
  hold: boolean;
  dx: number;
  dz: number;
  deed: boolean;
  wrong: number[];
  since: number;
}
/** round the gap, the rock and the barn: a point to steer for */
function steer(g: Game, x: number, z: number, fly = false) {
  const { p, f } = g,
    round = [
      { x: f.rock.x, z: f.rock.z, r: f.rock.r + 8 },
      ...(fly ? [] : [{ x: f.gap.x, z: f.gap.z, r: f.gap.r1 + 7 }]),
      ...(f.door.open ? [] : [{ x: f.barn.x, z: f.barn.z, r: 24 }]),
    ];
  let tx = x,
    tz = z;
  const d = hypot(x - p.x, z - p.z) || 1,
    ux = (x - p.x) / d,
    uz = (z - p.z) / d;
  for (const c of round) {
    const a = (c.x - p.x) * ux + (c.z - p.z) * uz;
    if (a < 0 || a > d) continue;
    const sx = c.x - p.x - ux * a,
      sz = c.z - p.z - uz * a,
      s = hypot(sx, sz);
    if (s >= c.r || hypot(x - c.x, z - c.z) < c.r) continue;
    tx = c.x - (sx / (s || 1)) * (c.r + 3);
    tz = c.z - (sz / (s || 1)) * (c.r + 3);
    if (abs(tx) > f.hx - 4 || abs(tz) > f.hz - 4) {
      tx = c.x + (sx / (s || 1)) * (c.r + 3);
      tz = c.z + (sz / (s || 1)) * (c.r + 3);
    }
    break;
  }
  return { x: tx - p.x, z: tz - p.z };
}
export function player(name: Name, seed = 1): Player {
  const rnd = random(seed * 31 + name.length),
    m: Mind = { way: [], goal: -1, next: 0, t: 0, kind: BULL, hold: false, dx: 0, dz: 0, deed: false, wrong: [], since: 0 };
  if (name === 'random') {
    let left = 0,
      inp = NONE;
    return (g) => {
      if (--left > 0) return { ...inp, deed: false, pick: -1 };
      left = 12 + floor(rnd() * 50);
      const a = floor(rnd() * 9);
      inp = {
        ...(a === 8 ? NONE : eight(cos((a * PI) / 4), sin((a * PI) / 4))),
        hold: rnd() < 0.55,
        deed: rnd() < 0.45,
        pick: rnd() < 0.3 ? floor(rnd() * KINDS) : -1,
      };
      void g;
      return inp;
    };
  }
  const slow = name === 'casual',
    only = ['bull', 'snake', 'crane'].indexOf(name),
    late: Input[] = [];
  const think = (g: Game): Input => {
    const { p, f, b, a } = g;
    // nothing to be had by the one beast it knows: on to the next bell, for ever
    let k = m.goal;
    if (k < 0 || (k < 3 && g.bells[k].rung) || (only >= 0 || name === 'loose' || name === 'lazy' ? g.time - m.since > 25 : false)) {
      m.since = g.time;
      const open = [0, 1, 2].filter((i) => !g.bells[i].rung);
      // all three: on through the gate
      if (!open.length) m.goal = k = 3;
      else {
        m.goal = k = name === 'good' || name === 'chaos' ? open.sort((x, y) => dist(g, x) - dist(g, y))[0] : open[floor(rnd() * open.length)];
      m.wrong = [];
      // a casual player may take the wrong one first
      m.kind = only >= 0 ? only : name === 'lazy' ? BULL : slow && rnd() < 0.35 ? floor(rnd() * 3) : [BULL, SNAKE, CRANE][k];
      }
    }
    const at = inRock(f, p.x, p.z),
      isle = hypot(p.x - f.gap.x, p.z - f.gap.z) < f.gap.r0 + 1;
    // never let go in the air
    if (b.on && b.alt > 0.2 && k !== 0) return g.bells[2].rung ? eight(6 - p.x, 10 - p.z, { hold: true }) : eight(f.gap.x - p.x, f.gap.z - p.z, { hold: true });
    // ---- wolves near and the flock big enough: stand and say so ----
    if (name !== 'loose')
      for (const w of g.packs) {
        if (!w.w.some((q) => q.st === 'here') || at || isle) continue;
        const d = Math.min(...w.w.filter((q) => q.st === 'here').map((q) => hypot(q.x - p.x, q.z - p.z)));
        const near = carries(g, g.count) - 3;
        if (d < near + 5 && g.count >= BELIEVE * 1.15) {
          const w1 = w.w.filter((q) => q.st === 'here').sort((q, r) => hypot(q.x - p.x, q.z - p.z) - hypot(r.x - p.x, r.z - p.z))[0],
            go = d < near ? NONE : eight(w1.x - p.x, w1.z - p.z);
          return { ...go, hold: true, deed: b.on && b.t > b.T && b.cool <= 0 && d < near && g.tick % 20 === 0, pick: only >= 0 ? only : -1 };
        }
      }
    // ---- out again with everybody who was in there ----
    if (at === 2 && g.bells[1].rung) {
      if (left(g, f.rock.hollow!, 14) && !b.on && name !== 'loose') return toLeft(g, f.rock.hollow!, 14);
      if (only >= 0 && only !== SNAKE) return NONE;
      return through(g, false);
    }
    if (at === 2 && !g.bells[1].rung) return eight(g.bells[1].x - p.x, g.bells[1].z - p.z, { hold: name !== 'loose' });
    if (at === 1) return through(g, !g.bells[1].rung);
    if (isle && g.bells[2].rung) {
      if (left(g, f.gap, 16) && b.alt < 0.1) return toLeft(g, f.gap, 16);
      const x = 6 - p.x,
        z = 10 - p.z;
      return eight(x, z, { hold: true, pick: CRANE, deed: b.on && b.t > b.T && g.tick % 9 === 0 });
    }
    // ---- out of the barn by its door ----
    if (g.bells[0].rung) {
      const c = cos(f.barn.yaw),
        s = sin(f.barn.yaw),
        lx = (p.x - f.barn.x) * c + (p.z - f.barn.z) * s,
        lz = (p.z - f.barn.z) * c - (p.x - f.barn.x) * s;
      if (abs(lx) < 20 && abs(lz) < 14) return lx < 13 && abs(lz) > 4 ? eight(f.barn.x + c * 10 - p.x, f.barn.z + s * 10 - p.z) : eight(f.door.x + c * 12 - p.x, f.door.z + s * 12 - p.z);
    }
    // ---- too few: gather first ----
    const need = name === 'loose' ? 0 : slow ? 290 : 280;
    if (g.count < need && g.time < 90) {
      let best = -1,
        bd = 1e9;
      for (let i = 0; i < a.n; i += 5)
        if (a.st[i] === WILD) {
          const d = hypot(a.x[i] - p.x, a.z[i] - p.z);
          if (d < bd && !inRock(f, a.x[i], a.z[i]) && hypot(a.x[i] - f.gap.x, a.z[i] - f.gap.z) > f.gap.r1) {
            bd = d;
            best = i;
          }
        }
      if (best >= 0) {
        const s = steer(g, a.x[best], a.z[best]);
        return eight(s.x, s.z);
      }
    }
    if (k === 3) {
      const w = steer(g, f.gate.x - 3, f.gate.z);
      return eight(w.x, w.z);
    }
    if (k === 0) {
      const o = f.door,
        c = cos(f.barn.yaw),
        s = sin(f.barn.yaw),
        fx = o.x + c * 26,
        fz = o.z + s * 26,
        side = abs((p.x - o.x) * -s + (p.z - o.z) * c),
        front = (p.x - o.x) * c + (p.z - o.z) * s;
      if (!o.open) {
        // too near for a run-up: back first
        if (!b.alt && (front < 9 || side > 9)) m.hold = false;
        if (front > 22 && side < 5) m.hold = true;
        if (!m.hold && !b.deed) {
          const w = steer(g, fx, fz);
          return eight(w.x, w.z);
        }
        const x = o.x - p.x,
          z = o.z - p.z;
        if (name === 'loose') return eight(x, z);
        return eight(x, z, { hold: true, pick: m.kind, deed: b.on && b.t > b.T && front < 27 && g.tick % 6 === 0 });
      }
      const w = front > 4 && side > 7 ? { x: fx - p.x, z: fz - p.z } : { x: g.bells[0].x - p.x, z: g.bells[0].z - p.z };
      return eight(w.x, w.z);
    }
    if (k === 1) {
      const q = f.rock.way[0];
      if (hypot(q.x - p.x, q.z - p.z) > 4 && hypot(f.rock.way[1].x - p.x, f.rock.way[1].z - p.z) > 9) {
        const w = steer(g, q.x, q.z);
        return eight(w.x, w.z, { hold: hypot(w.x, w.z) < 14 && name !== 'loose', pick: m.kind });
      }
      return through(g, true);
    }
    const x = f.gap.x - p.x,
      z = f.gap.z - p.z,
      d = hypot(x, z);
    return eight(x, z, {
      hold: name !== 'loose' && d < f.gap.r1 + 22,
      pick: m.kind,
      deed: b.on && b.t > b.T && d < f.gap.r1 + 9 && d > f.gap.r0 && g.tick % 9 === 0,
    });
  };
  const through = (g: Game, inn: boolean): Input => {
    const { p, f } = g,
      way = f.rock.way,
      pick = only >= 0 ? only : m.kind === SNAKE || m.goal !== 1 || !inn ? SNAKE : m.kind;
    // the next bend it can see
    const list = inn ? [...way, f.rock.hollow!] : [f.rock.hollow!, ...[...way].reverse()];
    let i = 0,
      bd = 1e9;
    for (let k = 0; k < list.length - 1; k++) {
      const a = list[k],
        c = list[k + 1],
        dx = c.x - a.x,
        dz = c.z - a.z,
        t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz))),
        d = hypot(p.x - a.x - dx * t, p.z - a.z - dz * t);
      if (d < bd - 0.01) {
        bd = d;
        i = k + (t > 0.86 ? 2 : 1);
      }
    }
    const q = list[Math.min(i, list.length - 1)];
    return eight(q.x - p.x, q.z - p.z, { hold: name !== 'loose', pick });
  };
  return (g) => {
    let inp = think(g);
    if (slow) {
      // a quarter of a second behind, and after three vain tries it takes another beast
      const t = Object.values(g.tries).reduce((x, y) => x + y, 0);
      if (t !== m.t) {
        m.t = t;
        if (m.goal >= 0 && m.goal < 3 && !g.bells[m.goal].rung && m.kind !== [BULL, SNAKE, CRANE][m.goal] && rnd() < 0.6) m.kind = (m.kind + 1) % 3;
      }
      late.push(inp);
      inp = late.length > 15 ? late.shift()! : NONE;
    }
    if (name === 'loose') inp = { ...inp, hold: false, deed: false };
    if (name === 'chaos') {
      if (--m.next < 0) {
        m.next = 60 + floor(rnd() * 260);
        m.way = [{ x: floor(rnd() * 4), z: 20 + floor(rnd() * 80) }];
        m.dx = floor(rnd() * 8);
      }
      const w = m.way[0];
      if (w && w.z-- > 0) {
        const a = (m.dx * PI) / 4;
        if (w.x === 0) inp = { ...inp, hold: false };
        else if (w.x === 1) inp = { ...inp, hold: true, deed: w.z % 23 === 0 };
        else if (w.x === 2) inp = { ...inp, hold: w.z % 40 > 18, pick: w.z % 20 ? -1 : floor(rnd() * KINDS) };
        else inp = { ...eight(cos(a), sin(a)), hold: true, pick: w.z % 30 ? -1 : CRANE, deed: w.z % 25 === 0 };
      }
    }
    return inp;
  };
}
const dist = (g: Game, i: number) => hypotTo(g, g.bells[i].x, g.bells[i].z);
const left = (g: Game, c: { x: number; z: number }, r: number) => {
  let n = 0;
  for (let i = 0; i < g.a.n; i++) if (g.a.st[i] === WILD && hypot(g.a.x[i] - c.x, g.a.z[i] - c.z) < r) n++;
  return n > 4;
};
function toLeft(g: Game, c: { x: number; z: number }, r: number): Input {
  const { a, p } = g;
  let bd = 1e9,
    x = 0,
    z = 0;
  for (let i = 0; i < a.n; i++)
    if (a.st[i] === WILD && hypot(a.x[i] - c.x, a.z[i] - c.z) < r) {
      const d = hypot(a.x[i] - p.x, a.z[i] - p.z);
      if (d < bd) {
        bd = d;
        x = a.x[i] - p.x;
        z = a.z[i] - p.z;
      }
    }
  return eight(x, z);
}
