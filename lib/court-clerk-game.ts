// Court Clerk (game 133): the rules. Deterministic and DOM-free: the cases are data, a rule-based solver reads only
// the clues a case shows the player, and every wrong gate's line is built from the clue that pointed elsewhere.
// The page (app/court-clerk/page.tsx) animates around this; tests/court-clerk.mjs and the bot drive it directly.

export const SAVE_KEY = 'court-clerk-v1';
export const SAVE_VERSION = 1;
export const MAX_FROWN = 3;

/** a pictogram id: deeds, sounds, culprits, places and a few marks */
export type Pic =
  | 'tray' | 'queue' | 'chope' | 'litter' | 'durian' | 'wheel' | 'phone' | 'samples' | 'fib' | 'rude'
  | 'ring' | 'clatter' | 'yell' | 'stink' | 'blot'
  | 'pigeon' | 'wind' | 'monkey' | 'king' | 'hawker' | 'mrt' | 'bus' | 'market' | 'toast' | 'cat' | 'auntie' | 'clock' | 'tick' | 'ask' | 'ear';
export type Deed = 'tray' | 'queue' | 'chope' | 'litter' | 'durian' | 'phone' | 'samples' | 'rude';
export type Who = 'cat' | 'hawker' | 'cleaner' | 'pigeon' | 'driver' | 'schoolboy' | 'guard' | 'lion';
export interface Witness { who: Who; saw: Pic[]; wrong?: boolean }
export interface Case {
  id: string; day: number; soul: string;
  ledger: Pic[]; blot?: number;
  witnesses: Witness[]; scroll?: Pic[];
  excuse?: Pic[];
  answer: number;
  why: Record<number, string>;
}

export interface Gate { n: number; name: string; short: string; wrong: string; icon: Pic; opens: number }
export const GATES: Gate[] = [
  { n: 1, name: 'Court of Trays', short: 'Trays', wrong: 'left a tray on the table', icon: 'tray', opens: 1 },
  { n: 2, name: 'Court of Queues', short: 'Queues', wrong: 'cut a queue', icon: 'queue', opens: 1 },
  { n: 3, name: 'Court of Chope', short: 'Chope', wrong: 'reserved a seat with a tissue packet', icon: 'chope', opens: 2 },
  { n: 4, name: 'Court of Litter', short: 'Litter', wrong: 'dropped litter', icon: 'litter', opens: 3 },
  { n: 5, name: 'Court of Durians', short: 'Durians', wrong: 'brought a durian on the MRT', icon: 'durian', opens: 4 },
  { n: 6, name: 'The Wheel', short: 'Wheel', wrong: 'did nothing wrong: back up to the living', icon: 'wheel', opens: 5 },
  { n: 7, name: 'Court of Loud Phones', short: 'Phones', wrong: 'a speaker-phone call on the bus', icon: 'phone', opens: 6 },
  { n: 8, name: 'Court of Free Samples', short: 'Samples', wrong: 'took every free sample', icon: 'samples', opens: 7 },
  { n: 9, name: 'Court of Fibs', short: 'Fibs', wrong: 'lied to the court about which deed', icon: 'fib', opens: 8 },
  { n: 10, name: 'Court of Rude Words', short: 'Rude', wrong: 'scolded the hawker auntie', icon: 'rude', opens: 8 },
];
export const WHEEL = 6, FIBS = 9;
const DEED_GATE: Record<Deed, number> = { tray: 1, queue: 2, chope: 3, litter: 4, durian: 5, phone: 7, samples: 8, rude: 10 };
const GATE_DEED: Record<number, Deed> = Object.fromEntries(Object.entries(DEED_GATE).map(([d, g]) => [g, d])) as Record<number, Deed>;
/** sounds and smells a witness can report, and the deed each one means */
export const SENSE: Partial<Record<Pic, Deed>> = { ring: 'phone', clatter: 'tray', yell: 'rude', stink: 'durian' };
export const CULPRITS: Partial<Record<Pic, string>> = { pigeon: 'a pigeon', wind: 'the wind', monkey: 'a cheeky monkey', king: 'the King himself' };
export const deedOf = (p: Pic): Deed | null => (p in DEED_GATE ? (p as Deed) : SENSE[p] ?? null);
export const gateOfDeed = (d: Deed) => DEED_GATE[d];

