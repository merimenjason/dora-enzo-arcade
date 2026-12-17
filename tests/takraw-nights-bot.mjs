// Takraw balance, Captain's nights: the human-ish bot of tests/takraw-bot.mjs plays each of the twelve nights, first to 7
// at the Block 92 void deck, with a level 5 kit, from a save where that night's captain has just been beaten. `play`
// keeps the night's rule (the bot decides when to press, as ever; the rule decides what with: a lane, an arrow, a serve,
// or no block at all); `ignore` plays the story's usual habits and breaks the rule whenever they do. Checks that playing
// to the rule clears each night most of the time, that ignoring it seldom does, and that a night's one-time coins pay
// less a minute than the story at the same stage. Run by `npm test` with --quick.
//   node tests/takraw-nights-bot.mjs [--quick] [--tries N] [--night id,id] [--profile casual|good] [--why] [--o JSON]
import assert from 'node:assert/strict';
import { createTakraw, freshSave, rng } from '../.checks/takraw-game.js';
import { SEASONS, VENUE_OF, seasonOf } from '../.checks/takraw-data.js';
import { NIGHT, NIGHTS } from '../.checks/takraw-nights.js';
import { PROF, makeBot } from './takraw-bot.mjs';
import { OPEN_KITS, wonTo } from './takraw-open-bot.mjs';

/** the story's coins a minute in a season, as tests/takraw-open-bot.mjs measures it (level 5 kit, casual), from a save
 *  where the club before each match is beaten; season one's first match starts from nothing beaten */
function story(season) {
  const all = SEASONS.flatMap((s) => s.clubs); let coins = 0, min = 0;
  for (const c of SEASONS.find((s) => s.n === season).clubs) {
    const i = all.indexOf(c), save = { ...freshSave(), ...structuredClone(OPEN_KITS.top5), beaten: i ? wonTo(all[i - 1].id) : {}, stars: Object.fromEntries(all.map((x) => [x.id, true])) };
    const g = createTakraw({ seed: 1, save }); g.beforeStep = makeBot(g, PROF.casual, rng(7919 + 17), 0, .5, 1, .5, false, 1, .7, null); g.startMatch(c, true, VENUE_OF[c.id]);
    let k = 0, done = false; for (; k < 120 * 60 * 60 && !done; k++) { g.step(1 / 120); done = g.events.some((e) => e.type === 'result'); g.events.length = 0; }
    coins += save.coins; min += k / 7200;
  }
  return coins / min;
}

const arg = (k, d) => { const e = process.argv.find((x) => x.startsWith(k + '=')); if (e) return e.slice(k.length + 1); const i = process.argv.indexOf(k); return i < 0 ? d : process.argv[i + 1]; };
const LR = ['ArrowLeft', 'ArrowRight'], UD = ['ArrowUp', 'ArrowDown'];

/** the bot, standing between its presses and the engine's keys. `play`: what the night's rule asks for; `ignore`: the
 *  story bot's habits (sunbacks on a third of spikes, kuda on half the serves, double blocks on half the lanes) */
