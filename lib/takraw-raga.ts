// Takraw · Sepak raga circle: the side mode at the void deck. A ring of neighbours keeps the rattan ball up with no
// net. The touch is the match's: a white ring shows where the ball comes down to Dora, standing in it plays the touch
// by itself and the middle is a perfect touch. The one new idea is the pass: after each touch, tap ← ↑ or → to pick
// who gets it. A near pass (left or right) is safe and worth 1; the far pass across the ring is worth 3 but comes back
// harder. Perfect touches in a row build a combo that multiplies the points, and a drop ends the round.
// Deterministic (seeded rng, fixed 1/120 s steps) and no DOM: the page draws it with lib/takraw-raga-scene.ts.
import { PERF_R, PLANT, clamp, rng, type Save, type Sfx } from './takraw-game.js';
import { MATES, SHOES } from './takraw-data.js';

/** the ring's radius in metres; the ring is centred on (0, 0), +z away from the camera, Dora nearest it */
export const RING_R = 2.6;
export type PassKey = 'ArrowLeft' | 'ArrowUp' | 'ArrowRight';
/** who stands in the ring. `front` ones are painted facing us (they stand on the far side); the rest are seen from
 *  behind like every match sprite. `key` is the arrow that passes to them; the far side's left and right members
 *  only relay. */
export interface Member { k: string; name: string; deg: number; front: boolean; key: PassKey | null }
export const MEMBERS: Member[] = [
  { k: 'dora', name: 'Dora', deg: -90, front: false, key: null },
  { k: 'enzo', name: 'Enzo', deg: -30, front: false, key: 'ArrowRight' },
  { k: 'rider', name: 'the rider', deg: 30, front: true, key: null },
  { k: 'uncle', name: 'Uncle', deg: 90, front: true, key: 'ArrowUp' },
  { k: 'auntie', name: 'Auntie', deg: 150, front: true, key: null },
  { k: 'mate', name: '', deg: 210, front: false, key: 'ArrowLeft' },
];
export const memberAt = (m: Member) => ({ x: Math.cos(m.deg * Math.PI / 180) * RING_R, z: Math.sin(m.deg * Math.PI / 180) * RING_R });
/** the new paintings, all under /takraw/raga-*.webp: the void deck, Dora's juggle and pass (from behind), and the
 *  three neighbours standing, facing us */
export const RAGA_ART: Record<string, string[]> = {
  dora: ['juggle', 'pass'],
  auntie: ['ready', 'kick', 'cheer', 'groan'],
  uncle: ['ready', 'kick', 'cheer', 'groan'],
  rider: ['ready', 'kick', 'cheer', 'groan'],
};
/** the neighbours who sit out and watch from the edge: they use their match crowd poses */
export const WATCHERS = ['grandma', 'twins', 'cat'];

/** how a pass comes back. Near: lands 0.55–1.1 m from Dora, 1.4 s in the air. Far: 0.95–1.75 m away, 1.1 s. */
export const RETURN = { near: { d0: .55, d1: 1.1, T: 1.4, worth: 1 }, far: { d0: .95, d1: 1.75, T: 1.1, worth: 3 } };
/** after a touch the ball pops up over Dora: this long to pick a pass, and no pass goes before MIN_PASS */
export const JUGGLE = 1.1, MIN_PASS = .22;
/** combo: every COMBO_STEP perfect touches in a row add 1 to the multiplier, up to MULT_MAX */
export const COMBO_STEP = 4, MULT_MAX = 4;
/** the round speeds up: each touch makes the returns 1.2% faster (up to twice as fast) and land 1% further off (up to 90%) */
export const rampOf = (touches: number) => ({ speed: 1 + Math.min(1, touches * .012), spread: 1 + Math.min(.9, touches * .01) });
/** coins for a round's score: sublinear, so a long combo round never out-earns a quick match per minute */
export const coinsFor = (score: number) => Math.max(0, Math.floor(Math.sqrt(Math.max(0, score)) * 1.45 - 1));
/** Dora stays near her spot in the ring; never far towards the camera, so the white ring under a landing stays on screen */
const ZONE = { x0: -1.6, x1: 1.6, z0: -2.95, z1: -1.6 };

