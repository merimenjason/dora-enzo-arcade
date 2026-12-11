// Haw Par Afterhours: the rooms. Thirty-six fixed screens in seven areas, each area adding one thing:
//   the park (Dora's knock) → Courts 1–2 (Enzo's paint: frozen statues are steps; judge 1)
//   → Courts 3–4 (the lantern: ledges that are only there in its light; judge 2)
//   → the mural (the crane's second jump, inside the painting only) → Courts 5–6 (the tiger's pounce; judge 3)
//   → Courts 7–8 (the Monkey King's staff vault; judge 4, after which the crane's jump works everywhere)
//   → Courts 9–10 (the White Snake's slither; the King of the Tenth Court, then Meng Po's tea stall).
// Grids are built from rectangles (see `room`) so a ledge is where its numbers say. Movement limits the layouts
// respect (lib/haw-par-phys.ts): a jump climbs 3 rows and crosses 3 open columns; standing on a frozen statue
// climbs 4; the pounce crosses 5 at the same height; the vault and the crane's double jump climb 5.
import { COLS, ROWS, type Ability, type BossCfg, type Ent, type Line, type Room } from './haw-par-types.js';

export const START_ROOM = 'p1';

type B = {
  fill(x: number, y: number, w: number, h: number, c?: string): B;
  floor(y: number, x0?: number, x1?: number): B;
  exit(side: 'L' | 'R' | 'U' | 'D', a: number, b: number, k: string): B;
  ladder(x: number, y0: number, y1: number): B;
  set(x: number, y: number, c: string): B;
};
/** a 30 by 20 grid: walls all round, then whatever `f` cuts and fills */
function grid(f: (b: B) => void): string[] {
  const g: string[][] = Array.from({ length: ROWS }, (_, r) => Array.from({ length: COLS }, (_, c) => (r === 0 || r === ROWS - 1 || c === 0 || c === COLS - 1 ? '#' : '.')));
  const b: B = {
    fill(x, y, w, h, c = '#') { for (let r = y; r < y + h; r++) for (let cc = x; cc < x + w; cc++) if (r >= 0 && r < ROWS && cc >= 0 && cc < COLS) g[r][cc] = c; return b; },
    floor(y, x0 = 0, x1 = COLS - 1) { return b.fill(x0, y, x1 - x0 + 1, ROWS - y); },
    exit(side, a, z, k) {
      for (let i = a; i <= z; i++) { if (side === 'L') g[i][0] = k; if (side === 'R') g[i][COLS - 1] = k; if (side === 'U') g[0][i] = k; if (side === 'D') g[ROWS - 1][i] = k; }
      return b;
    },
    ladder(x, y0, y1) { for (let r = y0; r <= y1; r++) g[r][x] = 'H'; return b; },
    set(x, y, c) { g[y][x] = c; return b; },
  };
  f(b);
  return g.map((r) => r.join(''));
}

const L = (who: Line['who'], text: string, name?: string): Line => ({ who, text, ...(name ? { name } : {}) });
const hint = (x: number, y: number, w: number, h: number, text: string, more: Partial<Extract<Ent, { t: 'hint' }>> = {}): Ent => ({ t: 'hint', x, y, w, h, text, ...more });

export const KEEPSAKES = [
  { name: 'Ah Ma\'s jade bangle', text: 'She never takes it off. It must have slipped off on the way.' },
  { name: 'Her tingkat', text: 'The three-tier tiffin carrier she packs our lunch in.' },
  { name: 'Her lilac shawl', text: 'The one she knitted the year we were born.' },
  { name: 'Her kueh mould', text: 'The wooden one with the peach on it. Ang ku kueh every Chinese New Year.' },
  { name: 'Her reading glasses', text: 'Her spare pair. She always loses the first pair on her head.' },
  { name: 'Her paper fan', text: 'She fans us with it on hot afternoons at the void deck.' },
  { name: 'Her little radio', text: 'Still tuned to the Hokkien story hour.' },
  { name: 'Her kopi cup', text: 'Kopi-o, kosong. She drinks it every morning at six.' },
  { name: 'Her blue slippers', text: 'She shuffles to the market in these.' },
  { name: 'A red packet', text: 'Her very first one for us, kept all these years.' },
];

const SOUL_LINES = [
  'Such a long queue. Ah, a lady in a lilac blouse went by just now.',
  'No rush, no rush. Everyone gets to the bottom in the end.',
  'Your Ah Ma? Little round glasses? She was humming a song.',
  'The judges are stern, but they are fair. Show them you mean it.',
  'Don\'t drink the tea if you want to remember. That\'s all I know.',
];

const bossLines = (judge: string, intro: string, outro: string): Pick<BossCfg, 'intro' | 'outro'> => ({
  intro: [L('judge', intro, judge), L('dora', 'We\'re only here for our Ah Ma. Enzo, help me climb up to his bench!')],
  outro: [L('judge', outro, judge), L('enzo', 'He stamped us a pass. The door behind him is open.')],
});

const B1_HOW = 'Bait an Ox-Head past the gold mark, knock him onto it, paint him, jump up from him and knock the judge (Dora, X). Step out of the red ring!';

