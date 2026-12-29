// Matchbox: the rules. Singapore, 1973: kampong kids match jumping spiders on a leaf. Two spiders face off on a leaf;
// nobody is hurt, the loser flips on its back or slips off the edge and dangles on its own silk. Deterministic: 60 fixed
// ticks a second, every random choice from a seeded generator in the state, no DOM and no clock.
//
// One verb. SPACE let go early is a tap (a quick hop and shove); held until the legs lock (`full`) it is a pounce.
// Standing still raises the front legs (the guard). The whole duel is this table, read off the other spider's body:
//
//                 | crouched low (coil)  | legs up, tall (guard) | walking, idle        | dizzy   | leaning back (cock)
//   tap (low)     | FLIP                 | bounces the tapper    | small nudge          | FLIP    | clash, he recovers first
//   pounce (high) | sails over his back  | FLIP                  | he runs under it     | FLIP    | a nudge
//
// Every pose a rival strikes ends in an attack if it is let be: a crouch jumps, raised legs drop into a crouch, a drawn
// leg pokes. A wrong read costs a stick. On his back a spider scrambles for the middle: over the edge is one stick more,
// but it takes a well-timed shove or two, or a flip near the rim.
//
// The two are always seen side on. The camera never turns: a lane rule in `step` keeps the pair across the screen, the
// rival a little further off, so the arrows always mean what they say and a push always goes left or right.
export const SAVE_KEY = 'matchbox-v2';
export const TPS = 60;
// A flip is one matchstick, and over the edge is one more. How many win a match grows with the rival (`need`).
export const BELL = 100 * TPS, LAST = 20 * TPS; // the bamboo knocks after this long, and this long is left

// ---- the duel's numbers (ticks, body lengths)
export const TAP_FLY = 8, TAP_REST = 15, WHIFF_REST = 26, TAP_REACH = 2.72, TAP_TRAVEL = 1.75;
export const CONTACT = 1.12, TOUCH = 1.04, PUSH = 1.24; // centre to centre: near enough to hit, and as near as two bodies stand
export const POUNCE_REACH = 3.9, POUNCE_FLY = 15, RIVAL_FLY = 25, POUNCE_REST = 10;
export const GUARD_AFTER = 9; // the legs go up after standing still this long
export const DOWN_T = 100, RISE_T = 26, WRIGGLE = 9, DIZZY_CLASH = 16;
export const DIZZY = { bounce: [60, 62], miss: [62, 64], glance: [58, 44], tired: [84, 60] }; // yours, his: long enough for the answer to land
export const TIRED = 1.75; // this many wasted pokes close together and your spider is puffed
export const OUT_T = 78, HOP_T = 24; // over the edge, a moment on the silk, and a hop back to his mark (the last HOP_T)
export const STIR = 34; // so long before he is up, one on his back begins to rock: get clear
export const FACE_T = 96, OVER_T = 100;
export const WALK = 2.7 / TPS, CREEP = 0.42; // creeping while coiled, as a share of walking
export const BRINK = 0.34; // walking stops this far from the edge
export const LANE = [0.05, 0.42]; // the rival stands this much further off than you, as a share of the gap between you
const SLIDE = 0.86; // what is left of a shove's speed each tick
const SHOVE = { neutral: 0.14, back: 0.3, topple: 0.36, pounce: 0.42, bounce: 0.36, clash: 0.3, push: 0.36 };
const NUDGE = 0.2; // walking into a spider on his back moves him this share of a walk: enough to hold him, not to win
const SCRAMBLE = 0.0065; // how fast one on his back works his way in from the edge

export type Input = { mx: number; my: number; hold: boolean }; // mx right, my up the screen
export const IDLE: Input = { mx: 0, my: 0, hold: false };

