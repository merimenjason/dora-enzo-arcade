// Lend Me Your Thunder: the whole road as a player goes along it, with coins, the shelf, powers and lost stages.
// node tests/thunder-road.mjs [--kinds=slow,casual,good] [--n=6] [--hard] [--assert]
import { create, step } from '../.checks/thunder-game.js';
import { bot } from '../.checks/thunder-bot.js';
import { buy, costOf, freshSave, gift, sailed, sailsTo, settle } from '../.checks/thunder-save.js';
import { ISLES, nameOf, STAGES } from '../.checks/thunder-world.js';
const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d,
  N = +arg('n', 6),
  kinds = arg('kinds', 'slow,casual,good').split(','),
  hard = process.argv.includes('--hard');
/** seconds a person spends on a card, and on a walk in the sun */
const CARD = 8,
  WALK = 25;
export function road(kind, seed) {
  const s = freshSave(),
    rows = Array.from({ length: STAGES }, () => ({ tries: 0, t: 0, last: 0, two: 0, three: 0, buys: 0, kit: '' }));
  if (hard) s.stage = STAGES;
  let real = 0,
    n = 0;
  const nights = ISLES.map(() => ({ tries: 0, t: 0, two: 0, three: 0 }));
  for (let st = 0; st < STAGES && n < 80; n++) {
    if (sailsTo(s, st, hard)) {
      // first over the sea
      const q = nights[st >> 1],
        g = create(seed * 97 + n, st, { wares: s.wares, powers: s.powers, ease: s.lost }, { boat: s.from }),
        b = bot(kind, seed * 13 + n);
      let i = 0;
      for (; g.state !== 'over' && i < 60 * 400; i++) {
        step(g, b(g));
        for (const e of g.ev) if (e.type === 'lamp') ((q.two += e.times > 1 ? 1 : 0), (q.three += e.times > 2 ? 1 : 0));
        g.ev.length = 0;
      }
      sailed(s, { isle: st >> 1, win: g.state === 'over' && g.p.hp > 0, won: g.won, best: g.stats.best, from: g.beat, time: i / 60, throws: g.stats.throws });
      q.tries++;
      q.t += i / 60;
      real += i / 60;
      continue;
    }
    rows[st].kit ||= ['reach', 'heart', 'quick', 'grip'].map((k) => s.wares[k] ?? 0).join('');
    const g = create(seed * 97 + n, st, { wares: s.wares, powers: s.powers, ease: s.lost, hard }, st % 2 ? { wounds: s.from } : { room: s.from }),
      b = bot(kind, seed * 13 + n);
    let i = 0;
    for (; g.state !== 'over' && i < 60 * 400; i++) {
      step(g, b(g));
      for (const e of g.ev)
        if (e.type === 'lamp' || e.type === 'wound') {
          if (e.times > 1) rows[st].two++;
          if (e.times > 2) rows[st].three++;
        }
      g.ev.length = 0;
    }
    const win = g.state === 'over' && g.p.hp > 0;
    settle(s, { stage: st, hard, win, won: g.won, best: g.stats.best, from: g.fight ? Math.max(0, g.b.i - 1) : g.room, time: i / 60, throws: g.stats.throws });
    // whatever is cheapest, as people do
    for (;;) {
      const w = ['heart', 'reach', 'grip', 'quick'].filter((k) => costOf(s, k) && costOf(s, k) <= s.coins).sort((x, y) => costOf(s, x) - costOf(s, y))[0];
      if (!w) break;
      buy(s, w);
      rows[st].buys++;
    }
    rows[st].tries++;
    rows[st].t += i / 60;
    rows[st].last = i / 60;
    real += i / 60 + CARD + (win && st % 2 ? WALK : 0);
    if (win && st % 2) gift(s, st >> 1);
    if (win) st++;
  }
  return { rows, nights, real, s, n, done: hard ? s.hard >= STAGES : s.stage >= STAGES };
}
let bad = 0;
if (process.argv[1].endsWith('thunder-road.mjs'))
  for (const k of kinds) {
    const all = Array.from({ length: N }, (_, i) => road(k, i + 1)),
      m = (f) => all.reduce((a, r) => a + f(r), 0) / N;
    console.log(`${k}: finished ${all.filter((r) => r.done).length} of ${N}, ${(m((r) => r.real) / 60).toFixed(1)} minutes (${all.map((r) => (r.real / 60).toFixed(0)).join(' ')}), ${m((r) => r.n).toFixed(1)} stages played, coins left ${m((r) => r.s.coins).toFixed(0)}, wares ${JSON.stringify(all[0].s.wares)}`);
    for (let i = 0; i < STAGES; i++) console.log(`  ${String(i + 1).padStart(2)} ${nameOf(i).padEnd(18)} tries ${m((r) => r.rows[i].tries).toFixed(1)} (${all.map((r) => r.rows[i].tries).join(' ')})  ${m((r) => r.rows[i].t).toFixed(0).padStart(4)}s in all, ${m((r) => r.rows[i].last).toFixed(0)}s the last time  twice or more ${m((r) => r.rows[i].two).toFixed(1)}  three times ${m((r) => r.rows[i].three).toFixed(2)}  bought ${m((r) => r.rows[i].buys).toFixed(1)}  goods ${all.map((r) => r.rows[i].kit).join(' ')}`);
    if (!hard) for (let i = 1; i < 5; i++) console.log(`  before ${ISLES[i].name.padEnd(18)} ${ISLES[i].boat.name.padEnd(17)} tries ${m((r) => r.nights[i].tries).toFixed(1)}  ${m((r) => r.nights[i].t).toFixed(0)}s in all  twice or more ${m((r) => r.nights[i].two).toFixed(1)}  three times ${m((r) => r.nights[i].three).toFixed(2)}`);
    // the goal is half an hour for a person; this only keeps it from drifting unseen
    if (process.argv.includes('--assert')) {
      if (all.some((r) => !r.done)) bad++;
      if (k === 'slow' && all.some((r) => r.rows.slice(0, 3).some((q) => q.tries > 2))) bad++;
      if (k === 'casual' && (m((r) => r.real) < 20 * 60 || m((r) => r.real) > 34 * 60)) bad++;
    }
  }
if (bad) {
  console.error(`${bad} marks missed`);
  process.exit(1);
}
