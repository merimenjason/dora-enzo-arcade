// Halley's Backhand: Gulp, sculpted. All his weight is in front of him: he hops on both feet, swallows air until his throat is a
// balloon, bats the comet away with his belly, and goes down on it when a short one fools him.
import * as T from 'three/webgpu';
import {
  base,
  clamp,
  lerp,
  skin,
  type Kiln,
  type Pose,
  type Rig,
} from './halley-figures.js';
import { coat, type Look } from './halley-coat.js';
import { Doll, Feet, Swing, model } from './halley-model.js';

const LOOK: Look = {
  tone: 1.04,
  eye: ['#7a4a06', '#f3b61e', '#0a0705'],
  ball: 1.02,
  pupil: [0.36, 0.25],
  lid: ['#6f9152', '#2c3a1c'],
  mouth: [0, 0.4, 0.604, -0.13, 0.17, 0.19],
};
const BIG = 1.52,
  A = new T.Vector3(),
  B = new T.Vector3(),
  C = new T.Vector3(),
  M4 = new T.Matrix4(),
  QF = new T.Quaternion(),
  Q1 = new T.Quaternion(),
  Q2 = new T.Quaternion(),
  E = new T.Euler();
const LEG = [
  ['thighL', 'shinL', 'footL'],
  ['thighR', 'shinR', 'footR'],
];
/** `later`: a year on. Plum and gold, a good deal thinner, and he has got himself wristbands */
export function gulp(kiln: Kiln, later = false): Rig {
  const { root, body } = base(),
    m = model(later ? 'gulp2' : 'gulp')!,
    face = coat(m, {
      look: later ? { ...LOOK, lid: ['#7d3a5c', '#2c0f20'], tone: 1.14 } : LOOK,
      kiln,
      size: BIG,
      show: 0.5,
    }),
    d = new Doll(m, face.mat),
    S = new Swing(),
    mid = -d.foot * BIG * (later ? 1.08 : 1),
    feet = new Feet(
      [
        [0.42 * BIG * 1.2, -0.06 * BIG],
        [-0.42 * BIG * 1.2, -0.06 * BIG],
      ],
      2.3,
      0.42,
      0.5,
      true,
    );
  d.frame.scale.setScalar(BIG);
  if (later) {
    d.frame.scale.set(BIG * 0.92, BIG * 1.08, BIG * 0.9);
    const gold = skin('#e0a93c', { rough: 0.45, lit: true });
    for (const s of ['L', 'R']) {
      const hand = d.j['hand' + s].at0,
        arm = d.j['fore' + s].at0,
        w = new T.Mesh(new T.CylinderGeometry(0.088, 0.095, 0.075, 18), gold);
      w.position.copy(hand).lerp(arm, 0.22);
      w.quaternion.setFromUnitVectors(
        A.set(0, 1, 0),
        B.copy(arm).sub(hand).normalize(),
      );
      w.castShadow = true;
      d.hang('fore' + s).add(w);
    }
  }
  d.frame.position.y = mid;
  body.add(d.frame);
  let loose = 0,
    was = 0;
  return {
    root,
    body,
    mat: face.mat,
    feet,
    k: 1.05,
    tall: 2.6,
    mid: 0,
    hop: 0.62,
    move(p: Pose) {
      const { dt, t } = p,
        k = (r: number) => 1 - Math.exp(-r * dt),
        air =
          p.up > 0.9 ||
          p.thrown > 0.2 ||
          p.flop > 0.4 ||
          p.topple > 0.3 ||
          p.away > 0.5;
      loose += ((air ? 1 : 0) - loose) * k(22);
      feet.update(
        dt,
        root.position.x,
        root.position.z,
        root.rotation.y,
        air,
        1 + p.strain * 0.2 + p.puff * 0.08,
      );
      const run = feet.run * (1 - loose),
        // 1 in the middle of a leap, 0 while he stands
        fly = feet.bob,
        kick = Math.max(p.thrown, p.strain * 0.4),
        slow = 1 - Math.min(1, run + p.flop + p.thrown),
        breath = Math.sin(t * 2.2) * slow;
      // he lands, and it runs through all of him
      if (was > 0.5 && fly * run < 0.25) S.push('knee', 6);
      was = fly * run;
      const knee = clamp(S.to('knee', 0, 19, 0.36, dt), -0.4, 1),
        back = clamp(S.to('back', knee, 21, 0.4, dt), -0.5, 1),
        nod = clamp(S.to('nod', back, 19, 0.35, dt), -0.6, 1),
        puff = S.to('puff', p.puff, 24, 0.42, dt),
        hit = S.to('hit', p.hit, 34, 0.55, dt),
        wob = S.to('wob', p.vx * 0.02 + p.hit * 0.3, 14, 0.22, dt),
        sway = Math.sin(t * 1.5) * slow;
      d.rest();
      // ---- down on his belly, struggling; on his back, legs in the air ----
      d.move(
        'hips',
        sway * 0.015 * (1 - p.sad),
        -0.05 * (1 - fly) * run -
          knee * 0.1 -
          p.strain * 0.16 -
          p.puff * 0.03 -
          p.sad * 0.05 -
          p.wind * 0.08,
        hit * 0.13 - p.wind * 0.1,
      );
      d.turn(
        'hips',
        -hit * 0.2 + run * lerp(0.16, -0.05, fly) - p.strain * 0.1,
        p.guess * 0.25,
        p.lean * 0.12 + sway * 0.03,
      );
      d.turn(
        'spine',
        -hit * 0.36 -
          puff * 0.14 +
          back * 0.34 +
          p.sad * 0.3 -
          p.happy * 0.16 +
          p.flop * -0.22 +
          p.scared * -0.12 +
          p.strain * 0.35 +
          breath * -0.015 +
          p.wind * 0.3,
        p.guess * 0.3 + p.posed * -0.1 + Math.sin(t * 19) * 0.12 * p.strain,
        p.lean * 0.22 -
          sway * 0.02 +
          Math.sin(t * 9) * 0.12 * p.happy +
          Math.sin(t * 24) * 0.1 * p.tangle,
      );
      d.turn(
        'head',
        0.12 +
          clamp(-p.ly * 0.5, -0.2, 0.2) -
          puff * 0.12 +
          nod * 0.4 +
          p.sad * 0.36 -
          p.flop * 0.5 -
          p.dazzle * 0.3 +
          hit * 0.16 -
          p.happy * 0.14,
        clamp(p.lx * 1.4, -0.6, 0.6) * (1 - p.daze) +
          p.dazzle * Math.sin(t * 13) * 0.4,
        p.lean * -0.18 +
          Math.sin(t * 10) * 0.16 * p.daze +
          p.posed * 0.06 +
          sway * 0.02,
      );
      const b = 1 + puff * 0.17 + breath * 0.012 + knee * 0.07 - hit * 0.05;
      // the bone of the belly points forwards: across, out, up
      const thin = later ? 0.86 : 1;
      d.size(
        'belly',
        b * thin,
        thin * (later ? 0.8 : 1) + puff * 0.3 - hit * 0.34 + knee * 0.12,
        b,
      );
      d.move('belly', wob * 0.12, -knee * 0.05 - Math.abs(wob) * 0.02, 0);
      const th =
        1 +
        puff * 0.62 +
        0.035 * Math.max(0, Math.sin(t * 7)) * slow +
        p.happy * 0.18 * (0.5 + 0.5 * Math.sin(t * 9));
      d.size('throat', th, 1 + (th - 1) * 1.5, th);
      // ---- arms ----
      for (const [n, e, i] of [
        ['L', 1, 0],
        ['R', -1, 1],
      ] as const) {
        const w = Math.sin(t * 21 + i * 2.1),
          // out to the side and up
          out =
            0.16 +
            run * lerp(0.1, 0.75, fly) +
            puff * 0.62 +
            hit * 0.5 +
            p.strain * (0.6 + 0.2 * w) +
            p.happy * (1.75 + 0.25 * Math.sin(t * 9 + i)) +
            p.thrown * (1.2 + 0.5 * w) +
            p.flop * (1.15 + 0.22 * w) +
            p.topple * (1.1 + 0.3 * w) +
            p.tangle * 0.8 +
            p.dazzle * 0.5 -
            p.sad * 0.1 +
            breath * 0.02,
          // forwards and back
          fore =
            run * lerp(-0.45, 0.55, fly) +
            hit * 0.75 -
            p.strain * 0.9 -
            p.sad * 0.3 -
            p.dazzle * 1.5 +
            p.thrown * 0.6 * Math.cos(t * 17 + i) +
            p.wind * 0.7 -
            p.posed * 0.1;
        d.turn('upper' + n, fore, 0, e * clamp(out, -0.1, 2.3));
        d.turn(
          'fore' + n,
          -0.18 - puff * 0.1 - p.strain * 0.5 - p.dazzle * 0.7 + hit * 0.2,
          0,
          e * (0.12 + p.happy * 0.35 + p.thrown * 0.3 * w - puff * 0.3),
        );
        d.turn(
          'hand' + n,
          -0.2 * run + p.flop * 0.4 * w + p.happy * 0.3 * w,
          0,
          e * (0.1 + p.thrown * 0.4 * w + puff * 0.35),
        );
      }
      // ---- face ----
      const dizzy = p.daze > 0.3 ? 1 : 0,
        fear = p.scared,
        slant =
          p.strain || p.puff > 0.3
            ? 0.9
            : p.sad || fear
              ? -0.8
              : p.happy
                ? 0.1
                : 0.35;
      face.dizzy.value += (dizzy - face.dizzy.value) * k(12);
      face.spin.value = t * 8;
      face.look.set(clamp(p.lx * 2.6, -1, 1), clamp(p.ly * 2.2, -0.75, 0.75));
      face.wide.value += ((fear ? 0.6 : 1) - face.wide.value) * k(16);
      const shut = Math.max(
          p.dazzle * 0.95,
          p.sad * 0.45,
          p.strain * 0.4,
          (t * 0.23) % 1 < 0.025 && slow > 0.6 ? 1 : 0,
          fear ? -0.2 : 0.04,
        ),
        L = face.lids;
      L.x += (shut - L.x) * k(26);
      L.y = L.x;
      L.z += (p.happy * 0.55 + p.posed * 0.1 - L.z) * k(14);
      L.w += (slant - L.w) * k(14);
      const up = S.to(
          'brow',
          fear ? 1 : p.sad ? 0.2 : p.happy ? 0.6 : p.strain ? -0.7 : 0,
          20,
          0.5,
          dt,
        ),
        frown = S.to('frown', slant - 0.35, 18, 0.7, dt);
      for (const [n, e] of [
        ['browL', 1],
        ['browR', -1],
      ] as const) {
        d.move(n, 0, up * 0.022, 0);
        d.turn(n, 0, 0, e * frown * 0.22);
      }
      const gape = clamp(
        Math.max(
          p.thrown,
          p.flop * 0.75,
          p.happy * (0.6 + 0.25 * Math.sin(t * 9)),
          p.strain * 0.8,
          fear * 0.7,
          p.topple * 0.8,
          p.tangle * 0.5,
          hit * 0.35,
          p.puff > 0.5 ? 0 : p.puff * 0.2,
        ),
        0,
        1,
      );
      face.open.value += (gape - face.open.value) * k(20);
      face.smile.value +=
        ((p.sad || fear ? -1.6 : p.happy ? 0.8 : 0) - face.smile.value) * k(10);
      d.move('jaw', 0, -face.open.value * 0.07, 0);
      // the grin is sculpted: to be glum or afraid its corners have to come down
      const glum = clamp(-face.smile.value, 0, 1.6) * 0.062;
      d.move('lipL', -glum * 0.1, -glum, 0);
      d.move('lipR', glum * 0.1, -glum, 0);
      d.apply();
      // ---- legs ----
      // lying down he lies on his belly, not in the floor
      body.position.y += p.flop * 0.92;
      body.position.z -= p.flop * 0.25;
      d.frame.updateWorldMatrix(true, false);
      M4.copy(d.frame.matrixWorld).invert();
      d.frame.getWorldQuaternion(QF).invert();
      const ankle = 0.154 * BIG * root.scale.y;
      feet.l.forEach((f, i) => {
        const e = i ? -1 : 1,
          J = d.j[LEG[i][2]],
          c = t * 17 + i * 2.3,
          up2 = f.u ? Math.sin(Math.PI * f.u) : 0;
        A.set(
          f.x,
          root.position.y - p.up + f.y * run + ankle,
          f.z,
        ).applyMatrix4(M4);
        B.copy(J.at0);
        B.x += e * (0.05 + kick * 0.1);
        B.y +=
          0.05 +
          kick * 0.14 * (1 + Math.sin(c)) +
          p.topple * (0.2 + 0.1 * Math.sin(c)) +
          p.flop * (0.04 + 0.1 * Math.max(0, Math.sin(t * 13 + i * 3)));
        B.z += kick * 0.24 * Math.cos(c) - p.flop * 0.16 + p.topple * 0.3;
        A.lerp(B, loose);
        // the long toes leave last and come down flat
        Q1.setFromEuler(
          E.set(
            (f.u < 0.5 ? 0.9 : -0.35) * up2,
            root.rotation.y + e * 0.18,
            0,
            'YXZ',
          ),
        ).premultiply(QF);
        Q2.setFromEuler(
          E.set(
            0.45 + p.flop * 0.8 + kick * 0.6 * Math.sin(c + 1) - p.topple * 0.9,
            e * 0.2,
            0,
            'YXZ',
          ),
        );
        Q1.slerp(Q2, loose);
        d.limb(LEG[i], A, C.set(e * 0.75, 0.25, 0.7), 1.3, Q1);
      });
    },
  };
}
