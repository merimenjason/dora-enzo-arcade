// Takraw engine: court mapping, rally, AI, story progress, drills, kit and the save. No DOM: the page in
// app/takraw/page.tsx owns input, the loop, overlays, sound and drawing. Ported from the prototype's game.js with the
// sim maths, timings and AI numbers unchanged; every Math.random is the seeded `rnd` below, drawn in the same order.
// The engine says things through `events` (sounds, replays, results, saves) and through `call` and `ticker`, which
// the page shows over the court.
import { MARSEY_CATS, TRAINING, ALL_CLUBS, CALL, CHALLENGES, CLUBS, DRILLS, HINT, LADDER, MATES, RALLY_CALL, SEASON_BY_N, SHOES, STORY, TRAIN_ASIA, TRAIN_COSTS, TRAIN_CUP, TRAIN_KINGS, trainMax, GEAR, TOUR_GEAR, UPGRADES, VENUES, VENUE_OF, type CallKind, type RallyKind, type Club, type Mate, type Shoe, type VenueId } from './takraw-data.js';
import { CHAMP_GOAL, CHAMP_LOSS, CHAMP_WIN, DAILY_CAP, DAILY_DEUCE, DAILY_GOAL, DAILY_LOSS, DAILY_TARGET, DAILY_WIN, freshDaily, isPaid, parseDaily, recordDay, recordTop, type Daily, type DailySave, type DailyTier } from './takraw-daily.js';
import { BIMA, CAP_RALLY, CH_BONUS, COUNTER, CURVE, ICE, JUMA, KENJI, MATE_OPENS, RAFAEL, SET_CALL, TIMEOUT_TALK, WIN_BONUS, WON_SG, seasonOf } from './takraw-data.js';
import { AIM_AWAY, DIVISIONS, MEM, OPEN, OPEN_CAP, OPEN_TARGET, book, freshHabits, freshOpen, knownFor, knownShort, legOf, pairOf, parseOpen, raise, recall, rivalAt, tired, type Habits, type Known, type League, type OpenSave, type Pair } from './takraw-open.js';
import { DUO_HOME, DUO_OPENS, DUO_RECEIVE, NOBODY, QUICK_PAY, QUICK_ROUND, ROUNDS, bookCup, cupRival, cupState, duoClub, duoFits, freshDuo, lossesOf, parseDuo, roundOf, type Cup, type DuoSave } from './takraw-doubles.js';
import { LANE_NAME, NIGHT, NIGHT_SERVE, bookNight, freshNights, nightClub, nightClubOf, nightOf, nightOpen, nightsOpen, parseNights, type NightBook, type NightRule, type NightsSave } from './takraw-nights.js';
import { BANTER, CLUB_TALK, COLOUR, MOMENTUM, STAT_TALK, scoreTalk, type MoKind, type Talk } from './takraw-talk.js';

/* ---------- seeded randomness ---------- */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/* ---------- save (this browser only) ---------- */
export const SAVE_KEY = 'takraw-save-1';
export interface Save {
  sunback: boolean; kuda: boolean; kudaDrill: boolean; dive: boolean; diveDrill: boolean; dblock: boolean; dblockDrill: boolean; timeout: boolean; kingsTold: boolean; feint: boolean; feintDrill: boolean; seaTold: boolean;
  bench: string; sub: boolean; asiaTold: boolean;
  curveDrill: boolean; counterDrill: boolean; rallyDrill: boolean; curve: boolean; tourTold: boolean; counter: boolean; olympicTold: boolean; rally: boolean; legendsTold: boolean;
  coins: number; shoes: number; shoesOn: number; knees: number; tape: number; ball: number; sleeves: number; drink: number; balm: number; milo: number; band: number; leds: number; stand: number; stall: number; pads: number; gloves: number; clipboard: number; patches: number; watch: number; towel: number; gym: number; physio: number; bus: number; oakley: number; icebox: number; chalk: number; tablet: number; socks: number; icebath: number; trophy: number;
  train: Record<string, number>; stars: Record<string, boolean>; mate: string; beaten: Record<string, boolean>;
  drills: boolean; assist: boolean; sound: boolean; voice: boolean; replays: boolean; bests: Record<string, Best>;
  /** optional extensions added without a save-key bump */
  raga?: { score: number; touches: number; combo: number };
  daily?: DailySave;
  champDaily?: DailySave;
  pairs?: string[];
  open?: OpenSave;
  doubles?: DuoSave;
  nights?: NightsSave;
}
/** a club's best match numbers: winning margin (negative for a loss), longest rally in touches, perfect touches */
export interface Best { margin: number; rally: number; perfect: number }
/** a pair's numbers for the shop, so pairs can be compared: speed and jump as 0–4 pips, and a side-grade's own trait
 *  as signed text (−1 pips: no bar). Rows: [label, pips, text] */
export function shoeStats(s: Shoe): [string, number, string | null, boolean][] {
  const sp = Math.round(s.spd / 4.4 * 100);
  const out: [string, number, string | null, boolean][] = [['Speed', 1 + Math.round(s.spd / .45), sp ? `+${sp}%` : null, true], ['Jump', 1 + Math.round(s.jump / .35), null, true]];
  if (s.perf != null) out.push(['Perfect spot', -1, `${s.perf < 1 ? '−' : '+'}${Math.round(Math.abs(1 - s.perf) * 100)}%`, s.perf >= 1]);
  if (s.block != null) out.push(['Block', -1, `+${s.block} m wider`, true]);
  if (s.dig != null) out.push(['Dig reach', -1, `+${s.dig} m`, true]);
  if (s.kill != null) out.push(['Rivals dig', -1, `−${Math.round((1 - s.kill) * 100)}% of spikes`, s.kill <= 1]);
  if (s.feint != null) out.push(['Feint window', -1, `+${Math.round(s.feint * 1000)} ms`, true]);
  if (s.meter != null) out.push(['Sepak meter', -1, `+${Math.round((s.meter - 1) * 100)}%`, true]);
  return out;
}
/** whether the save owns the pair SHOES[i] */
export const shoeOwned = (P: Save, i: number) => i < LADDER ? i <= P.shoes : !!SHOES[i] && !!P.pairs?.includes(SHOES[i].look);
export const freshSave = (): Save => ({ sunback: false, kuda: false, kudaDrill: false, dive: false, diveDrill: false, dblock: false, dblockDrill: false, timeout: false, kingsTold: false, feint: false, feintDrill: false, seaTold: false, bench: '', sub: false, asiaTold: false, curveDrill: false, counterDrill: false, rallyDrill: false, curve: false, tourTold: false, counter: false, olympicTold: false, rally: false, legendsTold: false, coins: 0, shoes: 0, shoesOn: 0, knees: 0, tape: 0, ball: 0, sleeves: 0, drink: 0, balm: 0, milo: 0, band: 0, leds: 0, stand: 0, stall: 0, pads: 0, gloves: 0, clipboard: 0, patches: 0, watch: 0, towel: 0, gym: 0, physio: 0, bus: 0, oakley: 0, icebox: 0, chalk: 0, tablet: 0, socks: 0, icebath: 0, trophy: 0, train: {}, stars: {}, mate: 'tupai', beaten: {}, drills: false, assist: true, sound: true, voice: true, replays: true, bests: {} });
/** the prototype's loader: take each known key whose type matches, then clamp the numbers into range */
export function parseSave(raw: string | null | undefined): Save {
  const P = freshSave() as unknown as Record<string, unknown>;
  let parsed: Record<string, unknown> | null = null;
  try {
    const s = JSON.parse(raw || '{}');
    if (s && typeof s === 'object' && !Array.isArray(s)) {
      parsed = s as Record<string, unknown>;
      for (const k in P) if (k in parsed && typeof parsed[k] === typeof P[k] && parsed[k] !== null) P[k] = parsed[k];
    }
  } catch { /* unreadable: start fresh */ }
  const Q = P as unknown as Save;
  if (!MATES.some((m) => m.id === Q.mate)) Q.mate = 'tupai';
  if (MATE_OPENS[Q.mate] && !(Q.beaten && typeof Q.beaten === 'object' && (Q.beaten as Record<string, unknown>)[MATE_OPENS[Q.mate].club] === true)) Q.mate = 'tupai';
  // the bench: a known teammate who is open, not the one on court, and only once the bench is (the SEA Games won)
  const won = (id: string) => !!Q.beaten && typeof Q.beaten === 'object' && (Q.beaten as Record<string, unknown>)[id] === true;
  if (!MATES.some((m) => m.id === Q.bench) || Q.bench === Q.mate || !won(BENCH_OPENS) || (MATE_OPENS[Q.bench] && !won(MATE_OPENS[Q.bench].club))) Q.bench = '';
  Q.shoes = clamp(Math.floor(+Q.shoes || 0), 0, LADDER - 1); Q.shoesOn = clamp(Math.floor(+Q.shoesOn || 0), 0, SHOES.length - 1);
  for (const u of UPGRADES) Q[u.id] = clamp(Math.floor(+Q[u.id] || 0), 0, u.costs.length);
  const rt = Q.train && typeof Q.train === 'object' && !Array.isArray(Q.train) ? Q.train : {};
  Q.train = {}; for (const m of MATES) { const v = (rt as Record<string, unknown>)[m.id]; if (typeof v === 'number' && v >= 1) Q.train[m.id] = clamp(Math.floor(v), 0, trainMax(m.id)); }
  // the side-grade pairs: known looks only, once each; then the pair worn must be owned (else the best ladder pair)
  const rp = parsed?.pairs;
  if (Array.isArray(rp)) { const ps = SHOES.slice(LADDER).map((x) => x.look).filter((l) => rp.includes(l)); if (ps.length) Q.pairs = ps; }
  if (!shoeOwned(Q, Q.shoesOn)) Q.shoesOn = Math.min(Q.shoesOn, Q.shoes); Q.coins = Math.max(0, Math.floor(+Q.coins || 0));
  if (!Q.beaten || typeof Q.beaten !== 'object' || Array.isArray(Q.beaten)) Q.beaten = {};
  const rs = Q.stars && typeof Q.stars === 'object' && !Array.isArray(Q.stars) ? Q.stars : {};
  Q.stars = {}; for (const c of ALL_CLUBS) if ((rs as Record<string, unknown>)[c.id] === true) Q.stars[c.id] = true;
  const rb = Q.bests && typeof Q.bests === 'object' && !Array.isArray(Q.bests) ? Q.bests : {};
  const num = (v: unknown, lo: number, hi: number) => clamp(Math.floor(Number.isFinite(v) ? (v as number) : 0), lo, hi);
  Q.bests = {};
  for (const c of [...ALL_CLUBS, MARSEY_CATS]) { const b = (rb as Record<string, unknown>)[c.id]; if (b && typeof b === 'object') { const o = b as Record<string, unknown>; Q.bests[c.id] = { margin: num(o.margin, -25, 25), rally: num(o.rally, 0, 999), perfect: num(o.perfect, 0, 999) }; } }
  // the raga bests: kept field by field (numbers clamped), and left out when missing or not an object
  const rg = parsed?.raga;
  if (rg && typeof rg === 'object' && !Array.isArray(rg)) { const o = rg as Record<string, unknown>; Q.raga = { score: num(o.score, 0, 999999), touches: num(o.touches, 0, 99999), combo: num(o.combo, 0, 99999) }; }
  // the daily rally: read field by field, and left out when missing; a go left mid-match is booked as a loss here
  const dl = parsed?.daily;
  if (dl && typeof dl === 'object' && !Array.isArray(dl)) Q.daily = parseDaily(dl);
  const cdl = parsed?.champDaily;
  if (cdl && typeof cdl === 'object' && !Array.isArray(cdl)) Q.champDaily = parseDaily(cdl);
  const op = parseOpen(parsed?.open, Q.beaten); if (op) Q.open = op;   // the Toa Payoh Open: field by field, left out when missing
  const du = parseDuo(parsed?.doubles); if (du) Q.doubles = du;   // doubles: the same
  const ni = parseNights(parsed?.nights); if (ni) Q.nights = ni;   // Captain's nights: the same
  return Q;
}

/* ---------- court mapping, measured from the painting (1536×1024) ---------- */
export const CW = 6.1, CL = 13.4, NZ = 6.7, LANES = [1.0, 3.05, 5.1];
const ZY = [[0, 983], [2.45, 796], [6.7, 600], [10.95, 442], [13.4, 393]];
export function zy(z: number) {
  z = clamp(z, -1.5, CL + 1);
  for (let i = 1; i < ZY.length; i++) { const [a, ya] = ZY[i - 1], [b, yb] = ZY[i]; if (z <= b || i === ZY.length - 1) return ya + (yb - ya) * (z - a) / (b - a); }
  return 393;
}
const xl = (y: number) => 413 + (y - 393) * -.692, xr = (y: number) => 1118 + (y - 393) * .6915;
export function proj(x: number, z: number, h = 0) { const y = zy(z), L = xl(y), R = xr(y), ppm = (R - L) / CW; return { x: L + x / CW * (R - L), y: y - h * ppm * .45, ppm }; }

/** the perfect spot's radius in metres, before assist and tape */
export const PERF_R = .2;
/** in the last PLANT seconds before the ball arrives, a player already in the ring plants their feet: arrows aim */
export const PLANT = .35;
/** an arrow tapped this close (s) to the Space press that called the spike or tossed the serve aims it */
export const AIM_LATCH = .35;
/** the block: the lane by the net turns gold this long (s) before the kick, and a press from then on counts */
export const BLOCK_EARLY = .5;
export const HOME: Record<string, [number, number]> = { dora: [4.3, 5.3], enzo: [1.8, 5.3], mate: [3.05, 2.45], o1: [1.8, 8.1], o2: [4.3, 8.1], o3: [3.05, 10.95] };
export const OURS = ['dora', 'enzo', 'mate'], THEIRS = ['o1', 'o2', 'o3'];
const DUO_OURS = ['dora', 'enzo'], DUO_THEIRS = ['o1', 'o2'];
/** every sprite has these; Enzo alone also has `feed` and `toss` (EXTRA_POSES), since he tosses for our serve: both are
 *  painted from the front, so he faces the server behind him as he holds the ball and lobs it, as a real feeder does */
export const POSES = ['ready', 'run1', 'run2', 'run3', 'run4', 'kick', 'serve', 'set', 'land', 'spike', 'block', 'dig', 'cheer', 'sad', 'head'];
export const EXTRA_POSES: Record<string, string[]> = { enzo: ['feed', 'toss', 'dive', 'feint'], dora: ['sunback', 'dive', 'feint'],
  // the kuda serve (season four): every teammate kicks up and over, from behind; the dive save (season five): anyone
  // of ours may dive, so everyone has the pose; the double block (season six): the teammate jumps beside Dora; the
  // feint (season eight): everyone of ours has it, painted leaning to the viewer's left with the kick snapping right
  squirrel: ['kuda', 'dive', 'dblock', 'feint'], glider: ['kuda', 'dive', 'dblock', 'feint'], hamster: ['kuda', 'dive', 'dblock', 'feint'], degu: ['kuda', 'dive', 'dblock', 'feint'], capy: ['kuda', 'dive', 'dblock', 'feint'],
  tukae: ['kuda', 'dive', 'dblock', 'feint'], wichien: ['kuda', 'dive', 'dblock', 'feint'], batu: ['kuda', 'dive', 'dblock', 'feint'], haneul: ['kuda', 'dive', 'dblock', 'feint'], henning: ['kuda', 'dive', 'dblock', 'feint'],
  // the sub (season nine): every teammate jogs on from the bench with the right arm up (`subin`)
  bima: ['kuda', 'dive', 'dblock', 'feint', 'subin'],
  kenji: ['kuda', 'dive', 'dblock', 'feint', 'subin'],
  rafael: ['kuda', 'dive', 'dblock', 'feint', 'subin'],
  marsey: ['kuda', 'dive', 'dblock', 'feint', 'subin'],
  pip: ['kuda', 'dive', 'dblock', 'feint', 'subin'],
  eira: ['kuda', 'dive', 'dblock', 'feint', 'subin'],
  juma: ['kuda', 'dive', 'dblock', 'feint', 'subin'] };
for (const k of ['squirrel', 'glider', 'hamster', 'degu', 'capy', 'tukae', 'wichien', 'batu', 'haneul', 'henning']) EXTRA_POSES[k].push('subin');
/** the kuda serve (season four): after the toss, Space again in the last `win` s before the teammate's kick. The
 *  serve is then always perfect, flies in `T` s (a perfect serve takes .85) with a flatter `peak`, and the rivals'
 *  odds of receiving it are multiplied by `odds`, on top of a perfect serve's. No dice */
export const KUDA = { win: .7, T: .74, peak: .7, odds: .85 };
/** the dive save (season five): a rival spike landing where the nearest player of ours could not run in time, after
 *  `react` s to see it (no dice: distance less reach against speed times the rest of the flight), shows a blue ring
 *  round the usual one. Running there still works as before. It lights `pre` s before the ball lands (plus `pad` s a level of
 *  diving pads) and stays lit until `post` s after, while it falls to the floor. Space while lit: the nearest player
 *  dives and the ball stays alive, `up` of the time to a teammate (we play on), else as a free ball the rivals always
 *  dig. In a match a press before the light is taken as a late block press and ignored; in the drill, which has no
 *  block, it is too early and the ball drops as before, and a press after the light is too late */
export const DIVE = { pre: .14, pad: .05, post: .2, up: .55, react: .2 };
/** the double block (season six): ↑ held as Space blocks. The teammate comes up from the back and jumps beside Dora, so
 *  the block reaches `blockReach()` further again (twice as wide), but no more than `wide` m more. Its gold starts later,
 *  `read` s before their spike: go up sooner and their hitter sees the wall and tips the ball over it, into the empty
 *  back court, and a soft drop always falls behind it; both score for them. A double block that gets there stuffs the
 *  ball `stuff` of the time (a single block: half), plus `glove` a level of grip gloves. Dice only on a double block */
export const DBLOCK = { wide: .8, read: .3, stuff: .5, glove: .08 };
/** the timeout (season seven): once a match, T or the button. For the next `rallies` points (plus `clip` a level of the
 *  coach's clipboard) every perfect spot is `perf` times bigger and the rivals' blockers read our spikes `read` times as
 *  well, as if they had never seen us; what they learnt about the sunback starts over. No dice */
export const TIMEOUT = { rallies: 3, clip: 1, perf: 1.3, read: .6 };
/** the feint (season eight). Against a club whose blockers commit (`commit`: the SEA Games sides) the blocker nearest the
 *  lane our spike is shaped for jumps there `lead` s before contact (plus `glass` s a level of Oakley glasses), or at
 *  once if Space came later, while there is still `close` s and more to go. That lane is frozen then: an arrow pressed
 *  before is only aim. From the jump until `close` s before contact, a fresh ← or → for another lane is the feint: the
 *  spike goes there and the blocker, still in the air, cannot block it or dig it. It is softer: its flight takes `slow`
 *  times as long, and their diggers' odds close `dig` of the gap to 1. Too late, it is a normal spike into the lane he
 *  blocks. With no feint pressed nothing changes, and against any other club the blockers never commit */
export const FEINT = { lead: .5, glass: .08, close: .04, slow: 1.15, dig: .25 };
/** scouting (season ten on, story and quick matches; never the dailies). World-class rivals read what you repeat, and
 *  everything you own still counts. `by` is how hard a season scouts (0 to 1), from `floor` of that
 *  for a team with a light kit up to all of it at level 5 in the first five upgrades:
 *  a star team gets studied harder. It scales all of these:
 *  - serves: a serve's bonuses (perfect, kuda, curve, Tupai, Rafael, chalk) close `serve` of the gap back to a plain one,
 *    and `serveRep` more for each of our last `last` serves of the same kind into the same lane
 *  - the Gunting: too fast to run to, but a digger is waiting in its lane `gun` more often for each of the last
 *    `last` this set, and `gunLane` more when it goes to the lane the last one did, up to `gunMax` of the time
 *  - blocks: `blkBase` of the time, and `blk` more for each of our last `last` blocks of the same kind (single or double),
 *    up to `blkMax`, the hitter plays off our hands; `wipe` of those go out for their point, the rest come back to us
 *  - their spikes look `wide` m further across and `deep` m nearer both lines for the gap
 *  - a spike dug more than `edge` m from the ring's middle, which takes reach from gear, comes up wild: the next ball
 *    strays `shank` m, so somebody has to run for it, and `hot` of them are too hot to hold
 *  - a serve, Gunting or block seen more than `forget` points ago is forgotten, so an old habit stops counting */
export const SCOUT = { by: { 10: .6, 11: .7, 12: .8, 13: .9, 14: .95 } as Record<number, number>, last: 4, forget: 6, floor: .2, serve: .3, serveRep: .2, gunBase: .25, gun: .14, gunMax: .85, gunLane: .3,
  blkBase: .2, blk: .15, blkMax: .7, wipe: .5, wide: 1.6, deep: 1, edge: .7, shank: 2.2, hot: .35 };
/** the bench (season nine) opens once this club is beaten: the SEA Games final */
export const BENCH_OPENS = 'gaur';
/** every pose a sprite set has; a kit look (`dora-club`, `enzo-pro`) has the same ones as its plain set */
export const posesOf = (spr: string) => [...POSES, ...(EXTRA_POSES[spr.split('-')[0]] || [])];
/** the neighbours who come down to watch, in the order they first turn up. The void deck cat lives here, so it
 *  watches the drills too; in the story the crowd grows by one a week until everyone is there for the final */
export const CROWD = ['cat', 'auntie', 'uncle', 'twins', 'grandma', 'rider'];
export const CROWD_POSES = ['watch', 'cheer', 'groan', 'clap', 'stand'];
export type Mood = 'watch' | 'cheer' | 'groan' | 'clap' | 'stand';
/** the crowd claps along once a rally reaches this many touches, while the ball is still in play */
export const CLAP_AT = 6;
export const GAMEKEYS = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyX', 'KeyT', 'KeyB', 'KeyC', 'KeyR'];
/** a standard-mapping gamepad as the keys it stands for: the left stick or D-pad are the arrows, A (or X on a
 *  PlayStation pad) is Space, the left face button (X on an Xbox pad, Square on a PlayStation one) is KeyX, the
 *  sunback, the top face button (Y, Triangle) is KeyT, the timeout, either shoulder button (LB, RB) is PadSub, the sub (season nine), B is Back, Start is Esc. The page sends these through the same keydown and keyup path as the keyboard,
 *  so the rules never see the pad. */
export const PAD_DEAD = .5;
export function padCodes(axes: readonly number[], pressed: readonly boolean[]): string[] {
  const x = axes[0] || 0, y = axes[1] || 0, out: string[] = [];
  if (pressed[12] || y < -PAD_DEAD) out.push('ArrowUp'); else if (pressed[13] || y > PAD_DEAD) out.push('ArrowDown');
  if (pressed[14] || x < -PAD_DEAD) out.push('ArrowLeft'); else if (pressed[15] || x > PAD_DEAD) out.push('ArrowRight');
  if (pressed[0]) out.push('Space');
  if (pressed[2]) out.push('KeyX');
  if (pressed[3]) out.push('KeyT');
  if (pressed[4] || pressed[5]) out.push('PadSub');
  if (pressed[6]) out.push('KeyC');
  if (pressed[7]) out.push('KeyR');
  if (pressed[1]) out.push('PadBack');
  if (pressed[9]) out.push('Escape');
  return out;
}

export interface Actor { k: string; x: number; z: number; h: number; vh: number; them: boolean; tx: number; tz: number; act: string | null; actUntil: number; air: string | null; flip: number; dist: number; moving: boolean; land: number; snap: { x: number; z: number; until: number; k?: number } | null; ph: number }
export interface Need { x: number; z: number; Tc: number; kind: string; swung: boolean; aim?: { ax: number; az: number }; plantAt?: number; want?: SetKind; lob?: boolean; pressAt?: number; who: string; miss: string | null; showAt: number; prejump: boolean; drillBlock?: boolean; set?: SetKind; sun?: boolean;
  /** the kuda/curve serve: called on the gold ring (`kuda` / `curve`), or Space/C pressed before it (`early`, a normal serve) */
  kuda?: boolean; curve?: boolean; early?: boolean;
  /** the dive save: their spike lands out of everyone's reach (`dive`, the blue ring, shown from `t0`); Space while it
   *  is lit (`dove`), or before (`diveEarly`, too early: it drops as before) */
  dive?: boolean; dove?: boolean; diveEarly?: boolean; t0?: number;
  /** the feint: their blocker committed (`cmt`: who, the lane's x, our shaped lane's arrow, when he jumped); `feint` the
   *  arrow of the lane it switched to; `feintEarly`/`feintLate` an arrow pressed before he jumped (aim) or after the window */
  cmt?: { k: string; x: number; ax: number; at: number }; feint?: number; feintEarly?: boolean; feintLate?: boolean;
  /** a spike dug at full stretch against a world-class side (`SCOUT.edge`): it comes up wild */
  wild?: boolean;
  /** doubles: their spike landed too far from anybody (`wide`), or Enzo had not run back (`bare`) */
  open?: 'wide' | 'bare' }
