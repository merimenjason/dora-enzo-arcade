// Halley's Backhand: what everything on this moon is made of. Raw clay is matt, dusty and marked by thumbs. Where the comet's heat
// has passed hard enough it is fired: glossy, deep, thin along the edges and thick in the hollows, with a crackle that spreads as
// it cools, and the comet mirrored in it. One set of shader parts for the floor, the houses, the crowd and every body.
import * as T from 'three/webgpu';
import {
  abs,
  cameraPosition,
  cameraViewMatrix,
  dot,
  float,
  floor,
  fract,
  length,
  max,
  mix,
  normalGeometry,
  normalWorldGeometry,
  positionGeometry,
  positionWorld,
  pow,
  reflect,
  select,
  sin,
  smoothstep,
  texture,
  uniform,
  uniformArray,
  int,
  vec2,
  vec3,
} from 'three/tsl';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/** one glaze: where it lies thick, where it runs thin over an edge, and what stands in its cracks */
export type Glaze = [string, string, string];
/** a place's glazes. How they are laid: all one; one each side of the middle; or every slab its own */
export interface Glazes {
  way: 'one' | 'sides' | 'many';
  of: Glaze[];
  /** how strongly the cracks show, for cracks that are filled with something */ vein?: number;
  /** spots of oil */ oil?: number;
}
export const NINE: Glazes[] = [
  // Gulp's village: celadon
  { way: 'one', of: [['#1f6f62', '#a9d8bd', '#0f3a35']] },
  // the marsh: reed green
  { way: 'one', of: [['#0d4a24', '#7fae4e', '#052010']] },
  // the quarry: iron black that breaks to rust
  { way: 'one', of: [['#101116', '#5c2614', '#8a3b1d']] },
  // the Twins: half cobalt, half white
  {
    way: 'sides',
    of: [
      ['#12309c', '#6f92e6', '#060f3a'],
      ['#8393ae', '#c3cedf', '#3d4a66'],
    ],
  },
  // under the covered sun: near black, with silver spots of oil
  { way: 'one', oil: 1, of: [['#05060d', '#1c2438', '#7d8db0']] },
  // the Old Champion: honey, worn
  { way: 'one', of: [['#4a2a0c', '#a8803a', '#241103']] },
  // Low Tide: sea blue
  { way: 'one', of: [['#08506e', '#6cc3cf', '#03222f']] },
  // the feast: everybody's at once
  {
    way: 'many',
    of: [
      ['#8c1c4a', '#e58fae', '#3a0519'],
      ['#12636b', '#8fd6cf', '#04282c'],
      ['#4a2a8c', '#b7a0ea', '#180a36'],
    ],
  },
  // Halley: white, with gold in the cracks
  { way: 'one', vein: 1, of: [['#b4c2dc', '#eef3fb', '#b87a12']] },
];
/** a later year lays them out anew: nobody has the colour he had before */
export const glazeOf = (who: number, year: number) =>
  NINE[(who + (Math.max(1, year) - 1) * 4) % NINE.length];

const col = () => uniform(new T.Color('#000'));
export const K = {
  /** the comet as a mirror sees it: where, how big, what light */
  at: uniform(new T.Vector3(0, -50, 0)),
  r: uniform(0.4),
  light: col(),
  /** the sky as a mirror sees it: low, high, and the big light with the way it lies */
  low: col(),
  high: col(),
  sun: uniform(new T.Vector3(0, 1, 0)),
  /** the last point: a ring of heat that runs out over the whole moon. How far it has come; below zero there is none */
  ring: uniform(-9),
  from: uniform(new T.Vector3()),
  /** gold in the joints of the floor */ gold: uniform(0),
  /** 1: the ring brings all nine colours */ feast: uniform(1),
  /** the houses, the hills and the crowd were fired in an earlier year, in that year's colours */
  old: uniform(0),
  deep: [col(), col(), col()],
  thin: [col(), col(), col()],
  crack: [col(), col(), col()],
  oDeep: col(),
  oThin: col(),
  vein: uniform(0),
  oil: uniform(0),
  /** 0 all one, 1 by sides, 2 every slab its own */
  way: uniform(0),
};
/** one from every place, for the moment when the whole moon is fired */
const ALL: N = uniformArray(
  [
    '#1f7a68',
    '#3f7d2b',
    '#8a3b1d',
    '#1c40b8',
    '#5a4a9c',
    '#b27c22',
    '#1486a4',
    '#b0346a',
    '#cdd8ea',
  ].map((c) => new T.Color(c)),
  'color',
);
export function setGlaze(who: number, year: number) {
  const g = glazeOf(who, year),
    o = glazeOf(who, year - 1);
  for (let i = 0; i < 3; i++) {
    const q = g.of[i % g.of.length];
    K.deep[i].value.set(q[0]);
    K.thin[i].value.set(q[1]);
    K.crack[i].value.set(q[2]);
  }
  K.way.value = g.way === 'one' ? 0 : g.way === 'sides' ? 1 : 2;
  K.vein.value = g.vein ?? 0;
  K.oil.value = g.oil ?? 0;
  K.oDeep.value.set(o.of[0][0]);
  K.oThin.value.set(o.of[0][1]);
  K.old.value = year > 1 ? 1 : 0;
  K.ring.value = -9;
  K.gold.value = 0;
}

