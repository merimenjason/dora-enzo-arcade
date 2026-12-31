// A Nice Quiet Hill: the presents of the evening as small models, for their cards.
import * as T from 'three/webgpu';
import { PI, at, ball, box, cyl, join, lump, part, torus, turned } from './hill-kit.js';
import type { Houses } from './hill-houses.js';

type G = T.BufferGeometry;
const WOOD = '#8a4b20',
  DARK = '#4a2310',
  YOLK = '#ffb81c',
  RED = '#d9261a',
  BLUE = '#1c55b8',
  TURQ = '#0fa3a6',
  CREAM = '#fff0d2';
const pillow = (x: number, y: number, z: number, s: number, c: string, d: string, rz = 0) => [
  part(ball(1, 20), c, at(x, y, z, 1.5 * s, 0.5 * s, 1.05 * s, 0, 0.3, rz)),
  ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => part(ball(0.2, 8), d, at(x + a * 1.22 * s * Math.cos(rz), y + a * 1.22 * s * Math.sin(rz), z + b * 0.72 * s, s))),
  part(torus(1.02, 0.07, 6, 30), d, at(x, y, z, 1.48 * s, 1.04 * s, 0.6 * s, PI / 2, 0, 0.3)),
];
const feather = (x: number, y: number, r: number) => [part(ball(0.42, 10), '#ffffff', at(x, y, 0.9, 1, 0.3, 0.12, 0, 0, r)), part(cyl(0.02, 0.03, 1.1, 4), YOLK, at(x, y, 0.94, 1, 1, 1, 0, 0, r + PI / 2))];
const boot = (x: number, z: number, ry: number) => {
  const m = at(x, 0, z, 1, 1, 1, 0, ry);
  return [
    part(box(0.95, 0.24, 2.5), YOLK, at(0, 0.62, 0.15)),
    part(ball(0.62, 16), RED, at(0, 1.05, 0.75, 0.85, 0.72, 1.15)),
    part(cyl(0.6, 0.55, 1.5, 16), RED, at(0, 1.6, -0.35)),
    part(torus(0.58, 0.15, 8, 20), CREAM, at(0, 2.35, -0.35, 1, 1, 1, PI / 2)),
    ...[0.2, 0.55, 0.9].map((k) => part(cyl(0.05, 0.05, 0.85, 6), CREAM, at(0, 1.3 + k * 0.75, 0.3 - k * 0.2, 1, 1, 1, 0, 0, PI / 2))),
    ...[-0.75, 1.0].flatMap((w) => [-0.42, 0.42].flatMap((s) => [part(cyl(0.36, 0.36, 0.24, 16), BLUE, at(s, 0.36, w, 1, 1, 1, 0, 0, PI / 2)), part(cyl(0.14, 0.14, 0.3, 10), YOLK, at(s, 0.36, w, 1, 1, 1, 0, 0, PI / 2))])),
  ].map((g) => g.applyMatrix4(m));
};
const lantern = (x: number, y: number) => [part(cyl(0.6, 0.48, 1.05, 8), '#ffd45a', at(x, y, 0), 0.12), part(cyl(0.12, 0.72, 0.42, 8), DARK, at(x, y + 0.72, 0)), part(cyl(0.55, 0.62, 0.2, 8), DARK, at(x, y - 0.6, 0)), part(torus(0.2, 0.06, 6, 14), DARK, at(x, y + 1.05, 0)), ...[0, 1, 2, 3].map((i) => part(box(0.07, 1.05, 0.07), DARK, at(x + Math.sin(i * 1.57 + 0.78) * 0.56, y, Math.cos(i * 1.57 + 0.78) * 0.56)))];
/** by the name of the present: what stands there, and how high the middle of it is */
export function gifts(H: Houses): Record<string, G> {
  const home = (k: number, x: number, y: number, z: number, s: number, ry = 0, rz = 0) => H.tops[k].clone().applyMatrix4(at(x, y, z, s, s, s, 0, ry, rz));
  return {
    // a house that comes down on pillows
    sneeze: join([...pillow(-0.5, 0.55, 0.3, 1.15, '#fff6e6', TURQ), ...pillow(1.3, 0.5, -0.3, 1, '#ff9d86', YOLK, 0.12), home(1, 0.3, 1.5, 0, 0.95, 0, 0.14), ...feather(-3, 2.3, 0.5), ...feather(3.2, 1.7, -0.6), ...feather(-2.6, 0.9, -0.3), ...feather(2.9, 3, 0.2)]),
    // a long rope with flags from roof to roof
    rope: join([
      home(0, -4.1, 0, 0, 0.9), home(2, 0, 0, -0.6, 0.86), home(3, 4.2, 0, 0, 0.8),
      ...Array.from({ length: 17 }, (_, i) => {
        const u = i / 16,
          x = -4.1 + u * 8.3,
          sag = (k: number) => 2.9 - Math.abs(Math.sin(k * 2 * PI)) * 0.75,
          y = sag(u),
          dy = i % 8 ? sag(u + 0.02) - sag(u - 0.02) : 0,
          slope = Math.atan2(dy, 0.04 * 8.3);
        return [part(cyl(0.05, 0.05, 0.6 / Math.cos(slope), 5), DARK, at(x, y, 1.3, 1, 1, 1, 0, 0, PI / 2 + slope)), part(cyl(0, 0.24, 0.5, 3), [RED, YOLK, BLUE, '#3c9a2a'][i % 4], at(x, y - 0.28, 1.3, 1, 1, 0.3, PI))];
      }).flat(),
    ]),
    enzo: join([...boot(-1.35, 0.1, 1.15), ...boot(1.35, 0.3, 1.0)]),
    // a pot that shakes itself out
    pepper: join([
      ...[part(cyl(1.0, 1.25, 2.5, 18), CREAM), part(cyl(1.12, 1.17, 0.5, 18), RED, at(0, 0.35, 0)), ...Array.from({ length: 12 }, (_, i) => part(cyl(0, 0.2, 0.4, 4), YOLK, at(Math.sin(i * 0.5236) * 1.13, 0.35, Math.cos(i * 0.5236) * 1.13, 1, 1, 0.5, 0, i * 0.5236))), part(ball(1.02, 18), BLUE, at(0, 1.25, 0, 1, 0.75, 1)), part(torus(1.02, 0.12, 8, 24), YOLK, at(0, 1.25, 0, 1, 1, 1, PI / 2)), ...[0, 1, 2, 3, 4].map((i) => part(ball(0.12, 6), DARK, at(Math.sin(i * 1.2566) * 0.45, 1.93, Math.cos(i * 1.2566) * 0.45)))].map((g) => g.applyMatrix4(at(-0.6, 2.5, 0, 1, 1, 1, 0.2, 0, -2.05))),
      ...Array.from({ length: 16 }, (_, i) => part(lump(0.13 + (i % 3) * 0.05, 1), i % 4 ? DARK : RED, at(1.4 + ((i * 7) % 9) * 0.22, 0.15 + ((i * 5) % 8) * 0.24, ((i * 3) % 5) * 0.2 - 0.4))),
    ]),
    // a broom, a bucket and what is left of a puddle
    broom: join([
      ...[part(cyl(0.1, 0.1, 4, 8), WOOD, at(0, 2.4, 0)), part(cyl(0.3, 0.42, 0.5, 12), RED, at(0, 0.75, 0)), part(cyl(0.42, 1.05, 1.1, 14), YOLK, at(0, 0.05, 0, 1, 1, 0.6)), ...[-2, -1, 0, 1, 2].map((i) => part(box(0.06, 0.95, 0.06), WOOD, at(i * 0.27, -0.05, 0.52, 1, 1, 1, 0.12, 0, i * 0.16)))].map((g) => g.applyMatrix4(at(-0.4, 0.5, 0.2, 1, 1, 1, 0, 0, -0.42))),
      part(turned([[0, 0], [0.85, 0], [1.1, 1.5]], 20), TURQ, at(-2.5, 0, 0)), part(torus(1.1, 0.1, 6, 24), YOLK, at(-2.5, 1.5, 0, 1, 1, 1, PI / 2)), part(cyl(1.02, 1.02, 0.05, 20), '#58c8ec', at(-2.5, 1.32, 0)), part(torus(1.05, 0.06, 6, 20, PI), DARK, at(-2.5, 1.5, 0)),
      part(cyl(1.5, 1.6, 0.08, 24), '#2f7be8', at(-1.6, 0.04, 1.2, 1.5, 1, 0.6)),
    ]),
    // one floor more
    floor: join([H.storeys[5].clone().applyMatrix4(at(-0.4, 0, 0, 1.05)), home(5, -0.4, 2.0, 0, 0.98, 0, 0.1), part(box(0.24, 2.7, 0.24), WOOD, at(2.1, 1.35, 0.5, 1, 1, 1, 0, 0, 0.16)), part(box(0.24, 2.7, 0.24), WOOD, at(3.0, 1.35, 0.5, 1, 1, 1, 0, 0, 0.16)), ...[0.5, 1.1, 1.7, 2.3].map((y) => part(box(1.0, 0.14, 0.14), YOLK, at(2.65 - y * 0.16, y, 0.5))), part(cyl(0.12, 0.12, 1.5, 8), WOOD, at(-2.9, 0.75, 0.6, 1, 1, 1, 0, 0, 0.2)), part(box(1.0, 0.5, 0.5), '#5a6b8c', at(-3.05, 1.55, 0.6, 1, 1, 1, 0, 0, 0.2))]),
    lamp: join([
      ...lantern(1.6, 1.0), ...lantern(3.2, 1.0),
      part(turned([[0, 0], [1.2, 0], [1.25, 0.9], [0.5, 1.5], [0.34, 2.0]], 22), RED, at(-1.6, 0, 0)), part(torus(1.24, 0.08, 6, 26), YOLK, at(-1.6, 0.55, 0, 1, 1, 1, PI / 2)), part(cyl(0.1, 0.24, 2.2, 10), YOLK, at(-0.3, 1.5, 0, 1, 1, 1, 0, 0, -0.95)), part(torus(0.62, 0.11, 8, 20, PI), DARK, at(-2.55, 0.95, 0, 1, 1, 1, 0, 0, PI / 2)), part(ball(0.3, 10), YOLK, at(-1.6, 2.1, 0)), part(ball(0.18, 10), YOLK, at(0.75, 1.75, 0, 1, 1.4, 1), 0.12),
    ]),
  };
}
