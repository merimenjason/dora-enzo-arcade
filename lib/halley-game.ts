// Halley's Backhand: the rules. One against one with a comet that gets hotter with every hit. No DOM, no clock of its own,
// 60 ticks a second, all chance from one seed kept in the state, and the state is plain data: a copy of it plays on by itself
// (that is how the replay works). x runs left to right, z towards the camera. Our half is z > 0, theirs z < 0.
import {
  type Body,
  paceOf,
  ev,
  D,
  GHOST,
  ours,
  type Flight,
  STRETCH,
  speedOf,
  rnd,
  HELP,
  DRAG,
  PLANT,
  type End,
  rivalOf,
  flightTime,
  sgn,
  TICK,
  SEE,
  type Game,
  caught,
  has,
  DIVE,
  goldOf,
  gated,
  reachOf,
  W,
  hyp,
  type Input,
  braceOf,
  deep,
  beaten,
  clamp,
  GRAB,
  NEAR,
  RING,
  intro,
  INTRO,
  NONE,
  looks,
  GRAB_DARK,
  GRAB_SMASH,
  lesson,
  tired,
} from './halley-state.js';
import {
  seen,
  same,
  read,
  enzoHit,
  arc,
  bendAt,
  playerLaunch,
  heatUp,
  aimSpot,
  landing,
  rivalLaunch,
  aim,
  serve,
  shows,
  rivalTouch,
  playerHit,
  put,
  down,
  fly,
  hush,
  reveal,
} from './halley-shots.js';
/** the heat from which the furnace bat burns through, and how far from him a smash has to come down to be away from him */
const FURNACE = 5,
  AWAY_FROM = 2.2;
export * from './halley-state.js';
export * from './halley-shots.js';

/** A point won pays a third of its number at once, and the rest when the match is won. So the worst win still pays half as much
 *  again as the best defeat can: `keep` is the most that comes in along the way, `solace` what the loser gets on top */
const PAYS = {
  keep: (who: number) => 110 + 14 * who,
  solace: (who: number) => 12 + 3 * who,
  prize: (who: number) => 50 + 14 * who,
  /** what a match won without losing a point comes to at the least: as much as a long and close one brings on the way. Every point
   *  lost takes its share of that off again */
  clean: [260, 400, 560, 800, 420, 500, 580, 600, 640],
};

// ---- a point ends ----
export function point(g: Game, side: 0 | 1, x: number, z: number, how: End) {
  // side: who loses it
  const b = g.b,
    w = (1 - side) as 0 | 1,
    r = g.r,
    p = g.p,
    spin = rnd(g) < 0.5 ? -1 : 1;
  g.score[w]++;
  const last = g.score[w] >= g.need,
    second = last && w === 1 && !!g.kit.wind && !g.used;
  if (second) {
    g.used = 1;
    g.score[w]--;
  }
  const over = last && !second,
    pow =
      clamp((g.heat + (over ? 5 : 0)) / 16, 0.14, 1.35) *
      (how === 'out' || how === 'hole' ? 0.6 : 1),
    rad = 1.0 + 1.6 * pow;
  if (how !== 'sky' && how !== 'home' && how !== 'hole' && how !== 'burst')
    g.craters.push({ x, z, r: rad, side: z < 0 ? 1 : 0, t: 0 });
  if (side === 0) g.stats.lost++;
  const pay = side ? g.pot * (how === 'sky' || how === 'home' ? 2 : 1) : 0,
    now = Math.min(Math.round(pay / 3), PAYS.keep(g.who) - g.won);
  g.won += now;
  g.due += pay - now;
  g.points.push({
    w,
    hits: g.hits,
    heat: g.heat,
    pay: now,
    how,
    at: +g.real.toFixed(1),
  });
  Object.assign(g, {
    state: 'boom',
    st: 0,
    last: over,
    loser: side,
    how,
    bx: x,
    bz: z,
    stop: 0.07 + 0.09 * pow,
    slow: 0.35 + 0.4 * pow,
    pow,
  });
  if (how !== 'sky' && how !== 'home') {
    b.vis = false;
    b.f = null;
  }
  b.hold = null;
  if (b.vis) b.f ??= null;
  else {
    b.x = x;
    b.z = z;
    b.y = 0.3;
  }
  // where the loser is left lying: the drawing takes them there its own way
  const v: Body = side ? r : p,
    s = side ? -1 : 1;
  v.t = 0;
  v.fx = v.x;
  v.fz = v.z;
  v.vx = v.vz = 0;
  const home = (hx: number, hz: number) => {
    v.lx = clamp(hx, -W, W);
    v.lz = side ? clamp(hz, -D + 0.6, -1.6) : clamp(hz, 1.8, D - 0.6);
  };
  if (how === 'fence' || how === 'burst') home(v.x * 0.3 + spin * 1.2, s * 5.5);
  else if (how === 'drag') home(v.x * 0.8, s * 7.6);
  else if (how === 'skid') home(v.x + spin, s * 5);
  else if (how === 'pass')
    home(v.x + clamp(x - v.x, -1.6, 1.6), v.z + clamp(z - v.z, -1, 1));
  else home(v.x, v.z);
  if (side) {
    r.st = 'out';
    r.puff = 0;
  } else {
    p.st = 'out';
    p.smash = p.brace = false;
  }
  ev(g, 'boom', {
    side,
    x,
    z,
    pow,
    rad,
    last: over,
    pay: now,
    pot: g.pot,
    how,
    hits: g.hits,
  });
  if (second) ev(g, 'wind');
  // a point is won with every shield he has left: none stays lit over somebody who has lost it
  if (side && g.guts) {
    ev(g, 'gone', { n: g.guts, x: r.x, z: r.z, how });
    g.guts = 0;
  }
}
/** seconds an ending takes before the next comet drops */
export const endTime = (g: Game) =>
  g.last
    ? 1.9
    : g.how === 'fence' || g.how === 'sky' || g.how === 'burst'
      ? 1.55
      : 1.3;

