// A Nice Quiet Hill: the folk. One small sculpted goat for all of them, drawn hundreds of times, in six cloths; the pattern is
// painted in the material, so that it stays sharp.
import * as T from 'three/webgpu';
import { abs, attribute, float, floor, fract, length, mix, positionGeometry, smoothstep, varying, vec2, vec3 } from 'three/tsl';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { at, join, uNight } from './hill-kit.js';

/** as high as a goat is */
const TALL = 1.06;
/** filled as soon as the sculpture has been fetched; everybody shares it */
export const GOAT = new T.BufferGeometry();
type N = ReturnType<typeof float>;
export const GOATM = (() => {
  const m = new T.MeshStandardNodeMaterial({ roughness: 0.5 }),
    cloth = varying(attribute('aC', 'float') as never) as unknown as N,
    k = varying(attribute('aK', 'float') as never) as unknown as N,
    is = (n: number) => smoothstep(0.6, 0.4, abs(k.sub(n))),
    p = vec2(positionGeometry.x.add(positionGeometry.z.mul(0.5)), positionGeometry.y).mul(6.4),
    q = fract(p).sub(0.5),
    // six wax prints: dots, slanting stripes, diamonds, zigzag, checks, rings
    cut = (d: N) => smoothstep(0.02, -0.02, d),
    prints = [
      cut(length(q).sub(0.27) as N),
      cut(abs(fract(p.x.add(p.y).mul(0.6)).sub(0.5)).sub(0.22) as N),
      cut(abs(q.x).add(abs(q.y)).sub(0.32) as N),
      cut(abs(fract(p.y.add(abs(fract(p.x).sub(0.5)).mul(0.8)).mul(0.8)).sub(0.5)).sub(0.2) as N),
      abs(floor(p.x.mul(1.2)).add(floor(p.y.mul(1.2))).mod(2)) as unknown as N,
      cut(abs(length(q).sub(0.3)).sub(0.1) as N),
    ],
    pairs: [number[], number[]][] = [
      [[0.01, 0.09, 0.62], [1, 0.52, 0.03]],
      [[0.72, 0.03, 0.02], [1, 0.86, 0.6]],
      [[0, 0.36, 0.38], [1, 0.3, 0.02]],
      [[0.26, 0.03, 0.2], [1, 0.6, 0.06]],
      [[1, 0.48, 0.02], [0.5, 0.02, 0.05]],
      [[0.04, 0.32, 0.05], [1, 0.78, 0.2]],
    ];
  let c = vec3(0, 0, 0);
  pairs.forEach(([a, b], n) => {
    c = c.add(mix(vec3(a[0], a[1], a[2]), vec3(b[0], b[1], b[2]), prints[n]).mul(is(n))) as typeof c;
  });
  const skin = attribute('color', 'vec3') as unknown as ReturnType<typeof vec3>;
  m.colorNode = mix(skin.mul(1.12), c, smoothstep(0.45, 0.55, cloth));
  // nobody is lost in the dark
  m.emissiveNode = (m.colorNode as typeof c).mul(uNight).mul(0.22);
  return m;
})();
export function goats(g: GLTF) {
  if (GOAT.attributes.position) return;
  let m: T.Mesh | null = null;
  g.scene.updateMatrixWorld(true);
  g.scene.traverse((o) => void ((o as T.Mesh).isMesh && (m = o as T.Mesh)));
  const body = (m as unknown as T.Mesh).geometry.clone().toNonIndexed(),
    col = body.attributes.color,
    n = col.count,
    c = new Float32Array(n * 3),
    k = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    c.set([col.getX(i), col.getY(i), col.getZ(i)], i * 3);
    k[i] = col.getW(i);
  }
  body.setAttribute('color', new T.BufferAttribute(c, 3));
  body.setAttribute('aC', new T.BufferAttribute(k, 1));
  // two eyes, large enough to be seen from up here
  const eyes = [-0.155, 0.155].map((x) => {
    const e = new T.IcosahedronGeometry(0.062, 0).applyMatrix4(at(x, 0.5, 0.37, 1, 1.35, 0.7)),
      v = e.attributes.position.count;
    e.deleteAttribute('uv');
    e.setAttribute('color', new T.BufferAttribute(new Float32Array(v * 3).fill(0.012), 3));
    e.setAttribute('aC', new T.BufferAttribute(new Float32Array(v), 1));
    return e;
  });
  for (const a of Object.keys(body.attributes)) if (!['position', 'normal', 'color', 'aC'].includes(a)) body.deleteAttribute(a);
  const all = join([body, ...eyes]);
  all.computeBoundingBox();
  const b = all.boundingBox!,
    s = TALL / (b.max.y - b.min.y);
  all.translate(0, -b.min.y, 0).scale(s, s, s);
  all.setAttribute('aK', new T.BufferAttribute(new Float32Array(all.attributes.position.count), 1));
  GOAT.copy(all);
}
/** many of them at once, each in its own cloth */
export function flock(n: number, every = 0) {
  const g = GOAT.clone();
  g.setAttribute('aK', new T.InstancedBufferAttribute(new Float32Array(n).map((_, i) => (every || i * 5 + ((i / 6) | 0)) % 6), 1));
  const m = new T.InstancedMesh(g, GOATM, n);
  m.frustumCulled = false;
  m.castShadow = m.receiveShadow = true;
  return m;
}
