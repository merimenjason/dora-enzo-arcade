// The Road Has Teeth: the picture. Grey shapes under a hard light and one gold: fire, coins, rings, the vein and her eyes.
// Drawing only; the rules are in lib/teeth-game.ts. Three.js on the WebGPU renderer, which falls back to WebGL 2 by itself.
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { DS, HALF, NEAR, SIDE, abs, clamp, grow, hump, lipY, place, smooth, spot, type Spot } from './teeth-road.js';
import { slipAngle } from './teeth-car.js';
import { carSpot, type Ev, type Game } from './teeth-game.js';
import { SERPENTS, type Who } from './teeth-world.js';
import { GOLD, POSES, carFig, gaze, headFig, rivalFig, type Pose, type RivalFig } from './teeth-figures.js';
import { HAZE, Skin, Sky, plateY } from './teeth-skin.js';
import { Eye } from './teeth-camera.js';
import type { Rival } from './teeth-rivals.js';
/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any; // a shader node
const { uniform, positionGeometry, vertexColor, vec3, float, mix, smoothstep, pass } = TSL as N,
  V3 = THREE.Vector3,
  PI = Math.PI,
  ek = (k: number, dt: number) => 1 - Math.exp(-k * dt),
  R0 = Math.random;
interface Bit {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  t: number;
  life: number;
  r: number;
  g: number;
  drag: number;
  sx: number;
  rx: number;
  ry: number;
}
interface Pool {
  m: THREE.InstancedMesh;
  cap: number;
  l: Bit[];
  soft: boolean;
}
interface Ring {
  o: THREE.Mesh;
  u: { value: number };
  t: number;
  life: number;
  size: number;
  v: number[];
}
interface Snap {
  S: number;
  d: number;
  psi: number;
  h: number;
  b: number;
  u: number;
  r: number[][];
}

export class TeethScene {
  eye = new Eye();
  private S = new THREE.Scene();
  private skin: Skin;
  private sky: Sky;
  private sun = new THREE.DirectionalLight('#fff3e0', 3.2);
  private fill = new THREE.HemisphereLight('#a9bfe8', '#6a7080', 1.2);
  private pipe: THREE.RenderPipeline;
  private car: ReturnType<typeof carFig>;
  private ghost: ReturnType<typeof carFig>;
  private figs = new Map<Who, RivalFig>();
  private kit: { car: THREE.Material; soft: THREE.Material };
  private glow: THREE.Material;
  private head = null as unknown as ReturnType<typeof headFig>;
  private neck: THREE.InstancedMesh;
  private trail: THREE.Matrix4[] = [];
  private smoke: Pool;
  private hot: Pool;
  private chips: Pool;
  private rings: Ring[] = [];
  private ringI = 0;
  private fire = new THREE.PointLight('#ffb040', 0, 30, 1.25);
  private mouthL = new THREE.PointLight('#ffb040', 0, 160, 1.2);
  private M = new THREE.Matrix4();
  private Q = new THREE.Quaternion();
  private A = new V3();
  private B = new V3();
  private C = new V3();
  private E = new THREE.Euler();
  private F = spot();
  private F2 = spot();
  private P = spot();
  private was: Snap | null = null;
  private now: Snap | null = null;
  private tick = -1;
  private game: Game | null = null;
  private I: Snap = { S: 0, d: 0, psi: 0, h: 0, b: 0, u: 0, r: [] };
  private pose: Pose = { ...POSES.wait };
  private ear = 0;
  private earV = 0;
  private side = 0;
  private sq = 0;
  private sqV = 0;
  private pv = 0;
  private low = 0;
  private day = 0;
  private em = 0;
  private es = 0;
  private knockT = 0;
  private spatT = 0;
  private slingT = 0;
  private slingDir = 1;
  private deck = -200;
  private spinA = 0;
  private fanA = 0;
  private mouthT = 0;
  ghostTrace: number[] | null = null;
  frames: number[] = [];