const KEYS = ['l', 'r', 'u', 'd'] as const;
type K = (typeof KEYS)[number];
/** What a press of an arrow means. Running, until she has the comet; from then on it moves the mark on his side. And a new press
 *  that leads away from a ring close by was never meant for running: she has it from there */
function arrows(g: Game, inp: Input) {
  const p = g.p,
    f = g.b.f;
  const inc = f?.by === 1 ? f : null,
    // how far the ring lies the way this arrow leads
    way = (k: K) => {
      const q = inc && landing(inc);
      return q
        ? { l: p.x - q.x, r: q.x - p.x, u: p.z - q.z, d: q.z - p.z }[k]
        : 0;
    };
  for (const k of KEYS)
    if (inp[k] && !g.was[k]) {
      g.key[k] = g.time;
      g.since[k] = { t: g.time, on: way(k) };
    }
  if (g.state !== 'rally') {
    g.tap = [];
    // where she serves to can be chosen before she does
    if (g.state === 'serve' && !g.side)
      for (const k of KEYS) if (inp[k] && !g.was[k]) put(g, k, inp);
    return;
  }
  // tapped, not held, and not towards the ring: too early, but it was an aim. The last moment before he hits counts as well
  // Two in a row are a side and a depth
  if (
    !p.set &&
    !p.go &&
    (inc ? !inc.high || p.smash : f ? f.T - f.t < 0.45 : g.b.hold?.who === 1)
  )
    for (const k of KEYS)
      if (g.was[k] && !inp[k] && g.time - g.since[k].t < 0.19 && way(k) < 0.15)
        g.tap = [...g.tap.slice(-1), { k, t: g.time }];
  if (
    inc &&
    !p.set &&
    !p.go &&
    p.st === 'run' &&
    !inc.mate &&
    !inc.out &&
    !inc.far &&
    !(inc.bend && bendAt(inc) < 1)
  ) {
    const dx = inc.x1 - p.x,
      dz = inc.z1 - p.z,
      on = { l: -dx, r: dx, u: -dz, d: dz };
    if (
      looks(dx, dz) <= (inc.dark ? GRAB : NEAR) &&
      KEYS.some((k) => inp[k] && !g.was[k] && on[k] < 0.15)
    ) {
      // the arrow that brought her here is not the one that aims
      take(g);
      const was = { ...inp };
      for (const k of KEYS) if (g.was[k] || on[k] >= 0.15) was[k] = false;
      for (const k of KEYS) if (was[k]) put(g, k, was);
      return;
    }
  }
  const low = p.st === 'dive' || p.st === 'lie' || p.go;
  if (!(g.b.hold?.who === 0 || (inc && (p.set || low)))) return;
  // pressed just before she had it and let go just after: a tap all the same
  if (inc && p.set)
    for (const k of KEYS) {
      const s = g.since[k];
      if (
        g.was[k] &&
        !inp[k] &&
        s.t < p.got &&
        g.time - s.t < 0.19 &&
        s.on < 0.15
      )
        put(g, k, { ...NONE });
    }
  for (const k of KEYS) if (inp[k] && !g.was[k]) put(g, k, inp);
  // still held a moment after she stands there: that is an aim, and there the mark stays when it is let go
  if (!p.aim && g.time - p.here > 0.15 && KEYS.some((k) => inp[k]))
    p.aim = down(inp);
}

// ---- one tick ----
export function step(g: Game, inp: Input) {
  g.tick++;
  g.real += TICK;
  arrows(g, inp);
  g.was = { ...inp };
  const p = g.p,
    r = g.r,
    b = g.b,
    R = rivalOf(g);
  if (inp.hit) press(g, inp);
  if (g.stop > 0) {
    g.stop -= TICK;
    return;
  }
  // time slows only as a point is being lost or won, and while Halley's backhand is on the bat
  let ts = 1;
  if (g.slow > 0) {
    g.slow -= TICK;
    ts = 0.22 + 0.5 * (1 - Math.min(1, g.slow / 0.35));
  } else if (
    b.f &&
    g.heat >= 4 &&
    !b.f.mate &&
    !b.f.out &&
    b.f.kind !== 'bounce' &&
    b.f.T - b.f.t < 0.13
  ) {
    const v = b.f.by === 0 ? r : p,
      far = b.f.by === 0 ? R.reach + R.lunge : reachOf(g) + STRETCH;
    if (
      hyp(v.x - b.f.x1, v.z - b.f.z1) > far + 0.3 &&
      // not while there is somebody to save it
      !(b.f.by === 1
        ? g.e.saves > 0 || b.f.teach || p.go || p.st === 'dive'
        : g.guts > 0 && !r.spent)
    ) {
      ts = 0.3;
      if (!b.f.doom) {
        b.f.doom = true;
        ev(g, 'doom', { who: b.f.by === 0 ? 1 : 0 });
      }
    }
  }
  // the first one she has to dive for hangs there until she does, for as long as it takes to read two words
  if (
    b.f?.teach &&
    b.f.far &&
    b.f.t > 0.14 &&
    b.f.t < 0.4 &&
    p.st === 'run' &&
    !p.go
  )
    ts = 0.08;
  // and the first heavy one, just before it lands, until she braces
  if (
    b.f?.teach &&
    b.f.kind === 'heavy' &&
    b.f.T - b.f.t < 0.6 &&
    b.f.T - b.f.t > 0.36 &&
    p.st === 'run' &&
    !p.brace
  )
    ts = 0.08;
  g.ts = ts;
  const dt = TICK * ts;
  g.time += dt;
  g.st += dt;
  for (const c of g.craters) c.t += dt;
  for (const c of g.dents) c.t += dt;
  dora(g, inp, dt);
  foe(g, dt);
  comet(g, inp, dt);
  g.e.t += dt;
}
/** seconds until she is on her feet. Never, while what she has thrown herself at is still coming */
const getUp = (g: Game) => {
  const p = g.p;
  return p.st === 'run' || p.st === 'hit'
    ? 0
    : p.st === 'lie' && !p.whiff
      ? Math.max(0, (g.kit.boots ? 0.28 : DIVE.lie + DIVE.up) - p.t)
      : p.st === 'stun'
        ? Math.max(0, 0.34 - p.t)
        : 99;
};
/** would her legs still take her to it, with so much time to spare? */
export function legsGet(g: Game, spare = 0) {
  const f = g.b.f!,
    q = landing(f),
    way = hyp(q.x - g.p.x, q.z - g.p.z) - reachOf(g);
  return (
    way <= 0 || getUp(g) + g.p.air * 0.6 + way / speedOf(g) <= f.T - f.t - spare
  );
}
/** and would a dive? It is all worked out before anybody is asked to press for it */
export function diveGets(g: Game, spare = 0) {
  const f = g.b.f!,
    d = hyp(f.x1 - g.p.x, f.z1 - g.p.z),
    near = reachOf(g) + 0.35,
    throwAt = DIVE.far + 0.7,
    t =
      Math.max(0, d - throwAt) / DIVE.most +
      Math.max(0, Math.min(d, throwAt) - near) / DIVE.v +
      2 * TICK;
  return getUp(g) + t <= f.T - f.t - spare;
}
/** the last moments in which a press still does it are nobody's: by the time a hand has answered they are gone */
const SPARE = 0.075;
/** What Space is worth just now. A prompt is a promise: as long as this names something, a press gets the comet back, from
 *  wherever she stands. 'wait' is for a heavy one that is not down far enough yet */
