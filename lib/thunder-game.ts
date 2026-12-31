// Lend Me Your Thunder: the rules. Hold Space and the sky answers; let go, and what was lit is what is thrown. Fixed 60 ticks a second,
// seeded, no DOM. Everything the picture and the sound need comes out as events (g.ev).
import { GAP, ISLES, TICK } from './thunder-world.js';
import { beast, giants, makeBeast, strings, wound } from './thunder-beasts.js';
import { foes, formOf, top } from './thunder-foes.js';
import { firstMast, jobs, mastAt, reached, setUp } from './thunder-jobs.js';
import { SKY, makeSail, moored, nextIn, sails, setSail } from './thunder-boat.js';
import { sway, wipe } from './thunder-shape-it.js';
import { gapOf, comesHome, flying, follow, noPath, promised, sum } from './thunder-path.js';
import {
  CATCH, HP, LULL, LV2, LV3, WALK, WARN, beatOf, bridgeX, clamp, dist, edge, ent, finale, gripOf, has, spared, opened, keepHer, keepIn, rng, roomOf, zOf,
  type Game, type Goal, type Input, type Kit, type Throw,
} from './thunder-state.js';

export * from './thunder-state.js';
export { TICK, STAGES, POWERS, WARES, LOOKS, nameOf, GAP } from './thunder-world.js';
export { promised, comesHome } from './thunder-path.js';
export { rim, TIPS } from './thunder-beasts.js';
export { APART, BOIL, CATCHES, HUSH, LANTERNS, MASTZ, RAILX, TOUCH, aheadAt, ROOF, SKY, SURGE, SWELL, street, SOON, STANDS, backUp } from './thunder-boat.js';
export { stepOf, stepsOf } from './thunder-jobs.js';
export { mothy, slid, tips } from './thunder-shape-it.js';

export interface From {
  /** begin at this room of a crossing */ room?: number;
  /** or with this many wounds in the beast already */ wounds?: number;
  /** or on the boat on the way there, so many crowds along */ boat?: number;
}
export function create(seed: number, stage: number, kit: Kit, from: From = {}): Game {
  const isle = clamp(stage >> 1, 0, ISLES.length - 1),
    L = ISLES[isle],
    fight = stage % 2 === 1,
    room = fight ? 3 : clamp(from.room ?? 0, 0, 2),
    boat = from.boat !== undefined && !!L.boat && !fight,
    q = boat ? L.boat! : fight ? L.fight : L.rooms[room],
    g: Game = {
      seed, R: rng(seed * 7919 + stage * 131), stage, isle, L, fight, kit: { ...kit, powers: kit.powers.slice(0, 2) }, tick: 0, time: 0, state: 'play', st: 0,
      stop: 0, slow: 0, slowTo: 1, ts: 1, ev: [], nid: 1, foes: [], rod: null, beads: [], giants: [],
      p: {
        x: q.x, z: zOf(room) + (q.beats[0].tilt ? 2 : boat ? 1.5 : q.d - 4.4), vx: 0, vz: 0, face: -Math.PI / 2, hold: false, held: 0, lit: 0, early: false, want: false, dash: 0, dcd: 0, dq: 0, dx: 0, dz: 0,
        inv: 0, flat: 0, hp: HP + (kit.wares.heart ?? 0), kx: 0, kz: 0, free: false, spoils: 0, turn: 0, ride: null, wet: false, teeter: 0, calm: 0, pin: 0, stay: 0, sx: 0, sz: 0, guard: kit.wares.grip ? 1 : 0,
      },
      room, beat: 0, pick: 0, seen: -1, beatT: fight ? -1.2 : -0.01, masts: [], twins: [], form: null as unknown as Game['form'], lull: 0, pal: null, glass: null, cub: null, thief: null, moth: null, tip: { x: 0, z: 0, a: 9, rank: [] }, sail: null, goal: null, path: noPath(), hit: null, throws: [], marks: [], pools: [], holes: [],
      b: null as unknown as Game['b'], biteT: 4, volley: [], pin: false, shade: false, topT: 0, missed: 0, ahead: 0, safe: stage === 0 && !room, glow: null, near: '', won: 0,
      stats: { throws: 0, links: 0, best: 0, hurt: 0, catches: 0, tiny: 0, first: -1, big: -1, wrong: 0 },
    };
  if (boat) {
    g.sail = makeSail(g);
    g.beat = g.pick = clamp(from.boat ?? 0, 0, q.beats.length - 1);
    g.seen = g.beat - 1;
  }
  g.form = formOf(g, 'line', 0);
  L.rooms.forEach((_, i) => g.masts.push(mastAt(i, ...firstMast(g, i), fight || i < room)));
  g.b = makeBeast(g);
  if (fight) {
    g.beat = g.pick = g.b.i = clamp(from.wounds ?? 0, 0, q.beats.length - 1);
    g.seen = g.beat - 1;
    g.b.turned = g.b.i >= L.turn;
    g.b.tt = g.b.turned ? 1 : 0;
    strings(g);
  }
  enter(g);
  // on the boat she first looks about
  if (boat) g.beatT = -1.6;
  else if (!fight) {
    begin(g);
    g.beatT = 0;
    // from the boat on to a new island: a look round first, before anybody is there
    if (isle && !room && from.room !== undefined) {
      g.goal = null;
      g.foes = [];
      g.beatT = -QUIET;
      g.seen = -1;
    }
  }
  follow(g, 0);
  return g;
}
/** the ground of this room: its water and its holes */
function enter(g: Game) {
  const o = roomOf(g),
    z = zOf(g.room);
  g.pools = (o.pools ?? []).map(([x, pz, r, drift]) => ({ x: o.x + x, z: z + pz, r, hx: o.x + x, drift, gx: o.x + x, gz: z + pz }));
  if (g.fight && g.L.id === 'heron') g.pools = [{ x: g.b.spots[0].x, z: g.b.spots[0].z, r: 6.2, hx: 0, drift: 0, gx: 0, gz: 0 }];
  g.holes = (o.holes ?? []).map(([x, hz, r]) => ({ x: o.x + x, z: z + hz, r }));
}
/** the next crowd, and the number that goes with it */
function begin(g: Game) {
  // whoever counts twice skips a crowd, but never one that could be won three times
  const all = roomOf(g).beats;
  let k = g.beat;
  if (!finale(g) && !g.sail) for (let i = g.seen + 1; i < g.beat; i++) if (all[i].shape === 'spiral' || all[i].shape === 'snake') k = i;
  g.pick = k;
  g.seen = Math.max(g.beat, k);
  if (finale(g)) giants(g);
  if (g.sail) setSail(g);
  else setUp(g);
  if (finale(g)) Object.assign(g.goal!, { all: true, r: 3, spots: g.giants.map((e, i) => ({ id: i, x: e.x, y: 4.5, z: e.z, live: true })) });
  const shade = g.stage === 9 && !!beatOf(g).moth;
  if (shade !== g.shade) {
    g.shade = shade;
    g.ev.push({ type: 'shade', n: shade ? 1 : 0 });
  }
  g.beatT = 0;
  g.biteT = Math.max(g.biteT, [3.2, 3.2, 1.3, 1.9, 1.6][g.isle] * g.L.pace);
  g.missed = 0;
  g.ev.push({ type: 'beat', n: g.goal!.need, i: g.beat });
}

