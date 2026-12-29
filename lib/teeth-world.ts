// The Road Has Teeth: who races, what can be bolted on, and the roads themselves. Only facts here, no rules.
import type { Stretch } from './teeth-road.js';

// ---------------------------------------------------------------- the drivers: what they are is how they drive
export type Who = 'slipper' | 'nib' | 'clatter' | 'fandango' | 'wick' | 'ballast' | 'thunder' | 'quicksilver';
export interface Driver {
  name: string; line: string; /** size of the picture, and how far a knock throws them */ size: number; weight: number;
  /** mirrors your line this much, this many ticks late */ block?: number; late?: number;
  /** swings from side to side */ weave?: number;
  /** loses this share of speed in bends, in the dark, close behind (cannot stand being watched) */ bends?: number; dark?: number; watched?: number;
  /** picks up the coins ahead of you, and drops them when knocked */ thief?: 1; /** sits in your wake and slings past */ drafts?: 1; /** leans on you when alongside */ shoves?: 1;
  says: { pass: string[]; passed: string[]; knock: string[]; win: string; lose: string };
}
export const CAST: Record<Who, Driver> = {
  slipper: { name: 'Slipper', line: 'Brakes for every bend', size: 1.3, weight: 1, bends: 0.09, says: { pass: ['Mind the slime!', 'Slow and steady!'], passed: ['Oh, dear me.', 'Is it a bend?'], knock: ['My shell!'], win: 'Well! Nobody is more surprised than I am.', lose: 'I knew I should have left yesterday.' } },
  nib: { name: 'Nib', line: 'Never sits still', size: 1.05, weight: 1.6, weave: 1, says: { pass: ['Can’t stop can’t stop!', 'Zip!'], passed: ['Wait wait wait!', 'Not fair!'], knock: ['Wheee!'], win: 'Again again again!', lose: 'Best of three? Best of nine?' } },
  clatter: { name: 'Clatter', line: 'Takes your coins', size: 1.2, weight: 1.1, thief: 1, says: { pass: ['Finders keepers!', 'Ooh, shiny!'], passed: ['That’s mine!', 'Oi!'], knock: ['My lovely money!'], win: 'A pleasure doing business.', lose: 'You’ll want to count your spoons.' } },
  fandango: { name: 'Fandango', line: 'Can’t bear being watched', size: 1.35, weight: 1, watched: 0.075, says: { pass: ['Admire me!', 'Do try to keep up!'], passed: ['How very DARE you!', 'My good side!'], knock: ['Not the feathers!'], win: 'Applause, please.', lose: 'The light was all wrong.' } },
  wick: { name: 'Wick', line: 'Slows down in the dark', size: 1.15, weight: 1.35, dark: 0.1, says: { pass: ['Leave a light on!', 'So bright up here!'], passed: ['Don’t leave me!', 'Is it dark? It’s dark.'], knock: ['My lamp!'], win: 'I found the way! Me!', lose: 'It was ever so dark.' } },
  ballast: { name: 'Ballast', line: 'Won’t move over', size: 1.8, weight: 0.4, block: 1, late: 27, says: { pass: ['Coming through.', 'Mind your backs.'], passed: ['Hrmph.', 'You’ll tire.'], knock: ['Was that you?'], win: 'Told you.', lose: 'Hrm. Take the keel, then.' } },
  thunder: { name: 'Old Thunder', line: 'Taught all the others', size: 2.0, weight: 0.45, block: 0.7, late: 20, drafts: 1, shoves: 1, says: { pass: ['Watch and learn!', 'Boom!'], passed: ['Cheek!', 'Who taught you that?'], knock: ['Ha! Better!'], win: 'Come back when you’ve grown.', lose: 'Well, well. She’s going to like you.' } },
  quicksilver: { name: 'Quicksilver', line: 'You hear it first', size: 1.3, weight: 1, drafts: 1, says: { pass: ['...'], passed: ['Oh. Hello.'], knock: ['...!'], win: 'Tomorrow, then.', lose: 'At last. Somebody.' } },
};

