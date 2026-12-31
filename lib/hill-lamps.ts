// A Nice Quiet Hill: what a street shows. One lantern for every house that belongs to one: it lies small on the ridge of the roof, and
// fills there, and gets up when its whole street can be rung. There it swings: a street
// that is full keeps its lanterns lit, but they lie still and pale.
import * as T from 'three/webgpu';
import { OWN, PLOTS } from './hill-town.js';
import { barred, bedsOf, flying, freeBeds, lit, open, ready, type Game } from './hill-game.js';
import { GOLD, PI, at, box, clamp, cyl, ek, join, mix, part, torus } from './hill-kit.js';
import { AZ } from './hill-world.js';
import type { Hand, Town3D } from './hill-town3d.js';

const M = new T.Matrix4(),
  Q = new T.Quaternion(),
  R = new T.Quaternion(),
  E = new T.Euler(),
  V = new T.Vector3(),
  O = new T.Vector3(),
  C = new T.Vector3(),
  col = new T.Color(),
  OFF = new T.Color('#4d6a8c'),
  LIT = new T.Color('#ffd23a'),
  PALE = new T.Color('#ffe9a8');
export function makeLamps(P: T.Object3D) {
  const inst = (g: T.BufferGeometry, n: number) => {
      const mat = new T.MeshBasicNodeMaterial({ vertexColors: true }),
        m = new T.InstancedMesh(g, mat, n);
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      m.setColorAt(0, col.set('#ffffff'));
      m.count = 0;
      P.add(m);
      return m;
    },
    IRON = '#5a2c10',
    /** iron outside, and glass inside that takes the colour: two of them, so that the iron stays dark */
    iron = inst(join([part(cyl(0.05, 0.4, 0.22, 6), IRON, at(0, -0.26, 0)), part(cyl(0.3, 0.38, 0.1, 6), IRON, at(0, -1.06, 0)), part(torus(0.11, 0.035, 5, 10), IRON, at(0, -0.08, 0))]), PLOTS.length),
    lamp = inst(join([part(cyl(0.4, 0.33, 0.68, 6), '#ffffff', at(0, -0.69, 0)), ...[0, 1, 2, 3, 4, 5].map((i) => part(box(0.045, 0.68, 0.045), '#b06a20', at(Math.sin((i * PI) / 3) * 0.37, -0.69, Math.cos((i * PI) / 3) * 0.37)))]), PLOTS.length),
    // three shapes, not three shades: a small shut box, a glass that fills from below, and a full lamp that stands
    shutG = inst(join([part(box(0.46, 0.6, 0.46), '#ffffff', at(0, -0.62, 0)), part(cyl(0.05, 0.4, 0.26, 4), '#777777', at(0, -0.2, 0, 1, 1, 1, 0, PI / 4)), part(box(0.05, 0.2, 0.05), '#444444')]), PLOTS.length),
    core = inst(part(cyl(0.42, 0.35, 0.68, 6), '#ffffff', at(0, -0.69, 0)), PLOTS.length),
    glow = new Float32Array(PLOTS.length),
    swing = new Float32Array(PLOTS.length),
    /** 0 it lies on the roof, 1 it stands over it */ stand = new Float32Array(PLOTS.length),
    fill = new Map<string, number>();
  let shone = new Set<string>();
  return {
    /** streets that have just lit up from end to end, since the last time it was asked */ fresh: 0,
    /** what is drawn over the roofs just now, counted */ over: { up: 0, lying: 0 },
    /** the dark lantern that was asked for */
    dark(i: number) {
      swing[i] = 1;
    },
    step(g: Game, dt: number, now: number, town: Town3D, hand: Hand, busy: Set<number>) {
      const air = flying(g),
        ropes = air ? [] : g.lanes.filter((l) => l.at.every((i) => i < OWN || town.far[((i - OWN) / 3) | 0].lengthSq() < 9)),
        full = (l: (typeof ropes)[0]) => g.awake && !freeBeds(g, l),
        on = new Set(g.lanes.flatMap((l) => l.at)),
        // whole streets that are lit and have a bed free: these want the click
        want = new Set(ropes.filter((l) => !full(l) && lit(g, l)).flatMap((l) => l.at));
      const shine = new Set(ropes.filter((l) => !full(l) && lit(g, l)).map((l) => l.s + '-' + l.at));
      for (const k of shine) if (!shone.has(k)) this.fresh++;
      shone = shine;
      let n = 0,
        nd = 0,
        nc = 0,
        up = 0;
      for (const v of town.views.values()) {
        const i = v.i,
          h = g.houses[i];
        swing[i] *= Math.exp(-dt * 2.4);
        const goal = ready(g, i) && !g.pops.some((p) => p.i === i) ? 1 : 0;
        glow[i] += (goal - glow[i]) * ek(goal ? 14 : 30, dt);
        if (!h || !on.has(i) || air || v.drop || g.state === 'end') continue;
        // under the hand the lanterns that ring together light up and the others step back; the dark one that keeps them waiting blinks
        const mine = hand.ring?.includes(i) ?? false,
          slow = hand.wait === i,
          back = (hand.ring && !mine) || (hand.wait >= 0 && !slow && hand.plot !== i) || (hand.arm >= 0 && g.awake && !hand.ring),
          w = want.has(i) && !back,
          // it stands when a click would ring it, and when it is spoken of
          to = w || mine || slow || (hand.plot === i && hand.arm < 0) ? 1 : 0;
        // one of the two is at work up there: no lamp in front of the face
        if (busy.has(i) && !mine && !slow) continue;
        stand[i] += (to - stand[i]) * ek(to ? 13 : 9, dt);
        const u = stand[i],
          s = 0.46 + 0.5 * u * Math.max(glow[i], 0.35) + (w ? (0.12 + 0.09 * Math.sin(now * 7)) * u : 0) + (mine ? 0.3 : slow ? 0.35 + 0.2 * Math.sin(now * 11) : 0);
        if (u > 0.3) up++;
        town.top(i, mix(0.2, 0.42 + 0.72 * Math.max(glow[i], slow ? 1 : 0), u), O);
        Q.setFromEuler(E.set(0, AZ, (1 - u) * 1.571 + Math.sin(now * 13) * 0.75 * swing[i] + (w ? Math.sin(now * 4.4 + i * 0.9) * 0.26 : Math.sin(now * 1.6 + i) * 0.03) * u));
        // turned about its middle
        O.sub(V.set(0, -0.6 * s, 0).applyQuaternion(Q));
        if (!open(g, i) || (h.fill < 0.16 && glow[i] < 0.3)) {
          shutG.setMatrixAt(nd, M.compose(O, Q, C.setScalar(0.55 + 0.5 * swing[i] + (slow ? 0.55 : 0))));
          shutG.setColorAt(nd++, col.set('#3d434f').lerp(GOLD, Math.max(swing[i] * 0.4, slow ? 0.5 + 0.4 * Math.sin(now * 11) : 0)));
          continue;
        }
        iron.setMatrixAt(n, M.compose(O, Q, C.setScalar(s)));
        iron.setColorAt(n, col.setScalar(1));
        lamp.setMatrixAt(n, M);
        lamp.setColorAt(n++, col.copy(OFF).lerp(w ? LIT : PALE, glow[i]).multiplyScalar((1 + (w ? 0.5 * glow[i] : 0)) * (mine ? 1.35 : back ? 0.5 : 1)));
        if (glow[i] < 0.6) {
          // how full it is: a gold drop that grows until it fills the glass
          V.set(0, -1.03 * s * (1 - h.fill), 0).applyQuaternion(Q).add(O);
          core.setMatrixAt(nc, M.compose(V, Q, C.set(s, s * h.fill, s)));
          core.setColorAt(nc++, col.copy(PALE));
        }
      }
      iron.count = lamp.count = n;
      shutG.count = nd;
      core.count = nc;
      Object.assign(this.over, { up, lying: n + nd - up });
      for (const m of [iron, lamp, shutG, core]) {
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      }
    },
  };
}
