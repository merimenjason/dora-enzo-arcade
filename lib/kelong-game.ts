// King of the Kelong. All positions, telegraphs and hit tests share the logical 1280 × 720 water plane.
import { coast, type Move, moveName } from './kelong-logbook.js';
export { menus, reserve, plate, specials, serve } from './kelong-supper.js';
export { sail, advancePassage, build } from './kelong-passage.js';
export type Point = { x: number; y: number };
export type Keys = {
  x?: number;
  y?: number;
  strike?: boolean;
  line?: boolean;
  vault?: boolean;
  skill?: boolean;
  meal?: boolean;
  use?: boolean;
};
export type Fx = Point & {
  kind: 'hit' | 'coin' | 'warning' | 'splash' | 'great' | 'ouch' | 'flash' | 'guard';
  text: string;
  life: number;
  age: number;
  size: number;
};
export type Hazard = Point & {
  dx: number;
  dy: number;
  r: number;
  ttl: number;
  delay: number;
  damage: number;
  kind: 'ink' | 'bolt' | 'bomb';
};
export type RecordRow = { frames: number; stars: number; weapons: number; plates: number };
export interface Save {
  orders: number[];
  seen: boolean[];
  records: number[];
  built: boolean[];
  catch: number;
  trophies: number[];
  weapon: number;
  levels: number[];
  coins: number;
  parts: number;
  hearts: number;
  // Bit 1 = loose trophy recovered. Bit 2 = pact sworn.
  gifts: number[];
  armour: number;
  pact: number;
  chart: number;
  best: RecordRow[];
  bottles: boolean[];
  failures: number;
  hunts: number;
  easy: boolean;
  muted: boolean;
  quiet: boolean;
  music: boolean;
  tutorial: boolean;
}
export const STORAGE = 'kelong-king-v1';
export const FPS = 60;
export const floor = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const pos = (x: number, y: number) => ({ x, y });
const { PI, sin, cos } = Math;
const tau = 2 * Math.PI;
function bound(p: Point) {
  p.x = floor(p.x, 95, 1185);
  p.y = floor(p.y, 168, 624);
}
function approach(p: Point, dest: Point, speed: number) {
  const d = Math.max(0.01, distance(p, dest)),
    v = Math.min(d, speed) / d;
  p.x += (dest.x - p.x) * v;
  p.y += (dest.y - p.y) * v;
}
export const nameOf = (id: number) => coast[id % 8].ground;
export const tierOf = (id: number) => Math.floor(id / 8);
export function clock(frames: number) {
  const secs = Math.floor(frames / FPS);
  return Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0');
}
export function fresh(): Save {
  return {
    orders: [0, 0, 0, 0],
    seen: Array(24).fill(false),
    records: Array(24).fill(0),
    built: Array(4).fill(false),
    catch: 0,
    trophies: Array(24).fill(0),
    weapon: 0,
    levels: [0, 0, 0],
    coins: 0,
    parts: 0,
    hearts: 0,
    gifts: Array(8).fill(0),
    armour: -1,
    pact: -1,
    chart: 0,
    best: Array.from({ length: 24 }, () => ({ frames: 0, stars: 0, weapons: 0, plates: 0 })),
    bottles: Array(16).fill(false),
    failures: 0,
    hunts: 0,
    easy: false,
    muted: false,
    quiet: false,
    music: true,
    tutorial: true,
  };
}
export function readSave(raw: string | null): Save {
  const s = fresh();
  try {
    const data = JSON.parse(raw || 'null');
    if (!data || typeof data !== 'object') return s;
    const n = (v: unknown, m: number, low = 0) =>
      typeof v === 'number' && Number.isSafeInteger(v) ? floor(v, low, m) : low;
    s.orders = s.orders.map((_, i) => n(data.orders?.[i], 99999999));
    s.seen = s.seen.map((_, i) => data.seen?.[i] === true);
    s.built = s.built.map((_, i) => data.built?.[i] === true);
    s.records = s.records.map((_, i) => n(data.records?.[i], 999));
    s.catch = n(data.catch, 999999);
    s.trophies = s.trophies.map((_, i) => n(data.trophies?.[i], 3));
    s.levels = s.levels.map((_, i) => n(data.levels?.[i], 6));
    s.coins = n(data.coins, 999999);
    s.parts = n(data.parts, 999999);
    s.hearts = n(data.hearts, 5);
    s.weapon = n(data.weapon, 2);
    s.gifts = s.gifts.map((_, i) => n(data.gifts?.[i], 3));
    const a = n(data.armour, 7, -1),
      b = n(data.pact, 7, -1);
    if (s.gifts[a] & 1) s.armour = a;
    if (s.gifts[b] & 2) s.pact = b;
    s.chart = n(data.chart, 23);
    s.failures = n(data.failures, 999999);
    s.hunts = n(data.hunts, 999999);
    s.best = s.best.map((_, i) => {
      const r = data.best?.[i];
      return {
        frames: n(r?.frames, 9999999),
        stars: n(r?.stars, 3),
        weapons: n(r?.weapons, 7),
        plates: n(r?.plates, 999),
      };
    });
    s.bottles = s.bottles.map((_, i) => data.bottles?.[i] === true);
    for (const key of ['easy', 'muted', 'quiet', 'music', 'tutorial'] as const)
      if (typeof data[key] === 'boolean') s[key] = data[key];
    if (!open(s, s.chart)) s.chart = 0;
  } catch {
    return fresh();
  }
  return s;
}
export const cleared = (s: Save, id: number) => !!s.best[id]?.stars;
export const stamps = (s: Save) => s.best.slice(0, 16).filter((r) => r.stars > 0).length;
export function open(s: Save, id: number) {
  if (id < 0 || id >= 24 || !Number.isInteger(id)) return false;
  const i = id % 8;
  if (id >= 16) return cleared(s, 8 + i);
  if (id >= 8) return cleared(s, i);
  return i === 0 || (cleared(s, i - 1) && cleared(s, i + 7));
}
export function recommended(s: Save) {
  for (let i = 0; i < 8; i++) for (const id of [i, i + 8]) if (!cleared(s, id)) return id;
  for (let i = 16; i < 24; i++) if (!cleared(s, i)) return i;
  return s.chart;
}
export const upgradeCost = (s: Save, n: number) => {
  const v = n === 3 ? s.hearts : s.levels[n];
  return { coins: 4 + v * 3, parts: 2 + v, max: v >= (n === 3 ? 5 : 6) };
};
export function improve(s: Save, n: number) {
  if (!Number.isInteger(n) || n < 0 || n > 3) return false;
  const c = upgradeCost(s, n);
  if (c.max || s.coins < c.coins || s.parts < c.parts) return false;
  s.coins -= c.coins;
  s.parts -= c.parts;
  if (n === 3) s.hearts++;
  else s.levels[n]++;
  return true;
}
export function equip(s: Save, n: number, gift: 1 | 2) {
  if (!(s.gifts[n] & gift)) return;
  const slot = gift === 1 ? 'armour' : 'pact';
  s[slot] = s[slot] === n ? -1 : n;
}
export function create(s: Save, id: number) {
  if (!open(s, id)) id = recommended(s);
  const i = id % 8,
    tier = tierOf(id);
  const health = 120 + 14 * s.hearts + (s.armour === 6 ? 35 : 0);
  const hp = Math.round((960 + i * 225 + tier * 530) * (tier === 2 ? 1.2 : 1) * (s.easy ? 0.72 : 1));
  const high = tier === 1;
  const order = high ? coast[i].night : coast[i].attacks;
  return {
    id,
    i,
    tier,
    s,
    easy: s.easy,
    recipes: [] as number[],
    stage: 0,
    clears: 0,
    rite: null as Rite | null,
    t: 0,
    frames: 0,
    mode: 'coast' as 'coast' | 'hunt' | 'won' | 'lost' | 'landed',
    gate: -1,
    choice: 0,
    log: '',
    logLife: 0,
    notice: '',
    reward: { coins: 0, parts: 0, stars: 0, first: false },
    p: {
      ...pos(293, 404),
      health,
      max: health,
      vx: 1,
      vy: 0,
      face: 1,
      walk: 0,
      charge: 0,
      slash: 0,
      cool: 0,
      meal: 2 + Number(s.built[1]) + (s.pact === 7 ? 1 : 0) - (tier === 2 ? 1 : 0),
      tech: s.pact === 0 ? 100 : s.built[2] ? 60 : 35,
      vault: 0,
      rest: 0,
      inv: 0,
      guard: 0,
      fast: 0,
      combo: 0,
      comboLife: 0,
      skill: 0,
      weapon: s.weapon,
      buckle: s.armour === 6 && s.pact === 6,
      aero: 0,
      stun: 0,
    },
    e: { ...pos(186, 452), rescues: tier === 2 && !s.built[3] ? 0 : 1, run: 0, face: 1, cast: 0 },
    b: {
      ...pos(852, 407),
      hp,
      max: hp,
      phase: 'watch' as 'watch' | 'stalk' | 'tell' | 'active' | 'rest' | 'down',
      timer: 0,
      duration: 0,
      idx: 0,
      move: order[0],
      aim: pos(0, 0),
      from: pos(0, 0),
      face: -1,
      hit: 0,
      broken: 0,
      raged: false,
      avoided: false,
    },
    controls: {} as Keys,
    line: { post: -1, tension: 0, wait: 0 },
    net: null as (Point & { life: number }) | null,
    posts: high ? [pos(195, 560), pos(615, 195), pos(1048, 555)] : [pos(204, 202), pos(578, 563), pos(1079, 219)],
    boat: pos(132, 399),
    bell: pos(591, 355),
    chest: pos(968, high ? 249 : 550),
    fx: [] as Fx[],
    shots: [] as Hazard[],
    impact: 0,
    shake: 0,
    sound: [] as string[],
    breaks: 0,
    damage: 0,
    parts: 0,
    parries: 0,
  };
}
export type Hunt = ReturnType<typeof create>;
type Phase = Hunt['b']['phase'];
export const paired = (h: Hunt, n: number) => h.s.armour === n && h.s.pact === n;
export const target = (h: Hunt) => (h.s.armour === 5 ? 30 : 45);
export const boundLine = (h: Hunt) => h.line.post >= 0 && distance(h.e, h.posts[h.line.post]) < 16;
export const tight = (h: Hunt) => boundLine(h) && h.line.tension >= target(h) && h.line.tension <= 91;
export const prompt = (h: Hunt) => {
  if (h.mode !== 'coast') return '';
  if (h.tier < 2 && !h.s.bottles[h.id] && distance(h.p, h.chest) < 100) return 'Read Uncle’s log';
  if (distance(h.p, h.boat) < 92) return 'Sail home';
  if (distance(h.p, h.posts[1]) < 72 && open(h.s, h.i + (h.tier === 0 ? 8 : 0)))
    return h.tier ? 'Wait for low water' : 'Wait for high water';
  if (h.i < 7 && h.p.x > 1100 && open(h.s, h.i + 1)) return 'Cross to ' + nameOf(h.i + 1);
  if (h.i > 0 && h.p.x < 159 && Math.abs(h.p.y - h.boat.y) > 99) return 'Back to ' + nameOf(h.i - 1);
  return 'Ring the bell';
};
function note(h: Hunt, text: string, ticks = 130) {
  h.log = text;
  h.logLife = ticks;
}
function fx(h: Hunt, p: Point, kind: Fx['kind'], text = '', life = 30, size = 1) {
  h.fx.push({ ...pos(p.x, p.y), kind, text, age: 0, life, size });
}
function heal(h: Hunt, n: number) {
  const p = h.p,
    got = Math.min(p.max - p.health, n);
  p.health += got;
  if (got > 0) fx(h, p, 'guard', '+' + got);
}
function power(h: Hunt, n: number) {
  h.p.tech = Math.min(100, h.p.tech + n * (h.s.armour === 4 ? 1.5 : 1));
}
function phase(h: Hunt, key: Phase, t: number) {
  h.b.phase = key;
  h.b.timer = h.b.duration = t;
}
function release(h: Hunt, delay: number) {
  h.line = { post: -1, tension: 0, wait: Math.round(delay * (h.s.pact === 5 ? 0.5 : 1)) };
}
function trip(h: Hunt, ticks: number) {
  const b = h.b;
  phase(h, 'down', ticks);
  b.aim = pos(b.x, b.y);
  h.shots = [];
  h.sound.push('trip');
  h.shake = 11;
  fx(h, b, 'flash', '', 28, 1.7);
}
function deal(h: Hunt, base: number, kind: 'cut' | 'tech' | 'rip' | 'reflect', crit = false) {
  const { b, p, s } = h;
  if (b.hp <= 0) return;
  const slash = kind === 'cut' || kind === 'tech';
  let mul = 1 + 0.105 * s.levels[p.weapon] + (h.easy ? 0.25 : 0);
  if (h.recipes.includes(9) && p.health * 2 < p.max) mul *= 1.7;
  if (slash) {
    if (b.broken) mul *= 1.28 + (s.armour === 7 ? 0.35 : 0);
    else if (h.i === 6) mul *= 0.61;
    else if (h.tier && h.i > 0) mul *= 0.85;
    if (s.armour === 2 && distance(b, p) < 165) mul *= 1.22;
    if (kind === 'tech' && s.pact === 4) mul *= 1.3;
    if (crit) mul *= 1.35 * (h.recipes.includes(4) ? 1.7 : 1);
    p.comboLife = s.pact === 2 ? 260 : 130;
    p.combo++;
    if (p.combo % 4 === 0 && h.recipes.includes(0)) heal(h, 7);
    if (p.combo % 4 === 0 && paired(h, 2)) mul *= 1.65;
    mul *= 1 + Math.min(15, p.combo) * 0.015;
    power(h, p.weapon === 1 ? 4 : 10);
  }
  const value = Math.round(base * mul);
  b.hp = Math.max(0, b.hp - value);
  b.hit = 7;
  fx(h, pos(b.x + ((p.combo % 3) - 1) * 27, b.y - 85), 'hit', String(value), 34, crit ? 1.35 : 1);
  if (slash) h.sound.push(crit ? 'chop' : 'cut');
  if (crit) h.impact = 4;
}
function cableRip(h: Hunt) {
  const { b } = h;
  release(h, (285 + h.tier * 42) * (h.recipes.includes(5) ? 0.5 : 1));
  h.breaks++;
  b.broken = 295;
  h.e.cast = 35;
  if (paired(h, 7)) power(h, 100);
  trip(h, 110 + (paired(h, 5) ? 60 : 0));
  deal(h, Math.round(54 + b.max * (h.recipes.includes(3) ? 0.115 : 0.035)), 'rip', true);
  fx(h, pos(b.x, b.y - 125), 'great', coast[h.i].weak + ' torn!', 52);
  note(h, 'Plate open! Attack for extra damage.', 100);
}
function hurt(h: Hunt, n: number) {
  const { p, s, b } = h;
  if (p.inv || p.health <= 0 || b.hp <= 0) return;
  if (p.vault > 0) {
    if (!b.avoided) {
      b.avoided = true;
      h.parries++;
      power(h, h.recipes.includes(2) ? 100 : 29);
      h.sound.push('clean');
      fx(h, p, 'great', 'Clean vault');
      if (paired(h, 0)) heal(h, 5);
      if (s.pact === 3) p.rest = 0;
      if (paired(h, 3)) p.fast = 180;
    }
    return;
  }
  if (p.guard > 0 && p.weapon === 0) {
    n = Math.ceil(n * 0.2);
    fx(h, p, 'guard', 'Braced');
    power(h, 12);
  }
  n = Math.ceil(n * (h.easy ? 0.57 : 1) * (h.recipes.includes(10) ? 0.65 : 1));
  p.inv = 59;
  p.stun = 9;
  p.health = Math.max(0, p.health - n);
  p.combo = 0;
  p.charge = 0;
  h.damage += n;
  h.shake = 9;
  h.sound.push('ouch');
  fx(h, p, 'ouch', '−' + n, 43);
  if (p.health === 0) {
    if (p.buckle) {
      p.buckle = false;
      p.health = 30;
      p.inv = 150;
      note(h, 'Banyan buckle • Last stand');
    } else if (h.e.rescues > 0) {
      h.e.rescues--;
      h.e.cast = 40;
      p.health = Math.ceil(p.max * 0.52);
      p.inv = 170;
      h.e.x = p.x - 45;
      h.e.y = p.y + 15;
      release(h, 70);
      note(h, 'Enzo hauled you out. No rescues left!', 156);
      h.sound.push('clean');
    } else {
      h.mode = 'lost';
      h.s.failures++;
      h.sound.push('lost');
      return;
    }
  }
  if (s.armour === 1) {
    if (!h.rite) deal(h, n * 3, 'reflect');
    if (paired(h, 1) && !h.rite) trip(h, 32);
  }
}
export function begin(h: Hunt) {
  if (h.mode !== 'coast') return;
  h.mode = 'hunt';
  phase(h, 'stalk', 72);
  if (!h.recipes.length) h.s.chart = h.id;
  h.logLife = 0;
  h.sound.push('bell');
  h.shake = 6;
}
function interact(h: Hunt) {
  const use = prompt(h),
    s = h.s;
  if (use === 'Read Uncle’s log') {
    s.bottles[h.id] = true;
    s.coins += 3;
    s.parts++;
    h.notice = coast[h.i].bottle[h.tier];
    h.sound.push('coin');
  } else if (use === 'Ring the bell') begin(h);
  else
    h.gate =
      use === 'Sail home'
        ? -2
        : use.startsWith('Wait')
          ? h.i + (h.tier === 0 ? 8 : 0)
          : h.i + (use.startsWith('Back') ? -1 : 1);
}
function cable(h: Hunt, k: Keys, edge: Keys) {
  const { line, e } = h;
  if (edge.line && line.post < 0 && !line.wait) {
    line.post = h.posts.reduce((best, post, j) => (distance(post, e) < distance(h.posts[best], e) ? j : best), 0);
    e.cast = 30;
    h.sound.push('line');
  }
  if (boundLine(h)) {
    const tension = line.tension + (k.line ? 1.04 : -0.43);
    line.tension = floor(tension, 0, 101);
    if (line.tension > 99) {
      release(h, 142);
      h.sound.push('snap');
      note(h, 'Cable snapped. Release K in gold.', 106);
    }
  }
}
export const price = (h: Hunt) => (h.recipes.includes(1) ? 30 : 50);
function lunch(h: Hunt, edge: Keys) {
  const { p, s, e } = h;
  if (edge.meal && p.meal > 0 && p.health < p.max) {
    p.meal--;
    heal(h, 52 + (s.pact === 6 ? 18 : 0));
    if (s.pact === 1) power(h, 35);
    h.sound.push('coin');
    e.cast = 18;
    if (h.recipes.includes(8)) p.fast = 240;
  }
}
function tackle(h: Hunt, k: Keys, edge: Keys) {
  const { p, b } = h;
  if (p.stun > 0) return;
  lunch(h, edge);
  cable(h, k, edge);
  if (edge.skill && p.tech >= price(h)) {
    p.tech -= price(h);
    p.skill = 24;
    h.sound.push('skill');
    if (p.weapon === 0) {
      p.guard = 42;
      const far = distance(p, b);
      approach(p, b, Math.min(270, Math.max(0, far - 88)));
      fx(h, p, 'splash', '', 23, 1.8);
      if (distance(p, b) < 160) deal(h, 56, 'tech', true);
    } else if (p.weapon === 1) {
      p.aero = 28;
      p.inv = Math.max(p.inv, 31);
      approach(p, b, 125);
      if (distance(p, b) < 170) {
        deal(h, 78, 'tech', true);
        if (b.broken && h.parts < 5) {
          h.parts++;
          fx(h, p, 'coin', 'Part +1');
        }
      }
    } else {
      h.net = { ...pos(p.x, p.y), life: 520 };
      fx(h, p, 'guard', 'Net set');
    }
    if (paired(h, 4)) deal(h, 48, 'reflect');
  }
  if (k.skill && p.weapon === 0 && p.guard > 0) p.guard = Math.min(42, p.guard + 1);
  const d = distance(p, b);
  function swing(dmg: number, range: number, delay: number, crit = false) {
    p.cool = Math.ceil(delay * (p.fast ? 0.72 : 1) * (h.recipes.includes(7) ? 0.7 : 1));
    p.slash = p.weapon === 1 ? 10 : 16;
    p.face = b.x > p.x ? 1 : -1;
    if (d < range) {
      deal(h, dmg, 'cut', crit);
      if (p.weapon === 2 && boundLine(h)) h.line.tension = Math.min(99, h.line.tension + 7);
    } else {
      fx(h, p, 'splash', '', 22);
      if (h.frames % 4 === 0) fx(h, p, 'guard', 'Closer!');
    }
  }
  if (p.cool) return;
  if (p.weapon === 0) {
    if (k.strike) p.charge++;
    if (p.charge === 43) {
      h.sound.push('wind');
      fx(h, p, 'flash', '', 17);
    }
    if (p.charge >= 62 || (!k.strike && p.charge > 0)) {
      swing(p.charge >= 43 ? 64 : p.charge >= 18 ? 36 : 17, 171, 23, p.charge >= 43);
      p.charge = 0;
    }
  } else if (k.strike) {
    if (p.weapon === 1) {
      const finisher = p.combo % 4 === 3;
      swing(finisher ? 16 : 9, 126, 13, finisher || p.vault > 0 || p.aero > 0);
    } else swing(24, 465, 37);
  }
}