export function asks(
  g: Game,
): '' | 'dive' | 'smash' | 'pan' | 'brace' | 'wait' {
  const p = g.p,
    f = g.b.f;
  if (g.state !== 'rally' || f?.by !== 1 || f.mate || f.out) return '';
  if (p.go || p.st === 'dive' || (p.st === 'lie' && p.whiff)) return '';
  const left = f.T - f.t;
  if (f.high)
    return p.smash
      ? ''
      : legsGet(g, SPARE)
        ? 'smash'
        : diveGets(g, SPARE)
          ? 'dive'
          : '';
  if (f.kind === 'heavy' || f.kind === 'backhand') {
    if (stands(g))
      return p.brace || f.spoilt || left < SPARE
        ? ''
        : left <= braceOf(g) && p.st === 'run'
          ? 'brace'
          : 'wait';
    if (f.kind === 'backhand') return '';
  }
  if (f.far && !f.late)
    // from his hit on, as long as the ring is orange: quick legs may still make it, and then the ring turns white.
    // A heavy one within reach of her legs is to be braced for: the page says RUN
    return !p.set &&
      !stands(g) &&
      !(f.kind === 'heavy' && legsGet(g)) &&
      diveGets(g, SPARE)
      ? 'dive'
      : '';
  return g.kit.pan &&
    !g.drove &&
    !(lesson(g) && !g.stats.smash) &&
    p.set &&
    p.st === 'run' &&
    !p.smash &&
    f.kind !== 'heavy' &&
    left < PLANT + 0.02 &&
    left > SPARE &&
    legsGet(g)
    ? 'pan'
    : '';
}
/** she is at the ring, or will be without another key */
function stands(g: Game) {
  const p = g.p,
    f = g.b.f!,
    q = landing(f),
    dx = q.x - p.x,
    dz = q.z - p.z,
    d = hyp(dx, dz);
  return (
    touches(g, dx, dz) ||
    d <= reachOf(g) + 0.15 ||
    (p.set && d - speedOf(g) * (f.T - f.t) <= reachOf(g))
  );
}
/** Space answers the ring. High ball: smash. Outside the ring: dive. A heavy one: brace, late. Any other: a smash that goes wrong.
 *  And every press has an answer: what it has set off, or a word about why it has not */
