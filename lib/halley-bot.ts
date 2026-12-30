// Halley's Backhand: players made of code, for the tests. They act on what is drawn, some time after it was drawn: the ring
// where it shows, a shadow where there is no ring, a lean, a swell. They never read where the comet will really come down.
import {
  braceOf,
  NONE,
  PLANT,
  W,
  landing,
  reachOf,
  seemsAt,
  shows,
  weakAim,
  type Aim,
  type Game,
  type Input,
} from './halley-game.js';

export interface Skill {
  /** seconds behind the picture */ lag: number;
  /** how far off the middle they stop */ err: number;
  slack: number;
  /** share of shots played at his habit, of the rest away from him, and of the rest short */ read: number;
  away: number;
  short: number;
  /** share of low ones driven, with the pan */ drive?: number;
  /** share of points in which the heron is made to call when he hides his habit */ call?: number;
  /** share of high balls smashed, of low ones smashed by mistake, of far ones dived for, of heavy ones braced in time, of wild ones left alone */ smash: number;
  slip: number;
  dive: number;
  brace: number;
  leave: number;
  fix?: Aim;
  mash?: boolean;
  /** always at where he seems to be */ at?: boolean;
  /** seconds before this player notices where Dora herself has got to: runs on with the arrow still down, and goes over to
   *  aiming late, but then at once, as the hint says */ late?: number;
}
export const SKILLS: Record<string, Skill> = {
  slow: {
    lag: 0.35,
    err: 0.5,
    slack: 0.34,
    read: 0.25,
    away: 0.4,
    short: 0.2,
    drive: 0.3,
    call: 0.4,
    smash: 0.6,
    slip: 0.05,
    dive: 0.4,
    brace: 0.4,
    leave: 0.4,
  },
  casual: {
    lag: 0.25,
    err: 0.42,
    slack: 0.3,
    read: 0.5,
    away: 0.5,
    short: 0.15,
    drive: 0.6,
    call: 0.7,
    smash: 0.8,
    slip: 0.04,
    dive: 0.6,
    brace: 0.6,
    leave: 0.6,
  },
  good: {
    lag: 0.2,
    err: 0.26,
    slack: 0.2,
    read: 0.9,
    away: 0.9,
    short: 0.1,
    drive: 0.9,
    call: 1,
    smash: 0.96,
    slip: 0,
    dive: 0.9,
    brace: 0.9,
    leave: 0.9,
  },
};
/** Somebody at home on a sofa: knows what to do, but sees Dora a little late too. The ones above never do, so what they win says
 *  less about people */
SKILLS.person = {
  ...SKILLS.casual,
  lag: 0.35,
  err: 0.45,
  slack: 0.34,
  read: 0.4,
  late: 0.22,
};
/** a first-timer: sees late, holds on to the arrow, does what the hints say about half the time */
export const LATE: Skill = {
  lag: 0.5,
  err: 0.5,
  slack: 0.4,
  read: 0.3,
  away: 0.5,
  short: 0.25,
  smash: 0.6,
  slip: 0.1,
  dive: 0.2,
  brace: 0.3,
  leave: 0.2,
  late: 0.42,
};
const base: Skill = {
  lag: 0.25,
  err: 0.42,
  slack: 0.3,
  read: 0,
  away: 0,
  short: 0,
  smash: 0,
  slip: 0,
  dive: 0,
  brace: 0,
  leave: 0,
};
/** one habit and nothing else: these must not get anybody through the road */
export const LAZY: Record<string, Skill | null> = {
  still: null,
  middle: base,
  left: { ...base, fix: { x: -1, z: 0 } },
  right: { ...base, fix: { x: 1, z: 0 } },
  short: { ...base, fix: { x: 0, z: 1 } },
  deep: { ...base, fix: { x: 0, z: -1 } },
  mash: { ...base, mash: true },
  mashleft: { ...base, mash: true, fix: { x: -1, z: 0 } },
};
/** always away from him, and always smashing the high one: two habits, no reading */
export const AWAY: Skill = {
  ...base,
  away: 1,
  smash: 1,
  dive: 0.6,
  brace: 0.6,
};

