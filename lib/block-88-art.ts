// Block 88: the painted animals, their rooms and their things. The paintings are sheets in public/block-88/ and the atlas says
// where each frame sits. Nothing here keeps time of its own while a home plays: Perf remembers when it last played and
// when its next note falls, and the six frames of its action are laid between the two, so the stroke always lands on the note.
import { CELS, SHEET, SIZE, STAGE, type Cel } from './block-88-atlas.js';
import type { Kind, Note } from './block-88-music.js';
import type { Paint, Who } from './block-88-game.js';

type C = CanvasRenderingContext2D;
export const RW = 216, RH = 142, FLOOR = 133; // one flat, in world units, and where its floor is
const TAU = Math.PI * 2, clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const mixc = (a: string, b: string, k: number) => { const p = (s: string) => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), x = p(a), y = p(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * clamp(k)).toString(16).padStart(2, '0')).join(''); };

/** what a home has just played, and when it plays next */
export class Perf {
  last: Note | null = null; at = -9; next = Infinity; count = 0; private kinds = new Map<Kind, { at: number; n: Note }>();
  hit(n: Note, at: number) { if (strokes(n) && at > this.at) { this.last = n; this.at = at; this.count++; } this.kinds.set(n.kind, { at, n }); }
  /** 1 on the note, falling away over `die` seconds */
  env(now: number, die: number, ...ks: Kind[]) { let v = 0; for (const k of ks) { const q = this.kinds.get(k); if (q && now >= q.at) v = Math.max(v, Math.exp(-(now - q.at) / die)); } return v; }
}
/** everybody hums along in the finale: that isn't a stroke on their own instrument */
export const strokes = (n: Note) => n.kind !== 'choir';

