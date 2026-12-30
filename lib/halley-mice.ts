// Halley's Backhand: the Twins, sculpted: one mouse twice, in the two colours of one plate, and a ladder between them for a racket. They
// swing it together, one a breath behind the other. Pull them apart and it comes in two, and each runs off with his half.
import * as T from 'three/webgpu';
import { Body, type Lay, type Poses } from './halley-body.js';
import {
  clamp,
  joint,
  lerp,
  skin,
  type Kiln,
  type Pose,
  type Rig,
} from './halley-figures.js';
import type { Look } from './halley-coat.js';

const look = (tone: number, iris: string, lid: string, line: string): Look => ({
  tone,
  eye: ['#cfd6e4', '#ffffff', '#0a0f1e'],
  ball: 1,
  pupil: [0.32, 0.4],
  iris: [iris, 1.6],
  gaze: [0.16, -0.02],
  lid: [lid, line],
  mouth: [0.02, 0.1, 0.505, 0.03, 0.01, 0.06],
});
const POSES: Poses = {
  stand: { spine: [0.03], head: [0.02] },
  breath: { spine: [-0.015], head: [0.015], ear: [0, 0, 0.03] },
  run: { hips: [0.14], spine: [0.12], head: [-0.2], ear: [-0.3, 0, -0.1] },
  stride: { hips: [0, -0.18, 0.05], spine: [0, 0.14, -0.05] },
  fly: { '+hips': [0, 0.02] },
  land: { '+hips': [0, -0.08], spine: [0.2], head: [0.35], ear: [0.5] },
  cock: {
    '+hips': [0.01, -0.05, -0.06],
    hips: [-0.12, 0.35],
    spine: [-0.2, 0.3],
    head: [0.16, -0.45],
    ear: [-0.25],
  },
  thru: {
    '+hips': [-0.02, 0.02, 0.14],
    hips: [0.2, -0.3],
    spine: [0.36, -0.3],
    head: [-0.25, 0.35],
    ear: [-0.7],
  },
  at: {
    hit: {
      '+hips': [0, -0.04, 0.06],
      spine: [0.18],
      head: [0.08],
      ear: [-0.35],
    },
    strain: {
      '+hips': [0, -0.1, -0.02],
      hips: [0.22],
      spine: [0.35],
      head: [-0.1],
      ear: [-0.7, 0, -0.2],
    },
    puff: {
      '+hips': [0, 0.02],
      spine: [-0.25],
      head: [0.2],
      ear: [0.1, 0, 0.2],
    },
    flop: { spine: [-0.15], head: [-0.75], ear: [0.6] },
    scared: {
      '+hips': [0, -0.08, -0.04],
      spine: [0.22],
      '+head': [0, -0.03],
      head: [0.05],
      ear: [-0.6, 0, -0.45],
    },
    daze: { spine: [0.05], head: [0.1], ear: [0.2, 0, -0.5] },
    tangle: { '+hips': [0, -0.05], spine: [0.1], ear: [-0.2] },
    topple: { spine: [0.15], head: [0.4], ear: [-0.4] },
    dazzle: { spine: [-0.12, 0.35], head: [0.3, 0.5], ear: [-0.5, 0, -0.3] },
    wrap: { spine: [0.3], head: [0.2] },
    wind: { hips: [0, -0.3], spine: [0, -0.4], head: [0, 0.6] },
    // each leans out his own way with his half and looks across at the other
    split: {
      '+hips': [0.06, -0.05],
      hips: [0, 0.35, -0.16],
      spine: [-0.05, 0.3, -0.22],
      head: [-0.05, -1.15, 0.2],
      ear: [0.1, 0, 0.2],
    },
    lifted: {
      '+hips': [0, 0.03],
      spine: [-0.05],
      head: [0.25, 0, 0.14],
      ear: [0.2],
    },
    happy: {
      '+hips': [0, 0.02],
      spine: [-0.16],
      head: [-0.1],
      ear: [0.1, 0, 0.2],
    },
    // back to back
    sad: {
      '+hips': [0, -0.05],
      hips: [0, 0.35],
      spine: [0.32, 0.2],
      head: [0.35, 0.1],
      ear: [0.75, 0, -0.5],
    },
    thrown: { spine: [0.25], head: [-0.45], ear: [-0.8] },
    guess: {
      hips: [0.05, -0.3, 0.1],
      spine: [0.05, -0.2, 0.14],
      head: [0, -0.2, -0.16],
    },
    lean: { hips: [0, 0, 0.1], spine: [0, 0, 0.18], head: [0, 0, -0.25] },
    posed: { hips: [0, 0.2], spine: [0, 0.08, -0.06], head: [0, -0.25, 0.14] },
  },
  shake: [
    ['strain', 30, { spine: [0, 0.05, 0.05], head: [0, 0.07] }],
    ['scared', 34, { spine: [0, 0, 0.03], ear: [0.1] }],
    ['daze', 5, { spine: [0, 0, 0.14], head: [0, 0, 0.3] }],
    ['daze', 5, { spine: [0.08], head: [0.25] }, 1.57],
    ['tangle', 17, { spine: [0, 0.16, 0.16], head: [0, -0.2] }],
    ['flop', 13, { head: [0, 0.2], spine: [0, 0.06] }],
    ['topple', 14, { head: [0, 0.2], hips: [0, 0, 0.1] }],
    ['split', 15, { spine: [0.08], hips: [0, 0, 0.05] }],
    [
      'happy',
      9,
      { spine: [0, 0, 0.12], hips: [0, 0, 0.06], head: [0, 0, -0.16] },
    ],
    ['thrown', 17, { spine: [0, 0.2], head: [0.15] }],
    ['sad', 1.8, { head: [0.04, 0.08] }],
  ],
};
/** what the paws do when they let go of the ladder */
const FREE: [keyof Pose, Lay][] = [
    ['happy', { upperL: [-0.2, 0, 2.3], foreL: [0, 0, 0.35] }],
    [
      'thrown',
      { upperL: [-0.3, 0, 1.5], foreL: [0, 0, 0.4], upperR: [0.4, 0, 1.3] },
    ],
    ['flop', { upperL: [-2.0, 0, 0.6], upperR: [-1.8, 0, 0.6] }],
    ['topple', { upperL: [-0.9, 0, 1.0], upperR: [-0.9, 0, 1.0] }],
    ['daze', { upperL: [0.1, 0, 0.3], upperR: [0.1, 0, 0.3] }],
    ['dazzle', { upperL: [-1.9, -0.4, 0.2], foreL: [-1.0, -0.9] }],
    ['sad', { upperL: [0.15, 0, 0], foreL: [-0.2] }],
    ['posed', { upperL: [0.3, 0, 0.75], foreL: [-0.5, -0.9, -0.9] }],
  ],
  TAIL = ['tail1', 'tail2', 'tail3', 'tail4'];
