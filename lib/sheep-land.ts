// Definitely Not Sheep: the painted ground and the end of the world. One calm colour with a few large patches and a cream road, painted
// once; round it a fence, firs, farmhouses, hills and clouds cut from boards.
import * as T from 'three/webgpu';
import { color, float, length, mix, mx_noise_float, positionWorld, sin, smoothstep, step, texture, vec2, vec3, vertexColor } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { caps, cliffs, dice, type Round } from './sheep-cliff.js';
import { JOKES, Teases } from './sheep-jokes.js';
import { gorge, type Gorge } from './sheep-gorge.js';
import { drift, slopeGround } from './sheep-snow.js';
import { HOLE, SLOPE, ground, shore, inBarn, inRock, type Field } from './sheep-field.js';
import type { Game } from './sheep-game.js';
import * as W from './sheep-wood.js';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
type G3 = T.BufferGeometry;
const { sin: Sn, cos: Cs, hypot, PI, max, min, abs, round } = Math;
export type Paint = {
  sky: readonly [string, string];
  ground: string;
  patch: string;
  road: string;
  hills: readonly [string, string];
  sun: string;
  shade: string;
  haze: string;
  flowers: readonly number[];
  light: number;
  rock?: string;
  rock2?: string;
  water?: string;
  ice?: string;
  sea?: string;
};
/** the colours of a place; the test meadow has those of the first */
export const paint = (g: Game): Paint => W.PLACES[max(0, g.place.id - 1)] as Paint;
/** places under snow */
/** islands high over the sea (a frozen lake has isles too, but they are the ice itself) */
export const sea = (g: Game) => g.f.isles.length > 0 && !g.lake;
export const snowy = (g: Game) => g.place.id === 7 || g.place.id === 8;
/** painted wood: the colours of the pieces, no texture */
export function wooden(): T.MeshStandardNodeMaterial {
  const m = new T.MeshStandardNodeMaterial({ roughness: 0.92, side: T.DoubleSide });
  m.colorNode = vertexColor().rgb;
  return m;
}
const M = new T.Matrix4(),
  E = new T.Euler(),
  Q = new T.Quaternion(),
  P0 = new T.Vector3(),
  S0 = new T.Vector3();
