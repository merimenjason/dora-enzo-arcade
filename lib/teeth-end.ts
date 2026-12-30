// The Road Has Teeth: how a race ends: the chase at the very last, the leap off her nose, and what it pays.
import { rivals } from './teeth-rivals.js';
import { CRUISE, LINE, ev, level, near, type Game, type Input } from './teeth-state.js';
import { SIDE, TICK, clamp, hypot, max, min, place, sin, smooth } from './teeth-road.js';

/** The last serpent turns round. She is behind you, then over you, then in front of you with her mouth open. */
export function chase(g: Game) {
  const { t } = g,
    s0 = t.tags.chase[0],
    m0 = t.tags.mouth[0],
    r = g.rivals[0];
  if (!g.chase) {
    if (g.S < s0) return;
    if (r.gap > 0) {
      g.state = 'over';
      g.stateT = 0;
      g.won = false;
      g.place = 2;
      bank(g);
      ev(g, { type: 'over', won: false });
      return;
    }
    g.chase = { gap: 95, v: 0, on: true, done: false, tries: 0 };
    g.place = 1;
    r.gone = true;
    ev(g, { type: 'say', r, text: 'Don’t look back, little one.' });
    ev(g, { type: 'chase' });
    return;
  }
  const q = g.chase;
  if (!q.on) return;
  const base = 2.32 * CRUISE * 1.14 * (1 - 0.03 * min(q.tries, 5)),
    v = base * (1 + 0.16 * smooth(60, 130, q.gap));
  q.v += (v - q.v) * 0.04;
  q.gap += (g.vd - q.v) * TICK;
  q.gap = min(q.gap, 150);
  if (g.S > m0) {
    q.on = false;
    q.done = true;
    ev(g, { type: 'mouth' });
    return;
  }
  if (q.gap < 4) {
    // swallowed, and coughed up where the chase began
    q.tries++;
    g.stats.caught++;
    q.gap = 95;
    q.v = 40;
    g.S = s0 + 6;
    g.d = 0;
    g.psi = 0;
    g.h = 12;
    g.vh = 0;
    g.drift = 0;
    g.charge = 0;
    g.tier = 0;
    g.boost = 0;
    g.spin = 0;
    g.pit = 0;
    g.hop = null;
    g.c.u = 24;
    g.c.v = 0;
    g.c.r = 0;
    for (const d of t.dots) if (d.s > s0) d.hit = 0;
    for (const h of t.rings) if (h.s > s0) h.hit = 0;
    g.stop = 24;
    ev(g, { type: 'gulp' });
  }
}

/** What a race pays, over the coins you picked up: something for every place, more for the first. */
function bank(g: Game) {
  const n = g.rivals.length;
  g.bonus = g.won ? 40 + (n > 1 ? 15 : 0) + g.race.serpent * 8 : max(8, 26 - g.place * 5) + g.race.serpent * 3;
  g.coins += g.bonus;
}
export function finish(g: Game) {
  const p = place(g.b, g.t.len - LINE, -g.d * SIDE, g.h + 0.4),
    v = max(60, g.vd) * 1.05;
  g.state = 'leap';
  g.stateT = 0;
  g.place = 1 + g.rivals.filter((r) => r.done && !r.gone).length;
  g.won = g.place === 1;
  const first = g.rivals.filter((r) => r.done).sort((a, b) => a.done - b.done)[0];
  g.behind = g.won || !first ? 0 : max(0, g.time - first.done);
  bank(g);
  g.fly = { ...p, x0: p.x, y0: p.y, z0: p.z, vx: p.tx * v + p.nx * 9, vy: p.ty * v + p.ny * 9 + 7, vz: p.tz * v + p.nz * 9, side: 0 };
  g.drift = 0;
  g.boost = 0;
  g.tow = 0;
  ev(g, { type: 'leap', won: g.won });
}
export function leap(g: Game, inp: Input) {
  const f = g.fly;
  if (!f) {
    g.S += g.vd * TICK;
    g.vd *= 0.985;
    near(g);
    rivals(g);
    return;
  } // the race ended on the road
  g.ts += ((g.stateT < 0.75 ? 1.25 : g.stateT < 1.7 ? 0.32 : 0.85) - g.ts) * 0.12;
  const dt = TICK * g.ts,
    fan = level(g, 'fan') ? 0.7 : 1;
  f.vy -= 19 * dt * fan;
  f.side += (inp.x - f.side) * 0.12;
  f.x += (f.vx - f.bx * f.side * 16) * dt;
  f.y += f.vy * dt;
  f.z += (f.vz - f.bz * f.side * 16) * dt;
  if (g.state === 'leap') g.dist = Math.round(hypot(f.x - f.x0, f.z - f.z0));
  g.c.wheelRot += 0.8;
  rivals(g, dt);
  // she comes after you, jaws first, and misses by a car's length. After the last race she only watches you go
  const { b, t } = g,
    on = g.state === 'leap',
    T = g.stateT;
  if (!g.race.chase && (on || g.lunge > 0.5)) {
    const w0 = smooth(0.12, 1.0, T) * (1 - smooth(1.35, 3.4, T)),
      L = on ? clamp(g.dist - 88, 0, 150) * w0 : g.lunge * 0.96,
      up = on ? (f.y - f.y0 + 15) * smooth(0.2, 1.0, T) * (1 - smooth(1.35, 3.4, T)) : 0,
      l = hypot(f.vx, f.vz) || 1;
    g.lunge = L;
    const a = t.n - 100;
    for (let i = a; i < t.n; i++) {
      const w = smooth(0, 1, (i - a) / 88),
        j = i * 3;
      b.oP[j] = b.P[j] + (f.vx / l) * L * w;
      b.oP[j + 1] = b.P[j + 1] + up * w;
      b.oP[j + 2] = b.P[j + 2] + (f.vz / l) * L * w;
    }
    if (on && T > 1.12 && !g.snapped) {
      g.snapped = true;
      ev(g, { type: 'snap' });
    }
  }
  if (on && (f.y < f.y0 - 34 || T > 3.7)) {
    g.state = 'over';
    g.stateT = 0;
    ev(g, { type: 'over', won: g.won });
  }
  if (g.state === 'over' && f.y < f.y0 - 120) {
    f.vy = max(f.vy, -50);
    f.y = f.y0 - 120 + sin(g.stateT * 2);
  }
}
