// Lend Me Your Thunder: black sand, sea and sky, the masts and the stones between the islands, by night, by lightning and by day.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BOAT, STALL } from './thunder-game.js';
import { HOT, U, basaltMaterial, clearOf, fallMaterial, foamMaterial, growMaterial, rainMesh, sandMaterial, seaNode, skyNode, wetMaterial, woodMaterial } from './thunder-paint.js';
import { bridgeX, roomOf, zOf, type Game } from './thunder-state.js';
/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
const { uniform, vec3, mix, fract, smoothstep, positionLocal, mx_noise_float, length, uv } = TSL as N;
export { HOT, U, clearOf };
/** the masts are low, so that a lamp does not hang before the crowd behind it */
export const MAST = 0.72,
  LAMP = 6.5 * MAST;
const PI = Math.PI,
  mat = (x: number, y: number, z: number, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) =>
    new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)),
  bare = (g: THREE.BufferGeometry) => {
    const q = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal') q.deleteAttribute(k);
    return q;
  };
export const join = (l: [THREE.BufferGeometry, THREE.Matrix4?][]) =>
  mergeGeometries(
    l.map(([g, m]) => {
      const q = bare(g);
      if (m) q.applyMatrix4(m);
      return q;
    }),
  );
export { mat };
/** a rod between two points */
export const bar = (a: number[], b: number[], r0: number, r1 = r0, n = 7): [THREE.BufferGeometry, THREE.Matrix4] => {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
    l = d.length();
  return [
    new THREE.CylinderGeometry(r1, r0, l, n),
    new THREE.Matrix4().compose(new THREE.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1)),
  ];
};
/** a table of basalt, its top on zero: columns all round, broken off at different heights, `deep` down to the water */
export function table(r: number, n: number, deep = 3) {
  const g = join([
    [new THREE.CylinderGeometry(r, r * 1.06, deep, 40), mat(0, -deep / 2, 0)],
    ...Array.from({ length: n * 2 }, (_, i): [THREE.BufferGeometry, THREE.Matrix4] => {
      const a = (i / (n * 2)) * PI * 2,
        w = (r * PI) / n / 1.7,
        // the outer ring is broken off lower
        out = i % 2,
        h = deep + (out ? -1.2 - ((i * 37) % 11) * 0.12 * Math.min(3, deep) : ((i * 53) % 7) * 0.05);
      return [new THREE.CylinderGeometry(w, w * 1.08, h, 6), mat(Math.cos(a) * r * (out ? 1.09 : 1), h / 2 - deep, Math.sin(a) * r * (out ? 1.09 : 1), 1, 1, 1, 0, i)];
    }),
  ])!;
  g.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(0.4), 1));
  return g;
}
const STONES = 9,
  clamp01 = (v: number) => Math.max(0, Math.min(1, v));
