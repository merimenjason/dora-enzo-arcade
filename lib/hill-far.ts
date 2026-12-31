// A Nice Quiet Hill: the houses once more, for towns that are far away and for the hundreds on her head: the same outlines and main
// colours, made of a few pieces each.
import type * as T from 'three/webgpu';
import { PI, at, ball, box, cyl, join, part, torus } from './hill-kit.js';

/** wall, second colour, roof, dark parts, windows, by kind */
const INKS: [string, string, string, string][] = [
  ['#fff0d2', '#fff0d2', '#c8501c', '#0fa3a6'], ['#d9261a', '#d9261a', '#b01a14', '#f7b321'], ['#f7b321', '#f0a010', '#0fa3a6', '#a4571f'],
  ['#fff0d2', '#fff0d2', '#e8296c', '#f7b321'], ['#1743cf', '#fff0d2', '#1743cf', '#a4571f'], ['#7c3363', '#a2527f', '#efb13b', '#4a2310'],
  ['#3c9a2a', '#3c9a2a', '#2f8a2c', '#f7b321'], ['#fff8ef', '#fff8ef', '#0fa3a6', '#f7b321'], ['#3c9a2a', '#5cb53a', '#d9261a', '#d9261a'],
];
const G = '#6b3413';
const win = (x: number, y: number, z: number, w = 0.34, h = 0.42, ry = 0) =>
    part(box(w, h, 0.1), G, at(x, y, z, 1, 1, 1, 0, ry), 1),
  wins = (y: number, r: number, n = 4, w?: number, h?: number) =>
    Array.from({ length: n }, (_, i) => {
      const a = (i / n) * 6.283 + 0.4;
      return win(Math.sin(a) * r, y, Math.cos(a) * r, w, h, a);
    });
