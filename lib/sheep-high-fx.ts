// Definitely Not Sheep: the picture of the high pasture: the hills, one of which is none, the ring under the blow, masks in the grass, and
// the clouds on the way home.
import * as T from 'three/webgpu';
import { color, max as max2, min as min2, mix, positionGeometry, screenSize, screenUV, sin as sin2, smoothstep, step, uniform, uv, vec2, vec4 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PALE, SNAKE } from './sheep-beast.js';
import { Dress } from './sheep-dress.js';
import { LEGS, flightAt, white } from './sheep-flight.js';
import type { Game } from './sheep-game.js';
import { APART, BOTH, FIGHTS, FLIES, HILL, HUSH, RISES, SLEEPS, asleep, peek, type High } from './sheep-high.js';
import { First, Many, mask, type Kin } from './sheep-kin.js';
import { PLAIN } from './sheep-road.js';
import { at, solid, wooden } from './sheep-land.js';
import * as W from './sheep-wood.js';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
const { sin, cos, max, min, sqrt, PI } = Math,
  /** just before it gets up it blinks */ UPS = 1.95;
/** hills like that one, further back: x, z, how wide, how high */
const HILLS: [number, number, number, number][] = [
    [-96, -150, 44, 34],
    [2, -176, 60, 46],
    [104, -154, 48, 36],
    [-158, -84, 38, 27],
    [162, -70, 40, 30],
    [-172, 6, 32, 20],
    [176, 26, 34, 22],
  ],
  MASKS = 420;
