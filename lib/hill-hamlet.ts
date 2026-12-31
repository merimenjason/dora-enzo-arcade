// A Nice Quiet Hill: a small place at his feet, for the one time one sees him from down there. Its folk stand and stare, some run, some
// fall on their backs; and when he turns out to be a friendly one, they all wave.
import * as T from 'three/webgpu';
import { flock } from './hill-goat.js';
import { uniform } from 'three/tsl';
import { PI, at, clamp, clay, dice, grp, mesh, sm } from './hill-kit.js';
import { birds, cottage } from './hill-isles.js';
import { small } from './hill-tree.js';
import { dyed } from './hill-world.js';

/** where one looks from: every house stands beside the way from there to him, its door to the one who looks */
const EYE = [-25, 39] as const,
  beside = (far: number, right: number): [number, number] => [EYE[0] + 0.54 * far + 0.84 * right, EYE[1] - 0.84 * far + 0.54 * right];
/** he opens his eyes, he rises, he stands: by the clock of the waking */
const OPEN = 0.95,
  RISE = 2.3,
  STOOD = 5.3;
export function makeHamlet(S: T.Scene) {
  const G = grp(S),
    leafM = clay({ side: T.DoubleSide }),
    rnd = dice(11),
    N = 18,
    BIRDS = 16;
  leafM.colorNode = dyed(uniform(0.4));
  for (const [far, right, s, roof, band, wall, round] of [
    [15, -9.4, 1.15, '#d9261a', '#0fa3a6', '#fff0d2', 0], [24, -13.5, 1.05, '#1c55b8', '#d9261a', '#ffe3a8', 1], [13.5, 9.6, 1.1, '#e8622a', '#1c55b8', '#fff0d2', 1], [22, 13, 1.15, '#7c3363', '#0fa3a6', '#ffd9c0', 0], [33, -20, 1.2, '#d9261a', '#1c55b8', '#fff0d2', 1],
  ] as const) {
    const o = mesh(G, cottage(roof, band, wall, !!round)),
      [x, z] = beside(far, right);
    o.position.set(x, 0, z);
    o.scale.setScalar(s);
    o.rotation.y = Math.atan2(EYE[0] - x, EYE[1] - z) + (right > 0 ? -0.5 : 0.5);
  }
  for (const [far, right, s] of [[19, -15, 1.3], [11, -11.5, 0.9], [28, -9.5, 1.2], [18, 13.5, 1.5], [27, 9.5, 1.1], [30, 17, 1.6]]) {
    const o = mesh(G, small(), leafM),
      [x, z] = beside(far, right);
    o.position.set(x, 0, z);
    o.scale.setScalar(s);
  }
  const folk = flock(N),
    sky = birds(BIRDS),
    // where each stands; what each does when the ground gets up: 0 falls on the back, 1 runs, 2 jumps on the spot
    who = Array.from({ length: N }, (_, i) => {
      const [x, z] = beside(8 + rnd() * 13, (i / (N - 1) - 0.5) * 11);
      return { x, z, does: i % 3, late: rnd() * 0.5, ph: rnd() * 6, s: 1 + rnd() * 0.25, way: rnd() < 0.5 ? -1 : 1 };
    }),
    M = new T.Matrix4();
  G.add(folk, sky.o);
  return {
    G,
    /** t: seconds since the last stroke of the bell */
    step(t: number) {
      who.forEach((q, i) => {
        const u = t - q.late,
          to = Math.atan2(-q.x, -q.z);
        let { x, z } = q,
          y = 0,
          ry = to + Math.sin(q.ph) * 2 * (1 - sm(0, 0.7, u)),
          rx = 0,
          rz = 0;
        if (u > OPEN && u < OPEN + 0.5) y = Math.sin(((u - OPEN) / 0.5) * PI) * 0.7;
        const r = u - RISE,
          calm = sm(STOOD, STOOD + 0.5, u);
        if (r > 0 && calm < 1) {
          if (q.does === 0) {
            // over backwards, and the legs kick
            const f = sm(0, 0.32, r) * (1 - calm);
            rx = -1.5 * f;
            y = Math.sin(clamp(r / 0.32, 0, 1) * PI) * 0.6 + 0.3 * f;
            rz = Math.sin(t * 21 + q.ph) * 0.2 * f;
          } else if (q.does === 1) {
            // to and fro, as somebody runs who does not know where to
            const leg = Math.sin(r * 2.1 + q.ph);
            x += 0.84 * leg * 3.2;
            z += 0.54 * leg * 3.2;
            ry = Math.atan2(0.84, 0.54) + (Math.cos(r * 2.1 + q.ph) < 0 ? PI : 0);
            y = Math.abs(Math.sin(t * 15 + q.ph)) * 0.45;
            rx = 0.25;
          } else y = Math.abs(Math.sin(r * 7 + q.ph)) * 0.9;
        }
        if (calm > 0 && t < 30) {
          // and then they wave with the whole goat
          rz += Math.sin(t * 9 + q.ph) * 0.3 * calm;
          y += Math.abs(Math.sin(t * 6 + q.ph)) * 0.5 * calm;
        }
        folk.setMatrixAt(i, M.copy(at(x, y, z, q.s, q.s, q.s, rx, ry, rz)));
      });
      folk.instanceMatrix.needsUpdate = true;
      sky.o.visible = t > OPEN && t < 12;
      if (sky.o.visible)
        for (let i = 0; i < BIRDS; i++) {
          // they slept on him, and go up all at once
          const u = Math.max(0, t - OPEN - (i % 5) * 0.12),
            a = i * 2.4 + u * 0.5,
            d = 5 + u * (5 + (i % 4) * 1.4);
          sky.set(i, Math.sin(a) * d, 6 + u * (7.5 + (i % 3) * 1.6), Math.cos(a) * d, a + 0.35, 0.2, 1.15 * sm(0, 0.15, u));
        }
    },
  };
}
