// Definitely Not Sheep: the places, as lists. What stands where, who grazes where, who waits where, and what one is after next. How all of
// that behaves is in the other files; nothing here moves.
import { RAM, SHIELDS, SLING, WOODEN, addBarn, addDoor, addTent, empty, level, makeField, named, place, wall, type Field, type How, type Spot } from './sheep-field.js';
import type { Game } from './sheep-game.js';
import type { HookDef } from './sheep-hook.js';
import type { LakeDef } from './sheep-lake.js';
import { passage, type CastleDef } from './sheep-castle.js';
import type { SlopeDef } from './sheep-slope.js';
import { APART, sore, type HighDef } from './sheep-high.js';
import type { Off } from './sheep-off.js';
import { crews, house, target, waveDone, type SiegeDef } from './sheep-siege.js';

const { PI, hypot } = Math;
/** a needle of rock in a hole: too far for the head to walk to, near enough for a strike */
const needle = (f: Field, x: number, z: number) => void f.gaps.push({ x, z, r0: 2, r1: 9 });
export interface Flock extends Spot {
  /** where they were, for the card at the end: "38 are still ..." */ where: string;
  n: number;
  /** shut in */ shut?: boolean;
  /** how far apart */ k?: number;
  /** only a later beast gets there */ later?: boolean;
  /** the hidden one the cards tell of, where there are several */ hid?: boolean;
  /** only Dora does, all by herself */ alone?: boolean;
  /** what is in the way: this door, the crack of this rock, these wolves. For the marks at the edge and for the bots */ door?: number;
  crack?: number;
  pack?: number;
  /** they hang on to what stands on this needle */ hook?: number;
}
export interface PackDef extends Spot {
  n: number;
  /** they lie in a half circle before their pen */ guard?: boolean;
  /** so many sheep in one beast, and they believe it */ need: number;
  /** asleep. faint: wakes when a beast stands before him, and falls over stiff. camp: wakes when touched or by noise */ nap?: 'faint' | 'camp' | 'crew';
  /** each of them in a place of its own */ at?: Spot[];
  brolly?: boolean;
}
/** a meadow of clover: the loose flock eats it, and that is the wool */
export interface Clover extends Spot {
  r: number;
  n: number;
}
/** a thing that is only there to be run through: a line of washing, a pan, the fire */
export interface Toy extends Spot {
  kind: 'washing' | 'pan' | 'fire';
  yaw?: number;
}
export interface Sign extends Spot {
  /** a beast 0..2, 3 = falling sheep, 4 = a bull out of the sky */ pic: number;
}
export interface Goal extends Spot {
  /** so many sheep it takes; 0 = any */ need: number;
  /** what does it; nothing said = go there. crack: slip through as the snake; down: over the edge, loose; over: fly there */ how?: How | 'crack' | 'down' | 'hook' | 'over';
  done: (g: Game) => boolean;
  /** where the bull stands meanwhile, while Dora goes there alone */ by?: Spot;
  /** no door: a net in the ice, or one who waits for a snake; shown at the edge */ who?: 'net' | 'snake';
  /** he does it, and she only has to be this beast */ his?: number;
  /** it moves: where it is now, and what does it */ now?: (g: Game) => Pick<Goal, 'x' | 'z' | 'need' | 'how' | 'his'> | null;
}
export interface PlaceDef {
  /** 0 = the test meadow */ id: number;
  name: string;
  /** how many beasts she has here */ kinds: number;
  /** X before wolves is the voice */ voice: boolean;
  start: Spot;
  field: () => Field;
  flocks: (f: Field) => Flock[];
  packs: (f: Field) => PackDef[];
  bells: (f: Field) => Spot[];
  signs: (f: Field) => Sign[];
  /** heaps of barrels and crates: where, how many of all of them */ heaps: [number, number][];
  props: number;
  /** what only the strike reaches */ hooks?: (f: Field) => HookDef[];
  /** what one is after, in this order. None = the bells */ goals: (f: Field) => Goal[];
  /** what the two say to each other when they come here: 0 = Dora, 1 = Enzo; and one line when something big happens (event and number) */ talk?: [number, string][];
  cue?: Record<string, [number, string]>;
  /** the wolves on each other's shoulders wait here */ tower?: PackDef;
  /** a board that changes its mind: what it says now */ board?: Spot & { yaw: number; text: (g: Game) => string };
  /** the smallest flock she comes here with */ from?: number;
  /** the way out asks for so many, by how many she brought */ asks?: (n: number) => number;
  /** a door nobody has to open, for whoever brings more than the way out asks for: which, how many more, what is behind it, and its wool */
  larder?: { door: number; plus: number; what: string; wool: number };
  /** with this door the way out opens as well */ opens?: number;
  /** and what is called out then */ hurrah?: string;
  clover?: Clover[];
  toys?: Toy[];
  /** the cream road, painted on the ground */ road?: [number, number][][];
  /** farmhouses beyond the fence */ homes?: (Spot & { yaw: number; /** how high it stands, if not on the field's ground */ y?: number })[];
  /** islands nobody gets to, y = their top */ islets?: { x: number; z: number; r: number; y: number }[];
  night?: boolean;
  /** machines that come in waves, and a village that waits for help */ siege?: SiegeDef;
  /** ice, and somebody under it */ lake?: LakeDef;
  /** a mountain with a clock */ slope?: SlopeDef;
  /** a castle with a kitchen */ castle?: CastleDef;
  /** what lies on the last hill */ high?: HighDef;
  /** doors that ask for so many more than she brings */ more?: [number, number][];
  /** why the way out is shut */ shut?: string;
  /** no road goes on from here: they fly, to this island */ off?: Off;
}
export const MEADOW: PlaceDef = {
  id: 0,
  name: 'The meadow',
  kinds: 3,
  voice: true,
  start: { x: 6, z: 8 },
  field: makeField,
  flocks: (f) => [
    { where: 'on the grass', x: 24, z: -26, n: 36 },
    { where: 'on the grass', x: -26, z: -40, n: 42 },
    { where: 'on the grass', x: 36, z: 34, n: 44 },
    { where: 'on the grass', x: 84, z: 38, n: 52 },
    { where: 'on the grass', x: -92, z: 26, n: 50 },
    { where: 'on the grass', x: -4, z: 70, n: 38 },
    { where: 'in the barn', x: f.barn.x - 2, z: f.barn.z, n: 60, shut: true, k: 1.25 },
    { where: 'in the thorns', ...f.rock.hollow!, n: 56, k: 1.3 },
    { where: 'on the island', x: f.gap.x, z: f.gap.z, n: 56, k: 1.5 },
    { where: 'in the wolves\u2019 pen', x: f.den.x, z: f.den.z - 3, n: 40, shut: true, k: 1.2 },
  ],
  packs: (f) => [
    { ...f.den, n: 5, guard: true, need: 240 },
    { x: 54, z: 22, n: 3, need: 240 },
  ],
  bells: (f) => [
    // under the ridge, just inside the door
    place(f.barn, f.barn.hx - 2.2, 0),
    { x: f.rock.hollow!.x + 4, z: f.rock.hollow!.z - 5 },
    { x: f.gap.x - 2, z: f.gap.z - 7 },
  ],
  signs: (f) => [
    { ...place(f.barn, f.barn.hx + 5, 13.5), pic: 0 },
    { x: f.rock.way[0].x - 3.5, z: f.rock.way[0].z - 8.5, pic: 1 },
    { x: f.gap.x + f.gap.r1 + 4.5, z: f.gap.z - 9, pic: 2 },
  ],
  heaps: [
    [30, 2],
    [-19, 28],
    [-22, -12],
    [48, 14],
    [30, -52],
    [92, 70],
    [-84, 66],
    [-46, -66],
  ],
  props: 64,
  goals: () => [],
};
const door = (f: Field, i: number): Goal => ({ x: f.doors[i].x, z: f.doors[i].z, need: f.doors[i].need, how: f.doors[i].how, done: (g) => g.f.doors[i].open }),
  gate = (f: Field): Goal => ({ x: f.gate.x, z: f.gate.z, need: f.gate.need, how: f.gate.how, done: (g) => g.f.gate.open && g.at });
