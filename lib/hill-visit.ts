// A Nice Quiet Hill: the others. Who stands beside him in the evening with a town of their own, and the friends who walk along on
// the last two days, head beside head, with a rope bridge from corner to corner.
import * as T from 'three/webgpu';
import { FRIENDS, DAYS, LAST } from './hill-days.js';
import { PLOTS, headOf, roadTo } from './hill-town.js';
import { flying, type Game } from './hill-game.js';
import { STEP } from './hill-state.js';
import { fetchBody } from './hill-doll.js';
import { Giant } from './hill-giant.js';
import { STAND } from './hill-world.js';
import type { Houses } from './hill-houses.js';
import type { Ink } from './hill-ink.js';
import { flock } from './hill-goat.js';
import { FAR } from './hill-far.js';
import { GOLD, M0, PI, at, ball, box, clamp, cyl, ek, grp, join, lump, mesh, mix, part, sm, turned } from './hill-kit.js';

/** who comes to visit on which day, and where they stand */
const FOES: Record<number, string> = { 2: 'bramble', 3: 'barnacle', 4: 'bramble', 6: 'kettle', 7: 'kettle', 8: 'she' };
const BESIDE = new T.Vector3(41, -13, -24);
/** on the day of the quarrel he keeps closer, so that one sees him throw */
const NEARBY = new T.Vector3(47, -8, -24);
const BRIDGE = 'bridge';
export const NAMES: Record<string, string> = { Bramble: 'bramble', 'Old Barnacle': 'barnacle', Kettleback: 'kettle', 'She from the next valley': 'she' };
/** how much room there is on a head: how large the town is, and how high it stands */
const ROOM: Record<string, [number, number]> = { kettle: [1.55, 0.3], she: [0.82, 0.5], barnacle: [1.35, 0.2], bramble: [1.25, 0.1] };
const V = new T.Vector3(),
  M = new T.Matrix4();