const BARE: Record<Deed, string> = { tray: 'leave a tray on the table', queue: 'cut the queue', chope: 'chope a seat with a tissue packet', litter: 'drop litter', durian: 'bring a durian on the MRT', phone: 'make a speaker-phone call on the bus', samples: 'take every free sample', rude: 'scold the hawker auntie' };
const PAST: Record<Deed, string> = { tray: 'left a tray on the table', queue: 'cut the queue', chope: 'choped a seat with a tissue packet', litter: 'dropped litter', durian: 'brought a durian on the MRT', phone: 'made a speaker-phone call on the bus', samples: 'took every free sample', rude: 'scolded the hawker auntie' };
const ING: Record<Deed, string> = { tray: 'leaving a tray on the table', queue: 'cutting the queue', chope: 'choping a seat with a tissue packet', litter: 'dropping litter', durian: 'bringing a durian on the MRT', phone: 'making a speaker-phone call on the bus', samples: 'taking every free sample', rude: 'scolding the hawker auntie' };
const NOUN: Record<Deed, string> = { tray: 'a tray left on the table', queue: 'a queue cut', chope: 'a seat choped with tissue', litter: 'litter dropped', durian: 'a durian on the MRT', phone: 'a loud phone call', samples: 'every free sample taken', rude: 'scolding the hawker auntie' };
const HEARD: Partial<Record<Pic, string>> = { ring: 'a phone blaring on speaker', clatter: 'a tray clatter as it was left behind', yell: 'someone scolding the hawker auntie', stink: 'durian on the MRT' };

export interface Soul { id: string; name: string; he: 'he' | 'she'; sheet: string; row: number }
export const SOULS: Record<string, Soul> = {
  auntie: { id: 'auntie', name: 'Auntie Lim', he: 'she', sheet: 'soulA', row: 0 },
  uncle: { id: 'uncle', name: 'Uncle Tan', he: 'he', sheet: 'soulA', row: 1 },
  student: { id: 'student', name: 'Mei Ling', he: 'she', sheet: 'soulB', row: 0 },
  rider: { id: 'rider', name: 'Ah Huat the rider', he: 'he', sheet: 'soulB', row: 1 },
  office: { id: 'office', name: 'Ms Goh', he: 'she', sheet: 'soulC', row: 0 },
  grandpa: { id: 'grandpa', name: 'Ah Gong Seah', he: 'he', sheet: 'soulC', row: 1 },
  teen: { id: 'teen', name: 'Darren', he: 'he', sheet: 'soulD', row: 0 },
  salaryman: { id: 'salaryman', name: 'Mr Ong', he: 'he', sheet: 'soulD', row: 1 },
  mum: { id: 'mum', name: 'Mrs Rao', he: 'she', sheet: 'soulE', row: 0 },
  kopi: { id: 'kopi', name: 'Uncle Kopi', he: 'he', sheet: 'soulE', row: 1 },
  jogger: { id: 'jogger', name: 'Auntie Siti', he: 'she', sheet: 'soulF', row: 0 },
  nsman: { id: 'nsman', name: 'Recruit Wei Jie', he: 'he', sheet: 'soulF', row: 1 },
  trishaw: { id: 'trishaw', name: 'Trishaw Uncle Ali', he: 'he', sheet: 'soulG', row: 0 },
  king: { id: 'king', name: 'The King', he: 'he', sheet: 'soulG', row: 1 },
};
export const WITNESS_NAMES: Record<Who, string> = { cat: 'cat', hawker: 'hawker uncle', cleaner: 'cleaner auntie', pigeon: 'pigeon', driver: 'bus driver', schoolboy: 'schoolboy', guard: 'security guard', lion: 'temple lion' };

