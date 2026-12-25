// Hawker Heights: the rules. Compile the engine into .checks/ first (see package.json).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as G from '../.checks/hawker-heights-game.js';

const { act } = G, run = (s) => { let n = 0; while (s.phase === 'open') { G.step(s); assert.ok(++n < 3000, 'the day ends'); } return n; };
const rich = (seed = 1, star = 5) => { const s = G.fresh(seed); s.cash = 1e6; s.pts = 1e4; s.star = star; return s; };

// ---- the data: every set and clash is between real stalls, and no pair is both
for (const x of G.SETS) { assert.ok(G.STALLS[x.a] && G.STALLS[x.b] && x.a !== x.b, x.id); assert.equal(G.findSet(x.b, x.a), x); assert.equal(G.clash(x.a, x.b), null); }
assert.equal(new Set(G.SETS.map((x) => [x.a, x.b].sort().join())).size, G.SETS.length, 'no set is listed twice');
for (const k of Object.keys(G.STALLS)) assert.ok(G.SETS.some((x) => x.a === k || x.b === k), k + ' belongs to a set');
assert.match(G.clash('durian', 'kopi'), /smell/); assert.match(G.clash('ice', 'satay'), /ice/); assert.match(G.clash('laksa', 'wanton'), /noodle/);

// ---- a seed replays a game exactly, and a save in the middle of a day carries on the same
{
  const a = rich(7), b = rich(7);
  for (const s of [a, b]) { act.rent(s, 'R0', 'toast'); act.rent(s, 'L1', 'satay'); act.start(s); for (let i = 0; i < 250; i++) G.step(s); }
  assert.deepEqual(a, b);
  const c = G.load(JSON.stringify(a)); run(a); run(c); assert.deepEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(c)));
}

// ---- neighbours: a set pays more, a clash pays less, and moving a stall changes both
{
  const s = rich(); act.rent(s, 'R0', 'toast'); assert.equal(s.sets['kopi+toast'], 0); assert.equal(G.mult(s, 'L0'), 1.25);
  act.rent(s, 'R2', 'durian'); act.rent(s, 'R1', 'satay'); assert.equal(G.mult(s, 'R1'), .8); assert.equal(G.mult(s, 'R2'), .8);
  assert.equal(act.swap(s, 'R0', 'L2'), ''); assert.equal(G.mult(s, 'L0'), 1); act.start(s); assert.notEqual(act.swap(s, 'R0', 'L2'), '', 'no moving while open');
  s.sets['kopi+toast'] = 4; assert.equal(G.setPc(G.setLv(s, 'kopi+toast')), .35); s.sets['kopi+toast'] = 10; assert.equal(G.setPc(G.setLv(s, 'kopi+toast')), .5);
}

// ---- goals: improving is not training; training a hawker or Enzo is, and a packed-away hawker still counts
{
  const s = rich(); s.goal = 3; act.up(s, 'L0'); assert.equal(s.goal, 3); const c = s.cash; act.train(s, 'L0', 'taste'); assert.equal(s.cash, c + 120); assert.equal(s.goal, 5);
  const z = rich(); z.goal = 3; act.teach(z, 'legs'); assert.ok(z.goal > 3);
  const y = rich(); act.rent(y, 'R0', 'toast'); act.train(y, 'R0', 'speed'); act.stow(y, 'R0'); y.goal = 3; act.up(y, 'L0'); assert.ok(y.goal > 3);
  act.rent(y, 'R2', 'toast'); assert.equal(y.slots.R2.speed, 2, 'a packed stall keeps its training'); assert.equal(y.bench.length, 0);
}

