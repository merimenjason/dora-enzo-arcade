// Black Ice: the Baron's ironwork. Drills chase Dora, thieves go for the tea and ignore her, the polisher rubs out lines
// and is drawn by them, and his ice-yacht runs dead straight. All of it is heavy: loose ice tips under it. No DOM.
import { CUT, FLOE, ICE, LAND, WATER, type Field } from './black-ice-grid.js';
import type { BlackIce, Drill, Slab, Yacht } from './black-ice-game.js';

const TPS = 60;
export const DRILL = { r: 0.5, speed: 4.1 / TPS, reach: 1.75, wind: 40, hit: 1.05, stuck: 190, pull: 24, mass: 4, lost: 170 };
export const THIEF = { speed: 2.7 / TPS, laden: 2.3 / TPS, grab: 70, mass: 3 };
export const POLISH = { speed: 2.5 / TPS, chew: 0.6 / TPS, turn: 0.035, r: 0.85, len: 1.15, wide: 0.72, mass: 14, hit: 1.02, need: 9, buff: 300, fast: 4 / TPS };
export const YACHT = { len: 2.1, half: 0.75, runner: 0.55, speed: 13.5 / TPS, aim: 92, lock: 26, rest: 60, stuck: 360, bank: 400, mass: 15, hit: 1.15, need: 7.5 };
/** ticks a thief takes from the edge of the ice into the snow */
export const AWAY = 34;
const hyp = Math.hypot, wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const turn = (a: number, to: number, by: number) => { const d = wrap(to - a); return wrap(a + clamp(d, -by, by)); };
export const MASS = (q: Drill) => (q.kind === 'polish' ? POLISH.mass : q.kind === 'thief' ? THIEF.mass : DRILL.mass);
/** on its feet and able to weigh on something */
export const up = (q: Drill) => q.state !== 'enter' && q.state !== 'leap' && q.state !== 'doomed' && q.state !== 'sunk' && q.state !== 'gone';
export const alive = (q: Drill) => q.state !== 'doomed' && q.state !== 'sunk' && q.state !== 'gone';

/** ways to places, worked out afresh a few times a second and shared by everything going there */
export class Ways { private all = new Map<string, { f: Field; t: number }>(); constructor(private g: BlackIce) {}
  to(key: string, x: number, z: number, r: number, every = 14) { const w = this.all.get(key); if (w && this.g.tick - w.t < every) return w.f; const f = this.g.grid.field(x, z, r); this.all.set(key, { f, t: this.g.tick }); return f; }
  clear() { this.all.clear(); }
}
/** the way to go in a field, keeping to the last point given until it is reached */
function steer(g: BlackIce, q: Drill, f: Field, r: number) {
  if (q.wt > 0 && hyp(q.wx - q.x, q.wz - q.z) > 0.16) { q.wt--; return Math.atan2(q.wx - q.x, q.wz - q.z); }
  const p = g.grid.onward(f, q.x, q.z, r); q.wt = 0; if (!p) return null; if (!p.there) { q.wx = p.x; q.wz = p.z; q.wt = 24; } return Math.atan2(p.x - q.x, p.z - q.z);
}
/** go along heading `a`, or as near it as there is room; false when boxed in */
function walk(g: BlackIce, q: Drill, a: number, v: number, r: number, ease = 0.12) {
  // where it is a tight fit it goes through sideways rather than stand there for good
  for (const [R, from, to] of [[r, 0, 5], [r * 0.7, 0, 5], [r, 5, 11], [r * 0.7, 5, 11]]) for (let k = from; k < to; k++) { const b = a + Math.ceil(k / 2) * 0.22 * (k % 2 ? 1 : -1) * (q.id % 2 ? 1 : -1), x = q.x + Math.sin(b) * v, z = q.z + Math.cos(b) * v; if (g.grid.can(x, z, R)) { q.x = x; q.z = z; q.face = turn(q.face, b, ease); return true; } }
  if (!g.grid.can(q.x, q.z, r)) { const p = g.free(q.x, q.z, r + 0.04); if (p) { q.x += clamp(p.x - q.x, -0.06, 0.06); q.z += clamp(p.z - q.z, -0.06, 0.06); } } return false;
}
function apart(g: BlackIce, q: Drill, a: number, gap: number) { let ax = Math.sin(a), az = Math.cos(a); for (const o of g.drills) if (o !== q && alive(o)) { const r = hyp(q.x - o.x, q.z - o.z), G = o.kind === 'polish' ? 2.4 : gap; if (r < G && r > 0.01) { ax += ((q.x - o.x) / r) * (G - r) * 0.9; az += ((q.z - o.z) / r) * (G - r) * 0.9; } } return Math.atan2(ax, az); }
/** no way to where it is going. Marooned on a scrap of ice it winds down and goes through; on the main sheet it waits */
/** the last of a wave, in a stage where that would be a wait: it comes at a run */
export const overwound = (g: BlackIce) => !!g.stage.hurry && g.beat > 2 && g.alive() === 1;
function giveUp(g: BlackIce, q: Drill) { if (q.lost % 60) return false; if (q.lost < 2400 || g.stage.patient) { const G = g.grid, mine = G.reach(q.x, q.z); let own = 0, all = 0; for (let c = 0; c < G.n; c++) { own += mine[c]; const s = G.st[c]; if (s === ICE || s === CUT || s === FLOE) all++; } if (own > all * (g.stage.patient ? 0.15 : 0.5)) return false; } q.state = 'sunk'; q.t = 0; q.tx = q.tz = 0; g.stats.drops++; g.emit({ k: 'splash', x: q.x, z: q.z, size: 1, kind: 'drill' }); g.emit({ k: 'drop', n: 1, x: q.x, z: q.z }); return true; }

