// Lend Me Your Thunder: the sea of the nights on the boat. Long swells one can see by their crests, foam along the hull and a wake behind
// her, a pale way of light to the horizon, and the light of every bolt running over the water towards the eye.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { U } from './thunder-paint.js';
import { CALM, HULL, LEVEL, WAVES, half } from './thunder-hull.js';
import { SURGE, SWELL, clamp } from './thunder-game.js';
/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
const { Fn, Loop, uniform, uniformArray, float, vec2, vec3, positionLocal, positionWorld, cameraPosition, normalize, reflect, dot, length, pow, exp, max, abs, sin, cos, mix, smoothstep, mx_noise_float, attribute, varying, normalWorld } = TSL as N;
/** so many places at once from which light falls on the water, and so many where something breaks through it */
export const LIGHTS = 22,
  FEET = 8;
/** what all those lights do to a thing that stands near them */
export const shine = (L: N, at: N, n: N): N =>
  Fn(() => {
    const sum: N = vec3(0).toVar();
    Loop({ start: 0, end: LIGHTS, type: 'int', condition: '<' }, ({ i }: N) => {
      const l: N = L.element(i),
        d: N = vec3(l.x, 0.9, l.y).sub(at),
        r: N = dot(d, d);
      sum.addAssign(mix(vec3(1, 0.6, 0.26).mul(0.25), U.hot, l.w).mul(l.z).mul(max(dot(n, d.div(r.sqrt().max(0.05))), 0).mul(0.8).add(0.2)).div(r.mul(0.3).add(1)));
    });
    return sum.mul(U.soft.mul(0.5).oneMinus());
  })();
