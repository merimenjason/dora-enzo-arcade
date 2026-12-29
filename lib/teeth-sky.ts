// The Road Has Teeth: everything that is not the road: the board overhead, the cloud sea, what stands in the distance.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { inst, seeded } from './teeth-skin.js';
/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any; // a shader node
const { uniform, positionGeometry, vec3, float, mix, smoothstep, floor, max, pow, normalize, attribute } = TSL as N;

// ---------------------------------------------------------------- the sky: moon or sun, stars, the cloud sea, needles of rock
export const HAZE = {
  night: new THREE.Color('#4d5a70'),
  low: new THREE.Color('#171d28'),
  day: new THREE.Color('#c3cedb'),
  cloud: new THREE.Color('#8d97a8'),
};
export class Sky {
  sunDir = new THREE.Vector3(0.55, 0.72, 0.42).normalize();
  uDeck: N = uniform(-200);
  private uC: N = uniform(new THREE.Vector3());
  private dome: THREE.Mesh;
  private stars: THREE.Mesh;
  private peaks: THREE.InstancedMesh;
  constructor(S: THREE.Scene, uLow: N, uDay: N) {
    const put = (g: THREE.BufferGeometry, m: THREE.Material, order: number) => {
        const o = new THREE.Mesh(g, m);
        o.frustumCulled = false;
        o.renderOrder = order;
        S.add(o);
        return o;
      },
      rnd = seeded(7),
      v = (c: THREE.Color) => vec3(c.r, c.g, c.b);
    {
      const m: N = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, fog: false }),
        d = normalize(positionGeometry),
        top = mix(mix(vec3(0.012, 0.018, 0.035), vec3(0.16, 0.24, 0.38), uDay), vec3(0.004, 0.005, 0.009), uLow),
        base = mix(mix(v(HAZE.night), v(HAZE.day), uDay), v(HAZE.low), uLow),
        sd = vec3(this.sunDir.x, this.sunDir.y, this.sunDir.z),
        c = (TSL as N).dot(d, sd),
        moon = smoothstep(0.9965, 0.997, c),
        halo = pow(max(0, c), 24).mul(mix(0.25, 0.5, uDay));
      m.colorNode = mix(base, top, smoothstep(-0.02, 0.5, d.y)).add(moon.mul(1.6).add(halo).mul(float(1).sub(uLow)));
      this.dome = put(new THREE.SphereGeometry(4600, 40, 24), m, -10);
    }
    {
      const a: number[] = [];
      for (let i = 0; i < 700; i++) {
        const y = 0.05 + rnd() * 0.95,
          q = rnd() * 6.283,
          r = Math.sqrt(1 - y * y);
        a.push(Math.cos(q) * r * 4300, y * 4300, Math.sin(q) * r * 4300, 5 + rnd() * rnd() * 13);
      }
      const m: N = new THREE.MeshBasicNodeMaterial({ fog: false, depthWrite: false, transparent: true }),
        i = attribute('aI', 'vec4');
      m.positionNode = i.xyz.add(positionGeometry.mul(i.w));
      m.colorNode = vec3(1, 1, 1);
      m.opacityNode = float(1).sub(max(uLow, uDay));
      this.stars = put(inst(new THREE.OctahedronGeometry(1), 700, [['aI', new Float32Array(a), 4]]), m, -9);
    }
    {
      // one set of puffs that follows you round. The ones about to swallow the camera shrink away, so going through never blinds you
      const W = 2600,
        count = 620,
        a: number[] = [];
      for (let i = 0; i < count; i++) a.push(rnd() * W, rnd() * W, 50 + rnd() * 75, rnd());
      const m: N = new THREE.MeshStandardNodeMaterial({ roughness: 1 }),
        i = attribute('aI', 'vec4'),
        uC = this.uC,
        x = i.x.add(floor(uC.x.sub(i.x).div(W).add(0.5)).mul(W)),
        z = i.y.add(floor(uC.z.sub(i.y).div(W).add(0.5)).mul(W)),
        y = this.uDeck.add(i.w.mul(16)).sub(8),
        away = vec3(x, y, z).sub(uC).length(),
        r = i.z.mul(smoothstep(70, 230, away));
      m.positionNode = vec3(x, y, z).add(positionGeometry.mul(vec3(r, r.mul(0.33), r)));
      m.colorNode = mix(vec3(0.72, 0.75, 0.8), vec3(0.86, 0.88, 0.92), uDay);
      m.emissiveNode = mix(vec3(0.05, 0.065, 0.095), vec3(0.015, 0.018, 0.025), uLow);
      const o = put(inst(new THREE.IcosahedronGeometry(1, 3), count, [['aI', new Float32Array(a), 4]]), m, 0);
      o.castShadow = false;
    }
    {
      const geo = new THREE.ConeGeometry(1, 1, 7, 5).toNonIndexed(),
        p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i),
          a = Math.atan2(p.getZ(i), p.getX(i)),
          w = 1 + 0.22 * Math.sin(a * 3 + y * 9) + 0.12 * Math.sin(y * 31);
        p.setX(i, p.getX(i) * w);
        p.setZ(i, p.getZ(i) * w);
      }
      geo.computeVertexNormals();
      this.peaks = new THREE.InstancedMesh(
        geo,
        new THREE.MeshStandardNodeMaterial({ color: '#5a616e', roughness: 1, flatShading: true }),
        95,
      );
      this.peaks.frustumCulled = false;
      S.add(this.peaks);
    }
  }
  /** something still, to measure everything else against. P is her body lying quiet */
  plant(P: Float64Array, n: number, deck: number, seed: number) {
    const rnd = seeded(911 + seed),
      M = new THREE.Matrix4();
    let c = 0;
    for (let i = 0; i < 1800 && c < 95; i++) {
      const j = ((rnd() * n) | 0) * 3,
        q = rnd() * 6.283,
        d = 170 + rnd() * 900,
        x = P[j] + Math.cos(q) * d,
        z = P[j + 2] + Math.sin(q) * d,
        r = 26 + rnd() * 52,
        k = rnd(),
        e0 = (n - 1) * 3,
        a = Math.atan2(P[e0 + 2] - P[e0 - 58], P[e0] - P[e0 - 60]),
        ex = x - P[e0],
        ez = z - P[e0 + 2],
        al = ex * Math.cos(a) + ez * Math.sin(a);
      let ok = !(
        al > -60 &&
        al < 620 &&
        Math.abs(ez * Math.cos(a) - ex * Math.sin(a)) < 170 + r
      ); /* nothing stands in the way of the last leap */
      for (let e = 0; e < n && ok; e += 4) if (Math.hypot(P[e * 3] - x, P[e * 3 + 2] - z) < 130 + r * 1.35) ok = false;
      if (ok)
        this.peaks.setMatrixAt(
          c++,
          M.compose(
            new THREE.Vector3(x, deck - 120 + k * 130, z),
            new THREE.Quaternion().setFromEuler(new THREE.Euler(0, k * 7, 0)),
            new THREE.Vector3(r, 520 + k * 300, r),
          ),
        );
    }
    this.peaks.count = c;
    this.peaks.instanceMatrix.needsUpdate = true;
  }
  follow(p: THREE.Vector3) {
    this.dome.position.copy(p);
    this.stars.position.copy(p);
    this.uC.value.copy(p);
  }
}