export interface Day { n: number; title: string; teach: string; gates: number[]; cases: number }
export const DAYS: Day[] = [
  { n: 1, title: 'The ledger', teach: 'Each soul\'s ledger shows what they did. Match the deed to the gate with the same picture, then Stamp.', gates: [1, 2], cases: 3 },
  { n: 2, title: 'The ink blot', teach: 'An ink blot hides the deed. Click a witness statue to see what it saw.', gates: [3], cases: 3 },
  { n: 3, title: 'Enzo\'s scroll', teach: 'Send Enzo: he runs to the scene and brings back a scroll. The scroll is always true.', gates: [4], cases: 4 },
  { n: 4, title: 'Witnesses disagree', teach: 'Two witnesses tell different stories. One is wrong: Enzo\'s scroll shows who.', gates: [5], cases: 4 },
  { n: 5, title: 'The wrong soul', teach: 'If the scroll shows someone else did the deed, the soul is innocent: send them to The Wheel.', gates: [6], cases: 4 },
  { n: 6, title: 'Heard, not seen', teach: 'A witness may have only heard or smelled it. A ringtone means a loud phone.', gates: [7], cases: 4 },
  { n: 7, title: 'Two deeds', teach: 'Two deeds on one page: send the soul for the one Enzo\'s scroll caught them doing.', gates: [8], cases: 4 },
  { n: 8, title: 'The excuse', teach: 'Now souls speak up. If a clue shows the excuse is a fib, send them to the Court of Fibs.', gates: [9, 10], cases: 5 },
  { n: 9, title: 'Busy night', teach: 'Everything at once. Take your time: only a wrong stamp makes the King frown.', gates: [], cases: 5 },
  { n: 10, title: 'The kaya toast', teach: 'The King\'s own kaya toast has gone missing. Follow the clues, wherever they lead.', gates: [], cases: 3 },
];
export const openGates = (day: number) => GATES.filter((g) => g.opens <= day).map((g) => g.n);

/** the comic sentence for each court: a sound plays and one of these lines shows */
export const SENTENCES: Record<number, string[]> = {
  1: ['Sixty years of clearing trays at Old Airport Road.', 'Tray return duty at every food court in Tampines.', 'Stacking trays until the stack touches the moon.'],
  2: ['To the back of the longest queue in the underworld. Take a number.', 'Queueing for chicken rice. Forever. Behind everyone.', 'Ushering queues at the Christmas lights, very politely.'],
  3: ['Folding ten thousand tissue packets for other people\'s seats.', 'Saving seats for everyone else. Only everyone else.', 'Chope duty: one tissue packet per ghost, with a smile.'],
  4: ['Sweeping East Coast Park with a very small broom.', 'Picking up every wrapper the wind ever blew.', 'Litter-picking at the void deck. Bring a hat.'],
  5: ['Riding the Circle Line hugging a durian, in reverse.', 'Opening durians for the whole court. Gloves provided.', 'Ten stops on the MRT with the windows painted shut and a durian.'],
  6: ['Back up to the living! Go and have a nice kopi.', 'Sent back home with an apology and a curry puff.', 'Up the lotus wheel and back to the HDB block, all clear.'],
  7: ['Answering every speaker-phone call in the underworld.', 'Bus duty: whispering the stop names, very softly.', 'Holding the hold music for a hundred years.'],
  8: ['Handing out free samples to every ghost in the queue.', 'Supermarket sample duty, one toothpick each.', 'Tasting nothing. Serving everything.'],
  9: ['Writing "I will not tell fibs" on the big chalkboard.', 'Telling the truth to a very patient tortoise.', 'Saying sorry to every witness, one by one.'],
  10: ['Serving kopi to the hawker auntie, with a bow, every morning.', 'Saying thank you to every hawker in Singapore.', 'Learning to say "please" in all four languages.'],
};

// ---------------------------------------------------------------------------------------------------------------- cases

type Raw = Omit<Case, 'why'>;
const C = (id: string, day: number, soul: string, ledger: Pic[], answer: number, o: Partial<Raw> = {}): Raw => ({ id, day, soul, ledger, witnesses: [], answer, ...o });
const W = (who: Who, saw: Pic[], wrong?: boolean): Witness => (wrong ? { who, saw, wrong } : { who, saw });

