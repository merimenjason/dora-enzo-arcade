// Halley's Backhand: Quarry, sculpted. A wall that walks. His arms are short of reach above the shoulder, so he strikes with all of
// himself: he rears back on his heels, and falls on the comet with both fists. Frightened or thrown he does what his kind does, and
// rolls up.
import { Body, rigOf, type Poses } from './halley-body.js';
import { clamp, type Kiln, type Rig } from './halley-figures.js';
import type { Look } from './halley-coat.js';

const LOOK: Look = {
  tone: 1.99,
  eye: ['#cdbf9f', '#fff6e2', '#140b06'],
  ball: 1.1,
  pupil: [0.36, 0.36],
  iris: ['#c8761c', 1.6],
  gaze: [0.12, 0],
  lid: ['#8a3b28', '#2a0f0a'],
  mouth: [0, 0.105, 0.385, 0.02, 0.01, 0.045],
};
const POSES: Poses = {
  stand: {
    spine: [0.05],
    head: [0.02],
    upper: [-0.08, 0, 0.02],
    fore: [-0.12],
  },
  breath: {
    spine: [-0.02],
    upper: [0, 0, 0.03],
    '*spine': [0.008, 0.004, 0.008],
  },
  run: {
    hips: [0.1],
    spine: [0.16],
    head: [-0.2],
    upper: [0, 0, 0.12],
    tail1: [0.12],
  },
  stride: {
    hips: [0, -0.16, 0.08],
    spine: [0, 0.3, -0.12],
    head: [0, -0.12, 0.05],
    upperL: [0.55],
    upperR: [-0.55],
    foreL: [0.1],
    foreR: [-0.45],
    tail1: [0, 0.35],
    tail2: [0, 0.3],
  },
  fly: { '+hips': [0, 0.012] },
  land: {
    '+hips': [0, -0.06],
    hips: [0.05],
    spine: [0.24],
    head: [0.35],
    upper: [0, 0, 0.35],
    tail1: [-0.3],
  },
  cock: {
    '+hips': [0.02, -0.02, -0.1],
    hips: [-0.24, 0.28],
    spine: [-0.3, 0.4, -0.05],
    head: [0.3, -0.5],
    upperL: [0.35, 0.35, 0.85],
    foreL: [-0.9, 0, 0.35],
    upperR: [-0.2, 0, 0.6],
    foreR: [-1.0, 0, 0.1],
    tail1: [0.3, -0.25],
  },
  thru: {
    '+hips': [-0.03, -0.05, 0.15],
    hips: [0.25, -0.35],
    spine: [0.45, -0.5, 0.06],
    head: [-0.35, 0.55],
    upperL: [-1.05, -0.45, 0.3],
    foreL: [-0.2, -0.4],
    handL: [0.3],
    upperR: [-0.55, 0.3, 0.2],
    foreR: [-0.35],
    tail1: [-0.45, 0.5],
    tail2: [-0.2, 0.4],
  },
  at: {
    hit: {
      '+hips': [0, -0.03, 0.08],
      spine: [0.2],
      head: [0.1],
      upper: [-1.05, 0.15, 0.2],
      fore: [-0.35, -0.2],
    },
    strain: {
      '+hips': [0, -0.06, 0.04],
      hips: [0.12],
      spine: [0.3],
      head: [0.1],
      upper: [-0.95, 0.3, 0.35],
      fore: [-0.7, -0.3],
      hand: [-0.4],
      tail1: [0.3],
    },
    // he stands up to all his height
    puff: {
      '+hips': [0, 0.02, -0.06],
      hips: [-0.16],
      spine: [-0.32],
      head: [0.45],
      upper: [-0.3, 0.1, 0.95],
      fore: [-1.1, 0, 0.2],
      hand: [-0.3],
      '*spine': [0.05, 0.03, 0.05],
      tail1: [0.35],
    },
    flop: {
      spine: [-0.12],
      head: [-0.55],
      upper: [-0.9, 0, 0.75],
      fore: [-0.2, 0, 0.2],
      tail1: [-0.25],
    },
    // rolled up, as far as it goes standing
    scared: {
      '+hips': [0, -0.03, -0.03],
      hips: [0.15],
      spine: [0.42],
      '+head': [0, -0.06, -0.1],
      head: [0.25],
      upper: [-0.9, -0.2, -0.05],
      fore: [-1.4, -0.4],
      tail1: [0.6],
      tail2: [0.5],
    },
    daze: { spine: [0.06], head: [0.1], upper: [0.1, 0, 0.12] },
    tangle: {
      '+hips': [0, -0.04],
      spine: [0.05],
      upper: [-0.3, 0, 0.7],
      fore: [-0.4],
    },
    // on his shell, and no way up
    topple: {
      spine: [0.1],
      head: [0.5],
      upper: [-0.95, 0, 0.7],
      fore: [-0.3, 0, 0.1],
      tail1: [0.5],
    },
    dazzle: {
      spine: [-0.1, 0.3],
      head: [0.2, 0.4],
      upper: [-1.1, -0.35, 0.25],
      fore: [-1.4, -0.6],
      hand: [-0.3],
    },
    wrap: { spine: [0.3], upper: [-0.95, -0.5, 0.05], fore: [-1.0, -0.6] },
    wind: {
      hips: [0, -0.3],
      spine: [0, -0.5],
      head: [0, 0.6],
      upperL: [-0.9, -0.6, 0.1],
      foreL: [-0.8, -0.4],
      upperR: [0.4, 0, 0.2],
    },
    split: { upper: [0, 0, 0.7] },
    // two claws, very carefully
    lifted: {
      '+hips': [0, 0.015],
      spine: [0.12],
      head: [0.2, 0, 0.2],
      upper: [-0.7, -0.25, 0.1],
      fore: [-0.9, -0.2],
      hand: [0.5],
    },
    happy: {
      spine: [-0.2],
      head: [-0.1],
      upper: [-0.4, 0, 0.9],
      fore: [-1.4, 0, 0.1],
      hand: [-0.2],
      tail1: [-0.3],
    },
    sad: {
      '+hips': [0, -0.03],
      spine: [0.36],
      head: [0.22],
      upper: [-0.3, 0, -0.06],
      fore: [0.1],
      tail1: [0.3],
      tail2: [0.3],
    },
    // a ball
    thrown: {
      hips: [0.25],
      spine: [0.75],
      '+head': [0, -0.08, -0.12],
      head: [0.4],
      upper: [-0.95, -0.35, 0],
      fore: [-1.5, -0.5],
      tail1: [0.9],
      tail2: [0.9],
    },
    guess: {
      hips: [0.05, -0.25, 0.1],
      spine: [0.1, -0.35, 0.16],
      head: [0, -0.3, -0.2],
      upperL: [0, 0, 0.6],
      upperR: [-0.5],
    },
    lean: {
      hips: [0, 0, 0.1],
      spine: [0, 0, 0.18],
      head: [0, 0, -0.3],
      upperL: [0, 0, 0.7],
      upperR: [0, 0, -0.1],
    },
    posed: {
      spine: [0.02, 0.12],
      head: [0.02, -0.2, 0.05],
      upper: [-0.75, -0.55, 0.12],
      fore: [-1.15, -0.55],
      hand: [0, -0.3],
    },
  },
  shake: [
    ['strain', 29, { spine: [0, 0.05, 0.05], head: [0, 0.08], fore: [0.08] }],
    ['scared', 33, { spine: [0, 0, 0.03], fore: [0.08] }],
    ['daze', 5, { spine: [0, 0, 0.12], head: [0.12, 0, 0.3] }],
    ['daze', 5, { spine: [0.08], head: [0.25] }, 1.57],
    [
      'tangle',
      16,
      {
        spine: [0, 0.15, 0.15],
        upperL: [0.5],
        upperR: [-0.5],
        head: [0, -0.2],
      },
    ],
    [
      'flop',
      12,
      { upperL: [0.25, 0, 0.15], upperR: [-0.25, 0, 0.15], head: [0, 0.15] },
    ],
    [
      'topple',
      11,
      {
        upperL: [0.4, 0, 0.2],
        upperR: [-0.4, 0, 0.2],
        head: [0, 0.25],
        hips: [0, 0, 0.12],
      },
    ],
    ['dazzle', 15, { spine: [0, 0.08], fore: [0.12] }],
    // he beats his breast
    [
      'happy',
      11,
      {
        upperL: [0.3, 0.35],
        upperR: [-0.3, -0.35],
        foreL: [0.35],
        foreR: [-0.35],
        spine: [0, 0.08],
      },
    ],
    ['thrown', 9, { head: [0.08] }],
    ['sad', 1.7, { head: [0.03, 0.08], spine: [0.02] }],
    ['split', 14, { upper: [0, 0, 0.3] }],
  ],
};
export function armadillo(kiln: Kiln): Rig {
  const k = 1.12,
    b = new Body({
      name: 'quarry',
      look: LOOK,
      kiln,
      big: 1.55,
      grow: k * 1.15,
      show: 0.55,
      mind: { lid: 0.22, slant: 0.6, brow: [0.018, 0], jaw: 0.035, fear: 0.9 },
      poses: POSES,
      step: {
        home: [
          [0.33, 0.24],
          [-0.33, 0.24],
        ],
        far: 2.1,
        down: 0.56,
        lift: 0.42,
      },
    });
  return rigOf(b, {
    k,
    tall: 2.5,
    hop: 0.05,
    legs: {
      ankle: 0.13,
      out: 0.2,
      most: 1.5,
      knee: [0.35, 0.1, 1],
      kick: 0.7,
      prone: 0.06,
      supine: 0.12,
    },
    lie: [0.75, -0.75],
    lieBack: [0.9, 0.5],
    extra(p) {
      const x = clamp(p.lx * 1.2, -0.5, 0.5) * (1 - p.daze) * (1 - p.thrown);
      b.turn('head', clamp(-p.ly * 0.4, -0.2, 0.2), x);
      const S = b.S,
        w = S.to(
          'tail',
          -p.vx * 0.05 + Math.sin(b.t * 1.7) * 0.12 * b.slow,
          8,
          0.3,
          p.dt,
        );
      b.turn('tail1', 0, w, 0).turn(
        'tail2',
        0,
        S.to('tail2', w * 1.4, 8, 0.25, p.dt),
        0,
      );
    },
  });
}
