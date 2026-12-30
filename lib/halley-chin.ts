// Halley's Backhand: Dora and Enzo. Two chinchillas out of the kiln: fur pressed into the clay in tufts, big round ears, haunches
// with long feet that run, a tail like a brush, and two arms. The bat is always in a paw: every pose says where the grip is and
// which way the bat points, and the nearer arm follows it (both arms, when it is in front of her).
import * as T from 'three/webgpu';
import {
  length,
  mix,
  positionGeometry,
  smoothstep,
  uniform,
  vec2,
  vec3,
} from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { type N, TAU, clamp, joint, skin, sphere } from './halley-figures.js';

type V3 = [number, number, number];
const v3 = (a: V3) => new T.Vector3(...a),
  smooth = (a: number, b: number, v: number) => {
    const u = clamp((v - a) / (b - a), 0, 1);
    return u * u * (3 - 2 * u);
  };

/** a ball with fur on it: rows of short tufts, each lying over the one below, as if pressed with a stick */
function fluff(rows: number, cols: number, amp: number, nx = 72, ny = 54) {
  const g = new T.SphereGeometry(1, nx, ny),
    p = g.attributes.position,
    v = new T.Vector3();
  for (let j = 0; j <= ny; j++)
    for (let i = 0; i <= nx; i++) {
      const k = j * (nx + 1) + i,
        w = (j / ny) * rows,
        row = Math.floor(w),
        s = w - row,
        around = Math.max(
          3,
          Math.round(cols * Math.sin((Math.PI * (row + 0.7)) / rows)),
        ),
        u = ((i % nx) / nx) * around + (row % 2) * 0.5,
        c = Math.abs(u - Math.floor(u) - 0.5) * 2,
        // pointed at the bottom, and it stands off most just above its tip
        tip = 1 - c * 0.55,
        h = s < tip ? Math.pow(s / tip, 1.6) * (1 - c * c * 0.65) : 0,
        ends = Math.sin((Math.PI * j) / ny);
      v.fromBufferAttribute(p, k).multiplyScalar(
        1 + amp * h * Math.min(1, ends * 2),
      );
      p.setXYZ(k, v.x, v.y, v.z);
    }
  g.computeVertexNormals();
  const n = g.attributes.normal,
    a = new T.Vector3(),
    b = new T.Vector3();
  for (let j = 0; j <= ny; j++) {
    const k = j * (nx + 1);
    a.fromBufferAttribute(n, k)
      .add(b.fromBufferAttribute(n, k + nx))
      .normalize();
    n.setXYZ(k, a.x, a.y, a.z);
    n.setXYZ(k + nx, a.x, a.y, a.z);
  }
  return g;
}

/** still parts of one joint: one mesh for every colour, however many lumps there are */
class Lump {
  private by = new Map<T.Material, T.BufferGeometry[]>();
  add(
    g: T.BufferGeometry,
    m: T.Material,
    at: V3,
    size: V3 | number = 1,
    turn: V3 = [0, 0, 0],
  ) {
    const q = g.index ? g.toNonIndexed() : g.clone(),
      s: V3 = typeof size === 'number' ? [size, size, size] : size;
    q.deleteAttribute('uv');
    q.applyMatrix4(
      new T.Matrix4().compose(
        v3(at),
        new T.Quaternion().setFromEuler(new T.Euler(...turn)),
        v3(s),
      ),
    );
    this.by.set(m, [...(this.by.get(m) ?? []), q]);
    return this;
  }
  to(p: T.Object3D, shadow = true) {
    for (const [m, l] of this.by) {
      const q = new T.Mesh(mergeGeometries(l), m);
      q.castShadow = shadow;
      p.add(q);
    }
    return p;
  }
}
const lump = () => new Lump();

