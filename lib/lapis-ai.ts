// Lapis: the eight rivals and the test players. Every mind is handed a View (what its side can see) and nothing else.
import { COCONUT, RED, UNKNOWN, YELLOW, cloneBoard, held, neighbours, open, pieceWorth, rng, sheets, strip, type Board, type Ev, type LapisGame, type RivalId, type Sheet, type View } from './lapis-game.js';

export interface Turn { double: boolean; pin: number | null; cells: number[] }
const big = (a: Sheet, b: Sheet) => b.pts - a.pts || b.cells.length - a.cells.length || a.cells[0] - b.cells[0];
const boardOf = (v: View): Board => ({ w: v.w, h: v.h, col: v.col, seed: v.seed, hat: v.hat, pins: v.pins, turn: v.turn });
/** the biggest sheet by the number shown on it */
export const biggest = (v: View): Sheet => open(boardOf(v)).sort(big)[0];
/** fills the unseen layers in with a guess, the way a player imagines what might be there */
export function imagine(v: View, r: () => number): Board {
  const b = cloneBoard(boardOf(v)); for (let i = 0; i < b.col.length; i++) for (let k = 0; k < b.col[i].length; k++) if (b.col[i][k] === UNKNOWN) { const p = v.colours.filter((c) => c !== (k ? b.col[i][k - 1] : -1) && !(c === COCONUT && k === 0)), near = k < b.col[i].length && i > 0 ? b.col[i - 1][k] : -1; b.col[i][k] = near >= 0 && r() < 0.35 && (p as number[]).includes(near) ? near : p[(r() * p.length) | 0]; }
  return b;
}
/** what is certain (or could be) after a peel: unseen layers stay unseen and join nothing */
function after(b: Board, s: Sheet): Board { const n = cloneBoard(b); strip(n, s.cells); n.turn = b.turn ? 0 : 1; return n; }
const top = (b: Board) => { const o = open(b); let m = 0; for (const s of o) if (s.pts > m) m = s.pts; return m; };
/** an unseen layer is a piece of no colour: it must not join into one false sheet */
function blind(v: View): Board { const b = cloneBoard(boardOf(v)); let u = 100; for (const s of b.col) for (let k = 0; k < s.length; k++) if (s[k] === UNKNOWN) s[k] = u++; return b; }