/** The stall: out of it, out of the yard, and every door on the way has a number. The gate at the end needs nearly all of them */
const STALL: PlaceDef = {
  id: 1,
  name: 'The stall',
  kinds: 1,
  voice: false,
  start: { x: -100, z: 34 },
  field: () => {
    const f = empty(130, 86, { x: 130, z: -30, need: 215 });
    addBarn(f, -98, 34, 0, 17, 13, 120, { roof: false });
    // the yard: walls to the north and to the east, and a gate in them
    f.walls.push(wall({ x: -131, z: -12 }, { x: -36, z: -12 }), wall({ x: -36, z: -12 }, { x: -36, z: 13.5 }), wall({ x: -36, z: 30.5 }, { x: -36, z: 87 }));
    addDoor(f, -36, 22, 0, 8, 145);
    addBarn(f, -84, -52, 0.35, 13, 11.5, 165, { w: 7.5 });
    addBarn(f, 70, 38, 2.72, 17, 14, 185);
    // the small pen by the way to the yard gate: Enzo's first latch
    addBarn(f, -58, 60, -PI / 2, 9.5, 8.5, 0, { w: 5, roof: false, how: 'latch', hp: 1, low: true });
    f.rocks.push({
      x: 28,
      z: -62,
      r: 21,
      box: null,
      w: 3.5,
      way: [
        { x: 1, z: -46 },
        { x: 8, z: -52 },
        { x: 15, z: -60 },
        { x: 22, z: -62 },
        { x: 29, z: -64 },
      ],
      hollow: { x: 32, z: -65, r: 10 },
    });
    return named(f);
  },
  flocks: (f) => [
    { where: 'in the small pen', x: f.barns[3].x, z: f.barns[3].z, n: 16, shut: true, door: 4, k: 1.25 },
    { where: 'in the yard', x: -56, z: 2, n: 14, k: 1.4 },
    { where: 'on the grass', x: 18, z: 66, n: 12, k: 1.4 },
    { where: 'on the grass', x: -14, z: -32, n: 12, k: 1.4 },
    { where: 'on the grass', x: 88, z: -58, n: 10, k: 1.4 },
    { where: 'in the small barn', x: f.barns[1].x, z: f.barns[1].z, n: 20, shut: true, door: 2, k: 1.25 },
    { where: 'in the big barn', x: f.barns[2].x, z: f.barns[2].z, n: 40, shut: true, door: 3, k: 1.3 },
    { where: 'in the thorns', ...f.rocks[0].hollow!, n: 24, later: true, crack: 0, k: 1.3 },
  ],
  packs: (f) => [{ ...place(f.barns[2], 25, -12), n: 1, need: 0, nap: 'faint' }],
  bells: () => [],
  signs: (f) => [
    { ...place(f.barns[0], 21, -13), pic: 0 },
    { x: -4, z: -58, pic: 1 },
  ],
  heaps: [
    [-62, 34],
    [-74, 46],
    [-74, 0],
    [6, 16],
    [40, 4],
    [22, 16],
    [96, 14],
    [104, -36],
    [-40, -66],
  ],
  props: 54,
  goals: (f) => [door(f, 0), door(f, 4), door(f, 1), door(f, 2), door(f, 3), gate(f)],
  talk: [
    [0, 'Everybody up! We are a bull.'],
    [1, 'Bulls have fewer feet.'],
  ],
  cue: {
    latch4: [1, 'Doors are easy from inside.'],
    faint: [1, 'He believed it. Hm.'],
    break3: [0, 'That was a barn!'],
  },
  clover: [
    { x: -58, z: 10, r: 7, n: 12 },
    { x: 4, z: 38, r: 7, n: 12 },
    { x: -46, z: -44, r: 7, n: 12 },
    { x: 60, z: -14, r: 7, n: 12 },
    { x: 112, z: 60, r: 7, n: 12 },
  ],
  road: [
    [[-102, 34], [-70, 34], [-36, 22], [-6, 20], [28, 8], [64, -8], [98, -26], [170, -34]],
    [[-62, 31], [-58, 48]],
    [[-30, 20], [-22, -8], [-34, -34], [-68, -47]],
    [[14, 14], [34, 36], [52, 46]],
  ],
  toys: [
    { x: -14, z: 52, kind: 'washing', yaw: 0.3 },
    { x: 104, z: -8, kind: 'washing', yaw: -0.4 },
  ],
  homes: [
    { x: -20, z: -112, yaw: 0.25 },
    { x: 74, z: -108, yaw: -0.2 },
    { x: -152, z: 6, yaw: 1.1 },
  ],
};
/** The toll gate: opinions over the wolves' heads. First gather, then speak: to the scouts, to the toll keepers and their palisade, to
 *  the tower before the way out */
const TOLL: PlaceDef = {
  id: 2,
  name: 'The toll gate',
  kinds: 1,
  voice: true,
  from: 215,
  start: { x: -124, z: 24 },
  field: () => {
    const f = empty(146, 84, { x: 146, z: 18, need: 400, how: 'ear' });
    // the palisade, right across. It has ears, and it falls like a row of dominoes
    addDoor(f, -26, 14, 0, 8.5, 300, 'ear');
    for (const [a, b] of [
      [-85, -48],
      [-48, -16],
      [-16, 5.5],
      [22.5, 52],
      [52, 85],
    ])
      f.walls.push({ ...wall({ x: -26, z: a }, { x: -26, z: b }), fall: true, of: 0 });
    addBarn(f, 30, -46, 1.15, 17, 14, 340);
    f.gaps.push({ x: 98, z: -50, r0: 11, r1: 23 });
    return named(f);
  },
  flocks: (f) => [
    { where: 'on the grass', x: -130, z: -34, n: 16, k: 1.4 },
    { where: 'on the grass', x: -118, z: 68, n: 14, k: 1.4 },
    { where: 'on the grass', x: -62, z: 64, n: 16, k: 1.4 },
    { where: 'on the grass', x: -52, z: -18, n: 16, k: 1.4 },
    { where: 'in the scouts\u2019 pen', x: -84, z: -54, n: 34, shut: true, pack: 0, k: 1.25 },
    { where: 'on the grass', x: 12, z: 48, n: 20, k: 1.4 },
    { where: 'in the pen behind the toll', x: 84, z: 58, n: 26, shut: true, pack: 2, k: 1.25 },
    { where: 'on the grass', x: 134, z: -58, n: 14, k: 1.4 },
    { where: 'in the toll barn', x: f.barns[0].x, z: f.barns[0].z, n: 44, shut: true, door: 1, k: 1.3 },
    { where: 'on the island', x: 98, z: -50, n: 30, later: true, k: 1.3 },
  ],
  packs: () => [
    { x: -84, z: -54, n: 3, need: 240 },
    { x: -44, z: 14, n: 4, need: 300 },
    { x: 84, z: 58, n: 4, need: 330 },
  ],
  tower: { x: 121, z: 18, n: 10, need: 400 },
  board: { x: -38, z: -5, yaw: 0, text: (g) => (g.f.doors[0].open || g.count >= 300 ? 'FREE.|PLEASE GO.' : g.count >= 270 ? 'TOLL|1 SHEEP' : g.count >= 240 ? 'TOLL|10 SHEEP' : 'TOLL|40 SHEEP') },
  bells: () => [{ x: -10, z: 2 }],
  signs: () => [{ x: 98, z: -20, pic: 2 }],
  heaps: [
    [-84, 6],
    [-60, 30],
    [-92, -62],
    [4, 4],
    [48, 12],
    [44, -8],
    [92, 44],
    [30, 66],
  ],
  props: 48,
  goals: (f) => [
    { x: -84, z: -54, need: 240, how: 'ear', done: (g) => !g.packs[0].w.some((w) => w.st === 'here') || g.f.doors[0].open }, door(f, 0),
    { x: 84, z: 58, need: 330, how: 'ear', done: (g) => !g.packs[2].w.some((w) => w.st === 'here') },
    door(f, 1),
    gate(f),
  ],
  talk: [
    [0, 'Wolves! Enzo, say something large.'],
    [1, 'I only know one word.'],
  ],
  cue: {
    break0: [1, 'I only said baa.'],
    tower: [0, 'A bear! No. Wait.'],
    topple: [1, 'Bears have fewer legs.'],
  },
  clover: [
    { x: -84, z: 36, r: 7.5, n: 14 },
    { x: -50, z: -56, r: 7.5, n: 14 },
    { x: 34, z: 26, r: 7.5, n: 14 },
    { x: 96, z: 62, r: 7.5, n: 14 },
    { x: 54, z: -66, r: 7.5, n: 14 },
  ],
  road: [
    [[-180, 28], [-124, 24], [-90, 17], [-26, 14], [24, 16], [72, 12], [118, 18], [190, 18]],
    [[-96, 18], [-88, -10], [-84, -38]],
    [[30, 14], [44, -10], [40, -30]],
  ],
  toys: [
    { x: -106, z: -22, kind: 'washing', yaw: 0.2 },
    { x: 60, z: -14, kind: 'pan' },
    { x: 56, z: 44, kind: 'washing', yaw: -0.3 },
  ],
  homes: [
    { x: -100, z: -112, yaw: 0.3 },
    { x: 8, z: -114, yaw: 0 },
    { x: 172, z: -40, yaw: -0.9 },
  ],
};
/** The gorge of ledges: three steps down towards the watcher. The snake slips through the hedges; the ledges want no beast at all, they
 *  want a flock that falls apart on purpose */
