// Platform Pals. A season is one shift. The simulation runs at 25 fixed ticks per second.
export const LENGTH = 48,
  DAYS = 60,
  KEY = 'arcade-platform-pals-v1';
export const SLOTS = [
  [52, 166],
  [119, 154],
  [281, 154],
  [348, 166],
  [299, 294],
  [355, 273],
];
export const shops: [string, number, number, string][] = [
  ['Kaya Toast', 150, 9, 'Breakfast favourite.'],
  ['Kopi', 120, 8, 'Morning rush favourite.'],
  ['News', 100, 7, 'Quick purchases for busy readers.'],
  ['Boba', 170, 13, 'Double on hot days.'],
  ['Bakery', 190, 12, 'Popular after school.'],
  ['Gifts', 255, 17, 'Double at Marsey Con or the airport.'],
  ['Bench', 85, 0, '3 seconds more patience.'],
  ['Fan', 130, 0, '15% faster gates.'],
  ['Garden', 95, 0, 'One extra heart per train.'],
  ['Durian', 370, 26, 'Huge margins. The smell costs 2s of patience.'],
  ['Curry Puff', 210, 14, 'Ultra fast service.'],
  ['Sports', 315, 19, 'Double on match days.'],
  ['Mini Mart', 440, 19, 'Double after 6 pm.'],
  ['Ice Cream', 265, 16, 'Double in a heatwave.'],
  ['Arcade', 560, 32, 'A long stop for fans.'],
  ['Fountain', 325, 0, 'Adds 2 reputation per train.'],
  ['Vending', 220, 11, 'Instant service.'],
  ['Info', 285, 0, 'Cuts walking time by 15%.'],
];
export type Pair = [number, number, string, string, string];
export const pairs: Pair[] = [
  [
    0,
    1,
    'Singapore Breakfast',
    '+40% morning sales',
    'A hot drink with toast.',
  ],
  [3, 4, 'After School', '+45% after 2 pm', 'Fresh bread and a cold drink.'],
  [
    2,
    6,
    'Uncle’s Corner',
    '+60% newspaper sales',
    'A seat for the morning paper.',
  ],
  [5, 8, 'Garden City', '+55% souvenir sales', 'Souvenirs among the flowers.'],
  [7, 6, 'Cool Down', '+4s patience', 'Sit in the breeze.'],
  [3, 5, 'Fan Club', '+50% at Marsey Con', 'A drink with your souvenir.'],
  [
    7,
    9,
    'Forbidden Fruit',
    '−3s patience, +90% durian',
    'Blow that smell everywhere.',
  ],
];
// Each group has a distinct specialisation. Every pair has its own clue and entry.
const specials: [number, number, string][] = [
  [0, 2, 'Morning Edition'],
  [0, 4, 'Double Carbs'],
  [0, 6, 'Toast Break'],
  [0, 10, 'Breakfast Box'],
  [0, 12, 'Early Bird'],
  [0, 13, 'Ice Cream Sandwich'],
  [1, 2, 'Press Club'],
  [1, 4, 'Baker’s Brew'],
  [1, 6, 'Kopi Chat'],
  [1, 8, 'Garden Café'],
  [1, 10, 'Tea Break'],
  [1, 12, 'Night Owl'],
  [1, 13, 'Kopi Float'],
  [2, 5, 'Postcard Stand'],
  [2, 11, 'Sports Pages'],
  [2, 12, 'Sunday Paper'],
  [2, 17, 'Travel Guide'],
  [3, 6, 'Bubble Break'],
  [3, 7, 'Cool Pearls'],
  [3, 9, 'King of Drinks'],
  [3, 11, 'Half Time'],
  [3, 13, 'Sugar Rush'],
  [3, 14, 'High Score'],
  [4, 5, 'Souvenir Tin'],
  [4, 8, 'Picnic Loaf'],
  [4, 9, 'Durian Puffs'],
  [4, 10, 'Pastry Parade'],
  [4, 12, 'Fresh Delivery'],
  [4, 13, 'Waffle Cone'],
  [5, 9, 'Local Legend'],
  [5, 11, 'Team Colours'],
  [5, 12, 'Last Minute'],
  [5, 14, 'Prize Counter'],
  [5, 17, 'Welcome Pack'],
  [6, 8, 'Pocket Park'],
  [6, 15, 'Waterfront'],
  [6, 16, 'Snack Stop'],
  [7, 13, 'Cold Front'],
  [7, 14, 'Cool Cabinet'],
  [7, 15, 'Misty Morning'],
  [8, 9, 'Fruit Grove'],
  [8, 13, 'Garden Scoops'],
  [8, 15, 'Botanic Gardens'],
  [9, 10, 'Strong Flavours'],
  [9, 13, 'D24 Sundae'],
  [10, 11, 'Match Snack'],
  [10, 12, 'Quick Bite'],
  [10, 16, 'Snack Run'],
  [11, 14, 'Championship'],
  [11, 16, 'Hydration'],
  [12, 16, 'Last Train'],
  [13, 14, 'Bonus Round'],
  [14, 16, 'Extra Life'],
];
for (const [a, b, name] of specials)
  pairs.push([
    a,
    b,
    name,
    shops[a][2] + shops[b][2] ? '+30% paired sales' : '+2s patience',
    shops[a][0] +
      ' + ' +
      [
        'toast',
        'coffee',
        'reading',
        'pearls',
        'bread',
        'a souvenir',
        'a seat',
        'a breeze',
        'flowers',
        'a spiky fruit',
        'a spicy pastry',
        'a match',
        'groceries',
        'a cold dessert',
        'a joystick',
        'a splash',
        'a can',
        'directions',
      ][b],
  ]);
