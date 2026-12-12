// Karung Guni (game 136): the rules. Deterministic and DOM-free; randomness comes from a seeded generator, so a seed
// replays a game exactly. Enzo rides a rag-and-bone tricycle cart; Dora buys old things at the corridor gates; every
// item goes on one column-stacked pile on a 5-slot tray. The tilt is the pile's centre of mass off the tray's middle
// times a height factor, plus extra for overhangs. A drop that leaves the needle in the red slides the top item off.
// The ride is a fixed tick schedule of telegraphed bumps, kerbs and corners, and holding a lean key shifts the needle
// at once (no inertia). The page (app/karung-guni/page.tsx) draws and animates around this; tests/karung-guni.mjs and
// tests/karung-guni-bot.mjs drive it directly. Docs: docs/karung-guni.md.

export const SAVE_KEY = 'karung-guni-v1';
export const SAVE_VERSION = 1;
export const TPS = 60;                // ticks per second
export const SLOTS = 5;               // the tray is 5 slots wide
export const MAX_ROWS = 9;            // the tallest pile the cart can hold
export const LEAN = 0.65;             // how far a held lean key shifts the needle on a quiet road
export const SALE_TICKS = 90;         // the scrap-yard sale plays this long (1.5 s) before the result card
export const SLIDE_TICKS = 40;        // how long a slide-off or fall is shown
export const GRACE = 50;              // after a fall in the ride, no second fall for this long
export const STAGES = 6;

