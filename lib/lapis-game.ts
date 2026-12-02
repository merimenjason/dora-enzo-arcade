// Lapis: the rules. Two sides peel one slab of kueh lapis, a sheet at a time. A sheet is every piece of one colour that
// touches side to side with nothing on top of it: the jelly is soft, so a sheet hangs over a step down. Deterministic, seeded, no DOM. A player (or a rival)
// only ever sees view(side): the tops, every cut side that faces open air, and what that side has been shown by a lift.

import { cloneGame, takeTurn } from './lapis-ai.js';

export type Colour = 0 | 1 | 2 | 3 | 4 | 5;
export const ROSE = 0, PANDAN = 1, YELLOW = 2, BLUE = 3, COCONUT = 4, RED = 5, UNKNOWN = -1;
export const COLOUR_NAMES = ['Rose', 'Pandan', 'Egg yellow', 'Pea-flower blue', 'Coconut', 'Red'];
export const SEED_BONUS = 3, SAVE_KEY = 'lapis-v1';
export type RivalId = 'myna' | 'hornbill' | 'civet' | 'otters' | 'colugo' | 'pangolin' | 'monitor' | 'tapir' | 'friend';
export interface Stage { id: number; rival: RivalId; name: string; title: string; turns?: boolean; bait?: boolean; w: number; h: number; layers: number; colours: Colour[]; blob: [number, number]; seeds: number; calm?: boolean; hat: boolean; lifts: number; picks: number; doubles: number; first: 0 | 1; start: [number, number]; habit: string; news: string; newsArt: string; hello: string; won: string; lost: string }
export type Ev =
  | { k: 'peel'; side: 0 | 1; cells: number[]; level: number; colour: Colour; under: number[]; pts: number; seeds: number; by: string }
  | { k: 'lift'; side: 0 | 1; cells: number[] } | { k: 'pin'; side: 0 | 1; cells: number[] } | { k: 'double'; side: 0 | 1 }
  | { k: 'eye'; cells: number[] } | { k: 'turn'; side: 0 | 1 } | { k: 'over'; winner: 0 | 1 } | { k: 'no'; why: string };
/** a toothpick goes through the pieces on top when it is set (at[j] is how high cells[j] then was): never through what is uncovered later. One per side. */
export interface Pin { cells: number[]; at: number[]; side: 0 | 1 }
export type Pins = [Pin | null, Pin | null];
export interface Sheet { cells: number[]; colour: Colour; level: number; pts: number; pinned: boolean; hatted: boolean }
/** everything one side can see. col[i][k] is UNKNOWN where the layer is hidden from it. */
export interface View { w: number; h: number; col: number[][]; seed: boolean[][]; height: number[]; hat: boolean; side: 0 | 1; turn: 0 | 1; score: [number, number]; left: number; pins: Pins; picks: [number, number]; doubles: [number, number]; lifts: [number, number]; peels: number; eye: number[]; last: number[]; count: number; hue: number; colours: Colour[]; dark: number }

