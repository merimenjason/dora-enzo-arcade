// The Road Has Teeth: the rivals. Each has a pace of its own along the road, a habit you can use against them and something
// to shout. They wait a little when they are far ahead and hurry when they are
// behind, so that there is company the whole way, but over the last stretch each drives his own race.
import { CAST, type Driver, type Who } from './teeth-world.js';
import { DS, PI, TICK, abs, clamp, cos, humpBend, kAt, lerpAt, max, min, nodeAt, sign, sin, smooth } from './teeth-road.js';
import { CART, CRUISE, push, type Ev, type Game } from './teeth-state.js';

export interface Rival {
  i: number;
  who: Who;
  k: Driver;
  pace: number;
  s: number;
  d: number;
  h: number;
  vh: number;
  v: number;
  dv: number;
  psi: number;
  gap: number;
  ahead: boolean;
  /** seconds left of tumbling after a knock */ out: number;
  spin: number;
  tumble: number;
  wob: number;
  boost: number;
  fan: number;
  look: number;
  cool: number;
  talk: number;
  pit: number;
  purse: number;
  seat: number;
  drafting: number;
  phase: number;
  done: number;
  /** seconds since it left the end of the road */ off: number;
  gone: boolean;
}
const say = (g: Game, r: Rival, list: string[], gap = 1.6) => {
  if (g.time < r.talk) return;
  r.talk = g.time + gap;
  g.ev.push({ type: 'say', r, text: list[(g.rand() * list.length) | 0] });
};

/** how far up the road each one starts, and by when (as a share of the road) you should have reeled them in. The best is furthest off: there is always somebody to catch */
const headStart = (g: Game, i: number) => {
  const n = g.race.foes.length;
  return n > 1 ? 40 + (n - 1 - i) * 52 : 62;
};
const caughtBy = (g: Game, i: number) => {
  const n = g.race.foes.length;
  return n > 1 ? 0.8 - (i / (n - 1)) * 0.62 : 0.34;
};

export function makeRivals(g: Game): Rival[] {
  const n = g.race.foes.length;
  return g.race.foes.map((who, i) => ({
    i,
    who,
    k: CAST[who],
    pace: (g.race.pace - i * (g.race.spread ?? 0)) * (1 - 0.012 * g.ease),
    s: g.S + headStart(g, i),
    d: n > 1 ? (i % 2 ? 2 : -2) : 0,
    h: 0,
    vh: 0,
    v: 50,
    dv: 0,
    psi: PI,
    gap: 60,
    ahead: true,
    out: 0,
    spin: 0,
    tumble: 1,
    wob: 0,
    boost: 0,
    fan: 1,
    look: 0,
    cool: 0,
    talk: 0,
    pit: 0,
    purse: 0,
    seat: n > 1 ? (i % 2 ? 1 : -1) * (1 + (i % 3)) : 0,
    drafting: 0,
    phase: i * 2.1,
    done: 0,
    off: 0,
    gone: false,
  }));
}

