// The Road Has Teeth: the morning after the last road. Everything is the size it always was; only now you see what it stands on.
// Its own small world, built once when it is wanted. Nothing here knows a rule.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { smooth } from './teeth-road.js';
import { SERPENTS } from './teeth-world.js';
import { coat, finCoat, type Kind } from './teeth-coat.js';
import { grain } from './teeth-paint.js';
import { finGeo } from './teeth-fins.js';
import { section, seeded } from './teeth-skin.js';
import { headFig, type HeadFig } from './teeth-heads.js';
import { buildAll } from './teeth-warm.js';
import { carFig, grp, mesh, type Kit } from './teeth-figures.js';
import { at, ball, carve, cone, cyl, join, ringG, turned } from './teeth-wood.js';
/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any; // a shader node
const {
    attribute,
    varying,
    vec2,
    vec3,
    mix,
    normalize,
    cross,
    cameraViewMatrix,
    vec4,
    texture,
    uv,
    uniform,
    pass,
    instanceIndex,
    fract,
    sin,
    float,
    positionLocal,
    positionWorld,
  } = TSL as N,
  V3 = THREE.Vector3,
  PI = Math.PI,
  ART = '/road-has-teeth/';
/** how they were left: points along each one from tail to nose, on the bench. x to the right, z towards you */
const LIE: { p: number[][]; roll?: number }[] = [
  {
    p: [
      [1120, -640],
      [800, -700],
      [500, -600],
      [430, -410],
      [640, -300],
      [900, -220],
      [900, -20],
      [640, 40],
      [420, -60],
      [250, -20],
      [150, 60],
    ],
  },
  {
    p: [
      [-1250, 40],
      [-980, 160],
      [-790, 20],
      [-620, 120],
      [-690, 330],
      [-520, 440],
      [-370, 300],
      [-230, 250],
      [-120, 215],
    ],
  },
  {
    p: [
      [1330, 500],
      [1090, 420],
      [890, 460],
      [740, 540],
      [560, 480],
      [440, 340],
      [300, 280],
      [170, 250],
    ],
    roll: 1,
  },
  {
    p: Array.from({ length: 19 }, (_, i) => {
      const a = 0.4 - i * 0.62,
        r = 80 + i * 17;
      return [-500 + Math.cos(a) * r, -400 + Math.sin(a) * r * 0.82];
    }).concat([
      [-190, -160],
      [-95, -70],
    ]),
  },
];
const CAR = new V3(30, 0, 160);

