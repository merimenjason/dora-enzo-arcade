import { base, family, houses, money, names, powers, upgrades, type Scope } from './estate-sale-catalogue.js';

export const VERSION = 1;
export const END = 35;
export const COLS = 5;
export const TRAY = 20;
export const WIDTH = 24;
export const SAVE_KEY = 'estate-sale-v1';
export type Phase = 'auction' | 'duel' | 'shop' | 'exorcist' | 'close' | 'won' | 'lost';
export type Piece = { id: number; grade: number; born: number; bonus: number; copy: boolean; serial: number };
export type Lot = {
  items: Piece[];
  opened: boolean;
  out: boolean;
  bid: number;
  limit: number;
  known: boolean;
  rival: number;
  read: number;
  theme: number;
};
export type Customer = {
  guest: number;
  likes: number;
  used: boolean;
  haggle: 'ready' | 'yes' | 'no';
  roll: number;
  rate: number;
};
export type Entry = { line: string; change: number; piece: number; at: number };
export type OfferPart = { line: string; amount: number; at: number };
export type Difficulty = 'story' | 'trade' | 'expert';
export type Data = {
  version: number;
  seed: number;
  rng: number;
  serial: number;
  difficulty: Difficulty;
  day: number;
  phase: Phase;
  cash: number;
  rent: number;
  shelf: (Piece | null)[];
  slots: number;
  sales: number;
  hammer: number;
  lenses: number;
  seen: number[];
  sold: number[];
  regulars: number[];
  taste: number[];
  auction: Lot[];
  duel: number;
  bluff: boolean;
  called: number;
  buyers: Customer[];
  opened: number;
  haunt: number;
  marks: number[];
  perks: number[];
  choices: number[];
  circuit: number;
  job: number;
  total: number;
  turnover: number;
  topSale: number;
  topChain: number;
  bought: number;
  spent: number;
  cashStart: number;
  logs: Entry[];
  pulse: Entry[];
  message: string;
  paid: number;
};
export type Action =
  | { type: 'inspect' | 'challenge' | 'haggle' | 'repair' | 'upgrade'; index: number }
  | { type: 'raise' | 'bluff' | 'trade' | 'fold' | 'skip' | 'close' | 'fine' | 'surrender' | 'next' | 'cash' }
  | { type: 'swap'; a: number; b: number }
  | { type: 'sell'; index: number; buyer: number };
export const week = (s: Data) => Math.floor((s.day - 1) / 5);
export const due = (s: Data) => s.day % 5 === 0;
export const rentFor = (w: number, difficulty: Difficulty) =>
  Math.round(
    ([410, 820, 1180, 1540, 1830, 2160, 2550][w] ?? 1280) * { story: 0.52, trade: 1, expert: 1.27 }[difficulty],
  );
