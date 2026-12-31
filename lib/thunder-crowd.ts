// Lend Me Your Thunder: the crowd. All murks and sleepers are one sculpted body, drawn at once and moved in the shader, each a little
// different; the brutes have bones, and so has the calf, which is the Elk before it grew up. Whoever the bolt goes through shows its bones.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { bar, join, mat, U } from './thunder-land.js';
import { stone } from './thunder-figs.js';
import { boneLight, edgeOf, model, other, paint, rowsOf, scaled, skinned, veins, type Lit, type Model } from './thunder-model.js';
import { Rig } from './thunder-rig.js';
import { hash, type Bolts } from './thunder-bolts.js';
import { FRIGHT } from './thunder-jobs.js';
import type { Ent, Game } from './thunder-state.js';
import { woodMaterial } from './thunder-paint.js';
import { tips } from './thunder-shape-it.js';
import { WALKWAY, aboard, roller } from './thunder-hull.js';
/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
const { attribute, uniform, varying, vec2, vec3, mix, float, step, smoothstep, sin, cos, abs, sign, max, length, time, positionGeometry, normalGeometry, transformNormalToView, mx_noise_float } = TSL as N,
  PI = Math.PI,
  ball = (r: number, n = 12) => new THREE.SphereGeometry(r, n, Math.max(6, (n * 0.7) | 0)),
  clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)),
  smooth = (u: number) => {
    u = clamp(u, 0, 1);
    return u * u * (3 - 2 * u);
  };
/** how large the sculpted murk is beside the one of the rules: 1.6 high, before anybody's own size */
const MURK = 0.89,
  CAP = 102;
/** one draw call for all of them. `aP` is where it stands and which way it looks, `aQ` how wide and high it is and how it tilts, `aI` how
 *  far the bolt has it, how wide its eyes are open, how pale it is and how bright; `aR` is a number of its own */
