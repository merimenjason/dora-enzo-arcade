// Matchbox: the rules, checked on the compiled engine (see docs/matchbox.md for the command that compiles it).
import assert from 'node:assert/strict';
import * as G from '../.checks/matchbox-game.js';
import { obeyer, person, known, masher, idler, holder, rate, play, campaign } from './matchbox-bot.mjs';
let n = 0; const ok = (v, m) => { assert.ok(v, m); n++; }, eq = (a, b, m) => { assert.equal(a, b, m); n++; };
const NONE = { mx: 0, my: 0, hold: false }, HOLD = { mx: 0, my: 0, hold: true }, RIGHT = { mx: 1, my: 0, hold: false };

/** a bout in the fight, the rival frozen in a state at a set distance */
function duel(st, { guard = false, gap = 1.8, rival = 'tiger', x = -0.9, feint = false, ...o } = {}) {
  const b = G.newBout({ seed: 9, rival, ...o }); while (b.phase === 'face') G.step(b);
  Object.assign(b.you, { x, y: -0.1, px: x, py: -0.1, face: 0 }); Object.assign(b.foe, { x: x + gap, y: 0.1, px: x + gap, py: 0.1, st, t: 0, guard, safe: 0, dizzyT: 999, up: 1 });
  Object.assign(b.brain, { plan: st === 'coil' ? 'coil' : st === 'cock' ? 'jab' : guard ? 'guard' : 'stroll', feint, t: 0, dur: 9999, gx: x + gap, gy: 0.1, next: [] }); b.style = { ...b.style, counter: 0, answers: 0, push: false }; return b;
}
const run = (b, inputs, extra = 60) => { const ev = []; for (const i of [...inputs, ...Array(extra).fill(NONE)]) { G.step(b, i); ev.push(...b.events.map((e) => ({ ...e }))); if (b.phase === 'over') break; } return ev; };
const tap = [HOLD, HOLD, HOLD], pounce = Array(30).fill(HOLD), hits = (ev) => ev.filter((e) => e.e === 'hit' && e.by === 0).map((e) => e.kind);