// ---------------------------------------------------------------- the parts: each changes what you do, and shows on the car. Two fit at once
export type PartId = 'burner' | 'nose' | 'tyres' | 'horns' | 'fan' | 'keel' | 'spurs' | 'bell';
export interface Part { id: PartId; name: string; line: string; more: string; cost: number; /** price of the second, bigger one */ cost2: number; /** won from this driver, never sold */ from?: Who }
export const PARTS: readonly Part[] = [
  { id: 'burner', name: 'Second burner', line: 'Boosts last nearly half as long again', more: 'Boosts last nearly twice as long', cost: 60, cost2: 420 },
  { id: 'nose', name: 'Long nose', line: 'Tow from twice as far, sling harder', more: 'Every sling is a full boost', cost: 110, cost2: 420 },
  { id: 'tyres', name: 'Fat tyres', line: 'Slides bite harder, charge faster', more: 'Slides bite and charge faster still', cost: 190, cost2: 480 },
  { id: 'horns', name: 'Ram horns', line: 'Touch a rival and they fly', more: 'Every rival you send flying is a boost', cost: 260, cost2: 480 },
  { id: 'fan', name: 'Fandango’s fan', line: 'Opens in the air: glide, and rings push you', more: 'Rings push twice as hard', cost: 0, cost2: 440, from: 'fandango' },
  { id: 'keel', name: 'Ballast’s keel', line: 'The tail never steps out', more: 'Hold on, and the boost keeps growing', cost: 0, cost2: 440, from: 'ballast' },
  { id: 'spurs', name: 'Nib’s spurs', line: 'Ride the walls: faster, not slower', more: 'Wall slides fill twice as fast', cost: 0, cost2: 440, from: 'nib' },
  { id: 'bell', name: 'Thunder’s bell', line: 'Every pass is a boost', more: 'Every pass is a big boost', cost: 0, cost2: 500, from: 'thunder' },
];

// ---------------------------------------------------------------- the serpents
export interface Serpent { name: string; line: string; /** how she looks: fins, girth, sheen, what the sky does */ fin: 'rag' | 'lamp' | 'spiral' | 'plate'; girth: number; shine: number; deck: 'low' | 'mid' | 'none' }
export const SERPENTS: readonly Serpent[] = [
  { name: 'Tatters', line: 'Old, gentle, and ticklish', fin: 'rag', girth: 1, shine: 0, deck: 'low' },
  { name: 'Low Water', line: 'Goes under. Often', fin: 'lamp', girth: 1.1, shine: 1, deck: 'mid' },
  { name: 'Corkscrew', line: 'Rolls over in her sleep', fin: 'spiral', girth: 0.85, shine: 0.3, deck: 'low' },
  { name: 'The Grandmother', line: 'Shedding, and not in the mood', fin: 'plate', girth: 1.5, shine: 0, deck: 'low' },
];

export interface Race {
  serpent: number; name: string; /** what the hand learns here, in a few words */ learn: string; foes: Who[]; road: readonly Stretch[]; flip?: 1 | -1;
  /** the part that helps most here: it wears a flag on the shelf */ tip: PartId; /** how fast the best of them goes: 1 is a car on the throttle that never slides */ pace: number; /** step down in pace from one rival to the next */ spread?: number;
  /** the last stretch is the chase */ chase?: 1; day?: 1; /** comes past you once, half way, so that there is somebody to catch */ tease?: 1;
}
const HEAD: Stretch[] = [[300, 0, { p: 4, tag: 'neck' }], [60, 0, { p: 16, tag: 'head' }]];
const S = (len = 80, o: Stretch[2] = {}): Stretch => [len, 0, o];

