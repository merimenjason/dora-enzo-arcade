// Skyline Guardians, Marina Bay Lights: the fireworks show over the bay in Free Flight's night sky. The rules live here and
// in FreeFlight (lib/skyline-free.ts: tickShow), deterministic and on their own seeded stream, so a day flight draws nothing
// from it and plays exactly as before. The scene draws what the engine says: the barges, the hijackers, the light-trail
// hoops, and a burst for every `burst` event; the page announces each step.
//
// A show: about 20 s after night falls (then about every 3 minutes after one ends), the bay announces the fireworks and
// SwarmCo drones head for the three launch barges. Over the bay they settle on the barges and start to hijack them: each
// barge's meter fills while drones are on it, and a full meter loses that barge's fireworks. Blast the drones off. Then the
// show starts, and a ring course of light hoops (the light trail) winds through the bursts: each hoop sets off a burst over
// it. Then the finale: every saved barge fires at once, a big burst frames the skyline, and the camera holds a photo for
// 3 s while the HUD fades. Stars for each saved barge and each hoop; the first show finished unlocks the Marina lights paint.

/** a launch barge, moored in the bay: where it floats (the deck is at y 1.2) */
export interface Barge { x: number; z: number; name: string }
export const BARGES: Barge[] = [
  { x: -24, z: -14, name: 'the Esplanade barge' },
  { x: 18, z: -26, name: 'the Helix barge' },
  { x: 8, z: 26, name: 'the Merlion barge' },
];
export const BARGE_DECK = 1.2, BARGE_HALF = { x: 7, z: 4 };
/** the light trail: hoops over the bay, round and through the bursts (as a course's, flown in order) */
export const TRAIL: [number, number, number][] = [[-44, 20, 4], [-22, 26, -32], [14, 32, -44], [44, 28, -12], [36, 24, 30], [0, 22, 44], [-30, 26, 26]];
/** the bay's middle, where the barges' bursts go up and the photo looks */
export const SHOW_AT = { x: 0, y: 46, z: 0 };
export const SHOW = {
  /** ticks after night falls to the first show, and between one show ending and the next starting */
  first: 20 * 60, every: 180 * 60,
  /** the call (the drones on their way): ends when the hero is this close to the bay's middle (but not before callMin, so
   *  the announcement can be read), or after callMax */
  near: 110, callMin: 4 * 60, callMax: 45 * 60,
  /** hijackers on each barge, their hit points, and how long a barge's meter takes to fill (help on / off) */
  per: { assist: 2, strict: 3 }, hp: 2, hijack: { assist: 50 * 60, strict: 35 * 60 },
  /** the light trail: how long each hoop waits before the show moves on without it */
  hoopWait: 20 * 60,
  /** the finale, then the photo hold (3 s) */
  finale: 6 * 60, photo: 3 * 60,
  /** stars: each saved barge, each hoop, and a bonus for saving every barge */
  starsBarge: 2, starsHoop: 1, starsAll: 3,
};
export type ShowPhase = 'wait' | 'call' | 'barges' | 'trail' | 'finale' | 'photo';
export interface Show {
  phase: ShowPhase; t: number;
  /** ticks until the next show (in 'wait'); shows finished on this flight */
  next: number; n: number;
  /** each barge: its hijack meter (ticks), lost to the drones, and its hijackers' drone ids */
  barges: { held: number; lost: boolean; saved: boolean; ids: number[] }[];
  /** the light trail: the next hoop, and ticks since the last one */
  hoop: number; since: number; hoops: number;
  /** stars won so far this show */
  stars: number;
}
export const freshShow = (): Show => ({ phase: 'wait', t: 0, next: SHOW.first, n: 0, barges: BARGES.map(() => ({ held: 0, lost: false, saved: false, ids: [] })), hoop: 0, since: 0, hoops: 0, stars: 0 });
/** the burst kinds (cells of the fireworks atlas, row by row): peony gold, chrysanthemum pink, peony teal, willow gold,
 *  ring violet, crossette lime, strobe white, palm red */
export const BURSTS = 8;
/** the most stars a show can give */
export const SHOW_MAX = BARGES.length * SHOW.starsBarge + TRAIL.length * SHOW.starsHoop + SHOW.starsAll;
