// Lend Me Your Thunder: what the islands are made of. Black sand that glitters, wet basalt, ice, foam, sea and sky; each of them by night,
// for the moment of a bolt, and by day. Numbers come in through U, and nothing here knows a rule.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
const {
  uniform, positionWorld, positionLocal, positionView, positionGeometry, positionViewDirection, normalView, normalWorldGeometry, cameraPosition, screenCoordinate, instanceIndex, attribute, varying, transformNormalToView,
  float, vec2, vec3, bool, mix, smoothstep, step, select, sin, cos, atan, abs, max, pow, dot, fract, floor, length, normalize, time, uv, hash, mx_noise_float, mx_fractal_noise_float,
} = TSL as N;
export const HOT = new THREE.Color('#d8ff00');
/** every number the shaders share */
export const U = {
  /** light in the sky, and where it fell */ sky: uniform(0),
  at: uniform(new THREE.Vector2()),
  day: uniform(0),
  /** the long dark: 1 on Eel Island */ dark: uniform(0),
  /** 1 with the gentle setting: bolts and rings lose their halo */ soft: uniform(0),
  land: uniform(0),
  her: uniform(new THREE.Vector2()),
  /** how far her own light reaches */ lamp: uniform(4),
  hot: uniform(HOT.clone()),
  /** where she is as the eye sees it, and how wide the hole is that is cut into whatever stands before her */ eye: uniform(new THREE.Vector3(0, 0, -20)),
  hole: uniform(0),
  /** how much sea has gone past the boat */ way: uniform(0),
  /** a light far behind the clouds: how bright, and which way */ sheet: uniform(0),
  sheetAt: uniform(0),
  /** how hard it rains */ rain: uniform(1),
  /** the sky is torn open ahead: only on the last boat */ rift: uniform(0),
  /** where the Storm went under, and how much of the first light comes up there */ sunk: uniform(new THREE.Vector2(0, -999)),
  first: uniform(0),
  /** the wave from there: how wide its ring is, how high, how deep, how clear */ wave: uniform(new THREE.Vector4(1, 0, 1, 0)),
};
/** she is never hidden: whatever this is made of has a hole in it where it stands between her and the eye */
export function clearOf(m: N) {
  const p = positionView,
    k = U.eye.z.div(p.z.min(-0.1)),
    d = length(p.xy.mul(k).sub(U.eye.xy)),
    grid = fract(screenCoordinate.x.add(screenCoordinate.y.mul(2)).mul(0.2));
  m.maskNode = p.z.greaterThan(U.eye.z.add(1.6)).and(d.lessThan(U.hole.mul(grid.mul(0.28).add(0.8)))).not();
  m.maskShadowNode = bool(true);
  return m;
}
const turn = (q: N, a: N): N => vec2(q.x.mul(cos(a)).sub(q.y.mul(sin(a))), q.x.mul(sin(a)).add(q.y.mul(cos(a)))),
  WHITE = vec3(0.86, 0.93, 1);
