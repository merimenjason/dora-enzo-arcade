// Jong engine tests: the stages (each one line of poles to the lettuce, what each stage adds, heights, hops and big leaps),
// the count-in, determinism, a hop on the beat (perfect and good, landing on the next beat), late and early presses as
// stumbles that never drop the lion off the pole, the wide and strict windows, big leaps (solo Enzo always on the beat,
// two players needing both keys on one beat), orders (the crowd's calls and the firecrackers: the only thing that counts
// while up, one key for both, they outlast jumps and waiting), standing still costing nothing, the score, streak and
// three lanterns, the lettuce finale to the bow, every dancer state on its own clip and every clip in the .glb files and
// the save (v2 saves keep their open stages). Run after compiling the engine into .checks/ (npm test does).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  JongGame, POLES, LAST, BEAT, FIRST_BEAT, WINDOW, PERFECT, COUNT_IN, POINTS, STREAK, BLINK_EVERY,
  DORA_CLIP, ENZO_CLIP, LION_CLIP, nextFrom, playBot, Bot, freshSave, parseSave, record, SAVE_KEY, OLD_SAVE_KEY, STAGES, kindOf, LEAP_RISE, LEAP_DROP, stepsOf, maxScore, thresholds,
} from '../.checks/jong-game.js';

let n = 0, bad = 0; const ok = (name, fn) => { try { fn(); n++; console.log(`  ok ${name}`); } catch (e) { bad++; console.log(`  FAIL ${name}\n    ${e.message.split('\n').join('\n    ')}`); } };
const evs = []; const step = (g, inp = {}) => { const e = g.step(inp); evs.push(...e); return e; };
/** step until the condition holds (or fail) */
const until = (g, f, max = 60 * 60) => { for (let k = 0; k < max; k++) { if (f(g)) return; step(g); } throw new Error('never happened'); };
const stand = (o = {}) => { const g = new JongGame({ seed: 5, ...o }); until(g, (x) => x.phase === 'stand'); return g; };
/** the tick of the next beat at least a few ticks away */
const nextBeat = (g, ahead = 3) => g.beatTick(Math.ceil(g.beatAt(g.t + ahead)));
/** press at `off` ticks from the next beat: returns that tick's events */
const pressAt = (g, off, inp = { jump: true }) => { const t = nextBeat(g, Math.max(3, -off + 3)) + off; while (g.t < t - 1) step(g); return step(g, inp); };
/** answer any order, then jump to the next pole on the beat and wait to land there */
const go = (g) => {
  if (g.order) assert.ok(pressAt(g, 0, { show: true }).some((x) => x.type === 'answer'));
  const e = pressAt(g, 0, { jump: true, lift: g.twoP }); assert.ok(e.some((x) => x.type === 'jump'), `jumped from ${g.at}: ${JSON.stringify(e)}`); until(g, (x) => x.phase !== 'air');
};
/** a game standing on pole `to`, with that pole's order (if any) still up */
const reach = (to, o = {}) => { const g = stand(o); while (g.at < to) go(g); return g; };
const glb = (name) => { const b = readFileSync(new URL(`../public/art/jong/${name}.glb`, import.meta.url)); const len = b.readUInt32LE(12); return JSON.parse(b.subarray(20, 20 + len).toString('utf8')); };

console.log('jong engine');