/** where a rival's habit makes its next peel certain, the sheet it will take if nothing changes. Otherwise null. */
export function forecast(v: View, rival: RivalId): Sheet | null {
  const o = open(boardOf({ ...v, turn: 1 })).sort(big); if (!o.length) return null;
  switch (rival) {
    case 'myna': return o[0];
    case 'hornbill': return o.find((s) => s.colour !== YELLOW) ?? o[0];
    case 'civet': return (v.eye.length ? o.find((s) => s.cells.some((c) => v.eye.includes(c))) : undefined) ?? o[0];
    case 'otters': return otterPick(o, v.hue);
    default: return null;
  }
}
/** the first colour in their order, from where they left off, that is on top: its biggest sheet */
export const otterPick = (o: Sheet[], hue: number): Sheet => { for (let d = 0; d < 5; d++) { const s = o.find((x) => x.colour === (hue + d) % 5); if (s) return s; } return o[0]; };
export const otterFeast = (count: number) => count % 3 === 2;
/** the colugo lands in the gap your last peel left */
export const inGap = (v: View, s: Sheet) => s.cells.some((c) => v.last.includes(c));
function weigh(v: View, f: (s: Sheet, reply: number) => number): Sheet { const b = blind(v), all = open(b).sort(big); let best = all[0], bs = -Infinity; for (const s of all) { const x = f(s, top(after(b, s))); if (x > bs + 1e-9) { bs = x; best = s; } } return best; }
/** the sheet a rival's mind settles on from this view */
export function choose(v: View, rival: RivalId): Sheet {
  const f = forecast(v, rival); if (f) return f;
  if (rival === 'pangolin') return weigh(v, (s, x) => (s.pts > 14 ? -100 : 0) + s.pts * 0.01 - x);
  if (rival === 'colugo') { const o = open(boardOf(v)).sort(big); return o.find((s) => inGap(v, s)) ?? o[0]; }
  if (rival === 'monitor') return weigh(v, (s, x) => s.pts - x * 0.45);
  if (rival === 'tapir') return weigh(v, (s, x) => s.pts - x * 0.3);
  return biggest(v);
}
/** one rival's turn, from its own view */
export function rivalTurn(v: View, rival: RivalId): Turn {
  const o = open(boardOf(v)).sort(big);
  if (rival === 'otters') return { double: otterFeast(v.count) && v.peels === 1 && v.doubles[1] > 0, pin: null, cells: choose(v, rival).cells };
  if (rival === 'pangolin') { const s = choose(v, rival); return { double: false, pin: null, cells: s.cells }; }
  if (rival === 'monitor') { const s = choose(v, rival); return { double: false, pin: pinFor(v, s, 5), cells: s.cells }; }
  if (rival === 'tapir') { const dbl = v.doubles[1] > 0 && v.peels === 1 && o.length > 1 && o[0].pts + o[1].pts >= 14, p = dbl ? o[0] : choose(v, rival); return { double: dbl, pin: dbl ? null : pinFor(v, p, 5), cells: p.cells }; }
  return { double: false, pin: null, cells: choose(v, rival).cells };
}
/** the best thing that would lie open after s, if it is worth a toothpick */
function pinFor(v: View, s: Sheet, min: number): number | null {
  if (!v.picks[v.turn] || v.peels > 1) return null; const b = blind(v), rest = open({ ...b, pins: [null, null] }).filter((x) => !held(b, b.turn ? 0 : 1, x.cells)).filter((x) => !x.cells.some((c) => s.cells.includes(c))).sort(big); if (rest.length < 2 || rest[0].pts < min || rest[0].pts - rest[1].pts < 2) return null; return rest[0].cells[0];
}
/** looks ahead: this peel, the rival's answer, then on for a few more peels each way, over several guesses at the unseen layers */
export function plan(v: View, against: RivalId | 'greedy', r: () => number, guesses = 4, width = 10, depth = 5): Sheet {
  const o = open(boardOf(v)).sort(big).slice(0, width), sum = o.map(() => 0); if (o.length < 2) return o[0];
  for (let g = 0; g < guesses; g++) { const b = imagine(v, r); o.forEach((s, j) => {
    const n = cloneBoard(b); let val = strip(n, s.cells).pts, k = 1, count = v.count, hue = v.hue; n.turn = v.turn ? 0 : 1; n.pins = [null, null];
    for (let d = 1; d <= depth; d++) {
      const l = open(n); if (!l.length) break; k *= 0.92; const foe = d % 2 === 1; let reply = l.reduce((a, x) => (x.pts > a.pts ? x : a));
      if (foe && against !== 'greedy' && (d === 1 || KNOWN.includes(against))) reply = choose({ ...v, col: n.col, seed: n.seed, turn: 1, pins: [null, null], last: d === 1 ? s.cells : [], peels: 1, count, hue, eye: d === 1 ? eyeAfter(v, n, s) : [] }, against);
      val += (foe ? -k : k) * strip(n, reply.cells).pts; if (foe) hue = (reply.colour + 1) % 5;
      if (foe && against === 'otters' && otterFeast(count)) { const l2 = open(n); if (l2.length) val -= k * strip(n, choose({ ...v, col: n.col, seed: n.seed, turn: 1, pins: [null, null], peels: 1, count, hue }, against).cells).pts; }
      if (foe) count++; n.turn = n.turn ? 0 : 1;
    }
    sum[j] += val;
  }); }
  let best = 0; for (let j = 1; j < o.length; j++) if (sum[j] > sum[best] + 1e-9) best = j; return o[best];
}
/** the civet forgets its peek only when all of that sheet is peeled from under its nose */
const eyeAfter = (v: View, n: Board, s: Sheet) => (v.eye.some((i) => n.col[i].length && !s.cells.includes(i)) ? v.eye : []);
const KNOWN: (RivalId | 'greedy')[] = ['myna', 'hornbill', 'civet', 'otters'];
/** where a peeking rival looks next, after it has peeled */
export function nextPeek(v: View, rival: RivalId): number[] | null { if (rival !== 'civet') return null; const o = sheets({ ...boardOf(v), pins: [null, null] }).sort(big); if (!o.length) return null; return o[Math.min(1, o.length - 1)].cells; }
/** one decision of a rival: any double or pin, then one peel */
export function rivalStep(g: LapisGame): Ev[] {
  const out: Ev[] = [], t = rivalTurn(g.view(g.turn), g.stage.rival); if (t.double && !g.canDouble()) out.push(...g.double()); if (t.pin !== null && !g.canPin(t.pin)) out.push(...g.pinAt(t.pin)); const e = g.peel(t.cells[0]); return e[0].k === 'no' ? [...out, ...g.peel(biggest(g.view(g.turn)).cells[0])] : [...out, ...e];
}
/** runs a whole rival turn on the game, returning what happened */
export function takeTurn(g: LapisGame): Ev[] { const out: Ev[] = [], side = g.turn; let guard = 0; while (!g.over && g.turn === side && guard++ < 3) out.push(...rivalStep(g)); out.push(...settle(g)); return out; }
export type Kind = 'exact' | 'more' | 'left' | 'leftmore' | 'none';
/** what the rival then takes: reply to max points. exact: this and nothing else. more: somewhere between, `unseen` pieces decide.
 *  left / leftmore: no habit to go by, so the same for the biggest sheet it would find. `forced`: the reds that will then be all you can take, 0 where unseen pieces could join them.
 *  good: those reds are at least as big as anything else you could have had. tie: how many equal sheets it had to choose from, it takes the first. big: where no habit says what it takes, the sheet that reply is. */
