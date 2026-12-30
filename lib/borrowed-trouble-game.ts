// Night Ledger. All clocks are integer 60 Hz ticks. No DOM or ambient randomness.
export const verbs = [
  'Split',
  'Seek',
  'Return',
  'Orbit',
  'Infect',
  'Detonate',
  'Repeat',
  'Freeze',
  'Bank',
] as const;
export const ink = [
  '#ffe782',
  '#75ffda',
  '#ff9ac2',
  '#bc95ff',
  '#b6f46b',
  '#ff7959',
  '#fdf9eb',
  '#83d8ff',
  '#ffae50',
];
export const definitions = [
  'Fork into two shots. Each carries the rest of the receipt.',
  'Curve toward a live target for the rest of the flight.',
  'Recall the shot. Its next stamp waits until it reaches you.',
  'Circle Dora for a second, then sling out toward a debtor.',
  'Mark victims. On defeat they pass damage to nearby friends.',
  'Burst here. Each later contact also sets off a small blast.',
  'Print the preceding stamp twice. In first place it repeats the next.',
  'Slow victims and make frozen targets shatter on their next hit.',
  'Bounce off three walls. Each cushion doubles impact up to a cap.',
];
export const rivals = [
  ['Pawnbroker', 'Fortune favours the fee.', 'Catch to fire a homing coin.'],
  ['Tax Fax', 'Your appeal has been eaten.', 'Dashing blasts foes at takeoff.'],
  ['Small Change', 'I was a big note once.', 'Every third volley gains Bank.'],
];
export const districts = [
  [
    'Temple Street',
    'Mrs. Yum',
    'A dumpling the size of a van claims diplomatic immunity.',
    'She paid in exact change. Every coin was inside a different dumpling.',
  ],
  [
    'Wet Market',
    'The Codfather',
    'Someone has been selling the same fish every Tuesday.',
    'The fish has retained a lawyer. The lawyer is another fish.',
  ],
  [
    'Velvet Rooms',
    'DJ Last Call',
    'His encore has lasted eleven months. The staff want to go home.',
    'He agreed to one last track. We disconnected the building.',
  ],
  [
    'House of Jade',
    'Uncle Six',
    'A gambling toad paid his taxes with a written apology.',
    'We seized his lucky tile. It was a laminated parking ticket.',
  ],
  [
    'Central Vault',
    'The Auditor',
    'The debt on this file is ours. Enzo, why is it accruing by the second?',
    'Balance zero. Enzo has framed the receipt. It cost us twelve dollars.',
  ],
];
export const riders = [
  ['Loose change', 'Each returning shot sends a coin at the nearest foe.'],
  ['Cold storage', 'Frozen targets take an extra 24 damage on the next hit.'],
  ['Carbon paper', 'Every fourth volley prints two additional shots.'],
  ['Night premium', 'Point blank shots deal 65% more damage.'],
  ['Late fee', 'Infection leaps twice as far and leaves new marks.'],
  ['Good conduct', 'A catch halves remaining dash time and clears nearby bullets.'],
  ['Sundry expenses', 'Blast radius grows by half.'],
  ['Second signature', 'A dash fires two shots behind you.'],
  ['Protection plan', 'Ignore the first two hits in every room.'],
  ['Fast hands', 'Shorter catch recovery.'],
  ['Compound interest', 'Each bounce adds another 16 damage.'],
  ['Overtime', 'Faster volleys below half health.'],
];
export const kits = [
  { name: 'Street legal', slots: [0, 1, -1], perk: -1, fee: 0 },
  { name: 'Deep freeze', slots: [7, 1, -1], perk: 1, fee: 1 },
  { name: 'Pinball', slots: [8, 0, -1], perk: 10, fee: 2 },
  { name: 'Spin cycle', slots: [3, 2, 1], perk: 0, fee: 2 },
  { name: 'Patient zero', slots: [4, 0, 1], perk: 4, fee: 2 },
  { name: 'Fire drill', slots: [5, 6, 1], perk: 6, fee: 3 },
];
export const desks = [
  ['Heavy ink', '+8% base damage'],
  ['Lunch break', '+1 maximum heart'],
  ['Rubber soles', 'Faster dash recovery'],
  ['Grab bag', 'Wider catch radius'],
  ['Good credit', '+1 opening reroll'],
];
export type Vec = { x: number; y: number };
type Body = Vec & { vx: number; vy: number };
type Debtor = Body & {
  id: number;
  k: number;
  hp: number;
  max: number;
  r: number;
  cool: number;
  mark: number;
  chill: number;
  wind: number;
  flash: number;
  phase: number;
  stamp: number;
};
type Bill = Body & { id: number; stamp: number; time: number };
type Shot = Body & {
  power: number;
  life: number;
  script: number[];
  delay: number;
  seek: boolean;
  ice: boolean;
  blast: boolean;
  mark: boolean;
  bank: number;
  arrive: boolean;
  orbit: number;
  angle: number;
  hit: number[];
};
type Event = Vec & { text: string; color: string; t: number; r: number };
export type Controls = { x: number; y: number; catch?: boolean; dash?: boolean; aim?: Vec };
export const blank = () => ({
  cleared: 0,
  coin: 0,
  training: [0, 0, 0, 0, 0],
  records: [0, 0, 0, 0, 0],
  seen: 0,
  night: 0,
});
export type File = ReturnType<typeof blank>;
export const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
export function read(raw: string | null) {
  try {
    const f = JSON.parse(raw || '{}');
    if (
      [f.cleared, f.coin, f.seen, f.night, ...f.training, ...f.records].every(
        (n) => Number.isSafeInteger(n) && n >= 0,
      ) &&
      f.training.length === 5 &&
      f.records.length === 5 &&
      f.cleared <= 5 &&
      f.training.every((x: number) => x <= 4)
    )
      return f as File;
  } catch {}
  return blank();
}
export const tau = Math.PI * 2;
export function distance(a: Vec, b: Vec) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
const axis = (a: Vec, b: Vec) => Math.atan2(b.y - a.y, b.x - a.x);
const vector = (a: number, v: number) => ({ vx: Math.cos(a) * v, vy: Math.sin(a) * v });
function rng(s: Run) {
  s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0;
  return s.seed / 4294967296;
}
const floors = [
  'Collections',
  'Double entry',
  'Back pay',
  'Hostile takeover',
  'High interest',
  'Bad paper',
  'Final notice',
  'Foreclosure',
];
export const clauses = [
  ['First notice', 'Standard terms. Catch incoming stamps to build your receipt.'],
  ['Paper trail', 'Each dash leaves a delayed blast. Get clear before the ink dries.'],
  ['Frozen assets', 'Armoured foes resist ordinary hits. Freeze or infect them to break armour.'],
  ['Red envelope', 'Seek, Orbit, Detonate and Freeze shots fork mid-flight.'],
  ['Sticky fingers', 'Catching a stamp also launches three homing coins.'],
  ['Compulsory swap', 'Your receipt rotates left every time a new wave enters.'],
  ['Penalty box', 'Corner hazards close in. Follow the warnings.'],
  ['Final demand', 'Collect the boss. Watch for the second phase at 42% health.'],
];
export function create(area = 0, file = blank(), seed = 32, hard = false, kit = 0) {
  const start = kits[Math.min(file.cleared, kit)] ?? kits[0];
  const max = 9 + file.training[1] - start.fee;
  const s = {
    area,
    hard,
    seed,
    rival: -1,
    accept: false,
    medals: 0,
    stage: 0,
    t: 0,
    elapsed: 0,
    mode: 'play' as 'play' | 'shop' | 'won' | 'lost',
    player: { x: 600, y: 350, vx: 0, vy: 0 },
    face: 1,
    hp: max,
    max,
    guard: 0,
    iframes: 0,
    grip: 0,
    catchCd: 0,
    dash: 0,
    dashCd: 0,
    gun: 0,
    shotNo: 0,
    serial: 0,
    combo: 0,
    chain: 0,
    score: 0,
    kills: 0,
    catches: 0,
    notes: 0,
    seen: 0,
    rerolls: 1 + file.training[4],
    training: file.training.slice(),
    receipt: start.slots.slice(),
    bag: [] as number[],
    perks: start.perk < 0 ? [] : [start.perk],
    choices: [] as number[],
    stolen: -1,
    lock: 0,
    batch: 0,
    next: 0,
    events: [] as Event[],
    debtors: [] as Debtor[],
    bills: [] as Bill[],
    shots: [] as Shot[],
    hazards: [] as (Vec & { r: number; t: number })[],
    shake: 0,
  };
  begin(s);
  return s;
}
export type Run = ReturnType<typeof create>;
// Accept only a completed room checkpoint. Discard transient actors and projectile state.
export function checkpoint(raw: string | null) {
  try {
    const s = JSON.parse(raw || 'null') as Run;
    if (!s || s.mode !== 'shop' || typeof s.hard !== 'boolean') return;
    const valid = (v: number, n: number) => Number.isInteger(v) && v >= 0 && v < n;
    const list = (a: number[], n: number, lo = 0) => Array.isArray(a) && a.every((v) => valid(v - lo, n - lo));
    if (!valid(s.stage, 7) || !valid(s.area, 5) || !valid(s.max, 14) || !valid(s.hp, s.max + 1) || s.hp < 1)
      return;
    if (
      !list(s.training, 5) ||
      s.training.length !== 5 ||
      !list(s.receipt, 9, -1) ||
      s.receipt.length !== 3 ||
      !list(s.bag, 9) ||
      s.bag.length > 6
    )
      return;
    if (
      !list(s.perks, riders.length) ||
      !list(s.choices, riders.length) ||
      s.choices.length !== 3 ||
      typeof s.accept !== 'boolean'
    )
      return;
    if (
      !list(
        [
          s.seed,
          s.rerolls,
          s.notes,
          s.seen,
          s.score,
          s.kills,
          s.catches,
          s.elapsed,
          s.medals,
          s.combo,
          s.chain,
          s.shotNo,
          s.serial,
        ],
        Number.MAX_SAFE_INTEGER,
      )
    )
      return;
    s.events = [];
    s.shots = [];
    s.bills = [];
    s.hazards = [];
    s.debtors = [];
    s.lock = 0;
    return s;
  } catch {
    return;
  }
}
export const title = (s: Run) => floors[s.stage];
export const radius = (s: Run) => 90 + s.training[3] * 9;
export const total = (s: Run) => (s.stage === 7 ? 1 : 6 + Math.floor(s.stage / 2) + Number(s.hard));
function pop(s: Run, p: Vec, text: string, color = '#fff', r = 0) {
  if (s.events.length >= 75) s.events.shift();
  s.events.push({ x: p.x, y: p.y, text, color, r, t: 32 });
}
export function print(slots: number[]) {
  const list: number[] = [];
  slots.forEach((v, i) => {
    if (v !== 6) {
      if (v >= 0) list.push(v);
      return;
    }
    const copy = slots[i - 1] ?? slots[i + 1];
    if (copy >= 0 && copy !== 6) list.push(copy);
  });
  return list;
}
export function swap(s: Run, i: number, j: number) {
  if (s.mode === 'won' || s.mode === 'lost' || s.lock) return;
  const a = [...s.receipt, ...s.bag];
  if (i < 0 || j < 0 || i >= a.length || j >= a.length) return;
  [a[i], a[j]] = [a[j], a[i]];
  s.receipt = a.slice(0, 3);
  s.bag = a.slice(3).filter((v) => v >= 0);
}
function begin(s: Run) {
  s.mode = 'play';
  s.t = 0;
  s.batch = 0;
  s.next = 1;
  s.lock = 0;
  s.stolen = -1;
  s.guard = s.perks.includes(8) ? 2 : 0;
  s.events = [];
  s.shots = [];
  s.bills = [];
  s.hazards = [];
  s.debtors = [];
  s.grip = s.catchCd = s.dash = s.dashCd = s.gun = 0;
  s.player = { x: 600, y: s.stage === 7 ? 518 : 350, vx: 0, vy: 0 };
  s.iframes = 80;
}
function offers(s: Run) {
  const free = riders.map((_, i) => i).filter((i) => !s.perks.includes(i));
  s.choices = [];
  while (s.choices.length < 3 && free.length) s.choices.push(free.splice(Math.floor(rng(s) * free.length), 1)[0]);
}
export function offer(s: Run) {
  return s.stage < 6 && s.stage % 2 === 0 ? (s.area + s.stage / 2) % 3 : -1;
}
export function shop(s: Run, choice: number) {
  if (s.mode !== 'shop') return;
  if (choice === -2) {
    if (s.rerolls) {
      s.rerolls--;
      offers(s);
    }
    return;
  }
  if (choice === -1) s.hp = Math.min(s.max, s.hp + 5);
  else if (s.choices.includes(choice)) s.perks.push(choice);
  else return;
  s.hp = Math.min(s.max, s.hp + 1);
  s.rival = s.accept ? offer(s) : -1;
  s.accept = false;
  s.stage++;
  begin(s);
}
export function settle(s: Run, f: File) {
  if (s.mode !== 'won' && s.mode !== 'lost') return;
  f.coin += s.notes + (s.mode === 'won' ? 12 : 0);
  f.seen |= s.seen;
  f.records[s.area] = Math.max(f.records[s.area], s.score);
  if (s.mode === 'won') {
    f.cleared = Math.max(f.cleared, s.area + 1);
    if (s.hard) f.night |= 1 << s.area;
  }
}
function spawn(s: Run, k: number, p: Vec, stamp: number) {
  const boss = k >= 8;
  const max = Math.round(
    (k >= 13
      ? 2400 + s.area * 400
      : boss
        ? 8200 + s.area * 1850
        : [60, 53, 110, 92, 88, 135, 82, 165][k] + s.stage * 8 + s.area * 10) * (s.hard ? 2.05 : 1.65),
  );
  s.debtors.push({
    ...p,
    ...vector(0, 0),
    k,
    max,
    hp: max,
    r: boss ? 57 : k === 7 ? 32 : 24,
    cool: boss ? 90 : 75 + Math.floor(rng(s) * 65),
    mark: 0,
    chill: 0,
    wind: 0,
    flash: 0,
    id: s.serial++,
    phase: 0,
    stamp,
  });
}
function batch(s: Run) {
  if (s.rival >= 0 && s.batch === total(s) - 1) {
    spawn(s, 13 + s.rival, { x: 600, y: s.player.y < 342 ? 530 : 134 }, Math.max(0, s.receipt[0]));
    pop(s, s.debtors[s.debtors.length - 1], rivals[s.rival][1], ink[0]);
  } else if (s.stage === 7) spawn(s, 8 + s.area, { x: 600, y: 147 }, (s.area + 3) % 9);
  else {
    const n = 3 + Math.floor(s.stage / 2) + (s.area > 2 ? 1 : 0);
    for (let j = 0; j < n; j++) {
      const a = rng(s) * tau;
      let x = 600 + 500 * Math.cos(a),
        y = 342 + 238 * Math.sin(a);
      if (distance({ x, y }, s.player) < 230) {
        x = 1200 - x;
        y = 684 - y;
      }
      spawn(
        s,
        (s.batch + j + s.area * 2) % Math.min(8, 3 + s.area + s.stage),
        { x, y },
        (j + s.batch * 2 + s.stage + s.area) % 9,
      );
    }
  }
  if (s.stage === 5 && s.batch && !s.lock) {
    s.receipt.push(s.receipt.shift()!);
    pop(s, s.player, 'ROTATE', ink[2]);
  }
  if ((s.stage === 6 || s.hard) && s.stage < 7)
    for (const x of [190, 1010]) for (const y of [160, 520]) s.hazards.push({ x, y, t: 170, r: 180 });
  s.batch++;
  s.next = s.t + 610;
}
function hurt(s: Run) {
  if (s.iframes || s.dash || s.mode !== 'play') return;
  s.iframes = 85;
  s.combo = 0;
  s.shake = 11;
  if (s.guard) {
    s.guard--;
    pop(s, s.player, 'INSURED', ink[1]);
    return;
  }
  s.hp--;
  pop(s, s.player, '−1', '#ff547b', 55);
  if (s.hp <= 0) s.mode = 'lost';
}
function hit(s: Run, m: Debtor, power: number) {
  if (m.hp <= 0) return;
  const amount = Math.round(power * (s.stage === 2 && !m.chill && !m.mark ? 0.55 : 1));
  m.hp -= amount;
  m.flash = 5;
  if (amount > 50) pop(s, m, '' + amount, '#ffea98');
  if (m.hp > 0) return;
  if (m.k >= 13) {
    s.medals |= 1 << (m.k - 13);
    s.notes += 8;
    s.rerolls++;
    pop(s, m, 'BOUNTY +$8', ink[0]);
  }
  s.kills++;
  s.combo++;
  s.chain = 175;
  s.score += Math.min(10, s.combo) * 100;
  if (s.kills % 6 === 0) s.notes++;
  pop(s, m, s.combo > 2 ? '×' + s.combo : '', ink[m.stamp], m.r + 20);
  if (m.mark > 0) {
    const reach = s.perks.includes(4) ? 350 : 175;
    pop(s, m, 'DEFAULT', ink[4], reach);
    for (const n of s.debtors)
      if (n.hp > 0 && distance(m, n) < reach) {
        if (s.perks.includes(4)) n.mark = 250;
        hit(s, n, 66);
      }
  }
}
function explode(s: Run, b: Shot) {
  const r = s.perks.includes(6) ? 152 : 98;
  pop(s, b, '', ink[5], r);
  for (const n of s.debtors) if (n.hp > 0 && distance(b, n) < n.r + r) hit(s, n, b.power * 0.65);
}
export function closest(s: Run, p: Vec, skip: number[] = []) {
  let best: Debtor | undefined,
    min = Infinity;
  for (const n of s.debtors)
    if (n.hp > 0 && !skip.includes(n.id)) {
      const d = distance(n, p);
      if (d < min) {
        best = n;
        min = d;
      }
    }
  return best;
}
function fire(s: Run, a: number, script: number[], power: number, p: Vec = s.player) {
  if (s.shots.length > 125) return;
  s.shots.push({
    x: p.x,
    y: p.y,
    ...vector(a, 8.5),
    life: 200,
    power,
    delay: 7,
    script: script.slice(),
    seek: false,
    mark: false,
    ice: false,
    blast: false,
    bank: 0,
    orbit: 0,
    angle: a,
    arrive: false,
    hit: [],
  });
}
function stampShot(s: Run, b: Shot) {
  const v = b.script.shift()!;
  b.delay = 11;
  switch (v) {
    case 0: {
      const a = Math.atan2(b.vy, b.vx);
      b.power *= 0.81;
      Object.assign(b, vector(a - 0.33, 9));
      if (s.shots.length < 125)
        s.shots.push({ ...b, ...vector(a + 0.33, 9), script: b.script.slice(), hit: b.hit.slice() });
      break;
    }
    case 1:
      b.seek = true;
      break;
    case 2:
      b.arrive = true;
      b.hit = [];
      break;
    case 3:
      b.orbit = 58;
      b.angle = axis(s.player, b);
      break;
    case 4:
      b.mark = true;
      break;
    case 5:
      explode(s, b);
      b.blast = true;
      break;
    case 7:
      b.ice = true;
      break;
    case 8:
      b.bank += 3;
      break;
  }
}
function stepShot(s: Run, b: Shot) {
  b.life--;
  if (!b.arrive && !b.orbit && b.script.length && --b.delay <= 0) stampShot(s, b);
  if (b.orbit) {
    b.orbit--;
    b.angle += 0.14;
    b.x = s.player.x + 100 * Math.cos(b.angle);
    b.y = s.player.y + 100 * Math.sin(b.angle);
    if (!b.orbit) Object.assign(b, vector(axis(b, closest(s, b) ?? s.player), 9));
  } else {
    if (b.arrive) {
      if (distance(s.player, b) <= 16) {
        b.arrive = false;
        b.delay = 0;
        b.hit = [];
        const a = axis(b, closest(s, b) ?? s.player);
        if (s.perks.includes(0)) fire(s, a, [1], 38, b);
        if (!b.script.length) {
          b.life = 0;
          return;
        }
        Object.assign(b, vector(a, 8));
      } else Object.assign(b, vector(axis(b, s.player), 13));
    } else if (b.seek) {
      const n = closest(s, b, b.hit);
      if (n) {
        const a = axis(b, n),
          v = Math.atan2(b.vy, b.vx);
        Object.assign(b, vector(v + clamp(Math.atan2(Math.sin(a - v), Math.cos(a - v)), -0.17, 0.17), 9));
      }
    }
    b.x += b.vx;
    b.y += b.vy;
  }
  if (b.x < 30 || b.x > 1170 || b.y < 48 || b.y > 650) {
    if (!b.bank && !b.orbit && !b.arrive) {
      b.life = 0;
      return;
    }
    if (b.bank) {
      if (b.x < 30 || b.x > 1170) b.vx *= -1;
      if (b.y < 48 || b.y > 650) b.vy *= -1;
      b.bank--;
      b.power = Math.min(150, 2 * b.power + (s.perks.includes(10) ? 16 : 0));
      b.x = clamp(b.x, 31, 1169);
      b.y = clamp(b.y, 49, 649);
      b.hit = [];
    }
  }
  for (const m of s.debtors)
    if (m.hp > 0 && !b.hit.includes(m.id) && distance(b, m) < m.r + 9) {
      b.hit.push(m.id);
      if (b.mark) m.mark = 300;
      hit(
        s,
        m,
        b.power * (s.perks.includes(3) && distance(s.player, m) < 162 ? 1.65 : 1) +
          (m.chill ? (s.perks.includes(1) ? 42 : 18) : 0),
      );
      if (b.ice) m.chill = 108;
      if (b.blast) explode(s, b);
      if (!b.orbit && !b.bank && !b.arrive && b.script.length === 0) {
        b.life = 0;
        break;
      }
    }
}
function shoot(s: Run, m: Debtor, a: number, v: number, stamp = m.stamp) {
  s.bills.push({ x: m.x, y: m.y, ...vector(a, v), stamp, id: m.id, time: 450 });
}
function enemy(s: Run, m: Debtor) {
  const boss = m.k >= 8,
    p = s.player,
    d = distance(m, p),
    a = axis(m, p),
    speed = (m.chill ? 0.48 : 1) * (s.hard ? 1.14 : 1);
  m.flash = Math.max(0, m.flash - 1);
  m.mark = Math.max(0, m.mark - 1);
  m.chill = Math.max(0, m.chill - 1);
  if (m.wind > 0) {
    m.wind--;
    if (!m.wind) Object.assign(m, vector(a, 11));
  } else if (Math.hypot(m.vx, m.vy) > 1) {
    m.x += m.vx;
    m.y += m.vy;
    m.vx *= 0.94;
    m.vy *= 0.94;
  } else {
    const space = boss ? 295 : [126, 235, 80, 270, 300, 150, 260, 85][m.k];
    const push = clamp((d - space) / 80, -1, 1),
      turn = Math.sin((s.t + m.id * 50) / 91);
    const v = (boss ? 1.55 : m.k === 1 ? 1.95 : 1.18) * speed;
    m.x += v * (Math.cos(a) * push + Math.sin(a) * turn);
    m.y += v * (Math.sin(a) * push - Math.cos(a) * turn);
  }
  m.x = clamp(m.x, 72, 1128);
  m.y = clamp(m.y, 90, 594);
  if (d < 17 + m.r) hurt(s);
  if (--m.cool > 0) return;
  m.phase++;
  const fast = s.hard || m.hp < m.max * 0.42;
  if (!boss) {
    if ((m.k === 2 || m.k === 7) && m.phase % 2 === 0) m.wind = 35;
    else {
      shoot(s, m, a, 3.15 + s.area * 0.21);
      if (m.k === 3 || m.k === 6) {
        shoot(s, m, a + 0.33, 3);
        shoot(s, m, a - 0.33, 3);
      }
    }
    m.cool = 117 + (m.k % 3) * 18 - s.area * 5;
    return;
  }
  if (m.k >= 13) {
    // Rival collectors photocopy your receipt. Leave a cheap stamp in their way.
    m.stamp = s.receipt[(m.phase - 1) % 3];
    if (m.stamp < 0) m.stamp = 1;
    m.cool = fast ? 51 : 77;
    if (m.k === 13) {
      for (let j = 0; j < 8; j++) shoot(s, m, a + (j * tau) / 8, 3.6);
      if (m.phase % 3 === 0) m.wind = 34;
    } else if (m.k === 14) {
      for (let j = -2; j <= 2; j++) shoot(s, m, a + j * 0.2, 4.4);
      s.hazards.push({ ...p, t: 68, r: 96 });
    } else {
      for (let j = 0; j < 11; j++) shoot(s, m, m.phase * 0.4 + (j * tau) / 11, 2.5 + j * 0.17);
    }
    return;
  }
  m.cool = fast ? 69 : 95;
  m.stamp = (m.stamp + 1) % 9;
  if (s.area === 0 || m.phase % 4 === 0) {
    const n = fast ? 15 : 10;
    for (let j = 0; j < n; j++) shoot(s, m, a + (j * tau) / n, 3.3);
    if (m.phase % 4 === 0) m.wind = 39;
  } else if (s.area === 1) {
    for (let j = -2; j <= 2; j++) shoot(s, m, a + j * 0.2, 4.5);
    s.hazards.push({ ...p, t: 83, r: 108 });
  } else if (s.area === 2) {
    for (let j = 0; j < 12; j++) shoot(s, m, (tau * j) / 12 + m.phase, 2.5 + (j % 3));
    m.cool = fast ? 38 : 56;
  } else if (s.area === 3) {
    for (let j = 0; j < 12; j++) shoot(s, m, a + Math.cos(j) * 0.85, 2.6 + j * 0.22);
    for (let j = 0; j < 3; j++) s.hazards.push({ x: 210 + rng(s) * 800, y: 120 + rng(s) * 400, t: 72, r: 107 });
  } else {
    if (m.phase % 4 === 1) {
      s.lock = 250;
      s.stolen = s.receipt[1] >= 0 ? s.receipt[1] : 1;
      pop(s, m, 'SEIZED: ' + verbs[s.stolen], ink[0]);
    }
    for (let j = -3; j <= 3; j++) shoot(s, m, a + j * 0.23, 3.3, s.stolen >= 0 ? s.stolen : m.stamp);
    if (s.stolen === 5) s.hazards.push({ ...p, t: 85, r: 133 });
  }
  if (m.phase % 5 === 0 && s.debtors.length < 6)
    for (const x of [120, 1080]) spawn(s, (s.area + 1) % 8, { x, y: 180 }, m.stamp);
}
function catchBill(s: Run, b: Bill) {
  s.grip = 0;
  s.catches++;
  s.seen |= 1 << b.stamp;
  s.chain = 210;
  s.combo++;
  s.score += 300;
  s.catchCd = 10;
  if (s.catches % 6 === 0) s.hp = Math.min(s.max, s.hp + 1);
  const i = s.receipt.indexOf(-1);
  if (i >= 0) s.receipt[i] = b.stamp;
  else {
    if (s.bag.length === 6) s.bag.shift();
    s.bag.push(b.stamp);
  }
  pop(s, s.player, '+' + verbs[b.stamp].toUpperCase(), ink[b.stamp], radius(s));
  const owner = s.debtors.find((m) => m.id === b.id);
  if (owner) hit(s, owner, 84 + s.area * 10);
  if (s.medals & 1) fire(s, axis(s.player, closest(s, s.player) ?? s.player), [1], 62);
  if (s.stage === 4) for (const d of [-0.5, 0, 0.5]) fire(s, d, [1], 50);
  if (s.perks.includes(5)) {
    s.dashCd = Math.floor(s.dashCd / 2);
    for (const n of s.bills) if (distance(n, s.player) < 200) n.time = 0;
  }
}
export function step(s: Run, i: Controls) {
  if (s.mode !== 'play') return;
  s.t++;
  s.elapsed++;
  s.events = s.events.filter((e) => --e.t > 0);
  for (const key of ['shake', 'dashCd', 'grip', 'catchCd', 'dash', 'iframes', 'lock'] as const)
    if (s[key]) s[key]--;
  if (s.chain > 0 && !--s.chain) s.combo = 0;
  if (s.batch < total(s) && (s.t >= s.next || (!s.debtors.length && s.t >= s.next - 390))) batch(s);
  const p = s.player,
    len = Math.hypot(i.x, i.y) || 1;
  if (i.x) s.face = Math.sign(i.x);
  if (i.dash && !s.dashCd) {
    s.dashCd = 70 - s.training[2] * 6;
    s.dash = 12;
    Object.assign(p, vector(i.x || i.y ? Math.atan2(i.y, i.x) : s.face > 0 ? 0 : Math.PI, 14));
    if (s.medals & 2) {
      const mine = { x: p.x, y: p.y };
      pop(s, mine, '', ink[5], 182);
      for (const n of s.debtors) if (distance(mine, n) < 182) hit(s, n, 110);
    }
    if (s.stage === 1) s.hazards.push({ ...p, t: 72, r: 99 });
    if (s.perks.includes(7))
      for (const d of [-0.18, 0.18]) fire(s, Math.atan2(-p.vy, -p.vx) + d, print(s.receipt), 24);
  }
  if (i.catch && !s.catchCd) {
    s.grip = 22;
    s.catchCd = s.perks.includes(9) ? 36 : 55;
  }
  if (!s.dash) {
    p.vx = (i.x / len) * 4.8;
    p.vy = (i.y / len) * 4.8;
  }
  p.x = clamp(p.x + p.vx, 55, 1145);
  p.y = clamp(p.y + p.vy, 77, 609);
  const n = closest(s, p);
  if (n && --s.gun <= 0) {
    const a = axis(p, i.aim ?? n),
      script = print(s.receipt.map((v, j) => (j === 1 && s.lock ? -1 : v)));
    const power = 20 + s.training[0] * 1.6;
    if (s.medals & 4 && s.shotNo % 3 === 2) script.unshift(8);
    fire(s, a, script, power);
    s.shotNo++;
    if (s.shotNo % 4 === 0 && s.perks.includes(2))
      for (const d of [-0.4, 0.4]) fire(s, a + d, script, power * 0.75);
    s.gun = s.hp < s.max * 0.5 && s.perks.includes(11) ? 13 : 21;
  }
  for (const m of s.debtors.slice()) if (m.hp > 0) enemy(s, m);
  for (const b of s.shots.slice()) stepShot(s, b);
  s.shots = s.shots.filter((b) => b.life > 0);
  for (const b of s.bills) {
    if (b.time-- <= 0) continue;
    if (b.time === 395 && ((s.stage === 3 && b.stamp % 2 === 1) || (s.lock && b.stamp === 0))) {
      for (const da of [-0.42, 0.42])
        s.bills.push({ ...b, ...vector(Math.atan2(b.vy, b.vx) + da, 3.3), time: 200 });
    }
    if (s.lock && b.stamp === 6 && b.time === 426)
      s.bills.push({ ...b, x: b.x - b.vx * 23, y: b.y - b.vy * 23, time: 240 });
    if (s.lock && b.stamp === 4 && b.time === 396) s.hazards.push({ ...b, t: 99, r: 135 });
    if (s.lock && b.stamp === 2 && b.time === 380) Object.assign(b, vector(axis(b, p), 4.1));
    if (s.lock && b.stamp === 3 && b.time > 310) Object.assign(b, vector(Math.atan2(b.vy, b.vx) + 0.024, 3.2));
    if (s.lock && b.stamp === 7 && b.time === 355) s.hazards.push({ ...b, t: 66, r: 93 });
    if (s.lock && b.stamp === 8 && b.time > 280) {
      if (b.x < 28 || b.x > 1172) b.vx *= -1;
      if (b.y < 40 || b.y > 631) b.vy *= -1;
    }
    if (s.lock && b.id === s.debtors[0]?.id && b.stamp === 1) {
      const v = Math.atan2(b.vy, b.vx),
        a = axis(b, p);
      Object.assign(b, vector(v + 0.018 * Math.sign(Math.sin(a - v)), 3.5));
    }
    b.x += b.vx;
    b.y += b.vy;
    const d = distance(b, p);
    if (s.grip && d < radius(s)) {
      catchBill(s, b);
      b.time = 0;
    } else if (d < 26 && !s.dash) {
      hurt(s);
      b.time = 0;
    }
  }
  s.bills = s.bills.filter((b) => b.time > 0 && b.x > -15 && b.x < 1215 && b.y > -10 && b.y < 690);
  for (const h of s.hazards) if (--h.t === 0 && distance(h, p) < h.r) hurt(s);
  s.hazards = s.hazards.filter((h) => h.t > 0);
  s.debtors = s.debtors.filter((m) => m.hp > 0);
  if (s.mode === 'play' && s.batch >= total(s) && !s.debtors.length) {
    s.score += s.hp * 100;
    if (s.stage === 7) {
      s.mode = 'won';
      s.notes += 8;
    } else {
      s.mode = 'shop';
      offers(s);
    }
  }
}