const A = new T.Vector3(),
  B = new T.Vector3(),
  M = new T.Matrix4(),
  ARM = ['L', 'R'].map((s) => ['upper' + s, 'fore' + s, 'hand' + s]);

export function mice(kiln: Kiln): Rig {
  const root = new T.Group(),
    k = 1,
    BIG = 1.3,
    body = joint(root, 0, 0, 0);
  root.rotation.order = 'YXZ';
  const wood = skin('#b98a5a', { lit: true }),
    rung = skin('#e8d6b4', { lit: true }),
    l = [-1, 1].map((s, i) => {
      const at = joint(body, s * 2.5, 0, 0),
        b = new Body({
          name: i ? 'twin2' : 'twin',
          look: i
            ? look(0.85, '#3f86ff', '#dfe4ee', '#2a3f86')
            : look(1.07, '#1f58c8', '#3b62c4', '#101c44'),
          kiln,
          big: BIG,
          grow: k * 1.15,
          show: 0.5,
          mind: {
            lid: 0.06,
            slant: i ? 0.1 : 0.45,
            brow: [0.024, 0.45],
            jaw: 0.03,
            glum: 0.024,
            glad: 0.008,
          },
          poses: POSES,
          step: {
            home: [
              [0.21, 0.06],
              [-0.21, 0.06],
            ],
            far: 2.5,
            down: 0.42,
            lift: 0.5,
          },
        });
      at.add(b.d.frame);
      return { s, at, b, w: new T.Vector3() };
    });
  // the ladder: two rails with round ends and rungs between them; in two halves
  const bar = joint(body, 0, 1.1, 0.75),
    half = [-1, 1].map((s) => {
      const j = joint(bar, s * 1.25, 0, 0),
        put = (g: T.BufferGeometry, m: T.Material, x: number, y: number) => {
          const q = new T.Mesh(g, m);
          q.position.set(x, y, 0);
          q.castShadow = true;
          j.add(q);
          return q;
        };
      for (const y of [-0.3, 0.3])
        put(
          new T.CapsuleGeometry(0.075, 2.38, 5, 10).rotateZ(Math.PI / 2),
          wood,
          0,
          y,
        );
      for (let i = 0; i < 4; i++)
        put(
          new T.CapsuleGeometry(0.05, 0.56, 4, 8),
          rung,
          -s * (1.02 - i * 0.6),
          0,
        );
      return j;
    });
  let hold = 1;
  return {
    root,
    body,
    mat: l[0].b.face.mat,
    k,
    tall: 2.3,
    mid: 0,
    hop: 0,
    move(p) {
      const { dt, t } = p,
        gap = p.split * 0.95,
        let0 = Math.max(
          p.thrown,
          p.flop,
          p.topple,
          p.happy * 0.95,
          p.daze,
          p.dazzle,
          p.sad * 0.95,
          p.posed,
        );
      hold += (1 - Math.min(1, let0) - hold) * (1 - Math.exp(-14 * dt));
      body.position.y += p.flop * 0.42 + p.topple * 0.25;
      body.position.z += p.flop * -0.7 + p.topple * 0.7;
      const S = l[0].b.S,
        w = S.to('ladder', p.thru - p.cock, 30, 0.5, dt),
        back = Math.max(0, -w),
        out = Math.max(0, w),
        turn = back * 0.22 * p.side - out * 0.2 * p.side,
        down = Math.max(p.sad, p.posed * 0.75, p.flop, p.daze * 0.6);
      bar.position.set(
        0,
        1.08 +
          p.strain * 0.45 +
          p.hit * 0.15 +
          p.scared * 0.35 +
          p.puff * 0.55 +
          p.happy * 0.1 +
          out * 0.35 +
          back * 0.1 -
          down * 0.62 +
          Math.sin(t * 2.1) * 0.02,
        0.8 +
          p.hit * 0.35 * (1 - p.thru) +
          out * 0.4 -
          back * 0.22 -
          p.strain * 0.05 -
          p.posed * 0.1,
      );
      bar.rotation.set(
        -out * 0.9 +
          back * 0.7 -
          p.strain * 0.35 -
          p.puff * 0.4 +
          p.lifted * 0.7 +
          down * 0.35,
        turn,
        p.lean * -0.12 +
          p.guess * -0.08 +
          Math.sin(t * 27) * 0.03 * p.strain +
          Math.sin(t * 16) * 0.12 * p.tangle,
      );
      half.forEach((j, i) => {
        const s = i ? 1 : -1;
        j.position.x = s * lerp(1.25 + gap * 0.75, 0.56, p.posed);
        // fallen: the two ends stick up out of the floor, for everybody to see
        j.position.y =
          p.thrown * Math.sin(t * 9 + i * 2) * 0.4 + p.split * p.flop * 0.95;
        j.scale.x = lerp(1, 0.42, p.posed);
        j.rotation.z =
          s * (p.split * 0.42 + p.thrown * 0.7 + p.strain * 0.05) +
          s * p.split * p.flop * 0.5 +
          Math.sin(t * 15 + i * 2) * 0.1 * p.split;
        j.rotation.y = -s * p.split * 0.3;
      });
      l.forEach(({ s, at, b, w: own }, i) => {
        // for the portrait they come close together
        const lone = p.split * 0.25 + p.happy * 0.3,
          x = lerp(s * 2.42 + gap * s * 0.75, s * 0.74, p.posed),
          jump = p.happy * Math.abs(Math.sin(t * 9 + i * 1.5)) * 0.35;
        at.position.set(x, (b.feet!.bob * 0.16 + jump) * (1 - b.loose), 0);
        at.rotation.z = p.thrown * Math.sin(t * 11 + i * 2.4) * 0.3;
        const c = Math.cos(root.rotation.y),
          n = Math.sin(root.rotation.y),
          big = root.scale.x;
        own.set(
          root.position.x + x * c * big,
          0,
          root.position.z - x * n * big,
        );
        b.yaw = root.rotation.y;
        // both do the same, but the other way round, and one of them is always a little behind
        const q: Pose = {
          ...p,
          side: s * p.side,
          guess: p.guess,
          lx: p.lx - s * 0.12 * (1 - p.split),
          up: p.up,
        };
        b.begin(q, own, b.yaw, i * 0.37);
        // whatever has a side in it is made for the one on his own left: the other has it mirrored
        if (s < 0)
          for (const key of ['split', 'sad', 'dazzle', 'posed'] as const) {
            const v = POSES.at[key]!;
            b.lay(v, -q[key]).lay(v, q[key], -1);
          }
        for (const [key, v] of FREE)
          b.lay(v, (q[key] as number) * (1 - hold), s);
        const x0 = clamp(q.lx * 1.3, -0.6, 0.6) * (1 - p.daze) * (1 - p.split);
        b.turn('head', clamp(-p.ly * 0.45, -0.22, 0.22), x0);
        const E = b.S.to(
          'ears',
          b.back * 0.5 - b.fly * b.run * 0.35 - Math.abs(p.vx) * 0.015,
          15,
          0.2,
          dt,
        );
        b.turn('earL', E, 0, 0).turn('earR', E * 0.9, 0, 0);
        let y = -p.vx * 0.04 + Math.sin(b.t * 2.3) * 0.12 + b.blow[0] * 0.3,
          z =
            p.scared * 0.5 -
            p.happy * 0.2 +
            p.sad * 0.5 +
            b.back * 0.5 -
            p.thrown * 0.4;
        TAIL.forEach((n, f) => {
          y = b.S.to(
            'ty' + f,
            y + Math.sin(b.t * 2.3 - f) * 0.05,
            11 - f,
            0.25,
            dt,
          );
          z = b.S.to('tz' + f, z, 11 - f, 0.25, dt);
          b.turn(n, 0, y * 0.7, -z * 0.45 * (f ? 1 : 0.6));
        });
        b.mind(q, { gape: p.split * 0.7 + lone * 0.2 });
        b.done();
        // both paws on the rail
        if (hold > 0.01) {
          half[i].updateWorldMatrix(true, false);
          b.d.frame.updateWorldMatrix(true, false);
          M.copy(b.d.frame.matrixWorld).invert();
          ARM.forEach((a, h) => {
            const e = h ? -1 : 1,
              inner = e !== s,
              J = b.d.j[a[2]];
            A.set(s * (inner ? 0.86 : 1.24), 0.3, 0)
              .applyMatrix4(half[i].matrixWorld)
              .applyMatrix4(M);
            // the wrist lies behind the rail
            A.z -= 0.07;
            A.y -= 0.02;
            A.lerp(J.at, 1 - hold);
            b.d.limb(a, A, B.set(e * 0.9, -0.7, -0.4), 1.55);
          });
        }
        b.legs(q, root.position.y - p.up, {
          ankle: 0.14,
          out: 0.3,
          most: 1.35,
          knee: [0.3, 0.1, 1],
          kick: 1.1,
          prone: 0.12,
          supine: 0.22,
        });
      });
    },
  };
}
