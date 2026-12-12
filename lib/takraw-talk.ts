// Uncle Lim between the points (12-12-2026): what he says while a serve is set up. Every line here has a recorded clip
// in public/takraw/voice/ (Gemini TTS: Uncle Lim is the Puck voice, Auntie Rosnah the Sulafat voice), named by its key,
// and the engine picks lines by counters, never the dice. Made from ~/arcade-protos/takraw-talk/talk.py, which also
// recorded them: change a line there, re-record it, then copy it here.

const V = (id: string) => `/takraw/voice/${id}.mp3`;
export interface Talk { line: string; clips: string[] }
const one = (id: string, line: string): Talk => ({ line, clips: [V(id)] });

/** a run of points, a comeback, a big lead: the key says when (see `momentum` in the engine) */
export type MoKind = 'run3' | 'run5' | 'them3' | 'level' | 'ahead' | 'pull' | 'behind';
const MO_TXT: Record<MoKind, string[]> = {"run3": ["Three in a row for Toa Payoh.", "Three straight. Their bench is very quiet now."], "run5": ["Five in a row! Somebody call a time-out for them!", "Five straight points. Toa Payoh cannot miss tonight."], "them3": ["Three in a row against us. Breathe, Toa Payoh.", "Three straight for them. Need one point to stop the bleeding."], "level": ["All square again! They came all the way back!", "Level! Who says Toa Payoh give up?"], "ahead": ["And now Toa Payoh are in front! From behind, you know!"], "pull": ["Toa Payoh pulling away. Six points clear now."], "behind": ["Six behind. Still a long way to go. Slowly, slowly."]};
export const MOMENTUM = Object.fromEntries(Object.entries(MO_TXT).map(([k, a]) => [k, a.map((t, i) => one(`t-${k}-${i}`, t))])) as Record<MoKind, Talk[]>;

/** a match stat reaching a count (`gunting-2`: the second Gunting), the longest rally reaching 15, and the coach's
 *  challenge two or one short (`ch-2`, `ch-1`) */
const STAT_TXT: Record<string, string> = {"gunting-2": "That's two Gunting kicks tonight. Her knees are fine, don't worry.", "gunting-3": "Gunting number three! The physio is getting nervous.", "sunbacks-2": "Second sunback tonight. She doesn't even look where she's kicking.", "stuffs-3": "Third block tonight. Dora's feet are like a gate.", "stuffs-5": "Five blocks! Their spikers are checking their shoes.", "aces-3": "Third ace tonight. That serve got legs.", "aces-5": "Five aces! They still haven't found the serve.", "drops-3": "Third soft drop. So polite, and so cruel.", "kills-5": "Five kills already. Dora is warming up.", "kills-10": "Ten kills! Somebody give Dora a drink.", "perfect-15": "Fifteen perfect touches. Clean, clean, clean.", "longest-15": "Fifteen touches in that rally! My neck is tired.", "ch-2": "Two more for the coach's challenge.", "ch-1": "One more, and the coach's challenge is done!"};
export const STAT_TALK = Object.fromEntries(Object.entries(STAT_TXT).map(([k, t]) => [k, one(`t-${k}`, t)])) as Record<string, Talk>;

/** two lines about each club, by its base id (a season-two club shares its season-one lines) */
const CLUB_TXT: Record<string, string[]> = {"monitor": ["Pak Biawak's boys are tall like lamp posts. Corners, Toa Payoh, corners.", "The Monitors came from Sungei Buloh. Very patient, like waiting for a fish."], "otter": ["The Bishan Otters always come as a family. Even the aunties in the stands are otters.", "Zouk says any otter can hit. Watch the red lane, not the faces."], "macaque": ["Kopi-O's monkeys love to pretend. Don't jump at the first look.", "The Macaques once stole a whole packet of nasi lemak from the bench. Today they want points."], "hornbill": ["Uncle Ubin took the bumboat over this morning, you know.", "The Hornbills head the ball. Big beak, no problem."], "mousedeer": ["Kancil's team is small, but very fast. Commit late!", "The Mousedeer cannot reach a perfect spike. Hit it hard and high."], "pangolin": ["Tenggiling's Pangolins curl up and dig anything. Patience, Toa Payoh.", "You hit a pangolin, it just rolls. Need the Gunting for this one."], "gecko": ["The Tokay Geckos flew in from Bangkok. Sticky feet, sticky blocks.", "Tukae has won this league before. He is not here to make friends."], "boar": ["Taring's Wild Boars only know one direction: forward.", "Pasir Ris boys. They charge down the middle, so go round them."], "colugo": ["Kubung's Colugos glide in from MacRitchie. The ball floats, then it drops.", "A colugo serve takes the scenic route. Get under it early."], "heron": ["The Changi Herons stand like statues, then, bang!", "Bangau has the longest legs in the cup. He digs from the next court."], "tarsier": ["The Tarsiers came all the way from Bohol. Those eyes see everything.", "Mamag's team is tiny. A perfect spike goes right over the block."], "tiger": ["Pak Belang's Tigers, from Kuala Lumpur. Either one can pounce.", "Stand in the red lane early. Tigers do not wait."], "orangutan": ["Tuai's arms reach from one post to the other. Quick sets, Toa Payoh!", "The Orangutans walk slowly, but at the net, wah, they are everywhere."], "siamese": ["The Bangkok Siamese. Takraw is their home game, and they know it.", "Wichien has seen every trick. Toa Payoh need a new one."]};
export const CLUB_TALK = Object.fromEntries(Object.entries(CLUB_TXT).map(([k, a]) => [k, a.map((t, i) => one(`c-${k}-${i}`, t))])) as Record<string, Talk[]>;

