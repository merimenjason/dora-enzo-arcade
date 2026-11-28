// Jong engine tests: the stage (13 poles, every pole's choices one to a direction, every route reaching the lettuce,
// hops and big leaps), the count-in, determinism, a hop on the beat (perfect and good, landing on the next beat), late
// and early presses as stumbles that never drop the lion off the pole, the wide and strict windows, big leaps (solo
// Enzo always on the beat, two players needing both keys on one beat), flourishes (on the beat, one a beat, no
// spamming the same one), the firecrackers (a head shake scares them, ignoring them startles the lion), the wobbling
// pole, the restless crowd, the lettuce finale to the bow, every dancer state on its own clip and every clip in the
// .glb files, the three stages (their own poles and tempo, the window shrinking with the beat, height making leaps,
// the crowd calling for a flourish) and the save. Run after compiling the engine into .checks/ (npm test does).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  JongGame, POLES, LAST, BEAT, FIRST_BEAT, WINDOW, PERFECT, COUNT_IN, CHEER, CHEER_START, WOBBLE_AFTER, RESTLESS_AFTER,
  DORA_CLIP, ENZO_CLIP, LION_CLIP, choicesAt, playBot, Bot, freshSave, parseSave, record, SAVE_KEY, STAGES, kindOf, LEAP_RISE, LEAP_DROP, CALL_BEATS,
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
const pick = (g, to) => { const c = g.choices.find((x) => x.to === to); assert.ok(c, `pole ${g.at} has no way to ${to}`); step(g, { dir: c.dir }); assert.equal(g.choice.to, to); return c; };
/** jump to a pole on the beat and wait to land there */
const go = (g, to, inp = { jump: true }) => { pick(g, to); const e = pressAt(g, 0, inp); assert.ok(e.some((x) => x.type === 'jump' || x.type === 'pluck'), `jumped to ${to}: ${JSON.stringify(e)}`); until(g, (x) => x.phase !== 'air'); };
const glb = (name) => { const b = readFileSync(new URL(`../public/art/jong/${name}.glb`, import.meta.url)); const len = b.readUInt32LE(12); return JSON.parse(b.subarray(20, 20 + len).toString('utf8')); };

console.log('jong engine');

ok('the stage: 13 poles, one choice a direction, every pole on a route to the lettuce', () => {
  assert.equal(POLES.length, 13); assert.equal(LAST, 12); assert.ok(POLES[LAST].last);
  for (const p of POLES) {
    const cs = choicesAt(p.id);
    assert.ok(cs.length >= 1 && cs.length <= 3, `pole ${p.id} has ${cs.length} choices`);
    assert.equal(new Set(cs.map((c) => c.dir)).size, cs.length, `pole ${p.id} has two choices one way`);
    if (p.last) assert.deepEqual(cs, [{ dir: 'ahead', to: -1, kind: 'pluck', dh: 0 }]);
    else for (const c of cs) assert.ok(POLES[c.to].z > p.z - 0.3, `pole ${p.id} to ${c.to} never goes back`);
  }
  const reach = new Set([LAST]); for (let k = 0; k < 20; k++) for (const p of POLES) if (p.next.some((x) => reach.has(x))) reach.add(p.id);
  assert.equal(reach.size, POLES.length);
  const kinds = new Set(POLES.flatMap((p) => choicesAt(p.id).map((c) => c.kind)));
  assert.ok(kinds.has('hop') && kinds.has('leap'));
  assert.equal(POLES.filter((p) => p.fire).length, 2); assert.equal(POLES.filter((p) => p.wobble).length, 1);
});

ok('the count-in: four beats, a jump before it is just a wait, a pole can be picked during it', () => {
  const g = new JongGame({ seed: 1 });
  assert.equal(g.phase, 'intro');
  step(g, { dir: 'right' }); assert.equal(g.choice.dir, 'right');
  const e = step(g, { jump: true }); assert.ok(e.some((x) => x.type === 'wait')); assert.equal(g.phase, 'intro');
  until(g, (x) => x.phase === 'stand');
  assert.equal(g.t, FIRST_BEAT + (COUNT_IN - 1) * BEAT); assert.equal(g.choice.dir, 'right');
});

ok('the same seed and inputs replay the same dance', () => {
  const a = playBot('human', 9), b = playBot('human', 9);
  assert.equal(a.cheer, b.cheer); assert.deepEqual(a.stats, b.stats); assert.ok(a.over);
});

