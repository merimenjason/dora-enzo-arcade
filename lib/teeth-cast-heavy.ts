// The Road Has Teeth: the last three of the eight: Ballast in a paint pot, Old Thunder on a plane, Quicksilver in a shuttle.
import { grp, mesh } from './teeth-figures.js';
import { at, ball, both, box, carve, cone, cyl, join, loft, ringG, sawn, turned, type Paint } from './teeth-wood.js';
import { BONE, DARK, DOT, OAK, PI, TIN, eyes, four, wheelsOf, type Maker } from './teeth-cast-kit.js';
import type { Who } from './teeth-world.js';

export const HEAVY: Record<Extract<Who, 'ballast' | 'thunder' | 'quicksilver'>, Maker> = {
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