export class Water {
  mesh: THREE.Mesh;
  /** x, z, how bright, 1 the colour of the bolt or 0 lamplight */ lights = Array.from({ length: LIGHTS }, () => new THREE.Vector4(0, 0, 0, 0));
  /** x, z, how wide, how white */ feet = Array.from({ length: FEET }, () => new THREE.Vector4(0, 0, 1, 0));
  /** the same for the shaders */ L: N = uniformArray(this.lights, 'vec4');
  high = uniform(0);
  dir = uniform(1);
  /** the clock of the rules, for the swell that carries the crowd, and that of the picture, for all others */ t = uniform(0);
  now = uniform(0);
  /** how fast she goes, 0 to 1 */ run = uniform(0.4);
  /** where the island ahead stands in it */ isle = uniform(new THREE.Vector3(0, -90, 0));
  /** how much of the long swell there is */ long = uniform(1);
  /** how far one can see into it from above */ clear = uniform(0.25);
  constructor() {
    const NX = 150,
      NZ = 150,
      p: number[] = [],
      ix: number[] = [];
    // close together where she is, far apart towards the horizon
    for (let j = 0; j <= NZ; j++)
      for (let i = 0; i <= NX; i++) {
        const u = (i / NX) * 2 - 1,
          v = j / NZ;
        p.push(46 * u + 760 * Math.pow(u, 5), 0, 36 - 100 * v - 800 * Math.pow(v, 5));
        if (i < NX && j < NZ) {
          const a = j * (NX + 1) + i;
          ix.push(a, a + 1, a + NX + 1, a + 1, a + NX + 2, a + NX + 1);
        }
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, k) => (k % 3 === 1 ? 1 : 0)), 3));
    g.setIndex(ix);
    const m: N = new THREE.MeshBasicNodeMaterial({ fog: false, transparent: true, depthWrite: true }),
      L: N = this.L,
      F: N = uniformArray(this.feet, 'vec4'),
      half = (z: N): N =>
        z
          .lessThan(0)
          .select(pow(pow(z.negate().div(HULL.bow).clamp(0, 1), 2.2).oneMinus(), 1.1).mul(HULL.w), float(HULL.w).sub(pow(z.div(HULL.stern).clamp(0, 1), 2.4).mul(HULL.tuck))),
      // ---- how high it stands, and how steep: x and y the slope, z the height, w the height as a part of the highest
      shape = (q: N): { h: N; s: N } => {
        const r: N = smoothstep(CALM.from, CALM.to, length(q.add(vec2(0, 2)))),
          a: N = mix(CALM.near, CALM.far, r).mul(this.long).mul(smoothstep(820, 240, q.y.negate()));
        let h: N = float(0),
          s: N = vec2(0);
        for (const [kx, kz, v, w] of WAVES) {
          const f: N = q.x.mul(kx).add(q.y.sub(U.way).mul(kz)).sub(this.now.mul(v)),
            k: N = sin(f);
          h = h.add(k.add(k.mul(k).mul(0.35)).sub(0.17).mul(w));
          s = s.add(vec2(kx, kz).mul(cos(f).mul(k.mul(0.7).add(1)).mul(w)));
        }
        // the one that carries the crowd: just as the rules have it
        const f: N = q.x.mul(this.dir).mul(0.27).sub(this.t.mul(2.05)),
          up: N = this.high.mul(SWELL).mul(mix(1, 0.4, smoothstep(26, 70, length(q))));
        return { h: h.mul(a).add(sin(f).mul(up)), s: s.mul(a).add(vec2(cos(f).mul(0.27).mul(this.dir).mul(up), 0)) };
      },
      // ---- under her it lies low, so that it never comes over the planks
      own: N = positionLocal.xz,
      beam: N = abs(own.x).sub(half(own.y)),
      ends: N = max(own.y.negate().sub(HULL.bow), own.y.sub(HULL.stern)),
      off: N = smoothstep(-0.4, 2.6, max(beam, ends)),
      // nor over the island ahead
      lee: N = smoothstep(18, 27, length(own.sub(this.isle.xy))).max(this.isle.z.lessThan(0.1).select(float(1), float(0.06))),
      here = shape(own);
    m.positionNode = vec3(own.x, here.h.mul(off.mul(0.85).add(0.15)).mul(lee).add(LEVEL).sub(off.oneMinus().mul(0.35)), own.y);
    m.colorNode = Fn(() => {
      const w: N = positionWorld.xz.toVar(),
        q: N = w.sub(vec2(0, U.way)).toVar(),
        eye: N = cameraPosition.sub(positionWorld).toVar(),
        far: N = length(eye).toVar(),
        near: N = smoothstep(190, 24, far).toVar(),
        { h, s } = shape(w),
        H: N = h.toVar(),
        n1: N = mx_noise_float(vec3(q.mul(vec2(0.42, 1.05)), this.now.mul(0.45))).toVar(),
        n2: N = mx_noise_float(vec3(q.mul(vec2(1.3, 3.1)).add(n1), this.now.mul(0.8))).toVar(),
        S: N = s.add(vec2(n2.mul(0.1), n1.mul(0.2).add(n2.mul(0.16))).mul(near.mul(0.85).add(0.15))).toVar(),
        n: N = normalize(vec3(S.x.negate(), 1, S.y.negate())).toVar(),
        V: N = eye.div(far),
        r: N = reflect(V.negate(), n),
        glance: N = pow(dot(n, V).clamp(0, 1).oneMinus(), 4),
        // how near to the top of its wave this is
        top: N = smoothstep(-0.25, 1.15, H.div(mix(0.42, 1.5, max(smoothstep(CALM.from, CALM.to, length(w)), this.high)))).toVar(),
        dim: N = U.dark.mul(0.4).oneMinus(),
        // the water itself: black-blue in the troughs, and green where a crest is thin enough to see into
        body: N = mix(vec3(0.0035, 0.0085, 0.016), vec3(0.011, 0.05, 0.062), top.mul(top)).add(vec3(0.004, 0.02, 0.026).mul(max(S.y, 0).mul(2.2))),
        sky: N = mix(vec3(0.075, 0.11, 0.155), vec3(0.012, 0.019, 0.034), smoothstep(0, 0.5, r.y)),
        // a pale way that leads to where she is bound
        ahead: N = max(dot(r, normalize(vec3(0, 0.17, -1))), 0),
        way: N = pow(ahead, 90)
          .mul(0.5)
          .add(pow(ahead, 14).mul(0.075))
          .mul(U.rift.mul(1.5).add(1)),
        lace: N = mx_noise_float(vec3(q.mul(vec2(0.9, 1.5)), this.now.mul(0.3))).toVar(),
        fine: N = mx_noise_float(vec3(q.mul(vec2(2.1, 3.6)).add(n2.mul(0.7)), this.now.mul(0.35))).toVar(),
        // a net of foam: threads where the crest breaks, and thinner and thinner behind it
        net: N = smoothstep(0.17, 0.0, abs(lace.add(fine.mul(0.35)))).max(smoothstep(0.14, 0.0, abs(fine.add(n2.mul(0.3)))).mul(0.6)),
        cap: N = smoothstep(0.74, 1.0, top.add(n1.mul(0.2)).add(lace.mul(0.1))).mul(net.mul(0.85).add(smoothstep(0.94, 1.12, top.add(n1.mul(0.2))).mul(0.4))).mul(near.mul(0.8).add(0.2)),
        // ---- along the hull: a bow wave, a hem of foam, and the wake
        side: N = abs(w.x).sub(half(w.y)).toVar(),
        long: N = smoothstep(-HULL.bow - 0.8, -HULL.bow + 1.5, w.y).mul(smoothstep(HULL.stern + 0.6, HULL.stern - 0.4, w.y)),
        rag: N = lace.mul(0.5).add(n2.mul(0.35)),
        hem: N = smoothstep(0.75, 0.05, side.add(rag.mul(0.9))).mul(long),
        spread: N = w.y.add(HULL.bow).max(0),
        vee: N = smoothstep(0.9, 0, abs(abs(w.x).sub(spread.mul(0.47).add(1.2))).sub(rag.mul(0.8)))
          .mul(smoothstep(-HULL.bow - 0.2, -HULL.bow + 2.5, w.y))
          .mul(smoothstep(24, 4, spread))
          .mul(smoothstep(-0.2, 0.6, side)),
        aft: N = w.y.sub(HULL.stern),
        wake: N = smoothstep(-0.2, 1, aft)
          .mul(smoothstep(24, 3, aft))
          .mul(smoothstep(6.4, 3.2, abs(w.x).add(rag.mul(2.2)).sub(aft.mul(0.16))))
          .mul(net.add(smoothstep(0.1, 0.6, lace.add(n2.mul(0.6)))).clamp(0, 1)),
        surf: N = abs(length(w.sub(this.isle.xy)).sub(19.4).add(rag.mul(1.6))),
        white: N = cap.mul(0.75).add(hem.add(vee.mul(0.75)).add(wake.mul(0.7)).mul(this.run.mul(0.7).add(0.35))).add(smoothstep(1.3, 0.1, surf).mul(this.isle.z)).toVar(),
        // ---- what the bolts do to it
        glow: N = vec3(0).toVar(),
        // light that has gone through water comes back greener than it fell
        SEA: N = U.hot.mul(vec3(0.34, 0.86, 0.9)).add(vec3(0, 0.05, 0.075)).toVar(),
        inside: N = float(0).toVar();
      Loop({ start: 0, end: FEET, type: 'int', condition: '<' }, ({ i }: N) => {
        const f: N = F.element(i),
          d: N = length(w.sub(f.xy)).div(f.z);
        white.addAssign(smoothstep(0.34, 0.02, abs(d.sub(1).add(rag.mul(0.42)))).add(smoothstep(1, 0.2, d).mul(smoothstep(-0.1, 0.4, lace.add(n2))).mul(0.6)).mul(f.w));
      });
      Loop({ start: 0, end: LIGHTS, type: 'int', condition: '<' }, ({ i }: N) => {
        const l: N = L.element(i),
          d: N = w.sub(l.xy),
          to: N = normalize(cameraPosition.xz.sub(l.xy)),
          along: N = dot(d, to),
          across: N = d.x.mul(to.y).sub(d.y.mul(to.x)),
          // a streak that comes towards the eye, broken by every small wave
          wide: N = max(along, 0).mul(0.055).add(0.42).add(n2.mul(0.3)),
          streak: N = exp(across.mul(across).div(wide.mul(wide)).negate())
            .mul(smoothstep(-0.8, 0.7, along))
            .mul(exp(max(along, 0).mul(-0.13)))
            .mul(smoothstep(-0.32, 0.3, n2.add(n1.mul(0.5)))),
          pool: N = float(1).div(dot(d, d).mul(0.22).add(1)).toVar(),
          face: N = dot(S, d.div(length(d).add(0.5))).mul(-1.6).add(0.85).clamp(0.2, 2),
          c: N = mix(vec3(1, 0.6, 0.26), U.hot, l.w).mul(l.z),
          b: N = mix(vec3(0.6, 0.42, 0.24), SEA, l.w).mul(l.z);
        glow.addAssign(c.mul(streak.mul(0.72)).add(b.mul(pool.mul(face).mul(0.17))));
        inside.addAssign(l.z.mul(l.w).mul(pool));
      });
      // a halo is a flash of its own: with the gentle setting there is less of it
      const soft: N = U.soft.mul(0.55).oneMinus(),
        flash: N = vec3(0.86, 0.93, 1).mul(U.sky).mul(top.mul(0.16).add(glance.mul(0.3)).add(max(S.y, 0).mul(0.5)).add(0.035));
      return body
        .add(sky.mul(glance.mul(0.85).add(0.035)))
        .add(vec3(0.5, 0.64, 0.82).mul(way).mul(near.mul(0.4).add(0.6)))
        .mul(dim)
        .add(vec3(0.2, 0.27, 0.33).mul(white.min(1.3)).mul(U.sky.mul(0.9).add(1)))
        .add(U.hot.mul(white.min(1)).mul(inside.min(1.6)).mul(0.22).mul(soft))
        .add(glow.mul(soft))
        // a crest one can see into has the light within it
        .add(SEA.mul(inside.min(2.2)).mul(top.mul(top)).mul(this.high.mul(0.24).add(0.05)).mul(soft))
        .add(flash);
    })();
    m.opacityNode = Fn(() => {
      const eye: N = cameraPosition.sub(positionWorld),
        far: N = length(eye),
        down: N = eye.y.div(far),
        wave: N = mx_noise_float(vec3(positionWorld.xz.sub(vec2(0, U.way)).mul(0.7), this.now.mul(0.5)));
      return this.clear.mul(smoothstep(0.24, 0.62, down)).mul(smoothstep(110, 40, far)).mul(wave.mul(0.35).add(0.62)).oneMinus();
    })();
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -5;
  }
}

