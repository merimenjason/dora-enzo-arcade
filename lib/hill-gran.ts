// A Nice Quiet Hill: the end of the road. The last ring runs from head to head, and from the blue mountains somebody answers. She has
// slept so long that a whole country lies on her. She sits up, she stands, and she lifts him, friends and towns and all, onto her
// own head. There he lies down again, and is a hill.
import * as T from 'three/webgpu';
import { float, max, mix as mix3, normalLocal, positionGeometry, positionLocal, sin, smoothstep, step as edge, uniform, vec3, vertexColor } from 'three/tsl';
import { LAST } from './hill-days.js';
import type { Game } from './hill-game.js';
import { fetchBody } from './hill-doll.js';
import { Giant, SIZE } from './hill-giant.js';
import { HILL, STAND, U, aI, many } from './hill-world.js';
import { CLOAK, dress, type Her } from './hill-her.js';
import { birds, clod, green, isle } from './hill-isles.js';
import { LIFT, MORE, TIMES, makeCrown } from './hill-crown.js';
import type { Houses } from './hill-houses.js';
import type { Ink } from './hill-ink.js';
import { GOLDV, PI, at, ball, clamp, clay, dice, ek, grp, lump, mesh, mix, part, sm } from './hill-kit.js';

/** how far off she sleeps */
const FAR = 840,
  /** how much of her shows while she is one more wooded hill, and when her brow has come up out of the earth */ PEAK = 92,
  BROW = 182,
  /** when the picture is cut: his ground goes dark, and then he stands on her hand */ CUT = 50,
  /** and one before she opens her eyes: the two on his brow, close, looking where the answer came from */ PAIR = 16.4,
  /** two pictures cut in while she stands there and the clock of the rest waits: his face as he looks up at her, and her hand */ FACE = 45.4,
  HAND = 47.4,
  /** from here on it is evening, and one may go when one likes */ REST = 72;
/** what is heard, and when */
const CUES: [number, string][] = [
  [11.6, 'answer'], [18, 'eyes'], [23, 'rise'], [25, 'fall'], [27.5, 'fall'], [30.5, 'fall'], [33.5, 'fall'], [36, 'stand'], [45, 'stood'],
  [62.5, 'set'], [66, 'sit'], [REST, 'rest'],
];
/** in the picture of his face: from here on one looks over her shoulder */
const FAR_OFF = 2.3;
const SHOT = { pair: 3, face: 3.9, hand: 4.8 };
/** where the two of them stand for it */
export const BROW_AT = [2.1, 9.2] as const;
/** how large the hand is; in the picture with it: when it has come down, when it lies under him, when it goes up */
const HOLD = 250,
  DOWN = 1.7,
  UNDER = 2.8,
  OFF = 3.1;
const UP = new T.Vector3(0, 1, 0),
  LIES = new T.Euler();