export function rivals(g: Game, dt = TICK) {
  const { t, b } = g,
    last = t.tags.last?.[0] ?? t.len;
  for (const r of g.rivals) {
    if (r.gone) {
      if (g.chase?.on) r.s = g.S - g.chase.gap - 6;
      continue;
    }
    if (r.done) r.off += dt;
    r.cool -= dt;
    const W = r.k;
    r.gap = r.s - g.S;
    const gap = r.gap;
    if (g.state === 'ready') {
      r.v = 0;
      r.s += (g.S + headStart(g, r.i) - r.s) * 0.1;
      r.psi = PI + sin(g.time * 2 + r.phase) * 0.25;
      continue;
    }
    const node = nodeAt(t, r.s),
      k = kAt(t, r.s),
      bend = abs(k) > 0.006 ? sign(k) : 0,
      prog = r.s / t.len,
      base = (1.95 + 0.6 * (0.08 + 0.5 * prog)) * CRUISE * r.pace;
    // ---- how fast: a pace of its own, less where it is weak
    let v = base;
    if (W.bends && bend) v *= 1 - W.bends;
    if (W.dark && t.wet[node]) v *= 1 - W.dark;
    if (W.watched && gap > 0 && gap < 24) v *= 1 - W.watched;
    const end = smooth(last - 200, last, g.S);
    const plan = headStart(g, r.i) * (1 - smooth(0.02, caughtBy(g, r.i), g.S / t.len)),
      off = gap - plan;
    if (gap > 0) v *= 1 - (0.14 - 0.095 * end) * smooth(10, 90, off) + 0.07 * (1 - end) * smooth(6, 50, -off);
    else v *= 1 + (0.19 - 0.15 * end) * smooth(6, 70, -gap);
    if (g.race.tease) v *= 1 + 0.16 * smooth(0.22, 0.3, prog) * (1 - smooth(0.55, 0.62, prog)) * (1 - smooth(4, 22, gap)); // the first race: he comes back at you once, half way, and you catch him again
    // down a last straight with nothing on it to answer with, nobody comes past a car that is going well
    if (g.race.shut && gap < 0 && g.S > t.tags.neck[0] - 60) v = min(v, max(62, g.vd - 1));
    if (g.time < 7) v *= 0.96;
    if (g.rivals.length > 1 && g.time < 14) v *= 0.985;
    if (r.boost > 0) {
      r.boost -= dt;
      v += 9;
    }
    if (bend && !r.seat) r.phase += dt * 0.2;
    // ---- where across the road
    let to = sin(g.time * 1.1 + r.phase) * 2.2 - bend * 1.1 + r.seat * 0.8,
      face = bend * 0.6 + sin(g.time * 5 + r.phase) * 0.05;
    if (W.weave) {
      to = 3.6 * sin(g.time * 2.7);
      if (r.h <= 0 && sin(g.time * 2.7) > 0.985) r.vh = 9;
    }
    if (W.block && gap > 0 && gap < 46) {
      const q = hist(g, W.late ?? 25);
      to = q * W.block;
    } // he goes where you were a moment ago
    if (W.thief && gap > 0) {
      const q = t.dots.find((e) => !e.hit && e.s > r.s + 6 && e.s < r.s + 60);
      if (q) to = q.d;
      for (const e of t.dots)
        if (!e.hit && abs(e.s - r.s) < 2.5 && abs(e.d - r.d) < 1.2) {
          e.hit = g.time - 9;
          r.purse = min(CART, r.purse + 1); // what does not fit any more falls off the back
          g.ev.push({ type: 'steal', r, q: e });
        }
    }
    if (W.watched) face = gap > 26 ? PI + sin(g.time * 5) * 0.22 : gap > 0 ? bend * 0.7 + sin(g.time * 13) * 0.2 : face;
    if (W.drafts && gap < -5 && gap > -30 && abs(r.d - g.d) < 1.6) {
      r.drafting += dt;
      to = g.d;
      if (r.drafting > 1.5) {
        r.drafting = -2;
        r.boost = 1.5;
        r.seat = g.d > 0 ? -3.2 : 3.2;
        say(g, r, W.says.pass);
      }
    } else if (W.drafts && gap < -5 && gap > -30) {
      to = r.boost > 0 ? r.seat : g.d;
      r.drafting = min(0, r.drafting + dt * 0.5);
    }
    if (W.shoves && abs(gap) < 7 && r.out <= 0) to = g.d;
    // alongside or closing from behind: go round, not through
    if (!W.shoves && gap < 0 && gap > -16) to = g.d > 0 ? min(r.d, g.d - 2.6) : max(r.d, g.d + 2.6);
    for (const q of t.holes) if (r.s > q.s0 - 60 && r.s < q.s1 && r.i % 3 !== 1) to = -q.side * 2.6;
    for (const o of g.rivals)
      if (o !== r && !o.gone && abs(o.s - r.s) < 9 && abs(o.d - r.d) < 2.4)
        to += (r.d >= o.d ? 1 : -1) * (r.i > o.i || r.d !== o.d ? 1.8 : -1.8);
    for (const q of t.plates) if (r.s > q.s0 - 2 && r.s < q.s0 + 3 && r.h <= 0) r.boost = max(r.boost, 0.9); // they know a way round of their own: it is nearly as quick
    // ---- a rival in a hole, or tumbling
    for (const q of t.holes)
      if (r.s > q.s0 && r.s < q.s1 && r.d * q.side > 0.6 && r.h < 0.4 && !r.pit) {
        r.pit = 1.1;
        g.ev.push({ type: 'rfall', r });
      }
    if (r.pit) {
      r.pit = max(0, r.pit - dt);
      v *= 0.55;
      const u = 1 - r.pit / 1.1;
      r.h = -8 * sin(u * PI);
      if (!r.pit) {
        r.h = 0;
        r.vh = 8;
        r.d = -r.d * 0.7;
      }
    }
    if (r.out > 0) {
      r.out -= dt;
      v *= 0.66;
      r.spin += r.tumble * dt * 11;
    } else r.spin += (Math.round(r.spin / (2 * PI)) * 2 * PI - r.spin) * 0.2;
    r.wob *= 0.988;
    r.v += clamp(v - r.v, -46 * dt, 34 * dt);
    r.s = min(t.len - 6, r.s + r.v * dt);
    if (r.s > t.len - 8 && !r.done) r.done = g.time;
    // ---- passing and being passed
    if (r.ahead && gap < -4) {
      r.ahead = false;
      g.coins += 5;
      g.heat = min(1, g.heat + 0.03);
      const first = g.rivals.every((q) => q.gone || q.gap < 0);
      if (first) g.slow = 0.45;
      g.ev.push({ type: 'pass', r, first });
      spill(g, r);
      say(g, r, W.says.passed);
      const bell = g.fit.bell ?? 0;
      if (bell) {
        push(g, bell > 1 ? 1.5 : 0.8, 1.6, bell + 1);
        g.ev.push({ type: 'boost', why: 'bell' });
      }
    } else if (!r.ahead && gap > 5) {
      r.ahead = true;
      g.ev.push({ type: 'lost', r, first: false });
      say(g, r, W.says.pass);
    }
    // ---- sideways, up and down
    const dv = clamp((to - r.d) * 2.6, -4.4, 4.4);
    r.dv += (dv - r.dv) * 0.12;
    r.d = clamp(r.d + r.dv * dt, -4.7, 4.7);
    let a = face - r.psi;
    a = clamp(a, -1, 1);
    r.psi += a * 0.09;
    r.fan += ((W.watched ? (gap > 26 ? 1 : gap > 0 ? 0.12 : 0.45) : r.out > 0 ? 0 : 1) - r.fan) * 0.1;
    r.look += (clamp(-gap / 12, -1, 1) - r.look) * 0.1;
    if (!r.pit) {
      const far = abs(gap) > 330,
        kn = far ? 0 : lerpAt(b.kn, r.s) * r.v * r.v + humpBend(b, r.s, r.v),
        glued = t.vein[node] || cos(t.bank[node]) < 0.7,
        acc = glued ? -60 : -42 - kn;
      if (r.h > 0 || r.vh > 0 || acc > 0) {
        r.vh += acc * dt;
        r.h += r.vh * dt;
        if (r.h <= 0) {
          if (r.vh < -14) g.ev.push({ type: 'rland', r });
          r.h = 0;
          r.vh = 0;
        }
      }
    }
    // ---- the hump from your boost runs under them
    for (const q of b.ripples)
      if (!q.in && !q.hit.has(r.i) && q.s > r.s && q.s - q.v * dt * 1.5 < r.s + 2 && gap > 0 && gap < 150) {
        q.hit.add(r.i);
        if (r.h < 1 && !r.pit) {
          r.vh = (14 + q.A * 2.4) * Math.sqrt(min(1.3, W.weight));
          r.out = max(r.out, (0.25 + q.A * 0.08) * W.weight);
          r.wob = 1;
          r.tumble = g.rand() < 0.5 ? 1 : -1;
          g.stats.tosses++;
          g.ev.push({ type: 'toss', r });
        }
      }
    touch(g, r);
  }
  g.place = g.state === 'play' ? 1 + g.rivals.filter((r) => !r.gone && r.gap > 0).length : g.place;
}
/** where the player was this many ticks ago, out of the trail kept for the ghost and a short one kept here */
const trail = new WeakMap<Game, number[]>();
const hist = (g: Game, late: number) => {
  let a = trail.get(g);
  if (!a) trail.set(g, (a = []));
  if (a[a.length - 1] !== g.d) a.push(g.d);
  if (a.length > 40) a.shift();
  return a[max(0, a.length - 1 - late)];
};

