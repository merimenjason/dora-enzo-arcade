// Skyline Guardians: where a hero can fly, and land and sea (docs/skyline-chapters.md, "World bounds and the soft edge").
// The flyable world is a union of rectangles: the old world (CORE) always, each ready new district's bounds, and each FLY
// rectangle once every district it needs is ready. Past its edge there is no wall: the soft edge in SkylineGame.moveHero
// slows a hero flying out to a stop about 30 m past the line and lets them drift back when they let go (EDGE). With no
// new district ready the union is CORE alone, and the edge sits exactly where the old hard clamp did. Pure numbers, no DOM.
import { CORE, DISTRICTS, NEW_DISTRICTS, type Bounds, type DistrictId } from './skyline-districts.js';

/** the soft edge, in metres and m/s: the warning band inside, where a hero flying out stops, how fast they drift back
 *  (full speed from `ramp` metres out, easing to `drift * slack / ramp` at the line, so they come all the way in), the backstop */
export const EDGE = { warn: 40, stop: 30, drift: 4, ramp: 10, slack: 4, back: 45 } as const;

export interface FlyRect extends Bounds { id: string; needs: DistrictId[] }
/** the flyable rectangles of the finished map, each live once every district it `needs` is ready; seams between them
 *  overlap (by SEAM), so no sliver between two of them is ever "outside" */
export const FLY: FlyRect[] = [
  { id: 'city-west', x0: -720, x1: 55, z0: -600, z1: 190, needs: ['orchard', 'rochor'] },
  { id: 'city-east', x0: 55, x1: 320, z0: -320, z1: 190, needs: [] },
  { id: 'sentosa', x0: -560, x1: -120, z0: 186, z1: 540, needs: ['sentosa'] },
  { id: 'eastcoast', x0: 293, x1: 920, z0: -40, z1: 300, needs: ['eastcoast'] },
  { id: 'changi', x0: 920, x1: 1180, z0: -260, z1: 300, needs: ['changi'] },
];
const SEAM = 2;
const grow = (b: Bounds, m: number): Bounds => ({ x0: b.x0 - m, x1: b.x1 + m, z0: b.z0 - m, z1: b.z1 + m });
/** the flyable rectangles for a set of ready districts: CORE, their bounds, and the FLY rectangles they complete */
export function regionFor(ready: (id: DistrictId) => boolean): Bounds[] {
  const out: Bounds[] = [CORE];
  for (const d of DISTRICTS) if (NEW_DISTRICTS.includes(d.id) && ready(d.id)) out.push(grow(d.bounds, SEAM));
  for (const f of FLY) if (f.needs.length && f.needs.every(ready)) out.push(grow(f, SEAM));
  return out;
}
/** the flyable region now: CORE plus whatever is ready (fixed when the module loads, as `ready` is) */
export const REGION: Bounds[] = regionFor((id) => DISTRICTS.find((d) => d.id === id)!.ready);
/** the whole finished map's region, every district ready (for tests and for planning) */
export const FULL: Bounds[] = regionFor(() => true);

type Seg = [number, number, number, number];
const segCache = new WeakMap<Bounds[], Seg[]>();
/** the region's outline: every rectangle edge, less the parts inside another rectangle (two rectangles that only touch
 *  would leave their shared line in it, so every one but CORE is grown by SEAM and none do) */