export const scenarios = [
  ['Heartland Beginnings', 'Start with $370 and a neighbourhood station.'],
  ['Orchard Rush', 'Visitors pay 40% more. Retail rents cost twice as much.'],
  [
    'Airport Express',
    'Start at Cat Airport. Travellers move more slowly with luggage.',
  ],
  [
    'Stadium Madness',
    'A match every other shift. Sports fans arrive in waves.',
  ],
  ['Underground City', 'Four original plots. The second wing costs half.'],
  ['Last Train Home', 'Night shifts only. More shoppers, shorter patience.'],
  [
    'Island Paradise',
    'Start at Kopi Coast. Tourist crowds follow the weather.',
  ],
  ['Sandbox', 'Unlimited money and hearts. Try any layout and station.'],
];
export const crew: [string, string, number, number, string][] = [
  ['Dora', 'Station Master', 0, 0, 'Adds 1 second of patience per level.'],
  ['Enzo', 'Operations Manager', 1, 0, 'Cuts gate delays by 7% per level.'],
  ['Marsey', 'Guest Relations', 6, 250, 'Extra hearts on each departure.'],
  [
    'Ollie',
    'Train Controller',
    4,
    450,
    'Shortens train intervals by 0.32s per level.',
  ],
  ['Pippo', 'Marketing', 5, 620, 'Attracts 2 more passengers per level.'],
  ['Bao', 'Food Critic', 12, 840, 'Adds 8% to shop takings per level.'],
  ['Rowan', 'Technician', 14, 1100, 'Reduces breakdown time and repair costs.'],
  [
    'Nori',
    'Platform Marshal',
    2,
    1450,
    'Fits one more passenger on each train per level.',
  ],
];
export const routes: [string, string, number, number, string][] = [
  ['Coast Line', 'Kopi Coast · Marsey Bay', 0, 0, 'coast'],
  ['Park Line', 'Panda Gardens · Takraw Park', 750, 45, 'park'],
  ['Airport Express', 'Cat Airport', 2400, 175, 'airport'],
  ['Night Loop', 'Marsey Bay · Orchard', 5400, 365, 'night'],
  ['Island Link', 'Kopi Coast · Otter Heights', 8300, 660, 'coast'],
  ['Garden Flyer', 'Panda Gardens · Cat Airport', 12500, 1050, 'park'],
];
export const venues: Record<string, string> = {
  station: 'Chinchilla Grove',
  coast: 'Kopi Coast',
  park: 'Panda Gardens',
  airport: 'Cat Airport',
  night: 'Marsey Bay',
};
export const events = [
  ['Fair skies', 'Kopi and toast earn extra before 10 am.'],
  ['Heatwave', 'Boba and ice cream sell for double.'],
  ['Marsey Con', 'Lots of cats. Gifts sell for double.'],
  ['Match day', 'Sports fans come in waves. Sports sales double.'],
  ['Thunderstorm', 'Commuters shelter inside. More shoppers.'],
  ['Signal fault', 'A stalled train needs repairs at midday.'],
  ['Concert', 'Expect a late wave of fans.'],
  ['New Year', 'Gifts and bakery sales double.'],
  ['Grand Prix', 'More visitors and double sports sales.'],
  ['Escalator fault', 'Arrivals slow until the escalator is fixed.'],
  ['School trip', 'Students flock to boba and the arcade.'],
  ['Otter parade', 'Otters bring friends and drink lots of boba.'],
];
// One request per year. Riders sign the book on a qualifying shift.
export const requests: [number, string, string][] = [
  [3, 'Toast before work', 'Run Singapore Breakfast and carry 24 riders.'],
  [6, 'A little souvenir', 'Sell $100 of gifts in one shift.'],
  [
    13,
    'Time for a rest',
    'Pair News with a Bench and hit the boarding target.',
  ],
  [4, 'The scenic route', 'Serve 60 riders with a Garden and a Fountain.'],
  [12, 'Packed lunch', 'Pair Curry Puff and Bakery and sell $450 in total.'],
  [5, 'Last-minute dash', 'Carry 65 riders with a Mini Mart on the platform.'],
  [2, 'School holidays', 'Sell $300 from Boba and Ice Cream combined.'],
  [7, 'Home game', 'Pair Sports with Vending and hit the boarding target.'],
  [14, 'Tropical treats', 'Sell $500 of Durian without a Fan.'],
  [
    6,
    'Beat my high score',
    'Pair the Arcade with Gifts. Take $1,200 across all shops.',
  ],
  [13, 'A quiet carriage', 'Serve 80 on Local with fewer than 10 late.'],
  [12, 'Food trail', 'Make sales at six different shops in one shift.'],
  [3, 'Morning papers', 'Sell $220 in News with Info next door.'],
  [4, 'Family outing', 'Arrange five active pairs. Get 100 aboard.'],
  [0, 'One last trip', 'Carry 120 riders and take $2,000 in shops.'],
];
export const goals: [string, number][] = [
  ['Pair kopi with kaya toast', 10],
  ['Carry 20 passengers', 15],
  ['Train a manager', 10],
  ['Connect the Park Line', 20],
  ['Find 3 shop sets', 20],
  ['Open the Airport Express', 30],
  ['Add a second wing', 30],
  ['Win 4 awards', 40],
  ['Link all 6 lines', 50],
  ['Earn five stars', 60],
];
export const names = [
  'Dora',
  'Enzo',
  'Nori',
  'Mr Tan',
  'Ollie',
  'Pippo',
  'Marsey',
  'Kopi',
  '',
  '',
  '',
  '',
  'Bao',
  'Ah Gong',
  'Rowan',
  'Pip',
];
export const reviews = [
  'Best connections',
  'Retail champion',
  'Happiest riders',
  'Fastest gates',
];
export const rivals = [
  'Snow Monkeys',
  'Nairobi Lions',
  'Marsey Cats',
  'Kopi Kings',
];
export type Passenger = {
  queue: number;
  id: number;
  kind: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
  slot: number;
  state: string;
  age: number;
  limit: number;
  speed: number;
  wait: number;
  moving: boolean;
  ready: boolean;
  dead: boolean;
  spent: number;
};
function shift() {
  return {
    t: 0,
    count: 0,
    sent: 0,
    boarded: 0,
    lost: 0,
    sales: 0,
    fares: 0,
    bonus: 0,
    expense: 0,
    hearts: 0,
    award: 0,
    till: shops.map(() => 0),
    queue: 0,
    gateAt: 0,
    boost: 0,
    ready: 0,
    train: 8,
    depart: 0,
    departures: 0,
    max: 0,
    extra: 0,
    fault: 0,
    incident: false,
    stamp: false,
    passengers: [] as Passenger[],
    contest: '',
    won: false,
    stars: 1,
  };
}
export function fresh(mode = 0, seed = 141) {
  const sandbox = mode === 7;
  return {
    version: 1,
    seed,
    mode,
    day: 1,
    phase: 'plan' as 'plan' | 'live' | 'report' | 'final',
    cash: sandbox ? 999999 : mode === 1 ? 700 : 370,
    hearts: sandbox ? 9999 : 12,
    riders: 0,
    lost: 0,
    score: 0,
    peak: 0,
    net: 0,
    con: 0,
    awards: 0,
    stamps: [] as number[],
    streak: 0,
    line: sandbox ? 6 : mode === 2 ? 3 : 1,
    venue:
      mode === 2
        ? 'airport'
        : mode === 5
          ? 'night'
          : mode === 6
            ? 'coast'
            : 'station',
    speed: 1,
    sound: true,
    gate: 0,
    car: 0,
    service: 1,
    plots: mode === 4 ? [0, -1, 2, -1] : [0, -1, 2, -1, 6, -1],
    up: shops.map(() => 0),
    found: {} as Record<number, number>,
    claimed: [] as number[],
    levels: crew.map((_, i) => (i < 2 || sandbox ? 1 : 0)),
    sim: shift(),
    records: [] as string[],
    legacy: 0,
    grade: 0,
  };
}
export type State = ReturnType<typeof fresh>;
export function restore(raw: string | null) {
  if (!raw) return null;
  try {
    const g: State = JSON.parse(raw);
    const template = fresh();
    if (
      !g ||
      typeof g !== 'object' ||
      !g.sim ||
      !g.found ||
      typeof g.found !== 'object'
    )
      return null;
    const match = (input: object, model: object) =>
      Object.entries(model).every(([k, v]) => {
        const actual = input[k as keyof typeof input];
        return typeof v === 'number'
          ? Number.isFinite(actual)
          : Array.isArray(v)
            ? Array.isArray(actual)
            : typeof actual === typeof v;
      });
    if (
      !match(g, template) ||
      !match(g.sim, template.sim) ||
      !g.up.every((n) => Number.isInteger(n) && n >= 0 && n <= 4) ||
      !g.levels.every(Number.isInteger) ||
      !g.sim.till.every(Number.isFinite) ||
      !Object.values(g.found).every(Number.isInteger)
    )
      return null;
    if (
      ![g.stamps, g.claimed].every((list) => list.every(Number.isInteger)) ||
      !Number.isInteger(g.service) ||
      g.service < 0 ||
      g.service > 2
    )
      return null;
    if (
      g.version !== 1 ||
      !['plan', 'live', 'report', 'final'].includes(g.phase) ||
      !Number.isInteger(g.day) ||
      g.day < 1 ||
      !scenarios[g.mode] ||
      !Object.hasOwn(venues, g.venue) ||
      ![1, 2, 4].includes(g.speed)
    )
      return null;
    if (
      ![4, 6, 10, 12].includes(g.plots.length) ||
      !g.plots.every(
        (i) => Number.isInteger(i) && i >= -1 && i < shops.length,
      ) ||
      g.up.length !== shops.length ||
      g.levels.length !== crew.length ||
      !g.levels.every((x) => x >= 0 && x <= 5)
    )
      return null;
    if (
      ![g.cash, g.hearts, g.line, g.score, g.seed, g.sim.t, g.sim.count].every(
        Number.isFinite,
      ) ||
      !Array.isArray(g.claimed) ||
      !Array.isArray(g.sim.passengers) ||
      !Array.isArray(g.records) ||
      !g.found ||
      g.line < 1 ||
      g.line > 6
    )
      return null;
    if (
      g.sim.t < 0 ||
      g.sim.t > LENGTH ||
      g.sim.count > 156 ||
      g.sim.count < 0 ||
      g.sim.sent < 0 ||
      g.sim.sent > g.sim.count ||
      g.sim.passengers.length > g.sim.sent ||
      g.sim.till.length !== shops.length
    )
      return null;
    if (
      g.sim.passengers.some(
        (p) =>
          !p ||
          !['entry', 'gate', 'shop', 'platform', 'board'].includes(p.state) ||
          (p.state === 'shop' && !shops[g.plots[p.slot]]) ||
          ![p.spent, p.id, p.queue, p.age, p.limit, p.wait].every(
            Number.isFinite,
          ) ||
          !Number.isInteger(p.kind) ||
          !names[p.kind] ||
          !Number.isFinite(p.x + p.y + p.speed) ||
          !Number.isInteger(p.slot) ||
          p.slot < -1 ||
          p.slot >= g.plots.length,
      )
    )
      return null;
    return g;
  } catch {
    return null;
  }
}
export const money = (n: number) => '$' + n.toLocaleString('en');
export function active(i: number, plots: number[]) {
  const [a, b] = pairs[i],
    x = plots.indexOf(a),
    y = plots.indexOf(b);
  return x >= 0 && y >= 0 && (x ^ 1) === y;
}
export const findSet = (plots: number[], slot: number) =>
  pairs.findIndex(
    ([a, b]) =>
      (a === plots[slot] && b === plots[slot ^ 1]) ||
      (b === plots[slot] && a === plots[slot ^ 1]),
  );
