// Lend Me Your Thunder: Dora, Enzo and the people of the islands. One sculpted skin each over joints of their own, a tail that is a skin
// too, and a face whose lids and mouth are drawn on it. A pose turns joints and never touches a shape.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { edgeOf, model, other, paint, rowsOf, scaled, skinned, type Model } from './thunder-model.js';
import { Rig, type Row } from './thunder-rig.js';
import { U } from './thunder-land.js';
/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
const { uniform, positionLocal, normalLocal, frontFacing, transformNormalToView, varying, attribute, uv, sin, time, normalize, positionGeometry, float, vec2, vec3, mix, smoothstep, length, select, abs, max, min, pow, dot, mx_noise_float, normalGeometry } = TSL as N,
  PI = Math.PI,
  ek = (k: number, dt: number) => 1 - Math.exp(-k * dt),
  clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)),
  smooth = (u: number) => {
    u = clamp(u, 0, 1);
    return u * u * (3 - 2 * u);
  };
export type Act = 'idle' | 'raise' | 'hold' | 'strain' | 'throw' | 'dash' | 'hurt' | 'down' | 'splash' | 'ride' | 'cheer' | 'gaze' | 'wave';
export interface Mind {
  act: Act;
  /** seconds in it */ t: number;
  foot: number;
  /** springs: squash and ears */ sq: number;
  sqv: number;
  ear: number;
  earv: number;
  up: number;
  lean: number;
  /** the cape, thrown up behind her */ cape: number;
  capev: number;
  /** lids, mouth, brows: 0 open and still */ shut: number;
  open: number;
  brow: number;
  blink: number;
}
export const mind = (): Mind => ({ act: 'idle', t: 0, foot: 0, sq: 0, sqv: 0, ear: 0, earv: 0, up: 0, lean: 0, cape: 0, capev: 0, shut: 0, open: 0, brow: 0, blink: 2 });
export const spring = (v: number, vel: number, to: number, w: number, z: number, dt: number): [number, number] => {
  const n = Math.max(1, Math.ceil(dt / 0.008)),
    d = dt / n;
  for (let i = 0; i < n; i++) {
    vel += ((to - v) * w * w - 2 * z * w * vel) * d;
    v += vel * d;
  }
  return [v, vel];
};
export interface Do {
  act: Act;
  /** speed over the ground */ v: number;
  /** 0 to 1: how much of a storm she holds */ charge: number;
  /** 0 to 1: how close it is to breaking loose */ strain: number;
  now: number;
  dt: number;
}
/** a body: its joints, and what its face can do */
export interface Body {
  rig: Rig;
  /** a little light of its own, so that nobody is lost in the dark */ own: { value: number };
  shut: { value: number };
  open: { value: number };
  /** how much wind is in the cape that flies */ blow?: { value: number };
  /** the bright edge: how wide, and what draws it */ wide: { value: number };
  /** and how clear */ seen: { value: number };
  /** 0 as it was sculpted, a fighter; 1 amazed, with the brows up */ awe: { value: number };
  /** turns an arm that hangs straight down into the arm as it was sculpted, half out to the side */ fix: Record<string, THREE.Quaternion>;
}
const E = new THREE.Euler(0, 0, 0, 'YXZ'),
  Q = new THREE.Quaternion();