ok('three stages: each one line of poles to the lettuce, faster and bigger as they go', () => {
  assert.equal(STAGES.length, 3); assert.equal(LAST, POLES.length - 1);
  for (const st of STAGES) {
    const P = st.poles, last = P.length - 1; assert.ok(P[last].last); assert.equal(P.filter((p) => p.last).length, 1);
    P.forEach((p, i) => {
      assert.equal(p.id, i); const c = nextFrom(i, P);
      if (p.last) { assert.deepEqual(c, { to: -1, kind: 'pluck', dh: 0 }); return; }
      assert.equal(c.to, i + 1); const d = Math.hypot(P[i + 1].x - p.x, P[i + 1].z - p.z);
      assert.ok(P[i + 1].z - p.z >= 0.9, 'always left to right, with room for the beat ring'); assert.ok(d < 2.5, 'no jump too far');
    });
    assert.ok(P.every((p) => Math.abs(p.x) <= 0.15), `${st.key}: one line, so no pole stands between the lion and the audience`);
    const kinds = P.map((p) => nextFrom(p.id, P).kind); assert.ok(kinds.includes('hop') && kinds.includes('leap'), `${st.key} has hops and big leaps`);
    const hs = P.map((p) => p.h); assert.ok(Math.min(...hs) <= 0.6 && Math.max(...hs) >= 2.3, `${st.key}: knee-high to tall poles`);
    assert.equal(st.drum.length, 8);
    const g = new JongGame({ stage: st.id }); assert.equal(g.poles, P); assert.equal(g.beatLen, st.beat); assert.ok(g.win < st.beat / 2, 'the window never reaches half way to the next beat');
  }
  assert.ok(STAGES[0].beat > STAGES[1].beat && STAGES[1].beat > STAGES[2].beat, 'each stage is faster');
  assert.ok(STAGES[2].poles.length > STAGES[1].poles.length && STAGES[1].poles.length > STAGES[0].poles.length && Math.max(...STAGES[2].poles.map((p) => p.h)) > Math.max(...STAGES[0].poles.map((p) => p.h)), 'the finale has more and taller poles');
  assert.notDeepEqual(STAGES[0].drum, STAGES[2].drum);
  assert.ok(STAGES[2].drum.some((v, i) => i % 2 === 1 && v > 1), 'the finale drum is syncopated: big hits off the beat');
});

ok('each stage adds one thing: jumps, then crowd calls, then firecrackers, and no pole has two orders', () => {
  const calls = STAGES.map((s) => s.poles.filter((p) => p.call).length), fires = STAGES.map((s) => s.poles.filter((p) => p.fire).length);
  assert.equal(calls[0], 0); assert.ok(calls[1] >= 2 && calls[2] >= 2); assert.deepEqual(fires.slice(0, 2), [0, 0]); assert.ok(fires[2] >= 2);
  for (const s of STAGES) for (const p of s.poles) { assert.ok(!(p.call && p.fire)); if (p.last || p.id === 0) assert.ok(!p.call && !p.fire); }
});

ok('the count-in: four beats, a jump before it is just a wait', () => {
  const g = new JongGame({ seed: 1 });
  assert.equal(g.phase, 'intro');
  const e = step(g, { jump: true }); assert.ok(e.some((x) => x.type === 'wait')); assert.equal(g.phase, 'intro');
  until(g, (x) => x.phase === 'stand');
  assert.equal(g.t, FIRST_BEAT + (COUNT_IN - 1) * BEAT); assert.equal(g.next.to, 1); assert.equal(g.stats.stumbles, 0);
});

ok('the same seed and inputs replay the same dance', () => {
  const a = playBot('human', 9, { stage: 2 }), b = playBot('human', 9, { stage: 2 });
  assert.equal(a.score, b.score); assert.deepEqual(a.stats, b.stats); assert.ok(a.over);
});

ok('a hop on the beat is perfect, a few ticks off is good, and it lands on the next beat', () => {
  const g = stand(); assert.equal(g.next.kind, 'hop');
  const e = pressAt(g, 0); const j = e.find((x) => x.type === 'jump');
  assert.equal(j.grade, 'perfect'); assert.equal(j.gain, POINTS.perfect); assert.equal(g.phase, 'air'); assert.equal(g.dora, 'hop'); assert.equal(g.enzo, 'hop');
  assert.equal(g.score, POINTS.perfect);
  const t0 = g.t; until(g, (x) => x.phase !== 'air');
  assert.equal(g.t - t0, BEAT); assert.equal(g.at, 1); assert.equal(g.dora, 'land');
  for (const off of [PERFECT + 2, -(PERFECT + 2)]) { const h = stand(), k = pressAt(h, off).find((x) => x.type === 'jump'); assert.equal(k.grade, 'good'); assert.equal(k.off, off, 'it says how early or late'); assert.equal(h.score, POINTS.good); }
});