const RAW: Raw[] = [
  // day 1: the ledger only
  C('1-1', 1, 'auntie', ['hawker', 'tray'], 1),
  C('1-2', 1, 'teen', ['bus', 'queue'], 2),
  C('1-3', 1, 'grandpa', ['hawker', 'tray'], 1),
  // day 2: an ink blot hides the deed, a witness saw it
  C('2-1', 2, 'student', ['hawker', 'chope'], 3, { blot: 1, witnesses: [W('cat', ['chope'])] }),
  C('2-2', 2, 'salaryman', ['bus', 'queue'], 2, { blot: 1, witnesses: [W('driver', ['queue'])] }),
  C('2-3', 2, 'mum', ['hawker', 'tray'], 1, { blot: 1, witnesses: [W('cleaner', ['tray'])] }),
  // day 3: Enzo's scroll
  C('3-1', 3, 'rider', ['market', 'litter'], 4, { blot: 1, scroll: ['litter'] }),
  C('3-2', 3, 'grandpa', ['hawker', 'chope'], 3, { blot: 1, witnesses: [W('hawker', ['chope'])], scroll: ['chope'] }),
  C('3-3', 3, 'jogger', ['bus', 'litter'], 4, { blot: 1, witnesses: [W('schoolboy', ['litter'])], scroll: ['litter'] }),
  C('3-4', 3, 'kopi', ['hawker', 'tray'], 1, { scroll: ['tray'] }),
  // day 4: two witnesses disagree, the scroll says who is right
  C('4-1', 4, 'office', ['mrt', 'durian'], 5, { blot: 1, witnesses: [W('guard', ['durian']), W('pigeon', ['litter'], true)], scroll: ['durian'] }),
  C('4-2', 4, 'nsman', ['hawker', 'queue'], 2, { blot: 1, witnesses: [W('cat', ['tray'], true), W('hawker', ['queue'])], scroll: ['queue'] }),
  C('4-3', 4, 'teen', ['mrt', 'litter'], 4, { blot: 1, witnesses: [W('schoolboy', ['litter']), W('cleaner', ['durian'], true)], scroll: ['litter'] }),
  C('4-4', 4, 'auntie', ['hawker', 'chope'], 3, { blot: 1, witnesses: [W('cleaner', ['tray'], true), W('cat', ['chope'])], scroll: ['chope'] }),
  // day 5: the mistaken soul: someone else did it
  C('5-1', 5, 'uncle', ['hawker', 'litter'], 6, { scroll: ['litter', 'pigeon'] }),
  C('5-2', 5, 'rider', ['mrt', 'durian'], 5, { witnesses: [W('guard', ['durian'])], scroll: ['durian'] }),
  C('5-3', 5, 'student', ['hawker', 'tray'], 6, { witnesses: [W('cat', ['tray'])], scroll: ['tray', 'monkey'] }),
  C('5-4', 5, 'salaryman', ['bus', 'queue'], 2, { blot: 1, witnesses: [W('driver', ['queue']), W('schoolboy', ['chope'], true)], scroll: ['queue'] }),
  // day 6: heard, not seen
  C('6-1', 6, 'office', ['bus', 'phone'], 7, { blot: 1, witnesses: [W('driver', ['ear', 'ring'])] }),
  C('6-2', 6, 'kopi', ['hawker', 'tray'], 1, { blot: 1, witnesses: [W('cleaner', ['ear', 'clatter'])] }),
  C('6-3', 6, 'jogger', ['mrt', 'durian'], 5, { blot: 1, witnesses: [W('lion', ['stink'])] }),
  C('6-4', 6, 'teen', ['bus', 'phone'], 7, { blot: 1, witnesses: [W('driver', ['ear', 'ring']), W('guard', ['litter'], true)], scroll: ['phone'] }),
  // day 7: two deeds on one page
  C('7-1', 7, 'mum', ['market', 'samples', 'queue'], 8, { scroll: ['samples'] }),
  C('7-2', 7, 'nsman', ['hawker', 'tray', 'chope'], 3, { scroll: ['chope'] }),
  C('7-3', 7, 'auntie', ['market', 'samples', 'litter'], 4, { witnesses: [W('cleaner', ['litter'])], scroll: ['litter'] }),
  C('7-4', 7, 'trishaw', ['mrt', 'durian', 'phone'], 7, { scroll: ['phone'] }),
  // day 8: the soul's excuse
  C('8-1', 8, 'uncle', ['hawker', 'queue'], 9, { blot: 1, witnesses: [W('cat', ['queue'])], excuse: ['tray'] }),
  C('8-2', 8, 'rider', ['hawker', 'rude'], 10, { blot: 1, witnesses: [W('hawker', ['rude'])], excuse: ['rude'] }),
  C('8-3', 8, 'office', ['bus', 'phone'], 9, { blot: 1, witnesses: [W('driver', ['ear', 'ring'])], excuse: ['wheel'] }),
  C('8-4', 8, 'student', ['market', 'samples'], 8, { blot: 1, witnesses: [W('guard', ['samples'])], scroll: ['samples'], excuse: ['samples'] }),
  C('8-5', 8, 'salaryman', ['hawker', 'rude'], 10, { witnesses: [W('hawker', ['ear', 'yell'])] }),
  // day 9: busy night
  C('9-1', 9, 'jogger', ['mrt', 'durian'], 5, { blot: 1, witnesses: [W('lion', ['stink']), W('pigeon', ['litter'], true)], scroll: ['durian'] }),
  C('9-2', 9, 'teen', ['bus', 'phone'], 6, { scroll: ['phone', 'monkey'] }),
  C('9-3', 9, 'grandpa', ['market', 'samples', 'tray'], 9, { scroll: ['tray'], excuse: ['samples'] }),
  C('9-4', 9, 'mum', ['hawker', 'rude'], 10, { blot: 1, witnesses: [W('hawker', ['ear', 'yell'])] }),
  C('9-5', 9, 'kopi', ['hawker', 'chope'], 3, { witnesses: [W('cat', ['chope'])], scroll: ['chope'], excuse: ['chope'] }),
  // day 10: the King's kaya toast
  C('10-1', 10, 'auntie', ['toast', 'samples'], 6, { scroll: ['samples', 'king'] }),
  C('10-2', 10, 'nsman', ['toast', 'litter'], 6, { blot: 1, witnesses: [W('cleaner', ['litter'])], scroll: ['litter', 'king'] }),
  C('10-3', 10, 'king', ['toast', 'samples'], 9, { blot: 1, witnesses: [W('lion', ['samples'])], scroll: ['samples'], excuse: ['wheel'] }),
];

