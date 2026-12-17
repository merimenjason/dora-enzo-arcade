// Takraw · the Toa Payoh Open: a league for life after the story. Four rivals drawn from the clubs already beaten, each
// met twice (a first leg and a return leg), one game to 11 a match; a table of five; three divisions, up and down; a
// squad of five who tire; pairs that play better together; and rivals who remember in the return leg what we repeated
// in the first. Everything here is pure: the draw, the table, the energy, the memory and the divisions. The engine
// (lib/takraw-game.ts) plays a match and books it with `book`; the page (app/takraw/open.tsx) draws the cards.
import { ALL_CLUBS, MATES, MATE_OPENS, SPR_STYLE, type Club, type ClubPlay } from './takraw-data.js';
import { dailyRng, hash32 } from './takraw-daily.js';

/** the Open opens once this club is beaten: the national cup's final */
export const OPEN_OPENS = 'heron';
/** a game to 11, win by two, capped at 13, as the daily */
export const OPEN_TARGET = 11, OPEN_CAP = 13;
/** eight matches, a squad of five; energy: `full`, what starting and coming on cost, what a match off gives back;
 *  `pair` rallies a paired sub is a step stronger for */
export const OPEN = { matches: 8, squad: 5, full: 3, start: 2, sub: 1, rest: 1, pair: 3 };

/* ---------- divisions ---------- */
/** `floor`: the least a rival plays at there, whatever season it comes from (its own tricks stay); `scout` and `adapt`:
 *  how hard they read repeats within a match and shift their defence (the story's seasons 10 on and 2 on); coins on top
 *  of 2 a point: a win, a loss, the trophy */
export interface Division { name: string; floor: Pick<ClubPlay, 'dig' | 'srv' | 'guess' | 'stuff' | 'err' | 'spikeT' | 'aim' | 'spd'>; scout: number; adapt: number; win: number; loss: number; cup: number }
export const DIVISIONS: Division[] = [
  { name: 'Community', floor: { dig: .97, srv: .96, guess: .86, stuff: .86, err: .01, spikeT: .32, aim: .94, spd: 4.6 }, scout: .9, adapt: .4, win: 12, loss: 4, cup: 40 },
  { name: 'National', floor: { dig: .985, srv: .975, guess: .92, stuff: .92, err: .006, spikeT: .28, aim: .97, spd: 5.1 }, scout: 1, adapt: .7, win: 20, loss: 6, cup: 90 },
  { name: 'World', floor: { dig: .992, srv: .985, guess: .97, stuff: .97, err: .002, spikeT: .255, aim: .99, spd: 5.4 }, scout: 1.1, adapt: 1, win: 28, loss: 8, cup: 180 },
];

/* ---------- how a rival plays, in plain words ---------- */
type Trait = 'commit' | 'midWall' | 'shortBlock' | 'srvWeak' | 'steep' | 'fake' | 'retarget' | 'power' | 'twoHitters' | 'drop' | 'digs' | 'reads' | 'plain';
/** [what they do, the answer] */
export const TRAIT: Record<Trait, [string, string]> = {
  commit: ['Their blockers jump early, into the lane you shape for.', 'Call the spike, then tap the other arrow while they are in the air: the feint.'],
  midWall: ['They wall off the middle at the net.', 'Spike into a corner, or drop it short.'],
  shortBlock: ['Their block is low.', 'A perfect spike goes over it every time.'],
  srvWeak: ['A perfect serve rattles them.', 'The kuda is always perfect: Space again on the gold serve ring.'],
  steep: ['Their serves drop almost straight down.', 'The ring shows late, so run to it at once.'],
  fake: ['They fake their spikes.', 'When you see a “?” over the lane, wait for it to move, then block.'],
  retarget: ['Their spike lane moves late.', 'Let the red lane settle before you block.'],
  power: ['Their spikes break a single block.', 'Hold ↑ as you press Space, so two go up.'],
  twoHitters: ['Either player at the net can spike.', 'Follow the red lane, not the player.'],
  drop: ['They love a soft drop.', 'When Uncle Lim calls it, do not jump: run to the ring by the net.'],
  digs: ['They dig nearly everything.', 'Fill the Sepak meter and finish with the Gunting.'],
  reads: ['Their blockers read most spikes.', 'Set quick (tap ↓ as the ball reaches your setter) and they come late.'],
  plain: ['No tricks: they are just good at everything.', 'Perfect touches win this one.'],
};
/** what a club is known for, the most telling first (from how it plays in the story, not its division's floor) */
export function traits(p: ClubPlay): Trait[] {
  const t: Trait[] = [];
  if (p.commit) t.push('commit');
  if (p.midWall) t.push('midWall');
  if (p.shortBlock) t.push('shortBlock');
  if (p.srvWeakPerfect) t.push('srvWeak');
  if (p.steep) t.push('steep');
  if ((p.fake ?? 0) >= .3) t.push('fake');
  if (p.drop >= .4) t.push('drop');
  if (p.retarget) t.push('retarget');
  if (p.twoHitters) t.push('twoHitters');
  if (p.power != null && p.power < .3) t.push('power');
  if (p.dig >= .99) t.push('digs');
  if (p.guess >= .9) t.push('reads');
  return t.length ? t : ['plain'];
}
/** the card's "What we know": the two things the club is best known for, each with its answer */
export const scouting = (c: Club) => traits(c.p).slice(0, 2).map((t) => TRAIT[t]);

