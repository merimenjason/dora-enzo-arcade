// The handlebar rider and the whip coach. Each joint has its own local origin,
// so anticipation, recoil, ear flicks and scarf movement layer onto the ride.
import * as THREE from 'three';
import { Sculpture, type Point } from './gasing-sculpt.js';

export interface RiderPose {
  drive?: number;
  throwCord?: number;
  recoil?: number;
  cheer?: boolean;
  slump?: boolean;
  studio?: boolean;
}

// Paint the curved fur surfaces once, in local coordinates. These still
// batch with the rest of each joint and need no texture or extra draw call.
function shapeFur(steps: number, sculpt: (x: number, y: number, z: number, shade: THREE.Color) => Point) {
  const mesh = new THREE.SphereGeometry(1, steps, Math.round(steps * 0.75));
  const pos = mesh.getAttribute('position');
  const colors = new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3);
  const shade = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    pos.setXYZ(i, ...sculpt(pos.getX(i), pos.getY(i), pos.getZ(i), shade));
    colors.setXYZ(i, shade.r, shade.g, shade.b);
  }
  mesh.setAttribute('color', colors);
  mesh.computeVertexNormals();
  return mesh;
}

export function buildRider(dora: boolean, mounted = true) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const chin = new THREE.Group();
  chin.position.set(0, 0.67, 0.055);
  body.add(chin);
  const fluff = dora ? 0xfff4e1 : 0x92929e;
  const snow = dora ? 0xfffdf2 : 0xe2ded7;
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
  if (dora) {
    for (const side of [-1, 1]) {
      trunk.oval(0xb51619, [0.056 * side, 0.415, 0.363], [0.041, 0.105, 0.025], [0, 0, side * 0.56]);
    }
    trunk.oval(jacket, [0, 0.495, 0.36], [0.078, 0.056, 0.048]);
  } else {
    trunk.oval(gold, [0, 0.48, 0.368], [0.057, 0.056, 0.032]);
  }
  trunk.mount(body, 0.02, 0.86, true);

  const tail = new Sculpture();
  const base = new THREE.Color(fluff),
    light = new THREE.Color(snow);
  const blush = new THREE.Color(dora ? 0xff9f89 : 0xde9387);
  const smooth = THREE.MathUtils.smoothstep;
  // A single tapered, curved plume. The pale tip curls back towards the ear.
  const plumeShape = shapeFur(32, (x, y, z, color) => {
    const u = (1 + y) / 2;
    const width = 0.082 + 0.135 * smooth(u, 0.13, 0.68);
    const bend = Math.sin(2.35 * u);
    color
      .copy(base)
      .multiplyScalar(0.69 + u * 0.32)
      .lerp(light, smooth(u, 0.57, 1));
    return [
      x * width - 0.567 * bend,
      0.78 * u - 0.114 * Math.sin(Math.PI * u),
      z * width - 0.335 * Math.sin(u * 2.53),
    ];
  });
  tail.add(plumeShape, fluff, [0, 0, 0]);
  const plume = tail.mount(body, 0, 0.91);
  plume.position.set(-0.055, 0.135, -0.218);

  const head = new Sculpture();
  // One continuous pear-shaped face, with the muzzle and cheeks blended
  // into the silhouette instead of separate intersecting spheres.
  const skull = shapeFur(48, (x, y, z, color) => {
    const cheek = Math.exp(-((y + 0.36) ** 2) * 5);
    const muzzle = Math.exp(-((y + 0.37) ** 2) * 5 - x * x * 7) * Math.max(0, z);
    color.copy(base).lerp(light, smooth(-y + 0.28 * muzzle, 0.04, 0.73));
    const pink = Math.exp(-((Math.abs(x) - 0.59) ** 2) * 32 - (y + 0.23) ** 2 * 49);
    color.lerp(blush, pink * smooth(z, 0.35, 0.72) * (dora ? 0.74 : 0.45));
    return [x * (0.421 + 0.059 * cheek), 0.131 + y * 0.374, 0.018 + z * 0.395 + 0.082 * muzzle];
  });
  head.add(skull, fluff, [0, 0, 0]);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      head.cord(
        dora ? 0x885940 : 0x453335,
        [
          [s * 0.108, 0.002, 0.424],
          [s * 0.33, -0.016 + i * 0.035, 0.417],
          [s * (0.52 + i * 0.025), -0.097 + i * 0.082, 0.366],
        ],
        0.0035,
        5
      );
    }
    for (let n = 0; n < 3; n++)
      head.oval(
        dora ? 0xc38166 : 0x64555a,
        [s * (0.085 + 0.028 * n), -0.002 + 0.021 * (n % 2), 0.441 - n * 0.013],
        [0.009, 0.009, 0.008]
      );
    // A shallow smile and a soft lip under the rose nose.
    head.cord(
      ink,
      [
        [0, -0.018, 0.452],
        [s * 0.046, -0.039, 0.44],
        [s * 0.103, -0.019, 0.429],
      ],
      0.007
    );
  }
  head.oval(0xb85851, [0, 0.023, 0.464], [0.055, 0.032, 0.024], undefined, 20);
  head.oval(0xffae94, [-0.013, 0.034, 0.484], [0.02, 0.008, 0.006]);
  head.cord(
    ink,
    [
      [0, 0.012, 0.466],
      [0, -0.006, 0.461],
      [0, -0.02, 0.451],
    ],
    0.007
  );
  for (let i = 0; i < 3; i++) {
    const lock = shapeFur(12, (x, y, z, c) => {
      const u = (1 + y) / 2;
      c.copy(base).lerp(light, u);
      return [x * 0.065 * (1 - u * 0.57) - 0.088 * u * u, u * (i === 1 ? 0.131 : 0.101), z * 0.056 - 0.042 * u];
    });
    head.add(lock, fluff, [0.065 * i - 0.047, 0.421, 0.104]);
  }
  head.mount(chin, 0.02, 0.85, true);

  const eyes = new Sculpture(),
    ears: THREE.Mesh[] = [],
    arms: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    const ear = new Sculpture();
    const pink = new THREE.Color(dora ? 0xffab9a : 0xe99a91);
    const inside = new THREE.Color(0xa54f57);
    const shell = shapeFur(32, (x, y, z, c) => {
      const hollow = smooth(z, 0.38, 0.94);
      c.copy(base)
        .lerp(pink, smooth(z, 0.39, 0.62))
        .lerp(inside, hollow * (0.48 - 0.33 * y));
      return [0.182 * x * (1 + 0.1 * y), 0.155 + 0.272 * y, 0.098 * z - 0.109 * hollow + 0.04 * y * y];
    });
    ear.add(shell, fluff, [0, 0, 0]);
    const pinna = ear.mount(chin, 0, 0.86);
    pinna.position.set(0.256 * s, 0.342, -0.046);
    ears.push(pinna);

    // Shallow sockets follow the slope of the face. A shaded iris and two
    // asymmetric glints keep the eyes legible at arena scale.
    const yaw = s * 0.44;
    const eye = (paint: number, dx: number, dy: number, dz: number, size: Point) =>
      eyes.oval(
        paint,
        [s * 0.172 + Math.cos(yaw) * dx + Math.sin(yaw) * dz, dy, 0.372 + Math.cos(yaw) * dz - Math.sin(yaw) * dx],
        size,
        [0, yaw, 0],
        20
      );
    eye(0x321824, 0, 0, 0, [0.079, 0.093, 0.035]);
    eye(dora ? 0x892738 : 0x77462e, 0, -0.007, 0.008, [0.069, 0.076, 0.033]);
    eye(dora ? 0x3d1020 : 0x211621, 0, 0.01, 0.017, [0.06, 0.063, 0.029]);
    eye(dora ? 0xff8868 : 0xe3aa61, 0.011, -0.05, 0.034, [0.025, 0.01, 0.005]);
    eye(0xffffff, -0.021, 0.033, 0.044, [0.019, 0.021, 0.008]);
    eye(0xfff9ec, 0.023, 0.003, 0.046, [0.008, 0.008, 0.004]);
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
    const hand = paw.mount(body);
    hand.position.set(s * 0.273, 0.425, 0.182);
    arms.push(hand);
  }
  const blink = eyes.mount(chin, 0.13, 0.24);
  blink.position.y = 0.144;
  const smile = new Sculpture();
  smile.oval(ink, [0, -0.021, 0], [0.059, 0.052, 0.014], [0.59, 0, 0]);
  smile.oval(0xff8984, [0, -0.041, -0.002], [0.037, 0.016, 0.009], [0.59, 0, 0]);
  const mouth = smile.mount(chin);
  mouth.position.set(0, -0.035, 0.429);

  const fabric = new Sculpture();
  if (dora) {
    for (let i = 0; i < 2; i++) {
      const ribbon = shapeFur(16, (x, y, z, c) => {
        const u = (1 + y) / 2;
        c.setHex(i ? 0xc51929 : 0xf23b20);
        return [
          0.52 * u + x * 0.035,
          0.06 * Math.sin(6 * u) + (i ? 0.32 : 0.105) * u + z * 0.065,
          -0.47 * u + x * 0.026,
        ];
      });
      fabric.add(ribbon, jacket, [0, 0, 0]);
    }
    fabric.oval(jacket, [0, 0, 0], [0.105, 0.099, 0.121]);
  } else {
    fabric.ring(0xffc866, [0, 0, 0], 0.151, 0.042, [0, 0, 0]);
    fabric.ring(0xeb9030, [0, 0, -0.047], 0.141, 0.034, [0, 0, 0]);
  }
  const knot = fabric.mount(body);
  knot.position.set(dora ? 0.188 : -0.188, 0.53, -0.218);

  if (mounted) {
    const bar = new Sculpture();
    bar.turn(
      0x4f2419,
      [0, 0, 0],
      [
        [0.439, -0.089],
        [0.426, -0.059],
        [0.384, -0.03],
        [0.371, 0.013],
        [0, 0.016],
      ],
      48
    );
    bar.ring(gold, [0, -0.031, 0], 0.386, 0.013, undefined, 48);
    for (const side of [-1, 1]) {
      bar.drum(0x492122, [0.302 * side, -0.082, 0.401], 0.054, 0.071, 0.078, 16);
      bar.ring(gold, [0.302 * side, -0.052, 0.401], 0.047, 0.011);
    }
    bar.drum(0x532b20, [0, 0.311, 0.435], 0.041, 0.352, 0.041, 16, [0, 0, Math.PI / 2]);
    for (const x of [-0.169, 0.169]) bar.ring(gold, [x, 0.311, 0.435], 0.041, 0.008, [0, Math.PI / 2, 0]);
    bar.drum(0x8f3e22, [0, 0.011, 0], 0.364, 0.04, 0.382, 32);
    bar.cord(
      gold,
      [
        [-0.31, -0.117, 0.399],
        [-0.296, 0.25, 0.425],
        [-0.244, 0.307, 0.434],
        [0, 0.312, 0.435],
        [0.244, 0.307, 0.434],
        [0.296, 0.25, 0.425],
        [0.31, -0.117, 0.399],
      ],
      0.026,
      26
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
    body.position.y = mounted ? 0.12 * joy : 0;
    body.rotation.x = mounted && !studio ? 0.07 * drive - 0.14 * recoil : 0;
    const blinkTime = (beat + 0.4) % 3.27;
    const eyelid = Math.min(1, Math.abs(blinkTime - 1.4) * 17, Math.abs(blinkTime - 1.6) * 20);
    blink.scale.y = slump ? 0.36 : Math.max(0.06, eyelid * (1 - 0.63 * recoil));
    chin.rotation.set(
      (studio ? -0.085 : -0.52) + drive * 0.14 + recoil * 0.24 + Number(slump) * 0.78 + 0.038 * bob,
      0.14 * Math.sin(beat * 2.38),
      0.07 * Math.sin(beat * 2.9) + 0.23 * recoil
    );
    chin.position.y = 0.674 + 0.018 * bob - 0.075 * drive + 0.075 * joy;
    mouth.scale.y = slump ? 0.03 : 0.83 + 0.125 * bob + 0.18 * drive + 0.28 * joy;
    plume.rotation.x = 0.17 * Math.sin(beat * 5) - 0.55 * drive;
    plume.rotation.y = 0.19 * Math.sin(beat * 3.8) + 0.08;
    knot.rotation.x = 0.23 * Math.sin(beat * 7) + drive * (0.3 + 0.33 * Math.sin(beat * 22));
    for (let i = 0; i < 2; i++) {
      const s = i * 2 - 1;
      ears[i].rotation.set(
        -drive * 0.91 + 0.104 * Math.sin(beat * 6 + i),
        -s * 0.18,
        -s * (0.38 + (slump ? 0.83 : 0) + 0.24 * recoil + 0.13 * Math.max(0, Math.sin(beat * 7 + i)) ** 12)
      );
      arms[i].rotation.set(
        0.001 - 0.78 * throwCord - joy * 1.92 + 0.42 * recoil + (studio && i === 1 ? -0.88 - 0.62 * bob : 0),
        s * (0.22 * joy + 0.06 * throwCord + (studio && i === 1 ? 0.43 : 0)),
        s * 0.17
      );
    }
  }
  const cordTip = () => arms[1].localToWorld(new THREE.Vector3(0, 0.28, 0.232));
  return { root, animate, cordTip };
}