ok('a late or early press is a stumble on the same pole, never a fall: it earns nothing, takes nothing and ends the streak', () => {
  for (const [off, why] of [[WINDOW.assist + 2, 'late'], [-(WINDOW.assist + 2), 'early']]) {
    const g = reach(2); const at = g.at, s0 = g.score; assert.equal(g.streak, 2);
    const e = pressAt(g, off); const s = e.find((x) => x.type === 'stumble');
    assert.equal(s?.why, why, JSON.stringify(e)); assert.equal(s.off, off); assert.equal(g.at, at); assert.equal(g.phase, 'stumble'); assert.equal(g.dora, 'stumble');
    assert.equal(g.score, s0); assert.equal(g.streak, 0);
    until(g, (x) => x.phase === 'stand'); assert.equal(g.at, at);
    go(g); assert.equal(g.at, at + 1); assert.equal(g.score, s0 + POINTS.again, 'the second try earns one');
    go(g); assert.equal(g.score, s0 + POINTS.again + POINTS.perfect, 'and the next jump earns in full');
  }
});

ok('the wide window takes 12 ticks off the beat, the strict one only 6', () => {
  assert.equal(WINDOW.assist, 12); assert.equal(WINDOW.strict, 6);
  const a = stand({ assist: true }); assert.ok(pressAt(a, 10).some((x) => x.type === 'jump'));
  const s = stand({ assist: false }); assert.ok(pressAt(s, 10).some((x) => x.type === 'stumble'));
  const s2 = stand({ assist: false }); assert.ok(pressAt(s2, -5).some((x) => x.type === 'jump'));
});

ok('a big leap solo: Dora presses and Enzo always lifts on the beat', () => {
  for (const off of [-WINDOW.assist, -6, 0, 5, WINDOW.assist]) {
    const g = reach(2); assert.equal(g.next.kind, 'leap');
    const e = pressAt(g, off); const j = e.find((x) => x.type === 'jump');
    assert.ok(j, `leap at ${off}: ${JSON.stringify(e)}`); assert.equal(j.kind, 'leap'); assert.equal(g.enzo, 'lift');
    const t0 = g.t; until(g, (x) => x.phase !== 'air'); assert.equal(g.t - t0, 2 * BEAT - off); assert.equal(g.at, 3);
  }
});

ok('a big leap with two players needs both keys on the same beat; Enter does nothing anywhere else', () => {
  const g = reach(2, { twoP: true }); assert.equal(g.next.kind, 'leap');
  pressAt(g, -2); assert.equal(g.phase, 'stand'); assert.ok(g.pend);
  step(g); step(g, { lift: true }); assert.equal(g.phase, 'air');
  const h = reach(2, { twoP: true });
  pressAt(h, 0); until(h, (x) => x.phase !== 'stand');
  assert.equal(h.phase, 'stumble'); assert.equal(h.lastWhy, 'enzo'); assert.equal(h.at, 2);
  const k = reach(2, { twoP: true }); pressAt(k, 0, { jump: true, lift: true }); assert.equal(k.phase, 'air');
  // Enzo pressing a hop on his own does nothing, nor does Enter with one player
  const m = stand({ twoP: true }); pressAt(m, 0, { lift: true }); assert.equal(m.phase, 'stand'); assert.equal(m.stats.stumbles, 0);
  const s = reach(2); pressAt(s, 13, { lift: true }); assert.equal(s.phase, 'stand'); assert.ok(!s.pend); assert.equal(s.stats.stumbles, 0);
  // the pluck is Dora's alone
  const p = reach(LAST, { twoP: true }); pressAt(p, 0); assert.equal(p.phase, 'pluck');
});

ok('solo with the wide window: no seed, bot or timing ever fails on Enzo', () => {
  for (let s = 1; s <= 30; s++) for (const kind of ['human', 'casual']) for (const stage of [0, 1, 2]) {
    const g = playBot(kind, s, { assist: true, twoP: false, stage });
    assert.equal(g.stats.offSync, 0, `${kind} seed ${s}`); assert.ok(g.over, `${kind} seed ${s} finished`);
  }
});