/** in the order of KINDS */
// prettier-ignore
const TOP: ((W: string, W2: string, D: string, D2: string) => T.BufferGeometry[])[] = [
  // mill (its sails turn, see SAIL)
  (W, W2, D, D2) => [part(cyl(0.72, 1.05, 2.1, 8), W, at(0, 1.05, 0)), part(cyl(0, 0.95, 0.8, 8), D, at(0, 2.5, 0)), part(box(0.46, 0.8, 0.12), D2, at(-0.5, 0.4, 0.88, 1, 1, 1, 0, -0.5)), ...wins(1.3, 0.86, 3)],
  // bakery: a round oven with a chimney
  (W, W2, D, D2) => [part(ball(1.22, 9), W, at(0, 0.62, 0, 1, 0.95, 1)), part(cyl(0.3, 0.36, 1.5, 9), D, at(0.5, 1.75, -0.4)), part(cyl(0.42, 0.36, 0.2, 9), D2, at(0.5, 2.5, -0.4)), part(torus(0.42, 0.13, 4, 7, PI), D, at(-0.45, 0.35, 1.0, 1, 1, 1, 0, -0.42)), part(cyl(0.38, 0.38, 0.1, 8), G, at(-0.45, 0.42, 1.02, 1, 1, 1, PI / 2, 0, 0.42), 1)],
  // tearoom: a pot with a spout and a handle
  (W, W2, D, D2) => [part(ball(1.12, 9), W, at(0, 1.05, 0, 1.1, 0.92, 1.1)), part(cyl(0.7, 0.95, 0.35, 8), W2, at(0, 0.18, 0)), part(cyl(0.62, 0.72, 0.2, 8), D, at(0, 2.0, 0)), part(ball(0.24, 6), D, at(0, 2.3, 0)), part(cyl(0.13, 0.27, 1.2, 9), W, at(-1.42, 1.35, 0.35, 1, 1, 1, 0, 0, 0.85)), part(torus(0.52, 0.12, 4, 8), W2, at(1.25, 1.1, -0.2)), ...wins(1.1, 1.18, 5, 0.32, 0.36)],
  // theatre: a striped tent with a flag
  (W, W2, D, D2) => [part(cyl(1.3, 1.3, 1.15, 8), W, at(0, 0.58, 0)), ...Array.from({ length: 8 }, (_, i) => part(cyl(0, 0.62, 1.7, 3), i % 2 ? D : W2, at(Math.sin(i * 0.785) * 0.72, 1.95, Math.cos(i * 0.785) * 0.72, 1, 1, 1, 0, i * 0.785))), part(cyl(0.12, 1.42, 1.5, 8), D, at(0, 1.9, 0)), part(cyl(0.05, 0.05, 1.1, 5), D2, at(0, 3.0, 0)), part(box(0.7, 0.36, 0.05), W2, at(0.36, 3.3, 0)), part(box(0.8, 0.85, 0.12), G, at(-0.72, 0.46, 1.05, 1, 1, 1, 0, -0.6), 1)],
  // fishery: a boat with a cabin
  (W, W2, D, D2) => [part(cyl(1.25, 0.8, 1.0, 8), W, at(0, 0.5, 0, 1.15, 1, 0.8)), part(cyl(1.4, 1.36, 0.14, 8), D, at(0, 1.02, 0, 1.12, 1, 0.8)), part(box(1.2, 0.85, 0.9), W2, at(0.15, 1.45, 0)), part(cyl(0.65, 0.65, 1.35, 8), D, at(0.15, 1.88, 0, 0.5, 1, 1, 0, 0, PI / 2)), part(cyl(0.05, 0.05, 1.9, 5), D2, at(-0.85, 1.8, 0, 1, 1, 1, 0, 0, 0.18)), part(box(0.42, 0.4, 0.08), G, at(-0.1, 1.5, 0.47), 1), part(box(0.42, 0.4, 0.08), G, at(0.45, 1.5, 0.47), 1)],
  // smithy: a low dark hall with two fat chimneys and an anvil before the door
  (W, W2, D, D2) => [part(box(2.1, 1.2, 1.6), D, at(0, 0.6, 0)), part(cyl(0, 1.45, 0.9, 4), D2, at(0, 1.6, 0, 1.15, 1, 0.9, 0, PI / 4)), part(cyl(0.34, 0.42, 1.7, 8), W2, at(-0.62, 1.75, -0.3)), part(cyl(0.34, 0.42, 1.3, 8), W2, at(0.62, 1.6, -0.3)), part(box(0.8, 0.8, 0.12), G, at(-0.3, 0.45, 0.8), 1), part(box(0.6, 0.18, 0.26), W, at(0.7, 0.55, 1.1)), part(cyl(0.12, 0.2, 0.46, 6), W, at(0.7, 0.24, 1.1))],
  // lamp tower
  (W, W2, D, D2) => [part(cyl(0.6, 1.0, 2.6, 8), W, at(0, 1.3, 0)), part(cyl(0.95, 0.8, 0.25, 8), D, at(0, 2.7, 0)), part(cyl(0.55, 0.55, 0.8, 8), G, at(0, 3.2, 0), 1), part(cyl(0, 0.95, 0.8, 8), D, at(0, 4.0, 0)), ...wins(1.2, 0.86, 4)],
  // bathhouse: a tub under three small domes
  (W, W2, D, D2) => [part(cyl(1.35, 1.2, 1.0, 8), W, at(0, 0.5, 0)), part(torus(1.32, 0.13, 4, 9), D, at(0, 1.0, 0, 1, 1, 1, PI / 2)), part(ball(0.78, 6), W2, at(0, 1.35, -0.25, 1, 1.15, 1)), part(ball(0.46, 6), W2, at(-0.8, 1.15, 0.35, 1, 1.15, 1)), part(ball(0.46, 6), W2, at(0.8, 1.15, 0.35, 1, 1.15, 1)), part(cyl(0, 0.12, 0.6, 6), D2, at(0, 2.45, -0.25)), ...wins(0.5, 1.28, 6, 0.26, 0.3)],
  // rose garden: a trellis arch and round bushes
  (W, W2, D, D2) => [part(cyl(1.35, 1.45, 0.4, 8), W2, at(0, 0.2, 0)), part(torus(0.95, 0.12, 4, 8, PI), W, at(0, 1.35, 0.1)), part(cyl(0.12, 0.12, 1.1, 6), W, at(-0.95, 0.85, 0.1)), part(cyl(0.12, 0.12, 1.1, 6), W, at(0.95, 0.85, 0.1)), part(ball(0.55, 7), D2, at(-0.5, 0.75, -0.55)), part(ball(0.62, 7), D2, at(0.5, 0.8, -0.5)), part(ball(0.4, 7), D2, at(0.05, 0.6, 0.75)), ...[-0.8, -0.3, 0.3, 0.8].map((x) => part(ball(0.2, 6), G, at(x * 1.05, 2.3 - Math.abs(x) * 0.55, 0.15), 1))],
];
let made: T.BufferGeometry[] | null = null;
/** made once, when somebody first needs them */
export const FAR = () => (made ??= TOP.map((g, k) => join(g(...INKS[k]))));