export function press(g: Game, inp: Input) {
  const p = g.p,
    f = g.b.f,
    h = g.b.hold,
    word = (how: string) => ev(g, 'word', { how });
  if (g.state === 'serve') {
    if (g.side === 0) p.serve = true;
    return;
  }
  if (g.state === 'boom') {
    if (g.loser === 0 && g.st < 0.35) word('late');
    return;
  }
  if (g.state !== 'rally') return;
  if (h) {
    if (h.who) word('early');
    else
      word(
        h.sm || h.brace || h.drive
          ? 'on'
          : h.high || h.from === 'heavy' || h.from === 'backhand' || pans(g)
            ? 'late'
            : 'need',
      );
    return;
  }
  // while it is on its way to him: the heron calls, he looks round and gives his habit away. Not straight after her hit: that was
  // meant for the comet she has just played
  if (f?.by === 0) {
    if (f.t < 0.35 && f.kind !== 'mate')
      word(f.kind === 'smash' ? 'on' : 'late');
    else if (!g.kit.eye) word('early');
    else if (g.call) word('called');
    else {
      const why = reveal(g);
      if (why) word(why);
      else ev(g, 'heron');
    }
    return;
  }
  if (!f) return;
  if (p.go || p.st === 'dive' || (p.st === 'lie' && p.whiff)) {
    word('on');
    return;
  }
  const q = landing(f),
    left = f.T - f.t,
    dx = q.x - p.x,
    dz = q.z - p.z,
    d = hyp(dx, dz),
    // all hers from here on: whatever the arrows do, she gets as near as she has to and throws herself
    dive = (own: boolean) => {
      p.rash = own && (!g.kit.boots || g.wild >= 0.5);
      if (own) g.wild += 0.7;
      p.go = true;
      f.far = true;
      if (diveGets(g)) ev(g, 'go');
      else word('late');
    };
  if (f.mate) {
    word('mate');
    return;
  }
  if (f.high) {
    if (p.smash) word('on');
    else if (legsGet(g) || !diveGets(g)) {
      p.smash = true;
      if (d <= GRAB_SMASH && p.st === 'run') take(g);
      ev(g, 'call');
      if (!legsGet(g)) word('late');
    } else dive(false);
    return;
  }
  if (f.kind === 'heavy' || f.kind === 'backhand') {
    if (stands(g)) {
      if (p.brace) word('on');
      else if (p.st !== 'run') word('down');
      else if (left <= braceOf(g) && !f.spoilt) {
        p.brace = true;
        p.bt = 0;
        ev(g, 'brace');
      } else if (!f.spoilt && !f.teach) {
        f.spoilt = true;
        p.st = 'stun';
        p.t = 0.12;
        ev(g, 'early');
      } else word('early');
    } else if (f.kind === 'heavy' && !legsGet(g)) dive(false);
    else word('run');
    return;
  }
  // still on the floor: she goes as soon as she is up
  if (p.st !== 'run') {
    if (f.far || !legsGet(g)) dive(false);
    else word('down');
    return;
  }
  // one she will reach on her feet needs no dive, whatever is pressed
  const there = p.set && d - speedOf(g) * left <= reachOf(g);
  if (
    !there &&
    !touches(g, dx, dz) &&
    d > reachOf(g) + (left <= PLANT + 0.04 ? STRETCH : 0)
  ) {
    // one that asked for no dive: swinging at everything is no way to play
    // one that nobody asked for: with the boots the first in a point is as good as any. Hopping to every ball is not
    dive(!f.far && !f.late);
    return;
  }
  // it asked for a dive, and she got there all the same: Space does no harm
  if (f.far && !(g.kit.pan && left <= PLANT + 0.04)) {
    word('need');
    return;
  }
  // Space is not needed for these, and until she has smashed once it does no harm either
  if (lesson(g) && !g.stats.smash) {
    word('need');
    return;
  }
  if (!p.smash) {
    p.smash = true;
    p.late = left <= PLANT + 0.04;
    ev(g, 'call', { how: 'low' });
    if (!g.kit.pan) word('low');
    else if (g.drove) word('once');
    else if (!p.late) word('early');
  } else word(p.late && pans(g) ? 'on' : 'low');
}
const pans = (g: Game) => !!g.kit.pan && !g.drove;
/** she has it: from here the arrows aim. What was pressed to get here was for running */
export const touches = (g: Game, dx: number, dz: number) =>
  looks(dx, dz) <= reachOf(g);
