// Halley's Backhand: the bodies, in grey shapes. Each is a small rig: a root, a body that squashes and tips, and joints that
// its own `move` turns. A rig is told what is going on (Pose) and never touches the rules, so painting one later changes nothing.
import * as T from 'three/webgpu';
import {
  dot,
  normalView,
  positionViewDirection,
  pow,
  float,
  uniform,
  vec3,
  mix,
  materialColor,
  smoothstep,
} from 'three/tsl';
import { dress } from './halley-clay.js';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any; // a TSL node: the types of long node chains are not worth their weight here
export const clamp = (a: number, l: number, h: number) =>
    Math.max(l, Math.min(h, a)),
  lerp = (a: number, b: number, u: number) => a + (b - a) * u,
  TAU = Math.PI * 2;
const sphere = new T.SphereGeometry(1, 28, 20),
  cyl = (a: number, b: number, h: number, n = 12) =>
    new T.CylinderGeometry(a, b, h, n);

/** light along the edge of every body, brighter as the comet heats: whoever stands behind the glare still has an outline */
export const uRim = uniform(0.12),
  uLit = uniform(0),
  uChar = uniform(0);
const edge: N = pow(
  float(1).sub(dot(normalView, positionViewDirection).abs()),
  2.6,
);
export function skin(
  col: T.ColorRepresentation,
  o: {
    rough?: number;
    char?: boolean;
    lit?: boolean;
    /** glass and metal, not clay */ plain?: boolean;
  } = {},
) {
  const m = new T.MeshStandardNodeMaterial({
      color: col,
      roughness: o.rough ?? 0.75,
    }),
    c = m.color,
    base: N = vec3(c.r, c.g, c.b);
  let e: N = vec3(0.85, 0.94, 1.1).mul(edge).mul(uRim);
  if (o.plain) {
    m.emissiveNode = e;
    return m;
  }
  if (o.lit) e = e.add(base.mul(uLit));
  if (kiln) {
    // raw until the last blow; a habit he has borrowed shows as a wash of its owner's glaze
    const { fire, wash, washC } = kiln,
      g = glazeFor(c, kiln.ramp),
      own: N = vec3(g.r, g.g, g.b),
      d: N = mix(washC as N, own, smoothstep(0, 0.05, fire as N));
    m.userData.glaze = g;
    dress(m, {
      raw: materialColor,
      fired: (fire as N).max(wash),
      thick: float(0.5),
      craze: fire,
      deep: d,
      thin: d.mul(0.95).add(0.1),
      // Halley is mended with gold
      crack: kiln.gold ? vec3(0.95, 0.55, 0.1) : d.mul(0.3),
      size: 0.33,
      dent: 0.4,
      gloss: 0.8,
      glow: e,
    });
    return m;
  }
  // Dora and Enzo came out of the kiln long ago: porcelain and stoneware, thin at the edges, never cold
  e = e.add(base.mul(o.char ? 0.13 : 0.1));
  const { blot } = dress(m, {
    raw: base,
    fired: float(1),
    thick: float(0.5),
    craze: float(0),
    deep: base.mul(vec3(0.86, 0.86, 0.9)),
    thin: base.mul(1.04),
    size: 0.3,
    dent: 0.3,
    gloss: 0.45,
    glow: e,
  });
  if (o.char)
    m.colorNode = mix(
      m.colorNode as N,
      mix(vec3(0.05, 0.035, 0.03), vec3(0.03, 0.05, 0.08), blot),
      smoothstep(0, 0.3, (uChar as N).mul(1.3).sub(blot.mul(0.9))).mul(0.86),
    );
  return m;
}
/** what a rival is fired with */
interface Kiln {
  fire: { value: number };
  wash: { value: number };
  washC: { value: T.Color };
  ramp: [string, string, string];
  gold: boolean;
}
let kiln: Kiln | null = null;
/** each rival's own colours, from his darkest clay to his palest */
export const RAMPS: Record<string, [string, string, string]> = {
  gulp: ['#0f3a2f', '#3a9a76', '#d3ecc6'],
  stilts: ['#15361a', '#5b8f38', '#e3e8b6'],
  quarry: ['#17161c', '#7c3319', '#d99c70'],
  twins: ['#0d2678', '#3a63d6', '#eef3fb'],
  eclipse: ['#0d0f1c', '#3a3a66', '#c6d0e8'],
  champion: ['#452006', '#b06a18', '#f2d596'],
  tide: ['#083a50', '#1b8fac', '#f2dccb'],
  gulp2: ['#540e34', '#b0346a', '#f4d3a2'],
  halley: ['#8b97b4', '#e6ecf8', '#ffffff'],
};
function glazeFor(c: T.Color, [a, b, d]: [string, string, string]) {
  const g = c.clone().convertLinearToSRGB(),
    l = g.r * 0.3 + g.g * 0.59 + g.b * 0.11,
    q = new T.Color(l < 0.57 ? a : b),
    u = l < 0.57 ? (l - 0.3) / 0.27 : (l - 0.57) / 0.27;
  return q.lerp(new T.Color(l < 0.57 ? b : d), clamp(u, 0, 1));
}
function part(
  g: T.BufferGeometry,
  m: T.Material,
  p: T.Object3D,
  x = 0,
  y = 0,
  z = 0,
  sx = 1,
  sy = sx,
  sz = sx,
) {
  const q = new T.Mesh(g, m);
  q.position.set(x, y, z);
  q.scale.set(sx, sy, sz);
  q.castShadow = true;
  p.add(q);
  return q;
}
const joint = (p: T.Object3D, x: number, y: number, z: number) => {
  const g = new T.Group();
  g.position.set(x, y, z);
  p.add(g);
  return g;
};
const ink = () => skin('#08090c', { rough: 0.12, plain: true }),
  white = () => skin('#e9edf4', { rough: 0.25, plain: true });

