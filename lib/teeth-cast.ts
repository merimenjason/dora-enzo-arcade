// The Road Has Teeth: the eight who race you. Each is a carved animal in a car made of what lay about on the bench, with an outline
// of its own, a head that finds you, and one thing that moves. Shapes and motion only: nothing here knows a rule.
import * as THREE from 'three/webgpu';
import { grp, mesh, wheelG, type Kit } from './teeth-figures.js';
import { at, ball, both, box, carve, cone, cyl, join, loft, ringG, sawn, turned, type Geo, type Paint } from './teeth-wood.js';
import type { Who } from './teeth-world.js';

const PI = Math.PI,
  OAK: Paint = { c: '#c99a63', k: 'wood' },
  PALE: Paint = { c: '#e3c795', k: 'wood' },
  TIN: Paint = { c: '#8e98a6', k: 'tin' },
  DARK: Paint = { c: '#26262e', k: 'plain', old: 0.1 },
  BONE = '#ecdfc0',
  DOT = '#f4e6c4';
export interface RivalFig {
  root: THREE.Group;
  hull: THREE.Group;
  wheels: { s: THREE.Group; m: THREE.Mesh }[];
  head: THREE.Group;
  tick: (o: { t: number; fan: number; knocked: number; near: number; mood: number }) => void;
  lamp?: THREE.PointLight;
}
type Tick = RivalFig['tick'];
/** two glass eyes: dark, with a brown ring and a spark in each */
const eyes = (x: number, y: number, z: number, r: number, turn = 0.5, lid?: string): Geo[] =>
  both((k) => {
    const ox = Math.sin(turn) * k,
      oz = -Math.cos(turn);
    return [
      carve(ball(r, 12), { c: '#7a3f20', old: 0 }, at(k * x, y, z), true),
      carve(ball(r * 0.72, 10), { c: '#15131a', old: 0 }, at(k * x + ox * r * 0.42, y, z + oz * r * 0.42), true),
      carve(ball(r * 0.24, 6), { c: '#ffffff', old: 0 }, at(k * x + ox * r * 0.95 - r * 0.15, y + r * 0.42, z + oz * r * 0.92), true),
      carve(
        ringG(r * 1.02, r * 0.2, PI * 2, 14),
        { c: lid ?? DOT, old: 0.1 },
        at(k * x - ox * r * 0.1, y, z - oz * r * 0.1, 1, 1, 1, 0, PI - k * turn),
      ),
    ];
  });

interface Made {
  head: THREE.Group;
  wheels: RivalFig['wheels'];
  tick: Tick;
  lamp?: THREE.PointLight;
}
type Maker = (o: { root: THREE.Group; hull: THREE.Group; kit: Kit; glow: THREE.Material }) => Made;
const wheelsOf = (root: THREE.Group, kit: Kit, list: number[][], w: number, face?: Paint) =>
    list.map(([x, y, z, r]) => {
      const s = grp(root, x, y, z);
      return { s, m: mesh(s, wheelG(r, w, face), kit.car) };
    }),
  four = (w: number, z: number, a = 0.42, b = 0.5) => [
    [-w, a, -z, a],
    [w, a, -z, a],
    [-w - 0.02, b, z, b],
    [w + 0.02, b, z, b],
  ];

