// Takraw balance, the Toa Payoh Open: the human-ish bot of tests/takraw-bot.mjs plays whole leagues, eight real matches
// and the rivals' own results, with its habits chosen by a policy:
//   vary    serves, Guntings and blocks at random, but never what the scouting card says they remember
//   repeat  the kuda to the left, the Gunting to the left and the double block, every time, both legs
//   repeat then vary (the return legs only) and repeat with the memory off are the two controls
// Prints the title rate, the place, the score, the minutes and the coins a minute for each division, and checks that a
// level 5 kit wins Community usually and World sometimes, that a strong kit has no walkover, that repeating costs more
// in return legs than varying, and that the Open pays less a minute than the story. Run by `npm test` with --quick.
//   node tests/takraw-open-bot.mjs [--quick] [--leagues N] [--kit top5|mid|pro|max|plat] [--profile casual|good|idle] [--div 0,1,2] [--stage CLUB] [--stall] [--modes vary,repeat,switch,off] [--o JSON]
import assert from 'node:assert/strict';
import { createTakraw, freshSave, rng } from '../.checks/takraw-game.js';
import { SEASONS, VENUE_OF } from '../.checks/takraw-data.js';
import { DIVISIONS, OPEN, freshOpen, knownFor, legOf, openMates, pairOf, setSquad, startLeague } from '../.checks/takraw-open.js';
import { KITS, PROF, makeBot } from './takraw-bot.mjs';

const arg = (k, d) => { const e = process.argv.find((x) => x.startsWith(k + '=')); if (e) return e.slice(k.length + 1); const i = process.argv.indexOf(k); return i < 0 ? d : process.argv[i + 1]; };
const all = SEASONS.flatMap((s) => s.clubs);
/** level 5 in the core kit with three teammates trained, as tests/takraw-late-bot.mjs; `plat` is everything there is */
export const OPEN_KITS = { ...KITS, top5: { ...KITS.top5, train: { tupai: 5, kopi: 5, mochi: 5 } }, plat: { ...KITS.max, knees: 9, ball: 9, sleeves: 9, drink: 9, chalk: 3, tablet: 3, socks: 3, icebath: 3, trophy: 3 } };
export const wonTo = (id) => ({ ...Object.fromEntries(all.slice(0, id ? all.findIndex((c) => c.id === id) + 1 : all.length).map((c) => [c.id, true])) });

/** stands between the bot and the engine's keys: the bot decides when to press, the policy what for */
function withHabits(g, policy, random, known) {
  const held = new Set(), LR = ['ArrowLeft', 'ArrowRight'];
  /** Space with exactly this lane's arrow held, then the bot's own arrows back as they were */
  const aimed = (t, lane) => { for (const c of LR) t.keyUp(c); const c = lane === 0 ? LR[0] : lane === 2 ? LR[1] : null; if (c) t.keyDown(c); t.keyDown('Space'); if (c) t.keyUp(c); for (const k of LR) if (held.has(k)) t.keyDown(k); };
  const pick = (a) => a[Math.floor(random() * a.length)], fixed = policy === 'repeat'; let want = null;
  return new Proxy(g, { get(t, k) {
    if (k === 'keyDown') return (code) => {
      const s = t.snapshot();
      if (code === 'Space' && s.toss) {
        // the serve: a kind and a lane, not the remembered pair (nor its lane, where they stand)
        const all = ['plain', ...(t.kudaOpen() ? ['kuda'] : []), ...(t.curveOpen() ? ['curve'] : [])].flatMap((kind) => [0, 1, 2].map((lane) => ({ kind, lane })));
        want = fixed ? { kind: t.kudaOpen() ? 'kuda' : 'plain', lane: 0 } : pick(all.filter((x) => !known?.serve || x.lane !== known.serve.lane));
        return aimed(t, want.lane);
      } else if (code === 'Space' && s.need?.kind === 'serve') { if (want?.kind === 'plain') return; if (want?.kind === 'curve') { t.keyDown('KeyC'); t.keyUp('KeyC'); return; } }
      else if (code === 'Space' && s.need?.kind === 'spike' && s.meter >= 5) return aimed(t, fixed ? 0 : pick([0, 1, 2].filter((l) => l !== known?.gun?.lane)));
      else if (code === 'ArrowUp' && s.threat && !s.threat.done && !s.threat.jumped) { if (!fixed && (known?.block ? known.block.dbl : random() < .5)) return; }   // `makeBot` holds ↑ for every lane but a soft drop
      if (LR.includes(code)) held.add(code);
      t.keyDown(code);
    };
    if (k === 'keyUp') return (code) => { held.delete(code); t.keyUp(code); };
    const v = t[k]; return typeof v === 'function' ? v.bind(t) : v;
  }, set(t, k, v) { t[k] = v; return true; } });
}