export function moveIron(g: BlackIce, q: Drill) {
  q.t++; q.key += q.state === 'chase' || q.state === 'flee' ? 0.18 : q.state === 'stuck' ? 0.03 : 0.08;
  if (q.state === 'enter') {
    const T = q.kind === 'polish' ? 80 : 44, k = Math.min(1, q.t / T); if (q.t === 1) { q.tx = q.x; q.tz = q.z; } q.x = q.sx + (q.tx - q.sx) * k; q.z = q.sz + (q.tz - q.sz) * k; q.y = q.kind === 'polish' ? -2.6 * (1 - k) ** 1.6 : Math.sin(k * Math.PI) * 2 - 2 * (1 - k) ** 2; /* out of the snow behind the bank */ if (q.t === 4 || (q.kind === 'polish' && q.t < 50 && q.t % 12 === 0)) g.emit({ k: 'dive', x: q.x, z: q.z, big: q.kind === 'polish' });
    if (k >= 1) { q.state = 'chase'; q.t = 0; q.y = 0; q.tx = 0; q.tz = 1; g.emit({ k: 'slam', id: q.id, x: q.x, z: q.z }); } return;
  }
  if (q.state === 'leap') { const k = Math.min(1, q.t / 24); q.x = q.sx + (q.tx - q.sx) * k; q.z = q.sz + (q.tz - q.sz) * k; q.y = Math.sin(k * Math.PI) * 0.9; if (k >= 1) { q.y = 0; q.state = q.busy === -2 ? 'flee' : q.busy < 0 && q.kind === 'polish' ? 'stall' : 'chase'; q.busy = 0; q.t = 0; q.lost = 0; q.tx = 0; q.tz = 1; g.emit({ k: 'slam', id: q.id, x: q.x, z: q.z }); } return; }
  if (q.state === 'gone') { /* off the ice in one jump and into the snow */ const k = Math.min(1, q.t / (AWAY - 4)); q.x = q.sx + (q.tx - q.sx) * k; q.z = q.sz + (q.tz - q.sz) * k; q.y = Math.sin(k * Math.PI) * 1.5 - 2 * k * k; if (q.t === AWAY - 9) g.emit({ k: 'dive', x: q.tx, z: q.tz }); return; } if (q.state === 'doomed') return; if (q.state === 'sunk') { if (q.t < 24) { q.x += q.tx * (1 - q.t / 24) * 2; q.z += q.tz * (1 - q.t / 24) * 2; } q.y = Math.max(-6, q.y - (q.t < 24 ? 0.085 : 0.05)); return; }
  if (q.kind === 'thief') thief(g, q); else if (q.kind === 'polish') return polish(g, q); else drill(g, q);
  // jammed: a second and a half without getting anywhere, though there is a way. It hops out of whatever holds it
  if ((q.state === 'chase' || q.state === 'flee') && q.lost < 20) { if (++q.pt < 90) return; const still = hyp(q.x - q.px, q.z - q.pz) < 0.35; q.pt = 0; q.px = q.x; q.pz = q.z; const to = q.kind === 'drill' ? g.dora : q.state === 'flee' ? { x: q.hx, z: q.hz } : g.hut!; if (!still || hyp(to.x - q.x, to.z - q.z) < 2) return;
    // jammed again in the same place: it takes a longer jump each time, or it would hop to and fro for ever
    q.jams = hyp(q.x - q.jx, q.z - q.jz) < 4 ? q.jams + 1 : 0; if (!q.jams) { q.jx = q.x; q.jz = q.z; } const far = Math.min(3.6, Math.max(0, q.jams - 1) * 0.9);
    let best: { x: number; z: number } | null = null, bs = 1e9; for (let k = 0; k < 32; k++) { const a = (k / 16) * Math.PI * 2, r = (k < 16 ? 1.2 : 2.2) + far, x = q.x + Math.sin(a) * r, z = q.z + Math.cos(a) * r, t = hyp(to.x - x, to.z - z); if (t < bs && g.grid.can(x, z, 0.6)) { bs = t; best = { x, z }; } } if (best) { Object.assign(q, { state: 'leap', t: 0, sx: q.x, sz: q.z, tx: best.x, tz: best.z, wt: 0, busy: q.state === 'flee' ? -2 : 0 }); g.emit({ k: 'leap', id: q.id }); } } else q.pt = 0;
}