export interface Tell { kind: Kind; reply: number; max: number; unseen: number; why: string; takes: Sheet[]; two: boolean; forced: number[]; good: boolean; big: number[]; tie: number }
interface Part { cells: number[]; c: number; lo: number; hi: number }
const COMBOS = 324;
/** the least and the most the rival's next turn can bring, over every slab that looks like this one from here. n has unseen
 *  layers as colours from 100 up. Only what the view holds is used: the colours in the game, that no colour lies on itself, the seeds not seen yet. */
function span(v: View, n: Board, rival: RivalId, last: number[], eye: number[]): { lo: number; hi: number; dark: number[]; red: boolean } {
  const foe: 0 | 1 = n.turn ? 0 : 1, N = n.col.length, tops = n.col.map((c) => (c.length ? c[c.length - 1] : -1)), depth = n.col.map((c) => c.length - 1), gap = last.filter((i) => tops[i] >= 0), eyes = eye.filter((i) => tops[i] >= 0), next = Array.from({ length: N }, (_, i) => neighbours(i, n.w, n.h)), twoPt = v.colours.includes(RED), feast = rival === 'otters' && otterFeast(v.count);
  const can = (i: number, k: number, above = v.col[i][k + 1]) => { const o = v.colours.filter((c) => c !== above && c !== n.col[i][k - 1] && !(c === COCONUT && k === 0)); return o.length ? o : v.colours; };
  const dark: number[] = [], opts: number[][] = []; for (let i = 0; i < N; i++) if (tops[i] > 5) { dark.push(i); opts.push(can(i, depth[i])); }
  const part = (t: number[], d: number[], from: number[], c: number): Part => { let lo = 0, hi = 0, u = 0; for (const i of from) { const k = d[i], p = c === RED ? 2 : 1; lo += p; hi += p; if (n.col[i][k] > 5) u++; else if (n.seed[i][k]) { lo += 3; hi += 3; } if (c === COCONUT && k > 0) { const q = n.col[i][k - 1]; if (q > 5) { u++; lo++; hi += twoPt ? 2 : 1; } else { const w = pieceWorth(q, n.seed[i][k - 1]); lo += w; hi += w; } } } return { cells: from, c, lo, hi: hi + 3 * Math.min(v.dark, u) }; };
  const parts = (t: number[], d: number[]): Part[] => { const seen = new Uint8Array(N), out: Part[] = []; for (let i = 0; i < N; i++) { if (seen[i] || t[i] < 0) continue; const c = t[i], q = [i]; seen[i] = 1; for (let k = 0; k < q.length; k++) for (const m of next[q[k]]) if (!seen[m] && t[m] === c) { seen[m] = 1; q.push(m); } out.push(part(t, d, q, c)); } return out; };
  /** all the unseen tops that could be c are c, and nothing else counts: no sheet of c can be bigger than the biggest here */
  const most = (c: number, has: (i: number) => boolean, keep: (cells: number[]) => boolean, d: number[]): number => { const seen = new Uint8Array(N); let m = 0; for (let i = 0; i < N; i++) { if (seen[i] || !has(i)) continue; const q = [i]; seen[i] = 1; for (let k = 0; k < q.length; k++) for (const x of next[q[k]]) if (!seen[x] && has(x)) { seen[x] = 1; q.push(x); } if (keep(q)) m = Math.max(m, part(tops, d, q, c).hi); } return m; };
  const top = (l: Part[], f: 'lo' | 'hi') => { let m = 0; for (const x of l) if (x[f] > m) m = x[f]; return m; }, touch = (l: Part[], q: number[]) => l.filter((x) => x.cells.some((i) => q.includes(i)));
  const pick = (all: Part[]): Part[] => { let o = all; if (n.hat && o.some((x) => x.c === RED)) o = o.filter((x) => x.c === RED); if (n.pins[foe]) { const f = o.filter((x) => !held(n, foe, x.cells)); if (f.length) o = f; } let f: Part[] = []; if (rival === 'hornbill') f = o.filter((x) => x.c !== YELLOW); else if (rival === 'civet') f = touch(o, eyes); else if (rival === 'colugo') f = touch(o, gap); return f.length ? f : o; };
  const order = (a: Part, b: Part) => b.lo - a.lo || b.cells.length - a.cells.length || Math.min(...a.cells) - Math.min(...b.cells);
  const rota = (all: Part[], hue: number): Part | null => { for (let k = 0; k < 5; k++) { const f = all.filter((x) => x.c === (hue + k) % 5); if (f.length) return f.sort(order)[0]; } return null; };
  /** one otter's peel where some tops are unseen: any colour before the first one surely on top could still turn up */
  const otter = (t: number[], d: number[], hue: number): { lo: number; hi: number } => {
    const all = parts(t, d), u: number[] = [], o: number[][] = []; for (let i = 0; i < N; i++) if (t[i] > 5) { u.push(i); o.push(can(i, d[i])); } if (!all.length) return { lo: 0, hi: 0 }; if (!u.length) { const p = rota(all, hue)!; return { lo: p.lo, hi: p.hi }; }
    let lo = Infinity, hi = 0; for (let k = 0; k < 5; k++) { const c = (hue + k) % 5, known = all.filter((x) => x.c === c), maybe = u.some((_, j) => o[j].includes(c)); if (!known.length && !maybe) continue; hi = Math.max(hi, most(c, (i) => t[i] === c || (t[i] > 5 && o[u.indexOf(i)].includes(c)), () => true, d)); lo = Math.min(lo, known.length ? top(known, 'lo') : c === COCONUT ? 2 : 1); if (known.length) break; }
    return { lo, hi };
  };
  const strip2 = (t: number[], d: number[], cells: number[], c: number): [number[], number[]] => { const T = t.slice(), D = d.slice(); for (const i of cells) { D[i] -= c === COCONUT && D[i] > 0 ? 2 : 1; T[i] = D[i] >= 0 ? n.col[i][D[i]] : -1; } return [T, D]; };
  const forOne = (t: number[]): { lo: number; hi: number } => { const all = parts(t, depth); if (rival !== 'otters') { const f = pick(all); return { lo: top(f, 'lo'), hi: top(f, 'hi') }; } const p = rota(all, v.hue); if (!p) return { lo: 0, hi: 0 }; if (!feast) return { lo: p.lo, hi: p.hi }; const [T, D] = strip2(t, depth, p.cells, p.c), x = otter(T, D, (p.c + 1) % 5); return { lo: p.lo + x.lo, hi: p.hi + x.hi }; };
  const red = opts.some((o) => o.includes(RED)), size = opts.reduce((a, o) => a * o.length, 1);
  if (size <= COMBOS) { let lo = Infinity, hi = 0; const t = tops.slice(), k = opts.map(() => 0); for (;;) { dark.forEach((i, j) => { t[i] = opts[j][k[j]]; }); const x = forOne(t); lo = Math.min(lo, x.lo); hi = Math.max(hi, x.hi); let j = 0; while (j < k.length && ++k[j] === opts[j].length) k[j++] = 0; if (j === k.length) break; } return { lo, hi, dark, red }; }
  // too many to try one by one: what is certain for the least, every unseen piece on the rival's side for the most
  const all = parts(tops, depth), known = all.filter((x) => x.c < 6), may = (c: number) => opts.some((o) => o.includes(c)), has = (c: number) => (i: number) => tops[i] === c || (tops[i] > 5 && opts[dark.indexOf(i)].includes(c));
  if (rival === 'otters') {
    const one = otter(tops, depth, v.hue); if (!feast) return { ...one, dark, red };
    let lo = Infinity; for (let k = 0; k < 5; k++) { const e = (v.hue + k) % 5, mine = known.filter((x) => x.c === e); if (!mine.length && !may(e)) continue; const a = mine.length ? top(mine, 'lo') : e === COCONUT ? 2 : 1; let b = 1; const nx = known.filter((x) => x.c === (e + 1) % 5); if (nx.length) b = top(nx, 'lo'); else if (n.col.reduce((p, c) => p + c.length, 0) <= mine.reduce((p, x) => p + x.cells.length * 2, 0) + dark.length * 2) b = 0; lo = Math.min(lo, a + b); if (mine.length) break; }
    let more = 0; const deep = (i: number, c: number) => { for (let k = depth[i]; k >= 0 && k >= depth[i] - 2; k--) if (n.col[i][k] === c || n.col[i][k] > 5) return true; return false; }; for (let c = 0; c < 5; c++) more = Math.max(more, most(c, (i) => deep(i, c), () => true, depth)); return { lo, hi: one.hi + more, dark, red };
  }
  const redNow = n.hat && known.some((x) => x.c === RED), colours = v.colours.filter((c) => !redNow || c === RED), pinned = !!n.pins[foe], joins = (x: Part) => x.cells.some((i) => next[i].some((m) => tops[m] > 5 && opts[dark.indexOf(m)].includes(x.c))), sure = known.filter((x) => (!redNow || x.c === RED) && !(pinned && (joins(x) || held(n, foe, x.cells))));
  const least = (c: number) => (c === RED ? 2 : c === COCONUT ? 2 : 1), inGap = touch(sure, gap), darkGap = (gap.length ? gap : []).some((i) => tops[i] > 5 && (!redNow || opts[dark.indexOf(i)].includes(RED))); let lo: number, keep: (q: number[]) => boolean = () => true;
  if (rival === 'hornbill') { const f = sure.filter((x) => x.c !== YELLOW); lo = f.length ? top(f, 'lo') : may(0) || may(1) || may(3) || may(4) || may(5) ? 1 : Math.max(1, top(sure, 'lo')); if (known.some((x) => x.c !== YELLOW)) { const i = colours.indexOf(YELLOW); if (i >= 0) colours.splice(i, 1); } }
  else if (rival === 'civet' && eyes.length) { const f = touch(sure, eyes); lo = f.length ? top(f, 'lo') : 1; keep = (q) => q.some((i) => eyes.includes(i)); }
  else if (rival === 'colugo' && gap.length) { lo = inGap.length ? top(inGap, 'lo') : darkGap ? (redNow ? 2 : 1) : Math.max(1, top(sure, 'lo')); if (!redNow) keep = (q) => q.some((i) => gap.includes(i)); }
  else lo = Math.max(1, top(sure, 'lo'));
  if (n.hat && !redNow && red) lo = Math.min(lo, least(RED));
  if (pinned && !sure.length) lo = 1;
  let hi = 0; for (const c of colours) hi = Math.max(hi, most(c, has(c), keep, depth)); return { lo, hi: Math.max(lo, hi), dark, red };
}
/** the whole of the rival's next turn on a board where what this side can't see stands as a piece of no colour */
function tellOf(v: View, n: Board, rival: RivalId, last: number[], eye: number[]): Tell {
  const none: Tell = { kind: 'none', reply: 0, max: 0, unseen: 0, why: '', takes: [], two: false, forced: [], good: false, big: [], tie: 0 }; if (!n.col.some((c) => c.length)) return none;
  const knows = rival === 'colugo' || KNOWN.includes(rival), { lo, hi, dark, red } = span(v, n, rival, last, eye), same = lo === hi, two = rival === 'otters' && otterFeast(v.count), stuck = (b: Board, cells: number[]) => cells.filter((i) => { const c = b.col[i], k = c.length - 1; return c[k] === COCONUT && k > 0 && c[k - 1] > 5; }).length;
  let unseen = dark.length, why = dark.length ? 'unseen' : ''; const takes: Sheet[] = [], forced: number[] = []; let good = false, tie = 0;
  if (!knows) { const u = open(n).reduce((a, x) => a + stuck(n, x.cells), 0); if (!why && u) why = 'unseen under coconut'; unseen += u; return { ...none, kind: same ? 'left' : 'leftmore', reply: lo, max: hi, unseen, why, big: same ? open(n).find((x) => x.colour < 6 && x.pts === lo)?.cells ?? [] : [] }; }
  const w: View = { ...v, col: n.col, seed: n.seed, pins: [null, null], turn: 1, peels: 1, last, eye }, redNow = n.hat && n.col.some((c) => c[c.length - 1] === RED);
  if (!dark.length || (redNow && !red)) {
    const one = choose(w, rival); takes.push(one); if (!(rival === 'civet' && eye.length)) tie = open({ ...n, turn: 1 }).filter((x) => x.pts === one.pts && x.cells.length === one.cells.length && (rival !== 'otters' || x.colour === one.colour) && (rival !== 'hornbill' || (x.colour === YELLOW) === (one.colour === YELLOW)) && (rival !== 'colugo' || x.cells.some((c) => last.includes(c)) === one.cells.some((c) => last.includes(c)))).length; const m = cloneBoard(n); m.turn = 1; m.pins = [null, null]; strip(m, one.cells);
    if (n.hat) { const dim = m.col.some((c) => c.length && c[c.length - 1] > 5); for (const x of sheets(m)) if (x.colour === RED) forced.push(dim ? 0 : x.pts); good = !dim && Math.max(0, ...forced) >= Math.max(0, ...sheets(m).filter((x) => x.colour !== RED).map((x) => x.pts)); }
    if (two && m.col.some((c) => c.length)) { const u = m.col.filter((c) => c.length && c[c.length - 1] > 5).length; if (!u) takes.push(otterPick(open(m).sort(big), (one.colour + 1) % 5)); else { unseen += u; why = 'unseen under their 1st'; } }
    if (!same && !why) { unseen = stuck(n, one.cells); why = 'unseen under coconut'; }
  }
  return { kind: same ? 'exact' : 'more', reply: lo, max: hi, unseen, why, takes, two, forced, good, big: [], tie };
}
/** what a peel gives, and what it hands the other side as far as this side can see */
/** what a sheet brings, as far as a side can see: a piece it can't see stuck under coconut is one point at least, or a red or a seed */
export function brings(v: View, cells: number[]): { lo: number; hi: number } {
  let lo = 0, hi = 0, u = 0; for (const i of cells) { const c = v.col[i], k = c.length - 1, p = pieceWorth(c[k], v.seed[i][k]); lo += p; hi += p; if (c[k] !== COCONUT || !k) continue; const q = c[k - 1]; if (q === UNKNOWN) { u++; lo++; hi += v.colours.includes(RED) && c[k - 2] !== RED ? 2 : 1; } else { const w = pieceWorth(q, v.seed[i][k - 1]); lo += w; hi += w; } }
  return { lo, hi: hi + 3 * Math.min(v.dark, u) };
}
export function preview(v: View, s: Sheet, rival: RivalId): Tell & { pts: number; most: number; hidden: number } {
  const b = blind(v), hidden = s.cells.filter((i) => { const c = v.col[i], k = c.length - 1 - (s.colour === COCONUT && c.length > 1 ? 2 : 1); return k >= 0 && c[k] === UNKNOWN; }).length, n = after(b, s);
  const own = brings(v, s.cells); return { pts: own.lo, most: own.hi, hidden, ...tellOf(v, n, rival, s.cells, eyeAfter(v, n, s)) };
}
/** what it would take if the board stayed as it is */
export const idleTell = (v: View, rival: RivalId): Tell => { const b = blind(v); b.turn = 1; return tellOf(v, b, rival, [], v.eye); };
export function cloneGame(g: LapisGame): LapisGame { const c = cloneBoard(g); return Object.assign(Object.create(Object.getPrototypeOf(g)), g, { col: c.col, seed: c.seed, pins: [...g.pins], score: [...g.score], lifts: [...g.lifts], picks: [...g.picks], doubles: [...g.doubles], known: [new Set(g.known[0]), new Set(g.known[1])], best: [...g.best], peeled: [...g.peeled] }) as LapisGame; }
/** what really happens if this sheet is peeled now: its points, the rival's answer, and how much of that answer was lying under it */
export function outcome(g: LapisGame, i: number): { pts: number; reply: number; uncovered: number; from: number[] } {
  const c = cloneGame(g), e = c.peel(i)[0]; if (e.k !== 'peel') return { pts: 0, reply: 0, uncovered: 0, from: [] }; let reply = 0, uncovered = 0, from: number[] = []; if (!c.over && c.turn === 1) for (const x of takeTurn(c)) if (x.k === 'peel') { reply += x.pts; const f = x.cells.filter((q) => e.cells.includes(q)); if (f.length && x.pts > uncovered) { uncovered = x.pts; from = f; } }
  return { pts: e.pts, reply, uncovered, from };
}
/** for the end card: the most a rival took from under a sheet peeled without looking, and the most a look saved */
export interface Story { uncovered: number; blind: boolean; saved: number; looked: number[][] }
export function noteLook(st: Story, cells: number[]) { st.looked.push(cells.slice()); }
export function notePeel(st: Story, g: LapisGame, i: number): { uncovered: number; saved: number } {
  const looked = st.looked; st.looked = []; if (g.turn !== 0 || g.peels !== 1 || g.friend || g.blocked(i)) return { uncovered: 0, saved: 0 };
  const s = g.sheet(i)!, v = g.view(0), real = outcome(g, i), under = (q: number) => v.col[q].length - (s.colour === COCONUT && v.col[q].length > 2 ? 3 : 2), dark = real.from.filter((q) => v.col[q][under(q)] === UNKNOWN).length, shown = real.from.filter((q) => g.known[0].has(q * 16 + under(q))).length, hid = preview(v, s, g.stage.rival).hidden > 0 && shown * 2 <= real.from.length; let saved = 0; // a piece mostly lifted was no accident
  if (!looked.some((l) => l.some((c) => s.cells.includes(c)))) for (const l of looked) { const c = l.find((q) => !g.blocked(q)); if (c === undefined) continue; const alt = outcome(g, c); saved = Math.max(saved, real.pts - real.reply - alt.pts + alt.reply); }
  const uncovered = hid && real.uncovered >= 6 ? real.uncovered : 0; // 'without looking' only when every piece that hurt was out of sight
  if (uncovered > st.uncovered) { st.uncovered = uncovered; st.blind = dark === real.from.length; } st.saved = Math.max(st.saved, saved); return { uncovered, saved };
}
/** the civet always has an eye on something while you think */
export function settle(g: LapisGame): Ev[] { if (g.over || g.friend || g.turn !== 0 || g.eye.length) return []; const p = nextPeek(g.view(1), g.stage.rival); if (!p) return []; g.turn = 1; const e = g.peek(p); g.turn = 0; return e; }

