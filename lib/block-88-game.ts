// Block 88: the rules. Fourteen households, sixteen flats, seven days. Each home is busy at one hour of the day and rests at
// another, and quietly wants something next door. Two rules make every puzzle:
//   a home is happy when a neighbour brings what it misses, at an hour when it is awake;
//   a loud home next to one that is resting at that hour starts a quarrel.
// Everything needed to foresee both can be found out before anybody moves. Deterministic: no DOM, no clock, no Math.random. A
// seed deals the families, their hours, their wants and the paint, and the whole state is plain JSON.
import { FAMILIES, NAMED, NAMED_ROW, SHOUT, TRAIT, TRAITS, WHO, type Told, type Trait, type Who } from './block-88-people.js';
export * from './block-88-people.js';

export type Paint = 'cream' | 'mango' | 'rain';
export type Item = 'carpet' | 'lift';
export type Phase = 'plan' | 'evening' | 'show' | 'free';
/** 0 morning, 1 afternoon, 2 night */
export type Hour = 0 | 1 | 2;
export const HOURS = ['morning', 'afternoon', 'night'] as const;
export type Fact = 'busy' | 'rest';
/** how one hour can be found out: straight, or from somebody else's: during `of`'s busy hour, or the one just after or before it */
export type Clue = { k: 'at'; h: Hour } | { k: 'with' | 'after' | 'before'; of: Who };
/** what Enzo hears about a home. `ask` is a neighbour already here who knows them, when they won't say themselves */
export type Clues = { busy: Clue; rest: Clue; ask: Who | null };
export type Goal =
  | { k: 'home' } | { k: 'calm' } | { k: 'lift' } | { k: 'glad'; who: Who } | { k: 'above'; a: Who; b: Who; /** which of the two asked for it */ by: Who } | { k: 'happy'; n: number } | { k: 'floors'; n: number } | { k: 'leave'; flat: number };
/** what the player has found out about one home */
export type Known = { /** the want is proven */ like?: true; /** an hour has shown itself */ busy?: true; rest?: true; /** the neighbour who knows them has told Enzo their hours */ told?: true; /** what it turned out not to be missing */ no: Trait[] };
export type State = {
  v: 4; seed: number; day: number; phase: Phase; t: number; flats: (Who | null)[]; wait: Who[]; /** what the town council will still pay for: one thing, from day 4 */ favours: number; bought: Item[];
  goals: Goal[]; /** movers' trips left today; -1 on the first day, when they aren't counted */ trips: number; allowed: number; /** times today's list has been slept on */ again: number; /** things done today */ did: number;
  dark: boolean; /** a pipe has burst. Once a block at most */ piped: boolean; /** evenings each home has been happy since its story began. One or more, and it has changed for good */ glad: Partial<Record<Who, number>>;
  /** how far each home's story has been told, and which neighbour began it */ tale: Partial<Record<Who, { n: number; by: Who }>>; /** evenings each duet has played */ bonds: Record<string, number>;
  know: Partial<Record<Who, Known>>; nights: number; moves: number; best: number; seen: string[]; /** who has done their small kindness */ kind: Who[];
};
export type Link = { a: number; b: number; key: string; /** who wanted whom: [the happy one, the neighbour] */ glad: [Who, Who][]; mad: [Who, Who][] };
export type Turn = { who: Who; by: Who; flat: number; text: string; /** chapter: 1 is the evening everything changes */ n: number };
export type Ev =
  | { type: 'day'; day: number; again: boolean } | { type: 'move'; who: Who; flat: number; from: number; bumped: Who | null } | { type: 'out'; who: Who; from: number } | { type: 'heard'; who: Who; about: Who }
  | { type: 'glad'; who: Who; by: Who; first: boolean; key: string; quiet: boolean } | { type: 'lost'; who: Who; by: Who } | { type: 'mad'; who: Who; by: Who; first: boolean } | { type: 'calm'; who: Who } | { type: 'asleep'; who: Who; by: Who } | { type: 'meh'; who: Who; by: Who; trait: Trait; news: boolean } | { type: 'alone'; who: Who; flat: number }
  | { type: 'goal' } | { type: 'spent' } | { type: 'evening'; turns: Turn[]; done: boolean } | { type: 'buy'; item: Item } | { type: 'relit' } | { type: 'show' } | { type: 'showEnd' };

export const TPS = 60, COLS = 4, FLOORS = 4, FLATS = COLS * FLOORS, LAST = 7, HOMES = 14;
/** flat 0 is the leftmost on floor 1, flat 15 the rightmost on floor 4 */
export const floorOf = (f: number) => Math.floor(f / COLS) + 1, colOf = (f: number) => f % COLS, flatAt = (floor: number, col: number) => (floor - 1) * COLS + col;
export const unit = (f: number) => `#0${floorOf(f)}-${82 + colOf(f) * 2}`;
/** next door, upstairs and downstairs */
export const near = (f: number): number[] => [colOf(f) > 0 ? f - 1 : -1, colOf(f) < COLS - 1 ? f + 1 : -1, f - COLS, f + COLS].filter(n => n >= 0 && n < FLATS);
const NEAR = Array.from({ length: FLATS }, (_, f) => near(f));
/** the painters finish the block from the ground up, so there is never much room to spare */
export const floorsOpen = (day: number) => day < 3 ? 2 : day < 6 ? 3 : 4;
/** on the first day only four flats are dry, in a square: enough to learn that a wall, a floor and a ceiling count, and a corner doesn't */
const FIRST = [1, 2, 5, 6];
export const isOpen = (s: { day: number }, f: number) => f >= 0 && f < FLATS && (s.day < 2 ? FIRST.includes(f) : floorOf(f) <= floorsOpen(s.day));
export const gives = (w: Who, t: Trait) => FAMILIES[w].gives.includes(t), isElder = (w: Who) => gives(w, 'elder'), isLoud = (w: Who) => FAMILIES[w].loud;
export const pairKey = (a: Who, b: Who) => a < b ? `${a}+${b}` : `${b}+${a}`;