// ---- drills: they come for Dora ----
function drill(g: BlackIce, q: Drill) {
  const d = g.dora, dx = d.x - q.x, dz = d.z - q.z, D = hyp(dx, dz);
  if (q.state === 'chase') {
    // ten seconds of dithering inside two metres (she is on a point it can almost reach): it takes a run and jumps
    // the lot. One that is being led about is never still that long, so it never does this to a player baiting it
    if (q.t === 1 || hyp(q.x - q.sx, q.z - q.sz) > 2) { q.sx = q.x; q.sz = q.z; q.still = 0; } else q.still++;
    if (q.still > 600 && q.still % 60 === 0 && D < 5.5) { let to: { x: number; z: number } | null = null, bs = 1e9; for (let k = 0; k < 48; k++) { const a = (k / 16) * Math.PI * 2, r = 1.3 + Math.floor(k / 16) * 0.45, x = d.x + Math.sin(a) * r, z = d.z + Math.cos(a) * r, t = hyp(x - q.x, z - q.z); if (t < bs && g.grid.can(x, z, DRILL.r)) { bs = t; to = { x, z }; } } if (!to) { const s = g.slabs.find((o) => o.phase === 'raft' && hyp(o.cx - d.x, o.cz - d.z) < 4); if (s) to = { x: s.cx, z: s.cz }; } if (to) { Object.assign(q, { state: 'leap', t: 0, sx: q.x, sz: q.z, tx: to.x, tz: to.z, wt: 0, still: 0, face: Math.atan2(to.x - q.x, to.z - q.z) }); g.emit({ k: 'leap', id: q.id }); return; } }
    let h = steer(g, q, g.ways.to('dora', d.x, d.z, DRILL.r, 12), DRILL.r); if (q.busy > 12) h = null; q.lost = h === null ? q.lost + 1 : 0; const afloat = !!g.raftAt(q.x, q.z); if (afloat) q.lost = Math.min(q.lost, 20);
    if (h !== null && !afloat && ahead(g, q, h)) { if (board(g, q)) return; q.busy = 0; q.pt = 0; return; }
    if (h === null && q.lost > 20) { // no way on foot: over the nearest loose ice, if there is any, in one jump
      const via = stepping(g, q); if (via) { if (hyp(via.bx - q.x, via.bz - q.z) < 1.3) { board(g, q, via.id); q.lost = 21; return; } h = steer(g, q, g.ways.to(`raft${via.id}`, via.bx, via.bz, DRILL.r, 30), DRILL.r); if (h !== null) q.lost = 21; } else if (h === null && q.lost > 80 && q.lost % 10 === 0) { const o = overWater(g, q); if (o) { Object.assign(q, { state: 'leap', t: 0, sx: q.x, sz: q.z, tx: o.x, tz: o.z, face: Math.atan2(o.x - q.x, o.z - q.z) }); g.emit({ k: 'leap', id: q.id }); return; } }
      if (h === null && !via && !afloat && q.lost > 60) { const a = Math.atan2(dx, dz), x = q.x, z = q.z; walk(g, q, a, DRILL.speed * 0.7, DRILL.r); if (hyp(d.x - q.x, d.z - q.z) > D - 0.01) { q.x = x; q.z = z; } } // as near to her as the ice goes
      if (h === null && !g.grid.can(q.x, q.z, DRILL.r)) { const p = g.free(q.x, q.z, DRILL.r + 0.04); if (p) { q.x += clamp(p.x - q.x, -0.05, 0.05); q.z += clamp(p.z - q.z, -0.05, 0.05); } } }
    // a neck too narrow for it: after a while it goes along sideways
    let r = DRILL.r; if (h === null && q.lost > 45) { h = steer(g, q, g.ways.to('slim', d.x, d.z, 0.3, 12), 0.3); if (h !== null) { r = 0.3; q.lost = 46; } }
    if (q.lost > DRILL.lost && giveUp(g, q)) return;
    q.halt = 0; if (h !== null) q.busy = walk(g, q, r < DRILL.r ? h : apart(g, q, h, 1.7), DRILL.speed * (g.stage.drillPace ?? 1) * (overwound(g) ? 1.25 : 1) * (r < DRILL.r ? 0.7 : 1) * Math.min(1, q.t / 12), r, 0.36) ? 0 : q.busy + 1;
    if (D < DRILL.reach && q.t > 20 && !g.fest && d.state !== 'hop' && d.state !== 'cheer') { q.state = 'wind'; q.t = 0; g.emit({ k: 'wind', id: q.id }); }
  } else if (q.state === 'wind') {
    if (q.t < 16) q.face = turn(q.face, Math.atan2(dx, dz), 0.1); if (q.t < DRILL.wind) return; q.state = 'stuck'; q.t = 0; const x = q.x + Math.sin(q.face) * 0.7, z = q.z + Math.cos(q.face) * 0.7; g.emit({ k: 'slam', id: q.id, x, z }); if (hyp(d.x - x, d.z - z) < DRILL.hit) g.hurt(q.x, q.z);
  } else if (q.state === 'stuck') { if (q.t > DRILL.stuck) { q.state = 'pull'; q.t = 0; } } else if (q.state === 'pull' && q.t > DRILL.pull) { q.state = 'chase'; q.t = 0; }
}
/** loose ice right in front of it, going that way */
function ahead(g: BlackIce, q: Drill, h: number) { for (const r of [0.45, 0.75]) if (g.grid.state(q.x + Math.sin(h) * r, q.z + Math.cos(h) * r) === FLOE) return true; return false; }
/** iron takes loose ice for ice. It stops at the edge until the others have caught up, and then they all jump on together */
function board(g: BlackIce, q: Drill, id = -1) {
  let s: Slab | null = null, bd = 1e9; for (const o of g.slabs) if (o.phase === 'raft') { if (id >= 0 ? o.id !== id : false) continue; for (let k = 0; k < o.cells.length; k += 3) { const c = o.cells[k], m = hyp(((c % g.grid.w) + 0.5) * 0.125 - q.x, (Math.floor(c / g.grid.w) + 0.5) * 0.125 - q.z); if (m < bd) { bd = m; s = o; } } } if (!s) return false;
  q.halt++; q.face = turn(q.face, Math.atan2(s.cx - q.x, s.cz - q.z), 0.2); const late = g.drills.some((o) => o !== q && o.kind === 'drill' && (o.state === 'chase' || o.state === 'enter' || o.state === 'pull') && !o.halt && hyp(o.x - q.x, o.z - q.z) < 8 && !g.raftAt(o.x, o.z)); if (q.halt < 8 || (late && q.halt < 110)) return false;
  const all = g.drills.filter((o) => o.kind === 'drill' && o.state === 'chase' && o.halt > 0 && hyp(o.x - q.x, o.z - q.z) < 8), R = Math.sqrt(s.area) * 0.3; all.forEach((o, k) => { const a = Math.atan2(o.x - s!.cx, o.z - s!.cz) + (all.length > 1 ? (k / (all.length - 1) - 0.5) * 1.6 : 0); let r = all.length > 1 ? R : 0; while (r > 0 && g.raftAt(s!.cx + Math.sin(a) * r, s!.cz + Math.cos(a) * r) !== s) r -= 0.1; const x = s!.cx + Math.sin(a) * Math.max(0, r), z = s!.cz + Math.cos(a) * Math.max(0, r); Object.assign(o, { state: 'leap', t: 0, halt: 0, lost: 0, sx: o.x, sz: o.z, tx: x, tz: z, wt: 0, face: Math.atan2(x - o.x, z - o.z) }); g.emit({ k: 'leap', id: o.id }); }); return true;
}
/** a narrow stretch of water it can clear with one clockwork leap, if that brings it nearer to her */
function overWater(g: BlackIce, q: Drill) { const d = g.dora, D = hyp(d.x - q.x, d.z - q.z); const far = q.lost > 300 ? 4.6 : 3.4; let best: { x: number; z: number } | null = null, bs = D - 0.4; for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2, ux = Math.sin(a), uz = Math.cos(a); let wet = false; for (let r = 0.4; r < far; r += 0.2) { const x = q.x + ux * r, z = q.z + uz * r, s = g.grid.state(x, z); if (s === LAND) break; if (s === WATER) wet = true; else if (wet && g.grid.can(x, z, DRILL.r)) { const t = hyp(d.x - x, d.z - z); if (t < bs && t > 1) { bs = t; best = { x, z }; } break; } } } return best; }
/** the best loose piece to jump on, and the spot on the bank to jump from */
function stepping(g: BlackIce, q: Drill) {
  // only from banks it can walk to
  const f = g.ways.to(`from${q.id}`, q.x, q.z, DRILL.r, 40), foot = (x: number, z: number) => f.d[Math.floor(z / 0.5) * f.w + Math.floor(x / 0.5)] ?? -1; let best: { id: number; x: number; z: number; bx: number; bz: number } | null = null, bs = 1e9; const d = g.dora;
  for (const s of g.slabs) if (s.phase === 'raft') for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2, ux = Math.sin(a), uz = Math.cos(a); let edge = -1; for (let r = 0; r < 6; r += 0.2) { const x = s.cx + ux * r, z = s.cz + uz * r, st = g.grid.state(x, z); if (st === LAND) break; if (st === FLOE) edge = r; else if (st === ICE && r - edge < 2.6 && g.grid.can(x, z, 0.52)) { const on = foot(x, z); if (on < 0) break; const t = on + hyp(s.cx - d.x, s.cz - d.z) * 0.6; if (t < bs) { bs = t; const o = s.area < 7 ? 0 : Math.max(0, edge - 0.9); best = { id: s.id, x: s.cx + ux * o, z: s.cz + uz * o, bx: x, bz: z }; } break; } } }
  return best;
}

