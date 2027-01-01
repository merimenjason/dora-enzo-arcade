// Definitely Not Sheep: the castle. A moat, a tower that wants a bull from above, a drain only a snake gets through, and then the same
// again in one breath; and between the two a bridge that stays down only as long as Enzo holds it from inside, which he does as long as
// she holds Space.
import { BULL, CRANE, SNAKE } from './sheep-beast.js';
import { across, empty, named, wall, type Field, type Spot } from './sheep-field.js';
import { NONE, step, wrap, type Game, type Input } from './sheep-game.js';
import { lead, merge, mirror, type Siege, type SiegeDef } from './sheep-siege.js';
import { scare } from './sheep-wolves.js';

const { hypot, atan2, max, min, PI } = Math;
export interface CastleDef {
  /** the yard behind the kitchen where they wait for him, and the machines there are none of */ siege: SiegeDef;
  /** what he passes: the hatch, the wheels of cheese behind the cook, the winch. Along x = way, from z to z */ way: number;
  hatch: number;
  cheese: number;
  winch: number;
  /** the grating he comes out by, and where to */ port: Spot;
  /** how many the plate takes */ plate: Spot & { need: number };
  /** the moat with the bridge */ rift: number;
  /** a volleyball net over the wall */ net: number;
  /** three in a row: the moat, the roof, the end of the drain */ rows: { rift: number; door: number; out: number }[];
}
export interface Castle {
  def: CastleDef;
  /** 0 he is not there yet, 1 before the hatch, 2 behind the cook, 3 at the winch, 4 she is over, 5 he is out */ stage: number;
  /** seconds in this stage */ t: number;
  /** he sits on it: how far it is down, 0..1 */ hold: boolean;
  down: number;
  /** a bull on the plate: how far the grating is up */ plate: boolean;
  up: number;
  /** three in a row: which, how far (1 over the moat, 2 through the roof, 3 out), and for how long */ row: { i: number; k: number; t: number };
  /** the best of each, in seconds; 0 = not in one breath yet */ best: number[];
  /** seconds since the whole of it came down */ fall: number;
  /** seconds since they have last let their own sheep speak, to look dreadful */ dread: number;
}
export const makeCastle = (def: CastleDef): Castle => ({ def, stage: 0, t: 0, hold: false, down: 0, plate: false, up: 0, row: { i: -1, k: 0, t: 0 }, best: def.rows.map(() => 0), fall: 0, dread: 99 });
/** where he is: a passage of his own, with nothing in it that is not in the way of a small flock */
export function passage(d: CastleDef): Field {
  const f = empty(150, 266, { x: 0, z: -266, need: 1 }),
    c = [
      { x: d.way - 17, z: d.hatch + 22 },
      { x: d.way + 17, z: d.hatch + 22 },
      { x: d.way + 17, z: d.winch - 12 },
      { x: d.way - 17, z: d.winch - 12 },
    ];
  c.forEach((q, i) => f.walls.push(wall(q, c[(i + 1) % 4])));
  return named(f);
}
/** one breath: from the first beat of the wings to the end of the drain, and Space never let go */
export const BREATH = 14;
/** where he stands, what he needs there, and what the marker shows */
export function station(c: Castle): { x: number; z: number; kind: number } | null {
  const { def: d } = c;
  return c.stage === 1 ? { x: d.way, z: d.hatch, kind: SNAKE } : c.stage === 2 ? { x: d.way, z: d.cheese, kind: BULL } : c.stage === 3 ? { x: d.way, z: d.winch, kind: CRANE } : null;
}
function go(g: Game, c: Castle, n: number) {
  c.stage = n;
  c.t = 0;
  g.siege!.copy = false;
  const { p } = g.siege!.twin;
  g.ev.push({ type: 'inside', x: p.x, z: p.z, i: n });
}
/** Enzo in the kitchen: before each thing he waits for the shape it takes, and what she does he does */
function his(g: Game, c: Castle, s: Siege) {
  const t = s.twin,
    { p, b } = t,
    { def: d } = c,
    stands = b.on && b.t > b.T * 0.8,
    inp: Input = { ...NONE, hold: g.b.on, pick: g.kind },
    to = (x: number, z: number, near: number) => {
      const dx = x - p.x,
        dz = z - p.z,
        l = hypot(dx, dz) || 1;
      if (l > near) Object.assign(inp, { x: dx / l, z: dz / l });
      return l;
    };
  if (!g.b.on) s.copy = false;
  if (c.stage === 1) {
    // a hatch for cats: only a snake
    if (stands && b.kind === SNAKE) {
      to(d.way, d.cheese + 14, 1);
      if (p.z < d.hatch - 9) go(g, c, 2);
    } else if (to(d.way, d.hatch + 9, 1.5) < 4 && b.on && b.kind !== SNAKE) Object.assign(inp, { x: 0, z: 0 });
  } else if (c.stage === 2) {
    to(d.way, d.cheese + 13, 2);
    if (stands && b.kind === BULL && !b.deed && s.copy) {
      s.copy = false;
      Object.assign(inp, { x: 0, z: -1, deed: true });
    }
    if (b.deed === BULL + 1) {
      Object.assign(inp, { x: 0, z: -1 });
      if (p.z < d.cheese + 5) go(g, c, 3);
    }
  } else if (c.stage === 3) {
    // up on the handle of the winch, and there it sits
    const l = to(d.way, d.winch, 2.5);
    if (stands && b.kind === CRANE && !b.deed && l > 9) Object.assign(inp, { deed: true });
    // (never on beyond it)
    if (b.deed === CRANE + 1 && l < 7) Object.assign(inp, { x: 0, z: 0 });
    c.hold = stands && b.kind === CRANE && l < 10;
  } else if (c.stage === 4) {
    c.hold = false;
    to(d.port.x, d.port.z, 3);
    if (c.up > 0.6) to(d.port.x + 40, d.port.z, 3);
  }
  t.ev = [];
  step(t, inp);
  if (!b.on && !inp.x && !inp.z) p.yaw = wrap(p.yaw + wrap(-PI / 2 - p.yaw) * 0.1);
  for (const q of t.ev) if (q.type === 'land' || q.type === 'leap') g.ev.push(q);
  mirror(g, s);
}
/** the bridge under her feet goes up: to the side she is nearer to */
function tip(g: Game, c: Castle) {
  const { a, p, f } = g,
    r = f.rifts[c.def.rift],
    off = (z: number, x: number) => {
      const e = across(r, x, z);
      return Math.abs(e) < r.half + 1.5 ? (e > 0 ? r.half + 2 - e : -r.half - 2 - e) : 0;
    };
  if (!g.b.alt) p.z += off(p.z, p.x);
  for (let i = 0; i < a.n; i++) if (a.mine[i] && a.seat[i] < 0) a.z[i] += off(a.z[i], a.x[i]);
}
/** three in a row: how far she is */
function row(g: Game, c: Castle, dt: number) {
  const { p, b, f } = g,
    q = c.row;
  if (q.i < 0) {
    const i = c.def.rows.findIndex((r, k) => !c.best[k] && !f.doors[r.door].open && Math.abs(across(f.rifts[r.rift], p.x, p.z)) < f.rifts[r.rift].half + 6);
    if (i >= 0 && b.deed === CRANE + 1 && b.alt > 2) Object.assign(q, { i, k: 1, t: 0 });
    return;
  }
  q.t += dt;
  const r = c.def.rows[q.i];
  if (q.k === 1 && f.doors[r.door].open) {
    q.k = 2;
    g.ev.push({ type: 'inrow', x: p.x, z: p.z, i: 2 });
  }
  if (q.k === 2 && p.z < r.out) {
    const n = b.on && q.t < BREATH ? 3 : 0;
    c.best[q.i] = q.t;
    if (n) g.ev.push({ type: 'breath', x: p.x, z: p.z, i: q.i });
    q.i = -1;
  } else if (!b.on || q.t > BREATH + 4) q.i = -1;
}
export function castle(g: Game, dt: number) {
  const c = g.castle!,
    s = g.siege!,
    { p, b, f } = g,
    { def: d } = c,
    r = f.rifts[d.rift],
    { mid } = s.def;
  c.t += dt;
  s.t += dt;
  if (!c.stage && !s.merged && hypot(p.x - mid.x, p.z - mid.z) < 50 && b.alt <= 0 && p.z < mid.z + 14) {
    Object.assign(s, { on: true, t: 0, hop: 0, hx: g.enzo.x, hy: g.enzo.y, hz: g.enzo.z });
    go(g, c, 1);
    g.ev.push({ type: 'enlist', x: mid.x, z: mid.z });
  }
  if (s.on && g.ev.some((q) => q.type === 'charge' || q.type === 'baa')) s.copy = true;
  if (s.on) {
    his(g, c, s);
    lead(g, s, dt);
  } else if (!s.merged) {
    s.twin.ev = [];
    step(s.twin, NONE);
    mirror(g, s);
  }
  // ---- the bridge ----
  const was = r.bridge!.down;
  c.down = min(1, max(0, c.down + (c.hold ? 1.7 : -2.4) * dt));
  r.bridge!.down = c.down > 0.82;
  if (was !== r.bridge!.down) {
    f.rev++;
    g.ev.push({ type: r.bridge!.down ? 'down' : 'lift', x: r.bridge!.x, z: r.z });
    if (was) tip(g, c);
  }
  if (c.stage === 3 && across(r, p.x, p.z) < -r.half - 3 && b.alt <= 0) go(g, c, 4);
  // ---- the plate, and the grating ----
  const at = c.stage === 4 && b.on && b.kind === BULL && b.t > b.T * 0.8 && !b.deed && hypot(p.x - d.plate.x, p.z - d.plate.z) < 9;
  if (at !== c.plate) {
    c.plate = at;
    if (at) g.ev.push({ type: 'plate', ...d.plate });
  }
  c.up = min(1, max(0, c.up + (at ? 1.6 : -1.2) * dt));
  if (c.stage === 4 && at && c.up > 0.6)
    for (const w of s.twin.f.walls) if (w.ax > d.way && w.bx > d.way && w.on) {
      w.on = false;
      s.twin.f.rev++;
    }
  if (c.stage === 4 && s.twin.p.x > d.port.x + 9) {
    go(g, c, 5);
    merge(g, s);
  }
  // (he looks to where she is)
  if (c.stage === 4 && !s.twin.b.on) s.twin.p.yaw = atan2(p.z - s.twin.p.z, p.x - s.twin.p.x);
  if (f.net) f.net.on = c.stage < 4 && !r.bridge!.down;
  row(g, c, dt);
  // the cook looks into his pot, whatever happens behind him; the one with the key is there when there is nothing left to lock
  const [cook, key] = g.packs.filter((q) => q.nap === 'crew').map((q) => q.w[0]);
  if (cook) cook.yaw = 0;
  if (key) Object.assign(key, { st: c.fall > 3.9 ? 'here' : 'gone', yaw: c.fall > 6.2 ? 1.2 : -2.2 });
  c.dread += dt;
  if (!c.fall && c.dread > 7.5 && p.z < f.gate.z + 56) {
    c.dread = 0;
    g.ev.push({ type: 'dread', x: f.gate.x, z: f.gate.z - 11 });
  }
  if (f.gate.open) {
    if (c.fall < 5.3 && c.fall + dt >= 5.3) g.ev.push({ type: 'manners', x: f.gate.x, z: f.gate.z });
    if (!c.fall) {
      g.ev.push({ type: 'cards', x: f.gate.x, z: f.gate.z });
      // uphill, all of them, and nobody looks round
      for (const k of g.packs) if (!k.nap) for (const w of k.w) if (w.st === 'here') scare(g, w, 26 + 6 * g.rnd());
    }
    c.fall += dt;
  }
}