const GORGE: PlaceDef = {
  id: 3,
  name: 'The gorge of ledges',
  kinds: 2,
  voice: true,
  from: 400,
  start: { x: -70, z: -100 },
  field: () => {
    const f = empty(100, 126, { x: 0, z: 126, ux: 0, uz: 1, need: 570, how: 'push' });
    f.ledges.push({ z: -62, h: 9, amp: 2, f: 0.06, ph: 0 }, { z: 0, h: 9, amp: 2, f: 0.05, ph: 2 }, { z: 72, h: 18, amp: 2, f: 0.05, ph: 4 });
    // on the first two steps a hedge across, and a paling before the edge on the side she comes from
    f.rocks.push(
      {
        x: -8,
        z: -98,
        r: 40,
        box: { hx: 9, hz: 30 },
        w: 3.6,
        way: [
          { x: -25, z: -94 },
          { x: -17, z: -94 },
          { x: -11, z: -101 },
          { x: -4, z: -91 },
          { x: 1, z: -96 },
          { x: 9, z: -96 },
        ],
        hollow: null,
      },
      {
        x: 4,
        z: -36,
        r: 40,
        box: { hx: 9, hz: 29 },
        w: 3.6,
        way: [
          { x: 21, z: -30 },
          { x: 13, z: -30 },
          { x: 7, z: -37 },
          { x: 0, z: -27 },
          { x: -5, z: -32 },
          { x: -13, z: -32 },
        ],
        hollow: null,
      },
      { x: 84, z: 34, r: 14, box: null, w: 0, way: [], hollow: { x: 84, z: 34, r: 8.4 } },
    );
    f.walls.push(wall({ x: -101, z: -71 }, { x: -16, z: -71 }), wall({ x: 12, z: -9 }, { x: 101, z: -9 }));
    // three holes beyond the second hedge, a needle in each
    needle(f, -34, -43);
    needle(f, -58, -36);
    needle(f, -82, -43);
    // a small one first, so that one knows how it is done
    addDoor(f, -50, -9, 1.5708, 11, 440, 'push');
    f.doors[0].bolt = true;
    f.walls.push({ ...wall({ x: -101, z: -9 }, { x: -61, z: -9 }), fall: true, of: 0 }, { ...wall({ x: -39, z: -9 }, { x: -4, z: -9 }), fall: true, of: 0 });
    addBarn(f, 30, 36, 2.6, 16, 13, 470);
    // the log dam: right across, before the highest step
    addDoor(f, -8, 60, 1.5708, 13, 570, 'push');
    f.walls.push({ ...wall({ x: -101, z: 60 }, { x: -62, z: 60 }), fall: true, of: 2 }, { ...wall({ x: -62, z: 60 }, { x: -21, z: 60 }), fall: true, of: 2 }, { ...wall({ x: 5, z: 60 }, { x: 50, z: 60 }), fall: true, of: 2 }, { ...wall({ x: 50, z: 60 }, { x: 101, z: 60 }), fall: true, of: 2 });
    return named(f);
  },
  flocks: (f) => [
    { where: 'on the first step', x: -40, z: -108, n: 14, k: 1.4 },
    { where: 'on the first step', x: 62, z: -106, n: 18, k: 1.4 },
    { where: 'on the second step', x: 84, z: -28, n: 16, k: 1.4 },
    { where: 'in the pen under the first step', x: 44, z: -36, n: 34, shut: true, pack: 0, k: 1.25 },
    { where: 'down the hole', x: -34, z: -43, n: 14, shut: true, hook: 0 },
    { where: 'on the second step', x: -86, z: -20, n: 12, k: 1.4 },
    { where: 'on the third step', x: -82, z: 40, n: 26, k: 1.4 },
    { where: 'on the third step', x: -16, z: 18, n: 26, k: 1.4 },
    { where: 'on the third step', x: 60, z: 10, n: 20, k: 1.4 },
    { where: 'in the pen by the dam', x: -40, z: 42, n: 34, shut: true, pack: 2, k: 1.25 },
    { where: 'in the barn on the third step', x: f.barns[0].x, z: f.barns[0].z, n: 48, shut: true, door: 1, k: 1.3 },
    { where: 'in the thorns', x: 84, z: 34, n: 26, later: true, k: 1.2 },
  ],
  packs: () => [
    { x: 44, z: -42, n: 4, need: 430 },
    { x: 18, z: -50, n: 1, need: 430, brolly: true },
    { x: -40, z: 42, n: 4, need: 440 },
  ],
  bells: () => [
    { x: 30, z: -24 },
    { x: -58, z: 22 },
    // on the second needle: only the strike rings it
    { x: -58, z: -36 },
  ],
  hooks: () => [
    { x: -34, z: -43, kind: 'chain' },
    { x: -58, z: -36, kind: 'rope', of: 2 },
    { x: -82, z: -43, kind: 'lever', of: 0 },
  ],
  signs: () => [
    { x: -30, z: -84, pic: 1 },
    { x: 10, z: -54, pic: 3 },
    { x: 27, z: -21, pic: 1 },
    { x: -26, z: -32, pic: 1 },
    { x: 66, z: 46, pic: 2 },
  ],
  heaps: [
    [-84, -84],
    [30, -86],
    [70, -40],
    [-94, -30],
    [-70, -18],
    [-20, 30],
    [62, 52],
  ],
  props: 40,
  opens: 2,
  hurrah: 'Down with everybody!',
  goals: (f) => [
    { x: 14, z: -96, need: 0, how: 'crack', done: (g) => g.p.x > 1.6 || level(g.f, g.p.x, g.p.z) < 3 },
    { x: 34, z: -62, need: 0, how: 'down', done: (g) => level(g.f, g.p.x, g.p.z) < 3 },
    { x: -18, z: -32, need: 0, how: 'crack', done: (g) => (g.p.x < -5.6 && level(g.f, g.p.x, g.p.z) === 2) || level(g.f, g.p.x, g.p.z) < 2 },
    ...[0, 1, 2].map((i): Goal => ({ x: [-34, -58, -82][i], z: [-43, -36, -43][i], need: 0, how: 'hook', done: (g) => !!g.hooks[i]?.done || g.f.doors[0].open || level(g.f, g.p.x, g.p.z) < 2 })),
    { ...door(f, 0), done: (g) => g.f.doors[0].open || level(g.f, g.p.x, g.p.z) < 2 },
    { x: -50, z: 0, need: 0, how: 'down', done: (g) => level(g.f, g.p.x, g.p.z) < 2 },
    door(f, 2),
    gate(f),
  ],
  talk: [
    [0, 'Down is easy. Everybody down!'],
    [1, 'That is what worries me.'],
  ],
  cue: {
    pluck1: [0, 'One of ours!'],
    pluck2: [1, 'One and a half. More!'],
    unbolt0: [1, 'Never lick a lever. Unless it works.'],
    spill3: [1, 'It is raining sheep.'],
    brolly: [1, 'He read the sign.'],
    heave: [1, 'One, two, heave!'],
    break2: [0, 'Good shoulders, everybody.'],
    spill1: [1, 'Next time, stairs.'],
  },
  clover: [
    { x: -72, z: -84, r: 7, n: 14 },
    { x: 78, z: -86, r: 7, n: 14 },
    { x: 64, z: -22, r: 7, n: 14 },
    { x: -30, z: -20, r: 7, n: 14 },
    { x: -70, z: 50, r: 7, n: 14 },
    { x: 62, z: 24, r: 7, n: 14 },
  ],
  road: [
    [[-72, -150], [-70, -100], [-46, -95], [-25, -94]],
    [[9, -96], [30, -92], [36, -74], [34, -52], [32, -32], [21, -30]],
    [[-13, -32], [-26, -24], [-50, -20], [-50, 6], [-34, 30], [-8, 46], [-8, 90], [0, 150]],
  ],
};
/** The sleeping camp: at night, between wolves who sleep. What was good so far, being enormous, is what wakes them */
const CAMP: PlaceDef = {
  id: 4,
  name: 'The sleeping camp',
  kinds: 2,
  voice: true,
  night: true,
  from: 570,
  // three pens of five, whoever comes
  asks: (n) => Math.ceil(Math.max(720, n + 150) / 10) * 10,
  start: { x: 6, z: 82 },
  field: () => {
    const f = empty(108, 106, { x: 0, z: -106, ux: 0, uz: -1, need: 720, how: 'ear' }),
      pen = (x: number, z: number, yaw: number) => addBarn(f, x, z, yaw, 11, 9.5, 0, { w: 5.5, roof: false, how: 'latch', hp: 1, low: true });
    // the first one lies apart: one learns it there
    pen(-66, 70, 0);
    pen(-66, -6, 0);
    pen(70, -10, PI);
    pen(-40, -78, 0.5);
    pen(80, -74, PI);
    for (const [x, z] of [
      [-96, 36],
      [-74, 38],
      [-26, 37],
      [28, 36],
      [52, 39],
      [92, 35],
      [-14, -44],
      [16, -46],
      [58, -48],
      [84, -44],
      [-60, -46],
    ])
      addTent(f, x, z);
    // the last pen has a lock, and somebody sleeps with the key on his nose
    f.doors[4].bolt = true;
    f.rocks.push({ x: 92, z: 74, r: 14, box: null, w: 0, way: [], hollow: { x: 92, z: 74, r: 8.4 } });
    return named(f);
  },
  flocks: (f) => [
    ...[0, 1, 2, 3, 4].map((i) => ({ where: ['in the pen apart', 'in the pen on the left', 'in the pen on the right', 'in the pen by the gate', 'in the last pen'][i], x: f.barns[i].x, z: f.barns[i].z, n: 50, shut: true, door: i, k: 1.15 })),
    { where: 'on the grass', x: 62, z: 78, n: 14, k: 1.4 },
    { where: 'on the grass', x: -88, z: -40, n: 16, k: 1.4 },
    { where: 'in the thorns', x: 92, z: 74, n: 30, later: true, k: 1.2 },
  ],
  packs: () => [
    // before the first pen; in the openings between the tents
    { x: 0, z: 40, n: 5, need: 720, nap: 'camp', at: [{ x: -60, z: 52 }, { x: -50, z: 36 }, { x: 1, z: 38 }, { x: 72, z: 40 }, { x: 40, z: 58 }] },
    // round the fire
    { x: 0, z: 0, n: 6, need: 720, nap: 'camp', at: [{ x: 11, z: 5 }, { x: -11, z: 6 }, { x: -13, z: -8 }, { x: 12, z: -9 }, { x: 0, z: -14 }, { x: 0, z: 14 }] },
    // by the pens on both sides
    { x: 0, z: -10, n: 5, need: 720, nap: 'camp', at: [{ x: -40, z: 10 }, { x: -38, z: -22 }, { x: 40, z: 8 }, { x: 43, z: -27 }, { x: 74, z: 10 }] },
    // before the gate
    { x: 0, z: -80, n: 5, need: 720, nap: 'camp', at: [{ x: -18, z: -62 }, { x: 14, z: -66 }, { x: 38, z: -62 }, { x: -12, z: -88 }, { x: 40, z: -88 }] },
  ],
  bells: () => [{ x: 24, z: -20 }],
  hooks: () => [{ x: 40, z: 8, kind: 'key', of: 4, nose: [2, 2] }],
  signs: () => [{ x: 68, z: 62, pic: 2 }],
  heaps: [
    [-94, 84],
    [22, 14],
    [-92, 16],
    [98, 10],
    [36, -76],
  ],
  props: 26,
  goals: (f) => [
    ...[0, 1, 2, 3].map((i): Goal => ({ x: f.doors[i].x, z: f.doors[i].z, need: 0, how: 'latch', done: (g) => g.f.doors[i].open || !!g.f.doors[i].been || g.count >= g.f.gate.need })),
    // still too few? Then somebody has to go and get the key
    { x: 42.6, z: 8, need: 0, how: 'hook', done: (g) => !g.f.doors[4].bolt || g.count >= g.f.gate.need },
    { x: f.doors[4].x, z: f.doors[4].z, need: 0, how: 'latch', done: (g) => g.f.doors[4].open || g.count >= g.f.gate.need },
    gate(f),
  ],
  talk: [
    [1, 'Softly. If one wakes, stand still.'],
    [0, 'You get the pens. I get the noise.'],
  ],
  cue: {
    latch0: [1, 'Fifty. I was very brave.'],
    penned: [1, 'He has put them back.'],
    latch1: [0, 'He is good at this.'],
    doze: [0, 'Sheep. It always works.'],
    camp: [0, 'Good morning!'],
    unbolt4: [1, 'I shall want to wash that.'],
  },
  clover: [
    { x: -20, z: 84, r: 7, n: 14 },
    { x: 34, z: 88, r: 7, n: 14 },
    { x: -92, z: 58, r: 7, n: 14 },
    { x: 92, z: -26, r: 7, n: 14 },
    { x: -92, z: -72, r: 7, n: 14 },
    { x: 20, z: -90, r: 7, n: 14 },
  ],
  toys: [
    { x: 0, z: 0, kind: 'fire' },
    { x: -6.5, z: 4, kind: 'pan' },
    { x: 60, z: 24, kind: 'washing', yaw: 0.4 },
    { x: -86, z: 14, kind: 'washing', yaw: -0.3 },
  ],
  road: [
    [[8, 130], [6, 78], [14, 44], [22, 16], [20, -14], [4, -40], [0, -80], [0, -150]],
    [[4, 66], [-26, 58], [-48, 68]],
  ],
};
/** on the island with this in the middle of one of its circles */
const on = (g: Game, L: number[]) => !(g.b.on && g.b.alt) && g.drop <= 0 && L.some((i) => hypot(g.p.x - g.f.isles[i].x, g.p.z - g.f.isles[i].z) < g.f.isles[i].r);
/** The mill in the wind: pieces of meadow with nothing between them but air. The crane crosses; and what has no door is opened by a bull
 *  that falls through the roof */