// ---- the generator
export function rand(s: { rng: number }) {
  s.rng = (s.rng + 0x6d2b79f5) >>> 0;
  let t = s.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const between = (s: { rng: number }, [a, b]: [number, number]) => Math.round(a + (b - a) * rand(s));
export const angDiff = (a: number, b: number) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

// ---- the places, and what is different about them
export type LeafId = 'ketapang' | 'keladi' | 'lid';
export const LEAVES: Record<LeafId, { name: string }> = { ketapang: { name: 'a ketapang leaf' }, keladi: { name: 'a keladi leaf' }, lid: { name: 'the lid of a matchbox' } };
export type Twist = 'wet' | 'lid' | 'dusk' | 'crowd';
export const TWISTS: Record<Twist, { name: string; rule: string; short: string; leaf: LeafId; slip: number; edge: number }> = {
  wet: { name: 'After the rain', rule: 'The leaf is wet. Every push slides nearly twice as far.', short: 'Wet leaf: pushes slide far', leaf: 'keladi', slip: 1.75, edge: 1 },
  lid: { name: 'On a matchbox lid', rule: 'Hardly any room. The edge is always close.', short: 'Matchbox lid: the edge is close', leaf: 'lid', slip: 1, edge: 1 },
  dusk: { name: 'At dusk', rule: 'Too dark for Enzo to call. Watch the shape, and listen for the purr of a real crouch.', short: 'Dusk: listen for the purr', leaf: 'ketapang', slip: 1, edge: 1 },
  crowd: { name: 'Everybody’s watching', rule: 'They want a show. Over the edge counts for two sticks.', short: 'Over the edge: 2 sticks', leaf: 'ketapang', slip: 1.2, edge: 2 },
};
const PI = Math.PI;
/** how far the edge is from the middle in direction `a` (0 is right, PI/2 is away from the camera) */
export function rim(leaf: LeafId, a: number) {
  const c = Math.cos(a), s = Math.sin(a), bump = (at: number, w: number) => Math.exp(-(angDiff(a, at) ** 2) / w);
  if (leaf === 'lid') return 1 / ((Math.abs(c) / 2.02) ** 7 + (Math.abs(s) / 1.12) ** 7) ** (1 / 7);
  if (leaf === 'ketapang') return (1 / Math.hypot(c / 2.75, s / 2.55)) * (1 + 0.13 * bump(PI / 2, 0.05) - 0.03 * bump(-PI / 2, 0.1));
  return (1 / Math.hypot(c / 2.7, s / 2.55)) * (1 + 0.2 * bump(PI / 2, 0.09) + 0.06 * (bump(-PI / 2 - 0.62, 0.08) + bump(-PI / 2 + 0.62, 0.08)) - 0.13 * bump(-PI / 2, 0.022));
}
/** how far inside the edge a place is (below 0 is off the leaf) */
export const inside = (leaf: LeafId, x: number, y: number) => rim(leaf, Math.atan2(y, x)) - Math.hypot(x, y);

// ---- the spiders
export type Kind = 'steady' | 'hasty' | 'stubborn';
export const KINDS: Record<Kind, { label: string; blurb: string; full: number; grip: number; speed: number; tint: string }> = {
  steady: { label: 'Steady', blurb: 'Calm legs. Does what you ask.', full: 18, grip: 1, speed: 1, tint: '#d9b27c' },
  hasty: { label: 'Hasty', blurb: 'Quicker to crouch, but slides a long way when pushed.', full: 13, grip: 0.6, speed: 1.14, tint: '#b8443a' },
  stubborn: { label: 'Stubborn', blurb: 'Very hard to push off the edge. A little slow to crouch.', full: 22, grip: 2, speed: 0.9, tint: '#5d7f8c' },
};
export type RivalId = 'tiger' | 'permata' | 'dragon' | 'wayang' | 'raja';
export type Plan = 'stroll' | 'guard' | 'coil' | 'jab' | 'fake';
/** what he does in one go: each step asks its own question. A fake goes on into raised legs, or into a real crouch if one is next; a blocked poke leaves him dizzy only when it was the last */
export type Str = Plan[];
export type Style = {
  coilT: number; cockT: number; guardT: [number, number]; // how long each pose shows before he goes
  strollT: [number, number]; // between one thing and the next
  w: [number, Str][]; opening: Str[]; // what he does, how often, and what he does first
  counter: number; strike: ('jump' | 'poke')[]; // how often he goes for you while you are dizzy, and with what
  chase: number; // how often he is already crouched for you as you get up
  answers: number; // how often he pokes you when you sit down low in front of him for nothing
  push?: boolean; // shoves you towards the rim while you are on your back
  up: number; speed: number; grip: number; power: number; near: number; // what a shove of his is worth, how fast he gets off his back, and where he likes to stand
  /** how fast he learns a habit */ learns: number;
};
export type Rival = { id: RivalId; name: string; she?: boolean; owner: string; leaf: LeafId; blurb: string; line: string; again: string[]; taunt: string[]; lose: string; win: string; tint: string; /** matchsticks that win it */ need: number; /** what this match teaches */ lesson: Plan | null; style: Style };
export const RIVALS: Record<RivalId, Rival> = {
  tiger: { id: 'tiger', name: 'Tiger', owner: 'Ah Boon', leaf: 'ketapang', tint: '#e8852c', need: 5, lesson: 'coil', blurb: 'All mouth. Always jumping.',
    line: 'My Tiger never lose before, you know!', again: ['Last time the sun in his eyes. Again!', 'Tiger did push-ups the whole night.', 'This time I fed him the big fly.'], taunt: ['One more? Tiger not even tired.', 'You blink too much. Tiger never blink.', 'Okay, okay, I tell him go easy. He never listen.'], lose: 'Wah lau… he slipped only!', win: 'See? Tiger is Tiger.',
    style: { coilT: 56, cockT: 44, guardT: [66, 86], strollT: [29, 52], w: [[1, ['coil']]], opening: [['coil']], counter: 1, strike: ['jump'], chase: 0.5, answers: 0.2, up: 1.05, speed: 0.76, grip: 1.05, power: 1, near: 2.1, learns: 0 } },
  permata: { id: 'permata', name: 'Permata', she: true, owner: 'Siti', leaf: 'ketapang', tint: '#1fa79a', need: 6, lesson: 'guard', blurb: 'Sits up tall and waits. Then she drops on you.',
    line: 'She only waits, legs up. Poke her and see what happens.', again: ['She has been watching how you jump.', 'You were lucky. Patience is not luck.', 'She remembers you, you know.'], taunt: ['Same thing again? She’ll wait.', 'She likes you. You always come to her.', 'Take your time. She does.'], lose: 'Aiyah, over she goes! Okay, okay, you win.', win: 'Patience, what. I told you.',
    style: { coilT: 48, cockT: 44, guardT: [54, 70], strollT: [27, 49], w: [[0.5, ['coil']], [0.5, ['guard']]], opening: [['coil'], ['guard'], ['coil'], ['coil']], counter: 1, strike: ['jump'], chase: 0.7, answers: 0.5, up: 1.15, speed: 0.8, grip: 1.2, power: 1.5, push: true, near: 2.1, learns: 0.4 } },
  dragon: { id: 'dragon', name: 'Dragon', owner: 'Meng', leaf: 'keladi', tint: '#e9c52f', need: 6, lesson: 'jab', blurb: 'Long legs, fast hands. Thinks he’s in a movie.',
    line: 'My Dragon learned everything from the pictures. Hoo-wah!', again: ['He watched the show three times. New moves!', 'Dragon says you fight like a grasshopper.', 'Now he does it with his eyes closed.'], taunt: ['Too slow! Wah-taa!', 'Be like water, Dora. Dragon is water.', 'He bowed to you. Did you see? Very polite.'], lose: 'Cut! Cut! Do that scene again!', win: 'Hoo-wah! The end. Roll the names.',
    style: { coilT: 50, cockT: 46, guardT: [60, 78], strollT: [24, 44], w: [[0.14, ['jab']], [0.26, ['jab', 'jab']], [0.22, ['jab', 'coil']], [0.14, ['jab', 'jab', 'coil']], [0.12, ['coil']], [0.12, ['guard']]], opening: [['jab'], ['jab', 'jab'], ['jab', 'coil']], counter: 0.8, strike: ['poke', 'jump'], chase: 0.7, answers: 0.4, up: 1.15, speed: 1.05, grip: 0.95, power: 1.6, push: true, near: 2.15, learns: 0.35 } },
  wayang: { id: 'wayang', name: 'Wayang', she: true, owner: 'Swee Lan', leaf: 'ketapang', tint: '#d9d2e6', need: 7, lesson: 'fake', blurb: 'Half of what she does is acting.',
    line: 'My grandpa sings in the wayang. My spider is also an actor, you know.', again: ['New show tonight. New tricks.', 'She practised her crying face for you.', 'You can clap or not, up to you.'], taunt: ['You believed her! Everybody believes her.', 'Aiyo, so dramatic. And it worked.', 'Grandpa says: watch the feet, not the face.'], lose: 'She’s not acting this time, ah? Oh. Oh no.', win: 'Thank you, thank you. Next show after lunch.',
    style: { coilT: 44, cockT: 42, guardT: [56, 72], strollT: [22, 40], w: [[0.14, ['fake']], [0.3, ['fake', 'coil']], [0.08, ['coil']], [0.2, ['jab', 'fake']], [0.28, ['jab', 'fake', 'coil']]], opening: [['fake'], ['coil'], ['fake', 'coil']], counter: 1, strike: ['poke', 'jump'], chase: 0.8, answers: 0.6, up: 1.3, speed: 0.92, grip: 1, power: 2.2, push: true, near: 2.1, learns: 0.4 } },
  raja: { id: 'raja', name: 'Raja', owner: 'Muthu', leaf: 'keladi', tint: '#8e2f5c', need: 8, lesson: null, blurb: 'Big, heavy, and knows everything.',
    line: 'My Raja is king of the whole kampong. Even the rooster is scared.', again: ['Kings come back, da. You will see.', 'He slept on my pillow to get strong.', 'No more mercy. King’s orders.'], taunt: ['The king is waiting, da.', 'Again? Raja had time for a nap.', 'Even my rooster lasted longer!'], lose: 'Aiyo, my king fell down! Never mind. Take his cousin.', win: 'Raja, da! Bow, everybody, bow!',
    style: { coilT: 44, cockT: 40, guardT: [50, 66], strollT: [20, 37], w: [[0.05, ['coil']], [0.05, ['guard']], [0.12, ['fake']], [0.18, ['fake', 'coil']], [0.08, ['jab', 'jab']], [0.14, ['jab', 'jab', 'coil']], [0.2, ['jab', 'fake']], [0.18, ['jab', 'fake', 'coil']]], opening: [['guard'], ['coil'], ['jab', 'jab'], ['fake']], counter: 0.95, strike: ['jump', 'poke'], chase: 0.9, answers: 0.6, up: 1.2, speed: 0.95, grip: 1.2, power: 1.9, near: 2.1, push: true, learns: 0.4 } },
};
/** Raja's three tempers. The king waits and answers; cross, he comes forward poke after poke and drives you at the edge;
 *  and then he goes quiet and pretends. Each starts with something nobody on the leaf can miss. */
export const TEMPERS: { w: [number, Str][]; near: number; power: number; speed: number }[] = [
  { w: [[0.34, ['guard']], [0.3, ['coil']], [0.36, ['jab', 'coil']]], near: 2.15, power: 1.7, speed: 0.8 },
  { w: [[0.3, ['jab', 'jab', 'coil']], [0.3, ['jab', 'jab', 'jab', 'coil']], [0.24, ['jab', 'jab', 'guard']], [0.16, ['jab', 'jab', 'jab']]], near: 1.9, power: 2.4, speed: 1.2 },
  { w: [[0.3, ['fake', 'coil']], [0.24, ['jab', 'fake', 'coil']], [0.2, ['fake']], [0.14, ['jab', 'fake']], [0.12, ['coil']]], near: 2.05, power: 2.1, speed: 0.95 },
];
/** what each of them has learnt by the time you meet again after Raja: something new to see, not only quicker legs */
export const TRICKS: Record<RivalId, { text: string; w: [number, Str][] }> = {
  tiger: { text: 'New trick: he pretends to jump.', w: [[0.55, ['fake', 'coil']], [0.2, ['fake']]] },
  permata: { text: 'New trick: she pokes from her raised legs.', w: [[0.55, ['guard', 'jab']], [0.25, ['guard', 'jab', 'coil']]] },
  dragon: { text: 'New trick: four pokes in a row.', w: [[0.5, ['jab', 'jab', 'jab', 'jab', 'coil']], [0.25, ['jab', 'guard', 'jab']]] },
  wayang: { text: 'New trick: she pretends twice.', w: [[0.5, ['fake', 'fake', 'coil']], [0.25, ['fake', 'fake']]] },
  raja: { text: 'He’s cross before he starts.', w: [[0.4, ['jab', 'jab', 'fake', 'coil']]] },
};
const two = (a: [number, number], f: (v: number, i: 0 | 1) => number): [number, number] => [Math.round(f(a[0], 0)), Math.round(f(a[1], 1))];
/** a rival who has trained: a step a level towards Raja's tricks, and always a little quicker */
export function trained(id: RivalId, level: number): Style {
  const s = RIVALS[id].style, r = RIVALS.raja.style; if (level <= 0) return s;
  const q = Math.min(1, level / 6) * 0.7, x = Math.min(level, 10), mix = (a: number, b: number) => a + (b - a) * q, sharp = 1 - 0.018 * x;
  return { ...s, coilT: Math.max(34, Math.round(mix(s.coilT, r.coilT) * sharp)), cockT: Math.max(30, Math.round(mix(s.cockT, r.cockT) * sharp)), strollT: two(s.strollT, (v, i) => mix(v, r.strollT[i]) * sharp), guardT: two(s.guardT, (v, i) => mix(v, r.guardT[i]) * sharp),
    answers: mix(s.answers, r.answers), counter: Math.min(1, mix(s.counter, r.counter) + 0.01 * x), strike: level > 1 ? ['jump', 'poke'] : s.strike, push: s.push || level > 2, chase: Math.min(0.85, mix(s.chase, r.chase) + 0.02 * x), up: mix(s.up, r.up) + 0.02 * x,
    speed: mix(s.speed, r.speed) + 0.012 * x, learns: Math.max(s.learns, mix(s.learns, r.learns)), w: [...s.w.map(([k, p]): [number, Str] => [k * 0.45, p]), ...TRICKS[id].w, ...r.w.map(([k, p]): [number, Str] => [k * q * 0.4, p])], opening: [TRICKS[id].w[0][1], ...s.opening.slice(0, 1)] };
}
/** two sticks from losing: quicker, but no trick nobody has taught you yet */
const cross = (s: Style): Style => ({ ...s, coilT: Math.max(33, Math.round(s.coilT * 0.86)), strollT: two(s.strollT, (v) => v * 0.7), speed: s.speed * 1.08, chase: Math.min(0.9, s.chase + 0.15) });
/** after a loss everything about him is a little slower and he misses more of your mistakes; three losses is as far as it goes */
const eased = (s: Style, n: number): Style => { const e = Math.min(3, n); return e ? { ...s, coilT: Math.round(s.coilT * (1 + 0.13 * e)), cockT: Math.round(s.cockT * (1 + 0.08 * e)), guardT: two(s.guardT, (v) => v * (1 + 0.05 * e)), strollT: two(s.strollT, (v) => v * (1 + 0.1 * e)), counter: s.counter * (1 - 0.14 * e), chase: s.chase * (1 - 0.25 * e), up: s.up * (1 - 0.05 * e) } : s; };

/** where a newcomer starts */
export const SKILL0 = 0.25;

// ---- a bout
export type State = 'idle' | 'coil' | 'cock' | 'tap' | 'pounce' | 'dizzy' | 'down' | 'rise' | 'out';
export type Spider = {
  x: number; y: number; z: number; px: number; py: number; pz: number; face: number; // face is an angle in the leaf's plane
  st: State; t: number; still: number; guard: boolean; vx: number; vy: number; kx: number; ky: number; pushed: boolean; loose: boolean; // pushed by the rival, and loose enough to go over the edge
  sx: number; sy: number; tx: number; ty: number; fly: number; done: boolean; over: boolean; dizzyT: number; answered: boolean; // the attack under way
  full: number; grip: number; speed: number; up: number; sticks: number; safe: number; // matchsticks won off the other one
  wind: number; whiff: boolean; tired: boolean; fed: boolean; // pokes wasted of late, whether that is what has him dizzy, and a full tummy to roll out of one flip
};
export type Brain = { plan: Plan; /** the rest of this string */ next: Str; /** ticks between two steps of it */ link: number; t: number; dur: number; gx: number; gy: number; n: number; readT: number; feint: boolean; /** this crouch is his answer to a mistake of yours */ counter: boolean; /** these raised legs follow a fake */ bluff: boolean; /** he has waited for your jump once already */ held: boolean; /** Enzo has called this pose, so it will be played fair to the letter */ told: boolean; /** how much blind tapping (above 0) or blind big jumping (below 0) he has noticed, -1 to 1 */ habit: number };
export type Side = 0 | 1;
export type Ev =
  | { e: 'tell'; kind: 'coil' | 'guard' | 'jab' | 'fake'; counter?: boolean; bluff?: boolean } | { e: 'relax' }
  | { e: 'coil'; side: Side } | { e: 'full'; side: Side } | { e: 'legs'; side: Side; up: boolean }
  | { e: 'jump'; side: Side; kind: 'tap' | 'pounce' } | { e: 'land'; side: Side; kind: 'tap' | 'pounce'; x: number; y: number; miss: boolean }
  | { e: 'hit'; by: Side; kind: 'shove' | 'topple' | 'bounce' | 'clash' | 'push' | 'saved'; how: 'tap' | 'pounce'; on: string; bluff?: boolean; more?: boolean; x: number; y: number }
  | { e: 'over'; side: Side } | { e: 'under' } | { e: 'rise'; side: Side } | { e: 'brink'; side: Side } | { e: 'out'; side: Side }
  | { e: 'angry'; temper: number } | { e: 'stamp' } | { e: 'stir'; side: Side } | { e: 'back' } | { e: 'tired' } | { e: 'learnt' } | { e: 'wriggle'; side: Side } | { e: 'bell' } | { e: 'time' } | { e: 'start' } | { e: 'climb'; side: Side } | { e: 'win'; side: Side; how: How };
export type How = 'topple' | 'edge' | 'time';
export type Leaf = { tx: number; ty: number; vx: number; vy: number; bob: number; bv: number }; // the bend: a tilt each way and a bob, each on a spring
export type Bout = {
  seed: number; rng: number; rival: RivalId; level: number; twist: Twist | null; style: Style; leafId: LeafId; slip: number; edge: number; /** sticks that win it */ need: number; t: number; phase: 'face' | 'fight' | 'over'; phaseT: number;
  you: Spider; foe: Spider; brain: Brain; leaf: Leaf;
  freeze: number; scale: number; /** ticks left of his little war dance, and whether he has had it */ angry: number; roused: boolean; wasHeld: boolean; buffer: number; /** this poke of yours was meant as a shove */ pushing: boolean; /** ticks for which he starts nothing, having just been poked at */ wary: number; /** head-on bangs in a row, with nobody flipped */ clashes: number; /** Enzo is still calling the crouches for you, so they stay long enough to call */ helped: boolean; /** how well you read him, 0 to 1, judged by the last few exchanges and carried from bout to bout: it sharpens or gentles him */ heat: number; /** how many times his temper has turned */ temper: number; bell: number; /** the lesson of this match is still to be learnt */ teach: boolean; /** how often he has shown it, and whether the free mistake is spent */ shown: number; forgiven: boolean; winner: Side | null; how: How | null;
  events: Ev[]; stats: { taps: number; pounces: number; read: number; bounced: number; ticks: number };
};
export type BoutSetup = { seed: number; rival: RivalId; level?: number; twist?: Twist | null; kind?: Kind; fed?: boolean; teach?: boolean; /** losses in a row in this match */ tries?: number; /** how well you have read the others so far */ skill?: number };

function newSpider(x: number, y: number, face: number, full: number, grip: number, speed: number, up = 1): Spider {
  return { x, y, z: 0, px: x, py: y, pz: 0, face, st: 'idle', t: 0, still: 0, guard: false, vx: 0, vy: 0, kx: 0, ky: 0, pushed: false, loose: false, sx: x, sy: y, tx: x, ty: y, fly: 0, done: false, over: false, dizzyT: 0, answered: false, full, grip, speed, up, sticks: 0, safe: 0, wind: 0, whiff: false, tired: false, fed: false };
}
export function newBout(o: BoutSetup): Bout {
  const k = KINDS[o.kind ?? 'steady'], level = o.level ?? 0, tw = o.twist ? TWISTS[o.twist] : null, style = eased(trained(o.rival, level), o.tries ?? 0);
  const b: Bout = {
    seed: o.seed, rng: (o.seed >>> 0) || 1, rival: o.rival, level, twist: o.twist ?? null, style, leafId: tw?.leaf ?? RIVALS[o.rival].leaf, slip: tw?.slip ?? 1, edge: tw?.edge ?? 1, need: RIVALS[o.rival].need, t: 0, phase: 'face', phaseT: 0,
    you: newSpider(-1.05, -0.18, 0.16, k.full, k.grip, k.speed), foe: newSpider(1.05, 0.2, PI + 0.16, 30, style.grip, style.speed, style.up),
    brain: { plan: 'stroll', next: [], link: 0, t: 0, dur: 30, gx: 1.05, gy: 0.2, n: -1, readT: 0, feint: false, counter: false, bluff: false, held: false, told: false, habit: 0 },
    leaf: { tx: 0, ty: 0, vx: 0, vy: 0, bob: 0, bv: 0 }, freeze: 0, scale: 1, angry: 0, roused: false, wasHeld: false, buffer: 0, pushing: false, wary: 0, clashes: 0, helped: false, heat: clamp((o.skill ?? SKILL0) - 0.12 * Math.min(3, o.tries ?? 0), 0, 1), temper: 0, bell: BELL + (o.rival === 'raja' ? 60 * TPS : 0), teach: !!o.teach && !!RIVALS[o.rival].lesson && level === 0, shown: 0, forgiven: false, winner: null, how: null,
    events: [], stats: { taps: 0, pounces: 0, read: 0, bounced: 0, ticks: 0 },
  };
  rand(b); b.you.fed = !!o.fed; if (o.rival === 'raja' && level) b.temper = 1; // he comes back cross already, and only the quiet is still to come
  if (o.rival === 'raja') b.style = { ...b.style, ...TEMPERS[level ? 1 : 0], opening: level ? [TRICKS.raja.w[0][1]] : [['guard'], ['coil'], ['jab', 'coil']], w: level ? [...TEMPERS[1].w, ...TRICKS.raja.w] : TEMPERS[0].w };
  return b;
}
const other = (b: Bout, s: Spider) => (s === b.you ? b.foe : b.you);
const sideOf = (b: Bout, s: Spider): Side => (s === b.you ? 0 : 1);
export const dist = (a: { x: number; y: number }, c: { x: number; y: number }) => Math.hypot(a.x - c.x, a.y - c.y);
const grounded = (s: Spider) => s.st !== 'pounce' && s.st !== 'out';
/** can this spider start something new? */
const free = (s: Spider) => s.st === 'idle' || s.st === 'coil';

function set(s: Spider, st: State) { s.st = st; s.t = 0; s.still = 0; s.tired = false; }
function legs(b: Bout, s: Spider, up: boolean) { if (s.guard === up) return; s.guard = up; b.events.push({ e: 'legs', side: sideOf(b, s), up }); }
function shove(b: Bout, from: { x: number; y: number }, s: Spider, d: number, pushed = true, loose = false) {
  const a = Math.atan2(s.y - from.y, s.x - from.x), v = (d * (pushed ? b.slip / s.grip : 1)) * (1 - SLIDE); s.kx = Math.cos(a) * v; s.ky = Math.sin(a) * v; s.pushed = pushed; s.loose = loose;
}
function dizzy(b: Bout, s: Spider, t: number) { set(s, 'dizzy'); s.answered = false; legs(b, s, false); s.dizzyT = t; s.z = 0; }

// ---- the leaf's shape under weight (the scene draws the same surface)
const sag = (b: Bout, s: Spider, x: number, y: number) => {
  if (s.st === 'out') return 0; const w = s.z > 0.05 ? 0.2 : 1, near = clamp(1 - inside(b.leafId, s.x, s.y) / 1.1, 0, 1);
  return -w * (0.035 + 0.17 * near) * Math.exp(-((x - s.x) ** 2 + (y - s.y) ** 2) / 1.3);
};
/** the height of the leaf at a place, bend and all */
export function leafY(b: Bout, x: number, y: number) {
  const r = Math.hypot(x, y), k = r / rim(b.leafId, Math.atan2(y, x)); if (b.leafId === 'lid') return (b.leaf.bob + b.leaf.tx * x + b.leaf.ty * y) * 0.45; // card, not leaf: it rocks, it does not bend
  const cup = b.leafId === 'keladi' ? 0.05 * r * r * (1 - 0.55 * k) : 0.05 * Math.min(1, Math.abs(x) * 1.4) - 0.13 * k ** 4;
  return cup + b.leaf.bob * (0.35 + 0.65 * k) + b.leaf.tx * x + b.leaf.ty * y + sag(b, b.you, x, y) + sag(b, b.foe, x, y);
}
function bend(b: Bout) {
  const L = b.leaf; let mx = 0, my = 0;
  for (const s of [b.you, b.foe]) if (s.st !== 'out' && s.z < 0.05) { const k = Math.hypot(s.x, s.y) / 2.6; mx += s.x * k; my += s.y * k; }
  const breeze = Math.sin(b.t * 0.021) * 0.006;
  const go = (p: number, v: number, to: number) => v + ((to - p) * 70 - v * 4.2) / TPS;
  L.vx = go(L.tx, L.vx, -mx * 0.042 + breeze); L.vy = go(L.ty, L.vy, -my * 0.042 + breeze); L.bv = go(L.bob, L.bv, 0);
  L.tx += L.vx / TPS; L.ty += L.vy / TPS; L.bob += L.bv / TPS;
}
const thump = (b: Bout, s: Spider, k: number) => { b.leaf.bv -= k; const r = Math.hypot(s.x, s.y) || 1; b.leaf.vx -= (s.x / r) * k * 0.28; b.leaf.vy -= (s.y / r) * k * 0.28; };

// ---- attacks
function launch(b: Bout, s: Spider, kind: 'tap' | 'pounce') {
  const o = other(b, s), d = dist(s, o), a = Math.atan2(o.y - s.y, o.x - s.x), mine = s === b.you;
  set(s, kind); if (mine) b.pushing = (down(o) || o.st === 'rise') && d < TAP_REACH; legs(b, s, false); s.done = false; s.over = false; s.whiff = false; s.sx = s.x; s.sy = s.y; s.face = a; s.kx = s.ky = 0;
  if (kind === 'tap') { s.fly = TAP_FLY; const go = clamp(d - TOUCH, 0.2, TAP_TRAVEL); s.tx = s.x + Math.cos(a) * go; s.ty = s.y + Math.sin(a) * go; if (mine) b.stats.taps++; }
  else { if (mine) b.stats.pounces++; s.fly = mine ? POUNCE_FLY : RIVAL_FLY; const go = clamp(d - 0.35, 0.9, POUNCE_REACH); s.tx = s.x + Math.cos(a) * go; s.ty = s.y + Math.sin(a) * go; }
  b.events.push({ e: 'jump', side: sideOf(b, s), kind });
}
const describe = (s: Spider) => (s.st === 'coil' ? 'coil' : s.guard ? 'guard' : s.st);

/** he notices what you do without looking: wasted taps and wasted big jumps */
function learn(b: Bout, by: Spider, k: number) { if (by === b.you) b.brain.habit = clamp(b.brain.habit + k * b.style.learns, -1, 1); }
/** poking at nothing tires you: a few in a row and he has to sit and puff */
function waste(b: Bout, s: Spider, k = 1) { s.whiff = true; if (s !== b.you) return; s.wind += k; if (s.wind >= TIRED + (b.teach ? 0.8 : 0)) { /* a poke more while you are learning */ s.wind = 0; dizzy(b, s, DIZZY.tired[0]); s.tired = true; b.events.push({ e: 'tired' }); } }
/** a good read warms him up, a mistake of yours cools him down */
const warm = (b: Bout, d: number) => { b.heat = clamp(b.heat + d, 0, 1); };
/** being ahead sharpens him, more so for somebody who reads well; being behind gentles him, the same for everyone */
const lead = (b: Bout) => { const d = b.you.sticks - b.foe.sticks; return d * (d > 0 ? 0.04 + 0.11 * b.heat : 0.12); };
/** how sharp he is this moment: your reading so far, and who is ahead */
export const heatOf = (b: Bout) => (b.teach ? Math.min(0.2, b.heat) : clamp(b.heat + lead(b), -0.45, 1.15) - 0.25 * Math.max(0, b.clashes - 1));
/** what a shove of his is worth */
const might = (b: Bout) => b.style.power * clamp(0.62 + 0.62 * heatOf(b), 0.5, 1.2);
function topple(b: Bout, by: Spider, s: Spider, how: 'tap' | 'pounce') {
  const on = describe(s), bluff = s === b.foe && s.guard && b.brain.bluff, seen = (s.guard ? b.brain.t : s.t) - (how === 'pounce' ? b.you.full + POUNCE_FLY : TAP_FLY), quick = on === 'dizzy' ? 0.4 : clamp((32 - seen) / 10, 0, 1); // how long you looked at it before you moved
  if (s.fed) { // a full tummy: he rolls right over and comes up on his feet, once
    s.fed = false; shove(b, by, s, SHOVE.topple); set(s, 'rise'); legs(b, s, false); s.z = 0; b.freeze = 8; b.events.push({ e: 'hit', by: sideOf(b, by), kind: 'saved', how, on, x: s.x, y: s.y }); return;
  }
  b.clashes = 0; shove(b, by, s, SHOVE.topple * (by === b.foe ? might(b) : 1), true, true); set(s, 'down'); s.over = false; legs(b, s, false); s.z = 0; by.sticks++; if (by === b.foe) warm(b, 0.17 * b.heat - 0.35); b.freeze = 9; thump(b, s, 1.5);
  if (by === b.you) { b.stats.read++; warm(b, (0.045 + 0.175 * quick) * (b.need < 7 ? 1.5 : 1) * (b.brain.told ? 0.3 : 1)); /* the short bouts have less time to find your level, and a flip on Enzo's word was his reading, not yours */ b.brain.habit *= 0.55; const L = RIVALS[b.rival].lesson; if (b.teach && (L === 'fake' ? bluff : L === 'jab' ? on === 'dizzy' : on === L)) { b.teach = false; b.events.push({ e: 'learnt' }); } }
  b.events.push({ e: 'hit', by: sideOf(b, by), kind: 'topple', how, on, bluff, x: s.x, y: s.y });
}
/** a blocked poke still drives you back a little, and from the brink it leaves you teetering */
function backUp(b: Bout, f: Spider) { const y = b.you, d = b.teach ? 0.12 : 0.16 + 0.22 * heatOf(b) + (b.temper === 1 && b.rival === 'raja' ? 0.16 : 0), q = inside(b.leafId, y.x, y.y); shove(b, f, y, Math.max(0, Math.min(d, q - BRINK - 0.02)) / b.slip * y.grip); }
function resolve(b: Bout, s: Spider, how: 'tap' | 'pounce') {
  const o = other(b, s), by = sideOf(b, s), at = { x: (s.x + o.x) / 2, y: (s.y + o.y) / 2 }, on = describe(o);
  s.done = true;
  if (o.st === 'down') { // on his back: a poke sends him sliding, and off the edge if it is near
    if (sliding(o)) return; // still sliding: the shove has nothing to push against
    shove(b, s, o, SHOVE.push * (how === 'pounce' ? 1.4 : 1) * (s === b.foe ? might(b) : 1), true, true); b.freeze = 3; b.events.push({ e: 'hit', by, kind: 'push', how, on, x: at.x, y: at.y }); return;
  }
  if (o.st === 'rise' || o.st === 'out' || o.safe > 0) { if (s === b.you && o.st !== 'out') b.wary = 44; return; } // no harm done, but he waits till you have stopped flailing
  const flying = (o.st === 'tap' || o.st === 'pounce') && !o.done, drawn = o.st === 'cock' && how === 'tap';
  if (flying || drawn) {
    shove(b, o, s, SHOVE.clash, false); shove(b, s, o, SHOVE.clash, false); const fy = s.st === 'pounce' && o.st === 'tap'; dizzy(b, s, DIZZY_CLASH + (drawn ? 24 : 0)); dizzy(b, o, DIZZY_CLASH + (fy ? 6 : 0) - (drawn ? 6 : 0)); b.freeze = 6; if (drawn) learn(b, s, 0.5); else { warm(b, -0.06); b.clashes++; } // you were only just too late, or he too early: ease off, or the two would bang heads all morning
    b.events.push({ e: 'hit', by, kind: 'clash', how, on, x: at.x, y: at.y }); return;
  }
  if (how === 'tap') {
    const sham = o === b.foe && o.st === 'coil' && b.brain.feint; // only pretending: he was waiting for that poke
    if ((o.st === 'coil' && !sham) || o.st === 'dizzy') { topple(b, s, o, how); return; }
    if (o === b.you && o.guard) backUp(b, s);
    if (o === b.you && o.guard && b.brain.next.length) { shove(b, o, s, 0.2, false); set(s, 'idle'); s.z = 0; b.brain.link = 9; b.freeze = 5; b.events.push({ e: 'hit', by, kind: 'bounce', how, on, more: true, x: at.x, y: at.y }); return; }
    if (o.guard || sham) { learn(b, s, 1); shove(b, o, s, SHOVE.bounce, false); dizzy(b, s, DIZZY.bounce[by]); if (by === 0) warm(b, -0.06); waste(b, s); b.freeze = 5; if (by === 0) b.stats.bounced++; b.events.push({ e: 'hit', by, kind: 'bounce', how, on, x: at.x, y: at.y }); return; }
    learn(b, s, 0.5); shove(b, s, o, SHOVE.neutral); shove(b, o, s, SHOVE.back, false); waste(b, s, 1.2); b.freeze = 4; // he is braced: you spring back further than he does
    if (o === b.you) { dizzy(b, o, 36); } else o.safe = 26; // caught walking by a poke, you stagger
    b.events.push({ e: 'hit', by, kind: 'shove', how, on, x: at.x, y: at.y }); return;
  }
  if (o.guard || o.st === 'dizzy') { topple(b, s, o, how); return; }
  shove(b, s, o, SHOVE.pounce); if (o.st === 'cock') set(o, 'idle'); o.safe = 20; if (o === b.foe) rest(b, 18); b.freeze = 6; s.over = true; // only a glance: the jumper lands off balance
  b.events.push({ e: 'hit', by, kind: 'shove', how, on, x: at.x, y: at.y });
}

/** where each starts, on whichever side he is */
function mark(b: Bout, s: Spider) { const w = b.foe.x >= b.you.x ? 1 : -1, k = b.leafId === 'lid' ? 0.85 : 1; return s === b.you ? { x: -1.05 * w * k, y: -0.16 } : { x: 1.05 * w * k, y: 0.2 }; }
function move(b: Bout, s: Spider) {
  s.t++; if (s.safe > 0) s.safe--; if (other(b, s).st !== 'down' && other(b, s).st !== 'out') s.wind = Math.max(0, s.wind - 1 / 360);
  const o = other(b, s);
  if (s.st === 'out') { // down on the silk, then back up over the brink
    if (b.phase !== 'fight') return; const m = mark(b, s); // and the two begin again from their marks: one fall is one stick, and no more
    if (o.st === 'idle' && s.t > 14) { const q = mark(b, o), dx = q.x - o.x, dy = q.y - o.y, d = Math.hypot(dx, dy), v = Math.min(d, 0.062); if (d > 0.01) { o.vx = (dx / d) * v; o.vy = (dy / d) * v; o.x += o.vx; o.y += o.vy; } }
    if (s.t === OUT_T - HOP_T) { s.sx = s.x; s.sy = s.y; b.events.push({ e: 'climb', side: sideOf(b, s) }); }
    if (s.t > OUT_T - HOP_T) { const k = (s.t - OUT_T + HOP_T) / HOP_T; s.x = s.sx + (m.x - s.sx) * k; s.y = s.sy + (m.y - s.sy) * k; s.z = Math.sin(k * PI) * 0.9; }
    if (s.t >= OUT_T) { s.x = m.x; s.y = m.y; s.z = 0; s.kx = s.ky = 0; set(s, 'idle'); s.safe = 20; thump(b, s, 0.8); rest(b, 16); b.events.push({ e: 'back' }); }
    return;
  }
  if (s.st === 'tap') {
    if (s.t <= s.fly) {
      const k = s.t / s.fly; if (!s.done && s === b.you) { const a = Math.atan2(o.y - s.sy, o.x - s.sx), go = clamp(Math.hypot(o.x - s.sx, o.y - s.sy) - TOUCH, 0.2, TAP_TRAVEL); s.tx = s.sx + Math.cos(a) * go; s.ty = s.sy + Math.sin(a) * go; }
      if (!s.done) { s.x = s.sx + (s.tx - s.sx) * k; s.y = s.sy + (s.ty - s.sy) * k; } s.z = Math.sin(k * PI) * 0.16;
      if (!s.done && dist(s, o) < CONTACT && o.z < 0.7) resolve(b, s, 'tap');
      if (s.st === 'tap' && s.t === s.fly) { s.z = 0; b.events.push({ e: 'land', side: sideOf(b, s), kind: 'tap', x: s.x, y: s.y, miss: !s.done }); const air = !s.done; s.done = true; thump(b, s, 0.35); if (air && !b.pushing) { learn(b, s, 0.5); waste(b, s); } }
    } else if (s.t >= s.fly + (s.whiff ? WHIFF_REST : TAP_REST)) set(s, 'idle');
  } else if (s.st === 'pounce') {
    if (s.t <= s.fly) {
      const k = s.t / s.fly;
      if (s === b.you && !s.over) { s.tx += (o.x - s.tx) * 0.05; s.ty += (o.y - s.ty) * 0.05; } // a little help on your own jump
      s.x = s.sx + (s.tx - s.sx) * k; s.y = s.sy + (s.ty - s.sy) * k; s.z = Math.sin(k * PI) * (s === b.you ? 0.85 : 0.95);
      if (k > 0.45 && !s.over && o.st === 'coil' && dist(o, { x: s.tx, y: s.ty }) < CONTACT) { // he is down low: the jump carries on over his back
        const a = Math.atan2(s.ty - s.sy, s.tx - s.sx); s.over = true; s.tx = o.x + Math.cos(a) * 1.15; s.ty = o.y + Math.sin(a) * 1.15; s.sx = (s.x - s.tx * k) / (1 - k); s.sy = (s.y - s.ty * k) / (1 - k); b.events.push({ e: 'over', side: sideOf(b, s) });
      }
      if (k > 0.6 && !s.done && !s.over && dist(s, o) < CONTACT) { // he comes down beside the other one, not through him
        const a = Math.atan2(s.y - o.y, s.x - o.x); s.tx = o.x + Math.cos(a) * TOUCH; s.ty = o.y + Math.sin(a) * TOUCH; if (k < 1) { s.sx = (s.x - s.tx * k) / (1 - k); s.sy = (s.y - s.ty * k) / (1 - k); }
        resolve(b, s, 'pounce');
      }
      if (s.st === 'pounce' && s.t === s.fly) {
        s.z = 0; thump(b, s, 1.2); const miss = !s.done; if (miss) learn(b, s, -1); b.events.push({ e: 'land', side: sideOf(b, s), kind: 'pounce', x: s.x, y: s.y, miss });
        if (miss) { const a = Math.atan2(s.ty - s.sy, s.tx - s.sx), v = 0.5 * (1 - SLIDE); s.kx = Math.cos(a) * v; s.ky = Math.sin(a) * v; s.pushed = s.loose = false; dizzy(b, s, DIZZY.miss[sideOf(b, s)]); }
      }
    } else if (s.over && s.done === false) dizzy(b, s, DIZZY.miss[sideOf(b, s)]); else if (s.t >= s.fly + POUNCE_REST) { if (s.over) dizzy(b, s, DIZZY.glance[sideOf(b, s)]); else set(s, 'idle'); }
  } else if (s.st === 'dizzy') { if (s.t >= s.dizzyT) set(s, 'idle'); }
  else if (s.st === 'down') {
    { const left = DOWN_T / s.up - s.t; if (left <= STIR && !s.over) { s.over = true; b.events.push({ e: 'stir', side: sideOf(b, s) }); } }
    if (s.t >= DOWN_T / s.up && b.phase !== 'over') { set(s, 'rise'); b.events.push({ e: 'rise', side: sideOf(b, s) }); }
    else if (s.t > 14 && b.phase === 'fight' && !sliding(s)) { const v = SCRAMBLE * s.up * Math.sign(s.x) * (Math.abs(s.x) > 0.5 ? 1 : 0); if (dist({ x: s.x - v, y: s.y }, o) > TOUCH || Math.sign(o.x - s.x) === Math.sign(s.x)) s.x -= v; } // kicking his way in from the edge
  }
  else if (s.st === 'rise') { if (s.t >= RISE_T) { set(s, 'idle'); s.safe = 24; } }

  // a shove slides, and past the edge you go over
  if (Math.abs(s.kx) + Math.abs(s.ky) > 1e-4) {
    s.x += s.kx; s.y += s.ky; s.kx *= SLIDE; s.ky *= SLIDE;
    if (s.pushed && s.z < 0.3 && b.phase === 'fight') { const q = inside(b.leafId, s.x, s.y); if (s.loose) { if (q < 0.02) { out(b, s); return; } } else if (q < 0.13 && s.st !== 'dizzy') { s.kx = s.ky = 0; dizzy(b, s, 56); s.safe = 0; b.events.push({ e: 'brink', side: sideOf(b, s) }); } } // teetering
  }
  if (grounded(s) || s.t === s.fly) {
    const lim = s.st === 'down' || (s.pushed && sliding(s)) ? 0.02 : BRINK, q = inside(b.leafId, s.x, s.y);
    if (q < lim) { const a = Math.atan2(s.y, s.x), r = rim(b.leafId, a) - lim; s.x += (Math.cos(a) * r - s.x) * 0.35; s.y += (Math.sin(a) * r - s.y) * 0.35; }
  }
}
function out(b: Bout, s: Spider) {
  set(s, 'out'); legs(b, s, false); b.freeze = 10; const o = other(b, s); o.sticks += b.edge; s.kx = s.ky = 0; b.events.push({ e: 'out', side: sideOf(b, s) }); if (o.sticks >= b.need) finish(b, sideOf(b, o), 'edge');
}
function finish(b: Bout, side: Side, how: How) {
  if (b.phase === 'over') return; b.phase = 'over'; b.phaseT = 0; b.winner = side; b.how = how; b.scale = 0.35; b.events.push({ e: 'win', side, how });
  const w = side ? b.foe : b.you; if (free(w)) { set(w, 'idle'); }
}

const sliding = (s: Spider) => Math.abs(s.kx) + Math.abs(s.ky) > 0.004;
/** how far off side-on the two would be with `s` at (x, y) */
function skew(b: Bout, s: Spider, x: number, y: number) { const o = other(b, s), gap = Math.abs(o.x - x), dy = s === b.you ? o.y - y : y - o.y; return Math.max(0, dy - LANE[1] * gap, LANE[0] * gap - dy); }
/** walk by (dx, dy), a unit direction or nothing */
function walk(b: Bout, s: Spider, dx: number, dy: number, k = 1) {
  const v = WALK * s.speed * k, m = Math.hypot(dx, dy); s.vx = s.vy = 0; if (m < 0.01) { s.still++; return; }
  const o = other(b, s); let x = s.x + (dx / Math.max(1, m)) * v, y = s.y + (dy / Math.max(1, m)) * v;
  if (o.st !== 'out' && skew(b, s, x, y) > Math.max(0.01, skew(b, s, s.x, s.y))) y = s.y; // up or down only as far as the lane allows
  const q = Math.hypot(x - o.x, y - o.y);
  if (q < PUSH && o.st === 'down') { // on his back he can be leaned on, a little at a time
    const a = Math.atan2(o.y - y, o.x - x), g = Math.min(PUSH - q, (v * NUDGE * b.slip) / o.grip); o.x += Math.cos(a) * g; o.y += Math.sin(a) * g; o.pushed = true; { const d = Math.max(q, PUSH - 0.1); x = o.x - Math.cos(a) * d; y = o.y - Math.sin(a) * d; }
    if (inside(b.leafId, o.x, o.y) < 0.05 && b.phase === 'fight') { out(b, o); }
  } else if (q < TOUCH && o.st !== 'out') { const a = Math.atan2(y - o.y, x - o.x); x = o.x + Math.cos(a) * TOUCH; y = o.y + Math.sin(a) * TOUCH; }
  if (inside(b.leafId, x, y) < BRINK && !sliding(s)) { const a = Math.atan2(y, x), r = rim(b.leafId, a) - BRINK; x = Math.cos(a) * r; y = Math.sin(a) * r; }
  s.vx = x - s.x; s.vy = y - s.y; s.x = x; s.y = y; s.still = 0;
}

// ---- you
function control(b: Bout, i: Input) {
  const s = b.you, press = i.hold && !b.wasHeld, letGo = !i.hold && b.wasHeld; b.wasHeld = i.hold;
  if (b.buffer > 0) b.buffer--; if (b.wary > 0) b.wary--;
  if (press && !free(s)) b.buffer = 14;
  if (b.foe.st === 'out') { if (s.st === 'coil') set(s, 'idle'); s.vx = s.vy = 0; b.buffer = 0; return; } // he is on his silk: you go back to your mark
  if (s.st === 'idle') {
    walk(b, s, i.mx, i.my); legs(b, s, s.still >= GUARD_AFTER);
    if (press || (b.buffer > 0 && i.hold)) { b.buffer = 0; set(s, 'coil'); legs(b, s, false); b.events.push({ e: 'coil', side: 0 }); }
    else if (b.buffer > 0) { b.buffer = 0; launch(b, s, 'tap'); }
  } else if (s.st === 'coil') {
    walk(b, s, i.mx, i.my, CREEP); if (s.t === s.full) b.events.push({ e: 'full', side: 0 });
    if (letGo || !i.hold) launch(b, s, s.t >= s.full ? 'pounce' : 'tap');
  } else { s.vx = s.vy = 0; if (s.st === 'down' && press) { s.t += WRIGGLE; b.buffer = 0; b.events.push({ e: 'wriggle', side: 0 }); } }
}

// ---- the rival
function rest(b: Bout, t: number) { const m = b.brain; m.plan = 'stroll'; m.t = 0; m.dur = t; spot(b); }
/** where he walks to: his favourite distance off, on the side he is on, a little behind you, and in from the rim */
function spot(b: Bout) { const m = b.brain, f = b.foe, y = b.you, s = f.x >= y.x ? 1 : -1, near = b.style.near * (b.leafId === 'lid' ? 0.88 : 1) + (rand(b) - 0.5) * 0.3; m.gx = y.x + s * near; m.gy = y.y + near * (0.1 + rand(b) * 0.22); const lim = rim(b.leafId, s > 0 ? 0 : PI) - 0.75; m.gx = clamp(m.gx, -lim, lim); m.gy = clamp(m.gy, -0.9, 1.1); }
/** the sharper he is, the shorter every pose and wait */
const mood = (b: Bout) => 1.12 - 0.6 * heatOf(b);
const stroll = (b: Bout) => Math.round(between(b, b.style.strollT) * (1.2 - 0.6 * heatOf(b)));
const legsUp = (b: Bout) => Math.round(between(b, b.style.guardT) * (1.08 - 0.3 * heatOf(b)));
const coilFor = (b: Bout) => Math.round(b.style.coilT * mood(b));
const down = (s: Spider) => s.st === 'down' || s.st === 'out';
function pose(b: Bout, plan: Plan) {
  const m = b.brain, st = b.style, f = b.foe; m.plan = plan; m.t = 0; m.counter = m.bluff = m.held = m.feint = m.told = false;
  if (plan === 'guard') { m.dur = legsUp(b); legs(b, f, true); b.events.push({ e: 'tell', kind: 'guard' }); }
  else if (plan === 'jab') poke(b, Math.round(st.cockT * mood(b)));
  else if (plan === 'fake') { m.plan = 'coil'; m.dur = fakeT(b); m.feint = true; set(f, 'coil'); legs(b, f, false); b.events.push({ e: 'tell', kind: 'fake' }); }
  else crouch(b, coilFor(b));
}
function think(b: Bout) {
  const m = b.brain, st = b.style, f = b.foe, y = b.you, L = RIVALS[b.rival].lesson;
  // he starts nothing out of reach, nor while you are down: every pose is one you can answer from where you stand
  if (dist(f, y) > TAP_REACH - 0.22 || down(y) || (y.st === 'rise' && rand(b) > st.chase * 0.2) || ((y.wind > 1 || b.wary > 0) && y.st !== 'dizzy')) { rest(b, 5); return; } // and while you flail about he just waits for you to tire
  m.n++; let str: Str;
  if (b.teach && L && ++b.shown > 4) b.teach = false; // he does not wait for ever
  if (b.teach && L) str = [L]; // the lesson, until you have it
  else if (m.n < st.opening.length) str = st.opening[m.n];
  else { const h = m.habit, w = st.w.map(([k, p]): [number, Str] => [k * (p[0] === 'coil' ? (h > 0 ? 1 - 0.88 * h : 1 - 2 * h) : p[0] === 'jab' ? 1 : h > 0 ? 1 + 2.4 * h : 1 + 0.6 * h), p]); let r = rand(b) * w.reduce((x, y) => x + y[0], 0); str = w[0][1]; for (const [q, p] of w) { if (r < q) { str = p; break; } r -= q; } }
  // for somebody who reads well the string goes on: he has one more thing in him
  if (!b.teach && b.rival !== 'tiger' && str[str.length - 1] === 'jab' && rand(b) < heatOf(b) - 0.3) str = [...str, 'coil'];
  m.next = str.slice(1); pose(b, str[0]);
}
/** a crouch is never too short to answer on Enzo's word while you still need him; for somebody who reads well it may be, and then he says nothing */
const leastCrouch = (b: Bout) => { const h = heatOf(b); return b.helped ? 48 : h < 0.45 ? (b.level ? 42 : 48) : 48 - 42 * (h - 0.45); };
/** down into the crouch, with a jump to follow */
function crouch(b: Bout, dur: number, counter = false) { const m = b.brain, f = b.foe; m.plan = 'coil'; m.t = 0; m.told = false; m.dur = counter ? dur : Math.round(Math.max(leastCrouch(b), dur)); m.feint = m.bluff = false; m.counter = counter; if (counter) m.next = []; set(f, 'coil'); legs(b, f, false); b.events.push({ e: 'tell', kind: 'coil', counter }); }
function poke(b: Bout, dur: number, counter = false) { const m = b.brain, f = b.foe; m.plan = 'jab'; m.t = 0; m.told = false; m.dur = dur; m.counter = counter; if (counter) m.next = []; m.feint = m.bluff = false; set(f, 'cock'); legs(b, f, false); b.events.push({ e: 'tell', kind: 'jab', counter }); }
/** how long a fake crouch lasts. In the lesson it is slow enough to look at */
const fakeT = (b: Bout) => (b.teach ? 46 : 24 + Math.floor(rand(b) * (12 + 16 * heatOf(b))));
function rival(b: Bout) {
  const m = b.brain, f = b.foe, y = b.you, st = b.style; f.vx = f.vy = 0;
  // two sticks from losing he has had enough and is quicker from there. Raja's temper turns twice, whoever is winning
  const top = Math.max(y.sticks, f.sticks), turn = b.rival === 'raja' ? b.temper < 2 && top >= (b.temper ? 6 : 3) : !b.roused && y.sticks >= b.need - 2;
  if (turn && f.st === 'idle' && !f.guard && !down(y)) {
    b.temper++; b.events.push({ e: 'angry', temper: b.temper });
    if (b.rival === 'raja') { b.angry = 104; b.style = { ...b.style, ...TEMPERS[b.temper], opening: [] }; m.n = 0; } else { b.roused = true; b.angry = 58; b.style = cross(b.style); }
  }
  if (b.angry > 0) {
    b.angry--; f.safe = Math.max(f.safe, 2); f.still++; legs(b, f, false); rest(b, 10); const q = mark(b, f);
    if (b.rival === 'raja') { if (b.angry > 60) walk(b, f, clamp((q.x - f.x) * 9, -1, 1), clamp((q.y - f.y) * 9, -1, 1), 1.3); if (b.angry === 44) { b.events.push({ e: 'stamp' }); thump(b, f, 3.2); b.freeze = 5; if (y.st === 'idle' || y.st === 'coil') { set(y, 'idle'); shove(b, f, y, Math.min(0.55, Math.max(0, inside(b.leafId, y.x, y.y) - BRINK))); } } }
    return;
  }
  if (!(f.st === 'idle' || f.st === 'coil' || f.st === 'cock')) { m.plan = 'stroll'; m.t = 0; m.dur = stroll(b); m.gx = f.x; m.gy = f.y; m.feint = m.bluff = false; if (f.st !== 'tap') { m.next = []; m.link = 0; } return; }
  if (m.link > 0) { f.still++; if (--m.link === 0) { const p = m.next.shift(); if (p && y.st !== 'down' && y.st !== 'out' && dist(f, y) < TAP_REACH - 0.1) pose(b, p); else rest(b, 12); } return; }
  if (f.st === 'idle' && (m.plan === 'coil' || m.plan === 'jab')) rest(b, 12);
  m.t++;
  if (y.st === 'coil') m.readT++; else m.readT = 0;
  // a big jump at him while he is on his feet: he runs right under it
  if (y.st === 'pounce' && y.t === 1 && f.st === 'idle' && !f.guard) { const s = Math.sign(y.x - f.x) || 1, v = 1.55 * (1 - SLIDE); f.kx = s * v; f.ky = 0; f.pushed = f.loose = false; y.over = false; y.done = false; f.safe = 16; y.tx = f.x; y.ty = f.y; b.events.push({ e: 'under' }); return; }
  // you are dizzy, off raised legs or from a missed jump: here comes the answer
  if (y.st === 'dizzy' && y.dizzyT > 30 && y.t >= 4 && y.t < 16 && !y.answered && (f.st === 'idle' || (f.st === 'coil' && m.feint)) && dist(f, y) < POUNCE_REACH) { y.answered = true; counterNow(b); if (f.st !== 'idle') return; }
  if (f.st === 'idle' && y.st === 'down' && (st.push || heatOf(b) > 0.4) && !f.guard && inside(b.leafId, y.x, y.y) < 2.1) { // you are on your back: the bold ones shove you along
    const s = Math.sign(y.x) || 1, bx = y.x - s * 1.5, dx = bx - f.x; m.plan = 'stroll'; m.t = 0; m.dur = 16; m.gx = f.x; m.gy = f.y;
    if (y.t > 16 && y.t % 24 < 2 && dist(f, y) < 2.2 && s * (y.x - f.x) > 0.6) launch(b, f, 'tap'); else if (Math.abs(dx) > 0.1 && s * (y.x - f.x) > 0) walk(b, f, Math.sign(dx), 0); return;
  }
  if (m.plan === 'stroll') {
    if (sliding(f)) { m.gx = f.x; m.gy = f.y; f.still++; return; } // finding his feet after a shove
    legs(b, f, false); const dx = m.gx - f.x, dy = m.gy - f.y, q = Math.hypot(dx, dy);
    if (q > 0.08) walk(b, f, dx / q, dy / q); else walk(b, f, 0, 0);
    // you sit down low in front of him for nothing: he may just poke you
    if (m.readT === 16 && dist(f, y) < TAP_REACH - 0.2 && !b.teach && rand(b) < st.answers) { poke(b, 24); return; }
    if (m.t >= m.dur) think(b);
  } else if (m.plan === 'guard') {
    // you have started your big jump in time: he stays up, watching you, long enough for it
    if (y.st === 'coil' && !m.held && m.t < m.dur) { m.held = true; m.dur = Math.max(m.dur, m.t + y.full + (m.told ? SLOW + HAND + 20 : 52 - 26 * heatOf(b))); }
    if (m.t >= m.dur) { legs(b, f, false); b.events.push({ e: 'relax' }); if (down(y) || y.st === 'rise') rest(b, 12); else if (m.next[0] === 'jab') { m.next.shift(); poke(b, Math.round(st.cockT * mood(b))); } else if (y.st === 'coil') poke(b, 18); else crouch(b, coilFor(b)); } // let be, she drops on you
  }
  else if (m.plan === 'coil' && m.feint) { if (f.t >= m.dur) { if (m.next[0] === 'coil') { m.next.shift(); crouch(b, coilFor(b)); return; } if (m.next[0] === 'fake') { m.next.shift(); set(f, 'idle'); m.link = 10; m.next.unshift('fake'); m.plan = 'stroll'; return; } m.feint = false; m.plan = 'guard'; m.t = 0; m.held = m.told = false; m.dur = legsUp(b); set(f, 'idle'); legs(b, f, true); m.bluff = true; b.events.push({ e: 'tell', kind: 'guard', bluff: true }); } }
  else if (m.plan === 'coil') { if (f.t >= m.dur) { if (down(y) || y.st === 'rise') { set(f, 'idle'); rest(b, 16); } else launch(b, f, y.st === 'coil' && dist(f, y) < TAP_REACH ? 'tap' : 'pounce'); } } // nobody jumps on a spider who is lying low: he pokes
  else if (m.t >= m.dur) launch(b, f, 'tap');
}
/** the answer to a mistake. In the lesson he only laughs, once: the first fake, the first bounce, cost nothing */
function counterNow(b: Bout) { const f = b.foe, y = b.you, st = b.style; if (b.teach && !b.forgiven && RIVALS[b.rival].lesson !== 'coil') { b.forgiven = true; return; } if (b.brain.link > 0) return; if (rand(b) >= (y.tired ? 0.95 : st.counter * clamp(0.55 + 0.8 * heatOf(b) + 0.5 * Math.max(0, b.brain.habit), 0.35, 1))) return; legs(b, f, false); if (st.strike.includes('poke') && dist(f, y) < TAP_REACH - 0.1 && (y.dizzyT < 50 || rand(b) < 0.5)) poke(b, 16, true); else if (y.dizzyT < 50) return; else crouch(b, 23, true); }

// ---- Enzo's calls. A call is made only if someone who does what it says, SLOW ticks after it comes up, wins by it; and it
// goes the moment its pose ends or it is too late to do it. The page draws this and the tests obey it, word for word.
export const SLOW = 27; // 450 ms
export const HAND = 8; // and what a real screen and a real finger add: a frame or two to show it, and the key going down and up
export type CallId = 'poke' | 'jump' | 'hold' | 'let' | 'wait' | 'still' | 'go' | 'push' | 'up';
export type Coach = { id: CallId | null; at: number };
export const newCoach = (): Coach => ({ id: null, at: 0 });
/** ticks until you can start something */
const ready = (s: Spider) => (s.st === 'tap' ? s.fly + (s.whiff ? WHIFF_REST : TAP_REST) - s.t : s.st === 'pounce' ? s.fly + POUNCE_REST - s.t : s.st === 'dizzy' ? s.dizzyT - s.t : s.st === 'rise' ? RISE_T - s.t : s.st === 'coil' || s.st === 'idle' ? 0 : 999);
/** what there is to say this moment, for somebody who will act `lead` ticks from now */
function advice(b: Bout, lead: number): CallId | null {
  const m = b.brain, f = b.foe, y = b.you, d = dist(f, y); if (b.phase !== 'fight' || b.angry > 0) return null;
  if (y.st === 'down') return 'up'; if (y.st === 'pounce' || (y.st === 'tap' && y.t < y.fly)) return null; /* in the air: nothing to say till you land */ const r = Math.max(lead, ready(y)), reach = d < TAP_REACH - 0.06;
  if (f.st === 'down') return (y.st === 'idle' || y.st === 'tap') && DOWN_T / f.up - f.t > r + Math.max(0, d + Math.hypot(f.kx, f.ky) / (1 - SLIDE) - 1.35) / (WALK * y.speed) + TAP_FLY + (lead < SLOW ? 1 : 20) ? 'push' : null; // time to walk up and shove
  if (y.st === 'coil') { if (!f.guard) return null; const left = m.held ? m.dur - m.t : 0; return y.t >= y.full ? (left > lead + 11 ? 'let' : null) : left > y.full - y.t + lead + 11 ? 'hold' : null; }
  if (f.st === 'coil') return m.feint ? (b.teach && y.st === 'idle' && (m.next[0] === 'coil' ? reach && Math.max(leastCrouch(b), coilFor(b)) > lead + TAP_FLY + 5 : b.style.guardT[0] > lead + 5) ? 'wait' : null) /* only if you can answer what comes after it */ : m.counter ? null : reach && m.dur - f.t > r + TAP_FLY + 3 ? 'poke' : null;
  if (f.guard) return d < POUNCE_REACH - 0.4 && m.dur - m.t > r + 3 ? 'jump' : null;
  if (f.st === 'cock') return !m.counter && y.st === 'idle' && (y.guard || m.dur - m.t > lead + GUARD_AFTER) ? 'still' : null;
  if (f.st === 'dizzy') return reach && f.dizzyT - f.t > r + TAP_FLY + 3 ? 'go' : null;
  return null;
}
/** one tick of Enzo: `wants` says which calls the player still needs */
export function coachStep(c: Coach, b: Bout, wants: (id: CallId) => boolean) {
  b.helped = wants('poke');
  const on = c.id && advice(b, 4), id = on === c.id && on ? on : null; if (id && wants(id)) return;
  let next = id ? null : advice(b, SLOW + HAND); if (next && !wants(next)) next = null; if (next !== c.id) { c.id = next; c.at = b.t; } if (next) b.brain.told = true;
}

/** one tick */
export function step(b: Bout, i: Input = IDLE) {
  b.events.length = 0; b.t++;
  for (const s of [b.you, b.foe]) { s.px = s.x; s.py = s.y; s.pz = s.z; }
  if (b.freeze > 0) { b.freeze--; if (i.hold && !b.wasHeld) b.buffer = 14; b.wasHeld = i.hold; return; }
  b.phaseT++; bend(b);
  if (b.phase === 'face') {
    b.you.still++; b.wasHeld = i.hold; b.scale = 1; legs(b, b.you, b.phaseT > 34 && b.phaseT < 84); if (b.phaseT === 50) legs(b, b.foe, true); if (b.phaseT === 92) legs(b, b.foe, false);
    if (b.phaseT >= FACE_T) { b.phase = 'fight'; b.phaseT = 0; b.events.push({ e: 'start' }); }
    return;
  }
  if (b.phase === 'fight') {
    b.stats.ticks++; control(b, i); rival(b);
    if (b.stats.ticks === b.bell) b.events.push({ e: 'bell' });
    if (b.stats.ticks >= b.bell + LAST && b.you.st !== 'out' && b.foe.st !== 'out') { b.events.push({ e: 'time' }); finish(b, b.you.sticks > b.foe.sticks ? 0 : 1, 'time'); }
    // the thing this match teaches: time leans back while he shows it, and quickens when you act
    const f = b.foe, L = RIVALS[b.rival].lesson, y = b.you, shown = b.teach && b.brain.t > 12 && !b.brain.counter && (L === 'coil' ? f.st === 'coil' : L === 'guard' ? f.guard : L === 'jab' ? f.st === 'cock' || (f.st === 'dizzy' && f.dizzyT > 40 && f.t > 6) : (f.st === 'coil' && b.brain.feint) || (f.guard && b.brain.bluff));
    b.scale = shown && y.st !== 'pounce' && y.st !== 'tap' && y.st !== 'dizzy' ? (y.st === 'coil' ? 0.75 : 0.42) : 1;
  } else { b.scale = b.phaseT < 20 ? 0.35 : 1; b.you.vx = b.you.vy = b.foe.vx = b.foe.vy = 0; b.you.still++; const w = b.winner ? b.foe : b.you; if (w.st === 'idle') legs(b, w, true); }
  move(b, b.you); move(b, b.foe); lane(b);
  // everyone who can faces the other
  for (const s of [b.you, b.foe]) if (s.st === 'idle' || s.st === 'coil' || s.st === 'cock') { const o = other(b, s); if (o.st !== 'out') s.face += clamp(angDiff(Math.atan2(o.y - s.y, o.x - s.x), s.face), -0.2, 0.2); }
  if (b.phase === 'fight') { if (b.you.sticks >= b.need) finish(b, 0, 'topple'); else if (b.foe.sticks >= b.need) finish(b, 1, 'topple'); }
}
/** Nobody stands inside anybody, and the two stay across the screen from each other: apart along x, the rival a little
 *  further off. Whoever is walking gives way first; one who is posing or on his back is moved only if nobody else can be. */
function lane(b: Bout) {
  const y = b.you, f = b.foe; if (y.z > 0.1 || f.z > 0.1 || y.st === 'out' || f.st === 'out') return;
  const s = f.x >= y.x ? 1 : -1, gap = Math.abs(f.x - y.x), dy = f.y - y.y, fixed = (q: Spider) => q.st === 'down' || q.st === 'rise' || q.st === 'coil' || q.st === 'cock' || q.guard, ky = fixed(y) && !fixed(f) ? 0 : !fixed(y) && fixed(f) ? 1 : 0.5;
  const nudge = (q: Spider, dx: number, dyy: number) => { const x = q.x + dx, yy = q.y + dyy; if (inside(b.leafId, x, yy) > 0.12 || inside(b.leafId, x, yy) > inside(b.leafId, q.x, q.y)) { q.x = x; q.y = yy; return true; } return false; };
  if (gap < TOUCH * 0.94) { const e = Math.min(0.09, TOUCH * 0.94 - gap); const a = nudge(y, -s * e * ky, 0), c = nudge(f, s * e * (1 - ky), 0); if (!a || !c) { if (!a) nudge(f, s * e, 0); else nudge(y, -s * e, 0); } }
  const lo = LANE[0] * gap, hi = LANE[1] * gap, e = dy < lo ? dy - lo : dy > hi ? dy - hi : 0; if (e) { const v = clamp(e, -0.08, 0.08), a = nudge(y, 0, v * ky), c = nudge(f, 0, -v * (1 - ky)); if (!a) nudge(f, 0, -v * ky || -v); else if (!c) nudge(y, 0, v * (1 - ky) || v); }
}

// ---- the catch: a jumping spider in the pandan leaves. The same crouch, read for the first time.
export const PERCHES: [number, number][] = [[-2.3, 0.75], [1.9, 1.35], [-0.35, 1.7], [2.35, 0.2], [-1.5, -0.1]];
export const CUP_REACH = 1.15, CUP_T = 9;
export type CatchEv = { e: 'rustle' | 'peek' | 'coil' | 'hop' | 'cup' | 'miss' | 'early' | 'caught'; x: number; y: number };
export type Catch = {
  rng: number; t: number; hx: number; hy: number; phx: number; phy: number; cup: number; wasHeld: boolean; // Dora's paws
  perch: number; from: number; st: 'rustle' | 'peek' | 'coil' | 'hop' | 'caught'; stT: number; hops: number; misses: number; events: CatchEv[]; scale: number;
};
export function newCatch(seed: number): Catch { const c: Catch = { rng: (seed >>> 0) || 1, t: 0, hx: 0, hy: -1.7, phx: 0, phy: -1.7, cup: 0, wasHeld: false, perch: 0, from: 0, st: 'rustle', stT: 0, hops: 0, misses: 0, events: [], scale: 1 }; rand(c); return c; }
export const catchAt = (c: Catch) => ({ x: PERCHES[c.perch][0], y: PERCHES[c.perch][1] });
export const coilLen = (c: Catch) => (c.hops === 0 ? 84 : 100 + Math.min(60, c.misses * 20));
export const inReach = (c: Catch) => { const p = catchAt(c); return Math.hypot(p.x - c.hx, p.y - c.hy) < CUP_REACH; };
function hop(c: Catch) { c.from = c.perch; let k = c.perch; while (k === c.perch) k = Math.floor(rand(c) * PERCHES.length); if (c.hops === 0) k = 1; if (k === c.perch) k = 2; c.perch = k; c.st = 'hop'; c.stT = 0; c.hops++; c.events.push({ e: 'hop', ...catchAt(c) }); }
export function stepCatch(c: Catch, i: Input = IDLE) {
  c.events.length = 0; c.t++; c.stT++; c.phx = c.hx; c.phy = c.hy; const press = i.hold && !c.wasHeld; c.wasHeld = i.hold;
  if (c.st === 'caught') { const p = catchAt(c); c.hx += (p.x - c.hx) * 0.2; c.hy += (p.y - c.hy) * 0.2; c.cup = Math.min(CUP_T, c.cup + 1); c.scale = 1; return; }
  const m = Math.max(1, Math.hypot(i.mx, i.my)), v = 4.2 / TPS; if (c.cup === 0) { c.hx = clamp(c.hx + (i.mx / m) * v, -3.3, 3.3); c.hy = clamp(c.hy + (i.my / m) * v, -1.8, 2.2); }
  const p = catchAt(c), d = Math.hypot(p.x - c.hx, p.y - c.hy);
  if (c.st === 'hop') { if (c.stT >= 26) { c.st = 'rustle'; c.stT = 0; c.events.push({ e: 'rustle', ...p }); } }
  else if (c.st === 'rustle') { if (c.stT % 70 === 1) c.events.push({ e: 'rustle', ...p }); if (d < (c.hops === 0 ? 2.1 : CUP_REACH)) { c.st = 'peek'; c.stT = 0; c.events.push({ e: 'peek', ...p }); } }
  else if (c.st === 'peek') { if (c.stT >= 46) { c.st = 'coil'; c.stT = 0; c.events.push({ e: 'coil', ...p }); } }
  else if (c.st === 'coil' && c.stT >= coilLen(c) && c.cup === 0) { hop(c); }
  c.scale = c.st === 'coil' && c.stT > 12 && c.hops > 0 && c.misses === 0 && c.cup === 0 && inReach(c) ? 0.55 : 1;
  // the paws shut: a crouched spider is thinking of nothing but its jump
  if (c.cup > 0) {
    c.cup++;
    if (c.cup === CUP_T) {
      const near = d < CUP_REACH && c.st !== 'hop';
      if (near && (c.st === 'coil' || c.misses >= 3)) { c.st = 'caught'; c.stT = 0; c.events.push({ e: 'caught', ...p }); return; }
      c.events.push({ e: near ? 'early' : 'miss', x: c.hx, y: c.hy }); if (near) { c.misses++; hop(c); }
    }
    if (c.cup > CUP_T + 12) c.cup = 0;
  } else if (press) { c.cup = 1; c.events.push({ e: 'cup', x: c.hx, y: c.hy }); }
}

// ---- the matchbox tray, and the save
export type Boxed = { kind: Kind; name: string; fed: boolean; wins: number };
/** `seen`: how often each thing has been read rightly or explained, so Enzo knows when to keep quiet; `flies`: in the jar */
export type Save = { seen: Record<string, number>; flies: number; /** losses in a row in this match */ tries: number; boxes: Boxed[]; pick: number; stage: number; streak: number; best: number; bouts: number; /** how well this player reads, 0 to 1 (`Bout.heat`) */ skill: number; calls: boolean; calm: boolean; muted: boolean };
export const NAMES = ['Kaya', 'Bruce', 'Satay', 'Ah Long', 'Milo', 'Rambutan', 'Ice Kachang', 'Sotong', 'Marble', 'Captain'];
export const fresh = (): Save => ({ seen: {}, flies: 0, tries: 0, boxes: [], pick: 0, stage: 0, streak: 0, best: 0, bouts: 0, skill: SKILL0, calls: true, calm: false, muted: false });
export const CHAMP = 5; // trained spiders to beat for champion of Chai Chee
export const FLIES = 3; // the jar holds this many
export const LADDER: RivalId[] = ['tiger', 'permata', 'dragon', 'wayang', 'raja'];
/** `stage` 0 is before the catch, 1 to LADDER.length the matches of the story, and past that the run */
export const inStory = (s: Save) => s.stage <= LADDER.length;
export function parseSave(raw: string | null): Save {
  try {
    const s = JSON.parse(raw ?? '') as Save; if (!s || !Array.isArray(s.boxes)) return fresh();
    const n = (v: unknown) => (Number.isFinite(v) ? Math.max(0, Math.floor(v as number)) : 0);
    const boxes = s.boxes.filter((x) => x && x.kind in KINDS).slice(0, 6).map((x) => ({ kind: x.kind, name: String(x.name ?? '').slice(0, 12) || KINDS[x.kind].label, fed: !!x.fed, wins: n(x.wins) }));
    const stage = boxes.length ? clamp(n(s.stage), 1, LADDER.length + 1) : 0;
    const seen: Record<string, number> = {}; if (s.seen && typeof s.seen === 'object') for (const [k, v] of Object.entries(s.seen).slice(0, 60)) seen[k] = n(v);
    return { seen, flies: Math.min(FLIES, n(s.flies)), tries: n(s.tries), boxes, stage, pick: Math.min(n(s.pick), Math.max(0, boxes.length - 1)), streak: n(s.streak), best: n(s.best), bouts: n(s.bouts), skill: Number.isFinite(s.skill) ? clamp(s.skill, 0, 1) : SKILL0, calls: s.calls !== false, calm: !!s.calm, muted: !!s.muted };
  } catch { return fresh(); }
}
/** the run to champion: everyone again, trained, and each time somewhere or somehow different */
export const RUN: { rival: RivalId; twist: Twist }[] = [{ rival: 'dragon', twist: 'lid' }, { rival: 'permata', twist: 'wet' }, { rival: 'tiger', twist: 'crowd' }, { rival: 'wayang', twist: 'dusk' }, { rival: 'raja', twist: 'lid' }];
export type Match = { rival: RivalId; level: number; twist: Twist | null };
/** who is waiting: the story first, then the run, better trained each time you win */
export function nextMatch(s: Save): Match {
  if (inStory(s)) return { rival: LADDER[Math.max(0, s.stage - 1)], level: 0, twist: null };
  if (s.best < CHAMP) return { ...RUN[Math.min(s.streak, RUN.length - 1)], level: s.streak + 1 };
  const k = s.streak + s.best; return { rival: RUN[k % 5].rival, twist: RUN[(k * 2 + 1) % 5].twist, level: s.streak + 2 };
}
/** how the page, and every bot, sets a match up from the save */
export const setup = (s: Save, seed: number): BoutSetup => { const box = s.boxes[s.pick]; return { seed, ...nextMatch(s), kind: box?.kind ?? 'steady', fed: !!box?.fed, teach: inStory(s) && s.calls, tries: s.tries, skill: s.skill }; };
/** what a finished bout does to the save: returns who joined, if anyone did */
export function settle(s: Save, won: boolean, heat = s.skill): { save: Save; joined: Kind | null } {
  const boxes = s.boxes.map((x, k) => (k === s.pick ? { ...x, fed: false, wins: x.wins + (won ? 1 : 0) } : x)), n: Save = { ...s, boxes, bouts: s.bouts + 1, skill: clamp(s.skill * 0.3 + heat * 0.7, 0, 0.85), tries: won ? 0 : s.tries + 1 };
  // the fly is for whoever has just lost: one for the jar each time
  if (!won) n.flies = Math.min(FLIES, s.flies + 1);
  let joined: Kind | null = null;
  if (inStory(s)) { if (won) { n.stage = s.stage + 1; if (s.stage === LADDER.length) joined = 'hasty'; } }
  else { n.streak = won ? s.streak + 1 : s.best >= CHAMP ? 0 : s.streak; /* on the way to champion a loss costs nothing; after that it is a run */ n.best = Math.max(s.best, n.streak); if (won && n.streak === 3) joined = 'stubborn'; }
  if (joined && boxes.some((x) => x.kind === joined)) joined = null;
  if (joined) boxes.push({ kind: joined, name: joined === 'hasty' ? 'Little Raja' : 'Batu', fed: false, wins: 0 });
  return { save: n, joined };
}
