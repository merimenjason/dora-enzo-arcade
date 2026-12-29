// Black Ice: the bots. A casual first-timer (sees 15 ticks late, wobbly loops) must finish every stage, and must get
// through the first two without a knock-out most of the time. Compile first: see the top of docs/black-ice.md.
import './black-ice-fresh.mjs';
import assert from 'node:assert/strict';
import { BlackIce, TPS } from '../.checks/black-ice-game.js';
import { LAST } from '../.checks/black-ice-stages.js';
import { Bot } from '../.checks/black-ice-bot.js';
const N = Number(process.argv.find((a) => a.startsWith('--n='))?.slice(4) ?? 12), only = process.argv.find((a) => a.startsWith('--stage='))?.slice(8), LIMIT = Number(process.argv.find((a) => a.startsWith('--limit='))?.slice(8) ?? 360) * TPS; let bad = 0;
for (const skill of [0, 1]) for (let s = 0; s <= LAST; s++) {
  if (only !== undefined && +only !== s) continue; const rows = [];
  for (let seed = 1; seed <= N; seed++) { const g = new BlackIce({ stage: s, seed }), b = new Bot(skill, seed); while (g.over !== 'win' && g.stats.ticks < LIMIT) { g.step(b.step(g)); if (g.over === 'ko' && g.overT > 60) g.retry(); } rows.push({ win: g.over === 'win', t: g.stats.ticks / TPS, hits: g.stats.hits, tips: g.stats.tips, ko: g.stats.retries, ice: g.iceLeft(), loops: g.stats.loops, best: g.stats.best, beat: g.beat, seed }); }
  const m = (k) => (rows.reduce((a, r) => a + r[k], 0) / N), wins = rows.filter((r) => r.win).length, clean = rows.filter((r) => r.win && !r.ko).length;
  console.log(`stage ${s + 1} ${skill ? 'practised' : 'casual   '}: ${wins}/${N} clear, ${clean} without a knock-out, ${m('t').toFixed(0)} s, ${m('hits').toFixed(1)} hits, ${m('loops').toFixed(1)} loops, ${m('tips').toFixed(1)} tipped, best catch ${Math.max(...rows.map((r) => r.best))}, ice left ${(m('ice') * 100).toFixed(0)}% (least ${(Math.min(...rows.map((r) => r.ice)) * 100).toFixed(0)}%)${wins < N ? ' STUCK ' + JSON.stringify(rows.filter((r) => !r.win).map((r) => [r.seed, r.beat])) : ''}`);
  if (wins < N) bad++; if (!skill && s < 2 && clean < N * 0.7) bad++;
}
assert.equal(bad, 0, 'a stage the bots cannot clear, or an opening stage that knocks a casual player out too often');
