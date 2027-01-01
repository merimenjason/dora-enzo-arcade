// Definitely Not Sheep: Dora, Enzo and the wolves, sculpted, with a movement of their own for everything they do. Nothing here
// decides anything: it reads the rules and says how the joints lie.
import * as T from 'three/webgpu';
import { wooden } from './sheep-land.js';
import { nightcap, scarf, umbrella } from './sheep-wood.js';
import { cameraProjectionMatrix, float, length, modelWorldMatrix, positionLocal, texture, uv, vec4 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { add, both, Doll, mix, type Cast, type Pose, type Turn } from './sheep-doll.js';
import { bowed } from './sheep-bow.js';
import { ground, type Field } from './sheep-field.js';
import { at, cyl, part, RED } from './sheep-figures.js';
import type { Rider } from './sheep-game.js';
import type { Pack, Wolf } from './sheep-wolves.js';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
const { sin, cos, PI, max, min, abs, sqrt, exp } = Math;
const clamp01 = (x: number) => max(0, min(1, x)),
  ease = (x: number) => x * x * (3 - 2 * x);
/** the painted skin; glow = how much of itself it gives in the shade */
export const skin = (glow: number) => {
  let made: T.MeshStandardNodeMaterial | null = null;
  return (m: T.MeshStandardMaterial) => {
    if (made) return made;
    const n = (made = new T.MeshStandardNodeMaterial({ roughness: 0.78 })),
      t: N = texture(m.map!, uv());
    n.colorNode = t.rgb.mul(0.9);
    n.emissiveNode = t.rgb.mul(glow);
    return n;
  };
};

// ---- Dora and Enzo ----
/** what they are doing, 0..1 each */
export interface Acts {
  /** blows the horn */ blow?: number;
  /** points where they go */ point?: number;
  /** holds on tight */ grip?: number;
  /** shoves somebody along */ push?: number;
  /** has one under the arm */ has?: boolean;
  /** on tiptoe */ sneak?: number;
  /** lifts the latch */ open?: number;
  cheer?: number;
  /** hangs under wool */ hang?: number;
  /** asleep on his back */ nap?: number;
  /** the key in his mouth */ key?: boolean;
  /** has sat down in the grass and looks at somebody small */ rest?: number;
}
type Act = Exclude<keyof Acts, 'has' | 'key'>;
const SIT = both({ thighL: [-78, 0, 34], footL: [30, 0, 0], upperL: [-42, 0, -14], foreL: [-34, 0, 0], ear: [0, 0, 0] }),
  POINT: Pose = { spine: [14, 10, 0], head: [-10, -4, 0], upperR: [44, 0, -98], foreR: [0, 0, 0], handR: [0, 0, 0], upperL: [30, 0, -10], earL: [-22, 0, 0], earR: [-22, 0, 0] },
  GRIP = both({ spine: [30, 0, 0], head: [-22, 0, 0], upperL: [-74, 0, -8], foreL: [-20, 0, 0], thighL: [-70, 0, 44], earL: [-46, 0, 8] }),
  BLOW = both({ spine: [-14, 0, 0], head: [-9, 0, 0], upperL: [-92, -26, -44], foreL: [-34, 0, 0], earL: [-16, 0, 18] }),
  PUSH = both({ spine: [30, 0, 0], head: [-20, 0, 0], upperL: [-104, 0, -44], foreL: [-6, 0, 0], handL: [-30, 0, 0], earL: [-18, 0, 0] }),
  CREEP = both({ spine: [18, 0, 0], head: [-6, 0, 0], upperL: [-58, 0, -30], foreL: [-74, 0, 0], handL: [50, 0, 0], earL: [-34, 0, 10] }),
  OPEN: Pose = { spine: [-10, -16, 0], head: [2, 0, 0], upperR: [-165, 0, 40], foreR: [-10, 0, 0], upperL: [-120, 0, -40], thighL: [0, 0, 8], thighR: [0, 0, -8] },
  CHEER = both({ spine: [-8, 0, 0], head: [-14, 0, 0], upperL: [-10, 0, 112], foreL: [0, 0, 18], earL: [0, 0, 14] }),
  HANG = both({ head: [-10, 0, 0], upperL: [-16, 0, 122], foreL: [0, 0, 22], thighL: [-26, 0, 6], earL: [14, 0, 22] }),
  NAP = both({ head: [-16, 0, 0], upperL: [-14, 0, 70], foreL: [0, 0, 20], thighL: [-14, 0, 26], earL: [10, 0, 26] }),
  JUMP = both({ spine: [10, 0, 0], upperL: [24, 0, 58], thighL: [-62, 0, 16], footL: [36, 0, 0] }),
  REST = both({ hips: [-6, 0, 0], thighL: [-84, 0, 20], footL: [22, 0, 6], spine: [13, 0, 0], head: [2, 0, 7], upperL: [-30, 0, 4], foreL: [-52, -16, 0], earL: [10, 0, 12] }),
  LAMB: Pose = { upperL: [-20, 0, -2], foreL: [-66, -20, 0], handL: [-10, 0, 0] };
const ACTS: [Act, Pose, number][] = [
  ['push', PUSH, 14],
  ['sneak', CREEP, 14],
  ['open', OPEN, 24],
  ['grip', GRIP, 16],
  ['point', POINT, 18],
  ['blow', BLOW, 26],
  ['cheer', CHEER, 10],
  ['hang', HANG, 10],
  ['nap', NAP, 16],
  ['rest', REST, 6],
];
/** so tall they were made */
const TALL = 1.8;
/** a horn that gets wider along a curve, its mouthpiece at the middle, away to the front and down */
function alphorn() {
  const c = new T.CatmullRomCurve3([new T.Vector3(0, 0, 0), new T.Vector3(0, -0.05, 0.36), new T.Vector3(0, -0.14, 0.74), new T.Vector3(0, -0.1, 1.02), new T.Vector3(0, 0.13, 1.2)]),
    g = new T.TubeGeometry(c, 20, 1, 12),
    q = g.attributes.position,
    v = new T.Vector3();
  for (let i = 0; i <= 20; i++) {
    const m = c.getPointAt(i / 20),
      r = 0.038 + 0.19 * (i / 20) ** 2.6;
    for (let j = 0; j <= 12; j++) {
      const k = i * 13 + j;
      v.fromBufferAttribute(q, k).sub(m).multiplyScalar(r).add(m);
      q.setXYZ(k, v.x, v.y, v.z);
    }
  }
  g.computeVertexNormals();
  return g;
}
export class Chin {
  readonly root = new T.Group();
  private d: Doll;
  private ghosts: T.Mesh[] = [];
  private horn: T.Mesh | null = null;
  private pack: T.Mesh | null = null;
  private lamb: T.Mesh | null = null;
  /** he never climbs a beast on his own feet: one of them carries him up while it forms */ private steed: T.Mesh | null = null;
  private key: T.Mesh | null = null;
  private k: Record<Act, number> = { blow: 0, point: 0, grip: 0, push: 0, sneak: 0, open: 0, cheer: 0, hang: 0, nap: 0, rest: 0 };
  private sit = 0;
  private air = 0;
  private sq = 1;
  private sqv = 0;
  private ear = 0;
  private earv = 0;
  /** On a beast nobody looks for her, so she does not shine through it */
  rides(on: boolean) {
    for (const o of this.ghosts) o.visible = !on;
  }
  constructor(
    cast: Cast,
    private dora: boolean,
  ) {
    this.d = new Doll(cast[dora ? 'dora' : 'enzo'], skin(dora ? 0.07 : 0.1));
    this.root.add(this.d.root);
    if (dora) {
      // whatever stands in front of her: she shines through. Tested a little nearer to the eye, or she would hide from herself
      const v: N = bowed((modelWorldMatrix as N).mul(vec4(positionLocal, 1)).xyz),
        m = new T.MeshBasicNodeMaterial({ color: RED, transparent: true, opacity: 0.55, depthWrite: false, depthFunc: T.GreaterDepth });
      m.vertexNode = (cameraProjectionMatrix as N).mul(vec4(v.mul(float(1).sub(float(6).div(length(v)))), 1));
      for (const s of this.d.skins) {
        const o = new T.SkinnedMesh(s.geometry, m);
        o.bind(s.skeleton, s.bindMatrix);
        o.renderOrder = 8;
        o.frustumCulled = false;
        s.parent!.add(o);
        this.ghosts.push(o);
      }
    } else {
      // the horn that is the voice of every beast: on his back, or before his mouth
      const wood = new T.MeshStandardNodeMaterial({ color: '#e0a548', roughness: 0.5, side: T.DoubleSide }),
        g = alphorn(),
        hang = (bone: string) => {
          const m = new T.Mesh(g, wood);
          m.castShadow = true;
          m.frustumCulled = false;
          this.d.bone(bone).add(m);
          return m;
        };
      wood.emissive = new T.Color('#e0a548');
      wood.emissiveIntensity = 0.12;
      this.horn = hang('head');
      this.pack = hang('spine');
      // slung across his back, the mouthpiece over his shoulder, the bell at his hip
      this.pack.position.set(0.3, 0.36, -0.34);
      this.pack.rotation.set(1.42, 0, -0.62, 'ZXY');
      // the key, across his mouth, as long as his face is wide
      this.key = new T.Mesh(
        mergeGeometries([new T.CylinderGeometry(0.035, 0.035, 0.62, 8).rotateZ(PI / 2), new T.TorusGeometry(0.1, 0.034, 8, 16).translate(0.4, 0, 0), new T.BoxGeometry(0.05, 0.15, 0.05).translate(-0.27, -0.08, 0), new T.BoxGeometry(0.05, 0.11, 0.05).translate(-0.17, -0.06, 0)])!,
        new T.MeshStandardNodeMaterial({ color: '#ffc62e', emissive: '#ffb300', emissiveIntensity: 0.35, roughness: 0.4 }),
      );
      this.key.position.set(0, -0.02, 0.47);
      this.key.frustumCulled = false;
      this.d.bone('head').add(this.key);
      cast['sheep-near'].traverse((x) => {
        if (!(x as T.Mesh).isMesh) return;
        const m = new T.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.9 });
        this.lamb = new T.Mesh((x as T.Mesh).geometry, m);
        this.lamb.castShadow = true;
        this.lamb.position.set(0.44, -0.08, 0.2);
        this.lamb.rotation.set(-0.25, -0.5, 0.3);
        this.lamb.scale.setScalar(0.5);
        this.lamb.frustumCulled = false;
        this.d.bone('spine').add(this.lamb);
        this.steed = new T.Mesh((x as T.Mesh).geometry, m);
        this.steed.castShadow = true;
        this.steed.frustumCulled = false;
        this.root.add(this.steed);
      });
    }
  }
  /** tall = how high he stands, ears and all */
  draw(d: Rider, x: number, y: number, z: number, dt: number, t: number, tall: number, a: Acts) {
    const { k } = this,
      borne = !this.dora && d.up > 0.5 && d.j < 1 && !a.hang && !a.sneak,
      fly = d.j < 1 && !a.hang && !borne,
      to = (v: number, w: number, r: number) => v + (w - v) * (1 - exp(-dt * r));
    for (const [n, , r] of ACTS) k[n] = to(k[n], a[n] ?? 0, r);
    this.sit = to(this.sit, d.up > 0.5 && !fly && !a.sneak ? 1 : 0, 14);
    this.air = to(this.air, fly ? 1 : 0, 18);
    // springs: the body gives, the ears come after
    const s = max(0.7, min(1.35, 1 + (fly ? d.vy * 0.011 : 0))),
      n = max(1, Math.ceil(dt / 0.008)),
      h = dt / n;
    for (let i = 0; i < n; i++) {
      this.sqv += ((s - this.sq) * 420 - this.sqv * 16) * h;
      this.sq += this.sqv * h;
      this.earv += ((fly || a.hang ? -d.vy * 0.03 : -d.go * 0.5) - this.ear) * 220 * h - this.earv * 12 * h;
      this.ear += this.earv * h;
    }
    const run = d.go * (1 - this.sit),
      c = sin(d.ph),
      who = this.dora ? 0 : 1.7,
      wag = sin(t * 2.1 + who),
      // looks here, then there, never like a clock
      gaze = (sin(t * 0.53 + who) + sin(t * 0.91 + 2 * who)) * 13 * (1 - k.rest),
      trot = this.sit * (0.4 + 0.6 * clamp01(k.grip + k.point)),
      P: Pose = {
        hips: [0, c * 8 * run, c * 5 * run],
        spine: [wag * 1.6 + 15 * run, -c * 12 * run, wag * 2.5 * (1 - run)],
        head: [-9 * run + sin(t * 1.4 + who) * 3, gaze * (1 - run) + c * 6 * run, sin(t * 0.7 + who) * 5 * (1 - run)],
        thighL: [-52 * c * run, 0, 0],
        thighR: [52 * c * run, 0, 0],
        footL: [max(0, c) * 40 * run, 0, 0],
        footR: [max(0, -c) * 40 * run, 0, 0],
        upperL: [56 * c * run - 8 * run, 0, wag * 3 - 14 * run],
        upperR: [-56 * c * run - 8 * run, 0, -wag * 3 + 14 * run],
        foreL: [-48 * run, 0, 0],
        foreR: [-48 * run, 0, 0],
      };
    // she stands with her fists at her sides; he holds his paws
    if (run < 0.98 && this.sit < 0.98) add(P, both(this.dora ? { upperL: [14, 0, -4], foreL: [-30, 0, -46] } : { upperL: [-34, 0, -30], foreL: [-44, -30, 0] }), (1 - run) * (1 - this.sit));
    let p = mix(P, SIT, this.sit);
    const jig = sin(t * 13 + who) * trot;
    add(p, { spine: [jig * 4 + wag * 2, gaze * 0.25, 0], head: [-jig * 3, gaze * 0.6, wag * 3] }, this.sit);
    p = mix(p, JUMP, this.air);
    if (a.has || k.push > 0.02) k.push = a.has ? min(k.push, 0.35) : k.push;
    for (const [n, q] of ACTS) {
      const u = ease(clamp01(k[n]));
      if (u < 0.004) continue;
      // what the legs and hips are doing goes on: they still run, still sit
      const L: Pose = {};
      for (const o of ['hips', 'thighL', 'thighR', 'footL', 'footR']) if (!q[o] && p[o]) L[o] = p[o];
      p = add(mix(p, { ...q }, u), L, u);
    }
    // each with its own beat
    if (k.cheer > 0.01) add(p, { upperL: [0, 0, sin(t * 15) * 16], upperR: [0, 0, -sin(t * 15 + 1) * 16], spine: [0, sin(t * 7.5) * 12, 0] }, k.cheer);
    if (k.sneak > 0.01) add(p, { head: [0, sin(t * 3.4) * 34, 0], thighL: [-30 * max(0, c), 0, 0], thighR: [-30 * max(0, -c), 0, 0], spine: [0, 0, c * 7] }, k.sneak);
    if (k.push > 0.01) add(p, { spine: [sin(t * 18) * 3, 0, 0] }, k.push);
    if (k.blow > 0.01) add(p, { spine: [sin(t * 38) * 1.4, 0, 0], head: [sin(t * 41) * 1.6, 0, 0] }, k.blow);
    if (k.hang > 0.01) add(p, { thighL: [sin(t * 5) * 34, 0, 0], thighR: [-sin(t * 5) * 34, 0, 0], spine: [0, 0, sin(t * 2.2 + who) * 8], head: [16, sin(t * 1.9) * 26, 0] }, k.hang);
    // it breathes in, and out
    if (k.rest > 0.01) add(p, { spine: [-2.6 * sin(t * 2.2), 0, 0], head: [2.2 * sin(t * 2.2 - 0.5), 0, 0], upperL: [0, 0, 1.5 * sin(t * 2.2)], upperR: [0, 0, -1.5 * sin(t * 2.2)] }, k.rest);
    if (a.has) p = add(mix(p, { ...p, ...LAMB }, 1), {}, 0);
    const e = this.ear * 46,
      twitch = max(0, sin(t * 0.9 + who * 3) - 0.96) * 420;
    add(p, { earL: [e, 0, twitch], earR: [e * 0.85, 0, -twitch * 0.4] });
    this.d.set(p);
    const f = tall / TALL,
      hop = abs(cos(d.ph)) * 0.13 * run * (1 + 0.5 * k.sneak) + abs(sin(t * 7.5)) * 0.22 * k.cheer * (1 - this.sit),
      b = this.sq * (1 + 0.012 * sin(t * 2.6 + who));
    this.root.position.set(x, y + (hop - 0.2 * this.sit * (1 - k.hang) + abs(jig) * 0.05 - 0.3 * ease(k.rest)) * f, z);
    // on his back he lies along the way he came
    this.root.rotation.set(0, -d.yaw, 1.5 * ease(k.nap), 'YXZ');
    this.root.position.y += 0.75 * k.nap;
    this.root.scale.set(f / sqrt(b), f * b, f / sqrt(b));
    // cheeks full of air
    this.d.bone('head').scale.setScalar(1 + 0.07 * k.blow + 0.02 * k.blow * sin(t * 40));
    if (this.horn && this.pack) {
      const up = max(this.sit, k.blow),
        q = k.blow;
      this.horn.visible = up > 0.03;
      this.pack.visible = up < 0.97;
      this.horn.scale.setScalar(max(0.001, up * (0.92 + 0.28 * q)));
      this.pack.scale.setScalar(max(0.001, (1 - up) * 0.74));
      this.horn.position.set(0.05 * (1 - q), 0.02 + 0.2 * q, 0.42 - 0.04 * q);
      this.horn.rotation.set(0.3 - 0.42 * q + sin(t * 38) * 0.03 * q, 0.35 * (1 - q), 0);
    }
    if (this.steed) {
      this.steed.visible = borne;
      this.steed.scale.setScalar(1.15 / f);
      this.steed.position.y = -1.5 / f;
      this.steed.rotation.z = 0.25 * sin(t * 14);
    }
    if (this.lamb) this.lamb.visible = !!a.has;
    if (this.key) this.key.visible = !!a.key;
  }
}