  static async create(canvas: HTMLCanvasElement) {
    const r = new THREE.WebGPURenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    await r.init();
    return new TeethScene(r, canvas);
  }
  private constructor(
    public R: THREE.WebGPURenderer,
    private canvas: HTMLCanvasElement,
  ) {
    const { S, sun, fill } = this;
    R.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    R.shadowMap.enabled = true;
    R.shadowMap.type = THREE.PCFSoftShadowMap;
    R.toneMapping = THREE.NeutralToneMapping;
    R.toneMappingExposure = 1.05;
    S.fog = new THREE.Fog(HAZE.night.clone(), 160, 1500);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.radius = 2;
    sun.shadow.bias = -0.0008;
    sun.shadow.normalBias = 0.12;
    const c = sun.shadow.camera;
    c.left = -62;
    c.right = 62;
    c.top = 62;
    c.bottom = -62;
    c.near = 10;
    c.far = 420;
    S.add(sun, sun.target, fill);
    this.skin = new Skin(S);
    this.sky = new Sky(S, this.skin.uLow, this.skin.uDay);
    this.head = headFig(S);
    const carM: N = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.42 }),
      soft: N = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.9 });
    for (const m of [carM, soft]) m.emissiveNode = vertexColor().rgb.mul(mix(0.13, 0.3, this.skin.uLow));
    this.kit = { car: carM, soft };
    this.glow = new THREE.MeshBasicNodeMaterial({ color: GOLD.clone().multiplyScalar(1.7) });
    const flameM: N = new THREE.MeshBasicNodeMaterial({ transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide }),
      y = positionGeometry.z;
    flameM.colorNode = mix(vec3(3.4, 2.7, 1.3), vec3(GOLD.r, GOLD.g * 0.7, 0.01).mul(2.2), smoothstep(0.0, 0.8, y));
    flameM.opacityNode = float(1)
      .sub(smoothstep(0.45, 1, y))
      .mul(0.95);
    this.car = carFig(S, this.kit, flameM);
    this.car.root.add(this.fire);
    this.fire.position.set(0, 1.4, 3.4);
    S.add(this.mouthL);
    {
      const gm: N = new THREE.MeshBasicNodeMaterial({ transparent: true, opacity: 0.22, depthWrite: false, color: '#dfe8f6' });
      this.ghost = carFig(S, { car: gm, soft: gm }, gm);
      this.ghost.root.visible = false;
      this.ghost.root.traverse((o) => {
        o.castShadow = o.receiveShadow = false;
      });
    }
    this.neck = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(17, 17, 13, 14).rotateX(PI / 2),
      new THREE.MeshStandardNodeMaterial({ color: '#7d8490', roughness: 0.8, flatShading: true }),
      46,
    );
    this.neck.frustumCulled = false;
    this.neck.count = 0;
    S.add(this.neck);
    const pool = (geo: THREE.BufferGeometry, m: THREE.Material, cap: number, shadow = false, isSoft = false): Pool => {
      const q = new THREE.InstancedMesh(geo, m, cap);
      q.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      q.frustumCulled = false;
      q.castShadow = shadow;
      q.count = 0;
      S.add(q);
      return { m: q, cap, l: [], soft: isSoft };
    };
    this.smoke = pool(
      new THREE.IcosahedronGeometry(1, 2),
      new THREE.MeshStandardNodeMaterial({ color: '#dfe3ea', roughness: 1, emissive: '#3a3f48' }),
      380,
      false,
      true,
    );
    this.hot = pool(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicNodeMaterial({ color: GOLD.clone().multiplyScalar(1.9) }), 420);
    this.chips = pool(
      new THREE.TetrahedronGeometry(1),
      new THREE.MeshStandardNodeMaterial({ color: '#cfd4dc', flatShading: true }),
      90,
      true,
    );
    for (let i = 0; i < 6; i++) {
      const m: N = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }),
        u = uniform(0);
      m.colorNode = vec3(GOLD.r, GOLD.g, GOLD.b).mul(2);
      m.opacityNode = u;
      const o = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 64), m);
      o.visible = false;
      o.frustumCulled = false;
      S.add(o);
      this.rings.push({ o, u, t: 9, life: 1, size: 1, v: [0, 0, 0] });
    }
    this.pipe = new THREE.RenderPipeline(R);
    const sp = pass(S, this.eye.cam),
      col = sp.getTextureNode();
    this.pipe.outputNode = col.add(bloom(col, 0.42, 0.35, 1.0));
    this.resize();
  }
  get backend() {
    return (this.R.backend as N).isWebGPUBackend ? 'webgpu' : 'webgl2';
  }
  resize() {
    const w = this.canvas.clientWidth || innerWidth,
      h = this.canvas.clientHeight || innerHeight;
    this.R.setSize(w, h, false);
    this.eye.cam.aspect = w / h;
    this.eye.cam.updateProjectionMatrix();
  }
  dispose() {
    this.R.setAnimationLoop(null);
    this.R.dispose();
  }
  private fig(w: Who) {
    let f = this.figs.get(w);
    if (!f) {
      f = rivalFig(this.S, w, this.kit, this.glow);
      this.figs.set(w, f);
    }
    return f;
  }

  /** a new race */
  setGame(g: Game) {
    this.game = g;
    this.was = this.now = null;
    this.tick = -1;
    const t = g.t,
      P = g.b.P.slice(),
      look = SERPENTS[g.race.serpent];
    let lo = Infinity;
    for (let i = 0; i < t.n; i++) lo = Math.min(lo, P[i * 3 + 1]);
    // the cloud sea lies where it hides what is wet and shows what is dry
    this.deck = lo - 75;
    if (look.deck === 'mid') {
      let best = 1e9;
      for (let y = lo; y < lo + 420; y += 5) {
        let bad = 0;
        for (let i = 0; i < t.n; i += 3) {
          const h = P[i * 3 + 1];
          if (t.wet[i] && !t.arch[i]) bad += h > y - 14 ? 1 : 0;
          else if (abs(t.p[i]) < 0.2 && !t.arch[i]) bad += h < y + 14 ? 1 : 0;
        }
        if (bad < best) {
          best = bad;
          this.deck = y;
        }
      }
    }
    this.skin.lay(g.b, look);
    this.sky.uDeck.value = this.deck;
    this.sky.plant(P, t.n, this.deck, g.index);
    this.eye.reset(g.h);
    for (const [w, f] of this.figs) f.root.visible = g.race.foes.includes(w);
    for (const w of g.race.foes) this.fig(w);
    for (const q of [this.smoke, this.hot, this.chips]) q.l = [];
    this.trail = [];
    this.neck.count = 0;
    this.mouthT = 0;
    this.low = 0;
    this.day = g.race.day ? 1 : 0;
    this.pose = { ...POSES.wait };
    this.spinA = 0;
    this.head.head.scale.setScalar(look.girth);
    this.head.lids.forEach((e) => e.scale.set(1, look.fin === 'rag' ? 0.72 : 1, 1));
    for (const [k, o] of Object.entries(this.car.parts)) {
      const n = g.fit[k as 'burner'] ?? 0;
      o.visible = n > 0;
      o.scale.setScalar(n > 1 ? 1.28 : 1);
    }
  }
  /** draw everything once so that nothing has to be built in the middle of a race */
  async warm(g: Game) {
    this.setGame(g);
    for (const p of [this.smoke, this.hot, this.chips]) {
      p.m.count = 1;
      p.m.setMatrixAt(0, this.M.makeScale(1e-4, 1e-4, 1e-4));
    }
    this.neck.count = 1;
    this.neck.setMatrixAt(0, this.M.makeScale(1e-4, 1e-4, 1e-4));
    for (const r of this.rings) r.o.visible = true;
    this.ghost.root.visible = true;
    await this.R.compileAsync(this.S, this.eye.cam);
    for (let i = 0; i < 4; i++) {
      await new Promise(requestAnimationFrame);
      this.render(0.001, 1);
      for (const r of this.rings) r.o.visible = i < 2;
    }
    this.neck.count = 0;
    this.ghost.root.visible = false;
    this.was = this.now = null;
    this.tick = -1;
  }

  // ---------------------------------------------------------------- one frame. a is how far between the last tick and the next
  render(dt: number, a = 1) {
    const g = this.game;
    if (!g) return;
    const { I, skin, eye } = this,
      now = performance.now() / 1000,
      c = g.c,
      b = g.b,
      t = g.t,
      flying = !!g.fly;
    const snap = (): Snap => ({
      S: g.S,
      d: g.d,
      psi: g.psi,
      h: g.h,
      b: slipAngle(c),
      u: g.hop ? g.hop.t / g.hop.T : 0,
      r: g.rivals.map((r) => [r.s, r.d, r.h, r.psi, r.spin]),
    });
    if (!this.now) this.now = this.was = snap();
    if (g.tick !== this.tick) {
      this.was = this.now;
      this.now = snap();
      this.tick = g.tick;
    }
    const w = this.was!,
      n = this.now;
    if (abs(n.S - w.S) > 60) this.was = n;
    const mixy = (x: number, y: number) => x + (y - x) * a;
    for (const k of ['S', 'd', 'psi', 'h', 'b'] as const) I[k] = mixy(w[k], n[k]);
    I.u = g.hop ? mixy(n.u >= w.u ? w.u : 0, n.u) : 0;
    I.r = n.r.map((r, i) => r.map((v, k) => mixy(w.r[i][k], v)));
    if (!flying) {
      const j = Math.min(t.n - 1, Math.min(t.n - 2, ((g.S / DS) | 0) + 3) + ((NEAR / DS) | 0));
      grow(b, g.S, j, t.n - 1);
      hump(b, j, t.n - 1);
    }
    skin.send(b);
    skin.uS.value = I.S;
    skin.uT.value = g.time;
    skin.uRoar.value += ((g.rearing && b.amp < 1 ? 1 : 0) + (g.chase?.on ? 0.25 : 0) - skin.uRoar.value) * ek(3, dt);
    const wantStreak = flying ? 0 : (clamp((g.vd - 58) / 45, 0, 1) + (g.boost > 0 ? 0.35 : 0) + g.tow * 0.3) * (eye.wild ? 1 : 0.7);
    skin.uStreak.value += (wantStreak - skin.uStreak.value) * ek(5, dt);
    skin.uCold.value += ((g.boost > 0 ? 0 : 1) - skin.uCold.value) * ek(9, dt);
    this.drawCar(g, dt, now);
    g.rivals.forEach((r, i) => this.drawRival(g, r, i, dt, now));
    this.drawHead(g, dt, now);
    this.drawGhost(g);
    const lift = plateY(t, I.S, I.d);
    if (flying) eye.leap(g, dt, now);
    else eye.follow(g, { S: I.S, d: I.d, psi: I.psi, h: I.h, b: I.b, u: I.u, lift: lift + lipY(I.d) * 0.6 }, dt, now);
    if (!flying) eye.walk(this.F, Math.min(dt || 0.016, 0.05), now);
    this.pools(dt);
    this.drawRings(dt);
    this.light(g, dt);
    this.pipe.render();
  }
  private basis(o: THREE.Object3D, f: Spot) {
    this.M.makeBasis(this.A.set(f.bx, f.by, f.bz), this.B.set(f.nx, f.ny, f.nz), this.C.set(-f.tx, -f.ty, -f.tz));
    o.position.set(f.x, f.y, f.z);
    o.quaternion.setFromRotationMatrix(this.M);
  }
  private light(g: Game, dt: number) {
    const { sun, fill, skin, eye } = this,
      throat = g.t.tags.throat,
      inside = !!throat && !g.fly && g.S > throat[0] - 40,
      dy = eye.cam.position.y - this.deck,
      under = this.deck > -1e5 && SERPENTS[g.race.serpent].deck === 'mid' && !g.fly ? smooth(16, -20, dy) : 0,
      low = Math.max(under, inside ? 1 : 0);
    this.low += (low - this.low) * ek(6, dt);
    this.day += ((g.race.day || (g.race.chase && g.fly) ? 1 : 0) - this.day) * ek(1.2, dt);
    skin.uLow.value = this.low * (g.race.day ? 0.8 : 1);
    skin.uDay.value = this.day;
    // going through the clouds the air thickens but the road stays in sight, 140 m of it at the worst
    const thick = SERPENTS[g.race.serpent].deck === 'mid' ? clamp(1 - abs(dy) / 34, 0, 1) : 0,
      fog = this.S.fog as THREE.Fog;
    fog.color
      .copy(HAZE.night)
      .lerp(HAZE.day, this.day)
      .lerp(HAZE.low, this.low)
      .lerp(HAZE.cloud, thick * 0.6);
    fog.near = 160 - 125 * thick;
    fog.far = (1500 - this.low * 800) * (1 - thick) + 330 * thick;
    sun.intensity = 3.7 - this.low * 2.5 + this.day * 0.5;
    fill.intensity = 1.2 - this.low * 0.45 + this.day * 0.7;
    sun.target.position.copy(this.car.root.position);
    sun.position.copy(this.car.root.position).addScaledVector(this.sky.sunDir, 210);
    sun.target.updateMatrixWorld();
    this.sky.follow(eye.cam.position);
  }

  // ---------------------------------------------------------------- the two of them
  private drawCar(g: Game, dt: number, now: number) {
    const { I, car, F } = this,
      c = g.c,
      flying = !!g.fly;
    this.sqV += (-this.sq * 420 - this.sqV * 17) * dt;
    this.sq += this.sqV * dt;
    const lp = lipY(I.d),
      x = -I.d * SIDE,
      lift = g.hop ? 0 : plateY(g.t, I.S, I.d);
    if (g.fly) Object.assign(F, g.fly);
    else carSpot(g, I.S, x, I.h + lp + lift, F, g.hop ? I.u : undefined);
    this.basis(car.root, F);
    const tilt = abs(I.d) > HALF && !g.hop ? Math.sign(I.d) * -Math.atan((abs(I.d) - HALF) * 1.9) * 0.8 : 0,
      spinning = g.spin > 0;
    this.spinA = spinning ? g.spinDir * PI * 2 * smooth(0, 1, 1 - g.spin / 0.8) : 0;
    car.root.rotateY(I.psi + this.spinA);
    if (tilt) car.root.rotateZ(tilt);
    if (g.fly) {
      const u = g.stateT;
      car.root.rotateX(clamp(g.fly.vy * 0.012, -0.32, 0.3));
      if (g.state === 'leap' && g.won) car.root.rotateX(smooth(1.25, 2.6, u) * -PI * 2);
      car.root.rotateZ(-g.fly.side * 0.5);
    } else {
      if (lift > 0) car.root.rotateX(0.2 * smooth(0, 2, lift));
      car.root.rotateX(g.pit > 0 ? -0.5 * Math.sin((1 - g.pit / 0.95) * PI * 2) : clamp(g.vh * 0.008, -0.22, 0.16) * (g.h > 0.3 ? 1 : 0));
    }
    const scream = g.over > 0 && !g.walled ? 1 : 0,
      wob = clamp(-c.ay * 0.011, -0.2, 0.2) + scream * Math.sin(now * 74) * 0.045;
    car.hull.rotation.set(clamp(-c.ax * 0.006, -0.1, 0.1) + (g.boost > 0 ? 0.05 : 0), 0, wob - (g.drift ? g.drift * 0.07 : 0));
    car.hull.position.y = this.sq * 0.8;
    car.hull.scale.set(1 - this.sq * 0.45, 1 + this.sq, 1 - this.sq * 0.2);
    const fat = g.fit.tyres ? 1.35 + 0.35 * g.fit.tyres : 1;
    car.wheels.forEach((q, i) => {
      q.s.rotation.y = i < 2 ? clamp(c.delta * 1.5 + (g.drift ? -g.drift * 0.35 : 0), -0.7, 0.7) : 0;
      q.m.rotation.x = -c.wheelRot * 0.8;
      q.s.position.y = (i < 2 ? 0.4 : 0.47) + (g.h > 0.4 || g.hop ? -0.12 : 0);
      if (i > 1) q.m.scale.set(fat, 1 + (fat - 1) * 0.18, 1 + (fat - 1) * 0.18);
    });
    this.riders(g, dt, now);
    const air = g.h > 1 || g.hop || flying;
    this.fanA += ((air && g.fit.fan ? 1 : 0.06) - this.fanA) * ek(11, dt);
    car.fan.forEach((b, i) => {
      const q = (i - 3) / 3;
      b.rotation.set(0.35 + (1 - this.fanA) * 1.1, 0, -q * 1.3 * this.fanA + Math.sin(now * 19 + i) * 0.05 * this.fanA);
    });
    car.bell.rotation.set(Math.sin(now * 11) * 0.12 + clamp(c.ax * 0.03, -0.5, 0.5), 0, clamp(-c.ay * 0.05, -0.8, 0.8));
    const bst = g.boost > 0 ? 0.9 + g.boostN * 0.55 + Math.max(0, 0.25 - g.boostT) * 7 : 0,
      fl = 0.35 + g.heat * 1.15 + bst + g.charge * (g.drift ? 0.3 : 0);
    car.flames.forEach((f, i) => {
      const j = 1 + Math.sin(now * 71 + i * 2) * 0.14 + Math.sin(now * 113) * 0.08,
        q = 0.75 + g.heat * 0.45 + bst * 0.22;
      f.scale.set(q, q, Math.max(0.01, fl * j * (spinning ? 0.2 : 1)));
      if (i > 1) {
        f.visible = !!g.fit.burner;
        const n = g.fit.burner ?? 0;
        f.scale.set(q * (0.85 + 0.15 * n), q * (0.85 + 0.15 * n), f.scale.z * (0.75 + 0.1 * n));
      }
    });
    this.fire.intensity = 2 + g.heat * 2.5 + bst * 2.6;
    if (g.state !== 'play') {
      this.skin.skid(0, 0, 0, false, 0);
      this.skin.skid(1, 0, 0, false, 0);
      return;
    }
    // ---- what comes off the wheels
    const world = (lx: number, ly: number, lz: number) => {
        this.A.set(lx, ly, lz).applyQuaternion(car.root.quaternion);
        return { x: F.x + this.A.x, y: F.y + this.A.y, z: F.z + this.A.z };
      },
      vx = F.tx * g.vd,
      vy = F.ty * g.vd,
      vz = F.tz * g.vd,
      ground = I.h < 0.3 && !g.hop && g.pit <= 0,
      slide = ground && (!!g.drift || abs(I.b) > 0.17 || spinning),
      wet = g.t.wet[(g.S / DS) | 0];
    for (const w of [0, 1]) {
      const lx = w ? 0.98 : -0.98,
        sx = x + Math.sin(I.psi) * 1.2 + Math.cos(I.psi) * lx,
        ss = I.S - Math.cos(I.psi) * 1.2 + Math.sin(I.psi) * lx;
      this.skin.skid(w, ss, sx, slide || (ground && g.boostT > 0 && g.boostT < 0.25), g.time);
    }
    this.em += dt * (slide ? 130 + scream * 110 : wet && ground ? 26 : 0);
    while (this.em > 1) {
      this.em--;
      const w = R0() < 0.5 ? -1 : 1,
        p = world(w * 0.98, 0.25, 1.45),
        k = 0.88,
        o = -g.drift * -(5 + R0() * 9) + (R0() - 0.5) * 3,
        up = 1 + R0() * 4 + (wet ? 3 : 0);
      this.spawn(this.smoke, {
        ...p,
        vx: vx * k + F.nx * up + F.bx * o,
        vy: vy * k + F.ny * up + F.by * o,
        vz: vz * k + F.nz * up + F.bz * o,
        r: 0.16 + R0() * R0() * 0.5 + g.tier * 0.06 + scream * 0.2,
        life: 0.55 + R0() * 0.4,
        drag: 2.2,
        g: wet ? 16 : 0,
      });
    }
    if (g.drift && ground && g.tier) {
      this.es += dt * (30 + g.tier * 45 + scream * 90);
      while (this.es > 1) {
        this.es--;
        const w = R0() < 0.5 ? -1 : 1,
          p = world(w, 0.12, 1.3),
          u = 4 + R0() * 6 + g.tier * 2,
          o = (R0() - 0.5) * 9 + g.drift * 3;
        this.spawn(this.hot, {
          ...p,
          vx: vx * 0.72 + F.nx * u + F.bx * o,
          vy: vy * 0.72 + F.ny * u + F.by * o,
          vz: vz * 0.72 + F.nz * u + F.bz * o,
          r: 0.07 + g.tier * 0.035,
          life: 0.25 + R0() * 0.25,
          sx: 0.022,
          drag: 1.2,
          g: 14,
        });
      }
    }
    if (g.vein)
      for (let i = 0; i < 1; i++) {
        const p = world((R0() - 0.5) * 2, 0.15, 1.6),
          u = 3 + R0() * 5,
          o = (R0() - 0.5) * 7;
        this.spawn(this.hot, {
          ...p,
          vx: vx * 0.6 + F.nx * u + F.bx * o,
          vy: vy * 0.6 + F.ny * u + F.by * o,
          vz: vz * 0.6 + F.nz * u + F.bz * o,
          r: 0.09,
          life: 0.35,
          sx: 0.02,
          g: 9,
        });
      }
    if (abs(I.d) > HALF + 0.15 && I.h < 0.5 && !g.hop)
      for (let i = 0; i < 2; i++) {
        const p = world(-Math.sign(I.d) * 0.95, 0.2, (R0() - 0.5) * 2.6);
        this.spawn(g.walled ? this.hot : this.chips, {
          ...p,
          vx: vx * 0.7 + F.nx * 7 * R0() + (R0() - 0.5) * 6,
          vy: vy * 0.7 + F.ny * 7 * R0() + 2,
          vz: vz * 0.7 + F.nz * 7 * R0() + (R0() - 0.5) * 6,
          r: 0.1 + R0() * 0.12,
          life: 0.45,
          g: 20,
        });
      }
  }
  private riders(g: Game, dt: number, now: number) {
    const { car, pose } = this,
      c = g.c;
    this.knockT = Math.max(0, this.knockT - dt);
    this.spatT = Math.max(0, this.spatT - dt);
    this.slingT = Math.max(0, this.slingT - dt);
    let want: Pose = POSES.drive,
      dir = g.drift || 1;
    if (g.state === 'ready') want = POSES.wait;
    else if (g.fly) want = g.won ? POSES.won : g.state === 'over' ? POSES.lost : POSES.air;
    else if (g.state === 'over') want = POSES.lost;
    else if (g.spin > 0) {
      want = POSES.spin;
      dir = g.spinDir;
    } else if (g.pit > 0) want = POSES.fall;
    else if (this.spatT > 0) want = POSES.spat;
    else if (this.knockT > 0) want = POSES.knock;
    else if (g.hop) want = POSES.hop;
    else if (g.drift) want = g.over > 0 && !g.walled ? POSES.scream : POSES.slide;
    else if (g.h > 1.2) want = POSES.air;
    else if (this.slingT > 0) {
      want = POSES.sling;
      dir = this.slingDir;
    } else if (g.boost > 0) want = POSES.boost;
    else if (g.tow > 0.25) want = POSES.tow;
    else if (g.chase?.on && g.chase.gap < 60) want = POSES.flee;
    const st = c.steerIn,
      lean = want.lean * dir + (want === POSES.drive || want === POSES.boost ? clamp(st * 0.25, -0.25, 0.25) : 0);
    pose.lean += (lean - pose.lean) * ek(12, dt);
    pose.look += (want.look * dir - pose.look) * ek(9, dt);
    for (const k of ['crouch', 'arms', 'back', 'nod', 'float', 'shake', 'hop'] as const)
      pose[k] += (want[k] - pose[k]) * ek(k === 'back' ? 9 : 11, dt);
    const side = clamp(c.ay * 0.05, -1, 1),
      target = clamp(
        -(g.vd - this.pv) * 0.02 +
          0.35 +
          g.vd * 0.0035 +
          (g.boost > 0 ? 0.4 : 0) +
          pose.crouch * 0.5 -
          clamp(g.vh * 0.012, -0.7, 0.5) -
          (g.pit > 0 || g.hop ? 0.6 : 0),
        -0.7,
        1.35,
      );
    this.pv += (g.vd - this.pv) * 0.2;
    this.earV += ((target - this.ear) * 160 - this.earV * 9) * Math.min(dt, 0.03);
    this.ear += this.earV * Math.min(dt, 0.03);
    this.side += (side - this.side) * ek(7, dt);
    const jit = Math.sin(now * 61) * 0.05 * pose.shake,
      hop = Math.abs(Math.sin(now * 9)) * 0.22 * pose.hop;
    for (const [who, k] of [
      [car.dora, 1],
      [car.enzo, 1.25],
    ] as const) {
      who.ears.forEach((e, i) => {
        const s = i ? 1 : -1;
        e.rotation.set(
          this.ear * k + Math.sin(now * 31 + i) * 0.03 * Math.min(1, g.vd / 60) + jit * 2,
          s * -0.25,
          -s * 0.34 - this.side * 0.5,
        );
      });
      who.tail.forEach((q, i) => {
        q.rotation.set(
          -0.25 + this.ear * 0.18 + Math.sin(now * 9 - i) * 0.08 + pose.float * 0.25,
          this.side * -0.4 + Math.sin(now * 7 - i * 0.8) * (0.12 + 0.25 * pose.hop),
          0,
        );
      });
      who.arms.forEach((q, i) => {
        const s = i ? 1 : -1;
        q.rotation.set(
          -0.1 - pose.arms * (pose.arms > 0 ? 1.9 : 0.8) + Math.sin(now * 21 + i * 2) * 0.35 * Math.max(0, pose.arms),
          0,
          s * -0.35 * Math.max(0, pose.arms),
        );
      });
    }
    const D = car.dora,
      Z = car.enzo;
    D.h.rotation.set(-0.06 + pose.nod + pose.back * -0.25 + jit, st * 0.34 + pose.look * 0.5, -st * 0.12);
    D.b.rotation.set(pose.back * 0.22 - pose.crouch * 0.22, 0, -this.side * 0.16 + st * 0.12);
    D.b.position.y = -pose.crouch * 0.16 + hop;
    D.b.scale.set(0.92, 0.92 * (1 - pose.crouch * 0.12 + this.sq * 0.6), 0.92);
    // Enzo hangs out into the bend while the slide lasts, floats off the plate in the air, kicks at rivals
    const R = car.enzoRoot;
    R.position.set(
      -pose.lean * 0.95,
      0.98 - abs(pose.lean) * 0.28 + pose.float * 0.34 + hop * 1.4 - pose.crouch * 0.1,
      1.12 + pose.back * 0.2,
    );
    R.rotation.set(pose.back * 0.35 - pose.crouch * 0.35 - pose.float * 0.2, pose.lean * 0.5, pose.lean * 0.98 + jit);
    Z.h.rotation.set(pose.nod * 0.8, pose.lean * 0.2 + (this.pose.look > 2 ? pose.look : pose.look * 0.3), -pose.lean * 0.5);
    Z.b.scale.set(0.86, 0.86 * (1 + this.sq * 0.9 + pose.float * 0.08), 0.86);
  }
  private drawGhost(g: Game) {
    const G = this.ghost,
      tr = this.ghostTrace;
    G.root.visible = !!tr && g.state === 'play' && g.time > 0.3;
    if (!tr || !G.root.visible) return;
    const q = (g.time * 60) / 8 - 1,
      i = clamp(Math.floor(q), 0, tr.length / 2 - 2),
      f = clamp(q - i, 0, 1),
      s = tr[i * 2] + (tr[i * 2 + 2] - tr[i * 2]) * f,
      d = (tr[i * 2 + 1] + (tr[i * 2 + 3] - tr[i * 2 + 1]) * f) / 20;
    if (abs(s - g.S) < 5 || s >= g.t.len - 8) {
      G.root.visible = false;
      return;
    }
    this.basis(G.root, place(g.b, s, -d * SIDE, lipY(d) + 0.05, this.P));
    G.flames.forEach((o) => {
      o.visible = false;
    });
  }

  // ---------------------------------------------------------------- the others
  private drawRival(g: Game, r: Rival, i: number, dt: number, now: number) {
    const f = this.fig(r.who),
      [s, d, h, psi, spin] = this.I.r[i],
      q = place(g.b, s, -d * SIDE, h, this.F2);
    f.root.visible = !(r.gone && !g.fly) && r.off < 1.6;
    this.basis(f.root, q);
    if (r.done) {
      const u = r.off;
      f.root.position.addScaledVector(this.A.set(q.tx, q.ty, q.tz), u * 60);
      f.root.position.y += u * 10 - u * u * 16;
    }
    f.root.rotateY(psi + spin);
    if (r.out > 0) f.root.rotateZ(Math.sin(r.out * 9) * 0.5 * r.tumble);
    f.root.rotateZ(Math.sin(now * 17) * 0.09 * r.wob);
    f.root.rotateX(clamp(r.vh * 0.012, -0.3, 0.3));
    f.root.scale.setScalar(r.k.size);
    f.wheels.forEach((w, k) => {
      w.m.rotation.x = -s / 0.9;
      w.s.rotation.y = k < 2 ? Math.sin(now * 11) * 0.4 * r.wob + r.dv * 0.06 : 0;
    });
    const near = clamp(1 - abs(r.gap) / 26, 0, 1);
    f.head.rotation.y += (gaze((this.I.d - d) * SIDE, this.I.S - s, psi + spin) * (r.gap > 60 ? 0.3 : 1) - f.head.rotation.y) * ek(7, dt);
    f.tick({ t: now + i * 3.7, fan: r.fan, knocked: clamp(r.out, 0, 1), near, mood: r.look });
    f.hull.position.y = abs(Math.sin(now * 13 + i)) * 0.05;
    if (f.lamp) f.lamp.intensity = 6 + this.low * 60;
    if (h < 0.4 && !r.gone && (abs(psi) > 0.5 || r.boost > 0) && R0() < dt * 34 && g.state === 'play')
      this.spawn(r.boost > 0 ? this.hot : this.smoke, {
        x: q.x - q.tx * 2,
        y: q.y - q.ty * 2 + 0.5,
        z: q.z - q.tz * 2,
        vx: q.tx * r.v * 0.6,
        vy: q.ty * r.v * 0.6 + 2,
        vz: q.tz * r.v * 0.6,
        r: r.boost > 0 ? 0.3 : 0.55,
        life: 0.6,
        drag: 2.4,
      });
  }
  // ---------------------------------------------------------------- her head
  private drawHead(g: Game, dt: number, now: number) {
    const { head, jaw } = this.head,
      t = g.t,
      look = SERPENTS[g.race.serpent],
      sc = look.girth,
      P = this.P,
      L = this.mouthL;
    L.intensity = 0;
    head.scale.setScalar(
      g.race.chase || g.state === 'ready' || g.state === 'play' ? sc : sc + (1 - sc) * smooth(0, 0.5, g.state === 'over' ? 1 : g.stateT),
    );
    if (g.state === 'ready' && this.eye.k > 0.02) {
      // behind the two of them, while they wait, she comes up out of the cloud. They have not noticed
      const f = this.F,
        an = 0.55,
        vx = -(f.tx * Math.cos(an) + f.bx * Math.sin(an)),
        vz = -(f.tz * Math.cos(an) + f.bz * Math.sin(an)),
        l = Math.hypot(vx, vz) || 1,
        x = vx / l,
        z = vz / l,
        far = 140 * sc,
        side = 27 * sc,
        up = -170 * (1 - smooth(0, 1, this.eye.k)) + 8 * sc + Math.sin(now * 0.7) * 3,
        sway = Math.sin(now * 0.43) * 0.16,
        q: Spot = {
          x: f.x + x * far + z * side,
          y: f.y + up,
          z: f.z + z * far - x * side,
          tx: -x * Math.cos(sway) - z * Math.sin(sway),
          ty: 0,
          tz: -z * Math.cos(sway) + x * Math.sin(sway),
          nx: 0,
          ny: 1,
          nz: 0,
          bx: 0,
          by: 0,
          bz: 0,
        };
      q.bx = -q.tz;
      q.bz = q.tx;
      head.visible = true;
      this.basis(head, q);
      jaw.rotation.x = -0.12 - 0.3 * smooth(-0.2, 1, Math.sin(now * 0.55));
      const M = new THREE.Matrix4(),
        Q = new THREE.Quaternion(),
        ax = new V3(1, 0, 0);
      for (let i = 0; i < 24; i++) {
        const b = i * 9.5 * sc,
          dn = Math.pow(i / 24, 2) * 190;
        Q.copy(head.quaternion).multiply(
          new THREE.Quaternion().setFromAxisAngle(ax, Math.atan2(Math.pow(i / 24, 1) * 2 * 190, 24 * 9.5 * sc)),
        );
        this.neck.setMatrixAt(
          i,
          M.compose(new V3(q.x - q.tx * (b + 8), q.y - 14 * sc - dn, q.z - q.tz * (b + 8)), Q, new V3(sc, sc, sc * 1.3)),
        );
      }
      this.neck.count = 24;
      this.neck.instanceMatrix.needsUpdate = true;
      return;
    }
    if (g.race.chase) {
      const q = g.chase;
      head.visible = !!q || !!g.fly;
      if (!head.visible) {
        this.neck.count = 0;
        return;
      }
      if (g.fly) {
        const u = g.state === 'over' ? 1 : smooth(0.9, 2.2, g.stateT);
        head.visible = u > 0.02;
        place(g.b, t.len - 150, 0, 0, P);
        this.basis(head, P);
        head.position.y += -120 + 150 * u + Math.sin(now * 1.3) * 2;
        jaw.rotation.x = -0.12;
        this.neck.count = 0;
        return;
      } // she has had her fun, and watches you go
      const end = t.tags.throat[0];
      let s: number, up: number, open: number;
      if (q!.on) {
        s = this.I.S - 26 - q!.gap;
        up = (21 + 12 * smooth(20, 95, q!.gap)) * sc + 2;
        open = 0.5 + 0.35 * smooth(80, 20, q!.gap) + Math.sin(now * 5) * 0.06;
        place(g.b, Math.max(2, s), 0, up, P);
        this.basis(head, P);
        this.mouthT = 0;
        L.position.copy(head.position);
        L.intensity = 60 * smooth(90, 20, q!.gap);
      } else {
        // over your head, down the road, and round with her mouth open
        this.mouthT += dt;
        const u = smooth(0, 1.9, this.mouthT),
          s1 = end + 16;
        s = this.I.S - 30 + (s1 - this.I.S + 30) * u;
        up = 33 * sc + 2 + 34 * Math.sin(u * PI) - 5 * sc * u;
        open = 0.5 + 0.3 * smooth(0.5, 1, u);
        place(g.b, clamp(s, 2, t.len - 6), 0, up, P);
        this.basis(head, P);
        head.rotateY(PI * smooth(0.45, 0.8, u));
        head.rotateX(0.34 * smooth(0.6, 1, u));
        L.position.copy(head.position).addScaledVector(this.A.set(P.nx, P.ny, P.nz), -16);
        L.intensity = 320 * smooth(0.5, 1, u);
        if (this.I.S > end - 36 * sc) {
          head.visible = false;
          this.neck.count = 0;
          this.trail = [];
        }
      }
      jaw.rotation.x = -open;
      if (!head.visible) {
        this.neck.count = 0;
        return;
      }
      const M = new THREE.Matrix4().compose(head.position.clone(), head.quaternion.clone(), new V3(sc, sc, sc));
      this.trail.unshift(M);
      if (this.trail.length > 230) this.trail.pop();
      let c = 0;
      for (let i = 6; i < this.trail.length && c < 46; i += 5) {
        const m = this.trail[i].clone();
        m.multiply(new THREE.Matrix4().makeTranslation(0, -14, 8));
        this.neck.setMatrixAt(c++, m);
      }
      this.neck.count = q!.on ? 0 : c;
      this.neck.instanceMatrix.needsUpdate = true;
      return;
    }
    head.visible = true;
    this.neck.count = 0;
    const out = g.state === 'over' && g.fly ? 1 : g.state === 'leap' ? smooth(0.42, 1.05, g.stateT) : 0;
    place(g.b, t.len - 66 + 59 * out, 0, 0, P);
    this.basis(head, P);
    head.position.addScaledVector(this.B.set(P.nx, P.ny, P.nz), -11 * (1 - out));
    const near = g.fly ? 1 : this.skin.uRoar.value;
    jaw.rotation.x =
      g.state === 'leap'
        ? -0.75 * smooth(0, 0.7, g.stateT) * (g.stateT > 1.1 ? Math.max(0, 1 - (g.stateT - 1.1) * 16) : 1) - 0.04
        : -0.1 - near * 0.4;
  }

  // ---------------------------------------------------------------- loose things: smoke, sparks, chips, rings
  private spawn(p: Pool, o: Partial<Bit> & { x: number; y: number; z: number; vx: number; vy: number; vz: number }) {
    if (p.l.length >= p.cap) p.l.shift();
    p.l.push({ t: 0, life: 0.6, r: 0.4, g: 0, drag: 1.5, sx: 0, rx: 12, ry: 9, ...o });
  }
  private pools(dt: number) {
    const { M, Q, A, C, E } = this,
      cam = this.eye.cam.position;
    for (const p of [this.smoke, this.hot, this.chips]) {
      let k = 0;
      for (const o of p.l) {
        o.t += dt;
        const u = o.t / o.life;
        if (u >= 1) continue;
        const d = Math.exp(-o.drag * dt);
        o.vx *= d;
        o.vy = o.vy * d - o.g * dt;
        o.vz *= d;
        o.x += o.vx * dt;
        o.y += o.vy * dt;
        o.z += o.vz * dt;
        const near = clamp((Math.hypot(o.x - cam.x, o.y - cam.y, o.z - cam.z) - 2.2) / 6, 0, 1),
          sz = near * (p.soft ? o.r * Math.min(1, u * 7) * (1 + u * 1.5) * Math.pow(1 - u, 0.7) : o.r * (1 - u * u));
        if (o.sx) {
          A.set(o.vx, o.vy, o.vz);
          const l = A.length() || 1;
          Q.setFromUnitVectors(C.set(0, 0, 1), A.divideScalar(l));
          M.compose(A.set(o.x, o.y, o.z), Q, C.set(sz * 0.6, sz * 0.6, sz + Math.min(1.1, l * o.sx * 0.55) * near));
        } else
          M.compose(
            A.set(o.x, o.y, o.z),
            Q.setFromEuler(E.set(p === this.chips ? o.t * o.rx : 0, p === this.chips ? o.t * o.ry : 0, 0)),
            C.set(sz, sz, sz),
          );
        p.m.setMatrixAt(k++, M);
      }
      p.l = p.l.filter((o) => o.t < o.life);
      p.m.count = k;
      p.m.instanceMatrix.needsUpdate = true;
    }
  }
  private ring(p: Spot, flat: boolean, size: number, life = 0.45, kv = 0) {
    const r = this.rings[this.ringI++ % 6];
    r.t = 0;
    r.v = [p.tx * kv, p.ty * kv, p.tz * kv];
    r.life = life;
    r.size = size;
    r.o.visible = true;
    r.o.position.set(p.x, p.y, p.z);
    if (flat) this.M.makeBasis(this.A.set(p.bx, p.by, p.bz), this.B.set(p.tx, p.ty, p.tz), this.C.set(p.nx, p.ny, p.nz));
    else this.M.makeBasis(this.A.set(p.bx, p.by, p.bz), this.B.set(p.nx, p.ny, p.nz), this.C.set(-p.tx, -p.ty, -p.tz));
    r.o.quaternion.setFromRotationMatrix(this.M);
  }
  private drawRings(dt: number) {
    for (const q of this.rings) {
      q.t += dt;
      const u = q.t / q.life;
      if (u >= 1) {
        q.o.visible = false;
        continue;
      }
      q.o.position.x += q.v[0] * dt;
      q.o.position.y += q.v[1] * dt;
      q.o.position.z += q.v[2] * dt;
      q.o.scale.setScalar(q.size * (0.15 + 0.85 * (1 - (1 - u) ** 3)));
      q.u.value = 1 - u * u;
    }
  }
  private burst(
    p: Spot,
    n: number,
    o: { pool?: Pool; v?: number; up?: number; kv?: number; r?: number; life?: number; sx?: number; drag?: number; g?: number } = {},
  ) {
    for (let i = 0; i < n; i++) {
      const a = R0() * 6.283,
        u = (o.v ?? 12) * (0.4 + R0() * 0.8),
        b = Math.cos(a) * u,
        t = Math.sin(a) * u + (o.kv ?? 0),
        up = (o.up ?? 5) * R0();
      this.spawn(o.pool ?? this.smoke, {
        x: p.x,
        y: p.y,
        z: p.z,
        vx: p.bx * b + p.tx * t + p.nx * up,
        vy: p.by * b + p.ty * t + p.ny * up,
        vz: p.bz * b + p.tz * t + p.nz * up,
        r: o.r ?? 0.7,
        life: (o.life ?? 0.7) * (0.6 + R0() * 0.6),
        sx: o.sx ?? 0,
        drag: o.drag ?? 2,
        g: o.g ?? 0,
      });
    }
  }

  // ---------------------------------------------------------------- what just happened
  on(e: Ev, g: Game) {
    const { eye, hot, chips } = this,
      here = (y = 0.3) => carSpot(g, g.S, -g.d * SIDE, g.h + y, spot(), g.hop ? g.hop.t / g.hop.T : undefined),
      there = (r: Rival, y = 1) => place(g.b, r.s, -r.d * SIDE, r.h + y),
      vd = g.vd;
    switch (e.type) {
      case 'drop':
        eye.kick = -1;
        break;
      case 'drift':
        eye.jolt(0.09);
        this.sqV -= 2.6;
        break;
      case 'tier':
        this.burst(here(0.4), 8 + e.tier * 5, {
          pool: hot,
          v: 9 + e.tier * 3,
          up: 9,
          r: 0.1 + e.tier * 0.03,
          life: 0.4,
          sx: 0.02,
          kv: vd * 0.8,
          g: 12,
        });
        this.sqV += 1.2 + e.tier;
        eye.jolt(0.04 * e.tier);
        break;
      case 'letgo': {
        if (!e.tier) return;
        const b = here(1);
        b.x -= b.tx * 2;
        b.y -= b.ty * 2;
        b.z -= b.tz * 2;
        this.ring(b, false, 1.7 + e.tier, 0.34, vd * 0.93);
        this.ring(here(0.1), true, 6 + e.tier * 4, 0.5, vd * 1.25);
        this.burst(b, 14 * e.tier, { pool: hot, v: 8 + e.tier * 5, up: 6, r: 0.13, life: 0.45, sx: 0.025, kv: vd * 0.35, g: 8 });
        eye.jolt(0.1 + 0.07 * e.tier);
        eye.kick = 0.55 + 0.35 * e.tier;
        this.sqV -= 1.5 + e.tier;
        break;
      }
      case 'boost': {
        if (e.why === 'sling') {
          this.slingT = 0.55;
          this.slingDir = Math.sign(g.d - (g.rivals[g.towing]?.d ?? 0)) || 1;
        }
        const b = here(1);
        this.ring(b, false, 3, 0.34, vd * 0.95);
        this.burst(b, 18, { pool: hot, v: 14, up: 6, r: 0.13, life: 0.4, sx: 0.025, kv: vd * 0.4, g: 8 });
        eye.kick = 0.8;
        eye.jolt(0.16);
        this.sqV -= 2.5;
        break;
      }
      case 'spin':
        this.burst(here(0.2), 34, { v: 13, up: 5, r: 0.8, kv: vd * 0.5 });
        eye.jolt(0.45);
        this.sqV -= 4;
        break;
      case 'side':
        this.burst(here(0.3), 20, { pool: hot, v: 12, up: 8, r: 0.14, life: 0.4, sx: 0.02, kv: vd * 0.7, g: 12 });
        break;
      case 'land': {
        const k = Math.min(1.4, e.v / 34);
        eye.jolt(0.32 * k);
        this.sqV -= 5.5 * k;
        const p = here(0.2);
        this.burst(p, (8 + 18 * k) | 0, { v: 9 + 8 * k, up: 3, r: 0.5 + 0.3 * k, kv: vd * 0.55 });
        if (e.big) {
          this.ring(p, true, 24, 0.6, vd * 1.1);
          this.burst(p, 26, { pool: chips, v: 18, up: 18, r: 0.35, life: 0.9, g: 26, kv: vd * 0.6 });
          eye.jolt(0.6);
        }
        break;
      }
      case 'dot':
        this.burst(place(g.b, e.q.s, -e.q.d * SIDE, 0.5), 3, { pool: hot, v: 5, up: 9, r: 0.1, life: 0.3, sx: 0.015, kv: vd * 0.75 });
        this.skin.mark(g.t);
        break;
      case 'ring':
        this.ring(place(g.b, e.q.s, -e.q.d * SIDE, e.q.h + 1), false, 9, 0.4, vd * 0.6);
        this.burst(place(g.b, e.q.s, -e.q.d * SIDE, e.q.h + 1), 16, {
          pool: hot,
          v: 16,
          up: 4,
          r: 0.12,
          life: 0.4,
          sx: 0.02,
          kv: vd * 0.8,
        });
        this.skin.mark(g.t);
        break;
      case 'lip':
        eye.jolt(0.16);
        break;
      case 'rland':
        this.burst(there(e.r, 0.2), 8, { v: 8, up: 3, r: 0.6, kv: e.r.v * 0.5 });
        break;
      case 'toss':
        this.burst(there(e.r, 0.2), 12, { v: 10, up: 8, r: 0.6, kv: e.r.v * 0.5 });
        this.ring(there(e.r, 0.2), true, 12, 0.45);
        break;
      case 'knock': {
        const p = there(e.r, 0.9);
        eye.jolt(e.big ? 0.55 : 0.22);
        this.knockT = e.big ? 0.45 : 0.2;
        this.burst(p, e.big ? 34 : 10, { pool: hot, v: 20, up: 14, r: 0.16, life: 0.5, sx: 0.03, kv: vd * 0.8, g: 14 });
        if (e.big) {
          this.ring(p, false, 9, 0.4);
          this.burst(p, 16, { pool: chips, v: 14, up: 18, r: 0.3, life: 0.8, g: 26, kv: vd * 0.8 });
        }
        break;
      }
      case 'fall':
        this.burst(here(0), 20, { pool: chips, v: 10, up: 12, r: 0.4, life: 0.8, g: 26, kv: vd * 0.4 });
        eye.jolt(0.5);
        break;
      case 'back':
        this.sqV -= 5;
        this.burst(here(0.2), 16, { v: 10, up: 3, r: 0.6, kv: vd * 0.5 });
        break;
      case 'rfall':
        this.burst(there(e.r, 0), 14, { pool: chips, v: 9, up: 10, r: 0.35, life: 0.7, g: 26, kv: e.r.v * 0.4 });
        break;
      case 'hop':
        this.burst(here(-1), 26, { pool: chips, v: 14, up: 12, r: 0.4, life: 0.9, g: 24, kv: vd * 0.4 });
        this.ring(here(0), false, 12, 0.5, vd * 0.5);
        eye.jolt(0.25);
        this.sqV += 4;
        break;
      case 'snap': {
        eye.jolt(0.7);
        const f = g.fly!,
          l = Math.hypot(f.vx, f.vz),
          p: Spot = { ...f, x: f.x - (f.vx / l) * 11, y: f.y - 2, z: f.z - (f.vz / l) * 11, nx: 0, ny: 1, nz: 0 };
        this.burst(p, 26, { v: 24, up: 14, r: 1.1, kv: 26 });
        this.burst(p, 22, { pool: hot, v: 24, up: 16, r: 0.16, life: 0.6, sx: 0.03, kv: 26, g: 10 });
        break;
      }
      case 'roar':
      case 'chase':
      case 'gulp':
        eye.jolt(0.8);
        if (e.type === 'gulp') {
          this.spatT = 1.5;
          eye.reset(12);
          this.skin.mark(g.t);
          this.trail = [];
        }
        break;
      case 'mouth':
        eye.jolt(0.4);
        this.trail = [];
        break;
      case 'pass':
        eye.jolt(0.1);
        break;
      case 'leap':
        eye.shake = 0;
        this.burst(here(0.3), 30, { v: 20, up: 12, r: 1 });
        this.ring(here(1), false, 14, 0.6);
        break;
    }
  }
  /** where something is on the picture, 0 to 1 each way; ok is false behind the camera */
  private project(p: Spot) {
    this.A.set(p.x, p.y, p.z).project(this.eye.cam);
    return { x: (this.A.x + 1) / 2, y: (1 - this.A.y) / 2, ok: this.A.z < 1 };
  }
  rivalAt(i: number) {
    const g = this.game!,
      r = this.I.r[i],
      k = g.rivals[i].k.size;
    return this.project(place(g.b, r[0], -r[1] * SIDE, r[2] + 2.6 * k + 1.6));
  }
  carAt(y = 1) {
    this.A.set(0, y, 0).applyQuaternion(this.car.root.quaternion).add(this.car.root.position).project(this.eye.cam);
    return { x: (this.A.x + 1) / 2, y: (1 - this.A.y) / 2 };
  }
  /** 1 when right on the road is right on the picture */
  rightIsRight() {
    const g = this.game!,
      f = carSpot(g, g.S, 0, 0, spot(), g.hop ? this.I.u : undefined),
      e = this.eye.cam.matrixWorld.elements;
    return f.bx * e[0] + f.by * e[1] + f.bz * e[2];
  }
  get info() {
    return { triangles: this.R.info.render.triangles, calls: this.R.info.render.drawCalls, low: this.low, deck: this.deck };
  }
}
