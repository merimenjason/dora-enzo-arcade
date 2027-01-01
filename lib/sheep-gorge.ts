// Definitely Not Sheep: the gorge. The steps one runs on are the top of a high rock; round it a river comes down from the mountains, and
// beyond that stand other rocks with firs on them. The rules know nothing of the river: nobody gets over the fence.
import * as T from 'three/webgpu';
import { color, float, mix, mx_noise_float, positionWorld, smoothstep, time, vec3 } from 'three/tsl';
import { cliff, cliffs, caps, type Brink, type Round, type Stone } from './sheep-cliff.js';
import { SLOPE, above, type Field } from './sheep-field.js';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
const { sin, abs, max, min, hypot, PI } = Math;
const smooth = (t: number) => ((t = max(0, min(1, t))), t * t * (3 - 2 * t));
/** the river at that point: it falls to the south */
export const river = (z: number) => 15 - (max(-190, z) + 126) * 0.145;
/** how far the rock reaches beyond the fence */
const east = (f: Field, z: number) => f.hx + 11 + 3.5 * sin(z * 0.06 + 1) + 1.6 * sin(z * 0.17),
  west = (f: Field, z: number) => -f.hx - 11 - 3.5 * sin(z * 0.055 + 4) - 1.6 * sin(z * 0.19),
  // in the north-west it hangs together with the meadows one comes from
  north = (f: Field, x: number) => -f.hz - 10 - 2.5 * sin(x * 0.08) - 280 * smooth((-34 - x + 6 * sin(x * 0.2)) / 9) * smooth((x + 112) / 6),
  south = 320;