// The same extent functions are used by combat and the red danger overlays.
export const radius = (m: Move) =>
  m === 'slam' ? 121 : m === 'sweep' ? 214 : m === 'dive' ? 151 : m === 'twin' ? 104 : m === 'pulse' ? 157 : 81;
export const bossDamage = (h: Hunt) => 15 + Math.floor(h.i * 1.2) + 4 * h.tier + (h.b.raged ? 4 : 0);
export const lockFrames = (h: Hunt) => Math.max(16, 32 - h.tier * 4 - (h.b.raged ? 4 : 0));
export const rippleRadius = (h: Hunt) => 58 + (h.b.duration - h.b.timer) * 9;
export function ray(h: Hunt) {
  const { b } = h;
  return Math.atan2(b.aim.y - b.from.y, b.aim.x - b.from.x);
}
export function aim(h: Hunt) {
  const { p, b } = h;
  b.face = b.x > p.x ? -1 : 1;
  if (b.move === 'rush') {
    const d = Math.atan2(p.y - b.y, p.x - b.x);
    const len = Math.min(620, distance(b, p) + 189);
    b.aim = pos(b.x + Math.cos(d) * len, b.y + Math.sin(d) * len);
    bound(b.aim);
  } else b.aim = pos(p.x, p.y);
}
function tell(h: Hunt) {
  const { b, i, tier } = h,
    c = coast[i];
  const list = tier === 2 ? [...c.night, ...c.attacks].reverse() : tier === 1 ? c.night : c.attacks;
  b.move = list[b.idx % list.length];
  b.idx++;
  phase(h, 'tell', Math.max(47, 91 - i * 3 - 8 * tier - (b.raged ? 9 : 0) + (b.move === 'dive' ? 13 : 0)));
  b.from = pos(b.x, b.y);
  b.avoided = false;
  aim(h);
  h.sound.push('warning');
}
function projectile(h: Hunt, origin: Point, d: number, speed: number, r: number, kind: Hazard['kind'], delay = 0) {
  h.shots.push({
    ...pos(origin.x, origin.y),
    dx: Math.cos(d) * speed,
    dy: Math.sin(d) * speed,
    r,
    kind,
    delay,
    ttl: kind === 'bomb' ? 9 : 195,
    damage: bossDamage(h) - 4,
  });
}
function shotVolley(h: Hunt) {
  const { b } = h,
    n = b.move === 'spit' ? 5 : 14 + h.tier * 2;
  for (let j = 0; j < n; j++) {
    const a = ray(h) + (b.move === 'spit' ? (j - 2) * 0.27 : (j * tau) / n);
    projectile(h, b, a, 4.8 + h.tier * 0.55, 18, h.i === 5 ? 'ink' : 'bolt');
  }
}
export function twin(h: Hunt) {
  const { b } = h,
    other = pos(b.aim.x + (b.aim.x >= 620 ? -205 : 205), b.aim.y);
  bound(other);
  return other;
}
function releaseMove(h: Hunt) {
  const { p, b } = h,
    m = b.move;
  if (tight(h)) {
    cableRip(h);
    return;
  }
  h.sound.push('swing');
  phase(h, 'active', m === 'wave' ? 87 : m === 'rush' ? 23 : m === 'twin' ? 33 : m === 'fury' ? 25 : 12);
  const r = radius(m);
  if (m === 'spit' || m === 'fury') shotVolley(h);
  if (m === 'rain') {
    for (let j = 0; j < 6 + h.tier; j++) {
      const a = j * 2.4 + h.frames * 0.02;
      const dst = pos(b.aim.x + Math.cos(a) * j * 44, b.aim.y + Math.sin(a) * j * 38);
      bound(dst);
      projectile(h, dst, 0, 0, 87, 'bomb', 32 + j * 6);
    }
  }
  if (m === 'dive') {
    b.x = b.aim.x;
    b.y = b.aim.y;
  }
  if (m === 'slam' || m === 'dive' || m === 'twin' || m === 'sweep') {
    const at = m === 'sweep' ? b : b.aim;
    fx(h, at, 'splash', '', 30, r / 67);
    h.shake = 7;
    if (distance(p, at) <= r) hurt(h, bossDamage(h));
  }
  if (m === 'pulse') {
    fx(h, b, 'flash', '', 25, 2.3);
    if (distance(p, b) > r) hurt(h, bossDamage(h));
  }
}
function active(h: Hunt) {
  const { b, p } = h;
  const elapsed = b.duration - b.timer;
  switch (b.move) {
    case 'rush':
      b.x = b.from.x + ((b.aim.x - b.from.x) * elapsed) / b.duration;
      b.y = b.from.y + ((b.aim.y - b.from.y) * elapsed) / b.duration;
      if (elapsed % 3 === 0) fx(h, b, 'splash', '', 22, 1.4);
      if (distance(p, b) < radius('rush')) hurt(h, bossDamage(h));
      break;
    case 'wave':
      if (Math.abs(distance(p, b) - rippleRadius(h)) <= 19) hurt(h, bossDamage(h));
      break;
    case 'fury':
      if (elapsed === 19 && b.raged) shotVolley(h);
      break;
    case 'twin':
      if (elapsed === 21) {
        const at = twin(h);
        fx(h, at, 'splash', '', 26, 1.7);
        h.shake = 5;
        if (distance(p, at) < radius('twin')) hurt(h, bossDamage(h));
      }
      break;
  }
}
function quarry(h: Hunt) {
  const { b, p, i, tier } = h;
  if (!b.raged && b.hp <= b.max * 0.48) {
    b.raged = true;
    note(h, coast[i].name + ' is furious. Faster tells!', 109);
    h.sound.push('roar');
    fx(h, b, 'flash', '', 25, 2);
  }
  if (b.broken > 0) b.broken--;
  if (b.hit > 0) b.hit--;
  b.timer--;
  switch (b.phase) {
    case 'stalk':
      if (distance(b, p) > 120) approach(b, p, 2 + i * 0.11 + tier * 0.43);
      b.face = b.x > p.x ? -1 : 1;
      if (!b.timer) tell(h);
      break;
    case 'tell':
      if (b.timer >= lockFrames(h)) aim(h);
      if (!b.timer) releaseMove(h);
      break;
    case 'active':
      active(h);
      if (!b.timer && b.raged && (i === 7 || tier === 2) && b.idx % 2) {
        tell(h);
        break;
      }
      if (!b.timer) phase(h, 'rest', Math.max(19, 55 - tier * 6 - i * 2 - (b.raged ? 10 : 0)));
      break;
    case 'down':
    case 'rest':
      if (!b.timer) phase(h, 'stalk', Math.max(19, 54 - tier * 6 - (b.raged ? 15 : 0)));
      break;
  }
  if (h.net) {
    h.net.life--;
    if (distance(h.net, b) < 110 && b.phase !== 'down') {
      deal(h, 64, 'tech', true);
      trip(h, 84);
      h.net = null;
      note(h, 'Snared! Keep attacking.', 70);
    } else if (h.net.life <= 0) h.net = null;
  }
  if (tier === 2 && h.frames % 190 === 0) projectile(h, p, 0, 0, 92, 'bomb', 60);
  for (const a of h.shots) {
    if (a.delay > 0) {
      a.delay--;
      if (!a.delay) {
        fx(h, a, 'splash', '', 21, 1.2);
        h.sound.push('swing');
      }
      continue;
    }
    a.x += a.dx;
    a.y += a.dy;
    a.ttl--;
    if (distance(a, p) < a.r + (a.kind === 'bomb' ? 0 : 15)) {
      hurt(h, a.damage);
      a.ttl = 0;
    }
  }
  h.shots = h.shots.filter((a) => a.ttl > 0 && a.x > 0 && a.x < 1280 && a.y > 110 && a.y < 705);
}
export function medal(h: Hunt) {
  // The second star requires a successful cable tear. The third rewards the clean fight.
  return 1 + Number(h.breaks > 0) + Number(h.breaks > 0 && !h.easy && h.damage <= 35 && h.frames < 7200);
}
export function land(h: Hunt, choice: 1 | 2) {
  if (h.mode !== 'won' || (choice !== 1 && choice !== 2)) return false;
  const { s, i, id, p, reward } = h;
  s.coins += reward.coins;
  s.parts += reward.parts;
  s.hunts++;
  h.choice = choice;
  s.gifts[i] |= choice;
  if (choice === 1) s.armour = i;
  else s.pact = i;
  s.trophies[id] = Math.max(s.trophies[id], h.clears);
  s.seen[id] = true;
  const row = s.best[id];
  row.stars = Math.max(row.stars, reward.stars);
  row.frames = row.frames ? Math.min(h.frames, row.frames) : h.frames;
  row.plates = Math.max(row.plates, h.breaks);
  row.weapons |= 1 << p.weapon;
  h.mode = 'landed';
  s.chart = recommended(s);
  h.sound.push('coin');
  return true;
}
function won(h: Hunt) {
  const first = !cleared(h.s, h.id);
  h.mode = 'won';
  h.shots = [];
  h.sound.push('won');
  h.reward = {
    first,
    stars: medal(h),
    coins: (first ? 6 : 3) + h.tier * 3 + Math.min(h.breaks, 4),
    parts: (first ? 3 : 2) + h.parts + h.tier + Math.min(h.breaks, 3),
  };
}
function moveCrew(h: Hunt, k: Keys, edge: Keys) {
  const { p, e, b, s } = h;
  for (const key of [
    'inv',
    'stun',
    'rest',
    'guard',
    'skill',
    'slash',
    'cool',
    'comboLife',
    'fast',
    'aero',
  ] as const)
    if (p[key] > 0) p[key]--;
  if (p.comboLife <= 0) p.combo = 0;
  const x = k.x || 0,
    y = k.y || 0,
    d = Math.hypot(x, y);
  if (d && p.vault === 0) {
    p.vx = x / d;
    p.vy = y / d;
    if (x) p.face = Math.sign(x);
  }
  if (!p.stun && edge.vault && !p.rest && !p.vault) {
    if (!d) {
      const a = Math.atan2(p.y - b.y, p.x - b.x);
      p.vx = Math.cos(a);
      p.vy = Math.sin(a);
    }
    p.vault = 20;
    p.rest = h.recipes.includes(2) ? 30 : 55;
    p.charge = 0;
    h.sound.push('vault');
    fx(h, p, 'splash', '', 26, 1.1);
  }
  if (p.vault) {
    const speed = s.armour === 3 ? 11.6 : 9.7;
    p.x += p.vx * speed;
    p.y += p.vy * speed;
    p.vault--;
    if (!p.vault) {
      fx(h, p, 'splash', '', 24, 1.3);
      if (s.armour === 0) p.inv = Math.max(p.inv, 12);
    }
  } else if (!p.stun && d) {
    const speed = 4.1 * (p.charge ? 0.61 : 1) * (s.armour === 3 ? 1.17 : 1);
    p.x += p.vx * speed;
    p.y += p.vy * speed;
    p.walk++;
    if (p.walk % 10 === 0) fx(h, p, 'splash', '', 20, 0.47);
  } else p.walk = 0;
  if (h.tier && h.mode === 'hunt' && !p.vault) p.x += Math.sin(h.frames * 0.021) * (0.6 + h.tier * 0.35);
  bound(p);
  if (e.cast > 0) e.cast--;
  const dest =
    h.line.post >= 0 ? h.posts[h.line.post] : pos(floor(p.x - 68, 105, 1175), floor(p.y + 39, 175, 615));
  if (distance(e, dest) > 6) {
    e.face = dest.x > e.x ? 1 : -1;
    approach(e, dest, h.line.post >= 0 ? 9 : 5.5);
    e.run++;
    if (e.run % 13 === 0) fx(h, e, 'splash', '', 19, 0.44);
  } else {
    e.face = b.x > e.x ? 1 : -1;
    e.run = 0;
  }
}
export function tick(h: Hunt, k: Keys = {}) {
  if ((h.mode !== 'coast' && h.mode !== 'hunt') || h.notice || h.gate !== -1) return;
  if (h.impact) {
    h.impact--;
    return;
  }
  h.t++;
  h.shake = Math.max(0, h.shake - 1);
  h.fx = h.fx.filter((a) => ++a.age < a.life);
  if (h.logLife > 0) h.logLife--;
  const edge = {
    vault: k.vault && !h.controls.vault,
    skill: k.skill && !h.controls.skill,
    meal: k.meal && !h.controls.meal,
    line: k.line && !h.controls.line,
    use: k.use && !h.controls.use,
  };
  h.controls = { ...k };
  moveCrew(h, k, edge);
  if (h.mode === 'coast') {
    if (edge.use) interact(h);
    return;
  }
  h.frames++;
  if (h.line.wait > 0) h.line.wait--;
  if (h.rite) {
    testBreak(h, k, edge);
    return;
  }
  if (h.frames % 16 === 0) power(h, 0.5);
  tackle(h, k, edge);
  if (h.b.hp > 0) quarry(h);
  const threshold = hurdle(h);
  if (h.b.hp <= h.b.max * threshold && threshold > 0 && h.p.health > 0) {
    h.b.hp = Math.max(h.b.hp, Math.ceil(h.b.max * threshold));
    challenge(h);
  } else if (h.b.hp <= 0 && h.p.health > 0) won(h);
}
export function coaching(h: Hunt) {
  const { b, p } = h;
  if (h.logLife > 0) return h.log;
  if (b.phase === 'down') return b.broken ? 'Plate open! Hold J and spend L.' : 'Net caught! Rush in.';
  if (h.line.post >= 0 && !boundLine(h)) return 'Enzo is running to a piling. Keep K down.';
  if (h.line.tension > 87) return 'Release K! Too much tension snaps the line.';
  if (b.phase === 'tell') {
    if (tight(h)) return 'Keep it gold until impact • release K to ease';
    if (b.timer <= lockFrames(h)) return 'VAULT NOW  •  Space';
    return moveName[b.move] + '  •  hold K to pull or prepare a vault';
  }
  if (p.health < 57 && p.meal) return 'U  •  Eat a packed lunch';
  if (p.tech >= price(h)) return 'L  •  Technique ready';
  if ((p.weapon === 2 && distance(p, b) > 465) || (p.weapon !== 2 && distance(p, b) > 171))
    return 'Move closer and hold J';
  if (h.line.post === -1 && !h.line.wait) return 'K  •  Send Enzo to a piling';
  return 'Hold J to attack. Watch for a red warning.';
}