// ---- refusals change nothing
{
  const s = G.fresh(2), j = JSON.stringify(s); s.cash = 0; const k = JSON.stringify(s);
  for (const r of [act.rent(s, 'R0', 'toast'), act.rent(s, 'R0', 'durian'), act.rent(s, 'L0', 'toast'), act.rent(s, 'R3', 'toast'), act.up(s, 'L0'), act.build(s, 'fans'), act.build(s, 'lights'), act.expand(s), act.stow(s, 'L0'), act.swap(s, 'R1', 'R2')]) assert.notEqual(r, '');
  assert.equal(JSON.stringify(s), k); assert.ok(j);
  for (const bad of [null, '', '{', '{}', '{"v":2}', '{"v":1}', '[]']) assert.equal(G.load(bad), null);
  const old = JSON.parse(j); delete old.helper; assert.deepEqual(G.load(JSON.stringify(old)).helper, { legs: 1, hands: 1, arms: 1, trained: 0 }, 'saves from before Enzo could train still load');
}

// ---- busy days on all three floors: everyone leaves, no seat is left taken, and the money adds up
for (const wings of [0, 1, 2]) for (const weather of Object.keys(G.WEATHER)) {
  const s = rich(wings ? 5 : 3); for (let i = 0; i < wings; i++) assert.equal(act.expand(s), ''); s.weather = weather; const can = Object.keys(G.STALLS).filter((k) => k !== 'kopi');
  for (const slot of G.chain(s)) if (!s.slots[slot]) act.rent(s, slot, can.pop());
  while (!act.build(s, 'tables')); assert.equal(s.fac.tables, [4, 9, 12][wings]); assert.equal(G.chain(s).length, 6 + wings * 2);
  const cash = s.cash; act.start(s); run(s);
  assert.equal(s.folk.length, 0); assert.deepEqual(s.seats, {}); assert.ok(s.today.served > 30, weather); assert.equal(s.cash - cash, s.today.cash); assert.equal(Object.values(s.today.by).reduce((a, b) => a + b, 0), s.today.cash);
}

// ---- the wings: one after the other, each at its own star and price, with every seat and queue on the floor
{
  const s = rich(3, 2); assert.match(act.expand(s), /3 stars/); s.star = 3; assert.equal(act.expand(s), ''); assert.match(act.expand(s), /4 stars/); s.star = 4;
  s.cash = G.WINGS[1].cost - 1; assert.match(act.expand(s), /cash/); s.cash++; act.start(s); assert.match(act.expand(s), /closing/); run(s); s.cash = G.WINGS[1].cost; assert.equal(act.expand(s), ''); assert.equal(s.cash, 0); assert.match(act.expand(s), /Already/);
  assert.deepEqual(G.chain(s), ['L4', 'L3', 'L2', 'L1', 'L0', 'R0', 'R1', 'R2', 'R3', 'R4']); const [w, d] = G.size(s);
  for (let i = 0; i < 48; i++) { const [x, y] = G.seatXY(i); assert.ok(x < w && y < d, 'seat ' + i); } for (const k of G.chain(s)) { const g = G.slotAt(k); assert.ok(g.qx + g.dx * 3 < w && g.qy + g.dy * 3 < d, k); }
}

// ---- a save from before the second wing: nothing is lost, and the goal it was on still stands
{
  const at = (t) => G.GOALS.findIndex((g) => g.t === t), wing = at('Build the second wing'), was = G.GOALS.filter((g, i) => i !== wing).map((g) => g.t); assert.equal(wing, 14);
  const s = rich(9, 5); act.expand(s); act.rent(s, 'R3', 'toast'); act.rent(s, 'L3', 'durian');
  for (let goal = 0; goal <= was.length; goal++) {
    const j = JSON.parse(JSON.stringify({ ...s, goal })); delete j.wide; const n = G.load(JSON.stringify(j)), code = G.unpack('HH1.' + Buffer.from(JSON.stringify(j)).toString('base64'));
    assert.equal(G.GOALS[n.goal]?.t, goal === wing ? 'Build the second wing' : was[goal]); assert.deepEqual(code, n); assert.equal(n.wide, false); assert.equal(n.big, true);
    assert.deepEqual({ ...n, goal, wide: undefined }, { ...JSON.parse(JSON.stringify(s)), goal, wide: undefined }); assert.deepEqual(G.load(JSON.stringify(n)), n, 'moved on only once');
    assert.equal(act.expand(n), ''); assert.equal(act.rent(n, 'L4', 'laksa'), ''); act.start(n); run(n); assert.deepEqual(G.unpack(G.pack(n)), JSON.parse(JSON.stringify(n)));
  }
}