/** the other way round: always at him */
export const AT: Skill = { ...AWAY, at: true };

export function bot(seed: number, P: Skill | null) {
  let s = (seed * 7919 + 17) >>> 0;
  const rnd = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  let id = -1,
    ox = 0,
    oz = 0,
    pick: Aim = { x: 0, z: 0 },
    wait = 0,
    press = 9,
    dive = false,
    brace = 0,
    far = 9e9,
    leave = false,
    chosen = false,
    knew = false,
    cry = -1,
    calls = 0,
    had: number | null = null;
  const seen: { t: number; x: number; z: number }[] = [],
    self: { t: number; x: number; z: number }[] = [];
  return (g: Game): Input => {
    const o = { ...NONE },
      f = g.b.f,
      p = g.p;
    if (g.state === 'serve' && g.side === 0) {
      wait += 1 / 60;
      if (wait > 0.6) {
        wait = 0;
        o.hit = true;
        if (P?.fix) {
          o.l = P.fix.x < 0;
          o.r = P.fix.x > 0;
        }
      }
      return o;
    }
    wait = 0;
    if (!P) return o;
    // where she is, as this player sees it
    self.push({ t: g.time, x: p.x, z: p.z });
    while (self.length > 1 && self[1].t <= g.time - (P.late ?? 0) / 2)
      self.shift();
    const me = P.late ? self[0] : p;
    const arrows = () => {
      if (pick.x < 0) o.l = true;
      if (pick.x > 0) o.r = true;
      if (pick.z < 0) o.u = true;
      if (pick.z > 0) o.d = true;
    };
    if (g.b.hold?.who === 0) {
      // a hot one stays on the bat for a while: time to aim for those who were still running
      if (!chosen && g.b.hold.t >= (P.late ?? 0) / 2) {
        chosen = true;
        pick = choose(g);
      }
      arrows();
      return o;
    }
    if (f?.by === 0 && f.at !== cry) {
      cry = f.at;
      if (g.kit.eye && !shows(g) && rnd() < (P.call ?? 0) * 0.5) calls = 0.25;
    }
    if (calls > 0 && (calls -= 1 / 60) <= 0) o.hit = f?.by === 0;
    let tx = 0,
      tz = 5.4;
    if (f?.by === 1 && g.state === 'rally') {
      if (f.at !== id) {
        id = f.at;
        seen.length = 0;
        chosen = false;
        const a = rnd() * 6.283,
          e = P.err * Math.sqrt(rnd()) * 1.6 * (f.dark ? 1.5 : 1);
        ox = Math.cos(a) * e;
        oz = Math.sin(a) * e;
        press =
          rnd() < (f.high ? P.smash : P.slip) ? f.T * (0.45 + 0.3 * rnd()) : 9;
        dive = rnd() < P.dive;
        far = 9e9;
        brace =
          rnd() < P.brace
            ? 0.04 + rnd() * (braceOf(g) - 0.12)
            : rnd() < 0.5
              ? braceOf(g) + 0.1
              : 0;
        leave = rnd() < P.leave;
      }
      // what the picture shows this tick, kept until this player has taken it in
      const q = landing(f),
        shown = !f.dark || f.T - f.t < 0.35;
      if (shown) seen.push({ t: g.time, x: q.x, z: q.z });
      else if (f.t > 0.12) {
        const u = f.t / f.T,
          k = 1 / Math.max(u, 0.12) - 1;
        seen.push({
          t: g.time,
          x: g.b.x + (g.b.x - f.x0) * k * 0.9,
          z: g.b.z + (g.b.z - f.z0) * k * 0.9,
        });
      }
      while (seen.length > 1 && seen[1].t <= g.time - P.lag) seen.shift();
      const v = seen[0]?.t <= g.time - P.lag ? seen[0] : null,
        left = f.T - f.t,
        d = v ? Math.hypot(v.x - me.x, v.z - me.z) : 9;
      if (P.mash) {
        if (g.tick % 9 === 0) o.hit = true;
      }
      if (f.t > press) {
        press = 9;
        o.hit = true;
      }
      if (v) {
        tx = v.x + ox;
        tz = v.z + oz;
        if (f.mate) {
          tx = clampx(v.x) * 0.5;
          tz = 5;
        } else if (Math.abs(v.x) > W + 0.25 && leave) {
          tx = p.x;
          tz = p.z;
          if (d < reachOf(g) + 0.4) tx = p.x - Math.sign(v.x);
        }
      } else {
        tx = me.x;
        tz = me.z;
      }
      if (
        // the ring has turned into the other one, and the word is there: read, and pressed
        dive &&
        f.far &&
        !f.mate &&
        !p.go &&
        g.real - (far = Math.min(far, g.real)) > P.lag + 0.12
      ) {
        dive = false;
        o.hit = true;
      }
      if (
        v &&
        brace &&
        (f.kind === 'heavy' || f.kind === 'backhand') &&
        left < brace
      ) {
        brace = 0;
        o.hit = true;
      }
      if (p.set) had ??= g.time;
      else had = null;
      // hands off the arrows once she has it, until it is time to aim; a first-timer notices late, and holds on
      const mine = had !== null && g.time - had >= (P.late ?? 0);
      if (mine && !P.late && left >= PLANT - 0.03) return o;
      if (mine && (P.late || d < reachOf(g) + 0.3)) {
        if (!chosen) {
          chosen = true;
          pick = choose(g);
          // the mark is off the middle and that is not where it should be: Up puts it back
          if (
            !pick.x &&
            !pick.z &&
            (p.aim?.x ||
              p.aim?.z ||
              o.l ||
              o.r ||
              (P.late && g.was.l !== g.was.r))
          )
            pick = { x: 0, z: -1 };
          if (
            g.kit.pan &&
            !g.drove &&
            knew &&
            !f.high &&
            (f.kind === 'plain' ||
              f.kind === 'puff' ||
              f.kind === 'serve' ||
              f.kind === 'counter') &&
            rnd() < (P.drive ?? 0)
          )
            o.hit = true;
        }
        arrows();
        return o;
      }
    }
    const dx = tx - me.x,
      dz = tz - me.z;
    if (Math.abs(dx) > P.slack) o[dx > 0 ? 'r' : 'l'] = true;
    if (Math.abs(dz) > P.slack) o[dz > 0 ? 'd' : 'u'] = true;
    return o;
  };
  function choose(g: Game): Aim {
    knew = false;
    if (P!.fix) return P!.fix;
    if (P!.at && !(g.p.smash && g.b.f?.high)) {
      const x = seemsAt(g);
      return { x: (Math.abs(x) < 0.6 ? 0 : Math.sign(x)) as Aim['x'], z: 0 };
    }
    if (g.p.smash && g.b.f?.high && P!.read)
      return {
        x: (-Math.sign(seemsAt(g)) || 1) as Aim['x'],
        z: (Math.floor(rnd() * 3) - 1) as Aim['z'],
      };
    const away: Aim = {
      x: (-Math.sign(seemsAt(g)) || (rnd() < 0.5 ? -1 : 1)) as Aim['x'],
      z: 0,
    };
    // a habit that shows sooner and larger, with its mark on the floor, is read more often. How much more is a guess
    if (rnd() < P!.read + (1 - P!.read) * 0.2 * g.show * (P!.read ? 1 : 0))
      return ((knew = shows(g)), weakAim(g));
    if (rnd() < P!.away) return away;
    if (rnd() < P!.short) return { x: 0, z: 1 };
    return { x: P!.read ? ((Math.floor(rnd() * 3) - 1) as Aim['x']) : 0, z: 0 };
  }
}
const clampx = (x: number) => Math.max(-W, Math.min(W, x));
