// Lend Me Your Thunder: the murks, black drops of storm with white eyes. They stand in a line, each in its place; one after another
// steps out of it to jump at her and goes back; and where the bolt has been the line fills up again.
import { fair, spared, beatOf, clamp, dist, edge, ent, goalR, keepIn, poolAt, roomOf, under, zOf, type Ent, type Form, type Game, type Kind } from './thunder-state.js';
import { along, heaps, lineOf, places, runs } from './thunder-shapes.js';
import type { Shape } from './thunder-world.js';
import { mothy, slide, tips } from './thunder-shape-it.js';

export function safe(g: Game, x: number, z: number, m = 1.2) {
  return edge(g, g.room, x, z, m) < 1 && !g.holes.some((h) => Math.hypot(h.x - x, h.z - z) < h.r + 0.8);
}
/** the line for this crowd, about its middle */
export function formOf(g: Game, shape: Shape, n: number, flip = 0, cuts = 0, o: { x: number; w: number; d: number } = roomOf(g)): Form {
  const f: Form = { shape, line: null, pts: [], at: [], run: [], n, t: 0, x: o.x, z: zOf(g.room), k: 1, sea: false, bend: [] };
  if (shape === 'camps') f.pts = heaps(o.w, o.d, n);
  else if (shape === 'loose') {
    // too far from each other for a bolt, and all over the floor
    for (let far = 5; f.pts.length < n && far > 3; far -= 0.2)
      for (let k = 0; f.pts.length < n && k < 160; k++) {
        const x = (g.R() - 0.5) * 2 * (o.w - 2),
          z = (g.R() - 0.5) * 2 * (o.d - 2);
        if (Math.pow(Math.abs(x / (o.w - 1.8)) ** 3 + Math.abs(z / (o.d - 1.8)) ** 3, 1 / 3) < 1 && !f.pts.some((q) => Math.hypot(q[0] - x, q[1] - z) < far)) f.pts.push([x, z]);
      }
  } else if (shape === 'herd')
    for (let k = 0; f.pts.length < n && k < 400; k++) {
      const x = (g.R() - 0.5) * 2 * o.w * 0.85,
        z = (g.R() - 0.5) * 2 * o.d * 0.8;
      if (!f.pts.some((q) => Math.hypot(q[0] - x, q[1] - z) < 2)) f.pts.push([x, z]);
    }
  else {
    f.line = lineOf(shape, o.w, o.d, flip);
    // a closed line keeps a gap: that is where it begins and ends
    f.at = places(f.line, n, cuts);
    f.n = f.at.length;
    f.run = runs(f.at);
    return f;
  }
  f.n = f.pts.length;
  return f;
}
/** a point beside the line: u from its beginning to its end, off steps to the side */
export function beside(g: Game, f: Form, u: number, off: number) {
  if (!f.line) {
    // no line to stand beside: so far right and so far near on the floor
    const o = { x: f.x + u * roomOf(g).w, z: f.z + off * roomOf(g).d };
    keepIn(g, o, g.room, 1.5);
    return o;
  }
  const a = f.at[0] ?? 0,
    b = f.at[f.at.length - 1] ?? 1,
    s = a + (b - a) * u,
    [x0, z0] = along(f.line, s - 0.6),
    [x1, z1] = along(f.line, s + 0.6),
    d = Math.hypot(x1 - x0, z1 - z0) || 1,
    o = { x: f.x + ((x0 + x1) / 2 - ((z1 - z0) / d) * off) * f.k, z: f.z + ((z0 + z1) / 2 + ((x1 - x0) / d) * off) * f.k };
  if (!f.sea) keepIn(g, o, g.room, 1.5);
  return o;
}
/** how fast a line walks along itself */
const WALKS: Partial<Record<Shape, number>> = { ring: 0.9, eight: 1.5, close: 1.1 };
/** where place i of the line is now */
export function placeOf(g: Game, i: number, bare = false): { x: number; z: number } {
  if (tips(g) && !g.form.line) {
    const o = slide(g, i);
    keepIn(g, o, g.room, 1.3);
    return o;
  }
  const f = g.form,
    [x, z] = f.line ? along(f.line, (f.at[i] ?? 0) + f.t * (WALKS[f.shape] ?? 0)) : (f.pts[i] ?? [0, 0]),
    // some of them breathe: they sway a little about the middle
    q = f.line && !f.line.loop && !f.sea ? Math.sin(f.t * 0.35) * 0.05 : 0,
    o = { x: f.x + (x * Math.cos(q) - z * Math.sin(q)) * f.k, z: f.z + (x * Math.sin(q) + z * Math.cos(q)) * f.k };
  if (f.sea && !g.sail) return o;
  const lean = f.bend[i];
  if (lean && !bare) ((o.x += lean.x), (o.z += lean.z));
  for (const h of g.holes) {
    const d = Math.hypot(o.x - h.x, o.z - h.z) || 0.01;
    if (d < h.r + 0.9) {
      o.x = h.x + ((o.x - h.x) / d) * (h.r + 0.9);
      o.z = h.z + ((o.z - h.z) / d) * (h.r + 0.9);
    }
  }
  if (g.sail) hullOff(g, o);
  else keepIn(g, o, g.room, 1.3);
  return o;
}
/** out on the water: beside the hull, not in it */
function hullOff(g: Game, o: { x: number; z: number }) {
  const q = roomOf(g),
    k = edge(g, 0, o.x, o.z, -1.5);
  if (k < 1) ((o.x = q.x + (o.x - q.x) / (k || 0.01)), (o.z = o.z / (k || 0.01)));
}
/** there is always one of them within reach of every goal: where the line passes too far from a hoof, a string or a head, it leans that way */
function lean(g: Game, dt: number) {
  const f = g.form,
    G = g.goal;
  if (!G || !f.line || (f.sea && !g.sail) || g.giants.length) return;
  const ps = Array.from({ length: f.n }, (_, i) => placeOf(g, i, true)),
    to = ps.map(() => ({ x: 0, z: 0 })),
    want = g.beads.length ? g.beads.filter((b) => !b.up && b.st === 'walk').map((b) => ({ x: b.x, z: b.z, r: 3 })) : G.spots.filter((s) => s.live).map((s) => ({ x: s.x, z: s.z, r: goalR(g) - 1.6 }));
  for (const s of want) {
    let k = 0,
      d = 1e9;
    ps.forEach((q, i) => {
      const e = Math.hypot(q.x + to[i].x - s.x, q.z + to[i].z - s.z);
      if (e < d) ((d = e), (k = i));
    });
    if (d <= s.r) continue;
    const x = (s.x - ps[k].x - to[k].x) * (1 - s.r / d),
      z = (s.z - ps[k].z - to[k].z) * (1 - s.r / d);
    to.forEach((q, i) => {
      const w = Math.exp(-(((i - k) / 4) ** 2));
      q.x += x * w;
      q.z += z * w;
    });
  }
  const e = 1 - Math.exp(-dt * 3);
  f.bend = to.map((q, i) => {
    const b = f.bend[i] ?? { x: 0, z: 0 };
    return { x: b.x + (q.x - b.x) * e, z: b.z + (q.z - b.z) * e };
  });
}
export function spawn(g: Game, kind: Kind, x: number, z: number, o: Partial<Ent> = {}) {
  const e = ent(g, kind, x, z, { face: Math.atan2(g.p.z - z, g.p.x - x), ...o });
  g.foes.push(e);
  g.ev.push({ type: 'rise', x, z, kind });
  return e;
}
const theirs = (e: Ent) => e.kind === 'murk' || e.kind === 'brute';
/** a new line: whoever is still about walks to the place that is nearest, and the rest come up out of the sand one after another */
export function muster(g: Game, f: Form) {
  g.form = f;
  const b = beatOf(g),
    old = g.foes.filter((e) => e.st !== 'struck' && theirs(e));
  for (const e of old) e.slot = -1;
  for (let i = 0; i < f.n; i++) {
    const q = placeOf(g, i),
      w = old.filter((e) => e.slot < 0 && dist(e, q) < 7).sort((c, d) => dist(c, q) - dist(d, q))[0];
    if (w) w.slot = i;
    else if (dist(q, g.p) > 1.6) spawn(g, 'murk', q.x, q.z, { t: -i * 0.022, slot: i });
  }
  // too many of them: they go
  for (const e of old)
    if (e.slot < 0) {
      e.st = 'dead';
      g.ev.push({ type: 'burst', x: e.x, z: e.z, kind: e.kind, i: 0, n: 0 });
    }
  g.foes = g.foes.filter((e) => e.st !== 'dead');
  for (let i = g.foes.filter((e) => e.kind === 'dud').length; i < (b.duds ?? 0); i++) sleeper(g, i);
  const small = g.foes.filter((e) => e.kind === 'murk' && e.slot >= 0);
  for (let i = g.foes.filter((e) => e.kind === 'brute').length; i < (b.brutes ?? 0) && small.length; i++) {
    const e = small.splice(Math.floor(((i + 0.5) / (b.brutes ?? 1)) * small.length), 1)[0];
    e.kind = 'brute';
    e.r = 1.25;
    e.worth = 3;
  }
  // on guard: they go and stand there, and their places with them
  const big = g.foes.filter((e) => e.kind === 'brute' && e.slot >= 0);
  f.post?.forEach((q, i) => big[i] && f.pts[big[i].slot] && (f.pts[big[i].slot] = [q.x - f.x, q.z - f.z]));
}
/** a sleeper lies in the line, where it is in the way */
const bed = (g: Game, i: number) => {
  const f = g.form,
    n = Math.max(1, beatOf(g).duds ?? 1),
    q = placeOf(g, Math.floor(f.n * (0.32 + (0.5 * i) / n))),
    o = { x: q.x + 0.9, z: q.z + 1.1 };
  keepIn(g, o, g.room, 1.6);
  return o;
};
function sleeper(g: Game, i: number) {
  const q = bed(g, i);
  spawn(g, 'dud', q.x, q.z, { slot: i });
}
/** how often they hunt together, on each island */
const PACK = [0, 0, 0.8, 0.8, 0.45],
  /** and how much oftener where there is no beast to look out for */ HUNT = [1, 1, 3.1, 1.6, 1.6];
