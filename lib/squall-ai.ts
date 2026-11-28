// Squall: the helpers. When you play Dora, Enzo is driven by enzoPad (he follows her floor inside, pushes a bridge pole
// out when she stands at a gap, pulls in poles she has cleared and rescues full ones the front is about to reach); when
// you swap to Enzo, Dora is driven by doraPad. The test bots (tests/squall-bot.mjs) drive Dora with doraPad too, through
// a human's reaction delay and aim noise. Both only press keys a player could press: they return a Pad. No DOM.
import { BAYS, CARRY_MAX, FLOORS, FRONT_SPEED, SWING_OK, T_CLIMB, T_JUMP, T_JUMP_PER, T_LAND, T_STEP, idlePad, type Pad, type SquallGame } from './squall-game.js';

export interface Move { pad: Pad; to: { b: number; f: number } }
const DIRS: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
const key = (b: number, f: number) => f * BAYS + b;

/** Dora's moves from a cell: steps, climbs and the jumps the marker would show, with what each costs in ticks */
export function doraMoves(g: SquallGame, b: number, f: number) {
  const out: { b: number; f: number; cost: number; pad: Pad }[] = [];
  const p = (o: Partial<Pad>): Pad => ({ ...idlePad(), ...o });
  if (g.holds(b - 1, f)) out.push({ b: b - 1, f, cost: T_STEP, pad: p({ left: true }) });
  if (g.holds(b + 1, f)) out.push({ b: b + 1, f, cost: T_STEP, pad: p({ right: true }) });
  if (f < FLOORS && g.holds(b, f + 1)) out.push({ b, f: f + 1, cost: T_CLIMB, pad: p({ up: true }) });
  if (f > 0 && g.holds(b, f - 1)) out.push({ b, f: f - 1, cost: T_CLIMB, pad: p({ down: true }) });
  for (const [dx, dy] of DIRS) {
    const t = g.jumpTarget(dx, dy, { b, f });
    if (!t.ok) continue;
    const cost = T_JUMP + Math.round(T_JUMP_PER * Math.hypot(t.b - b, t.f - f)) + T_LAND;
    out.push({ b: t.b, f: t.f, cost, pad: p({ left: dx < 0, right: dx > 0, up: dy > 0, down: dy < 0, jump: true }) });
  }
  return out;
}

/** shortest times from Dora's cell to every cell, and the first move towards each */
export function doraPaths(g: SquallGame) {
  const d = g.dora, n = BAYS * (FLOORS + 1);
  const cost = new Array<number>(n).fill(Infinity), first = new Array<Pad | null>(n).fill(null), done = new Array<boolean>(n).fill(false);
  const prev = new Array<number>(n).fill(-1);
  cost[key(d.b, d.f)] = 0;
  for (;;) {
    let u = -1, best = Infinity;
    for (let i = 0; i < n; i++) if (!done[i] && cost[i] < best) { best = cost[i]; u = i; }
    if (u < 0) break;
    done[u] = true;
    const ub = u % BAYS, uf = Math.floor(u / BAYS);
    for (const m of doraMoves(g, ub, uf)) {
      const v = key(m.b, m.f), c = best + m.cost;
      if (c < cost[v]) { cost[v] = c; first[v] = u === key(d.b, d.f) ? m.pad : first[u]; prev[v] = u; }
    }
  }
  /** the holds on the cheapest way from Dora to (b, f), hers first */
  const route = (b: number, f: number) => {
    const out: { b: number; f: number }[] = [];
    for (let k = key(b, f); k >= 0 && out.length <= n; k = prev[k]) out.unshift({ b: k % BAYS, f: Math.floor(k / BAYS) });
    return out;
  };
  return { cost: (b: number, f: number) => cost[key(b, f)], first: (b: number, f: number) => first[key(b, f)], route };
}

/** the way to the nearest washing on a pole, as the holds Dora would cross (hers first, the one beside the washing
 *  last), and the keys for its first step, for the first-timer's glow trail; no route when she is there or nothing is
 *  in reach */
