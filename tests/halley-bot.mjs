// Halley's Backhand: the pass marks, measured. node tests/halley-bot.mjs [--n=60] [--who=0,1,2] [--bots=slow,casual] [--kit=boots,pan] [--ends]
// Compile first: npm run test:halley does it.
import { create, step, NONE } from '../.checks/halley-game.js';
import { HAVE, RIVALS, SHOP } from '../.checks/halley-rivals.js';
import { gift } from '../.checks/halley-save.js';
import { AT, AWAY, LATE, LAZY, SKILLS, bot } from '../.checks/halley-bot.js';
const arg = (k, d) =>
  process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const N = +arg('n', 60),
  who = arg('who', '0').split(',').map(Number),
  names = arg(
    'bots',
    'slow,casual,good,away,middle,left,short,deep,mash,mashleft',
  ).split(','),
  kit = Object.fromEntries(
    arg('kit', '')
      .split(',')
      .filter(Boolean)
      .map((k) => [k, true]),
  );
export const skill = (n) =>
  n in SKILLS
    ? SKILLS[n]
    : n === 'late'
      ? LATE
      : n === 'away'
        ? AWAY
        : n === 'at'
          ? AT
          : LAZY[n];
export function match(w, name, seed, k = {}, lost = 0, year = 1) {
  const g = create(seed, w, k, lost, year),
    b = bot(seed, skill(name));
  for (let i = 0; i < 60 * 900 && g.state !== 'over'; i++) {
    step(g, b(g));
    g.ev.length = 0;
  }
  return g;
}
const med = (a) => [...a].sort((x, y) => x - y)[a.length >> 1],
  avg = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
if (
  import.meta.url.endsWith(process.argv[1].split('/').pop()) &&
  !process.argv.includes('--road') &&
  !process.argv.some((a) => a.startsWith('--assert'))
)
  for (const w of who) {
    console.log(`--- ${w + 1} ${RIVALS[w].name} ${Object.keys(kit).join(' ')}`);
    for (const n of names) {
      const G = Array.from({ length: N }, (_, i) => match(w, n, i + 1, kit)),
        wins = G.filter((g) => g.score[0] >= g.need).length,
        how = {},
        third = [[], [], []];
      let pts = 0;
      const st = {};
      for (const g of G) {
        g.points.forEach((p, i) => {
          const key = (p.w ? '-' : '+') + p.how;
          how[key] = (how[key] ?? 0) + 1;
          pts++;
          third[Math.min(2, Math.floor((i * 3) / g.points.length))].push(
            p.hits,
          );
        });
        for (const k in g.stats) st[k] = (st[k] ?? 0) + g.stats[k] / N;
      }
      const fh = G.map((g) => g.stats.firstHigh).filter((x) => x >= 0);
      console.log(
        `${n.padEnd(8)} win ${String(Math.round((100 * wins) / N)).padStart(3)}% ${avg(G.map((g) => g.score[0])).toFixed(1)}-${avg(G.map((g) => g.score[1])).toFixed(1)} ${med(
          G.map((g) => g.real),
        )
          .toFixed(0)
          .padStart(
            3,
          )}s hits ${med(G.flatMap((g) => g.points.map((p) => p.hits)))} thirds ${third.map((a) => avg(a).toFixed(1)).join('/')} coins ${med(G.map((g) => g.won))} high ${st.high.toFixed(1)} first ${fh.length ? med(fh).toFixed(0) + '/' + Math.max(...fh).toFixed(0) : '-'} smash ${st.smash.toFixed(1)} flub ${st.flub.toFixed(1)} dive ${st.dive.toFixed(1)} undone ${(st.undone / (pts / N)).toFixed(1)}/pt weak ${Math.round((100 * st.weak) / st.hits)}% gold ${Math.round((100 * st.gold) / st.hits)}% heat ${Math.max(...G.flatMap((g) => g.points.map((p) => p.heat))).toFixed(0)}` +
          (process.argv.includes('--ends')
            ? '\n         ' +
              Object.entries(how)
                .sort((a, b) => b[1] - a[1])
                .map(([k, v]) => `${k} ${Math.round((100 * v) / pts)}`)
                .join('  ')
            : ''),
      );
    }
  }

