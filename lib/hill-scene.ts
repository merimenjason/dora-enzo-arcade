// A Nice Quiet Hill: the picture. The town stands still in the middle; the one below it walks, and the country goes past.
import * as T from 'three/webgpu';
import { BELL_PLOT, FISHERY, OWN, PLOTS } from './hill-town.js';
import { DAYS } from './hill-days.js';
import { STEP, chain, dropAt, flying, hush, ready, type Game } from './hill-game.js';
import type { Ev } from './hill-state.js';
import { IN } from './hill-sneeze.js';
import { fetchBody } from './hill-doll.js';
import { Giant, type Mood } from './hill-giant.js';
import { goats } from './hill-goat.js';
import { Mouse, makeFolk } from './hill-mice.js';
import { counted, nears, pals, rests, settling } from './hill-view.js';
import { AZ, HILL, SPEED, STAND, U, makeWorld } from './hill-world.js';
import { NOW, bright, tint } from './hill-sky.js';
import { makeInk } from './hill-ink.js';
import { makeFx } from './hill-fx.js';
import { makeLamps } from './hill-lamps.js';
import { NOSE, makePick } from './hill-pick.js';
import { makeHamlet } from './hill-hamlet.js';
import { makeSwell } from './hill-swell.js';
import { makeVisit } from './hill-visit.js';
import { makeDays } from './hill-days3d.js';
import { makeLove } from './hill-love3d.js';
import { BROW_AT, makeGran } from './hill-gran.js';
import { ground, makeTown, type Hand } from './hill-town3d.js';
import { houses } from './hill-houses.js';
import { M0, PI, at, ball, clamp, cyl, ek, grp, join, mesh, mix, part, sm, uNight, uT } from './hill-kit.js';

/** the sea comes up to here */
const TIDE = -25;
const FROM = new T.Vector3(),
  V = new T.Vector3(),
  W = new T.Vector3(),
  col = new T.Color(),
  SUN = new T.Vector3(-0.5, 0.68, 0.46).normalize();