for (const [name, stage, pole, kind, move] of [['the crowd calls for a show-off', 1, 2, 'call', 'jaw'], ['firecrackers go off', 2, 2, 'fire', 'shake']]) ok(`${name}: the only instruction while up, the jump waits for it, and E on the beat answers it`, () => {
  const g = reach(pole, { stage }); const s0 = g.score, at = g.at;
  assert.ok(evs.some((e) => e.type === 'order' && e.kind === kind && e.move === move)); assert.equal(g.order.kind, kind);
  // jump presses, on the beat or off it, neither jump nor stumble nor take the order away
  assert.ok(pressAt(g, 0).some((x) => x.type === 'held')); assert.ok(pressAt(g, 14).some((x) => x.type === 'held'));
  assert.equal(g.at, at); assert.equal(g.phase, 'stand'); assert.equal(g.stats.stumbles, 0); assert.equal(g.order.kind, kind);
  // it never times out and waiting costs nothing
  const bangs = evs.length; for (let k = 0; k < 60 * 20; k++) step(g);
  assert.equal(g.order.kind, kind); assert.equal(g.score, s0); assert.equal(g.streak, pole);
  assert.equal(evs.slice(bangs).some((e) => e.type === 'bang'), kind === 'fire', 'firecrackers bang on the off-beats, and only they do');
  const e = pressAt(g, 0, { show: true }), a = e.find((x) => x.type === 'answer');
  assert.equal(a.kind, kind); assert.equal(a.grade, 'perfect'); assert.equal(g.order, null); assert.equal(g.lion, move); assert.equal(g.dora, move); assert.equal(g.score, s0 + a.gain);
  step(g, { jump: true }); assert.equal(g.phase, 'stand'); assert.equal(g.stats.stumbles, 0, 'one press a beat: the jump is the next beat');
  go(g); assert.equal(g.at, pole + 1);
});

ok('E off the beat is a stumble like any other and the order stays up; with no order E does nothing', () => {
  for (const [off, why] of [[14, 'late'], [-14, 'early']]) {
    const g = reach(2, { stage: 1 }); const s = pressAt(g, off, { show: true }).find((x) => x.type === 'stumble');
    assert.equal(s?.why, why); assert.equal(g.order.kind, 'call'); assert.equal(g.streak, 0); until(g, (x) => x.phase === 'stand'); go(g); assert.equal(g.at, 3);
  }
  const g = stand(); for (const off of [0, 15, -15, 4]) { const e = pressAt(g, off, { show: true }); assert.ok(!e.some((x) => ['answer', 'stumble', 'flourish'].includes(x.type))); }
  assert.equal(g.stats.stumbles, 0); assert.equal(g.score, 0);
});

ok('standing still costs nothing, on any pole, wobbling or not; the lion blinks by itself', () => {
  const g = reach(4); assert.ok(g.pole().wobble); const s0 = g.score, k0 = g.streak, from = evs.length;
  for (let k = 0; k < BEAT * BLINK_EVERY * 4; k++) step(g);
  assert.equal(g.score, s0); assert.equal(g.streak, k0); assert.equal(g.stats.stumbles, 0); assert.equal(g.phase, 'stand'); assert.equal(g.at, 4);
  assert.ok(evs.slice(from).filter((e) => e.type === 'flourish' && e.move === 'blink').length >= 3); assert.ok(g.sway > 0);
});

ok('the score: perfect 3, good 2, one more in a streak; it never drops, and the three lanterns fill as it grows', () => {
  for (const st of STAGES) {
    const g = new JongGame({ stage: st.id }), b = new Bot('perfect', 1); let was = 0, lit = 0;
    assert.deepEqual(g.marks, thresholds(st)); assert.equal(g.lanterns, 0);
    while (!g.over) {
      g.step(b.input(g)); assert.ok(g.score >= was); was = g.score; assert.ok(g.lanterns >= lit); lit = g.lanterns;
      g.fills.forEach((f, i) => { assert.ok(f >= 0 && f <= 1); assert.equal(f === 1, i < g.lanterns); });
    }
    assert.equal(g.score, maxScore(st)); assert.equal(g.max, maxScore(st)); assert.equal(g.lanterns, 3); assert.equal(g.stats.perfect, stepsOf(st)); assert.equal(g.stats.bestStreak, stepsOf(st));
    const h = playBot('casual', 3, { stage: st.id, assist: false }); assert.ok(h.score < g.score);
  }
  const g = stand(), gains = []; for (let k = 0; k < 4; k++) { gains.push(pressAt(g, 0).find((x) => x.type === 'jump').gain); until(g, (x) => x.phase !== 'air'); }
  assert.equal(STREAK, 3); assert.deepEqual(gains, [3, 3, 4, 4]);
});