export function nightBot(g, rule, mode, profile, random) {
  const P = PROF[profile]; if (!P) return null;
  const play = mode === 'play', held = new Set(), gs = () => (random() + random() + random() - 1.5) * 2;
  const pick = (a) => a[Math.floor(random() * a.length)];
  /** Space with exactly these arrows held, then the bot's own arrows back as they were */
  const pressWith = (t, keys, code = 'Space') => { for (const c of [...LR, ...UD]) t.keyUp(c); for (const c of keys) t.keyDown(c); t.keyDown(code); t.keyUp(code); for (const c of keys) t.keyUp(c); for (const c of held) t.keyDown(c); };
  let serveKind = null;
  /** left after right and right after left, as a player alternating would */
  const other = (s) => (s.night.last === 0 ? LR[1] : s.night.last === 2 ? LR[0] : pick(LR));
  const x = new Proxy(g, { get(t, k) {
    if (k === 'keyDown') return (code) => {
      const s = t.snapshot(), spike = s.need?.kind === 'spike' && !s.need.swung;
      // the sunback is a spike too: on the nights that pick its lane or depth, it goes with the arrows Space would have
      if (play && code === 'KeyX' && spike && rule !== 'sunback') {
        if (rule === 'drops') return pressWith(t, ['ArrowDown']);
        if (rule === 'sameLane') return pressWith(t, [other(s)], 'KeyX');
      }
      if (play && code === 'Space') {
        if (s.threat && !s.threat.done && !s.threat.jumped && (rule === 'noBlock' || (rule === 'single' && s.threat.drop))) return;   // stay down
        if (spike && rule === 'drops') return pressWith(t, ['ArrowDown']);
        if (rule === 'deepServe' && s.toss) return pressWith(t, ['ArrowUp']);   // ↑ with the serve
        if (spike && rule === 'sameLane') return pressWith(t, [other(s)]);
        if (rule === 'sameServe' && s.toss) serveKind = pick(['plain', 'kuda', ...(s.curveOpen ? ['curve'] : [])].filter((v) => v !== s.night.last));
        if (rule === 'sameServe' && s.need?.kind === 'serve') { if (serveKind === 'plain') return; if (serveKind === 'curve') { t.keyDown('KeyC'); t.keyUp('KeyC'); return; } }
      }
      if (LR.includes(code) || UD.includes(code)) held.add(code);
      t.keyDown(code);
    };
    if (k === 'keyUp') return (code) => { held.delete(code); t.keyUp(code); };
    const v = t[k]; return typeof v === 'function' ? v.bind(t) : v;
  }, set(t, k, v) { t[k] = v; return true; } });
  const sun = rule === 'sunback' ? (play ? 1 : 0) : .3, kuda = rule === 'kuda' || rule === 'sameServe' ? (play ? 1 : .5) : .5;
  const dblock = rule === 'single' ? (play ? 1 : .5) : .5, feint = rule === 'cmtLane' ? (play ? 0 : .7) : .7;
  const bot = makeBot(x, P, random, sun, kuda, 1, dblock, false, 1, feint, null);
  // the set: a fresh ↓ (quick) or ↑ (high) once the setter is under the ball, a reaction time after it is on its way
  const sets = rule === 'quick' || rule === 'high' || rule === 'sameSet'; let setKey = null, setAt = null, upAt = null, want = null;
  let callKey = null, fKey = null, fAt = null, fUp = null;
  return () => {
    bot(); if (!play) return;
    const s = g.snapshot(); if (!s.run) return;
    // the feint needs time: on its night the spike is called as soon as the set is seen, a reaction time after it goes up
    if (rule === 'cmtLane' && s.need?.kind === 'spike' && !s.need.swung && s.clock >= s.need.showAt) { const k = 'c' + s.need.Tc; if (k !== callKey) { callKey = k; setAt = s.clock + P.react + Math.abs(gs()) * P.sd; } if (setAt != null && s.clock >= setAt) { setAt = null; x.keyDown('Space'); x.keyUp('Space'); } }
    // and once their blocker is up, a fresh tap of the other arrow, a reaction time later (any arrow held to run let go first)
    if (fUp != null && s.clock >= fUp) { fUp = null; for (const c of LR) if (!held.has(c)) g.keyUp(c); }
    if (rule === 'cmtLane' && s.need?.kind === 'spike' && s.need.cmt && s.need.feint == null) {
      const k = 'f' + s.need.Tc; if (k !== fKey) { fKey = k; fAt = s.need.cmt.at + P.react + Math.abs(gs()) * P.sd; }
      if (fAt != null && s.clock >= fAt) { fAt = null; const ax = s.need.cmt.ax, c = ax < 0 ? LR[1] : ax > 0 ? LR[0] : pick(LR); for (const a of [...LR, 'ArrowDown']) g.keyUp(a); g.keyDown(c); fUp = s.clock + .1; }
    }
    if (!sets) return;
    if (upAt != null && s.clock >= upAt) { upAt = null; if (!held.has(want)) g.keyUp(want); }
    if (s.need?.kind === 'recv' && s.night.touch === 1) {
      const k = 'set' + s.need.Tc; if (k !== setKey) { setKey = k; setAt = Math.max(s.need.Tc - .3, s.clock + P.react) + Math.abs(gs()) * P.sd;
        want = rule === 'quick' ? 'ArrowDown' : rule === 'high' ? 'ArrowUp' : s.night.last === 'high' ? 'ArrowDown' : s.night.last === 'quick' ? 'ArrowUp' : pick(UD); }
      if (setAt != null && s.clock >= setAt) { setAt = null; for (const c of UD) g.keyUp(c); g.keyDown(want); upAt = s.clock + .1; }
    }
  };
}

