// Lend Me Your Thunder: the two islands where she makes the line herself. In the dark the murk come after a held bolt like moths, and
// line up on the way she ran; and the last stones float: where she stands they go down, and the crowd slides there and closes up.
import { CATCH, beatOf, clamp, dist, edge, reachOf, roomOf, zOf, type Ent, type Game } from './thunder-state.js';
import { STEP, along, lineOf, type Line } from './thunder-shapes.js';

/** they come after her light */
export const mothy = (g: Game) => !!beatOf(g).moth && g.beatT >= 0;
/** the stone tips */
export const tips = (g: Game) => !!beatOf(g).tilt;

// ---------------------------------------------------------------- moths
/** how far her light draws them */
export const LURE = 7,
  /** on the boat: how far out they line up, the deck being 1 */ RAIL = 1.36;
/** one tick of drawing. Whoever has come to its place stays there, so the number stands still or goes up, as everywhere */
export function draw(g: Game, dt: number) {
  const p = g.p,
    P = g.path,
    up = p.lit > 0;
  if (!up) {
    wipe(g);
    P.links = [];
    P.tails = [];
    P.lit = P.part = 0;
    return;
  }
  const m = (g.moth ??= { way: [{ x: p.x, z: p.z }], len: 0, at: 0.9, line: [], wait: 0 }),
    l = m.way[m.way.length - 1],
    d = dist(l, p);
  if (d > 0.3) {
    m.way.push({ x: p.x, z: p.z });
    m.len += d;
  }
  // the next place is a step further along the way she ran, and a step behind her
  m.wait -= dt;
  while (m.len - 1.5 >= m.at && m.wait <= 0) {
    let q = back(m.way, m.len - m.at);
    if (g.sail) {
      // they are in the water: they line up along the rail, where she ran past inside it. Running to and fro in one place makes no line
      q = outside(g, q);
      if (m.line.some((e) => e.lure && dist(e.lure, q) < 1.6)) {
        m.at += 0.4;
        continue;
      }
    }
    let best: Ent | null = null,
      bd = (g.sail ? 11 : LURE) + 0.6 * (reachOf(g, 1) - 4.4);
    for (const e of g.foes) {
      if ((e.kind !== 'murk' && e.kind !== 'brute') || e.lure || e.st !== 'walk') continue;
      const w = dist(e, q);
      if (w < bd) ((bd = w), (best = e));
    }
    if (!best) {
      // nobody near: the line goes on where there is somebody
      m.at = Math.min(m.len - 1.5, m.at + 0.5) + 0.01;
      break;
    }
    best.lure = q;
    best.st = 'walk';
    m.line.push(best);
    m.at += STEP;
    m.wait = 0.05;
  }
  m.line = m.line.filter((e) => e.lure && e.st !== 'dead' && e.st !== 'struck');
  const there = m.line.filter((e) => e.held || (e.held = dist(e, e.lure!) < 0.5)).reverse();
  let s = P.plus;
  P.links = there.map((e, i) => {
    const a = i ? there[i - 1] : p,
      n = dist(a, e) || 1;
    s += e.worth;
    return { e, from: i - 1, sum: s, dx: (e.x - a.x) / n, dz: (e.z - a.z) / n };
  });
  P.tails = [];
  P.lit = P.links.length;
}
/** out over the rail, straight from the middle of the deck */
function outside(g: Game, q: { x: number; z: number }) {
  const o = roomOf(g),
    k = edge(g, 0, q.x, q.z) || 0.01;
  return { x: o.x + ((q.x - o.x) / k) * RAIL, z: (q.z / k) * RAIL };
}
/** the point d back along the way */
function back(way: { x: number; z: number }[], d: number) {
  for (let i = way.length - 1; i > 0; i--) {
    const a = way[i],
      b = way[i - 1],
      s = dist(a, b);
    if (d <= s) return { x: a.x + ((b.x - a.x) * d) / (s || 1), z: a.z + ((b.z - a.z) * d) / (s || 1) };
    d -= s;
  }
  return { ...way[0] };
}
/** the light is out: they go home */
export function wipe(g: Game) {
  if (!g.moth) return;
  for (const e of g.foes) if (e.lure) ((e.lure = null), (e.held = false));
  g.moth = null;
}

// ---------------------------------------------------------------- the stone tips
const IN = 2.3;
const rims = new Map<string, Line>();
const rimOf = (w: number, d: number) => {
  const k = `${w}.${d}`;
  if (!rims.has(k)) rims.set(k, lineOf('rim', w - IN, d - IN));
  return rims.get(k)!;
};
/** how far they have gathered at the low side, 0 to 1 */
export const slid = (g: Game) => {
  const k = clamp((Math.hypot(g.tip.x, g.tip.z) - 0.25) / 0.35, 0, 1);
  return k * k * (3 - 2 * k);
};
/** one tick: the side where she stands goes down, slowly. While she holds a bolt the stone keeps still, like everything that can be read */
export function sway(g: Game, dt: number) {
  const o = roomOf(g),
    t = g.tip;
  let x = 0,
    z = 0;
  if (tips(g) && g.goal && g.state === 'play') {
    if (g.p.lit || g.throws.length) return;
    x = (g.p.x - o.x) / (o.w * 0.72);
    z = (g.p.z - zOf(g.room)) / (o.d * 0.72);
    const m = Math.hypot(x, z);
    if (m < 0.3) x = z = 0;
    else if (m > 1) ((x /= m), (z /= m));
  }
  const k = 1 - Math.exp(-dt * 1.15),
    was = slid(g);
  t.x += (x - t.x) * k;
  t.z += (z - t.z) * k;
  // they stand in a row: from now on it is worth holding
  if (tips(g) && was < 0.8 && slid(g) >= 0.8) g.ev.push({ type: 'slid', x: g.p.x, z: g.p.z });
  // who stands where in the row: by how far to the left or right of the low point they were
  if (!tips(g) || g.form.line) return;
  const a = Math.atan2(t.z, t.x);
  if (Math.abs(Math.atan2(Math.sin(a - t.a), Math.cos(a - t.a))) < 0.12 && t.rank.length === g.form.pts.length) return;
  t.a = a;
  const by = g.form.pts.map((q, i) => ({ i, v: -q[0] * Math.sin(a) + q[1] * Math.cos(a) })).sort((p, q) => p.v - q.v);
  t.rank = [];
  by.forEach((q, r) => (t.rank[q.i] = r));
}
/** where place i is on a stone that is tipped */
export function slide(g: Game, i: number): { x: number; z: number } {
  const o = roomOf(g),
    f = g.form,
    [x, z] = f.pts[i] ?? [0, 0],
    k = slid(g);
  if (!k || g.tip.rank.length !== f.pts.length) return { x: f.x + x, z: f.z + z };
  const L = rimOf(o.w, o.d),
    a = Math.atan2(g.tip.z / o.d, g.tip.x / o.w);
  let j = 0,
    b = 9;
  L.p.forEach((q, n) => {
    const v = Math.abs(Math.atan2(Math.sin(Math.atan2(q[1] / o.d, q[0] / o.w) - a), Math.cos(Math.atan2(q[1] / o.d, q[0] / o.w) - a)));
    if (v < b) ((b = v), (j = n));
  });
  const q = along(L, L.s[j] + (g.tip.rank[i] - (f.pts.length - 1) / 2) * 2);
  return { x: f.x + x + (q[0] - x) * k, z: f.z + z + (q[1] - z) * k };
}
export { CATCH, edge };