// --------------------------------------------------------------------------------------------------------------- solver

/** the clues a player can see once every action of that day has been taken: no blot, no `wrong` flags */
export interface Shown { ledger: Pic[]; witnesses: { who: Who; saw: Pic[] }[]; scroll: Pic[] | null; excuse: Pic[] | null }
export function shown(c: Raw, day = c.day): Shown {
  return {
    ledger: c.ledger.filter((_, i) => i !== c.blot),
    witnesses: day >= 2 ? c.witnesses.map((w) => ({ who: w.who, saw: [...w.saw] })) : [],
    scroll: day >= 3 && c.scroll ? [...c.scroll] : null,
    excuse: day >= 8 && c.excuse ? [...c.excuse] : null,
  };
}

type Src = { kind: 'ledger' } | { kind: 'witness'; who: Who; heard: boolean };
interface Claim { deed: Deed; src: Src }
interface Read { claims: Claim[]; own: Deed | null; culprit: { deed: Deed; by: Pic } | null; excuse: Deed | 'none' | null }
function read(s: Shown): Read {
  const claims: Claim[] = [];
  for (const p of s.ledger) { const d = deedOf(p); if (d) claims.push({ deed: d, src: { kind: 'ledger' } }); }
  for (const w of s.witnesses) for (const p of w.saw) { const d = deedOf(p); if (d) claims.push({ deed: d, src: { kind: 'witness', who: w.who, heard: !!SENSE[p] } }); }
  let own: Deed | null = null, culprit: Read['culprit'] = null;
  if (s.scroll) {
    const d = s.scroll.map(deedOf).find(Boolean) ?? null, by = s.scroll.find((p) => p in CULPRITS) ?? null;
    if (d && by) culprit = { deed: d, by }; else if (d) own = d;
  }
  let excuse: Read['excuse'] = null;
  if (s.excuse) excuse = s.excuse.includes('wheel') ? 'none' : (s.excuse.map(deedOf).find(Boolean) ?? null);
  return { claims, own, culprit, excuse };
}