export const perk = (s: Data, id: number) => s.perks.includes(id);
const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x));
function roll(s: Data, n: number) {
  s.rng = (Math.imul(s.rng, 1664525) + 1013904223) >>> 0;
  return Math.floor((s.rng / 4294967296) * n);
}
export const at = (s: Data, i: number) => i >= 0 && (i < s.slots || (i >= TRAY && i < WIDTH));
export const live = (s: Data) => s.shelf.slice(0, s.slots).flatMap((p, i) => (p ? [i] : []));
export function near(i: number, j: number) {
  return Math.abs((i % COLS) - (j % COLS)) + Math.abs(Math.floor(i / COLS) - Math.floor(j / COLS)) === 1;
}
const has = (s: Data, k: string) => live(s).filter((i) => powers[s.shelf[i]!.id].kind === k).length;
const kit = (s: Data, id: number, grade = 1, copy = false): Piece => ({
  id,
  grade,
  born: s.day,
  bonus: 0,
  copy,
  serial: ++s.serial,
});
function note(s: Data, line: string, change = 0, at = -1, piece = s.shelf[at]?.id ?? -1) {
  const entry = { line, change, piece, at };
  s.cash += change;
  s.pulse.push(entry);
  s.logs.push(entry);
  if (s.logs.length > 80) s.logs.shift();
}
function collect(s: Data, id: number) {
  if (!s.seen.includes(id)) s.seen.push(id);
}
export function value(s: Data, p: Piece) {
  const raw = base(p.id) * [0.46, 1, 1.42][p.grade] + p.bonus;
  return Math.round(raw * (p.copy && !perk(s, 9) ? 0.55 : 1));
}
export const threshold = (s: Data) => (perk(s, 7) ? 8 : 5);
export const fee = (s: Data) => 30 + 28 * s.haunt;
export const rivalNames: Record<number, string> = { 0: 'Felix Fox', 1: 'Dr Bill', 7: 'Count Lad' };
export const bidStep = (s: Data) => (week(s) < 3 ? 6 : 9);
export function auctionValue(s: Data, l: Lot) {
  return l.items.reduce((acc, p) => acc + value(s, p), 0);
}
export const tell = (s: Data, l: Lot) => {
  const d = l.limit - l.bid;
  return d <= bidStep(s) ? 'Paddle down' : d < 20 ? 'Sweating' : d < 35 ? 'Hesitating' : 'Very keen';
};
export const bluffPower = (s: Data) => 18 + (perk(s, 4) ? 22 : 0) + Math.min(s.called, 2) * -4;
export const wants = (rival: number) =>
  rival === 0 ? 'replicas' : rival === 1 ? 'mint originals' : 'scuffed pieces';