export function step(g: Game, inp: Input) {
  g.tick++;
  if (inp.dash) g.p.dq = 0.15;
  if (g.stop > 0) {
    g.stop -= TICK;
    hold(g, inp, 0);
    return;
  }
  if (g.slow > 0) {
    g.slow -= TICK;
    g.ts = g.slowTo;
  } else g.ts += (1 - g.ts) * 0.12;
  const dt = TICK * g.ts;
  g.time += dt;
  g.st += dt;
  if (g.state === 'over') return;
  move(g, inp, dt);
  if (g.state === 'day') {
    day(g);
    return;
  }
  sway(g, dt);
  if (g.sail) sails(g, dt);
  foes(g, dt);
  // in the tick she lets go nothing is chosen any more: what she saw is what flies
  if (!(g.p.lit && (!inp.held || g.p.early || g.p.held + dt >= CATCH + gripOf(g)))) follow(g, dt);
  hold(g, inp, dt);
  water(g, dt);
  if (g.fight) beast(g, dt);
  const what = g.sail ? '' : jobs(g, dt);
  if (what === 'done') finish(g);
  else if (what === 'fell') {
    g.p.inv = g.p.calm = 0;
    if (g.goal === null && g.beatT > 0) g.beatT = -0.6;
    hurt(g, g.p.x, g.p.z - 1, 'fall');
    g.p.kx = g.p.kz = 0;
  }
  throws(g, dt);
  marks(g, dt);
  for (const m of [...g.masts, ...g.twins]) {
    m.t += dt;
    m.hit = Math.max(0, m.hit - dt);
  }
  if (g.glow && (g.glow.t -= dt) <= 0) g.glow = null;
  if (g.state === 'play') {
    const was = g.beatT;
    g.beatT += dt;
    // the friends are still on their way
    if (g.pal?.run && g.beatT > -0.1) g.beatT = -0.1;
    if (was < 0 && g.beatT >= 0 && !g.goal) begin(g);
    top(g, dt);
    cross(g);
  }
  if (g.state === 'lose' && g.st > 1.8) {
    g.state = 'over';
    g.ev.push({ type: 'over', n: 0 });
  }
  // after the last one the sky is looked at, for a good while
  if (g.state === 'win' && g.st > (g.stage === 9 ? OPEN : g.fight ? 5.2 : 2.7)) {
    g.state = 'over';
    g.ev.push({ type: 'over', n: 1 });
  }
}
/** from so near she can step on the bright road, and so many seconds it stands */
const NEAR = 5,
  STAYS = 2.6;
