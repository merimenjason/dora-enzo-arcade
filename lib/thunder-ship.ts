// Lend Me Your Thunder: the boat the two of them sail on by night. A broad old ferry: lapped strakes, a rail on ribs, a stem that ends in
// a curl, a rudder, an iron mast with the sail rolled up at the yard, and two lanterns. The floor she runs on is as wide as the rules say.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bar, clearOf, join, mat } from './thunder-land.js';
import { U } from './thunder-paint.js';
import { HULL, LEVEL, WALKWAY, half } from './thunder-hull.js';
import { shine } from './thunder-swell.js';
import { LANTERNS, MASTZ } from './thunder-game.js';
/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
type V = [number, number, number];
type Part = [THREE.BufferGeometry, THREE.Matrix4?];
const { attribute, varying, uniform, uniformArray, float, vec3, positionLocal, positionViewDirection, normalView, normalWorldGeometry, normalWorld, positionWorld, abs, dot, exp, fract, length, max, mix, smoothstep, mx_noise_float } = TSL as N,
  PI = Math.PI,
  FLOOR = { w: 7.6, d: 5.8 },
  KEEL = -2.1,
  STRAKES = 7;
/** the line of the rail: high at the bow, and a little higher at the stern */
const sheer = (z: number) => 0.72 + (z < -3 ? 1.25 * Math.pow((-z - 3) / 7.6, 2) : 0) + (z > 2 ? 0.38 * Math.pow((z - 2) / 5.4, 2) : 0),
  /** how wide she is at a height: she opens upwards */
  out = (z: number, y: number) => half(z) * (y > 0 ? 1 + 0.035 * y : 1 - 0.055 * y * y);
