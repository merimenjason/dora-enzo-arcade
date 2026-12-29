// Block 88: the composition. A pure function from a block (songOf in block-88-game.ts) and a bar number to the notes of
// that bar. The sound, the picture and the tests all read these same notes, so nobody ever moves off their own note.
//
// D major, 88 beats a minute, light swing, a 32-bar AABA form. The block grows in five steps a listener can't miss:
//   1 to 3 homes    one home plays and one answers, with bars of rest. No bass, no drums
//   4 to 6          the bass comes in underneath
//   7 to 9          the drums start; until now the wok, tiles and drums only tapped
//   10 to 12        two hummed inner parts hold the middle, and the sections begin to differ
//   13 and 14       the big tune: two singers take the theme in the second verse, and in the last eight bars every singer
//                   has it at once, each in their own octave
// From 10 homes on, the third eight bars are quiet: one duet, the bass and the hum. A home that isn't happy yet holds back,
// and Uncle Seng doesn't play at all. A duet is a new tune passed between two homes, and others make room for it. If nobody
// plays bass or drums, the building does: the pipes hum and the lift thumps. Last of all, resolve() moves any note that would
// sit a semitone (or its octave) from a held one, or crowd another down low.
import { type Paint, type Song, type Trait, type Who } from './block-88-game.js';

export type Kind =
  | 'rhodes' | 'bass' | 'slap' | 'erhu' | 'felt' | 'box' | 'whistle' | 'croon' | 'choir' | 'vibes' | 'lid' | 'cup' | 'pluck' // pitched
  | 'clang' | 'scrape' | 'sizzle' | 'needle' | 'clack' | 'wash' | 'slam' | 'dum' | 'pak' | 'na' | 'tin' | 'ge' | 'leaf' | 'snap' // struck
  | 'sag' | 'yelp' | 'cry' | 'sigh' | 'knock' | 'plonk'; // the jokes: only ever heard in a clash
export type Note = { who: Who | null; set?: string; kind: Kind; step: number; dur: number; midi: number; vel: number; cents?: number; from?: number; gag?: true };

export const BPM = 88, STEPS = 16, STEP_SEC = 60 / BPM / 4, BAR_SEC = STEP_SEC * STEPS, SWING = 0.16, FORM = 32, SHOW_BARS = 17;
const PITCHED = new Set<Kind>(['rhodes', 'bass', 'slap', 'erhu', 'felt', 'box', 'whistle', 'croon', 'choir', 'vibes', 'lid', 'cup', 'pluck']);
export const pitched = (n: Note) => PITCHED.has(n.kind);
/** seconds from the start of the bar, with the off sixteenths held back a little */
export const secOf = (step: number) => { const i = Math.floor(step), f = step - i; return (i + f + (i % 2 ? SWING * (1 - f) : 0)) * STEP_SEC; };

export type Chord = { name: string; root: number; voicing: number[]; safe: number[] };
const D = 2, E = 4, Fs = 6, G = 7, A = 9, B = 11, Cs = 1;
// Voicings hold common tones and move the rest by step. `safe` leaves out the note that rubs against the chord (the
// fourth on a major chord, D against a C sharp), so a tune drawn from it can never sour a bar.
const ch = (name: string, root: number, voicing: number[], safe: number[]): Chord => ({ name, root, voicing, safe });
const Gmaj = ch('Gmaj9', 43, [54, 59, 62, 69], [B, D, Fs, A, E]), A9 = ch('A9', 45, [55, 61, 64, 71], [A, Cs, E, B]), Fsm = ch('F#m7', 42, [57, 61, 64, 69], [Fs, A, Cs, E, B]),
  Bm = ch('Bm7', 47, [57, 62, 66, 69], [B, D, Fs, A, E]), Em = ch('Em9', 40, [55, 59, 62, 66], [E, B, D, Fs, A]), Asus = ch('A7sus4', 45, [55, 59, 62, 64], [A, B, D, E]),
  Dmaj = ch('Dmaj9', 38, [54, 57, 61, 64], [Fs, A, E, B, Cs]), D69 = ch('D6/9', 38, [54, 57, 59, 64], [D, Fs, A, B, E]),
  Bm11 = ch('Bm11', 47, [54, 57, 62, 64], [B, D, Fs, A, E]), FsmLow = ch('F#m7', 42, [52, 57, 61, 64], [Fs, A, Cs, E, B]), Glow = ch('Gmaj7', 43, [54, 59, 62, 66], [B, D, Fs, A, E]),
  DF = ch('D/F#', 42, [57, 62, 64, 66], [D, Fs, A, E, B]), Ghigh = ch('Gmaj9', 43, [57, 59, 62, 66], [B, D, Fs, A, E]), Asus2 = ch('A9sus4', 45, [59, 62, 64, 67], [A, B, D, E]),
  Dadd = ch('D6/9', 38, [57, 59, 64, 66], [D, Fs, A, B, E]), G6 = ch('G6/9', 43, [57, 59, 62, 64], [B, D, E, A]), Em7 = ch('Em7', 40, [55, 59, 62, 64], [E, B, D, A]), Amaj = ch('A6', 45, [57, 61, 64, 66], [A, Cs, E, B, Fs]);
export const CHORDS: Record<Paint, { a: Chord[]; b: Chord[] }> = {
  cream: { a: [Gmaj, A9, Fsm, Bm, Em, Asus, Dmaj, D69], b: [Bm11, FsmLow, Glow, DF, Em, Fsm, Ghigh, Asus2] },
  // mango: home to the tonic at once, plain bright chords
  mango: { a: [Dadd, G6, DF, G6, Bm, Em7, Asus2, Dadd], b: [Ghigh, Amaj, FsmLow, Bm11, Glow, DF, Em7, Asus] },
  // rain: starts and stays on the minor side, falling bass
  rain: { a: [Bm11, Glow, Dmaj, Amaj, Em, Glow, FsmLow, Bm11], b: [Em, Bm11, Glow, FsmLow, Em, DF, Glow, Asus] },
};
/** AABA: is this bar in the middle eight? */
export const isB = (bar: number) => Math.floor((((bar % FORM) + FORM) % FORM) / 8) === 2;
export const chordAt = (paint: Paint, bar: number) => CHORDS[paint][isB(bar) ? 'b' : 'a'][((bar % 8) + 8) % 8];

