// A Nice Quiet Hill: the town on the head. Every house is a thing of its own that knows where it wants to stand; plots say what
// they are good for by shining or going dull; streets have a road and bunting; a ghost shows what is about to be put down.
import * as T from 'three/webgpu';
import { dot, float, mix as mixT, normalLocal, positionGeometry, positionLocal, sin, smoothstep, uniform, vec3, vertexColor } from 'three/tsl';
import { BELL_PLOT, OWN, PLOTS, headOf, roadTo, type Lane, type What } from './hill-town.js';
import { BELL, LAST } from './hill-days.js';
import { bedKey } from './hill-beds.js';
import { ahead, built, canSwap, crosses, loose, cost, flying, free, hush, freeBeds, frozen, golden, ifBuilt, ifMoved, lit, luck, today, type Game } from './hill-game.js';
import { FALL, NOTE, UP } from './hill-sneeze.js';
import { netCard, netMove, type Net } from './hill-net.js';
import { GOLD, GOLDV, M0, PI, STONE, at, ball, box, clamp, clay, cyl, ek, grp, join, lump, mesh, mix, part, sm, torus, uNight, uT } from './hill-kit.js';
import type { Tone } from './hill-tags.js';
import { small } from './hill-tree.js';
import { dyed } from './hill-world.js';
import { FLOOR, HIGH, type Houses } from './hill-houses.js';
import type { Fx } from './hill-fx.js';

/** what the hand is doing: over which plot, with which card or which house */
export interface Hand {
  plot: number;
  /** the kind of the card that would be put down here, or -1 */ card: number;
  /** the kind that is in the hand, wherever the hand is, or -1 */ arm: number;
  /** the houses a click would ring now: they light up and the others step back */ ring: number[] | null;
  /** and if it would ring nothing: the house that is still dark */ wait: number;
  /** the plot whose house is in the hand while they fly, or -1 */ held: number;
  /** where the hand is, in the town's measure */ at: T.Vector3;
  /** houses that stand in front of what the hand points at: one looks through them */ clear?: Set<number>;
  /** a gold plot close to the hand, with a card up */ near: number;
  /** the first time they fly: this house, to this plot */ show: { i: number; j: number } | null;
  /** houses that something good can be made of: only after a lost day, or for somebody who does not know where to begin */ glow: number[];
  /** the colour of the line round what the hand means */ tone?: Tone | null;
  /** what every plot would bring with what is in the hand: beds more or less, null where nothing can come down */ nums: (number | null)[] | null;
}
export interface View {
  id: number;
  g: T.Group;
  sq: T.Group;
  top: T.Mesh;
  st: T.Mesh[];
  sail: T.Mesh;
  legs: T.Mesh[];
  line: T.Mesh;
  k: number;
  fl: number;
  /** on which plot */ i: number;
  x: number; z: number; y: number; vx: number; vz: number;
  /** squash */ s: number; v: number;
  /** a hop off the ground */ hop: number; hv: number;
  /** coming down from the hand, 1 to 0 */ drop: number;
  tx: number; tz: number;
  spin: number;
  show: number;
  turn: number;
  look: number;
  gold: number;
}
const V = new T.Vector3(),
  M = new T.Matrix4(),
  Q = new T.Quaternion(),
  E = new T.Euler(),
  C = new T.Vector3(),
  UPV = new T.Vector3(0, 1, 0),
  col = new T.Color(),
  white = new T.Color(0.93, 0.94, 0.96),
  RED = new T.Color('#d8442c');
const DULL = clay();
// shut: the colours sleep under a dull blue
DULL.colorNode = mixT(vec3(dot(vertexColor().rgb, vec3(0.3, 0.59, 0.11))).mul(0.55).add(0.05), vertexColor().rgb, 0.16).mul(vec3(0.72, 0.84, 1.15));
/** frozen through: not dull like a shut one, but white and blue */
const ICE = clay({ roughness: 0.25 });
ICE.colorNode = mixT(vec3(0.55, 0.78, 0.98), vertexColor().rgb, 0.18);
ICE.emissiveNode = vec3(0.04, 0.07, 0.12);
/** a line around a house, as wide everywhere: white for the one the hand would take, gold for those that glow */
const TONE = uniform(new T.Color(1, 1, 1)),
  TONES = { best: new T.Color('#ffc21f'), good: new T.Color('#2fae4a'), bad: new T.Color('#e02a18') };