// ---- the paintings
const ROOMS: Who[] = ['records', 'wok', 'piano', 'bass', 'erhu', 'sewing', 'kettle', 'baby', 'kompang', 'tabla', 'shower', 'mahjong', 'teh', 'birds', 'uke', 'rope'], EMPTY = 5, PAINT = 6;
export type Sky = 'dawn' | 'day' | 'night' | 'storm';
/** the block itself, and the two who run it: nothing can be shown without these */
const BASE = ['rooms', 'props', 'decor', 'dora', 'enzo', 'sky-day'];
const ALL = [...new Set([...BASE, ...Object.values(SHEET), 'sky-dawn', 'sky-day', 'sky-night', 'sky-storm', 'building-cream', 'building-mango', 'building-rain'])];
export type Pose = { flip?: boolean; rot?: number; sx?: number; sy?: number; /** turn about the hand that holds them, not their feet */ hang?: boolean };
export class Art {
  private img = new Map<string, ImageBitmap>(); private dead = false; private todo: string[] = []; private tries = new Map<string, number>(); ready = false;
  /** what the day needs first, then the rest while the title is up. Every sheet is decoded once and kept, so nothing stalls the first time it is seen */
  async load(first: string[], base = '/block-88/') {
    const lead = new Set([...BASE, ...first]), one = async (f: string) => { const r = await fetch(`${base}${f}.webp`); if (!r.ok) throw new Error(`${f}: ${r.status}`); const b = await createImageBitmap(await r.blob()); if (this.dead) b.close(); else this.img.set(f, b); };
    this.todo = ALL.filter(f => !lead.has(f)); await Promise.all([...lead].map(one)); this.ready = !this.dead;
    const work = async () => { for (let f; (f = this.todo.shift()) && !this.dead;) try { await one(f); } catch (e) { const n = (this.tries.get(f) ?? 0) + 1; this.tries.set(f, n); if (n > 5) { console.error('Block 88 is missing a painting', e); continue; } await new Promise(r => setTimeout(r, 400 * 2 ** n)); this.todo.push(f); } }; this.rest = Promise.all([work(), work(), work()]).then(() => undefined);
  }
  rest: Promise<void> = Promise.resolve();
  /** these next, if they haven't come yet */
  need(l: string[]) { const s = new Set(l); this.todo.sort((a, b) => +s.has(b) - +s.has(a)); }
  has(who: string) { return this.img.has(SHEET[who] ?? who); } get left() { return ALL.length - this.img.size; }
  dispose() { this.dead = true; this.ready = false; for (const b of this.img.values()) b.close(); this.img.clear(); }
  sky(k: Sky) { return this.img.get('sky-' + k); } building(p: Paint) { return this.img.get('building-' + p); }
  /** `f` is the flat: empty flats aren't all alike, and neither are the ones still being painted */
  room(c: C, who: Who | 'empty' | 'paint', x: number, y: number, f = 0, night = 0) { const m = this.img.get('rooms'), v = f % 4 + Math.floor(f / 4) * 2, i = who === 'empty' ? 16 + v % EMPTY : who === 'paint' ? 16 + EMPTY + v % PAINT : ROOMS.indexOf(who); if (m) c.drawImage(m, i % 3 * 504, Math.floor(i / 3) * 312, 500, 308, x - 1, y + 6, RW + 2, 134); if (m && who === 'birds' && night > .02) { const p = this.moon(m), k = (RW + 2) / 500, q = 134 / 308, was = c.globalAlpha; c.globalAlpha = was * night; c.drawImage(p, x - 1 + 200 * k, y + 6, 300 * k, 230 * q); c.globalAlpha = was; } }
  /** Pak Hamid's room is painted with the sun coming in. After dark the shutters are blue and the sunbeam is gone from the wall */
  private dark: HTMLCanvasElement | null = null;
  private moon(m: ImageBitmap) {
    if (this.dark) return this.dark; const h = document.createElement('canvas'); h.width = 300; h.height = 230; const g = h.getContext('2d', { willReadFrequently: true })!, i = ROOMS.indexOf('birds'), sx = i % 3 * 504, sy = Math.floor(i / 3) * 312; g.drawImage(m, sx + 200, sy, 300, 230, 0, 0, 300, 230); const im = g.getImageData(0, 0, 300, 230), d = im.data;
    for (let y = 0; y < 230; y++) { let r = 0, v = 0; for (let x = 0; x < 24; x++) { r += d[(y * 300 + x) * 4] / 24; v += d[(y * 300 + x) * 4 + 1] / 24; } for (let x = 0; x < 300; x++) { const o = (y * 300 + x) * 4, pane = x > 222 && y > 18 && y < 156; if (pane) { if (d[o] > 150 && d[o + 1] > 105 && d[o + 2] < 165) { const l = (d[o] + d[o + 1]) / 2; d[o] = l * .2; d[o + 1] = l * .27; d[o + 2] = l * .55; } } else if (y > 14 && x < 216) { const k = clamp(x / 30); if (d[o] > r) d[o] -= (d[o] - r) * .9 * k; if (d[o + 1] > v) d[o + 1] -= (d[o + 1] - v) * .9 * k; } } }
    g.putImageData(im, 0, 0); return this.dark = h;
  }
  /** one frame, its feet at x, y. k is world units to a painted pixel */
  cel(c: C, who: string, st: string, i: number, x: number, y: number, k: number, o: Pose = {}) {
    const l = CELS[who]?.[st], m = this.img.get(SHEET[who]); if (!l || !m) return; k *= SIZE[who]?.[st] ?? 1; const [sx, sy, w, h, ax, ay]: Cel = l[((i % l.length) + l.length) % l.length]; c.save(); c.translate(x, y); const top = o.hang ? ay * k : 0; c.translate(0, -top); if (o.rot) c.rotate(o.rot); c.translate(0, top);
    c.scale(k * (o.flip ? -1 : 1) * (o.sx ?? 1), k * (o.sy ?? 1)); c.drawImage(m, sx, sy, w, h, -ax, -ay, w, h); c.restore();
  }
  thing(c: C, name: string, x: number, y: number, k: number, o: Pose & { i?: number } = {}) { this.cel(c, 'props', name, o.i ?? 0, x, y, k, o); }
}

