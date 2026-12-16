// Takraw balance, doubles: the human-ish bot of tests/takraw-bot.mjs plays whole Doubles Cups and quick doubles. What is
// new here is what it does once the ball has gone over: `cover` runs the player it still has to the COVER ring, after
// its reaction time and with its usual position noise; `stay` never recovers and stands where the kick left it.
// Checks that a casual player with a level 5 kit wins the early rounds and the cup sometimes, that staying put does
// clearly worse (the lesson is real), that everything there is to buy is no walkover, that repeating one serve and one
// Gunting costs points, and that doubles pays less a minute than the story. Run by `npm test` with --quick.
//   node tests/takraw-doubles-bot.mjs [--quick] [--cups N] [--kit top5|mid|pro|max|plat] [--profile casual|good|idle] [--modes cover,stay] [--stage CLUB] [--same] [--skip 0..1] [--why] [--o JSON]
import assert from 'node:assert/strict';
import { createTakraw, freshSave, rng } from '../.checks/takraw-game.js';
import { SEASONS } from '../.checks/takraw-data.js';
import { ROUNDS, cupState, freshDuo, startCup } from '../.checks/takraw-doubles.js';
import { PROF, makeBot } from './takraw-bot.mjs';
import { OPEN_KITS, story, wonTo } from './takraw-open-bot.mjs';

const arg = (k, d) => { const e = process.argv.find((x) => x.startsWith(k + '=')); if (e) return e.slice(k.length + 1); const i = process.argv.indexOf(k); return i < 0 ? d : process.argv[i + 1]; };
const all = SEASONS.flatMap((s) => s.clubs);

/** the bot of three-a-side, plus the one new thing: the run to the COVER ring. `same`: one serve and one Gunting lane, always */
export function duoBot(g, profile, random, mode = 'cover', same = false, kuda = same ? 1 : .5, skip = 0) {
  const P = PROF[profile]; if (!P) return null;
  const held = {}, set = (c, on) => { if (!!held[c] === on) return; held[c] = on; if (on) g.keyDown(c); else g.keyUp(c); }, gs = () => (random() + random() + random() - 1.5) * 2;
  // `same`: the bot's own arrows swapped for ← as it serves or plays the Gunting
  // `skip`: the share of their spikes Dora stays down for
  let lane = 0, stays = false; const down = (s) => { if (s.threat.Ts !== lane) { lane = s.threat.Ts; stays = random() < skip; } return stays; };
  const x = !same && !skip ? g : new Proxy(g, { get(t, k) { if (k === 'keyDown') return (c) => { const s = t.snapshot(); if (skip && c === 'Space' && s.threat && down(s)) return; if (same && c === 'Space' && (s.toss || (s.need?.kind === 'spike' && s.meter >= 5))) { t.keyUp('ArrowRight'); t.keyDown('ArrowLeft'); t.keyDown('Space'); t.keyUp('ArrowLeft'); return; } t.keyDown(c); }; const v = t[k]; return typeof v === 'function' ? v.bind(t) : v; } });
  const bot = makeBot(x, P, random, .3, kuda, 1, 0, false, 1, .7, null); let k = null, at = 0, off = [0, 0];
  return () => {
    bot(); if (mode === 'stay') return;
    const s = g.snapshot(), c = s.run ? s.dbl?.cover : null;
    if (!c) { if (k) for (const a of Object.keys(held)) set(a, false); k = null; return; }
    if (k !== c.k) { k = c.k; at = s.clock; off = [gs() * P.pos, gs() * P.pos]; }
    const on = s.clock - at > P.react, dx = c.x + off[0] - s.me.x, dz = c.z + off[1] - s.me.z;
    set('ArrowRight', on && dx > .15); set('ArrowLeft', on && dx < -.15); set('ArrowUp', on && dz > .15); set('ArrowDown', on && dz < -.15);
  };
}
/** plays the match that is on; the result event and the minutes */
function finish(g, bot) {
  g.beforeStep = bot; let k = 0, r = null;
  for (; k < 120 * 60 * 60 && !r; k++) { g.step(1 / 120); for (const e of g.events) if (e.type === 'result') r = e.duo; g.events.length = 0; }
  assert.ok(r, 'the match finishes'); return { ...r, min: k / 7200, st: g.G.st, log: g.G.log };
}
const saveFor = (o) => ({ ...freshSave(), ...structuredClone(OPEN_KITS[o.kit ?? 'top5']), beaten: wonTo(o.stage ?? ''), ...(o.stall ? { stall: 3, trophy: 3 } : {}) });
/** one cup, to the trophy or the second loss */
export function cup(n, o = {}) {
  const save = saveFor(o), g = createTakraw({ seed: n * 37, save }), d = (save.doubles = { ...freshDuo(), n: n - 1 }), c = startCup(d, save.beaten), ms = [];
  while (cupState(c) === 'on') { const i = c.res.length, c0 = save.coins; assert.ok(g.startDoubles(), 'the round starts'); const r = finish(g, duoBot(g, o.profile ?? 'casual', rng(n * 7919 + i * 131), o.mode, o.same, o.kuda, o.skip)); ms.push({ ...r, coins: save.coins - c0 }); g.toMenu(); }
  return { won: cupState(c) === 'won', ms };
}
export function sweep(N, o) {
  const cs = []; for (let n = 1; n <= N; n++) cs.push(cup(n, o));
  const ms = cs.flatMap((c) => c.ms), sum = (a, f) => a.reduce((s, x) => s + f(x), 0), win = (a) => (a.length ? sum(a, (m) => +(m.us > m.them)) / a.length : NaN);
  return { n: N, title: cs.filter((c) => c.won).length / N, win: win(ms), rounds: ROUNDS.map((_, r) => win(ms.filter((m) => m.round === r))), us: sum(ms, (m) => m.us) / ms.length, them: sum(ms, (m) => m.them) / ms.length, share: sum(ms, (m) => m.them) / sum(ms, (m) => m.us + m.them),
    blank: ms.filter((m) => m.us >= 11 && m.them <= 1).length / ms.length, blank1: ((a) => a.filter((m) => m.us >= 11 && m.them <= 1).length / a.length)(ms.filter((m) => m.round === 0)), min: sum(ms, (m) => m.min) / ms.length, rally: sum(ms, (m) => m.st.longest) / ms.length, cpm: sum(ms, (m) => m.coins) / sum(ms, (m) => m.min), ms };
}
const pc = (x) => (Number.isNaN(x) ? '  –' : (x * 100).toFixed(0).padStart(3) + '%');
export const show = (t, r) => console.log(`${t.padEnd(34)} cup ${pc(r.title)} of ${r.n}  wins ${pc(r.win)} (${r.rounds.map(pc).join(' ')})  ${r.us.toFixed(1)}–${r.them.toFixed(1)}  11–0 or 11–1 ${pc(r.blank)} (round one ${pc(r.blank1)})  ${r.min.toFixed(2)} min  longest ${r.rally.toFixed(0)}  ${r.cpm.toFixed(1)} coins a minute`);

