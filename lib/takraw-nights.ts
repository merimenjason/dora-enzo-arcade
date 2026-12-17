// Takraw · Captain's nights: twelve short challenges at the Block 92 void deck, each from a captain already beaten,
// first to 7, with one house rule that bends the game. Break the rule and the point is theirs. Win to earn the night's
// star (and its coins, the first time only); a night can be played again for fun. Everything here is pure: the nights,
// how a rival plays one, the unlock, the star and its coins, and the save. The engine (lib/takraw-game.ts) enforces
// the rule behind `G.night`; app/takraw/nights.tsx draws the cards.
import { ALL_CLUBS, type Club, type ClubPlay } from './takraw-data.js';

/** what the rule forbids, as the engine checks it */
export type NightRule = 'noBlock' | 'drops' | 'high' | 'kuda' | 'quick' | 'single' | 'sameLane' | 'cmtLane' | 'sunback' | 'sameServe' | 'deepServe' | 'sameSet';
export interface Night {
  /** the captain's club: beating it in the story unlocks the night */
  id: string; rule: NightRule;
  /** the rule in one plain sentence, on screen all match */
  txt: string;
  /** the referee's call when the rule bites (said on court, and in the point log) */
  foul: string;
  /** the captain's line on the card: why tonight's rule */
  why: string;
  /** how the rival plays tonight, over `NIGHT.floor` and the club's own style */
  p: Partial<ClubPlay>;
}
/** a night is one game to 7: no deuce, the first to 7 takes it, and no Sepak meter, so no Gunting: the points are the
 *  rule's. `coins`: the first star's reward, once; a replay pays nothing */
export const NIGHT = { to: 7, coins: 25,
  /** the jumping-blocker night: their blocker commits this much sooner, so there is time to see him and feint */
  feintLead: .2,
  /** the least every rival plays at, at night, whatever season its club comes from (its own tricks stay: the wall, fakes,
   *  the committed blocker, power spikes): a night is a test of the rule, so the old clubs come back sharper. `spikeT`: the slowest spike */
  floor: { dig: .97, srv: .98, guess: .75, stuff: .8, err: .015, spikeT: .42, aim: .92, spd: 4.8 } };