/* ---------------------------------------------- test players ---------------------------------------------- */
export type Mind = 'greedy' | 'casual' | 'planner' | 'random';
export function playerTurn(g: LapisGame, mind: Mind, r: () => number): Ev[] {
  const side = g.turn; let v = g.view(side); const o = open(boardOf(v)).sort(big);
  if (mind === 'random') return g.peel(o[(r() * o.length) | 0].cells[0]);
  if (mind === 'casual') return g.peel((r() < 0.15 ? o[(r() * Math.min(4, o.length)) | 0] : o[0]).cells[0]);
  if (mind === 'greedy') return g.peel(o[0].cells[0]);
  const out: Ev[] = [], foe: RivalId | 'greedy' = g.friend ? 'greedy' : g.stage.rival;
  if (!g.canDouble() && o.length > 1 && g.peels === 1 && (o[0].pts + o[1].pts >= 14 || v.left < v.w * v.h)) out.push(...g.double());
  let s = plan(v, g.peels > 1 ? 'greedy' : foe, r); if (g.peels > 1) s = o[0];
  if (g.lifts[side] && !g.canLift(s.cells[0])) { out.push(...g.lift(s.cells[0])); v = g.view(side); s = g.peels > 1 ? o[0] : plan(v, foe, r); }
  if (g.peels === 1) { const p = pinFor(v, s, 5); if (p !== null && !g.canPin(p)) out.push(...g.pinAt(p)); }
  return [...out, ...g.peel(s.cells[0])];
}
export function playGame(g: LapisGame, me: Mind, seed: number, other?: Mind): LapisGame { const r = rng(seed * 977 + 5); settle(g); let guard = 0; while (!g.over && guard++ < 600) { if (g.turn === 0 || other) playerTurn(g, g.turn === 0 ? me : other!, r); else takeTurn(g); settle(g); } return g; }
export const valueLeft = (g: LapisGame) => g.col.reduce((a, s, i) => a + s.reduce((b, c, k) => b + pieceWorth(c, g.seed[i][k]), 0), 0);
