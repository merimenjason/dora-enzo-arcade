// Kallang 1988. League ledger and persistent club simulation. No renderer or clock.
export const clubName = 'Kallang Voltage';
export const SAVE = 'kallang-voltage-v1';
export const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
export const skaters = [
  {
    name: 'Dora',
    tag: 'The rocket',
    bio: 'Cut inside. Then cut inside the inside.',
    accent: '#ff5241',
    pace: 5,
    guard: 2,
    link: 3,
    fee: 0,
  },
  {
    name: 'Enzo',
    tag: 'The anchor',
    bio: 'Skates like a fridge. Hits like two.',
    accent: '#22d9db',
    pace: 3,
    guard: 5,
    link: 2,
    fee: 0,
  },
  {
    name: 'Mr Goh',
    tag: 'Accounts • 57',
    bio: 'Punches out at six. Shoulder checks at seven.',
    accent: '#ffd55c',
    pace: 1,
    guard: 4,
    link: 3,
    fee: 0,
  },
  {
    name: 'Pip',
    tag: 'Secondary 4 • 16',
    bio: 'Mum signed the waiver. Dad is still reading it.',
    accent: '#cb8aff',
    pace: 5,
    guard: 1,
    link: 2,
    fee: 0,
  },
  {
    name: 'Ah Ma',
    tag: 'Retired • allegedly',
    bio: 'Brings sliced oranges. Has three warrants for speeding.',
    accent: '#52ecde',
    pace: 2,
    guard: 2,
    link: 5,
    fee: 0,
  },
  {
    name: 'Benny',
    tag: 'Big breakfast',
    bio: 'Says sorry before every collision. Never after.',
    accent: '#ff9341',
    pace: 2,
    guard: 5,
    link: 3,
    fee: 95,
  },
  {
    name: 'Kit',
    tag: 'Cat burglar',
    bio: 'Has never used the front door.',
    accent: '#ff78c3',
    pace: 5,
    guard: 2,
    link: 4,
    fee: 150,
  },
  {
    name: 'Nora',
    tag: 'The soprano',
    bio: 'Calls the play so loudly the next rink runs it.',
    accent: '#ffdc62',
    pace: 3,
    guard: 3,
    link: 5,
    fee: 165,
  },
  {
    name: 'Chomp',
    tag: 'Floor inspector',
    bio: 'Has tasted every parquet in the league.',
    accent: '#b7fc52',
    pace: 2,
    guard: 6,
    link: 4,
    fee: 185,
  },
  {
    name: 'Faye',
    tag: 'The getaway',
    bio: 'Leaves the autograph queue before the pen lands.',
    accent: '#bb8aff',
    pace: 6,
    guard: 2,
    link: 4,
    fee: 200,
  },
  {
    name: 'Raju',
    tag: 'Trunk line',
    bio: 'Once blocked a bus. It was on the wrong route.',
    accent: '#ff7658',
    pace: 3,
    guard: 6,
    link: 3,
    fee: 220,
  },
  {
    name: 'Siva',
    tag: 'The headliner',
    bio: 'His press conference has its own press conference.',
    accent: '#ffe45e',
    pace: 5,
    guard: 5,
    link: 4,
    fee: 265,
  },
  {
    name: 'Lamb Chop',
    tag: 'Free agent',
    bio: 'Half the mass is wool. The other half is trouble.',
    accent: '#69e4ff',
    pace: 2,
    guard: 5,
    link: 5,
    fee: 115,
  },
  {
    name: 'Milo',
    tag: 'Free agent',
    bio: 'Caffeine makes him sleepy. He sticks to condensed milk.',
    accent: '#fc77b9',
    pace: 5,
    guard: 2,
    link: 4,
    fee: 125,
  },
];
// Each support skater contributes a trait to the starting four. Dora and Enzo’s
// specialities only apply when they are the active jammer.
export const traits = [
  'Rocket feet • Faster cuts with the sash',
  'Centre of gravity • Checks cost half the speed',
  'Overtime • Earn $3 per check, up to $18',
  'Spines • One extra point per late cut',
  'Orange slices • Both skaters recover on a swap',
  'Breakfast shift • Extra time to brace',
  'Pickpocket • Steal the sash from further away',
  'On the air • Faster whip recovery',
  'Lockjaw • Reach further with checks',
  'Sea breeze • Sprints use less stamina',
  'Freight train • A wider defensive wall',
  'Encore • Thunder Lap lasts a second longer',
  'Woolly padding • Lose less time on impact',
  'Sugar rush • Quicker sash recovery',
];
export const teams = [
  {
    name: 'Bedok Bangers',
    code: 'BDK',
    rink: 'Bedok Town Hall',
    hue: 0,
    quip: 'You brought your accountant? Good. Count the bruises.',
    reply: 'I do payroll too.',
    scout: 'Benny holds his line. Skate around his two-person wall.',
    twist: 'The immovable breakfast',
    headline: 'BEDOK TOASTED',
    target: 3,
  },
  {
    name: 'Orchard Flash',
    code: 'ORC',
    rink: 'The Emerald Bowl',
    hue: 45,
    quip: 'Love the helmets. Were they free with the rice cooker?',
    reply: 'Two years’ warranty. How about yours?',
    scout: 'Kit follows your first move. Show the outside lane, then cut in late.',
    twist: 'Mirror your line',
    headline: 'CAT CAUGHT NAPPING',
    target: 4,
  },
  {
    name: 'Jurong Radio',
    code: 'JUR',
    rink: 'Bird Park Pavilion',
    hue: -44,
    quip: 'Good evening, listeners. The forecast is pain.',
    reply: 'Please stay tuned for a correction.',
    scout: 'Their wall splits into two wings. Take the middle as the gap opens.',
    twist: 'Split walls',
    headline: 'RADIO SILENCE',
    target: 5,
  },
  {
    name: 'Geylang Gators',
    code: 'GEY',
    rink: 'The Floodlights',
    hue: 95,
    quip: 'You know what goes well with a bun? Chinchilla.',
    reply: 'Do you need a bib?',
    scout: 'Three wide and armour-plated. Give Enzo the sash or slingshot through.',
    twist: 'Three across',
    headline: 'GATORS LOSE BITE',
    target: 6,
  },
  {
    name: 'Katong Comets',
    code: 'KAT',
    rink: 'East Coast Moonlight',
    hue: -87,
    quip: 'Look out to sea. That’s your chances sailing away.',
    reply: 'Good thing I packed a snorkel.',
    scout: 'Faye cuts across the track at the last second. Save your check.',
    twist: 'Late switch',
    headline: 'COMETS GROUNDED',
    target: 7,
  },
  {
    name: 'Tuas Heavy',
    code: 'TUA',
    rink: 'Freight Shed 8',
    hue: 150,
    quip: 'They said this floor could hold me. I have my doubts.',
    reply: 'There’s another floor underneath.',
    scout: 'Raju charges through thin walls. Brace right before he reaches you.',
    twist: 'Heavy jammer',
    headline: 'FREIGHT DELAYED',
    target: 8,
  },
  {
    name: 'Tanglin Tigers',
    code: 'TAN',
    rink: 'Kallang Night Final',
    hue: -15,
    quip: 'I saved you seats for the final. Up in the stands.',
    reply: 'You’ll have a perfect view from there.',
    scout: 'Siva borrows every trick in the book. Watch the captain and vary your line.',
    twist: 'Copycat captain',
    headline: 'PAPER TIGERS',
    target: 9,
  },
];
export const tactics = [
  {
    name: 'Arrowhead',
    detail: 'Partner runs ahead. Longer throws and the quickest sprint. Narrow defensive wall.',
  },
  { name: 'Picket fence', detail: 'Hold a wider wall with slower feet. Easier checks and safer collisions.' },
  {
    name: 'Switchback',
    detail: 'Quicker sash exchanges and lateral cuts. Shorter throws. Ideal for faking out scouts.',
  },
];
export const goals = [
  'Throw through a wall',
  'Land three clean checks',
  'Steal two passes with the sash',
  'Shut out a rush with a perfect brace',
  'Link four passes without a hit',
  'Beat a wall with a late cut',
  'Win the match by five',
];
export type Club = ReturnType<typeof fresh>;
export const zeros = (n: number) => Array<number>(n).fill(0);
export function fresh() {
  return {
    season: 1,
    week: 0,
    money: 70,
    formation: 0,
    pair: [2, 4],
    owned: [0, 1, 2, 3, 4],
    level: zeros(14),
    strain: zeros(14),
    xp: zeros(14),
    training: zeros(14),
    crowns: 0,
    won: 0,
    losses: 0,
    table: zeros(8),
    stats: zeros(7),
    rivals: zeros(7),
    medals: zeros(14),
    history: [] as string[],
    habits: zeros(5),
    playoff: [] as number[],
    series: [0, 0],
    best: 0,
    ending: '' as '' | 'cut' | 'out' | 'champion',
    course: 0,
    assisted: false,
  };
}
export function load(raw: string | null): Club {
  const s = fresh();
  if (!raw) return s;
  try {
    const data = JSON.parse(raw);
    for (const [key, val] of Object.entries(s)) {
      const v = data[key];
      if (key === 'habits' && Array.isArray(v) && v.length === 4) v.push(0);
      if (Array.isArray(val)) {
        if (!Array.isArray(v) || v.length > 32 || (val.length > 0 && key !== 'owned' && val.length !== v.length))
          return fresh();
        if (
          key === 'history'
            ? v.some((a) => typeof a !== 'string' || a.length > 250)
            : v.some((a) => !Number.isSafeInteger(a) || a < 0 || a > 9999999)
        )
          return fresh();
      } else if (
        typeof v !== typeof val ||
        (typeof val === 'number' && (!Number.isSafeInteger(v) || v < 0 || v > 9999999))
      )
        return fresh();
    }
    const g: Club = Object.assign(s, Object.fromEntries(Object.keys(s).map((k) => [k, data[k]])));
    if (
      g.season < 1 ||
      g.week > 16 ||
      g.formation > 2 ||
      !['', 'out', 'cut', 'champion'].includes(g.ending) ||
      g.owned.some((j) => !skaters[j]) ||
      new Set(g.owned).size !== g.owned.length ||
      [0, 1, 2, 3, 4].some((n) => !g.owned.includes(n)) ||
      g.pair[0] === g.pair[1] ||
      g.pair.some((j) => j < 2 || !g.owned.includes(j)) ||
      g.level.some((n) => n > 5) ||
      g.training.some((n) => n > 2) ||
      g.strain.some((n) => n > 2) ||
      g.playoff.some((n) => n > 6) ||
      (g.week >= 14 && g.playoff.length !== 3) ||
      g.series.some((n) => n > 2)
    )
      return fresh();
    return g;
  } catch {
    return fresh();
  }
}
export function lineup(c: Club) {
  return [0, 1, ...c.pair];
}
export function rating(c: Club, i: number, k: 'pace' | 'guard' | 'link') {
  return Math.max(
    1,
    skaters[i][k] +
      c.level[i] * 0.38 +
      (c.level[i] && c.training[i] === ['pace', 'guard', 'link'].indexOf(k) ? 1 : 0) -
      c.strain[i] * 0.8,
  );
}
export const ladder = (c: Club) =>
  Array.from({ length: 8 }, (_, i) => i).sort((a, b) => c.table[b] - c.table[a] || b - a);
