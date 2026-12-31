// A Nice Quiet Hill: the wave that comes over his brow on the days by the sea. A carved crest: bands of blue, each with its own edge,
// a lip that curls over towards him, and foam along it.
import * as T from 'three/webgpu';
import { at, ball, clay, join, mesh, mix, part } from './hill-kit.js';

/** the cut through it, from its back over the crest to the tip of the lip and down the hollow in front: how far back, how high */
const BACK: [number, number][] = [[8.5, -5], [6.8, -1.6], [5.2, 0.9], [3.2, 2.9], [1, 4.3], [-1.4, 4.9]],
  LIP: [number, number][] = [[-1.4, 4.9], [-3.3, 4.6], [-4.6, 3.6], [-4.9, 2.5]],
  IN: [number, number][] = [[-4.9, 2.5], [-3.7, 3.1], [-2.3, 2.7]],
  HOLLOW: [number, number][] = [[-2.3, 2.7], [-1.2, 1.3], [-1, -0.2]],
  FOOT: [number, number][] = [[-1, -0.2], [-1.9, -2.2], [-4, -5]];
const WIDE = 34,
  N = 30;
/** lower towards both ends, and never quite the same twice */
const tall = (x: number) => (1 - Math.abs((2 * x) / WIDE) ** 3 * 0.55) * (1 + Math.sin(x * 0.62) * 0.07 + Math.sin(x * 1.7 + 1) * 0.035);
const spot = ([z, y]: [number, number], x: number, dy = 0): [number, number, number] => [x, -5 + (y + 5 + dy) * tall(x), z + Math.sin(x * 0.5) * 0.5 + Math.abs(x) * 0.09];
function strip(row: [number, number][], col: string) {
  const p: number[] = [];
  for (let i = 0; i < N; i++)
    for (let j = 0; j < row.length - 1; j++) {
      const a = mix(-WIDE / 2, WIDE / 2, i / N),
        b = mix(-WIDE / 2, WIDE / 2, (i + 1) / N),
        q = [spot(row[j], a), spot(row[j], b), spot(row[j + 1], a), spot(row[j + 1], b)];
      p.push(...q[0], ...q[1], ...q[2], ...q[2], ...q[1], ...q[3]);
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return part(g, col);
}
export function makeSwell(S: T.Scene) {
  const foam = Array.from({ length: 46 }, (_, i) => {
      const x = (i / 45 - 0.5) * WIDE * 0.98,
        [a, b, c] = spot(LIP[i % 3 ? 3 : 2], x, i % 3 ? 0 : 0.2),
        r = 0.62 + ((i * 7) % 5) * 0.13;
      return part(ball(r, 9), '#fff8ef', at(a, b, c, 1.25, 0.85, 1, 0, i));
    }),
    spray = Array.from({ length: 24 }, (_, i) => {
      const x = (i / 23 - 0.5) * WIDE,
        [a, b, c] = spot([-3.4 - (i % 3) * 0.5, -3.2], x);
      return part(ball(1 + (i % 4) * 0.25, 9), i % 2 ? '#fff8ef' : '#d9f1f0', at(a, b, c, 1.3, 0.7, 1, 0, i));
    }),
    // a line of light carved into its back
    seam = (z: number, y: number): [number, number][] => [[z + 0.24, y - 0.12], [z, y + 0.2], [z - 0.3, y + 0.1]],
    o = mesh(
      S,
      join([
        strip(BACK.slice(0, 3), '#0a6f98'), strip(BACK.slice(2, 5), '#128fb4'), strip(BACK.slice(4), '#25b4cb'), strip(LIP, '#7fdcdc'),
        strip(IN, '#4cc6d2'), strip(HOLLOW, '#0f87ad'), strip(FOOT, '#0a6088'), strip(seam(5.2, 0.95), '#bdf0ea'), strip(seam(1, 4.32), '#bdf0ea'), ...foam, ...spray,
      ]),
      clay({ side: T.DoubleSide }),
      false,
    );
  o.visible = false;
  return o;
}
