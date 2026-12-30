// Halley's Backhand: Low Tide, sculpted. Six legs that only know sideways, one claw that is far too big, and two eyes on stalks that
// arrive after the rest of her. The big claw does her talking.
import * as T from 'three/webgpu';
import { Body, rigOf, type Poses } from './halley-body.js';
import { clamp, type Kiln, type Rig } from './halley-figures.js';
import type { Look } from './halley-coat.js';

const LOOK: Look = {
  tone: 1.16,
  eye: ['#cfc39a', '#fff8e0', '#0d1a18'],
  ball: 1,
  pupil: [0.3, 0.42],
  iris: ['#1f7d74', 1.6],
  gaze: [0.18, -0.05],
  lid: ['#2f6b62', '#0f2b28'],
  mouth: [0, 0.27, -0.13, -0.07, 0.06, 0.11],
};
const POSES: Poses = {
  stand: {
    body: [0.03],
    arm1: [0, 0, 0.05],
    claw1: [0.05],
    eye1: [0, 0, -0.05],
    eye2: [0, 0, 0.05],
  },
  breath: {
    '+body': [0, 0.012],
    arm1: [0, 0, -0.04],
    arm2: [0, 0, 0.05],
    pinch1: [0, 0, 0.05],
  },
  land: {
    '+body': [0, -0.1],
    body: [0.1],
    arm1: [0, 0, 0.3],
    arm2: [0, 0, -0.3],
    eye1: [0.6],
    eye2: [0.6],
  },
  // on her own left: the small one, quick as a slap
  cock: {
    '+body': [0.05, 0, -0.06],
    body: [-0.1, 0.4, 0.08],
    arm2: [0.2, 0.7, 0.55],
    claw2: [-0.2, 0.3, 0.7],
    arm1: [-0.3, -0.2],
    eye1: [0, -0.3],
    eye2: [0, -0.3],
  },
  thru: {
    '+body': [0.02, 0.02, 0.12],
    body: [0.14, -0.45, 0.05],
    arm2: [-0.5, -1.0, 0.35],
    claw2: [-0.4, -0.9, 0.3],
    arm1: [0.3, 0.3, 0.2],
    eye1: [0, 0.3],
    eye2: [0, 0.3],
  },
  // on her own right: the big one, right over the top
  cockB: {
    '+body': [0.06, -0.05, -0.08],
    body: [-0.22, -0.35, -0.16],
    arm1: [0.25, -0.45, -0.75],
    claw1: [0.5, -0.2, -0.45],
    pinch1: [0, 0, -0.45],
    arm2: [-0.3, -0.2, -0.2],
    eye1: [0.2, 0.3],
    eye2: [0.2, 0.3],
  },
  thruB: {
    '+body': [-0.05, -0.04, 0.16],
    body: [0.3, 0.5, 0.1],
    arm1: [-0.55, 0.85, 0.25],
    claw1: [0.75, 0.4, 0.15],
    pinch1: [0, 0, 0.3],
    arm2: [0.2, 0.3, 0.4],
    eye1: [-0.7],
    eye2: [-0.7],
  },
  at: {
    hit: {
      '+body': [0, 0, 0.05],
      body: [0.1],
      arm1: [0, 0.6, 0.1],
      claw1: [0.25, 0.4],
      arm2: [0, -0.75, 0.15],
      claw2: [0, -0.8, 0.35],
      eye1: [-0.3],
      eye2: [-0.3],
    },
    strain: {
      '+body': [0, -0.1, 0.02],
      body: [0.22],
      arm1: [-0.1, 0.75, 0.05],
      claw1: [0.35, 0.45, 0.1],
      pinch1: [0, 0, -0.35],
      arm2: [-0.1, -0.95, 0.2],
      claw2: [-0.1, -0.9, 0.3],
      eye1: [0.35, 0, 0.25],
      eye2: [0.35, 0, -0.25],
    },
    puff: {
      '+body': [0, 0.08, -0.03],
      body: [-0.26],
      arm1: [0.1, -0.2, -0.5],
      claw1: [0.2, 0, -0.1],
      pinch1: [0, 0, -0.55],
      arm2: [0, 0, 0.9],
      claw2: [0, 0, 0.5],
      eye1: [0.2, 0, -0.2],
      eye2: [0.2, 0, 0.2],
    },
    // flat, and the big claw drops after her
    flop: {
      body: [-0.95],
      '+body': [0, -0.1],
      arm1: [-0.2, 0.4, 0.9],
      claw1: [0.6, 0, 0.5],
      arm2: [0, -0.4, -0.35],
      eye1: [0.8],
      eye2: [0.8],
    },
    scared: {
      '+body': [0, -0.08, -0.05],
      body: [-0.05],
      arm1: [-0.1, 0.95, 0],
      claw1: [0.3, 0.75, -0.15],
      arm2: [-0.4, -1.1, 0.4],
      claw2: [-0.4, -1.0, 0.6],
      '*eye1': [-0.1, -0.45, -0.1],
      '*eye2': [-0.1, -0.45, -0.1],
    },
    daze: {
      arm1: [0, 0, 0.35],
      claw1: [0.2, 0, 0.2],
      pinch1: [0, 0, 0.2],
      arm2: [0, 0, -0.3],
      body: [0.05],
    },
    tangle: {
      '+body': [0, -0.05],
      body: [0.05],
      arm1: [0, 0.2, -0.45],
      arm2: [0, 0, 0.6],
    },
    topple: {
      arm1: [-0.2, 0.3, -0.3],
      claw1: [0.3],
      pinch1: [0, 0, -0.4],
      arm2: [-0.2, -0.3, 0.6],
      eye1: [-0.6],
      eye2: [-0.6],
    },
    dazzle: {
      body: [-0.12, 0.3],
      '+body': [0, -0.03, -0.04],
      arm1: [-0.2, 1.0, -0.4],
      claw1: [0.55, 0.85, -0.2],
      arm2: [0, -0.3, 0.4],
      eye1: [-0.5, 0, -0.3],
      eye2: [-0.5, 0, -0.3],
    },
    wrap: {
      body: [0.1],
      arm1: [0, 0.9],
      claw1: [0.2, 0.6],
      arm2: [0, -1.0],
      claw2: [0, -0.8],
    },
    wind: {
      body: [0, -0.5],
      arm1: [0.2, -0.5, -0.4],
      claw1: [0.3, -0.2, -0.2],
      eye1: [0, 0.5],
      eye2: [0, 0.5],
    },
    split: { arm1: [0, 0, -0.25], arm2: [0, 0, 0.6] },
    // with the tip of the small one
    lifted: {
      '+body': [0, 0.05],
      body: [0.05, 0, 0.08],
      arm2: [-0.3, -0.7, 0.4],
      claw2: [-0.4, -0.3, 0.2],
      arm1: [0, -0.2, 0.2],
      eye1: [0.3],
      eye2: [0.3],
    },
    // clack, clack, clack
    happy: {
      '+body': [0, 0.06],
      body: [-0.12],
      arm1: [0, -0.2, -0.4],
      claw1: [0.1, 0, 0],
      pinch1: [0, 0, -0.2],
      arm2: [0, 0, 1.0],
      claw2: [0, 0, 0.6],
      eye1: [-0.1, 0, -0.2],
      eye2: [-0.1, 0, 0.2],
    },
    sad: {
      '+body': [0, -0.12],
      body: [0.18],
      arm1: [0.1, 0.35, 0.75],
      claw1: [0.6, 0.2, 0.6],
      pinch1: [0, 0, 0.25],
      arm2: [0, -0.3, -0.35],
      claw2: [0, -0.2, -0.2],
      eye1: [0.28, 0, -0.5],
      eye2: [0.28, 0, 0.5],
    },
    thrown: {
      body: [0.05],
      arm1: [0, -0.2, -0.35],
      claw1: [0, 0, 0],
      pinch1: [0, 0, -0.5],
      arm2: [0, 0, 0.9],
      claw2: [0, 0, 0.3],
      eye1: [-0.7, 0, -0.3],
      eye2: [-0.7, 0, 0.3],
    },
    guess: {
      body: [0, -0.15, 0.2],
      arm2: [0, 0, 0.6],
      arm1: [0, 0, 0.2],
      eye1: [0, 0, 0.5],
      eye2: [0, 0, 0.5],
    },
    lean: {
      body: [0, 0, 0.22],
      arm2: [0, 0, 0.5],
      eye1: [0, 0, -0.35],
      eye2: [0, 0, -0.35],
    },
    posed: {
      body: [0, 0.15],
      arm1: [0, 0.35, -0.12],
      claw1: [0.15, 0.2],
      arm2: [0, -0.5, 0.2],
      claw2: [0, -0.4, 0.3],
    },
  },
  shake: [
    [
      'strain',
      28,
      {
        body: [0, 0.04, 0.04],
        claw1: [0.05],
        claw2: [0.08],
        eye1: [0.1],
        eye2: [-0.1],
      },
    ],
    ['scared', 31, { claw1: [0, 0.05], claw2: [0, 0.07], body: [0, 0, 0.02] }],
    ['daze', 5, { body: [0, 0, 0.1], eye1: [0, 0, 0.6], eye2: [0, 0, -0.6] }],
    ['daze', 5, { body: [0.06], eye1: [0.6], eye2: [0.6] }, 1.57],
    [
      'tangle',
      16,
      {
        body: [0, 0.2, 0.12],
        arm1: [0, 0, 0.3],
        arm2: [0, 0, 0.4],
        eye1: [0, 0, -0.4],
        eye2: [0, 0, -0.4],
      },
    ],
    [
      'flop',
      9,
      {
        arm2: [0, 0, 0.3],
        eye1: [0, 0.3],
        eye2: [0, 0.3],
        pinch1: [0, 0, 0.2],
      },
    ],
    [
      'topple',
      10,
      {
        arm1: [0.25, 0, 0.2],
        arm2: [-0.25, 0, 0.3],
        body: [0, 0, 0.12],
        eye1: [0.3],
        eye2: [-0.3],
      },
    ],
    ['dazzle', 14, { body: [0, 0.06], claw1: [0.05, 0.06] }],
    [
      'happy',
      8,
      {
        body: [0, 0, 0.12],
        eye1: [0, 0, -0.25],
        eye2: [0, 0, -0.25],
        arm1: [0, 0, 0.1],
      },
    ],
    ['happy', 16, { pinch1: [0, 0, 0.35], claw2: [0, 0, 0.2] }],
    [
      'thrown',
      17,
      { arm1: [0.4, 0, 0.3], arm2: [-0.5, 0, 0.4], eye1: [0.5], eye2: [-0.5] },
    ],
    ['sad', 1.5, { eye1: [0, 0, 0.12], eye2: [0, 0, 0.12] }],
    ['split', 13, { arm2: [0, 0, 0.2], arm1: [0, 0, 0.2] }],
  ],
};
const LEGS = [1, 2, 3].flatMap((n) =>
    ['L', 'R'].map((s) => [`hip${n}${s}`, `leg${n}${s}`, `tip${n}${s}`]),
  ),
  A = new T.Vector3(),
  B = new T.Vector3(),
  C = new T.Vector3(),
  M = new T.Matrix4();
