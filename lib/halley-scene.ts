// Halley's Backhand: the picture. It reads the rules and never writes them. Grey shapes, one warm thing: the comet, what it
// lights and what it has burnt. Three.js on the WebGPU renderer, WebGL 2 by itself where there is none.
import * as T from 'three/webgpu';
import {
  color,
  float,
  length,
  max,
  mix,
  mx_noise_float,
  normalView,
  pass,
  screenUV,
  texture,
  vec2,
  positionLocal,
  positionViewDirection,
  positionWorld,
  dot,
  pow,
  abs,
  smoothstep,
  time,
  uniform,
  uv,
  vec3,
} from 'three/tsl';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import {
  opening,
  ringOf,
  intro,
  INTRO,
  HIS,
  D,
  aimSpot,
  braceOf,
  BURST,
  NONE,
  SPLIT,
  TICK,
  W,
  limit,
  shot,
  endTime,
  goldOf,
  landing,
  reachOf,
  weakAim,
  type Ev,
  type Game,
  type Input,
} from './halley-game.js';
import { LAST, RIVALS } from './halley-rivals.js';
import { Court } from './halley-court.js';
import { Fx, warm } from './halley-fx.js';
import { Actors } from './halley-actors.js';
import { fetchModel, fetchRival } from './halley-model.js';
import { clamp, uChar, uRim } from './halley-figures.js';
import { K, marks } from './halley-clay.js';
import { Loader, rest } from './halley-load.js';
import { Tail } from './halley-tail.js';
import { Title } from './halley-title.js';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
const hyp = Math.hypot,
  r1 = (a = 1) => (Math.random() * 2 - 1) * a;
/** a spring: value, speed */
export function spring(
  v: number,
  s: number,
  to: number,
  w: number,
  z: number,
  d: number,
): [number, number] {
  const n = Math.max(1, Math.ceil(d / 0.008));
  d /= n;
  for (let i = 0; i < n; i++) {
    s += ((to - v) * w * w - 2 * z * w * s) * d;
    v += s * d;
  }
  return [v, s];
}
export type View = 'title' | 'play' | 'replay' | 'card';

const WHITE = new T.Color('#fff6ea');
/** for the portrait: how high his face is, and how far off to stand */
const SIT: Record<string, [number, number]> = {
  gulp: [1.5, 4.5],
  stilts: [1.95, 3.5],
  quarry: [1.3, 3.9],
  twins: [1.05, 4.3],
  eclipse: [2.0, 4.4],
  champion: [1.5, 3.9],
  tide: [0.85, 4.9],
  gulp2: [1.3, 4.6],
  halley: [2.25, 3.9],
};
const NOON = new T.Vector3(-12, 21, 13);
const smooth01 = (v: number) => {
  const u = clamp(v, 0, 1);
  return u * u * (3 - 2 * u);
};
/** where the last point is seen from again: over the edge of the floor, before every pillar and post of all nine places. The
 *  browser check looks along it to every place a point can end */
export const EYE = [5.6, 5.2, 5] as const;
const far0 = (v: T.Vector3, g: Game) =>
  new T.Vector3(
    (v.x + g.bx) / 2,
    Math.min(9, v.y * 0.8),
    Math.max(-14, (v.z + g.bz) / 2),
  );
export class HalleyScene {
  backend: 'webgpu' | 'webgl2';
  shakeOn = true;
  flash = 0;
  view: View = 'title';
  hints = false;
  private scene = new T.Scene();
  private cam = new T.PerspectiveCamera(44, 1.6, 0.5, 420);
  private pipe: T.RenderPipeline;
  private moon = new T.DirectionalLight('#d6e2f6', 2.1);
  private fill = new T.HemisphereLight('#b4bccd', '#3a404d', 1.35);
  private glow = new T.PointLight('#ff7a20', 60, 0, 1.7);
  private rimL = new T.DirectionalLight('#bcd0ff', 0.9);
  private uH = uniform(0);
  private uFl = uniform(0);
  private uCol = uniform(new T.Color('#ff5a10'));
  private uSee = uniform(0);
  private uDark = uniform(0);
  private uHole = uniform(0.3);
  private uHalo = uniform(1);
  private comet = new T.Group();
  private core = new T.Group();
  private orb: T.Mesh;
  private halo: T.Mesh;
  private shadeM: T.Mesh;
  private blob: T.Mesh;
  private uBlob = uniform(0.4);
  readonly tail = new Tail();
  private trT = 0;
  /** seconds since the backhand came back */ private moonT = 0;
  private echoT = 0;
  private uT = uniform(0);
  private uIn = uniform(0);
  private uGo = uniform(0);
  private uHigh = uniform(0);
  private uHeavy = uniform(0);
  private uOut = uniform(0);
  private uShow = uniform(1);
  private uReach = uniform(1.15);
  private uGold = uniform(0.45);
  private uMate = uniform(0);
  /** only a dive gets there */ private uFar = uniform(0);
  /** the mark sits on the loose slab */ private uOn = uniform(0);
  /** where the mark is: the arrows on the floor leave room for it */ private uAt =
    uniform(new T.Vector2(99, 99));
  private spot: T.Mesh;
  /** the same ring once more, faint, over whatever stands in front of it: raised stones and Dora do not hide it */ private spot2: T.Mesh;
  /** Enzo's face in the rings that are his */ private his: T.Mesh;
  /** his part of the floor, and hers */ private zone: T.Mesh;
  private uZone = uniform(0);
  private uZoneC = uniform(new T.Color('#ffd23f'));
  /** the place to hit, painted on his floor for somebody who has lost to him */ private goal: T.Mesh;
  private goal2: T.Mesh;
  private uGoal = uniform(0);
  /** it is the heron who has asked for it */ private uCall = uniform(0);
  /** the shot she is aiming would go down the hole */ private uSink =
    uniform(0);
  onHole = false;
  private mark: T.Mesh;
  private uMark = uniform(0);
  private AM = { x: 0, z: -5, o: 0 };
  private uTip = uniform(0);
  private rt: T.RenderTarget;
  private fcam = new T.PerspectiveCamera(34, 4 / 3, 0.1, 200);
  private uIn2 = uniform(0);
  private uPW = uniform(0.25);
  private uPH = uniform(0.3);
  private uPY = uniform(0.6);
  private uPX = uniform(0.018);
  private corner: View = 'play';
  private face: 'dora' | 'enzo' | 'foe' = 'dora';
  private faceT = 0;
  panel = true;
  private pot: T.Sprite;
  private potX: CanvasRenderingContext2D;
  private potT: T.CanvasTexture;
  private slab = new T.Group();
  private slabT = 9;
  private slabU = 0;
  private wake!: T.Mesh;
  private way!: T.Mesh;
  private uWay = uniform(0);
  private uWake = uniform(0);
  private uWakeL = uniform(4);
  private wakeD = 1;
  private potN = -1;
  /** 0 to 1 over the last ten before it bursts */ private edge = 0;
  private beat = 0;
  /** the aim mark is on the loose slab */ onSlab = false;
  /** where the aim mark is, for what the page writes beside it */
  get aimAt() {
    return this.AM;
  }
  private potPop = 0;
  /** the number steps aside in a long hold, where it sat on a face; not on an ordinary hit, where it would twitch */ private potS = 0;
  private now = 0;
  private vel = new T.Vector3();
  private last = new T.Vector3();
  private lastHeat = 0;
  private A = new T.Vector3();
  private P = new T.Vector3();
  private Q = new T.Quaternion();
  private look = new T.Vector3(0, 1.6, -1);
  private eye = new T.Vector3(0, 8.8, 18.9);
  private c = {
    kx: 0,
    ky: 0,
    kvx: 0,
    kvy: 0,
    sh: 0,
    punch: 0,
    pv: 0,
    x: 0,
    h: 0,
    tilt: 0,
    brace: 0,
    /** a step back */ wide: 0,
  };