/** she throws herself at it */
const dive = (g: Game, dx: number, dz: number, d: number) => {
  const p = g.p;
  p.go = false;
  p.dx = dx / (d || 1);
  p.dz = dz / (d || 1);
  p.st = 'dive';
  p.t = 0;
  p.bt = Math.min(DIVE.far * 1.1, d) / DIVE.v;
  p.whiff = true;
  if (g.who === 1) g.teach = 0;
  g.stats.dive++;
  ev(g, 'dive');
};
const take = (g: Game) => {
  if (g.p.set) return;
  g.p.set = true;
  g.p.got = g.time;
  g.key = { l: -9, r: -9, u: -9, d: -9 };
  ev(g, 'set');
  for (const q of g.tap) if (g.time - q.t < 1.1) put(g, q.k, { ...NONE });
  g.tap = [];
};
export function dora(g: Game, inp: Input, dt: number) {
  const p = g.p,
    b = g.b,
    f = b.f,
    inc = f && f.by === 1 ? f : null,
    left = inc ? inc.T - inc.t : 9,
    // once Space has thrown her at it, she goes where it will really come down, however it bends
    q = inc ? (p.go ? { x: inc.x1, z: inc.z1 } : landing(inc)) : null,
    dx = q ? q.x - p.x : 0,
    dz = q ? q.z - p.z : 0,
    dist = hyp(dx, dz);
  p.plant = false;
  for (const k of ['l', 'r', 'u', 'd'] as const) if (!inp[k]) p.mute[k] = false;
  if (
    inc &&
    p.st === 'run' &&
    g.state === 'rally' &&
    !inc.mate &&
    !inc.out &&
    // a spun one first has to show where it goes
    !(inc.bend && bendAt(inc) < 1) &&
    !p.go &&
    (looks(dx, dz) <=
      (inc.dark ? GRAB_DARK : p.smash && inc.high ? GRAB_SMASH : GRAB) ||
      // called for from far away: the arrows have her until the last moment from which her legs still get there
      (p.smash && inc.high && !legsGet(g, 0.1)))
  )
    take(g);
  if (p.set && inc && p.here > g.time && dist < 0.6) p.here = g.time;
  // she cannot get there on her legs any more: say so while a dive still can
  if (
    inc &&
    !inc.far &&
    !inc.late &&
    p.st === 'run' &&
    g.state === 'rally' &&
    !inc.high &&
    !inc.mate &&
    !inc.out &&
    inc.kind !== 'backhand' &&
    !(inc.bend && bendAt(inc) < 1) &&
    left > 0.12 &&
    dist > speedOf(g) * (left - 0.03) + reachOf(g) &&
    looks(dx, dz) > reachOf(g) + STRETCH
  ) {
    // too late to ask for a key, and the ring she runs to stays the colour it was
    if (left < 0.7 || hyp(p.vx, p.vz) > 1) inc.late = true;
    else {
      inc.far = true;
      ev(g, 'far');
    }
  } else if (
    // on her way and in time after all: no dive is asked for
    inc?.far &&
    !inc.teach &&
    !p.go &&
    p.st === 'run' &&
    p.vx * dx + p.vz * dz > 5 * dist &&
    dist < speedOf(g) * (left - 0.08) + reachOf(g)
  )
    inc.far = false;
  p.air = Math.max(0, p.air - dt);
  p.t += dt;
  if (p.st === 'out') return;
  let vx = 0,
    vz = 0;
  if (p.st === 'dive') {
    if (p.t < p.bt) {
      vx = p.dx * DIVE.v;
      vz = p.dz * DIVE.v;
    } else {
      p.st = 'lie';
      p.t = 0;
      ev(g, 'slide');
    }
  } else if (p.st === 'lie') {
    // the bat stays up for as long as what she threw herself at is still coming
    if (p.whiff && inc && dist <= reachOf(g) + 0.35)
      p.t = Math.min(p.t, g.kit.boots ? 0.1 : DIVE.lie);
    if (p.t > (g.kit.boots ? 0.28 : DIVE.lie + DIVE.up)) {
      p.st = 'run';
      if (p.whiff && inc) g.stats.whiff++;
      p.whiff = false;
    }
  } else if (p.st === 'stun') {
    if (p.t > 0.34) p.st = 'run';
  }
  if (b.hold?.who === 0) {
    const back = b.hold.from === 'heavy' || b.hold.from === 'backhand';
    vx = 0;
    vz = back ? (b.hold.brace ? 1.7 : 5.5) : 1.2 + g.heat * 0.2;
  } else if (p.st === 'run' && p.go && inc) {
    // near enough? Then she flies. With time in hand she gets nearer first
    if (dist <= (left > 0.5 ? 1.9 : DIVE.far + 0.7) || left < 0.2) {
      dive(g, dx, dz, dist);
      vx = p.dx * DIVE.v;
      vz = p.dz * DIVE.v;
    } else {
      // the later she was sent, the quicker
      const fast = clamp(
        (dist - DIVE.far - 0.7) / Math.max(0.02, left - 0.15),
        DIVE.rush,
        DIVE.most,
      );
      vx = (dx / dist) * fast;
      vz = (dz / dist) * fast;
    }
  } else if (p.st === 'run') {
    // an arrow left over from aiming may bring her back to the middle, not away from it
    const off = { l: p.x < 0.2, r: p.x > -0.2, u: p.z < 5.6, d: p.z > 5.2 },
      on = (k: 'l' | 'r' | 'u' | 'd') =>
        inp[k] && !(p.mute[k] && off[k]) ? 1 : 0;
    vx = on('r') - on('l');
    vz = on('d') - on('u');
    const m = hyp(vx, vz) || 1,
      sp = speedOf(g) * (p.air > 0 ? 0.4 : 1);
    vx *= sp / m;
    vz *= sp / m;
    // the last steps are hers: straight there, and then she stands
    if (inc && p.set) {
      const full = speedOf(g) * (p.air > 0 ? 0.4 : 1) * dt,
        k = Math.min(1, full / (dist || 1));
      p.plant = dist < 0.12 || left < PLANT;
      vx = (dx * k) / dt;
      vz = (dz * k) / dt;
    }
  }
  p.vx = vx;
  p.vz = vz;
  p.kz *= Math.exp(-9 * dt);
  p.x = clamp(p.x + vx * dt, -W - 1.3, W + 1.3);
  p.z = clamp(p.z + (vz + p.kz) * dt, 0.9, D + 1);
}
export function foe(g: Game, dt: number) {
  const r = g.r,
    b = g.b,
    f = b.f,
    R = rivalOf(g),
    mine = f && f.by === 0 ? f : null;
  r.t += r.st === 'down' ? -dt : dt;
  r.react -= dt;
  r.phase += dt * (g.state === 'rally' && !g.wind ? 1.5 : 0.8);
  r.trip = false;
  if (r.st === 'out') {
    r.vx = r.vz = 0;
    return;
  }
  // out of it: down he stays, for as long as the high one takes to come down and hers to go back
  if (r.out) r.t = Math.max(r.t, 0.9);
  if (r.st === 'down' && r.t <= 0 && b.hold?.who !== 1) {
    r.st = 'run';
    r.upAt = g.time;
  }
  if ((r.st === 'tangle' || r.st === 'dazzle') && r.react <= 0) r.st = 'run';
  if (r.st === 'dazed' && r.t > 0.5) r.st = 'run';
  if (r.st === 'topple' && r.t > R.down && !mine) {
    r.st = 'run';
    r.lean = 0;
  }
  let gx = 0,
    gz = -5.4,
    sp = R.speed * (1 - 0.035 * g.ease) * (1 - 0.45 * tired(g)),
    wait = false;
  if (mine) {
    gx = mine.x1;
    gz = mine.z1;
    if (has(g, 'dents') && mine.kind !== 'kick') gz -= 0.9;
    if (
      gated(g) &&
      !mine.trick &&
      !mine.high &&
      mine.kind !== 'smash' &&
      mine.kind !== 'kick' &&
      r.st !== 'down' &&
      r.react <= 0
    )
      sp = clamp(
        hyp(gx - r.x, gz - r.z) / Math.max(0.05, mine.T - mine.t - 0.06),
        sp,
        15,
      );
  } else if (g.state === 'rally' && b.hold?.who !== 1) {
    wait = true;
    if (has(g, 'flop') && r.wary > 0) gz = -3.7;
    if (has(g, 'guess')) {
      const [a, c] = g.xs.slice(-2);
      r.guess =
        g.xs.length < 1 || !shows(g) || (gated(g) && f && f.T < SEE)
          ? 0
          : g.xs.length > 1 && a && a === c
            ? (c as -1 | 1)
            : (-sgn(g.xs[g.xs.length - 1]) as -1 | 0 | 1);
      if (g.call === 2 && g.sign) r.guess = -g.sign.x as -1 | 0 | 1;
      gx = r.guess * (R.cheat ?? 3.3);
      sp = 5.2;
    }
    if (has(g, 'dents')) {
      gx = r.x * 0.8;
      gz = -6;
      sp = 1.6;
    }
    // the comets push her back. She does come up again, but never as far as she should
    if (has(g, 'hole')) {
      gz = Math.max(r.z, -6.2);
      if (g.call === 2 && g.sign) {
        gz = g.sign.z < 0 ? -3 : -6.3;
        sp = Math.max(sp, 6);
      }
    }
    if (has(g, 'spin') && r.lean) {
      gx = -r.lean * 0.5;
      sp = 7;
    }
    if (has(g, 'dark') && r.ghost) {
      gx = r.ghost * GHOST;
      sp = 6.5;
    }
    if (has(g, 'orbit') && r.sweep) {
      if (r.back && r.x * -r.sweep >= 2.5) {
        r.back = false;
        r.pace = clamp(
          Math.abs(r.goal - r.x) / Math.max(0.12, (f ? f.T - f.t : 0) - 0.3),
          1.2,
          14,
        );
      }
      if (f && f.T - f.t > PLANT - 0.04) r.stood = sgn(r.x);
      gx = r.sweep * (r.back ? -2.7 : 3.4);
      gz = -5.4 - 0.9 * Math.cos((r.x / 3.4) * 1.5);
      sp = r.back ? 11 : r.pace;
    }
  } else if (g.state === 'rally') {
    gx = r.x;
    gz = r.z;
  }
  const can = (r.st === 'run' || r.st === 'hit') && !(mine && r.react > 0),
    ex = gx - r.x,
    ez = gz - r.z,
    el = hyp(ex, ez);
  if (
    g.craters.some(
      (c) => c.side === 1 && c.t > 0.5 && hyp(r.x - c.x, r.z - c.z) < c.r * 0.8,
    )
  ) {
    r.trip = true;
    sp *= 0.85;
  }
  if (el && !wait) sp *= 1 - (1 - R.fwd) * (Math.abs(ez) / el);
  const mv = can ? Math.min(sp, el / dt) : 0;
  r.vx = el ? (ex / el) * mv : 0;
  r.vz = el ? (ez / el) * mv : 0;
  // what has come apart closes again, slowly: after a lost match more slowly, after two not at all
  if (has(g, 'gap') && !mine)
    r.split = Math.max(0, r.split - dt * (0.06 - 0.03 * g.show));
  r.x += r.vx * dt;
  r.z += r.vz * dt;
  if (b.hold?.who === 1)
    r.z = Math.max(
      -D - 1.6,
      r.z - (b.hold.crush ? 4.2 : b.hold.drive ? 7 : 0.8 + g.heat * 0.14) * dt,
    );
  r.puff +=
    ((mine && r.plan?.kind === 'puff' && r.st === 'run' ? 1 : 0) - r.puff) *
    (1 - Math.exp(-(mine ? 5 : 12) * dt));
}
export function comet(g: Game, inp: Input, dt: number) {
  const p = g.p,
    r = g.r,
    b = g.b;
  if (g.state === 'serve') {
    const v = g.side ? r : p,
      s = g.side ? -1 : 1,
      drop = Math.max(0, 1 - g.st / 0.45),
      up = v === p ? p.st === 'run' : r.st === 'run';
    b.x = v.x;
    b.z = v.z - s * 0.95;
    b.y = 1.75 + 13 * drop * drop + Math.sin(g.time * 3) * 0.08;
    if (g.side === 0 && p.serve && g.st > (intro(g) ? INTRO : 0.3) && up) {
      p.serve = false;
      g.state = 'rally';
      g.hits = 1;
      g.stats.hits++;
      const a = aim(g, inp),
        t = aimSpot(a),
        T = flightTime(1, ours(g)) * 1.02;
      heatUp(g, 1);
      b.y = 1.75;
      if (a.z > 0) t.z = -3.4;
      fly(g, 0, 'serve', t.x * 0.75, t.z, T, arc(T), { ax: a.x, az: a.z });
      ev(g, 'hit', { who: 0, q: 2, serve: true, hits: 1, a, kind: 'serve' });
      hush(g, inp);
      seen(g);
    } else if (
      g.side === 1 &&
      // not before she is on her feet again
      g.st > (g.loser === 0 && g.points.length ? 1.6 : 0.95) &&
      up &&
      p.st === 'run'
    ) {
      g.state = 'rally';
      g.hits = 1;
      heatUp(g, 1);
      b.y = 1.75;
      const x = (rnd(g) < 0.5 ? -1 : 1) * (0.9 + rnd(g) * 1.6),
        T = 1.5 * paceOf(g);
      fly(g, 1, 'serve', x, 4.4 + rnd(g) * 1.6, T, arc(T), {
        dark: has(g, 'dark'),
      });
      ev(g, 'hit', { who: 1, serve: true, hits: 1, kind: 'serve' });
    }
    return;
  }
  if (g.state === 'boom') {
    if (b.f && b.vis) {
      const f = b.f;
      f.t += dt;
      const u = Math.min(1, f.t / f.T);
      b.x = f.x0 + (f.x1 - f.x0) * u;
      b.z = f.z0 + (f.z1 - f.z0) * u;
      b.y = f.y0 + (f.y1 - f.y0) * u * u;
      if (u >= 1) {
        b.vis = false;
        b.f = null;
      }
    } else if (g.how === 'home' && b.vis) {
      b.y += (4 + g.st * 26) * dt;
      b.z -= g.st * 14 * dt;
      if (g.st > 2.2) b.vis = false;
    }
    if (g.st < endTime(g) + (g.how === 'home' ? 1.6 : 0)) return;
    if (g.last) {
      g.state = 'over';
      g.st = 0;
      const win = g.score[0] >= g.need,
        lost = PAYS.keep(g.who) + PAYS.solace(g.who),
        prize = win
          ? Math.max(
              g.due + PAYS.prize(g.who),
              Math.ceil(
                lost * 1.5 +
                  (PAYS.clean[g.who] - lost * 1.5) * (1 - g.score[1] / g.need),
              ) - g.won,
            )
          : PAYS.solace(g.who);
      g.won += prize;
      ev(g, 'over', { win, prize });
    } else serve(g, (1 - g.loser) as 0 | 1);
    return;
  }
  if (g.state !== 'rally') return;
  p.serve = false;
  if (b.hold) {
    const h = b.hold,
      v = h.who ? r : p,
      s = h.who ? 1 : -1;
    h.t += dt;
    if (h.crush && h.who === 1) {
      b.x += (v.x - b.x) * 0.35;
      b.z = v.z + 0.05;
      b.y += (2.45 * (1 - (0.36 * h.t) / h.d) + b.r * 0.9 - b.y) * 0.45;
    } else {
      const lift =
        h.sm && !h.who && h.high
          ? 2.6
          : h.how !== 'clean' || h.q === 0
            ? 0.7
            : h.who
              ? 0.8 + b.r * 0.25
              : 1.35;
      b.x += (v.x - b.x) * 0.35;
      b.z = v.z + s * (0.85 + b.r * 0.75);
      b.y += (lift - b.y) * 0.45;
    }
    if (h.t < h.d) return;
    if (h.who === 0) {
      if (h.crush) {
        p.z = Math.min(D + 1, p.z);
        point(g, 0, p.x, p.z, 'drag');
      } else playerLaunch(g, inp);
    } else if (h.crush)
      point(g, 1, clamp(r.x, -W, W), r.z, r.far > DRAG ? 'drag' : 'squash');
    else rivalLaunch(g);
    return;
  }
  const f = b.f;
  if (!f) return;
  f.t += dt;
  const u = Math.min(1, f.t / f.T);
  b.x = f.x0 + (f.x1 - f.bend - f.x0) * u + f.bend * bendAt(f);
  b.z = f.z0 + (f.z1 - f.z0) * u;
  b.y = f.y0 + (f.y1 - f.y0) * u + 4 * f.h * u * (1 - u);
  if (f.burst && f.by === 0 && b.z < 0.2) {
    point(g, 1, b.x, b.z, 'burst');
    return;
  }
  if (f.sink && b.z < 0.6) {
    point(g, 0, 0, 0, 'hole');
    return;
  }
  if (u < 1) return;
  if (f.by === 1) lands(g, f);
  else meets(g, f);
}
/** it comes down on our side */
export function lands(g: Game, f: Flight) {
  const p = g.p,
    d = hyp(p.x - f.x1, p.z - f.z1),
    low = p.st === 'dive' || p.st === 'lie',
    reach = reachOf(g) + (low ? 0.35 : 0),
    clean = !low || (!!g.kit.boots && !p.rash),
    // beside it, as anybody can see: that is a hit, if only a plain one
    seenTo = p.st === 'run' && d > reach && touches(g, f.x1 - p.x, f.z1 - p.z);
  if (f.out && d > reachOf(g)) {
    g.stats.left++;
    point(g, 1, f.x1, f.z1, 'out');
    return;
  }
  if (f.mate && !(d <= goldOf(g) && p.st === 'run')) {
    enzoHit(g, false);
    return;
  }
  if (d <= reach || seenTo) {
    p.whiff = false;
    if (seenTo) {
      const k = (d - RING) / d;
      p.x += (f.x1 - p.x) * k;
      p.z += (f.z1 - p.z) * k;
    }
    if (low && clean) ev(g, 'spring');
    // one she could have run to: said, so that nobody thinks the boots are broken
    else if (low && p.rash) ev(g, 'rash');
    // the first heavy one costs nothing, whether she has held it or not
    if (f.teach && !p.brace) f.kind = 'plain';
    playerHit(g, !clean ? 0 : d <= goldOf(g) && !low ? 2 : 1);
    return;
  }
  if (
    looks(f.x1 - p.x, f.z1 - p.z) <= reach + STRETCH &&
    (p.st === 'run' || p.st === 'stun')
  ) {
    p.dx = f.x1 - p.x;
    p.dz = f.z1 - p.z;
    p.x += p.dx * 0.7;
    p.z += p.dz * 0.7;
    p.smash = false;
    ev(g, 'dive', { how: 'stretch' });
    if (g.kit.boots) ev(g, 'spring');
    playerHit(g, g.kit.boots ? 1 : 0);
    return;
  }
  if (g.e.mode === 'saver' && g.e.saves > 0) {
    enzoHit(g, true);
    return;
  }
  if (lesson(g) || f.teach) {
    // it bounces on, slow and high, towards her: the rally is still hers
    b2(g, f);
    return;
  }
  point(
    g,
    0,
    f.x1,
    f.z1,
    f.burst ? 'burst' : low && d < 2.2 ? 'bury' : d < 2.3 ? 'fence' : 'pass',
  );
}
const b2 = (g: Game, f: Flight) => {
  const p = g.p,
    x = f.x1 + (p.x - f.x1) * 0.6,
    z = f.z1 + (p.z - f.z1) * 0.6;
  g.b.y = 0.5;
  fly(g, 1, 'bounce', clamp(x, -W + 1, W - 1), clamp(z, 3, D - 1.6), 1.6, 3.6);
  ev(g, 'again', { x: f.x1, z: f.z1 });
};
/** Beaten for place is not beaten yet: while it is cool enough to touch he throws himself at it and up it goes. Only a hot one,
 *  a golden one or a smash gets clean past. So a point is read first, and won after */