export const at = (x: number, y: number, z: number, ry = 0, sx = 1, sy = sx, sz = sx, rx = 0, rz = 0) => new T.Matrix4().compose(P0.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S0.set(sx, sy, sz));
/** a copy of a piece, put there */
export const put = (g: G3, m: T.Matrix4): G3 => g.clone().applyMatrix4(m);
export function solid(L: G3[], m: T.Material): T.Mesh {
  const o = new T.Mesh(mergeGeometries(L)!, m);
  o.castShadow = o.receiveShadow = true;
  return o;
}
/** many of one piece that never move */
export function many(g: G3, m: T.Material, L: T.Matrix4[]): T.InstancedMesh {
  const o = new T.InstancedMesh(g, m, max(1, L.length));
  L.forEach((q, i) => o.setMatrixAt(i, q));
  o.count = L.length;
  o.castShadow = o.receiveShadow = true;
  o.frustumCulled = false;
  return o;
}
/** how far down the sea is */
const SEA = -34;
/** the painted picture on the ground reaches so far beyond the fence */
const RIM = 44;
/** points of a road, round at its corners */
export function bends(L: [number, number][]): [number, number][] {
  if (L.length < 3) return L;
  const c = new T.CatmullRomCurve3(L.map(([x, z]) => new T.Vector3(x, 0, z)), false, 'centripetal');
  return c.getSpacedPoints(L.length * 9).map((q) => [q.x, q.z]);
}
function picture(g: Game, C: Paint) {
  const { f } = g,
    LX = (f.hx + RIM) * 2,
    LZ = (f.hz + RIM) * 2,
    k = 2048 / max(LX, LZ),
    c = document.createElement('canvas');
  c.width = round(LX * k);
  c.height = round(LZ * k);
  const x = c.getContext('2d')!,
    r = dice(97 + g.place.id * 31),
    blob = (px: number, pz: number, R: number, col: string, a: number) => {
      const d = x.createRadialGradient(0, 0, R * 0.62, 0, 0, R);
      d.addColorStop(0, col);
      d.addColorStop(1, col + '00');
      x.save();
      x.globalAlpha = a;
      x.translate(px, pz);
      x.scale(1.5, 0.8);
      x.fillStyle = d;
      x.fillRect(-R, -R, 2 * R, 2 * R);
      x.restore();
    };
  x.fillStyle = C.ground;
  x.fillRect(0, 0, c.width, c.height);
  x.setTransform(k, 0, 0, k, c.width / 2, c.height / 2);
  // islands have a light brim
  if (sea(g))
    for (const [d, col] of [
      [2.6, C.road],
      [-0.5, C.ground],
    ] as const) {
      x.fillStyle = col;
      for (const q of f.isles) {
        x.beginPath();
        x.arc(q.x, q.z, q.r + d, 0, 7);
        x.fill();
      }
    }
  // a few large patches, none at the rim: there it goes on in one colour
  const deep = '#' + new T.Color(C.ground).offsetHSL(0.015, 0.03, g.place.night ? -0.04 : -0.055).getHexString(),
    light = '#' + new T.Color(C.patch).offsetHSL(0, 0.02, 0.035).getHexString();
  for (let i = 0; i < 34; i++) blob((r() * 2 - 1) * (f.hx + 4), (r() * 2 - 1) * (f.hz + 4), 15 + r() * 19, i % 2 ? deep : light, 0.8);
  // a crust as thin as glass: blue, with cracks in it, so that nobody takes it for snow
  for (const q of f.thin) {
    blob(q.x, q.z, q.r * 0.86, '#9fd0f2', 1);
    x.save();
    x.beginPath();
    x.arc(q.x, q.z, q.r, 0, 7);
    x.fillStyle = '#a9d8f4';
    x.fill();
    x.lineWidth = 1.1;
    x.setLineDash([3.4, 2.2]);
    x.strokeStyle = '#4f93cf';
    x.stroke();
    x.setLineDash([]);
    x.clip();
    x.globalAlpha = 0.75;
    x.strokeStyle = '#ffffff';
    for (let i = 0; i < 11; i++) {
      let a = r() * 7,
        px = q.x + Cs(a) * q.r * 0.25 * r(),
        pz = q.z + Sn(a) * q.r * 0.25 * r();
      x.lineWidth = 0.55;
      x.beginPath();
      x.moveTo(px, pz);
      for (let j = 0; j < 7; j++) {
        a += (r() - 0.5) * 1.3;
        px += Cs(a) * q.r * 0.17;
        pz += Sn(a) * q.r * 0.17;
        x.lineTo(px, pz);
      }
      x.stroke();
    }
    x.restore();
  }
  // under the beds of clover a darker green
  if (!snowy(g)) for (const q of g.place.clover ?? []) blob(q.x, q.z, q.r * 1.5, '#4f9a45', g.place.night ? 0.25 : 0.4);
  // the road: a soft brim, and then the cream
  x.lineCap = x.lineJoin = 'round';
  const roads = (g.place.road ?? []).map(bends);
  for (const [w, col, a] of [
    [16.5, '#7a6a35', 0.16],
    [15, C.road, 1],
  ] as const) {
    x.globalAlpha = a;
    x.strokeStyle = col;
    x.lineWidth = w;
    for (const L of roads) {
      x.beginPath();
      L.forEach(([px, pz], i) => (i ? x.lineTo(px, pz) : x.moveTo(px, pz)));
      x.stroke();
    }
  }
  // the strokes of the brush along it
  x.globalAlpha = 0.2;
  x.lineWidth = 0.34;
  x.strokeStyle = '#a98a55';
  for (const L of roads)
    for (let i = 0; i < L.length * 3; i++) {
      const a = L[(r() * (L.length - 1)) | 0],
        b = L[min(L.length - 1, L.indexOf(a) + 1)],
        n = hypot(b[0] - a[0], b[1] - a[1]) || 1,
        o = (r() - 0.5) * 12.5,
        l = 2 + r() * 4;
      x.beginPath();
      x.moveTo(a[0] - ((b[1] - a[1]) / n) * o, a[1] + ((b[0] - a[0]) / n) * o);
      x.lineTo(a[0] - ((b[1] - a[1]) / n) * o + ((b[0] - a[0]) / n) * l, a[1] + ((b[0] - a[0]) / n) * o + ((b[1] - a[1]) / n) * l);
      x.stroke();
    }
  // straw in the barns and pens
  for (const b of f.barns) {
    x.save();
    x.translate(b.x, b.z);
    x.rotate(b.yaw);
    x.globalAlpha = g.place.night ? 0.35 : 0.85;
    x.fillStyle = '#ecd08c';
    x.fillRect(-b.hx, -b.hz, b.hx * 2 + 3, b.hz * 2);
    x.globalAlpha = 0.4;
    x.strokeStyle = '#c99a4c';
    x.lineWidth = 0.22;
    for (let i = 0; i < b.hx * b.hz * 0.4; i++) {
      const px = (r() * 2 - 1) * b.hx,
        pz = (r() * 2 - 1) * b.hz,
        a = r() * PI;
      x.beginPath();
      x.moveTo(px, pz);
      x.lineTo(px + Cs(a) * 1.3, pz + Sn(a) * 1.3);
      x.stroke();
    }
    x.restore();
  }
  x.globalAlpha = 1;
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  t.wrapS = t.wrapT = T.ClampToEdgeWrapping;
  return { t, LX, LZ };
}
/** how near the next road is */
function onRoad(roads: [number, number][][], x: number, z: number) {
  let d = 1e9;
  for (const L of roads) for (const [a, b] of L) d = min(d, hypot(a - x, b - z));
  return d;
}
export class Land {
  readonly root = new T.Group();
  /** x, z, how high its top is */
  readonly trees: [number, number, number][] = [];
  private map: T.Texture;
  private gorge: Gorge | null = null;
  constructor(g: Game, vg: T.Material, vc: T.Material) {
    const { f } = g,
      C = paint(g),
      R = this.root,
      r = dice(11 + g.place.id * 7),
      night = !!g.place.night,
      { t, LX, LZ } = picture(g, C),
      rock = new T.Color(C.rock ?? '#b98a5c'),
      rock2 = new T.Color(C.rock2 ?? C.rock ?? '#9c6f45');
    this.map = t;
    // ---- ground ----
    const m = new T.MeshStandardNodeMaterial({ roughness: 1 }),
      w: N = positionWorld,
      p: N = w.xz;
    // the canvas is painted from its upper left corner, and that is north-west
    let col: N = (texture(t, vec2(w.x.div(LX).add(0.5), float(0.5).sub(w.z.div(LZ)))) as N).rgb;
    // the grain of a board, very faint
    col = col.mul(mx_noise_float(vec3(w.x.mul(0.35), w.z.mul(2.6), 1)).mul(0.035).add(1));
    // a light brim round each hole
    let open: N = float(0);
    if (g.lake) {
      // ---- ice and open water ----
      const d = g.lake.def,
        rim: N = sin(w.z.mul(0.045).add(1)).mul(5).add(sin(w.z.mul(0.13)).mul(2.4)).add(d.west),
        [a, b] = f.isles;
      // how far on to the ice, from whatever is firm
      let e: N = w.x.sub(rim);
      for (const q of [...d.islets, d.pier]) e = min2(e, length(p.sub(vec2(q.x, q.z))).sub(q.r));
      const free: N = length(p.sub(vec2(a.x, a.z))).sub(a.r),
        far: N = length(p.sub(vec2(b.x, b.z))).sub(b.r),
        // broad strokes of the brush, snow blown over it, and the marks of old skates
        broad: N = mx_noise_float(vec3(w.x.mul(0.021), w.z.mul(0.06), 5)),
        blown: N = mx_noise_float(vec3(w.x.mul(0.03).add(w.z.mul(0.02)), w.z.mul(0.11), 8)),
        line = (k: number, u: number, v: number): N => smoothstep(0.012, 0.004, sin(w.x.mul(u).add(w.z.mul(v)).add(mx_noise_float(vec3(w.x.mul(0.02), w.z.mul(0.02), k)).mul(4))).abs()).mul(smoothstep(0.05, 0.3, mx_noise_float(vec3(w.x.mul(0.03), w.z.mul(0.03), k + 20))));
      let ice: N = mix(color(C.ice!), color('#c4eff0'), smoothstep(0, 0.08, broad).mul(0.75));
      ice = mix(ice, color('#8dd6db'), smoothstep(-0.18, -0.28, broad).mul(0.7));
      ice = mix(ice, color('#f4fbfd'), smoothstep(0.2, 0.26, blown).mul(0.8));
      ice = mix(ice, color('#ffffff'), line(1, 0.09, 0.05).add(line(2, -0.06, 0.1)).min(1).mul(0.75));
      // darker under the drifts, and thin and blue towards the water
      ice = mix(ice, color('#7cc3d2'), smoothstep(3.4, 0, e).mul(0.55));
      ice = mix(ice, color('#62bfca'), smoothstep(-16, 0, free).mul(0.5));
      col = mix(col, ice, step(0, e).mul(step(p.x, 200)).mul(step(free, 0)));
      open = step(0, free).mul(step(0, far)).add(step(0, free).mul(step(p.x, d.pier.x)));
    }
    for (const q of f.gaps) {
      const d: N = length(p.sub(vec2(q.x, q.z)));
      col = mix(col, color(C.road), smoothstep(1.1, 0.5, min2(d.sub(q.r1).abs(), d.sub(q.r0).abs())).mul(0.9));
      open = open.add(step(q.r0, d).mul(step(d, q.r1)));
    }
    if (f.ledges.length) {
      // under a ledge lies its shadow
      for (const l of f.ledges) {
        const e: N = w.z.sub(sin(w.x.mul(l.f).add(l.ph)).mul(l.amp).add(l.z));
        col = col.mul(float(1).sub(smoothstep(8, 0, e).mul(step(-3.5, e)).mul(0.34)));
      }
    }
    if (g.castle)
      for (const q of f.rifts) {
        const e: N = w.z.sub(q.z).sub(sin(w.x.mul(q.f).add(q.ph)).mul(q.amp)).abs();
        open = open.add(step(e, q.half).mul(step(q.from ?? -150, w.x)).mul(step(w.x, 150)));
      }
    // (in this light the greens would shout)
    m.colorNode = night ? col.mul(vec3(4.8, 3.8, 1.12)) : col.mul(vec3(1.1, 0.95, 1.1));
    if (f.gaps.length || g.lake || g.castle) {
      (m as N).maskNode = open.lessThan(0.5);
      (m as N).maskShadowNode = open.lessThan(0.5);
    }
    if (g.slope) {
      const q = slopeGround(f, { grass: '#f6faff', rock: '#8db4e2', rock2: '#a9cbef', foot: '#5f83c4' }, m, m.colorNode, r);
      R.add(q.ground, solid(q.faces, vc));
    } else if (f.ledges.length) {
      // (their own light: what the picture of the ground does with its greens, their colour has already)
      const grass = new T.Color(C.ground).multiply(new T.Color(1.1, 0.95, 1.1)),
        q = (this.gorge = gorge(f, { grass: grass.getStyle(), rock: C.rock!, rock2: C.rock2!, foot: '#84444c' }, C.water!, r)),
        o = new T.Mesh(q.ground, m),
        top = new T.Mesh(q.caps, new T.MeshStandardNodeMaterial({ roughness: 1, color: grass })),
        side = solid(q.parts, vc);
      o.receiveShadow = o.castShadow = top.receiveShadow = true;
      R.add(o, top, side, q.water);
    } else if (sea(g)) this.islands(g, C, r, m, vg, vc);
    else {
      const o = new T.Mesh(new T.PlaneGeometry(1100, 1100, 1, 160).rotateX(-PI / 2), m);
      o.receiveShadow = true;
      R.add(o);
      if (g.lake) {
        // the water where it is open
        const k = new T.MeshStandardNodeMaterial({ roughness: 0.85 }),
          v: N = mx_noise_float(vec3(w.x.mul(0.07), w.z.mul(0.3), 3)),
          s = new T.Mesh(new T.PlaneGeometry(90, 700, 1, 200).rotateX(-PI / 2), k);
        k.colorNode = mix(color('#3aa7bb'), color(C.water!), smoothstep(-0.1, 0.05, v)).add(smoothstep(0.34, 0.4, v).mul(0.12));
        s.position.set(90, -2.4, 0);
        s.receiveShadow = true;
        R.add(s);
      }
    }
    this.holes(f, rock, rock2);
    this.rear(g, C, r, wooden());
    this.rim(g, r, vg, vc);
  }
  /** islands high over the sea: those one walks on, and lower ones that only stand there */
  private islands(g: Game, C: Paint, r: () => number, m: T.Material, vg: T.Material, vc: T.Material) {
    const { f } = g,
      L: Round[] = f.isles,
      low: Round[] = g.place.islets ?? [],
      c = { grass: C.ground, rock: C.rock!, rock2: C.rock2!, foot: C.water!, foam: '#bfe9ee' },
      top = new T.Mesh(caps(L), m),
      // (their own light: what the picture of the ground does with its greens, their colour has already)
      grass = new T.Color(C.ground).multiply(new T.Color(1.1, 0.95, 1.1)),
      // (their tops and a field of corn on every other one belong to the same piece as their sides: there is no picture with only half of it)
      tops = low.length
        ? [
            W.part(caps(low), grass.getStyle()),
            W.part(caps(low.filter((_, i) => i % 2).map((q) => ({ ...q, x: q.x + q.r * 0.2, z: q.z + q.r * 0.25, r: q.r * 0.5, y: (q.y ?? 0) + 0.08 }))), C.patch),
          ]
        : [],
      side = solid([...cliffs(L, SEA, { ...c, grass: grass.getStyle() }, r), ...cliffs(low, SEA, { ...c, grass: grass.getStyle() }, r), ...tops], vc),
      firs: T.Matrix4[][] = [[], [], []];
    top.receiveShadow = true;
    side.frustumCulled = false;
    this.root.add(top, side);
    if (low.length) {
      low.forEach((q, i) => {
        for (let k = 0; k < q.r / 2.2; k++) {
          const a = PI + r() * PI,
            e = q.r * (0.45 + 0.45 * r()),
            s = 0.75 + r() * 0.5;
          firs[(i + k) % 3].push(at(q.x + Cs(a) * e, (q.y ?? 0) - 0.2, q.z + Sn(a) * e, r() * 6, s));
        }
      });
      this.root.add(...firs.map((q, k) => many(W.fir(k), vg, q)));
    }
    if (g.place.off) {
      // the board one jumps from: striped, a little too long, and it bends
      const e = f.gate,
        L = Array.from({ length: 9 }, (_, i) => W.part(W.box(2.3, 0.5, 11 - i * 0.35), i % 2 ? W.INK.cream : W.INK.red, W.spot(e.x + 1 + i * 2.35, 0.55 + 0.022 * i * i, e.z, 1, 1, 1, 0, 0, 0.018 * i)));
      for (const s of [-1, 1]) {
        L.push(W.part(W.cyl(0.4, 0.5, 5.2, 8), W.INK.oak, W.spot(e.x + 3, -1.6, e.z + s * 4, 1, 1, 1, 0, 0, 0.5)));
        L.push(W.part(W.cyl(0.4, 0.5, 4.2, 8), W.INK.walnut, W.spot(e.x + 1, 2.4, e.z + s * 5.8)), W.part(W.ball(0.8, 9), W.INK.yolk, W.spot(e.x + 1, 4.8, e.z + s * 5.8)));
      }
      this.root.add(solid(L, vg));
    }
    const water = new T.MeshStandardNodeMaterial({ roughness: 0.85 }),
      w: N = positionWorld,
      wave: N = mx_noise_float(vec3(w.x.mul(0.035), w.z.mul(0.16), 3));
    // the strokes of a broad brush, no glitter
    water.colorNode = color(C.water!)
      .mul(mx_noise_float(vec3(w.x.mul(0.008), w.z.mul(0.012), 9)).mul(0.22).add(1))
      .add(smoothstep(0.42, 0.47, wave).mul(0.05));
    const o = new T.Mesh(new T.PlaneGeometry(1500, 1500, 1, 200).rotateX(-PI / 2), water);
    o.position.y = SEA;
    o.receiveShadow = true;
    this.root.add(o);
  }
  /** the walls of a hole: painted layers that grow dark */
  private holes(f: Field, rock: T.Color, rock2: T.Color) {
    if (!f.gaps.length) return;
    const m = new T.MeshStandardNodeMaterial({ roughness: 1, side: T.DoubleSide, flatShading: true });
    m.colorNode = vertexColor().rgb;
    for (const o of f.gaps) {
      const y0 = ground(f, o.x, o.z);
      for (const [r, k] of [
        [o.r1, 1.06],
        [o.r0, 0.8],
      ]) {
        const c = new T.CylinderGeometry(r, r * k, 30, max(18, min(56, round(r * 2.6))), 9, true).toNonIndexed(),
          q = c.attributes.position,
          L = new Float32Array(q.count * 3),
          deep = new T.Color('#241a2c'),
          h = new T.Color();
        for (let i = 0; i < q.count; i++) {
          const y = q.getY(i);
          if (y > 14) continue;
          const a = Math.atan2(q.getZ(i), q.getX(i)),
            e = 1 + 0.05 * Sn(a * 9 + y) * (k > 1 ? 1 : -1);
          q.setX(i, q.getX(i) * e);
          q.setZ(i, q.getZ(i) * e);
        }
        for (let i = 0; i < q.count; i += 3) {
          const y = max(q.getY(i), q.getY(i + 1), q.getY(i + 2));
          h.copy(round((15 - y) / 3.34) % 2 ? rock2 : rock).lerp(deep, min(1, max(0, (13 - y) / 24)));
          for (let j = 0; j < 3; j++) L.set([h.r, h.g, h.b], (i + j) * 3);
        }
        c.deleteAttribute('uv');
        c.setAttribute('color', new T.BufferAttribute(L, 3));
        c.computeVertexNormals();
        const w = new T.Mesh(c, m);
        w.position.set(o.x, y0 - 15, o.z);
        w.receiveShadow = true;
        this.root.add(w);
      }
      const deep = new T.Mesh(new T.CircleGeometry(o.r1 * 1.12, 40).rotateX(-PI / 2), new T.MeshBasicNodeMaterial({ color: '#241a2c' }));
      deep.position.set(o.x, y0 - 29, o.z);
      this.root.add(deep);
    }
  }
  /** the haystack, the cow and the scarecrow */ readonly teases = new Teases();
  /** Hills, mountains and clouds: boards that stand one behind the other, on y = 0 of their own group. The camera takes that along */
  readonly far = new T.Group();
  private rear(g: Game, C: Paint, r: () => number, vc: T.Material) {
    const night = !!g.place.night,
      L: G3[] = [],
      tone = (c: string, l: number) => new T.Color(c).offsetHSL(0, 0, l).getStyle(),
      hill = [W.knoll(C.hills[0], 26), W.knoll(tone(C.hills[0], 0.045), 34)],
      top = [0, 1, 2].map((k) => W.peak(k, C.hills[1], night ? '#c9d2ff' : undefined)),
      puff = W.cloud(night ? '#3a4796' : C.shade, night ? '#5a66b0' : undefined),
      home = snowy(g) ? null : [0, 1].map((k) => W.chalet(k).body),
      fir = [0, 1, 2].map((k) => W.fir(k, snowy(g)));
    // the rolling hills, with farms and firs on them no bigger than toys
    if (!sea(g))
      for (let i = 0; i < 9; i++) {
        const x = -248 + i * 62 + r() * 14,
          z = i % 2 ? -14 : 0,
          s = 0.42 + 0.1 * r();
        L.push(put(hill[i % 2], at(x, -4, z, 0, 0.95, s, 0.95)));
        if (home && i % 3 === 1) L.push(put(home[i % 2], at(x + 4, 26 * s - 5, z + 1, 0.3 - r() * 0.6, 0.42)));
        for (let k = 0; k < 4; k++) L.push(put(fir[k % 3], at(x - 16 + k * 6 + r() * 4, 25 * s - 6.5 - k * 0.3, z + 1, 0, 0.42 + 0.2 * r())));
      }
    for (let i = 0; i < 11; i++) L.push(put(top[(i * 2) % 3], at(-300 + i * 60 + r() * 12, -6, -44 - (i % 2) * 12, 0, 0.72, 0.36 + 0.13 * r(), 0.7)));
    for (let i = 0; i < 9; i++) L.push(put(puff, at(-260 + i * 64 + r() * 26, 29 + r() * 13, -70 - r() * 10, 0, 0.8 + r() * 0.35)));
    if (night) L.push(new T.CylinderGeometry(12, 12, 1.5, 40).rotateX(PI / 2).translate(46, 17, -78).toNonIndexed());
    const m = L[L.length - 1];
    if (night) {
      const k = new T.Color('#fff3c4'),
        n = m.attributes.position.count;
      m.deleteAttribute('uv');
      m.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 3).map((_, i) => [k.r, k.g, k.b][i % 3] * 2.2), 3));
    }
    const o = solid(L, vc);
    o.castShadow = o.receiveShadow = false;
    o.frustumCulled = false;
    o.userData.flat = true;
    this.far.add(o);
    this.far.userData.flat = true;
    this.root.add(this.far);
  }
  private fence: { m: T.InstancedMesh; L: T.Matrix4[] }[] = [];
  private gone = 0;
  /** where a bull has gone through the fence it lies on the ground, on both sides of the hole */
  broken(f: Field) {
    if (f.holes.length === this.gone) return;
    this.gone = f.holes.length;
    const p = new T.Vector3(),
      q = new T.Quaternion(),
      s = new T.Vector3(),
      e = new T.Quaternion(),
      M = new T.Matrix4();
    this.fence.forEach(({ m, L }, rail) => {
      L.forEach((o, i) => {
        o.decompose(p, q, s);
        const h = f.holes.find((c) => hypot(c.x - p.x, c.z - p.z) < HOLE + 1.5);
        if (h) {
          const k = Sn(i * 12.9) * 0.9;
          e.setFromEuler(new T.Euler(rail ? 0.4 : PI / 2 - 0.08, k, 0, 'YXZ'));
          q.multiply(e);
          p.y = ground(f, p.x, p.z) + (rail ? 0.25 + 0.2 * (i % 2) : 0.4);
          p.x += 2.4 * Sn(i * 5.1);
          p.z += 2.4 * Cs(i * 7.3);
        }
        m.setMatrixAt(i, h ? M.compose(p, q, s) : o);
      });
      m.instanceMatrix.needsUpdate = true;
    });
  }
  /** fence, firs, farmhouses, flowers */
  private rim(g: Game, r: () => number, vg: T.Material, vc: T.Material) {
    const { f } = g,
      HX = f.hx,
      HZ = f.hz,
      snow = snowy(g),
      C = paint(g),
      roads = (g.place.road ?? []).map(bends),
      posts: T.Matrix4[] = [],
      rails: T.Matrix4[] = [],
      firs: T.Matrix4[][] = [[], [], []],
      homes = g.place.homes ?? [];
    // ---- the fence: red caps, it stands for ever ----
    for (const side of [0, 1, 2, 3]) {
      const long = side % 2 ? HZ : HX,
        n = round((long * 2) / 10),
        l = (long * 2) / n;
      for (let i = 0; i < n; i++) {
        const d = -long + i * l,
          x = side === 0 ? d : side === 1 ? HX + 1 : side === 2 ? -d : -HX - 1,
          z = side === 0 ? -HZ - 1 : side === 1 ? d : side === 2 ? HZ + 1 : -d,
          s = side === 0 || side === 1 ? 1 : -1,
          mx = x + (side % 2 ? 0 : (s * l) / 2),
          mz = z + (side % 2 ? (s * l) / 2 : 0);
        if (hypot(mx - f.gate.x, mz - f.gate.z) < 14 || (f.isles.length && shore(f, mx, mz) > (g.lake ? 1 : -4))) continue;
        const y0 = ground(f, x, z),
          y1 = ground(f, x + (side % 2 ? 0 : s * l), z + (side % 2 ? s * l : 0)),
          tilt = Math.atan2(y1 - y0, l);
        posts.push(at(x, y0, z));
        for (const h of [1.2, 2.5]) rails.push(at(mx, (y0 + y1) / 2 + h, mz, side % 2 ? -PI / 2 : 0, l / 10 / Cs(tilt), 1, 1, 0, side % 2 ? tilt : s * tilt));
      }
    }
    // (beside the slope the snow lies higher than the rules know)
    const lies = (x: number, z: number) => (g.slope ? drift(f, x, z) : ground(f, x, z));
    // ---- firs: none between the eye and the field, none before the way out ----
    for (let i = 0; i < (sea(g) ? 0 : 150); i++) {
      const a = r() * PI * 2,
        e = 1.1 + r() * r() * 0.75,
        k = max(abs(Cs(a)) / (HX + 6), abs(Sn(a)) / (HZ + 6)),
        x = (Cs(a) / k) * e,
        z = (Sn(a) / k) * e;
      if (z > HZ - 4 || (hypot(x - f.gate.x, z - f.gate.z) < 46 && (x - f.gate.x) * f.gate.ux + (z - f.gate.z) * f.gate.uz > 0 && abs((z - f.gate.z) * f.gate.ux - (x - f.gate.x) * f.gate.uz) < 20)) continue;
      if (homes.some((h) => hypot(h.x - x, h.z - z) < 19) || onRoad(roads, x, z) < 13) continue;
      // (nor between the eye and the beast that shows its hat out there, beside the card)
      const sx = x - f.gate.x - 35 * f.gate.ux,
        sz = z - f.gate.z - 35 * f.gate.uz;
      if (sx > -30 && sx < 26 && sz > 2 && sz < 46) continue;
      if (this.gorge && !this.gorge.on(x, z)) continue;
      // (none in the open water)
      if (g.lake && f.isles.every((q) => hypot(q.x - x, q.z - z) > q.r - 4)) continue;
      const y0 = lies(x, z),
        s = 0.95 + r() * 0.6;
      this.trees.push([x, z, 12 * s + y0]);
      firs[i % 3].push(at(x, y0 - 0.2, z, r() * 6, s));
    }
    // on the rocks beyond the river
    this.gorge?.rocks.forEach((q, i) => {
      for (let k = 0; k < q.r / 5; k++) {
        const a = r() * PI * 2,
          e = q.r * (0.2 + 0.6 * r()),
          s = 0.8 + r() * 0.6;
        firs[(i + k) % 3].push(at(q.x + Cs(a) * e, q.y! - 0.2, q.z + Sn(a) * e, r() * 6, s));
      }
    });
    this.fence = [posts, rails].map((L, k) => ({ m: many(k ? W.rail() : W.post(), vc, L), L }));
    this.root.add(...this.fence.map((o) => o.m), ...firs.map((L, k) => many(W.fir(k, snow), vg, L)));
    // ---- farmhouses ----
    homes.forEach((h, i) => {
      const { body, lit } = W.chalet(i, snow),
        q = at(h.x, h.y ?? lies(h.x, h.z), h.z, h.yaw, 1.25),
        o = solid([body.applyMatrix4(q)], vg),
        l = new T.Mesh(lit.applyMatrix4(q), new T.MeshBasicNodeMaterial({ color: '#ffd98a' }));
      this.root.add(o, l);
    });
    // ---- beds of painted flowers along the way, and a few by the fence; never where the flock waits ----
    const free = (x: number, z: number) =>
      !(
        (this.gorge && !this.gorge.on(x, z)) ||
        (f.isles.length && shore(f, x, z) > -3) ||
        onRoad(roads, x, z) < 9.5 ||
        inBarn(f, x, z, 3) ||
        inRock(f, x, z) ||
        f.gaps.some((q) => hypot(q.x - x, q.z - z) < q.r1 + 3) ||
        f.ledges.some((q) => abs(z - q.z + SLOPE / 2) < SLOPE + 3) ||
        g.road.patch.some((q) => hypot(q.x - x, q.z - z) < q.r + 3) ||
        f.tents.some((q) => hypot(q.x - x, q.z - z) < 9) ||
        hypot(x - g.place.start.x, z - g.place.start.z) < 16
      );
    if (C.flowers.length) {
      const L: T.Matrix4[][] = C.flowers.map(() => []),
        beds: [number, number][] = [];
      for (let t = 0; t < 900 && beds.length < 17; t++) {
        // beside a point of the road; every third by the fence
        const R = roads[(r() * roads.length) | 0],
          q = R?.[(r() * R.length) | 0],
          a = r() * PI * 2,
          by = q && t % 3,
          x = by ? q[0] + Cs(a) * 12.5 : (r() * 2 - 1) * (HX + 12),
          z = by ? q[1] + Sn(a) * 12.5 : (r() < 0.6 ? -1 : 1) * (HZ - 4 + r() * 10);
        if (!free(x, z) || beds.some(([u, v]) => hypot(u - x, v - z) < 19)) continue;
        const k = beds.push([x, z]) % L.length;
        for (let i = 0, n = 4 + ((r() * 4) | 0); i < n; i++) {
          const e = i * 2.4 + r(),
            d = i ? 1.6 + r() * 2.9 : 0,
            px = x + Cs(e) * d * 1.35,
            pz = z + Sn(e) * d;
          if (free(px, pz)) L[i % 4 === 3 ? (k + 1) % L.length : k].push(at(px, ground(f, px, pz), pz, r() * 6, 1.15 + r() * 0.4));
        }
      }
      C.flowers.forEach((k, i) => {
        const o = many(W.flowers(k), vc, L[i]);
        this.root.add(o);
      });
    }
    // ---- at the edges: carved things with a joke ----
    const jokes: G3[] = [],
      seat: [number, number][] = [];
    for (let t = 0; t < 1500 && seat.length < 11; t++) {
      const side = r(),
        far = r() < 0.55 ? 6 + r() * 5 : -5 - r() * 3,
        e = side < 0.44 ? 0 : side < 0.72 ? 1 : 2,
        x = e ? (e > 1 ? 1 : -1) * (HX + (this.gorge ? min(far, 6) : far)) : (r() * 2 - 1) * HX,
        z = e ? (r() * 2 - 1) * (HZ - 8) : -HZ - (this.gorge ? min(far, 5) : far);
      if (sea(g) || g.place.high) break;
      if (!free(x, z) || inBarn(f, x, z, 7) || homes.some((h) => hypot(h.x - x, h.z - z) < 17) || seat.some(([a, b]) => hypot(a - x, b - z) < 42) || this.trees.some(([a, b]) => hypot(a - x, b - z) < 5) || hypot(x - f.gate.x, z - f.gate.z) < 24 || f.rocks.some((q) => hypot(q.x - x, q.z - z) < (q.box ? hypot(q.box.hx, q.box.hz) : q.r) + 5)) continue;
      const k = seat.push([x, z]) + g.place.id * 2;
      const w = (r() - 0.5) * 0.7,
        o = JOKES[k % JOKES.length]();
      if (k % JOKES.length < 3) this.teases.add(k % JOKES.length, solid([o], vg).geometry, vg, x, lies(x, z), z, w);
      else jokes.push(o.applyMatrix4(at(x, lies(x, z), z, w, 1.25)));
    }
    // on the small islands too
    if (sea(g))
      (g.place.islets ?? []).forEach((q, i) => {
        if (i % 2 === 0) jokes.push(JOKES[(i / 2 + 3) % JOKES.length]().applyMatrix4(at(q.x - q.r * 0.1, q.y ?? 0, q.z + q.r * 0.45, (r() - 0.5) * 0.6, 1.1)));
      });
    if (jokes.length) this.root.add(solid(jokes, vg));
    this.root.add(this.teases.root);
  }
  dispose() {
    this.map.dispose();
  }
}
const min2 = (a: N, b: N): N => a.min(b);
/** the painted sky, from its colour to the rim's; at night with stars and a moon */
export function sky(C: Paint, night: boolean): T.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = night ? 1024 : 4;
  c.height = 512;
  const x = c.getContext('2d')!,
    d = x.createLinearGradient(0, 0, 0, 130);
  d.addColorStop(0, C.sky[0]);
  d.addColorStop(1, C.sky[1]);
  x.fillStyle = d;
  x.fillRect(0, 0, c.width, 512);
  if (night) {
    const r = dice(5);
    x.fillStyle = '#fff1d6';
    for (let i = 0; i < 46; i++) x.fillRect(r() * 1024, r() * 150, 3, 3);
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