/** an arm: swung forward by -x, out to the side by z, bent at the elbow by -e. Counted from an arm that hangs down */
function arm(b: Body, S: string, x: number, z: number, e: number, y = 0) {
  const f = b.fix[S];
  b.rig.j[`shoulder${S}`].quaternion.setFromEuler(E.set(x, y, z)).multiply(f);
  // the elbow is a hinge across the hanging arm, whatever way that was sculpted
  b.rig.j[`elbow${S}`].quaternion.copy(f).invert().multiply(Q.setFromEuler(E.set(e, 0, 0))).multiply(f);
  b.rig.j[`hand${S}`].rotation.set(0, 0, 0);
}
/** what a face does: lids (-0.3 wide to 1 shut), mouth, brows (+ angry, - afraid) */
const FACE: Record<Act, [number, number, number]> = {
  idle: [0, 0, 0],
  raise: [0.12, 0.2, 0.5],
  hold: [0.22, 0.45, 0.9],
  strain: [0.62, 0.75, 1],
  throw: [0.1, 1, 0.9],
  dash: [0.35, 0.2, 0.6],
  hurt: [-0.25, 0.9, -1],
  down: [1, 0.25, -0.7],
  splash: [-0.2, 0.8, -0.9],
  ride: [0, 0.8, 0.2],
  cheer: [1, 0.9, -0.3],
  gaze: [-0.12, 0.35, -0.5],
  wave: [0.05, 0.6, -0.2],
};
/** every joint of one of them, for this frame. Says how far the whole of it is lifted, tipped over and turned, and how squashed it is */
export function pose(b: Body, m: Mind, d: Do) {
  const { dt, now, act } = d,
    j = b.rig.j;
  if (m.act !== act) {
    m.act = act;
    m.t = 0;
    if (act === 'raise') m.sqv -= 7;
    if (act === 'throw') ((m.sqv += 9), (m.earv += 14), (m.capev += 16));
    if (act === 'dash') ((m.sqv -= 9), (m.capev += 12));
    if (act === 'hurt') ((m.sqv += 20), (m.earv -= 12), (m.capev += 14));
    if (act === 'cheer') m.sqv -= 8;
  }
  m.t += dt;
  const t = m.t,
    run = d.v > 1 && !['dash', 'hurt', 'down', 'splash', 'ride'].includes(act) ? 1 : 0,
    hold = act === 'raise' || act === 'hold' || act === 'strain';
  m.foot += run * dt * 16;
  [m.sq, m.sqv] = spring(m.sq, m.sqv, 0, 24, 0.32, dt);
  [m.ear, m.earv] = spring(m.ear, m.earv, hold ? -0.25 : run ? 0.6 : act === 'down' ? 1.2 : 0.05, 14, 0.25, dt);
  [m.cape, m.capev] = spring(m.cape, m.capev, act === 'down' ? 0.1 : run ? 0.55 : act === 'ride' ? 0.9 : hold ? 0.3 + 0.2 * d.charge : 0.06, 10, 0.3, dt);
  m.up += ((hold ? 1 : 0) - m.up) * ek(hold ? 30 : 14, dt);
  m.lean += ((run ? (hold ? 0.06 : 0.3) : act === 'ride' ? 0.4 : hold ? -0.1 : 0) - m.lean) * ek(16, dt);
  const s1 = Math.sin(m.foot),
    shiver = hold ? Math.sin(now * 61) * (0.012 + 0.03 * d.charge + 0.08 * d.strain) : 0,
    breathe = Math.sin(now * 2.1) * (1 - run) * 0.02;
  let lift = Math.abs(s1) * 0.2 * run,
    tip = 0,
    turn = 0,
    bend = m.lean,
    back = 0;
  if (act === 'throw') {
    // from over her head to flat out in front, and the kick of it pushes her back
    bend += 0.42 * smooth(t / 0.09) - 0.36 * smooth((t - 0.1) / 0.22);
    back = 0.35 * smooth((t - 0.06) / 0.1) * (1 - smooth((t - 0.3) / 0.3));
    lift += Math.sin(clamp(t / 0.24, 0, 1) * PI) * 0.35;
  }
  if (act === 'dash') ((tip = smooth(t / 0.19) * PI * 2), (lift = 0.35 + Math.sin(clamp(t / 0.19, 0, 1) * PI) * 0.4));
  if (act === 'hurt') ((tip = -smooth(t / 0.3) * PI * 2), (lift = Math.sin(clamp(t / 0.32, 0, 1) * PI) * 1.5));
  if (act === 'down') ((tip = -1.25 * smooth(t / 0.4)), (lift = Math.sin(clamp(t / 0.4, 0, 1) * PI) * 1.2 + 0.1));
  if (act === 'splash') lift = -1.6 + 1.9 * smooth(t / 0.3);
  if (act === 'cheer') ((lift = Math.abs(Math.sin(t * 7)) * 1.1), (turn = Math.sin(t * 3.5) * 0.7));
  if (act === 'ride') ((lift = 0.55 + Math.sin(now * 30) * 0.08), (turn = 1.1));
  j.hips.rotation.set(bend * 0.2, 0, s1 * 0.09 * run + shiver);
  j.spine.rotation.set(bend * 0.75 + breathe, act === 'throw' ? -0.35 * smooth(t / 0.09) * (1 - smooth((t - 0.16) / 0.2)) : run * s1 * 0.12, -s1 * 0.06 * run + shiver);
  j.head.rotation.set(-m.lean * 0.7 - m.up * 0.28 - breathe * 2 + (act === 'gaze' ? -0.4 : 0) + (act === 'down' ? 0.35 : 0), act === 'idle' && !run ? Math.sin(now * 0.7) * 0.22 : -run * s1 * 0.1, run * s1 * -0.07 + (act === 'cheer' ? Math.sin(t * 14) * 0.12 : act === 'wave' ? 0.14 : 0));
  // the painted cape goes with the chest; the one that flies is a cloth of its own
  if (b.blow) b.blow.value = clamp(m.cape, 0, 1.4);
  for (const S of ['L', 'R']) {
    const i = S === 'R' ? 1 : 0,
      s = i ? 1 : -1,
      sw = Math.sin(m.foot + (i ? 0 : PI)),
      q = m.foot + i * PI;
    // the rod is in the right hand, and both go up with it
    let x = i ? -0.5 + run * sw * 0.25 : run * sw * 0.9 - 0.12,
      z = s * (0.72 - breathe),
      e = i ? -0.55 : -0.15 - run * 0.5;
    x += (-2.85 - x) * m.up;
    z += (s * 0.36 - z) * m.up;
    e *= 1 - m.up;
    if (act === 'throw') ((x = -2.85 + 1.45 * smooth(t / 0.09)), (z = s * 0.4), (e = -0.1));
    if (act === 'cheer') ((x = -2.8 + Math.sin(t * 14 + i) * 0.3), (z = s * 0.6), (e = 0));
    if (act === 'hurt' || act === 'splash') ((x = -1.6 + Math.sin(now * 30 + i * 2)), (z = s * 1.3));
    if (act === 'ride') ((x = i ? -1.6 : -0.2), (z = s * 1.45), (e = -0.1));
    if (act === 'wave' && !i) ((x = -2.7), (z = -0.65 + Math.sin(now * 9) * 0.4));
    if (act === 'down') ((x = -0.3), (z = s * 1.2));
    if (act === 'gaze') ((x = -0.9), (z = s * 0.35), (e = -1.1));
    arm(b, S, x, z, e);
    j[`leg${S}`].rotation.set(run * -Math.cos(q) * 0.85 + (act === 'dash' || act === 'hurt' ? -1.1 : 0) + (act === 'ride' ? (i ? -0.6 : 0.6) : 0) - bend * 0.2, 0, s * (hold ? 0.28 : act === 'ride' ? 0.25 : 0));
    j[`foot${S}`].rotation.set(run * (Math.cos(q) < 0 ? 0.6 : -0.3 * Math.max(0, Math.sin(q))), 0, 0);
    j[`ear${S}`].rotation.set(-m.ear * 0.85 + (hold ? Math.sin(now * 47 + i) * 0.08 * d.charge : 0) + Math.max(0, Math.sin(now * 1.7 + i * 2.6) - 0.96) * 5 * (1 - run), 0, -s * (Math.abs(m.ear) * 0.25 + (act === 'down' || act === 'strain' ? 0.45 : 0)));
  }
  for (let i = 1; i < 5; i++) j[`tail${i}`].rotation.set((i > 1 ? 0.06 : -0.2) - run * (i > 1 ? 0.12 : 0.1) + (hold ? 0.16 : 0) + (act === 'down' ? -0.3 : 0), 0, Math.sin(now * (run ? 9 : 2.4) - i * 0.8) * (0.1 + run * 0.1));
  // ---- the face: it blinks, and the brows go with whatever happens
  const [shut, open, brow] = FACE[act],
    k = ek(22, dt);
  m.blink -= dt;
  if (m.blink < -0.13) m.blink = 1.4 + ((now * 7.3) % 1) * 3;
  m.shut += (shut - m.shut) * k;
  m.open += (open * (act === 'hold' ? 0.8 + 0.2 * Math.sin(now * 23) : 1) - m.open) * k;
  m.brow += (brow - m.brow) * k;
  b.shut.value = m.blink < 0 ? 1 : m.shut;
  b.open.value = m.open;
  for (const s of [-1, 1]) {
    const o = j[s < 0 ? 'browL' : 'browR'],
      r = b.rig.rows.find((w) => w[0] === o.name)!;
    o.position.set(r[2], r[3] - m.brow * 0.035 + (m.brow < 0 ? 0.02 : 0), r[4]);
    // angry: the inner end goes down
    o.rotation.z = s * m.brow * 0.34;
  }
  return { lift, tip, turn, back, tall: clamp(1 - m.sq * 0.3, 0.55, 1.5) * (1 + (hold ? 0.04 * d.charge : 0)) };
}
/** the one on her back: he holds on, points, hides his eyes, or stands up and shouts */
export function rider(b: Body, m: Mind, d: Do) {
  const p = pose(b, m, { ...d, v: 0 }),
    j = b.rig.j;
  for (const S of ['L', 'R']) {
    const s = S === 'R' ? 1 : -1;
    if (d.act === 'idle' || d.act === 'gaze') arm(b, S, -1.25, s * 0.25, -0.2);
    if (d.act === 'hold') s > 0 ? arm(b, S, -2.2 + Math.sin(d.now * 14) * 0.12, 0.3, 0) : arm(b, S, -1.25, -0.25, -0.2);
    // he cannot look
    if (d.act === 'strain') arm(b, S, -2.0, s * -0.25, -0.9);
    // he sits astride
    j[`leg${S}`].rotation.set(-0.75, s * -0.5, s * 0.5);
    j[`foot${S}`].rotation.set(0.3, 0, 0);
  }
  if (d.act === 'strain') b.shut.value = 1;
  // what goes past makes him sway
  j.spine.rotation.x += d.v > 1 ? 0.12 + Math.sin(d.now * 16) * 0.06 : 0;
  return p;
}

