// The Road Has Teeth: somebody at the keys. The bots see the car as it was some ticks ago, change their mind at most ten times
// a second and never quite hit the line they mean to. The lazy ones each have one habit and no more.
import { TICK, abs, clamp, kAt, max, nodeAt, rng, sign, veinAt } from './teeth-road.js';
import type { Game, Input } from './teeth-game.js';

export type Kind = 'good' | 'casual' | 'slow' | 'arrows' | 'hold' | 'mash' | 'none';
interface Skill {
  late: number;
  wander: number;
  /** how often a slide is held too long or let go too soon */ slip: number;
  /** uses wakes, veins, plates, feints, landings, walls: how often, 0 to 1 */ wit: number;
  /** how far ahead a hole is noticed */ eye: number;
}
export const SKILL: Record<'good' | 'casual' | 'slow', Skill> = {
  good: { late: 12, wander: 1.0, slip: 0.03, wit: 1, eye: 190 },
  casual: { late: 15, wander: 2.0, slip: 0.2, wit: 0.6, eye: 140 },
  slow: { late: 21, wander: 3.0, slip: 0.35, wit: 0.3, eye: 110 },
};
/** Tests only: the tricks this driver never thinks of, to measure what each is worth. */
export type Trick = 'wake' | 'spring' | 'coins' | 'side' | 'feint' | 'vein' | 'wall' | 'plate';
export const SKIP = new Set<Trick>();
const SLIDE_HAND = 1.2;
const does = (t: Trick) => !SKIP.has(t);
interface Seen {
  d: number;
  psi: number;
  /** which way the car really goes, against where its nose points */ b: number;
  r: number;
  k: number;
  u: number;
  tier: number;
  over: number;
  drift: number;
  h: number;
}