// the table: poke the low one, jump on the tall one
eq(hits(run(duel('coil'), tap))[0], 'topple', 'a tap topples a crouch');
eq(hits(run(duel('idle', { guard: true }), tap))[0], 'bounce', 'a tap bounces off raised legs');
eq(hits(run(duel('idle', { guard: true }), pounce))[0], 'topple', 'a full pounce topples a guard');
eq(hits(run(duel('coil', { feint: true }), tap))[0], 'bounce', 'a poke at a fake crouch is parried');
{ const ev = run(duel('coil'), pounce); eq(hits(ev).length, 0, 'a full pounce never hits a crouch'); ok(ev.some((e) => e.e === 'over'), 'it sails over'); }
eq(hits(run(duel('idle'), tap))[0], 'shove', 'a tap shoves a walker'); eq(hits(run(duel('dizzy'), tap))[0], 'topple', 'a tap topples the dizzy'); eq(hits(run(duel('dizzy'), pounce))[0], 'topple');
{ const b = duel('cock'), ev = run(b, tap, 8); eq(hits(ev)[0], 'clash', 'a poke at a drawn leg is a clash'); ok(b.you.dizzyT > b.foe.dizzyT, 'and he is over it first'); }
{ const b = duel('idle'), ev = run(b, pounce, 40); ok(ev.some((e) => e.e === 'under'), 'he runs under a big jump at nothing'); eq(hits(ev).length, 0); ok(b.foe.x < b.you.x, 'and comes out the other side'); }
// the same table for you
{ const b = duel('cock'); b.brain.dur = 5; const ev = run(b, [], 60); eq(ev.find((e) => e.e === 'hit')?.kind, 'bounce', 'standing still blocks his poke'); ok(b.foe.st === 'dizzy' || b.foe.st === 'idle'); }
{ const b = duel('cock'); b.brain.dur = 5; b.brain.next = ['coil']; const ev = run(b, [], 40); const h = ev.find((e) => e.e === 'hit'); ok(h.more, 'a blocked poke in a string does not leave him dizzy'); ok(ev.some((e) => e.e === 'tell' && e.kind === 'coil'), 'the string goes on'); }
{ const b = duel('cock', { gap: 1.9 }); b.brain.dur = 5; const ev = run(b, Array(16).fill(RIGHT), 0); eq(ev.find((e) => e.e === 'hit')?.kind, 'shove', 'walking, your legs are down'); eq(b.you.st, 'dizzy'); }
{ const b = duel('coil'); b.brain.dur = 5; const ev = run(b, [], 60); const h = ev.find((e) => e.e === 'hit'); eq(h?.kind, 'topple', 'his pounce topples you if you only stand'); eq(h.by, 1); eq(b.foe.sticks, 1); }
{ const b = duel('coil', { x: -0.4 }); b.brain.dur = 5; const ev = run(b, Array(60).fill({ mx: -1, my: 0, hold: false }), 0); ok(!ev.some((e) => e.e === 'hit' && e.kind === 'topple'), 'walking away in time makes his pounce miss'); }
{ const b = duel('coil'); b.brain.dur = 12; const ev = run(b, Array(30).fill(HOLD), 0); eq(ev.find((e) => e.e === 'hit')?.on, 'coil', 'sitting low in front of his crouch gets you poked'); }
// letting go early is a tap, on gold a pounce; one tick of Space is enough
eq(run(duel('idle'), [HOLD]).find((e) => e.e === 'jump').kind, 'tap', 'one tick is a tap'); { const b = duel('idle'); eq(run(b, Array(b.you.full + 1).fill(HOLD)).find((e) => e.e === 'jump').kind, 'pounce'); }
{ const b = duel('idle'); run(b, tap, 28); const ev = run(b, [HOLD, NONE], 30); ok(ev.some((e) => e.e === 'jump'), 'a press during the recovery is kept'); }
// every pose ends in an attack if it is let be
for (const [pose, o] of [['guard', {}], ['fake', {}], ['jab', {}]]) { const b = duel(pose === 'guard' ? 'idle' : pose === 'jab' ? 'cock' : 'coil', { guard: pose === 'guard', feint: pose === 'fake', ...o }); b.brain.dur = 30; const ev = run(b, [], 260); ok(ev.some((e) => e.e === 'jump' && e.side === 1), `${pose} is not harmless`); }
// he starts nothing you could not answer: every pose in the story opens within a poke's reach
for (const rival of G.LADDER) { let far = 0; for (let seed = 1; seed <= 30; seed++) { const b = G.newBout({ seed, rival }), h = person(seed); while (b.phase !== 'over' && b.t < 9000) { G.step(b, h(b)); for (const e of b.events) if (e.e === 'tell' && !e.counter && G.dist(b.you, b.foe) > G.TAP_REACH) far++; } } eq(far, 0, `${rival} poses within reach`); }