export const opp = (c: Club) => (c.week >= 14 ? c.playoff[c.week - 14] : c.week % 7);
export function scout(c: Club) {
  const n = Math.max(...c.habits);
  return n >= 4 && n >= c.habits.reduce((a, b) => a + b, 0) * 0.37 ? c.habits.indexOf(n) : -1;
}
export const counters = [
  'Inside traps',
  'Outside traps',
  'Shorter throw protection',
  'Captain shadows your partner',
  'Marshals watch for checks',
];
export const grudge = (c: Club, id = opp(c)) => c.rivals[id] >= 2;
export const captain = (c: Club, id: number) => {
  const absent = new Set([...c.owned.filter((j) => j >= 5), ...lineup(c)]);
  if (!absent.has(id + 5)) return id + 5;
  const reserves = skaters.map((_, j) => j).filter((j) => j >= 2 && !absent.has(j));
  return reserves[(c.season + id) % reserves.length];
};
export const scoutNote = (c: Club, id: number) =>
  teams[id].scout.replace(skaters[id + 5].name, skaters[captain(c, id)].name);
export function market(c: Club) {
  return [12, 13, ...Array.from({ length: Math.min(7, c.week) }, (_, i) => 5 + i)]
    .filter((n) => !c.owned.includes(n))
    .sort((a, b) => Math.sin(13 * c.week + a) - Math.sin(13 * c.week + b))
    .slice(0, 4);
}
export const stage = (c: Club) =>
  c.week >= 14
    ? ['Quarter-final', 'Semi-final', 'Grand final'][c.week - 14]
    : 'League • Week ' + (c.week + 1) + ' / 14';