const hash = (a: number, b: number) => { let t = (Math.imul(a + 1, 0x9E3779B1) ^ Math.imul(b + 7, 0x85EBCA6B)) >>> 0; t = Math.imul(t ^ (t >>> 15), t | 1); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const mod = (a: number, n: number) => ((a % n) + n) % n;
/** the nearest pitch to `m` that is safe on this chord, inside the range; on a tie, the one below */
export const snap = (m: number, c: Chord, lo: number, hi: number) => { for (let d = 0; d < 13; d++) for (const q of [m - d, m + d]) if (q >= lo && q <= hi && c.safe.includes(mod(q, 12))) return q; return m; };
const ladder = (c: Chord, lo: number, hi: number) => { const r: number[] = []; for (let m = lo; m <= hi; m++) if (c.safe.includes(mod(m, 12))) r.push(m); return r; };

// ---- the tunes written out by hand, over the cream chords: [step, length, pitch]
type Line = [number, number, number][];
const ERHU_A: Line[] = [
  [[0, 6, 71], [6, 2, 69], [8, 8, 74]], [[0, 4, 73], [4, 2, 71], [6, 2, 69], [8, 7, 64]], [[0, 6, 66], [6, 2, 69], [8, 8, 73]], [[0, 11, 71], [12, 2, 69], [14, 2, 71]],
  [[0, 6, 74], [6, 2, 71], [8, 4, 69], [12, 4, 66]], [[0, 6, 64], [6, 2, 66], [8, 7, 69]], [[0, 11, 66], [12, 2, 64], [14, 2, 66]], [[0, 2, 64], [2, 10, 62]]];
const ERHU_B: Line[] = [
  [[0, 4, 74], [4, 4, 76], [8, 8, 78]], [[0, 6, 76], [6, 2, 73], [8, 7, 69]], [[0, 6, 71], [6, 2, 74], [8, 8, 76]], [[0, 6, 74], [6, 2, 71], [8, 7, 69]],
  [[0, 4, 71], [4, 2, 69], [6, 2, 71], [8, 8, 74]], [[0, 6, 73], [6, 2, 71], [8, 7, 69]], [[0, 4, 66], [4, 4, 69], [8, 8, 71]], [[0, 12, 69]]];
const GOH_A: Line[] = [
  [[4, 2, 59], [6, 2, 62], [8, 7, 64]], [[0, 6, 61], [6, 2, 59], [8, 6, 57]], [[4, 2, 57], [6, 2, 61], [8, 7, 64]], [[0, 10, 62]],
  [[4, 2, 59], [6, 2, 62], [8, 4, 64], [12, 3, 62]], [[0, 6, 62], [6, 2, 59], [8, 6, 57]], [[4, 2, 57], [6, 9, 61]], [[0, 8, 59], [8, 6, 57]]];
const GOH_B: Line[] = [
  [[0, 6, 62], [6, 2, 64], [8, 7, 66]], [[0, 6, 64], [6, 2, 61], [8, 6, 57]], [[4, 4, 59], [8, 7, 62]], [[0, 10, 57]],
  [[0, 4, 59], [4, 4, 62], [8, 7, 64]], [[0, 6, 61], [6, 2, 59], [8, 6, 57]], [[0, 8, 59], [8, 7, 62]], [[0, 12, 64]]];
const CHLOE_A: Line[] = [
  [[2, 2, 78], [4, 2, 81], [6, 4, 83], [12, 2, 81], [14, 2, 78]], [[0, 4, 76], [6, 2, 73], [8, 6, 76]], [[2, 2, 73], [4, 2, 76], [6, 4, 78], [12, 2, 76], [14, 2, 73]], [[0, 8, 74], [10, 2, 71], [12, 4, 74]],
  [[2, 2, 78], [4, 2, 81], [6, 4, 83], [12, 4, 86]], [[0, 4, 83], [4, 2, 81], [6, 6, 76]], [[0, 2, 78], [2, 2, 76], [4, 2, 73], [6, 6, 76]], [[0, 10, 74]]];
const CHLOE_B: Line[] = [
  [[0, 4, 78], [6, 2, 81], [8, 6, 86]], [[0, 4, 85], [6, 2, 81], [8, 6, 76]], [[0, 2, 74], [2, 2, 78], [4, 4, 83], [10, 4, 81]], [[0, 8, 78], [12, 2, 76], [14, 2, 78]],
  [[0, 4, 83], [6, 2, 81], [8, 6, 78]], [[0, 4, 81], [6, 2, 78], [8, 6, 76]], [[0, 2, 74], [2, 2, 78], [4, 2, 81], [6, 8, 83]], [[0, 4, 81], [6, 8, 76]]];
const BOX_A: Line[] = [
  [[0, 4, 90], [4, 2, 86], [8, 4, 93], [12, 2, 90]], [[0, 6, 88], [8, 6, 85]], [[0, 4, 88], [4, 2, 85], [8, 4, 90], [12, 2, 88]], [[0, 10, 86]],
  [[0, 4, 90], [4, 2, 86], [8, 4, 95], [12, 2, 93]], [[0, 6, 93], [8, 6, 88]], [[0, 4, 90], [4, 2, 88], [8, 6, 85]], [[0, 10, 86]]];
/** a written tune at this bar: over other chords the long and the on-beat notes move to the nearest safe one */
const tune = (a: Line[], b: Line[], bar: number, c: Chord, paint: Paint, lo: number, hi: number): Line => {
  const home = CHORDS.cream[isB(bar) ? 'b' : 'a'][mod(bar, 8)];
  return (isB(bar) ? b : a)[mod(bar, 8)].map(([s, d, m]) => [s, d, home === c ? m : d <= 2 && s % 8 ? m : snap(m, c, lo, hi)]);
};

// ---- tunes grown from a rhythm: each note is [step, length, move up or down the chord's safe notes from the one before]
type Motif = [number, number, number][];
const grow = (motifs: Motif[], song: Song, bar: number, lo: number, hi: number, start: number): Line => {
  let at = start, out: Line = [];
  for (let b = Math.floor(bar / 4) * 4; b <= bar; b++) {
    const c = chordAt(song.paint, b), l = ladder(c, lo, hi), m = motifs[mod(b, motifs.length)]; out = [];
    for (const [s, d, mv] of m) { let i = l.indexOf(snap(at, c, lo, hi)) + mv; if (i < 0) i = -i; if (i >= l.length) i = 2 * l.length - 2 - i; at = l[Math.max(0, Math.min(l.length - 1, i))]; out.push([s, d, at]); }
  }
  return out;
};
/** each home's own voice when it is half of a duet. The ones that only knock and rattle find something to sing on */
export const VOICE: Record<Who, { kind: Kind; lo: number; hi: number; vel: number }> = {
  records: { kind: 'vibes', lo: 64, hi: 76, vel: .56 }, wok: { kind: 'lid', lo: 74, hi: 86, vel: .42 }, piano: { kind: 'felt', lo: 71, hi: 86, vel: .5 }, bass: { kind: 'slap', lo: 50, hi: 62, vel: .56 }, erhu: { kind: 'erhu', lo: 62, hi: 78, vel: .68 },
  sewing: { kind: 'vibes', lo: 69, hi: 81, vel: .5 }, kettle: { kind: 'whistle', lo: 76, hi: 86, vel: .5 }, baby: { kind: 'box', lo: 85, hi: 97, vel: .5 }, kompang: { kind: 'na', lo: 59, hi: 69, vel: .56 }, tabla: { kind: 'na', lo: 62, hi: 74, vel: .56 },
  shower: { kind: 'croon', lo: 57, hi: 67, vel: .72 }, mahjong: { kind: 'cup', lo: 81, hi: 93, vel: .44 }, teh: { kind: 'cup', lo: 83, hi: 95, vel: .44 }, birds: { kind: 'whistle', lo: 81, hi: 90, vel: .46 }, uke: { kind: 'pluck', lo: 62, hi: 76, vel: .56 }, rope: { kind: 'pluck', lo: 66, hi: 78, vel: .5 },
};
const CALLS: Motif[] = [[[0, 2, 0], [2, 2, 1], [4, 6, 1]], [[0, 3, 0], [3, 3, 2], [6, 6, -1]], [[2, 2, 0], [4, 2, 1], [6, 2, 1], [8, 5, -1]], [[0, 6, 1], [6, 2, -1], [8, 5, -1]], [[4, 2, 0], [6, 2, 2], [8, 6, -1]], [[0, 2, 0], [4, 2, 1], [8, 2, 1], [12, 3, 1]]];
const ANSWERS: Motif[] = [[[0, 2, 0], [2, 2, -1], [4, 8, -1]], [[2, 2, 0], [4, 3, -1], [8, 6, 1]], [[0, 4, 1], [6, 2, -1], [8, 6, -1]], [[0, 2, 0], [2, 2, 1], [4, 2, -1], [6, 7, -1]], [[4, 3, 1], [8, 3, -1], [12, 3, -1]], [[0, 3, 0], [3, 3, -1], [6, 8, 2]]];
const TUNING: Who[] = ['erhu', 'piano', 'shower', 'baby', 'kettle', 'birds'], BEATERS: Who[] = ['kompang', 'tabla', 'rope', 'wok', 'sewing', 'mahjong', 'teh'];
export const TUNES = TUNING;
/** which eight bars of the form: 0 first verse, 1 second verse, 2 the quiet middle, 3 the big one */
export const section = (bar: number) => Math.floor(mod(bar, FORM) / 8);
const steady = (song: Song, w: Who) => (song.homes.find(h => h.who === w)?.glad ?? 0) > 0;
/** homes on either side of a quarrel, who play it out instead of their own part */
export const clashing = (song: Song) => new Set(song.rows.flatMap(r => [r.mad, r.by]));
/** the homes that could play now: lights on, not quarrelling, and Uncle Seng only once he has picked it up again */
const able = (song: Song) => { const bad = clashing(song); return song.homes.filter(h => h.lit && !bad.has(h.who) && (h.who !== 'erhu' || h.glad > 0)).map(h => h.who); };
export type Cast = { lead: Who | null; back: Who[]; duets: Song['sets']; bass: boolean; beat: boolean; hum: boolean; big: boolean; quiet: boolean };
/** who plays in this bar, and what the band underneath is doing */
export const castAt = (song: Song, bar: number): Cast => {
  const l = able(song), p = Math.floor(bar / 4), s = section(bar), full = song.full, focus = song.focus && l.includes(song.focus) ? song.focus : null, turn = <T>(q: T[], n: number, k = p) => q.length <= n ? q : Array.from({ length: n }, (_, i) => q[mod(k * n + i, q.length)]);
  const hot = song.focus ? song.sets.filter(q => q.key.split('+').includes(song.focus!)).slice(0, 1) : [], rest = song.sets.filter(q => !hot.includes(q)), quiet = full >= 3 && s === 2, big = full === 4 && s === 3;
  // small blocks give a duet every other phrase to itself; bigger ones carry two at once, but only one under the big tune
  const duets = [...hot, ...(full < 2 ? hot.length || p % 2 === 0 ? [] : turn(rest, 1, p >> 1) : turn(rest, Math.max(0, (big || quiet || full === 2 ? 1 : 2) - hot.length)))], busy = new Set(duets.flatMap(q => q.key.split('+') as Who[]));
  const tunes = l.filter(w => TUNING.includes(w) && !busy.has(w)), lead = focus && !hot.length ? focus : full === 0 ? duets.length ? null : l[mod(p, l.length || 1)] ?? null : full === 1 && duets.length || quiet ? null : tunes.length ? tunes[mod(p, tunes.length)] : null;
  const others = l.filter(w => w !== lead && w !== 'bass'), beat = others.filter(w => BEATERS.includes(w)), soft = others.filter(w => !BEATERS.includes(w) && !busy.has(w));
  const back = full === 0 ? duets.length ? [] : turn(others, 1, p + 1) : full === 1 ? turn([...soft, ...beat], 1) : quiet ? soft.filter(w => w === 'records' || w === 'uke').slice(0, 1) : [...turn(beat, big ? 4 : full === 4 ? 3 : 2), ...soft.filter(w => w === 'records' || w === 'uke'), ...turn(soft.filter(w => TUNING.includes(w)), full >= 3 ? 1 : 0)];
  return { lead, back: back.filter((w, i) => back.indexOf(w) === i), duets, bass: full >= 1, beat: full >= 2 && !quiet, hum: full >= 3, big, quiet };
};
export const leadAt = (song: Song, bar: number) => castAt(song, bar).lead;

// ---- one household's bar
type Mode = 'touch' | 'play' | 'lead';
const part = (song: Song, who: Who, bar: number, mode: Mode): Note[] => {
  const c = chordAt(song.paint, bar), b4 = mod(bar, 4), out: Note[] = [], lead = mode === 'lead', touch = mode === 'touch', h = (i: number) => hash(bar * 31 + i, who.length * 17 + who.charCodeAt(0));
  const add = (kind: Kind, step: number, dur: number, midi: number, vel: number, more?: Partial<Note>) => out.push({ who, kind, step, dur, midi, vel, ...more });
  const line = (kind: Kind, l: Line, vel: number) => { let from: number | undefined; for (const [s, d, m] of l) { add(kind, s, d, m, vel * (s % 8 === 0 ? 1 : .86), from === undefined ? undefined : { from }); from = m; } };
  switch (who) {
    case 'records': {
      const v = c.voicing, late = b4 === 1 || b4 === 3;
      if (touch) { if (b4 % 2 === 0) v.slice(1).forEach((m, i) => add('rhodes', i * 1.5, 12, m, .5 - i * .05)); else if (b4 === 1) add('rhodes', 8, 7, v[3], .34); break; }
      v.forEach((m, i) => add('rhodes', i * .06, late ? 6 : 9, m, (.62 - i * .04) * (lead ? 1.1 : 1)));
      if (late) v.slice(1).forEach((m, i) => add('rhodes', 10 + i * .05, 5, m, .42)); else if (lead || h(1) > .55) v.slice(2).forEach((m, i) => add('rhodes', 11 + i * .05, 4, m, .36));
      if (lead) { const l = ladder(c, 69, 83); [4, 6, 7].forEach((s, i) => add('rhodes', s, 3, l[mod(b4 + i, l.length)], .4)); }
      break;
    }
    case 'bass': {
      const r = c.root; if (touch) { const u = snap(r + 12, c, 50, 60); if (b4 !== 3) { add('bass', 0, 7, u, .5); if (b4 % 2 === 0) add('bass', 10, 5, snap(u + 5, c, 52, 62), .4); } break; }
      const fifth = r + 7 <= 52 ? r + 7 : r - 5, next = chordAt(song.paint, bar + 1).root, app = Math.abs(next - r) <= 2 ? r : next + (next > r ? -2 : 2), scale = [2, 4, 6, 7, 9, 11, 1];
      if (song.full === 1) { add('bass', 0, 9, r, .72); if (b4 % 2) add('bass', 10, 5, fifth, .5); break; }
      add('bass', 0, 5, r, .8); add('bass', 6, 3, b4 === 3 ? fifth : r, .56); add('bass', 10, b4 % 2 ? 3 : 5, fifth, .6);
      if (b4 % 2 || lead) add('bass', 14, 2, scale.includes(mod(app, 12)) ? app : app + 1, .5);
      if (lead) { add('bass', 4, 1, r + 12, .4); add('bass', 12, 2, r + 12 <= 57 ? r + 12 : r, .46); }
      break;
    }
    case 'erhu':
      if (lead) line('erhu', tune(ERHU_A, ERHU_B, bar, c, song.paint, 62, 79), .8);
      else if (b4 >= 2) add('erhu', b4 === 2 ? 4 : 0, b4 === 2 ? 11 : 13, snap(b4 === 2 ? 69 : 66, c, 64, 72), .4);
      break;
    case 'piano': {
      const lv = Math.min(3, song.homes.find(q => q.who === 'piano')?.glad ?? 0), up = ladder(c, 74, 86);
      if (lv === 0) { // the scale, up one bar and down the next; she always waits before the last note, and it is never the right one
        const run = b4 % 2 ? [81, 79, 78, 76] : [74, 76, 78, 79, 81];
        if (!touch) run.forEach((m, i) => { const last = i === run.length - 1; add('felt', i * 3 + (last ? 1.5 : 0), last ? 2.5 : 2.6, last ? snap(m, c, 72, 83) : m, .5 - i * .02); });
        else if (b4 < 2) run.slice(0, 3).forEach((m, i) => add('felt', 8 + i * 2, 1.8, i === 2 ? snap(m, c, 72, 83) : m, .4));
      } else if (!lead) { if (b4 !== 3) [2, 7, 13].slice(0, 1 + lv).forEach((s, i) => add('felt', s, 2, up[mod(b4 + i * 2, up.length)], .36)); }
      else if (lv === 1) [0, 2, 4, 6, 8, 10, 12].forEach((s, i) => add('felt', s, 2, up[[0, 1, 2, 3, 4, 3, 1][i] % up.length], .5 - (i % 2) * .08));
      else if (lv === 2) [0, 1, 2, 4, 6, 7, 8, 10, 12, 14].forEach((s, i) => { const l = ladder(c, 74, 88); add('felt', s, 2, l[[0, 1, 2, 4, 3, 5, 4, 2, 3, 1][i] % l.length], .54 - (s % 4 ? .1 : 0)); });
      else line('felt', tune(CHLOE_A, CHLOE_B, bar, c, song.paint, 71, 88), .62);
      break;
    }
    case 'baby': { const l = tune(BOX_A, BOX_A, bar, c, song.paint, 85, 98).map(([s, d, m]): [number, number, number] => [s, d, snap(m, c, 85, 98)]); line('box', lead ? l : l.slice(0, touch ? 2 : 1), lead ? .55 : .38); break; }
    case 'kettle':
      if (lead && !touch) line('whistle', grow([[[0, 10, 0], [12, 4, 1]], [[0, 13, 1]], [[0, 6, 0], [6, 9, -1]], [[0, 12, -1]]], song, bar, 78, 86, 81), .5);
      else if (b4 === 3) add('whistle', 2, 12, snap(81, c, 78, 83), .34); else if (b4 === 1) add('whistle', 12, 3, snap(78, c, 76, 81), .2);
      break;
    case 'birds': // short calls with a slide in them, and a long one to finish
      if (lead) grow([[[0, 1, 0], [2, 1, 1], [3, 1, 1], [6, 5, -1]], [[4, 1, 1], [5, 1, -1], [8, 6, 1]], [[0, 1, 0], [1, 1, 1], [2, 1, -1], [3, 1, 1], [8, 5, 1]], [[2, 2, -1], [6, 8, -1]]], song, bar, 81, 91, 86).forEach(([s, d, m]) => add('whistle', s, d, m, .5, { from: m - 3 }));
      else if (b4 % 2 === (touch ? 0 : 1)) { const m = snap(86, c, 82, 90); add('whistle', 6, 1, m, .34, { from: m - 3 }); add('whistle', 8, 1, m, .4, { from: m - 3 }); if (!touch) add('whistle', 9, 2, snap(m + 3, c, 82, 92), .34, { from: m }); }
      break;
    case 'uke': {
      const v = c.voicing.map(m => m < 60 ? m + 12 : m).sort((a, b) => a - b);
      if (touch) { if (b4 % 2 === 0) v.slice(0, 3).forEach((m, i) => add('pluck', i * 2, 4, m, .42)); break; }
      for (const s of lead ? [0, 3, 6, 8, 11, 14] : [2, 6, 11]) v.forEach((m, i) => add('pluck', s + (s % 4 === 3 ? 3 - i : i) * .12, 3, m, (s % 8 ? .3 : .4) * (lead ? 1.1 : 1))); break;
    }
    case 'shower':
      if (lead && !touch) line('croon', tune(GOH_A, GOH_B, bar, c, song.paint, 57, 66), .8); else if (b4 === 1) add('croon', 4, 9, snap(61, c, 57, 64), .44); else if (b4 === 3) { add('croon', 6, 2, snap(59, c, 57, 64), .44); add('croon', 8, 6, snap(62, c, 57, 64), .48); }
      break;
    case 'wok':
      if (touch) { add('scrape', b4 % 2 ? 4 : 12, 1, 0, .34); if (b4 === 3) add('clang', 8, 2, 74, .28); break; }
      add('clang', 4, 2, 74, .5); add('clang', 12, 2, 74, .58); add('scrape', 15, 1, 0, .3); if (b4 % 2) { add('sizzle', 4, 8, 0, .5); add('scrape', 7, 1, 0, .3); } else add('sizzle', 12, 4, 0, .36);
      if (lead) { add('scrape', 2, 1, 0, .34); add('scrape', 10, 1, 0, .34); add('clang', 14, 1, 81, .4); add('clang', 7, 1, 81, .34); }
      break;
    case 'sewing': for (const s of touch ? b4 % 2 ? [] : [8, 9, 10, 11, 12] : b4 === 3 || lead ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14] : [0, 2, 3, 4, 6, 8, 10, 11, 12, 14]) add('needle', s, 1, 0, (s % 4 === 0 ? .5 : s % 2 ? .24 : .34) * (.9 + h(s) * .2) * (touch ? .7 : 1)); break;
    case 'mahjong':
      if (touch) { if (b4 % 2) { add('clack', 10, 1, 2, .32); add('clack', 13, 1, 0, .28); } break; }
      add('clack', 3, 1, 0, .4); if (h(2) > .3) add('clack', 11, 1, 0, .34); if (b4 % 2 || lead) { add('clack', 9, 1, 1, .3); add('clack', 10, 1, 2, .42); add('clack', 13, 1, 0, .3); }
      if (b4 === 3) { add('wash', 6, 8, 0, .4); add('slam', 14, 2, 0, .5); } else if (lead && b4 === 1) add('slam', 14, 2, 0, .44);
      break;
    case 'kompang':
      if (touch) { if (b4 % 2 === 0) { add('pak', 10, 1, 0, .26); add('pak', 12, 1, 0, .22); } break; }
      add('dum', 0, 3, 45, .7); add('dum', 10, 3, 45, .6); add('pak', 6, 1, 0, .38); add('pak', 14, 1, 0, .34); if (h(3) > .5) add('dum', 7, 2, 45, .3);
      if (lead) { add('pak', 3, 1, 0, .4); add('pak', 4, 1, 0, .5); add('pak', 12, 1, 0, .5); add('pak', 13, 1, 0, .3); }
      break;
    case 'tabla': {
      const d = 62; if (touch) { if (b4 % 2 === 0) { add('na', 6, 2, d, .3); add('tin', 9, 1, d, .24); } break; }
      add('ge', 0, 3, 0, .56); add('na', 2, 2, d, .34); add('tin', 5, 1, d, .3); add('na', 6, 2, d, .4); add('ge', 9, 2, 1, .4); add('na', 12, 2, d, .3);
      if (b4 === 3 || lead) { add('tin', 8, 1, d, .3); add('tin', 10, 1, d, .32); add('na', 11, 1, d, .36); add('tin', 13, 1, d, .3); add('na', 14, 1, d, .42); add('ge', 14.5, 1, 1, .4); }
      break;
    }
    case 'teh': // a long pour, then the glass
      if (touch) { if (b4 % 2) { add('sizzle', 4, 6, 0, .2); add('cup', 12, 2, snap(86, c, 82, 92), .3); } break; }
      add('sizzle', b4 % 2 ? 0 : 8, 6, 0, .34); add('cup', b4 % 2 ? 6 : 14, 2, snap(86, c, 82, 92), .42); add('snap', 4, 1, 0, .3); add('snap', 12, 1, 0, .34); if (lead) { add('cup', 3, 1, snap(83, c, 80, 90), .36); add('cup', 10, 1, snap(88, c, 82, 94), .36); } break;
    case 'rope': // the rope on the beat, the shoes just after
      if (touch) { if (b4 % 2 === 0) for (const s of [0, 4, 8]) add('snap', s, 1, 0, .26); break; }
      for (const s of [0, 4, 8, 12]) { add('scrape', s, 1, 0, .3); add('snap', s + 1, 1, 0, .36); } if (b4 === 3 || lead) for (const s of [2, 6, 10, 14]) add('scrape', s, 1, 0, .22); break;
  }
  return out;
};

