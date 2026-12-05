// Skyline Guardians bots: a casual player, reacting a quarter of a second late with shaky aim, clears all five stages,
// with help on and with it off; a steady one too, faster. A bot that never dodges still beats the crane-mech with help on
// but is knocked out with help off, so the red warnings matter. --quick runs fewer seeds (npm test).
import assert from 'node:assert/strict';
import { MINDS, RECKLESS, playRun } from '../.checks/skyline-ai.js';
import { STAGES, HERO_CLIPS, SUIT_POSES, NIGHT_POSES } from '../.checks/skyline-game.js';
const N = process.argv.includes('--quick') ? 5 : 20;
const poses = new Set();
for (const assist of [true, false]) for (const [k, m] of Object.entries(MINDS)) {
  const rs = Array.from({ length: N }, (_, i) => playRun(m, i + 1, { assist })); rs.forEach((r) => r.seenPoses.forEach((p) => poses.add(p)));
  const wins = rs.filter((r) => r.won).length, secs = rs.map((r) => r.ticks / 60), fails = rs.reduce((a, r) => a + r.fails, 0);
  const per = STAGES.map((_, s) => Math.round(rs.reduce((a, r) => a + (r.stageTicks[s] ?? 0), 0) / N / 60));
  console.log(`${assist ? 'help on ' : 'help off'} ${k.padEnd(7)} wins ${wins}/${N} fails ${fails} avg ${Math.round(secs.reduce((a, b) => a + b) / N)}s worst ${Math.round(Math.max(...secs))}s per stage ${per.join('/')}s`);
  assert.equal(wins, N, `${k} (help ${assist ? 'on' : 'off'}) clears all five stages every time`);
  assert.ok(Math.max(...secs) < 6 * 60, `${k}: a run takes under six minutes`);
  if (k === 'steady') assert.ok(per.every((s) => s >= 5), 'every stage takes some doing');
}
const on = playRun(RECKLESS, 1, { assist: true, stage: 4 }, 400), off = playRun(RECKLESS, 1, { assist: false, stage: 4 }, 400);
console.log(`never dodging the crane-mech: help on won ${on.won} (hit ${on.hits}), help off won ${off.won} (hit ${off.hits}, ${off.fails} knock-outs)`);
assert.ok(on.won && on.hits > 0, 'with help on, a player who never dodges still wins, bruised');
assert.ok(!off.won && off.fails > 0, 'with help off, never dodging gets you knocked out');
// a first-timer who sees each red warning most of a second late (45 to 50 ticks) still beats the crane-mech with help on
const SLOW = { name: 'slow', delay: [45, 50], noise: 0.3, tap: 30, beam: false, boost: false };
const slow = Array.from({ length: N }, (_, i) => playRun(SLOW, i + 1, { assist: true, stage: 4 }, 400));
console.log(`a slow first-timer against the crane-mech (help on): won ${slow.filter((r) => r.won).length}/${N}, knock-outs ${slow.map((r) => r.fails).join(',')}, hits ${slow.map((r) => r.hits).join(',')}`);
assert.ok(slow.every((r) => r.won && r.fails === 0), 'a slow first-timer beats the crane-mech with help on, first try');
// the four suit powers have their poses checked in tests/skyline-suits.mjs; these bots fly without a suit
const missing = Object.keys(HERO_CLIPS).filter((p) => !poses.has(p) && !SUIT_POSES.includes(p) && !NIGHT_POSES.includes(p) && !['back', 'strafeL', 'strafeR', 'switch', 'ko', 'recover', 'hurt'].includes(p));
assert.deepEqual(missing, [], 'the bots use every flying pose');
// a fully upgraded suit (faster thrusters, more cells, every power worn but never used) still clears the story every time
{
  const { freshSuit } = await import('../.checks/skyline-suits.js');
  const FULL = { ...freshSuit(), owned: { thrusters: 3, armour: 2, cells: 2, shield: 1, tractor: 1, pods: 1, dash: 1 }, trained: ['shield', 'tractor', 'pods', 'dash'] };
  for (const assist of [true, false]) { const rs = Array.from({ length: N }, (_, i) => playRun(MINDS.casual, i + 1, { assist, suit: FULL })); const w = rs.filter((r) => r.won).length; console.log(`help ${assist ? 'on ' : 'off'} casual, full suit: wins ${w}/${N}, avg ${Math.round(rs.reduce((a, r) => a + r.ticks, 0) / N / 60)}s`); assert.equal(w, N, 'a full suit never stops the casual bot clearing the story'); }
}
// the page eases Q/E and the arrow keys in over 7 ticks (TurnEase): the casual bot through that easing still clears every
// stage, no slower than a few seconds a run on average, with help on and off
for (const assist of [true, false]) {
  const raw = Array.from({ length: N }, (_, i) => playRun(MINDS.casual, i + 1, { assist })), ez = Array.from({ length: N }, (_, i) => playRun(MINDS.casual, i + 1, { assist }, 1500, true));
  const avg = (rs) => rs.reduce((a, r) => a + r.ticks, 0) / rs.length / 60, w = ez.filter((r) => r.won).length;
  console.log(`help ${assist ? 'on ' : 'off'} casual, eased turning: wins ${w}/${N}, avg ${Math.round(avg(ez))}s (unbuffered ${Math.round(avg(raw))}s), fails ${ez.reduce((a, r) => a + r.fails, 0)}`);
  assert.equal(w, N, 'eased turning: the casual bot clears all five stages every time');
  assert.ok(avg(ez) <= avg(raw) + 10, 'eased turning costs at most ten seconds a run');
}
console.log('skyline bot: casual and steady clear every stage');

