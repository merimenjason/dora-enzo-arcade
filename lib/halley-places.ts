// Halley's Backhand: the nine places on the moon. Each match has its own shapes against the sky, its own light, its own floor
// and its own crowd. Halley's chair and her comet are in all of them. Looks only: the rules know nothing about any of this.
import {
  rows,
  type V3,
  rim,
  wob,
  Kit,
  seatOf,
  type Place,
  hyp,
  on,
  jag,
  stage,
  terrace,
} from './halley-kit.js';

export const village = (k: Kit, feast: boolean) => {
  const wall = feast ? '#3b414d' : '#6d7584',
    hut = (x: number, z: number, r: number) => {
      k.one(() =>
        k
          .dome(r, x, 0, z, wall, [1, 0.92, 1])
          .post(
            r * 0.13,
            r * 0.17,
            r * 0.7,
            x + r * 0.4,
            r * 0.98,
            z - r * 0.2,
            wall,
          ),
      );
      // two holes poked with a finger, lit from inside
      k.lamp(
        r * 0.17,
        x - r * 0.32,
        r * 0.36,
        z + r * 0.86,
        '#ffd98f',
        [1, 1.3, 0.5],
      ).lamp(
        r * 0.1,
        x + r * 0.36,
        r * 0.52,
        z + r * 0.76,
        '#ffd98f',
        [1, 1, 0.6],
      );
    };
  hut(-9.5, -18.5, 3.4);
  hut(9.6, -18.8, 3.7);
  hut(-16.4, -16, 3.1);
  hut(17, -16.6, 3.0);
  hut(-4.9, -23, 3.6);
  hut(5.4, -23.4, 3.9);
  hut(-13.2, -6.5, 2.4);
  hut(13.4, -7.4, 2.5);
  hut(-12.8, 0.6, 2.0);
  hut(12.8, 0.2, 2.1);
  hut(-22, -21, 4.4);
  hut(22.5, -22, 4.6);
};