// ---- the deal: who comes, when, their hours and what they miss
export type Deal = { seed: number; town: string; paint: Paint; days: Who[][]; like: Record<Who, Trait>; busy: Record<Who, Hour>; rest: Record<Who, Hour>; clue: Record<Who, Clues>; /** floors the lift stops at, from day 3 */ stops: number[]; /** from day 5 somebody keeps other hours */ shift: { who: Who; busy: Hour; rest: Hour } };
export const TOWNS = ['Toa Payoh', 'Bedok North', 'Ang Mo Kio', 'Queenstown', 'Tampines', 'Clementi', 'Yishun', 'Tiong Bahru', 'Hougang', 'Jurong West'];
const PAINTS: Paint[] = ['cream', 'mango', 'rain'], LIFTS = [[1, 3], [2, 3]], PER_DAY = [3, 3, 3, 2, 1, 1, 1];
export const mulberry = (a: number) => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const shuffle = <T>(l: T[], r: () => number) => { const a = l.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/** the first block everyone plays: the families, their order and their wants are chosen by hand, and so is the number that deals the hours */
const STORY = {
  days: [['records', 'wok', 'piano'], ['bass', 'erhu', 'kettle'], ['sewing', 'kompang', 'birds'], ['baby', 'teh'], ['tabla'], ['shower'], ['mahjong']] as Who[][],
  like: { records: 'child', wok: 'child', piano: 'elder', bass: 'song', erhu: 'child', kettle: 'elder', sewing: 'cooking', kompang: 'cooking', birds: 'strings', baby: 'elder', teh: 'clatter', tabla: 'beat', shower: 'beat', mahjong: 'elder' } as Record<Who, Trait>,
};
/** [who, the right sort at the wrong hour], where somebody else here would do */
const lessons = (l: Who[], like: Record<Who, Trait>, busy: Record<Who, Hour>, rest: Record<Who, Hour>): [Who, Who][] => l.flatMap(w => l.some(x => x !== w && gives(x, like[w]) && busy[x] !== rest[w]) ? l.filter(x => x !== w && !isLoud(x) && gives(x, like[w]) && busy[x] === rest[w]).map((x): [Who, Who] => [w, x]) : []);
const tryDeal = (seed: number, r: () => number): Deal | null => {
  const pick = <T>(l: T[]) => l[Math.floor(r() * l.length)], hour = () => Math.floor(r() * 3) as Hour, like = {} as Record<Who, Trait>, busy = {} as Record<Who, Hour>, rest = {} as Record<Who, Hour>, clue = {} as Record<Who, Clues>; let days: Who[][] = [];
  // Uncle Seng always comes: the block needs somebody who has stopped playing
  if (!seed) days = STORY.days; else { const cast = shuffle(['erhu', ...shuffle(WHO.filter(w => w !== 'erhu'), r).slice(0, HOMES - 1)] as Who[], r); let i = 0; for (const n of PER_DAY) { days.push(cast.slice(i, i + n)); i += n; } }
  const cast = days.flat(), dayOf = (w: Who) => days.findIndex(l => l.includes(w)); if (dayOf('erhu') > 3 || days.slice(0, 3).flat().filter(isElder).length < 2 || days.slice(0, 3).flat().filter(isLoud).length < 3) return null;
  for (const w of cast) { busy[w] = hour(); rest[w] = ((busy[w] + 1 + Math.floor(r() * 2)) % 3) as Hour; }
  // a home misses something that somebody here by its second day brings, while it is awake
  const meets = (x: Who, w: Who, t: Trait) => x !== w && gives(x, t) && busy[x] !== rest[w];
  for (const w of cast) { if (!seed) { like[w] = STORY.like[w]; if (!cast.some(x => meets(x, w, like[w]) && dayOf(x) <= Math.max(dayOf(w), 1))) return null; continue; } const l = (Object.keys(FAMILIES[w].likes) as Trait[]).filter(t => cast.some(x => meets(x, w, t) && dayOf(x) <= Math.max(dayOf(w), 1))); if (!l.length) return null; like[w] = pick(l); }
  // the obvious neighbour is often the wrong one: right sort of person, wrong hours
  const traps = cast.filter(w => cast.some(x => x !== w && gives(x, like[w]) && busy[x] === rest[w])).length; if (traps < 7) return null;
  // day 2 has one plain case of it: a soft neighbour who is the right sort, busy while a newcomer rests, and another who would do
  if (!lessons(days.slice(0, 2).flat(), like, busy, rest).some(([w]) => days[1].includes(w))) return null;
  // and there is always somebody you must keep apart: on day 1 already, and more as it fills
  const rows = (l: Who[]) => l.reduce((n, a) => n + l.filter(b => a !== b && isLoud(b) && busy[b] === rest[a]).length, 0), by = (n: number) => rows(days.slice(0, n).flat()); if (by(1) < 1 || by(2) < 5 || by(3) < 11 || by(4) < 15 || by(7) < 24) return null;
  const [x, y, z] = days[0], pairs = ([[x, y, z], [x, z, y], [y, z, x]] as Who[][]).filter(([a, b]) => rows([a, b])), hit = (a: Who, b: Who) => gives(b, like[a]) && busy[b] !== rest[a]; if (pairs.length !== 1) return null; { const [a, b, c] = pairs[0]; if (+(hit(c, a) || hit(c, b)) + +hit(a, c) + +hit(b, c) < (seed ? 2 : 3)) return null; }
  const movers = days.slice(0, 3).flat().filter(w => isLoud(w) && w !== 'erhu'); if (!movers.length) return null; const mv = pick(movers), nb = pick([0, 1, 2].filter(h => h !== busy[mv])) as Hour, shift = { who: mv, busy: nb, rest: pick([0, 1, 2].filter(h => h !== nb)) as Hour };
  // how each hour comes out. Day 1 says it straight. After that at least one newcomer a day has to be worked out from somebody else's
  days.forEach((l, d) => l.forEach((w, i) => {
    const known = [...days.slice(0, d).flat(), ...l.slice(0, i)].filter(x => x !== mv || d < 4), told = (h: Hour): Clue => {
      const o: Clue[] = known.flatMap((of): Clue[] => busy[of] === h ? [{ k: 'with', of }] : busy[of] === h - 1 ? [{ k: 'after', of }] : busy[of] === h + 1 ? [{ k: 'before', of }] : []); return o.length ? pick(o) : { k: 'at', h }; };
    const twist = d > 0 && (i === 0 || r() < .55), which = r() < .5; clue[w] = { busy: twist && which ? told(busy[w]) : { k: 'at', h: busy[w] }, rest: twist && !which ? told(rest[w]) : { k: 'at', h: rest[w] }, ask: null };
    if (d > 2 && (l.length > 1 ? i === l.length - 1 : r() < .7)) clue[w].ask = pick(days.slice(0, d).flat());
  }));
  const d: Deal = { seed, town: TOWNS[seed % TOWNS.length], paint: seed ? PAINTS[Math.floor(r() * 3)] : 'cream', days, like, busy, rest, clue, stops: pick(LIFTS), shift };
  // every day has a good block in it, from the first. With that, moving people always gets there, and no deal can trap a player
  return [2, 3, 4, 5, 6].every(day => dream(d, 6, day)) && dream(d, 6) ? d : null;
};
const deals = new Map<number, Deal>();
export const dealOf = (seed: number): Deal => { let d = deals.get(seed); if (!d) { const r = mulberry(seed * 7919 + 88); let got: Deal | null = null; while (!got) got = tryDeal(seed, r); d = got; deals.set(seed, d); } return d; };
export const hourOf = (s: { seed: number; day: number }, w: Who, f: Fact): Hour => { const d = dealOf(s.seed); return d.shift.who === w && s.day >= 5 ? d.shift[f] : d[f][w]; };

// ---- reading a block
type Look = { seed: number; day: number; flats: (Who | null)[]; bought: Item[] };
/** a loud neighbour is up while this home rests. Thick carpets stop it going through a floor or a ceiling */
export const wakes = (s: Look, w: Who, by: Who, sameFloor: boolean) => isLoud(by) && hourOf(s, by, 'busy') === hourOf(s, w, 'rest') && (sameFloor || !s.bought.includes('carpet'));
const folk = (s: Look, f: number): [Who, number][] => NEAR[f].flatMap(g => { const x = s.flats[g]; return x ? [[x, g] as [Who, number]] : []; });
export const madAt = (s: Look, f: number): Who[] => { const w = s.flats[f]; return w ? folk(s, f).filter(([x, g]) => wakes(s, w, x, floorOf(g) === floorOf(f))).map(q => q[0]) : []; };
/** the neighbours who bring what this home misses while it is awake */
export const suits = (s: Look, f: number): Who[] => { const w = s.flats[f]; return w ? folk(s, f).map(q => q[0]).filter(x => gives(x, dealOf(s.seed).like[w]) && hourOf(s, x, 'busy') !== hourOf(s, w, 'rest')) : []; };
/** the right sort of neighbour, busy while this home rests */
export const missedBy = (s: Look, f: number): Who[] => { const w = s.flats[f]; return w ? folk(s, f).map(q => q[0]).filter(x => gives(x, dealOf(s.seed).like[w]) && hourOf(s, x, 'busy') === hourOf(s, w, 'rest')) : []; };
export const happyAt = (s: Look, f: number) => suits(s, f).length > 0 && !madAt(s, f).length;
export const happyIn = (s: Look): Who[] => s.flats.flatMap((w, f) => w && happyAt(s, f) ? [w] : []), upsetIn = (s: Look): Who[] => s.flats.flatMap((w, f) => w && madAt(s, f).length ? [w] : []);
export const links = (s: Look): Link[] => {
  const d = dealOf(s.seed), r: Link[] = []; for (let f = 0; f < FLATS; f++) for (const g of [colOf(f) < COLS - 1 ? f + 1 : -1, f + COLS]) {
    const a = s.flats[f], b = g >= 0 && g < FLATS ? s.flats[g] : null; if (!a || !b) continue; const glad: [Who, Who][] = [], mad: [Who, Who][] = [];
    for (const [x, y] of [[a, b], [b, a]] as [Who, Who][]) { if (gives(y, d.like[x]) && hourOf(s, y, 'busy') !== hourOf(s, x, 'rest')) glad.push([x, y]); if (wakes(s, x, y, g !== f + COLS)) mad.push([x, y]); }
    if (glad.length || mad.length) r.push({ a: f, b: g, key: pairKey(a, b), glad, mad });
  }
  return r;
};
/** a duet: two neighbours, at least one of them happy to have the other, and no quarrel between them */
export const duets = (s: Look) => links(s).filter(l => l.glad.length && !l.mad.length);
export const duetName = (key: string): [string, string] => { const [a, b] = key.split('+') as [Who, Who]; return [NAMED[key] ?? `${FAMILIES[a].short} and ${mid(b)}`, `${cap(mid(a))} and ${mid(b)}`]; };
export const rowName = (s: Look, mad: Who, by: Who): [string, string] => [NAMED_ROW[pairKey(mad, by)] ?? `${FAMILIES[mad].name} ${plural(mad) ? 'bang' : 'bangs'} on the ${between(s, mad, by)}`, `${cap(mid(by))}: loud ${AT[hourOf(s, by, 'busy')]}. ${cap(mid(mad))} ${plural(mad) ? 'rest' : 'rests'} then.`];
export const liftStops = (s: { seed: number; day: number; bought: Item[] }, floor: number) => s.day < 3 || s.bought.includes('lift') || dealOf(s.seed).stops.includes(floor);
/** elders on a floor the lift doesn't reach */
export const stuck = (s: State) => s.flats.flatMap((w, f) => w && isElder(w) && !liftStops(s, floorOf(f)) ? [w] : []);
export const residents = (s: { flats: (Who | null)[] }) => s.flats.filter((w): w is Who => !!w);
export const changed = (s: State, w: Who) => (s.glad[w] ?? 0) > 0;
/** what part of the block's sound is playing: 0 for a few homes, 4 for a full block */
export const fullness = (n: number) => n <= 3 ? 0 : n <= 6 ? 1 : n <= 9 ? 2 : n <= 12 ? 3 : 4;
/** in the blackout only happy homes have light and sound */
export const powered = (s: State, f: number) => !s.dark || happyAt(s, f);
export const litOn = (s: State, floor: number) => [0, 1, 2, 3].filter(c => happyAt(s, flatAt(floor, c))).length;
export const isMet = (s: State, g: Goal): boolean => {
  switch (g.k) {
    case 'home': return !s.wait.length; case 'calm': return !upsetIn(s).length; case 'lift': return !stuck(s).length; case 'glad': { const f = s.flats.indexOf(g.who); return f >= 0 && happyAt(s, f); }
    case 'above': { const b = s.flats.indexOf(g.b); return b >= 0 && s.flats[b + COLS] === g.a; } case 'happy': return happyIn(s).length >= g.n; case 'floors': return [1, 2, 3, 4].every(f => litOn(s, f) >= g.n); case 'leave': return !s.flats[g.flat];
  }
};
export const goalText = (s: State, g: Goal): string => {
  switch (g.k) {
    case 'home': return s.wait.length ? `House everyone (${s.wait.length} to go)` : 'Everyone has a flat';
    case 'calm': { const n = upsetIn(s).length; return n ? `No quarrels (${n} upset)` : 'No quarrels'; }
    case 'lift': { const n = stuck(s).length; return n ? `Old folks where the lift stops (${n} on the stairs)` : 'Old folks where the lift stops'; }
    case 'glad': return isMet(s, g) ? `${FAMILIES[g.who].name} ${plural(g.who) ? 'are' : 'is'} happy` : `Make ${mid(g.who)} happy`;
    case 'above': return `${FAMILIES[g.by].short} ${isMet(s, g) ? plural(g.by) ? 'have' : 'has' : 'asked for'} ${mid(g.by === g.b ? g.a : g.b)} right ${g.by === g.b ? 'above' : 'below'}`; case 'happy': return `${g.n} happy homes (${happyIn(s).length} now)`;
    case 'floors': return `Two lit windows on every floor (${[1, 2, 3, 4].filter(f => litOn(s, f) >= g.n).length} of 4)`;
    case 'leave': return s.flats[g.flat] ? `Move out of ${unit(g.flat)}: burst pipe` : `${unit(g.flat)} is empty for the plumber`;
  }
};
/** a name inside a sentence: "the Lims", not "The Lims" */
export const mid = (w: Who) => FAMILIES[w].name.replace(/^The /, 'the ');
export const cap = (t: string) => t[0].toUpperCase() + t.slice(1);
export const plural = (w: Who) => w === 'wok' || w === 'baby' || w === 'kompang' || w === 'mahjong';
/** wall, floor or ceiling: what `w` hears `by` through */
export const via = (from: number, to: number) => floorOf(from) === floorOf(to) ? 'wall' : to > from ? 'ceiling' : 'floor';
const between = (s: { flats: (Who | null)[] }, w: Who, by: Who) => via(s.flats.indexOf(w), s.flats.indexOf(by));

// ---- finding out
export const AT = ['in the morning', 'in the afternoon', 'at night'], REST = ['Sleep till noon', 'Nap after lunch', 'In bed by nine'];
type Lives = { seed: number; day: number; glad: State['glad'] };
const sound = (s: Lives, w: Who) => (s.glad[w] ? null : FAMILIES[w].early) ?? FAMILIES[w];
const heardLine = (s: Lives, w: Who, f: Fact, c: Clue) => { const act = sound(s, w).act; if (c.k === 'at') return f === 'busy' ? `${act} ${AT[c.h]}` : REST[c.h]; const x = sound(s, c.of).snd; return `${f === 'busy' ? act : 'Rest'} ${c.k === 'with' ? 'during' : c.k === 'after' ? 'right after' : 'right before'} ${x}`; };
/** what is known about somebody's hours before anything is worked out. From day 5 one home says its new hours straight */
export const cluesOf = (s: { seed: number; day: number }, w: Who): Clues => { const d = dealOf(s.seed); return d.shift.who === w && s.day >= 5 ? { busy: { k: 'at', h: d.shift.busy }, rest: { k: 'at', h: d.shift.rest }, ask: null } : d.clue[w]; };
/** are their hours out yet? Newcomers say them on arrival, and a few send Enzo to a neighbour who knows them */
export const told = (s: State, w: Who) => !cluesOf(s, w).ask || !!s.know[w]?.told;
export const hoursLine = (s: Lives, w: Who) => { const c = cluesOf(s, w); return `${heardLine(s, w, 'busy', c.busy)}. ${heardLine(s, w, 'rest', c.rest)}.`; };
export const arrived = (s: State, w: Who) => dealOf(s.seed).days.findIndex(l => l.includes(w)) + 1;
const plain = (s: State, w: Who, f: Fact): boolean => arrived(s, w) < s.day || s.again > 0 && s.flats.includes(w) || !!s.know[w]?.[f] || told(s, w) && cluesOf(s, w)[f].k === 'at';
/** every hour that follows from what has been said and seen. The deal is never looked at for the rest */
export const worked = (s: State): Record<Fact, Partial<Record<Who, Hour>>> => {
  const here = [...s.wait, ...residents(s)], out: Record<Fact, Partial<Record<Who, Hour>>> = { busy: {}, rest: {} }; for (const w of here) for (const f of ['busy', 'rest'] as Fact[]) if (plain(s, w, f)) out[f][w] = hourOf(s, w, f);
  for (let i = 0; i < 4; i++) for (const w of here) if (told(s, w)) for (const f of ['busy', 'rest'] as Fact[]) { const c = cluesOf(s, w)[f]; if (out[f][w] !== undefined || c.k === 'at') continue; const h = out.busy[c.of]; if (h !== undefined) out[f][w] = (c.k === 'with' ? h : c.k === 'after' ? h + 1 : h - 1) as Hour; }
  return out;
};
/** what the signs show: an hour goes up as soon as anybody could know it */
export const shown = (s: State, w: Who, f: Fact): boolean => worked(s)[f][w] !== undefined;
/** everything a home says when Enzo listens: its own hours or who to ask, and about newcomers who sent him here */
export const heardAt = (s: State, w: Who): { about: Who; text: string }[] => {
  const a = cluesOf(s, w).ask, here = [...s.wait, ...residents(s)], sent = here.filter(x => x !== w && cluesOf(s, x).ask === w && !s.know[x]?.told && arrived(s, x) === s.day);
  if (sent.length) return sent.map(x => ({ about: x, text: `${FAMILIES[x].short}? ${hoursLine(s, x)}` })); return [{ about: w, text: a && !told(s, w) && !shown(s, w, 'busy') ? `Ask ${mid(a)}. ${plural(a) ? 'They know us.' : 'We go back years.'}` : hoursLine(s, w) }];
};
/** why the right neighbour is no use: they are busy while this home sleeps, so it misses them. A longing, never a complaint about noise */
export const whyNot = (s: Lives, w: Who, by: Who): string => { const we = plural(w); return `${we ? 'We’d' : 'I’d'} love to hear ${sound(s, by).snd}, but ${AT[hourOf(s, w, 'rest')]} ${we ? 'we’re' : 'I’m'} asleep.`; };
/** a few names in a sentence */
const names = (l: Who[], most = 9) => { const q = l.map(mid), a = q.length > most ? [...q.slice(0, most), `${q.length - most} more`] : q; return a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`; };
/** everybody with a flat who isn't happy, for as long as it is so */
export const lonelyIn = (s: Look): Who[] => s.flats.flatMap((w, f) => w && !madAt(s, f).length && !happyAt(s, f) ? [w] : []);
/** why somebody isn't happy where they live, in plain words, from what they know themselves. Empty when they are */
export const whySad = (s: State, w: Who): string => {
  const f = s.flats.indexOf(w); if (f < 0 || happyAt(s, f)) return ''; const by = madAt(s, f), late = missedBy(s, f)[0]; if (by.length) return `Kept awake by ${names(by)}.`;
  if (late) return shown(s, w, 'rest') && shown(s, late, 'busy') ? `Lonely. “${whyNot(s, w, late)}”` : 'Lonely. The right neighbour is here, at the wrong time.';
  return `Lonely. ${!folk(s, f).length ? 'Nobody lives next door.' : s.know[w]?.like ? `No ${TRAIT[dealOf(s.seed).like[w]].name} next door.` : 'The right neighbour isn’t next door yet.'}`;
};

// ---- the planner: the fewest trips that meet some goals. The game uses it to promise each day can be done and to count out
// trips, and proves in the tests that no deal can trap anyone. The careful bot plans with it too, on what it believes.
const BIT = Object.fromEntries(TRAITS.map((t, i) => [t, 1 << i])) as Record<Trait, number>, GIVE = Object.fromEntries(WHO.map(w => [w, FAMILIES[w].gives.reduce((n, t) => n | BIT[t], 0)])) as Record<Who, number>, LOUD = Object.fromEntries(WHO.map(w => [w, isLoud(w)])) as Record<Who, boolean>;
export type Trip = { who: Who; flat: number };
/** what somebody takes to be true. An hour they don't know is simply not planned around */
export type Belief = { like: Partial<Record<Who, Trait>>; busy: Partial<Record<Who, Hour>>; rest: Partial<Record<Who, Hour>> };
type Rules = Belief & { goals: Goal[]; /** highest flat that is open, and one */ open: number; stops: number[] | null; carpet: boolean };
/** how far a layout is from meeting the goals: 0 is done. A tidy tail of small amounts points the search the right way */
const miss = (fl: (Who | null)[], waiting: number, r: Rules): number => {
  let happy = 0, upset = 0, stairs = 0, soft = 0; const glad: Who[] = [], lit = [0, 0, 0, 0];
  for (let f = 0; f < r.open; f++) {
    const w = fl[f]; if (!w) continue; let m = 0, bad = false; const z = r.rest[w]; for (const g of NEAR[f]) { const x = fl[g]; if (!x) continue; const h = r.busy[x]; if (h === undefined || h !== z) m |= GIVE[x]; else if (LOUD[x] && !(r.carpet && (g - f === COLS || f - g === COLS))) bad = true; }
    const l = r.like[w], ok = l !== undefined && (m & BIT[l]) > 0; if (bad) upset++; if (ok && !bad) { happy++; glad.push(w); lit[f >> 2]++; } else if (ok) soft += .1; if (r.stops && isElder(w) && !r.stops.includes(floorOf(f))) stairs++;
  }
  let n = 0; for (const g of r.goals) switch (g.k) {
    case 'home': n += waiting; break; case 'calm': n += upset; break; case 'lift': n += stairs; break; case 'glad': if (!glad.includes(g.who)) n += 1; break; case 'happy': n += Math.max(0, g.n - happy); break; case 'leave': if (fl[g.flat]) n += 1; break;
    case 'floors': for (let i = 0; i < 4; i++) { n += Math.max(0, g.n - lit[i]); let q = 0; for (let k = 0; k < 4; k++) if (fl[i * 4 + k]) q++; n += .3 * Math.max(0, g.n - q); } break;
    case 'above': { const a = fl.indexOf(g.a), b = fl.indexOf(g.b); if (a < 0 || b < 0 || a !== b + COLS) n += 1 + (a < 0 || b < 0 ? .2 : .04 * (Math.abs(colOf(a) - colOf(b)) + Math.abs(floorOf(a) - floorOf(b) - 1))); break; }
  }
  return n ? n + Math.max(0, .5 - happy * .03 - soft * .1 + upset * .04 + stairs * .04) : 0;
};
const truth = (d: Deal, day: number): Belief => day < 5 ? { like: d.like, busy: d.busy, rest: d.rest } : { like: d.like, busy: { ...d.busy, [d.shift.who]: d.shift.busy }, rest: { ...d.rest, [d.shift.who]: d.shift.rest } };
const rulesOf = (s: State, goals: Goal[], b?: Belief): Rules => ({ goals, ...(b ?? truth(dealOf(s.seed), s.day)), open: floorsOpen(s.day) * COLS, stops: s.day < 3 || s.bought.includes('lift') ? null : dealOf(s.seed).stops, carpet: s.bought.includes('carpet') });
export const plan = (s: State, goals = s.goals, o: { belief?: Belief; width?: number; depth?: number } = {}): Trip[] | null => {
  type Node = { fl: (Who | null)[]; w: Who[]; path: Trip[]; m: number }; const r = rulesOf(s, goals, o.belief), width = o.width ?? 36; let beam: Node[] = [{ fl: s.flats.slice(), w: s.wait.slice(), path: [], m: miss(s.flats, s.wait.length, r) }]; if (!beam[0].m) return [];
  const seen = new Set<string>(), leave = goals.find(g => g.k === 'leave'), wet = leave?.k === 'leave' ? leave.flat : -1, shut = Array.from({ length: r.open }, (_, f) => f === wet || !isOpen(s, f));
  for (let d = 0; d < (o.depth ?? 12); d++) {
    const next: Node[] = []; const add = (n: Node, fl: (Who | null)[], w: Who[], t: Trip) => { const key = fl.join() + '|' + w.length; if (seen.has(key)) return; seen.add(key); next.push({ fl, w, path: [...n.path, t], m: miss(fl, w.length, r) }); };
    for (const n of beam) {
      for (const who of n.w) for (let f = 0; f < r.open; f++) { if (shut[f]) continue; const o2 = n.fl[f], fl = n.fl.slice(), w = n.w.filter(x => x !== who); fl[f] = who; if (o2) w.push(o2); add(n, fl, w, { who, flat: f }); }
      for (let f = 0; f < r.open; f++) { const who = n.fl[f]; if (!who) continue; for (let g = 0; g < r.open; g++) { if (g === f || shut[g] || n.fl[g] && (g < f || f === wet)) continue; const fl = n.fl.slice(); fl[f] = n.fl[g]; fl[g] = who; add(n, fl, n.w, { who, flat: g }); } }
    }
    next.sort((a, b) => a.m - b.m); if (next[0] && !next[0].m) return next[0].path; beam = next.slice(0, width); if (!beam.length) return null;
  }
  return null;
};
/** can the newcomers alone settle it, without moving anybody who already lives here? */
export const easy = (s: State, goals: Goal[]): boolean => {
  const r = rulesOf(s, goals), go = (fl: (Who | null)[], w: Who[]): boolean => { if (!w.length) return !miss(fl, 0, r); for (let f = 0; f < r.open; f++) if (!fl[f] && isOpen(s, f)) { const n = fl.slice(); n[f] = w[0]; if (go(n, w.slice(1))) return true; } return false; }; return go(s.flats, s.wait);
};
/** a good block at the end of this day: no quarrels, old folks by the lift, two lit windows a floor in the blackout, and on the
 *  last day everybody happy. Null when it finds none. Climbs from random starts */
export function dream(d: Deal, tries = 60, day = LAST): (Who | null)[] | null {
  const r = mulberry(d.seed + 5 + day), cast = d.days.slice(0, day).flat(), open = floorsOpen(day) * COLS, none = Array<Who | null>(open - cast.length).fill(null), rules: Rules = { ...truth(d, day), goals: [{ k: 'lift' }, day === 6 ? { k: 'floors', n: 2 } : { k: 'calm' }, { k: 'happy', n: day === LAST ? HOMES : day === 2 ? 4 : cast.length - 3 }], open, stops: day < 3 ? null : d.stops, carpet: false };
  for (let i = 0; i < tries; i++) { let fl = shuffle([...cast, ...none], r), m = miss(fl, 0, rules), heat = 1.4; for (let k = 0; k < 2600 && m; k++) { heat *= .9975; const a = Math.floor(r() * open), b = Math.floor(r() * open); if (a === b) continue; const n = fl.slice(); n[a] = fl[b]; n[b] = fl[a]; const q = miss(n, 0, rules); if (q <= m || r() < Math.exp((m - q) / heat)) { fl = n; m = q; } } if (!m) return fl; }
  return null;
}

// ---- the town council will pay for one of two things, once, from day 4. Which one is worth more depends on the block
export const FAVOUR = 4;
export const ITEMS: Record<Item, { name: string; note: string }> = {
  carpet: { name: 'Thick carpets', note: 'Noise can’t go through floors any more. Quarrels only go through walls.' },
  lift: { name: 'Fix the lift', note: 'It stops on every floor, so old folks can live anywhere.' },
};
export const ITEM_IDS = Object.keys(ITEMS) as Item[];
export const DAYS = ['Moving in', 'Thin walls', 'The lift', 'A small request', 'New hours', 'Blackout', 'New Year’s Eve'];

const swapIn = (flats: (Who | null)[], who: Who, flat: number) => { const f = flats.slice(), from = f.indexOf(who), other = f[flat]; f[flat] = who; if (from >= 0 && from !== flat) f[from] = other; return f; };

export class Block {
  s: State; ev: Ev[] = [];
  constructor(save?: State | null, seed = 0) { this.s = save ? structuredClone(save) : fresh(seed); if (!save) this.dawn(1); }
  get deal() { return dealOf(this.s.seed); }
  after(who: Who, flat: number) { return swapIn(this.s.flats, who, flat); }
  /** what anyone can see about a flat before trying it: is it open, is there a lift, who is in the way */
  look(who: Who, flat: number) { const s = this.s, wet = this.wet(flat), other = wet ? null : s.flats[flat], from = s.flats.indexOf(who); return { open: isOpen(s, flat) && !wet && !(other && other !== who && from >= 0 && this.wet(from)), stairs: isElder(who) && !liftStops(s, floorOf(flat)), swap: other && other !== who ? other : null, bumps: !s.flats.includes(who) }; }
  private wet(flat: number) { return this.s.goals.some(g => g.k === 'leave' && g.flat === flat); }

  /** one movers' trip: a family takes a flat. Two residents change places; a newcomer sends whoever was there back down */
  place(who: Who, flat: number): string {
    const s = this.s; if (s.phase === 'evening' || s.phase === 'show') return 'Wait for morning';
    if (!Number.isInteger(flat) || flat < 0 || flat >= FLATS) return 'That’s not a flat'; if (!isOpen(s, flat)) return 'Wet paint. Not ready yet'; if (this.wet(flat) && s.flats[flat] !== who) return 'Burst pipe. The plumber needs this one empty';
    const from = s.flats.indexOf(who), waiting = s.wait.indexOf(who); if (from < 0 && waiting < 0) return 'They don’t live here yet'; if (from === flat) return ''; if (!s.trips) return 'The movers have gone home. Sleep on it';
    const other = s.flats[flat]; if (other && from >= 0 && this.wet(from)) return 'Nobody can move into the flat with the burst pipe'; if (s.trips > 0) s.trips--; s.moves++; s.did++;
    this.change(who, () => { s.flats = swapIn(s.flats, who, flat); if (waiting >= 0) { s.wait.splice(waiting, 1); if (other) s.wait.push(other); } }, { type: 'move', who, flat, from, bumped: waiting >= 0 ? other : null }); return '';
  }
  /** back down to the pavement. Walking down is free; coming up again takes a trip */
  out(who: Who): string { const s = this.s, from = s.flats.indexOf(who); if (s.phase === 'evening' || s.phase === 'show') return 'Wait for morning'; if (from < 0) return ''; this.change(null, () => { s.flats[from] = null; s.wait.push(who); }, { type: 'out', who, from }); return ''; }

  private change(mover: Who | null, f: () => void, ev: Ev) {
    const s = this.s, had = new Map(happyIn(s).map(w => [w, suits(s, s.flats.indexOf(w))[0]])), was = new Set(had.keys()), mad = new Set(upsetIn(s)); f(); this.ev.push(ev); const now = happyIn(s), upset = upsetIn(s);
    for (const w of upset) if (!mad.has(w) || w === mover) { const by = madAt(s, s.flats.indexOf(w))[0], first = !this.know(w).rest; this.know(w).rest = true; this.know(by).busy = true; this.ev.push({ type: 'mad', who: w, by, first }); }
    for (const w of now) if (!was.has(w)) { const by = suits(s, s.flats.indexOf(w))[0]; this.know(w).like = true; const key = pairKey(w, by), fresh1 = !s.seen.includes(key); if (fresh1) s.seen.push(key); this.ev.push({ type: 'glad', who: w, by, first: fresh1, key, quiet: !changed(s, w) }); }
    for (const w of was) if (!now.includes(w) && s.flats.includes(w)) this.ev.push({ type: 'lost', who: w, by: had.get(w)! }); for (const w of mad) if (!upset.includes(w)) this.ev.push({ type: 'calm', who: w });
    // nobody cheered and nobody shouted: say why not. The right neighbour at the wrong hour, or what somebody turned out not to miss
    if (mover && !now.some(w => !was.has(w)) && !upset.includes(mover) && !upset.some(w => !mad.has(w))) {
      const at = s.flats.indexOf(mover), d = this.deal, round = NEAR[at].flatMap(g => s.flats[g] ? [g] : []), slept = [at, ...round].flatMap(q => { const w = s.flats[q]!; const by = missedBy(s, q).find(x => q === at || x === mover); return by && !now.includes(w) ? [{ w, by }] : []; })[0];
      if (slept) { const k = this.know(slept.w); k.like = k.rest = true; this.know(slept.by).busy = true; this.ev.push({ type: 'asleep', who: slept.w, by: slept.by }); }
      else {
        const one = (who: Who, by: Who): Ev[] => now.includes(who) || hourOf(s, by, 'busy') === hourOf(s, who, 'rest') ? [] : FAMILIES[by].gives.filter(t => t !== d.like[who]).map(trait => ({ type: 'meh' as const, who, by, trait, news: !this.know(who).no.includes(trait) })), all = round.flatMap(g => [...one(mover, s.flats[g]!), ...one(s.flats[g]!, mover)]), best = all.find(m => m.type === 'meh' && m.news) ?? all[0];
        if (best?.type === 'meh') { if (best.news) this.know(best.who).no.push(best.trait); this.ev.push(best); } else if (!round.length) this.ev.push({ type: 'alone', who: mover, flat: at });
      }
    }
    this.settle();
  }
  private know(w: Who): Known { return this.s.know[w] ??= { no: [] }; }
  goals() { return this.s.phase === 'free' ? [] : this.s.goals.map(g => ({ g, text: goalText(this.s, g), done: isMet(this.s, g) })); }
  ready() { return this.s.phase === 'plan' && this.s.goals.every(g => isMet(this.s, g)); }
  private was = false;
  private settle() { const s = this.s, ok = this.ready(); if (ok && !this.was) this.ev.push({ type: 'goal' }); this.was = ok; if (!ok && !s.trips && s.phase === 'plan') this.ev.push({ type: 'spent' }); s.best = Math.max(s.best, duets(s).length); }
  /** Enzo listens to somebody, at their door or on the pavement, and brings back what they say about their hours */
  listen(who: Who): { about: Who; text: string }[] { const s = this.s; if (!s.flats.includes(who) && !s.wait.includes(who)) return []; const l = heardAt(s, who); for (const q of l) { if (q.about !== who) this.know(q.about).told = true; this.ev.push({ type: 'heard', who, about: q.about }); } return l; }

  /** the council pays for one of the two */
  grant(item: Item): string {
    const s = this.s; if (!ITEMS[item]) return 'Not on the list'; if (s.phase !== 'plan') return 'The office opens in the morning'; if (s.bought.includes(item)) return 'Already done'; if (!s.favours) return 'The council has paid for enough';
    this.change(null, () => { s.favours--; s.bought.push(item); }, { type: 'buy', item }); return '';
  }
  /** close the day. With the list done, the story moves on. Without it, the movers come back tomorrow and the list stays */
  evening(): string {
    const s = this.s; if (s.phase !== 'plan') return 'It’s evening already'; const done = this.ready(); if (!done && s.trips) return this.goals().find(g => !g.done)!.text;
    s.nights++; for (const l of duets(s)) s.bonds[l.key] = (s.bonds[l.key] ?? 0) + 1;
    s.t = 0; if (done && s.day === LAST) { for (const w of happyIn(s)) { this.turn(w); s.glad[w] = (s.glad[w] ?? 0) + 1; } s.phase = 'show'; this.ev.push({ type: 'show' }); return ''; }
    const turns = done ? this.tell() : []; s.phase = 'evening'; this.ev.push({ type: 'evening', turns, done }); this.slept = !done; return '';
  }
  /** who has a story tonight: up to three. Homes whose life changes tonight come first, and nobody's story is skipped, only kept for later */
  private tell(): Turn[] {
    const s = this.s, asked = s.goals.flatMap(g => g.k === 'above' ? [g.by] : []), l = happyIn(s).sort((a, b) => +asked.includes(b) - +asked.includes(a)), due = [...l.filter(w => !s.tale[w]), ...l.filter(w => s.tale[w]?.n === 1).sort((a, b) => (s.glad[b] ?? 0) - (s.glad[a] ?? 0))].slice(0, 3); const turns = due.map(w => this.turn(w)); for (const w of l) if (s.tale[w]) s.glad[w] = (s.glad[w] ?? 0) + 1; return turns;
  }
  private turn(w: Who): Turn {
    const s = this.s, f = s.flats.indexOf(w), was = s.tale[w], ok = suits(s, f), by = was && ok.includes(was.by) ? was.by : ok[0], n = (was?.n ?? 0) + 1, fam = FAMILIES[w], o = tellWith(s, w, by, was?.by), text = n === 1 ? `${fam.first[this.deal.like[w]]!(o)}${s.kind.includes(by) ? '' : ' ' + FAMILIES[by].kind}` : was!.by === by ? fam.stay(o) : fam.moved(o);
    if (n === 1 && !s.kind.includes(by)) s.kind.push(by); s.tale[w] = { n, by: was?.by ?? by }; return { who: w, by, flat: f, text, n };
  }
  /** the power comes back at the end of the night of the blackout */
  relight() { const s = this.s; if (s.dark && s.phase === 'evening' && !this.slept) { s.dark = false; this.ev.push({ type: 'relit' }); } }
  private slept = false;
  morning(): string {
    const s = this.s; if (s.phase !== 'evening') return ''; this.relight(); if (!this.slept && this.over()) { this.dawn(s.day + 1); return ''; }
    s.phase = 'plan'; s.t = 0; s.again++; s.did = 0; if (s.again > 1) this.ease(); this.count(); this.slept = false; this.ev.push({ type: 'day', day: s.day, again: true }); this.settle(); return '';
  }
  /** a second bad night: Dora takes something off the list, and again every night after. Nobody is ever stuck */
  private ease() { const s = this.s, i = s.goals.findIndex(g => (g.k === 'glad' || g.k === 'above') && !isMet(s, g)); if (i >= 0) s.goals.splice(i, 1); else for (const g of s.goals) if ((g.k === 'happy' || g.k === 'floors') && g.n > 1) g.n--; if (s.again > 2 && s.goals.length > 1) s.goals = s.goals.filter(g => g.k !== 'calm'); }
  private over() { return this.s.goals.every(g => isMet(this.s, g)); }
  settleIn() { if (this.s.phase === 'show') { this.s.phase = 'free'; this.s.t = 0; this.s.trips = -1; this.s.goals = []; this.ev.push({ type: 'showEnd' }); } }
  encore(): string { if (this.s.phase !== 'free') return ''; if (residents(this.s).length < 3) return 'Bring everyone home first'; this.s.phase = 'show'; this.s.t = 0; this.ev.push({ type: 'show' }); return ''; }

  private dawn(day: number) {
    const s = this.s, d = this.deal; s.day = day; s.phase = 'plan'; s.t = 0; s.again = 0; s.did = 0; s.dark = false; s.wait.push(...d.days[day - 1]); this.was = false; this.ev.push({ type: 'day', day, again: false });
    s.goals = this.list(day); if (s.goals.some(g => g.k === 'leave')) s.piped = true; if (day === 6) s.dark = true; if (day === FAVOUR) s.favours++; this.count(); this.settle();
  }
  /** movers' trips for the day: what the list needs from here, and two to be wrong with. On day 2 there are plenty: the counter is there to be seen, not to bite. More after each night slept on it */
  private count() { const s = this.s; if (s.day < 2) { s.trips = s.allowed = -1; return; } const p = plan(s) ?? plan(s, s.goals, { width: 200, depth: 16 }); s.trips = s.allowed = Math.max((p?.length ?? 8) + SPARE, s.day === 2 ? PLENTY : 0) + s.again * 2; }
  /** today's list. Always possible from where the block stands, never done already, and from day 3 never without moving somebody. Day 2 is for learning about hours: it asks for one newcomer by name, and the newcomers alone can settle it if they go to the right flats */
  private list(day: number): Goal[] {
    const s = this.s, r = mulberry(s.seed * 131 + day * 17 + 3), all = [...residents(s), ...s.wait], base: Goal[] = [{ k: 'home' }], max = s.wait.length + 4, can = (g: Goal[], width = 14) => plan(s, g, { width, depth: width > 14 ? 12 : max });
    if (day === 1) return [3, 2].map((n): Goal[] => [...base, { k: 'calm' }, { k: 'happy', n }]).find(g => can(g)) ?? base; if (day !== 6) base.push({ k: 'calm' }); if (day >= 3) base.push({ k: 'lift' }); if (day === 6) base.push({ k: 'floors', n: 2 });
    if (day === 2) { const w = lesson(s).map(q => q[0]).filter(q => s.wait.includes(q)); const g = [...new Set([...w, ...s.wait])].map((who): Goal[] => [...base, { k: 'glad', who }]).find(q => easy(s, q)); if (g) return g; }
    // extras are tried in turn until the newcomers alone can't settle the day
    const now = happyIn(s).length, named = shuffle(all.filter(w => !(s.flats.includes(w) && happyAt(s, s.flats.indexOf(w)))), r), one = named.map((who): Goal[] => [{ k: 'glad', who }]), two = named.flatMap((a, i) => named.slice(i + 1).map((b): Goal[] => [{ k: 'glad', who: a }, { k: 'glad', who: b }]));
    const above: Goal[][] = []; for (const a of shuffle(all, r)) for (const b of all) if (a !== b && this.asks(a, b)) above.push([{ k: 'above', a, b, by: this.asks(a, b)! }]); const more: Goal[][] = []; { const want = all.length - (day === 5 ? 2 : 1); for (let n = want; n > now; n--) more.push([{ k: 'happy', n }]); for (let n = Math.max(want, now) + 1; n <= all.length; n++) more.push([{ k: 'happy', n }]); }
    const taught = day === 2 ? new Set(lesson(s).map(q => q[0])) : null; if (taught) { const has = (g: Goal[]) => +g.some(q => q.k === 'glad' && taught.has(q.who)); two.sort((a, b) => has(b) - has(a)); one.sort((a, b) => has(b) - has(a)); }
    const extra: Goal[][] = day === 2 || day === 3 ? [...two, ...one, ...more] : day === 4 ? [...above.flatMap(p => one.slice(0, 2).map(q => [...p, ...q])), ...above] : day === 6 ? [[], ...one] : more.slice(0, day === 5 ? 6 : 9);
    const good = (l: Goal[][], width = 14, under = base) => { for (const e of l) { const g = [...under, ...e]; if (!easy(s, g) && can(g, width)) return g; } return null; };
    const pipe = (): Goal[][] => s.piped ? [] : shuffle(s.flats.flatMap((w, i) => w ? [i] : []), r).slice(0, 8).map((flat): Goal[] => [{ k: 'leave', flat }]);
    const g = good(extra.slice(0, 18)) ?? good(day < 4 ? [...more, ...two.slice(0, 6)] : [...above.slice(0, 8), ...more, ...two.slice(0, 6)]) ?? good(more, 14, base.filter(g => g.k !== (day > 3 ? 'lift' : 'calm'))) ?? good(more, 14, base.filter(g => g.k !== (day > 3 ? 'calm' : 'lift'))) ?? good(pipe()) ?? good(day < 4 ? extra.slice(0, 12) : [...extra.slice(0, 8), ...above.slice(0, 4)], 36)
      // a list nobody has solved is never handed out: ask for less, look harder, and in the end only for a flat each
      ?? good([...more].reverse(), 60) ?? good([...more].reverse(), 60, base.filter(g => g.k !== 'calm')) ?? [base, base.filter(g => g.k !== 'calm')].find(g => can(g, 60)) ?? base.slice(0, 1); return g.sort((a, b) => Number(b.k === 'home') - Number(a.k === 'home'));
  }
  /** which of the two would ask for a to live right above b: whoever would be happy to have the other there. The one below asks first */
  private asks(a: Who, b: Who): Who | null { const s = this.s, d = this.deal, f = s.flats.indexOf(b); if (wakes(s, a, b, false) || wakes(s, b, a, false) || f >= 0 && s.flats[f + COLS] === a) return null; return gives(a, d.like[b]) && hourOf(s, a, 'busy') !== hourOf(s, b, 'rest') ? b : gives(b, d.like[a]) && hourOf(s, b, 'busy') !== hourOf(s, a, 'rest') ? a : null; }
  step(n = 1) { this.s.t += n; }
  drain() { const e = this.ev; this.ev = []; return e; }
}
/** today's plain cases of the right neighbour at the wrong hour, among everybody here */
export const lesson = (s: State): [Who, Who][] => { const d = dealOf(s.seed); return lessons([...s.wait, ...residents(s)].sort(), d.like, d.busy, d.rest); };
/** trips to be wrong with, and the trips on day 2 */
const SPARE = 2, PLENTY = 8;

/** the words a story is told with */
export const tellWith = (s: State, w: Who, by: Who, old?: Who): Told => {
  const f = s.flats.indexOf(w), h = hourOf(s, by, 'busy'), small = dealOf(s.seed).like[w] === 'child' ? { wok: 'the Lims’ boy', baby: 'Baby Nair' }[by as string] : undefined, snd = small ?? sound(s, by).snd, when = ['this morning', 'this afternoon', 'tonight'][h], was = mid(old ?? by);
  return { by: mid(by), By: cap(mid(by)), snd, Snd: cap(snd), via: via(f, s.flats.indexOf(by)), when, When: cap(when), old: was, Old: cap(was) };
};
/** New Year's Eve: one line for each home, in the order the camera passes them: up the block, floor by floor, turning at each end */
export const partyOf = (s: State): { who: Who; flat: number; text: string; glad: boolean }[] => [0, 1, 2, 3].flatMap(fl => (fl % 2 ? [3, 2, 1, 0] : [0, 1, 2, 3]).map(c => fl * COLS + c)).flatMap(flat => {
  const who = s.flats[flat]; if (!who) return []; const glad = happyAt(s, flat), ok = suits(s, flat), t = s.tale[who]?.by, by = t && ok.includes(t) ? t : ok[0]; return [{ who, flat, glad, text: glad ? FAMILIES[who].end(tellWith(s, who, by)) : changed(s, who) ? FAMILIES[who].since.sad : FAMILIES[who].sad }];
});
/** the last words: three people whose lives went furthest, and the neighbour who did it */
export const lastWords = (s: State): { who: Who; text: string }[] => {
  const l = partyOf(s).filter(p => p.glad).sort((a, b) => (s.tale[b.who]?.n ?? 0) - (s.tale[a.who]?.n ?? 0) || (s.glad[b.who] ?? 0) - (s.glad[a.who] ?? 0)), out: { who: Who; text: string }[] = [], used = new Set<string>();
  for (const p of l) { const ok = suits(s, p.flat), t = s.tale[p.who]?.by, by = t && ok.includes(t) ? t : ok[0]; if (out.length === 3 || used.has(p.who) || used.has(by)) continue; used.add(p.who); used.add(by); out.push({ who: p.who, text: FAMILIES[p.who].after(tellWith(s, p.who, by)) }); } return out;
};
/** who they are, in one line, and what an evening without the right neighbour looks like. Both change with them */
export const isLine = (s: State, w: Who) => changed(s, w) ? FAMILIES[w].since.is ?? FAMILIES[w].is : FAMILIES[w].is, aloneOf = (s: State, w: Who) => changed(s, w) ? FAMILIES[w].since.alone : FAMILIES[w].alone;
/** the reason somebody gives for wanting a neighbour straight above or below them */
export const askLine = (g: Goal & { k: 'above' }) => { const by = g.by === g.a ? g.b : g.a, up = g.by === g.b; return FAMILIES[g.by].ask({ by: mid(by), By: cap(mid(by)), via: up ? 'ceiling' : 'floor', where: up ? 'above' : 'below' } as Parameters<typeof FAMILIES.erhu.ask>[0]); };
/** what to say at night about the day to come, so it can be planned for */
export const tomorrow = (s: State): string => {
  const d = dealOf(s.seed), n = d.days[s.day]?.length ?? 0, some = `${n === 1 ? 'one more family' : `${['', '', 'two', 'three'][n]} more families`}`; switch (s.day + 1) {
    case 2: return `Tomorrow: ${some}. The paint is dry on floors 1 and 2, and the movers have trips to spare.`; case 3: return `Tomorrow: ${some}. Floor 3 opens, and the lift will stop only at ${d.stops[0]} and ${d.stops[1]}. The movers will be busier.`; case 4: return `Tomorrow: ${some}. Floor 4 is still wet.`;
    case 5: return `Tomorrow: ${some}. And ${mid(d.shift.who)} will be loud ${AT[d.shift.busy]}, and rest ${AT[d.shift.rest]}.`; case 6: return `Tomorrow: ${some}. Floor 4 opens. The sky looks bad.`; default: return `Tomorrow: ${some}. Then it’s New Year’s Eve.`;
  }
};

/** Dora's advice. It is always about something that isn't done yet, and names who and why. `on` is the goal it helps with */
export const advice = (s: State): { text: string; on: Goal['k'] | 'done' | 'trips'; who?: Who } => {
  const d = dealOf(s.seed), open = s.goals.filter(g => !isMet(s, g)), has = (k: Goal['k']) => open.find(g => g.k === k); if (s.phase === 'free') return { text: 'The block is yours. Move anyone, any time.', on: 'done' }; if (s.phase !== 'plan') return { text: 'Listen to them.', on: 'done' };
  const sadNow = [...upsetIn(s), ...lonelyIn(s)], areSad = !sadNow.length ? '' : `${cap(names(sadNow, 2))} ${sadNow.length > 1 || sadNow[0] && plural(sadNow[0]) ? 'are' : 'is'}`;
  if (!open.length && sadNow.length) return { text: s.dark && !upsetIn(s).length ? `Two lit windows on every floor! ${areSad} still lonely, and went next door with a candle.` : `The list is done, but ${areSad.replace(/^The /, 'the ')} still ${upsetIn(s).length ? 'unhappy' : 'lonely'}. ${s.trips ? 'Use a trip on that, or s' : 'S'}ay good night.`, on: 'done' };
  if (!open.length) return { text: s.day === LAST ? 'Everyone is home. Light up the block!' : s.dark ? 'Two lit windows on every floor! The rest have gone next door with a candle. Say good night when you’re ready.' : 'List done! Say good night when you’re ready.', on: 'done' }; if (!s.trips) return { text: 'The movers are tired. Sleep on it: they come back tomorrow, and nothing is lost.', on: 'trips' };
  const isAre = (w: Who, one: string, many: string) => plural(w) ? many : one, wants = (w: Who) => FAMILIES[w].likes[d.like[w]]!.t, mad = s.flats.flatMap((w, f) => w ? madAt(s, f).map(by => ({ w, by })) : [])[0], intro = s.did === 0;
  if (intro && s.again > 1) return { text: 'New morning. I’ve made today’s list a bit shorter.', on: open[0].k }; if (intro && s.again) return { text: 'New morning, more trips. Look at who is resting when, then move.', on: open[0].k };
  if (intro && s.day === 2) return { text: 'Thin walls! Loud next to somebody asleep starts a quarrel. Soft wakes nobody. But a neighbour you sleep through can’t cheer you up.', on: 'home' };
  if (intro && s.day === 3) return { text: `Floor 3 is open. The lift only stops at ${d.stops[0]} and ${d.stops[1]}, and old folks can’t climb. Everybody’s hours are in the Notebook.`, on: 'home' };
  if (s.day === 3 && s.did === 1 && s.trips > 0 && !mad) return { text: 'No empty flat where you want one? Drop a family on another, and the two change places. That’s one trip.', on: open[0].k };
  if (s.day === 5 && (intro || mad && (mad.w === d.shift.who || mad.by === d.shift.who) && s.did < 2)) return { text: `${FAMILIES[d.shift.who].name}: “${FAMILIES[d.shift.who].shift}” Loud ${AT[d.shift.busy]} now. Rest ${AT[d.shift.rest]}.`, on: mad && has('calm') ? 'calm' : has('home') ? 'home' : open[0].k, who: d.shift.who };
  if (intro && s.day === 6) return { text: 'No power! Only happy homes make their own light. We need two lit windows on every floor.', on: 'floors' };
  if (mad && (has('calm') || has('happy') || has('floors') || has('glad'))) return { text: `${cap(mid(mad.w))} ${isAre(mad.w, 'rests', 'rest')} ${AT[hourOf(s, mad.w, 'rest')]}, and ${mid(mad.by)} ${isAre(mad.by, 'is', 'are')} loud then. Move one of them.`, on: has('calm') ? 'calm' : open[0].k, who: mad.w };
  const st = stuck(s)[0]; if (has('lift') && st) return { text: `${FAMILIES[st].name} can’t climb. The lift only stops at ${d.stops[0]} and ${d.stops[1]}.`, on: 'lift', who: st };
  const wet = has('leave'); if (wet?.k === 'leave') return { text: `A pipe burst in ${unit(wet.flat)}! Whoever lives there must move.`, on: 'leave' };
  const ask = s.wait.find(w => !told(s, w) && !(shown(s, w, 'busy') && shown(s, w, 'rest')));
  // the second rule, in the plainest case there is today
  const late1 = s.day === 2 && s.did > 0 ? lesson(s).find(([w]) => !s.know[w]?.rest && !(s.flats.includes(w) && happyAt(s, s.flats.indexOf(w)))) : undefined, hot = late1 && (s.goals.some(g => g.k === 'glad' && g.who === late1[0] && !isMet(s, g)) ? 'glad' as const : has('home') ? 'home' as const : has('happy') ? 'happy' as const : undefined);
  if (late1 && hot) { const [w, by] = late1; return { text: `${cap(mid(by))} ${isAre(by, 'is', 'are')} the right sort for ${mid(w)}, at the wrong time: busy ${AT[hourOf(s, by, 'busy')]}. ${cap(mid(w))} ${isAre(w, 'rests', 'rest')} then, and would sleep through it.`, on: hot, who: w }; }
  if (s.wait.length) {
    if (s.day === 1 && s.moves === 0) return { text: 'They’ve told us when they’re busy and when they rest. Now hold and drag them up. Walls, floors and ceilings count as next door. Corners don’t.', on: 'home' };
    if (s.day === 1) return { text: `Who ${isAre(s.wait[0], 'does', 'do')} ${mid(s.wait[0])} need? “${wants(s.wait[0])}” Beside, above or below will do.`, on: 'home', who: s.wait[0] };
    if (ask) { const a = cluesOf(s, ask).ask!; return { text: `${cap(mid(a))} ${isAre(a, 'knows', 'know')} ${mid(ask)}. Click ${mid(a)}, and Enzo will ask.`, on: 'home', who: ask }; }
  }
  if (s.day === FAVOUR && s.favours && s.did < 3 && !s.wait.length) return { text: 'The town council will pay for one thing: carpets, or the lift. Choose the one that helps the most.', on: open[0].k };
  const up = has('above'); if (up?.k === 'above') return { text: `${FAMILIES[up.by].name}: “${askLine(up)}”`, on: 'above', who: up.by };
  const g = has('glad'), sad = g?.k === 'glad' && s.flats.includes(g.who) ? g.who : has('happy') || has('floors') ? residents(s).find(w => !happyAt(s, s.flats.indexOf(w))) : undefined, dim = [1, 2, 3, 4].find(f => litOn(s, f) < 2);
  if (has('floors') && dim) return { text: `Floor ${dim} is too dark. It needs two happy homes, and happy homes need good neighbours.`, on: 'floors' };
  if (sad) { const f = s.flats.indexOf(sad), late = missedBy(s, f)[0], on = g?.k === 'glad' && g.who === sad ? 'glad' as const : has('happy') ? 'happy' as const : open[0].k; return late ? { text: `${cap(mid(late))} would be perfect for ${mid(sad)}, but ${isAre(sad, 'sleeps', 'sleep')} through it. Find someone busy at another hour.`.replace(/but (sleeps?)/, (_, v: string) => `but ${plural(sad) ? 'they' : FAMILIES[sad].short} ${v}`), on, who: sad } : { text: `${FAMILIES[sad].name}: “${wants(sad)}” Who does that?`, on, who: sad }; }
  if (s.wait.length) return { text: `${cap(mid(s.wait[0]))} ${isAre(s.wait[0], 'needs', 'need')} a flat. Check all four sides: left, right, above and below.`, on: 'home', who: s.wait[0] }; return { text: 'One thing left on the list. Think before you move: each move is a trip.', on: open[0].k };
};

export const fresh = (seed = 0): State => ({ v: 4, seed, day: 1, phase: 'plan', t: 0, flats: Array<Who | null>(FLATS).fill(null), wait: [], favours: 0, bought: [], goals: [], trips: -1, allowed: -1, again: 0, did: 0, dark: false, piped: false, glad: {}, tale: {}, bonds: {}, know: {}, nights: 0, moves: 0, best: 0, seen: [], kind: [] });

const GOALS = ['home', 'calm', 'lift', 'glad', 'above', 'happy', 'floors', 'leave'];
/** a save that can be played on from, or null */
export const parseSave = (text: string | null): State | null => {
  try {
    const s = JSON.parse(text ?? '') as State, all = [...(s.flats ?? []), ...(s.wait ?? [])].filter(Boolean) as Who[];
    if (s.v !== 4 || !Number.isInteger(s.seed) || s.seed < 0 || !Array.isArray(s.flats) || s.flats.length !== FLATS || !Array.isArray(s.wait) || !(s.day >= 1 && s.day <= LAST) || !Number.isInteger(s.day)) return null;
    if (all.some(w => !FAMILIES[w]) || new Set(all).size !== all.length || ![s.favours, s.trips, s.allowed].every(Number.isFinite)) return null;
    const due = dealOf(s.seed).days.slice(0, s.day).flat(); if (due.length !== all.length || due.some(w => !all.includes(w))) return null;
    const good = { ...fresh(s.seed), ...s }; if (!['plan', 'evening', 'show', 'free'].includes(good.phase)) return null; if (good.phase === 'show') { good.phase = 'free'; good.goals = []; good.trips = -1; }
    if (!Array.isArray(good.bought) || good.bought.some(i => !ITEMS[i]) || !Array.isArray(good.goals) || good.goals.some(g => !GOALS.includes(g?.k) || g.k === 'above' && g.by !== g.a && g.by !== g.b) || !Array.isArray(good.seen) || !Array.isArray(good.kind)) return null;
    if (Object.values(good.know).some(k => !k || !Array.isArray(k.no)) || Object.values(good.tale).some(q => !q || !FAMILIES[q.by])) return null;
    return good;
  } catch { return null; }
};

// ---- what the music needs to know
export type Song = {
  homes: { who: Who; flat: number; lit: boolean; /** evenings happy: 0 hasn't changed yet, and holds back */ glad: number }[]; sets: { key: string; level: number }[]; rows: { mad: Who; by: Who; trait: Trait }[]; paint: Paint; /** the two uncles from the next block have come down to play chess */ table: boolean; /** 0 to 4, by how many homes are in */ full: number;
  /** the family that has just moved in or is being listened to: it takes the lead, and its duets play at once */
  focus?: Who | null;
};
export const songOf = (s: State, focus?: Who | null): Song => {
  const ls = links(s), rows = new Map<string, { mad: Who; by: Who; trait: Trait }>(); for (const l of ls) for (const [mad, by] of l.mad) if (!rows.has(l.key)) rows.set(l.key, { mad, by, trait: FAMILIES[by].gives[0] });
  const homes = s.flats.flatMap((who, flat) => who ? [{ who, flat, lit: powered(s, flat), glad: s.glad[who] ?? 0 }] : []), on = (f: number) => powered(s, f);
  return { homes, sets: ls.flatMap(l => l.glad.length && !l.mad.length && (on(l.a) || on(l.b)) ? [{ key: l.key, level: (s.bonds[l.key] ?? 0) >= 2 ? 2 : 1 }] : []), rows: [...rows.values()], paint: dealOf(s.seed).paint, table: s.day === LAST && s.phase !== 'plan', full: fullness(homes.length), focus };
};
/** a finished block, for the title and the tests */
export const finished = (seed = 0): State => { const d = dealOf(seed), cast = d.days.flat(); return { ...fresh(seed), day: LAST, phase: 'free', flats: dream(d, 400)!, glad: Object.fromEntries(cast.map(w => [w, 3])) }; };
export { SHOUT, TRAIT };