  static async create(
    canvas: HTMLCanvasElement,
    gl = false,
    /** who comes next */ first = 0,
    /** how far it has got, 0 to 1 */ at: (u: number) => void = () => {},
  ) {
    const r = new T.WebGPURenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      forceWebGL: gl,
    });
    // whoever is on the title and across the net, fetched while the card is woken. The rest come later
    const id = RIVALS[first].id,
      cast0 = Promise.all([
        ...['dora', 'enzo', 'plume', 'crowd'].map(fetchModel),
        fetchRival(id),
      ]);
    cast0.catch(() => {});
    await r.init();
    at(0.12);
    // in pieces, so that the page before it stays alive
    let t = performance.now();
    for (const _ of marks())
      if (performance.now() - t > 8) {
        await rest();
        t = performance.now();
      }
    at(0.24);
    const fx = new Fx();
    await rest();
    const court = new Court();
    at(0.3);
    await cast0;
    const cast = new Actors(fx, id);
    at(0.36);
    await rest();
    const q = new HalleyScene(r, canvas, fx, court, cast);
    await rest();
    return q;
  }
  readonly load: Loader;
  private constructor(
    private r: T.WebGPURenderer,
    private canvas: HTMLCanvasElement,
    readonly fx: Fx,
    readonly court: Court,
    readonly cast: Actors,
  ) {
    this.load = new Loader(r);
    this.backend = (r.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend
      ? 'webgpu'
      : 'webgl2';
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    r.shadowMap.enabled = true;
    r.shadowMap.type = T.PCFSoftShadowMap;
    r.toneMapping = T.NeutralToneMapping;
    r.toneMappingExposure = 1.05;
    const S = this.scene,
      sky = new T.Color('#0d1118');
    S.background = sky;
    S.fog = new T.Fog(sky, 42, 120);
    const m = this.moon;
    m.position.set(-14, 22, 9);
    m.castShadow = true;
    m.shadow.mapSize.set(2048, 2048);
    m.shadow.radius = 3;
    m.shadow.bias = -0.0005;
    m.shadow.normalBias = 0.03;
    Object.assign(m.shadow.camera, {
      left: -17,
      right: 17,
      top: 17,
      bottom: -17,
      near: 1,
      far: 60,
    });
    this.rimL.position.set(8, 9, -18);
    S.add(m, m.target, this.fill, this.rimL, this.rimL.target);
    const g = this.glow;
    g.castShadow = true;
    g.shadow.mapSize.set(512, 512);
    g.shadow.radius = 2;
    g.shadow.bias = -0.004;
    g.shadow.normalBias = 0.05;
    g.shadow.camera.near = 0.3;
    g.shadow.camera.far = 40;
    S.add(g, this.court.root, this.fx.root, this.cast.root);
    // ---- the comet ----
    const { uH, uCol, uFl, uSee, uDark } = this as Record<string, N>,
      n1: N = mx_noise_float(
        positionLocal.mul(2.6).add(vec3(0, time.mul(0.9), 0)),
      )
        .mul(0.5)
        .add(0.5),
      n2: N = mx_noise_float(
        positionLocal.mul(5.5).sub(vec3(time.mul(1.3), 0, 0)),
      )
        .mul(0.5)
        .add(0.5),
      crack: N = smoothstep(
        uH.mul(-0.16).add(0.6),
        uH.mul(-0.14).add(0.8),
        n1.mul(0.65).add(n2.mul(0.45)),
      ),
      edge: N = pow(
        float(1).sub(dot(normalView, positionViewDirection).abs()),
        2.2,
      ),
      cm = new T.MeshBasicNodeMaterial({ fog: false, transparent: true });
    const crust: N = mix(uCol.mul(0.035), vec3(0.62, 0.13, 0.02), uH.mul(uH)),
      hotC: N = mix(
        crust,
        mix(
          uCol.mul(1.35).add(vec3(0.12, 0.16, 0.03)),
          vec3(1.25, 0.92, 0.5),
          uH.mul(uH).mul(0.8),
        ),
        crack,
      ).mul(float(1).sub(smoothstep(0.12, 0.62, edge).mul(0.85))),
      darkC: N = vec3(0.012, 0.014, 0.022).add(
        vec3(0.35, 0.45, 0.65).mul(edge),
      );
    cm.colorNode = mix(hotC, darkC, uDark)
      .add(vec3(0.85, 0.7, 0.5).mul(uFl))
      .add(uCol.mul(edge).mul(uSee).mul(1.2));
    cm.opacityNode = mix(float(1), edge.mul(0.8).add(0.3), uSee);
    this.orb = new T.Mesh(new T.IcosahedronGeometry(1, 5), cm);
    this.core.add(this.orb);
    this.comet.add(this.core);
    this.comet.renderOrder = 5;
    S.add(this.comet);
    const hm = new T.MeshBasicNodeMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        fog: false,
      }),
      hd: N = length(uv().sub(0.5)).mul(2);
    hm.colorNode = uCol
      .mul(pow(max(float(1).sub(hd), 0), 2.6))
      .mul(
        smoothstep(this.uHole.mul(0.8), this.uHole.mul(1.06), hd)
          .mul(0.94)
          .add(0.06),
      )
      .mul(uH.mul(0.1).add(0.34))
      .mul(float(1).sub(uSee.mul(0.75)))
      .mul(float(1).sub(uDark))
      .mul(this.uHalo);
    hm.opacityNode = float(1);
    this.halo = new T.Mesh(new T.PlaneGeometry(2, 2), hm);
    this.halo.renderOrder = 6;
    S.add(this.halo);
    // a dark breath round it: it has to stand out from pale clay and a bright sky as well
    const rm = new T.MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      fog: false,
    });
    rm.colorNode = vec3(0.05, 0.012, 0.004);
    rm.opacityNode = pow(max(float(1).sub(hd), 0), 1.5)
      .mul(1.25)
      .clamp(0, 0.62)
      .mul(float(1).sub(uSee.mul(0.7)));
    this.shadeM = new T.Mesh(new T.PlaneGeometry(2, 2), rm);
    this.shadeM.renderOrder = 4;
    S.add(this.shadeM);
    const bm = new T.MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      fog: false,
      polygonOffset: true,
      polygonOffsetFactor: -6,
      polygonOffsetUnits: -6,
    });
    bm.colorNode = vec3(0.0, 0.002, 0.006);
    bm.opacityNode = smoothstep(1, 0.45, hd).mul(this.uBlob);
    this.blob = new T.Mesh(new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), bm);
    this.blob.renderOrder = 1;
    S.add(this.blob);
    S.add(this.tail.mesh);
    // ---- where to stand, and where it will go ----
    const u = this as Record<string, N>,
      d: N = length(positionLocal.xz),
      band = (r: N, w: N, s = 0.03): N =>
        smoothstep(float(r).sub(w).sub(s), float(r).sub(w), d).mul(
          smoothstep(float(r).add(s), float(r), d),
        ),
      ang: N = (positionLocal.x as N).atan(positionLocal.z),
      dash: N = smoothstep(0.35, 0.5, ang.mul(9).sin().mul(0.5).add(0.5)),
      ringed = (over: boolean) =>
        new T.MeshBasicNodeMaterial({
          transparent: true,
          depthWrite: false,
          depthTest: !over,
          polygonOffset: true,
          polygonOffsetFactor: -8,
          polygonOffsetUnits: -8,
          fog: false,
        }),
      sm = ringed(false),
      gold: N = vec3(1.25, 0.72, 0.2);
    // one that takes a dive: broad, orange, in strokes that run round it
    const run: N = smoothstep(
      0.3,
      0.42,
      ang.mul(5).add(time.mul(7)).sin().mul(0.5).add(0.5),
    );
    const outer: N = band(
        u.uReach.add(u.uFar.mul(0.14)),
        float(0.09).add(u.uHeavy.mul(0.1)).add(u.uFar.mul(0.2)),
      ).mul(mix(mix(float(1), dash, u.uOut), run.mul(0.9).add(0.1), u.uFar)),
      mid: N = smoothstep(u.uGold.add(0.02), u.uGold, d).mul(
        mix(float(0.3), float(0.9), u.uGo),
      ),
      disc: N = smoothstep(u.uReach, u.uReach.sub(0.02), d).mul(
        mix(float(0.1), float(0.26), u.uIn),
      ),
      close: N = band(u.uT, 0.06).mul(0.85),
      twin: N = band(u.uReach.add(0.32), 0.06).mul(u.uHigh),
      call: N = smoothstep(u.uReach, u.uReach.sub(0.1), d)
        .mul(u.uHeavy)
        .mul(smoothstep(0.5, 1.0, u.uHeavy))
        .mul(0.6);
    // a dark edge either side, so that it stands out on a white glaze as on a dark one
    const under: N = max(
        band(u.uReach, float(0.17).add(u.uHeavy.mul(0.1)), 0.09),
        max(band(u.uT, 0.14, 0.08), smoothstep(u.uGold.add(0.1), u.uGold, d)),
      ).mul(0.5),
      lit: N = max(max(outer, mid), max(close, max(twin, call)));
    sm.colorNode = mix(
      mix(
        mix(vec3(0.78, 0.9, 1.1), vec3(0.42, 0.5, 0.62), u.uOut),
        vec3(1.25, 0.86, 0.08),
        u.uMate,
      ),
      mix(gold, vec3(1.3, 0.36, 0.04), u.uFar),
      max(
        max(max(mid.mul(u.uGo), call), smoothstep(1.4, 1.5, u.uHeavy)),
        u.uFar,
      ),
    ).mul(smoothstep(0, 0.45, max(lit, disc)));
    sm.opacityNode = max(
      max(
        max(outer.mul(0.95), mid.mul(float(1).sub(max(u.uMate, u.uOut)))),
        max(disc, close),
      ),
      max(max(twin, call), under),
    ).mul(u.uShow);
    this.spot = new T.Mesh(new T.PlaneGeometry(8, 8).rotateX(-Math.PI / 2), sm);
    this.spot.renderOrder = 2;
    S.add(this.spot);
    {
      const m = ringed(true);
      m.colorNode = sm.colorNode;
      m.opacityNode = (sm.opacityNode as N).mul(0.34);
      this.spot2 = new T.Mesh(this.spot.geometry, m);
      this.spot2.renderOrder = 4;
      S.add(this.spot2);
      // his face, cut out of his tile on the shelf
      const c = document.createElement('canvas'),
        im = new Image();
      c.width = c.height = 128;
      const tx = new T.CanvasTexture(c);
      tx.colorSpace = T.SRGBColorSpace;
      im.onload = () => {
        const s = im.height;
        c.getContext('2d')!.drawImage(
          im,
          s * 5.06,
          s * 0.01,
          s * 0.72,
          s * 0.72,
          0,
          0,
          128,
          128,
        );
        tx.needsUpdate = true;
      };
      im.src = '/halley/shelf.webp';
      const f = new T.MeshBasicNodeMaterial({
          transparent: true,
          depthWrite: false,
          depthTest: false,
          fog: false,
        }),
        r: N = length(uv().sub(0.5)).mul(2);
      f.colorNode = mix(
        texture(tx, uv()).rgb.mul(0.95),
        vec3(1.25, 0.86, 0.08),
        smoothstep(0.86, 0.9, r),
      );
      f.opacityNode = smoothstep(1, 0.96, r).mul(this.uMate);
      this.his = new T.Mesh(new T.PlaneGeometry(1, 1), f);
      this.his.renderOrder = 5;
      this.his.visible = false;
      S.add(this.his);
      const z = new T.MeshBasicNodeMaterial({
          transparent: true,
          depthWrite: false,
          fog: false,
          polygonOffset: true,
          polygonOffsetFactor: -5,
          polygonOffsetUnits: -5,
        }),
        e: N = max(abs(uv().x.sub(0.5)), abs(uv().y.sub(0.5))).mul(2);
      z.colorNode = this.uZoneC;
      z.opacityNode = mix(float(0.55), float(1), smoothstep(0.93, 0.96, e)).mul(
        this.uZone,
      );
      this.zone = new T.Mesh(
        new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
        z,
      );
      this.zone.renderOrder = 1;
      this.zone.visible = false;
      S.add(this.zone);
      // the same target as on Quarry's slab
      const t = new T.MeshBasicNodeMaterial({
        transparent: true,
        depthWrite: false,
        fog: false,
        polygonOffset: true,
        polygonOffsetFactor: -7,
        polygonOffsetUnits: -7,
      });
      t.colorNode = mix(
        mix(vec3(0.95, 0.98, 1.05), vec3(0.85, 1.25, 0.6), this.uCall),
        mix(vec3(1.1, 0.24, 0.03), vec3(0.03, 0.62, 0.12), this.uCall),
        max(
          smoothstep(0.5, 0.54, r).mul(smoothstep(0.84, 0.8, r)),
          smoothstep(0.28, 0.24, r),
        ),
      );
      t.opacityNode = smoothstep(1, 0.97, r)
        .mul(time.mul(7).sin().mul(0.1).add(0.88))
        .mul(this.uGoal);
      this.goal = new T.Mesh(
        new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
        t,
      );
      this.goal.scale.set(2.7, 1, 2.1);
      this.goal.renderOrder = 2;
      this.goal.visible = false;
      S.add(this.goal);
      // close behind the net the posts stand before it: faintly over them
      const t2 = t.clone();
      t2.colorNode = t.colorNode;
      t2.opacityNode = (t.opacityNode as N).mul(0.45);
      t2.depthTest = false;
      this.goal2 = new T.Mesh(this.goal.geometry, t2);
      this.goal2.scale.copy(this.goal.scale);
      this.goal2.renderOrder = 4;
      this.goal2.visible = false;
      S.add(this.goal2);
    }
    const am = new T.MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: false,
      fog: false,
    });
    // where this shot will come down: a target that goes with the arrow, gold when that is where he is weak
    am.colorNode = mix(
      mix(vec3(1.05, 1.12, 1.25), vec3(1.35, 0.55, 0.03), this.uTip),
      vec3(1.5, 0.06, 0.02),
      this.uSink,
    ).mul(smoothstep(0.9, 0.84, d).mul(0.97).add(0.03));
    am.opacityNode = max(
      max(band(0.74, 0.14), smoothstep(0.3, 0.26, d)),
      max(
        smoothstep(0.98, 0.94, d)
          .mul(smoothstep(0.6, 0.72, d))
          .mul(0.75),
        smoothstep(0.8, 0.78, d).mul(this.uTip).mul(0.5),
      ),
    ).mul(this.uMark);
    this.mark = new T.Mesh(
      new T.PlaneGeometry(3.6, 3.6).rotateX(-Math.PI / 2),
      am,
    );
    this.mark.renderOrder = 3;
    S.add(this.mark);
    // Halley's tail lies on the floor where she has just come from
    const wm = new T.MeshBasicNodeMaterial({
        side: T.DoubleSide,
        transparent: true,
        depthWrite: false,
        fog: false,
        polygonOffset: true,
        polygonOffsetFactor: -7,
        polygonOffsetUnits: -7,
      }),
      wx: N = uv().x,
      wy: N = abs(uv().y.sub(0.5)).mul(2),
      end: N = smoothstep(
        1,
        0.75,
        length(vec2(wx.mul(this.uWakeL).sub(1.55).div(1.5), wy)),
      );
    wm.colorNode = mix(vec3(0.1, 0.32, 0.95), vec3(0.8, 0.95, 1.25), end);
    wm.opacityNode = max(
      end.mul(0.95),
      smoothstep(1, 0, wy.div(float(1.02).sub(wx).mul(0.8)))
        .mul(float(1).sub(wx))
        .mul(
          mx_noise_float(vec3(wx.mul(9).add(time.mul(4)), wy.mul(3), 0))
            .mul(0.3)
            .add(0.6),
        ),
    ).mul(this.uWake);
    this.wake = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), wm);
    this.wake.renderOrder = 2;
    S.add(this.wake);
    // what he has given away, on the floor: arrows the way he leans or runs, or down the gap that has opened between two
    {
      const m = new T.MeshBasicNodeMaterial({
          transparent: true,
          depthWrite: false,
          fog: false,
          polygonOffset: true,
          polygonOffsetFactor: -7,
          polygonOffsetUnits: -7,
        }),
        a: N = uv().x,
        s: N = abs(uv().y.sub(0.5)).mul(2),
        k: N = a.mul(3).add(s.mul(0.55)).sub(time.mul(1.6)).fract(),
        bar: N = smoothstep(0.42, 0.48, k).mul(smoothstep(0.92, 0.86, k));
      m.colorNode = mix(vec3(0.02, 0.03, 0.05), vec3(0.95, 1.05, 1.2), bar);
      m.opacityNode = max(bar, smoothstep(0.32, 0.42, k).mul(0.55))
        .mul(smoothstep(1, 0.93, s))
        .mul(smoothstep(0, 0.12, a).mul(smoothstep(1, 0.8, a)))
        .mul(smoothstep(1.0, 1.25, length(positionWorld.xz.sub(this.uAt))))
        .mul(this.uWay);
      this.way = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), m);
      this.way.renderOrder = 2;
      this.way.visible = false;
      S.add(this.way);
    }
    // Quarry's loose slab: it has come up out of the floor and it rocks
    {
      const m = new T.MeshStandardNodeMaterial({
        color: '#f2f5fa',
        roughness: 0.7,
      });
      const d = new T.MeshStandardNodeMaterial({
        roughness: 0.95,
      });
      // thumbed like the other stones: broad dents, darker where it was under the floor
      const lump = mx_noise_float(positionLocal.mul(3.1)),
        fine = mx_noise_float(positionLocal.mul(9));
      d.colorNode = color('#7d7466').mul(
        lump.mul(0.35).add(fine.mul(0.12)).add(0.95),
      );
      // a target, painted on it: this is what to hit
      const rr: N = length(positionLocal.xz.div(vec2(1.2, 0.9))),
        tgt: N = max(
          smoothstep(0.52, 0.56, rr).mul(smoothstep(0.86, 0.82, rr)),
          smoothstep(0.28, 0.24, rr),
        ).mul(smoothstep(0.02, 0.06, positionLocal.y));
      m.colorNode = mix(
        color('#f2f5fa').mul(lump.mul(0.07).add(0.97)),
        vec3(0.95, 0.22, 0.02),
        tgt,
      );
      m.emissiveNode = mix(
        vec3(0.5, 0.62, 0.85).mul(time.mul(7).sin().mul(0.22).add(0.5)),
        vec3(1.0, 0.24, 0.02).mul(
          time.mul(7).sin().mul(0.25).add(0.75).add(this.uOn),
        ),
        tgt,
      );
      const q = new T.Mesh(new RoundedBoxGeometry(2.5, 0.2, 1.9, 3, 0.09), m),
        u = new T.Mesh(new RoundedBoxGeometry(2.36, 0.6, 1.76, 4, 0.22), d);
      q.position.y = 0.33;
      q.castShadow = u.castShadow = true;
      this.slab.add(q, u);
      this.slab.visible = false;
      S.add(this.slab);
    }
    // what the point is worth rides on the comet
    const cv = document.createElement('canvas');
    cv.width = 256;
    cv.height = 128;
    this.potX = cv.getContext('2d')!;
    this.potT = new T.CanvasTexture(cv);
    this.potT.colorSpace = T.SRGBColorSpace;
    this.pot = new T.Sprite(
      new T.SpriteNodeMaterial({
        map: this.potT,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        fog: false,
      }) as N,
    );
    this.pot.renderOrder = 20;
    S.add(this.pot);
    this.pipe = new T.RenderPipeline(r);
    const sc = pass(S, this.cam),
      col: N = sc.getTextureNode();
    this.rt = new T.RenderTarget(560, 420, {
      type: T.HalfFloatType,
      samples: 4,
    });
    // a panel, as in a comic: the face of whoever matters just now, over the corner of the picture
    const q: N = screenUV
        .sub(vec2(this.uPX, this.uPY))
        .div(vec2(this.uPW, this.uPH)),
      px: N = q.x
        .add(q.y.mul(0.12))
        .sub(0.06)
        .sub(this.uIn2.sub(1).mul(1.3).mul(this.uPX.sub(0.3).sign().negate())),
      py: N = q.y,
      inX: N = smoothstep(0, 0.006, px).mul(smoothstep(1, 0.994, px)),
      inY: N = smoothstep(0, 0.008, py).mul(smoothstep(1, 0.992, py)),
      mask: N = inX.mul(inY),
      b2 = 0.022,
      inner: N = smoothstep(b2, b2 + 0.006, px)
        .mul(smoothstep(1 - b2, 0.994 - b2, px))
        .mul(smoothstep(b2 * 1.35, b2 * 1.35 + 0.008, py))
        .mul(smoothstep(1 - b2 * 1.35, 0.992 - b2 * 1.35, py)),
      face: N = texture(this.rt.texture, vec2(px, py)).rgb,
      all: N = col.add(bloom(col, 0.24, 0.42, 1.0));
    this.pipe.outputNode = mix(
      all,
      mix(vec3(0.96, 0.98, 1.0), face, inner),
      mask,
    );
    this.resize();
  }
  resize() {
    const w = this.canvas.clientWidth || window.innerWidth,
      h = this.canvas.clientHeight || window.innerHeight;
    this.r.setSize(w, h, false);
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
    this.frame();
  }
  private frame() {
    const c = this.corner,
      w = c === 'card' ? 0.31 : 0.25;
    this.uPX.value = 0.018;
    this.uPW.value = w;
    this.uPH.value = (w * this.cam.aspect * 3) / 4;
    this.uPY.value = c !== 'play' ? 0.05 : 0.975 - this.uPH.value;
  }
  dispose() {
    this.r.dispose();
  }
  /** has a rival's name, which stands large at the start, gone again? */
  private named(g: Game) {
    return g.points.length > 0 || g.real > 1.9;
  }
  /** would the number lie over HALLEY? */
  private onName(p: T.Vector3, r: number) {
    const n = this.court.name,
      a = this.project(n.x, n.y, n.z),
      b = this.project(p.x, p.y + r + 0.55, p.z);
    return Math.abs(a.x - b.x) < 0.07 && Math.abs(a.y - b.y) < 0.055;
  }
  /** or over him, from in front? */
  private onHim(p: T.Vector3, g: Game) {
    const a = this.project(g.r.x, 1.4 * this.cast.foe.k, g.r.z),
      b = this.project(p.x, p.y + g.b.r + 0.55, p.z);
    return Math.abs(a.x - b.x) < 0.09 && Math.abs(a.y - b.y) < 0.11;
  }
  project(x: number, y: number, z: number) {
    this.A.set(x, y, z).project(this.cam);
    return { x: (this.A.x + 1) / 2, y: (1 - this.A.y) / 2 };
  }
  get info() {
    return this.r.info;
  }

  /** a new match: who, how many are beaten, and a clean floor */
  private show: Title | null = null;
  /** the living picture behind the title, always in the first village */
  title(g: Game, dt: number) {
    if (!this.show) {
      this.goTo(0, 1);
      this.court.guestsAre(0, 0, false);
      this.cast.setRival(this.cast.who);
      this.fx.clear();
      this.tail.clear();
      Object.assign(g.r, { x: 0, z: -5.4, vx: 0, vz: 0, st: 'run' });
      g.state = 'serve';
      g.b.f = g.b.hold = null;
      this.show = new Title(this.court, this.fx, this.tail);
      this.now0 = '';
      K.low.value.multiplyScalar(0.45);
      this.cast.told = { dora: this.show.dora, enzo: this.show.enzo };
    }
    this.show.update(g, dt, this.now);
  }
  setGame(g: Game, beaten: number) {
    this.show = this.cast.told = null;
    this.now0 = `${g.who}/${beaten}`;
    this.want = '';
    this.got = false;
    this.parts = [];
    this.goTo(g.who, g.year);
    this.court.reset(RIVALS[g.who].tricks.includes('hole'));
    this.court.guestsAre(beaten, g.who, false);
    this.cast.setRival(RIVALS[g.who].id);
    this.fx.clear();
    this.tail.clear();
    this.lastHeat = 0;
    this.c.tilt = 0;
    uChar.value = 0;
    this.last.set(g.b.x, g.b.y, g.b.z);
  }
  /** its own sky, light and floor for every match */
  private goTo(n: number, year: number) {
    this.court.setPlace(n, year);
    const p = this.court.place,
      m = this.moon;
    (this.scene.background as T.Color).set(p.low0);
    const f = this.scene.fog as T.Fog;
    f.color.set(p.low0);
    f.near = p.fog[0];
    f.far = p.fog[1];
    m.position.set(...p.sun);
    // the big light is a plain one: clay is bone in it, and blue only in the shade
    m.color.set(p.tint).lerp(WHITE, 0.2);
    this.fill.color.set(p.sky).lerp(WHITE, 0.62);
    K.clay.value.set(p.clay);
    K.ground.value.set(p.ground);
    K.folk.value.set(p.folk);
    K.body.value.set(p.body);
    this.fill.groundColor.set(p.low);
    this.rimL.position.set(...p.rim);
    this.rimL.intensity = p.edge;
    K.low.value.set(p.low0).multiplyScalar(0.6);
    K.high.value.set(p.tint).multiplyScalar(0.34);
    K.sun.value.set(...p.sun).normalize();
  }
  halleySits() {
    this.court.guestsAre(LAST, LAST, true);
    this.cast.sits = true;
  }
  floor() {
    return this.court.state();
  }
  setFloor(s: number[][]) {
    this.court.restore(s);
    this.fx.clear();
    this.cast.settle();
    this.tail.clear();
  }
  private shake(a: number) {
    if (this.shakeOn) this.c.sh = Math.min(1.5, Math.max(this.c.sh, a));
  }
  private kick(x: number, y: number) {
    this.c.kvx += x;
    this.c.kvy += y;
  }
  private zoom(a: number) {
    this.c.pv += a;
  }

  /** one tick of the rules has gone by: the ground keeps what the heat has done to it */
  tick(g: Game) {
    const b = g.b;
    this.court.tick(
      TICK * g.ts,
      clamp(g.heat / 14, 0, 1.15) * (b.f?.dark ? 0.6 : 1),
      b.x,
      b.y,
      b.z,
      b.vis && !!b.f && g.stop <= 0,
      g.pot,
    );
  }
  on(e: Ev, g: Game) {
    const b = g.b,
      h = g.heat,
      u = clamp(h / 14, 0, 1),
      fx = this.fx,
      C = this.court,
      mine = e.who === 0;
    fx.heat = h;
    this.cast.on(e, g);
    if (e.type === 'touch') {
      fx.spark(b.x, b.y, b.z, Math.floor(8 + h * 2), 6 + h * 0.6, {
        d: 0.35 + u * 0.3,
      });
      this.uFl.value = 0.6;
      if (h > 4) this.shake(0.12 + u * 0.35);
      if (e.how === 'brace') {
        this.shake(0.7);
        this.zoom(-3.2);
        this.flash = 0.25;
        C.wave(b.x, b.z, 0.35, 13, 1.6, 1.2);
      }
    } else if (e.type === 'hit') {
      C.heat(b.x, b.z, 1.2 + u * 1.9, 0.12 + u * 0.75);
      const s = e.who ? 1 : -1,
        sm = !!e.sm || (!!e.serve && mine) || e.how === 'brace';
      this.lastHeat = h;
      this.potPop = 1;
      C.wave(b.x, b.z, 0.05 + u * 0.3 + (sm ? 0.12 : 0), 14, 1.3, 1.1);
      fx.ring(
        b.x,
        0.08,
        b.z,
        0.4,
        2.4 + u * 4.5 + (sm ? 1.5 : 0),
        0.35 + u * 0.15,
        0.75,
        0.22,
      );
      this.kick((e.a?.x ?? 0) * (2 + u * 3), -(1.5 + u * 4) * (mine ? 1 : 0.5));
      this.zoom(-(0.25 + u * 0.8 + (sm ? 0.8 : 0)) * (mine ? 1 : 0.4));
      this.shake(0.1 + u * 0.5 + (sm ? 0.25 : 0));
      fx.spark(
        b.x,
        b.y,
        b.z,
        Math.floor(10 + u * 34 + (sm ? 16 : 0)),
        7 + u * 9,
        { vz: s * (4 + u * 10), d: 0.4 + u * 0.4 },
      );
      fx.puff(
        b.x,
        0.1,
        b.z - s * 0.8,
        Math.floor(3 + u * 9),
        0.3 + u * 0.3,
        3 + u * 5,
      );
      if (e.gold && mine) {
        fx.ring(
          b.x,
          b.y,
          b.z,
          0.3,
          1.9,
          0.25,
          1,
          0.12,
          '#ffc46a',
          1.5,
          'camera',
        );
        fx.spark(b.x, b.y, b.z, 14, 6, { d: 0.5, h: 9 });
      }
      if (sm && mine) this.flash = Math.max(this.flash, 0.1 + u * 0.14);
      if (e.high) fx.puff(b.x, 0.2, b.z, 8, 0.5, 4);
      this.trT = 0;
    } else if (e.type === 'stage') {
      this.flash = Math.max(this.flash, 0.18);
      this.uFl.value = 1.2;
      this.zoom(-1.6);
      this.shake(0.5);
      const p = this.comet.position;
      fx.ring(p.x, p.y, p.z, 0.5, 5, 0.4, 1, 0.12, '#ffb060', 1.6, 'camera');
      fx.spark(p.x, p.y, p.z, 40, 13, { d: 0.8 });
    } else if (e.type === 'doom') this.zoom(-0.9);
    else if (e.type === 'tell' && e.trick !== 'dents')
      fx.ring(e.x!, 0.1, g.r.z, 0.5, 2.6, 0.4, 0.9, 0.12, '#e6f0ff');
    else if (e.type === 'trick' || e.type === 'heron')
      fx.ring(g.r.x, 0.1, g.r.z, 0.5, 5, 0.55, 1, 0.14, '#e6f0ff');
    else if (e.type === 'gone') {
      // every shield that was left flies off him
      this.flash = Math.max(this.flash, 0.2);
      for (let i = 0; i < Math.min(3, e.n!); i++)
        fx.ring(
          e.x!,
          1.3,
          e.z!,
          0.6 + i * 0.7,
          6 + i * 1.5,
          0.5 + i * 0.12,
          1,
          0.26,
          '#a9d4ff',
          1.5,
          'camera',
        );
      fx.chip(e.x!, e.z!, 14 * e.n!, 0.2, 6, 8);
    } else if (e.type === 'crack' || e.type === 'thrown' || e.type === 'burn') {
      // what she has bought is felt: a ring from the bat that did it, and he is in the middle of it
      const hue = e.type === 'burn' ? '#ff7a2a' : '#a9d4ff';
      this.shake(1);
      this.zoom(-2.4);
      this.flash = Math.max(this.flash, 0.3);
      fx.ring(e.x!, 1.2, e.z!, 0.5, 6, 0.45, 1, 0.24, hue, 1.5, 'camera');
      fx.ring(e.x!, 0.1, e.z!, 0.4, 5, 0.4, 1, 0.2, hue);
      fx.chip(e.x!, e.z!, 22, 0.2, 6, 7);
      fx.puff(e.x!, 0.3, e.z!, 18, 0.6, 6);
      if (e.type === 'burn') fx.spark(e.x!, 1, e.z!, 60, 15, { d: 0.8 });
    } else if (e.type === 'strain') this.shake(0.4);
    else if (e.type === 'dent') {
      C.wave(e.x!, e.z!, 0.16 + u * 0.2, 12, 1.2, 0.9);
      this.shake(0.3 + u * 0.3);
      fx.chip(e.x!, e.z!, 14, 0.16, 3, 5);
      fx.puff(e.x!, 0.1, e.z!, 10, 0.5, 4);
      fx.ring(e.x!, 0.1, e.z!, 0.3, 2.6, 0.35, 0.9, 0.2);
    } else if (e.type === 'kick') {
      this.slabT = 0;
      this.shake(0.7);
      this.zoom(-1.4);
      fx.chip(e.x!, e.z!, 26, 0.2, 5, 7);
      fx.ring(e.x!, 0.1, e.z!, 0.3, 3.6, 0.3, 1, 0.2, '#ffb060', 1.4);
    } else if (e.type === 'guts') {
      this.shake(0.5);
      this.zoom(-1.2);
      fx.ring(b.x, 0.1, b.z, 0.4, 4.4, 0.35, 1, 0.16);
      fx.puff(b.x, 0.2, b.z, 16, 0.5, 5);
    } else if (e.type === 'enzo' && e.how === 'save') this.faceT = 1.1;
    else if (e.type === 'dazzle') {
      this.flash = Math.max(this.flash, 0.3);
      this.uFl.value = 1.6;
      const p = this.comet.position;
      fx.ring(p.x, p.y, p.z, 0.5, 7, 0.45, 1, 0.3, '#ffffff', 1.6, 'camera');
    } else if (e.type === 'wind9') {
      this.zoom(-2.5);
      this.shake(0.3);
    } else if (e.type === 'boom') this.boom(e, g);
    else if (e.type === 'over' && e.win) fx.twinkle();
  }
  private boom(e: Ev, g: Game) {
    const p = e.pow!,
      x = e.x!,
      z = e.z!,
      how = e.how,
      fx = this.fx,
      C = this.court;
    if (e.side === 1)
      fx.pay(x, how === 'sky' ? 3 : 0.8, z, Math.min(46, 4 + e.pot!));
    // on Halley's own ring nothing takes colour before the last point
    if (e.side === 1 && g.who !== LAST) C.won(g.bx, g.bz, g.need, g.last);
    else C.jump(x, z, p);
    this.cast.boomed(e, g);
    if (how === 'sky' || how === 'home') {
      this.flash = 0.7;
      this.shake(1);
      this.zoom(3);
      C.wave(g.p.x, g.p.z, 1.1, 17, 2.4, 2.2);
      fx.spark(g.b.x, g.b.y, g.b.z, 220, 18, { d: 1.8, up: 9 });
      fx.ring(g.b.x, 0.1, g.b.z, 1, 22, 0.7, 1, 0.1);
      fx.ring(
        g.b.x,
        g.b.y,
        g.b.z,
        0.5,
        11,
        0.5,
        1,
        0.1,
        '#ffffff',
        1.5,
        'camera',
      );
      return;
    }
    if (how === 'hole') {
      this.shake(0.9);
      C.wave(0, 0, 0.9, 13, 2.2, 2);
      fx.blast(0, -0.6, 0, p * 0.7);
      fx.chip(0, 0, 40, 0.2, 3, 13);
      this.flash = 0.35;
      return;
    }
    const y = how === 'burst' ? this.comet.position.y : 0.3;
    this.flash = 0.35 + 0.45 * p;
    this.shake(0.7 + 0.8 * p);
    this.zoom(1.2 + 2.6 * p);
    C.wave(x, z, 0.5 + 1.5 * p, 17, 2.4, 2.2);
    C.wave(x, z, 0.25 + 0.6 * p, 9, 2, 1.8);
    fx.blast(x, y, z, p);
    fx.chip(
      x,
      z,
      Math.floor(26 + 70 * p),
      0.17 + 0.17 * p,
      4 + 6 * p,
      7 + 7 * p,
    );
    if (how !== 'burst') C.crater(x, z, e.rad!, p);
    else {
      fx.ring(x, y, z, 1, 26, 0.7, 1, 0.08, '#ffffff', 1.3, 'camera');
      C.wave(x, z, 1.6, 20, 2.6, 2.2);
    }
  }

  /** the comet never goes through anybody: it goes round them, and what is meant for them stops in front of them. In the rules
   *  the two are points; here they are bodies */
  /** how high it stands against her bat, so that she does not hide it from us */ private above = 0;
  private round(g: Game, P: T.Vector3) {
    const b = g.b,
      f = b.f;
    if (b.hold?.who === 0 && this.above) P.y = Math.max(P.y, this.above);
    else if (!f || f.by === 0) this.above = 0;
    // held, it is pushed against from in front, and never sits in whoever holds it
    if (b.hold && b.vis && !this.show && !(b.hold.who === 0 && this.above > 3))
      P.z = b.hold.who
        ? Math.max(P.z, g.r.z + 0.75 + b.r * 0.8)
        : Math.min(P.z, g.p.z - 0.5 - b.r * 0.8);
    if (!b.vis || !f || this.show || g.state === 'boom') return;
    const p = g.p,
      left = f.T - f.t;
    // she goes up for a high one, so that is where it comes to
    if (f.by === 1 && f.high && p.smash && p.set && left < 0.45) {
      this.above = 3.35;
      P.y = Math.max(P.y, 3.35 * smooth01(1.6 - (1.6 * left) / 0.45));
    } else if (
      // and any other comes to where the bat meets it, beside her ears
      f.by === 1 &&
      p.st === 'run' &&
      f.kind !== 'heavy' &&
      f.kind !== 'backhand' &&
      left < 0.3 &&
      hyp(f.x1 - p.x, f.z1 - p.z) < 1.8
    ) {
      this.above = 2.15;
      P.y = Math.max(P.y, 2.15 * smooth01(1.3 - (1.3 * left) / 0.3));
    }
    for (const [v, s, w, tall] of [
      [g.r, 1, 0.75, 2.6],
      [p, -1, 0.5, 1.7],
    ] as const) {
      if (P.y - b.r > tall || v.st === 'out' || v.st === 'down') continue;
      if (v === p && (p.st === 'dive' || p.st === 'lie')) continue;
      const R = w + b.r * 0.8,
        dx = P.x - v.x,
        dz = P.z - v.z,
        d = hyp(dx, dz + s * 0.3);
      if (hyp(dx, dz) >= R) continue;
      const k = R / (d || 1);
      P.x = v.x + dx * k;
      P.z = v.z + (dz + s * 0.3) * k;
    }
  }

  render(g: Game, dt: number, inp: Input = NONE) {
    this.load.frame();
    this.now += dt;
    const now = this.now,
      b = g.b,
      f = b.f,
      p = g.p,
      frozen = g.stop > 0,
      adt = frozen ? 0 : dt * g.ts,
      hot = clamp(g.heat / 14, 0, 1.15),
      alive = g.state === 'rally' || g.state === 'serve';
    if (alive) this.lastHeat = g.heat;
    // ---- the comet, its light, its tail ----
    const { P, A, comet, core } = this;
    P.set(b.x, b.y, b.z);
    this.round(g, P);
    if (b.hold && !frozen) {
      const s = 0.03 + hot * 0.06;
      P.x += r1(s);
      P.y += r1(s);
      P.z += r1(s * 0.5);
    }
    this.vel.copy(P).sub(this.last).divideScalar(Math.max(dt, 0.001));
    this.last.copy(P);
    comet.position.copy(P);
    comet.visible = this.halo.visible = b.vis;
    const moving = !!f || !!this.show,
      spd = moving ? this.vel.length() : 0;
    if (spd > 2) {
      this.Q.setFromUnitVectors(A.set(0, 0, 1), P.copy(this.vel).normalize());
      core.quaternion.slerp(this.Q, 0.6);
    }
    const st = clamp(spd * 0.012, 0, 0.4),
      sq = b.hold ? 0.72 + 0.1 * Math.sin(now * 60) : 1,
      wide = b.r * (1 - st * 0.4) * (b.hold ? 1.14 : 1);
    core.scale.set(wide, wide, b.r * (1 + st) * sq);
    this.orb.rotation.x += dt * (4 + hot * 9);
    this.uH.value += (hot - this.uH.value) * (1 - Math.exp(-8 * dt));
    this.uFl.value *= Math.exp(-9 * dt);
    // close to bursting it beats, faster and faster
    if (this.edge > 0.3) {
      this.beat += dt * (2 + 7 * this.edge);
      if (this.beat > 1) {
        this.beat = 0;
        this.uFl.value = Math.max(this.uFl.value, 1.5 * this.edge);
      }
    }
    warm(this.lastHeat, 1, this.uCol.value);
    const dark = f?.dark && f.T - f.t > 0.12 ? 1 : 0;
    this.uDark.value +=
      (dark - this.uDark.value) * (1 - Math.exp(-(dark ? 14 : 30) * dt));
    const lit = 1 - this.uDark.value;
    // it is solid. Only a large one on its way to her turns half to glass while it hides which way he goes, or where she is
    const over = (x: number, y: number, z: number) => {
      if (!b.vis || z > comet.position.z) return 0;
      const q = this.project(x, y, z),
        k = this.project(comet.position.x, comet.position.y, comet.position.z),
        e = this.project(
          comet.position.x,
          comet.position.y + b.r,
          comet.position.z,
        ),
        rr = Math.abs(e.y - k.y) + 0.035;
      return hyp((q.x - k.x) * this.cam.aspect, q.y - k.y) < rr * 1.25 ? 1 : 0;
    };
    const see =
      !f || b.r < 0.55
        ? 0
        : f.by === 1 && f.t > 0.22
          ? 0.5 * Math.max(over(g.r.x, 1.2, g.r.z), over(g.r.x, 2.1, g.r.z))
          : 0;
    this.uSee.value += (see - this.uSee.value) * (1 - Math.exp(-14 * dt));
    uRim.value +=
      (0.14 + hot * 0.7 + this.uDark.value * 0.5 - uRim.value) *
      (1 - Math.exp(-6 * dt));
    if (this.show) uRim.value = 0.1;
    this.halo.position.copy(comet.position);
    this.halo.quaternion.copy(this.cam.quaternion);
    this.shadeM.visible = b.vis;
    this.shadeM.position.copy(comet.position);
    this.shadeM.position.addScaledVector(
      this.A.copy(this.cam.position).sub(comet.position).normalize(),
      -b.r * 0.6,
    );
    this.shadeM.quaternion.copy(this.cam.quaternion);
    this.shadeM.scale.setScalar(b.r * 1.75);
    {
      const s = (3.0 + hot * 0.6) * (1 + 0.05 * Math.sin(now * 37));
      this.halo.scale.setScalar(b.r * s);
      this.uHole.value = 1.12 / s;
      this.uHalo.value +=
        ((b.hold
          ? 0.3
          : Math.min(hyp(b.x - g.r.x, b.z - g.r.z), hyp(b.x - p.x, b.z - p.z)) <
              3.2
            ? 1 - 0.8 * Math.min(1, hot)
            : 1) -
          this.uHalo.value) *
        (1 - Math.exp(-60 * dt));
      if (b.hold)
        this.halo.position.addScaledVector(
          A.copy(this.cam.position).sub(comet.position).normalize(),
          -b.r * 1.4,
        );
    }
    this.blob.visible = b.vis;
    this.blob.position.set(b.x, 0.09, b.z);
    this.blob.scale.setScalar(b.r * (1.5 + Math.min(1.2, b.y * 0.12)));
    this.uBlob.value = 0.45 + this.uDark.value * 0.5;
    if (this.uDark.value > 0.5 && f && (this.echoT -= adt) <= 0) {
      this.echoT = 0.17;
      this.fx.ring(b.x, 0.1, b.z, 0.3, 2.3, 0.5, 0.85, 0.1, '#cfe0ff');
    }
    const bl = this.fx.fireT < 1.6 ? Math.pow(1 - this.fx.fireT / 1.6, 2) : 0,
      hs = b.hold ? (b.hold.who ? 1 : -1) : 0;
    if (b.vis)
      this.glow.position.set(
        comet.position.x,
        Math.max(1.3 + b.r, comet.position.y + b.r * 0.5 + (hs ? 0.9 : 0)),
        comet.position.z +
          hs *
            (b.hold?.crush
              ? 2.6
              : b.hold?.brace && !b.hold.who
                ? 2.4
                : hs > 0
                  ? 0.6 + 1.6 * Math.min(1, hot)
                  : 0.6),
      );
    else this.glow.position.set(g.bx, 2.6, g.bz);
    warm(b.vis ? this.lastHeat * 0.75 : 5, 1, this.glow.color);
    this.glow.intensity = b.vis
      ? (26 + 50 * hot * hot + 50 * hot + this.uFl.value * 60) *
        (0.93 + 0.07 * Math.sin(now * 43)) *
        (0.06 + 0.94 * lit) *
        (1 - 0.55 * this.c.brace) *
        (hs < 0 ? 0.75 : hs > 0 ? 1 - 0.6 * Math.min(1, hot) : 1)
      : bl * (110 + 380 * g.pow) + 6;
    /* light falls off with the square of the way, so whoever stands next to a hot one would burn out white: hold it to what a face can take */ if (
      b.vis
    ) {
      const q = this.glow.position,
        near = Math.min(
          (q.x - g.r.x) ** 2 + (q.y - 1.4) ** 2 + (q.z - g.r.z) ** 2,
          (q.x - p.x) ** 2 + (q.y - 1) ** 2 + (q.z - p.z) ** 2,
        );
      this.glow.intensity = Math.min(
        this.glow.intensity,
        7 * Math.max(1, near),
      );
    }
    // for the title she stands close by it
    if (this.show) this.glow.intensity *= 0.16;
    // behind the ring it is day
    const dawn = smooth01((this.moonT - 0.8) / 2.6);
    this.court.day(dawn);
    K.gold.value = smooth01((this.moonT - 1.6) / 1.8);
    if (dawn) this.moon.position.set(...this.court.place.sun).lerp(NOON, dawn);
    this.moon.intensity =
      this.court.place.power *
      (1 + 0.45 * dawn) *
      (1 - 0.35 * Math.min(1, hot) * (b.vis ? lit : 0));
    this.fill.intensity =
      this.court.place.fill *
      (1 + 0.9 * dawn) *
      (1 - 0.3 * Math.min(1, hot) * (b.vis ? lit : 0));
    this.trT += adt;
    if (b.vis && moving && this.trT > 0.012) {
      this.trT = 0;
      this.tail.push(comet.position, b.r);
      if (Math.random() < (0.25 + hot + Math.min(1, g.pot / 30)) * lit)
        this.fx.spark(
          comet.position.x,
          comet.position.y,
          comet.position.z,
          1,
          1.5 + hot * 2,
          {
            d: 0.8,
            g: 1.5,
            r: 0.05 + hot * 0.03,
            vx: this.vel.x * 0.15,
            vz: this.vel.z * 0.15,
          },
        );
    }
    // while a rival's name stands there large, and behind the title, hers would shine through
    this.court.sign.visible = !this.show && this.named(g);
    this.tail.long = this.show ? 1.5 : 0;
    this.tail.update(
      adt,
      g.pot,
      comet.position,
      b.r,
      b.vis && moving,
      this.cam.position,
      (x, z) =>
        lit *
        Math.min(
          0.5 + 0.5 * smooth01((hyp(x - g.r.x, z - g.r.z) - 0.9) / 2),
          0.5 + 0.5 * smooth01((hyp(x - p.x, z - p.z) - 0.9) / 2),
        ),
    );

    // ---- the last point of all: the whole moon goes into the kiln ----
    this.moonT =
      g.how === 'home' && (g.state === 'boom' || g.state === 'over')
        ? this.moonT + dt
        : 0;
    if (this.moonT > 0.3) {
      const t = this.moonT - 0.3;
      if (K.ring.value < 0) K.from.value.set(b.x, 0, b.z);
      K.ring.value = Math.min(260, 7 * t + 6.5 * t * t);
    }
    // ---- what the glaze mirrors ----
    K.at.value.copy(comet.position);
    K.r.value = b.r;
    warm(this.lastHeat, 1, K.light.value).multiplyScalar(
      b.vis ? (0.7 + 0.8 * Math.min(1, hot)) * lit : 0,
    );
    // ---- the floor and the crowd ----
    this.court.update(
      now,
      dt,
      adt,
      hot * (lit > 0.5 ? 1 : 0.5),
      !!f,
      b.vis ? comet.position.x : g.bx,
      b.vis ? comet.position.z : g.bz,
      alive,
    );
    // ---- where to stand ----
    const inc = f && f.by === 1 && g.state === 'rally' ? f : null;
    this.spot.visible = !!inc && p.st !== 'out';
    let inside = false;
    if (inc) {
      const q = landing(inc),
        d = hyp(p.x - q.x, p.z - q.z),
        left = inc.T - inc.t,
        heavy = inc.kind === 'heavy' || inc.kind === 'backhand';
      inside = d <= reachOf(g) || p.set;
      this.spot.position.set(q.x, 0.1, q.z);
      this.uReach.value = reachOf(g);
      this.uGold.value = goldOf(g);
      this.uIn.value = inside ? 1 : 0;
      this.uGo.value +=
        ((d <= goldOf(g) ? 1 : 0) - this.uGo.value) * (1 - Math.exp(-30 * dt));
      this.uHigh.value = inc.high ? 0.6 + 0.4 * Math.sin(now * 14) : 0;
      this.uHeavy.value = heavy ? (left < braceOf(g) ? 1.6 : 0.45) : 0;
      this.uMate.value = inc.mate ? 1 : 0;
      this.uFar.value = inc.far && !inside ? 1 : 0;
      const out = Math.abs(q.x) > W + 0.25;
      this.uOut.value = out ? 1 : 0;
      this.uT.value =
        left < 0.75 && !inc.mate && !out ? reachOf(g) + left * 2.6 : 0;
      this.uShow.value = ringOf(inc);
      this.spot2.position.copy(this.spot.position);
      this.his.position.set(q.x, 0.55, q.z);
      this.his.quaternion.copy(this.cam.quaternion);
      this.his.scale.setScalar(1.15);
    }
    this.spot2.visible = this.spot.visible;
    this.his.visible = this.spot.visible && !!inc?.mate;
    {
      // the first serve of a match with Enzo in it: her part of the floor, then his. After that his stays, faintly
      const t =
          intro(g) && g.state === 'serve'
            ? g.st < INTRO / 2
              ? 1
              : g.st < INTRO
                ? 2
                : 0
            : 0,
        to =
          g.e.mode === 'mate' && this.view === 'play'
            ? t === 1
              ? 0.42
              : t
                ? 0.6
                : 0.13
            : 0,
        hers = t === 1;
      this.uZone.value += (to - this.uZone.value) * (1 - Math.exp(-14 * dt));
      this.zone.visible = this.uZone.value > 0.02;
      this.uZoneC.value.set(hers ? '#eef4ff' : '#ffc928');
      this.zone.position.set(0, 0.085, hers ? 3.55 : (HIS + D) / 2 + 0.1);
      this.zone.scale.set(W * 2, 1, hers ? 5.9 : D - HIS + 0.2);
    }
    {
      // the place to hit, for as long as his habit leaves it open
      const w = opening(g),
        call = !!g.sign,
        on = w && (g.show || call) && alive && this.view === 'play' ? 1 : 0;
      if (w && on) {
        const t = aimSpot(w),
          // the heron's lies there large, and it beats
          s = call ? 1.55 + 0.1 * Math.sin(now * 9) : 1;
        this.goal.position.set(t.x, 0.08, t.z);
        this.goal.scale.set(2.7 * s, 1, 2.1 * s);
        this.goal2.scale.copy(this.goal.scale);
        this.uCall.value = call ? 1 : 0;
      }
      this.uGoal.value +=
        (on - this.uGoal.value) * (1 - Math.exp(-(on ? 16 : 12) * dt));
      this.goal2.position.copy(this.goal.position);
      this.goal.visible = this.goal2.visible = this.uGoal.value > 0.02;
    }
    const aiming =
        (inc &&
          (p.st === 'run'
            ? p.set
            : !!g.kit.boots && (p.st === 'dive' || p.st === 'lie'))) ||
        (b.hold?.who === 0 && !b.hold.crush) ||
        (g.state === 'serve' && g.side === 0 && this.view === 'play'),
      t = shot(g, inp),
      weak = weakAim(g),
      M = this.AM;
    if (aiming) {
      if (M.o < 0.05) {
        M.x = t.x;
        M.z = t.z;
      }
      M.x += (t.x - M.x) * (1 - Math.exp(-28 * dt));
      M.z += (t.z - M.z) * (1 - Math.exp(-28 * dt));
    }
    M.o += ((aiming ? 1 : 0) - M.o) * (1 - Math.exp(-(aiming ? 22 : 10) * dt));
    this.uTip.value +=
      ((aiming &&
      g.state === 'rally' &&
      (t.slab ||
        // with him on the floor every smash is the right one
        (g.r.out && t.sm) ||
        (this.hints && t.a.x === weak.x && t.a.z === weak.z))
        ? 1
        : 0) -
        this.uTip.value) *
      (1 - Math.exp(-20 * dt));
    // down the hole in the net it would go: red, before it is too late to aim elsewhere
    this.onHole = aiming && alive && t.sink;
    this.uSink.value +=
      ((this.onHole ? 1 : 0) - this.uSink.value) * (1 - Math.exp(-24 * dt));
    this.mark.visible = M.o > 0.02 && this.view === 'play';
    this.uMark.value = M.o;
    // on the slab it lies on top of it
    this.onSlab = aiming && t.slab;
    this.uOn.value +=
      ((this.onSlab ? 0.8 : 0) - this.uOn.value) * (1 - Math.exp(-18 * dt));
    this.mark.position.set(M.x, 0.07 + (this.uOn.value / 0.8) * 1.1, M.z);
    if (aiming) this.uAt.value.set(M.x, M.z);
    else this.uAt.value.set(99, 99);
    this.mark.scale.setScalar(
      1 + (0.05 + 0.08 * this.uTip.value) * Math.sin(now * 9),
    );
    {
      const r = g.r,
        on =
          r.sweep && alive && r.st !== 'out' && this.view !== 'title' ? 1 : 0;
      if (on) this.wakeD = r.sweep;
      this.uWake.value +=
        (on - this.uWake.value) * (1 - Math.exp(-(on ? 16 : 7) * dt));
      this.wake.visible = this.uWake.value > 0.02;
      // her side of it and no more: whatever comes down on it opens her
      const from = -this.wakeD * 4.35,
        len = clamp(Math.abs(r.x - from), 2.9, 3.2);
      if (on || !this.wake.visible)
        this.wake.scale.set(this.wakeD * len, 1, 3.3);
      this.uWakeL.value = Math.abs(this.wake.scale.x);
      this.wake.position.set(
        from + this.wakeD * this.wake.scale.x * this.wakeD * 0.5,
        0.09,
        -5.4,
      );
    }
    {
      const r = g.r,
        gap = r.split >= SPLIT,
        d = Math.sign(r.lean || r.guess),
        on =
          (gap || d) &&
          alive &&
          r.st === 'run' &&
          this.view !== 'title' &&
          // nothing by itself on the one that has been asked for
          !g.sign
            ? 1
            : 0;
      this.uWay.value +=
        (on - this.uWay.value) * (1 - Math.exp(-(on ? 18 : 12) * dt));
      this.way.visible = this.uWay.value > 0.02;
      if (on) {
        this.way.rotation.y = gap ? Math.PI / 2 : d > 0 ? 0 : Math.PI;
        this.way.scale.set(gap ? 5.6 : 2.7, 1, gap ? 1.7 : 1.5);
        this.way.position.set(
          gap ? 0 : r.x + d * 2.3,
          0.09,
          gap ? -4.2 : r.z + 0.25,
        );
      }
    }
    {
      const q = g.dents[0],
        s = this.slab;
      this.slabT += adt;
      if (q) {
        this.slabU += (1 - this.slabU) * (1 - Math.exp(-9 * dt));
        s.visible = true;
        s.position.set(q.x, -0.5 + this.slabU * (q.z > -4 ? 1.35 : 0.95), q.z);
        s.rotation.set(
          Math.sin(now * 9) * 0.1 + 0.12,
          Math.sin(now * 3) * 0.05,
          Math.sin(now * 11) * 0.11,
        );
      } else if (this.slabT < 0.8) {
        const t = this.slabT;
        s.position.y = 0.8 + 7 * t - 10 * t * t;
        s.rotation.x = -t * 11;
      } else {
        s.visible = false;
        this.slabU = 0;
      }
      if (q && this.slabT < 0.8) this.slabT = 9;
    }
    this.cast.update(
      g,
      dt,
      adt,
      now,
      hot,
      comet.position,
      this.court,
      alive,
      frozen,
    );
    this.fx.update(now, dt, adt, this.cam, this.cast.heart, this.cast.far);
    // over the last ten the number goes from white through yellow to red
    const near = clamp((g.heat - (BURST - 10)) / 10, 0, 1),
      // red is for one thing only: it bursts
      say = limit(g) ? 1 : 0,
      look = g.pot * 100 + Math.round(near * 10) * 2 + say;
    this.edge = alive && !this.show ? near : 0;
    if (this.potN !== look) {
      this.potN = look;
      const x = this.potX;
      x.clearRect(0, 0, 256, 128);
      x.font = 'italic 900 92px "Arial Black",Arial';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.lineWidth = 22;
      x.lineJoin = 'round';
      x.strokeStyle = '#0b0d12';
      const text = say ? `${g.pot}!` : String(g.pot);
      x.strokeText(text, 128, 66);
      x.fillStyle = say
        ? '#ff3b1f'
        : `hsl(${Math.round(52 - 14 * near)} 100% ${Math.round(near ? 78 - 20 * near : 100)}%)`;
      x.fillText(text, 128, 66);
      this.potT.needsUpdate = true;
    }
    this.potPop *= Math.exp(-7 * dt);
    // not across a rival's name
    this.pot.visible =
      b.vis && g.pot > 0 && this.view === 'play' && alive && this.named(g);
    {
      const s =
          (0.8 + hot * 0.6) *
          (1 + this.potPop * 0.45) *
          (1 + 0.16 * near * near * Math.sin(now * (9 + 12 * near))),
        r = g.r,
        // beside him, never over his face
        his = comet.position.z < -2.6 && Math.abs(comet.position.x - r.x) < 1.7,
        to = his
          ? comet.position.x < r.x - 0.1 && comet.position.x > -3
            ? -1
            : comet.position.x > 3
              ? -1
              : 1
          : b.hold && (b.hold.brace || b.hold.crush || b.hold.d > 0.24)
            ? b.hold.who
              ? comet.position.x < -0.3
                ? -1
                : 1
              : -1
            : this.onName(comet.position, b.r) || this.onHim(comet.position, g)
              ? comet.position.x < -0.3
                ? -1
                : 1
              : 0;
      this.potS += (to - this.potS) * (1 - Math.exp(-(to ? 20 : 9) * dt));
      const o = Math.abs(this.potS);
      this.pot.position.set(
        comet.position.x + this.potS * (b.r + (his ? 0.75 : 0.3) + s * 0.8),
        comet.position.y + (b.r + 0.4 + s * 0.22) * (1 - o * 0.55),
        comet.position.z,
      );
      this.pot.scale.set(s * 2, s, 1);
      // never up behind the score
      const at = (y: number) =>
          this.project(this.pot.position.x, y, this.pot.position.z).y,
        y = this.pot.position.y,
        k = at(y);
      if (k < 0.24) this.pot.position.y -= (0.24 - k) / (at(y - 1) - k);
    }
    this.camera(g, dt, hot, alive);
    this.usher(g);
    const back = this.parts.length ? this.rehearse() : null;
    if (back) this.sitting();
    this.faces(g, dt, now);
    this.flash = Math.max(0, this.flash - dt * 4.2);
    this.pipe.render();
    if (back) {
      back();
      if (this.load.ready && ++this.seen > 2) {
        this.parts = [];
        this.got = this.played = true;
      }
    }
  }
  /** the panel: Dora or Enzo, large, when a point ends, before a serve, in the replay, and when Enzo saves one */
  private faces(g: Game, dt: number, now: number) {
    this.faceT = Math.max(0, this.faceT - dt);
    let who: 'dora' | 'enzo' | 'foe' | null = null;
    // a beaten rival has his portrait taken, fresh from the kiln
    if (this.view === 'card')
      who =
        // she has gone up to her chair: then it is Dora's picture
        g.loser === 1 && g.last && !this.cast.sits
          ? this.cast.home > 1.9
            ? 'foe'
            : null
          : 'dora';
    else if (this.view === 'replay') who = 'dora';
    else if (this.view === 'play') {
      if (this.faceT > 0) who = 'enzo';
      else if (g.state === 'boom' && g.st > 0.2)
        who = g.loser === 0 && g.points.length % 2 ? 'enzo' : 'dora';
      else if (g.state === 'serve') who = g.points.length % 2 ? 'dora' : 'enzo';
    }
    // once the moon has turned nobody stands before it
    if (!this.panel || (this.moonT && this.view !== 'replay')) who = null;
    const at = this.view;
    if (
      who &&
      (who !== this.face || at !== this.corner) &&
      this.uIn2.value < 0.1
    ) {
      this.face = who;
      this.corner = at;
      this.frame();
    }
    const on = who === this.face && (at === this.corner || !who);
    this.uIn2.value +=
      ((on ? 1 : 0) - this.uIn2.value) * (1 - Math.exp(-(on ? 13 : 16) * dt));
    if (this.uIn2.value < 0.02) return;
    const foe = this.face === 'foe' ? this.cast.foe : null,
      c = foe ?? (this.face === 'enzo' ? this.cast.enzo : this.cast.dora),
      o = c.root,
      // tall ones and wide ones all fit the frame
      [tall, far] = foe
        ? SIT[RIVALS[g.who].id].map((v) => v * foe.k * 1.15)
        : [1.95, 3.3],
      f = this.fcam,
      A = this.A,
      // from the side where the bat is not
      from = foe
        ? 0.3
        : -0.42 * Math.sign((c as typeof this.cast.dora).m.grip.x || 1),
      side = (this.wing2 += (from - this.wing2) * (1 - Math.exp(-7 * dt)));
    o.updateWorldMatrix(true, true);
    if (foe) {
      this.Q.identity();
      A.copy(o.position);
      A.y += tall;
    } else {
      c.body.getWorldQuaternion(this.Q);
      A.set(0, tall, 0);
      c.body.localToWorld(A);
    }
    f.up.set(0, 1, 0).applyQuaternion(this.Q);
    this.P2.set(
      Math.sin(side) * far,
      0.42 + 0.05 * Math.sin(now * 2),
      Math.cos(side) * far,
    ).applyQuaternion(this.Q);
    f.position.copy(A).add(this.P2);
    A.addScaledVector(f.up, 0.2);
    f.lookAt(A);
    const gl = this.glow.intensity;
    const fl = this.fill.intensity;
    this.glow.intensity = Math.min(9, gl * 0.2);
    this.fill.intensity = 2.1;
    const hide: T.Object3D[] = [
        this.comet,
        this.halo,
        this.shadeM,
        this.pot,
        this.tail.mesh,
        this.spot,
        this.spot2,
        this.his,
        this.zone,
        this.goal,
        this.goal2,
        this.mark,
        this.wake,
        this.way,
        this.slab,
        this.blob,
        this.court.root,
        this.fx.root,
        ...[this.cast.foe, this.cast.enzo, this.cast.dora]
          .filter((q) => q.root !== o)
          .map((q) => q.root),
        ...(this.cast.light ? [this.cast.light] : []),
      ],
      was = hide.map((q) => q.visible);
    for (const q of hide) q.visible = false;
    const bg = this.scene.background;
    // a rival stands before the clay he came out of; the pale one before the night
    if (foe && this.court.place.id !== 'halley')
      this.flat
        .copy(
          (this.court.place.id === 'gulp2' ? K.folk : K.clay).value as T.Color,
        )
        .multiplyScalar(0.62);
    else
      this.flat.set('#39414f').lerp(K.deep[0].value as T.Color, foe ? 0 : 0.35);
    this.scene.background = this.flat;
    this.r.setRenderTarget(this.rt);
    this.r.render(this.scene, f);
    this.r.setRenderTarget(null);
    this.scene.background = bg;
    this.glow.intensity = gl;
    this.fill.intensity = fl;
    hide.forEach((q, i) => {
      q.visible = was[i];
    });
  }
  private wing2 = 0.4;
  private flat = new T.Color('#4b5464');
  /** fixed behind her. It breathes with the heat and jumps with the hits; only an ending may turn its head */
  private camera(g: Game, dt: number, hot: number, alive: boolean) {
    const c = this.c,
      b = g.b,
      now = this.now,
      { A, P, cam } = this;
    [c.kx, c.kvx] = spring(c.kx, c.kvx, 0, 22, 0.5, dt);
    [c.ky, c.kvy] = spring(c.ky, c.kvy, 0, 22, 0.5, dt);
    [c.punch, c.pv] = spring(c.punch, c.pv, 0, 16, 0.55, dt);
    c.sh = Math.max(0, c.sh - dt * 2.1);
    const s = this.shakeOn
        ? c.sh * c.sh * 0.4 + (hot > 0.55 && b.f ? (hot - 0.55) * 0.045 : 0)
        : 0,
      k = (r: number) => 1 - Math.exp(-r * dt);
    c.x +=
      (g.p.x * 0.24 + (b.vis ? this.comet.position.x * 0.07 : 0) - c.x) * k(4);
    c.h += (Math.min(1, hot) * (alive ? 1 : 0.3) - c.h) * k(2.4);
    const brace = b.hold?.who === 0 && b.hold.brace ? 1 : 0;
    c.brace += (brace - c.brace) * k(brace ? 9 : 4);
    const far = this.cast.far,
      end =
        g.state === 'boom' &&
        ((g.last && g.loser === 1 && g.st > 0.35 && g.st < 1.0) ||
          ((g.how === 'fence' || g.how === 'sky' || g.how === 'home') &&
            g.loser === 1 &&
            !g.last &&
            g.st > 0.12));
    c.tilt +=
      ((end ? (g.last || g.how === 'home' || g.how === 'sky' ? 1 : 0.45) : 0) -
        c.tilt) *
      k(end ? 3.4 : 4);
    if (this.view === 'title') {
      this.eye.set(0.35 + Math.sin(now * 0.2) * 0.35, 1.75, 15);
      this.look.set(0.25, 1.27, 7);
    } else if (this.view === 'replay') {
      P.set(EYE[0] * this.wing, EYE[1], EYE[2]);
      this.eye.lerp(P, k(3));
      if (g.state === 'boom') A.copy(far0(this.cast.far, g));
      else A.set(b.x * 0.6, clamp(b.y * 0.7, 1.2, 4.5), b.z * 0.75 - 0.6);
      this.look.lerp(A, k(g.state === 'boom' ? 5 : 7));
    } else if (this.moonT > 0.3) {
      // up and back, slowly, until all of it is in the picture
      const u = clamp((this.moonT - 0.3) / 3.4, 0, 1),
        e = u * u * (3 - 2 * u);
      P.set(0, 8.8 + 4.2 * e, 18.9 + 4.6 * e);
      A.set(0, 2.1 + 0.9 * e, -1 - 9 * e);
      this.eye.lerp(P, k(5));
      this.look.lerp(A, k(5));
    } else {
      // when she has won a point the place takes its colour: a step back, to see it; the match point, further
      const mine = g.state === 'boom' && g.loser === 1,
        done = g.last && g.loser === 1 && (mine ? g.st > 1.0 : true);
      c.wide +=
        ((this.view === 'play' && (mine || g.state === 'over')
          ? done
            ? 1
            : g.last || g.st < 0.2
              ? 0
              : 0.45
          : 0) -
          c.wide) *
        k(2.6);
      P.set(
        c.x,
        c.wide * 2.6 + 8.8 - c.h * 0.9 - c.brace * 2.6,
        c.wide * 3.4 + 18.9 - c.h * 0.7 + c.punch * 0.55 - c.brace * 1.2,
      );
      A.set(
        c.x * 0.75,
        2.1 + c.h * 0.35 - c.brace * 1.9 - (this.view === 'card' ? 3.2 : 0),
        -1,
      );
      if (c.tilt > 0.001)
        A.lerp(this.P2.set(far.x, far.y, far.z), Math.min(0.85, c.tilt));
      const q = k(this.view === 'card' ? 4 : 16);
      this.eye.lerp(P, q);
      this.look.lerp(A, q);
    }
    cam.position.copy(this.eye);
    cam.position.x += c.kx * 0.12 + Math.sin(now * 71) * s;
    cam.position.y += c.ky * 0.06 + Math.sin(now * 93 + 1) * s;
    A.copy(this.look);
    A.x += c.kx * 0.05;
    cam.lookAt(A);
    cam.rotateZ(c.kx * 0.004 + Math.sin(now * 57) * s * 0.03);
  }
  private P2 = new T.Vector3();
  cut() {
    this.eye.set(this.c.x, 8.8, 18.9);
    this.look.set(this.c.x * 0.75, 2.1, -1);
  }
  /** `end`: how the point ends */
  side(g: Game, end: Game) {
    // on the side she is not on; for a comet that comes down beside the court, on the other side from that
    this.wing = (end.how === 'out' ? end.bx : g.p.x) > 0 ? -1 : 1;
    this.eye.set(EYE[0] * this.wing, EYE[1], EYE[2]);
    this.look.set(g.b.x * 0.6, 1.6, g.b.z * 0.75 - 0.6);
  }
  private wing = 1;
  eye0 = EYE;
  /** for the checks: what of the place stands nearer than `at`, seen from `eye`: how far away, or 0 if nothing does */
  covered(eye: [number, number, number], at: [number, number, number]) {
    const o = new T.Vector3(...eye),
      v = new T.Vector3(...at).sub(o),
      l = v.length(),
      ray = new T.Raycaster(o, v.normalize(), 0.05, l - 0.9);
    this.scene.updateMatrixWorld();
    const hit = ray.intersectObject(this.court.root, true).find((h) => {
      for (let q: T.Object3D | null = h.object; q; q = q.parent)
        if (!q.visible) return false;
      const m = (h.object as T.Mesh).material as T.Material;
      return !m?.transparent;
    });
    return hit ? hit.distance : 0;
  }
  /** the seconds of a point's ending, for whoever has to wait for it */
  static endTime = endTime;
  /** the next match (who is met, how many have been beaten), made and drawn once out of sight while a picture is up */
  private want = '';
  private got = false;
  private parts: T.Object3D[] = [];
  private seen = 0;
  /** what only a match shows has had its turn */ private played = false;
  async prepare(n: number, beaten: number) {
    const key = `${n}/${beaten}`;
    if (this.want === key) return;
    this.want = key;
    this.due = beaten;
    this.got = false;
    this.parts = [];
    try {
      await fetchRival(RIVALS[n].id);
    } catch (e) {
      // the line was cut: it is asked for again
      console.warn(e);
      await new Promise((ok) => setTimeout(ok, 1500));
      if (this.want === key) this.want = '';
      return;
    }
    if (this.want !== key) return;
    const a = await this.court.prepare(n, beaten);
    await rest();
    if (this.want !== key) return;
    const b = this.cast.prepare(RIVALS[n].id);
    this.seen = 0;
    this.parts = [...a, ...b];
    if (!this.played)
      this.parts.push(
        this.spot,
        this.spot2,
        this.his,
        this.zone,
        this.goal,
        this.goal2,
        this.mark,
        this.tail.mesh,
        this.wake,
        this.way,
        this.slab,
        this.pot,
        this.comet,
        this.halo,
        this.shadeM,
        this.blob,
        this.court.sign,
        ...this.fx.parts(),
      );
  }
  /** while a match is played: the one after him, and whoever ought to sit in the front row */
  async ahead(n: number, beaten: number) {
    if (this.ahead0 >= n) return;
    this.ahead0 = n;
    try {
      await fetchRival(RIVALS[n].id);
      for (let i = 0; i < Math.min(beaten, 8); i++)
        await fetchRival(RIVALS[i].id);
    } catch {
      /* it is asked for again when he is wanted */
    }
  }
  private ahead0 = -1;
  private late: T.Object3D | null = null;
  private lateN = 0;
  /** the front row fills up behind everybody's back: one at a time, first drawn far below the moon, and only while nothing is in the air */
  private usher(g: Game) {
    if (this.late) {
      if (!this.load.ready || ++this.lateN < 3) return;
      this.scene.remove(this.late);
      this.late.position.y = 0;
      this.late.traverse((o) => (o.frustumCulled = true));
      this.late = null;
    }
    const calm =
      this.view === 'title' || (this.view === 'play' && g.state === 'serve');
    if (!calm || this.parts.length || !this.played) return;
    if (this.view === 'play') this.court.seatLate();
    const o = this.court.comer(this.due);
    if (!o) return;
    o.position.y = -3000;
    o.traverse((q) => (q.frustumCulled = false));
    this.scene.add(o);
    this.late = o;
    this.lateN = 0;
  }
  private due = 0;
  /** the match that is up already: played again, there is nothing to make */ private now0 =
    '';
  stands(n: number, beaten: number) {
    return this.now0 === `${n}/${beaten}`;
  }
  prepared(n: number, beaten: number) {
    return this.got && this.want === `${n}/${beaten}`;
  }
  /** everything the next match needs stands far below the moon for a few frames: drawn, and never seen */
  private rehearse() {
    const l = this.parts.map((o) => ({
        o,
        v: o.visible,
        y: o.position.y,
        n: (o as T.InstancedMesh).count,
      })),
      wide: T.Object3D[] = [];
    for (const { o, v, n } of l) {
      // what the title shows already stays where it is
      if (v && n !== 0 && o.parent) continue;
      o.visible = true;
      o.position.y -= 3000;
      if (n === 0) (o as T.InstancedMesh).count = 1;
    }
    const all = (o: T.Object3D) =>
      o.traverse((q) => {
        if (q.frustumCulled) {
          q.frustumCulled = false;
          wide.push(q);
        }
      });
    // the first time, whatever stands outside the title's view as well
    if (this.played) for (const q of l) all(q.o);
    else all(this.scene);
    return () => {
      for (const { o, v, y, n } of l) {
        o.visible = v;
        o.position.y = y;
        if (n === 0) (o as T.InstancedMesh).count = 0;
      }
      for (const q of wide) q.frustumCulled = true;
    };
  }
  /** the same for the portrait, that has a small picture of its own */
  private sitting() {
    const hide = [
        this.court.root,
        this.fx.root,
        this.comet,
        this.halo,
        this.shadeM,
        this.pot,
        this.tail.mesh,
        this.spot,
        this.spot2,
        this.his,
        this.zone,
        this.goal,
        this.goal2,
        this.mark,
        this.wake,
        this.way,
        this.slab,
        this.blob,
      ],
      was = hide.map((q) => q.visible);
    for (const q of hide) q.visible = false;
    this.r.setRenderTarget(this.rt);
    this.r.render(this.scene, this.fcam);
    this.r.setRenderTarget(null);
    hide.forEach((q, i) => {
      q.visible = was[i];
    });
  }
}
