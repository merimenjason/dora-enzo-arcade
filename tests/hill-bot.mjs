// A Nice Quiet Hill: what the bots say. node tests/hill-bot.mjs --towns --road --n=20 --bots=slow,casual,good,still,mash
import { SKILLS, road, town1 } from '../.checks/hill-bot.js';
const arg = (k, d) => { const a = process.argv.find((x) => x === '--' + k || x.startsWith('--' + k + '=')); return a ? a.split('=')[1] ?? true : d; };
const N = +arg('n', 20), FROM = +arg('from', 1), mean = (a) => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length);
if (arg('towns')) {
  const upTo = +arg('to', 10), all = { random: [], thoughtful: [], yesterday: [] };
  for (let s = FROM; s < FROM + N; s++) { const book = []; road(s, SKILLS.casual, { book, cap: 1e9, upTo }); for (const k in all) all[k].push(...town1(k, s, book, upTo)); }
  console.log('day | random  thoughtful  yesterday | t/r   y/t  | folk t/r  y/t | streets');
  for (let d = 2; d <= upTo; d++) { const c = (k, f) => mean(all[k].filter((o) => o.day === d).map((o) => o[f])), r = c('random', 'coins'), t = c('thoughtful', 'coins'), y = c('yesterday', 'coins'), F = ['random', 'thoughtful', 'yesterday'].map((k) => c(k, 'folk')); console.log(String(d).padStart(3), '|', r.toFixed(0).padStart(6), t.toFixed(0).padStart(9), y.toFixed(0).padStart(10), '|', (t / r).toFixed(2), (y / t).toFixed(2), '|', (F[1] / F[0]).toFixed(2), (F[2] / F[1]).toFixed(2), '|', ['random', 'thoughtful', 'yesterday'].map((k) => c(k, 'streets').toFixed(1)).join(' ')); }
}
if (arg('road')) for (const b of String(arg('bots', 'slow,casual,good,still,mash')).split(',')) {
  const runs = []; for (let s = FROM; s < FROM + N; s++) runs.push(road(s, SKILLS[b], { cap: +arg('cap', 5), upTo: +arg('to', 10) }));
  console.log(`== ${b}: whole road in ${(mean(runs.map((r) => r.logs.reduce((a, l) => a + l.secs, 0))) / 60).toFixed(1)} min, idle at most ${Math.max(...runs.map((r) => r.g.stats.idleMax)).toFixed(1)} s`);
  for (let d = 1; d <= 10; d++) { const L = runs.flatMap((r) => r.logs.filter((l) => l.day === d)), a = L.filter((l) => l.tries === 1); if (!a.length) continue; const m = (f, x = a) => mean(x.map((l) => l[f])).toFixed(0).padStart(5); console.log(`day ${d}`.padEnd(6), 'first try', (100 * mean(a.map((l) => +l.won))).toFixed(0).padStart(3) + '%', 'within two', (100 * mean(runs.map((r) => +r.logs.some((l) => l.day === d && l.won && l.tries <= 2)))).toFixed(0).padStart(3) + '%', 'secs', m('secs'), 'folk', m('folk'), 'of', m('need'), 'took', m('took'), 'purse', m('purse'), 'streets', m('streets')); }
}