/** a place on his head as one sees it: so far to the right, so far to the front */
const front = (r: number, f: number): [number, number] => [r * Math.cos(AZ) + f * Math.sin(AZ), -r * Math.sin(AZ) + f * Math.cos(AZ)];
export async function makeScene(canvas: HTMLCanvasElement, box: () => [number, number], gl = false) {
  const R = new T.WebGPURenderer({ canvas, antialias: true, powerPreference: 'high-performance', forceWebGL: gl });
  await R.init();
  R.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  R.shadowMap.enabled = true;
  R.shadowMap.type = T.PCFSoftShadowMap;
  R.toneMapping = T.NeutralToneMapping;
  R.toneMappingExposure = 1.0;
  const S = new T.Scene(),
    cam = new T.PerspectiveCamera(59, 1.6, 0.5, 3000),
    fog = (S.fog = new T.Fog('#ffffff', 170, 900)),
    sun = new T.DirectionalLight('#fff0d8', 2.2),
    fill = new T.HemisphereLight('#ffffff', '#b7a7b4', 2.1),
    ink = makeInk(R, S, cam);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 2.5;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.06;
  sun.shadow.camera.near = 5;
  sun.shadow.camera.far = 260;
  S.add(sun, sun.target, fill);
  let WW = 1,
    HH = 1;
  const resize = () => {
    [WW, HH] = box();
    R.setSize(WW, HH, false);
    cam.aspect = WW / HH;
    cam.updateProjectionMatrix();
  };
  resize();
  const world = makeWorld(S),
    fx = makeFx(S, cam),
    H = houses(),
    P = grp(S),
    town = makeTown(P, fx, H),
    lamps = makeLamps(P),
    [hillG, doraG, enzoG, goatG] = await Promise.all(['hill', 'dora', 'enzo', 'goat'].map(fetchBody)),
    he = new Giant(hillG, 'hill');
  P.add(he.doll.root);
  goats(goatG);
  const dora = new Mouse(doraG, '#f3efe6', P, 2.3, 9.9),
    enzo = new Mouse(enzoG, '#8b8f98', P, -2.2, 9.9),
    folk = makeFolk(P, ground);
  // they wait at the two corners of the brow
  const HOME: Record<'dora' | 'enzo', [number, number]> = { dora: front(4.3, 9.9), enzo: front(-4.6, 9.9) };
  dora.home = HOME.dora;
  enzo.home = HOME.enzo;
  dora.do('sit');
  enzo.do('sit');

  // what jumps, falls and drifts, and can be caught
  const dropG: Record<string, T.BufferGeometry> = {
      fish: join([part(ball(1, 14), '#ff9d1f', at(0, 0, 0, 0.5, 0.62, 1.25)), part(cyl(0, 0.7, 0.9, 4), '#d9261a', at(0, 0, -1.45, 0.3, 1, 1, PI / 2)), part(cyl(0, 0.4, 0.6, 4), '#d9261a', at(0, 0.7, 0, 0.3, 1, 1)), part(ball(0.13, 8), '#15181f', at(0.4, 0.15, 0.8)), part(ball(0.13, 8), '#15181f', at(-0.4, 0.15, 0.8))]),
      fruit: join([part(ball(0.8, 14), '#d9261a', at(0, 0, 0, 0.8, 1.35, 0.8)), part(cyl(0.5, 0.2, 0.3, 7), '#3c9a2a', at(0, 1.05, 0)), part(cyl(0.07, 0.09, 0.7, 5), '#2f8a2c', at(0, 1.4, 0))]),
      dream: part(ball(0.85, 18), '#ffffff'),
      heart: join([part(ball(0.6, 12), '#ffffff', at(-0.42, 0.3, 0)), part(ball(0.6, 12), '#ffffff', at(0.42, 0.3, 0)), part(cyl(0.95, 0, 1.3, 14), '#ffffff', at(0, -0.35, 0, 1, 1, 0.6))]),
    },
    dropM = Array.from({ length: 9 }, () => {
      const m = mesh(P, dropG.fish);
      m.visible = false;
      return m;
    });
  // the wave that is about to come over his brow
  const swell = makeSwell(S);
  const hamlet = makeHamlet(S);
  const visit = makeVisit(S, P, ink, H),
    days = makeDays(S, P, town, fx, H),
    love = makeLove(S, visit),
    gran = makeGran(S, P, ink, cam, H),
    foes = visit.foes;
  // ---- the state of the picture
  const K = {
    title: true,
    /** so long after a great ring everybody stays out */ out: 0,
    shake: 0,
    /** seconds of play so far, for the way up from the houses */ play: 0,
    hi: 0,
    walk: 0,
    dusk: 0,
    night: 0,
    sea: -90,
    /** he sits and sleeps; friends beside him; a stone on his brow */ sit: 0,
    pal: 0, near: 0, nx: 0, nz: 0,
    butt: 0,
    nod: 0,
    glad: 0,
    drum: -1,
    foot: 0,
    in: 0,
    choo: 0,
    lean: 0,
    swell: 9,
    push: 0,
    fly: 0,
    sad: 0,
    wide: 0,
    /** the hands rest: the picture sinks until one sees his eyes */ rest: 0,
    /** seconds since the last press */ calm: 0,
    /** so long the clock has waited for the picture */ held: 0,
  };
  /** where the picture lies while the hands rest: how steeply one looks down, how far off, how high it looks */
  const REST = { el: 21, dist: 32, y: -5.2 };
  let landed = 0;
  town.onland = () => {
    K.shake = Math.max(K.shake, 0.22);
    landed++;
  };
  const Lp = new T.Vector3(),
    Pp = new T.Vector3(),
    toward = new T.Vector3();
  function camera(g: Game, dt: number, now: number) {
    const wk = g.state === 'wake' ? g.stateT : g.awake ? 99 : -1,
      zoom = cam.aspect < 1.5 ? 1.5 / cam.aspect : 1,
      near = g.awake ? 1 - sm(0.3, 1.1, wk) : 1,
      // low between the houses at first, then up to where one can play
      low = g.awake ? 0 : 1 - sm(0.2, 3.4, K.play),
      meet = K.hi,
      // while he wakes: down again to where one sees the eyes open under the brow
      down = wk > 0 && wk < 8.2 ? sm(0.3, 0.95, wk) * (1 - sm(6.5, 8.1, wk)) : 0,
      rs = K.rest * K.rest * (3 - 2 * K.rest) * (1 - Math.min(1, K.pal)),
      el = (mix(37 - near * 2 - low * 28.5 - down * 18 - meet * 4 - K.fly * 4 - K.near * K.nz * 1.1, REST.el, rs) * PI) / 180,
      dist = mix(25 + down * 3 - near * 4.2 - low * 4 + meet * 6 + K.fly * 3.5 - K.push + K.pal * 15.5 - K.near * 10, REST.dist, rs) * zoom,
      az = AZ + low * 0.35 + (K.title ? Math.sin(now * 0.12) * 0.1 : 0);
    toward.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    Lp.set(0, mix(-2.6, 0.4, near) + K.fly * 1.2 + low * (K.title ? -1.6 : 0.4) - near * (1 - low) * 2.6 + meet * 2.6 + P.position.y * 0.8, low * 2.5 + (1 - near) * (2.6 - K.fly * 1.4) - meet * 3 - K.pal * 2);
    Lp.x = mix(-Math.min(1.2, K.pal) * 6.4, K.nx * 0.7, K.near);
    Lp.y = mix(Lp.y, REST.y + P.position.y * 0.8, rs);
    Lp.z = mix(Lp.z, 1, rs);
    Pp.copy(Lp).addScaledVector(toward, dist);
    if (wk > 1.4 && wk < 8.4) {
      // from down among the little houses one sees what one was living on
      const u = sm(1.7, 3.0, wk) * (1 - sm(6.5, 8.1, wk)),
        G = U.ground.value as number;
      K.wide = u;
      Pp.lerp(V.set(-25, G + 2.3, 39), u);
      Lp.lerp(V.set(0, G * 0.47 - 1, 0), u);
    } else K.wide = 0;
    K.shake *= Math.exp(-dt * 6);
    const s = K.shake;
    if (gran.X.on) {
      gran.camera(Pp, Lp, now);
      cam.updateMatrixWorld();
      return;
    }
    if (!love.on && cam.fov !== 59) {
      cam.fov = 59;
      cam.updateProjectionMatrix();
    }
    if (love.on) {
      love.camera(cam, Pp, Lp);
      cam.updateMatrixWorld();
      return;
    }
    cam.position.set(Pp.x + Math.sin(now * 61) * s * 0.4, Pp.y + Math.sin(now * 53) * s * 0.5, Pp.z);
    cam.lookAt(Lp.x + Math.sin(now * 47) * s * 0.2, Lp.y, Lp.z);
    cam.updateMatrixWorld();
  }
  const bubble = mesh(P, ball(1, 20), new T.MeshStandardNodeMaterial({ color: '#cfe2f7', transparent: true, opacity: 0.5, roughness: 0.1, depthWrite: false }), false);
  bubble.position.copy(NOSE).add(V.set(2.4, -1.3, 1.6));
  bubble.visible = false;
  const mood: Mood = { ph: 0, stride: 0, open: 0 },
    hl = new T.Vector3(),
    hr = new T.Vector3();
  function body(g: Game, dt: number, now: number) {
    const wk = g.state === 'wake' ? g.stateT : g.awake ? 99 : -1,
      n = g.nose,
      air = flying(g),
      walking = (g.state === 'day' && g.awake && g.day !== 5 && !air && !g.thump && n.phase !== 'in') || (wk > 5.6 && wk < 90);
    K.walk += ((walking ? 1 : 0) - K.walk) * ek(5, dt);
    K.in += ((n.phase === 'in' ? sm(0, IN * 0.9, n.t) : 0) - K.in) * ek(n.phase === 'in' ? 14 : 22, dt);
    K.choo += ((n.phase === 'up' ? 1 : 0) - K.choo) * ek(n.phase === 'up' ? 26 : 4, dt);
    K.glad = Math.max(0, K.glad - dt);
    const up = wk < 0 ? 0 : sm(2.3, 5.2, wk),
      push = sm(1.9, 2.8, wk) * (1 - sm(4.0, 5.1, wk));
    U.up.value = gran.X.on ? 1 - sm(48, 50, gran.X.t) : up;
    Object.assign(mood, {
      ph: wk > 5.3 && wk < 90 ? Math.min(1, (wk - 5.3) / 1.05) + Math.max(0, wk - 6.35) / STEP : g.steps + g.stepT / STEP,
      stride: K.walk * (g.day === 3 ? 0.75 : 1),
      crouch: gran.X.on ? gran.X.crouch : 1 - up,
      sit: K.sit,
      inhale: K.in,
      choo: K.choo,
      drum: undefined,
      open: wk < 0.95 ? 0 : gran.X.on ? 1 - gran.X.doze : n.phase === 'in' ? 0.35 : n.phase === 'up' ? 0 : K.glad > 0 ? 0.12 : K.sit > 0.3 ? (g.state === 'day' ? 0 : 0.8) : n.taps && !n.phase ? 0.6 : 1,
      sway: K.glad > 0 ? Math.sin(now * 5) * 3 : 0,
      nod: K.nod - gran.X.up * 13,
      handL: null,
      handR: null,
    });
    const breath = Math.sin(now * 0.95);
    K.sit += ((g.awake && g.state !== 'wake' && g.day === 5 ? 1 : 0) - K.sit) * ek(g.dayT < 0.5 ? 9 : 2, dt);
    K.butt = Math.max(0, K.butt - dt * 2.6);
    K.nod += ((K.sad > 0 ? 12 : K.sit > 0.5 ? 9 + breath * 2 : 0) - K.nod) * ek(4, dt);
    K.sad = Math.max(0, K.sad - dt);
    if (push > 0.01) {
      // both hands beside him on the ground, and up
      const G = U.ground.value as number;
      hl.set(19, G + 0.6, 7);
      hr.set(-19, G + 0.6, 7);
      Object.assign(mood, { handL: hl, handR: hr, handU: push });
    }
    // he waves up to her, with the arm that has room
    if (gran.X.on && gran.X.wave > 0.01) Object.assign(mood, { handL: hl.set(19.5 + Math.sin(now * 9) * 3.4, -5.5 - Math.abs(Math.sin(now * 9)) * 0.8, 9), handU: gran.X.wave });
    if (K.drum >= 0) {
      K.drum += dt;
      mood.drum = K.drum < 1.5 ? Math.abs(Math.sin((K.drum / 0.3) * PI * 1)) : 0;
      if (K.drum > 1.7) K.drum = -1;
    }
    K.foot += ((K.drum >= 0 ? 1 : 0) - K.foot) * ek(14, dt);
    he.pose(mood, dt);
    // his head goes up and down with his steps; the ground stays
    const base = he.high + STAND;
    P.position.y += (mix(0, mix(clamp(base, -3, 1), breath * 0.35, K.sit) + Math.sin(K.butt * PI) * 1.6, up) - P.position.y) * ek(wk > 90 ? 30 : 8, dt);
    P.rotation.x += (-0.1 * K.in + 0.1 * K.choo + Math.sin(K.butt * PI) * 0.09 - P.rotation.x) * ek(20, dt);
    P.rotation.z += (Math.sin((mood.ph + 0.5) * PI) * 0.012 * K.walk - P.rotation.z) * ek(10, dt);
    // when the bell rings he lifts his head a little out of the grass; then he gets up
    U.ground.value = mix(HILL + 1.5 - 4.4 * sm(0.4, 1.0, wk), mix(STAND, -he.high, K.sit), up);
    if (gran.X.on) U.ground.value = gran.X.ground;
    // at night only dreams look like bubbles
    bubble.visible = K.sit > 0.6 && g.day !== 5 && g.state === 'day' && !n.phase;
    if (bubble.visible) bubble.scale.setScalar(Math.max(0.05, 0.9 + breath * 0.75 - days.noise() * 0.5 + (days.noise() > 0.55 ? Math.sin(now * 31) * 0.12 : 0)));
    P.updateMatrixWorld(true);
    if (wk > 90 && g.state === 'day' && !air) U.go.value += SPEED * K.walk * dt;
    he.doll.glow.value = 0;
  }
  const roof = (g: Game) => (i: number) => town.top(i, i === BELL_PLOT ? (g.bell ? 7.4 : 0.2) : -0.12, W);
  function drops(g: Game, now: number) {
    dropM.forEach((m, i) => {
      const d = g.day === 5 ? undefined : g.drops[i];
      m.visible = !!d;
      if (!d) return;
      m.geometry = dropG[d.kind] ?? dropG.fruit;
      const [x, y, z] = dropAt(d);
      m.position.set(x, y, z);
      if (d.kind === 'fish') {
        const [a, b, c] = dropAt(d, d.t + 0.05);
        P.localToWorld(V.set(a, b, c));
        m.lookAt(V);
        m.rotateZ(Math.sin(now * 14) * 0.2);
      } else m.rotation.set(0, now * 2 + i, Math.sin(now * 3 + i) * 0.2);
      m.scale.setScalar((d.kind === 'fish' ? 1.25 : 1.05) * Math.min(1, d.t * 6 + 0.2) * (1 + Math.sin(now * 9) * 0.05));
    });
  }
  function light(g: Game, dt: number) {
    const live = g.awake && g.state !== 'wake',
      u = live ? g.dayT / Math.max(1, DAYS[g.day].len) : 0,
      dk = !live ? 0 : g.state === 'day' ? sm(0.62, 1, u) * 0.8 : 0.95,
      nt = gran.X.on ? gran.X.night : g.day === 5 && live && g.state === 'day' ? 1 : g.day === 5 && g.state === 'meet' ? 0.1 : g.day === 8 && live ? 0.72 : g.state === 'night' ? 0.75 : g.state === 'meet' ? 0.25 : 0;
    K.dusk += (dk - K.dusk) * ek(1.5, dt);
    U.moon.value = K.night;
    K.night += (nt - K.night) * ek(1.2, dt);
    // two of the days are dark by themselves: their night is in their own colours already
    const own = live && (g.day === 5 || g.day === 8);
    tint(g.awake && g.state !== 'wake' ? g.day : 0, dt > 0.5 ? 1 : ek(g.dayT < 1 ? 4 : 1.4, dt), own ? 0 : K.dusk, K.night * (own ? 0.12 : 0.72), gran.X.on ? sm(9, 24, gran.X.t) : 0);
    fog.color.copy(U.haze.value as T.Color);
    uNight.value = Math.max(K.night, K.dusk * 0.6);
    const dim = own ? bright() : bright() * (1 - K.night * 0.42),
      /** she brings her own light */ warm = K.dusk * (gran.X.on ? 1 - sm(9, 20, gran.X.t) * 0.85 : 1);
    sun.color.copy(NOW.sun.value as T.Color).lerp(col.set('#ffb070'), own ? 0 : warm * 0.7).lerp(col.set('#a9b6ff'), own ? 0 : K.night * 0.7);
    fill.color.copy(NOW.air.value as T.Color).lerp(col.set('#b9b4ff'), own ? 0 : K.night * 0.6);
    sun.intensity = 2.45 * dim;
    fill.intensity = 1.95 * dim + K.wide * 0.5 + (gran.X.on ? sm(12, 20, gran.X.t) * 0.9 * (1 - gran.X.night * 0.6) : 0);
    // the end of the road: one sees far, and then the night comes softly
    const far = gran.X.on ? sm(4, 11, gran.X.t) : 0;
    fog.near = mix(150, 700, far);
    fog.far = mix(900, 4200, far);
    U.bend.value = mix(2.9e-4, 0, far);
    // evenly to the eye: far woods get their line over seconds, not from one picture to the next
    ink.far.value = 95 * (2400 / 95) ** far;
    // at night the line is a deep blue one
    ink.line.value.set('#331204').lerp(col.set('#0b0a38'), own && g.day === 5 ? 1 : K.night * 0.6);
    // round Dora and Enzo it is brown by day and cream when it gets dark
    ink.rim.value.set('#331204').lerp(col.set('#fff0cc'), sm(0.25, 0.6, own ? 1 : Math.max(K.night, K.dusk * 0.9)));
    // the shadows are drawn finely around the town, or widely when one sees all of him
    const s = sun.shadow.camera,
      w = mix(19 + Math.min(1, K.pal) * 18, 52, K.wide),
      y = mix(-3, -20, K.wide);
    if (Math.abs(s.right - w) > 0.2) {
      s.left = s.bottom = -w;
      s.right = s.top = w;
      s.updateProjectionMatrix();
    }
    sun.target.position.set(0, y, 0);
    sun.position.copy(sun.target.position).addScaledVector(SUN, 120);
  }
  function water(g: Game, dt: number) {
    const sea = g.awake && g.state !== 'wake' && (g.day === 3 || g.day === 9);
    K.sea += ((sea ? TIDE : -62) - K.sea) * ek(sea ? 0.9 : 0.7, dt);
    U.sea.value = K.sea;
    world.sea.visible = K.sea > STAND - 1;
    K.swell += dt;
    swell.visible = K.swell < 1.7;
    if (swell.visible) {
      // it rises in front of him, breaks over the brow and runs off
      const u = K.swell / 1.2;
      swell.position.set(0, u < 1 ? mix(TIDE - 6, -13, u ** 1.6) : mix(-13, TIDE - 6, (u - 1) * 2.4), u < 1 ? mix(44, 15, u) : 15 + (u - 1) * 9);
      swell.rotation.x = u < 1 ? u * 0.35 : 0.35;
    }
  }
  const homes = (g: Game) => g.houses.flatMap((h, i) => (h && i < OWN ? [[PLOTS[i].x, PLOTS[i].z] as [number, number]] : []));
  let plops = 0,
    pair = false;
  function draw(g: Game, dt: number, now: number, hand: Hand, purse: [number, number]) {
    uT.value = now;
    if (!K.title) K.play += dt;
    const air = flying(g);
    K.hi += ((counted(g) || g.state === 'night' ? 1 : 0) - K.hi) * ek(g.state === 'day' ? 5 : 2.4, dt);
    K.fly += (((air && g.nose.phase !== 'fall') || g.nose.phase === 'in' ? 1 : 0) - K.fly) * ek(5.5, dt);
    K.push += (0 - K.push) * ek(5, dt);
    rests(K, g, dt, gran.X.on || love.on);
    gran.step(g, dt, now);
    // while something is in the hand the two of them wait at the front, before no house's face
    dora.off = enzo.off = g.awake && !gran.X.on && (hand.arm >= 0 || hand.held >= 0);
    // before she opens her eyes the two of them stand side by side on his brow, and one sees who they are
    const near = gran.X.on && gran.X.t > 9 && gran.X.t < 50;
    if (near !== pair) {
      pair = near;
      dora.home = near ? [BROW_AT[0], BROW_AT[1]] : HOME.dora;
      enzo.home = near ? [-BROW_AT[0], BROW_AT[1]] : HOME.enzo;
      dora.leap(-1, 'idle', 0.4, ...dora.home);
      enzo.leap(-1, 'idle', 0.4, ...enzo.home);
    }
    if (gran.X.shot === 'pair' && gran.X.st < 0.05) {
      // whatever they were at: now they stand here
      dora.leap(-1, 'awe', 0.03, ...dora.home);
      enzo.leap(-1, 'wave', 0.03, ...enzo.home);
    }
    visit.K.lie = gran.X.crouch;
    visit.K.doze = gran.X.doze;
    visit.K.stands = gran.X.on ? gran.X.stands : 0;
    body(g, dt, now);
    visit.step(g, dt, K.walk);
    K.pal += (pals(g) - K.pal) * ek(4, dt);
    nears(K, g, dt);
    visit.far.forEach((f, i) => town.far[i].copy(f.at));
    love.step(dt);
    light(g, dt);
    water(g, dt);
    hand.clear = pick.inFront(g, hand);
    town.step(g, dt, now, hand, K.wide);
    lamps.step(g, dt, now, town, hand, new Set([dora.on, enzo.on]));
    drops(g, now);
    if (g.day === 9) FROM.set(6, 16, -96);
    if (days.step(g, dt, now, g.day === 9 ? FROM : (visit.head(FROM) && P.worldToLocal(FROM)))) {
      visit.K.hit = 0;
      K.shake = Math.max(K.shake, 0.5);
    }
    // while he lies there the meadow stands higher than his brow
    const turf = g.awake ? ground : (x: number, z: number) => Math.max(ground(x, z), (U.ground.value as number) - P.position.y);
    dora.step(dt, now, roof(g), turf, air && g.nose.phase !== 'fall');
    enzo.step(dt, now, roof(g), turf, air && g.nose.phase !== 'fall');
    plops += folk.step(dt, now, homes(g), (x, y, z, r) => fx.spawn(fx.smoke, { x, y: y + P.position.y, z, r, life: 0.45 }),
      // indoors while something is in the hand; all of them out where nothing has to be read; else a few at every door
      g.awake && (hand.arm >= 0 || hand.held >= 0) ? 0 : air || g.state !== 'day' || (K.out = Math.max(0, K.out - dt)) > 0 ? 2 : 1);
    camera(g, dt, now);
    // the sky goes along with whoever looks
    world.sky.position.copy(cam.position);
    // money over every house that is ready
    fx.begin();
    for (const v of town.views.values()) {
      // those in a street have a lantern instead
      const full = !air && ready(g, v.i) && !v.drop && v.i < OWN && !g.lanes.some((l) => l.at.includes(v.i)) && !g.pops.some((p) => p.i === v.i) && !g.itch;
      v.show += ((full ? 1 : 0) - v.show) * ek(full ? 12 : 40, dt);
      if (v.show > 0.05) fx.over(town.top(v.i, 0.85 + Math.sin(now * 4 + v.i) * 0.12, V).applyMatrix4(P.matrixWorld), v.show * 1.05, Math.sin(now * 2.2 + v.i) * 0.7);
    }
    // the way a ring would take from the house under the hand
    if (hand.ring && !K.wide) for (const l of chain(g, hand.plot).through) town.flash(l.at, 0.9);
    // the itch: a gold spot that wriggles
    if (g.itch && Math.random() < 0.3) {
      town.top(g.itch.i, 0.6, V).applyMatrix4(P.matrixWorld);
      fx.burst(V.x, V.y, V.z, 1, { pool: fx.hot, v: 3, up: 3, r: 0.14, life: 0.5 });
      const v = town.at(g.itch.i);
      if (v) v.v += (Math.random() - 0.5) * 3;
    }
    fx.end(dt, purse);
    hamlet.G.position.set(0, U.ground.value as number, U.go.value as number);
    hamlet.G.visible = g.state === 'wake' || (g.awake && (U.go.value as number) < 90);
    if (hamlet.G.visible) hamlet.step(g.state === 'wake' ? g.stateT : 20);
    ink.foot.value = K.foot > 0.05 ? 1 : 0;
    if (K.foot > 0.05) footView();
    ink.render();
  }
  // a small picture of all of him, while his foot drums: from down there one sees what makes the houses jump
  const cam2 = new T.PerspectiveCamera(46, 1.3, 0.5, 900);
  /** where that picture lies on the glass: left, top, width, height */
  const footBox = () => [208, HH - 188, 222, 172] as const;
  function footView() {
    const [x, y, w, h] = footBox();
    // at sea from above the water: there his knee comes up and the spray flies
    const y0 = K.sea > STAND ? K.sea + 6 : STAND + 5;
    cam2.position.set(-40, y0 + 4, 60);
    cam2.lookAt(-1, K.sea > STAND ? K.sea + 6 : STAND + 21, 2);
    cam2.updateMatrixWorld();
    ink.box.value.set((x + w / 2) / WW, (y + h / 2) / HH, w / WW / 1.8, h / HH / 1.8);
    ink.inset(cam2);
  }
  // ---- what happened
  const spot = (i: number, up = 0) => town.top(i, up, new T.Vector3()).applyMatrix4(P.matrixWorld),
    noseAt = () => new T.Vector3().copy(NOSE).applyMatrix4(P.matrixWorld);
  function on(e: Ev, g: Game) {
    days.on(e, g);
    switch (e.type) {
      case 'build':
        town.falling.add(e.id);
        dora.leap(e.i, 'build', 0.2);
        if (!g.awake && g.stats.builds < 2) enzo.leap(-1, 'wave', 0.4, ...enzo.home);
        if (!g.awake) K.push = 0.5;
        break;
      case 'storey':
      case 'floor': {
        const v = town.at(e.i);
        if (v) v.v += 9;
        const p = spot(e.i, 0);
        fx.burst(p.x, p.y, p.z, 8, { v: 4, up: 2, r: 0.35, at: 0.8 });
        fx.ring(p.x, p.y - 0.5, p.z, 3.4, 0.4, 1);
        break;
      }
      case 'pop': {
        const v = town.at(e.i);
        if (!v) break;
        v.v -= e.by === 'enzo' ? 5 : 8;
        v.hv = Math.max(v.hv, 4);
        v.spin = 9;
        const p = spot(e.i, 0.3);
        fx.throwCoins(p.x, p.y, p.z, clamp(1 + Math.round(e.n / 2), 1, 9), { s: 0.62 });
        if (e.by !== 'enzo') fx.ring(p.x, p.y - 0.4, p.z, 2.6 + e.link * 0.25, 0.32, 1);
        fx.burst(p.x, p.y, p.z, 5, { pool: fx.hot, v: 5, up: 5, r: 0.13, life: 0.4, g: 14 });
        if (e.by === 'you' && !gran.X.shot) dora.leap(e.i, 'ring', e.link === 1 ? 0.09 : 0.07);
        break;
      }
      case 'enzo':
        enzo.leap(e.i, 'ring', 0.22);
        break;
      case 'dark':
      case 'thunk': {
        const v = town.at(e.at ?? e.i);
        if (v) v.v -= 3;
        lamps.dark(e.at ?? e.i);
        break;
      }
      case 'lane':
        town.flash(e.at, 1.6);
        break;
      case 'true':
        town.flash(e.at, 2.4);
        if (!g.awake) K.push = 1.2;
        for (const i of e.at) {
          const p = spot(i, 0);
          fx.ring(p.x, p.y - 0.8, p.z, 4.2, 0.6, 1);
          fx.burst(p.x, p.y, p.z, 10, { pool: fx.hot, v: 6, up: 9, r: 0.17, life: 0.8, g: 16 });
        }
        enzo.do('cheer');
        break;
      case 'folk':
        if (e.n >= 8) K.out = 1.5;
        if (g.state !== 'meet') folk.come(Math.min(e.n, 6), PLOTS[clamp(e.i, 1, OWN - 1)].x, PLOTS[clamp(e.i, 1, OWN - 1)].z);
        break;
      case 'bellset':
        town.bell.drop = 1;
        dora.leap(0, 'build', 0.2);
        break;
      case 'bong': {
        const big = e.wake || e.last;
        town.bell.a = big ? 1.0 : 0.6;
        town.bell.v -= 6;
        const p = spot(0, 3);
        fx.ring(p.x, p.y, p.z, big ? 34 : 14, big ? 0.9 : 0.5, 1);
        if (big) fx.ring(p.x, p.y, p.z, 18, 0.6, 1);
        (e.by === 'enzo' ? enzo : dora).leap(0, 'pull', 0.12);
        if (e.wake) {
          K.shake = 0.5;
          folk.hop(6);
        }
        break;
      }
      case 'eyes':
        K.shake = 0.7;
        dora.do('fright');
        enzo.do('fright');
        folk.hop(7);
        town.hop(4);
        break;
      case 'rise':
        K.shake = 1;
        for (let i = 0; i < 58; i++) {
          const a = (i / 58) * 6.283 + Math.random() * 0.1,
            r = 11 + Math.random() * 7,
            x = Math.sin(a) * r,
            z = Math.cos(a) * r,
            /** between his face and the one who looks there is only low dust */ face = Math.cos(a - Math.atan2(-25, 39)) > 0.72;
          fx.burst(x * 1.15, HILL - 3, z * 1.15, face ? 1 : 2, { v: 9, up: face ? 1 : 5, r: face ? 0.8 : 1.25, life: 1.9 });
          // turf that slides off his shoulders, and what grew on it
          fx.burst(x, HILL + 3, z, 1, { pool: i % 5 ? fx.turf : fx.trees, v: 9, up: face ? 9 : 17, r: i % 5 ? 0.85 : 0.8, life: 2.6, g: 26, drag: 0.25, rx: 3, ry: 2 });
          if (i % 2) fx.burst(x, HILL + 2, z, 1, { pool: fx.chips, v: 9, up: 13, r: 0.5, life: 2, g: 26, drag: 0.3 });
        }
        break;
      case 'stood':
        K.shake = 0.6;
        dora.do('cheer');
        enzo.do('cheer');
        folk.hop(9);
        town.hop(7);
        break;
      case 'step': {
        const x = e.foot ? 7 : -7;
        K.shake = Math.max(K.shake, e.first ? 0.9 : 0.12);
        fx.burst(x, (g.day === 3 ? TIDE : STAND) + 1, 6, e.first ? 26 : 8, { v: 12, up: 4, r: e.first ? 2.4 : 1.5, life: 1.1 });
        if (e.first) folk.hop(5);
        break;
      }
      case 'nose':
        enzo.leap(-1, 'wave', 0.4, ...front(-2.2, 10.4));
        break;
      case 'tickle': {
        const p = noseAt();
        dora.leap(-1, 'tickle', 0.12, 0, 9.9);
        fx.burst(p.x, p.y, p.z, 7, { v: 3, up: 3, r: 0.3 });
        fx.ring(p.x, p.y, p.z + 1, 4, 0.35, 1, V.subVectors(cam.position, p));
        break;
      }
      case 'choo': {
        const p = noseAt();
        K.shake = 1.1;
        for (let i = 0; i < 40; i++) {
          const a = (Math.random() - 0.5) * 1.1;
          fx.spawn(fx.smoke, { x: p.x, y: p.y, z: p.z, vx: Math.sin(a) * 42, vy: Math.random() * 14 - 5, vz: 40 + Math.random() * 30, r: 0.7 + Math.random(), life: 0.9, drag: 2.4 });
        }
        fx.ring(0, 1, 0, 16, 0.5);
        folk.hop(15);
        // she holds on to her hat of a town, he enjoys the ride
        if (dora.on < 0) dora.do('hold');
        if (enzo.on < 0) enzo.do('ride');
        break;
      }
      case 'swap': {
        for (const i of [e.i, e.j]) {
          const p = spot(i, 0);
          fx.ring(p.x, p.y - 1, p.z, 3, 0.3, 1);
        }
        break;
      }
      case 'hot': {
        const p = spot(e.i, -1);
        fx.ring(p.x, p.y, p.z, 3.4, 0.35, 1, V.subVectors(cam.position, p));
        fx.burst(p.x, p.y, p.z, 9, { pool: fx.hot, v: 7, up: 5, r: 0.16, life: 0.5 });
        break;
      }
      case 'landed': {
        const v = town.at(e.i);
        if (!v) break;
        v.y = 0;
        v.s = 0.5;
        v.v = 6;
        const p = spot(e.i, 0);
        fx.burst(p.x, P.position.y + PLOTS[e.i].y + 0.2, p.z, 8, { v: 5.5, up: 2, r: 0.45, at: 1.1 });
        K.shake = Math.max(K.shake, 0.16);
        break;
      }
      case 'down':
        if (dora.doing === 'hold') dora.do('land');
        if (['hold', 'ride'].includes(enzo.doing)) enzo.do('land');
        break;
      case 'itch':
        break;
      case 'scratch': {
        dora.leap(e.i, 'scratch', 0.09);
        const p = spot(e.i, -1),
          v = town.at(e.i);
        if (v) v.v -= 5;
        fx.burst(p.x, p.y, p.z, 4, { pool: fx.chips, v: 6, up: 7, r: 0.16, life: 0.6, g: 24 });
        break;
      }
      case 'bliss':
        K.glad = 2.2;
        K.drum = 0;
        break;
      case 'thump':
        K.shake = Math.max(K.shake, 0.45);
        fx.burst(-6, Math.max(K.sea, STAND) + 0.6, 7, K.sea > STAND ? 34 : 16, { v: 10, up: K.sea > STAND ? 14 : 5, r: 1.1, life: 0.7 });
        if (K.sea < STAND) fx.burst(-6, STAND + 0.6, 7, 8, { pool: fx.chips, v: 7, up: 12, r: 0.35, life: 0.9, g: 26, drag: 0.4 });
        town.hop(6);
        folk.hop(6);
        if (!e.left) enzo.do('cheer');
        break;
      case 'slam': {
        const p = spot(e.i, 0);
        K.shake = 0.8;
        fx.burst(p.x, p.y, p.z, 24, { v: 9, up: 4, r: 0.8 });
        break;
      }
      case 'mend':
        dora.leap(e.i, 'mend', 0.09);
        break;
      case 'grab': {
        const [x, y, z] = dropAt(e.d);
        P.localToWorld(V.set(x, y, z));
        if (e.d.kind === 'dream') {
          fx.burst(V.x, V.y, V.z, e.sweet ? 16 : 7, { pool: fx.hot, v: e.sweet ? 9 : 5, up: 4, r: 0.14, life: 0.6 });
          fx.ring(V.x, V.y, V.z, e.sweet ? 6 : 2.6, 0.35, e.sweet ? 1 : 0, W.subVectors(cam.position, V));
          break;
        }
        fx.throwCoins(V.x, V.y, V.z, 6, { up: 5 });
        fx.ring(V.x, V.y, V.z, 3.4, 0.35, 1, W.subVectors(cam.position, V));
        dora.do('catch');
        break;
      }
      case 'surging':
        if (e.what === 'wave') {
          K.swell = 0;
          if (dora.on < 0) dora.do('duck');
          if (enzo.on < 0) enzo.do('ride');
        }
        break;
      case 'surge':
        if (e.what === 'wave')
          for (const i of e.on) {
            const p = PLOTS[i],
              h = g.houses[i],
              love = h && (h.kind === 0 || h.kind === FISHERY);
            fx.burst(p.x, p.y + 0.8, p.z + 1, 7, { v: 3, up: 8, r: 0.65, life: 0.8, g: 14, kz: -7 });
            const v = town.at(i);
            if (v) {
              v.v += love ? 7 : -5;
              v.spin = love ? 14 : 0;
            }
          }
        break;
      case 'throw':
        visit.K.throw = 0;
        dora.do('duck');
        enzo.do('dare');
        break;
      case 'header': {
        K.butt = 1;
        K.shake = Math.max(K.shake, e.big ? 1 : 0.55);
        town.hop(e.big ? 9 : 4);
        const f = foes[visit.K.name];
        if (f) {
          V.set(0, 1, 0).applyMatrix4(f.hat.matrixWorld);
          P.worldToLocal(V);
          folk.over(Math.min(24, e.folk), V.clone(), homes(g));
        }
        break;
      }
      case 'crash':
        K.shake = 0.7;
        break;
      case 'friend':
        dora.do(e.n === 3 ? 'pose' : 'cheer');
        enzo.do('wave');
        if (g.day === 10 && e.n === 3) love.come();
        break;
      case 'tied':
        visit.ropes[e.n].glow = 2.4;
        dora.do('cheer');
        enzo.do('cheer');
        break;
      case 'look':
        love.look();
        dora.do('pose');
        enzo.do('wave');
        break;
      case 'grump':
        K.shake = 0.5;
        for (const d of g.drops) void d;
        town.hop(3);
        break;
      case 'meet':
        visit.K.wave = 2.4;
        break;
      case 'join': {
        const f = foes[visit.K.name];
        visit.K.wave = 3;
        dora.do('cheer');
        enzo.do('cheer');
        if (f) {
          P.updateMatrixWorld();
          V.set(0, 1, 0).applyMatrix4(f.hat.matrixWorld);
          P.worldToLocal(V);
          folk.over(Math.min(44, e.n * 2 + 6), V, homes(g));
        }
        break;
      }
      case 'shrug':
        dora.do('sad');
        enzo.do('sad');
        K.sad = 3;
        break;
      case 'up':
        enzo.do('cheer');
        break;
    }
  }
  // ---- from the picture to the glass and back
  const pick = makePick(cam, P, town, () => [WW, HH]),
    { px, local, plotPx, topPx, dropPx, nosePx, ask, word, under, nearGold, onPlot, number, posts, half, hidden, middle, ring, solid } = pick,
    Z = new T.Vector3();
  const ray = new T.Raycaster(),
    N2 = new T.Vector2(),
    plane = new T.Plane();
  /** where the pointer is at a certain height over the crown */
  function over(x: number, y: number, high: number, out: T.Vector3) {
    ray.setFromCamera(N2.set((x / WW) * 2 - 1, 1 - (y / HH) * 2), cam);
    plane.set(V.set(0, 1, 0), -high - P.position.y);
    const h = ray.ray.intersectPlane(plane, out);
    if (h) {
      const r = Math.hypot(out.x, out.z);
      if (r > 14) out.multiplyScalar(14 / r);
    }
    return out;
  }
  return {
    R, S, cam, K, P, he, dora, enzo, folk, town, fx, foes, U, lamps,
    backend: (R.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'webgpu' : 'webgl2',
    draw, on, resize,
    settling: (g: Game, dt: number) => settling(K, g, dt, gran.X.on || love.on), ask, word, number, middle, ring, under, over, nearGold, onPlot, posts, half, hidden, plotPx, topPx, dropPx, nosePx, local, solid, visit, days, her: love, gran, foe: visit.foe, foeNear: () => visit.K.on,
    /** for tests/hill-pics.mjs, which makes the small pictures of the cards. fresh: a new frame for the renderer, else the bones stay where the last one had them */
    parts: { ink, canvas, H, sky: world.sky, fill, fresh: () => (R as unknown as { _nodes?: { nodeFrame?: { update(): void } } })._nodes?.nodeFrame?.update() },
    footBox,
    /** over the head of one of the two */
    above: (who: 'dora' | 'enzo') => px((who === 'dora' ? dora : enzo).g.getWorldPosition(Z).add(V.set(0, 3.3, 0))),
    size: () => [WW, HH] as const,
    /** something was pressed */
    touch: () => void (K.calm = 0),
    REST,
    foePx: () => {
      const f = foes[visit.K.name];
      return f?.g.visible ? px(Z.set(0, 12, 0).applyMatrix4(f.hat.matrixWorld)) : null;
    },
    /** everything that will ever be drawn is prepared here, behind the title */
    async warm(g: Game, hand: Hand) {
      fx.warm(true);
      swell.visible = world.sea.visible = bubble.visible = town.through.visible = true;
      dropM.forEach((m) => (m.visible = true));
      town.ghostM.visible = true;
      town.edges.forEach((e) => (e.g.visible = true));
      days.warm(true);
      await ink.begin();
      // the first drawing asks for whatever is still missing, the second one is the first to be seen
      draw(g, 1 / 60, 0, hand, [-0.9, 0.9]);
      await ink.settle();
      draw(g, 1 / 60, 0, hand, [-0.9, 0.9]);
      town.through.visible = false;
      days.warm(false);
      bubble.visible = false;
      fx.warm(false);
    },
    /** the money that has arrived, and the folk who have landed, since the last time */
    take() {
      const r = { coins: fx.take(), plops, landed, lit: lamps.fresh };
      plops = landed = lamps.fresh = 0;
      return r;
    },
    dispose() {
      R.dispose();
    },
  };
}
export type HillScene = Awaited<ReturnType<typeof makeScene>>;