const edge = (gold: boolean) => {
  const m = new T.MeshBasicNodeMaterial({ side: T.BackSide });
  m.positionNode = positionLocal.add(normalLocal.mul(gold ? 0.24 : 0.2));
  m.colorNode = gold ? GOLDV.mul(sin(uT.mul(5)).mul(0.25).add(1.1)) : TONE.mul(1.35);
  return m;
};
const EDGE = [edge(false), edge(true)];
const HEART = (() => {
  const s = new T.Shape();
  s.moveTo(0, -0.62);
  s.bezierCurveTo(-0.95, 0.1, -0.5, 0.75, 0, 0.3);
  s.bezierCurveTo(0.5, 0.75, 0.95, 0.1, 0, -0.62);
  // it lies on the ground and leans a little towards whoever looks
  return new T.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false, curveSegments: 8 }).rotateX(-1.1);
})();
/** a house one looks through keeps its outline */
const CLEAR = clay({ transparent: true });
CLEAR.opacityNode = float(0.4);
/** the bell stands at the back of the head, where it hides nothing */
export const BELL_AT = new T.Vector3(0, -1.3, -10.4);
/** the ground anywhere on the head: from the plots round about */
export function ground(x: number, z: number) {
  let w = 0,
    y = 0;
  for (let i = 0; i < OWN; i++) {
    const p = PLOTS[i],
      d = (p.x - x) ** 2 + (p.z - z) ** 2 + 0.3,
      k = 1 / (d * d);
    w += k;
    y += k * p.y;
  }
  // past the last plots his head falls away quickly
  const r = Math.hypot(x, z);
  return y / w - (r > 8.2 ? 0.55 * (r - 8.2) ** 1.5 : 0);
}
const SIGNS: Record<What, () => T.BufferGeometry> = {
  wave: () => join([-0.55, 0, 0.55].map((z) => join([-0.72, -0.24, 0.24, 0.72].map((x, i) => part(torus(0.25, 0.075, 6, 10, PI), '#1b8fd0', at(x, 0.16, z, 1, 1, 1, -PI / 2, 0, i % 2 ? PI : 0)))))),
  bough: () => join([part(ball(0.42, 12), '#d9261a', at(-0.35, 0.28, 0.2)), part(ball(0.42, 12), '#d9261a', at(0.4, 0.28, 0.05)), part(cyl(0.05, 0.05, 1.1, 5), '#2f8a2c', at(0, 0.3, -0.5, 1, 1, 1, 0, 0, 1.3))]),
  dream: () => part(torus(0.62, 0.17, 8, 20, PI * 1.25), '#ffd84a', at(0, 0.18, 0, 1, 1, 1, -PI / 2, 0, 1)),
  snow: () => join([0, 1, 2].map((i) => part(box(1.9, 0.1, 0.17), '#ffffff', at(0, 0.18, 0, 1, 1, 1, 0, (i * PI) / 3)))),
  stone: () => part(lump(0.72, 1), '#8a5a3a', at(0, 0.3, 0, 1, 0.6, 1)),
  light: () => join([0, 1].map((i) => part(box(1.0, 0.12, 1.0), '#ff9d1f', at(0, 0.16, 0, 1, 1, 1, 0, (i * PI) / 4)))),
  mist: () => join([-0.4, 0, 0.4].map((z, i) => part(box(1.7 - i * 0.2, 0.1, 0.16), '#8fb4d8', at(i * 0.1, 0.16, z)))),
};
export function makeTown(P: T.Group, fx: Fx, H: Houses) {
  let first = true;
  // the same leaves as in the country, lying on the turf, two tufts to a place
  const bushG = join([small().applyMatrix4(at(-0.35, -1.05, 0.2, 0.92)), small().applyMatrix4(at(0.85, -0.75, -0.5, 0.6, 0.6, 0.6, 0, 1))]),
    bushM = clay({ side: T.DoubleSide });
  bushM.colorNode = dyed(uniform(0.75));
  const falling = new Set<number>(),
    views = new Map<number, View>(),
    spare: View[] = [],
    plots = PLOTS.slice(0, OWN).map((p, i) => {
      const g = grp(P, p.x, p.y, p.z),
        e = 1.6,
        n = V.set(ground(p.x - e, p.z) - ground(p.x + e, p.z), 2 * e, ground(p.x, p.z - e) - ground(p.x, p.z + e)).normalize();
      g.quaternion.setFromUnitVectors(UPV, n);
      const u = uniform(0),
        dark = uniform(0),
        m = clay();
      // pale stone, so that everything on it can be told; a place the day will shut is a dull blue one
      m.colorNode = mixT(vec3(0.83, 0.7, 0.47), vec3(0.2, 0.25, 0.36), dark.mul(0.85)).mul(float(1).sub(u.mul(0.35)));
      // at night the tiles are the brightest ground there is
      m.emissiveNode = GOLDV.mul(u).add(vec3(0.83, 0.7, 0.47).mul(uNight).mul(float(1).sub(dark.mul(0.6))).mul(0.55));
      const pad = mesh(g, part(cyl(1.72, 1.9, 0.6, 6), '#ffffff', at(0, -0.04, 0)), m, false),
        // a heart: whoever lives here loves what the day brings. No gold: that is for what the hand can do
        rim = mesh(g, HEART, RIM, false);
      rim.visible = false;
      const bush = i && p.from > 1 ? mesh(g, bushG, bushM) : null;
      if (bush) bush.rotation.y = i;
      return { g, pad, u, dark, rim, bush, fly: null as T.Vector3 | null, sign: null as T.Mesh | null, what: '' as string, e: 0, d: 0, /** a card put here makes a street */ gold: false };
    });
  const signG: Partial<Record<What, T.BufferGeometry>> = {},
    signM = clay();
  signM.emissiveNode = vertexColor().rgb.mul(uNight).mul(0.5);
  const signOld = signM.clone();
  void signOld;
  // what grows on his brow, where nobody builds: daisies and tufts
  {
    const g: T.BufferGeometry[] = [];
    // round his head, how far out, how high the hair is there, how large
    for (const [a, r, y, k] of [[27, 9.7, -1.25, 1], [38, 10.2, -0.95, 0.8], [44, 9.4, -0.85, 0.7], [-33, 9.6, -1.2, 0.95], [-44, 10.1, -1.25, 0.75], [77, 9.9, -0.8, 0.8], [-74, 9.7, -1.3, 0.8], [104, 9.9, -0.8, 0.7]]) {
      const M = at(Math.sin(a / 57.3) * r, y, Math.cos(a / 57.3) * r, 1, 1, 1, 0, a / 57.3, 0).multiply(at(0, 0, 0, k * 1.15, k * 1.15, k * 1.15, 0.5, 0, 0));
      for (let i = 0; i < 6; i++) g.push(part(ball(0.3, 8), '#fff8ef', at(Math.cos(i * 1.047) * 0.36, 0, Math.sin(i * 1.047) * 0.36, 1, 0.5, 1).premultiply(M)));
      g.push(part(ball(0.24, 8), '#f7b321', at(0, 0.08, 0, 1, 0.7, 1).premultiply(M)));
    }
    for (const [a, r, y] of [[21, 9.4, -1.1], [-24, 9.5, -1.3], [62, 9.6, -0.75], [-58, 9.6, -1.3], [92, 9.5, -0.65], [-88, 9.6, -1.5]])
      for (let i = 0; i < 4; i++) g.push(part(cyl(0, 0.2, 0.85, 5), i % 2 ? '#7fae2c' : '#a4c83a', at(Math.sin(a / 57.3) * r + (i - 1.5) * 0.24, y + 0.3, Math.cos(a / 57.3) * r + (i % 2) * 0.16, 1, 1, 1, 0.2, 0, (1.5 - i) * 0.32)));
    mesh(P, join(g));
  }
  // ghosts: a house about to be put down, the bell that is missing
  const ghostM = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  ghostM.colorNode = GOLDV.mul(1.1);
  ghostM.opacityNode = float(0.46).add(sin(uT.mul(6)).mul(0.08));
  const ghost = mesh(P, H.tops[0], ghostM, false),
    bellGhost = mesh(P, part(H.bell.clone(), '#ffffff', at(BELL_AT.x, BELL_AT.y + 3.4, BELL_AT.z, 1.5)), ghostM, false),
    // one house of glass behind the title, so that nothing has to be prepared later
    through = mesh(P, H.tops[0], CLEAR, false);
  through.visible = false;
  ghost.receiveShadow = false;
  ghost.visible = false;
  // the lines around houses: one for the hand, a few for those that glow
  const edges = Array.from({ length: 6 }, (_, n) => {
    const g = grp(P),
      m = EDGE[n ? 1 : 0],
      q = { g, top: mesh(g, H.tops[0], m, false), st: [0, 1, 2].map(() => mesh(g, H.storeys[0], m, false)), sail: mesh(g, H.sail, m, false) };
    for (const o of [q.top, q.sail, ...q.st]) o.receiveShadow = false;
    g.visible = false;
    return q;
  });
  function rim(n: number, v: View | null) {
    const e = edges[n];
    e.g.visible = !!v;
    if (!v) return;
    v.sq.updateWorldMatrix(true, false);
    e.g.position.copy(v.g.position);
    e.g.quaternion.copy(v.g.quaternion).multiply(Q.setFromEuler(v.sq.rotation));
    e.g.scale.copy(v.sq.scale);
    e.top.geometry = v.top.geometry;
    e.top.position.copy(v.top.position);
    e.st.forEach((o, j) => {
      o.visible = v.st[j].visible;
      o.geometry = v.st[j].geometry;
      o.position.copy(v.st[j].position);
    });
    e.sail.visible = v.sail.visible;
    e.sail.position.copy(v.sail.position);
    e.sail.rotation.copy(v.sail.rotation);
  }
  // the bell on the crown
  const belfry = grp(P, BELL_AT.x, BELL_AT.y, BELL_AT.z),
    tower = grp(belfry),
    bellIn = grp(tower, 0, 2.75, 0),
    /** the turned shape looks inwards: its back is the outside. Brass, and lit from below as if a lamp stood in the tower */
    bellM = new T.MeshStandardNodeMaterial({ color: '#ffab10', roughness: 0.24, side: T.BackSide }),
    // brass outside, and a dark hollow with the clapper in it
    hollow = new T.MeshBasicNodeMaterial({ color: '#3a1804' });
  bellM.emissiveNode = mixT(vec3(0.95, 0.42, 0.03), vec3(0.32, 0.1, 0), smoothstep(-1.42, -0.2, positionGeometry.y));
  mesh(tower, H.tower);
  mesh(bellIn, H.bell, bellM);
  mesh(bellIn, H.bell, hollow, false);
  mesh(bellIn, join([part(torus(0.9, 0.09, 6, 22), '#fff0b0', at(0, -1.38, 0, 1, 1, 1, PI / 2)), part(torus(0.66, 0.05, 6, 20), '#fff0b0', at(0, -0.95, 0, 1, 1, 1, PI / 2))]), M0, false);
  mesh(bellIn, part(ball(0.2, 10), '#6b3413', at(0, -1.45, 0)));
  const bell = { drop: 0, s: 1, v: 0, a: 0 };
  // streets: a road on the ground and bunting from roof to roof
  const CAP = 90,
    ropeG = (() => {
      const a: T.BufferGeometry[] = [];
      for (let i = 0; i < 6; i++) {
        const u = (i + 0.5) / 6 - 0.5,
          y = -(0.25 - u * u) * 1.5;
        a.push(part(box((1 / 6) * 1.04, 0.05, 0.05), '#6b3413', at(u, y + 0.02, 0, 1, 1, 1, 0, 0, u * 1.5)));
        a.push(part(cyl(0.27, 0.0, 0.58, 3), ['#e8321f', '#ffc62e', '#2f7be8'][i % 3], at(u, y - 0.25, 0, 0.3, 1, 0.5)));
      }
      return join(a);
    })(),
    rope = new T.InstancedMesh(ropeG, new T.MeshBasicNodeMaterial({ vertexColors: true }), CAP),
    road = new T.InstancedMesh(part(box(1, 0.09, 1.5), '#ffffff'), new T.MeshStandardNodeMaterial({ roughness: 0.9 }), CAP);
  for (const m of [rope, road]) {
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    m.setColorAt(0, white);
    P.add(m);
  }
  road.receiveShadow = true;
  const segs = new Map<string, { a: number; b: number; s: number; g: number; on: boolean; pre: boolean; lit: boolean; full: boolean; /** it would break */ gone: boolean }>();
  /** gold runs along a street when it rings */
  const flash = (at: readonly number[], v = 1.4) => {
    for (const s of segs.values()) if (at.includes(s.a) && at.includes(s.b)) s.g = Math.max(s.g, v);
  };
  const line = new T.CylinderGeometry(0.035, 0.035, 1, 5).translate(0, 0.5, 0),
    lineM = new T.MeshBasicNodeMaterial({ transparent: true, opacity: 0.5, depthWrite: false });
  function make(): View {
    const g = grp(P),
      sq = grp(g),
      st = [0, 1, 2].map(() => mesh(sq, H.storeys[0])),
      legs = [0, 1, 2].map((i) => {
        const m = mesh(sq, H.legs, M0, false);
        m.position.set(Math.sin(i * 2.2 + 0.3) * 1.05, 1.1, Math.cos(i * 2.2 + 0.3) * 1.05);
        m.rotation.y = i * 2.2 + 0.3;
        return m;
      }),
      l = new T.Mesh(line, lineM);
    P.add(l);
    return { id: 0, g, sq, top: mesh(sq, H.tops[0]), st, sail: mesh(sq, H.sail), legs, line: l, k: -1, fl: 0, i: 0, x: 0, z: 0, y: 0, vx: 0, vz: 0, s: 1, v: 0, hop: 0, hv: 0, drop: 0, tx: 0, tz: 0, spin: 0, show: 0, turn: 0, look: 0, gold: 0 };
  }
  const at0 = (i: number) => {
      for (const v of views.values()) if (v.i === i) return v;
      return null;
    },
    high = (v: View) => (HIGH[v.k] + (v.fl - 1) * FLOOR) * 0.95 * clamp(v.s, 0.3, 1.6);
  /** how far a friend has still to come until his head is beside this one */
  const far = [0, 1, 2, 3].map(() => new T.Vector3()),
    offX = (i: number) => (i < OWN ? 0 : far[((i - OWN) / 3) | 0].x),
    offZ = (i: number) => (i < OWN ? 0 : far[((i - OWN) / 3) | 0].z);
  /** look: 0 as ever, 1 shut, 2 of glass, 3 frozen */
  function dress(v: View, k: number, fl: number, look: number) {
    if (v.k === k && v.fl === fl && v.look === look) return;
    v.k = k;
    v.fl = fl;
    v.look = look;
    const m = [M0, DULL, CLEAR, ICE][look];
    v.st.forEach((o, j) => {
      o.visible = j < fl - 1;
      o.geometry = H.storeys[k];
      o.position.y = j * FLOOR;
      o.material = m;
      o.castShadow = look !== 2;
    });
    v.top.castShadow = v.sail.castShadow = look !== 2;
    v.top.geometry = H.tops[k];
    v.top.position.y = (fl - 1) * FLOOR;
    v.top.material = v.sail.material = m;
    v.sail.visible = k === 0;
    v.sail.position.set(0, (fl - 1) * FLOOR + 1.92, 1.13);
  }
  /** how high a house flies, each a little different */
  const lift = (i: number) => 5.9 + (((i * 37) % 5) - 2) * 0.4;
  function step(g: Game, dt: number, now: number, hand: Hand, up: number) {
    const air0 = flying(g),
      n = g.nose,
      seen = new Set<number>(),
      t3 = today(g),
      ah = ahead(g),
      later = ah.length > 0;
    // ---- houses
    g.houses.forEach((h, i) => {
      if (!h) return;
      seen.add(h.id);
      let v = views.get(h.id);
      const p0 = PLOTS[i],
        own = i < OWN,
        // only his own houses fly; what stands on a friend's head stays there
        air = air0 && own,
        p = own ? p0 : { ...p0, x: p0.x + offX(i), z: p0.z + offZ(i) },
        flat = (x: number, z: number) => (own ? ground(x, z) : p0.y + 0.1);
      if (!v) {
        v = spare.pop() ?? make();
        Object.assign(v, { id: h.id, i, x: p.x, z: p.z, y: 0, vx: 0, vz: 0, s: 1.3, v: 0, hop: 0, hv: 0, drop: falling.delete(h.id) ? 1 : 0, tx: 0, tz: 0, spin: 0, show: 0, turn: ((h.id * 1.7) % 0.7) - 0.35 - 0.36, gold: 0 });
        v.g.visible = true;
        views.set(h.id, v);
      }
      v.i = i;
      dress(v, h.kind, h.floor, hand.clear?.has(i) && !v.drop ? 2 : air ? 0 : frozen(g, i) ? 3 : h.shut > 0 ? 1 : 0);
      // where it wants to be: over its plot, or under the hand
      const held = air && g.held?.i === i && n.phase === 'hang',
        gx = held ? hand.at.x : p.x,
        gz = held ? hand.at.z : p.z,
        k = held ? 520 : air ? 90 : 210,
        c = held ? 26 : air ? 14 : 22;
      v.vx += ((gx - v.x) * k - v.vx * c) * dt;
      v.vz += ((gz - v.z) * k - v.vz * c) * dt;
      v.x += v.vx * dt;
      v.z += v.vz * dt;
      let y = 0;
      if (!own) y = 0;
      else if (n.phase === 'up') y = lift(i) * (1 - (1 - n.t / UP) ** 3);
      else if (n.phase === 'hang') y = lift(i) + Math.sin(now * 1.7 + i) * 0.28 + (held ? 1.4 : 0);
      else if (n.phase === 'fall') {
        const q = g.order.indexOf(i),
          u = clamp((n.t - (FALL + q * NOTE - 0.3)) / 0.3, 0, 1);
        y = q < g.landed ? 0 : lift(i) * (1 - u * u);
      }
      // they turn head over heels on the way up, and then hang upright, so that every kind can be told
      const roll = air && n.phase === 'up' ? (i % 2 ? 1 : -1) * 6.283 * sm(0, 1, n.t / UP) : 0;
      // let go over nothing it flies home, from where the hand has left it
      v.y = held ? v.g.position.y - ground(v.x, v.z) - 0.18 : air && n.phase === 'hang' ? mix(v.y, y, ek(9, dt)) : air ? y : mix(v.y, 0, ek(40, dt));
      if (v.drop > 0) {
        v.drop = Math.max(0, v.drop - dt / 0.13);
        if (!v.drop) land(v);
      }
      v.v += (-(v.s - (h.down ? 0.3 + (3 - h.down) * 0.2 : 1)) * 420 - v.v * 17) * dt;
      v.s = clamp(v.s + v.v * dt, 0.14, 2.1);
      v.hv -= 46 * dt;
      v.hop += v.hv * dt;
      if (v.hop <= 0) {
        if (v.hv < -3) v.v -= Math.min(6, -v.hv * 0.5);
        v.hop = 0;
        v.hv = Math.max(0, v.hv);
      }
      // it swings from the hand
      v.tx += ((held ? clamp(-v.vz * 0.055, -0.6, 0.6) : air ? Math.sin(now * 1.3 + i * 2) * 0.1 : 0) - v.tx) * ek(12, dt);
      v.tz += ((held ? clamp(v.vx * 0.055, -0.6, 0.6) : air ? Math.sin(now * 1.1 + i) * 0.12 : h.down ? 0.14 : 0) - v.tz) * ek(12, dt);
      const pq = own ? plots[i].g.quaternion : Q.identity(),
        xz = 0.95 / Math.sqrt(clamp(v.s, 0.3, 2));
      v.g.position.set(v.x, held ? mix(v.g.position.y, hand.at.y, ek(30, dt)) : flat(v.x, v.z) + 0.18 + v.y + v.hop + v.drop * 7, v.z);
      // in front his head falls away: there they stand upright, or one would only see their roofs
      if (own) v.g.quaternion.slerpQuaternions(pq, Q.identity(), air ? 1 : p.r > 0 ? 0.35 + p.r * 0.3 : 0.35);
      else v.g.quaternion.identity();
      v.sq.scale.set(xz, v.s * 0.95, xz);
      v.sq.rotation.set(v.tx + roll, v.turn, v.tz);
      if (h.kind === 0) v.sail.rotation.z -= dt * (0.8 + v.spin + (air ? 9 : 0));
      v.spin *= Math.exp(-dt * 1.6);
      v.legs.forEach((l, j) => {
        l.visible = air && n.phase !== 'fall' && j < 1 + (h.id % 3);
        l.position.y = 0.75 + (h.floor - 1) * 0.35;
        l.rotation.x = -0.4 + Math.sin(now * (11 + j * 2) + h.id) * 0.55;
      });
      const pl = v.g.position.y - p.y;
      v.line.visible = air && n.phase === 'hang';
      if (v.line.visible) {
        v.line.position.set(held && hand.plot >= 0 ? PLOTS[hand.plot].x : p.x, p.y + 0.2, held && hand.plot >= 0 ? PLOTS[hand.plot].z : p.z);
        v.line.scale.set(held ? 3 : 1, Math.max(0.1, pl), held ? 3 : 1);
      }
    });
    for (const [id, v] of views)
      if (!seen.has(id)) {
        v.g.visible = v.line.visible = false;
        views.delete(id);
        spare.push(v);
      }
    // ---- the house the hand would take, and those that glow
    const fly = air0 && n.phase === 'hang';
    (TONE.value as T.Color).copy(hand.tone ? TONES[hand.tone] : white);
    rim(0, hand.plot > 0 && ((fly && hand.held < 0) || (!air0 && hand.card >= 0)) ? at0(hand.plot) : null);
    for (let q = 1; q < edges.length; q++) {
      const i = hand.glow[q - 1];
      rim(q, (fly || (!air0 && hand.arm >= 0)) && i !== undefined && i !== hand.plot ? at0(i) : null);
    }
    // ---- plots: what they are good for
    const air = air0,
      live = g.state === 'day' || g.state === 'meet',
      rich = live && !air && !g.nose.phase && hand.arm >= 0 && g.coins >= cost(g, hand.arm),
      most = Math.max(1, ...(hand.nums ?? []).map((n) => n ?? 0)),
      // the last day: the two places by a bridge that nobody has a street over yet
      open = loose(g).filter((k) => far[k].lengthSq() < 9 && !g.lanes.some((l) => crosses(k, [l]))),
      gate = new Set(open.flatMap(roadTo));
    plots.forEach((q, i) => {
      const p = PLOTS[i],
        h = g.houses[i],
        f = i === BELL_PLOT ? g.awake : free(g, i),
        hov = hand.plot === i,
        mk = (later ? ah : t3).find((m) => m.on.includes(i));
      // the middle of the town is a green: the bell stands behind it, and nothing can be built there
      q.pad.visible = i !== BELL_PLOT && (f || !q.bush);
      let gold = 0,
        dark = 0,
        rim = false;
      q.gold = false;
      if (i === BELL_PLOT) gold = 0;
      else if (air) {
        const s = g.held?.i ?? -1;
        if (s >= 0 && canSwap(g, s, i)) {
          // the best place shines, others that bring something glimmer
          const w = ifMoved(g, s, i),
            v = hand.nums?.[i] ?? 0;
          gold = v > 0 ? (v === most ? 0.75 + 0.25 * Math.sin(now * 9) : g.day === LAST ? 0.04 : 0.24) : 0.02;
          if (hand.show) gold = hand.show.j === i ? 0.85 + 0.35 * Math.sin(now * 9) : 0;
          dark = w.luck ? 0 : 1;
          rim = w.luck === 3;
        } else if (h && mk) {
          const l = ifMoved(g, i, i).luck;
          rim = l === 3;
          dark = l ? 0 : 1;
        }
        if (gate.has(i) && s < 0) gold = 0.3 + 0.14 * Math.sin(now * 4);
        if (hov) gold += 0.3;
      } else if (f && !h && i) {
        const k = hand.arm,
          w = live && k >= 0 && !g.nose.phase ? ifBuilt(g, i, k) : null;
        // before the bell a fourth house only makes the day longer: nothing shines while one saves up
        q.gold = !!w && rich && golden(w) && (g.awake || built(g) < 3);
        if (w && (rich || hand.card >= 0)) gold = golden(w) && (g.awake || built(g) < 3) ? 0.62 + 0.3 * Math.sin(now * 6) : w.luck === 3 ? 0.22 : 0.07;
        // what tomorrow shuts shines less
        if (w && !w.next) gold *= 0.5;
        if (mk && w) {
          rim = w.luck === 3;
          dark = w.luck ? 0 : 0.8;
        }
        // with a card in the hand the numbers say it, and the best place shines
        const v = hand.nums?.[i];
        if (typeof v === 'number') gold = v > 0 ? (v === most ? 0.7 + 0.25 * Math.sin(now * 8) : 0.24) : 0.02;
        if (hov) gold += 0.3;
      } else if (h && mk && f) {
        const l = later ? ifMoved(g, i, i).luck : luck(g, i);
        rim = l === 3;
        dark = l ? 0 : 1;
        // what the mist shuts has some of it lying there
        if (mk.what === 'mist' && !l && !later && Math.random() < dt * 1.3) {
          V.copy(q.g.position).applyMatrix4(P.matrixWorld);
          fx.spawn(fx.smoke, { x: V.x + (Math.random() - 0.5) * 3, y: V.y + 1 + Math.random(), z: V.z + 1.4, r: 0.75, life: 1.6 });
        }
      }
      // the tile a number belongs to lights up under it
      if (h && !air && hov && hand.card >= 0) gold = 0.9;
      if (!air && live && gate.has(i)) gold = Math.max(gold, 0.3 + 0.14 * Math.sin(now * 4));
      q.e += (gold - q.e) * ek(16, dt);
      q.d += (dark - q.d) * ek(9, dt);
      q.u.value = q.e;
      q.dark.value = q.d;
      q.rim.visible = rim && f;
      q.rim.position.set(h && !air ? 1.05 : 0.95, 0.3, h && !air ? 1.45 : 0.95);
      const z = hov && !h ? 1.08 : 1;
      q.pad.scale.set(z, 1, z);
      // the sign of the day on the plot
      const what = f && mk ? mk.what : '';
      if (what !== q.what) {
        q.what = what;
        if (what) {
          signG[what] ??= SIGNS[what]();
          q.sign ??= mesh(q.g, signG[what], signM, false);
          q.sign.geometry = signG[what];
        }
      }
      if (q.sign) {
        q.sign.visible = !!what;
        // under a house it peeps out in front
        q.sign.position.set(0, 0.14, h && !air ? 1.75 : 0);
        q.sign.scale.setScalar((h && !air ? 0.62 : 1) * (later ? 0.86 + 0.14 * Math.sin(now * 4 + i) : 1));
      }
      // what grows there until it is needed
      if (q.bush) {
        if (first && f && g.awake) q.bush.visible = false;
        if (!q.fly && f && g.awake && q.bush.visible && (p.from > 2 || up > 0.05)) {
          q.fly = new T.Vector3(p.x * 0.9, 9, p.z * 0.9);
          V.copy(q.g.position).applyMatrix4(P.matrixWorld);
          fx.burst(V.x, V.y + 0.5, V.z, 8, { pool: fx.chips, v: 6, up: 9, r: 0.32, life: 1.2, g: 24, drag: 0.4 });
        }
        if (q.fly && q.bush.visible) {
          q.fly.y -= 30 * dt;
          q.bush.position.addScaledVector(q.fly, dt);
          q.bush.rotation.x += dt * 7;
          if (q.bush.position.y < -50) q.bush.visible = false;
        }
      }
    });
    first = false;
    // ---- the bell
    if (bell.drop > 0) {
      bell.drop = Math.max(0, bell.drop - dt / 0.13);
      if (!bell.drop) {
        bell.s = 0.5;
        bell.v = 7;
        V.copy(BELL_AT).applyMatrix4(P.matrixWorld);
        fx.burst(V.x, V.y + 0.2, V.z, 26, { v: 10, up: 2.2, r: 0.8, life: 0.5, at: 1.2 });
        fx.ring(V.x, V.y + 0.25, V.z, 9, 0.35);
      }
    }
    bell.v += (-(bell.s - 1) * 420 - bell.v * 17) * dt;
    bell.s = clamp(bell.s + bell.v * dt, 0.3, 2);
    bell.a *= Math.exp(-dt * 0.9);
    // the last ring of all waits for the hand: it swings, and rings of light go out from it
    if (hush(g) && g.headT <= 0 && g.state === 'day') {
      bell.a = Math.max(bell.a, 0.5);
      if (Math.floor(now) !== Math.floor(now - dt)) {
        V.copy(BELL_AT).applyMatrix4(P.matrixWorld);
        fx.ring(V.x, V.y + 2.4, V.z, 9, 0.9, 1);
      }
    }
    tower.visible = g.bell;
    bellGhost.visible = !g.bell;
    bellGhost.scale.setScalar(!g.bell && g.coins >= BELL && built(g) >= 3 ? 1 + 0.02 * Math.sin(now * 7) : 1);
    tower.position.y = bell.drop * 9 + 0.75;
    tower.scale.set(1.5 / Math.sqrt(bell.s), 1.5 * bell.s, 1.5 / Math.sqrt(bell.s));
    // it never hangs quite still
    bellIn.rotation.x = Math.sin(now * 7.5) * bell.a + Math.sin(now * 1.9) * 0.1;
    // ---- the ghost of what the card would put down
    const gi = hand.plot,
      gk = hand.card,
      gv = gk >= 0 && gi > 0 && free(g, gi) && !air;
    // only on free ground: a house that stands there has its outline and its number
    ghost.visible = gv && !g.houses[gi];
    if (ghost.visible) {
      ghost.geometry = H.tops[gk];
      ghost.position.set(PLOTS[gi].x, PLOTS[gi].y + 0.15 + Math.sin(now * 5) * 0.08, PLOTS[gi].z);
      ghost.rotation.y = -0.36;
    }
    // ---- streets, and those that would be
    const moved = air && g.held && gi >= 0 && canSwap(g, g.held.i, gi),
      pre: Lane[] = gv && g.houses[gi]?.kind !== gk ? ifBuilt(g, gi, gk).streets.map((q) => q.l) : moved ? ifMoved(g, g.held!.i, gi).streets.map((q) => q.l) : [],
      net: Net | null = gv && g.awake && g.houses[gi]?.kind !== gk ? netCard(g, gi, gk) : moved ? netMove(g, g.held!.i, gi) : null,
      gone = new Set(net?.broken.map((q) => bedKey(q.l)));
    for (const s of segs.values()) {
      s.on = s.pre = s.lit = s.gone = false;
      s.full = true;
    }
    const put = (l: Lane, p: boolean, want = false) => {
      const full = !p && !want && g.awake && !air && !freeBeds(g, l),
        glow = want || (!p && !air && !full && lit(g, l));
      for (const [a, b] of [[l.at[0], l.at[1]], [l.at[1], l.at[2]]]) {
        if ((a >= OWN && far[((a - OWN) / 3) | 0].lengthSq() > 9) || (b >= OWN && far[((b - OWN) / 3) | 0].lengthSq() > 9)) continue;
        const key = Math.min(a, b) + '-' + Math.max(a, b);
        let s = segs.get(key);
        if (!s) segs.set(key, (s = { a, b, s: 0, g: 0, on: false, pre: false, lit: false, full: true, gone: false }));
        s.on = true;
        if (!full) s.full = false;
        if (glow) s.lit = true;
        if (p) s.pre = true;
        else if (gone.has(bedKey(l))) s.gone = true;
      }
    };
    if (n.phase !== 'up') g.lanes.forEach((l) => put(l, false));
    pre.forEach((l) => put(l, true));
    // and where that street would run, over to the house on the other side
    if (n.phase !== 'up')
      for (const k of open) {
        const [a, b] = roadTo(k);
        put({ s: 0, at: [a, b, headOf(k)[0]] }, false, true);
      }
    let k = 0;
    for (const [key, s] of segs) {
      s.s += ((s.on ? 1 : 0) - s.s) * ek(s.on ? 13 : 20, dt);
      s.g = Math.max(s.pre ? 0.75 + 0.25 * Math.sin(now * 9) : air && s.on ? 0.4 : s.lit ? 0.5 + 0.16 * Math.sin(now * 6) : 0, s.g - dt * 2.4);
      if (s.s < 0.02 && !s.on) {
        segs.delete(key);
        continue;
      }
      if (k >= CAP) break;
      const a = PLOTS[s.a],
        b = PLOTS[s.b],
        va = at0(s.a),
        vb = at0(s.b),
        // in the air they hang at one height, whoever is up there; and nothing is strung between one that has landed and one that has not
        ha = a.y + 1.95 + (n.phase === 'hang' && s.a < OWN ? 5.9 : va ? va.y + va.hop : 0),
        hb = b.y + 1.95 + (n.phase === 'hang' && s.b < OWN ? 5.9 : vb ? vb.y + vb.hop : 0),
        span = s.a >= OWN !== s.b >= OWN,
        taut = Math.abs(ha - hb) < (span ? 7 : 2.4) ? 1 : 0,
        dx = b.x - a.x,
        dz = b.z - a.z,
        L = Math.hypot(dx, dz),
        yaw = Math.atan2(-dz, dx);
      Q.setFromEuler(E.set(0, yaw, Math.atan2(hb - ha, L), 'YZX'));
      M.compose(V.set((a.x + b.x) / 2, (ha + hb) / 2, (a.z + b.z) / 2), Q, C.set((Math.hypot(L, hb - ha) - 1.5) * s.s * taut, taut * (0.7 + s.s * 0.5) * (s.full ? 0.7 : 1), 1.2 + s.g));
      rope.setMatrixAt(k, M);
      rope.setColorAt(k, col.copy(white).multiplyScalar(s.full ? 0.5 : 1).lerp(s.gone && !s.pre ? RED : GOLD, s.gone && !s.pre ? 1 : Math.min(1, s.g * 1.4)).multiplyScalar(1 + s.g * 0.6));
      Q.setFromEuler(E.set(0, yaw, Math.atan2(b.y - a.y, L), 'YZX'));
      // over the gap there is the bridge
      M.compose(V.set((a.x + b.x) / 2, (a.y + b.y) / 2 + 0.13, (a.z + b.z) / 2), Q, C.set(span ? 0.001 : L * s.s, 1, 0.8 + 0.2 * s.s));
      road.setMatrixAt(k, M);
      road.setColorAt(k, col.set('#dfc08e').lerp(s.gone && !s.pre ? RED : GOLD, s.gone && !s.pre ? 0.8 : Math.min(1, s.g * 1.2)).multiplyScalar(1 + s.g * 0.5));
      k++;
    }
    for (const m of [rope, road]) {
      m.count = k;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }
  /** dust, and the neighbours jump */
  function land(v: View) {
    const p = PLOTS[v.i];
    if (v.i >= OWN) return;
    V.set(p.x, p.y, p.z).applyMatrix4(P.matrixWorld);
    v.s = 0.42;
    v.v = 7;
    fx.burst(V.x, V.y + 0.2, V.z, 13, { v: 6.5, up: 2.2, r: 0.5, life: 0.5, at: 1.2 });
    fx.burst(V.x, V.y + 0.2, V.z, 7, { pool: fx.chips, v: 5, up: 8, r: 0.13, life: 0.7, g: 26, drag: 0.6 });
    fx.ring(V.x, V.y + 0.25, V.z, 3.6, 0.35);
    for (const o of views.values())
      if (o !== v) {
        const d = Math.hypot(PLOTS[o.i].x - p.x, PLOTS[o.i].z - p.z);
        if (d < 5) o.hv = Math.max(o.hv, 4.6 * (1 - d / 8));
      }
    landed?.(v);
  }
  let landed: ((v: View) => void) | null = null;
  return {
    /** houses just bought come down from the hand */ falling,
    /** the lines around houses, prepared with everything else */ edges,
    views, plots, bell, flash, step, high, ghostM, far,
    at: at0,
    /** called when a new house touches the ground */ set onland(f: (v: View) => void) {
      landed = f;
    },
    /** shown once behind the title */ through,
    /** the middle of the bunting between two houses */
    rope(a: number, b: number, out: T.Vector3) {
      const h = (i: number) => {
          const v = at0(i);
          return PLOTS[i].y + 1.95 + (v ? v.y + v.hop : 0);
        },
        p = PLOTS[a],
        q = PLOTS[b];
      return out.set((p.x + q.x) / 2, (h(a) + h(b)) / 2, (p.z + q.z) / 2);
    },
    /** the place on top of a house, or on an empty plot, in the town's measure */
    top(i: number, up = 0, out = new T.Vector3()) {
      if (i === BELL_PLOT) return out.copy(BELL_AT).setY(BELL_AT.y + up);
      const v = at0(i),
        p = PLOTS[i];
      if (!v) return out.set(p.x, p.y + up, p.z);
      return out.set(v.x, v.g.position.y + high(v) + up, v.z);
    },
    hop(v: number, r = 0.3) {
      for (const o of views.values()) o.hv = Math.max(o.hv, v * (1 - r + Math.random() * r));
    },
  };
}
const RIM = new T.MeshBasicNodeMaterial();
RIM.colorNode = vec3(1, 0.97, 0.98);
export type Town3D = ReturnType<typeof makeTown>;
