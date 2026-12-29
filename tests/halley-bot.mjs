// Halley's Backhand: the pass marks, measured. node tests/halley-bot.mjs [--n=60] [--who=0,1,2] [--bots=slow,casual] [--kit=boots,pan] [--ends]
// Compile first: npm run test:halley does it.
import { create, step, NONE, NEED } from '../.checks/halley-game.js';
import { RIVALS, SHOP } from '../.checks/halley-rivals.js';
import { AWAY, LAZY, SKILLS, bot } from '../.checks/halley-bot.js';
const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const N = +arg('n', 60), who = arg('who', '0').split(',').map(Number), names = arg('bots', 'slow,casual,good,away,middle,left,short,deep,mash,mashleft').split(','), kit = Object.fromEntries(arg('kit', '').split(',').filter(Boolean).map((k) => [k, true]));
export const skill = (n) => (n in SKILLS ? SKILLS[n] : n === 'away' ? AWAY : LAZY[n]);
export function match(w, name, seed, k = {}, lost = 0) { const g = create(seed, w, k, lost), b = bot(seed, skill(name)); for (let i = 0; i < 60 * 900 && g.state !== 'over'; i++) { step(g, b(g)); g.ev.length = 0; } return g; }
const med = (a) => [...a].sort((x, y) => x - y)[a.length >> 1], avg = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
if (import.meta.url.endsWith(process.argv[1].split('/').pop()) && !process.argv.includes('--road') && !process.argv.includes('--assert')) for (const w of who) {
  console.log(`--- ${w + 1} ${RIVALS[w].name} ${Object.keys(kit).join(' ')}`);
  for (const n of names) {
    const G = Array.from({ length: N }, (_, i) => match(w, n, i + 1, kit)), wins = G.filter((g) => g.score[0] >= NEED).length, how = {}, third = [[], [], []]; let pts = 0; const st = {};
    for (const g of G) { g.points.forEach((p, i) => { const key = (p.w ? '-' : '+') + p.how; how[key] = (how[key] ?? 0) + 1; pts++; third[Math.min(2, Math.floor((i * 3) / g.points.length))].push(p.hits); }); for (const k in g.stats) st[k] = (st[k] ?? 0) + g.stats[k] / N; }
    const fh = G.map((g) => g.stats.firstHigh).filter((x) => x >= 0);
    console.log(`${n.padEnd(8)} win ${String(Math.round((100 * wins) / N)).padStart(3)}% ${avg(G.map((g) => g.score[0])).toFixed(1)}-${avg(G.map((g) => g.score[1])).toFixed(1)} ${med(G.map((g) => g.real)).toFixed(0).padStart(3)}s hits ${med(G.flatMap((g) => g.points.map((p) => p.hits)))} thirds ${third.map((a) => avg(a).toFixed(1)).join('/')} coins ${med(G.map((g) => g.won))} high ${st.high.toFixed(1)} first ${fh.length ? med(fh).toFixed(0) + '/' + Math.max(...fh).toFixed(0) : '-'} smash ${st.smash.toFixed(1)} flub ${st.flub.toFixed(1)} dive ${st.dive.toFixed(1)} undone ${(st.undone / (pts / N)).toFixed(1)}/pt weak ${Math.round((100 * st.weak) / st.hits)}% gold ${Math.round((100 * st.gold) / st.hits)}% heat ${Math.max(...G.flatMap((g) => g.points.map((p) => p.heat))).toFixed(0)}` + (process.argv.includes('--ends') ? '\n         ' + Object.entries(how).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${Math.round((100 * v) / pts)}`).join('  ') : ''));
  }
}

/** the whole road as a person would walk it: play, spend, play again. Twelve seconds a match for the card, the replay and the walk on */
export function road(name, seed, buys = true, stopAt = RIVALS.length) {
  let coins = 0, who = 0, time = 0; const kit = {}, tries = Array(RIVALS.length).fill(0), secs = Array(RIVALS.length).fill(0), spent = [], had = []; for (let m = 0; m < 80 && who < stopAt; m++) {
    if (!tries[who]) had[who] = Object.keys(kit).length; const g = match(who, name, seed * 1000 + m * 17 + 3, { ...kit }, tries[who]); tries[who]++; secs[who] += g.real; time += g.real + 12; coins += g.won; if (g.score[0] >= NEED) who++;
    if (buys) for (const it of SHOP.filter((i) => i.after < who && !kit[i.id]).sort((a, b) => a.cost - b.cost)) if (coins >= it.cost) { coins -= it.cost; kit[it.id] = true; spent.push(`${it.id}@${who + 1}`); }
  } return { who, time, tries, secs, spent, had, coins };
}
if (process.argv.includes('--road')) for (const n of names) {
  const A = Array.from({ length: N }, (_, i) => road(n, i + 1)), t = A.map((a) => a.time / 60).sort((a, b) => a - b), q = (x) => t[Math.floor(x * (t.length - 1))].toFixed(1); console.log(`road ${n.padEnd(7)} done ${A.filter((a) => a.who >= RIVALS.length).length}/${N} minutes ${q(0.1)} / ${q(0.5)} / ${q(0.9)} matches ${med(A.map((a) => a.tries.reduce((x, y) => x + y, 0)))} coins left ${med(A.map((a) => a.coins))}`);
  RIVALS.forEach((r, w) => { const B = A.filter((a) => a.tries[w]); if (B.length) console.log(`   ${String(w + 1)} ${r.name.padEnd(17)} tries ${avg(B.map((a) => a.tries[w])).toFixed(2)} first try ${Math.round((100 * B.filter((a) => a.tries[w] === 1 && a.who > w).length) / B.length)}% within two ${Math.round((100 * B.filter((a) => a.tries[w] <= 2 && a.who > w).length) / B.length)}%  ${Math.round(avg(B.map((a) => a.secs[w] / a.tries[w])))}s  kit ${avg(B.map((a) => a.had[w])).toFixed(1)}`); });
  console.log('   ' + A[0].spent.join(' '));
}

// the pass marks a change must not break, on few seeds and with room to spare
if (process.argv.includes('--assert')) {
  const HAVE = [0, 2, 2, 3, 4, 5, 6, 7, 7], kitFor = (w) => Object.fromEntries(SHOP.slice(0, HAVE[w]).map((i) => [i.id, true])), rate = (w, n, k = kitFor(w)) => Array.from({ length: N }, (_, i) => match(w, n, i * 7 + 1, k)).filter((g) => g.score[0] >= NEED).length / N, must = (ok, what) => { if (!ok) { console.error('FAILED ' + what); process.exitCode = 1; } else console.log('ok ' + what); };
  for (const w of [0, 1, 2]) { const r = rate(w, 'slow'); must(1 - (1 - r) ** 2 >= 0.75, `a slow player gets past ${RIVALS[w].name} within two tries (${Math.round(r * 100)}% a try)`); } for (let w = 2; w < RIVALS.length; w++) for (const n of ['middle', 'left', 'right', 'short', 'deep', 'mash', 'mashleft']) { const r = rate(w, n); must(r <= 0.2, `${n} all day does not beat ${RIVALS[w].name} (${Math.round(r * 100)}%)`); }
  for (let w = 3; w < RIVALS.length; w++) { const c = rate(w, 'casual'), g = rate(w, 'good'); must(c >= 0.2 && c <= 0.95 && g >= 0.7, `${RIVALS[w].name} is a match (casual ${Math.round(c * 100)}%, good ${Math.round(g * 100)}%)`); } const A = Array.from({ length: 8 }, (_, i) => road('casual', i + 1)), t = med(A.map((a) => a.time / 60)); must(A.every((a) => a.who >= RIVALS.length) && t > 18 && t < 45, `a casual player finishes the road in 18 to 45 minutes (${t.toFixed(0)}; the aim is 30 to 45)`);
}