export interface Eye {
  e: T.Group;
  q: T.Mesh;
  lid: T.Mesh;
  r: number;
}
function eye(
  p: T.Object3D,
  m: T.Material,
  x: number,
  y: number,
  z: number,
  r: number,
  turn = 0,
): Eye {
  const e = joint(p, x, y, z);
  e.rotation.y = turn;
  part(sphere, white(), e, 0, 0, 0, r);
  const q = part(sphere, ink(), e, 0, 0, r * 0.62, r * 0.55, r * 0.55, r * 0.5),
    lid = part(
      sphere,
      m,
      e,
      0,
      r * 0.12,
      -r * 0.06,
      r * 1.08,
      r * 1.02,
      r * 1.04,
    );
  lid.castShadow = false;
  return { e, q, lid, r };
}

// ---- Dora and Enzo ----
export interface Chin {
  root: T.Group;
  body: T.Group;
  ears: T.Group[];
  feet: T.Group[];
  hands: T.Group[];
  tail: T.Group;
  eyes: T.Mesh[];
  lids: T.Mesh[];
  bat: T.Group;
  blade: T.Group;
  springs: T.Object3D[];
  glow: { value: number };
  pan: T.Object3D[];
}
export function chin(
  fur: string,
  belly: string,
  eyes: string,
  burn: boolean,
): Chin {
  const root = new T.Group(),
    body = joint(root, 0, 0, 0),
    f = skin(fur, { char: burn }),
    l = skin(belly, { char: burn }),
    pink = skin('#d2aba6', { char: burn }),
    dark = skin(new T.Color(fur).multiplyScalar(0.62), { char: burn }),
    iris = skin(eyes, { rough: 0.1, plain: true }),
    bright = skin('#ffffff', { plain: true });
  root.rotation.order = 'YXZ';
  part(sphere, f, body, 0, 1, 0, 1, 0.98, 1);
  part(sphere, l, body, 0, 0.86, 0.32, 0.74, 0.7, 0.74);
  part(sphere, f, body, 0, 1.38, 0.34, 0.78, 0.66, 0.72);
  const ears = [-1, 1].map((s) => {
      const e = joint(body, s * 0.52, 1.78, 0.05);
      part(sphere, f, e, 0, 0.42, 0, 0.44, 0.58, 0.14);
      part(sphere, pink, e, 0, 0.4, 0.08, 0.3, 0.42, 0.1);
      e.rotation.z = -s * 0.32;
      return e;
    }),
    eyeM: T.Mesh[] = [],
    lids: T.Mesh[] = [];
  for (const s of [-1, 1]) {
    eyeM.push(part(sphere, iris, body, s * 0.36, 1.46, 0.95, 0.15, 0.18, 0.1));
    part(sphere, bright, body, s * 0.36 - 0.04, 1.53, 1.04, 0.045);
    lids.push(part(sphere, f, body, s * 0.36, 1.5, 0.94, 0.02));
    part(sphere, l, body, s * 0.2, 1.2, 0.92, 0.2, 0.16, 0.16);
  }
  part(sphere, pink, body, 0, 1.31, 1.08, 0.09, 0.07, 0.06);
  const feet = [-1, 1].map((s) => {
      const j = joint(root, s * 0.42, 0.14, 0.15);
      part(sphere, f, j, 0, 0, 0, 0.28, 0.17, 0.44);
      return j;
    }),
    hands = [-1, 1].map((s) => {
      const j = joint(body, s * 0.78, 0.98, 0.42);
      part(sphere, f, j, 0, -0.08, 0.1, 0.2, 0.24, 0.24);
      return j;
    });
  const tail = joint(body, 0, 0.62, -0.9);
  part(sphere, dark, tail, 0, 0.3, -0.22, 0.3, 0.6, 0.3);
  part(sphere, dark, tail, 0, 0.74, -0.34, 0.24, 0.4, 0.24);
  const glow = uniform(0),
    metal = skin('#dfe4ec', { rough: 0.35, plain: true });
  metal.emissiveNode = vec3(1, 0.26, 0.03).mul(glow);
  const bat = joint(body, 0, 0.95, 0),
    blade = joint(bat, 0, 0, 1.75);
  part(cyl(0.72, 0.72, 0.14, 28), metal, blade);
  part(cyl(0.78, 0.78, 0.08, 28), skin('#555c69', { plain: true }), blade);
  part(
    cyl(0.09, 0.09, 1.0, 8).rotateX(Math.PI / 2),
    skin('#3b3f49', { plain: true }),
    bat,
    0,
    0,
    0.8,
  );
  blade.rotation.x = Math.PI / 2;
  const springs = feet.map((j) => {
    const q = joint(j, 0, 0, 0);
    part(
      sphere,
      skin('#e8edf6', { rough: 0.3, plain: true }),
      q,
      0,
      0.06,
      0,
      0.4,
      0.3,
      0.56,
    );
    part(
      new T.TorusGeometry(0.24, 0.07, 6, 14).rotateX(Math.PI / 2),
      skin('#5a616e', { plain: true }),
      q,
      0,
      -0.1,
      -0.05,
    );
    q.visible = false;
    return q;
  });
  return {
    root,
    body,
    ears,
    feet,
    hands,
    tail,
    eyes: eyeM,
    lids,
    bat,
    blade,
    springs,
    glow,
    pan: [],
  };
}

