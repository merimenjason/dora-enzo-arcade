// Black Ice: where the camera is. No drawing and no DOM, so that the tests can ask the same question the player's eyes do:
// is it in the picture? (tests/black-ice-view.mjs plays every stage with a bot that knows only what this says it can see.)
// A low camera behind and above Dora. It leads her a little the way she is going; while she cuts it leans towards the start
// of her line instead; and it goes further back only for something that matters and would be off the picture.
import type { BlackIce } from './black-ice-game.js';

const PI = Math.PI, clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)), damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));
/** fov in degrees; pitch below the horizon; dist in metres at wide 1; far: the furthest back it may go */
export const CAM = { fov: 36, pitch: (41 * PI) / 180, dist: 15.5, far: 1.4, title: 0.62, /** the furthest for the yacht while he aims and runs */ yacht: 1.56 };
/** how far back each stage begins */
export const WIDE = [0.98, 1.02, 1.08, 1.2, 1.1, 1.22];
export const SIN = Math.sin(CAM.pitch), COS = Math.cos(CAM.pitch); const T = Math.tan((CAM.fov * PI) / 360), STEP = 0.18;

/** a machine this close to her is always in the picture */
const NEAR = 7;

export class View {
  x = 0; z = 0; wide = 1; /** metres it has travelled and times it has gone further back, for the tests */ path = 0; zooms = 0;
  private want = 1; private hold = 0; private ex = 0; private ez = 0; private lx = 0; private lz = 0; private started = false;
  constructor(public aspect = 1.85) {}
  reset() { this.started = false; }
  /** a point of the lake on the picture: -1 to 1 across and up; `d` is how far away it is */
  at(x: number, z: number, y = 0, fx = this.x, fz = this.z, wide = this.wide) { const D = CAM.dist * wide, dy = y - D * SIN, dz = z - (fz + D * COS), dx = x - fx, d = -dy * SIN - dz * COS, up = dy * COS - dz * SIN; return { x: dx / (d * T * this.aspect), y: up / (d * T), d }; }
  /** in the picture, and not just at its rim */
  sees(x: number, z: number, y = 0.5, rim = 0.95) { const p = this.at(x, z, y); return p.d > 0 && Math.abs(p.x) < rim && Math.abs(p.y) < rim; }
  /** how far back it must be for a point (with some room round it) to be in */
  private needs(x: number, z: number, m: number, far: number) { for (let w = 0.9; w < far; w += 0.02) { const s = Math.sign(x - this.x) || 1, a = this.at(x + s * m, z - m * 0.6, 0.6, this.x, this.z, w), b = this.at(x + s * m, z + m * 0.6, 0, this.x, this.z, w); if (Math.abs(a.x) < 0.97 && a.y < 0.95 && Math.abs(b.x) < 0.97 && b.y > -0.93) return w; } return far; }
  step(g: BlackIce, dt: number, title = false) {
    const y = g.yacht, coming = !!y && !g.over && (y.state === 'aim' || y.state === 'charge' || (y.state === 'turn' && y.t > 15)), far = coming ? CAM.yacht : CAM.far, d = g.dora, W = g.grid.width, D = g.grid.depth, base = title ? CAM.title : (WIDE[g.opts.stage ?? 0] ?? 1), near = (x: number, z: number, r: number) => Math.hypot(x - d.x, z - d.z) < r; let need = base;
    if (title) { /* close in on her */ } else if (g.look) need = Math.max(base, y?.state === 'saved' ? 1.32 : 1.2); else if (this.started) {
      const see = (x: number, z: number, m = 1.2) => { need = Math.max(need, this.needs(x, z, m, far)); };
      /* the last one or two are looked for, wherever they are; among many, only those near her */ const few = g.alive() < 3; if (g.goal.kind !== 'none' && near(g.goal.x, g.goal.z, few && g.goal.kind === 'drill' ? 16 : 7)) see(g.goal.x, g.goal.z); if (g.ring && near(g.ring.x, g.ring.z, 8)) see(g.ring.x, g.ring.z, g.ring.r + 0.4);
      if (g.stroke && g.strokeD > 2) for (let k = 0; k < g.stroke.pts.length; k += 12) see(g.stroke.pts[k].x, g.stroke.pts[k].z, 0.5); if (g.loose && near(g.loose.x, g.loose.z, 6)) see(g.loose.x, g.loose.z, 0.5);
      // the trail that the next tea thieves will come by, as much of it as fits, so that there is time to cut it
      for (const t of g.trails) if (t.t < t.at) for (const f of [0.45, 0.7]) { const p = t.pts[Math.floor(t.pts.length * f)]; if (near(p.x, p.z, 15)) see(p.x, p.z, 1.4); }
      for (const k of g.drills) if (k.state !== 'sunk' && k.state !== 'gone' && near(k.x, k.z, k.kind === 'polish' ? 10 : k.kind === 'thief' && k.state === 'flee' ? 12 : few ? 13 : NEAR)) see(k.x, k.z, k.kind === 'polish' ? 1.8 : 1); if (y && y.state !== 'sunk' && near(y.x, y.z, coming ? 30 : 17)) see(y.x, y.z, 2.8);
    }
    // further back in steps, and once back it stays there for at least five seconds
    need = clamp(need, base, far); if (need > base) need = Math.min(far, base + Math.ceil((need - base) / STEP - 0.01) * STEP);
    if (!this.started || title) { this.want = need; this.hold = 0; } else if (need >= this.want - 1e-6) { if (need > base) this.hold = 5; if (need > this.want + 1e-6) this.zooms++; this.want = need; } else if ((this.hold -= dt) <= 0) this.want = need;
    this.wide = this.started && !title ? damp(this.wide, this.want, this.want > this.wide ? 2.6 : 0.8, dt) : need;
    // where it looks: ahead of her when she skates, between her and the start of the line when she cuts
    let ax = 0, az = 0; if (!g.look && !title && d.state !== 'hurt') { const from = g.stroke && g.strokeD > 2.2 ? g.stroke.from : null; if (d.cutting && from) { ax = clamp((from.x - d.x) * 0.45, -2.2, 2.2); az = clamp((from.z - d.z) * 0.45, -1.8, 1.8); } else if (!d.cutting && Math.hypot(d.vx, d.vz) > 0.03) { const s = Math.hypot(d.vx, d.vz); ax = (d.vx / s) * 1.7; az = (d.vz / s) * 1.2; } else { ax = this.lx; az = this.lz; } }
    // the Baron takes aim: between the two of them, so that yacht, lane and Dora are all in the picture
    if (coming && !title && !g.look) { ax = clamp((y!.x - d.x) * 0.5, -7.5, 7.5); az = clamp((y!.z - d.z) * 0.5, -4, 4); }
    const k = coming ? 2.4 : d.cutting ? 1.1 : 1.3; this.lx = damp(this.lx, ax, k, dt); this.lz = damp(this.lz, az, k, dt); const p = g.look ?? d, tx = p.x + (g.look ? 0 : this.lx), tz = p.z + (g.look ? 0 : this.lz) + (title ? -0.2 : 0.7), bx = g.look || title ? 0 : 1.5, bz = g.look || title ? 0 : 0.9;
    if (!this.started) { this.ex = tx; this.ez = tz; } this.ex = clamp(this.ex, tx - bx, tx + bx); this.ez = clamp(this.ez, tz - bz, tz + bz);
    // no more than a strip of shore, except in the north, where the hills are
    const hw = CAM.dist * this.wide * T * this.aspect, H = CAM.dist * this.wide * SIN, back = CAM.dist * this.wide * COS, south = back - H / Math.tan(CAM.pitch + (CAM.fov * PI) / 360), mx = Math.max(2, hw - 3.4), mt = 4.2 * this.wide, mb = south - 1.9;
    const fx = title ? tx : clamp(this.ex, Math.min(W / 2, mx), Math.max(W / 2, W - mx)), fz = title ? tz : clamp(this.ez, Math.min(D / 2, mt), Math.max(D / 2, D - mb)); if (!this.started || title) { this.x = fx; this.z = fz; this.started = true; return; }
    const ox = this.x, oz = this.z, q = g.look ? 2 : 3.2; this.x = damp(this.x, fx, q, dt); this.z = damp(this.z, fz, q, dt); this.path += Math.hypot(this.x - ox, this.z - oz);
  }
}