// ---------------------------------------------------------------- what they wear
export interface Coat {
  body: 'dora' | 'enzo';
  /** the fur is multiplied with this */ fur: string;
  /** what the cape or the scarf is dyed in; as it was painted without it */ cloth?: string;
  tail: string;
  lid: string;
  /** a bright edge round it that nothing covers, and, for Dora, a cape that flies */ hero?: boolean;
}
export const DORA: Coat = { body: 'dora', fur: '#ffffff', tail: '#f3e6d6', lid: '#eadccd', hero: true },
  ENZO: Coat = { body: 'enzo', fur: '#c9ccd6', tail: '#6e7078', lid: '#77787f', hero: true },
  /** the people of the islands */ FOLKS: Coat[] = [
    { body: 'dora', fur: '#e2b27a', cloth: '#6f7b84', tail: '#b98a55', lid: '#b98d60' },
    { body: 'enzo', fur: '#7d6a5c', cloth: '#8d8577', tail: '#4b3d34', lid: '#4c4038' },
  ];
/** the coral of the painted cape, as light */
const CORAL = [0.651, 0.065, 0.054],
  /** the mark the two of them leave where they are drawn, and what their edge leaves. Only the bit they share counts: a pass may be cleared
   *  to 0 or to 1. And they are two numbers, not one, because three (0.185) sets the number of a new pass only when it differs from the last
   *  one it set: with a single number it is 0 from the second frame on */ PAIR = 2,
  RING = 3;