// ---- the other side of the net ----
export interface Pose {
  t: number;
  dt: number;
  /** 0 to 1 */ run: number;
  foot: number;
  vx: number;
  vz: number;
  /** each 0 to 1, already eased */ puff: number;
  flop: number;
  strain: number;
  hit: number;
  scared: number;
  daze: number;
  tangle: number;
  topple: number;
  dazzle: number;
  wrap: number;
  wind: number;
  split: number;
  lifted: number;
  happy: number;
  sad: number;
  thrown: number;
  /** -1 to 1 */ lean: number;
  guess: number;
  lx: number;
  ly: number;
  face: number;
  orbit: number;
  bat: number;
}
export interface Rig {
  root: T.Group;
  body: T.Group;
  eyes: Eye[];
  /** size, height of the top of the head, where the body's own zero sits */ k: number;
  tall: number;
  mid: number;
  hop: number;
  move(p: Pose): void;
}
const G = { skin: '#8a93a1', pale: '#ccd3dd', dark: '#4b525e' };
function base(mid = 0) {
  const root = new T.Group(),
    body = joint(root, 0, mid, 0);
  root.rotation.order = 'YXZ';
  return { root, body };
}
/** arms thrown up, legs kicking: what every body does when it is in trouble */
const flail = (p: Pose) => Math.max(p.thrown, p.flop * 0.8, p.strain);