export function rng(seed: number) { let a = (seed >>> 0) || 1; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const neighbours = (i: number, w: number, h: number): number[] => { const x = i % w, y = (i / w) | 0, r: number[] = []; if (x > 0) r.push(i - 1); if (x < w - 1) r.push(i + 1); if (y > 0) r.push(i - w); if (y < h - 1) r.push(i + w); return r; };

export interface Board { w: number; h: number; col: number[][]; seed: boolean[][]; hat: boolean; pins: Pins; turn: 0 | 1 }
export const pieceWorth = (c: number, seed: boolean) => (c === RED ? 2 : 1) + (seed ? SEED_BONUS : 0);
/** the sheet whose top includes cell i, or [] if the cell is bare */
export function sheetAt(b: Board, i: number): number[] {
  const t = b.col[i]; if (!t.length) return []; const c = t[t.length - 1], seen = new Set([i]), out = [i];
  for (let q = 0; q < out.length; q++) for (const n of neighbours(out[q], b.w, b.h)) if (!seen.has(n) && b.col[n].length && b.col[n][b.col[n].length - 1] === c) { seen.add(n); out.push(n); }
  return out.sort((x, y) => x - y);
}
/** what a side gets for a sheet. An unseen layer stuck under coconut counts as one. */
export function worth(b: Board, cells: number[]): number {
  let p = 0; for (const i of cells) { const s = b.col[i], k = s.length - 1; p += pieceWorth(s[k], b.seed[i][k]); if (s[k] === COCONUT && k > 0) p += pieceWorth(s[k - 1], b.seed[i][k - 1]); }
  return p;
}
/** does this side's toothpick hold any of these pieces? */
export const held = (b: Pick<Board, 'col' | 'pins'>, side: 0 | 1, cells: number[]): boolean => { const p = b.pins[side]; return !!p && p.cells.some((c, j) => cells.includes(c) && b.col[c].length === p.at[j]); };
export function sheets(b: Board): Sheet[] {
  const done = new Set<number>(), out: Sheet[] = []; let red = false;
  for (let i = 0; i < b.col.length; i++) { if (done.has(i) || !b.col[i].length) continue; const cells = sheetAt(b, i); let k = 0; for (const c of cells) { done.add(c); k = Math.max(k, b.col[c].length - 1); } const colour = b.col[i][b.col[i].length - 1] as Colour; if (colour === RED) red = true; out.push({ cells, colour, level: k, pts: worth(b, cells), pinned: held(b, b.turn ? 0 : 1, cells), hatted: false }); }
  if (b.hat && red) for (const s of out) s.hatted = s.colour !== RED;
  // a pin or a hat can never leave a side with nothing to peel
  if (!out.some((s) => !s.pinned && !s.hatted)) { if (out.some((s) => !s.hatted)) for (const s of out) s.pinned = false; else for (const s of out) s.pinned = false; }
  return out;
}
export const open = (b: Board) => sheets(b).filter((s) => !s.pinned && !s.hatted);
/** takes a sheet off, in place. Coconut brings the layer below with it. */
export function strip(b: Board, cells: number[]): { pts: number; under: number[]; seeds: number } {
  const pts = worth(b, cells), under: number[] = []; let seeds = 0;
  for (const i of cells) { const c = b.col[i].pop()!; if (b.seed[i].pop()) seeds++; if (c === COCONUT && b.col[i].length) { under.push(i); b.col[i].pop(); if (b.seed[i].pop()) seeds++; } }
  return { pts, under, seeds };
}
export const cloneBoard = (b: Board): Board => ({ w: b.w, h: b.h, col: b.col.map((c) => c.slice()), seed: b.seed.map((c) => c.slice()), hat: b.hat, pins: [...b.pins], turn: b.turn });

export const STAGES: Stage[] = [
  { id: 0, rival: 'myna', name: 'Mat Myna', title: 'the kopitiam table thief', w: 4, h: 4, layers: 4, colours: [0, 1, 2], blob: [3, 6], seeds: 0, hat: false, lifts: 0, picks: 0, doubles: 0, first: 0, start: [9, 0], habit: 'Always grabs the biggest sheet he can see.', news: 'Peel a sheet and eat it: one point a piece. Most points when the slab is gone wins.', newsArt: 'slab', hello: 'Biggest one mine, ah!', won: 'Wah, you left me only crumbs.', lost: 'Kaw! Biggest one always wins.' },
  { id: 1, rival: 'hornbill', bait: true, name: 'Auntie Enggang', title: 'the hornbill from the void deck', w: 5, h: 5, layers: 4, colours: [0, 1, 2], blob: [3, 7], seeds: 0, hat: false, lifts: 3, picks: 0, doubles: 0, first: 0, start: [0, 0], habit: 'Saves the yellow for last: takes the biggest sheet that is not yellow.', news: 'Enzo lifts. The middle of the slab is hidden. Three times a slab, Enzo can lift a sheet so you see what lies under it.', newsArt: 'lift', hello: 'Yellow one I keep for last, the best.', won: 'Aiyoh, you ate all my yellow!', lost: 'See? Patience, darling.' },
  { id: 2, rival: 'civet', bait: true, name: 'Musang', title: 'the civet on the roof', w: 5, h: 5, layers: 4, colours: [0, 1, 2, 3], blob: [3, 7], seeds: 5, hat: false, lifts: 3, picks: 0, doubles: 0, first: 0, start: [0, 3], habit: 'Peeks under the second-biggest sheet, then peels it on its next turn.', news: 'Pandan seeds. A piece with a seed is worth 3 more. Look for green beads in the cut sides.', newsArt: 'seed', hello: 'Just looking. For now.', won: 'You peeled what I peeked.', lost: 'I always look before I eat.' },
  { id: 3, rival: 'otters', name: 'The Bishan Otters', title: 'a smooth-coated otter family', w: 5, h: 5, layers: 4, colours: [0, 1, 2, 3, 4], blob: [3, 5], seeds: 0, hat: false, lifts: 3, picks: 0, doubles: 0, first: 1, start: [0, 6], habit: 'One colour each, in turn: rose, pandan, yellow, blue, coconut, skipping any not on top. Every third turn the pup joins in: two sheets.', news: 'Coconut milk is sticky. A white piece brings the piece under it along, and you score both.', newsArt: 'coco', hello: 'Share share! One colour each!', won: 'Papa, they finished it!', lost: 'Many paws, big lunch.' },
  { id: 4, rival: 'colugo', name: 'Kubung', title: 'the colugo from Bukit Timah', w: 5, h: 5, layers: 5, colours: [0, 1, 2, 3, 5], blob: [4, 8], seeds: 0, calm: true, hat: true, lifts: 3, picks: 0, doubles: 0, first: 0, start: [0, 12], habit: 'Glides into your gap: peels the biggest sheet in the hole you just made.', news: 'The red hat. While any red shows, only red can be peeled, and every red piece scores 2. Uncover a crumb of red and your rival must take it.', newsArt: 'hat', hello: 'You open the gap, I land in it.', won: 'A soft landing, at least.', lost: 'Glide, peel, glide.' },
  { id: 5, rival: 'pangolin', turns: true, name: 'Tenggiling', title: 'the pangolin of Mandai', w: 6, h: 5, layers: 5, colours: [0, 1, 2, 3, 4], blob: [4, 9], seeds: 4, hat: false, lifts: 3, picks: 0, doubles: 0, first: 1, start: [0, 0], habit: 'Shy and careful: never dares a sheet worth more than 14, and leaves you the smallest next sheet it can.', news: 'The plate turns. This slab is too big to see all round, so press Q to look at its far sides.', newsArt: 'turn', hello: 'I will leave you crumbs.', won: 'You uncurled me.', lost: 'Crumbs, as promised.' },
  { id: 6, rival: 'monitor', turns: true, name: 'Biawak', title: 'the monitor lizard of the canal', w: 6, h: 6, layers: 5, colours: [0, 1, 2, 3, 5], blob: [4, 9], seeds: 5, hat: false, lifts: 3, picks: 2, doubles: 0, first: 0, start: [6, 0], habit: 'Patient, and keeps its plans to itself: weighs its sheet against what it leaves you, and pins what you want most.', news: 'Two toothpicks each. Pin any sheet before you peel: your rival can’t peel it next turn.', newsArt: 'pick', hello: 'No hurry. I have all day.', won: 'Hm. I waited too long.', lost: 'Slow is fast.' },
  { id: 7, rival: 'tapir', turns: true, name: 'Bibik Tapir', title: 'the kueh maker herself', w: 7, h: 6, layers: 5, colours: [0, 1, 2, 3, 4, 5], blob: [4, 9], seeds: 6, hat: true, lifts: 4, picks: 2, doubles: 1, first: 1, start: [12, 0], habit: 'Weighs her sheet against what it leaves you. Pins what you want most, and doubles on a feast.', news: 'One double peel each. Use it to peel two sheets in one turn.', newsArt: 'double', hello: 'Come, come. Show Bibik how you peel.', won: 'Now you know how to eat kueh.', lost: 'Again tomorrow. I steam another.' },
];

/** builds the slab: every layer a patchwork of patches grown piece by piece, with nothing stacked on its own colour */
export function makeSlab(st: Pick<Stage, 'w' | 'h' | 'layers' | 'colours' | 'blob' | 'seeds' | 'hat' | 'calm'>, seed: number): { col: number[][]; seed: boolean[][] } {
  const r = rng(seed * 7919 + 13), n = st.w * st.h, col: number[][] = Array.from({ length: n }, () => []), sd: boolean[][] = Array.from({ length: n }, () => []);
  for (let k = 0; k < st.layers; k++) {
    const lay = Array<number>(n).fill(UNKNOWN);
    for (;;) {
      const free: number[] = []; for (let i = 0; i < n; i++) if (lay[i] < 0) free.push(i); if (!free.length) break;
      const start = free[(r() * free.length) | 0], size0 = st.blob[0] + ((r() * (st.blob[1] - st.blob[0] + 1)) | 0);
      const cs = st.calm && k === st.layers - 1 ? st.colours.filter((c) => c !== RED) : st.colours; let pool: number[] = cs.filter((c) => c !== (k ? col[start][k - 1] : -1) && !(c === COCONUT && k === 0) && !neighbours(start, st.w, st.h).some((m) => lay[m] === c));
      if (!pool.length) pool = cs.filter((c) => c !== (k ? col[start][k - 1] : -1) && !(c === COCONUT && k === 0));
      const c = pool[(r() * pool.length) | 0], patch = [start], size = st.hat && c === RED ? Math.min(3, size0 - 2) : size0; lay[start] = c;
      while (patch.length < size) { const edge: number[] = []; for (const p of patch) for (const m of neighbours(p, st.w, st.h)) if (lay[m] < 0 && !(k && col[m][k - 1] === c)) edge.push(m); if (!edge.length) break; const e = edge[(r() * edge.length) | 0]; lay[e] = c; patch.push(e); }
    }
    for (let i = 0; i < n; i++) { col[i].push(lay[i]); sd[i].push(false); }
  }
  for (let s = 0, guard = 0; s < st.seeds && guard++ < 500;) { const i = (r() * n) | 0, k = (r() * (st.layers - 1)) | 0; if (!sd[i][k] && col[i][k] !== RED) { sd[i][k] = true; s++; } }
  return { col, seed: sd };
}

/** a slab with a trap on top: its biggest sheet hides a bigger one under its middle, and some other sheet is far better. Looking first pays. */
export function baited(st: Stage, seed: number) {
  let best = makeSlab(st, seed), bs = -Infinity;
  for (let k = 0; k < 80; k++) {
    const m = k ? makeSlab(st, seed + k * 4099) : best, b: Board = { w: st.w, h: st.h, col: m.col, seed: m.seed, hat: st.hat, pins: [null, null], turn: 0 }, o = sheets(b).sort((a, z) => z.pts - a.pts); if (o.length < 3) continue;
    const net = (s: Sheet) => { const n = cloneBoard(b); strip(n, s.cells); const l = sheets(n).filter((x) => st.rival !== 'hornbill' || x.colour !== YELLOW); let t: Sheet | null = null; for (const x of l) if (!t || x.pts > t.pts) t = x; return { v: s.pts - (t?.pts ?? 0), t }; };
    const first = net(o[0]), dark = first.t ? first.t.cells.filter((i) => { const x = i % st.w, y = (i / st.w) | 0; return o[0].cells.includes(i) && x > 0 && y > 0 && x < st.w - 1 && y < st.h - 1; }).length : 0;
    const score = (dark >= 2 ? 0 : -20) + Math.min(6, -first.v) + Math.min(10, Math.max(...o.slice(1).map((s) => net(s).v)) - first.v); if (score > bs) { bs = score; best = m; } if (bs >= 12) break;
  }
  return best;
}

/** the most whoever is to move could take this turn, with the double peel where there is one */
export function feast(b: Board, two: boolean): number {
  let m = 0; for (const a of open(b)) { if (!two) { m = Math.max(m, a.pts); continue; } const n = cloneBoard(b); strip(n, a.cells); let x = 0; for (const s of open(n)) if (s.pts > x) x = s.pts; m = Math.max(m, a.pts + x); }
  return m;
}
export const FEAST = 36, GRAB = 10;
/** no side may open with more than FEAST points: yours, and the rival's first turn where it goes first */
function freak(g: LapisGame): boolean {
  // the first rival's slab is for someone who grabs the biggest sheet: that must not hand him a feast
  if (g.stage.rival === 'myna') { const o = open(g), m = Math.max(...o.map((s) => s.pts)); for (const s of o) if (s.pts === m) { const n = cloneBoard(g); strip(n, s.cells); if (feast(n, false) > GRAB) return true; } }
  const two = g.stage.doubles > 0; if (g.turn === 0 || g.friend) return feast(g, two) > FEAST;
  const c = cloneGame(g), was = c.score[1]; takeTurn(c); return c.score[1] - was > FEAST || (!c.over && feast(c, two) > FEAST);
}

export class LapisGame implements Board {
  w: number; h: number; col: number[][]; seed: boolean[][]; hat: boolean; pins: Pins = [null, null]; turn: 0 | 1;
  score: [number, number] = [0, 0]; lifts: [number, number]; picks: [number, number]; doubles: [number, number]; peels = 1; doubled = false; pinnedNow = false;
  known: [Set<number>, Set<number>] = [new Set(), new Set()]; eye: number[] = []; last: number[] = []; count = 0; hue = 0; out = 0; over = false; winner: 0 | 1 = 0; best: [number, number] = [0, 0]; peeled: [number, number] = [0, 0];
  constructor(public stage: Stage, public seedNo: number, public friend = false) {
    this.w = stage.w; this.h = stage.h; this.col = []; this.seed = []; this.hat = stage.hat; this.turn = stage.first; this.score = [...stage.start];
    this.lifts = [stage.lifts, friend ? stage.lifts : 0]; this.picks = [stage.picks, stage.picks]; this.doubles = [stage.doubles, stage.rival === 'otters' && !friend ? 99 : stage.doubles];
    // a slab whose first turn is a freak feast is thrown out and another one steamed
    for (let k = 0; k < 40; k++) { const s = stage.bait ? baited(stage, seedNo + k * 100003) : makeSlab(stage, seedNo + k * 100003); this.col = s.col; this.seed = s.seed; if (!freak(this)) break; }
  }
  private key(i: number, k: number) { return i * 16 + k; }
  /** can this side see layer k of cell i? the top, any cut side facing air, or shown by a lift */
  sees(side: 0 | 1, i: number, k: number): boolean {
    const s = this.col[i]; if (k >= s.length) return false; if (k === s.length - 1) return true; const x = i % this.w, y = (i / this.w) | 0;
    if (x === 0 || y === 0 || x === this.w - 1 || y === this.h - 1) return true;
    return neighbours(i, this.w, this.h).some((n) => this.col[n].length <= k) || this.known[side].has(this.key(i, k));
  }
  view(side: 0 | 1): View {
    // how many seeds are still out of sight: what the slab started with less what was eaten and what shows. Never read off the hidden pieces.
    let shows = 0; this.seed.forEach((s, i) => s.forEach((c, k) => { if (c && this.sees(side, i, k)) shows++; }));
    return { dark: Math.max(0, this.stage.seeds - this.out - shows), w: this.w, h: this.h, side, turn: this.turn, hat: this.hat, pins: [...this.pins], score: [...this.score], picks: [...this.picks], doubles: [...this.doubles], lifts: [...this.lifts], peels: this.peels, eye: this.eye.slice(), last: this.last.slice(), count: this.count, hue: this.hue, colours: this.stage.colours, left: this.col.reduce((a, c) => a + c.length, 0), height: this.col.map((c) => c.length),
      col: this.col.map((s, i) => s.map((c, k) => (this.sees(side, i, k) ? c : UNKNOWN))), seed: this.seed.map((s, i) => s.map((c, k) => c && this.sees(side, i, k))) };
  }
  sheets() { return sheets(this); }
  /** the toothpick that holds something back from whoever is to move, or else their own */
  get pin(): Pin | null { return this.pins[this.turn ? 0 : 1] ?? this.pins[this.turn]; }
  get left() { return this.col.reduce((a, c) => a + c.length, 0); }
  sheet(i: number): Sheet | null { return this.sheets().find((s) => s.cells.includes(i)) ?? null; }
  /** an unused double peel can be put back */
  undouble(): boolean { if (!this.doubled || this.peels !== 2) return false; this.doubled = false; this.peels = 1; this.doubles[this.turn]++; return true; }
  /** every point still on the slab, and whether anyone could still catch up */
  get points() { return this.col.reduce((a, s, i) => a + s.reduce((b, c, k) => b + pieceWorth(c, this.seed[i][k]), 0), 0); }
  get decided() { return !this.over && Math.abs(this.score[0] - this.score[1]) > this.points; }
  /** why a sheet can't be peeled, or '' */
  blocked(i: number): string { const s = this.sheet(i); if (!s) return 'Nothing left there'; if (s.pinned) return 'Pinned: your rival’s toothpick holds it for this turn'; if (s.hatted) return 'Red comes off first: peel the red showing before anything else'; return ''; }
  canLift(i: number): string { if (this.over) return 'The slab is gone'; if (!this.lifts[this.turn]) return 'No lifts left'; const s = this.sheet(i); if (!s) return 'Nothing left there'; if (!s.cells.some((c) => this.col[c].length > 1 && !this.sees(this.turn, c, this.col[c].length - 2))) return 'You can already see everything under that one'; return ''; }
  lift(i: number): Ev[] { const no = this.canLift(i); if (no) return [{ k: 'no', why: no }]; const s = this.sheet(i)!; for (const c of s.cells) if (this.col[c].length > 1) this.known[this.turn].add(this.key(c, this.col[c].length - 2)); this.lifts[this.turn]--; return [{ k: 'lift', side: this.turn, cells: s.cells }]; }
  /** a rival's own peek: only it learns anything, but everyone sees which sheet it looked under */
  peek(cells: number[]): Ev[] { for (const c of cells) if (this.col[c].length > 1) this.known[this.turn].add(this.key(c, this.col[c].length - 2)); this.eye = cells.slice(); return [{ k: 'eye', cells }]; }
  canPin(i: number): string { if (!this.picks[this.turn]) return this.stage.picks ? 'No toothpicks left' : 'No toothpicks in this match'; if (this.pinnedNow) return 'One toothpick a turn'; const s = this.sheet(i); if (!s) return 'Nothing left there'; if (held(this, this.turn ? 0 : 1, s.cells)) return 'Already pinned: pick another sheet'; if (this.col.filter((c) => c.length).length === s.cells.length) return 'That is the only sheet left'; return ''; }
  pinAt(i: number): Ev[] { const no = this.canPin(i); if (no) return [{ k: 'no', why: no }]; const s = this.sheet(i)!; this.picks[this.turn]--; this.pinnedNow = true; this.pins[this.turn] = { cells: s.cells.slice(), at: s.cells.map((c) => this.col[c].length), side: this.turn }; return [{ k: 'pin', side: this.turn, cells: s.cells }]; }
  canDouble(): string { if (!this.doubles[this.turn]) return this.stage.doubles ? 'Double peel already used' : 'No double peel in this match'; if (this.doubled) return 'Already on'; return ''; }
  double(): Ev[] { const no = this.canDouble(); if (no) return [{ k: 'no', why: no }]; this.doubles[this.turn]--; this.doubled = true; this.peels++; return [{ k: 'double', side: this.turn }]; }
  peel(i: number): Ev[] {
    if (this.over) return [{ k: 'no', why: 'The slab is gone' }]; const no = this.blocked(i); if (no) return [{ k: 'no', why: no }];
    const s = this.sheet(i)!, side = this.turn, r = strip(this, s.cells), out: Ev[] = [{ k: 'peel', side, cells: s.cells, level: s.level, colour: s.colour, under: r.under, pts: r.pts, seeds: r.seeds, by: side === 0 ? 'dora' : this.friend ? 'enzo' : this.stage.rival }];
    this.score[side] += r.pts; this.out += r.seeds; this.best[side] = Math.max(this.best[side], r.pts); this.peeled[side]++; this.last = s.cells; if (side === 1) { this.eye = []; this.hue = (s.colour + 1) % 5; } else if (this.eye.length && !this.eye.some((c) => this.col[c].length && !s.cells.includes(c))) this.eye = [];
    if (!this.left) { this.over = true; this.winner = this.score[0] === this.score[1] ? side : this.score[0] > this.score[1] ? 0 : 1; out.push({ k: 'over', winner: this.winner }); return out; }
    if (--this.peels <= 0) { this.turn = side ? 0 : 1; this.peels = 1; this.doubled = false; this.pinnedNow = false; this.pins[this.turn] = null; if (side === 1) this.count++; out.push({ k: 'turn', side: this.turn }); }
    return out;
  }
}

/** the things a slab can have besides peeling, each with its one-line card */
export const MECHANICS: { id: string; art: string; on: (s: Stage) => boolean; line: string }[] = [
  { id: 'lift', art: 'lift', on: (s) => s.lifts > 0, line: 'Enzo can lift a few sheets (E). Dots then show what is under them.' },
  { id: 'seed', art: 'seed', on: (s) => s.seeds > 0, line: 'A pandan seed adds 3 to its piece.' },
  { id: 'coco', art: 'coco', on: (s) => s.colours.includes(COCONUT), line: 'White coconut sticks: the piece under it comes off too, and scores.' },
  { id: 'hat', art: 'red', on: (s) => s.hat, line: 'Red pieces are worth 2. On a red-hat slab, red showing must come off first.' },
  { id: 'red', art: 'red', on: (s) => !s.hat && s.colours.includes(RED), line: 'Red pieces are worth 2.' },
  { id: 'turn', art: 'slab', on: (s) => !!s.turns, line: 'Turn plate (Q) shows the far sides of a big slab.' },
  { id: 'pick', art: 'pick', on: (s) => s.picks > 0, line: 'A toothpick pins a sheet, so your rival cannot peel it next turn (T).' },
  { id: 'double', art: 'double', on: (s) => s.doubles > 0, line: 'Peel twice (D) takes two sheets in one turn, once a slab.' },
];

/* ------------------------------------------------ the save ------------------------------------------------ */
export interface Save { v: 1; open: number; wins: boolean[]; margin: number[]; muted: boolean; help: boolean; seen: boolean; met: string[]; tips: string[]; daily: Record<string, { you: number; rival: number; won: boolean }>; games: number }
/** things said once: a tip after the first match, a pointer for the first lift, and that a decided slab finishes itself */
export const TIPS = ['little', 'lift', 'end'];
export const freshSave = (): Save => ({ v: 1, open: 1, wins: STAGES.map(() => false), margin: STAGES.map(() => 0), muted: false, help: true, seen: false, met: [], tips: [], daily: {}, games: 0 });
export function parseSave(t: string | null): Save {
  const s = freshSave(); if (!t) return s; let o: Partial<Save>; try { o = JSON.parse(t) as Partial<Save>; } catch { return s; }
  if (!o || o.v !== 1) return s; const int = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && Number.isInteger(v) ? Math.min(hi, Math.max(lo, v)) : d);
  if (Array.isArray(o.wins)) s.wins = STAGES.map((_, i) => o.wins![i] === true); if (Array.isArray(o.margin)) s.margin = STAGES.map((_, i) => int(o.margin![i], 0, 999, 0));
  s.open = int(o.open, 1, STAGES.length, 1); let reach = 1; while (reach < STAGES.length && s.wins[reach - 1]) reach++; s.open = Math.max(reach, Math.min(s.open, reach)); s.muted = o.muted === true; s.help = o.help !== false; s.seen = o.seen === true; if (Array.isArray(o.met)) s.met = MECHANICS.map((m) => m.id).filter((m) => o.met!.includes(m)); if (Array.isArray(o.tips)) s.tips = TIPS.filter((x) => o.tips!.includes(x)); s.games = int(o.games, 0, 1e6, 0);
  if (o.daily && typeof o.daily === 'object') for (const [d, v] of Object.entries(o.daily).slice(-60)) if (/^\d{8}$/.test(d) && v && typeof v === 'object') s.daily[d] = { you: int(v.you, 0, 9999, 0), rival: int(v.rival, 0, 9999, 0), won: v.won === true };
  return s;
}
export function record(s: Save, g: LapisGame): Save {
  if (!g.over || g.friend) return s; const n: Save = { ...s, wins: s.wins.slice(), margin: s.margin.slice(), daily: { ...s.daily }, games: s.games + 1 }, id = g.stage.id;
  if (id < STAGES.length && g.winner === 0) { n.wins[id] = true; n.margin[id] = Math.max(n.margin[id], g.score[0] - g.score[1]); n.open = Math.max(n.open, Math.min(STAGES.length, id + 2)); }
  return n;
}
/** the same slab and rival for everyone on one date (yyyymmdd) */
export function dailyStage(date: string): { stage: Stage; seed: number } { const d = Number(date) || 1, r = rng(d), st = STAGES[2 + ((r() * 5) | 0)]; return { stage: { ...st, id: 100 }, seed: 5000 + (d % 1000003) }; }
/** two people on one screen: no lifts (there are no secrets), and whoever goes second starts a few points up */
export function friendStage(size: number, first: 0 | 1 = 0): Stage { const base = STAGES[[0, 2, 7][size] ?? 0]; return { ...base, bait: false, id: 200, rival: 'friend', name: 'Enzo', title: 'across the table', hat: false, colours: base.colours.filter((c) => c !== RED), lifts: 0, seeds: size ? base.seeds : 0, first, start: first ? [size === 2 ? 8 : 3, 0] : [0, size === 2 ? 8 : 3], habit: 'Plays as your friend does.', news: '', hello: '', won: '', lost: '' }; }