export interface RagaBest { score: number; touches: number; combo: number }
export interface RagaResult { score: number; touches: number; perfect: number; combo: number; far: number; near: number; coins: number; secs: number; newBest: boolean; first: boolean; best: RagaBest }
export type RagaEvent = { type: 'sfx'; n: Sfx; q?: number } | { type: 'save' } | { type: 'hud' } | { type: 'result'; r: RagaResult };
export interface RagaActorView { k: string; spr: string; front: boolean; x: number; z: number; h: number; pose: string; flip: number; bob: number; me: boolean; hm: number }
interface Actor { k: string; x: number; z: number; tx: number; tz: number; act: string | null; actUntil: number; flip: number; dist: number; moving: boolean; ph: number }
interface Flight { x0: number; z0: number; h0: number; x1: number; z1: number; h1: number; t0: number; T: number; peak: number; then?: () => void }
interface Need { x: number; z: number; Tc: number; far: boolean; miss: string | null }

export type Raga = ReturnType<typeof createRaga>;

/** one round at a time; `save` is the match engine's own save object, so coins and bests land in takraw-save-1 */
export function createRaga(opts: { seed?: number; save: Save; random?: () => number }) {
  const rnd = opts.random ?? rng(opts.seed ?? 1), rr = (a: number, b: number) => a + rnd() * (b - a);
  const P = opts.save;
  const events: RagaEvent[] = [];
  const emit = (e: RagaEvent) => { events.push(e); };
  const sfx = (n: Sfx, q?: number) => emit({ type: 'sfx', n, q });
  const mate = () => MATES.find((m) => m.id === P.mate) || MATES[0];
  const nameOf = (k: string) => k === 'mate' ? mate().name : MEMBERS.find((m) => m.k === k)!.name;
  /** the match's numbers for an ordinary touch: reach 0.66 m (0.72 with assist), the perfect spot 0.2 m (0.24 with assist) plus 0.04 a tape level */
  const reach = () => .66 + (P.assist ? .06 : 0);
  const perfR = () => ((P.assist ? PERF_R + .04 : PERF_R) + P.tape * .04) * (SHOES[P.shoesOn].perf ?? 1);   // a side-grade pair's spot, as in a match
  const speed = () => 4.4 + SHOES[P.shoesOn].spd;

  const R = { run: false, paused: false, over: false, score: 0, touches: 0, perfect: 0, combo: 0, bestCombo: 0, far: 0, near: 0, mult: 1, startAt: 0, endAt: 0, told: 0 };
  let clock = 0, B: Flight | null = null, need: Need | null = null, timers: { t: number; f: () => void }[] = [];
  /** the pick after a touch: open from `at`, closes at `until` with the safe pass */
  let pick: { at: number; until: number; far: boolean; key?: PassKey } | null = null;
  const ball = { x: 0, z: 0, h: 0, spin: 0 };
  let ballOn = false, call = '', callT = 0, moodAt = -1e9, moodUs = true, moodFor = 0, beforeStep: (() => void) | null = null;
  const K: Record<string, boolean> = {}, downAt: Record<string, number> = {};
  /** an arrow that picked a pass is spent until it is let go, so a held arrow never runs Dora off after passing */
  const spent: Record<string, boolean> = {};
  /** an arrow pressed since the last step, so a tap that goes down and up between two steps still picks */
  const tapped: Record<string, boolean> = {};
  const A: Record<string, Actor> = {};
  function makeActors() { for (const m of MEMBERS) { const p = memberAt(m); A[m.k] = { k: m.k, x: p.x, z: p.z, tx: p.x, tz: p.z, act: null, actUntil: 0, flip: 1, dist: 0, moving: false, ph: rnd() * 6 }; } }
  makeActors();
  const after = (t: number, f: () => void) => timers.push({ t: clock + t, f });
  const act = (a: Actor, name: string, dur: number, flip?: number) => { a.act = name; a.actUntil = clock + dur; if (flip) a.flip = flip; };
  const say = (t: string, d = 1.2) => { call = t; callT = clock + d; };
  const react = (us: boolean, dur: number) => { moodAt = clock; moodUs = us; moodFor = dur; };
  function fly(to: { x: number; z: number; h?: number }, T: number, peak: number, then?: () => void) { B = { x0: ball.x, z0: ball.z, h0: ball.h, x1: to.x, z1: to.z, h1: to.h ?? 0, t0: clock, T: Math.max(.05, T), peak, then }; ballOn = true; }

  /** a ball coming to Dora from `from`: lands off her spot, nearer and slower after a near pass */
  function toDora(from: string, far: boolean) {
    const D = A.dora, rp = rampOf(R.touches), S = far ? RETURN.far : RETURN.near;
    const ang = rr(0, Math.PI * 2), d = rr(S.d0, S.d1) * rp.spread;
    let x = D.x + Math.cos(ang) * d, z = D.z + Math.sin(ang) * d;
    // keep it in her zone: a landing pushed back by the edge goes to the other side of her
    if (x < ZONE.x0 || x > ZONE.x1) x = D.x - Math.cos(ang) * d;
    if (z < ZONE.z0 || z > ZONE.z1) z = D.z - Math.sin(ang) * d;
    x = clamp(x, ZONE.x0, ZONE.x1); z = clamp(z, ZONE.z0, ZONE.z1);
    const T = S.T / rp.speed, n: Need = { x, z, Tc: clock + T, far, miss: null };
    const src = A[from]; act(src, 'kick', .35); sfx('kick', 1);
    ball.x = src.x; ball.z = src.z; ball.h = .45;
    need = n;
    fly({ x, z, h: .45 }, T, far ? 2.2 : 1.8, () => { if (need === n) arrive(n); });
  }
  function arrive(n: Need) {
    const D = A.dora, d = Math.hypot(D.x - n.x, D.z - n.z);
    if (d > reach()) {
      n.miss = d > reach() + .9 ? 'Too far from the ring' : 'Just outside the ring';
      act(D, 'dig', .5, n.x < D.x ? -1 : 1); say(n.miss, 1.4); sfx('whiff');
      fly({ x: n.x + (n.x - D.x) * .1, z: n.z + .1, h: 0 }, .22, 0, () => drop(n.miss!));
      return;
    }
    touch(d <= perfR() ? 2 : 1, n.far);
  }
  function touch(q: number, far: boolean) {
    const D = A.dora; need = null; R.touches++;
    if (q === 2) { R.perfect++; R.combo++; R.bestCombo = Math.max(R.bestCombo, R.combo); sfx('perfect'); say(R.combo >= 2 ? `Perfect! Combo ${R.combo}` : 'Perfect!', .7); }
    else { if (R.combo >= 2) say('Good touch. Combo over', .8); R.combo = 0; }
    const m = Math.min(MULT_MAX, 1 + Math.floor(R.combo / COMBO_STEP));
    if (m > R.mult) { say(`Combo ×${m}!`, 1.2); react(true, 1.6); sfx('cheer'); for (const k of ['rider', 'auntie']) act(A[k], 'cheer', .9); }
    R.mult = m;
    sfx('kick', q); act(D, 'kick', .28);
    ball.x = D.x; ball.z = D.z; ball.h = .45;
    fly({ x: D.x, z: D.z, h: .55 }, JUGGLE, 1.1);
    pick = { at: clock, until: clock + JUGGLE, far };
    if (R.told < 3) { R.told++; if (q !== 2 || R.combo < 2) say('Pick a pass: ← ↑ →', JUGGLE); }
    emit({ type: 'hud' });
  }
  /** Dora's pass: a near one (← or →) is worth 1, the far one (↑) 3, times the combo multiplier */
  function pass(to: string, picked: boolean) {
    const D = A.dora, T = A[to], far = to === 'uncle', S = far ? RETURN.far : RETURN.near;
    pick = null;
    const gain = S.worth * R.mult; R.score += gain; if (far) R.far++; else R.near++;
    act(D, 'pass', .4, T.x < D.x ? -1 : 1); sfx('kick', 1);
    if (!picked) say(`No pick: a safe pass to ${nameOf(to)} · +${gain}`, 1.3); else say(`${far ? 'Across to' : 'To'} ${nameOf(to)} · +${gain}`, 1);
    ball.x = D.x; ball.z = D.z; ball.h = .55;
    fly({ x: T.x, z: T.z, h: .5 }, far ? 1.0 : .8, far ? 2.4 : 1.7, () => {
      // the receiver keeps it up; sometimes it goes round the ring before it comes back to Dora
      act(T, 'kick', .35); sfx('kick', 1);
      const i = MEMBERS.findIndex((m) => m.k === to), nb = [MEMBERS[(i + 1) % 6].k, MEMBERS[(i + 5) % 6].k].filter((k) => k !== 'dora');
      if (rnd() < .35 && nb.length) {
        const k = nb[Math.floor(rnd() * nb.length)], N = A[k];
        fly({ x: N.x, z: N.z, h: .5 }, .8, 1.7, () => toDora(k, far));
      } else after(.12, () => toDora(to, far));
    });
    emit({ type: 'hud' });
  }
  function drop(why: string) {
    if (R.over) return;
    R.over = true; need = null; pick = null; R.endAt = clock;
    sfx('bounce'); sfx('groan'); react(false, 1e9);
    for (const m of MEMBERS) act(A[m.k], m.k === 'dora' || !m.front ? 'sad' : 'groan', 1e9);
    say(`${why}. It drops!`, 2);
    const best = P.raga ?? { score: 0, touches: 0, combo: 0 }, first = !P.raga;
    const coins = coinsFor(R.score), newBest = !first && R.score > best.score;
    P.coins += coins;
    P.raga = { score: Math.max(best.score, R.score), touches: Math.max(best.touches, R.touches), combo: Math.max(best.combo, R.bestCombo) };
    emit({ type: 'save' }); emit({ type: 'hud' });
    const r: RagaResult = { score: R.score, touches: R.touches, perfect: R.perfect, combo: R.bestCombo, far: R.far, near: R.near, coins, secs: R.endAt - R.startAt, newBest, first, best: { ...P.raga } };
    after(1.6, () => { R.run = false; emit({ type: 'result', r }); });
  }

  function step(dt: number) {
    clock += dt;
    if (beforeStep) beforeStep();
    if (timers.length) { const due = timers.filter((t) => t.t <= clock); if (due.length) { timers = timers.filter((t) => t.t > clock); for (const t of due) t.f(); } }
    if (B) {
      const k = Math.min(1, (clock - B.t0) / B.T), px = ball.x, pz = ball.z;
      ball.x = B.x0 + (B.x1 - B.x0) * k; ball.z = B.z0 + (B.z1 - B.z0) * k; ball.h = B.h0 + (B.h1 - B.h0) * k + B.peak * 4 * k * (1 - k);
      ball.spin += Math.hypot(ball.x - px, ball.z - pz) * 9 + .02;
      if (k >= 1) { const f = B.then; B = null; if (f) f(); }
    }
    if (pick && !R.over) {
      // only an arrow pressed after the touch picks; one held from running in does not
      // a tap is latched at once and played once the touch has had MIN_PASS to read
      const fresh = (c: PassKey) => (K[c] || tapped[c]) && !spent[c] && downAt[c] >= pick!.at;
      const key = pick.key ?? (['ArrowLeft', 'ArrowUp', 'ArrowRight'] as PassKey[]).find(fresh);
      if (key && !pick.key) { pick.key = key; spent[key] = true; }
      if (key && clock - pick.at >= MIN_PASS) pass(MEMBERS.find((m) => m.key === key)!.k, true);
      else if (!key && clock >= pick.until) pass(rnd() < .5 ? 'enzo' : 'mate', false);
    }
    const D = A.dora;
    for (const k in A) {
      const a = A[k]; let vx = 0, vz = 0;
      if (k === 'dora' && R.run && !R.over && !pick) {
        const on = (c: string) => K[c] && !spent[c];
        const kx = (on('ArrowRight') ? 1 : 0) - (on('ArrowLeft') ? 1 : 0), kz = (on('ArrowUp') ? 1 : 0) - (on('ArrowDown') ? 1 : 0);
        const planted = !!need && need.Tc - clock < PLANT && Math.hypot(D.x - need.x, D.z - need.z) <= reach();
        if (!planted && (kx || kz)) { const m = Math.hypot(kx, kz), sp = speed(); vx = kx / m * sp; vz = kz / m * sp; }
      }
      a.x = k === 'dora' ? clamp(a.x + vx * dt, ZONE.x0, ZONE.x1) : a.x; a.z = k === 'dora' ? clamp(a.z + vz * dt, ZONE.z0, ZONE.z1) : a.z;
      const v = Math.hypot(vx, vz); a.moving = v > .4; a.dist += v * dt;
      if (a.moving && Math.abs(vx) > .3 && !(a.act && clock < a.actUntil)) a.flip = vx < 0 ? -1 : 1;
    }
    if (callT && clock > callT) { call = ''; callT = 0; }
    for (const k in tapped) delete tapped[k];
  }
  let acc = 0;
  function advance(dt: number) {
    if (R.run && !R.paused) { acc += dt; while (acc >= 1 / 120) { step(1 / 120); acc -= 1 / 120; } } else acc = 0;
  }

  function poseOf(a: Actor) {
    if (a.act && clock < a.actUntil) return a.act;
    if (a.k === 'dora') { if (pick) return 'juggle'; if (a.moving) return 'run' + (1 + Math.floor(a.dist / .3) % 4); }
    return 'ready';
  }
  function view() {
    const actors: RagaActorView[] = MEMBERS.map((m) => {
      const a = A[m.k];
      return { k: m.k, spr: m.k === 'mate' ? mate().spr : m.k, front: m.front, x: a.x, z: a.z, h: 0, pose: poseOf(a), flip: a.flip,
        bob: a.moving ? 0 : Math.sin(clock * 4 + a.ph), me: m.k === 'dora' && R.run && !R.over, hm: m.k === 'mate' ? mate().hm : m.front ? 1.2 : 1.25 };
    });
    return { actors, ball: { ...ball, on: ballOn, pro: P.ball >= 1 }, t: clock };
  }
  /** the ring under the incoming ball (white reach, gold middle while Dora stands in it), and the pass labels while she picks */
  function marks() {
    const D = A.dora;
    return {
      need: need && R.run && !R.over ? { x: need.x, z: need.z, r: reach(), pr: perfR(), tl: need.Tc - clock, inW: Math.hypot(D.x - need.x, D.z - need.z) <= perfR() } : null,
      pick: pick && !R.over ? { left: pick.until - clock, of: JUGGLE, opts: MEMBERS.filter((m) => m.key).map((m) => ({ k: m.k, key: m.key!, name: nameOf(m.k), gain: (m.key === 'ArrowUp' ? RETURN.far.worth : RETURN.near.worth) * R.mult, far: m.key === 'ArrowUp', ...memberAt(m) })) } : null,
    };
  }
  function crowd() { const since = clock - moodAt; return { mood: since < moodFor ? (moodUs ? 'cheer' : 'groan') : 'watch', since }; }

  function start() {
    Object.assign(R, { run: true, paused: false, over: false, score: 0, touches: 0, perfect: 0, combo: 0, bestCombo: 0, far: 0, near: 0, mult: 1, startAt: clock, endAt: 0, told: 0 });
    timers = []; need = null; pick = null; B = null; makeActors(); moodAt = -1e9; call = ''; callT = 0;
    for (const k in spent) delete spent[k];
    for (const k in tapped) delete tapped[k];
    const U = A.uncle; ball.x = U.x; ball.z = U.z; ball.h = .5; ballOn = true;
    say('Uncle starts it. Run into the white ring', 2.2); sfx('whistle');
    after(1.2, () => toDora('uncle', false));
    emit({ type: 'hud' });
  }
  function leave() { R.run = false; R.paused = false; timers = []; need = null; pick = null; }
  function setPaused(on: boolean) { if (!R.run || R.over) return; R.paused = on; if (on) releaseKeys(); }
  // WASD is the arrows, as in a match: A and D also pick the near passes and W the far one
  const WASD: Record<string, string> = { KeyA: 'ArrowLeft', KeyD: 'ArrowRight', KeyW: 'ArrowUp', KeyS: 'ArrowDown' };
  function keyDown(code: string) { code = WASD[code] ?? code; if (!K[code]) { downAt[code] = clock; tapped[code] = true; } K[code] = true; }
  // a let-go arrow is never spent: the pick it made is already latched in `pick.key`
  function keyUp(code: string) { code = WASD[code] ?? code; K[code] = false; spent[code] = false; }
  function releaseKeys() { for (const k in K) { K[k] = false; spent[k] = false; tapped[k] = false; } }
  function snapshot() {
    const D = A.dora;
    return { run: R.run, paused: R.paused, over: R.over, clock, score: R.score, touches: R.touches, perfect: R.perfect, combo: R.combo, mult: R.mult, far: R.far, near: R.near,
      need: need && { x: need.x, z: need.z, Tc: need.Tc, far: need.far }, pick: pick && { at: pick.at, until: pick.until }, me: { x: D.x, z: D.z } };
  }
  return {
    R, P, A, events, ball, reach, perfR, nameOf,
    get clock() { return clock; }, get call() { return call; },
    set beforeStep(f: (() => void) | null) { beforeStep = f; },
    step, advance, view, marks, crowd, snapshot, start, leave, setPaused, keyDown, keyUp, releaseKeys,
  };
}
