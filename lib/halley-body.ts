// Halley's Backhand: what the sculpted rivals share. Each of them is a table: how far every joint goes for each thing that can happen to
// him, and which of them shake. A blow starts in the hips and runs out through spine, arm and hand; landings run up the back; feet that
// stand stay where they are. Whatever only one of them can do (a neck, wings, a tail) he does in his own file.
import * as T from 'three/webgpu';
import { coat, type Face, type Look } from './halley-coat.js';
import {
  clamp,
  lerp,
  skin,
  type Kiln,
  type Pose,
  type Rig,
} from './halley-figures.js';
import { Doll, Feet, Swing, model } from './halley-model.js';

/** joint → turn about x (+ forwards), y (+ to his own left), z (+ to his right). A name without its L or R is both sides, the right one
 *  mirrored: there z is out and up. `+name` moves it (figure units), `*name` makes it larger (added to 1) */
export type Lay = Record<string, readonly [number, number?, number?]>;
type Key = keyof Pose;
export interface Poses {
  /** laid on by as much as each thing is happening */ at: Partial<
    Record<Key, Lay>
  >;
  /** how he stands and breathes: always there; the breath goes in and out */ stand?: Lay;
  breath?: Lay;
  /** running: all of it; with the left leg in front (and the other way round); high between two steps */ run?: Lay;
  stride?: Lay;
  fly?: Lay;
  /** a blow on his own left: before and after */ cock?: Lay;
  thru?: Lay;
  /** the same on his own right, for those who hold something; else it is the mirror of the other */ cockB?: Lay;
  thruB?: Lay;
  /** he lands: how the weight goes through him */ land?: Lay;
  /** state, how fast, what: back and forth */ shake?: [
    Key,
    number,
    Lay,
    number?,
  ][];
}
export interface Mind {
  /** the lids as he has them when nothing happens: 0 open, 1 shut; and their slant */ lid: number;
  slant: number;
  /** how far the brows go, up and round */ brow?: [number, number];
  /** how far the jaw drops */ jaw?: number;
  /** how far the corners of a sculpted smile must come down to be glum, and up to be glad */ glum?: number;
  glad?: number;
  /** how much of a scare shows */ fear?: number;
}
export interface Make {
  /** the mesh, and the picture on it */ name: string;
  look: Look;
  kiln: Kiln;
  /** how large the figure (1.8 across) stands */ big: number;
  show?: number;
  mind: Mind;
  poses: Poses;
  /** where the feet stand (his left, the front), in figure units; how far once round, the share of it on the floor, how high */ step?: {
    home: [number, number][];
    far: number;
    down: number;
    lift: number;
    /** which feet go together: when each comes down, 0 to 1 */ beat?: number[];
  };
  /** how much bigger he is in the end than `big` says */ grow: number;
}
const A = new T.Vector3(),
  B = new T.Vector3(),
  C = new T.Vector3(),
  P0 = new T.Vector3(),
  M4 = new T.Matrix4(),
  QF = new T.Quaternion(),
  Q1 = new T.Quaternion(),
  Q2 = new T.Quaternion(),
  E = new T.Euler();
const LEG = ['L', 'R'].map((s) => ['thigh' + s, 'shin' + s, 'foot' + s]);
interface Sum {
  n: string;
  r: T.Vector3;
  v: T.Vector3;
  s: T.Vector3;
}
interface Bit {
  s: Sum;
  k: 0 | 1 | 2;
  x: number;
  y: number;
  z: number;
  /** how late a blow reaches it */ late: number;
}
const late = (n: string) =>
  /^(hips|root|thigh|body)/.test(n)
    ? 0
    : /^(spine|neck1|tail1)/.test(n)
      ? 1
      : /^(upper|neck|arm|tail2|wing)/.test(n)
        ? 2
        : 3;
