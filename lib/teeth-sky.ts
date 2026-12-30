// The Road Has Teeth: everything that is not the road. A dark blue board with nails in it, a sea of wood shavings, and tools standing
// on end so far off and so dim that you may take them for rock. Nothing in the game says so.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { inst, seeded } from './teeth-skin.js';
import { part } from './teeth-blocks.js';
import { at, cone, cyl, join } from './teeth-wood.js';
import { dotRow, grain, paint, pixel, slope, type N } from './teeth-paint.js';
/* eslint-disable @typescript-eslint/no-explicit-any */
const {
  uniform,
  attribute,
  positionGeometry,
  normalGeometry,
  normalize,
  varying,
  vec2,
  vec3,
  float,
  mix,
  smoothstep,
  floor,
  fract,
  max,
  pow,
  abs,
  sin,
  cos,
  atan,
  dot,
  length,
  vertexColor,
} = TSL as N;

export const HAZE = {
  night: new THREE.Color('#223c66'),
  low: new THREE.Color('#0d1a22'),
  day: new THREE.Color('#dcd9c4'),
  cloud: new THREE.Color('#8f8d86'),
};
const TOOLS = 84,
  WIDE = [0.62, 0.95, 0.72];
/** three tools, each standing on its handle, one high and about one wide */
function toolGeos() {
  const lathe = (pts: number[][], n = 14) =>
    new THREE.LatheGeometry(
      pts.map(([x, y]) => new THREE.Vector2(x, y)),
      n,
    );
  return [
    // a pencil
    join([
      part(cyl(1, 1, 0.84, 6), '#7d4a3c', at(0, -0.08, 0)),
      part(new THREE.CylinderGeometry(0.3, 0.98, 0.1, 12), '#a98e68', at(0, 0.39, 0)),
      part(cone(0.3, 0.05, 10), '#20242c', at(0, 0.465, 0)),
    ]),
    // a chisel, blade up
    join([
      part(
        lathe([
          [0.7, -0.5],
          [0.95, -0.42],
          [0.8, -0.25],
          [0.98, -0.08],
          [0.9, 0.02],
          [0.55, 0.05],
          [0.5, 0.1],
        ]),
        '#7a5638',
      ),
      part(cyl(0.6, 0.66, 0.05, 14), '#5b6068', at(0, 0.03, 0)),
      part(new THREE.CylinderGeometry(0.95, 0.5, 0.34, 4, 1).rotateY(Math.PI / 4), '#74808f', at(0, 0.27, 0, 1, 1, 0.26)),
      part(new THREE.CylinderGeometry(1.02, 0.95, 0.06, 4, 1).rotateY(Math.PI / 4), '#a3b1c2', at(0, 0.47, 0, 1, 1, 0.16)),
    ]),
    // a brush
    join([
      part(
        lathe([
          [0.2, -0.5],
          [0.5, -0.3],
          [0.62, -0.05],
          [0.42, 0.12],
        ]),
        '#46546c',
      ),
      part(cyl(0.56, 0.44, 0.13, 14), '#8c949e', at(0, 0.18, 0)),
      part(
        lathe([
          [0.56, 0.24],
          [0.86, 0.32],
          [0.7, 0.42],
          [0.02, 0.52],
        ]),
        '#3b3230',
      ),
    ]),
  ];
}
/** one shaving: a long strip that has rolled itself up. x: along the strip, y: across it; the curling is done as it is drawn */
const strip = () => new THREE.PlaneGeometry(1, 1, 46, 2).translate(0.5, 0, 0);

