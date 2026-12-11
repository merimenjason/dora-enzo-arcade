// Otter Defence (game 135): the rules. Deterministic and DOM-free. A case is an investigation (search every hotspot,
// each gives one piece of evidence) then a hearing: testimonies of statements, where pressing is free and presenting
// an item against a statement breaks it, nudges (free, names the missing step) or is wrong (costs a leaf of patience).
// The page (app/otter-defence/page.tsx) animates around this; tests/otter-defence.mjs and the bot drive it directly.
import { CASES, GUIDE, WITNESS, type CaseDef, type GuideId, type Item, type Statement, type Testimony } from './otter-defence-cases.js';

export { CASES, GUIDE, WITNESS };
export type { CaseDef, GuideId, Item, Statement, Testimony };
export const SAVE_KEY = 'otter-defence-v1';
export const SAVE_VERSION = 1;
export const LEAVES = 5;

export type Stage = 'investigate' | 'hearing' | 'culprit' | 'won';
export interface Case {
  n: number; stage: Stage;
  found: string[];      // hotspot indices searched, as item ids
  made: string[];       // items made by comparing
  t: number;            // the testimony on the stand
  revealed: string[];   // hidden statements revealed, as "t:id"
  leaves: number; lost: number; restarts: number;
  sel: number;          // the selected statement (index into visible statements)
  pressed: string[];    // statements pressed this hearing, as "t:id" (for the page's hint)
}
export type Outcome = 'break' | 'nudge' | 'wrong' | 'adjourn' | 'won';
export interface Result { kind: Outcome; line: string; item?: string; s?: string; next?: string }

export const caseDef = (n: number): CaseDef => { const c = CASES[n - 1]; if (!c) throw new Error('no case ' + n); return c; };
export function startCase(n: number): Case {
  caseDef(n);
  return { n, stage: 'investigate', found: [], made: [], t: 0, revealed: [], leaves: LEAVES, lost: 0, restarts: 0, sel: 0, pressed: [] };
}

// ------------------------------------------------------------------------------------------------- investigation
export function search(c: Case, h: number): Item | null {
  const d = caseDef(c.n), spot = d.hotspots[h];
  if (c.stage !== 'investigate' || !spot || c.found.includes(spot.item)) return null;
  c.found.push(spot.item);
  return itemDef(c.n, spot.item);
}
export const allFound = (c: Case) => caseDef(c.n).hotspots.every((h) => c.found.includes(h.item));
export function startHearing(c: Case): boolean {
  if (c.stage !== 'investigate' || !allFound(c)) return false;
  c.stage = 'hearing'; c.t = 0; c.sel = 0; return true;
}
/** the field guide pages this case has opened so far (from searched hotspots) */
export const guidePages = (c: Case): GuideId[] => caseDef(c.n).hotspots.filter((h) => h.guide && c.found.includes(h.item)).map((h) => h.guide!) as GuideId[];

// ------------------------------------------------------------------------------------------------- evidence
export function itemDef(n: number, id: string): Item {
  const d = caseDef(n);
  const it = d.items.find((i) => i.id === id) ?? d.compares.find((k) => k.make.id === id)?.make;
  if (!it) throw new Error(`case ${n}: no item ${id}`);
  return it;
}
/** what is in the field bag: found items in hotspot order, then anything made by comparing */
export const bag = (c: Case): Item[] => [...caseDef(c.n).hotspots.filter((h) => c.found.includes(h.item)).map((h) => itemDef(c.n, h.item)), ...c.made.map((id) => itemDef(c.n, id))];
/** comparing is case 4's new thing, and stays from then on */
export const canCompare = (c: Case) => c.n >= 4;
/** put two items side by side: a defined pair makes a new item; any other pair says so. Free either way. */
export function compare(c: Case, a: string, b: string): { made: Item | null; line: string } {
  const have = bag(c).map((i) => i.id);
  if (c.stage === 'won' || !canCompare(c) || a === b || !have.includes(a) || !have.includes(b)) return { made: null, line: '' };
  const k = caseDef(c.n).compares.find((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a));
  if (!k) return { made: null, line: `${itemDef(c.n, a).name} and ${itemDef(c.n, b).name} don't make a new clue together. Each can still count on its own.` };
  if (c.made.includes(k.make.id)) return { made: null, line: `You already compared these: see "${k.make.name}" in the bag.` };
  c.made.push(k.make.id);
  return { made: k.make, line: k.line };
}