/** why a hypothesis fails: the clue that rules it out (null = consistent) */
type Fail = { by: 'scroll-own' | 'scroll-culprit' | 'claim' | 'support' | 'excuse' | 'no-excuse' | 'excuse-true'; claim?: Claim; deed?: Deed } | null;
function checkDeed(r: Read, D: Deed, useExcuse: boolean): Fail {
  if (r.own && r.own !== D) return { by: 'scroll-own', deed: r.own };
  if (r.culprit && r.culprit.deed === D) return { by: 'scroll-culprit' };
  for (const c of r.claims) {
    const explained = c.deed === D || (r.culprit && r.culprit.deed === c.deed) || (r.own === D);
    if (!explained) return { by: 'claim', claim: c, deed: c.deed };
  }
  if (!r.claims.some((c) => c.deed === D) && r.own !== D) return { by: 'support' };
  if (useExcuse && r.excuse && r.excuse !== D) return { by: 'excuse' };
  return null;
}
function checkWheel(r: Read): Fail {
  if (r.own) return { by: 'scroll-own', deed: r.own };
  for (const c of r.claims) if (!(r.culprit && r.culprit.deed === c.deed)) return { by: 'claim', claim: c, deed: c.deed };
  if (!r.culprit) return { by: 'support' };
  if (r.excuse && r.excuse !== 'none') return { by: 'excuse' };
  return null;
}
/** the deed the evidence points at, ignoring the excuse (for the fib check) */
function truth(r: Read): Deed | null {
  const ds = (Object.keys(DEED_GATE) as Deed[]).filter((d) => !checkDeed(r, d, false));
  return ds.length === 1 ? ds[0] : null;
}
function checkFibs(r: Read): Fail {
  if (!r.excuse) return { by: 'no-excuse' };
  const t = truth(r);
  if (!t) return { by: 'support' };
  if (r.excuse === t) return { by: 'excuse-true', deed: t };
  return null;
}
function check(r: Read, g: number): Fail {
  if (g === WHEEL) return checkWheel(r);
  if (g === FIBS) return checkFibs(r);
  return checkDeed(r, GATE_DEED[g], true);
}

/** the open gates consistent with every clue the player can see. A fair case has exactly one, its answer. */
export function solve(c: Raw, day = c.day): number[] {
  const r = read(shown(c, day));
  return openGates(day).filter((g) => !check(r, g));
}

// ------------------------------------------------------------------------------------------------------ the wrong lines

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
function clueLine(r: Read, c: Claim, s: Soul): string {
  const him = s.he === 'he' ? 'him' : 'her';
  if (c.src.kind === 'ledger') return `The ledger says ${s.he} ${PAST[c.deed]}`;
  const who = WITNESS_NAMES[c.src.who];
  if (c.src.heard) return `The ${who} ${c.deed === 'durian' ? 'smelled' : 'heard'} ${HEARD[(Object.keys(SENSE) as Pic[]).find((p) => SENSE[p] === c.deed)!]}`;
  return `The ${who} saw ${him} ${BARE[c.deed]}`;
}
/** the strongest clue for the answer: the scroll, then a witness who agrees with it, then the ledger */
function bestFor(r: Read, s: Soul, answer: number, sh: Shown): string {
  const him = s.he === 'he' ? 'him' : 'her';
  if (answer === WHEEL && r.culprit) return `Enzo's scroll shows it was ${CULPRITS[r.culprit.by]} who ${PAST[r.culprit.deed]}, not ${him}`;
  const d = answer === FIBS ? truth(r) : GATE_DEED[answer];
  if (r.own && r.own === d) return `Enzo's scroll shows ${him} ${ING[d]}`;
  const c = r.claims.find((x) => x.deed === d && x.src.kind === 'witness') ?? r.claims.find((x) => x.deed === d);
  if (c) return clueLine(r, c, s);
  return `The ${sh.witnesses.length ? 'witness' : 'ledger'} points elsewhere`;
}
export function whyLine(c: Raw, g: number, day = c.day): string {
  const s = SOULS[c.soul], sh = shown(c, day), r = read(sh), f = check(r, g), gate = GATES[g - 1];
  const him = s.he === 'he' ? 'him' : 'her', He = cap(s.he);
  const hd = `The ${gate.name.replace(/^The /, '')} sends ${him} back.`;
  if (!f) return '';
  const D = GATE_DEED[g];
  if (g === WHEEL) {
    if (f.by === 'scroll-own') return `${hd} Enzo's scroll shows ${him} ${ING[f.deed!]}, so ${s.he} did do something.`;
    if (f.by === 'claim') return `${hd} ${clueLine(r, f.claim!, s)}, and no clue clears ${him}.`;
    return `${hd} ${bestFor(r, s, c.answer, sh)}.`;
  }
  if (g === FIBS) {
    if (f.by === 'no-excuse') return `${hd} ${He} told no fib: ${bestFor(r, s, c.answer, sh).replace(/^The/, 'the').replace(/^Enzo/, 'Enzo')}.`;
    if (f.by === 'excuse-true') return `${hd} ${He} told the truth: ${bestFor(r, s, c.answer, sh).replace(/^The/, 'the')} too.`;
    return `${hd} ${bestFor(r, s, c.answer, sh)}.`;
  }
  switch (f.by) {
    case 'scroll-own': return `${hd} Enzo's scroll shows ${him} ${ING[f.deed!]}, not ${ING[D]}.`;
    case 'scroll-culprit': return `${hd} Enzo's scroll shows it was ${CULPRITS[r.culprit!.by]}, not ${him}: ${s.he} is innocent.`;
    case 'claim': {
      const cl = f.claim!, line = clueLine(r, cl, s);
      if (cl.src.kind === 'witness' && cl.src.heard) return `${hd} ${line}: ${NOUN[cl.deed]}, not ${NOUN[D]}.`;
      return `${hd} ${line}, not ${cl.src.kind === 'ledger' ? PAST[D] : BARE[D]}.`;
    }
    case 'excuse': {
      if (r.excuse === 'none') return `${hd} ${He} says ${s.he} did nothing, but ${bestFor(r, s, c.answer, sh).replace(/^The/, 'the')}: that's a fib!`;
      return `${hd} ${He} says ${s.he} ${PAST[r.excuse as Deed]}, but ${bestFor(r, s, c.answer, sh).replace(/^The/, 'the')}: that's a fib!`;
    }
    default:
      if (c.answer === WHEEL) return `${hd} ${bestFor(r, s, c.answer, sh)}: ${s.he} did nothing wrong.`;
      return `${hd} ${bestFor(r, s, c.answer, sh)}, not ${ING[D]}.`;
  }
}