/** what he took from you bursts out of his cart, and it is yours again */
function spill(g: Game, r: Rival) {
  if (!r.purse) return;
  g.coins += r.purse;
  g.ev.push({ type: 'loot', n: r.purse, r });
  r.purse = 0;
}

function touch(g: Game, r: Rival) {
  if (
    g.state !== 'play' ||
    r.cool > 0 ||
    g.hop ||
    g.pit > 0 ||
    r.pit ||
    abs(r.gap) > 5.4 ||
    abs(r.d - g.d) > 1.35 + (r.k.size - 1.2) * 0.4 ||
    abs(r.h - g.h) > 2.6
  )
    return;
  const side = sign(r.d - g.d) || 1,
    dv = g.vd - r.v,
    H = g.fit.horns ?? 0,
    W = r.k;
  r.cool = 0.55;
  const E = (e: Ev) => g.ev.push(e);
  if (H || (r.gap > 0 && (g.boost > 0 || g.drift) && dv > 1)) {
    const w = H ? max(0.8, W.weight) : W.weight;
    r.vh = (H ? 32 : 22) * Math.sqrt(min(1.3, w));
    r.out = (H ? 1.7 : 1.15) * max(0.35, w);
    r.tumble = side;
    r.dv = side * 9;
    r.v *= 1 - (H ? 0.5 : 0.3) * min(1, w + 0.2);
    r.wob = 1;
    g.stop = H ? 6 : 4;
    g.heat = min(1, g.heat + 0.04);
    g.stats.knocks++;
    g.coins += 3;
    spill(g, r);
    if (!H && W.weight < 0.6) g.c.u *= 0.9;
    if (H > 1) {
      push(g, 0.8, 1.5, 2);
      E({ type: 'boost', why: 'horns' });
    }
    E({ type: 'knock', r, big: true, side });
    say(g, r, W.says.knock, 1.2);
  } else {
    r.dv = side * 6 * min(1.2, W.weight + 0.2);
    g.c.v -= side * (W.weight < 0.6 ? 3 : 1.6) * cos(g.psi);
    if (r.gap > 0) {
      g.c.u *= W.weight < 0.6 ? 0.88 : 0.95;
      r.v += 5;
    } else r.v -= 6;
    r.wob = 1;
    E({ type: 'knock', r, big: false, side });
  }
}
export const nodeOf = (s: number) => (s / DS) | 0;