/** the road a bolt leaves: over ground she can stand on, and long enough to be worth it. On the boat there is none: it would lead into the sea */
function roadOf(g: Game, T: Throw): Game['glow'] {
  if (g.sail) return null;
  const firm = (q: { x: number; z: number }) => edge(g, g.room, q.x, q.z, 0.6) < 1 && !g.holes.some((h) => dist(h, q) < h.r + 0.5),
    p = T.at.map((q) => ({ x: q.x, z: q.z }));
  while (p.length && !firm(p[p.length - 1])) p.pop();
  while (p.length && !firm(p[0])) p.shift();
  return p.length > 2 && Math.min(...p.map((q) => dist(q, g.p))) < NEAR + 6 ? { p, t: STAYS } : null;
}
/** seconds of quiet on a new island */
const QUIET = 3;
/** what every chain gets on top with the second and the third step of Long Arm */
const LONGER = 2;
/** a ride adds so many to the next chain at most */
export const SPOILS = 6,
  /** Second Strike: what each further bolt that strikes the rod adds */ STRIKE = 2;
/** seconds from the last blow to the last words: the sky is blue after five of them */
export const OPEN = 16.5;
const edgeOf = (g: Game, i: number) => edge(g, i, g.p.x, g.p.z, 0.6);
/** over the bridge into the next room */
function cross(g: Game) {
  if (g.fight || g.sail || !g.masts[g.room].lit || g.room > 1) return;
  if (g.glass && edgeOf(g, g.room + 1) > 1) return;
  const o = roomOf(g, g.room + 1);
  if (g.p.z < zOf(g.room + 1) + o.d - 2.4) {
    g.room++;
    // what was too much for the last floor is done here already, but the last crowd of a floor is always hers
    g.beat = g.pick = beatFrom(g);
    g.seen = g.beat - 1;
    g.ahead = 0;
    g.goal = null;
    g.beatT = -0.35;
    g.foes = [];
    g.marks = [];
    g.rod = null;
    g.twins = [];
    g.pal = g.glass = g.cub = g.thief = null;
    enter(g);
    g.ev.push({ type: 'room', i: g.room });
  }
}
const beatFrom = (g: Game) => {
  const o = roomOf(g);
  return o.job === 'glass' || o.job === 'escort' || o.beats[0].moth || o.beats[0].tilt ? 0 : Math.min(g.ahead, o.beats.length - 2);
};
function move(g: Game, inp: Input, dt: number) {
  const p = g.p;
  let x = (inp.r ? 1 : 0) - (inp.l ? 1 : 0),
    z = (inp.d ? 1 : 0) - (inp.u ? 1 : 0);
  const m = Math.hypot(x, z) || 1;
  x /= m;
  z /= m;
  p.inv -= dt;
  p.calm -= dt;
  p.pin -= dt;
  p.stay += dt;
  if (Math.hypot(p.x - p.sx, p.z - p.sz) > 3) ((p.sx = p.x), (p.sz = p.z), (p.stay = 0));
  p.dcd -= dt;
  p.dq -= dt;
  p.flat = Math.max(0, p.flat - dt);
  const free = g.state === 'play' || g.state === 'day' || (g.state === 'win' && !g.fight);
  if (!free) x = z = 0;
  if (p.ride) {
    // along her own chain
    let left = 46 * dt;
    while (left > 0 && p.ride) {
      const q = p.ride.p[p.ride.i],
        d = dist(q, p);
      if (d <= left) {
        p.x = q.x;
        p.z = q.z;
        left -= d;
        // at the end of it she has a moment to look round
        if (++p.ride.i >= p.ride.p.length) (p.ride = null), (p.calm = Math.max(p.calm, 0.9));
      } else {
        p.face = Math.atan2(q.z - p.z, q.x - p.x);
        p.x += ((q.x - p.x) / d) * left;
        p.z += ((q.z - p.z) / d) * left;
        left = 0;
      }
    }
    p.inv = Math.max(p.inv, 0.25);
    for (const f of g.foes)
      if (f.kind !== 'dud' && f.st !== 'struck' && f.st !== 'dead' && f.st !== 'rise' && Math.hypot(f.x - p.x, f.z - p.z) < 1.9) {
        f.st = 'dead';
        g.ev.push({ type: 'burst', x: f.x, z: f.z, kind: f.kind, i: 0, n: 0 });
        p.spoils = Math.min(SPOILS, p.spoils + f.worth);
        g.ev.push({ type: 'spoil', x: f.x, z: f.z, n: p.spoils });
        pay(g, 1, f.x, f.z);
      }
    return;
  }
  // the bright road takes her from anywhere near it, and does not ask how long ago the last dash was; with a bolt in hand
  // Shift stays the dash that keeps the bolt
  const rides = !p.hold && !!g.glow && Math.min(...g.glow.p.map((q) => dist(q, p))) < NEAR;
  if (p.dq > 0 && (p.dcd <= 0 || rides) && p.flat <= 0 && g.state === 'play') {
    p.dq = 0;
    p.dcd = 0.55;
    if (rides) {
      let i = 0;
      const road = g.glow!.p;
      road.forEach((q, k) => {
        if (dist(q, p) < dist(road[i], p)) i = k;
      });
      // along the longer half of it
      p.ride = i < road.length / 2 ? { p: road, i } : { p: [...road].reverse(), i: road.length - 1 - i };
      g.glow = null;
      g.ev.push({ type: 'ride', x: p.x, z: p.z });
      return;
    }
    const a = x || z ? Math.atan2(z, x) : p.face;
    p.dash = 0.15;
    p.dx = Math.cos(a) * 34;
    p.dz = Math.sin(a) * 34;
    p.inv = Math.max(p.inv, 0.28);
    p.face = a;
    // the bolt stays in the rod, and the chain where it is
    if (p.lit) p.pin = 1.8;
    g.ev.push({ type: 'dash', x: p.x, z: p.z, a, lit: p.lit > 0 });
  }
  if (p.dash > 0) {
    p.dash -= dt;
    p.vx = p.dx;
    p.vz = p.dz;
    for (const f of g.foes)
      if (f.kind === 'dud' && !(f.fly > 0) && Math.hypot(f.x - p.x, f.z - p.z) < 2.3) {
        f.fly = 0.7;
        f.vx = (p.dx / 34) * 26;
        f.vz = (p.dz / 34) * 26;
        g.stop = Math.max(g.stop, 0.05);
        g.ev.push({ type: 'punt', x: f.x, z: f.z, a: Math.atan2(p.dz, p.dx) });
      }
  } else {
    const v = p.flat > 0 ? 0 : WALK;
    p.vx = x * v + p.kx;
    p.vz = z * v + p.kz;
    if ((x || z) && !p.flat) p.face = Math.atan2(z, x);
  }
  p.kx *= 0.86;
  p.kz *= 0.86;
  p.x += (p.vx + (g.state === 'play' ? g.b.wx : 0)) * dt;
  p.z += p.vz * dt;
  keepHer(g);
  // the edge of a hole: she stops there and waves her arms. Only who pushes on falls in
  let at = false;
  for (const h of g.holes) {
    const d = Math.hypot(p.x - h.x, p.z - h.z);
    if (g.state !== 'play' || p.dash > 0 || d > h.r + 0.15) continue;
    const a = Math.atan2(p.z - h.z, p.x - h.x),
      push = d > 0.01 && x * Math.cos(a) + z * Math.sin(a) < -0.9;
    at = true;
    p.teeter += push ? dt : 0;
    if (p.teeter > 0.6 || d < h.r - 1) {
      // a wet foot, not the end: back on the edge with one heart less
      g.ev.push({ type: 'splash', x: h.x + Math.cos(a) * (h.r - 1), z: h.z + Math.sin(a) * (h.r - 1) });
      p.inv = p.teeter = 0;
      p.x = h.x + Math.cos(a) * (h.r + 1.4);
      p.z = h.z + Math.sin(a) * (h.r + 1.4);
      keepIn(g, p, g.room, 0.8);
      hurt(g, h.x, h.z, 'fall');
      p.kx = p.kz = 0;
    } else {
      p.x = h.x + Math.cos(a) * (h.r + 0.1);
      p.z = h.z + Math.sin(a) * (h.r + 0.1);
    }
  }
  if (!at) p.teeter = Math.max(0, p.teeter - dt * 2);
}
function drop(g: Game) {
  const p = g.p;
  p.hold = p.early = p.wet = false;
  p.lit = p.held = 0;
  g.path.lit = g.path.plus = 0;
  for (const e of g.foes) e.held = false;
  wipe(g);
}
/** the rod: up, caught, and let go */
function hold(g: Game, inp: Input, dt: number) {
  const p = g.p,
    can = g.state === 'play' && p.flat <= 0 && !p.ride;
  if (inp.press) p.want = true;
  if (!inp.held && !inp.press && p.want && !can) p.want = false;
  if (can && !p.hold && p.want) {
    p.want = false;
    p.hold = true;
    p.held = p.lit = 0;
    p.early = false;
    g.ev.push({ type: 'raise', x: p.x, z: p.z, free: p.free });
    if (p.free) p.held = CATCH;
  }
  if (!p.hold) return;
  if (!can) {
    drop(g);
    return;
  }
  p.held += dt;
  // a new bolt waits for the last thunder, so that every throw has its silence and its boom
  if (!p.lit && g.throws.length) p.held = Math.min(p.held, CATCH - 0.06);
  const lv = p.held >= LV3 ? 3 : p.held >= LV2 ? 2 : p.held >= CATCH ? 1 : 0;
  if (lv > p.lit) caught(g, lv);
  if (!inp.held) p.early = true;
  if (!p.lit) return;
  const over = p.held - CATCH - gripOf(g);
  if (over > -WARN && over - dt <= -WARN) g.ev.push({ type: 'shake', x: p.x, z: p.z });
  if (p.early || over >= 0) loose(g, over >= 0);
}
function caught(g: Game, lv: number, gift = false) {
  const p = g.p,
    was = Math.max(1, p.lit);
  p.lit = lv;
  if (p.free) {
    p.free = false;
    p.held = Math.max(p.held, LV2);
    p.lit = 2;
  }
  if (lv === 1) {
    g.stats.catches++;
    // whoever she rode over goes on top
    g.path.plus += p.spoils;
    p.spoils = 0;
    // Long Arm, from the second step on
    g.path.plus += LONGER * Math.max(0, (g.kit.wares.reach ?? 0) - 1);
    follow(g, 0);
  }
  // every further bolt that strikes the rod drives the chain on, there and then
  else g.path.part += 3;
  const add = gift ? SKY : lv > 1 ? STRIKE * (g.kit.wares.quick ?? 0) * (lv - was) : 0;
  if (add) {
    // what comes out of the sky goes on top
    g.path.plus += add;
    sum(g.path);
  }
  if (lv === 1 || gift) g.stop = Math.max(g.stop, 0.05);
  g.ev.push({ type: 'catch', x: p.x, z: p.z, lv, gift, add });
}
/** would this one be the last? */
const ends = (g: Game, times: number) => (g.fight ? g.b.i + (finale(g) ? 1 : times) : g.beat + (roomOf(g).job === 'glass' ? 1 : times)) >= roomOf(g).beats.length;
/** let go. What was lit is what is thrown, link for link */
function loose(g: Game, self: boolean) {
  const p = g.p,
    P = g.path,
    links = P.links.slice(0, P.lit),
    n = promised(g),
    hit = g.hit,
    home = comesHome(g),
    shock = p.wet;
  g.stats.throws++;
  g.stats.links += n;
  g.stats.best = Math.max(g.stats.best, n);
  if (n <= 2) g.stats.tiny++;
  if (n >= 25 && g.stats.big < 0) g.stats.big = g.time;
  const gap = clamp(1.05 / Math.max(1, links.length), 0.03, 0.06),
    T: Throw = {
      links, at: links.map((l) => ({ x: l.e.x, y: l.e.y, z: l.e.z })), n, hit, need: g.goal?.need ?? 0, i: 0, t: gap, gap, end: 0, hush: n > 4 ? 0.2 : 0.07, climb: 0,
      x: p.x, z: p.z, shock, done: false, goalKey: g.goal?.key ?? '', gapAt: hit ? null : gapOf(g)?.at,
    };
  g.throws.push(T);
  // the throw that ends it: from here on nothing can hurt her any more
  if (hit && ends(g, hit.times)) p.calm = 9;
  // and while her own bolt flies and strikes nothing does either: that is looked at
  else if (links.length > 3) p.calm = Math.max(p.calm, links.length * gap + T.hush + (hit ? 0.9 : 0.35));
  g.ev.push({ type: 'throw', x: p.x, z: p.z, n, hit: !!hit, self, home, tx: T.at[0]?.x, tz: T.at[0]?.z });
  if (T.at[0]) p.face = Math.atan2(T.at[0].z - p.z, T.at[0].x - p.x);
  drop(g);
  // thrown means it is theirs: nobody on it moves again
  for (const l of links) {
    if (l.e.kind === 'dud' || l.e.kind === 'iron' || l.e.kind === 'bead' || l.e.kind === 'rod' || l.e.kind === 'giant') continue;
    l.e.st = 'struck';
    l.e.t = -1;
  }
  g.path = noPath();
  g.hit = null;
  if (has(g, 'anchor') && links.length) g.rod = ent(g, 'rod', p.x, p.z, { st: 'walk', worth: 3 });
  (T as Throw & { home?: boolean }).home = home;
}
function throws(g: Game, dt: number) {
  g.lull = g.throws.length ? LULL : Math.max(0, g.lull - dt);
  for (const T of g.throws) {
    T.t += dt;
    if (!T.hit && T.n >= T.need && (T.hit = flying(g, T))) {
      // it came to the bolt, and not the bolt to it
      g.p.calm = Math.max(g.p.calm, ends(g, T.hit.times) ? 9 : (T.links.length - T.i) * T.gap + T.hush + 0.9);
      g.ev.push({ type: 'met', x: T.hit.spot.x, z: T.hit.spot.z });
    }
    if (T.hit && g.thief && T.hit.spot === g.goal?.spots[0]) g.thief.stun = 1;
    while (T.i < T.links.length && T.t >= T.gap) {
      T.t -= T.gap;
      const l = T.links[T.i],
        a = l.from < 0 ? { x: T.x, y: 2, z: T.z } : T.at[l.from],
        b = T.at[T.i++];
      if (l.e.kind === 'dud') {
        l.e.fat = 1;
        g.ev.push({ type: 'swallow', x: b.x, z: b.z });
      } else if (l.e.kind !== 'iron') l.e.t = 0;
      g.ev.push({
        type: 'zap', i: T.i, n: T.links.length, sum: l.sum, x: b.x, y: b.y, z: b.z, ax: a.x, ay: a.y, az: a.z, rod: l.from < 0, kind: l.e.kind, hold: (T.links.length - T.i) * T.gap + T.hush + (T.hit ? 0.5 : 0),
      });
    }
    if (T.i < T.links.length) continue;
    T.end += dt;
    // the head is still on its way up, or the leg on its way down: the bolt lies there and crackles until it can climb
    if (T.hit && !T.climb && g.fight && g.b.limb >= 0 && opened(g) < 1 && T.hit.spot === g.b.spots[g.b.limb]) {
      T.end = 0;
      g.p.calm = Math.max(g.p.calm, 1.2);
      continue;
    }
    if (T.hit && T.climb < climbs(g)) {
      // up the mast, or up the beast, joint by joint
      while (T.climb < climbs(g) && T.end >= T.climb * 0.055) {
        const a = T.at[T.hit.from];
        g.ev.push({ type: 'climb', i: T.climb, n: climbs(g), x: T.hit.spot.x, y: T.hit.spot.y, z: T.hit.spot.z, ax: a.x, ay: a.y, az: a.z, beast: g.fight, spot: finale(g) ? 2 : T.hit.spot.id, last: g.fight && g.b.i + 1 >= roomOf(g).beats.length });
        T.climb++;
      }
      if (T.climb >= climbs(g)) T.hush = T.end + 0.26;
      continue;
    }
    if (T.end >= T.hush) {
      T.done = true;
      boom(g, T);
    }
  }
  g.throws = g.throws.filter((T) => !T.done);
}
const climbs = (g: Game) => (g.fight ? g.b.bones : 4);
export function pay(g: Game, n: number, x: number, z: number) {
  g.won += n;
  g.ev.push({ type: 'pay', n, x, z });
}
function boom(g: Game, T: Throw) {
  let cx = 0,
    cz = 0,
    k = 0;
  T.links.forEach((l, i) => {
    cx += T.at[i].x;
    cz += T.at[i].z;
    if (l.e.kind === 'rod') g.rod = null;
    if (l.e.kind === 'thief' || l.e.kind === 'cub') {
      // it takes more than one
      l.e.st = 'walk';
      l.e.t = 0;
      l.e.stun = 1.2;
    }
    if (l.e.kind !== 'murk' && l.e.kind !== 'brute') return;
    l.e.st = 'dead';
    g.ev.push({ type: 'burst', x: T.at[i].x, z: T.at[i].z, kind: l.e.kind, i: ++k, n: T.n });
  });
  const c = Math.max(1, T.at.length);
  cx /= c;
  cz /= c;
  if (T.at.length) {
    if (!T.hit) g.missed++;
    g.ev.push({ type: 'boom', n: T.n, x: cx, z: cz, hit: !!T.hit, ...(!T.hit && T.gapAt ? { gx: T.gapAt.x, gz: T.gapAt.z } : {}) });
    pay(g, Math.floor(T.n * 0.5 + Math.max(0, T.n - 9) * 0.5), cx, cz);
    g.stop = Math.max(g.stop, Math.min(0.09, 0.02 + T.n * 0.004));
    if (T.hit || T.n >= 12) g.p.calm = Math.max(g.p.calm, 0.6);
    if (has(g, 'ride')) g.glow = roadOf(g, T);
  } else g.ev.push({ type: 'fizz', x: T.x, z: T.z });
  if ((T as Throw & { home?: boolean }).home) {
    const l = T.at[T.at.length - 1];
    g.p.free = true;
    g.ev.push({ type: 'home', ax: l.x, az: l.z, x: g.p.x, z: g.p.z });
  }
  if (T.shock) {
    g.stats.wrong++;
    g.p.inv = 0;
    hurt(g, g.p.x + 0.1, g.p.z, 'shock');
  }
  if (T.hit && g.goal && g.goal.key === T.goalKey) scored(g, T);
}
function scored(g: Game, T: Throw) {
  const hit = T.hit!;
  if (g.stats.first < 0) g.stats.first = g.time;
  g.safe = false;
  g.goal = null;
  g.stop = 0.1;
  if (g.fight) {
    const n = finale(g) ? 1 : hit.times,
      last = wound(g, n);
    pay(g, (14 + g.isle * 7) * n, hit.spot.x, zOf(3) + 2);
    g.ev.push({ type: 'wound', i: g.b.i, last, times: n, n: T.n, x: g.b.x, z: g.b.z });
    if (hit.times > 2) feast(g, T);
    if (last) win(g);
    else {
      g.beat = g.b.i;
      g.beatT = -1.5;
    }
    return;
  }
  if (g.sail) {
    const last = moored(g, T);
    for (const h of hit.all) g.ev.push({ type: 'light', sea: g.sail.sea, x: h.spot.x, y: h.spot.y, z: h.spot.z });
    pay(g, (3 + g.isle * 2) * hit.times, hit.spot.x, hit.spot.z);
    g.ev.push({ type: 'lamp', job: 'boat', last, times: hit.times, n: T.n, x: hit.spot.x, z: hit.spot.z });
    if (hit.times > 2) feast(g, T);
    if (last) win(g);
    else g.beatT = nextIn(g);
    return;
  }
  const m = g.masts[g.room],
    job = roomOf(g).job,
    x = hit.spot.x,
    z = hit.spot.z,
    far = job === 'glass' && !g.beat,
    last = reached(g, T);
  if (!far) m.hit = 1;
  for (const t of g.twins) if (!far || t.spot === hit.spot) t.hit = 1;
  pay(g, (6 + g.isle * 3) * hit.times, x, z);
  g.ev.push({ type: 'lamp', job, last, times: hit.times, n: T.n, x, z });
  if (hit.times > 2) feast(g, T);
  if (last) {
    g.ahead = g.beat - roomOf(g).beats.length;
    finish(g);
  } else if (job === 'escort') g.beatT = -1.2 - (g.pal!.far - g.pal!.u) * 5;
  else if (job !== 'glass' || far) g.beatT = -1;
}
/** three times what was asked: every one that is still about goes up with it, and she gets a heart */
function feast(g: Game, T: Throw) {
  clear(g, true);
  if (g.p.hp < HP + (g.kit.wares.heart ?? 0)) g.ev.push({ type: 'heart', x: g.p.x, z: g.p.z, why: 'feast' });
  g.p.hp = Math.min(HP + (g.kit.wares.heart ?? 0), g.p.hp + 1);
  g.ev.push({ type: 'feast', n: T.n, x: T.hit!.spot.x, z: T.hit!.spot.z });
}
/** this floor is done: its lamp burns, and the way on is open */
function finish(g: Game) {
  const m = g.masts[g.room];
  g.goal = null;
  m.lit = true;
  m.bare = false;
  m.t = 0;
  for (const t of g.twins) ((t.lit = true), (t.t = 0));
  // from the third island on hearts are not handed out on the way any more: three times what was asked still brings one
  const had = g.p.hp;
  if (g.isle < 2) g.p.hp = Math.max(g.p.hp, Math.min(HP + (g.kit.wares.heart ?? 0), g.p.hp + 1));
  if (g.p.hp > had) g.ev.push({ type: 'heart', x: g.p.x, z: g.p.z, why: 'mast' });
  const rival = g.room < 2 ? g.cub : null;
  if (rival) {
    // it knows when it has lost: off it runs, and everybody sees it go
    rival.st = 'flee';
    rival.t = 0;
    rival.path = [];
    rival.e.held = false;
    rival.e.st = 'walk';
    g.foes = g.foes.filter((f) => f !== rival.e);
  }
  clear(g);
  if (rival) g.foes.push(rival.e);
  g.thief = null;
  g.cub = rival;
  g.p.calm = 1;
  g.ev.push({ type: 'mast', i: g.room, x: m.x, z: m.z });
  if (g.room > 1) win(g);
}
function clear(g: Game, few = false) {
  g.marks.length = 0;
  for (const f of g.foes)
    if (f.st !== 'dead' && !(few && (f.kind === 'thief' || f.kind === 'cub'))) {
      f.st = 'dead';
      g.ev.push({ type: 'burst', x: f.x, z: f.z, kind: f.kind, i: 0, n: 0 });
    }
}
function win(g: Game) {
  g.state = 'win';
  g.st = 0;
  drop(g);
  clear(g);
  pay(g, (g.fight ? 30 : 16) + g.isle * 10, g.p.x, g.p.z - 3);
  g.ev.push({ type: 'win' });
}
export function hurt(g: Game, x: number, z: number, how: string) {
  const p = g.p;
  if (p.inv > 0 || (p.calm > 0 && how !== 'fall') || g.state !== 'play') return;
  // Firm Paws: a blow while she holds a bolt goes into the rod
  if (p.hold && p.guard > 0 && how !== 'fall' && how !== 'shock') {
    p.guard--;
    p.inv = 1.2;
    g.ev.push({ type: 'guard', x: p.x, z: p.z, n: p.guard });
    return;
  }
  if (!g.safe) p.hp--;
  p.inv = 1.5;
  // from its second step on the blow counts, but the bolt stays where it is, and so does she
  const kept = p.lit > 0 && p.hp > 0 && (g.kit.wares.grip ?? 0) > 1 && how !== 'fall' && how !== 'shock';
  p.flat = kept ? 0 : 0.32;
  g.stats.hurt++;
  const a = Math.atan2(p.z - z, p.x - x),
    lost = p.lit > 0 && !kept,
    far = kept ? 5 : 13;
  p.kx = Math.cos(a) * far;
  p.kz = Math.sin(a) * far;
  g.stop = 0.07;
  if (p.hold && !kept) drop(g);
  g.ev.push({ type: 'hurt', x: p.x, z: p.z, a, n: p.hp, lost, kept, how });
  if (p.hp <= 0) {
    g.state = 'lose';
    g.st = 0;
    p.flat = 9;
    g.marks.length = 0;
    g.ev.push({ type: 'down', x: p.x, z: p.z });
  }
}
/** the storm looks at her: the light comes after her, slower than she runs, and burns only where it can rest on her */
function gaze(g: Game, m: Game['marks'][number], dt: number) {
  const d = dist(m, g.p) || 0.01,
    // on the boat it is slower, but it hears a bolt that sings
    v = Math.min(d / dt, !g.sail ? 5 : g.p.hold ? 8.6 : 4.6) * dt;
  m.x += ((g.p.x - m.x) / d) * v;
  m.z += ((g.p.z - m.z) / d) * v;
  m.t = d < m.r ? m.t + dt : Math.max(0, m.t - dt * 1.5);
  if (g.time > (m.who ?? 0)) m.done = true;
}
function marks(g: Game, dt: number) {
  const p = g.p,
    free = spared(g);
  for (const m of g.marks) {
    // what is drawn hurts. So what would fall while nothing can hurt her goes out before it falls, and whoever meant it stays on the ground
    if (free > 0 && m.kind !== 'bolt' && m.kind !== 'gaze' && m.kind !== 'surge' && m.d - m.t < free && dist(m, p) < m.r + 0.6 && !(g.pal && dist(m, g.pal) < m.r + 0.3)) {
      m.done = true;
      const f = g.foes.find((e) => e.id === m.who);
      if (f?.st === 'crouch') ((f.st = 'walk'), (f.t = 0));
      continue;
    }
    if (m.on) ((m.x = m.on.x), (m.z = m.on.z));
    if (m.kind === 'gaze') gaze(g, m, dt);
    else m.t += dt;
    if (m.t < m.d || m.done) continue;
    m.done = true;
    const near = Math.hypot(p.x - m.x, p.z - m.z) < m.r,
      take = near && m.kind === 'bolt' && p.hold;
    g.ev.push({ type: 'strike', x: m.x, z: m.z, r: m.r, kind: m.kind, take });
    // the friend is frightened, and runs back a little
    if (g.pal && m.kind === 'leap' && dist(g.pal, m) < m.r + 0.3) {
      g.pal.u = Math.max(0, g.pal.u - 0.14);
      g.pal.run = true;
      g.ev.push({ type: 'scare', x: g.pal.x, z: g.pal.z });
    }
    if (take) {
      p.held = Math.max(p.held, LV3);
      caught(g, 3, true);
      for (let i = 0; i < 60; i++) follow(g, TICK * 0.5);
      // what is in the colour of the bolt never harms her: it goes into the rod, and on top of the next chain
    } else if (near && m.kind === 'bolt') {
      p.spoils = Math.max(p.spoils, SKY);
      g.ev.push({ type: 'spoil', x: p.x, z: p.z, n: p.spoils, sky: 1 });
    } else if (near && m.kind !== 'bolt') hurt(g, m.x, m.z + 0.01, m.kind);
  }
  g.marks = g.marks.filter((m) => !m.done);
}
function water(g: Game, dt: number) {
  for (const q of g.pools) {
    if (q.drift) {
      q.gx = q.hx + Math.sin(g.time * 0.28) * q.drift;
      q.gz = q.z;
    }
    const k = 1 - Math.exp(-(q.drift ? 9 : 3.2) * dt);
    q.x += (q.gx - q.x) * k;
    q.z += (q.gz - q.z) * k;
  }
}