/** which way leads out of the pink soonest, as the keys can go */
export function wayOut(g: Game) {
  const p = g.p;
  let a = 0,
    bw = 1e9;
  for (let k = 0; k < 8; k++) {
    const q = (k * Math.PI) / 4,
      x = Math.cos(q),
      z = Math.sin(q);
    let d = 0.5;
    while (d < 7 && g.marks.some((m) => m.kind !== 'bolt' && Math.hypot(m.x - p.x - x * d, m.z - p.z - z * d) < m.r + 0.3)) d += 0.5;
    if (edge(g, g.room, p.x + x * (d + 1), p.z + z * (d + 1), 1) > 1) d += 5;
    if (d < bw) ((bw = d), (a = q));
  }
  return a;
}
/** where round her the others come down, in half turns: what lies between them is the way out */
const SIDES = [[], [], [0, 1, 0.5, 1.5], [0, 1, 0.5], [0, 1, 0.5, 1.5]];
/** and how many more come after them, for wherever she has run to */
const MORE = [0, 0, 2, 0, 0];
/** how wide one of them lands */
const WIDE = [1.9, 1.9, 2.5, 1.9, 1.9];
const CROUCH = 1.1,
  LEAP = 0.3;
export const crouchOf = () => CROUCH;
export function foes(g: Game, dt: number) {
  const p = g.p,
    a = g.foes,
    f0 = g.form,
    up = p.lit > 0,
    live = g.state === 'play' && g.beatT >= 0;
  // while she holds a bolt the line stands: what can be read does not walk off
  if (!up) ((f0.t += dt), lean(g, dt));
  // ---- one of them makes up its mind to jump
  const bite = beatOf(g).bite ?? 0;
  if (live && bite && !g.safe && p.flat <= 0) {
    // whoever stands about in one place has them round her soon
    g.biteT -= dt * (1 + clamp((p.stay - 3.5) * 0.3, 0, 1.5)) * (up ? 1.25 + (mothy(g) ? p.held * 0.2 : 0) : 1) * (g.kit.hard ? 1.35 : 1) * g.L.pace * (g.fight || g.sail ? 1 : HUNT[g.isle]);
    if (g.biteT <= 0 && g.lull <= 0 && spared(g) < CROUCH + LEAP - 0.05) {
      let b: Ent | null = null,
        bd = 1e9;
      // the friend cowers: now and then one goes for them
      const at = g.pal && !g.pal.run && g.pal.u < 1 && g.R() < 0.5 ? g.pal : p;
      for (const e of a) {
        if (e.st !== 'walk' || e.held || e.lure || !theirs(e) || e.stun > 0 || under(g, e) || g.path.links.slice(0, 2).some((l) => l.e === e)) continue;
        const d = Math.abs(dist(e, at) - 4);
        if (dist(e, at) < 10 && d < bd) ((bd = d), (b = e));
      }
      if (b) {
        const r = b.kind === 'brute' ? 2.5 : g.fight ? 1.9 : WIDE[g.isle],
          to = { x: at.x, z: at.z };
        if (g.pin && at === p) {
          // the beast strikes where she stands, and this one goes for the way out that is nearest: there is always another
          const a = wayOut(g);
          to.x += Math.cos(a) * 4.2;
          to.z += Math.sin(a) * 4.2;
          keepIn(g, to, g.room, 1);
        }
        g.pin = false;
        // from the third island on they hunt together: one at her, and one on each side of her, so that there are two ways out and not eight
        const next = g.volley.shift();
        if (next && next.x === next.x) Object.assign(to, next);
        else if (next) ((to.x += p.vx * 0.6), (to.z += p.vz * 0.6), keepIn(g, to, g.room, 1));
        else if (g.isle > 1 && at === p && !g.sail && g.R() < PACK[g.isle]) {
          const a = (Math.floor(g.R() * 4) * Math.PI) / 4;
          g.volley = SIDES[g.isle].map((s) => {
            const q = { x: p.x + Math.cos(a + s * Math.PI) * (WIDE[g.isle] * 2 - 0.1), z: p.z + Math.sin(a + s * Math.PI) * (WIDE[g.isle] * 2 - 0.1) };
            keepIn(g, q, g.room, 1);
            return q;
          });
          for (let i = 0; i < MORE[g.isle]; i++) g.volley.push({ x: NaN, z: NaN });
        }
        // no way out for whoever holds a bolt: this one thinks better of it
        // in the dark she runs with the bolt: it jumps at where she will be, and she has to bend
        if (up && at === p && mothy(g) && !next) {
          const k = 0.8 + g.R() * 0.6;
          to.x += p.vx * k;
          to.z += p.vz * k;
          keepIn(g, to, g.room, 1);
        }
        const ok = fair(g, to.x, to.z, r);
        g.biteT = !ok ? 0.3 : g.volley.length ? (g.volley[0].x === g.volley[0].x ? 0.22 : 0.75) * g.L.pace : bite * (0.75 + g.R() * 0.5);
        if (ok) {
          b.st = 'crouch';
          b.t = 0;
          b.tx = to.x;
          b.tz = to.z;
          g.marks.push({ x: to.x, z: to.z, r, t: 0, d: CROUCH + LEAP, kind: 'leap', who: b.id });
          g.ev.push({ type: 'crouch', x: b.x, z: b.z, tx: to.x, tz: to.z });
        }
      } else g.biteT = 0.4;
    }
  }
  for (const f of a) {
    f.t += dt;
    if (f.st === 'struck' || f.st === 'dead') continue;
    if (f.st === 'rise') {
      if (f.t > 0.42) {
        f.st = 'walk';
        f.t = 0;
      }
      continue;
    }
    f.stun -= dt;
    const dx = p.x - f.x,
      dz = p.z - f.z,
      d = Math.hypot(dx, dz) || 1,
      big = f.kind === 'brute';
    if (f.kind === 'dud') {
      dud(g, f, dt, d, dx, dz);
      continue;
    }
    if (f.kind === 'thief' || f.kind === 'cub') continue;
    if (f.held) {
      // the bolt has it: it stands with its hair on end
      f.vx = f.vz = 0;
      if (f.st === 'crouch') {
        f.st = 'walk';
        f.t = 0;
        const m = g.marks.find((q) => q.who === f.id);
        if (m) m.done = true;
      }
      if (f.st === 'walk') continue;
    }
    if (f.st === 'crouch') {
      f.vx = f.vz = 0;
      f.face = Math.atan2(f.tz - f.z, f.tx - f.x);
      if (f.t > CROUCH) {
        f.st = 'leap';
        f.t = 0;
        f.hx = f.x;
        f.hz = f.z;
        g.ev.push({ type: 'leap', x: f.x, z: f.z });
      }
      continue;
    }
    if (f.st === 'leap') {
      const u = clamp(f.t / LEAP, 0, 1);
      f.x = f.hx + (f.tx - f.hx) * u;
      f.z = f.hz + (f.tz - f.hz) * u;
      if (u >= 1) {
        f.st = 'walk';
        f.t = 0;
        f.stun = 0.8;
        if (g.sail) {
          // on the planks it goes to pieces: nobody stands about on deck
          f.st = 'dead';
          g.ev.push({ type: 'burst', x: f.x, z: f.z, kind: f.kind, i: 0, n: 0 });
        }
      }
      continue;
    }
    let wx = 0,
      wz = 0;
    if (f.stun <= 0 && (f.slot >= 0 || f.lure)) {
      const q = f.lure ?? placeOf(g, f.slot),
        ex = q.x - f.x,
        ez = q.z - f.z,
        e = Math.hypot(ex, ez) || 1,
        v = Math.min(e * (f.lure ? 9 : 5), f.lure ? 13 : big ? 4.5 : tips(g) ? 8 : 6.5);
      wx = (ex / e) * v;
      wz = (ez / e) * v;
    }
    f.vx += (wx - f.vx) * 0.2;
    f.vz += (wz - f.vz) * 0.2;
    f.x += f.vx * dt;
    f.z += f.vz * dt;
    if (d < 0.7 + f.r) {
      const k = 0.7 + f.r - d;
      f.x -= (dx / d) * k;
      f.z -= (dz / d) * k;
    }
    if (!f0.sea) keepIn(g, f, g.room, 0.9);
    f.walk += Math.hypot(f.vx, f.vz) * dt;
    const v = Math.hypot(f.vx, f.vz);
    if (v > 1.2) f.face = Math.atan2(f.vz, f.vx);
    else if (d > 0.5) f.face = Math.atan2(dz, dx);
  }
  g.foes = a.filter((f) => f.st !== 'dead');
}
/** a sleeper: pale, fat, no harm in it, and it swallows whatever bolt comes to it. Knocked away it rolls back to its bed, slowly */
function dud(g: Game, f: Ent, dt: number, d: number, dx: number, dz: number) {
  f.fat = Math.max(0, f.fat - dt * 0.8);
  if (f.fly > 0) {
    f.fly -= dt;
    f.vx *= 0.95;
    f.vz *= 0.95;
    f.stun = 5;
  } else {
    const q = bed(g, Math.max(0, f.slot)),
      ex = q.x - f.x,
      ez = q.z - f.z,
      e = Math.hypot(ex, ez) || 1,
      v = f.stun > 0 || g.p.lit ? 0 : Math.min(1.5, e);
    f.vx += ((ex / e) * v - f.vx) * 0.06;
    f.vz += ((ez / e) * v - f.vz) * 0.06;
    if (d < 1.9) {
      f.x -= (dx / d) * (1.9 - d);
      f.z -= (dz / d) * (1.9 - d);
    }
  }
  f.x += f.vx * dt;
  f.z += f.vz * dt;
  keepIn(g, f, g.room, 1.4);
  f.walk += dt;
  f.face = Math.atan2(dz, dx);
}
/** the line fills up again, from its beginning on */
export function top(g: Game, dt: number) {
  if (g.state !== 'play' || !g.goal || g.beatT < 1.2 || g.throws.length) return;
  g.topT -= dt;
  if (g.topT > 0) return;
  const taken = new Set(g.foes.filter(theirs).map((e) => e.slot)),
    b = beatOf(g);
  g.topT = 0.07;
  for (let i = 0; i < g.form.n; i++) {
    if (taken.has(i)) continue;
    const q = placeOf(g, i);
    if (dist(q, g.p) < 2) continue;
    const big = g.foes.filter((e) => e.kind === 'brute').length < (b.brutes ?? 0);
    spawn(g, big ? 'brute' : 'murk', q.x, q.z, { slot: i });
    return;
  }
  const beds = new Set(g.foes.filter((e) => e.kind === 'dud').map((e) => e.slot));
  for (let i = 0; i < (b.duds ?? 0); i++) if (!beds.has(i)) sleeper(g, i);
}
export { poolAt };