interface Arm {
  s: number;
  root: T.Vector3;
  upper: T.Object3D;
  fore: T.Object3D;
  paw: T.Group;
  /** where the paw is now */ at: T.Vector3;
}
export interface Chin {
  root: T.Group;
  body: T.Group;
  head: T.Group;
  ears: T.Group[];
  feet: T.Group[];
  thighs: T.Group[];
  arms: Arm[];
  tail: T.Group[];
  eyes: T.Group[];
  lids: T.Object3D[];
  brows: T.Object3D[];
  mouth: T.Group;
  ribbons: T.Group[];
  bat: T.Group;
  blade: T.Group;
  springs: T.Object3D[];
  glow: { value: number };
  /** what has to remember where it was */ m: {
    grip: T.Vector3;
    dir: T.Vector3;
    face: T.Vector3;
    tx: number;
    txv: number;
    ty: number;
    tyv: number;
    hy: number;
    hx: number;
    open: number;
    lid: number;
    wide: number;
    brow: number;
    yaw: number;
  };
}
const EYE = [0.168, 0.205];
/** Dora's eye: one deep ruby from edge to edge, that only darkens towards the middle, and a little warmer low down */
const ruby = () => {
  const m = new T.MeshStandardNodeMaterial({ roughness: 0.16 }),
    p: N = positionGeometry,
    r: N = length(vec2(p.x.div(EYE[0]), p.y.div(EYE[1])));
  m.colorNode = mix(
    vec3(0.022, 0.0015, 0.006),
    mix(
      vec3(0.2, 0.004, 0.024),
      vec3(0.42, 0.012, 0.05),
      smoothstep(0.1, -0.85, p.y.div(EYE[1])),
    ),
    smoothstep(0.16, 0.62, r),
  );
  return m;
};
/** the fur, the belly, the eyes; whether blast soot shows on her; and what she or he has put on for the match */
export function chin(
  fur: string,
  belly: string,
  eyes: string,
  burn: boolean,
  wear: 'apron' | 'bib',
): Chin {
  const root = new T.Group(),
    body = joint(root, 0, 0, 0),
    o = { char: burn },
    f = skin(fur, o),
    l = skin(belly, o),
    pink = skin('#e2a39f', o),
    dark = skin(burn ? '#e9d6b6' : new T.Color(fur).multiplyScalar(0.42), o),
    iris = burn ? ruby() : skin(eyes, { rough: 0.1, plain: true }),
    bright = skin('#ffffff', { plain: true }),
    black = skin('#14040a', { plain: true, rough: 0.4 }),
    kit = skin(wear === 'apron' ? '#d01245' : '#ffc414', o),
    trim = skin(wear === 'apron' ? '#ffffff' : '#23262e', o),
    big = fluff(8, 15, 0.075),
    small = fluff(5, 10, 0.09, 48, 36),
    skull = fluff(9, 16, 0.045);
  root.rotation.order = 'YXZ';
  // ---- the body: broad in the haunches, narrow at the shoulders ----
  lump()
    .add(big, f, [0, 0.76, -0.08], [0.84, 0.72, 0.82])
    .add(big, f, [0, 1.3, 0.04], [0.6, 0.56, 0.54])
    .add(sphere, l, [0, 0.78, 0.3], [0.62, 0.56, 0.52])
    .to(body);
  // ---- the head ----
  const head = joint(body, 0, 1.68, 0.12);
  head.rotation.order = 'YXZ';
  lump()
    .add(skull, f, [0, 0.3, 0.04], [0.68, 0.58, 0.6])
    .add(skull, f, [-0.4, 0.14, 0.24], [0.32, 0.29, 0.34])
    .add(skull, f, [0.4, 0.14, 0.24], [0.32, 0.29, 0.34])
    // a tuft on the crown
    .add(small, f, [0, 0.82, 0.12], [0.13, 0.17, 0.13], [0.5, 0, 0])
    .add(sphere, l, [-0.13, 0.12, 0.58], [0.19, 0.15, 0.16])
    .add(sphere, l, [0.13, 0.12, 0.58], [0.19, 0.15, 0.16])
    .add(sphere, pink, [0, 0.23, 0.72], [0.085, 0.06, 0.06])
    .to(head);
  const wire = skin(burn ? '#ffffff' : '#e8ebf0', { plain: true }),
    hair = new T.CylinderGeometry(0.006, 0.014, 0.62, 4)
      .rotateZ(Math.PI / 2)
      .translate(-0.31, 0, 0),
    wh = lump();
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++)
      wh.add(
        hair,
        wire,
        [s * 0.24, 0.16 - i * 0.05, 0.62],
        [s, 1, 1],
        [0, s * 0.35, s * (0.18 - i * 0.2)],
      );
  wh.to(head, false);
  const ears = [-1, 1].map((s) => {
      const e = joint(head, s * 0.46, 0.66, -0.06);
      lump()
        .add(skull, f, [0, 0.32, -0.04], [0.45, 0.43, 0.17])
        .add(sphere, pink, [0, 0.32, 0.075], [0.33, 0.31, 0.1])
        .to(e);
      e.rotation.z = -s * 0.5;
      return e;
    }),
    eyeG = [-1, 1].map((s) => {
      const e = joint(head, s * 0.33, 0.36, 0.52);
      e.rotation.y = s * 0.38;
      if (burn)
        lump()
          .add(sphere, iris, [0, 0, 0], [EYE[0], EYE[1], 0.115])
          .add(sphere, bright, [-0.05, 0.08, 0.092], 0.042)
          .to(e, false);
      else
        lump()
          .add(sphere, iris, [0, 0, 0], [0.15, 0.18, 0.1])
          .add(sphere, black, [0, 0, 0.05], [0.09, 0.12, 0.068])
          .add(sphere, bright, [-0.045, 0.07, 0.085], 0.045)
          .add(sphere, bright, [0.05, -0.06, 0.085], 0.02)
          .to(e, false);
      return e;
    }),
    lids = [-1, 1].map((s) => {
      const e = joint(head, s * 0.33, 0.36, 0.52);
      e.rotation.y = s * 0.38;
      const q = joint(e, 0, 0, 0);
      lump()
        .add(
          new T.SphereGeometry(1, 20, 10, 0, TAU, 0, Math.PI / 2),
          f,
          [0, 0, -0.005],
          burn ? [0.19, 0.225, 0.14] : [0.17, 0.2, 0.125],
        )
        .to(q, false);
      return q;
    }),
    brows = [-1, 1].map((s) => {
      const q = joint(head, s * 0.33, 0.62, 0.56);
      lump().add(sphere, dark, [0, 0, 0], [0.12, 0.032, 0.05]).to(q, false);
      return q;
    }),
    mouth = joint(head, 0, 0.02, 0.6);
  lump()
    .add(sphere, black, [0, 0, 0], [0.15, 0.13, 0.08])
    .add(sphere, pink, [0, -0.06, 0.035], [0.1, 0.055, 0.06])
    .add(sphere, bright, [-0.035, 0.09, 0.05], [0.035, 0.05, 0.03])
    .add(sphere, bright, [0.035, 0.09, 0.05], [0.035, 0.05, 0.03])
    .to(mouth, false);
  // ---- legs ----
  const thighs = [-1, 1].map((s) => {
      const j = joint(body, s * 0.52, 0.66, 0.02);
      lump().add(small, f, [0, -0.12, 0.04], [0.36, 0.46, 0.5]).to(j);
      return j;
    }),
    feet = [-1, 1].map((s) => {
      const j = joint(root, s * 0.42, 0.12, 0.15);
      const q = lump()
        .add(sphere, l, [0, 0.02, 0.1], [0.2, 0.13, 0.42])
        .add(sphere, pink, [0, -0.07, 0.08], [0.15, 0.06, 0.34]);
      for (let i = -1; i < 2; i++)
        q.add(sphere, l, [i * 0.11, 0.0, 0.46], [0.075, 0.075, 0.12]);
      q.to(j);
      return j;
    });
  // ---- arms ----
  const arms = [-1, 1].map((s): Arm => {
    const upper = joint(body, 0, 0, 0),
      fore = joint(body, 0, 0, 0),
      paw = joint(body, 0, 0, 0),
      sleeve = lump(),
      wrist = lump(),
      p = lump().add(sphere, l, [0, 0, 0], [0.15, 0.15, 0.15]);
    sleeve.add(sphere, f, [0, 0.5, 0], [0.19, 0.62, 0.19]).to(upper);
    wrist.add(sphere, f, [0, 0.5, 0], [0.155, 0.6, 0.155]).to(fore);
    for (let i = -1; i < 2; i++)
      p.add(sphere, l, [i * 0.085, 0.05, 0.1], [0.052, 0.06, 0.09]);
    p.add(sphere, pink, [0, -0.06, 0.07], [0.08, 0.05, 0.08]).to(paw);
    return {
      s,
      root: new T.Vector3(s * 0.5, 1.4, 0.06),
      upper,
      fore,
      paw,
      at: new T.Vector3(s * 0.7, 0.95, 0.35),
    };
  });
  // ---- the tail: six joints, thickest past the middle ----
  const tail: T.Group[] = [];
  let up: T.Object3D = joint(body, 0, 0.52, -0.74);
  const wide = [0.24, 0.34, 0.43, 0.47, 0.41, 0.25];
  for (let i = 0; i < 6; i++) {
    const j = joint(up, 0, i ? 0.27 : 0, 0);
    j.rotation.order = 'YXZ';
    lump()
      .add(
        small,
        i > 2 ? dark : f,
        [0, 0.12, 0],
        [wide[i], 0.42, wide[i]],
        [Math.PI, i, 0],
      )
      .to(j);
    tail.push(j);
    up = j;
  }
  // ---- what is worn ----
  const ribbons: T.Group[] = [];
  if (wear === 'apron') {
    // a potter's apron: a bib in front, straps crossed behind, and a bow you can see from the other end of the court
    const shell = new T.SphereGeometry(1, 30, 18, 0.72, 1.7, 0.75, 1.35),
      skirt = new T.SphereGeometry(1, 40, 18, 0.35, 2.45, 1.0, 1.25);
    const q = lump()
      .add(shell, kit, [0, 1.28, 0.05], [0.67, 0.62, 0.61])
      .add(skirt, kit, [0, 0.8, -0.02], [0.9, 0.78, 0.92])
      .add(
        new T.TorusGeometry(1, 0.085, 8, 44).rotateX(Math.PI / 2),
        kit,
        [0, 1.06, -0.02],
        [0.72, 1, 0.68],
      )
      .add(sphere, trim, [0, 0.68, 0.87], [0.26, 0.17, 0.06]);
    for (const s of [-1, 1])
      q.add(
        new T.TorusGeometry(0.6, 0.055, 8, 26, Math.PI * 0.95),
        kit,
        [s * 0.08, 1.28, -0.02],
        [1, 1.05, 1],
        [0, Math.PI / 2 + s * 0.42, 0],
      );
    q.to(body);
    const bow = joint(body, 0, 1.16, -0.74);
    lump()
      .add(sphere, kit, [0, 0, -0.04], [0.14, 0.14, 0.13])
      .add(sphere, kit, [-0.32, 0.08, 0], [0.31, 0.21, 0.1], [0, 0.25, -0.3])
      .add(sphere, kit, [0.32, 0.08, 0], [0.31, 0.21, 0.1], [0, -0.25, 0.3])
      .to(bow);
    for (const s of [-1, 1]) {
      const r = joint(bow, s * 0.08, -0.05, -0.02);
      lump()
        .add(
          sphere,
          kit,
          [s * 0.06, -0.3, 0],
          [0.11, 0.34, 0.04],
          [0, 0, s * 0.18],
        )
        .to(r);
      ribbons.push(r);
    }
  } else {
    // a ball kid's bib, front and back, a dark stripe down it
    const half = new T.SphereGeometry(1, 30, 22, 0.5, 2.15, 0.62, 1.35);
    for (const a of [0, Math.PI])
      lump()
        .add(half, kit, [0, 1.2, 0.03], [0.7, 0.72, 0.68], [0, a, 0])
        .add(
          new T.SphereGeometry(1, 10, 22, 1.42, 0.3, 0.62, 1.35),
          trim,
          [0, 1.2, 0.03],
          [0.715, 0.735, 0.695],
          [0, a, 0],
        )
        .to(body);
    lump()
      .add(
        new T.TorusGeometry(1, 0.07, 8, 40).rotateX(Math.PI / 2),
        kit,
        [0, 1.7, 0.04],
        [0.42, 1, 0.42],
      )
      .to(body);
  }
  // ---- the bat: grip at zero, the blade along +y, its face to +z ----
  const glow = uniform(0),
    metal = skin('#ffe6bd');
  metal.emissiveNode = (metal.emissiveNode as N).add(
    vec3(1, 0.26, 0.03).mul(glow),
  );
  const bat = joint(body, 0, 0, 0),
    blade = joint(bat, 0, 1.05, 0),
    disc = (r: number, h: number) =>
      new T.CylinderGeometry(r, r, h, 30).rotateX(Math.PI / 2);
  lump()
    .add(disc(0.68, 0.12), metal, [0, 0, 0])
    .add(new T.TorusGeometry(0.7, 0.075, 10, 34), kit, [0, 0, 0])
    .to(blade);
  lump()
    .add(
      new T.CylinderGeometry(0.075, 0.09, 0.72, 10),
      skin('#4a3428', { plain: true }),
      [0, 0.06, 0],
    )
    .add(sphere, kit, [0, -0.3, 0], [0.12, 0.08, 0.12])
    .to(bat);
  const springs = feet.map((j) => {
    const q = joint(j, 0, 0, 0);
    lump()
      .add(
        sphere,
        skin('#e8edf6', { rough: 0.3, plain: true }),
        [0, 0.07, 0.06],
        [0.29, 0.22, 0.5],
      )
      .add(
        new T.TorusGeometry(0.2, 0.06, 6, 14).rotateX(Math.PI / 2),
        skin('#5a616e', { plain: true }),
        [0, -0.09, -0.05],
      )
      .to(q);
    q.visible = false;
    return q;
  });
  return {
    root,
    body,
    head,
    ears,
    feet,
    thighs,
    arms,
    tail,
    eyes: eyeG,
    lids,
    brows,
    mouth,
    ribbons,
    bat,
    blade,
    springs,
    glow,
    m: {
      grip: new T.Vector3(0.9, 0.9, 0.2),
      dir: new T.Vector3(0.6, 0.6, 0),
      face: new T.Vector3(0, 0, 1),
      tx: 0,
      txv: 0,
      ty: 0,
      tyv: 0,
      hy: 0,
      hx: 0,
      open: 0,
      lid: 0,
      wide: 1,
      brow: 0,
      yaw: 0,
    },
  };
}