export function guideRoute(g: SquallGame, toEnzo = g.dora.carried.length >= CARRY_MAX) {
  const d = g.dora, e = g.enzo;
  const none = { route: [] as { b: number; f: number }[], pad: null as Pad | null };
  const paths = doraPaths(g);
  let best: { b: number; f: number; c: number } | null = null;
  // carrying: the way to a hold beside Enzo's window, where she hands it in
  if (toEnzo) for (const b of [e.b, e.b - 1, e.b + 1]) {
    if (!g.holds(b, e.f)) continue;
    const c = paths.cost(b, e.f); if (c < Infinity && (!best || c < best.c)) best = { b, f: e.f, c };
  }
  else for (const p of g.pieces) {
    if (p.state !== 'pole' && p.state !== 'loose') continue;
    for (const b of [p.b, p.b - 1, p.b + 1]) {
      if (!g.holds(b, p.f)) continue;
      const c = paths.cost(b, p.f) + (b === p.b ? 0 : 3);
      if (c < Infinity && (!best || c < best.c)) best = { b, f: p.f, c };
    }
  }
  if (!best) return none;
  const bb = best as { b: number; f: number };
  if (bb.b === d.b && bb.f === d.f) return none;
  return { route: paths.route(bb.b, bb.f), pad: paths.first(bb.b, bb.f) };
}

/** what Dora should press now: catch, grab, hand over to Enzo, or head for the most urgent washing she can reach.
 *  A long jump waits for her swing: `lead` is how many ticks late the key will land (a human's reaction time), so the
 *  press is timed for the swing then; `careless` jumps whenever. */
export function doraPad(g: SquallGame, lead = 0, careless = false): Pad {
  const d = g.dora, pad = idlePad();
  if (g.over || d.state !== 'idle') return pad;
  if (g.nearFalling(1.1)) return { ...pad, act: true };
  const full = d.carried.length >= CARRY_MAX;
  if (!full && g.reachable()) return { ...pad, act: true };
  const paths = doraPaths(g);
  let goal: { b: number; f: number; s: number } | null = null;
  const consider = (b: number, f: number, s: number) => { const c = paths.cost(b, f); if (c === Infinity) return; const v = c + s; if (!goal || v < goal.s) goal = { b, f, s: v }; };
  const e = g.enzo;
  if (d.carried.length) {
    // hand over: a hold on Enzo's floor beside his window (or the sill itself while he is there)
    const urge = full ? -400 : 40 * (CARRY_MAX - d.carried.length) + 80;
    for (const b of [e.b - 1, e.b, e.b + 1]) if (g.holds(b, e.f)) consider(b, e.f, urge);
  }
  if (!full) {
    const seen = new Set<number>();
    for (const p of g.pieces) {
      if (p.state !== 'pole' && p.state !== 'loose') continue;
      const k = key(p.b, p.f); if (seen.has(k)) continue; seen.add(k);
      const left = (p.b - g.front + 0.5) / FRONT_SPEED; // ticks until the front soaks it
      const n = g.piecesOn(p.b, p.f).length;
      for (const b of [p.b, p.b - 1, p.b + 1]) {
        if (!g.holds(b, p.f)) continue;
        const c = paths.cost(b, p.f); if (c === Infinity || c > left - 20) continue;
        consider(b, p.f, 0.12 * left - 25 * n + (b === p.b ? 0 : 4));
      }
    }
  }
  if (!goal) return pad;
  const gl = goal as { b: number; f: number };
  if (gl.b === d.b && gl.f === d.f) return pad;
  const mv = paths.first(gl.b, gl.f) ?? pad;
  if (mv.jump && !careless) {
    const t = g.jumpTarget((mv.right ? 1 : 0) - (mv.left ? 1 : 0), (mv.up ? 1 : 0) - (mv.down ? 1 : 0));
    // aim for the middle of the good part of the swing
    if (t.timed) { const s = g.swing(g.tick + lead); if (s < SWING_OK[0] + 0.04 || s > SWING_OK[1] - 0.06) return pad; }
  }
  return mv;
}