/** the height of the painted ground: behind the face of a ledge it falls at once */
const steep = (f: Field, x: number, z: number) => {
  let y = 0;
  for (const l of f.ledges) y += l.h * smooth((above(l, x, z) - 3) / 1.6);
  return y;
};
/** other rocks: beyond the river, lower and lower to the south */
function rocks(f: Field, r: () => number): Round[] {
  const L: Round[] = [];
  for (let i = 0; i < 7; i++) {
    const z = -140 + i * 47,
      y = 33 - i * 5.4;
    L.push({ x: f.hx + 62 + (i % 2) * 7 + r() * 5, z: z + r() * 8, r: 19 + r() * 6, y: y + (i % 2) * 4 });
    L.push({ x: f.hx + 104 + r() * 8, z: z + 20, r: 29 + r() * 6, y: y + 9 + r() * 5 });
    L.push({ x: -f.hx - 60 - (i % 2) * 7 - r() * 4, z: z + 12 + r() * 8, r: 18 + r() * 6, y: y + (i % 2) * 5 });
    L.push({ x: -f.hx - 102 - r() * 8, z: z - 6, r: 29 + r() * 6, y: y + 8 + r() * 5 });
  }
  for (let i = 0; i < 6; i++) {
    L.push({ x: -6 + i * 33 + r() * 6, z: -197 - (i % 2) * 9 - r() * 5, r: 19 + r() * 6, y: 31 + (i % 3) * 3 });
    L.push({ x: -12 + i * 42 + r() * 8, z: -242 - r() * 8, r: 30 + r() * 5, y: 40 + r() * 5 });
  }
  return L;
}
export interface Gorge {
  parts: T.BufferGeometry[];
  ground: T.BufferGeometry;
  caps: T.BufferGeometry;
  rocks: Round[];
  water: T.Mesh;
  /** does the painted rock reach there? */ on: (x: number, z: number) => boolean;
}
export function gorge(f: Field, c: Stone, water: string, r: () => number): Gorge {
  // ---- the ground: rows from one rim to the other ----
  const P: number[] = [],
    I: number[] = [],
    Z: number[] = [],
    NX = 84;
  for (let z = -420; z <= south; z += abs(z) < f.hz + 8 ? 0.9 : 14) Z.push(z);
  for (const z of Z) {
    const a = west(f, z),
      b = east(f, z);
    for (let i = 0; i <= NX; i++) {
      const x = a + ((b - a) * i) / NX,
        k = max(z, north(f, x));
      P.push(x, steep(f, x, k), k);
    }
  }
  for (let j = 0; j < Z.length - 1; j++)
    for (let i = 0; i < NX; i++) {
      const k = j * (NX + 1) + i;
      I.push(k, k + NX + 1, k + 1, k + 1, k + NX + 1, k + NX + 2);
    }
  const ground = new T.BufferGeometry();
  ground.setAttribute('position', new T.Float32BufferAttribute(P, 3));
  ground.setIndex(I);
  ground.computeVertexNormals();
  const parts: T.BufferGeometry[] = [];
  // ---- the faces of the ledges ----
  // (their profile is the slope the flock tumbles down)
  const slope = (u: number) => {
    let a = 0,
      b = 1;
    for (let i = 0; i < 14; i++) {
      const m = (a + b) / 2;
      if (smooth(m) > 1 - u) b = m;
      else a = m;
    }
    return SLOPE * (1 - a) - 0.2;
  };
  let y = 0;
  const tops: number[] = [];
  for (const l of [...f.ledges].sort((a, b) => b.z - a.z)) {
    const L: Brink[] = [],
      edge = (x: number) => l.amp * sin(x * l.f + l.ph) + l.z - SLOPE;
    y += l.h;
    tops.push(y);
    const x0 = west(f, l.z) - 1,
      x1 = east(f, l.z) + 1,
      n = Math.round((x1 - x0) / 5);
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n,
        s = (edge(x + 1) - edge(x - 1)) / 2,
        q = hypot(1, s);
      L.push({ x, z: edge(x), nx: -s / q, nz: 1 / q });
    }
    parts.push(cliff(L, y, l.h, c, r, slope, 0.45));
  }
  // ---- the walls of the rock itself, down to the river: a piece for each step ----
  const cut = [...f.ledges].map((l) => l.z).sort((a, b) => a - b),
    from = [-420, ...cut],
    to = [...cut, south],
    high = [...tops].reverse().concat(0),
    air: Stone = { ...c, foot: '#a8606a' };
  from.forEach((a, i) => {
    for (const s of [-1, 1]) {
      const rim = (z: number) => (s > 0 ? east(f, z) : west(f, z)),
        L: Brink[] = [];
      for (let z = max(a - 1, s > 0 ? north(f, 110) : -420); z <= to[i]; z += 5.5) L.push({ x: rim(z), z, nx: s, nz: 0 });
      if (L.length > 1) parts.push(cliff(L, high[i], high[i] - river(to[i]) + 7, air, r, 0.1));
    }
  });
  const N0: Brink[] = [];
  for (let x = east(f, -136); x > -46; x -= 5) N0.push({ x, z: north(f, x), nx: x < -30 ? 0.8 : 0, nz: x < -30 ? -0.6 : -1 });
  parts.push(cliff(N0, high[0], high[0] - 8, air, r, 0.1));
  // ---- the others ----
  const L = rocks(f, r);
  for (const q of L) parts.push(...cliffs([q], river(q.z + q.r) - 5, air, r));
  // boulders at the foot of the ledges and in the river
  const rock = [new T.Color(c.rock), new T.Color(c.rock2)],
    stone = (x: number, h: number, z: number, s: number) => {
      const g = new T.IcosahedronGeometry(s, 0),
        k = rock[r() < 0.6 ? 0 : 1].clone().multiplyScalar(0.95 + r() * 0.2),
        n = g.attributes.position.count;
      g.scale(1.25, 0.72, 1).rotateY(r() * 6).translate(x, h, z);
      g.deleteAttribute('uv');
      g.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 3).map((_, i) => [k.r, k.g, k.b][i % 3]), 3));
      g.computeVertexNormals();
      parts.push(g);
    };
  for (let i = 0; i < 90; i++) {
    const s = i % 3,
      z = -170 + r() * 300,
      x = s ? (s > 1 ? 1 : -1) * (f.hx + 24 + r() * 18) : -10 + r() * 160;
    if (s) stone(x, river(z) + 0.2, z, 1.2 + r() * 2.2);
    else stone(x, river(-160) + 0.2, -150 - r() * 24, 1.2 + r() * 2.4);
  }
  // ---- the river ----
  const w = new T.PlaneGeometry(900, 720, 1, 90).rotateX(-PI / 2).translate(0, 0, -100),
    q = w.attributes.position;
  for (let i = 0; i < q.count; i++) q.setY(i, river(q.getZ(i)));
  w.computeVertexNormals();
  const m = new T.MeshStandardNodeMaterial({ roughness: 0.8 }),
    o: N = positionWorld,
    side: N = smoothstep(-150, -132, o.z),
    flow: N = (u: N, v: N, k: number) => mx_noise_float(vec3(u.mul(0.16), v.mul(0.03), k)),
    t: N = (time as N).mul(5),
    stroke: N = mix(flow(o.z, o.x.sub(t), 2), flow(o.x, o.z.sub(t), 5), side);
  m.colorNode = color(water)
    .mul(float(1).add(mx_noise_float(vec3(o.x.mul(0.03), o.z.mul(0.02), 9)).mul(0.18)))
    .add(smoothstep(0.26, 0.33, stroke).mul(0.2));
  const mesh = new T.Mesh(w, m);
  mesh.receiveShadow = true;
  // mist over the river: three flat soft layers, one above the other, that drift
  for (let i = 0; i < 3; i++) {
    const e = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, color: '#ffe9dc' }),
      p: N = positionWorld,
      s: N = (time as N).mul(0.7 + i * 0.5);
    e.opacityNode = smoothstep(-0.25, 0.55, mx_noise_float(vec3(p.x.mul(0.022).add(s.mul(0.05)), p.z.mul(0.03), i * 7 + 1))).mul(0.34 - i * 0.07);
    const l = new T.Mesh(w.clone().translate(0, 5 + i * 5, 0), e);
    l.renderOrder = 1 + i;
    mesh.add(l);
  }
  return {
    parts,
    ground,
    caps: caps(L),
    rocks: L,
    water: mesh,
    on: (x, z) => x > west(f, z) + 3 && x < east(f, z) - 3 && z > north(f, x) + 3,
  };
}