// Eight break tests give each monster its own rule. The hunter always gets back
// to the normal fight. A clean break gets a free opening, health and salvage.
export const rites = [
  { name: 'Wok & roll', hint: 'Hold K, then release in gold. Keep it gold at each gong.' },
  { name: 'Spine harvest', hint: 'Move to each swimming fish and hold J to cut it free.' },
  { name: 'Sparring partner', hint: 'Vault on gold to dodge the punch. Repeat three times.' },
  { name: 'Decoy dinner', hint: 'Stand by the marked buoy. Let her lock on. Then get clear!' },
  { name: 'Live circuit', hint: 'Reach the gold post before the lightning lands.' },
  { name: 'Shell game', hint: 'Follow the marked Admiral as they move. Strike him up close.' },
  { name: 'Root run', hint: 'Get the pearl. Bring it to the turtle. Dodge the breakers.' },
  { name: 'Crown jewels', hint: 'Stand in the golden wake behind the Regent. Avoid the beams.' },
];
export type Rite = {
  kind: number;
  t: number;
  hits: number;
  count: number;
  wait: number;
  beat: number;
  duration: number;
  aim: Point;
  index: number;
  carry: boolean;
  marks: boolean[];
  hit: boolean;
  led: boolean;
  angle: number;
};
export function hurdle(h: Hunt) {
  // The first low-water hunt teaches basic controls before a first test at high water.
  const list =
    h.id === 0 ? [] : h.tier === 0 || h.id === 8 ? [0.52] : h.tier === 1 ? [0.7, 0.29] : [0.78, 0.51, 0.235];
  return list[h.stage] ?? -1;
}
function challenge(h: Hunt) {
  const kind = h.stage === 0 ? h.i : h.stage === 1 ? (h.i + 3) % 8 : h.i;
  h.stage++;
  const count = [2, 5, 3, 2, 4, 2, 3, 270][kind];
  const beat = [160, 180, 117, 146, 120, 211, 195, 300][kind] - h.tier * 8;
  h.rite = {
    kind,
    t: 0,
    hits: 0,
    count,
    wait: beat,
    beat,
    duration: (kind === 7 ? 1400 : kind === 6 ? 1890 : 1450) + (h.easy ? 540 : 0),
    aim: pos(h.p.x, h.p.y),
    index: kind === 4 ? 1 : 0,
    carry: false,
    marks: Array(5).fill(false),
    hit: false,
    led: false,
    angle: 0,
  };
  h.b.x = 640;
  h.b.y = 389;
  h.b.broken = 0;
  h.b.hit = 0;
  h.shots = [];
  h.net = null;
  h.p.charge = 0;
  h.p.slash = 0;
  h.p.guard = 0;
  h.p.rest = 0;
  h.p.stun = 0;
  h.p.inv = 0;
  h.logLife = 0;
  release(h, 0);
  phase(h, 'watch', 0);
  h.sound.push('roar');
}
export function spot(h: Hunt, index = 0) {
  const a = h.rite!;
  switch (a.kind) {
    case 1: {
      const t = (index * tau) / 5 + a.t * 0.004;
      return pos(640 + 333 * cos(t), 396 + 167 * sin(t));
    }
    case 3:
      return a.hits === 0 ? pos(311, 510) : pos(900, 278);
    case 4:
      return h.posts[a.index];
    case 5: {
      const t = (index * tau) / 3 + floor((a.beat - a.wait - 48) / 75, 0, 1) * PI * (a.hits % 2 ? -0.8 : 1.08);
      return pos(640 + 343 * cos(t), 394 + 155 * sin(t));
    }
    case 6:
      return a.carry ? pos(640, 390) : [pos(170, 268), pos(1075, 489), pos(550, 592)][a.hits];
    case 7:
      return pos(640 + 280 * cos(a.angle), 398 + 168 * sin(a.angle));
    default:
      return pos(h.b.x, h.b.y);
  }
}
function testHit(h: Hunt, where: Point) {
  const r = h.rite!;
  r.hits++;
  fx(h, where, 'great', '✓', 35);
  h.sound.push('clean');
  power(h, 11);
}
export const nudge = (a: Rite) => a.beat - a.wait;
function testBreak(h: Hunt, k: Keys, edge: Keys) {
  const a = h.rite!,
    { p, b } = h;
  a.t++;
  if (a.t < 90) return;
  lunch(h, edge);
  if (a.wait > 0) a.wait--;
  const pass = nudge(a),
    cycle = Math.floor((a.t - 90) / a.beat);
  if (a.kind === 0) {
    if (a.t === 90 && k.line) edge.line = true;
    cable(h, k, edge);
    const ready = tight(h);
    if (a.wait === 0) {
      if (ready) testHit(h, b);
      else hurt(h, 15);
      release(h, 0);
      fx(h, b, 'splash', '', 20, 2.4);
      b.x = b.x < 540 ? 857 : 406;
      b.y = b.y > 387 ? 282 : 504;
      if (k.line) h.controls.line = false;
    }
  } else if (a.kind === 1) {
    for (let j = 0; j < 5; j++) {
      if (a.marks[j]) continue;
      const fish = spot(h, j);
      if (k.strike && distance(p, fish) < 91) {
        a.marks[j] = true;
        p.slash = 15;
        p.face = fish.x > p.x ? 1 : -1;
        testHit(h, fish);
      }
    }
    if (a.t % 49 === 0) projectile(h, b, Math.atan2(p.y - b.y, p.x - b.x), 3.6, 20, 'ink');
    for (const o of h.shots) {
      o.x += o.dx;
      o.y += o.dy;
      o.ttl--;
      if (distance(p, o) < 31) {
        hurt(h, 10);
        o.ttl = 0;
      }
    }
    h.shots = h.shots.filter((o) => o.ttl > 0);
  } else if (a.kind === 2) {
    if (a.wait === 15) h.sound.push('wind');
    if (a.wait === 0) {
      fx(h, p, 'splash', '', 22, 2.2);
      if (p.vault > 0 || (p.inv > 0 && h.s.armour === 0)) testHit(h, p);
      else hurt(h, 13);
    }
  } else if (a.kind === 3) {
    if (a.wait > 30) a.aim = pos(p.x, p.y);
    if (a.wait === 0) {
      const at = spot(h);
      fx(h, a.aim, 'splash', '', 28, 2.5);
      if (distance(p, a.aim) < 112) hurt(h, 16);
      if (distance(at, a.aim) < 112) testHit(h, at);
    }
  } else if (a.kind === 4) {
    if (a.wait === 0) {
      const at = spot(h);
      fx(h, at, 'flash', '', 30, 2);
      if (distance(p, at) < 99) testHit(h, at);
      else hurt(h, 13);
      a.index = (a.index + (cycle % 2 ? 2 : 1)) % 3;
    }
  } else if (a.kind === 5) {
    if (pass > 119 && !a.hit && k.strike) {
      for (let j = 0; j < 3; j++) {
        const at = spot(h, j);
        if (distance(p, at) > 132) continue;
        p.slash = 14;
        p.face = at.x > p.x ? 1 : -1;
        a.hit = true;
        if (a.index === j) {
          testHit(h, at);
          a.index = (a.index + 1) % 3;
          a.wait = a.beat;
          a.hit = false;
        } else hurt(h, 12);
        break;
      }
    }
  } else if (a.kind === 6) {
    const at = spot(h);
    if (distance(p, at) < 85) {
      if (a.carry) testHit(h, b);
      else h.sound.push('coin');
      a.carry = !a.carry;
    }
    if (Math.abs(distance(p, b) - pass * 4.15) < 16) hurt(h, 11);
  } else {
    a.angle += h.tier === 2 ? 0.014 : 0.0105;
    if (distance(p, spot(h)) < 102) a.hits++;
    for (let j = 1; j <= 3; j++) {
      const t = a.angle + (j * PI) / 2;
      const angle = Math.atan2((p.y - 398) / 0.6, p.x - 640);
      if (distance(p, b) > 93 && Math.cos(angle - t) > 0.994) hurt(h, 9);
    }
    if (a.hits >= a.count) h.sound.push('clean');
  }
  if (a.wait === 0) {
    a.wait = a.beat;
    a.hit = false;
    h.sound.push('swing');
  }
  if (h.mode === 'lost') return;
  if (a.hits >= a.count || a.t >= a.duration) {
    const success = a.hits >= a.count;
    if (success) {
      h.clears++;
      h.parts++;
      h.breaks++;
      heal(h, 19);
      power(h, paired(h, 7) ? 100 : 45);
      trip(h, 130);
      b.broken = 272;
      note(h, 'Perfect break!   +1 brass   •   +19 HP');
    } else {
      phase(h, 'rest', 45);
      note(h, 'The giant shakes loose. Keep fighting!');
    }
    h.shots = [];
    h.rite = null;
    release(h, 20);
  }
}
