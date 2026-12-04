// Skyline Guardians fingerprint: a hash of every tick of the story bots (casual and steady, help on and off) and of a
// long Free Flight, taken before the suit upgrades went in. With no upgrades owned (no suit, or a fresh one) every hash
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
// taken on main at 71816b57, before the suits
const BASE = {
  'story casual on 1': '188e3c02d00c89ac', 'story casual on 2': '0b5ea93b8781095f', 'story steady on 1': 'dad57964e33a985e', 'story steady on 2': 'd538b2a7b1d0c529',
  'story casual off 1': '6ec7fbf79e9db39e', 'story casual off 2': 'd627fe59da9745d4', 'story steady off 1': 'b64fb64fc81a943e', 'story steady off 2': '6c9b18230fb45427',
  'free on': 'dd41d3a641c6aae4:73', 'free off': '555fa0716fceb98d:68',
};
if (process.argv.includes('--print')) { const o = {}; for (const [k, fn] of Object.entries(runs())) o[k] = fn(null); console.log(JSON.stringify(o, null, 1)); }
else {
  for (const [k, fn] of Object.entries(runs())) {
    assert.equal(fn(null), BASE[k], `${k}: unchanged with no suit`);
    if (suitMod) assert.equal(fn(suitMod.freshSuit()), BASE[k], `${k}: unchanged with a fresh suit (nothing bought)`);
  }
  console.log(`skyline fingerprint: ${Object.keys(BASE).length} runs unchanged with no upgrades`);
}
