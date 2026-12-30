// The Road Has Teeth: Dora at the wheel, Enzo hanging off the back, and the hot rod they built, all cut out of wood and painted.
// Shapes and motion only: nothing here knows a rule.
import * as THREE from 'three/webgpu';
import {
  at,
  ball,
  both,
  box,
  carve,
  cone,
  cyl,
  join,
  loft,
  ringG,
  sawn,
  sheetTexture,
  turned,
  type Geo,
  type Paint,
} from './teeth-wood.js';

const PI = Math.PI;
export const INK = '#20232b',
  CREAM = '#fff3dc',
  GREY = '#8a909c',
  PINK = '#e79a94',
  RUBY = '#b80f33',
  /** the one colour for what you can use */ GOLD = new THREE.Color('#ffb41a'),
  /** and the one for fire */ EMBER = new THREE.Color('#ff7420');
/** the paints of the hot rod */
const BLUE: Paint = { c: '#4a86a6', d: '#f4e8cc', k: 'line', s: 0.13, old: 0.35 },
  IVORY: Paint = { c: '#ecdcb6', d: '#b9472f', k: 'line', s: 0.12, old: 0.3 },
  RED: Paint = { c: '#a93f2d', d: '#f4e8cc', k: 'line', s: 0.11, old: 0.3 },
  OAK: Paint = { c: '#c99a63', k: 'wood' },
  TIN: Paint = { c: '#8e98a6', k: 'tin' },
  DARK: Paint = { c: '#2b2a30', k: 'plain', old: 0.1 };
const clamp = (a: number, l: number, h: number) => Math.max(l, Math.min(h, a));

export interface Kit {
  /** lacquer */ car: THREE.Material;
  /** the same paint, not so shiny */ soft: THREE.Material;
  /** tins, pipes, blades */ tin: THREE.Material;
}
/** what every figure is made of: the painted sheet under three kinds of varnish */
export function kitOf(lift: (m: THREE.MeshStandardNodeMaterial) => void): Kit {
  const map = sheetTexture(),
    make = (roughness: number, metalness = 0) => {
      const m = new THREE.MeshStandardNodeMaterial({ map, roughness, metalness });
      lift(m);
      return m;
    };
  return { car: make(0.36), soft: make(0.62), tin: make(0.34, 0.55) };
}
export function mesh(p: THREE.Object3D, geo: Geo, m: THREE.Material) {
  const o = new THREE.Mesh(geo, m);
  o.castShadow = o.receiveShadow = true;
  o.frustumCulled = false;
  p.add(o);
  return o;
}
export const grp = (p: THREE.Object3D, x = 0, y = 0, z = 0) => {
  const o = new THREE.Group();
  o.position.set(x, y, z);
  p.add(o);
  return o;
};
/** a wheel: the end of a cotton reel with a rubber band round it. The face of it can be anything round from a workshop */
export const wheelG = (r: number, w: number, face: Paint = { c: '#b9472f', d: '#f4e8cc', e: '#7fc0ae', k: 'dots', s: 0.1 }) =>
  join([
    carve(cyl(r, r, w, 18), { c: '#2a2a31', k: 'rubber' }, at(0, 0, 0, 1, 1, 1, 0, 0, PI / 2)),
    ...both((k) => [
      carve(cyl(r * 0.72, r * 0.72, 0.05, 16), { c: '#d8b384', k: 'wood' }, at((k * w) / 2, 0, 0, 1, 1, 1, 0, 0, PI / 2)),
      carve(new THREE.RingGeometry(r * 0.2, r * 0.62, 16, 1), face, at(k * (w / 2 + 0.03), 0, 0, 1, 1, 1, 0, (k * PI) / 2)),
      ...[0, 1, 2, 3].map((i) =>
        carve(
          cyl(r * 0.07, r * 0.07, 0.03, 6),
          DARK,
          at(k * (w / 2 + 0.035), Math.sin(i * 1.571) * r * 0.41, Math.cos(i * 1.571) * r * 0.41, 1, 1, 1, 0, 0, PI / 2),
        ),
      ),
    ]),
  ]);