const AWAY: Off = { x: 316, z: -8, r: 34 };
const MILL: PlaceDef = {
  id: 5,
  off: AWAY,
  name: 'The mill in the wind',
  kinds: 3,
  voice: true,
  from: 720,
  start: { x: -124, z: 34 },
  field: () => {
    const f = empty(150, 98, { x: 150, z: -8, need: 850, how: 'roof' });
    for (const [x, z, r] of [
      // where she comes from
      [-126, 36, 27],
      [-108, 56, 19],
      // the first granary
      [-48, 22, 29],
      [-28, 38, 21],
      [-62, 4, 18],
      // the wolves in the north
      [-14, -60, 27],
      [-42, -66, 18],
      [12, -70, 17],
      // the second granary
      [36, 46, 27],
      [57, 62, 19],
      [42, 24, 17],
      // the mill
      [112, -8, 36],
      [100, -40, 23],
      [130, 20, 21],
      [138, -8, 20],
      // and one far out, for whoever looks round
      [-116, -72, 14],
    ])
      f.isles.push({ x, z, r });
    // the board one jumps from, and the next mountain
    f.isles.push({ x: 158, z: -8, r: 9 }, { x: AWAY.x, z: AWAY.z, r: AWAY.r }, { x: AWAY.x + 26, z: AWAY.z - 24, r: 26 });
    // the mill blows back whoever is too light
    f.gale = { x: 79, need: 850, on: true, door: 2 };
    addBarn(f, -46, 20, 0, 13, 11, 740, { how: 'roof', w: 6 });
    addBarn(f, 38, 46, 0.35, 14, 12, 780, { how: 'roof', w: 6 });
    addBarn(f, 108, -12, 0, 11, 11, 850, { how: 'roof', w: 6, tall: 24 });
    return named(f);
  },
  flocks: (f) => [
    { where: 'on the first island', x: -108, z: 60, n: 14, k: 1.4 },
    { where: 'by the first granary', x: -24, z: 46, n: 14, k: 1.4 },
    { where: 'in the first granary', x: f.barns[0].x, z: f.barns[0].z, n: 40, shut: true, door: 0, k: 1.25 },
    { where: 'with the wolves in the north', x: -14, z: -60, n: 40, shut: true, pack: 0, k: 1.25 },
    { where: 'on the island in the north', x: 14, z: -72, n: 14, k: 1.4 },
    { where: 'by the second granary', x: 58, z: 66, n: 14, k: 1.4 },
    { where: 'in the second granary', x: f.barns[1].x, z: f.barns[1].z, n: 46, shut: true, door: 1, k: 1.25 },
    { where: 'by the mill', x: 96, z: -46, n: 14, k: 1.4 },
    { where: 'on an island far out', x: -116, z: -72, n: 30, later: true, k: 1.3 },
  ],
  packs: () => [
    { x: -14, z: -60, n: 5, need: 770 },
    { x: 126, z: 20, n: 4, need: 800 },
  ],
  bells: () => [{ x: -22, z: 28 }, { x: 100, z: 16 }],
  signs: () => [
    { x: -101, z: 34, pic: 2 },
    { x: -68, z: 26, pic: 4 },
    { x: 18, z: 60, pic: 4 },
    { x: 84, z: 6, pic: 4 },
  ],
  heaps: [
    [-136, 20],
    [-66, 0],
    [-30, 12],
    [-30, -74],
    [44, 22],
    [104, -56],
    [132, 6],
  ],
  props: 40,
  opens: 2,
  hurrah: 'No more wind!',
  goals: (f) => [
    { x: -62, z: 30, need: 0, how: 'over', done: (g) => on(g, [2, 3, 4]) || g.f.doors[0].open },
    door(f, 0),
    door(f, 1),
    door(f, 2),
    gate(f),
  ],
  talk: [
    [0, 'The bridge is gone. Can sheep fly?'],
    [1, 'Nobody has told them they can\u2019t.'],
  ],
  cue: {
    plunge: [1, 'I would have taken the stairs.'],
    break0: [0, 'Through the roof! Again!'],
    break1: [1, 'Knock, knock.'],
    gale: [1, 'I felt that in both ears.'],
    break2: [0, 'Everybody is white! Who is who?'],
  },
  clover: [
    { x: -128, z: 22, r: 7, n: 14 },
    { x: -62, z: 42, r: 7, n: 14 },
    { x: -40, z: -66, r: 7, n: 14 },
    { x: 42, z: 20, r: 7, n: 14 },
    { x: 100, z: -46, r: 7, n: 14 },
    { x: 136, z: 14, r: 7, n: 14 },
  ],
  islets: [
    { x: -156, z: -30, r: 16, y: -9 },
    { x: -78, z: -50, r: 12, y: -8 },
    { x: -92, z: -124, r: 26, y: -8 },
    { x: -34, z: -116, r: 22, y: -5 },
    { x: 34, z: -122, r: 27, y: -11 },
    { x: 84, z: -98, r: 17, y: -6 },
    { x: 146, z: -92, r: 24, y: -8 },
    { x: 196, z: -52, r: 24, y: -7 },
    { x: 198, z: 34, r: 22, y: -10 },
    { x: 4, z: 0, r: 10, y: -14 },
    { x: 74, z: -14, r: 7, y: -12 },
    { x: 92, z: 78, r: 15, y: -12 },
    { x: -78, z: 88, r: 13, y: -11 },
    { x: -190, z: 60, r: 24, y: -8 },
    // on the way, and what stands behind the end of it
    { x: 236, z: 26, r: 16, y: -12 },
    { x: 262, z: -66, r: 20, y: -9 },
    { x: 300, z: -72, r: 28, y: 7 },
    { x: 356, z: -58, r: 30, y: 13 },
    { x: 374, z: 10, r: 24, y: -6 },
  ],
  homes: [
    { x: -34, z: -118, yaw: 0.2, y: -5 },
    { x: 30, z: -124, yaw: -0.15, y: -11 },
    { x: 146, z: -92, yaw: -0.3, y: -8 },
    { x: -96, z: -126, yaw: 0.3, y: -8 },
  ],
  // the road goes on where the bridges were
  road: [
    [[-190, 34], [-126, 36], [-90, 34]],
    [[-84, 30], [-66, 32], [-34, 40], [-2, 44]],
    [[4, 48], [18, 60], [48, 62], [66, 44]],
    [[70, 0], [88, 2], [112, 8], [138, -6], [200, -8]],
    [[-34, 12], [-52, -8], [-60, -20]],
  ],
  toys: [
    { x: -112, z: 44, kind: 'washing', yaw: 0.3 },
    { x: 6, z: -58, kind: 'washing', yaw: -0.2 },
    { x: 92, z: 10, kind: 'washing', yaw: 0.2 },
  ],
};
const HOUSES = [
    { x: -32, z: -17, yaw: 0.12 },
    { x: 0, z: -31, yaw: 0 },
    { x: 32, z: -17, yaw: -0.12 },
    { x: -23, z: -53, yaw: 0.1 },
    { x: 23, z: -54, yaw: -0.08 },
  ],
  BATTLE: SiegeDef = {
    mid: { x: 0, z: 2 },
    n: 130,
    houses: HOUSES,
    thanks: [40, 40, 20],
    inside: 50,
    engines: [
      // two logs for her, one for him
      { kind: RAM, wave: 0, x: -84, z: -102, to: { x: -42, z: -40 } },
      { kind: RAM, wave: 0, x: 130, z: -40, to: { x: 50, z: -18 } },
      { kind: RAM, wave: 0, x: 12, z: 104, to: { x: 6, z: 38 }, his: true },
      // rows of shields
      { kind: SHIELDS, wave: 1, x: -132, z: -30, to: { x: -58, z: 0 } },
      { kind: SHIELDS, wave: 1, x: 126, z: 56, to: { x: 58, z: 18 } },
      { kind: SHIELDS, wave: 1, x: -22, z: 104, to: { x: -12, z: 42 }, his: true },
      // slings on the hills, and one more log for whoever stands and looks
      { kind: SLING, wave: 2, x: 98, z: -72, to: { x: 97.8, z: -71.8 } },
      { kind: RAM, wave: 2, x: 30, z: 104, to: { x: 14, z: 40 } },
      { kind: SLING, wave: 2, x: -92, z: 78, to: { x: -91.8, z: 77.8 }, his: true },
      // and a present
      { kind: WOODEN, wave: 3, x: 124, z: -6, to: { x: 60, z: 4 }, need: 1000 },
    ],
  };