// ---- Enzo never gives losing advice: someone who does just what the bubble says, 450 ms after it comes up, wins by it
{
  const log = []; let bouts = 0, beaten = 0;
  for (const rival of G.LADDER) for (const level of [0, 1, 2, 3, 4, 5, 6, 8]) for (const kind of ['steady', 'hasty', 'stubborn']) for (const twist of level ? [null, 'wet', 'lid', 'crowd'] : [null]) for (const tries of level ? [0] : [0, 2]) for (let seed = 1; seed <= 6; seed++) { const b = G.newBout({ seed: seed * 17, rival, level, kind, twist, tries, teach: !level }), h = obeyer(seed, G.SLOW + 2, log, 6); /* the picture two frames old, and the key down for 100 ms */ while (b.phase !== 'over' && b.t < 9000) G.step(b, h(b)); if (!level) { bouts++; if (b.winner !== 0) beaten++; } }
  for (const id of ['poke', 'jump', 'still', 'go', 'wait', 'push']) { const all = log.filter((q) => q[0] === id), bad = all.filter((q) => !q[1]); ok(all.length > (id === 'wait' ? 5 : 400), `${id} is called often (${all.length})`); /* a fake is named only in its lesson */ eq(bad.length, 0, `obeying "${id}" loses: ${JSON.stringify(bad.slice(0, 3))}`); }
  ok(beaten <= bouts * 0.05, `obeying every call and doing nothing else wins the story bouts too (${beaten} of ${bouts} lost)`); /* the odd one goes to Raja's last quick crouches, which nobody calls */ console.log(`  obeyed ${log.length} calls 450 ms late, and won by every one`);
}
// a call is gone the moment its pose is
{ const c = G.newCoach(), all = () => true, b = duel('idle', { guard: true }); b.brain.dur = 200; G.coachStep(c, b, all); eq(c.id, 'jump'); b.foe.guard = false; G.coachStep(c, b, all); eq(c.id, null, 'legs down, no "legs up"'); b.you.st = 'down'; G.coachStep(c, b, all); eq(c.id, 'up'); b.you.st = 'idle'; G.coachStep(c, b, all); eq(c.id, null, 'on your feet, no "get up"'); }
{ const c = G.newCoach(), b = duel('coil'); b.brain.dur = 30; G.coachStep(c, b, () => true); eq(c.id, null, 'too late to answer: he says nothing'); }

// ---- side on, always: apart along x, the rival a little further off, so the camera never turns and a push goes left or right
{ let worst = 0, near = 9, held = 0; for (const rival of G.LADDER) for (const twist of [null, 'lid', 'wet']) for (let seed = 1; seed <= 12; seed++) { const b = G.newBout({ seed, rival, level: twist ? 2 : 0, twist }), h = person(seed), r = { rng: seed }; let my = 0, out = 0; while (b.phase !== 'over' && b.t < 7000) { const i = h(b); if (b.t % 40 === 0) my = Math.floor(G.rand(r) * 3) - 1; G.step(b, { ...i, my }); const y = b.you, f = b.foe, still = b.phase === 'fight' && y.z === 0 && f.z === 0 && y.st !== 'out' && f.st !== 'out'; if (!still) { out = 0; continue; } if (++out <= 45) continue; /* three quarters of a second to settle after a landing */ const a = Math.abs(f.y - y.y) / Math.max(0.01, Math.abs(f.x - y.x)); worst = Math.max(worst, a); if (a > 0.6) held++; near = Math.min(near, Math.abs(f.x - y.x)); } }
  eq(held, 0, `never end on (worst slope ${worst.toFixed(2)})`); ok(near > 0.85, `never one in front of the other (${near.toFixed(2)} apart)`); }
{ const b = duel('down', { gap: 1.2 }); const x = b.you.x; run(b, Array(10).fill({ mx: -1, my: 0, hold: false }), 0); ok(b.you.x < x - 0.2, 'left is left'); run(b, Array(20).fill(RIGHT), 0); ok(b.you.x > x - 0.2, 'right is right'); const y = b.foe.y; ok(Math.abs(b.foe.y - y) < 0.05); }