// One rival per lot. A trade-in ends the contest at the marked price less the credit.
// Offer the least valuable eligible item and show the exact piece before committing.
export function barter(s: Data, l: Lot) {
  const i = live(s)
    .filter((i) => {
      const p = s.shelf[i]!;
      return l.rival === 0 ? p.copy : l.rival === 1 ? !p.copy && p.grade === 2 : p.grade === 0;
    })
    .sort((a, b) => value(s, s.shelf[a]!) - value(s, s.shelf[b]!))[0];
  if (i === undefined) return null;
  const credit = Math.min(l.bid, Math.round(0.75 * value(s, s.shelf[i]!)));
  return { i, credit, price: l.bid - credit };
}
export const canBid = (s: Data, l: Lot) => !l.out && s.cash >= (barter(s, l)?.price ?? l.bid);
function lot(s: Data, ids: number[], rival: number): Lot {
  const w = week(s);
  const items = ids.map((id, j) =>
    kit(
      s,
      id,
      s.day === 1
        ? j === 2
          ? 0
          : 1
        : roll(s, 100) < (w === 2 && family(id) === 2 ? 60 : 24)
          ? 0
          : roll(s, 4) === 0
            ? 2
            : 1,
    ),
  );
  const price = items.reduce((sum, p) => sum + value(s, p), 0);
  const theme = family(ids[0]),
    read = Math.min(s.taste[theme], 6);
  const baseLine = Math.floor(price * (0.32 + roll(s, 8) * 0.01));
  const bid = Math.max(10, baseLine - (perk(s, 11) ? 12 : 0));
  const limit = Math.max(
    bid,
    bid +
      roll(s, 28) +
      7 +
      read * (rival === 0 ? 5 : 3) +
      (rival === 1 ? 6 : 0) -
      (has(s, 'broker') ? 12 : 0) +
      (s.difficulty === 'expert' ? 10 : 0),
  );
  return {
    items,
    rival,
    bid,
    limit: s.day === 1 ? bid + 7 : limit,
    theme,
    read,
    known: false,
    out: false,
    opened: false,
  };
}
function morning(s: Data) {
  s.phase = 'auction';
  s.auction = [];
  s.duel = -1;
  s.bluff = true;
  s.sales = 0;
  s.logs = [];
  s.pulse = [];
  s.paid = 0;
  s.spent = 0;
  s.circuit = 0;
  s.opened = 0;
  const w = week(s);
  s.cashStart = s.cash;
  s.hammer = 1 + Number(perk(s, 0)) + has(s, 'repair');
  s.rent = rentFor(w, s.difficulty);
  s.lenses = 1 + Number(perk(s, 2)) + has(s, 'finder');
  s.message =
    s.day === 1
      ? 'Three lockers, one paddle. Peek inside before you bid.'
      : 'One locker per day. Nobody gets change for a hunch.';
  if (s.day === 1) {
    s.auction = [lot(s, [2, 10, 9, 14], 0), lot(s, [3, 5, 12, 15], 1), lot(s, [4, 6, 7, 11], 7)];
  } else {
    // A weekly delivery carries the entire new collection across four days. Vary the route so
    // that an archivist still needs to inspect and bargain instead of memorising the first door.
    const cycle = (s.day - 1) % 5;
    const crate = roll(s, 3);
    for (let a = 0; a < 3; a++) {
      const ids: number[] = [];
      if (a === crate && cycle < 4) {
        for (let j = 0; j < 4; j++) ids.push(w * 16 + cycle * 4 + j);
      } else {
        const theme = a === 0 ? w : roll(s, w + 1);
        for (let j = 0; j < 4; j++) {
          const f = j < 2 ? theme : j === 2 ? w : roll(s, w + 1);
          let id = f * 16 + roll(s, 16);
          while (ids.includes(id)) id = f * 16 + ((id + 1) % 16);
          ids.push(id);
        }
      }
      s.auction.push(lot(s, ids, [0, 1, 7][(a + s.day) % 3]));
    }
  }
  const leads = [w, roll(s, w + 1), -1];
  if (perk(s, 1)) leads.push(roll(s, w + 1));
  const occupied = new Set<number>();
  s.buyers = leads.map((likes, i) => {
    let guest = likes < 0 ? 0 : likes + 1;
    while (occupied.has(guest)) guest = (guest % 7) + 1;
    occupied.add(guest);
    return {
      guest,
      likes,
      used: false,
      haggle: 'ready',
      roll: roll(s, 100),
      rate: i === 0 ? 135 : i === 1 ? 125 : i === 2 ? 100 : 115,
    };
  });
}
export function create(seed = 1, difficulty: Difficulty = 'trade'): Data {
  const s: Data = {
    version: VERSION,
    seed,
    rng: seed >>> 0,
    serial: 0,
    difficulty,
    day: 1,
    phase: 'auction',
    cash: difficulty === 'story' ? 230 : 155,
    rent: 0,
    shelf: Array(WIDTH).fill(null),
    slots: 10,
    sales: 0,
    hammer: 0,
    lenses: 0,
    seen: [],
    sold: [],
    regulars: Array(9).fill(0),
    taste: Array(7).fill(0),
    auction: [],
    duel: -1,
    bluff: true,
    called: 0,
    buyers: [],
    opened: 0,
    haunt: 0,
    marks: [],
    perks: [],
    choices: [],
    circuit: 0,
    job: 0,
    total: 0,
    turnover: 0,
    topSale: 0,
    topChain: 0,
    bought: 0,
    spent: 0,
    cashStart: 0,
    logs: [],
    pulse: [],
    message: '',
    paid: 0,
  };
  for (const [j, id] of [
    [0, 9],
    [1, 1],
    [4, 0],
  ]) {
    s.shelf[j] = kit(s, id);
    collect(s, id);
  }
  morning(s);
  return s;
}
function won(s: Data, l: Lot | null) {
  s.phase = 'shop';
  if (l) {
    l.items.forEach((p, j) => {
      s.shelf[TRAY + j] = p;
      collect(s, p.id);
    });
    s.spent = l.bid;
    s.bought++;
    note(s, 'Hammer price', -l.bid);
    s.taste = s.taste.map((v, n) => (n === l.theme ? Math.min(6, v + 2) : Math.max(0, v - 1)));
    s.message = 'Sold to the little lady in green! Four pieces on the tray.';
  } else {
    s.taste = s.taste.map((v) => Math.max(0, v - 1));
    note(s, 'Polishing the auctioneer’s gavel', 18);
    s.message = 'No purchase. We polished the gavel for $18. Surprisingly greasy.';
  }
  s.duel = -1;
}
function bid(s: Data, bluff: boolean) {
  const l = s.auction[s.duel];
  if (!l || l.out || s.cash < l.bid || (bluff && !s.bluff)) return;
  const effective = l.bid + (bluff ? bluffPower(s) : 0);
  if (bluff) s.bluff = false;
  if (effective >= l.limit) {
    won(s, l);
    return;
  }
  if (bluff) {
    s.called++;
    l.limit += 8;
    s.message = 'Bluff called. Your ears went pink. They’re willing to pay $8 more.';
  } else
    s.message = [
      'A little higher, velvet ears?',
      'I’ll bid until the clock grows tired.',
      'My heirs can worry about the bill.',
    ][roll(s, 3)];
  l.bid += bidStep(s);
  s.opened++;
}
function scope(s: Data, mode: Scope, index: number, customer?: Customer): number {
  const p = s.shelf[index]!;
  const others = live(s).filter((j) => j !== index);
  switch (mode) {
    case 'age':
      return clamp(s.day - p.born, 0, 5);
    case 'edge':
      return Number(index % COLS === 0 || index % COLS === COLS - 1 || index < COLS || index + COLS >= s.slots);
    case 'near':
      return others.filter((j) => near(index, j)).length;
    case 'alone':
      return Number(!others.some((j) => near(index, j)));
    case 'row':
      return others.filter((j) => Math.floor(j / COLS) === Math.floor(index / COLS)).length;
    case 'column':
      return others.filter((j) => j % COLS === index % COLS).length;
    case 'school':
      return others.filter((j) => family(s.shelf[j]!.id) === family(p.id)).length;
    case 'other':
      return others.filter((j) => family(s.shelf[j]!.id) !== family(p.id)).length;
    case 'copies':
      return live(s).filter((j) => s.shelf[j]!.copy).length;
    case 'mint':
      return live(s).filter((j) => s.shelf[j]!.grade === 2).length;
    case 'empty':
      return s.slots - live(s).length;
    case 'unique':
      return new Set(live(s).map((j) => family(s.shelf[j]!.id))).size;
    case 'haunt':
      return s.haunt;
    case 'loyal':
      return Math.min(6, s.regulars[customer?.guest ?? 0]);
    case 'sales':
      return s.sales + 1;
    case 'first':
      return Number(!s.sales);
  }
}
export function haggleChance(s: Data, b: Customer) {
  return Math.min(95, 48 + Math.min(24, s.regulars[b.guest] * 4) + 20 * has(s, 'luck') + (b.likes < 0 ? 10 : 0));
}
export function offer(s: Data, index: number, buyer: number) {
  const p = s.shelf[index],
    b = s.buyers[buyer],
    parts: OfferPart[] = [];
  const add = (line: string, amount: number, at = -1) => {
    if (amount) parts.push({ line, amount, at });
  };
  const total = () => parts.reduce((n, c) => n + c.amount, 0);
  if (!at(s, index) || !p || !b || b.used) return { parts, amount: 0, ghosts: 0, match: false };
  const item = powers[p.id],
    ticket = value(s, p),
    f = family(p.id);
  const match = b.likes === f;
  add('Ticket', ticket, index);
  add(
    match ? 'Collector’s premium' : 'Wrong collection',
    match
      ? Math.round((ticket * (b.rate - 100)) / 100) + (perk(s, 8) ? 12 : 0)
      : b.likes < 0
        ? 0
        : -Math.round(ticket * 0.16),
  );
  if (b.haggle === 'yes') add('Enzo’s patter', Math.round(ticket * 0.3) + (perk(s, 3) ? 12 : 0));
  if (b.haggle === 'no') add('Unconvinced', -Math.round(ticket * 0.22));
  const active = index < s.slots;
  if (active && item.kind === 'price') add(names[p.id], scope(s, item.scope, index, b) * item.rate, index);
  if (active && item.kind === 'mirror' && index % COLS && s.shelf[index - 1])
    add('Reflection', base(s.shelf[index - 1]!.id), index - 1);
  if (active && week(s) === 1 && f === 1 && live(s).some((i) => near(index, i) && family(s.shelf[i]!.id) === 1))
    add('Dining set', 15);
  if (week(s) === 6 && f === 6) add('Séance', 30);
  let ghost = -1,
    ghosts = week(s) === 6 && f === 6 ? 1 : 0;
  for (const i of live(s)) {
    if (i === index) continue;
    const q = s.shelf[i]!,
      r = powers[q.id];
    if (r.kind === 'market' && match) add(names[q.id], 12, i);
    if (r.kind === 'sold') add(names[q.id], scope(s, r.scope, i, b) * r.rate, i);
    if (r.kind === 'ghost') ghost = i;
    if (r.kind === 'spook') {
      ghosts++;
      add(names[q.id], 20, i);
    }
    if (!active || r.kind !== 'buff') continue;
    const yes =
      r.scope === 'row'
        ? Math.floor(i / COLS) === Math.floor(index / COLS)
        : r.scope === 'column'
          ? i % COLS === index % COLS
          : r.scope === 'near'
            ? near(i, index)
            : r.scope === 'school'
              ? family(q.id) === f
              : r.scope === 'copies'
                ? p.copy
                : p.grade === 2;
    if (yes) add(names[q.id], r.rate, i);
  }
  if (ghost >= 0) {
    add('Double charge', total(), ghost);
    ghosts += 2;
  }
  return { parts, amount: total(), ghosts, match };
}
function repair(s: Data, j: number, from: number) {
  const p = s.shelf[j];
  if (!p || p.grade === 2) return;
  if (week(s) === 2 && family(p.id) === 2 && p.grade === 0) p.bonus += 15;
  p.grade = 2;
  note(s, names[p.id] + ' restored', 0, from, p.id);
}
function spawn(s: Data, id: number, from: number, to?: number) {
  const j = to ?? s.shelf.findIndex((p, i) => !p && i < s.slots);
  if (j < 0 || s.shelf[j]) return;
  const p = kit(s, id, to === undefined ? 1 : 0, true);
  s.shelf[j] = p;
  collect(s, id);
  note(s, 'Printed ' + names[id], 0, from, id);
}
function payoff(s: Data, i: number) {
  if (!s.shelf[i]) return 0;
  const r = powers[s.shelf[i]!.id];
  if (r.kind === 'mid') return scope(s, r.scope, i) * r.rate;
  if (r.kind === 'vault') return clamp(Math.floor(0.02 * s.cash), 0, 12);
  return 0;
}
function grow(s: Data, j: number, n: number) {
  const p = s.shelf[j];
  if (p && p.bonus < 98) {
    p.bonus = Math.min(98, p.bonus + n);
    note(s, names[p.id] + ' grew', 0, j);
  }
}
// Snapshot identifiers, then look up the current position. A shop wheel can move a piece
// before its turn. A newly created replica cannot activate until the next chime.
function midnight(s: Data) {
  s.circuit++;
  const queue = live(s).map((i) => s.shelf[i]!.serial);
  for (const serial of queue) {
    const i = s.shelf.findIndex((p) => p?.serial === serial);
    if (i === -1 || i >= s.slots) continue;
    const p = s.shelf[i]!,
      r = powers[p.id],
      left = i % COLS > 0 ? s.shelf[i - 1] : null,
      right = i % COLS < 4 && i + 1 < s.slots ? s.shelf[i + 1] : null;
    if (week(s) === 4 && family(p.id) === 4) grow(s, i, 4);
    const cash = r.kind === 'repeat' ? (left ? payoff(s, i - 1) : 0) : payoff(s, i);
    if (cash) note(s, names[p.id], cash, i);
    switch (r.kind) {
      case 'copy':
        if (left && !left.copy) spawn(s, left.id, i);
        break;
      case 'birth':
        spawn(s, r.spawn, i);
        break;
      case 'mend':
        if (right) repair(s, i + 1, i);
        break;
      case 'restore':
        if (i >= COLS) repair(s, i - COLS, i);
        break;
      case 'bless':
        for (const j of live(s)) if (near(i, j)) grow(s, j, 3);
        break;
      case 'age':
        grow(s, i, 7);
        break;
      case 'turn':
        if (i % COLS > 0 && i % COLS < 4 && i + 1 < s.slots) {
          s.shelf[i - 1] = right;
          s.shelf[i + 1] = left;
          note(s, 'Swapped neighbours', 0, i);
        }
        break;
      case 'reverse':
        if (right?.copy) {
          right.copy = false;
          right.grade = 2;
          s.haunt++;
          note(s, 'Replica wound back to life', 0, i);
        }
        break;
      case 'feed':
      case 'sweep': {
        const j = live(s)
          .filter((j) => j !== i && s.shelf[j]!.copy)
          .sort((a, b) => distance(i, a) - distance(i, b))[0];
        if (j === undefined) break;
        const q = s.shelf[j]!;
        s.shelf[j] = null;
        if (r.kind === 'sweep') note(s, 'Cleared ' + names[q.id], Math.round(value(s, q) / 2), i, q.id);
        else if (s.slots < maxSlots(s)) {
          s.slots++;
          note(s, 'Ate ' + names[q.id] + ' · new slot', 0, i, q.id);
        } else note(s, 'Ate ' + names[q.id], 20, i, q.id);
        break;
      }
    }
  }
}
function distance(i: number, j: number) {
  return Math.abs((i % COLS) - (j % COLS)) + Math.abs(Math.floor(i / COLS) - Math.floor(j / COLS));
}
function sell(s: Data, index: number, buyer: number) {
  const q = offer(s, index, buyer),
    p = s.shelf[index],
    b = s.buyers[buyer];
  if (!p || !q.amount) return;
  const r = powers[p.id],
    f = family(p.id),
    display = index < s.slots;
  const rings =
    Number(has(s, 'clock') > 0 || (week(s) === 3 && f === 3 && display)) + Number(display && r.kind === 'hour');
  note(s, names[p.id] + ' sold', q.amount, index);
  for (const part of q.parts)
    if (part.at !== index && part.at >= 0) note(s, part.line + ' +' + money(part.amount), 0, part.at);
  s.shelf[index] = null;
  if (display && r.kind === 'duplicate' && index % COLS && s.shelf[index - 1])
    spawn(s, s.shelf[index - 1]!.id, index, index);
  if (r.kind === 'cure') s.haunt = Math.max(0, s.haunt - 3);
  s.haunt += q.ghosts;
  s.sales++;
  s.total++;
  s.turnover += q.amount;
  s.topSale = Math.max(s.topSale, q.amount);
  s.regulars[b.guest]++;
  b.used = true;
  if (!s.sold.includes(p.id)) s.sold.push(p.id);
  if (!p.copy && q.match && p.grade === 2 && week(s) === f) s.job++;
  for (let n = 0; n < rings; n++) midnight(s);
  s.topChain = Math.max(s.topChain, s.pulse.length);
  s.message = rings
    ? 'The cuckoo says it’s midnight. Again.'
    : q.ghosts
      ? 'A second receipt, addressed to the departed.'
      : q.match
        ? houses[b.guest - 1].pitch
        : 'It was in excellent condition when it left.';
}
export const trayValue = (s: Data) => {
  let special = week(s) === 5;
  return s.shelf.slice(TRAY).reduce((n, p) => {
    if (!p) return n;
    const full = special && family(p.id) === 5;
    if (full) special = false;
    return n + Math.round(value(s, p) * (full ? 1 : perk(s, 10) ? 0.65 : 0.25));
  }, 0);
};
export function sacrifice(s: Data) {
  return live(s).sort((a, b) => value(s, s.shelf[b]!) - value(s, s.shelf[a]!))[0] ?? -1;
}
function closing(s: Data) {
  const tray = trayValue(s);
  if (tray) note(s, 'Truck clearance', tray);
  s.shelf.fill(null, TRAY);
  for (let n = 0; n < (perk(s, 5) ? 2 : 1); n++) midnight(s);
  s.haunt = Math.max(0, s.haunt - has(s, 'ward'));
  if (s.haunt >= threshold(s) && !has(s, 'pass')) {
    s.phase = 'exorcist';
    s.message = 'Please present the haunted articles. No, your assistant may stay.';
  } else finish(s);
}
function finish(s: Data) {
  s.phase = 'close';
  if (!due(s)) return;
  if (s.job >= 3) {
    s.marks.push(week(s));
    note(s, 'Guild badge', 80);
  }
  if (s.cash < s.rent) {
    s.phase = 'lost';
    return;
  }
  s.paid = s.rent;
  note(s, 'Rent paid', -s.rent);
  if (s.day === END) {
    s.phase = 'won';
    return;
  }
  s.slots = Math.min(TRAY, s.slots + 1);
  const options = upgrades.map((_, i) => i).filter((i) => !perk(s, i));
  s.choices = Array.from({ length: 3 }, () => options.splice(roll(s, options.length), 1)[0]);
}
function advance(s: Data) {
  if (due(s)) s.job = 0;
  s.day++;
  s.choices = [];
  morning(s);
}
// All operations return a new state. This doubles as the preview engine and keeps UI undo
// from changing RNG, uncovering new lots or manufacturing free haggles.
export function step(data: Data, a: Action): Data {
  const s = structuredClone(data);
  s.pulse = [];
  if (s.phase === 'auction') {
    if (a.type === 'skip') {
      won(s, null);
      return s;
    }
    if (a.type !== 'challenge' && a.type !== 'inspect') return data;
    const l = s.auction[a.index];
    if (!l || l.out) return data;
    if (a.type === 'inspect') {
      if (!s.lenses || l.known) return data;
      s.lenses--;
      l.known = true;
      l.items.forEach((p) => collect(s, p.id));
      s.message = 'Enzo has marked the grade and ticket value of every piece.';
    } else {
      if (!canBid(s, l)) return data;
      s.phase = 'duel';
      s.duel = a.index;
      l.opened = true;
      s.message = l.read
        ? 'Word is you collect ' + houses[l.theme].school.toLowerCase() + '. I just raised my limit.'
        : 'Going once. Going twice…';
    }
  } else if (s.phase === 'duel') {
    if (a.type === 'raise' || a.type === 'bluff') bid(s, a.type === 'bluff');
    else if (a.type === 'trade') {
      const lot = s.auction[s.duel],
        deal = barter(s, lot);
      if (!deal || deal.price > s.cash) return data;
      note(s, 'Bartered ' + names[s.shelf[deal.i]!.id], 0, deal.i);
      s.shelf[deal.i] = null;
      lot.bid = deal.price;
      won(s, lot);
    } else if (a.type === 'fold') {
      s.auction[s.duel].out = true;
      s.phase = 'auction';
      s.duel = -1;
      s.message = 'They can keep it. We have standards.';
    } else return data;
  } else if (s.phase === 'shop') {
    if (a.type === 'sell') sell(s, a.index, a.buyer);
    else if (a.type === 'swap') {
      if (!at(s, a.a) || !at(s, a.b) || !Number.isInteger(a.a) || !Number.isInteger(a.b) || a.a === a.b)
        return data;
      [s.shelf[a.a], s.shelf[a.b]] = [s.shelf[a.b], s.shelf[a.a]];
    } else if (a.type === 'repair') {
      const p = s.shelf[a.index];
      if (!s.hammer || !p || p.grade === 2) return data;
      repair(s, a.index, a.index);
      s.hammer--;
      s.message = 'Mint condition. Not a hint of actual mint.';
    } else if (a.type === 'haggle') {
      const b = s.buyers[a.index];
      if (!b || b.used || b.haggle !== 'ready') return data;
      b.haggle = b.roll < haggleChance(s, b) ? 'yes' : 'no';
      s.message =
        b.haggle === 'yes'
          ? 'They’ve fallen for the velvet voice. +30% of ticket.'
          : 'That went badly. −22% of ticket for this customer.';
    } else if (a.type === 'close') closing(s);
    else return data;
  } else if (s.phase === 'exorcist') {
    const sacrificeAt = sacrifice(s);
    if (a.type === 'fine') note(s, 'Removal of departed tenants', -fee(s));
    else if (a.type === 'surrender' && sacrificeAt >= 0) {
      note(s, 'Impounded ' + names[s.shelf[sacrificeAt]!.id], 0, sacrificeAt);
      s.shelf[sacrificeAt] = null;
    } else return data;
    s.haunt = 0;
    finish(s);
  } else if (s.phase === 'close') {
    if (a.type === 'next' && !due(s)) advance(s);
    else if (due(s)) {
      if (a.type === 'cash') note(s, 'Cash instead of a perk', 100);
      else if (a.type === 'upgrade' && s.choices.includes(a.index)) {
        s.perks.push(a.index);
        if (a.index === 6) {
          if (s.slots === TRAY) note(s, 'Expansion rebate', 140);
          else s.slots = Math.min(TRAY, s.slots + 2);
        }
      } else return data;
      advance(s);
    } else return data;
  } else return data;
  return s;
}
export function valid(x: unknown): x is Data {
  if (!x || typeof x !== 'object') return false;
  const s = x as Data;
  const inRange = (v: number, start: number, end: number) => Number.isInteger(v) && v >= start && v <= end;
  const item = (p: Piece) =>
    !!p &&
    inRange(p.id, 0, names.length - 1) &&
    inRange(p.grade, 0, 2) &&
    Number.isInteger(p.serial) &&
    Number.isFinite(p.bonus);
  const events = (e: Entry[]) =>
    Array.isArray(e) && e.every((row) => typeof row?.line === 'string' && Number.isFinite(row.change));
  return (
    s.version === VERSION &&
    ['story', 'trade', 'expert'].includes(s.difficulty) &&
    [
      s.seed,
      s.rng,
      s.serial,
      s.slots,
      s.sales,
      s.hammer,
      s.lenses,
      s.rent,
      s.haunt,
      s.cash,
      s.topSale,
      s.turnover,
      s.topChain,
      s.job,
      s.total,
      s.cashStart,
    ].every(Number.isFinite) &&
    inRange(s.slots, 10, TRAY) &&
    Number.isInteger(s.day) &&
    s.day >= 1 &&
    s.day <= END &&
    ['auction', 'duel', 'shop', 'exorcist', 'close', 'won', 'lost'].includes(s.phase) &&
    Array.isArray(s.shelf) &&
    s.shelf.length === WIDTH &&
    s.shelf.every((p) => p === null || item(p)) &&
    (s.phase !== 'duel' || inRange(s.duel, 0, 2)) &&
    Array.isArray(s.auction) &&
    s.auction.length === 3 &&
    s.auction.every(
      (l) =>
        Array.isArray(l?.items) &&
        l.items.length === 4 &&
        l.items.every(item) &&
        inRange(l.theme, 0, 6) &&
        Number.isFinite(l.bid) &&
        Number.isFinite(l.limit),
    ) &&
    Array.isArray(s.buyers) &&
    inRange(s.buyers.length, 3, 4) &&
    s.buyers.every((b) => inRange(b?.guest, 0, 7) && inRange(b.likes, -1, 6)) &&
    Array.isArray(s.regulars) &&
    s.regulars.length === 9 &&
    Array.isArray(s.taste) &&
    s.taste.length === 7 &&
    Array.isArray(s.marks) &&
    Array.isArray(s.sold) &&
    Array.isArray(s.perks) &&
    s.perks.every((i) => inRange(i, 0, upgrades.length - 1)) &&
    Array.isArray(s.seen) &&
    Array.isArray(s.choices) &&
    s.choices.every((i) => inRange(i, 0, upgrades.length - 1)) &&
    events(s.logs) &&
    events(s.pulse)
  );
}

export const maxSlots = (s: Data) => Math.min(TRAY, 11 + week(s) * 2 + Number(perk(s, 6)) * 2);
