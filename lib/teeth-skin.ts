// The Road Has Teeth: her body, drawn. The whole serpent is still geometry in road coordinates (along, across, above); the
// vertex shader bends it round the body the rules grew, which is handed over as a small picture of numbers each frame.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { DS, HALF, LIP, SIDE, lipY, type Body, type Track } from './teeth-road.js';
import type { Serpent } from './teeth-world.js';
import { GOLD, ball, cyl } from './teeth-figures.js';
/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any; // a shader node: the types of long node chains are not worth their weight here
const {
  attribute,
  uniform,
  uniformArray,
  positionGeometry,
  normalGeometry,
  vec3,
  vec4,
  float,
  int,
  ivec2,
  mix,
  smoothstep,
  fract,
  floor,
  abs,
  max,
  min,
  pow,
  sin,
  exp,
  normalize,
  cross,
  varying,
  textureLoad,
  cameraViewMatrix,
  mod,
  Fn,
  Discard,
  step: sstep,
} = TSL as N;
const PI = Math.PI,
  clamp = (a: number, l: number, h: number) => Math.max(l, Math.min(h, a)),
  sm = (a: number, b: number, x: number) => {
    x = clamp((x - a) / (b - a), 0, 1);
    return x * x * (3 - 2 * x);
  };
/** the longest road there can be, in nodes */
export const MAXN = 2600;
const gold = vec3(GOLD.r, GOLD.g, GOLD.b);
const seeded = (a: number) => () => (a = (a * 16807) % 2147483647) / 2147483647;
export const inst = (geo: THREE.BufferGeometry, count: number, attrs: [string, Float32Array, number, boolean?][]) => {
  const q = new THREE.InstancedBufferGeometry();
  for (const k in geo.attributes) q.setAttribute(k, geo.attributes[k]);
  if (geo.index) q.setIndex(geo.index);
  q.instanceCount = count;
  for (const [k, a, sz, dyn] of attrs) {
    const b = new THREE.InstancedBufferAttribute(a, sz);
    if (dyn) b.setUsage(THREE.DynamicDrawUsage);
    q.setAttribute(k, b);
  }
  return q;
};
const PLATE_LONG = 36,
  PLATE_HIGH = 5;
/** how high a lifted plate carries the car, that much before its end */
export const plateY = (t: Track, S: number, d: number) => {
  for (const p of t.plates)
    if (S > p.s0 - PLATE_LONG && S < p.s0 + 2 && (p.side === 0 || d * p.side > 0.1))
      return PLATE_HIGH * Math.pow(clamp((S - p.s0 + PLATE_LONG) / PLATE_LONG, 0, 1), 1.4);
  return 0;
};

