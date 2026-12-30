// The Road Has Teeth: four heads, one for each of them. The road runs up the neck and out over the brow, so everything here hangs
// below the ground you drive on, except the horns, which stand to either side of it. Shapes only; lib/teeth-head.ts moves them.
import * as THREE from 'three/webgpu';
import { COLOURS, type Kind } from './teeth-coat.js';
import { grp, mesh, type Kit } from './teeth-figures.js';
import { at, ball, both, box, carve, cone, cyl, join, loft, ringG, sawn, type Geo, type Paint } from './teeth-wood.js';

const PI = Math.PI,
  /** a head is thirty metres long: its paint is laid on with a broad brush */ PX = 10;
export interface HeadFig {
  head: THREE.Group;
  jaw: THREE.Group;
  lids: THREE.Object3D[];
  neck: Geo;
}
/** a horn or a whisker: rings along a line, each a little thinner than the last */
function along(f: (u: number) => number[], r: (u: number) => number, n: number, p: (i: number) => Paint, sides = 9): Geo[] {
  const out: Geo[] = [],
    Y = new THREE.Vector3(0, 1, 0),
    one = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < n; i++) {
    const a = new THREE.Vector3(...(f(i / n) as [number, number, number])),
      b = new THREE.Vector3(...(f((i + 1) / n) as [number, number, number])),
      d = b.clone().sub(a),
      l = d.length();
    out.push(
      carve(
        cyl(r((i + 1) / n), r(i / n), l * 1.12, sides),
        p(i),
        new THREE.Matrix4().compose(a.add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(Y, d.normalize()), one),
      ),
    );
  }
  return out;
}
export function headFig(scene: THREE.Object3D, kind: Kind, kit: Kit): HeadFig {
  const C = COLOURS[kind],
    head = grp(scene),
    jaw = grp(head, 0, -23, -8),
    old = kind === 'rag' ? 0.09 : kind === 'plate' ? 0.12 : 0.03,
    P = (c: string, d: string, e: string, s: number, k: Paint['k'] = 'dots'): Paint => ({ c, d, e, k, s, px: PX, old: old * 0.08 }),
    SKULL = P(C.a, C.onA, C.b, 1.7),
    CHEEK = P(C.b, C.onB, C.a, 1.5),
    BONE: Paint = { c: C.kerb, k: 'wood', px: PX },
    RED: Paint = { c: '#8f3a34', d: '#e7a08c', k: 'dots', s: 1.6, px: PX, old: 0 },
    tooth: Paint = { c: '#f0e4c6', k: 'plain', px: PX, old: 0 };
  mesh(
    head,
    join([
      // skull and snout, one block, nose to nape
      carve(
        loft(
          [
            [-77, -11, 5, 3, 0],
            [-74.5, -10.6, 9.6, 5, 0.5],
            [-67, -11.2, 12, 6, 1],
            [-55, -12, 12.4, 7, 1],
            [-46, -12.8, 15.4, 9.4, 1],
            [-32, -13.4, 18.4, 11, 1.4],
            [-12, -13.8, 18, 11.4, 1.4],
            [4, -14, 16.6, 11.4, 1],
          ],
          20,
        ),
        SKULL,
      ),
      // the bare ridge down the snout, and the lip it curls into
      carve(
        loft(
          [
            [-79, -7.6, 1.2, 1],
            [-75, -5.2, 3.2, 1.4],
            [-60, -5, 3.4, 1.3],
            [-47, -3.6, 5.6, 1.4],
            [-38, -2.8, 9, 1],
          ],
          10,
        ),
        BONE,
      ),
      ...both((k) => [
        // nostrils like the scroll of a fiddle
        carve(ringG(2.7, 1.25, PI * 2, 14), CHEEK, at(k * 6.6, -7.4, -73.6, 1, 1, 1, 0.3, k * 0.75)),
        carve(ball(1.7, 10), { c: C.dark, px: PX, old: 0 }, at(k * 6.9, -7.5, -73.6)),
        // cheeks
        carve(
          loft(
            [
              [-46, -17, 3, 3],
              [-36, -17, 6, 6.4],
              [-20, -16, 6.4, 8],
              [-4, -15, 3, 6],
            ],
            12,
          ),
          CHEEK,
          at(k * 14.4, 0, 0),
        ),
        // the edge of the lip, with one row of big dots
        carve(
          loft(
            [
              [-73, -16, 1.4, 1.3],
              [-58, -17.6, 1.7, 1.6],
              [-40, -20, 1.9, 1.8],
              [-20, -22, 1.6, 1.5],
            ].map(([z, y, w, h], i) => [z, y, w, h, 0, k * [8.4, 11.3, 14, 16][i]]) as never,
            8,
          ),
          P(C.kerb, C.a, C.b, 1.9),
        ),
        // the teeth the road is named for
        ...[0, 1, 2, 3, 4, 5].map((i) =>
          carve(
            cone(1.75 - i * 0.05, 7.6 - i * 0.7 + (i === 5 ? 6 : 0), 7),
            tooth,
            at(k * (13.4 - i * 1.0), -20.8 + i * 0.75 - (i === 5 ? 2 : 0), -40 - i * 6, 1, 1, 1, PI + 0.06),
          ),
        ),
      ]),
    ]),
    kit.soft,
  );
  // eyes: lacquered, with a ring of dots in the iris
  const lids: THREE.Object3D[] = [],
    big = kind === 'lamp' ? 1.2 : 1,
    IRIS = { rag: '#c98a3c', lamp: '#bfeadb', spiral: '#c93f74', plate: '#c9a24a' }[kind];
  for (const k of [-1, 1]) {
    const e = grp(head, k * 13.2, -5.6, -41);
    e.rotation.y = -k * 0.5;
    e.scale.setScalar(big);
    mesh(
      e,
      join([
        carve(ball(7.2, 20), { c: '#f6ecd2', px: PX, old: 0 }, undefined, true),
        carve(ball(5.1, 18), { c: IRIS, d: '#fff3d6', k: 'dots', s: 1.3, px: PX, old: 0 }, at(0, 0, -2.25, 1, 1, 1, PI / 2), true),
        carve(ball(2.6, 14), { c: '#120f16', px: PX, old: 0 }, at(0, 0, -4.95, kind === 'lamp' ? 1 : 0.62, 1.25, 1), true),
        carve(ball(0.95, 8), { c: '#ffffff', px: PX, old: 0 }, at(1.5, 2.4, -6.75), true),
      ]),
      kit.car,
    ).castShadow = false;
    const lid = grp(e);
    mesh(
      lid,
      join([
        carve(new THREE.SphereGeometry(7.75, 18, 8, 0, PI * 2, 0, PI / 2), SKULL),
        carve(ringG(7.7, 0.62, PI * 2, 20), BONE, at(0, 0, 0, 1, 1, 1, PI / 2)),
      ]),
      kit.soft,
    );
    lids.push(lid);
  }
  const H: Geo[] = [],
    horn = (i: number): Paint => (i % 2 ? P(C.kerb, C.a, C.b, 1.3) : BONE);
  if (kind === 'rag') {
    // torn flames for a mane, two horns worn smooth, one of them broken
    const flame = [
      [0, -5],
      [9, -7],
      [22, -1],
      [30, 9],
      [20, 6],
      [24, 14],
      [12, 9],
      [0, 6],
    ];
    H.push(
      ...both((k) => [
        ...along(
          (u) => [k * (15.5 + 9 * u + 3 * u * u), 0 + 26 * u - 9 * u * u, -20 + 34 * u],
          (u) => 3.3 * (1 - u) + 0.5,
          k > 0 ? 6 : 9,
          horn,
        ),
        ...[0, 1, 2].map((i) =>
          carve(
            sawn(flame, 1.5, 5),
            i % 2 ? CHEEK : SKULL,
            at(k * (16 + i * 0.6), 0 - i * 9, -8 + i * 2, 1 - i * 0.14, 1, 1, 0, -PI / 2 + k * (0.5 + i * 0.12), 0),
          ),
        ),
        carve(box(13, 2.4, 5.4), P(C.b, C.onB, C.a, 1.5, 'line'), at(k * 13.4, 2.0, -43, 1, 1, 1, 0.3, -k * 0.4, k * 0.12)),
      ]),
    );
  } else if (kind === 'lamp') {
    // whiskers with a light at the end, and gills like a fan
    H.push(
      ...both((k) => [
        ...along(
          (u) => [k * (9 + 17 * u), -14 - 16 * u + 13 * u * u, -70 - 4 * u + 34 * u * u],
          (u) => 1.05 * (1 - u) + 0.3,
          9,
          () => CHEEK,
          7,
        ),
        ...[0, 1, 2, 3].map((i) =>
          carve(
            sawn(
              [
                [0, -2],
                [17, -5],
                [24, 2],
                [15, 5],
                [0, 2],
              ],
              1,
              6,
            ),
            i % 2 ? SKULL : CHEEK,
            at(k * 16, 1 - i * 7, -8 + i * 2.5, 1, 1, 1, 0, -PI / 2 + k * (0.75 + i * 0.12), 0.5 - i * 0.35),
          ),
        ),
        ...along(
          (u) => [k * (12 + 10 * u), -1 + 27 * u - 8 * u * u, -36 + 10 * u],
          (u) => 1.3 * (1 - u) + 0.45,
          9,
          () => SKULL,
          8,
        ),
      ]),
    );
  } else if (kind === 'spiral') {
    // horns turned on a lathe like barley sugar
    const bands = [P(C.a, C.onA, C.b, 1.2), P(C.b, C.onB, C.a, 1.2), P(C.dark, C.a, C.b, 1.2)];
    H.push(
      ...both((k) => [
        ...along(
          (u) => [k * (16 + 13 * u) + Math.cos(u * 15) * 1.5 * (1 - u), 1 + 34 * u + Math.sin(u * 15) * 1.5 * (1 - u), -18 + 24 * u],
          (u) => 3.4 * (1 - u) + 0.3,
          16,
          (i) => bands[i % 3],
          8,
        ),
        ...[0, 1, 2, 3, 4].map((i) =>
          carve(cone(2.2, 15 - i * 1.5, 7), bands[i % 3], at(k * 19, -4 - i * 4.6, 2, 1, 1, 1, 1.15, 0, -k * (0.9 + i * 0.22))),
        ),
        carve(box(12, 2.2, 4.6), bands[1], at(k * 13.4, 2.6, -43, 1, 1, 1, 0.3, -k * 0.4, -k * 0.24)),
      ]),
    );
  } else {
    // a brow like a roof, four horns, and a beard of long shavings
    H.push(
      ...both((k) => [
        ...along(
          (u) => [k * (16 + 17 * u - 6 * u * u), 0 + 34 * u - 8 * u * u, -22 + 40 * u],
          (u) => 4.6 * (1 - u) + 0.5,
          12,
          horn,
        ),
        ...along(
          (u) => [k * (19 + 16 * u), -8 + 7 * u + 6 * u * u, -12 + 30 * u],
          (u) => 3 * (1 - u) + 0.4,
          9,
          horn,
        ),
        ...[0, 1, 2].map((i) =>
          carve(
            box(13 - i * 2, 2.6, 8),
            P(i % 2 ? C.b : C.a, C.onA, '#d9b24c', 1.5, 'line'),
            at(k * (13.6 + i * 1.3), 2.6 - i * 0.6, -45 + i * 8, 1, 1, 1, 0.34, -k * 0.35, -k * (0.14 + i * 0.16)),
          ),
        ),
        ...[0, 1, 2, 3].flatMap((i) =>
          along(
            (u) => [k * (13 + i * 1.4) + Math.sin(u * 5 + i) * 2, -23 - 17 * u, -48 + i * 9 + 9 * u * u + Math.cos(u * 6) * 1.6],
            (u) => 1.7 * (1 - u) + 0.35,
            7,
            () => ({ c: '#e9dcbc', k: 'wood', px: PX }),
            7,
          ),
        ),
      ]),
    );
  }
  mesh(head, join(H), kit.soft);
  mesh(
    jaw,
    join([
      carve(
        loft(
          [
            [-64, 1, 5, 1.8],
            [-60, 0, 9.4, 3, 0.6],
            [-46, -2.4, 11, 4.2, 1],
            [-24, -4, 13.6, 5, 1],
            [-2, -3, 14, 6, 1],
          ],
          16,
        ),
        CHEEK,
      ),
      carve(
        loft(
          [
            [-55, 3.4, 3, 0.7],
            [-46, 3.6, 6, 1.4],
            [-24, 2.6, 7, 1.6],
            [-4, 1.6, 6, 1.4],
          ],
          10,
        ),
        RED,
      ),
      ...both((k) => [
        ...[0, 1, 2, 3].map((i) => carve(cone(1.5, 7.2 - i * 0.4 + (i === 3 ? 3 : 0), 7), tooth, at(k * (10.6 - i * 0.7), 5, -36 - i * 7))),
        ...[0, 1, 2].map((i) =>
          carve(cone(1.5, 11 - i * 2, 6), BONE, at(k * (5 + i * 4), -7 - i * 0.2, -40 + i * 13, 1, 1, 1, PI - 0.7, 0, k * 0.3)),
        ),
      ]),
    ]),
    kit.soft,
  );
  // a piece of her neck
  const neck = join([
    carve(cyl(17, 17, 13, 18), SKULL, at(0, 0, 0, 1, 1, 1, PI / 2)),
    carve(cyl(17.7, 17.7, 2.4, 18), CHEEK, at(0, 0, 6, 1, 1, 1, PI / 2)),
    ...(kind === 'rag' || kind === 'plate' ? [carve(cone(2.6, 12, 6), CHEEK, at(0, 21, 0, 0.5, 1, 1.6, 0.6))] : []),
  ]);
  return { head, jaw, lids, neck };
}