// ------------------------------------------------------------------------------------------------- hearing
export const testimony = (c: Case): Testimony | null => caseDef(c.n).testimonies[c.t] ?? null;
const key = (c: Case, id: string) => `${c.t}:${id}`;
/** the statements on the cards: hidden ones only once revealed, each right after the statement that revealed it */
export function visible(c: Case): Statement[] {
  const ts = testimony(c); if (!ts) return [];
  return ts.statements.filter((s) => !s.hidden || c.revealed.includes(key(c, s.id)));
}
export function select(c: Case, i: number): boolean {
  if (c.stage !== 'hearing') return false;
  const v = visible(c); if (!v.length) return false;
  c.sel = ((i % v.length) + v.length) % v.length; return true;
}
/** press the selected (or given) statement: the witness says more, and may add a statement */
export function press(c: Case, i = c.sel): { text: string; revealed: Statement | null } | null {
  if (c.stage !== 'hearing') return null;
  const st = visible(c)[i]; if (!st) return null;
  c.sel = i;
  if (!c.pressed.includes(key(c, st.id))) c.pressed.push(key(c, st.id));
  let revealed: Statement | null = null;
  if (st.reveals && !c.revealed.includes(key(c, st.reveals))) {
    c.revealed.push(key(c, st.reveals));
    revealed = testimony(c)!.statements.find((s) => s.id === st.reveals)!;
  }
  return { text: st.press, revealed };
}
/** how a present of item on statement would land, without doing it */
export function judge(c: Case, stId: string, itemId: string): { kind: 'break' | 'nudge' | 'wrong'; line: string } {
  const ts = testimony(c)!, st = ts.statements.find((s) => s.id === stId)!, it = itemDef(c.n, itemId);
  // a "press first" nudge wins while its hidden statement is still hidden, then any break, then other nudges
  const nudges = ts.nudges.filter((x) => x.s === stId && x.item === itemId);
  const early = nudges.find((x) => x.whileHidden && !c.revealed.includes(key(c, x.whileHidden)));
  if (early) return { kind: 'nudge', line: early.line };
  const br = ts.breaks.find((b) => b.s === stId && b.item === itemId);
  if (br) return { kind: 'break', line: br.line };
  const nu = nudges.find((x) => !x.whileHidden);
  if (nu) return { kind: 'nudge', line: nu.line };
  return { kind: 'wrong', line: wrongLine(it, st) };
}
/** a wrong present: what the item shows, and what the statement is really about */
export const wrongLine = (it: Item, st: Statement): string => `${it.shows} This statement is about ${st.topic}.`;
/** present an item against the selected statement */
export function present(c: Case, itemId: string): Result | null {
  if (c.stage !== 'hearing') return null;
  const st = visible(c)[c.sel]; if (!st || !bag(c).some((i) => i.id === itemId)) return null;
  const j = judge(c, st.id, itemId);
  if (j.kind === 'break') {
    const ts = testimony(c)!;
    c.t++; c.sel = 0;
    const d = caseDef(c.n);
    if (c.t >= d.testimonies.length) {
      if (d.culprit) { c.stage = 'culprit'; return { kind: 'break', line: j.line, item: itemId, s: st.id, next: ts.after }; }
      c.stage = 'won'; return { kind: 'won', line: j.line, item: itemId, s: st.id, next: ts.after };
    }
    return { kind: 'break', line: j.line, item: itemId, s: st.id, next: ts.after };
  }
  if (j.kind === 'nudge') return { kind: 'nudge', line: j.line, item: itemId, s: st.id };
  return loseLeaf(c, { kind: 'wrong', line: j.line, item: itemId, s: st.id });
}
function loseLeaf(c: Case, r: Result): Result {
  c.leaves--; c.lost++;
  if (c.leaves > 0) return r;
  // the hornbill flies off for a fig break: the hearing starts again; evidence, made items and revealed statements stay
  c.stage = 'hearing'; c.t = 0; c.sel = 0; c.leaves = LEAVES; c.restarts++; c.pressed = [];
  return { ...r, kind: 'adjourn' };
}
/** case 5: name the real culprit */
export function accuse(c: Case, who: GuideId): Result | null {
  const p = caseDef(c.n).culprit;
  if (c.stage !== 'culprit' || !p || !p.options.includes(who)) return null;
  if (who === p.answer) { c.stage = 'won'; return { kind: 'won', line: caseDef(c.n).reveal }; }
  return loseLeaf(c, { kind: 'wrong', line: p.wrong[who] ?? '' });
}
export const gold = (c: Case) => c.stage === 'won' && c.lost === 0;