/** a rival as it plays in a division: its own tricks, no weaker than the floor, one style all match */
export function raise(c: Club, div: number): Club {
  const f = DIVISIONS[div].floor, p = c.p;
  return { ...c, sets: undefined, quick: undefined, twist: scouting(c)[0].join(' '),
    p: { ...p, dig: Math.max(p.dig, f.dig), srv: Math.max(p.srv, f.srv), guess: Math.max(p.guess, f.guess), stuff: Math.max(p.stuff, f.stuff), aim: Math.max(p.aim, f.aim), spd: Math.max(p.spd, f.spd), err: Math.min(p.err, f.err), spikeT: Math.min(p.spikeT, f.spikeT) } };
}

/* ---------- the memory ---------- */
/** what we did in a match: serves by kind and lane (`kuda0`: lanes 0 left, 1 middle, 2 right), Guntings by lane, blocks
 *  single and double */
export interface Habits { serves: Record<string, number>; guns: [number, number, number]; blocks: [number, number] }
export const freshHabits = (): Habits => ({ serves: {}, guns: [0, 0, 0], blocks: [0, 0] });
/** what they remember of it in the return leg: at most the two strongest habits, each `n` times `of` */
export interface Known { serve?: { kind: string; lane: number; n: number; of: number }; gun?: { lane: number; n: number; of: number }; block?: { dbl: boolean; n: number; of: number } }
/** how strongly (the engine applies these): a remembered serve closes `serve` of the gap to their best receive, and a
 *  serve into another lane finds them leaning the wrong way (odds × `lean`); a digger waits for a remembered Gunting
 *  `gun` of the time, and for one down another lane `off` as often as usual; they play off a remembered kind of block
 *  at least `blk` of the time, and off the other kind `off` as often as usual */