/** the lineup a sensible player picks: the freshest two, a pair when there is one; the sub comes on once 8 points are played */
function lineup(L) {
  const fresh = L.squad.slice().sort((a, b) => L.energy[b] - L.energy[a]), start = fresh[0], rest = fresh.slice(1).filter((id) => L.energy[id] > 0);
  return [start, rest.find((id) => pairOf(start, id)) ?? rest[0] ?? ''];
}

/** one league; `legs` the policy in each leg, `memory: false` plays the return legs with the rivals' memory wiped */
export function league(n, o = {}) {
  const { div = 0, kit = 'top5', profile = 'casual', legs = ['vary', 'vary'], memory = true, stage = '', squad = null, stall = 0 } = o;
  const beaten = wonTo(stage), save = { ...freshSave(), ...structuredClone(OPEN_KITS[kit]), beaten, open: { ...freshOpen(), n: n - 1, div }, ...(stall ? { stall: 3, trophy: 3 } : {}) };
  const g = createTakraw({ seed: n * 31 + div, save }), L = startLeague(save.open, beaten), out = []; if (!L.squad.length) setSquad(L, squad ?? openMates(beaten).slice(0, OPEN.squad));
  while (!L.closed) {
    const i = L.res.length, [a, b] = lineup(L), coins = save.coins;
    assert.ok(g.startOpen(a, b), 'the match starts');
    if (!memory) g.G.open.known = null;
    const random = rng(n * 7919 + i * 131 + 17), known = g.G.open.known, P = PROF[profile], x = withHabits(g, legs[legOf(i)], rng(n * 104729 + i), known);
    const bot = P ? makeBot(x, P, random, 0, 1, 1, 1, false, 1, .7, null) : null;
    g.beforeStep = () => { if (bot && g.G.us + g.G.them >= 8) g.sub(); bot?.(); };
    let k = 0, r = null; for (; k < 120 * 60 * 60 && !r; k++) { g.step(1 / 120); for (const e of g.events) if (e.type === 'result') r = e.open; g.events.length = 0; }
    assert.ok(r, 'the match finishes');
    out.push({ i, us: r.us, them: r.them, min: k / 7200, coins: save.coins - coins, known, st: g.G.st, start: a, sub: L.res[i].sub, log: g.G.log }); g.toMenu();
  }
  return { L, ms: out, place: L.closed.place, moved: L.closed.moved };
}
export function sweep(N, o) {
  const ls = []; for (let n = 1; n <= N; n++) ls.push(league(n, o));
  const ms = ls.flatMap((l) => l.ms), leg = (k) => ms.filter((m) => legOf(m.i) === k), sum = (a, f) => a.reduce((s, x) => s + f(x), 0);
  const rate = (a) => ({ win: sum(a, (m) => +(m.us > m.them)) / a.length, share: sum(a, (m) => m.them) / sum(a, (m) => m.us + m.them), us: sum(a, (m) => m.us) / a.length, them: sum(a, (m) => m.them) / a.length });
  return { n: N, title: ls.filter((l) => l.place === 1).length / N, down: ls.filter((l) => l.place >= 4).length / N, all: rate(ms), first: rate(leg(0)), back: rate(leg(1)), blank: ms.filter((m) => m.us >= 11 && m.them <= 1).length / ms.length, min: sum(ms, (m) => m.min) / ms.length, rally: sum(ms, (m) => m.st.longest) / ms.length, cpm: sum(ms, (m) => m.coins) / sum(ms, (m) => m.min), ls };
}
/** the story at a stage: coins a minute over a season's weeks, the coach's one-time challenge bonuses left out, the same kit and bonuses */
export function story(season, o = {}) {
  const { kit = 'top5', profile = 'casual', stall = 0, seeds = 2 } = o; let coins = 0, min = 0;
  for (const c of SEASONS.find((s) => s.n === season).clubs) for (let seed = 1; seed <= seeds; seed++) {
    const save = { ...freshSave(), ...structuredClone(OPEN_KITS[kit]), beaten: wonTo(all[all.indexOf(c) - 1].id), stars: Object.fromEntries(all.map((x) => [x.id, true])), ...(stall ? { stall: 3, trophy: 3, bus: 3 } : {}) };
    const g = createTakraw({ seed, save }); g.beforeStep = makeBot(g, PROF[profile], rng(seed * 7919 + 17), 0, .5, 1, .5, false, 1, .7, null); g.startMatch(c, true, VENUE_OF[c.id]);
    let k = 0, done = false; for (; k < 120 * 60 * 60 && !done; k++) { g.step(1 / 120); done = g.events.some((e) => e.type === 'result'); g.events.length = 0; }
    coins += save.coins; min += k / 7200;
  }
  return coins / min;
}
const pc = (x) => (x * 100).toFixed(0).padStart(3) + '%', sc = (r) => `${r.us.toFixed(1)}–${r.them.toFixed(1)}`;
export const show = (t, r) => console.log(`${t.padEnd(40)} title ${pc(r.title)} of ${r.n}  4th or 5th ${pc(r.down)}  wins ${pc(r.all.win)} ${sc(r.all)}  (first leg ${pc(r.first.win)} ${sc(r.first)}, return ${pc(r.back.win)} ${sc(r.back)})  11–0 or 11–1 ${pc(r.blank)}  ${r.min.toFixed(2)} min  longest ${r.rally.toFixed(0)}  ${r.cpm.toFixed(1)} coins a minute`);

