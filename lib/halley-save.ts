// Halley's Backhand: what is kept. A save that makes no sense is thrown away without a word.
import { HAVE, LAST, PURSE, SHOP } from './halley-rivals.js';
export const SAVE_KEY = 'halleys-backhand-1';
export interface Save {
  v: 1;
  coins: number;
  kit: Record<string, boolean>;
  /** how many are beaten this year: the next rival's place in the row */ beaten: number;
  /** 1 is the road to Halley. After her everybody has learnt something and the row begins again */ year: number;
  /** second year and later: matches won one after another at the head of the row, and the most there have been */ streak: number;
  top: number;
  best: Record<number, number>;
  /** matches lost in a row, by rival */ lost: Record<number, number>;
  played: number;
  done: boolean;
  sound: boolean;
  music: boolean;
  shake: boolean;
  hints: boolean;
}
export const freshSave = (): Save => ({
  v: 1,
  coins: 0,
  kit: {},
  beaten: 0,
  year: 1,
  streak: 0,
  top: 0,
  best: {},
  lost: {},
  played: 0,
  done: false,
  sound: true,
  music: true,
  shake: true,
  hints: true,
});
/** what the shelf goes by: once she has been beaten it is all there */
export const reached = (s: Save) => (s.year > 1 ? LAST + 1 : s.beaten);
/** the first defeat by somebody new: the crowd puts in what is missing for the cheapest thing on the shelf, so that the second
 *  try has something new in it */
export function gift(s: Save, who: number, won: number) {
  if (who !== s.beaten || s.lost[who]) return 0;
  const next = SHOP.filter((i) => !s.kit[i.id] && i.after < reached(s)).sort(
    (a, b) => a.cost - b.cost,
  )[0];
  return next ? Math.max(0, next.cost - s.coins - won) : 0;
}
/** a save for whoever starts at a later match (1 to 9): what a player has by then */
export function startAt(s: Save, match: number): Save {
  const w = Math.max(0, Math.min(LAST, Math.floor(match) - 1));
  // whoever has been there already goes on from their own
  if (s.year > 1 || s.beaten >= w) return s;
  return {
    ...s,
    beaten: w,
    coins: PURSE[w],
    kit: Object.fromEntries(SHOP.slice(0, HAVE[w]).map((i) => [i.id, true])),
    lost: {},
  };
}
/** a match is over. True if it was the one at the head of the row */
export function settle(
  s: Save,
  who: number,
  win: boolean,
  won: number,
  longest: number,
) {
  const head = who === s.beaten;
  s.coins += won;
  s.played++;
  if (win) delete s.lost[who];
  else s.lost[who] = (s.lost[who] ?? 0) + 1;
  s.best[who] = Math.max(s.best[who] ?? 0, longest);
  if (win) {
    s.beaten = Math.max(s.beaten, who + 1);
    if (who === LAST) s.done = true;
  }
  if (s.year > 1 && head) {
    s.streak = win ? s.streak + 1 : 0;
    s.top = Math.max(s.top, s.streak);
  }
  return head;
}
/** the row begins again. What was bought stays, and so does the streak */
export function nextYear(s: Save) {
  if (s.beaten <= LAST) return;
  s.year++;
  s.beaten = 0;
  s.lost = {};
}
export function parseSave(raw: string | null): Save {
  const s = freshSave();
  if (!raw) return s;
  try {
    const o = JSON.parse(raw) as Partial<Save>;
    if (!o || typeof o !== 'object' || o.v !== 1) return s;
    const int = (v: unknown, hi: number) =>
      typeof v === 'number' && Number.isFinite(v)
        ? Math.max(0, Math.min(hi, Math.floor(v)))
        : 0;
    s.coins = int(o.coins, 999999);
    s.beaten = int(o.beaten, LAST + 1);
    s.played = int(o.played, 1e6);
    s.year = Math.max(1, int(o.year, 99));
    if (s.year > 1) {
      s.streak = int(o.streak, 9999);
      s.top = Math.max(s.streak, int(o.top, 9999));
    }
    s.done = o.done === true && (s.beaten > LAST || s.year > 1);
    for (const k of SHOP)
      if (o.kit && typeof o.kit === 'object' && o.kit[k.id] === true)
        s.kit[k.id] = true;
    if (o.lost && typeof o.lost === 'object')
      for (let i = 0; i <= LAST; i++) {
        const v = int((o.lost as Record<number, number>)[i], 99);
        if (v) s.lost[i] = v;
      }
    if (o.best && typeof o.best === 'object')
      for (let i = 0; i <= LAST; i++) {
        const v = int((o.best as Record<number, number>)[i], 1e6);
        if (v) s.best[i] = v;
      }
    for (const k of ['sound', 'music', 'shake', 'hints'] as const)
      if (typeof o[k] === 'boolean') s[k] = o[k];
    return s;
  } catch {
    return freshSave();
  }
}