/** one square of clay that repeats: the slope of the thumb marks (r, g), how far the next crack is (b), blotches and dust (a) */
function marks() {
  const S = 512,
    h = new Float32Array(S * S),
    out = new Uint8Array(S * S * 4);
  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const wrap = (a: number) => a - S * Math.round(a / S);
  // thumbs: a soft oval dent, a lip pushed up round it, and the fine lines of the skin
  for (let i = 0; i < 74; i++) {
    const cx = rnd() * S,
      cy = rnd() * S,
      a = rnd() * 6.28,
      L = 26 + rnd() * 26,
      w = L * (0.6 + rnd() * 0.2),
      d = 0.5 + rnd() * 0.7,
      ridge = rnd() < 0.45 ? 0.05 : 0,
      c = Math.cos(a),
      s = Math.sin(a),
      R = Math.ceil(L * 1.5);
    for (let y = -R; y <= R; y++)
      for (let x = -R; x <= R; x++) {
        const u = (x * c + y * s) / L,
          v = (y * c - x * s) / w,
          q = Math.hypot(u, v);
        if (q > 1.45) continue;
        const k =
          (Math.floor(cy + y + S) % S) * S + (Math.floor(cx + x + S) % S);
        h[k] +=
          q < 1
            ? -d * (1 - q * q) * (1 - q * q) * 3 +
              ridge * Math.sin(Math.hypot(u * 1.3 + 0.5, v) * 34) * (1 - q)
            : 0.22 * d * Math.sin(((q - 1) / 0.45) * Math.PI);
      }
  }
  // cracks: the edges between scattered points, each cell a little different in size
  const M = 13,
    px: number[] = [],
    py: number[] = [];
  for (let j = 0; j < M; j++)
    for (let i = 0; i < M; i++) {
      px.push(((i + 0.1 + rnd() * 0.8) * S) / M);
      py.push(((j + 0.1 + rnd() * 0.8) * S) / M);
    }
  // blotches, in waves that fit the square
  const W = Array.from({ length: 26 }, (_, i) => {
    const n = 1 + Math.floor(i / 3);
    return [
      Math.round((rnd() - 0.5) * 2 * n),
      Math.round((rnd() - 0.5) * 2 * n),
      rnd() * 6.28,
      1 / (1 + n * 0.55),
    ];
  });
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const i = y * S + x,
        ci = Math.floor((x * M) / S),
        cj = Math.floor((y * M) / S);
      let a = 1e9,
        b = 1e9;
      for (let dj = -1; dj <= 1; dj++)
        for (let di = -1; di <= 1; di++) {
          const k = ((cj + dj + M) % M) * M + ((ci + di + M) % M),
            q = Math.hypot(wrap(px[k] - x), wrap(py[k] - y));
          if (q < a) {
            b = a;
            a = q;
          } else if (q < b) b = q;
        }
      let n = 0;
      for (const [u, v, f, g] of W)
        n += Math.sin(((u * x + v * y) / S) * 6.2832 + f) * g;
      const at = (dx: number, dy: number) =>
          h[((y + dy + S) % S) * S + ((x + dx + S) % S)],
        q = (v: number) => Math.max(0, Math.min(255, v));
      out[i * 4] = q(128 + (at(1, 0) - at(-1, 0)) * 460);
      out[i * 4 + 1] = q(128 + (at(0, 1) - at(0, -1)) * 460);
      out[i * 4 + 2] = q((b - a) * 21);
      out[i * 4 + 3] = q(128 + n * 21 + (rnd() - 0.5) * 22);
    }
  const t = new T.DataTexture(out, S, S, T.RGBAFormat, T.UnsignedByteType);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}
let map: T.DataTexture | null = null;
const at = (p: N): N => texture((map ??= marks()), p);