// ---- the edge: walking never takes you over, a small shove teeters, a flip there goes over for one stick more and he climbs back
{ const b = duel('idle', { gap: 1.2 }); for (let k = 0; k < 300; k++) G.step(b, { mx: -1, my: -1, hold: false }); ok(G.inside(b.leafId, b.you.x, b.you.y) > G.BRINK - 0.08, 'walking stops at the brink'); ok(b.you.st !== 'out'); }
{ const b = duel('coil', { gap: 1.3 }); b.need = 1; run(b, tap); eq(b.phase, 'over', 'the last stick ends it'); eq(b.winner, 0); for (let k = 0; k < 200; k++) G.step(b, NONE); eq(b.foe.st, 'down', 'the loser stays down'); }
// on his back he scrambles for the middle; near the rim one good poke is enough, from the middle it takes several
const rimR = G.rim('ketapang', 0), flat = (from) => { const b = duel('down', { gap: 1.2 }); Object.assign(b.you, { x: rimR - from - 1.2, y: 0 }); Object.assign(b.foe, { x: rimR - from, y: 0.05 }); return b; };
{ const b = flat(0.3), ev = run(b, tap, 30); ok(ev.some((e) => e.e === 'hit' && e.kind === 'push')); ok(ev.some((e) => e.e === 'out' && e.side === 1), 'near the rim one shove does it'); eq(b.you.sticks, 1); }
{ const b = flat(1.3), ev = run(b, tap, 60); ok(!ev.some((e) => e.e === 'out'), 'from further in one shove does not'); }
{ const b = flat(1.2); Object.assign(b.you, { x: -1 }); const x = b.foe.x; run(b, [], 80); ok(b.foe.x < x - 0.2, 'left alone he works his way in'); run(b, [], 40); ok(['rise', 'idle'].includes(b.foe.st), 'and rights himself'); }
{ const b = flat(1.2), ev = run(b, Array(90).fill(RIGHT), 0); ok(!ev.some((e) => e.e === 'out'), 'only leaning on him does not get him over'); }
// on your own back, pressing gets you up sooner
{ const up = (press) => { const b = duel('idle', { gap: 3 }); b.you.st = 'down'; b.you.t = 0; let k = 0; for (; k < 200 && b.you.st === 'down'; k++) G.step(b, press && k % 10 < 4 ? HOLD : NONE); return k; }; ok(up(true) < up(false) * 0.65, 'wriggling helps'); }
// about one flip in three goes over the edge, for someone who goes for it
{ let f = 0, o = 0; for (const rv of G.LADDER) { const r = rate(rv, (s) => person(s, { seen: known(rv) }), 60, {}); f += r.flips; o += r.outs; } const q = o / f; ok(q > 0.12 && q < 0.4, `edge after a flip: ${(q * 100).toFixed(0)}%`); }

// shoving somebody on his back, or as he gets up, never counts towards being puffed out
for (const foe of ['down', 'rise']) { const b = duel(foe, { gap: 1.2 }), w = b.you.wind; b.foe.st = foe; const ev = run(b, [...tap, ...tap], 20); ok(!ev.some((e) => e.e === 'tired') && b.you.wind <= w, `poking one who is ${foe} does not tire you`); }
// he rocks before he is up, long enough to get clear
{ const b = flat(1.2); Object.assign(b.you, { x: -1 }); const at = {}; for (let k = 0; k < 200 && !at.rise; k++) { G.step(b, NONE); for (const e of b.events) at[e.e] ??= k; } ok(at.stir > 0 && at.rise - at.stir >= G.STIR - 2, `a sign ${at.rise - at.stir} ticks before he is up`); }
// one fall, one stick: whoever went over comes back to his mark, and so does the other
{ const b = flat(0.3); run(b, tap, 30); eq(b.foe.st, 'out'); let k = 0; while (b.foe.st === 'out' && k++ < 200) G.step(b, NONE); ok(k < 90, `back in ${k} ticks`); for (const s of [b.you, b.foe]) ok(G.inside('ketapang', s.x, s.y) > 1, 'both start again well in from the edge'); }
// Raja's temper turns twice in every bout, and he is never over in a moment
{ let few = 0, quick = 1e9; for (const skill of [0, 0.3, 0.85]) for (let s = 1; s <= 80; s++) { const b = G.newBout({ seed: s, rival: 'raja', teach: true, skill }), h = person(s, { skill: 0.97, called: 0.99, lapse: 0.05, seen: known('raja') }); let n = 0, secs = 0; while (b.phase !== 'over') { G.step(b, h(b)); secs += 1 / 60 / b.scale; n += b.events.filter((e) => e.e === 'angry').length; } if (n !== 2) few++; quick = Math.min(quick, secs); } eq(few, 0, 'two tempers every time'); ok(quick > 30, `the quickest is ${quick.toFixed(0)} s`); console.log(`  the quickest anyone beats Raja: ${quick.toFixed(0)} s`); }

