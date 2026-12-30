// The Road Has Teeth: her body, drawn. The whole serpent is still geometry in road coordinates (along, across, above); the
// vertex shader bends it round the body the rules grew, which is handed over as a small picture of numbers each frame. The paint
// itself is mixed in lib/teeth-coat.ts.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { DS, HALF, LIP, SIDE, lipY, type Body, type Track } from './teeth-road.js';
import { SPRING } from './teeth-game.js';
import type { Serpent } from './teeth-world.js';
import { EMBER, GOLD } from './teeth-figures.js';
import { ball, cyl } from './teeth-wood.js';
import { coat, finCoat, woodC, type Kind } from './teeth-coat.js';
import { finGeo } from './teeth-fins.js';
import { dotRow, pixel } from './teeth-paint.js';
/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any; // a shader node: the types of long node chains are not worth their weight here
const {
  attribute,
  uniform,
  uniformArray,
  positionGeometry,
  normalGeometry,
  vec2,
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
  length,
  fwidth,
  cameraViewMatrix,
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
const gold = vec3(GOLD.r, GOLD.g, GOLD.b),
  ember = vec3(EMBER.r, EMBER.g, EMBER.b).mul(1.1);
export const seeded = (a: number) => () => (a = (a * 16807) % 2147483647) / 2147483647;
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

/** a slice of her, from under the belly round by one kerb, over the road and down the other side. w: how much of a wall the edge is */
const COLS: ((w: number) => [number, number])[] = [
    ...[0, 3.4, 6.8, HALF * SIDE].map((x) => () => [x, 0] as [number, number]),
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
  ],
  MID = COLS.length - 1;
export function section(w: number) {
  const half = COLS.map((f) => f(w)),
    full = [
      ...half
        .slice(1)
        .reverse()
        .map(([x, y]) => [-x, y]),
      ...half,
    ],
    // how far round her from the kerb, in metres: what the paint on her sides is measured by
    m = full.length,
    rim = MID + 3,
    arc = new Float32Array(m);
  for (let j = rim + 1; j < m; j++) arc[j] = arc[j - 1] + Math.hypot(full[j][0] - full[j - 1][0], full[j][1] - full[j - 1][1]);
  for (let j = MID; j < rim; j++) arc[j] = (full[j][0] - full[rim][0]) * 0.5;
  for (let j = 0; j < MID; j++) arc[j] = arc[m - 1 - j];
  return { full, arc };
}
export class Skin {
  uS: N = uniform(0);
  uT: N = uniform(0);
  uLow: N = uniform(0);
  uDay: N = uniform(0);
  uRoar: N = uniform(0);
  uCold: N = uniform(1);
  uStreak: N = uniform(0);
  uHead: N = uniform(1e6);
  /** how far across the car is, in metres: its lamps shine down the road from there */
  uD: N = uniform(0);
  private uN: N = uniform(100);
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
  private skins: Record<Kind, THREE.Mesh>;
  private fins: Record<Kind, THREE.Mesh>;
  private arches: THREE.Mesh;
  private dots: THREE.Mesh;
  private rings: THREE.Mesh;
  private plates: THREE.Mesh;
  private lamps: THREE.Mesh;
  private lips: THREE.Mesh;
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
    const four = (m: (k: Kind) => N) =>
      Object.fromEntries((['rag', 'lamp', 'spiral', 'plate'] as const).map((k) => [k, this.add(blank, m(k))])) as Record<Kind, THREE.Mesh>;
    this.skins = four((k) => this.skinMat(k));
    this.fins = four((k) => this.finMat(k));
    this.lamps = this.add(blank, this.lampMat(), false, false);
    this.arches = this.add(blank, this.archMat());
    this.dots = this.add(blank, this.dotMat(), false, false);
    this.rings = this.add(blank, this.ringMat(), false, false);
    this.plates = this.add(blank, this.plateMat());
    this.lips = this.add(blank, this.lipMat(), false, false);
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
  onRoad(m: N, p: N, nm?: N, lean?: N) {
    const n = this.frN(p.x),
      b = this.frB(p.x),
      t = cross(n, b);
    m.positionNode = this.frame(p.x).add(b.mul(p.y)).add(n.mul(p.z));
    if (nm) {
      const w = varying(t.mul(nm.x).add(b.mul(nm.y)).add(n.mul(nm.z)));
      // `lean`: how the wood itself tilts here, along her and across her
      const l = lean ? w.sub(varying(t).mul(lean.x)).sub(cross(w, varying(t)).mul(lean.y)) : w;
      m.normalNode = normalize(cameraViewMatrix.mul(vec4(l, 0)).xyz);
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

  private skinMat(kind: Kind) {
    const { uT, uLow, uDay } = this,
      mat: N = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }),
      p: N = positionGeometry,
      breathe = sin(p.x.mul(0.017).sub(uT.mul(1.6)))
        .mul(0.05)
        .add(1),
      under = smoothstep(0.1, 3, p.z.negate());
    const q = varying(p),
      at = varying(attribute('aM', 'vec4')),
      ax = abs(q.y),
      road = float(1).sub(smoothstep(9.86, 9.98, ax)),
      wet = at.x,
      wall = at.y,
      C = coat(kind, q.x, q.y, at.w, wet, wall);
    this.onRoad(mat, vec3(p.x, mix(p.y, p.y.mul(breathe), under), mix(p.z, p.z.mul(breathe), under)), normalGeometry, C.lean);
    const edge = smoothstep(9.8, 9.98, ax).mul(float(1).sub(smoothstep(0.5, 0.8, at.w)));
    // the vein: a glowing line down the lowest side of a road that is rolling over
    const vx = varying(this.frB(p.x).y.mul(-3.4 * SIDE)),
      flow = sin(q.x.mul(0.22).sub(uT.mul(9)))
        .mul(0.25)
        .add(0.85),
      off = abs(q.y.sub(vx)),
      vein = at.z
        .mul(road)
        // a bright thread down the middle, and a row of beads running along either side of it
        .mul(
          max(
            smoothstep(0.95, 0.75, off),
            dotRow(q.x.div(2.2).sub(uT.mul(5)), off.sub(1.75).div(1.5), 0.3, pixel(vec2(q.x, off)).div(1.6)),
          ),
        )
        .mul(flow);
    // half the road gone: bitten edges, bare wood where it broke, and her ribs glowing inside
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
      rim = max(rim, smoothstep(-1.7, -1.5, k));
    }
    const base = mix(C.col, woodC(vec3(q.x.mul(0.05), q.y.mul(0.2), 0).xy), rim.mul(road));
    mat.colorNode = Fn(() => {
      Discard(gone.mul(sstep(-0.4, q.z)).mul(sstep(ax, 10.1)).greaterThan(0.5));
      return base;
    })();
    const gl = varying(this.glow(p.x)),
      lowEdge = edge.mul(uLow).mul(0.55),
      belly = smoothstep(-3, -8, q.z).mul(rim);
    mat.roughnessNode = C.rough;
    // a little of its own light, so that no side of her is ever black. The road has more of it, and the car's two lamps on top:
    // whichever way she has rolled, the grain and the bands are there to steer by
    const dx = q.x.sub(this.uS),
      lamps = smoothstep(-2, 14, dx)
        .mul(exp(max(0, dx.sub(10)).div(-46)))
        .mul(exp(pow(q.y.sub(this.uD).div(max(0, dx).mul(0.13).add(4.5)), 2).negate())),
      night = uDay.oneMinus(),
      // what is pale already needs less of it: the dots stay dots and never burn out
      pale = smoothstep(0.05, 0.6, base.g).mul(0.72).oneMinus();
    mat.emissiveNode = base
      .mul(
        mix(vec3(0.05, 0.075, 0.13), vec3(0.05, 0.05, 0.05), uDay)
          .add(vec3(0.95, 1.08, 1.4).mul(road.mul(night)).mul(pale))
          .add(vec3(2.5, 2.05, 1.35).mul(lamps.mul(night).mul(road.mul(0.75).add(0.25)).mul(pale))),
      )
      .add(gold.mul(gl.mul(C.glow).add(lowEdge).add(vein.mul(1.5)).add(belly.mul(0.6))));
    return mat;
  }
  private finMat(kind: Kind) {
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
      h = varying(up),
      f = varying(attribute('aF', 'vec4').mul(i.z)),
      C = finCoat(kind, f.x, f.y, f.z, f.w, varying(i.w));
    m.colorNode = C.col;
    m.roughnessNode = C.rough;
    m.emissiveNode = C.col.mul(vec3(0.06, 0.09, 0.15)).add(gold.mul(gl.mul(h).mul(1.1)));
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
    m.colorNode = woodC(varying(vec3(positionGeometry.x.mul(0.4).add(positionGeometry.y.mul(0.6)), positionGeometry.z.mul(3), 0)).xy);
    // down her throat the ribs catch the fire as you go by, the near ones most
    const d = i.x.sub(this.uS),
      lit = varying(exp(pow(d.sub(8).div(34), 2).negate()));
    m.emissiveNode = gold
      .mul(varying(this.glow(i.x)))
      .mul(0.9)
      .add(0.03)
      .add(m.colorNode.mul(this.uLow).mul(vec3(0.13, 0.1, 0.09).add(vec3(0.62, 0.38, 0.2).mul(lit))));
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
    // a brass button: a rim, a dished middle and four holes, plain gold from far off
    const q = varying(p),
      r = length(q.xz),
      pw = max(length(fwidth(q.xz)), 1e-4),
      holes = smoothstep(0.15, 0.11, length(abs(q.xz).sub(0.2))),
      dish = smoothstep(0.66, 0.7, r).mul(smoothstep(0.8, 0.76, r)),
      cut = max(holes.mul(0.75), dish.mul(0.42)).mul(smoothstep(0.16, 0.05, pw)),
      lit = smoothstep(0.09, 0.1, q.y).mul(0.35).add(0.75);
    m.colorNode = gold.mul(varying(hit).mul(1.2).add(1.35)).mul(lit).mul(cut.oneMinus());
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
    // once you are through, the wire thins away to nothing before the eye, which is a few metres behind, gets there
    const wire = smoothstep(-4.5, -0.5, i.x.sub(this.uS)),
      mid = p.xy.normalize().mul(5.6),
      xy = mid.add(p.xy.sub(mid).mul(wire)).mul(k);
    this.onRoad(m, vec3(i.x.add(p.z.mul(wire)), i.y.add(xy.x), i.z.add(1).add(xy.y)));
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
    m.colorNode = woodC(vec3(c.x.mul(1.6), c.y.mul(0.12), 0).xy).sub(arrow.mul(0.1));
    m.emissiveNode = gold.mul(arrow.mul(varying(open)).mul(0.8).add(rim.mul(1.3))).add(0.04);
    return m;
  }
  /** a crest that will throw you: gold arrows running up to the lip. Where there is gold, a press works, and nowhere else */
  private lipMat() {
    const { uT } = this,
      m: N = new THREE.MeshBasicNodeMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
      }),
      i = attribute('aI', 'float'),
      p: N = positionGeometry;
    this.onRoad(m, vec3(i.add(p.x), p.y, 0.07));
    const c = varying(p),
      arrow = smoothstep(0.5, 0.56, fract(c.x.sub(abs(c.y).mul(0.55)).div(9).sub(uT.mul(2.2)))),
      // a solid bar where the gold begins and another at the lip, so that both ends of it are plain
      ends = max(smoothstep(-3.2, -2.6, c.x), float(1).sub(smoothstep(1.2 - SPRING.from, 1.8 - SPRING.from, c.x))),
      side = float(1).sub(smoothstep(8.6, 8.9, abs(c.y)));
    m.colorNode = gold.mul(1.5);
    m.opacityNode = max(arrow.mul(0.65).add(0.3), ends).mul(side);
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
    m.colorNode = mix(ember, vec3(0.03, 0.022, 0.018), max(this.uCold, smoothstep(0.02, 0.22, age)));
    m.opacityNode = mix(float(0.8).sub(smoothstep(0.05, 0.5, age).mul(0.8)), float(0.6).sub(smoothstep(1.5, 5, age).mul(0.6)), this.uCold);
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

  /** all four of her at once, so that the next one is ready before you are */
  warm(on: boolean, kind: Kind) {
    for (const k of Object.keys(this.skins) as Kind[]) {
      const s = this.skins[k],
        f = this.fins[k];
      if (on && k !== kind) {
        if (!s.geometry.attributes.aM) s.geometry = this.skins[kind].geometry.clone();
        if (!f.geometry.attributes.aI) f.geometry = inst(finGeo(k), 1, [['aI', new Float32Array([-900, 1, 0.01, 0]), 4]]);
      }
      s.visible = f.visible = on || k === kind;
    }
    if (on && !this.lamps.geometry.attributes.aI)
      this.lamps.geometry = inst(ball(1, 10), 1, [['aI', new Float32Array([-900, 1, 0, 0]), 4]]);
    this.lamps.visible = on || kind === 'lamp';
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
    this.uHole.array.forEach((v: THREE.Vector4, i: number) => {
      const h = t.holes[i];
      v.set(h ? h.s0 : -999, h ? h.s1 : -998, h ? h.side : 0, 0);
    });
    {
      // skin: the road, the curled edges, the flanks and the belly
      const m = MID * 2 + 1,
        pos = new Float32Array(n * m * 3),
        nor = new Float32Array(n * m * 3),
        mk = new Float32Array(n * m * 4),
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
          { full, arc } = section(w);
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
          mk.set([wet, w, vein, arc[j]], (i * m + j) * 4);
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
      g.setAttribute('aM', new THREE.BufferAttribute(mk, 4));
      g.setIndex(new THREE.BufferAttribute(idx, 1));
      for (const k in this.skins) this.skins[k as Kind].visible = false;
      swap(this.skins[look.fin], g);
    }
    for (const k in this.fins) this.fins[k as Kind].visible = false;
    this.lamps.visible = false;
    {
      // fins along both edges: rags that breathe, stalks with lamps, a tight spiral of spines, or plates standing off her like roof tiles
      const kind = look.fin,
        gap = { rag: 7.4, lamp: 24, spiral: 5.5, plate: 19 }[kind],
        geo = finGeo(kind);
      const a: number[] = [],
        near = (s: number) => t.plates.some((q) => s > q.s0 - PLATE_LONG - 4 && s < q.s0 + 30);
      let i = 0;
      for (let s = 14; s < t.len - 60; s += gap, i++)
        for (const k of [-1, 1]) {
          const grow = 0.55 + 0.5 * sm(0, 500, s),
            size =
              kind === 'spiral'
                ? 0.42 + 0.34 * (0.5 + 0.5 * Math.sin(s * 0.055 + (k > 0 ? PI : 0))) + (t.wall[(s / DS) | 0] ? 0.2 : 0)
                : (0.85 + rnd() * 0.45) * (kind === 'plate' ? 0.62 : 1) * (kind === 'rag' ? (i % 5 === 0 ? 1.12 : 0.72) : 1);
          if (!near(s) && !(t.tags.throat && s > t.tags.throat[0])) a.push(s + (k > 0 ? gap * 0.27 : 0), k, grow * size, rnd());
        }
      swap(this.fins[kind], inst(geo, a.length / 4, [['aI', new Float32Array(a), 4]]));
      if (kind === 'lamp') swap(this.lamps, inst(ball(1, 10), a.length / 4, [['aI', new Float32Array(a), 4]]));
    }
    {
      const throat = t.tags.throat,
        a: number[] = [];
      for (let i = 0; i < n - 1; i++) {
        const deep = throat && i * DS > throat[0];
        if (deep ? i * DS < t.len - 14 && i % 3 === 0 : t.arch[i] && i % 6 === 0) a.push(i * DS, deep ? 1.06 : 0.9 + rnd() * 0.2);
      }
      if (!a.length) a.push(-999, 0);
      swap(this.arches, inst(new THREE.TorusGeometry(1, 0.055, 6, 26, PI), a.length / 2, [['aI', new Float32Array(a), 2]]));
    }
    {
      const L = SPRING.from,
        g = new THREE.PlaneGeometry(L, 18, 20, 4).translate(-L / 2, 0, 0),
        a = t.crests.length ? t.crests : [-9999];
      swap(this.lips, inst(g, a.length, [['aI', new Float32Array(a), 1]]));
    }
    const nd = t.dots.length;
    this.dotA = new Float32Array(Math.max(1, nd) * 4);
    t.dots.forEach((d, i) => this.dotA.set([d.s, -d.d * SIDE, d.hit, 0], i * 4));
    swap(this.dots, inst(cyl(0.95, 1.15, 0.2, 18), Math.max(1, nd), [['aI', this.dotA, 4, true]]));
    const nr = t.rings.length;
    this.ringA = new Float32Array(Math.max(1, nr) * 4).fill(nr ? 0 : -999);
    t.rings.forEach((d, i) => this.ringA.set([d.s, -d.d * SIDE, d.h, 0], i * 4));
    swap(this.rings, inst(new THREE.TorusGeometry(5.6, 0.34, 8, 40), Math.max(1, nr), [['aI', this.ringA, 4, true]]));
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