function murkMaterial(m: Model): N {
  const mat: N = new THREE.MeshStandardNodeMaterial(),
    P: N = attribute('aP', 'vec4'),
    q: N = attribute('aQ', 'vec4'),
    a: N = attribute('aI', 'vec4'),
    ph: N = attribute('aR', 'float').mul(6.283),
    g: N = positionGeometry,
    s: N = sign(g.x),
    fear: N = a.x,
    awake: N = a.z.oneMinus(),
    // ---- its arms go up when the bolt has it
    arm: N = smoothstep(0.42, 0.56, abs(g.x)).mul(smoothstep(-0.52, -0.46, g.y)).mul(smoothstep(0.12, 0.0, g.y)),
    w: N = arm.mul(fear.mul(2.3).add(sin(time.mul(3).add(ph)).mul(0.14).mul(awake))),
    dx: N = abs(g.x).sub(0.44),
    dy: N = g.y.add(0.1),
    ax: N = dx.mul(cos(w)).sub(dy.mul(sin(w))).add(0.44).mul(s),
    ay: N = dx.mul(sin(w)).add(dy.mul(cos(w))).sub(0.1),
    // ---- its eyes grow
    ec: N = vec3(s.mul(0.12), 0.2, 0.28),
    ed: N = smoothstep(0.15, 0.1, length(g.sub(ec))),
    big: N = g.sub(ec).mul(ed).mul(fear.mul(0.35).add(0.5).mul(awake)),
    h: N = ay.add(0.9).div(1.8).toVar(),
    // ---- it breathes, leans, and the tip of it curls after
    sway: N = sin(time.mul(1.9).add(ph)).mul(0.1).mul(awake.mul(0.8).add(0.2)),
    tip: N = max(h.sub(0.6), 0),
    curl: N = sin(time.mul(2.6).add(ph.mul(2.7))).mul(0.7).add(sin(ph.mul(5)).mul(0.5)).mul(tip.mul(tip)).mul(2.2).mul(fear.oneMinus()),
    puff: N = sin(time.mul(2.3).add(ph)).mul(0.035).mul(smoothstep(0.75, 0.3, h)).add(1),
    shake: N = sin(time.mul(67).add(ph.mul(3))).mul(0.045).mul(fear).mul(h),
    l0: N = vec3(ax.mul(puff).add(sway.mul(h).mul(h)).add(curl).add(shake), h.mul(1.8).mul(fear.mul(0.08).add(1)), g.z.mul(puff).add(curl.mul(0.4))).add(big).mul(MURK),
    l1: N = l0.mul(vec3(q.x, q.y, q.x)),
    // tilted, then turned
    yz: N = vec2(l1.y.mul(cos(q.z)).sub(l1.z.mul(sin(q.z))), l1.y.mul(sin(q.z)).add(l1.z.mul(cos(q.z)))),
    l2: N = vec3(l1.x.mul(cos(q.w)).sub(yz.x.mul(sin(q.w))), l1.x.mul(sin(q.w)).add(yz.x.mul(cos(q.w))), yz.y),
    c: N = cos(P.w),
    n: N = sin(P.w),
    round = (v: N): N => vec3(v.x.mul(c).add(v.z.mul(n)), v.y, v.z.mul(c).sub(v.x.mul(n)));
  mat.positionNode = round(l2).add(P.xyz);
  mat.normalNode = transformNormalToView(varying(round(normalGeometry.mul(vec3(1, float(1).mul(q.x).div(q.y), 1))))).normalize();
  const v: N = varying(a),
    rnd: N = varying(ph),
    fr: N = v.x,
    // ---- eyes: drawn on the sculpted balls
    ex: N = abs(g.x).sub(0.12).div(0.105),
    ey: N = g.y.sub(0.2).div(0.105),
    on: N = smoothstep(1.02, 0.92, length(vec2(ex, ey))).mul(smoothstep(0.21, 0.24, g.z)),
    look: N = vec2(sin(time.mul(0.6).add(rnd)).mul(0.3).mul(sign(g.x)).sub(0.12), sin(time.mul(0.43).add(rnd.mul(3))).mul(0.16).add(fr.mul(0.3))),
    pupil: N = smoothstep(fr.mul(-0.16).add(0.42), fr.mul(-0.16).add(0.34), length(vec2(ex, ey).sub(look))).mul(step(v.y, 1.9)),
    // lids: shut now and then, one after the other
    blink: N = smoothstep(0.985, 0.995, sin(time.mul(1.3).add(rnd.mul(9)))),
    top: N = mix(-1.1, 1.15, v.y.clamp(0, 1).mul(blink.oneMinus())),
    lid: N = smoothstep(top.sub(0.06), top.add(0.06), ey),
    line: N = smoothstep(0.17, 0.09, abs(ey.add(0.35).add(ex.mul(ex).mul(0.4)))).mul(smoothstep(0.35, 0.1, v.y)),
    ball: N = mix(vec3(0.8, 0.85, 0.94), vec3(0.004), pupil),
    raw: N = paint(m),
    grain: N = smoothstep(0.35, 0.7, mx_noise_float(g.mul(30))),
    skin: N = mix(raw.mul(vec3(0.24, 0.26, 0.34)), vec3(0.4, 0.44, 0.5).mul(raw.r.mul(5).add(0.75).min(1.25)), v.z).add(grain.mul(0.03)),
    edge: N = edgeOf(2.3),
    eye: N = on.mul(lid.oneMinus());
  mat.colorNode = mix(mix(skin, ball, eye), vec3(0.03), on.mul(line).mul(lid));
  mat.roughnessNode = mix(0.6, 0.15, eye);
  mat.emissiveNode = edge
    .mul(mix(vec3(0.15, 0.2, 0.29).mul(U.sky.mul(1.5).add(1)), U.hot.mul(0.8), fr))
    .mul(U.day.mul(-0.7).add(1))
    // a hair of cold light all round, so that black never stands on black
    .add(edgeOf(6).mul(vec3(0.3, 0.4, 0.54)).mul(fr.mul(0.6).oneMinus()).mul(U.day.oneMinus()))
    .add(vec3(0.05, 0.055, 0.065).mul(v.z))
    .mul(eye.oneMinus())
    .add(U.hot.mul(fr.mul(0.07).add(v.w.mul(0.6))).mul(eye.oneMinus()))
    .add(ball.mul(eye).mul(mix(vec3(1.05), U.hot.mul(0.5).add(0.6), fr)));
  return mat;
}
/** the brute wears the same black, over bones of its own */
function bruteMaterial(m: Model): N {
  const mat: N = new THREE.MeshStandardNodeMaterial({ roughness: 0.55 }),
    a: N = uniform(new THREE.Vector4()).onObjectUpdate(({ object }: N) => object.userData.a),
    raw: N = paint(m).toVar(),
    g: N = positionGeometry,
    // its eyes were painted, and lie deep
    eye: N = smoothstep(0.075, 0.05, length(vec2(abs(g.x).sub(0.125), g.y.sub(0.455).mul(2.2)))).mul(smoothstep(0.28, 0.3, g.z)),
    vein: N = veins(5);
  mat.colorNode = raw.mul(vec3(0.3, 0.32, 0.4)).add(smoothstep(0.35, 0.7, mx_noise_float(g.mul(26))).mul(0.02));
  mat.emissiveNode = edgeOf(2.2)
    .mul(mix(vec3(0.075, 0.1, 0.15).mul(U.sky.mul(2).add(1)), U.hot.mul(0.8), a.x))
    .add(edgeOf(6).mul(vec3(0.24, 0.32, 0.44)).mul(U.day.oneMinus()))
    .add(U.hot.mul(vein).mul(a.x).mul(0.8))
    .add(mix(vec3(0.95, 0.97, 1), U.hot.mul(1.3), a.x).mul(eye).mul(a.y));
  return mat;
}
const BRUTES = 12;
export class Crowd {
  black: THREE.Material;
  private murk: THREE.Mesh;
  private at: Record<'aP' | 'aQ' | 'aI' | 'aR', THREE.InstancedBufferAttribute>;
  private brutes: { r: Rig; a: THREE.Vector4 }[] = [];
  private cub: { r: Rig; lit: Lit };
  private bones: THREE.InstancedMesh;
  private lamp: THREE.Mesh;
  private look = new Map<number, number>();
  private M = new THREE.Matrix4();
  private Q = new THREE.Quaternion();
  private Q2 = new THREE.Quaternion();
  private P = new THREE.Vector3();
  private Sc = new THREE.Vector3();
  private Y = new THREE.Vector3(0, 1, 0);
  private X = new THREE.Vector3(1, 0, 0);
  private Z = new THREE.Vector3(0, 0, 1);
  constructor(S: THREE.Scene) {
    const bone = join([
        [ball(0.27, 12), mat(0, 0.98, 0.1, 1, 0.92, 0.9)],
        bar([0, 0.7, 0], [0, 0.22, 0], 0.045),
        ...[0.6, 0.48, 0.37].map((y, i) => [new THREE.TorusGeometry(0.24 - i * 0.03, 0.035, 5, 12), mat(0, y, 0.02, 1, 1, 0.8, PI / 2)] as [THREE.BufferGeometry, THREE.Matrix4]),
        ...[-1, 1].flatMap((s) => [
          bar([s * 0.05, 0.62, 0], [s * 0.44, 0.72, 0.05], 0.04),
          bar([s * 0.44, 0.72, 0.05], [s * 0.62, 0.98, 0.08], 0.035),
          bar([s * 0.04, 0.24, 0], [s * 0.22, 0.02, 0.05], 0.04),
          bar([s * 0.16, 1.18, 0.05], [s * 0.36, 1.52, 0], 0.05, 0.02),
        ]),
      ]),
      inst = (g: THREE.BufferGeometry, m: THREE.Material, n: number, cast = false) => {
        const q = new THREE.InstancedMesh(g, m, n);
        q.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        q.frustumCulled = false;
        q.castShadow = cast;
        q.count = 0;
        S.add(q);
        return q;
      };
    this.black = new THREE.MeshStandardNodeMaterial({ color: '#0a0b0d', roughness: 0.6 });
    const mm = model('murk')!,
      geo = new THREE.InstancedBufferGeometry(),
      one = (n: number) => {
        const q = new THREE.InstancedBufferAttribute(new Float32Array(CAP * n), n);
        q.setUsage(THREE.DynamicDrawUsage);
        return q;
      };
    geo.index = mm.geo.index;
    for (const k of ['position', 'normal', 'uv']) geo.setAttribute(k, mm.geo.attributes[k]);
    this.at = { aP: one(4), aQ: one(4), aI: one(4), aR: one(1) };
    for (const [k, v] of Object.entries(this.at)) geo.setAttribute(k, v);
    geo.instanceCount = 0;
    this.murk = new THREE.Mesh(geo, murkMaterial(mm));
    this.murk.castShadow = true;
    this.murk.frustumCulled = false;
    S.add(this.murk);
    const bmodel = model('brute')!,
      skin = bruteMaterial(bmodel),
      K = 2.05;
    for (let i = 0; i < BRUTES; i++) {
      const r = new Rig(rowsOf(bmodel, K, 0.88)),
        v = new THREE.Vector4();
      skinned(bmodel, r, skin, scaled(K, 0.88)).userData.a = v;
      r.root.visible = false;
      S.add(r.root);
      this.brutes.push({ r, a: v });
    }
    // the calf: a large head, and horns that have only begun
    const em = model('elk')!,
      calf = new Rig(rowsOf(em, 2.7)),
      lit = boneLight();
    skinned(em, calf, stone(em, lit.node, uniform(0)), scaled(2.7));
    calf.root.visible = false;
    S.add(calf.root);
    this.cub = { r: calf, lit };
    const bm: N = new THREE.MeshBasicNodeMaterial({ depthTest: false, transparent: true, fog: false });
    bm.colorNode = U.hot.mul(0.98).add(0.12);
    this.bones = inst(bone, bm, 90);
    this.bones.renderOrder = 6;
    const lm: N = new THREE.MeshBasicNodeMaterial();
    lm.colorNode = vec3(0.95);
    this.lamp = new THREE.Mesh(ball(0.75, 16), lm);
    this.lamp.visible = false;
    // the lamp of a mast has a body: a foot, a hat, four bars, a hoop round its middle and a ring to hang it by
    const cage = new THREE.Mesh(
      join([
        [new THREE.CylinderGeometry(0.5, 0.66, 0.24, 12), mat(0, -0.78, 0)],
        [new THREE.CylinderGeometry(0.16, 0.62, 0.34, 12), mat(0, 0.84, 0)],
        [new THREE.TorusGeometry(0.2, 0.05, 6, 14), mat(0, 1.16, 0)],
        [new THREE.TorusGeometry(0.8, 0.055, 6, 24), mat(0, 0, 0, 1, 1, 1, PI / 2)],
        ...[0, 1].map((i): [THREE.BufferGeometry, THREE.Matrix4] => [new THREE.TorusGeometry(0.8, 0.05, 6, 24), mat(0, 0, 0, 1, 1, 1, 0, (i * PI) / 2)]),
      ]),
      woodMaterial(),
    );
    cage.castShadow = true;
    this.lamp.add(cage);
    S.add(this.lamp);
  }
  draw(g: Game, dt: number, now: number, B: Bolts, inPath: Set<number>) {
    const s2 = Math.floor(now * 22),
      A = this.at;
    let nb = 0,
      n = 0,
      nbr = 0,
      calf = false,
      lamp = false;
    for (const f of g.foes) {
      const k = f.kind === 'murk' ? 0 : f.kind === 'brute' || f.kind === 'thief' ? 1 : f.kind === 'cub' ? 2 : 3,
        size = [1.3, 2.3, 2.1, 1.25][k];
      if ((f.st === 'rise' && f.t < 0) || (k === 1 ? nbr >= BRUTES : k !== 2 && n >= CAP)) continue;
      const lit = inPath.has(f.id),
        struck = f.st === 'struck' && f.t >= 0,
        was = this.look.get(f.id) ?? 0,
        ln = was + ((lit ? 1 : 0) - was) * (1 - Math.exp(-24 * dt));
      this.look.set(f.id, ln);
      const up = f.st === 'rise' ? clamp(f.t / 0.4, 0, 1) : 1,
        rise = up < 1 ? 1 - Math.pow(1 - up, 3) : 1,
        w = f.st === 'crouch' ? clamp(f.t / 0.25, 0, 1) : 0,
        jump = f.st === 'leap' ? Math.sin(clamp(f.t / 0.3, 0, 1) * PI) * 2.6 : 0,
        // the thief's first fright: he shrinks, looks up at the light, and jumps back from it
        fear = f.kind === 'thief' && f.shy > 0 ? f.shy / FRIGHT : 0,
        start = fear && fear < 0.55 ? Math.abs(Math.sin(fear * 5.8 * PI)) * 1.5 : 0,
        // on a stone that tips they slide, leaning back, and do not hop
        skid = tips(g) && !g.p.lit ? clamp(Math.hypot(f.vx, f.vz) / 4 - 0.3, 0, 1) : 0,
        still = f.held || (!!g.sail && g.sail.sea !== 'town') || skid > 0.1 || f.st === 'struck' || w > 0,
        hop = still ? 0 : Math.abs(Math.sin(f.walk * 2.2 + f.seed * 6)) * 0.34,
        // held: stretched up on its toes; crouching: low and wide, shaking
        sy = 1 + (f.held ? 0.16 : 0) - w * 0.38 + jump * 0.1 - (fear > 0.55 ? 0.28 : 0),
        sx = 1 - (f.held ? 0.06 : 0) + w * 0.26,
        j = struck ? 0.09 : fear > 0.55 ? 0.05 : f.held ? 0.025 : w ? 0.05 : 0,
        fat = f.fat,
        // on the water: up to the chest in it, and in a trough only the tips of the ears look out
        afloat = g.sail && f.st !== 'leap' ? (g.sail.sea === 'town' ? f.y - 0.8 : ((a) => (f.y - 1.7 - f.up * 1.2 + roller(f.x, f.z, U.way.value, now) * 0.9) * (1 - a) + WALKWAY * a)(aboard(f.x, f.z))) : 0,
        fl = f.fly > 0 ? Math.sin((1 - f.fly / 0.7) * PI) * 2.4 : 0;
      const yaw = PI / 2 - f.face,
        tx = f.fly > 0 ? now * 13 : skid > 0.1 && up >= 1 ? -0.45 * skid : 0,
        tz = still || f.fly > 0 ? 0 : Math.sin(f.walk * 2.2 + f.seed * 6) * 0.16,
        S = size,
        br = k === 3 ? Math.sin(now * 2.2 + f.seed * 6) * 0.05 : 0,
        wx = S * sx * (1 + br + fat * 0.45),
        wy = S * sy * (1 - br + fat * 0.3) * (up < 1 ? 1 + 0.4 * Math.sin(up * PI) : 1);
      this.P.set(f.x + hash(s2 + f.id) * j, (rise - 1) * 2 * S + hop * S + jump + start + fl + afloat + (k === 2 && f.y < 0 ? f.y : 0), f.z + hash(s2 + f.id * 3) * j);
      if (k === 0 || k === 3) {
        // a sleeper is the same body, sunk down, broad, pale, its eyes shut
        const nap = k === 3 ? 1 : 0;
        (A.aP.array as Float32Array).set([this.P.x, this.P.y - nap * 0.25, this.P.z, yaw], n * 4);
        (A.aQ.array as Float32Array).set([wx * (nap ? 1.35 : 1.08), wy * (nap ? 0.78 : 1.02), tx, tz], n * 4);
        (A.aI.array as Float32Array).set([struck ? 1 : ln, struck ? 2 : nap ? 0 : w ? 1 : 0.86, nap, nap * fat * 0.7], n * 4);
        (A.aR.array as Float32Array)[n++] = (f.seed * 7.13 + f.id * 0.618) % 1;
      } else if (k === 1) this.brute(this.brutes[nbr++], f, yaw, tx, tz, wx / S, wy / S, { ln: struck ? 1 : ln, w, up, jump, fear, still, struck }, now);
      else {
        calf = true;
        this.calf(f, yaw, wy / S, struck ? 1 : ln, still, w, now, dt);
      }
      if (struck && k < 2 && nb < 90) {
        this.Q.setFromAxisAngle(this.Y, yaw);
        this.M.compose(this.P, this.Q, this.Sc.set(wx, wy, wx).multiplyScalar(1.04));
        this.bones.setMatrixAt(nb++, this.M);
        B.disc(f.x, f.z, 1.7 * S, 0.2, 1);
      }
      if (f.kind === 'thief') {
        // the lamp he has carried off
        this.lamp.visible = true;
        this.lamp.position.set(this.P.x, this.P.y + 2.15 * S * sy, this.P.z);
        lamp = true;
      }
    }
    this.lamp.visible = lamp;
    (this.murk.geometry as THREE.InstancedBufferGeometry).instanceCount = n;
    this.murk.visible = n > 0;
    for (const q of Object.values(A)) q.needsUpdate = true;
    this.brutes.forEach((b, i) => (b.r.root.visible = i < nbr));
    this.cub.r.root.visible = calf;
    this.bones.count = nb;
    this.bones.visible = nb > 0;
    this.bones.instanceMatrix.needsUpdate = true;
    if (this.look.size > 400) this.look.clear();
  }
  /** walks from one fist to the other, lifts both before it comes down, and the thief carries his lamp over his head */
  private brute(b: { r: Rig; a: THREE.Vector4 }, f: Ent, yaw: number, tx: number, tz: number, sx: number, sy: number, o: { ln: number; w: number; up: number; jump: number; fear: number; still: boolean; struck: boolean }, now: number) {
    const j = b.r.j,
      R = b.r.root,
      go = o.still ? 0 : Math.sin(f.walk * 2.2 + f.seed * 6),
      thief = f.kind === 'thief' ? 1 : 0,
      high = Math.max(thief, smooth(o.w * 1.2), o.jump > 0 ? 1 : 0);
    R.position.copy(this.P);
    R.rotation.set(tx, yaw, tz * 0.6, 'YXZ');
    R.scale.set(sx, sy, sx);
    b.a.set(o.ln, o.struck ? 2 : 1, 0, 0);
    j.hips.rotation.set(0, go * 0.22, go * 0.06);
    j.spine.rotation.set(0.1 + o.w * 0.35 - o.ln * 0.2, -go * 0.35, Math.sin(now * 1.3 + f.seed * 9) * 0.03);
    j.head.rotation.set(-0.05 - o.w * 0.3 + (o.fear > 0 ? -0.5 : 0), Math.sin(now * 0.8 + f.seed * 5) * 0.2, o.struck ? Math.sin(now * 60) * 0.12 : 0);
    for (const S of ['L', 'R']) {
      const s = S === 'L' ? 1 : -1;
      j[`upper${S}`].rotation.set(-2.5 * high + go * s * 0.6 * (1 - high) - 0.1, 0, s * (o.struck ? 0.9 : high * -0.12));
      j[`fore${S}`].rotation.set(-0.3 * (1 - high) - 0.4 * high, 0, 0);
      j[`thigh${S}`].rotation.set(-go * s * 0.6 - o.w * 0.5, 0, 0);
      j[`foot${S}`].rotation.set(Math.max(0, go * s) * 0.5 + o.w * 0.4, 0, 0);
    }
    R.updateMatrixWorld(true);
  }
  /** the small one: it trots, paws before it throws, and shakes its head when it is hit */
  private calf(f: Ent, yaw: number, sy: number, ln: number, still: boolean, w: number, now: number, dt: number) {
    const { r, lit } = this.cub,
      j = r.j,
      step = f.walk * 2.4,
      go = still ? 0 : 1;
    r.root.position.copy(this.P);
    r.root.rotation.set(0, yaw, 0);
    r.root.scale.set(1, sy, 1);
    j.head.scale.setScalar(1.45);
    for (const S of ['L', 'R']) j[`antler1${S}`].scale.setScalar(0.42);
    j.hips.rotation.set(Math.sin(step * 2) * 0.05 * go, 0, 0);
    j.neck1.rotation.set(-0.25 + w * 0.6 + Math.sin(now * 1.7) * 0.05, 0, 0);
    j.head.rotation.set(0.15 + w * 0.3, Math.sin(now * 0.9) * 0.2, ln > 0.5 ? Math.sin(now * 40) * 0.1 : 0);
    j.tail.rotation.set(0, 0, Math.sin(now * 9) * 0.5);
    for (const [i, k] of ['foreL', 'hindR', 'foreR', 'hindL'].entries()) {
      const a = step + (i > 1 ? PI : 0),
        S = k.slice(-1),
        n = k.slice(0, -1),
        paw = still && k === 'foreR' ? Math.max(0, Math.sin(now * 7)) * 0.8 : 0;
      j[`${n}1${S}`].rotation.set(Math.sin(a) * 0.55 * go - paw, 0, 0);
      j[`${n}2${S}`].rotation.set(Math.max(0, Math.cos(a)) * 0.9 * go + paw * 1.3, 0, 0);
    }
    lit.v.forEach((v, i) => (lit.v[i] = v + (ln - v) * (1 - Math.exp(-14 * dt))));
    r.root.updateMatrixWorld(true);
  }
  warm() {
    this.lamp.visible = true;
    this.lamp.position.y = -40;
    this.M.makeScale(0.001, 0.001, 0.001).setPosition(0, -30, 0);
    (this.murk.geometry as THREE.InstancedBufferGeometry).instanceCount = Math.max(1, (this.murk.geometry as THREE.InstancedBufferGeometry).instanceCount);
    this.murk.visible = true;
    for (const r of [this.brutes[0].r, this.cub.r])
      if (!r.root.visible) {
        r.root.visible = true;
        r.root.position.y = -60;
        r.root.updateMatrixWorld(true);
      }
    for (const m of [this.bones]) {
      m.setMatrixAt(0, this.M);
      m.count = 1;
      m.visible = true;
      m.instanceMatrix.needsUpdate = true;
    }
  }
}
