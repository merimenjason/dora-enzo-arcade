// A Nice Quiet Hill: the meadow on her head, and what lies there. Everybody who was ever lifted up here brought something along, so
// all that was seen on the road is seen again: the sea, the pepper wood, snow, a kettle, flowers, dreams. True measure, in metres.
import * as T from 'three/webgpu';
import { float, uniform, vec3 } from 'three/tsl';
import { GOLDV, PI, at, ball, box, clay, cyl, dice, grp, join, lump, mesh, part, torus, turned } from './hill-kit.js';
import type { Houses } from './hill-houses.js';
import { FAR } from './hill-far.js';
import { flock } from './hill-goat.js';
import { small, tall } from './hill-tree.js';
import { dyed } from './hill-world.js';

export const TIMES = 18;
/** and after the cut, so that the meadow is just as wide as her head */
export const MORE = 1.6;
/** how far the meadow lies above the top of her hat, and how high it is, seen from its middle: her hat is round */
export const LIFT = 3;
export const meadow = (r: number) => -0.0009 * r * r - 0.0000000016 * r ** 4;
/** the heart that the lights drew on day 8 */
const HEART = Array.from({ length: 26 }, (_, i) => {
  const a = (i / 26) * PI * 2;
  return [16 * Math.sin(a) ** 3, 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)];
});
export function makeCrown(H: Houses) {
  const G = new T.Group(),
    rnd = dice(97),
    lit = uniform(0),
    M = new T.Matrix4(),
    spot = (a: number, r: number, y = 0): [number, number, number] => [Math.sin(a) * r, meadow(r) + y, Math.cos(a) * r],
    /** nothing stands where he and his friends lie */
    taken: [number, number, number][] = [[0, 0, 30], [27, 0, 17], [-27, 0, 17], [0, 27, 17], [0, -27, 17]];
  const clear = (x: number, z: number, r: number) => taken.every(([a, b, c]) => Math.hypot(a - x, b - z) > c + r);
  // ---- the ground, a round meadow that hangs over at the rim
  {
    const p: [number, number][] = [];
    for (let i = 0; i <= 26; i++) {
      const r = (i / 26) * 215;
      p.push([r, meadow(r)]);
    }
    // over the rim it hangs down like the turf on his own head, and hides where her hat begins
    p.push([224, meadow(224) - 1], [231, meadow(231) - 5], [233, meadow(233) - 11], [230, meadow(233) - 17], [216, meadow(233) - 15]);
    const TURN = 180,
      g = turned(p.reverse(), TURN),
      q = g.attributes.position;
    for (let i = 0; i < q.count; i++) {
      const x = q.getX(i),
        z = q.getZ(i),
        r = Math.hypot(x, z);
      if (r > 40) q.setY(i, q.getY(i) + (Math.sin(x * 0.06 + 1) * Math.cos(z * 0.05) + Math.sin((x + z) * 0.023)) * (r > 210 ? 3 : 1.6) * Math.min(1, (r - 40) / 40));
      // in tongues
      const a = Math.atan2(x, z),
        h = meadow(233) - 4 - q.getY(i);
      if (r > 214 && h > 0) q.setY(i, q.getY(i) - Math.min(1, h / 8) * (Math.sin(a * 23) * 6 + Math.sin(a * 41 + 1) * 4 + 3));
    }
    g.computeVertexNormals();
    // where the round shuts, both edges look the same way
    const nn = g.attributes.normal,
      row = p.length;
    for (let j = 0; j < row; j++) {
      const z = TURN * row + j,
        a = [nn.getX(j) + nn.getX(z), nn.getY(j) + nn.getY(z), nn.getZ(j) + nn.getZ(z)],
        l = Math.hypot(...a) || 1;
      for (const i of [j, z]) nn.setXYZ(i, a[0] / l, a[1] / l, a[2] / l);
    }
    const m = clay({ side: T.DoubleSide });
    mesh(G, part(g, '#8fc043'), m, false);
  }
  // ---- what the days brought, each in its own place
  const place = (a: number, r: number, size: number) => {
    const [x, y, z] = spot(a, r);
    taken.push([x, z, size]);
    const g = grp(G, x, y, z);
    g.rotation.y = a + PI;
    return g;
  };
  // the sea: a round pond, a lamp tower and boats
  const sea = place(2.45, 92, 34);
  mesh(sea, part(cyl(31, 31, 0.5, 40), '#0f9fc0', at(0, 0.9, 0)), new T.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.25 }), false);
  mesh(sea, join([part(torus(31, 1.6, 6, 40), '#f3dfae', at(0, 0.6, 0, 1, 1, 0.5, PI / 2)), part(lump(7, 1), '#c08a55', at(-14, 1.5, 6, 1, 0.5, 1))]));
  const tower = mesh(sea, H.tops[6]);
  tower.position.set(-14, 4, 6);
  tower.scale.setScalar(4.4);
  for (const [x, z, r] of [[8, -6, 0.6], [15, 9, 2.2], [0, 14, 4]]) {
    const o = mesh(sea, H.tops[4]);
    o.position.set(x, 0.9, z);
    o.rotation.y = r;
    o.scale.setScalar(2.6);
  }
  // the pepper wood
  const wood = place(3.55, 104, 34),
    pg = tall(),
    pm = clay({ side: T.DoubleSide });
  pm.colorNode = dyed(uniform(0.3), vec3(0.86, 0.02, 0.01));
  for (let i = 0; i < 9; i++) {
    const o = mesh(wood, pg, pm);
    o.position.set(Math.sin(i * 2.4) * (6 + i * 3.1), -1, Math.cos(i * 2.4) * (6 + i * 3.1));
    o.scale.setScalar(0.62 + (i % 3) * 0.16);
    o.rotation.y = i;
  }
  // the snow: three white hills, and nobody freezes there any more
  const snow = place(4.65, 96, 32);
  for (const [x, z, r] of [[0, 0, 21], [-19, 9, 13], [17, 12, 11]]) mesh(snow, part(lump(r, 2, 0.1), '#eef2f7', at(x, -r * 0.28, z, 1, 0.7, 1)), clay());
  // the kettle, and the stones that were thrown
  const hot = place(5.7, 100, 30);
  mesh(hot, join([
    part(turned([[0, -13], [9, -12.4], [12.5, -8], [12.6, -3], [9.5, 2.6], [5.2, 5]], 26), '#e8622a', at(0, 12, 0)),
    part(turned([[0, 2.4], [2.4, 2], [5.4, 0]], 22), '#1c55b8', at(0, 17, 0)),
    part(ball(1.3, 12), '#6b3413', at(0, 20.2, 0)),
    part(cyl(1.1, 2.4, 13, 12), '#e8622a', at(-13.4, 12, 0, 1, 1, 1, 0, 0, 0.75)),
    part(torus(9.5, 0.8, 8, 26, PI), '#6b3413', at(0, 18, 0)),
    ...[0, 1, 2, 3, 4, 5].map((i) => part(lump(2.4 + (i % 3), 1), '#a5683c', at(Math.sin(i) * 20, 1.2, 8 + Math.cos(i * 1.7) * 12))),
  ]));
  // her flowers, and the heart
  const love = place(0.55, 100, 32);
  const petals: T.BufferGeometry[] = [];
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4,
      r = 9 + i * 0.95;
    for (let k = 0; k < 5; k++) petals.push(part(ball(1.1, 7), i % 3 ? '#fff8ef' : '#e8296c', at(Math.sin(a) * r + Math.cos(k * 1.2566) * 1.6, 1.5, Math.cos(a) * r + Math.sin(k * 1.2566) * 1.6, 1, 0.5, 1)));
    petals.push(part(ball(0.9, 7), '#f7b321', at(Math.sin(a) * r, 1.8, Math.cos(a) * r)));
  }
  mesh(love, join(petals));
  // ---- the old town: houses of every kind, wherever there is room, and more of them near the middle
  const kinds = H.tops.map(() => [] as T.Matrix4[]),
    boxes: T.Matrix4[] = [],
    lamps: T.Vector3[] = [];
  for (let i = 0, n = 0; i < 2600 && n < 300; i++) {
    const a = rnd() * PI * 2,
      r = 35 + Math.pow(rnd(), 1.15) * 158,
      s = 1.15 + rnd() * 0.7,
      [x, y, z] = spot(a, r);
    if (!clear(x, z, 3.1 * s)) continue;
    taken.push([x, z, 2.6 * s]);
    const k = (rnd() * H.tops.length) | 0,
      fl = (rnd() * 3) | 0,
      ry = rnd() * 6;
    for (let f = 0; f < fl; f++) boxes.push(at(x, y + (f * 1.4 + 0.9) * s, z, s * 1.05, s, s * 1.05, 0, ry + f * 0.3));
    kinds[k].push(at(x, y + (fl * 1.4 + 0.2) * s, z, s, s, s, 0, ry));
    if (n % 3) lamps.push(new T.Vector3(x + 2.4 * s, y + 3, z));
    n++;
  }
  const many = (g: T.BufferGeometry, l: T.Matrix4[], m?: T.Material) => {
    const o = new T.InstancedMesh(g, m ?? clay(), l.length);
    l.forEach((q, i) => o.setMatrixAt(i, q));
    o.frustumCulled = false;
    o.castShadow = o.receiveShadow = true;
    G.add(o);
    return o;
  };
  const C = clay();
  const tiny = FAR();
  kinds.forEach((l, k) => l.length && many(tiny[k], l, C));
  many(join([part(cyl(1.25, 1.32, 1.4, 10), '#fff0d2'), ...[0, 1, 2, 3].map((i) => part(box(0.4, 0.5, 0.12), '#6b3413', at(Math.sin(i * 1.57 + 0.5) * 1.27, 0, Math.cos(i * 1.57 + 0.5) * 1.27, 1, 1, 1, 0, i * 1.57 + 0.5), 1))]), boxes, C);
  // low trees between them
  const firs: T.Matrix4[] = [];
  for (let i = 0; i < 2400 && firs.length < 380; i++) {
    const [x, y, z] = spot(rnd() * PI * 2, 34 + rnd() * 172);
    if (clear(x, z, 1.4)) firs.push(at(x, y, z, 1.1 + rnd() * 1.6));
  }
  const fm = clay({ side: T.DoubleSide });
  fm.colorNode = dyed(uniform(0.5));
  many(small(), firs, fm);
  // and folk on the paths, all of them looking up
  const folk: T.Matrix4[] = [];
  for (let i = 0; i < 900 && folk.length < 260; i++) {
    const [x, y, z] = spot(rnd() * PI * 2, 33 + rnd() * 70);
    if (clear(x, z, 0.4)) folk.push(at(x, y, z, 1.5, 1.5, 1.5, 0, Math.atan2(-x, -z)));
  }
  const crowd = flock(folk.length);
  folk.forEach((q, i) => crowd.setMatrixAt(i, q));
  G.add(crowd);
  // ---- lights: lamps between the houses, and the heart
  const glowM = new T.MeshBasicNodeMaterial();
  glowM.colorNode = GOLDV.mul(1.7).mul(lit).add(vec3(0.25, 0.25, 0.27).mul(float(1).sub(lit)));
  love.updateMatrix();
  const hearts = HEART.map(([x, y]) => new T.Vector3(x * 0.95, 3.4, -y * 0.95).applyMatrix4(love.matrix));
  many(ball(1, 10), [...lamps.map((p) => at(p.x, p.y, p.z, 0.42)), ...hearts.map((p) => at(p.x, p.y, p.z, 0.95))], glowM).castShadow = false;
  // ---- dreams go up from it, as they did that night
  const DREAMS = 22,
    bubM = new T.MeshStandardNodeMaterial({ transparent: true, depthWrite: false, roughness: 0.15 });
  bubM.colorNode = vec3(0.75, 0.85, 1);
  bubM.emissiveNode = vec3(0.28, 0.36, 0.55);
  bubM.opacityNode = float(0.42);
  const bub = new T.InstancedMesh(ball(1, 16), bubM, DREAMS),
    from = Array.from({ length: DREAMS }, () => [rnd() * PI * 2, 24 + rnd() * 90, rnd(), 0.9 + rnd() * 1.3]);
  bub.frustumCulled = false;
  bub.renderOrder = 5;
  G.add(bub);
  return {
    G, lit,
    step(now: number) {
      from.forEach(([a, r, p, s], i) => {
        const u = (now * 0.035 + p) % 1,
          [x, y, z] = spot(a, r);
        bub.setMatrixAt(i, M.copy(at(x + Math.sin(now * 0.5 + i) * 2, y + 5 + u * 46, z, s * Math.min(1, u * 9, (1 - u) * 9) + 0.001)));
      });
      bub.instanceMatrix.needsUpdate = true;
    },
  };
}
