// The Road Has Teeth: the figures, in grey. Dora at the wheel, Enzo hanging off the back, their car with its parts, and
// eight rivals. Shapes and motion only: nothing here knows a rule, so painting them later changes none.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Who } from './teeth-world.js';

const PI = Math.PI;
export const INK = '#1b1e25',
  W1 = '#eceef2',
  G1 = '#aab0ba',
  G2 = '#6d7480',
  G3 = '#454b57',
  CREAM = '#f6ecd6',
  GREY = '#7e858f',
  PINK = '#d8c6c0',
  RUBY = '#b3173a',
  GOLD = new THREE.Color('#ffb41a');
type Geo = THREE.BufferGeometry;
export function part(geo: Geo, col: string, m?: THREE.Matrix4): Geo {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (m) g.applyMatrix4(m);
  g.deleteAttribute('uv');
  const n = g.attributes.position.count,
    c = new Float32Array(n * 3),
    k = new THREE.Color(col);
  for (let i = 0; i < n; i++) c.set([k.r, k.g, k.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
export const at = (x: number, y: number, z: number, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) =>
  new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(sx, sy, sz),
  );
export const box = (w: number, h: number, d: number): Geo => new THREE.BoxGeometry(w, h, d),
  cyl = (a: number, b: number, h: number, n = 14): Geo => new THREE.CylinderGeometry(a, b, h, n),
  ball = (r: number, n = 16): Geo => new THREE.SphereGeometry(r, n, Math.max(8, (n * 0.7) | 0)),
  cone = (r: number, h: number, n = 8): Geo => new THREE.ConeGeometry(r, h, n),
  ringG = (r: number, t: number, arc = PI * 2): Geo => new THREE.TorusGeometry(r, t, 8, 18, arc),
  join = (a: Geo[]) => mergeGeometries(a)!;
/** a box whose top and front are pinched, for bodywork */
export const wedge = (w: number, h: number, l: number, tw: number, tl: number, lift = 0): Geo => {
  const g = new THREE.BoxGeometry(w, h, l).toNonIndexed(),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const top = p.getY(i) > 0,
      fr = p.getZ(i) < 0;
    if (top) {
      p.setX(i, p.getX(i) * tw);
      p.setZ(i, p.getZ(i) * tl);
    }
    if (fr) p.setY(i, p.getY(i) * (top ? 0.55 : 1) + (top ? lift : 0));
  }
  g.computeVertexNormals();
  return g;
};
const both = (f: (k: number) => Geo[]) => [-1, 1].flatMap(f),
  clamp = (a: number, l: number, h: number) => Math.max(l, Math.min(h, a));

export interface Kit {
  car: THREE.Material;
  soft: THREE.Material;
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
const wheelG = (r: number, w: number) =>
  join([
    part(cyl(r, r, w, 18), INK, at(0, 0, 0, 1, 1, 1, 0, 0, PI / 2)),
    part(cyl(r * 0.6, r * 0.6, w * 1.06, 10), W1, at(0, 0, 0, 1, 1, 1, 0, 0, PI / 2)),
    ...[0, 1, 2].map((i) => part(box(w * 1.12, r * 1.1, r * 0.16), G2, at(0, 0, 0, 1, 1, 1, (i * PI) / 3))),
  ]);

// ---------------------------------------------------------------- the chinchillas
export interface Chin {
  b: THREE.Group;
  h: THREE.Group;
  ears: THREE.Group[];
  tail: THREE.Group[];
  arms: THREE.Group[];
}
export function chin(p: THREE.Object3D, kit: Kit, fur: string, size: number, eye: string): Chin {
  const b = grp(p);
  b.scale.setScalar(size);
  mesh(
    b,
    join([part(ball(0.52, 18), fur, at(0, 0.46, 0, 1, 0.98, 0.95)), part(ball(0.4, 14), W1, at(0, 0.4, -0.16, 0.9, 0.9, 0.95))]),
    kit.soft,
  );
  const h = grp(b, 0, 0.98, -0.06);
  mesh(
    h,
    join([
      part(ball(0.44, 18), fur, at(0, 0.14, 0, 1.02, 0.92, 1)),
      part(ball(0.2, 12), W1, at(0, 0.02, -0.34, 1.1, 0.8, 0.8)),
      part(ball(0.05, 8), PINK, at(0, 0.09, -0.5)),
      ...both((k) => [
        part(ball(0.1, 12), eye, at(k * 0.21, 0.2, -0.36, 0.9, 1.1, 0.6)),
        part(ball(0.032, 6), '#ffffff', at(k * 0.21 + 0.03, 0.25, -0.425)),
      ]),
    ]),
    kit.soft,
  );
  const ears = [-1, 1].map((k) => {
    const e = grp(h, k * 0.26, 0.42, 0.04);
    mesh(
      e,
      join([part(ball(0.33, 18), fur, at(0, 0.27, 0, 0.92, 1.12, 0.24)), part(ball(0.26, 14), PINK, at(0, 0.27, -0.055, 0.9, 1.1, 0.16))]),
      kit.soft,
    );
    return e;
  });
  const arms = [-1, 1].map((k) => {
    const a = grp(b, k * 0.42, 0.62, -0.08);
    mesh(a, part(ball(0.14, 10), fur, at(0, -0.02, -0.24, 0.8, 0.8, 1.9)), kit.soft);
    return a;
  });
  const root = grp(b, 0, 0.3, 0.42),
    tail: THREE.Group[] = [];
  let q = root;
  for (let i = 0; i < 4; i++) {
    mesh(q, part(ball(0.2 + i * 0.045, 12), fur, at(0, 0, 0.12)), kit.soft);
    tail.push(q);
    q = grp(q, 0, 0.02, 0.2);
  }
  return { b, h, ears, tail, arms };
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
export function carFig(scene: THREE.Object3D, kit: Kit, flameM: THREE.Material): CarFig {
  const root = grp(scene),
    hull = grp(root),
    M = kit.car;
  mesh(
    hull,
    join([
      part(wedge(1.9, 0.62, 3.7, 0.82, 0.82, 0.02), W1, at(0, 0.62, 0)),
      part(wedge(1.3, 0.36, 1.5, 0.8, 0.8, 0), G1, at(0, 0.6, -1.75)),
      part(box(2.02, 0.16, 3.3), INK, at(0, 0.36, 0.05)),
      ...both((k) => [
        part(box(0.18, 0.3, 2.0), G2, at(k * 0.93, 0.62, 0.15)),
        part(box(0.1, 0.55, 0.12), INK, at(k * 0.72, 1.2, 1.72)),
        part(cyl(0.27, 0.33, 0.6), INK, at(k * 0.42, 0.66, 1.9, 1, 1, 1, PI / 2)),
        part(ball(0.2, 12), '#ffffff', at(k * 0.55, 0.66, -1.75, 1, 1, 0.5)),
      ]),
      part(cyl(0.52, 0.46, 0.2, 18), INK, at(0, 0.95, -0.2)),
      part(box(1.5, 0.12, 0.8), G2, at(0, 0.92, 1.15)),
      part(ringG(0.62, 0.05, PI), G2, at(0, 0.95, 0.68)),
      part(wedge(2.1, 0.1, 0.52, 1, 1, 0), W1, at(0, 1.48, 1.78)),
      part(ringG(0.2, 0.035), INK, at(0, 1.28, -0.72, 1, 1, 1, -0.5)),
    ]),
    M,
  );
  const wheels = [
    [-0.95, 0.4, -1.2, 0.4, 0.34],
    [0.95, 0.4, -1.2, 0.4, 0.34],
    [-0.98, 0.47, 1.2, 0.47, 0.46],
    [0.98, 0.47, 1.2, 0.47, 0.46],
  ].map(([x, y, z, r, w]) => {
    const s = grp(root, x, y, z);
    return { s, m: mesh(s, wheelG(r, w), M) };
  });
  const dora = chin(grp(hull, 0, 0.78, -0.12), kit, CREAM, 0.92, RUBY),
    enzoRoot = grp(hull, 0, 0.98, 1.12),
    enzo = chin(enzoRoot, kit, GREY, 0.86, INK);
  // what is bolted on
  const on = (g: Geo) => {
      const o = grp(hull);
      mesh(o, g, M);
      o.visible = false;
      return o;
    },
    parts: Record<string, THREE.Object3D> = {
      burner: on(
        join([
          part(cyl(0.42, 0.5, 0.95, 16), G2, at(0, 1.0, 1.95, 1, 1, 1, PI / 2)),
          part(cyl(0.52, 0.52, 0.16, 16), W1, at(0, 1.0, 2.38, 1, 1, 1, PI / 2)),
        ]),
      ),
      nose: on(
        join([
          part(cone(0.42, 2.1, 14), W1, at(0, 0.66, -3.1, 1, 1, 1, -PI / 2)),
          part(ringG(0.44, 0.07), INK, at(0, 0.66, -2.05)),
          part(ball(0.13, 10), INK, at(0, 0.66, -4.1)),
        ]),
      ),
      horns: on(
        join(
          both((k) => [
            part(ringG(0.62, 0.17, 4.2), W1, at(k * 1.02, 0.95, -1.9, 1, 1, 1, 0, k * 1.2, k > 0 ? -0.6 : PI - 3.6)),
            part(cone(0.17, 0.7, 10), W1, at(k * 1.15, 0.75, -2.65, 1, 1, 1, -PI / 2, 0, k * 0.2)),
            part(box(0.3, 0.3, 0.5), G2, at(k * 0.72, 0.68, -1.6)),
          ]),
        ),
      ),
      keel: on(
        join([
          part(wedge(0.16, 1.0, 2.4, 0.6, 0.5), W1, at(0, 1.95, 1.75)),
          part(box(0.5, 0.1, 1.3), INK, at(0, 1.5, 1.8)),
          ...both((k) => [part(box(0.1, 0.34, 2.6), W1, at(k * 1.04, 0.3, 0.1))]),
        ]),
      ),
      spurs: on(
        join(
          both((k) =>
            [0, 1, 2, 3, 4, 5].map((i) =>
              part(
                cone(0.12, 0.46, 6),
                W1,
                at(k * 1.3, 0.47 + Math.sin((i * PI) / 3) * 0.24, 1.2 + Math.cos((i * PI) / 3) * 0.24, 1, 1, 1, 0, 0, (-k * PI) / 2),
              ),
            ),
          ),
        ),
      ),
      bell: grp(hull, 0, 0, 0),
      fan: grp(hull, 0, 1.0, 1.55),
    };
  const bell = grp(parts.bell, 0, 2.55, 1.75);
  mesh(
    parts.bell,
    join([...both((k) => [part(box(0.07, 1.2, 0.07), INK, at(k * 0.42, 2.05, 1.75))]), part(box(0.95, 0.08, 0.1), INK, at(0, 2.65, 1.75))]),
    M,
  );
  mesh(bell, join([part(cyl(0.13, 0.36, 0.5, 16), W1, at(0, -0.32, 0)), part(ball(0.1, 10), INK, at(0, -0.6, 0))]), M);
  const fan: THREE.Group[] = [],
    blade = join([
      part(box(0.3, 1.9, 0.05), W1, at(0, 1.1, 0)),
      part(cyl(0.27, 0.27, 0.06), W1, at(0, 2.05, 0, 1, 1, 1, PI / 2)),
      part(cyl(0.14, 0.14, 0.09, 12), INK, at(0, 2.05, 0, 1, 1, 1, PI / 2)),
    ]);
  for (let i = 0; i < 7; i++) {
    const b = grp(parts.fan);
    mesh(b, blade, M);
    fan.push(b);
  }
  parts.bell.visible = parts.fan.visible = false;
  const flameG = new THREE.ConeGeometry(0.34, 1, 14, 6, true).rotateX(PI / 2).translate(0, 0, 0.5),
    flames = [-0.42, 0.42, 0].map((x, i) => {
      const o = new THREE.Mesh(flameG, flameM);
      o.position.set(x, i > 1 ? 1.0 : 0.66, i > 1 ? 2.45 : 2.15);
      o.frustumCulled = false;
      hull.add(o);
      return o;
    });
  root.scale.setScalar(0.86);
  return { root, hull, wheels, dora, enzo, enzoRoot, flames, parts, fan, bell };
}

// ---------------------------------------------------------------- the rivals. Each has a cart of its own, a body, a head that finds you, and one thing that moves
export interface RivalFig {
  root: THREE.Group;
  hull: THREE.Group;
  wheels: { s: THREE.Group; m: THREE.Mesh }[];
  head: THREE.Group;
  tick: (o: { t: number; fan: number; knocked: number; near: number; mood: number }) => void;
  lamp?: THREE.PointLight;
}
export function rivalFig(scene: THREE.Object3D, who: Who, kit: Kit, glow: THREE.Material): RivalFig {
  const root = grp(scene),
    hull = grp(root),
    M = kit.car,
    F = kit.soft,
    eyes = (x: number, y: number, z: number, r = 0.15): Geo[] =>
      both((k) => [part(ball(r, 12), '#ffffff', at(k * x, y, z)), part(ball(r * 0.5, 8), INK, at(k * x * 1.05, y, z - r * 0.72))]);
  const cart = (w: number, l: number, body: string, trim: string) =>
    join([
      part(wedge(w, 0.6, l, 0.62, 0.8, 0), body, at(0, 0.62, 0)),
      part(wedge(w * 0.58, 0.34, 1.7, 0.6, 0.7, 0), trim, at(0, 0.6, -l * 0.56)),
      part(box(w * 1.3, 0.12, 0.6), trim, at(0, 0.5, -l * 0.47)),
      ...both((k) => [part(box(0.14, 0.24, l * 0.74), trim, at(k * w * 0.48, 0.5, 0.2))]),
      part(cyl(0.3, 0.38, 0.7, 12), G2, at(0, 0.8, l * 0.52, 1, 1, 1, PI / 2)),
    ]);
  const wheel = (list: number[][]) =>
      list.map(([x, y, z, r]) => {
        const s = grp(root, x, y, z);
        return { s, m: mesh(s, wheelG(r, 0.42), M) };
      }),
    four = (w = 1, z = 1.55) =>
      wheel([
        [-w, 0.42, -z, 0.42],
        [w, 0.42, -z, 0.42],
        [-w - 0.02, 0.5, z, 0.5],
        [w + 0.02, 0.5, z, 0.5],
      ]);
  let wheels: RivalFig['wheels'] = [],
    head = grp(hull, 0, 1.6, -0.3),
    tick: RivalFig['tick'] = () => {},
    lamp: THREE.PointLight | undefined;
  if (who === 'slipper') {
    // a snail with rockets strapped to the shell
    mesh(
      hull,
      join([
        part(wedge(1.5, 0.45, 3.9, 0.9, 0.8), G1, at(0, 0.45, 0)),
        part(ball(0.55, 14), G1, at(0, 0.75, -1.35, 0.9, 0.8, 1.3)),
        ...both((k) => [
          part(cyl(0.22, 0.22, 1.5, 12), W1, at(k * 0.95, 1.1, 0.7, 1, 1, 1, PI / 2)),
          part(cone(0.22, 0.45, 12), INK, at(k * 0.95, 1.1, -0.25, 1, 1, 1, -PI / 2)),
        ]),
      ]),
      F,
    );
    const shell = grp(hull, 0, 1.35, 0.45);
    mesh(
      shell,
      join([
        part(ball(1.0, 20), G2, at(0, 0, 0, 0.72, 1, 1)),
        ...both((k) => [
          part(ringG(0.62, 0.12), W1, at(k * 0.56, 0, 0, 1, 1, 1, 0, PI / 2)),
          part(ringG(0.3, 0.11), W1, at(k * 0.68, 0.05, 0, 1, 1, 1, 0, PI / 2)),
        ]),
      ]),
      F,
    );
    head.position.set(0, 1.25, -1.7);
    mesh(head, join([part(ball(0.4, 14), G1), part(ball(0.06, 6), INK, at(0, -0.05, -0.4, 2.6, 0.6, 1))]), F);
    const stalks = [-1, 1].map((k) => {
      const s = grp(head, k * 0.18, 0.25, -0.1);
      mesh(
        s,
        join([
          part(cyl(0.06, 0.08, 0.8, 8), G1, at(0, 0.4, 0)),
          part(ball(0.2, 12), '#ffffff', at(0, 0.85, 0)),
          part(ball(0.1, 8), INK, at(0, 0.87, -0.14)),
        ]),
        F,
      );
      return s;
    });
    wheels = four(0.95, 1.3);
    tick = (o) => {
      stalks.forEach((s, i) =>
        s.rotation.set(0.25 + Math.sin(o.t * 7 + i) * 0.12 + o.near * 0.5, 0, (i ? -1 : 1) * (0.22 + 0.1 * Math.sin(o.t * 5))),
      );
      shell.rotation.x = Math.sin(o.t * 9) * 0.05 - o.knocked * 0.6;
    };
  } else if (who === 'fandango') {
    // a peacock
    mesh(hull, cart(1.9, 4.6, '#5a616d', W1), M);
    wheels = four();
    const bird = grp(hull, 0, 0.95, -0.2);
    mesh(bird, join([part(ball(0.55, 16), INK, at(0, 0.35, 0, 0.95, 1, 1.1)), part(ball(0.36, 12), W1, at(0, 0.3, -0.28))]), F);
    const neck = grp(bird, 0, 0.65, -0.12);
    mesh(neck, part(cyl(0.13, 0.2, 0.8, 10), INK, at(0, 0.4, 0)), F);
    hull.remove(head);
    head = grp(neck, 0, 0.9, 0);
    mesh(
      head,
      join([
        part(ball(0.33, 16), INK),
        part(cone(0.15, 0.6), W1, at(0, -0.05, -0.5, 1, 1, 1, -PI / 2)),
        ...eyes(0.2, 0.09, -0.22),
        ...[-1, 0, 1].map((k) => part(cone(0.06, 0.55, 6), W1, at(k * 0.12, 0.5, 0.06, 1, 1, 1, 0.3, 0, -k * 0.4))),
      ]),
      F,
    );
    const fan = grp(hull, 0, 1.0, 1.0),
      blades: THREE.Group[] = [],
      g = join([
        part(box(0.34, 3.0, 0.05), W1, at(0, 1.7, 0)),
        part(cyl(0.36, 0.36, 0.06), W1, at(0, 3.2, 0, 1, 1, 1, PI / 2)),
        part(cyl(0.2, 0.2, 0.09, 12), INK, at(0, 3.2, 0, 1, 1, 1, PI / 2)),
        part(box(0.1, 2.2, 0.08), G2, at(0, 1.5, 0)),
      ]);
    for (let i = 0; i < 9; i++) {
      const b = grp(fan);
      mesh(b, g, M);
      blades.push(b);
    }
    tick = (o) => {
      blades.forEach((b, i) => {
        const q = (i - 4) / 4;
        b.rotation.set(0.25 + (1 - o.fan) * 0.95, 0, -q * 1.35 * o.fan + Math.sin(o.t * (o.fan > 0.7 ? 7 : 22) + i) * 0.04);
        b.scale.setScalar(0.72 + 0.35 * o.fan);
      });
      neck.rotation.set(o.fan > 0.7 ? -0.1 + Math.sin(o.t * 6) * 0.14 : 0.35, 0, Math.sin(o.t * (o.fan > 0.7 ? 3 : 15)) * 0.12);
    };
  } else if (who === 'nib') {
    // a wren in a paper dart of a thing, with a weather vane that is always wrong
    mesh(
      hull,
      join([
        part(wedge(1.1, 0.4, 3.0, 0.5, 0.7), W1, at(0, 0.5, 0)),
        ...both((k) => [part(wedge(1.6, 0.07, 1.0, 0.5, 0.6), G1, at(k * 1.1, 0.6, 0.7, 1, 1, 1, 0, k * -0.4, k * 0.2))]),
        part(ball(0.42, 14), G2, at(0, 1.1, -0.1, 1, 0.95, 1.15)),
        part(ball(0.3, 12), W1, at(0, 1.03, -0.32)),
      ]),
      F,
    );
    wheels = wheel([
      [-0.7, 0.34, -1.1, 0.34],
      [0.7, 0.34, -1.1, 0.34],
      [0, 0.4, 1.2, 0.4],
    ]);
    head.position.set(0, 1.58, -0.28);
    mesh(
      head,
      join([part(ball(0.32, 14), G2), part(cone(0.08, 0.4, 6), INK, at(0, 0, -0.45, 1, 1, 1, -PI / 2)), ...eyes(0.16, 0.08, -0.22, 0.12)]),
      F,
    );
    const vane = grp(hull, 0, 1.4, 1.3);
    mesh(
      vane,
      join([
        part(cyl(0.03, 0.03, 1.8, 6), INK, at(0, 0.3, 0)),
        part(box(0.05, 0.1, 1.4), W1, at(0, 1.2, 0)),
        part(box(0.05, 0.5, 0.5), W1, at(0, 1.2, 0.8)),
        part(cone(0.14, 0.4, 6), INK, at(0, 1.2, -0.85, 1, 1, 1, -PI / 2)),
      ]),
      M,
    );
    const wings = [-1, 1].map((k) => {
      const w = grp(hull, k * 0.36, 1.2, 0);
      mesh(w, part(ball(0.3, 10), G1, at(k * 0.22, 0, 0.1, 1.2, 0.25, 1)), F);
      return w;
    });
    tick = (o) => {
      vane.rotation.y = Math.sin(o.t * 3.1) * 2 + o.t * o.knocked * 20;
      wings.forEach((w, i) => {
        w.rotation.z = (i ? 1 : -1) * Math.sin(o.t * 40) * (0.3 + o.knocked);
      });
      head.rotation.z = Math.round(Math.sin(o.t * 2.3) * 2) * 0.22;
    };
  } else if (who === 'clatter') {
    // a magpie towing a heap of other people's things
    mesh(
      hull,
      join([
        part(wedge(1.7, 0.5, 2.6, 0.8, 0.8), G3, at(0, 0.6, -0.5)),
        part(box(1.9, 0.7, 1.5), G2, at(0, 0.85, 1.4)),
        part(ball(0.5, 14), INK, at(0, 1.3, -0.5, 0.95, 1, 1.25)),
        part(ball(0.36, 12), W1, at(0, 1.18, -0.76)),
        part(cone(0.22, 1.5, 6), INK, at(0, 1.35, 0.6, 1, 1, 0.4, PI / 2 + 0.3)),
      ]),
      F,
    );
    wheels = four(0.95, 1.5);
    const heap = grp(hull, 0, 1.25, 1.4);
    mesh(
      heap,
      join([
        part(cyl(0.4, 0.3, 0.35, 12), W1, at(-0.45, 0.15, 0, 1, 1, 1, 0.4)),
        part(ringG(0.32, 0.07), G1, at(0.4, 0.25, 0.1, 1, 1, 1, 0.8)),
        part(ball(0.35, 12), W1, at(0.1, 0.2, -0.3)),
        part(box(0.08, 0.9, 0.08), INK, at(0.55, 0.5, -0.2, 1, 1, 1, 0, 0, -0.4)),
        part(ball(0.16, 8), W1, at(0.72, 0.95, -0.2)),
        part(cyl(0.12, 0.34, 0.5, 10), G1, at(-0.2, 0.55, 0.25, 1, 1, 1, 0.3, 0, 0.5)),
      ]),
      M,
    );
    const loot = mesh(
      heap,
      join(
        [0, 1, 2, 3, 4, 5].map((i) =>
          part(cyl(0.2, 0.2, 0.06, 12), W1, at(Math.sin(i * 2.4) * 0.5, 0.35 + i * 0.05, Math.cos(i * 2.4) * 0.4, 1, 1, 1, i, 0, i)),
        ),
      ),
      glow,
    );
    loot.castShadow = false;
    head.position.set(0, 2.0, -0.85);
    mesh(
      head,
      join([part(ball(0.34, 14), INK), part(cone(0.12, 0.6), G1, at(0, -0.03, -0.5, 1, 1, 1, -PI / 2)), ...eyes(0.19, 0.1, -0.22)]),
      F,
    );
    tick = (o) => {
      heap.rotation.set(Math.sin(o.t * 13) * 0.05, 0, Math.sin(o.t * 11) * 0.06);
      heap.position.y = 1.25 + Math.abs(Math.sin(o.t * 14)) * 0.08 + o.knocked * 0.6;
      head.rotation.x = Math.max(0, Math.sin(o.t * 6)) * 0.3;
    };
  } else if (who === 'wick') {
    // a moth who drives with a lantern on a pole
    mesh(
      hull,
      join([
        part(wedge(1.3, 0.45, 3.4, 0.6, 0.8), G2, at(0, 0.55, 0)),
        part(ball(0.4, 14), W1, at(0, 1.2, 0, 1, 1.2, 1)),
        part(ball(0.5, 14), G1, at(0, 0.95, 0.5, 0.9, 0.8, 1.4)),
        part(cyl(0.05, 0.05, 2.6, 6), INK, at(0, 1.6, -1.9, 1, 1, 1, -0.75)),
      ]),
      F,
    );
    wheels = four(0.85, 1.4);
    head.position.set(0, 1.85, -0.1);
    mesh(
      head,
      join([
        part(ball(0.33, 14), W1),
        ...eyes(0.18, 0.04, -0.24, 0.17),
        ...both((k) => [part(cone(0.1, 0.8, 5), G2, at(k * 0.24, 0.5, -0.05, 1, 1, 0.3, -0.3, 0, -k * 0.5))]),
      ]),
      F,
    );
    const wings = [-1, 1].map((k) => {
      const w = grp(hull, k * 0.3, 1.35, 0.25);
      mesh(
        w,
        join([
          part(ball(1, 16), G1, at(k * 0.95, 0.1, 0.2, 1, 0.05, 0.75)),
          part(ball(0.35, 12), INK, at(k * 1.2, 0.12, 0.2, 1, 0.12, 0.8)),
          part(ball(0.7, 14), G2, at(k * 0.7, 0, 0.95, 1, 0.05, 0.7)),
        ]),
        F,
      );
      return w;
    });
    const lan = grp(hull, 0, 2.5, -2.85);
    mesh(lan, join([part(cyl(0.3, 0.3, 0.08, 8), INK, at(0, 0.34, 0)), part(cyl(0.3, 0.3, 0.08, 8), INK, at(0, -0.34, 0))]), M);
    const fl = mesh(lan, part(ball(0.27, 12), W1), glow);
    fl.castShadow = false;
    lamp = new THREE.PointLight('#ffc256', 0, 60, 1.4);
    lan.add(lamp);
    tick = (o) => {
      wings.forEach((w, i) => {
        w.rotation.z = (i ? 1 : -1) * (0.25 + Math.sin(o.t * (9 + o.near * 12)) * 0.42);
      });
      lan.rotation.set(Math.sin(o.t * 4) * 0.25, 0, Math.sin(o.t * 5.3) * 0.3 + o.knocked * Math.sin(o.t * 24));
    };
  } else if (who === 'ballast') {
    // a walrus in a barge
    mesh(
      hull,
      join([
        part(wedge(2.0, 0.7, 4.6, 0.85, 0.85), '#4c5360', at(0, 0.62, 0)),
        part(box(2.6, 1.0, 1.4), W1, at(0, 0.9, 1.5)),
        part(box(2.7, 0.35, 0.5), G2, at(0, 0.6, -2.2)),
        part(ball(0.75, 16), G2, at(0, 1.45, 0.1, 1.2, 0.9, 1)),
        ...both((k) => [part(cyl(0.18, 0.22, 1.3, 10), INK, at(k * 0.8, 1.9, 1.7))]),
      ]),
      M,
    );
    wheels = four(1.15, 1.6);
    head.position.set(0, 2.1, -0.25);
    mesh(
      head,
      join([
        part(ball(0.62, 16), G2, at(0, 0, 0, 1.1, 0.95, 1)),
        part(ball(0.34, 12), W1, at(0, -0.12, -0.5, 1.5, 0.7, 0.8)),
        ...both((k) => [part(cone(0.09, 0.75), W1, at(k * 0.25, -0.6, -0.6, 1, 1, 1, PI))]),
        ...eyes(0.27, 0.22, -0.5, 0.11),
      ]),
      F,
    );
    tick = (o) => {
      head.position.y = 2.1 + Math.sin(o.t * 5) * 0.04;
      hull.rotation.z = Math.sin(o.t * 2) * 0.03;
      head.rotation.x = -o.knocked * 0.3;
    };
  } else if (who === 'thunder') {
    // an old ram with a cloud for a fleece
    mesh(
      hull,
      join([
        part(wedge(2.1, 0.8, 4.9, 0.7, 0.8), G3, at(0, 0.7, 0)),
        part(box(2.9, 0.3, 0.6), W1, at(0, 0.55, -2.4)),
        ...both((k) => [part(cyl(0.3, 0.4, 1.4, 12), INK, at(k * 0.8, 1.1, 2.1, 1, 1, 1, PI / 2 - 0.3))]),
      ]),
      M,
    );
    const fleece = grp(hull, 0, 1.5, 0.35);
    mesh(
      fleece,
      join(
        [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) =>
          part(ball(0.62, 12), W1, at(Math.sin(i * 2.4) * 0.62, 0.15 + (i % 3) * 0.26, Math.cos(i * 2.4) * 0.72)),
        ),
      ),
      F,
    );
    wheels = four(1.15, 1.75);
    head.position.set(0, 2.05, -0.85);
    mesh(
      head,
      join([
        part(ball(0.52, 14), '#3a4150', at(0, 0, 0, 0.9, 1, 1.2)),
        part(cyl(0.34, 0.2, 0.7, 12), G1, at(0, -0.18, -0.55, 1, 1, 1, PI / 2)),
        ...both((k) => [part(ringG(0.52, 0.17, 4.6), W1, at(k * 0.75, 0.1, 0.1, 1, 1, 1, 0, k * 0.9, k > 0 ? -1.2 : 0.2))]),
        ...eyes(0.27, 0.16, -0.5, 0.12),
      ]),
      F,
    );
    tick = (o) => {
      fleece.scale.set(1 + Math.sin(o.t * 6) * 0.03, 1 + Math.sin(o.t * 6 + 1) * 0.05, 1);
      head.rotation.x = o.near * 0.45 + o.knocked * 0.4;
    };
  } else {
    // Quicksilver: a swallow, all line
    mesh(
      hull,
      join([
        part(ball(0.6, 18), W1, at(0, 0.75, 0, 0.75, 0.5, 3.4)),
        part(ball(0.4, 14), G1, at(0, 0.95, -0.4, 0.8, 0.8, 1.6)),
        ...both((k) => [part(cone(0.16, 2.0, 5), W1, at(k * 0.55, 0.8, 2.4, 1, 1, 0.3, PI / 2, 0, k * 0.28))]),
      ]),
      M,
    );
    const wings = [-1, 1].map((k) => {
      const w = grp(hull, k * 0.4, 0.85, 0.1);
      mesh(w, part(wedge(3.4, 0.08, 1.1, 0.7, 0.4), W1, at(k * 1.7, 0, 0.5, 1, 1, 1, 0, k * -0.45, 0)), M);
      return w;
    });
    wheels = wheel([
      [-0.5, 0.3, -1.3, 0.3],
      [0.5, 0.3, -1.3, 0.3],
      [0, 0.34, 1.4, 0.34],
    ]);
    head.position.set(0, 1.2, -1.2);
    mesh(
      head,
      join([
        part(ball(0.3, 14), G3, at(0, 0, 0, 0.9, 0.85, 1.2)),
        part(cone(0.07, 0.34, 6), INK, at(0, -0.03, -0.48, 1, 1, 1, -PI / 2)),
        ...eyes(0.17, 0.06, -0.2, 0.09),
      ]),
      F,
    );
    tick = (o) => {
      wings.forEach((w, i) => {
        w.rotation.z = (i ? 1 : -1) * (0.12 + Math.sin(o.t * 3) * 0.06 - o.knocked * 0.5);
      });
    };
  }
  return { root, hull, wheels, head, tick, lamp };
}
/** which way a head turns to look at something, never further than a neck goes */
export const gaze = (dx: number, ds: number, facing: number) => {
  const l = Math.atan2(dx, ds) - facing;
  return clamp(Math.atan2(Math.sin(l), Math.cos(l)), -2.6, 2.6);
};

// ---------------------------------------------------------------- her head: the road runs up the neck and over the brow
export function headFig(scene: THREE.Object3D) {
  const head = grp(scene),
    jaw = new THREE.Group(),
    mat = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.7 }),
    A = '#8a919d',
    B = '#b9bfc9',
    D = '#4a505c',
    DARK = '#12151c';
  const add = (p: THREE.Object3D, geo: Geo, m: THREE.Material = mat) => mesh(p, geo, m);
  add(
    head,
    join([
      part(cyl(15, 13, 9, 16), D, at(0, -14.4, 2, 1.42, 1, 0.98, PI / 2)),
      part(wedge(35, 22, 52, 0.7, 0.92, 4), A, at(0, -13.4, -24)),
      part(wedge(24, 13, 32, 0.8, 0.9, 2), B, at(0, -11.6, -58)),
      ...both((k) => [
        part(ball(3.4, 12), B, at(k * 6.2, -7.6, -71, 1, 0.8, 1.2)),
        part(ball(1.5, 10), DARK, at(k * 6.6, -8, -74.4, 1.2, 0.8, 0.6)),
        part(cone(3.4, 40, 9), B, at(k * 19, 12, 12, 1, 1, 1, 0.95, 0, -k * 0.5)),
        part(cone(2.4, 26), B, at(k * 23, -4, 12, 1, 1, 1, 1.0, 0, -k * 1.05)),
        part(cone(2.2, 22), B, at(k * 21, -15, 10, 1, 1, 1, 1.0, 0, -k * 1.5)),
        part(ball(8.4, 18), D, at(k * 11.5, -4.4, -39, 1, 1, 0.9)),
        part(box(13, 3.2, 9), B, at(k * 11.5, 2.2, -42, 1, 1, 1, 0.35, 0, k * 0.34)),
        ...[0, 1, 2, 3, 4].map((i) =>
          part(cone(1.6, 7.5 - i * 0.6 + (i === 4 ? 3 : 0), 6), '#e8ebf0', at(k * (10.4 - i * 0.5), -20.5, -46 - i * 6, 1, 1, 1, PI)),
        ),
      ]),
    ]),
  );
  const eyeM = new THREE.MeshBasicNodeMaterial({ color: GOLD.clone().multiplyScalar(1.7) }),
    pup = new THREE.MeshBasicNodeMaterial({ color: '#0b0c10' }),
    lids: THREE.Mesh[] = [];
  for (const k of [-1, 1]) {
    const e = add(head, ball(6.6, 20), eyeM);
    e.position.set(k * 11.7, -4.4, -42.5);
    e.castShadow = false;
    lids.push(e);
    const q = add(head, ball(2.6, 12), pup);
    q.position.set(k * 11.4, -4.6, -48);
    q.scale.set(0.7, 1.9, 0.7);
  }
  const throat = add(head, ball(6, 16), eyeM);
  throat.position.set(0, -24, -20);
  throat.castShadow = false;
  add(
    jaw,
    join([
      part(wedge(25, 8, 62, 0.9, 0.96, 0), D, at(0, -4, -34)),
      part(wedge(17, 3, 44, 0.8, 0.9, 0), '#8d6a62', at(0, 0.6, -32)),
      ...both((k) => [0, 1, 2, 3].map((i) => part(cone(1.4, 7, 6), '#e8ebf0', at(k * 10, 3, -38 - i * 7)))),
    ]),
  );
  jaw.position.set(0, -23, -8);
  head.add(jaw);
  return { head, jaw, lids, throat, mat };
}