/** what Enzo should press now, as Dora's helper */
export function enzoPad(g: SquallGame): Pad {
  const e = g.enzo, d = g.dora, pad = idlePad();
  if (g.over || e.state !== 'idle') return pad;
  const go = (b: number): Pad => (b < e.b ? { ...pad, left: true } : b > e.b ? { ...pad, right: true } : pad);
  const cellAt = (b: number, f: number) => g.cell(b, f);
  // Dora is standing on my sill: put a pole under her before going anywhere
  const here = cellAt(e.b, e.f)!;
  if (d.b === e.b && d.f === e.f && !here.pole) return here.kind === 'window' && e.spares > 0 ? { ...pad, jump: true } : pad;
  const want = Math.max(1, Math.min(FLOORS, d.state === 'jump' || d.state === 'fall' ? Math.round(d.ty) : d.f));
  if (e.f !== want) {
    let s = g.lv.stairs[0]; for (const x of g.lv.stairs) if (Math.abs(x - e.b) + Math.abs(x - d.b) * 0.3 < Math.abs(s - e.b) + Math.abs(s - d.b) * 0.3) s = x;
    if (e.b !== s) return go(s);
    return { ...pad, up: want > e.f, down: want < e.f };
  }
  // a bridge: Dora idle, facing an empty window next to her
  if (d.state === 'idle' && d.f === e.f && d.f > 0) {
    const gb = d.b + d.face, c = cellAt(gb, d.f);
    if (c && c.kind === 'window' && !c.pole && e.spares > 0 && g.note.who === 'dora' && g.tick - g.note.t < 240 && g.note.why.startsWith('A gap')) {
      if (e.b === gb) return { ...pad, jump: true };
      return go(gb);
    }
  }
  // rescue a full pole the front is about to reach, if Dora is not on her way to it
  for (let b = 0; b < BAYS; b++) {
    const c = cellAt(b, e.f)!;
    if (!c.pole || !g.piecesOn(b, e.f).length) continue;
    const ahead = b - g.front;
    if (ahead > -0.4 && ahead < 1.6 && Math.abs(d.b - b) > 1) {
      if (e.b === b) return { ...pad, act: true };
      if (Math.abs(e.b - b) <= 3) return go(b);
    }
  }
  // pull in a pole she has cleared (getting a spare back), when it is not one she is using
  if (e.spares < 2) {
    for (let k = 0; k <= 3; k++) for (const b of [e.b - k, e.b + k]) {
      const c = cellAt(b, e.f); if (!c || !c.pole || g.piecesOn(b, e.f).length) continue;
      if (Math.abs(d.b - b) <= 1 && d.f === e.f) continue;
      if (d.state === 'jump' && Math.round(d.tx) === b && Math.round(d.ty) === e.f) continue;
      if (e.b === b) return { ...pad, act: true };
      return go(b);
    }
  }
  // follow her along the corridor, waiting at the bay next to her (or under her when she carries washing)
  const t = Math.max(0, Math.min(BAYS - 1, d.carried.length ? d.b : d.b - d.face));
  if (Math.abs(t - e.b) >= 1) {
    // never walk out from under her while she stands on the sill
    return go(t);
  }
  return pad;
}

/** a human player in the bot: decisions made from what is on screen, pressed `delay` ticks later, one at a time (a
 *  new decision only once the last one has played out), with a chance of fumbling a jump or a step */
export class HumanDora {
  private queue: { at: number; pad: Pad }[] = [];
  private busyUntil = 0;
  constructor(private rnd: () => number, private delay: [number, number], private noise: number) {}
  pad(g: SquallGame): Pad {
    const out = this.queue.length && this.queue[0].at <= g.tick ? this.queue.shift()!.pad : idlePad();
    if (!this.queue.length && g.tick >= this.busyUntil && g.dora.state === 'idle') {
      const lead = (this.delay[0] + this.delay[1]) / 2;
      let p = doraPad(g, lead, this.rnd() < this.noise / 2);
      if (p.left || p.right || p.up || p.down || p.jump || p.act) {
        if (this.rnd() < this.noise) {
          // a fumble: the wrong way, or a jump with the up/down key mis-held
          if (p.jump) { const r = this.rnd(); p = { ...p, up: r < 0.5 ? !p.up : p.up, down: r >= 0.5 ? !p.down : p.down }; if (p.up && p.down) p.down = false; }
          else if (p.left || p.right) p = { ...p, left: !p.left, right: !p.right };
        }
        const lag = this.delay[0] + Math.floor(this.rnd() * (this.delay[1] - this.delay[0] + 1));
        this.queue.push({ at: g.tick + lag, pad: p });
        this.busyUntil = g.tick + lag + 2;
      }
    }
    return out;
  }
}