/** the wave that the bell calls: it stands up beside the boat, curls, breaks over the rail and runs off across the planks */
export class Breaker {
  mesh: THREE.Mesh;
  private p: Float32Array;
  private side = 1;
  /** seconds since it broke; before that nothing */ private after = 9;
  private froth = uniform(0);
  private there = uniform(0);
  private now = uniform(0);
  static NU = 30;
  static NV = 40;
  constructor(L: N) {
    const { NU, NV } = Breaker,
      n = (NU + 1) * (NV + 1),
      g = new THREE.BufferGeometry(),
      uv = new Float32Array(n * 2),
      ix: number[] = [];
    this.p = new Float32Array(n * 3);
    for (let j = 0; j <= NV; j++)
      for (let i = 0; i <= NU; i++) {
        const a = j * (NU + 1) + i;
        uv.set([i / NU, j / NV], a * 2);
        if (i < NU && j < NV) ix.push(a, a + 1, a + NU + 1, a + 1, a + NU + 2, a + NU + 1);
      }
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3).fill(0.577), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aW', new THREE.BufferAttribute(uv, 2));
    g.setIndex(ix);
    const m: N = new THREE.MeshBasicNodeMaterial({ fog: false, transparent: true, depthWrite: false, side: THREE.DoubleSide }),
      w: N = varying(attribute('aW', 'vec2')),
      at: N = positionWorld,
      eye: N = cameraPosition.sub(at),
      n1: N = normalize(normalWorld),
      edge: N = abs(dot(n1, normalize(eye))).oneMinus(),
      // threads that run up the face and over the lip
      run: N = mx_noise_float(vec3(at.z.mul(1.5), w.x.mul(5).sub(this.now.mul(2.4)), this.now.mul(0.3))),
      fine: N = mx_noise_float(vec3(at.z.mul(3.4).add(run), w.x.mul(11).sub(this.now.mul(3.1)), 4)),
      lace: N = smoothstep(0.2, 0.0, abs(run.add(fine.mul(0.4)))),
      lip: N = smoothstep(0.72, 1, w.x.add(fine.mul(0.09))),
      white: N = lace.mul(0.4).mul(smoothstep(0.1, 0.6, w.x)).add(lip.mul(0.95)).add(this.froth.mul(lace.mul(0.8).add(smoothstep(-0.1, 0.5, run).mul(0.4)))).clamp(0, 1.15),
      thin: N = smoothstep(0.25, 0.8, w.x);
    m.colorNode = mix(vec3(0.008, 0.032, 0.045), vec3(0.03, 0.15, 0.165), thin)
      .add(vec3(0.05, 0.12, 0.14).mul(pow(edge, 2.2)))
      .add(vec3(0.42, 0.54, 0.6).mul(white))
      .mul(U.sky.mul(1.2).add(1))
      .add(shine(L, at, n1).mul(vec3(0.5, 0.95, 0.9)).mul(white.mul(0.5).add(0.35)));
    m.opacityNode = this.there.mul(mix(mix(0.72, 0.96, white), white.mul(0.85).add(0.12), this.froth)).mul(smoothstep(0, 0.05, w.y)).mul(smoothstep(1, 0.95, w.y));
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    this.mesh.visible = false;
  }
  /** `m` while it is on its way. Whether anything of it is there */
  draw(m: { x: number; t: number; d: number } | undefined, dt: number, now: number) {
    if (m) {
      this.side = Math.sign(m.x);
      this.after = 0;
    } else this.after += dt;
    const DRY = 1.7,
      on = !!m || this.after < DRY;
    this.mesh.visible = on;
    this.now.value = now;
    if (!on) return on;
    const { NU, NV } = Breaker,
      ease = (v: number) => v * v * (3 - 2 * v),
      u = m ? ease(clamp((m.t / m.d - 0.12) / 0.88, 0, 1)) : 1,
      // how far it has come over, and how far it has gone flat
      fall = m ? 0 : ease(clamp(this.after / 0.2, 0, 1)),
      flat = m ? 0 : ease(clamp((this.after - 0.08) / 0.24, 0, 1)),
      gone = m ? 0 : clamp((this.after - 0.7) / (DRY - 0.7), 0, 1);
    this.there.value = Math.min(1, u * 4) * (1 - gone);
    this.froth.value = flat;
    for (let j = 0; j <= NV; j++) {
      const v = j / NV,
        z = -8.4 + 15.4 * v,
        env = Math.pow(Math.sin(Math.PI * clamp(v, 0.001, 0.999)), 0.55) * (1 + 0.09 * Math.sin(z * 1.1 + now * 0.7) + 0.05 * Math.sin(z * 2.7 - now)),
        H = Math.max(0.01, 5.6 * u * env * (1 - 0.35 * fall)),
        rail = half(z),
        // the inner end of the water on the deck: the same round as in the rules
        inner = SURGE.x - Math.sqrt(Math.max(0, SURGE.r ** 2 - z * z)) + 0.25 * Math.sin(z * 2.3) + 0.5 * gone,
        curl = Math.PI * (0.35 + 0.65 * u + 0.12 * fall),
        r = H * 0.33,
        cx = rail + 2.6 - 1.1 * u - 4.4 * fall,
        cy = LEVEL + H - r;
      for (let i = 0; i <= NU; i++) {
        const s = i / NU;
        let x: number, y: number;
        if (s < 0.45) {
          const k = s / 0.45;
          x = cx + 4.6 * Math.pow(1 - k, 1.4);
          y = LEVEL + H * ease(k);
        } else {
          const a = ((s - 0.45) / 0.55) * curl;
          x = cx - r * 1.25 * Math.sin(a);
          y = cy + r * Math.cos(a);
        }
        // on the planks it is a sheet with a thick front
        const fx = rail + 1.2 + (Math.min(inner, rail) - rail - 1.2) * s,
          fy = (fx > rail ? 0.1 : 0.16) + 0.42 * Math.exp(-81 * (1 - s) * (1 - s)) * (1 - gone) + 0.05 * Math.sin(z * 2 + s * 9 + now * 6);
        this.p.set([this.side * (x + (fx - x) * flat), y + (fy - y) * flat, z], (j * (NU + 1) + i) * 3);
      }
    }
    const g = this.mesh.geometry;
    g.attributes.position.needsUpdate = true;
    g.computeVertexNormals();
    return on;
  }
}