ok('a hop on the beat is perfect, a few ticks off is good, and it lands on the next beat', () => {
  const g = stand(); const to = g.choice.to; assert.equal(g.choice.kind, 'hop');
  const e = pressAt(g, 0); const j = e.find((x) => x.type === 'jump');
  assert.equal(j.grade, 'perfect'); assert.equal(g.phase, 'air'); assert.equal(g.dora, 'hop'); assert.equal(g.enzo, 'hop');
  assert.equal(g.cheer, CHEER_START + CHEER.perfect);
  const t0 = g.t; until(g, (x) => x.phase !== 'air');
  assert.equal(g.t - t0, BEAT); assert.equal(g.at, to); assert.equal(g.dora, 'land');
  const h = stand(); const e2 = pressAt(h, PERFECT + 2); assert.equal(e2.find((x) => x.type === 'jump').grade, 'good');
});

ok('a late or early press is a stumble on the same pole, never a fall', () => {
  for (const [off, why] of [[WINDOW.assist + 2, 'late'], [-(WINDOW.assist + 2), 'early']]) {
    const g = stand(); const at = g.at, c0 = g.cheer;
    const e = pressAt(g, off); const s = e.find((x) => x.type === 'stumble');
    assert.equal(s?.why, why, JSON.stringify(e)); assert.equal(g.at, at); assert.equal(g.phase, 'stumble'); assert.equal(g.dora, 'stumble');
    assert.equal(g.cheer, Math.max(0, c0 + CHEER.stumble));
    until(g, (x) => x.phase === 'stand'); assert.equal(g.at, at);
    go(g, g.choice.to); assert.notEqual(g.at, at);
  }
});

ok('the wide window takes 12 ticks off the beat, the strict one only 6', () => {
  assert.equal(WINDOW.assist, 12); assert.equal(WINDOW.strict, 6);
  const a = stand({ assist: true }); assert.ok(pressAt(a, 10).some((x) => x.type === 'jump'));
  const s = stand({ assist: false }); assert.ok(pressAt(s, 10).some((x) => x.type === 'stumble'));
  const s2 = stand({ assist: false }); assert.ok(pressAt(s2, -5).some((x) => x.type === 'jump'));
});

/** a game standing on pole 4 (the wobbling pole has a leap to 6) */
const toLeap = (o) => { const g = stand({ seed: 3, ...o }); go(g, 2); go(g, 4); return g; };
ok('a big leap solo: Dora presses and Enzo, a bot, always lifts on the beat', () => {
  for (const off of [-WINDOW.assist, -6, 0, 5, WINDOW.assist]) {
    const g = toLeap({ twoP: false }); pick(g, 6); assert.equal(g.choice.kind, 'leap');
    const e = pressAt(g, off); const j = e.find((x) => x.type === 'jump');
    assert.ok(j, `leap at ${off}: ${JSON.stringify(e)}`); assert.equal(j.kind, 'leap'); assert.equal(g.enzo, 'lift');
    const t0 = g.t; until(g, (x) => x.phase !== 'air'); assert.equal(g.t - t0, 2 * BEAT - off); assert.equal(g.at, 6);
  }
});

ok('a big leap with two players needs both keys on the same beat', () => {
  const g = toLeap({ twoP: true }); pick(g, 6);
  pressAt(g, -2); assert.equal(g.phase, 'stand'); assert.ok(g.pend);
  step(g); step(g, { lift: true }); assert.equal(g.phase, 'air'); assert.equal(g.stats.syncLeaps, 1);
  const h = toLeap({ twoP: true }); pick(h, 6);
  pressAt(h, 0); until(h, (x) => x.phase !== 'stand');
  assert.equal(h.phase, 'stumble'); assert.equal(h.lastWhy, 'enzo'); assert.equal(h.at, 4);
  const k = toLeap({ twoP: true }); pick(k, 6); pressAt(k, 0, { jump: true, lift: true }); assert.equal(k.phase, 'air');
  // Enzo pressing a hop on his own does nothing
  const m = stand({ twoP: true }); pressAt(m, 0, { lift: true }); assert.equal(m.phase, 'stand');
});

ok('solo with the wide window: no seed, bot or timing ever fails on Enzo', () => {
  for (let s = 1; s <= 30; s++) for (const kind of ['human', 'casual']) {
    const g = playBot(kind, s, { assist: true, twoP: false });
    assert.equal(g.stats.offSync, 0, `${kind} seed ${s}`); assert.ok(g.over, `${kind} seed ${s} finished`);
  }
});

