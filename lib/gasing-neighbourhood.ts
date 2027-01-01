// Outside the bowl. Everything is built in batches so even hundreds of painted
// tiles, rosewood shutters and lantern tassels cost a handful of draw calls.
import * as THREE from 'three';
import { softDisc } from './gasing-textures.js';
import { Sculpture, TURN, type Point } from './gasing-sculpt.js';
import type { ArenaSpec } from './gasing-data.js';

const ink = 0x331926,
  jade = 0x14826c,
  rice = 0xffebc4,
  vermilion = 0xc13328,
  honey = 0xf9b844,
  wood = 0x6e3123;
const up: Point = [0, 0, 0];
type Animate = (time: number, impact: number, phase: number) => void;

function tableGuest(root: THREE.Group, x: number, z: number, uncle: boolean, coat: number): Animate {
  const torso = new Sculpture(),
    face = new Sculpture();
  const fur = uncle ? 0xba934e : coat;
  if (uncle) {
    // Uncle Teo's tortoiseshell, apron and checked kopi towel.
    torso.oval(0x633712, [0, 1.619, -0.659], [1.209, 1.422, 0.946]);
    torso.ring(0xc98c45, [0, 1.632, -0.406], 1.188, 0.11, up);
    torso.oval(rice, [0, 1.446, 0], [0.958, 1.141, 0.902]);
    torso.box(0xf8dfbb, [0.507, 2.01, 0.813], [0.481, 1.552, 0.148]);
    for (let i = 0; i < 6; i++) torso.box(0xd35939, [0.506, 1.396 + 0.24 * i, 0.894], [0.483, 0.077, 0.022]);
    for (let i = 0; i < 2; i++) torso.box(0xca5640, [0.39 + 0.224 * i, 2.008, 0.893], [0.062, 1.551, 0.044]);
    torso.drum(fur, [0, 2.544, 0.05], 0.517, 0.553);
    face.oval(fur, [0, 0.783, 0.284], [1.023, 0.938, 1.005], undefined, 20);
    face.oval(0xe1b469, [0, 0.347, 1.021], [0.761, 0.476, 0.562]);
    face.cord(
      ink,
      [
        [-0.457, 0.423, 1.462],
        [-0.3, 0.34, 1.537],
        [0, 0.289, 1.579],
        [0.3, 0.34, 1.537],
        [0.457, 0.423, 1.462],
      ],
      0.031,
      16
    );
    for (const side of [-1, 1]) {
      for (let n = 0; n < 3; n++)
        face.oval(0x876934, [side * (0.18 + n * 0.172), 1.513 - 0.042 * n, 0.807], [0.073, 0.056, 0.072]);
      face.cord(
        wood,
        [
          [side * 0.828, 1.021, 1.172],
          [side * 0.96, 1.04, 0.702],
          [side * 0.971, 0.91, 0.042],
        ],
        0.033
      );
    }
    face.cord(
      ink,
      [
        [-0.572, 1.016, 1.282],
        [0, 1.081, 1.261],
        [0.572, 1.016, 1.282],
      ],
      0.045
    );
    for (const s of [-1, 1]) {
      face.ring(wood, [s * 0.474, 1.003, 1.207], 0.38, 0.041, [0, s * 0.18, 0]);
      face.oval(0xe9c081, [s * 0.445, 1.003, 1.106], [0.283, 0.256, 0.157]);
      face.oval(ink, [s * 0.433, 0.988, 1.242], [0.114, 0.111, 0.063]);
      face.oval(rice, [s * 0.409, 1.021, 1.299], [0.038, 0.039, 0.019]);
      face.oval(wood, [s * 0.151, 0.594, 1.486], [0.045, 0.066, 0.045]);
      face.cord(
        rice,
        [
          [s * 0.214, 1.38, 1.112],
          [s * 0.476, 1.491, 1.027],
          [s * 0.769, 1.363, 0.971],
        ],
        0.075
      );
      torso.oval(fur, [s * 0.909, 1.362, 0.503], [0.36, 0.703, 0.366], [0, 0, s * 0.312]);
    }
  } else {
    torso.oval(fur, [0, 0.628, 0], [0.59, 0.632, 0.475]);
    torso.oval(rice, [0, 0.642, 0.26], [0.424, 0.511, 0.342]);
    torso.ring(jade, [0, 1.04, 0], 0.452, 0.114);
    face.oval(fur, [0, 0.431, 0.017], [0.747, 0.631, 0.638]);
    for (const s of [-1, 1]) {
      face.oval(fur, [s * 0.448, 0.865, 0], [0.302, 0.33, 0.158]);
      face.oval(0xffa083, [s * 0.45, 0.891, 0.086], [0.217, 0.231, 0.098]);
      face.oval(ink, [s * 0.271, 0.438, 0.583], [0.079, 0.113, 0.068]);
      face.oval(0xff9b68, [s * 0.39, 0.329, 0.549], [0.106, 0.063, 0.044]);
      face.oval(rice, [s * 0.123, 0.268, 0.532], [0.201, 0.169, 0.169]);
      torso.oval(fur, [s * 0.509, 0.793, 0.226], [0.155, 0.319, 0.18], [0, 0, s * 0.57]);
    }
    face.oval(ink, [0, 0.303, 0.708], [0.074, 0.046, 0.031]);
  }
  const parent = new THREE.Group();
  torso.mount(parent);
  const skull = face.mount(parent);
  const neck = uncle ? 2.495 : 0.924;
  skull.position.y = neck;
  skull.rotation.x = -0.18;
  root.add(parent);
  parent.rotation.y = -Math.sign(x) * (uncle ? 0.84 : 1.44);
  const initial = uncle ? -0.02 : 0.497;
  parent.position.set(x, initial, z);
  if (uncle) parent.scale.setScalar(1.055);
  return (t, impact) => {
    const a = t * 3.51 + x;
    parent.position.y = initial + 0.042 * Math.sin(a) + impact * 0.414 * Math.abs(Math.sin(a * 3));
    skull.position.y = neck + 0.08 * Math.sin(a) + impact * 0.16;
    skull.rotation.z = 0.057 * Math.sin(a * 0.778) + impact * 0.108;
    skull.rotation.y = 0.24 * Math.sin(a * 0.418);
    skull.rotation.x = (uncle ? -0.16 : -0.352) + 0.084 * Math.sin(a) + impact * 0.229;
  };
}