function outline(R: Bounds[]): Seg[] {
  let s = segCache.get(R); if (s) return s; s = [];
  for (const [i, b] of R.entries()) {
    const edges: [boolean, number, number, number][] = [[true, b.z0, b.x0, b.x1], [true, b.z1, b.x0, b.x1], [false, b.x0, b.z0, b.z1], [false, b.x1, b.z0, b.z1]];
    for (const [alongX, c, a0, a1] of edges) {
      let parts: [number, number][] = [[a0, a1]];
      for (const [k, o] of R.entries()) {
        if (k === i) continue;
        // the other rectangle's open interior across this edge's line: it hides that stretch of the edge
        const [lo, hi, p0, p1] = alongX ? [o.z0, o.z1, o.x0, o.x1] : [o.x0, o.x1, o.z0, o.z1];
        if (!(c > lo && c < hi)) continue;
        parts = parts.flatMap(([u, v]): [number, number][] => { if (p1 <= u || p0 >= v) return [[u, v]]; const r: [number, number][] = []; if (p0 > u) r.push([u, p0]); if (p1 < v) r.push([p1, v]); return r; });
      }
      for (const [u, v] of parts) if (v - u > 1e-6) s.push(alongX ? [u, c, v, c] : [c, u, c, v]);
    }
  }
  segCache.set(R, s); return s;
}
const inRect = (b: Bounds, x: number, z: number) => x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1;
export const inRegion = (x: number, z: number, R: Bounds[] = REGION) => R.some((b) => inRect(b, x, z));
export interface Edge {
  /** how far outside the region (0 inside) */
  d: number;
  /** how far inside from the nearest edge (0 outside) */
  inner: number;
  /** the unit vector (x, z) towards the inside: from the point to the nearest edge when outside, away from it when inside */
  n: [number, number];
  /** the nearest point on the edge */
  at: [number, number];
}
/** where a point is against the region's edge */
export function edgeOf(x: number, z: number, R: Bounds[] = REGION): Edge {
  let bd = Infinity, bx = x, bz = z;
  for (const [x0, z0, x1, z1] of outline(R)) {
    const px = Math.max(x0, Math.min(x1, x)), pz = Math.max(z0, Math.min(z1, z)), d = Math.hypot(x - px, z - pz);
    if (d < bd) { bd = d; bx = px; bz = pz; }
  }
  const inside = inRegion(x, z, R), L = bd || 1;
  if (inside) return { d: 0, inner: bd, n: bd > 1e-9 ? [(x - bx) / L, (z - bz) / L] : [0, 0], at: [bx, bz] };
  return { d: bd, inner: 0, n: [(bx - x) / L, (bz - z) / L], at: [bx, bz] };
}

// ---- land and sea ----
type Poly = [number, number][];
/** the land, as polygons (x, z): the mainland with its south coast (HarbourFront, Marina South, Gardens, East Coast's beach,
 *  Changi), Sentosa, and two islets for the look. Marina Bay, the river and the other districts' water cut into it (isWater) */
export const LAND: { id: string; pts: Poly }[] = [
  { id: 'mainland', pts: [[-760, -680], [1200, -680], [1200, 300], [1120, 306], [960, 304], [921, 300], [900, 150], [800, 124], [600, 120], [400, 122], [330, 128],
    [292, 140], [200, 140], [118, 150], [60, 160], [-60, 168], [-120, 180], [-200, 196], [-380, 200], [-560, 200], [-760, 200]] },
  { id: 'sentosa', pts: [[-545, 330], [-500, 300], [-200, 300], [-150, 340], [-150, 480], [-200, 525], [-500, 525], [-545, 490]] },
  { id: 'islet-west', pts: [[-90, 330], [-50, 318], [-34, 346], [-70, 362]] },
  { id: 'islet-east', pts: [[700, 380], [760, 368], [772, 408], [712, 422]] },
];
const inPoly = (pts: Poly, x: number, z: number) => {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, zi] = pts[i], [xj, zj] = pts[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; }
  return c;
};
export const onLand = (x: number, z: number) => LAND.some((p) => inPoly(p.pts, x, z));
const riverD = (pts: [number, number][], x: number, z: number) => {
  let best = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i], ex = bx - ax, ez = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez)));
    best = Math.min(best, Math.hypot(x - ax - ex * t, z - az - ez * t));
  }
  return best;
};
/** open water: off the land, or on a ready district's water (Marina Bay, the river, the Kallang Basin ...) */
export function isWater(x: number, z: number): boolean {
  if (!onLand(x, z)) return true;
  for (const d of DISTRICTS) if (d.ready) for (const w of d.water) {
    if (w.k === 'ellipse' ? ((x - w.x) / w.rx) ** 2 + ((z - w.z) / w.rz) ** 2 < 1 : riverD(w.pts, x, z) < w.w / 2) return true;
  }
  return false;
}
/** what lies past the nearest edge: 'sea' where it is water just outside, 'haze' over land (the north, the west, the heartland) */
export function edgeKind(x: number, z: number, R: Bounds[] = REGION): 'sea' | 'haze' {
  const e = edgeOf(x, z, R), [ax, az] = e.at, [nx, nz] = e.n;
  // just outside the line: the point itself if it is out, else 10 m beyond the nearest edge point
  const [ox, oz] = e.d > 0 ? [x, z] : [ax - nx * 10, az - nz * 10];
  return onLand(ox, oz) ? 'haze' : 'sea';
}
/** the goal line's warning near the edge (within EDGE.warn inside it, or past it), or null */
export function edgeWarning(x: number, z: number, R: Bounds[] = REGION): string | null {
  const e = edgeOf(x, z, R); if (e.d <= 0 && e.inner >= EDGE.warn) return null;
  return edgeKind(x, z, R) === 'sea' ? 'Open sea ahead: turn back' : 'Haze ahead: turn back';
}
