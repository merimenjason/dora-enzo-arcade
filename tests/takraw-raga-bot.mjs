// Takraw · Sepak raga circle bots: a human-ish player drives the compiled raga engine in Node. It reacts late, aims
// for the middle of the ring with some position noise, and picks a pass a moment after the touch: casual mixes in the
// far pass now and then, good always goes far, near and far are the casual player passing only one way, and idle
// never touches a key. Reports how long a round lasts and the coins a minute, next to a quick match's (9.2 to 14.3 a
// minute for the casual match bot, 11.3 overall, measured 11-12-2026). Run by `npm test` with --quick.
//   node tests/takraw-raga-bot.mjs [--quick] [--seeds N] [--profile casual|good|near|far|idle] [--kit] [--shoes N]
import assert from 'node:assert/strict';
import { freshSave, rng } from '../.checks/takraw-game.js';
import { createRaga } from '../.checks/takraw-raga.js';
import { SHOES } from '../.checks/takraw-data.js';
import { wear } from './takraw-bot.mjs';

/** react: seconds before moving or picking; pos: aim noise in metres; far: chance to pick the far pass */
export const PROF = {
  casual: { react: .35, pos: .25, pickT: .35, far: .3 },
  good: { react: .22, pos: .12, pickT: .2, far: 1 },
  near: { react: .35, pos: .25, pickT: .35, far: 0 },
  far: { react: .35, pos: .25, pickT: .35, far: 1 },
  idle: null,
};
/** the slowest club's quick match, casual bot (the Geckos): no raga player may earn faster than this */
export const MATCH_CPM = 9.15;

export function makeBot(g, P, random) {
  const st = { key: null, seen: 0, off: [0, 0], pickAt: null, held: {}, upAt: {} };
  const down = (c) => { if (!st.held[c]) { st.held[c] = 1; g.keyDown(c); } };
  const up = (c) => { if (st.held[c]) { st.held[c] = 0; g.keyUp(c); } };
  const gs = () => (random() + random() + random() - 1.5) * 2;
  return () => {
    const s = g.snapshot(); if (!s.run || s.over) return;
    const key = s.pick ? 'p' + s.pick.at : s.need ? 'n' + s.need.Tc : null;
    if (key !== st.key) {
      st.key = key; st.seen = s.clock; st.off = [gs() * P.pos, gs() * P.pos];
      st.pickAt = s.pick ? s.clock + P.react * .5 + random() * P.pickT : null;
      if (s.pick) for (const c of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']) up(c);   // a fresh press picks
    }
    for (const c in st.upAt) if (s.clock >= st.upAt[c]) { up(c); delete st.upAt[c]; }
    if (s.pick) {
      if (st.pickAt != null && s.clock >= st.pickAt) { st.pickAt = null; const c = random() < P.far ? 'ArrowUp' : random() < .5 ? 'ArrowLeft' : 'ArrowRight'; down(c); st.upAt[c] = s.clock + .12; }
      return;
    }
    let ax = 0, az = 0;
    if (s.need && s.clock - st.seen > P.react) {
      const dx = s.need.x + st.off[0] - s.me.x, dz = s.need.z + st.off[1] - s.me.z;
      if (Math.abs(dx) > .1) ax = Math.sign(dx); if (Math.abs(dz) > .1) az = Math.sign(dz);
    }
    if (st.upAt.ArrowUp == null) { az > 0 ? down('ArrowUp') : up('ArrowUp'); }
    az < 0 ? down('ArrowDown') : up('ArrowDown');
    if (st.upAt.ArrowLeft == null) { ax < 0 ? down('ArrowLeft') : up('ArrowLeft'); }
    if (st.upAt.ArrowRight == null) { ax > 0 ? down('ArrowRight') : up('ArrowRight'); }
  };
}

/** one round from a save; returns the result */
export function round(profile = 'casual', seed = 1, kit = false, shoes = 2) {
  const save = freshSave(); if (kit) Object.assign(save, { tape: 5 }, wear(shoes));   // --shoes N wears SHOES[N] with the kit
  const g = createRaga({ seed, save }), P = PROF[profile];
  if (P) g.beforeStep = makeBot(g, P, rng(seed * 7919 + 17));
  g.start();
  let steps = 0, res = null;
  while (!res && steps < 120 * 60 * 30) { g.step(1 / 120); steps++; for (const e of g.events) if (e.type === 'result') res = e.r; g.events.length = 0; }
  return { ...res, done: !!res, coinsSaved: save.coins };
}

const arg = (k, d) => { const i = process.argv.indexOf(k); return i < 0 ? d : process.argv[i + 1]; };
if (import.meta.url === `file://${process.argv[1]}`) {
  const quick = process.argv.includes('--quick'), kit = process.argv.includes('--kit'), seeds = +arg('--seeds', quick ? 8 : 30), shoes = +arg('--shoes', 2);
  const profs = arg('--profile', null)?.split(',') ?? (quick ? ['casual', 'good', 'idle'] : ['casual', 'near', 'far', 'good', 'idle']);
  const out = {};
  for (const pf of profs) {
    const rows = []; for (let s = 1; s <= seeds; s++) rows.push(round(pf, s, kit, shoes));
    for (const r of rows) assert.ok(r.done, `${pf} round finished`);
    const sum = (k) => rows.reduce((a, r) => a + r[k], 0), secs = rows.map((r) => r.secs).sort((a, b) => a - b);
    const cpm = sum('coins') / (sum('secs') / 60), med = secs[Math.floor(secs.length / 2)];
    out[pf] = { rows, cpm, med };
    console.log(`${pf.padEnd(7)}${kit ? ` (kit, ${SHOES[shoes].n})` : ''}: median ${med.toFixed(0)} s (${secs[0].toFixed(0)}–${secs[secs.length - 1].toFixed(0)}), touches ${(sum('touches') / rows.length).toFixed(1)}, score ${(sum('score') / rows.length).toFixed(1)}, coins ${(sum('coins') / rows.length).toFixed(1)} a round, ${cpm.toFixed(2)} coins a minute (a quick match: ${MATCH_CPM} to 14.3)`);
  }
  // a casual player keeps it up a good while; standing still drops out at once and earns next to nothing; nobody,
  // however good or kitted out, earns coins faster than the slowest quick match
  if (out.casual) assert.ok(out.casual.med >= 60, `a casual player lasts a minute or more (median ${out.casual.med.toFixed(0)} s)`);
  if (out.idle) for (const r of out.idle.rows) assert.ok(r.touches <= 4 && r.coins <= 2 && r.secs < 20, `an idle player drops out fast (${r.touches} touches, ${r.coins} coins, ${r.secs.toFixed(0)} s)`);
  for (const [pf, o] of Object.entries(out)) if (pf !== 'idle') assert.ok(o.cpm <= MATCH_CPM, `${pf} earns no faster than a quick match (${o.cpm.toFixed(2)} a minute)`);
  console.log('takraw raga bots: thresholds hold');
}
