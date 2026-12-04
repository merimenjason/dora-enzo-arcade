// Skyline Guardians, stage 4 (Crane rescue): a first-timer model of the worker catch. Blind first-timers failed it (one
// four times running on 04-12-2026; another only caught on the third try, by hovering under the hook and waiting), while
// the story bots, which fly straight to a spot under the worker, never missed. The testers said the same things: the
// worker falls out of the picture when you come close, the arrow flips between above and below, and you overshoot.
// So this bot plays only what is on screen, the way the polish round modelled the landing:
//  - it sees the worker only when the chase camera shows it (the camera is placed as lib/skyline-scene.ts places it);
//    otherwise all it has is the HUD's edge arrow (Above you, Below you, This way, Behind you);
//  - it sees everything `lag` ticks late (12, 20 or 28: a quick, a middling and a slow reaction);
//  - seen, it turns to the worker, matches their height and holds W until they look close; how far ahead a sprite is
//    from a chase camera is hard to judge, so each try it misjudges the distance across by a fixed few metres (up to 10: the testers "overshot many times");
//  - unseen, it keeps flying the way the arrow points (W, or a turn for Behind you); the arrow's Above / Below flips as the
//    camera tips, so it changes height only on the written cue (Higher: hold Space / Lower: hold C, within 14 m across);
//  - keys only (W, Space, C, Q/E through the page's turn easing).
// It counts catches on the first try, and tries needed (up to 4), over 100 seeds, help on and off. The scene's aids
// (the ring under the worker, the light column) are not credited: the bot sees no better with them.
//   node tests/skyline-catch.mjs           check (npm test)
//   node tests/skyline-catch.mjs --print   print the table only
import assert from 'node:assert/strict';
const { SkylineGame, NONE, TurnEase, BODY_Y, rng, wrap, fwdOf } = await import(process.env.ENGINE || '../.checks/skyline-game.js');

// the chase camera: 9 m behind and 3.2 m above the body, rising 3 m and aiming 6 m lower (eased, 2.5 a second) while C is
// held or the worker is below within 30 m; 62 degrees tall, 16:9
const CAM_BACK = 9, CAM_UP = 3.2, TAN = Math.tan((31 * Math.PI) / 180), ASPECT = 16 / 9;
function onScreen(h, look, px, py, pz) {
  const [fx, fz] = fwdOf(h.yaw), cy = h.y + BODY_Y, c = [h.x - fx * CAM_BACK, cy + CAM_UP + look * 3, h.z - fz * CAM_BACK];
  const f = [h.x + fx * 8 - c[0], cy + 1.2 - look * 6 - c[1], h.z + fz * 8 - c[2]], n = Math.hypot(...f); f[0] /= n; f[1] /= n; f[2] /= n;
  const rn = Math.hypot(f[0], f[2]), r = [-f[2] / rn, 0, f[0] / rn], u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const v = [px - c[0], py - c[1], pz - c[2]], z = v[0] * f[0] + v[1] * f[1] + v[2] * f[2];
  if (z < 0.5) return { on: false, behind: true, up: v[1] > 0 };
  const sx = (v[0] * r[0] + v[2] * r[2]) / (z * TAN * ASPECT), sy = (v[0] * u[0] + v[1] * u[1] + v[2] * u[2]) / (z * TAN);
  // the worker is a small sprite: it reads once it is inside the frame and clear of the goal box on top and the key strip below
  return { on: Math.abs(sx) < 0.92 && sy < 0.7 && sy > -0.8, behind: false, up: sy > 0 };
}

