// Lend Me Your Thunder: what is kept. A save that makes no sense is thrown away without a word.
import { ISLES, LOOKS, POWERS, STAGES, TILL, WARES, type LookId, type PowerId, type WareId } from './thunder-world.js';
export const SAVE_KEY = 'lend-me-your-thunder-1';
export interface Save {
  v: 1;
  coins: number;
  /** stages done on the road; STAGES when the sky is open */ stage: number;
  /** the same for the harder storm */ hard: number;
  wares: Partial<Record<WareId, number>>;
  /** the two that are carried */ powers: PowerId[];
  looks: LookId[];
  /** the islands whose stall has given its present, one bit each */ gifts: number;
  look: LookId;
  /** the nights on the boat that are over, one bit for each island */ sea: number;
  /** stages lost in a row, here */ lost: number;
  /** where a lost stage goes on: its room, or the wounds in the beast */ from: number;
  /** the longest chain on each island, and in the harder storm */ best: number[];
  top: number[];
  throws: number;
  /** seconds played */ time: number;
  sound: boolean;
  shake: boolean;
  gentle: boolean;
}
export const freshSave = (): Save => ({
  v: 1, coins: 0, stage: 0, hard: 0, wares: {}, powers: [], looks: ['lime'], gifts: 0, sea: 0, look: 'lime', lost: 0, from: 0, best: ISLES.map(() => 0), top: ISLES.map(() => 0), throws: 0, time: 0, sound: true, shake: true, gentle: false,
});
/** the powers that are hers: one for each beast that lies down */
export const owned = (s: Save) => POWERS.filter((p) => s.stage >= p.from * 2 + 2);
export const done = (s: Save) => s.stage >= STAGES;
/** a stage is over */
export function settle(s: Save, o: { stage: number; hard: boolean; win: boolean; won: number; best: number; from: number; time: number; throws: number }) {
  const isle = o.stage >> 1,
    list = o.hard ? s.top : s.best,
    // of all the islands: a shorter one than last night is no record
    record = o.best > Math.max(...list);
  s.coins += o.won;
  s.time += o.time;
  s.throws += o.throws;
  list[isle] = Math.max(list[isle], o.best);
  if (o.win) {
    s.lost = s.from = 0;
    if (o.hard) s.hard = Math.max(s.hard, o.stage + 1);
    else {
      const was = owned(s).length;
      s.stage = Math.max(s.stage, o.stage + 1);
      // a new power goes straight into a free paw; a full pair stays as it is
      const now = owned(s);
      if (now.length > was && s.powers.length < 2) s.powers = [...s.powers, now[now.length - 1].id];
    }
  } else {
    s.lost++;
    s.from = o.from;
  }
  return record;
}
/** the nights that lie behind whoever starts at this stage */
const nights = (stage: number) => (1 << ((stage + 1) >> 1)) - 1;
/** does a night on the boat come before this stage? */
export const sailsTo = (s: Save, stage: number, hard = false) => !hard && stage % 2 === 0 && !!ISLES[stage >> 1]?.boat && !(s.sea & (1 << (stage >> 1)));
/** a night on the boat is over: there, or down on the deck after so many crowds */
export function sailed(s: Save, o: { isle: number; win: boolean; won: number; best: number; from: number; time: number; throws: number }) {
  s.coins += o.won;
  s.time += o.time;
  s.throws += o.throws;
  s.best[o.isle] = Math.max(s.best[o.isle], o.best);
  if (o.win) {
    s.sea |= 1 << o.isle;
    s.lost = s.from = 0;
  } else {
    s.lost++;
    s.from = o.from;
  }
}
export const costOf = (s: Save, id: WareId) => WARES.find((w) => w.id === id)!.cost[s.wares[id] ?? 0] ?? 0;
export function buy(s: Save, id: WareId) {
  const c = costOf(s, id);
  if (!c || s.coins < c) return false;
  s.coins -= c;
  s.wares[id] = (s.wares[id] ?? 0) + 1;
  return true;
}
export function dye(s: Save, id: LookId) {
  if (!s.looks.includes(id)) return false;
  s.look = id;
  return true;
}
/** what the stall of an island gives, once: a new colour, which is worn at once, or what is in the till. False if it was there before */
export function gift(s: Save, isle: number): boolean {
  if (s.gifts & (1 << isle)) return false;
  s.gifts |= 1 << isle;
  const l = LOOKS.find((q) => q.from === isle);
  if (l) {
    if (!s.looks.includes(l.id)) s.looks.push(l.id);
    s.look = l.id;
  } else if (isle === 3) s.coins += TILL;
  return true;
}
/** take it, or put it down. Two at most: a third is not taken, and nothing is taken off without being asked */
export function carry(s: Save, id: PowerId) {
  if (!owned(s).some((p) => p.id === id)) return false;
  if (s.powers.includes(id)) s.powers = s.powers.filter((p) => p !== id);
  else if (s.powers.length >= 2) return false;
  else s.powers = [...s.powers, id];
  return true;
}
/** for trying things out (?round=7): the save a casual player has at the start of that round */
export function saveAt(round: number): Save {
  const s = freshSave(),
    k = Math.max(1, Math.min(STAGES, Math.floor(round) || 1));
  s.stage = k - 1;
  s.throws = s.stage * 12;
  s.coins = [0, 70, 150, 350, 250, 200, 150, 200, 900, 1300][k - 1];
  // one thing from the stall after every round: reach, heart, quick, grip
  const [reach, heart, quick, grip] = ['0000', '1000', '1001', '1101', '1111', '2111', '2112', '2122', '2222', '3222'][k - 1].split('').map(Number);
  s.wares = { reach, heart, quick, grip };
  s.powers = owned(s).slice(0, 2).map((p) => p.id);
  s.gifts = (1 << (s.stage >> 1)) - 1;
  s.sea = nights(s.stage);
  s.looks = LOOKS.filter((l) => l.from < s.stage >> 1).map((l) => l.id);
  return s;
}
export function parseSave(raw: string | null): Save {
  const s = freshSave();
  if (!raw) return s;
  try {
    const o = JSON.parse(raw) as Partial<Save>;
    if (!o || typeof o !== 'object' || o.v !== 1) return s;
    const int = (v: unknown, hi: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(hi, Math.floor(v))) : 0),
      list = <T extends string>(v: unknown, ok: readonly T[]) => (Array.isArray(v) ? [...new Set(v.filter((q): q is T => ok.includes(q as T)))] : []);
    s.coins = int(o.coins, 1e6);
    s.stage = int(o.stage, STAGES);
    s.hard = s.stage >= STAGES ? int(o.hard, STAGES) : 0;
    for (const w of WARES) {
      const n = int(o.wares?.[w.id], w.cost.length);
      if (n) s.wares[w.id] = n;
    }
    s.powers = list(o.powers, owned(s).map((p) => p.id)).slice(0, 2);
    s.looks = [...new Set<LookId>(['lime', ...list(o.looks, LOOKS.map((l) => l.id))])];
    s.look = s.looks.includes(o.look as LookId) ? (o.look as LookId) : 'lime';
    s.gifts = int(o.gifts, 31);
    // whoever was on the road before there was a boat goes on where they were
    s.sea = typeof o.sea === 'number' ? int(o.sea, 31) : nights(s.stage) | (o.from ? 1 << (s.stage >> 1) : 0);
    s.lost = int(o.lost, 99);
    s.from = int(o.from, 20);
    s.best = s.best.map((_, i) => int(Array.isArray(o.best) ? o.best[i] : 0, 999));
    s.top = s.top.map((_, i) => int(Array.isArray(o.top) ? o.top[i] : 0, 999));
    s.throws = int(o.throws, 1e7);
    s.time = int(o.time, 1e8);
    for (const k of ['sound', 'shake', 'gentle'] as const) if (typeof o[k] === 'boolean') s[k] = o[k];
    return s;
  } catch {
    return freshSave();
  }
}