const smoothly = (u: number) => u * u * (3 - 2 * u);
export class High3 {
  readonly root = new T.Group();
  /** how far between two ticks */ u = 1;
  private many: Many;
  private near: Many;
  private first: First;
  private face = new Dress(true);
  private last = new Dress(true);
  private masks: T.InstancedMesh;
  private ring: T.Group;
  private rim: T.Mesh;
  private op = uniform(0);
  private mist: T.Mesh;
  /** what stays behind when one flies away */ private back = new T.Group();
  /** A bank of cloud that comes from where one is going, closes over everything below, and stays behind. The beast is drawn after it */ private sheet: T.Mesh;
  /** how far it has come, 0..1, and how far it has gone by */ private came = uniform(0);
  private gone = uniform(0);
  /** on the screen: where to */ private ahead = uniform(new T.Vector2(-1, 0));
  private drift = uniform(0);
  /** what the beast is made of */
  get beast(): T.Object3D[] {
    return [this.many.mesh, this.near.mesh, this.last.root];
  }
  /** everything at once behind the cover, so that nothing is made ready in the middle of it */ warm = false;
  private M = new T.Matrix4();
  private Q = new T.Quaternion();
  private E = new T.Euler();
  private V = new T.Vector3();
  private S = new T.Vector3();
  private lid = 0;
  /** the first thing one sees of it: one eye in the side of a hill */ private glance = new T.Group();
  /** it turns: the iris and what one sees of its inside */ private gaze = new T.Group();
  private lids: T.Object3D[] = [];
  private spark: T.Mesh;
  /** where each mask fell */ private down: { x: number; z: number; a: number }[] = [];
  constructor(kin: Kin) {
    const vc = wooden();
    this.many = new Many(kin.far, 3000);
    this.near = new Many(kin.near, 260);
    this.first = new First(kin.one, vc);
    this.root.add(this.many.mesh, this.near.mesh, this.first.root, this.face.root, this.last.root);
    // ---- hills of heather ----
    const tuft = W.part(new T.ConeGeometry(0.95, 2.3, 5), '#46516f'),
      dark = W.part(new T.ConeGeometry(0.95, 2.1, 5), '#323b56'),
      L: T.Matrix4[][] = [[], []],
      K: T.BufferGeometry[] = [];
    HILLS.forEach(([x, z, r, h], k) => {
      K.push(W.part(new T.SphereGeometry(1, 26, 10, 0, PI * 2, 0, PI / 2), '#2b334c', at(x, -1, z, 0, r, h, r * 0.8)));
      const n = Math.round(r * r * 0.3);
      for (let i = 0; i < n; i++) {
        const y = 1 - (i + 0.5) / n,
          e = sqrt(1 - y * y),
          a = i * 2.39996 + k;
        if (sin(a) * e < -0.35) continue;
        L[i % 3 ? 0 : 1].push(at(x + cos(a) * e * r, y * h - 0.6, z + sin(a) * e * r * 0.8, a, 1.5, 1.7, 1.5, sin(a) * e * 0.9, -cos(a) * e * 0.9));
      }
    });
    this.back.add(solid(K, vc));
    this.root.add(this.back);
    [tuft, dark].forEach((q, i) => {
      const m = new T.InstancedMesh(q, vc, L[i].length);
      L[i].forEach((o, k) => m.setMatrixAt(k, o));
      m.receiveShadow = true;
      m.frustumCulled = false;
      this.back.add(m);
    });
    // ---- the eye of the hill ----
    {
      // a ball, as an eye is one, and two lids of the same dark coats as all the rest of the hill
      const b = new T.SphereGeometry(1, 32, 24),
        glow = new T.MeshStandardNodeMaterial({ color: '#ffd23f', emissive: '#ffb01c', emissiveIntensity: 0.8, roughness: 0.35 }),
        // (caps of a ball a little larger than the one below, each with its middle straight ahead)
        cap = (r: number, a: number, c: string, e = 0) => new T.Mesh(new T.SphereGeometry(r, 32, 10, 0, PI * 2, 0, a).rotateX(PI / 2), new T.MeshStandardNodeMaterial({ color: c, emissive: c, emissiveIntensity: e, roughness: 0.25 })),
        light = new T.Mesh(b, new T.MeshBasicNodeMaterial({ color: '#ffffff' }));
      this.gaze.add(new T.Mesh(b, glow), cap(1.008, 0.62, '#f0801a', 0.5), cap(1.016, 0.36, '#15131a'));
      light.scale.set(0.13, 0.13, 0.05);
      light.position.set(0.23, 0.33, 0.91);
      this.glance.add(this.gaze, light);
      this.spark = light;
      const C: T.BufferGeometry[][] = [[], []],
        tuft = new T.ConeGeometry(0.11, 0.34, 5),
        up = new T.Vector3(0, 1, 0);
      [1, -1].forEach((s, k) => {
        C[k].push(W.part(new T.SphereGeometry(1.06, 28, 10, 0, PI * 2, s > 0 ? 0 : PI / 2, PI / 2), '#2b334c'));
        for (let i = 0; i < 150; i++) {
          const y = (i + 0.7) / 150,
            e = sqrt(1 - y * y),
            a = i * 2.39996,
            // it lies flat, as if somebody had stroked it
            n = new T.Vector3(cos(a) * e, s * y, sin(a) * e),
            q = this.Q.setFromUnitVectors(up, n.clone().addScaledVector(up, 1.1).normalize());
          if (n.z > -0.35) C[k].push(W.part(tuft, i % 3 ? '#46516f' : '#323b56', new T.Matrix4().compose(n.multiplyScalar(1.07), q, this.S.setScalar(0.8 + 0.5 * ((i * 0.618) % 1)))));
        }
        // its edge: a dark line when it is shut
        C[k].push(W.part(new T.TorusGeometry(1.1, 0.045, 6, 40).rotateX(PI / 2), '#0d0f18'));
        const o = solid(C[k], vc);
        o.castShadow = false;
        this.lids.push(o);
        this.glance.add(o);
      });
      this.root.add(this.glance);
    }
    // ---- the masks ----
    this.masks = new T.InstancedMesh(mask(), vc, MASKS);
    this.masks.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.masks.frustumCulled = false;
    this.masks.castShadow = this.masks.receiveShadow = true;
    this.masks.visible = false;
    this.root.add(this.masks);
    // ---- where the blow comes down ----
    const red = new T.MeshBasicNodeMaterial({ color: '#ff2b3d', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 });
    red.opacityNode = this.op;
    this.ring = new T.Group();
    this.rim = new T.Mesh(new T.RingGeometry(0.93, 1, 72).rotateX(-PI / 2), red);
    const fill = new T.Mesh(new T.CircleGeometry(1, 60).rotateX(-PI / 2), new T.MeshBasicNodeMaterial({ color: '#ff2b3d', transparent: true, opacity: 0.2, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    this.ring.add(this.rim, fill);
    this.ring.position.y = 0.14;
    this.root.add(this.ring);
    // ---- mist in the hollows, and the clouds one flies through ----
    const m = new T.MeshBasicNodeMaterial({ color: '#ffd9c0', transparent: true, depthWrite: false }),
      v = uv().sub(0.5).abs().mul(2);
    // no edges
    m.opacityNode = smoothstep(1, 0.2, v.x).mul(smoothstep(1, 0.1, v.y)).mul(0.6);
    this.mist = new T.Mesh(mergeGeometries([0, 1, 2, 3, 4].map((i) => new T.PlaneGeometry(260, 30 + 8 * (i % 2)).translate(-190 + i * 92, 6 + 3 * (i % 3), -108 - 13 * (i % 2))))!, m);
    this.back.add(this.mist);
    // (as if everything were far away again: what is drawn after it stands before it)
    const w = new T.MeshBasicNodeMaterial({ fog: false, depthFunc: T.AlwaysDepth });
    {
      const a: N = (screenSize as N).x.div((screenSize as N).y),
        p: N = vec2((screenUV as N).x.sub(0.5).mul(a), (screenUV as N).y.sub(0.5)),
        to: N = this.ahead,
        d: N = this.drift,
        // heaps in a row, large and small: what a pair of scissors makes of a cloud
        heaps = (x: N, f: number): N => max2(sin2(x.mul(f)).abs().mul(0.6), sin2(x.mul(f * 1.7).add(1.3)).abs().mul(0.44)).div(f),
        // its edge runs across the way
        s: N = (p as N).dot(to).add(0.9).div(1.8),
        side: N = p.x.mul(to.y).sub(p.y.mul(to.x)),
        rim: N = heaps(side.add(d.mul(0.3)), 9).mul(1.5),
        reach = (k: N): N => k.mul(1.3).sub(0.16),
        deep: N = min2(s.sub(1).add(reach(this.came)).add(rim), s.oneMinus().sub(reach(this.gone)).add(rim));
      let c: N = color('#f6cfcd');
      // behind: rosy. In front: white
      [[-0.34, 5, '#fbdcd2'], [-0.1, 4.2, '#ffe9dc'], [0.13, 3.5, '#fff6ee'], [0.36, 2.9, '#ffffff']].forEach(([y, f, k], i) => {
        const up: N = heaps(p.x.sub((to as N).x.mul(d).mul(0.5 + 0.35 * i)).add(i * 1.7), f as number);
        c = mix(c, color(k as string), step(y as number, p.y.add(up)));
      });
      w.vertexNode = vec4((positionGeometry as N).xy, 1, 1);
      w.maskNode = deep.greaterThan(0);
      // (a white that is still white after the tones have been mapped)
      w.colorNode = mix(color('#ffffff'), c, step(0.022, deep)).mul(1.5);
    }
    this.sheet = new T.Mesh(new T.PlaneGeometry(2, 2), w);
    this.sheet.renderOrder = 50;
    // and once more where nothing has been drawn since: the glow of a gate or mist would shine through
    const w2 = w.clone() as T.MeshBasicNodeMaterial;
    w2.transparent = true;
    w2.depthWrite = false;
    w2.depthFunc = T.LessEqualDepth;
    const over = new T.Mesh(this.sheet.geometry, w2);
    over.renderOrder = 99;
    over.userData.flat = true;
    this.sheet.frustumCulled = over.frustumCulled = false;
    this.sheet.add(over);
    this.sheet.userData.flat = true;
  }
  /** it hangs before the eye */
  hang(cam: T.Camera) {
    cam.add(this.sheet);
    this.sheet.position.set(0, 0, -6);
  }
  /** a beast that is not hers, for the costume */
  private like(g: Game, o: High['foe'], on: boolean, mine = false) {
    return { b: { on, job: null, t: 1, T: 1, kind: o.kind, q: o.q, M: o.M }, gear: mine ? g.gear : PLAIN } as unknown as Game;
  }
  /** before each tick */
  keep(g: Game) {
    const h = g.high!;
    this.face.keep(this.like(g, h.foe, true));
    if (h.one) this.last.keep(this.like(g, h.one, true));
  }
  /** the eye, to know who is near */ eye = new T.Vector3();
  update(g: Game, dt: number, t: number) {
    const h = g.high!,
      { mob: m, foe, u } = { mob: h.mob, foe: h.foe, u: this.u },
      hue = h.one ? null : foe.q.hue,
      close = h.stage >= HUSH && h.stage <= BOTH,
      hill = asleep(h),
      warm = !!h.one && h.one.t > 0;
    this.many.begin();
    this.near.begin();
    for (let i = 0; i < m.n; i++) {
      if (close && i === h.first) continue;
      const by = close && (m.x[i] - this.eye.x) ** 2 + (m.z[i] - this.eye.z) ** 2 < 900 && this.near.n < this.near.cap;
      (by ? this.near : this.many).add(m, i, u, warm ? 1 : hill ? 0 : hue && hue[i] === PALE && foe.kind !== SNAKE ? 1 : hue && foe.kind === SNAKE && hue[i] !== PALE ? 1 : 0);
    }
    this.many.end();
    this.near.end();
    this.first.draw(h, u, dt, t);
    // ---- its face ----
    const ease = (v: number) => smoothly(min(1, max(0, v))),
      // a line, a slit, and then all of it; and before it gets up it blinks
      open = h.stage === RISES ? (0.26 * ease((h.t - 0.3) / 0.15) + 0.74 * ease((h.t - 0.72) / 0.25)) * (1 - ease((h.t - UPS) * 12)) : 0;
    this.glance.visible = (hill && h.stage === RISES) || this.warm;
    this.glance.position.set(h.def.foe.x, HILL[1] * 0.56, h.def.foe.z + HILL[0] * 0.86 * 0.83 + 2.6);
    this.glance.rotation.x = -0.14;
    this.glance.scale.set(5.4, 4.7, 4.7);
    this.lids[0].rotation.x = -0.95 * open;
    this.spark.visible = open > 0.5;
    this.lids[1].rotation.x = 0.72 * open;
    {
      // it looks here, there, and then at her
      const E = this.glance.position,
        yaw = h.t < 0.95 ? -0.55 : h.t < 1.3 ? 0.5 : max(-0.6, min(0.6, Math.atan2(g.dora.x - E.x, g.dora.z - E.z))),
        pitch = h.t < 1.3 ? 0.06 : 0.14 + min(0.4, Math.atan2(E.y - 2, g.dora.z - E.z)),
        q = this.gaze.rotation,
        k = min(1, dt * 16);
      q.set(q.x + (pitch - q.x) * k, q.y + (yaw - q.y) * k, 0, 'YXZ');
    }
    const stands = !hill && h.stage <= FIGHTS && foe.t > foe.T * 0.8;
    // one eye first
    this.lid += ((h.stage === SLEEPS ? 0 : h.act === 'hurt' ? 0.25 : 1) - this.lid) * min(1, dt * (h.stage === RISES ? 2.4 : 9));
    this.face.lid = this.lid;
    this.face.wink = h.stage === SLEEPS || (h.stage === RISES && h.t < 2.1) ? 1 : 0;
    this.face.draw(this.like(g, foe, stands), u, dt, t);
    this.face.root.visible = h.stage <= APART;
    if (h.one) {
      this.last.lid = sin(t * 0.8) > 0.985 ? 0.1 : 1;
      this.last.draw(this.like(g, h.one, h.one.t > h.one.T * 0.86, true), u, dt, t);
    }
    this.last.root.visible = !!h.one;
    // ---- the ring ----
    const o = h.ring;
    this.ring.visible = o.on > 0.02 && h.stage === FIGHTS;
    this.ring.position.set(o.x, 0.14, o.z);
    this.ring.scale.set(o.r * (0.6 + 0.4 * o.on), 1, o.r * (0.6 + 0.4 * o.on));
    this.op.value = o.on * (0.7 + 0.3 * sin(t * 18));
    // ---- the masks: they slip, and then they lie there ----
    const flung = peek(h) > 0 || (h.act === 'hurt' && h.round === 2 && !h.again);
    this.masks.visible = flung || (h.stage >= APART && h.stage < FLIES);
    if (flung) this.fling(h);
    else if (this.masks.visible) this.slip(h, t);
    this.back.visible = !(h.flight && h.flight.leg);
    this.mist.position.x = 6 * sin(t * 0.13);
    const q = h.flight,
      k = q && h.stage === FLIES ? white(q) : 0;
    if (q && k) {
      const L = LEGS[q.leg],
        [x, z] = [L.b[0] - L.a[0], L.b[1] - L.a[1]],
        { turn } = flightAt(q, h.one!, h.one!.q.tall);
      // (up in the picture is away from the eye)
      this.ahead.value.set(x * cos(turn) - z * sin(turn), (x * sin(turn) + z * cos(turn)) * 0.5).normalize();
      const out = q.t < L.T / 2;
      this.came.value = out ? 1 : k;
      this.gone.value = out ? 1 - k : 0;
      this.drift.value = (out ? 0 : -L.T) * 0.35 + q.t * 0.35;
    }
    this.sheet.visible = k > 0.001 || this.warm;
    if (this.warm) for (const o of [this.many.mesh, this.near.mesh, this.first.root, this.masks, this.ring, this.glance, this.face.root, this.last.root]) o.visible = true;
  }
  /** the first hit on the bird: a score of them fly out of the hole */
  private fling(h: High) {
    const m = h.mob,
      t = h.at,
      L: number[] = [];
    for (let i = 0; i < m.n && L.length < 26; i++) if (h.pit[(i * 7) % m.n] > 0.35) L.push((i * 7) % m.n);
    for (let k = 0; k < MASKS; k++) {
      const i = L[k];
      if (i === undefined) this.S.setScalar(0.0001);
      else {
        const s = m.seed[i],
          a = s * 6.283;
        this.V.set(m.x[i] + cos(a) * 13 * t, max(0.4, m.y[i] + (9 + 9 * ((s * 7) % 1)) * t - 26 * t * t), m.z[i] + (4 + 11 * ((s * 13) % 1)) * t);
        this.Q.setFromEuler(this.E.set(t * (3 + 6 * s), -PI / 2 + a * 0.2 + t * 3, t * 5 * (s - 0.5), 'YXZ'));
        this.S.setScalar(1.9);
      }
      this.masks.setMatrixAt(k, this.M.compose(this.V, this.Q, this.S));
    }
    this.masks.instanceMatrix.needsUpdate = true;
  }
  private slip(h: High, t: number) {
    const m = h.mob,
      T0 = h.stage === APART ? h.t : 9 + h.t + (h.stage > HUSH ? 20 : 0);
    for (let k = 0; k < MASKS; k++) {
      // those one sees from the front
      const i = (k * 7 + 3) % m.n,
        s = m.seed[i],
        // most of them slip now, a few hold on till they are called
        fall = 3.4 + 9 * s,
        v = min(1, max(0, (T0 - 1.6 - s) / 1.2)),
        f = min(1, max(0, (T0 - fall) / 0.4)),
        z = 0.72 * 1.62 * m.size[i],
        c = cos(m.yaw[i]),
        q = sin(m.yaw[i]);
      if (f <= 0 || !this.down[k]) this.down[k] = { x: m.x[i] + c * 0.9, z: m.z[i] + q * 0.9, a: m.yaw[i] + s * 3 };
      const d = this.down[k];
      this.V.set(m.x[i] + c * 0.4, m.y[i] + z - 0.12 * v, m.z[i] + q * 0.4);
      this.Q.setFromEuler(this.E.set(0.8 * v * (s > 0.5 ? 1 : -1), -m.yaw[i], -0.2 * v, 'YXZ'));
      if (f > 0) {
        this.V.set(d.x, 0.32 + (1 - f) * 0.9, d.z);
        this.Q.setFromEuler(this.E.set(1.2 * f, -d.a, -0.6 * f, 'YXZ'));
      }
      const e = h.stage === APART ? min(1, max(0, h.t - 0.7 - s)) : 1;
      this.masks.setMatrixAt(k, this.M.compose(this.V, this.Q, this.S.setScalar(0.85 * max(0.001, e))));
    }
    this.masks.instanceMatrix.needsUpdate = true;
    void t;
  }
  dispose() {
    this.sheet.removeFromParent();
    this.root.traverse((o) => (o as T.Mesh).geometry?.dispose());
    this.masks.dispose();
  }
}
