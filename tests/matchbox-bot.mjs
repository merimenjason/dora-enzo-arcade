// Matchbox bots. `obeyer` does only what Enzo's bubble says, a set time after it appears. `person` reads each pose late, now
// and then wrongly, and loses the thread now and then. `masher`, `idler` and `holder` do not read at all. Run directly it
// prints the balance table, how often each rival really attacks, and how long the slice lasts.
//
// `person` was fitted to the second blind play (300 ms before every reaction): on that build it lost 0 sticks to Tiger and
// 0.6 to Permata and split with Raja, as the player did. The older bot misread a pose Enzo was calling out loud 28% of the
// time, which nobody does, so every stick it lost was its own doing and it hid that the first two rivals never attacked.
import { newBout, step, rand, dist, inside, TAP_REACH, RIVALS, LADDER, SLOW, CHAMP, newCoach, coachStep, fresh, setup, nextMatch, settle, inStory } from '../.checks/matchbox-game.js';

const NONE = { mx: 0, my: 0, hold: false };
/** walks up to a spider on his back and shoves him towards the nearer edge: the obvious thing */
const pusher = (r) => { let wait = 0; return (b) => { const y = b.you, f = b.foe; if (wait > 0) { wait--; return NONE; } if (y.st !== 'idle') return NONE; const d = dist(y, f); if (d < 1.45) { wait = 3 + Math.floor(rand(r) * 8); return { ...NONE, hold: true }; } return { mx: Math.abs(f.x - y.x) > 0.2 ? Math.sign(f.x - y.x) : 0, my: 0, hold: false }; }; };
/** does what the bubble says `slow` ticks after it comes up, and nothing else. `log` gets [call, what came of it] */
export const obeyer = (seed, slow = SLOW, log = null, tapFor = 3) => {
  const c = newCoach(), r = { rng: seed * 31 + 5 }, shove = pusher(r), plan = []; let last = null, holding = false, press = 0, tap = 0, open = null, waits = false, shoves = false; const say = (id, good, b) => log?.push([id, good, b.rival, b.level, b.twist, b.t]);
  return (b) => {
    if (open) for (const e of b.events) if (e.e === 'hit' && (e.kind === 'topple' || e.kind === 'saved' || (open === 'still' && e.kind === 'bounce'))) { const good = open === 'still' ? e.kind === 'bounce' && e.by === 1 : e.by === 0; log?.push([open, good, b.rival, b.level, b.twist, b.t]); open = null; break; } else if (open === 'still' && e.e === 'land' && e.side === 1) { log?.push([open, true, b.rival, b.level, b.twist, b.t]); open = null; break; }
    // "wait": nobody who waits is flipped before there is something better to do. "push": the shove lands before he is up
    for (const e of b.events) if (e.e === 'hit') { if (waits && e.by === 1 && (e.kind === 'topple' || e.kind === 'saved')) { waits = false; say('wait', false, b); } if (shoves && e.by === 0 && e.kind === 'push') { shoves = false; say('push', true, b); } }
    if (waits && b.brain.plan === 'stroll') { waits = false; say('wait', true, b); } if (shoves && b.foe.st !== 'down' && b.phase === 'fight') { shoves = false; say('push', b.foe.st === 'out', b); }
    coachStep(c, b, () => true); if (c.id === 'push') shoves = true; if (c.id === 'wait') waits = true; else if (waits && c.id) { waits = false; say('wait', true, b); }
    if (c.id !== last) { last = c.id; if (c.id) plan.push([c.id, b.t + slow]); if (['poke', 'jump', 'go', 'still'].includes(c.id) && !open) open = c.id; else if (open === 'still' && c.id && c.id !== 'go') open = c.id === 'poke' || c.id === 'jump' ? c.id : open; }
    if (tap > 0) { tap--; return { ...NONE, hold: true }; }
    while (plan.length && plan[0][1] <= b.t) { const [id] = plan.shift(); if (id === 'poke' || id === 'go') { tap = tapFor - 1; return { ...NONE, hold: true }; } if (id === 'jump') holding = true; if (id === 'let') holding = false; }
    if (holding) { if (b.you.st === 'down') holding = false; return { ...NONE, hold: true }; }
    if (c.id === 'up' && b.t - c.at >= slow) { press = (press + 1) % 14; return { ...NONE, hold: press < 4 }; }
    if (c.id === 'push' && b.t - c.at >= slow) return shove(b);
    return NONE;
  };
};
/** @param skill share of poses read rightly; `slow` ticks to react (18 is 300 ms); `seen` what they have learnt, so that a pose
 *  Enzo is calling is read as he calls it */
