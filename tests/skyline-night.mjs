// Skyline Guardians, Marina Bay Lights: the night sky's fireworks show in Free Flight (lib/skyline-night.ts and
// FreeFlight.tickShow), driven straight through the engine. A day flight never sees a show; at night the show is called,
// the hijackers go for the barges and fill their meters, the light trail, the finale and the photo (the hero holds still,
// posing) follow, and the stars and the Marina lights paint job are paid once. The human-delay bots (lib/skyline-ai.ts)
// must clear the whole show, help on and off; a slow player still saves barges. Seeded: the same seed plays the same show.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { NONE, TPS } from '../.checks/skyline-game.js';
import { FreeFlight, SKIES, freshFree, parseFree } from '../.checks/skyline-free.js';
import { BARGES, SHOW, SHOW_MAX, TRAIL } from '../.checks/skyline-night.js';
import { MINDS, playFree } from '../.checks/skyline-ai.js';
import { freshSuit, paintOpen } from '../.checks/skyline-suits.js';
let n = 0; const ok = (v, m) => { assert.ok(v, m); n++; };
const night = (seed = 1, assist = true, extra = {}) => new FreeFlight({ seed, assist, save: { ...freshFree(), sky: 'night', ...extra } });
const run = (g, ticks, inp = NONE, out = []) => { for (let i = 0; i < ticks; i++) out.push(...g.step(inp)); return out; };
const until = (g, f, max, out = []) => { for (let i = 0; i < max && !f(); i++) out.push(...g.step(NONE)); return f(); };

// ---- the sky and the save ----
ok(SKIES.some((k) => k.id === 'night'), 'Night is on the sky picker');
ok(freshFree().shows === 0 && parseFree(JSON.stringify({ ...freshFree(), shows: undefined })).shows === 0 && parseFree(JSON.stringify({ ...freshFree(), shows: 2 })).shows === 2, 'shows finished are saved, and an older save reads as none');
ok(SHOW_MAX === BARGES.length * SHOW.starsBarge + TRAIL.length * SHOW.starsHoop + SHOW.starsAll, 'the most a show pays is every barge, every hoop and the all-saved bonus');

// ---- a day flight never sees a show ----
{ const g = new FreeFlight({ seed: 1, assist: true, save: freshFree() }), ev = run(g, SHOW.first + 600);
  ok(!g.show && !ev.some((e) => e.k === 'show' || e.k === 'burst'), 'by day there is no show and no burst'); }

// ---- an idle hero at night: every step comes in turn, with nothing done ----
{ const g = night(1), ev = [];
  run(g, SHOW.first - 1, NONE, ev); ok(g.show?.phase === 'wait' && !ev.some((e) => e.k === 'show'), 'no show before its time');
  run(g, 2, NONE, ev); ok(g.show.phase === 'call' && ev.some((e) => e.k === 'show' && e.phase === 'call' && /Fireworks over Marina Bay/.test(e.text)), 'about 20 s after night falls, the show is announced');
  ok(g.goal().kind === 'beacon' && /fly to the bay/.test(g.goal().label), 'the marker points to the bay');
  ok(!g.event, 'and no rescue call is running against it');
  run(g, SHOW.callMin - 2, NONE, ev); ok(g.show.phase === 'call', 'the announcement stays up a moment, even close to the bay');
  ok(until(g, () => g.show.phase === 'barges', SHOW.callMax + 2, ev), 'then the drones arrive (they come whether or not the hero does)');
  const hij = g.drones.filter((d) => d.kind === 'hijack'); ok(hij.length === BARGES.length * SHOW.per.assist, `${SHOW.per.assist} hijackers to each barge (help on)`);
  ok(g.goal().kind === 'drone' && /hijackers/.test(g.goal().label), 'the marker points at the nearest hijacker');
  run(g, 12 * TPS, NONE, ev); ok(hij.every((d) => d.state === 'attack' && Math.hypot(d.x - BARGES[d.ex].x, d.z - BARGES[d.ex].z) < 5), 'they settle over their barges and start the hijack');
  ok(g.show.barges.every((b) => b.held > 0), 'and each barge\'s meter fills');
  run(g, SHOW.hijack.assist, NONE, ev); ok(g.show.barges.every((b) => b.lost) && ev.filter((e) => e.k === 'barge' && !e.saved).length === 3, 'left alone, every barge is lost');
  ok(g.show.phase === 'trail' && g.goal().kind === 'ring', 'the show goes on: the light trail');
  ok(!ev.some((e) => e.k === 'call'), 'no rescue call cut in');
  const t0 = g.t; ok(until(g, () => g.show.phase === 'finale', (SHOW.hoopWait + 2) * TRAIL.length + 4, ev) && g.t - t0 > SHOW.hoopWait * (TRAIL.length - 1), `hoops not flown are skipped in time, then the finale (${g.show.phase}, ${g.t - t0} ticks)`);
  ok(ev.some((e) => e.k === 'burst'), 'the bay fires what it can, even with no barge saved');
  run(g, SHOW.finale, NONE, ev); ok(g.show.phase === 'photo' && ev.some((e) => e.k === 'burst' && e.size >= 30), 'the finale ends on a big burst framing the skyline, then the photo');
  const at = { ...g.hero }; run(g, 30, { ...NONE, mx: 1, up: true, fire: true }, ev);
  ok(g.pose === 'photo' && Math.hypot(g.hero.x - at.x, g.hero.y - at.y, g.hero.z - at.z) < 0.01, 'through the photo the hero holds still and poses, whatever is pressed');
  run(g, SHOW.photo, NONE, ev); const done = ev.find((e) => e.k === 'showdone');
  ok(done && done.stars === 0 && done.first && g.save.shows === 1, 'the show ends: nothing saved, no stars, but the first show is counted');
  ok(ev.some((e) => e.k === 'unlock' && /Marina lights/.test(e.name)), 'and the Marina lights paint job is unlocked');
  ok(paintOpen('lights', 0, freshSuit(), g.save.shows) && !paintOpen('lights', 0, freshSuit(), 0), 'the Workshop opens it once a show is finished');
  ok(g.show.phase === 'wait' && g.show.next > SHOW.every - 60, 'the next show comes about 3 minutes later');
  { const g2 = night(1), q = []; let t0 = -1; while (t0 < 0) for (const e of g2.step(NONE)) if (e.k === 'showdone') t0 = g2.t;
    run(g2, 20 * TPS - 2, NONE, q); ok(!q.some((e) => e.k === 'call') && !g2.event, `and no call cuts in for 20 s after it, so the show's end lands (${g2.t - t0} ticks)`); }
  ok(!g.drones.some((d) => d.kind === 'hijack' && d.state !== 'defeat'), 'no hijacker is left over'); }