// ---- timing. Frames are held for as long as a hand would hold them: [frame, seconds]
type Seq = [number, number][];
const pick = (l: Seq, t: number) => { let u = t % l.reduce((a, q) => a + q[1], 0); if (u < 0) u = 0; for (const [i, d] of l) { if (u < d) return i; u -= d; } return l[l.length - 1][0]; }, len = (l: Seq) => l.reduce((a, q) => a + q[1], 0);
const SEQ: Record<string, Seq> = { idle: [[0, 1.15], [1, .5], [2, .13], [1, .45], [0, .5], [3, 1.5]], happy: [[0, .16], [1, .12], [2, .42], [3, .14]], upset: [[0, .5], [1, .4], [0, .18], [2, .22], [3, .5], [2, .16]], rest: [[0, 1], [1, .5], [2, 1.1], [1, .5]], hear: [[0, 1], [1, 1.4]], visit: [[1, .8], [2, 2.1], [1, .7], [2, 1.5]], held: [[0, .32], [1, .26], [2, .4], [1, .22]] };
const OWN: Partial<Record<string, Record<string, Seq>>> = { wok: { idle: [[0, 1.1], [1, .7], [2, .16], [1, .4], [3, 1.3]], happy: [[0, .34], [1, .42], [2, .8], [3, .6]] } };
/** the evening everything changes: five pictures */
const STORY: Seq = [[0, .5], [1, .8], [2, .8], [3, .9], [4, 1.9]]; export const STORY_SEC = len(STORY);
/** a happy home listens with a smile. What the Lims look like when they listen is worry, so they eat instead */
const SMILE: Seq = [[1, 2.4], [0, .3]];
/** how long the top of the move may hang, the frame to rest on between phrases, and who swings back the way they came */
const HANG: Partial<Record<Who, number>> = { wok: .2, rope: .12, teh: .3, tabla: .12, sewing: .12 }, SETTLE: Partial<Record<Who, number>> = { wok: 0, rope: 0, teh: 0 }, BACK = new Set<Who>(['bass', 'records', 'shower', 'erhu', 'uke', 'birds']);
/** six frames laid between one note and the next: the stroke on the note, the follow-through after it, the wind-up just before the next */
export const beat = (ago: number, gap: number, w: Who): number => {
  const left = gap - ago, top = .25 + (HANG[w] ?? .42), back = BACK.has(w); if (ago < .085) return 0; if (left < .07) return 5; if (gap < .3) return 1; if (left < .14) return !back && ago > top + .17 && SETTLE[w] === undefined ? 5 : 4; if (ago < .16) return 1; if (ago < .25) return 2; if (left < .2 && back && gap > .5) return 2;
  if (ago < top || back && gap < 1.6) return 3; // no time to come down and go up again: wait at the top
  if (ago < top + .08 || gap < top + .3) return back ? 2 : 4; if (ago < top + .17) return back ? 4 : 5; return SETTLE[w] ?? 5;
};