function coffee(root: THREE.Group, set: Sculpture, animate: Animate[], porcelain: boolean) {
  const stripe = porcelain ? 0x1458a1 : jade;
  const pot = new Sculpture();
  pot.turn(
    0xffedce,
    up,
    [
      [0, 0],
      [1.868, 0.054],
      [2.741, 0.426],
      [2.817, 0.56],
      [2.683, 0.615],
      [1.886, 0.347],
      [0, 0.347],
    ],
    48
  );
  pot.ring(stripe, [0, 0.581, 0], 2.729, 0.047, undefined, 40);
  pot.turn(
    0xffefd8,
    up,
    [
      [1.113, 0.324],
      [1.394, 0.673],
      [1.786, 2.762],
      [1.838, 3.081],
      [1.742, 3.18],
      [1.648, 3.083],
      [1.412, 1.096],
      [0, 0.81],
    ],
    48
  );
  pot.ring(stripe, [0, 2.641, 0], 1.757, 0.096, undefined, 40);
  pot.ring(stripe, [0, 2.336, 0], 1.694, 0.044, undefined, 40);
  pot.ring(0xffecca, [0, 3.117, 0], 1.74, 0.086, undefined, 40);
  pot.ring(0xffead3, [-1.773, 1.873, 0], 0.736, 0.174, up);
  pot.drum(porcelain ? 0x96541b : 0x3e1c12, [0, 2.976, 0], 1.667, 0.046, 1.579, 40);
  pot.ring(0xc8834a, [0, 3.004, 0], 1.544, 0.044, undefined, 40);
  for (let i = 0; i < 24; i++) {
    const a = (i * TURN) / 24;
    const r = 1.5 - 0.062 * Math.sin(a * 4);
    pot.oval(0xe6ac62, [Math.cos(a) * r, 3.013, Math.sin(a) * r], [0.116, 0.016, 0.069], [0, -a, 0], 8);
    pot.oval(stripe, [Math.cos(a) * 1.54, 1.58, Math.sin(a) * 1.54], [0.065, 0.283, 0.092], [0, -a, 0], 8);
  }
  pot.cord(
    0xbacacf,
    [
      [0, 2.688, 0],
      [-0.928, 3.204, -0.43],
      [-2.218, 4.123, -0.914],
    ],
    0.121
  );
  const mug = pot.mount(root, 0.12, 0.23, true);
  mug.position.set(-13.473, -1.932, -6.183);
  // Three rising wisps, tapered at the top by opacity and a slow twist.
  for (let i = 0; i < 3; i++) {
    const steam = new Sculpture();
    steam.cord(
      rice,
      [
        [0, 0, 0],
        [0.231, 0.664, 0.161],
        [-0.238, 1.307, 0.147],
        [0.062, 2.697, -0.24],
      ],
      0.061,
      18
    );
    const wisp = steam.mount(root);
    wisp.material.transparent = true;
    wisp.material.depthWrite = false;
    wisp.material.emissive.setHex(0xffebe1);
    animate.push((t) => {
      const age = (t * 0.481 + i * 0.337) % 1;
      wisp.position.set(-14.072 + i * 0.6, 1.049 + age * 1.291, -6.223 + i * 0.212);
      wisp.rotation.y = age * TURN + i;
      wisp.material.opacity = Math.sin(age * Math.PI) * 0.457;
      wisp.scale.y = 0.34 + age;
    });
  }
  const tin: Point = [13.668, -0.526, 0.443];
  if (!porcelain) {
    set.drum(vermilion, tin, 1.327, 2.823, 1.327, 24);
    set.drum(rice, tin, 1.346, 1.422, 1.346, 24);
    for (const s of [-1, 1]) set.drum(0xd2be95, [tin[0], tin[1] + s * 1.428, tin[2]], 1.362, 0.118, 1.362, 24);
    set.ring(ink, [tin[0], 0.959, tin[2]], 1.043, 0.041);
    set.oval(ink, [tin[0] - 0.52, 0.982, tin[2] + 0.14], [0.261, 0.041, 0.228]);
    set.drum(0xf4dfb4, [-12.353, -1.745, 3.395], 2.146, 0.267, 1.626, 28);
    set.ring(jade, [-12.353, -1.598, 3.395], 1.912, 0.044);
    for (let i = 0; i < 3; i++) {
      set.box(0xc5783e, [-12.432, -1.434 + i * 0.376, 3.293], [2.527, 0.337, 1.97], [0, i * 0.34, 0]);
      set.box(0xfbb957, [-12.432, -1.279 + i * 0.376, 3.293], [2.318, 0.071, 1.775], [0, i * 0.34, 0]);
    }
    set.box(0xffef98, [-12.239, -0.428, 3.492], [0.658, 0.18, 0.618], [0, 0.689, 0]);
  }
}

