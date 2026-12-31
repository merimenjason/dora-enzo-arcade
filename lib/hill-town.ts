// A Nice Quiet Hill: the town. Which houses there are, where they can stand, which three in a row make a street, and what the
// ground is like today. Nothing here knows about time, money in the purse or the picture on the screen.

export interface Kind {
  id: string;
  name: string;
  /** coins for the first one; each further one costs a little more */ cost: number;
  /** what one ring brings */ pay: number;
  folk: number;
  /** the part of the head it is glad to stand on */ likes?: Zone;
  warm?: boolean;
  lit?: boolean;
  /** how much noise a ring makes: 0 none, 3 a smithy */ loud: number;
}
export type Zone = 'bell' | 'crown' | 'brow' | 'ear' | 'nape' | 'far';
// prettier-ignore
export const KINDS: Kind[] = [
  { id: 'mill', name: 'Mill', cost: 10, pay: 2, folk: 2, loud: 1 },
  { id: 'bakery', name: 'Bakery', cost: 12, pay: 2, folk: 2, loud: 1, warm: true },
  { id: 'tearoom', name: 'Tearoom', cost: 16, pay: 2, folk: 2, loud: 0, warm: true },
  { id: 'theatre', name: 'Theatre', cost: 60, pay: 3, folk: 3, loud: 2, likes: 'brow', lit: true },
  { id: 'fishery', name: 'Fishery', cost: 90, pay: 3, folk: 3, loud: 1, likes: 'brow' },
  { id: 'smithy', name: 'Smithy', cost: 130, pay: 3, folk: 4, loud: 3, likes: 'nape', warm: true, lit: true },
  { id: 'lantern', name: 'Lamp tower', cost: 180, pay: 4, folk: 4, loud: 0, likes: 'crown', lit: true },
  { id: 'bath', name: 'Bathhouse', cost: 240, pay: 4, folk: 5, loud: 0, likes: 'ear', warm: true },
  { id: 'garden', name: 'Rose garden', cost: 320, pay: 5, folk: 6, loud: 0, likes: 'nape' },
];
export const MILL = 0,
  BAKERY = 1,
  TEAROOM = 2,
  THEATRE = 3,
  FISHERY = 4,
  SMITHY = 5,
  LANTERN = 6,
  BATH = 7,
  GARDEN = 8;

/** what is on the shelf, day by day: never more than six, and from day 5 a new kind takes the plainest one's place */
// prettier-ignore
export const SHELF: number[][] = [
  [],
  [MILL, BAKERY, TEAROOM],
  [MILL, BAKERY, TEAROOM, THEATRE],
  [MILL, BAKERY, TEAROOM, THEATRE, FISHERY],
  [MILL, BAKERY, TEAROOM, THEATRE, FISHERY, SMITHY],
  [BAKERY, TEAROOM, THEATRE, FISHERY, SMITHY, LANTERN],
  [TEAROOM, THEATRE, FISHERY, SMITHY, LANTERN, BATH],
  [TEAROOM, THEATRE, FISHERY, SMITHY, LANTERN, BATH],
  [THEATRE, FISHERY, SMITHY, LANTERN, BATH, GARDEN],
  [THEATRE, FISHERY, SMITHY, LANTERN, BATH, GARDEN],
  [THEATRE, FISHERY, SMITHY, LANTERN, BATH, GARDEN],
];

/** the same on the shelf: six places that do not move. A new kind takes the first free one, or that of the kind that has gone */
export const PLACES: number[][] = [];
{
  let p: number[] = [-1, -1, -1, -1, -1, -1];
  for (const day of SHELF) {
    p = p.map((k) => (day.includes(k) ? k : -1));
    for (const k of day) if (!p.includes(k)) p[p.indexOf(-1)] = k;
    PLACES.push([...p]);
  }
}