// somebody whose hands are always just as late as he is quick does not bang heads with him all morning: he eases off
for (const n of [20, 24, 28, 32]) for (const rv of G.LADDER) { let worst = 0; for (let s = 1; s <= 12; s++) { const b = G.newBout({ seed: s, rival: rv, teach: true, skill: 0.5 }); let row = 0, h = 0; while (b.phase !== 'over') { const fo = b.foe, i = { ...NONE }; if (h > 0) { h--; i.hold = true; } else if (b.phase === 'fight' && b.you.st === 'idle') { if ((fo.st === 'coil' || fo.st === 'dizzy') && fo.t >= n) { h = 4; i.hold = true; } else if (fo.guard && b.brain.t >= n) { h = b.you.full + 3; i.hold = true; } } G.step(b, i); for (const e of b.events) if (e.e === 'hit') { row = e.kind === 'clash' ? row + 1 : e.kind === 'topple' ? 0 : row; worst = Math.max(worst, row); } } } ok(worst <= 4, `${rv} against ${n} ticks: ${worst} clashes in a row`); }

// doing only what Enzo says wins every story bout, however sharp the rival has become
{ const bad = []; for (const rv of G.LADDER) for (const skill of [0, 0.3, 0.6, 1]) for (let s = 1; s <= 5; s++) { const b = G.newBout({ seed: s * 31, rival: rv, teach: true, skill }), h = obeyer(s, G.SLOW + 2, null, 6); while (b.phase !== 'over') G.step(b, h(b)); if (b.winner !== 0) bad.push(`${rv} ${skill} ${s}`); } eq(bad.join(), '', 'lost while doing as Enzo says'); }