const R: Room[] = [
  /* ================= THE PARK: Dora's knock ================= */
  {
    id: 'p1', name: 'The Ticket Gate', area: 'park', map: [0, 0], bg: 'park1',
    grid: grid((b) => b.floor(17).exit('R', 14, 16, '1').fill(8, 16, 3, 1).fill(11, 15, 3, 2).fill(16, 13, 4, 1, '=')),
    exits: { 1: ['p2', '1'] },
    ents: [
      { t: 'shrine', id: 's0', x: 2, y: 16 },
      { t: 'statue', id: 'g1', x: 23, y: 16, kind: 'guard', l: 15, r: 25, sleep: true },
      hint(1, 12, 7, 5, '← → (or A, D) run · Space jumps'),
      hint(17, 8, 12, 9, 'Dora: X knocks a statue\'s paint loose', { noflag: 'tip:knocked' }),
    ],
  },
  {
    id: 'p2', name: 'The Tiger Diorama', area: 'park', map: [1, 0], bg: 'park2',
    grid: grid((b) => b.floor(17, 0, 11).floor(17, 14, 29).fill(12, 19, 2, 1, '.').fill(22, 12, 8, 8).fill(17, 14, 5, 1, '=').exit('L', 14, 16, '1').exit('R', 9, 11, '2')),
    exits: { 1: ['p1', '1'], 2: ['p3', '1'] },
    ents: [
      { t: 'statue', id: 'g1', x: 18, y: 16, kind: 'guard', l: 17, r: 21 },
      { t: 'statue', id: 'g2', x: 24, y: 11, kind: 'guard', l: 22, r: 25, sleep: true },
      hint(8, 12, 4, 5, 'A gap: jump it. Falling in costs a heart.'),
    ],
  },
  {
    id: 'p3', name: 'The Laughing Pavilion', area: 'park', map: [2, 0], bg: 'park1', flip: true, tint: 'rgba(150,70,20,0.28)',
    grid: grid((b) => b.fill(0, 11, 8, 9).floor(17, 8, 23).fill(9, 16, 15, 1, '^').fill(10, 12, 4, 1).fill(15, 13, 4, 1).fill(20, 12, 3, 1).fill(24, 12, 6, 8).fill(2, 6, 4, 1, '=').exit('L', 8, 10, '1').exit('R', 9, 11, '2')),
    exits: { 1: ['p2', '2'], 2: ['p4', '1'] },
    ents: [
      { t: 'statue', id: 'g1', x: 25, y: 11, kind: 'guard', l: 24, r: 25 },
      { t: 'keep', id: 'k0', x: 3, y: 5, n: 0 },
      hint(0, 6, 9, 6, 'Ah Ma\'s jade bangle, up on that high ledge! Too high for now: come back later, once you have new friends.', { noflag: 'b4' }),
    ],
  },
  {
    id: 'p4', name: 'The Mural Wall', area: 'park', map: [3, 0], bg: 'park3',
    grid: grid((b) => b.floor(17).fill(0, 12, 5, 8).fill(5, 13, 1, 4).fill(6, 14, 1, 3).fill(7, 15, 1, 2).fill(8, 16, 1, 1).exit('L', 9, 11, '1').exit('R', 14, 16, '2')),
    exits: { 1: ['p3', '2'], 2: ['p5', '1'] },
    ents: [
      { t: 'shrine', id: 's1', x: 11, y: 16 },
      { t: 'door', id: 'dp4', x: 17, y: 16, to: ['m2', 'dm2'], inside: true },
      { t: 'statue', id: 'g1', x: 23, y: 16, kind: 'guard', l: 20, r: 25, sleep: true },
    ],
    intro: [L('enzo', 'The big mural wall. Look, the painted crane moved! I think I could read my way into that painting one day.'), L('dora', 'Ah Ma first. The gate to the Courts is just ahead.')],
  },
  {
    id: 'p5', name: 'Gate of the Ten Courts', area: 'park', map: [4, 0], bg: 'park2', flip: true, tint: 'rgba(120,10,20,0.16)',
    grid: grid((b) => b.floor(17).fill(24, 17, 1, 3, '.').ladder(24, 17, 18).exit('D', 24, 24, '2').exit('L', 14, 16, '1')),
    exits: { 1: ['p4', '2'], 2: ['c1a', '1'] },
    ents: [
      { t: 'statue', id: 'g1', x: 11, y: 16, kind: 'guard', l: 6, r: 14 },
      { t: 'statue', id: 'g2', x: 19, y: 16, kind: 'guard', l: 16, r: 22 },
      hint(21, 13, 7, 4, '↓ here climbs down the ladder into the Courts', { grab: 'd' }),
    ],
    intro: [L('dora', 'A ladder going down, into the Ten Courts! Ah Ma went this way, I\'m sure of it.')],
  },

  /* ================= COURTS 1–2: Enzo's paint ================= */
  {
    id: 'c1a', name: 'The First Court', area: 'c12', map: [4, 1], bg: 'c12',
    grid: grid((b) => b.floor(17).ladder(3, 0, 16).exit('U', 3, 3, '1').fill(26, 13, 4, 7).exit('R', 10, 12, '2')),
    exits: { 1: ['p5', '2'], 2: ['c1b', '1'] },
    ents: [
      { t: 'shrine', id: 's2', x: 6, y: 16 },
      { t: 'statue', id: 'g1', x: 19, y: 16, kind: 'guard', l: 15, r: 25, sp: 0.7 },
      { t: 'mark', id: 'c1a', x: 22, y: 16, w: 3 },
      hint(13, 13, 13, 4, 'Knock it (X), then X again near the gold mark: it slides on, and the mark holds it. Then Tab, X to paint it.', { noflag: 'tip:froze' }),
    ],
    intro: [
      L('enzo', 'Knocked statues wake up again. But a stunned one I can paint still, right where it stands.'),
      L('enzo', 'Dora knocks it (X), then Tab to swap to me, and X to paint. It freezes into a step.'),
      L('dora', 'That ledge is too high to jump. If I knock the statue onto that gold floor mark (a dizzy one slides when I knock it again), you paint it there and it makes a step!'),
    ],
    rule: 'Knock the statue dizzy, then knock it again near the gold mark: it slides on and the mark holds it. Then Tab, X to paint.',
  },
  {
    id: 'c1b', name: 'The Hall of the Mirror', area: 'c12', map: [5, 1], bg: 'c12b',
    grid: grid((b) => b.fill(0, 13, 6, 7).fill(1, 16, 5, 1, '.').set(5, 16, 'c').floor(17).ladder(6, 13, 16).exit('L', 10, 12, '1').exit('R', 14, 16, '2')),
    exits: { 1: ['c1a', '2'], 2: ['c2a', '1'] },
    ents: [
      { t: 'shrine', id: 's2', x: 9, y: 16 },
      { t: 'statue', id: 'o1', x: 18, y: 16, kind: 'ox', l: 12, r: 24 },
      { t: 'mark', id: 'c1b', x: 12, y: 16, w: 4 },
      { t: 'gate', id: 'gc1b', x: 26, y: 13, h: 4, need: { mark: 'c1b' }, msg: 'Locked. A red line runs to the floor mark: freeze a statue on it.' },
      { t: 'soul', id: 'q1', x: 2, y: 12, v: 0, line: SOUL_LINES[0] },
      { t: 'soul', id: 'q2', x: 4, y: 12, v: 1, line: SOUL_LINES[1] },
      { t: 'keep', id: 'k1', x: 2, y: 16, n: 1 },
      hint(9, 12, 10, 5, 'Let Ox-Head charge at you from over here: his run ends dizzy on the gold mark, and the mark holds him. Then Tab, X to paint him.', { noflag: 'mark:c1b', by: 'dora' }),
    ],
    intro: [L('dora', 'Ox-Head! When he stamps, he charges in a straight line, and runs himself dizzy. That gate is wired to the gold floor mark.')],
    rule: 'Ox-Head stamps, then charges. Stand past the gold mark: his run ends on it, dizzy, and the mark holds him for Enzo\'s paint.',
  },
  {
    id: 'c2a', name: 'The Second Court', area: 'c12', map: [6, 1], bg: 'c12',
    grid: grid((b) => b.floor(17).fill(14, 13, 8, 2).fill(24, 10, 6, 10).exit('L', 14, 16, '1').exit('R', 7, 9, '2')),
    exits: { 1: ['c1b', '2'], 2: ['c2b', '1'] },
    ents: [
      { t: 'statue', id: 'o1', x: 9, y: 16, kind: 'ox', l: 4, r: 23 },
      { t: 'statue', id: 'g1', x: 18, y: 12, kind: 'guard', l: 16, r: 21, sleep: true },
      { t: 'mark', id: 'c2a1', x: 11, y: 16, w: 3 },
      { t: 'mark', id: 'c2a2', x: 19, y: 12, w: 3 },
      hint(4, 13, 10, 4, 'Ox-Head ends dizzy here: knock him (X) along to the gold mark. Painted there, he is a step up to the ledge.', { noflag: 'mark:c2a1' }),
      hint(14, 9, 8, 4, 'Now the ledge guard: knock him dizzy, knock him near the gold mark, then paint him. A step up to the right.', { flag: 'mark:c2a1', noflag: 'mark:c2a2' }),
    ],
    rule: 'Two gold marks, two steps. A dizzy statue knocked near a mark slides onto it and is held there. Paint each one (Tab, X).',
  },
  {
    id: 'c2b', name: 'The Queue Hall', area: 'c12', map: [7, 1], bg: 'c12b',
    grid: grid((b) => b.fill(0, 9, 9, 11).floor(17).ladder(9, 9, 16).fill(13, 13, 3, 1, '=').fill(14, 6, 3, 1, '=').exit('L', 6, 8, '1').exit('R', 14, 16, '2')),
    exits: { 1: ['c2a', '2'], 2: ['b1', '1'] },
    ents: [
      { t: 'shrine', id: 's3', x: 20, y: 16 },
      { t: 'soul', id: 'q1', x: 23, y: 16, v: 2, line: SOUL_LINES[2] },
      { t: 'soul', id: 'q2', x: 25, y: 16, v: 3, line: SOUL_LINES[3] },
      { t: 'soul', id: 'q3', x: 27, y: 16, v: 4, line: SOUL_LINES[4] },
      { t: 'keep', id: 'k2', x: 15, y: 5, n: 2 },
      hint(10, 12, 9, 5, 'Ah Ma\'s lilac shawl, way up there! Out of reach for now: come back later, once you have new friends.', { noflag: 'b4' }),
      hint(10, 14, 12, 3, 'A joss-stick shrine: touch it to save and fill your hearts.', { noflag: 'b1' }),
    ],
  },
  {
    id: 'b1', name: 'Court of the Second King', area: 'c12', map: [8, 1], bg: 'c12b',
    grid: grid((b) => b.floor(17).fill(22, 13, 8, 7).fill(19, 13, 3, 1).fill(28, 8, 2, 2).exit('L', 14, 16, '1').exit('R', 10, 12, '2')),
    exits: { 1: ['c2b', '2'], 2: ['c3a', '1'] },
    after: { flag: 'b1', ladders: [[18, 13, 16]] },
    ents: [
      { t: 'mark', id: 'b1', x: 16, y: 16, w: 3 },
      { t: 'gate', id: 'gb1', x: 29, y: 10, h: 3, need: { flag: 'b1' }, msg: 'The judge\'s door. Only his pass opens it.' },
      hint(1, 12, 21, 5, B1_HOW, { noflag: 'b1' }),
    ],
    boss: {
      id: 'b1', name: 'King of the Second Court', judge: 'judge1', hp: 3, flag: 'b1',
      perches: [{ x: 27, y: 12, strike: [24, 12, 3, 1] }],
      attacks: ['seal', 'summon', 'seal'], every: [3, 2.8, 2.6], floor: 17,
      summon: { kind: 'ox', x: 5, y: 16, max: 2, l: 4, r: 21 }, onHit: 'none',
      how: B1_HOW, goal: 'Beat the Judge of the Second Court. Get up to his bench: bait an Ox-Head onto the gold mark.',
      ...bossLines('King of the Second Court', 'Two small furry things, in MY court, after closing? Guards!', 'Enough, enough! You knock like your grandmother scolds. Go on, then. Here is your pass.'),
    },
  },

  /* ================= COURTS 3–4: the lantern ================= */
  {
    id: 'c3a', name: 'The Lantern Boy', area: 'c34', map: [9, 1], bg: 'c12',
    grid: grid((b) => b.fill(0, 13, 6, 7).floor(17).ladder(6, 13, 16).fill(26, 17, 1, 3, '.').ladder(26, 17, 18).exit('D', 26, 26, '2').exit('L', 10, 12, '1')),
    exits: { 1: ['b1', '2'], 2: ['c3b', '1'] },
    ents: [
      { t: 'abil', id: 'lantern', x: 13, y: 16, a: 'lantern' },
      { t: 'shrine', id: 'sL', x: 19, y: 16 },
      { t: 'gate', id: 'gc3a', x: 24, y: 13, h: 4, need: { abil: 'lantern' }, msg: 'Pitch black down there. Wake the Lantern Boy statue first (Dora, X).', way: { x: 26, y: 17 } },
      hint(12, 14, 3, 3, 'X to knock the Lantern Boy awake', { lack: 'lantern', by: 'dora' }),
      hint(21, 13, 6, 4, 'The red door is gone: the way on is down the ladder (↓).', { need: 'lantern' }),
    ],
    intro: [L('dora', 'It\'s pitch black further down. That little statue is holding a lantern...')],
  },
  {
    id: 'c3b', name: 'The Dark Gap', area: 'c34', map: [9, 2], bg: 'c34', dark: true,
    grid: grid((b) => b.fill(22, 13, 8, 7).ladder(26, 0, 12).exit('U', 26, 26, '1').fill(0, 13, 5, 7).fill(16, 13, 4, 1, 'L').fill(12, 12, 2, 1, 'L').fill(7, 13, 2, 1, 'L').fill(12, 9, 2, 1, 'L').fill(1, 19, 28, 1, '.').exit('L', 10, 12, '2')),
    exits: { 1: ['c3a', '2'], 2: ['c3c', '1'] },
    rule: 'Dark down here: the ledges are only there in Dora\'s lantern light. Stand still and hold ↑ to raise it.',
    ents: [
      { t: 'keep', id: 'k3', x: 12, y: 8, n: 3 },
      hint(19, 9, 5, 4, 'The ledges are only there in Dora\'s lantern light. Hold ↑ (standing still) to raise it.'),
    ],
  },
  {
    id: 'c3c', name: 'The Black Stair', area: 'c34', map: [8, 2], bg: 'c34', dark: true,
    grid: grid((b) => b.fill(25, 13, 5, 7).floor(17).ladder(24, 13, 16).exit('R', 10, 12, '1').exit('L', 14, 16, '2')),
    exits: { 1: ['c3b', '2'], 2: ['c4a', '1'] },
    ents: [
      { t: 'shrine', id: 's4', x: 20, y: 16 },
      { t: 'statue', id: 'o1', x: 15, y: 16, kind: 'ox', l: 4, r: 22 },
      { t: 'mark', id: 'c3c', x: 8, y: 16, w: 3 },
      { t: 'gate', id: 'gc3c', x: 3, y: 13, h: 4, need: { mark: 'c3c' }, msg: 'Locked. Its red line runs to the gold plate on the floor: paint Ox-Head on the plate to open it.' },
      hint(17, 12, 7, 5, 'Too dark to see the mark? Hold ↑ (standing still) to raise the lantern.', { noflag: 'mark:c3c' }),
      hint(4, 12, 9, 5, 'The gold mark is a floor plate, not a way up: paint Ox-Head on it and the door opens.', { noflag: 'mark:c3c' }),
    ],
  },
  {
    id: 'c4a', name: 'The Fourth Court', area: 'c34', map: [7, 2], bg: 'c34b', dark: true,
    grid: grid((b) => b.floor(17).fill(5, 16, 14, 1, '^').fill(0, 9, 5, 11).fill(16, 15, 4, 1, 'L').fill(11, 13, 4, 1, 'L').fill(6, 11, 4, 1, 'L').exit('R', 14, 16, '1').exit('L', 6, 8, '2')),
    exits: { 1: ['c3c', '2'], 2: ['b2', '1'] },
    ents: [
      hint(19, 13, 5, 4, 'Rebar below. Light the way across: hold ↑ to raise the lantern.'),
    ],
  },
  {
    id: 'b2', name: 'Court of the Fourth King', area: 'c34', map: [6, 2], bg: 'c34b', dark: true,
    grid: grid((b) => b.fill(26, 9, 4, 11).floor(17).fill(0, 9, 5, 11).fill(18, 15, 3, 1, 'L').fill(13, 13, 3, 1, 'L').fill(7, 11, 3, 1, 'L').ladder(25, 9, 16).exit('R', 6, 8, '1').exit('L', 6, 8, '2')),
    exits: { 1: ['c4a', '2'], 2: ['c4b', '1'] },
    ents: [
      { t: 'gate', id: 'gb2', x: 0, y: 6, h: 3, need: { flag: 'b2' }, msg: 'The judge\'s door. Only his pass opens it.' },
      hint(5, 12, 10, 5, 'Climb the lantern ledges to his bench and knock him (Dora, X).', { noflag: 'b2' }),
    ],
    boss: {
      id: 'b2', name: 'King of the Fourth Court', judge: 'judge2', hp: 3, flag: 'b2',
      perches: [{ x: 1, y: 8, strike: [2, 8, 3, 1] }],
      attacks: ['drop', 'seal', 'drop'], every: [2.4, 1.9, 1.5], floor: 17, onHit: 'none',
      ...bossLines('King of the Fourth Court', 'Who brings a light into my dark court? Put it out!', 'Hmph. A lantern held up for family. I cannot fault that. Pass.'),
    },
  },
  {
    id: 'c4b', name: 'The Mural Seam', area: 'c34', map: [5, 2], bg: 'c12b',
    grid: grid((b) => b.fill(24, 7, 6, 13).floor(17).ladder(23, 7, 16).exit('R', 4, 6, '1')),
    exits: { 1: ['b2', '2'] },
    ents: [
      { t: 'shrine', id: 's5', x: 16, y: 16 },
      { t: 'door', id: 'dc4b', x: 9, y: 16, to: ['m1', 'dm1'] },
    ],
    intro: [
      L('enzo', 'A dead end... no, wait. This wall is painted like the big mural upstairs. I can read it.'),
      L('enzo', 'If I step in, we go into the painting. Swap to me (Tab), stand at the panel and press ↑.'),
    ],
  },

  /* ================= THE MURAL: the crane ================= */
  {
    id: 'm1', name: 'Mural: The Cloud Gate', area: 'mural', mural: true, map: [0, 0], bg: 'mural1',
    grid: grid((b) => b.floor(17).fill(9, 14, 4, 1, '=').fill(15, 11, 4, 1, '=').fill(22, 11, 8, 9).exit('R', 8, 10, '1')),
    exits: { 1: ['m2', '1'] },
    ents: [
      { t: 'door', id: 'dm1', x: 3, y: 16, to: ['c4b', 'dc4b'] },
      { t: 'statue', id: 'm1', x: 13, y: 16, kind: 'mguard', l: 6, r: 21 },
      { t: 'statue', id: 'm2', x: 24, y: 10, kind: 'mguard', l: 22, r: 25, sleep: true },
    ],
    intro: [L('dora', 'We\'re IN the painting! Enzo, you\'re all flat and brushy!'), L('enzo', 'So are you. Painted soldiers knock and paint the same way. Let\'s find a way through.')],
  },
  {
    id: 'm2', name: 'Mural: The Crane Pavilion', area: 'mural', mural: true, map: [1, 0], bg: 'mural1',
    grid: grid((b) => b.fill(0, 11, 5, 9).floor(17).fill(6, 14, 3, 1, '=').fill(19, 13, 3, 1, '=').fill(23, 9, 3, 1, '=').fill(27, 6, 3, 14).exit('L', 8, 10, '1').exit('R', 3, 5, '2')),
    exits: { 1: ['m1', '1'], 2: ['m3', '1'] },
    ents: [
      { t: 'shrine', id: 's6', x: 8, y: 16 },
      { t: 'abil', id: 'crane', x: 14, y: 16, a: 'crane' },
      { t: 'door', id: 'dm2', x: 24, y: 16, to: ['p4', 'dp4'] },
      hint(11, 13, 7, 4, 'Dora: X to wake the painted crane', { lack: 'crane' }),
      hint(17, 13, 6, 4, 'Space, then Space again in the air: the crane\'s second jump', { need: 'crane' }),
    ],
  },
  {
    id: 'm3', name: 'Mural: Tiger Ridge', area: 'mural', mural: true, map: [2, 0], bg: 'mural2',
    grid: grid((b) => b.fill(0, 6, 4, 14).floor(17).fill(7, 8, 3, 1, '=').fill(13, 6, 3, 1, '=').fill(19, 9, 3, 1, '=').fill(25, 10, 5, 10).fill(10, 13, 2, 1, '=').fill(16, 12, 2, 1, '=').exit('L', 3, 5, '1').exit('R', 7, 9, '2')),
    exits: { 1: ['m2', '2'], 2: ['m4', '1'] },
    ents: [
      { t: 'statue', id: 't1', x: 8, y: 16, kind: 'mtiger', l: 4, r: 15 },
      { t: 'statue', id: 't2', x: 20, y: 16, kind: 'mtiger', l: 16, r: 24 },
      { t: 'keep', id: 'k4', x: 15, y: 16, n: 4 },
    ],
  },
  {
    id: 'm4', name: 'Mural: The Waterfall', area: 'mural', mural: true, map: [3, 0], bg: 'mural2',
    grid: grid((b) => b.fill(0, 10, 4, 10).floor(17).fill(8, 13, 3, 1, '=').fill(13, 9, 3, 1, '=').fill(18, 6, 3, 1, '=').fill(24, 5, 6, 15).exit('L', 7, 9, '1').exit('R', 2, 4, '2')),
    exits: { 1: ['m3', '2'], 2: ['m5', '1'] },
    ents: [
      { t: 'door', id: 'dm4', x: 20, y: 16, to: ['c5a', 'dc5a'] },
      { t: 'statue', id: 'm1', x: 12, y: 16, kind: 'mguard', l: 5, r: 22 },
      hint(16, 13, 7, 4, 'This door leads out to the Fifth Court (Enzo, ↑)'),
    ],
  },
  {
    id: 'm5', name: 'Mural: The Far Pines', area: 'mural', mural: true, map: [4, 0], bg: 'mural1',
    grid: grid((b) => b.fill(0, 5, 6, 15).floor(17).fill(9, 9, 3, 1, '=').fill(15, 12, 3, 1, '=').exit('L', 2, 4, '1')),
    exits: { 1: ['m4', '2'] },
    ents: [
      { t: 'shrine', id: 's7', x: 20, y: 16 },
      { t: 'door', id: 'dm5', x: 25, y: 16, to: ['c8b', 'dc8b'], inside: true },
      { t: 'keep', id: 'k5', x: 10, y: 8, n: 5 },
    ],
  },

  /* ================= COURTS 5–6: the tiger's pounce ================= */
  {
    id: 'c5a', name: 'The Fifth Court', area: 'c56', map: [5, 3], bg: 'c56',
    grid: grid((b) => b.fill(0, 14, 16, 6).fill(21, 14, 9, 6).fill(16, 19, 5, 1, '.').set(15, 13, 'p').set(21, 13, 'p').exit('R', 11, 13, '1')),
    exits: { 1: ['c5b', '1'] },
    ents: [
      { t: 'shrine', id: 's8', x: 2, y: 13 },
      { t: 'door', id: 'dc5a', x: 5, y: 13, to: ['m4', 'dm4'] },
      { t: 'abil', id: 'pounce', x: 10, y: 13, a: 'pounce' },
      hint(12, 10, 4, 4, 'Too far to jump. Maybe the tiger statue knows a way.', { lack: 'pounce' }),
      hint(13, 10, 3, 4, 'Paw print: ↓ + Space to pounce', { need: 'pounce' }),
    ],
    intro: [L('dora', 'Out of the mural and into the Fifth Court. Everything\'s painted fresher down here, and redder.'), L('enzo', 'That\'s a tiger statue. A big one. Knock gently, Dora.')],
  },
  {
    id: 'c5b', name: 'The Rebar Garden', area: 'c56', map: [6, 3], bg: 'c56',
    grid: grid((b) => b.fill(0, 14, 5, 6).floor(17, 5, 24).fill(5, 16, 20, 1, '^').fill(10, 14, 3, 6).fill(18, 14, 3, 6).fill(25, 14, 5, 6).set(4, 13, 'p').set(12, 13, 'p').set(20, 13, 'p').fill(14, 8, 3, 1, '=').exit('L', 11, 13, '1').exit('R', 11, 13, '2')),
    exits: { 1: ['c5a', '1'], 2: ['c6a', '1'] },
    ents: [
      { t: 'statue', id: 'h1', x: 19, y: 13, kind: 'horse', l: 18, r: 20, sleep: true },
      { t: 'keep', id: 'k6', x: 15, y: 7, n: 6 },
      hint(1, 10, 4, 4, '↓ + Space pounces across', { need: 'pounce' }),
    ],
  },
  {
    id: 'c6a', name: 'The Abacus Hall', area: 'c56', map: [7, 3], bg: 'c56b',
    grid: grid((b) => b.fill(0, 14, 6, 6).floor(17, 6, 11).floor(17, 17, 29).set(11, 16, 'p').set(17, 16, 'p').exit('L', 11, 13, '1').exit('R', 14, 16, '2')),
    exits: { 1: ['c5b', '2'], 2: ['b3', '1'] },
    ents: [
      { t: 'shrine', id: 's9', x: 8, y: 16 },
      { t: 'statue', id: 'o1', x: 24, y: 16, kind: 'ox', l: 17, r: 25 },
      { t: 'mark', id: 'c6a', x: 20, y: 16, w: 3 },
      { t: 'gate', id: 'gc6a', x: 27, y: 13, h: 4, need: { mark: 'c6a' }, msg: 'Locked. Its red line runs to the floor mark.' },
    ],
  },
  {
    id: 'b3', name: 'Court of the Sixth King', area: 'c56', map: [8, 3], bg: 'c56b',
    grid: grid((b) => b.floor(17).fill(0, 12, 8, 8).fill(22, 12, 8, 8).fill(13, 12, 4, 1).fill(9, 15, 2, 1, '=').fill(19, 15, 2, 1, '=').set(16, 11, 'p').set(13, 11, 'p').exit('L', 9, 11, '1').exit('R', 9, 11, '2')),
    exits: { 1: ['c6a', '2'], 2: ['c6b', '1'] },
    after: { flag: 'b3', ladders: [[8, 12, 16], [21, 12, 16]] },
    ents: [
      { t: 'gate', id: 'gb3', x: 29, y: 9, h: 3, need: { flag: 'b3' }, msg: 'The judge\'s door. Only his pass opens it.' },
      hint(12, 8, 6, 4, 'Pounce from the paw print to his bench and knock him!', { noflag: 'b3' }),
    ],
    boss: {
      id: 'b3', name: 'King of the Sixth Court', judge: 'judge3', hp: 3, flag: 'b3',
      perches: [{ x: 26, y: 11, strike: [22, 11, 3, 1] }, { x: 3, y: 11, strike: [5, 11, 3, 1] }],
      attacks: ['roll', 'seal', 'roll'], every: [2.2, 1.8, 1.4], floor: 17, onHit: 'move',
      ...bossLines('King of the Sixth Court', 'Every soul is counted on my abacus. You two are not on it. Out!', 'The beads say... you are owed. Very well. Your sum is correct. Pass.'),
    },
  },
  {
    id: 'c6b', name: 'The Long Ladder', area: 'c56', map: [9, 3], bg: 'c56',
    grid: grid((b) => b.fill(0, 12, 7, 8).ladder(7, 12, 16).floor(17).fill(22, 17, 1, 3, '.').ladder(22, 17, 18).exit('D', 22, 22, '2').exit('L', 9, 11, '1')),
    exits: { 1: ['b3', '2'], 2: ['c7a', '1'] },
    ents: [
      { t: 'shrine', id: 's10', x: 15, y: 16 },
      { t: 'statue', id: 'h1', x: 18, y: 16, kind: 'horse', l: 9, r: 27 },
    ],
  },

  /* ================= COURTS 7–8: the Monkey King's staff ================= */
  {
    id: 'c7a', name: 'The Seventh Court', area: 'c78', map: [9, 4], bg: 'c78',
    grid: grid((b) => b.floor(17).ladder(22, 0, 16).exit('U', 22, 22, '1').fill(0, 12, 6, 8).set(7, 16, 'v').exit('L', 9, 11, '2')),
    exits: { 1: ['c6b', '2'], 2: ['c7b', '1'] },
    ents: [
      { t: 'abil', id: 'staff', x: 14, y: 16, a: 'staff' },
      hint(6, 13, 4, 4, 'A wall five high. The Monkey King\'s staff could vault it.', { lack: 'staff' }),
      hint(6, 13, 3, 4, 'Staff socket: ↑ + Space to vault', { need: 'staff' }),
    ],
    intro: [L('dora', 'The Seventh Court. Everything goes UP from here. And look who\'s sitting there with a staff...')],
  },
  {
    id: 'c7b', name: 'The Pillar Court', area: 'c78', map: [8, 4], bg: 'c78',
    grid: grid((b) => b.fill(24, 11, 6, 9).floor(17).fill(19, 14, 4, 1, '=').fill(15, 12, 3, 8).fill(10, 7, 3, 13).fill(0, 7, 7, 13).ladder(8, 7, 16).set(16, 11, 'v').exit('R', 8, 10, '1').exit('L', 4, 6, '2')),
    exits: { 1: ['c7a', '2'], 2: ['c8a', '1'] },
    ents: [
      { t: 'statue', id: 'o1', x: 21, y: 16, kind: 'ox', l: 18, r: 23 },
      { t: 'statue', id: 'h1', x: 5, y: 6, kind: 'horse', l: 4, r: 6, sleep: true },
      { t: 'keep', id: 'k7', x: 11, y: 6, n: 7 },
      hint(14, 8, 5, 4, 'Staff socket: ↑ + Space vaults up', { need: 'staff' }),
    ],
  },
  {
    id: 'c8a', name: 'The Eighth Court', area: 'c78', map: [7, 4], bg: 'c78b',
    grid: grid((b) => b.fill(25, 7, 5, 13).ladder(24, 7, 16).floor(17).fill(10, 12, 7, 1).set(9, 16, 'v').exit('R', 4, 6, '1').exit('L', 14, 16, '2')),
    exits: { 1: ['c7b', '2'], 2: ['b4', '1'] },
    ents: [
      { t: 'shrine', id: 's11', x: 27, y: 6 },
      { t: 'statue', id: 'o1', x: 15, y: 11, kind: 'ox', l: 10, r: 16, sleep: true },
      { t: 'mark', id: 'c8a', x: 10, y: 11, w: 3 },
      { t: 'gate', id: 'gc8a', x: 3, y: 13, h: 4, need: { mark: 'c8a' }, msg: 'Locked. Its red line runs up to a mark on the high ledge.' },
      { t: 'keep', id: 'k8', x: 15, y: 16, n: 8 },
    ],
  },
  {
    id: 'b4', name: 'Court of the Eighth King', area: 'c78', map: [6, 4], bg: 'c78b',
    grid: grid((b) => b.floor(17).fill(8, 12, 3, 8).fill(12, 7, 6, 13).fill(19, 12, 3, 8).set(7, 16, 'v').set(22, 16, 'v').set(9, 11, 'v').set(20, 11, 'v').exit('R', 14, 16, '1').exit('L', 14, 16, '2')),
    exits: { 1: ['c8a', '2'], 2: ['c8b', '1'] },
    ents: [
      { t: 'gate', id: 'gb4', x: 1, y: 14, h: 3, need: { flag: 'b4' }, msg: 'The judge\'s door. Only his pass opens it.' },
      hint(2, 13, 5, 4, 'Vault up the pillars to his bench and knock him!', { noflag: 'b4' }),
    ],
    boss: {
      id: 'b4', name: 'King of the Eighth Court', judge: 'judge4', hp: 3, flag: 'b4',
      perches: [{ x: 16, y: 6, strike: [12, 6, 6, 1] }],
      attacks: ['sweep', 'seal', 'summon', 'sweep'], every: [2.4, 1.9, 1.5], floor: 17, onHit: 'none',
      summon: { kind: 'horse', x: 24, y: 16, max: 1, l: 22, r: 25 },
      ...bossLines('King of the Eighth Court', 'You climbed all the way up here? Then you can climb all the way down again!', 'Tall courts, small heroes, big hearts. Take my pass. And look: the crane flew out of the mural after you.'),
    },
  },
  {
    id: 'c8b', name: 'The Crane\'s Return', area: 'c78', map: [5, 4], bg: 'c78',
    grid: grid((b) => b.floor(17).fill(6, 17, 1, 3, '.').ladder(6, 17, 18).exit('D', 6, 6, '2').fill(16, 13, 3, 1, '=').fill(10, 9, 3, 1, '=').exit('R', 14, 16, '1')),
    exits: { 1: ['b4', '2'], 2: ['c9a', '1'] },
    ents: [
      { t: 'shrine', id: 's12', x: 24, y: 16 },
      { t: 'door', id: 'dc8b', x: 20, y: 16, to: ['m5', 'dm5'] },
      hint(14, 10, 8, 7, 'The crane\'s second jump works everywhere now: Space, Space', { flag: 'craneFree' }),
    ],
    intro: [L('dora', 'The crane came out of the mural with us! I can feel it: the second jump works out here now.'), L('enzo', 'And this panel goes back into the mural, so we can always get home the quick way.')],
  },

  /* ================= COURTS 9–10: the White Snake's slither ================= */
  {
    id: 'c9a', name: 'The Ninth Court', area: 'c910', map: [5, 5], bg: 'c910',
    grid: grid((b) => b.floor(17).ladder(6, 0, 16).exit('U', 6, 6, '1').fill(22, 5, 8, 12).fill(22, 16, 7, 1, '.').fill(22, 16, 1, 1, 'c').exit('R', 16, 16, '2')),
    exits: { 1: ['c8b', '2'], 2: ['c9b', '1'] },
    ents: [
      { t: 'abil', id: 'slither', x: 14, y: 16, a: 'slither' },
      { t: 'shrine', id: 's13', x: 9, y: 16 },
    ],
    intro: [L('enzo', 'The Ninth Court. It\'s all wet down here.'), L('dora', 'And the only way on is that crack at the bottom of the wall. It\'s far too low for us.')],
  },
  {
    id: 'c9b', name: 'The Drip Tunnels', area: 'c910', map: [6, 5], bg: 'c910',
    grid: grid((b) => b.floor(17).fill(0, 5, 6, 11).set(5, 16, 'c').fill(10, 16, 5, 1, '~').fill(18, 6, 4, 10).set(18, 16, 'c').set(21, 16, 'c').ladder(27, 7, 16).fill(23, 7, 4, 1, '=').fill(28, 7, 1, 1, '=').exit('L', 16, 16, '1').exit('R', 4, 6, '2')),
    exits: { 1: ['c9a', '2'], 2: ['c9c', '1'] },
    ents: [
      { t: 'statue', id: 'h1', x: 8, y: 16, kind: 'horse', l: 7, r: 9 }, // kept a step clear of the crack, so Dora can stand up and knock it
      { t: 'keep', id: 'k9', x: 19, y: 16, n: 9 },
      hint(8, 13, 3, 4, 'Deep water. Jump twice (Space, Space) or pounce (↓ + Space).'),
    ],
  },
  {
    id: 'c9c', name: 'The Last Stair', area: 'c910', map: [7, 5], bg: 'c910', dark: true,
    grid: grid((b) => b.fill(0, 7, 6, 13).ladder(6, 7, 16).floor(17).fill(13, 9, 3, 7).set(13, 16, 'c').set(15, 16, 'c').fill(10, 12, 2, 1, 'L').fill(19, 12, 3, 1, 'L').fill(24, 12, 6, 8).set(23, 16, 'v').exit('L', 4, 6, '1').exit('R', 9, 11, '2')),
    exits: { 1: ['c9b', '2'], 2: ['c10a', '1'] },
    ents: [
      { t: 'shrine', id: 's14', x: 19, y: 16 },
      { t: 'statue', id: 'o1', x: 9, y: 16, kind: 'ox', l: 7, r: 12 },
      hint(20, 13, 4, 4, 'Staff socket: ↑ + Space', { need: 'staff' }),
      hint(6, 12, 6, 5, 'Hold ↑ to raise the lantern: there are ledges in the dark.'),
    ],
  },
  {
    id: 'c10a', name: 'The Wheel of Reincarnation', area: 'c910', map: [8, 5], bg: 'c10',
    // the middle (columns 11 to 19) stays open: the painted Wheel of Reincarnation is behind it
    grid: grid((b) => b.fill(0, 12, 4, 8).ladder(4, 12, 16).floor(17).fill(8, 1, 1, 15).set(8, 16, 'c').fill(24, 12, 6, 8).set(22, 16, 'v').exit('L', 9, 11, '1').exit('R', 9, 11, '2')),
    exits: { 1: ['c9c', '2'], 2: ['c10b', '1'] },
    after: { flag: 'b5', ladders: [[23, 12, 16]] },
    ents: [
      { t: 'gate', id: 'gb5', x: 29, y: 9, h: 3, need: { flag: 'b5' }, msg: 'The way to Meng Po\'s tea stall. Only the King\'s pass opens it.' },
      hint(18, 13, 5, 4, 'Vault to the King\'s bench (↑ + Space) and knock him!', { noflag: 'b5' }),
    ],
    boss: {
      id: 'b5', name: 'King of the Tenth Court', judge: 'judge5', hp: 3, flag: 'b5',
      perches: [{ x: 27, y: 11, strike: [24, 11, 3, 1] }],
      attacks: ['drop', 'roll', 'seal', 'summon'], every: [2.2, 1.8, 1.4], floor: 17, onHit: 'none',
      summon: { kind: 'ox', x: 14, y: 16, max: 1, l: 9, r: 21 },
      intro: [
        L('judge', 'I turn the Wheel. Every soul who reaches me goes on, to Meng Po\'s tea and a new life. Your grandmother is next in the queue.', 'King of the Tenth Court'),
        L('enzo', 'She isn\'t finished with this one! We still need her. Dora, everything we learned: slither, vault, knock!'),
      ],
      outro: [
        L('judge', 'Enough. Ten courts, and you climbed every one for her. The Wheel can wait.', 'King of the Tenth Court'),
        L('judge', 'Go through. Tell Meng Po I said so. Quickly, the queue is moving.', 'King of the Tenth Court'),
      ],
    },
  },
  {
    id: 'c10b', name: 'Meng Po\'s Tea Stall', area: 'c910', map: [9, 5], bg: 'c10',
    grid: grid((b) => b.fill(0, 11, 5, 9).ladder(5, 11, 16).floor(17).exit('L', 8, 10, '1')),
    exits: { 1: ['c10a', '2'] },
    ents: [
      { t: 'soul', id: 'q1', x: 9, y: 16, v: 0, line: 'After you, after you.' },
      { t: 'soul', id: 'q2', x: 12, y: 16, v: 2, line: 'Go on, little ones. She\'s at the front.' },
      { t: 'soul', id: 'q3', x: 15, y: 16, v: 4, line: 'I\'ve been waiting a long time. A little longer won\'t hurt.' },
      { t: 'soul', id: 'ahma', x: 22, y: 16, v: 99, line: '' },
    ],
    intro: [L('dora', 'There she is, at the very front! Meng Po is pouring her the tea!'), L('enzo', 'Run, Dora! To Ah Ma!')],
  },
];