interface Key {
  t: number;
  /** where the eye is: round him, how far, how high */ a: number;
  d: number;
  y: number;
  /** what it looks at */ to: [number, number, number];
  fov: number;
}
// prettier-ignore
const KEYS: Key[] = [
  { t: 0, a: 0.72, d: 62, y: 34, to: [0, -3, 0], fov: 59 },
  { t: 7, a: 0.76, d: 66, y: 34, to: [0, -3, 0], fov: 59 },
  // round him, with all of them in the middle, and only then up to the mountains
  { t: 10.2, a: 2.7, d: 78, y: 30, to: [0, -2, 14], fov: 58 },
  { t: 12, a: 3.36, d: 74, y: 17, to: [0, 30, 500], fov: 54 },
  // while the lights go on it creeps towards the mountain
  { t: 17, a: 3.33, d: 70, y: 18, to: [0, 50, 560], fov: 38 },
  { t: 19.5, a: 3.32, d: 72, y: 15, to: [0, 56, 720], fov: 34 },
  { t: 22.6, a: 3.32, d: 72, y: 15, to: [0, 56, 720], fov: 32 },
  { t: 27, a: 3.32, d: 70, y: 14, to: [0, 160, 780], fov: 52 },
  { t: 36, a: 3.3, d: 68, y: 12, to: [0, 262, 800], fov: 61 },
  { t: 45, a: 3.28, d: 66, y: 8, to: [0, 318, 800], fov: 63 },
  { t: CUT, a: 3.27, d: 64, y: 8, to: [0, 322, 800], fov: 62 },
  { t: CUT + 0.01, a: 3.15, d: 116, y: 38, to: [0, -4, 200], fov: 60 },
  { t: 59, a: 3.13, d: 108, y: 34, to: [0, 0, 200], fov: 60 },
  { t: 65, a: 3.62, d: 104, y: 50, to: [0, -14, 6], fov: 52 },
  { t: REST, a: 3.95, d: 78, y: 32, to: [0, -3, 0], fov: 50 },
];
/** his height against her, after the cut: the crown of her head seen from his own */
const RISE: [number, number][] = [[CUT, 440], [52.6, 262], [53.6, 238], [55.8, 158], [58.6, 134], [62.6, -58], [64.5, -49], [65.6, -49], [70, HILL - 3 - LIFT]];
const along = (k: [number, number][], t: number) => {
  let i = 0;
  while (i < k.length - 2 && t > k[i + 1][0]) i++;
  return mix(k[i][1], k[i + 1][1], sm(k[i][0], k[i + 1][0], t));
};
interface Slab {
  o: T.Mesh;
  by: T.Object3D;
  t: number;
  v: T.Vector3;
  w: T.Vector3;
  off: boolean;
}
/** a village that nobody lets fall: from her shoulder down into her open hand */
interface Gift {
  o: T.Mesh;
  by: T.Object3D;
  to: T.Object3D;
  t: number;
  long: number;
}
export function makeGran(S: T.Scene, P: T.Group, ink: Ink, cam: T.PerspectiveCamera, H: Houses) {
  const rnd = dice(1234),
    G = grp(S),
    X = {
      /** seconds since the last ring; below 0 it has not come */ t: -1,
      on: false,
      cues: [] as string[],
      veil: 0,
      crouch: 0,
      /** 1 when his eyes are to be shut */ doze: 0,
      ground: STAND,
      /** 1 when they stand on her hand */ stands: 0,
      night: 0,
      shake: 0,
      seen: false,
      /** the picture cut in just now, and how long it has been there */ shot: '' as '' | 'pair' | 'face' | 'hand',
      st: 0,
      /** he looks up at her (degrees), and waves */ up: 0,
      wave: 0,
      rest: REST,
    },
    lamps = uniform(0),
    V = new T.Vector3(),
    W = new T.Vector3(),
    A = new T.Vector3(),
    Q = new T.Quaternion(),
    M = new T.Matrix4();
  G.visible = false;
  G.rotation.order = 'YXZ';
  let b: Giant | null = null,
    coming: Promise<void> | null = null,
    her: Her | null = null,
    crown: ReturnType<typeof makeCrown> | null = null,
    crownAt: T.Group | null = null,
    hat: T.Group | null = null,
    blink = 0,
    blinkAt = 0,
    rise = 0,
    puffN = 0;
  const slabs: Slab[] = [],
    gifts: Gift[] = [];
  // ---- the mountains that are none, left and right of her
  const range = grp(S);
  range.visible = false;
  {
    // sure blue faces, as if cut from paper, the light ones on the side of the sun
    const m = clay({ flatShading: true, roughness: 0.7 });
    m.emissiveNode = vertexColor().rgb.mul(0.42);
    for (const [x, z, r, h, c] of [[-560, 260, 330, 0.62, 0], [-1020, 60, 380, 0.75, 1], [600, 200, 350, 0.55, 1], [1080, 40, 400, 0.8, 0], [-330, 520, 300, 0.95, 2], [380, 560, 320, 0.9, 2], [-1500, 200, 420, 0.7, 2], [1560, 200, 420, 0.7, 1]])
      mesh(range, part(lump(r, 2, 0.3), ['#1d57d6', '#2a6be4', '#1a49b8'][c], at(x, 0, FAR + z, 1, h * 1.15, 1, 0, x)), m, false);
  }
  // ---- dust, and clouds around her waist
  const PUFFS = 64,
    // cream above, apricot below, with a sure edge between them
    pm = new T.MeshStandardNodeMaterial({ roughness: 1 }),
    cream = mix3(mix3(vec3(0.95, 0.34, 0.1), vec3(1, 0.6, 0.24), smoothstep(-0.5, -0.42, normalLocal.y)), vec3(1, 0.84, 0.52), smoothstep(0.02, 0.1, normalLocal.y)),
    puffs = new T.InstancedMesh(ball(1, 14), pm, PUFFS),
    pf = Array.from({ length: PUFFS }, () => ({ x: 0, y: 0, z: 0, r: 0, t: 9, l: 1, vx: 0, vy: 0 }));
  pm.colorNode = cream.mul(0.8);
  pm.emissiveNode = cream.mul(0.3);
  puffs.frustumCulled = false;
  puffs.visible = false;
  S.add(puffs);
  const puff = (x: number, y: number, z: number, r: number, l: number, vx = 0, vy = 8) => Object.assign(pf[puffN++ % PUFFS], { x, y, z, r, l, vx, vy, t: 0 });
  // ---- a bank of clouds that rolls out from under her feet; later, when he stands on her hand, a whole sea of them far below
  const cloudK = uniform(0),
    high2 = uniform(0),
    bank = (() => {
      const a: number[] = [];
      for (let i = 0; i < 230; i++) {
        const near = i < 150,
          q = near ? (i / 150) * PI * 2 + rnd() * 0.2 : rnd() * PI * 2,
          r = near ? 235 + rnd() * 190 : 430 + rnd() * 330;
        a.push(Math.sin(q) * r * 1.25, -Math.cos(q) * r * 0.62, 24 + rnd() * rnd() * 58, rnd());
      }
      const i = aI(),
        p = positionGeometry,
        // the near ones come first
        k = smoothstep(i.w.mul(0.5), i.w.mul(0.5).add(0.5), cloudK),
        s = i.z.mul(k).mul(high2.mul(0.5).add(1)),
        m = new T.MeshStandardNodeMaterial({ roughness: 1 }),
        out = k.mul(0.35).add(0.65).mul(high2.mul(0.7).add(1));
      m.positionNode = vec3(p.x.mul(s).add(i.x.mul(out)), p.y.mul(s).mul(0.8).add(s.mul(0.25)), p.z.mul(s).add(i.y.mul(out.add(high2.mul(1.3)))));
      m.colorNode = cream.mul(0.85);
      m.emissiveNode = cream.mul(0.34);
      const o = new T.Mesh(many(part(ball(1, 14), '#ffffff'), a), m);
      o.frustumCulled = false;
      o.visible = false;
      S.add(o);
      return o;
    })();
  // ---- what breaks off and falls, and the birds that lived there
  const CLODS = 90,
    clods = new T.InstancedMesh(clod(false), clay({ flatShading: true }), CLODS),
    cl = Array.from({ length: CLODS }, () => ({ x: 0, y: -9999, z: 0, r: 0, vx: 0, vy: 0, vz: 0, a: 0, w: 0 })),
    FLOCK = 20,
    flock = birds(FLOCK),
    fly = Array.from({ length: FLOCK }, (_, i) => [rnd() * PI * 2, 0.55 + rnd() * 0.75, rnd(), (i % 5 ? 1 : -1) * (0.13 + rnd() * 0.1), 0.75 + rnd() * 0.6]);
  let clodN = 0;
  clods.frustumCulled = false;
  S.add(clods, flock.o);
  clods.visible = flock.o.visible = false;
  const crumb = (x: number, y: number, z: number, n: number, v: number) => {
    for (let i = 0; i < n; i++) Object.assign(cl[clodN++ % CLODS], { x: x + (rnd() - 0.5) * 40, y: y - rnd() * 14, z: z + (rnd() - 0.5) * 20, r: 3 + rnd() * 6.5, vx: v * (0.4 + rnd()) + (rnd() - 0.5) * 16, vy: 8 + rnd() * 16, vz: (rnd() - 0.5) * 16, a: rnd() * 6, w: (rnd() - 0.5) * 7 });
  };

  // ---- her hand, as large as a field
  const palm = grp(P),
    curl = uniform(0);
  /** the sculpture lies with the finger tips to the front: turned round, and the hollow of the palm under his feet */
  async function sculpt() {
    let g: T.BufferGeometry | null = null;
    (await fetchBody('hand')).scene.traverse((o) => void ((o as T.Mesh).isMesh && (g = (o as T.Mesh).geometry)));
    const m = new T.MeshStandardNodeMaterial({ roughness: 0.62 }),
      p = positionLocal,
      wave = sin(p.x.mul(17)).mul(0.012).add(sin(p.x.mul(41).add(1)).mul(0.005)),
      // the bands of rock across her arm: at three places, each with one sure edge
      band = (lo: number, hi: number) => edge(lo, p.z.negate().add(wave)).mul(edge(p.z.negate().add(wave), hi)),
      far = max(p.z.sub(0.42), 0);
    // the fingers come up as she lifts
    m.positionNode = vec3(p.x, p.y.add(far.mul(far).mul(curl)), p.z.sub(far.mul(far).mul(curl).mul(0.4)));
    m.colorNode = mix3(vertexColor().rgb, vec3(0.13, 0.07, 0.3), band(0.2, 0.29).add(band(0.42, 0.54)).add(band(0.68, 0.83)).mul(0.8));
    // the same skin as she has
    m.colorNode = (m.colorNode as unknown as ReturnType<typeof vec3>).mul(vec3(1.22, 0.98, 1.1));
    m.emissiveNode = (m.colorNode as unknown as ReturnType<typeof vec3>).mul(0.3);
    const o = mesh(palm, g!, m, false);
    o.rotation.y = PI;
    o.scale.setScalar(HOLD);
    o.position.set(0.19 * HOLD, -0.012 * HOLD, 0.33 * HOLD);
    o.frustumCulled = false;
  }
  palm.position.y = STAND;
  palm.rotation.y = 1.36;
  palm.visible = false;

  // ---- she, and the country on her
  async function build() {
    const rest = () => new Promise((r) => setTimeout(r)),
      body = new Giant(await fetchBody(Giant.file('gran')), 'gran');
    body.doll.mesh.castShadow = false;
    G.scale.setScalar(TIMES);
    G.add(body.doll.root);
    await rest();
    her = dress(body);
    await rest();
    // places on her: a point of the sculpture that looks up, and the bone it goes with. All in her own measure
    const geo = body.doll.mesh.geometry,
      ps = geo.attributes.position,
      ns = geo.attributes.normal,
      si = geo.attributes.skinIndex,
      sw = geo.attributes.skinWeight,
      mark = geo.attributes._mark,
      bones = body.doll.mesh.skeleton.bones,
      place = (up: number, ok: (p: T.Vector3, what: number) => boolean) => {
        for (let n = 0; n < 900; n++) {
          const i = (rnd() * ps.count) | 0,
            p = new T.Vector3().fromBufferAttribute(ps, i);
          if (ns.getY(i) < up) continue;
          let k = 0;
          for (let j = 1; j < 4; j++) if (sw.getComponent(i, j) > sw.getComponent(i, k)) k = j;
          const name = bones[si.getComponent(i, k)].name;
          if (/hand|foot/.test(name) || (p.y > 0.3 && p.y < 0.72 && p.z > 0.1) || (p.y > 0.05 && p.z > 0.12 && Math.abs(p.x - 0.07) < 0.24) || !ok(p, Math.round(mark.getZ(i)))) continue;
          return { name, p, n: new T.Vector3().fromBufferAttribute(ns, i) };
        }
        return null;
      },
      things = { tree: new Map<string, T.Matrix4[]>(), lamp: new Map<string, T.Matrix4[]>() },
      land = [0, 1, 2, 3].map(() => new Map<string, T.Matrix4[]>()),
      put = (l: Map<string, T.Matrix4[]>, bone: string, m: T.Matrix4) => void l.set(bone, [...(l.get(bone) ?? []), m]),
      taken: [T.Vector3, number][] = [],
      free = (p: T.Vector3, r: number) => taken.every(([q, z]) => q.distanceTo(p) > (r + z) * 0.86);
    // terraces of country on her shoulders and her back, each with houses, trees and a path; and on her hat, while she is a hill
    for (let i = 0; i < 38; i++) {
      const onHat = i < 9,
        r = onHat ? 0.075 + rnd() * 0.05 : 0.06 + rnd() * 0.055,
        q = place(onHat ? 0.75 : 0.25, (p, k) => (onHat ? p.y > 0.75 && p.z < 0.2 : k === CLOAK && p.y > -0.12 && p.y < 0.5) && free(p, r));
      if (!q) continue;
      taken.push([q.p, r]);
      const bone = onHat ? 'hat' : q.name,
        n = i % 4,
        y = q.p.y - r * (onHat ? 0.02 : 0);
      // it leans outwards, so that one sees what is on it from below
      put(land[n], bone, new T.Matrix4().compose(q.p, Q.setFromUnitVectors(UP, V.set(q.n.x * 0.2, 1, onHat ? 0.12 : 0.55).normalize()), W.setScalar(r)).multiply(at(0, 0, 0, 1, 1, 1, 0, rnd() * 6)));
      for (let j = 0; j <= n; j++) put(things.lamp, bone, at(q.p.x + (rnd() - 0.5) * r, y + r * (0.42 + rnd() * 0.2), q.p.z + (rnd() - 0.2) * r, 0.0062 + rnd() * 0.003));
    }
    await rest();
    for (let i = 0; i < 190; i++) {
      const onHat = i < 80,
        q = place(0.35, (p, k) => (onHat ? p.y > 0.72 : k === CLOAK && p.y > -0.1) && free(p, 0.02));
      if (q) put(things.tree, onHat ? 'hat' : q.name, at(q.p.x, q.p.y - 0.004, q.p.z, 0.011 + rnd() * 0.009, 0.011 + rnd() * 0.009, 0.012, 0, rnd() * 6));
    }
    hat = grp(her.own('head'));
    const lampM = new T.MeshBasicNodeMaterial({ fog: false }),
      soil = clay({ roughness: 0.8 }),
      leafM = clay({ side: T.DoubleSide }),
      isles = [1, 2, 3, 4].map((n) => isle(20 + n * 7, n, 7 - n)),
      bare = [1, 2, 3].map((n) => isle(90 + n * 11, 0, 5 + n)),
      lay = (g: T.BufferGeometry, m: T.Material, l: Map<string, T.Matrix4[]>, lamp = false) => {
        for (const [name, a] of l) {
          const o = new T.InstancedMesh(g, m, a.length);
          a.forEach((q, i) => o.setMatrixAt(i, q));
          o.frustumCulled = false;
          // lamps go on village by village: the order they were put in is the order they are lit
          if (lamp) lit.push(o);
          (name === 'hat' ? hat! : her!.own(name)).add(o);
        }
      };
    lampM.colorNode = GOLDV.mul(1.5).mul(lamps);
    soil.emissiveNode = (soil.emissiveNode as unknown as ReturnType<typeof vec3>).add(vertexColor().rgb.mul(0.26));
    leafM.emissiveNode = vertexColor().rgb.mul(0.26);
    land.forEach((l, n) => lay(isles[n], soil, l));
    lay(green(), leafM, things.tree);
    lay(ball(1, 9), lampM, things.lamp, true);
    await rest();
    // fields and woods that have grown over her: when she sits up they slide off. Nobody lives on those
    for (let i = 0; i < 22; i++) {
      const q = place(0.3, (p, k) => k !== 3 && k !== 4 && p.y > -0.05 && p.y < 0.5);
      if (!q) continue;
      const by = grp(her.own(q.name), q.p.x, q.p.y + 0.015, q.p.z),
        o = mesh(S, bare[i % 3], soil, false),
        r = 26 + rnd() * 26;
      o.scale.setScalar(r);
      o.visible = false;
      by.rotation.y = rnd() * 6;
      slabs.push({ o, by, t: 24 + (i / 22) * 13 + rnd() * 1.5, v: new T.Vector3(), w: new T.Vector3((rnd() - 0.5) * 0.9, 0, (rnd() - 0.5) * 0.9), off: false });
    }
    // and four villages that slide too: those she catches
    for (const [i, [x, y, z, hx, hy, hz, r, t]] of [[0.5, 0.3, 0.22, 0.69, -0.2, 0.31, 44, 37], [-0.52, 0.3, 0.22, -0.69, -0.2, 0.31, 46, 38.2], [0.34, 0.42, 0.2, 0.56, -0.02, 0.24, 27, 40], [-0.36, 0.42, 0.18, -0.57, -0.02, 0.24, 28, 41]].entries()) {
      const side = x > 0 ? 'L' : 'R',
        o = mesh(S, isles[i < 2 ? 2 : 1], soil, false);
      o.scale.setScalar(r);
      o.visible = false;
      gifts.push({ o, by: grp(her.own('shawl'), x, y, z), to: grp(her.own((i < 2 ? 'hand' : 'fore') + side), hx, hy, hz), t, long: 4.2 });
    }
    await sculpt();
    await rest();
    crown = makeCrown(H);
    await rest();
    crown.G.visible = false;
    crown.G.position.y = LIFT / MORE;
    crown.G.scale.setScalar(1 / MORE);
    crownAt = grp(body.pin('head'));
    // true metres, not hers
    crownAt.scale.setScalar(1 / TIMES);
    crownAt.add(crown.G);
    // everything is drawn once under the ground, so that nothing has to be prepared when it is wanted
    crown.G.visible = true;
    // one thing in every picture, so that no picture has to wait for all of them
    await ink.gently([G, palm, bank, range, puffs, clods, flock.o]);
    if (!X.on) hide();
    b = body;
  }
  const lit: T.InstancedMesh[] = [];
  function hide() {
    G.visible = palm.visible = bank.visible = range.visible = puffs.visible = clods.visible = flock.o.visible = false;
    for (const s of gifts) s.o.visible = false;
    for (const s of slabs) {
      s.o.visible = s.off = false;
      s.v.set(0, 0, 0);
    }
    if (crown) crown.G.visible = false;
  }
  const fetch = () => (coming ??= build().catch(() => void (coming = null)));
  function step(g: Game, dt: number, now: number) {
    // she is made ready in the evening before
    if ((g.day === LAST && g.awake && (g.dayT > 4 || g.heads > 0 || g.state === 'end')) || (g.day === LAST - 1 && g.state === 'night')) void fetch();
    if (g.state !== 'end') {
      if (X.on) {
        X.on = false;
        X.t = -1;
        X.veil = X.crouch = X.doze = X.night = X.up = X.wave = 0;
        X.shot = '';
        X.ground = STAND;
        U.room.value = 13.5;
        hide();
      }
      return;
    }
    if (!X.on) {
      X.on = true;
      X.t = Math.min(g.stateT, REST + 8);
      if (X.t < 1) X.t = 0;
    }
    // without her there is nothing to look at: the ring lasts a little longer then
    const was = X.t;
    if (X.shot) {
      X.st += dt;
      if (X.st >= SHOT[X.shot]) {
        // back to her, and she has seen him wave; or on, and he stands high up on her hand
        if (X.shot === 'face') blinkAt = X.t + 0.55;
        else if (X.shot === 'hand') X.t = CUT;
        X.shot = '';
      }
    }
    // while she sits up and stands it goes faster: what falls off her is not the thing to look at
    const goes = b && !X.shot ? dt * (X.t > 24 && X.t < 36 ? 1.5 : X.t > 36 && X.t < 44 ? 1.25 : 1) : 0;
    X.t = b ? X.t + goes : X.t > 6.5 ? X.t : Math.min(X.t + dt, 6.5);
    const t = X.t;
    for (const [c, s] of CUES) if (was < c && t >= c && t - c < 1) X.cues.push(s);
    for (const [at0, s, cue] of [[PAIR, 'pair', ''], [FACE, 'face', 'see'], [HAND, 'hand', 'hand']] as const)
      if (b && was < at0 && t >= at0 && t - at0 < 1) {
        X.shot = s;
        X.st = 0;
        if (cue) X.cues.push(cue);
      }
    if (blinkAt && t > blinkAt) {
      blink = 0.4;
      blinkAt = 0;
    }
    X.up = X.shot === 'face' ? sm(0.1, 0.9, X.st) : X.shot === 'hand' ? sm(0.1, 0.7, X.st) : 0;
    X.wave = X.shot === 'face' ? sm(0.7, 1.15, X.st) : 0;
    X.shake = 0;
    if (!b) X.veil = t > 6.5 ? 1 : 0;
    if (!b || t < 6) return;
    const after = t >= CUT,
      up = sm(23, 35.5, t),
      stand = sm(36, 45, t),
      tilt = after ? 0.1 - sm(59, 62, t) * 0.1 : mix(0.02, 0.3, stand);
    if (!G.visible && t < REST) for (const s of slabs) s.o.visible = !after;
    G.visible = true;
    range.visible = true;
    // over her shoulder nothing is to stand between her and him
    const over = X.shot === 'face' && X.st >= FAR_OFF;
    G.visible = !over;
    bank.visible = t > 22 && !over;
    // ---- she
    b.pose({
      ph: 0, stride: 0, crouch: 1 - stand,
      // when she stands and has seen him wave she smiles with shut eyes, as somebody does who has waited for it
      open: t < 18 || blink > 0 || t > 63 || (t > 48.1 && !after) ? 0 : t < 18.6 ? 0.4 : 0.86,
      nod: (tilt * 180) / PI,
      sway: Math.sin(now * 0.4) * (after ? 0.4 : 1),
      handR: after && t < 62 ? A.set(0, -4 / MORE, 60 / TIMES / MORE) : null,
      handU: 0,
    }, dt);
    blink = Math.max(0, blink - dt);
    G.rotation.set(tilt, PI, Math.sin(t * 9) * 0.004 * up * (1 - stand));
    const big = after ? MORE : 1,
      high = TIMES * big * b.high;
    G.scale.setScalar(TIMES * big);
    if (after) {
      const y = along(RISE, t);
      G.position.set(0, y, mix(300, 0, sm(58.9, 64.4, t)));
      X.ground = y - high;
    } else {
      G.position.set(0, STAND + mix(mix(PEAK, BROW, sm(17, 18.3, t)), high, up), FAR);
      X.ground = STAND;
    }
    G.updateMatrixWorld(true);
    // her mouth goes under behind his friends; what is left of it at the edge of her nose would look like a crack
    her!.mouth.value = after ? 1 - sm(54.2, 55.6, t) : 1;
    // she looks at him all the time
    her!.look(V.set(0, 0, 0), dt);
    range.position.y = X.ground;
    range.visible = !after;
    // ---- what lay on her
    for (const s of slabs) {
      if (after) s.o.visible = false;
      if (!s.o.visible) continue;
      if (!s.off) {
        s.by.matrixWorld.decompose(s.o.position, s.o.quaternion, V);
        if (t > s.t) {
          s.off = true;
          W.copy(s.o.position).sub(G.position).setY(0).normalize();
          // to the side, never across her face
          s.v.set((W.x < 0 ? -1 : 1) * (26 + Math.abs(W.x) * 26), 4, W.z * 12);
          crumb(s.o.position.x, s.o.position.y, s.o.position.z, 4, s.v.x);
        }
        continue;
      }
      s.v.y -= 21 * dt;
      s.o.position.addScaledVector(s.v, dt);
      s.o.quaternion.premultiply(Q.setFromAxisAngle(V.copy(s.w).normalize(), s.w.length() * dt));
      if (s.o.position.y < X.ground - 12) {
        s.o.visible = false;
        for (let i = 0; i < 2; i++) puff(s.o.position.x + (rnd() - 0.5) * 60, X.ground + 10, s.o.position.z - 20, 50 + rnd() * 40, 5, (rnd() - 0.5) * 20);
        X.shake = 0.5;
      }
    }
    // ---- and four villages that are not let fall: they glide into her hands
    for (const q of gifts) {
      q.o.visible = !after && t < CUT;
      if (!q.o.visible) continue;
      const u = clamp((t - q.t) / q.long, 0, 1),
        e = u * u * (3 - 2 * u);
      q.by.getWorldPosition(V);
      q.to.getWorldPosition(W);
      q.o.position.lerpVectors(V, W, e);
      // outwards round the shoulder, and it rocks like a boat
      q.o.position.x += Math.sign(W.x) * Math.sin(u * PI) * 70;
      q.o.position.z -= Math.sin(u * PI) * 60;
      q.o.position.y += Math.sin(u * PI) * 26 + (u >= 1 ? Math.sin(now * 1.3 + q.t) * 1.6 : 0);
      q.o.rotation.set(Math.sin(now * 1.7 + q.t) * 0.1 * Math.sin(u * PI) - 0.42 * e, q.t, Math.sin(u * PI * 2) * 0.22);
    }
    clods.visible = !after && t > 22;
    if (clods.visible) {
      cl.forEach((c, i) => {
        if (c.r > 0) {
          c.vy -= 34 * dt;
          c.x += c.vx * dt;
          c.y += c.vy * dt;
          c.z += c.vz * dt;
          c.a += c.w * dt;
          if (c.y < X.ground - 10) c.r = 0;
        }
        clods.setMatrixAt(i, at(c.x, c.y, c.z, Math.max(0.0001, c.r), Math.max(0.0001, c.r), Math.max(0.0001, c.r), c.a, c.a * 0.7, 0));
      });
      clods.instanceMatrix.needsUpdate = true;
    }
    // ---- the birds that slept on her: up when she opens her eyes, and then round her head
    flock.o.visible = t > 12.8 && t < REST;
    flock.size.value = after ? 4 : 15;
    if (flock.o.visible) {
      const hx = G.position.y,
        k = after ? 0.52 : mix(0.34, 0.86, up);
      fly.forEach(([a, r, p, w, s], i) => {
        // the first few wake with the lights, one after the other
        const early = i < 10,
          up2 = early ? sm(12.8 + i * 0.28, 19.5 + i * 0.28, t) : sm(18.2, 24, t);
        const q = a + now * w,
          R = r * 330 * k * mix(0.35, 1, up2);
        flock.set(i, Math.sin(q) * R, mix(hx - 40, hx + (p - 0.62) * 330 * k + Math.sin(now * 0.6 + i) * 9, up2), G.position.z - 60 + Math.cos(q) * R * 0.62, q + (w > 0 ? PI / 2 : -PI / 2), w > 0 ? -0.35 : 0.35, s * (after ? 4 : 15) * sm(0, 0.12, up2));
      });
    }
    if (t > 23 && t < 45 && Math.random() < dt * 5) puff((rnd() - 0.5) * 700, X.ground + 6, FAR - 230 + rnd() * 80, 26 + rnd() * 40, 5, (rnd() - 0.5) * 26, 9);
    if (t > 23 && t < 44) X.shake = Math.max(X.shake, 0.06);
    if (between(was, t, CUT + 0.05)) for (let i = 0; i < 14; i++) puff((rnd() - 0.5) * 120, STAND + 2, -50 + rnd() * 100, 10 + rnd() * 8, 2.4, (rnd() - 0.5) * 24, 9);
    puffs.visible = t > 22 && t < 62 && !over;
    pf.forEach((p, i) => {
      p.t += dt;
      const u = p.t / p.l,
        k = u < 1 ? p.r * Math.sqrt(Math.min(1, u * 3)) * (1 - u * u) : 0.0001;
      p.x += p.vx * dt;
      p.y += p.vy * dt * (1 - Math.min(1, u));
      puffs.setMatrixAt(i, M.makeScale(k, k * 0.7, k).setPosition(p.x, p.y, p.z));
    });
    puffs.instanceMatrix.needsUpdate = true;
    // ---- the clouds: round her feet while she gets up; later one looks down on them
    cloudK.value = after ? 1 : sm(24.5, 40, t);
    U.room.value = after || X.shot === 'hand' ? 130 : 13.5;
    high2.value = after ? 1 : 0;
    bank.position.set(0, after ? STAND - 235 + along(RISE, t) * 0.12 : X.ground - 6, after ? 40 : FAR - 40);
    lamps.value = 0.0001 + sm(12.2, 12.6, t) * (after ? 1 : 1);
    // one village after the other
    for (const o of lit) o.count = Math.ceil(clamp((t - 12.4) / 4.4, 0, 1) * o.instanceMatrix.count);
    // ---- the hand
    X.veil = 0;
    palm.visible = (after && t < 66) || X.shot === 'hand' || over;
    palm.position.set(0, STAND + (after ? 2.6 : 0) - sm(62.6, 64.8, t) * 34, after ? -8 : 0);
    rise = 0;
    curl.value = after ? 0.55 : X.shot === 'hand' ? 0.55 * sm(UNDER, SHOT.hand, X.st) : 0;
    // the hollow lies aslant: she turns her hand until all of them stand on it, and nobody beside it
    const lies = over ? 0 : after ? 1 - sm(62.6, 64.8, t) : X.shot === 'hand' ? sm(UNDER, OFF + 0.5, X.st) : 0;
    palm.rotation.set(0, over ? 0.32 : 1.36, 0);
    X.stands = lies;
    palm.quaternion.premultiply(Q.setFromEuler(LIES.set(0.16 * lies, 0, -0.15 * lies)));
    if (over) {
      // her hand with a village on it, and far below, as small as one of its houses, he
      palm.position.set(-30, 158, 628);
      gifts[0].o.position.set(-24, 171, 622);
      gifts[0].o.rotation.set(0, 0.6, 0);
      gifts[0].o.scale.setScalar(46);
    }
    if (X.shot === 'hand') {
      // it comes down out of the sky beside him, slides under his feet like a spade, and up they go
      const q = X.st,
        low = sm(0, DOWN, q),
        in2 = sm(DOWN, UNDER, q),
        off = (1 - in2) * 128 + (1 - low) * 24;
      palm.position.set(Math.sin(palm.rotation.y) * off, STAND + (1 - low) * 130 - 11 * (1 - in2), Math.cos(palm.rotation.y) * off);
      rise = 150 * Math.max(0, (q - OFF) / (SHOT.hand - OFF)) ** 2;
      X.ground = STAND - rise;
      palm.position.y += 2.6 * lies;
      palm.position.z -= 8 * lies;
      if (q > DOWN - 0.1 && q < UNDER) {
        X.shake = 0.35;
        if (Math.random() < dt * 26) puff(palm.position.x - 60 + (rnd() - 0.5) * 40, STAND + 3, (rnd() - 0.5) * 90, 8 + rnd() * 9, 2.2, -8, 9);
      }
      if (between(q - dt, q, OFF)) X.cues.push('lift');
    }
    // ---- and home: he lies down, and is a hill
    X.crouch = sm(65.4, 69.4, t);
    X.doze = sm(68.5, 70.5, t);
    X.night = sm(60, 71, t) * 0.85;
    if (crown) {
      crown.G.visible = after;
      hat!.visible = !after;
      if (crown.G.visible) crown.step(now);
      crown.lit.value = sm(59.5, 67, t);
    }
  }
  const between = (a: number, z: number, at2: number) => a < at2 && z >= at2;
  /** the eye goes from where one plays to where one sees, and gives itself over altogether */
  function camera(p: T.Vector3, l: T.Vector3, now: number) {
    const t = X.t;
    if (X.shot) {
      const q = X.st,
        s = X.shake;
      if (X.shot === 'pair') {
        // as near as anybody ever comes to them, going nearer still
        const u = q / SHOT.pair;
        P.localToWorld(cam.position.set(-1.6 + u * 0.9, 2.9, 26 - u * 2.6));
        P.localToWorld(l.set(0, 1.7, BROW_AT[1]));
      } else if (X.shot === 'hand') {
        // from the front, from the ground he leaves
        cam.position.set(-34, 4 - rise, 146);
        l.set(12, -12 + sm(OFF, SHOT.hand, q) * 6 - rise * 0.4, 0);
      } else if (q < FAR_OFF) {
        // his face from the front, looking up
        cam.position.set(-9, -21 + q, 47 - q * 1.6);
        l.set(1, -11, 0);
      } else {
        // and over her shoulder: that is how small he is
        const u = (q - FAR_OFF) / (SHOT.face - FAR_OFF);
        cam.position.set(6 - u * 5, 322 - u * 6, 800 - u * 16);
        l.set(4, -122, 0);
      }
      cam.position.x += Math.sin(now * 51) * s;
      cam.position.y += Math.sin(now * 43) * s;
      cam.lookAt(l);
      const f = X.shot === 'pair' ? 27 : X.shot === 'hand' ? 58 : q < FAR_OFF ? 46 : 31;
      if (cam.fov !== f) {
        cam.fov = f;
        cam.updateProjectionMatrix();
      }
      return;
    }
    let i = 0;
    while (i < KEYS.length - 2 && t > KEYS[i + 1].t) i++;
    const a = KEYS[i],
      z = KEYS[i + 1],
      u = sm(a.t, z.t, t),
      on = sm(0.5, 4.6, t),
      // in the evening it goes round slowly, for as long as one likes to look
      az = mix(a.a, z.a, u) + Math.max(0, t - REST) * 0.028 * sm(REST, REST + 5, t),
      d = mix(a.d, z.d, u) * (cam.aspect < 1.5 ? 1.5 / cam.aspect : 1),
      y = mix(a.y, z.y, u),
      s = X.shake;
    V.set(Math.sin(az) * d, y, Math.cos(az) * d);
    p.lerp(V, on);
    l.lerp(W.set(mix(a.to[0], z.to[0], u), mix(a.to[1], z.to[1], u), mix(a.to[2], z.to[2], u)), on);
    cam.position.set(p.x + Math.sin(now * 51) * s * 0.3, p.y + Math.sin(now * 43) * s * 0.4, p.z);
    cam.lookAt(l);
    const f = mix(59, mix(a.fov, z.fov, u), on);
    if (Math.abs(cam.fov - f) > 0.01) {
      cam.fov = f;
      cam.updateProjectionMatrix();
    }
  }
  return {
    X, fetch, step, camera,
    /** whoever clicks is answered: his bell rings a little, and when she looks she blinks */
    poke() {
      if (X.t > 19 && X.t < 61 && blink <= 0) blink = 0.32;
    },
    /** to the evening, for those who have seen it */
    skip() {
      X.shot = '';
      if (b && X.t < 62) X.t = 62;
    },
    get ready() {
      return !!b;
    },
  };
}
export type Gran = ReturnType<typeof makeGran>;
