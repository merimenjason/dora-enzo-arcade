// Skyline Guardians: test players. Each sees the game late (a human's reaction time, 12 to 15 ticks at 60 a second),
// aims with a wobble, and uses only the keys a person has: turn, fly, up, down, boost, blast. The bots read the same
// one-line goal and marker the page shows, so a bot that clears a stage means the marker leads somewhere clearable.
import { BODY_Y, BOSS, NONE, PADS, STAGES, SkylineGame, TPS, TurnEase, fwdOf, rng, wrap, type Ev, type Input, type Opts } from './skyline-game.js';

export interface Mind { name: string; delay: [number, number]; noise: number; tap: number; beam: boolean; boost: boolean; dodge?: boolean }
export const MINDS: Record<string, Mind> = {
  casual: { name: 'casual', delay: [14, 15], noise: 0.22, tap: 26, beam: false, boost: false },
  steady: { name: 'steady', delay: [12, 13], noise: 0.12, tap: 16, beam: true, boost: true },
};
/** a player who ignores the red warnings: the crane-mech must be able to beat them */
export const RECKLESS: Mind = { name: 'reckless', delay: [14, 15], noise: 0.22, tap: 26, beam: false, boost: false, dodge: false };
interface Seen { x: number; y: number; z: number; yaw: number; gx: number; gy: number; gz: number; kind: string; label: string; state: string; stage: number; active: boolean; open: boolean; bstate: string; attack: string; tx: number; tz: number; ty: number; carrying: boolean; falling: boolean; drone: [number, number, number] | null }

export function makeBot(m: Mind, seed: number) {
  const r = rng(seed * 31 + 7), past: Seen[] = []; let wob = 0, fireT = 0, holdT = 0, stuck = 0, lastX = 0, lastZ = 0, climb = 0, lag = m.delay[0];
  return (g: SkylineGame): Input => {
    const h = g.hero, goal = g.goal(), b = g.boss, d = g.nearestDrone();
    past.push({ x: h.x, y: h.y, z: h.z, yaw: h.yaw, gx: goal.x, gy: goal.y, gz: goal.z, kind: goal.kind, label: goal.label, state: h.state, stage: g.stage, active: g.active, open: g.bossOpen, bstate: b?.state ?? '', attack: b?.attack ?? '', tx: b?.tx ?? 0, tz: b?.tz ?? 0, ty: b?.ty ?? 0, carrying: g.carrying, falling: g.worker?.state === 'fall', drone: d ? [d.x, d.y, d.z] : null });
    if (past.length > 40) past.shift();
    if (g.t % 30 === 0) lag = m.delay[0] + Math.floor(r() * (m.delay[1] - m.delay[0] + 1));
    const s = past[Math.max(0, past.length - 1 - lag)]; if (g.t % 45 === 0) wob = (r() * 2 - 1) * m.noise;
    const inp: Input = { ...NONE };
    if (h.state === 'stand') { if (s.label !== 'Landed!' || g.stage !== 1 || !g.active) inp.up = true; return inp; }
    if (h.state !== 'fly' && h.state !== 'switch') return inp;
    // where to go: the marked goal, but cruise high enough to clear what is in the way
    let tx = s.gx, ty = s.gy, tz = s.gz; const flat = Math.hypot(tx - h.x, tz - h.z);
    if (s.kind === 'pad') { ty = flat > 10 ? Math.max(s.gy + 8, Math.min(h.y, s.gy + 30)) : s.gy + 4; }
    if (s.kind === 'worker' && !s.carrying) { ty = s.falling ? s.gy - 3 : Math.min(s.gy - 8, 30); }
    // under a raised pad (a Supertree crown, a ledge above): fly out from under it first, then climb, then come in over it
    let under = 0; if (g.free && s.kind === 'pad' && s.y < s.gy - 1 && flat < 14) { under = flat < 11 ? 1 : 2; ty = s.gy + 8; if (under === 1) { const k = 14 / Math.max(flat, 0.5); tx = s.gx + (h.x - s.gx) * k; tz = s.gz + (h.z - s.gz) * k; ty = h.y; } }
    let face = Math.atan2(-(tx - h.x), -(tz - h.z));
    if (s.kind === 'boss' || (s.stage === 4 && s.active)) {
      // keep a stand-off distance from the crane-mech, face its cab, and step out of the red shapes
      const bd = Math.hypot(BOSS.x - h.x, BOSS.z - h.z); face = Math.atan2(-(BOSS.x - h.x), -(BOSS.z - h.z));
      if (s.drone) { face = Math.atan2(-(s.drone[0] - h.x), -(s.drone[2] - h.z)); ty = s.drone[1]; }
      else ty = Math.max(14, Math.min(34, h.y));
      inp.mx = bd > 46 ? 1 : bd < 32 ? -1 : 0;
      if (m.dodge !== false && s.bstate === 'windup' && s.attack === 'slam' && Math.hypot(h.x - s.tx, h.z - s.tz) < g.slamR + 4) { inp.sx = 1; inp.mx = 0; }
      if (m.dodge !== false && s.bstate === 'windup' && s.attack === 'sweep' && Math.abs(h.y + BODY_Y - s.ty) < g.sweepH + 3) ty = s.ty + 12;
    } else if (s.kind === 'drone' && s.drone) { const dd = Math.hypot(s.drone[0] - h.x, s.drone[2] - h.z); ty = s.drone[1]; inp.mx = dd > 30 ? 1 : 0; }
    const turn = wrap(face + wob - h.yaw);
    if (Math.abs(turn) > 0.08) inp.turn = turn > 0 ? -1 : 1;
    if (s.kind !== 'boss' && !(s.kind === 'drone' && s.drone) && !(s.stage === 4 && s.active)) {
      const near = s.kind === 'pad' ? 1.5 : s.kind === 'worker' ? 1.2 : 0;
      inp.mx = Math.abs(turn) < 0.7 && flat > near && under !== 2 ? 1 : 0;
      if (m.boost && flat > 40 && Math.abs(turn) < 0.3) inp.boost = true;
    }
    const dy = ty - (h.y + (s.kind === 'pad' ? 0 : BODY_Y)); if (dy > 1) inp.up = true; else if (dy < -1) inp.down = true;
    // over the right pad: hold down to land
    if (s.kind === 'pad' && flat < 3.5 && (g.stage === 1 || s.carrying) && (!g.free || s.y > s.gy - 1)) { inp.down = true; inp.up = false; inp.mx = 0; }
    // stuck on a wall: climb for a moment
    if (g.t % 30 === 0) { const mv = Math.hypot(h.x - lastX, h.z - lastZ); stuck = inp.mx && mv < 2 ? stuck + 1 : 0; lastX = h.x; lastZ = h.z; if (stuck >= 2) climb = 50; }
    if (climb > 0) { climb--; inp.up = true; inp.down = false; }
    // blasting: tap at drones or the open cab when they are roughly in front; the steady one charges a beam sometimes
    const aimAt = s.drone ?? (s.stage === 4 && s.active && s.open ? [BOSS.x, BOSS.cab, BOSS.z] : null);
    if (aimAt && g.active && (g.stage === 2 || g.stage === 4 || g.free)) {
      const [fx, fz] = fwdOf(h.yaw), ax = aimAt[0] - h.x, az = aimAt[2] - h.z, L = Math.hypot(ax, az), ok = L < 80 && (ax * fx + az * fz) / Math.max(L, 1e-6) > 0.75;
      if (ok) {
        if (m.beam && s.open && !s.drone && holdT < 60) { holdT++; inp.fire = true; }
        else { holdT = 0; fireT++; if (fireT >= m.tap) { fireT = 0; inp.fire = true; } }
      } else holdT = 0;
    }
    return inp;
  };
}