const TATTERS_1: Stretch[] = [ // slide, and let go
  S(130, { p: -3 }), [150, 100, { p: 2 }], S(80, { p: 4 }), [160, -120, { p: 5 }], S(90, { w: 1, p: 4 }), [130, 78, { p: 5 }], S(150, { w: 2.3, p: 4 }), [130, -92, { p: 4 }], [130, 92, { p: 6 }], S(70, { p: 5 }),
  [290, 185, { p: 6, tag: 'coil' }], S(330, { p: 2, tag: 'rise' }), [400, 0, { loop: 1, tag: 'loop' }], S(110, { p: 4 }), [160, -105, { p: 5 }], S(80, { p: 6 }), [150, 95, { p: 5 }], [150, -95, { p: 6 }], S(140, { w: 2, p: 4 }),
  [230, 165, { p: 5 }], S(110, { p: 5, arch: 1 }), [170, -112, { p: 8, arch: 1 }], S(170, { p: 8, arch: 1 }), [130, 88, { p: 6 }], S(150, { w: 2, p: 4 }), [160, 108, { p: 4 }], S(200, { w: 3, p: 3 }), [140, -92, { p: 4 }], S(100, { p: 3 }), [260, 190, { p: 5 }], S(150, { p: 3 }), [210, -145, { p: 5, tag: 'last' }], ...HEAD];
const TATTERS_2: Stretch[] = [ // long straights to sit in a wake, a bend at the end of each
  S(150, { p: 0 }), [150, -95, { p: 3 }], S(260, { p: 3 }), [140, 92, { p: 4 }], S(230, { w: 1, p: 3 }), [170, 125, { p: 5 }], [140, -90, { p: 4 }], S(280, { p: 2 }), [250, -180, { p: 5, tag: 'coil' }], S(120, { w: 2, p: 3 }), S(240, { p: 4, arch: 1 }), [130, 85, { p: 5, arch: 1 }], S(90, { p: 5 }),
  [160, 115, { p: 6 }], S(270, { p: 3 }), [140, -92, { p: 5 }], [140, 92, { p: 5 }], S(200, { w: 2, p: 3 }), [270, 190, { p: 5 }], S(260, { p: 2 }), [160, -110, { p: 4 }], S(240, { w: 1, p: 3 }), S(120, { p: 3 }), [150, -98, { p: 4 }], S(280, { w: 1, p: 2 }), [230, 160, { p: 5 }], S(300, { p: 2 }), [150, -102, { p: 4 }], S(180, { p: 3 }), [190, 138, { p: 4, tag: 'last' }], ...HEAD];
const TATTERS_3: Stretch[] = [ // crests at the end of bends, and humps coming down the back
  S(130, { p: 0 }), [150, 100, { p: 4 }], S(230, { p: 0, crest: 15 }), [150, -105, { p: 4 }], S(80, { p: 4 }), [150, 98, { p: 5 }], S(250, { p: 2, crest: 17 }), [260, -185, { p: 5, tag: 'coil' }], S(330, { p: 2, tag: 'rise' }), [400, 0, { loop: 1, tag: 'loop' }], S(330, { p: 2, shiver: 2 }), [160, 110, { p: 5 }], S(250, { p: 2, crest: 17 }),
  [150, -98, { p: 5 }], [140, 90, { p: 5 }], S(330, { p: 2, shiver: 3 }), [170, -122, { p: 5 }], S(270, { p: 3, crest: 19 }), S(90, { p: 4 }), [150, -100, { p: 4 }], S(250, { p: 2, crest: 18 }), [160, 112, { p: 4 }], S(90, { p: 3 }), [230, -165, { p: 5 }], S(260, { p: 2, crest: 18 }), S(100, { p: 3 }), [210, 150, { p: 5, tag: 'last' }], S(270, { p: 3, crest: 19 }), ...HEAD];

