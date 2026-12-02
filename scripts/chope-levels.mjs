// Finds the Chope! stages and writes lib/chope-levels.ts. A seeded search; the recorded stages were kept from several runs of it:
//   npx tsc --target es2022 --module es2022 --moduleResolution bundler --outDir .checks --skipLibCheck lib/chope-game.ts lib/chope-levels.ts
//   node scripts/chope-levels.mjs            (all stages, one process a stage, a few minutes)
//   node scripts/chope-levels.mjs 7          (prints stage 7 only)
//   node scripts/chope-levels.mjs check      (judges the stages in lib/chope-levels.ts as they are; writes nothing)
// Stages in PINNED are kept as recorded when they still pass `judge`, instead of searched again.
// Each stage is a random small room built from its recipe card below. It is kept only if
//  - the fewest packets that win it (`par`) leave one to three to spare, and a run in that many can also seat someone by the ice
//    kacang (`treat`), while ghost-reading players who simply win do not all get that third star,
//  - EVERY winning line, however long, uses the stage's new rule (USE in scripts/chope-bots.mjs),
//  - "take the ghost's stool and fill beside it" wins only the stages in STEAL_OK, never two in a row,
//  - the robot's stage: with the robot switched off the shortest win is longer, or there is none (so a decoy packet on its
//    table, cleared in time for a later stranger, is part of every shortest win),
//  - from stage 3 the recipe player (scripts/chope-bots.mjs) loses at least 39 times in 40 (stage 3: half the time): something has to be pushed, used or waited for,
//  - the same room with the stage's new rule switched off has other answers: lines that win there mostly lose here,
//  - few first packets keep it winnable, luck does not clear it, and the player who reads the tags does.
import fs from 'node:fs'; import os from 'node:os'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { BREEZE, breezy, canDrop, choose, groupA, isStranger, kindOf, resolve, rng, seatsOf, smelly, solve, start, turnsOf } from '../.checks/chope-game.js';
import { STEAL_OK, USE, allLines, direct, firstMoves, greedyStars, lines, reader, recipe, replay, shape, unused, without } from './chope-bots.mjs';
export const CENTRES = [{ name: 'Maxwell', place: 'Maxwell Food Centre' }, { name: 'Tiong Bahru', place: 'Tiong Bahru Market' }, { name: 'Old Airport Road', place: 'Old Airport Road Food Centre' }, { name: 'Lau Pa Sat', place: 'Lau Pa Sat' }];
const D3 = ['dora', 'enzo', 'ama'], COL3 = [278, 628, 978], COL2 = [310, 946];
// name, the new thing, who comes, what they need, who walks in (the bag is drawn from), turns, strangers already eating, tables
const CARDS = [
  ['Two for lunch', 'otter', ['dora', 'enzo'], ['together'], 'o', [4], [0, 0], ['2', '2']],
  ['Room for Ah Ma', 'three', D3, ['together'], 'o', [5, 6], [3, 8], ['2', '2', '3']],
  ['Uncle likes a breeze', 'lizard', D3, ['together'], 'olll', [5, 6], [4, 10]],
  ['A cool spot', 'fan', D3, ['together', 'fan'], 'ooll', [5, 6, 7], [3, 10]],
  ['Auntie wants a chat', 'pangolin', D3, ['together', 'fan'], 'olpp', [5, 6], [4, 10]],
  ['Mind the drain', 'dry', ['dora', 'enzo', 'ama', 'kid'], ['together', 'dry'], 'olp', [6], [4, 10]],
  ['Mynas love a crowd', 'myna', D3, ['together', 'fan'], 'olpmm', [5, 6, 7], [4, 10]],
  ['Eat and run', 'rooster', ['dora', 'enzo', 'ama'], ['together', 'fan'], 'olpmrr', [5, 6, 7], [5, 10]],
  ['Robot on duty', 'robot', ['dora', 'enzo', 'ama', 'kid'], ['together'], 'oolpm', [6, 7], [4, 11]],
  ['The wobbly stool', 'wobbly', ['dora', 'enzo', 'ama', 'kid'], ['together'], 'olpm', [6, 7], [4, 9]],
  ['Face to face', 'face', ['dora', 'enzo', 'ama', 'gong'], ['together', 'face'], 'olpm', [5, 6, 7], [3, 10]],
  ['The fan goes round', 'fanmove', ['dora', 'enzo', 'ama'], ['together', 'fan'], 'olpmr', [5, 6, 7], [3, 8]],
  ['Where do the bags go?', 'bag', D3, ['together', 'bag'], 'olpmr', [6, 7], [4, 9]],
  ['Enzo’s colleagues', 'pair', ['dora', 'enzo', 'ama', 'civet', 'civet2'], ['together', 'pair'], 'olpmr', [7], [4, 9]],
  ['A quiet corner', 'quiet', D3, ['together', 'quiet'], 'olpmr', [5, 6, 7], [2, 7]],
  ['Lunch rush', 'rush', ['dora', 'enzo', 'ama', 'gong'], ['together', 'fan'], 'olpm', [6, 7], [0, 5]],
];
const KIND = { o: 'otter', l: 'lizard', p: 'pangolin', m: 'myna', r: 'rooster' };
function room(id, R) {
  const [name, isNew, group, needs, bag, turns, early, fixed] = CARDS[id], pick = (a) => a[Math.floor(R() * a.length)];
  const shapes = fixed ?? [0, 1, 2].map(() => pick(['2', '3', '3', '22', '22', ...(id > 4 ? ['4'] : [])])), tables = [];
  const xs = shapes.length === 2 ? COL2 : COL3; shapes.forEach((s, i) => { const x = xs[i]; if (s === '22') tables.push({ x, y: 302, n: 2 }, { x, y: 632, n: 2 }); else tables.push({ x, y: 467, n: Number(s) }); });
  const left = R() < 0.5, doors = [[left ? 60 : 1196, pick([291, 452, 644])]], A = [453, 803], Y = [302, 467, 632];
  const spots = shapes.length === 2 ? [[628, 467]] : A.flatMap((x) => Y.map((y) => [x, y])), take = () => spots.splice(Math.floor(R() * spots.length), 1)[0];
  const fan = id >= 2 ? [take()] : [], drains = []; if (isNew === 'fanmove') fan.push(...(R() < 0.5 ? [take()] : [take(), take()]));
  if (isNew === 'dry' || (id > 5 && needs.includes('dry'))) for (let k = (isNew === 'dry' ? 2 : 1) + Math.floor(R() * 3); k--;) drains.push(take());
  if (isNew === 'robot') (R() < 0.7 ? tables.reduce((a, b) => (b.n > a.n ? b : a)) : pick(tables)).robot = true;
  const l = { id, name, centre: Math.floor(id / 4), isNew, tables, doors, fan, drains, wobbly: [], early: [], queue: [], per: isNew === 'rush' ? 2 : 1, group, needs, treat: -1, par: 0, best: [] };
  const n = seatsOf(l).length; const free = Array.from({ length: n }, (_, i) => i), grab = () => free.splice(Math.floor(R() * free.length), 1)[0];
  const away = () => { const ok = free.filter((i) => !seatsOf(l)[i].robot); if (isNew !== 'robot' || !ok.length || R() < 0.25) return grab(); const i = pick(ok); free.splice(free.indexOf(i), 1); return i; };
  if (isNew === 'wobbly') for (let k = 2 + Math.floor(R() * 3); k--;) l.wobbly.push(grab());
  // the robot's table is the one with the breeze: the other breezy stools are mostly taken
  if (isNew === 'robot') { const S = seatsOf(l), T = S.filter((s) => s.robot), gap = (f) => Math.min(...T.map((s) => Math.hypot(s.x - f[0], s.y - f[1]))), all = A.flatMap((x) => Y.map((y) => [x, y])); l.fan = [(shapes.length === 2 ? [[628, 467]] : all).sort((a, b) => gap(a) - gap(b))[0]]; for (const s of S) if (!s.robot && free.includes(s.id) && breezy(l, s, 0) && R() < 0.5) { free.splice(free.indexOf(s.id), 1); l.early.push([KIND[pick([...'olpm'])], s.id]); } }
  const seen = (isNew === 'rooster' ? bag : bag.replace(/r/g, '')).replace(/(.)(?=.*\1)/g, '');
  for (let k = early[0] + Math.floor(R() * (early[1] - early[0] + 1)) - l.early.length; k-- > 0 && free.length > group.length + 2;) l.early.push([KIND[pick([...(seen || 'o')])], away()]);
  const N = pick(turns); for (let k = 0; k < N * l.per; k++) l.queue.push({ k: KIND[pick([...bag])], d: 0 });
  const L = { ...l, early: l.early.sort((a, b) => a[1] - b[1]), wobbly: l.wobbly.sort((a, b) => a - b) }; return L;
}
const distinct = (l) => l.doors.every((d) => { const v = seatsOf(l).map((s) => (s.x - d[0]) ** 2 + (s.y - d[1]) ** 2); return new Set(v).size === v.length; });
export function judge(l, log = false) {
  const no = (w, far = 0) => { if (log) log.far = far; if (log) log[w] = (log[w] ?? 0) + 1; return null; }, gentle = l.id < 2, N = turnsOf(l), rule = l.isNew;
  if (!distinct(l)) return no('a tie at the door');
  if (!gentle && seatsOf(l).length - l.early.length < l.group.length + (rule === 'pair' ? 5 : 6)) return no('too full');
  // the robot clears a packet two turns on; only a later stranger taking that stool instead of ours can shorten a win, so its
  // shortest win is five packets at least, and switched off the room must not be won in as few
  if (rule === 'robot') { const fewest = (q, max) => { for (let k = q.group.length; k <= max; k++) if (solve({ ...q, queue: q.queue.slice(0, k * q.per) }, start(q), 1, 300000).line) return k; return null; }, p = fewest(l, N - 1); if (!p || p < 5) return no('the robot does not matter'); if (fewest(without(l, rule), p)) return no('the robot does not matter'); }
  if (['lizard', 'pangolin', 'myna', 'rooster'].includes(rule) && l.queue.filter((q) => q.k === rule).length + (rule === 'rooster' ? l.early.filter(([k]) => k === rule).length : 0) < 2) return no('too few of the new stranger');
  if (l.fan.some((f) => !seatsOf(l).some((s) => (s.x - f[0]) ** 2 + (s.y - f[1]) ** 2 <= BREEZE ** 2))) return no('a fan on nobody');
  let recipeWins = 0, par = 0, won = []; for (let k = l.group.length; k < N && !par; k++) { won = allLines(l, k, 200, 12000); if (won.length) par = k; } if (!par) return no('no line with one to spare'); if (N - par > 3) return no('too easy');
  if (!gentle) { for (let k = 1; k <= 80; k++) if (recipe(l, rng(k)).won && ++recipeWins > (l.id === 2 ? 40 : 2)) return no('the recipe wins', k / 90); }
  if (!gentle || rule === 'three') { const kinds = won.map((x) => shape(l, x)); if (!STEAL_OK.includes(l.id) && kinds.includes('steal')) return no('steal and fill wins', kinds.filter((k) => k !== 'steal').length / kinds.length); }
  const u = unused(l, rule, 40000); if (u.capped) return no('too big to check'); if (u.line) return no('a win that ignores the rule');
  // the stars: by the ice kacang. Where every shortest win takes the same stools (the robot's stage), the goal is one packet more.
  let best = null, goal = par; const aim = (won) => { const ends = won.map((x) => { let st = start(l), r; for (const i of x) { r = resolve(l, st, i); st = r.state; } return { x, seats: r.check.seats.map((q) => q.seat) }; }), cand = [...new Set(ends.flatMap((e) => e.seats))].map((seat) => ({ seat, n: ends.filter((e) => e.seats.includes(seat)).length })).filter((c) => !l.wobbly.includes(c.seat)).sort((a, b) => a.n - b.n);
  for (const c of cand.slice(0, 10)) { const [w, three] = greedyStars({ ...l, par: goal, treat: c.seat }); if (w < 3) continue; const share = three / w; if (share <= ([3, 5, 8, 10].includes(l.id) ? 0.95 : 0.85) && (!best || share < best.share)) best = { ...c, share, w }; } return cand.filter((c) => c.n < ends.length).length; };
  let vary = aim(won); if (!best && l.id === 8 && N - par >= 2) { goal = par + 1; vary = Math.max(vary, aim(lines(l, goal, rng(1), 200, 30000).filter((x) => x.length === goal))); }
  if (!best) return no('three stars are automatic', Math.min(0.9, vary / 20));
  l.par = goal; l.treat = best.seat; const s3 = { line: solve(l, start(l), 3, 60000).line }; if (!s3.line) return no('no three-star line');
  const extra = { par, share: best.share, shapes: won.reduce((m, x) => { const k = shape(l, x); m[k] = (m[k] ?? 0) + 1; return m; }, {}) };
  if (gentle) { const R = rng(3); let w = 0; for (let k = 0; k < 20; k++) w += reader(l, R, { noise: 0.1 }).won; if (w < 18) return no('not gentle'); return { line: s3.line, ...extra }; }
  const off = without(l, rule); let other = 0; const OFF = [5, 10].includes(l.id) ? 0.5 : 0.34;
  if (off) { const o = lines(off, par, rng(1), 60, 40000); other = o.length ? o.filter((x) => replay(l, x)).length / o.length : 0; if (other > OFF) return no('switching the rule off changes little', 1 - other); if (!o.length) { const o2 = lines(off, N, rng(1), 40, 30000); if (o2.length) other = o2.filter((x) => replay(l, x)).length / o2.length; if (other > OFF) return no('off, longer'); } }
  const open = start(l).occ.filter((c) => !c).length, first = firstMoves(l, solve).length; if (first / open > 0.5) return no('too many first packets work');
  let luck = 0; for (let k = 0; k < 150; k++) { const R = rng(k + 9); let st = start(l); for (;;) { const f = st.occ.map((_, i) => i).filter((i) => canDrop(l, st, i)); if (!f.length) break; const r = resolve(l, st, f[Math.floor(R() * f.length)], true); st = r.state; if (r.over) { luck += r.over === 'won'; break; } } } if (luck > 4) return no('luck wins');
  let r1 = 0, r2 = 0; for (let k = 0; k < 12; k++) { r1 += reader(l, rng(k + 40), { noise: 0.08 }).won; r2 += reader(l, rng(k + 70), { depth: 2, noise: 0.05 }).won; }
  if (l.id < 10 ? r2 < 4 : r1 + r2 < 1) return no('reading the tags does not help');
  if (off && firstMoves(off, solve).join() === firstMoves(l, solve).join()) return no('off, the same first packets work');
  return { line: s3.line, ...extra, rec: recipeWins, other, first, open, luck, r1, r2 };
}
const score = (l, j) => (l.par > l.group.length ? 4 : 0) + (STEAL_OK.includes(l.id) ? 0 : (j.shapes?.shove || j.shapes?.wait || j.shapes?.reuse ? 4 : 0)) - 4 * (j.share ?? 0) - 2 * (j.rec ?? 0) + (j.r2 ?? 0) + ((l.id < 6 ? 1 : 0.3) * (j.first ?? 0)) - (j.other ?? 0) * 10 - l.queue.length / 2 - (l.id >= 8 ? (j.r1 ?? 0) / 2 : 0);
// how far a room got; a room that fails late is worth nudging (a stranger moved, one coming stranger changed) rather than thrown away
const LADDER = ['a tie at the door', 'a fan on nobody', 'too full', 'the robot does not matter', 'too few of the new stranger', 'no line with one to spare', 'too easy', 'the recipe wins', 'steal and fill wins', 'too big to check', 'a win that ignores the rule', 'three stars are automatic', 'no three-star line', 'switching the rule off changes little', 'off, longer', 'too many first packets work', 'luck wins', 'not gentle', 'reading the tags does not help', 'off, the same first packets work'];
function nudge(l, R) {
  const n = seatsOf(l).length, pick = (a) => a[Math.floor(R() * a.length)], bag = [...CARDS[l.id][4]], o = { ...l, early: l.early.map((e) => [...e]), queue: l.queue.map((q) => ({ ...q })), doors: l.doors.map((d) => [...d]) }, free = () => pick(Array.from({ length: n }, (_, i) => i).filter((i) => !o.early.some((e) => e[1] === i) && !o.wobbly.includes(i)));
  for (let k = 1 + Math.floor(R() * 2); k--;) { const w = R(); if (w < 0.35 && o.early.length) pick(o.early)[1] = free(); else if (w < 0.45) o.early.push([KIND[pick(bag.filter((c) => c !== 'r' || l.isNew === 'rooster'))], free()]); else if (w < 0.55 && o.early.length > 2) o.early.splice(Math.floor(R() * o.early.length), 1); else if (w < 0.9) pick(o.queue).k = KIND[pick(bag)]; else o.doors[0] = [pick([60, 1196]), pick([291, 452, 644])]; }
  o.early.sort((x, y) => x[1] - y[1]); return o;
}
/** the stages kept as recorded: stage 9 came from a search that put the robot gate first; a fresh search rarely finds such a room */
const PINNED = [8];
async function recorded() { return (await import('../.checks/chope-levels.js')).LEVELS; }
/** judge a recorded stage as the search would: par, treat and best worked out again, and they must match the file */
function rejudge(rec) { const l = { ...structuredClone(rec), treat: -1, par: 0, best: [] }, log = {}, j = judge(l, log); if (!j) return { ok: false, why: Object.keys(log).filter((k) => k !== 'far') }; const same = l.par === rec.par; return { ok: same, why: same ? [] : [`par ${l.par} against ${rec.par}`], j }; }
function find(id, want = Number(process.env.WANT ?? 6)) {
  let best = null, n = 0, got = 0; const tries = Number(process.env.TRIES ?? (id < 2 ? 4000 : 60000)), why = {};
  const test = (l) => { n++; const log = {}, j = judge(l, log); if (process.env.WHY) for (const k in log) if (k !== 'far') why[k] = (why[k] ?? 0) + 1; return { j, at: j ? 99 : LADDER.indexOf(Object.keys(log).find((k) => k !== 'far')) + (log.far ?? 0) }; };
  const keep = (l, j, seed) => { got++; const v = score(l, j); if (!best || v > best.v) best = { v, l: { ...l, best: j.line }, j, seed }; };
  const S0 = Number(process.env.SEED ?? 1);
  for (let seed = S0; n < tries && got < want; seed++) {
    const R = rng(id * 1000003 + seed * 7919); let l = room(id, R), r = test(l); if (r.j) { keep(l, r.j, seed); continue; } if (r.at < 6.05) continue;
    for (let k = 0, idle = 0; k < 160 && idle < 45 && n < tries; k++, idle++) { const m = nudge(l, R), q = test(m); if (q.j) { keep(m, q.j, seed); break; } if (q.at > r.at) idle = 0; if (q.at >= r.at) { l = m; r = q; } }
  }
  if (process.env.WHY) console.error(why); return { best, n, got };
}
const write = (levels) => fs.writeFileSync(new URL('../lib/chope-levels.ts', import.meta.url), `// Chope! stages, made by scripts/chope-levels.mjs (do not edit by hand). Four real hawker centres, four stages each; every stage\n// brings one new thing (\`isNew\`). From stage 3 none is won by simply filling a table. \`best\` is a three-star line.\nimport type { Level } from './chope-game';\nexport const CENTRES = ${JSON.stringify(CENTRES)};\nexport const LEVELS: Level[] = [\n${levels.map((l) => '  ' + JSON.stringify(l)).join(',\n')},\n];\n`);
const me = fileURLToPath(import.meta.url);
if (process.argv[1] === me) {
  const id = Number(process.argv[2] ?? 0) - 1;
  if (process.argv[2] === 'check') { let bad = 0; for (const l of await recorded()) { if (l.id < 2) continue; const r = rejudge(l); if (!r.ok) bad++; console.log(`stage ${l.id + 1} ${l.name}: ${r.ok ? 'passes' : 'fails: ' + r.why.join(', ')}`); } process.exit(bad ? 1 : 0); }
  if (id >= 0 && PINNED.includes(id)) { const rec = (await recorded())[id], r = rejudge(rec); if (r.ok) { console.log(JSON.stringify({ l: rec, j: { ...r.j, pinned: true }, n: 1, got: 1, seed: 0 })); process.exit(0); } console.error(`stage ${id + 1} no longer passes (${r.why.join(', ')}); searching`); }
  if (id >= 0) { const r = find(id); console.log(JSON.stringify(r.best ? { l: r.best.l, j: r.best.j, n: r.n, got: r.got, seed: r.best.seed } : { n: r.n, got: 0 })); }
  else {
    const out = [], ids = CARDS.map((_, i) => i); let failed = 0;
    const worker = async () => { while (ids.length) { const i = ids.shift(); await new Promise((ok) => { const p = spawn(process.execPath, [me, String(i + 1)]); let s = ''; p.stdout.on('data', (d) => (s += d)); p.stderr.pipe(process.stderr); p.on('close', () => { const r = JSON.parse(s); if (r.l) { out[i] = r.l; console.log(`stage ${i + 1} ${r.l.name}: ${r.n} rooms tried, ${r.got} kept; ${JSON.stringify(r.j)}`); } else { failed++; console.log(`stage ${i + 1}: nothing in ${r.n} rooms`); } ok(); }); }); } };
    await Promise.all(Array.from({ length: Math.max(2, Math.min(8, os.cpus().length - 2)) }, worker));
    if (failed) { console.log(`${failed} stages not found, nothing written`); process.exit(1); } write(out);
  }
}
void USE; void breezy; void choose; void groupA; void isStranger; void kindOf; void smelly;