const MODES = { vary: {}, repeat: { legs: ['repeat', 'repeat'] }, switch: { legs: ['repeat', 'vary'] }, off: { legs: ['repeat', 'repeat'], memory: false } };
if (import.meta.url === `file://${process.argv[1]}`) {
  const quick = process.argv.includes('--quick'), N = +arg('--leagues', quick ? 12 : 40), kits = arg('--kit', 'top5').split(','), profiles = arg('--profile', 'casual').split(','), stage = arg('--stage', ''), stall = process.argv.includes('--stall');
  for (const [d, v] of Object.entries(JSON.parse(arg('--o', '{}')))) { Object.assign(DIVISIONS[d].floor, v.floor ?? {}); Object.assign(DIVISIONS[d], { ...v, floor: DIVISIONS[d].floor }); }   // for tuning
  const custom = ['--kit', '--profile', '--div', '--stage', '--modes', '--o'].some((k) => process.argv.some((x) => x === k || x.startsWith(k + '=')));
  const run = (div, kit, profile, mode, o = {}) => { const r = sweep(N, { div, kit, profile, stage, stall, ...MODES[mode], ...o }); show(`${DIVISIONS[div].name} ${kit} ${profile}${{ vary: ' varied', repeat: ' repeating', switch: ' repeating, then varied', off: ' repeating, no memory' }[mode]}`, r); return r; };
  if (custom) for (const kit of kits) for (const profile of profiles) for (const div of arg('--div', '0,1,2').split(',').map(Number)) for (const mode of arg('--modes', 'vary').split(',')) run(div, kit, profile, mode);
  else {
    const C = run(0, 'top5', 'casual', 'vary'), NA = run(1, 'top5', 'casual', 'vary'), W = run(2, 'top5', 'casual', 'vary');
    assert.ok(C.title >= .65, `a casual, varied player with a level 5 kit usually wins Community (${C.title})`);
    assert.ok(W.title >= (quick ? .1 : .2) && W.title <= (quick ? .85 : .6), `and wins World sometimes (${W.title})`);
    assert.ok(C.all.win >= NA.all.win - .05 && NA.all.win >= W.all.win - .05, 'each division is harder than the one below');
    for (const div of [0, 2]) {
      const rep = run(div, 'top5', 'casual', 'repeat'), off = run(div, 'top5', 'casual', 'off'), sw = run(div, 'top5', 'casual', 'switch');
      assert.ok(rep.back.win < off.back.win, `${DIVISIONS[div].name}: repeating costs more when they remember (${rep.back.win} against ${off.back.win})`);
      assert.ok(sw.back.win >= rep.back.win + .2, `${DIVISIONS[div].name}: doing something else in the return leg clearly pays (${sw.back.win} against ${rep.back.win})`);
      assert.ok(sw.back.share < off.back.share, `${DIVISIONS[div].name}: and beats repeating against rivals with no memory`);
    }
    const strong = run(0, 'plat', 'good', 'vary'), light = run(0, 'mid', 'casual', 'vary', { stage: 'heron' });
    assert.ok(strong.blank <= .2 && strong.all.share >= .2, `the lowest division is no walkover for everything there is to buy (${strong.blank}, ${strong.all.share})`);
    assert.ok(light.title >= (quick ? .15 : .3) && light.down <= .35, `a player fresh from the cup can win it (${light.title})`);
    const idle = run(0, 'mid', 'idle', 'vary'); assert.ok(idle.all.win === 0, 'standing still loses every match');
    // coins a minute against the story at the same stage, the trophy included, without and with the stall and the cabinet
    for (const extra of [0, 1]) for (const [div, kit, st, sn] of [[0, 'mid', 'heron', 4], [1, 'pro', 'gaur', 9], [2, 'top5', '', 13]]) {
      const o = sweep(N, { div, kit, profile: 'good', stage: st, stall: extra }).cpm, s = story(sn, { kit, profile: 'good', stall: extra });
      console.log(`  ${DIVISIONS[div].name}${extra ? ' with the kopi stall and the trophy cabinet' : ''}: ${o.toFixed(1)} coins a minute, the story's season ${sn} ${s.toFixed(1)}`);
      assert.ok(o < s, `${DIVISIONS[div].name} pays less a minute than the story (${o} < ${s})`);
    }
    console.log('takraw open bots: thresholds hold');
  }
}