const LOW_1: Stretch[] = [ // the first dive: wet, dark, follow the coins
  S(140, { p: 0 }), [150, -98, { p: 1 }], S(60, { p: 0 }), S(420, { p: -42, tag: 'dive' }), S(110, { p: -6, wet: 1 }), [150, 100, { wet: 1 }], S(90, { wet: 1 }), [160, -110, { wet: 1 }], S(120, { w: 1.5, wet: 1 }), [240, 170, { wet: 1, tag: 'deep' }], S(120, { p: 14, arch: 1, wet: 1 }), [160, -105, { p: 24, arch: 1, wet: 1 }], S(230, { p: 26, arch: 1, tag: 'burst' }),
  S(120, { p: 2, crest: 14 }), [160, 112, { p: 0 }], S(90, { p: -2 }), [150, -100, { p: -4 }], S(300, { p: -36 }), [170, 120, { p: -4, wet: 1 }], S(80, { wet: 1 }), [150, -100, { p: 4, wet: 1 }], [150, 100, { p: 10, wet: 1 }], S(280, { p: 28, arch: 1 }), S(110, { p: 2 }), [160, 110, { p: 0 }], S(110, { p: -2 }), S(260, { p: -34 }), [230, -165, { p: -2, wet: 1 }], S(130, { w: 1.5, wet: 1 }), [160, 112, { p: 2, wet: 1 }], [150, -96, { p: 8, wet: 1 }], S(270, { p: 28, arch: 1 }), S(120, { p: 2 }), [200, -142, { p: 2, tag: 'last' }], ...HEAD];
const LOW_2: Stretch[] = [ // walls of rivals on wet road
  S(170, { p: -2 }), [150, 100, { p: -3 }], S(150, { p: -4 }), S(300, { p: -34, tag: 'dive' }), S(130, { wet: 1 }), [160, -108, { wet: 1 }], S(200, { wet: 1 }), [150, 98, { wet: 1 }], [150, -98, { wet: 1 }], S(220, { w: 1.5, wet: 1 }), [250, 178, { wet: 1, p: 4, tag: 'deep' }], S(260, { p: 27, arch: 1, wet: 1, tag: 'burst' }), S(150, { p: 0 }), [150, -100, { p: 0 }], S(230, { p: 0, crest: 15 }),
  [160, 110, { p: -4 }], S(290, { p: -32 }), S(160, { wet: 1 }), [170, -120, { wet: 1 }], S(200, { wet: 1 }), [160, 108, { p: 6, wet: 1 }], S(260, { p: 27, arch: 1 }), S(130, { p: 2 }), [150, 100, { p: 0 }], S(160, { p: -2 }), S(270, { p: -33 }), [170, -118, { wet: 1 }], S(230, { wet: 1 }), [220, 158, { wet: 1 }], S(150, { wet: 1 }), [150, -98, { p: 6, wet: 1 }], S(260, { p: 27, arch: 1 }), S(130, { p: 2 }), [200, -140, { p: 2, tag: 'last' }], ...HEAD];
const LOW_3: Stretch[] = [ // a porpoise: in and out, in and out, behind something wide
  S(140, { p: 2 }), [150, 98, { p: 2 }], S(190, { p: -30, tag: 'dive' }), S(100, { wet: 1 }), [150, -100, { p: 4, wet: 1 }], S(200, { p: 28, arch: 1 }), S(210, { p: -6, crest: 15 }), [160, 112, { p: -8 }], S(190, { p: -30 }), [240, -172, { wet: 1, tag: 'deep' }], S(110, { p: 6, wet: 1 }), S(210, { p: 29, arch: 1, tag: 'burst' }), S(220, { p: -4, crest: 17 }), [150, 100, { p: -4 }], [150, -100, { p: -4 }], S(230, { p: -30 }),
  S(140, { wet: 1, w: 1.5 }), [170, 122, { wet: 1 }], S(120, { wet: 1 }), [160, -108, { p: 8, wet: 1 }], S(230, { p: 29, arch: 1 }), S(240, { p: -4, crest: 18 }), S(90, { p: 0 }), [160, -110, { p: -2 }], S(200, { p: -30 }), [170, 120, { wet: 1 }], S(110, { p: 4, wet: 1 }), S(210, { p: 29, arch: 1 }), S(220, { p: -4, crest: 17 }), [160, -108, { p: -4 }], S(200, { p: -28 }), S(110, { wet: 1 }), [160, 105, { p: 6, wet: 1 }], S(210, { p: 28, arch: 1 }), S(120, { p: 0 }), [210, 150, { p: 2, tag: 'last' }], S(140, { p: 2, w: 2 }), ...HEAD];

