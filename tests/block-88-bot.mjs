// Players for Block 88. None of them looks at the deal: they get what a person gets.
//   careful   reads the signs, sends Enzo to the neighbour of anybody who won't say, reads the wants (28% of them the other sensible
//             way at first), and plans the day before it moves anyone
//   person    the careful one with a person's limits: thinks one step ahead with a couple of ideas in mind, and overlooks one
//             rest hour in five until it has caused a quarrel
//   tagger    reads the wants, puts people beside whoever brings that, and never thinks about hours
//   random    puts people in flats
// The careful one should finish in the trips allowed, the tagger should pay for it, the random one should fail.
//   see docs/block-88.md for the compile command, then: node tests/block-88-bot.mjs [blocks] [nofavour]
import * as g from '../.checks/block-88-game.js';
const { FAMILIES, Block, dealOf, plan, mulberry, isOpen, FLATS, LAST } = g;
const here = s => [...s.wait, ...g.residents(s)].sort();
const meaning = (s, w) => { const said = FAMILIES[w].likes[dealOf(s.seed).like[w]]; return { said, meant: Object.entries(FAMILIES[w].likes).find(([, l]) => l === said)[0] }; };

/** how a person reads a want: mostly as meant, sometimes the other sensible way. The quote is all it is given */
export function reader(seed, sharp = .72) {
  const r = mulberry(seed * 31 + 7), took = {};
  const read = (s, w) => { const { said, meant } = meaning(s, w), k = s.know[w]; if (k?.like) return meant; took[w] ??= r() < sharp ? meant : said.or; return k?.no.includes(took[w]) ? took[w] = meant : took[w]; };
  /** nothing adds up: maybe I took somebody the wrong way */
  read.doubt = s => { const l = here(s).filter(w => !s.know[w]?.like && took[w]); if (!l.length) return; const w = l[Math.floor(r() * l.length)], { said, meant } = meaning(s, w); took[w] = took[w] === meant ? said.or : meant; };
  return read;
}
export function careful(block, read, log = {}, o = {}) {
  const s = block.s, width = o.width ?? 14; let guard = 0, path = [], last = ''; log.quarrels ??= 0;
  const slip = k => { if (o.slips) for (const w of Object.keys(k.rest)) { o.slips[w] ??= o.r() < .2; if (o.slips[w] && !s.know[w]?.rest) delete k.rest[w]; } return k; };
  while (!block.ready() && guard++ < 60) {
    if (!s.trips) { log.over = true; log.slept = (log.slept ?? 0) + 1; block.evening(); block.morning(); continue; }
    if (!o.deaf) for (const w of here(s)) if (!g.told(s, w)) block.listen(g.cluesOf(s, w).ask);
    const think = () => ({ like: Object.fromEntries(here(s).map(w => [w, read(s, w)])), ...(o.deaf ? { busy: {}, rest: {} } : slip(g.worked(s))) }); let belief = think(); const now = JSON.stringify(belief);
    if (now !== last || !path.length) { path = plan(s, s.goals, { belief, width, depth: 9 }) ?? []; for (let i = 0; !path.length && i < 6 && !o.deaf; i++) { log.doubt = (log.doubt ?? 0) + 1; read.doubt(s); belief = think(); path = plan(s, s.goals, { belief, width, depth: 9 }) ?? []; } last = JSON.stringify(belief); }
    let t = path.shift(); if (!t) { log.lost = (log.lost ?? 0) + 1; const mad = g.upsetIn(s)[0], who = s.wait[0] ?? mad ?? here(s).find(w => !g.happyAt(s, s.flats.indexOf(w))) ?? here(s)[0], f = [...Array(FLATS).keys()].filter(f => block.look(who, f).open && s.flats[f] !== who); t = { who, flat: f[(guard * 5 + s.moves) % f.length] }; }
    block.drain(); const why = block.place(t.who, t.flat); if (why) throw new Error(`refused: ${why}`); log.quarrels += block.drain().filter(e => e.type === 'mad').length;
  }
  return block.ready();
}
export const person = (block, read, log, r, slips = {}) => careful(block, read, log, { width: 2, r, slips });
export const tagger = (block, read, log = {}) => careful(block, read, log, { deaf: true });
export function random(block, r) {
  const s = block.s; let n = 0; const all = () => [...s.wait, ...g.residents(s)];
  while (!block.ready() && s.trips !== 0 && n++ < 60) { const who = s.wait.length ? s.wait[Math.floor(r() * s.wait.length)] : all()[Math.floor(r() * all().length)], f = [...Array(FLATS).keys()].filter(f => isOpen(s, f) && (!s.wait.length || !s.flats[f]) && block.look(who, f).open); if (!f.length) break; block.place(who, f[Math.floor(r() * f.length)]); }
  return block.ready();
}
/** play one block with the careful bot, and let the others try each day from the same start */
export function playBlock(seed, trial = 0, tries = 6, o = {}) {
  const b = new Block(null, seed), read = reader(seed * 97 + trial), rows = [], r = mulberry(seed * 13 + trial);
  for (let day = 1; day <= LAST; day++) {
    const start = structuredClone(b.s), solved = b.ready(), kinds = start.goals.map(q => q.k); let luck = 0; for (let i = 0; i < tries; i++) if (random(new Block(start), r)) luck++;
    const need = plan(b.s)?.length ?? -1, tag = {}; if (tries) tagger(new Block(start), reader(seed * 97 + trial), tag); const hum = {}; let humLeft = 0; if (tries) { const h = new Block(start); person(h, reader(seed * 97 + trial), hum, r); humLeft = h.s.trips; } const log = {}, ok = careful(b, read, log);
    rows.push({ day, seed, solved, easy: day > 1 && g.easy(start, start.goals), need, allowed: start.allowed, left: b.s.trips, ok, inTime: ok && !log.over, quarrels: log.quarrels, tagRow: tag.quarrels > 0, tagIn: !tag.over, humIn: !hum.over, humLeft, humRow: hum.quarrels > 0, pipe: kinds.includes('leave'), kinds: kinds.join(), luck: luck / (tries || 1), slept: log.slept ?? 0, doubt: log.doubt ?? 0 });
    if (!ok) break; if (o.favour !== false && b.s.favours) b.grant(seed % 2 ? 'carpet' : 'lift');
    b.evening(); if (b.s.phase === 'evening') b.morning();
  }
  return { rows, end: b.s };
}
if (process.argv[1]?.endsWith('block-88-bot.mjs')) {
  const N = Number(process.argv[2] ?? 60), all = []; let done = 0, pipes = 0; for (let i = 0; i < N; i++) { const { rows, end } = playBlock(i % 4 ? i : 0, i, 6, { favour: process.argv[3] !== 'nofavour' }); all.push(...rows); if (end.phase === 'show') done++; if (end.piped) pipes++; }
  console.log(`careful bot reached the show in ${done}/${N} blocks; a pipe burst in ${pipes}`); const mean = (l, f) => l.reduce((n, x) => n + f(x), 0) / l.length, pc = (l, f) => `${(mean(l, f) * 100).toFixed(0)}%`;
  for (let d = 1; d <= LAST; d++) { const l = all.filter(x => x.day === d); if (l.length) console.log(`day ${d}: at dawn done ${l.filter(x => x.solved).length} easy ${l.filter(x => x.easy).length} | needs ${mean(l, x => x.need).toFixed(1)} allowed ${mean(l, x => x.allowed).toFixed(1)} | careful in time ${pc(l, x => +x.inTime)}, left 0/1/2: ${[0, 1, 2].map(k => pc(l, x => +(x.left === k && x.inTime))).join(' ')}, quarrel days ${pc(l, x => +(x.quarrels > 0))}, slept ${mean(l, x => x.slept).toFixed(1)} | person in time ${pc(l, x => +x.humIn)}, left 0/1/2/3+: ${[0, 1, 2, 3].map(k => pc(l, x => +(x.humIn && (k < 3 ? x.humLeft === k : x.humLeft > 2)))).join(' ')}, quarrel days ${pc(l, x => +x.humRow)} | tagger in time ${pc(l, x => +x.tagIn)}, quarrel days ${pc(l, x => +x.tagRow)} | random ${pc(l, x => x.luck)}`); }
  const k = {}; for (const x of all) (k[x.day] ??= {})[x.kinds] = (k[x.day][x.kinds] ?? 0) + 1; console.log(JSON.stringify(k)); process.exit(done === N ? 0 : 1);
}