/** a way of holding the bat: where the grip is, which way it points, which way its face looks. Given for the bat on her +x side */
type Hold = [V3, V3, V3];
const HOLD: Record<string, Hold> = {
  /** at rest, and running */
  carry: [
    [0.82, 0.86, 0.36],
    [0.72, 0.62, 0.12],
    [-0.1, 0, 1],
  ],
  /** drawn back for the stroke */
  back: [
    [0.92, 1.08, -0.2],
    [0.86, 0.42, -0.36],
    [0.3, 0.05, 0.95],
  ],
  /** the comet is on it */
  meet: [
    [0.62, 0.66, 0.94],
    [-0.52, 0.8, 0.22],
    [0, 0, 1],
  ],
  /** and through, up over the shoulder on the other side */
  follow: [
    [0.66, 1.5, 0.62],
    [0.78, 0.6, -0.2],
    [0.6, 0.1, 0.7],
  ],
  /** both arms up behind the head */
  cock: [
    [0.3, 2.3, -0.06],
    [0.12, 0.42, -0.9],
    [0, 0.9, 0.4],
  ],
  slam: [
    [0.14, 1.05, 1.04],
    [0, -0.35, 0.94],
    [0, -0.94, -0.35],
  ],
  /** held up like a shield, both paws on it */
  shield: [
    [0.16, 0.52, 0.98],
    [-0.12, 0.98, 0.08],
    [0, 0, 1],
  ],
  /** flat out: she lies on her front, so up is forward */
  reach: [
    [0.3, 2.16, 0.42],
    [0.1, 0.98, 0.1],
    [0, -0.1, 1],
  ],
  cheer: [
    [0.72, 2.24, 0.16],
    [0.16, 0.98, 0],
    [0, 0, 1],
  ],
  droop: [
    [0.66, 0.62, 0.42],
    [0.55, 0.02, 0.83],
    [0, 1, 0.1],
  ],
  /** crushed: the bat across her chest, pushed back at her */
  crush: [
    [0.5, 0.95, 0.86],
    [-0.62, 0.72, 0.1],
    [0, 0.1, 1],
  ],
};
export type HoldName =
  | 'carry'
  | 'back'
  | 'meet'
  | 'follow'
  | 'cock'
  | 'slam'
  | 'shield'
  | 'reach'
  | 'cheer'
  | 'droop'
  | 'crush';