const CAST: Record<Who, Maker> = {
  // a snail on a ruler, with a cotton reel for a shell and matches for rockets
  slipper({ root, hull, kit }) {
    const SKIN: Paint = { c: '#d9bf9c', d: '#8fb0ad', e: '#a9553f', k: 'fur', s: 0.14, old: 0.15 };
    mesh(
      hull,
      join([
        carve(box(1.5, 0.16, 4.3), { c: '#d9b56c', k: 'ruler' }, at(0, 0.42, 0)),
        carve(
          loft([
            [-1.9, 0.72, 0.3, 0.16],
            [-1.5, 0.78, 0.5, 0.28],
            [-0.6, 0.76, 0.56, 0.28],
            [0.9, 0.7, 0.5, 0.22],
            [2.0, 0.58, 0.1, 0.06],
          ]),
          SKIN,
        ),
        ...both((k) => [
          carve(box(0.16, 0.16, 1.9), PALE, at(k * 0.92, 0.85, 0.7)),
          carve(ball(0.19, 8), { c: '#a4352b', old: 0.1 }, at(k * 0.92, 0.85, 1.72, 1, 1, 1.25)),
          carve(ringG(0.16, 0.03, PI * 2, 10), DARK, at(k * 0.92, 0.85, 0.2)),
        ]),
      ]),
      kit.soft,
    );
    const shell = grp(hull, 0, 1.62, 0.5);
    mesh(
      shell,
      join([
        carve(cyl(0.78, 0.78, 1.05, 20), { c: '#e6d9b9', k: 'thread' }, at(0, 0, 0, 1, 1, 1, 0, 0, PI / 2)),
        ...both((k) => [
          carve(cyl(1.08, 1.08, 0.2, 20), { c: '#a24a38', d: DOT, k: 'line', s: 0.2 }, at(k * 0.62, 0, 0, 1, 1, 1, 0, 0, PI / 2)),
          carve(cyl(0.96, 0.96, 0.05, 20), { c: '#b0743f', k: 'wood' }, at(k * 0.74, 0, 0, 1, 1, 1, 0, 0, PI / 2)),
          carve(cyl(0.26, 0.26, 0.06, 12), DARK, at(k * 0.76, 0, 0, 1, 1, 1, 0, 0, PI / 2)),
          ...[0, 1, 2, 3, 4].map((i) =>
            carve(
              cyl(0.1, 0.1, 0.06, 8),
              DARK,
              at(k * 0.76, Math.sin(i * 1.257) * 0.62, Math.cos(i * 1.257) * 0.62, 1, 1, 1, 0, 0, PI / 2),
            ),
          ),
        ]),
      ]),
      kit.car,
    );
    const head = grp(hull, 0, 1.35, -1.6);
    mesh(
      head,
      join([
        carve(
          loft([
            [-0.45, 0.02, 0.2, 0.18],
            [-0.25, 0.06, 0.38, 0.34],
            [0.1, 0.02, 0.4, 0.38],
            [0.35, -0.4, 0.36, 0.34],
            [0.4, -0.7, 0.36, 0.2],
          ]),
          SKIN,
        ),
        carve(ringG(0.2, 0.025, PI * 0.8, 10), { c: '#6b3b2a', old: 0 }, at(0, -0.02, -0.43, 1, 0.7, 1, 0, 0, PI * 1.1)),
      ]),
      kit.soft,
    );
    const stalks = [-1, 1].map((k) => {
      const s = grp(head, k * 0.19, 0.28, -0.08);
      mesh(
        s,
        join([
          carve(cyl(0.07, 0.11, 0.72, 8), SKIN, at(0, 0.36, 0)),
          carve(ball(0.23, 12), { c: BONE, old: 0.05 }, at(0, 0.86, 0)),
          carve(ball(0.15, 10), { c: '#7a3020', old: 0 }, at(0, 0.88, -0.12), true),
          carve(ball(0.1, 8), { c: '#15131a', old: 0 }, at(0, 0.89, -0.19), true),
          carve(ball(0.035, 6), { c: '#ffffff', old: 0 }, at(0.03, 0.94, -0.275), true),
        ]),
        kit.car,
      );
      return s;
    });
    return {
      head,
      wheels: wheelsOf(root, kit, four(0.95, 1.35), 0.3, { c: '#4fa08c', d: DOT, k: 'button', s: 0.12 }),
      tick(o) {
        stalks.forEach((s, i) =>
          s.rotation.set(0.25 + Math.sin(o.t * 7 + i) * 0.12 + o.near * 0.5, 0, (i ? -1 : 1) * (0.22 + 0.1 * Math.sin(o.t * 5))),
        );
        shell.rotation.x = Math.sin(o.t * 9) * 0.05 - o.knocked * 0.6;
      },
    };
  },
  // a peacock in a sardine tin, lid rolled back, with a tail of painted sticks
  fandango({ root, hull, kit }) {
    const BLUE: Paint = { c: '#2f7f82', d: DOT, e: '#a9553f', k: 'dots', s: 0.15, old: 0.15 };
    mesh(
      hull,
      join([
        carve(
          loft(
            [
              [-2.2, 0.72, 0.5, 0.28, 3],
              [-1.9, 0.74, 0.85, 0.34, 6],
              [1.8, 0.74, 0.85, 0.34, 6],
              [2.1, 0.72, 0.5, 0.28, 3],
            ],
            18,
          ),
          { c: '#93a0b0', k: 'tin', d: '#b9472f', s: 0.24 },
        ),
        carve(ringG(0.9, 0.05, PI * 2, 20), { c: '#c08a4a', k: 'tin' }, at(0, 1.08, 0, 0.94, 2.2, 1, PI / 2)),
        // the lid, rolled up on its key
        carve(cyl(0.3, 0.3, 1.55, 14), { c: '#c7ced8', k: 'tin' }, at(0, 1.28, -1.72, 1, 1, 1, 0, 0, PI / 2)),
        carve(cyl(0.05, 0.05, 2.3, 8), { c: '#c08a4a', k: 'tin' }, at(0, 1.28, -1.72, 1, 1, 1, 0, 0, PI / 2)),
        carve(ringG(0.2, 0.05, PI * 2, 12), { c: '#c08a4a', k: 'tin' }, at(1.32, 1.28, -1.72, 1, 1, 1, 0, 0, 0)),
      ]),
      kit.tin,
    );
    const bird = grp(hull, 0, 1.05, -0.3);
    mesh(
      bird,
      join([
        carve(
          loft([
            [-0.62, 0.42, 0.24, 0.24],
            [-0.3, 0.38, 0.5, 0.48],
            [0.2, 0.34, 0.5, 0.44],
            [0.7, 0.3, 0.2, 0.2],
          ]),
          BLUE,
        ),
      ]),
      kit.car,
    );
    const neck = grp(bird, 0, 0.62, -0.36);
    mesh(neck, carve(cyl(0.15, 0.27, 0.95, 10), BLUE, at(0, 0.42, 0)), kit.car);
    const head = grp(neck, 0, 1.0, 0);
    mesh(
      head,
      join([
        carve(
          loft([
            [-0.36, -0.02, 0.12, 0.11],
            [-0.2, 0.04, 0.28, 0.25],
            [0.08, 0.06, 0.32, 0.3],
            [0.34, 0.03, 0.16, 0.18],
          ]),
          BLUE,
        ),
        carve(cone(0.12, 0.5, 8), PALE, at(0, -0.04, -0.55, 1, 0.8, 1, -PI / 2)),
        ...eyes(0.24, 0.1, -0.14, 0.11, 0.9),
        // three brushes for a crown
        ...[-1, 0, 1].flatMap((k) => [
          carve(cyl(0.035, 0.03, 0.42, 6), TIN, at(k * 0.17, 0.5, 0.08, 1, 1, 1, 0.25, 0, -k * 0.4)),
          carve(
            ball(0.085, 8),
            { c: ['#a9553f', '#ead9b0', '#3f6fae'][k + 1], old: 0 },
            at(k * 0.29, 0.78, 0.15, 1, 2.0, 1, 0.25, 0, -k * 0.4),
          ),
        ]),
      ]),
      kit.car,
    );
    const fan = grp(hull, 0, 1.0, 1.1),
      blades: THREE.Group[] = [],
      TINT = ['#2f7f82', '#3f6fae'];
    for (let i = 0; i < 9; i++) {
      const b = grp(fan),
        c = TINT[i % 2];
      mesh(
        b,
        join([
          carve(box(0.3, 2.5, 0.07), { c, d: DOT, e: '#e7d58c', k: 'dots', s: 0.15 }, at(0, 1.45, 0)),
          carve(cyl(0.52, 0.52, 0.08, 16), { c, d: DOT, k: 'line', s: 0.13 }, at(0, 2.95, 0, 1, 1, 1.15, PI / 2)),
          carve(cyl(0.38, 0.38, 0.1, 14), { c: BONE, old: 0.1 }, at(0, 2.95, 0, 1, 1, 1.15, PI / 2)),
          carve(cyl(0.25, 0.25, 0.12, 12), { c: '#9c3a2c', old: 0.05 }, at(0, 2.9, 0, 1, 1, 1.15, PI / 2)),
          carve(cyl(0.12, 0.12, 0.14, 10), { c: '#182f4a', old: 0 }, at(0, 2.88, 0, 1, 1, 1.15, PI / 2)),
          ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((q) =>
            carve(ball(0.045, 6), DOT, at(Math.cos((q / 12) * PI * 2) * 0.45, 2.95 + Math.sin((q / 12) * PI * 2) * 0.52, 0.05)),
          ),
        ]),
        kit.car,
      );
      blades.push(b);
    }
    return {
      head,
      wheels: wheelsOf(root, kit, four(1, 1.45), 0.36, { c: '#3f6fae', d: DOT, e: '#e7d58c', k: 'dots', s: 0.12 }),
      tick(o) {
        blades.forEach((b, i) => {
          const q = (i - 4) / 4;
          b.rotation.set(0.25 + (1 - o.fan) * 0.95, 0, -q * 1.35 * o.fan + Math.sin(o.t * (o.fan > 0.7 ? 7 : 22) + i) * 0.04);
          b.scale.setScalar(0.72 + 0.35 * o.fan);
        });
        neck.rotation.set(o.fan > 0.7 ? -0.1 + Math.sin(o.t * 6) * 0.14 : 0.35, 0, Math.sin(o.t * (o.fan > 0.7 ? 3 : 15)) * 0.12);
      },
    };
  },
  // a wren on a clothes peg, with a weather vane that is always wrong
  nib({ root, hull, kit }) {
    const BROWN: Paint = { c: '#8a4a30', d: DOT, k: 'dots', s: 0.12, old: 0.12 },
      PEG: Paint = { c: '#dcb77f', k: 'wood' };
    mesh(
      hull,
      join([
        // the two legs of the peg, pinched at the spring, open at the back
        ...both((k) => [
          carve(
            loft(
              [
                [-1.9, 0.52, 0.12, 0.2, 4, k * 0.14],
                [-1.4, 0.54, 0.17, 0.24, 6, k * 0.2],
                [0.1, 0.54, 0.19, 0.25, 6, k * 0.22],
                [1.8, 0.54, 0.15, 0.22, 6, k * 0.62],
              ],
              8,
            ),
            PEG,
          ),
          carve(box(0.05, 0.08, 1.1), TIN, at(k * 0.36, 0.72, 0.3, 1, 1, 1, 0, k * 0.2)),
        ]),
        ...[-2, -1, 0, 1, 2].map((i) => carve(ringG(0.2, 0.045, PI * 2, 12), TIN, at(i * 0.09, 0.56, -0.15, 1, 1, 1, 0, PI / 2))),
        carve(
          loft([
            [-0.5, 1.12, 0.14, 0.16],
            [-0.3, 1.1, 0.36, 0.36],
            [0.05, 1.1, 0.42, 0.4],
            [0.42, 1.16, 0.18, 0.2],
          ]),
          BROWN,
        ),
        carve(ball(0.34, 10), { c: BONE, k: 'fur', old: 0.1 }, at(0, 1.02, -0.24, 0.95, 0.95, 0.9)),
        // the tail, straight up, as a wren's is
        ...[-1, 0, 1].map((k) => carve(box(0.14, 0.8, 0.05), BROWN, at(k * 0.1, 1.55, 0.55, 1, 1, 1, 0.35, 0, -k * 0.16))),
      ]),
      kit.soft,
    );
    const head = grp(hull, 0, 1.62, -0.32);
    mesh(
      head,
      join([
        carve(
          loft([
            [-0.34, -0.02, 0.08, 0.08],
            [-0.22, 0.02, 0.26, 0.24],
            [0.04, 0.05, 0.36, 0.33],
            [0.3, 0.0, 0.2, 0.2],
          ]),
          BROWN,
        ),
        ...both((k) => [carve(ball(0.13, 8), { c: BONE, old: 0 }, at(k * 0.23, 0.17, -0.04, 0.6, 0.35, 1.7, 0.2))]),
        carve(cone(0.06, 0.42, 6), DARK, at(0, 0.0, -0.52, 1, 1, 1, -PI / 2)),
        ...eyes(0.24, 0.07, -0.16, 0.1, 0.8),
      ]),
      kit.car,
    );
    const vane = grp(hull, 0, 1.2, 1.35);
    mesh(
      vane,
      join([
        carve(cyl(0.035, 0.035, 2.0, 6), TIN, at(0, 0.4, 0)),
        carve(box(0.05, 0.09, 1.5), PALE, at(0, 1.4, 0)),
        carve(
          sawn(
            [
              [0, 0],
              [0.5, 0.32],
              [0.42, 0],
              [0.5, -0.32],
            ],
            0.05,
            1,
          ),
          { c: '#a24a38', d: DOT, k: 'line', s: 0.1 },
          at(0, 1.4, 0.55, 1, 1, 1, 0, -PI / 2),
        ),
        carve(cone(0.16, 0.42, 4), { c: '#a24a38' }, at(0, 1.4, -0.92, 0.4, 1, 1, -PI / 2)),
      ]),
      kit.car,
    );
    const wings = [-1, 1].map((k) => {
      const w = grp(hull, k * 0.38, 1.2, 0);
      mesh(
        w,
        carve(
          sawn(
            [
              [0, -0.2],
              [0.55, -0.3],
              [0.85, 0.05],
              [0.4, 0.28],
              [0, 0.2],
            ],
            0.06,
            6,
          ),
          BROWN,
          at(0, 0, 0.05, k, 1, 1, PI / 2),
        ),
        kit.soft,
      );
      return w;
    });
    return {
      head,
      wheels: wheelsOf(
        root,
        kit,
        [
          [-0.62, 0.36, -1.2, 0.36],
          [0.62, 0.36, -1.2, 0.36],
          [-0.95, 0.42, 1.3, 0.42],
          [0.95, 0.42, 1.3, 0.42],
        ],
        0.2,
        { c: '#ead9b0', d: '#a24a38', k: 'button', s: 0.1 },
      ),
      tick(o) {
        vane.rotation.y = Math.sin(o.t * 3.1) * 2 + o.t * o.knocked * 20;
        wings.forEach((w, i) => {
          w.rotation.z = (i ? 1 : -1) * Math.sin(o.t * 40) * (0.3 + o.knocked);
        });
        head.rotation.z = Math.round(Math.sin(o.t * 2.3) * 2) * 0.22;
      },
    };
  },
  // a magpie in a matchbox, the drawer pulled out and full of other people's things
  clatter({ root, hull, kit, glow }) {
    const BLACK: Paint = { c: '#1f2740', d: DOT, k: 'dots', s: 0.16, old: 0.1 },
      WHITE: Paint = { c: BONE, k: 'fur', old: 0.08 };
    mesh(
      hull,
      join([
        carve(box(1.9, 0.86, 2.5), { c: '#d5a83f', d: '#a4352b', e: '#23415c', k: 'line', s: 0.16, old: 0.5 }, at(0, 0.85, -0.75)),
        ...both((k) => [carve(box(0.03, 0.66, 2.2), { c: '#5b3a34', k: 'rubber' }, at(k * 0.965, 0.85, -0.75))]),
        // the drawer
        carve(box(1.74, 0.1, 1.8), PALE, at(0, 0.5, 1.2)),
        carve(box(1.74, 0.62, 0.09), PALE, at(0, 0.78, 2.08)),
        ...both((k) => [carve(box(0.08, 0.62, 1.8), PALE, at(k * 0.85, 0.78, 1.2))]),
        carve(
          loft([
            [-0.95, 1.7, 0.2, 0.2],
            [-0.65, 1.62, 0.46, 0.42],
            [-0.15, 1.56, 0.48, 0.4],
            [0.4, 1.6, 0.2, 0.18],
            [1.35, 2.0, 0.07, 0.04],
          ]),
          BLACK,
        ),
        carve(ball(0.38, 10), WHITE, at(0, 1.55, -0.72, 0.95, 0.95, 0.75)),
        ...both((k) => [carve(ball(0.3, 8), { c: '#2f5c9a', d: DOT, k: 'line', s: 0.12 }, at(k * 0.4, 1.62, -0.15, 0.35, 0.75, 1.7))]),
      ]),
      kit.car,
    );
    const heap = grp(hull, 0, 0.85, 1.25);
    mesh(
      heap,
      join([
        carve(cyl(0.34, 0.34, 0.09, 14), { c: '#b4412f', d: DOT, k: 'button', s: 0.12 }, at(-0.4, 0.3, 0.1, 1, 1, 1, 0.7, 0, 0.3)),
        carve(ringG(0.3, 0.07, PI * 2, 14), { c: '#c08a4a', k: 'tin' }, at(0.4, 0.42, 0.1, 1, 1, 1, 0.6, 0.4)),
        carve(cyl(0.28, 0.28, 0.4, 12), { c: '#4fa08c', k: 'thread' }, at(0.1, 0.25, -0.45, 1, 1, 1, 0.4, 0, 0.5)),
        // a spoon and a key
        carve(cyl(0.04, 0.04, 1.2, 6), TIN, at(0.55, 0.75, -0.25, 1, 1, 1, 0.1, 0, -0.35)),
        carve(ball(0.17, 10), TIN, at(0.78, 1.38, -0.32, 1, 1.35, 0.35)),
        carve(cyl(0.035, 0.035, 0.9, 6), { c: '#c08a4a', k: 'tin' }, at(-0.35, 0.75, 0.35, 1, 1, 1, -0.2, 0, 0.45)),
        carve(ringG(0.15, 0.045, PI * 2, 12), { c: '#c08a4a', k: 'tin' }, at(-0.56, 1.22, 0.45)),
        carve(cone(0.2, 0.4, 10), { c: '#3f6fae', d: DOT, k: 'line', s: 0.1 }, at(-0.1, 0.5, 0.45, 1, 1, 1, 0.5)),
      ]),
      kit.tin,
    );
    const loot = mesh(
      heap,
      join(
        [0, 1, 2, 3, 4, 5].map((i) =>
          cyl(0.2, 0.2, 0.06, 12)
            .toNonIndexed()
            .applyMatrix4(at(Math.sin(i * 2.4) * 0.5, 0.2 + i * 0.07, Math.cos(i * 2.4) * 0.45, 1, 1, 1, i, 0, i)),
        ),
      ),
      glow,
    );
    loot.castShadow = false;
    const head = grp(hull, 0, 2.18, -0.98);
    mesh(
      head,
      join([
        carve(
          loft([
            [-0.4, -0.05, 0.12, 0.12],
            [-0.22, 0.02, 0.3, 0.27],
            [0.08, 0.05, 0.36, 0.33],
            [0.36, -0.06, 0.24, 0.26],
          ]),
          BLACK,
        ),
        ...both((k) => [carve(ball(0.16, 8), WHITE, at(k * 0.24, -0.1, -0.08, 0.7, 0.7, 1.2))]),
        carve(cone(0.12, 0.66, 7), DARK, at(0, -0.05, -0.68, 1, 0.8, 1, -PI / 2)),
        carve(ringG(0.17, 0.06, PI * 2, 12), { c: '#c08a4a', k: 'tin' }, at(0, -0.26, -0.86, 1, 1, 1, 0, 0.4)),
        ...eyes(0.25, 0.12, -0.15, 0.1, 0.8),
      ]),
      kit.car,
    );
    return {
      head,
      wheels: wheelsOf(root, kit, four(1.02, 1.4), 0.34, { c: '#d5a83f', d: '#a4352b', k: 'dots', s: 0.12 }),
      tick(o) {
        heap.rotation.set(Math.sin(o.t * 13) * 0.05, 0, Math.sin(o.t * 11) * 0.06);
        heap.position.y = 0.85 + Math.abs(Math.sin(o.t * 14)) * 0.08 + o.knocked * 0.6;
        head.rotation.x = Math.max(0, Math.sin(o.t * 6)) * 0.3;
      },
    };
  },
  // a moth on a bobbin, with a light at the end of a match
  wick({ root, hull, kit, glow }) {
    const PLUSH: Paint = { c: '#dccaa6', k: 'fur', d: '#b98a7a', s: 0.13, old: 0.1 };
    mesh(
      hull,
      join([
        // the bobbin lies along the road, wound with blue
        carve(cyl(0.46, 0.46, 2.5, 16), { c: '#46689a', k: 'thread' }, at(0, 0.66, 0.05, 1, 1, 1, PI / 2)),
        ...[-1.35, 1.45].flatMap((z) => [
          carve(cyl(0.74, 0.74, 0.24, 18), { c: '#b0743f', d: DOT, k: 'line', s: 0.16 }, at(0, 0.72, z, 1, 1, 1, PI / 2)),
          carve(cyl(0.2, 0.2, 0.3, 10), DARK, at(0, 0.72, z, 1, 1, 1, PI / 2)),
        ]),
        carve(
          loft([
            [-0.5, 1.45, 0.24, 0.26],
            [-0.25, 1.4, 0.44, 0.44],
            [0.2, 1.32, 0.44, 0.4],
            [0.9, 1.2, 0.26, 0.24],
            [1.3, 1.15, 0.08, 0.08],
          ]),
          PLUSH,
        ),
        carve(box(0.12, 0.12, 2.9), PALE, at(0, 1.75, -2.15, 1, 1, 1, 0.62)),
      ]),
      kit.soft,
    );
    const head = grp(hull, 0, 1.98, -0.42);
    mesh(
      head,
      join([
        carve(
          loft([
            [-0.32, -0.02, 0.16, 0.14],
            [-0.18, 0.02, 0.33, 0.29],
            [0.08, 0.04, 0.38, 0.35],
            [0.32, 0, 0.18, 0.2],
          ]),
          PLUSH,
        ),
        ...eyes(0.24, 0.06, -0.14, 0.15, 0.7, '#b98a7a'),
        // feathers for antennae
        ...both((k) => [
          carve(cyl(0.02, 0.03, 0.85, 5), OAK, at(k * 0.36, 0.62, -0.1, 1, 1, 1, -0.3, 0, -k * 0.6)),
          ...[0, 1, 2, 3, 4, 5].flatMap((i) => [
            carve(
              box(0.26 - i * 0.03, 0.035, 0.03),
              PLUSH,
              at(k * (0.24 + i * 0.075), 0.44 + i * 0.11, -0.05 - i * 0.034, 1, 1, 1, 0, 0, k * 0.25),
            ),
          ]),
        ]),
      ]),
      kit.soft,
    );
    const wings = [-1, 1].map((k) => {
      const w = grp(hull, k * 0.3, 1.55, 0.2);
      mesh(
        w,
        join([
          carve(
            sawn(
              [
                [0, -0.3],
                [0.9, -0.95],
                [2.0, -0.75],
                [1.9, 0.1],
                [1.2, 0.35],
                [0, 0.25],
              ],
              0.05,
              7,
            ),
            { c: '#d2b98c', d: '#a4543f', e: '#7fa39a', k: 'dots', s: 0.17, old: 0.1 },
            at(0, 0, 0, k, 1, 1, PI / 2),
          ),
          carve(
            sawn(
              [
                [0, 0],
                [1.3, 0.25],
                [1.35, 1.0],
                [0.6, 1.2],
                [0, 0.6],
              ],
              0.05,
              7,
            ),
            { c: '#a4543f', d: DOT, e: '#e7d58c', k: 'dots', s: 0.16, old: 0.1 },
            at(0, -0.04, 0, k, 1, 1, PI / 2),
          ),
          carve(cyl(0.34, 0.34, 0.04, 14), { c: '#26262e', old: 0.05 }, at(k * 1.35, 0.04, -0.42)),
          carve(cyl(0.2, 0.2, 0.06, 12), { c: '#e7d58c', old: 0.05 }, at(k * 1.35, 0.04, -0.42)),
        ]),
        kit.soft,
      );
      return w;
    });
    const lan = grp(hull, 0, 2.62, -3.32);
    const fl = mesh(lan, turnedFlame(), glow);
    fl.castShadow = false;
    mesh(lan, carve(ball(0.2, 8), { c: '#8c2f26', old: 0 }, at(0, -0.12, 0.05)), kit.soft);
    const lamp = new THREE.PointLight('#ffc256', 0, 60, 1.4);
    lan.add(lamp);
    return {
      head,
      lamp,
      wheels: wheelsOf(root, kit, four(0.88, 1.35, 0.42, 0.46), 0.22, { c: '#46689a', d: DOT, k: 'dots', s: 0.12 }),
      tick(o) {
        wings.forEach((w, i) => {
          w.rotation.z = (i ? 1 : -1) * (0.25 + Math.sin(o.t * (9 + o.near * 12)) * 0.42);
        });
        lan.rotation.set(Math.sin(o.t * 4) * 0.25, 0, Math.sin(o.t * 5.3) * 0.3 + o.knocked * Math.sin(o.t * 24));
        lan.scale.setScalar(1 + Math.sin(o.t * 17) * 0.06);
      },
    };
  },
  // a walrus sitting in a pot of paint
  ballast({ root, hull, kit }) {
    const HIDE: Paint = { c: '#6b7688', d: '#a9c0cc', e: '#a9553f', k: 'dots', s: 0.2, old: 0.12 };
    mesh(
      hull,
      join([
        carve(cyl(1.34, 1.34, 1.5, 22), { c: '#9aa5b3', k: 'tin', d: '#b4412f', s: 0.3 }, at(0, 1.05, 0.35)),
        carve(ringG(1.36, 0.08, PI * 2, 22), { c: '#c7ced8', k: 'tin' }, at(0, 1.8, 0.35, 1, 1, 1, PI / 2)),
        carve(ringG(1.36, 0.08, PI * 2, 22), { c: '#c7ced8', k: 'tin' }, at(0, 0.36, 0.35, 1, 1, 1, PI / 2)),
        // the handle, fallen back
        carve(ringG(1.45, 0.045, PI, 18), { c: '#c7ced8', k: 'tin' }, at(0, 1.62, 0.35, 1, 1, 1, 1.25)),
        carve(cyl(0.1, 0.1, 0.5, 8), OAK, at(0, 2.08, 1.72, 1, 1, 1, 0, 0, PI / 2)),
      ]),
      kit.tin,
    );
    mesh(
      hull,
      join([
        // paint run over the edge, and the plank it all stands on
        ...[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => {
          const a = i * 0.7 + 0.4,
            l = [0.5, 0.9, 0.35, 0.7, 1.05, 0.45, 0.8, 0.4, 0.6][i];
          return carve(
            box(0.3, l, 0.08),
            { c: '#d9c25c', old: 0 },
            at(Math.sin(a) * 1.36, 1.84 - l / 2, 0.35 + Math.cos(a) * 1.36, 1, 1, 1, 0, a),
          );
        }),
        carve(cyl(1.26, 1.26, 0.06, 20), { c: '#d9c25c', old: 0 }, at(0, 1.74, 0.35)),
        carve(box(2.2, 0.22, 4.6), OAK, at(0, 0.42, 0)),
        carve(box(2.7, 0.34, 0.4), { c: '#a24a38', d: DOT, k: 'line', s: 0.17 }, at(0, 0.6, -2.25)),
      ]),
      kit.car,
    );
    mesh(
      hull,
      join([
        carve(
          turned(
            [
              [0.95, 0],
              [1.0, 0.3],
              [0.86, 0.8],
              [0.55, 1.15],
              [0.1, 1.25],
            ],
            16,
          ),
          HIDE,
          at(0, 1.7, 0.35),
        ),
        ...both((k) => [
          carve(
            loft([
              [-0.55, 0, 0.16, 0.06],
              [-0.2, 0.02, 0.26, 0.1],
              [0.25, 0.05, 0.16, 0.12],
            ]),
            HIDE,
            at(k * 1.0, 1.95, -0.75, 1, 1, 1, 0.25, -k * 0.5),
          ),
        ]),
      ]),
      kit.soft,
    );
    const head = grp(hull, 0, 2.95, -0.1);
    mesh(
      head,
      join([
        carve(
          loft([
            [-0.5, 0.0, 0.34, 0.26],
            [-0.3, 0.06, 0.56, 0.44],
            [0.1, 0.08, 0.62, 0.52],
            [0.5, 0, 0.44, 0.44],
          ]),
          HIDE,
        ),
        ...both((k) => [
          carve(ball(0.31, 10), { c: '#c9ab84', d: '#7a4a30', k: 'fur', s: 0.09, old: 0 }, at(k * 0.2, -0.1, -0.55, 1, 0.82, 0.8)),
          carve(cone(0.1, 1.0, 8), { c: '#f1e6cb', old: 0.1 }, at(k * 0.24, -0.72, -0.62, 1, 1, 1, PI + 0.1)),
          ...[0, 1, 2].map((i) =>
            carve(cone(0.014, 0.6, 4), '#fff4dc', at(k * 0.66, -0.12 + i * 0.07, -0.68, 1, 1, 1, 0, 0, -k * (1.75 - i * 0.18))),
          ),
        ]),
        carve(ball(0.12, 8), { c: '#4b3a38', old: 0 }, at(0, 0.12, -0.72, 1.5, 0.8, 0.7)),
        ...eyes(0.36, 0.27, -0.34, 0.1, 0.6),
      ]),
      kit.soft,
    );
    return {
      head,
      wheels: wheelsOf(root, kit, four(1.2, 1.6, 0.44, 0.5), 0.44, { c: '#b0743f', d: DOT, k: 'line', s: 0.12 }),
      tick(o) {
        head.position.y = 2.95 + Math.sin(o.t * 5) * 0.04;
        hull.rotation.z = Math.sin(o.t * 2) * 0.03;
        head.rotation.x = -o.knocked * 0.3;
      },
    };
  },
  // an old ram on a carpenter's plane, with a fleece of its shavings
  thunder({ root, hull, kit }) {
    const HORN: Paint = { c: '#a8683c', d: '#7fa39a', e: DOT, k: 'dots', s: 0.13, old: 0.2 };
    mesh(
      hull,
      join([
        // the body of the plane, its round knob in front and the handle behind
        carve(
          loft(
            [
              [-2.7, 0.62, 0.95, 0.3, 8],
              [-2.4, 0.68, 1.02, 0.38, 10],
              [2.3, 0.68, 1.02, 0.38, 10],
              [2.6, 0.62, 0.95, 0.3, 8],
            ],
            12,
          ),
          { c: '#7b3d2c', d: DOT, e: '#d9b56c', k: 'line', s: 0.2, old: 0.5, worn: true },
        ),
        carve(
          turned([
            [0.2, 0],
            [0.17, 0.25],
            [0.34, 0.45],
            [0.3, 0.68],
            [0.05, 0.76],
          ]),
          OAK,
          at(0, 1.02, -2.05),
        ),
        carve(
          sawn(
            [
              [-0.3, 0],
              [0.25, 0],
              [0.42, 0.55],
              [0.75, 0.95],
              [0.25, 1.12],
              [-0.05, 0.6],
            ],
            0.24,
            7,
          ),
          OAK,
          at(0, 1.0, 1.95, 1, 1, 1, 0, -PI / 2),
        ),
      ]),
      kit.car,
    );
    mesh(
      hull,
      join([
        carve(box(1.3, 0.09, 1.9), { c: '#aab6c4', k: 'tin' }, at(0, 1.35, 1.25, 1, 1, 1, 0.85)),
        carve(box(2.9, 0.16, 0.26), { c: '#aab6c4', k: 'tin' }, at(0, 0.42, -2.75)),
      ]),
      kit.tin,
    );
    // the fleece: little shavings, rolled up
    const fleece = grp(hull, 0, 1.62, -0.15),
      WOOL: Paint = { c: '#e8d3a6', k: 'wood', worn: true };
    mesh(
      fleece,
      join([
        carve(ball(0.86, 12), WOOL, at(0, 0.1, 0.05, 1, 0.86, 1.1)),
        ...Array.from({ length: 34 }, (_, i) => {
          const y = 1 - (i / 33) * 1.25,
            a = i * 2.4,
            r = Math.sqrt(Math.max(0, 1 - y * y));
          return carve(
            ringG(0.2, 0.085, PI * 1.7, 9),
            WOOL,
            at(Math.cos(a) * r * 0.86, 0.12 + y * 0.74, 0.05 + Math.sin(a) * r * 0.95, 1, 1, 1.3, Math.sin(i) * 0.6, -a + PI / 2, i),
          );
        }),
      ]),
      kit.soft,
    );
    const head = grp(hull, 0, 2.35, -1.0);
    mesh(
      head,
      join([
        carve(
          loft([
            [-0.86, -0.3, 0.17, 0.15],
            [-0.7, -0.24, 0.25, 0.22],
            [-0.3, -0.04, 0.34, 0.33],
            [0.05, 0.06, 0.42, 0.4],
            [0.36, 0, 0.3, 0.32],
          ]),
          { c: '#dcc8a4', k: 'fur', d: '#a4543f', s: 0.13, old: 0.15 },
        ),
        carve(ball(0.09, 8), { c: '#4b3a38', old: 0 }, at(0, -0.24, -0.86, 1.4, 0.8, 0.7)),
        ...eyes(0.31, 0.1, -0.24, 0.09, 0.9),
        ...both((k) => {
          const n = 17;
          return [
            carve(ball(0.14, 8), { c: '#dcc8a4', old: 0.1 }, at(k * 0.5, -0.02, 0.0, 1.7, 0.5, 0.8, 0, 0, -k * 0.3)),
            ...Array.from({ length: n }, (_, i) => {
              const u = i / (n - 1),
                a = 1.2 - u * 5.4,
                R = 0.62 * (1 - u * 0.5);
              return carve(
                cyl(0.23 * (1 - u * 0.78), 0.23 * (1 - (u - 0.06) * 0.78), 0.3 * (1 - u * 0.35), 9),
                HORN,
                at(k * (0.42 + u * 0.55), 0.02 + R * Math.sin(a), 0.22 - R * Math.cos(a) * 0.9, 1, 1, 1, a, 0, 0),
              );
            }),
          ];
        }),
      ]),
      kit.soft,
    );
    return {
      head,
      wheels: wheelsOf(root, kit, four(1.24, 1.75, 0.46, 0.52), 0.42, { c: '#d9b56c', d: '#7b3d2c', k: 'dots', s: 0.13 }),
      tick(o) {
        fleece.scale.set(1 + Math.sin(o.t * 6) * 0.03, 1 + Math.sin(o.t * 6 + 1) * 0.05, 1);
        head.rotation.x = o.near * 0.45 + o.knocked * 0.4;
      },
    };
  },
  // a swallow in a weaver's shuttle, all line
  quicksilver({ root, hull, kit }) {
    const BLUE: Paint = { c: '#35598f', d: DOT, k: 'dots', s: 0.13, old: 0.08 };
    mesh(
      hull,
      join([
        carve(
          loft(
            [
              [-2.6, 0.62, 0.05, 0.05],
              [-2.0, 0.64, 0.24, 0.17, 1],
              [-0.9, 0.66, 0.46, 0.27, 2],
              [0.7, 0.66, 0.46, 0.27, 2],
              [1.9, 0.64, 0.24, 0.17, 1],
              [2.5, 0.62, 0.05, 0.05],
            ],
            12,
          ),
          { c: '#c58a4e', d: '#35598f', k: 'wood', s: 0.2 },
        ),
        carve(cyl(0.2, 0.2, 1.1, 12), { c: '#b4412f', k: 'thread' }, at(0, 0.92, 0.75, 1, 1, 1, PI / 2)),
        carve(
          loft([
            [-0.8, 1.14, 0.14, 0.14],
            [-0.5, 1.12, 0.3, 0.28],
            [0.0, 1.06, 0.32, 0.26],
            [0.6, 1.02, 0.14, 0.12],
          ]),
          BLUE,
        ),
        carve(ball(0.27, 10), { c: BONE, k: 'fur', old: 0.05 }, at(0, 1.0, -0.5, 0.9, 0.9, 1.1)),
        // the forked tail
        ...both((k) => [carve(cone(0.12, 2.0, 5), BLUE, at(k * 0.36, 1.15, 1.7, 1, 1, 0.35, PI / 2, 0, k * 0.24))]),
      ]),
      kit.car,
    );
    mesh(
      hull,
      join([
        carve(cone(0.16, 0.7, 10), TIN, at(0, 0.62, -2.6, 1, 1, 1, -PI / 2)),
        carve(cone(0.16, 0.6, 10), TIN, at(0, 0.62, 2.5, 1, 1, 1, PI / 2)),
      ]),
      kit.tin,
    );
    const wings = [-1, 1].map((k) => {
      const w = grp(hull, k * 0.24, 1.18, -0.25);
      mesh(
        w,
        carve(
          sawn(
            [
              [0, -0.35],
              [1.3, -0.15],
              [3.1, 1.0],
              [1.4, 0.6],
              [0, 0.4],
            ],
            0.07,
            7,
          ),
          { c: '#35598f', d: DOT, e: '#8fb7e0', k: 'dots', s: 0.17, old: 0.08 },
          at(0, 0, 0, k, 1, 1, PI / 2),
        ),
        kit.car,
      );
      return w;
    });
    const head = grp(hull, 0, 1.42, -0.95);
    mesh(
      head,
      join([
        carve(
          loft([
            [-0.32, -0.03, 0.09, 0.08],
            [-0.18, 0.02, 0.24, 0.21],
            [0.08, 0.04, 0.29, 0.26],
            [0.32, -0.04, 0.18, 0.18],
          ]),
          BLUE,
        ),
        carve(ball(0.18, 8), { c: '#a9402c', d: DOT, k: 'line', s: 0.08 }, at(0, -0.12, -0.16, 1.05, 0.75, 0.9)),
        carve(cone(0.05, 0.3, 6), DARK, at(0, -0.02, -0.44, 1, 1, 1, -PI / 2)),
        ...eyes(0.2, 0.06, -0.13, 0.08, 0.8),
      ]),
      kit.car,
    );
    return {
      head,
      wheels: wheelsOf(
        root,
        kit,
        [
          [-0.6, 0.32, -1.2, 0.32],
          [0.6, 0.32, -1.2, 0.32],
          [-0.6, 0.34, 1.3, 0.34],
          [0.6, 0.34, 1.3, 0.34],
        ],
        0.16,
        { c: '#8fb7e0', d: '#ffffff', k: 'dots', s: 0.1 },
      ),
      tick(o) {
        wings.forEach((w, i) => {
          w.rotation.z = (i ? 1 : -1) * (0.12 + Math.sin(o.t * 3) * 0.06 - o.knocked * 0.5);
        });
      },
    };
  },
};
const turnedFlame = () =>
  turned(
    [
      [0.02, -0.2],
      [0.24, 0],
      [0.27, 0.16],
      [0.15, 0.46],
      [0.01, 0.82],
    ],
    10,
  ).toNonIndexed();
export function rivalFig(scene: THREE.Object3D, who: Who, kit: Kit, glow: THREE.Material): RivalFig {
  const root = grp(scene),
    hull = grp(root);
  return { root, hull, ...CAST[who]({ root, hull, kit, glow }) };
}