// ---------------------------------------------------------------- the ground
export interface Plot {
  q: number;
  r: number;
  x: number;
  z: number;
  /** the ground here, measured on the sculpted head (the top of the crown is 0) */ y: number;
  zone: Zone;
  /** the first day on which one can build here */ from: number;
  near: number[];
}
/** from plot to plot, in metres. The head is 24 metres for one unit of the model */
export const GAP = 4.5;
const H = Math.sqrt(3) / 2;
// the head as sculpted: [q, r, height below the crown]. Row by row from the nape to the brow; x to his left, z to the front
// prettier-ignore
const GROUND: [number, number, number][] = [
  [0, 0, 0],
  [0, -2, -1.76], [1, -2, -1.39], [2, -2, -1.76],
  [-1, -1, -0.86], [0, -1, -0.34], [1, -1, -0.19], [2, -1, -0.57],
  [-2, 0, -0.98], [-1, 0, -0.28], [1, 0, -0.09], [2, 0, -0.52],
  [-2, 1, -0.86], [-1, 1, -0.61], [0, 1, -0.47], [1, 1, -0.57],
  [-2, 2, -1.11], [-1, 2, -0.85], [0, 2, -0.87],
];
/** the bell stands on the first plot; 1 to 18 are for houses; from 19 on they belong to the friends who walk alongside */
export const BELL_PLOT = 0,
  OWN = 19,
  LAST_PLOT = OWN;
/** four roads lead from the crown over a corner of the head to a friend: to his left, to his right, and two behind. A friend
 *  has three plots on that road, and a rope bridge lies between the heads */
export const ROADS: [number, number][] = [
  [1, 0],
  [-1, 0],
  [1, -1],
  [0, -1],
];
/** how far apart the heads are, over the bridge */
export const BRIDGE = 9;
/** the plots of friend n, the one at the bridge first; and the two on his own head that lead there, the corner last */
export const headOf = (n: number) => [OWN + n * 3, OWN + n * 3 + 1, OWN + n * 3 + 2];
const place = (q: number, r: number, y: number): Plot => {
  const ring = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)),
    x = (q + r / 2) * GAP,
    z = r * H * GAP,
    out = ring > 2 ? 1 + BRIDGE / Math.hypot(x, z) : 1,
    zone: Zone =
      ring === 0 ? 'bell' : ring > 2 ? 'far' : ring === 1 ? 'crown' : r > 0 ? 'brow' : r < 0 ? 'nape' : 'ear';
  return {
    q,
    r,
    x: x * out,
    z: z * out,
    y,
    zone,
    // the row in front of the bell first, then all around, the back of the head last
    from: zone === 'far' ? 99 : r === 1 || (r === 0 && ring < 2) ? 1 : r === -2 ? 3 : 2,
    near: [],
  };
};
export const PLOTS: Plot[] = [
  ...GROUND.map(([q, r, y]) => place(q, r, y)),
  ...ROADS.flatMap(([q, r]) => [3, 4, 5].map((n) => place(q * n, r * n, -0.9))),
];
PLOTS.forEach((p, i) => {
  p.near = PLOTS.flatMap((o, j) => {
    const q = o.q - p.q,
      r = o.r - p.r;
    return j && j !== i && Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) === 1 ? [j] : [];
  });
});
export const roadTo = (n: number) => {
  const [q, r] = ROADS[n],
    at = (k: number) => PLOTS.findIndex((p) => p.q === q * k && p.r === r * k);
  return [at(1), at(2)];
};
/** the first three, right in front of the bell: whatever goes there makes the first street */
export const FIRST = [13, 14, 15];
/** every straight row of three */
export const ROWS: [number, number, number][] = [];
PLOTS.forEach((p, i) => {
  if (!i) return;
  for (const a of p.near)
    for (const b of p.near) {
      const A = PLOTS[a],
        B = PLOTS[b];
      if (a < b && A.q + B.q === 2 * p.q && A.r + B.r === 2 * p.r)
        ROWS.push([a, i, b]);
    }
});
// a bridge comes first
const bridge = (r: number[]) => (r.some((i) => i >= OWN) && r.some((i) => i < OWN) ? 0 : 1);
ROWS.sort((a, b) => bridge(a) - bridge(b));

// ---------------------------------------------------------------- streets
export type Use =
  | 'quick'
  | 'folk'
  | 'coins'
  | 'dry'
  | 'sturdy'
  | 'warm'
  | 'hush'
  | 'lit';
