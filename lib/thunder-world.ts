// Lend Me Your Thunder: the five islands, their rooms and crowds, the powers and the shop. Data only.
export const TICK = 1 / 60;
export type { Shape } from './thunder-shapes.js';
import type { Shape } from './thunder-shapes.js';
/** what there is to do on a floor. No two of a kind follow each other */
export type Job = 'mast' | 'pair' | 'thief' | 'escort' | 'glass' | 'duel' | 'beast' | 'boat';
export interface Beat {
  /** the chain must be this long, and touch the goal */ need: number;
  shape: Shape;
  /** 1 mirrored left and right, 2 near and far, 3 both */ flip?: number;
  /** how many at most */ n: number;
  duds?: number;
  brutes?: number;
  /** seconds between two that jump at her; 0 is never */ bite?: number;
  /** breaks in the line: only a bolt held long goes over */ cuts?: number;
  /** the crowd comes after her light, and stands where she ran */ moth?: 1;
  /** the stone tips to where she stands, and the crowd slides */ tilt?: 1;
  /** in the dark of the Storm: only the leg that is nearer to her, only the one on the other side, or the nearer one with the big ones round it */ leg?: 'near' | 'other' | 'guard';
  /** the masts of this one: how far along the line, and how far beside it; where there is no line, how far right and near on the floor, -1 to 1 */ at?: [number, number][];
}
/** a piece of floor: half width, half depth */
export interface Room {
  job: Job;
  x: number;
  w: number;
  d: number;
  beats: Beat[];
  /** round pools of shallow water: x, z, r, how far each one drifts */ pools?: [number, number, number, number][];
  /** holes in the floor: x, z, r */ holes?: [number, number, number][];
}
/** what the sea does on the way to an island: a swell that lifts them, a drowned town, the back of the Eel, or spouts and the first bolts */
export type Sea = 'swell' | 'town' | 'backs' | 'spouts';
export type BeastKind = 'elk' | 'bell' | 'heron' | 'eel' | 'storm';
export interface Isle {
  id: BeastKind;
  name: string;
  /** what the crossing is called */ way: string;
  beast: string;
  dark?: boolean;
  rooms: Room[];
  fight: Room;
  /** the night on the boat before it; the first island has none */ boat?: Room & { sea: Sea; name: string };
  /** after this many wounds it does something new */ turn: number;
  /** how much sooner everything comes at her than on the first island */ pace: number;
  /** its beast: how much sooner the next blow comes than elsewhere here, how much of the warning is left, and how wide it strikes */ fury: [number, number, number];
  /** and how much longer the chains have to be than the table says; spirals stay as they are, they are there to be won three times */ ask: number;
  /** what its people say, once the sun is out: the first time, and then */ folk: { who: string; says: string[] }[];
}
const B = (need: number, shape: Shape, n: number, o: Partial<Beat> = {}): Beat => ({ need, shape, n, ...o });
export const GAP = 40;
export const ISLES: Isle[] = [
  {
    id: 'elk',
    name: 'Elk Island',
    way: 'The Black Sand',
    beast: 'The Elk',
    turn: 6,
    pace: 1.05,
    fury: [1.4, 0.9, 1],
    ask: 1,
    rooms: [
      { job: 'mast', x: 0, w: 16, d: 10.5, beats: [
          B(6, 'ring', 11, { at: [[0.5, 2.6]] }),
          B(7, 'line', 16, { cuts: 1, at: [[0.5, 2.4]] }),
          B(9, 'wave', 20, { cuts: 1, flip: 1, at: [[0.5, -2.4]] }),
          B(9, 'arrow', 20, { at: [[0.5, 2.4]] }),
          B(10, 'hook', 22, { at: [[0.5, 2.4]] }),
        ] },
      { job: 'thief', x: 5, w: 17, d: 11, beats: [
          B(12, 'wave', 24, { bite: 7 }),
          B(12, 'zig', 26, { cuts: 1, bite: 6.5 }),
          B(9, 'spiral', 30, { bite: 6 }),
          B(13, 'gate', 28, { bite: 6 }),
          B(12, 'hook', 26, { bite: 6 }),
          B(13, 'arrow', 26, { cuts: 1, bite: 6 }),
        ] },
      { job: 'pair', x: -4, w: 17, d: 11, beats: [
          B(13, 'horns', 22, { bite: 6, at: [[0.2, 2.4], [0.8, 2.4]] }),
          B(14, 'stairs', 24, { bite: 6, at: [[0.15, 2.4], [0.85, -2.4]] }),
          B(11, 'snake', 38, { bite: 5.5, at: [[0.12, -2.4], [0.4, 2.2]] }),
          B(15, 'wave', 26, { bite: 5.5, at: [[0.12, 2.4], [0.88, -2.4]] }),
          B(14, 'hook', 26, { bite: 5.5, at: [[0.15, 2.4], [0.8, 2.4]] }),
          B(14, 'gate', 26, { bite: 5.5, at: [[0.12, -2.4], [0.88, -2.4]] }),
        ] },
    ],
    fight: { job: 'beast', x: 0, w: 18, d: 11, beats: [
          B(11, 'wave', 26, { cuts: 1, bite: 6 }),
          B(13, 'eight', 30, { cuts: 1, bite: 5.5 }),
          B(12, 'zig', 26, { cuts: 1, bite: 5.5 }),
          B(12, 'hook', 28, { bite: 5.5 }),
          B(11, 'snake', 38, { bite: 5.5 }),
          B(14, 'horns', 26, { bite: 5.5 }),
          B(15, 'stairs', 26, { bite: 5.5 }),
          B(13, 'arrow', 28, { cuts: 1, bite: 5 }),
          B(14, 'wave', 28, { cuts: 1, flip: 1, bite: 5 }),
          B(14, 'arrow', 28, { cuts: 1, flip: 1, bite: 5 }),
          B(13, 'zig', 28, { cuts: 1, flip: 1, bite: 5 }),
          B(14, 'horns', 28, { flip: 2, bite: 5 }),
          B(15, 'gate', 30, { flip: 2, cuts: 1, bite: 5 }),
        ] },
    folk: [
      { who: 'Old Pell', says: ['I had forgotten that the sand was yellow.', 'Go on, take the boat. I will mind the sand.'] },
      { who: 'Tuck', says: ['The Elk is only asleep. Mind his feet.', 'He snores in thunder.'] },
    ],
  },
  {
    id: 'bell',
    name: 'Bell Island',
    way: 'The Soft Rocks',
    beast: 'The Bell',
    turn: 6,
    pace: 1.4,
    fury: [2.7, 0.64, 1.36],
    ask: 1.05,
    boat: { sea: 'swell', name: 'The Swell', job: 'boat', x: 0, w: 7.6, d: 5.8, beats: [
        B(9, 'swim', 18),
        B(13, 'gate', 26, { bite: 8 }),
        B(11, 'swim', 20, { flip: 2, bite: 8 }),
        B(14, 'gate', 28, { flip: 1, bite: 7.5 }),
        B(12, 'close', 24, { bite: 7.5 }),
        B(14, 'gate', 28, { flip: 2, bite: 7.5 }),
        B(13, 'swim', 22, { bite: 7.5 }),
        B(15, 'gate', 30, { bite: 7 }),
      ] },
    rooms: [
      { job: 'mast', x: 0, w: 16, d: 10.5, beats: [
          B(11, 'two', 26, { bite: 5.5, at: [[0.22, 2.4]] }),
          B(13, 'hook', 26, { cuts: 1, duds: 1, bite: 5, at: [[0.5, 2.4]] }),
          B(11, 'spiral', 36, { bite: 5, at: [[0.5, 2.2]] }),
          B(14, 'zig', 28, { cuts: 1, duds: 1, bite: 5, at: [[0.42, 2.4]] }),
          B(13, 'arrow', 26, { duds: 1, bite: 5, at: [[0.5, 2.4]] }),
          B(14, 'gate', 28, { duds: 1, bite: 5, at: [[0.3, -2.4]] }),
          B(15, 'stairs', 28, { duds: 2, bite: 5, at: [[0.5, 2.4]] }),
        ] },
      { job: 'glass', x: -5, w: 17, d: 11, beats: [
          B(14, 'line', 31, { bite: 5.5 }),
          B(19, 'line', 40, { bite: 5.5 }),
        ] },
      { job: 'escort', x: 4, w: 17, d: 11, beats: [
          B(13, 'arrow', 28, { bite: 5.5 }),
          B(12, 'two', 28, { bite: 5 }),
          B(14, 'hook', 28, { cuts: 1, bite: 5 }),
          B(16, 'eight', 32, { cuts: 1, duds: 1, bite: 5 }),
        ] },
    ],
    fight: { job: 'beast', x: 0, w: 18, d: 11, beats: [
          B(14, 'wave', 28, { cuts: 1, bite: 6 }),
          B(12, 'two', 28, { bite: 5.5 }),
          B(14, 'arrow', 28, { cuts: 1, duds: 1, bite: 5.5 }),
          B(15, 'stairs', 26, { bite: 5.5 }),
          B(12, 'two', 28, { flip: 1, bite: 5.5 }),
          B(11, 'snake', 40, { bite: 5.5 }),
          B(14, 'zig', 30, { cuts: 1, flip: 1, bite: 5 }),
          B(16, 'horns', 28, { bite: 5 }),
          B(14, 'hook', 30, { cuts: 1, duds: 1, bite: 5 }),
          B(15, 'gate', 30, { cuts: 1, bite: 5 }),
          B(14, 'wave', 30, { cuts: 1, flip: 1, bite: 5 }),
          B(15, 'arrow', 30, { cuts: 1, flip: 1, bite: 5 }),
          B(14, 'close', 28, { cuts: 1, bite: 5 }),
          B(15, 'zig', 30, { cuts: 1, duds: 1, bite: 5 }),
          B(16, 'eight', 34, { cuts: 1, duds: 1, bite: 5 }),
        ] },
    folk: [
      { who: 'Marrow', says: ['We could hear her ring all night. Now it is only the kettle.', 'Tea? No? The boat, then.'] },
      { who: 'Little Fen', says: ['I bounced on a sleeper. It did not wake up.', 'I bounced again.'] },
    ],
  },
  {
    id: 'heron',
    name: 'Heron Island',
    way: 'The Shallows',
    beast: 'The Heron',
    turn: 6,
    pace: 1.9,
    fury: [2.3, 0.8, 1.18],
    ask: 1.12,
    boat: { sea: 'town', name: 'The Drowned Town', job: 'boat', x: 0, w: 7.6, d: 5.8, beats: [
        B(15, 'line', 24),
        B(15, 'line', 24, { bite: 6 }),
        B(16, 'line', 24, { bite: 5.5 }),
        B(16, 'line', 24, { bite: 5.5 }),
        B(17, 'line', 24, { bite: 5 }),
        B(17, 'line', 24, { bite: 5 }),
        B(17, 'line', 24, { bite: 5 }),
        B(17, 'line', 24, { bite: 5 }),
        B(17, 'line', 24, { bite: 5 }),
      ] },
    rooms: [
      { job: 'pair', x: 0, w: 16, d: 10.5, pools: [[0, -1, 4, 0]], beats: [
          // the rings lie inside the line and ask for more than there is from a ring to the far end: whoever only stands at one is always short
          B(19, 'stairs', 26, { bite: 6.2, at: [[0.36, 2.4], [0.66, -2.4]] }),
          B(13, 'two', 28, { bite: 5.7, at: [[0.2, 2.4], [0.4, 2.4]] }),
          B(21, 'gate', 28, { bite: 5.7, at: [[0.36, -2.4], [0.64, -2.4]] }),
          B(21, 'arrow', 28, { bite: 5.7, at: [[0.36, 2.4], [0.64, 2.4]] }),
          B(23, 'zig', 30, { bite: 5.7, at: [[0.36, 2.4], [0.66, -2.4]] }),
          B(21, 'horns', 28, { bite: 5.7, at: [[0.36, 2.4], [0.64, 2.4]] }),
        ] },
      { job: 'duel', x: 5, w: 17, d: 11, beats: [
          B(14, 'wave', 28, { cuts: 1, bite: 7 }),
          B(12, 'spiral', 36, { bite: 7 }),
          B(15, 'zig', 30, { cuts: 1, bite: 7 }),
          B(15, 'gate', 30, { cuts: 1, bite: 7 }),
          B(15, 'hook', 30, { cuts: 1, bite: 7 }),
          B(13, 'two', 28, { bite: 7 }),
        ] },
      { job: 'mast', x: -4, w: 17, d: 11, pools: [[0, 0, 4, 7]], beats: [
          B(12, 'close', 26, { cuts: 1, bite: 5, at: [[0.5, -2.4]] }),
          B(12, 'snake', 40, { bite: 5, at: [[0.5, 2.2]] }),
          B(13, 'hook', 30, { cuts: 1, duds: 1, bite: 5, flip: 1, at: [[0.5, 2.4]] }),
          B(15, 'arrow', 30, { cuts: 1, duds: 1, bite: 5, at: [[0.5, 2.4]] }),
          // something new to look forward to: here they come after her light for the first time
          B(15, 'horns', 28, { bite: 5, at: [[0.3, 2.4]] }),
          B(6, 'loose', 24, { moth: 1, at: [[0.1, -0.7]] }),
        ] },
    ],
    fight: { job: 'beast', x: 0, w: 18, d: 11, beats: [
          B(19, 'arrow', 30, { cuts: 1, bite: 6 }),
          B(18, 'wave', 30, { cuts: 1, bite: 5.5 }),
          B(16, 'two', 28, { bite: 5.5 }),
          B(16, 'hook', 30, { cuts: 1, duds: 1, bite: 5.5 }),
          B(12, 'spiral', 36, { bite: 5.5 }),
          B(20, 'gate', 32, { cuts: 1, duds: 1, bite: 5.5 }),
          B(18, 'zig', 30, { cuts: 1, duds: 1, bite: 5.5 }),
          B(16, 'two', 28, { flip: 1, bite: 5.5 }),
          B(20, 'stairs', 28, { duds: 1, bite: 5 }),
          B(20, 'horns', 28, { bite: 5 }),
          B(19, 'hook', 30, { cuts: 1, duds: 1, bite: 5 }),
          B(19, 'arrow', 30, { cuts: 1, flip: 1, bite: 5 }),
          B(19, 'wave', 30, { cuts: 1, flip: 1, bite: 5 }),
          B(15, 'snake', 40, { bite: 5 }),
          B(19, 'zig', 30, { cuts: 1, flip: 1, bite: 5 }),
          B(22, 'eight', 36, { cuts: 1, duds: 1, bite: 5 }),
        ] },
    folk: [
      { who: 'Aunt Sedge', says: ['Dry socks. Nine years, and now dry socks.', 'Feel them. Go on.'] },
      { who: 'Bobbin', says: ['She hums in her sleep. It is the song the frogs had.', 'Shh. Now she knows we know.'] },
    ],
  },
  {
    id: 'eel',
    name: 'Eel Island',
    way: 'The Long Dark',
    beast: 'The Eel',
    dark: true,
    turn: 7,
    pace: 2.1,
    fury: [1.6, 0.85, 1.15],
    ask: 1.16,
    boat: { sea: 'backs', name: 'The Long Back', job: 'boat', x: 0, w: 7.6, d: 5.8, beats: [
        B(11, 'gate', 26),
        B(15, 'gate', 28, { bite: 6 }),
        B(17, 'close', 24, { bite: 6 }),
        B(18, 'gate', 28, { flip: 2, bite: 6 }),
        // the sky goes out: they swim after her light, along the rail
        B(8, 'loose', 24, { moth: 1 }),
        B(9, 'loose', 24, { moth: 1, bite: 7 }),
        B(10, 'loose', 26, { moth: 1, bite: 6.5 }),
        B(11, 'loose', 26, { moth: 1, bite: 6 }),
        B(12, 'loose', 26, { moth: 1, bite: 6 }),
        B(12, 'loose', 26, { moth: 1, bite: 6 }),
        B(12, 'loose', 26, { moth: 1, bite: 6 }),
        B(20, 'close', 24, { bite: 5 }),
        B(21, 'gate', 30, { flip: 1, bite: 5 }),
        B(21, 'gate', 30, { flip: 2, bite: 5 }),
        B(20, 'close', 24, { bite: 5 }),
      ] },
    rooms: [
      { job: 'mast', x: 0, w: 16, d: 10.5, holes: [[-8, 5, 2], [8, -5, 2]], beats: [
          B(7, 'loose', 24, { moth: 1, at: [[0, -0.7]] }),
          B(14, 'loose', 26, { moth: 1, bite: 5.5, at: [[0.75, 0.35]] }),
          B(20, 'loose', 28, { moth: 1, bite: 5, at: [[-0.8, -0.2]] }),
          B(14, 'loose', 30, { moth: 1, bite: 5, at: [[0.2, 0]] }),
          B(21, 'loose', 30, { moth: 1, bite: 4.8, at: [[0.4, -0.75]] }),
          B(23, 'loose', 32, { moth: 1, bite: 4.8, at: [[-0.1, 0.75]] }),
        ] },
      { job: 'glass', x: -5, w: 17, d: 11, holes: [[-8, -3, 2.2], [8, 3, 2]], beats: [
          B(23, 'line', 33, { bite: 4.1 }),
          B(30, 'line', 42, { bite: 4.1 }),
        ] },
      { job: 'thief', x: 4, w: 17, d: 11, holes: [[0, 0, 2.4]], beats: [
          B(15, 'loose', 28, { moth: 1, bite: 5 }),
          B(20, 'loose', 28, { moth: 1, bite: 4.5 }),
          B(14, 'loose', 30, { moth: 1, bite: 4.5 }),
          B(20, 'loose', 30, { moth: 1, bite: 4.5 }),
          B(21, 'loose', 32, { moth: 1, bite: 4.5 }),
        ] },
    ],
    fight: { job: 'beast', x: 0, w: 18, d: 11, holes: [[-6, 0, 2], [6, 0, 2]], beats: [
          B(13, 'wave', 30, { cuts: 1, bite: 6 }),
          B(11, 'snake', 40, { bite: 5.5 }),
          B(11, 'two', 28, { flip: 2, bite: 5.5 }),
          B(15, 'gate', 32, { cuts: 1, bite: 5.5 }),
          B(14, 'zig', 30, { cuts: 1, bite: 5.5 }),
          B(11, 'spiral', 36, { bite: 5.5 }),
          B(13, 'wave', 32, { cuts: 1, duds: 1, bite: 5.5 }),
          B(14, 'arrow', 30, { cuts: 1, duds: 1, bite: 5 }),
          B(16, 'stairs', 28, { bite: 5 }),
          B(14, 'wave', 30, { cuts: 1, flip: 1, bite: 5 }),
          // it scatters them: her light calls them, to where the head comes up
          B(11, 'loose', 28, { moth: 1, bite: 6 }),
          B(12, 'loose', 28, { moth: 1, bite: 5.5 }),
          B(13, 'loose', 30, { moth: 1, bite: 5.5 }),
          B(13, 'loose', 30, { moth: 1, bite: 5.5 }),
          B(12, 'two', 30, { bite: 5 }),
          B(14, 'zig', 32, { cuts: 1, flip: 1, bite: 5 }),
          B(17, 'eight', 36, { cuts: 1, duds: 1, bite: 5 }),
        ] },
    folk: [
      { who: 'Wickman', says: ['I lit the lamp out of habit. Then I blew it out again.', 'Habit, you see.'] },
      { who: 'Small Oda', says: ['I can see my own feet!', 'Both of them!'] },
    ],
  },
  {
    id: 'storm',
    name: 'The Eye',
    way: 'The Last Stones',
    beast: 'The Storm',
    turn: 6,
    pace: 2.6,
    fury: [3.7, 0.62, 1.46],
    ask: 1.2,
    boat: { sea: 'spouts', name: 'The First Bolts', job: 'boat', x: 0, w: 7.6, d: 5.8, beats: [
        B(16, 'gate', 24),
        B(20, 'close', 22, { cuts: 1, bite: 8 }),
        B(22, 'gate', 24, { flip: 2, cuts: 1, bite: 7.5 }),
        B(24, 'gate', 24, { cuts: 1, bite: 7 }),
        B(24, 'close', 22, { cuts: 1, bite: 7 }),
        B(26, 'gate', 26, { flip: 1, cuts: 1, bite: 7 }),
        B(26, 'close', 22, { cuts: 1, bite: 6.5 }),
        B(28, 'gate', 26, { flip: 2, cuts: 1, bite: 6.5 }),
        B(28, 'close', 22, { cuts: 1, bite: 6 }),
        B(30, 'gate', 26, { cuts: 1, bite: 6 }),
        B(30, 'gate', 26, { cuts: 1, bite: 6 }),
        B(30, 'gate', 26, { cuts: 1, bite: 6 }),
      ] },
    rooms: [
      { job: 'mast', x: 0, w: 16, d: 10.5, beats: [
          B(10, 'loose', 18, { tilt: 1, at: [[0.84, 0]] }),
          B(17, 'loose', 22, { tilt: 1, bite: 10, at: [[0, -0.8]] }),
          B(18, 'loose', 23, { tilt: 1, brutes: 1, bite: 9.5, at: [[-0.84, 0.1]] }),
          B(16, 'loose', 20, { tilt: 1, brutes: 2, bite: 9.5, at: [[0.68, -0.68]] }),
          B(18, 'loose', 23, { tilt: 1, brutes: 1, bite: 9, at: [[-0.5, 0.8]] }),
        ] },
      { job: 'duel', x: 5, w: 17, d: 11, beats: [
          B(21, 'gate', 32, { cuts: 1, brutes: 1, bite: 9 }),
          B(18, 'zig', 30, { cuts: 1, brutes: 1, bite: 9 }),
          B(14, 'spiral', 36, { brutes: 1, bite: 9 }),
          B(20, 'hook', 30, { cuts: 1, brutes: 1, bite: 9 }),
          B(20, 'wave', 30, { cuts: 1, brutes: 2, bite: 9 }),
          B(16, 'two', 30, { brutes: 1, bite: 9 }),
          B(20, 'arrow', 30, { cuts: 1, brutes: 2, bite: 9 }),
        ] },
      { job: 'pair', x: -4, w: 17, d: 11, beats: [
          B(20, 'loose', 25, { tilt: 1, brutes: 1, bite: 9.5, at: [[-0.5, -0.8], [0.5, -0.8]] }),
          B(20, 'loose', 25, { tilt: 1, brutes: 1, bite: 9, at: [[0.84, -0.4], [0.5, 0.8]] }),
          B(17, 'loose', 25, { tilt: 1, brutes: 2, bite: 9, at: [[-0.84, 0.3], [-0.5, -0.8]] }),
          B(20, 'loose', 25, { tilt: 1, brutes: 2, bite: 9, at: [[-0.55, 0.8], [0.55, 0.8]] }),
          B(20, 'loose', 25, { tilt: 1, brutes: 2, bite: 8.5, at: [[0.84, 0.3], [0.45, -0.8]] }),
        ] },
    ],
    fight: { job: 'beast', x: 0, w: 18, d: 11, beats: [
          B(16, 'wave', 30, { cuts: 1, brutes: 1, bite: 4.8 }),
          B(18, 'gate', 32, { cuts: 1, brutes: 1, bite: 4.4 }),
          B(16, 'zig', 30, { cuts: 1, brutes: 1, bite: 4.4 }),
          B(12, 'two', 30, { brutes: 1, bite: 4.4 }),
          B(12, 'snake', 40, { brutes: 1, bite: 4.4 }),
          B(17, 'arrow', 30, { cuts: 1, brutes: 2, bite: 4.4 }),
          B(17, 'wave', 30, { cuts: 1, flip: 1, brutes: 2, bite: 4.4 }),
          B(18, 'zig', 32, { cuts: 1, flip: 1, brutes: 1, bite: 4.4 }),
          B(19, 'horns', 30, { brutes: 2, bite: 4 }),
          // its shadow: no light but hers, and they come after it
          B(13, 'loose', 28, { moth: 1, leg: 'near', bite: 4.4 }),
          B(16, 'loose', 30, { moth: 1, leg: 'other', brutes: 1, bite: 4.2 }),
          B(18, 'loose', 30, { moth: 1, leg: 'guard', brutes: 2, bite: 4 }),
          // and the light again, with everything at once
          B(13, 'two', 30, { flip: 1, brutes: 2, bite: 4 }),
          B(20, 'eight', 38, { cuts: 1, brutes: 2, bite: 4 }),
          B(17, 'zig', 30, { cuts: 1, brutes: 2, bite: 4 }),
          B(64, 'spiral', 40),
        ] },
    folk: [
      { who: 'Tansy', says: ['My scarf was grey all my life. Now look at it!', 'It was blue all along. Nobody could tell me.'] },
      { who: 'Old Pell', says: ['Keep the rod. You never know with weather.', 'Yellow sand here too. Good.'] },
    ],
  },
];
/** what is said at the end of the road, under the first blue sky */
export const LAST_WORDS = ['So that is what blue is.', 'And it goes all the way round!'];
export const STAGES = ISLES.length * 2;
export const nameOf = (stage: number) => (stage % 2 ? ISLES[stage >> 1].beast : ISLES[stage >> 1].way);

