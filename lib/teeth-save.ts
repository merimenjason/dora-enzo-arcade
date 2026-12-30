// The Road Has Teeth: what is kept between races: coins, parts, best times, ghosts, settings.
import { MAIN, PARTS, RACES, type PartId } from './teeth-world.js';
import { clamp } from './teeth-road.js';
import type { Fit, Game } from './teeth-state.js';

// ---------------------------------------------------------------- what is kept between races
export const SAVE_KEY = 'road-has-teeth-1';
export interface Save {
  coins: number;
  own: Fit;
  fit: PartId[];
  open: number;
  best: number[];
  ghost: Record<number, number[]>;
  races: number;
  ended: boolean;
  /** which race was lost last, and how often in a row */ lost: [number, number];
  set: { sound: boolean; wild: boolean; steer: 'smooth' | 'sharp' };
}
export const freshSave = (): Save => ({
  coins: 0,
  own: {},
  fit: [],
  open: 0,
  best: [],
  ghost: {},
  races: 0,
  ended: false,
  lost: [0, 0],
  set: { sound: true, wild: false, steer: 'smooth' },
});
/** Read a save from any text at all. What makes no sense is left out; if it is not a save, start fresh. */
export function parseSave(text: string | null): Save {
  const s = freshSave();
  let q: unknown;
  try {
    q = JSON.parse(text ?? '');
  } catch {
    return s;
  }
  if (!q || typeof q !== 'object' || Array.isArray(q)) return s;
  const o = q as Record<string, unknown>,
    num = (v: unknown, lo: number, hi: number, d: number) =>
      typeof v === 'number' && Number.isFinite(v) ? clamp(Math.floor(v), lo, hi) : d,
    ids = PARTS.map((p) => p.id);
  s.coins = num(o.coins, 0, 1e6, 0);
  s.open = num(o.open, 0, RACES.length, 0);
  s.races = num(o.races, 0, 1e6, 0);
  s.ended = o.ended === true || s.open >= MAIN;
  if (o.own && typeof o.own === 'object')
    for (const id of ids) {
      const v = num((o.own as Record<string, unknown>)[id], 0, 2, 0);
      if (v) s.own[id] = v;
    }
  if (Array.isArray(o.fit))
    s.fit = [...new Set(o.fit.filter((x): x is PartId => ids.includes(x as PartId) && !!s.own[x as PartId]))].slice(0, 2);
  if (Array.isArray(o.best))
    s.best = o.best.slice(0, RACES.length).map((v) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0));
  if (o.ghost && typeof o.ghost === 'object')
    for (const [k, v] of Object.entries(o.ghost))
      if (RACES[+k] && Array.isArray(v) && v.length < 6000 && v.every((x) => typeof x === 'number' && Number.isFinite(x))) s.ghost[+k] = v;
  if (Array.isArray(o.lost)) s.lost = [num(o.lost[0], 0, RACES.length - 1, 0), num(o.lost[1], 0, 99, 0)];
  const e = o.set as Record<string, unknown> | undefined;
  if (e && typeof e === 'object') {
    s.set.sound = e.sound !== false;
    s.set.wild = e.wild === true;
    s.set.steer = e.steer === 'sharp' ? 'sharp' : 'smooth';
  }
  return s;
}
export const easeOf = (s: Save, i: number) => (s.lost[0] === i ? s.lost[1] : 0);
export const fitOf = (s: Save): Fit => Object.fromEntries(s.fit.map((id) => [id, s.own[id] ?? 0]));
export const priceOf = (s: Save, id: PartId) => {
  const p = PARTS.find((q) => q.id === id)!,
    n = s.own[id] ?? 0;
  return n >= 2 ? 0 : n === 1 ? p.cost2 : p.cost;
};
/** The part to point at on the shelf before a race: the best one that is not still locked, unless it is on the car already. */
export function tipOf(s: Save, race: number): PartId | null {
  const id = RACES[race].tips.find((t) => s.own[t] || !PARTS.find((p) => p.id === t)!.from);
  return id && !s.fit.includes(id) ? id : null;
}
/** Buy a part or its better version. It goes on the car if there is a free place, and otherwise waits on the shelf. */
export function buy(s: Save, id: PartId): boolean {
  const p = PARTS.find((q) => q.id === id)!,
    n = s.own[id] ?? 0,
    cost = priceOf(s, id);
  if (n >= 2 || (p.from && !n) || s.coins < cost) return false;
  s.coins -= cost;
  s.own[id] = n + 1;
  if (!s.fit.includes(id)) fitPart(s, id);
  return true;
}
/** Put a part on, or take it off. Two fit at once: a third goes on only in the place of `out`, which the player chose. Says whether anything changed. */
export function fitPart(s: Save, id: PartId, out?: PartId): boolean {
  if (!s.own[id]) return false;
  if (s.fit.includes(id)) s.fit = s.fit.filter((x) => x !== id);
  else if (s.fit.length < 2) s.fit = [...s.fit, id];
  else if (out && s.fit.includes(out)) s.fit = s.fit.map((x) => (x === out ? id : x));
  else return false;
  return true;
}
/** the race a part is won in, counted from 1 */
export const raceOf = (id: PartId) =>
  RACES.findIndex((r, i) => i % 3 === 2 && r.foes.length === 1 && r.foes[0] === PARTS.find((p) => p.id === id)!.from) + 1;
/** Write a finished race into the save. Says what was won. */
export function settle(s: Save, g: Game): { part: PartId | null; opened: boolean; record: boolean } {
  s.coins += g.coins;
  s.races++;
  s.lost = [g.index, g.won ? 0 : easeOf(s, g.index) + 1];
  let part: PartId | null = null,
    opened = false,
    record = false;
  if (g.won) {
    const p = PARTS.find((q) => q.from && g.race.foes.length === 1 && q.from === g.race.foes[0]);
    if (p && !s.own[p.id] && g.index % 3 === 2) {
      s.own[p.id] = 1;
      part = p.id;
      if (s.fit.length < 2) s.fit.push(p.id);
    }
    if (g.index === s.open) {
      s.open = g.index === MAIN - 1 ? RACES.length - 1 : s.open + 1;
      opened = true;
    }
    /* the last one opens all four by day */ if (s.open >= MAIN) s.ended = true;
    const old = s.best[g.index];
    if (!old || g.time < old) {
      record = !!old;
      for (let i = 0; i < g.index; i++) s.best[i] ??= 0;
      s.best[g.index] = Math.round(g.time * 100) / 100;
      s.ghost[g.index] = g.trace.slice();
      for (const k of Object.keys(s.ghost)) if (!RACES[+k].day && +k !== g.index) delete s.ghost[+k];
    }
  }
  return { part, opened, record };
}
