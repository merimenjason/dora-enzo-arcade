// Takraw · Daily rally: one fixed match a day, picked from the Singapore date. Everything here is pure: it takes the
// time (ms since the epoch) or an SG date string ('YYYY-MM-DD'), never reads the clock, so the tests can stand
// anywhere in time. The engine (lib/takraw-game.ts) plays the match and books it with `recordDay`; the page
// (app/takraw/daily.tsx) draws the card and the result.
import { ALL_CLUBS, CLUBS, HINT, type Club, type VenueId } from './takraw-data.js';

/** Singapore is UTC+8 all year, so the day rolls over at 16:00 UTC */
export const SG_OFFSET = 8 * 3600e3;
const DAY = 864e5;
/** a game to 11, win by two, capped at 13 (the night league's 21/25, shortened) */
export const DAILY_TARGET = 11, DAILY_CAP = 13;
/** the paid go's bonuses, on top of the usual 2 coins a point: a win, a loss, the day's goal */
export const DAILY_WIN = 8, DAILY_LOSS = 3, DAILY_GOAL = 5;
/** Champions Daily (endgame, unlocked once the SEA Games are won): Seasons 3–9 clubs, arenas and pro goals */
export const CHAMP_OPENS = 'gaur';
export const CHAMP_WIN = 12, CHAMP_LOSS = 5, CHAMP_GOAL = 8;
export type DailyTier = 'standard' | 'champions';
/** Uncle Lim at 10 all */
export const DAILY_DEUCE = ['Ten all. Must win by two!'];