export interface Foe {
  b: Giant;
  g: T.Group;
  hat: T.Group;
  town: T.Mesh;
}
export function makeVisit(S: T.Scene, P: T.Group, ink: Ink, H: Houses) {
  const foes: Record<string, Foe> = {},
    theirs = join(
      [[0, 0, 4], [4, 1, 1], [-4, 1, 3], [2, -4, 0], [-2.4, 4.4, 2], [-3, -4, 5], [3, 5, 1]].map(([x, z, k]) => {
        const q = FAR()[k].clone();
        return q.applyMatrix4(at(x, -0.35 - (x * x + z * z) * 0.012, z, 0.95));
      }),
    ),
    coming: Record<string, Promise<unknown>> = {};
  /** fetched once, however often one asks */
  const foe = (name: string, soon = false) => (coming[name] ??= fetchFoe(name, soon));
  /** everybody who is wanted on a day */
  const all = (day: number) => (FOES[day] ? [FOES[day]] : day === 9 ? [BRIDGE, ...FRIENDS.slice(0, 2).map((n) => NAMES[n])] : day === LAST ? [BRIDGE, ...FRIENDS.map((n) => NAMES[n])] : []);
  let busy = false;
  async function fetchFoe(name: string, soon: boolean) {
    if (name === BRIDGE) return ink.gently([...ropes.map((r) => r.g), ...pads], soon);
    const b = new Giant(await fetchBody(Giant.file(name)), name),
      g = grp(S),
      hat = b.pin('head');
    g.add(b.doll.root);
    g.visible = false;
    // as large as there is room up there
    const [k, y] = ROOM[name] ?? [1, 0],
      all = grp(hat, 0, y, 0),
      town = mesh(all, theirs);
    all.scale.setScalar(k);
    const m = flock(14);
    for (let i = 0; i < 14; i++) m.setMatrixAt(i, M.copy(at(Math.sin(i * 2.4) * (2 + (i % 4)), -0.4, Math.cos(i * 2.4) * (2 + (i % 4)), 1.2, 1.2, 1.2, 0, i)));
    m.frustumCulled = false;
    all.add(m);
    // drawn once, out of sight under the ground, so that nothing has to be prepared when they come
    await ink.gently([g], soon);
    foes[name] = { b, g, hat, town };
  }
  const K = { on: 0, d: 0, name: '', turn: 0, wave: 0, throw: 9, hit: 9, /** 1 when the friends lie down as hills */ lie: 0, doze: 0, /** 1 on her hand: the two short ones reach down to it, or they would float over the hollow */ stands: 0 };

  // ---- the friends: a head beside his, and a bridge to it
  const far = [0, 1, 2, 3].map(() => ({ off: 1, at: new T.Vector3(), mid: new T.Vector3() })),
    plankG = part(box(1.05, 0.14, 2.1), '#ffffff'),
    ropes = [0, 1, 2, 3].map((n) => {
      const a = PLOTS[roadTo(n)[1]],
        b = PLOTS[headOf(n)[0]],
        g = grp(P),
        N = Math.round(Math.hypot(b.x - a.x, b.z - a.z) / 1.22),
        m = new T.InstancedMesh(plankG, new T.MeshStandardNodeMaterial({ roughness: 0.9 }), N),
        yaw = Math.atan2(-(b.z - a.z), b.x - a.x),
        rails: T.BufferGeometry[] = [],
        p = (u: number) => V.set(mix(a.x, b.x, u), mix(a.y, b.y, u) + 0.35 - Math.sin(u * PI) * 1.7, mix(a.z, b.z, u));
      far[n].mid.set(PLOTS[headOf(n)[1]].x, -0.9, PLOTS[headOf(n)[1]].z);
      for (let i = 0; i < N; i++) {
        const u = (i + 0.5) / N,
          q = p(u);
        m.setMatrixAt(i, at(q.x, q.y, q.z, 1, 1, 1, 0, yaw, 0));
        m.setColorAt(i, new T.Color('#c98a4a'));
        for (const s of [-1, 1]) {
          const w = 1.05 * s;
          rails.push(part(box(1.3, 0.09, 0.09), '#6b3413', at(q.x + Math.sin(yaw) * w, q.y + 1.15, q.z + Math.cos(yaw) * w, 1, 1, 1, 0, yaw, 0)));
          if (i % 2) rails.push(part(box(0.09, 1.2, 0.09), '#6b3413', at(q.x + Math.sin(yaw) * w, q.y + 0.6, q.z + Math.cos(yaw) * w)));
        }
      }
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      g.add(m);
      mesh(g, join(rails));
      g.visible = false;
      return { g, m, N, glow: 0 };
    }),
    pad = join([part(cyl(1.72, 1.9, 0.6, 6), '#ead9b8')]),
    pads = [0, 1, 2, 3].map((n) => {
      const g = grp(P);
      for (const i of headOf(n)) mesh(g, pad, M0, false).position.set(PLOTS[i].x, PLOTS[i].y - 0.1, PLOTS[i].z);
      g.visible = false;
      return g;
    }),
    col = new T.Color();
  function friends(g: Game, dt: number, walk: number) {
    for (let n = 0; n < 4; n++) {
      const name = NAMES[FRIENDS[n]],
        f = foes[name],
        o = far[n],
        here = g.heads > n && g.awake && (g.state === 'day' || g.state === 'meet' || g.state === 'night' || g.state === 'end');
      if (here && !f) void foe(name).catch(() => {});
      // they come alongside, a step or two, and then the bridge is thrown over
      // she takes longer: one looks at her while she comes
      o.off = here ? Math.max(0, o.off - dt / (n === 3 ? 3.6 : 2.6)) : 1;
      const k = sm(0, 1, o.off);
      o.at.copy(o.mid).setY(0).normalize().multiplyScalar(k * 60);
      ropes[n].g.visible = here && o.off < 0.12;
      ropes[n].g.scale.setScalar(1);
      pads[n].visible = here;
      pads[n].position.copy(o.at);
      ropes[n].glow = Math.max(0, ropes[n].glow - dt * 0.9);
      if (ropes[n].g.visible) {
        const w = ropes[n].glow;
        for (let i = 0; i < ropes[n].N; i++) ropes[n].m.setColorAt(i, col.set('#c98a4a').lerp(GOLD, clamp(w, 0, 1)).multiplyScalar(1 + w * 0.6));
        ropes[n].m.instanceColor!.needsUpdate = true;
      }
      if (!f) continue;
      if (!here) {
        if (f.g.parent === P) {
          S.add(f.g);
          f.g.visible = false;
          f.town.visible = true;
          f.g.rotation.set(0, 0, 0);
        }
        continue;
      }
      if (f.g.parent !== P) P.add(f.g);
      f.g.visible = true;
      f.town.visible = false;
      f.g.position.copy(o.mid).add(o.at);
      f.g.scale.y = n === 1 || n === 2 ? 1 + 0.165 * K.stands : 1;
      // on her way she looks to the side from where one sees her
      f.g.rotation.y = n === 3 ? -0.75 * sm(0.04, 0.3, o.off) : 0;
      f.b.pose({ ph: g.steps + g.stepT / STEP + (n % 2 ? 0 : 1) + n * 0.12, stride: Math.max(walk, o.off > 0 ? 1 : 0), open: 1 - K.doze, crouch: K.lie, wave: n === 3 && o.off > 0.15 && o.off < 0.85 ? 1 : 0 }, dt);
    }
  }
  function step(g: Game, dt: number, walk: number) {
    // who is wanted today or tomorrow is made ready while one plays, one after the other
    if (!busy) {
      const n = [...all(g.day), ...all(g.day + 1)].find((q) => !coming[q]);
      if (n) {
        busy = true;
        void foe(n).catch(() => {}).then(() => (busy = false));
      }
    }
    friends(g, dt, walk);
    K.throw += dt;
    K.hit += dt;
    const name = g.awake && g.state !== 'wake' && g.state !== 'end' ? (FOES[g.day] ?? '') : '';
    if (name !== K.name) {
      if (K.name && foes[K.name]) foes[K.name].g.visible = false;
      K.name = name;
      K.on = K.wave = K.turn = 0;
    }
    if (!name) return;
    const f = foes[name];
    if (!f) return void foe(name).catch(() => {});
    const war = g.day === 7,
      len = DAYS[g.day].len,
      goal = g.state === 'day' ? (war ? 1 : g.day === 8 ? 0 : sm(0.22, 0.8, g.dayT / len)) : g.state === 'night' ? Math.max(0.0, 1 - sm(4, 10, g.stateT)) : 1,
      was = K.on;
    K.on += clamp(goal - K.on, -dt * 0.2, dt * (war ? 0.6 : 0.35));
    f.g.visible = K.on > 0.01;
    if (!f.g.visible) return;
    const away = 1 - K.on,
      going = K.on < was,
      B = war && g.state === 'day' ? NEARBY : BESIDE;
    V.set(B.x + away * 95, STAND + B.y + f.b.high, B.z - away * 42);
    if (K.on - was > 0 && was < 0.05) f.g.position.copy(V);
    f.g.position.lerp(V, ek(4, dt));
    // a kick when his own stone comes back to him
    const ow = K.hit < 1.4 ? Math.sin(Math.min(1, K.hit / 0.25) * PI * 0.5) * (1 - sm(0.5, 1.4, K.hit)) : 0;
    const facing = g.state === 'day' ? (war ? -0.75 : 0) : going ? 2.6 : Math.atan2(-BESIDE.x, -BESIDE.z);
    K.turn += (facing - K.turn) * ek(3, dt);
    f.g.rotation.set(-ow * 0.22, K.turn, ow * -0.16);
    const move = g.state === 'day' && !flying(g) ? 1 : Math.abs(K.on - was) > 1e-5 ? 1 : 0;
    K.d += dt * move;
    K.wave = Math.max(0, K.wave - dt);
    // he winds up, throws, and looks after it
    const arm = K.throw < 0.55 ? 1 - sm(0.12, 0.42, K.throw) : 0;
    f.b.pose({ ph: K.d / STEP, stride: move * (war ? 0.8 : 1), open: ow > 0.2 ? 0 : 1, wave: Math.max(Math.min(1, K.wave * 2), arm), nod: g.state !== 'day' && g.won === true ? 10 : -ow * 24, sway: ow * 9 }, dt);
  }
  return {
    foes, foe, step, K, far, ropes,
    /** whoever walks along from the first minute of a day, before it begins */
    async today(day: number) {
      for (const n of all(day).slice(0, day < 9 ? 1 : 3)) await foe(n, true).catch(() => {});
    },
    /** the middle of the head of whoever is here now, in the world */
    head(out: T.Vector3) {
      const f = foes[K.name];
      if (!f?.g.visible) return null;
      return out.set(0, 2, 0).applyMatrix4(f.hat.matrixWorld);
    },
    dolls: () => Object.values(foes),
  };
}
export type Visit = ReturnType<typeof makeVisit>;
