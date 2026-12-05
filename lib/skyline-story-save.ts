// Skyline Guardians: the story save for the chapters round (docs/skyline-chapters.md, "Unlocking and the save"). It lives
// under skyline-run-v2. With none, it is made from the old skyline-run-v1 (read with parseSave, as today), which is left
// where it is, so going back to an older build loses nothing. Chapter 1 still records through SkylineGame's own `record`,
// and the result is copied in, so its best time and clears mean what they always have. Pure data, no DOM.
import { STAGES, TPS, parseSave, record, freshSave, type Run, type Save, type SkylineGame, type Who } from './skyline-game.js';
import { STORY_STARS, type SuitSave, type VerbId } from './skyline-suits.js';
import { stageKey } from './skyline-story-kit.js';

export const SAVE_KEY_V2 = 'skyline-run-v2';
/** the chapters, 1 to LAST */
export const LAST_CHAPTER = 9;
export interface SaveV2 {
  v: 2; assist: boolean; who: Who; muted: boolean;
  /** where Continue goes (chapter 1.., stage from 0), and the run's totals so far (null at a chapter's first stage) */
  chapter: number; stage: number; run: Run | null;
  /** the highest chapter unlocked */
  open: number;
  /** per chapter: the best whole-chapter time (s), and how many times it has been won */
  best: Record<number, number>; clears: Record<number, number>;
}
export const freshSaveV2 = (): SaveV2 => ({ v: 2, assist: true, who: 'dora', muted: false, chapter: 1, stage: 0, run: null, open: 1, best: {}, clears: {} });
/** the v2 save made from a v1 one */
export function fromV1(s: Save): SaveV2 {
  return { v: 2, assist: s.assist, who: s.who, muted: s.muted, chapter: 1, stage: s.stage, run: s.run, open: s.clears > 0 ? 2 : 1, best: s.best ? { 1: s.best } : {}, clears: s.clears ? { 1: s.clears } : {} };
}
/** chapter 1's view of a v2 save, for SkylineGame and `record` */
export function toV1(s: SaveV2): Save {
  const f = freshSave(); return { ...f, assist: s.assist, who: s.who, muted: s.muted, stage: s.chapter === 1 ? s.stage : 0, run: s.chapter === 1 ? s.run : null, best: s.best[1] ?? 0, clears: s.clears[1] ?? 0 };
}
/** read the story save: skyline-run-v2, or with none, made from skyline-run-v1; a broken v2 starts fresh */
export function parseSaveV2(v2Raw: string | null, v1Raw: string | null): SaveV2 {
  if (v2Raw == null) return fromV1(parseSave(v1Raw));
  const f = freshSaveV2(); let s: Partial<SaveV2> | null = null; try { s = JSON.parse(v2Raw); } catch { /* a bad save */ }
  if (!s || typeof s !== 'object' || s.v !== 2) return f;
  const n = (v: unknown) => Math.max(0, Math.round(Number(v)) || 0), ch = (v: unknown) => Math.max(1, Math.min(LAST_CHAPTER, n(v) || 1));
  f.assist = s.assist !== false; f.who = s.who === 'enzo' ? 'enzo' : 'dora'; f.muted = !!s.muted;
  f.open = ch(s.open); f.chapter = Math.min(ch(s.chapter), f.open); f.stage = Math.min(n(s.stage), f.chapter === 1 ? STAGES.length - 1 : 9);
  const per = (v: unknown) => { const o: Record<number, number> = {}; if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { const c = Number(k), q = n(x); if (Number.isInteger(c) && c >= 1 && c <= LAST_CHAPTER && q) o[c] = q; } return o; };
  f.best = per(s.best); f.clears = per(s.clears);
  const r = s.run as Partial<Run> | null | undefined;
  if (f.stage > 0 && r && typeof r === 'object') f.run = { rings: n(r.rings), drones: n(r.drones), hits: n(r.hits), kos: n(r.kos), misses: n(r.misses), time: n(r.time), full: r.full === true };
  return f;
}
/** what to save after a stage clears or a chapter is won: chapter 1 through `record`, the others the same way with their
 *  own stage count; a win opens the next chapter and Continue moves on to it */
export function recordV2(s: SaveV2, g: SkylineGame, chapter: number, stages: number): SaveV2 {
  const out: SaveV2 = { ...s, who: g.who, best: { ...s.best }, clears: { ...s.clears } };
  if (chapter === 1) {
    const v1 = record(toV1(s), g); out.stage = v1.stage; out.run = v1.run; if (v1.best) out.best[1] = v1.best; if (v1.clears) out.clears[1] = v1.clears;
  } else if (g.won) {
    out.clears[chapter] = (s.clears[chapter] ?? 0) + 1; out.stage = 0; out.run = null;
    if (g.full) { const secs = Math.round(g.stats.time / TPS), b = s.best[chapter]; out.best[chapter] = b ? Math.min(b, secs) : secs; }
  } else { out.stage = Math.max(0, Math.min(stages - 1, g.stage)); out.run = out.stage > 0 ? { ...g.stats, full: g.full } : null; }
  out.chapter = chapter;
  if (g.won) { out.open = Math.max(s.open, Math.min(LAST_CHAPTER, chapter + 1)); out.chapter = Math.min(LAST_CHAPTER, chapter + 1); out.stage = 0; out.run = null; }
  return out;
}
/** the suit save after a story stage clears (chapter c, stage s from 0): its stars the first time, a lent power marked as
 *  trained (so buying it later skips the drill), and for the last stage the chapter's +5 (chapter 1's is `full`, as now) */
export function creditStage(suit: SuitSave, c: number, s: number, last: boolean, lends?: VerbId): SuitSave {
  const k = stageKey(c, s), out: SuitSave = { ...suit, story: suit.story.includes(k) ? suit.story : [...suit.story, k].sort((a, b) => a - b), trained: lends && !suit.trained.includes(lends) ? [...suit.trained, lends] : suit.trained, chapters: [...suit.chapters] };
  if (last && c > 1 && !out.chapters.includes(c)) out.chapters = [...out.chapters, c].sort((a, b) => a - b);
  return out;
}
/** stars a chapter has paid so far (the chapter list shows them) */
export const chapterStars = (suit: SuitSave, c: number) => suit.story.filter((k) => (c === 1 ? k < 100 : Math.floor(k / 100) === c)).length * STORY_STARS + (c === 1 ? (suit.full ? 5 : 0) : suit.chapters.includes(c) ? 5 : 0);