// ---- the sky turned to day ends the show quietly ----
{ const g = night(2); run(g, SHOW.first); ok(until(g, () => g.show.phase === 'barges', SHOW.callMax + 4), 'a show is on');
  g.save.sky = 'day'; run(g, 2); ok(!g.show && g.drones.filter((d) => d.kind === 'hijack').every((d) => d.state === 'defeat'), 'turning the sky to day ends it, its drones gone'); }

// ---- blasting the hijackers: close, beside, below and straight down all hit; a blast at nothing says it missed ----
// First-timers' blasts missed at point-blank range and from above: the aim assist measured its cone from the hero, not from
// the chase camera they aim with, and refused anything steeper than 72°, so those blasts flew off level.
{ const at = (assist, f, up, side, yaw = 0) => {
    const g = night(1, assist); run(g, SHOW.first); until(g, () => g.show.phase === 'barges', SHOW.callMax + 4); run(g, 12 * TPS);
    const d = g.drones.find((q) => q.kind === 'hijack' && q.state === 'attack'); g.drones = [d];
    const fx = -Math.sin(0), fz = -Math.cos(0), rx = Math.cos(0), rz = -Math.sin(0);
    Object.assign(g.hero, { state: 'fly', yaw, x: d.x - fx * f + rx * side, z: d.z - fz * f + rz * side, y: Math.max(0.6, d.y + up - 1) });
    const ev = run(g, 40, NONE, g.step({ ...NONE, fire: true })); return { hit: ev.some((e) => e.k === 'hit'), miss: ev.some((e) => e.k === 'miss') };
  };
  for (const assist of [true, false]) {
    const tag = assist ? 'help on' : 'help off';
    for (const [what, f, up, side] of [['1 m ahead', 1, 0, 0], ['inside arm\'s reach', 0, 0, 0], ['2 m ahead and 3 m to the side', 2, 0, 3], ['8 m straight below', 0.5, 8, 0], ['14 m below, 4 m ahead', 4, 14, 0], ['20 m below, 2 m ahead', 2, 20, 0], ['10 m below and beside', 1, 10, 3], ['25 m straight below, 4 m ahead', 4, 25, 0]])
      ok(at(assist, f, up, side).hit, `a blast at a hijacker ${what} hits it (${tag})`);
  }
  const g = night(1); Object.assign(g.hero, { state: 'fly', y: 40 }); const ev = run(g, 120, NONE, g.step({ ...NONE, fire: true }));
  const m = ev.find((e) => e.k === 'miss'); ok(m && !ev.some((e) => e.k === 'hit') && Math.hypot(m.x - g.hero.x, m.z - g.hero.z) > 20, 'a blast at nothing ends in a miss, out where it stopped'); }

// ---- seeded: the same seed plays the same show ----
{ const h = (seed) => { const g = night(seed); return createHash('sha256').update(JSON.stringify(run(g, SHOW.first + SHOW.callMax + 90 * TPS))).digest('hex').slice(0, 16); };
  ok(h(4) === h(4) && h(4) !== h(5), 'the same seed plays the same show; another seed, another'); }

// ---- the human-delay bots clear the show, help on and off ----
const SLOW = { name: 'slow', delay: [30, 34], noise: 0.3, tap: 30, beam: false, boost: false };
for (const assist of [true, false]) for (const [name, m] of [...Object.entries(MINDS), ['slow', SLOW]]) for (const seed of [1, 2, 3]) {
  const g = night(seed, assist); let res = null;
  const r = playFree(m, g, seed, (_, ev) => { const d = ev.find((e) => e.k === 'showdone'); if (d) res = d; return !!d; }, 240);
  const saved = r.events.filter((e) => e.k === 'barge' && e.saved).length, hoops = r.events.filter((e) => e.k === 'hoop').length;
  if (name === 'slow') ok(r.ok && saved >= 2, `a slow player (${assist ? 'help on' : 'help off'}, seed ${seed}) still finishes the show and saves ${saved} of 3 barges`);
  else ok(r.ok && res.stars === SHOW_MAX && g.save.stars >= SHOW_MAX && saved === 3 && hoops === TRAIL.length, `${name} (${assist ? 'help on' : 'help off'}, seed ${seed}) clears the show: 3 barges, ${hoops} hoops, ${res?.stars} stars in ${(r.ticks / TPS).toFixed(0)} s`);
}
console.log(`skyline night: ${n} checks passed`);