export interface Street {
  name: string;
  kinds: [number, number, number];
  use: Use;
  line: string;
  /** the first day all three can be bought */ from: number;
}
// prettier-ignore
export const STREETS: Street[] = [
  { name: 'Breakfast Street', kinds: [MILL, BAKERY, TEAROOM], use: 'quick', line: 'Ready again sooner', from: 1 },
  { name: 'Matinee Lane', kinds: [MILL, TEAROOM, THEATRE], use: 'folk', line: 'More beds than other streets', from: 2 },
  { name: 'Fish Supper Row', kinds: [BAKERY, THEATRE, FISHERY], use: 'dry', line: 'Dry sooner after a wave', from: 3 },
  { name: 'Anchor Street', kinds: [MILL, FISHERY, SMITHY], use: 'sturdy', line: 'Nothing knocks it flat', from: 4 },
  { name: 'Copper Kettle Row', kinds: [BAKERY, TEAROOM, SMITHY], use: 'warm', line: 'Warm in any snow', from: 4 },
  { name: 'Limelight', kinds: [THEATRE, SMITHY, LANTERN], use: 'coins', line: 'Pays half as much again', from: 5 },
  { name: 'Lighthouse Walk', kinds: [TEAROOM, FISHERY, LANTERN], use: 'hush', line: 'Rings without a sound', from: 5 },
  { name: 'Slipper Street', kinds: [BAKERY, LANTERN, BATH], use: 'hush', line: 'Rings without a sound', from: 6 },
  { name: 'Steam Organ Street', kinds: [THEATRE, SMITHY, BATH], use: 'lit', line: 'All of it shines', from: 6 },
  { name: 'Moonflower Walk', kinds: [LANTERN, BATH, GARDEN], use: 'folk', line: 'More beds than other streets', from: 8 },
  { name: 'Herring and Roses', kinds: [FISHERY, SMITHY, GARDEN], use: 'coins', line: 'Pays half as much again', from: 8 },
  { name: 'Honey Lane', kinds: [MILL, LANTERN, GARDEN], use: 'quick', line: 'Ready again sooner', from: 8 },
];
/** a street that stands: which one, and on which three plots */
export interface Lane {
  s: number;
  at: [number, number, number];
}
/** the name of a street. Several with the same houses are numbered, from the back of the head to the front */
export function titled(all: readonly Lane[], l: Lane): string {
  const deep = (o: Lane) => PLOTS[o.at[1]].z * 100 + PLOTS[o.at[1]].x + o.at[0] * 0.01 + o.at[2] * 0.001,
    twins = all.filter((o) => o.s === l.s).sort((a, b) => deep(a) - deep(b)),
    n = twins.findIndex((o) => o.at.join() === l.at.join());
  return STREETS[l.s].name + (twins.length < 2 || n < 0 ? '' : ` ${n + 1}`);
}
const N = KINDS.length,
  KEY = new Int8Array(N * N * N).fill(-1);
STREETS.forEach(({ kinds: [a, b, c] }, i) => {
  for (const [x, y, z] of [
    [a, b, c],
    [a, c, b],
    [b, a, c],
    [b, c, a],
    [c, a, b],
    [c, b, a],
  ])
    KEY[(x * N + y) * N + z] = i;
});
/** the street three kinds would make, or -1 */
export const streetOf = (a: number, b: number, c: number) => (a < 0 || b < 0 || c < 0 ? -1 : KEY[(a * N + b) * N + c]);
/** all streets of a town: every row of three that makes one, whatever else its houses belong to. So nothing built breaks one */
export function lanes(town: readonly number[]): Lane[] {
  const out: Lane[] = [];
  for (const at of ROWS) {
    const s = streetOf(town[at[0]], town[at[1]], town[at[2]]);
    if (s >= 0) out.push({ s, at });
  }
  return out;
}
export const has = (l: Lane[], i: number, use: Use) =>
  l.some((o) => STREETS[o.s].use === use && o.at.includes(i));

// ---------------------------------------------------------------- the ground today
/** what a day does to the plots: on marked ones the kinds that like it earn three times as much, and all others are shut */
export type What =
  | 'wave'
  | 'bough'
  | 'dream'
  | 'snow'
  | 'stone'
  | 'light'
  | 'mist';
export interface Mark {
  what: What;
  on: number[];
  like: number[];
}
const where = (f: (p: Plot) => boolean) =>
  PLOTS.flatMap((p, i) => (i > 0 && i < OWN && f(p) ? [i] : []));
const BROW = where((p) => p.r > 0),
  NAPE = where((p) => p.r < 0);
