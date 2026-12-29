// Black Ice: a bot that plays like a person, for the tests and for watching a stage play itself. It sees the lake a
// quarter of a second late, presses only the eight directions the keys can make, aims with a wobble and changes its mind
// at most every few ticks. Skill 0 is a casual first-timer, 1 is somebody who has finished the game.
import { NONE, YACHT, rng, type BlackIce, type Input } from './black-ice-game.js';
import { behind, bridges, covered } from './black-ice-stages.js';
import type { Field } from './black-ice-grid.js';
import type { View } from './black-ice-view.js';

interface Seen { x: number; z: number; drills: { id: number; kind: string; chew: boolean; x: number; z: number; state: string }[]; yacht: { x: number; z: number; face: number; state: string } | null }
const hyp = Math.hypot;
export class Bot {
  private past: Seen[] = []; private r: () => number; private plan: { x: number; z: number }[] = []; private at = 0; private inp: Input = { ...NONE }; private t = 0; private wait = 0; private target = ''; private cutting = false; private last = { x: 0, z: 0, t: 0 };
  /** with `eyes` it knows only what is in the picture; of what is outside it has what the arrows at the edge say, a direction */
  constructor(public skill = 0, seed = 1, public eyes: View | null = null) { this.r = rng(seed * 77 + 5); }
  get delay() { return this.skill ? 12 : 15; }
  private up = 0;
  step(g: BlackIce): Input {
    this.t++; const i = this.look(g); if (i.cut) { if (this.up && this.up < 12) { this.up++; return { ...i, cut: false }; } this.up = 0; } else this.up++; this.was = i.cut; return i;
  }
  private was = false;
  private seen(g: BlackIce): Seen {
    const d = g.dora, v = this.eyes, far = (x: number, z: number) => { const L = hyp(x - d.x, z - d.z) || 1; return { x: d.x + ((x - d.x) / L) * 9, z: d.z + ((z - d.z) / L) * 9 }; };
    const drills = g.drills.filter((k) => k.state !== 'sunk' && k.state !== 'doomed' && k.state !== 'gone').map((k) => ({ id: k.id, kind: k.kind as string, chew: k.chew, x: k.x, z: k.z, state: k.state as string })), y = g.yacht && { x: g.yacht.x, z: g.yacht.z, face: g.yacht.face, state: g.yacht.state as string };
    if (!v) return { x: d.x, z: d.z, drills, yacht: y }; let arrows = 0;
    const out = drills.sort((a, b) => hyp(a.x - d.x, a.z - d.z) - hyp(b.x - d.x, b.z - d.z)).flatMap((k) => (v.sees(k.x, k.z) ? [k] : ++arrows > 3 && k.kind !== 'polish' ? [] : [{ ...k, ...far(k.x, k.z), chew: false, state: 'chase' }])); return { x: d.x, z: d.z, drills: out, yacht: y && (v.sees(y.x, y.z) || y.state === 'stuck' ? y : { ...y, ...far(y.x, y.z) }) };
  }
  private look(g: BlackIce): Input { this.past.push(this.seen(g));
    if (this.past.length > this.delay) this.past.shift(); if (this.t % 4 === 0 || !this.t) this.inp = this.think(g, this.past[0]); return this.inp;
  }
  private keys(dx: number, dz: number, cut: boolean): Input { const a = Math.round(Math.atan2(dx, dz) / (Math.PI / 4)) * (Math.PI / 4), n = (v: number) => (Math.abs(v) < 0.4 ? 0 : Math.sign(v)); return { x: n(Math.sin(a)), z: n(Math.cos(a)), cut }; }
  /** towards (dx, dz), round any hole in the way, as anybody would */
  private walk(g: BlackIce, dx: number, dz: number): Input {
    const d = g.dora, x = d.x + dx, z = d.z + dz; if (!this.way || this.t - this.wayAt > 40 || hyp(this.way.x - x, this.way.z - z) > 1) { this.way = g.grid.field(x, z, 0.32); this.wayAt = this.t; } const clear = (p: { x: number; z: number }) => { const L = hyp(p.x - d.x, p.z - d.z); for (let q = 0.3; q < L; q += 0.3) if (!g.grid.can(d.x + ((p.x - d.x) * q) / L, d.z + ((p.z - d.z) * q) / L, 0.3)) return false; return true; };
    // the furthest point of the way that can be seen from here, as anybody looks ahead
    let p = g.grid.onward(this.way, d.x, d.z, 0.32); for (let k = 0; k < 5 && p && !p.there; k++) { const q = g.grid.onward(this.way, p.x, p.z, 0.32); if (!q || !clear(q)) break; p = q; } if (p) return this.keys(p.x - d.x, p.z - d.z, false); const o = g.stand(d.x, d.z, 0, 0, 3); return o && hyp(o.x - d.x, o.z - d.z) > 0.15 ? this.keys(o.x - d.x, o.z - d.z, false) : this.keys(dx, dz, false);
  }
  private way: Field | null = null; private wayAt = 0;
  /** how often the hut has gone in: next time the trapdoor is cut further from it */ private huts = 0; private fell = false;
  /** goes at a pup that brought nothing down: another size of ring each time */ private goes = 0; private goesAt = -1;
  /** a loop round (x, z), starting from where she is */
  private circle(g: BlackIce, x: number, z: number, r: number, name: string) {
    // never right round the hut
    if (name === 'pup') { if (g.slabs.length !== this.goesAt) { this.goesAt = g.slabs.length; this.goes = 0; } r *= [1, 1, 1.15, 1.15, 0.85, 1.3, 1.5][this.goes++ % 7]; } const u = g.hut; if (u) { const L = hyp(x - u.x, z - u.z) || 1, need = r + 1.5; if (L < need) { x = u.x + ((x - u.x) / L) * need; z = u.z + ((z - u.z) / L) * need; } }
    const a0 = Math.atan2(g.dora.x - x, g.dora.z - z), n = 14, dir = this.r() < 0.5 ? 1 : -1, w = this.skill ? 0.1 : 0.22; this.plan = Array.from({ length: n + 3 }, (_, k) => { const a = a0 + (dir * k * Math.PI * 2) / n, q = r * (1 + (this.r() - 0.5) * w); return { x: x + Math.sin(a) * q, z: z + Math.cos(a) * q }; }); this.at = 0; this.cutting = false; this.target = name;
    // where part of the ring is already open water, cut from one bank round to the other
    const ok = this.plan.slice(0, n).map((p) => g.grid.can(p.x, p.z, 0.3)); if (ok.some((o) => o) && ok.some((o) => !o)) { /* between two waters it takes two cuts: one bank, then the other */ const runs = ok.flatMap((o, k) => (o && !ok[(k + n - 1) % n] ? [k] : [])), s = runs[this.goes % runs.length], ring = Array.from({ length: n }, (_, k) => (s + k) % n), cut = ring.findIndex((k) => !ok[k]); let m = ring.slice(0, cut).map((k) => this.plan[k]); const a = m[0], z = m[m.length - 1]; if (hyp(z.x - g.dora.x, z.z - g.dora.z) < hyp(a.x - g.dora.x, a.z - g.dora.z)) m = m.reverse(); if (m.length > 2) this.plan = m; }
  }
  /** goes at a bridge that would not come free: a bigger one each time */ private floes = 0; private floesAt = -1;
  private atT = { at: -1, plan: this.plan, t: 0 };
  private follow(g: BlackIce): Input | null {
    const d = g.dora; if (!this.plan.length) return null; if (this.atT.at !== this.at || this.atT.plan !== this.plan) this.atT = { at: this.at, plan: this.plan, t: this.t }; else if (this.t - this.atT.t > 150) { this.at++; this.cutting = true; if (this.at >= this.plan.length) { this.plan = []; this.cutting = false; return { ...NONE }; } return this.follow(g); }
    const p = this.plan[this.at], dx = p.x - d.x, dz = p.z - d.z, D = hyp(dx, dz);
    if (hyp(d.x - this.last.x, d.z - this.last.z) > 0.25) this.last = { x: d.x, z: d.z, t: this.t }; if (this.t - this.last.t > 50) { this.last.t = this.t; this.at++; this.cutting = true; if (this.at >= this.plan.length) this.plan = []; return this.keys(this.r() - 0.5, this.r() - 0.5, false); }
    if (D < (this.at ? 0.45 : 0.95)) { this.at++; if (this.at === 1) this.cutting = true; if (this.at >= this.plan.length) { this.plan = []; this.cutting = false; return { ...NONE }; } return this.follow(g); }
    return this.cutting ? this.keys(dx, dz, true) : this.walk(g, dx, dz);
  }
  private closes = 0;
  /** over the lead: to the bank by the bridge, on to the bridge, and off it */
  private cross(g: BlackIce, east: boolean): Input | null {
    const d = g.dora, w = bridges(g).sort((p, q) => Math.abs(p.z - d.z) - Math.abs(q.z - d.z))[0]; if (!w) return null; const side = east ? 1 : -1, b = w.s; if (g.raftAt(d.x, d.z) === b) return Math.abs(d.z - w.z) > 0.4 ? this.keys(0, w.z - d.z, false) : this.keys(side, 0, false);
    const x = east ? w.a - 0.6 : w.b + 0.6; if (Math.abs(d.z - w.z) > 0.4 || Math.abs(d.x - x) > 1) return this.walk(g, x - d.x, w.z - d.z); return this.keys(side, 0, false);
  }
  private think(g: BlackIce, s: Seen): Input {
    const d = g.dora; if (g.over || d.state === 'cheer') return { ...NONE }; if (g.closes !== this.closes) { this.closes = g.closes; this.plan = []; this.cutting = false; this.wait = this.skill ? 4 : 10; } if (this.wait > 0) { this.wait--; if (!s.drills.some((q) => q.state === 'chase' && hyp(q.x - d.x, q.z - d.z) < 3)) return { ...NONE }; }
    const y = s.yacht, near = (a: { x: number; z: number }, b: { x: number; z: number }) => hyp(a.x - d.x, a.z - d.z) - hyp(b.x - d.x, b.z - d.z);
    if (y && y.state === 'stuck') { if (this.target !== 'yacht' || !this.plan.length) this.circle(g, y.x - Math.sin(y.face) * 0.3, y.z - Math.cos(y.face) * 0.3, YACHT.len + 0.9, 'yacht'); return this.follow(g)!; }
    if (y && g.closes && (y.state === 'aim' || y.state === 'charge' || y.state === 'turn')) { // something between the two of them; failing that, out of the lane
      if (y.state !== 'turn' && covered(g)) { this.plan = []; return { ...NONE }; } const at = behind(g); if (at && (y.state !== 'charge')) { this.plan = []; return hyp(at.x - d.x, at.z - d.z) > 0.5 ? this.walk(g, at.x - d.x, at.z - d.z) : { ...NONE }; }
      if (y.state !== 'turn') { const ux = Math.sin(y.face), uz = Math.cos(y.face), rx = d.x - y.x, rz = d.z - y.z, along = rx * ux + rz * uz, off = rx * uz - rz * ux; if (along > 0 && Math.abs(off) < 2.6) { this.plan = []; const o = off >= 0 ? 1 : -1; return this.keys(uz * o, -ux * o, false); } }
    }
    const drills = s.drills.filter((q) => q.kind === 'drill'), big = s.drills.find((q) => q.kind === 'polish' && q.state !== 'enter');
    const danger = s.drills.filter((q) => (q.kind === 'drill' && (q.state === 'wind' || q.state === 'chase') && hyp(q.x - d.x, q.z - d.z) < (q.state === 'wind' ? 2.7 : 1.9)) || (q.kind === 'polish' && hyp(q.x - d.x, q.z - d.z) < (this.cutting ? 1.9 : 2.3))); if (danger.length) { let ax = 0, az = 0; for (const q of danger) { ax += d.x - q.x; az += d.z - q.z; } ax += (g.stage.w / 2 - d.x) * 0.12; az += (g.stage.d / 2 - d.z) * 0.12; if (!this.cutting) this.plan = []; if (!this.cutting || danger.some((q) => q.state === 'wind' || (q.kind === 'polish' && hyp(q.x - d.x, q.z - d.z) < 1.7))) { this.plan = []; this.cutting = false; return this.walk(g, ax, az); } }
    if (this.plan.length) { const f = this.follow(g); if (f) return f; }
    // tea thieves: a piece across the trail while there is time, or a few metres ahead of one that is walking
    if (g.hut) {
      if (g.hut.down && !this.fell) this.huts++; this.fell = g.hut.down; const trail = g.trails.find((t) => t.t < t.at && (!this.eyes || t.pts.some((p) => this.eyes!.sees(p.x, p.z, 0))) && !t.pts.some((p) => { const q = g.raftAt(p.x, p.z); return !!q && q.area > 1.5; })); const thief = s.drills.filter((q) => q.kind === 'thief' && (q.state === 'chase' || q.state === 'flee')).sort((a, b) => hyp(a.x - g.hut!.x, a.z - g.hut!.z) - hyp(b.x - g.hut!.x, b.z - g.hut!.z))[0];
      if (thief && !drills.some((q) => hyp(q.x - d.x, q.z - d.z) < 4)) { const full = g.drills.find((q) => q.id === thief.id), to = thief.state === 'flee' && full ? { x: full.hx, z: full.hz } : g.hut, L = hyp(to.x - thief.x, to.z - thief.z) || 1, k = Math.min(L - 3.2, 4.4); if (k > 0.5 && !this.floating(g, thief.x, thief.z, to.x, to.z)) { this.circle(g, thief.x + ((to.x - thief.x) / L) * k, thief.z + ((to.z - thief.z) / L) * k, 1.5, 'thief'); return this.follow(g)!; } }
      if (trail) { const p = trail.pts[Math.floor(trail.pts.length * [0.45, 0.3, 0.2, 0.36][this.huts % 4])]; this.circle(g, p.x, p.z, 1.6, 'trail'); return this.follow(g)!; }
    }
    if (big) { // leave it a line, and go round it while it is busy
      const D = hyp(big.x - d.x, big.z - d.z); const two = s.drills.find((q) => q !== big && q.kind === 'polish' && q.state === 'chase' && hyp(q.x - big.x, q.z - big.z) < 5.2); if (big.chew || two?.chew) { if (two && !(big.chew && two.chew) && g.beatT % 600 < 420) return D > 7 ? this.walk(g, big.x - d.x, big.z - d.z) : { ...NONE }; const o = two ?? big, h = hyp(o.x - big.x, o.z - big.z) / 2; this.circle(g, (big.x + o.x) / 2, (big.z + o.z) / 2, (this.skill ? 2.5 : 2.8) + h, 'polish'); return this.follow(g)!; }
      let line = false; for (let c = 0; c < g.grid.n; c += 3) if (g.grid.st[c] === 2) { line = true; break; } if (!line && D < 4.6) { let best = { x: d.x, z: d.z }, bs = -1; for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2, x = d.x + Math.sin(a) * 5, z = d.z + Math.cos(a) * 5, m = hyp(x - big.x, z - big.z); if (m > bs && g.grid.can(x, z, 0.8) && g.grid.can(d.x + Math.sin(a) * 2, d.z + Math.cos(a) * 2, 0.4)) { bs = m; best = { x, z }; } } return this.walk(g, best.x - d.x, best.z - d.z); } if (!line && D < 12 && g.raftAt(d.x, d.z)) return this.walk(g, g.stage.w * (d.x < g.stage.w / 2 ? 0.2 : 0.8) - d.x, g.stage.d / 2 - d.z); if (!line && D < 12) { const a = Math.atan2(g.stage.w / 2 - d.x, g.stage.d / 2 - d.z); this.plan = Array.from({ length: 6 }, (_, k) => ({ x: d.x + Math.sin(a) * k * 0.7, z: d.z + Math.cos(a) * k * 0.7 })); this.at = 0; this.cutting = false; this.target = 'bait'; return this.follow(g)!; }
      if (line) return D > 6 ? this.walk(g, big.x - d.x, big.z - d.z) : D < 3.4 ? this.walk(g, d.x - big.x, d.z - big.z) : { ...NONE }; return this.walk(g, big.x - d.x, big.z - d.z);
    }
    const stuck = drills.filter((q) => q.state === 'stuck').sort(near)[0]; if (stuck) { this.circle(g, stuck.x, stuck.z, 1.75, 'drill'); return this.follow(g)!; }
    const lead = g.stage.name === 'The open lead', lx = 17.5 + Math.sin(d.z * 0.45) * 0.7, east = d.x > lx;
    if (lead && g.goal.kind === 'spot') { if (g.ring && !g.slabs.some((q) => q.phase === 'tow' || q.phase === 'crack')) { const e = g.ring, o = east ? -1 : 1, more = 1 + Math.min(0.8, (this.floes = this.floesAt === g.closes ? this.floes + 1 : 0) * 0.12); this.floesAt = g.closes; this.plan = [[-0.3, -2.3], [-0.3, -2], [-2.2, -1.8], [-2.5, 0], [-2.2, 1.9], [0.6, 2.1]].map(([x, z]) => ({ x: e.x + x * o * more, z: e.z + z * more })).filter((p, k) => k > 0 || g.grid.can(p.x, p.z, 0.3)); if (!g.grid.can(this.plan[0].x, this.plan[0].z, 0.3)) this.plan.reverse(); this.at = 0; this.cutting = false; this.target = 'floe'; return this.follow(g)!; } const c = this.cross(g, g.beat < 2); if (c && !g.slabs.some((q) => q.phase === 'tow')) return c; return { ...NONE }; }
    const chasing = drills.filter((q) => q.state === 'chase').sort(near)[0]; if (chasing && (!lead || chasing.x > lx === east)) return hyp(chasing.x - d.x, chasing.z - d.z) > 6 ? this.walk(g, chasing.x - d.x, chasing.z - d.z) : { ...NONE }; if (drills.length && (!lead || g.beat === 2)) return { ...NONE };
    if (y && y.state !== 'sunk' && y.state !== 'doomed' && y.state !== 'saved') { this.circle(g, g.stage.w / 2, g.stage.d / 2, 1.9, 'hole'); return this.follow(g)!; }
    const p = g.pups.find((q) => q.state === 'under' && !g.slabs.some((o) => o.pups.includes(q.id))); if (p) {
      if (lead && p.x > lx !== east) return this.cross(g, !east) ?? { ...NONE }; if (p.mode === 'follow' && hyp(p.x - d.x, p.z - d.z) > 5) return this.walk(g, p.x - d.x, p.z - d.z);
      const c = p.mode === 'circle' ? { x: p.ax, z: p.az } : p; this.circle(g, c.x, c.z, p.mode === 'circle' ? 2.6 : 2, 'pup'); return this.follow(g)!;
    }
    return { ...NONE };
  }
  /** loose ice somewhere on the way from a to b */
  private floating(g: BlackIce, ax: number, az: number, bx: number, bz: number) { for (let k = 0.05; k < 1; k += 0.05) { const q = g.raftAt(ax + (bx - ax) * k, az + (bz - az) * k); if (q && q.area > 1.5) return true; } return false; }
}