export function sign(c: Club, i: number) {
  if (!market(c).includes(i) || c.money < skaters[i].fee || c.ending) return false;
  c.owned.push(i);
  c.money -= skaters[i].fee;
  return true;
}
export function trainCost(c: Club, i: number) {
  return 30 + c.level[i] * 15;
}
export function train(c: Club, i: number, k: number) {
  if (!c.owned.includes(i) || k < 0 || k > 2 || c.money < trainCost(c, i) || c.level[i] >= 5 || c.xp[i] < 1)
    return false;
  c.training[i] = k;
  c.money -= trainCost(c, i);
  c.xp[i]--;
  c.level[i]++;
  return true;
}
export function treat(c: Club, i: number) {
  if (!c.owned.includes(i) || !c.strain[i] || c.money < 25) return false;
  c.money -= 25;
  c.strain[i] = 0;
  return true;
}
export function lineupChange(c: Club, i: number, slot: number) {
  if (![0, 1].includes(slot) || i < 2 || !c.owned.includes(i)) return;
  const old = c.pair[slot],
    other = 1 - slot;
  if (c.pair[other] === i) c.pair[other] = old;
  c.pair[slot] = i;
}
export function nextSeason(c: Club) {
  if (!c.ending) return;
  const s = fresh();
  Object.assign(c, {
    ...s,
    owned: c.owned,
    level: c.level,
    xp: c.xp,
    training: c.training,
    money: c.money + 80,
    pair: c.pair,
    formation: c.formation,
    season: c.season + 1,
    history: c.history,
    course: c.course,
    crowns: c.crowns,
    assisted: c.assisted,
    rivals: c.rivals,
    best: c.best,
  });
}
export function advance(c: Club, win: boolean) {
  const id = opp(c);
  if (c.week < 14) {
    c.table[win ? 7 : id]++;
    // Rotate an eight-team schedule, with Voltage fixed at the top.
    for (let k = 1; k <= 3; k++) {
      const a = (id + k) % 7,
        b = (id + 7 - k) % 7;
      c.table[Math.sin((c.week + 1) * 87 + k * 451 + c.season) + 0.13 * (a - b) > 0 ? a : b]++;
    }
    c.week++;
    if (c.week === 14) {
      const order = ladder(c);
      const place = order.indexOf(7);
      // Top six qualify. Top two get a bye. A seeded upset selects the other semi-finalist.
      const seeds = order.filter((i) => i !== 7);
      c.playoff = [
        seeds[place < 2 ? 4 : place === 2 ? 4 : place === 3 ? 3 : place === 4 ? 3 : 2],
        seeds[place === 0 ? 1 : 0],
        seeds[place === 0 ? 0 : 1],
      ];
      if (place >= 6) c.ending = 'cut';
      else if (place < 2) c.week++;
    }
  } else {
    c.series[win ? 0 : 1]++;
    if (c.series[1] >= 2) c.ending = 'out';
    if (c.series[0] >= 2) {
      if (c.week === 16) {
        c.ending = 'champion';
        c.crowns++;
      } else {
        c.week++;
        c.series = [0, 0];
      }
    }
  }
}