function lanterns(root: THREE.Group, set: Sculpture, animate: Animate[], r: number, sunset: boolean) {
  const lights = new Sculpture();
  for (let i = 0; i < 13; i++) {
    const a = ((i - 6) * Math.PI) / 13;
    const x = Math.sin(a) * r,
      z = -Math.cos(a) * r;
    const y = 2.85 + 0.94 * Math.cos(i * 1.57);
    set.drum(ink, [x, 0.97, z], 0.097, 5.9, 0.128, 8);
    for (const s of [-1, 1]) set.drum(ink, [x, y + s * 0.68, z], 0.39, 0.14, 0.426, 10);
    set.ring(honey, [x, y - 0.58, z], 0.446, 0.037, undefined, 12);
    lights.oval(i % 2 === 0 || sunset ? 0xe54522 : 0xffb736, [x, y, z], [0.698, 0.824, 0.698]);
    for (let j = 0; j < 5; j++) {
      const h = j * 0.257 - 0.514;
      set.ring(vermilion, [x, y + h, z], 0.704 * Math.sqrt(1 - h * h * 1.39), 0.024, undefined, 16);
    }
  }
  const lamps = lights.mount(root);
  lamps.material.emissive.setHex(0xfc7116);
  animate.push((t, hit, phase) => {
    lamps.material.emissiveIntensity = 0.58 + 0.117 * Math.sin(t * 3.34) + hit * 0.38 + (phase - 1) * 0.12;
  });
}