ok('flourishes: on the beat score, one a beat, the same move three times running scores nothing', () => {
  const g = stand(); const c0 = g.cheer;
  const e = pressAt(g, 0, { flourish: 'blink' }); const f = e.find((x) => x.type === 'flourish');
  assert.equal(f.gain, CHEER.flourish); assert.equal(g.lion, 'blink'); assert.equal(g.dora, 'blink'); assert.equal(g.cheer, c0 + CHEER.flourish);
  assert.ok(!step(g, { flourish: 'jaw' }).some((x) => x.type === 'flourish'), 'a second flourish on the same beat is ignored');
  const off = pressAt(g, BEAT / 2, { flourish: 'jaw' }).find((x) => x.type === 'flourish'); assert.equal(off.gain, 0); assert.equal(off.onBeat, false);
  const h = stand(); const gains = [];
  for (let k = 0; k < 4; k++) gains.push(pressAt(h, 0, { flourish: 'shake' }).find((x) => x.type === 'flourish').gain);
  assert.deepEqual(gains, [CHEER.flourish, CHEER.flourish, 0, 0]);
  assert.ok(pressAt(h, 0, { flourish: 'jaw' }).find((x) => x.type === 'flourish').gain > 0, 'a new move scores again');
});

/** a game that has just landed on fire pole 7 */
const toFire = (seed) => { const g = stand({ seed }); go(g, 2); go(g, 4); go(g, 7); assert.ok(g.fire, 'firecrackers lit'); return g; };
ok('firecrackers: they bang on the off-beats, a head shake scares them off, ignoring them startles the lion', () => {
  const g = toFire(1); const f = g.fire; assert.equal(f.to - f.from, 2);
  const bangs = []; until(g, (x) => x.beatAt() > f.from + 0.6); for (const e of evs.slice(-80)) if (e.type === 'bang') bangs.push(e);
  assert.ok(bangs.length >= 1);
  const e = pressAt(g, 0, { flourish: 'shake' }); assert.ok(e.some((x) => x.type === 'scare')); assert.equal(g.stats.scares, 1);
  until(g, (x) => !x.fire); assert.equal(g.stats.startles, 0);
  const h = toFire(1); const c0 = h.cheer; until(h, (x) => !x.fire);
  assert.equal(h.stats.startles, 1); assert.equal(h.lastWhy, 'startle'); assert.equal(h.at, 7); assert.ok(h.cheer < c0);
  // the beat bar shows the bangs coming
  const k = toFire(2); assert.ok(k.upcoming(6).some((b) => b.bang));
});

ok('the wobbling pole throws the lion about if it stays too long, without dropping it', () => {
  const g = stand({ seed: 3 }); go(g, 2); go(g, 4); assert.ok(g.pole().wobble);
  const c0 = g.cheer, at = g.at;
  until(g, (x) => x.stats.wobbles > 0, BEAT * (WOBBLE_AFTER + 3));
  assert.equal(g.at, at); assert.equal(g.phase, 'stand'); assert.equal(g.cheer, c0 + CHEER.wobble); assert.equal(g.dora, 'stumble');
  assert.ok(g.sway >= 0);
});

ok('standing still too long makes the crowd restless', () => {
  const g = stand(); const c0 = g.cheer;
  until(g, (x) => evs.at(-1)?.type === 'restless' || x.cheer < c0, BEAT * (RESTLESS_AFTER + 3));
  assert.ok(g.cheer < c0); assert.equal(g.at, 0);
});

