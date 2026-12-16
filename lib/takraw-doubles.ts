// Takraw · doubles: Dora and Enzo against a club's captain and one more, on the full court. No third teammate, so no
// perks, sub, pairs or double block. Quick doubles against any club already beaten, and the Doubles Cup: four rounds
// from those clubs, with one second chance. Everything here is pure: the rounds, the draw, the cup's life and its save.
// The engine (lib/takraw-game.ts) plays a match and books it with `bookCup`; app/takraw/doubles.tsx draws the cards.
import { ALL_CLUBS, type Club, type Mate } from './takraw-data.js';
import { TRAIT, draw, isScore, traits, type Division } from './takraw-open.js';

/** doubles opens with the Open, once the national cup's final is won */
export const DUO_OPENS = 'heron';
/** rounds in a cup, and how many matches may be lost before it is over: the first loss is played again, the second ends it */
export const CUP = { rounds: 4, lives: 2, coins: 60 };
/** how each round plays. `floor`: the least a rival plays at, whatever season it comes from (its own tricks stay);
 *  `cap`: the most, since two players have a whole court to cover (`spikeT` the fastest spike); `reach`: the extra time (s)
 *  their diggers have on our balls; `wide`: how near the lines they spike (as `SCOUT.wide`, the same for every kit); `scout` and `adapt` as in the Open's divisions; coins on top of 2 a point */
export interface Round extends Pick<Division, 'floor' | 'scout' | 'adapt' | 'win' | 'loss'> { name: string; cap: { spikeT: number; stuff: number; guess: number }; reach: number; wide: number }
export const ROUNDS: Round[] = [
  { name: 'Round one', floor: { dig: .94, srv: .955, guess: .63, stuff: .7, err: .03, spikeT: .52, aim: .84, spd: 4.9 }, cap: { spikeT: .5, stuff: .8, guess: .75 }, reach: .08, wide: .52, scout: .95, adapt: .3, win: 8, loss: 3 },
  { name: 'Round two', floor: { dig: .947, srv: .96, guess: .66, stuff: .72, err: .028, spikeT: .51, aim: .86, spd: 4.95 }, cap: { spikeT: .46, stuff: .85, guess: .8 }, reach: .09, wide: .52, scout: 1, adapt: .5, win: 10, loss: 3 },
  { name: 'Semi-final', floor: { dig: .95, srv: .965, guess: .7, stuff: .75, err: .025, spikeT: .5, aim: .88, spd: 5 }, cap: { spikeT: .42, stuff: .9, guess: .85 }, reach: .1, wide: .52, scout: 1.1, adapt: .7, win: 12, loss: 4 },
  { name: 'Final', floor: { dig: .97, srv: .975, guess: .8, stuff: .82, err: .015, spikeT: .45, aim: .94, spd: 5.3 }, cap: { spikeT: .38, stuff: .95, guess: .9 }, reach: .11, wide: .6, scout: 1.15, adapt: 1, win: 15, loss: 4 },
];
/** quick doubles is played at round two's strength, for a little less */
export const QUICK_ROUND = 1, QUICK_PAY = { win: 8, loss: 3 };

/** where the two of a side stand: one up, one back, a step apart so neither hides the other; side by side to receive a serve */
export const DUO_HOME: Record<string, [number, number]> = { dora: [3.6, 5.2], enzo: [2.5, 2.1], o1: [2.5, 8.2], o2: [3.6, 11.2] };
export const DUO_RECEIVE: Record<string, [number, number]> = { dora: [4.45, 3.3], enzo: [1.65, 3.1], o1: [1.65, 10.1], o2: [4.45, 10.3] };
/** nobody stands in for the third teammate: an id no perk answers to */
export const NOBODY: Mate = { id: '', name: '', kind: '', spr: 'enzo', img: '', hm: 1.25, perk: '', train: '' };
/** the way out of each style, where the one the Open's card gives needs two blockers or three players */
const DUO_TRAIT: Partial<typeof TRAIT> = {
  reads: ['Their blocker reads most spikes.', 'Set quick (tap ↓ as the ball reaches your setter) and he comes late.'],
  commit: ['Their blocker jumps early, into the lane you shape for.', TRAIT.commit[1].replace('they are', 'he is')],
  plain: ['No tricks: they are just good at everything.', 'Be in the COVER ring before they spike, and spike where they are not.'],
};
/** what we know of them, for two players: their style and its answer, never a move that needs a third */
export const duoScouting = (c: Club): [string, string] => { const t = traits(c.p).filter((x) => x !== 'power' && x !== 'twoHitters' && x !== 'plain')[0] ?? 'plain'; return DUO_TRAIT[t] ?? TRAIT[t]; };
/** a club as it plays doubles in a round */
export function duoClub(c: Club, round: number): Club {
  const { floor: f, cap } = ROUNDS[round], p = c.p, mid = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);
  return { ...c, sets: undefined, quick: undefined, twist: duoScouting(c).join(' '),
    p: { ...p, power: undefined, twoHitters: undefined, dig: Math.max(p.dig, f.dig), srv: Math.max(p.srv, f.srv), guess: mid(p.guess, f.guess, cap.guess), stuff: mid(p.stuff, f.stuff, cap.stuff), aim: Math.max(p.aim, f.aim), spd: Math.max(p.spd, f.spd), err: Math.min(p.err, f.err), spikeT: mid(p.spikeT, cap.spikeT, f.spikeT) } };
}
/** commentary that names a bench, a double block or a third player stays out of doubles */
export const duoFits = (line: string) => !/double block|two blockers|bench|substitut|wall of two|two up/i.test(line);