export type Notify = (
  text: string,
  x?: number,
  y?: number,
  slot?: number,
) => void;
export class Railway {
  constructor(
    public g: State = fresh(),
    public notify: Notify = () => {},
  ) {}
  get s() {
    return this.g.sim;
  }
  get live() {
    return this.g.phase === 'live';
  }
  get free() {
    return this.g.mode === 7;
  }
  get year() {
    return Math.ceil(this.g.day / 4);
  }
  get event() {
    const { day, mode } = this.g;
    if (mode === 3 && day % 2) return 3;
    if (day === 1) return 0;
    if (day % 6 === 3) return 2;
    if (day <= 12) return [0, 1, 2, 3, 4, 5, 6, 7, 2, 9, 10, 11][day - 1];
    return [0, 1, 3, 4, 5, 6, 7, 8, 9, 10, 11][(day * 7 + this.year) % 11];
  }
  get venue() {
    return this.event === 2 || this.g.mode === 5 ? 'night' : this.g.venue;
  }
  get evening() {
    return this.venue === 'night';
  }
  get stars() {
    return 1 + [28, 150, 430, 1100].filter((n) => this.g.score >= n).length;
  }
  get target() {
    return Math.ceil(
      (this.live || this.g.phase === 'report' ? this.s.count : this.demand) *
        0.76,
    );
  }
  get demand() {
    const g = this.g;
    return Math.min(
      156,
      30 +
        Math.min(50, g.day * 2) +
        Math.min(20, Math.max(0, this.year - 8) * 3) +
        6 * (g.line - 1) +
        g.levels[4] * 2 +
        ([2, 3, 6, 8, 11].includes(this.event) ? 13 : 0) +
        (g.mode === 6 ? (this.event === 4 ? -10 : 8) : 0) +
        (this.venue === 'airport' ? 5 : 0),
    );
  }
  get capacity() {
    return (
      7 + this.g.car * 2 + this.g.levels[7] + (this.g.service === 0 ? 2 : 0)
    );
  }
  get interval() {
    return [8, 6.8, 5.6][this.g.service] - this.g.levels[3] * 0.32;
  }
  get patience() {
    return (
      13 +
      this.g.levels[0] +
      (this.has(6) ? 3 : 0) +
      (this.has(9) ? -2 : 0) +
      (this.g.mode === 5 ? -3 : 0) +
      this.setPatience
    );
  }
  get setPatience() {
    let n = 0;
    for (let slot = 0; slot < this.g.plots.length; slot += 2) {
      const i = findSet(this.g.plots, slot);
      if (i === 4) n += 4;
      else if (i === 6) n -= 3;
      else if (
        i >= 7 &&
        !shops[this.g.plots[slot]][2] &&
        !shops[this.g.plots[slot + 1]][2]
      )
        n += 2;
    }
    return n;
  }
  get gateDelay() {
    const g = this.g;
    return (
      (1.55 - 0.205 * g.gate) *
      (1 - 0.07 * g.levels[1]) *
      (this.has(7) ? 0.85 : 1) *
      (active(0, g.plots) && !this.evening && this.s.t < 11 ? 1.2 : 1)
    );
  }
  get finalScore() {
    return (
      this.g.stamps.length * 300 +
      this.g.riders +
      this.g.awards * 125 +
      Object.keys(this.g.found).length * 75 +
      this.g.line * 250 +
      this.stars * 300 +
      Math.floor(this.g.net / 50)
    );
  }
  has(i: number) {
    return this.g.plots.includes(i);
  }
  price(i: number) {
    return shops[i][1] * (this.g.mode === 1 && shops[i][2] ? 2 : 1);
  }
  get wingCost() {
    return this.g.mode === 4 ? 900 : 1800;
  }
  get wing() {
    return this.g.plots.length > 6;
  }
  get extraTrain() {
    return (
      this.s.train - this.s.t > 1.25 &&
      this.count('platform') >= 5 &&
      this.count('gate') < 4
    );
  }
  count(state: string) {
    return this.s.passengers.filter((p) => p.state === state).length;
  }
  nextGoal() {
    return goals.findIndex((_, i) => !this.g.claimed.includes(i));
  }
  reward() {
    const g = this.g;
    const tests = [
      active(0, g.plots),
      g.riders >= 20,
      g.levels.some((n) => n >= 2),
      g.line >= 2,
      Object.keys(g.found).length >= 3,
      g.line >= 3,
      this.wing,
      g.awards >= 4,
      g.line === 6,
      this.stars === 5,
    ];
    tests.forEach((yes, i) => {
      if (yes && !g.claimed.includes(i)) {
        g.claimed.push(i);
        g.hearts += goals[i][1];
        this.notify('+' + goals[i][1] + ' ♥', 205, 114);
      }
    });
  }
  spend(n: number) {
    if (!Number.isFinite(n) || n < 0 || this.g.cash < n) return false;
    if (!this.free) this.g.cash -= n;
    return true;
  }
  plan(action: string, i = 0, j = 0) {
    const g = this.g;
    if (g.phase !== 'plan' || !Number.isInteger(i) || !Number.isInteger(j))
      return false;
    const lot = (n: number) => n >= 0 && n < g.plots.length;
    switch (action) {
      case 'build':
        if (
          !lot(j) ||
          !shops[i] ||
          this.has(i) ||
          g.plots[j] !== -1 ||
          !this.spend(this.price(i))
        )
          return false;
        g.plots[j] = i;
        break;
      case 'swap':
        if (!lot(i) || !lot(j)) return false;
        [g.plots[i], g.plots[j]] = [g.plots[j], g.plots[i]];
        break;
      case 'sell':
        if (!lot(i) || g.plots[i] === -1) return false;
        if (!this.free) g.cash += Math.floor(this.price(g.plots[i]) * 0.7);
        g.plots[i] = -1;
        break;
      case 'upgrade':
        if (
          !this.has(i) ||
          !shops[i]?.[2] ||
          g.up[i] >= 4 ||
          !this.spend(130 * 2 ** g.up[i])
        )
          return false;
        g.up[i]++;
        break;
      case 'hire':
        if (!crew[i] || g.levels[i] !== 0 || !this.spend(crew[i][3]))
          return false;
        g.levels[i] = 1;
        break;
      case 'train': {
        const n = g.levels[i],
          cost = n * 10;
        if (!n || n >= 5 || g.hearts < cost) return false;
        if (!this.free) g.hearts -= cost;
        g.levels[i]++;
        break;
      }
      case 'line':
        if (
          !routes[i] ||
          i !== g.line ||
          g.riders < routes[i][3] ||
          !this.spend(routes[i][2])
        )
          return false;
        g.line++;
        if (g.mode !== 5) g.venue = routes[i][4];
        break;
      case 'venue': {
        const v = Object.keys(venues)[i];
        if (!v || !this.canVisit(v)) return false;
        g.venue = v;
        break;
      }
      case 'wing':
        if (this.wing || !this.spend(this.wingCost)) return false;
        g.plots.push(-1, -1, -1, -1, -1, -1);
        break;
      case 'gate':
      case 'car':
        if (
          g[action] >= 5 ||
          !this.spend((action === 'gate' ? 225 : 180) * 2 ** g[action])
        )
          return false;
        g[action]++;
        break;
      case 'service':
        if (i < 0 || i > 2) return false;
        g.service = i;
        break;
      default:
        return false;
    }
    pairs.forEach((p, k) => {
      if (active(k, g.plots) && !(k in g.found)) {
        g.found[k] = 0;
        this.notify('New set! ' + p[2]);
      }
    });
    this.reward();
    return true;
  }
  canVisit(v: string) {
    if (this.g.mode === 5) return v === 'night';
    return (
      v === 'station' ||
      v === 'coast' ||
      (v === 'night' && this.g.line >= 4) ||
      (v === 'park' && this.g.line >= 2) ||
      (v === 'airport' && this.g.line >= 3)
    );
  }
  random() {
    this.g.seed = (Math.imul(1664525, this.g.seed) + 1013904223) >>> 0;
    return this.g.seed / 4294967296;
  }
  start() {
    if (this.g.phase !== 'plan') return false;
    this.g.phase = 'live';
    this.g.sim = shift();
    this.s.count = this.demand;
    this.s.train = this.interval + 1;
    for (let i = 0; i < 3; i++) this.spawn();
    return true;
  }