/** the tune two neighbours make between them: one asks for a bar, the other answers. No two pairs have the same one */
const duet = (song: Song, key: string, level: number, bar: number): Note[] => {
  const [a, b] = key.split('+') as [Who, Who], c = chordAt(song.paint, bar), out: Note[] = [], n = [...key].reduce((q, x) => (q * 31 + x.charCodeAt(0)) >>> 0, 7), i = n % CALLS.length, j = Math.floor(n / 7) % ANSWERS.length, rest: Motif = [];
  const say = (who: Who, motifs: Motif[], vel: number) => { const v = VOICE[who]; let from: number | undefined; for (const [s, d, m] of grow(motifs, song, bar, v.lo, v.hi, Math.round(v.lo + (v.hi - v.lo) * (.35 + (n % 5) * .07)))) { out.push({ who, set: key, kind: v.kind, step: s, dur: d, midi: m, vel: v.vel * vel * (s % 4 ? .88 : 1), from }); from = m; } };
  say(a, [CALLS[i], rest, CALLS[(i + 1 + n % 3) % CALLS.length], rest], 1); say(b, [rest, ANSWERS[j], rest, ANSWERS[(j + 1 + n % 4) % ANSWERS.length]], 1);
  // two evenings together: whoever is listening holds a note under the other
  if (level > 1) { const w = mod(bar, 2) ? a : b, v = VOICE[w]; if (!(w === 'erhu' && !steady(song, 'erhu'))) out.push({ who: w, set: key, kind: v.kind, step: 0, dur: 10, midi: snap(v.lo + 4, c, v.lo, v.hi), vel: v.vel * .5 }); }
  return out;
};
const DARK = new Set<Who>(['bass']);
/** the theme, sung by everybody who can carry a tune, each in their own octave, with a third under it */
const bigTune = (song: Song, bar: number, l: Who[], many = 5): Note[] => {
  const c = chordAt(song.paint, bar), t = tune(ERHU_A, ERHU_B, bar, c, song.paint, 62, 79), out: Note[] = [], singers = l.filter(w => TUNING.includes(w) || w === 'uke' || w === 'records').sort((a, b) => Number(b === 'erhu') - Number(a === 'erhu')).slice(0, many);
  for (const w of singers) { const v = VOICE[w]; let from: number | undefined; for (const [s, d, m0] of t) { let m = m0; while (m < v.lo) m += 12; while (m > v.hi) m -= 12; if (m < v.lo - 1) m = snap(m0, c, v.lo, v.hi); out.push({ who: w, kind: v.kind, step: s, dur: d, midi: m, vel: v.vel * (w === 'erhu' ? 1.2 : .92), from }); from = m; } }
  const under = l.filter(w => !singers.includes(w) && !DARK.has(w)).slice(0, 2); if (under.length) for (const [s, d, m] of t) if (d >= 4) { const q = ladder(c, 54, 74), at = q.indexOf(snap(m - 5, c, 54, 74)); if (at >= 1) out.push({ who: under[mod(s, under.length)], kind: 'choir', step: s, dur: d, midi: q[at - 1], vel: .5 }); }
  return out;
};