// a seed replays a bout exactly
eq(JSON.stringify(play('raja', person(4), 4)), JSON.stringify(play('raja', person(4), 4)));
// he notices blind tapping, and forgets it when you read him
{ const b = duel('idle', { guard: true, rival: 'raja' }); run(b, tap, 20); ok(b.brain.habit > 0.3, 'a wasted tap is noticed'); const c = duel('coil', { rival: 'raja' }); c.brain.habit = 1; run(c, tap, 20); ok(c.brain.habit < 0.6, 'a good read is respected'); }
// one new thing a match, and the lesson is shown until it is learnt, but not for ever
for (const [rival, never] of [['tiger', ['guard', 'jab', 'fake']], ['permata', ['jab', 'fake']], ['dragon', ['fake']]]) { let bad = 0; for (let seed = 1; seed <= 60; seed++) { const b = G.newBout({ seed, rival, teach: true }), h = person(seed); while (b.phase !== 'over' && b.t < 8000) { G.step(b, h(b)); for (const e of b.events) if (e.e === 'tell' && !e.counter && never.includes(e.kind)) bad++; } } eq(bad <= (rival === 'permata' ? 20 : 0), true, `${rival} keeps to his lesson (${bad})`); }
for (const rival of G.LADDER.slice(0, 4)) { const L = G.RIVALS[rival].lesson, b = G.newBout({ seed: 5, rival, teach: true }), h = obeyer(5); let first = null, learnt = false; while (b.phase !== 'over' && b.t < 8000) { G.step(b, h(b)); for (const e of b.events) { if (e.e === 'tell' && !first) first = e.kind; if (e.e === 'learnt') learnt = true; } } eq(first, L, `${rival} opens with the lesson`); ok(learnt, `and it can be learnt by listening`); const c = G.newBout({ seed: 5, rival, teach: true }); while (c.phase !== 'over' && c.t < 9000) G.step(c, NONE); eq(c.winner, 1, `${rival} beats someone who never answers`); }
// pokes at nothing: a few in a row and your spider is puffed, one now and then is free
{ const b = duel('idle', { gap: 3.6 }), ev = run(b, [...tap, ...Array(34).fill(NONE), ...tap], 20); ok(ev.some((e) => e.e === 'tired'), 'two quick wild pokes tire you'); const c = duel('idle', { gap: 3.6 }), e2 = run(c, [...tap, ...Array(330).fill(NONE), ...tap], 20); ok(!e2.some((e) => e.e === 'tired'), 'two slow ones do not'); }
// a mistake is answered: a poke that bounces brings his jump while you are still dizzy
for (const rival of ['permata', 'wayang', 'raja']) { let hit = 0; for (let seed = 1; seed <= 40; seed++) { const b = duel('idle', { guard: true, rival }); b.rng = seed * 991; b.style = { ...G.RIVALS[rival].style, counter: 1 }; b.heat = 1; const ev = run(b, tap, 90); if (ev.some((e) => e.e === 'hit' && e.by === 1 && e.kind === 'topple')) hit++; } ok(hit > 30, `${rival} makes you pay for a wild poke (${hit}/40)`); }
// a fed spider rolls out of the first flip, once
{ const b = duel('coil'); b.brain.dur = 5; b.you.fed = true; const ev = run(b, [], 60); eq(ev.find((e) => e.e === 'hit')?.kind, 'saved'); eq(b.foe.sticks, 0); eq(b.you.fed, false); }
// a long bout ends: the bamboo knocks, twenty seconds more, most sticks wins and level stays with the champion
{ const end = (you, foe) => { const b = duel('down'); b.you.sticks = you; b.foe.sticks = foe; b.stats.ticks = G.BELL - 5; let bell = false; for (let k = 0; k < G.LAST + 40 && b.phase !== 'over'; k++) { b.foe.st = 'down'; b.foe.t = 0; G.step(b, NONE); bell ||= b.events.some((e) => e.e === 'bell'); } ok(bell); eq(b.how, 'time'); return b.winner; }; eq(end(2, 1), 0); eq(end(1, 2), 1); eq(end(1, 1), 1, 'level stays with him'); }
// the places: a wet leaf slides further, a lid is narrow, a crowd pays double for the edge
{ const slide = (twist) => { const b = duel('coil', { twist, level: 1 }); const x = b.foe.x; b.style.up = 1; run(b, tap, 24); return Math.abs(b.foe.x - x); }; ok(slide('wet') > slide(null) * 1.4, 'wet is slippery'); ok(G.rim('lid', 0) < G.rim('ketapang', 0) * 0.8, 'the lid is short'); const b = duel('down', { gap: 1.2, twist: 'crowd', level: 1 }); Object.assign(b.foe, { x: G.rim('ketapang', 0) - 0.25, y: 0 }); b.you.x = b.foe.x - 1.2; run(b, tap, 30); eq(b.you.sticks, 2, 'the crowd pays two for the edge'); }

// the catch: he jumps away once to show what a crouch means, then the obvious thing works
{ const c = G.newCatch(3), ev = []; const to = () => { const p = G.catchAt(c), dx = p.x - c.hx, dy = p.y - c.hy; return { mx: Math.abs(dx) > 0.1 ? Math.sign(dx) : 0, my: Math.abs(dy) > 0.1 ? Math.sign(dy) : 0, hold: false }; };
  for (let k = 0; k < 3000 && c.st !== 'caught'; k++) { const low = c.st === 'coil' && c.stT > 20 && G.inReach(c) && c.hops > 0; G.stepCatch(c, { ...to(), hold: low }); ev.push(...c.events.map((e) => e.e)); } eq(c.st, 'caught'); ok(c.hops === 1, 'one jump, then caught'); ok(ev.indexOf('coil') < ev.indexOf('hop')); }
{ const c = G.newCatch(5); let k = 0; for (; k < 60 * 60 && c.st !== 'caught'; k++) { const p = G.catchAt(c); G.stepCatch(c, { mx: Math.sign(p.x - c.hx), my: Math.sign(p.y - c.hy), hold: k % 20 < 4 }); } eq(c.st, 'caught', 'a masher catches him too, in the end'); ok(k < 60 * 45); }