function build(raw: Raw): Case {
  const why: Record<number, string> = {};
  for (const g of openGates(raw.day)) if (g !== raw.answer) why[g] = whyLine(raw, g);
  return { ...raw, why };
}
export const CASES: Case[] = RAW.map(build);
export const casesFor = (day: number) => CASES.filter((c) => c.day === day);

/** what the excuse says, in words */
export function excuseLine(c: Case): string {
  if (!c.excuse) return '';
  if (c.excuse.includes('wheel')) return c.soul === 'king' ? '"Me? I did nothing! It must have been a ghost."' : '"I did nothing wrong, honest!"';
  const d = c.excuse.map(deedOf).find(Boolean) as Deed;
  return `"It was only ${{ tray: 'a tray I forgot', queue: 'a tiny queue cut', chope: 'a tissue packet on a seat', litter: 'one little wrapper', durian: 'a small durian', phone: 'one phone call', samples: 'a few free samples', rude: 'a few cross words' }[d]}, I promise!"`;
}
/** one short line telling what a witness bubble shows (for screen readers and the caption) */
export function witnessLine(w: Witness, s: Soul): string {
  const d = w.saw.map(deedOf).find(Boolean) as Deed;
  const sense = w.saw.find((p) => SENSE[p]);
  if (sense) return `The ${WITNESS_NAMES[w.who]} ${SENSE[sense] === 'durian' ? 'smelled' : 'heard'} ${HEARD[sense]}.`;
  return `The ${WITNESS_NAMES[w.who]} saw ${s.he === 'he' ? 'him' : 'her'} ${BARE[d]}.`;
}
export function scrollLine(c: Case): string {
  if (!c.scroll) return 'Enzo found nothing new at the scene.';
  const s = SOULS[c.soul], d = c.scroll.map(deedOf).find(Boolean) as Deed, by = c.scroll.find((p) => p in CULPRITS);
  if (by) return `The scroll shows it was ${CULPRITS[by]} ${ING[d]}, not ${s.name}!`;
  return `The scroll shows ${s.name} ${ING[d]}.`;
}

// ---------------------------------------------------------------------------------------------------------------- state