export class Sky {
  sunDir = new THREE.Vector3(0.58, 0.66, 0.46).normalize();
  uDeck: N = uniform(-200);
  private uC: N = uniform(new THREE.Vector3());
  private dome: THREE.Mesh;
  private stars: THREE.Mesh;
  private moon: THREE.Mesh;
  private tools: THREE.InstancedMesh[];
  constructor(S: THREE.Scene, uLow: N, uDay: N) {
    const put = (g: THREE.BufferGeometry, m: THREE.Material, order: number) => {
        const o = new THREE.Mesh(g, m);
        o.frustumCulled = false;
        o.renderOrder = order;
        S.add(o);
        return o;
      },
      rnd = seeded(7),
      v = (c: THREE.Color) => vec3(c.r, c.g, c.b),
      sd = vec3(this.sunDir.x, this.sunDir.y, this.sunDir.z);
    {
      // the board: long planks, brushed over in blue, thinner towards the far end where the light gets in
      const m: N = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, fog: false }),
        d = normalize(varying(positionGeometry)),
        az = atan(d.z, d.x),
        hi = max(0, d.y),
        turn = az.div(6.28318),
        plank = hi.mul(7),
        id = floor(plank),
        seam = smoothstep(0.022, 0.006, abs(fract(plank).sub(0.5)).negate().add(0.5)).mul(smoothstep(0.1, 0.2, hi)),
        g = grain(vec2(turn.mul(3).add(id.mul(0.37)), hi.mul(2.6))).x.sub(0.5),
        brush = grain(vec2(turn.mul(9), hi.mul(0.9).add(0.4))).y.sub(0.5),
        tone = fract(sin(id.mul(12.9)).mul(43.7))
          .sub(0.5)
          .mul(0.16),
        top = mix(mix(paint('#081a45'), paint('#5b9cc0'), uDay), paint('#050c10'), uLow),
        mid = mix(mix(paint('#17386f'), paint('#a9c9c4'), uDay), paint('#0a151c'), uLow),
        base = mix(mix(v(HAZE.night), v(HAZE.day), uDay), v(HAZE.low), uLow),
        c = dot(d, sd),
        halo = pow(max(0, c), 26)
          .mul(0.42)
          .add(pow(max(0, c), 380).mul(0.7)),
        sky = mix(mix(base, mid, smoothstep(-0.02, 0.22, d.y)), top, smoothstep(0.18, 0.72, d.y)),
        wood = smoothstep(0.02, 0.2, hi);
      m.colorNode = sky
        .mul(g.mul(0.55).add(brush.mul(0.35)).add(tone).mul(wood).add(1))
        .mul(seam.mul(0.4).oneMinus())
        .add(mix(paint('#7fa8e8'), paint('#ffe2ac'), uDay).mul(halo).mul(uLow.oneMinus()));
      this.dome = put(new THREE.SphereGeometry(4600, 48, 28), m, -10);
    }
    {
      // nails, and flecks off somebody's brush
      const a: number[] = [],
        n = 760;
      for (let i = 0; i < n; i++) {
        const y = 0.06 + rnd() * 0.94,
          q = rnd() * 6.283,
          r = Math.sqrt(1 - y * y),
          nail = i % 7 === 0;
        a.push(Math.cos(q) * r * 4300, y * 4300, Math.sin(q) * r * 4300, nail ? 15 + rnd() * 17 : -(3.5 + rnd() * rnd() * 11));
      }
      const m: N = new THREE.MeshBasicNodeMaterial({ fog: false, depthWrite: false, transparent: true }),
        i = attribute('aI', 'vec4'),
        nail = varying(smoothstep(-1, 1, i.w)),
        n3 = varying(normalGeometry),
        lit = max(0, dot(normalize(n3), normalize(vec3(0.5, 0.8, 0.3)))),
        tint = varying(fract(i.x.mul(0.137)));
      m.positionNode = i.xyz.add(positionGeometry.mul(abs(i.w)));
      m.colorNode = mix(
        mix(paint('#f4ead2'), mix(paint('#9fc4ff'), paint('#e8b7a0'), smoothstep(0.8, 0.82, tint)), smoothstep(0.55, 0.57, tint)),
        mix(paint('#2a3a58'), paint('#e6eefc'), pow(lit, 1.6)).add(pow(lit, 24).mul(0.6)),
        nail,
      );
      m.opacityNode = float(1).sub(max(uLow, uDay.mul(0.62)));
      this.stars = put(inst(new THREE.SphereGeometry(1, 10, 8), n, [['aI', new Float32Array(a), 4]]), m, -9);
    }
    {
      // the moon: cut round with a gouge out of something pale, with a ring of dots. By day it is only light
      const m: N = new THREE.MeshBasicNodeMaterial({ fog: false, depthWrite: false, transparent: true }),
        p = varying(positionGeometry),
        r = length(p.xy),
        an = atan(p.y, p.x).div(6.28318).add(0.5),
        cut = grain(p.xy.mul(0.62).add(0.21)).w,
        sl = slope(p.xy.mul(0.62).add(0.21)),
        w = pixel(p.xy),
        ring = max(dotRow(an.mul(34), r.sub(0.83).mul(5.4), 0.27, w.mul(5.4)), dotRow(an.mul(22), r.sub(0.62).mul(4.6), 0.24, w.mul(4.6))),
        face = paint('#f2ecd6').mul(cut.mul(0.3).add(0.72)).add(sl.x.add(sl.y).mul(0.12));
      m.colorNode = mix(mix(face, paint('#93a9cc'), ring.mul(0.75)).mul(1.12), vec3(3.2, 2.7, 1.9), uDay);
      m.opacityNode = smoothstep(1, 0.985, r).mul(uLow.oneMinus());
      this.moon = put(new THREE.CircleGeometry(1, 48), m, -8);
      this.moon.scale.setScalar(215);
    }
    const W = 2600,
      uC = this.uC,
      wrap = (i: N) => ({
        x: i.x.add(floor(uC.x.sub(i.x).div(W).add(0.5)).mul(W)),
        z: i.y.add(floor(uC.z.sub(i.y).div(W).add(0.5)).mul(W)),
      });
    {
      // what lies under the top shavings: more of them, only seen as a soft pale heap
      const count = 420,
        a: number[] = [];
      for (let i = 0; i < count; i++) a.push(rnd() * W, rnd() * W, 70 + rnd() * 70, rnd());
      const m: N = new THREE.MeshStandardNodeMaterial({ roughness: 1 }),
        i = attribute('aI', 'vec4'),
        { x, z } = wrap(i),
        y = this.uDeck.sub(26).add(i.w.mul(12)),
        away = vec3(x, y, z).sub(uC).length(),
        r = i.z.mul(smoothstep(70, 230, away)),
        P = vec3(x, y, z).add(positionGeometry.mul(vec3(r, r.mul(0.3), r))),
        g = grain(varying(vec2(P.x.add(P.z.mul(0.6)).mul(0.0035), P.z.sub(P.x.mul(0.6)).mul(0.012)).add(i.w)));
      m.positionNode = P;
      m.colorNode = paint('#a8804e').mul(g.x.mul(0.8).add(0.5));
      m.emissiveNode = mix(vec3(0.02, 0.028, 0.045), vec3(0.004, 0.006, 0.008), uLow);
      put(inst(new THREE.IcosahedronGeometry(1, 3), count, [['aI', new Float32Array(a), 4]]), m, 0).castShadow = false;
    }
    {
      // the shavings: one set that follows you round. Those about to swallow the camera shrink away, so going through never blinds you
      const count = 900,
        a: number[] = [],
        b: number[] = [];
      for (let i = 0; i < count; i++) {
        a.push(rnd() * W, rnd() * W, 30 + rnd() * rnd() * 74, rnd());
        b.push(rnd() * 6.283, (1.5 + rnd() * 1.6) * 6.283, 0.4 + rnd() * 0.5, (rnd() - 0.5) * 0.7);
      }
      const m: N = new THREE.MeshStandardNodeMaterial({ roughness: 0.72, side: THREE.DoubleSide }),
        i = attribute('aI', 'vec4'),
        j = attribute('aJ', 'vec4'),
        { x, z } = wrap(i),
        y = this.uDeck.add(i.w.mul(22)).sub(6),
        away = vec3(x, y, z).sub(uC).length(),
        r = i.z.mul(smoothstep(70, 230, away)),
        u = positionGeometry.x,
        th = u.mul(j.y).add(i.w.mul(6.283)),
        rad = u.mul(0.72).add(0.28),
        across = positionGeometry.y.mul(j.z).add(u.sub(0.5).mul(j.w)),
        ca = cos(j.x),
        sa = sin(j.x),
        cx = cos(th).mul(rad),
        cy = sin(th).mul(rad).mul(0.74),
        nx = cos(th),
        ny = sin(th);
      m.positionNode = vec3(x, y, z).add(vec3(cx.mul(ca).sub(across.mul(sa)), cy, cx.mul(sa).add(across.mul(ca))).mul(r));
      m.normalNode = normalize((TSL as N).cameraViewMatrix.mul((TSL as N).vec4(varying(vec3(nx.mul(ca), ny, nx.mul(sa))), 0)).xyz).mul(
        (TSL as N).faceDirection,
      );
      const uv = varying(vec2(u.mul(2.2).add(i.w.mul(5)), positionGeometry.y.mul(0.16).add(i.w.mul(3)))),
        g = grain(uv),
        e = varying(abs(positionGeometry.y).mul(2)),
        inner = varying(smoothstep(0.75, 0.1, u));
      m.colorNode = paint('#e9bf84')
        .mul(g.x.mul(0.55).add(0.66))
        .mul(smoothstep(0.9, 1, e).mul(0.25).oneMinus())
        .mul(inner.mul(0.45).oneMinus());
      // thin enough for the light to come through
      m.emissiveNode = mix(mix(paint('#6d5a4a').mul(0.3), paint('#d8b27a').mul(0.12), uDay), vec3(0.008, 0.012, 0.014), uLow).mul(
        inner.mul(0.6).oneMinus(),
      );
      put(
        inst(strip(), count, [
          ['aI', new Float32Array(a), 4],
          ['aJ', new Float32Array(b), 4],
        ]),
        m,
        0,
      ).castShadow = false;
    }
    {
      const m: N = new THREE.MeshStandardNodeMaterial({ roughness: 0.8 });
      m.colorNode = vertexColor().rgb.mul(mix(vec3(0.34, 0.36, 0.44), vec3(0.8, 0.82, 0.86), uDay));
      this.tools = toolGeos().map((g) => {
        const o = new THREE.InstancedMesh(g, m, TOOLS);
        o.frustumCulled = false;
        S.add(o);
        return o;
      });
    }
  }
  /** something still, to measure everything else against. P is her body lying quiet */
  plant(P: Float64Array, n: number, deck: number, seed: number) {
    const rnd = seeded(911 + seed),
      M = new THREE.Matrix4();
    const c = this.tools.map(() => 0);
    let k3 = 0;
    for (let i = 0; i < 1800 && k3 < TOOLS; i++) {
      const j = ((rnd() * n) | 0) * 3,
        q = rnd() * 6.283,
        d = 380 + rnd() * 1000,
        x = P[j] + Math.cos(q) * d,
        z = P[j + 2] + Math.sin(q) * d,
        r = 30 + rnd() * 62,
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
      if (!ok) continue;
      const w = k3++ % this.tools.length;
      // a pencil is thin, a chisel is wide, and none of them stands quite straight
      this.tools[w].setMatrixAt(
        c[w]++,
        M.compose(
          new THREE.Vector3(x, deck - 120 + k * 130, z),
          new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.16, k * 7, (rnd() - 0.5) * 0.16)),
          new THREE.Vector3(r * WIDE[w], 540 + k * 300, r * WIDE[w]),
        ),
      );
    }
    this.tools.forEach((o, i) => {
      o.count = c[i];
      o.instanceMatrix.needsUpdate = true;
    });
  }
  follow(p: THREE.Vector3) {
    this.dome.position.copy(p);
    this.stars.position.copy(p);
    this.moon.position.copy(p).addScaledVector(this.sunDir, 4100);
    this.moon.lookAt(p);
    this.uC.value.copy(p);
  }
}