export const MEM = { serve: .95, lean: .85, gun: .85, blk: .7, off: .5 };
/** the habits a rival could name. `canDouble`: with no double block yet there is only one way to block, so no habit */
export function recall(h: Habits, canDouble = true): Known {
  const sum = (a: number[]) => a.reduce((x, y) => x + y, 0), c: { share: number; k: Known }[] = [];
  const of = sum(Object.values(h.serves)), top = Object.keys(h.serves).sort((a, b) => h.serves[b] - h.serves[a] || (a < b ? -1 : 1))[0];
  if (top && h.serves[top] >= 3 && h.serves[top] / of >= .4) c.push({ share: h.serves[top] / of, k: { serve: { kind: top.slice(0, -1), lane: +top.slice(-1), n: h.serves[top], of } } });
  const g = sum(h.guns), gl = h.guns.indexOf(Math.max(...h.guns));
  if (h.guns[gl] >= 2 && h.guns[gl] / g >= .6) c.push({ share: h.guns[gl] / g, k: { gun: { lane: gl, n: h.guns[gl], of: g } } });
  const b = sum(h.blocks), d = h.blocks[1] > h.blocks[0];
  if (canDouble && b >= 3 && h.blocks[+d] / b >= .75) c.push({ share: h.blocks[+d] / b, k: { block: { dbl: d, n: h.blocks[+d], of: b } } });
  return Object.assign({}, ...c.sort((x, y) => y.share - x.share).slice(0, 2).map((x) => x.k));
}
/** how to serve anywhere but there: no arrow is the middle */
export const AIM_AWAY = ['Hold → as you press Space to toss, or no arrow for the middle.', 'Hold ← or → as you press Space to toss.', 'Hold ← as you press Space to toss, or no arrow for the middle.'];
/** the paintings the cards show: the banner over the league and the trophy */
export const OPEN_ART = { banner: '/takraw/open-banner.webp', trophy: '/takraw/open-trophy.webp' };
export const LANE = ['to the left', 'down the middle', 'to the right'];
const KIND: Record<string, string> = { kuda: 'served the kuda', curve: 'served the curve', plain: 'hit a plain serve' };
const times = (n: number, of: number) => (n === of ? (n === 2 ? 'both times' : `all ${n} times`) : `${n} times out of ${of}`);
/** the card's "What they remember": [what we did, what they will do, the way out]. True of what was recorded: the engine reads `k` too */
export function knownLines(k: Known): [string, string, string][] {
  const out: [string, string, string][] = [];
  if (k.serve) out.push([`You ${KIND[k.serve.kind]} ${LANE[k.serve.lane]} ${times(k.serve.n, k.serve.of)}.`, 'They’ll be waiting there.', AIM_AWAY[k.serve.lane]]);
  if (k.gun) out.push([`You sent the Gunting ${LANE[k.gun.lane]} ${times(k.gun.n, k.gun.of)}.`, 'A digger will stand there for it.', 'Send it another way.']);
  if (k.block) out.push([`You blocked ${k.block.dbl ? 'with two' : 'with Dora alone'} ${times(k.block.n, k.block.of)}.`, 'They’ll hit the ball off your hands.', k.block.dbl ? 'Block with Dora alone: Space without ↑.' : 'Block with two: ↑ and Space.']);
  return out;
}
/** the same on the ticker, in a few words ('' for nothing) */
export const knownShort = (k: Known) => [k.serve ? `${{ kuda: 'your kuda', curve: 'your curve serve', plain: 'your plain serve' }[k.serve.kind]} ${LANE[k.serve.lane]}` : '', k.gun ? `your Gunting ${LANE[k.gun.lane]}` : '', k.block ? `your ${k.block.dbl ? 'double' : 'single'} block` : ''].filter(Boolean).join(' and ');

/* ---------- the pairs ---------- */
/** friends and old club-mates, by their stories: with one starting and the other on the bench, the sub's perk is a step
 *  stronger for the first OPEN.pair rallies */
export interface Pair { a: string; b: string; name: string; why: string }
export const PAIRS: Pair[] = [
  { a: 'tupai', b: 'kopi', name: 'Treetop neighbours', why: 'They shared a rain tree long before they shared a court.' },
  { a: 'mochi', b: 'boon', name: 'Big and small', why: 'Mochi digs under Ah Boon’s block. They never need to look.' },
  { a: 'lulu', b: 'tupai', name: 'The early shift', why: 'First to arrive for every practice since the night league.' },
  { a: 'tukae', b: 'wichien', name: 'Old Bangkok', why: 'Rivals in Bangkok, neighbours in Toa Payoh.' },
  { a: 'wichien', b: 'batu', name: 'Two cats', why: 'The eye for blockers and the eye for fakes.' },
  { a: 'haneul', b: 'henning', name: 'The counters', why: 'One counts steps, one writes them down.' },
  { a: 'bima', b: 'kenji', name: 'Slow and sure', why: 'Long rallies, calm feet.' },
  { a: 'rafael', b: 'juma', name: 'The world tourists', why: 'They joined one final apart and travelled home together.' },
  { a: 'pip', b: 'eira', name: 'South and north', why: 'One from Rottnest, one from Tromsø, both at their best in a sprint.' },
  { a: 'marsey', b: 'batu', name: 'Night cats', why: 'Nobody has ever seen either of them asleep after dark.' },
];
export const pairOf = (x: string, y: string): Pair | null => PAIRS.find((p) => (p.a === x && p.b === y) || (p.a === y && p.b === x)) ?? null;
export const partners = (id: string) => PAIRS.filter((p) => p.a === id || p.b === id).map((p) => (p.a === id ? p.b : p.a));