export type Phase = 'case' | 'right' | 'wrong' | 'adjourned' | 'dayDone';
export interface Verdict { ok: boolean; gate: number; line: string; sentence: string }
export interface Clerk {
  day: number; ci: number; frown: number; wrongs: number;
  asked: boolean[]; scroll: boolean; pick: number | null; phase: Phase; last: Verdict | null; sent: number;
}
export function startDay(day: number): Clerk {
  if (!DAYS[day - 1]) throw new Error('no day ' + day);
  return { day, ci: 0, frown: 0, wrongs: 0, asked: casesFor(day)[0].witnesses.map(() => false), scroll: false, pick: null, phase: 'case', last: null, sent: 0 };
}
export const current = (s: Clerk) => casesFor(s.day)[s.ci];
export const canAsk = (s: Clerk) => s.day >= 2;
export const canSendEnzo = (s: Clerk) => s.day >= 3;
export const showsExcuse = (s: Clerk) => s.day >= 8 && !!current(s)?.excuse;

/** click a witness: its bubble shows */
export function ask(s: Clerk, i: number): boolean {
  const c = current(s);
  if (s.phase !== 'case' || !canAsk(s) || !c.witnesses[i]) return false;
  s.asked[i] = true; return true;
}
/** Send Enzo: he comes back with the scroll (or a shrug if there is nothing to find) */
export function sendEnzo(s: Clerk): boolean {
  if (s.phase !== 'case' || !canSendEnzo(s)) return false;
  s.scroll = true; return true;
}
export function pick(s: Clerk, g: number): boolean {
  if (s.phase !== 'case' || !openGates(s.day).includes(g)) return false;
  s.pick = g; return true;
}
/** Stamp: send the soul through the picked gate */
export function stamp(s: Clerk): Verdict | null {
  if (s.phase !== 'case' || s.pick == null) return null;
  const c = current(s), g = s.pick, n = s.sent++;
  if (g === c.answer) {
    const lines = SENTENCES[g];
    s.last = { ok: true, gate: g, line: `${GATES[g - 1].name}: ${SOULS[c.soul].name} goes through.`, sentence: lines[n % lines.length] };
    s.phase = 'right';
  } else {
    s.frown++; s.wrongs++;
    s.last = { ok: false, gate: g, line: c.why[g], sentence: '' };
    s.phase = s.frown >= MAX_FROWN ? 'adjourned' : 'wrong';
  }
  s.pick = null;
  return s.last;
}
/** after a verdict: the next case, back to the same case, or the day again after an adjournment */
export function next(s: Clerk): void {
  if (s.phase === 'right') {
    s.ci++;
    if (s.ci >= casesFor(s.day).length) { s.phase = 'dayDone'; return; }
    s.asked = current(s).witnesses.map(() => false); s.scroll = false; s.phase = 'case'; s.last = null;
  } else if (s.phase === 'wrong') { s.phase = 'case'; s.last = null; }
  else if (s.phase === 'adjourned') Object.assign(s, startDay(s.day));
}
export const starEarned = (s: Clerk) => s.phase === 'dayDone' && s.wrongs === 0;

// ----------------------------------------------------------------------------------------------------------------- save

export interface Save { v: number; done: number[]; stars: number[]; sound: boolean }
export const freshSave = (): Save => ({ v: SAVE_VERSION, done: [], stars: [], sound: true });
export function parseSave(raw: string | null | undefined): Save {
  try {
    if (!raw) return freshSave();
    const o = JSON.parse(raw);
    if (!o || o.v !== SAVE_VERSION || !Array.isArray(o.done) || !Array.isArray(o.stars)) return freshSave();
    const ok = (a: unknown[]) => [...new Set(a.filter((n): n is number => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= DAYS.length))].sort((a, b) => a - b);
    return { v: SAVE_VERSION, done: ok(o.done), stars: ok(o.stars).filter((n) => o.done.includes(n)), sound: o.sound !== false };
  } catch { return freshSave(); }
}
export function finishDay(save: Save, s: Clerk): Save {
  if (s.phase !== 'dayDone') return save;
  const done = [...new Set([...save.done, s.day])].sort((a, b) => a - b);
  const stars = starEarned(s) ? [...new Set([...save.stars, s.day])].sort((a, b) => a - b) : save.stars;
  return { ...save, done, stars };
}
/** day n opens once day n-1 is done */
export const dayOpen = (save: Save, n: number) => n === 1 || save.done.includes(n - 1);
