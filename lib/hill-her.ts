// A Nice Quiet Hill: how the Grandmother is dressed. Her body is a sculpture; what one sees from close by is laid on it here with sure
// edges: eyes that open and look, brows of moss, a border of wax print along her cloth, a cloak of blue leaves. All in her own
// measure, in which she is about 1.8 high.
import * as T from 'three/webgpu';
import { abs, atan, attribute, cos, float, floor, fract, length, max, min, mix as mix3, positionGeometry, sin, smoothstep, uniform, varying, vec2, vec3, vertexColor } from 'three/tsl';
import { Giant, SIZE } from './hill-giant.js';
import { leaf } from './hill-tree.js';
import { PI, at, ball, clamp, clay, dice, ek, grp, join, mesh, mix, part, sm } from './hill-kit.js';

type N = ReturnType<typeof float>;
/** the middle of each eye, and how large it is */
const EYES: [number, number, number][] = [[-0.043, 0.643, 0.352], [0.193, 0.643, 0.345]],
  BIG = 0.054;
/** the brows, from the outer end to the nose */
const BROWS = [
  [[-0.122, 0.664, 0.342], [-0.088, 0.694, 0.36], [-0.045, 0.708, 0.374], [-0.005, 0.703, 0.392], [0.024, 0.686, 0.4]],
  [[0.268, 0.66, 0.325], [0.238, 0.692, 0.352], [0.197, 0.707, 0.37], [0.157, 0.702, 0.39], [0.128, 0.685, 0.4]],
];
/** what each point of her is, as it was written into the sculpture */
export const CLOAK = 2;
export function dress(b: Giant) {
  const M = b.doll.mesh,
    geo = M.geometry,
    [cx, cy, cz] = b.look.crown,
    pins = new Map<string, T.Group>(),
    /** a place on a bone where her own measure holds */
    own = (bone: string) => {
      let g = pins.get(bone);
      if (!g) {
        g = grp(b.pin(bone), -cx * SIZE, -cy * SIZE, -cz * SIZE);
        g.scale.setScalar(SIZE);
        pins.set(bone, g);
      }
      return g;
    };
  let mouth = uniform(1);
  // ---- the cloth: beads, teal, half suns, as on the painting
  {
    const m = M.material as T.MeshStandardNodeMaterial,
      k = varying(attribute('_mark', 'vec4') as never) as unknown as { x: N; y: N; z: N },
      old = m.colorNode as unknown as ReturnType<typeof vec3>,
      /** 1: she smiles */ smiles = uniform(1);
    mouth = smiles;
    // where the orange cloth ends on her skin the picture that lies on her runs from one into the other: here it is one or the other
    const py0 = positionGeometry.y,
      neither = smoothstep(0.1, 0.07, old.z.sub(old.x)).mul(smoothstep(0.5, 0.48, py0)).mul(smoothstep(0.16, 0.18, py0)),
      t = mix3(old, mix3(vec3(0.27, 0.193, 0.45), vec3(max(old.x, 0.62), max(old.x, 0.62).mul(0.31), 0.004), smoothstep(0.155, 0.165, old.x.sub(old.y))), neither) as unknown as typeof old,
      cloth = min(smoothstep(0.34, 0.4, t.x.sub(t.z)), smoothstep(0.26, 0.32, t.x.sub(t.y))),
      e = 0.0016,
      up = k.y,
      into = (lo: number, hi: number) => smoothstep(lo - e, lo + e, up).mul(smoothstep(hi + e, hi - e, up)),
      P = 0.118,
      cell = k.x.div(P),
      id = floor(cell),
      x = fract(cell).sub(0.5).mul(P),
      odd = abs(id).mod(2),
      cream = vec3(1, 0.86, 0.52),
      brown = vec3(0.13, 0.03, 0.01),
      teal = vec3(0.005, 0.27, 0.33),
      red = vec3(0.78, 0.02, 0.012),
      sun = vec3(1, 0.56, 0.02),
      disc = (r: N, a: number) => smoothstep(a + e, a - e, r),
      // half suns that stand on the lower beads
      r = length(vec2(x, up.sub(0.032))),
      ray = smoothstep(-0.12, 0.12, cos((atan(up.sub(0.032), x) as unknown as N).mul(22))),
      // and smaller ones that hang from the upper ones, between them
      x2 = fract(cell.add(0.5)).sub(0.5).mul(P),
      r2 = length(vec2(x2, up.sub(0.142))),
      bead = (y: number, w: number) => disc(length(vec2(fract(k.x.div(w)).sub(0.5).mul(w), up.sub(y))) as N, w * 0.4);
    let c = teal.mul(mix3(float(1), float(1.5), smoothstep(0.5, 0.56, fract(k.x.mul(90).add(up.mul(60)))))) as unknown as ReturnType<typeof vec3>;
    c = mix3(c, cream, disc(r as N, 0.052)) as typeof c;
    c = mix3(c, mix3(mix3(sun, brown, ray.mul(smoothstep(0.012, 0.016, r))), mix3(red, red.mul(0.55), smoothstep(0.02, 0.022, abs(r.sub(0.02)))), odd), disc(r as N, 0.046)) as typeof c;
    c = mix3(c, mix3(brown, sun, odd), disc(r as N, 0.014)) as typeof c;
    c = mix3(c, cream, disc(r2 as N, 0.033)) as typeof c;
    c = mix3(c, mix3(red, sun, odd), disc(r2 as N, 0.027)) as typeof c;
    c = mix3(c, brown, disc(r2 as N, 0.01)) as typeof c;
    c = mix3(brown, c, into(0.032, 0.142)) as typeof c;
    c = mix3(c, sun, max(bead(0.022, 0.0197), bead(0.152, 0.0197))) as typeof c;
    const band = smoothstep(0.006, 0.009, up).mul(smoothstep(0.165, 0.162, up)),
      // folds of the cloth above it: a few long lines, darker on one side
      fold = smoothstep(0.1, 0, abs(fract(up.mul(5.2).add(sin(k.x.mul(3.1)).mul(0.6)).add(positionGeometry.x.mul(1.6))).sub(0.5))).mul(0.16);
    // her skin is a warmer lilac than the picture that lies on her
    const skin = smoothstep(0.02, 0.08, t.x.sub(t.y)).mul(smoothstep(0.05, 0.15, t.z.sub(t.x))).mul(smoothstep(0.2, 0.3, t.x)),
      // the brows that were painted go under her skin, and under the meadow everything is hair
      moss = smoothstep(-0.01, 0.015, t.y.sub(t.x)).mul(smoothstep(0, 0.03, t.y.sub(t.z))),
      pale = smoothstep(0.3, 0.42, min(t.x, t.y)).mul(smoothstep(0.52, 0.5, positionGeometry.y)),
      py = positionGeometry.y,
      bald = mix3(t.mul(vec3(1.22, 0.98, 1.1)), vec3(0.46, 0.31, 0.72), moss),
      hair = vec3(0.86, 0.84, 0.92).mul(smoothstep(0.1, 0, abs(fract(positionGeometry.x.mul(7).add(py.mul(19)).add(sin(positionGeometry.z.mul(9)).mul(0.5))).sub(0.5))).mul(-0.14).add(1)),
      // the meadow on her head ends in tongues over the white hair; the knot at the back is hair too
      hx = positionGeometry.x.sub(0.03),
      hz = positionGeometry.z.sub(0.06),
      hr = length(vec2(hx, hz)),
      ha = atan(hx, hz) as unknown as N,
      turf = smoothstep(0.004, 0, hr.sub(0.335).sub(sin(ha.mul(17)).mul(0.012)).sub(sin(ha.mul(41)).mul(0.007)))
        .mul(smoothstep(0.018, 0.01, py.sub(0.825).add(hr.mul(hr).mul(0.42)))),
      top = smoothstep(0.715, 0.725, py),
      crown = mix3(mix3(t, hair, moss), vec3(0.2, 0.46, 0.035), turf),
      // the line of her smile, thinner towards its ends
      mu = abs(positionGeometry.x.sub(0.075)).div(0.165),
      smile = smoothstep(0.0012, 0, abs(py.sub(0.452).sub(mu.pow(2.2).mul(0.052))).div(mu.mul(0.6).add(1)).sub(float(0.0042).mul(mu.pow(3).oneMinus()))).mul(smoothstep(1.02, 1, mu)).mul(smoothstep(0.28, 0.3, positionGeometry.z)).mul(smiles),
      own2 = mix3(mix3(t, bald, max(max(skin, pale), moss)), crown, top).mul(mix3(vec3(1, 1, 1), vec3(0.16, 0.05, 0.12), smile));
    m.colorNode = mix3(own2, mix3(t.mul(fold.oneMinus()), c, band), cloth);
    // she is painted, not lit: a third of every colour is there in any light
    m.emissiveNode = (m.colorNode as unknown as typeof c).mul(0.3);
  }
  // ---- the cloak: large blue leaves, one over the other
  {
    const p = geo.attributes.position,
      n = geo.attributes.normal,
      mark = geo.attributes._mark,
      si = geo.attributes.skinIndex,
      sw = geo.attributes.skinWeight,
      names = M.skeleton.bones.map((o) => o.name),
      rnd = dice(41),
      all = new Map<string, T.Matrix4[]>(),
      placed: T.Vector3[] = [],
      A = new T.Vector3(),
      D = new T.Vector3(),
      X = new T.Vector3(),
      O = new T.Vector3();
    for (let i = 0; i < 9000 && placed.length < 430; i++) {
      const v = (rnd() * p.count) | 0;
      if (Math.round(mark.getZ(v)) !== CLOAK) continue;
      O.fromBufferAttribute(p, v);
      A.fromBufferAttribute(n, v).normalize();
      if (O.y < -0.52 || A.y < -0.25 || placed.some((q) => q.distanceTo(O) < 0.058)) continue;
      placed.push(O.clone());
      let j = 0;
      for (let q = 1; q < 4; q++) if (sw.getComponent(v, q) > sw.getComponent(v, j)) j = q;
      // it hangs down along the cloak, its tip a little off it
      D.set((rnd() - 0.5) * 0.5, -1, 0.1);
      D.addScaledVector(A, -D.dot(A)).normalize().addScaledVector(A, 0.22).normalize();
      X.crossVectors(A, D).normalize();
      A.crossVectors(D, X).normalize();
      const s = 0.13 + rnd() * 0.07,
        m = new T.Matrix4().makeBasis(X, A, D).scale(new T.Vector3(s, s, s)).setPosition(O.addScaledVector(A, 0.004).addScaledVector(D, -s * 0.25)),
        name = names[si.getComponent(v, j)],
        l = all.get(name) ?? [];
      l.push(m);
      all.set(name, l);
    }
    const g = leaf(1, 0.62, 0.2, 11),
      m = new T.MeshStandardNodeMaterial({ side: T.DoubleSide, roughness: 0.42 }),
      rib = smoothstep(0.85, 0.2, vertexColor().g),
      z = positionGeometry.z;
    m.colorNode = mix3(mix3(vec3(0.004, 0.05, 0.36), vec3(0.012, 0.13, 0.62), smoothstep(0.2, 0.95, z)), vec3(0.1, 0.36, 0.95), smoothstep(0.82, 0.9, rib));
    m.emissiveNode = (m.colorNode as unknown as ReturnType<typeof vec3>).mul(0.35);
    for (const [name, l] of all) {
      const o = new T.InstancedMesh(g, m, l.length);
      l.forEach((q, i) => o.setMatrixAt(i, q));
      o.frustumCulled = false;
      own(name).add(o);
    }
  }
  // ---- eyes: white balls with lids of her own skin. Shut, they are gone, and the sculpture smiles
  const head = own('head'),
    white = new T.MeshStandardNodeMaterial({ color: '#fff6e4', roughness: 0.25, emissive: '#8a8070' }),
    dark = new T.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.2 }),
    skin = new T.MeshStandardNodeMaterial({ color: '#b294d6', roughness: 0.6, emissive: '#3a2c58' }),
    lidG = new T.SphereGeometry(BIG * 1.09, 26, 12, 0, PI * 2, 0, PI / 2),
    irisG = join([
      part(new T.SphereGeometry(BIG * 1.012, 24, 8, 0, PI * 2, 0, 0.62).rotateX(PI / 2), '#e07a10'),
      part(new T.SphereGeometry(BIG * 1.03, 22, 6, 0, PI * 2, 0, 0.4).rotateX(PI / 2), '#1c0a06'),
      part(ball(BIG * 0.15, 10), '#ffffff', at(-BIG * 0.22, BIG * 0.31, BIG * 0.87)),
      part(ball(BIG * 0.07, 8), '#ffffff', at(BIG * 0.2, -BIG * 0.16, BIG * 0.95)),
    ]);
  dark.emissiveNode = vertexColor().rgb.mul(0.5);
  const eyes = EYES.map(([x, y, z]) => {
    const g = grp(head, x, y, z),
      iris = grp(g);
    mesh(g, ball(BIG, 26), white, false);
    mesh(iris, irisG, dark, false);
    return { g, iris, lid: mesh(g, lidG, skin, false), low: mesh(g, lidG, skin, false) };
  });
  const moss = clay({ roughness: 0.8 });
  moss.emissiveNode = vertexColor().rgb.mul(0.25);
  const brows = BROWS.map((l, k) => {
    const path = new T.CatmullRomCurve3(l.map(([x, y, z]) => new T.Vector3(x, y, z))),
      rnd = dice(5 + k),
      o: T.BufferGeometry[] = [];
    // tufts that lie over each other like the hair of a brush
    for (let i = 0; i < 26; i++) {
      const u = i / 25,
        q = path.getPoint(u),
        w = 0.0085 + 0.0065 * Math.sin(PI * Math.min(1, u * 1.15 + 0.1));
      o.push(part(ball(1, 8), ['#5c8f1c', '#77ab26', '#4a7a18'][i % 3], at(q.x, q.y + (rnd() - 0.5) * 0.006, q.z, w * 1.25, w * (0.95 + rnd() * 0.35), w, 0, 0, (k ? -1 : 1) * (0.5 - u) * 1.3)));
    }
    return mesh(head, join(o), moss, false);
  });
  const E = { open: 0, x: 0, y: 0 },
    V = new T.Vector3();
  return {
    own, mouth,
    /** opens the eyes as far as her lids say, and lets them look at a place in the world */
    look(to: T.Vector3 | null, dt: number) {
      E.open = b.doll.lids.value as number;
      const o = E.open,
        out = sm(0.03, 0.22, o);
      let yaw = 0,
        pitch = 0;
      if (to) {
        head.updateWorldMatrix(true, false);
        V.copy(to);
        head.worldToLocal(V);
        yaw = clamp(Math.atan2(V.x - 0.075, V.z - 0.35), -0.5, 0.5);
        pitch = clamp(Math.atan2(V.y - 0.64, Math.hypot(V.x, V.z)), -0.42, 0.42);
      }
      E.x += (yaw - E.x) * ek(9, dt);
      E.y += (pitch - E.y) * ek(9, dt);
      eyes.forEach((e, i) => {
        e.g.visible = out > 0.01;
        e.g.scale.set(1, mix(0.5, 1, out), Math.max(0.01, out));
        e.iris.rotation.set(-E.y, E.x + (i ? -0.05 : 0.05), 0, 'YXZ');
        // the upper lid comes down over the front, the lower one meets it; it goes with the look a little
        e.lid.rotation.set(mix(1.5, -0.5 - E.y * 0.35, sm(0.05, 1, o)), 0, i ? -0.14 : 0.14);
        e.low.rotation.set(PI - mix(0.45, -0.62, sm(0, 0.8, o)), 0, 0);
      });
      for (const m of brows) m.position.set(0, 0.03 * o, 0.008 * o);
    },
  };
}
export type Her = ReturnType<typeof dress>;
