// Squall's save, `squall-v3` in localStorage: the best round of each stage, the stage picked, the sound and the assist.
// Every field is checked as it is read, so an old, damaged or hand-edited save can only lose what is wrong in it. Which
// stages are open comes from the stars, so it can never disagree with them.
export const SAVE_KEY = 'squall-v3';
export const STAGES = 4;
export interface Best { saved: number; total: number; stars: number }
export interface Save { v: 3; best: (Best | null)[]; level: number; rounds: number; muted: boolean; assist: boolean }
export const freshSave = (): Save => ({ v: 3, best: new Array<Best | null>(STAGES).fill(null), level: 0, rounds: 0, muted: false, assist: true });
const int = (v: unknown, min: number, max: number): number | null => (typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : null);

export function parseSave(raw: string | null): Save {
  const f = freshSave();
  let s: unknown; try { s = JSON.parse(raw ?? 'null'); } catch { return f; }
  if (!s || typeof s !== 'object' || (s as Save).v !== 3) return f;
  const o = s as Record<string, unknown>;
  if (Array.isArray(o.best)) f.best = f.best.map((_, i) => {
    const b = (o.best as unknown[])[i] as Record<string, unknown> | null; if (!b || typeof b !== 'object') return null;
    const total = int(b.total, 1, 200), saved = int(b.saved, 0, total ?? 0), stars = int(b.stars, 1, 3);
    return total === null || saved === null || stars === null ? null : { saved, total, stars };
  });
  f.rounds = int(o.rounds, 0, 1e9) ?? 0;
  if (typeof o.muted === 'boolean') f.muted = o.muted;
  if (typeof o.assist === 'boolean') f.assist = o.assist;
  f.level = Math.min(openStages(f) - 1, int(o.level, 0, STAGES - 1) ?? 0);
  return f;
}
/** how many stages can be played: the first, and each one after a starred one */
export function openStages(s: Save) { let n = 1; while (n < STAGES && s.best[n - 1]) n++; return n; }
/** a round's result put in the save: kept if it beats the stage's best, and it must have a star */
export function withResult(s: Save, level: number, r: Best): Save {
  const was = s.best[level], best = s.best.slice();
  if (r.stars > 0 && (!was || r.saved > was.saved)) best[level] = r;
  return { ...s, best, rounds: s.rounds + 1 };
}
export function readSave(): Save { try { return parseSave(localStorage.getItem(SAVE_KEY)); } catch { return freshSave(); } }
export function writeSave(s: Save) { try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch { /* private window */ } }