/* ---------- dates ---------- */
/** the SG date ('YYYY-MM-DD') at a moment */
export const sgDate = (ms: number) => new Date(ms + SG_OFFSET).toISOString().slice(0, 10);
const utc = (date: string) => Date.parse(date + 'T00:00:00Z');
export const addDays = (date: string, n: number) => new Date(utc(date) + n * DAY).toISOString().slice(0, 10);
/** the moment the next SG day starts (SG midnight), in ms */
export const nextOpenAt = (ms: number) => utc(addDays(sgDate(ms), 1)) - SG_OFFSET;
/** 0 Sunday … 6 Saturday */
export const weekday = (date: string) => new Date(utc(date)).getUTCDay();
export const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
/** dd-mm-yyyy, the house style */
export const fmtDate = (date: string) => date.split('-').reverse().join('-');
const isDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && sgDate(utc(v) - SG_OFFSET) === v;
/** "5 h 12 min", "12 min 30 s", "40 s" until `at` */
export function countdown(ms: number, at: number) {
  const s = Math.max(0, Math.ceil((at - ms) / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
  return h ? `${h} h ${m} min` : m ? `${m} min ${s % 60} s` : `${s} s`;
}

/* ---------- today's match ---------- */
/** the day's goal: a coach's-challenge kind (a stats-sheet number, a set kind or the winning margin), scaled for 11 */
export interface DailyGoal { stat: string; n: number; txt: string; short: string }
/** frozen lists, so later content (more clubs, courts or goals) never changes a day that is already set */
export const DAILY_CLUBS = ['monitor', 'otter', 'macaque', 'hornbill', 'mousedeer', 'pangolin'];
export const DAILY_SUNDAY = 'gecko';
export const DAILY_VENUES: VenueId[] = ['home', 'voiddeck', 'hall'];
export const DAILY_GOALS: DailyGoal[] = [
  { stat: 'drops', n: 2, txt: `Play 2 soft drops: ${HINT.drop}.`, short: '2 soft drops' },
  { stat: 'stuffs', n: 1, txt: 'Stuff one of their spikes: block it straight back down.', short: 'a stuff block' },
  { stat: 'margin', n: 7, txt: 'Win by 7 or more.', short: 'win by 7' },
  { stat: 'aces', n: 3, txt: 'Serve 3 aces.', short: '3 aces' },
  { stat: 'gunting', n: 1, txt: 'Land a Gunting: five perfect touches fill the Sepak meter, then spike.', short: 'a Gunting' },
  { stat: 'longest', n: 14, txt: 'Play a rally of 14 touches (both sides count).', short: 'a 14-touch rally' },
  { stat: 'perfect', n: 12, txt: 'Make 12 perfect touches: stand in the gold middle of the ring.', short: '12 perfect touches' },
  { stat: 'quick', n: 3, txt: `Play 3 quick sets: ${HINT.quick}.`, short: '3 quick sets' },
  { stat: 'high', n: 3, txt: `Play 3 high sets: ${HINT.high}.`, short: '3 high sets' },
];
export interface Daily { date: string; club: Club; venue: VenueId; goal: DailyGoal; seed: number; tier?: DailyTier }

/** frozen Champions Daily pools (Seasons 3–9 clubs, venues, and pro goals achievable against every club & roof) */
export const CHAMP_CLUBS = [
  'boar', 'colugo', 'heron', 'tarsier', 'tiger', 'orangutan', 'siamese',
  'junglefowl', 'hawksbill', 'leopardcat', 'peacock', 'tanuki', 'redpanda',
  'waterdeer', 'sunbear', 'hedgehog', 'snowleopard', 'persian', 'elephant',
  'saola', 'komodo', 'douc', 'gaur', 'markhor', 'loris', 'goldmonkey', 'snowmonkey',
];
export const CHAMP_VENUES: VenueId[] = [
  'stadium', 'kuching', 'bangkok', 'ubin', 'kusu', 'tekong', 'sentosa',
  'tampines', 'ocbc', 'chiangmai', 'expo', 'national', 'nagoya', 'igarena',
];
export const CHAMP_GOALS: DailyGoal[] = [
  { stat: 'kudas', n: 3, txt: `Serve 3 kuda serves: ${HINT.kuda}.`, short: '3 kuda serves' },
  { stat: 'dives', n: 2, txt: `Make 2 dive saves: ${HINT.dive}.`, short: '2 dive saves' },
  { stat: 'dblocks', n: 2, txt: `Stuff 2 spikes with the double block: ${HINT.dblock}.`, short: '2 double blocks' },
  { stat: 'stuffs', n: 2, txt: 'Stuff 2 of their spikes straight back down.', short: '2 stuff blocks' },
  { stat: 'drops', n: 2, txt: `Play 2 soft drops: ${HINT.drop}.`, short: '2 soft drops' },
  { stat: 'gunting', n: 1, txt: 'Land a Gunting: five perfect touches fill the Sepak meter, then spike.', short: 'a Gunting' },
  { stat: 'longest', n: 16, txt: 'Play a rally of 16 touches (both sides count).', short: 'a 16-touch rally' },
  { stat: 'perfect', n: 14, txt: 'Make 14 perfect touches: stand in the gold middle of the ring.', short: '14 perfect touches' },
  { stat: 'margin', n: 5, txt: 'Win by 5 or more.', short: 'win by 5' },
];

/** FNV-1a then murmur3's finaliser: a well-mixed 32-bit hash of the date */
export function hash32(s: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return h >>> 0;
}
/** the house mulberry32 (as `rng` in lib/takraw-game.ts; the tests check they agree), kept here so this file needs no engine */
function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const dailyRng = mulberry;

/** a bag shuffled with its own seed: Fisher–Yates on the house dice */
function bag<T>(items: T[], key: string) { const r = mulberry(hash32(key)), a = items.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
/** days since 01-01-1970 (a Thursday) */
const dayNo = (date: string) => Math.round(utc(date) / DAY);

/** the day's match from the date alone, the same for everyone. Picks come from shuffled bags, not one draw a day, so
 *  nothing is starved or bunched: Monday to Saturday play each of the six other clubs once a week (a fresh order each
 *  week), Sunday is the final (the Geckos); each block of three days plays each court once; each block of nine days
 *  sets each goal once (under the hall's low roof the high-set goal gives way to the next in the bag). The match's
 *  dice are seeded from the date. */
export function dailyOf(date: string): Daily {
  const k = dayNo(date), wk = Math.floor((k + 3) / 7), wpos = (k + 3) - wk * 7;   // wpos 0 = Monday … 6 = Sunday
  const id = wpos === 6 ? DAILY_SUNDAY : bag(DAILY_CLUBS, `takraw-daily:clubs:${wk}`)[wpos];
  const venue = bag(DAILY_VENUES, `takraw-daily:courts:${Math.floor(k / 3)}`)[k - Math.floor(k / 3) * 3];
  const goals = bag(DAILY_GOALS, `takraw-daily:goals:${Math.floor(k / 9)}`), gi = k - Math.floor(k / 9) * 9;
  const goal = venue === 'hall' && goals[gi].stat === 'high' ? goals[(gi + 1) % goals.length] : goals[gi];
  const seed = hash32('takraw-daily:' + date) || 1;
  return { date, club: CLUBS.find((c) => c.id === id)!, venue, goal, seed };
}

/** Champions Daily: fixed match for everyone from Seasons 3–9 clubs, venues and pro goals (standard daily untouched) */
export function champDailyOf(date: string): Daily {
  const k = dayNo(date);
  const id = bag(CHAMP_CLUBS, `takraw-champ:clubs:${Math.floor(k / CHAMP_CLUBS.length)}`)[((k % CHAMP_CLUBS.length) + CHAMP_CLUBS.length) % CHAMP_CLUBS.length];
  const venue = bag(CHAMP_VENUES, `takraw-champ:courts:${Math.floor(k / CHAMP_VENUES.length)}`)[((k % CHAMP_VENUES.length) + CHAMP_VENUES.length) % CHAMP_VENUES.length];
  const goal = bag(CHAMP_GOALS, `takraw-champ:goals:${Math.floor(k / CHAMP_GOALS.length)}`)[((k % CHAMP_GOALS.length) + CHAMP_GOALS.length) % CHAMP_GOALS.length];
  const seed = hash32('takraw-champ-daily:' + date) || 1;
  return { date, club: ALL_CLUBS.find((c) => c.id === id)!, venue, goal, seed, tier: 'champions' };
}

/* ---------- the save: one result a day, the streak, the day's best ---------- */
/** `left`: the paid go was left (or the page closed) before the end; it counts as a loss */
export type DayR = 'won' | 'lost' | 'left';
export interface DayRes { r: DayR; us: number; them: number; goal: boolean; coins: number }
/** `streak` is the run of daily wins ending on `last`; it is still alive today if `last` is today or yesterday.
 *  `started` is the date of a paid go in progress (cleared when it is booked); `top` is a day's best score, practice included. */
export interface DailySave { days: Record<string, DayRes>; streak: number; last: string; best: number; started: string; top: { date: string; us: number; them: number } | null }
export const freshDaily = (): DailySave => ({ days: {}, streak: 0, last: '', best: 0, started: '', top: null });
/** days kept in the save; the streak itself is a number, so it can outlast them */
export const KEEP_DAYS = 60;

/** reads a saved `daily` field by field; a paid go that was started and never booked (the page closed mid-match) is booked as left */
export function parseDaily(raw: unknown): DailySave {
  const d = freshDaily();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return d;
  const o = raw as Record<string, unknown>, n = (v: unknown, hi: number) => Math.max(0, Math.min(hi, Math.floor(Number.isFinite(v) ? (v as number) : 0)));
  if (o.days && typeof o.days === 'object' && !Array.isArray(o.days)) for (const [k, v] of Object.entries(o.days as Record<string, unknown>)) {
    if (!isDate(k) || !v || typeof v !== 'object') continue; const x = v as Record<string, unknown>;
    if (x.r !== 'won' && x.r !== 'lost' && x.r !== 'left') continue;
    d.days[k] = { r: x.r, us: n(x.us, 99), them: n(x.them, 99), goal: x.goal === true, coins: n(x.coins, 9999) };
  }
  d.streak = n(o.streak, 99999); d.best = Math.max(n(o.best, 99999), d.streak);
  d.last = isDate(o.last) ? o.last : ''; if (!d.last) d.streak = 0;
  if (o.top && typeof o.top === 'object') { const t = o.top as Record<string, unknown>; if (isDate(t.date)) d.top = { date: t.date, us: n(t.us, 99), them: n(t.them, 99) }; }
  if (isDate(o.started)) recordDay(d, o.started, { r: 'left', us: 0, them: 0, goal: false, coins: 0 });
  return d;
}

/** books a day's paid go. Only the first booking of a date counts. A win extends the streak if the last win was the
 *  day before, else starts it at 1; a loss (or a left go) ends it. */
export function recordDay(d: DailySave, date: string, res: DayRes) {
  if (d.started === date) d.started = '';
  if (d.days[date]) return false;
  d.days[date] = res;
  if (res.r === 'won') { d.streak = d.last === addDays(date, -1) ? d.streak + 1 : d.last === date ? d.streak : 1; d.last = date; d.best = Math.max(d.best, d.streak); }
  else if (!d.last || date >= d.last) d.streak = 0;
  const cut = addDays(date, -KEEP_DAYS); for (const k of Object.keys(d.days)) if (k < cut) delete d.days[k];
  return true;
}
/** the day's best score, paid or practice: the bigger winning margin, then more of our points */
export function recordTop(d: DailySave, date: string, us: number, them: number) {
  const t = d.top && d.top.date === date ? d.top : null;
  if (t && (t.us - t.them > us - them || (t.us - t.them === us - them && t.us >= us))) return false;
  d.top = { date, us, them }; return true;
}
/** whether a go on `date` would pay: nothing booked and nothing in progress for that day */
export const isPaid = (d: DailySave | undefined, date: string) => !d || (!d.days[date] && d.started !== date);
/** the streak as it stands today: a missed day (the last win before yesterday) has already broken it */
export const streakNow = (d: DailySave | undefined, today: string) => d && d.last && (d.last === today || d.last === addDays(today, -1)) ? d.streak : 0;
/** the 7-day row, oldest first and ending today: won, lost (left counts as lost), missed, open (today, not played
 *  yet), or none (before the player's first daily, so a new player is not shown six missed days) */
export type Cell = { date: string; wd: string; r: 'won' | 'lost' | 'missed' | 'open' | 'none' };
export function week(d: DailySave | undefined, today: string): Cell[] {
  const out: Cell[] = [], first = Object.keys(d?.days ?? {}).sort()[0] ?? today;
  for (let i = 6; i >= 0; i--) {
    const date = addDays(today, -i), x = d?.days[date];
    out.push({ date, wd: WD[weekday(date)], r: x ? (x.r === 'won' ? 'won' : 'lost') : i === 0 ? 'open' : date < first ? 'none' : 'missed' });
  }
  return out;
}
/** the line to share: "Takraw daily 11-12-2026 · Macaques · won 11–7 · goal ✓ · streak 4" */
export function shareLine(day: Daily, res: DayRes, streak: number) {
  const sc = res.r === 'won' ? `won ${res.us}–${res.them}` : res.r === 'left' ? 'left early' : `lost ${res.us}–${res.them}`;
  const prefix = day.tier === 'champions' ? 'Takraw champions daily' : 'Takraw daily';
  return `${prefix} ${fmtDate(day.date)} · ${day.club.short} · ${sc} · goal ${res.goal ? '✓' : '✗'} · streak ${streak}`;
}
