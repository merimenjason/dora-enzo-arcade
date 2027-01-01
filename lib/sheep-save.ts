// Definitely Not Sheep: what is kept between visits: how far up the mountain, how many came along, wool, and what it has bought. A
// damaged save starts fresh, without a word.
import { FLOOR } from './sheep-game.js';
import { MANY } from './sheep-high.js';
import { PLACES } from './sheep-places.js';
import { PLAIN, type Gear } from './sheep-road.js';

export const KEY = 'definitely-not-sheep-1';
export interface Save {
  sound: boolean;
  shake: boolean;
  /** the furthest place she may start at, 1 to 10 */ far: number;
  /** with how many she starts there: from[1] is always the smallest flock */ from: number[];
  /** wool in the purse, and what has paid in each place, and how much: nothing pays twice */ wool: number;
  paid: Record<string, number>[];
  /** how many are still hidden in each place that has been done; 0 = found */ hid: number[];
  /** seconds each place has taken, the first time */ secs: number[];
  /** been all the way: from then on everybody comes along, wherever she goes */ home: boolean;
  /** bought */ got: string[];
  hat: number;
}
export interface Ware {
  id: string;
  name: string;
  what: string;
  cost: number;
  /** a hat: which one */ hat?: number;
  /** not to be had before this place has been reached */ from?: number;
}
/** One can be paid for after each place by whoever eats little on the way; the last ones are for those who look round */
export const WARES: Ware[] = [
  { id: 'straw', name: 'Straw hat', what: 'Every beast wears it. It does nothing at all', cost: 20, hat: 1 },
  { id: 'horns', name: 'Brass horns', what: 'Every door to ram takes a fifth fewer sheep', cost: 25 },
  { id: 'collar', name: 'Bell collar', what: 'A baa carries half as far again', cost: 40, from: 2 },
  { id: 'top', name: 'Top hat', what: 'For meeting important wolves', cost: 45, hat: 2 },
  { id: 'rattle', name: 'Rattle', what: 'The snake strikes a third further', cost: 50, from: 3 },
  { id: 'cap', name: 'Nightcap', what: 'It keeps two ears warm. Which two is up to you', cost: 45, hat: 3, from: 4 },
  { id: 'wings', name: 'Longer wings', what: 'The crane flies a third further', cost: 60, from: 5 },
  { id: 'shoes', name: 'Iron shoes', what: 'A charge goes on through three things in a row', cost: 75, from: 6 },
  { id: 'lantern', name: 'Lantern nose', what: 'Whoever grazes near the snake follows it', cost: 90, from: 7 },
  { id: 'bells', name: 'Second bell', what: 'A baa calls everybody within earshot to you', cost: 120, from: 8 },
  { id: 'wreath', name: 'Flower wreath', what: 'Wolves find it hard to be rude to flowers', cost: 80, hat: 4 },
  { id: 'crown', name: 'Crown', what: 'Somebody has to be king of the mountain', cost: 150, hat: 5 },
];
export const blank = (): Save => ({ sound: true, shake: true, far: 1, from: [0, FLOOR], wool: 0, paid: [], hid: [], secs: [], home: false, got: [], hat: 0 });
const int = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : d);
/** as many as she may bring to any place */
export const MOST = 2400;
export function read(text: string | null): Save {
  const s = blank();
  try {
    const o = JSON.parse(text ?? '{}') as Record<string, unknown>;
    if (!o || typeof o !== 'object') return s;
    s.sound = o.sound !== false;
    s.shake = o.shake !== false;
    s.far = int(o.far, 1, 10, 1);
    s.wool = int(o.wool, 0, 9999, 0);
    if (Array.isArray(o.from)) for (let i = 2; i <= s.far; i++) s.from[i] = int(o.from[i], FLOOR, MOST, FLOOR);
    for (let i = 2; i <= s.far; i++) s.from[i] ??= FLOOR;
    s.home = o.home === true && s.far === 10;
    if (s.home && Array.isArray(o.from)) s.from[1] = int(o.from[1], FLOOR, MOST, FLOOR);
    for (let i = 1; i <= 10; i++) {
      const q = Array.isArray(o.paid) ? (o.paid[i] as Record<string, unknown> | null) : null;
      if (q && typeof q === 'object') s.paid[i] = Object.fromEntries(Object.entries(q).filter(([k]) => /^[a-z]+\d*$/.test(k)).slice(0, 40).map(([k, v]) => [k, int(v, 0, 99, 0)]));
      if (Array.isArray(o.secs) && typeof o.secs[i] === 'number') s.secs[i] = int(o.secs[i], 0, 35999, 0);
      if (Array.isArray(o.hid) && typeof o.hid[i] === 'number') s.hid[i] = int(o.hid[i], 0, 999, 0);
    }
    if (Array.isArray(o.got)) s.got = WARES.map((w) => w.id).filter((id) => (o.got as unknown[]).includes(id));
    s.hat = WARES.some((w) => w.hat === o.hat && s.got.includes(w.id)) ? (o.hat as number) : 0;
  } catch {
    return blank();
  }
  return s;
}
export const gearOf = (s: Save): Gear => ({ ...PLAIN, horns: s.got.includes('horns'), collar: s.got.includes('collar'), rattle: s.got.includes('rattle'), wings: s.got.includes('wings'), shoes: s.got.includes('shoes'), lantern: s.got.includes('lantern'), bells: s.got.includes('bells'), hat: s.hat });
/** so many more come when she calls everybody: nobody before they have all been home */
export const everybody = (s: Save, id = 1) => (!s.home ? 0 : FULL.includes(id) ? MANY / 2 : MANY);
/** where the picture has enough to do already: the camp, the slope and the castle */
const FULL = [4, 8, 9];
/** how many beasts she has by now: she keeps them, wherever she goes back to */
export const beasts = (s: Save) => PLACES.slice(1, Math.min(s.far, PLACES.length - 1) + 1).reduce((n, q) => Math.max(n, q.kinds), 1);
/** the hidden flock of a place: where, how many, and which beast gets there (1 = the snake, 2 = the crane) */
export function hidden(id: number): { where: string; n: number; needs: number } | null {
  const L = PLACES[id]?.flocks(PLACES[id].field()) ?? [],
    q = L.find((o) => o.hid) ?? L.find((o) => o.later);
  return q ? { where: q.where, n: q.n, needs: q.crack === undefined ? 2 : 1 } : null;
}
/** the next door to ram, from this place on: where it is and what it takes. None ahead = null */
export function nextDoor(at: number): { id: number; need: number } | null {
  for (let i = Math.max(1, at); i < PLACES.length; i++) {
    const q = PLACES[i],
      f = q.field(),
      o = f.doors.find((d) => d.how === 'ram' && d.need) ?? (f.gate.how === 'ram' && f.gate.need ? f.gate : null);
    if (o) return { id: i, need: o.need };
  }
  return null;
}
/** a place is done: so many came out, so much new wool, and so many are still hidden there */
export function finish(s: Save, id: number, n: number, road: { wool: number; paid: Record<string, number> }, floor: number, hid: number, secs = 0): number {
  s.paid[id] = { ...road.paid };
  s.wool += road.wool;
  s.hid[id] = Math.min(hid, s.hid[id] ?? hid);
  s.secs[id] ??= Math.round(secs);
  if (id < 10) {
    s.far = Math.max(s.far, id + 1);
    s.from[id + 1] = Math.max(s.from[id + 1] ?? 0, n, floor);
  }
  // from the last one everybody goes everywhere
  else {
    s.home = true;
    for (let i = 1; i <= 10; i++) s.from[i] = Math.min(MOST, Math.max(s.from[i] ?? 0, n));
  }
  return road.wool;
}
/** all of it, in words; nothing if some of it was never measured */
export function took(s: Save): string {
  const n = Array.from({ length: 10 }, (_, i) => s.secs[i + 1] ?? 0);
  if (n.some((v) => !v)) return '';
  const m = Math.max(1, Math.round(n.reduce((a, b) => a + b, 0) / 60)),
    h = Math.floor(m / 60);
  return h ? `${h} h ${m % 60} min` : `${m} min`;
}
/** not here yet: its place has not been reached, or is not built */
export const late = (s: Save, w: Ware) => (w.from ?? 0) > Math.min(s.far, PLACES.length - 1);
/** buys it, or puts a hat on or off */
export function buy(s: Save, id: string): boolean {
  const w = WARES.find((q) => q.id === id);
  if (!w || late(s, w)) return false;
  if (s.got.includes(id)) {
    if (w.hat) s.hat = s.hat === w.hat ? 0 : w.hat;
    return !!w.hat;
  }
  if (s.wool < w.cost) return false;
  s.wool -= w.cost;
  s.got.push(id);
  if (w.hat) s.hat = w.hat;
  return true;
}
