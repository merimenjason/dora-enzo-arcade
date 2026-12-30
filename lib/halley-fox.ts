// Halley's Backhand: Halley, sculpted. Nothing about her hurries and nothing touches the ground for longer than it must. Her backhand
// is one long coil from the heel to the racket; hair, locks and tail go on moving after she has stopped.
import { Body, racket, rigOf, type Lay, type Poses } from './halley-body.js';
import { clamp, lerp, type Kiln, type Rig } from './halley-figures.js';
import type { Look } from './halley-coat.js';

const LOOK: Look = {
  tone: 0.8,
  light: 0.3,
  eye: ['#b06a06', '#ffc42e', '#1a0f04'],
  ball: 1,
  pupil: [0.36, 0.52],
  gaze: [0.1, 0.02],
  lid: ['#dfe3ee', '#1d1c26'],
  mouth: [0.005, 0.048, 0.586, 0.012, 0, 0.03],
};
const POSES: Poses = {
  stand: {
    '+hips': [0.015],
    hips: [0, 0.12, -0.05],
    spine: [-0.03, -0.06, 0.06],
    head: [0.03, -0.05, -0.02],
    upperL: [-0.3, 0, -0.2],
    foreL: [-0.6, -0.1],
    upperR: [0.1, 0, 0.1],
    foreR: [-0.5, 0, -0.7],
    handR: [0, 0, 0.4],
  },
  breath: {
    spine: [-0.015],
    head: [0.01],
    upper: [0, 0, 0.02],
    mane: [0.03],
    lock: [0, 0, 0.03],
  },
  run: {
    hips: [0.16],
    spine: [0.12],
    head: [-0.16],
    upperL: [0.25, 0, 0.5],
    foreL: [-0.2],
    upperR: [0, 0, 0.35],
    foreR: [-0.7, 0, 0.6],
  },
  stride: {
    hips: [0, -0.2, 0.05],
    spine: [0, 0.38, -0.05],
    head: [0, -0.16],
    upperL: [0.4],
    upperR: [-0.85],
    foreR: [-0.35],
  },
  fly: { '+hips': [0, 0.035], spine: [-0.06], upper: [0, 0, 0.2] },
  land: {
    '+hips': [0, -0.1],
    hips: [0.08],
    spine: [0.22],
    head: [0.2],
    upper: [0, 0, 0.3],
  },
  cock: {
    '+hips': [0, -0.06, -0.05],
    hips: [-0.05, 0.6],
    spine: [-0.14, 0.7, -0.06],
    head: [0.05, -1.0],
    upperL: [0.55, 0.7, 1.15],
    foreL: [-0.4, 0.5, 0.3],
    handL: [-0.3, 0.2, 0.3],
    upperR: [-1.35, -0.1, 0.45],
    foreR: [0.35],
  },
  thru: {
    '+hips': [-0.04, 0, 0.11],
    hips: [0.12, -0.6],
    spine: [0.16, -0.75, 0.12],
    head: [-0.06, 0.9],
    upperL: [-1.9, -0.95, 0.35],
    foreL: [-0.45, -0.7],
    handL: [0, -0.4],
    upperR: [0.8, 0, 0.55],
    foreR: [0.3, 0, 0.3],
  },
  cockB: {
    '+hips': [-0.02, -0.08, -0.05],
    hips: [0, -0.6, 0.04],
    spine: [0.04, -0.75, 0.05],
    head: [-0.02, 1.1],
    upperL: [-1.2, -1.05, 0.1],
    foreL: [-0.3, -0.8],
    handL: [0.2, -0.4],
    upperR: [-0.8, -0.3, 0.45],
    foreR: [-0.6, 0.4, 0.6],
  },
  // and it opens: both arms, like a door blown off
  thruB: {
    '+hips': [0.04, 0.02, 0.1],
    hips: [0.1, 0.5],
    spine: [0.02, 0.7, -0.08],
    head: [-0.05, -0.8],
    upperL: [-1.5, 0.75, 0.85],
    foreL: [0.35, 0.3, 0.1],
    handL: [0.3, 0.4, 0.3],
    upperR: [0.75, 0, 0.75],
    foreR: [0.35, 0, 0.7],
  },
  at: {
    hit: {
      '+hips': [0, -0.04, 0.04],
      spine: [0.1, -0.2],
      head: [0, 0.15],
      upperL: [-1.3, -0.35, 0.1],
      foreL: [-0.4, -0.2],
      handL: [-0.4],
      upperR: [-1.1, -0.5, 0.15],
      foreR: [-0.7, -0.6, 0.6],
    },
    strain: {
      '+hips': [0, -0.09, 0.05],
      hips: [0.12, 0.25],
      spine: [0.2, -0.3],
      head: [-0.05, 0.1],
      upperL: [-1.35, -0.4],
      foreL: [-0.35, -0.2],
      upperR: [-1.3, -0.6, 0.1],
      foreR: [-0.5, -0.6, 0.6],
    },
    puff: {
      '+hips': [0, 0.03, -0.03],
      hips: [-0.08],
      spine: [-0.22],
      head: [0.25],
      upperL: [-0.4, 0, 1.6],
      foreL: [0, 0, 0.5],
      upperR: [-0.2, 0, 1.2],
      foreR: [0, 0, 0.9],
    },
    // on one arm, along the floor, and the other out in front
    flop: {
      hips: [0, 0.35],
      spine: [-0.15, 0.2],
      head: [-0.85, -0.3],
      upperL: [-2.3, 0, 0.35],
      foreL: [0.4],
      upperR: [-0.7, 0, 0.6],
      foreR: [-0.7, 0, 0.7],
    },
    scared: {
      '+hips': [0, -0.03, -0.05],
      hips: [-0.06],
      spine: [-0.1, 0.15],
      head: [0.08, -0.1],
      upperL: [-1.0, 0.2, 0.3],
      foreL: [-0.9, -0.3],
      upperR: [-1.25, -0.35, 0.2],
      foreR: [-0.9, -0.5, 0.6],
    },
    daze: {
      spine: [0.05],
      head: [0.1],
      upperL: [0.3, 0, 0.35],
      upperR: [-1.6, -0.2, 0.55],
      foreR: [-1.1, -0.5, 0.6],
    },
    tangle: {
      '+hips': [0, -0.07],
      spine: [0.12],
      upper: [-0.3, 0, 1.0],
      foreR: [0, 0, 0.7],
    },
    topple: { spine: [0.1], head: [0.4], upper: [-0.7, 0, 1.1], fore: [-0.3] },
    dazzle: {
      '+hips': [0, -0.04, -0.03],
      hips: [0, 0.25],
      spine: [-0.12, 0.35],
      head: [0.15, 0.35, 0.1],
      upperR: [-1.75, -0.35, 0.3],
      foreR: [-0.9, -0.6, 0.6],
      upperL: [0.3, 0, 0.7],
    },
    wrap: {
      spine: [0.15, -0.2],
      head: [0.2],
      upper: [-0.8, -0.7, 0.05],
      fore: [-0.8, -0.7, 0.3],
    },
    // the backhand: everything she has, wound up round one heel
    wind: {
      '+hips': [-0.02, -0.12, -0.05],
      hips: [0.02, -0.85, 0.05],
      spine: [0.05, -0.85, 0.05],
      head: [-0.05, 1.35],
      upperL: [-1.15, -1.1, 0.1],
      foreL: [-0.3, -0.8],
      handL: [0.2, -0.5],
      upperR: [-0.7, -0.35, 0.55],
      foreR: [-0.6, 0.5, 0.6],
    },
    split: { upper: [0, 0, 1.0] },
    lifted: {
      '+hips': [0, 0.04],
      spine: [-0.05, -0.15],
      head: [0.15, 0.1, 0.12],
      upperL: [-0.95, -0.2, 0.35],
      foreL: [-0.1],
      handL: [0.8],
      upperR: [0.2, 0, 0.8],
      foreR: [0, 0, 0.6],
    },
    // she does not jump for joy. She salutes
    happy: {
      '+hips': [0.02, 0.01],
      hips: [0, 0.2, -0.08],
      spine: [-0.14, -0.1, 0.08],
      head: [-0.06, 0, -0.08],
      upperL: [-0.4, 0, 2.55],
      foreL: [0.4, 0, 0.2],
      upperR: [0.1, 0, 0.55],
      foreR: [-0.2, 0, -0.9],
    },
    sad: {
      '+hips': [0, -0.03],
      spine: [0.2, 0.1],
      head: [0.4, 0.1, 0.05],
      upperL: [0.35, 0, 0.1],
      foreL: [0.6],
      upperR: [-0.75, -0.5, 0.25],
      foreR: [-0.7, -0.9, 0.7],
    },
    thrown: {
      hips: [0.1],
      spine: [0.25],
      head: [-0.45],
      upper: [-0.4, 0, 1.3],
      foreL: [0.2],
      foreR: [0, 0, 0.8],
    },
    guess: {
      hips: [0.08, -0.35, 0.08],
      spine: [0.05, -0.3, 0.14],
      head: [0, -0.25, -0.15],
      upperL: [-0.4, 0, 0.75],
      upperR: [0.5, 0, 0.3],
    },
    lean: {
      hips: [0, 0, 0.12],
      spine: [0, 0, 0.2],
      head: [0, 0, -0.3],
      upperL: [0, 0, 0.8],
      upperR: [0, 0, 0.2],
    },
    posed: {
      hips: [0, 0.25, -0.05],
      spine: [-0.02, 0.12, 0.05],
      head: [0.02, -0.3, 0.05],
      upperL: [0.35, 0, 0.2],
      foreL: [0.55],
      upperR: [0, 0, 0.45],
      foreR: [-0.1, 0, -1.0],
    },
  },
  shake: [
    ['strain', 30, { spine: [0, 0.03, 0.03], fore: [0.06], head: [0, 0.04] }],
    ['scared', 28, { fore: [0.05], head: [0, 0.03] }],
    ['daze', 4.6, { spine: [0, 0, 0.1], head: [0, 0, 0.24] }],
    ['daze', 4.6, { spine: [0.06], head: [0.18] }, 1.57],
    [
      'tangle',
      15,
      {
        spine: [0, 0.12, 0.14],
        upperL: [0.45, 0, 0.3],
        upperR: [-0.45, 0, 0.3],
        head: [0, 0, -0.15],
      },
    ],
    ['flop', 8, { head: [0, 0.1], upperR: [0.15] }],
    [
      'topple',
      12,
      { upperL: [0.45, 0, 0.3], upperR: [-0.45, 0, 0.3], head: [0, 0.2] },
    ],
    ['dazzle', 12, { head: [0, 0.07], foreR: [0.06] }],
    [
      'happy',
      5,
      { upperL: [0, 0, 0.14], spine: [0, 0, 0.05], head: [0, 0, -0.06] },
    ],
    [
      'thrown',
      15,
      { upperL: [0.5, 0, 0.4], upperR: [-0.5, 0, 0.4], spine: [0, 0.15] },
    ],
    ['sad', 1.3, { head: [0.03, 0.06] }],
    ['split', 13, { upper: [0, 0, 0.3] }],
  ],
};
/** the tail sweeps round behind her; each part takes up what the one before it did */
const TAIL = ['tail1', 'tail2', 'tail3', 'tail4'],
  HAIR: Lay = { mane: [1], lock: [0.8] },
  WIND: Lay = { mane: [0, 0, 1], lockL: [0, 0, 1], lockR: [0, 0, 1] };