export function crab(kiln: Kiln): Rig {
  const k = 1,
    BIG = 1.8,
    b = new Body({
      name: 'lowtide',
      look: LOOK,
      kiln,
      big: BIG,
      grow: k * 1.15,
      mind: {
        lid: 0.3,
        slant: 0.35,
        jaw: 0.06,
        glum: 0.03,
        glad: 0.045,
        fear: 0.9,
      },
      poses: POSES,
      step: {
        home: [
          [0.52, 0.47],
          [-0.52, 0.47],
          [0.78, 0.14],
          [-0.78, 0.14],
          [0.34, -0.32],
          [-0.34, -0.32],
        ],
        far: 2.0,
        down: 0.52,
        lift: 0.42,
        // three and three, crosswise
        beat: [0, 0.5, 0.5, 0, 0, 0.5],
      },
    });
  return rigOf(b, {
    k,
    tall: 2.6,
    hop: 0.05,
    lie: [0.55, -0.2],
    lieBack: [0.75, 0.6],
    extra(p) {
      const { S } = b,
        { dt } = p,
        x = clamp(p.lx * 1.3, -0.6, 0.6) * (1 - p.daze);
      b.turn(
        'body',
        clamp(-p.ly * 0.15, -0.1, 0.1),
        x * 0.25,
        Math.sin((b.feet?.phase ?? 0) * Math.PI * 4) * 0.06 * b.run,
      );
      // the eyes come after
      const lag = S.to('eyes', p.vx * 0.075, 10, 0.2, dt),
        nod = S.to('stalk', b.back * 0.9 - b.blow[1] * 0.25, 13, 0.18, dt),
        big = S.to(
          'claw',
          p.vx * 0.03 + Math.sin(b.t * 1.5) * 0.03,
          7,
          0.3,
          dt,
        );
      for (const [n, e] of [
        ['eye1', 1],
        ['eye2', 0.85],
      ] as const)
        b.turn(n, clamp(-p.ly * 0.4, -0.2, 0.2) + nod * e, x * 0.6, lag * e);
      b.turn('arm1', 0, 0, big)
        .turn('claw1', 0, 0, big * 1.4)
        .turn('arm2', 0, 0, big * 0.7);
      b.move('body', 0, b.run * -0.03, 0);
    },
    after(p) {
      const { d, t } = b,
        kick = Math.max(p.thrown, p.topple, p.flop * 0.35);
      d.frame.updateWorldMatrix(true, false);
      M.copy(d.frame.matrixWorld).invert();
      b.feet!.l.forEach((f, i) => {
        const e = i % 2 ? -1 : 1,
          c = t * 13 + i * 1.9,
          J = d.j[LEGS[i][2]];
        A.set(f.x, 0.02 * BIG + f.y * Math.max(0.6, b.run), f.z).applyMatrix4(
          M,
        );
        // off the floor: every leg looks for it, each at its own time
        B.copy(J.at0);
        B.x += e * kick * (-0.12 + 0.1 * Math.cos(c));
        B.y += 0.04 + kick * (0.2 + 0.16 * Math.sin(c)) + p.topple * 0.12;
        B.z += kick * 0.14 * Math.cos(c * 0.9) + p.topple * 0.1;
        A.lerp(B, b.loose);
        d.limb(LEGS[i], A, C.set(e * 0.5, 1, i < 2 ? 0.2 : -0.1), 1.4);
      });
    },
  });
}