/** The siege: the machines come to her, from several sides, and each side wants another beast. What she cannot be in two places for, Enzo
 *  does with a small flock of his own */
const MID = { x: 0, z: 0 };
const wave = (w: number): Goal => ({
  ...MID,
  need: 0,
  done: (g) => waveDone(g, w),
  // hers first, then his; between two waves back to the village
  now: (g) => {
    const e = target(g);
    return e ? { x: e.x, z: e.z, need: e.need, how: (['ram', 'hook', 'over', 'ram'] as const)[e.kind] } : null;
  },
});
const SIEGE: PlaceDef = {
  id: 6,
  name: 'The siege of the village',
  kinds: 3,
  voice: true,
  from: 850,
  start: { x: -122, z: 34 },
  field: () => {
    const f = empty(142, 112, { x: 142, z: -8, need: 1000, how: 'roof' });
    for (const q of HOUSES) house(f, q.x, q.z);
    // the hills the slings stand on, with water round them
    f.gaps.push({ x: 98, z: -72, r0: 11, r1: 22 }, { x: -92, z: 78, r0: 9, r1: 18 });
    f.rocks.push({ x: -108, z: -80, r: 14, box: null, w: 0, way: [], hollow: { x: -108, z: -80, r: 8.4 } });
    return named(f);
  },
  flocks: () => [
    { where: 'on the grass', x: -72, z: -6, n: 14, k: 1.4 },
    { where: 'on the grass', x: 66, z: 78, n: 14, k: 1.4 },
    { where: 'on the grass', x: 60, z: -56, n: 14, k: 1.4 },
    { where: 'in the thorns', x: -108, z: -80, n: 30, later: true, k: 1.2 },
  ],
  packs: () => crews(BATTLE),
  siege: BATTLE,
  bells: () => [{ x: 4, z: 14 }],
  signs: () => [{ x: 72, z: -50, pic: 2 }],
  heaps: [
    [-60, 40],
    [-46, -58],
    [52, 52],
    [84, 4],
    [30, -74],
  ],
  props: 34,
  hurrah: 'Definitely not wolves!',
  shut: 'The village first',
  goals: (f) => [{ ...MID, need: 0, done: (g) => !!g.siege?.on || (g.siege?.wave ?? 0) >= 0 }, wave(0), wave(1), wave(2), { ...wave(3), need: 1000 }, gate(f)],
  talk: [
    [0, 'A whole village, and nobody guarding it!'],
    [1, 'I count two sides. We are one side.'],
  ],
  cue: {
    enlist: [1, 'They want me to lead them. Me!'],
    wave0: [0, 'Do what I do, Enzo. Only smaller!'],
    thanks0: [1, 'I was a bull. By myself!'],
    wave1: [1, 'Shields. Bulls hate shields.'],
    wave2: [0, 'They throw cheese? What a waste.'],
    merge: [0, 'Come up here, all of you!'],
    wave3: [1, 'That sheep has wheels.'],
    wreck3: [0, 'We do it better.'],
  },
  clover: [
    { x: -98, z: 36, r: 7, n: 14 },
    { x: -52, z: -76, r: 7, n: 14 },
    { x: 20, z: 78, r: 7, n: 14 },
    { x: 78, z: 28, r: 7, n: 14 },
    { x: 118, z: 74, r: 7, n: 14 },
    { x: 124, z: -30, r: 7, n: 14 },
  ],
  road: [
    [[-190, 34], [-122, 34], [-70, 26], [-30, 26], [8, 18], [48, 8], [96, -6], [142, -8], [200, -8]],
    [[-2, 20], [8, 58], [12, 120]],
    [[-20, -44], [-58, -72], [-84, -120]],
    [[44, 0], [58, -26], [96, -44], [130, -70]],
  ],
  toys: [
    { x: -84, z: 4, kind: 'washing', yaw: 0.3 },
    { x: 16, z: 40, kind: 'washing', yaw: -0.15 },
    { x: 58, z: 24, kind: 'pan' },
  ],
  homes: [
    { x: -60, z: -142, yaw: 0.2 },
    { x: 40, z: -146, yaw: -0.1 },
    { x: -178, z: -20, yaw: 1.1 },
  ],
};
/** The lake: what helped everywhere is the one thing that does not work here, until somebody turns up for whom it is just right */
const WATER: LakeDef = {
  west: -92,
  east: 70,
  islets: [
    { x: -36, z: -48, r: 33 },
    { x: 28, z: 74, r: 24 },
    { x: 40, z: -84, r: 21 },
  ],
  nets: [
    { x: -66, z: 62 },
    { x: -30, z: 40 },
    { x: 18, z: -38 },
  ],
  pier: { x: 52, z: -8, r: 20 },
  need: 1150,
  back: { x0: 64, x1: 112, z: -8 },
};
const net = (i: number): Goal => ({ ...WATER.nets[i], need: 0, how: 'ram', who: 'net', done: (g) => !!g.lake?.cut[i] });
const LAKE: PlaceDef = {
  id: 7,
  name: 'The lake',
  kinds: 3,
  voice: true,
  from: 1000,
  // about half of what grazes round the lake, whoever comes
  asks: (n) => Math.ceil(Math.max(1150, n + 90) / 10) * 10,
  start: { x: -124, z: 30 },
  field: () => {
    const f = empty(150, 104, { x: 150, z: -8, need: 1150, how: 'roof' });
    // everything this side of the open water, and everything beyond it
    f.isles.push({ x: -560, z: 0, r: 632 }, { x: 760, z: 0, r: 654 });
    addBarn(f, -50, -56, 0.35, 12, 10.5, 1035);
    addBarn(f, 128, 62, 2.72, 11, 9.5, 1230);
    f.rocks.push({ x: 40, z: -84, r: 14, box: null, w: 0, way: [], hollow: { x: 40, z: -84, r: 8.4 } });
    return named(f);
  },
  flocks: (f) => [
    { where: 'on the bank', x: -112, z: 74, n: 16, k: 1.4 },
    { where: 'on the bank', x: -118, z: -56, n: 16, k: 1.4 },
    { where: 'on an island', x: -20, z: -27, n: 16, k: 1.4 },
    { where: 'in the barn', x: f.barns[0].x, z: f.barns[0].z, n: 40, shut: true, door: 0, k: 1.25 },
    { where: 'with those who fish', x: -12, z: 44, n: 36, shut: true, pack: 0, k: 1.25 },
    { where: 'with those who fry the fish', x: 28, z: 74, n: 34, shut: true, pack: 1, k: 1.25 },
    { where: 'in the thorns', x: 40, z: -84, n: 36, later: true, k: 1.2 },
  ],
  packs: () => [
    { x: -12, z: 44, n: 5, need: 1080 },
    { x: 28, z: 74, n: 4, need: 1080 },
  ],
  larder: { door: 1, plus: 80, what: 'the wolves\u2019 larder', wool: 16 },
  lake: WATER,
  bells: () => [{ x: -10, z: -32 }],
  signs: () => [
    { x: -98, z: 14, pic: 5 },
    { x: 47, z: 12, pic: 1 },
  ],
  heaps: [
    [-132, 54],
    [-112, -20],
    [-20, -70],
    [58, 8],
    [128, 34],
  ],
  props: 24,
  hurrah: 'Definitely a friend!',
  shut: 'Frozen shut',
  goals: (f) => [
    door(f, 0),
    net(0),
    net(1),
    { x: 28, z: 74, need: 1080, how: 'ear', done: (g) => g.packs[1].w.every((w) => w.st !== 'here') },
    net(2),
    { x: WATER.pier.x, z: WATER.pier.z, need: f.gate.need, how: 'roof', who: 'snake', done: (g) => !!g.lake?.up },
    gate(f),
  ],
  talk: [
    [0, 'It is only water. Hard water.'],
    [1, 'And they have caught something in it. Something long.'],
  ],
  cue: {
    knock: [1, 'Somebody knocked. From below.'],
    plop: [0, 'Not as a beast. Understood.'],
    net: [1, 'Except on their nets!'],
    cube: [0, 'Wolf on the rocks.'],
    eyes: [0, 'It is as long as our snake!'],
    rise: [1, 'It thinks we are its cousin.'],
    bridge: [0, 'Everybody over. And say thank you!'],
  },
  clover: [
    { x: -130, z: 6, r: 7, n: 14 },
    { x: -104, z: 48, r: 7, n: 14 },
    { x: -112, z: -84, r: 7, n: 14 },
    { x: -22, z: -36, r: 6, n: 14 },
    { x: 128, z: -46, r: 7, n: 14 },
    { x: 124, z: 14, r: 7, n: 14 },
  ],
  road: [
    [[-200, 30], [-122, 30], [-98, 22]],
    [[112, -8], [150, -8], [210, -8]],
  ],
  toys: [
    { x: -112, z: 22, kind: 'washing', yaw: 0.3 },
    { x: -20, z: -62, kind: 'pan' },
  ],
  homes: [
    { x: -110, z: -136, yaw: 0.25 },
    { x: 26, z: -142, yaw: -0.1 },
    { x: 128, z: -138, yaw: -0.3 },
  ],
};
// ---- the avalanche slope: up it, a bull behind each rock, and Dora alone where nobody else can go ----
const HOLDS = [
    { x: -24, z: 150 },
    { x: 30, z: 22 },
    { x: -22, z: -60 },
  ],
  SLOPE8: SlopeDef = {
    base: 176,
    top: -172,
    holds: HOLDS,
    falls: [
      { x: 4, z: 92 },
      { x: -16, z: 28 },
      { x: 4, z: -146 },
    ],
    levers: [
      { x: 34, z: 142, door: 0 },
      { x: 36, z: -68, door: 1 },
    ],
    sledges: [{ x: -26, z: 8, flock: 6, to: { x: 16, z: 34 } }],
    lambs: [0, 1],
    tear: [30, 24],
    skis: 3,
    man: { pack: 2, flock: 8 },
  };