/** a little local colour for each court */
const COLOUR_TXT: Record<string, string[]> = {"home": ["The kopi from the Lorong 1 stall is going round the stands.", "If the ball goes out, it might roll all the way to the dragon playground."], "voiddeck": ["Rain coming in sideways at Block 92. The ball is heavy tonight.", "The aunty on the fourth floor is watching from her window."], "hall": ["Careful, the school hall roof is low. The ceiling fans also want to play.", "The exam timetable is still on the noticeboard. Nobody's looking."], "stadium": ["A full house at the Indoor Stadium. My first time up here, you know.", "Live on TV tonight. Wave to your mother, Toa Payoh."], "kuching": ["Wooden roof, wooden floor. This Kuching hall sounds like a drum.", "The whole kampung came out tonight. Some brought their dinner."], "bangkok": ["The Bangkok crowd knows every kick. Very hard to impress them.", "Nimibutr Stadium is rocking. Even the drummers are sweating."]};
export const COLOUR = Object.fromEntries(Object.entries(COLOUR_TXT).map(([k, a]) => [k, a.map((t, i) => one(`v-${k}-${i}`, t))])) as Record<string, Talk[]>;

/** Uncle Lim and Auntie Rosnah: his line, then her answer, played back to back */
const BANTER_TXT: [string, string][] = [["Rosnah, you brought the kueh again?", "Only for the winners, Uncle Lim. So far, Toa Payoh."], ["Dora is jumping very high tonight.", "New shoes. I saw the box at the void deck."], ["Enzo hardly says anything on court.", "He talks with the ball. Better than you, Lim."], ["In my time, the ball was rattan, you know.", "In your time, the ball also dropped more, Lim."], ["The fans are very loud tonight.", "My mother is here. She counts as ten fans."], ["Should we call a time-out?", "We are commentators, Lim. We cannot call anything."], ["Rosnah, who are you supporting?", "I am neutral. Go Toa Payoh!"], ["My knee also wants to play.", "Your knee wants to go home, Lim."]];
export const BANTER: Talk[] = BANTER_TXT.map(([l, r], i) => ({ line: `${l} / ${r}`, clips: [V(`b-${i}-lim`), V(`b-${i}-ros`)] }));

/** the score, server first: two clips (`n-a-<n>`, said as if more follows, then `n-b-<n>`), or one for a tie (`n-all-<n>`) */
const NUM = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen',
  'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty', 'twenty-one', 'twenty-two', 'twenty-three', 'twenty-four', 'twenty-five'];
export function scoreTalk(server: number, other: number): Talk | null {
  if (server === other) return server >= 1 && server <= 24 ? { line: `${NUM[server]} all`, clips: [V(`n-all-${server}`)] } : null;
  if (server > 25 || other > 25) return null;
  return { line: `${NUM[server]}, ${NUM[other]}`, clips: [V(`n-a-${server}`), V(`n-b-${other}`)] };
}

/** every clip a match can play from this file, for preloading and the tests */
export const TALK_CLIPS: string[] = [...new Set([
  ...Object.values(MOMENTUM).flat(), ...Object.values(STAT_TALK), ...Object.values(CLUB_TALK).flat(), ...Object.values(COLOUR).flat(), ...BANTER,
].flatMap((t) => t.clips).concat(
  NUM.map((_, i) => V(`n-a-${i}`)), NUM.map((_, i) => V(`n-b-${i}`)), NUM.slice(1, 25).map((_, i) => V(`n-all-${i + 1}`))))];