// Free Flight: the same human-delay bots (12 to 15 ticks late, shaky aim) clear every kind of event from wherever it is
// called (anywhere in each of the five districts in turn), and every ring course from a run-up, with help on and off; and a
// long free flight never fails.
const { FreeFlight, EVENT_KINDS, COURSES } = await import('../.checks/skyline-free.js');
// (the districts in play: a new one joins the rotation once it is ready)
const DISTRICTS = (await import('../.checks/skyline-districts.js')).liveDistricts();
const { insideSolid } = await import('../.checks/skyline-game.js');
const { playFree } = await import('../.checks/skyline-ai.js');
const { rng, NONE } = await import('../.checks/skyline-game.js');
const M = process.argv.includes('--quick') ? 5 : 15;
for (const assist of [true, false]) for (const [k, m] of Object.entries(MINDS)) {
  const row = [];
  for (const kind of EVENT_KINDS) {
    const secs = [];
    for (let s = 1; s <= M; s++) {
      const r = rng(s * 17 + 3), g = new FreeFlight({ seed: s, assist }), B = DISTRICTS[s % DISTRICTS.length].bounds; g.step(NONE);
      let x, y, z; do { x = B.x0 + 10 + r() * (B.x1 - B.x0 - 20); y = 10 + r() * 50; z = B.z0 + 10 + r() * (B.z1 - B.z0 - 20); } while (insideSolid(x, y + 1, z, 1.5, g.solids));
      Object.assign(g.hero, { x, y, z, yaw: r() * 6.28, state: 'fly', pad: null, left: null }); g.drones = []; g.event = null; g.gap = 1e9;
      const e = g.spawn(kind), out = playFree(m, g, s, (_, ev) => ev.some((x) => x.k === 'done' || x.k === 'missed'), 120);
      assert.ok(out.ok && out.events.some((x) => x.k === 'done' && x.kind === kind), `${k} (help ${assist ? 'on' : 'off'}) clears the ${kind} event at ${e.where} (seed ${s}, from ${x.toFixed(0)},${y.toFixed(0)},${z.toFixed(0)})`);
      secs.push(out.ticks / 60);
    }
    assert.ok(Math.max(...secs) <= 60, `${kind}: every one takes under a minute`);
    row.push(`${kind} ${Math.round(secs.reduce((a, b) => a + b) / M)}s`);
  }
  for (const c of COURSES) {
    const times = [];
    for (let s = 1; s <= Math.ceil(M / 2); s++) {
      const g = new FreeFlight({ seed: s, assist }); const [x, y, z] = c.hoops[0]; g.step(NONE); g.event = null; g.drones = []; g.gap = 1e9; g.guide = c.id;
      Object.assign(g.hero, { x: x - 40, y, z: z + 20 * (s % 2 ? 1 : -1), state: 'fly', pad: null, left: null });
      const out = playFree(m, g, s, (_, ev) => ev.some((q) => q.k === 'finish' || q.k === 'quit'), 120), f = out.events.find((q) => q.k === 'finish');
      assert.ok(f, `${k} (help ${assist ? 'on' : 'off'}) finishes the ${c.name} (seed ${s})`); times.push(f.ticks / 60);
    }
    row.push(`${c.id} ${(times.reduce((a, b) => a + b) / times.length).toFixed(1)}s (par ${c.par})`);
  }
  console.log(`free ${assist ? 'help on ' : 'help off'} ${k.padEnd(7)} ${row.join(' · ')}`);
}
{
  // ten minutes of the casual bot in Free Flight from the start: it takes what comes, never fails, and the events keep coming
  const g = new FreeFlight({ seed: 3 }), out = playFree(MINDS.casual, g, 3, () => false, process.argv.includes('--quick') ? 300 : 600);
  const done = out.events.filter((e) => e.k === 'done').length, missed = out.events.filter((e) => e.k === 'missed').length, kinds = new Set(out.events.filter((e) => e.k === 'done').map((e) => e.kind));
  console.log(`free flight, casual bot for ${Math.round(out.ticks / 60)} s: ${done} events done, ${missed} missed, kinds ${[...kinds].join(', ')}, ${g.save.stars} stars, ${g.save.tokens.length} tokens, ${g.save.roofs.length} rooftops`);
  assert.ok(!g.failed && done >= 8 && kinds.size >= 4, 'a long free flight never fails and keeps the bot busy');
}
console.log('skyline bot: free flight events and courses cleared');