// ---- acting
export type Mood = 'calm' | 'sing' | 'clash';
export type Look = {
  t: number; now: number; step: number; perf: Perf; mood: Mood; /** no light, so no music */ off: boolean; /** their evening has come, and life is better */ glad: boolean; asleep: boolean;
  /** showing one time of day: what they are known to do then */ hour: 'busy' | 'idle' | null; /** which side a bad neighbour is on: -1 left, 1 right, 0 above or below */ side: number; cane: boolean; calm: boolean; /** seconds since they were put down here */ since: number; /** seconds into the evening that changes them, or below 0 while it is about to begin, or null */ story: number | null; /** it has just been said to them, or to you */ talk: boolean; /** 0 to 1: somebody has come round, and they make room */ aside: number;
};
/** homes that hold back until their evening comes: he doesn't play, she covers the cage, he hides behind the curtain */
const SHY = new Set<Who>(['erhu', 'birds', 'shower', 'baby']);
/** which of the painted frames shows what they are doing now */
export const pose = (who: Who, o: Look): [string, number] => {
  const p = o.perf, ago = o.now - p.at, gap = p.next - p.at, left = p.next - o.now, sing = o.mood === 'sing', t = (o.calm ? .5 : 1) * o.t + who.length * .83 + who.charCodeAt(1) * .37, seq = (st: string): [string, number] => [st, pick(OWN[who]?.[st] ?? SEQ[st], t)], smile = (): [string, number] => who === 'wok' ? seq('happy') : ['hear', who === 'birds' ? 1 : pick(SMILE, t)];
  if (o.story !== null && o.story < STORY_SEC) return ['story', who === 'kompang' ? o.story < 1.3 ? 0 : 1 : o.story < 0 ? 0 : pick(STORY, o.story)];
  if (o.asleep) return seq('rest'); if (o.hour) { if (o.hour === 'idle') return sing ? smile() : seq('idle'); const u = t % 1.36; return ['busy', beat(u, 1.36, who)]; }
  if (o.mood === 'clash') return seq('upset'); if (o.since < 1.7 && sing) return ['happy', pick(OWN[who]?.happy ?? SEQ.happy, o.since)]; if (o.off) return seq('idle'); 
  // whoever is missing somebody sits still and waits, however good their life has been before: only a happy home plays
  if (!sing) return seq(o.talk ? 'hear' : 'idle'); if (!o.glad && SHY.has(who)) return smile();
  // playing: from the wind-up for the first note of a phrase until the last one has died away
  if (p.last && ago >= 0 && ago < 1.5 || left < .2) return ['busy', beat(ago, gap, who)]; return Math.floor(t / 7) % 3 === 2 && who !== 'birds' /* he listens with the cage covered, and it stays open now */ ? smile() : seq('happy');
};
const BEAT: Partial<Record<string, Kind[]>> = { amp: ['bass', 'slap'], sewing: ['needle'], player: ['rhodes', 'sag'], piano: ['felt', 'plonk'] };
/** the household in its room, at its instrument. The origin is the room's top left corner */
export const household = (c: C, art: Art, who: Who, o: Look): [string, number] => {
  const S = STAGE[who], [st, i] = pose(who, o), p = o.perf, still = o.calm ? .35 : 1, rest = st === 'rest', story = st === 'story';
  // the frames do the moving. What is left for the drawing is the swell of sleep, and the bump of being put down
  const breath = rest ? Math.sin(o.t * 1.5 + who.length * 2) * .014 : 0, sq = o.since < .5 ? Math.sin(o.since / .5 * Math.PI * 2.4) * (1 - o.since / .5) * .16 : 0;
  if (o.glad) art.cel(c, 'decor', who, 0, S.decor[0], FLOOR - S.decor[2], S.decor[1]);
  const things = (front: number) => { for (const [n, x, k, up, f] of S.props) if (f === front) { const e = BEAT[n] ? p.env(o.now, .14, ...BEAT[n]!) * (o.off ? 0 : 1) * still : 0; art.thing(c, n, x, FLOOR - up, k, { sx: 1 + e * .025, sy: 1 + e * .045 }); } };
  /* her steamer and his cage need the space on the right: the stick leans behind them */ const left = who === 'kettle' || who === 'birds'; if (o.cane && !story && left) art.thing(c, 'cane', S.x - 47, FLOOR - 3, .27, { rot: .12 });
  things(0); const [, , fw, , fx] = CELS[who][st]?.[i] ?? [0, 0, 0, 0, 0, 0], size = S.k * (SIZE[who]?.[st] ?? 1), over = S.second ? 0 : Math.max(0, S.x + (fw - fx) * size - 122), room = Math.max(0, S.x - fx * size - 6), slim = 1 - o.aside * (over > room ? Math.min(.2, (over - room) / (fw * size)) : 0), X = S.x - o.aside * Math.min(over, room), body = { sx: (1 + sq - breath * .5) * slim, sy: (1 - sq + breath) * slim, flip: st === 'upset' && o.side < 0 && !S.second };
  art.cel(c, who, st, i, X, FLOOR, S.k, body);
  // the third drummer, and the eldest sister, come home on the evening the others' lives change, and not before
  if (S.second && o.glad) {
    const [w, x, k] = S.second; if (story && who === 'kompang') { const u = o.story!; if (u > .9) art.cel(c, w, 'story', u < 2.1 ? 0 : u < 3 ? 1 : 2, x + 70 * (1 - clamp((u - .9) / .7)), FLOOR, k); }
    else if (story) { const u = clamp((o.story! - 2.6) / 1.5); if (o.story! > 2.6) art.cel(c, w, u < 1 ? 'walk' : 'happy', u < 1 ? Math.floor(o.t * 9) : pick(SEQ.happy, o.t), x + 110 * (1 - u), FLOOR, k, { flip: u < 1 }); }
    else art.cel(c, w, st, st === 'busy' || !SEQ[st] ? i : pick(SEQ[st], o.t + 1.3), x, FLOOR, k, body);
  }
  things(1); if (o.cane && !story && !left) art.thing(c, 'cane', S.x + (rest ? -52 : 44), FLOOR + 1, .27, { rot: rest ? .2 : .04 });
  // rings of sound off the record, and steam off the baskets
  if (who === 'records' && !o.off && !rest) { const e = p.env(o.now, .6, 'rhodes', 'sag'); c.lineWidth = 2; c.strokeStyle = '#ffe9b0'; for (let q = 0; q < 3; q++) { c.globalAlpha = e * (.8 - q * .24); c.beginPath(); c.arc(146, FLOOR - 40, 24 + q * 10 + (1 - e) * 10, -2.2, -.9); c.stroke(); } c.globalAlpha = 1; }
  if (who === 'kettle' && !o.off) for (let q = 0; q < 5; q++) { const u = (o.t * .42 + q / 5) % 1; c.globalAlpha = Math.sin(u * Math.PI) * (.34 + p.env(o.now, .5, 'whistle', 'lid') * .3); c.fillStyle = '#fff8ea'; c.beginPath(); c.arc(156 + Math.sin(u * 6 + q * 2) * 7, FLOOR - 78 - u * 44, 5 + u * 11, 0, TAU); c.fill(); } c.globalAlpha = 1;
  if (rest && !o.calm) { const u = (o.t * .45) % 1; c.globalAlpha = Math.sin(u * Math.PI); c.fillStyle = '#fff6e2'; c.font = `800 ${14 + u * 9}px Georgia`; c.fillText('z', S.x + 22 + u * 16, FLOOR - 74 - u * 26); c.globalAlpha = 1; }
  return [st, i];
};
/** somebody next door has come round, with a present in their hands. They hop in from the right, hold it out, and stay a while */
export const visitor = (c: C, art: Art, who: Who, t: number, since: number, candle: boolean, glad: boolean) => {
  const st = who === 'mahjong' && !glad ? 'visit3' : 'visit', z = SIZE[who][st], w = Math.max(...CELS[who][st].map(q => q[2])) * z, ax = CELS[who][st][2][4] * z, k = Math.min(STAGE[who].k * .94, 108 / w), u = clamp(since / .9), x = RW - 9 - (w - ax) * k + 120 * (1 - u), y = FLOOR + 2, step = since / .18 % 1;
  art.cel(c, who, st, u < 1 ? Math.floor(since / .18) % 2 ? 2 : 0 : since < 1.15 ? 0 : pick(SEQ.visit, since - 1.15), x, y - (u < 1 ? Math.sin(step * Math.PI) * 4 : 0), k); if (candle) art.thing(c, 'candle', x - ax * k - 4, y + 1, .16);
};
/** a family out of doors: walking in with everything they own, waiting, or hanging from Dora's hand */
export const travellers = (c: C, art: Art, who: Who, x: number, y: number, t: number, o: { walk?: boolean; held?: boolean; swing?: number; cane?: boolean; s?: number; /** the eldest sister is home */ glad?: boolean; talk?: boolean } = {}) => {
  if (!art.has(who)) { art.thing(c, 'boxes', x, y, .3); return; } // their picture is still on its way: their boxes are here
  const S = STAGE[who], k = S.k * (o.s ?? 1) * (S.second ? .84 : 1), u = t + who.length * .83, bare = who === 'shower' && !o.held && !o.walk, st = o.held ? 'held' : o.walk ? 'walk' : bare ? 'visit' : o.talk ? 'hear' : 'idle', at = (q: string) => q === 'walk' ? Math.floor(t * 10) : pick(OWN[who]?.[q] ?? SEQ[q], u), pos: Pose = { flip: !!o.walk || bare, rot: o.held ? o.swing : 0, hang: o.held }, two = who === 'mahjong' && !!o.glad;
  if (o.cane && !o.held) art.thing(c, 'cane', x + 46, y, .29, { rot: o.walk ? Math.sin(t * 12) * .16 : .03 }); art.cel(c, who, st, at(st), x - (two ? 26 : 0), y, k, pos); if (two) art.cel(c, 'mahjong4', st, o.held ? Math.floor(u * 2.4) : at(st), x + 62, y, S.second![2] * .84 * (o.s ?? 1), pos);
};
/** Dora and Enzo: what each is doing now, as a frame. Every state has a loop of its own */
const CREW: Record<string, Seq> = {
  'dora idle': [[0, 1.3], [1, .7], [0, .6], [2, .13], [1, .5], [3, 1.4]], 'dora talk': [[0, .3], [1, .22], [2, .34], [1, .2], [3, .4]], 'dora write': [[0, .24], [1, .3], [2, .24], [0, .2], [1, .26], [3, .7]], 'dora worry': [[0, .3], [1, .22], [2, .34], [1, .22]], 'dora cheer': [[0, .13], [1, .1], [2, .24], [1, .08], [3, .2]], 'dora lantern': [[0, .7], [1, .7], [0, .7], [2, .7], [3, 1.3]], 'dora candle': [[0, 1.1], [1, .9], [2, .5], [0, .8], [3, 1.5]], 'dora laugh': [[0, .4], [1, .5], [0, .3], [2, .6]],
  'enzo idle': [[0, 1.4], [1, .7], [2, .13], [0, .9], [3, 1.1]], 'enzo fix': [[0, .22], [1, .18], [2, .3], [1, .12], [2, .3], [3, .5], [4, .6], [5, .3]], 'enzo listen': [[0, .7], [1, .8], [2, .7], [3, .6], [4, .8]], 'enzo ride': [[0, .16], [1, .3], [2, .5], [3, .3], [4, .4]], 'enzo note': [[0, .22], [1, .24], [0, .2], [1, .24], [2, .6], [3, .9]], 'enzo talk': [[0, .28], [1, .3], [2, .34]], 'enzo worry': [[1, .5], [2, .5]], 'enzo cheer': [[0, .13], [1, .1], [2, .24], [1, .08], [3, .2]], 'enzo torch': [[0, 1.3], [1, 1.2], [2, 1.3]],
};
export const crew = (w: 'dora' | 'enzo', st: string, t: number) => st === 'run' ? Math.floor(t * 12) : pick(CREW[`${w} ${st}`], t);