// ------------------------------------------------------------------------------------------------- rng
/** mulberry32: a small seeded generator; the state is a plain number so the game can be copied and saved */
export function rnd(g: { rng: number }): number {
  let t = (g.rng = (g.rng + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// ------------------------------------------------------------------------------------------------- items
export interface ItemDef {
  id: string; name: string;
  w: number; h: number;      // slots wide (1-3), rows tall (1-2)
  wt: number;                // weight 1-5
  ask: number; sell: number; // asking price at the gate, what the scrap yard pays
  fragile?: boolean;         // breaks if it falls
  paper?: boolean;           // soaks up rain (+1 weight in stage 4's shower)
  color: string;             // placeholder colour for the prototype
}
export const ITEMS: Record<string, ItemDef> = {
  papers:  { id: 'papers',  name: 'Newspapers',    w: 2, h: 1, wt: 3, ask: 6,  sell: 9,  paper: true, color: '#d9d2bd' },
  tv:      { id: 'tv',      name: 'Old TV',        w: 2, h: 2, wt: 5, ask: 20, sell: 27, color: '#7a5434' },
  chair:   { id: 'chair',   name: 'Rattan chair',  w: 2, h: 2, wt: 2, ask: 12, sell: 16, color: '#c98f3f' },
  cooker:  { id: 'cooker',  name: 'Rice cooker',   w: 1, h: 1, wt: 2, ask: 8,  sell: 11, color: '#f1e6d6' },
  fan:     { id: 'fan',     name: 'Standing fan',  w: 1, h: 2, wt: 2, ask: 10, sell: 13, color: '#6fa3b8' },
  tins:    { id: 'tins',    name: 'Biscuit tins',  w: 1, h: 1, wt: 1, ask: 4,  sell: 6,  color: '#c8453b' },
  radio:   { id: 'radio',   name: 'Radio',         w: 1, h: 1, wt: 2, ask: 14, sell: 19, color: '#8b5a2b' },
  keyboard:{ id: 'keyboard',name: 'Keyboard',      w: 3, h: 1, wt: 1, ask: 6,  sell: 9,  color: '#e8e2cf' },
  comics:  { id: 'comics',  name: 'Box of comics', w: 2, h: 1, wt: 3, ask: 8,  sell: 12, paper: true, color: '#b98b52' },
  sewing:  { id: 'sewing',  name: 'Sewing machine',w: 2, h: 1, wt: 4, ask: 18, sell: 24, color: '#3d3d46' },
  jars:    { id: 'jars',    name: 'Glass jars',    w: 1, h: 1, wt: 1, ask: 6,  sell: 10, fragile: true, color: '#9fd8d0' },
  cardboard:{id: 'cardboard',name: 'Flat cardboard',w: 3, h: 1, wt: 2, ask: 3, sell: 5,  paper: true, color: '#c4a172' },
  birdcage:{ id: 'birdcage',name: 'Birdcage',      w: 1, h: 2, wt: 1, ask: 24, sell: 40, fragile: true, color: '#d8b14a' },
};

// ------------------------------------------------------------------------------------------------- neighbours
export type Mood = 0 | 1 | 2;   // 0 grumpy, 1 okay, 2 cheerful
export const MOOD_NAME = ['grumpy', 'okay', 'cheerful'] as const;
export const NEIGHBOURS = {
  siew:   { name: 'Auntie Siew', kind: 'water monitor lizard' },
  ahhock: { name: 'Uncle Ah Hock', kind: 'macaque' },
  rosnah: { name: 'Mdm Rosnah', kind: 'pangolin' },
  pillai: { name: 'Mr Pillai', kind: 'otter' },
  twins:  { name: 'the Kopi Twins', kind: 'mynas' },
} as const;
export type Who = keyof typeof NEIGHBOURS;
export interface HouseDef { who: Who; item: string; mood: Mood; unit: string }
export type OfferKind = 'cheeky' | 'fair' | 'full';
export const OFFER_PCT: Record<OfferKind, number> = { cheeky: 0.4, fair: 0.7, full: 1 };
export const offerPrice = (ask: number, k: OfferKind) => Math.max(1, Math.round(ask * OFFER_PCT[k]));

// ------------------------------------------------------------------------------------------------- stages
export interface RideDef { after: number; len: number; rain?: boolean; short?: boolean }   // ride after house index `after`
export interface StageDef {
  n: number; title: string; newThing: string; intro: string;
  queue?: string[];          // stage 1: items waiting on the void deck
  houses: HouseDef[];
  rides: RideDef[];
  wallet: number; target: number;
  forecast?: string;
}
export const STAGE_DEFS: StageDef[] = [
  { n: 1, title: 'Stack it', newThing: 'Stacking',
    intro: 'The scrap-yard uncle\'s lorry is late. Six things wait on the void deck. Move each one over the cart and drop it. Keep the needle above the pile out of the red, or the top item slides off.',
    queue: ['papers', 'tv', 'chair', 'cooker', 'fan', 'tins'], houses: [], rides: [], wallet: 0, target: 0 },
  { n: 2, title: 'Haggle', newThing: 'Haggling at the gate',
    intro: 'Four neighbours call down. Dora goes up to each gate and offers Cheeky, Fair or Full price. Watch their face: a cheeky offer to a grumpy face gets a frown, and two frowns shut the gate. Fair is always accepted. The scrap-yard uncle buys the pile at the end: profit = what the yard pays − what you paid, so a thin wallet now is fine.',
    houses: [
      { who: 'siew', item: 'radio', mood: 2, unit: '#03-11' },
      { who: 'ahhock', item: 'keyboard', mood: 1, unit: '#05-07' },
      { who: 'rosnah', item: 'comics', mood: 0, unit: '#02-14' },
      { who: 'pillai', item: 'tv', mood: 2, unit: '#07-02' },
    ], rides: [], wallet: 50, target: 36 },
  { n: 3, title: 'The ride', newThing: 'Riding to the scrap yard',
    intro: 'Now Enzo rides the pile to the scrap yard. Signs warn you about bumps, kerbs and corners, with an arrow above the pile. Hold the opposite arrow key (or A / D) to lean against the push. Let go to sit straight.',
    houses: [
      { who: 'twins', item: 'papers', mood: 2, unit: '#04-09' },
      { who: 'pillai', item: 'sewing', mood: 1, unit: '#06-03' },
      { who: 'siew', item: 'cooker', mood: 2, unit: '#03-11' },
      { who: 'rosnah', item: 'chair', mood: 0, unit: '#02-14' },
    ], rides: [{ after: 3, len: 2400 }], wallet: 60, target: 20 },
  { n: 4, title: 'Rain clouds', newThing: 'A rain shower on the ride',
    intro: 'Rain is coming. During the ride a shower soaks anything made of paper (newspapers, comics and cardboard), so the pile shifts toward them. Keep paper near the middle.',
    forecast: 'Forecast: a shower during the ride. Paper gets 1 heavier when wet.',
    houses: [
      { who: 'ahhock', item: 'comics', mood: 1, unit: '#05-07' },
      { who: 'twins', item: 'papers', mood: 2, unit: '#04-09' },
      { who: 'pillai', item: 'radio', mood: 0, unit: '#07-02' },
      { who: 'siew', item: 'cardboard', mood: 2, unit: '#03-11' },
    ], rides: [{ after: 3, len: 2400, rain: true }], wallet: 60, target: 20 },
  { n: 5, title: 'The birdcage', newThing: 'A fragile birdcage on top',
    intro: 'Mr Pillai is selling a fine old birdcage. It is worth a lot, but it is glass-and-wire fragile, and it comes last, so it rides on top: if anything falls, it falls first and breaks.',
    houses: [
      { who: 'rosnah', item: 'tv', mood: 1, unit: '#02-14' },
      { who: 'siew', item: 'jars', mood: 2, unit: '#03-11' },
      { who: 'ahhock', item: 'fan', mood: 0, unit: '#05-07' },
      { who: 'pillai', item: 'birdcage', mood: 1, unit: '#07-02' },
    ], rides: [{ after: 3, len: 2400 }], wallet: 70, target: 30 },
  { n: 6, title: 'Two blocks', newThing: 'Two buying stops',
    intro: 'Two blocks today. Buy at Block 41, ride a short way to Block 43, buy more on top of what you have, then take the long ride to the scrap yard.',
    houses: [
      { who: 'twins', item: 'papers', mood: 2, unit: 'Blk 41 #04-09' },
      { who: 'ahhock', item: 'sewing', mood: 1, unit: 'Blk 41 #05-07' },
      { who: 'siew', item: 'chair', mood: 2, unit: 'Blk 43 #08-21' },
      { who: 'rosnah', item: 'radio', mood: 0, unit: 'Blk 43 #09-04' },
      { who: 'pillai', item: 'jars', mood: 1, unit: 'Blk 43 #06-15' },
    ], rides: [{ after: 1, len: 900, short: true }, { after: 4, len: 2100 }], wallet: 80, target: 28 },
];
export const stageDef = (n: number): StageDef => { const d = STAGE_DEFS[n - 1]; if (!d) throw new Error('no stage ' + n); return d; };

// ------------------------------------------------------------------------------------------------- state
export interface Placed { uid: number; id: string; x: number; y: number; paid: number }
export interface Hand { id: string; x: number; paid: number }
export type RideKind = 'bump' | 'kerb' | 'corner';
export interface RideEv { kind: RideKind; at: number; dur: number; dir: -1 | 1; str: number }
/** what Enzo did about one push, for the fall card: leaned against it (and when he last did), leaned with it */
export interface LeanLog { against: boolean; lastAgainst: number; wrong: boolean }
export interface Ride { n: number; len: number; t: number; evs: RideEv[]; lean: number; push: number; grace: number; rain: boolean; rainAt: number; wet: boolean; short: boolean; leans: LeanLog[] }   // leans[i]: what Enzo did about evs[i]
export interface House { who: Who; item: string; mood: Mood; startMood: Mood; floor: number; frowns: number; offers: OfferKind[]; counter: number | null; unit: string }
export type Phase = 'stack' | 'gate' | 'ready' | 'ride' | 'done';
export type CardKind = 'intro' | 'slide' | 'gate' | 'ride' | 'fall' | 'result';
export interface Card { kind: CardKind; title: string; text: string }
export type EvKind = 'drop' | 'slide' | 'break' | 'bought' | 'frown' | 'gateShut' | 'noThanks' | 'fall' | 'rain' | 'rideStart' | 'arrive' | 'result' | 'tooTall' | 'notTop' | 'broke' | 'move' | 'overhang';
export interface Ev { tick: number; kind: EvKind; text: string }
export interface Lost { id: string; how: 'broke' | 'left' }
export interface Sliding { p: Placed; dir: -1 | 1; t0: number; how: 'slide' | 'fall' | 'break'; back: boolean }
/** one star rule on the result card: met or not, and in plain words why */
export interface Goal { label: string; met: boolean; why: string }
/** why an item fell off in the ride */
export type FallWhy = 'notLeaning' | 'wrongWay' | 'letGo' | 'lopsided';
export const FALL_WHY: Record<FallWhy, string> = {
  notLeaning: "You weren't leaning",
  wrongWay: 'Leaned the wrong way',
  letGo: 'Let go too early',
  lopsided: 'The pile was too lopsided even with the lean',
};
export interface Result {
  stage: number; cleared: boolean; stars: number; goals: Goal[];
  arrived: string[]; lost: Lost[]; slips: number;
  bought: number; sold: number; profit: number; target: number; reason: string;
}
export interface Game {
  stage: number; seed: number; rng: number; assist: boolean; tick: number;
  phase: Phase; pile: Placed[]; hand: Hand | null; queue: string[]; uid: number;
  houses: House[]; hi: number; wallet: number; spent: number; boughtIds: string[];
  ride: Ride | null; rideIdx: number;
  lost: Lost[]; slips: number; placedCount: number;
  card: Card | null; cards: Card[]; log: Ev[]; sliding: Sliding | null; result: Result | null;
  sale: number;              // ticks of the scrap-yard sale still to play before the result card shows
  lastFall: { id: string; why: FallWhy; text: string } | null;
  fallCard: Card | null;     // a fall's card, shown once the item has tumbled onto the road
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** an item's name inside a sentence: lower case, but the TV stays a TV */
export const lc = (name: string) => name.toLowerCase().replace(/\btv\b/, 'TV');
/** a neighbour's name at the start of a line ("the Kopi Twins" → "The Kopi Twins") */
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function newGame(stage: number, opts: { seed?: number; assist?: boolean } = {}): Game {
  const d = stageDef(stage), seed = (opts.seed ?? 1) >>> 0;
  const g: Game = {
    stage, seed, rng: seed ^ (stage * 0x9e3779b9), assist: opts.assist !== false, tick: 0,
    phase: d.queue ? 'stack' : 'gate', pile: [], hand: null, queue: [...(d.queue ?? [])], uid: 0,
    houses: [], hi: 0, wallet: d.wallet, spent: 0, boughtIds: [],
    ride: null, rideIdx: 0, lost: [], slips: 0, placedCount: 0,
    card: { kind: 'intro', title: `Stage ${stage}: ${d.title}`, text: d.intro + (d.forecast ? ' ' + d.forecast : '') }, cards: [], log: [], sliding: null, result: null,
    sale: 0, lastFall: null, fallCard: null,
  };
  // each neighbour's hidden lowest price. The face is a reliable tell: a cheerful face always takes a Cheeky offer,
  // an okay or grumpy one never does, and Fair is always enough
  g.houses = d.houses.map((h) => {
    const lo = h.mood === 2 ? 0.30 : h.mood === 1 ? 0.45 : 0.58, hi = h.mood === 2 ? 0.40 : h.mood === 1 ? 0.62 : 0.70;
    const ask = ITEMS[h.item].ask, cap = h.mood === 2 ? offerPrice(ask, 'cheeky') : offerPrice(ask, 'fair');
    const floor = Math.max(1, Math.min(cap, offerPrice(ask, 'fair'), Math.ceil(ask * (lo + rnd(g) * (hi - lo)))));
    return { who: h.who, item: h.item, mood: h.mood, startMood: h.mood, floor, frowns: 0, offers: [], counter: null, unit: h.unit };
  });
  if (g.phase === 'stack') nextFromQueue(g);
  return g;
}

/** show a card, or queue it behind the one already up, so no card is ever lost (a gate shut at the last gate, then the ride) */
export function showCard(g: Game, c: Card) { if (g.card) g.cards.push(c); else g.card = c; }
const say = (g: Game, kind: EvKind, text: string) => { g.log.push({ tick: g.tick, kind, text }); if (g.log.length > 60) g.log.shift(); };
export const lastEv = (g: Game): Ev | null => g.log[g.log.length - 1] ?? null;

// ------------------------------------------------------------------------------------------------- the pile
const covers = (p: { x: number; w: number }, s: number) => s >= p.x && s < p.x + p.w;
const defOf = (p: { id: string }) => ITEMS[p.id];
/** the top of the pile above slot s */
export function heightAt(pile: Placed[], s: number): number {
  let h = 0; for (const p of pile) { const d = defOf(p); if (covers({ x: p.x, w: d.w }, s)) h = Math.max(h, p.y + d.h); } return h;
}
export const heights = (pile: Placed[]) => Array.from({ length: SLOTS }, (_, s) => heightAt(pile, s));
export const rows = (pile: Placed[]) => Math.max(0, ...heights(pile));
/** where an item of width w at x would land: on the highest thing under it */
export const landY = (pile: Placed[], x: number, w: number) => Math.max(0, ...Array.from({ length: w }, (_, i) => heightAt(pile, x + i)));
/** an item whose left or right edge rests on nothing hangs over: -1 left, +1 right, 0 none (both sides cancel) */
export function overhang(pile: Placed[], p: Placed): -1 | 0 | 1 {
  const d = defOf(p); if (p.y === 0 || d.w === 1) return 0;
  const held = (s: number) => pile.some((q) => q !== p && q.y + defOf(q).h === p.y && covers({ x: q.x, w: defOf(q).w }, s));
  const l = !held(p.x), r = !held(p.x + d.w - 1);
  return l && !r ? -1 : r && !l ? 1 : 0;
}
/** weight of an item now (stage 4: wet paper is 1 heavier) */
export const weightOf = (g: Pick<Game, 'ride'>, p: { id: string }) => defOf(p).wt + (g.ride?.wet && defOf(p).paper ? 1 : 0);
export const OVERHANG_EXTRA = 0.9;
/** the height factor: hf = HF0 + HF1 × rows; the tilt = centre offset × hf × TILT_K + overhang extra */
export const HF0 = 0.6, HF1 = 0.15, TILT_K = 1.25;
/** the tilt of a pile: centre-of-mass offset from the tray's middle (-1..1) times a height factor, plus overhang extra */
export function tiltOf(pile: Placed[], wet = false): { tilt: number; com: number; hf: number; over: number[] } {
  if (!pile.length) return { tilt: 0, com: SLOTS / 2, hf: 1, over: [] };
  let m = 0, mx = 0, ex = 0; const over: number[] = [];
  for (const p of pile) {
    const d = defOf(p), wt = d.wt + (wet && d.paper ? 1 : 0);
    m += wt; mx += wt * (p.x + d.w / 2);
    const o = overhang(pile, p); if (o) { ex += o * wt; over.push(o); }
  }
  const com = mx / m, off = (com - SLOTS / 2) / (SLOTS / 2), hf = HF0 + HF1 * rows(pile);
  return { tilt: off * hf * TILT_K + (ex / m) * OVERHANG_EXTRA, com, hf, over };
}
/** the red line: the needle reaching this (either way) tips the top item off. Assist widens it. */
export const redAt = (g: Pick<Game, 'assist'>) => g.assist ? 1.0 : 0.8;
export const amberAt = (g: Pick<Game, 'assist'>) => redAt(g) * 0.5;
export type Zone = 'green' | 'amber' | 'red';
export const zoneOf = (g: Pick<Game, 'assist'>, v: number): Zone => Math.abs(v) >= redAt(g) ? 'red' : Math.abs(v) >= amberAt(g) ? 'amber' : 'green';
/** the pile's own tilt, without the ride */
export const baseTilt = (g: Game) => tiltOf(g.pile, !!g.ride?.wet).tilt;
/** whether rain is still to come on this stage's rides (stage 4, before the shower) */
const rainAhead = (g: Game) => !g.ride?.wet && stageDef(g.stage).rides.some((r) => r.rain);
/** the tilt a standing pile is judged by: on a stage with rain still to come it is the worse of the pile now and the
 *  pile with its paper soaked (the forecast), so a pile that stood without sliding still stands after the shower */
export function standTilt(g: Game, pile: Placed[] = g.pile): number {
  const dry = tiltOf(pile, !!g.ride?.wet).tilt;
  if (!rainAhead(g)) return dry;
  const wet = tiltOf(pile, true).tilt;
  return Math.abs(wet) > Math.abs(dry) ? wet : dry;
}
/** the needle the player sees: the pile's tilt, plus a bump's push and Enzo's lean in the ride */
export function needle(g: Game): number {
  if (!g.ride || g.phase !== 'ride') return standTilt(g);
  return leanNeedle(baseTilt(g), g.ride.push, g.ride.lean, redAt(g));
}
/** a lean shifts the needle directly. Leaning against a push soaks up all of it (at least LEAN on a quiet road), so
 *  holding the lean the sign asks for keeps the needle where the pile alone would put it: a pile that stood still
 *  without sliding rides through every push. Enzo's own lean never carries the needle into the red by itself either:
 *  leaning the "wrong" way on a lopsided pile stops just short of the red line. */
export function leanNeedle(base: number, push: number, lean: number, red: number): number {
  const raw = base + push;
  const against = lean !== 0 && push !== 0 && Math.sign(lean) !== Math.sign(push);
  const v = raw + lean * (against ? Math.max(LEAN, Math.abs(push)) : LEAN);
  if (Math.abs(v) > Math.abs(raw) && Math.abs(v) >= red) return Math.sign(v) * Math.max(Math.abs(raw), red - 0.02);
  return v;
}
/** what the needle would read with the hanging item dropped where it is (assist shows this as a ghost) */
export function preview(g: Game): number | null {
  if (!g.hand) return null; const d = ITEMS[g.hand.id];
  const y = landY(g.pile, g.hand.x, d.w);
  return standTilt(g, [...g.pile, { uid: -1, id: g.hand.id, x: g.hand.x, y, paid: 0 }]);
}
/** the top item: the highest one with nothing on it (ties: the one placed last) */
export function topItem(pile: Placed[]): Placed | null {
  let best: Placed | null = null;
  for (const p of pile) {
    const d = defOf(p), top = p.y + d.h;
    const covered = pile.some((q) => q !== p && q.y === top && Array.from({ length: defOf(q).w }, (_, i) => q.x + i).some((s) => covers({ x: p.x, w: d.w }, s)));
    if (covered) continue;
    if (!best || top > best.y + defOf(best).h || (top === best.y + defOf(best).h && p.uid > best.uid)) best = p;
  }
  return best;
}

// ------------------------------------------------------------------------------------------------- stacking
/** a new item always starts centred over the cart (the dice still roll, so a seed's ride schedule stays the same) */
function spawnX(g: Game, w: number) { rnd(g); return Math.floor((SLOTS - w) / 2); }
function nextFromQueue(g: Game) {
  const id = g.queue.shift(); if (!id) { g.hand = null; return; }
  g.hand = { id, x: spawnX(g, ITEMS[id].w), paid: 0 };
}
export function canAct(g: Game) { return !g.card && !g.result; }
/** move the hanging item one slot (or to a slot with setX); returns whether it moved */
export function move(g: Game, dx: number): boolean { return g.hand ? setX(g, g.hand.x + dx) : false; }
export function setX(g: Game, x: number): boolean {
  if (!canAct(g) || g.phase !== 'stack' || !g.hand) return false;
  const nx = clamp(Math.round(x), 0, SLOTS - ITEMS[g.hand.id].w);
  if (nx === g.hand.x) return false;
  g.hand.x = nx; return true;
}
export type DropOutcome = 'placed' | 'slid' | 'broke' | 'tooTall' | 'notTop' | null;
/** stage 5's birdcage must ride on the very top of the pile */
export const mustTop = (id: string) => id === 'birdcage';
/** whether the hanging item may be dropped at x (under the row limit; the birdcage only on the highest point) */
export function canDropAt(g: Game, x: number): boolean {
  if (!g.hand) return false; const d = ITEMS[g.hand.id], y = landY(g.pile, x, d.w);
  return y + d.h <= MAX_ROWS && (!mustTop(d.id) || y >= rows(g.pile));
}
export function drop(g: Game): DropOutcome {
  if (!canAct(g) || g.phase !== 'stack' || !g.hand) return null;
  const h = g.hand, d = ITEMS[h.id], y = landY(g.pile, h.x, d.w);
  if (y + d.h > MAX_ROWS) { say(g, 'tooTall', `Too tall there: the ${lc(d.name)} won't fit under the ${MAX_ROWS}-row limit. Try a lower spot.`); return 'tooTall'; }
  if (mustTop(d.id) && y < rows(g.pile)) { say(g, 'notTop', `The ${lc(d.name)} must go on the very top: move it over the highest part of the pile.`); return 'notTop'; }
  const p: Placed = { uid: ++g.uid, id: h.id, x: h.x, y, paid: h.paid };
  g.pile.push(p); g.hand = null;
  const t = standTilt(g), soaked = zoneOf(g, baseTilt(g)) !== 'red';
  if (zoneOf(g, t) === 'red') {
    // the needle is in the red while standing still: the item just dropped (always the top) slides off at once
    g.pile.pop(); g.slips++;
    const dir = (t < 0 ? -1 : 1) as -1 | 1, side = dir < 0 ? 'left' : 'right';
    if (d.fragile) {
      g.lost.push({ id: h.id, how: 'broke' });
      g.sliding = { p, dir, t0: g.tick, how: 'break', back: false };
      say(g, 'break', `The ${lc(d.name)} slid off and broke.`);
      showCard(g, { kind: 'slide', title: `The ${lc(d.name)} broke!`, text: `The pile leaned too far ${side} (the needle hit the red${soaked ? ' with the paper soaked by the forecast rain' : ''}), so it slid off the ${side} side. It was fragile, so it's gone. Drop heavy things near the middle.` });
      afterPlaced(g);
      return 'broke';
    }
    g.sliding = { p, dir, t0: g.tick, how: 'slide', back: true };
    const back = g.stage === 1 ? 'It goes back in the line on the void deck.' : 'Dora picks it up: try another spot.';
    say(g, 'slide', `The ${lc(d.name)} slid off the ${side} side.`);
    showCard(g, { kind: 'slide', title: `The ${lc(d.name)} slid off`, text: soaked
      ? `Dropped there, the pile would lean too far ${side} once the forecast rain soaks the paper (wet paper is 1 heavier), and the needle went into the red. ${back} Tip: keep paper near the middle.`
      : `Dropped there, the pile leaned too far ${side} and the needle went into the red. ${back} Tip: put it on the other side of the middle.` });
    if (g.stage === 1) { g.queue.push(h.id); nextFromQueue(g); }
    else g.hand = { id: h.id, x: spawnX(g, d.w), paid: h.paid };
    return 'slid';
  }
  g.placedCount++;
  say(g, 'drop', `${d.name} on the cart.`);
  const o = overhang(g.pile, p);
  if (o) say(g, 'overhang', `Overhang: the ${lc(d.name)} hangs off on the ${o < 0 ? 'left' : 'right'}, so that side will push the pile.`);
  afterPlaced(g);
  return 'placed';
}
/** after an item is on (or broke): the next item, the next gate, a ride, or the end */
function afterPlaced(g: Game) {
  if (g.stage === 1) {
    if (!g.hand) nextFromQueue(g);
    if (!g.hand && !g.queue.length) finish(g, '');
    return;
  }
  nextHouse(g);
}

// ------------------------------------------------------------------------------------------------- haggling
export const house = (g: Game): House | null => g.phase === 'gate' ? g.houses[g.hi] ?? null : null;
export interface OfferResult { kind: 'accept' | 'frown' | 'shut' | 'broke'; price: number; line: string }
export function canAfford(g: Game, k: OfferKind) { const h = g.houses[g.hi]; return !!h && offerPrice(ITEMS[h.item].ask, k) <= g.wallet; }
export function offer(g: Game, k: OfferKind): OfferResult | null {
  const h = house(g); if (!canAct(g) || !h) return null;
  const d = ITEMS[h.item], price = offerPrice(d.ask, k), name = NEIGHBOURS[h.who].name;
  if (price > g.wallet) return { kind: 'broke', price, line: `Dora only has $${g.wallet}.` };
  h.offers.push(k);
  if (price >= h.floor) {
    g.wallet -= price; g.spent += price; g.boughtIds.push(h.item);
    g.phase = 'stack'; g.hand = { id: h.item, x: spawnX(g, d.w), paid: price };
    const line = `${cap(name)} took $${price} for the ${lc(d.name)}.`;
    say(g, 'bought', line);
    return { kind: 'accept', price, line };
  }
  h.frowns++; h.mood = Math.max(0, h.mood - 1) as Mood;
  h.counter = Math.max(h.floor, offerPrice(d.ask, 'fair'));
  if (h.frowns >= 2) {
    const why = h.offers.slice(-2).every((o) => o === 'cheeky') ? 'two cheeky offers in a row' : 'two offers that were too low';
    const line = `${cap(name)} shut the gate: ${why}.`;
    say(g, 'gateShut', line);
    showCard(g, { kind: 'gate', title: 'The gate shut', text: `${line} No ${lc(d.name)} today. A grumpy face means a cheeky offer won't work: offer Fair instead.` });
    nextHouse(g);
    return { kind: 'shut', price, line };
  }
  const line = `${cap(name)} ${h.who === 'twins' ? 'frown' : 'frowns'}: "$${price}? Aiyah, no lah. $${h.counter} can."`;
  say(g, 'frown', line);
  return { kind: 'frown', price, line };
}
export function noThanks(g: Game): boolean {
  const h = house(g); if (!canAct(g) || !h) return false;
  say(g, 'noThanks', `Dora said no thanks to ${NEIGHBOURS[h.who].name}.`);
  nextHouse(g); return true;
}
function nextHouse(g: Game) {
  const d = stageDef(g.stage), done = g.hi;
  g.hi++;
  const ride = d.rides.find((r) => r.after === done);
  if (ride) { startReady(g, ride); return; }
  if (g.hi < g.houses.length) { g.phase = 'gate'; return; }
  finish(g, '');
}

// ------------------------------------------------------------------------------------------------- the ride
export const WARN = { assist: 150, normal: 110 };
export const warnTicks = (g: Pick<Game, 'assist'>) => g.assist ? WARN.assist : WARN.normal;
export const KINDS: Record<RideKind, { name: string; dur: number; lo: number; hi: number; ramp: number }> = {
  bump:   { name: 'Speed bump', dur: 56,  lo: 0.75, hi: 0.9,  ramp: 24 },
  kerb:   { name: 'Kerb',       dur: 48,  lo: 0.95, hi: 1.1,  ramp: 24 },
  corner: { name: 'Corner',     dur: 130, lo: 0.6,  hi: 0.75, ramp: 30 },
};
/** the fixed schedule of one ride: telegraphed events with quiet gaps, never two warnings at once */
export function schedule(g: { rng: number }, len: number): RideEv[] {
  const evs: RideEv[] = [];
  let t = WARN.assist + 60 + Math.floor(rnd(g) * 60);
  while (true) {
    const r = rnd(g), kind: RideKind = r < 0.45 ? 'bump' : r < 0.75 ? 'kerb' : 'corner', k = KINDS[kind];
    if (t + k.dur > len - 60) break;
    const dir = (rnd(g) < 0.5 ? -1 : 1) as -1 | 1, str = +(k.lo + rnd(g) * (k.hi - k.lo)).toFixed(3);
    evs.push({ kind, at: t, dur: k.dur, dir, str });
    t += k.dur + WARN.assist + 20 + Math.floor(rnd(g) * 100);
  }
  return evs;
}
/** 0..1: how hard an event is pushing at ride tick t (a smooth ramp up, a hold, a ramp down) */
export function envelope(e: RideEv, t: number): number {
  const u = t - e.at; if (u < 0 || u >= e.dur) return 0;
  const ramp = KINDS[e.kind].ramp, s = (x: number) => x * x * (3 - 2 * x);
  if (u < ramp) return s(u / ramp);
  if (u > e.dur - ramp) return s((e.dur - u) / ramp);
  return 1;
}
/** taller piles get pushed further */
export const pushScale = (pile: Placed[]) => Math.min(1.3, 0.8 + 0.06 * rows(pile));
export function pushAt(g: Game, t: number): number {
  const r = g.ride; if (!r) return 0;
  let p = 0; for (const e of r.evs) p += e.dir * e.str * envelope(e, t);
  return p * pushScale(g.pile);
}
/** the event being warned about or happening now (what the sign and the arrow above the pile show) */
export function telegraph(g: Game): { e: RideEv; inT: number; active: boolean; level: number } | null {
  const r = g.ride; if (!r || g.phase !== 'ride') return null;
  for (const e of r.evs) {
    if (r.t >= e.at + e.dur) continue;
    const inT = e.at - r.t;
    if (inT > warnTicks(g)) return null;
    return { e, inT: Math.max(0, inT), active: inT <= 0, level: e.str < 0.8 ? 1 : e.str < 1 ? 2 : 3 };
  }
  return null;
}
function startReady(g: Game, rd: RideDef) {
  const n = g.rideIdx;
  const evs = schedule(g, rd.len);
  g.ride = { n, len: rd.len, t: 0, evs, lean: 0, push: 0, grace: 0, rain: !!rd.rain, rainAt: Math.floor(rd.len * 0.3), wet: false, short: !!rd.short, leans: evs.map(() => ({ against: false, lastAgainst: -1, wrong: false })) };
  g.phase = 'ready'; g.hand = null;
  const first = stageDef(g.stage).rides.indexOf(rd) === 0 && g.stage === 3;
  showCard(g, {
    kind: 'ride', title: rd.short ? 'A short ride to Block 43' : 'Ride to the scrap yard',
    text: (first ? 'New: the ride. ' : '') + 'A sign and an arrow above the pile warn of each bump, kerb and corner ' + (g.assist ? 'about 2½ seconds' : 'just under 2 seconds') + ' ahead. When the line says NOW (or a moment before), hold the key it names: ← or → (A or D), against the arrow. Keep holding until the push has passed, then let go and Enzo sits straight again.' + (rd.rain ? ' Rain is forecast: wet paper gets 1 heavier.' : ''),
  });
}
/** dismiss the card on top; a ride card starts the ride */
export function dismiss(g: Game): boolean {
  if (!g.card || g.card.kind === 'result') return false;
  const k = g.card.kind; g.card = g.cards.shift() ?? null;
  if (k === 'ride' && g.phase === 'ready' && g.ride && !g.card) { g.phase = 'ride'; say(g, 'rideStart', 'Off to the ' + (g.ride.short ? 'next block.' : 'scrap yard.')); }
  return true;
}
/** one tick. lean is -1 (left held), 0 or +1 (right held): it shifts the needle at once and stops at once. */
export function step(g: Game, lean = 0): void {
  g.tick++;
  if (g.sliding && g.tick - g.sliding.t0 > SLIDE_TICKS) g.sliding = null;
  if (g.result && g.sale > 0 && --g.sale === 0) showResultCard(g);
  if (g.fallCard && !g.sliding) { showCard(g, g.fallCard); g.fallCard = null; }
  const r = g.ride;
  if (!r || g.phase !== 'ride' || g.card) return;
  r.t++;
  r.lean = clamp(Math.round(lean), -1, 1);
  if (r.rain && !r.wet && r.t >= r.rainAt) { r.wet = true; say(g, 'rain', 'Rain! The paper soaks it up: newspapers, comics and cardboard are 1 heavier.'); }
  r.push = pushAt(g, r.t);
  // what Enzo is doing about the push being warned of or happening now (for the fall card's reason)
  const i = r.evs.findIndex((e) => r.t < e.at + e.dur && r.t >= e.at - warnTicks(g));
  if (i >= 0 && r.lean) {
    const L = r.leans[i];
    if (r.lean === -r.evs[i].dir) { L.against = true; L.lastAgainst = r.t; }
    else if (r.t >= r.evs[i].at) L.wrong = true;
  }
  if (r.grace > 0) r.grace--;
  else if (g.pile.length && zoneOf(g, needle(g)) === 'red') fall(g, needle(g) < 0 ? -1 : 1);
  if (r.t >= r.len && !g.card && !g.fallCard) arrive(g);
}
/** why the needle reached the red just now, in plain words */
export function fallWhy(g: Game): FallWhy {
  const r = g.ride!;
  const i = r.evs.findIndex((e) => r.t >= e.at && r.t < e.at + e.dur);
  if (i < 0) return 'lopsided';
  const e = r.evs[i], L = r.leans[i];
  if (r.lean === -e.dir) return 'lopsided';
  if (r.lean === e.dir) return 'wrongWay';
  if (L.against) return 'letGo';
  return L.wrong ? 'wrongWay' : 'notLeaning';
}
function fall(g: Game, dir: -1 | 1) {
  const p = topItem(g.pile); if (!p) return;
  const d = defOf(p), r = g.ride!;
  const why = fallWhy(g), tg = r.evs.find((e) => r.t >= e.at && r.t < e.at + e.dur);
  const push = tg ? `${KINDS[tg.kind].name.toLowerCase()} pushed ${tg.dir < 0 ? 'left' : 'right'}` : '';
  const hold = tg ? (tg.dir < 0 ? '→' : '←') : '';
  const overs = tiltOf(g.pile, r.wet).over.length;
  g.pile = g.pile.filter((q) => q !== p);
  const how = d.fragile ? 'broke' : 'left';
  g.lost.push({ id: p.id, how });
  g.sliding = { p, dir, t0: g.tick, how: d.fragile ? 'break' : 'fall', back: false };
  r.grace = GRACE;
  say(g, 'fall', d.fragile ? `Crash! The ${lc(d.name)} fell off and broke.` : `The ${lc(d.name)} fell off onto the road.`);
  const detail =
    why === 'notLeaning' ? `The ${push} and Enzo sat straight. Next time, when the line says NOW, hold ${hold} until the push has passed.`
    : why === 'wrongWay' ? `The ${push}, and Enzo leaned the same way. Hold the key the line names (${hold}): it points against the arrow.`
    : why === 'letGo' ? (tg && r.leans[r.evs.indexOf(tg)].lastAgainst >= tg.at
      ? `Enzo leaned against the ${push.replace(/ pushed.*/, '')}, but let go while it was still pushing. Keep holding ${hold} until the line stops saying NOW.`
      : `Enzo leaned against the ${push.replace(/ pushed.*/, '')} before it came, but let go before it pushed. Keep holding ${hold} from NOW until the push has passed.`)
    : overs ? 'Overhanging items push it over: something hangs off one side with nothing under it. Keep each item over the ones below.'
    : r.wet ? 'The rain made the paper heavier, and the pile leaned too far on its own. Keep paper near the middle.'
    : 'The pile leaned too far on its own. Keep heavy things low and near the middle.';
  const text = `${FALL_WHY[why]}. ${detail}${d.fragile ? ` It was fragile, so it broke.` : ' It was left on the road.'}`;
  g.lastFall = { id: p.id, why, text };
  // the card waits until the item has tumbled off and landed on the road (the ride rolls on meanwhile, in the grace)
  g.fallCard = { kind: 'fall', title: `The ${lc(d.name)} fell off`, text };
}
function arrive(g: Game) {
  const r = g.ride!; r.push = 0; r.lean = 0;
  if (r.short) { say(g, 'arrive', 'At Block 43. More neighbours are calling down.'); g.ride = null; g.rideIdx++; g.phase = 'gate'; return; }
  say(g, 'arrive', 'At the scrap yard.');
  g.rideIdx++;
  finish(g, '');
}

// ------------------------------------------------------------------------------------------------- the result
export function finish(g: Game, why: string) {
  const d = stageDef(g.stage), arrived = g.pile.map((p) => p.id);
  const sold = d.n === 1 ? 0 : arrived.reduce((s, id) => s + ITEMS[id].sell, 0);
  const bought = g.spent, profit = sold - bought;
  const nBought = g.boughtIds.length, nLost = g.lost.length;
  let cleared: boolean, reason = why;
  if (d.n === 1) cleared = arrived.length === d.queue!.length && zoneOf(g, baseTilt(g)) !== 'red';
  else if (!d.rides.length) { cleared = nBought > 0; if (!cleared) reason = 'Nothing was bought. Offer Fair at the next gate: it is always accepted.'; }
  else { cleared = nBought > 0 && arrived.length >= Math.ceil(nBought / 2); if (!cleared) reason = nBought ? 'More than half the pile fell off on the way. Lean against each push, and keep heavy things low and in the middle.' : 'Nothing was bought, so there was nothing to sell.'; }
  // the three star rules, each lit or not with its reason
  const green = zoneOf(g, baseTilt(g)) === 'green', clean = nLost === 0 && g.slips === 0;
  const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const goals: Goal[] = d.n === 1 ? [
    { label: 'All six on', met: cleared, why: cleared ? 'all six are on the cart' : `${arrived.length} of 6 on` },
    { label: 'Needle green at the end', met: cleared && green, why: green ? 'the pile ended level' : 'the needle ended in the amber: put heavy things nearer the middle' },
    { label: 'Nothing slid off', met: cleared && clean, why: clean ? 'every drop stayed on' : `${plural(g.slips, 'item')} slid off` },
  ] : [
    { label: 'Finished', met: cleared, why: cleared ? (d.rides.length ? `${arrived.length} of ${nBought} delivered` : 'the lorry bought the pile') : (nBought ? 'more than half the pile was lost' : 'nothing was bought') },
    { label: `Profit target $${d.target}`, met: cleared && profit >= d.target, why: profit >= d.target ? `profit ${sgn(profit)}` : `profit ${sgn(profit)}, $${d.target - profit} short` },
    { label: 'Nothing fell off', met: cleared && clean, why: clean ? 'the whole pile arrived' : [nLost ? `${plural(nLost, 'item')} fell off` : '', g.slips ? `${plural(g.slips, 'item')} slid off` : ''].filter(Boolean).join(', ') },
  ];
  const stars = goals.filter((x) => x.met).length;
  if (cleared && !reason) reason = d.n === 1 ? 'All six are on the cart.' : d.rides.length ? `${arrived.length} of ${nBought} delivered to the scrap yard.` : 'The uncle\'s lorry came and bought the pile where it stood.';
  g.result = { stage: d.n, cleared, stars, goals, arrived, lost: [...g.lost], slips: g.slips, bought, sold, profit, target: d.target, reason };
  g.wallet += sold;   // the uncle pays into the wallet (the page counts it up as the coins fly in)
  g.phase = 'done'; g.hand = null;
  if (g.ride) { g.ride.push = 0; g.ride.lean = 0; }
  say(g, 'result', cleared ? `Stage ${d.n} done: ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}` : `Stage ${d.n} not cleared.`);
  // the scrap-yard uncle buys the pile first (about 1.5 s), then the result card
  g.sale = d.n === 1 ? 0 : SALE_TICKS;
  if (!g.sale) showResultCard(g);
}
function showResultCard(g: Game) {
  const r = g.result!; g.sale = 0;
  showCard(g, { kind: 'result', title: r.cleared ? `Stage ${r.stage} done` : `Stage ${r.stage}: try again`, text: r.reason });
}
/** skip the rest of the scrap-yard sale (tests) */
export function endSale(g: Game) { if (g.result && g.sale > 0) showResultCard(g); }

// ------------------------------------------------------------------------------------------------- what the page shows
/** the one-line goal, always on screen */
export function goalLine(g: Game): string {
  const d = stageDef(g.stage);
  if (g.result) {
    if (g.sale > 0) return 'The scrap-yard uncle is buying the pile…';
    const last = d.n >= STAGE_DEFS.length;
    return g.result.cleared ? (last ? `Stage ${d.n} done. Press Enter to play it again, or L for the stages.` : `Stage ${d.n} done. Press Enter for the next stage, or R to play again.`) : `Press Enter or R to try stage ${d.n} again.`;
  }
  if (d.n === 1) return `Stack all 6 on the cart — keep the needle out of the red (${g.placedCount}/6 on)`;
  const money = `Wallet $${g.wallet} · profit target $${d.target}, so far ${sgn(pileProfit(g))} (profit = yard pays − what you paid)`;
  if (g.phase === 'stack') return `${money} · drop the ${lc(ITEMS[g.hand!.id].name)}`;
  if (g.phase === 'ready' || g.phase === 'ride') {
    const r = g.ride!; const s = Math.max(0, Math.ceil((r.len - r.t) / TPS)), n = g.pile.length;
    return `${r.short ? 'Ride to Block 43' : 'Ride to the scrap yard'}: ${s}s to go · lean against each push (hold ← or →) · ${n} ${n === 1 ? 'item' : 'items'} on`;
  }
  return money;
}
export function stars(g: Game) { return g.result?.stars ?? 0; }
/** money in a sentence: a loss reads −$3, not $-3 */
export const sgn = (n: number) => (n < 0 ? `−$${-n}` : `$${n}`);
/** the profit if the yard bought the pile as it stands now (and the item in Dora's hands): yard pays − what Dora paid */
export function pileProfit(g: Game): number {
  const ids = [...g.pile.map((p) => p.id), ...(g.hand && g.stage > 1 ? [g.hand.id] : [])];
  return ids.reduce((s, id) => s + ITEMS[id].sell, 0) - g.spent;
}

// ------------------------------------------------------------------------------------------------- save
export interface Save { v: number; stars: number[]; best: (number | null)[]; assist: boolean; sound: boolean }
export const freshSave = (): Save => ({ v: SAVE_VERSION, stars: Array(STAGES).fill(0), best: Array(STAGES).fill(null), assist: true, sound: true });
export function parseSave(raw: string | null | undefined): Save {
  try {
    if (!raw) return freshSave();
    const o = JSON.parse(raw);
    if (!o || o.v !== SAVE_VERSION) return freshSave();
    const s = freshSave();
    for (let i = 0; i < STAGES; i++) {
      const st = Array.isArray(o.stars) ? Number(o.stars[i]) : 0; s.stars[i] = Number.isInteger(st) ? clamp(st, 0, 3) : 0;
      const b = Array.isArray(o.best) ? o.best[i] : null; s.best[i] = typeof b === 'number' && Number.isFinite(b) ? b : null;
    }
    s.assist = o.assist !== false; s.sound = o.sound !== false;
    return s;
  } catch { return freshSave(); }
}
export function record(save: Save, g: Game): Save {
  const r = g.result; if (!r) return save;
  const s: Save = { ...save, stars: [...save.stars], best: [...save.best] };
  s.stars[r.stage - 1] = Math.max(s.stars[r.stage - 1], r.stars);
  if (r.cleared && r.stage > 1) s.best[r.stage - 1] = Math.max(s.best[r.stage - 1] ?? -Infinity, r.profit);
  return s;
}
