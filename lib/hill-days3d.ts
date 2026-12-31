// A Nice Quiet Hill: what each day of the road brings along, as one sees it. His own great hand over a plot that itches, the wood
// with its boughs, dreams that rise from quiet roofs, snow that keeps off warm houses, stones and their shadows.
import * as T from 'three/webgpu';
import { float, fract, length, positionGeometry, sin, smoothstep, uniform, vec3 } from 'three/tsl';
import { KINDS, OWN, PLOTS, warmth } from './hill-town.js';
import { dropAt, free, frozen, over, today, town as plan, type Game } from './hill-game.js';
import type { Ev } from './hill-state.js';
import type { Fx } from './hill-fx.js';
import type { Houses } from './hill-houses.js';
import { ground, type Town3D } from './hill-town3d.js';
import { U, aI, clear, dyed, fall, many, wrap } from './hill-world.js';
import { small, tall } from './hill-tree.js';
import { PI, STONE, at, ball, clay, cyl, dice, ek, grp, join, lump, mesh, mix, part, sm, uT } from './hill-kit.js';

const V = new T.Vector3(),
  M = new T.Matrix4(),
  Q = new T.Quaternion(),
  C = new T.Vector3(),
  E = new T.Euler();
/** a dark patch on the ground, for whatever is about to come down */
function shade(P: T.Object3D) {
  const u = uniform(0),
    m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }),
    r = length(positionGeometry.xz);
  m.colorNode = vec3(0.02, 0.025, 0.04);
  m.opacityNode = smoothstep(1, 0.72, r).mul(u);
  const o = mesh(P, new T.CircleGeometry(1, 40).rotateX(-PI / 2), m, false);
  o.receiveShadow = false;
  o.renderOrder = 2;
  o.visible = false;
  return { o, u };
}
export function makeDays(S: T.Scene, P: T.Group, town: Town3D, fx: Fx, H: Houses) {
  const rnd = dice(41);
  // ---- his hand: a palm, four fingers and a thumb, and the arm it hangs on
  const hand = grp(P),
    palm = grp(hand),
    skin = '#d98a3a',
    fingers = [-1.9, -0.65, 0.65, 1.9].map((x, i) => {
      const g = grp(palm, x, -0.2, 2.3 - Math.abs(x) * 0.22);
      mesh(g, join([part(ball(0.82, 12), skin), part(cyl(0.68, 0.8, 2.5, 10).rotateX(PI / 2), skin, at(0, 0, 1.25)), part(ball(0.72, 12), skin, at(0, 0, 2.5))]));
      const tip = grp(g, 0, 0, 2.5);
      mesh(tip, join([part(cyl(0.6, 0.7, 1.9, 10).rotateX(PI / 2), skin, at(0, 0, 0.95)), part(ball(0.62, 12), skin, at(0, 0, 1.9)), part(ball(0.4, 8), '#f6c98a', at(0, 0.38, 2.1, 1, 0.5, 1))]));
      return { g, tip, i };
    });
  mesh(palm, join([part(lump(2.9, 2, 0.1), skin, at(0, 0, 0, 1.05, 0.55, 1)), part(cyl(0.75, 0.95, 2.6, 10), skin, at(-2.9, -0.1, 0.9, 1, 1, 1, PI / 2, -0.75, 0)), part(ball(0.78, 12), skin, at(-3.75, -0.1, 1.8)), part(lump(1.3, 1), '#5cb53a', at(0.6, 1.3, -1.5, 1.6, 0.6, 1.2))]));
  mesh(hand, join([part(cyl(2.0, 3.1, 34, 14), skin, at(0, 0, 0)), part(lump(3, 1), '#5cb53a', at(0, -9, 1.2, 1, 1.6, 1))]).applyMatrix4(at(0, 0, -17.6, 1, 1, 1, PI / 2)));
  hand.visible = false;
  const paw = { u: 0, down: 9, i: 1, off: 1, side: 1, x: 0, z: 0 },
    pawS = shade(P);
  // ---- the pepper wood: trees as tall as he is go past, and now and then a bough sweeps over the back of his head
  const wood = uniform(0),
    woodM = clay({ side: T.DoubleSide }),
    trees = (() => {
      const g = tall(),
        a: number[] = [];
      for (let i = 0; i < 84; i++) {
        const s = i % 2 ? 1 : -1;
        a.push(s * (i % 4 < 2 ? 31 + rnd() * 9 : 42 + rnd() * 95), i * 7.6 + rnd() * 5, 0.86 + rnd() * 0.3, rnd());
      }
      const i = aI(),
        p = positionGeometry,
        z = wrap(i.y, 640),
        // to his right the wood opens wide, so that whoever walks there is seen
        x = i.x.add(smoothstep(0, 1, i.x).mul(smoothstep(-110, -45, z)).mul(85)),
        k = i.z.mul(smoothstep(0, 1, wood.mul(1.5).sub(i.w.mul(0.5)))).mul(clear(x as never, z as never, 24, 34));
      woodM.positionNode = vec3(p.x.mul(k).add(x), p.y.mul(k).add(U.ground).sub(fall(x, z)), p.z.mul(k).add(z));
      woodM.colorNode = dyed(i.w as never, vec3(0.86, 0.02, 0.01));
      const o = new T.Mesh(many(g, a), woodM);
      o.frustumCulled = false;
      o.visible = false;
      S.add(o);
      return o;
    })(),
    // the same leaves and fruit as on the trees, for there it comes from
    bough = grp(P);
  mesh(bough, part(cyl(0.35, 0.6, 30, 7).rotateZ(PI / 2), '#8a4b20', at(9, 1.6, 0)), STONE);
  {
    const m = clay({ side: T.DoubleSide });
    m.colorNode = dyed(uniform(0.55), vec3(0.86, 0.02, 0.01));
    mesh(bough, join([-6, -2, 2.4, 6.8].map((x, n) => small().applyMatrix4(at(x, -1.5 + (n % 2) * 0.5, (n % 2) * 1.6 - 0.8, 2.1, 1.7, 2.1, 0, n * 1.3)))), m);
  }
  bough.visible = false;
  let boughT = 9;
  // ---- the night: a dream is a bubble with something small in it
  const DREAMS = 28,
    bubM = new T.MeshStandardNodeMaterial({ transparent: true, depthWrite: false, roughness: 0.15 }),
    inM = clay();
  bubM.colorNode = vec3(0.75, 0.85, 1);
  bubM.emissiveNode = vec3(0.28, 0.36, 0.55);
  bubM.opacityNode = float(0.42);
  inM.emissiveNode = vec3(0.75, 0.72, 0.6);
  const bub = new T.InstancedMesh(ball(1, 18), bubM, DREAMS),
    inner = [
      H.tops[1].clone().applyMatrix4(at(0, -0.5, 0, 0.34)),
      part(new T.ExtrudeGeometry(star(0.62, 0.27), { depth: 0.2, bevelEnabled: false }), '#ffffff', at(0, 0, -0.1)),
      join([part(ball(0.5, 12), '#eef2f7', at(0, 0, 0, 1.15, 0.6, 0.5)), part(cyl(0, 0.32, 0.42, 4), '#dfe6ee', at(0.72, 0, 0, 1, 1, 0.4, 0, 0, PI / 2))]),
      join([part(ball(0.3, 10), '#ffffff', at(-0.22, 0.16, 0)), part(ball(0.3, 10), '#ffffff', at(0.22, 0.16, 0)), part(cyl(0.48, 0, 0.62, 12), '#ffffff', at(0, -0.18, 0, 1, 1, 0.6))]),
    ].map((g) => {
      const m = new T.InstancedMesh(g, inM, DREAMS);
      m.frustumCulled = false;
      m.count = 0;
      P.add(m);
      return m;
    });
  bub.frustumCulled = false;
  bub.count = 0;
  bub.renderOrder = 5;
  P.add(bub);
  // ---- the snow: it falls all around, and lies wherever nothing is warm
  const flakeM = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }),
    flakes = (() => {
      const a: number[] = [];
      for (let i = 0; i < 620; i++) a.push(rnd() * 90 - 45, rnd() * 90, 0.06 + rnd() * 0.09, rnd() * 44);
      const i = aI(),
        p = positionGeometry,
        z = fract(i.y.sub(U.go.mul(1.2)).div(90)).mul(90).sub(50),
        y = fract(i.w.sub(uT.mul(4.5)).div(44)).mul(44).sub(14);
      flakeM.positionNode = vec3(p.x.mul(i.z).add(i.x).add(sin(uT.mul(0.9).add(i.w)).mul(1.4)), p.y.mul(i.z).add(y), p.z.mul(i.z).add(z));
      flakeM.colorNode = vec3(1, 1, 1);
      const o = new T.Mesh(many(part(ball(1, 5), '#ffffff'), a), flakeM);
      o.frustumCulled = false;
      o.visible = false;
      S.add(o);
      return o;
    })(),
    capM = clay();
  capM.colorNode = vec3(0.9, 0.94, 1);
  capM.emissiveNode = vec3(0.08, 0.1, 0.14);
  const capG = join([part(lump(2.15, 2, 0.1), '#ffffff', at(0, 0, 0, 1, 0.24, 1)), part(lump(1.0, 1), '#ffffff', at(1.2, 0.25, 0.9, 1, 0.45, 1)), part(lump(0.8, 1), '#ffffff', at(-1.3, 0.2, 0.7, 1, 0.45, 1))]),
    caps = PLOTS.slice(0, OWN).map((p, i) => {
      const o = mesh(P, capG, capM, false);
      o.position.set(p.x, p.y + 0.12, p.z);
      o.rotation.y = i;
      o.scale.setScalar(0.001);
      o.visible = false;
      return { o, k: 0 };
    }),
    warmM = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending });
  warmM.colorNode = vec3(1, 0.42, 0.16);
  warmM.opacityNode = smoothstep(1, 0.1, length(positionGeometry.xz)).mul(float(0.26).add(sin(uT.mul(3)).mul(0.04)));
  const warms = Array.from({ length: OWN }, () => {
    const o = mesh(P, new T.CircleGeometry(1, 32).rotateX(-PI / 2), warmM, false);
    o.visible = false;
    o.receiveShadow = false;
    return o;
  });
  // ---- stones
  const stoneG = join([part(lump(1.5, 1), '#a5683c'), part(lump(0.7, 1), '#8a5230', at(0.9, 0.6, 0.5)), part(lump(0.6, 1), '#c08a55', at(-0.8, -0.3, 0.9))]),
    stone = mesh(P, stoneG, STONE),
    stoneS = shade(P);
  stone.visible = false;
  /** a stone on its way back */
  const back = { t: 9, big: false, a: new T.Vector3(), b: new T.Vector3() };
  /** the hand that throws, in the town's measure */
  const from = new T.Vector3(44, 12, -24);
  let snow = 0,
    noise = 0;
  /** where the stone of today is just now */
  function stoneAt(g: Game, out: T.Vector3) {
    const s = g.stone!,
      u = s.t / s.lim,
      p = PLOTS[s.i];
    return out.set(mix(from.x, p.x, u), mix(from.y, p.y + 1.2, u) + (s.big ? 46 : 34) * u * (1 - u), mix(from.z, p.z, u));
  }
  function step(g: Game, dt: number, now: number, foeHead: T.Vector3 | null) {
    const day = g.awake && g.state !== 'wake' ? g.day : 0,
      live = g.state === 'day';
    if (foeHead) from.copy(foeHead);
    // ---- the hand
    const it = g.itch;
    if (it) {
      const p = PLOTS[it.i];
      Object.assign(paw, { i: it.i, side: p.x > 0.1 ? 1 : -1 });
      if (paw.off > 0.95) Object.assign(paw, { x: p.x, z: p.z });
    }
    paw.down += dt;
    const near = it ? sm(0, 0.9, it.t / it.lim) : 0,
      want = it || paw.down < 0.75 ? 0 : 1;
    paw.off += (want - paw.off) * ek(want ? 2.6 : 3.4, dt);
    paw.u += (near - paw.u) * ek(7, dt);
    hand.visible = paw.off < 0.97;
    pawS.o.visible = hand.visible && !!it;
    if (hand.visible) {
      const p = PLOTS[paw.i];
      paw.x += (p.x - paw.x) * ek(8, dt);
      paw.z += (p.z - paw.z) * ek(8, dt);
      const hit = paw.down < 0.75 ? 1 - sm(0.45, 0.75, paw.down) : 0,
        air = g.nose.phase ? 7 : 0,
        y = p.y + mix(12.5 - paw.u * 3.6 + Math.sin(now * 2.3) * 0.5 + air, 1.1, hit),
        out = paw.off * 34;
      hand.position.set(paw.x + paw.side * out, y + out * 0.3, paw.z - 3.4 * (1 - hit) - 1.2);
      // the arm comes from beside his head, not from the sky
      hand.rotation.set(0, 0, 0);
      hand.rotateY(paw.side * -1.05);
      hand.rotateX(0.34 - hit * 0.2);
      palm.rotation.x = -0.16 + hit * 0.1;
      const w = it && !hit ? 0.35 + paw.u * 0.35 : 0;
      for (const f of fingers) {
        f.g.rotation.x = hit ? 0.05 : 0.35 + Math.sin(now * 13 + f.i * 1.1) * w;
        f.tip.rotation.x = hit ? 0.05 : 0.6 + Math.sin(now * 13 + f.i * 1.1 + 0.9) * w;
      }
      pawS.o.position.set(p.x, ground(p.x, p.z) + 0.42, p.z);
      pawS.o.scale.setScalar(1.6 + paw.u * (g.day > 3 ? 4.4 : 1.6));
      pawS.u.value = 0.2 + paw.u * 0.5;
    }
    // ---- the wood
    const w = day === 4 ? 1 : 0;
    wood.value += (w - (wood.value as number)) * ek(w ? 0.9 : 1.6, dt);
    trees.visible = (wood.value as number) > 0.02;
    U.red.value = wood.value;
    boughT += dt;
    bough.visible = boughT < 1.1;
    if (bough.visible) {
      const u = boughT / 1.1;
      bough.position.set(mix(34, -40, u), 5.2 - Math.sin(u * PI) * 2.6, -6.2);
      bough.rotation.set(0, Math.sin(u * PI) * 0.2, 0.12 - u * 0.24);
    }
    if (day === 4 && live && Math.random() < dt * 5) {
      const a = (Math.random() - 0.5) * 30;
      fx.spawn(fx.smoke, { x: a, y: 6 + Math.random() * 5, z: 10 - Math.random() * 20, vz: -7, vx: Math.random() * 2 - 1, r: 0.13 + Math.random() * 0.12, life: 2.2, drag: 0.1, g: 1.5 });
    }
    // ---- dreams
    let n = 0;
    const cnt = inner.map(() => 0);
    if (day === 5)
      for (const d of g.drops) {
        if (d.kind !== 'dream' || d.t < 0 || n >= DREAMS) continue;
        const [x, y, z] = dropAt(d),
          k = Math.min(1, d.t * 3) * (d.life - d.t < 0.5 ? (d.life - d.t) * 2 : 1),
          // the first one of the night is a big one
          s = (1.02 + 0.06 * Math.sin(now * 3 + d.id)) * k * (d.life > 10 ? 1.5 : 1);
        M.compose(V.set(x, y, z), Q.identity(), C.setScalar(Math.max(0.01, s)));
        bub.setMatrixAt(n++, M);
        const q = d.id % inner.length;
        M.compose(V, Q.setFromEuler(E.set(0, Math.sin(now * 1.4 + d.id) * 0.7 - 0.36, Math.sin(now * 2 + d.id) * 0.15)), C.setScalar(Math.max(0.01, s)));
        inner[q].setMatrixAt(cnt[q]++, M);
      }
    bub.count = n;
    if (n) bub.instanceMatrix.needsUpdate = true;
    inner.forEach((m, q) => {
      m.count = cnt[q];
      if (cnt[q]) m.instanceMatrix.needsUpdate = true;
    });
    noise += ((day === 5 ? g.noise : 0) - noise) * ek(6, dt);
    // ---- the snow
    const sn = day === 6 && !(over(g) && live) ? 1 : 0;
    snow += (sn - snow) * ek(1.2, dt);
    U.snow.value = day === 6 ? Math.max(snow, 0.75) : snow;
    flakes.visible = day === 6 || snow > 0.05;
    const t = plan(g),
      m6 = today(g).find((m) => m.what === 'snow');
    caps.forEach((c, i) => {
      const cold = !!m6 && m6.on.includes(i) && free(g, i) && !g.nose.phase && (g.houses[i] ? frozen(g, i) || (g.dayT <= 4 && !KINDS[t[i]]?.warm && !warmth(t, i)) : !warmth(t, i));
      c.k += ((cold ? 1 : 0) - c.k) * ek(cold ? 2.4 : 5, dt);
      c.o.visible = c.k > 0.02;
      if (c.o.visible) c.o.scale.set(c.k, c.k * (g.houses[i] ? 1.5 : 1), c.k);
      const h = g.houses[i],
        hot = day === 6 && !!m6 && !!h && !!KINDS[h.kind].warm;
      warms[i].visible = hot;
      if (hot) {
        const v = town.at(i);
        warms[i].position.set(v?.x ?? PLOTS[i].x, PLOTS[i].y + 0.4, v?.z ?? PLOTS[i].z);
        warms[i].scale.setScalar(6.1);
        if (Math.random() < dt * 1.6) {
          town.top(i, 0.2, V).applyMatrix4(P.matrixWorld);
          fx.spawn(fx.smoke, { x: V.x, y: V.y, z: V.z, vy: 3.4, vx: Math.random() - 0.5, r: 0.34, life: 1.5, drag: 0.5 });
        }
      }
    });
    // ---- stones: the shadow says where; the ring around it is on the glass, in front of everything
    const s = g.stone;
    stone.visible = !!s || back.t < 0.75;
    stoneS.o.visible = !!s;
    if (s) {
      const u = s.t / s.lim,
        p = PLOTS[s.i],
        k = s.big ? 2.6 : 1.25;
      stoneAt(g, stone.position);
      stone.rotation.set(now * 5, now * 3, 0);
      stone.scale.setScalar(k);
      stoneS.o.position.set(p.x, ground(p.x, p.z) + 0.42, p.z);
      stoneS.o.scale.setScalar((0.8 + 1.7 * u) * (s.big ? 2 : 1.15));
      stoneS.u.value = 0.25 + 0.5 * u;
    }
    if (back.t < 0.75) {
      back.t += dt;
      const u = Math.min(1, back.t / 0.7);
      stone.position.lerpVectors(back.a, back.b, u).y += 13 * u * (1 - u);
      stone.rotation.set(-now * 9, now * 4, 0);
      stone.scale.setScalar(back.big ? 2.6 : 1.25);
      if (back.t >= 0.7) {
        back.t = 9;
        V.copy(back.b).applyMatrix4(P.matrixWorld);
        fx.burst(V.x, V.y + 2, V.z, 26, { pool: fx.chips, v: 13, up: 15, r: back.big ? 0.9 : 0.55, life: 1.1, g: 30 });
        fx.burst(V.x, V.y + 2, V.z, 12, { v: 9, up: 6, r: 1.6, life: 0.8 });
        fx.ring(V.x, V.y + 1, V.z, back.big ? 26 : 15, 0.5, 1);
        return true;
      }
    }
    return false;
  }
  return {
    step,
    stoneAt,
    from,
    /** how close his hand is, 0 to 1 */ paw,
    noise: () => noise,
    on(e: Ev, _g: Game) {
      if (e.type === 'slam') paw.down = 0;
      if (e.type === 'surge' && e.what === 'bough') {
        boughT = 0;
        for (const i of e.on as number[]) {
          const p = PLOTS[i];
          fx.burst(p.x, p.y + 3, p.z, 5, { pool: fx.chips, v: 4, up: 3, r: 0.24, life: 1, g: 18, kx: -5 });
        }
      }
      if (e.type === 'header') {
        back.a.copy(stone.position);
        back.b.copy(from).setY(from.y - 1);
        Object.assign(back, { t: 0, big: !!e.big });
        V.copy(back.a).applyMatrix4(P.matrixWorld);
        fx.ring(V.x, V.y, V.z, 9, 0.35, 1);
        fx.burst(V.x, V.y, V.z, 12, { pool: fx.hot, v: 11, up: 6, r: 0.2, life: 0.5 });
      }
      if (e.type === 'crash') {
        const p = PLOTS[e.i as number];
        V.set(p.x, p.y + 0.5, p.z).applyMatrix4(P.matrixWorld);
        fx.burst(V.x, V.y, V.z, 22, { pool: fx.chips, v: 9, up: 11, r: 0.42, life: 1, g: 28 });
        fx.burst(V.x, V.y, V.z, 14, { v: 8, up: 3, r: 0.9 });
      }
    },
    warm(on: boolean) {
      hand.visible = trees.visible = bough.visible = flakes.visible = stone.visible = pawS.o.visible = stoneS.o.visible = on;
      for (const c of caps) c.o.visible = on;
      for (const c of warms) c.visible = on;
      bub.count = on ? 1 : 0;
      for (const m of inner) m.count = on ? 1 : 0;
      if (on) {
        M.makeScale(0.001, 0.001, 0.001);
        bub.setMatrixAt(0, M);
        for (const m of inner) m.setMatrixAt(0, M);
      }
    },
  };
}
function star(a: number, b: number) {
  const s = new T.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? b : a,
      w = (i / 10) * PI * 2 + PI / 2;
    if (i) s.lineTo(Math.cos(w) * r, Math.sin(w) * r);
    else s.moveTo(Math.cos(w) * r, Math.sin(w) * r);
  }
  return s;
}
export type Days3D = ReturnType<typeof makeDays>;