export function bot(kind: Kind, seed = 1): (g: Game) => Input {
  const lazy = kind === 'arrows' || kind === 'hold' || kind === 'mash' || kind === 'none',
    S = SKILL[lazy ? 'casual' : (kind as 'good')],
    rand = rng(seed * 131 + kind.length * 17 + 3),
    q: Seen[] = [],
    did: number[] = [];
  let key = 0,
    rest = 0,
    wander = 0,
    sp = false,
    prev = false,
    spT = 0,
    seg = -1,
    use = true,
    sloppy = 0,
    side = 1,
    sideT = 0,
    bendSeen = -1,
    lateBy = 0,
    up = false;
  return (g) => {
    if (g.state !== 'play') {
      q.length = 0;
      did.length = 0;
      sp = false;
      key = 0;
      const press = g.state === 'ready' && g.stateT > 0.8 && !prev;
      prev = press;
      return { x: 0, press, held: press };
    }
    if (kind === 'none') return { x: 0, press: false, held: false };
    const { t } = g,
      v = max(30, g.vd);
    if (g.tick % 40 === 0) wander = (rand() - 0.5) * S.wander;
    if (((g.S / 300) | 0) !== seg) {
      seg = (g.S / 300) | 0;
      use = rand() < S.wit;
    } // does this driver think of it, this time?
    // ---- where to be: all this is in plain sight ahead
    const next = t.bends.find((e) => e[1] > g.S + 8),
      inT = next ? (next[0] - g.S) / v : 9,
      outT = next ? (next[1] - g.S) / v : 9;
    let to = wander;
    if (next && inT < 0.8) to += next[2] * (inT > 0 ? -1 : t.wall[(g.S / 4) | 0] && use && does('wall') && g.drift ? -4.6 : sp ? 2.9 : 1.7);
    else {
      const n = t.dots.find((e) => !e.hit && e.s > g.S + v * 0.35);
      if (n && n.s < g.S + v * 1.4) to = n.d + wander * 0.4;
    }
    // down in the dark, the coins: this driver follows them all the way round, or goes his own way
    if (t.wet[nodeAt(t, g.S)] && !lazy) {
      const n = t.dots.find((e) => !e.hit && e.s > g.S + v * 0.3);
      if (!use || !does('coins')) to = wander + (next && inT < 0.8 ? next[2] * 0.6 : 0);
      else if (n && n.s < g.S + v * 1.2) to = n.d + (sp ? sign(next?.[2] ?? 0) * 1.4 : 0) + wander * 0.3;
    }
    const ahead = g.rivals.filter((r) => !r.gone && r.gap > 0 && r.gap < 48).sort((a, b) => a.gap - b.gap)[0];
    sideT -= TICK;
    if (ahead && !lazy && inT > 0.4) {
      const heavy = ahead.k.weight < 0.6;
      if (use && does('wake') && g.tow < 0.92 && ahead.gap > 6 && !ahead.k.weave && sideT <= 0) to = ahead.d + wander * 0.3;
      else if (heavy) {
        if (sideT <= 0) {
          side = g.d > 0 ? 1 : -1;
          sideT = 1.1;
          if (use && does('feint')) side = -side;
        }
        to = use && does('feint') && sideT < 0.55 ? -side * 3.4 : side * 3.4;
      } else if (g.boost > 0.2 && ahead.gap < 22) to = ahead.d;
      else if (ahead.gap < 16) {
        to = ahead.d + (ahead.d > 0 ? -2.9 : 2.9);
        sideT = 0.5;
      }
    } else if (ahead && ahead.gap < 14) to = ahead.d + (ahead.d > 0 ? -2.7 : 2.7);
    const vein = veinAt(g.b, g.S + v * 0.3);
    if (vein === vein && does('vein') && (use || kind === 'casual')) to = vein + wander * 0.4;
    for (const p of t.plates) if (p.s0 > g.S && p.s0 < g.S + 170) to = (use && does('plate') ? p.side : -p.side) * 2.6 + wander * 0.3;
    const h = t.holes.find((q) => q.s1 > g.S);
    if (h && h.s0 < g.S + S.eye) to = -h.side * 2.7 + wander * 0.35;
    // a crest: into the middle, for the rings
    const crest = lazy ? undefined : t.crests.find((e) => e > g.S - 4);
    if (crest && crest < g.S + v * 1.6 && !g.drift) to = wander * 0.5;
    // ---- the hand, late
    q.push({
      d: g.d,
      psi: g.psi,
      b: Math.atan2(g.c.v, max(8, g.c.u)),
      r: g.c.r,
      k: kAt(t, g.S + v * 0.25),
      u: g.c.u,
      tier: g.tier,
      over: g.over,
      drift: g.drift,
      h: g.h,
    });
    if (q.length <= S.late) return { x: 0, press: false, held: false };
    const s = q.shift()!;
    // like anybody, it knows what its own fingers have done since the picture it is looking at
    const bend = s.k * 1.62 * s.u;
    let r = s.r - bend,
      psi = s.psi,
      d = s.d;
    for (const k of did) {
      if (!sp) r += (k * 0.95 - r) * TICK * (k ? 4 : 5);
      psi += r * TICK;
      d += s.u * psi * TICK;
    }
    if (did.push(key) > S.late) did.shift();
    const want = clamp((to - d) * 0.11, -0.24, 0.24),
      // in a slide the nose points far into the bend while the car goes round it: watch the car, not the nose
      err = sp ? (want - psi - s.b) * SLIDE_HAND - r * 0.12 : want - psi - r * 0.2 + bend * 0.12;
    if (--rest <= 0) {
      const k = abs(err) > (sp ? 0.13 : key ? 0.05 : 0.1) ? sign(err) : 0;
      if (k !== key) {
        key = k;
        rest = 6;
      }
    }
    // ---- Space
    let dir = next ? next[2] : 0;
    spT += TICK;
    const id = next ? next[0] : -1;
    if (id !== bendSeen) {
      bendSeen = id;
      sloppy = rand() < S.slip ? (rand() < 0.5 ? 0.45 : -0.6) : 0;
      lateBy = (rand() * S.late) / 60 / 2;
    }
    if (kind === 'arrows') sp = false;
    else if (kind === 'hold') {
      sp = g.time > 1.2 && g.spin <= 0;
    } else if (kind === 'mash') sp = (g.time * 2.2) % 1 < 0.6;
    else if (!sp && crest && crest - g.S < v * 0.4 && g.h < 0.3) {
      // Space on the glowing lip; this hand is up to a sixth of a second off
      if (use && does('spring') && spT > 0.2 && crest - g.S < v * (0.28 + (sloppy ? 0.25 : lateBy * 0.5))) {
        sp = true;
        spT = 0;
        up = true;
      }
    } else if (up) {
      // let go in the air, unless it means to land sideways
      const hold = use && does('side') && inT < 1.5;
      if (spT > 0.25 && !hold) {
        sp = false;
        spT = 0;
        up = false;
      } else if (g.drift && g.h < 0.2) up = false;
      else if (spT > 2) up = false;
    } else if (!sp) {
      if (
        spT > 0.2 &&
        (does('side') || s.h < 0.3) &&
        ((inT < 0.28 - lateBy && outT > 0.95) || (use && does('side') && s.h > 1.5 && inT < 1.5))
      ) {
        sp = true;
        spT = 0;
      }
    } else {
      const full = s.tier > 2 && s.over > max(0, 0.02 + sloppy) && !(g.walled && use && does('wall') && outT > 0.3),
        slack = sloppy < 0 && spT > 1;
      if (full || outT < 0.2 || slack || spT > 4) {
        sp = false;
        spT = 0;
      }
    }
    const press = sp && !prev;
    prev = sp;
    if (kind === 'hold' || kind === 'mash') dir = 0;
    return { x: sp && spT < 0.23 ? dir || key : key, press, held: sp };
  };
}