const CORK_1: Stretch[] = [ // she rolls: the vein goes from wall to wall
  S(130, { p: 0 }), [150, 100, { p: 2 }], S(100, { p: 2 }), S(480, { p: 2, roll: 1, tag: 'roll' }), [150, -100, { p: 2 }], S(80, { p: 2 }), S(260, { p: 2, roll: 0.5 }), [160, 105, { p: 2 }], S(100, { p: 2 }), S(260, { p: 2, roll: 0.5 }), [160, -112, { p: 3 }], [150, 98, { p: 3 }], S(130, { w: 2, p: 2 }), S(460, { p: 2, roll: -1 }), [240, 170, { p: 3 }], S(90, { p: 2 }), S(620, { p: 2, roll: 2 }),
  [160, -110, { p: 3 }], S(90, { p: 3 }), [150, 98, { p: 3 }], S(400, { p: 2, roll: -1 }), [160, 108, { p: 2 }], S(110, { p: 2 }), S(480, { p: 2, roll: 1.5 }), [170, -120, { p: 2 }], S(100, { p: 2 }), S(240, { p: 2, roll: -0.5 }), [200, -140, { p: 2, tag: 'last' }], ...HEAD];
const CORK_2: Stretch[] = [ // high walls: put your wheels up and the slide will hold
  S(150, { p: 0 }), [260, 165, { p: 2, wall: 1 }], S(120, { p: 2, wall: 1 }), S(260, { p: 2, roll: 0.5, tag: 'roll' }), [270, -175, { p: 2, wall: 1 }], S(90, { p: 2 }), S(260, { p: 2, roll: 0.5 }), S(110, { p: 2 }), [300, 200, { p: 3, wall: 1, tag: 'coil' }], S(200, { p: 2 }), S(420, { p: 2, roll: -1 }), [250, -165, { p: 3, wall: 1 }], [250, 165, { p: 3, wall: 1 }], S(150, { w: 2, p: 2 }), S(440, { p: 2, roll: 1 }),
  [300, -205, { p: 3, wall: 1 }], S(220, { p: 2 }), S(110, { p: 2 }), [250, 170, { p: 2, wall: 1 }], S(150, { p: 2 }), S(400, { p: 2, roll: 1 }), [280, -190, { p: 2, wall: 1 }], S(170, { w: 2, p: 2 }), [250, 165, { p: 3, wall: 1 }], S(110, { p: 2 }), S(260, { p: 2, roll: 0.5 }), S(120, { p: 2 }), [280, 190, { p: 2, wall: 1, tag: 'last' }], ...HEAD];
const CORK_3: Stretch[] = [ // off a crest and straight into a bend: land it sideways
  S(130, { p: 0 }), S(188, { p: 0, crest: 16 }), [170, 118, { p: 1 }], S(80, { p: 2 }), S(400, { p: 2, roll: 1, tag: 'roll' }), S(198, { p: 0, crest: 17 }), [180, -128, { p: 2 }], S(330, { p: 2, shiver: 2 }), [150, 100, { p: 2 }], S(230, { p: 2, roll: 0.5 }), [190, -130, { p: 2, wall: 1 }], S(230, { p: 2, roll: 0.5 }), S(198, { p: 0, crest: 17 }), [170, 120, { p: 2 }], [150, -100, { p: 2 }],
  S(560, { p: 2, roll: -2 }), S(198, { p: 0, crest: 18 }), [180, 128, { p: 2 }], S(330, { p: 2, shiver: 3 }), [170, -118, { p: 2 }], S(205, { p: 0, crest: 19 }), S(120, { p: 2 }), S(198, { p: 0, crest: 17 }), [190, 132, { p: 2 }], S(400, { p: 2, roll: 1 }), [160, -108, { p: 2 }], S(80, { p: 2 }), [220, 158, { p: 2, tag: 'last' }], ...HEAD];