export interface Clay {
  /** the raw colour */ raw: N;
  /** 0 raw to 1 fired */ fired: N;
  /** 0 a thin skin, 1 a pool */ thick?: N;
  /** how far the crackle has spread */ craze?: N;
  /** the glaze, thick and thin, and its cracks; the place's own if none is given */ deep?: N;
  thin?: N;
  crack?: N;
  /** 0 to 1: which of a place's glazes a slab has */ pick?: N;
  /** a line of the court: much paler, so that it stays a line */ pale?: N;
  /** takes the colours of an earlier year, while the last point has not come by */ old?: boolean;
  /** at the last point it takes one of all nine colours: which, 0 to 1 */ ninth?: N;
  /** the parts that take a glaze at all */ only?: N;
  /** seen from very far: its cracks must not fade */ far?: boolean;
  /** a floor: pools wander over many slabs */ broad?: boolean;
  /** lies flat: the marks go by where it is, moved by this; else they are wrapped round the shape */ flat?: N;
  size?: number;
  /** how deep the thumbs went */ dent?: number;
  /** the ring at the end reaches it */ ring?: boolean;
  /** how much of a mirror it is */ gloss?: number;
  /** light of its own, on top */ glow?: N;
}
/** which glaze a slab has: a pick between 0 and 1, by sides, or always the first */
const picked = (list: N[], s: N): N =>
  mix(
    list[0],
    mix(list[1], list[2], smoothstep(0.66, 0.67, s)),
    smoothstep(0.33, 0.34, s),
  );