/** the lids and the mouth: how the lip runs (middle, bend), half as wide, how deep it opens, and in front of what */
const LIP = { dora: [0.3035, 0.047, 0.098, 0.07, 0.3], enzo: [0.316, 0.03, 0.11, 0.066, 0.14] };
const lin = (c: string) => uniform(new THREE.Color(c));
function fur(m: Model, c: Coat, own: N, shut: N, open: N, awe: N) {
  const mat: N = new THREE.MeshStandardNodeMaterial({ roughness: 0.82 }),
    p: N = positionGeometry,
    raw: N = paint(m).toVar(),
    hi: N = max(raw.r, max(raw.g, raw.b)),
    lo: N = min(raw.r, min(raw.g, raw.b)),
    chroma: N = hi.sub(lo).div(max(hi, 0.001)),
    // the cape and the scarf are the only thing with so much colour in it, under the chin
    cloth: N = smoothstep(0.62, 0.8, chroma).mul(smoothstep(0.24, 0.2, p.y)),
    hue: N = lin(c.fur),
    lum: N = dot(raw, vec3(0.3, 0.59, 0.11)),
    pink: N = smoothstep(0.24, 0.4, chroma);
  let col: N = raw.mul(mix(hue, vec3(1), pink.mul(0.8)));
  // fine hair, along the body
  col = col.mul(mx_noise_float(p.mul(vec3(34, 11, 34))).mul(0.16).mul(cloth.oneMinus()).add(1));
  // the cape was painted pink where nobody looked: its lining is coral, a little darker
  if (c.body === 'dora') {
    const under: N = smoothstep(0.26, 0.2, p.y).mul(smoothstep(-0.62, -0.56, p.y)).mul(smoothstep(0.02, -0.08, p.z)).mul(smoothstep(0.1, 0.2, chroma)).mul(cloth.oneMinus()).mul(smoothstep(0.5, 0.44, abs(p.x)));
    col = mix(col, vec3(0.42, 0.035, 0.03), under);
    if (c.cloth) col = mix(col, (lin(c.cloth) as N).mul(0.5), under);
  }
  if (c.cloth) col = mix(col, (lin(c.cloth) as N).mul(lum.mul(2.6).add(0.2)), cloth);
  // under the cape that flies her back is fur: what was painted there as cloth lies flat on her hips
  if (c.hero && c.body === 'dora') {
    const back: N = smoothstep(-0.16, -0.22, p.y).mul(smoothstep(-0.68, -0.62, p.y)).mul(smoothstep(0.14, 0.02, p.z)).mul(smoothstep(0.1, 0.26, chroma));
    col = mix(col, vec3(0.6, 0.53, 0.45).mul(mx_noise_float(p.mul(vec3(34, 11, 34))).mul(0.16).add(1)), back);
  }
  // ---- lids
  const e = m.eyes,
    left: N = p.x.greaterThan(0),
    [ex, ey, ez, ew, eh, out] = e[0],
    s: N = select(left, float(1), float(-1)),
    wide: N = p.x.mul(s).sub(ex).mul(Math.cos(out)).sub(p.z.sub(ez).mul(Math.sin(out))),
    a: N = wide.div(ew),
    b: N = p.y.sub(ey).div(eh),
    on: N = smoothstep(1.06, 0.98, length(vec2(a, b))).mul(smoothstep(ez - 0.17, ez - 0.13, p.z)).mul(smoothstep(0.08, 0.2, normalGeometry.z.add(normalGeometry.x.mul(s).mul(0.7)))),
    top: N = float(1.25).sub(shut.mul(2.0)).sub(a.mul(a).mul(0.2)),
    lid: N = smoothstep(top.sub(0.06), top.add(0.06), b).mul(smoothstep(0.02, 0.08, shut)),
    line: N = smoothstep(0.2, 0.08, abs(b.sub(top))).mul(smoothstep(0.02, 0.1, shut));
  // the sculpted frown: a dark brow drawn down over the eye
  const brow: N = smoothstep(2.6, 2.2, length(vec2(a.mul(0.85), b.sub(0.5)))).mul(smoothstep(0.7, 0.78, length(vec2(a.add(0.25), b.add(0.06))))).mul(smoothstep(-0.1, 0.1, b)).mul(smoothstep(ez - 0.42, ez - 0.32, p.z)).mul(smoothstep(0.42, 0.24, lum));
  if (c.hero) {
    // it goes when there is something to be amazed at, and stands high over the eye instead
    const high: N = smoothstep(0.17, 0.08, abs(b.sub(2.0).add(a.mul(a).mul(0.32)))).mul(smoothstep(0.95, 0.75, abs(a))).mul(smoothstep(ez - 0.42, ez - 0.32, p.z));
    const bare: N = smoothstep(2.7, 2.2, length(vec2(a.mul(0.85), b.sub(0.5)))).mul(smoothstep(-0.25, 0.05, b)).mul(smoothstep(ez - 0.42, ez - 0.32, p.z)).mul(smoothstep(0.72, 0.5, lum));
    col = mix(col, lin(c.body === 'dora' ? '#f4e9dc' : c.lid), (c.body === 'dora' ? bare : brow).mul(awe));
    if (c.body === 'dora') {
      // and the eye, that was half hidden under it, is round and open, with the whole sky in it
      const q: N = vec2(a, b.sub(0.06)).div(1.16),
        r: N = length(q),
        front: N = smoothstep(ez - 0.2, ez - 0.15, p.z).mul(smoothstep(0.02, 0.12, normalGeometry.z.add(normalGeometry.x.mul(s).mul(0.7)))),
        i: N = length(q.sub(vec2(-0.14, 0.12))),
        ball: N = mix(vec3(0.86, 0.84, 0.82), vec3(0.62, 0.6, 0.62), smoothstep(0.3, 0.95, q.y)),
        iris: N = mix(vec3(0.62, 0.075, 0.07), vec3(0.24, 0.012, 0.018), smoothstep(-0.35, 0.45, q.y)),
        eye: N = mix(mix(mix(ball, iris, smoothstep(0.68, 0.64, i)), vec3(0.012, 0.006, 0.008), smoothstep(0.37, 0.33, i)), vec3(1, 1, 1), smoothstep(0.17, 0.13, length(q.sub(vec2(-0.36, 0.4)))).add(smoothstep(0.09, 0.06, length(q.sub(vec2(0.1, -0.14)))).mul(0.8)));
      col = mix(col, mix(eye, vec3(0.05, 0.02, 0.02), smoothstep(0.88, 0.95, r)), smoothstep(1.03, 0.98, r).mul(front).mul(awe));
    }
    col = mix(col, vec3(0.05, 0.03, 0.028), high.mul(awe));
  } else {
    // the people of the islands look on kindly: eyes brown as tea, and no brow drawn down over them
    const red: N = on.mul(brow.oneMinus()).mul(smoothstep(0.25, 0.5, chroma)).mul(smoothstep(0.02, 0.06, raw.r));
    col = mix(col, hue.mul(0.62), brow);
    col = mix(col, vec3(0.115, 0.048, 0.02).mul(raw.r.mul(1.4).add(0.35)), red);
  }
  col = mix(col, mix(lin(c.lid), vec3(0.03, 0.015, 0.014), line), on.mul(max(lid, line)));
  // ---- the mouth
  const [ly, bow, half, deep, zz] = LIP[c.body],
    x: N = p.x.div(half),
    xx: N = x.mul(x),
    dd: N = open.mul(deep).mul(pow(max(xx.oneMinus(), 0), 0.6)),
    d: N = xx.mul(bow).add(ly).sub(p.y),
    in1: N = smoothstep(-0.003, 0.003, d).mul(smoothstep(0.003, -0.003, d.sub(dd))).mul(smoothstep(0.004, 0.012, dd)).mul(smoothstep(zz, zz + 0.02, p.z)),
    tongue: N = smoothstep(0.45, 0.62, d.div(max(dd, 0.001)).sub(xx.mul(0.3))),
    teeth: N = smoothstep(0.26, 0.22, abs(x)).mul(smoothstep(0.02, 0.05, abs(x))).mul(smoothstep(0.022, 0.018, d));
  col = mix(col, mix(mix(vec3(0.05, 0.006, 0.012), vec3(0.55, 0.13, 0.15), tongue), vec3(0.85, 0.83, 0.78), teeth), in1);
  mat.colorNode = col;
  // a cold rim of light on fur that turns away; the warm of the day takes its place
  mat.emissiveNode = col.mul(own).add(edgeOf(2.6).mul(mix(vec3(0.12, 0.165, 0.25), vec3(0.2, 0.15, 0.08), U.day)));
  return mat as THREE.Material;
}
function plume(c: Coat, own: N) {
  const mat: N = new THREE.MeshStandardNodeMaterial({ roughness: 0.9 }),
    p: N = positionGeometry,
    col: N = (lin(c.tail) as N).mul(mx_noise_float(p.mul(vec3(9, 9, 16))).mul(0.3).add(1));
  mat.colorNode = col;
  mat.emissiveNode = col.mul(own).add(edgeOf(2.2).mul(mix(vec3(0.12, 0.165, 0.25), vec3(0.2, 0.15, 0.08), U.day)));
  return mat as THREE.Material;
}
/** how large the sculpted body is in the figure's space: feet on zero, 2.7 high with the ears */
const K = 1.5,
  TAIL = 0.56;