export const PLACES: Place[] = [
  {
    // 1: round huts, round stones, a few neighbours on the roofs
    id: 'gulp',
    name: 'the village in the crater',
    orb: [62, 12, 24],
    low0: '#f0b79a',
    sky: '#7d86b8',
    top: '#27365f',
    glow: ['#ffd9a0', -0.8, 0.1, -1],
    clay: '#dfa394',
    ground: '#e2bda6',
    folk: '#f3dcc6',
    body: '#a3b0c4',
    fog: [40, 160],
    sun: [-20, 14, 6],
    tint: '#ffe6c8',
    power: 2.9,
    fill: 1.1,
    low: '#8a6560',
    rim: [8, 9, -18],
    edge: 0.8,
    net: ['#c3c9d4', 1],
    crowd: [0.45, 0.95, 1.05, 1],
    chair: [0, 3.5, -19.6],
    court: (x, z, j) =>
      0.4 + (Math.floor(hyp(x, z) / 1.7) % 2 ? 0.13 : 0) + j * 0.05,
    off: (x, z, j) => [
      0.2 + (Math.floor(hyp(x, z) / 1.7) % 2 ? 0.05 : 0) + j * 0.04,
      0,
    ],
    build(k) {
      village(k, false);
      stage(k, '#5a6170');
      terrace(k, 1, 9, -14.8, 0.5, 2.6, '#5a6170');
      seatOf(k, '#565d6b');
      for (let i = 0; i < 16; i++) {
        const s = i % 2 ? 1 : -1;
        k.rock(
          0.5 + jag(i, 77) * 0.6,
          // clear of where Enzo stands
          s * (7.6 + jag(i, 31) * 2.4 + (s > 0 && i > 10 && i < 15 ? 2.2 : 0)),
          0.2,
          -10 + i * 1.1,
          '#767e8c',
          [1, 0.7, 1],
          i,
        );
      }
      for (let i = 0; i < 26; i++) {
        const a = Math.PI * (0.04 + (i / 25) * 0.92);
        k.rock(
          5.5 + jag(i, 13) * 3,
          Math.cos(a) * 46,
          1.5,
          -20 - Math.sin(a) * 30,
          '#474c57',
          [1, 0.75 + jag(i, 19) * 0.6, 1],
          i,
        );
      }
    },
    seats: () => [
      ...rows(1, 9, 1.15, -14.8, 0.5, 2.6),
      ...on(5, -9.5, 2.9, -18.3, 1.1),
      ...on(5, 9.6, 3.1, -18.6, 1.2),
      ...on(3, -16.4, 2.7, -15.8, 0.7),
      ...on(3, 17, 2.6, -16.4, 0.7),
      ...on(5, -4.9, 3.1, -22.6, 1.1),
      ...on(5, 5.4, 3.4, -23, 1.1),
      ...on(3, -13.2, 2.05, -6.4, 0.6),
      ...on(3, 13.4, 2.15, -7.3, 0.6),
      ...on(3, -12.8, 1.7, 0.7, 0.5),
      ...on(3, 12.8, 1.8, 0.3, 0.5),
      ...rows(1, 0, 1, -8, 0),
    ],
  },
  {
    // 2: black water, poles like reeds, and everybody up a pole
    id: 'stilts',
    name: 'the reed marsh',
    orb: [-20, 5, 15],
    low0: '#a9c9a8',
    sky: '#5f9a8c',
    top: '#1f4a52',
    glow: ['#e8f5c0', 0.7, 0.12, -1],
    clay: '#d8c489',
    ground: '#e8dcae',
    folk: '#f4e9c8',
    body: '#c3ccd6',
    fog: [26, 74],
    sun: [19, 9, 5],
    tint: '#f3f6d0',
    power: 2.5,
    fill: 1.15,
    low: '#5f7a68',
    rim: [-9, 8, -18],
    edge: 1.0,
    net: ['#8e98a8', 1.35],
    crowd: [0.5, 1, 0.8, 1.15],
    chair: [0, 6.4, -20.6],
    court: (x, _z, j) => 0.36 + (Math.round(x / 0.8) % 2 ? 0.17 : 0) + j * 0.05,
    off: (x, z, j) =>
      rim(x, z) < 1.4
        ? [0.34, 0]
        : [0.13 + (wob(x, z) > 0.55 ? 0.08 : 0) + j * 0.02, -0.75],
    build(k) {
      for (let i = 0; i < 86; i++) {
        const s = i % 2 ? 1 : -1,
          x = s * (7.2 + jag(i, 41) * 17),
          z = 4 - jag(i, 67) * 34,
          h = 3 + jag(i, 23) * 8.5;
        k.post(
          0.07,
          0.11,
          h,
          x,
          h / 2 - 1,
          z,
          '#7d8898',
          [(jag(i, 5) - 0.5) * 0.16, 0, (jag(i, 9) - 0.5) * 0.22],
          5,
        );
        if (i % 3 === 0)
          k.post(
            0.05,
            0.19,
            1.1,
            x + 0.05,
            h - 0.9,
            z,
            '#4c5563',
            [0, 0, 0],
            6,
          );
      }
      for (const [x, z, h] of PERCH) {
        for (const q of [-1, 1])
          k.post(
            0.09,
            0.12,
            h + 1.5,
            x + q * 0.8,
            h / 2 - 0.6,
            z,
            '#8b96a6',
            [0, 0, q * 0.06],
            6,
          );
        k.box(2.6, 0.18, 1.7, x, h, z, '#a3adbc').post(
          0.02,
          1.75,
          1.0,
          x,
          h + 2.35,
          z,
          '#5d6776',
          [0, 0.78, 0],
          4,
        );
        for (const q of [-1, 1])
          k.post(
            0.05,
            0.05,
            1.9,
            x + q * 1.1,
            h + 0.95,
            z - 0.6,
            '#8b96a6',
            [0, 0, 0],
            5,
          );
      }
      stage(k, '#6d7685');
      for (const s of [-1, 1])
        k.post(
          0.16,
          0.22,
          7.4,
          s * 1.7,
          2.6,
          -20.6,
          '#9aa5b5',
          [0, 0, s * 0.09],
          7,
        );
      k.box(4.6, 0.3, 3, 0, 6.05, -20.6, '#a3adbc');
    },
    seats: () =>
      PERCH.flatMap(([x, z, h]) =>
        [-0.75, 0, 0.75].map((q) => ({ x: x + q, y: h + 0.1, z: z + 0.15 })),
      ),
  },
  {
    // 3: cut in steps out of the hill, everything square, the light straight down
    id: 'quarry',
    name: 'the stepped quarry',
    orb: null,
    low0: '#191a24',
    sky: '#0b0c14',
    top: '#040408',
    glow: ['#000000', 0, 1, 0],
    clay: '#efe4d2',
    ground: '#c3b39d',
    folk: '#8f6b55',
    body: '#a8968a',
    fog: [60, 150],
    sun: [13, 19, 13],
    tint: '#fffaf0',
    power: 2.7,
    fill: 0.95,
    low: '#6b5f55',
    rim: [8, 9, -18],
    edge: 0.5,
    net: ['#6f7683', 1.05],
    crowd: [0.3, 0.6, 1.15, 0.82],
    chair: [0, 5.3, -20.4],
    court: (x, z, _j) =>
      0.27 +
      ((((Math.floor((x + 1.2) / 2.4) + Math.floor((z + 1.2) / 2.4)) % 2) + 2) %
      2
        ? 0.15
        : 0),
    off: (x, z, j) => [
      0.24 +
        ((((Math.floor((x + 1.2) / 2.4) + Math.floor((z + 1.2) / 2.4)) % 2) +
          2) %
        2
          ? 0.05
          : 0) +
        j * 0.02,
      0,
    ],
    build(k) {
      const c = ['#8a909c', '#7a808c', '#6c727e', '#5e646f', '#525863'];
      for (let i = 0; i < 5; i++) {
        const h = 1.9 * (i + 1);
        k.box(60, h, 3, 0, h / 2, -16.6 - i * 2.6, c[i]);
        for (const s of [-1, 1])
          k.box(2.6, h, 44, s * (10.6 + i * 2.6), h / 2, -14, c[i]);
      }
      for (let i = 0; i < 22; i++) {
        const s = i % 2 ? 1 : -1,
          q = i % 5;
        k.box(
          1.5 + jag(i, 17),
          1.1 + jag(i, 29) * 1.2,
          1.5,
          s * (10.4 + q * 2.6),
          1.9 * (q + 1) + 0.6,
          -14 + i * 0.75,
          '#9aa1ad',
          [0, jag(i, 11), 0],
        );
      }
      stage(k, '#7f8591');
      seatOf(k, '#a7adb8', 4.4, 5.2, -20.4);
      k.box(0.7, 12, 0.7, 13.6, 9, -23, '#c3c8d1')
        .box(13, 0.6, 0.6, 9.2, 14.2, -23, '#c3c8d1', [0, 0, 0.12])
        .box(0.12, 5, 0.12, 4.2, 11.1, -23, '#c3c8d1')
        .box(2.1, 1.7, 1.7, 4.2, 8.0, -23, '#dfe3ea', [0, 0.4, 0.06]);
    },
    seats: () =>
      [0, 1, 2, 3].flatMap((i) => [
        ...Array.from({ length: 13 }, (_, k) => ({
          x: (k - 6) * 2.5 + (i % 2) * 1.2,
          y: 1.9 * (i + 1),
          z: -15.9 - i * 2.6,
        })).filter((q) => Math.abs(q.x) > 2.8),
        ...[-1, 1].flatMap((s) =>
          Array.from({ length: 9 }, (_, k) => ({
            x: s * (10.2 + i * 2.6),
            y: 1.9 * (i + 1),
            z: -13.4 + k * 1.9,
          })),
        ),
      ]),
  },
  {
    // 4: two towers falling towards each other, and one bright gap between them
    id: 'twins',
    name: 'the two leaning towers',
    orb: [4, 17, 17],
    low0: '#b67cc6',
    sky: '#5a3f9a',
    top: '#2a1f55',
    glow: ['#ffb08a', 0.1, 0.02, -1],
    clay: '#e8a6b0',
    ground: '#ecc0cb',
    folk: '#fbe6e0',
    body: '#d5cfe6',
    fog: [60, 150],
    sun: [0.5, 15, -24],
    tint: '#ffdce6',
    power: 2.9,
    fill: 1.35,
    low: '#5f4468',
    rim: [0, 10, 18],
    edge: 1.3,
    net: ['#c3c9d4', 1],
    crowd: [0.4, 0.9, 0.95, 1],
    chair: [0, 3.2, -19.8],
    court: (x, _z, j) =>
      (Math.abs(x) < 0.9 ? 0.8 : x < 0 ? 0.2 : 0.5) + j * 0.03,
    off: (x, _z, j) => [
      (Math.abs(x) < 0.9 ? 0.5 : x < 0 ? 0.12 : 0.24) + j * 0.03,
      0,
    ],
    build(k) {
      for (const s of [-1, 1]) {
        const col = s < 0 ? '#343a46' : '#8d95a4',
          trim = s < 0 ? '#4a515f' : '#b2b9c6';
        for (let i = 0; i < 8; i++) {
          const y = 0.9 + i * 1.22,
            x = s * (10.6 - i * 0.74),
            r = 2.3 - i * 0.12;
          k.post(r - 0.1, r, 1.42, x, y, -21, col, [0, 0, s * 0.545], 12);
          k.hoop(r + 0.03, 0.13, x - s * 0.33, y + 0.6, -21, trim, [
            Math.PI / 2,
            s * -0.545,
            0,
          ]);
          if (i > 0 && i % 2)
            k.pane(
              0.4,
              0.62,
              x - s * 0.2,
              y,
              -21 + r + 0.05,
              s < 0 ? '#aab6cc' : '#e8eefb',
              [0, 0, s * 0.545],
            );
        }
        k.post(0.1, 1.95, 1.9, s * 4.2, 10.9, -21, trim, [0, 0, s * 0.545], 12);
        k.box(9, 1.4, 5, s * 12, 0.6, -18.4, col)
          .box(2.2, 0.8, 26, s * 11.6, 0.2, -3, col)
          .box(2.2, 1.7, 26, s * 13.8, 0.6, -3, col);
      }
      stage(k, '#545b69');
      seatOf(k, '#6a7280', 3.6, 3.1, -19.8);
      k.box(1.5, 0.05, 9, 0, 0.12, -14, '#d8dfeb');
    },
    seats: () =>
      [-1, 1].flatMap((s) => [
        ...Array.from({ length: 22 }, (_, k) => ({
          x: s * (11.4 + (k % 2) * 0.3),
          y: 0.6,
          z: -13 + k * 0.98,
        })),
        ...Array.from({ length: 22 }, (_, k) => ({
          x: s * 13.7,
          y: 1.45,
          z: -13 + k * 0.98,
        })),
        ...Array.from({ length: 18 }, (_, k) => ({
          x: s * (8.2 + (k % 9) * 0.95),
          y: 1.3,
          z: -16.6 - Math.floor(k / 9) * 1.2,
        })),
      ]),
  },
  {
    // 5: the sun is behind something, and every shadow comes this way
    id: 'eclipse',
    name: 'under the covered sun',
    orb: null,
    low0: '#8a4326',
    sky: '#2e1b22',
    top: '#0a080e',
    glow: ['#ff9a4a', 0, 0.1, -1],
    clay: '#b87a54',
    ground: '#dba374',
    folk: '#f0c79c',
    body: '#c4b8b4',
    fog: [50, 130],
    sun: [-2.5, 8.5, -24],
    tint: '#ffc890',
    power: 2.7,
    fill: 0.72,
    low: '#6e4638',
    rim: [6, 9, -18],
    edge: 1.2,
    net: ['#59616f', 1.1],
    crowd: [0.35, 0.75, 1.05, 1.1],
    chair: [0, 3.5, -19.6],
    court: (x, z, j) =>
      0.2 +
      (Math.floor((Math.atan2(x, z + 20) * 57.3 + 180) / 4) % 2 ? 0.17 : 0) +
      j * 0.02,
    off: (x, z, j) => [
      0.11 +
        (Math.floor((Math.atan2(x, z + 20) * 57.3 + 180) / 3) % 2 ? 0.05 : 0) +
        j * 0.02,
      0,
    ],
    build(k) {
      k.lamp(15.4, 0, 9, -95, '#030407', [1, 1, 0.05])
        .ringOf(15.6, 0.36, 0, 9, -95, '#ffffff')
        .ringOf(16.5, 0.13, 0, 9, -95, '#8f9bb4')
        .ringOf(18.3, 0.08, 0, 9, -95, '#4a5469');
      for (let i = 0; i < 26; i++) {
        const s = i % 2 ? 1 : -1,
          h = 2.2 + jag(i, 37) * 4.6,
          x = s * (8.6 + jag(i, 71) * 13),
          z = -3 - jag(i, 53) * 20;
        k.rock(
          1,
          x,
          h * 0.4,
          z,
          '#262b35',
          [0.65, h * 0.62, 0.65],
          (jag(i, 3) - 0.5) * 0.35,
        );
      }
      stage(k, '#2c313c');
      terrace(k, 3, 17, -15.2, 0.5, 2.7, '#2c313c');
      seatOf(k, '#2c313c');
      for (let i = 0; i < 30; i++)
        k.lamp(
          0.06,
          (jag(i, 57) - 0.5) * 34,
          1.3 + jag(i, 91) * 1.8,
          -14.6 - jag(i, 33) * 3,
          '#c9d6f2',
        );
    },
    seats: () => [
      ...rows(3, 17, 1.35, -15.2, 0.5, 2.7),
      ...[-1, 1].flatMap((s) =>
        Array.from({ length: 14 }, (_, k) => ({
          x: s * (9.8 + (k % 3)),
          y: 0.1,
          z: -11 + k * 0.95,
        })),
      ),
    ],
  },
  {
    // 6: columns and an arch, a floor worn in a circle, and stripes of light across it
    id: 'champion',
    name: 'the old arena',
    orb: [-74, 10, 30],
    low0: '#cfe6f2',
    sky: '#4f9bd0',
    top: '#1c4f96',
    glow: ['#fff2cf', -1, 0.35, -0.5],
    clay: '#f3e2c4',
    ground: '#e2c79d',
    folk: '#cf9468',
    body: '#a89a90',
    fog: [60, 150],
    sun: [-24, 13, -3],
    tint: '#fff0cf',
    power: 3.0,
    fill: 1.0,
    low: '#8a7460',
    rim: [9, 9, -16],
    edge: 0.8,
    net: ['#d6dbe4', 1],
    crowd: [0.4, 0.85, 1, 1],
    chair: [0, 4.4, -20.4],
    court: (x, z, j) => {
      const r = hyp(x, z);
      return (
        (Math.abs(r - 4.4) < 0.42 || Math.abs(r - 1.4) < 0.42 ? 0.74 : 0.4) +
        j * 0.05
      );
    },
    off: (x, z, j) => [(hyp(x, z) > 11 ? 0.3 : 0.2) + j * 0.05, 0],
    build(k) {
      const col = (x: number, z: number, h: number, r = 0.55) => {
        k.box(r * 2.9, 0.5, r * 2.9, x, 0.25, z, '#a5adba').post(
          r * 0.86,
          r,
          h,
          x,
          h / 2 + 0.5,
          z,
          '#c2c8d3',
          [0, 0, 0],
          12,
        );
        if (h > 5) k.box(r * 2.8, 0.45, r * 2.8, x, h + 0.7, z, '#a5adba');
      };
      for (let i = 0; i < 6; i++) {
        col(-8.4, -12 + i * 3.6, i === 4 ? 2.4 : 7.2);
        col(8.4, -12 + i * 3.6, i === 1 ? 3.1 : i === 5 ? 1.6 : 7.2);
      }
      k.box(1.7, 0.8, 9, -8.4, 8.5, -8.4, '#a5adba').box(
        1.7,
        0.8,
        5.4,
        8.4,
        8.5,
        -2.8,
        '#a5adba',
      );
      for (let i = 0; i < 3; i++)
        for (const s of [-1, 1])
          k.box(
            15.5,
            0.95,
            1.4,
            s * 10.6,
            0.5 + i * 0.95,
            -15.6 - i * 1.3,
            '#59606e',
          );
      for (const s of [-1, 1])
        for (let i = 0; i < 4; i++) col(s * (4.6 + i * 3.9), -20.6, 6.2, 0.6);
      for (const s of [-1, 1])
        for (let i = 0; i < 3; i++)
          k.hoop(
            1.95,
            0.4,
            s * (6.55 + i * 3.9),
            7.2,
            -20.6,
            '#a5adba',
            [0, 0, 0],
            Math.PI,
          );
      stage(k, '#727a88');
      seatOf(k, '#8b93a1', 4.8, 4.3, -20.4);
      k.post(
        0.62,
        0.66,
        4.4,
        10.3,
        0.6,
        3.4,
        '#b2b9c5',
        [Math.PI / 2, 0, 0.5],
        12,
      );
    },
    seats: () => rows(3, 18, 0.92, -15.6, 0.98, 2.9),
  },
  {
    // 7: the sea has gone out: ribs of a ship, a leaning pier, mist
    id: 'tide',
    name: 'the drained harbour',
    orb: [36, 18, 11],
    low0: '#f1e3b4',
    sky: '#b5c9bd',
    top: '#6d8ea0',
    glow: ['#fff6cf', 0.6, 0.15, -1],
    clay: '#a3b4d0',
    ground: '#b4bccd',
    folk: '#e6dccb',
    body: '#d3a48f',
    fog: [22, 78],
    sun: [15, 15, -13],
    tint: '#fff2cc',
    power: 1.9,
    fill: 1.55,
    low: '#77808c',
    rim: [-8, 9, -18],
    edge: 0.6,
    net: ['#5b6470', 0.95],
    crowd: [0.3, 0.6, 0.85, 0.72],
    chair: [0, 4.7, -20.2],
    court: (x, z, j) =>
      0.5 + 0.13 * Math.sin(z * 1.9 + Math.sin(x * 0.8) * 1.3) + j * 0.015,
    off: (x, z, j) => [
      0.34 + 0.06 * Math.sin(z * 2.2 + Math.sin(x * 0.6) * 1.6) + j * 0.02,
      Math.min(0, -0.1 * rim(x, z)) + 0.16 * Math.sin(z * 1.1 + x * 0.5),
    ],
    build(k) {
      const X = -11.2,
        Z = -9.5;
      for (let i = 0; i < 9; i++) {
        const z = Z - 8 + i * 2.1,
          r = 3.7 * Math.sin(0.55 + (i / 8) * 2.1);
        k.hoop(
          r,
          0.2,
          X,
          r * 0.72,
          z,
          '#343c46',
          [0, 0, Math.PI + 0.42],
          Math.PI,
        );
      }
      k.box(0.5, 0.5, 19, X + 1.2, 0.0, Z, '#2b323b');
      for (let q = 0; q < 3; q++)
        k.box(
          0.16,
          0.7,
          15,
          X - 2.9 + q * 0.42,
          1.1 + q * 0.95,
          Z - 0.6,
          '#3d4650',
          [0, 0, 0.5],
        );
      k.post(
        0.16,
        0.24,
        11.5,
        X + 0.8,
        5.4,
        Z - 1,
        '#2b323b',
        [0, 0, 0.42],
        8,
      ).box(5.4, 0.16, 0.16, X - 1.3, 8.8, Z - 1, '#2b323b', [0, 0, 0.42]);
      for (let i = 0; i < 9; i++)
        for (const s of [0, 1])
          k.post(
            0.2,
            0.24,
            4.4 + jag(i, 7),
            9.9 + s * 2.4,
            1.4,
            -16 + i * 2.5,
            '#39424c',
            [0, 0, 0.05 - jag(i + s, 13) * 0.12],
            7,
          );
      k.box(3.5, 0.24, 22, 11.1, 3.4, -6.6, '#6b7580', [0, 0, 0.04]);
      stage(k, '#7a8490');
      terrace(k, 1, 18, -15.4, 0.1, 3, '#7a8490');
      terrace(k, 1, 16, -17.8, 0.1, 3, '#7a8490');
      for (const s of [-1, 1])
        k.post(0.24, 0.3, 5, s * 1.6, 2.1, -20.2, '#39424c', [0, 0, 0], 8);
      k.box(5, 0.3, 3, 0, 4.4, -20.2, '#6b7580');
      k.hoop(
        1.0,
        0.2,
        7.9,
        0.6,
        -8.8,
        '#2b323b',
        [0.4, 0.5, 0],
        Math.PI * 1.1,
      ).box(0.24, 3.0, 0.24, 7.9, 1.5, -8.9, '#2b323b', [0.1, 0.5, 0.35]);
      for (let i = 0; i < 12; i++)
        k.rock(
          3 + jag(i, 7) * 3,
          (i - 5.5) * 7,
          0.4,
          -44,
          '#4d5863',
          [1.5, 0.8, 1],
          i,
        );
    },
    seats: () => [
      ...Array.from({ length: 34 }, (_, k) => ({
        x: 10.3 + (k % 2) * 1.5,
        y: 3.5,
        z: -15.4 + Math.floor(k / 2) * 1.15,
      })),
      ...rows(1, 18, 1.9, -15.4, 0.1, 3),
      ...rows(1, 16, 2.4, -17.8, 0.1, 3),
      ...Array.from({ length: 7 }, (_, k) => ({
        x: -8.3,
        y: 0.1,
        z: -12 + k * 1.7,
      })),
    ],
  },
  {
    // 8: the same village a year later, all of it out, every lamp lit
    id: 'gulp2',
    name: 'the village, feast night',
    orb: [-52, 19, 9],
    low0: '#4c3b8a',
    sky: '#262060',
    top: '#0d0c2c',
    glow: ['#ff8ab0', 0, 0.02, -1],
    clay: '#b8695f',
    ground: '#d39aa6',
    folk: '#efc0a0',
    body: '#cdb9ae',
    fog: [50, 130],
    sun: [3, 24, 13],
    tint: '#dfd0ff',
    power: 1.7,
    fill: 1.15,
    low: '#6a4a5c',
    rim: [0, 9, -18],
    edge: 1.1,
    net: ['#f0f4fb', 1],
    crowd: [0.55, 1.05, 1.0, 1],
    chair: [0, 3.5, -19.6],
    court: (x, z, j) =>
      0.34 +
      (j > 0.8 ? 0.45 : j < 0.12 ? -0.16 : 0) +
      (Math.floor(hyp(x, z) / 1.7) % 2 ? 0.07 : 0),
    off: (x, z, j) => [
      0.15 +
        (j > 0.86 ? 0.4 : 0) +
        (Math.floor(hyp(x, z) / 1.7) % 2 ? 0.04 : 0),
      0,
    ],
    build(k) {
      village(k, true);
      stage(k, '#545c6b');
      terrace(k, 3, 19, -14.6, 0.35, 2.7, '#545c6b');
      seatOf(k, '#545c6b');
      const m: V3[] = [
        [-7.6, 7.2, -14.4],
        [7.6, 7.2, -14.4],
        [-9.6, 6.4, -4],
        [9.6, 6.4, -4],
        [-9, 5.6, 4],
        [9, 5.6, 4],
      ];
      for (const [x, y, z] of m)
        k.post(0.09, 0.12, y + 0.4, x, y / 2, z, '#8b94a4', [0, 0, 0], 6);
      k.string(m[0], m[1], 15, 0.5, 0.17)
        .string(m[0], [-20, 6.5, -17], 11, 0.8)
        .string(m[1], [20, 6.5, -17], 11, 0.8)
        .string(m[0], m[2], 10, 0.6, 0.15)
        .string(m[1], m[3], 10, 0.6, 0.15)
        .string(m[2], m[4], 8, 0.6)
        .string(m[3], m[5], 8, 0.6);
      for (const s of [-1, 1]) {
        k.box(1.5, 0.12, 6.4, s * 8.6, 0.95, 0.2, '#aeb7c6');
        for (let i = 0; i < 6; i++) {
          k.dome(0.3, s * 8.6, 1.12, -2.4 + i * 1.05, '#dfe5ef', [1, 0.6, 1]);
          if (i % 2)
            k.post(
              0.1,
              0.1,
              0.9,
              s * 8.6,
              0.5,
              -2.4 + i * 1.05,
              '#5d6675',
              [0, 0, 0],
              5,
            );
        }
      }
    },
    seats: () => [
      ...rows(3, 19, 0.92, -14.6, 0.35, 2.7),
      ...on(6, -9.5, 2.95, -18.3, 1.2),
      ...on(6, 9.6, 3.15, -18.6, 1.3),
      ...on(5, -4.9, 3.1, -22.6, 1.2),
      ...on(5, 5.4, 3.4, -23, 1.2),
      ...on(4, -16.4, 2.7, -15.8, 0.8),
      ...on(4, 17, 2.6, -16.4, 0.8),
      ...on(4, -13.2, 2.05, -6.4, 0.7),
      ...on(4, 13.4, 2.15, -7.3, 0.7),
      ...[-1, 1].flatMap((s) =>
        Array.from({ length: 16 }, (_, k) => ({
          x: s * (10.2 + (k % 2) * 1.1),
          y: 0.1,
          z: -11 + k * 0.95,
        })),
      ),
    ],
  },
  {
    // 9: nothing underneath: the floor has come loose from the moon, and she has filled the sky
    id: 'halley',
    name: 'her own ring, above everything',
    orb: [70, -6, 60],
    low0: '#0d1526',
    sky: '#060a16',
    top: '#02030a',
    glow: ['#16233f', -0.5, 0.2, -1],
    clay: '#c9d2e2',
    ground: '#b8bccb',
    folk: '#d6dae6',
    body: '#dfe3ee',
    fog: [70, 200],
    sun: [-7, 13, -20],
    tint: '#cfe2ff',
    power: 2.6,
    fill: 1.05,
    low: '#161c28',
    rim: [9, 9, 12],
    edge: 0.8,
    net: ['#e6eefb', 1],
    crowd: [0.4, 0.9, 0.9, 1],
    chair: [0, 4.3, -19.6],
    court: (x, z, j) =>
      0.5 + (j > 0.7 ? 0.09 : 0) - (j < 0.16 ? 0.24 : 0) + j * 0.04,
    off: (x, z, j) => {
      const r = rim(x, z);
      return r < 1.2
        ? [0.72, 0]
        : r < 2.8 && j > 0.32
          ? [0.34 + j * 0.1, -0.2 - ((j * 5) % 1) * 0.9]
          : r < 5 && j > 0.8
            ? [0.3, -0.7 - ((j * 9) % 1) * 2.4]
            : null;
    },
    row: (i) =>
      [
        [-3.4, 0.4, -14.2],
        [3.4, 0.6, -14.4],
        [-7.4, 1.4, -14.6],
        [7.8, 1.2, -14.8],
        [-10.8, 0.4, -12.2],
        [11.4, 0.6, -12.6],
        [-14.6, 2.0, -15],
        [15.4, 2.4, -15.6],
      ][i] as V3,
    build(k) {
      for (let i = 0; i < 7; i++) {
        const [x, y, z] = this.row!(i);
        k.rock(1.5, x, y - 0.75, z, '#7e8899', [1.05, 0.55, 0.9], i);
      }
      k.rock(2.9, 0, 2.6, -19.8, '#a3adbd', [1.1, 0.5, 0.8], 0.4);
      for (const [x, y, z, r] of RAFT)
        k.rock(r, x, y - r * 0.45, z, '#5c6677', [1.2, 0.5, 1], x);
      for (let i = 0; i < 90; i++) {
        const a = (i / 90) * Math.PI * 2,
          R = 27 + jag(i, 43) * 7;
        k.rock(
          0.35 + jag(i, 61) * 1.1,
          Math.cos(a) * R,
          -3 + Math.sin(a) * 9 + jag(i, 29) * 1.6,
          -30 + Math.sin(a) * -14,
          '#8a95a7',
          [1, 0.7, 1],
          i,
        );
      }
    },
    seats: () =>
      RAFT.flatMap(([x, y, z, r]) =>
        on(Math.round(r * 4), x, y + 0.05, z, r * 0.62),
      ),
  },
];
/** perches in the marsh: x, z, height */
export const PERCH: V3[] = [
  [-9.2, -13, 4.2],
  [-5.4, -16.8, 6.2],
  [5.6, -17.2, 5.4],
  [9.4, -13.4, 6.6],
  [-13.4, -17, 7.0],
  [13.8, -17.6, 4.6],
  [-10.6, -6, 2.6],
  [10.8, -6.6, 3.4],
  [-18, -14.5, 4.8],
  [18.4, -15, 6.0],
  [-10.2, 0.4, 1.5],
  [10.4, 0, 2.0],
  [-9, -21.5, 8.2],
  [9.4, -22, 7.8],
];
/** rafts of rock in open space: x, y, z, size */
export const RAFT: [number, number, number, number][] = [
  [-10.4, 1.6, -4.6, 1.7],
  [10.6, 2.4, -5.4, 1.8],
  [-15.4, 4.6, -10, 2.1],
  [15.6, 5.2, -11, 2.2],
  [-6.6, 5.0, -19.5, 1.7],
  [6.8, 5.8, -20, 1.8],
  [-10.8, 0.2, 2.6, 1.3],
  [10.9, 0.6, 2.2, 1.3],
  [-12, 7.6, -21, 1.9],
  [12.6, 8.4, -22, 1.9],
  [-19.6, 2.8, -18, 2.4],
  [20, 3.6, -19, 2.4],
];