/* ---------- the save ---------- */
/** a match played: the score, who started, who came on ('' for nobody) and what we repeated */
export interface OpenRes { us: number; them: number; start: string; sub: string; h: Habits }
/** a finished league: our place (1 to 5), up or down a division, and the trophy's coins */
export interface Closed { place: number; moved: -1 | 0 | 1; cup: number }
export interface League { n: number; div: number; rivals: string[]; squad: string[]; energy: Record<string, number>; start: string; bench: string; res: OpenRes[]; closed?: Closed }
/** `n` leagues started; `div` the division the next one is played in; `cups` trophies won in each; the cards already explained */
export interface OpenSave { n: number; div: number; cups: [number, number, number]; told: { card: boolean; squad: boolean; scout: boolean; memory: boolean }; cur?: League }
export const freshOpen = (): OpenSave => ({ n: 0, div: 0, cups: [0, 0, 0], told: { card: false, squad: false, scout: false, memory: false } });
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const int = (v: unknown, lo: number, hi: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.floor(v))) : lo);
const clubOf = (id: string) => ALL_CLUBS.find((c) => c.id === id);
function parseHabits(v: unknown): Habits {
  const h = freshHabits(); if (!isObj(v)) return h;
  if (isObj(v.serves)) for (const [k, n] of Object.entries(v.serves)) if (/^(plain|kuda|curve)[012]$/.test(k) && int(n, 0, 99)) h.serves[k] = int(n, 0, 99);
  if (Array.isArray(v.guns)) h.guns = [int(v.guns[0], 0, 99), int(v.guns[1], 0, 99), int(v.guns[2], 0, 99)];
  if (Array.isArray(v.blocks)) h.blocks = [int(v.blocks[0], 0, 99), int(v.blocks[1], 0, 99)];
  return h;
}
/** a finished game to 11: won by two, or at the cap */
export const isScore = (a: number, b: number) => { const hi = Math.max(a, b), lo = Math.min(a, b); return (hi === OPEN_TARGET && lo <= OPEN_TARGET - 2) || (hi > OPEN_TARGET && hi < OPEN_CAP && hi - lo === 2) || (hi === OPEN_CAP && hi - lo >= 1 && hi - lo <= 2); };
/** read field by field; a league that does not add up is dropped, and the division and trophies kept */
export function parseOpen(v: unknown, beaten: Record<string, boolean>): OpenSave | undefined {
  if (!isObj(v)) return undefined;
  const o = freshOpen(), cups = Array.isArray(v.cups) ? v.cups : [], told = isObj(v.told) ? v.told : {};
  o.n = int(v.n, 0, 99999); o.div = int(v.div, 0, DIVISIONS.length - 1); o.cups = [int(cups[0], 0, 9999), int(cups[1], 0, 9999), int(cups[2], 0, 9999)];
  for (const k of ['card', 'squad', 'scout', 'memory'] as const) o.told[k] = told[k] === true;
  const c = v.cur; if (!isObj(c)) return o;
  const rivals = Array.isArray(c.rivals) ? c.rivals.filter((x): x is string => typeof x === 'string' && !!clubOf(x)) : [];
  const ids = openMates(beaten), squad = Array.isArray(c.squad) ? [...new Set(c.squad)].filter((x): x is string => typeof x === 'string' && ids.includes(x)) : [];
  const res = Array.isArray(c.res) ? c.res : [];
  if (rivals.length !== 4 || new Set(rivals).size !== 4 || (squad.length && squad.length !== Math.min(OPEN.squad, ids.length)) || (res.length && !squad.length) || res.length > OPEN.matches) return o;
  const L: League = { n: int(c.n, 1, 99999), div: int(c.div, 0, DIVISIONS.length - 1), rivals, squad, energy: {}, start: '', bench: '', res: [] }, en = isObj(c.energy) ? c.energy : {};
  for (const id of squad) L.energy[id] = typeof en[id] === 'number' ? int(en[id], 0, OPEN.full) : OPEN.full;
  for (const r of res) {
    if (!isObj(r)) return o;
    const us = int(r.us, 0, OPEN_CAP), them = int(r.them, 0, OPEN_CAP); if (!isScore(us, them)) return o;
    L.res.push({ us, them, start: typeof r.start === 'string' && squad.includes(r.start) ? r.start : squad[0], sub: typeof r.sub === 'string' && squad.includes(r.sub) ? r.sub : '', h: parseHabits(r.h) });
  }
  if (typeof c.start === 'string' && squad.includes(c.start)) L.start = c.start;
  if (typeof c.bench === 'string' && squad.includes(c.bench) && c.bench !== L.start) L.bench = c.bench;
  if (L.res.length === OPEN.matches) {
    if (!isObj(c.closed)) return o;
    L.closed = { place: int(c.closed.place, 1, 5), moved: int(c.closed.moved, -1, 1) as -1 | 0 | 1, cup: int(c.closed.cup, 0, 999) };
  }
  o.cur = L; return o;
}

