// The Ship bot: clears the whole game from newGame() through the real Ship.step() input API only (no warps, no state
// pokes; it reads the engine like a player reads the screen). Movement inside a room comes from the nav planner
// (lib/the-ship-nav.ts), replayed frame for frame and replanned whenever the body drifts off the plan (knockback, a
// fall, a swap). Rooms come from G.goal() and G.nextSide(). Foes and bosses are perceived 12 steps (200 ms) late and
// keys are pressed with a small jitter. Run by `npm test` with --quick.
//   node tests/the-ship-bot.mjs [--quick] [--seeds N] [--no-assist] [--verbose]
import { Ship, NOINP, BH, cloneBody } from '../.checks/the-ship-game.js';
import { plan, simulate, ACTS, inpOf } from '../.checks/the-ship-nav.js';
import { AREA } from '../.checks/the-ship-world.js';

const LATE = 12, CAP = 100000;
const I = (o = {}) => ({ ...NOINP, ...o });
const mulberry = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

export function runBot({ seed = 1, assist = true, verbose = false, maxMin = 120 } = {}) {
  const rnd = mulberry(seed * 7919 + 13);
  const G = new Ship(seed); G.settings.assist = assist; G.newGame();
  const st = { frames: 0, hurt: 0, ko: 0, falls: 0, deep: 0, plans: 0, planMs: 0, replans: 0, area: {}, bosses: {} };
  const hist = [];
  const log = (...a) => { if (verbose) console.log(`[${(st.frames / 60).toFixed(1)}s ${G.room} ${G.lead}]`, ...a); };

  /* ── perception: what the player saw 200 ms ago ── */
  const look = () => hist.push({
    room: G.room,
    boss: G.boss ? { id: G.boss.id, st: G.boss.st, x: G.boss.x, y: G.boss.y, hp: G.boss.hp, beamX: G.boss.beamX, ax: G.boss.ax, ay: G.boss.ay, dead: G.boss.dead } : null,
    foes: G.foes.filter((f) => !f.dead && f.hp > 0).map((f) => ({ kind: f.kind, x: f.x, y: f.y, st: f.st })),
    drops: G.drops.map((d) => ({ x: d.x, y: d.y, st: d.st })),
  });
  const seen = () => { const p = hist[hist.length - 1 - LATE]; return p && p.room === G.room ? p : null; };

  /* ── one engine step ── */
  function step(inp) {
    G.step(inp); st.frames++;
    const a = G.def.area; st.area[a] = (st.area[a] ?? 0) + 1;
    if (G.boss && !G.boss.dead) st.bosses[G.boss.id] = (st.bosses[G.boss.id] ?? 0) + 1;
    for (const e of G.events) {
      if (e === 'hurt') st.hurt++;
      if (e === 'ko') { st.ko++; log('KO'); }
      if (e === 'fall') st.falls++;
    }
    if (G.events.includes('deny') && G.msg.startsWith('Too deep')) st.deep++;
    look(); if (hist.length > 64) hist.shift();
  }

  /* ── helpers that yield inputs ── */
  function* wait(n) { for (let k = 0; k < n; k++) yield I(); }
  function* jitter(lo = 2, hi = 9) { yield* wait(lo + Math.floor(rnd() * (hi - lo))); }
  const settled = () => G.b.ground && G.b.mode === 'norm' && !G.riding && !G.ring && !G.zip && G.hurt <= 0 && G.work <= 0;
  function* untilSettled(max = 300) { for (let k = 0; k < max && !settled(); k++) yield I(); }
  function* swapTo(who) {
    for (let tries = 0; G.lead !== who && tries < 5; tries++) { yield* untilSettled(); yield* jitter(); yield I({ swap: true }); yield I(); }
  }
  function world() {
    const open = {}; for (const s of ['L', 'R', 'U', 'D']) open[s] = !!G.neighbour(G.room, s);
    return { grid: G.grid, vehs: G.vehs, rings: G.rings, swim: G.canSwim(), trolley: !!G.ab.trolley, gondola: !!G.ab.gondola, line: !!G.ab.line && G.lead === 'dora', open, vehEnd: (v, e) => G.vehPosAt(v, e ? v.len : 0) };
  }
  const off = (a, b) => !a || Math.abs(a.x - b.x) > 1.5 || Math.abs(a.y - b.y) > 1.5 || a.mode !== b.mode;

  /* foes close enough to swing at (as last seen) */
  function threat() {
    const p = seen(); if (!p) return null; const b = G.b;
    let best = null, bd = 1e9;
    for (const f of p.foes) {
      const dx = Math.abs(f.x - b.x);
      const level = f.kind === 'gull' ? f.y > b.y - BH - 50 && f.y < b.y + 10 : Math.abs(f.y - b.y) < 40;
      if (level && dx < 82 && dx < bd) { bd = dx; best = f; }
    }
    return best;
  }
  function* fight() {
    for (let k = 0; k < 360; k++) {
      const f = threat(); if (!f || !settled()) return;
      const dir = Math.sign(f.x - G.b.x) || G.b.face;
      if (dir !== G.b.face) { yield I(dir < 0 ? { l: true } : { r: true }); continue; }
      if (G.prompt === 'X: fire the line') { yield walk(dir); continue; }   // not in reach yet: X would fire the line, so close in
      if (G.prompt) return;                     // X would work a machine or a vehicle here: keep walking
      if (G.atk <= 0) { yield* jitter(0, 5); yield I({ act: true }); }
      yield I();
    }
  }

  /* ── follow a plan: act steps replayed frame for frame, macros by hand ── */
  function* exec(steps, W0, room) {
    for (const s of steps) {
      if (s.k === 'act') {
        if (settled() && threat() && (!G.prompt || G.prompt === 'X: fire the line')) { yield* fight(); return; }
        if (settled() && G.b.vy === 0 && rnd() < 0.06) yield* wait(1 + Math.floor(rnd() * 3));   // a human pause, only while standing
        const exp = simulate(W0, cloneBody(G.b), ACTS[s.a]);
        for (let f = 0; f < 8; f++) { yield inpOf(ACTS[s.a], f); if (G.room !== room) return; }
        if (!exp || exp.out || off(exp.b, G.b)) { st.replans++; return; }
      } else if (s.k === 'veh') {
        const v = G.vehs.find((x) => x.id === s.id);
        let k = 0;
        while (G.nearVeh() !== v) { yield I(); if (++k > 900 || G.room !== room) return; }
        yield* jitter(); yield I({ act: true });
        k = 0; while (G.riding && G.riding.moving) { yield I(); if (++k > 3000) return; }
        if (!G.riding) return;
        yield* jitter();
        yield s.leave === 'jump' ? I({ jumpP: true, jump: true }) : I(s.dir < 0 ? { l: true } : { r: true });
        return;
      } else if (s.k === 'ring') {
        yield* jitter(1, 6);
        yield I({ ...(s.dir < 0 ? { l: true } : { r: true }), act: true });
        let k = 0; while (G.zip && k++ < 200) yield I();
        return;
      } else if (s.k === 'drop') { yield I({ d: true }); return; }
      else if (s.k === 'jumpoff') { yield I({ jumpP: true, jump: true }); return; }
    }
  }
  /** walk/climb/swim/ride until goal(body, out) holds; returns when it does, or when the room changes */
  function* go(goal, label) {
    const room = G.room; let fails = 0;
    for (let n = 0; ; n++) {
      if (G.room !== room) return 'room';
      if (G.zip || G.hurt > 0 || G.work > 0) { yield I(); continue; }
      if (!G.ring && !G.riding && goal(G.b, '')) return 'ok';
      if (G.riding) { yield I({ jumpP: true, jump: true }); continue; }
      const W0 = world(), t0 = performance.now();
      const res = plan(W0, cloneBody(G.b), goal, CAP, G.ring);
      st.plans++; st.planMs += performance.now() - t0;
      if (!res.ok) {
        if (++fails > 8) throw new Error(`no plan in ${G.room} to ${label} from ${Math.round(G.b.x)},${Math.round(G.b.y)} ${G.b.mode}${G.ring ? ' hanging' : ''} (${res.nodes} nodes)`);
        yield* wait(20 + Math.floor(rnd() * 20)); continue;
      }
      if (!res.steps.length) return 'ok';
      yield* exec(res.steps, W0, room);
    }
  }

  /* ── stage actions ── */
  const thing = (k, f = () => true) => G.grid.things.find((t) => t.k === k && f(t));
  const nearThing = (th) => (b) => {
    if (!b.ground || b.mode !== 'norm') return false;
    if (th.k === 'D') {
      let r1 = th.r; while (r1 + 1 < 18 && G.grid.t[r1 + 1][th.c] === 'D') r1++;
      const left = th.c * 40, right = left + 40;
      return b.y > th.r * 40 && b.y <= (r1 + 1) * 40 + 2 && (Math.abs(b.x - left) < 26 || Math.abs(b.x - right) < 26);
    }
    if (th.k === 'V' || th.k === 'E') return Math.abs(th.x - b.x) < 36 && Math.abs(th.y - (b.y - 20)) < 47;
    return Math.abs(th.x - b.x) < 26 && th.y > b.y - BH - 20 && th.y < b.y + 6;
  };
  function* work(th) {
    if (G.lead !== 'enzo') { if ((yield* go(nearThing(th), `${th.k}${th.c}`)) === 'room') return; yield* swapTo('enzo'); }
    if ((yield* go(nearThing(th), `${th.k}${th.c}`)) === 'room') return;
    yield* jitter(); yield I({ act: true });
    let k = 0; while ((G.work > 0 || G.peel) && k++ < 600) yield I();
    log('worked', th.k, th.id);
  }
  function* pick(th) { yield* go(nearThing(th), `pick ${th.k}`); yield* wait(2); }
  const walk = (dx) => I(dx < 0 ? { l: true } : dx > 0 ? { r: true } : {});
  function* walkTo(x, tol = 6, max = 240) { for (let k = 0; k < max && Math.abs(G.b.x - x) > tol; k++) yield walk(Math.sign(x - G.b.x)); }
  function* faceAndSwing(dir) {
    if (G.b.face !== dir) yield walk(dir);
    if (G.atk <= 0 && settled()) { yield* jitter(0, 4); yield I({ act: true }); }
    yield I();
  }

  /* ── bosses ── */
  const bossOn = (room) => G.room === room && G.boss;
  function* keeper() {
    // wait on a side ledge (she can't reach it); she charges into the wall below; drop down and swing while she is dizzy
    const room = G.room;
    while (bossOn(room)) {
      if (G.boss.dead > 0 || !settled()) { yield I(); continue; }
      const p = seen(), B = p?.boss;
      if (B && B.st === 'stun') {
        const left = B.x < 640, fx = left ? 188 : 1092;
        if (Math.abs(G.b.x - fx) > 30 || G.b.y !== 640) { yield* go((b) => b.ground && b.y === 640 && Math.abs(b.x - fx) < 24, 'keeper floor'); continue; }
        yield* faceAndSwing(left ? -1 : 1);
        continue;
      }
      const onLedge = G.b.y === 520 && (G.b.x < 230 || G.b.x > 1050);
      if (onLedge) { yield I(); continue; }
      const lx = (B ? B.x : G.boss.x) > 640 ? 140 : 1140;
      yield* go((b) => b.ground && b.y === 520 && Math.abs(b.x - lx) < 60, 'keeper ledge');
    }
  }
  function* crane() {
    const room = G.room;
    while (bossOn(room)) {
      if (G.boss.dead > 0 || !settled()) { yield I(); continue; }
      const B = seen()?.boss; if (!B) { yield I(); continue; }
      const dx = B.x - G.b.x;
      if (B.st === 'aim' || B.st === 'slam') {
        if (Math.abs(dx) > 125) { yield I(); continue; }
        let dir = dx > 0 ? -1 : 1;
        if (G.b.x < 160) dir = 1; else if (G.b.x > 1120) dir = -1;
        yield walk(dir); continue;
      }
      if (B.st === 'open') { if (Math.abs(dx) > 95) yield walk(Math.sign(dx)); else yield* faceAndSwing(Math.sign(dx) || 1); continue; }
      // tracking: stay mid-terrace, well away from the exit
      if (G.b.x > 1100) yield walk(-1); else if (G.b.x < 160) yield walk(1); else yield I();
    }
  }
  function* motor() {
    const room = G.room;
    yield* swapTo('enzo');
    while (bossOn(room)) {
      if (G.boss.dead > 0 || !settled()) { yield I(); continue; }
      const p = seen(); if (!p?.boss) { yield I(); continue; }
      const danger = p.drops.filter((d) => d.st !== 'up' && Math.abs(d.x - G.b.x) < 55 + 12 + 14);
      if (danger.length) { const d = danger[0]; let dir = G.b.x >= d.x ? 1 : -1; if (G.b.x > 1180) dir = -1; if (G.b.x < 140) dir = 1; yield walk(dir); continue; }
      if (p.boss.st === 'brake') { if (Math.abs(G.b.x - 312) > 8) yield walk(Math.sign(312 - G.b.x)); else yield* faceAndSwing(-1); continue; }
      if (G.lead !== 'enzo') { yield* swapTo('enzo'); continue; }
      // wait in the middle of the room, out of the motor's corner
      if (Math.abs(G.b.x - 620) > 160) yield walk(Math.sign(620 - G.b.x)); else yield I();
    }
  }
  function* bridge() {
    const room = G.room, beamV = assist ? 520 : 700, home = 700;
    while (bossOn(room)) {
      if (G.boss.dead > 0) { yield I(); continue; }
      if (!settled()) { yield I({ jump: true }); continue; }
      const p = seen(), B = p?.boss; if (!B) { yield I(); continue; }
      if (B.st === 'sweep' && B.beamX > 0) {
        const pred = B.beamX + beamV * LATE / 60, gap = G.b.x - pred;
        if (gap > -45 && gap < 95) { yield* jitter(0, 3); yield I({ jumpP: true, jump: true }); continue; }
        yield I(); continue;
      }
      if (threat()) { yield* fight(); continue; }
      if (B.st === 'peer') { if (Math.abs(G.b.x - 398) > 8) yield walk(Math.sign(398 - G.b.x)); else yield* faceAndSwing(-1); continue; }
      if (Math.abs(G.b.x - home) > 10) yield walk(Math.sign(home - G.b.x)); else yield I();
    }
  }
  function* winch() {
    const room = G.room, spot = 990;
    while (bossOn(room)) {
      if (G.boss.dead > 0 || !settled()) { yield I(); continue; }
      const B = seen()?.boss; if (!B) { yield I(); continue; }
      if (Math.abs(G.b.x - spot) > 10) {
        // cross the deck behind the anchor: wait while it is low and near the way
        const low = B.st === 'swing' && B.ay > 470 && B.ax > Math.min(G.b.x, spot) - 140 && B.ax < Math.max(G.b.x, spot) + 140;
        if (low && Math.abs(B.ax - G.b.x) < 260) { yield I(); continue; }
        yield walk(Math.sign(spot - G.b.x)); continue;
      }
      if (B.st === 'bite') { if (G.lead !== 'dora') { yield* swapTo('dora'); continue; } yield* faceAndSwing(1); continue; }
      if (B.st === 'clutch') { if (G.lead !== 'enzo') { yield* swapTo('enzo'); continue; } yield* faceAndSwing(1); continue; }
      if (G.lead !== 'dora') { yield* swapTo('dora'); continue; }
      yield I();
    }
  }
  const BOSS = { keeper, crane, motor, bridge, winch };

  function* stage() {
    const r = G.room;
    if (G.boss) { if ((yield* go((b) => b.ground && b.mode === 'norm', 'stand')) === 'room') return; return yield* BOSS[G.boss.id](); }
    if (r === 's2') return yield* work(thing('V'));
    if (r === 's3') return yield* work(thing('D', (t) => t.r === 9));
    if (['s4', 't1e', 't2e', 't3e'].includes(r) && !G.woke[G.def.area]) return yield* work(thing('E'));
    if (r === 'p5') return yield* (G.woke.sky ? pick(thing('!')) : work(thing('E')));
    if (r === 'p2') return yield* pick(thing('!'));
    yield I();
  }
  function* main() {
    for (;;) {
      if (G.lead === 'enzo' && !G.boss && settled()) yield* swapTo('dora');
      const g = G.goal();
      if (G.room !== g.room) {
        const side = G.nextSide();
        if (!side) throw new Error(`no route from ${G.room} to ${g.room}`);
        const exit = (b, out) => out === side;
        // a shut hatch or gate in the way: the player sees it and gets Enzo to open it
        if (!plan(world(), cloneBody(G.b), exit, CAP, G.ring).ok) {
          const shut = G.grid.things.find((t) => (t.k === 'D' && !G.opened[t.id] && G.grid.t[t.r - 1]?.[t.c] !== 'D') || (t.k === 'V' && !G.opened[t.id]));
          if (shut) { log('opening', shut.id, 'to reach', side); yield* work(shut); continue; }
        }
        yield* go(exit, `exit ${side}`);
        continue;
      }
      yield* stage();
    }
  }

  /* ── the driver: dialogue and cutscenes are read and skipped with Space, everything else asks the bot ── */
  const gen = main(), LIMIT = maxMin * 3600;
  let read = 0, error = null;
  try {
    while (!G.done) {
      if (st.frames > LIMIT) throw new Error(`out of time in ${G.room}: ${G.goal().text}`);
      if (G.cut || G.talk) { if (read <= 0) read = 25 + Math.floor(rnd() * 35); read--; step(read === 0 ? I({ jumpP: true, jump: true }) : I()); continue; }
      if (G.peel || G.ko > 0 || G.revive > 0) { step(I()); continue; }
      const r = gen.next(); if (r.done) throw new Error('bot stopped');
      step(r.value);
    }
  } catch (e) { error = e; }
  return { ok: G.done && !error, error, st, G, time: G.time, mins: st.frames / 3600 };
}