/** what a quarrel sounds like, every other bar: the one doing it, then the one who can't stand it. Out of tune and out of time */
const gag = (song: Song, mad: Who, by: Who, trait: Trait, bar: number): Note[] => {
  const c = chordAt(song.paint, bar), out: Note[] = [], g = (who: Who, kind: Kind, step: number, dur: number, midi: number, vel: number) => out.push({ who, kind, step, dur, midi, vel, gag: true });
  switch (trait) {
    case 'beat': for (const s of [0, 2, 3, 4, 5.5]) g(by, s === 3 ? 'pak' : 'dum', s, 1, 45, .5); break; case 'clatter': g(by, 'wash', 0, 5, 0, .5); g(by, 'slam', 5, 2, 0, .6); for (let i = 0; i < 5; i++) g(by, 'needle', i / 2, .5, 0, .36); break;
    case 'strings': g(by, 'erhu', 0, 4, 74, .46); g(by, 'erhu', 4, 3, 75, .46); break; case 'song': [0, 2, 4].forEach((s, i) => g(by, 'croon', s, 2, 58 + i * 2, .6)); g(by, 'sag', 6, 2, 66, .3); break;
    case 'cooking': g(by, 'sizzle', 0, 6, 0, .6); g(by, 'clang', 2, 1, 81, .4); g(by, 'clang', 5, 1, 79, .4); break; case 'child': [0, .5, 1, 1.5, 2.5, 3, 3.5, 4, 5, 5.5].forEach((s, i) => g(by, 'snap', s, .5, 0, .3 + (i % 3) * .1)); g(by, 'cry', 6, 2, 78, .2); break; case 'elder': break;
  }
  switch (mad) {
    case 'records': for (const s of [7, 8, 9]) for (const m of c.voicing.slice(1)) g(mad, 'rhodes', s, .8, m, .4); for (const m of c.voicing.slice(1)) g(mad, 'sag', 10, 5, m, .4); break;
    case 'baby': case 'birds': g(mad, 'cry', 7.5, 4, 76, .4); g(mad, 'cry', 11.5, 4, 74, .4); break; case 'piano': [86, 85, 83, 80, 78, 75, 73, 70, 66].forEach((m, i) => g(mad, 'felt', 7 + i * .55, .6, m, .44 - i * .01)); g(mad, 'plonk', 12.5, 3, 50, .5); break;
    case 'shower': g(mad, 'yelp', 7, 5, 62, .55); for (let i = 0; i < 7; i++) g(mad, 'clack', 12 + i * .5, .5, i % 2, .34); break; // his teeth
    case 'mahjong': g(mad, 'slam', 8, 2, 0, .6); g(mad, 'wash', 10, 5, 0, .5); break; case 'erhu': case 'kettle': g(mad, 'sigh', 8, 7, 74, .5); break; case 'bass': case 'uke': g(mad, 'plonk', 8, 3, 50, .5); g(mad, 'plonk', 10, 3, 50, .5); break;
    default: g(mad, 'yelp', 8, 4, 60, .4); g(mad, 'sigh', 12, 4, 69, .4);
  }
  return out;
};