export class Skin {
  uS: N = uniform(0);
  uT: N = uniform(0);
  uLow: N = uniform(0);
  uDay: N = uniform(0);
  uRoar: N = uniform(0);
  uCold: N = uniform(1);
  uStreak: N = uniform(0);
  uHead: N = uniform(1e6);
  private uN: N = uniform(100);
  private uLook: N = uniform(new THREE.Vector4());
  private uShine: N = uniform(0);
  private uRip: N = uniformArray(
    Array.from({ length: 6 }, () => new THREE.Vector4(-999, 1, 0, 0)),
    'vec4',
  );
  private uHole: N = uniformArray(
    Array.from({ length: 8 }, () => new THREE.Vector4(-999, -998, 0, 0)),
    'vec4',
  );
  private data = new Float32Array(MAXN * 3 * 4);
  private tex = new THREE.DataTexture(this.data, MAXN, 3, THREE.RGBAFormat, THREE.FloatType);
  private frame: N;
  private frN: N;
  private frB: N;
  private skin: THREE.Mesh;
  private fins: Record<string, THREE.Mesh>;
  private arches: THREE.Mesh;
  private dots: THREE.Mesh;
  private rings: THREE.Mesh;
  private plates: THREE.Mesh;
  private lamps: THREE.Mesh;
  private dotA = new Float32Array(0);
  private ringA = new Float32Array(0);
  private girth = 1;
  private skN = 0;
  private skL: ([number, number] | null)[] = [null, null];
  private skP = new Float32Array(700 * 18);
  private skA = new Float32Array(700 * 6);
  private skG = new THREE.BufferGeometry();
  constructor(private S: THREE.Scene) {
    const { tex, uN } = this;
    tex.minFilter = tex.magFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    const row = (i: N, r: number) => textureLoad(tex, ivec2(i, int(r))).xyz,
      get = (r: number, unit: boolean) =>
        Fn(([s]: N) => {
          const q = s.div(DS).clamp(0, uN.sub(1.001)),
            i = int(floor(q)),
            v = mix(row(i, r), row(i.add(1), r), fract(q));
          return unit ? normalize(v) : v;
        });
    this.frame = get(0, false);
    this.frN = get(1, true);
    this.frB = get(2, true);
    const blank = new THREE.BufferGeometry();
    this.skin = this.add(blank, this.skinMat());
    this.fins = {
      rag: this.add(blank, this.finMat('rag')),
      spiral: this.add(blank, this.finMat('spiral')),
      plate: this.add(blank, this.finMat('plate')),
      lamp: this.add(blank, this.finMat('lamp')),
    };
    this.lamps = this.add(blank, this.lampMat(), false, false);
    this.arches = this.add(blank, this.archMat());
    this.dots = this.add(blank, this.dotMat(), false, false);
    this.rings = this.add(blank, this.ringMat(), false, false);
    this.plates = this.add(blank, this.plateMat());
    this.skids();
    this.streaks();
  }
  private add(geo: THREE.BufferGeometry, m: THREE.Material, cast = true, recv = true) {
    const o = new THREE.Mesh(geo, m);
    o.frustumCulled = false;
    o.castShadow = cast;
    o.receiveShadow = recv;
    this.S.add(o);
    return o;
  }
  /** give a material a place on the road: p = (along, across, above), nm = the normal in the same terms */
  private onRoad(m: N, p: N, nm?: N) {
    const n = this.frN(p.x),
      b = this.frB(p.x),
      t = cross(n, b);
    m.positionNode = this.frame(p.x).add(b.mul(p.y)).add(n.mul(p.z));
    if (nm) {
      const w = varying(t.mul(nm.x).add(b.mul(nm.y)).add(n.mul(nm.z)));
      m.normalNode = normalize(cameraViewMatrix.mul(vec4(w, 0)).xyz);
    }
    return m;
  }
  /** the gold that runs up her with your boost */
  private glow(s: N) {
    let a: N = float(0);
    for (let i = 0; i < 6; i++) {
      const r = this.uRip.element(i);
      a = a.add(exp(pow(s.sub(r.x).div(26), 2).negate()).mul(r.z));
    }
    return a;
  }