export interface RunResult { won: boolean; ticks: number; fails: number; hits: number; misses: number; stageTicks: number[]; stage: number; seenPoses: Set<string>; seenDrone: Set<string>; seenBoss: Set<string> }
/** play a whole run from the Merlion to the crane-mech; a failure is retried, as a player would */
/** a bot whose turn key goes through the page's ease-in, as a person's does */
export function eased(bot: (g: SkylineGame) => Input) { const e = new TurnEase(); return (g: SkylineGame): Input => { const i = bot(g); return { ...i, turn: e.step(i.turn) }; }; }
export function playRun(m: Mind, seed: number, o: Opts = {}, maxSecs = 1500, ease = false): RunResult {
  const g = new SkylineGame({ seed, ...o }), bot = ease ? eased(makeBot(m, seed)) : makeBot(m, seed); let fails = 0; const stageTicks = STAGES.map(() => 0), poses = new Set<string>(), ds = new Set<string>(), bs = new Set<string>();
  while (!g.won && g.t < maxSecs * TPS) {
    if (g.failed) { if (g.failT > 60) { fails++; g.retry(); } else g.step(NONE); continue; }
    g.step(bot(g)); stageTicks[g.stage]++; poses.add(g.pose); for (const d of g.drones) ds.add(d.state); if (g.boss) bs.add(g.boss.state === 'windup' || g.boss.state === 'attack' ? `${g.boss.state}-${g.boss.attack}` : g.boss.state);
  }
  return { won: g.won, ticks: g.t, fails, hits: g.stats.hits, misses: g.stats.misses, stageTicks, stage: g.stage, seenPoses: poses, seenDrone: ds, seenBoss: bs };
}
export const padNames = PADS.map((p) => p.name);

/** Free Flight: the same bot plays until `done` says so (an event cleared, a course finished), or time runs out */
export function playFree(m: Mind, g: SkylineGame, seed: number, done: (g: SkylineGame, ev: Ev[]) => boolean, maxSecs = 120): { ok: boolean; ticks: number; events: Ev[] } {
  const bot = makeBot(m, seed), all: Ev[] = []; const t0 = g.t;
  while (g.t - t0 < maxSecs * TPS) { const ev = g.step(bot(g)); all.push(...ev); if (g.failed) return { ok: false, ticks: g.t - t0, events: all }; if (done(g, ev)) return { ok: true, ticks: g.t - t0, events: all }; }
  return { ok: false, ticks: g.t - t0, events: all };
}