export class Land {
  sky: THREE.Mesh;
  sea: THREE.Mesh;
  /** the colour of the sea, for whoever has some of their own */ water: N;
  private sand: N;
  rock: N;
  private foam: N;
  private wet: N;
  wood: N;
  private grass: N;
  private bloom: N;
  private fall: N;
  rain: THREE.Mesh;
  private meadow: THREE.Mesh[] = [];
  /** shallow water seen from far: turquoise that fades out */ private shoal: N;
  group = new THREE.Group();
  private stones: THREE.InstancedMesh;
  private masts: { o: THREE.Group; lamps: THREE.Mesh; glow: { value: number }; x: number; z: number; tall: number }[] = [];
  private pools: THREE.Mesh[] = [];
  private stall = new THREE.Group();
  private boat = new THREE.Group();
  private M = new THREE.Matrix4();
  private stoneUp: number[] = [];
  key = '';
  constructor(private S: THREE.Scene) {
    const sm: N = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, fog: false });
    sm.colorNode = skyNode();
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(900, 40, 20), sm);
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -10;
    const em: N = new THREE.MeshBasicNodeMaterial({ fog: false });
    em.colorNode = this.water = seaNode();
    this.sea = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800).rotateX(-PI / 2), em);
    this.sea.position.y = -1.1;
    this.sand = sandMaterial();
    this.rock = basaltMaterial();
    this.wood = woodMaterial();
    this.shoal = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
    this.shoal.colorNode = vec3(0.12, 0.6, 0.57);
    this.shoal.opacityNode = smoothstep(1, 0.42, length(uv().sub(0.5)).mul(2)).mul(0.75).mul(U.day);
    this.foam = foamMaterial();
    this.wet = wetMaterial();
    this.grass = growMaterial(false);
    this.bloom = growMaterial(true);
    this.fall = fallMaterial();
    this.rain = rainMesh();
    const stone = new THREE.CylinderGeometry(2.7, 2.3, 1.4, 9);
    this.stones = new THREE.InstancedMesh(stone, this.sand, STONES * 2);
    this.stones.frustumCulled = false;
    this.stones.receiveShadow = true;
    this.stones.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.props();
    S.add(this.sky, this.sea, this.group, this.stones, this.stall, this.boat, this.rain);
  }
  /** what the people of an island have by day: a stall under a cloth, and a boat to go on with */
  private props() {
    const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d),
      cloth: N = new THREE.MeshStandardNodeMaterial({ roughness: 0.95, side: THREE.DoubleSide }),
      stripe: N = smoothstep(0.46, 0.5, fract(positionLocal.x.mul(0.95)).sub(0.5).abs().mul(2)),
      weave: N = mx_noise_float(positionLocal.mul(vec3(26, 3, 26))).mul(0.06).add(1);
    // the colours of the sea and of old linen: coral and mustard belong to the two of them
    cloth.colorNode = mix(vec3(0.82, 0.77, 0.66), vec3(0.16, 0.42, 0.45), stripe).mul(weave);
    const jar: N = new THREE.MeshStandardNodeMaterial({ roughness: 0.1, color: '#9fd8cf', emissive: '#10302b' }),
      planks = (n: number, w: number, h: number, d: number, y: number, z: number) => Array.from({ length: n }, (_, i): [THREE.BufferGeometry, THREE.Matrix4] => [box((w / n) * 0.95, h, d), mat(((i + 0.5) / n - 0.5) * w, y + ((i * 7) % 3) * 0.015, z, 1, 1, 1, 0, 0, (((i * 5) % 3) - 1) * 0.012)]),
      s = new THREE.Mesh(
        join([
          // a counter of planks, crooked posts, a crate and a coil of rope beside it
          ...planks(7, 5, 1.05, 0.12, 0.55, 0.66),
          ...Array.from({ length: 3 }, (_, i): [THREE.BufferGeometry, THREE.Matrix4] => [box(5.3, 0.12, 0.5), mat(0, 1.18, -0.5 + i * 0.52, 1, 1, 1, 0, (i - 1) * 0.006)]),
          bar([-2.45, 0, -0.9], [-2.38, 4.25, -0.86], 0.12, 0.08),
          bar([2.4, 0, -0.9], [2.46, 4.25, -0.9], 0.12, 0.08),
          bar([-2.4, 0, 0.9], [-2.46, 3.45, 0.94], 0.12, 0.08),
          bar([2.45, 0, 0.9], [2.38, 3.45, 0.9], 0.12, 0.08),
          bar([-2.7, 4.2, -0.88], [2.7, 4.2, -0.88], 0.07),
          bar([-2.7, 3.42, 0.92], [2.7, 3.42, 0.92], 0.07),
          [box(0.95, 0.8, 0.95), mat(3.3, 0.4, 0.5, 1, 1, 1, 0, 0.3)],
          ...[0, 1, 2].map((i): [THREE.BufferGeometry, THREE.Matrix4] => [new THREE.TorusGeometry(0.42 - i * 0.03, 0.08, 6, 18), mat(-3.2, 0.09 + i * 0.14, 0.7, 1, 1, 1, PI / 2)]),
        ]),
        this.wood,
      );
    // the cloth sags between its poles, and hangs over the front one in scallops
    const sheet = new THREE.PlaneGeometry(5.7, 2.9, 38, 12).rotateX(-PI / 2),
      p = sheet.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        v = (p.getZ(i) + 1.45) / 2.9,
        u = Math.min(1, v / 0.72),
        hang = Math.max(0, (v - 0.72) / 0.28);
      p.setXYZ(i, x, 4.27 - 0.78 * u - Math.sin(u * PI) * 0.2 - Math.cos((x / 5.7) * PI) * 0.06 - hang * (0.36 + 0.16 * Math.abs(Math.sin(x * PI * 0.95))), -0.92 + u * 1.9 + hang * 0.1);
    }
    sheet.computeVertexNormals();
    const roof = new THREE.Mesh(sheet, cloth),
      // what is for sale: jars, a shell, a stem of glass
      ware = new THREE.Mesh(
        join([
          ...[-1.7, -1.2].flatMap((x, i): [THREE.BufferGeometry, THREE.Matrix4][] => [
            [new THREE.CylinderGeometry(0.2, 0.22, 0.5 + i * 0.14, 12), mat(x, 1.5 + i * 0.07, 0.1)],
            [new THREE.CylinderGeometry(0.12, 0.12, 0.12, 10), mat(x, 1.82 + i * 0.14, 0.1)],
          ]),
          [new THREE.SphereGeometry(0.26, 12, 8, 0, PI * 2, 0, PI / 2), mat(0.1, 1.24, 0.25, 1.2, 0.8, 1)],
          bar([1.5, 1.22, 0], [1.54, 1.75, 0.04], 0.06, 0.04, 5),
          bar([1.54, 1.75, 0.04], [1.44, 2.1, 0], 0.04, 0.01, 5),
          bar([1.53, 1.6, 0.02], [1.8, 1.92, 0], 0.03, 0.01, 5),
        ]),
        jar,
      );
    this.stall.add(s, roof, ware);
    // ---- a small boat: a hull of strakes that rises at both ends, three seats, a mast and a sail
    const NU = 22,
      NV = 10,
      hull = new THREE.BufferGeometry(),
      q: number[] = [],
      ix: number[] = [];
    for (let i = 0; i <= NU; i++)
      for (let k = 0; k <= NV; k++) {
        const u = (i / NU) * 2 - 1,
          a = (k / NV) * PI,
          w = 1.35 * Math.pow(1 - Math.pow(Math.abs(u), 2.6), 0.7),
          rise = 0.75 * Math.pow(Math.abs(u), 3),
          // each strake stands out a little over the one below
          lap = 1 + 0.03 * (k % 2);
        q.push(u * 2.9, 1.05 + rise - Math.pow(Math.sin(a), 0.7) * (1.05 + rise * 0.6), -Math.cos(a) * w * lap);
        if (i < NU && k < NV) {
          const o = i * (NV + 1) + k;
          ix.push(o, o + 1, o + NV + 1, o + 1, o + NV + 2, o + NV + 1);
        }
      }
    hull.setAttribute('position', new THREE.Float32BufferAttribute(q, 3));
    hull.setIndex(ix);
    hull.computeVertexNormals();
    const skin = woodMaterial();
    skin.side = THREE.DoubleSide;
    const b = new THREE.Mesh(hull, skin),
      in_ = new THREE.Mesh(join([bar([0.3, 0.1, 0], [0.36, 6, 0], 0.11, 0.06), ...[-1.4, 0, 1.5].map((x): [THREE.BufferGeometry, THREE.Matrix4] => [box(0.42, 0.08, 2.2 - Math.abs(x) * 0.4), mat(x, 0.82, 0)]), bar([0.3, 1.7, 0], [2.9, 1.9, 0.1], 0.05, 0.04), bar([-2.86, 1, 0], [-3.1, 2.4, 0], 0.09, 0.05), bar([2.86, 1, 0], [3.1, 2.4, 0], 0.09, 0.05)]), this.wood),
      sg = new THREE.BufferGeometry(),
      sp: number[] = [],
      si: number[] = [];
    for (let i = 0; i <= 10; i++)
      for (let k = 0; k <= 8; k++) {
        const v = i / 10,
          u = k / 8;
        sp.push(0.42 + u * 2.4 * (1 - v) + v * 0.02, 1.85 + v * 4 + u * 0.1, Math.sin(u * PI) * 0.5 * (1 - v));
        if (i < 10 && k < 8) si.push(i * 9 + k, i * 9 + k + 1, i * 9 + k + 9, i * 9 + k + 1, i * 9 + k + 10, i * 9 + k + 9);
      }
    sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    sg.setIndex(si);
    sg.computeVertexNormals();
    const sail = new THREE.Mesh(sg, cloth);
    this.boat.add(b, in_, sail);
    for (const o of [s, roof, ware, b, in_, sail]) o.castShadow = o.receiveShadow = true;
  }
  /** one island: four floors in a row, the last one for the beast */
  build(g: Game) {
    this.group.visible = this.stones.visible = !g.sail;
    const key = `${g.isle}`;
    if (key !== this.key) {
      this.key = key;
      this.group.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
      this.group.clear();
      this.masts = [];
      for (let i = 0; i < 4; i++) this.floor(g, i);
      this.rocks(g);
      this.green(g);
      if (g.isle === 4) this.chain(g);
      for (let i = 0; i < 3; i++) this.mast(g.masts[i]);
      // two more, for when one is not enough
      for (let i = 0; i < 2; i++) this.mast({ x: 0, z: -9999 });
      this.pools = [];
      for (let i = 0; i < 2; i++) {
        const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2), this.wet);
        q.renderOrder = 1;
        q.visible = false;
        this.group.add(q);
        this.pools.push(q);
      }
    }
    this.stoneUp = Array.from({ length: STONES * 2 }, () => 0);
    for (let i = 0; i < 2; i++) if (g.fight || i < g.room) for (let k = 0; k < STONES; k++) this.stoneUp[i * STONES + k] = 0;
    const o = g.L.fight;
    this.stall.position.set(o.x + STALL.x, 0, zOf(3) + STALL.z - 1.7);
    this.boat.position.set(o.x + BOAT.x + 3.6, -0.6, zOf(3) + BOAT.z);
  }
  private floor(g: Game, i: number) {
    const o = roomOf(g, i),
      zc = zOf(i),
      rim = (k: number, grow = 0): [number, number] => {
        const a = (k / 96) * PI * 2,
          c = Math.cos(a),
          s = Math.sin(a),
          r = Math.pow(Math.abs(c) ** 3 + Math.abs(s) ** 3, -1 / 3),
          w = Math.sin(k * 0.9) * 0.14 + Math.sin(k * 0.37 + i) * 0.2;
        return [c * r * (o.w + grow + w), s * r * (o.d + grow + w)];
      },
      sh = new THREE.Shape(Array.from({ length: 96 }, (_, k) => new THREE.Vector2(rim(k)[0], -rim(k)[1])));
    for (const [x, z, r] of o.holes ?? []) sh.holes.push(new THREE.Path(Array.from({ length: 30 }, (_, k) => new THREE.Vector2(x + Math.cos((-k / 30) * PI * 2) * (r + Math.sin(k * 2.1) * 0.12), -z + Math.sin((-k / 30) * PI * 2) * (r + Math.sin(k * 2.1) * 0.12)))));
    const top = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 1.6, bevelEnabled: false, curveSegments: 1 }).rotateX(-PI / 2).translate(0, -1.6, 0), this.sand);
    top.position.set(o.x, 0, zc);
    top.receiveShadow = true;
    top.userData.size = new THREE.Vector2(o.w, o.d);
    this.group.add(top);
    const p: number[] = [],
      u: number[] = [],
      ix: number[] = [];
    for (let k = 0; k <= 96; k++) {
      const a = rim(k % 96, -0.2),
        b = rim(k % 96, 4.4);
      p.push(o.x + a[0], -0.95, zc + a[1], o.x + b[0], -0.95, zc + b[1]);
      u.push(0, k, 1, k);
      if (k) {
        const q = k * 2;
        ix.push(q - 2, q, q - 1, q - 1, q, q + 1);
      }
    }
    const f = new THREE.BufferGeometry();
    f.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    f.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, k) => (k % 3 === 1 ? 1 : 0)), 3));
    f.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
    f.setIndex(ix);
    const w = new THREE.Mesh(f, this.foam);
    w.renderOrder = 1;
    this.group.add(w);
  }
  /** the road one has come, seen from its end in the sun: four green islands in a bow to the horizon, each with the outline of whoever
   *  slept there: antlers of rock, a dome, a leg of stone, a long back in arches */
  private chain(g: Game) {
    const o = roomOf(g, 3),
      zc = zOf(3),
      all: THREE.BufferGeometry[] = [],
      put = (geo: THREE.BufferGeometry, m: THREE.Matrix4, tone: number) => {
        const q = join([[geo, m]])!;
        q.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(q.attributes.position.count).fill(tone), 1));
        all.push(q);
      },
      col = (x: number, z: number, h: number, r: number, tone: number, tilt = 0) => put(new THREE.CylinderGeometry(r * 0.94, r, h + 3, 6), mat(x, h / 2 - 1.5, z, 1, 1, 1, 0, x * 3 + z, tilt), tone);
    [
      [-62, -74, 17],
      [-26, -128, 20],
      [30, -150, 22],
      [84, -112, 24],
    ].forEach(([dx, dz, r], n) => {
      const x = o.x + dx,
        z = zc + dz;
      put(new THREE.CylinderGeometry(r, r * 1.06, 4, 34), mat(x, 0.2, z, 1, 1, 0.8), 0.72);
      for (let i = 0; i < 40; i++) {
        const a = (i / 40) * PI * 2;
        col(x + Math.cos(a) * r, z + Math.sin(a) * r * 0.8, 1.6 + ((i * 37) % 9) * 0.28, r * 0.09, 0.3 + ((i * 53) % 10) * 0.05);
      }
      if (n === 0)
        for (const s of [-1, 1])
          for (let k = 0; k < 5; k++) col(x + s * (2.5 + k * 1.9), z - 3, 11 + k * 2.2 + (k % 2) * 3.4, 1.15, 0.7, -s * 0.12 * k);
      else if (n === 1) put(new THREE.SphereGeometry(11, 20, 9, 0, PI * 2, 0, PI / 2), mat(x, 1.6, z - 2, 1, 0.95, 0.8), 0.8);
      else if (n === 2) {
        for (let k = 0; k < 5; k++) col(x + Math.sin(k * 2.4) * 1.5, z + Math.cos(k * 2.4) * 1.5, 21 + ((k * 7) % 5) * 1.3, 1.5, 0.65);
        put(new THREE.CylinderGeometry(5.6, 2.6, 2.6, 9), mat(x, 23, z), 0.85);
      } else for (let k = 0; k < 3; k++) put(new THREE.TorusGeometry(6.4 - k * 1.3, 1.9 - k * 0.25, 7, 18, PI), mat(x - 9 + k * 10.5, 1, z), 0.75);
      // pale water round it
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(r * 4, r * 3.3).rotateX(-PI / 2), this.shoal);
      pool.position.set(x, -0.9, z);
      pool.renderOrder = 1;
      this.group.add(pool);
      this.meadow.push(pool);
    });
    const m = new THREE.Mesh(mergeGeometries(all), this.rock);
    this.group.add(m);
    this.meadow.push(m);
  }
  /** basalt round every floor, broken off in columns, and stacks of it out at sea */
  private rocks(g: Game) {
    let s = 77 + g.isle * 13;
    const R = () => (s = (s * 16807) % 2147483647) / 2147483647,
      L: THREE.Matrix4[] = [],
      tone: number[] = [],
      col = (x: number, top: number, z: number, r: number, tilt = 0.05) => {
        const foot = -2.6,
          h = top - foot;
        L.push(mat(x, foot, z, r, h, r, (R() - 0.5) * tilt, R() * 1.05, (R() - 0.5) * tilt));
        tone.push(R());
      },
      // a stand of columns: highest in the middle, stepping down
      stand = (x: number, z: number, wide: number, high: number, r: number) => {
        const n = Math.ceil(wide / r);
        for (let i = -n; i <= n; i++)
          for (let k = -n; k <= n; k++) {
            const px = (i + (k & 1) * 0.5) * r * 1.74,
              pz = k * r * 1.5,
              u = Math.hypot(px, pz) / wide;
            if (u > 1 + R() * 0.12) continue;
            col(x + px, high * Math.pow(Math.max(0, 1 - u * u), 0.7) * (0.72 + R() * 0.38) - 0.9 + R() * 0.5, z + pz, r * 1.02, 0.09);
          }
      };
    for (let i = 0; i < 4; i++) {
      const o = roomOf(g, i);
      for (const row of [0, 1])
        for (let k = 0; k < 74; k++) {
          const a = ((k + row * 0.5 + R() * 0.3) / 74) * PI * 2,
            c = Math.cos(a),
            n = Math.sin(a),
            r = Math.pow(Math.abs(c) ** 3 + Math.abs(n) ** 3, -1 / 3),
            // low where the stones go over, low in front of the eye, high at the back corners
            pass = Math.abs(c) < 0.35,
            back = clamp01(-n * 1.4) * (pass ? 0 : 1),
            out = 0.35 + row * 1.15 + R() * 0.3,
            top = -0.55 - row * 0.3 + R() * 0.42 + back * R() * R() * 2.1 * (row ? 1.4 : 0.5);
          if (R() < 0.12 + row * 0.2) continue;
          col(o.x + c * r * (o.w + out), top, zOf(i) + n * r * (o.d + out), 0.52 + R() * 0.3);
        }
      if (i < 3) continue;
      // behind the beast's own floor, to both sides of it
      for (const side of [-1, 1]) stand(o.x + side * (o.w + 9 + R() * 3), zOf(i) - o.d * 0.75 - R() * 5, 6, 8 + R() * 5, 0.72);
    }
    this.stacks(R);
    const geo = new THREE.LatheGeometry([new THREE.Vector2(0, 1), new THREE.Vector2(0.88, 1), new THREE.Vector2(1, 0.985), new THREE.Vector2(1, 0)], 6);
    geo.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(tone), 1));
    const m = new THREE.InstancedMesh(geo, this.rock, L.length);
    L.forEach((q, i) => m.setMatrixAt(i, q));
    m.frustumCulled = false;
    m.castShadow = m.receiveShadow = true;
    this.group.add(m);
  }
  /** needles of rock far out, worn by the sea: torn at the top, broad at the foot, never two alike */
  private stacks(R: () => number) {
    const l: [THREE.BufferGeometry, THREE.Matrix4?][] = [],
      wave = (a: number, b: number, c: number) => Math.sin(a * 1.7 + c) * Math.cos(b * 2.3 - c * 2) + 0.5 * Math.sin(a * 4.1 - b * 3.3 + c * 5);
    for (let i = 0; i < 13; i++) {
      const n = 11,
        rows = 13,
        seed = R() * 40,
        high = 9 + R() * R() * 34,
        wide = 3 + high * (0.12 + R() * 0.12),
        x = (i % 2 ? 1 : -1) * (46 + R() * 74),
        z = -20 - i * 15 - R() * 14,
        lean = (R() - 0.5) * 0.3,
        g = new THREE.CylinderGeometry(1, 1, 1, n, rows, false),
        p = g.attributes.position,
        double = R() < 0.4 ? 0.5 + R() * 0.3 : 0;
      for (let k = 0; k < p.count; k++) {
        const y = p.getY(k) + 0.5,
          a = Math.atan2(p.getZ(k), p.getX(k)),
          r = Math.hypot(p.getX(k), p.getZ(k)),
          // it goes in under the sea line, out again, and up to a torn crown
          w = (1 - Math.pow(y, 1.5) * 0.74) * (1 + 0.2 * wave(a, y * 5, seed) + 0.13 * Math.sin(a * 5 + seed)) * (1 + 0.3 * Math.exp(-Math.pow((y - 0.02) * 9, 2))),
          crown = y > 0.96 ? 0.2 * wave(a * 1.6, r * 3, seed + 3) - 0.1 : 0,
          step = double && y > double ? 0.62 : 1;
        p.setXYZ(k, Math.cos(a) * r * w * wide * step + lean * y * high * 0.5, (y + crown * y) * high - 2.4, Math.sin(a) * r * w * wide * step);
      }
      g.computeVertexNormals();
      l.push([g, mat(x, 0, z)]);
    }
    const geo = join(l),
      n = geo.attributes.position.count,
      k = new Float32Array(n);
    for (let i = 0; i < n; i++) k[i] = 0.35 + 0.4 * Math.abs(Math.sin(Math.floor(i / 800) * 7.7));
    geo.setAttribute('aS', new THREE.BufferAttribute(k, 1));
    const m = new THREE.Mesh(geo, this.rock);
    m.frustumCulled = false;
    this.group.add(m);
  }
  /** what comes up on the last floor by day: grass, flowers, and the water of the ice */
  private green(g: Game) {
    this.meadow = [];
    let s = 991 + g.isle * 7;
    const R = () => (s = (s * 16807) % 2147483647) / 2147483647,
      o = g.L.fight,
      zc = zOf(3),
      blade = new THREE.BufferGeometry(),
      star = new THREE.BufferGeometry();
    // three blades from one root
    const p: number[] = [];
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1,
        x = Math.cos(a) * 0.09,
        z = Math.sin(a) * 0.09;
      p.push(x - 0.045, 0, z, x + 0.045, 0, z, x * 2.4, 1 - i * 0.16, z * 2.4);
    }
    blade.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    const f: number[] = [-0.012, 0, 0, 0.012, 0, 0, 0, 0.86, 0];
    // five round petals, a little cupped, and a round heart
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * PI * 2,
        at = (k: number) => {
          const w = (k / 6) * PI * 2,
            u = 0.075 + Math.cos(w) * 0.062,
            v = Math.sin(w) * 0.05;
          return [Math.cos(a) * u - Math.sin(a) * v, 0.88 + u * 0.32 + v * v * 6, Math.sin(a) * u + Math.cos(a) * v];
        };
      for (let k = 1; k < 5; k++) f.push(...at(0), ...at(k), ...at(k + 1));
    }
    for (let k = 0; k < 6; k++) f.push(0, 1, 0, Math.cos(k * 1.047) * 0.032, 0.915, Math.sin(k * 1.047) * 0.032, Math.cos(k * 1.047 + 1.047) * 0.032, 0.915, Math.sin(k * 1.047 + 1.047) * 0.032);
    star.setAttribute('position', new THREE.Float32BufferAttribute(f, 3));
    for (const [geo, m, n] of [[blade, this.grass, 5200], [star, this.bloom, 700]] as const) {
      const q = new THREE.InstancedBufferGeometry(),
        at = new Float32Array(n * 4);
      q.setAttribute('position', geo.attributes.position);
      let k = 0;
      for (let tries = 0; k < n && tries < n * 6; tries++) {
        const a = R() * PI * 2,
          u = Math.sqrt(R()),
          c = Math.cos(a),
          t = Math.sin(a),
          r = Math.pow(Math.abs(c) ** 3 + Math.abs(t) ** 3, -1 / 3) * u,
          x = c * r * (o.w - 0.4),
          z = t * r * (o.d - 0.4),
          // in patches, thicker towards the back, and a way of sand is left between them
          thick = Math.sin(x * 0.5 + g.isle) * Math.cos(z * 0.62 + x * 0.2) * 0.5 + 0.5 + (u - 0.6) * 0.7 - Math.max(0, z / o.d) * 0.3;
        if (R() > thick * 1.15 || (o.holes ?? []).some(([hx, hz, hr]) => Math.hypot(x - hx, z - hz) < hr + 0.4)) continue;
        at.set([o.x + x, zc + z, m === this.bloom ? 0.55 + R() * 0.5 : 0.35 + R() * 0.6 * Math.min(1.3, thick + 0.3), Math.min(0.999, u * 0.5 + R() * 0.5)], k * 4);
        k++;
      }
      q.setAttribute('aG', new THREE.InstancedBufferAttribute(at, 4));
      q.instanceCount = k;
      const w = new THREE.Mesh(q, m);
      w.frustumCulled = false;
      w.receiveShadow = true;
      this.group.add(w);
      this.meadow.push(w);
    }
    // two falls, off the stands behind
    for (const side of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 9, 1, 8), this.fall);
      w.position.set(o.x + side * (o.w + 6), 3.2, zc - o.d * 0.75 + 2.4);
      w.rotation.set(-0.12, -side * 0.35, 0);
      w.renderOrder = 2;
      this.group.add(w);
      this.meadow.push(w);
    }
  }
  private mast(m: { x: number; z: number }) {
    const o = new THREE.Group(),
      frame = new THREE.Mesh(
        join([
          bar([-0.8, 0, 0.6], [0, 6.4, 0], 0.15, 0.09),
          bar([0.8, 0, 0.6], [0, 6.4, 0], 0.15, 0.09),
          bar([0, 0, -0.9], [0, 6.4, 0], 0.15, 0.09),
          [new THREE.BoxGeometry(1.1, 0.1, 1.1), mat(0, 1.9, 0)],
          [new THREE.BoxGeometry(0.8, 0.1, 0.8), mat(0, 3.7, 0)],
          [new THREE.TorusGeometry(0.95, 0.11, 6, 22), mat(0, 6.5, 0, 1, 1, 1, PI / 2)],
          bar([0, 6, 0], [0, 8.6, 0], 0.09, 0.03),
        ]),
        this.wood,
      ),
      glow = uniform(0),
      lm: N = new THREE.MeshBasicNodeMaterial();
    lm.colorNode = mix(vec3(0.16), U.hot.mul(2).add(0.6), glow);
    const lamps = new THREE.Mesh(new THREE.SphereGeometry(0.66, 16, 12), lm);
    lamps.position.y = 6.5;
    frame.castShadow = true;
    o.add(frame, lamps);
    o.position.set(m.x, 0, m.z);
    this.group.add(o);
    this.masts.push({ o, lamps, glow, x: m.x, z: m.z, tall: 1 });
  }
  draw(g: Game, dt: number, now: number, ready: boolean) {
    U.way.value = g.sail?.way ?? 0;
    for (const m of this.meadow) m.visible = U.day.value > 0.02;
    this.rain.visible = U.day.value < 0.98;
    if (g.sail) {
      this.stall.visible = this.boat.visible = false;
      return;
    }
    const k = (r: number) => 1 - Math.exp(-r * dt);
    const twins = g.twins;
    [...g.masts, twins[0], twins[1]].forEach((q, i) => {
      const o = this.masts[i],
        m = q ?? { x: o?.x, z: o?.z, lit: false, hit: 0, bare: false };
      if (!o) return;
      // the one that stood at the far end of the glass has done its work
      const gone = i < 3 && i < g.room && g.L.rooms[i].job === 'glass';
      o.o.visible = (!!q || o.tall > 0.02) && !gone;
      o.lamps.visible = !m.bare;
      // it sinks into the sand and comes up where the next one is wanted
      const there = !!q && Math.hypot(o.x - m.x, o.z - m.z) < 0.1;
      o.tall += ((there ? 1 : -0.35) - o.tall) * k(there ? 7 : 9);
      if (!there && o.tall < -0.2) {
        o.x = m.x;
        o.z = m.z;
      }
      o.o.position.set(o.x, Math.min(0, (o.tall - 1) * 9), o.z);
      o.o.scale.setScalar(MAST);
      o.glow.value += ((m.lit ? 1 : m.hit > 0 ? 1.2 : (g.room === i || i > 2) && ready ? 0.55 + 0.35 * Math.sin(now * 12) : 0) - o.glow.value) * k(9);
    });
    for (let i = 0; i < 2; i++) {
      const open = g.L.rooms[i].job !== 'glass' && g.masts[i].lit && (g.fight || g.masts[i].t > 0.3),
        za = zOf(i) - roomOf(g, i).d,
        zb = zOf(i + 1) + roomOf(g, i + 1).d;
      for (let j = 0; j < STONES; j++) {
        const q = i * STONES + j,
          up = open && (g.fight || g.masts[i].t > 0.3 + j * 0.07) ? 1 : 0;
        this.stoneUp[q] += (up - this.stoneUp[q]) * k(9);
        const z = za + 1 + ((zb - za - 2) * (j + 0.5)) / STONES;
        this.M.makeRotationY(j * 1.3).setPosition(bridgeX(g, i, z), -3.4 + this.stoneUp[q] * 2.7 + Math.sin(now * 1.2 + j) * 0.05, z);
        this.stones.setMatrixAt(q, this.M);
      }
    }
    this.stones.instanceMatrix.needsUpdate = true;
    this.pools.forEach((m, i) => {
      const q = g.pools[i];
      m.visible = !!q;
      if (q) {
        m.position.set(q.x, 0.035, q.z);
        m.scale.set(q.r, 1, q.r);
      }
    });
    const day = g.state === 'day' && U.day.value > 0.3;
    this.stall.visible = this.boat.visible = day;
    this.boat.rotation.z = Math.sin(now * 0.9) * 0.05;
    this.boat.position.y = -0.7 + Math.sin(now * 1.1) * 0.12;
  }
  warm(on: boolean) {
    if (on) {
      this.stall.visible = this.boat.visible = true;
      for (const p of [...this.pools, ...this.meadow]) p.visible = true;
    }
  }
}