const pulled = (i: number): Goal => ({ x: SLOPE8.levers[i].x, z: SLOPE8.levers[i].z, need: 0, how: 'solo', by: HOLDS[i ? 2 : 0], done: (g) => !!g.slope?.pulled[i] });
const SNOW: PlaceDef = {
  id: 8,
  name: 'The avalanche slope',
  kinds: 3,
  voice: true,
  from: 1100,
  // about half of what lies off the way
  asks: (n) => Math.ceil(Math.max(1280, n + 150) / 10) * 10,
  start: { x: -14, z: 188 },
  field: () => {
    const f = empty(72, 205, { x: 0, z: -205, ux: 0, uz: -1, need: 1300, how: 'ear' });
    f.tilt = 0.17;
    f.ledges.push({ z: 66, h: 13, amp: 2, f: 0.06, ph: 0 }, { z: -118, h: 13, amp: 2, f: 0.05, ph: 2 });
    f.rifts.push({ z: -34, half: 9, amp: 2.6, f: 0.07, ph: 1, on: false }, { z: -159, half: 8, amp: 2.2, f: 0.08, ph: 3, on: false });
    f.thin.push({ x: 28, z: 146, r: 20 }, { x: -25, z: 8, r: 15 }, { x: 32, z: -64, r: 18 });
    // the rocks one braces behind
    for (const q of HOLDS) f.rocks.push({ x: q.x, z: q.z - 27, r: 12, box: null, w: 0, way: [], hollow: null, bare: 1.9 });
    // two gullies, each up over a step
    f.rocks.push(
      {
        x: -16,
        z: 61,
        r: 40,
        box: { hx: 14, hz: 19 },
        w: 4,
        way: [
          { x: -10, z: 88 },
          { x: -10, z: 80 },
          { x: -20, z: 69 },
          { x: -9, z: 57 },
          { x: -16, z: 42 },
          { x: -16, z: 34 },
        ],
        hollow: null,
      },
      {
        x: 6,
        z: -124,
        r: 40,
        box: { hx: 14, hz: 15 },
        w: 4,
        way: [
          { x: 2, z: -102 },
          { x: 2, z: -109 },
          { x: 12, z: -119 },
          { x: 1, z: -129 },
          { x: 6, z: -139 },
          { x: 6, z: -146 },
        ],
        hollow: null,
      },
      { x: -56, z: -8, r: 13, box: null, w: 0, way: [], hollow: { x: -56, z: -8, r: 8.4 } },
    );
    // what is to hold the snow, and holds her: beams right across
    addDoor(f, 9, 106, 1.5708, 13, 0, 'solo');
    f.walls.push(wall({ x: -73, z: 106 }, { x: -4, z: 106 }), wall({ x: 22, z: 106 }, { x: 73, z: 106 }));
    addDoor(f, 6, -97, 1.5708, 12, 0, 'solo');
    f.walls.push(wall({ x: -73, z: -97 }, { x: -6, z: -97 }), wall({ x: 18, z: -97 }, { x: 73, z: -97 }));
    addBarn(f, 50, 84, 2.9, 12, 10, 1200);
    addBarn(f, -53, -76, 0.5, 11, 10, 1330);
    return named(f);
  },
  flocks: (f) => [
    { where: 'on the thin snow', x: 25, z: 151, n: 9, shut: true, k: 2.6, alone: true },
    { where: 'on the thin snow', x: 30, z: -60, n: 12, shut: true, k: 2.3, alone: true },
    { where: 'at the foot of the slope', x: 46, z: 184, n: 18, k: 1.4 },
    { where: 'under the first step', x: -54, z: 88, n: 20, k: 1.4 },
    { where: 'on the first step', x: 60, z: 54, n: 20, k: 1.4 },
    { where: 'over the crack', x: 58, z: -82, n: 16, k: 1.4 },
    { where: 'on the sledge that is stuck', x: -26, z: 8, n: 40, shut: true, alone: true },
    { where: 'in the barn', x: f.barns[0].x, z: f.barns[0].z, n: 40, shut: true, door: 2, k: 1.25 },
    { where: 'behind a snowman', x: 58, z: 14, n: 22, shut: true, later: true, k: 1.2 },
    { where: 'with those who wait for skis', x: 58, z: -14, n: 36, shut: true, pack: 0, k: 1.25 },
    { where: 'in the thorns', x: -56, z: -8, n: 30, later: true, hid: true, k: 1.2 },
    { where: 'in the wolves\u2019 ski hut', x: f.barns[1].x, z: f.barns[1].z, n: 40, shut: true, later: true, door: 3, k: 1.25 },
    // (whoever comes up here with too few finds the rest up here)
    { where: 'snowed in, under the ridge', x: -46, z: -141, n: 30, k: 1.2 },
    { where: 'snowed in, right at the top', x: -44, z: -186, n: 80, k: 1.2 },
    { where: 'snowed in, right at the top', x: 44, z: -186, n: 80, k: 1.2 },
  ],
  packs: () => [
    { x: 58, z: -14, n: 4, need: 1180 },
    { x: 2, z: -20, n: 3, need: 1180, nap: 'crew', at: [{ x: -14, z: -18 }, { x: 0, z: -20 }, { x: 12, z: -18 }] },
    { x: 58, z: 24, n: 1, need: 1180, nap: 'crew' },
  ],
  larder: { door: 3, plus: 80, what: 'the wolves\u2019 ski hut', wool: 8 },
  slope: SLOPE8,
  bells: () => [
    { x: -44, z: 38 },
    { x: 20, z: -52 },
  ],
  signs: () => [
    { x: -38, z: 162, pic: 0 },
    { x: 1, z: 91, pic: 1 },
    { x: 44, z: 30, pic: 0 },
    { x: -6, z: -14, pic: 2 },
    { x: -36, z: -50, pic: 0 },
    { x: 16, z: -104, pic: 1 },
  ],
  heaps: [
    [-46, 184],
    [40, 116],
    [-40, 118],
    [30, 46],
    [-54, 22],
    [44, -92],
  ],
  props: 26,
  hurrah: 'The mountain steps aside!',
  shut: 'The mountain is in the way',
  goals: (f) => [
    pulled(0),
    { x: -16, z: 36, need: 0, how: 'crack', done: (g) => level(g.f, g.p.x, g.p.z) > 0 },
    { x: 0, z: -56, need: 0, how: 'over', done: (g) => g.p.z < -46 },
    pulled(1),
    { x: 6, z: -144, need: 0, how: 'crack', done: (g) => level(g.f, g.p.x, g.p.z) > 1 },
    { x: 0, z: -180, need: 0, how: 'over', done: (g) => g.p.z < -169 },
    gate(f),
  ],
  talk: [
    [0, 'Snow! It looks so soft.'],
    [1, 'It is. By the ton.'],
  ],
  cue: {
    birds: [1, 'Birds up. Heads down!'],
    solo: [1, 'I hold it. You run!'],
    lamb: [0, 'Come on, little one. In my tracks.'],
    home: [1, 'Under the belly with them.'],
    pull0: [0, 'Got it! Coming back!'],
    rolled: [1, 'Nice snowball. Whose feet are those?'],
    ski: [0, 'Can they ski?'],
    skifall2: [1, 'No.'],
    snowman: [0, 'The snowman had a tail.'],
    tear0: [1, 'The ground is coming apart!'],
    sledge0: [0, 'Forty in one go!'],
    great: [1, 'This one is too big to hide from.'],
    split: [0, 'We told it. It listened.'],
  },
  clover: [
    { x: -48, z: 176, r: 7, n: 14 },
    { x: -52, z: 124, r: 7, n: 14 },
    { x: 28, z: 90, r: 6, n: 14 },
    { x: 8, z: 48, r: 6, n: 14 },
    { x: 48, z: -52, r: 6, n: 14 },
    { x: -40, z: -146, r: 7, n: 14 },
  ],
  road: [
    [[-14, 250], [-14, 188], [-24, 160], [-6, 128], [9, 106], [2, 94], [-10, 88]],
    [[-16, 34], [4, 30], [30, 26]],
    [[4, -186], [0, -205], [0, -260]],
  ],
  toys: [{ x: 26, z: 180, kind: 'washing', yaw: 0.2 }],
  homes: [{ x: -96, z: 176, yaw: 0.6 }],
};
/** The castle: a wall that is only a question of numbers; over the moat, through a roof and out by the drain, once slowly and once in one
 *  breath; and a bridge Enzo holds from inside, with a flock of his own, behind the back of the cook */
