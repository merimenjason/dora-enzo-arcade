// Halley's Backhand: the pass marks, measured. node tests/halley-bot.mjs [--n=60] [--who=0,1,2] [--bots=slow,casual] [--kit=boots,pan] [--ends]
// Compile first: npm run test:halley does it.
import { create, step, NONE, NEED } from '../.checks/halley-game.js';
import { RIVALS } from '../.checks/halley-rivals.js';
import { AWAY, LAZY, SKILLS, bot } from '../.checks/halley-bot.js';
const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const N = +arg('n', 60), who = arg('who', '0').split(',').map(Number), names = arg('bots', 'slow,casual,good,away,middle,left,short,deep,mash,mashleft').split(','), kit = Object.fromEntries(arg('kit', '').split(',').filter(Boolean).map((k) => [k, true]));
export const skill = (n) => (n in SKILLS ? SKILLS[n] : n === 'away' ? AWAY : LAZY[n]);
export function match(w, name, seed, k = {}) { const g = create(seed, w, k), b = bot(seed, skill(name)); for (let i = 0; i < 60 * 900 && g.state !== 'over'; i++) { step(g, b(g)); g.ev.length = 0; } return g; }
const med = (a) => [...a].sort((x, y) => x - y)[a.length >> 1], avg = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
if (import.meta.url.endsWith(process.argv[1].split('/').pop())) for (const w of who) {
  console.log(`--- ${w + 1} ${RIVALS[w].name} ${Object.keys(kit).join(' ')}`);
  for (const n of names) {
    const G = Array.from({ length: N }, (_, i) => match(w, n, i + 1, kit)), wins = G.filter((g) => g.score[0] >= NEED).length, how = {}, third = [[], [], []]; let pts = 0; const st = {};
    for (const g of G) { g.points.forEach((p, i) => { const key = (p.w ? '-' : '+') + p.how; how[key] = (how[key] ?? 0) + 1; pts++; third[Math.min(2, Math.floor((i * 3) / g.points.length))].push(p.hits); }); for (const k in g.stats) st[k] = (st[k] ?? 0) + g.stats[k] / N; }
    const fh = G.map((g) => g.stats.firstHigh).filter((x) => x >= 0);
    console.log(`${n.padEnd(8)} win ${String(Math.round((100 * wins) / N)).padStart(3)}% ${avg(G.map((g) => g.score[0])).toFixed(1)}-${avg(G.map((g) => g.score[1])).toFixed(1)} ${med(G.map((g) => g.real)).toFixed(0).padStart(3)}s hits ${med(G.flatMap((g) => g.points.map((p) => p.hits)))} thirds ${third.map((a) => avg(a).toFixed(1)).join('/')} coins ${med(G.map((g) => g.won))} high ${st.high.toFixed(1)} first ${fh.length ? med(fh).toFixed(0) + '/' + Math.max(...fh).toFixed(0) : '-'} smash ${st.smash.toFixed(1)} flub ${st.flub.toFixed(1)} dive ${st.dive.toFixed(1)} weak ${Math.round((100 * st.weak) / st.hits)}% gold ${Math.round((100 * st.gold) / st.hits)}% heat ${Math.max(...G.flatMap((g) => g.points.map((p) => p.heat))).toFixed(0)}` + (process.argv.includes('--ends') ? '\n         ' + Object.entries(how).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${Math.round((100 * v) / pts)}`).join('  ') : ''));
  }
}