/** in unlock order: one new thing a night, the simplest first */
export const NIGHTS: Night[] = [
  { id: 'monitor', rule: 'noBlock', txt: 'No blocking: stay down when they spike, and dig it instead.', foul: 'A block: no blocking tonight',
    why: 'My wall does the blocking tonight. Yours stays on the ground.', p: { srv: 2, dig: .95, spikeT: .6, aim: .4, err: .02 } },
  { id: 'pangolin2', rule: 'drops', txt: 'Only soft drops score: hold ↓ as you press Space on every spike.', foul: 'A hard spike: only soft drops tonight',
    why: 'Pangolins roll up soft. Tonight, so do you.', p: { srv: 1.3, dig: .995, guess: .85 } },
  { id: 'heron', rule: 'high', txt: 'High sets only: tap ↑ as the ball reaches your setter, every time.', foul: 'Not a high set: high sets only tonight',
    why: 'Herons stand tall and wait. Give your spiker the time to wait too.', p: { srv: 1.3, dig: .995, guess: .85 } },
  { id: 'siamese', rule: 'kuda', txt: 'You serve every point, and every one is a kuda: press Space again on the gold ring.', foul: 'A plain serve: kuda serves only tonight',
    why: 'In Bangkok we serve like horses kick. Tonight every serve is yours, so show me.', p: { srv: 1.6, dig: .97, spikeT: .25, aim: .6 } },
  { id: 'hawksbill', rule: 'quick', txt: 'Quick sets only: tap ↓ as the ball reaches your setter, every time.', foul: 'Not a quick set: quick sets only tonight',
    why: 'Turtles read every slow ball. Be quicker than a turtle.', p: { srv: 1.3, dig: .995, guess: .85 } },
  { id: 'sunbear', rule: 'single', txt: 'No single blocks: hold ↑ as you press Space to block with two, or stay down.', foul: 'A single block: two blockers or none tonight',
    why: 'One blocker is no match for a sun bear. Bring two.', p: { srv: 2, dig: 1, guess: .75, stuff: .6, err: 0, spikeT: .75, aim: .3, spd: 6.5 } },
  { id: 'hedgehog', rule: 'sameLane', txt: 'Never the same lane twice running: each spike goes somewhere new.', foul: 'Same lane again: their point tonight',
    why: 'My notebook writes down every lane. Give it something new.', p: { srv: 2, dig: .95, stuff: .9, spikeT: .4, aim: .6 } },
  { id: 'saola', rule: 'cmtLane', txt: 'Never into their jumping blocker: feint to the other lane while he is in the air.', foul: 'Into his block: their point tonight',
    why: 'Hanoi blockers jump first. Make them jump for nothing.', p: { srv: 1.6, stuff: .8, err: 0, spikeT: .3, aim: .92 } },
  { id: 'goldmonkey', rule: 'sunback', txt: "Dora spikes only with the sunback: press X as soon as the set goes up.", foul: "Dora's plain spike: sunbacks only tonight",
    why: 'Golden monkeys flip backwards. So does Dora, tonight.', p: { srv: 1.3, dig: .995, guess: .85 } },
  { id: 'macaw', rule: 'sameServe', txt: 'You serve every point, never the same serve twice running: mix the kuda, the curve and a plain serve.', foul: 'The same serve again: their point tonight',
    why: 'Rio never plays the same tune twice. Tonight you serve them all, so neither do you.', p: { srv: 1.6, dig: .97, spikeT: .36, aim: .6 } },
  { id: 'kangaroo', rule: 'deepServe', txt: 'You serve every point, and every serve goes deep: hold ↑ as you press Space to serve.', foul: 'A short serve: deep serves only tonight',
    why: 'Kangaroos guard the front of the court. Serve it over our heads, every time.', p: { srv: 1.2, dig: 1, spikeT: .5, aim: .6 } },
  { id: 'lynx', rule: 'sameSet', txt: 'Never the same set twice running: switch between high (↑), quick (↓) and normal.', foul: 'The same set again: their point tonight',
    why: 'I read every habit. Tonight, have none.', p: { srv: 1.6, dig: .97, guess: .85 } },
];
export const nightOf = (id: string) => NIGHTS.find((n) => n.id === id);
export const nightClubOf = (n: Night) => ALL_CLUBS.find((c) => c.id === n.id)!;
/** the first night opens with the first captain beaten; each one with its own captain */
export const NIGHTS_OPEN = NIGHTS[0].id;
export const nightOpen = (beaten: Record<string, boolean>, id: string) => !!nightOf(id) && !!beaten[id];
export const nightsOpen = (beaten: Record<string, boolean>) => !!beaten[NIGHTS_OPEN];
/** the club as it plays its night: its own style, at night strength, and the rule as its twist */
export function nightClub(c: Club, n: Night): Club {
  const f = NIGHT.floor, p = c.p;
  return { ...c, sets: undefined, quick: undefined, twist: n.txt, p: { ...p, dig: Math.max(p.dig, f.dig), srv: Math.max(p.srv, f.srv), guess: Math.max(p.guess, f.guess), stuff: Math.max(p.stuff, f.stuff),
    err: Math.min(p.err, f.err), spikeT: Math.min(p.spikeT, f.spikeT), aim: Math.max(p.aim, f.aim), spd: Math.max(p.spd, f.spd), ...n.p } };
}

/* ---------- the save ---------- */
/** `stars`: the nights won, by club id; `told`: the first night's screen explained */
export interface NightsSave { stars: string[]; told: boolean }
export const freshNights = (): NightsSave => ({ stars: [], told: false });
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
/** read field by field: unknown nights and repeats are dropped */
export function parseNights(v: unknown): NightsSave | undefined {
  if (!isObj(v)) return undefined;
  const d = freshNights(); d.told = v.told === true;
  if (Array.isArray(v.stars)) for (const s of v.stars) if (typeof s === 'string' && nightOf(s) && !d.stars.includes(s)) d.stars.push(s);
  return d;
}
/** a night played: a win is its star, and the first star pays `NIGHT.coins` once */
export interface NightBook { star: boolean; first: boolean; coins: number; all: boolean }
export function bookNight(d: NightsSave, id: string, won: boolean): NightBook {
  const first = won && !d.stars.includes(id); if (first) d.stars.push(id);
  return { star: won, first, coins: first ? NIGHT.coins : 0, all: first && d.stars.length === NIGHTS.length };
}
/** the serving nights: we serve every point, so the rule comes up every rally */
export const NIGHT_SERVE: NightRule[] = ['kuda', 'sameServe', 'deepServe'];
/** the lanes and serves, as the rule strip names them */
export const LANE_NAME = ['left', 'middle', 'right'];
/** each rule's short name, for the night's card in the list */
export const RULE_NAME: Record<NightRule, string> = {
  noBlock: 'No blocking', drops: 'Soft drops only', high: 'High sets only', kuda: 'Kuda serves only', quick: 'Quick sets only', single: 'No single blocks',
  sameLane: 'A new lane every spike', cmtLane: 'Beat the jumping blocker', sunback: 'Dora spikes with the sunback', sameServe: 'A new serve every time', deepServe: 'Deep serves only', sameSet: 'A new set every time',
};