/* ---------- the draw ---------- */
/** one painting, one animal: a club drawn with another's sprites, and a season-two club, count as the same */
/** the season 10–12 clubs that shared another's paintings keep that pairing in the draw once painted, so new art
 *  does not change who the Open and the doubles cup draw */
const DRAW_KIN: Record<string, string> = { rooster: 'junglefowl', bison: 'gaur', eagle: 'heron', dragon: 'komodo', garuda: 'peacock', phoenix: 'goldmonkey', worldxi: 'elephant' };
export const animal = (c: Club) => DRAW_KIN[c.spr] ?? SPR_STYLE[c.spr]?.base ?? c.spr;
/** the clubs a league can draw: beaten ones, each animal once, as it last played */
export function pool(beaten: Record<string, boolean>): Club[] {
  const by = new Map<string, Club>(); for (const c of ALL_CLUBS) if (beaten[c.id]) by.set(animal(c), c);
  return [...by.values()].sort((a, b) => ALL_CLUBS.indexOf(a) - ALL_CLUBS.indexOf(b));
}
/** four rivals for league `n`: one from each quarter of the story so far, with four different styles and none from the
 *  league before where there is a choice. In story order, so the latest club is the last of each leg */
export function draw(n: number, beaten: Record<string, boolean>, last: string[] = [], salt = 'takraw-open'): string[] {
  const all = pool(beaten), r = dailyRng(hash32(`${salt}:${n}`)), bands = [0, 1, 2, 3].map((i) => all.slice(Math.floor(i * all.length / 4), Math.floor((i + 1) * all.length / 4)));
  let best: Club[] = [], cost = Infinity;
  for (let k = 0; k < 80 && cost > 0; k++) {
    const four = bands.map((b) => b[Math.floor(r() * b.length)]);
    const c = (4 - new Set(four.map((x) => traits(x.p)[0])).size) * 3 + four.filter((x) => last.includes(x.id)).length * 2;
    if (c < cost) { cost = c; best = four; }
  }
  return best.map((c) => c.id);
}

/* ---------- the schedule and the table ---------- */
/** each night of a leg: the rival we play (0 to 3) and the other matches booked with it. The second night also holds the
 *  round we sit out, so all ten pairings of a leg are played and the last night settles the table with our own match */
const NIGHTS: [number, [number, number][]][] = [[0, [[2, 3]]], [1, [[0, 3], [0, 2], [1, 3]]], [2, [[0, 1]]], [3, [[1, 2]]]];
export const rivalAt = (L: League, i: number) => clubOf(L.rivals[NIGHTS[i % 4][0]])!;
export const legOf = (i: number) => (i < 4 ? 0 : 1);
export interface Other { a: string; b: string; sa: number; sb: number }
/** a rival's form in a league: later clubs are a little stronger, and the draw's dice do the rest */
const form = (L: League, i: number) => i * .12 + dailyRng(hash32(`takraw-open:${L.n}:form:${L.rivals[i]}`))() * .9;
/** the other results of night `i`, from the league's number alone */
export function others(L: League, i: number): Other[] {
  return NIGHTS[i % 4][1].map(([x, y]) => {
    const r = dailyRng(hash32(`takraw-open:${L.n}:${legOf(i)}:${x}:${y}`)), win = r() < 1 / (1 + Math.exp(form(L, y) - form(L, x)));
    const k = r(), [hi, lo] = k < .08 ? [13, 11] : k < .2 ? [12, 10] : [11, 3 + Math.floor(r() * 7)];
    return { a: L.rivals[x], b: L.rivals[y], sa: win ? hi : lo, sb: win ? lo : hi };
  });
}
export interface Row { id: string; p: number; w: number; l: number; d: number; pts: number; pf: number }
/** the table after `nights` of our matches (all played so far), best first: 3 points a win, then points difference */
export function table(L: League, nights = L.res.length): Row[] {
  const rows: Row[] = ['us', ...L.rivals].map((id) => ({ id, p: 0, w: 0, l: 0, d: 0, pts: 0, pf: 0 })), at = (id: string) => rows.find((x) => x.id === id)!;
  const add = (id: string, f: number, a: number) => { const t = at(id); t.p++; t.d += f - a; t.pf += f; if (f > a) { t.w++; t.pts += 3; } else t.l++; };
  for (let i = 0; i < nights; i++) {
    const m = L.res[i], riv = rivalAt(L, i).id; add('us', m.us, m.them); add(riv, m.them, m.us);
    for (const o of others(L, i)) { add(o.a, o.sa, o.sb); add(o.b, o.sb, o.sa); }
  }
  return rows.sort((a, b) => b.pts - a.pts || b.d - a.d || b.pf - a.pf || (a.id === 'us' ? -1 : b.id === 'us' ? 1 : 0));
}
export const placeOf = (L: League) => table(L).findIndex((r) => r.id === 'us') + 1;