// ---- thieves: they want the tea, not her ----
function thief(g: BlackIce, q: Drill) {
  const u = g.hut!; if (q.state === 'chase') {
    const h = steer(g, q, g.ways.to('hut', u.x, u.z, 0.4, 20), 0.4); q.lost = h === null ? q.lost + 1 : 0; if (q.lost > DRILL.lost && !(q.lost % 60)) { if (!giveUp(g, q)) { q.state = 'flee'; q.t = 0; q.lost = 0; } return; } if (h !== null) walk(g, q, apart(g, q, h, 1.2), THIEF.speed * Math.min(1, q.t / 12), 0.32);
    // with water all round the hut it cannot get close: it stops where it is and reaches
    const near = hyp(u.x - q.x, u.z - q.z); if (near < u.r + 0.75 || (near < u.r + 1.5 && q.pt > 60 && hyp(q.x - q.px, q.z - q.pz) < 0.35)) { q.state = 'grab'; q.t = 0; g.emit({ k: 'grab', id: q.id }); }
  } else if (q.state === 'grab') { q.face = turn(q.face, Math.atan2(u.x - q.x, u.z - q.z), 0.2); if (q.t > THIEF.grab) { q.state = 'flee'; q.t = 0; if (u.glasses > 0) { u.glasses--; q.carry = true; g.emit({ k: 'theft', id: q.id, left: u.glasses }); } } }
  else if (q.state === 'flee') {
    if (q.t % 24 === 1) g.wayOut(q);
    const h = steer(g, q, g.ways.to(`home${q.id},${q.hx.toFixed(1)},${q.hz.toFixed(1)}`, q.hx, q.hz, 0.4, 24), 0.4); q.lost = h === null ? q.lost + 1 : 0; if (q.lost > DRILL.lost && giveUp(g, q)) return; if (h !== null) walk(g, q, apart(g, q, h, 1.2), THIEF.laden, 0.32);
    if (hyp(q.hx - q.x, q.hz - q.z) < 1) { const o = g.snowBy(q.hx, q.hz); Object.assign(q, { state: 'gone', t: 0, sx: q.x, sz: q.z, tx: o.x, tz: o.z, face: Math.atan2(o.x - q.x, o.z - q.z) }); g.emit({ k: 'away', id: q.id }); if (q.carry) { u.lost++; if (!u.glasses && !g.drills.some((o) => o !== q && alive(o) && o.carry)) g.fail('tea'); } }
  }
}