export class Bench {
  S = new THREE.Scene();
  cam = new THREE.PerspectiveCamera(46, 1.6, 0.5, 9000);
  t = 0;
  private pipe: THREE.RenderPipeline;
  private sun = new THREE.DirectionalLight('#ffe9cc', 4.6);
  private car: ReturnType<typeof carFig>;
  private heads: HeadFig[] = [];
  private hand: THREE.Group;
  /** first, middle, ring and little finger, and the thumb: two joints each */
  private fingers: (readonly [THREE.Group, THREE.Group])[] = [];
  private brush: THREE.Group;
  private dust: THREE.InstancedMesh;
  private uDim: N = uniform(1);
  private M = new THREE.Matrix4();
  private A = new V3();
  static async make(R: THREE.WebGPURenderer, kit: Kit, flame: THREE.Material) {
    const load = async (f: string) => {
        const t = await new THREE.TextureLoader().loadAsync(ART + f);
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 8;
        return t;
      },
      [win, wood] = await Promise.all([load('window.webp'), load('bench.webp')]),
      b = new Bench(R, kit, flame, win, wood);
    await buildAll(R, () => b.pipe.render());
    b.pipe.render();
    return b;
  }
  private constructor(R: THREE.WebGPURenderer, kit: Kit, flame: THREE.Material, win: THREE.Texture, wood: THREE.Texture) {
    const { S, sun } = this,
      rnd = seeded(4242);
    S.background = new THREE.Color('#2a1408');
    S.fog = new THREE.Fog('#c98a45', 2200, 7200);
    sun.position.set(-420, 900, -1250);
    sun.target.position.set(40, 0, 60);
    sun.castShadow = true;
    sun.shadow.mapSize.set(4096, 4096);
    sun.shadow.radius = 3;
    sun.shadow.bias = -0.0012;
    sun.shadow.normalBias = 2;
    const c = sun.shadow.camera;
    c.left = -1500;
    c.right = 1500;
    c.top = 1300;
    c.bottom = -1100;
    c.near = 60;
    c.far = 4200;
    S.add(sun, sun.target, new THREE.HemisphereLight('#dfe6ee', '#a57a52', 1.25));
    {
      // the bench, and the window over it
      wood.wrapS = wood.wrapT = THREE.RepeatWrapping;
      const m: N = new THREE.MeshStandardNodeMaterial({ roughness: 0.66 }),
        w2 = positionWorld.xz,
        // from close to, the grain between the grain
        fine = grain(w2.mul(0.0021))
          .x.mul(0.5)
          .add(grain(w2.mul(vec2(0.011, 0.031))).x.mul(0.5)),
        near = (TSL as N).smoothstep(420, 40, (TSL as N).length((TSL as N).cameraPosition.sub(positionWorld)));
      m.colorNode = texture(wood, uv().mul(vec2(4, 3)))
        .rgb.mul(vec3(0.7, 0.66, 0.62))
        .mul(TSL.mix(float(1), fine.mul(1.1).add(0.45), near));
      const top = new THREE.Mesh(new THREE.PlaneGeometry(6400, 4400).rotateX(-PI / 2).translate(0, 0, 700), m);
      top.receiveShadow = true;
      S.add(top);
      const wm: N = new THREE.MeshBasicNodeMaterial({ fog: false }),
        px = texture(win, uv());
      wm.colorNode = px.rgb.mul(px.rgb.mul(0.9).add(0.75)).mul(this.uDim.mul(0.35).add(0.65));
      const w = new THREE.Mesh(new THREE.PlaneGeometry(4300, 2866), wm);
      w.position.set(0, 395, -1500);
      S.add(w);
    }
    SERPENTS.forEach((q, i) => this.lay(q.fin, q.girth, LIE[i], kit));
    this.shavings(rnd);
    this.things(kit);
    this.car = carFig(S, kit, flame);
    this.car.flames.forEach((f) => (f.visible = false));
    this.brush = this.brushFig(kit);
    this.hand = this.handFig();
    {
      // dust in the light
      const m: N = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
      m.colorNode = vec3(1.5, 1.15, 0.7);
      m.opacityNode = this.uDim.mul(
        sin(
          float(instanceIndex)
            .mul(3.7)
            .add((TSL as N).time),
        )
          .mul(0.25)
          .add(0.4),
      );
      this.dust = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), m, 260);
      this.dust.frustumCulled = false;
      S.add(this.dust);
    }
    this.pipe = new THREE.RenderPipeline(R);
    const col = pass(S, this.cam).getTextureNode();
    this.pipe.outputNode = col.add(bloom(col, 0.35, 0.5, 0.95));
    this.frame(0);
  }
  /** one of them, lying where it was put down */
  private lay(kind: Kind, girth: number, L: (typeof LIE)[number], kit: Kit) {
    const { S } = this,
      curve = new THREE.CatmullRomCurve3(L.p.map(([x, z]) => new V3(x, 0, z))),
      len = curve.getLength(),
      n = Math.round(len / 5),
      { full, arc } = section(0),
      m = full.length,
      pos: number[] = [],
      nor: number[] = [],
      tan: number[] = [],
      rd: number[] = [],
      mk: number[] = [],
      idx: number[] = [],
      fins: THREE.Matrix4[] = [],
      gap = { rag: 7.4, lamp: 24, spiral: 5.5, plate: 19 }[kind];
    let nextFin = 20;
    const frameAt = (u: number) => {
      const p = curve.getPointAt(u),
        t = curve.getTangentAt(u),
        s = u * len,
        g = (0.12 + 0.88 * smooth(0, 520, s)) * girth,
        // Corkscrew was put down half turned over, here and there
        r = (L.roll ? PI * 2 * smooth(0.12, 0.42, u) + PI * 2 * smooth(0.45, 0.72, u) : 0) * 1,
        b0 = new V3(-t.z, 0, t.x),
        up = new V3(0, 1, 0).multiplyScalar(Math.cos(r)).addScaledVector(b0, Math.sin(r)),
        b = new V3().crossVectors(t, up);
      p.y = (20.2 - 7 * (1 - Math.cos(r)) * 0.5) * g;
      return { p, t, b, up, g, s };
    };
    for (let i = 0; i <= n; i++) {
      const f = frameAt(i / n);
      full.forEach(([x, y], j) => {
        const a = full[Math.max(0, j - 1)],
          z = full[Math.min(m - 1, j + 1)],
          l = Math.hypot(z[0] - a[0], z[1] - a[1]) || 1,
          v = f.p
            .clone()
            .addScaledVector(f.b, x * f.g)
            .addScaledVector(f.up, y * f.g),
          q = new V3().addScaledVector(f.b, -(z[1] - a[1]) / l).addScaledVector(f.up, (z[0] - a[0]) / l);
        pos.push(v.x, v.y, v.z);
        nor.push(q.x, q.y, q.z);
        tan.push(f.t.x, f.t.y, f.t.z);
        rd.push(f.s, x);
        mk.push(0, 0, 0, arc[j]);
      });
      if (i) for (let j = 0; j < m - 1; j++) idx.push(...[0, 1, m + 1, 0, m + 1, m].map((k) => (i - 1) * m + j + k));
      if (f.s > nextFin && f.s < len - 30 * girth) {
        nextFin += gap * (kind === 'rag' ? 1 : 1.1);
        for (const k of [-1, 1]) {
          const sc = f.g * (kind === 'plate' ? 0.8 : kind === 'spiral' ? 0.55 : 0.75 + rndOf(f.s * k) * 0.5),
            M = new THREE.Matrix4().makeBasis(f.t, f.b.clone().multiplyScalar(k), f.up);
          M.scale(new V3(sc, sc, sc));
          const o = f.p
            .clone()
            .addScaledVector(f.b, k * 12.9 * f.g)
            .addScaledVector(f.up, 2.2 * f.g);
          M.setPosition(o);
          fins.push(M);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('aT', new THREE.Float32BufferAttribute(tan, 3));
    g.setAttribute('aR', new THREE.Float32BufferAttribute(rd, 2));
    g.setAttribute('aM', new THREE.Float32BufferAttribute(mk, 4));
    g.setIndex(idx);
    const mat: N = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }),
      r = varying(attribute('aR', 'vec2')),
      a = varying(attribute('aM', 'vec4')),
      C = coat(kind, r.x, r.y, a.w, float(0), float(0)),
      nm = normalize(varying(attribute('normal', 'vec3'))),
      tn = normalize(varying(attribute('aT', 'vec3')));
    mat.colorNode = C.col;
    mat.roughnessNode = C.rough;
    mat.normalNode = normalize(cameraViewMatrix.mul(vec4(nm.sub(tn.mul(C.lean.x)).sub(cross(nm, tn).mul(C.lean.y)), 0)).xyz);
    mat.emissiveNode = C.col.mul(vec3(0.07, 0.05, 0.03));
    const body = new THREE.Mesh(g, mat);
    body.castShadow = body.receiveShadow = true;
    body.frustumCulled = false;
    S.add(body);
    const fm: N = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }),
      F = varying(attribute('aF', 'vec4')),
      fc = finCoat(kind, F.x, F.y, F.z, F.w, varying(fract(sin(float(instanceIndex).mul(12.98)).mul(437.5))));
    fm.colorNode = fc.col;
    fm.roughnessNode = fc.rough;
    const fin = new THREE.InstancedMesh(finGeo(kind), fm, fins.length);
    fins.forEach((q, i) => fin.setMatrixAt(i, q));
    fin.castShadow = fin.receiveShadow = true;
    fin.frustumCulled = false;
    S.add(fin);
    // the head: carved from the same block, and set down on its chin
    const f = frameAt(1),
      h = headFig(S, kind, kit);
    h.head.quaternion.setFromRotationMatrix(this.M.makeBasis(f.b, f.up, f.t.clone().negate()));
    h.head.position.copy(f.p).y += (kind === 'plate' ? 13 : 9) * girth;
    h.head.position.addScaledVector(f.t, 2);
    h.head.scale.setScalar(girth);
    h.jaw.rotation.x = -0.05;
    this.heads.push(h);
  }
  private shavings(rnd: () => number) {
    const g = new THREE.PlaneGeometry(1, 1, 72, 4),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) + 0.5,
        a = u * 11,
        r = 0.22 + u * 0.78;
      p.setXYZ(i, Math.cos(a) * r, Math.sin(a) * r * 0.85, p.getY(i) * 0.95 + (u - 0.5) * 0.7);
    }
    g.computeVertexNormals();
    // the plane has gone along each one: grain down its length, small ripples across it where the blade jumped, a torn edge so thin that
    // the morning comes through, and the dark of the roll inside
    const m: N = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.72, alphaTest: 0.5 }),
      own = varying(fract(sin(float(instanceIndex).mul(12.9898)).mul(43758.5453))),
      q = uv(),
      f1 = grain(vec2(q.x.mul(1.7).add(own.mul(5)), q.y.mul(0.3).add(own.mul(3)))),
      f2 = grain(vec2(q.x.mul(5).add(own.mul(2)), q.y.mul(0.9).add(own))),
      tear = grain(vec2(q.x.mul(2.3).add(own), own.mul(7)))
        .z.mul(0.09)
        .add(f2.x.mul(0.035)),
      rim = float(0.5).sub(q.y.sub(0.5).abs()).sub(tear.sub(0.03)),
      end = q.x.oneMinus().sub(f1.z.mul(0.05)),
      thin = rim.smoothstep(0.075, 0.004).max(end.smoothstep(0.03, 0.002)),
      ripple = sin(q.x.mul(150).add(f1.y.mul(5)))
        .mul(0.5)
        .add(0.5),
      inner = q.x.smoothstep(0.5, 0.05),
      wood = mix(vec3(0.72, 0.47, 0.23), vec3(0.86, 0.63, 0.36), own)
        .mul(f1.x.mul(0.85).add(0.5))
        .mul(f2.x.mul(0.4).add(0.8))
        .mul(ripple.mul(0.1).add(0.93))
        .mul(inner.mul(0.5).oneMinus());
    m.colorNode = mix(wood, vec3(0.97, 0.83, 0.6), thin.mul(0.8));
    m.emissiveNode = vec3(0.085, 0.05, 0.02)
      .mul(f1.x.add(0.4))
      .add(vec3(0.34, 0.22, 0.1).mul(thin))
      .mul(inner.mul(0.7).oneMinus());
    m.opacityNode = rim.min(end).step(0);
    const n = 420,
      o = new THREE.InstancedMesh(g, m, n),
      put = (i: number, x: number, z: number, r: number) =>
        o.setMatrixAt(
          i,
          this.M.compose(
            new V3(x, r * (0.5 + rnd() * 0.35), z),
            new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - 0.5) * 1.1, rnd() * 7, (rnd() - 0.5) * 1.1)),
            new V3(r, r, r),
          ),
        );
    const near = LIE.flatMap((q) => new THREE.CatmullRomCurve3(q.p.map(([x, z]) => new V3(x, 0, z))).getSpacedPoints(60)),
      free = (x: number, z: number, r: number) =>
        !(x > 330 && x < 1060 && Math.abs(z - 200) < 60 + r) &&
        near.every((q) => Math.hypot(q.x - x, q.z - z) > 34 + r) &&
        Math.hypot(x - CAR.x, z - CAR.z) > 60 + r;
    let k = 0;
    // a few small ones by the car, so that at first it might still be the cloud sea
    for (let i = 0; i < 26; i++) {
      const a = rnd() * PI * 2,
        d = 17 + rnd() * 42;
      put(k++, CAR.x + Math.cos(a) * d, CAR.z + Math.sin(a) * d - 8, 3.5 + rnd() * 7);
    }
    for (let i = 0; i < 9000 && k < n; i++) {
      const x = (rnd() - 0.5) * 3300,
        z = -900 + rnd() * 1750,
        r = 14 + rnd() * rnd() * 74;
      if (free(x, z, r)) put(k++, x, z, r);
    }
    o.count = k;
    o.castShadow = o.receiveShadow = true;
    o.frustumCulled = false;
    this.S.add(o);
  }
  /** pots of paint, a pencil, a chisel: the towers you drove between */
  private things(kit: Kit) {
    const P = 0.55,
      pot = (x: number, z: number, r: number, h: number, c: string) => {
        const o = grp(this.S, x, 0, z);
        mesh(
          o,
          join([
            carve(cyl(r, r, h, 28), { c: '#a7aeb6', k: 'tin', px: P }, at(0, h / 2, 0)),
            carve(ringG(r * 1.02, r * 0.07, PI * 2, 28), { c: '#c9ced4', k: 'tin', px: P }, at(0, h, 0, 1, 1, 1, PI / 2)),
          ]),
          kit.tin,
        );
        mesh(
          o,
          join([
            carve(cyl(r * 0.94, r * 0.94, 4, 28), { c, old: 0, px: P }, at(0, h - r * 0.12, 0)),
            ...[0, 1, 2, 3].map((i) =>
              carve(
                ball(r * 0.13, 12),
                { c, old: 0, px: P },
                at(Math.sin(i * 0.8 - 0.9) * r, h * 0.98, Math.cos(i * 0.8 - 0.9) * r, 1, 1.2 + 0.7 * ((i * 7) % 4), 0.3, 0, i * 0.8 - 0.9),
                true,
              ),
            ),
          ]),
          kit.car,
        );
      };
    pot(-1330, -640, 190, 330, '#a34a34');
    pot(1500, -330, 200, 300, '#86ad98');
    pot(1240, -760, 170, 380, '#ddd07c');
    // a pencil, put down
    const o = grp(this.S, -760, 28, 640);
    o.rotation.set(PI / 2, 0, 1.25);
    mesh(
      o,
      join([
        carve(cyl(30, 30, 760, 6), { c: '#8c3a2a', k: 'line', d: '#e9cf8a', s: 60, px: P }),
        carve(new THREE.CylinderGeometry(9, 30, 80, 12), { c: '#d8b384', k: 'wood', px: P }, at(0, 420, 0)),
        carve(cone(9, 26, 10), { c: '#26262e', px: P }, at(0, 473, 0)),
      ]),
      kit.soft,
    );
  }
  private brushFig(kit: Kit) {
    const o = grp(this.S),
      P = 1.2;
    mesh(
      o,
      join([
        carve(
          turned(
            [
              [2, -470],
              [15, -440],
              [22, -250],
              [27, -40],
              [18, 60],
            ],
            18,
          ),
          { c: '#2f5a72', d: '#f4e8cc', k: 'line', s: 26, px: P },
        ),
        carve(
          turned(
            [
              [1, 128],
              [17, 134],
              [25, 170],
              [17, 220],
              [2, 262],
            ],
            16,
          ),
          { c: '#8a5a35', k: 'thread', px: P },
        ),
        carve(ball(15, 12), { c: '#a34a34', old: 0, px: P }, at(0, 232, 0, 1, 2, 1)),
      ]),
      kit.soft,
    );
    mesh(
      o,
      carve(
        turned(
          [
            [18.5, 50],
            [21, 70],
            [20, 126],
            [18, 140],
          ],
          18,
        ),
        { c: '#c2a066', k: 'tin', px: P },
      ),
      kit.tin,
    );
    return o;
  }
  /** never seen: only its shadow is */
  /** A hand for the light only. It lies flat over the bench, so its shadow is its own outline: fingers to the left, the thumb
   *  on the near side, and the point they close on at 0, 0. Long in z, because the eye sees the bench at a slant */
  private handFig() {
    const o = grp(this.S),
      m: N = new THREE.MeshBasicNodeMaterial(),
      flat = grp(o),
      add = (to: THREE.Object3D, g: THREE.BufferGeometry, x = 0, z = 0) => {
        const q = new THREE.Mesh(g, m);
        q.position.set(x, 0, z);
        q.castShadow = true;
        q.frustumCulled = false;
        to.add(q);
        return q;
      },
      // from 0, 0 to the left
      bone = (l: number, r: number, r2: number) => new THREE.CylinderGeometry(r2, r, l, 14).rotateZ(PI / 2).translate(-l / 2, 0, 0),
      knob = (r: number) => new THREE.SphereGeometry(r, 14, 10);
    // folded away to nothing in the picture, whole for the light
    m.positionNode = vec3(0, -9999, 0);
    m.castShadowPositionNode = positionLocal;
    flat.scale.set(1, 0.3, 2.1);
    const finger = (x: number, z: number, l1: number, l2: number, r: number) => {
      const a = grp(flat, x, 0, z),
        b = grp(a, -l1, 0, 0);
      add(a, knob(r * 1.08));
      add(a, bone(l1, r * 1.08, r));
      add(b, knob(r));
      add(b, bone(l2, r, r * 0.78));
      add(b, knob(r * 0.78), -l2);
      return [a, b] as const;
    };
    add(flat, knob(1).scale(98, 60, 72), 208, 8);
    add(flat, bone(230, 56, 50).rotateY(-0.42).translate(455, 0, 118));
    add(flat, bone(900, 190, 92).rotateY(-0.42).translate(1240, 0, 465));
    this.fingers = [
      finger(150, -6, 96, 78, 20),
      finger(140, -36, 104, 84, 20),
      finger(152, -62, 96, 78, 19),
      finger(178, -80, 74, 62, 16),
      finger(214, 58, 104, 84, 24),
    ];
    return o;
  }
  /** t seconds into it. The camera draws back, and goes on drawing back */
  private frame(t: number) {
    const { cam, car, sun } = this,
      // they come down out of the sky and bounce, once
      fall = 0.75,
      y = t < fall ? 34 * (1 - (t / fall) ** 2) : t < fall + 0.7 ? 14 * ((t - fall) / 0.7) * (1 - (t - fall) / 0.7) * 1.1 : 0,
      q = t < fall ? 0 : Math.exp(-(t - fall) * 5) * Math.sin((t - fall) * 26) * 0.18;
    car.root.position.set(CAR.x, y, CAR.z);
    car.root.rotation.set(t < fall ? 0.22 : -q * 0.5, 0.35, 0);
    car.hull.scale.set(1 - q * 0.4, 1 + q, 1);
    // they look at the floor, then round about them, then up
    const a = smooth(1.7, 2.3, t),
      b = smooth(2.9, 3.6, t),
      up = smooth(4.2, 5.4, t);
    car.dora.h.rotation.set(0.25 * a * (1 - b) - 0.55 * up, 0.9 * a * (1 - b) - 0.8 * b * (1 - up) + 0.1 * up, 0);
    car.enzo.h.rotation.set(-0.65 * up, -0.9 * a * (1 - b) + 1.0 * b * (1 - up), 0.1 * Math.sin(t * 2));
    for (const [w, k] of [
      [car.dora, 1],
      [car.enzo, -1],
    ] as const) {
      w.ears.forEach((e, i) => e.rotation.set(-0.1 + Math.sin(t * 2.2 + i) * 0.05 - 0.2 * up, (i ? 1 : -1) * -0.25, (i ? -1 : 1) * 0.34));
      w.tail.forEach((e, i) => e.rotation.set(-0.25, Math.sin(t * 2.4 * k - i * 0.8) * 0.16, 0));
      w.arms.forEach((e) => e.rotation.set(-0.1 - 0.5 * up, 0, 0));
    }
    car.dora.scarf.forEach((e, i) => e.rotation.set(i ? 0.12 : -0.8, 0.05 * Math.sin(t * 1.4 - i), 0));
    car.enzoRoot.position.set(0.3, 0.98, 1.12);
    // the camera: from eight metres off to a thousand
    const z = smooth(4.4, 13.5, t),
      far = Math.exp(Math.log(8.2) + (Math.log(1420) - Math.log(8.2)) * (z * 0.985 + 0.015 * smooth(13, 24, t))),
      an = 2.75 - 2.72 * smooth(1.5, 10.5, t),
      el = 0.16 + 0.5 * smooth(4.4, 8.5, t) - 0.31 * smooth(8, 14, t),
      cen = new V3(CAR.x, 1.6 + y * 0.8, CAR.z).lerp(new V3(110, 215, -190), smooth(0.6, 1, z));
    cam.position.set(cen.x + Math.sin(an) * Math.cos(el) * far, cen.y + Math.sin(el) * far, cen.z + Math.cos(an) * Math.cos(el) * far);
    cam.up.set(0, 1, 0);
    cam.lookAt(cen);
    // the shadow: it comes in from the right, open, goes over them once, closes on the brush, and lifts it over to where they lie
    const come = smooth(12.4, 15.2, t),
      over = smooth(13.2, 15.4, t) * (1 - smooth(15.9, 17.5, t)),
      grip = smooth(17.1, 17.9, t),
      lift = smooth(18.2, 22.6, t),
      hang = Math.sin(t * 0.9) * lift,
      L = this.A.copy(sun.position).sub(sun.target.position).normalize(),
      { brush, hand } = this;
    brush.position.set(655 - 400 * lift, 18 + 215 * lift + 5 * hang, 205 - 430 * lift);
    brush.scale.setScalar(0.72);
    brush.rotation.set(PI / 2 - 0.1 + lift * 0.95, 0, 1.42 - lift * 0.2 + 0.02 * hang);
    brush.updateMatrix();
    // held a good way up the same ray of light that goes through the brush, so that the two shadows meet
    hand.position
      .set(0, -60, 0)
      .applyMatrix4(brush.matrix)
      .addScaledVector(L, 330 / L.y);
    hand.position.x += 1250 * (1 - come) - 470 * over + 90 * (1 - grip) + 22 * Math.sin(t * 0.9) * (1 - grip);
    hand.position.z += 240 * (1 - come) - 215 * over + 26 * (1 - grip);
    hand.scale.setScalar(1.15);
    hand.rotation.set(0, 0.12 + 0.1 * (1 - come) - 0.16 * lift, 0);
    // open: spread. Closed: first finger and thumb meet, the others fold in behind
    const open = 1 - grip,
      wave = (i: number) => Math.sin(t * 1.7 - i * 0.7) * 0.05 * open;
    [
      [-0.16, 0.1, -0.12, 0.42],
      [-0.34, 0.08, -0.34, 1.0],
      [-0.56, 0.06, -0.55, 1.45],
      [-0.86, 0.05, -0.75, 1.7],
      [0.72, -0.2, 0.22, -0.62],
    ].forEach(([a0, b0, a1, b1], i) => {
      const [f, g] = this.fingers[i];
      f.rotation.y = a1 + (a0 - a1) * open + wave(i);
      g.rotation.y = b1 + (b0 - b1) * open + wave(i + 1);
    });
    // the light goes a little as it leans over them
    const dim = 1 - 0.32 * smooth(14.5, 17.5, t) + 0.12 * smooth(20, 23, t);
    this.uDim.value = dim;
    sun.intensity = 4.4 * dim;
    // wooden things do not blink. Mostly
    this.heads.forEach((h, i) => {
      const wink = i === 0 ? smooth(21.2, 21.45, t) * (1 - smooth(21.75, 22, t)) : 0;
      h.lids.forEach((l, j) => (l.rotation.x = [0.42, 1.0, 0.95, 0.55][i] * (1 - (j ? wink : 0)) - 0.75 * (j ? wink : 0)));
    });
    for (let i = 0; i < 260; i++) {
      const u = i * 0.618,
        w = (u + t * 0.012 * (0.5 + (i % 5) * 0.3)) % 1,
        s = 0.00115 * far * (0.5 + (i % 7) * 0.16);
      this.dust.setMatrixAt(
        i,
        this.M.makeScale(s, s, s).setPosition(
          cen.x + (((i * 0.7548) % 1) - 0.5) * far * 1.8 + Math.sin(t * 0.3 + i) * far * 0.02,
          cen.y + (w - 0.2) * far * 0.8,
          cen.z + (((i * 0.5698) % 1) - 0.6) * far * 1.4,
        ),
      );
    }
    this.dust.instanceMatrix.needsUpdate = true;
  }
  /** true when it has all been seen */
  draw(dt: number, aspect: number) {
    this.t += dt;
    if (Math.abs(this.cam.aspect - aspect) > 1e-3) {
      this.cam.aspect = aspect;
      this.cam.updateProjectionMatrix();
    }
    this.frame(this.t);
    this.pipe.render();
    return this.t > 25;
  }
  start() {
    this.t = 0;
  }
}
const rndOf = (x: number) => {
  const q = Math.sin(x * 12.9898) * 43758.5453;
  return q - Math.floor(q);
};