if (import.meta.url === `file://${process.argv[1]}`) {
  const quick = process.argv.includes('--quick'), N = +arg('--cups', quick ? 18 : 80), o = JSON.parse(arg('--o', '{}'));
  for (const [r, v] of Object.entries(o)) { const R = ROUNDS[r]; Object.assign(R, { ...v, floor: { ...R.floor, ...v.floor }, cap: { ...R.cap, ...v.cap } }); }   // for tuning
  const run = (t, p) => { const r = sweep(N, p); show(t, r); return r; };
  if (['--kit', '--profile', '--modes', '--stage', '--o'].some((k) => process.argv.some((x) => x === k || x.startsWith(k + '=')))) {
    for (const kit of arg('--kit', 'top5').split(',')) for (const profile of arg('--profile', 'casual').split(',')) for (const mode of arg('--modes', 'cover').split(',')) { const r = run(`${kit} ${profile} ${mode}`, { kit, profile, mode, stage: arg('--stage', ''), same: process.argv.includes('--same'), skip: +arg('--skip', 0) });
      if (process.argv.includes('--why')) { const h = {}; for (const m of r.ms) for (const l of m.log) h[l.replace(/the [A-Z].*$/, 'them').replace(/^([+-]) .*error/, '$1 error')] = (h[l.replace(/the [A-Z].*$/, 'them').replace(/^([+-]) .*error/, '$1 error')] || 0) + 1; console.log(Object.entries(h).sort((a, b) => b[1] - a[1]).slice(0, 22).map(([k, v]) => `${k}: ${(v / r.ms.length).toFixed(2)}`).join(' | ')); } }
  } else {
    const C = run('level 5 casual', {}), stay = run('level 5 casual, never recovers', { mode: 'stay' }), same = run('level 5 casual, repeats itself', { same: true }), V = run('everything bought, casual', { kit: 'plat' }), VS = run('everything bought, repeats itself', { kit: 'plat', same: true });
    assert.ok(C.rounds[0] >= .85 && C.rounds[1] >= (quick ? .45 : .55), `a casual player with a level 5 kit wins most early rounds (${C.rounds})`);
    assert.ok(C.title >= (quick ? .05 : .2) && C.title <= (quick ? .75 : .6), `and the cup sometimes (${C.title})`);
    assert.ok(C.rounds[0] > C.rounds[3], 'the final is harder than round one');
    assert.ok(stay.win <= C.win - .1 && stay.title < C.title && stay.share > C.share + .03, `never running back to cover does clearly worse (${stay.win} against ${C.win}, conceding ${stay.share} against ${C.share})`);
    assert.ok((same.win + VS.win) / 2 <= (C.win + V.win) / 2 - (quick ? 0 : .03), `repeating one serve and one Gunting costs matches (${same.win} against ${C.win}, ${VS.win} against ${V.win})`);
    for (const kit of ['top5', 'plat']) { const g = run(`${kit} good`, { kit, profile: 'good' }); assert.ok(g.win >= .8 && g.them >= 3 && g.blank <= .35, `a good player with ${kit} wins, and has to play for it (${g.them} conceded, ${g.blank} 11–0 or 11–1)`); }
    const light = run('fresh from the cup, casual', { kit: 'mid', stage: 'heron' }); assert.ok(light.title >= (quick ? .1 : .25), `a player fresh from the cup can win it (${light.title})`);
    const idle = run('standing still', { kit: 'mid', profile: 'idle' }); assert.equal(idle.win, 0, 'standing still loses every match');
    for (const extra of [0, 1]) for (const [kit, stage, sn] of [['mid', 'heron', 4], ['pro', 'gaur', 9], ['top5', '', 13]]) {
      const d = sweep(Math.ceil(N / 2), { kit, stage, profile: 'good', stall: extra }).cpm, s = story(sn, { kit, profile: 'good', stall: extra });
      console.log(`  ${kit}${extra ? ' with the kopi stall and the trophy cabinet' : ''}: ${d.toFixed(1)} coins a minute, the story's season ${sn} ${s.toFixed(1)}`);
      assert.ok(d < s, `doubles pays less a minute than the story (${d} < ${s})`);
    }
    console.log('takraw doubles bots: thresholds hold');
  }
}