// ---- the polisher: it goes to the oldest open line there is, stands over it for five seconds, and then that line is gone,
// all of it at once. A newer line is never touched while there is an older one, so a line is bait and the loop is safe ----
function polish(g: BlackIce, q: Drill) {
  const G = g.grid; if (q.state === 'stall') { q.busy = 0; if (q.t > 70) { q.state = 'chase'; q.t = 0; } return; }
  const cell = (c: number) => ({ x: ((c % G.w) + 0.5) * 0.125, z: (Math.floor(c / G.w) + 0.5) * 0.125 }), wipe = () => { const id = q.meal; q.busy = 0; q.aim = null; q.lost = 0; q.meal = 0; if (G.heal((c) => G.stroke[c] === id)) { g.stats.rubbed++; g.emit({ k: 'rub', x: q.x, z: q.z }); } };
  if (q.busy > 0) { q.chew = true; q.face += Math.sin(g.tick * 0.05) * 0.006; if (--q.busy === 0) wipe(); touch(g, q); return; } q.chew = false;
  if (q.t % 12 === 1 || !q.aim) {
    let id = 0; const live = g.stroke?.id ?? -1; for (let c = 0; c < G.n; c++) if (G.st[c] === CUT && G.stroke[c] !== live && (!id || G.stroke[c] < id)) id = G.stroke[c]; const was = q.aim;
    if (!id) { q.meal = 0; if (!was || was.line || hyp(was.x - q.x, was.z - q.z) < 1.5 || q.t % 360 === 1) q.aim = { ...beat(g, q), line: false }; }
    else { let bx = 0, bz = 0, n = 0, bd = 1e9, near = { x: 0, z: 0 }; for (let c = 0; c < G.n; c++) if (G.st[c] === CUT && G.stroke[c] === id) { const p = cell(c), m = hyp(p.x - q.x, p.z - q.z); bx += p.x; bz += p.z; n++; if (m < bd) { bd = m; near = p; } } bx /= n; bz /= n; const L = hyp(bx - near.x, bz - near.z), k = Math.min(1, L / 2) * 0.9;
      // where a line bends round, it goes and stands inside the bend
      if (L > 0.9) near = { x: near.x + ((bx - near.x) / L) * k, z: near.z + ((bz - near.z) / L) * k }; if (id === q.meal && was) { if (hyp(was.x - near.x, was.z - near.z) < 0.4) q.lost++; } else q.lost = 0; q.meal = id; q.aim = { ...near, line: true }; }
  }
  const aim = q.aim!, far = hyp(aim.x - q.x, aim.z - q.z); if (aim.line && (far < 0.7 || (far < 2 && q.lost > 9) || q.lost > 60)) { q.busy = q.lost > 60 ? 30 : !g.stats.rubbed && g.stage.firstRub ? g.stage.firstRub : Math.round(POLISH.buff * (g.stats.rubbed > (g.stage.firstRub ? 1 : 0) ? 1 : 1.3)); q.sx = q.x; q.sz = q.z; g.emit({ k: 'chew', x: q.x, z: q.z }); return; }
  const h = far < 1.4 ? Math.atan2(aim.x - q.x, aim.z - q.z) : steer(g, q, g.ways.to(`shine${q.id}`, aim.x, aim.z, POLISH.r, 12), POLISH.r) ?? Math.atan2(aim.x - q.x, aim.z - q.z);
  q.face = turn(q.face, h, POLISH.turn); const v = (aim.line ? (far > 3.5 ? POLISH.fast : POLISH.speed) : POLISH.speed * 0.5) * Math.min(1, q.t / 30) * Math.max(0.15, Math.cos(wrap(h - q.face)));
  if (far > 0.3) { const x = q.x + Math.sin(q.face) * v, z = q.z + Math.cos(q.face) * v; if (G.can(x, z, POLISH.r)) { q.x = x; q.z = z; } else walk(g, q, h, v, POLISH.r, 0.03); }
  touch(g, q);
}
/** the brushes in front hurt; against its flanks and back she is only shouldered aside */
function touch(g: BlackIce, q: Drill) { const d = g.dora, s = Math.sin(q.face), c = Math.cos(q.face), rx = d.x - q.x, rz = d.z - q.z, a = clamp(rx * s + rz * c, -0.6, 0.6), ex = rx - s * a, ez = rz - c * a, D = hyp(ex, ez); if (D >= POLISH.hit || d.state !== 'skate') return; if (rx * s + rz * c > 0.45) { if (g.hurt(q.x, q.z)) g.once('brush', 'enzo', 'Mind the brushes! Only its front bites.'); return; } const k = Math.min(0.13, POLISH.hit - D) / (D || 1), x = d.x + ex * k, z = d.z + ez * k; if (g.grid.can(x, z, 0.28)) { d.x = x; d.z = z; } }
/** nothing to polish: it goes its rounds, a long oval about the lake, and takes no notice of her */
function beat(g: BlackIce, q: Drill) { const mx = g.stage.w / 2, mz = g.stage.d / 2; let a = Math.atan2((q.z - mz) * 1.6, q.x - mx); for (let k = 0; k < 14; k++) { a += 0.45; const x = mx + Math.cos(a) * mx * 0.5, z = mz + Math.sin(a) * mz * 0.48; if (hyp(x - q.x, z - q.z) > 2 && g.grid.can(x, z, POLISH.r)) return { x, z }; } return { x: mx, z: mz }; }
/** too little ice under it: it jerks back onto what holds */
export function backOff(g: BlackIce, q: Drill) { q.state = 'stall'; q.t = 0; q.aim = null; q.busy = 0; const p = g.free(q.x, q.z, POLISH.r + 0.1); if (p && hyp(p.x - q.x, p.z - q.z) > 0.3) Object.assign(q, { state: 'leap', busy: -1, sx: q.x, sz: q.z, tx: p.x, tz: p.z }); g.emit({ k: 'balk', x: q.x, z: q.z }); }