const DEPTH = Number(process.env.DEPTH || 10), K = 1 - Math.exp(-2.5 / 60);
function firstTimer(lag, seed) {
  const r = rng(seed * 977 + lag), past = [], ease = new TurnEase(); let err = null, wob = 0, look = 0, down = false;
  return (g) => {
    const h = g.hero, w = g.worker, q = g.goal(), below = q.kind === 'worker' && q.y < h.y - 2 && Math.hypot(q.x - h.x, q.z - h.z) < 30;
    look += (((down && h.state !== 'stand') || below ? 1 : 0) - look) * K;
    const sc = onScreen(h, look, q.x, q.y, q.z);
    past.push({ state: w.state, gx: q.x, gy: q.y, gz: q.z, carrying: g.carrying, x: h.x, y: h.y, z: h.z, yaw: h.yaw, sc });
    if (past.length > 120) past.shift();
    const s = past[Math.max(0, past.length - 1 - lag)], inp = { ...NONE };
    down = false;
    if (h.state === 'stand') { inp.up = true; return inp; }
    if (h.state !== 'fly') return inp;
    if (s.state === 'fall' && err === null) err = (r() * 2 - 1) * DEPTH;
    if (s.state !== 'fall') err = null;
    if (g.t % 40 === 0) wob = (r() * 2 - 1) * 0.12;
    const dx = s.gx - s.x, dz = s.gz - s.z, flat = Math.hypot(dx, dz), dy = s.gy - (s.y + BODY_Y);
    const turn = wrap(Math.atan2(-dx, -dz) + wob - s.yaw);
    let t = 0; if (Math.abs(turn) > 0.1) t = turn > 0 ? -1 : 1; inp.turn = ease.step(t);
    if (s.carrying) {
      inp.mx = Math.abs(turn) < 0.6 && flat > 2 ? 1 : 0; if (dy > 1) inp.up = true; else if (dy < -1) inp.down = true;
      if (flat < 3) { inp.down = true; inp.up = false; inp.mx = 0; }
    } else if (s.sc.on) {
      inp.mx = Math.abs(turn) < 0.6 && flat + (err ?? 0) > 1.6 ? 1 : 0;
      if (dy > 1) inp.up = true; else if (dy < -1) inp.down = true;
    } else if (!s.sc.behind) {
      // the small edge arrow flips between Above and Below as the camera tips, so height is changed only on the HUD's
      // written cue, which shows within 14 m across ("Higher: hold Space", "Lower: hold C")
      inp.mx = Math.abs(turn) < 0.6 ? 1 : 0;
      const above = s.gy - (s.y + 1); if (flat < 14 && above > 6) inp.up = true; else if (flat < 14 && above < -6) inp.down = true;
    }
    down = inp.down;
    return inp;
  };
}

export function catchStats(lag, assist, N = 100) {
  let first = 0, tries = 0, never = 0, secs = 0;
  for (let seed = 1; seed <= N; seed++) {
    const g = new SkylineGame({ seed, assist, stage: 3 }); g.begin(3, true); const bot = firstTimer(lag, seed);
    let misses = 0, caught = false;
    while (g.t < 240 * 60 && misses < 4) {
      const ev = g.step(bot(g));
      if (ev.some((e) => e.k === 'splash')) misses++;
      if (ev.some((e) => e.k === 'catch')) { caught = true; break; }
      if (g.failed) break;
    }
    if (caught && misses === 0) first++; if (!caught) never++; tries += caught ? misses + 1 : 5; secs += g.stageT / 60;
  }
  return { first, never, tries: tries / N, secs: secs / N };
}

const rows = [];
for (const assist of [true, false]) for (const lag of [12, 20, 28]) rows.push({ assist, lag, ...catchStats(lag, assist) });
console.log('stage 4 worker catch, first-timer model (100 seeds):');
for (const x of rows) console.log(`  help ${x.assist ? 'on ' : 'off'} ${x.lag}-tick reaction: caught first try ${x.first}/100, not caught in 4 tries ${x.never}, tries ${x.tries.toFixed(2)}, ${x.secs.toFixed(1)} s`);
if (!process.argv.includes('--print')) {
  for (const x of rows) {
    if (x.assist) assert.ok(x.first >= 95, `help on, ${x.lag}-tick reaction: a first-timer catches the worker first try at least 95 times in 100 (${x.first})`);
    else assert.ok(x.first >= 75, `help off, ${x.lag}-tick reaction: at least 75 in 100 first try (${x.first})`);
    assert.ok(x.never <= (x.assist ? 0 : 5), `nobody is stuck for four tries (help ${x.assist ? 'on' : 'off'}, ${x.lag}: ${x.never})`);
  }
  console.log('skyline catch: a first-timer catches the worker');
}