ok('the lettuce: pluck on the beat, and the lion chews, snaps its jaw and bows by itself', () => {
  const g = reach(LAST); assert.equal(g.next.kind, 'pluck');
  const e = pressAt(g, 0); assert.ok(e.some((x) => x.type === 'pluck')); assert.equal(g.dora, 'pluck'); assert.equal(g.enzo, 'lift'); assert.equal(g.lion, 'roar');
  const from = evs.length, s = g.score;
  until(g, (x) => x.phase === 'chew'); assert.equal(g.dora, 'celebrate');
  until(g, (x) => x.phase === 'bow'); assert.equal(g.dora, 'bow'); assert.equal(g.enzo, 'bow');
  assert.ok(evs.slice(from).filter((x) => x.type === 'flourish' && x.move === 'jaw').length >= 3); assert.equal(g.score, s);
  until(g, (x) => x.over);
  // a finished dance ignores input
  const t = g.stats.jumps; step(g, { jump: true, show: true, lift: true }); assert.equal(g.stats.jumps, t);
});

ok('every dancer state plays its own clip, and every clip is in the .glb', () => {
  for (const [name, map, file] of [['Dora', DORA_CLIP, 'dora'], ['Enzo', ENZO_CLIP, 'enzo'], ['the lion', LION_CLIP, 'lion']]) {
    const vals = Object.values(map); assert.equal(new Set(vals).size, vals.length, `${name}: two states share a clip`);
    const clips = new Set(glb(file).animations.map((a) => a.name));
    for (const [state, clip] of Object.entries(map)) assert.ok(clips.has(clip), `${name} ${state} → ${clip} is not in ${file}.glb`);
  }
  for (const s of Object.keys(DORA_CLIP)) assert.ok(DORA_CLIP[s].startsWith('jong-'), `Dora ${s} uses a Jong clip`);
  for (const s of Object.keys(ENZO_CLIP)) assert.ok(ENZO_CLIP[s].startsWith('jong-'), `Enzo ${s} uses a Jong clip`);
});

ok('the bots reach every dancer and lion state, and each has its clip', () => {
  const seen = { dora: new Set(), enzo: new Set(), lion: new Set() };
  for (let s = 1; s <= 10; s++) for (const kind of ['human', 'casual']) for (const stage of [0, 1, 2]) for (const p of [{}, { twoP: true, assist: false }]) {
    const o = { stage, ...p };
    const g = new JongGame({ seed: s, ...o }), b = new Bot(kind, s, !!o.twoP);
    while (!g.over && g.t < 60 * 300) { g.step(b.input(g)); seen.dora.add(g.dora); seen.enzo.add(g.enzo); seen.lion.add(g.lion); }
  }
  for (const [who, map] of [['dora', DORA_CLIP], ['enzo', ENZO_CLIP], ['lion', LION_CLIP]]) {
    assert.deepEqual([...seen[who]].sort(), Object.keys(map).sort(), `${who} states reached`);
  }
});

ok('height matters: a climb or a deep drop is a big leap, a small step is a hop, and the arc follows the height', () => {
  const a = { id: 0, x: 0, z: 0, h: 1 };
  assert.equal(kindOf(a, { ...a, z: 1, h: 1 + LEAP_RISE - 0.05 }), 'hop'); assert.equal(kindOf(a, { ...a, z: 1, h: 1 + LEAP_RISE + 0.05 }), 'leap');
  assert.equal(kindOf(a, { ...a, z: 1, h: 1 - LEAP_DROP + 0.05 }), 'hop'); assert.equal(kindOf(a, { ...a, z: 1, h: 1 - LEAP_DROP - 0.05 }), 'leap');
  for (const st of STAGES) { const cs = st.poles.map((p) => nextFrom(p.id, st.poles)); assert.ok(cs.some((c) => c.dh >= 0.4) && cs.some((c) => c.dh <= -0.3), `${st.key} has climbs and drops`); }
  // the top of a climb is higher than the top of a drop of the same length
  const top = (from) => { const g = reach(from); pressAt(g, 0); let m = 0; while (g.phase === 'air') { m = Math.max(m, g.where().y - g.poles[g.air.from].h); step(g); } return m; };
  assert.ok(top(1) > top(0) + 0.3, 'a climb (pole 1 to 2) arcs higher than a drop (0 to 1)');
});