// ---- wolves ----
const LAUGH: Pose = { hips: [-16, 0, 0], neck: [-32, 0, 0], head: [-18, 0, 0], tail1: [-32, 0, 0], hind1L: [16, 0, 0], hind1R: [16, 0, 0], fore1L: [14, 0, 10], fore1R: [14, 0, -10] },
  COWER = both({ hips: [-6, 0, 0], neck: [30, 0, 0], head: [-14, 0, 0], tail1: [66, 0, 0], tail2: [46, 0, 0], earL: [42, 0, 0], fore1L: [-24, 0, 8], fore2L: [18, 0, 0], hind1L: [-26, 0, 0], hind2L: [40, 0, 0] }),
  // on the belly, the legs under it, the chin on the ground
  LIE = both({ neck: [34, 0, 0], head: [-10, 0, 0], fore1L: [-76, 0, 12], fore2L: [10, 0, 0], hind1L: [-86, 0, 16], hind2L: [96, 0, 0], hind3L: [-40, 0, 0], hips: [3, 0, 0], tail1: [6, 58, 0], tail2: [0, 44, 0], earL: [18, 0, 0] }),
  STIFF = both({ neck: [-20, 0, 0], head: [-14, 0, 0], fore1L: [0, 0, 6], fore2L: [0, 0, 0], hind1L: [0, 0, 6], tail1: [-46, 0, 0] }),
  // one paw at the eye
  RUB: Pose = { hips: [-14, 0, 0], neck: [6, 0, 0], head: [16, 18, 14], fore1R: [-96, 0, 10], fore2R: [-74, 0, 0], fore3R: [-20, 0, 0] };