/** dresses a material in clay */
export function dress(m: T.MeshStandardNodeMaterial, o: Clay) {
  const k = o.size ?? 0.4,
    g: N = normalGeometry,
    up: N = o.flat
      ? smoothstep(0.4, 0.8, normalWorldGeometry.y)
      : smoothstep(0.35, 0.75, abs(g.y)),
    p: N = o.flat ? positionWorld : positionGeometry,
    off: N = o.flat ?? vec2(0, 0),
    a: N = p.xz.mul(k).add(off),
    b: N = vec2(p.x.add(p.z), p.y).mul(k).add(off),
    // one look at the marks, from above or from the side: whichever way the face lies
    s: N = mix(at(b), at(a), up),
    fine: N = mix(at(b.mul(2.3)), at(a.mul(2.3)), up),
    slope: N = s.xy.sub(0.502).mul(2),
    side: N = normalWorldGeometry,
    push: N = mix(
      vec3(slope.x.mul(abs(side.z)), slope.y, slope.x.mul(abs(side.x))),
      vec3(slope.x, 0, slope.y),
      up,
    ),
    far: N = length(positionWorld.sub(cameraPosition)),
    // the ring of the last point, if it has been here
    run: N = o.ring
      ? K.ring.sub(length(positionWorld.xz.sub(K.from.xz)))
      : float(-9),
    ringed: N = smoothstep(0.2, 2.4, run),
    amount: N = max(o.fired, ringed).mul(o.only ?? 1),
    // a glaze does not stop at a ruler: it creeps in over the marks
    f: N = smoothstep(
      0.0,
      0.22,
      amount.mul(1.22).sub(s.w.mul(0.55).add(fine.w.mul(0.45))),
    ).toVar(),
    normal: N = side
      .add(
        push
          .mul(-(o.dent ?? 0.55))
          .mul(mix(float(1), float(o.flat ? 0.16 : 0.34), f)),
      )
      .normalize()
      .toVar();
  m.normalNode = normal.transformDirection(cameraViewMatrix);
  const pick: N = select(
      K.way.lessThan(0.5),
      float(0),
      select(
        K.way.lessThan(1.5),
        smoothstep(-0.02, 0.02, positionWorld.x).mul(0.5),
        o.pick ?? float(0),
      ),
    ),
    was: N = o.old ? K.old.mul(float(1).sub(ringed)) : float(0),
    white: N = vec3(0.86, 0.9, 0.96),
    pale: N = (o.pale ?? float(0)).mul(0.76),
    nine: N = o.ninth
      ? ALL.element(int((o.ninth as N).mul(8.99))).toVar()
      : float(0),
    all: N = o.ninth ? ringed.mul(K.feast) : float(0),
    deep: N = mix(
      mix(
        mix(o.deep ?? picked(K.deep, pick), K.oDeep, was),
        nine.mul(0.8),
        all,
      ),
      white,
      pale,
    ),
    thin: N = mix(
      mix(
        mix(o.thin ?? picked(K.thin, pick), K.oThin, was),
        nine.mul(0.8).add(0.24),
        all,
      ),
      white,
      pale,
    ),
    crack: N = o.crack ?? picked(K.crack, pick),
    pool: N = smoothstep(
      0.12,
      0.88,
      (o.thick ?? float(0.55))
        .add(s.w.sub(0.5).mul(0.75))
        .add(
          o.broad
            ? at(positionWorld.xz.mul(0.055)).w.sub(0.5).mul(1.1)
            : float(0),
        ),
    ),
    // each patch of crackle comes in its own time, coarse first, then fine
    craze: N = max(o.craze ?? float(1), smoothstep(4, 26, run)),
    near: N = o.far ? float(1) : smoothstep(46, 14, far),
    line: N = max(
      smoothstep(0.17, 0.03, s.z).mul(
        smoothstep(0, 0.18, craze.sub(fine.w.mul(0.6))),
      ),
      smoothstep(0.2, 0.03, fine.z)
        .mul(0.55)
        .mul(smoothstep(0, 0.2, craze.sub(s.w.mul(0.5)).sub(0.45))),
    ).mul(near),
    // filled cracks are few and wide, and run on from slab to slab
    vein: N = o.flat ? K.vein.mul(float(1).sub(all)).mul(up) : float(0),
    filled: N = o.flat
      ? smoothstep(0.26, 0.1, at(positionWorld.xz.mul(0.105)).z)
          .mul(smoothstep(0.02, 0.3, craze.sub(s.w.mul(0.5))))
          .mul(vein)
      : float(0),
    // oil: round silver beads, big and small, here and there
    cell: N = positionWorld.xz.mul(2.1),
    co: N = floor(cell),
    toss: N = fract(
      sin(
        vec3(
          co.x.mul(127.1).add(co.y.mul(311.7)),
          co.x.mul(269.5).add(co.y.mul(183.3)),
          co.x.mul(419.2).add(co.y.mul(371.9)),
        ),
      ).mul(43758.5),
    ),
    // many specks and a few big drops
    bead: N = length(fract(cell).sub(toss.xy.mul(0.36).add(0.32))).div(
      toss.z.mul(toss.z).mul(0.25).add(0.05),
    ),
    oil: N = o.flat
      ? smoothstep(1, 0.8, bead)
          .mul(smoothstep(1.1, 0.2, bead).mul(0.5).add(0.5))
          .mul(K.oil)
          .mul(float(1).sub(all))
          .mul(float(1).sub(pale))
          .mul(smoothstep(0.1, 0.5, craze))
          .mul(up)
      : float(0),
    glaze: N = mix(
      mix(
        mix(
          mix(thin, deep, pool),
          crack,
          line.mul(0.72).mul(float(1).sub(vein)),
        ),
        crack,
        filled,
      ),
      vec3(0.62, 0.7, 0.88),
      oil.mul(0.85),
    ),
    // dust lies in the raw clay's marks, and a thumb leaves it a little darker
    dust: N = fine.w
      .sub(0.5)
      .mul(0.3)
      .add(s.w.sub(0.5).mul(0.17))
      .add(slope.y.mul(0.08))
      .add(1);
  // by daylight, at the very end, a white floor would burn out
  m.colorNode = mix(
    o.raw.mul(dust),
    o.flat ? glaze.mul(float(1).sub(K.gold.mul(0.5))) : glaze,
    f,
  );
  const shine = o.gloss ?? 1;
  // on a floor the big light would burn a white hole into it: there the mirror below does the shining
  m.roughnessNode = mix(
    float(0.95),
    o.flat ? K.oil.mul(0.3).add(0.55) : float(0.42 - 0.2 * shine),
    f,
  );
  // ---- the mirror ----
  const view: N = positionWorld.sub(cameraPosition).normalize(),
    R: N = reflect(view, normal),
    nv: N = max(dot(view.negate(), normal), 0),
    fr: N = pow(float(1).sub(nv), 3).mul(0.8).add(0.085),
    to: N = K.at.sub(positionWorld),
    along: N = max(dot(to, R), 0),
    miss: N = length(to.sub(R.mul(along))).div(K.r),
    ball: N = smoothstep(1.25, 0.75, miss)
      .add(pow(max(float(1).sub(miss.div(5)), 0), 3).mul(0.35))
      .mul(smoothstep(0, 0.5, along)),
    sky: N = mix(K.low, K.high, smoothstep(0, 0.75, R.y)).add(
      K.high.mul(smoothstep(0.93, 0.985, dot(R, K.sun))).mul(o.flat ? 1 : 2.2),
    ),
    mirror: N = sky
      .mul(fr)
      .add(K.light.mul(ball).mul(fr.mul(1.5).add(0.12)))
      .mul(f)
      .mul(shine);
  let glow: N = mirror;
  if (o.ring) {
    const edge: N = smoothstep(-0.2, 0.5, run).mul(smoothstep(5.5, 0.6, run));
    glow = glow.add(vec3(1.5, 0.42, 0.06).mul(edge).mul(edge));
  }
  if (o.glow) glow = glow.add(o.glow);
  m.emissiveNode = glow;
  return { fired: f, slope, blot: s.w, line, near };
}