const saveFor = (id) => ({ ...freshSave(), ...structuredClone(OPEN_KITS.top5), beaten: wonTo(id) });
/** one night, from the save of a player who has just beaten its captain */
export function night(id, mode, seed, profile = 'casual') {
  const save = saveFor(id), g = createTakraw({ seed, save }), n = NIGHTS.find((x) => x.id === id);
  assert.ok(g.startNight(id), `${id}: the night starts`);
  g.beforeStep = nightBot(g, n.rule, mode, profile, rng(seed * 7919 + 17));
  let k = 0, r = null; for (; k < 120 * 60 * 30 && !r; k++) { g.step(1 / 120); for (const e of g.events) if (e.type === 'result') r = e.night; g.events.length = 0; }
  assert.ok(r, `${id}: the night finishes`); assert.ok(Math.max(r.us, r.them) === NIGHT.to, `${id}: first to ${NIGHT.to} (${r.us}–${r.them})`);
  return { ...r, min: k / 7200, coins: save.coins, log: g.G.log };
}
export function sweep(id, mode, N, profile, from = 1) {
  const ms = []; for (let s = from; s < from + N; s++) ms.push(night(id, mode, s, profile));
  const sum = (f) => ms.reduce((a, m) => a + f(m), 0);
  return { ms, win: sum((m) => +m.star) / N, us: sum((m) => m.us) / N, them: sum((m) => m.them) / N, fouls: sum((m) => m.fouls) / N, min: sum((m) => m.min) / N };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const quick = process.argv.includes('--quick'), N = +arg('--tries', quick ? 12 : 40), profile = arg('--profile', 'casual');
  const o = JSON.parse(arg('--o', '{}')); Object.assign(NIGHT.floor, o.floor); for (const n of NIGHTS) Object.assign(n.p, o[n.id]);   // for tuning
  const ids = arg('--night', null)?.split(',') ?? NIGHTS.map((n) => n.id), rows = [];
  console.log(`Captain's nights, ${N} tries each, ${profile}, level 5 kit: play to the rule / ignore it`);
  for (const id of ids) {
    const n = NIGHTS.find((x) => x.id === id), p = sweep(id, 'play', N, profile), ig = sweep(id, 'ignore', N, profile);
    rows.push({ id, p, ig });
    console.log(`  ${String(NIGHTS.indexOf(n) + 1).padStart(2)} ${id.padEnd(10)} ${n.rule.padEnd(9)} play ${(p.win * 100).toFixed(0).padStart(3)}% (${p.us.toFixed(1)}–${p.them.toFixed(1)}, ${p.fouls.toFixed(1)} fouls, ${p.min.toFixed(2)} min)   ignore ${(ig.win * 100).toFixed(0).padStart(3)}% (${ig.us.toFixed(1)}–${ig.them.toFixed(1)}, ${ig.fouls.toFixed(1)} fouls)`);
    if (process.argv.includes('--why')) for (const [t, r] of [['play', p], ['ignore', ig]]) { const h = {}; for (const m of r.ms) for (const l of m.log) h[l] = (h[l] || 0) + 1; console.log(`     ${t}: ` + Object.entries(h).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, v]) => `${k} ${(v / N).toFixed(1)}`).join(' | ')); }
  }
  if (profile === 'casual' && !process.argv.includes('--why')) {
    for (const { id, p, ig } of rows) {
      assert.ok(p.win >= (quick ? .58 : .7), `${id}: playing to the rule clears the night (${p.win})`);
      assert.ok(ig.win <= (quick ? .34 : .25), `${id}: ignoring the rule seldom does (${ig.win})`);
    }
    // coins a minute: the first star's coins over every minute played until it, against the story at the same stage
    for (const { id, p } of rows) {
      const first = p.ms.findIndex((m) => m.star), min = p.ms.slice(0, first + 1).reduce((a, m) => a + m.min, 0), cpm = NIGHT.coins / min, sn = seasonOf(id), s = story(sn);
      console.log(`  ${id}: ${cpm.toFixed(1)} coins a minute to the first star, the story's season ${sn} ${s.toFixed(1)}`);
      assert.ok(cpm < s, `${id}: a night pays less a minute than the story (${cpm} < ${s})`);
      if (quick) break;
    }
    console.log("takraw nights bots: thresholds hold");
  }
}