// ---------------------------------------------------------------- the chinchillas
export interface Chin {
  b: THREE.Group;
  h: THREE.Group;
  ears: THREE.Group[];
  tail: THREE.Group[];
  arms: THREE.Group[];
  /** the end of a scarf, in three pieces */ scarf: THREE.Group[];
}
interface Coat {
  fur: string;
  dot: string;
  second: string;
  belly: string;
  eye: string;
  scarf?: Paint;
  goggles?: boolean;
}
export const DORA: Coat = {
  fur: CREAM,
  dot: '#d98d86',
  second: '#b9c8d8',
  belly: '#fffaf0',
  eye: RUBY,
  scarf: { c: '#4fa08c', d: '#f7edd3', k: 'line', s: 0.09 },
};
export const ENZO: Coat = { fur: GREY, dot: '#e9ebee', second: '#5c6270', belly: '#d9dbdf', eye: INK, goggles: true };
export function chin(p: THREE.Object3D, kit: Kit, C: Coat, size: number): Chin {
  const b = grp(p),
    fur: Paint = { c: C.fur, d: C.dot, e: C.second, k: 'fur', s: 0.13, old: 0.12 },
    plain: Paint = { c: C.fur, k: 'fur', old: 0.1 },
    pale: Paint = { c: C.belly, k: 'fur', old: 0.05 };
  b.scale.setScalar(size);
  mesh(
    b,
    join([
      // a pear of a body, a paler front, two feet
      carve(
        turned(
          [
            [0.02, -0.02],
            [0.42, 0.05],
            [0.55, 0.3],
            [0.5, 0.58],
            [0.36, 0.8],
            [0.2, 0.92],
          ],
          14,
        ),
        fur,
      ),
      carve(ball(0.4, 12), pale, at(0, 0.4, -0.2, 0.86, 0.94, 0.88)),
      ...both((k) => [carve(ball(0.17, 10), pale, at(k * 0.3, 0.06, -0.36, 0.9, 0.6, 1.5))]),
      ...(C.scarf ? [carve(ringG(0.3, 0.11, PI * 2, 14), C.scarf, at(0, 0.86, -0.02, 1, 1, 0.9, PI / 2))] : []),
    ]),
    kit.soft,
  );
  const h = grp(b, 0, 0.98, -0.06);
  mesh(
    h,
    join([
      // the head: wide cheeks, a short blunt nose
      carve(
        loft(
          [
            [-0.52, 0.03, 0.09, 0.07],
            [-0.46, 0.05, 0.2, 0.15],
            [-0.32, 0.1, 0.34, 0.29],
            [-0.12, 0.16, 0.46, 0.4],
            [0.12, 0.18, 0.46, 0.42],
            [0.32, 0.17, 0.33, 0.32],
            [0.44, 0.15, 0.12, 0.13],
          ],
          14,
        ),
        fur,
      ),
      ...both((k) => [
        carve(ball(0.17, 10), pale, at(k * 0.13, 0.0, -0.4, 1, 0.78, 0.8)),
        carve(ball(0.105, 8), { c: '#ee9f98', k: 'plain', old: 0 }, at(k * 0.36, 0.03, -0.25, 0.7, 0.62, 0.7)),
        carve(cone(0.012, 0.5, 4), '#fff8e8', at(k * 0.4, 0.0, -0.42, 1, 1, 1, 0, 0, k * 1.75)),
        carve(cone(0.012, 0.46, 4), '#fff8e8', at(k * 0.38, 0.08, -0.4, 1, 1, 1, 0, 0, k * 1.45)),
      ]),
      carve(ball(0.062, 8), PINK, at(0, 0.09, -0.535, 1.25, 0.9, 0.8)),
      ...both((k) => [carve(box(0.05, 0.09, 0.03), '#fffaf0', at(k * 0.028, -0.115, -0.49))]),
      ...(C.goggles
        ? [
            carve(ringG(0.45, 0.045, PI * 2, 18), { c: '#6b3b2a', k: 'plain' }, at(0, 0.36, 0.0, 1, 1, 1, PI / 2 - 0.35)),
            ...both((k) => [
              carve(ringG(0.12, 0.04, PI * 2, 12), { c: '#c08a4a', k: 'tin' }, at(k * 0.15, 0.47, -0.34, 1, 1, 1, -0.7)),
              carve(cyl(0.11, 0.11, 0.03, 12), { c: '#9fd3e0', k: 'plain', old: 0 }, at(k * 0.15, 0.47, -0.34, 1, 1, 1, PI / 2 - 0.7)),
            ]),
          ]
        : []),
    ]),
    kit.soft,
  );
  // eyes are lacquered, so that they catch the light
  mesh(
    h,
    join(
      both((k) => [
        carve(ball(0.105, 12), { c: C.eye, k: 'plain', old: 0 }, at(k * 0.235, 0.21, -0.34, 0.85, 1.1, 0.6, 0, -k * 0.35), true),
        carve(ball(0.034, 8), { c: '#ffffff', old: 0 }, at(k * 0.235 + 0.035, 0.265, -0.4), true),
        carve(ball(0.016, 6), { c: '#ffffff', old: 0 }, at(k * 0.235 - 0.03, 0.175, -0.405), true),
      ]),
    ),
    kit.car,
  );
  const ears = [-1, 1].map((k) => {
    const e = grp(h, k * 0.27, 0.42, 0.04);
    mesh(
      e,
      join([
        carve(cyl(0.36, 0.32, 0.11, 18), { c: C.fur, d: C.dot, k: 'fur', s: 0.12, old: 0.1 }, at(0, 0.29, 0.01, 0.95, 1, 1.1, PI / 2)),
        // the pink of the ear, with one ring of dots, on both faces: it is what you see of them from behind
        carve(cyl(0.27, 0.27, 0.05, 18), { c: PINK, old: 0.05 }, at(0, 0.29, -0.055, 0.95, 1, 1.1, PI / 2)),
        ...Array.from({ length: 11 }, (_, i) => {
          const a = (i / 11) * PI * 2;
          return carve(ball(0.024, 6), '#fff3e2', at(Math.cos(a) * 0.2, 0.29 + Math.sin(a) * 0.23, -0.085, 1, 1, 0.5));
        }),
        ...Array.from({ length: 13 }, (_, i) => {
          const a = (i / 13) * PI * 2;
          return carve(ball(0.026, 6), C.dot, at(Math.cos(a) * 0.25, 0.29 + Math.sin(a) * 0.29, 0.07, 1, 1, 0.5));
        }),
      ]),
      kit.soft,
    );
    return e;
  });
  const arms = [-1, 1].map((k) => {
    const a = grp(b, k * 0.4, 0.66, -0.08);
    mesh(
      a,
      join([
        carve(
          loft(
            [
              [0.08, 0, 0.12, 0.13],
              [-0.12, -0.02, 0.15, 0.15],
              [-0.34, -0.02, 0.12, 0.12],
              [-0.46, -0.02, 0.07, 0.07],
            ],
            10,
          ),
          plain,
        ),
        carve(ball(0.12, 10), pale, at(0, -0.02, -0.47)),
      ]),
      kit.soft,
    );
    return a;
  });
  const root = grp(b, 0, 0.3, 0.42),
    tail: THREE.Group[] = [];
  let q = root;
  for (let i = 0; i < 4; i++) {
    mesh(q, carve(ball(0.18 + i * 0.05, 10), i % 2 ? { ...plain, c: C.second } : plain, at(0, 0, 0.12, 1, 1, 1.15)), kit.soft);
    tail.push(q);
    q = grp(q, 0, 0.02, 0.2);
  }
  const scarf: THREE.Group[] = [];
  if (C.scarf) {
    let s = grp(b, 0.16, 0.86, 0.26);
    for (let i = 0; i < 4; i++) {
      mesh(s, carve(box(0.22 + i * 0.03, 0.035, 0.34), C.scarf, at(0, 0, 0.16)), kit.soft);
      scarf.push(s);
      s = grp(s, 0, 0, 0.32);
    }
  }
  return { b, h, ears, tail, arms, scarf };
}
/** Everything the two of them can be doing; the scene blends from one to the next. */
export interface Pose {
  /** Enzo out to one side */ lean: number;
  crouch: number;
  /** arms: 0 on the bar, 1 up in the air, -1 thrown back */ arms: number;
  /** thrown back in the seat */ back: number;
  nod: number;
  look: number;
  /** Enzo lifts off the plate */ float: number;
  shake: number;
  hop: number;
}
export const POSES = {
  drive: { lean: 0, crouch: 0, arms: 0, back: 0, nod: 0, look: 0, float: 0, shake: 0, hop: 0 },
  slide: { lean: 1, crouch: 0.15, arms: 0, back: 0, nod: 0, look: 0.5, float: 0, shake: 0, hop: 0 },
  scream: { lean: 1.12, crouch: 0.3, arms: 0, back: 0, nod: 0.15, look: 0.6, float: 0, shake: 1, hop: 0 },
  boost: { lean: 0, crouch: 0.1, arms: -0.35, back: 1, nod: -0.2, look: 0, float: 0.1, shake: 0.25, hop: 0 },
  tow: { lean: 0, crouch: 0.8, arms: 0, back: -0.4, nod: 0.25, look: 0, float: 0, shake: 0.1, hop: 0 },
  air: { lean: 0, crouch: 0, arms: 1, back: 0.1, nod: -0.25, look: 0, float: 1, shake: 0, hop: 0 },
  // over the gap on a lifted plate, thrown out of a wake, and coughed up again
  // Space held for the lip, then off it: both down on their heels, then both flung up with every arm in the air
  wind: { lean: 0, crouch: 1.35, arms: -0.2, back: -0.5, nod: 0.5, look: 0, float: 0, shake: 0.5, hop: 0 },
  spring: { lean: 0, crouch: -0.35, arms: 1.45, back: 0.5, nod: -0.5, look: 0, float: 1.7, shake: 0.15, hop: 0 },
  hop: { lean: 0, crouch: 0.7, arms: -0.9, back: 0.7, nod: -0.45, look: 0, float: 0.8, shake: 0, hop: 0 },
  sling: { lean: 0.8, crouch: 0, arms: 0.8, back: 0.8, nod: -0.2, look: -0.8, float: 0.2, shake: 0.2, hop: 0 },
  spat: { lean: 0, crouch: 0.4, arms: 0.35, back: 0.2, nod: 0.45, look: 0, float: 0.5, shake: 2.4, hop: 0 },
  spin: { lean: 0.6, crouch: 0.2, arms: 1, back: 0.4, nod: -0.3, look: 1.4, float: 0.3, shake: 0.7, hop: 0 },
  fall: { lean: 0, crouch: 0, arms: 1, back: 0.6, nod: -0.6, look: 0, float: 1.4, shake: 0.6, hop: 0 },
  wait: { lean: 0, crouch: 0, arms: 0, back: 0, nod: 0.05, look: 0.5, float: 0, shake: 0, hop: 0.2 },
  won: { lean: -0.7, crouch: 0, arms: 1.3, back: 0, nod: -0.25, look: -0.5, float: 1.5, shake: 0, hop: 1.3 },
  lost: { lean: 0.55, crouch: 1.5, arms: -0.6, back: -0.4, nod: 0.7, look: 0.5, float: 0, shake: 0, hop: 0 },
  knock: { lean: -0.9, crouch: 0, arms: 0.4, back: 0.1, nod: 0, look: -0.6, float: 0.1, shake: 0.2, hop: 0 },
  flee: { lean: 0, crouch: 0.35, arms: -0.2, back: 0.3, nod: 0, look: 2.6, float: 0, shake: 0.8, hop: 0 },
} satisfies Record<string, Pose>;

