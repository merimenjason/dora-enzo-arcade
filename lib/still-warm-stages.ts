// Still Warm: the ten places. Each map is 20 x 11 tiles of 30. Data only; lib/still-warm-game.ts reads it.
//   # hedge (solid)   o boulder (solid)   T tree (solid trunk)   r reeds (solid)   . ground
//   ~ stream   s covered boardwalk (dry in rain)   w ground that kept the day's heat   = service road   _ gate in the fence
//   hiding places: L log  B bush  D drain  C crate  U burrow  H hut  M termite mound  Y tree  S sun-warmed stone  s.t.
//   warm things that hide nothing: E tram engine  P lamp post  K compost heap  G generator   Z a stone that is cold but only a stone
//   @ where Dora starts; a-k and 1-9 are walkable waypoints.
export type Species = 'loris' | 'civet' | 'mousedeer' | 'porcupine' | 'otter' | 'colugo' | 'fishingcat' | 'pangolin' | 'binturong' | 'cub';
/** start and via are waypoint letters; spots are the hiding places it may end in, by "letter + nth of that letter" (L0, B1) */
export interface Walk { from: string; via: string[]; to: string[]; rest?: number }
export interface Stage {
  id: number; place: string; animal: Species; one: string; many: string; news: string; map: string[];
  walks: Walk[]; ghosts: { pts: string[]; age: number }[];
  stay: number; stars: [number, number]; dawn: number; rain?: boolean; slips?: number; glide?: boolean; cold?: boolean; warmTrees?: boolean; /** where a playful one runs, by slip */ runs?: string[][];
}
const S = (s: Stage) => s;
/** the same place seen from the other side, so the start and the way to go are not always the same. Ids are counted left to right, so they are counted again. */
const MIRROR = (s: Stage): Stage => {
  const n: Record<string, number> = {}, at: Record<string, string> = {}, id: Record<string, string> = {}; s.map.forEach((row, y) => [...row].forEach((c, x) => { if (/[A-Z]/.test(c) && c !== 'T') at[`${x},${y}`] = `${c}${(n[c] = (n[c] ?? -1) + 1)}`; }));
  const map = s.map.map((row) => [...row].reverse().join('')), m: Record<string, number> = {}; map.forEach((row, y) => [...row].forEach((c, x) => { if (/[A-Z]/.test(c) && c !== 'T') id[at[`${19 - x},${y}`]] = `${c}${(m[c] = (m[c] ?? -1) + 1)}`; }));
  const f = (p: string) => { const q = p.match(/^(\d+),(\d+)$/); return q ? `${19 - +q[1]},${q[2]}` : id[p] ?? p; };
  return { ...s, map, walks: s.walks.map((w) => ({ ...w, from: f(w.from), via: w.via.map(f), to: w.to.map(f) })), ghosts: s.ghosts.map((g) => ({ ...g, pts: g.pts.map(f) })), runs: s.runs?.map((l) => l.map(f)) };
};
export const STAGES: Stage[] = [
  S({ id: 0, place: 'Keeper’s Path', animal: 'loris', one: 'slow loris', many: 'slow lorises', news: 'A slow loris has slipped out. Its paw prints are still warm: follow them.', stay: 75, stars: [20, 40], dawn: 240, map: [
    '####################',
    '##....####......B.##',
    '#..D........##.....#',
    '#......##..####....#',
    '#.3...####..##..L..#',
    '#......##.......2..#',
    '##.......T..1......#',
    '#...a.........oo...#',
    '#.@....##.....###..#',
    '#.....####.....##..#',
    '===_==========_=====',
  ], walks: [{ from: 'a', via: ['3', '1', '2'], to: ['L0'] }], ghosts: [] }),
  S({ id: 1, place: 'East Lodge Crossing', animal: 'civet', one: 'palm civet', many: 'palm civets', news: 'A bed stays warm after a nap. If prints lead away from it, follow them instead of knocking.', stay: 50, stars: [30, 60], dawn: 240, map: [
    '####################',
    '##....C..##..D....##',
    '#.................B#',
    '#....##..T.........#',
    '#.L.####........##.#',
    '#....##.........U..#',
    '#...........##....B#',
    '##..H....##........#',
    '#........##.M.....L#',
    '#..@...............#',
    '===_============_===',
  ], walks: [{ from: '5,8', via: ['8,6', '10,5', '14,5'], to: ['U0', 'B1'] }, { from: '9,2', via: ['D0', '15,3'], to: ['B0'] }, { from: '8,9', via: ['M0', '15,9'], to: ['L1'] }], ghosts: [{ pts: ['5,2', '3,2', 'L0', '2,6'], age: 32 }, { pts: ['7,7', 'H0', '2,8'], age: 28 }] }),
  MIRROR({ id: 2, place: 'Rain Boardwalk', animal: 'mousedeer', one: 'mousedeer', many: 'mousedeer', news: 'Rain cools prints fast. Under the covered boardwalk they last.', rain: true, stay: 45, stars: [20, 55], dawn: 240, map: [
    '####################',
    '##.B..........C...##',
    '#.................U#',
    '#..ssssssssssssss..#',
    '#..s..##....##..s..#',
    '#.Ds..##.H..##..s.L#',
    '#..s............s..#',
    '#..ssssssssssssss..#',
    '#..................#',
    '##.....M..@.....B.##',
    '===_========_=======',
  ], walks: [{ from: '5,8', via: ['M0', '7,7', '12,7'], to: ['B1'] }, { from: '14,1', via: ['C0', '13,3', '4,3'], to: ['D0'] }, { from: '16,2', via: ['16,4'], to: ['L0'] }], ghosts: [{ pts: ['6,1', 'B0', '2,2', '2,3'], age: 5 }] }),
  S({ id: 3, place: 'Tram Depot', animal: 'porcupine', one: 'porcupine', many: 'porcupines', news: 'Engines, lamps and compost stay warm too. Only an animal leaves prints.', stay: 45, stars: [26, 60], dawn: 240, map: [
    '####################',
    '##.....K.##....B..##',
    '#..........P.....D.#',
    '#.C....##......G...#',
    '#......##..........#',
    '##..H......##..M..##',
    '#..........##......#',
    '#..P.............C.#',
    '#.......L...E......#',
    '#..@...............#',
    '===_============_===',
  ], walks: [{ from: '5,9', via: ['L0', '10,9', '15,9'], to: ['C1'] }, { from: '13,4', via: ['10,4', '8,6'], to: ['H0'] }, { from: '9,3', via: ['10,2'], to: ['B0', 'D0'] }], ghosts: [{ pts: ['13,7', 'M0', '17,6'], age: 28 }, { pts: ['6,2', 'C0', '5,4'], age: 32 }] }),
  MIRROR({ id: 4, place: 'River Bank', animal: 'otter', one: 'otter', many: 'otters', news: 'The stream cuts the trails. Cross it and pick them up on the far bank.', stay: 55, stars: [28, 70], dawn: 270, map: [
    '####################',
    '##..B...~~~...L..U##',
    '#.......~~~........#',
    '#....o..~~~...C....#',
    '#.D.....~~~........#',
    '#...##..~~~..##..M.#',
    '#...##..~~~..##....#',
    '#.H.....~~~........#',
    '#.....L.~~~..B.....#',
    '#...@...~~~........#',
    '====_============_==',
  ], walks: [{ from: '6,7', via: ['9,7', '12,7'], to: ['M0'] }, { from: '13,4', via: ['9,3', '6,3'], to: ['B0'] }, { from: '5,9', via: ['L1', '7,9', '9,9'], to: ['B1'] }], ghosts: [{ pts: ['4,3', 'D0', '2,7'], age: 30 }, { pts: ['2,9', 'H0', '1,8'], age: 28 }, { pts: ['12,3', 'L0', '16,2'], age: 30 }] }),
  S({ id: 5, place: 'Tall Trees', animal: 'colugo', one: 'colugo', many: 'colugos', news: 'A colugo glides from tree to tree. Its toes point at the tree it glided to.', glide: true, stay: 40, stars: [31, 65], dawn: 240, map: [
    '####################',
    '##....Y....Y..###Y##',
    '##.o..........##...#',
    '#........Y.........#',
    '#.Y..##.......Y...##',
    '#...####.##........#',
    '##...##.####..o....#',
    '#........##......Y.#',
    '#...Y.......Y......#',
    '#....@............##',
    '=======_=========_==',
  ], walks: [{ from: 'Y7', via: ['Y4'], to: ['Y0', 'Y1'] }, { from: 'Y5', via: [], to: ['Y2'] }, { from: 'Y3', via: ['Y8'], to: ['Y6'] }], ghosts: [] }),
  MIRROR({ id: 6, place: 'Stilt Stream', animal: 'fishingcat', one: 'fishing cat', many: 'fishing cats', news: 'The stream washes prints away. Where a cat climbs out it drips: the big drop leads, the little ones trail behind it.', stay: 50, stars: [33, 55], dawn: 260, map: [
    '####################',
    '##.L....##...U..B.##',
    '#.......##.........#',
    '#...~~~~~~~~~~~....#',
    '#.~~~~~~~~~~~~~~~~.#',
    '#.~~~..o##o....~~~~#',
    '#.~~..........D.~~~#',
    '#.~~..H..........o.#',
    '#.~~....L##C.......#',
    '##a..@...##......M##',
    '====_==========_====',
  ], walks: [{ from: 'a', via: ['4,7', '4,4', '6,4', '6,2'], to: ['L0'] }, { from: '7,9', via: ['L1', '8,7', '12,7'], to: ['M0', 'C0'] }, { from: '9,6', via: ['11,5'], to: ['D0'] }], ghosts: [{ pts: ['11,2', 'U0', '15,2'], age: 30 }, { pts: ['17,3', 'B0', '18,2'], age: 28 }] }),
  S({ id: 7, place: 'Sunbaked Slope', animal: 'pangolin', one: 'pangolin', many: 'pangolins', news: 'Here the stones are warm. A curled pangolin is COLD, and chills the ground round it.', cold: true, stay: 60, stars: [21, 50], dawn: 240, map: [
    '####################',
    '##................##',
    '#..wwwwww##.wwwwww.#',
    '#.wwwwwww##wwwSwwww#',
    '#.wwZwwwwwwwwwwwwSw#',
    '#.wwwwwwwwwwwwwwwww#',
    '#.wwwwZwwwwwwSwwwww#',
    '#..wwwwww..wwwwwwS.#',
    '#.......Z..##wwwww.#',
    '#..@.......##S.....#',
    '====_============_==',
  ], walks: [{ from: '7,9', via: ['9,8', '11,7'], to: ['S3', 'S4'] }, { from: '3,5', via: ['8,4', '11,4'], to: ['S0', 'S1'] }, { from: '7,7', via: ['9,6'], to: ['S2'] }], ghosts: [{ pts: ['4,8', 'Z2'], age: 28 }, { pts: ['2,7', '4,6', 'Z1'], age: 26 }, { pts: ['6,3', 'Z0'], age: 30 }] }),
  MIRROR({ id: 8, place: 'Fig Terrace', animal: 'binturong', one: 'binturong', many: 'binturongs', news: 'Every tree here is warm. A climbed one has paw prints on its bark: look when you are close.', warmTrees: true, stay: 50, stars: [32, 75], dawn: 250, map: [
    '####################',
    '#...Y....Y....Y...##',
    '#..................#',
    '#.Y..##....3..##..Y#',
    '#...####.....###...#',
    '#....##..Y....##...#',
    '##.......1.......2.#',
    '#..Y.......oo...Y..#',
    '#.....a.........4..#',
    '##.@....Y...Y......#',
    '===_=============_==',
  ], walks: [{ from: '6,8', via: ['Y8', '10,8'], to: ['Y9', 'Y7'] }, { from: '13,5', via: ['Y5', '6,6'], to: ['Y3'] }, { from: '7,3', via: ['8,2'], to: ['Y1', 'Y2'] }], ghosts: [{ pts: ['2,9', 'Y6', '5,7'], age: 28 }, { pts: ['5,2', 'Y0', '2,2'], age: 30 }, { pts: ['17,2', 'Y4', '17,6'], age: 28 }] }),
  S({ id: 9, place: 'Mandai Hill', animal: 'cub', one: 'clouded leopard cub', many: 'cubs', news: 'The cub wants to play: it runs off twice before it follows. Coax it three times.', rain: true, slips: 2, runs: [['C0'], ['U0']], stay: 40, stars: [34, 75], dawn: 280, map: [
    '####################',
    '##~~~~.....C..s...##',
    '#.~~~~~.......s.U..#',
    '#..~~~~~~##.o.s....#',
    '#...##~~~~....s....#',
    '#.B.##..~~~...s..D.#',
    '#....L.sssssssss...#',
    '#.H....s....K......#',
    '#......s..##.....M.#',
    '#.a@...s..##....P..#',
    '===_=========_======',
  ], walks: [{ from: '4,8', via: ['L0', '7,8', '7,6', '13,6'], to: ['M0', 'D0'] }], ghosts: [{ pts: ['3,8', 'H0', '1,6'], age: 11 }, { pts: ['5,6', 'B0', '2,4'], age: 10 }] }),
];