// the save, and the way through: five matches, then the run, where nobody comes back the same
eq(G.parseSave('{bad').stage, 0); eq(G.parseSave(null).boxes.length, 0); eq(G.parseSave(JSON.stringify({ boxes: [{ kind: 'nope' }], stage: 3 })).stage, 0, 'no boxes, no stage'); eq(G.parseSave(JSON.stringify({ boxes: [{ kind: 'steady' }], stage: 99 })).stage, G.LADDER.length + 1);
{ let s = { ...G.fresh(), stage: 1, boxes: [{ kind: 'steady', name: 'Kaya', fed: true, wins: 0 }] }; s = G.settle(s, false).save; eq(s.stage, 1, 'a loss keeps the match'); eq(s.flies, 1, 'and brings a fly'); eq(s.tries, 1); eq(G.setup(s, 1).tries, 1, 'and an easier rival'); eq(s.boxes[0].fed, false);
  const met = []; let joined = null; while (G.inStory(s)) { met.push(G.nextMatch(s).rival); ({ save: s, joined } = G.settle(s, true)); } assert.deepEqual(met, ['tiger', 'permata', 'dragon', 'wayang', 'raja']); eq(joined, 'hasty', 'Raja’s cousin joins'); eq(s.boxes.length, 2);
  const run = []; for (let k = 0; k < G.CHAMP; k++) { const m = G.nextMatch(s); run.push(m); eq(m.level, k + 1); s = G.settle(s, true).save; } eq(run[0].rival !== 'tiger' && run[0].rival !== 'raja', true, 'after Raja, somebody else'); ok(run.every((m) => m.twist), 'every match of the run has a twist'); eq(new Set(run.map((m) => m.twist)).size, 4, 'and all four turn up'); eq(s.best, G.CHAMP); eq(s.boxes.length, 3, 'Batu joins on the way'); const l = G.settle({ ...s, best: 3, streak: 3 }, false).save; eq(l.streak, 3, 'before champion a loss costs nothing'); eq(G.settle(s, false).save.streak, 0); for (let k = 0; k < 12; k++) ok(G.nextMatch({ ...s, streak: k }).twist); }

