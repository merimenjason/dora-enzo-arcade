// Halley's Backhand: the bodies, in grey shapes. Each is a small rig: a root, a body that squashes and tips, and joints that
// its own `move` turns. A rig is told what is going on (Pose) and never touches the rules, so painting one later changes nothing.
import {
  mix,
  pow,
  positionViewDirection,
  normalView,
  float,
  mx_noise_float,
  positionLocal,
  vec3,
  materialColor,
  smoothstep,
  dot,
  uniform,
} from 'three/tsl';
import * as T from 'three/webgpu';
import { K, dress } from './halley-clay.js';
import type { Feet } from './halley-model.js';

/* eslint-disable @typescript-eslint/no-explicit-any */
export type N = any; // a TSL node: the types of long node chains are not worth their weight here
export const clamp = (a: number, l: number, h: number) =>
    Math.max(l, Math.min(h, a)),
  lerp = (a: number, b: number, u: number) => a + (b - a) * u,
  TAU = Math.PI * 2;
export const sphere = new T.SphereGeometry(1, 28, 20),
  cyl = (a: number, b: number, h: number, n = 12) =>
    new T.CylinderGeometry(a, b, h, n);

/** light along the edge of every body, brighter as the comet heats: whoever stands behind the glare still has an outline */
export const uRim = uniform(0.12),
  uLit = uniform(0),
  uChar = uniform(0);
export const edge: N = pow(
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
    /** how much of the pale light round the edge it takes */ rim?: number;
  } = {},
) {
  const m = new T.MeshStandardNodeMaterial({
      color: col,
      roughness: o.rough ?? 0.75,
    }),
    c = m.color,
    // colours are handed over, never written into the shader: then every body can share one
    base: N = materialColor;
  let e: N = vec3(0.85, 0.94, 1.1)
    .mul(edge)
    .mul(uRim)
    .mul(o.rim ?? 1);
  if (o.plain) {
    m.emissiveNode = e;
    return m;
  }
  if (kiln) e = e.add(base.mul(uLit).mul(uniform(o.lit ? 1 : 0)));
  if (kiln) {
    // raw until the last blow; a habit he has borrowed shows as a wash of its owner's glaze
    const { fire, wash, washC } = kiln,
      g = glazeFor(c, kiln.ramp),
      own: N = uniform(g),
      d: N = mix(washC as N, own, smoothstep(0, 0.05, fire as N));
    m.userData.glaze = g;
    dress(m, {
      raw: materialColor.mul(K.body).mul(1.9),
      fired: (fire as N).max(wash),
      thick: float(0.5),
      craze: fire,
      deep: d,
      thin: d.mul(0.95).add(0.1),
      // Halley is mended with gold
      crack: mix(
        d.mul(0.3),
        vec3(0.95, 0.55, 0.1),
        uniform(kiln.gold ? 1 : 0) as N,
      ),
      size: 0.33,
      dent: 0.4,
      gloss: 0.8,
      glow: e,
    });
    return m;
  }
  // Dora and Enzo came out of the kiln long ago: porcelain and stoneware, thin at the edges, never cold
  e = e.add(base.mul(uniform(o.char ? 0.13 : 0.1)));
  dress(m, {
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
  if (o.char) {
    // blast soot is a smoky glaze: brown and blue-black, in patches that shrink, and it takes the light out of her
    const smoke: N = mx_noise_float(positionLocal.mul(1.7).add(3.3))
        .add(mx_noise_float(positionLocal.mul(4.1)).mul(0.35))
        .mul(0.55)
        .add(0.5),
      soot: N = smoothstep(0, 0.34, (uChar as N).mul(0.78).sub(smoke)).toVar();
    m.colorNode = mix(
      m.colorNode as N,
      mix(vec3(0.045, 0.03, 0.026), vec3(0.05, 0.075, 0.13), smoke),
      soot.mul(0.9),
    );
    m.emissiveNode = (m.emissiveNode as N).mul(float(1).sub(soot.mul(0.75)));
  }
  return m;
}
/** what a rival is fired with */
export interface Kiln {
  fire: { value: number };
  wash: { value: number };
  washC: { value: T.Color };
  ramp: [string, string, string];
  gold: boolean;
}
let kiln: Kiln | null = null;
/** whatever is made from now on is clay out of this kiln */
export const fireIn = (k: Kiln | null) => {
  kiln = k;
};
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
export function glazeFor(c: T.Color, [a, b, d]: [string, string, string]) {
  const g = c.clone().convertLinearToSRGB(),
    l = g.r * 0.3 + g.g * 0.59 + g.b * 0.11,
    q = new T.Color(l < 0.57 ? a : b),
    u = l < 0.57 ? (l - 0.3) / 0.27 : (l - 0.57) / 0.27;
  return q.lerp(new T.Color(l < 0.57 ? b : d), clamp(u, 0, 1));
}
export function part(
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
export const joint = (p: T.Object3D, x: number, y: number, z: number) => {
  const g = new T.Group();
  g.position.set(x, y, z);
  p.add(g);
  return g;
};
export const ink = () => skin('#08090c', { rough: 0.12, plain: true }),
  white = () => skin('#e9edf4', { rough: 0.25, plain: true });

export interface Eye {
  e: T.Group;
  q: T.Mesh;
  lid: T.Mesh;
  r: number;
}
export function eye(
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
  /** a blow: he sees it coming, he has struck; and on which side of him, + his own left */ cock: number;
  thru: number;
  side: number;
  /** beaten, back again, and sitting for the portrait */ posed: number;
  /** how high his feet are off the floor; and whether he is nowhere near it */ up: number;
  away: number;
}
export interface Rig {
  root: T.Group;
  body: T.Group;
  eyes: Eye[];
  /** size, height of the top of the head, where the body's own zero sits */ k: number;
  tall: number;
  mid: number;
  hop: number;
  /** a sculpted body: its skin, and its feet */ mat?: T.MeshStandardNodeMaterial;
  feet?: Feet;
  move(p: Pose): void;
}
export const G = { skin: '#8a93a1', pale: '#ccd3dd', dark: '#4b525e' };
export function base(mid = 0) {
  const root = new T.Group(),
    body = joint(root, 0, mid, 0);
  root.rotation.order = 'YXZ';
  return { root, body };
}
/** arms thrown up, legs kicking: what every body does when it is in trouble */
export const flail = (p: Pose) => Math.max(p.thrown, p.flop * 0.8, p.strain);