/** four corners, wound so that the face looks away from the inside */
class Mesher {
  p: number[] = [];
  face(a: V, b: V, c: V, d: V, turn = false) {
    for (const q of turn ? [a, c, b, a, d, c] : [a, b, c, a, c, d]) this.p.push(...q);
  }
  done() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.computeVertexNormals();
    return g;
  }
}
/** a round thing along a curve, thick or thin as one likes */
function sweep(at: V[], r: (u: number) => number, n = 24, k = 8) {
  const c = new THREE.CatmullRomCurve3(at.map((q) => new THREE.Vector3(...q))),
    f = c.computeFrenetFrames(n, false),
    p: number[] = [],
    ix: number[] = [];
  for (let i = 0; i <= n; i++) {
    const o = c.getPointAt(i / n),
      w = r(i / n);
    for (let j = 0; j <= k; j++) {
      const a = (j / k) * PI * 2,
        x = Math.cos(a) * w,
        y = Math.sin(a) * w;
      p.push(o.x + f.normals[i].x * x + f.binormals[i].x * y, o.y + f.normals[i].y * x + f.binormals[i].y * y, o.z + f.normals[i].z * x + f.binormals[i].z * y);
      if (i < n && j < k) {
        const q = i * (k + 1) + j;
        ix.push(q, q + k + 1, q + 1, q + 1, q + k + 1, q + k + 2);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}
/** the same number for a whole piece: how pale, and which way its grain runs (0 along her, 1 upright or across) */
const tint = (g: THREE.BufferGeometry, tone: number, grain = 0) => {
  const n = g.attributes.position.count,
    a = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) ((a[i * 2] = tone), (a[i * 2 + 1] = grain));
  g.setAttribute('aW', new THREE.BufferAttribute(a, 2));
  return g;
};
/** pieces that share a tone, as one */
const piece = (l: Part[], tone: number, grain = 0) => {
  const g = join(l);
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  return tint(g, tone, grain);
};
/** the pieces as one, each with its own tone */
const gather = (l: THREE.BufferGeometry[]) => mergeGeometries(l.map((g) => (g.index ? g.toNonIndexed() : g)));
const rim = (k: number, n: number, w: number, d: number): [number, number] => {
  const a = (k / n) * PI * 2,
    c = Math.cos(a),
    s = Math.sin(a),
    r = Math.pow(Math.abs(c) ** 3 + Math.abs(s) ** 3, -1 / 3);
  return [c * r * w, s * r * d];
};
export class Ship {
  root = new THREE.Group();
  private rudder = new THREE.Group();
  private lanterns: THREE.Group[] = [];
  /** the mast glows when the bolt runs through it */ iron = uniform(0);
  /** how bright each lantern burns */ burns = [1, 1, 1, 1, 1];
  private lamp: N = uniformArray(this.burns, 'float');
  /** where they hang: at the mast, under the bow, and three on posts by the kerb */
  static LAMPS: V[] = [[0.62, 3.35, MASTZ + 0.1], [0, 2.75, -10.25], ...LANTERNS.map(([x, z]): V => [x * 1.3, 2.05, z * 1.36])];
  constructor(lights: N) {
    const Z = Array.from({ length: 49 }, (_, i) => {
        const u = i / 48;
        return -HULL.bow + (HULL.bow + HULL.stern) * (0.72 * u + 0.28 * u * u);
      }),
      wood = this.wood(lights),
      hull = new Mesher(),
      inside = new Mesher(),
      cap = new Mesher(),
      level = (z: number, j: number) => sheer(z) + (KEEL - sheer(z)) * Math.pow(j / STRAKES, 1.12);
    for (const s of [-1, 1])
      for (let i = 0; i < Z.length - 1; i++) {
        const [a, b] = [Z[i], Z[i + 1]],
          turn = s < 0,
          at = (z: number, y: number, more: number): V => [s * Math.max(0, out(z, y) + (half(z) > 0.05 ? more : 0)), y, z];
        for (let j = 0; j < STRAKES; j++) {
          const [a0, a1, b0, b1] = [level(a, j), level(a, j + 1), level(b, j), level(b, j + 1)];
          hull.face(at(a, a0, 0.02), at(b, b0, 0.02), at(b, b1, 0.15), at(a, a1, 0.15), turn);
          hull.face(at(a, a1, 0.15), at(b, b1, 0.15), at(b, b1, 0), at(a, a1, 0), turn);
        }
        inside.face(at(b, sheer(b), -0.14), at(a, sheer(a), -0.14), at(a, WALKWAY, -0.14), at(b, WALKWAY, -0.14), turn);
        // the rail lies on top, as wide as a hand
        const [h, k] = [sheer(a), sheer(b)];
        cap.face(at(a, h + 0.16, -0.32), at(b, k + 0.16, -0.32), at(b, k + 0.16, 0.24), at(a, h + 0.16, 0.24), turn);
        cap.face(at(a, h + 0.16, 0.24), at(b, k + 0.16, 0.24), at(b, k - 0.03, 0.24), at(a, h - 0.03, 0.24), turn);
        cap.face(at(b, k + 0.16, -0.32), at(a, h + 0.16, -0.32), at(a, h - 0.03, -0.32), at(b, k - 0.03, -0.32), turn);
      }
    // ---- the stern: boards across, a little round, with the same rail
    const T = HULL.stern,
      n = 14,
      back = (u: number, y: number, more = 0): V => [out(T, y) * u, y, T + 0.45 * (1 - u * u) + more],
      top = (u: number) => sheer(T) + 0.28 * (1 - u * u);
    for (let i = 0; i < n; i++) {
      const [a, b] = [(i / n) * 2 - 1, ((i + 1) / n) * 2 - 1];
      for (let j = 0; j < STRAKES; j++) {
        const y = (u: number, q: number) => top(u) + (KEEL - top(u)) * Math.pow(q / STRAKES, 1.12);
        hull.face(back(b, y(b, j), 0.02), back(a, y(a, j), 0.02), back(a, y(a, j + 1), 0.13), back(b, y(b, j + 1), 0.13), true);
        hull.face(back(b, y(b, j + 1), 0.13), back(a, y(a, j + 1), 0.13), back(a, y(a, j + 1), 0), back(b, y(b, j + 1), 0), true);
      }
      inside.face(back(a, top(a), -0.16), back(b, top(b), -0.16), back(b, WALKWAY, -0.16), back(a, WALKWAY, -0.16), true);
      const [h, k] = [top(a), top(b)];
      cap.face(back(a, h + 0.16, 0.26), back(b, k + 0.16, 0.26), back(b, k + 0.16, -0.34), back(a, h + 0.16, -0.34));
      cap.face(back(b, k + 0.16, 0.26), back(a, h + 0.16, 0.26), back(a, h - 0.03, 0.26), back(b, k - 0.03, 0.26), true);
      cap.face(back(a, h + 0.16, -0.34), back(b, k + 0.16, -0.34), back(b, k - 0.03, -0.34), back(a, h - 0.03, -0.34), true);
    }
    // ---- the floor, the walk round it a hand higher, and the kerb between them
    const oval = (w: number, d: number) => Array.from({ length: 96 }, (_, k) => new THREE.Vector2(rim(k, 96, w, d)[0], -rim(k, 96, w, d)[1])),
      floor = new THREE.ShapeGeometry(new THREE.Shape(oval(FLOOR.w + 0.1, FLOOR.d + 0.1))).rotateX(-PI / 2),
      edge = [...Z.map((z) => new THREE.Vector2(Math.max(0.01, half(z) - 0.1), -z)), ...Array.from({ length: 9 }, (_, i) => new THREE.Vector2(...((q) => [q[0], -q[2]] as const)(back(1 - ((i + 1) / 10) * 2, 0, -0.1)))), ...[...Z].reverse().map((z) => new THREE.Vector2(-Math.max(0.01, half(z) - 0.1), -z))],
      ring = new THREE.Shape(edge);
    ring.holes.push(new THREE.Path(oval(FLOOR.w + 0.05, FLOOR.d + 0.05)));
    const walk = new THREE.ShapeGeometry(ring).rotateX(-PI / 2).translate(0, WALKWAY, 0),
      kerb = new Mesher();
    for (let k = 0; k < 96; k++) {
      const p = (i: number, more: number, y: number): V => {
        const q = rim(i, 96, FLOOR.w + more, FLOOR.d + more);
        return [q[0], y, q[1]];
      };
      kerb.face(p(k, 0.02, 0.2), p(k, 0.3, 0.2), p(k + 1, 0.3, 0.2), p(k + 1, 0.02, 0.2), true);
      kerb.face(p(k, 0.02, 0.2), p(k + 1, 0.02, 0.2), p(k + 1, 0.02, 0), p(k, 0.02, 0), true);
      kerb.face(p(k, 0.3, 0.2), p(k + 1, 0.3, 0.2), p(k + 1, 0.3, 0.1), p(k, 0.3, 0.1));
    }
    // ---- ribs: their heads stand out over the rail
    const ribs: Part[] = [],
      heads: Part[] = [];
    for (let z = -8.9; z < 7; z += 1.22)
      for (const s of [-1, 1]) {
        const w = half(z),
          h = sheer(z);
        if (w < 1.2) continue;
        ribs.push(bar([s * (w - 0.52), WALKWAY, z], [s * (w - 0.2), h, z], 0.13, 0.1, 5));
        heads.push(bar([s * (w + 0.01), h + 0.1, z], [s * (w + 0.05), h + 0.5, z], 0.14, 0.11, 6), [new THREE.SphereGeometry(0.15, 8, 6), mat(s * (w + 0.05), h + 0.52, z)]);
      }
    // ---- the stem goes up and rolls in like a fern
    const stem = sweep([[0, -2, -9.7], [0, -0.4, -10.55], [0, 1.5, -11.15], [0, 3.3, -12.05], [0, 4.7, -12.35], [0, 5.7, -11.6], [0, 5.5, -10.55], [0, 4.6, -10.3], [0, 4.1, -10.95], [0, 4.5, -11.45], [0, 4.85, -11.15]], (u) => 0.42 - 0.24 * u, 60, 9),
      scroll = piece([[stem], bar([0, 4.4, -10.35], [0, 3.35, -10.25], 0.03)], 1.9, 1),
      // ---- a little of everything that lies about on board
      rope: Part[] = [0, 1, 2].map((i): Part => [new THREE.TorusGeometry(0.62 - i * 0.05, 0.1, 6, 18), mat(-4.9, WALKWAY + 0.1 + i * 0.16, 6.35, 1, 1, 1, PI / 2)]),
      keg = piece([[new THREE.CylinderGeometry(0.44, 0.44, 0.95, 12), mat(4.7, WALKWAY + 0.48, 6.4)], [new THREE.CylinderGeometry(0.52, 0.52, 0.32, 12), mat(4.7, WALKWAY + 0.48, 6.4)]], 0.75, 1),
      posts = piece(Ship.LAMPS.slice(2).flatMap(([x, , z]): Part[] => [bar([x, 0.1, z], [x, 1.6, z], 0.11, 0.075, 6), [new THREE.CylinderGeometry(0.2, 0.2, 0.09, 8), mat(x, 1.66, z)]]), 1.3, 1),
      hoops = piece([-0.3, 0.3].map((y): Part => [new THREE.TorusGeometry(0.47, 0.04, 5, 16), mat(4.7, WALKWAY + 0.48 + y, 6.4, 1, 1, 1, PI / 2)]), 0.3),
      shell = new THREE.Mesh(
        gather([tint(hull.done(), 0.62), tint(inside.done(), 0.5), tint(cap.done(), 2.1), tint(kerb.done(), 1.55), piece(ribs, 0.95, 1), piece(heads, 1.8, 1), scroll, piece(rope, 1.5), keg, hoops, posts]),
        wood,
      );
    for (const g of [floor, walk]) (g.deleteAttribute('uv'), tint(g, g === floor ? -1 : -2));
    const deck = new THREE.Mesh(gather([floor, walk]), wood);
    shell.castShadow = shell.receiveShadow = deck.receiveShadow = true;
    // ---- the rudder: a blade in two irons, and the tiller that moves with it
    const blade = new THREE.ExtrudeGeometry(new THREE.Shape([[0, 1.35], [0.32, 1.35], [0.4, 0.1], [1.15, -0.55], [1.3, -2], [0, -2]].map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.2, bevelEnabled: false }).translate(0, 0, -0.1).rotateY(-PI / 2),
      helm = new THREE.Mesh(gather([piece([[blade]], 1.1, 1), piece([bar([0, 1.28, 0.25], [0, 1.62, -1.1], 0.1, 0.08), bar([0, 1.62, -1.1], [0, 1.5, -2.2], 0.08, 0.055), [new THREE.SphereGeometry(0.12, 8, 6), mat(0, 1.5, -2.2)]], 1.7), piece([0.2, -0.7].map((y): Part => [new THREE.BoxGeometry(0.34, 0.12, 0.7), mat(0, y, 0.12)]), 0.3)]), wood);
    helm.castShadow = true;
    this.rudder.position.set(0, 0, T + 0.62);
    this.rudder.add(helm);
    // ---- the mast
    const im: N = new THREE.MeshStandardNodeMaterial({ roughness: 0.42, metalness: 0.3 });
    im.colorNode = vec3(0.13, 0.14, 0.16);
    im.emissiveNode = U.hot.mul(this.iron).add(shine(lights, positionWorld, normalWorld).mul(0.05)).add(float(1).sub(dot(normalView, positionViewDirection).clamp(0, 1)).pow(2.5).mul(vec3(0.05, 0.065, 0.09)));
    clearOf(im);
    const hoop = (y: number, r: number): Part => [new THREE.TorusGeometry(r, 0.05, 6, 14), mat(0, y, 0, 1, 1, 1, PI / 2)],
      pole = new THREE.Mesh(join([bar([0, -0.4, 0], [0, 12, 0], 0.24, 0.11, 10), hoop(1.1, 0.26), hoop(1.26, 0.26), hoop(5.2, 0.2), hoop(9.6, 0.17), bar([0, 12, 0], [0, 12.9, 0], 0.07, 0.015), [new THREE.SphereGeometry(0.2, 10, 8), mat(0, 12, 0)], bar([0, 3.95, 0], [0.62, 3.95, 0.1], 0.045)]), im),
      Y = 10.5,
      // rolled up and tied: thick where there is much of it, thin where a rope holds it
      cloth = sweep([[-3.25, Y - 0.22, 0.2], [-2, Y - 0.42, 0.26], [0, Y - 0.52, 0.3], [2, Y - 0.42, 0.26], [3.25, Y - 0.22, 0.2]], (u) => (0.1 + 0.25 * Math.sqrt(Math.sin(PI * u))) * (0.8 + 0.2 * Math.abs(Math.sin(u * PI * 7))) + 0.02, 70, 9),
      ties: Part[] = Array.from({ length: 6 }, (_, i): Part => {
        const x = ((i + 1) / 7) * 6.5 - 3.25;
        return [new THREE.TorusGeometry(0.33, 0.035, 5, 12), mat(x, Y - 0.24 - 0.22 * (1 - (x / 3.4) ** 2), 0.18, 1, 1, 1, 0, PI / 2)];
      }),
      lines: Part[] = [];
    for (const s of [-1, 1]) {
      const foot = [0.9, 2.1, 3.3].map((z): V => [s * (half(z) + 0.02), sheer(z) + 0.2, z - MASTZ]),
        head: V = [s * 0.1, 9.5, 0],
        on = (q: V, u: number): V => [q[0] + (head[0] - q[0]) * u, q[1] + (head[1] - q[1]) * u, q[2] + (head[2] - q[2]) * u];
      for (const q of foot) lines.push(bar(q, head, 0.032, 0.026, 4));
      // steps of rope between them
      for (let u = 0.1; u < 0.72; u += 0.1) lines.push(bar(on(foot[0], u), on(foot[2], u), 0.02, 0.02, 4));
      // from the ends of the yard down to the stern
      lines.push(bar([s * 3.35, Y, 0], [s * (half(6.6) - 0.1), sheer(6.6) + 0.2, 6.6 - MASTZ], 0.02, 0.02, 4));
    }
    lines.push(bar([0, 11.6, 0], [0, 5.2, -12.1 - MASTZ], 0.03, 0.03, 4));
    const rig = new THREE.Mesh(gather([piece([bar([-3.5, Y, 0.05], [0, Y, 0.05], 0.06, 0.12), bar([0, Y, 0.05], [3.5, Y, 0.05], 0.12, 0.06)], 1.3), piece([[cloth]], 3.4), piece(ties, 0.6), piece(lines, 0.85)]), wood);
    pole.castShadow = rig.castShadow = true;
    const mast = new THREE.Group();
    mast.position.z = MASTZ;
    mast.add(pole, rig);
    // ---- the lanterns: glass with a flame in it, a roof and a foot
    for (const [i, q] of Ship.LAMPS.entries()) {
      const glass: N = new THREE.MeshBasicNodeMaterial();
      glass.colorNode = mix(vec3(1, 0.42, 0.12), vec3(1, 0.86, 0.55), smoothstep(0.2, 0.95, dot(normalView, positionViewDirection))).mul(1.35).mul(this.lamp.element(i)).add(0.03);
      const o = new THREE.Group(),
        k = i === 1 ? 0.9 : 1,
        ball = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 0.46, 10), glass),
        cage = new THREE.Mesh(piece([[new THREE.ConeGeometry(0.36, 0.26, 10), mat(0, 0.36, 0)], [new THREE.CylinderGeometry(0.3, 0.3, 0.07, 10), mat(0, -0.27, 0)], [new THREE.TorusGeometry(0.1, 0.025, 5, 10), mat(0, 0.56, 0)], ...[0, 1, 2, 3].map((j) => bar([Math.cos((j * PI) / 2) * 0.27, -0.26, Math.sin((j * PI) / 2) * 0.27], [Math.cos((j * PI) / 2) * 0.24, 0.26, Math.sin((j * PI) / 2) * 0.24], 0.022, 0.022, 4))], 0.35, 1), wood);
      o.position.set(q[0], q[1], q[2]);
      o.scale.setScalar(k);
      o.add(ball, cage);
      this.lanterns.push(o);
      this.root.add(o);
    }
    this.root.add(deck, shell, mast, this.rudder);
  }
  /** wet old wood: boards on the floor, strakes outside, a pale rail; warm where the lanterns are, and lit by whatever burns round her */
  private wood(lights: N): N {
    const m: N = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }),
      a: N = varying(attribute('aW', 'vec2')),
      q: N = positionLocal,
      tone: N = a.x,
      deck: N = smoothstep(-0.5, -0.9, tone),
      walk: N = smoothstep(-1.4, -1.6, tone),
      // boards of the floor run along her, those of the walk lie across
      px: N = mix(q.x.div(1.08), q.z.div(0.62).add(q.x.sign().mul(0.5)), walk),
      n: N = px.floor(),
      // now and then a board ends, and the next one begins
      len: N = mix(q.z.add(mx_noise_float(vec3(n.mul(5.1), 3, 1)).mul(9)).div(4.6), float(0.5), walk),
      seam: N = smoothstep(0.0, 0.035, float(0.5).sub(abs(fract(px).sub(0.5)))).mul(smoothstep(0.0, 0.008, float(0.5).sub(abs(fract(len).sub(0.5))))),
      nail: N = smoothstep(0.075, 0.045, length(vec3(fract(px).sub(0.5).abs().sub(0.32).mul(1.08), fract(len).sub(0.5).abs().sub(0.47).mul(4.6), 0))).mul(deck).mul(walk.oneMinus()),
      board: N = mx_noise_float(vec3(n.mul(3.7), len.floor().mul(2.3), 2)).mul(0.5).add(1),
      along: N = mix(vec3(q.x.mul(8), q.y.mul(8), q.z.mul(0.8)), vec3(q.x.mul(8), q.y.mul(0.9), q.z.mul(8)), a.y),
      across: N = vec3(q.x.mul(0.8), q.y, q.z.mul(8)),
      grain: N = mx_noise_float(mix(along.add(vec3(n.mul(9).mul(deck), 0, 0)), across, walk)).toVar(),
      damp: N = smoothstep(0.1, 0.5, mx_noise_float(vec3(q.x.mul(0.35), 4, q.z.mul(0.35)))).mul(deck),
      base: N = mix(vec3(0.115, 0.088, 0.066).mul(tone.max(0.1)), mix(vec3(0.17, 0.126, 0.092), vec3(0.095, 0.074, 0.06), walk), deck),
      // sea-green old paint on the strakes, worn where they lap
      paint: N = smoothstep(0.02, 0.0, abs(tone.sub(0.62))).mul(smoothstep(0.35, -0.2, grain.sub(mx_noise_float(q.mul(1.7)).mul(0.5)))),
      below: N = smoothstep(LEVEL + 1.0, LEVEL + 0.15, positionWorld.y).mul(deck.oneMinus()),
      face: N = float(1).sub(dot(normalView, positionViewDirection).abs().clamp(0, 1)),
      warm = Ship.LAMPS.map((l, i): N => {
        const d: N = positionWorld.sub(vec3(l[0], l[1], l[2])),
          r: N = length(d);
        return exp(r.mul(i > 1 ? -0.62 : i ? -0.42 : -0.34)).mul(max(dot(normalWorld, d.div(r).negate()), 0).mul(0.85).add(0.15)).mul(this.lamp.element(i)).mul(i > 1 ? 0.8 : 1);
      }).reduce((s: N, v: N) => s.add(v));
    let c: N = mix(base, vec3(0.05, 0.105, 0.115), paint.mul(0.8))
      .mul(grain.mul(0.38).add(1))
      .mul(mix(float(1), board, deck))
      .mul(damp.mul(-0.3).add(1))
      .mul(below.mul(-0.55).add(1));
    c = mix(c, vec3(0.016, 0.014, 0.014), seam.oneMinus().mul(deck).max(nail.mul(0.8)));
    m.colorNode = c;
    m.roughnessNode = mix(grain.mul(0.15).add(0.72), 0.34, damp.max(below));
    m.emissiveNode = face
      .pow(3)
      .mul(vec3(0.026, 0.036, 0.052))
      .mul(smoothstep(0.2, 0.9, normalWorldGeometry.y).mul(-0.5).add(1))
      .add(c.mul(vec3(1, 0.56, 0.24)).mul(warm).mul(4.2))
      .add(c.mul(shine(lights, positionWorld, normalWorld)).mul(1.5));
    // no hole in the floor under her: only what stands between her and the eye opens
    return clearOf(m);
  }
  /** how she lies in the water: the floor stays all but level, for she runs on it */
  draw(now: number, rock: { x: number; z: number }, lit: boolean[] | null, dt: number) {
    this.root.rotation.set(rock.x, 0, rock.z);
    this.rudder.rotation.y = Math.sin(now * 0.55) * 0.16 + Math.sin(now * 1.3) * 0.05;
    // when the wind has blown them out, each comes back with a bolt of its own, and the last two with the last of the three
    this.burns.forEach((v, i) => {
      const on = !lit || (i > 1 && lit[i - 2]) ? 1 + 0.06 * Math.sin(now * 9.1 + i * 2) + 0.05 * Math.sin(now * 23.7 + i) : 0;
      this.burns[i] = v + (on - v) * (1 - Math.exp(-dt * 9));
    });
    // a lantern hangs upright, whatever she does
    this.lanterns.forEach((o, i) => i < 2 && o.rotation.set(-rock.x * 6 + Math.sin(now * 1.7 + i) * 0.07, 0, -rock.z * 6 + Math.cos(now * 1.4 + i) * 0.09));
  }
}
