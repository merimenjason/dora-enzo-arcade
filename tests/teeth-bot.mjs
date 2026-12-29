// The Road Has Teeth: the bots drive the whole road. node tests/teeth-bot.mjs [--race=1,2] [--kinds=casual,arrows] [--n=8] [--seed=1] [--fit=burner:1,nose:1] [--v] [--check]
import { create, step } from '../.checks/teeth-game.js';
import { bot } from '../.checks/teeth-bot.js';
import { RACES } from '../.checks/teeth-world.js';
const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d,
  N = +arg('n', 6),
  s0 = +arg('seed', 1),
  races = arg('race', '1,2,3,4,5,6,7,8,9,10,11,12').split(',').map(Number),
  kinds = arg('kinds', 'arrows,hold,mash,slow,casual,good').split(','),
  V = process.argv.includes('--v');
const fit = Object.fromEntries(
  arg('fit', '')
    .split(',')
    .filter(Boolean)
    .map((x) => x.split(':'))
    .map(([k, v]) => [k, +(v ?? 1)]),
);
export function run(race, kind, seed, f = fit) {
  const g = create(seed, race, f),
    b = bot(kind, seed),
    log = [];
  let near = 0,
    all = 0,
    took = 0,
    first = g.place === 1;
  for (let i = 0; i < 60 * 260 && g.state !== 'over'; i++) {
    step(g, b(g));
    if (g.state === 'play') {
      all++;
      if (g.chase?.on || g.rivals.some((r) => !r.gone && Math.abs(r.gap) < 45)) near++;
      const f = g.place === 1;
      if (f && !first) took = g.S / g.t.len;
      first = f;
    }
    for (const e of g.ev) log.push([+g.time.toFixed(1), e.type, e.tier ?? e.k ?? e.why ?? '']);
    g.ev.length = 0;
  }
  return { g, log, near: near / all, took };
}
const m = (a) => a.reduce((x, y) => x + y, 0) / a.length;
if (process.argv[1].endsWith('teeth-bot.mjs'))
  for (const r of races)
    for (const k of kinds) {
      const R = [];
      for (let s = s0; s < s0 + N; s++) R.push(run(r - 1, k, s));
      const G = R.map((x) => x.g),
        T = (f) => m(G.map((g) => f(g.stats)));
      console.log(
        `${String(r).padStart(2)} ${RACES[r - 1].name.padEnd(22)} ${k.padEnd(7)} won ${G.filter((g) => g.won).length}/${N} place ${m(G.map((g) => g.place)).toFixed(1)} ${m(G.map((g) => g.time)).toFixed(0)} s lead ${m(
          G.map((g) => {
            const l = g.rivals.filter((q) => !q.gone).map((q) => q.done || g.time);
            return (l.length ? Math.min(...l) : g.time) - g.time;
          }),
        ).toFixed(
          1,
        )}s v ${m(G.map((g) => g.S / g.time)).toFixed(0)} heat ${m(G.map((g) => g.heat)).toFixed(2)} swaps ${m(R.map((x) => x.log.filter((e) => e[1] === 'pass').length)).toFixed(1)}+${m(R.map((x) => x.log.filter((e) => e[1] === 'lost').length)).toFixed(1)} near ${(m(R.map((x) => x.near)) * 100).toFixed(0)}% led from ${(m(R.map((x) => x.took)) * 100).toFixed(0)}% coins ${m(G.map((g) => g.coins)).toFixed(0)} | slides ${T((s) => s.slides).toFixed(0)} [${[1, 2, 3].map((q) => T((s) => s.tiers[q]).toFixed(1))}] spins ${T((s) => s.spins).toFixed(1)} lip ${T((s) => s.lipT).toFixed(1)}s sling ${T((s) => s.slings).toFixed(1)} knock ${T((s) => s.knocks).toFixed(1)} toss ${T((s) => s.tosses).toFixed(1)} ring ${T((s) => s.rings).toFixed(1)}/${G[0].t.rings.length} vein ${T((s) => s.veinT).toFixed(1)}s hop ${T((s) => s.hops).toFixed(1)}/${G[0].t.plates.length} fall ${T((s) => s.falls).toFixed(1)} side ${T((s) => s.sideways).toFixed(1)} air ${T((s) => s.airT).toFixed(1)}s caught ${T((s) => s.caught).toFixed(1)}`,
      );
      if (V)
        for (const x of R)
          console.log(
            '   ',
            x.g.won ? 'W' : 'L',
            x.g.time.toFixed(1),
            x.log
              .filter((e) => !['dot', 'say', 'drift', 'rland', 'lip', 'toss'].includes(e[1]))
              .map((e) => e.filter((q) => q !== '').join(' '))
              .join(', '),
          );
    }