/* ---------- a league's life ---------- */
export const openMates = (beaten: Record<string, boolean>) => MATES.filter((m) => !MATE_OPENS[m.id] || beaten[MATE_OPENS[m.id].club]).map((m) => m.id);
/** the next league: the draw in our division, the squad still to pick (everyone, when there are five or fewer) */
export function startLeague(o: OpenSave, beaten: Record<string, boolean>): League {
  const last = o.cur?.rivals ?? [], ids = openMates(beaten), all = ids.length <= OPEN.squad ? ids : [];
  o.n++;
  o.cur = { n: o.n, div: o.div, rivals: draw(o.n, beaten, last), squad: [], energy: {}, start: '', bench: '', res: [] };
  if (all.length) setSquad(o.cur, all);
  return o.cur;
}
export function setSquad(L: League, ids: string[]) {
  L.squad = ids.slice(); L.energy = Object.fromEntries(ids.map((id) => [id, OPEN.full])); L.start = ids[0]; L.bench = ids[1] ?? '';
}
export const tired = (L: League, id: string) => (L.energy[id] ?? 0) <= 0;
/** starting costs 2, coming on costs 1, a match off gives 1 back */
export function spend(energy: Record<string, number>, start: string, sub: string): Record<string, number> {
  return Object.fromEntries(Object.entries(energy).map(([id, e]) => [id, Math.max(0, Math.min(OPEN.full, e + (id === start ? -OPEN.start : id === sub ? -OPEN.sub : OPEN.rest)))]));
}
/** each teammate's perk in a few words, for the squad and lineup cards (the full text is in the Teammate tab) */
export const PERK: Record<string, string> = { tupai: 'Harder serves', kopi: 'Wider block', mochi: 'Easier digs', lulu: 'Truer sets', boon: 'Wider block, slower feet', tukae: 'Calm after a lost point', wichien: 'Spikes harder to read', batu: 'Sees fakes early', haneul: 'Faster feet', henning: 'Fewer gaps at the back',
  bima: 'Long rallies fill the meter', kenji: 'Calm in long rallies', rafael: 'Faster curve serves', juma: 'Stronger from behind', marsey: 'Longer reach on digs', pip: 'Meter fills fast early on', eira: 'Faster late in a game' };
/** five to start from: the teammate on court, then the best trained; `train` is the save's */
export function suggestSquad(ids: string[], mate: string, train: Record<string, number>): string[] {
  return ids.slice().sort((a, b) => +(b === mate) - +(a === mate) || (train[b] || 0) - (train[a] || 0) || ids.indexOf(a) - ids.indexOf(b)).slice(0, OPEN.squad);
}
/** the lineup the card opens with: the freshest, and of those the best trained; a partner for the bench when there is a fresh one */
export function suggestLineup(L: League, train: Record<string, number>): [string, string] {
  const s = L.squad.slice().sort((a, b) => L.energy[b] - L.energy[a] || (train[b] || 0) - (train[a] || 0)), rest = s.slice(1).filter((id) => !tired(L, id));
  return [s[0], rest.find((id) => pairOf(s[0], id)) ?? rest[0] ?? s[1] ?? ''];
}
/** what they remember in match `i`: the first leg's habits against the same rival, on return legs only */
export const knownFor = (L: League, i: number, canDouble = true): Known | null => (i >= 4 && L.res[i - 4] ? recall(L.res[i - 4].h, canDouble) : null);
/** a finished match goes in the league: the result, the energy, and after the eighth the trophy and the division */
export function book(o: OpenSave, m: OpenRes): League {
  const L = o.cur!; L.res.push(m); L.energy = spend(L.energy, m.start, m.sub);
  if (L.res.length >= OPEN.matches) {
    const place = placeOf(L), moved = place === 1 && L.div < DIVISIONS.length - 1 ? 1 : place >= 4 && L.div > 0 ? -1 : 0;
    if (place === 1) o.cups[L.div]++;
    o.div = L.div + moved; L.closed = { place, moved, cup: place === 1 ? DIVISIONS[L.div].cup : 0 };
  }
  return L;
}
