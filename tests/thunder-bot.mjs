// Lend Me Your Thunder: the bots play the road. node tests/thunder-bot.mjs [--stage=0,1] [--kinds=casual,still] [--n=8] [--seed=1] [--wares=reach:1] [--powers=fork] [--ease=0] [--v]
import { create, step } from '../.checks/thunder-game.js';
import { bot } from '../.checks/thunder-bot.js';
const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d,
  N = +arg('n', 6),
  s0 = +arg('seed', 1),
  stages = arg('stage', '0,1,2,3,4,5,6,7,8,9').split(',').map(Number),
  kinds = arg('kinds', 'still,near,mash,walkmash,slow,casual,good').split(','),
  V = process.argv.includes('--v'),
  kit = {
    wares: Object.fromEntries(arg('wares', '').split(',').filter(Boolean).map((x) => x.split(':')).map(([k, v]) => [k, +(v ?? 1)])),
    powers: arg('powers', '').split(',').filter(Boolean),
    ease: +arg('ease', 0),
    hard: process.argv.includes('--hard'),
  };
export function run(stage, kind, seed, k = kit, cap = 300) {
  const g = create(seed, stage, k),
    b = bot(kind, seed),
    log = [],
    many = [0, 0, 0];
  let i = 0;
  for (; i < 60 * cap && g.state !== 'over' && g.state !== 'lose'; i++) {
    step(g, b(g));
    for (const e of g.ev) if (['throw', 'lamp', 'wound', 'hurt', 'room', 'win'].includes(e.type)) log.push(`${(i / 60).toFixed(1)} ${e.type} ${e.n ?? ''}${e.how ?? ''}${e.hit ? '!' : ''}`);
    for (const e of g.ev) if (e.type === 'lamp' || e.type === 'wound') many[Math.min(2, e.times - 1)]++;
    g.ev.length = 0;
  }
  return { many, won: g.state !== 'lose' && i < 60 * cap, t: i / 60, g, log, beat: g.room * 10 + g.beat };
}
if (process.argv[1].endsWith('thunder-bot.mjs'))
  for (const s of stages) {
    const row = [];
    for (const k of kinds) {
      const a = Array.from({ length: N }, (_, i) => run(s, k, s0 + i)),
        w = a.filter((r) => r.won),
        m = (f, L = a) => (L.length ? L.reduce((x, r) => x + f(r), 0) / L.length : 0);
      row.push(
        `${k.padEnd(8)} won ${String(Math.round((w.length / N) * 100)).padStart(3)}%  ${m((r) => r.t, w.length ? w : a).toFixed(0).padStart(3)}s  best ${m((r) => r.g.stats.best).toFixed(0).padStart(2)} mean ${m((r) => r.g.stats.links / Math.max(1, r.g.stats.throws)).toFixed(1).padStart(4)}  throws ${m((r) => r.g.stats.throws).toFixed(0).padStart(3)}  hurt ${m((r) => r.g.stats.hurt).toFixed(1)}  first ${m((r) => r.g.stats.first).toFixed(1)}s  25+ ${m((r) => r.g.stats.big).toFixed(0)}s  coins ${m((r) => r.g.won).toFixed(0)}  at ${m((r) => r.beat).toFixed(0)}  1x2x3x ${[0, 1, 2].map((k) => m((r) => r.many[k]).toFixed(1)).join(' ')}`,
      );
      if (V) console.log(a.map((r) => r.log.join('\n')).join('\n---\n'));
    }
    console.log(`stage ${s}\n  ${row.join('\n  ')}`);
  }