export const ROOMS: Record<string, Room> = Object.fromEntries(R.map((r) => [r.id, r]));
const afterCache = new Map<string, Room>();
/** the room as it stands with these flags: once its judge is beaten, his court keeps a ladder up to the way on */
export function roomFor(id: string, flags: Record<string, boolean>): Room {
  const room = ROOMS[id], A = room.after;
  if (!A || !flags[A.flag]) return room;
  let r = afterCache.get(id);
  if (!r) {
    const g = room.grid.map((row) => [...row]);
    for (const [c, r0, r1] of A.ladders) for (let rr = r0; rr <= r1; rr++) g[rr][c] = 'H';
    r = { ...room, grid: g.map((row) => row.join('')) };
    afterCache.set(id, r);
  }
  return r;
}
export const ROOM_ORDER = R.map((r) => r.id);

/** the finale, when you reach Ah Ma at the front of the queue */
export const FINALE: Line[] = [
  L('mengpo', 'Here you are, dear. Drink up. It is warm, and you will forget all your troubles.', 'Meng Po'),
  L('dora', 'Ah Ma! Wait! Don\'t drink it!'),
  L('ahma', '...Who is that? Such small paws. Such loud voices...', 'Ah Ma'),
  L('enzo', 'It\'s us, Ah Ma. Dora and Enzo. You pack our lunch in the tingkat. You fan us at the void deck.'),
  L('ahma', 'Dora... with the ruby eyes. And Enzo, always with paint on his nose. My grandchildren!', 'Ah Ma'),
  L('mengpo', 'Hm. This one still has people waiting at home. Look at them, all the way down ten courts.', 'Meng Po'),
  L('mengpo', 'The tea will keep. Go on home, all three of you. And next time, come for a visit before closing.', 'Meng Po'),
];

/** areas in order, for the map and the docs */
export const AREAS: { id: string; name: string; adds: string; ability?: Ability }[] = [
  { id: 'park', name: 'The Park', adds: 'Dora knocks waking statues' },
  { id: 'c12', name: 'Courts 1–2', adds: 'Enzo paints stunned statues still: steps' },
  { id: 'c34', name: 'Courts 3–4', adds: 'The lantern lights hidden ledges', ability: 'lantern' },
  { id: 'mural', name: 'The Mural', adds: 'The crane: a second jump, inside the painting', ability: 'crane' },
  { id: 'c56', name: 'Courts 5–6', adds: 'The tiger\'s pounce: a long leap', ability: 'pounce' },
  { id: 'c78', name: 'Courts 7–8', adds: 'The Monkey King\'s staff: a tall vault', ability: 'staff' },
  { id: 'c910', name: 'Courts 9–10', adds: 'The White Snake\'s slither: through cracks', ability: 'slither' },
];