function botanicals(set: Sculpture, x: number, z: number, pink: boolean) {
  set.drum(0xa55137, [x, -1.069, z], 1.033, 1.746, 0.733);
  set.ring(0xc87552, [x, -0.267, z], 1.045, 0.149);
  set.drum(0x38242b, [x, -0.151, z], 0.893, 0.134);
  for (let i = 0; i < 9; i++) {
    const a = (i * TURN) / 9,
      r = 0.963 + (i % 3) * 0.204;
    set.oval(
      i % 2 ? 0x2f8561 : 0x1c543f,
      [x + r * Math.sin(a) * 0.734, 0.699, z + r * Math.cos(a) * 0.734],
      [0.419, r + 0.217, 0.121],
      [0.718, -0 + a, 0],
      10
    );
    if (pink && i % 2 === 0) {
      const tx = x + Math.sin(a) * r,
        tz = z + Math.cos(a) * r;
      for (let j = 0; j < 5; j++) {
        const b = (j * TURN) / 5;
        set.oval(
          i % 4 ? 0xff767b : 0xfdc5a7,
          [tx + 0.27 * Math.cos(b), 1.969, tz + 0.27 * Math.sin(b)],
          [0.354, 0.094, 0.193],
          [0, -b, 0],
          10
        );
      }
      set.oval(honey, [tx, 2.07, tz], [0.147, 0.129, 0.147]);
    }
  }
}