/* ---------- the cup ---------- */
export interface DuoRes { us: number; them: number }
/** a cup: its number, the four rivals in round order, and every match played, losses included */
export interface Cup { n: number; rivals: string[]; res: DuoRes[] }
/** `n` cups drawn, `won` cups won; `told`: the first card, and the cover ring explained in a match */
export interface DuoSave { n: number; won: number; told: { card: boolean; cover: boolean }; cur?: Cup }
export const freshDuo = (): DuoSave => ({ n: 0, won: 0, told: { card: false, cover: false } });
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const int = (v: unknown, lo: number, hi: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.floor(v))) : lo);
const wins = (c: Cup) => c.res.filter((r) => r.us > r.them).length;
/** the round being played (0 to 3; 4 once the cup is won) */
export const roundOf = wins;
export const lossesOf = (c: Cup) => c.res.length - wins(c);
export const cupState = (c: Cup): 'on' | 'won' | 'lost' => (wins(c) >= CUP.rounds ? 'won' : lossesOf(c) >= CUP.lives ? 'lost' : 'on');
export const cupRival = (c: Cup) => ALL_CLUBS.find((x) => x.id === c.rivals[Math.min(roundOf(c), CUP.rounds - 1)])!;
/** the matches of round `r`: the last one is its result */
export function playedIn(c: Cup, r: number): DuoRes[] { let at = 0; return c.res.filter((x) => { const mine = at === r; if (x.us > x.them) at++; return mine; }); }
export function startCup(d: DuoSave, beaten: Record<string, boolean>): Cup {
  const last = d.cur?.rivals ?? []; d.n++;
  return (d.cur = { n: d.n, rivals: draw(d.n, beaten, last, 'takraw-doubles'), res: [] });
}
/** books a cup match: the cup, and the trophy's coins when that was the final won */
export function bookCup(d: DuoSave, r: DuoRes): { cup: Cup; trophy: number } {
  const c = d.cur!; c.res.push(r); const won = cupState(c) === 'won'; if (won) d.won++;
  return { cup: c, trophy: won ? CUP.coins : 0 };
}
/** read field by field; a cup that does not add up is dropped and the count of trophies kept */
export function parseDuo(v: unknown): DuoSave | undefined {
  if (!isObj(v)) return undefined;
  const d = freshDuo(), told = isObj(v.told) ? v.told : {}; d.n = int(v.n, 0, 99999); d.won = int(v.won, 0, 99999); d.told = { card: told.card === true, cover: told.cover === true };
  const c = v.cur; if (!isObj(c) || !Array.isArray(c.rivals) || !Array.isArray(c.res)) return d;
  const rivals = c.rivals.filter((x): x is string => typeof x === 'string' && ALL_CLUBS.some((k) => k.id === x));
  if (rivals.length !== CUP.rounds || c.rivals.length !== CUP.rounds || new Set(rivals).size !== CUP.rounds) return d;
  const cup: Cup = { n: int(c.n, 1, 99999), rivals, res: [] };
  for (const r of c.res) { if (!isObj(r) || cupState(cup) !== 'on') return d; const us = int(r.us, 0, 99), them = int(r.them, 0, 99); if (!isScore(us, them)) return d; cup.res.push({ us, them }); }
  d.cur = cup; return d;
}