export function fox(kiln: Kiln): Rig {
  const k = 1.05,
    b = new Body({
      name: 'halley',
      look: LOOK,
      kiln,
      big: 1.9,
      grow: k * 1.15,
      show: 0.7,
      mind: {
        lid: 0.14,
        slant: 0.1,
        brow: [0.012, 0.2],
        jaw: 0.016,
        fear: 0.55,
      },
      poses: POSES,
      step: {
        home: [
          [0.17, 0.17],
          [-0.17, 0.2],
        ],
        far: 3.9,
        down: 0.38,
        lift: 0.6,
      },
    }),
    r = racket('#ffffff', '#e4ebfa', '#e0a63a', 0.155, true);
  r.position.set(0.425, -0.09, 0.29);
  r.rotation.set(1.15, 0, -0.15);
  b.d.hang('handL').add(r);
  return rigOf(b, {
    k,
    tall: 3.4,
    hop: 0.16,
    legs: {
      ankle: 0.2,
      out: 0.12,
      most: 1.25,
      knee: [0.12, 0.1, 1],
      kick: 1.4,
      prone: 0.12,
      supine: 0.25,
    },
    lie: [0.4, -1.3],
    lieBack: [0.45, 1.1],
    extra(p) {
      const { S } = b,
        { dt } = p,
        x = clamp(p.lx * 1.4, -0.7, 0.7) * (1 - p.daze) * (1 - p.wind * 0.6);
      b.turn('head', clamp(-p.ly * 0.45, -0.22, 0.22), x);
      const fast = Math.min(1, Math.hypot(p.vx, p.vz) * 0.12),
        lag = b.back * 0.8 - b.blow[1] * 0.25,
        hair = S.to(
          'hair',
          lag + fast * 0.2 + p.thrown * 0.4 - p.flop * 0.3,
          11,
          0.2,
          dt,
        ),
        drift = S.to(
          'drift',
          p.vx * 0.035 + b.blow[1] * 0.2 * b.side,
          9,
          0.22,
          dt,
        );
      b.lay(HAIR, hair - b.breath * 0.02).lay(
        WIND,
        drift + Math.sin(b.t * 1.3) * 0.03,
      );
      let y = p.vx * 0.045 + (b.blow[0] * b.side - p.wind) * 0.3,
        up =
          -0.05 +
          fast * 0.18 +
          p.wind * -0.35 -
          p.happy * 0.25 +
          p.sad * 0.3 +
          p.scared * 0.3 +
          b.back * 0.4;
      TAIL.forEach((n, i) => {
        const f = lerp(9.5, 6, i / 3);
        y = S.to(
          'ty' + i,
          y + Math.sin(b.t * 1.5 - i * 0.8) * (0.05 + 0.03 * i),
          f,
          0.3,
          dt,
        );
        up = S.to(
          'tu' + i,
          up + Math.sin(b.t * 1.1 - i * 0.7) * 0.035,
          f,
          0.32,
          dt,
        );
        b.turn(n, up * 0.6, y, up * 0.25);
      });
    },
  });
}