// ---- the ice-yacht: dead straight, no brakes. He learns as he goes. First he sees nothing at all; once he has been in the
// water he goes round open holes, but still takes loose ice for ice; and the last time he has bolted a saw to the bow, so
// that nothing stops him but the bank, and wherever he runs there is a cut ----
export function wetOn(g: BlackIce, x: number, z: number, tx: number, tz: number, floes: boolean) { let n = 0; const L = hyp(tx - x, tz - z); for (let r = 1.5; r < L - 0.6; r += 0.4) { const s = g.grid.state(x + ((tx - x) * r) / L, z + ((tz - z) * r) / L); if (s === WATER || (floes && s === FLOE)) n++; } return n; }
export function moveYacht(g: BlackIce, y: Yacht) {
  const d = g.dora, G = g.grid, ux = Math.sin(y.face), uz = Math.cos(y.face), keen = y.hp < 3, sawing = y.hp === 1; y.t++; if (y.state === 'away' || y.state === 'doomed' || y.state === 'saved') return;
  if (y.state === 'sunk') { y.y = Math.max(-7, y.y - 0.045); return; }
  if (y.state === 'haul') { // off to where he has a clear run
    const dx = y.tx - y.x, dz = y.tz - y.z, L = hyp(dx, dz), v = 8 / TPS; y.face = turn(y.face, Math.atan2(dx, dz), 0.12); if (L < 0.4 || y.t > 240) { y.state = 'turn'; y.t = 10; y.tx = 0; y.tz = 1; return; } const x = y.x + (dx / L) * v, z = y.z + (dz / L) * v; if (G.can(x, z, 0.8)) { y.x = x; y.z = z; } else y.t = 240; return; }
  if (y.state === 'turn') { const want = Math.atan2(d.x - y.x, d.z - y.z); y.face = turn(y.face, want, 0.06); if (y.t > YACHT.rest && !g.stage.hold?.(g) && Math.abs(wrap(want - y.face)) < 0.12) {
    // he can see water by now: he goes and finds a line without any, if there is one
    if (keen && y.pair < 2 && wetOn(g, y.x, y.z, d.x, d.z, sawing) > 2) { const to = clearRun(g, y) ?? clearRun(g); y.pair++; if (to && hyp(to.x - y.x, to.z - y.z) > 2 && wetOn(g, to.x, to.z, d.x, d.z, sawing) < 3) { y.state = 'haul'; y.t = 0; y.tx = to.x; y.tz = to.z; g.emit({ k: 'veer' }); return; } }
    y.pair = 0; y.state = 'aim'; y.t = 0; g.emit({ k: 'horn' }); } }
  else if (y.state === 'aim') { if (y.t < YACHT.aim - YACHT.lock) y.face = turn(y.face, Math.atan2(d.x - y.x, d.z - y.z), 0.05); if (y.t === YACHT.aim - YACHT.lock) { if (keen) y.face = dry(g, y); g.emit({ k: 'lock' }); } if (y.t >= YACHT.aim) { y.state = 'charge'; y.t = 0; y.track = sawing ? g.sawStart(y.x - ux * 0.4, y.z - uz * 0.4) : 0; g.emit({ k: 'charge' }); } }
  else if (y.state === 'charge') {
    const v = YACHT.speed * Math.min(1, 0.25 + y.t / 24), nx = y.x + ux * v, nz = y.z + uz * v, bow = (r: number, o: number) => G.state(nx + ux * r + uz * o, nz + uz * r - ux * o), stick = () => { const k = bow(1.1, 0) === WATER ? 0 : 0.5; y.x = nx + ux * k; y.z = nz + uz * k; y.state = 'stuck'; y.t = 0; y.bank = false; g.stop = 6; g.emit({ k: 'crunch', x: y.x + ux * 1.6, z: y.z + uz * 1.6 }); };
    const under = (s: number) => [-0.45, 0, 0.45].filter((o) => bow(YACHT.len, o) === s && bow(YACHT.len - 0.6, o) === s).length;
    // open water under any of it, corner or not, and he is in it; with the saw on he comes at it so hard that he clears it
    const wet = [0.6, 1, 1.4, 1.8, 2.1].some((r) => [-YACHT.runner, 0, YACHT.runner].some((o) => bow(r, o) === WATER));
    // loose ice: a big enough piece takes him aboard and tips him in; a small one only breaks under the bow; the saw goes through
    const raft = g.raftAt(nx, nz) ?? (under(FLOE) >= 2 || sawing ? g.raftAt(nx + ux * YACHT.len, nz + uz * YACHT.len) : null);
    if (raft && sawing) { g.sinkRaft(raft); g.emit({ k: 'crunch', x: nx + ux * 2, z: nz + uz * 2 }); }
    else if (raft) { if (raft.area < YACHT.need) { g.sinkRaft(raft); stick(); return; } if (g.raftAt(nx + ux * 0.4, nz + uz * 0.4) === raft) { y.x = nx + ux * 0.4; y.z = nz + uz * 0.4; g.emit({ k: 'crunch', x: y.x, z: y.z }); g.tip(raft); return; } }
    else if (!sawing && wet) return stick();
    if (sawing) { const up = wet || G.state(nx, nz) === WATER || bow(-1, 0) === WATER; if (!up && y.y > 0.12) g.emit({ k: 'slam', id: -1, x: nx, z: nz }); y.y += ((up ? 0.6 : 0) - y.y) * (up ? 0.3 : 0.45); if (!up && y.y < 0.12) y.y = 0; }
    y.x = nx; y.z = nz; if (y.track && y.t % 2 === 0) g.saw(y.track, nx + ux * 1.7, nz + uz * 1.7, false);
    const land = bow(YACHT.len + 0.5, 0) === LAND || (y.t > 20 && bow(0, 0) === LAND); if (land) { g.emit({ k: 'slam', id: -1, x: nx + ux * 2, z: nz + uz * 2 }); if (sawing) { g.saw(y.track, nx + ux * YACHT.len, nz + uz * YACHT.len, true); if ((y.state as string) !== 'charge') return; y.state = 'stuck'; y.bank = true; y.t = 0; g.stop = 6; g.emit({ k: 'crunch', x: nx + ux * 1.6, z: nz + uz * 1.6 }); return; } y.state = 'turn'; y.t = 0; return; }
    const rx = d.x - y.x, rz = d.z - y.z, a = clamp(rx * ux + rz * uz, -YACHT.len, YACHT.len); if (hyp(rx - ux * a, rz - uz * a) < YACHT.hit) g.hurt(y.x + ux * a, y.z + uz * a);
  } else if (y.state === 'stuck') { const deep = y.bank ? 0.1 : 0.3; y.tilt += (deep - y.tilt) * 0.15; y.tx = ux; y.tz = uz; y.y += ((y.bank ? 0.05 : -0.16) - y.y) * 0.15; if (y.t > (y.bank ? YACHT.bank : YACHT.stuck)) { y.state = 'turn'; y.t = -30; y.tilt = 0; y.y = 0; let s: { x: number; z: number } | null = null; for (let r = 0.6; r < 12 && !s; r += 0.3) if (G.can(y.x - ux * r, y.z - uz * r, 1.1)) s = { x: y.x - ux * r, z: y.z - uz * r }; s ??= g.free(y.x, y.z, 1); if (s) { y.x = s.x; y.z = s.z; } const to = clearRun(g, y); if (to) { y.state = 'haul'; y.t = 0; y.tx = to.x; y.tz = to.z; } } }
}
/** he can see holes: if the lane he has settled on so much as clips one, he turns aside just enough to clear it. The way he
 *  was facing when there is no such lane close by */
