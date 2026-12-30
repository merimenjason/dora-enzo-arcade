// The Road Has Teeth: the eight who race you. Each is a carved animal in a car made of what lay about on the bench, with an outline
// of its own, a head that finds you, and one thing that moves. Shapes and motion only: nothing here knows a rule.
import * as THREE from 'three/webgpu';
import { grp, mesh, type Kit } from './teeth-figures.js';
import { at, ball, both, box, carve, cone, cyl, join, loft, ringG, sawn, turned, type Paint } from './teeth-wood.js';
import { BONE, DARK, DOT, OAK, PALE, PI, TIN, eyes, four, wheelsOf, type Maker, type RivalFig } from './teeth-cast-kit.js';
import { HEAVY } from './teeth-cast-heavy.js';
import type { Who } from './teeth-world.js';

export type { RivalFig };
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
  ...HEAVY,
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