// ---- fitting them together
const RANK: Partial<Record<Kind, number>> = { bass: 0, rhodes: 1, slap: 3, choir: 5, vibes: 5, pluck: 5, lid: 6, cup: 7, whistle: 5, box: 7 };
const semis = (a: number, b: number) => Math.abs(a - b);
/** do these two rub? A semitone, its octaves, or anything closer than a minor third down in the bass */
export const rubs = (a: Note, b: Note) => {
  const over = Math.min(a.step + a.dur, b.step + b.dur) - Math.max(a.step, b.step); if (over < 1) return false;
  const d = semis(a.midi, b.midi); if (d === 1 || d === 13 || d === 25) return true; return d > 0 && d < 3 && Math.min(a.midi, b.midi) < 54;
};
const RANGE: Partial<Record<Kind, [number, number]>> = { bass: [38, 57], slap: [50, 64], erhu: [59, 79], felt: [57, 90], box: [79, 100], whistle: [71, 93], croon: [54, 67], choir: [52, 76], vibes: [57, 80], lid: [72, 88], cup: [80, 97], pluck: [57, 80], rhodes: [52, 84], na: [57, 76] };
/** walk the notes from the bass up; a note that rubs against one already kept moves to the nearest free chord note, or rests */
const resolve = (notes: Note[], c: Chord, lead: Who | null): Note[] => {
  const kept: Note[] = [], rank = (n: Note) => n.kind === 'bass' ? 0 : n.kind === 'rhodes' ? 1 : n.who === lead && !n.set ? 2 : RANK[n.kind] ?? 4;
  for (const n of notes.filter(n => pitched(n) && !n.gag).sort((a, b) => rank(a) - rank(b) || a.step - b.step)) {
    const mates = kept.filter(k => rubs(n, k)); const own = n.kind === 'rhodes' && mates.every(k => k.kind === 'rhodes');
    if (!mates.length || own) { kept.push(n); continue; }
    const [lo, hi] = RANGE[n.kind] ?? [0, 127]; let ok = false;
    for (let d = 1; d <= 5 && !ok; d++) for (const m of [n.midi - d, n.midi + d]) if (m >= lo && m <= hi && c.safe.includes(mod(m, 12)) && !kept.some(k => rubs({ ...n, midi: m }, k))) { kept.push({ ...n, midi: m }); ok = true; break; }
  }
  return [...kept, ...notes.filter(n => !pitched(n) || n.gag)];
};