const LIT = KINDS.flatMap((k, i) => (k.lit ? [i] : []));
// prettier-ignore
const MARKS: Record<number, Mark[]> = {
  3: [{ what: 'wave', on: BROW, like: [MILL, FISHERY] }],
  4: [{ what: 'bough', on: NAPE, like: [BAKERY, TEAROOM] }],
  5: [{ what: 'dream', on: where((p) => p.zone === 'crown' || p.zone === 'ear'), like: [TEAROOM, LANTERN, BATH] }],
  // snow lies everywhere but in the lee behind the bell
  6: [{ what: 'snow', on: where((p) => p.zone !== 'nape'), like: KINDS.flatMap((k, i) => (k.warm ? [i] : [])) }],
  7: [{ what: 'stone', on: where((p) => p.x > 1), like: [THEATRE, SMITHY] }],
  8: [{ what: 'light', on: where(() => true), like: LIT }],
  9: [{ what: 'wave', on: BROW, like: [FISHERY, BATH] }, { what: 'stone', on: where((p) => p.r < 0), like: [SMITHY, THEATRE] }],
  10: [{ what: 'mist', on: BROW, like: [LANTERN, BATH, GARDEN] }],
};
export const marks = (day: number): Mark[] => MARKS[day] ?? [];
const warm = (k: number) => k >= 0 && !!KINDS[k].warm;
/** how many ovens and kettles stand round about a plot */
export const warmth = (town: readonly number[], i: number) => PLOTS[i].near.filter((j) => warm(town[j])).length;
/** from so many warm neighbours on it is cosy */
export const COSY = 3;
/** what today makes of a house: 0 shut, 1 as ever, 3 glad to be there */
export function suits(
  town: readonly number[],
  l: Lane[],
  i: number,
  ms: Mark[],
): number {
  const k = town[i];
  if (k < 0) return 0;
  for (const m of ms) {
    if (!m.on.includes(i)) continue;
    if (m.what === 'snow') {
      // an oven is never cold; what touches one stays open; what touches three is cosy; everything else freezes
      const n = warmth(town, i);
      return warm(k) ? 1 : n >= COSY ? 3 : n || has(l, i, 'warm') ? 1 : 0;
    }
    // she only looks at the lights: whoever lives there does as ever
    return m.what === 'light' ? 1 : m.like.includes(k) ? 3 : 0;
  }
  return 1;
}
/** 1.5 for a house on the part of the head it is glad of */
export const glad = (k: number, i: number) =>
  k >= 0 && KINDS[k].likes === PLOTS[i].zone ? 1.5 : 1;
/** a tall house pays a little more; what floors are for is folk */
export const rent = (floor: number) => 0.8 + 0.2 * floor;
/** how much better every further house in one ring pays */
export const LINK = 0.2;
/** a rough sum of what a town is worth on such a day, streets counting most. For hints and for the bots, not for the purse */
export function value(
  town: readonly number[],
  ms: Mark[],
  floors?: readonly number[],
): number {
  const l = lanes(town);
  let v = 0;
  const luck = town.map((k, i) => (k < 0 ? 0 : i >= OWN ? 1 : suits(town, l, i, ms))),
    w = town.map((k, i) =>
      k < 0 ? 0 : KINDS[k].pay * rent(floors?.[i] ?? 1) * glad(k, i) * (luck[i] || SPARE[shutBy(ms, i)]),
    );
  for (let i = 1; i < OWN; i++) v += w[i];
  for (const o of l) {
    // where one of the three is shut the ring stops
    const shut = o.at.find((i) => !luck[i]),
      m = (STREETS[o.s].use === 'coins' ? 3 : 2) * (shut === undefined ? 1 : SPARE[shutBy(ms, shut)]);
    v += (w[o.at[0]] + w[o.at[1]] + w[o.at[2]]) * m;
    // a bridge to a friend is worth more than any other street, and streets that share a house ring each other
    if (bridged(o)) v += 40;
    if (l.some((p) => p !== o && p.at.some((i) => o.at.includes(i)))) v *= 1.02;
  }
  return v;
}
/** a street that leads from his head over to a friend's, by the two houses on his own */
export const bridged = (l: Lane) => l.at.some((i) => i >= OWN) && l.at.filter((i) => i < OWN).length === 2;
/** the part of the day in which a house on the wrong plot is open all the same */
const SPARE: Record<What, number> = { wave: 0.3, bough: 0.3, dream: 0.3, mist: 0.3, stone: 0.2, snow: 0, light: 0.2 };
const shutBy = (ms: Mark[], i: number): What => ms.find((m) => m.on.includes(i))?.what ?? 'snow';