export class Body {
  readonly d: Doll;
  readonly S = new Swing();
  readonly face: Face;
  readonly feet: Feet | undefined;
  private sums = new Map<string, Sum>();
  private made = new Map<Lay, [Bit[], Bit[]]>();
  /** 0 on his feet, 1 in the air or lying down */ loose = 0;
  private was = 0;
  /** what everybody's own file asks for */ t = 0;
  dt = 0;
  run = 0;
  fly = 0;
  slow = 1;
  knee = 0;
  back = 0;
  nod = 0;
  breath = 0;
  side = 1;
  /** before a blow below 0, after it above: hips, spine, arm, hand */ readonly blow =
    [0, 0, 0, 0];
  constructor(readonly o: Make) {
    const m = model(o.name)!;
    this.face = coat(m, {
      look: o.look,
      kiln: o.kiln,
      size: o.big,
      show: o.show ?? 0.5,
    });
    this.d = new Doll(m, this.face.mat);
    this.d.frame.scale.setScalar(o.big);
    this.d.frame.position.y = -this.d.foot * o.big;
    if (o.step)
      this.feet = new Feet(
        o.step.home.map(([x, z]) => [x * o.big * o.grow, z * o.big * o.grow]),
        o.step.far,
        o.step.down,
        o.step.lift,
        false,
        o.step.beat,
      );
  }
  private sum(n: string) {
    let s = this.sums.get(n);
    if (!s) {
      s = {
        n,
        r: new T.Vector3(),
        v: new T.Vector3(),
        s: new T.Vector3(1, 1, 1),
      };
      this.sums.set(n, s);
    }
    return s;
  }
  private make(q: Lay): [Bit[], Bit[]] {
    const l: [Bit[], Bit[]] = [[], []];
    for (const [key, [x, y = 0, z = 0]] of Object.entries(q)) {
      const k = key[0] === '+' ? 1 : key[0] === '*' ? 2 : 0,
        n = k ? key.slice(1) : key,
        put = (to: string, m: 1 | -1, mirror: 1 | -1) =>
          l[m > 0 ? 0 : 1].push({
            s: this.sum(to),
            k,
            x: k === 1 ? x * mirror : x,
            y: k ? y : y * mirror,
            z: k ? z : z * mirror,
            late: late(to),
          });
      if (this.d.j[n + 'L']) {
        for (const m of [1, -1] as const) {
          put(n + 'L', m, 1);
          put(n + 'R', m, -1);
        }
      } else if (this.d.j[n]) {
        put(n, 1, 1);
        put(
          n.replace(/[LR]$/, (c) => (c === 'L' ? 'R' : 'L')),
          -1,
          -1,
        );
      } else throw new Error(`${this.o.name} has no ${n}`);
    }
    return l;
  }
  private bits(q: Lay, m: number) {
    let l = this.made.get(q);
    if (!l) this.made.set(q, (l = this.make(q)));
    return l[m < 0 ? 1 : 0];
  }
  private add(b: Bit, w: number) {
    const t = b.k === 0 ? b.s.r : b.k === 1 ? b.s.v : b.s.s;
    t.x += b.x * w;
    t.y += b.y * w;
    t.z += b.z * w;
  }
  /** a pose, by so much; m < 0: the other way round */
  lay(q: Lay | undefined, w: number, m = 1) {
    if (q && Math.abs(w) > 0.0005)
      for (const b of this.bits(q, m)) this.add(b, w);
    return this;
  }
  turn(n: string, x: number, y = 0, z = 0) {
    A.set(x, y, z);
    this.sum(n).r.add(A);
    return this;
  }
  move(n: string, x: number, y = 0, z = 0) {
    A.set(x, y, z);
    this.sum(n).v.add(A);
    return this;
  }
  /** a blow on that side: before it the one pose, after it the other, and each joint in its turn */
  private strike(q: Lay | undefined, sign: number, m: number) {
    if (!q) return;
    for (const b of this.bits(q, m)) {
      const w = this.blow[b.late] * sign;
      if (w > 0) this.add(b, w);
    }
  }
  /** everything they have in common. `at`: where he stands on the court */
  begin(p: Pose, at: T.Vector3, yaw: number, phase = 0) {
    const { dt } = p,
      t = p.t + phase,
      { S, o } = this,
      Q = o.poses,
      air =
        p.up > 0.9 ||
        p.thrown > 0.2 ||
        p.flop > 0.4 ||
        p.topple > 0.3 ||
        p.away > 0.5;
    this.t = t;
    this.dt = dt;
    this.loose += ((air ? 1 : 0) - this.loose) * (1 - Math.exp(-22 * dt));
    this.feet?.update(
      dt,
      at.x,
      at.z,
      yaw,
      air,
      1 + p.strain * 0.3 + p.puff * 0.15,
    );
    const run = (this.run = (this.feet?.run ?? p.run) * (1 - this.loose)),
      fly = (this.fly = this.feet?.bob ?? 0),
      slow = (this.slow = 1 - Math.min(1, run + p.flop + p.thrown + p.topple));
    this.breath = Math.sin(t * 2.1) * slow;
    // he lands, and it runs through all of him
    const up = Math.max(this.loose, fly * run * 0.6);
    if (this.was > 0.5 && up < 0.3) S.push('knee', 3 + 5 * this.was);
    this.was = up > this.was ? up : lerp(this.was, up, 1 - Math.exp(-20 * dt));
    this.knee = clamp(S.to('knee', 0, 19, 0.36, dt), -0.4, 1);
    this.back = clamp(S.to('back', this.knee, 21, 0.4, dt), -0.5, 1);
    this.nod = clamp(S.to('nod', this.back, 19, 0.35, dt), -0.6, 1);
    this.side +=
      (Math.sign(p.side || 1) - this.side) * (1 - Math.exp(-20 * dt));
    const b = this.blow,
      w = p.thru - p.cock;
    b[0] = S.to('b0', w, 34, 0.75, dt);
    b[1] = S.to('b1', b[0], 40, 0.7, dt);
    b[2] = S.to('b2', b[1], 42, 0.62, dt);
    b[3] = S.to('b3', b[2], 42, 0.55, dt);
    this.d.rest();
    for (const s of this.sums.values()) {
      s.r.set(0, 0, 0);
      s.v.set(0, 0, 0);
      s.s.set(1, 1, 1);
    }
    this.lay(Q.stand, 1);
    this.lay(Q.breath, this.breath);
    this.lay(Q.run, run);
    if (this.feet)
      this.lay(Q.stride, run * Math.cos(this.feet.phase * Math.PI * 2));
    this.lay(Q.fly, run * (fly * 2 - 1));
    this.lay(Q.land, this.back);
    for (const k in Q.at) {
      const v = p[k as Key];
      // leaning and guessing have a side
      if (k === 'lean' || k === 'guess' || k === 'face')
        this.lay(Q.at[k as Key], Math.abs(v), v < 0 ? -1 : 1);
      else this.lay(Q.at[k as Key], v * (k === 'hit' ? 1 - p.thru : 1));
    }
    for (const [k, f, q, ph] of Q.shake ?? [])
      this.lay(q, p[k] * Math.sin(t * f + (ph ?? 0)));
    const off = this.side < 0;
    this.strike(
      off && Q.cockB ? Q.cockB : Q.cock,
      -1,
      off && !Q.cockB ? -1 : 1,
    );
    this.strike(off && Q.thruB ? Q.thruB : Q.thru, 1, off && !Q.thruB ? -1 : 1);
    return this;
  }
  /** the poses go to the bones. Then the arms and legs can reach */
  done() {
    const { d } = this;
    for (const { n, r, v, s } of this.sums.values()) {
      if (r.x || r.y || r.z) d.turn(n, r.x, r.y, r.z);
      if (v.x || v.y || v.z) d.move(n, v.x, v.y, v.z);
      if (s.x !== 1 || s.y !== 1 || s.z !== 1) d.size(n, s.x, s.y, s.z);
    }
    d.apply();
    return this;
  }
  /** what shows in his face */
  mind(p: Pose, extra: { gape?: number; shut?: number; wink?: number } = {}) {
    const { dt, face, S, d, t } = this,
      m = this.o.mind,
      k = (r: number) => 1 - Math.exp(-r * dt),
      fear = p.scared * (m.fear ?? 1),
      cross = Math.max(p.strain, p.puff > 0.3 ? 1 : 0, p.cock * 0.8, p.wind),
      slant =
        cross > 0.3
          ? Math.max(0.75, m.slant)
          : p.sad > 0.3 || fear > 0.5
            ? -0.8
            : p.happy > 0.3
              ? 0
              : m.slant,
      shut = Math.max(
        p.dazzle * 0.96,
        p.sad * 0.5,
        p.strain * 0.35,
        extra.shut ?? 0,
        (t * 0.21) % 1 < 0.022 && this.slow > 0.6 ? 1 : 0,
        // surprise opens the sleepiest eye
        lerp(
          m.lid,
          -0.25,
          Math.max(fear, p.guess * p.guess, p.thrown, p.tangle),
        ),
      ),
      L = face.lids;
    face.dizzy.value += ((p.daze > 0.3 ? 1 : 0) - face.dizzy.value) * k(12);
    face.spin.value = t * 8;
    face.look.set(clamp(p.lx * 2.6, -1, 1), clamp(p.ly * 2.2, -0.75, 0.75));
    face.wide.value += (lerp(1, 0.62, fear) - face.wide.value) * k(16);
    L.x += (shut - L.x) * k(26);
    L.y += (Math.max(shut, extra.wink ?? 0) - L.y) * k(26);
    L.z += (p.happy * 0.5 + p.posed * 0.08 - L.z) * k(14);
    L.w += (slant - L.w) * k(14);
    const up = S.to(
        'brow',
        fear > 0.5 || p.thrown > 0.5
          ? 1
          : cross > 0.3
            ? -0.7
            : p.sad * 0.3 + p.happy * 0.7 + p.daze * 0.5,
        20,
        0.5,
        dt,
      ),
      frown = S.to('frown', slant - m.slant, 18, 0.7, dt),
      [bu, bt] = m.brow ?? [0.02, 0.22];
    if (d.j.browL)
      for (const [n, e] of [
        ['browL', 1],
        ['browR', -1],
      ] as const) {
        d.move(n, 0, up * bu, 0);
        d.turn(n, 0, 0, e * frown * bt);
      }
    else if (d.j.brow) d.move('brow', 0, up * bu, 0);
    const gape = clamp(
      Math.max(
        p.thrown,
        p.flop * 0.7,
        p.happy * (0.6 + 0.25 * Math.sin(t * 9)),
        p.strain * 0.75,
        fear * 0.7,
        p.topple * 0.7,
        p.tangle * 0.6,
        p.hit * 0.3,
        p.thru * 0.45,
        p.daze * 0.35,
        extra.gape ?? 0,
      ),
      0,
      1,
    );
    face.open.value += (gape - face.open.value) * k(20);
    face.smile.value +=
      ((p.sad > 0.3 || fear > 0.4 ? -1.6 : p.happy ? 0.8 : 0) -
        face.smile.value) *
      k(10);
    if (d.j.jaw) d.move('jaw', 0, -face.open.value * (m.jaw ?? 0.03), 0);
    if (d.j.lipL) {
      const s = face.smile.value,
        y = s < 0 ? s * (m.glum ?? 0.02) : s * (m.glad ?? 0.012);
      d.move('lipL', y * 0.3, y, 0);
      d.move('lipR', -y * 0.3, y, 0);
    }
    return gape;
  }
  /** two legs: on the floor each foot stays put; off it they hang and kick. `hang`: how, once he lies on his front or his back */
  legs(
    p: Pose,
    floor: number,
    o: {
      /** how high the ankle is over the sole, the way the toes point out, how far a leg stretches */ ankle: number;
      out: number;
      most?: number;
      knee?: [number, number, number];
      kick?: number;
      /** lying on his front the shins go up by so much */ prone?: number;
      supine?: number;
    },
  ) {
    const { d, feet, t } = this;
    if (!feet) return;
    d.frame.updateWorldMatrix(true, false);
    M4.copy(d.frame.matrixWorld).invert();
    d.frame.getWorldQuaternion(QF);
    E.setFromQuaternion(QF, 'YXZ');
    QF.invert();
    d.frame.getWorldScale(P0);
    const ankle = o.ankle * P0.y,
      kick = Math.max(p.thrown, p.strain * 0.2) * (o.kick ?? 1),
      yaw = this.yaw,
      [kx, ky, kz] = o.knee ?? [0.35, 0.1, 1];
    feet.l.forEach((f, i) => {
      const e = i ? -1 : 1,
        J = d.j[LEG[i][2]],
        c = t * 17 + i * 2.3 + i * Math.PI,
        up = f.u ? Math.sin(Math.PI * f.u) : 0;
      A.set(f.x, floor + f.y * this.runs + ankle, f.z).applyMatrix4(M4);
      B.copy(J.at0);
      const leg = 0.2;
      B.x += e * (0.03 + kick * 0.08 + p.topple * 0.06);
      B.y +=
        0.04 +
        kick * leg * (0.6 + 0.9 * Math.sin(c)) +
        p.topple * ((o.supine ?? 0.2) + 0.13 * Math.sin(t * 12 + i * 2.6)) +
        p.flop *
          (0.05 + (o.prone ?? 0.1) * Math.max(0, Math.sin(t * 11 + i * 3)));
      B.z +=
        kick * leg * 1.5 * Math.cos(c) -
        p.flop *
          (o.prone ?? 0.1) *
          (0.6 + 0.8 * Math.max(0, Math.sin(t * 11 + i * 3))) +
        p.topple * (0.22 + 0.14 * Math.cos(t * 12 + i * 2.6));
      A.lerp(B, this.loose);
      // the toes leave last and come down flat
      Q1.setFromEuler(
        E.set((f.u < 0.5 ? 0.85 : -0.3) * up, yaw + e * o.out, 0, 'YXZ'),
      ).premultiply(QF);
      Q2.setFromEuler(
        E.set(
          0.5 + p.flop * 0.8 + kick * 0.5 * Math.sin(c + 1) - p.topple * 0.9,
          e * o.out,
          0,
          'YXZ',
        ),
      );
      Q1.slerp(Q2, this.loose);
      d.limb(LEG[i], A, C.set(e * kx, ky, kz), o.most ?? 1.3, Q1);
    });
  }
  /** how he is turned on the court: legs need it */ yaw = 0;
  private get runs() {
    return Math.max(this.run, 0.6);
  }
}
/** a rig round one body. `extra`: what only he does, before the poses go to the bones; `after`: once they are there */
export function rigOf(
  b: Body,
  o: {
    k: number;
    tall: number;
    hop: number;
    legs?: Parameters<Body['legs']>[2];
    /** lying on his front: how high his middle must be kept, and how far back he is drawn; and on his back */ lie?: [
      number,
      number,
    ];
    lieBack?: [number, number];
    extra?(p: Pose, b: Body): void;
    after?(p: Pose, b: Body): void;
    mind?(p: Pose, b: Body): { gape?: number; shut?: number; wink?: number };
  },
): Rig {
  const root = new T.Group(),
    body = new T.Group(),
    [ly, lz] = o.lie ?? [0, 0],
    [ty, tz] = o.lieBack ?? [0, 0];
  root.rotation.order = 'YXZ';
  root.add(body);
  body.add(b.d.frame);
  return {
    root,
    body,
    mat: b.face.mat,
    feet: b.feet,
    k: o.k,
    tall: o.tall,
    mid: 0,
    hop: o.hop,
    move(p) {
      body.position.y += p.flop * ly + p.topple * ty;
      body.position.z += p.flop * lz + p.topple * tz;
      b.yaw = root.rotation.y;
      b.begin(p, root.position, root.rotation.y);
      o.extra?.(p, b);
      b.mind(p, o.mind?.(p, b));
      b.done();
      if (o.legs) b.legs(p, root.position.y - p.up, o.legs);
      o.after?.(p, b);
    },
  };
}
/** a clay racket: a ring, strings, and a handle that starts in the hand. It points along +y from its own zero */
export function racket(
  ring: string,
  net: string,
  grip: string,
  r: number,
  /** porcelain already: no kiln had to finish it */ done = false,
) {
  const g = new T.Group(),
    a = skin(ring, { rough: 0.3, lit: true, plain: done }),
    b = skin(net, { lit: true, plain: done }),
    c = skin(grip, { rough: 0.35, lit: true, plain: done }),
    put = (q: T.BufferGeometry, m: T.Material, y: number, sy = 1) => {
      const o = new T.Mesh(q, m);
      o.position.y = y;
      o.scale.y = sy;
      o.castShadow = true;
      g.add(o);
      return o;
    },
    mid = r * 2.55;
  put(new T.TorusGeometry(r, r * 0.13, 10, 28), a, mid, 1.2);
  put(new T.CylinderGeometry(r * 0.1, r * 0.13, r * 1.25, 10), a, r * 0.8);
  put(new T.CapsuleGeometry(r * 0.17, r * 0.95, 4, 10), c, 0.1 * r);
  for (let i = -3; i <= 3; i++) {
    const x = (i / 3.7) * r,
      h = Math.sqrt(r * r - x * x);
    put(
      new T.CylinderGeometry(r * 0.028, r * 0.028, h * 2, 4),
      b,
      mid,
      1.2,
    ).position.x = x;
    const q = put(
      new T.CylinderGeometry(r * 0.028, r * 0.028, h * 2, 4),
      b,
      mid + x * 1.2,
    );
    q.rotation.z = Math.PI / 2;
  }
  return g;
}
