// Halley's Backhand: what is kept. A save that makes no sense is thrown away without a word.
import { LAST, SHOP } from './halley-rivals.js';
export const SAVE_KEY = 'halleys-backhand-1';
export interface Save {
  v: 1;
  coins: number;
  kit: Record<string, boolean>;
  /** how many are beaten: the next rival's place in the row */ beaten: number;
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
  best: {},
  lost: {},
  played: 0,
  done: false,
  sound: true,
  music: true,
  shake: true,
  hints: true,
});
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
    s.done = o.done === true && s.beaten > LAST;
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