  spawn() {
    const s = this.s,
      g = this.g,
      id = s.sent++,
      event = this.event;
    const pool = [2, 3, 4, 5, 6, 7, 12, 13, 14, 15];
    const kind =
      event === 2 && this.random() < 0.72
        ? 6
        : event === 11 && this.random() < 0.65
          ? 4
          : pool[Math.floor(this.random() * pool.length)];
    const preferred = [0, 1, 3, 2, 10, 4, 5, 1, 0, 0, 0, 0, 9, 2, 11, 14][kind];
    let slot = -1;
    if (this.random() < (event === 4 || g.mode === 5 ? 0.96 : 0.78)) {
      const weights: number[] = [];
      g.plots.forEach((item, n) => {
        if (item < 0 || !shops[item][2]) return;
        let w =
          2 +
          (item === preferred ? 4 : 0) +
          (this.multiplier(item) > 1 ? 3 : 0);
        if (
          (event === 10 && (item === 3 || item === 14)) ||
          (event === 11 && item === 3)
        )
          w += 6;
        while (w-- > 0) weights.push(n);
      });
      if (weights.length)
        slot = weights[Math.floor(this.random() * weights.length)];
    }
    s.passengers.push({
      queue: 0,
      id,
      kind,
      x: id % 2 ? 216 : 183,
      y: 104 - (id % 3) * 6,
      dx: 0,
      dy: 1,
      slot,
      state: 'entry',
      age: 0,
      limit: this.patience + this.random() * 4 + (kind === 13 ? 3 : 0),
      speed:
        (62 + this.random() * 32) *
        (this.has(17) ? 1.18 : 1) *
        (g.mode === 2 ? 0.83 : 1),
      wait: 0,
      moving: true,
      ready: false,
      dead: false,
      spent: 0,
    });
  }
  multiplier(item: number) {
    const e = this.event;
    if (
      (e === 1 && [3, 13].includes(item)) ||
      ((e === 2 || this.venue === 'airport') && item === 5) ||
      ([3, 8].includes(e) && item === 11) ||
      (item === 12 && (this.evening || this.s.t >= 34)) ||
      (e === 7 && [4, 5].includes(item))
    )
      return 2;
    if (!this.evening && this.s.t < 11 && item < 2 && e === 0) return 1.4;
    return 1;
  }
  buy(p: Passenger) {
    const s = this.s,
      g = this.g,
      item = g.plots[p.slot],
      pair = findSet(g.plots, p.slot);
    let bonus = 0;
    if (pair >= 0) {
      if (pair >= 7) bonus = 0.3;
      else if (pair === 0 && !this.evening && s.t < 11) bonus = 0.4;
      else if (pair === 1 && (this.evening || s.t >= 23)) bonus = 0.45;
      else if (pair === 5 && this.event === 2) bonus = 0.5;
      else if ([2, 3, 6].includes(pair))
        bonus = pair === 2 ? 0.6 : pair === 3 ? 0.55 : 0.9;
      if (bonus)
        bonus += g.found[pair] >= 10 ? 0.2 : g.found[pair] >= 4 ? 0.1 : 0;
    }
    p.spent = Math.round(
      shops[item][2] *
        this.multiplier(item) *
        (1 + bonus) *
        (1 + g.up[item] * 0.28 + g.levels[5] * 0.08) *
        (g.mode === 1 ? 1.4 : 1),
    );
    s.sales += p.spent;
    s.till[item] += p.spent;
    g.cash += p.spent;
    this.notify('+' + money(p.spent), p.x, p.y - 32, p.slot);
  }
  depart() {
    const s = this.s,
      g = this.g;
    let n = 0;
    for (const p of s.passengers) {
      if (p.state !== 'platform' || !p.ready) continue;
      p.state = 'board';
      p.wait = 0;
      n++;
      if (n === this.capacity) break;
    }
    s.train = s.t + this.interval;
    s.depart = s.t;
    s.departures++;
    if (!n) return;
    const hearts = Math.ceil(n / 5) + g.levels[2] + Number(this.has(8)),
      fares = n * (4 + g.line);
    g.riders += n;
    s.boarded += n;
    g.cash += fares;
    s.fares += fares;
    s.hearts += hearts;
    g.hearts += hearts;
    g.score += n + 2 * Number(this.has(15));
    this.notify('+' + n + ' riders', 77, 240);
  }
  assist() {
    const s = this.s;
    if (!this.live) return false;
    if (s.fault > s.t) {
      s.fault = 0;
      this.notify('Back in service!');
    } else {
      if (s.t < s.ready) return false;
      if (this.extraTrain) {
        s.train = Math.min(s.train, s.t + 0.85);
        s.extra++;
      } else s.boost = s.t + 5;
      s.ready = s.t + 9;
    }
    return true;
  }
  tick() {
    if (!this.live) return;
    const s = this.s,
      g = this.g,
      e = this.event;
    s.t = Math.round((s.t + 0.04) * 100) / 100;
    if ((e === 5 || e === 9) && !s.incident && s.t >= 17) {
      s.incident = true;
      s.fault = s.t + 9 - g.levels[6];
      this.notify(
        e === 5 ? 'Signal down! Tap repair' : 'Escalator jam! Tap repair',
      );
    }
    const progress = Math.min(1, s.t / 37);
    const flow =
      e === 3
        ? progress + Math.sin(progress * 4 * Math.PI) * 0.075
        : e === 6
          ? progress ** 1.55
          : progress;
    while (s.sent < 3 + Math.floor(flow * (s.count - 3)) && s.sent < s.count)
      this.spawn();
    let q = 0,
      waiters = 0;
    const queued = s.passengers
      .filter((p) => p.state === 'gate' && p.age + 0.04 <= p.limit)
      .sort((a, b) => a.queue - b.queue);
    for (const p of s.passengers) {
      if (p.state === 'board') {
        p.wait += 0.04;
        p.dead = p.wait >= 0.62;
        walk(p, 72, 257, 190);
        continue;
      }
      p.age += 0.04;
      if (p.age > p.limit) {
        s.lost++;
        p.dead = true;
        this.notify('Late', p.x, p.y - 25);
        continue;
      }
      const local = p.slot % 6;
      switch (p.state) {
        case 'entry':
          if (
            walk(p, p.x, 169, p.speed * (s.t < s.fault && e === 9 ? 0.15 : 1))
          )
            p.state = local >= 0 && local < 4 ? 'shop' : 'gate';
          break;
        case 'shop': {
          const [x, y] = SLOTS[local],
            item = g.plots[p.slot];
          if (walk(p, x + ((p.id % 3) - 1) * 9, y + 15)) {
            p.wait += 0.04;
            if (
              p.wait >=
              (item === 14 ? 1.8 : [2, 10, 16].includes(item) ? 0.12 : 0.58)
            ) {
              this.buy(p);
              p.state = local >= 4 ? 'platform' : 'gate';
            }
          }
          break;
        }
        case 'gate': {
          const rank = queued.indexOf(p),
            lane = p.queue % 4;
          if (
            walk(
              p,
              165 + 23 * lane,
              199 -
                Math.floor(rank / 4) *
                  Math.min(12, 60 / Math.max(1, Math.floor(queued.length / 4))),
            ) &&
            s.t >= s.gateAt &&
            rank === 0
          ) {
            s.gateAt = s.t + this.gateDelay * (s.boost > s.t ? 0.35 : 1);
            p.state = local >= 4 ? 'shop' : 'platform';
          } else q++;
          break;
        }
        case 'platform':
          p.ready = walk(
            p,
            91 + (waiters % 6) * 23,
            222 + Math.min(4, Math.floor(waiters / 6)) * 20 + (waiters % 6) * 9,
          );
          waiters++;
          break;
      }
    }
    for (const p of s.passengers)
      if (!p.queue && p.state === 'gate') p.queue = ++s.queue;
    s.passengers = s.passengers.filter((p) => !p.dead);
    s.max = Math.max(q, s.max);
    if (s.t >= LENGTH) {
      this.depart();
      this.finish();
      return;
    }
    if (s.t >= s.train && !(s.t < s.fault && e === 5)) this.depart();
  }
  get expense() {
    const g = this.g;
    return (
      [12, 30, 58][g.service] +
      g.levels.filter((n) => n > 0).length * 5 +
      g.plots.filter((i) => i >= 0).length * (g.mode === 1 ? 12 : 6) +
      (this.s.incident ? 30 - 6 * g.levels[6] : 0)
    );
  }
  get contest() {
    const g = this.g,
      s = this.s,
      index = (g.day - 1) % 4;
    const target = this.target;
    const limit = [
      Math.ceil(target * 1.13),
      target * (11 + Math.min(this.year, 10)),
      Math.ceil(target * 0.39) + this.year,
      Math.max(3, 9 - Math.floor(this.year / 3)),
    ][index];
    const value = [s.boarded, s.sales, s.hearts, s.max][index];
    return {
      title: reviews[index],
      rival: rivals[(index + this.year) % 4],
      limit,
      value,
      index,
      won: index === 3 ? value <= limit && s.boarded >= target : value >= limit,
    };
  }
  get request() {
    return requests[this.year - 1];
  }
  fulfilled() {
    const { plots } = this.g,
      s = this.s,
      t = s.till;
    const beside = (a: number, b: number) =>
      this.has(a) && plots[plots.indexOf(a) ^ 1] === b;
    return [
      active(0, plots) && s.boarded >= 24,
      t[5] >= 100,
      active(2, plots) && s.won,
      s.boarded >= 60 && this.has(8) && this.has(15),
      beside(10, 4) && s.sales >= 450,
      s.boarded >= 65 && plots.indexOf(12) % 6 >= 4,
      t[3] + t[13] >= 300,
      beside(11, 16) && s.won,
      t[9] >= 500 && !this.has(7),
      beside(14, 5) && s.sales >= 1200,
      this.g.service === 0 && s.boarded >= 80 && s.lost < 10,
      t.filter((n) => n > 0).length >= 6,
      t[2] >= 220 && beside(2, 17),
      pairs.filter((_, i) => active(i, plots)).length >= 5 && s.boarded >= 100,
      s.boarded >= 120 && s.sales >= 2000,
    ][this.year - 1];
  }
  private finish() {
    const g = this.g,
      s = this.s,
      c = this.contest;
    s.lost = s.count - s.boarded;
    g.lost += s.lost;
    s.passengers = [];
    if (this.event === 2) g.con++;
    s.won = s.boarded >= this.target;
    g.streak = s.won ? g.streak + 1 : 0;
    s.bonus = s.won ? 100 : 0;
    if (this.request && !g.stamps.includes(this.year) && this.fulfilled()) {
      g.stamps.push(this.year);
      s.stamp = true;
      s.bonus += 500;
    }
    s.contest = c.title;
    s.award = c.won ? 150 : 0;
    if (c.won) g.awards++;
    s.expense = this.expense;
    const net = s.sales + s.fares + s.bonus + s.award - s.expense;
    g.net += net;
    g.cash = Math.max(100, g.cash + s.bonus + s.award - s.expense);
    g.peak = Math.max(g.peak, s.boarded);
    s.stars = this.stars;
    pairs.forEach((_, i) => {
      if (active(i, g.plots)) g.found[i]++;
    });
    g.records.unshift(
      'Y' +
        this.year +
        ' · ' +
        events[this.event][0] +
        ' · ' +
        s.boarded +
        ' aboard · ' +
        money(net),
    );
    g.records.length = Math.min(12, g.records.length);
    g.phase = 'report';
    this.reward();
  }
  next() {
    const g = this.g;
    if (g.phase === 'report' && g.day === DAYS && !this.free) {
      g.grade = this.finalScore;
      g.phase = 'final';
      return true;
    }
    if (g.phase !== 'report' && g.phase !== 'final') return false;
    g.day++;
    g.sim = shift();
    g.phase = 'plan';
    return true;
  }
  newPlus(mode: number) {
    if (!this.g.grade || !scenarios[mode]) return null;
    const g = fresh(mode);
    g.legacy = this.g.grade;
    g.cash += Math.min(2000, Math.floor(g.legacy / 10));
    g.hearts += 50;
    g.found = { ...this.g.found };
    g.speed = this.g.speed;
    g.sound = this.g.sound;
    return g;
  }
}
function walk(p: Passenger, x: number, y: number, speed = p.speed) {
  const dx = x - p.x,
    dy = y - p.y,
    d = Math.hypot(dx, dy),
    step = 0.04 * speed;
  p.dx = dx;
  p.dy = dy;
  p.moving = d > step;
  if (!p.moving) {
    p.x = x;
    p.y = y;
    return true;
  }
  p.x += (dx * step) / d;
  p.y += (dy * step) / d;
  return false;
}
