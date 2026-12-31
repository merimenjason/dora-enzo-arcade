// Lend Me Your Thunder: how a crowd stands. A crowd is a line that can be read: it has a beginning, and whoever starts there gets all of
// it. Every shape is a line in the middle of a floor, w and d are half its width and depth, and the places on it are the same way apart.
export type Shape = 'ring' | 'eight' | 'spiral' | 'wave' | 'hook' | 'zig' | 'stairs' | 'close' | 'camps' | 'herd' | 'line' | 'horns' | 'two' | 'gate' | 'arrow' | 'snake' | 'loose' | 'rim' | 'swim';
type V = [number, number];
const TAU = Math.PI * 2;
/** the way from one to the next */ export const STEP = 1.95;
/** a break in the line: too wide for a young bolt, and right for one that has been held long */ export const BREAK = 5.6;
export interface Line {
  p: V[];
  /** how far along each point is */ s: number[];
  len: number;
  loop: boolean;
  /** where one line ends and the next one begins: nobody stands between */ gap?: [number, number];
}
const through = (f: (u: number) => V, n = 160): V[] => Array.from({ length: n + 1 }, (_, i) => f(i / n));
const corners = (c: V[]): V[] => c.flatMap((a, i) => (i ? Array.from({ length: 12 }, (_, k): V => [c[i - 1][0] + ((a[0] - c[i - 1][0]) * (k + 1)) / 12, c[i - 1][1] + ((a[1] - c[i - 1][1]) * (k + 1)) / 12]) : [a]));
/** the bare line; flip 1 mirrors it left and right, 2 near and far, 3 both */
export function lineOf(shape: Shape, w: number, d: number, flip = 0): Line {
  let p: V[] = [];
  const W = w * 0.82,
    D = d * 0.74;
  if (shape === 'ring') p = through((u) => [Math.cos(u * TAU + Math.PI / 2) * 7, Math.sin(u * TAU + Math.PI / 2) * 5 - 0.8]);
  else if (shape === 'close') p = through((u) => [Math.cos(u * TAU) * 9.5, Math.sin(u * TAU) * 7]);
  else if (shape === 'rim')
    p = through((u) => {
      const c = Math.cos(u * TAU),
        s = Math.sin(u * TAU),
        k = Math.pow(Math.abs(c) ** 3 + Math.abs(s) ** 3, -1 / 3);
      return [c * k * w, s * k * d];
    }, 200);
  else if (shape === 'eight') p = through((u) => [W * 0.9 * Math.sin(u * TAU), D * 0.92 * Math.sin(2 * u * TAU + 0.4)], 240);
  else if (shape === 'spiral')
    p = through((u) => {
      // from the tail outside to the heart of it
      const a = (1 - u) * 11.4 + 0.5,
        r = 1.3 + a * 0.98;
      return [Math.min(1, W / 12.5) * Math.cos(a) * r * 1.06, Math.sin(a) * r * 0.7];
    }, 240);
  else if (shape === 'wave') p = through((u) => [(u - 0.5) * 2 * W, Math.sin(u * TAU * 1.5) * D * 0.86], 200);
  else if (shape === 'hook')
    // a long straight one with a curl at its end
    p = [...corners([[-W, D], [-W * 0.1, D * 0.9]]), ...through((u) => [W * 0.42 + Math.cos(Math.PI / 2 - u * 5) * W * 0.5 * (1 - u * 0.35), Math.sin(Math.PI / 2 - u * 5) * D * 0.86 * (1 - u * 0.3)], 80)];
  else if (shape === 'zig') p = corners([[-W, D], [-W * 0.35, -D], [W * 0.3, D * 0.9], [W, -D * 0.8]]);
  else if (shape === 'stairs') p = corners([[-W, D * 0.95], [-W * 0.3, D * 0.95], [-W * 0.3, -0.02], [W * 0.35, -0.02], [W * 0.35, -D], [W, -D]]);
  else if (shape === 'gate') p = corners([[-W, D], [-W * 0.9, -D * 0.86], [W * 0.9, -D * 0.86], [W, D]]);
  else if (shape === 'arrow') p = corners([[W, -D], [-W * 0.7, 0], [W, D]]);
  else if (shape === 'snake') p = corners([[-W, D], [W * 0.94, D], [W, D * 0.5], [W * 0.94, 0], [-W * 0.94, 0], [-W, -D * 0.5], [-W * 0.94, -D], [W, -D]]);
  else if (shape === 'line') p = corners([[-W, D * 0.5], [W, -D * 0.5]]);
  else if (shape === 'horns') p = [...through((u) => [-W * (1 - u * 0.62), D * (0.9 - 1.7 * u * u)], 60), ...through((u) => [W * (0.38 + u * 0.62), D * (0.9 - 1.7 * (1 - u) * (1 - u))], 60)];
  // in a long bow before the boat, or behind it
  else if (shape === 'swim') p = through((u) => [(u - 0.5) * 2 * W * 1.05, -D * 1.02 + Math.sin(u * TAU * 1.5) * D * 0.14 + Math.pow((u - 0.5) * 2, 4) * D * 0.7], 200);
  let split = -1;
  if (shape === 'two') {
    // two lines, one behind the other. Where the front one ends the back one begins, a leap away
    p = through((u) => [-W + u * W * 1.8, D * 0.6 + Math.sin(u * TAU) * D * 0.3], 80);
    split = p.length;
    p.push(...through((u) => [W * 0.95 - u * W * 1.85, -D * 0.44 + Math.sin(u * TAU) * D * 0.3], 80));
  }
  if (flip & 1) p = p.map(([x, z]) => [-x, z]);
  if (flip & 2) p = p.map(([x, z]) => [x, -z]);
  const s = [0];
  for (let i = 1; i < p.length; i++) s.push(s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  return { p, s, len: s[s.length - 1] ?? 0, loop: shape === 'ring' || shape === 'rim' || shape === 'eight' || shape === 'close', ...(split > 0 ? { gap: [s[split - 1], s[split]] as V } : {}) };
}
/** the place at s along it */
export function along(l: Line, s: number): V {
  if (!l.p.length) return [0, 0];
  if (l.loop) s = ((s % l.len) + l.len) % l.len;
  s = Math.max(0, Math.min(l.len, s));
  let a = 0,
    b = l.s.length - 1;
  while (b - a > 1) {
    const m = (a + b) >> 1;
    if (l.s[m] <= s) a = m;
    else b = m;
  }
  const u = (s - l.s[a]) / (l.s[b] - l.s[a] || 1);
  return [l.p[a][0] + (l.p[b][0] - l.p[a][0]) * u, l.p[a][1] + (l.p[b][1] - l.p[a][1]) * u];
}
/** n places along a line that is broken `cuts` times. As many as fit, and spread out a little if there is room */
export function places(l: Line, n: number, cuts: number): number[] {
  if (l.gap) {
    // each of the two by itself
    const [a, b] = l.gap,
      half = (len: number, k: number, from: number) => {
        const m = Math.min(k, Math.floor(len / STEP) + 1),
          st = Math.min(2.25, len / (m - 1));
        return Array.from({ length: m }, (_, i) => from + i * st);
      },
      front = half(a, Math.ceil(n / 2), 0),
      // the front one stops where the leap begins, and the back one starts there
      off = a - front[front.length - 1];
    return [...front.map((s) => s + off), ...half(l.len - b, Math.floor(n / 2), b)];
  }
  const len = l.len - (l.loop ? BREAK + 0.4 : 0),
    k = Math.min(n, Math.floor((len - cuts * (BREAK - STEP)) / STEP) + 1),
    st = Math.min(2.25, (len - cuts * BREAK) / Math.max(1, k - 1 - cuts)),
    out: number[] = [];
  let s = Math.max(0, (len - (k - 1 - cuts) * st - cuts * BREAK) / 2);
  for (let i = 0; i < k; i++) {
    out.push(s);
    // the pieces are as long as each other
    s += Math.floor(((i + 1) * (cuts + 1)) / k) > Math.floor((i * (cuts + 1)) / k) ? BREAK : st;
  }
  return out;
}
/** heaps: a few round spots, for whoever wants many at once */
export const heaps = (w: number, d: number, n: number): V[] =>
  ([[-w * 0.55, -d * 0.25], [w * 0.5, d * 0.3], [0, -d * 0.4]] as V[]).flatMap(([x, z], i) =>
    Array.from({ length: Math.floor((n + i) / 3) }, (_, k): V => {
      const m = Math.floor((n + i) / 3),
        a = k * 2.399 + i,
        r = 2.9 * Math.sqrt((k + 0.6) / m);
      return [x + Math.cos(a) * r, z + Math.sin(a) * r * 0.85];
    }),
  );
/** which line each place belongs to: a new one begins after every break */
export function runs(at: number[]): number[] {
  let k = 0;
  return at.map((s, i) => (i && s - at[i - 1] > 3.2 ? ++k : k));
}