export type PowerId = 'fork' | 'home' | 'anchor' | 'ride';
/** what each of the first four beasts leaves behind when it falls. Two can be carried at once */
export const POWERS: { id: PowerId; name: string; line: string; from: number }[] = [
  { id: 'fork', name: 'Leap', line: 'Take a whole line, and the bolt leaps on to the next one', from: 0 },
  { id: 'home', name: 'Homecoming', line: 'End a chain beside you: the bolt comes back, and the next one is twice as strong at once', from: 1 },
  { id: 'anchor', name: 'Anchor', line: 'A rod stays where you last threw. A chain through it gets 3 more', from: 2 },
  { id: 'ride', name: 'Bolt Ride', line: 'Shift right after a throw: ride along your own chain. Whoever you knock over adds to the next one', from: 3 },
];
export type WareId = 'reach' | 'quick' | 'heart' | 'grip';
export const WARES: { id: WareId; name: string; line: string; cost: number[] }[] = [
  { id: 'reach', name: 'Long Arm', line: 'The bolt jumps wider gaps. From the second step on, every chain gets 2 more', cost: [200, 700, 1300] },
  { id: 'heart', name: 'Thick Fur', line: 'One more heart, on every island', cost: [300, 1000] },
  { id: 'quick', name: 'Second Strike', line: 'Hold on: the second and the third bolt add to the chain, 2 each, then 4 each', cost: [250, 950] },
  { id: 'grip', name: 'Firm Paws', line: 'Hold a bolt longer. Once in a fight the rod takes a blow for you. From the second step on, no blow knocks the bolt away', cost: [250, 900] },
];
/** what Nib at the stall says: with the present, and after that */
export const NIB: [string, string][] = [
  ['Blue lightning. Nobody ever bought it. Have it.', 'I sell nothing today. I look at the sky.'],
  ['Green this time. It goes with the kettle.', 'The boat leaks a little. It always did.'],
  ['Orange. I kept it for a sunny day, and look.', 'Somebody has to count the gulls.'],
  ['No colours left. Here, my whole till.', 'It rattled anyway.'],
  ['Everything is free today. There is nothing left.', 'Listen. Not one drop.'],
],
  /** and what is in the till */ TILL = 300;
export type LookId = 'lime' | 'fern' | 'ice' | 'ember';
/** the colours of the bolt: a present from the stall of the island with that number, once its sun is out */
export const LOOKS: { id: LookId; name: string; hex: string; from: number }[] = [
  { id: 'lime', name: 'Storm', hex: '#d8ff00', from: -1 },
  { id: 'ice', name: 'Ice', hex: '#35e6ff', from: 0 },
  { id: 'fern', name: 'Fern', hex: '#3dff8a', from: 1 },
  { id: 'ember', name: 'Ember', hex: '#ff8a1f', from: 2 },
];