// ---- people. Bands round the design's targets, for somebody 300 ms late who reads three poses in four rightly
const N = 140, band = (v, a, b, m) => ok(v >= a && v <= b, `${m}: ${v.toFixed(2)} is not in ${a} to ${b}`), flatRead = { called: 0.75 }, who = (rv, o) => (s) => person(s, { ...o, seen: known(rv) });
const win = { tiger: [0.88, 1], permata: [0.82, 1], dragon: [0.7, 0.95], wayang: [0.7, 0.97], raja: [0.48, 0.82] }, lost = { tiger: [0.3, 1.8], permata: [1.1, 2.8], dragon: [2.4, 4.2], wayang: [2.6, 4.6], raja: [4.6, 7.2] }; const got = {};
for (const rv of G.LADDER) {
  const r = got[rv] = rate(rv, who(rv, flatRead), N); band(r.win, ...win[rv], `beats ${rv}`); band(r.lost, ...lost[rv], `sticks lost to ${rv}`); band(r.time, 0, 0.03, `${rv} ended by the bamboo`);
  band(rate(rv, masher, N).win, 0, rv === 'tiger' ? 1 /* the first match can be won by mashing, though not for nothing; the second cannot */ : 0.05, `mashing against ${rv}`); band(rate(rv, holder, 60).win, 0, 0.25, `only ever holding against ${rv}`); eq(rate(rv, idler, 30).win, 0, `standing still loses to ${rv}`);
  const i = rate(rv, idler, 30); ok(i.secs < 60, `${rv} goes for someone who only waits (beaten in ${i.secs.toFixed(0)} s)`);
}
ok(got.tiger.lost < got.permata.lost && got.permata.lost < got.dragon.lost && got.dragon.lost < got.raja.lost && got.wayang.lost < got.raja.lost, 'a steady climb');
// mashing does not win Permata's last stick either
{ let won = 0; for (let s = 1; s <= N; s++) { const b = G.newBout({ seed: s, rival: 'permata' }), h = masher(s); b.you.sticks = b.need - 1; while (b.phase !== 'over' && !b.foe.sticks && b.t < 5000) G.step(b, h(b)); if (b.winner === 0) won++; } band(won / N, 0, 0.35, 'mashing for the last stick against Permata'); console.log(`  mashing takes the last stick off Permata ${(won / N * 100).toFixed(0)}% of the time`); }
// the slow player, and the help after a loss
{ const o = { ...flatRead, slow: G.SLOW }, a = rate('raja', who('raja', o), N), h = rate('raja', who('raja', o), N, { tries: 1, fed: true }); band(a.win, 0.4, 0.85, 'a slow player against Raja'); ok(h.win > a.win + 0.03, `a loss helps (${a.win.toFixed(2)} to ${h.win.toFixed(2)})`); }
ok(rate('tiger', masher, N).lost > 1.4, 'and mashing costs sticks even there');
// a trained rival has a new trick, not only quicker legs
for (const rv of G.LADDER) { const strings = (level) => { const out = new Set(); for (let seed = 1; seed <= 12; seed++) { const b = G.newBout({ seed, rival: rv, level, teach: false }), h = person(seed, { seen: known('raja') }); let was = -1; while (b.phase !== 'over' && b.t < 5000) { G.step(b, h(b)); if (b.brain.n !== was) { was = b.brain.n; out.add([b.brain.plan === 'coil' && b.brain.feint ? 'fake' : b.brain.plan, ...b.brain.next].join()); } } } return out; }, a = strings(0), c = strings(3), trick = G.TRICKS[rv].w[0][1].join(); ok(c.has(trick), `${rv} shows the new trick (${trick})`); ok(!a.has(trick), `${rv} did not have it in the story`); }
// he meets you where you are: the better you read, the sharper he gets, and it is carried from bout to bout
{ const go = (o) => { const log = []; for (let k = 1; k <= 60; k++) campaign(k, o, false, log); return log.filter((q) => q.first); }, sharp = go({ skill: 0.97, called: 0.99, lapse: 0.05 }), slow = go({ skill: 0.65, slow: G.SLOW, called: 0.75 }), of = (l, rv, f) => { const a = l.filter((q) => q.rival === rv); return a.reduce((x, q) => x + f(q), 0) / a.length; };
  band(of(sharp, 'raja', (q) => +q.won), 0.68, 0.95, 'the best reader against Raja'); band(of(sharp, 'raja', (q) => q.foe), 4.6, 7.4, 'and what it costs'); band(of(slow, 'raja', (q) => +q.won), 0.45, 0.85, 'the slowest reader against Raja'); ok(of(sharp, 'raja', (q) => q.heat) > of(slow, 'raja', (q) => q.heat) + 0.3, 'he can tell them apart'); ok(of(sharp, 'dragon', (q) => q.foe) > 2.4, 'nobody walks over Dragon');
  const s = { ...G.fresh(), stage: 1, boxes: [{ kind: 'steady', name: 'Kaya', fed: false, wins: 0 }] }, up = G.settle(s, true, 0.9).save; ok(up.skill > s.skill + 0.2, 'a good bout is remembered'); eq(G.setup(up, 1).skill, up.skill); eq(G.parseSave(JSON.stringify(up)).skill, up.skill); eq(G.parseSave(JSON.stringify({ ...up, skill: 'x' })).skill, G.SKILL0); }
{ const c = Array.from({ length: 24 }, (_, k) => campaign(k + 1, flatRead)), m = c.reduce((a, x) => a + x.secs, 0) / 24 / 60, b = c.reduce((a, x) => a + x.bouts, 0) / 24; band(m, 2.4, 6, 'minutes on the leaf in the story'); band(b, 5, 8, 'bouts in the story'); }
console.log(`Matchbox: ${n} checks passed`);
