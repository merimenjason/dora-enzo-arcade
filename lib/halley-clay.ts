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
  varying,
} from 'three/tsl';
import { FIRE } from './halley-fire.js';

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
  { way: 'one', of: [['#17131a', '#a5401a', '#d0602c']] },
  // the Twins: half cobalt, half white
  {
    way: 'sides',
    of: [
      ['#12309c', '#6f92e6', '#060f3a'],
      ['#8393ae', '#c3cedf', '#3d4a66'],
    ],
  },
  // under the covered sun: near black, with silver spots of oil
  { way: 'one', oil: 1, of: [['#090c1c', '#2d3c6a', '#b4c4ea']] },
  // the Old Champion: honey, worn
  { way: 'one', of: [['#8f530f', '#e9bb5c', '#43220a']] },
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
  /** the same, for the slabs: only behind the title */ again: uniform(0),
  oDeep: col(),
  oThin: col(),
  vein: uniform(0),
  oil: uniform(0),
  /** the raw clay of this place: its houses, its slabs, its people, and whoever plays there */
  clay: col(),
  ground: col(),
  folk: col(),
  body: col(),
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
  K.again.value = 0;
  K.ring.value = -9;
  K.gold.value = 0;
}

/** for the title: one glaze over everything, and the one it covers; raw clay beneath if there is none */
export function layGlaze(g: Glaze, over: Glaze | null) {
  for (let i = 0; i < 3; i++) {
    K.deep[i].value.set(g[0]);
    K.thin[i].value.set(g[1]);
    K.crack[i].value.set(g[2]);
  }
  K.way.value = K.vein.value = K.oil.value = 0;
  K.oDeep.value.set((over ?? g)[0]);
  K.oThin.value.set((over ?? g)[1]);
  K.old.value = K.again.value = over ? 1 : 0;
}

/** one square of clay that repeats: the slope of the thumb marks (r, g), how far the next crack is (b), blotches and dust (a) */
const S = 512,
  out = new Uint8Array(S * S * 4);
/** drawn a little at a time: it stops wherever the page may want to do something else */
export function* marks() {
  if (map.version) return;
  const h = new Float32Array(S * S);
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
    yield;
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
  for (let y = 0; y < S; y++) {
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
    yield;
  }
  map.needsUpdate = true;
}
const map = new T.DataTexture(out, S, S, T.RGBAFormat, T.UnsignedByteType);
map.wrapS = map.wrapT = T.RepeatWrapping;
map.magFilter = T.LinearFilter;
map.minFilter = T.LinearMipmapLinearFilter;
map.generateMipmaps = true;
map.anisotropy = 8;
const at = (p: N): N => texture(map, p);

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
  /** takes the colours of an earlier year, while the last point has not come by: true, or how far */ old?: N;
  /** at the last point it takes one of all nine colours: which, 0 to 1 */ ninth?: N;
  /** the parts that take a glaze at all */ only?: N;
  /** seen from very far: its cracks must not fade */ far?: boolean;
  /** a floor: pools wander over many slabs */ broad?: boolean;
  /** lies flat: the marks go by where it is, moved by this; else they are wrapped round the shape */ flat?: N;
  size?: number;
  /** how deep the thumbs went */ dent?: number;
  /** the ring at the end reaches it */ ring?: boolean;
  /** which of the rings of a match has fired it; below zero none */ wave?: N;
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
/** which ring has fired piece number so-and-so */
export const waveOf = (id: N): N => {
  const n: N = id.add(0.5).toInt(),
    v: N = FIRE.of.element(n.div(int(4))),
    c: N = n.mod(int(4));
  return varying(
    select(
      c.equal(int(0)),
      v.x,
      select(c.equal(int(1)), v.y, select(c.equal(int(2)), v.z, v.w)),
    ),
  );
};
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
    // the rings of the match: the one that has fired this piece, and the newest, that only warms whatever it passes
    wv: N = o.wave
      ? (FIRE.ring.element(max(o.wave, 0).add(0.5).toInt()) as N).toVar()
      : float(0),
    gone: N = o.wave
      ? select(
          o.wave.lessThan(-0.5),
          float(-9),
          wv.z.sub(length(positionWorld.xz.sub(wv.xy))),
        ).toVar()
      : float(-9),
    waved: N = o.wave ? smoothstep(0.2, 2.4, gone) : float(0),
    amount: N = max(max(o.fired, waved), ringed).mul(o.only ?? 1),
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
    was: N = o.old
      ? (o.old === true ? K.old : o.old).mul(float(1).sub(max(ringed, waved)))
      : float(0),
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
    craze: N = max(
      o.craze ?? float(1),
      max(smoothstep(4, 26, run), smoothstep(4, 26, gone)),
    ),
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
  // on her white floor a white line would be lost: there it is filled with gold, like the cracks,
  // until the last ring sets out
  const marked: N = mix(
    glaze,
    vec3(0.62, 0.27, 0.035),
    smoothstep(0.5, 0.7, pale)
      .mul(vein)
      .mul(smoothstep(0, -1, K.ring)) as N,
  );
  // by daylight, at the very end, a white floor would burn out
  m.colorNode = mix(
    o.raw.mul(dust),
    o.flat ? marked.mul(float(1).sub(K.gold.mul(0.3))) : glaze,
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
  if (o.wave) {
    const L: N = FIRE.last,
      by: N = L.z.sub(length(positionWorld.xz.sub(L.xy))),
      band = (d: N, r: N): N =>
        smoothstep(-0.3, 0.5, d).mul(
          smoothstep(float(4.5).add(r.mul(0.2)), 0.5, d),
        ),
      mine: N = band(gone, wv.z).mul(wv.w),
      pass: N = band(by, L.z.mul(0.5)).mul(L.w).mul(0.3);
    glow = glow.add(
      mix(vec3(1.35, 0.3, 0.03), vec3(1.9, 1.05, 0.35), mine.mul(mine)).mul(
        max(mine, pass),
      ),
    );
  }
  if (o.glow) glow = glow.add(o.glow);
  m.emissiveNode = glow;
  return { fired: f, slope, blot: s.w, line, near };
}