// ---- a trained Enzo leaves fewer dirty bowls standing
{
  const dirty = (h) => { let n = 0; for (let i = 1; i < 9; i++) { const s = rich(i, 3); [['R0', 'toast'], ['L1', 'satay'], ['R1', 'rice'], ['R2', 'laksa']].forEach((a) => act.rent(s, ...a)); act.build(s, 'tables'); Object.assign(s.helper, h); act.start(s); while (s.phase === 'open') { G.step(s); n += Object.values(s.seats).filter((v) => v === 'dirty').length; } } return n; };
  const a = dirty({}), b = dirty({ legs: 4, hands: 4, arms: 3 }); assert.ok(b < a * .6, `${b} against ${a}`);
}

// ---- contests every fifth day: only the right kind of dish enters, and the day waits for it
{
  const s = rich(4); s.day = 5; s.theme = 'drink'; act.rent(s, 'R0', 'toast'); act.start(s); run(s); assert.equal(s.contest.theme, 'drink');
  assert.notEqual(act.next(s), ''); assert.notEqual(act.enter(s, 'R0'), ''); for (let i = 0; i < 9; i++) act.train(s, 'L0', 'taste'); assert.equal(act.enter(s, 'L0'), '');
  assert.equal(s.contest.place, 0); assert.equal(s.wins, 1); assert.equal(act.next(s), ''); assert.equal(s.day, 6); assert.equal(s.contest, null);
}
// ---- a save as a code: the same game comes out at any moment, and a damaged or meddled code is refused
{
  const s = rich(6, 4); act.rent(s, 'R0', 'toast'); act.rent(s, 'L1', 'laksa'); let n = 0;
  for (let d = 0; d < 6; d++) { act.start(s); while (s.phase === 'open') { if (n++ % 97 === 0) assert.deepEqual(G.unpack(G.pack(s)), JSON.parse(JSON.stringify(s))); G.step(s); } assert.deepEqual(G.unpack(G.pack(s)), JSON.parse(JSON.stringify(s))); if (s.contest) act.enter(s, 'L0'); assert.deepEqual(G.unpack(G.pack(s)), JSON.parse(JSON.stringify(s))); act.next(s); }
  const c = G.pack(s), code = (x) => 'HH1.' + Buffer.from(JSON.stringify(x)).toString('base64'); assert.match(c, /^HH2\.[A-Za-z0-9+/=]+$/);
  assert.ok(G.unpack('  ' + c.replace(/(.{70})/g, '$1\n') + '\n'), 'line breaks are fine'); for (const b of ['', 'hello', c.slice(4), c.slice(0, -40), c.slice(0, 90) + c.slice(99), 'HH1.', 'HH1.e30=']) assert.equal(G.unpack(b), null);
  for (const f of [(q) => { q.theme = '<img src=x onerror=alert(1)>'; }, (q) => { q['<b>'] = 1; }, (q) => { q.slots.L0.k = 'pizza'; }, (q) => { q.fac = {}; q.slots = 4; }]) { const q = JSON.parse(JSON.stringify(s)); f(q); assert.equal(G.unpack(code(q)), null, String(f)); }
  let heard = 0; G.listen(() => heard++); G.unpack(c); assert.equal(heard, 0, 'checking a code makes no noise'); act.start(s); run(s); assert.ok(heard, 'the listener is back'); G.listen(null);
}
// ---- the page hands back what app/globals.css gives to bare elements: pale text for p, a margin under header, faded disabled buttons
{
  const css = readFileSync(new URL('../app/hawker-heights/hawker-heights.css', import.meta.url), 'utf8');
  for (const r of [/\.hh p\{[^}]*font:inherit;color:inherit\}/, /\.hh header\{margin:0\}/, /\.hh button:disabled\{opacity:1/]) assert.match(css, r);
}
console.log('hawker heights: rules, wings, older saves, saves, save codes, neighbours, goals, busy days and contests passed');