function dry(g: BlackIce, y: Yacht) {
  const d = g.dora, L = hyp(d.x - y.x, d.z - y.z) + 1.5, clips = (f: number) => { const s = Math.sin(f), c = Math.cos(f); for (let r = 1; r < L; r += 0.3) for (const o of [-0.8, -0.4, 0, 0.4, 0.8]) if (g.grid.state(y.x + s * r + c * o, y.z + c * r - s * o) === WATER) return true; return false; };
  for (let k = 0; k <= 20; k++) { const f = wrap(y.face + Math.ceil(k / 2) * 0.03 * (k % 2 ? 1 : -1)); if (!clips(f)) return f; } return y.face;
}
/** a place near the shore from which nothing lies between him and her; from `by`, only those he can drive to in a straight line */
export function clearRun(g: BlackIce, by?: { x: number; z: number }) {
  const d = g.dora, G = g.grid, mx = g.stage.w / 2, mz = g.stage.d / 2, blind = g.yacht?.hp === 2; let best: { x: number; z: number } | null = null, bd = -1e9; for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2; for (let r = mx - 3; r > 4; r -= 0.5) { const x = mx + Math.cos(a) * r, z = mz + Math.sin(a) * r * (mz / mx); if (!G.can(x, z, 1.8)) continue; const wet = (px: number, pz: number, qx: number, qz: number) => { let n = 0; const L = hyp(qx - px, qz - pz); for (let t = 0.5; t < L - 0.5; t += 0.5) { const s = G.state(px + ((qx - px) * t) / L, pz + ((qz - pz) * t) / L); if (s !== ICE && s !== CUT && !(blind && s === FLOE)) n++; } return n; }; if (by && wet(by.x, by.z, x, z)) break; const q = hyp(x - d.x, z - d.z) - wet(x, z, d.x, d.z) * 1.5; if (q > bd) { bd = q; best = { x, z }; } break; } } return best;
}
export const heavy = (s: Slab) => s.loads.length > 0;