const NAMES: Record<string, string> = { upper: 'shoulder', fore: 'elbow', thigh: 'leg' };
const named = (n: string) => other(n).replace(/^(upper|fore|thigh)/, (w) => NAMES[w]);
export function chin(c: Coat): Body {
  const m = model(c.body)!,
    t = model('tail')!,
    hips = new THREE.Vector3(0, 0, 0),
    rows: Row[] = rowsOf(m, K).map(([a, b, x, y, z]) => [a.replace(/^(upper|fore|thigh)/, (w) => NAMES[w]), b.replace(/^(upper|fore|thigh)/, (w) => NAMES[w]), x, y, z]);
  const h = rows.find((r) => r[0] === 'hips')!;
  hips.set(h[2], h[3], h[4]);
  // the tail: one carved plume, turned to stand out behind and up
  const base = t.bones[0].at,
    seat = new THREE.Vector3(0, 0.5, h[4] - 0.42),
    to = new THREE.Matrix4().makeTranslation(seat.x, seat.y, seat.z).multiply(new THREE.Matrix4().makeRotationY(PI / 2)).multiply(new THREE.Matrix4().makeScale(TAIL, TAIL, TAIL)).multiply(new THREE.Matrix4().makeTranslation(-base.x, -base.y, -base.z));
  let from = hips,
    parent = 'hips';
  for (let i = 1; i < 5; i++) {
    const at = t.bones[i].at.clone().applyMatrix4(to);
    rows.push([`tail${i}`, parent, at.x - from.x, at.y - from.y, at.z - from.z]);
    from = at;
    parent = `tail${i}`;
  }
  const rig = new Rig(rows),
    own = uniform(0.2),
    awe = uniform(0),
    shut = uniform(0),
    open = uniform(0),
    fix: Record<string, THREE.Quaternion> = {},
    down = new THREE.Vector3(0, -1, 0);
  for (const S of ['L', 'R']) {
    const e = rows.find((r) => r[0] === `elbow${S}`)!;
    fix[S] = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(e[2], e[3], e[4]).normalize(), down);
  }
  const skins: THREE.Mesh[] = [skinned(m, rig, fur(m, c, own, shut, open, awe), scaled(K), named), skinned(t, rig, plume(c, own), to, (n) => (n === 'root' ? '' : n.replace('t', 'tail')))],
    wide = uniform(0.05),
    seen = uniform(0);
  let blow: { value: number } | undefined;
  if (c.hero && c.body === 'dora') {
    const q = cloak(own);
    blow = q.blow;
    q.mesh.position.copy(rig.base.spine).negate();
    rig.j.spine.add(q.mesh);
    skins.push(q.mesh);
  }
  if (c.hero)
    for (const q of skins) {
      mark(q.material as THREE.Material);
      const s = q as THREE.SkinnedMesh,
        ring = s.isSkinnedMesh ? new THREE.SkinnedMesh(q.geometry, rim(wide, seen)) : new THREE.Mesh(q.geometry, rim(wide, seen, (q.material as N).positionNode));
      if (s.isSkinnedMesh) (ring as THREE.SkinnedMesh).bind(s.skeleton, s.bindMatrix);
      ring.position.copy(q.position);
      ring.frustumCulled = false;
      ring.renderOrder = 6;
      q.parent!.add(ring);
    }
  return { rig, own, shut, open, fix, blow, wide, seen, awe };
}
/** whatever is drawn of the two, or would be if nothing stood before it, leaves its mark ... */
function mark(m: THREE.Material) {
  m.stencilWrite = true;
  m.stencilRef = PAIR;
  m.stencilFunc = THREE.AlwaysStencilFunc;
  m.stencilZPass = m.stencilZFail = THREE.ReplaceStencilOp;
}
/** ... and the same shape, a little larger, is drawn over everything, but not where that mark is: what is left is their edge */
function rim(wide: N, seen: N, at?: N) {
  const m: N = new THREE.MeshBasicNodeMaterial({ transparent: true, depthTest: false, depthWrite: false, fog: false, side: THREE.DoubleSide });
  m.positionNode = (at ?? positionLocal).add(normalize(normalLocal).mul(wide));
  m.colorNode = vec3(0.86, 0.95, 1);
  m.opacityNode = seen;
  m.stencilWrite = true;
  m.stencilRef = RING;
  m.stencilFuncMask = PAIR;
  m.stencilFunc = THREE.NotEqualStencilFunc;
  // once is enough where two of them lie over each other
  m.stencilZPass = THREE.ReplaceStencilOp;
  return m as THREE.Material;
}
/** how far the sculpted back stands out behind the middle of her, from under the collar down (a row), straight behind to the side (a column,
 *  20 degrees each). Measured on the sculpture; a cloth never falls inwards again */