export const person = (seed, { skill = 0.75, slow = 18, jit = 6, lapse = 0.1, called = 0.92, seen = null, calls = true } = {}) => {
  const r = { rng: seed * 7919 + 13 }, shove = pusher(r), c = newCoach(); let key = '', at = 0, need = slow, plan = '', mode = '', gold = 0, wait = 0, press = 0, drift = 0, mx = 0;
  const late = () => slow + Math.floor(rand(r) * jit) + (rand(r) < lapse ? 16 : 0);
  return (b) => {
    const f = b.foe, y = b.you; if (seen) for (const e of b.events) if (e.e === 'hit' && e.by === 0 && e.kind === 'topple') seen[e.on] = (seen[e.on] ?? 0) + 1;
    if (calls) coachStep(c, b, (id) => { const k = { poke: 'coil', jump: 'guard', hold: 'guard', let: 'guard', still: 'cock', wait: 'fake' }[id]; return b.twist !== 'dusk' && (!k || !seen || (seen[k] ?? 0) < 3 || b.foe.sticks - b.you.sticks >= 2); });
    // a fake looks like a crouch until its tail has had time to wag, or not
    const k = f.st === 'coil' ? (b.brain.feint && (key === 'fake' || (key === 'coil' && b.t - at > 9)) ? 'fake' : 'coil') : f.guard ? 'guard' : f.st;
    if (y.st === 'dizzy' && y.t < 3) key = ''; // a mistake makes you look again
    if (k !== key) { const from = key; key = k; at = b.t; need = late(); if (from === 'coil' && k === 'fake') at -= 9; const told = calls && c.id && c.id !== 'push' && c.id !== 'up'; if (k === 'coil' && !told && b.style.w.some(([q, p]) => q > 0.05 && p.includes('fake'))) need += 8; const /* is that tail wagging? it takes a moment to be sure */ right = rand(r) < (told ? Math.max(called, skill) : k === 'dizzy' || k === 'down' ? Math.max(0.9, skill) : skill); plan = right ? k : k === 'guard' ? 'coil' : k === 'coil' ? (rand(r) < 0.5 ? 'guard' : 'none') : k === 'fake' || k === 'cock' ? 'coil' : 'none'; }
    if (b.phase !== 'fight') return NONE; const ripe = b.t - at >= need;
    if (y.st === 'down') { press = (press + 1) % 14; return { ...NONE, hold: press < 4 && y.t > slow }; }
    if (y.st === 'coil') { if (mode !== 'jump') return NONE; if (y.t >= y.full && !gold) gold = b.t + Math.round(late() * 0.6); if (gold && b.t >= gold) { mode = ''; gold = 0; return NONE; } return { ...NONE, hold: true }; }
    mode = ''; gold = 0; if (wait > 0) { wait--; return NONE; } if (y.st !== 'idle') return NONE;
    if (f.st === 'down' && ripe && plan === 'down') return shove(b);
    const pose = ['coil', 'dizzy', 'guard', 'fake', 'cock'].includes(k);
    if (ripe && pose && (plan === 'coil' || plan === 'dizzy') && dist(y, f) < TAP_REACH + 0.1) { wait = 14; return { ...NONE, hold: true }; }
    if (ripe && pose && plan === 'guard') { mode = 'jump'; return { ...NONE, hold: true }; }
    if (pose) return NONE; if (f.st !== 'down' && f.st !== 'out' && y.x * (f.x - y.x) < 0 && inside(b.leafId, y.x, y.y) < 1 && ripe) return { ...NONE, mx: Math.sign(f.x - y.x) }; // your back is to the edge: you walk in
    if (dist(y, f) > 2.5) return { ...NONE, mx: Math.sign(f.x - y.x) };
    if (--drift < 0) { drift = 20 + rand(r) * 50; mx = rand(r) < 0.7 ? 0 : rand(r) < 0.5 ? 1 : -1; } return { ...NONE, mx };
  };
};
/** presses as fast as a finger does, four to six times a second, never quite evenly */
export const masher = (seed = 1) => { const r = { rng: seed * 5003 + 7 }; let t = 0, gap = 12; return () => { if (++t >= gap) { t = 0; gap = 10 + Math.floor(rand(r) * 5); } return { mx: 0, my: 0, hold: t < 5 }; }; };
export const idler = () => () => NONE;
export const holder = () => { let h = 0; return (b) => { h++; if (h > b.you.full + 6) { h = 0; return NONE; } return { ...NONE, hold: true }; }; };

