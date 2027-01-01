// The handlebar rider and the whip coach. Each joint has its own local origin,
// so anticipation, recoil, ear flicks and scarf movement layer onto the ride.
import * as THREE from 'three';
import { Sculpture } from './gasing-sculpt.js';

export interface RiderPose {
  drive?: number;
  throwCord?: number;
  recoil?: number;
  cheer?: boolean;
  slump?: boolean;
  studio?: boolean;
}

export function buildRider(dora: boolean, mounted = true) {
  const root = new THREE.Group();
  const chin = new THREE.Group();
  chin.position.set(0, 0.67, 0.055);
  root.add(chin);
  const fluff = dora ? 0xfff2d9 : 0x9298ab;
  const snow = dora ? 0xfffbed : 0xcad1dc;
  const rose = 0xf7a396;
  const ink = 0x442331;
  const jacket = dora ? 0xd62521 : 0xa95821;
  const gold = 0xffb842;
  const trunk = new Sculpture();
  trunk.oval(fluff, [0, 0.38, -0.015], [0.33, 0.355, 0.32], undefined, 20);
  trunk.oval(snow, [0, 0.36, 0.154], [0.268, 0.31, 0.21]);
  for (const s of [-1, 1]) {
    trunk.oval(rose, [s * 0.194, 0.071, 0.126], [0.105, 0.068, 0.192], [0, s * 0.2, 0]);
    trunk.oval(fluff, [s * 0.22, 0.216, -0.06], [0.162, 0.194, 0.22]);
    if (!dora) {
      trunk.oval(jacket, [s * 0.203, 0.418, 0.017], [0.158, 0.263, 0.299], [0, s * 0.27, 0]);
      for (let n = 0; n < 2; n++) trunk.oval(gold, [s * 0.172, 0.32 + n * 0.13, 0.31], [0.028, 0.028, 0.021]);
    }
  }
  // A rolled collar, scarf knot and the little pin that keeps them in place.
  trunk.ring(dora ? 0x9c1920 : 0x155060, [0, 0.54, 0], 0.277, 0.07, [-0.22 + Math.PI / 2, 0, 0]);
  trunk.ring(dora ? 0xf53825 : 0x22858a, [0, 0.57, 0], 0.29, 0.079, [0.13 + Math.PI / 2, 0, 0]);
  trunk.oval(gold, [0, 0.48, 0.368], [0.074, 0.08, 0.045]);
  trunk.mount(root, 0.02, 0.86, true);

  const tail = new Sculpture();
  for (let i = 0; i < 7; i++) {
    const u = i / 6,
      r = 0.119 + 0.067 * Math.sin(u * 3) - u * u * 0.055;
    tail.oval(
      i >= 5 ? snow : fluff,
      [-u * 0.738, 0.673 * u, -0.446 * Math.sin(u * 2.45)],
      [r * 0.79, r * 1.22, r],
      [0, 0, 0.39]
    );
  }
  const plume = tail.mount(root);
  plume.position.set(-0.08, 0.249, -0.228);

  const head = new Sculpture();
  head.oval(fluff, [0, 0.129, 0.028], [0.437, 0.368, 0.384], undefined, 24);
  for (const s of [-1, 1]) {
    head.oval(fluff, [s * 0.194, 0.054, 0.077], [0.267, 0.212, 0.306]);
    head.oval(snow, [s * 0.084, -0.023, 0.308], [0.138, 0.101, 0.119]);
    head.oval(rose, [s * 0.293, 0.041, 0.305], [0.082, 0.039, 0.027], [0, 0.53 * s, 0.1 * s]);
    for (let i = 0; i < 3; i++) {
      head.cord(
        dora ? 0x855c4a : 0x433e49,
        [
          [s * 0.146, -0.027, 0.403],
          [s * 0.33, -0.055 + i * 0.025, 0.408],
          [s * (0.53 + i * 0.021), -0.051 + i * 0.078, 0.399],
        ],
        0.0045,
        5
      );
    }
    head.oval(snow, [s * 0.058, 0.459, 0.057], [0.049, 0.114, 0.071], [0.17, 0, -s * 0.48]);
  }
  head.oval(0xa3474d, [0, 0.041, 0.43], [0.057, 0.038, 0.034]);
  head.oval(0xffad9c, [-0.014, 0.052, 0.456], [0.026, 0.013, 0.012]);
  head.oval(snow, [0, 0.46, 0.102], [0.063, 0.105, 0.09], [0.24, 0, 0.12]);
  head.mount(chin, 0.02, 0.85, true);

  const eyes = new Sculpture(),
    ears: THREE.Mesh[] = [],
    arms: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    const ear = new Sculpture();
    ear.oval(fluff, [0, 0.148, 0], [0.203, 0.252, 0.088], undefined, 18);
    ear.oval(dora ? 0xd17872 : 0xbb6976, [0, 0.151, 0.039], [0.169, 0.215, 0.073], undefined, 18);
    ear.oval(rose, [0, 0.172, 0.063], [0.14, 0.179, 0.057]);
    ear.oval(fluff, [0, 0.019, 0.102], [0.102, 0.081, 0.057]);
    const pinna = ear.mount(chin);
    pinna.position.set(0.249 * s, 0.36, -0.068);
    ears.push(pinna);

    eyes.oval(ink, [s * 0.184, 0, 0.369], [0.09, 0.104, 0.052], [0, s * 0.43, 0], 16);
    eyes.oval(dora ? 0x99112e : 0x362b34, [s * 0.19, -0.004, 0.381], [0.078, 0.089, 0.051], [0, s * 0.43, 0], 16);
    eyes.oval(dora ? 0xff3a50 : 0x9b6741, [s * 0.2, -0.044, 0.41], [0.044, 0.028, 0.014], [0, s * 0.43, 0]);
    eyes.oval(0xffffff, [s * 0.19 - 0.015, 0.032, 0.426], [0.028, 0.032, 0.015]);
    eyes.oval(0xffffff, [s * 0.19 + 0.027, -0.021, 0.426], [0.011, 0.011, 0.011]);
    const paw = new Sculpture();
    paw.oval(fluff, [0, -0.025, 0.123], [0.098, 0.106, 0.19], [0.12, 0, -s * 0.12]);
    paw.oval(rose, [0, -0.061, 0.263], [0.084, 0.081, 0.081]);
    for (let i = -1; i < 2; i++) paw.oval(0xffc9aa, [0.039 * i, -0.073, 0.317], [0.024, 0.044, 0.031]);
    if (!mounted && s === 1) {
      // Wooden shuttle with coiled silk. The live whip attaches to its nose.
      paw.drum(0x5d331b, [0, 0.001, 0.319], 0.043, 0.592, 0.061, 10, [-0.3, 0, 0]);
      for (let i = 0; i < 5; i++)
        paw.ring(gold, [0, 0.107 + i * 0.031, 0.281 - i * 0.009], 0.071, 0.023, [1.27, 0, 0], 10);
    }
    const hand = paw.mount(root);
    hand.position.set(s * 0.273, 0.425, 0.182);
    arms.push(hand);
  }
  const blink = eyes.mount(chin, 0.13, 0.24);
  blink.position.y = 0.151;
  const smile = new Sculpture();
  smile.oval(ink, [0, -0.047, 0.41], [0.067, 0.067, 0.019]);
  smile.oval(0xff7182, [0, -0.069, 0.424], [0.04, 0.033, 0.012]);
  const mouth = smile.mount(chin);

  const fabric = new Sculpture();
  if (dora) {
    for (let i = 0; i < 2; i++)
      fabric.cord(
        i ? 0xc51929 : 0xf23b20,
        [
          [0, 0, 0],
          [-0.12, 0.09 + i * 0.083, -0.15],
          [-0.31, 0.067 + i * 0.16, -0.297],
          [-0.49, 0.156 + i * 0.208, -0.442],
        ],
        i ? 0.044 : 0.06
      );
    fabric.oval(jacket, [0, 0, 0], [0.105, 0.099, 0.121]);
  } else {
    fabric.ring(0xffc866, [0, 0, 0], 0.151, 0.042, [0, 0, 0]);
    fabric.ring(0xeb9030, [0, 0, -0.047], 0.141, 0.034, [0, 0, 0]);
  }
  const knot = fabric.mount(root);
  knot.position.set(-0.188, 0.53, -0.218);

  if (mounted) {
    const bar = new Sculpture();
    bar.drum(gold, [0, -0.035, 0], 0.388, 0.108, 0.43, 32);
    bar.drum(0x8f3e22, [0, 0.011, 0], 0.364, 0.04, 0.382, 32);
    bar.cord(
      gold,
      [
        [-0.31, -0.117, 0.399],
        [-0.28, 0.291, 0.425],
        [0, 0.312, 0.435],
        [0.28, 0.291, 0.425],
        [0.31, -0.117, 0.399],
      ],
      0.036,
      18
    );
    bar.mount(root, 0.53, 0.29);
  }
  function animate(
    t: number,
    { drive = 0, throwCord = 0, recoil = 0, cheer = false, slump = false, studio = false }: RiderPose
  ) {
    const beat = t + (dora ? 0 : 1.85);
    const bob = Math.sin(beat * 4.3);
    const joy = cheer ? Math.abs(Math.sin(beat * 8)) : 0;
    const blinkTime = (beat + 0.4) % 3.27;
    const eyelid = Math.min(1, Math.abs(blinkTime - 1.4) * 17, Math.abs(blinkTime - 1.6) * 20);
    blink.scale.y = slump ? 0.36 : 0.89 * Math.max(0.06, eyelid * (1 - 0.63 * recoil));
    chin.rotation.set(
      (studio ? -0.085 : -0.36) + drive * 0.28 + recoil * 0.24 + Number(slump) * 0.78 + 0.038 * bob,
      0.14 * Math.sin(beat * 2.38),
      0.07 * Math.sin(beat * 2.9) + 0.23 * recoil
    );
    chin.position.y = 0.674 + 0.018 * bob - 0.075 * drive + 0.075 * joy;
    mouth.scale.y = slump ? 0.03 : 0.67 + 0.185 * bob + 0.24 * drive + 0.38 * joy;
    plume.rotation.x = 0.17 * Math.sin(beat * 5) - 0.55 * drive;
    plume.rotation.y = 0.39 * Math.sin(beat * 3.8) + 0.48;
    knot.rotation.x = 0.23 * Math.sin(beat * 7) + drive * (0.3 + 0.33 * Math.sin(beat * 22));
    for (let i = 0; i < 2; i++) {
      const s = i * 2 - 1;
      ears[i].rotation.set(
        -drive * 0.91 + 0.104 * Math.sin(beat * 6 + i),
        s * 0.17,
        -s * (0.4 + (slump ? 0.83 : 0) + 0.24 * recoil + 0.13 * Math.max(0, Math.sin(beat * 7 + i)) ** 12)
      );
      arms[i].rotation.set(
        0.001 - 0.78 * throwCord - joy * 1.92 + 0.42 * recoil + (studio && i === 1 ? -0.85 - 0.62 * bob : 0),
        s * (0.22 * joy + 0.06 * throwCord),
        s * 0.17
      );
    }
  }
  return { root, animate };
}