  private skinMat() {
    const { uT, uLow, uDay } = this,
      mat: N = new THREE.MeshStandardNodeMaterial({ roughness: 0.82, side: THREE.DoubleSide }),
      p: N = positionGeometry,
      breathe = sin(p.x.mul(0.017).sub(uT.mul(1.6)))
        .mul(0.05)
        .add(1),
      under = smoothstep(0.1, 3, p.z.negate());
    this.onRoad(mat, vec3(p.x, mix(p.y, p.y.mul(breathe), under), mix(p.z, p.z.mul(breathe), under)), normalGeometry);
    const q = varying(p),
      at = varying(attribute('aM', 'vec3')),
      ax = abs(q.y),
      look = this.uLook,
      road = float(1).sub(smoothstep(9.9, 10.3, ax)),
      wet = at.x,
      wall = at.y;
    // plates across the road: the thing that streams past. Corkscrew's run slantwise, the Grandmother's are as long as a cart
    const slant = q.x.add(q.y.mul(look.y)),
      rib = smoothstep(0.42, 0.45, abs(fract(slant.div(look.x)).sub(0.5))),
      chev = smoothstep(0.4, 0.42, fract(q.x.div(4.5).add(ax.div(9)))).mul(0.05);
    const sc1 = fract(q.x.div(5)),
      odd = mod(floor(q.x.div(5)), 2),
      v = q.z.mul(0.24).add(ax.mul(0.08)).add(odd.mul(0.5)),
      scal = smoothstep(0.1, 0.0, abs(fract(v).sub(0.5).abs().mul(1.6).add(sc1.mul(0.35)).sub(0.55)));
    const edge = smoothstep(9.75, 9.95, ax).mul(float(1).sub(smoothstep(10.35, 10.55, ax))),
      lipc = smoothstep(10.3, 12.5, ax);
    const roadC = vec3(0.17, 0.18, 0.2)
        .add(rib.mul(0.13))
        .add(chev)
        .mul(mix(1, 0.62, wet)),
      flank = vec3(0.46, 0.48, 0.52)
        .sub(scal.mul(0.2))
        .add(lipc.mul(float(1).sub(smoothstep(13.2, 14, ax))).mul(0.16))
        .add(wall.mul(lipc).mul(0.12));
    // the vein: a glowing line down the lowest side of a road that is rolling over
    const vx = varying(this.frB(p.x).y.mul(-3.4 * SIDE)),
      flow = sin(q.x.mul(0.22).sub(uT.mul(9)))
        .mul(0.25)
        .add(0.85),
      off = abs(q.y.sub(vx)),
      vein = at.z
        .mul(road)
        .mul(smoothstep(2.3, 0.9, off))
        .mul(flow);
    // half the road gone: bitten edges, and her ribs glowing inside
    let gone: N = float(0),
      rim: N = float(0);
    for (let i = 0; i < 8; i++) {
      const h = this.uHole.element(i),
        bite = abs(fract(q.x.div(9)).sub(0.5)).mul(4),
        inn = min(q.x.sub(h.x.sub(bite)), h.y.add(bite).sub(q.x)),
        across = q.y
          .mul(h.z)
          .negate()
          .sub(0.5)
          .sub(abs(fract(q.x.div(6.5)).sub(0.5)).mul(1.6));
      const k = min(inn, across);
      gone = max(gone, sstep(0, k));
      rim = max(rim, smoothstep(-2.2, 0, k));
    }
    const base = mix(flank, roadC, road).add(edge.mul(0.5));
    mat.colorNode = Fn(() => {
      Discard(gone.mul(sstep(-0.4, q.z)).mul(sstep(ax, 10.1)).greaterThan(0.5));
      return base.add(rim.mul(road).mul(0.25));
    })();
    const gl = varying(this.glow(p.x)),
      lowEdge = edge.mul(uLow).mul(0.9),
      belly = smoothstep(-3, -8, q.z).mul(rim);
    mat.roughnessNode = mix(mix(0.82, 0.5, this.uShine), 0.2, wet.mul(road));
    mat.emissiveNode = base.mul(mix(0.1, 0.05, uDay)).add(
      gold.mul(
        gl
          .mul(
            edge
              .mul(2.2)
              .add(rib.mul(road).mul(0.5))
              .add(scal.mul(float(1).sub(road)).mul(0.6)),
          )
          .add(lowEdge)
          .add(vein.mul(1.5))
          .add(belly.mul(0.6)),
      ),
    );
    return mat;
  }
  private finMat(kind: string) {
    const { uT, uS } = this,
      m: N = new THREE.MeshStandardNodeMaterial({ roughness: 0.6, side: THREE.DoubleSide }),
      i = attribute('aI', 'vec4'),
      z = positionGeometry.z.mul(i.z),
      up = z.div(6),
      loose = kind === 'plate' ? 0.25 : kind === 'lamp' ? 0.6 : 1,
      wind = exp(pow(i.x.sub(uS).add(4).div(20), 2).negate());
    const sway = sin(uT.mul(2.1).add(i.x.mul(0.06)))
      .mul(0.45)
      .add(wind.mul(2.4))
      .add(
        sin(uT.mul(23).add(i.w.mul(9)))
          .mul(wind)
          .mul(0.5),
      )
      .add(this.uRoar.mul(3).mul(sin(uT.mul(30).add(i.x))))
      .mul(up)
      .mul(loose);
    this.onRoad(
      m,
      vec3(
        i.x.add(positionGeometry.x.mul(i.z)).sub(wind.mul(up).mul(1.5 * loose)),
        i.y.mul(float(12.9).add(positionGeometry.y.mul(i.z)).add(sway)),
        float(2.2).add(z),
      ),
      vec3(normalGeometry.x, normalGeometry.y.mul(i.y), normalGeometry.z),
    );
    const gl = varying(this.glow(i.x)),
      h = varying(up);
    m.colorNode = mix(vec3(0.3, 0.32, 0.36), vec3(0.8, 0.82, 0.86), h);
    m.emissiveNode = gold.mul(gl.mul(h).mul(1.6)).add(0.03);
    return m;
  }
  /** Low Water's lamps: what you see by when she is under */
  private lampMat() {
    const { uT, uS } = this,
      m: N = new THREE.MeshBasicNodeMaterial(),
      i = attribute('aI', 'vec4'),
      wind = exp(pow(i.x.sub(uS).add(4).div(20), 2).negate()),
      top = i.z.mul(6),
      sway = sin(uT.mul(2.1).add(i.x.mul(0.06)))
        .mul(0.45)
        .add(wind.mul(2.4))
        .mul(i.z)
        .mul(0.6),
      p = positionGeometry.mul(0.62);
    this.onRoad(
      m,
      vec3(i.x.add(p.x).add(i.z.mul(0.4)), i.y.mul(float(12.9).sub(i.z.mul(1.7)).add(sway)).add(p.y), float(2.2).add(top).add(p.z)),
    );
    m.colorNode = gold.mul(
      mix(0.8, 1.9, this.uLow).mul(
        varying(
          sin(uT.mul(3).add(i.w.mul(6.28)))
            .mul(0.2)
            .add(0.9),
        ),
      ),
    );
    return m;
  }
  private archMat() {
    const { uT } = this,
      m: N = new THREE.MeshStandardNodeMaterial({ roughness: 0.6 }),
      i = attribute('aI', 'vec2'),
      open = sin(uT.mul(1.7).sub(i.x.mul(0.03)))
        .mul(0.06)
        .add(1),
      top = smoothstep(0.2, 1, positionGeometry.y);
    this.onRoad(
      m,
      vec3(
        i.x.add(positionGeometry.z.mul(20)).sub(top.mul(5)),
        positionGeometry.x.mul(14),
        positionGeometry.y.mul(13.5).mul(open).mul(i.y).add(1),
      ),
      vec3(normalGeometry.z, normalGeometry.x, normalGeometry.y),
    );
    m.colorNode = vec3(0.7, 0.72, 0.76);
    m.emissiveNode = gold
      .mul(varying(this.glow(i.x)))
      .mul(0.9)
      .add(0.03);
    return m;
  }
  private dotMat() {
    const { uT } = this,
      m: N = new THREE.MeshBasicNodeMaterial(),
      i = attribute('aI', 'vec4'),
      p = positionGeometry,
      age = uT.sub(i.z),
      hit = sstep(0.0001, i.z),
      k = mix(
        sin(uT.mul(5).sub(i.x.mul(0.05)))
          .mul(0.06)
          .add(1),
        max(0, float(1).sub(age.mul(6))).mul(1.05),
        hit,
      );
    this.onRoad(m, vec3(i.x.add(p.z.mul(k)), i.y.add(p.x.mul(k)), p.y.mul(k).add(0.12).add(hit.mul(age).mul(9))));
    m.colorNode = gold.mul(varying(hit).mul(1.2).add(1.25));
    return m;
  }
  /** rings stand where a boosted car flies */
  private ringMat() {
    const { uT } = this,
      m: N = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }),
      i = attribute('aI', 'vec4'),
      p = positionGeometry,
      hit = sstep(0.0001, i.w),
      k = mix(
        sin(uT.mul(4).sub(i.x.mul(0.1)))
          .mul(0.05)
          .add(1),
        max(0, float(1).sub(uT.sub(i.w).mul(3.4))).mul(2.2),
        hit,
      );
    this.onRoad(m, vec3(i.x.add(p.z), i.y.add(p.x.mul(k)), i.z.add(1).add(p.y.mul(k))));
    m.colorNode = gold.mul(varying(hit).mul(1.4).add(1.3));
    return m;
  }
  /** a loose plate: it rattles while you are far off, then stands up into a ramp */
  private plateMat() {
    const { uS, uT } = this,
      m: N = new THREE.MeshStandardNodeMaterial({ roughness: 0.7, side: THREE.DoubleSide }),
      i = attribute('aI', 'vec2'),
      p: N = positionGeometry,
      far = i.x.sub(uS),
      open = smoothstep(250, 130, far),
      rattle = smoothstep(420, 260, far)
        .mul(float(1).sub(open))
        .mul(abs(sin(uT.mul(34).add(i.x))))
        .mul(0.4),
      rise = pow(p.x, 1.4).mul(open.mul(PLATE_HIGH).add(rattle));
    this.onRoad(m, vec3(i.x.sub(PLATE_LONG).add(p.x.mul(PLATE_LONG)), i.y.mul(p.y), rise.add(p.z)), normalGeometry);
    const c = varying(p),
      arrow = smoothstep(
        0.42,
        0.45,
        abs(
          fract(
            c.x
              .mul(5)
              .sub(abs(c.y.sub(5.2)).mul(0.16))
              .sub(uT.mul(1.6)),
          ).sub(0.5),
        ),
      ),
      rim = smoothstep(0.93, 0.96, c.x);
    m.colorNode = vec3(0.62, 0.64, 0.69).sub(arrow.mul(0.12));
    m.emissiveNode = gold.mul(arrow.mul(varying(open)).mul(0.8).add(rim.mul(1.3))).add(0.04);
    return m;
  }
  private skids() {
    const g = this.skG;
    g.setAttribute('position', new THREE.BufferAttribute(this.skP, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aT', new THREE.BufferAttribute(this.skA, 1).setUsage(THREE.DynamicDrawUsage));
    const m: N = new THREE.MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
    this.onRoad(m, positionGeometry);
    const age = varying(this.uT.sub(attribute('aT', 'float')));
    m.colorNode = mix(gold.mul(1.7), vec3(0.02, 0.022, 0.03), max(this.uCold, smoothstep(0.02, 0.22, age)));
    m.opacityNode = float(0.85).sub(smoothstep(1.5, 5, age).mul(0.85));
    this.add(g, m, false, false);
  }
  /** leave a mark under wheel w, or lift it */
  skid(w: number, s: number, x: number, on: boolean, t: number) {
    const a = this.skL[w];
    if (!on || Math.abs(x) > (HALF + LIP * 0.8) * SIDE) {
      this.skL[w] = null;
      return;
    }
    if (a && s - a[0] < 1.4 && s >= a[0]) return;
    if (a && s - a[0] < 9 && s > a[0]) {
      const i = this.skN++ % 700,
        h = 0.24,
        v = [
          [a[0], a[1] - h],
          [a[0], a[1] + h],
          [s, x + h],
          [a[0], a[1] - h],
          [s, x + h],
          [s, x - h],
        ];
      v.forEach(([q, r], j) => {
        this.skP.set([q, r, 0.05 + lipY(Math.abs(r) / SIDE)], (i * 6 + j) * 3);
        this.skA[i * 6 + j] = t;
      });
      this.skG.attributes.position.needsUpdate = this.skG.attributes.aT.needsUpdate = true;
    }
    this.skL[w] = [s, x];
  }
  /** thin streaks that hang still in the air while you go through them */
  private streaks() {
    const rnd = seeded(77),
      a: number[] = [];
    for (let i = 0; i < 190; i++) {
      const an = rnd() * PI,
        r = 9 + rnd() * 17;
      a.push(rnd() * 260, Math.cos(an) * r, Math.sin(an) * r * 0.75 + 1.5, rnd());
    }
    const uL = this.uStreak,
      uS = this.uS,
      m: N = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }),
      i = attribute('aI', 'vec4'),
      s = i.x.add(floor(uS.sub(i.x).div(260).add(0.8)).mul(260));
    this.onRoad(m, vec3(s.add(positionGeometry.x.mul(uL.mul(14).add(1))), i.y.add(positionGeometry.y.mul(0.07)), i.z));
    m.colorNode = vec3(1, 1, 1);
    m.opacityNode = uL.mul(0.5).mul(varying(smoothstep(8, 40, s.sub(uS))));
    this.add(inst(new THREE.PlaneGeometry(1, 1), 190, [['aI', new Float32Array(a), 4]]), m, false, false);
  }

  /** a new road: everything on it is laid out again; no shader changes, so nothing stutters */
  lay(b: Body, look: Serpent) {
    const { t } = b,
      n = t.n,
      rnd = seeded(7 + n),
      swap = (m: THREE.Mesh, g: THREE.BufferGeometry) => {
        if (m.geometry !== g) m.geometry.dispose();
        m.geometry = g;
        m.visible = true;
      };
    this.girth = look.girth;
    this.uN.value = n;
    this.uShine.value = look.shine;
    this.uLook.value.set(look.fin === 'plate' ? 26 : look.fin === 'lamp' ? 6 : 9, look.fin === 'spiral' ? 0.9 : 0, 0, 0);
    this.uHole.array.forEach((v: THREE.Vector4, i: number) => {
      const h = t.holes[i];
      v.set(h ? h.s0 : -999, h ? h.s1 : -998, h ? h.side : 0, 0);
    });
    {
      // skin: the road, the curled edges, the flanks and the belly
      const H = HALF * SIDE,
        cols: ((w: number) => [number, number])[] = [
          ...[0, 3.4, 6.8, H].map((x) => () => [x, 0] as [number, number]),
          ...[0.35, 0.7, 1].map((e) => (w: number) => {
            const p = e * LIP * (1 + w * 0.5);
            return [(HALF + p) * SIDE, lipY(HALF + p)] as [number, number];
          }),
          (w) => [13.1 + w * 1.3, 2.9 + w * 3],
          (w) => [14 + w * 1.2, 2.2 + w * 2.4],
          (w) => [15.6 + w * 0.4, w * 1.4],
          () => [16.8, -4],
          () => [16.4, -9],
          () => [14, -14.5],
          () => [9.5, -18.5],
          () => [4, -20.3],
          () => [0, -20.6],
        ];
      const m = cols.length * 2 - 1,
        pos = new Float32Array(n * m * 3),
        nor = new Float32Array(n * m * 3),
        mk = new Float32Array(n * m * 3),
        idx = new Uint32Array((n - 1) * (m - 1) * 6),
        soft = (a: Uint8Array, i: number) => {
          let q = 0;
          for (let k = -4; k <= 4; k++) q += a[clamp(i + k, 0, n - 1)];
          return q / 9;
        };
      let c = 0;
      for (let i = 0; i < n; i++) {
        const gir = (0.1 + 0.9 * sm(0, 620, i * DS)) * look.girth,
          w = soft(t.wall, i),
          wet = soft(t.wet, i),
          vein = soft(t.vein, i),
          half = cols.map((f) => f(w)),
          full = [
            ...half
              .slice(1)
              .reverse()
              .map(([x, y]) => [-x, y]),
            ...half,
          ];
        full.forEach(([x, y], j) => {
          const under = y < 0 || Math.abs(x) > 13.5 + w * 2,
            o = (i * m + j) * 3;
          pos[o] = i * DS;
          pos[o + 1] = under ? Math.sign(x) * (Math.min(12.6, Math.abs(x)) + Math.max(0, Math.abs(x) - 12.6) * gir) : x;
          pos[o + 2] = under && y < 0 ? y * gir : y;
          const a = full[Math.max(0, j - 1)],
            z = full[Math.min(m - 1, j + 1)],
            dx = z[0] - a[0],
            dy = z[1] - a[1],
            l = Math.hypot(dx, dy) || 1;
          nor[o + 1] = -dy / l;
          nor[o + 2] = dx / l;
          mk[o] = wet;
          mk[o + 1] = w;
          mk[o + 2] = vein;
        });
        if (i)
          for (let j = 0; j < m - 1; j++) {
            const a = (i - 1) * m + j;
            idx.set([a, a + 1, a + m + 1, a, a + m + 1, a + m], c);
            c += 6;
          }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      g.setAttribute('aM', new THREE.BufferAttribute(mk, 3));
      g.setIndex(new THREE.BufferAttribute(idx, 1));
      swap(this.skin, g);
    }
    for (const k in this.fins) this.fins[k].visible = false;
    this.lamps.visible = false;
    {
      // fins along both edges: rags that breathe, stalks with lamps, a tight spiral of spines, or plates standing off her like roof tiles
      const p: number[] = [],
        tri = (...v: number[][]) => v.forEach((q) => p.push(q[1], q[0], q[2])),
        kind = look.fin,
        gap = { rag: 11, lamp: 24, spiral: 5.5, plate: 19 }[kind];
      if (kind === 'plate') {
        const q = [
            [-1.5, -5, -0.5],
            [-1.5, 5, -0.5],
            [2.6, 4.2, 4.6],
            [1.8, 0.6, 7.2],
            [2.6, -4, 4.8],
          ],
          b2 = q.map(([a, c, d]) => [a - 0.8, c, d]);
        for (const s of [q, b2]) {
          tri(s[0], s[1], s[2]);
          tri(s[0], s[2], s[3]);
          tri(s[0], s[3], s[4]);
        }
        tri(q[2], b2[2], q[3]);
        tri(b2[2], b2[3], q[3]);
        tri(q[3], b2[3], q[4]);
        tri(b2[3], b2[4], q[4]);
      } else {
        const w = kind === 'lamp' ? 0.42 : kind === 'spiral' ? 0.7 : 1,
          A = [0, -1.5 * w, 0],
          B = [0, 1.5 * w, 0],
          C = [1.1 * w, 0.1, 0],
          D = [-0.5 * w, 0.1, 0],
          mid = kind === 'lamp' ? [0.4, -0.3, 3.4] : [0.7 * w, -1.4, 3.4],
          tip = kind === 'lamp' ? [-1.7, 0.4, 6] : [0.5, -2.6, 6];
        tri(A, C, mid);
        tri(C, B, mid);
        tri(B, D, mid);
        tri(D, A, mid);
        tri(A, mid, tip);
        tri(C, tip, mid);
        if (kind === 'rag') {
          tri([0.5, 0.2, 2.6], tip, mid);
          tri(B, mid, [0.6, -0.4, 3.6]);
          tri(D, tip, [0.4, 0, 2.2]);
        } else tri(B, tip, mid);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      geo.computeVertexNormals();
      const a: number[] = [],
        near = (s: number) => t.plates.some((q) => s > q.s0 - PLATE_LONG - 4 && s < q.s0 + 30);
      let i = 0;
      for (let s = 14; s < t.len - 60; s += gap, i++)
        for (const k of [-1, 1]) {
          const grow = 0.55 + 0.5 * sm(0, 500, s),
            size =
              kind === 'spiral'
                ? 0.42 + 0.34 * (0.5 + 0.5 * Math.sin(s * 0.055 + (k > 0 ? PI : 0))) + (t.wall[(s / DS) | 0] ? 0.2 : 0)
                : (0.85 + rnd() * 0.45) * (kind === 'rag' && i % 4 === 0 ? 1.55 : 1) * (kind === 'plate' ? 0.62 : 1);
          if (!near(s)) a.push(s + (k > 0 ? gap * 0.27 : 0), k, grow * size, rnd());
        }
      swap(this.fins[kind], inst(geo, a.length / 4, [['aI', new Float32Array(a), 4]]));
      if (kind === 'lamp') swap(this.lamps, inst(ball(1, 10), a.length / 4, [['aI', new Float32Array(a), 4]]));
    }
    {
      const throat = t.tags.throat,
        a: number[] = [];
      for (let i = 0; i < n - 1; i++) if (t.arch[i] && i % (throat && i * DS > throat[0] ? 3 : 6) === 0) a.push(i * DS, 0.9 + rnd() * 0.2);
      if (!a.length) a.push(-999, 0);
      swap(this.arches, inst(new THREE.TorusGeometry(1, 0.055, 6, 26, PI), a.length / 2, [['aI', new Float32Array(a), 2]]));
    }
    const nd = t.dots.length;
    this.dotA = new Float32Array(Math.max(1, nd) * 4);
    t.dots.forEach((d, i) => this.dotA.set([d.s, -d.d * SIDE, d.hit, 0], i * 4));
    swap(this.dots, inst(cyl(0.95, 1.15, 0.2, 18), Math.max(1, nd), [['aI', this.dotA, 4, true]]));
    const nr = t.rings.length;
    this.ringA = new Float32Array(Math.max(1, nr) * 4).fill(nr ? 0 : -999);
    t.rings.forEach((d, i) => this.ringA.set([d.s, -d.d * SIDE, d.h, 0], i * 4));
    swap(this.rings, inst(new THREE.TorusGeometry(4.6, 0.3, 8, 34), Math.max(1, nr), [['aI', this.ringA, 4, true]]));
    {
      const g = new THREE.BoxGeometry(1, 1, 1, 10, 1, 1),
        p = g.attributes.position,
        nm = g.attributes.normal;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i) + 0.5,
          y = p.getY(i),
          z = p.getZ(i);
        p.setXYZ(i, x, 0.7 + (z + 0.5) * 9.2, y * 0.5 + 0.25);
        nm.setXYZ(i, nm.getX(i), nm.getZ(i), nm.getY(i));
      }
      const a: number[] = [];
      for (const q of t.plates) a.push(q.s0, -(q.side || 1));
      if (!a.length) a.push(-999, 1);
      swap(this.plates, inst(g, a.length / 2, [['aI', new Float32Array(a), 2]]));
    }
    this.skL = [null, null];
    this.skA.fill(-99);
    this.skP.fill(0);
    this.skG.attributes.position.needsUpdate = this.skG.attributes.aT.needsUpdate = true;
  }
  /** coins and rings as they stand: after one is taken, or a stretch is driven again */
  mark(t: Track) {
    t.dots.forEach((d, i) => {
      this.dotA[i * 4 + 2] = d.hit;
    });
    t.rings.forEach((d, i) => {
      this.ringA[i * 4 + 3] = d.hit;
    });
    (this.dots.geometry as THREE.BufferGeometry).attributes.aI.needsUpdate = true;
    (this.rings.geometry as THREE.BufferGeometry).attributes.aI.needsUpdate = true;
  }
  /** hand the body over to the graphics card */
  send(b: Body) {
    const { data } = this,
      { oP, oN, oT } = b,
      n = b.t.n,
      W = MAXN * 4;
    for (let i = 0; i < n; i++) {
      const j = i * 3,
        q = i * 4,
        r = q + W,
        c = r + W;
      data[q] = oP[j];
      data[q + 1] = oP[j + 1];
      data[q + 2] = oP[j + 2];
      data[r] = oN[j];
      data[r + 1] = oN[j + 1];
      data[r + 2] = oN[j + 2];
      data[c] = oT[j + 1] * oN[j + 2] - oT[j + 2] * oN[j + 1];
      data[c + 1] = oT[j + 2] * oN[j] - oT[j] * oN[j + 2];
      data[c + 2] = oT[j] * oN[j + 1] - oT[j + 1] * oN[j];
    }
    this.tex.needsUpdate = true;
    for (let i = 0; i < 6; i++) {
      const r = b.ripples[i];
      this.uRip.array[i].set(r ? r.s : -999, 1, r && !r.in ? sm(0, 0.1, r.t) * (1 - sm(1.4, 2.3, r.t)) : r ? 0.35 : 0, 0);
    }
  }
}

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