ok('the lettuce: pluck on the beat, chew, bow, done', () => {
  const g = stand(); for (const to of [2, 5, 8, 10, 11, 12]) go(g, to);
  assert.equal(g.at, LAST); assert.equal(g.choice.kind, 'pluck');
  const e = pressAt(g, 0); assert.ok(e.some((x) => x.type === 'pluck')); assert.equal(g.dora, 'pluck'); assert.equal(g.enzo, 'lift'); assert.equal(g.lion, 'roar');
  until(g, (x) => x.phase === 'chew'); assert.equal(g.dora, 'celebrate');
  const j = pressAt(g, 0, { flourish: 'jaw' }).find((x) => x.type === 'flourish'); assert.equal(j.gain, CHEER.chew);
  until(g, (x) => x.phase === 'bow'); assert.equal(g.dora, 'bow'); assert.equal(g.enzo, 'bow');
  until(g, (x) => x.over); assert.ok(g.stars >= 1 && g.stars <= 3);
  // a finished dance ignores input
  const t = g.stats.jumps; step(g, { jump: true, dir: 'left' }); assert.equal(g.stats.jumps, t);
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
  for (let s = 1; s <= 10; s++) for (const kind of ['human', 'casual']) for (const o of [{}, { twoP: true, assist: false }]) {
    const g = new JongGame({ seed: s, ...o }), b = new Bot(kind, s, !!o.twoP);
    while (!g.over && g.t < 60 * 300) { g.step(b.input(g)); seen.dora.add(g.dora); seen.enzo.add(g.enzo); seen.lion.add(g.lion); }
  }
  for (const [who, map] of [['dora', DORA_CLIP], ['enzo', ENZO_CLIP], ['lion', LION_CLIP]]) {
    assert.deepEqual([...seen[who]].sort(), Object.keys(map).sort(), `${who} states reached`);
  }
});

ok('three stages: each its own poles and tempo, faster and bigger as they go, every pole on a route to the lettuce', () => {
  assert.equal(STAGES.length, 3);
  for (const st of STAGES) {
    const P = st.poles, last = P.length - 1;
    assert.ok(P[last].last); P.forEach((p, i) => assert.equal(p.id, i));
    const reach = new Set([last]); for (let k = 0; k < 30; k++) for (const p of P) if (p.next.some((x) => reach.has(x))) reach.add(p.id);
    assert.equal(reach.size, P.length, `${st.key}: every pole reaches the lettuce`);
    for (const p of P) {
      const cs = choicesAt(p.id, P);
      assert.equal(new Set(cs.map((c) => c.dir)).size, cs.length, `${st.key} pole ${p.id} has two choices one way`);
      for (const c of cs) if (c.to >= 0) { assert.ok(P[c.to].z > p.z - 0.3, `${st.key} pole ${p.id} to ${c.to} never goes back`); assert.ok(Math.hypot(P[c.to].x - p.x, P[c.to].z - p.z) < 2.5, 'no jump too far'); }
    }
    const hs = P.map((p) => p.h); assert.ok(Math.min(...hs) <= 0.6 && Math.max(...hs) >= 2.3, `${st.key}: knee-high to tall poles`);
    assert.equal(st.drum.length, 8);
    const g = new JongGame({ stage: st.id }); assert.equal(g.poles, P); assert.equal(g.beatLen, st.beat); assert.ok(g.win < st.beat / 2, 'the window never reaches half way to the next beat');
  }
  assert.ok(STAGES[0].beat > STAGES[1].beat && STAGES[1].beat > STAGES[2].beat, 'each stage is faster');
  assert.ok(STAGES[2].poles.length > STAGES[0].poles.length && Math.max(...STAGES[2].poles.map((p) => p.h)) > Math.max(...STAGES[0].poles.map((p) => p.h)), 'the finale has more and taller poles');
  assert.ok(STAGES[2].poles.filter((p) => p.fire).length > STAGES[0].poles.filter((p) => p.fire).length);
  assert.notDeepEqual(STAGES[0].drum, STAGES[2].drum);
  assert.ok(STAGES[2].drum.some((v, i) => i % 2 === 1 && v > 1), 'the finale drum is syncopated: big hits off the beat');
});

ok('height matters: a climb or a deep drop is a big leap, a small step is a hop, and the arc follows the height', () => {
  const a = { id: 0, x: 0, z: 0, h: 1, next: [] };
  assert.equal(kindOf(a, { ...a, z: 1, h: 1 + LEAP_RISE - 0.05 }), 'hop'); assert.equal(kindOf(a, { ...a, z: 1, h: 1 + LEAP_RISE + 0.05 }), 'leap');
  assert.equal(kindOf(a, { ...a, z: 1, h: 1 - LEAP_DROP + 0.05 }), 'hop'); assert.equal(kindOf(a, { ...a, z: 1, h: 1 - LEAP_DROP - 0.05 }), 'leap');
  for (const st of STAGES) { const kinds = st.poles.flatMap((p) => choicesAt(p.id, st.poles)); assert.ok(kinds.some((c) => c.dh > 0.4) && kinds.some((c) => c.dh < -0.3), `${st.key} has climbs and drops`); }
  // the top of a climb is higher than the top of a drop of the same length
  const up = new JongGame({ seed: 3 }), dn = new JongGame({ seed: 3 });
  until(up, (x) => x.phase === 'stand'); until(dn, (x) => x.phase === 'stand');
  go(up, 1); go(dn, 2); // 0.9 -> 1.3 and 0.9 -> 0.55
  pick(up, 3); pick(dn, 5); pressAt(up, 0); pressAt(dn, 0);
  let topU = 0, topD = 0; while (up.phase === 'air') { topU = Math.max(topU, up.where().y - up.poles[up.air.from].h); step(up); }
  while (dn.phase === 'air') { topD = Math.max(topD, dn.where().y - dn.poles[dn.air.from].h); step(dn); }
  assert.ok(topU > topD + 0.3, `climb arcs higher (${topU.toFixed(2)} vs ${topD.toFixed(2)})`);
});