/** the whole road as a person would walk it: play, spend, play again. Twelve seconds a match for the card, the replay and the walk on */
export function road(name, seed, buys = true, stopAt = RIVALS.length) {
  let coins = 0,
    who = 0,
    time = 0;
  const kit = {},
    tries = Array(RIVALS.length).fill(0),
    secs = Array(RIVALS.length).fill(0),
    spent = [],
    had = [];
  for (let m = 0; m < 80 && who < stopAt; m++) {
    if (!tries[who]) had[who] = Object.keys(kit).length;
    const g = match(
      who,
      name,
      seed * 1000 + m * 17 + 3,
      { ...kit },
      tries[who],
    );
    tries[who]++;
    secs[who] += g.real;
    time += g.real + 12;
    coins += g.won;
    if (g.score[0] >= g.need) who++;
    else
      coins += gift(
        {
          coins: coins - g.won,
          kit,
          beaten: who,
          year: 1,
          lost: { [who]: tries[who] - 1 },
        },
        who,
        g.won,
      );
    if (buys)
      for (const it of SHOP.filter((i) => i.after < who && !kit[i.id]).sort(
        (a, b) => a.cost - b.cost,
      ))
        if (coins >= it.cost) {
          coins -= it.cost;
          kit[it.id] = true;
          spent.push(`${it.id}@${who + 1}`);
        }
  }
  return { who, time, tries, secs, spent, had, coins };
}
if (process.argv.includes('--road'))
  for (const n of names) {
    const A = Array.from({ length: N }, (_, i) => road(n, i + 1)),
      t = A.map((a) => a.time / 60).sort((a, b) => a - b),
      q = (x) => t[Math.floor(x * (t.length - 1))].toFixed(1);
    console.log(
      `road ${n.padEnd(7)} done ${A.filter((a) => a.who >= RIVALS.length).length}/${N} minutes ${q(0.1)} / ${q(0.5)} / ${q(0.9)} matches ${med(A.map((a) => a.tries.reduce((x, y) => x + y, 0)))} coins left ${med(A.map((a) => a.coins))}`,
    );
    RIVALS.forEach((r, w) => {
      const B = A.filter((a) => a.tries[w]);
      if (B.length)
        console.log(
          `   ${String(w + 1)} ${r.name.padEnd(17)} tries ${avg(B.map((a) => a.tries[w])).toFixed(2)} first try ${Math.round((100 * B.filter((a) => a.tries[w] === 1 && a.who > w).length) / B.length)}% within two ${Math.round((100 * B.filter((a) => a.tries[w] <= 2 && a.who > w).length) / B.length)}%  ${Math.round(avg(B.map((a) => a.secs[w] / a.tries[w])))}s  kit ${avg(B.map((a) => a.had[w])).toFixed(1)}`,
        );
    });
    console.log('   ' + A[0].spent.join(' '));
  }