/** a bow in the road that a lifted plate throws you across: out, round and back, ending on the same heading */
const bow = (a: 1 | -1, plate: 1 | -1 | 2 = a): Stretch[] => [[84, a * 64, { p: 2, plate, cut: 316 }], [152, -a * 128, { p: 2 }], [84, a * 64, { p: 2 }]];
const GRAN_1: Stretch[] = [ // plates lift: over the top is shorter than round
  S(160, { p: 0 }), [150, 100, { p: 1 }], S(170, { p: 1 }), ...bow(1), S(120, { p: 1 }), [160, -112, { p: 1 }], S(190, { p: 1 }), ...bow(-1), S(130, { w: 2, p: 1 }), [260, 185, { p: 1, tag: 'coil' }], S(190, { p: 1 }), ...bow(1, -1), S(130, { p: 1 }), [160, -110, { p: 1 }], [150, 100, { p: 1 }], S(230, { p: 0, crest: 16 }), S(170, { p: 1 }), ...bow(-1, 1), S(120, { p: 1, arch: 1 }), [170, 122, { p: 2, arch: 1 }], S(190, { p: 1 }), ...bow(1),
  S(140, { p: 1 }), [170, -118, { p: 1 }], S(160, { p: 1 }), ...bow(1, 2), S(130, { p: 1 }), [160, 112, { p: 1 }], S(130, { w: 2, p: 1 }), [160, -106, { p: 1 }], S(170, { p: 1, w: 2 }), [160, 110, { p: 1 }], S(120, { p: 1 }), [200, -142, { p: 1, tag: 'last' }], ...HEAD];
const GRAN_2: Stretch[] = [ // the road comes away: keep to what is left
  S(170, { p: 0 }), [150, -100, { p: 1 }], S(150, { p: 1 }), S(110, { p: 1, hole: 1 }), S(110, { p: 1 }), [160, 112, { p: 1 }], S(130, { p: 1 }), S(110, { p: 1, hole: -1 }), S(90, { p: 1 }), S(110, { p: 1, hole: 1 }), S(110, { p: 1 }), [240, -172, { p: 1, tag: 'coil' }], S(190, { p: 1 }), ...bow(1), S(150, { p: 1 }), S(150, { p: 1, hole: -1 }), S(100, { p: 1 }), [160, 110, { p: 1 }], S(230, { p: 0, crest: 17 }), [150, -100, { p: 1 }],
  S(130, { p: 1 }), S(90, { p: 1, hole: 1 }), S(80, { p: 1 }), S(90, { p: 1, hole: -1 }), S(80, { p: 1 }), S(90, { p: 1, hole: 1 }), S(120, { p: 1 }), ...bow(-1), S(140, { p: 1 }), [170, -118, { p: 1 }], S(140, { p: 1 }), S(110, { p: 1, hole: -1 }), S(120, { p: 1 }), [160, 112, { p: 1 }], S(150, { p: 1 }), S(110, { p: 1, hole: 1 }), S(100, { p: 1 }), S(110, { p: 1, hole: -1 }), S(140, { p: 1 }), [210, 150, { p: 1, tag: 'last' }], ...HEAD];
const GRAN_3: Stretch[] = [ // everything at once, and then she turns round
  S(150, { p: 0 }), [160, 110, { p: 1 }], S(160, { p: 1 }), ...bow(-1), S(110, { p: 1 }), S(110, { p: 1, hole: 1 }), S(90, { p: 1 }), [250, -178, { p: 1, wall: 1, tag: 'coil' }], S(400, { p: 1, roll: 1, tag: 'roll' }), S(220, { p: 0, crest: 17 }), [170, 120, { p: 1 }], S(170, { p: 1 }), ...bow(1), S(110, { p: 1 }), S(300, { p: 1, shiver: 2 }), [160, -112, { p: 1 }], S(110, { p: 1 }), S(110, { p: 1, hole: -1 }), S(100, { p: 1 }), [170, 120, { p: 1 }], S(150, { p: 1 }), ...bow(-1), S(140, { p: 1 }), [200, 142, { p: 1, tag: 'last' }], S(260, { p: 1, tag: 'neck' }),
  // the chase
  S(200, { p: -6, tag: 'chase' }), [150, -100, { p: -3 }], S(110, { p: -2 }), S(110, { p: -2, hole: 1 }), S(100, { p: -2 }), [170, 122, { p: -2 }], S(200, { p: -2, crest: 16 }), [150, -98, { p: -2 }], [150, 98, { p: -2 }], S(120, { p: -2 }), S(110, { p: -2, hole: -1 }), S(100, { p: -2 }), [230, -165, { p: -2, wall: 1 }], S(330, { p: 0, tag: 'mouth' }), S(300, { p: 5, arch: 1, tag: 'throat' }), S(60, { p: 14, tag: 'head' })];