const fmt = (f) => `${(f / 60).toFixed(0)}s`;
if (import.meta.url === `file://${process.argv[1]}`) {
  const quick = process.argv.includes('--quick'), verbose = process.argv.includes('--verbose');
  const arg = (k, d) => { const i = process.argv.indexOf(k); return i < 0 ? d : process.argv[i + 1]; };
  const runs = [];
  const seeds = +arg('--seeds', quick ? 1 : 3);
  for (let s = 1; s <= seeds; s++) runs.push({ seed: s, assist: !process.argv.includes('--no-assist') });
  if (!quick && !process.argv.includes('--no-assist')) runs.push({ seed: 1, assist: false, info: true });
  let fail = false;
  for (const o of runs) {
    const t0 = performance.now();
    const r = runBot({ ...o, verbose, maxMin: +arg('--max-min', 120) });
    const wall = ((performance.now() - t0) / 1000).toFixed(1);
    const s = r.st;
    console.log(`the-ship bot seed ${o.seed}, assist ${o.assist ? 'on' : 'off'}: ${r.ok ? 'CLEARED' : 'FAILED'} in ${r.mins.toFixed(1)} sim min (${Math.round(r.time)} s of play outside dialogue), wall ${wall} s`);
    console.log(`  hits taken ${s.hurt}, KOs ${s.ko}, falls ${s.falls}, too-deep ${s.deep}; ${s.plans} plans (${(s.planMs / 1000).toFixed(1)} s), ${s.replans} replans`);
    console.log(`  areas: ${Object.entries(s.area).map(([a, f]) => `${AREA[a].short} ${fmt(f)}`).join(', ')}`);
    console.log(`  bosses: ${Object.entries(s.bosses).map(([b, f]) => `${b} ${fmt(f)}`).join(', ')}`);
    if (!r.ok) { console.log(`  stuck: ${r.error?.message ?? 'not done'} | goal: ${r.G.goal().text}`); if (!o.info) fail = true; }
  }
  if (fail) { console.log('the-ship bot: FAILED'); process.exit(1); }
  console.log('the-ship bot: the whole game clears with assist on');
}