// ---------------------------------------------------------------- the sun is out: a walk among the people
export const STALL = { x: -8, z: -3.5 },
  /** at the shore on the right, where no beast lies in the way */ BOAT = { x: 14.6, z: -4.5 },
  FOLK = [
    { x: 8, z: 3 },
    { x: -5, z: 3.6 },
  ];
export function sunrise(seed: number, isle: number, kit: Kit): Game {
  const g = create(seed, isle * 2 + 1, kit);
  g.state = 'day';
  g.st = 0;
  g.b.st = 'down';
  g.b.i = 9;
  g.foes = [];
  g.beads = [];
  g.goal = null;
  g.pools = [];
  g.holes = [];
  g.p.z = zOf(3) + 7;
  g.p.x = g.L.fight.x;
  g.path = noPath();
  g.ev.length = 0;
  return g;
}
function day(g: Game) {
  const o = g.L.fight,
    z = zOf(3),
    at = (q: { x: number; z: number }, r: number) => Math.hypot(g.p.x - o.x - q.x, g.p.z - z - q.z) < r;
  // beside people, not in them
  for (const [q, r] of [[FOLK[0], 2.1], [FOLK[1], 1.9], [{ x: STALL.x, z: STALL.z - 1.7 }, 2.9]] as const) {
    const x = g.p.x - o.x - q.x,
      y = g.p.z - z - q.z,
      d = Math.hypot(x, y) || 0.01;
    if (d < r) ((g.p.x += (x / d) * (r - d)), (g.p.z += (y / d) * (r - d)));
  }
  g.near = at(STALL, 4.6) ? 'stall' : at(BOAT, 7.5) ? 'boat' : at(FOLK[0], 3.4) ? 'folk0' : at(FOLK[1], 3.4) ? 'folk1' : '';
}
export { bridgeX, GAP as ROOMGAP };
export type { Goal };