/** what someone who has got as far as this rival has already learnt */
export const known = (rival) => ({ coil: rival === 'tiger' ? 0 : 3, guard: LADDER.indexOf(rival) < 2 ? 0 : 3, cock: LADDER.indexOf(rival) < 3 ? 0 : 3, dizzy: 3 });
export function play(rival, bot, seed, o = {}, cap = 60 * 240) {
  const b = newBout({ seed, rival, teach: !o.level, ...o }), n = { threats: 0, flips: 0, outs: 0, flipped: 0, outed: 0, secs: 0 };
  while (b.phase !== 'over' && b.t < cap) { step(b, bot(b)); n.secs += 1 / 60 / b.scale; for (const e of b.events) { if (e.e === 'tell' && e.kind !== 'fake') n.threats++; if (e.e === 'hit' && e.kind === 'topple') n[e.by ? 'flipped' : 'flips']++; if (e.e === 'out') n[e.side ? 'outs' : 'outed']++; } } b.count = n; return b;
}
export function rate(rival, make, n, o = {}) {
  const a = { win: 0, secs: 0, lost: 0, time: 0, threats: 0, flips: 0, outs: 0, flipped: 0, outed: 0 };
  for (let s = 1; s <= n; s++) { const b = play(rival, make(s), s, o); if (b.winner === 0) a.win++; if (b.how === 'time') a.time++; a.lost += Math.min(b.need, b.foe.sticks); a.secs += b.count.secs; for (const k of ['threats', 'flips', 'outs', 'flipped', 'outed']) a[k] += b.count[k]; }
  for (const k in a) a[k] /= n; return a;
}
/** a first-timer's story in game seconds: every loss is tried again, with the fly it brings and Enzo's extra help. `run` goes on to champion */
export function campaign(seed, o = {}, run = false, log = null) {
  let s = { ...fresh(), stage: 1, boxes: [{ kind: 'steady', name: 'Kaya', fed: false, wins: 0 }] }, secs = 0, bouts = 0; const seen = {}, tries = {};
  while (bouts < 60 && (inStory(s) || (run && s.best < CHAMP))) {
    if (s.flies > 0) s = { ...s, flies: s.flies - 1, boxes: s.boxes.map((x) => ({ ...x, fed: true })) }; const { seed: sd, rival, ...rest } = setup(s, seed * 131 + bouts), b = play(rival, person(seed * 97 + bouts, { ...o, seen }), sd, rest);
    secs += b.count.secs; bouts++; tries[rival] = (tries[rival] ?? 0) + 1; log?.push({ rival, level: rest.level, twist: rest.twist, you: Math.min(b.need, b.you.sticks), foe: Math.min(b.need, b.foe.sticks), won: b.winner === 0, first: s.tries === 0, secs: b.count.secs, how: b.how, heat: b.heat, need: b.need, count: b.count }); s = settle(s, b.winner === 0, b.heat).save;
  }
  return { secs, bouts, tries };
}
export { nextMatch };
if (process.argv[1]?.endsWith('matchbox-bot.mjs')) {
  const N = Number(process.env.N ?? 200), pc = (v) => `${(v * 100).toFixed(0).padStart(3)}%`;
  const row = (name, rival, make, o = {}) => { const r = rate(rival, make, N, o); console.log(name.padEnd(30), RIVALS[rival].name.padEnd(8), `${o.level ? 'lv' + o.level : 'story'}${o.twist ? ' ' + o.twist : ''}`.padEnd(10), `win ${pc(r.win)}`, `lost ${r.lost.toFixed(1)} of ${RIVALS[rival].need}`, `${r.secs.toFixed(0).padStart(3)} s`, `poses ${r.threats.toFixed(1)}`, `his edge ${pc(r.outs / Math.max(0.01, r.flips))} of flips, yours ${pc(r.outed / Math.max(0.01, r.flipped))}`, `bamboo ${pc(r.time)}`); };
  for (const rv of LADDER) { const p = (o) => (s) => person(s, { ...o, seen: known(rv) }); row('75%, 300 ms', rv, p({ called: 0.75 })); row('  once beaten, fed', rv, p({ called: 0.75 }), { tries: 1, fed: true }); row('careful, 88%, 300 ms', rv, p({ skill: 0.88, called: 0.96 })); row('slow, 75%, 450 ms', rv, p({ slow: 27, called: 0.75 })); row('  once beaten, fed', rv, p({ slow: 27, called: 0.75 }), { tries: 1, fed: true }); row('  twice beaten, fed', rv, p({ slow: 27, called: 0.75 }), { tries: 2, fed: true }); row('obeys every call at 450 ms', rv, (s) => obeyer(s)); row('masher', rv, masher); row('holds every time', rv, holder); row('does nothing', rv, idler); console.log(''); }
  if (!process.env.SHORT) { let s = { ...fresh(), stage: LADDER.length + 1 }; for (let k = 0; k < 8; k++) { const m = nextMatch({ ...s, streak: k, best: k }); row('careful, 88%, 300 ms', m.rival, (q) => person(q, { skill: 0.88, seen: known('raja') }), { level: m.level, twist: m.twist }); row('person, 75%, 300 ms', m.rival, (q) => person(q, { seen: known('raja') }), { level: m.level, twist: m.twist }); } }
  for (const [name, o] of [['75%, 300 ms', { called: 0.75 }], ['slow 75%, 450 ms', { slow: 27, called: 0.75 }], ['careful 88%', { skill: 0.88, called: 0.96 }]]) for (const run of [false, true]) { const c = Array.from({ length: Math.min(N, 80) }, (_, i) => campaign(i + 1, o, run)), m = (f) => c.reduce((a, x) => a + f(x), 0) / c.length; console.log(`${name}, ${run ? 'to champion' : 'the story'}: ${(m((x) => x.secs) / 60).toFixed(1)} min on the leaf in ${m((x) => x.bouts).toFixed(1)} bouts; tries ${LADDER.map((r) => `${RIVALS[r].name} ${m((x) => x.tries[r] ?? 0).toFixed(1)}`).join(', ')}`); }
}