// ------------------------------------------------------------------------------------------------- save
export interface Cur { n: number; stage: Exclude<Stage, 'won'>; found: string[]; made: string[]; t: number; revealed: string[]; leaves: number; lost: number }
export interface Save { v: number; done: number[]; gold: number[]; sound: boolean; cur: Cur | null }
export const freshSave = (): Save => ({ v: SAVE_VERSION, done: [], gold: [], sound: true, cur: null });
const nums = (a: unknown): number[] => Array.isArray(a) ? [...new Set(a.filter((n): n is number => Number.isInteger(n) && n >= 1 && n <= CASES.length))].sort((x, y) => x - y) : [];
const strs = (a: unknown): string[] => Array.isArray(a) ? a.filter((s): s is string => typeof s === 'string') : [];
export function parseSave(raw: string | null | undefined): Save {
  try {
    if (!raw) return freshSave();
    const o = JSON.parse(raw);
    if (!o || o.v !== SAVE_VERSION) return freshSave();
    const done = nums(o.done);
    return { v: SAVE_VERSION, done, gold: nums(o.gold).filter((n) => done.includes(n)), sound: o.sound !== false, cur: parseCur(o.cur, done) };
  } catch { return freshSave(); }
}
function parseCur(o: unknown, done: number[]): Cur | null {
  if (!o || typeof o !== 'object') return null;
  const c = o as Record<string, unknown>, n = Number(c.n);
  if (!Number.isInteger(n) || !CASES[n - 1] || !caseOpen({ done } as Save, n)) return null;
  const d = CASES[n - 1], stage = c.stage === 'hearing' || c.stage === 'culprit' ? c.stage : 'investigate';
  const okItems = new Set(d.hotspots.map((h) => h.item)), okMade = new Set(d.compares.map((k) => k.make.id));
  const t = Number.isInteger(c.t) ? Math.max(0, Math.min(d.testimonies.length - 1, c.t as number)) : 0;
  const leaves = Number.isInteger(c.leaves) ? Math.max(1, Math.min(LEAVES, c.leaves as number)) : LEAVES;
  const lost = Number.isInteger(c.lost) ? Math.max(0, c.lost as number) : 0;
  const found = strs(c.found).filter((s) => okItems.has(s));
  const cur: Cur = { n, stage, found, made: strs(c.made).filter((s) => okMade.has(s)), t, revealed: strs(c.revealed), leaves, lost };
  if (stage !== 'investigate' && found.length < d.hotspots.length) cur.stage = 'investigate';
  if (stage === 'culprit' && !d.culprit) cur.stage = 'hearing';
  return cur;
}
export const toCur = (c: Case): Cur | null => c.stage === 'won' ? null : { n: c.n, stage: c.stage, found: [...c.found], made: [...c.made], t: c.t, revealed: [...c.revealed], leaves: c.leaves, lost: c.lost };
export function resume(cur: Cur): Case {
  const c = startCase(cur.n);
  Object.assign(c, { stage: cur.stage, found: [...cur.found], made: [...cur.made], t: cur.t, revealed: [...cur.revealed], leaves: cur.leaves, lost: cur.lost });
  if (cur.stage === 'culprit') c.t = caseDef(cur.n).testimonies.length;
  return c;
}
export function finishCase(save: Save, c: Case): Save {
  if (c.stage !== 'won') return save;
  const done = [...new Set([...save.done, c.n])].sort((a, b) => a - b);
  const g = gold(c) ? [...new Set([...save.gold, c.n])].sort((a, b) => a - b) : save.gold;
  return { ...save, done, gold: g, cur: null };
}
/** case n opens once case n-1 is won */
export const caseOpen = (save: Pick<Save, 'done'>, n: number) => n === 1 || save.done.includes(n - 1);