// the pass marks a change must not break. --who picks matches; --assert=road is the long one
const want = process.argv.find((a) => a.startsWith('--assert'));
if (want) {
  const kitFor = (w) =>
      Object.fromEntries(SHOP.slice(0, HAVE[w]).map((i) => [i.id, true])),
    must = (ok, what) => {
      if (!ok) {
        console.error('FAILED ' + what);
        process.exitCode = 1;
      } else console.log('ok ' + what);
    },
    pc = (x) => Math.round(x * 100) + '%';
  const runs = (w, n, lost = 0, k = kitFor(w), c = N, year = 1) => {
    const G = Array.from({ length: c }, (_, i) =>
      match(w, n, i * 7 + 1, k, lost, year),
    );
    return { p: G.filter((g) => g.score[0] >= g.need).length / c, G };
  };
  if (want === '--assert')
    for (const w of arg('who', '0,1,2,3,4,5,6,7,8').split(',').map(Number)) {
      const name = RIVALS[w].name,
        c = runs(w, 'casual'),
        good = runs(w, 'good', 0, kitFor(w), N >> 1);
      let q = 1,
        tries = 0;
      let left = 1;
      for (let l = 0; l < 6; l++) {
        tries += q;
        q *= 1 - runs(w, 'slow', l, kitFor(w), N >> 1).p;
        if (l === 2) left = q;
      }
      tries += q * 2;
      // three tries, and four at the last three
      must(
        tries <= (w > 5 ? 4 : 3) && left <= (w > 5 ? 0.4 : 0.15),
        `${name}: a slow player needs ${tries.toFixed(1)} tries, ${pc(1 - left)} are through in three`,
      );
      must(
        c.p >= 0.3 && good.p >= 0.75,
        `${name} can be beaten (casual ${pc(c.p)}, good ${pc(good.p)})`,
      );
      const first = med(
        c.G.map((g) => (g.stats.firstTrick < 0 ? 999 : g.stats.firstTrick)),
      );
      must(
        first <= 22,
        `${name}: his trick has paid within ${first.toFixed(0)} s`,
      );
      if (w < 3)
        must(
          avg(c.G.map((g) => g.real)) >= 80,
          `${name} lasts ${avg(c.G.map((g) => g.real)).toFixed(0)} s`,
        );
      const th = [[], [], []];
      for (const g of c.G)
        g.points.forEach((p, i) =>
          th[Math.min(2, Math.floor((i * 3) / g.points.length))].push(p.hits),
        );
      const h = th.map(avg);
      must(
        h[2] > h[0],
        `${name}: rallies grow (${h.map((x) => x.toFixed(1)).join(', ')})`,
      );
      // the second year: both habits are needed, and it can be done
      const all = Object.fromEntries(SHOP.map((i) => [i.id, true])),
        y2 = ['good', 'casual', 'away'].map(
          (n) => runs(w, n, 0, all, N >> 1, 2).p,
        );
      must(
        // Quarry and the champion have a loose slab in it, and that is hit by chance sooner or later
        y2[0] >= 0.75 && y2[1] >= 0.15 && (y2[2] < 0.5 || w === 2 || w === 5),
        `${name}, second year: good ${pc(y2[0])}, casual ${pc(y2[1])}, without the trick ${pc(y2[2])}`,
      );
      // somebody new, late, who goes on holding the arrow that brought her there
      if (!w) {
        const one = runs(0, 'late', 0, {}).p,
          two = 1 - (1 - one) * (1 - runs(0, 'late', 1, {}).p);
        must(
          one >= 0.7 && two >= 0.9,
          `${name}: a late player who never lets go wins ${pc(one)} at once, ${pc(two)} within two`,
        );
      }
      if (w < 2) continue;
      const a = runs(w, 'away');
      // the loose slab lies in one of the corners: whoever hits into all of them for long enough hits it as well
      if (w === 2) {
        const mean = (x) => avg(x.G.map((g) => g.real));
        must(
          mean(a) > 2 * mean(c),
          `${name}: never looking at the slab takes ${mean(a).toFixed(0)} s, casual ${mean(c).toFixed(0)}`,
        );
        continue;
      }
      must(
        a.p < 0.4 && c.p - a.p >= 0.25,
        `${name}: hitting away without the trick wins ${pc(a.p)}, casual ${pc(c.p)}`,
      );
      // losing once is no way round the trick. After losing twice anybody may win who can hit a comet at all
      const again = runs(w, 'away', 1).p;
      must(
        again < 0.35,
        `${name}: without the trick the second try wins ${pc(again)}`,
      );
      for (const n of [
        'middle',
        'left',
        'right',
        'short',
        'deep',
        'mash',
        'mashleft',
      ]) {
        const r = runs(w, n, 0, kitFor(w), N >> 1);
        if (r.p > 0.1) must(false, `${n} all day beats ${name} (${pc(r.p)})`);
      }
    }
  /* Somebody on a sofa. The ones above move the moment they see; this one sees Dora a little late, as people do. The first
     three are won. From the fourth on a match is lost now and then, a little oftener each time and never all of a sudden, and
     every match is won by the third try. Counted over many matches (--n=120): it is a question of a few in a hundred */
  if (want === '--assert' || want === '--assert=sofa') {
    let last = 0;
    for (const w of arg('who', '0,1,2,3,4,5,6,7,8').split(',').map(Number)) {
      const p = [0, 1, 2].map((l) => runs(w, 'person', l, kitFor(w), N).p),
        [lo, hi] = w < 3 ? [0.9, 1] : w < 8 ? [0.5, 0.8] : [0.35, 0.5],
        // a sample is off by this much either way
        off = 1.7 * Math.sqrt(0.24 / N);
      must(
        p[0] >= lo - off && p[0] <= hi + off && p[0] >= last - 0.2 - off,
        `${RIVALS[w].name}: somebody on a sofa wins ${pc(p[0])} at the first try`,
      );
      const three = 1 - p.reduce((a, q) => a * (1 - q), 1);
      must(
        three >= 0.95,
        `${RIVALS[w].name}: then ${pc(p[1])}, then ${pc(p[2])}: ${pc(three)} within three`,
      );
      last = p[0];
    }
  }
  if (want === '--assert=road') {
    // the quickest anybody is likely to be, and somebody on a sofa
    for (const [n, from, to] of [
      ['casual', 20, 40],
      ['person', 25, 45],
    ]) {
      const A = Array.from({ length: 12 }, (_, i) => road(n, i + 1)),
        t = med(A.map((a) => a.time / 60));
      must(
        A.every((a) => a.who >= RIVALS.length) && t >= from && t <= to,
        `${n}: the road takes ${t.toFixed(0)} minutes`,
      );
    }
  }
}