/** the set into Dora's spike: hold ↑ as you set for a high one, ↓ for a quick one */
export type SetKind = 'normal' | 'high' | 'quick';
/** time to the spike, the ball's peak, and how it changes the blockers' read, their stuff and their dig odds (1 = as before) */
export const SETS: Record<SetKind, { T: number; peak: number; read: number; stuff: number; dig: number }> = {
  normal: { T: 1.05, peak: 3.2, read: 1, stuff: 1, dig: 1 },
  high: { T: 1.45, peak: 4.4, read: 1.25, stuff: 1, dig: .8 },
  quick: { T: .75, peak: 1.9, read: .45, stuff: .8, dig: 1 },
};
/** Dora's two spikes. The sunback (X) is a backward horse-kick: it must be called at least `early` s before contact,
 *  and the blockers read it (`read`) and stuff it (`stuff`) less. On top, each kind's read grows with its share of our
 *  spikes this match (`learn`): ×(0.4 + 0.6·share), so a match of normal spikes only reads exactly as before. */
export type SpikeKind = 'normal' | 'sunback';
export const SPIKES: Record<SpikeKind, { read: number; stuff: number; early: number }> = {
  normal: { read: 1, stuff: 1, early: 0 },
  sunback: { read: .85, stuff: .9, early: .45 },
};
/** under a low roof every ball's peak is capped at this height (m) */
export const ROOF = 2.2;
export interface Threat { x: number; Ts: number; jumped: number; drop: boolean; fake: boolean; switched: boolean; done: boolean; hitter: Actor;
  /** the double block: ↑ held as Space blocked (season six) */
  dbl?: boolean }
/** doubles: after our ball goes over, whoever kicked it stays ours to run; the partner
 *  walks to the other spot by themselves. Once their spike is on its way up the partner only shuffles (`shuffle` m/s), so
 *  where you left them is where they defend. `slow`: every spike takes this much longer, with two on a whole court; our
 *  block stuffs `stuff` of the time, the rest come back to us; `gap`: Enzo this far up the court has left the back open, and their spike there takes `bare` of the time; `pass`: a higher first ball (s), and `spikeAt` where the set comes down (m from our line), so whoever dug it can get up to spike; `knee`: what a level of knee guards adds to a dig's reach (m), half of three a side's, so feet count for more than kit; `gold`: what gold and platinum levels
 *  (past 5 in the first five upgrades, 0 to 1 of `goldShare`) add to how wide they hit, take off their spikes' time and off our stuffs, so
 *  a match stays a match with everything bought; `gunBase` to
 *  `gunMax`: as `SCOUT`'s, with more on the lane: two diggers can only wait in one place, so another lane pays; `react`: as `DIVE`'s, longer since a faster kit would never see the ring; `tool`: how often (times `scout`) they play the ball off Dora's block, and `wipe` of those go out; `dive`: the furthest a dive reaches (m); `net`: Dora must be this far up to block */
export const DUO = { knee: .07, gunBase: .38, gun: .04, gunLane: .6, gunMax: .97, shuffle: .6, slow: 1.12, stuff: .3, tool: .4, wipe: .4, gap: 3.5, bare: .85, net: 4.5, react: .28, dive: 2.85, pass: 1.15, spikeAt: 5.3, gold: { wide: .4, spikeT: .1, stuff: .12 } };
interface Flight { x0: number; z0: number; h0: number; x1: number; z1: number; h1: number; t0: number; T: number; peak: number; bend?: number; then?: () => void }
export interface Fx { x: number; z: number; h?: number; r?: number; vr?: number; life: number; t: number; col?: string; ring?: boolean; burst?: boolean }
export interface ActorView { k: string; spr: string; hm: number; x: number; z: number; h: number; pose: string; flip: number; sq: number; bob: number; me: boolean }
/** `ball.pro`: the Marathon competition ball is on court (the ball upgrade at level 1 or more). Recorded in every view,
 *  with each actor's `spr` (which carries the kit look), so a replay shows what was worn and played with */
export interface View { ripple?: {x:number; age:number}; actors: ActorView[]; ball: { x: number; z: number; h: number; spin: number; on: boolean; pro: boolean }; trail: string | null; t: number }
export type Sfx = 'kick' | 'spike' | 'block' | 'bounce' | 'net' | 'whiff' | 'jump' | 'perfect' | 'cheer' | 'groan' | 'whistle' | 'coin';
export type TkEvent =
  | { type: 'sfx'; n: Sfx; q?: number }
  | { type: 'voice'; line: string; low?: boolean; clips?: string[] }   // the announcer's line; the page plays its recorded clip if it has one (`clips`: these clips, back to back). `low`: skipped if he is still talking
  | { type: 'save' }
  | { type: 'hud' }
  | { type: 'replay'; from: number; label: string }
  | { type: 'endReplay' }
  | { type: 'result'; won: boolean; firstWin: boolean; newBest: (keyof Best)[]; challenge: ChallengeResult | null; daily?: DailyResult; stall: number; bus: number; trophy?: number; open?: OpenResult; duo?: DuoResult; night?: NightResult }
  | { type: 'drillComplete'; i: number }
  | { type: 'kudaDrillDone'; first: boolean }
  | { type: 'diveDrillDone'; first: boolean }
  | { type: 'dblockDrillDone'; first: boolean }
  | { type: 'skillDone'; i: number }
  | { type: 'feintDrillDone'; first: boolean }
  | { type: 'drillIntro'; i: number }
  | { type: 'drillsDone'; first: boolean; skipped: boolean };
/** this match's numbers for the stats screen; `longest` counts touches by both sides, blocks included */
/** the coach's challenge after a story match: the text, how far we got, whether it is done, and whether this was the first time */
export interface ChallengeResult { txt: string; got: number; n: number; done: boolean; first: boolean; bonus: number }
/** a daily rally's result: whether this go paid, the goal, the coins and the streak after it */
export interface DailyResult { date: string; tier?: DailyTier; paid: boolean; won: boolean; us: number; them: number; goal: boolean; got: number; n: number; bonus: number; goalBonus: number; stall: number; bus: number; trophy?: number; coins: number; top: boolean; streak: number; best: number }
/** the daily being played: the day's match, and whether this go pays (the day's first) */
export type DailyMatch = Daily & { paid: boolean };
/** a Toa Payoh Open match being played: which of the eight, the lineup (never the side panel's), who is too tired for
 *  their training to count, the pair if the two are one, what the rivals remember (`known`), and what we repeat (`h`) */
export interface OpenMatch { i: number; div: number; mate: string; bench: string; tired: string[]; pair: Pair | null; known: Known | null; h: Habits; subbed: string; pairLeft: number }
/** a booked Open match: its place in the league, the win bonus, the trophy's coins, and what this rival will remember */
export interface OpenResult { i: number; us: number; them: number; club: string; bonus: number; cup: number; coins: number; noted: Known | null; league: League }
/** a doubles match being played: a cup round, or a quick one (`cup` false) */
export interface DuoMatch { cup: boolean; round: number; again: boolean }
/** a booked doubles match; `state` is the cup's after it ('on' to go on), and null for a quick one */
export interface DuoResult { cup: Cup | null; state: 'on' | 'won' | 'lost' | null; round: number; us: number; them: number; club: string; bonus: number; trophy: number; coins: number }
/** a Captain's night being played (`lib/takraw-nights.ts`): the night's club and rule, the referee's call when it is
 *  broken, the breaks so far, and the last lane spiked (0–2), serve served ('plain', 'kuda', 'curve') or set played
 *  ('normal', 'high', 'quick') for the nights that forbid the same one twice. No Sepak meter at night, so no Gunting */
export interface NightMatch { id: string; rule: NightRule; txt: string; foul: string; fouls: number; last: number | string | null }
/** a booked night: won is its star; `first` the first star (with its coins), `all` the twelfth */
export interface NightResult extends NightBook { id: string; us: number; them: number; fouls: number; stars: number }
export interface Stats { touches: number; perfect: number; digs: number; misses: number; kills: number; drops: number; aces: number; stuffs: number; gunting: number; sunbacks: number; longest: number; kudas: number; kudaAces: number; dives: number; dblocks: number; feints: number; curves: number; counters: number }
const freshStats = (): Stats => ({ touches: 0, perfect: 0, digs: 0, misses: 0, kills: 0, drops: 0, aces: 0, stuffs: 0, gunting: 0, sunbacks: 0, longest: 0, kudas: 0, kudaAces: 0, dives: 0, dblocks: 0, feints: 0, curves: 0, counters: 0 });
export interface G {
  mode: 'menu' | 'match' | 'drill'; club: Club; story: boolean; us: number; them: number; serve: 'us' | 'them'; run: boolean; paused: boolean; over: boolean;
  meter: number; rally: number; log: string[]; lastRally: number; drill: { i: number; id: string; got: number; goal: number; target: number | null } | null; mateNow: Mate; earned: number;
  meterTold: boolean; chTold: boolean; setTold: boolean; skipped: boolean; st: Stats; sets: Record<SetKind, number>; venue: VenueId; spikes: Record<SpikeKind, number>;
  sunTold: boolean; kudaTold: boolean; diveTold: boolean; dblockTold: boolean; feintTold: boolean;
  toLeft: number; toUsed: boolean; toTold: boolean; toWon: boolean;
  subUsed: boolean; subNext: boolean; benchNow: string; iceLeft: number; iceMate: string; subOn: boolean; subTold: boolean;
  counterReady: boolean; rallyLeft: number; rallyUsed: boolean;
  daily: DailyMatch | null; open: OpenMatch | null; dbl: DuoMatch | null; night: NightMatch | null;
  bo3: boolean; set: number; won: { us: number; them: number }; scores: [number, number][]; brk: { n: number; us: boolean; a: number; b: number; next: 'us' | 'them'; nextStyle?: string } | null; setStyle: string; setPtTold: boolean; lostLast: boolean;
}
/** a cup set: first to 11, win by two, and 13 wins it outright; two sets win the match. (Sets to 15 made a best of three about twice as long as a game to 21; to 11 it is about 1.2 times, see docs/takraw.md) */
export const BO3 = { to: 11, cap: 13, need: 2, brk: 3.2 };

export type Takraw = ReturnType<typeof createTakraw>;

/** one engine for the page's lifetime, like the prototype's module: clock, ball and flight carry across matches */
export type MatchPlan = 'wide' | 'short' | 'fast' | 'cover';
export function courtReport() {
  return {
    attempts: [0, 0, 0, 0, 0, 0], saves: [0, 0, 0, 0, 0, 0],
    recent: [] as number[], misses: {} as Record<string, number>,
    plan: null as MatchPlan | null,
  };
}

// Each row runs left to right, with the back court first.
export function readCourt(recent: number[]) {
  const left = recent.filter(i => i % 3 === 0).length;
  const right = recent.filter(i => i % 3 === 2).length;
  const short = recent.filter(i => i >= 3).length;
  return { lean: left >= 3 ? -1 : right >= 3 ? 1 : 0, forward: short >= 3 };
}