const CASTLE9: CastleDef = {
  siege: { engines: [], mid: { x: -56, z: 31 }, n: 120, thanks: [], houses: [], inside: 0, ground: () => passage(CASTLE9) },
  way: -56,
  hatch: 14,
  cheese: -22,
  winch: -52,
  port: { x: -36, z: -52 },
  // (beside the bridge, not behind it: whoever stands on it is seen standing on it, and so is the door he comes out of)
  plate: { x: -8, z: -60, need: 0 },
  rift: 1,
  net: -22,
  rows: [
    { rift: 0, door: 1, out: 42 },
    { rift: 2, door: 2, out: -144 },
    { rift: 3, door: 3, out: -224 },
  ],
};
const inside = (n: number): Goal => ({
  x: CASTLE9.way,
  z: n === 1 ? CASTLE9.hatch : n === 2 ? CASTLE9.cheese : CASTLE9.winch,
  need: 0,
  his: n === 1 ? 1 : n === 2 ? 0 : 2,
  done: (g) => (n < 3 ? g.castle!.stage > n : g.castle!.stage > 3 || g.castle!.down > 0.82),
});
const CASTLE: PlaceDef = {
  id: 9,
  name: 'The castle',
  kinds: 3,
  voice: true,
  from: 1300,
  asks: (n) => Math.ceil(Math.max(1450, n + 170) / 10) * 10,
  // (110 graze before the first wall. Asking for nearly all of them left whoever had overlooked five standing there)
  more: [[0, 60]],
  start: { x: 0, z: 250 },
  field: () => {
    const f = empty(76, 266, { x: 0, z: -266, ux: 0, uz: -1, need: 1500, how: 'ear' }),
      stone = (x0: number, z0: number, x1: number, z1: number) => f.walls.push({ ...wall({ x: x0, z: z0 }, { x: x1, z: z1 }), t: 2.4, stone: true });
    f.rifts.push(
      { z: 104, half: 9, amp: 1.2, f: 0.05, ph: 0, on: true },
      { z: -20, half: 9, amp: 0, f: 0.05, ph: 0, on: true, from: -37, bridge: { x: 16, w: 9, down: false } },
      { z: -84, half: 8, amp: 1.2, f: 0.05, ph: 2, on: true },
      { z: -164, half: 8, amp: 1.2, f: 0.05, ph: 4, on: true },
    );
    f.net = { z: CASTLE9.net, on: true };
    // the first wall, and the gate in it
    addDoor(f, 8, 162, PI / 2, 11, 1360);
    stone(-77, 162, -4, 162);
    stone(20, 162, 77, 162);
    // three towers, each on top of its drain, and the walls the drains go through
    addBarn(f, -12, 78, 0, 12, 11, 1300, { how: 'roof', w: 6, tall: 17, stone: true });
    addBarn(f, 14, -108, 0, 13, 12, 1400, { how: 'roof', w: 6, tall: 26, stone: true });
    addBarn(f, -10, -188, 0, 13, 12, 1400, { how: 'roof', w: 6, tall: 32, stone: true });
    for (const [x, z, hz] of [
      [-12, 54, 10],
      [14, -133, 9],
      [-10, -213, 9],
    ]) {
      f.rocks.push({ x, z, r: 40, box: { hx: 13, hz }, w: 4, stone: true, hollow: null, way: [
        { x, z: z + hz + 9 },
        { x, z: z + hz },
        { x, z },
        { x, z: z - hz },
        { x, z: z - hz - 8 },
      ] });
      stone(-77, z, x - 12, z);
      stone(x + 12, z, 77, z);
    }
    // the kitchen, and the wall with the bridge in it
    f.rocks.push({ x: -57, z: -24, r: 45, box: { hx: 20, hz: 38 }, w: 0, stone: true, bare: 1, hollow: null, way: [] });
    f.rocks.push({ x: 60, z: 4, r: 12, box: null, w: 0, way: [], hollow: { x: 60, z: 4, r: 8 } });
    stone(-37, -32, 6, -32);
    stone(26, -32, 77, -32);
    // the wolves' own store: only for whoever brings more than it takes
    addBarn(f, 58, -56, PI, 12, 11, 1600);
    addBarn(f, 56, 198, 2.7, 12, 10, 1250);
    return named(f);
  },
  flocks: (f) => [
    { where: 'under the castle wall', x: -50, z: 226, n: 24, k: 1.4 },
    { where: 'under the castle wall', x: 50, z: 232, n: 22, k: 1.4 },
    { where: 'under the castle wall', x: -52, z: 184, n: 24, k: 1.4 },
    { where: 'in the hay barn', x: f.barns[4].x, z: f.barns[4].z, n: 40, shut: true, door: 5, k: 1.25 },
    { where: 'in the outer yard', x: 52, z: 136, n: 18, k: 1.4 },
    { where: 'with the guard', x: -46, z: 132, n: 34, shut: true, pack: 0, k: 1.25 },
    { where: 'by the kitchen garden', x: 46, z: 30, n: 22, k: 1.4 },
    { where: 'in the rose bed', x: 60, z: 4, n: 26, later: true, hid: true, k: 1.2 },
    { where: 'in the wolves\u2019 larder', x: f.barns[3].x, z: f.barns[3].z, n: 44, shut: true, later: true, door: 4, k: 1.25 },
    // (whoever gets here with too few finds the rest)
    { where: 'in the last yard', x: -50, z: -244, n: 40, k: 1.2 },
    { where: 'in the last yard', x: 50, z: -244, n: 40, k: 1.2 },
  ],
  packs: () => [
    { x: -46, z: 132, n: 4, need: 1320 },
    { x: 36, z: -244, n: 5, need: 1320 },
    // the cook, and the one with the key
    { x: -48, z: -8, n: 1, need: 1320, nap: 'crew' },
    { x: 9.5, z: -262, n: 1, need: 1320, nap: 'crew' },
  ],
  larder: { door: 4, plus: 90, what: 'the wolves\u2019 larder', wool: 8 },
  castle: CASTLE9,
  bells: () => [
    { x: 40, z: 118 },
    { x: 44, z: -58 },
  ],
  signs: () => [
    { x: 26, z: 174, pic: 0 },
    { x: 10, z: 124, pic: 2 },
    { x: 8, z: 88, pic: 4 },
    { x: 2, z: 70, pic: 1 },
    { x: 26, z: -64, pic: 2 },
    { x: 34, z: -146, pic: 2 },
  ],
  heaps: [
    [-30, 236],
    [30, 186],
    [-20, 146],
    [64, 118],
    [28, 32],
    [54, -44],
    [-24, -252],
  ],
  props: 30,
  hurrah: 'Like a house of cards!',
  shut: 'It opens to a voice',
  goals: (f) => [
    door(f, 0),
    door(f, 1),
    { x: -12, z: 42, need: 0, how: 'crack', done: (g) => g.p.z < 44 },
    { x: -38, z: 30, need: 0, how: 'over', done: (g) => g.castle!.stage > 0 },
    inside(1),
    inside(2),
    inside(3),
    { x: 16, z: -44, need: 0, how: 'over', done: (g) => g.castle!.stage > 3 },
    { x: CASTLE9.plate.x, z: CASTLE9.plate.z, need: 0, his: 0, done: (g) => g.castle!.stage > 4 },
    door(f, 2),
    { x: 14, z: -146, need: 0, how: 'crack', done: (g) => g.p.z < -141 },
    door(f, 3),
    { x: -10, z: -226, need: 0, how: 'crack', done: (g) => g.p.z < -221 },
    gate(f),
  ],
  talk: [
    [0, 'That is a lot of wall.'],
    [1, 'We are a lot of sheep.'],
  ],
  cue: {
    clang: [0, 'It did not even wobble.'],
    break0: [1, 'One wall. How many has it got?'],
    inrow2: [0, 'A drain! In we go!'],
    enlist: [1, 'I take the kitchen. Do as I need!'],
    inside2: [1, 'Shh. The cook.'],
    inside3: [1, 'He is still stirring!'],
    down: [1, 'I sit on it. Run! Do not let go!'],
    boing: [0, 'A net! Who does that?'],
    inside4: [1, 'And how do I get out?'],
    plate: [0, 'I am standing on something.'],
    merge: [1, 'He said it needs salt.'],
    breath1: [1, 'Again! Again!'],
    breath2: [0, 'All in one breath!'],
    cards: [1, 'I only leaned on it.'],
  },
  clover: [
    { x: 40, z: 212, r: 7, n: 14 },
    { x: -28, z: 200, r: 7, n: 14 },
    { x: 24, z: 136, r: 7, n: 14 },
    { x: 34, z: 10, r: 7, n: 14 },
    { x: -16, z: -58, r: 6, n: 14 },
    { x: -38, z: -240, r: 6, n: 14 },
  ],
  road: [
    [[0, 310], [0, 250], [-10, 216], [8, 190], [8, 162], [0, 140], [-12, 120]],
    [[-12, 38], [0, 16], [16, -6]],
    [[16, -36], [18, -56], [14, -72]],
    [[-10, -228], [-4, -246], [0, -266], [0, -330]],
  ],
  toys: [{ x: 32, z: 240, kind: 'washing', yaw: 0.2 }, { x: 40, z: 32, kind: 'pan' }],
  homes: [{ x: -98, z: 236, yaw: 0.6 }],
};
// ---- 10: no wall, no gate, nobody to be seen ----
const PASTURE: PlaceDef = {
  id: 10,
  name: 'The high pasture',
  kinds: 3,
  voice: false,
  from: 1400,
  start: { x: 0, z: 98 },
  field: () => {
    // (there is a way out, but not here)
    const f = empty(120, 132, { x: 0, z: -900, ux: 0, uz: -1, need: 0 });
    return named(f);
  },
  flocks: () => [
    { where: 'in the heather', x: -78, z: 92, n: 30, k: 1.4 },
    { where: 'in the heather', x: 80, z: 84, n: 28, k: 1.4 },
    { where: 'in the heather', x: 96, z: 6, n: 24, k: 1.4 },
    { where: 'in the mist behind the hill', x: -92, z: -98, n: 36, later: true, hid: true, k: 1.3 },
  ],
  packs: () => [],
  high: { foe: { x: 0, z: -20 }, back: { x: 0, z: 88 }, heap: { x: 0, z: -78 }, rest: { x: 0, z: 46 } },
  bells: () => [],
  signs: () => [],
  heaps: [[-60, 110]],
  props: 0,
  goals: () => [
    {
      x: 0,
      z: -20,
      need: 0,
      // (behind the title there is nothing but the hills)
      done: (g) => !g.high || g.high.stage >= APART,
      // what hurts it, as long as it sits fast
      now: (g) => {
        const s = sore(g.high!);
        return s ? { x: s.x, z: s.z, need: 0, his: s.need } : { x: g.high!.foe.P.x, z: g.high!.foe.P.z, need: 0 };
      },
    },
  ],
  talk: [
    [0, 'Nobody here. Only hills.'],
    [1, 'That one is breathing.'],
  ],
  cue: {
    eye: [1, 'Dora. That hill has an eye.'],
    howl: [0, 'Everybody stay behind me!'],
    bonk: [1, 'It hits what stands up!'],
    mock0: [0, 'It can do that too. Only larger!'],
    mock1: [1, 'And that!'],
    mock2: [0, 'And that. Of course.'],
    fast0: [0, 'It has hit nothing! It is stuck!'],
    torn0: [0, 'It has a hole. Something moved in there.'],
    becomes1: [1, 'It is slow at this. Much slower than we are.'],
    fast1: [1, 'It holds itself up by the tail!'],
    torn1: [1, 'Something small. Very many of it.'],
    becomes2: [0, 'And now it has wings.'],
    fast2: [1, 'From above, Dora! As a bull!'],
    staggers: [1, 'Those feathers had ears.'],
    duck: [1, 'Too loud. Sorry. Sorry.'],
    cloud9: [1, 'He is still holding the door.'],
    cloud7: [0, 'It waves! Wave back!'],
    cloud6: [1, 'They have all come out.'],
    cloud4: [0, 'Shh. They are asleep.'],
    cloud2: [1, 'We paid. I think.'],
  },
  clover: [
    { x: -50, z: 104, r: 7, n: 14 },
    { x: 54, z: 100, r: 7, n: 14 },
  ],
  road: [[[0, 150], [0, 110], [-6, 84], [2, 60]]],
};
export const PLACES: PlaceDef[] = [MEADOW, STALL, TOLL, GORGE, CAMP, MILL, SIEGE, LAKE, SNOW, CASTLE, PASTURE];
/** so many should walk out of each place at the least; the way out asks for them. What holds 60 pictures a second was measured first:
 *  2,500 sheep, running and as a beast, on both renderers */
export const ROW = [0, 215, 400, 570, 720, 850, 1000, 1150, 1300, 1500, 1500];
/** all ten, for the list */
export const TEN = ['The stall', 'The toll gate', 'The gorge of ledges', 'The sleeping camp', 'The mill in the wind', 'The siege of the village', 'The lake', 'The avalanche slope', 'The castle', 'The high pasture'];