export const RACES: readonly Race[] = [
  { serpent: 0, name: 'The tail end', learn: 'Slide the bends, let go for a boost', foes: ['slipper'], road: TATTERS_1, pace: 1.13, tip: 'burner', tease: 1 },
  { serpent: 0, name: 'Up the back', learn: 'Sit in a wake, then swing out', foes: ['fandango', 'clatter', 'nib', 'slipper'], road: TATTERS_2, flip: -1, pace: 1.215, tip: 'nose', spread: 0.02 },
  { serpent: 0, name: 'Fandango’s leap', learn: 'Boost over a crest and fly', foes: ['fandango'], road: TATTERS_3, pace: 1.225, tip: 'nose' },
  { serpent: 1, name: 'Lamp and wing', learn: 'Wet: slides run on. Follow the coins', foes: ['wick'], road: LOW_1, pace: 1.335, tip: 'burner' },
  { serpent: 1, name: 'Shoulder to shoulder', learn: 'Boost or slide into them', foes: ['ballast', 'clatter', 'nib', 'wick'], road: LOW_2, flip: -1, pace: 1.36, tip: 'horns', spread: 0.018 },
  { serpent: 1, name: 'Ballast won’t budge', learn: 'Show him one side, take the other', foes: ['ballast'], road: LOW_3, pace: 1.385, tip: 'burner' },
  { serpent: 2, name: 'Turning in', learn: 'Stay on the glowing vein', foes: ['clatter'], road: CORK_1, pace: 1.305, tip: 'keel' },
  { serpent: 2, name: 'Up the walls', learn: 'Slide with two wheels on the wall', foes: ['fandango', 'nib', 'wick', 'clatter'], road: CORK_2, flip: -1, pace: 1.61, tip: 'burner', spread: 0.018 },
  { serpent: 2, name: 'Nib, never still', learn: 'Hold Space in the air: land sideways', foes: ['nib'], road: CORK_3, pace: 1.34, tip: 'tyres' },
  { serpent: 3, name: 'Loose plates', learn: 'Up a lifted plate is a short cut', foes: ['slipper'], road: GRAN_1, pace: 1.555, tip: 'burner' },
  { serpent: 3, name: 'Coming away', learn: 'Half the road is missing', foes: ['ballast', 'fandango', 'clatter', 'wick'], road: GRAN_2, flip: -1, pace: 1.325, tip: 'horns', spread: 0.018 },
  { serpent: 3, name: 'Old Thunder', learn: 'Then she turns round', foes: ['thunder'], road: GRAN_3, pace: 1.39, tip: 'spurs', chase: 1 },
  // by day, the other way round, against the one who is faster than all of them
  { serpent: 0, name: 'Tatters by day', learn: 'Quicksilver, and your own ghost', foes: ['quicksilver'], road: TATTERS_3, flip: -1, pace: 1.335, tip: 'fan', day: 1 },
  { serpent: 1, name: 'Low Water by day', learn: 'Quicksilver, and your own ghost', foes: ['quicksilver'], road: LOW_1, flip: -1, pace: 1.45, tip: 'tyres', day: 1 },
  { serpent: 2, name: 'Corkscrew by day', learn: 'Quicksilver, and your own ghost', foes: ['quicksilver'], road: CORK_3, flip: -1, pace: 1.37, tip: 'spurs', day: 1 },
  { serpent: 3, name: 'Grandmother by day', learn: 'Quicksilver, and your own ghost', foes: ['quicksilver'], road: GRAN_1, flip: -1, pace: 1.485, tip: 'burner', day: 1 },
];
/** the twelve that are the road; the rest open when it is done */
export const MAIN = 12;
export const lengthOf = (r: Race) => r.road.reduce((a, q) => a + q[0], 0);
