// Haw Par Afterhours: the shared shapes. A room is one fixed screen of 30 by 20 tiles (48 px each, 1440 by 960);
// the screen flips between rooms, it never scrolls. Rooms are drawn as text, one character a tile:
//   .  open air            #  solid painted cement     =  one-way ledge (jump up through it, stand on it)
//   H  ladder              ^  rusty rebar spikes       ~  deep water (both send you back to the last ledge)
//   L  a ledge that is only there in Dora's lantern light (once she has the lantern)
//   c  a crack: open air drawn as a crack in the cement (only a slithering hero fits a one-tile-high gap)
//   p  a tiger's paw print painted on a ledge (the place to pounce from)   v  a staff socket (the place to vault from)
//   1-9  an exit; the room's `exits` says which room and which exit of that room it leads to
// Things that are not tiles (statues, gates, shrines, doors into the mural) are listed in `ents`, at tile x (column)
// and y (the row they stand in: the floor is the row below).
export const T = 48, COLS = 30, ROWS = 20, W = COLS * T, H = ROWS * T;

export type Ability = 'lantern' | 'pounce' | 'staff' | 'slither' | 'crane';
export const ABILITIES: Ability[] = ['lantern', 'pounce', 'staff', 'slither', 'crane'];
export type Area = 'park' | 'c12' | 'c34' | 'mural' | 'c56' | 'c78' | 'c910';
export type StatueKind = 'guard' | 'ox' | 'horse' | 'mtiger' | 'mguard';
export type Hid = 'dora' | 'enzo';
/** what opens a gate: a statue frozen on a floor mark, a flag (a judge's pass), or an ability */
export type Need = { mark: string } | { flag: string } | { abil: Ability };

export type Ent =
  | { t: 'shrine'; id: string; x: number; y: number }
  | { t: 'statue'; id: string; x: number; y: number; kind: StatueKind; l: number; r: number; sleep?: boolean; frozen?: boolean; face?: 1 | -1; /** walking speed, as a share of the kind's own */ sp?: number }
  | { t: 'mark'; id: string; x: number; y: number; w: number }
  | { t: 'gate'; id: string; x: number; y: number; h: number; need: Need; msg: string; /** where the way on is once it opens, if not through the gate itself: the top of a ladder down (tile x, the floor row) */ way?: { x: number; y: number } }
  | { t: 'door'; id: string; x: number; y: number; to: [string, string]; inside?: boolean }
  | { t: 'abil'; id: string; x: number; y: number; a: Ability }
  | { t: 'keep'; id: string; x: number; y: number; n: number }
  | { t: 'soul'; id: string; x: number; y: number; v: number; line: string }
  | { t: 'hint'; x: number; y: number; w: number; h: number; text: string; need?: Ability; lack?: Ability; flag?: string; noflag?: string; /** a ladder hint: shown only where that key would take the ladder */ grab?: 'u' | 'd'; /** whose action it is */ by?: Hid };

export type Who = 'dora' | 'enzo' | 'judge' | 'ahma' | 'mengpo' | 'soul' | 'statue';
export interface Line { who: Who; name?: string; text: string }

export type Attack = 'seal' | 'drop' | 'roll' | 'sweep' | 'summon';
export interface Perch { x: number; y: number; strike: [number, number, number, number] }
export interface BossCfg {
  id: string; name: string; judge: string; hp: number;
  /** where the judge sits (tile x, y of the desk's foot, facing left) and the box Dora must stand in to knock him: [x, y, w, h] in tiles */
  perches: Perch[];
  /** what he throws, in turn; seconds between throws per phase (hp left 3, 2, 1) */
  attacks: Attack[]; every: [number, number, number];
  /** the floor row his rolling beads and sweeping strokes run along */
  floor: number;
  summon?: { kind: StatueKind; x: number; y: number; max: number; l: number; r: number };
  /** after each hit: 'wake' wakes every frozen statue (the steps must be made again), 'move' sends him to his next perch */
  onHit: 'wake' | 'move' | 'none';
  intro: Line[]; outro: Line[];
  /** how the fight is won, shown as the fight starts; and the goal line while it lasts */
  how?: string; goal?: string;
  /** the flag his pass sets */
  flag: string;
}

export interface Room {
  id: string; name: string; area: Area;
  /** the room's square on the map (column, row); the mural has its own map */
  map: [number, number];
  bg: string; dark?: boolean; mural?: boolean;
  /** the backdrop mirrored and washed with a colour, so a room that shares a painting with another does not look like it */
  flip?: boolean; tint?: string;
  grid: string[];
  exits: Record<string, [string, string]>;
  ents: Ent[];
  /** said the first time you come in */
  intro?: Line[];
  /** the room's rule in a few words, shown each time it is entered until its marks are done */
  rule?: string;
  boss?: BossCfg;
  /** once this flag is set (a judge beaten), these ladders [column, top row, bottom row] stand for good: the way on never
   * depends on statues that only he summoned */
  after?: { flag: string; ladders: [number, number, number][] };
}