const BACK = [
  [0.23, 0.25, 0.28, 0.325, 0.35],
  [0.24, 0.25, 0.28, 0.325, 0.35],
  [0.24, 0.25, 0.28, 0.325, 0.35],
  [0.24, 0.25, 0.28, 0.325, 0.35],
  [0.24, 0.25, 0.28, 0.33, 0.355],
  [0.25, 0.255, 0.285, 0.34, 0.365],
  [0.285, 0.285, 0.325, 0.385, 0.4],
  [0.32, 0.325, 0.36, 0.39, 0.41],
  [0.36, 0.37, 0.375, 0.395, 0.43],
  [0.4, 0.4, 0.39, 0.405, 0.435],
  [0.41, 0.41, 0.4, 0.415, 0.44],
];
/** the cape that flies: a cloth from under the collar over her back. `blow` is how much wind is in it */
function cloak(own: N) {
  const NU = 24,
    NV = BACK.length - 1,
    p: number[] = [],
    n: number[] = [],
    t: number[] = [],
    ix: number[] = [];
  for (let k = 0; k <= NV; k++)
    for (let i = 0; i <= NU; i++) {
      const u = (i / NU) * 2 - 1,
        v = k / NV,
        // wider at the hem than at the neck, and the corners of the hem are round
        a = (u * (66 + 24 * v) * PI) / 180,
        // and no hem hangs quite straight
        y = v * (1 - 0.16 * v * Math.pow(Math.abs(u), 4)) + v * v * v * (Math.sin(u * 5.2 + 0.8) * 0.035 + Math.sin(u * 11 + 2) * 0.018),
        c = Math.min(3.999, (Math.abs(a) * 180) / PI / 20),
        f = c - Math.floor(c),
        r = (BACK[k][Math.floor(c)] * (1 - f) + BACK[k][Math.floor(c) + 1] * f + 0.018 + 0.02 * v) * K;
      p.push(Math.sin(a) * r, (0.9 + 0.2 - y * 0.76) * K, -0.03 * K - Math.cos(a) * r);
      n.push(Math.sin(a), 0.12, -Math.cos(a));
      t.push(u, v);
      if (k < NV && i < NU) {
        const o = k * (NU + 1) + i;
        ix.push(o, o + 1, o + NU + 1, o + 1, o + NU + 2, o + NU + 1);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2));
  g.setIndex(ix);
  const m: N = new THREE.MeshStandardNodeMaterial({ roughness: 0.78, side: THREE.DoubleSide }),
    blow = uniform(0),
    u: N = uv().x,
    v: N = uv().y,
    w: N = blow.mul(9).add(2),
    out: N = attribute('normal', 'vec3'),
    // waves run down it, quicker and higher the more it blows
    wave: N = sin(time.mul(w).sub(v.mul(4.6)).add(u.mul(1.7))),
    small: N = sin(time.mul(w).mul(1.7).sub(v.mul(8)).sub(u.mul(4.2))),
    lift: N = v.mul(v).mul(blow).mul(0.62).add(wave.mul(0.7).add(small.mul(0.3)).mul(blow.mul(0.1).add(0.018)).mul(v)),
    // three soft folds, not all alike
    lie: N = u.mul(8.5).add(sin(u.mul(3).add(1)).mul(0.9)).add(wave.mul(0.4)),
    deep: N = smoothstep(0.02, 0.7, v),
    fold: N = sin(lie).mul(deep);
  m.positionNode = positionGeometry
    .mul(vec3(blow.mul(v).mul(0.16).add(1), 1, 1))
    .add(out.mul(lift.add(fold.mul(0.055))))
    .add(vec3(0, v.mul(v).mul(blow).mul(0.42), 0));
  const face: N = varying(normalize(out.add(vec3(sin(lie.add(1.57)).mul(deep).mul(-0.95).mul(out.z.negate()), blow.mul(v).mul(1.1).add(small.mul(blow).mul(0.3)), 0)))),
    side: N = select(frontFacing, float(1), float(-1)),
    col: N = mix(vec3(0.24, 0.017, 0.014), vec3(CORAL[0], CORAL[1], CORAL[2]), select(frontFacing, float(1), float(0))).mul(varying(fold).mul(U.day.mul(-0.02).add(0.28)).add(U.day.mul(-0.38).add(0.9))).mul(smoothstep(0.9, 0.925, v).mul(-0.28).add(1));
  m.normalNode = normalize(transformNormalToView(face)).mul(side);
  m.colorNode = col;
  m.emissiveNode = col.mul(own);
  const mesh = new THREE.Mesh(g, m as THREE.Material);
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  return { mesh, blow: blow as { value: number } };
}
