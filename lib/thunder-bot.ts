// Lend Me Your Thunder: players made of code. They act on what was on the screen a while ago, and see only what is drawn.
import { FIRST, clamp, dist, edge, gripOf, poolAt, roomOf, swell, zOf, type Game, type Input } from './thunder-state.js';
import { placeOf } from './thunder-foes.js';
import { promised, comesHome, touches } from './thunder-path.js';
import { mothy, slid, tips } from './thunder-shape-it.js';
import { BOIL, LANTERNS, RAILX, SKY, backUp } from './thunder-boat.js';
import { rng } from './thunder-state.js';

export type Kind = 'first' | 'good' | 'casual' | 'slow' | 'still' | 'mash' | 'walkmash' | 'near';
const LAG: Record<Kind, number> = { first: 15, good: 12, casual: 15, slow: 21, still: 15, mash: 0, walkmash: 0, near: 15 };
interface Seen {
  n: number;
  hit: boolean;
  lit: number;
  danger: { x: number; z: number; r: number } | null;
  gift: boolean;
  wet: boolean;
  cut: { x: number; z: number } | null;
  stuck: number;
  held: number;
}
export function bot(kind: Kind, seed = 1) {
  const R = rng(seed * 31 + 7),
    past: Seen[] = [],
    lazy = kind === 'still' || kind === 'mash' || kind === 'walkmash' || kind === 'near',
    sloppy = kind === 'slow' ? 1 : kind === 'casual' || kind === 'first' ? 0.45 : 0.1;
  let holding = false,
    wait = 0.5 + R() * 0.4,
    think = 0,
    mv: Input = {},
    want = { x: 0, z: 0 },
    /** what she wants the bolt to reach */ goal = { x: 0, z: 0 },
    aim = 0,
    seenN = 0,
    seenT = 0,
    dashT = 0,
    extra = 0,
    place = 0,
    /** the line it has looked at, and where it wants to begin */ key = '',
    end = 0,
    greedy = false,
    /** how far off it is about the right moment */ early = 0;
  /** with the rod up the eyes are on the end of the chain: some marks are seen late, and some too late */
  /** which way it runs with the light, and for how long yet */
  let way = 0,
    keep = 0;
  const round = R() < 0.5 ? 1 : -1;
  const late = new WeakMap<object, number>(),
    /** marks that are misjudged: she runs through, and thinks it will do */ rash = new WeakSet<object>(),
    haste = kind === 'slow' ? 0.45 : kind === 'good' ? 0.06 : 0.3,
    blind = kind === 'slow' ? 0.4 : kind === 'casual' || kind === 'first' ? 0.32 : kind === 'good' ? 0.15 : 0;
  /** does she think of the dash this time? */
  const nerve = new WeakMap<object, boolean>(),
    bold = (m: object) => {
      if (!nerve.has(m)) nerve.set(m, R() < (kind === 'good' ? 0.8 : kind === 'casual' ? 0.4 : kind === 'first' ? 0.25 : kind === 'slow' ? 0.12 : 0));
      return nerve.get(m)!;
    };
  return (g: Game): Input => {
    const p = g.p,
      dt = 1 / 60;
    let danger: Seen['danger'] = null;
    for (const m of g.marks) {
      // on the boat a bolt out of the sky does no harm
      if (g.sail && m.kind === 'bolt') continue;
      if (!late.has(m) && R() < haste) rash.add(m);
      if (!late.has(m)) late.set(m, holding && R() < blind ? 0.5 + R() * 0.8 : 0.05);
      if (Math.hypot(m.x - p.x, m.z - p.z) < m.r + 0.9 && m.t > late.get(m)!) danger = m;
    }
    const gift = !!danger && !g.sail && g.marks.some((m) => m.kind === 'bolt' && Math.hypot(m.x - p.x, m.z - p.z) < m.r),
      last = g.path.lit ? g.path.links[g.path.lit - 1].e : null;
    past.push({ n: promised(g), hit: !!g.hit, lit: p.lit, danger, gift, wet: p.wet, cut: last?.kind === 'dud' ? { x: last.x, z: last.z } : null, stuck: 0, held: p.held });
    const s = past.length > LAG[kind] ? past.shift()! : past[0];
    wait -= dt;
    think -= dt;
    dashT -= dt;
    place -= dt;
    const out: Input = { held: holding };
    if (g.state !== 'play') {
      holding = false;
      return {};
    }
    const crossing = !g.fight && !g.sail && g.masts[g.room].lit,
      G = g.goal;
    // ---------------------------------------------------------------- the lazy ones
    if (kind === 'mash' || kind === 'walkmash' || kind === 'still' || kind === 'near') {
      if (crossing) return over(g, out);
      if (kind === 'walkmash' || kind === 'near') {
        const spots = G?.spots.filter((q) => q.live) ?? [],
          c = kind === 'near' && spots.length ? spots.reduce((a, q) => (dist(q, p) < dist(a, p) ? q : a)) : null;
        if (c) walk(g, c.x + 1, c.z + 2.5, out);
        else if (kind === 'walkmash' && place <= 0) {
          place = 0.6 + R();
          mv = { l: R() < 0.35, r: R() < 0.35, u: R() < 0.35, d: R() < 0.35 };
        }
        if (kind === 'walkmash') Object.assign(out, mv);
      }
      if (kind === 'mash' || kind === 'walkmash') {
        if (wait <= 0) {
          wait = 0.16;
          holding = !holding;
          out.press = holding;
        }
        out.held = holding;
        return out;
      }
      if (!holding && wait <= 0) {
        holding = out.press = true;
        extra = 0;
      } else if (holding) {
        if (!p.hold && s.lit) (holding = false), (wait = 0.3);
        else if (s.hit) {
          if ((extra += dt) > 0.15) (holding = false), (wait = 0.25);
        } else if (p.held > gripOf(g) * 0.8) (holding = false), (wait = 0.25);
      }
      out.held = holding;
      return out;
    }
    // ---------------------------------------------------------------- the ones who play
    const seen = g.marks.filter((m) => m.kind !== 'gaze' && !(g.sail && m.kind === 'bolt') && !rash.has(m) && m.t > late.get(m)!),
      clear = (x: number, z: number) => edge(g, g.room, x, z, 1.2) < 1 && !g.holes.some((h) => Math.hypot(h.x - x, h.z - z) < h.r + 0.9) && !seen.some((m) => Math.hypot(m.x - x, m.z - z) < m.r + 0.7);
    // ---- on the boat, between two crowds: she sees that something is up a moment later, and then does what it says
    const A = g.sail?.ask;
    if (A && A.t > 0.5 + sloppy * 0.9 && !(G && p.lit)) {
      if (A.kind === 'save') {
        if (A.z > -24 + sloppy * 10) {
          holding = out.held = false;
          return walk(g, A.side * RAILX, clamp(A.z, -3.6, 3.6), out, 0.8 + sloppy);
        }
      } else if (A.kind === 'lamps') {
        const q = LANTERNS.map(([x, z], i) => ({ x, z, i })).filter((l) => !A.lit[l.i]).sort((a, b) => dist(a, p) - dist(b, p))[0];
        if (!holding && wait <= 0) holding = out.press = true;
        else if (!p.hold && s.lit) ((holding = false), (wait = 0.4 + R() * 0.4));
        out.held = holding;
        return q ? walk(g, q.x, q.z, out, 0.5) : out;
      } else if (s.danger || g.marks.some((m) => m.kind === 'gaze' && dist(m, p) < 4.2 - sloppy)) {
        // away from its look, round the deck
        const m = g.marks.find((q) => q.kind === 'gaze');
        holding = out.held = false;
        if (m) {
          const a = Math.atan2(p.z - m.z, p.x - m.x),
            far = [-1.2, -0.6, 0, 0.6, 1.2].map((k) => ({ x: p.x + Math.cos(a + k) * 3, z: p.z + Math.sin(a + k) * 3 })).filter((q) => edge(g, 0, q.x, q.z, 1) < 1)[0] ?? { x: -m.x * 0.6, z: -Math.sign(m.z || 1) * 3.4 };
          return walk(g, far.x, far.z, out, 0.3);
        }
      }
    }
    if (!crossing && G && mothy(g)) {
      // she draws the line herself: round by where they stand, and past the goal
      if (!holding) {
        if (s.danger) walk(g, roomOf(g).x, zOf(g.room), out, 0.5);
        else if (wait <= 0 && !g.throws.length) {
          holding = out.press = true;
          greedy = R() < (kind === 'good' ? 0.8 : kind === 'casual' ? 0.45 : kind === 'slow' ? 0.15 : 0);
          keep = 0;
        }
        out.held = holding;
        return out;
      }
      if (!p.hold && s.lit) {
        holding = out.held = false;
        wait = 0.3 + R() * 0.3;
        return out;
      }
      const spots = G.spots.filter((q) => q.live && !g.path.links.some((l) => touches(g, l.e, q))),
        want2 = greedy ? G.steps.at(-1)! : G.need;
      if (s.hit && (s.n >= want2 || s.held > gripOf(g) - 1.4 || (s.danger && kind !== 'slow'))) {
        holding = out.held = false;
        wait = 0.35 + R() * 0.3;
        return out;
      }
      if ((keep -= dt) <= 0) {
        keep = 0.22 + R() * 0.2 * (1 + sloppy);
        const c = spots.length ? spots.reduce((a, q) => (dist(q, p) < dist(a, p) ? q : a)) : null,
          far = c ? dist(c, p) : 0,
          // time to go there, with those one picks up on the way
          home = c && (s.n + far / 2.6 >= want2 - 1 || (kind !== 'slow' && s.held > gripOf(g) - far / 7 - 1.6 && s.n + far / 3 >= G.need - 2));
        let bw = -1e9;
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI) / 4,
            x = Math.cos(a),
            z = Math.sin(a);
          let w = (R() - 0.5) * 2.4 * sloppy + 0.6 * Math.cos(a - way);
          // not straight back over the line she has just drawn
          if (Math.cos(a - way) < -0.9) w -= 3;
          for (const f of [1.5, 3.5, 5.5]) {
            if (!clear(p.x + x * f, p.z + z * f)) w -= 9 / f;
            else if (!home) w += g.foes.filter((e) => e.kind !== 'dud' && !e.lure && e.st === 'walk' && Math.hypot(e.x - p.x - x * f, e.z - p.z - z * f) < 3.4).length * 0.5;
          }
          // on the boat: round along the rail, that is where they line up
          if (g.sail) w += (edge(g, 0, p.x + x * 2, p.z + z * 2) > 0.55 ? 1 : 0) + 2.2 * ((x * -p.z * 1.3 + z * p.x) / (Math.hypot(p.x, p.z * 1.3) || 1)) * (round || 1);
          if (home && c) w += 4 * ((x * (c.x - p.x) + z * (c.z - p.z)) / (far || 1));
          if (w > bw) ((bw = w), (way = a));
        }
      }
      walk(g, p.x + Math.cos(way) * 5, p.z + Math.sin(way) * 5, out, 0.2);
      if (s.danger && dashT <= 0 && bold(s.danger)) (out.dash = true), (dashT = 0.8);
      return out;
    }
    if (!crossing && G && tips(g)) {
      // she stands where she wants them; when they are there she raises the rod, runs to the end of the row and takes all of it
      const f = g.form,
        row = g.foes.filter((e) => e.slot >= 0 && e.kind !== 'dud' && e.st === 'walk'),
        there = slid(g) > 0.8 && row.length > f.n * 0.8 && row.filter((e) => dist(e, placeOf(g, e.slot)) < 2.4).length > row.length * 0.65,
        cx = G.spots.reduce((a, q) => a + q.x, 0) / G.spots.length,
        cz = G.spots.reduce((a, q) => a + q.z, 0) / G.spots.length,
        o = roomOf(g),
        // by the goal, but in from the edge
        gx = o.x + (cx - o.x) * 0.86,
        gz = zOf(g.room) + (cz - zOf(g.room)) * 0.86,
        ends = [0, f.n - 1].map((r) => placeOf(g, Math.max(0, g.tip.rank.indexOf(r)))),
        at = ends[end % 2];
      if (!holding) {
        if (s.danger || !clear(p.x, p.z)) {
          let bw = 1e9,
            to = { x: o.x, z: zOf(g.room) };
          for (let k = 0; k < 8; k++)
            for (const d of [1.5, 3, 4.5]) {
              const x = p.x + Math.cos((k * Math.PI) / 4) * d,
                z = p.z + Math.sin((k * Math.PI) / 4) * d;
              if (clear(x, z) && d + R() * sloppy < bw) ((bw = d), (to = { x, z }));
            }
          walk(g, to.x, to.z, out, 0.3);
        } else if (dist(p, { x: gx, z: gz }) > (slid(g) < 0.85 ? 1 : 2 + sloppy)) walk(g, gx, gz, out, 0.8);
        else if (there && wait <= 0 && !g.throws.length) {
          holding = out.press = true;
          end = dist(ends[0], p) < dist(ends[1], p) ? 0 : 1;
          // now and then she does not look for the end
          aim = R() < sloppy * 0.3 ? 9 : 0;
          greedy = R() < (kind === 'good' ? 0.8 : kind === 'casual' ? 0.45 : kind === 'slow' ? 0.15 : 0);
          seenN = seenT = extra = 0;
        }
        out.held = holding;
        return out;
      }
      if (!p.hold && s.lit) (holding = false), (wait = 0.4);
      else if (s.lit) {
        if (s.n > seenN) (seenN = s.n), (seenT = 0);
        seenT += dt;
        const on = placeOf(g, Math.max(0, g.tip.rank.indexOf(end % 2 ? f.n - 4 : 3)));
        if (s.danger) {
          walk(g, o.x + (p.x - o.x) * 0.5, zOf(g.room) + (p.z - zOf(g.room)) * 0.5, out, 0.3);
          if (dashT <= 0 && bold(s.danger)) (out.dash = true), (dashT = 0.8);
        }
        else if (aim < 1) {
          const d = dist(at, on) || 1;
          walk(g, at.x + ((at.x - on.x) / d) * 1.6, at.z + ((at.z - on.z) / d) * 1.6, out, 1.2);
          if (dist(p, at) < 2.6) aim = 1;
        } else if (aim < 1.12) ((aim += dt), walk(g, on.x, on.z, out, 0.4), (seenT = 0));
        if (s.hit) extra += dt;
        const done2 = s.hit && extra > 0.1 && (!greedy || s.n >= G.steps.at(-1)! || (seenT > 0.5 && aim > 1) || s.held > gripOf(g) - 0.9 || s.danger);
        if (done2 || (aim > 1.1 && seenT > 1.1) || s.held > gripOf(g) - 0.3) (holding = false), (wait = 0.4 + R() * 0.3);
      }
      out.held = holding;
      return out;
    }
    const live = g.foes.filter((e) => e.kind === 'murk' && e.st !== 'struck' && e.st !== 'dead');
    if (think <= 0) {
      think = 0.1 + R() * 0.12 * (1 + sloppy);
      if (crossing) {
        const q = ahead(g);
        want = q ?? { x: crossX(g), z: p.z - 6 };
        if (q) think = 0;
      }
      else if (!G) want = { x: roomOf(g).x, z: zOf(g.room) + 4 };
      else if (place <= 0 || !holding) {
        place = 0.7;
        const f = g.form,
          now = `${g.room}.${g.beat}.${g.stats.throws}`;
        if (key !== now) {
          key = now;
          // a line has two ends. Whoever is good sees them at once, whoever is slow stands anywhere every other time
          const A = placeOf(g, 0),
            Z = placeOf(g, f.n - 1);
          end = R() < sloppy * 0.45 ? Math.floor(R() * f.n) : dist(A, p) < dist(Z, p) ? 0 : f.n - 1;
          // on the boat: with the swell, not against it; and in the drowned town from the far end
          if (g.sail?.sea === 'swell' && R() > sloppy * 0.6) end = A.x * g.sail.dir < Z.x * g.sail.dir ? 0 : f.n - 1;
          if (g.sail?.sea === 'town' && R() > sloppy * 0.6) end = 0;
          early = (R() - 0.5) * 4 * sloppy;
        }
        const at = placeOf(g, end),
          i2 = end + (end > f.n / 2 ? -3 : 3),
          on = placeOf(g, clamp(i2, 0, Math.max(0, f.n - 1))),
          d = dist(at, on) || 1;
        goal = on;
        want = { x: at.x + ((at.x - on.x) / d) * 2.6 + (R() - 0.5) * 3 * sloppy, z: at.z + ((at.z - on.z) / d) * 2.6 + (R() - 0.5) * 3 * sloppy };
        for (const q of g.pools) {
          const e = Math.hypot(want.x - q.x, want.z - q.z);
          if (e < q.r + 1.5) {
            const k = (q.r + 2) / (e || 1);
            want = { x: q.x + (want.x - q.x) * k, z: q.z + (want.z - q.z) * k };
          }
        }
        const k = edge(g, g.room, want.x, want.z, 1.5);
        if (k > 1) (want.x = roomOf(g).x + (want.x - roomOf(g).x) / k), (want.z = zOf(g.room) + (want.z - zOf(g.room)) / k);
      }
      mv = {};
      if (!holding || crossing) walk(g, want.x, want.z, mv, g.glass ? 0.3 : 1.3);
      // a hand that is not quite sure
      if (R() < 0.05 * sloppy) mv = {};
      if (s.danger && !(s.gift && holding)) {
        // out of it by the shortest way that does not lead into the next one
        const m = s.danger,
          a0 = Math.atan2(p.z - m.z + 0.01, p.x - m.x + 0.02);
        let t = { x: roomOf(g).x, z: zOf(g.room) },
          bw = 1e9;
        for (let k = 0; k < 8; k++) {
          const a = a0 + (k * Math.PI) / 4;
          let w = Math.min(k, 8 - k) * 0.15 + (kind === 'slow' ? R() * 1.5 : 0),
            d = 0.6;
          for (; d < 7 && g.marks.some((q) => q.t > 0.05 && Math.hypot(q.x - p.x - Math.cos(a) * d, q.z - p.z - Math.sin(a) * d) < q.r + 0.6); ) d += 0.6;
          w += d;
          const q = { x: p.x + Math.cos(a) * (d + 0.6), z: p.z + Math.sin(a) * (d + 0.6) };
          if (edge(g, g.room, q.x, q.z, 1) < 1 && !g.holes.some((h) => Math.hypot(h.x - q.x, h.z - q.z) < h.r + 1) && w < bw) ((bw = w), (t = q));
        }
        mv = {};
        walk(g, t.x, t.z, mv, 0.3);
        // with a bolt in her hand she dashes, if she has learnt that it stays
        if (holding && dashT <= 0 && bold(m)) (out.dash = true), (dashT = 0.8);
      } else if (s.wet) {
        const q = g.pools[Math.max(0, poolAt(g, p.x, p.z))];
        mv = {};
        walk(g, q.x + (p.x - q.x) * 3, q.z + (p.z - q.z) * 3, mv, 0.2);
      } else
        for (const h of g.holes)
          if (Math.hypot(p.x - h.x, p.z - h.z) < h.r + 1.7 && (mv.l || mv.r || mv.u || mv.d)) {
            // round it, on the side that is nearer to where she is going
            const a = Math.atan2(p.z - h.z, p.x - h.x),
              b = Math.atan2(want.z - h.z, want.x - h.x),
              c = Math.atan2(Math.sin(b - a), Math.cos(b - a)),
              q = a + Math.sign(c || 1) * Math.min(Math.abs(c), 0.8);
            if (p.teeter > 0.15 || Math.abs(c) > 0.5) (mv = {}), walk(g, h.x + Math.cos(q) * (h.r + 3), h.z + Math.sin(q) * (h.r + 3), mv, 0.2);
          }
    }
    Object.assign(out, { l: mv.l, r: mv.r, u: mv.u, d: mv.d });
    // nobody walks into the pink with open eyes: whoever has just stepped out of it waits at its edge
    if (!s.danger && (mv.l || mv.r || mv.u || mv.d)) {
      const x = (mv.r ? 1 : 0) - (mv.l ? 1 : 0),
        z = (mv.d ? 1 : 0) - (mv.u ? 1 : 0),
        q = Math.hypot(x, z) || 1;
      if (g.marks.some((m) => m.kind !== 'gaze' && !rash.has(m) && m.t > late.get(m)! + 0.2 && [1, 2.2].some((a) => Math.hypot(p.x + (x / q) * a - m.x, p.z + (z / q) * a - m.z) < m.r + 0.5))) Object.assign(out, { l: false, r: false, u: false, d: false });
    }
    if (crossing) {
      holding = false;
      out.held = false;
      return out;
    }
    if (!holding) {
      const near = live.filter((e) => dist(e, p) < FIRST).length;
      // nobody is near enough here: a step towards them
      if (G && g.sail && near < 2 && live.length && dist(p, want) < 1.8 + sloppy && !s.danger) {
        want = live.reduce((a, q) => (dist(q, p) < dist(a, p) ? q : a));
        place = 1.2;
        walk(g, want.x, want.z, out, 1);
      }
      if (wait <= 0 && G && !g.throws.length && near >= 2 && (dist(p, want) < 1.8 + sloppy || aim > 0) && now(g, end, early, kind) && !(s.danger && !s.gift)) {
        // first she looks at what it is meant to hit
        if ((aim += dt) < 0.1) {
          Object.assign(out, { l: false, r: false, u: false, d: false });
          walk(g, goal.x + (R() - 0.5) * 6 * sloppy, goal.z, out, 0.5);
          return out;
        }
        aim = 0;
        holding = out.press = true;
        // 'first' lets go as soon as it is long enough, every time
        greedy = R() < (kind === 'good' ? 0.8 : kind === 'casual' ? 0.45 : kind === 'slow' ? 0.15 : 0);
        seenN = 0;
        seenT = 0;
        extra = 0;
      }
    } else {
      if (!p.hold && s.lit) (holding = false), (wait = 0.25 + R() * 0.2);
      else if (s.lit) {
        if (s.n > seenN) (seenN = s.n), (seenT = 0);
        seenT += dt;
        // if she stands square with nobody in front, she turns to look at them
        if (!s.n && live.length) {
          const e = live.reduce((a, q) => (dist(q, p) < dist(a, p) ? q : a));
          walk(g, e.x, e.z, out, 0.5);
        }
        let go = false;
        if (g.sail?.sea === 'spouts') {
          // from one bolt to the next, as long as it pays
          const m = g.marks.filter((q) => q.kind === 'bolt' && q.t > 0.25 && dist(q, p) < (q.d - q.t) * 7.5 + 2).sort((a, b) => dist(a, p) - dist(b, p))[0];
          if (m && !s.danger) walk(g, m.x, m.z, Object.assign(out, { l: false, r: false, u: false, d: false }), 0.5);
          const top = G ? (greedy ? G.steps.at(-1)! : G.need) : 0,
            t2 = gripOf(g) - s.held;
          go = (s.hit && (s.n >= top || t2 < 1.7)) || t2 < 0.5;
        } else if (g.sail?.sea === 'backs' && s.hit) {
          const up = g.sail.backs.filter((q) => backUp(q) && q.t < BOIL + q.up - 0.8).length;
          go = (extra += dt) > 0.12 && !(greedy && (g.hit?.times ?? 0) < up && seenT < 0.5 && s.held < gripOf(g) - 1);
        } else if (g.sail && !s.hit) go = s.held > gripOf(g) - 0.6 || (kind === 'slow' && seenT > 2.6);
        else if (s.wet) go = false;
        // long enough; but it is still growing, and twice the number counts twice
        else if (s.hit) go = (extra += dt) > 0.1 && !(greedy && s.n < (G?.steps.at(-1) ?? 0) && seenT < 0.5 && s.held < gripOf(g) - 1.1 && !s.danger);
        // the hoof is up, or the head is under: worth waiting for
        else if (G && s.n >= G.need && G.spots.some((q) => !q.live) && s.held < gripOf(g) - 0.7) go = false;
        else if (kind !== 'slow' && seenT > 1.2 && s.held > 2.8 && s.n >= 4) go = true;
        else if (kind === 'slow' && seenT > 1.6 && s.held > 3) go = true;
        if (s.cut && dashT <= 0 && !s.hit && Math.hypot(s.cut.x - p.x, s.cut.z - p.z) < 9 && kind !== 'slow') {
          const o2: Input = {};
          walk(g, s.cut.x, s.cut.z, o2, 0.4);
          Object.assign(out, { l: o2.l, r: o2.r, u: o2.u, d: o2.d });
          if (Math.hypot(s.cut.x - p.x, s.cut.z - p.z) < 4.5) (out.dash = true), (dashT = 1);
        }
        if (go) (holding = false), (wait = 0.18 + R() * 0.2 * (1 + sloppy));
      }
    }
    out.held = holding;
    return out;
  };
}
/** on the boat there is a right moment: the swell lifts the end of the line, the gap comes to the mast, a back stands out of the water */
function now(g: Game, end: number, early: number, kind: Kind) {
  const S = g.sail;
  if (!S) return true;
  if (S.sea === 'swell') {
    const x = placeOf(g, end).x,
      h = swell(g, x),
      up = Math.cos(0.27 * S.dir * x - g.time * 2.05) < 0;
    return kind === 'slow' ? h > 0 : (h > -0.15 && h < 0.6 + early * 0.2 && up) || (kind !== 'good' && h > -0.1);
  }
  if (S.sea === 'town') return S.at > (kind === 'slow' ? -6.5 : -5) + early;
  if (S.sea === 'backs') return S.backs.filter((q) => backUp(q) && q.t < BOIL + q.up - (kind === 'slow' ? 1 : 2)).length >= (kind === 'good' ? 2 : 1);
  return kind === 'slow' || g.marks.some((m) => m.kind === 'bolt');
}
/** on the glass: a few steps further along it */
const ahead = (g: Game) => {
  if (!g.glass?.p.length) return null;
  let k = 0,
    far = 0;
  g.glass.p.forEach((q, i) => {
    if (dist(q, g.p) < dist(g.glass!.p[k], g.p)) k = i;
    if (dist(q, g.p) < 3) far = i;
  });
  return g.glass.p[far || k];
};
const over = (g: Game, o: Input) => {
  const q = ahead(g);
  return q ? walk(g, q.x, q.z, o, 0.3) : walk(g, crossX(g), g.p.z - 6, o);
};
const crossX = (g: Game) => {
  const a = roomOf(g),
    b = roomOf(g, g.room + 1),
    za = zOf(g.room) - a.d,
    zb = zOf(g.room + 1) + b.d,
    u = clamp((za - g.p.z + 2) / (za - zb), 0, 1);
  return a.x + (b.x - a.x) * u * u * (3 - 2 * u);
};
function walk(g: Game, x: number, z: number, o: Input, stop = 1) {
  const dx = x - g.p.x,
    dz = z - g.p.z,
    d = Math.hypot(dx, dz);
  if (d < stop) return o;
  o.l = dx / d < -0.38;
  o.r = dx / d > 0.38;
  o.u = dz / d < -0.38;
  o.d = dz / d > 0.38;
  return o;
}
export { comesHome, SKY };