/** how loud each size of block plays, and how the four sections of a big one differ */
const GROW = [.98, .8, .68, 1.02, 1.2], SHAPE = [.84, .96, .66, 1.12];
/** every note of one bar. `show` is the bar of the New Year's Eve performance: one more home a bar, as the camera reaches it, with the big tune from the eleventh bar */
export const score = (song: Song, at: number, show?: { bar: number; order: Who[] }): Note[] => {
  let s = song, bar = at;
  if (show) {
    if (show.bar >= SHOW_BARS - 1) return show.bar > SHOW_BARS - 1 ? [] : finale(song); bar = 16 + show.bar;
    const on = new Set(show.order.slice(0, show.bar + 1)), homes = song.homes.filter(h => on.has(h.who)).map(h => ({ ...h, lit: true, glad: h.who === 'erhu' ? h.glad : Math.max(1, h.glad) })), full = show.bar < 10 ? Math.min(3, fullOf(homes.length)) : 4;
    s = { ...song, homes, rows: song.rows.filter(r => on.has(r.mad) && on.has(r.by)), sets: song.sets.filter(q => q.key.split('+').every(w => on.has(w as Who))), full, focus: null };
  }
  const k = castAt(s, bar), bad = clashing(s), c = chordAt(s.paint, bar), out: Note[] = [], l = able(s), put = (n: Note[], g = 1) => { for (const q of n) { q.vel *= g; out.push(q); } };
  // on the night, whoever the camera is with is playing
  if (show) for (const w of show.order.slice(show.bar, show.bar + 1)) if (l.includes(w) && !k.back.includes(w) && k.lead !== w) k.back.push(w);
  const holds = (w: Who): boolean => s.full === 0 || s.full === 1 && BEATERS.includes(w) || !steady(s, w);
  if (k.big) put(bigTune(s, bar, l)); else if (s.full === 4 && section(bar) === 1) put(bigTune(s, bar, l, 2)); else if (k.lead) put(part(s, k.lead, bar, s.focus === k.lead || steady(s, k.lead) || TUNING.includes(k.lead) ? 'lead' : 'touch'));
  const singing = new Set(out.map(n => n.who));
  for (const w of k.back) if (!singing.has(w)) put(part(s, w, bar, holds(w) ? 'touch' : 'play'), k.lead && s.full < 2 ? .8 : 1);
  if (l.includes('bass') && k.lead !== 'bass' && (k.bass || k.back.includes('bass'))) put(part(s, 'bass', bar, k.bass ? 'play' : 'touch')); else if (k.bass && !l.includes('bass')) { out.push({ who: null, kind: 'bass', step: 0, dur: s.full === 1 ? 9 : 5, midi: c.root, vel: .66 }); if (s.full > 1) out.push({ who: null, kind: 'bass', step: 10, dur: 5, midi: c.root + 7 <= 52 ? c.root + 7 : c.root - 5, vel: .5 }); }
  if (k.beat && !k.back.some(w => (w === 'kompang' || w === 'tabla') && !holds(w))) out.push({ who: null, kind: 'ge', step: 0, dur: 3, midi: 0, vel: .5 }, { who: null, kind: 'ge', step: 8, dur: 2, midi: 0, vel: .4 });
  if (k.beat && !k.back.some(w => BEATERS.includes(w) && !holds(w))) for (const st of [4, 12]) out.push({ who: null, kind: 'snap', step: st, dur: 1, midi: 0, vel: .4 });
  if (k.hum) { const h = l.filter(w => w !== k.lead && !k.duets.some(q => q.key.split('+').includes(w)) && !singing.has(w)); c.voicing.slice(1, 3).forEach((m, i) => { if (h.length) out.push({ who: h[mod((bar >> 2) + i, h.length)], kind: 'choir', step: 0, dur: 15, midi: m, vel: k.quiet ? .62 : .66 }); }); }
  for (const q of k.duets) put(duet(s, q.key, q.level, bar).filter(n => n.who !== 'erhu' || steady(s, 'erhu')), k.big ? .7 : 1);
  const guest = show?.order[show.bar]; if (guest && l.includes(guest) && !out.some(n => n.who === guest)) for (const q of [part(s, guest, bar, 'lead'), part(s, guest, 0, 'lead')].filter(q => q.length).slice(0, 1)) put(q, .85);
  if (s.table && k.beat) for (const st of [4, 12]) out.push({ who: null, kind: 'clack', step: st, dur: 1, midi: 1, vel: .22 });
  const g = GROW[s.full] * (s.full >= 3 ? SHAPE[section(bar)] : 1); for (const n of out) n.vel *= g;
  // quarrels play over the top: one bar each doing their own thing badly, the next bar the row itself
  for (const h of s.homes) if (h.lit && bad.has(h.who) && mod(bar, 2) === 0 && (h.who !== 'erhu' || h.glad > 0)) { const first = s.rows.some(r => r.mad === h.who); out.push(...part(s, h.who, bar, 'lead').map(n => ({ ...n, step: Math.max(0, Math.min(15.5, n.step + (first ? .36 : -.3) * (n.step ? 1 : .5))), cents: first ? -34 : 30, vel: n.vel * .8, gag: true as const }))); }
  if (s.rows.length) { const r = s.rows[mod(bar >> 1, s.rows.length)]; if (mod(bar, 2) === 1) out.push(...gag(s, r.mad, r.by, r.trait, bar)); else for (const st of [12, 13, 14.5]) out.push({ who: r.mad, kind: 'knock', step: st, dur: 1, midi: 0, vel: .5, gag: true }); }
  return resolve(out, c, k.lead).sort((a, b) => a.step - b.step);
};
const fullOf = (n: number) => n <= 3 ? 0 : n <= 6 ? 1 : n <= 9 ? 2 : n <= 12 ? 3 : 4;
/** the last chord: D six-nine, everyone in their own octave, rolled from the ground floor up */
const finale = (song: Song): Note[] => {
  const o: Note[] = [], has = (w: Who) => song.homes.some(h => h.who === w && (w !== 'erhu' || h.glad > 0)), g = (who: Who, kind: Kind, step: number, midi: number, vel: number, dur = 15) => { if (has(who)) o.push({ who, kind, step, dur: Math.min(dur, 16 - step), midi, vel }); };
  if (has('bass')) g('bass', 'bass', 0, 38, .8); else o.push({ who: null, kind: 'bass', step: 0, dur: 15, midi: 38, vel: .8 }); [54, 57, 59, 64].forEach((m, i) => g('records', 'rhodes', i * .2, m, .6)); [62, 66, 69, 74].forEach((m, i) => g('uke', 'pluck', i * .3, m, .5)); g('kompang', 'dum', 0, 45, .7); g('tabla', 'ge', 0, 0, .6); g('wok', 'clang', 0, 74, .6); g('wok', 'sizzle', 0, 0, .5, 8);
  g('shower', 'croon', .5, 62, .7); g('erhu', 'erhu', 0, 69, .8); g('kettle', 'whistle', 2, 81, .36, 12); g('birds', 'whistle', 6, 86, .36, 8); [74, 78, 81, 86].forEach((m, i) => g('piano', 'felt', 1 + i, m, .5)); [86, 90, 93, 98].forEach((m, i) => g('baby', 'box', 5 + i, m, .45)); g('teh', 'cup', 4, 90, .4, 3); g('rope', 'snap', 8, 0, .5, 1);
  for (let i = 0; i < 6; i++) g('sewing', 'needle', i, 0, .4 - i * .05, 1); g('mahjong', 'wash', 2, 0, .4, 6); g('mahjong', 'slam', 10, 0, .5, 2); return o;
};