ok('a faster stage shrinks the window with the beat: on the evening stage a press as late as the first stage allows stumbles', () => {
  const g = stand({ seed: 2, stage: 2 }); assert.ok(g.win < WINDOW.assist);
  const e = pressAt(g, g.win + 1); assert.ok(e.some((x) => x.type === 'stumble' && x.why === 'late'));
  const h = stand({ seed: 2, stage: 2 }); const e2 = pressAt(h, g.win); assert.ok(e2.some((x) => x.type === 'jump'));
});

ok('the save: fresh and garbage, v2 saves keep their open stages and settings but not their scores, a finished dance recorded per stage, the next stage opened, best kept', () => {
  assert.equal(SAVE_KEY, 'jong-v3'); assert.equal(OLD_SAVE_KEY, 'jong-v2');
  for (const s of [null, '{nope', '{"v":1,"best":80}', 'null', '[]', '7', '{"v":2,"unlocked":3}']) assert.deepEqual(parseSave(s), freshSave());
  assert.equal(freshSave().unlocked, 1);
  const v2 = JSON.stringify({ v: 2, assist: false, twoP: true, muted: true, plays: 9, stage: 1, unlocked: 2, stages: [{ best: 95, stars: 3, perfect: 6, cleared: 2 }] });
  const up = parseSave(null, v2); assert.deepEqual(up, { ...freshSave(), assist: false, twoP: true, muted: true, plays: 9, stage: 1, unlocked: 2 });
  assert.deepEqual(parseSave('{broken', v2), up, 'a broken v3 save falls back to the v2 one');
  assert.deepEqual(parseSave(JSON.stringify({ ...freshSave(), unlocked: 3 }), v2).unlocked, 3, 'a good v3 save wins');
  for (const [u, want] of [[99, 3], [-4, 1], ['x', 1], [null, 1], [2.9, 2], [1e999, 1]]) { const p = parseSave(JSON.stringify({ ...freshSave(), unlocked: u, stage: 7 })); assert.equal(p.unlocked, want); assert.ok(p.stage < want && p.stage >= 0); }
  assert.deepEqual(parseSave('{"v":3,"stages":[null,4,{"best":"x","stars":99}]}').stages, [freshSave().stages[0], freshSave().stages[0], { ...freshSave().stages[0], stars: 3 }]);
  const g = playBot('perfect', 1); const r = record(freshSave(), g);
  assert.ok(r.best); assert.ok(r.opened); assert.equal(r.save.unlocked, 2); assert.equal(r.save.plays, 1);
  assert.equal(r.save.stages[0].cleared, 1); assert.equal(r.save.stages[0].best, g.score); assert.equal(r.save.stages[0].stars, g.lanterns);
  const back = parseSave(JSON.stringify({ ...r.save, muted: true, twoP: true, assist: false, stage: 1 }));
  assert.equal(back.muted, true); assert.equal(back.twoP, true); assert.equal(back.assist, false); assert.equal(back.stages[0].best, g.score); assert.equal(back.stage, 1);
  assert.equal(parseSave(JSON.stringify({ ...r.save, stage: 2 })).stage, 1, 'a stage that is not open yet is not picked');
  const worse = record(r.save, playBot('casual', 2, { assist: false, twoP: true }));
  assert.equal(worse.save.stages[0].best, g.score); assert.equal(worse.save.plays, 2); assert.ok(!worse.opened);
  const fin = record(record(r.save, playBot('perfect', 1, { stage: 1 })).save, playBot('perfect', 1, { stage: 2 }));
  assert.equal(fin.save.unlocked, 3); assert.equal(fin.save.stages[2].cleared, 1);
});

console.log(`${n} passed, ${bad} failed`);
if (bad) process.exit(1);