export interface Moves {
  now: number;
  dt: number;
  /** 0 to 1, and how far the legs have gone round */ run: number;
  foot: number;
  /** which side the bat is on: +1 is her left, as she is made */ side: number;
  hold: HoldName;
  /** how quickly the bat gets there, a second */ quick: number;
  /** a bat at all */ bat: boolean;
  /** knocked about, 0 to 1 */ flail: number;
  /** paws up, 0 to 1 */ cheer: number;
  sad: number;
  /** flat out, 0 to 1 */ dive: number;
  /** feet set wide, 0 to 1 */ stance: number;
  /** ears laid back */ ear: number;
  /** where she looks, against the body */ yaw: number;
  pitch: number;
  mood: 'calm' | 'keen' | 'glad' | 'shock' | 'grit' | 'sad' | 'dizzy';
  boots?: boolean;
}
const A = new T.Vector3(),
  B = new T.Vector3(),
  C = new T.Vector3(),
  X = new T.Vector3(),
  Y = new T.Vector3(),
  Z = new T.Vector3(),
  UP = new T.Vector3(0, 1, 0),
  M4 = new T.Matrix4();
/** a stretched lump from here to there */
function bone(q: T.Object3D, a: T.Vector3, b: T.Vector3) {
  q.position.copy(a);
  Y.copy(b).sub(a);
  const l = Y.length() || 0.01;
  q.quaternion.setFromUnitVectors(UP, Y.divideScalar(l));
  q.scale.set(1, l, 1);
}
/** the paw to a place; the elbow bends out and down */
function reach(a: Arm, to: T.Vector3) {
  a.at.copy(to);
  X.copy(to).sub(a.root);
  const d = X.length(),
    L = 0.56,
    half = d / 2,
    out = Math.sqrt(Math.max(0.0001, L * L - Math.min(half, L) ** 2));
  X.divideScalar(d || 1);
  // out to the side and down, square to the line of the arm
  C.set(a.s * 0.8, -0.75, -0.25);
  C.addScaledVector(X, -C.dot(X)).normalize();
  B.copy(a.root)
    .addScaledVector(X, half)
    .addScaledVector(C, out * 0.85);
  bone(a.upper, a.root, B);
  bone(a.fore, B, to);
  a.paw.position.copy(to);
}
const side = (v: V3, s: number, o: T.Vector3) => o.set(v[0] * s, v[1], v[2]);
/** every joint of one of them, for this frame */
export function pose(d: Chin, p: Moves) {
  const { now, dt, run, foot } = p,
    m = d.m,
    k = (r: number) => 1 - Math.exp(-r * dt);
  // ---- the bat ----
  const h = HOLD[p.hold],
    q = k(p.quick);
  m.grip.lerp(side(h[0], p.side, A), q);
  // it goes round her, never through her
  {
    const r = Math.hypot(m.grip.x, m.grip.z),
      need = m.grip.y > 1.95 ? 0 : 0.74;
    if (r < need) {
      m.grip.z += (Math.sqrt(need * need - m.grip.x ** 2) - m.grip.z) * 0.9;
    }
  }
  m.dir.lerp(side(h[1], p.side, A), q);
  m.face.lerp(side(h[2], p.side, A), q);
  const bob = run * Math.sin(foot * 2) * 0.05;
  d.bat.visible = p.bat;
  Y.copy(m.dir).normalize();
  if (Y.lengthSq() < 0.5) Y.set(0, 1, 0);
  X.crossVectors(Y, m.face);
  if (X.lengthSq() < 0.01) X.set(1, 0, 0);
  X.normalize();
  Z.crossVectors(X, Y);
  M4.makeBasis(X, Y, Z);
  d.bat.quaternion.setFromRotationMatrix(M4);
  d.bat.position.copy(m.grip);
  d.bat.position.y += bob;
  // ---- the paws: the nearer one never lets go; the other comes to it in front ----
  const near = m.grip.x >= 0 ? 1 : 0,
    both =
      p.hold === 'shield' ||
      p.hold === 'crush' ||
      p.hold === 'cock' ||
      p.hold === 'meet' ||
      p.hold === 'slam'
        ? 1
        : smooth(0.5, 0.2, Math.abs(m.grip.x));
  d.arms.forEach((a, i) => {
    const c = foot + (i ? 0 : Math.PI),
      F = A;
    // a free paw: swings as she runs, goes up when she cheers, waves when she flies
    F.set(
      a.s * (0.72 + run * 0.06),
      0.94 + run * (0.14 + 0.16 * Math.sin(c)),
      0.34 + run * 0.42 * Math.sin(c),
    );
    F.lerp(C.set(a.s * 0.5, 0.72, 0.56), p.sad);
    F.lerp(C.set(a.s * 0.42, 2.12, 0.4), p.dive);
    F.lerp(
      C.set(a.s * 0.78, 2.3 + 0.1 * Math.sin(now * 13 + i * 2), 0.16),
      p.cheer,
    );
    F.lerp(
      C.set(
        a.s * (1.0 + 0.1 * Math.sin(now * 17 + i)),
        1.75 + 0.45 * Math.sin(now * 21 + i * 2.2),
        0.2 + 0.4 * Math.cos(now * 19 + i),
      ),
      p.flail,
    );
    if (p.bat) {
      B.copy(d.bat.position);
      if (i !== near) B.addScaledVector(Y.copy(m.dir).normalize(), -0.17);
      const w = i === near ? 1 : both;
      F.lerp(B, w);
    }
    const w = p.bat && i === near ? 1 : k(p.quick);
    X.copy(a.at).lerp(F, w);
    reach(a, X.clone());
    if (p.bat && (i === near || both > 0.6))
      a.paw.quaternion.copy(d.bat.quaternion);
    else a.paw.rotation.set(-0.5 - p.cheer * 0.9, 0, 0);
  });
  // ---- legs: haunches that drive, long feet that push off and show their soles ----
  d.feet.forEach((e, i) => {
    const s = i ? 1 : -1,
      c = foot + i * Math.PI,
      lift = Math.max(0, Math.sin(c)),
      kick = p.flail;
    e.position.set(
      s * (0.4 + p.stance * 0.2 + kick * 0.14),
      0.12 +
        lift * 0.42 * run +
        kick * (0.28 + 0.26 * Math.sin(now * 19 + i * 2.4)) +
        p.dive * 0.42,
      0.12 +
        Math.cos(c) * 0.56 * run +
        p.stance * (i ? 0.46 : -0.42) -
        p.dive * 0.75 +
        kick * 0.3 * Math.sin(now * 17 + i * 2),
    );
    // toes down as it leaves the ground, up as it comes forward
    e.rotation.x =
      run * (Math.cos(c) < 0 ? 0.35 - Math.cos(c) * 0.75 : -0.35 * lift) +
      kick * Math.sin(now * 15 + i * 2) * 0.8 +
      p.dive * 1.5;
    e.rotation.y = s * 0.16;
    d.springs[i].visible = !!p.boots;
    const t = d.thighs[i];
    t.position.set(
      s * (0.52 + p.stance * 0.1),
      0.66 + lift * 0.14 * run,
      0.02 + Math.cos(c) * 0.2 * run - p.dive * 0.1,
    );
    t.rotation.x = -Math.cos(c) * 0.55 * run + p.dive * 0.7;
  });
  // ---- head, ears, face ----
  m.hy += (clamp(p.yaw, -1.1, 1.1) - m.hy) * k(12);
  m.hx += (clamp(p.pitch, -0.7, 0.6) - m.hx) * k(12);
  d.head.rotation.set(
    m.hx + p.sad * 0.45 - p.dive * 0.85,
    m.hy,
    p.mood === 'dizzy' ? Math.sin(now * 9) * 0.22 : Math.sin(foot) * 0.05 * run,
  );
  d.ears.forEach((e, i) => {
    const s = i ? 1 : -1;
    // tipped forward: full discs to the eye behind and above
    e.rotation.x = 0.2 - clamp(p.ear, -0.6, 1.4) * 0.5 - p.sad * 0.5;
    // turned out a little: round from the side as well
    e.rotation.y = s * 0.24;
    e.rotation.z =
      -s *
      (0.42 +
        Math.abs(p.ear) * 0.1 +
        p.sad * 0.75 +
        0.05 * Math.sin(now * 2.3 + i * 2));
  });
  const G = p.mood,
    blink = G === 'calm' && now % 3.7 < 0.11 ? 1 : 0,
    [open, lid, big, brow] = {
      calm: [0.0, 0.0, 1, 0],
      keen: [0.35, 0.05, 1.08, 0.25],
      glad: [1.15, 0.42, 1.0, -0.35],
      shock: [0.95, -0.2, 1.32, -0.5],
      grit: [0.5, 0.34, 1.0, 0.7],
      sad: [0.25, 0.34, 1.0, -0.8],
      dizzy: [0.7, 0.12, 1.2, -0.4],
    }[G],
    e = k(18);
  m.open += (open - m.open) * e;
  m.lid += (Math.max(lid, blink) - m.lid) * k(blink ? 60 : 20);
  m.wide += (big - m.wide) * e;
  m.brow += (brow - m.brow) * e;
  const chew = G === 'glad' ? 0.12 * Math.sin(now * 16) : 0;
  d.mouth.visible = m.open > 0.04;
  d.mouth.scale.set(
    G === 'grit' ? 1.35 : 0.85 + m.open * 0.35,
    Math.max(0.1, m.open + chew),
    1,
  );
  d.mouth.position.y = 0.04 - m.open * 0.075;
  d.eyes.forEach((q, i) => {
    q.scale.set(m.wide, m.wide * (1 - Math.max(0, m.lid) * 0.25), 1);
    q.rotation.z = G === 'dizzy' ? now * 9 * (i ? 1 : -1) : 0;
  });
  d.lids.forEach((q, i) => {
    // from above it comes down; when glad the cheeks push up instead
    q.visible = m.lid > 0.03;
    q.rotation.x = G === 'glad' ? Math.PI - 0.15 : -1.5 + m.lid * 1.75;
    q.rotation.z = (i ? 1 : -1) * m.brow * 0.3;
    q.scale.setScalar(m.wide);
  });
  d.brows.forEach((q, i) => {
    q.position.y =
      0.63 + (G === 'shock' ? 0.06 : 0) - Math.max(0, m.brow) * 0.05;
    q.rotation.z = (i ? 1 : -1) * m.brow * 0.65;
    q.visible = Math.abs(m.brow) > 0.1;
  });
  // ---- the tail follows whatever she does, a little late ----
  const fx =
      -p.side * (0.55 + 0.1 * Math.sin(now * 2.1)) +
      Math.sin(foot) * 0.5 * run -
      m.grip.x * 0.25 +
      (p.cheer ? Math.sin(now * 13) * 0.5 : 0),
    fy = 0.34 - run * 0.2 + p.cheer * 0.12 - p.sad * 0.32 - p.dive * 0.28;
  const n = Math.max(1, Math.ceil(dt / 0.01)),
    g = dt / n;
  for (let i = 0; i < n; i++) {
    m.txv += ((fx - m.tx) * 90 - m.txv * 8.5) * g;
    m.tx += m.txv * g;
    m.tyv += ((fy - m.ty) * 110 - m.tyv * 10) * g;
    m.ty += m.tyv * g;
  }
  d.tail.forEach((j, i) => {
    const wave = Math.sin(now * 3.1 - i * 0.7) * 0.05 * (1 + run);
    j.rotation.set(
      i ? m.ty + p.flail * 0.2 * Math.sin(now * 15 - i) : -1.75 + run * 0.12,
      0,
      (i ? 0.16 : 0.42) * -m.tx - m.txv * 0.008 * i + wave,
    );
  });
  d.ribbons.forEach((r, i) => {
    r.rotation.set(
      0.25 + run * (0.85 + 0.2 * Math.sin(now * 16 + i * 2)) + p.flail,
      0,
      (i ? 1 : -1) * 0.18 - m.txv * 0.03 + 0.06 * Math.sin(now * 3 + i),
    );
  });
}
