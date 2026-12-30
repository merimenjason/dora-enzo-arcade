// Halley's Backhand: Madam Eclipse, sculpted. She has no feet that anybody has seen: she hangs a hand's breadth over the floor on four
// wings that never quite stop. They beat when she hurries, close round her when she takes the light, and strike for her.
import { Body, rigOf, type Lay, type Poses } from './halley-body.js';
import { clamp, type Kiln, type Rig } from './halley-figures.js';
import type { Look } from './halley-coat.js';

const LOOK: Look = {
  light: 0.32,
  tone: 1.53,
  eye: ['#b79ccf', '#f6ecff', '#120720'],
  ball: 1,
  pupil: [0.3, 0.42],
  iris: ['#8a3fc0', 1.75],
  gaze: [0.06, 0.02],
  lid: ['#a07cc0', '#1a1024'],
  own: true,
  mouth: [0, 0.024, 0.603, 0.004, 0, 0.026],
};
const POSES: Poses = {
  stand: {
    spine: [-0.03],
    head: [0.03],
    upper: [-0.12, 0, -0.1],
    fore: [-0.25],
    hand: [0, 0, 0.35],
  },
  breath: { spine: [-0.02], head: [0.02], upper: [0, 0, 0.05], ant: [0.05] },
  land: { spine: [0.18], head: [0.25], upper: [0, 0, 0.3], ant: [0.5] },
  // one arm and that side's wings go back, and come across like a fan
  cock: {
    '+hips': [0.02, 0.02, -0.06],
    hips: [-0.12, 0.35],
    spine: [-0.12, 0.45],
    head: [0.1, -0.65],
    upperL: [0.5, 0.4, 1.15],
    foreL: [-0.2, 0, 0.5],
    upperR: [-0.9, -0.2, 0.1],
    foreR: [-0.7, -0.3],
    wingAL: [0, 0.75, 0.15],
    wingBL: [0, 0.65],
    wingAR: [0, 0.35],
  },
  thru: {
    '+hips': [-0.02, 0, 0.12],
    hips: [0.18, -0.4],
    spine: [0.16, -0.55, 0.1],
    head: [-0.05, 0.6],
    upperL: [-1.75, -0.7, 0.45],
    foreL: [-0.1, -0.4],
    handL: [-0.3, 0, 0.3],
    upperR: [0.7, 0, 0.6],
    wingAL: [0.1, -1.35, 0.1],
    wingBL: [0, -1.1],
    wingAR: [0, -0.5],
    ant: [-0.4],
  },
  at: {
    hit: {
      spine: [0.1],
      upper: [-1.4, 0.1, 0.25],
      fore: [-0.2, -0.1],
      hand: [-0.6],
      wingA: [0, -0.55],
      wingB: [0, -0.5],
    },
    strain: {
      hips: [0.1],
      spine: [0.22],
      head: [0.1],
      upper: [-1.45, -0.05, 0.2],
      fore: [-0.25, -0.2],
      hand: [-0.7],
      wingA: [0, -0.9, -0.1],
      wingB: [0, -0.8],
      ant: [0.5],
    },
    puff: {
      '+hips': [0, 0.06],
      spine: [-0.2],
      head: [0.25],
      upper: [-0.1, 0, 1.4],
      fore: [0, 0, 0.4],
      wingA: [0, 0.25, 0.35],
      wingB: [0, 0.2, 0.2],
      ant: [-0.2, 0, 0.3],
    },
    // spread on the floor like a thing pinned in a case
    flop: {
      spine: [-0.1],
      head: [-0.6],
      upper: [-1.2, 0, 1.0],
      fore: [0.1, 0, 0.3],
      wingA: [0, 0.1, 0.1],
      wingB: [0, 0.1, -0.1],
      ant: [0.6],
    },
    scared: {
      '+hips': [0, 0.02, -0.05],
      spine: [-0.14],
      head: [0.08],
      upper: [-1.05, -0.3, 0.1],
      fore: [-1.5, -0.4],
      hand: [-0.4],
      wingA: [0, 0.8, 0.2],
      wingB: [0, 0.8, 0.1],
      ant: [-0.5, 0, 0.3],
    },
    daze: {
      spine: [0.05],
      upper: [0, 0, 0.3],
      wingA: [0, 0.2, -0.3],
      wingB: [0, 0.1, -0.2],
      ant: [0.4, 0, -0.4],
    },
    tangle: {
      spine: [0.08],
      upper: [-0.3, 0, 1.1],
      wingA: [0, 0.4],
      wingB: [0, -0.3],
      ant: [0.2],
    },
    topple: {
      head: [0.4],
      upper: [-0.9, 0, 0.9],
      fore: [-0.3],
      wingA: [0, 0.15, 0.1],
      wingB: [0, 0.1],
      ant: [-0.4],
    },
    // her own trick, turned on her
    dazzle: {
      '+hips': [0, 0, -0.04],
      spine: [-0.2, 0.3],
      head: [0.25, 0.4],
      upperL: [-1.75, -0.5, 0.2],
      foreL: [-1.1, -0.6],
      upperR: [-1.55, 0.2, 0.6],
      foreR: [-0.4],
      handR: [-0.5],
      wingA: [0, 0.7, -0.25],
      wingB: [0, 0.6, -0.2],
      ant: [0.7],
    },
    // the wings shut, and there is nobody
    wrap: {
      '+hips': [0, 0.03],
      spine: [0.12],
      head: [0.35],
      upper: [-0.6, -0.8, 0.05],
      fore: [-1.3, -0.7],
      wingA: [0.05, -1.55, -0.1],
      wingB: [0, -1.4, 0.05],
      ant: [0.3, 0, -0.3],
    },
    wind: {
      hips: [0, -0.4],
      spine: [0, -0.5],
      head: [0, 0.7],
      upperL: [-1.0, -0.9, 0.15],
      foreL: [-0.4, -0.5],
      upperR: [0.4, 0, 0.6],
      wingA: [0, 0.3],
    },
    split: { upper: [0, 0, 1.0], wingA: [0, 0.3] },
    lifted: {
      '+hips': [0, 0.05],
      spine: [-0.08],
      head: [0.2, 0.15, 0.15],
      upperL: [-0.9, 0, 0.5],
      foreL: [-0.3],
      handL: [0.6],
      wingA: [0, 0.5, 0.15],
      wingB: [0, 0.4],
    },
    happy: {
      '+hips': [0, 0.05],
      spine: [-0.18],
      head: [-0.12],
      upperL: [0, 0, 1.9],
      foreL: [0, 0, 0.5],
      upperR: [-0.8, -0.5, 0.15],
      foreR: [-1.2, -0.4],
      wingA: [0, 0.2, 0.3],
      wingB: [0, 0.15, 0.1],
    },
    sad: {
      '+hips': [0, -0.03],
      spine: [0.2],
      head: [0.4],
      upper: [-0.55, -0.5],
      fore: [-0.5, -0.4],
      wingA: [0, 0.75, -0.35],
      wingB: [0, 0.75, -0.2],
      ant: [0.7, 0, -0.3],
    },
    thrown: {
      spine: [0.2],
      head: [-0.4],
      upper: [-0.4, 0, 1.3],
      fore: [0, 0, 0.3],
      wingA: [0, 0.7, 0.2],
      wingB: [0, 0.6],
      ant: [0.7],
    },
    guess: {
      hips: [0.08, -0.2, 0.18],
      spine: [0.05, -0.2, 0.16],
      head: [0, -0.2, -0.2],
      upperL: [0, 0, 0.7],
      upperR: [0.3, 0, 0.1],
    },
    lean: {
      hips: [0, 0, 0.14],
      spine: [0, 0, 0.18],
      head: [0, 0, -0.28],
      upperL: [0, 0, 0.7],
    },
    posed: {
      spine: [0, 0.12],
      head: [0.02, -0.25, 0.08],
      upperL: [-0.75, -0.45, 0.2],
      foreL: [-1.75, -0.35],
      handL: [-0.4],
      wingA: [0, 0.12, 0.12],
      wingB: [0, 0.1],
    },
  },
  shake: [
    ['strain', 30, { spine: [0, 0.03, 0.03], fore: [0.06], wingA: [0, 0.12] }],
    ['scared', 32, { fore: [0.06], wingA: [0, 0.14], wingB: [0, -0.12] }],
    ['daze', 5, { spine: [0, 0, 0.12], head: [0, 0, 0.26] }],
    ['daze', 5, { spine: [0.07], head: [0.2] }, 1.57],
    [
      'tangle',
      17,
      {
        spine: [0, 0.15, 0.16],
        upperL: [0.5],
        upperR: [-0.5],
        wingAL: [0, 0.4],
        wingAR: [0, 0.4],
        head: [0, -0.15],
      },
    ],
    [
      'flop',
      14,
      {
        wingA: [0, 0.35],
        wingB: [0, -0.3],
        upperL: [0.15],
        upperR: [-0.15],
        head: [0, 0.15],
      },
    ],
    [
      'topple',
      19,
      {
        wingA: [0, 0.5],
        wingB: [0, 0.4],
        upperL: [0.4],
        upperR: [-0.4],
        head: [0, 0.2],
      },
    ],
    ['dazzle', 23, { wingA: [0, 0.25], wingB: [0, -0.2], fore: [0.08] }],
    [
      'happy',
      6,
      { spine: [0, 0, 0.08], head: [0, 0, -0.1], upperL: [0, 0, 0.2] },
    ],
    [
      'thrown',
      15,
      {
        upperL: [0.5, 0, 0.4],
        upperR: [-0.5, 0, 0.4],
        wingAL: [0, 0.5, 0.2],
        wingAR: [0, -0.5, -0.2],
      },
    ],
    ['sad', 1.4, { head: [0.03, 0.08] }],
    ['wrap', 2.4, { wingA: [0, 0.06] }],
  ],
};
const HURRY: Lay = {
  hips: [0.26],
  spine: [0.08],
  head: [-0.24],
  upper: [0.55, 0, 0.35],
  hand: [0.2],
  ant: [-0.45],
};
export function moth(kiln: Kiln): Rig {
  const k = 1.05,
    b = new Body({
      name: 'eclipse',
      look: LOOK,
      kiln,
      big: 1.85,
      grow: k * 1.15,
      show: 0.55,
      mind: {
        lid: 0.5,
        slant: 0.1,
        brow: [0.014, 0.25],
        jaw: 0.012,
        fear: 0.8,
      },
      poses: POSES,
    });
  let beat = 0;
  return rigOf(b, {
    k,
    tall: 3.2,
    hop: 0,
    lie: [0.45, -1.2],
    lieBack: [0.55, 1.1],
    extra(p) {
      const { S } = b,
        { dt } = p,
        fast = S.to(
          'fast',
          clamp(Math.hypot(p.vx, p.vz) / 4, 0, 1) * (1 - b.loose),
          9,
          0.6,
          dt,
        ),
        busy = Math.max(
          fast,
          p.thrown,
          p.happy * 0.6,
          p.puff * 0.5,
          p.flop * 0.3,
        ),
        shut = Math.max(
          p.wrap,
          p.flop * 0.7,
          p.topple * 0.7,
          p.sad * 0.7,
          Math.min(1, Math.abs(b.blow[1])) * 0.8,
        );
      beat += dt * (3.2 + busy * 13);
      const hang = Math.sin(beat) * (0.02 + fast * 0.012);
      // down with the wings, up with her
      b.move('root', 0, 0.05 * (1 - b.loose) + hang * (1 - b.loose), 0);
      const w = 1 - shut;
      for (const [n, late, much] of [
        ['wingA', 0, 0.2 + busy * 0.45],
        ['wingB', 0.7, 0.16 + busy * 0.35],
      ] as const) {
        const a = (Math.sin(beat - late) * much + 0.12 + busy * 0.1) * w;
        b.turn(n + 'L', 0, a, Math.cos(beat - late) * 0.1 * w);
        b.turn(n + 'R', 0, -a, -Math.cos(beat - late) * 0.1 * w);
      }
      b.lay(HURRY, fast);
      const x = clamp(p.lx * 1.3, -0.6, 0.6) * (1 - p.daze) * (1 - p.wrap),
        sway = S.to('gown', p.vx * 0.045, 7, 0.3, dt);
      b.turn('head', clamp(-p.ly * 0.45, -0.2, 0.2), x);
      // the gown comes after
      b.turn('hips', 0, 0, -sway).turn('spine', 0, 0, sway * 0.6);
      const an = S.to(
        'ant',
        -b.blow[1] * 0.3 + b.back * 0.6 - fast * 0.2,
        12,
        0.16,
        dt,
      );
      b.turn('antL', an, 0, Math.sin(b.t * 1.6) * 0.05).turn(
        'antR',
        an,
        0,
        -Math.sin(b.t * 1.6 + 0.6) * 0.05,
      );
    },
    mind: (p) => ({ shut: p.wrap }),
  });
}