/** how much larger than it was made */
const BIG = 5.8;
interface Body {
  cap?: T.Mesh;
  scarf?: T.Mesh;
  ice?: T.Mesh;
  d: Doll;
  /** eased: laughs, is afraid, sleeps, stiff, doubts */ e: [number, number, number, number, number];
}
export class Wolves {
  readonly root = new T.Group();
  private L: Body[] = [];
  private skin = skin(0.14);
  private brolly: T.Mesh;
  private wood: T.Material;
  /** what one wears at night */
  private caps = [0, 1].map((k) => nightcap(k));
  private scarf = scarf();
  /** a wolf that has been in the lake: a clear block, white at its edges, and snow on top */
  private block = new T.BoxGeometry(0.62, 1.12, 1.5);
  private rims = mergeGeometries([
    ...[-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [part(new T.BoxGeometry(0.05, 1.14, 0.05), '#f6fdff', at(a * 0.31, 0, b * 0.75)), part(new T.BoxGeometry(0.64, 0.05, 0.05), '#f6fdff', at(0, a * 0.56, b * 0.75)), part(new T.BoxGeometry(0.05, 0.05, 1.52), '#f6fdff', at(a * 0.31, b * 0.56, 0))])),
    part(new T.SphereGeometry(0.3, 10, 7), '#ffffff', at(0.04, 0.58, 0.1, 1, 0.35, 2)),
  ])!;
  private cold = new T.MeshStandardNodeMaterial({ color: '#8fe0ee', transparent: true, opacity: 0.42, roughness: 0.5, depthWrite: false });
  private Q = new T.Quaternion();
  private R = new T.Quaternion();
  private E = new T.Euler();
  private V = new T.Vector3();
  private last = 0;
  constructor(private cast: Cast) {
    this.wood = wooden();
    this.brolly = new T.Mesh(umbrella(), this.wood);
    this.brolly.castShadow = true;
    this.brolly.visible = false;
    this.brolly.frustumCulled = false;
    this.brolly.scale.setScalar(1.6);
    this.root.add(this.brolly);
  }
  /** so many as the place has, before the first picture of it */
  ready(n: number) {
    while (this.L.length < n) {
      const d = new Doll(this.cast.wolf, this.skin);
      d.root.scale.setScalar(BIG);
      this.root.add(d.root);
      this.L.push({ d, e: [0, 0, 0, 0, 0] });
    }
  }
  draw(packs: Pack[], t: number, f: Field) {
    const dt = max(0, min(0.05, t - this.last));
    this.last = t;
    let n = 0;
    this.brolly.visible = false;
    for (const p of packs)
      for (const w of p.w) {
        if (w.st === 'gone') continue;
        this.ready(n + 1);
        this.one(this.L[n++], p, w, t, dt, f.ledges.length ? ground(f, w.x, w.z) : 0);
      }
    this.L.forEach((o, i) => (o.d.root.visible = i < n));
  }
  private one(o: Body, p: Pack, w: Wolf, t: number, dt: number, h: number) {
    const { e, d } = o,
      k = dt ? 1 - exp(-dt * 12) : 1,
      lie = w.sleep >= 1 ? 1 : w.sleep * 0.75;
    [min(1, w.ha * 2), w.st === 'flee' ? 0.4 : w.fear, lie, w.stiff ? 1 : 0, min(1, w.doubt * 3) * (w.sleep < 1 ? 1 : 0)].forEach((v, i) => (e[i] += (v - e[i]) * k));
    const [ha, fear, zz, st, dream] = e,
      tower = p.tower > 0,
      fly = w.y > 0.05 && !tower,
      go = w.ice ? 0 : w.go * (1 - st),
      c = sin(w.ph),
      c2 = sin(w.ph + 0.5),
      z = w.seed * 9,
      leg = (s: number, u: number): Turn[] => [
        [-46 * s * go, 0, 0],
        [max(0, u) * 52 * go, 0, 0],
      ],
      cp = cos(w.ph),
      [a1, a2] = leg(c, cp),
      [b1, b2] = leg(-c, -cp);
    let P: Pose = {
      hips: [sin(w.ph * 2) * 5 * go, 0, c2 * 3 * go],
      chest: [-sin(w.ph * 2) * 4 * go, 0, 0],
      neck: [sin(t * 1.3 + z) * 4 + 8 * go, sin(t * 0.7 + z) * 16 * (1 - go), 0],
      head: [sin(t * 1.1 + z) * 3, sin(t * 0.7 + z) * 10 * (1 - go), 0],
      tail1: [-18 * go + sin(t * 1.7 + z) * 5, sin(t * (3 + go * 6) + z) * 18, 0],
      tail2: [0, sin(t * (3 + go * 6) + z - 0.8) * 16, 0],
      tail3: [0, sin(t * (3 + go * 6) + z - 1.6) * 14, 0],
      fore1L: a1,
      fore2L: a2,
      hind1R: a1,
      hind2R: a2,
      fore1R: b1,
      fore2R: b2,
      hind1L: b1,
      hind2L: b2,
      earL: [0, 0, max(0, sin(t * 1.1 + z * 2) - 0.95) * 500],
    };
    if (ha > 0.01) {
      P = mix(P, LAUGH, ha);
      const j = sin(t * 23 + z);
      add(P, { chest: [j * 7, 0, 0], neck: [j * 9, 0, 0], head: [-j * 6, 0, 0], tail1: [0, sin(t * 16) * 30, 0] }, ha);
    }
    if (fear > 0.01) {
      // the legs run on, only the rest cowers
      const L: Pose = {};
      for (const q of ['fore1L', 'fore1R', 'fore2L', 'fore2R', 'hind1L', 'hind1R', 'hind2L', 'hind2R']) L[q] = P[q];
      P = add(mix(P, COWER, fear), L, fear * go);
      add(P, { hips: [0, 0, sin(t * 31 + z) * 2.5], head: [0, sin(t * 6 + z) * 14, 0] }, fear);
    }
    if (dream > 0.01) add(P, add({ head: [0, 0, sin(t * 2.6) * 12], fore2R: [sin(t * 11) * 16, 0, 0] }, RUB), dream);
    if (zz > 0.01) P = mix(P, LIE, zz);
    if (st > 0.01) {
      P = mix(P, STIFF, st);
      const q = sin(t * 34) * 5 * max(0, 1 - w.stiff * 0.7);
      add(P, { fore1L: [q, 0, 0], fore1R: [-q, 0, 0], hind1L: [-q, 0, 0], hind1R: [q, 0, 0] });
    }
    if (fly || (w.roll && !w.stiff)) {
      const q = (i: number): Turn => [sin(t * 24 + i * 1.7) * 50, 0, 0];
      add(P, { fore1L: q(0), fore1R: q(1), hind1L: q(2), hind1R: q(3), neck: [-20, 0, 0], tail1: [sin(t * 20) * 40, 0, 0] });
    }
    if (p.nap === 'camp' && !o.cap) {
      const c = new T.Mesh(this.caps[w.id % 2], this.wood);
      c.position.set(0, 0.17, 0);
      c.rotation.set(-0.25, w.id % 3 ? 0.4 : 2.6, 0.12);
      c.scale.setScalar(0.17);
      c.castShadow = true;
      c.frustumCulled = false;
      d.bone('head').add(c);
      o.cap = c;
    }
    if (!o.scarf) {
      // broad and yellow: whoever comes along in it is one of them
      const c = new T.Mesh(this.scarf, this.wood);
      c.position.set(0, 0.03, 0.02);
      c.scale.setScalar(1.4);
      c.castShadow = true;
      c.frustumCulled = false;
      d.bone('neck').add(c);
      o.scarf = c;
    }
    if (w.ice && !o.ice) {
      o.ice = new T.Mesh(this.block, this.cold);
      o.ice.add(new T.Mesh(this.rims, this.wood));
      o.ice.position.set(0, 0.5, 0.05);
      d.root.add(o.ice);
    }
    if (o.ice) o.ice.visible = !!w.ice;
    if (o.cap) o.cap.visible = p.nap === 'camp';
    d.set(P);
    // ---- where it stands, and how it is tipped over ----
    const over = st * st * (3 - 2 * st),
      mid = 0.5 * BIG,
      breath = 1 + 0.05 * sin(t * 2.2 + z) * zz,
      r = d.root,
      { Q, R, E, V } = this;
    Q.setFromEuler(E.set(0, -w.yaw, 0));
    if (over > 0.001) Q.multiply(R.setFromAxisAngle(V.set(1, 0, 0), over * PI * 0.96));
    if (w.roll) Q.multiply(R.setFromAxisAngle(V.set(0, 0, 1), -w.roll));
    if (w.shake) Q.multiply(R.setFromAxisAngle(V.set(1, 0, 0), sin(t * 62) * 0.13 * min(1, w.shake * 2)));
    r.quaternion.copy(Q);
    V.set(0, mid, 0).applyQuaternion(Q);
    const hop = w.ice ? 0 : w.st === 'flee' ? abs(sin(w.ph)) * 0.55 : abs(sin(w.ph)) * 0.16 * go;
    r.position.set(w.x - V.x, h + w.y + mid - V.y + hop - (0.27 * zz + 0.1 * fear * (1 - go)) * BIG - over * 0.62 + sin(over * PI) * 2.2, w.z - V.z);
    r.scale.set(BIG, BIG * breath * (1 - 0.05 * ha * abs(sin(t * 17 + z))), BIG);
    if (w.brolly) {
      this.brolly.visible = true;
      this.brolly.position.set(w.x + cos(w.yaw) * 2.6, h + w.y + 2.2, w.z + sin(w.yaw) * 2.6);
      this.brolly.rotation.set(0, 0, w.roll * 0.5);
    }
  }
}