export function createTakraw(opts: { seed?: number; save?: Save; random?: () => number } = {}) {
  /** the dice: one stream for the page's lifetime, reseeded only by the daily rally (the same match for everyone) */
  let src = opts.random ?? rng(opts.seed ?? 1);
  const rnd = () => src(), rr = (a: number, b: number) => a + rnd() * (b - a), pick = <T,>(a: T[]): T => a[Math.floor(rnd() * a.length)];
  const P: Save = opts.save ?? freshSave();
  const events: TkEvent[] = [];
  const emit = (e: TkEvent) => { events.push(e); };
  const save = () => emit({ type: 'save' });
  const sfx = (n: Sfx, q?: number) => emit({ type: 'sfx', n, q });
  const hud = () => emit({ type: 'hud' });

  /* ---------- game state ---------- */
  const myMate = () => MATES.find((m) => m.id === P.mate) || MATES[0];
  /** who starts: the side panel's teammate, or the Open's own pick */
  const mateSel = (): Mate => (G.dbl ? NOBODY : G.open && MATES.find((m) => m.id === G.open!.mate)) || myMate();
  const G: G = { mode: 'menu', club: CLUBS[1], story: false, us: 0, them: 0, serve: 'us', run: false, paused: false, over: false,
    meter: 0, rally: 0, log: [], lastRally: 0, drill: null, mateNow: myMate(), earned: 0, meterTold: false, chTold: false, setTold: false, skipped: false, st: freshStats(), sets: { normal: 0, high: 0, quick: 0 },
    venue: 'home', spikes: { normal: 0, sunback: 0 }, sunTold: false, kudaTold: false, diveTold: false, dblockTold: false, feintTold: false, toLeft: 0, toUsed: false, toTold: false, toWon: false, subUsed: false, subNext: false, benchNow: '', iceLeft: 0, iceMate: '', subOn: false, subTold: false, counterReady: false, rallyLeft: 0, rallyUsed: false, daily: null, open: null, dbl: null, night: null,
    bo3: false, set: 1, won: { us: 0, them: 0 }, scores: [], brk: null, setStyle: '', setPtTold: false, lostLast: false };
  /** the club as the league has it: season nine's change `G.club` to their next set's style between sets */
  let baseClub: Club = G.club;
  const shoe = () => SHOES[P.shoesOn];
  const isHome = () => G.venue === 'home' || G.venue === 'legends';
  /* no timing: a ball that reaches a player standing in its ring is played. Within the perfect spot it is a perfect
     touch; anywhere else in the ring, a good one. Tape widens the spot, knee guards (and Mochi) the dig spot and reach; the gold/platinum knee levels 6–9 add reach only. */
  /** the current teammate's training level, 0 for anyone else */
  const tr = (id: string) => (G.mateNow.id === id ? (G.open?.tired.includes(id) ? 0 : P.train[id] || 0) + (G.iceLeft > 0 && G.iceMate === id ? ICE.step : 0)   // the ice box: a step up for a fresh sub
    + (G.open && G.open.pairLeft > 0 && G.open.subbed === id ? 1 : 0) : 0);   // the Open: tired, training counts for nothing; a paired sub, a step up
  /** a single game to 11, capped at 13: the dailies and the Toa Payoh Open */
  const short = () => !!(G.daily || G.open || G.dbl);
  /** doubles: who is on court, where they stand, and who serves for us */
  const duo = () => !!G.dbl, ours = () => (G.dbl ? DUO_OURS : OURS), thems = () => (G.dbl ? DUO_THEIRS : THEIRS), server = () => (G.dbl ? 'enzo' : 'mate');
  const homeOf = (k: string): [number, number] => (G.dbl ? (A[k].them ? G.serve === 'us' : G.serve === 'them') ? DUO_RECEIVE[k] : DUO_HOME[k] : HOME[k]);
  const perfR = (kind: string) => ((P.assist ? PERF_R + .04 : PERF_R) + P.tape * .04) * (kind === 'dig' ? (1 + Math.min(5, P.knees) * .12 + (G.mateNow.id === 'mochi' ? .3 + tr('mochi') * .1 : 0)) : 1)
    * (G.mode === 'match' && G.them > G.us ? 1 + P.balm * .1 : 1)   // Tiger Balm: a bigger spot while behind
    * (G.mateNow.id === 'tukae' && G.lostLast && G.mode === 'match' ? 1.2 + tr('tukae') * .08 : 1)   // Tukae steadies the team after a lost point
    * (shoe().perf ?? 1)   // a side-grade pair's perfect spot (1 for the ladder's, so nothing changes)
    * (isHome() ? 1 + P.leds * .04 : 1)   // the LED court lights, at home only (x1 at level 0)
    * (isHome() && G.lostLast && G.mode === 'match' ? 1 + P.stand * .05 : 1)   // the bigger stand: the home crowd steadies us after a lost point
    * (G.toLeft > 0 && G.mode === 'match' ? TIMEOUT.perf : 1)   // our timeout, while it lasts
    * (G.mateNow.id === 'kenji' && G.rally >= KENJI.at ? 1 + KENJI.perf + tr('kenji') * KENJI.step : 1);   // Kenji: hot-spring calm in long rallies
  const reachOf = (kind: string) => .66 + (kind === 'dig' && playingPlan('cover') ? .18 : 0) + (P.assist ? .06 : 0) + (kind === 'dig' ? .1 + P.knees * (G.dbl ? DUO.knee : .15) + (shoe().dig ?? 0) + (G.mateNow.id === 'marsey' ? .2 + .03 * tr('marsey') : 0) : P.physio * GEAR.physio);   // the physio room: every touch but a dig
  /** chance a serve comes off perfect: Tupai (and his training) and the Nike headband */
  /** how far Enzo's sets to Dora's spike stray, times this: Lulu's perk, 0.07 less a training level to 3, then 0.03 (0.03 at 5) */
  const setErr = () => (G.mateNow.id === 'lulu' ? Math.max(0, .3 - Math.min(3, tr('lulu')) * .07 - Math.max(0, tr('lulu') - 3) * .03) : 1);   // 0 at level 6, which only the ice box reaches
  const servePerf = () => Math.min(.95, (G.mateNow.id === 'tupai' ? .55 + Math.min(5, tr('tupai')) * .05 : .35) + P.band * .07);   // the cap only bites past training level 3; his gold/plat levels only make perfect serves harder to return
  const blockReach = () => .4 + P.sleeves * .12 + (G.mateNow.id === 'kopi' ? .6 + tr('kopi') * .1 : G.mateNow.id === 'boon' ? .35 + tr('boon') * .08 : 0) + (shoe().block ?? 0);
  const blockWin = () => .15 + P.tape * .02 + (P.assist ? .04 : 0);
  /** late in a game, for the Polar watch: either side within `GEAR.late` points of the target (16 of 21, 6 of 11) */
  const late = () => G.mode === 'match' && Math.max(G.us, G.them) >= (G.bo3 ? BO3.to : G.night ? NIGHT.to : short() ? DAILY_TARGET : 21) - GEAR.late;
  /** what a perfect touch adds to the Sepak meter: the competition ball, Polar watch, Onitsuka shoes and Captain's Rally */
  const meterGain = () => (.45 + P.ball * .12 + (late() ? P.watch * GEAR.watch : 0)) * (shoe().meter ?? 1) * (G.rallyLeft > 0 ? CAP_RALLY.meter : 1)
    * (G.mateNow.id === 'pip' && G.rally <= 4 ? 1.3 + tr('pip') * .05 : 1);
  /** the chance a dive save pops up to a teammate (else a free ball over): Salonpas patches raise it */
  const diveUp = () => DIVE.up + P.patches * GEAR.patch;
  /** the chance a spike that is not perfect goes into the net: the team towel lowers it */
  const netOdds = () => .05 - P.towel * GEAR.towel;
  /** their blockers' stuff odds on our spikes, times this: the gym lowers it */
  const stuffBy = () => 1 - P.gym * GEAR.gym;
  /** away courts: every flight time scaled (rain), and under a low roof no high sets and flatter balls */
  const vt = (T: number) => T * VENUES[G.venue].flight;
  const lowRoof = () => VENUES[G.venue].lowRoof;
  /** the sunback opens with season two (the Geckos beaten), so the first season stays one spike */
  const sunOpen = () => G.mode === 'match' && !!P.beaten.gecko;
  /** the kuda serve opens with season four (the cup final won); its drill teaches it whatever the save */
  const kudaOpen = () => G.mode === 'match' ? !!P.beaten.heron : G.mode === 'drill' && (G.drill?.id === 'kuda' || G.drill?.id === 'curve');
  /** the dive save opens with season five (the invitational final won); its drill teaches it whatever the save */
  const diveOpen = () => G.mode === 'match' ? !!P.beaten.siamese : G.mode === 'drill' && G.drill?.id === 'dive';
  /** the double block opens with season six (the island tour won); its drill teaches it whatever the save */
  const dblockOpen = () => duo() ? false : G.mode === 'match' ? !!P.beaten.peacock : G.mode === 'drill' && G.drill?.id === 'dblock';
  /** the timeout opens with season seven (the World Cup won); it has no drill: its first use is taught in a match */
  let report = courtReport();
  let adaptation = 0;
  /** how hard these rivals scout us (`SCOUT`), and what they have seen: our last serves (kind and lane), this set's Guntings */
  let scoutTold = 0;   // the ticker explains each thing they read (serve 1, Gunting 2, block 4) once a match
  let scout = 0, seenServes: string[] = [], seenGuns: number[] = [], seenBlocks: boolean[] = [];
  /** the point each scouted play was seen on: a play older than `SCOUT.forget` points is forgotten, however few came since */
  let ptsSeen = 0, forget = SCOUT.forget;   // the Open's higher divisions remember longer: `forget` + 2 a division
  const seenAt = { serves: [] as number[], guns: [] as number[], blocks: [] as number[] };
  const seen = () => ({ serves: seenServes, guns: seenGuns, blocks: seenBlocks } as Record<keyof typeof seenAt, unknown[]>);
  const see = (k: keyof typeof seenAt, v: never) => { const a = seen()[k], at = seenAt[k]; a.push(v); at.push(ptsSeen); if (a.length > SCOUT.last) { a.shift(); at.shift(); } };
  const fade = () => { const A = seen(); for (const k of ['serves', 'guns', 'blocks'] as const) { const a = A[k], at = seenAt[k]; at.splice(0, at.length - a.length); while (at.length && at[0] <= ptsSeen - forget) { a.shift(); at.shift(); } } };
  const laneOf = (x: number) => (x < 2 ? 0 : x > 4.1 ? 2 : 1);
  let netAt = -1, netX = 3.05;
  const playingPlan = (plan: MatchPlan) => G.mode === 'match' && G.toLeft > 0 && report.plan === plan;
  function shiftDefence() {
    if (!adaptation || G.mode !== 'match') return;
    const { lean, forward } = readCourt(report.recent);
    if (!lean && !forward) return;
    // Middle-wall teams hold their front pair closer together. Mobile two-hitter
    // teams can press farther up the court to cover a string of drops.
    const lateral = G.club.p.midWall ? .22 : .42;
    const press = G.club.p.twoHitters ? .65 : .47;
    if (duo()) return rivalsRecover();
    for (const k of THEIRS) {
      const a = A[k];
      const back = k === 'o3';
      a.tx = HOME[k][0] + lean * adaptation * (back ? .86 : lateral);
      a.tz = HOME[k][1] - (forward ? adaptation * (back ? 1.25 : press) : 0);
    }
  }
  function matchPoint() {
    if (G.mode !== 'match' || !G.run || G.over || G.brk) return false;
    const target = G.bo3 ? BO3.to : G.night ? NIGHT.to : short() ? OPEN_TARGET : 21;
    const cap = G.bo3 ? BO3.cap : G.night ? NIGHT.to : short() ? OPEN_CAP : 25;
    return (['us', 'them'] as const).some(side => {
      const other = side === 'us' ? 'them' : 'us';
      return (!G.bo3 || G.won[side] === BO3.need - 1) &&
        (G[side] === cap - 1 || (G[side] >= target - 1 && G[side] > G[other]));
    });
  }
  const timeoutOpen = () => G.mode === 'match' && !!P.beaten.sunbear;
  /** the feint opens with season eight (the King's Cup won); its drill teaches it whatever the save */
  const feintOpen = () => G.mode === 'match' ? !!P.beaten.elephant : G.mode === 'drill' && G.drill?.id === 'feint';
  /** season ten: curve serve opens once the Asian Games (Snow Monkeys) are won */
  const curveOpen = () => (G.mode === 'match' || (G.mode === 'drill' && G.drill?.id === 'curve')) && !!P.beaten.snowmonkey;
  /** season eleven: quick counter opens once the World Tour (Bison) is won */
  const counterOpen = () => (G.mode === 'match' || (G.mode === 'drill' && G.drill?.id === 'counter')) && !!P.beaten.bison;
  /** season twelve: captain's rally opens once the Olympic Exhibition (Lions) is won */
  const rallyOpen = () => (G.mode === 'match' || (G.mode === 'drill' && G.drill?.id === 'rally')) && !!P.beaten.lion;
  /** Juma's Lionheart perk: active in a deciding set or while trailing by 2+ */
  const jumaClutch = () => G.mateNow.id === 'juma' && G.mode === 'match' && ((G.bo3 && G.set >= 3) || G.them - G.us >= 2);
  /** their blockers commit early to the lane our spike is shaped for: the SEA Games sides, and the feint drill */
  const commitOpen = () => G.mode === 'match' ? !!G.club.p.commit : G.mode === 'drill' && G.drill?.id === 'feint';
  /** the feint window's start, before contact: Oakley glasses and Feiyue shoes open it sooner (+0 at level 0) */
  const feintLead = () => FEINT.lead + P.oakley * FEINT.glass + (shoe().feint ?? 0) + (G.night?.rule === 'cmtLane' ? NIGHT.feintLead : 0);   // the jumping-blocker night: his jump comes a beat sooner
  /** Henning's notebook: their spikes aim at our gaps this much as often (1 with anyone else on court) */
  const notebook = () => (G.mateNow.id === 'henning' ? .75 - tr('henning') * .03 : 1);
  /** ↑ (or W) held: Space on a red lane is then the double block */
  const upHeld = () => !!(K.ArrowUp || K.KeyW);
  /** the double block's reach: the single block's twice over, at most `DBLOCK.wide` m more */
  const dblockReach = () => blockReach() + Math.min(blockReach(), DBLOCK.wide);
  /** Batu's night eyes: their fakes and drifting lanes move this much sooner (0 with anyone else on court) */
  const nightEyes = () => (G.mateNow.id === 'batu' ? .1 + tr('batu') * .02 : 0);
  /** when the dive ring lights, and until when: diving pads light it sooner */
  const diveFrom = (n: Need) => n.Tc - DIVE.pre - P.pads * DIVE.pad, diveTo = (n: Need) => n.Tc + DIVE.post;
  /** how well the blockers read a kind of spike: by its share of our spikes so far this match */
  const learn = (k: SpikeKind) => { const n = G.spikes.normal + G.spikes.sunback, sh = n ? G.spikes[k] / n : k === 'normal' ? 1 : 0; return sh >= 1 ? 1 : .4 + .6 * sh; };

  /* ---------- actors ---------- */
  const A: Record<string, Actor> = {};
  function makeActors() { for (const k in A) delete A[k]; for (const [k, [x, z]] of Object.entries(G.dbl ? DUO_HOME : HOME)) A[k] = { k, x, z, h: 0, vh: 0, them: k[0] === 'o', tx: x, tz: z, act: null, actUntil: 0, air: null, flip: 1, dist: 0, moving: false, land: -9, snap: null, ph: rnd() * 6 }; }
  makeActors();
  /** Dora and Enzo wear the kit look of the shoes they have on (`dora-club`, `enzo-pro`); everyone else keeps theirs */
  const kitSpr = (k: string) => shoe().look ? `${k}-${shoe().look}` : k;
  const sprOf = (a: Actor) => a.them ? G.club.spr : a.k === 'mate' ? G.mateNow.spr : kitSpr(a.k);
  const hmOf = (a: Actor) => a.them ? G.club.hm : a.k === 'mate' ? G.mateNow.hm : 1.25;
  const speedOf = (a: Actor) => a.them ? G.club.p.spd : (4.4 + shoe().spd)
    * (G.mateNow.id === 'eira' && late() ? 1.12 + tr('eira') * .02 : 1)
    * (G.mateNow.id === 'boon' ? .9 + Math.min(3, tr('boon')) * .03 : 1)
    * (G.mateNow.id === 'haneul' ? 1.06 + tr('haneul') * .02 : 1)   // Haneul counts the steps
    * (G.rally >= TOUR_GEAR.socksAt && P.socks > 0 ? 1 + P.socks * TOUR_GEAR.socksSpd : 1)   // compression socks in long rallies
    * (G.rallyLeft > 0 ? CAP_RALLY.spd : 1);   // Captain's Rally surge
  function act(a: Actor, name: string, dur: number, flip?: number) { a.act = name; a.actUntil = clock + dur; if (flip) a.flip = flip; }
  function jump(a: Actor, kind: string, v?: number) { if (a.h > 0) return; a.vh = v || (a.them ? 4.4 : 4.4 + shoe().jump); a.h = .001; a.air = kind; }
  function poseOf(a: Actor) {
    if (a.h > 0) return a.air || 'spike';
    if (a.act && clock < a.actUntil) return a.act;
    if (clock - a.land < .16) return 'land';
    if (a.moving) return 'run' + (1 + Math.floor(a.dist / .3) % 4);
    return 'ready';
  }
  // the cup clubs head every third touch or so: only the picture changes, nothing is drawn from the dice
  let cupTouch = 0;
  const touchPose = () => G.club.p.header || (seasonOf(G.club.id) >= 3 && ++cupTouch % 3 === 0) ? 'head' : 'kick';
  const setPose = () => G.club.p.header ? 'head' : 'set';

  /* ---------- engine state ---------- */
  let clock = 0, B: Flight | null = null, lastB: Flight | null = null, need: Need | null = null, threat: Threat | null = null, ctrl: string | null = null, touch = 0, timers: { t: number; f: () => void }[] = [];
  const ball = { x: 3, z: 2, h: 0, spin: 0 };
  /** our serve waits for Space (or tosses itself after a while): this starts the toss */
  let toss: (() => void) | null = null;
  let ballOn = false, trailKind: string | null = null, fx: Fx[] = [], shake = 0, callT = 0, tickT = 0;
  let call = '', ticker: { head: string; text: string } | null = null;
  /** views every 1/60 s, 10 s deep: the ball trail reads the last few, replays start as far back as the play they show */
  const hist: View[] = [];
  /** this rally's highlights for the replay: our dig (when, and whether perfect), and how many perfect touches in a row we have this possession */
  let dig: { t: number; perfect: boolean } | null = null, chain = 0;
  /** the rally's dive save, if any: the replay starts there and the point's call says so */
  let dove: { t: number } | null = null;
  const K: Record<string, boolean> = {};
  /** when each key went down: a set is chosen only by an arrow pressed after the setter's feet planted */
  const downAt: Record<string, number> = {};
  let beforeStep: (() => void) | null = null;
  const after = (t: number, f: () => void) => timers.push({ t: clock + t, f });
  function fly(to: { x: number; z: number; h?: number }, T: number, peak: number, then?: () => void, bend?: number) { if (lowRoof()) peak = Math.min(peak, ROOF); B = { x0: ball.x, z0: ball.z, h0: ball.h, x1: to.x, z1: to.z, h1: to.h || 0, t0: clock, T: Math.max(.05, T), peak, bend, then }; ballOn = true; }
  function say(t: string, d = 1.4) { call = t; callT = clock + d; }
  /** Seasons with `sg: true` (World Cup through Olympic Exhibition): playing as Singapore; everything else (including Season 12 Homecoming): Toa Payoh */
  const isSG = () => G.story && !!SEASON_BY_N[seasonOf(G.club.id)]?.sg;
  const lineFits = (s: string) => (isSG() ? !/\bToa Payoh\b/.test(s) : !/\bSingapore\b(?! Expo)/.test(s));
  const talkFits = (t: Talk) => lineFits(t.line) && (!duo() || duoFits(t.line));
  /** the announcer while the ball is in play (matches only): a gap since he last spoke, and each kind's lines in turn, so
   *  he never touches the game's dice */
  let voiceAt = -1e9, serves = 0, longTold = false; const vIdx: Partial<Record<RallyKind, number>> = {};
  function rv(k: RallyKind, gap = 3.5) {
    if (G.mode !== 'match' || G.over || !G.run || clock - voiceAt < gap) return;
    const a = RALLY_CALL[k].filter(lineFits); if (!a.length) return;
    const i = vIdx[k] ?? 0; vIdx[k] = i + 1; voiceAt = clock;
    emit({ type: 'voice', line: a[i % a.length], low: true });
  }
  const longRally = () => { if (G.rally >= 6 && !longTold) { longTold = true; rv('long', 2.5); } };
  /* between the points: one line in the gap after each serve starts (see `between`). What happened at the point waits
     in `pend` (a stat or the coach's challenge beats a run of points); otherwise a line set by the points played
     (the club, the banter with Auntie Rosnah, the court), and otherwise the score. All counters, no dice. */
  let later: Talk[] = [], pend: { t: Talk; pri: number } | null = null, runUs = 0, runThem = 0, deficit = 0, moTold = new Set<string>(), used = new Set<string>(), talkN = 0;
  const moN: Partial<Record<MoKind, number>> = {};
  const queue = (t: Talk | undefined, pri: number, key: string) => { if (!t || moTold.has(key)) return; moTold.add(key); if (!pend || pri >= pend.pri) pend = { t, pri }; };
  /** a run of points can come again (each time the next line); a comeback, a six-point lead or deficit once a match */
  const mo = (k: MoKind, again = false) => { const a = MOMENTUM[k].filter(talkFits); if (!a.length) return; const i = moN[k] ?? talkN; if (again) moTold.delete(k); if (!moTold.has(k)) moN[k] = i + 1; queue(a[i % a.length], 1, k); };
  const clubTalk = () => (CLUB_TALK[G.club.id.replace(/2$/, '')] || []).filter(talkFits);
  /** the line at points played `tp` in this game or set, used once per match */
  function scheduled(tp: number): Talk | null {
    const take = (a: Talk[]) => { const t = a.find((x) => !used.has(x.line)); if (t) used.add(t.line); return t || null; };
    const banter = BANTER.filter(talkFits), colour = (COLOUR[G.venue] || []).filter(talkFits);
    const at: Record<number, () => Talk | null> = { 3: () => take(clubTalk()), 9: () => take(banter.slice(talkN % banter.length).concat(banter)),
      14: () => take(colour), 19: () => take(clubTalk()), 25: () => take(banter.slice((talkN + 3) % banter.length).concat(banter)),
      31: () => take(colour), 37: () => take(banter.slice((talkN + 5) % banter.length).concat(banter)) };
    return at[tp]?.() ?? null;
  }
  function between() {
    if (G.mode !== 'match' || G.over || !G.run || G.brk || clock - voiceAt < 2.2) return;
    const server = G.serve === 'us' ? G.us : G.them, other = G.serve === 'us' ? G.them : G.us;
    const sch = scheduled(G.us + G.them); if (sch) later.push(sch);   // a club, banter or colour line bumped by a stat or a run waits for the next serve
    const t = pend?.t ?? later.shift() ?? scoreTalk(server, other); pend = null;
    if (!t) return;
    voiceAt = clock - 1.2; emit({ type: 'voice', line: t.line, low: true, clips: t.clips });   // short, so the rally's own calls (3.5 s apart) still get in; the page drops one if he is still talking
    if (!t.clips.length && !(ticker && clock < tickT)) tick(t.line, 3.8);   // unrecorded text-only commentary shows on Uncle Lim's ticker until TTS clips are added
  }
  /** after a point: runs, comebacks, a big lead, a stat reaching a count, the coach's challenge almost done */
  function noticePoint(us: boolean, before: Stats) {
    const a = G.us, b = G.them, S = G.st;
    if (us) { runUs++; runThem = 0; } else { runThem++; runUs = 0; }
    if (runUs === 5) mo('run5', true); else if (runUs === 3) mo('run3', true);
    if (runThem === 3) mo('them3', true);
    if (b > a) deficit = Math.max(deficit, b - a);
    if (us && a === b && deficit >= 4) mo('level');
    if (us && a - b === 1 && deficit >= 4) mo('ahead');
    if (a > b) deficit = 0;
    if (us && a - b === 6) mo('pull');
    if (!us && b - a === 6) mo('behind');
    for (const [k, t] of Object.entries(STAT_TALK)) {
      const [stat, n] = k.split('-'); if (stat === 'ch') continue;
      const now = (S as unknown as Record<string, number>)[stat], was = (before as unknown as Record<string, number>)[stat];
      if (now >= +n && was < +n) queue(t, 2, k);
    }
    const ch = G.story ? CHALLENGES[G.club.id] : G.daily ? G.daily.goal : null;
    if (ch && !['margin', 'sets', 'longest'].includes(ch.stat)) {
      const left = ch.n - challengeGot(ch.stat);
      if (left === 1 || left === 2) queue(STAT_TALK[`ch-${left}`], 3, `ch-${left}`);
    }
  }
  function tick(t: string, d = 3.2) { ticker = t ? { head: 'Uncle Lim, on the mic', text: t } : null; tickT = clock + d; }
  function puff(x: number, z: number, n = 6, col = 'rgba(230,220,200,') { for (let i = 0; i < n; i++) fx.push({ x: x + rr(-.25, .25), z: z + rr(-.15, .15), r: rr(.08, .16), vr: rr(.5, .9), life: .5, t: 0, col }); }
  function sparkle(x: number, z: number, h: number) { fx.push({ ring: true, x, z, h, t: 0, life: .35 }); }
  /** visual-only impact shockwave for signature plays (Gunting, Kuda, double/stuff blocks, feints): draws no dice */
  function burst(x: number, z: number, h: number, col: string, r = 110) { fx.push({ burst: true, x, z, h, r, col, t: 0, life: .36 }); }
  const meterUI = hud;

  /* incoming ball for us: who plays it, where, when */
  function nearestUs(L: { x: number; z: number }) { let who = 'enzo', best = 1e9; for (const k of ours()) { const a = A[k]; if (a.h > 0) continue; const d = Math.hypot(a.x - L.x, a.z - L.z); if (d < best) { best = d; who = k; } } return who; }
  function incoming(L: { x: number; z: number }, T: number, peak: number, kind: string, who?: string | null, o: { showAt?: number; trail?: string | null; set?: SetKind } = {}) {
    L.x = clamp(L.x, .3, CW - .3); L.z = clamp(L.z, .4, NZ - .3); T = vt(T);
    ctrl = who || nearestUs(L);
    const hc = kind === 'spike' ? 1.75 : kind === 'dig' ? .3 : kind === 'serve' ? .7 : .55;
    const n: Need = { x: L.x, z: L.z, Tc: clock + T, kind, swung: false, who: ctrl, miss: null, showAt: o.showAt || 0, prejump: false, set: o.set };
    need = n; threat = null; covering = false; if (duo()) rivalsRecover();
    trailKind = o.trail || null;
    fly({ x: L.x, z: L.z, h: hc }, T, peak, () => { if (need === n) arrive(n); });
  }
  function fall(n: Need) {
    const o = lastB || { x0: ball.x, z0: ball.z };
    fly({ x: ball.x + (ball.x - o.x0) * .08, z: ball.z + (ball.z - o.z0) * .08, h: 0 }, .24, 0, () => {
      if (need !== n) return;
      need = null; puff(ball.x, ball.z); sfx('bounce');
      if (G.mode === 'drill') return drillResult(false, n.miss ? n.miss + '. Try again.' : 'It dropped. Try again.');
      if (n.open) { n.miss = n.open === 'bare' ? 'Nobody at the back! Run Enzo back as soon as he has kicked' : 'Into the open court'; rv('duoGap', 0); }
      if (n.kind === 'dig' || (n.kind === 'recv' && touch === 0)) {
        const receiver = n.who === 'mate' ? G.mateNow.id : n.who;
        report.misses[receiver] = (report.misses[receiver] || 0) + 1;
      }
      point(false, n.kind === 'serve' ? (n.miss ? 'Serve fault: ' + n.miss.toLowerCase() : 'Serve fault') : (n.miss || 'It drops in'), { kind: 'lost' });
    });
  }

  /* the kick button */
  function keysAim() {
    const ax = (K.ArrowLeft || K.KeyA) ? -1 : (K.ArrowRight || K.KeyD) ? 1 : 0;
    const az = (K.ArrowUp || K.KeyW) ? 1 : (K.ArrowDown || K.KeyS) ? -1 : 0;
    return { ax, az };
  }
  /** the aim latched to a Space press: an arrow held then, or tapped within AIM_LATCH s either side of it */
  function aimAt(t: number, held: { ax: number; az: number }) {
    const near = (c: string) => downAt[c] != null && Math.abs(downAt[c] - t) <= AIM_LATCH;
    const ax = held.ax || (near('ArrowLeft') || near('KeyA') ? -1 : near('ArrowRight') || near('KeyD') ? 1 : 0);
    const az = held.az || (near('ArrowUp') || near('KeyW') ? 1 : near('ArrowDown') || near('KeyS') ? -1 : 0);
    return { ax, az };
  }
  /** Space: a block when the red lane is up, otherwise Dora's call to spike the set (any time while it is in the air;
   *  the arrow held now picks the corner). Every other touch plays itself when the ball arrives. */
  function press() {
    if (!G.run || G.paused) return;
    if (toss) { const f = toss, a = keysAim(), t0 = clock; toss = null; call = ''; callT = 0; f(); if (need) { need.aim = a; need.pressAt = t0; } return; }
    // the kuda: Space again while the serve ring is gold. Before the gold it is a normal serve, so mashing does nothing
    if (need && need.kind === 'serve' && kudaOpen() && !need.lob && !need.kuda && !need.curve && !need.early) {
      if (need.Tc - clock > KUDA.win) { need.early = true; say('Too early for the kuda: a normal serve', 1.5); }
      else { need.kuda = true; say('Kuda!', .6); }
      return;
    }
    if (threat && !threat.done && ctrl === 'dora' && A.dora.h === 0 && !threat.jumped) {
      threat.jumped = clock; jump(A.dora, 'block'); sfx('jump');
      A.dora.x = clamp(A.dora.x + clamp(threat.x - A.dora.x, -.25, .25), .2, CW - .2);   // a lunge toward the lane
      if (dblockOpen() && upHeld()) dblockUp(threat);
      if (G.night && (G.night.rule === 'noBlock' || (G.night.rule === 'single' && !threat.dbl))) foul();
      return;
    }
    // the dive save: Space while the ring is lit blue. In a match a press before that is a late block press, ignored;
    // the drill, which has no block, counts it too early (nobody dives) to teach the timing, and says when it was late
    const dn = need;
    if (dn && dn.dive && !dn.dove && !dn.diveEarly && diveOpen()) {
      if (clock < diveFrom(dn)) { if (G.mode === 'drill') { dn.diveEarly = true; say('Too early to dive', 1.1); } return; }
      if (clock > diveTo(dn)) { if (G.mode === 'drill') dn.miss = 'Too late: press Space as soon as the ring lights up blue'; return; }
      dn.dove = true; const p = A[dn.who];
      act(p, 'dive', Math.max(.5, dn.Tc - clock + .5), dn.x < p.x ? -1 : 1); sfx('jump');
      if (clock >= dn.Tc) return diveTouch(dn);   // already falling: the dive gets there now
      p.snap = { x: dn.x, z: dn.z, until: dn.Tc + .05, k: .12 };   // a long glide to the ball
      return;
    }
    const n = need; if (!n || n.kind !== 'spike' || n.swung || clock < n.showAt) return;
    n.swung = true; n.aim = keysAim(); n.pressAt = clock; say(n.aim.az < 0 ? 'Soft drop!' : 'Spike!', .5);
  }
  /** the double block goes up: the teammate comes up from the back to Dora's side and jumps with her. The painted pose
   *  leans to its right, so it stands on her left and leans in, or on her right, mirrored, when she is by the left line */
  function dblockUp(t: Threat) {
    t.dbl = true; const m = A.mate, left = A.dora.x > 1.3, x = clamp(A.dora.x + (left ? -.85 : .85), .25, CW - .25);
    m.snap = { x, z: clamp(A.dora.z, 4.6, NZ - .3), until: t.Ts + .35, k: .3 };
    act(m, 'dblock', Math.max(.4, t.Ts - clock + .35), left ? 1 : -1); m.flip = left ? 1 : -1;
    after(.1, () => { if (!t.done || clock < t.Ts + .2) jump(m, 'dblock'); });
    // say at once what went wrong: an early wall gets tipped over, and the double block is wide but not that wide
    if (clock < t.Ts - DBLOCK.read) say('Too early! Wait for the gold: they will tip it over', 1.4);
    else if (Math.abs(A.dora.x - t.x) >= dblockReach()) say('Too far from the red lane: it goes past', 1.4);
    else { say('Double block!', .6); rv('dblock', 0); }
    if (G.mode === 'match' && !P.dblock) { P.dblock = true; save(); }
  }
  /** C: the curve serve (season ten), called on the gold serve ring to bend the ball laterally in mid-air */
  function curveServe() {
    if (!G.run || G.paused || !curveOpen()) return;
    if (!need || need.kind !== 'serve' || need.lob || need.kuda || need.curve || need.early) return;
    if (need.Tc - clock > KUDA.win) { need.early = true; say('Too early for the curve: a normal serve', 1.5); return; }
    need.curve = true; say('Curve!', .6);
  }
  /** X: Dora's sunback, called like the spike but early. Too late, or with Enzo under the set, it is a normal spike */
  function sunback() {
    if (!G.run || G.paused || !sunOpen()) return;
    const n = need; if (!n || n.kind !== 'spike' || n.swung || clock < n.showAt) return;
    n.swung = true; n.aim = keysAim(); n.pressAt = clock;
    if (n.who !== 'dora') { say('Only Dora has the sunback: a normal spike', 1.3); return; }
    if (n.Tc - clock < SPIKES.sunback.early) { say('Too late for the sunback: call it as Enzo sets. A normal spike', 1.6); return; }
    n.sun = true; P.sunback = true; say('Sunback!', .6);
  }
  /** their greedy blocker commits (season eight): the lane our spike is shaped for is frozen (the arrow latched to Space,
   *  else one held now), and the front blocker nearest it lunges there and jumps. No dice */
  function commit(n: Need) {
    const lat = n.pressAt != null && n.aim ? aimAt(n.pressAt, n.aim) : { ax: 0, az: 0 }, ax = lat.ax || keysAim().ax, x = LANES[ax + 1];
    const b = duo() ? theirUp() : [A.o1, A.o2].sort((a, c) => Math.abs(a.x - x) - Math.abs(c.x - x))[0];
    n.cmt = { k: b.k, x, ax, at: clock };
    b.tx = clamp(x, .6, 5.5); b.snap = { x: clamp(x, .6, 5.5), z: b.z, until: clock + .14, k: .3 }; jump(b, 'block');
    if (G.mode === 'match' && feintOpen() && !P.feint && !G.feintTold && !(ticker && clock < tickT && /^(Coach's challenge|Today's goal)/.test(ticker.text))) { G.feintTold = true; tick(`New: the feint. Their blocker has jumped into the lane you shaped for: while he is in the air, tap the other arrow, the one the cyan band shows, and the spike goes there.`, 6); }
  }
  /** a fresh ← or → (dir −1 or 1) while our spike is called: once their blocker has committed and until `FEINT.close` s
   *  before contact, to another lane, it is the feint; before he commits it is only aim, after the window too late */
  function feintKey(dir: number) {
    const n = need; if (!n || n.kind !== 'spike' || !n.swung || n.feint != null || !feintOpen() || !G.run || G.paused) return;
    if (!n.cmt) { if (commitOpen() && n.who === ctrl) n.feintEarly = true; return; }
    if (dir === n.cmt.ax || n.sun || G.meter >= 5 || (n.aim && n.aim.az < 0) || K.ArrowDown || K.KeyS) return;   // the same lane, the sunback, the Gunting or a soft drop: nothing to switch
    if (clock > n.Tc - FEINT.close) { n.feintLate = true; return; }
    n.feint = dir; n.feintEarly = false;
    const a = A[n.who]; if (a.h > 0) { a.air = 'feint'; a.flip = dir < 0 ? -1 : 1; }
    say('Feint!', .6); rv('feint', 0);
    if (G.mode === 'match' && !P.feint) { P.feint = true; save(); }
  }
  /** the ball reaches the ring: played if the player is in it, quality by how close to the middle */
  function arrive(n: Need) {
    if (n.dove) return diveTouch(n);
    const p = A[n.who], d = Math.hypot(p.x - n.x, p.z - n.z);
    if (d > reachOf(n.kind) || (n.dive && G.mode === 'drill')) {   // the dive drill's ball is never reached on foot
      const missPose = n.kind === 'dig' ? 'dig' : n.kind === 'spike' ? null : 'kick';
      if (missPose) act(p, missPose, .4, n.x < p.x ? -1 : 1);
      n.miss = d > reachOf(n.kind) + .9 ? 'Too far from the ring' : 'Just outside the ring';
      if (G.mode === 'drill' && n.dive) n.miss = n.diveEarly ? 'Too early: wait for the ring to light up blue' : 'Out of reach: press Space as the ring lights up blue';
      if (G.mode === 'match') G.st.misses++; say(n.dive && G.mode === 'match' ? 'Out of reach: dive with Space on the blue ring' : n.miss, 1.1); sfx('whiff');
      return fall(n);
    }
    n.wild = scout > 0 && n.kind === 'dig' && d > SCOUT.edge && d > perfR('dig');
    if (n.wild && !duo() && rnd() < SCOUT.hot * scout) { act(p, 'dig', .5, n.x < p.x ? -1 : 1); n.miss = 'Too hot to hold at full stretch'; if (G.mode === 'match') G.st.misses++; say('Too hot to hold!', 1.1); sfx('kick', 0); return fall(n); }
    touchBall(n, d <= perfR(n.kind) ? 2 : 1);
  }
  /** a dive save: the diver lands at the ring and the ball comes up weak, to a teammate or over as a free ball the
   *  rivals always dig, so it is never a winner */
  function diveTouch(n: Need) {
    const p = A[n.who]; kicker = n.who;
    need = null; G.rally++; touch = 0; chain = 0;
    p.snap = { x: n.x, z: n.z, until: clock + .09 }; act(p, 'dive', .8, n.x < p.x ? -1 : 1); sfx('kick', 1); puff(n.x, n.z, 9); shake = .12;
    if (G.mode === 'drill') {
      fly({ x: clamp(n.x + rr(-.6, .6), .5, CW - .5), z: rr(3, 4.5), h: 0 }, 1.1, 2.2, () => puff(ball.x, ball.z, 4));
      return drillResult(true, 'Dive save! The ball stays alive.');
    }
    if (n.miss) G.st.misses--;   // dived as it fell: not a miss after all
    G.st.touches++; G.st.digs++; G.st.dives++; dove = { t: clock }; if (!P.dive) { P.dive = true; save(); }
    say('Dive save!', .9); rv('dive', 0);
    if (rnd() < diveUp()) {   // Salonpas: the save pops up to a teammate more often
      touch = 1; const nxt = p.k === 'enzo' ? 'dora' : 'enzo', tgt = A[nxt];
      if (counterOpen()) G.counterReady = true;
      incoming({ x: clamp(tgt.x, .6, CW - .6) + rr(-.5, .5), z: clamp(tgt.z, 1, 6) + rr(-.5, .5) }, 1.1, 2.6, 'recv', nxt);
    } else sendOver({ x: theirBack().x + rr(-.6, .6), z: theirBack().z + rr(-.6, .6) }, 1.4, 2.2, 'free', 1, { safe: true });
  }
  /* doubles: one up, one back. `covering`: our ball is over, and whoever kicked it (`kicker`) is still ours to run */
  let goldShare = 0, covering = false, kicker = 'dora', coverTold = false;
  const theirUp = () => (duo() ? (A.o1.z <= A.o2.z ? A.o1 : A.o2) : A.o1), theirBack = () => (duo() ? (theirUp() === A.o1 ? A.o2 : A.o1) : A.o3);
  /** the spot a player of ours covers while the ball is over there: Dora the middle of the net, Enzo the back */
  const coverSpot = (k: string) => ({ x: DUO_HOME[k][0], z: DUO_HOME[k][1] });
  /** where the player we are not running goes by themselves: the other spot; up to the net when the set will be theirs */
  function partner(a: Actor) {
    const h = !need && !threat && !covering ? homeOf(a.k) : DUO_HOME[a.k]; a.tx = h[0]; a.tz = h[1];
    if (need && need.kind !== 'serve' && touch === 0) { a.tx = clamp(6.1 - need.x, 1.6, 4.5); a.tz = 4.2; }   // ours to dig or receive: the other comes in to set
    else if (need && touch === 1) { a.tx = Math.abs(a.x - need.x) < 1.3 ? (need.x > 3.05 ? need.x - 1.5 : need.x + 1.5) : clamp(a.x, 1.2, 4.9); a.tz = 5.3; }   // the digger runs up to spike, beside the setter
    else if (threat && a.k === 'enzo') a.tx = h[0] + (3.05 - threat.x) * .25;   // behind Dora's block, a little across from it
  }
  /** theirs do the same as soon as the ball is on our side: the one up stays, the other drops back, leaning where we keep hitting */
  function rivalsRecover() {
    const up = theirUp(), back = theirBack(), { lean, forward } = adaptation ? readCourt(report.recent) : { lean: 0, forward: false };
    up.tx = DUO_HOME.o1[0] + lean * adaptation * .4; up.tz = DUO_HOME.o1[1]; back.tx = DUO_HOME.o2[0] + lean * adaptation * .8; back.tz = DUO_HOME.o2[1] - (forward ? adaptation * 1.3 : 0);
  }
  /** the one new thing, said at our first ball over in a first match */
  function coverTip() {
    if (coverTold || P.doubles?.told.cover || touch || !G.run) return; const c = coverSpot(kicker), a = A[kicker]; if (Math.hypot(a.x - c.x, a.z - c.z) < 1.2) return; coverTold = true;   // not when they already stand there, as Enzo does after a serve
    tick(`Keep running! You still have ${kicker === 'dora' ? 'Dora' : 'Enzo'} after the kick: get to the COVER ring, where your partner isn’t, before they spike.`, 7);
  }
  /** after a rival spike: a blue dive ring when no player of ours can run to it in time (no dice) */
  function markDive(n: Need) {
    const a = A[n.who]; if (!a) return;
    if (Math.hypot(a.x - n.x, a.z - n.z) - reachOf('dig') <= speedOf(a) * Math.max(0, n.Tc - clock - (duo() ? DUO.react : DIVE.react))) return;
    if (duo() && Math.hypot(a.x - n.x, a.z - n.z) > DUO.dive) { n.open ??= 'wide'; return; }   // too far even for a dive: somebody had to be standing nearer
    n.dive = true; n.t0 = clock;
    if (G.mode === 'match' && !P.dive && !G.diveTold && !(ticker && clock < tickT && /^(Coach's challenge|Today's goal)/.test(ticker.text))) { G.diveTold = true; tick(`New: the dive save. When their spike lands out of reach, a ring shows where: press Space as it lights up blue and the nearest player dives.`, 6); }
  }
  function touchBall(n: Need, q: number) {
    const p = A[n.who]; kicker = n.who;
    if (n.kind === 'spike' && !n.swung) {   // no call: Dora just kicks it safely over
      need = null; G.rally++; if (G.mode === 'match') G.st.touches++;
      act(p, 'kick', .38); sfx('kick', 1); say('Safe kick over', .9);
      if (G.mode === 'drill') return drillResult(false, 'Press Space while the set is in the air to spike.');
      return sendOver({ x: rr(1, 5), z: rr(9, 11) }, 1.2, 1.8, 'free', 1);
    }
    need = null; G.rally++;
    if (G.mode === 'match') {
      G.st.touches++; if (q === 2) G.st.perfect++; if (n.kind === 'dig') G.st.digs++;
      if (n.kind === 'dig' && !dig) dig = { t: clock, perfect: q === 2 };
      if (n.kind === 'dig' && q === 2 && counterOpen()) G.counterReady = true;
      if (n.kind === 'dig' && q === 2) rv('dig'); else longRally();
      if (touch === 0) chain = 0; if (q === 2 && chain === touch) chain++;
    }
    if (q === 2) { const was = G.meter; G.meter = Math.min(5, G.meter + (G.night ? 0 : meterGain())); meterUI(); if (G.mode === 'match' && !G.meterTold) { G.meterTold = true; tick('Perfect kicks fill your Sepak meter, top left. When it is full, your next spike is the Gunting.', 5); } if (was < 5 && G.meter >= 5 && G.mode === 'match') tick('Sepak meter full! Your next spike is the Gunting scissor kick.', 4); sparkle(n.x, n.z, ball.h); say('Perfect!', .6); sfx('perfect'); }
    p.snap = { x: n.x, z: n.z, until: clock + .09 };
    const now = keysAim(), kind = n.kind, lat = n.pressAt != null && n.aim ? aimAt(n.pressAt, n.aim) : { ax: 0, az: 0 };
    // the arrow that went with Space wins over one held to run; once their blocker has committed, the lane is the one he
    // jumped for, unless the feint switched it
    const ax = n.feint != null ? n.feint : n.cmt ? n.cmt.ax : lat.ax || now.ax, az = n.feint != null ? 0 : lat.az || now.az;
    if (kind === 'serve') {
      q = rnd() < servePerf() ? 2 : 1;   // a serve plays itself: Tupai's are more often perfect
      const kuda = !!n.kuda && !n.lob, curve = !!n.curve && !n.lob && !kuda; if (kuda || curve) q = 2;   // kuda/curve are always perfect (the dice above are still drawn)
      if (duo() && (kuda || curve)) jump(p, 'spike', 3.6); else act(p, kuda || curve ? 'kuda' : 'serve', .45); sfx(kuda || curve ? 'spike' : 'kick', q);
      if (G.night && G.mode === 'match') { const N = G.night, sv = kuda ? 'kuda' : curve ? 'curve' : 'plain', last = N.last; if (N.rule === 'sameServe') N.last = sv; if (N.rule === 'kuda' ? !kuda : N.rule === 'deepServe' ? az <= 0 : N.rule === 'sameServe' && last === sv) return foul(); }
      if (n.lob) { say('Too slow: a soft lob. Press Space sooner next serve', 2); return sendOver({ x: rr(1, 5), z: rr(9, 11) }, 1.2, 1.8, 'free', 1); }
      if (kuda) { say('Kuda serve!', .8); shake = .15; burst(n.x, n.z, ball.h, '#ffd34d', 105); if (G.mode === 'match') { G.st.kudas++; if (!P.kuda) { P.kuda = true; save(); } } }
      if (curve) { say('Curve serve!', .85); shake = .15; burst(n.x, n.z, ball.h, '#b388ff', 110); if (G.mode === 'match') { G.st.curves++; if (!P.curve) { P.curve = true; save(); } } }
      const tx = LANES[ax + 1] + rr(-.4, .4), tz = az < 0 ? rr(7.6, 8.4) : az > 0 ? rr(12.2, 12.9) : rr(10, 11.8);
      const bend = curve ? (ax ? -ax : (n.x > 3.05 ? 1 : -1)) * (CURVE.bend + P.chalk * .18) : undefined;
      const srvT = kuda ? KUDA.T : curve ? CURVE.T * (G.mateNow.id === 'rafael' ? RAFAEL.curveT : 1) : q === 2 ? .85 : 1.05;
      return sendOver({ x: tx, z: tz }, srvT, kuda ? KUDA.peak : curve ? CURVE.peak : q === 2 ? .9 : 1.4, 'serve', q, { kuda, curve, bend, early: !!n.early });
    }
    if (kind === 'spike') {
      const gunting = G.meter >= 5 && G.mode !== 'drill', sun = !!n.sun && !gunting, feint = n.feint != null && !gunting && !sun;
      jump(p, feint ? 'feint' : sun ? 'sunback' : 'spike');
      if (feint) { p.air = 'feint'; p.flip = n.feint! < 0 ? -1 : 1; burst(n.x, n.z, ball.h, '#7fe3ff', 90); if (G.mode === 'match') G.st.feints++; }   // a feint played, scored or not
      if (gunting) { G.meter = P.milo * .8; meterUI(); say('GUNTING!', 1); shake = .3; burst(n.x, n.z, ball.h, '#ff7a3c', 135); }
      const drop = az < 0 && !gunting && !sun;   // the sunback has no soft drop
      if (G.night && spikeFoul(n, ax, sun, feint, drop)) return foul();
      const counter = G.counterReady && !gunting && !drop && counterOpen();
      G.counterReady = false;
      if (counter) { if (G.mode === 'match') { G.st.counters++; if (!P.counter) { P.counter = true; save(); } } say('Quick counter!', .9); burst(n.x, n.z, ball.h, '#5ef2a5', 115); }
      const tx = LANES[ax + 1] + rr(-.35, .35), tz = drop ? rr(7.4, 8.3) : az > 0 ? rr(11.8, 12.8) : rr(9.6, 11.2);
      const ballSpd = 1 - Math.min(7, P.ball) * .05 - Math.max(0, P.ball - 7) * .025;   // platinum levels 8–9 scale smoothly without teleporting
      let T = drop ? .95 : (q === 2 ? .44 : .56) * ballSpd;
      if (gunting) T = .34;
      if (feint) T *= FEINT.slow;   // softer than a real spike
      if (counter) T *= COUNTER.T - P.tablet * COUNTER.tabletT;
      if (jumaClutch() && !drop) T *= JUMA.spikeT;
      sfx(drop ? 'kick' : 'spike', q);
      const cmt = n.cmt && !gunting ? { a: A[n.cmt.k], x: n.cmt.x } : undefined;
      return sendOver({ x: tx, z: tz }, T, drop ? 1.5 : .22, drop ? 'drop' : 'spike', q, { gunting, set: n.set, spike: sun ? 'sunback' : 'normal', feint, counter, cmt, late: !!n.feintLate, early: !!n.feintEarly });
    }
    act(p, kind === 'dig' ? 'dig' : touch === 1 ? 'set' : 'kick', .38, n.x < p.x ? -1 : 1); sfx('kick', q);
    if (kind === 'dig') puff(n.x, n.z, 5);
    if (G.mode === 'drill' && G.drill?.id === 'counter' && kind === 'dig') {
      if (q !== 2) return drillResult(false, 'Move closer to the gold centre for a perfect dig.');
      G.counterReady = true;
      say('Perfect dig! Let Enzo set.', .9);
    }
    if (G.mode === 'drill' && G.drill?.id === 'rally') {
      fly({ x: 3, z: 10, h: 0 }, 1, 2, () => puff(ball.x, ball.z));
      return drillResult(q === 2 && G.rallyLeft > 0, q === 2 ? 'Perfect! Boosted Sepak charge.' : 'Good reach. Aim for the gold centre.');
    }
    if (G.mode === 'drill' && (G.drill!.id === 'recv' || G.drill!.id === 'move')) {
      fly({ x: rr(1.5, 4.6), z: rr(9.5, 11.5), h: 0 }, 1.3, 2.4, () => { puff(ball.x, ball.z, 4); });
      return drillResult(true, q === 2 ? 'Perfect touch!' : 'Good touch.');
    }
    touch++;
    if (touch >= 3) return sendOver({ x: rr(1, 5), z: rr(9, 11) }, 1.2, 1.8, 'free', 1);
    const nxt = touch === 1 ? (p.k === 'enzo' ? 'dora' : 'enzo') : (p.k === 'dora' ? 'enzo' : 'dora');
    const spikeNext = touch === 2, tgt = A[nxt];
    const err = n.wild ? SCOUT.shank * scout : (q === 2 ? .15 : .55) * (spikeNext ? setErr() : 1);
    if (n.wild) say('Full stretch! Chase it!', .9);
    const L = { x: clamp(tgt.x, .6, CW - .6) + rr(-err, err), z: (spikeNext ? (duo() ? DUO.spikeAt : 5.7) : clamp(tgt.z, 1, 6)) + rr(-err, err) };
    if (!spikeNext) {
      incoming(L, duo() ? DUO.pass : .95, 2.4, 'recv', nxt);
      if (G.mode === 'match' && !G.setTold && !(ticker && clock < tickT && /^(Coach's challenge|Today's goal)/.test(ticker.text))) { G.setTold = true; tick(lowRoof() ? `Setting next: the roof is low, so no high sets tonight. For a quick set (the blockers rarely get there), ${HINT.quick}.` : `Setting next: ${HINT.set}. High gives ${duo() ? 'whoever spikes' : 'Dora'} more time; quick, the blockers rarely get there.`, 5); }
      return;
    }
    // only an arrow pressed once the setter's feet are planted picks a set, held or tapped and let go; one held from
    // running in does not
    const since = n.plantAt ?? n.Tc - PLANT, fresh = (c: string[]) => c.some((k) => downAt[k] != null && downAt[k] >= since);
    const up = fresh(['ArrowUp', 'KeyW']), dn = fresh(['ArrowDown', 'KeyS']);
    const roofed = up && lowRoof() && G.mode === 'match';   // a low roof: ↑ is a normal set, and the call says why
    const sets = G.mode === 'match' || G.drill?.id === 'set';
    shiftDefence();
    const sk: SetKind = sets ? (up && !roofed ? 'high' : dn || playingPlan('fast') ? 'quick' : 'normal') : 'normal', S = SETS[sk];
    if (G.night && G.mode === 'match') { const N = G.night, last = N.last; if (N.rule === 'sameSet') N.last = sk; if (N.rule === 'quick' ? sk !== 'quick' : N.rule === 'high' ? sk !== 'high' : N.rule === 'sameSet' && last === sk) { G.sets[sk]++; return foul(); } }
    if (G.mode === 'match') { G.sets[sk]++; if (roofed) say('Low roof: no high sets', 1.2); else if (sk !== 'normal') { say(sk === 'high' ? 'High set' : 'Quick set', .8); rv(sk === 'high' ? 'setHigh' : 'setQuick', 2.5); } }
    if (G.mode === 'drill' && n.want) {
      if (sk !== n.want) return drillResult(false, (sk === 'normal' ? 'A normal set. ' : sk === 'high' ? 'That was a high set. ' : 'That was a quick set. ') + (n.want === 'high' ? 'Tap ↑ as the ball reaches Enzo.' : 'Tap ↓ as the ball reaches Enzo.'));
      say((sk === 'high' ? 'High set! ' : 'Quick set! ') + 'Now Dora: hold ↓ as you press Space', 1.6);
    }
    incoming(L, S.T, S.peak, 'spike', nxt, { set: sk });
    if (G.mode === 'drill' && G.counterReady) say('Counter ready! Press Space to spike.', S.T);
    if (G.mode === 'match' && sunOpen() && !P.sunback && !G.sunTold && !(ticker && clock < tickT && /^(Coach's challenge|Today's goal|Setting next)/.test(ticker.text))) {
      G.sunTold = true; tick('New for Dora: the sunback. Press X early, as soon as Enzo sets, for a backward horse-kick the blockers find hard to read. Space is still the normal spike: mix the two.', 7);
    }
  }

  /** a Captain's night: whether our spike breaks the night's rule (`sameLane` also notes the lane) */
  function spikeFoul(n: Need, ax: number, sun: boolean, feint: boolean, drop: boolean) {
    const N = G.night!, lane = ax + 1, last = N.last;
    if (N.rule === 'sameLane') N.last = lane;
    return N.rule === 'drops' ? !drop : N.rule === 'sameLane' ? last === lane : N.rule === 'cmtLane' ? !!n.cmt && !feint && !drop
      : N.rule === 'sunback' ? n.who === 'dora' && !sun : false;
  }
  /** the night's rule broken: the referee stops play there and then, says why, and the point is theirs */
  function foul() {
    const N = G.night!; N.fouls++;
    if (threat) threat.done = true; need = null; threat = null; toss = null; ctrl = null; trailKind = null;
    sfx('whistle'); say(N.foul, 2.2); hud();   // the page flashes the rule strip now, not at the point
    fly({ x: ball.x, z: ball.z, h: 0 }, .5, .25, () => { puff(ball.x, ball.z); point(false, N.foul, { kind: 'lost', foul: true }); });
  }

  /* our ball crossing to them */
  function sendOver(L: { x: number; z: number }, T: number, peak: number, kind: string, q: number, o: { gunting?: boolean; set?: SetKind; spike?: SpikeKind; kuda?: boolean; curve?: boolean; bend?: number; counter?: boolean; early?: boolean; safe?: boolean; feint?: boolean; cmt?: { a: Actor; x: number }; late?: boolean } = {}) {
    touch = 0; ctrl = null; need = null; G.counterReady = false; T = vt(T);
    if (duo()) { ctrl = kicker; covering = true; if (kind === 'spike' || kind === 'drop') T *= DUO.slow; coverTip(); }
    const p = G.club.p;
    L.x = clamp(L.x, .3, CW - .3);
    trailKind = o.gunting ? 'fire' : o.curve ? 'curve' : o.counter ? 'counter' : (kind === 'spike' || o.kuda ? 'spike' : null);
    const tNet = T * clamp((NZ - ball.z) / Math.max(.1, L.z - ball.z), 0, 1);
    if (G.mode === 'drill') {
      const d = G.drill!;
      fly(L, T, peak, () => { puff(L.x, L.z, 5); sfx('bounce'); }, o.bend);
      if (d.id === 'counter') drillResult(!!o.counter, o.counter ? 'Quick counter! Clean dig and spike.' : 'Release ↓ and press Space to spike.');
      else if (d.id === 'curve') drillResult(!!o.curve, o.curve ? 'Curve serve!' : o.early ? 'Too early. Wait for gold before pressing C.' : 'Press C on gold after the toss.');
      else if (d.id === 'feint') drillResult(!!o.feint, o.feint ? 'Feint! He is still up there.' : kind === 'drop' ? 'A soft drop. Spike it: Space, then the other arrow while he is in the air.' : o.late ? 'Too late: he was already landing. Tap the other arrow sooner, while he is still in the air.' : o.early ? 'Too early: that only aimed. Wait until their blocker jumps, then tap the other arrow.' : 'A normal spike, into his hands. When the cyan arrow flashes, tap the other arrow, the one it shows.');
      else if (d.id === 'kuda') drillResult(!!o.kuda, o.kuda ? 'Kuda! Fast and flat.' : o.early ? 'Too early: wait for the gold ring, then press Space again.' : 'A normal serve. Press Space again when the ring turns gold.');
      else if (d.id === 'aim' || d.id === 'serve') { const ok = Math.abs(L.x - d.target!) < .9; if (ok) d.target = null; drillResult(ok, ok ? (d.id === 'serve' ? 'Served into the corner!' : 'Right in the corner!') : 'Not that corner. Hold ← or → as you press Space.'); }
      else if (d.id === 'set' && kind !== 'drop') drillResult(false, 'A spike, not a soft drop: hold ↓ as you press Space.');
      else drillResult(true, kind === 'serve' ? (q === 2 ? 'Perfect serve!' : 'Good serve.') : kind === 'drop' ? 'Soft drop. Lovely.' : 'Spiked over!');
      return;
    }
    if (kind === 'spike' && q === 1 && !o.gunting && rnd() < netOdds()) {   // the team towel: dry feet, fewer into the net
      fly({ x: L.x, z: NZ - .05, h: .7 }, tNet, .12, () => { netAt = clock; netX = ball.x; sfx('net'); fly({ x: ball.x, z: NZ - .7, h: 0 }, .35, .1, () => point(false, 'Into the net', { kind: 'lost' })); });
      return;
    }
    const zone = (kind === 'drop' ? 3 : 0) + (L.x < 2 ? 0 : L.x > 4.1 ? 2 : 1);
    const attack = kind === 'drop' || kind === 'spike';
    if (attack) {
      report.attempts[zone]++;
      report.recent.push(zone);
      if (report.recent.length > 5) report.recent.shift();
    }
    if (kind === 'spike' && !o.gunting && o.cmt) {
      // a committed blocker (season eight): he is up in the lane he jumped for, set and square. A spike into it is his to
      // stuff (no read to beat), straight down for their point; the feint goes past him
      const S = SETS[o.set || 'normal'], sk = o.spike || 'normal', K = SPIKES[sk];
      G.spikes[sk]++;
      if (!o.feint && Math.abs(L.x - o.cmt.x) < 1 && rnd() < p.stuff * S.stuff * K.stuff * (q === 2 ? .65 : 1) * stuffBy()) return stuffed(L, tNet, true);
    }
    else if (kind === 'spike' && !o.gunting) {
      const blk = duo() ? theirUp() : [A.o1, A.o2].sort((a, b) => Math.abs(a.x - L.x) - Math.abs(b.x - L.x))[0], far = duo() && (blk.z > 9.3 || Math.abs(blk.x - L.x) > 2.3);
      const S = SETS[o.set || 'normal'], sk = o.spike || 'normal', K = SPIKES[sk], read = K.read * learn(sk) * (G.toLeft > 0 ? TIMEOUT.read : 1) * (o.counter ? COUNTER.read : 1);   // our timeout & quick counter fool their blockers
      G.spikes[sk]++;   // the blockers learn from what they see
      const eye = G.mateNow.id === 'wichien' ? .8 - tr('wichien') * .04 : 1;   // Wichien reads their blockers for us
      // one draw, as ever: Wichien has fooled the blocker when the draw beats his read but not theirs without him
      const thr = (p.midWall ? (Math.abs(L.x - 3.05) < 1.1 ? .85 : .12) : p.guess) * S.read * read, r = rnd();
      let guess = r < thr * eye && !far;
      blk.tx = guess ? clamp(L.x, .6, 5.5) : clamp(blk.x + rr(-1, 1), .6, 5.5);
      if (!far) after(Math.max(0, tNet - .3), () => jump(blk, 'block'));
      if (p.shortBlock && q === 2) guess = false;
      else if (!guess && r < thr && !duo()) after(Math.max(0, tNet - .1), () => { eyeReads++; if (!(ticker && clock < tickT)) tick(`${G.mateNow.name} read their block! The blocker went the wrong way for Dora.`); });   // on the ticker, as the call is gone at the kill
      if (guess && rnd() < p.stuff * S.stuff * K.stuff * (q === 2 ? .65 : 1) * stuffBy()) return stuffed(L, tNet);   // the gym: harder to stuff
    }
    let best = theirBack(), bd = 1e9;
    for (const k of thems()) { const a = A[k]; if (a.h > 0) continue; const d = Math.hypot(a.x - L.x, a.z - L.z); if (d < bd) { bd = d; best = a; } }
    const can = bd / p.spd < T + (G.dbl ? ROUNDS[G.dbl.round].reach : .12);
    let servedBefore = false;   // the same serve to the same lane, three times in five
    let waiting = false;   // a Gunting they read (`SCOUT`): a digger is already standing in its lane
    let odds = ({ serve: p.srv, spike: p.dig, drop: p.dig * .9, free: .97 } as Record<string, number>)[kind];
    if (kind === 'serve' && q === 2) odds *= (G.mateNow.id === 'tupai' ? .8 - tr('tupai') * .04 : .9) * (p.srvWeakPerfect ? .7 : 1);
    if (kind === 'serve' && o.kuda) odds *= KUDA.odds;
    if (kind === 'serve' && o.curve) odds *= Math.max(.45, CURVE.odds - P.chalk * CURVE.chalk);
    if (kind === 'serve' && G.mateNow.id === 'rafael') odds *= Math.max(.55, 1 - RAFAEL.srv - tr('rafael') * RAFAEL.step);
    if (kind === 'serve' && scout) {
      const id = `${o.kuda ? 'kuda' : o.curve ? 'curve' : 'plain'}${laneOf(L.x)}`, rep = seenServes.filter((v) => v === id).length;
      odds += (p.srv - odds) * Math.min(.95, (SCOUT.serve + rep * SCOUT.serveRep) * scout);
      servedBefore = rep >= 2;
      see('serves', id as never);
    }
    const mem = G.open?.known;   // the Open's return legs: a standing read on what we repeated in the first (`MEM`)
    let remembered = false;
    if (kind === 'serve' && G.open) {
      const k = o.kuda ? 'kuda' : o.curve ? 'curve' : 'plain', ln = laneOf(L.x);
      G.open.h.serves[k + ln] = (G.open.h.serves[k + ln] || 0) + 1;
      if (mem?.serve) {
        if (mem.serve.kind === k && mem.serve.lane === ln) { odds += (Math.max(p.srv, .97) - odds) * MEM.serve; remembered = true; servedBefore = false; }
        else if (mem.serve.lane !== ln) odds *= MEM.lean;   // they are leaning the wrong way
      }
    }
    if (kind === 'spike' && q === 2) odds *= .8;
    if (kind === 'spike') odds *= SETS[o.set || 'normal'].dig * (shoe().kill ?? 1);
    if (kind === 'spike' && o.counter && P.tablet > 0) odds *= 1 - P.tablet * COUNTER.tabletDig;
    if (kind === 'spike' && jumaClutch()) odds *= Math.max(.5, 1 - JUMA.kill - tr('juma') * JUMA.step);
    if (o.gunting) {
      odds *= .45;
      if (scout) {
        const ln = laneOf(L.x);
        let wait = Math.min(duo() ? DUO.gunMax : SCOUT.gunMax, scout * ((duo() ? DUO.gunBase : SCOUT.gunBase) + seenGuns.length * (duo() ? DUO.gun : SCOUT.gun) + (seenGuns.at(-1) === ln ? (duo() ? DUO.gunLane : SCOUT.gunLane) : 0)));
        if (G.open) G.open.h.guns[ln]++;
        if (mem?.gun) { if (mem.gun.lane === ln) { wait = Math.max(wait, MEM.gun); remembered = true; } else wait *= MEM.off; }
        waiting = rnd() < wait;
        see('guns', ln as never);
        if (waiting) odds = p.dig;
      }
    }
    if (o.feint) odds += (1 - odds) * FEINT.dig;   // softer: their diggers get more chances
    if (kind === 'drop' && playingPlan('short')) odds *= .70;
    if (kind === 'spike' && zone !== 1 && playingPlan('wide')) odds *= .78;
    const saved = o.safe || ((can || waiting) && rnd() < odds);   // `safe`: a dive save's free ball, never a winner
    if (attack && saved) report.saves[zone]++;
    best.tx = saved ? L.x : best.x + (L.x - best.x) * .7; best.tz = saved ? L.z : best.z + (L.z - best.z) * .7;
    if (!saved && can) after(Math.max(0, T - .25), () => act(best, 'dig', .7, L.x < best.x ? -1 : 1));
    fly({ x: L.x, z: L.z, h: saved ? .35 : 0 }, T, peak, () => {
      if (!saved) {
        puff(L.x, L.z, 8); sfx('bounce');
        const k = o.gunting ? 'gunting' : kind === 'serve' ? (o.kuda ? 'kuda' : 'ace') : kind === 'drop' ? 'drop' : kind === 'free' ? 'lost2' : o.spike === 'sunback' ? 'sunback' : o.feint ? 'feint' : 'kill';
        const why = o.curve ? 'Curve ace!' : o.counter ? 'Quick counter!' : ({ gunting: 'Gunting! Unstoppable', ace: 'Ace!', kuda: 'Kuda ace!', drop: 'Soft drop, nobody home', kill: 'Kill!', sunback: 'Sunback! Over the top', feint: 'Feint! The blocker went up the wrong lane', lost2: 'It drops in' } as Record<string, string>)[k];
        point(true, why, { kind: (k === 'lost2' ? 'kill' : k) as CallKind, replay: k === 'kill' || k === 'gunting' || k === 'ace' || k === 'sunback' || k === 'kuda' || k === 'feint' });
        return;
      }
      act(best, bd > .8 ? 'dig' : touchPose(), .4, L.x < best.x ? -1 : 1); sfx('kick', 1); G.rally++;
      if (remembered && (waiting || kind === 'serve')) { if (waiting) say('They were waiting for the Gunting!', 1.1); rv('openKnown', 0); if (kind === 'serve') readTip(8, `They remembered that serve from the first leg. ${AIM_AWAY[mem!.serve!.lane]}`); else readTip(16, 'They remembered that Gunting from the first leg. Send the next one another way.'); }
      else if (waiting) { say('They were waiting for the Gunting!', 1.1); rv('wall', 0); readTip(2, (G.open || G.dbl) && !counterOpen() ? 'They read the Gunting. Send the next one down a different lane.' : 'They read the Gunting. Send the next one down a different lane, or finish with a counter or a soft drop.'); }
      else if (servedBefore) { rv('read', 1); readTip(1, (G.open || G.dbl) && !curveOpen() ? 'They have read that serve. Change the lane (← or → as you toss), or switch between the kuda and a plain serve.' : 'They have read that serve. Change the lane, or switch between the kuda, the curve and a plain serve.'); }
      else if (kind === 'spike') rv('theyDig', 2); else longRally();
      if (bd > .8) puff(L.x, L.z, 4);
      theirRally(best, {});
    }, o.bend);
  }

  /** our spike stuffed at the net: half the time it drops on our side, else it comes back for a dig */
  /** our spike blocked: half drop on our side for their point, half come back to us to play; `down`: a committed
   *  blocker's (season eight) always drops for their point */
  function stuffed(L: { x: number; z: number }, tNet: number, down = false) {
    fly({ x: L.x, z: NZ + .05, h: 1.5 }, tNet, .12, () => {
      sfx('block'); shake = .25; say('Blocked!', 1); G.rally++;
      if (down || rnd() < .5) fly({ x: clamp(ball.x + rr(-.4, .4), .3, CW - .3), z: rr(5.4, 6.2), h: 0 }, .35, .2, () => { puff(ball.x, ball.z); point(false, `Stuffed by the ${G.club.short}`, { kind: 'lost' }); });
      else { touch = 0; incoming({ x: ball.x + rr(-1, 1), z: rr(4, 5.6) }, .85, 1.4, 'dig'); }
    });
  }

  /* their three touches and the spike */
  function theirRally(first: Actor, o: { plain?: boolean; slow?: boolean }) {
    const p = G.club.p, plain = !!o.plain;
    const front = ['o1', 'o2'];
    let hitter = p.twoHitters && !plain ? A[pick(front)] : A.o1;
    if (duo()) { hitter = first; first.tx = clamp(first.x, 1.2, 4.9); first.tz = 7.9; }   // two of them, and nobody touches it twice running: whoever dug it spikes it
    else if (hitter === first) hitter = front.map((k) => A[k]).find((a) => a !== first)!;
    const setter = thems().map((k) => A[k]).find((a) => a !== first && a !== hitter)!;
    setter.tx = clamp(setter.x, 1, 5); setter.tz = clamp(setter.z, 7.4, 10);
    fly({ x: setter.tx, z: setter.tz, h: .5 }, vt(.8), 2.2, () => {
      act(setter, setPose(), .35); sfx('kick', 1); G.rally++; longRally();
      let lane: number;
      if (!plain && rnd() < p.aim) {
        lane = LANES.slice().sort((a, b) => cover(b) - cover(a))[0];
      } else lane = pick(LANES);
      const Tset = vt(o.slow ? 1.4 : 1.0);
      const drop = !plain && rnd() < p.drop;
      const t: Threat = { x: lane, Ts: clock + Tset, jumped: 0, drop, fake: false, switched: false, done: false, hitter };
      if (!plain && p.fake && rnd() < p.fake) {
        t.fake = true;
        after(Tset - .38 - nightEyes(), () => { if (t.done) return; t.x = pick(LANES.filter((x) => x !== t.x)); t.switched = true; });
      }
      if (!plain && p.retarget && rnd() < .55) after(Tset - .55 - nightEyes(), () => { if (t.done) return; t.x = pick(LANES.filter((x) => x !== t.x)); t.switched = true; });
      threat = t; ctrl = 'dora'; need = null; covering = false;
      hitter.tx = lane; hitter.tz = 7.35;
      // the first few lanes of a match, and every drill lane, say the whole rule before the gold, not after a miss
      const teach = G.mode === 'drill' || blockTold < 3; if (teach && !drop && !t.fake) blockTold++;
      say(drop ? (dblockOpen() ? 'Soft drop coming: no double block' : 'Soft drop coming') : G.night?.rule === 'noBlock' ? (t.fake ? 'A fake! Stay down and dig it' : 'Spike coming: stay down, then dig it') : t.fake ? 'A fake! Wait for the lane to move' : G.drill?.id === 'dblock' ? 'Hold ↑, and Space when the wide lane turns gold' : teach ? (dblockOpen() ? 'Spike coming: into the red lane, hold ↑ and Space on the gold' : 'Spike coming: into the red lane, Space on the gold') : dblockOpen() ? 'Spike coming: hold ↑, block the red lane!' : 'Spike coming: block the red lane!', teach ? Tset : 1.1);
      if (!teach && !drop && !t.fake) rv('spike');
      // the double block, taught once in a match at the first lane it could take, until one has been made
      if (G.mode === 'match' && dblockOpen() && !P.dblock && !G.dblockTold && !drop && !(ticker && clock < tickT && /^(Coach's challenge|Today's goal|New:)/.test(ticker.text))) { G.dblockTold = true; tick(`New: the double block. Hold ↑ as you press Space on the gold: Dora and ${G.mateNow.name} block together, twice as wide. Never against a soft drop.`, 6); }
      after(Tset - .3, () => { if (!t.done) jump(hitter, p.header ? 'head' : 'spike'); });
      trailKind = null;
      fly({ x: lane, z: 7.35, h: 1.7 }, Tset, 3, () => resolveSpike(t, o));
    });
  }
  let blockTold = 0, eyeReads = 0;   // eyeReads: spikes Wichien's read got past a blocker who would have read them (a test count)
  function cover(x: number) { if (duo()) return Math.abs(A.dora.x - x); let m = 1e9; for (const k of OURS) { const a = A[k]; m = Math.min(m, Math.hypot(a.x - x, a.z - 3)); } return m; }
  function resolveSpike(t: Threat, o: { plain?: boolean; slow?: boolean }) {
    const p = G.club.p, plain = !!o.plain;
    t.done = true; threat = null;
    const same = seenBlocks.filter((v) => v === !!t.dbl).length, memB = G.open?.known?.block; let blkRead = Math.min(SCOUT.blkMax, SCOUT.blkBase + same * SCOUT.blk) * scout;
    if (duo()) blkRead = DUO.tool * scout;   // not a read: with one blocker up, a good hitter plays some balls off her hands, whatever we did before
    else if (G.open && !dblockOpen()) blkRead = 0;   // the Open before season six: there is only one way to block, so it is not held against us
    if (memB) blkRead = memB.dbl === !!t.dbl ? Math.max(blkRead, MEM.blk) : blkRead * MEM.off;   // the Open: they remember how we blocked
    if (G.open && t.jumped && !t.drop) G.open.h.blocks[t.dbl ? 1 : 0]++;
    if (t.dbl && resolveDouble(t, blkRead)) { if (scout && !t.drop) { see('blocks', true as never); } return; }
    const blocked = !t.dbl && !t.drop && t.jumped && t.jumped >= t.Ts - BLOCK_EARLY && t.jumped <= t.Ts + blockWin() && Math.abs(A.dora.x - t.x) < blockReach() && (!duo() || A.dora.z > DUO.net);
    if (scout && t.jumped && !t.drop) { see('blocks', !!t.dbl as never); }
    sfx(t.drop ? 'kick' : 'spike', 1);
    if (blocked && blkRead && rnd() < blkRead) { sfx('block'); return offBlock(t); }
    if (blocked) {
      sfx('block'); shake = .3; burst(t.x, NZ, 1.5, '#ff9f43', 95);
      if (G.mode === 'drill') { fly({ x: clamp(t.x + rr(-.4, .4), .5, 5.6), z: rr(7.6, 8.6), h: 0 }, .4, .3, () => { puff(ball.x, ball.z); }); return G.drill?.id === 'dblock' ? drillResult(false, 'A single block. Hold ↑ as you press Space: the double block.') : drillResult(true, 'Stuffed it!'); }
      // a single block stuffs half; against the World Cup's power spikes (season six) much less: two blockers are wanted
      if (rnd() < (G.club.p.power ?? (duo() ? DUO.stuff - goldShare * DUO.gold.stuff : .5))) { fly({ x: clamp(t.x + rr(-.5, .5), .4, 5.7), z: rr(7.6, 8.6), h: 0 }, .4, .3, () => { puff(ball.x, ball.z, 8); point(true, 'Stuffed!', { kind: 'stuff', replay: true }); }); return; }
      say('Touched it!', .9); touch = 0;
      incoming({ x: t.x + rr(-1, 1), z: rr(3.5, 5.2) }, .8, 1.6, 'dig');
      return;
    }
    if (G.mode === 'drill') {
      fly({ x: clamp(t.x + rr(-.5, .5), .5, CW - .5), z: rr(2, 4), h: 0 }, .55, .25, () => puff(ball.x, ball.z, 6));
      const why = !t.jumped ? (G.drill?.id === 'dblock' ? 'Hold ↑ and press Space as the wide lane turns gold.' : 'Press Space as the lane by the net turns gold.') : Math.abs(A.dora.x - t.x) >= blockReach() ? (G.drill?.id === 'dblock' ? 'Get Dora into the red lane first, then hold ↑ and press Space on the gold.' : 'Get Dora into the red lane first.') : t.jumped < t.Ts - BLOCK_EARLY ? 'Jumped too early. Wait for the gold.' : 'Jumped too late.';
      return drillResult(false, why);
    }
    if ((G.mode as string) !== 'drill' && !plain && rnd() < p.err) {
      if (rnd() < .6) fly({ x: ball.x, z: NZ + .1, h: .5 }, .3, 0, () => { netAt = clock; netX = ball.x; sfx('net'); fly({ x: ball.x, z: NZ + .6, h: 0 }, .3, 0, () => point(true, `${G.club.short} error: into the net`, { kind: 'err' })); });
      else fly({ x: clamp(ball.x + rr(-1, 1), .3, CW - .3), z: -1, h: 0 }, .6, .3, () => point(true, 'Long! Out over the baseline', { kind: 'err' }));
      return;
    }
    let L: { x: number; z: number }; const bare = duo() && A.enzo.z > DUO.gap;   // doubles: anybody can see that the back is empty, so it goes hard and deep, away from Enzo
    if (t.drop) L = { x: t.x + rr(-.6, .6), z: rr(4.6, 5.8) };
    else {
      const wd = G.dbl ? ROUNDS[G.dbl.round].wide * (1 + goldShare * DUO.gold.wide) : scout;   // how near the lines they look
      const cs: { x: number; z: number }[] = []; for (let i = 0; i < 6; i++) cs.push({ x: clamp(t.x + rr(-1.6 - SCOUT.wide * wd, 1.6 + SCOUT.wide * wd), .5 - .2 * wd, CW - .5 + .2 * wd), z: rr(1.2 - SCOUT.deep * wd, 4.9 + SCOUT.deep * wd) });
      // Aiming teams exploit receivers who have missed twice. The same six candidates
      // and random draw are used, so a change in positioning can foil the read.
      const opportunity = (spot: { x: number; z: number }) => {
        const k = nearestUs(spot);
        const misses = report.misses[k === 'mate' ? G.mateNow.id : k] || 0;
        const pressure = adaptation >= .6 && misses >= 2 ? .55 * adaptation : 0;
        return coverAt(spot.x, spot.z) + pressure;
      };
      if (bare) for (const c of cs) c.z = .8 + (c.z - .2) * .4;
      L = (!plain && rnd() < (bare ? 1 : p.aim * notebook())) ? cs.sort((a, b) => opportunity(b) - opportunity(a))[0] : { x: t.x + rr(-.7, .7), z: cs[0].z };
    }
    touch = 0;
    const T = (t.drop ? .95 : (o.slow ? .8 : p.spikeT)) * (duo() ? DUO.slow * (bare ? DUO.bare : 1) * (1 - goldShare * DUO.gold.spikeT) : 1);
    incoming(L, T, t.drop ? 1.4 : .25, 'dig', null, { trail: t.drop ? null : 'spike' });
    if ((G.mode as string) === 'drill' && need) need.drillBlock = true;
    else if (need) { if (bare && !t.drop) need.open = 'bare'; if (diveOpen()) markDive(need); }
  }
  /** world-class rivals read what we repeat: say what they read, and the way out, once each a match */
  function readTip(bit: number, t: string) { if (G.mode !== 'match' || scoutTold & bit) return; scoutTold |= bit; tick(t, 6); }
  /** a block they have read (`SCOUT`): hit off our hands and out, or it comes back to us off them */
  function offBlock(t: Threat) {
    const memB = G.open?.known?.block;
    if (memB && memB.dbl === !!t.dbl) { rv('openKnown', 0); readTip(32, t.dbl ? 'They remembered your double block. Block with Dora alone: Space without ↑.' : 'They remembered your single block. Block with two: ↑ and Space.'); }
    else if (!duo() && seenBlocks.length >= 3 && seenBlocks.slice(-3).every((v) => v === !!t.dbl)) readTip(4, t.dbl ? 'They are hitting off the double block. Try a single block (Space without ↑) to keep them guessing.' : 'They are hitting off your block. Mix in the double block (↑ with Space).');
    if (rnd() < (duo() ? DUO.wipe : SCOUT.wipe)) { fly({ x: t.x < 3.05 ? -1 : CW + 1, z: rr(4.5, 6), h: 0 }, .6, 1.2, () => { puff(ball.x, ball.z, 4); point(false, 'Off our block and out'); }); return; }
    say('Touched it!', .9); touch = 0;
    incoming({ x: t.x + rr(-1.4, 1.4), z: rr(2.5, 5) }, .8, 1.6, 'dig');
  }
  /** a double block: a soft drop, or a wall that went up before its gold, is tipped over it into the empty back court;
   *  a wall in reach stuffs it (grip gloves) or touches it back to us; a miss lets the spike through as before */
  function resolveDouble(t: Threat, read = 0) {
    const early = t.jumped < t.Ts - DBLOCK.read, reach = Math.abs(A.dora.x - t.x) < dblockReach();
    if (t.drop || early) {
      sfx('kick', 1);
      const why = t.drop ? 'Soft drop over the double block' : 'Too early: they saw the wall and tipped it over';
      fly({ x: clamp(t.x + (A.dora.x > t.x ? -.6 : .6), .4, CW - .4), z: 3.3, h: 0 }, .95, 1.5, () => { puff(ball.x, ball.z, 4);
        if (G.mode === 'drill') drillResult(false, 'Too early: wait until the wide lane turns gold, then press Space with ↑ held.'); else point(false, why); });
      return true;
    }
    if (reach) {
      sfx('spike', 1); sfx('block'); shake = .35; burst(t.x, NZ, 1.6, '#ffd34d', 130);
      if (G.mode === 'drill') { fly({ x: clamp(t.x + rr(-.4, .4), .5, 5.6), z: rr(7.6, 8.6), h: 0 }, .4, .3, () => { puff(ball.x, ball.z); }); drillResult(true, 'Double block! A wall of two.'); return true; }
      if (read && rnd() < read) { offBlock(t); return true; }
      if (rnd() < DBLOCK.stuff + P.gloves * DBLOCK.glove) { fly({ x: clamp(t.x + rr(-.5, .5), .4, 5.7), z: rr(7.6, 8.6), h: 0 }, .4, .3, () => { puff(ball.x, ball.z, 8); point(true, 'Double block!', { kind: 'dblock', replay: true }); }); return true; }
      say('Touched it!', .9); touch = 0;
      incoming({ x: t.x + rr(-1, 1), z: rr(3.5, 5.2) }, .8, 1.6, 'dig');
      return true;
    }
    if (G.mode === 'drill') {
      sfx('spike', 1); fly({ x: clamp(t.x + rr(-.5, .5), .5, CW - .5), z: rr(2, 4), h: 0 }, .55, .25, () => puff(ball.x, ball.z, 6));
      drillResult(false, 'Get Dora nearer the red lane first: the double block is wide, but not that wide.'); return true;
    }
    return false;   // through the wall: the spike lands as it would past a missed block, with the back court empty
  }
  function coverAt(x: number, z: number) { let m = 1e9; for (const k of ours()) { const a = A[k]; m = Math.min(m, Math.hypot(a.x - x, a.z - z)); } return m; }

  /* serves */
  function homeAll() { for (const k in A) { const a = A[k], h = homeOf(k); a.tx = h[0]; a.tz = h[1]; } }
  function serve() {
    if (!G.run || G.over || G.brk) return;   // no serve during the break between cup sets
    threat = null; need = null; touch = 0; covering = false; G.rally = 0; if (!G.benchNow) G.mateNow = mateSel(); dig = null; dove = null; chain = 0; hud();
    longTold = false; serves++; after(.9, between);   // once the point's call is done
    homeAll();
    for (const k in A) { const a = A[k]; if (Math.hypot(a.x - a.tx, a.z - a.tz) > 3) { a.x = a.tx; a.z = a.tz; } }
    G.subOn = false;
    if (G.subNext) subIn();   // the bench teammate comes on now, from the side of the court, arm up
    trailKind = null;
    if (G.serve === 'us') {
      const memS = G.open?.known?.serve; if (memS) A.o3.tx = 3.05 + (LANES[memS.lane] - 3.05) * .8;   // the Open: their back player stands where we served last time
      ctrl = server(); const tossAt = duo() ? DUO_HOME.enzo : HOME.enzo; ball.x = tossAt[0] + .2; ball.z = tossAt[1] - .3; ball.h = .8; ballOn = true; B = null;
      say('Your serve: press Space to toss · hold ← or → to aim', 4.5);   // up until the toss (or the soft lob)
      // the kuda, told on the ticker at our serves until one is served (skipped while the coach's challenge shows)
      if (G.mode === 'match' && kudaOpen() && !P.kuda && !G.kudaTold && !(ticker && clock < tickT && /^(Coach's challenge|Today's goal)/.test(ticker.text))) { G.kudaTold = true; tick(`New: the kuda serve. Press Space to toss, then press Space again while the serve ring is gold.`, 6); }
      act(A.enzo, 'feed', 4.6);   // turned round to face Tupai, ball in hand, until the toss
      const f = duo() ? () => {   // no third player: Enzo, at the back, tosses his own ball up in front of him and kicks it
        const e = A.enzo; e.x = DUO_HOME.enzo[0]; e.z = DUO_HOME.enzo[1]; ball.x = e.x + .2; ball.z = e.z - .2; ball.h = .9;
        act(e, 'toss', .3); incoming({ x: e.x + .25, z: e.z + .1 }, 1.0, 1.6, 'serve', 'enzo');
      } : () => {
        A.mate.x = HOME.mate[0]; A.mate.z = HOME.mate[1];
        ball.x = A.enzo.x; ball.z = A.enzo.z - .2; ball.h = .9;
        act(A.enzo, 'toss', .3);
        incoming({ x: A.mate.x + .2, z: A.mate.z + .15 }, 1.0, 1.6, 'serve', 'mate');
      };
      after(.5, () => { if (G.run && !G.over && G.serve === 'us' && !need) toss = f; });
      after(4.5, () => { if (toss === f) { toss = null; f(); if (need) need.lob = true; } });   // waited too long: a soft lob
    } else {
      const by = duo() ? A.o2 : A.o3, at = duo() ? DUO_HOME.o2 : HOME.o3; ctrl = null; ball.x = at[0]; ball.z = at[1]; ball.h = .6; ballOn = true; B = null;
      say(`${G.club.short} serve`, 1);
      after(1.1, () => {
        const steep = G.club.p.steep;
        act(by, steep && !(seasonOf(G.club.id) >= 3 && (G.us + G.them) % 2) ? 'head' : 'serve', .45); sfx('kick', 1);   // a cup club's steep serve is kicked every other point
        if (rnd() < .04) { fly({ x: ball.x, z: NZ + .1, h: .6 }, .6, .4, () => { netAt = clock; netX = ball.x; sfx('net'); fly({ x: ball.x, z: NZ + .6, h: 0 }, .3, 0, () => point(true, 'Serve into the net', { kind: 'err' })); }); return; }
        touch = 0;
        const T = steep ? 1.45 : 1.25;   // a low roof flattens the steep serve, so its ring shows from the kick
        incoming({ x: rr(.8, 5.3), z: rr(1.0, 4.6) }, T, steep ? 3.8 : 1.6, 'recv', null, { showAt: steep && !lowRoof() ? clock + vt(T) - .8 : 0 });
      });
    }
  }

  /* points */
  function point(us: boolean, why: string, o: { kind?: CallKind; replay?: boolean; foul?: boolean } = {}) {
    if (G.mode !== 'match' || !G.run || G.over || G.brk) return;   // nothing scores in the break between cup sets
    need = null; threat = null; toss = null; ctrl = null;
    G.lastRally = G.rally; G.rally = 0; G.log.push((us ? '+ ' : '- ') + why); ptsSeen++; fade();
    const toOn = G.toLeft > 0; if (toOn) G.toLeft--;   // our timeout counts down a point at a time
    if (G.rallyLeft > 0) G.rallyLeft--;   // Captain's Rally counts down a point at a time
    G.counterReady = false;
    if (G.iceLeft > 0) G.iceLeft--;   // so does the ice box's sharp start
    if (G.open && G.open.pairLeft > 0) G.open.pairLeft--;   // and a paired sub's
    const subOn = G.subOn; G.subOn = false;
    // Bima: a long rally, won or lost, fills the Sepak meter
    if (G.mateNow.id === 'bima' && G.lastRally >= BIMA.long && G.meter < 5 && !G.night) { G.meter = Math.min(5, G.meter + BIMA.fill + tr('bima') * BIMA.step); meterUI(); }
    const S = G.st, before = { ...S }; S.longest = Math.max(S.longest, G.lastRally);
    if (us) { const k = o.kind; if (k === 'kill') S.kills++; else if (k === 'drop') S.drops++; else if (k === 'ace') S.aces++; else if (k === 'stuff') S.stuffs++; else if (k === 'gunting') S.gunting++; else if (k === 'sunback') S.sunbacks++; else if (k === 'kuda') { S.aces++; S.kudaAces++; } else if (k === 'dblock') { S.stuffs++; S.dblocks++; } else if (k === 'feint') { S.kills++; } }
    if (us) { G.us++; if (G.open || G.dbl) G.earned += 2; else if (!G.night && (!G.daily || G.daily.paid)) { P.coins += 2; G.earned += 2; } G.serve = 'us'; } else { G.them++; G.serve = G.night && NIGHT_SERVE.includes(G.night.rule) ? 'us' : 'them'; }   // the serving nights: we serve every point
    G.lostLast = !us;
    noticePoint(us, before);
    save();
    const ch = G.story ? CHALLENGES[G.club.id] : G.daily ? G.daily.goal : null;
    if (ch && !G.chTold && ch.stat !== 'margin' && ch.stat !== 'sets' && challengeGot(ch.stat) >= ch.n) { G.chTold = true; after(1.7, () => { if (G.run) tick(G.daily ? "Today's goal done!" : "Coach's challenge done! Now win the match to bank it.", 4); }); }
    for (const k of ours()) act(A[k], us ? 'cheer' : 'sad', 1.3);
    for (const k of thems()) act(A[k], us ? 'sad' : 'cheer', 1.3);
    sfx(us ? 'cheer' : 'groan', us && (o.kind === 'gunting' || o.kind === 'sunback' || o.kind === 'kuda') ? 2 : 1);   // 2: the whole hall roars
    say(why, 1.6);
    const a = G.us, b = G.them;
    // a cup set ends at 11 (win by two, 13 caps it); the match when a side has two sets. The daily is a game to 11
    // (cap 13); everything else to 21 (cap 25)
    const TO = G.night ? NIGHT.to : short() ? DAILY_TARGET : 21, CAP = G.night ? NIGHT.to : short() ? DAILY_CAP : 25;   // a Captain's night: first to 7
    const setDone = G.bo3 && ((Math.max(a, b) >= BO3.to && Math.abs(a - b) >= 2) || Math.max(a, b) >= BO3.cap);
    if (setDone) { G.won[a > b ? 'us' : 'them']++; G.scores.push([a, b]); }
    const done = G.bo3 ? setDone && Math.max(G.won.us, G.won.them) >= BO3.need : (Math.max(a, b) >= TO && Math.abs(a - b) >= 2) || Math.max(a, b) >= CAP;
    react(us, done ? 1e9 : setDone ? 3.2 : 1.8, setDone ? a > b : us && (o.kind === 'gunting' || o.kind === 'sunback' || o.kind === 'kuda'));   // after the last point they keep it up through the result screen; a set won brings them to their feet
    let line: string;
    const setPt = G.bo3 && !setDone && ((Math.max(a, b) >= BO3.to - 1 && a !== b) || (a === b && a === BO3.cap - 1));
    if (done) line = (G.bo3 ? G.won.us > G.won.them : a > b) ? (isSG() ? WON_SG : 'Game, set and match to Toa Payoh!') : `The ${G.club.short} take it.`;   // Seasons 6–9: playing for Singapore
    else if (setDone) { const usNm = isSG() ? 'Singapore' : 'Toa Payoh'; line = a > b ? `Set ${G.set} to ${usNm}, ${a}\u2013${b}!` : `Set ${G.set} to the ${G.club.short}, ${b}\u2013${a}.`; }
    else if (G.bo3 && a === BO3.to - 1 && b === BO3.to - 1) line = pick(SET_CALL.deuce);
    else if (setPt) {   // match point if whoever can win this point already has a set
      const mp = (a >= b && G.won.us >= BO3.need - 1) || (b >= a && G.won.them >= BO3.need - 1);
      line = pick(mp ? SET_CALL.matchPoint : SET_CALL.setPoint);
      if (!G.setPtTold) { G.setPtTold = true; line = `${mp ? 'Match' : 'Set'} point! A reminder: cup sets are first to ${BO3.to}, win by two, and ${BO3.cap} takes it. Win two sets to win the match.`; }
    }
    else if (o.foul) line = RALLY_CALL.nightRule[(G.night!.fouls - 1) % RALLY_CALL.nightRule.length];   // a night's rule broken: no dice
    else if (!G.night && a === TO - 1 && b === TO - 1) line = pick(short() ? DAILY_DEUCE : CALL.deuce);
    else if (Math.max(a, b) >= TO - 1 && Math.abs(a - b) >= 1) line = pick(CALL.match);
    else if (us && toOn && !G.toWon) { G.toWon = true; line = CALL.timeout[talkN % CALL.timeout.length]; }   // the first point our timeout wins (no dice)
    else if (us && subOn) line = CALL.sub[(talkN + G.set) % CALL.sub.length];   // won in a sub's first rally (no dice)
    else if (us && o.kind === 'dblock') line = pick(CALL.dblock);
    else if (us && dove) line = pick(CALL.dive);
    else if (G.lastRally >= 8) line = pick(CALL.rally);
    else line = pick(CALL[o.kind as CallKind] || CALL[us ? 'kill' : 'lost']);
    tick(line, setPt && G.setPtTold && line.length > 40 ? 6 : 3.2);
    emit({ type: 'voice', line }); voiceAt = clock;
    // the timeout's end, on the ticker once Uncle Lim's call for the point has been read
    if (toOn && G.toLeft === 0 && !done) after(3.3, () => { if (G.run && !G.over) { ticker = { head: 'Timeout · Cikgu Salleh', text: 'The timeout is over: the rings are back to normal size, and they are learning us again.' }; tickT = clock + 3.5; } });
    // the timeout's first use, taught on the ticker once we fall two behind, or after 12 points, until it is first called
    // the sub's first use, taught on the ticker after 12 points of a game to 21, until one has been made
    else if (!done && !G.bo3 && subTeach() && a + b >= 12) { G.subTold = true; after(3.3, () => { if (G.run && !G.over && !G.subNext) tick(subTeachTxt(), 7); }); }
    else if (!done && timeoutOpen() && !P.timeout && !G.toUsed && !G.toTold && (G.them - G.us >= 2 || a + b >= 12)) { G.toTold = true; after(3.3, () => { if (G.run && !G.over && !G.toUsed) tick(`New: the timeout. ${HINT.timeout[0].toUpperCase() + HINT.timeout.slice(1)}: for ${TIMEOUT.rallies + P.clipboard * TIMEOUT.clip} rallies the perfect spots are bigger and their blockers forget what they learnt.`, 7); }); }
    hud();
    const rp = replayOf(us, o) ?? (done ? { from: clock - 2.4, label: 'Match point' } : null);
    if (rp) emit({ type: 'replay', ...rp });
    dig = null; chain = 0; dove = null;
    if (done) { G.over = true; const res = settle(); after(1.8, () => endMatch(res)); return; }
    if (setDone) { after(1.8, setBreak); return; }
    after(1.8, serve);
  }

  /** between cup sets: a short break with the set's score on screen, then the next set from 0–0. Set one is served
   *  by us, set two by them, set three by us again. Timed on the engine clock, so the bots replay it exactly */
  function setBreak() {
    if (!G.run || G.over) return;
    const [a, b] = G.scores[G.scores.length - 1], next = G.set % 2 === 1 ? 'them' : 'us';
    const style = baseClub.sets ? (baseClub.sets[G.set - 1] ?? null) : null;
    const nextStyle = baseClub.sets ? (style ? style.txt : `Set ${G.set + 1}: the ${G.club.short} play the way they did in set one.`) : undefined;
    G.brk = { n: G.set, us: a > b, a, b, next, nextStyle }; need = null; threat = null; toss = null; ctrl = null; hud();
    // season nine: the club's style for the next set, said at once so a sub can be made in the break
    const usNm = isSG() ? 'Singapore' : 'Toa Payoh';
    if (nextStyle) {
      const teach = subTeach(); if (teach) G.subTold = true;
      tick(teach ? `${nextStyle} ${subTeachTxt()}` : subOpen() && !G.subNext ? `${nextStyle} ${benchMate()!.name} is on your bench: B or the Sub button brings them on.` : nextStyle, teach ? 9 : 7);
    } else tick(`Set ${G.set + 1} next. ${next === 'us' ? `${usNm} serve` : `The ${G.club.short} serve`} first. Sets: ${usNm} ${G.won.us}, ${G.club.short} ${G.won.them}.`, BO3.brk + 2);
    after(BO3.brk, () => {
      if (!G.run || G.over) return;
      G.brk = null; G.set++; seenGuns = []; seenAt.guns = []; G.us = 0; G.them = 0; G.serve = next; G.lostLast = false;
      if (P.icebath > 0) G.meter = Math.min(5, G.meter + P.icebath * TOUR_GEAR.icebath);
      if (baseClub.sets) { G.club = { ...baseClub, p: style ? style.p : baseClub.p }; G.setStyle = nextStyle || ''; }
      G.subUsed = G.subNext;   // once a set: a sub called in the break is this set's
      hud(); serve();
    });
  }

  /** which replay a point earns, and where it starts. A perfect dig of their spike shows from the dig, whoever wins
   *  the point; a kill off three perfect touches is a perfect chain; kills, aces, Gunting and stuff blocks keep
   *  their replay; any other rally of 8 touches or more is a long rally. */
  function replayOf(us: boolean, o: { kind?: CallKind; replay?: boolean }) {
    const last = clock - 110 / 60;
    if (o.kind === 'dblock') return { from: last, label: 'Double block' };
    if (dove && clock - dove.t < 8) return { from: dove.t - .8, label: us ? 'Dive save, then the point' : 'Dive save' };
    if (dig && dig.perfect && clock - dig.t < 8) return { from: dig.t - .6, label: us && o.replay ? 'Great dig, then the point' : 'Great dig' };
    if (o.replay) {
      if (o.kind === 'gunting') return { from: last, label: 'Gunting' };
      if (o.kind === 'feint') return { from: last - .5, label: 'Feint' };   // from the shape, so the blocker is seen going up
      if (us && o.kind === 'kill' && chain >= 3) return { from: last - .8, label: 'Perfect chain' };
      return { from: last, label: ({ kill: 'Kill', ace: 'Ace', kuda: 'Kuda ace', stuff: 'Stuff block', sunback: 'Sunback', dblock: 'Double block', feint: 'Feint' } as Record<string, string>)[o.kind || 'kill'] || 'Kill' };
    }
    if (G.lastRally >= 8) return { from: clock - 2.6, label: `Long rally · ${G.lastRally} touches` };
    return null;
  }

  /* ---------- simulation ---------- */
  function step(dt: number) {
    clock += dt;
    if (beforeStep) beforeStep();
    if (timers.length) { const due = timers.filter((t) => t.t <= clock); if (due.length) { timers = timers.filter((t) => t.t > clock); for (const t of due) t.f(); } }
    if (B) {
      const k = Math.min(1, (clock - B.t0) / B.T);
      const px = ball.x, pz = ball.z;
      ball.x = B.bend ? clamp(B.x0 + (B.x1 - B.x0) * k + Math.sin(k * Math.PI) * B.bend, .2, CW - .2) : B.x0 + (B.x1 - B.x0) * k; ball.z = B.z0 + (B.z1 - B.z0) * k; ball.h = B.h0 + (B.h1 - B.h0) * k + B.peak * 4 * k * (1 - k);
      ball.spin += Math.hypot(ball.x - px, ball.z - pz) * 9;
      if (k >= 1) { const f = B.then; lastB = B; B = null; if (f) f(); }
    }
    if (need && need.kind === 'spike' && need.swung && !need.cmt && commitOpen() && G.meter < 5 && clock >= need.Tc - feintLead() && need.Tc - clock > FEINT.close + .08) commit(need);
    if (need && need.kind === 'spike' && need.swung && !need.prejump && ctrl) {
      const a = A[ctrl], left = need.Tc - clock;
      if (a.h === 0 && left < .27 && left > .05 && Math.hypot(a.x - need.x, a.z - need.z) < reachOf('spike') * 1.25) { need.prejump = true; jump(a, need.feint != null ? 'feint' : need.sun && G.meter < 5 ? 'sunback' : 'spike'); if (need.feint != null) a.flip = need.feint < 0 ? -1 : 1; }
    }
    let keep: Need | null = null, keepAt: [number, number] = [0, 0];
    for (const k in A) {
      const a = A[k];
      if (a.h > 0 || a.vh > 0) { a.h += a.vh * dt; a.vh -= 9.8 * dt; if (a.h <= 0) { a.h = 0; a.vh = 0; a.air = null; a.land = clock; puff(a.x, a.z, 3); } }
      let vx = 0, vz = 0; const sp = speedOf(a);
      if (a.snap && clock < a.snap.until) { const dx = a.snap.x - a.x, dz = a.snap.z - a.z, sk = a.snap.k ?? .35; a.x += dx * sk; a.z += dz * sk; }
      else if (a.h > 0) { /* in the air: feet locked */ }
      else if (!a.them && k === ctrl && G.run && !(k === server() && (toss || (need && need.kind === 'serve')))) {
        const kx = (K.ArrowRight || K.KeyD ? 1 : 0) - (K.ArrowLeft || K.KeyA ? 1 : 0), kz = (K.ArrowUp || K.KeyW ? 1 : 0) - (K.ArrowDown || K.KeyS ? 1 : 0);
        const inRing = !!need && !threat && clock >= need.showAt && Math.hypot(a.x - need.x, a.z - need.z) <= reachOf(need.kind);
        // under the set, once in the ring the arrows never take the spiker further from its middle (they can still step
        // in to the gold): an arrow held to aim or for the soft drop leaves her where she stands
        if (inRing && need!.kind === 'spike') { keep = need; keepAt = [a.x, a.z]; }
        const planted = inRing && (need!.Tc - clock < PLANT || (need!.kind === 'spike' && need!.swung));
        if (planted) {   /* feet planted in the ring: the arrows only aim */
          if (need!.plantAt == null) {
            need!.plantAt = clock;
            if (need!.kind === 'recv' && touch === 1 && (need!.want || (G.mode === 'match' && G.sets.normal + G.sets.high + G.sets.quick < 6))) {
              const who = k === 'mate' ? G.mateNow.name : k === 'dora' ? 'Dora' : 'Enzo';
              say(need!.want ? `${who} sets: tap ${need!.want === 'high' ? '↑ for a high set' : '↓ for a quick set'}` : (lowRoof() ? `${who} sets: low roof, tap ↓ for a quick set` : `${who} sets: tap ↑ high · ↓ quick`), Math.max(.5, need!.Tc - clock + .15));
            }
          }
        }
        else if (kx || kz) { const m = Math.hypot(kx, kz); vx = kx / m * sp; vz = kz / m * sp; }
        else if (P.assist && need && need.kind === 'dig' && clock >= need.showAt) { const dx = need.x - a.x, dz = need.z - a.z, m = Math.hypot(dx, dz); if (m > .12) { vx = dx / m * sp * .6; vz = dz / m * sp * .6; } }
        if (threat && k === 'dora') vz = duo() ? Math.max(0, vz) : 0;
      } else {
        const dx = a.tx - a.x, dz = a.tz - a.z, m = Math.hypot(dx, dz);
        const s = a.them ? sp : duo() ? (threat ? DUO.shuffle : need && touch === 1 ? sp : 3.2) : 3.2;
        if (m > .06) { const v = Math.min(s, m / dt); vx = dx / m * v; vz = dz / m * v; }
      }
      if (!a.them && k !== ctrl) { if (duo()) partner(a); else { a.tx = HOME[k][0]; a.tz = threat && k === 'enzo' ? 3.4 : HOME[k][1]; } }
      a.x = clamp(a.x + vx * dt, .2, CW - .2);
      a.z = a.them ? clamp(a.z + vz * dt, NZ + .4, CL - .3) : clamp(a.z + vz * dt, .3, NZ - .4);
      if (keep && k === ctrl) { const d = Math.hypot(a.x - keep.x, a.z - keep.z), d0 = Math.hypot(keepAt[0] - keep.x, keepAt[1] - keep.z); if (d > d0 && d > .1) { a.x = keepAt[0]; a.z = keepAt[1]; vx = 0; vz = 0; } keep = null; }
      const v = Math.hypot(vx, vz); a.moving = v > .4 && a.h === 0; a.dist += v * dt;
      if (a.moving && Math.abs(vx) > .3 && !(a.act && clock < a.actUntil)) a.flip = vx < 0 ? -1 : 1;
    }
    if (G.mode === 'match' && G.run && !G.over && G.rally >= CLAP_AT && (need || threat || B)) { if (clapAt < 0) clapAt = clock; } else clapAt = -1;
    for (const f of fx) f.t += dt; fx = fx.filter((f) => f.t < f.life);
    if (shake > 0) shake = Math.max(0, shake - dt);
    if (callT && clock > callT) { call = ''; callT = 0; }
    if (tickT && clock > tickT && G.mode === 'match') { ticker = null; tickT = 0; }
  }

  function viewNow(): View {
    return {
      ripple: netAt >= 0 && clock - netAt < .45 ? { x: netX, age: clock - netAt } : undefined,
      actors: Object.values(A).map((a) => ({ k: a.k, spr: sprOf(a), hm: hmOf(a), x: a.x, z: a.z, h: a.h, pose: poseOf(a), flip: a.flip, sq: clock - a.land < .12 ? 1 : 0, bob: a.moving || a.h > 0 ? 0 : Math.sin(clock * 4 + a.ph), me: a.k === ctrl && G.run })),
      ball: { x: ball.x, z: ball.z, h: ball.h, spin: ball.spin, on: ballOn, pro: P.ball >= 1 }, trail: trailKind, t: clock,
    };
  }
  function trailFrom(t: number) {
    const pts: { x: number; z: number; h: number }[] = [];
    for (let i = hist.length - 1; i >= 0 && pts.length < 7; i--) { const s = hist[i]; if (s.t >= t) continue; pts.unshift(s.ball); }
    return pts;
  }

  /** the page's frame: fixed 1/120 s steps, and a view recorded every 1/60 s for replays and the ball trail */
  let acc = 0, recAcc = 0;
  function advance(dt: number) {
    if (G.run && !G.paused) {
      acc += dt;
      while (acc >= 1 / 120) { step(1 / 120); acc -= 1 / 120; recAcc += 1 / 120;
        if (recAcc >= 1 / 60) { recAcc = 0; hist.push(viewNow()); if (hist.length > 600) hist.shift(); } }
    } else acc = 0;
  }

  /* ---------- flow (the page draws the overlays) ---------- */
  function toMenu() { G.mode = 'menu'; G.venue = 'home'; G.daily = null; G.open = null; G.night = null; if (G.dbl) { G.dbl = null; makeActors(); } G.run = false; G.paused = false; G.benchNow = ''; G.setStyle = ''; G.mateNow = mateSel(); tick(''); call = ''; callT = 0; emit({ type: 'endReplay' }); }
  /** a story week is played where the league says (`VENUE_OF`); a quick match where the player picked, else at home */
  function startMatch(club: Club, story: boolean, venue?: VenueId, daily?: Daily, bo3?: boolean, open?: OpenMatch, dbl?: DuoMatch, night?: NightMatch) {
    netAt = -1; G.open = open ?? null; G.dbl = dbl ?? null; G.night = night ?? null; const D = dbl ? ROUNDS[dbl.round] : open ? DIVISIONS[open.div] : null; forget = SCOUT.forget + (open && !dbl ? 2 * open.div : 0); covering = false; coverTold = false;
    if (daily) {   /* the daily rally: the day's dice from a clean clock, so the match opens the same for everyone */
      src = rng(daily.seed); clock = 0; B = null; lastB = null; toss = null; call = ''; callT = 0; tickT = 0; shake = 0; acc = 0; recAcc = 0;
      for (const k in downAt) delete downAt[k]; for (const k in K) K[k] = false;
      const ds = daily.tier === 'champions' ? (P.champDaily ??= freshDaily()) : (P.daily ??= freshDaily());
      const paid = isPaid(ds, daily.date);
      if (paid) { ds.started = daily.date; save(); }   // the go counts from here: leaving or closing the page books a loss
      G.daily = { ...daily, paid }; club = daily.club; story = false; venue = daily.venue;
    } else G.daily = null;
    G.club = club; G.story = story; G.mode = 'match'; G.venue = venue && VENUES[venue] ? venue : story ? VENUE_OF[club.id] || 'home' : 'home';
    report = courtReport();
    adaptation = D ? D.adapt : clamp((seasonOf(club.id) - 1) / 8, 0, 1);
    scout = daily || night ? 0 : (D ? D.scout : SCOUT.by[seasonOf(club.id)] ?? 0) * (SCOUT.floor + (1 - SCOUT.floor) * clamp((P.knees + P.ball + P.sleeves + P.drink + P.tape - 10) / 15, 0, 1)); goldShare = dbl ? clamp((P.knees + P.ball + P.sleeves + P.drink + P.tape - 25) / 16, 0, 1) : 0; seenServes = []; seenGuns = []; seenBlocks = []; seenAt.serves = []; seenAt.guns = []; seenAt.blocks = []; scoutTold = 0;
    G.spikes = { normal: 0, sunback: 0 }; G.sunTold = false; G.kudaTold = false; G.diveTold = false; G.dblockTold = false; G.feintTold = false; G.toLeft = 0; G.toUsed = false; G.toTold = false; G.toWon = false; clapAt = -1;
    G.subUsed = false; G.subNext = false; G.benchNow = dbl || night ? '' : open ? open.bench : P.bench && P.bench !== P.mate ? P.bench : ''; G.iceLeft = 0; G.iceMate = ''; G.subOn = false; G.subTold = false; G.counterReady = false; G.rallyLeft = 0; G.rallyUsed = false; baseClub = club;
    G.bo3 = daily ? false : bo3 ?? (story && !!SEASON_BY_N[seasonOf(club.id)]?.bo3); G.set = 1; G.won = { us: 0, them: 0 }; G.scores = []; G.brk = null; G.setStyle = ''; G.setPtTold = false; G.lostLast = false;
    G.us = 0; G.them = 0; G.log = []; moodAt = -1e9; G.meterTold = false; G.chTold = false; G.setTold = false; blockTold = 0; G.sets = { normal: 0, high: 0, quick: 0 }; G.serve = 'us'; G.over = false; G.meter = 0; G.earned = 0; G.rally = 0; G.st = freshStats();
    timers = []; need = null; threat = null; ctrl = null; hist.length = 0; fx = [];
    G.mateNow = mateSel(); makeActors(); hud();
    G.meter = Math.min(4.5, P.drink * .6);   // 100PLUS: a head start on the Sepak meter (caps safely under 5 at platinum levels)
    // a night's ticker is its rule: no tips for other moves, and no Sepak meter (so no Gunting)
    if (night) { G.sunTold = G.kudaTold = G.diveTold = G.dblockTold = G.feintTold = G.toTold = G.subTold = G.meterTold = G.setTold = true; G.meter = 0; }
    const ch = story ? CHALLENGES[club.id] : null;
    const V = VENUES[G.venue], away = G.venue !== 'home';
    if (night) tick(`Captain's night with ${club.cap}. ${night.txt}`, 7);
    else if (away) { tick(G.venue === 'stadium' ? `Live from ${V.name}: ${G.bo3 ? 'the national inter-constituency cup' : 'a friendly under the big lights'}. ${G.bo3 ? `Best of three sets, each first to ${BO3.to}.` : V.txt}` : G.venue === 'tampines' || G.venue === 'ocbc' || G.venue === 'chiangmai' || (story && seasonOf(club.id) >= 7) ? `Tonight, at ${V.name}. ${V.txt}${G.bo3 ? ` Best of three sets, each first to ${BO3.to}.` : ''}` : `Away tonight, at ${V.name}. ${V.txt}`, 5); after(5.2, () => { if (G.run && G.mode === 'match' && !G.over) tick(`${club.name} tonight. ${G.bo3 || !club.quick ? club.twist : club.quick}`, 5); }); }
    else tick(`${club.name} tonight. ${G.bo3 || !club.quick ? club.twist : club.quick}`, 5);
    if (ch) after(away ? 10.4 : 5.2, () => { if (G.run && G.mode === 'match' && !G.over) tick(`Coach's challenge: ${ch.txt}`, 5); });
    const dg = G.daily;
    if (dg) after(away ? 10.4 : 5.2, () => { if (G.run && G.mode === 'match' && !G.over) tick(`Today's goal: ${dg.goal.txt}${dg.paid ? ` +${dg.tier === 'champions' ? CHAMP_GOAL : DAILY_GOAL} coins.` : ' (practice)'}`, 5); });
    G.run = true; G.paused = false; sfx('whistle');
    voiceAt = -1e9; serves = 0; pend = null; later = []; runUs = 0; runThem = 0; deficit = 0; moTold = new Set(); used = new Set(); talkN++; rv(night ? 'nightOpen' : dbl ? (dbl.cup && dbl.round === 3 ? 'duoFinal' : 'duoOpen') : open?.i === 0 ? 'openLeague' : open && legOf(open.i) ? 'openReturn' : 'open');
    const told = open?.known ? knownShort(open.known) : ''; if (told) after(5.2, () => { if (G.run && G.mode === 'match' && !G.over) tick(`They remember the first leg: ${told}. Do something else.`, 6); });
    after(.6, serve);
  }
  /** the Toa Payoh Open's next match, with this lineup: the rival at its division's strength, at home, one game to 11.
   *  Nothing is booked until it ends, so leaving costs nothing. False if there is no match to play */
  function startOpen(mate: string, bench: string) {
    const L = P.open?.cur; if (!L || L.closed || L.res.length >= OPEN.matches || !L.squad.includes(mate) || G.run) return false;
    const i = L.res.length, b = benchOpen() && bench !== mate && L.squad.includes(bench) ? bench : '';
    L.start = mate; if (b) L.bench = b; save();
    startMatch(raise(rivalAt(L, i), L.div), false, 'home', undefined, false, { i, div: L.div, mate, bench: b, tired: L.squad.filter((id) => tired(L, id)), pair: b ? pairOf(mate, b) : null, known: knownFor(L, i, !!P.beaten.peacock), h: freshHabits(), subbed: '', pairLeft: 0 });
    return true;
  }
  const duoOpen = () => !!P.beaten[DUO_OPENS];
  /** doubles: the cup's next round, or (with a club already beaten) a quick one, at home, one game to 11. Nothing is booked
   *  until it ends, so leaving costs nothing. False if there is no match to play */
  function startDoubles(id?: string) {
    if (!duoOpen() || G.run) return false;
    const c = P.doubles?.cur, quick = id ? ALL_CLUBS.find((x) => x.id === id && P.beaten[x.id]) : undefined;
    if (id ? !quick : !c || cupState(c) !== 'on') return false;
    const round = id ? QUICK_ROUND : roundOf(c!);
    startMatch(duoClub(quick ?? cupRival(c!), round), false, 'home', undefined, false, undefined, { cup: !id, round, again: !id && lossesOf(c!) > 0 });
    return true;
  }
  /** a Captain's night (`lib/takraw-nights.ts`): the captain's club at night strength, at the Block 92 void deck, first
   *  to 7, with the night's one rule. Nothing is booked until it ends, so leaving costs nothing. False while it is locked */
  function startNight(id: string) {
    const n = nightOf(id); if (!n || !nightOpen(P.beaten, id) || G.run) return false;
    startMatch(nightClub(nightClubOf(n), n), false, 'voiddeck', undefined, false, undefined, undefined, { id, rule: n.rule, txt: n.txt, foul: n.foul, fouls: 0, last: null });
    return true;
  }
  /** the first night's screen has been explained */
  const markNights = () => { (P.nights ??= freshNights()).told = true; save(); };
  /** points over the whole match: every finished cup set plus the one being played */
  const pts = () => { const fin = G.over || !!G.brk; let us = fin ? 0 : G.us, them = fin ? 0 : G.them; for (const [a, b] of G.scores) { us += a; them += b; } return { us, them }; };
  /** how far this match is toward a challenge stat */
  function challengeGot(stat: string) {
    if (stat === 'sets') return G.won.us - G.won.them;
    if (stat === 'margin') return G.bo3 ? pts().us - pts().them : G.us - G.them;
    if (stat in G.sets) return G.sets[stat as SetKind];
    return G.st[stat as keyof Stats] ?? 0;
  }
  /** books the match the moment the last point lands, so closing the page during the replay keeps it */
  function settle(): { won: boolean; firstWin: boolean; newBest: (keyof Best)[]; challenge: ChallengeResult | null; daily?: DailyResult; stall: number; bus: number; trophy?: number; open?: OpenResult; duo?: DuoResult; night?: NightResult } {
    if (G.daily) return settleDaily(G.daily);
    if (G.night) return settleNight(G.night);
    if (G.dbl) return settleDuo(G.dbl);
    if (G.open) return settleOpen(G.open);
    const won = G.bo3 ? G.won.us > G.won.them : G.us > G.them, c = G.club;
    const bonus = won ? (G.story ? WIN_BONUS[seasonOf(c.id)] : 10) : 5;
    P.coins += bonus; G.earned += bonus;
    const firstWin = won && (G.story || c.id === MARSEY_CATS.id) && !P.beaten[c.id];
    if (firstWin) P.beaten[c.id] = true;
    let challenge: ChallengeResult | null = null;
    const ch = G.story ? CHALLENGES[c.id] : null;
    if (ch) {
      const got = challengeGot(ch.stat), done = won && got >= ch.n, first = done && !P.stars[c.id], cb = first ? CH_BONUS[seasonOf(c.id)] : 0;
      if (first) { P.stars[c.id] = true; P.coins += cb; G.earned += cb; }
      challenge = { txt: ch.txt, got: Math.max(0, got), n: ch.n, done, first, bonus: cb };
    }
    const base = G.earned, stall = stallPay(), bus = busPay(base), trophy = trophyPay(base);
    const was = P.bests[c.id], now: Best = { margin: challengeGot('margin'), rally: G.st.longest, perfect: G.st.perfect };
    const newBest = was ? (['margin', 'rally', 'perfect'] as const).filter((k) => now[k] > was[k]) : [];
    P.bests[c.id] = was ? { margin: Math.max(was.margin, now.margin), rally: Math.max(was.rally, now.rally), perfect: Math.max(was.perfect, now.perfect) } : now;
    save(); hud();
    return { won, firstWin, newBest, challenge, stall, bus, ...(trophy ? { trophy } : {}) };
  }
  /** the kopi stall: 5% a level of everything this match paid, once, as the match is booked (0 at level 0) */
  function stallPay() { const k = Math.floor(G.earned * P.stall * .05); if (k > 0) { P.coins += k; G.earned += k; } return k; }
  /** the team bus: 5% a level of what an away match paid before the stall, once, as it is booked (0 at home or level 0) */
  function busPay(base: number) { const k = isHome() ? 0 : Math.floor(base * P.bus * GEAR.bus); if (k > 0) { P.coins += k; G.earned += k; } return k; }
  /** the trophy cabinet: 5% a level of what this match paid before bonuses, once, as it is booked (0 at level 0) */
  function trophyPay(base: number) { const k = Math.floor(base * P.trophy * CAP_RALLY.coin); if (k > 0) { P.coins += k; G.earned += k; } return k; }
  /** the Open's booking: every coin of the match at once, the result in the league, and after the eighth the trophy and
   *  the division. Not the club's bests: a game to 11 is not a match to 21 */
  function settleOpen(O: OpenMatch) {
    const won = G.us > G.them, D = DIVISIONS[O.div], bonus = won ? D.win : D.loss, o = (P.open ??= freshOpen());
    const league = book(o, { us: G.us, them: G.them, start: O.mate, sub: O.subbed, h: O.h }), cup = league.closed?.cup ?? 0;
    P.coins += G.earned + bonus; G.earned += bonus; const base = G.earned, stall = stallPay(), trophy = trophyPay(base);
    P.coins += cup; G.earned += cup;   // the trophy's coins are the trophy's: no share for the stall or the cabinet
    save(); hud();
    const noted = legOf(O.i) ? null : recall(O.h, !!P.beaten.peacock);
    return { won, firstWin: false, newBest: [], challenge: null, stall, bus: 0, ...(trophy ? { trophy } : {}), open: { i: O.i, us: G.us, them: G.them, club: G.club.id, bonus, cup, coins: G.earned, noted, league } };
  }
  /** doubles' booking, as the Open's: every coin of the match at once and the cup's result; not the club's bests */
  function settleDuo(D: DuoMatch) {
    const won = G.us > G.them, pay = D.cup ? ROUNDS[D.round] : QUICK_PAY, bonus = won ? pay.win : pay.loss, d = (P.doubles ??= freshDuo());
    const b = D.cup && d.cur ? bookCup(d, { us: G.us, them: G.them }) : null, trophy = b?.trophy ?? 0; d.told.cover = true;
    P.coins += G.earned + bonus; G.earned += bonus; const base = G.earned, stall = stallPay(), cabinet = trophyPay(base);
    P.coins += trophy; G.earned += trophy;
    save(); hud();
    return { won, firstWin: false, newBest: [], challenge: null, stall, bus: 0, ...(cabinet ? { trophy: cabinet } : {}), duo: { cup: b?.cup ?? null, state: b ? cupState(b.cup) : null, round: D.round, us: G.us, them: G.them, club: G.club.id, bonus, trophy, coins: G.earned } };
  }
  /** a night's booking: its star for a win, and the star's coins the first time only. Points pay nothing, and nothing else
   *  is booked: not the club's bests, the stall or the cabinet */
  function settleNight(N: NightMatch) {
    const won = G.us > G.them, d = (P.nights ??= freshNights()), b = bookNight(d, N.id, won);
    P.coins += b.coins; G.earned += b.coins;
    save(); hud();
    return { won, firstWin: false, newBest: [], challenge: null, stall: 0, bus: 0, night: { ...b, id: N.id, us: G.us, them: G.them, fouls: N.fouls, stars: d.stars.length } };
  }
  /** the daily's booking: the paid go pays its bonuses and goes in the streak; practice pays nothing. Neither touches the club's bests (a game to 11 is not a match to 21). */
  function settleDaily(D: DailyMatch) {
    const won = G.us > G.them, got = challengeGot(D.goal.stat), goal = got >= D.goal.n && (D.goal.stat !== 'margin' || won);
    const champ = D.tier === 'champions';
    const d = champ ? (P.champDaily ??= freshDaily()) : (P.daily ??= freshDaily());
    let bonus = 0, goalBonus = 0, stall = 0, bus = 0, trophy = 0;
    if (D.paid) {
      bonus = won ? (champ ? CHAMP_WIN : DAILY_WIN) : (champ ? CHAMP_LOSS : DAILY_LOSS);
      goalBonus = goal ? (champ ? CHAMP_GOAL : DAILY_GOAL) : 0;
      P.coins += bonus + goalBonus; G.earned += bonus + goalBonus; const base = G.earned; stall = stallPay(); bus = busPay(base); trophy = trophyPay(base);
      recordDay(d, D.date, { r: won ? 'won' : 'lost', us: G.us, them: G.them, goal, coins: G.earned });
    }
    const top = recordTop(d, D.date, G.us, G.them);
    save(); hud();
    const daily: DailyResult = { date: D.date, tier: D.tier, paid: D.paid, won, us: G.us, them: G.them, goal, got: Math.max(0, got), n: D.goal.n, bonus, goalBonus, stall, bus, ...(trophy ? { trophy } : {}), coins: G.earned, top, streak: d.streak, best: d.best };
    return { won, firstWin: false, newBest: [], challenge: null, daily, stall, bus, ...(trophy ? { trophy } : {}) };
  }
  function endMatch(res: ReturnType<typeof settle>) {
    G.club = baseClub; G.benchNow = ''; G.open = null; if (!G.dbl) G.mateNow = mateSel();
    G.run = false; emit({ type: 'endReplay' }); sfx(res.won ? 'cheer' : 'groan', 2);
    if (res.open?.cup) { const a = RALLY_CALL.openTrophy; emit({ type: 'voice', line: a[talkN % a.length] }); }
    if (res.duo?.trophy) emit({ type: 'voice', line: RALLY_CALL.duoTrophy[0] });
    if (res.night?.first) emit({ type: 'voice', line: res.night.all ? RALLY_CALL.nightAll[0] : RALLY_CALL.nightStar[(res.night.stars - 1) % RALLY_CALL.nightStar.length] });
    emit({ type: 'result', ...res });
  }
  function setPaused(on: boolean) { if (on && (!G.run || G.over)) return; G.paused = on; if (on) for (const k in K) K[k] = false; }
  function leave() {
    const D = G.daily;   // leaving the paid go books it as a loss (the card says so before it starts)
    const ds = D?.tier === 'champions' ? P.champDaily : P.daily;
    if (D && D.paid && G.run && !G.over && ds) { recordDay(ds, D.date, { r: 'left', us: G.us, them: G.them, goal: false, coins: G.earned }); save(); }
    G.club = baseClub; G.paused = false; G.run = false; G.over = false; timers = []; need = null; threat = null; toss = null; G.drill = null; call = ''; callT = 0; ticker = null; tickT = 0; ctrl = null; toMenu(); }

  /** our timeout (T, or the page's button): once a match, while the ball is in play or between points (not in the
   *  break between cup sets). The perfect spots grow and the blockers' reads reset for the next points (`TIMEOUT`);
   *  the coach's huddle line and Uncle Lim's call are picked in turn, never by the dice */
  let toN = 0;
  function timeout() {
    if (!timeoutOpen() || !G.run || G.over || G.paused || G.brk || G.toUsed) return false;
    report.recent = []; seenGuns = []; seenBlocks = []; seenAt.guns = []; seenAt.blocks = [];
    G.toUsed = true; G.toLeft = TIMEOUT.rallies + P.clipboard * TIMEOUT.clip; G.spikes = { normal: 0, sunback: 0 };
    const first = !P.timeout; P.timeout = true; save();
    sfx('whistle'); say('Timeout!', 1.4);
    ticker = { head: 'Timeout · Cikgu Salleh', text: `${TIMEOUT_TALK[toN++ % TIMEOUT_TALK.length]} (${G.toLeft} rallies: bigger perfect spots, and their blockers start again.)${first ? ' The clipboard in the Kit tab makes it last longer.' : ''}` }; tickT = clock + 5;
    const toLines = RALLY_CALL.timeout.filter(lineFits);
    const line = toLines[talkN % toLines.length]; emit({ type: 'voice', line }); voiceAt = clock;
    hud(); return true;
  }
  /** Captain's Rally (season twelve): once a match, R or the Rally button surges squad speed & Sepak meter gain */
  function capRally() {
    if (!rallyOpen() || !G.run || G.over || G.paused || G.brk || G.rallyUsed) return false;
    G.rallyUsed = true; G.rallyLeft = CAP_RALLY.rallies + P.trophy * CAP_RALLY.trophy;
    if (G.mode === 'match' && !P.rally) { P.rally = true; save(); }
    sfx('cheer', 2); say('Captain’s Rally!', 1.5); react(true, 3.2, true);
    burst(A.dora.x, A.dora.z, 1, '#ffd34d', 150);
    if (G.mode === 'drill') { drillTick(); hud(); after(.5, drillNext); return true; }
    ticker = { head: 'Captain’s Rally · Dora', text: `The crowd rises! +15% speed and +40% Sepak meter for ${G.rallyLeft} rallies.` }; tickT = clock + 4.5;
    hud(); return true;
  }

  /* ---------- the bench (season nine) ---------- */
  /** the bench opens once the SEA Games are won */
  const benchOpen = () => !!P.beaten[BENCH_OPENS];
  const inBenchMatch = () => G.mode === 'match' && G.run && !G.over;
  const benchMate = () => { const id = inBenchMatch() ? G.benchNow : P.bench, on = inBenchMatch() ? G.mateNow.id : P.mate; return id && id !== on ? MATES.find((m) => m.id === id) ?? null : null; };
  /** a sub can be called: a match on, with a teammate on the bench */
  const subOpen = () => G.mode === 'match' && G.run && !G.over && benchOpen() && !!benchMate();
  /** with a bench teammate picked, the Teammate tab's picks wait until the match is over: the sub is the way to swap */
  const benchLocked = () => (!!G.benchNow || !!G.open || !!G.dbl || !!G.night) && G.mode === 'match' && G.run && !G.over;
  /** the sub's first use is taught once a match (at a set break, or after 12 points), until one has been made */
  const subTeach = () => G.mode === 'match' && !duo() && benchOpen() && !P.sub && !G.subTold && !G.subUsed;
  const subTeachTxt = () => { const b = benchMate(); return b ? `New: the sub. ${b.name} is on your bench: ${HINT.sub}.` : `New: the bench. Pick a second teammate for the bench in the Teammate tab, then ${HINT.sub}.`; };
  let subN = 0;
  /** B, a gamepad shoulder button, or the Sub button: once a set, the bench teammate comes on from the next rally.
   *  Nothing is drawn from the dice; with no bench picked it does nothing */
  function sub() {
    if (!subOpen() || G.paused || G.subNext || (G.subUsed && !G.brk)) return false;   // in the break between sets, it is the next set's
    G.subUsed = true; G.subNext = true;
    const b = benchMate()!;
    ticker = { head: 'Sub · Cikgu Salleh', text: `${b.name} comes on for ${G.mateNow.name} from the next rally.` }; tickT = clock + 3;
    sfx('whistle'); hud(); return true;
  }
  /** at the serve after a sub: the two swap places for this match (the saved starting lineup stays intact for retries),
   *  and the new one jogs on from the side, arm up; the ice box sharpens their perk for their first rallies */
  function subIn() {
    const on = benchMate(); G.subNext = false; if (!on) return;
    const off = G.mateNow; G.mateNow = on; G.benchNow = off.id; P.sub = true; save();
    G.subOn = true;
    G.iceLeft = P.icebox * ICE.rallies; G.iceMate = on.id;
    const O = G.open; if (O) { O.subbed = on.id; O.pairLeft = O.pair ? OPEN.pair : 0; }
    A.mate.x = HOME.mate[0] + 1.6; act(A.mate, 'subin', 1.1);
    ticker = { head: 'Sub · Cikgu Salleh', text: `${on.name} on, ${off.name} to the bench. ${on.perk}${G.iceLeft ? ` Ice box: a level sharper for ${G.iceLeft} rallies.` : ''}${O?.pairLeft ? ` A pair: a step stronger for ${O.pairLeft} rallies.` : ''}` }; tickT = clock + 5;
    const subLines = RALLY_CALL.sub.filter(lineFits);
    const line = subLines[subN++ % subLines.length]; emit({ type: 'voice', line }); voiceAt = clock;
    hud();
  }

  /* ---------- training drills ---------- */
  function startDrills(i: number) { G.mode = 'drill'; G.counterReady = false; G.rallyUsed = false; G.rallyLeft = 0; G.brk = null; G.over = false; G.paused = false; G.daily = null; G.open = null; G.dbl = null; G.night = null; G.story = false; G.club = CLUBS[1]; G.venue = 'home'; G.skipped = i > 0; }
  function drillsReady(i: number) { G.mateNow = mateSel(); makeActors(); G.meter = 0; drillIntro(i); }
  /** Training is DRILLS; index DRILLS.length is the kuda drill (season four), played on its own */
  const drillAt = (i: number) => TRAINING[i];
  function drillIntro(i: number) {
    const d = drillAt(i);
    G.drill = { i, id: d.id, got: 0, goal: d.goal, target: null };
    G.run = false; call = ''; callT = 0; ticker = null; tickT = 0; ctrl = null;
    emit({ type: 'drillIntro', i });
  }
  /** who the player is in each drill, so the marker is on them from the first frame, before the first ball */
  const DRILL_CTRL: Record<string, string> = { recv: 'enzo', move: 'enzo', set: 'enzo', spike: 'dora', aim: 'dora', block: 'dora', serve: 'mate', kuda: 'mate', dive: 'mate', dblock: 'dora', feint: 'dora', curve: 'mate', counter: 'mate', rally: 'enzo' };
  function drillStart() { G.run = true; G.paused = false; timers = []; need = null; threat = null; toss = null; makeActors(); ctrl = DRILL_CTRL[G.drill!.id]; call = ''; callT = 0; drillTick();
    if (G.drill!.id === 'rally') { ballOn = false; B = null; say('Press R or tap Rally to start!', 3); }
    else after(.5, drillNext);
  }
  function drillSkip(i: number) { G.skipped = true; drillDone(i); }
  function drillTick() { const d = G.drill!; ticker = { head: 'Training', text: `${drillAt(d.i).title} · ${d.got} of ${d.goal}` }; tickT = 0; }
  function drillNext() {
    if (G.mode !== 'drill' || !G.run) return;
    const d = G.drill!; need = null; threat = null; toss = null; trailKind = null; touch = 0;
    homeAll(); for (const k in A) { A[k].x = A[k].tx; A[k].z = A[k].tz; A[k].h = 0; A[k].vh = 0; }
    if (d.id === 'counter') {
      ball.x = LANES[1]; ball.z = 7.35; ball.h = 1.7; ballOn = true; B = null;
      jump(A.o1, 'spike'); sfx('spike', 1);
      incoming({ x: A.mate.x + pick([-1, 1]) * 1.15, z: A.mate.z }, 1.2, .3, 'dig', 'mate', { trail: 'spike' });
      say('Dig in the gold centre!', 1.15);
    } else if (d.id === 'recv' || d.id === 'move' || d.id === 'rally') {
      ball.x = A.o3.x; ball.z = A.o3.z; ball.h = .6; ballOn = true; B = null; act(A.o3, 'serve', .4); sfx('kick', 1);
      // even the first drill lands a step away, so standing still never passes it
      const L = d.id === 'recv' ? { x: A.enzo.x + pick([-1, 1]) * rr(.9, 1.1), z: A.enzo.z } : { x: clamp(A.enzo.x + pick([-1, 1]) * rr(1.2, 2), .6, 5.5), z: rr(3.6, 5.2) };
      incoming(L, d.id === 'recv' ? 1.4 : 1.6, 2, 'recv', 'enzo');
    } else if (d.id === 'spike' || d.id === 'aim' || d.id === 'feint') {
      if (d.id === 'aim' && d.target == null) d.target = pick([LANES[0], LANES[2]]);   // the same corner until it is hit
      ball.x = A.enzo.x; ball.z = A.enzo.z; ball.h = .6; ballOn = true; B = null; act(A.enzo, 'set', .35); sfx('kick', 1);
      incoming({ x: A.dora.x, z: 5.7 }, 1.2, 3.2, 'spike', 'dora');
      if (d.id === 'aim') say(d.target! < 3 ? 'Spike into the LEFT corner: hold ←' : 'Spike into the RIGHT corner: hold →', 2.2);
      if (d.id === 'feint') say('Space to call the spike, then the other arrow, the one the cyan band shows', 2.2);
    } else if (d.id === 'set') {
      // Tupai passes to Enzo; the coach asks for a high set first, then a quick one, and Dora soft-drops each
      touch = 1; ball.x = A.mate.x; ball.z = A.mate.z; ball.h = .5; ballOn = true; B = null; act(A.mate, 'kick', .35); sfx('kick', 1);
      incoming({ x: A.enzo.x, z: A.enzo.z }, 1.5, 2.4, 'recv', 'enzo');
      need!.want = d.got === 0 ? 'high' : 'quick';
      say(need!.want === 'high' ? 'High set: tap ↑ as the ball reaches Enzo' : 'Quick set: tap ↓ as the ball reaches Enzo', 1.2);
    } else if (d.id === 'block' || d.id === 'dblock') {
      ball.x = A.o3.x; ball.z = A.o3.z; ball.h = .5; ballOn = true; B = null;
      theirRally(A.o3, { plain: true, slow: true });
    } else if (d.id === 'dive') {
      // their spike, into a back corner no one can run to: a dive or nothing
      ball.x = LANES[1]; ball.z = 7.35; ball.h = 1.7; ballOn = true; B = null; jump(A.o1, 'spike'); sfx('spike', 1);
      incoming({ x: pick([.5, CW - .5]), z: rr(.9, 1.5) }, .6, .3, 'dig', null, { trail: 'spike' });
      need!.dive = true; need!.t0 = clock;
      say('Out of reach! Press Space as the ring lights up blue', 2.4);
    } else if (d.id === 'serve' || d.id === 'kuda' || d.id === 'curve') {
      if (d.id === 'serve' && d.target == null) d.target = pick([LANES[0], LANES[2]]);
      ctrl = 'mate'; ball.x = A.enzo.x; ball.z = A.enzo.z - .2; ball.h = .9; ballOn = true; B = null;
      say(d.id === 'curve' ? 'Space to toss, then C on gold' : d.id === 'kuda' ? 'Press Space to toss, then Space again when the ring turns gold' : d.target! < 3 ? 'LEFT corner: hold ←, press Space to toss' : 'RIGHT corner: hold →, press Space to toss', 5);
      const f = () => { act(A.enzo, 'toss', .3); incoming({ x: A.mate.x + .2, z: A.mate.z + .15 }, 1.0, 1.6, 'serve', 'mate'); };
      act(A.enzo, 'feed', 1e9); toss = f;   // waits for Space: a drill never serves itself
    }
  }
  function drillResult(ok: boolean, msg: string) {
    if (G.mode !== 'drill' || !G.drill) return;
    const d = G.drill; need = null; threat = null; toss = null;
    G.counterReady = false;
    if (d.id === 'rally') {
      G.rallyLeft--;
      if (G.rallyLeft === 0 && d.got + Number(ok) < d.goal) {
        G.rallyUsed = false; d.got = 0; G.meter = 0;
        say('Boost finished. Press R to try again.', 3); sfx('groan');
        drillTick(); hud(); return;
      }
      hud();
    }
    say(msg, 1.6);
    if (ok) { d.got++; sfx('coin'); } else sfx('groan');
    react(ok, 1.2);
    drillTick();
    if (d.got >= d.goal) { G.run = false; emit({ type: 'drillComplete', i: d.i }); }
    else after(1.6, drillNext);
  }
  /** after the page's 1.3 s pause: the next drill's intro, or the end of training */
  function drillDone(i: number) {
    G.run = false; timers = []; need = null; threat = null; call = ''; callT = 0; ticker = null; tickT = 0;
    const skill = drillAt(i).id;
    if (skill === 'curve' || skill === 'counter' || skill === 'rally') {
      G.rallyLeft = 0; G.rallyUsed = false; G.counterReady = false;
      P[`${skill}Drill` as const] = true; save(); hud(); emit({ type: 'skillDone', i }); return;
    }
    if (i === DRILLS.length + 3) { const first = !P.feintDrill; P.feintDrill = true; save(); hud(); emit({ type: 'feintDrillDone', first }); return; }   // and the feint drill
    if (i === DRILLS.length + 2) { const first = !P.dblockDrill; P.dblockDrill = true; save(); hud(); emit({ type: 'dblockDrillDone', first }); return; }   // and the double-block drill
    if (i === DRILLS.length + 1) { const first = !P.diveDrill; P.diveDrill = true; save(); hud(); emit({ type: 'diveDrillDone', first }); return; }   // so does the dive drill
    if (i >= DRILLS.length) { const first = !P.kudaDrill; P.kudaDrill = true; save(); hud(); emit({ type: 'kudaDrillDone', first }); return; }   // the kuda drill stands alone
    if (i + 1 < DRILLS.length) { drillIntro(i + 1); return; }
    const first = !P.drills && !G.skipped; if (!G.skipped) P.drills = true; if (first) { P.coins += 15; } save(); hud();
    emit({ type: 'drillsDone', first, skipped: G.skipped });
  }

  /* ---------- side panel: teammate, kit, settings ---------- */
  function setMate(id: string) { if (!MATES.some((m) => m.id === id) || !mateOpen(id) || benchLocked()) return; if (id === P.bench) P.bench = P.mate === id ? '' : P.mate; P.mate = id; save(); if (!G.run) { G.mateNow = mateSel(); hud(); } }
  /** the bench teammate ('' for none): open, and never the one on court. Locked mid-match once one is picked */
  function setBench(id: string) {
    if (!benchOpen() || benchLocked() || (id && (!MATES.some((m) => m.id === id) || !mateOpen(id) || id === P.mate))) return false;
    P.bench = id; save(); hud(); return true;
  }
  /** a pair that is not owned yet: 'buy' (open and next in line), 'first' (buy the one before it first) or 'locked'
   *  (a side-grade that opens with Mizuno or the end-game kit); null once owned */
  function shoeState(i: number): 'buy' | 'first' | 'locked' | null {
    const s = SHOES[i]; if (!s || shoeOwned(P, i)) return null;
    if (!s.side) return i === P.shoes + 1 ? 'buy' : 'first';
    const open = s.side === 'pro' ? proOpen() : s.side === 'asia' ? asiaWon() : s.side === 'tour' ? tourWon() : s.side === 'olympic' ? olympicWon() : P.shoes >= LADDER - 1;
    return open ? 'buy' : 'locked';
  }
  function shoeClick(i: number) {
    const s = SHOES[i]; if (!s) return false;
    if (!shoeOwned(P, i)) {
      if (shoeState(i) !== 'buy' || P.coins < s.cost) return false;
      P.coins -= s.cost; if (s.side) P.pairs = [...(P.pairs || []), s.look]; else P.shoes = i; sfx('coin');
    }
    P.shoesOn = i; save(); return true;
  }
  function buyUpgrade(id: string) {
    const u = UPGRADES.find((x) => x.id === id); if (!u) return false; const lv = P[u.id];
    if (lv >= u.costs.length || (lv >= u.pro && !proOpen()) || (u.gold != null && lv >= u.gold && !kingsWon()) || (u.plat != null && lv >= u.plat && !asiaWon()) || (u.opens === 'cup' ? !aseanOpen() : !!u.opens && !P.beaten[u.opens]) || P.coins < u.costs[lv]) return false;
    P.coins -= u.costs[lv]; P[u.id] = lv + 1; sfx('coin'); save(); return true;
  }
  /** pro kit and teammate training open once the night league is won */
  const proOpen = () => !!P.beaten.gecko;
  /** the cup (season three) opens once the season-two Geckos are beaten, and Tukae joins with it */
  const cupOpen = () => !!P.beaten.gecko2;
  /** season four, the ASEAN club invitational, opens once the cup final is won */
  const aseanOpen = () => !!P.beaten.heron;
  /** season five, the island tour, opens once the invitational final is won, and Wichien joins with it */
  const islandsOpen = () => !!P.beaten.siamese;
  /** season six, the World Cup at Kallang, opens once the island tour is won, and Batu joins with it */
  const worldOpen = () => !!P.beaten.peacock;
  /** season seven, the King's Cup in Thailand, opens once the World Cup is won, and Haneul joins with it */
  const kingsOpen = () => !!P.beaten.sunbear;
  /** the King's Cup invitation has been shown (once, after the World Cup final or on the first league visit after it) */
  const markKings = () => { P.kingsTold = true; save(); };
  /** the King's Cup won (the Elephants beaten): the gold levels 6 and 7, the match-day bag and the clubhouse open */
  const kingsWon = () => !!P.beaten.elephant;
  /** the SEA Games call-up has been shown (once, after the King's Cup final or on the first league visit after it) */
  const markSea = () => { P.seaTold = true; save(); };
  /** the Asian Games call-up has been shown (once, after the SEA Games final or on the first league visit after it) */
  const markAsia = () => { P.asiaTold = true; save(); };
  /** season ten, the ISTAF World Tour, opens once the Asian Games (Snow Monkeys) are won; platinum levels 8–9 open too */
  const asiaWon = () => !!P.beaten.snowmonkey;
  const markTour = () => { P.tourTold = true; save(); };
  /** season eleven, the Olympic Exhibition, opens once the World Tour (Bison) is won */
  const tourWon = () => !!P.beaten.bison;
  const markOlympic = () => { P.olympicTold = true; save(); };
  /** season twelve, World Legends Homecoming, opens once the Olympic Exhibition (Lions) is won */
  const olympicWon = () => !!P.beaten.lion;
  const markLegends = () => { P.legendsTold = true; save(); };
  const mateOpen = (id: string) => !MATE_OPENS[id] || !!P.beaten[MATE_OPENS[id].club];
  function trainMate(id: string) {
    if (!MATES.some((m) => m.id === id) || !proOpen() || !mateOpen(id)) return false; const lv = P.train[id] || 0;
    if (lv >= trainMax(id) || (lv >= TRAIN_CUP && !aseanOpen()) || (lv >= TRAIN_KINGS && !kingsWon()) || (lv >= TRAIN_ASIA && !asiaWon()) || P.coins < TRAIN_COSTS[lv]) return false;
    P.coins -= TRAIN_COSTS[lv]; P.train[id] = lv + 1; sfx('coin'); save(); return true;
  }
  function setSetting(k: 'assist' | 'sound' | 'voice' | 'replays', v: boolean) { P[k] = v; save(); }
  function reset() { if (G.open || G.dbl || G.night) leave();   // an Open match has no league to go back to
    Object.assign(P, freshSave(), { assist: P.assist, sound: P.sound, voice: P.voice, replays: P.replays }); delete P.raga; delete P.daily; delete P.champDaily; delete P.pairs; delete P.open; delete P.doubles; delete P.nights; save(); hud(); }

  /* ---------- input ---------- */
  function keyDown(code: string, repeat = false) { if (!K[code] && (code === 'ArrowLeft' || code === 'KeyA' || code === 'ArrowRight' || code === 'KeyD')) feintKey(code === 'ArrowLeft' || code === 'KeyA' ? -1 : 1); if (code === 'Space' && !repeat) press(); if (code === 'KeyX' && !repeat) sunback(); if (code === 'KeyT' && !repeat) timeout(); if (code === 'KeyC' && !repeat) curveServe(); if (code === 'KeyR' && !repeat) capRally();
    // B (Bench) or a gamepad shoulder button calls the sub any time; S stays purely ↓ for WASD players
    if ((code === 'KeyB' || code === 'PadSub') && !repeat) sub();
    if (!K[code]) downAt[code] = clock; K[code] = true; }
  function keyUp(code: string) { K[code] = false; }
  function releaseKeys() { for (const k in K) K[k] = false; }

  /** the read-only test hook, minus `overlay` and `replay`, which the page adds */
  function snapshot() {
    return { mode: G.mode, run: G.run, paused: G.paused, over: G.over, clock,
      us: G.us, them: G.them, log: G.log.slice(), meter: G.meter, club: G.club.id, ctrl,
      need: need && { x: need.x, z: need.z, Tc: need.Tc, kind: need.kind, swung: need.swung, showAt: need.showAt, sun: !!need.sun, who: need.who, want: need.want ?? null, kuda: !!need.kuda, early: !!need.early, lob: !!need.lob, kudaAt: need.Tc - KUDA.win, dive: !!need.dive, dove: !!need.dove, diveEarly: !!need.diveEarly, diveAt: need.dive ? diveFrom(need) : null, diveTo: need.dive ? diveTo(need) : null, cmt: need.cmt ? { ...need.cmt } : null, feint: need.feint ?? null, feintEarly: !!need.feintEarly, feintLate: !!need.feintLate, feintTo: need.Tc - FEINT.close }, toss: !!toss, kudaOpen: kudaOpen(), diveOpen: diveOpen(),
      threat: threat && { x: threat.x, Ts: threat.Ts, jumped: !!threat.jumped, fake: threat.fake, switched: threat.switched, done: threat.done, drop: threat.drop, dbl: !!threat.dbl, dblOpen: dblockOpen(), dblAt: threat.Ts - DBLOCK.read },
      me: ctrl && A[ctrl] ? { x: A[ctrl].x, z: A[ctrl].z, h: A[ctrl].h } : null,
      drill: G.drill && { id: G.drill.id, got: G.drill.got, goal: G.drill.goal, target: G.drill.target },
      venue: G.venue, spikes: { ...G.spikes }, sunOpen: sunOpen(), rally: G.rally, crowd: crowd(), dora: A.dora ? poseOf(A.dora) : null,
      look: shoe().look, sprs: { dora: kitSpr('dora'), enzo: kitSpr('enzo') },
      daily: G.daily && { date: G.daily.date, paid: G.daily.paid, club: G.daily.club.id, venue: G.daily.venue, goal: G.daily.goal.stat, got: challengeGot(G.daily.goal.stat) },
      bo3: G.bo3, set: G.set, serve: G.serve, won: { ...G.won }, scores: G.scores.map((x) => [...x]), brk: G.brk && { ...G.brk },
      to: { open: timeoutOpen(), used: G.toUsed, left: G.toLeft }, feintOpen: feintOpen(), commitOpen: commitOpen(),
      curveOpen: curveOpen(), counterOpen: counterOpen(), counterReady: G.counterReady, capRally: { open: rallyOpen(), used: G.rallyUsed, left: G.rallyLeft },
      sub: { open: subOpen(), used: G.subUsed, next: G.subNext, ice: G.iceLeft, bench: inBenchMatch() ? G.benchNow : P.bench, mate: G.mateNow.id, pose: A.mate ? poseOf(A.mate) : null, guess: G.club.p.guess },
      ...(G.dbl ? { dbl: { ...G.dbl, cover: covering && ctrl ? { ...coverSpot(ctrl), k: ctrl } : null, up: theirUp().k, enzo: { x: A.enzo.x, z: A.enzo.z, pose: poseOf(A.enzo) } } } : {}),
      ...(G.night ? { night: { ...G.night, touch, lastName: typeof G.night.last === 'number' ? LANE_NAME[G.night.last] : G.night.last } } : {}) };
  }
  /* ---------- the crowd ---------- */
  let moodAt = -1e9, moodUs = true, moodFor = 0, moodStand = false, clapAt = -1;
  function react(us: boolean, dur: number, stand = false) { moodAt = clock; moodUs = us; moodFor = dur; moodStand = stand; }
  /** who is watching and how they feel. `n` counts from the front of CROWD; `since` is how long ago the mood began,
   *  so the scene can stagger them. After a point: `stand` for our Gunting or sunback, `cheer` for any other point of
   *  ours, `groan` for theirs; during a rally of CLAP_AT touches or more, with the ball in play, `clap`. No dice. */
  function crowd(): { n: number; mood: Mood; since: number } {
    const wk = CLUBS.findIndex((c) => c.id === G.club.id);
    const n = G.mode === 'drill' ? 1 : G.story && wk >= 0 ? Math.min(CROWD.length, 2 + wk) : CROWD.length;
    const since = clock - moodAt;
    if (since < moodFor) return { n, mood: moodStand ? 'stand' : moodUs ? 'cheer' : 'groan', since };
    if (clapAt >= 0 && G.rally >= 12) return { n, mood: 'stand', since: clock - clapAt };
    if (clapAt >= 0) return { n, mood: 'clap', since: clock - clapAt };
    return { n, mood: 'watch', since };
  }
  /** the court's marks for the scene: the landing rings, the red lane and the aim drill's corner */
  function marks() {
    return {
      need: need && G.run && !need.swung && clock >= need.showAt ? { x: need.x, z: need.z, r: reachOf(need.kind), tl: need.Tc - clock, inW: Math.hypot(A[need.who].x - need.x, A[need.who].z - need.z) <= perfR(need.kind), pr: perfR(need.kind) } : null,
      /** the red lane: `now` while Space blocks (gold); `wide` while ↑ is held for the double block (or it is up), which
       *  draws it twice as wide and turns it gold later, at `DBLOCK.read` s; `far` Dora's spot when she is out of reach */
      threat: threat && G.run && !threat.done ? (() => { const t = threat!, wide = dblockOpen() && !t.drop && (!!t.dbl || ((upHeld() || G.drill?.id === 'dblock') && !t.jumped));
        return { x: t.x, wide, now: clock >= t.Ts - (wide ? DBLOCK.read : BLOCK_EARLY) && clock <= t.Ts + blockWin(), ask: t.fake && !t.switched && clock > t.Ts - .9,
          far: A.dora && Math.abs(A.dora.x - t.x) >= (wide ? dblockReach() : blockReach()) && !t.jumped ? { x: A.dora.x, z: A.dora.z } : null }; })() : null,
      /** the kuda/curve's gold ring round the serve ring: `open` while Space (kuda) or C (curve) would call it */
      kuda: need && G.run && need.kind === 'serve' && kudaOpen() && !need.lob && !need.kuda && !need.curve && !need.early ? { x: need.x, z: need.z, r: reachOf('serve'), open: need.Tc - clock <= KUDA.win, curve: curveOpen() } : null,
      counter: G.counterReady && G.run,
      capRally: G.rallyLeft > 0 && G.run,
      /** the dive save's blue ring where their spike lands: `lit` while Space dives, `gone` once it is too late or early */
      dive: need && G.run && need.dive && !need.dove ? { x: need.x, z: need.z, r: reachOf('dig'), lit: clock >= diveFrom(need) && clock <= diveTo(need) && !need.diveEarly, early: !!need.diveEarly } : null,
      /** the feint: their blocker up in the lane he committed to (`x`), and `open` while ← or → would switch the spike */
      feint: need && G.run && need.kind === 'spike' && need.cmt && feintOpen() && need.feint == null ? { x: need.cmt.x, ax: need.cmt.ax, open: clock <= need.Tc - FEINT.close } : null,
      aim: G.mode === 'drill' && G.drill && (G.drill.id === 'aim' || G.drill.id === 'serve') && G.drill.target != null && G.run ? G.drill.target : null,
      /** the controlled player's job, for the YOU tag: what the ball coming to them asks for */
      job: threat && !threat.done && ctrl === 'dora' ? 'block' : need && ctrl === need.who ? (need.kind === 'recv' ? (touch ? 'set' : 'receive') : need.kind) : covering && ctrl ? 'cover' : '',
      /** doubles: the spot to cover after our ball goes over; `in` once the player stands there */
      ...(covering && ctrl && G.run ? { cover: { ...coverSpot(ctrl), r: .75, in: Math.hypot(A[ctrl].x - coverSpot(ctrl).x, A[ctrl].z - coverSpot(ctrl).z) < .75 } } : {}),
    };
  }

  return {
    G, P, A, ball, hist, events, POSES, challengeGot, matchPoint,
    get report() { return report; },
    choosePlan(plan: MatchPlan) {
      if (G.toLeft > 0 && !report.plan && G.mode === 'match') report.plan = plan;
    },
    get clock() { return clock; }, get call() { return call; }, get ticker() { return ticker; }, get shake() { return shake; }, get fx() { return fx; }, get ctrl() { return ctrl; }, get eyeReads() { return eyeReads; },
    set beforeStep(f: (() => void) | null) { beforeStep = f; },
    mateSel, kitSpr, step, advance, viewNow, trailFrom, marks, crowd, snapshot,
    press, sunback, timeout, curveServe, capRally, sub, subOpen, benchOpen, benchMate, benchLocked, setBench, sunOpen, kudaOpen, diveOpen, dblockOpen, timeoutOpen, feintOpen, commitOpen, curveOpen, counterOpen, rallyOpen, keyDown, keyUp, releaseKeys,
    toMenu, startMatch, startOpen, startDoubles, duoOpen, startNight, markNights, nightsOpen: () => nightsOpen(P.beaten), setPaused, leave,
    startDrills, drillsReady, drillStart, drillSkip, drillDone,
    setMate, shoeClick, shoeState, buyUpgrade, trainMate, proOpen, setSetting, reset, cupOpen, aseanOpen, islandsOpen, worldOpen, kingsOpen, markKings, kingsWon, mateOpen, seaOpen: kingsWon, markSea, asiaOpen: benchOpen, markAsia, asiaWon, tourOpen: asiaWon, markTour, tourWon, olympicOpen: tourWon, markOlympic, olympicWon, legendsOpen: olympicWon, markLegends,
    /** what the kit and training add up to, for the tests */
    perfR, reachOf, blockReach, dblockReach, nightEyes, notebook, feintLead, servePerf, setErr, speedOf, learn, late, meterGain, diveUp, netOdds, stuffBy, tr,
    /** award a point directly: the rules tests use it to reach deuce and the cap without playing every rally */
    point,
    /* one ladder over both seasons: season two's first week opens once the Geckos are beaten */
    chapterOpen: (i: number) => i === 0 || !!P.beaten[ALL_CLUBS[i - 1].id],
    storyTitle: () => STORY[G.club.id]?.title ?? G.club.name,
  };
}