export function buildNeighbourhood(root: THREE.Group, arena: ArenaSpec) {
  const set = new Sculpture(),
    animate: Animate[] = [];
  const { index, bowlRadius: r } = arena;
  if (index === 3) {
    // A clockmaker's orrery, visible through the gaps around the astrolabe.
    set.drum(0x111330, [0, -4.838, 0], 26, 0.75, 25, 48);
    for (let i = 0; i < 8; i++) {
      const a = (i * TURN) / 8;
      const cog = new Sculpture();
      cog.ring(i % 2 ? 0xe9af4a : 0x935932, [0, 0, 0], 4.172, 0.32, undefined, 40);
      cog.ring(honey, [0, 0.24, 0], 4.171, 0.062, undefined, 40);
      cog.drum(0xc67d46, [0, 0, 0], 0.771, 0.711);
      cog.oval(0x4ca8cf, [0, 0.38, 0], [0.412, 0.446, 0.412]);
      for (let j = 0; j < 24; j++) {
        const b = (j * TURN) / 24;
        cog.box(0xb87837, [4.558 * Math.cos(b), 0, 4.558 * Math.sin(b)], [0.691, 0.422, 0.515], [0, -b, 0]);
        if (j % 4 === 0)
          cog.box(0xf1b661, [2.318 * Math.cos(b), 0, 2.318 * Math.sin(b)], [3.476, 0.276, 0.351], [0, -b, 0]);
      }
      const brass = cog.mount(root, 0.44, 0.33);
      brass.position.set(13.594 * Math.cos(a), i % 2 ? -2.116 : -2.491, 13.594 * Math.sin(a));
      animate.push((t) => {
        brass.rotation.y = (i % 2 ? -1 : 1) * t * 0.152;
      });
    }
    for (let i = 0; i < 4; i++) {
      const body = new Sculpture();
      const R = r + 2.103 + i * 1.636;
      body.ring(0xbc803e, [0, 0, 0], R, 0.052, undefined, 64);
      const size = 0.649 + (i % 3) * 0.286;
      body.oval([0xa1d2df, 0xd88545, 0x8672c1, 0xdb9c72][i], [R, 0, 0], [size, size, size], undefined, 20);
      body.ring(honey, [R, 0, 0], size * 1.38, 0.089, [1.119, 0.69, 0], 32);
      const orbit = body.mount(root, 0.42, 0.288);
      orbit.position.y = 0.616 + i * 0.33;
      animate.push((t) => {
        orbit.rotation.y = i * 2.372 + t * (0.111 - i * 0.019);
      });
    }
  } else if (index === 6) {
    // In the finale the stage is suspended over clouds. The bronze gate's
    // drums ignite independently at the opening of each movement.
    set.ring(honey, [0, -0.622, 0], r + 0.217, 0.283, undefined, 72);
    for (let i = 0; i < 28; i++) {
      const a = (i * TURN) / 28;
      const R = r + 4.822 + (i % 4) * 1.42;
      set.oval(
        i % 2 ? 0x583654 : 0x8c485c,
        [Math.cos(a) * R, -4.194 + Math.sin(a * 4) * 1.358, Math.sin(a) * R],
        [4.501, 1.724, 4.501]
      );
    }
    for (const x of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const X = x * (13.06 + i * 0.312),
          Z = -7.8 + i * 5.67;
        set.drum(vermilion, [X, -1.126, Z], 0.57, 8.669, 0.685);
        for (const y of [-0.191, 2.517, 3.065]) set.drum(honey, [X, y, Z], 0.664, 0.234, 0.662);
        set.drum(wood, [X, 3.386, Z], 1.173, 0.638, 0.57);
        set.ring(honey, [X, 3.736, Z], 1.161, 0.112);
        const torch = new Sculpture();
        torch.oval(0xff6a22, [0, 0, 0], [0.704, 1.055, 0.704]);
        torch.drum(0xffd35b, [0, 0.846, 0], 0, 1.81, 0.647, 8);
        const flame = torch.mount(root);
        flame.position.set(X, 4.308, Z);
        flame.material.emissive.setHex(0xfe4618);
        animate.push((t, impact, phase) => {
          flame.visible = phase >= i + 1;
          flame.scale.y = 0.831 + 0.233 * Math.sin(t * 9.191 + i) + impact * 0.665;
          flame.material.emissiveIntensity = 0.72 + phase * 0.267;
        });
      }
    }
    for (let i = 0; i < 3; i++) {
      set.box(i % 2 ? 0x583153 : 0x921e1a, [0, 3.712 + i * 0.53, -14.418], [27 - i * 2.177, 0.59, 1.837]);
      set.box(honey, [0, 3.551 + i * 0.53, -13.419], [27 - i * 2.177, 0.16, 0.182]);
    }
    for (let i = 0; i < 14; i++) {
      set.drum(vermilion, [1.849 * i - 12.016, 0.539, -14.263], 0.176, 6.317);
    }
    lanterns(root, set, animate, 17.146, true);
  } else {
    // Separate shelf and foliage palettes for daylight, porcelain, storm,
    // the dragon kiln and the neighbourhood court.
    const floor = [0xad733f, 0x773039, 0x375969, 0, 0x592e30, 0x606866][index];
    set.box(floor, [0, -2.533, 0], [56, 1.145, 45]);
    if (index === 2) {
      for (let i = 0; i < 24; i++)
        set.box(i % 2 ? 0x1b343d : 0x21333e, [0, -1.94, i * 1.449 - 16.025], [48, 0.031, 0.078]);
      for (let i = 0; i < 3; i++) set.box(wood, [0, 0.498 + i * 1.351, -14.11], [47, 0.299, 0.159]);
      for (let i = -6; i <= 6; i++) set.box(0x604038, [i * 3.404, 1.716, -14], [0.446, 7.39, 0.382]);
    } else if (index === 4) {
      for (let i = 0; i < 13; i++) {
        const a = (i * TURN) / 13;
        const X = 16 * Math.cos(a),
          Z = 16 * Math.sin(a);
        for (let j = 0; j < 6; j++) {
          const x = X + (j % 2 ? 1.603 : -1.603) * Math.sin(a),
            z = Z - (j % 2 ? 1.603 : -1.603) * Math.cos(a);
          set.box(j % 2 ? 0x7e3726 : 0x964936, [x, -1.441 + j * 0.897, z], [1.295, 0.81, 3.694], [0, -a, 0]);
          set.box(
            j % 2 ? 0x964936 : 0x7e3726,
            [2 * X - x, -1.441 + j * 0.897, 2 * Z - z],
            [1.295, 0.81, 3.694],
            [0, -a, 0]
          );
        }
        const R = 11.604 + (i % 2) * 1.29;
        const jar: Point = [R * Math.cos(a), -1.91, R * Math.sin(a)];
        set.turn(i % 2 ? 0xcb573e : 0x298481, jar, [
          [0.57, 0],
          [0.89, 1.353],
          [0.877, 1.84],
          [0.45, 2.318],
          [0.472, 2.527],
          [0.31, 2.527],
          [0.364, 1.288],
        ]);
        set.ring(honey, [jar[0], jar[1] + 1.834, jar[2]], 0.866, 0.072);
      }
    } else {
      for (let i = -10; i <= 10; i++) {
        set.box(wood, [i * 2.275, -1.923, 0], [0.022, 0.03, 35]);
        set.box(wood, [0, -1.923, i * 2.275], [46, 0.03, 0.022]);
      }
      for (let i = -7; i <= 7; i++) {
        const x = i * 3.044;
        if (index === 5) {
          set.box(0x2f4359, [x, 4.36, -17.66], [3.053, 13, 2.87]);
          for (let j = 0; j < 4; j++) {
            set.box((i + j) % 3 ? 0xffc567 : 0x10192f, [x, 1 + j * 2.614, -16.19], [1.927, 1.432, 0.23]);
            set.box(rice, [x, 1 + j * 2.614, -15.971], [0.126, 1.53, 0.147]);
          }
        } else {
          set.box(i % 2 ? 0x7d3f2d : 0x276864, [x, 2.88, -15.98], [3.032, 9.718, 1.462]);
          for (let j = 0; j < 12; j++) {
            set.box(
              i % 2 ? 0xa76636 : 0x3b8371,
              [x, 0.13 + j * 0.505, -15.169],
              [2.664, 0.273, 0.281],
              [0.262, 0, 0]
            );
          }
          set.box(wood, [x - 1.411, 2.917, -14.833], [0.224, 10, 0.417]);
        }
      }
    }
    if (index <= 1) coffee(root, set, animate, index === 1);
    if (index !== 4) {
      for (const s of [-1, 1]) {
        botanicals(set, 16.519 * s, -0.529, index === 1);
        botanicals(set, 12.078 * s, 6.119, index === 1);
        if (index !== 0) botanicals(set, 15.122 * s, -8.558, index === 1);
        if (index === 5) {
          set.box(0xbcc6bb, [s * 16.71, 3.708, -6.167], [2.436, 11.422, 2.678]);
          set.box(0x24968e, [s * 16.71, -0.59, -6.167], [2.483, 2.729, 2.714]);
        }
      }
    }
    if (index !== 5) lanterns(root, set, animate, 17.816, index === 4);
    // Shelved spectators lean towards the ring and react to impacts together.
    for (const s of [-1, 1]) {
      const x = s * (r + 1.454),
        z = -2.904;
      const uncle = index === 0 && s > 0;
      const size = uncle ? 1.93 : 1.341;
      set.drum(wood, [x, -1.03, z], size, 1.781, size * 0.84);
      set.drum(honey, [x, -0.105, z], size, 0.188, size);
      if (!uncle) set.drum(jade, [x, 0.246, z], size * 0.806, 0.481, size * 0.961);
      animate.push(tableGuest(root, x, z, uncle, s > 0 ? 0xc47641 : 0xe8b57c));
    }
  }
  set.mount(root, 0.084, 0.596, true);
  if (index !== 3 && index !== 6) {
    // Soft local occlusion anchors each large silhouette to the shelf.
    const shade = new THREE.MeshBasicMaterial({
      map: softDisc(),
      color: 0x230f1a,
      transparent: true,
      opacity: 0.863,
      depthWrite: false,
    });
    const plane = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    const marks: [number, number, number][] = [[0, 0, r + 6.962]];
    for (const side of [-1, 1]) {
      marks.push([side * (r + 1.454), -2.904, index === 0 && side > 0 ? 3.651 : 2.542]);
      if (index !== 4) marks.push([side * 16.519, -0.529, 2.166], [side * 12.078, 6.119, 2.166]);
      if (index > 0 && index !== 4) marks.push([side * 15.122, -8.558, 2.166]);
      if (index === 5) marks.push([side * 16.71, -6.167, 3.811]);
    }
    if (index < 2) marks.push([-13.473, -6.183, 4.499]);
    if (index === 0) marks.push([13.668, 0.443, 2.61], [-12.353, 3.395, 3.26]);
    if (index === 4)
      for (let i = 0; i < 13; i++) {
        const a = (i * TURN) / 13,
          dist = 11.604 + (i % 2) * 1.29;
        marks.push([dist * Math.cos(a), dist * Math.sin(a), 1.84]);
      }
    const decals = new THREE.InstancedMesh(plane, shade, marks.length);
    marks.forEach(([x, z, radius], i) =>
      decals.setMatrixAt(i, new THREE.Matrix4().makeScale(radius, 1, radius).setPosition(x, -1.892, z))
    );
    root.add(decals);
  }
  return (t: number, hit: number, phase: number) => {
    for (const move of animate) move(t, hit, phase);
  };
}