function toad(lean = false): Rig {
  const { root, body } = base(),
    a = skin(lean ? '#7b8696' : G.skin, { lit: true }),
    b = skin(G.pale, { lit: true }),
    d = skin(G.dark, { lit: true }),
    w = lean ? 0.8 : 1;
  part(
    sphere,
    a,
    body,
    0,
    0.95 * (lean ? 1.12 : 1),
    0,
    1.3 * w,
    1.0 * (lean ? 1.15 : 1),
    1.15 * w,
  );
  const belly = part(sphere, b, body, 0, 0.8, 0.32, 1.08 * w, 0.86, 0.98 * w),
    top = lean ? 0.35 : 0;
  part(
    sphere,
    a,
    body,
    0,
    1.55 + top,
    0.25,
    1.02 * (lean ? 0.9 : 1),
    0.55,
    0.85,
  );
  part(
    sphere,
    d,
    body,
    0,
    1.42 + top,
    0.62,
    0.86 * (lean ? 0.9 : 1),
    0.07,
    0.55,
  );
  const sac = part(
      sphere,
      skin('#eef2f8', { rough: 0.3 }),
      body,
      0,
      1.12 + top,
      0.75,
      0.2,
    ),
    eyes = [-1, 1].map((s) => eye(body, a, s * 0.58, 1.98 + top, 0.35, 0.34));
  for (let i = 0; i < 9; i++)
    part(
      sphere,
      d,
      body,
      Math.sin(i * 2.4) * 0.8,
      1.4 + ((i * 37) % 10) * 0.03,
      -0.7 - ((i * 13) % 10) * 0.02,
      0.1 + ((i * 7) % 8) * 0.01,
    );
  if (lean) {
    const q = part(
      new T.TorusGeometry(0.86, 0.09, 8, 28).rotateX(Math.PI / 2),
      skin('#f2f5fa'),
      body,
      0,
      2.02,
      0.2,
    );
    q.scale.set(1, 1, 0.86);
  }
  const arms = [-1, 1].map((s) => {
      const j = joint(body, s * 1.12 * w, 1.05 + top, 0.25);
      part(sphere, a, j, s * 0.22, -0.28, 0.1, 0.22, 0.5, 0.24);
      part(sphere, d, j, s * 0.36, -0.68, 0.2, 0.3, 0.13, 0.32);
      return j;
    }),
    feet = [-1, 1].map((s) => {
      const j = joint(root, s * 0.95 * w, 0, 0);
      part(sphere, a, j, 0, 0.42, -0.2, 0.42, 0.5, 0.66);
      part(sphere, d, j, s * 0.1, 0.1, 0.45, 0.42, 0.12, 0.6);
      return j;
    });
  return {
    root,
    body,
    eyes,
    k: 1.05,
    tall: 2.4 + top,
    mid: 0,
    hop: 0.5,
    move(p) {
      const f = flail(p),
        s2 = 0.1 + p.puff * 1.25 + Math.sin(p.t * 3) * 0.03;
      belly.scale.z = 0.98 * w * (1 + p.puff * 0.3 - p.hit * 0.3);
      belly.scale.x = 1.08 * w * (1 + p.puff * 0.18);
      sac.scale.set(0.5 * s2 + 0.12, 0.42 * s2 + 0.1, 0.45 * s2 + 0.1);
      arms.forEach((q, i) => {
        const s = i ? 1 : -1;
        q.rotation.z =
          s *
          (0.15 +
            p.run * 0.35 +
            p.puff * 0.7 +
            f * (1.6 + Math.sin(p.t * 21 + i) * 0.45) +
            p.happy * (2.2 + Math.sin(p.t * 9 + i) * 0.3) +
            p.strain * 0.9);
        q.rotation.x = Math.sin(p.foot + i * 3) * 0.5 * p.run - p.hit * 0.9;
      });
      feet.forEach((q, i) => {
        q.rotation.x = p.thrown
          ? Math.sin(p.t * 17 + i * 2) * 1.2
          : p.flop > 0.3
            ? 0.9 + Math.sin(p.t * 13 + i * 3) * 0.3
            : -0.4 * p.run * Math.sin(p.foot * 2);
        q.position.z = -0.7 * p.flop;
      });
    },
  };
}
function heron(): Rig {
  const { root, body } = base(1.55),
    a = skin('#98a2b3', { lit: true }),
    b = skin('#dde3ed', { lit: true }),
    d = skin('#474e5c', { lit: true });
  part(sphere, b, body, 0, 0.1, 0, 0.62, 0.52, 0.85);
  part(sphere, a, body, 0, 0.22, -0.18, 0.66, 0.46, 0.92);
  part(sphere, d, body, 0, 0.15, -1.0, 0.3, 0.16, 0.5);
  const neck = joint(body, 0, 0.4, 0.55),
    head = joint(neck, 0, 1.05, 0.15);
  part(cyl(0.13, 0.22, 1.0, 10), b, neck, 0, 0.45, 0.1);
  part(sphere, b, head, 0, 0, 0, 0.36, 0.32, 0.4);
  part(cyl(0.02, 0.2, 1.15, 8).rotateX(Math.PI / 2), d, head, 0, -0.05, 0.75);
  const crest = [0, 1, 2].map((i) => {
      const c = joint(head, 0, 0.2 + i * 0.05, -0.3);
      part(cyl(0.01, 0.06, 0.8, 6), d, c, 0, 0.35, 0);
      c.rotation.x = -1.7 - i * 0.25;
      return c;
    }),
    eyes = [-1, 1].map((s) => eye(head, b, s * 0.27, 0.12, 0.2, 0.19, s * 0.3));
  const arms = [-1, 1].map((s) => {
      const j = joint(body, s * 0.55, 0.3, 0);
      part(sphere, a, j, s * 0.12, -0.25, -0.2, 0.12, 0.42, 0.8);
      return j;
    }),
    feet = [-1, 1].map((s) => {
      const j = joint(root, s * 0.26, 1.45, 0);
      part(cyl(0.05, 0.05, 1.4, 6), d, j, 0, -0.7, 0);
      part(sphere, d, j, 0, -0.7, 0, 0.1);
      part(sphere, d, j, 0, -1.4, 0.15, 0.24, 0.05, 0.34);
      return j;
    });
  return {
    root,
    body,
    eyes,
    k: 1,
    tall: 3.3,
    mid: 1.55,
    hop: 0.14,
    move(p) {
      const f = flail(p);
      neck.rotation.x =
        p.hit * 0.9 - 0.12 - p.flop * 0.7 + p.run * 0.25 + p.sad * 0.8;
      neck.rotation.z = p.face * -0.6 - p.guess * 0.35;
      crest.forEach((c, i) => {
        c.rotation.x = -1.7 - i * 0.25 + (p.scared + p.puff) * 0.9;
      });
      arms.forEach((q, i) => {
        const s = i ? 1 : -1;
        q.rotation.z =
          s *
          (0.1 +
            p.run * 0.3 +
            f * (1.5 + Math.sin(p.t * 24 + i) * 0.5) +
            p.tangle * 1.3 +
            p.happy * (1.6 + Math.sin(p.t * 12) * 0.5));
      });
      feet.forEach((q, i) => {
        const s = i ? 1 : -1;
        q.rotation.x = p.thrown
          ? Math.sin(p.t * 17 + i * 2) * 1.2
          : p.flop > 0.3
            ? 1.3
            : Math.sin(p.foot + i * Math.PI) * 0.85 * p.run -
              (i ? p.lifted * 1.6 : 0);
        q.rotation.z = p.tangle * s * -0.55;
        q.position.y = 1.45 - p.flop * 1.0;
      });
    },
  };
}
function armadillo(): Rig {
  const { root, body } = base(),
    a = skin('#7d828b', { rough: 0.95, lit: true }),
    b = skin('#a9afb9', { rough: 0.95, lit: true }),
    d = skin('#565b65', { rough: 0.95, lit: true }),
    rock = new T.DodecahedronGeometry(1, 1);
  part(rock, b, body, 0, 1.05, 0.25, 1.15, 1.0, 1.0);
  const plates = [0, 1, 2, 3, 4].map((i) => {
      const j = joint(body, 0, 1.05, 0),
        u = -0.9 + i * 0.5;
      part(
        new T.TorusGeometry(
          1.22 - Math.abs(i - 2) * 0.1,
          0.24,
          6,
          14,
          Math.PI * 1.15,
        ).rotateZ(-0.24),
        i % 2 ? a : d,
        j,
        0,
        0.05,
        -0.15,
      );
      j.rotation.x = -u * 0.75 - 0.35;
      return j;
    }),
    head = joint(body, 0, 1.35, 1.0);
  part(rock, a, head, 0, 0, 0.1, 0.5, 0.42, 0.6);
  part(rock, d, head, 0, -0.08, 0.62, 0.2, 0.17, 0.3);
  for (const s of [-1, 1])
    part(sphere, a, head, s * 0.36, 0.42, -0.1, 0.13, 0.36, 0.1);
  const eyes = [-1, 1].map((s) =>
    eye(head, a, s * 0.3, 0.16, 0.42, 0.15, s * 0.3),
  );
  const arms = [-1, 1].map((s) => {
      const j = joint(body, s * 1.1, 1.05, 0.45);
      part(rock, a, j, s * 0.12, -0.3, 0.15, 0.3, 0.45, 0.32);
      part(rock, d, j, s * 0.14, -0.68, 0.3, 0.3, 0.2, 0.34);
      return j;
    }),
    feet = [-1, 1].map((s) => {
      const j = joint(root, s * 0.62, 0.2, 0.1);
      part(rock, d, j, 0, 0, 0, 0.42, 0.26, 0.56);
      return j;
    });
  return {
    root,
    body,
    eyes,
    k: 1.12,
    tall: 2.5,
    mid: 0,
    hop: 0.06,
    move(p) {
      const f = flail(p);
      plates.forEach((j, i) => {
        j.rotation.x =
          -(-0.9 + i * 0.5) * (0.75 + p.flop * 0.35 + p.thrown * 0.3) - 0.35;
      });
      head.position.z = 1.0 - p.flop * 0.7 + p.hit * 0.2;
      head.rotation.x = p.hit * 0.5 + p.sad * 0.5 - p.scared * 0.3;
      head.rotation.y = p.lx * 0.5;
      arms.forEach((q, i) => {
        const s = i ? 1 : -1;
        q.rotation.z = s * (0.05 + f * 1.8 + p.happy * 1.9);
        q.rotation.x =
          Math.sin(p.foot + i * Math.PI) * 0.5 * p.run - p.hit * 1.3;
      });
      feet.forEach((q, i) => {
        const c = p.foot + i * Math.PI;
        q.position.set(
          (i ? 1 : -1) * 0.62,
          0.2 + Math.max(0, Math.sin(c)) * 0.45 * p.run,
          0.1 + Math.cos(c) * 0.45 * p.run,
        );
        q.rotation.x = p.thrown * Math.sin(p.t * 15 + i * 2);
      });
    },
  };
}
function twins(): Rig {
  const { root, body } = base(),
    d = skin('#434a56', { lit: true }),
    wood = skin('#b7bec9', { lit: true }),
    eyes: Eye[] = [];
  const mice = [-1, 1].map((s) => {
    const a = skin(s < 0 ? '#9aa2ae' : '#6f7783', { lit: true }),
      b = skin('#d9dfe8', { lit: true }),
      j = joint(body, s * 2.5, 0, 0),
      m = joint(j, 0, 0, 0);
    part(sphere, a, m, 0, 0.72, 0, 0.72, 0.72, 0.66);
    part(sphere, b, m, 0, 0.62, 0.26, 0.5, 0.5, 0.46);
    part(sphere, a, m, 0, 1.4, 0.12, 0.56, 0.5, 0.5);
    for (const q of [-1, 1]) {
      part(sphere, a, m, q * 0.42, 1.86, 0, 0.26, 0.28, 0.1);
      eyes.push(eye(m, a, q * 0.24, 1.5, 0.5, 0.17));
    }
    part(sphere, d, m, 0, 1.32, 0.62, 0.07);
    const tail = joint(m, 0, 0.4, -0.6);
    part(sphere, a, tail, 0, 0.35, -0.2, 0.16, 0.6, 0.16);
    const feet = [-1, 1].map((q) =>
      part(sphere, d, j, q * 0.3, 0.1, 0.12, 0.22, 0.12, 0.36),
    );
    return { j, m, tail, feet, s };
  });
  const bar = joint(body, 0, 1.1, 0.75),
    half = [-1, 1].map((s) => {
      const j = joint(bar, s * 1.25, 0, 0);
      part(cyl(0.07, 0.07, 2.5, 8).rotateZ(Math.PI / 2), wood, j);
      for (let i = 0; i < 4; i++)
        part(cyl(0.03, 0.03, 0.8, 5), wood, j, -0.95 + i * 0.6, 0, 0);
      for (const y of [-0.4, 0.4])
        part(cyl(0.05, 0.05, 2.5, 6).rotateZ(Math.PI / 2), wood, j, 0, y, 0);
      return j;
    });
  return {
    root,
    body,
    eyes,
    k: 1,
    tall: 2.3,
    mid: 0,
    hop: 0.1,
    move(p) {
      const f = flail(p),
        gap = p.split * 0.95;
      mice.forEach(({ j, m, tail, feet, s }, i) => {
        const pull = gap * s * 0.5;
        j.position.x = s * 2.5 + pull;
        m.rotation.z =
          -s * p.split * 0.4 -
          p.vx * 0.03 +
          Math.sin(p.t * 19 + i * 2) * f * 0.35;
        m.rotation.y = -s * p.split * 1.1;
        m.position.y =
          Math.abs(Math.sin(p.foot + i * 1.3)) * 0.22 * p.run +
          p.happy * Math.abs(Math.sin(p.t * 9 + i)) * 0.5 +
          p.split * Math.abs(Math.sin(p.t * 16 + i * 1.6)) * 0.16;
        tail.rotation.x = -0.3 - f + Math.sin(p.t * 4 + i) * 0.15;
        feet.forEach((q, k) => {
          const c = p.foot * 1.5 + k * Math.PI + i;
          q.position.z = 0.12 + Math.cos(c) * 0.3 * p.run;
          q.position.y = 0.1 + Math.max(0, Math.sin(c)) * 0.2 * p.run;
        });
      });
      half.forEach((j, i) => {
        const s = i ? 1 : -1;
        j.position.x = s * (1.25 + gap * 0.5);
        j.rotation.z = s * (p.split * 0.3 + f * 0.5);
        j.rotation.y = -s * p.split * 0.35;
      });
      bar.position.y = 1.1 + p.strain * 0.6 + p.hit * 0.15;
      bar.position.z = 0.75 + p.hit * 0.45;
      bar.rotation.x = -p.hit * 0.5;
    },
  };
}
function moth(): Rig {
  const { root, body } = base(1.4),
    a = skin('#8d94a6', { lit: true }),
    b = skin('#c9cfe0', { lit: true }),
    d = skin('#3a3f4d', { lit: true });
  part(cyl(0.34, 0.12, 1.3, 14), a, body, 0, -0.45, 0);
  part(sphere, b, body, 0, 0.3, 0, 0.55, 0.5, 0.5);
  const head = joint(body, 0, 0.9, 0.05);
  part(sphere, a, head, 0, 0, 0, 0.42, 0.4, 0.4);
  const eyes = [-1, 1].map((s) => eye(head, a, s * 0.2, 0.04, 0.3, 0.17)),
    feel = [-1, 1].map((s) => {
      const j = joint(head, s * 0.16, 0.34, 0);
      for (let i = 0; i < 5; i++)
        part(
          sphere,
          b,
          j,
          s * i * 0.09,
          i * 0.17,
          -i * 0.03,
          0.05 + (4 - i) * 0.02,
          0.12,
          0.05,
        );
      return j;
    });
  const wings = [-1, 1].map((s) => {
    const j = joint(body, s * 0.35, 0.35, -0.15);
    part(sphere, a, j, s * 1.05, 0.45, 0, 1.15, 0.85, 0.06);
    part(sphere, a, j, s * 0.75, -0.65, -0.04, 0.8, 0.8, 0.06);
    part(sphere, d, j, s * 1.25, 0.5, 0.04, 0.42, 0.42, 0.05);
    part(sphere, b, j, s * 1.25, 0.5, 0.07, 0.2, 0.2, 0.05);
    part(sphere, d, j, s * 0.8, -0.7, 0.02, 0.28, 0.28, 0.05);
    return j;
  });
  return {
    root,
    body,
    eyes,
    k: 1.05,
    tall: 3.2,
    mid: 1.4,
    hop: 0,
    move(p) {
      const f = flail(p),
        beat = Math.sin(p.t * (7 + p.run * 9 + f * 14));
      body.position.y += 0.12 * Math.sin(p.t * 3.1) + p.happy * 0.4;
      wings.forEach((j, i) => {
        const s = i ? 1 : -1;
        j.rotation.y =
          -s * (0.25 + beat * (0.35 + f * 0.4)) * (1 - p.wrap) -
          s * p.wrap * 1.75 +
          s * p.hit * 0.9;
        j.rotation.z =
          s * (0.12 + p.dazzle * 0.7 + f * 0.4) - s * p.wrap * 0.35;
      });
      feel.forEach((j, i) => {
        j.rotation.z =
          (i ? -1 : 1) * (0.15 + Math.sin(p.t * 5 + i) * 0.1 + p.scared * 0.5);
        j.rotation.x = -p.run * 0.5 - f * 0.5;
      });
      head.rotation.x = p.dazzle * 0.7 + p.sad * 0.5;
    },
  };
}
function tortoise(): Rig {
  const { root, body } = base(),
    a = skin('#8b9389', { lit: true }),
    b = skin('#c2c8c4', { lit: true }),
    d = skin('#5a6260', { rough: 0.6, lit: true });
  part(sphere, d, body, 0, 1.15, -0.25, 1.3, 1.2, 0.95);
  part(sphere, b, body, 0, 1.05, 0.2, 1.0, 1.0, 0.62);
  for (let i = 0; i < 7; i++) {
    const u = (i / 6 - 0.5) * 2.4;
    part(
      new T.CylinderGeometry(0.24, 0.34, 0.16, 6),
      a,
      body,
      Math.sin(u) * 1.15,
      1.2 + Math.cos(u) * 0.95,
      -0.55,
    ).rotation.z = -u;
  }
  const neck = joint(body, 0, 1.85, 0.3);
  part(cyl(0.2, 0.26, 0.6, 10), a, neck, 0, 0.2, 0.05);
  const head = joint(neck, 0, 0.6, 0.15);
  part(sphere, a, head, 0, 0, 0, 0.42, 0.36, 0.46);
  part(sphere, b, head, 0, -0.24, 0.3, 0.26, 0.3, 0.16);
  for (const s of [-1, 1])
    part(sphere, b, head, s * 0.24, 0.27, 0.34, 0.2, 0.07, 0.1);
  const eyes = [-1, 1].map((s) => eye(head, a, s * 0.22, 0.1, 0.32, 0.15));
  const arms = [-1, 1].map((s) => {
      const j = joint(body, s * 1.1, 1.3, 0.3);
      part(sphere, a, j, s * 0.2, -0.25, 0.1, 0.2, 0.42, 0.22);
      return j;
    }),
    rk = joint(arms[1], 0.35, -0.5, 0.35);
  part(cyl(0.06, 0.07, 0.8, 8), d, rk, 0, 0.3, 0);
  part(new T.TorusGeometry(0.42, 0.07, 8, 22), skin('#aeb4bd'), rk, 0, 1.05, 0);
  part(sphere, b, rk, 0, 1.05, 0, 0.4, 0.4, 0.02);
  const feet = [-1, 1].map((s) => {
    const j = joint(root, s * 0.6, 0.18, 0.15);
    part(sphere, a, j, 0, 0, 0, 0.36, 0.2, 0.46);
    return j;
  });
  return {
    root,
    body,
    eyes,
    k: 1.05,
    tall: 3.0,
    mid: 0,
    hop: 0.05,
    move(p) {
      const f = flail(p),
        tuck = Math.max(p.topple, p.thrown);
      neck.position.y = 1.85 - tuck * 0.7 - p.strain * 0.4;
      neck.rotation.z = -p.lean * 0.35;
      head.rotation.z = p.lean * 0.3;
      head.rotation.x = p.sad * 0.5;
      arms.forEach((q, i) => {
        const s = i ? 1 : -1;
        q.rotation.z =
          s *
            (0.15 +
              f * 1.4 +
              p.topple * (1.2 + Math.sin(p.t * 14 + i * 2) * 0.5) +
              p.happy * 2) -
          p.lean * 0.5;
        q.rotation.x =
          -(i ? p.hit * 1.8 : p.hit * 0.4) +
          Math.sin(p.foot + i * Math.PI) * 0.4 * p.run;
      });
      feet.forEach((q, i) => {
        const c = p.foot * 1.2 + i * Math.PI;
        q.position.set(
          (i ? 1 : -1) * 0.6,
          0.18 +
            Math.max(0, Math.sin(c)) * 0.25 * p.run +
            tuck * (0.35 + Math.sin(p.t * 13 + i * 2) * 0.25),
          0.15 + Math.cos(c) * 0.35 * p.run + tuck * 0.3,
        );
      });
    },
  };
}
function crab(): Rig {
  const { root, body } = base(0.95),
    a = skin('#8e97a5', { rough: 0.5, lit: true }),
    b = skin('#cfd6e0', { lit: true }),
    d = skin('#515866', { lit: true });
  part(sphere, a, body, 0, 0.15, 0, 1.45, 0.72, 0.95);
  part(sphere, b, body, 0, -0.02, 0.22, 1.2, 0.5, 0.82);
  part(sphere, d, body, 0, 0.02, 0.98, 0.34, 0.06, 0.1);
  const stalk = [-1, 1].map((s) => {
      const j = joint(body, s * 0.42, 0.68, 0.4);
      part(cyl(0.07, 0.09, 0.6, 8), a, j, 0, 0.28, 0);
      return j;
    }),
    eyes = stalk.map((j) => eye(j, a, 0, 0.7, 0, 0.24));
  const arms = [-1, 1].map((s) => {
      const j = joint(body, s * 1.3, 0.25, 0.35);
      part(sphere, a, j, s * 0.35, 0.05, 0.1, 0.42, 0.2, 0.2);
      const c = joint(j, s * 0.8, 0.25, 0.3);
      part(sphere, a, c, 0, 0.12, 0, 0.44, 0.5, 0.26);
      const up = joint(c, 0, 0.45, 0);
      part(sphere, b, up, -0.16, 0.26, 0, 0.16, 0.4, 0.18);
      part(sphere, b, c, 0.2, 0.66, 0, 0.15, 0.32, 0.16);
      return { j, up };
    }),
    legs = [-1, 1].flatMap((s) =>
      [0, 1, 2].map((i) => {
        const j = joint(root, s * 1.0, 0.85, 0.3 - i * 0.4);
        part(cyl(0.08, 0.1, 0.9, 6), d, j, s * 0.38, 0.05, 0).rotation.z =
          -s * 1.1;
        part(cyl(0.03, 0.08, 1.0, 6), d, j, s * 0.82, -0.36, 0).rotation.z =
          s * 0.25;
        return { j, s, i };
      }),
    );
  return {
    root,
    body,
    eyes,
    k: 1,
    tall: 2.6,
    mid: 0.95,
    hop: 0.1,
    move(p) {
      const f = flail(p);
      arms.forEach(({ j, up }, i) => {
        const s = i ? 1 : -1;
        j.rotation.z =
          s * (0.15 + f * 0.9 + p.happy * 0.8 + Math.sin(p.t * 3 + i) * 0.06) +
          s * p.hit * 0.5;
        j.rotation.y = s * -p.hit * 1.1;
        up.rotation.z =
          Math.abs(Math.sin(p.t * (5 + p.puff * 14) + i)) * 0.4 + p.hit * 0.2;
      });
      legs.forEach(({ j, s, i }) => {
        const c = p.foot * 1.6 + i * 2.1 + (s > 0 ? Math.PI : 0);
        j.rotation.z =
          Math.sin(c) * 0.45 * p.run +
          s * (p.flop * 0.7 + p.thrown * Math.sin(p.t * 18 + i) * 0.6);
        j.rotation.x = Math.cos(c) * 0.25 * p.run;
      });
      stalk.forEach((j, i) => {
        j.rotation.z =
          -p.vx * 0.05 + (i ? -1 : 1) * p.daze * Math.sin(p.t * 12 + i) * 0.5;
        j.rotation.x = -p.flop * 0.8;
      });
    },
  };
}
function comet(): Rig {
  const { root, body } = base(),
    a = skin('#e8ecf5', { rough: 0.45, lit: true }),
    b = skin('#ffffff', { rough: 0.4, lit: true }),
    d = skin('#5b6474', { lit: true });
  part(sphere, a, body, 0, 1.25, 0, 0.72, 0.95, 0.7);
  part(sphere, b, body, 0, 1.3, 0.28, 0.5, 0.72, 0.5);
  const head = joint(body, 0, 2.35, 0.1);
  part(sphere, a, head, 0, 0, 0, 0.58, 0.5, 0.52);
  part(cyl(0.04, 0.28, 0.6, 12).rotateX(Math.PI / 2), b, head, 0, -0.1, 0.6);
  part(sphere, d, head, 0, -0.08, 0.92, 0.07);
  const eyes = [-1, 1].map((s) =>
      eye(head, a, s * 0.25, 0.1, 0.4, 0.14, s * 0.25),
    ),
    ears = [-1, 1].map((s) => {
      const j = joint(head, s * 0.32, 0.34, -0.05);
      part(cyl(0.01, 0.24, 0.9, 10), a, j, 0, 0.4, 0);
      part(cyl(0.01, 0.13, 0.62, 10), d, j, 0, 0.34, 0.1);
      j.rotation.z = -s * 0.25;
      return j;
    });
  const arms = [-1, 1].map((s) => {
      const j = joint(body, s * 0.62, 1.6, 0.15);
      part(sphere, a, j, s * 0.08, -0.35, 0.08, 0.17, 0.48, 0.19);
      return j;
    }),
    rk = joint(arms[1], 0.1, -0.75, 0.2);
  part(cyl(0.05, 0.06, 0.9, 8), d, rk, 0, 0, 0.45).rotation.x = Math.PI / 2;
  part(
    new T.TorusGeometry(0.5, 0.07, 8, 26).rotateX(Math.PI / 2),
    b,
    rk,
    0,
    0,
    1.35,
  );
  part(cyl(0.46, 0.46, 0.03, 24), a, rk, 0, 0, 1.35);
  const feet = [-1, 1].map((s) => {
    const j = joint(root, s * 0.34, 0.5, 0);
    part(sphere, a, j, 0, -0.1, 0, 0.24, 0.5, 0.28);
    part(sphere, b, j, 0, -0.38, 0.14, 0.22, 0.13, 0.34);
    return j;
  });
  // a tail as long as the court is deep, following her round
  const tail: { m: T.Mesh; x: number; y: number; z: number }[] = [];
  const flow = new T.MeshStandardNodeMaterial({
    color: '#ffffff',
    roughness: 0.5,
  });
  flow.emissiveNode = vec3(0.55, 0.7, 1.0).mul(0.35);
  for (let i = 0; i < 26; i++) {
    const m = part(sphere, flow, root, 0, 0.8, -0.6);
    m.castShadow = i < 10;
    tail.push({ m, x: 0, y: 0.9, z: -6 });
  }
  const v = new T.Vector3();
  let ok = false;
  return {
    root,
    body,
    eyes,
    k: 1.05,
    tall: 3.4,
    mid: 0,
    hop: 0.05,
    move(p) {
      const f = flail(p);
      head.rotation.y = p.lx * 0.5;
      head.rotation.x = p.sad * 0.3 - p.wind * 0.15;
      ears.forEach((j, i) => {
        j.rotation.x = -p.run * 0.5 - f * 0.7 - p.wind * 0.6;
        j.rotation.z = (i ? -1 : 1) * (0.25 + p.scared * 0.3);
      });
      arms[0].rotation.set(
        -p.hit * 0.4 - p.wind * 0.8,
        0,
        -0.2 - f * 1.6 - p.happy * 1.8,
      );
      arms[1].rotation.set(
        -0.5 - p.hit * 1.2 + p.wind * 0.2,
        lerp(-0.2, -2.6, p.wind) + p.hit * 2.4,
        0.25 + f * 1.4 + p.happy * 1.8,
      );
      body.rotation.y += p.wind * -1.1 + p.hit * 0.7;
      feet.forEach((q, i) => {
        const c = p.foot * 1.2 + i * Math.PI;
        q.rotation.x =
          Math.sin(c) * 0.9 * p.run + p.thrown * Math.sin(p.t * 16 + i * 2);
      });
      v.set(0, 0.9, -0.55).applyQuaternion(body.quaternion).add(body.position);
      root.updateMatrix();
      v.applyMatrix4(root.matrix);
      let px = v.x,
        py = v.y,
        pz = v.z;
      const inv = root.matrix.clone().invert();
      tail.forEach((q, i) => {
        if (!ok || Math.abs(q.x - px) > 9) {
          q.x = px;
          q.y = py;
          q.z = pz - i * 0.2;
        }
        const k = 1 - Math.exp(-(26 - i * 0.55) * p.dt),
          sway = Math.sin(p.t * 2.2 - i * 0.32) * 0.05 * i,
          tx = px,
          ty = Math.max(
            0.35,
            py +
              (0.9 +
                p.wind * 1.8 +
                Math.sin(p.t * 1.7 - i * 0.25) * 0.25 -
                py) *
                0.16,
          ),
          tz = pz - 0.26;
        q.x += (tx + sway * 0.2 - q.x) * k;
        q.y += (ty - q.y) * k;
        q.z += (tz - q.z) * k;
        px = q.x;
        py = q.y;
        pz = q.z;
        const s =
          0.42 * Math.sin(Math.min(1, (i + 3) / 9) * 1.57) * (1 - i / 27) +
          0.05;
        q.m.position.set(q.x, q.y, q.z).applyMatrix4(inv);
        q.m.scale.setScalar(s);
      });
      ok = true;
    },
  };
}
export function rig(id: string): Rig & { kiln: Kiln } {
  const k: Kiln = {
    fire: uniform(0),
    wash: uniform(0),
    washC: uniform(new T.Color('#fff')),
    ramp: RAMPS[id] ?? RAMPS.gulp,
    gold: id === 'halley',
  };
  kiln = k;
  const r =
    id === 'gulp'
      ? toad()
      : id === 'stilts'
        ? heron()
        : id === 'quarry'
          ? armadillo()
          : id === 'twins'
            ? twins()
            : id === 'eclipse'
              ? moth()
              : id === 'champion'
                ? tortoise()
                : id === 'tide'
                  ? crab()
                  : id === 'gulp2'
                    ? toad(true)
                    : comet();
  kiln = null;
  r.root.scale.setScalar(r.k);
  return { ...r, kiln: k };
}
export const REST: Pose = {
  t: 0,
  dt: 0,
  run: 0,
  foot: 0,
  vx: 0,
  vz: 0,
  puff: 0,
  flop: 0,
  strain: 0,
  hit: 0,
  scared: 0,
  daze: 0,
  tangle: 0,
  topple: 0,
  dazzle: 0,
  wrap: 0,
  wind: 0,
  split: 0,
  lifted: 0,
  happy: 0,
  sad: 0,
  thrown: 0,
  lean: 0,
  guess: 0,
  lx: 0,
  ly: 0,
  face: 0,
  orbit: 0,
  bat: 0,
};
/** eyes: where they look, how wide, and round and round when dizzy */
export function look(r: Rig, p: Pose) {
  r.eyes.forEach((q, i) => {
    const s = p.scared > 0.4 ? 1.4 : 1;
    q.e.scale.setScalar(s);
    q.lid.visible = p.scared < 0.4;
    q.lid.position.set(
      0,
      q.r * lerp(0.38, 0.05, Math.max(p.daze, p.sad, p.dazzle)),
      -q.r * 0.22 + p.dazzle * q.r * 0.3,
    );
    const lx =
        p.daze > 0.3
          ? Math.cos(p.t * 15 + i * 2) * 0.35
          : clamp(p.lx, -0.4, 0.4),
      ly =
        p.daze > 0.3
          ? Math.sin(p.t * 15 + i * 2) * 0.35
          : clamp(p.ly, -0.3, 0.45);
    q.q.position.set(lx * q.r, ly * q.r, q.r * 0.66);
    q.q.scale.setScalar(q.r * (p.scared > 0.4 ? 0.34 : 0.52));
  });
}