ok('the crowd calls for a flourish: answer it on the beat for cheer, ignore it and it just stops', () => {
  for (const answer of [true, false]) {
    const g = stand({ seed: 4 }); go(g, 1); go(g, 3); go(g, 6);
    assert.equal(g.poles[6].call, 'blink'); assert.ok(evs.some((e) => e.type === 'call' && e.move === 'blink')); assert.equal(g.call.move, 'blink');
    const c0 = g.cheer;
    if (answer) {
      const e = pressAt(g, 0, { flourish: 'blink' }); assert.ok(e.some((x) => x.type === 'answer')); assert.equal(g.cheer, c0 + CHEER.call); assert.equal(g.call, null); assert.equal(g.stats.calls, 1);
    } else {
      const e = pressAt(g, 0, { flourish: 'jaw' }); assert.ok(!e.some((x) => x.type === 'answer')); assert.equal(g.cheer, c0 + CHEER.flourish);
      until(g, (x) => x.call === null, g.beatLen * (CALL_BEATS + 2)); assert.equal(g.stats.calls, 0);
    }
  }
});

ok('a faster stage shrinks the window with the beat: on the evening stage a press as late as the first stage allows stumbles', () => {
  const g = stand({ seed: 2, stage: 2 }); assert.ok(g.win < WINDOW.assist);
  const e = pressAt(g, g.win + 1); assert.ok(e.some((x) => x.type === 'stumble' && x.why === 'late'));
  const h = stand({ seed: 2, stage: 2 }); const e2 = pressAt(h, g.win); assert.ok(e2.some((x) => x.type === 'jump'));
});

ok('the save: fresh, garbage and v1 saves ignored, a finished dance recorded per stage, the next stage opened, best kept', () => {
  assert.equal(SAVE_KEY, 'jong-v2');
  assert.deepEqual(parseSave(null), freshSave()); assert.deepEqual(parseSave('{nope'), freshSave()); assert.deepEqual(parseSave('{"v":1,"best":80}'), freshSave());
  assert.equal(freshSave().unlocked, 1);
  const g = playBot('perfect', 1); const r = record(freshSave(), g);
  assert.ok(r.best); assert.ok(r.opened); assert.equal(r.save.unlocked, 2); assert.equal(r.save.plays, 1);
  assert.equal(r.save.stages[0].cleared, 1); assert.equal(r.save.stages[0].best, g.cheer); assert.equal(r.save.stages[0].stars, g.stars);
  const back = parseSave(JSON.stringify({ ...r.save, muted: true, twoP: true, assist: false, stage: 1 }));
  assert.equal(back.muted, true); assert.equal(back.twoP, true); assert.equal(back.assist, false); assert.equal(back.stages[0].best, g.cheer); assert.equal(back.stage, 1);
  assert.equal(parseSave(JSON.stringify({ ...r.save, stage: 2 })).stage, 1, 'a stage that is not open yet is not picked');
  const worse = record(r.save, playBot('casual', 2, { assist: false, twoP: true }));
  assert.equal(worse.save.stages[0].best, Math.max(g.cheer, worse.save.stages[0].best)); assert.equal(worse.save.plays, 2); assert.ok(!worse.opened);
  const fin = record(record(r.save, playBot('perfect', 1, { stage: 1 })).save, playBot('perfect', 1, { stage: 2 }));
  assert.equal(fin.save.unlocked, 3); assert.equal(fin.save.stages[2].cleared, 1);
});

console.log(`${n} passed, ${bad} failed`);
if (bad) process.exit(1);