export interface CarFig {
  root: THREE.Group;
  hull: THREE.Group;
  wheels: { s: THREE.Group; m: THREE.Mesh }[];
  dora: Chin;
  enzo: Chin;
  enzoRoot: THREE.Group;
  flames: THREE.Mesh[];
  parts: Record<string, THREE.Object3D>;
  fan: THREE.Group[];
  bell: THREE.Group;
}
/** a mudguard: a board bent over a wheel */
const guard = (k: number, r: number, z: number, y: number, w: number, p: Paint) =>
    carve(new THREE.CylinderGeometry(r, r, w, 12, 1, true, -PI * 0.42, PI * 0.95).rotateZ(PI / 2).rotateX(-PI / 2), p, at(k, y, z)),
  guardIn = (k: number, r: number, z: number, y: number, w: number) =>
    carve(
      new THREE.CylinderGeometry(r - 0.05, r - 0.05, w, 12, 1, true, -PI * 0.42, PI * 0.95)
        .rotateZ(PI / 2)
        .rotateX(-PI / 2)
        .scale(-1, 1, 1),
      OAK,
      at(k, y, z),
    );
export function carFig(scene: THREE.Object3D, kit: Kit, flameM: THREE.Material): CarFig {
  const root = grp(scene),
    hull = grp(root),
    M = kit.car;
  mesh(
    hull,
    join([
      // the body, one block, long bonnet and round tail
      carve(
        loft(
          [
            [-2.3, 0.66, 0.4, 0.24, 1],
            [-2.05, 0.7, 0.52, 0.34, 2],
            [-1.2, 0.76, 0.62, 0.4, 2.5],
            [-0.62, 0.78, 0.78, 0.42, 3],
            [0.3, 0.76, 0.88, 0.42, 3.5],
            [1.2, 0.76, 0.86, 0.42, 3],
            [1.75, 0.74, 0.72, 0.36, 2],
            [2.0, 0.72, 0.5, 0.24, 1],
          ],
          14,
        ),
        BLUE,
      ),
      // an ivory flash along the bonnet
      carve(box(0.3, 0.05, 1.5), IVORY, at(0, 1.17, -1.35, 1, 1, 1, 0.05)),
      // running boards and the floor
      carve(box(2.0, 0.12, 2.9), OAK, at(0, 0.36, 0)),
      ...both((k) => [
        guard(k * 1.02, 0.66, 1.22, 0.46, 0.5, RED),
        guardIn(k * 1.02, 0.66, 1.22, 0.46, 0.5),
        guard(k * 0.98, 0.56, -1.22, 0.4, 0.4, RED),
        guardIn(k * 0.98, 0.56, -1.22, 0.4, 0.4),
        carve(cone(0.2, 0.34, 12), IVORY, at(k * 0.5, 0.98, -2.0, 1, 1, 1, PI / 2)),
        carve(cyl(0.16, 0.16, 0.05, 12), { c: '#fff6d8', old: 0 }, at(k * 0.5, 0.98, -2.18, 1, 1, 1, PI / 2)),
        // louvres
        ...[0, 1, 2, 3].map((i) => carve(box(0.03, 0.2, 0.06), DARK, at(k * 0.69, 0.84, -1.35 + i * 0.16, 1, 1, 1, 0.2))),
      ]),
      // the seat, the wheel, the hoop Enzo holds on to, and his step
      carve(cyl(0.52, 0.46, 0.2, 14), RED, at(0, 1.12, -0.12)),
      carve(ringG(0.2, 0.035, PI * 2, 14), OAK, at(0, 1.42, -0.7, 1, 1, 1, -0.5)),
      carve(cyl(0.03, 0.03, 0.4, 6), DARK, at(0, 1.3, -0.82, 1, 1, 1, 0.9)),
      carve(ringG(0.6, 0.06, PI, 12), OAK, at(0, 1.1, 0.66)),
      carve(box(1.3, 0.1, 0.72), OAK, at(0, 1.08, 1.32)),
    ]),
    M,
  );
  mesh(
    hull,
    join([
      // tin: the grille, the bumper, two pipes with a dark inside
      carve(cyl(0.3, 0.3, 0.06, 14), TIN, at(0, 0.7, -2.33, 1.2, 1, 0.9, PI / 2)),
      ...[-2, -1, 0, 1, 2].map((i) => carve(box(0.03, 0.42, 0.04), DARK, at(i * 0.1, 0.7, -2.37))),
      carve(cyl(0.06, 0.06, 1.6, 8), TIN, at(0, 0.42, -2.4, 1, 1, 1, 0, 0, PI / 2)),
      ...both((k) => [
        carve(cyl(0.27, 0.22, 0.75, 14), TIN, at(k * 0.42, 0.6, 2.0, 1, 1, 1, PI / 2)),
        carve(ringG(0.27, 0.045, PI * 2, 14), { c: '#b98a4e', k: 'tin' }, at(k * 0.42, 0.6, 2.38)),
        carve(cyl(0.2, 0.2, 0.02, 12), DARK, at(k * 0.42, 0.6, 2.38, 1, 1, 1, PI / 2)),
      ]),
    ]),
    kit.tin,
  );
  const wheels = [
    [-0.98, 0.4, -1.2, 0.4, 0.34],
    [0.98, 0.4, -1.2, 0.4, 0.34],
    [-1.02, 0.47, 1.2, 0.47, 0.46],
    [1.02, 0.47, 1.2, 0.47, 0.46],
  ].map(([x, y, z, r, w]) => {
    const s = grp(root, x, y, z);
    return { s, m: mesh(s, wheelG(r, w), M) };
  });
  const dora = chin(grp(hull, 0, 0.98, -0.12), kit, DORA, 0.92),
    enzoRoot = grp(hull, 0, 1.1, 1.2),
    enzo = chin(enzoRoot, kit, ENZO, 0.86);
  const { parts, bell, fan } = partsFig(hull, kit);
  const flameG = new THREE.ConeGeometry(0.34, 1, 14, 6, true).rotateX(PI / 2).translate(0, 0, 0.5),
    flames = [-0.42, 0.42, 0].map((x, i) => {
      const o = new THREE.Mesh(flameG, flameM);
      o.position.set(x, i > 1 ? 1.12 : 0.6, i > 1 ? 2.75 : 2.4);
      o.frustumCulled = false;
      hull.add(o);
      return o;
    });
  root.scale.setScalar(0.86);
  return { root, hull, wheels, dora, enzo, enzoRoot, flames, parts, fan, bell };
}
/** what can be bolted on: each one changes the outline, so that you can see from behind what you drive */
function partsFig(hull: THREE.Group, kit: Kit) {
  const on = (g: Geo, m = kit.car) => {
      const o = grp(hull);
      mesh(o, g, m);
      o.visible = false;
      return o;
    },
    HORN: Paint = { c: '#e6d3a8', d: '#a93f2d', e: '#3f8fbe', k: 'dots', s: 0.11, old: 0.2 },
    parts: Record<string, THREE.Object3D> = {
      burner: on(
        join([
          carve(
            cyl(0.46, 0.36, 0.9, 16),
            { c: '#a93f2d', d: '#ffe3a8', e: '#7fc0ae', k: 'dots', s: 0.13 },
            at(0, 1.12, 2.2, 1, 1, 1, PI / 2),
          ),
          carve(ringG(0.46, 0.07, PI * 2, 16), { c: '#b98a4e', k: 'tin' }, at(0, 1.12, 2.66)),
          carve(cyl(0.38, 0.38, 0.02, 14), DARK, at(0, 1.12, 2.66, 1, 1, 1, PI / 2)),
        ]),
      ),
      nose: on(
        join([
          carve(cone(0.44, 2.0, 14), { c: '#a93f2d', d: '#f4e8cc', e: '#e9cf8a', k: 'dots', s: 0.14 }, at(0, 0.7, -3.3, 1, 1, 1, -PI / 2)),
          carve(ringG(0.46, 0.07, PI * 2, 16), OAK, at(0, 0.7, -2.32)),
          carve(ball(0.1, 10), { c: '#8e98a6', k: 'tin' }, at(0, 0.7, -4.3)),
        ]),
      ),
      horns: on(
        join([
          carve(box(1.5, 0.22, 0.24), RED, at(0, 0.98, -1.75)),
          ...both((k) => {
            // a horn: a string of rings, each smaller, along a curl
            const n = 15;
            return Array.from({ length: n }, (_, i) => {
              const u = i / (n - 1),
                a = 0.4 + u * 4.6,
                R = 0.52 * (1 - u * 0.45);
              return carve(
                cyl(0.2 * (1 - u * 0.82), 0.2 * (1 - (u - 0.07) * 0.82), 0.27 * (1 - u * 0.35), 9),
                HORN,
                at(k * (0.72 + 0.34 * u + 0.1), 1.05 + R * Math.sin(a) + 0.1, -1.95 - R * Math.cos(a) + 0.3, 1, 1, 1, -a, 0, 0),
              );
            });
          }),
        ]),
      ),
      keel: on(
        join([
          carve(
            sawn(
              [
                [-0.9, 0],
                [0.95, 0],
                [1.35, 1.75],
                [1.05, 1.85],
                [0.1, 1.05],
              ],
              0.14,
              7,
            ),
            { c: '#3f8fbe', d: '#f4e8cc', e: '#a93f2d', k: 'dots', s: 0.15 },
            at(0, 1.5, 1.75, 1, 1, 1, 0, -PI / 2),
          ),
          carve(box(0.16, 0.5, 0.16), OAK, at(0, 1.32, 1.75)),
          ...both((k) => [carve(box(0.1, 0.34, 2.6), OAK, at(k * 1.2, 0.3, 0.1))]),
        ]),
      ),
      spurs: on(
        join(
          both((k) => [
            carve(cyl(0.3, 0.3, 0.1, 14), { c: '#3f8fbe', d: '#f4e8cc', k: 'dots', s: 0.1 }, at(k * 1.3, 0.47, 1.2, 1, 1, 1, 0, 0, PI / 2)),
            ...[0, 1, 2, 3, 4, 5, 6].map((i) =>
              carve(
                cone(0.12, 0.46, 6),
                { c: '#e6d3a8', k: 'wood' },
                at(k * 1.46, 0.47 + Math.sin((i * PI) / 3.5) * 0.3, 1.2 + Math.cos((i * PI) / 3.5) * 0.3, 1, 1, 1, 0, 0, (-k * PI) / 2),
              ),
            ),
          ]),
        ),
        kit.car,
      ),
      bell: grp(hull, 0, 0, 0),
      fan: grp(hull, 0, 1.1, 1.75),
    };
  const bell = grp(parts.bell, 0, 2.95, 1.85);
  mesh(
    parts.bell,
    join([
      carve(ringG(0.46, 0.05, PI, 12), RED, at(0, 2.6, 1.85)),
      ...both((k) => [carve(box(0.1, 1.5, 0.1), RED, at(k * 0.46, 1.86, 1.85))]),
    ]),
    kit.car,
  );
  mesh(
    bell,
    join([
      carve(
        turned([
          [0.4, -0.56],
          [0.33, -0.5],
          [0.25, -0.24],
          [0.17, -0.08],
          [0.02, 0],
        ]),
        { c: '#c0914e', k: 'tin', d: '#f4e8cc', s: 0.13 },
      ),
      carve(ball(0.1, 10), { c: '#6d4a26', k: 'tin' }, at(0, -0.6, 0)),
    ]),
    kit.tin,
  );
  // seven lolly sticks
  const fan: THREE.Group[] = [],
    TINT = ['#a93f2d', '#3f8fbe', '#4fa08c', '#e6d3a8', '#4fa08c', '#3f8fbe', '#a93f2d'];
  for (let i = 0; i < 7; i++) {
    const b = grp(parts.fan);
    mesh(
      b,
      join([
        carve(box(0.32, 1.7, 0.06), { c: TINT[i], d: i === 3 ? '#a93f2d' : '#f4e8cc', e: '#e9cf8a', k: 'dots', s: 0.13 }, at(0, 1.0, 0)),
        carve(cyl(0.16, 0.16, 0.06, 10), { c: TINT[i], old: 0 }, at(0, 1.85, 0, 1, 1, 1, PI / 2)),
        carve(cyl(0.08, 0.08, 0.09, 8), { c: '#f4e8cc', old: 0 }, at(0, 1.85, 0, 1, 1, 1, PI / 2)),
      ]),
      kit.car,
    );
    fan.push(b);
  }
  parts.bell.visible = parts.fan.visible = false;
  return { parts, bell, fan };
}

/** which way a head turns to look at something, never further than a neck goes */
export const gaze = (dx: number, ds: number, facing: number) => {
  const l = Math.atan2(dx, ds) - facing;
  return clamp(Math.atan2(Math.sin(l), Math.cos(l)), -2.6, 2.6);
};