export const scramble = (g: Game, f: Flight, d: number) =>
  f.kind !== 'smash' &&
  d <
    7.4 -
      (f.drive ? 3.2 : 0) -
      3 * tired(g) -
      Math.max(0, g.heat - 7 - 1.5 * deep(g)) * 1.05 -
      (f.gold ? 0.8 : 0);
/** it comes down on his */
export function meets(g: Game, f: Flight) {
  const r = g.r,
    R = rivalOf(g),
    d = hyp(r.x - f.x1, r.z - f.z1),
    out = r.st === 'down' || r.st === 'topple',
    short = f.z1 > -3,
    flat = r.st === 'down' && has(g, 'flop') && g.flops > 0;
  const to = (k: number, dz = 0) => {
      r.x += (f.x1 - r.x) * k;
      r.z += (f.z1 + dz - r.z) * k;
    },
    lose = (how?: End) => {
      const saved = !out && scramble(g, f, d);
      // the furnace: used on his own habit, a hot one goes straight through him
      if (saved && g.kit.furnace && f.trick && g.heat >= FURNACE)
        ev(g, 'burn', { x: f.x1, z: f.z1 });
      else if (saved) {
        to(0.75);
        rivalTouch(g, 'lunge');
        return;
      }
      // flat on his belly he saves nothing
      if (g.guts > 0 && !flat && !r.spent && !(f.drive && f.trick)) {
        g.guts--;
        g.stats.guts++;
        to(0.92);
        ev(g, 'guts', { n: g.guts, sm: f.kind === 'smash' });
        rivalTouch(g, 'clean', true);
        g.heat = Math.max(2, g.heat - 2);
        r.plan = { kind: 'save', x: 0, z: 5, bend: 0 };
        return;
      }
      point(
        g,
        1,
        f.x1,
        f.z1,
        how ??
          (out && d < 2.6
            ? 'bury'
            : f.kind !== 'smash'
              ? 'pass'
              : f.az > 0
                ? 'skid'
                : g.heat < 6.5
                  ? 'pass'
                  : f.az < 0 || f.gold
                    ? 'fence'
                    : d < 5
                      ? 'drag'
                      : 'pass'),
      );
    };
  // a smash that comes back says what to do about it. Not one that he only seems to hold
  const back = (how: string, touch: 'clean' | 'lunge' = 'clean') => {
    rivalTouch(g, touch);
    if (f.kind === 'smash' && !g.b.hold?.crush) ev(g, 'why', { how });
  };
  // the big pan, and nothing in its way: a shield goes, or he does
  if (f.drive && !r.out) {
    if (g.guts > 0) {
      g.guts--;
      ev(g, 'crack', { n: g.guts, x: r.x, z: r.z });
    } else ev(g, 'thrown', { x: r.x, z: r.z });
    g.called = true;
  }
  if (r.out) {
    // on the floor since his own habit put him there. A smash wins, wherever it goes. A soft one gives him time to get up
    r.out = false;
    if (f.kind === 'smash' || f.kind === 'mate') {
      lose();
      return;
    }
    r.st = 'run';
    to(0.9);
    // the chance is gone. He has to be caught again
    g.open = 0;
    ev(g, 'why', { how: 'soft' });
    rivalTouch(g, 'clean', true);
    g.rest = true;
    return;
  }
  if (has(g, 'backhand')) {
    to(0.9);
    back('never');
    return;
  } // match point against Halley: nothing gets past her. It has to be the backhand
  if (f.kind === 'kick') {
    if (d <= 0.9 || scramble(g, f, d + 1.5)) {
      to(0.8);
      rivalTouch(g, 'flop');
      return;
    }
    lose('skid');
    return;
  }
  if (out) {
    if (r.st === 'topple' && scramble(g, f, d)) {
      to(0.7);
      rivalTouch(g, 'flop');
      r.lean = 0;
    } else lose();
    return;
  }
  if (has(g, 'gap') && Math.abs(f.x1) < 1.2) {
    const open = f.trick;
    r.split = 0;
    if (open) {
      ev(g, 'through');
      if (scramble(g, f, 3)) {
        rivalTouch(g, 'flop');
        return;
      }
      lose('pass');
      return;
    }
  }
  // Quarry's floor: one slab has worked loose. Hit it and it kicks
  const q = g.dents[0];
  if (
    q &&
    has(g, 'dents') &&
    f.kind !== 'smash' &&
    !f.high &&
    !read(g) &&
    same(q, f.x1, f.z1)
  ) {
    g.dents = [];
    const s = sgn(f.x1 - r.x) || (rnd(g) < 0.5 ? -1 : 1);
    g.b.x = f.x1;
    g.b.z = f.z1;
    g.b.y = 0.5;
    ev(g, 'kick', { x: q.x, z: q.z });
    r.react = 0.25;
    fly(
      g,
      0,
      'kick',
      clamp(f.x1 + s * 2.1, -W - 1, W + 1),
      f.z1 - 0.6,
      0.42,
      1.2,
      { trick: true, drive: f.drive },
    );
    return;
  }
  if (gated(g) && !f.trick && f.kind !== 'smash') {
    to(has(g, 'hole') ? 0.85 : 0.6);
    rivalTouch(g, 'clean');
    return;
  }
  const reach =
    R.reach +
    (f.high ? 0.5 : 0) +
    (f.kind === 'smash'
      ? R.save * (0.6 + 0.4 * deep(g)) * (1 - HELP.tired * caught(g)) - 0.15
      : 0) -
    (has(g, 'hole') && Math.abs(f.z1 - r.z) > 1.7 ? 0.25 : 0);
  // where it is taught it works every time he is not up at the net on purpose
  const sure = g.who === 0 && g.year < 2 && r.wary <= 0;
  if (
    has(g, 'flop') &&
    short &&
    (r.z < f.z1 - R.reach * 0.7 || (sure && r.z < f.z1 + 1.2))
  ) {
    if (d <= 4) {
      to(0.8, -0.9);
      rivalTouch(g, 'flop');
    } else lose();
    return;
  }
  if (gated(g) && f.trick) {
    lose();
    return;
  }
  // a smash away from where he stood is not for him to reach. One near him is
  if (f.kind === 'smash' && r.far >= AWAY_FROM) {
    lose();
    return;
  }
  if (d <= reach) {
    back('at');
    return;
  }
  if (d <= reach + R.lunge) {
    to(0.6);
    back('at', 'lunge');
    return;
  }
  lose();
}
