// Skyline Guardians: the chapters' fingerprint (chapters 2 to 9; chapter 1's is tests/skyline-print.mjs, never retaken).
// Each chapter with stages is played by the casual and steady bots, help on and off, seeds 1 and 2, and every event is
// hashed. A chapter packet adds its rows to PRINTS when its chapter plays (run with --print to see them); after that a
// change to its play shows here. A chapter with no stages yet (a stub) is skipped. Runs against .checks/.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { MINDS } from '../.checks/skyline-ai.js';
import { playChapter } from '../.checks/skyline-story.js';
import { CHAPTERS } from '../.checks/skyline-chapters.js';

/** '<chapter id> <mind> <on|off> <seed>': the hash of its events and its ticks */
const PRINTS = {
};
const out = {}, print = process.argv.includes('--print');
for (const c of CHAPTERS) {
  if (!c.stages.length) continue;
  for (const mind of ['casual', 'steady']) for (const assist of [true, false]) for (const seed of [1, 2]) {
    const r = playChapter(c, MINDS[mind], seed, { assist }), k = `${c.id} ${mind} ${assist ? 'on' : 'off'} ${seed}`;
    out[k] = `${createHash('sha256').update(JSON.stringify(r.events)).digest('hex').slice(0, 16)}:${r.ticks}`;
    if (!print) assert.ok(k in PRINTS && PRINTS[k] === out[k], `${k}: ${k in PRINTS ? `moved (${PRINTS[k]} is now ${out[k]})` : `no fingerprint yet (${out[k]}): add it to PRINTS`}`);
  }
}
if (print) console.log(JSON.stringify(out, null, 1));
else console.log(`skyline chapters fingerprint: ${Object.keys(out).length ? `${Object.keys(out).length} runs unchanged` : 'no chapter has stages yet'}`);
