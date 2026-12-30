// Halley's Backhand: Dora and Enzo. Sculpted, painted, and moved by hand: the feet stand where they were put, the weight goes from the
// hips up through the back into the shoulder, and the bat is always in a paw: every way of holding it says where the grip is and which
// way the bat points, and the nearer arm follows (both arms, when it is in front of her).
import * as T from 'three/webgpu';
import { uniform, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { type N, clamp, joint, skin, sphere } from './halley-figures.js';
import { coat, type Face, type Look } from './halley-coat.js';
import { Doll, Feet, Swing, model } from './halley-model.js';
import { plume, type Plume } from './halley-plume.js';

type V3 = [number, number, number];
const v3 = (a: V3) => new T.Vector3(...a),
  smooth = (a: number, b: number, v: number) => {
    const u = clamp((v - a) / (b - a), 0, 1);
    return u * u * (3 - 2 * u);
  };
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

/** how large the sculpted figure (1.8 high) stands in the units these poses are given in, and where its middle is */
export const BIG = 1.86;
const MID = 0.9 * BIG;
const WHO: Record<
  'dora' | 'enzo',
  { fur: string; tip: string; kit: string; rump: V3; home: number; look: Look }
> = {
  dora: {
    fur: '#f2e4d4',
    tip: '#fbf1e4',
    kit: '#d01230',
    rump: [0.01, -0.44, -0.27],
    home: 0.215,
    look: {
      eye: ['#3a0210', '#c20a2c', '#12000a'],
      ball: 1.02,
      pupil: [0.44, 0.5],
      lid: ['#ecdccb', '#3a1d18'],
      mouth: [0.012, 0.112, 0.296, 0.05, 0, 0.075],
      teeth: 0.026,
    },
  },
  enzo: {
    fur: '#8a8184',
    tip: '#625c62',
    kit: '#f3a32a',
    rump: [-0.04, -0.42, -0.3],
    home: 0.225,
    look: {
      eye: ['#120c0c', '#4a2c20', '#050304'],
      ball: 1.0,
      pupil: [0.56, 0.6],
      lid: ['#8f8587', '#2a2224'],
      mouth: [-0.03, 0.105, 0.247, 0.045, 0, 0.075],
      teeth: 0.026,
    },
  },
};
export interface Chin {
  root: T.Group;
  body: T.Group;
  doll: Doll;
  face: Face;
  plume: Plume;
  feet: Feet;
  bat: T.Group;
  blade: T.Group;
  /** what carries the big pan */ neck: T.Group;
  springs: T.Object3D[];
  glow: { value: number };
  swing: Swing;
  rump: V3;
  /** what has to remember where it was */ m: {
    grip: T.Vector3;
    dir: T.Vector3;
    face: T.Vector3;
    free: T.Vector3[];
    tx: number;
    txv: number;
    ty: number;
    tyv: number;
    hy: number;
    hx: number;
    open: number;
    lid: number;
    low: number;
    slant: number;
    wide: number;
    browY: number;
    browZ: number;
    smile: number;
    dizzy: number;
    up: number;
    loose: number;
    lean: number;
  };
}
export function chin(name: 'dora' | 'enzo'): Chin {
  const o = WHO[name],
    burn = name === 'dora',
    m = model(name)!,
    root = new T.Group(),
    body = joint(root, 0, 0, 0),
    face = coat(m, { look: o.look, char: burn, size: BIG }),
    doll = new Doll(m, face.mat);
  root.rotation.order = 'YXZ';
  doll.frame.scale.setScalar(BIG);
  doll.frame.position.y = MID;
  body.add(doll.frame);
  const tail = plume(o.fur, o.tip, burn),
    at = doll.hang('hips');
  tail.root.position.set(...o.rump);
  at.add(tail.root);
  // ---- the bat: grip at zero, the blade along +y, its face to +z ----
  const glow = uniform(0),
    metal = skin('#ffe6bd'),
    kit = skin(o.kit);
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
  // the big pan's head is further out: a stouter neck and a steel collar carry it
  const neck = joint(bat, 0, 0, 0);
  lump()
    .add(
      new T.CylinderGeometry(0.1, 0.085, 0.5, 10),
      skin('#4a3428', { plain: true }),
      [0, 0.34, 0],
    )
    .add(
      new T.CylinderGeometry(0.17, 0.125, 0.17, 12),
      skin('#5a616e', { rough: 0.35, plain: true }),
      [0, 0.54, 0],
    )
    .to(neck);
  neck.visible = false;
  // spring boots: a shell round the sculpted foot, and three coils under it that she stands on
  const springs = ['footL', 'footR'].map((n, i) => {
    const q = joint(doll.hang(n), (i ? -1 : 1) * 0.29, -0.815, 0.05),
      steel = skin('#5a616e', { rough: 0.35, plain: true }),
      coil = lump();
    q.scale.setScalar(1 / BIG);
    q.rotation.y = (i ? -1 : 1) * 0.16;
    lump()
      .add(
        sphere,
        skin('#e8edf6', { rough: 0.3, plain: true }),
        [0, 0.02, 0],
        [0.385, 0.245, 0.5],
      )
      .add(
        new T.CylinderGeometry(0.3, 0.3, 0.05, 20),
        kit,
        [0, -0.17, 0],
        [1, 1, 1.3],
      )
      .to(q);
    for (let k = 0; k < 3; k++)
      coil.add(
        new T.TorusGeometry(0.2, 0.034, 6, 16).rotateX(Math.PI / 2 + 0.12),
        steel,
        [0, -0.21 - k * 0.075, 0],
      );
    coil.to(q);
    q.visible = false;
    return q;
  });
  return {
    root,
    body,
    doll,
    face,
    plume: tail,
    feet: new Feet(
      [
        [o.home * BIG * 0.68, -0.02],
        [-o.home * BIG * 0.68, -0.02],
      ],
      1.9,
      0.34,
      0.3,
    ),
    bat,
    blade,
    neck,
    springs,
    glow,
    swing: new Swing(),
    rump: o.rump,
    m: {
      grip: new T.Vector3(0.9, 0.9, 0.2),
      dir: new T.Vector3(0.6, 0.6, 0),
      face: new T.Vector3(0, 0, 1),
      free: [new T.Vector3(0.9, 1, 0.3), new T.Vector3(-0.9, 1, 0.3)],
      tx: 0,
      txv: 0,
      ty: 0,
      tyv: 0,
      hy: 0,
      hx: 0,
      open: 0,
      lid: 0,
      low: 0,
      slant: 0,
      wide: 1,
      browY: 0,
      browZ: 0,
      smile: 0,
      dizzy: 0,
      up: 0,
      loose: 0,
      lean: 0,
    },
  };
}

/** a way of holding the bat: where the grip is, which way it points, which way its face looks. Given for the bat on her +x side */
type Hold = [V3, V3, V3];
const HOLD: Record<HoldName, Hold> = {
  /** at rest, and running */
  carry: [
    [0.98, 1.14, 0.42],
    [0.62, 0.72, 0.12],
    [-0.1, 0, 1],
  ],
  /** drawn back for the stroke */
  back: [
    [1.06, 1.42, -0.42],
    [0.72, 0.62, -0.42],
    [0.3, 0.05, 0.95],
  ],
  /** the comet is on it */
  meet: [
    [0.62, 1.02, 0.98],
    [-0.42, 0.84, 0.24],
    [0, 0, 1],
  ],
  /** and through, up over the shoulder on the other side */
  follow: [
    [0.86, 1.92, 0.56],
    [0.74, 0.6, -0.34],
    [0.6, 0.1, 0.7],
  ],
  /** up behind the head */
  cock: [
    [1.02, 2.34, -0.34],
    [0.1, 0.55, -0.8],
    [0, 0.9, 0.4],
  ],
  slam: [
    [0.42, 1.3, 1.08],
    [-0.1, -0.3, 0.94],
    [0, -0.94, -0.35],
  ],
  /** held up like a shield, both paws on it */
  shield: [
    [0.16, 0.86, 0.94],
    [-0.12, 0.98, 0.08],
    [0, 0, 1],
  ],
  /** flat out: she lies on her front, so up is forward */
  reach: [
    [0.72, 2.62, 0.34],
    [0.06, 0.98, 0.1],
    [0, -0.1, 1],
  ],
  cheer: [
    [1.06, 2.56, 0.14],
    [0.18, 0.98, 0],
    [0, 0, 1],
  ],
  droop: [
    [0.86, 0.86, 0.36],
    [0.45, -0.34, 0.72],
    [0, 1, 0.1],
  ],
  /** crushed: the bat across her chest, pushed back at her */
  crush: [
    [0.52, 1.18, 0.84],
    [-0.62, 0.72, 0.1],
    [0, 0.1, 1],
  ],
};
/** what the body does with it: hips turned, back turned over them, bent, leaning over; weight forward; down in the knees; the shoulder
 *  brought up. Towards the bat's side is + */
type Bodily = [number, number, number, number, number, number, number];
const BODY: Record<HoldName, Bodily> = {
  carry: [0.1, 0.08, 0.06, 0, 0, 0.02, 0],
  back: [0.42, 0.62, 0.02, -0.1, -0.09, 0.07, 0.03],
  meet: [-0.22, -0.18, 0.2, 0.06, 0.12, 0.05, 0],
  follow: [0.34, 0.5, -0.08, 0.12, 0.1, -0.01, 0.05],
  cock: [0.36, 0.42, -0.3, -0.22, -0.08, 0.05, 0.08],
  slam: [-0.2, -0.2, 0.62, 0.05, 0.14, 0.09, 0],
  shield: [0, 0, 0.16, 0, 0.08, 0.12, 0.02],
  reach: [0.1, 0.14, -0.16, 0, 0, 0, 0.05],
  cheer: [0.05, 0.1, -0.2, -0.1, 0, -0.02, 0.06],
  droop: [0, 0, 0.36, 0.04, -0.02, 0.04, -0.03],
  crush: [-0.1, -0.12, -0.32, 0, -0.1, 0.1, 0.03],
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
  /** 0 to 1 */ run: number;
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
  mood: Mood;
  /** how high the feet are off the floor */ up: number;
  boots?: boolean;
}
export type Mood =
  | 'calm'
  | 'keen'
  | 'glad'
  | 'shock'
  | 'grit'
  | 'sad'
  | 'dizzy';
/** the mouth, the lid from above, the cheek from below, the slant of the lids, the pupil, the brows (up, frown), the corners */
const MOOD: Record<
  Mood,
  [number, number, number, number, number, number, number, number]
> = {
  calm: [0, 0.05, 0, 0, 1, 0, 0, 0.1],
  keen: [0.2, 0.02, 0, 0.15, 1.08, 0.15, 0.12, 0.3],
  glad: [0.95, 0.1, 0.5, -0.1, 1.05, 0.75, -0.2, 1],
  shock: [1, -0.1, 0, -0.1, 0.62, 1, -0.3, -0.8],
  grit: [0.32, 0.3, 0.16, 0.95, 0.95, -0.5, 0.75, -0.5],
  sad: [0.34, 0.42, 0, -0.75, 1.42, 0.35, -0.85, -1],
  dizzy: [0.45, 0.06, 0, 0, 1, 0.3, -0.3, -0.7],
};
const A = new T.Vector3(),
  B = new T.Vector3(),
  C = new T.Vector3(),
  X = new T.Vector3(),
  Y = new T.Vector3(),
  Z = new T.Vector3(),
  M4 = new T.Matrix4(),
  QF = new T.Quaternion(),
  Q1 = new T.Quaternion(),
  Q2 = new T.Quaternion(),
  EU = new T.Euler();
const ARM = [
    ['upperL', 'foreL', 'handL'],
    ['upperR', 'foreR', 'handR'],
  ],
  LEG = [
    ['thighL', 'footL'],
    ['thighR', 'footR'],
  ];
const side = (v: V3, s: number, o: T.Vector3) => o.set(v[0] * s, v[1], v[2]);
/** from the space the poses are given in to the figure's own */
const inside = (v: T.Vector3) => {
  v.y -= MID;
  return v.divideScalar(BIG);
};
/** every joint of one of them, for this frame */
export function pose(d: Chin, p: Moves) {
  const { now, dt, run } = p,
    m = d.m,
    S = d.swing,
    D = d.doll,
    k = (r: number) => 1 - Math.exp(-r * dt),
    s = p.side;
  // ---- where the feet are ----
  const root = d.root,
    yaw = root.rotation.y,
    // the bounce of a run is not a jump: her feet still take the floor
    air = p.up - d.feet.bob * 0.2 > 0.16 || p.dive > 0.35 || p.flail > 0.35;
  m.loose += ((air ? 1 : 0) - m.loose) * k(air ? 26 : 22);
  d.feet.update(
    dt,
    root.position.x,
    root.position.z,
    yaw,
    air,
    1 + p.stance * 0.42,
    p.stance * 0.16,
  );
  const step = d.feet.phase * Math.PI * 2,
    going = d.feet.run * (1 - m.loose);
  // down with a thump: it goes from the knees up the back into the head
  if (m.up > 0.3 && p.up < 0.12) S.push('knee', Math.min(9, 4 + m.up * 5));
  m.up = Math.max(p.up, m.up - dt * 9);
  if (p.up < 0.05) m.up = 0;
  const knee = clamp(S.to('knee', 0, 21, 0.42, dt), -0.4, 1),
    back = clamp(S.to('back', knee, 26, 0.5, dt), -0.5, 1),
    nod = clamp(S.to('nod', back, 24, 0.45, dt), -0.6, 1);
  // ---- the body behind the bat: the hips go first, the back after them, the shoulder last ----
  const b = BODY[p.hold],
    q0 = p.bat || p.hold !== 'carry' ? 1 : 0.4,
    w = 9 + p.quick * 0.62,
    hipY = S.to('hipY', b[0] * s * q0, w * 1.25, 0.72, dt),
    spY = S.to('spY', b[1] * s * q0, w, 0.62, dt),
    spX = S.to('spX', b[2] + p.sad * 0.12, w, 0.66, dt),
    spZ = S.to('spZ', -b[3] * s, w * 0.9, 0.62, dt),
    fwd = S.to('fwd', b[4], w, 0.8, dt),
    low = S.to('low', b[5], w * 0.9, 0.7, dt),
    lift = S.to('lift', b[6], w * 0.8, 0.6, dt),
    breath = Math.sin(now * 2.6) * (1 - run) * 0.5;
  D.rest();
  const hop = d.feet.bob * 0.06 * going;
  D.move(
    'hips',
    -0.02 * Math.sin(step) * going,
    -(low + Math.max(-0.1, knee) * 0.13) + hop,
    fwd,
  );
  D.turn(
    'hips',
    0.1 * going,
    hipY + 0.16 * Math.sin(step) * going,
    0.07 * Math.sin(step) * going,
  );
  D.turn(
    'spine',
    spX + 0.12 * going + back * 0.42 - breath * 0.02 - p.flail * 0.2,
    spY - 0.3 * Math.sin(step) * going,
    spZ - 0.06 * Math.sin(step) * going + p.flail * 0.18 * Math.sin(now * 16),
  );
  D.size('spine', 1);
  // ---- head ----
  m.hy += (clamp(p.yaw, -1.15, 1.15) - m.hy) * k(13);
  m.hx += (clamp(p.pitch, -0.6, 0.55) - m.hx) * k(13);
  D.turn(
    'head',
    m.hx * 0.85 + p.sad * 0.3 - p.dive * 0.62 + nod * 0.5 - spX * 0.55,
    clamp(m.hy - spY - hipY, -1.25, 1.25),
    (p.mood === 'dizzy' ? Math.sin(now * 8) * 0.2 : 0) -
      spZ * 0.7 +
      0.05 * Math.sin(step) * going -
      0.05 * s * (p.mood === 'keen' ? 1 : 0),
  );
  const flap = Math.sin(step * 2) * 0.1 * going;
  for (const [n, e] of [
    ['earL', 1],
    ['earR', -1],
  ] as const) {
    const turnV = S.to('t' + n, m.hy - spY, 13, 0.3, dt) - (m.hy - spY),
      x = S.to(
        'x' + n,
        -clamp(p.ear, -0.6, 1.4) * 0.42 -
          p.sad * 0.25 +
          flap +
          0.03 * Math.sin(now * 1.9 + e),
        e > 0 ? 19 : 17,
        0.32,
        dt,
      ),
      z = S.to(
        'z' + n,
        p.sad * 0.75 + Math.max(0, p.ear) * 0.1 - p.cheer * 0.12 + nod * 0.4,
        e > 0 ? 16 : 18,
        0.3,
        dt,
      );
    D.turn(n, clamp(x, -0.75, 0.4), turnV * 0.4, -e * clamp(z, -0.3, 0.95));
  }
  // ---- face ----
  const M = MOOD[p.mood],
    tick = (now * 0.27 + (d.rump[0] < 0 ? 0.4 : 0)) % 1,
    blink = (p.mood === 'calm' || p.mood === 'keen') && tick < 0.03 ? 1 : 0,
    e = k(18);
  m.open += (M[0] - m.open) * e;
  m.lid += (Math.max(M[1], blink) - m.lid) * k(blink || m.lid > 0.6 ? 55 : 18);
  m.low += (M[2] - m.low) * e;
  m.slant += (M[3] - m.slant) * e;
  m.wide += (M[4] - m.wide) * e;
  m.browY += (M[5] - m.browY) * e;
  m.browZ += (M[6] - m.browZ) * e;
  m.smile += (M[7] - m.smile) * e;
  m.dizzy += ((p.mood === 'dizzy' ? 1 : 0) - m.dizzy) * k(10);
  const chew = p.mood === 'glad' ? 0.12 * Math.sin(now * 15) : 0,
    F = d.face,
    open = clamp(m.open + chew * m.open, 0, 1.1);
  F.open.value = open;
  F.smile.value = m.smile;
  F.wide.value = m.wide;
  F.dizzy.value = m.dizzy;
  F.spin.value = now * 8;
  F.lids.set(m.lid, m.lid, m.low, m.slant);
  const lx = clamp(p.yaw * 1.1 - m.hy * 0.4, -1, 1),
    ly = clamp(-p.pitch * 1.6, -0.9, 0.9);
  F.look.x += (lx - F.look.x) * k(24);
  F.look.y += (ly - F.look.y) * k(24);
  D.move('browL', 0, m.browY * 0.026, 0.004);
  D.move('browR', 0, m.browY * 0.026, 0.004);
  D.turn('browL', 0, 0, m.browZ * 0.42);
  D.turn('browR', 0, 0, -m.browZ * 0.42);
  D.move('jaw', 0, -open * 0.03, -open * 0.006);
  // the sculpted smile: its corners go down with the mood
  const glum = Math.max(0, -m.smile) * 0.034 - Math.max(0, m.smile) * 0.006;
  D.move('lipL', 0, -glum, 0);
  D.move('lipR', 0, -glum, 0);
  for (const [n, e] of [
    ['upperL', 1],
    ['upperR', -1],
  ] as const)
    D.move(n, 0, lift * (s === e ? 1 : 0.35) + p.cheer * 0.03, 0);
  D.apply();
  // ---- the bat ----
  const h = HOLD[p.hold],
    q = k(p.quick);
  m.grip.lerp(side(h[0], s, A), q);
  // it goes round her, never through her
  if (m.grip.y < 2.2) {
    const r = Math.hypot(m.grip.x, m.grip.z),
      need = 0.72;
    if (r < need && r > 0.01)
      m.grip.z +=
        (Math.sqrt(Math.max(0, need * need - m.grip.x ** 2)) - m.grip.z) * 0.9;
  }
  m.dir.lerp(side(h[1], s, A), q);
  m.face.lerp(side(h[2], s, A), q);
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
  d.bat.position.y +=
    hop * BIG + 0.05 * Math.sin(step * 2) * going - knee * 0.1;
  // ---- the paws: the nearer one never lets go; the other comes to it in front ----
  const near = m.grip.x >= 0 ? 0 : 1,
    both =
      p.hold === 'shield' || p.hold === 'crush' || p.hold === 'slam'
        ? 1
        : p.hold === 'meet'
          ? 0.75
          : smooth(0.5, 0.2, Math.abs(m.grip.x));
  for (const i of [1 - near, near]) {
    const e = i ? -1 : 1,
      c = step + (i ? 0 : Math.PI),
      G = A;
    // a free paw: swings as she runs, balances the stroke, goes up when she cheers, waves when she flies
    G.set(
      e * (0.98 - going * 0.1),
      1.12 + going * (0.12 + 0.2 * Math.sin(c)) + breath * 0.03,
      0.3 + going * 0.52 * Math.sin(c),
    );
    if (p.bat && i !== near) {
      const wind = p.hold === 'back' || p.hold === 'cock' ? 1 : 0;
      if (wind) G.lerp(C.set(e * 0.86, 1.62, 0.78), 0.9);
      if (p.hold === 'follow') G.lerp(C.set(e * 1.02, 1.16, -0.34), 0.8);
    }
    G.lerp(C.set(e * 0.78, 0.92, 0.5), p.sad * 0.8);
    G.lerp(C.set(e * 0.8, 2.5, 0.42), p.dive);
    G.lerp(
      C.set(e * 1.02, 2.5 + 0.1 * Math.sin(now * 13 + i * 2), 0.2),
      p.cheer,
    );
    G.lerp(
      C.set(
        e * (1.22 + 0.1 * Math.sin(now * 17 + i)),
        1.95 + 0.5 * Math.sin(now * 21 + i * 2.2),
        0.2 + 0.4 * Math.cos(now * 19 + i),
      ),
      p.flail,
    );
    const held = p.bat ? (i === near ? 1 : both) : 0;
    B.copy(d.bat.position);
    if (i !== near) B.addScaledVector(Y, -0.2);
    const f = m.free[i];
    f.lerp(G, k(p.flail > 0.3 ? 30 : Math.max(11, p.quick * 0.8)));
    const to = C.copy(f).lerp(B, held).clone();
    inside(to);
    const J = D.j[ARM[i][0]];
    // the wrist stops short of it: the palm is what holds
    X.copy(to).sub(J.at).normalize();
    to.addScaledVector(X, -0.075);
    const short = D.limb(ARM[i], to, C.set(e * 0.75, -0.7, -0.35), 1.36);
    if (held === 1 && i === near && short > 0) {
      // out of reach: the bat stays in the paw
      d.bat.position.addScaledVector(X, -short * BIG);
      m.grip.addScaledVector(X, -short * BIG * 0.5);
    }
  }
  // ---- legs: each foot where it stands, or loose in the air ----
  const boot = p.boots ? 0.23 : 0;
  d.body.position.y = boot;
  D.frame.updateWorldMatrix(true, false);
  M4.copy(D.frame.matrixWorld).invert();
  D.frame.getWorldQuaternion(QF).invert();
  const floor = root.position.y - p.up,
    ankle = (0.16 * BIG + boot) * root.scale.x;
  d.feet.l.forEach((f, i) => {
    const e = i ? -1 : 1,
      J = D.j[LEG[i][1]],
      up = f.u ? Math.sin(Math.PI * f.u) : 0;
    A.set(f.x, floor + f.y + ankle, f.z).applyMatrix4(M4);
    // loose: they trail when she dives, kick when she flies, tuck when she jumps
    const c = now * 19 + i * 2.4;
    B.copy(J.at0);
    B.x += e * 0.02;
    B.y += p.dive > 0.35 ? 0.06 : 0.09 + p.flail * 0.09 * (1 + Math.sin(c));
    B.z += -p.dive * 0.2 + p.flail * 0.22 * Math.cos(c) - (i ? 0.09 : -0.03);
    A.lerp(B, m.loose);
    // heel first off the floor, toes up as it comes down
    const tip =
      (f.u ? 0.95 * (1 - f.u) * up - 0.4 * f.u * up : 0) * (going + 0.3);
    Q1.setFromEuler(EU.set(tip, yaw + e * (0.1 + p.stance * 0.2), 0, 'YXZ'));
    Q1.premultiply(QF);
    Q2.setFromEuler(
      EU.set(
        0.35 + p.dive * 0.9 + p.flail * 0.5 * Math.sin(c + 1),
        e * 0.1,
        0,
        'YXZ',
      ),
    );
    Q1.slerp(Q2, m.loose);
    D.limb(LEG[i], A, C.set(0, 0, 1), 1.7, Q1);
    d.springs[i].visible = !!p.boots;
  });
  // ---- the tail follows whatever she does, a little late ----
  const fx =
      -s * (0.5 + 0.1 * Math.sin(now * 2.1)) +
      Math.sin(step) * 0.5 * going -
      (hipY + spY) * 0.35 +
      (p.cheer ? Math.sin(now * 13) * 0.5 : 0),
    fy = 0.17 - going * 0.13 + p.cheer * 0.1 - p.sad * 0.2 - p.dive * 0.16;
  const n = Math.max(1, Math.ceil(dt / 0.01)),
    g = dt / n;
  for (let i = 0; i < n; i++) {
    m.txv += ((fx - m.tx) * 80 - m.txv * 7.5) * g;
    m.tx += m.txv * g;
    m.tyv += ((fy + knee * 0.2 - m.ty) * 100 - m.tyv * 9) * g;
    m.ty += m.tyv * g;
  }
  d.plume.j.forEach((j, i) => {
    const wave = Math.sin(now * 3.1 - i * 0.7) * 0.04 * (1 + going);
    j.rotation.set(
      i
        ? m.ty * (i > 4 ? -1.7 : 1) * 1.25 +
            p.flail * 0.2 * Math.sin(now * 15 - i)
        : -1.05 - going * 0.25 + p.sad * -0.5 - p.dive * 0.75,
      0,
      (i ? 0.13 : 0.34) * -m.tx - m.txv * 0.007 * i + wave,
    );
  });
}