/** by day clouds go over the land, and their shadows with them */
const passing = (p: N): N => smoothstep(0.02, 0.42, mx_noise_float(vec3(p.mul(0.05).add(vec2(time.mul(0.045), time.mul(0.018))), 7))).mul(U.day).mul(-0.36).add(1);
// ---------------------------------------------------------------- the sky
/** two layers of cloud that turn round the place where the next beast stands, each at its own pace; blue, high and warm by day */
export function skyNode(): N {
  const d: N = normalize(positionLocal),
    sp: N = d.xz.div(max(d.y.add(0.13), 0.045)),
    // the middle of it is over the horizon, straight ahead
    q: N = sp.sub(vec2(0, -2.6)),
    r: N = length(q),
    coil: N = float(2.6).div(r.add(0.75)),
    a: N = turn(q, coil.add(time.mul(0.011))),
    b: N = turn(q, coil.mul(1.35).add(time.mul(0.021))),
    low: N = smoothstep(0.42, 0, d.y),
    big: N = mx_fractal_noise_float(vec3(a.mul(0.62), time.mul(0.012)), 4, 2.05, 0.52, 1).mul(0.5).add(0.5).toVar(),
    fine: N = mx_fractal_noise_float(vec3(b.mul(1.5), time.mul(0.02).add(5)), 3, 2.1, 0.5, 1).mul(0.5).add(0.5),
    body: N = smoothstep(0.3, 0.78, big.mul(0.75).add(fine.mul(0.3))).toVar(),
    // the lower side of a cloud is dark, and its torn edges are pale
    rag: N = smoothstep(0.32, 0.5, body).mul(smoothstep(0.86, 0.55, body)),
    ink: N = mix(vec3(0.003, 0.005, 0.011), vec3(0.019, 0.027, 0.046), body)
      .add(vec3(0.021, 0.03, 0.047).mul(rag))
      // a cold line along the horizon: that way it goes
      .add(vec3(0.05, 0.075, 0.11).mul(pow(low, 5)).mul(0.62)),
    far: N = atan(d.x, d.z.negate()).sub(U.sheetAt),
    sheet: N = U.sheet.mul(smoothstep(0.5, 0, abs(far))).mul(smoothstep(0.34, 0.02, d.y)).mul(body.mul(0.8).add(0.2)),
    lit: N = WHITE.mul(U.sky).mul(body.mul(0.42).add(rag.mul(0.5)).add(low.mul(0.26)).add(0.02)),
    // the rent: wide and low over the sea, torn like cloth, with bright lips; behind it another sky, deep and full of stars. Where it
    // ends it runs on as a crack
    az: N = atan(d.x, d.z.negate()).sub(0.06).toVar(),
    zig = (f: number, o: number): N => abs(fract(az.mul(f).add(o)).sub(0.5)).mul(4).sub(1),
    mid: N = zig(1.9, 0.3).mul(0.012).add(zig(5.3, 0.1).mul(0.007)).add(zig(13.7, 0.6).mul(0.003)).add(0.098),
    wide: N = smoothstep(0.5, 0.05, abs(az)).mul(0.052).add(0.0012).toVar(),
    e1: N = d.y.sub(mid.add(wide).add(zig(8.7, 0.2).mul(wide).mul(0.24)).add(zig(23, 0.4).mul(wide).mul(0.1))).toVar(),
    e2: N = d.y.sub(mid.sub(wide).add(zig(7.1, 0.8).mul(wide).mul(0.24)).add(zig(19, 0.1).mul(wide).mul(0.1))).toVar(),
    open: N = smoothstep(0.0012, -0.0012, e1).mul(smoothstep(-0.0012, 0.0012, e2)),
    near: N = abs(e1).min(abs(e2)).toVar(),
    reach: N = smoothstep(0.95, 0.4, abs(az)).toVar(),
    lip: N = smoothstep(0.0035, 0.0006, near).add(smoothstep(0.045, 0, near).mul(0.17)).mul(reach),
    // two more cracks that leave it upwards
    limb = (x: number, l: number): N => smoothstep(0.004, 0.0008, abs(az.sub(d.y.sub(0.12).mul(l)).sub(x).add(abs(fract(d.y.mul(31).add(x)).sub(0.5)).mul(0.05)))).mul(smoothstep(0.1, 0.13, d.y)).mul(smoothstep(0.34, 0.16, d.y)),
    grid: N = vec2(az, d.y).mul(95),
    star: N = smoothstep(0.24, 0.02, length(fract(grid).sub(0.5))).mul(step(0.86, hash(floor(grid.x).add(floor(grid.y).mul(331)).add(5000)))).mul(hash(floor(grid.x).mul(7).add(floor(grid.y).mul(97)).add(3000)).mul(0.8).add(0.2)),
    torn: N = mix(vec3(0.012, 0.03, 0.085), vec3(0.06, 0.17, 0.27), smoothstep(0.03, 0.0, e2.sub(0.004)))
      .add(vec3(0.75, 0.85, 1).mul(star))
      .mul(open)
      .add(vec3(0.6, 0.76, 0.95).mul(lip.add(limb(-0.17, 0.9)).add(limb(0.23, -0.7)).min(1))),
    night: N = ink.mul(U.dark.mul(0.45).oneMinus()).mul(open.mul(U.rift).oneMinus()).add(torn.mul(U.rift)).add(lit).add(vec3(0.42, 0.5, 0.75).mul(sheet)),
    sun: N = max(0, dot(d, normalize(vec3(-0.62, 0.3, -1)))),
    up: N = smoothstep(0, 0.5, d.y),
    puff: N = smoothstep(0.52, 0.8, big.mul(0.7).add(fine.mul(0.36))),
    day: N = mix(vec3(0.92, 0.8, 0.62), vec3(0.17, 0.43, 0.78), pow(up, 0.55))
      .add(vec3(1, 0.62, 0.28).mul(pow(sun, 7).mul(0.3)))
      .mul(puff.mul(-0.2).add(1))
      .add(mix(vec3(0.5, 0.42, 0.36), vec3(0.62, 0.6, 0.58), up).mul(puff).mul(smoothstep(0.0, 0.16, d.y)).mul(0.72))
      .add(vec3(1, 0.86, 0.6).mul(pow(sun, 420).mul(3).add(pow(sun, 46).mul(0.5))));
  // the first light comes up out of the sea, there where the Storm went under
  const to: N = U.sunk.sub(cameraPosition.xz),
    off: N = atan(d.x, d.z.negate()).sub(atan(to.x, to.y.negate())),
    dawn: N = vec3(1, 0.62, 0.3).mul(pow(max(0, float(1).sub(length(vec2(off.mul(1.15), d.y.mul(2.1))))), 2.2)).mul(U.first).mul(U.day.mul(-0.5).add(1));
  return mix(night, day, U.day).add(dawn);
}
// ---------------------------------------------------------------- the sea
export function seaNode(): N {
  const wp: N = positionWorld.xz,
    wq: N = wp.sub(vec2(0, U.way)),
    far: N = length(wp.sub(cameraPosition.xz)).toVar(),
    near: N = smoothstep(260, 30, far),
    // long waves that come in, and small ones across them
    long: N = mx_noise_float(vec3(wq.x.mul(0.045), wq.y.mul(0.13).sub(time.mul(0.3)), time.mul(0.12))).toVar(),
    small: N = mx_noise_float(vec3(wq.mul(vec2(0.3, 0.85)).add(vec2(long.mul(2), 0)), time.mul(0.45))).toVar(),
    crest: N = smoothstep(0.26, 0.62, long.add(small.mul(0.42))),
    cap: N = smoothstep(0.6, 0.78, long.add(small.mul(0.6)).add(mx_noise_float(vec3(wq.mul(vec2(1.4, 3)), time.mul(0.8))).mul(0.2))).mul(near),
    haze: N = smoothstep(90, 560, far),
    ink: N = mix(vec3(0.0025, 0.0045, 0.009), vec3(0.012, 0.02, 0.034), crest)
      .add(vec3(0.05, 0.068, 0.09).mul(cap))
      .add(vec3(0.026, 0.039, 0.058).mul(haze))
      .mul(U.dark.mul(0.45).oneMinus())
      .add(WHITE.mul(U.sky).mul(crest.mul(0.3).add(cap.mul(0.35)).add(haze.mul(0.24)).add(0.015))),
    shoal: N = smoothstep(70, 16, length(wp.sub(U.at).mul(vec2(0.8, 1)))),
    gleam: N = smoothstep(0.42, 0.62, small.add(long.mul(0.7))).mul(smoothstep(140, 20, abs(wp.x.sub(U.at.x).add(far.mul(0.42))))),
    day: N = mix(mix(vec3(0.03, 0.27, 0.42), vec3(0.42, 0.62, 0.68), haze), vec3(0.09, 0.56, 0.54), shoal)
      .mul(long.mul(0.3).add(1))
      .add(cap.mul(0.34))
      .add(vec3(1, 0.8, 0.5).mul(gleam).mul(0.34));
  const go: N = wp.sub(U.sunk),
    // round the place, towards the eye, and out to the horizon, where the sky has it too
    path: N = pow(float(2.718), abs(go.x).div(abs(go.y).mul(0.42).add(9)).negate()).mul(crest.mul(0.7).add(0.3)),
    first: N = vec3(1, 0.66, 0.34).mul(pow(float(2.718), length(go).div(-13)).mul(1.05).add(path.mul(0.34))).mul(U.first).mul(U.day.mul(-0.55).add(1));
  return mix(ink, day, U.day).add(first);
}
// ---------------------------------------------------------------- the ground
/** black sand: ripples that catch a light, grains that glitter in it, wet and smooth along the water. Gold by day */
const WIDE = new THREE.Vector2(999, 999);
export function sandMaterial(): N {
  const m: N = new THREE.MeshStandardNodeMaterial(),
    p: N = positionWorld.xz,
    flat: N = smoothstep(0.6, 0.9, normalWorldGeometry.y),
    wind: N = mx_noise_float(vec3(p.mul(0.16), 0)).mul(5.5),
    f: N = p.y.mul(2.5).add(p.x.mul(0.5)).add(wind),
    blot: N = mx_noise_float(vec3(p.mul(0.11), 3)),
    strong: N = smoothstep(-0.35, 0.35, blot),
    slope: N = cos(f).mul(0.26).mul(strong).add(mx_noise_float(vec3(p.mul(1.7), 8)).mul(0.16)),
    n: N = normalize(vec3(slope.mul(0.25), 1, slope)),
    grain: N = mx_noise_float(vec3(p.mul(5.5), 0)),
    lampd: N = smoothstep(U.lamp, U.lamp.mul(0.25), length(p.sub(U.her))),
    seen: N = mix(1, max(lampd.mul(0.8), U.land).clamp(0.3, 1), U.dark.mul(U.day.oneMinus())),
    // one grain in many turns its face to the light
    cell: N = floor(p.mul(9)),
    luck: N = hash(cell.x.mul(157).add(cell.y.mul(311)).add(9000)),
    spot: N = smoothstep(0.42, 0.1, length(fract(p.mul(9)).sub(0.5))),
    star: N = step(0.965, luck).mul(spot).mul(smoothstep(0.1, 0.45, mx_noise_float(vec3(p.mul(0.5), 2)))).mul(smoothstep(90, 24, positionView.z.negate())),
    blink: N = sin(time.mul(2).add(luck.mul(900))).mul(0.35).add(0.65),
    black: N = mix(vec3(0.07, 0.08, 0.104), vec3(0.125, 0.138, 0.168), strong).mul(grain.mul(0.22).add(1)).mul(seen),
    // how far out on its floor: where the water comes to, the sand is dark and shines
    half: N = uniform(new THREE.Vector2(999, 999)).onObjectUpdate(({ object }: N) => object.userData.size ?? WIDE),
    out: N = pow(pow(abs(positionLocal.x.div(half.x)), 3).add(pow(abs(positionLocal.z.div(half.y)), 3)), 1 / 3),
    wet: N = smoothstep(0.85, 0.93, out.add(blot.mul(0.07)).add(sin(time.mul(0.9)).mul(0.012))),
    drift: N = smoothstep(-0.3, 0.45, mx_noise_float(vec3(p.mul(0.3), 11))),
    gold: N = mix(vec3(0.62, 0.42, 0.2), vec3(0.88, 0.7, 0.42), strong.mul(0.55).add(drift.mul(0.45)))
      .mul(grain.mul(0.16).add(1))
      .mul(cos(f).mul(strong).mul(0.07).add(1))
      .mul(mix(vec3(1), vec3(0.5, 0.44, 0.4), wet))
      .mul(passing(p));
  m.colorNode = mix(black.mul(wet.mul(-0.4).add(1)), gold, U.day);
  m.roughnessNode = mix(mix(0.62, 0.95, U.day), 0.28, wet);
  m.normalNode = mix(normalView, transformNormalToView(n), flat);
  m.emissiveNode = vec3(0.8, 0.9, 1)
    .mul(star)
    .mul(flat)
    .mul(blink)
    .mul(U.land.mul(1.7).add(lampd.mul(0.3)).add(0.012))
    .mul(U.day.oneMinus());
  return m;
}
/** basalt that broke into columns: nearly black, wet on top, with old snow; brown and mossy by day. `aS` is one number a column */
export function basaltMaterial(): N {
  const m: N = new THREE.MeshStandardNodeMaterial({ flatShading: true }),
    k: N = varying(attribute('aS', 'float')),
    w: N = positionWorld,
    top: N = smoothstep(0.75, 0.95, normalWorldGeometry.y).toVar(),
    crag: N = mx_noise_float(w.mul(vec3(1.4, 0.5, 1.4))),
    snow: N = top.mul(smoothstep(0.62, 0.8, k.add(crag.mul(0.25)))),
    foot: N = smoothstep(0.4, -0.9, w.y),
    stone: N = mix(vec3(0.02, 0.0225, 0.03), vec3(0.045, 0.05, 0.064), k).mul(crag.mul(0.5).add(1)).mul(top.mul(0.5).add(1)),
    ice: N = vec3(0.36, 0.5, 0.62),
    warm: N = mix(vec3(0.17, 0.125, 0.095), vec3(0.29, 0.22, 0.165), k).mul(crag.mul(0.5).add(1)),
    moss: N = mix(vec3(0.13, 0.25, 0.05), vec3(0.32, 0.42, 0.1), k);
  m.colorNode = mix(mix(stone, ice, snow), mix(warm, moss, top.mul(smoothstep(0.25, 0.5, k.add(crag.mul(0.3))))), U.day);
  m.roughnessNode = mix(mix(0.55, 0.2, max(foot, top.mul(0.6))), 0.95, U.day);
  // wet edges have a cold rim
  m.emissiveNode = float(1)
    .sub(dot(normalView, positionViewDirection).clamp(0, 1))
    .pow(2.2)
    .mul(vec3(0.03, 0.042, 0.064))
    .mul(U.sky.mul(3).add(1))
    .add(ice.mul(snow).mul(0.1))
    .mul(U.day.oneMinus());
  return clearOf(m);
}
/** grey driftwood */
export function woodMaterial(): N {
  const m: N = new THREE.MeshStandardNodeMaterial({ roughness: 0.85 }),
    p: N = positionLocal,
    g: N = mx_noise_float(p.mul(vec3(9, 1.1, 9))),
    c: N = vec3(0.2, 0.195, 0.19).mul(g.mul(0.5).add(1));
  m.colorNode = mix(c, c.mul(vec3(2.3, 2, 1.65)), U.day);
  m.emissiveNode = float(1).sub(dot(normalView, positionViewDirection).clamp(0, 1)).pow(2.5).mul(vec3(0.05, 0.065, 0.09)).mul(U.day.oneMinus());
  return clearOf(m);
}
/** foam along the edge: two hems that come and go, and lace between them. It glows a little */
export function foamMaterial(): N {
  const m: N = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }),
    t: N = uv(),
    w: N = positionWorld.xz,
    lace: N = mx_noise_float(vec3(w.mul(0.9), time.mul(0.22))).toVar(),
    fine: N = mx_noise_float(vec3(w.mul(3.1), time.mul(0.3).add(4))),
    a: N = sin(time.mul(0.9).add(t.y.mul(0.35))).mul(0.13).add(0.34).add(lace.mul(0.16)),
    b: N = sin(time.mul(0.9).add(1.7).add(t.y.mul(0.35))).mul(0.15).add(0.72).add(lace.mul(0.2)),
    hem = (at: N, wide: number): N => smoothstep(wide, 0, abs(t.x.sub(at).add(fine.mul(0.05)))),
    net: N = smoothstep(0.09, 0, abs(lace.add(fine.mul(0.25)))).mul(smoothstep(0.62, 0.2, t.x));
  m.colorNode = mix(vec3(0.3, 0.42, 0.52).mul(U.dark.mul(0.5).oneMinus()).add(WHITE.mul(U.sky).mul(0.6)), vec3(1, 0.99, 0.95), U.day);
  m.opacityNode = hem(a, 0.085).mul(0.8).add(hem(b, 0.05).mul(0.34)).mul(smoothstep(-0.55, 0.15, fine.add(lace.mul(0.6)))).add(net.mul(0.07)).add(smoothstep(0.5, 0, t.x).mul(0.16)).clamp(0, 1);
  return m;
}
/** shallow water: a black mirror with a dim blue lip, for pale rings are goals */
export function wetMaterial(): N {
  const m: N = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }),
    r: N = length(uv().sub(0.5)).mul(2),
    ripple: N = sin(r.mul(26).sub(time.mul(2.4)).add(mx_noise_float(vec3(positionWorld.xz.mul(0.7), time.mul(0.4))).mul(5)));
  m.colorNode = mix(vec3(0.02, 0.026, 0.036), vec3(0.07, 0.12, 0.2), smoothstep(0.9, 0.975, r))
    .add(vec3(0.1, 0.11, 0.13).mul(smoothstep(0.75, 1, ripple)))
    .add(U.sky.mul(0.3));
  m.opacityNode = smoothstep(1, 0.985, r).mul(0.9);
  return m;
}
// ---------------------------------------------------------------- what grows by day
/** a blade of grass or a flower: `aG` is x, z, how high, and a number of its own. It comes up when the sun does, nearest first */
export function growMaterial(flower: boolean): N {
  const m: N = new THREE.MeshStandardNodeMaterial({ roughness: 0.9, side: THREE.DoubleSide }),
    g: N = attribute('aG', 'vec4'),
    q: N = positionGeometry,
    a: N = g.w.mul(40),
    grown: N = smoothstep(0, 1, U.day.mul(2.1).sub(g.w.mul(0.9))),
    h: N = g.z.mul(grown),
    wind: N = sin(time.mul(1.9).add(g.x.mul(0.35)).add(g.y.mul(0.22))).mul(0.5).add(sin(time.mul(3.3).add(a)).mul(0.2)).add(0.5),
    bent: N = turn(q.xz.mul(grown), a),
    lean: N = q.y.mul(q.y).mul(h).mul(wind).mul(0.34);
  m.positionNode = vec3(g.x.add(bent.x).add(lean), q.y.mul(h).sub(0.02), g.y.add(bent.y));
  const k: N = varying(g.w),
    y: N = varying(q.y),
    leaf: N = mix(vec3(0.09, 0.2, 0.03), vec3(0.42, 0.58, 0.14), y).mul(k.mul(0.4).add(0.8)),
    petal: N = select(k.lessThan(0.36), vec3(0.98, 0.95, 0.86), select(k.lessThan(0.7), vec3(0.56, 0.46, 0.92), vec3(0.42, 0.68, 0.95)));
  const shade: N = varying(passing(g.xy));
  // the heart of a flower is cream, or violet in a cream one
  m.colorNode = (flower ? mix(mix(leaf, petal, step(0.8, y)), select(k.lessThan(0.36), vec3(0.5, 0.36, 0.8), vec3(1, 0.95, 0.76)), step(0.93, y).mul(step(length(varying(q.xz)), 0.034))) : leaf).mul(shade);
  m.normalNode = transformNormalToView(vec3(0, 1, 0.15));
  m.emissiveNode = m.colorNode.mul(0.12);
  return m;
}
/** water that falls from the melting ice by day */
export function fallMaterial(): N {
  const m: N = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }),
    t: N = uv(),
    n: N = mx_noise_float(vec3(t.x.mul(11), t.y.mul(3).add(time.mul(1.9)), time.mul(0.2))),
    f: N = mx_noise_float(vec3(t.x.mul(26), t.y.mul(6).add(time.mul(3.1)), 3));
  // it frays: threads leave its sides on the way down, and at its foot and its lip it is all foam
  const rag: N = mx_noise_float(vec3(t.x.mul(7), t.y.mul(2.2).add(time.mul(1.5)), 9)).mul(0.17).add(f.mul(0.06)),
    side: N = float(0.5).sub(abs(t.x.sub(0.5))).sub(t.y.oneMinus().mul(0.03)),
    body: N = smoothstep(0.03, 0.12, side.add(rag)),
    hem: N = smoothstep(0.2, 0.05, side.add(rag)),
    foot: N = smoothstep(0.24, 0.02, t.y.add(rag.mul(0.9))),
    lip: N = smoothstep(0.95, 1, t.y.add(f.mul(0.03))),
    white: N = max(hem, max(foot, lip));
  m.colorNode = mix(vec3(0.42, 0.74, 0.84), vec3(1), smoothstep(-0.05, 0.4, n.add(f.mul(0.5))).max(white.mul(f.mul(0.6).add(0.85))));
  m.opacityNode = body.mul(smoothstep(0, 0.07, t.y.add(rag.mul(0.5)))).mul(n.mul(0.35).add(0.7).add(white.mul(0.25)).clamp(0, 1)).mul(smoothstep(0.4, 0.8, U.day));
  return m;
}
// ---------------------------------------------------------------- rain
/** streaks that fall through a box round the eye, bent by the wind. They hang in the light of a bolt */
export function rainMesh(n = 900): THREE.Mesh {
  const g = new THREE.InstancedBufferGeometry(),
    q = new THREE.PlaneGeometry(1, 1);
  g.index = q.index;
  g.setAttribute('position', q.attributes.position);
  g.setAttribute('uv', q.attributes.uv);
  g.instanceCount = n;
  const m: N = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false }),
    i: N = float(instanceIndex),
    a: N = hash(i),
    b: N = hash(i.add(3000)),
    c: N = hash(i.add(7000)),
    box = vec3(52, 34, 46),
    eye: N = cameraPosition,
    // it stays where it is in the world while the eye moves
    wx: N = fract(a.sub(eye.x.div(box.x)).add(time.mul(0.12))).sub(0.5),
    wz: N = fract(b.sub(eye.z.div(box.z))).sub(1),
    wy: N = fract(c.sub(time.mul(a.mul(0.25).add(0.95)))).sub(0.5),
    at: N = vec3(eye.x, 12, eye.z).add(vec3(wx, wy, wz).mul(box)),
    long: N = mix(1.5, 0.75, U.land.clamp(0, 1)),
    dir: N = vec3(-0.17, -1, 0.05),
    p: N = positionGeometry;
  m.positionNode = at.add(dir.mul(p.y.mul(long))).add(vec3(p.x.mul(0.022), 0, 0));
  m.colorNode = mix(vec3(0.32, 0.42, 0.55), vec3(0.95, 0.98, 1), U.land.max(U.sky.mul(0.7)));
  m.opacityNode = smoothstep(0.5, 0.1, abs(p.y)).mul(U.land.max(U.sky.mul(0.6)).mul(0.55).add(0.2)).mul(U.day.oneMinus()).mul(U.rain);
  const o = new THREE.Mesh(g, m);
  o.frustumCulled = false;
  o.renderOrder = 4;
  return o;
}
