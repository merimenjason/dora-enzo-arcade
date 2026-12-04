// Skyline Guardians fingerprint: a hash of every tick of the story bots (casual and steady, help on and off) and of a
// long Free Flight (retaken in the polish round, see BASE). With no upgrades owned (no suit, or a fresh one) every hash
// must stay the same, so the suit changes nothing for a player who hasn't bought anything.
//   node tests/skyline-print.mjs            check
//   node tests/skyline-print.mjs --print    print the hashes
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { MINDS, makeBot, playFree } from '../.checks/skyline-ai.js';
import { SkylineGame, NONE, TPS } from '../.checks/skyline-game.js';
import { FreeFlight } from '../.checks/skyline-free.js';
let suitMod = null; try { suitMod = await import('../.checks/skyline-suits.js'); } catch { /* before the suits */ }
const f = (v) => Math.round(v * 1000);
function story(m, seed, assist, suit) {
  const h = createHash('sha256'), g = new SkylineGame({ seed, assist, ...(suit ? { suit } : {}) }), bot = makeBot(m, seed);
  while (!g.won && g.t < 1500 * TPS) {
    const ev = g.failed ? (g.failT > 60 ? (g.retry(), []) : g.step(NONE)) : g.step(bot(g)), o = g.hero;
    h.update(`${g.t}|${f(o.x)},${f(o.y)},${f(o.z)},${f(o.yaw)}|${g.hp}|${g.stage}|${g.drones.length}|${ev.map((e) => e.k).join(',')};`);
  }
  return h.digest('hex').slice(0, 16);
}
function free(seed, assist, suit) {
  const h = createHash('sha256'), g = new FreeFlight({ seed, assist, ...(suit ? { suit } : {}) });
  playFree(MINDS.casual, g, seed, (gg, ev) => { const o = gg.hero; h.update(`${gg.t}|${f(o.x)},${f(o.y)},${f(o.z)}|${gg.hp}|${ev.map((e) => e.k + (e.kind ?? '')).join(',')};`); return false; }, 240);
  return h.digest('hex').slice(0, 16) + ':' + g.save.stars;
}
const runs = () => {
  const out = {};
  for (const assist of [true, false]) for (const k of ['casual', 'steady']) for (const seed of [1, 2]) out[`story ${k} ${assist ? 'on' : 'off'} ${seed}`] = (s) => story(MINDS[k], seed, assist, s);
  for (const assist of [true, false]) out[`free ${assist ? 'on' : 'off'}`] = (s) => free(3, assist, s);
  return out;
};
// retaken in the polish round (04-12-2026), after the suits: landing changed on purpose (C now catches a pad from a few metres
// past its edge and glides the hero in), Free Flight starts turned to the Merlion and the storm's drones carry shells; with
// help off the long free flight earns 70 stars where it earned 68. Taken before that, on main at 71816b57, before the suits.
const BASE = {
  'story casual on 1': '224df0d7e84fd501', 'story casual on 2': '99d297d1c7794426', 'story steady on 1': 'b4300a83eef351e9', 'story steady on 2': '4d2776b09501eb69',
  'story casual off 1': '6c919f5cf40bcabd', 'story casual off 2': '64e06ee29ea06a41', 'story steady off 1': '8f66fa3420dbe734', 'story steady off 2': '181589388edf5ef3',
  'free on': 'd568b7b0496f7031:73', 'free off': 'afa92c0d32515899:70',
};
if (process.argv.includes('--print')) { const o = {}; for (const [k, fn] of Object.entries(runs())) o[k] = fn(null); console.log(JSON.stringify(o, null, 1)); }
else {
  for (const [k, fn] of Object.entries(runs())) {
    assert.equal(fn(null), BASE[k], `${k}: unchanged with no suit`);
    if (suitMod) assert.equal(fn(suitMod.freshSuit()), BASE[k], `${k}: unchanged with a fresh suit (nothing bought)`);
  }
  console.log(`skyline fingerprint: ${Object.keys(BASE).length} runs unchanged with no upgrades`);
}
