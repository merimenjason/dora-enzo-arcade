// Skyline Guardians: the chapters' story save (lib/skyline-story-save.ts) and the suit save's chapter stars
// (lib/skyline-suits.ts). skyline-run-v2 is made from skyline-run-v1 when there is none, a broken one starts fresh,
// chapter 1 still records through SkylineGame's own `record`, and a chapter's win opens the next. Runs against .checks/.
import assert from 'node:assert/strict';
import { SkylineGame, SAVE_KEY, freshSave, record, TPS } from '../.checks/skyline-game.js';
import { SAVE_KEY_V2, LAST_CHAPTER, freshSaveV2, parseSaveV2, fromV1, toV1, recordV2, creditStage, chapterStars } from '../.checks/skyline-story-save.js';
import { freshSuit, parseSuit, storyStars, untrained } from '../.checks/skyline-suits.js';
import { stageKey } from '../.checks/skyline-story-kit.js';
let n = 0; const ok = (v, m) => { assert.ok(v, m); n++; };

ok(SAVE_KEY_V2 === 'skyline-run-v2' && SAVE_KEY === 'skyline-run-v1' && LAST_CHAPTER === 9, 'the chapters save under skyline-run-v2; the old key stays as it was');
// ---- migration ----
{ const f = parseSaveV2(null, null); ok(JSON.stringify(f) === JSON.stringify(freshSaveV2()) && f.chapter === 1 && f.open === 1, 'no save at all: a fresh one at chapter 1');
  const v1 = { ...freshSave(), stage: 3, assist: false, who: 'enzo', muted: true, best: 312, clears: 2, run: { rings: 5, drones: 7, hits: 3, kos: 0, misses: 1, time: 4000, full: true } };
  const m = parseSaveV2(null, JSON.stringify(v1));
  ok(m.v === 2 && m.chapter === 1 && m.stage === 3 && m.run.time === 4000 && m.best[1] === 312 && m.clears[1] === 2 && m.open === 2 && !m.assist && m.who === 'enzo' && m.muted, 'a v1 save becomes chapter 1 at its stage, with its best, its clears, and chapter 2 open (it has been won)');
  ok(parseSaveV2(null, JSON.stringify({ ...v1, clears: 0, best: 0 })).open === 1, 'a v1 save never won: only chapter 1 open');
  ok(JSON.stringify(toV1(fromV1(v1))) === JSON.stringify(v1), 'and back to v1 it is the same save');
  ok(JSON.stringify(parseSaveV2('{bad', JSON.stringify(v1))) === JSON.stringify(freshSaveV2()), 'a broken v2 save starts fresh (the v1 key is never touched)');
  const j = parseSaveV2(JSON.stringify({ v: 2, chapter: 7, open: 3, stage: 44, best: { 1: 300, 2: -5, 12: 9, x: 1 }, clears: { 3: 2.4 }, run: { time: 9, full: 1 } }), null);
  ok(j.open === 3 && j.chapter === 3 && j.stage === 9 && JSON.stringify(j.best) === '{"1":300}' && j.clears[3] === 2 && j.run.time === 9 && j.run.full === false, 'junk in a v2 save is tidied: no chapter past the open one, numbers clamped'); }
// ---- recording ----
{ const s = freshSaveV2(), g = new SkylineGame({ seed: 1 }); g.stage = 2; g.stats.time = 3000;
  const a = recordV2(s, g, 1, 5); ok(a.chapter === 1 && a.stage === 2 && a.run.time === 3000 && JSON.stringify(a) !== JSON.stringify(s), 'chapter 1 mid-run: Continue goes to its stage');
  const v1 = record(toV1(s), g); ok(a.stage === v1.stage && JSON.stringify(a.run) === JSON.stringify(v1.run), 'exactly as record would have it');
  g.won = true; g.full = true; g.stats.time = 300 * TPS; const w = recordV2(a, g, 1, 5);
  ok(w.best[1] === 300 && w.clears[1] === 1 && w.open === 2 && w.chapter === 2 && w.stage === 0 && w.run === null, 'chapter 1 won: its best and clears as record has them, chapter 2 opens and Continue moves on to it');
  const h = new SkylineGame({ seed: 1 }); h.stage = 3; h.stats.time = 100; const c2 = recordV2({ ...w }, h, 2, 4);
  ok(c2.chapter === 2 && c2.stage === 3 && c2.run.time === 100 && c2.open === 2, 'chapter 2 mid-run');
  h.won = true; h.full = false; const c2w = recordV2(c2, h, 2, 4); ok(c2w.clears[2] === 1 && !(2 in c2w.best) && c2w.open === 3 && c2w.chapter === 3, 'chapter 2 won from the middle: a clear, no best time, chapter 3 opens');
  const nine = recordV2({ ...c2w, open: 9 }, h, 9, 4); ok(nine.open === 9 && nine.chapter === 9 && nine.clears[9] === 1, 'winning chapter 9 stays on chapter 9'); }
// ---- the suit save's story stars ----
{ ok(stageKey(1, 3) === 3 && stageKey(2, 0) === 200 && stageKey(9, 4) === 904, 'stage keys: chapter 1 as it was, chapter c\'s stage s is c * 100 + s');
  const old = parseSuit(JSON.stringify({ v: 1, spent: 0, owned: {}, trained: [], paint: 'stock', off: [], story: [0, 1, 2, 3, 4], full: true }));
  ok(old.chapters.length === 0 && storyStars(old) === 20, 'an old suit save reads as before (no chapters, 20 story stars)');
  const p = parseSuit(JSON.stringify({ ...old, story: [0, 4, 5, 99, 100, 150, 200, 203, 215, 904, 9909, 10000, 'x'], chapters: [1, 2, 2, 9, 100] }));
  ok(p.story.join() === '0,4,200,203,904,9909' && p.chapters.join() === '2,9', 'the filter keeps chapter 1\'s 0 to 4 and c * 100 + s (c 2 to 99, s 0 to 9), and chapters 2 to 99');
  ok(storyStars(p) === 6 * 3 + 5 + 2 * 5, 'storyStars: 3 a stage, 5 for chapter 1\'s whole run and 5 for each chapter beaten');
  let s = freshSuit(); s = creditStage(s, 3, 1, false, 'shield'); s = creditStage(s, 3, 1, false, 'shield'); s = creditStage(s, 3, 3, true);
  ok(s.story.join() === '301,303' && s.trained.join() === 'shield' && s.chapters.join() === '3', 'clearing a stage pays once; the lending stage marks the power trained; the last stage pays the chapter');
  const back = parseSuit(JSON.stringify(s)); ok(back.trained.join() === 'shield' && untrained({ ...back, owned: { shield: 1 } }) === null, 'trained by the story, buying the shield later skips its drill');
  ok(chapterStars(s, 3) === 2 * 3 + 5 && chapterStars(p, 1) === 2 * 3 + 5 && chapterStars(p, 2) === 2 * 3 + 5, 'stars per chapter for the chapter list'); }
console.log(`skyline story save: ${n} checks passed`);
