// Takraw: everything that is content, not engine. Ported verbatim from the prototype's data.js.
/** `best`: when to pick them, for the Teammate tab ("Pick when …"); `filter`: optional CSS filter for portrait tinting until custom art lands */
export interface Mate { id: string; name: string; kind: string; spr: string; img: string; hm: number; perk: string; train: string; best?: string; filter?: string }
/** `look` is the kit Dora and Enzo wear on court with these shoes (their sprites `dora-<look>-<pose>`); '' is the
 *  training kit, the plain sprites. `kit` says what the look adds, under the shoes in the shop */
export interface Shoe { n: string; cost: number; img: string; txt: string; spd: number; jump: number; look: Look; kit: string;
  /** side-grades, bought apart from the Bata–Asics–Mizuno ladder: 'mizuno' opens once Mizuno is owned, 'pro' with the
   *  end-game kit (the night league won), 'asia' after the Asian Games, 'tour' after the World Tour, 'olympic' after the Olympic Exhibition */
  side?: 'mizuno' | 'pro' | 'asia' | 'tour' | 'olympic';
  /** the perfect spot on every kick, times this */
  perf?: number;
  /** extra reach on digs, in metres */
  dig?: number;
  /** extra width for Dora's block, in metres */
  block?: number;
  /** the rivals' odds of digging our spikes, times this */
  kill?: number;
  /** extra feint window lead, in seconds */
  feint?: number;
  /** multiplier on Sepak meter gain per perfect touch */
  meter?: number;
  /** optional CSS filter for shop icon / preview tinting until custom shoe art lands */
  filter?: string }
export type Look = '' | 'club' | 'pro' | 'nanyang' | 'adidas' | 'vans' | 'feiyue' | 'onitsuka' | 'lining' | 'nike';
export type UpgradeId = 'knees' | 'tape' | 'ball' | 'sleeves' | 'drink' | 'balm' | 'milo' | 'band' | 'leds' | 'stand' | 'stall' | 'pads' | 'gloves' | 'clipboard' | 'patches' | 'watch' | 'towel' | 'gym' | 'physio' | 'bus' | 'oakley' | 'icebox' | 'chalk' | 'tablet' | 'socks' | 'icebath' | 'trophy';
/** costs has one entry a level; levels from `pro` on open only once the night league is won (the Geckos beaten).
 *  `opens: 'cup'` keeps the whole item shut until the cup final is won (the Herons beaten), and `group` puts it under
 *  its own heading in the shop; any other `opens` is a club to beat first (the diving pads: the invitational final),
 *  with `note` on the locked card. Levels from `gold` on (the gold levels 6 and 7) open once the King's Cup is won (the
 *  Elephants beaten); levels from `plat` on (platinum levels 8 and 9) open once the Asian Games are won (the Snow Monkeys
 *  beaten). `group` 'bag' is the match-day bag and 'club' the clubhouse */
export interface Upgrade { id: UpgradeId; n: string; img: string; costs: number[]; pro: number; txt: string; opens?: string; note?: string; group?: 'home' | 'bag' | 'club'; gold?: number; plat?: number; filter?: string }
export interface ClubPlay { dig: number; srv: number; guess: number; midWall?: boolean; stuff: number; err: number; drop: number; spikeT: number; aim: number; spd: number;
  twoHitters?: boolean; fake?: number; srvWeakPerfect?: boolean; header?: boolean; steep?: boolean; shortBlock?: boolean; retarget?: boolean;
  /** season six's power spikes: a single block stuffs them only this often (else half); a double block as usual */
  power?: number;
  /** season eight's greedy blockers: as soon as Dora (or Enzo) calls a spike, the blocker nearest the lane it is shaped
   *  for jumps there early (see `FEINT` in the engine), and a spike into that lane is blocked unless the feint switches it */
  commit?: boolean }
/** season nine's clubs change their style between sets: `sets[0]` is how they play set two, `sets[1]` a third set (set
 *  one is `p`; with no `sets[1]` a third set is played like set one), and `txt` is what the ticker says at the break */
export interface ClubSet { p: ClubPlay; txt: string }
export interface Club { id: string; name: string; short: string; spr: string; hm: number; col: string; cap: string; capImg: string; capFilter?: string; twist: string; p: ClubPlay; sets?: ClubSet[];
  /** a club with `sets` plays only its set-one style in a game to 21 (Quick match, the daily): this twist says just that */
  quick?: string }
export type Who = 'coach' | 'cap' | 'duo' | 'tukae' | 'wichien' | 'batu' | 'haneul' | 'henning' | 'bima' | 'kenji' | 'rafael' | 'juma';
export type Line = [Who, string];
export interface Chapter { title: string; intro: Line[]; win: Line[]; lose: Line[] }
export interface Drill { id: 'recv' | 'move' | 'spike' | 'aim' | 'set' | 'block' | 'serve'; title: string; goal: number; txt: string }
/** one rule per action, worded the same everywhere: the footer, the drills, the calls, Uncle Lim, the coach's challenges,
 *  the daily goals and docs/takraw.md. Each says what to press and when, as the engine reads it */
export const HINT = {
  /** the set (second touch): an arrow pressed once the setter's feet plant, held or let go, picks it */
  set: 'tap ↑ as the ball reaches your setter for a high set, ↓ for a quick set',
  high: 'tap ↑ as the ball reaches your setter',
  quick: 'tap ↓ as the ball reaches your setter',
  /** the spike: in the ring under the set the arrows only aim, so holding one never runs the spiker away */
  aim: 'hold ← or → as you press Space to spike',
  drop: 'hold ↓ as you press Space to spike',
  block: 'move Dora into the red lane, then press Space as the lane by the net turns gold',
  /** the kuda serve (season four): a second Space after the toss, while the serve ring is gold */
  kuda: 'after the toss, press Space again while the serve ring is gold',
  /** the dive save (season five): a rival spike out of everyone's reach shows a dashed ring; Space once it lights up blue */
  dive: 'when their spike lands out of reach, press Space as the ring lights up blue',
  /** the double block (season six): hold ↑ as Space blocks, and the teammate jumps beside Dora */
  dblock: 'hold ↑ as you press Space on the gold lane, and your teammate jumps with Dora',
  /** the timeout (season seven): T or the on-screen button, once a match */
  timeout: 'press T or the Timeout button, once a match',
  /** the feint (season eight): after Space calls the spike, ← or → while their blocker is in the air */
  feint: 'call the spike with Space, and when a cyan arrow flashes over their blocker, tap the other arrow, the one it shows, to switch lanes',
  /** the sub (season nine): B, a gamepad shoulder button, or the on-screen button any time, once a set; it takes effect from the next rally */
  sub: 'press B, or the Sub button, once a set: your bench teammate comes on from the next rally',
  /** the curve serve (season ten): after the toss, press C while the serve ring is gold */
  curve: 'after the toss, press C while the serve ring is gold for a bending curve serve',
  /** the quick counter (season eleven): after a perfect dig or dive save, spike on that rally for an instant counter */
  counter: 'after a perfect dig or dive save, spike on that rally for a fast quick counter',
  /** captain's rally (season twelve): once a match, press R or the Rally button */
  rally: 'press R or the Rally button, once a match, to fire up the whole squad',
};
export type CallKind = 'kill' | 'gunting' | 'sunback' | 'ace' | 'stuff' | 'drop' | 'lost' | 'err' | 'rally' | 'deuce' | 'match' | 'kuda' | 'dive' | 'dblock' | 'timeout' | 'feint' | 'sub';

export const MATES: Mate[] = [
 {id:'tupai', name:'Tupai', kind:'Plantain squirrel', spr:'squirrel', img:'/takraw/mate-squirrel.webp', hm:1.2,
  perk:'Sharp server: perfect serves are much harder to return.', train:'Each level: perfect serves come more often and are harder still to return. Gold levels 6 and 7: harder to return only.', best:'you want cheap points from your serve.'},
 {id:'kopi', name:'Kopi', kind:'Sugar glider', spr:'glider', img:'/takraw/mate-glider.webp', hm:1.15,
  perk:'Glides along the net: Dora’s block reaches much wider.', train:'Each level: Dora’s block reaches wider again.', best:'their spikes get past Dora at the net.'},
 {id:'mochi', name:'Mochi', kind:'Syrian hamster', spr:'hamster', img:'/takraw/mate-hamster.webp', hm:1.0,
  perk:'Low and quick: a bigger perfect spot for digging spikes.', train:'Each level: an even bigger perfect spot on digs.', best:'their spikes keep landing on your side.'},
 {id:'lulu', name:'Lulu', kind:'Degu', spr:'degu', img:'/takraw/mate-degu.webp', hm:1.15,
  perk:'Our chinchillas’ cousin: Enzo’s sets land right on Dora’s spot.', train:'Each level: Enzo’s sets miss Dora’s spot even less.', best:'Dora keeps missing the ring under the set.'},
 {id:'boon', name:'Ah Boon', kind:'Capybara', spr:'capy', img:'/takraw/mate-capy.webp', hm:1.5,
  perk:'Big and calm: Dora’s block reaches wider, but the team runs a little slower.', train:'Each level: a wider block, and (to level 3) the team slows down less.', best:'you block well but need a wider wall.'}];

export const SHOES: Shoe[] = [
 {n:'Bata canvas shoes', cost:0, img:'/takraw/shoe1.webp', txt:'The school-shoe classic. Where everyone starts.', spd:0, jump:0, look:'', kit:'Training kit on court: the team jersey and socks.'},
 {n:'Asics court shoes', cost:30, img:'/takraw/shoe2.webp', txt:'Run 10% faster and jump higher.', spd:.45, jump:.35, look:'club', kit:'Club kit on court: Asics, knee guards and ankle tape.'},
 {n:'Mizuno court shoes', cost:70, img:'/takraw/shoe3.webp', txt:'Run 20% faster and jump high.', spd:.9, jump:.7, look:'pro', kit:'Pro kit on court: Mizuno, knee guards, tape and sleeves.'},
 // side-grades (11-12-2026): none is better than Mizuno at everything, each is better at one thing
 {n:'Nanyang 205-S', cost:80, img:'/takraw/shoe4.webp', txt:'The Thai takraw canvas. Run 30% faster, but a smaller perfect spot.', spd:1.3, jump:.35, look:'nanyang', side:'mizuno', perf:.88,
  kit:'Nanyang kit on court: the green-soled canvas.'},
 {n:'Adidas court shoes', cost:110, img:'/takraw/shoe5.webp', txt:'Springy. Jump highest: Dora\'s block reaches wider. Run only 10% faster.', spd:.45, jump:1, look:'adidas', side:'pro', block:.3,
  kit:'Adidas kit on court: red Adidas and striped black sleeves.'},
 {n:'Vans Old Skool', cost:110, img:'/takraw/shoe6.webp', txt:'Flat and firm. Your spikes are harder to dig. Run only 10% faster.', spd:.45, jump:.5, look:'vans', side:'pro', kill:.7,
  kit:'Vans kit on court: black-and-white Old Skools.'},
 // championship side-grades (seasons 10–12): open after the Asian Games, World Tour, and Olympic Exhibition
 {n:'Feiyue Classic', cost:160, img:'/takraw/shoe4.webp', filter:'hue-rotate(-25deg) saturate(1.4) brightness(1.08)', txt:'Featherweight martial-arts canvas. Fast feet and a wider feint window against greedy blockers.', spd:1.15, jump:.55, look:'feiyue', side:'asia', feint:.14,
  kit:'Feiyue kit on court: crisp white canvas with red trim.'},
 {n:'Onitsuka Tiger Mexico 66', cost:190, img:'/takraw/shoe2.webp', filter:'hue-rotate(30deg) saturate(1.7) brightness(1.06)', txt:'Retro Japanese runner. Perfect touches charge the Sepak meter 22% faster.', spd:.95, jump:.75, look:'onitsuka', side:'asia', meter:1.22,
  kit:'Onitsuka kit on court: gold-and-navy Tiger stripes.'},
 {n:'Li-Ning Ranger Pro', cost:230, img:'/takraw/shoe5.webp', filter:'hue-rotate(-145deg) saturate(1.55) brightness(1.04)', txt:'World Tour court shoe. Longer dig reach and a wider block at the net.', spd:.9, jump:1, look:'lining', side:'tour', dig:.25, block:.2,
  kit:'Li-Ning kit on court: crimson-and-gold Tour armour.'},
 {n:'Nike Air Zoom Hyperace', cost:280, img:'/takraw/shoe3.webp', filter:'hue-rotate(175deg) saturate(1.7) brightness(1.08)', txt:'Olympic championship shoe. Explosive pace, sharper perfect spots, and spikes harder to dig.', spd:1.25, jump:1, look:'nike', side:'olympic', perf:1.08, kill:.78,
  kit:'Hyperace kit on court: midnight-and-volt championship shoes.'}];
/** the shoes bought in order (Bata, Asics, Mizuno); `shoes` in the save counts along these, and the side-grades after
 *  them are owned one by one (`pairs`) */
export const LADDER = 3;
/** the kit looks Dora and Enzo have custom painted sprite files for on disk */
export const LOOKS: Look[] = ['club', 'pro', 'nanyang', 'adidas', 'vans'];
/** Side-grade shoes use painted kits with a distinct court ring. */
export const STYLED_LOOKS: Partial<Record<Look, { base: Look; accent: string }>> = {
  feiyue: { base: 'nanyang', accent: '#ff5252' },
  onitsuka: { base: 'pro', accent: '#ffd34d' },
  lining: { base: 'adidas', accent: '#ff3d5a' },
  nike: { base: 'pro', accent: '#7cf7ff' },
};
/** season 10–12 clubs still drawn with another club's paintings, until their own are finished */
export const SPR_STYLE: Record<string, { base: string; filter?: string }> = {
  // Season 10 rivals (ISTAF World Tour)
  rooster: { base: 'junglefowl' },
  bison: { base: 'gaur' },
  // Season 11 rivals (Olympic Exhibition)
  eagle: { base: 'heron' },
  // Season 12 rivals (World Legends Homecoming)
  dragon: { base: 'komodo' },
  garuda: { base: 'peacock' },
  phoenix: { base: 'goldmonkey' },
  worldxi: { base: 'elephant' },
};
/** the owned items that sit by the bench on court, from the side panel's own paintings */
export const PROPS: UpgradeId[] = ['drink', 'balm', 'milo'];

export const UPGRADES: Upgrade[] = [
 {id:'knees', n:'McDavid knee guards', img:'/takraw/knee.webp', costs:[15,30,50,70,100,140,180,240,310], pro:3, gold:5, plat:7, txt:'Each level: a bigger perfect spot and longer reach on digs. Gold & platinum levels: longer reach only.'},
 {id:'tape', n:'Mueller ankle tape', img:'/takraw/tape.webp', costs:[10,25,45,60,90], pro:3, txt:'Each level: a bigger perfect spot on every kick.'},
 {id:'ball', n:'Marathon competition ball', img:'/takraw/ballpro.webp', costs:[20,40,70,80,120,170,220,290,370], pro:3, gold:5, plat:7, txt:'Each level: spikes fly faster and the Sepak meter fills sooner.'},
 {id:'sleeves', n:'Under Armour compression sleeves', img:'/takraw/sleeves.webp', costs:[15,35,60,70,110,150,190,250,320], pro:3, gold:5, plat:7, txt:'Each level: Dora\'s block reaches wider.'},
 {id:'drink', n:'100PLUS isotonic drink', img:'/takraw/drink.webp', costs:[12,30,55,65,95,130,170,230,300], pro:3, gold:5, plat:7, txt:'Each level: the Sepak meter starts every match a little fuller.'},
 {id:'balm', n:'Tiger Balm Red', img:'/takraw/balm.webp', costs:[30,60,90], pro:0, txt:'Each level: while you are behind, a bigger perfect spot on every kick.'},
 {id:'milo', n:'MILO tin', img:'/takraw/milo.webp', costs:[40,70,100], pro:0, txt:'Each level: after a Gunting, the Sepak meter keeps more of its fill.'},
 {id:'band', n:'Nike headband', img:'/takraw/band.webp', costs:[30,55,85], pro:0, txt:'Each level: your serves come off perfect more often.'},
 // the Toa Payoh CC home court upgrades, once the cup is won: each is x1 or +0 at level 0, so nothing changes until bought
 {id:'leds', n:'LED court lights', img:'/takraw/leds.webp', costs:[60,100,150], pro:0, opens:'cup', group:'home', txt:'Each level: at home, every perfect spot 4% bigger.'},
 {id:'stand', n:'A bigger stand', img:'/takraw/stand.webp', costs:[50,90,140], pro:0, opens:'cup', group:'home', txt:'Each level: one more neighbour in the stand, and at home, after a lost point, a perfect spot 5% bigger for the next rally.'},
 {id:'stall', n:'Kopi stall by the court', img:'/takraw/stall.webp', costs:[80,130,190], pro:0, opens:'cup', group:'home', txt:'Each level: 5% more coins from every match.'},
 // season five: the dive save's own kit, open once the invitational is won
 {id:'pads', n:'Diving pads', img:'/takraw/pads.webp', costs:[60,100,150], pro:0, opens:'siamese', note:'Opens when you win the ASEAN invitational', txt:'Each level: the dive ring stays lit longer, so a dive save is easier to time.'},
 // season six: the double block's own kit, open once the island tour is won
 {id:'gloves', n:'Grip gloves', img:'/takraw/gloves.webp', costs:[70,110,160], pro:0, opens:'peacock', note:'Opens when you win the island tour', txt:'Each level: a double block stuffs the ball straight back down more often.'},
 {id:'clipboard', n:'Coach\u2019s clipboard', img:'/takraw/clipboard.webp', costs:[90,140,200], pro:0, opens:'sunbear', note:'Opens when you win the World Cup', txt:'Each level: your timeout (T) lasts one more rally.'},
 // season eight: the feint's own kit, open once the King's Cup is won
 {id:'oakley', n:'Oakley sports glasses', img:'/takraw/oakley.webp', costs:[100,150,210], pro:0, opens:'elephant', note:'Opens when you win the King\u2019s Cup', txt:'Each level: you see their blocker commit sooner, so the feint window opens earlier and lasts longer.'},
 // the match-day bag, once the King's Cup is won: none is another perfect spot, and each is x1 or +0 at level 0
 {id:'patches', n:'Salonpas patches', img:'/takraw/patches.webp', costs:[60,100,150], pro:0, opens:'elephant', note:'Opens when you win the King\u2019s Cup', group:'bag', txt:'Each level: a dive save pops up to a teammate more often, not over the net as a free ball.'},
 {id:'watch', n:'Polar heart-rate watch', img:'/takraw/watch.webp', costs:[70,120,180], pro:0, opens:'elephant', note:'Opens when you win the King\u2019s Cup', group:'bag', txt:'Each level: late in a game (from 16 points, or 6 in a game to 11), perfect touches fill the Sepak meter faster.'},
 {id:'towel', n:'Toa Payoh CC team towel', img:'/takraw/towel.webp', costs:[50,90,130], pro:0, opens:'elephant', note:'Opens when you win the King\u2019s Cup', group:'bag', txt:'Each level: dry feet, so a spike that is not perfect goes into the net less often.'},
 // the clubhouse at Toa Payoh CC, once the King's Cup is won: the same rules
 {id:'gym', n:'Gym', img:'/takraw/gym.webp', costs:[100,160,230], pro:0, opens:'elephant', note:'Opens when you win the King\u2019s Cup', group:'club', txt:'Each level: their blockers stuff Dora\u2019s spikes 8% less often.'},
 {id:'physio', n:'Physio room', img:'/takraw/physio.webp', costs:[90,150,220], pro:0, opens:'elephant', note:'Opens when you win the King\u2019s Cup', group:'club', txt:'Each level: every touch but a dig reaches 0.05 m further.'},
 {id:'bus', n:'Team bus', img:'/takraw/bus.webp', costs:[120,180,250], pro:0, opens:'elephant', note:'Opens when you win the King\u2019s Cup', group:'club', txt:'Each level: 5% more coins from every match away from home.'}];
/** teammate training: nine levels a teammate, each making that teammate's own perk stronger. Levels 1 to 3 open with
 *  the pro kit (the night league won), levels 4 and 5 once the cup is won (`TRAIN_CUP`), the gold levels 6 and 7 once
 *  the King's Cup is won (`TRAIN_KINGS`), and platinum levels 8 and 9 once the Asian Games are won (`TRAIN_ASIA`). A teammate in `TRAIN_MAX` stops sooner */
export const TRAIN_COSTS = [30, 60, 90, 120, 150, 180, 210, 260, 320];
export const TRAIN_CUP = 3;
export const TRAIN_KINGS = 5;
export const TRAIN_ASIA = 7;
/** Lulu stops at level 5: her set error is already 0.03 of normal there */
export const TRAIN_MAX: Record<string, number> = { lulu: 5 };
export const trainMax = (id: string) => TRAIN_MAX[id] ?? TRAIN_COSTS.length;
/** the match-day bag and the clubhouse (13-12-2026): each level's step; every one is x1 or +0 at level 0 */
export const GEAR = {
  /** Salonpas: a dive save pops up to a teammate this much more often a level (DIVE.up is 0.55) */
  patch: .1,
  /** the Polar watch: perfect touches fill the meter this much more a level, late in a game (`late` points from the target) */
  watch: .15, late: 5,
  /** the towel: a non-perfect spike goes into the net this much less often a level (from 5%) */
  towel: .015,
  /** the gym: their blockers' stuff odds on our spikes fall this share a level */
  gym: .08,
  /** the physio room: reach on every touch but a dig, in metres a level */
  physio: .05,
  /** the team bus: this share of an away match's coins a level */
  bus: .05,
};
/** the stand's extra neighbours, one a level, in the order they arrive; each has the five crowd poses */
export const STAND_CROWD = ['makcik', 'ahgong', 'student'];

export const CLUBS: Club[] = [
 {id:'monitor', name:'Sungei Buloh Monitors', short:'Monitors', spr:'monitor', hm:1.55, col:'#2bb3a3', cap:'Pak Biawak', capImg:'/takraw/cap-monitor.jpg',
  twist:'The wall: tall blockers who stop anything down the middle. Spike to the corners or drop it short.',
  p:{dig:0.55, srv:.9, guess:.35, midWall:true, stuff:.8, err:.13, drop:.12, spikeT:0.75, aim:0.3, spd:3.2}},
 {id:'otter', name:'Bishan Otters', short:'Otters', spr:'otter', hm:1.3, col:'#e0b21f', cap:'Zouk', capImg:'/takraw/cap-otter.jpg',
  twist:'The family: either otter at the net can spike. The red lane shows where it is coming.',
  p:{dig:0.62, srv:.92, guess:.4, stuff:.65, err:.11, drop:.25, spikeT:0.66, aim:0.45, spd:3.9, twoHitters:true}},
 {id:'macaque', name:'Bukit Timah Macaques', short:'Macaques', spr:'macaque', hm:1.3, col:'#f08a3c', cap:'Kopi-O', capImg:'/takraw/cap-macaque.jpg',
  twist:'The bluffers: the red lane can switch at the last moment. A “?” over the lane means a fake is coming.',
  p:{dig:0.68, srv:.92, guess:.4, stuff:.65, err:.11, drop:.3, spikeT:0.64, aim:0.55, spd:4.0, fake:.4}},
 {id:'hornbill', name:'Pulau Ubin Hornbills', short:'Hornbills', spr:'hornbill', hm:1.45, col:'#f3efe6', cap:'Uncle Ubin', capImg:'/takraw/cap-hornbill.jpg',
  twist:'The headers: serves drop almost straight down and spikes come off the head, fast. A perfect serve rushes them.',
  p:{dig:0.66, srv:.95, srvWeakPerfect:true, guess:.45, stuff:.7, err:.1, drop:.15, spikeT:0.56, aim:0.55, spd:3.8, header:true, steep:true}},
 {id:'mousedeer', name:'Johor Mousedeer', short:'Mousedeer', spr:'mousedeer', hm:1.0, col:'#7fd6a8', cap:'Kancil', capImg:'/takraw/cap-mousedeer.jpg',
  twist:'Quick feet: they switch lanes mid-set, so commit late. Too short to block a perfect spike.',
  p:{dig:0.74, srv:.93, guess:.45, stuff:.6, shortBlock:true, err:.1, drop:.3, spikeT:0.57, aim:0.6, spd:4.8, retarget:true}},
 {id:'pangolin', name:'Mandai Pangolins', short:'Pangolins', spr:'pangolin', hm:1.2, col:'#c9a25a', cap:'Tenggiling', capImg:'/takraw/cap-pangolin.jpg',
  twist:'The diggers: they curl up and save almost anything. Fill the Sepak meter and finish with the Gunting.',
  p:{dig:0.85, srv:.96, guess:.4, stuff:.6, err:.08, drop:.4, spikeT:0.78, aim:0.45, spd:3.6}},
 {id:'gecko', name:'Bangkok Tokay Geckos', short:'Geckos', spr:'gecko', hm:1.3, col:'#3d6fd8', cap:'Tukae', capImg:'/takraw/cap-gecko.jpg',
  twist:'The champions: sticky blocks, fast spikes and the odd fake. They never play the soft drop.',
  p:{dig:0.74, srv:.95, guess:.5, stuff:.72, err:.06, drop:0, spikeT:0.52, aim:0.7, spd:4.4, fake:.15, twoHitters:true}}];

export const STORY: Record<string, Chapter> = {
 monitor:{title:'Week 1 · The wall', intro:[
  ['coach','Night league starts tonight. First up, the Monitors from Sungei Buloh.'],
  ['coach','They are tall. Anything down the middle, they stop. Go for the corners: hold ← or → as you press Space to spike.'],
  ['cap','Slow and steady, small ones. We have all night.']],
  win:[['coach','Corners, see? Next week: the Otters from Bishan. They like to show off.']],
  lose:[['coach','They walled you. Hold ← or → as you press Space to spike, away from the big lizard at the net. Again.']]},
 otter:{title:'Week 2 · The family', intro:[
  ['cap','Oi! Toa Payoh! We have been waiting all week.'],
  ['coach','Otters play together. Either one at the net can spike, so do not guess early. Watch the red lane, then move Dora.']],
  win:[['cap','Hmph. Good kicks, lah. Bishan will be back.'],['coach','Next, the Macaques. Watch your water bottle.']],
  lose:[['coach','You jumped before you looked. The red lane only lights when the spiker has stepped in. Again.']]},
 macaque:{title:'Week 3 · The bluffers', intro:[
  ['coach','Bukit Timah Macaques. They cheat a bit. Legally.'],
  ['cap','Left? Right? Hee hee. You never know.'],
  ['coach','Their red lane can switch at the last second. If you see a “?” over it, wait for the switch before you jump.']],
  win:[['coach','You waited. Good. Next week the Hornbills come over from Pulau Ubin.']],
  lose:[['coach','The question mark means they will fake. Wait for the lane to move, then go.']]},
 hornbill:{title:'Week 4 · The headers', intro:[
  ['cap','Young ones. On Ubin we play with our heads. Mind the serve.'],
  ['coach','Their serves come down almost straight. Get under the ring early. And serve them a perfect one: it rushes them.']],
  win:[['cap','A fine regu. Come to Ubin one day, we will cook.'],['coach','Next: the Mousedeer from Johor. Quick little things.']],
  lose:[['coach','Steep serves: start running the moment you see the ring. Do not wait for the ball.']]},
 mousedeer:{title:'Week 5 · Quick feet', intro:[
  ['cap','I am Kancil. You know the stories? I always get away.'],
  ['coach','They switch lanes while setting. Move Dora late, not early. And they are short: a perfect spike goes right over them.']],
  win:[['cap','Not bad! Not as clever as me, but not bad.'],['coach','Pangolins next. They save everything. Everything.']],
  lose:[['coach','You moved too early and they switched. Wait, watch, then go.']]},
 pangolin:{title:'Week 6 · The diggers', intro:[
  ['cap','Kick it hard as you like. We curl up. We wait.'],
  ['coach','Normal spikes will not beat them. Perfect kicks fill your Sepak meter. When it is full, spike: the Gunting is too fast to dig.'],
  ['coach','And they make every rally long. Stay patient: a long rally wears them down.']],
  win:[['coach','Patience. Good. Next week… the champions come from Bangkok.']],
  lose:[['coach','Count your perfect kicks. Five fills the meter. Save the Gunting for the spike.']]},
 gecko:{title:'Week 7 · The final', intro:[
  ['coach','The Tokay Geckos. Champions three years now.'],
  ['cap','Toa Payoh? Never heard of you. You will remember us.'],
  ['coach','Everything you learnt: corners, patience, wait for the lane, and get to the gold middle for perfect touches. Go and play.']],
  win:[['cap','…Okay. I will remember you also.'],['coach','Champions of the night league. Not bad for two chinchillas.']],
  lose:[['coach','So close. They are good, but they always spike, never drop. Stay back and dig.']]}};

/* season two: opens once the Geckos are beaten. The same seven clubs come back sharper, mixing the twists the league
   already taught (no new rules), one a week, for 35 coins a win. Ids end in 2, so wins and bests are kept apart. */
const S2: Record<string, { twist: string; p: Partial<ClubPlay> }> = {
 monitor:{twist:'The wall learned to dig: still a wall down the middle, and now the corners come back too. Drop it short, or win the long rally.',
  p:{dig:.7, stuff:.85, err:.1}},
 otter:{twist:'The family bluffs: either otter can spike, and now the lane can be a fake. Wait for the “?” to resolve.',
  p:{fake:.25, spikeT:.66, dig:.64}},
 macaque:{twist:'The double bluff: fakes more often, and the lane can switch again mid-set. Commit as late as you dare.',
  p:{fake:.45, retarget:true, dig:.7}},
 hornbill:{twist:'Two headers at the net: steep serves, fast headers, and either bird can hit. Get under the serve early.',
  p:{twoHitters:true, srv:.96, spikeT:.48, aim:.62, dig:.7}},
 mousedeer:{twist:'Quicker feet: they switch lanes mid-set and drop it short more often. Still too short to block a perfect spike.',
  p:{spd:5.2, drop:.45, aim:.65, dig:.78}},
 pangolin:{twist:'The curl wall: they dig almost everything and now wall the middle. Corners, then the Gunting.',
  p:{dig:.88, midWall:true, stuff:.85, spikeT:.46, aim:.8, guess:.62, err:.04, spd:4.2}},
 gecko:{twist:'The champions want it back: stickier blocks, sharper fakes, faster spikes into your gaps, fewer errors. Everything you have.',
  p:{guess:.55, stuff:.75, fake:.25, err:.05, dig:.78, spikeT:.5, aim:.75}}};
export const SEASON2: Club[] = CLUBS.map((c) => ({ ...c, id: c.id + '2', twist: S2[c.id].twist, p: { ...c.p, ...S2[c.id].p } }));
export const ALL_CLUBS: Club[] = [...CLUBS, ...SEASON2];

STORY.monitor2 = {title:'Season two · Week 1 · The wall digs', intro:[
  ['coach','New season. Everyone watched the final, so everyone has been practising. Starting with the Monitors.'],
  ['cap','We heard about the corners, small ones. We practised the corners.'],
  ['coach','Then go short. A soft drop over the wall: hold ↓ as you press Space to spike. Or win the long rally.'],
  ['coach','And Dora has a new kick for season two: the sunback, a backward horse-kick. Press X instead of Space, early, as soon as Enzo sets. Blockers cannot read it, until you use nothing else.']],
  win:[['cap','Hmm. Next season we practise the drop.'],['coach','Next week, Bishan. The Otters have learnt to bluff.']],
  lose:[['coach','They dig the corners now. Mix in the soft drop: hold ↓ as you press Space to spike.']]};
STORY.otter2 = {title:'Season two · Week 2 · The family bluffs', intro:[
  ['cap','Toa Payoh! Champions, is it? We have a new trick.'],
  ['coach','Two hitters and now fakes. If you see the “?”, wait for the lane to move.']],
  win:[['cap','Okay lah, okay. You are the real thing.'],['coach','The Macaques next. They have doubled the bluff.']],
  lose:[['coach','You jumped at the first lane. With a “?” up, the first lane is a lie.']]};
STORY.macaque2 = {title:'Season two · Week 3 · The double bluff', intro:[
  ['cap','Left? Right? Left again? Hee hee hee.'],
  ['coach','They fake, and then the lane can move again. Keep Dora in the middle and go last.'],
  ['coach','A quick set helps against them, their blockers never get there: tap ↓ as the ball reaches your setter.']],
  win:[['coach','You did not bite. Good. The Hornbills are bringing a second header.']],
  lose:[['coach','Too early, every time. Let them show you the last lane.']]};
STORY.hornbill2 = {title:'Season two · Week 4 · Two headers', intro:[
  ['cap','Last season one of us headed. This season, two. The island has been busy.'],
  ['coach','Steep serves again. Start running the moment you see the ring.']],
  win:[['cap','Come to Ubin. We will cook, and we will practise.'],['coach','The Mousedeer next. Quicker than ever.']],
  lose:[['coach','Either bird can hit now. Watch the red lane, not the bird.']]};
STORY.mousedeer2 = {title:'Season two · Week 5 · Quicker feet', intro:[
  ['cap','Kancil is back. Kancil is faster. Kancil has a soft drop now.'],
  ['coach','They drop it short more. Keep your back player up, and spike perfect: they still cannot block it.']],
  win:[['cap','You caught me. Nobody catches Kancil.'],['coach','Pangolins next. They have learnt to wall.']],
  lose:[['coach','The soft drops got you. When you hear “soft drop coming”, run forward.']]};
STORY.pangolin2 = {title:'Season two · Week 6 · The curl wall', intro:[
  ['cap','We curl. We wall. We wait. Same as before, only more.'],
  ['coach','Nothing down the middle. Corners and the Gunting, and a high set: from up there Dora hits harder to dig.']],
  win:[['coach','Patience again. Next week the Geckos. They want their trophy back.']],
  lose:[['coach','Fill the meter with perfect kicks, then finish with the Gunting into a corner.']]};
STORY.gecko2 = {title:'Season two · Week 7 · The rematch', intro:[
  ['cap','Toa Payoh. I said I would remember you. I have thought of nothing else.'],
  ['coach','They are better than last season. So are you. High set, quick set, corners, patience. Go.']],
  win:[['cap','Two seasons. Fine. Next season, we come to Toa Payoh with the whole of Bangkok.'],['coach','Champions again. The league will be back. So will they.']],
  lose:[['coach','They block everything you telegraph. Mix your sets: quick when they are set, high when they are scattered.']]};

export const DRILLS: Drill[] = [
 {id:'recv', title:'Drill 1 · Receive', goal:3, txt:'You are Enzo, the grey chinchilla with the red ring and YOU at his feet. A big white ring shows where the ball lands. Step Enzo into it with the arrow keys and he plays the ball by himself: no button. Dead centre, the gold middle, is a perfect touch.'},
 {id:'move', title:'Drill 2 · Run to it', goal:3, txt:'Now it lands further away. Run Enzo into the white ring with the arrow keys before it lands. Get to the gold middle for a perfect touch.'},
 {id:'spike', title:'Drill 3 · Spike', goal:3, txt:'Now you are Dora, the cream chinchilla. Enzo sets the ball up high. Get into the ring and press Space any time while the ball is in the air to call the spike. Without the call, Dora only kicks it safely over.'},
 {id:'aim', title:'Drill 4 · Aim', goal:3, txt:'Spike into the glowing corner: hold ← or → as you press Space to spike. Once Dora is in the ring under the set, the arrows only aim: they do not run her off it.'},
 {id:'set', title:'Drill 5 · Set and soft drop', goal:2, txt:'You start as Enzo, the setter. Tupai passes to him: when the ball reaches him, tap ↑ for a high set or ↓ for a quick set, as the coach asks. Then you are Dora under the set: hold ↓ as you press Space to spike, and she plays a soft drop just over the net.'},
 {id:'block', title:'Drill 6 · Block', goal:2, txt:'An otter will spike down the red lane. Move Dora into the red lane, then press Space as the lane by the net turns gold: that is the kick.'},
 {id:'serve', title:'Drill 7 · Serve', goal:3, txt:'Now you are Tupai, the squirrel at the back. Hold ← or → to aim at the glowing corner and press Space: Enzo tosses and Tupai serves by himself.'}];

export const CALL: Record<CallKind, string[]> = {
 kill:['Wah, kill shot!','Down the line, unstoppable!','Nobody move, nobody get hurt.','That one, cannot save one.'],
 gunting:['GUNTING! The scissor kick!','Gunting! Like the old days!','Scissor kick! The crowd is on its feet!'],
 sunback:['Sunback! Backwards over her head!','The horse kick! Nobody read that one.','Sunback! The whole crowd is standing!'],
 ace:['Ace! They never touched it.','Serve also can win points, you know.'],
 stuff:['Stuffed! Right back down!','Block! Dora says no!'],
 drop:['Soft drop, nobody home.','So gentle. So rude.'],
 lost:['Aiyah, it drops in.','Too slow, too slow.','That one hurts.'],
 err:['Into the net. Free point.','Long! Out over the baseline.'],
 rally:['What a rally!','Back and forth, back and forth!'],
 deuce:['Twenty all. Must win by two!'],
 match:['Match point!'],
 kuda:['Kuda serve! Too fast to see!', 'The kuda! Straight through them!', 'Kuda! They are still looking for it!'],
 /** a point we win in a rally kept alive by a dive save (season five) */
 dive:['What a dive! And the point!', 'Full stretch! And the point!', 'From the floor to the point! Unbelievable!'],
 /** a point we win by stuffing their spike with the double block (season six) */
 dblock:['Double block! A wall of two!', 'Two up, ball down! Double block!', 'Nothing gets past those two!'],
 /** the first point we win while our timeout lasts (season seven) */
 timeout:['The timeout worked! Fresh plan, fresh point!', 'Whatever the coach said, it is working!'],
 /** a point we win with the feint: their blocker went up in the other lane (season eight) */
 feint:['Feint! The blocker is still up there, looking the wrong way!', 'Sold him the dummy! What a feint!'],
 /** a point we win in the first rally after a sub comes on from the bench (season nine) */
 sub:['The substitute makes an impact straight away!', 'Fresh legs, first rally, first point!'] };

/** the announcer while the ball is in play: spoken only, never on the ticker, and dropped when he is still talking */
export type RallyKind = 'open' | 'serve' | 'serveThem' | 'dig' | 'theyDig' | 'setHigh' | 'setQuick' | 'spike' | 'long' | 'dive' | 'dblock' | 'timeout' | 'feint' | 'sub' | 'read' | 'wall' | 'openLeague' | 'openReturn' | 'openKnown' | 'openTrophy' | 'duoOpen' | 'duoGap' | 'duoFinal' | 'duoTrophy' | 'nightOpen' | 'nightRule' | 'nightStar' | 'nightAll';
export const RALLY_CALL: Record<RallyKind, string[]> = {
 open:['Good evening, takraw fans! Here we go!',"Players ready, ball up. Let's play!"],
 serve:['Toa Payoh to serve.','Serving now, here it comes!'],
 serveThem:['Over to them to serve.','They serve. Toa Payoh, be ready!'],
 dig:['What a dig!','Off the floor, still alive!','Great save, great save!'],
 theyDig:['Oh, they dig it out!','They dig it back!'],
 setHigh:['Up nice and high!','High ball, take your time!'],
 setQuick:['Quick set, here it comes!','Fast set, no time to block!'],
 spike:['Big hit coming!','Here comes the spike!','Watch the block, watch the block!'],
 long:['This rally keeps going!','Nobody wants to drop this one!','Still alive, still alive!'],
 dive:['What a dive!','Full stretch! Still alive!','Off the floor! Keep it going!'],
 dblock:['Two up at the net!','Double block going up!','Wall of two!'],
 timeout:['Timeout, Singapore! The coach has his clipboard out.','Timeout called. Deep breath, new plan.'],
 feint:['Feint! The other way!','Oh, switched it in the air!'],
 sub:['Substitution for Singapore! Fresh legs coming on.','A change from the bench. The coach has a plan.'],
 read:['They have seen that serve before!','Same serve again? They were waiting for it!'],
 wall:['They were ready for the Gunting!','The Gunting comes back! They have done their homework.'],
 openLeague:['The Toa Payoh Open is under way! Eight matches, one trophy!','New league, new faces! Who is taking the cup home?'],
 openReturn:['Return leg tonight! They have met before, and they remember.','Second meeting! They have done their homework on Toa Payoh.'],
 openKnown:['They remembered that one from the first match!','Same trick as last time! They were standing there waiting!'],
 openTrophy:['Champions of the Toa Payoh Open! Lift it up!','The trophy stays in Toa Payoh! What a league!'],
 duoOpen:['Doubles tonight! Just Dora and Enzo, and the whole court to cover.','Two against two! Somebody has to do all the running.'],
 duoGap:['Wide open! Nobody was standing there!','They found the empty half of the court!'],
 duoFinal:['This is the Doubles Cup final! One more win and the trophy is theirs.'],
 duoTrophy:['Champions of the Doubles Cup! What a pair!'],
 nightOpen:["Captain's night at the void deck! One rule tonight, and first to seven.",'Lights on at Block 92! The captain sets the rule tonight.'],
 nightRule:['Ooh, that breaks the rule! Point to them.',"Not allowed tonight! The captain's rule bites."],
 nightStar:['A star for Toa Payoh! Rule kept, and the night won!','Another star under the void deck lights!'],
 nightAll:["Twelve stars! Every captain's night at Block 92 is won!"] };

/** the match win when Toa Payoh play for Singapore (the World Cup, the King's Cup and the SEA Games) */
export const WON_SG = 'Game, set and match to Singapore!';
/** the announcer's recorded clips (Gemini TTS, the Puck voice), keyed by the exact line: `<kind>-<n>.mp3` for each CALL
 *  line, `r-<kind>-<n>.mp3` for each RALLY_CALL line, and `won-0.mp3` for the match win. A line with no clip just shows
 *  on the ticker. */
export const VOICE: Record<string, string> = Object.fromEntries(
  [...Object.entries(CALL).flatMap(([k, a]) => a.map((t, i) => [t, `/takraw/voice/${k}-${i}.mp3`])),
   ...Object.entries(RALLY_CALL).flatMap(([k, a]) => a.map((t, i) => [t, `/takraw/voice/r-${k}-${i}.mp3`])), ['Game, set and match to Toa Payoh!', '/takraw/voice/won-0.mp3'], [WON_SG, '/takraw/voice/won-1.mp3']]);

/** the coach's challenge for each story week: optional, checked when you win the week, paying a bonus and a star the
 *  first time. `stat` is a match stat (as on the stats sheet), a set kind, or `margin` (our score minus theirs). */
export interface Challenge { txt: string; stat: string; n: number }
/** what the scorebug shows of a count once it passes the target: the target, so it reads 3/3 ✓, never 4/3 ✓. The lead
 *  (`margin`) is shown as it is, since it can fall back */
export const chShown = (stat: string, got: number, n: number) => (stat === 'margin' ? got : Math.min(Math.max(0, got), n));
export const CHALLENGES: Record<string, Challenge> = {
  monitor: { txt: `Beat the wall with 3 soft drops: ${HINT.drop}.`, stat: 'drops', n: 3 },
  otter: { txt: 'Stuff 3 of their spikes at the net.', stat: 'stuffs', n: 3 },
  macaque: { txt: 'Do not fall for the fakes: win by 12 or more.', stat: 'margin', n: 12 },
  hornbill: { txt: 'Out-serve the serving club: win with 8 aces.', stat: 'aces', n: 8 },
  mousedeer: { txt: 'They are too short for it: land 2 Gunting kicks.', stat: 'gunting', n: 2 },
  pangolin: { txt: 'Wear down the diggers: play a rally of 20 touches.', stat: 'longest', n: 20 },
  gecko: { txt: 'Win the final with 28 perfect touches.', stat: 'perfect', n: 28 },
  monitor2: { txt: `Go under the new wall: play 5 quick sets (${HINT.quick}).`, stat: 'quick', n: 5 },
  otter2: { txt: 'Two hitters, one Dora: stuff 4 spikes.', stat: 'stuffs', n: 4 },
  macaque2: { txt: 'Stay patient: win with 26 perfect touches.', stat: 'perfect', n: 26 },
  hornbill2: { txt: `Buy Dora time: play 5 high sets (${HINT.high}).`, stat: 'high', n: 5 },
  mousedeer2: { txt: 'Over the top: land 3 Gunting kicks.', stat: 'gunting', n: 3 },
  pangolin2: { txt: `Round the curl wall: 4 soft drops (${HINT.drop}).`, stat: 'drops', n: 4 },
  gecko2: { txt: 'Prove it was no fluke: win by 6 or more.', stat: 'margin', n: 6 },
};

/* ---------- away courts ---------- */
export type VenueId = 'home' | 'voiddeck' | 'hall' | 'stadium' | 'kuching' | 'bangkok' | 'ubin' | 'kusu' | 'tekong' | 'sentosa' | 'tampines' | 'ocbc' | 'chiangmai' | 'expo' | 'national' | 'nagoya' | 'igarena' | 'rio' | 'paris' | 'la' | 'olympic' | 'voidfest' | 'legends' | 'harbour' | 'aurora';
/** where a match is played. Each away court changes one thing: `flight` scales every flight time (a heavy wet ball
 *  drops sooner), `lowRoof` turns high sets into normal ones and flattens the rivals' lobs and steep serves. */
/** `courtside`: the six neighbours sit on the floor beside the far end (the stand is part of the painting); `rain` draws the rain;
 *  `base`/`grade`/`lanterns`/`rings`: atmospheric fallback styling until custom painted venue overlays are dropped in */
export interface Venue { id: VenueId; name: string; short: string; txt: string; flight: number; lowRoof: boolean; img: string | null; courtside?: boolean; rain?: boolean; base?: VenueId; grade?: string; lanterns?: boolean; rings?: boolean }
export const VENUES: Record<VenueId, Venue> = {
  home: { id: 'home', name: 'Toa Payoh CC', short: 'Home', txt: 'Our own court under the pavilion roof.', flight: 1, lowRoof: false, img: null },
  voiddeck: { id: 'voiddeck', name: 'the Blk 92 void deck', short: 'Void deck, in the rain', txt: 'Open air, and raining: the ball is heavy and drops faster, for both sides.', flight: .9, lowRoof: false, img: '/takraw/venue-voiddeck.webp', rain: true },
  hall: { id: 'hall', name: 'Bartley Secondary school hall', short: 'School hall, low roof', txt: 'A low roof: no high sets, and their lobs and steep serves come in flatter.', flight: 1, lowRoof: true, img: '/takraw/venue-hall.webp' },
  stadium: { id: 'stadium', name: 'the Singapore Indoor Stadium', short: 'Singapore Indoor Stadium', txt: 'The national cup, live on TV, in front of a packed stadium. The court plays just like home.', flight: 1, lowRoof: false, img: '/takraw/venue-stadium.webp', courtside: true },
  kuching: { id: 'kuching', name: 'Kampung Siol Kandis hall, Kuching', short: 'Kuching hall, low roof', txt: 'A kampung hall in Kuching with a low wooden roof: no high sets, and their lobs and steep serves come in flatter.', flight: 1, lowRoof: true, img: '/takraw/venue-kuching.webp' },
  bangkok: { id: 'bangkok', name: 'Nimibutr Stadium, Bangkok', short: 'Nimibutr Stadium, Bangkok', txt: 'A packed Bangkok arena, in the home of takraw. The court plays just like home.', flight: 1, lowRoof: false, img: '/takraw/venue-bangkok.webp', courtside: true },
  // season five, the island tour
  ubin: { id: 'ubin', name: 'the kampong court, Pulau Ubin', short: 'Kampong court, Pulau Ubin', txt: 'A village court under the coconut trees on Singapore\'s last kampong island. It plays just like home.', flight: 1, lowRoof: false, img: '/takraw/venue-ubin.webp' },
  kusu: { id: 'kusu', name: 'the temple courtyard, Kusu Island', short: 'Temple courtyard, Kusu', txt: 'A stone courtyard by the temple and the turtle pond. It plays just like home.', flight: 1, lowRoof: false, img: '/takraw/venue-kusu.webp' },
  tekong: { id: 'tekong', name: 'the camp sports hall, Pulau Tekong', short: 'Tekong hall, low roof', txt: 'An army camp hall with a low tin roof: no high sets, and their lobs and steep serves come in flatter.', flight: 1, lowRoof: true, img: '/takraw/venue-tekong.webp' },
  sentosa: { id: 'sentosa', name: 'the beach court, Siloso Beach, Sentosa', short: 'Beach court, Sentosa', txt: 'The final, on a court laid on the sand at Siloso Beach, under the floodlights. It plays just like home.', flight: 1, lowRoof: false, img: '/takraw/venue-sentosa.webp' },
  // season six, the World Cup at Kallang: both halls have their stands in the painting, so the neighbours sit courtside
  tampines: { id: 'tampines', name: 'the sports hall at Our Tampines Hub', short: 'Our Tampines Hub', txt: 'The World Cup group weeks, in front of the whole east side. It plays just like home.', flight: 1, lowRoof: false, img: '/takraw/venue-tampines.webp', courtside: true },
  ocbc: { id: 'ocbc', name: 'OCBC Arena, Singapore Sports Hub', short: 'OCBC Arena, Kallang', txt: 'The World Cup, twelve thousand seats under the TV lights. It plays just like home.', flight: 1, lowRoof: false, img: '/takraw/venue-ocbc.webp', courtside: true },
  // season seven, the King's Cup: the weeks are in the Bangkok hall, the final in Chiang Mai, its stand in the painting
  chiangmai: { id: 'chiangmai', name: 'the 700th Anniversary Stadium, Chiang Mai', short: 'Chiang Mai arena', txt: 'The King’s Cup final, under a thousand paper lanterns. It plays just like home.', flight: 1, lowRoof: false, img: '/takraw/venue-chiangmai.webp', courtside: true },
  // season eight, the SEA Games: the group weeks in a Singapore Expo hall, the final on a court in the middle of the
  // National Stadium's pitch, roof closed; both have courtside seats in the painting
  expo: { id: 'expo', name: 'Hall 6, Singapore Expo', short: 'Singapore Expo', txt: 'The SEA Games group weeks, in a big hall at Singapore Expo. It plays just like home.', flight: 1, lowRoof: false, img: '/takraw/venue-expo.webp', courtside: true },
  national: { id: 'national', name: 'the National Stadium', short: 'National Stadium', txt: 'The SEA Games final, on a court in the middle of the pitch with the roof closed. It plays just like home.', flight: 1, lowRoof: false, img: '/takraw/venue-national.webp', courtside: true },
  // season nine, the Asian Games: the group weeks in a city sports hall in Nagoya, the final in IG Arena by Nagoya Castle
  nagoya: { id: 'nagoya', name: 'a sports hall in Nagoya', short: 'Nagoya sports hall', txt: 'The Asian Games group weeks, in a city sports hall in Nagoya. It plays just like home.', flight: 1, lowRoof: false, img: '/takraw/venue-nagoya.webp', courtside: true },
  igarena: { id: 'igarena', name: 'IG Arena, Nagoya', short: 'IG Arena, Nagoya', txt: 'The Asian Games final, in Nagoya\u2019s new arena across the park from the castle. It plays just like home.', flight: 1, lowRoof: false, img: '/takraw/venue-igarena.webp', courtside: true },
  // season ten, the ISTAF World Tour: sunset beach court in Rio, grand indoor hall in Paris
  rio: { id: 'rio', name: 'Copacabana Sand Arena, Rio', short: 'Copacabana, Rio', txt: 'The World Tour on Copacabana beach at sunset: a brisk sea breeze nudges every ball a little faster.', flight: .96, lowRoof: false, img: '/takraw/venue-rio.webp', base: 'sentosa', grade: 'rgba(255,148,54,.16)' },
  paris: { id: 'paris', name: 'Palais des Sports, Paris', short: 'Palais des Sports, Paris', txt: 'The World Tour stops in Paris under electric blue-and-gold spotlights. It plays just like home.', flight: 1, lowRoof: false, img: '/takraw/venue-paris.webp', base: 'igarena', grade: 'rgba(60,96,210,.16)', courtside: true },
  // season eleven, the Olympic Exhibition in Los Angeles
  la: { id: 'la', name: 'Venice Pavilion, Los Angeles', short: 'Venice Pavilion, LA', txt: 'The Olympic Exhibition group matches in bright California sunlight. It plays just like home.', flight: 1, lowRoof: false, img: '/takraw/venue-la.webp', base: 'tampines', grade: 'rgba(255,204,88,.14)', courtside: true },
  olympic: { id: 'olympic', name: 'Olympic Arena, Los Angeles', short: 'Olympic Arena, LA', txt: 'The Olympic Exhibition final under the five-ring lights, broadcast across the globe. It plays just like home.', flight: 1, lowRoof: false, img: '/takraw/venue-olympic.webp', base: 'national', grade: 'rgba(54,120,235,.14)', courtside: true, rings: true },
  // season twelve, the World Legends Homecoming back at Block 92 & Toa Payoh CC
  voidfest: { id: 'voidfest', name: 'the Blk 92 festival deck', short: 'Blk 92 Festival Deck', txt: 'Dry skies and festival lanterns strung across Block 92, where it all began. It plays just like home.', flight: 1, lowRoof: false, img: '/takraw/venue-voidfest.webp', base: 'voiddeck', grade: 'rgba(255,160,55,.15)', lanterns: true },
  legends: { id: 'legends', name: 'Toa Payoh CC · Legends Night', short: 'Toa Payoh CC · Legends', txt: 'Our own home court dressed in championship gold and lanterns. Home-court upgrades shine here too.', flight: 1, lowRoof: false, img: null, grade: 'rgba(255,206,82,.11)', lanterns: true },
  harbour: { id: 'harbour', name: 'Sydney Harbour Pavilion', short: 'Sydney Harbour', txt: 'Sunset on the water as the Harbour Cup gets under way.', flight: 1, lowRoof: false, img: '/takraw/venue-harbour.webp', courtside: true },
  aurora: { id: 'aurora', name: 'Tromsø Fjord Arena', short: 'Tromsø', txt: 'An indoor court overlooking the northern lights.', flight: 1, lowRoof: false, img: '/takraw/venue-aurora.webp', courtside: true },
};
/** the season-two weeks played away; every other week is at home */
export const VENUE_OF: Record<string, VenueId> = { macaque2: 'voiddeck', mousedeer2: 'hall' };

/* ---------- season three: the national inter-constituency cup ---------- */
/* Opens once the season-two Geckos are beaten. Toa Payoh CC is picked for the cup at the Singapore Indoor Stadium:
   three knockout rounds against three new clubs, each match best of three sets to 11 (the one new rule; see BO3 in the
   engine). The clubs only mix tricks the league already taught. A lost round is replayed, like a lost week. */
export const CUP: Club[] = [
 {id:'boar', name:'Pasir Ris Wild Boars', short:'Wild Boars', spr:'boar', hm:1.35, col:'#2f7a3e', cap:'Taring', capImg:'/takraw/cap-boar.jpg',
  twist:'The charge: a wall down the middle, and either boar can spike, hard and straight. Corners and soft drops, and watch which boar steps in.',
  p:{dig:0.9, srv:.93, guess:.5, midWall:true, stuff:.88, err:.03, drop:.08, spikeT:0.42, aim:0.8, spd:4.2, twoHitters:true}},
 {id:'colugo', name:'MacRitchie Colugos', short:'Colugos', spr:'colugo', hm:1.2, col:'#7b5bc4', cap:'Kubung', capImg:'/takraw/cap-colugo.jpg',
  twist:'The gliders: serves drop out of the sky, the lane drifts late, and they glide it short. Run to the ring early and commit late.',
  p:{dig:0.985, srv:.95, guess:.74, stuff:.9, err:.012, drop:.4, spikeT:0.375, aim:0.88, spd:4.6, steep:true, retarget:true}},
 {id:'heron', name:'Changi Herons', short:'Herons', spr:'heron', hm:1.6, col:'#4aa8e0', cap:'Bangau', capImg:'/takraw/cap-heron.jpg',
  twist:'The patient hunters: they stand still, then strike. Two hitters, fakes, the fastest spikes in the cup, and long legs that dig almost anything.',
  p:{dig:0.99, srv:.96, guess:.78, stuff:.9, err:.01, drop:.1, spikeT:0.372, aim:0.9, spd:4.4, twoHitters:true, fake:.38}}];
ALL_CLUBS.push(...CUP);
/** which season a story club belongs to */
export const seasonOf = (id: string) => (AURORA.some((c) => c.id === id) ? 14 : HARBOUR.some((c) => c.id === id) ? 13 : LEGENDS.some((c) => c.id === id) ? 12 : OLYMPIC.some((c) => c.id === id) ? 11 : TOUR.some((c) => c.id === id) ? 10 : ASIA.some((c) => c.id === id) ? 9 : SEA.some((c) => c.id === id) ? 8 : KINGS.some((c) => c.id === id) ? 7 : WORLD.some((c) => c.id === id) ? 6 : ISLANDS.some((c) => c.id === id) ? 5 : ASEAN.some((c) => c.id === id) ? 4 : CUP.some((c) => c.id === id) ? 3 : id.endsWith('2') ? 2 : 1);
/** coins for a story win, and for a coach's challenge done the first time, by season */
export const WIN_BONUS: Record<number, number> = { 1: 25, 2: 35, 3: 50, 4: 60, 5: 70, 6: 80 };
export const CH_BONUS: Record<number, number> = { 1: 15, 2: 20, 3: 25, 4: 30, 5: 35, 6: 40 };
export const ROUNDS = ['Quarter-final', 'Semi-final', 'Final'];
for (const c of CUP) VENUE_OF[c.id] = 'stadium';

/** the old Geckos captain joins Toa Payoh once the cup opens: a sixth teammate, seen from behind like the others */
MATES.push({id:'tukae', name:'Tukae', kind:'Tokay gecko, ex-Geckos captain', spr:'tukae', img:'/takraw/mate-tukae.webp', hm:1.3,
  perk:'The captain\u2019s calm: after the rivals score, a bigger perfect spot for everyone, all the next rally.', train:'Each level: a bigger spot still after a lost point.', best:'one lost point turns into three.'});
/** teammates that open later, and what opens them (the save field `beaten` holds the club id) */
export const MATE_OPENS: Record<string, { club: string; note: string }> = { tukae: { club: 'gecko2', note: 'Joins Toa Payoh for the national cup: win season two.' } };

/* after the season-two Geckos are beaten the first time: the invitation, and Tukae joins */
export const CUP_INVITE: Line[] = [
  ['coach','A letter from the People\u2019s Association. Toa Payoh CC is picked for the national inter-constituency cup. At the Singapore Indoor Stadium. On TV.'],
  ['tukae','Toa Payoh. It is me, Tukae. My work posted me here, to Lorong 4. Residents can play for their CC, yes?'],
  ['coach','Two seasons you tried to beat us. Now you want to play for us?'],
  ['tukae','Two seasons you beat me. I would rather be on your side of the net. Put me in the team, coach.'],
  ['duo','Welcome to Toa Payoh, captain!'],
  ['coach','Three rounds, knockout. Lose one and we play it again until we win. Tukae is in the Teammate tab.']];

STORY.boar = {title:'The cup · Quarter-final · The charge', intro:[
  ['coach','The Singapore Indoor Stadium. Ten thousand people, and the cameras. Breathe.'],
  ['cap','Pasir Ris. We charge. You chinchillas better get out of the way.'],
  ['coach','They wall the middle like the Monitors, and either boar can spike like the Otters. Corners, soft drops, and watch which one steps in.'],
  ['coach','One new thing tonight: cup matches are best of three sets. Each set is first to 11, win by two, and 13 wins it outright. Win two sets and we are through. We serve first in set one, they serve first in set two.']],
  win:[['cap','Hmph. Fast little things. Good luck in the semi.'],['coach','Through to the semi-final. Next, the Colugos from MacRitchie. They glide.']],
  lose:[['coach','Out of the quarter-final, for now. Their wall is the middle: hold ← or → as you press Space to spike for the corners, or ↓ for a soft drop. We go again.']]};
STORY.colugo = {title:'The cup · Semi-final · The gliders', intro:[
  ['cap','Kubung. From the trees of MacRitchie. We have been watching you from up high.'],
  ['coach','Their serves drop out of the sky, like the Hornbills: run to the ring the moment it shows.'],
  ['tukae','And their lane drifts at the last moment, like Kancil\u2019s. Keep Dora in the middle and go late.'],
  ['coach','They glide it short too. Keep the back player awake, and win the first two sets: then there is no third.']],
  win:[['cap','You do not fall for the drift. Respect.'],['coach','The final. The Changi Herons. Tukae, tell them.'],['tukae','Patient. Tall. They wait for you to move first. Do not.']],
  lose:[['coach','The drift got you. Watch the lane, not the colugo, and wait for it to settle. Again.']]};
STORY.heron = {title:'The cup · Final · The hunters', intro:[
  ['coach','The cup final. Toa Payoh CC against the Changi Herons, live on national TV.'],
  ['cap','Bangau. We do not hurry. We wait. Then we strike.'],
  ['tukae','I know this kind. Two hitters, fakes and fast spikes. A \u201c?\u201d over the lane means wait.'],
  ['coach','Everything you have learnt, three seasons of it. Corners, patience, late feet, and outlast them in the long rallies. Go and win the cup.']],
  win:[['cap','\u2026We waited too long. Champions, Toa Payoh.'],['tukae','Champions. Like old times, only better.'],['coach','National champions. Two chinchillas, a gecko and the whole of Toa Payoh. Not bad.']],
  lose:[['coach','So close. They wait for you to move first: let the lane settle, then block. We go again.']]};

CHALLENGES.boar = { txt: 'Stop the charge: stuff 6 of their spikes at the net.', stat: 'stuffs', n: 6 };
CHALLENGES.colugo = { txt: 'No third set: win in straight sets, 2\u20130.', stat: 'sets', n: 2 };
CHALLENGES.heron = { txt: 'Outlast the hunters: play a rally of 20 touches.', stat: 'longest', n: 20 };

/** the cup's own calls: Uncle Lim on TV between sets and at the set points */
export const SET_CALL = {
  deuce: ['Ten all! Must win by two, up to 13.'],
  setPoint: ['Set point!', 'One more for the set!'],
  matchPoint: ['Match point!', 'One point from the next round!'],
};

/* ---------- season four: the ASEAN club invitational ---------- */
/* Opens once the cup final (the Herons) is won. The Geckos kept their promise and brought the whole of Bangkok: four
   clubs from four cities, every one an animal native to it. Toa Payoh hosts weeks 1 and 2, then travels to Kuching and
   Bangkok. Games are to 21 again; the one new thing is the kuda serve (see `kuda` in the engine). The clubs only mix
   tricks the league already taught. */
export const ASEAN: Club[] = [
 {id:'tarsier', name:'Bohol Tarsiers', short:'Tarsiers', spr:'tarsier', hm:1.05, col:'#2f5fd0', cap:'Mamag', capImg:'/takraw/cap-tarsier.jpg',
  twist:'Huge eyes, tiny bodies: their short block never reaches a perfect spike, and they drop it short. Try the kuda serve.',
  p:{dig:0.96, srv:.94, guess:.7, stuff:.85, shortBlock:true, err:.015, drop:.35, spikeT:0.4, aim:0.85, spd:4.6}},
 {id:'tiger', name:'Kuala Lumpur Tigers', short:'Tigers', spr:'tiger', hm:1.5, col:'#e0a020', cap:'Pak Belang', capImg:'/takraw/cap-tiger.jpg',
  twist:'The pounce: either tiger can spike, hard and fast. Stand in the red lane early and block.',
  p:{dig:0.975, srv:.95, guess:.75, stuff:.9, err:.012, drop:.08, spikeT:0.37, aim:0.88, spd:4.6, twoHitters:true}},
 {id:'orangutan', name:'Kuching Orangutans', short:'Orangutans', spr:'orangutan', hm:1.6, col:'#d8b020', cap:'Tuai', capImg:'/takraw/cap-orangutan.jpg',
  twist:'Long arms: they reach every lane at the net and stuff almost anything, and dig what gets past. Quick sets beat the long arms; kuda serves beat the slow feet.',
  p:{dig:0.997, srv:.975, guess:.95, stuff:.97, err:.005, drop:.12, spikeT:0.345, aim:0.92, spd:4.4}},
 {id:'siamese', name:'Bangkok Siamese', short:'Siamese', spr:'siamese', hm:1.3, col:'#1d2d6b', cap:'Wichien', capImg:'/takraw/cap-siamese.jpg',
  twist:'The home of takraw: two hitters, fakes, a lane that drifts and steep serves. Everything at once.',
  p:{dig:0.997, srv:.98, guess:.92, stuff:.95, err:.004, drop:.08, spikeT:0.335, aim:0.95, spd:4.8, twoHitters:true, fake:.4, retarget:true, steep:true}}];
ALL_CLUBS.push(...ASEAN);
export const ASEAN_WEEKS = ['Week 1', 'Week 2', 'Week 3', 'Final'];
VENUE_OF.orangutan = 'kuching'; VENUE_OF.siamese = 'bangkok';

/* after the cup final is won the first time: the invitation */
export const ASEAN_INVITE: Line[] = [
  ['coach','Another letter. This one is from Bangkok. The Geckos kept their promise.'],
  ['tukae','I told you, coach. They are bringing the whole of Bangkok. And Bohol, and Kuala Lumpur, and Kuching.'],
  ['coach','The ASEAN club invitational. Four clubs, four cities. We host the first two weeks, then we travel.'],
  ['duo','Kuching! Bangkok! Do the neighbours come too?'],
  ['coach','The auntie already booked the bus. Lose a week and we play it again. Now, one new thing before we start.']];
/* the coach's card for the kuda serve, played after the invitation; offers the kuda drill */
export const KUDA_CARD: Line[] = [
  ['coach','The kuda serve. Kuda means horse: the server kicks up and over like a horse, and the ball comes fast and flat.'],
  ['coach','Press Space to toss as always. Then watch the serve ring: when it turns gold, press Space again. That is the kuda.'],
  ['coach','Too early and it is a normal serve. Leave it and it is a normal serve too. No running, no aiming, just the timing. Try the kuda drill.']];
export const KUDA_DRILL = {id:'kuda' as const, title:'Kuda drill · The horse-kick serve', goal:3, txt:`Serve three kuda serves. Press Space to toss, then, ${HINT.kuda.slice(15)}: the teammate at the back kicks it up and over, fast and flat.`};

STORY.tarsier = {title:'The invitational · Week 1 · Big eyes', intro:[
  ['coach','The ASEAN club invitational, at our own court. First, the Bohol Tarsiers from the Philippines.'],
  ['cap','Mamag. We are small, but we see everything. Every twitch.'],
  ['coach','Their block is short: a perfect spike always gets over it. And they drop it short, so keep the back awake.'],
  ['coach','Tonight, try the kuda: Space to toss, then Space again when the serve ring turns gold.']],
  win:[['cap','So fast, the kuda. Even our eyes could not follow it.'],['coach','One down. Next week, Kuala Lumpur. Tigers.']],
  lose:[['coach','They saw it all coming. Toss, wait for the gold ring, Space again: the kuda is too fast to read. Again.']]};
STORY.tiger = {title:'The invitational · Week 2 · The pounce', intro:[
  ['cap','Pak Belang, from Kuala Lumpur. We do not tap the ball. We pounce on it.'],
  ['tukae','Two hitters, like my old Geckos. Watch which tiger steps in, and stand in the red lane early.'],
  ['coach','Block them and the spikes stop. Serve kuda and they never get to spike at all.']],
  win:[['cap','Hah! A good hunt. See you in Kuching.'],['coach','Pack your bags. Next week we play away, in Kuching.']],
  lose:[['coach','They pounced first. Move Dora into the red lane, then Space as it turns gold. Again.']]};
STORY.orangutan = {title:'The invitational · Week 3 · Long arms, Kuching', intro:[
  ['coach','Kuching, Sarawak. A kampung hall with a low wooden roof. You know what that means.'],
  ['duo','No high sets!'],
  ['cap','Tuai. Selamat datang. My arms reach every lane of the net. Take your time.'],
  ['coach','The long arms read every spike and stuff it. Set quick: the blockers rarely get there. And their feet are slow, so serve kuda.']],
  win:[['cap','Fast feet beat long arms. Go to Bangkok and win it, little ones.'],['coach','The final. Bangkok. The home of takraw.']],
  lose:[['coach','The long arms got you. Set quick, and they cannot get up in time to block. Kuda serves where their feet cannot reach. Again.']]};
STORY.siamese = {title:'The invitational · Final · The home of takraw', intro:[
  ['coach','Nimibutr Stadium, Bangkok. They have played takraw here for hundreds of years.'],
  ['cap','Wichien. The Geckos told us about you. Show us, Singapore.'],
  ['tukae','Two hitters, fakes, a lane that drifts and steep serves. Everything you have beaten, all at once.'],
  ['coach','And you have the kuda. Toss, gold ring, Space. Go and win it for Toa Payoh.']],
  win:[['cap','Beautiful. You play like you were born here. Come back next year.'],['tukae','I promised them all of Bangkok. I did not promise them a win.'],['coach','ASEAN club champions. From one void deck in Toa Payoh. Remember tonight.']],
  lose:[['coach','So close. Wait for the drifting lane to settle, then block. And keep serving kuda. Again.']]};

CHALLENGES.tarsier = { txt: `Show them the horse: serve 5 kuda serves (${HINT.kuda}).`, stat: 'kudas', n: 5 };
CHALLENGES.tiger = { txt: 'Stop the pounce: stuff 4 of their spikes at the net.', stat: 'stuffs', n: 4 };
CHALLENGES.orangutan = { txt: `Under the long arms: play 4 quick sets (${HINT.quick}).`, stat: 'quick', n: 4 };
CHALLENGES.siamese = { txt: 'No doubt about it: win the final by 5 or more.', stat: 'margin', n: 5 };

/* ---------- season five: the island tour ---------- */
/* Opens once the invitational final (the Siamese) is won. A charity tour of Singapore's outer islands by bumboat: four
   island clubs, every one an animal that really lives there. Games to 21; the one new thing is the dive save (see
   `DIVE` in the engine). The clubs only mix tricks the league already taught. */
export const ISLANDS: Club[] = [
 {id:'junglefowl', name:'Pulau Ubin Junglefowl', short:'Junglefowl', spr:'junglefowl', hm:1.3, col:'#2e7d32', cap:'Jago', capImg:'/takraw/cap-junglefowl.jpg',
  twist:'The early risers: either bird can spike, fast and into the gaps. When a spike lands out of reach, dive: Space as the ring lights up blue.',
  p:{dig:0.98, srv:.96, guess:.78, stuff:.9, err:.01, drop:.1, spikeT:0.35, aim:0.94, spd:4.6, twoHitters:true}},
 {id:'hawksbill', name:'Kusu Island Hawksbill Turtles', short:'Turtles', spr:'hawksbill', hm:1.35, col:'#1f9e8f', cap:'Sisik', capImg:'/takraw/cap-hawksbill.jpg',
  twist:'The shell: they read your spikes, dig almost anything and drop it short over your block. Perfect touches, the Gunting, and wait for their fakes.',
  p:{dig:0.998, srv:.985, guess:.9, stuff:.96, err:.004, drop:.45, spikeT:0.33, aim:0.95, spd:4.4, fake:.35}},
 {id:'leopardcat', name:'Pulau Tekong Leopard Cats', short:'Leopard Cats', spr:'leopardcat', hm:1.1, col:'#5d6b2f', cap:'Batu', capImg:'/takraw/cap-leopardcat.jpg',
  twist:'Night hunters: fakes, a lane that drifts late and soft drops, in a camp hall with a low roof. Wait for the lane, then block.',
  p:{dig:0.997, srv:.975, guess:.93, stuff:.96, err:.005, drop:.3, spikeT:0.33, aim:0.95, spd:5.0, fake:.45, retarget:true}},
 {id:'peacock', name:'Sentosa Peacocks', short:'Peacocks', spr:'peacock', hm:1.5, col:'#1b5fae', cap:'Merak', capImg:'/takraw/cap-peacock.jpg',
  twist:'The show-offs: two hitters, fakes, a lane that drifts late, steep serves and headers (spikes off the head, fast). Everything at once.',
  p:{dig:0.998, srv:.99, guess:.98, stuff:.99, err:.003, drop:.25, spikeT:0.32, aim:0.98, spd:4.9, twoHitters:true, fake:.4, retarget:true, steep:true, header:true}}];
ALL_CLUBS.push(...ISLANDS);
export const ISLAND_WEEKS = ['Week 1', 'Week 2', 'Week 3', 'Final'];
VENUE_OF.junglefowl = 'ubin'; VENUE_OF.hawksbill = 'kusu'; VENUE_OF.leopardcat = 'tekong'; VENUE_OF.peacock = 'sentosa';

/** Wichien, the Siamese captain, joins Toa Payoh once the invitational is won: a seventh teammate */
MATES.push({id:'wichien', name:'Wichien', kind:'Siamese cat, ex-Siamese captain', spr:'wichien', img:'/takraw/mate-wichien.webp', hm:1.3,
  perk:'The Thai eye: he reads their blockers for Dora, so they read her spikes less.', train:'Each level: their blockers read Dora’s spikes less again.', best:'their blockers keep stuffing Dora’s spikes.'});
MATE_OPENS.wichien = { club: 'siamese', note: 'Joins Toa Payoh for the island tour: win the invitational final.' };

/* after the invitational final is won the first time: the invitation to the island tour */
export const ISLAND_INVITE: Line[] = [
  ['coach','A letter from the Singapore Takraw Federation. ASEAN champions, they want us to tour the outer islands. For charity, island to island, by bumboat.'],
  ['wichien','Coach. Wichien, from Bangkok. You told me to come back next year. I came back this week. Can I play for Toa Payoh?'],
  ['tukae','Another captain who could not beat us. Welcome, Wichien. The bench has good kopi.'],
  ['duo','Ubin, Kusu, Tekong and Sentosa! Do the neighbours come on the bumboat too?'],
  ['coach','The auntie already packed the tiffin carriers. Island courts are rough, so the balls go wide. One new thing before we sail.']];
/* the coach's card for the dive save, played after the invitation; offers the dive drill */
export const DIVE_CARD: Line[] = [
  ['coach','The dive save. Some spikes land where nobody can run to in time. On the islands they will aim there all night.'],
  ['coach','When that happens, a dashed ring shows where it lands. When it lights up blue, press Space: the nearest player dives for it.'],
  ['coach','A dive is not pretty. The ball comes up weak, to a teammate or over the net as a free ball. But the point goes on. Try the dive drill. Diving pads in the Kit tab keep the ring lit longer.']];
export const DIVE_DRILL = {id:'dive' as const, title:'Dive drill · The dive save', goal:3, txt:'Every spike here lands where nobody can run to. Press Space as the ring lights up blue: the nearest player dives and keeps the ball alive. Too early and nobody dives. Save three.'};

STORY.junglefowl = {title:'The island tour · Week 1 · The early risers, Pulau Ubin', intro:[
  ['coach','Pulau Ubin. The last kampong. We play on the village court, under the coconut trees.'],
  ['cap','Jago. Captain of the Junglefowl. We wake up before the sun, and we spike into the gaps.'],
  ['wichien','They aim where nobody stands. When one lands out of everyone\'s reach, dive for it.'],
  ['coach','When their spike lands out of reach, a dashed ring shows. Space when it lights up blue. Dive, and keep the point alive.']],
  win:[['cap','Cock-a-doodle… ah, never mind. You saved too many.'],['coach','One island down. Next, Kusu, the turtle island.']],
  lose:[['coach','Their spikes found the gaps. Get to the white rings, and when one lands out of reach, Space as it lights up blue. Again.']]};
STORY.hawksbill = {title:'The island tour · Week 2 · The shell, Kusu Island', intro:[
  ['coach','Kusu Island. We play in the temple courtyard, by the turtle pond. Be respectful.'],
  ['cap','Sisik. My turtles are slow on land. But hit the ball at our shell, and it comes back.'],
  ['tukae','They read your spikes and dig like the Pangolins, then drop it short over your block. Stay low for their drops, and wait out their fakes.'],
  ['coach','A Gunting is too fast even for a shell. Perfect touches, then the Gunting.']],
  win:[['cap','Slow and steady did not win the race tonight. Well played.'],['coach','Next, Pulau Tekong. The army island.']],
  lose:[['coach','The shell dug everything we hit. Perfect touches fill the meter, and the Gunting goes through. Again.']]};
STORY.leopardcat = {title:'The island tour · Week 3 · Night hunters, Pulau Tekong', intro:[
  ['coach','Pulau Tekong. The camp lent us their sports hall. Low roof, so you know.'],
  ['duo','No high sets!'],
  ['cap','Batu. We hunt at night. You will not see us move until it is too late.'],
  ['wichien','Fakes, a lane that drifts, soft drops. Watch the lane settle, then block. And keep diving.']],
  win:[['cap','You waited for us. Nobody waits for us. Respect, recruits.'],['coach','The final. Sentosa, on the beach. The Peacocks.']],
  lose:[['coach','The fakes got you. A “?” over the lane means wait for it to move, then block. Again.']]};
STORY.peacock = {title:'The island tour · Final · The show-offs, Sentosa', intro:[
  ['coach','Siloso Beach, Sentosa. The last island, a court on the sand, and the whole of Singapore watching from the boats.'],
  ['cap','Merak. On Sentosa we walk where we like. Tonight we like to win.'],
  ['tukae','Two hitters, fakes, steep serves and headers. They show off everything.'],
  ['wichien','So show them everything back. Corners, the kuda, the sunback, and dive for the rest.']],
  win:[['cap','…My tail feathers are drooping. Champions of the islands, Toa Payoh.'],['wichien','In Bangkok we say: the ball is round, the islands are many. Tonight they were all ours.'],['coach','Island champions. Every court from Ubin to Sentosa. The bumboat uncle wants a photo.']],
  lose:[['coach','So close. Dive for the ones out of reach, and wait for their fakes to settle. Again.']]};

CHALLENGES.junglefowl = { txt: `Keep it alive: make 3 dive saves (${HINT.dive}).`, stat: 'dives', n: 3 };
CHALLENGES.hawksbill = { txt: 'Crack the shell: land 7 Gunting kicks.', stat: 'gunting', n: 7 };
CHALLENGES.leopardcat = { txt: 'Catch the hunters: stuff 4 of their spikes at the net.', stat: 'stuffs', n: 4 };
CHALLENGES.peacock = { txt: 'Outshine them: win the final by 4 or more.', stat: 'margin', n: 4 };

/* ---------- season six: the World Cup at Kallang ---------- */
/* Opens once the island tour's final (the Peacocks) is won. Singapore hosts the ISTAF World Cup: three group weeks in
   the hall at Our Tampines Hub, the final at OCBC Arena in the Sports Hub. Four national sides, each an animal of its
   country. Games to 21; the one new thing is the double block (see `DBLOCK` in the engine). The clubs only mix tricks
   the league already taught. */
export const WORLD: Club[] = [
 {id:'tanuki', name:'Tokyo Tanuki', short:'Tanuki', spr:'tanuki', hm:1.3, col:'#d8322c', cap:'Daikichi', capImg:'/takraw/cap-tanuki.jpg',
  twist:'The tricksters: Daikichi fakes the spike and tips it over your head. Double block their big spikes (hold ↑ as you press Space), but never their soft drops.',
  p:{dig:0.98, srv:.96, guess:.8, stuff:.9, err:.01, drop:.3, spikeT:0.36, aim:0.93, spd:4.6, fake:.35, power:.15}},
 {id:'redpanda', name:'Imphal Red Pandas', short:'Red Pandas', spr:'redpanda', hm:1.3, col:'#1f9a5a', cap:'Khamba', capImg:'/takraw/cap-redpanda.jpg',
  twist:'Quiet and quick: either panda can spike, fast and into the gaps. A double block covers twice the net.',
  p:{dig:0.99, srv:.97, guess:.85, stuff:.93, err:.008, drop:.15, spikeT:0.33, aim:0.95, spd:4.9, twoHitters:true, power:.15}},
 {id:'waterdeer', name:'Seoul Water Deer', short:'Water Deer', spr:'waterdeer', hm:1.0, col:'#f2f2f2', cap:'Haneul', capImg:'/takraw/cap-waterdeer.jpg',
  twist:'Never a wasted step: they read your spikes, dig nearly everything and move the lane late. Wait for the lane, then block.',
  p:{dig:0.997, srv:.98, guess:.92, stuff:.96, err:.005, drop:.25, spikeT:0.33, aim:0.97, spd:4.8, fake:.3, retarget:true, power:.15}},
 {id:'sunbear', name:'Yangon Sun Bears', short:'Sun Bears', spr:'sunbear', hm:1.5, col:'#f0c020', cap:'Thura', capImg:'/takraw/cap-sunbear.jpg',
  twist:'The power: two hitters, fakes, a lane that drifts late and steep serves, every spike like a falling durian. Everything at once.',
  p:{dig:0.998, srv:.99, guess:.97, stuff:.99, err:.002, drop:.25, spikeT:0.30, aim:0.97, spd:4.8, twoHitters:true, fake:.35, retarget:true, steep:true, power:.15}}];
ALL_CLUBS.push(...WORLD);
export const WORLD_WEEKS = ['Group week 1', 'Group week 2', 'Group week 3', 'Final'];
VENUE_OF.tanuki = 'tampines'; VENUE_OF.redpanda = 'tampines'; VENUE_OF.waterdeer = 'tampines'; VENUE_OF.sunbear = 'ocbc';

/** Batu, the Pulau Tekong captain, joins Toa Payoh once the island tour is won: an eighth teammate */
MATES.push({id:'batu', name:'Batu', kind:'Leopard cat, ex-Leopard Cats captain', spr:'batu', img:'/takraw/mate-batu.webp', hm:1.3,
  perk:'Night eyes: he sees their fakes coming, so a faked or drifting lane moves sooner and you have longer to get there.', train:'Each level: their fakes and drifting lanes give themselves away sooner again.', best:'a club fakes or drifts its spike lanes.'});
MATE_OPENS.batu = { club: 'peacock', note: 'Joins Toa Payoh for the World Cup: win the island tour.' };

/* after the island tour's final is won the first time: the invitation to the World Cup */
export const WORLD_INVITE: Line[] = [
  ['coach','Big news. Singapore is hosting the ISTAF World Cup, and the federation wants Toa Payoh to play for the host.'],
  ['coach','The group weeks are at Our Tampines Hub. If we get through, the final is at OCBC Arena, in the Sports Hub.'],
  ['batu','Batu, from Tekong. You were the only team that waited for our fakes. I would rather play with you than against you.'],
  ['wichien','Another captain on the bench. Soon we will need a bigger bench.'],
  ['duo','Tokyo, Imphal, Seoul and Yangon! The whole world is coming to Kallang!'],
  ['coach','The world blocks with two. So will we. One new thing before the group weeks.']];
/* the coach's card for the double block, played after the invitation; offers the double-block drill */
export const DBLOCK_CARD: Line[] = [
  ['coach','The double block. The world sides spike so hard that one blocker mostly just gets a touch on it. So Dora and your teammate go up together, side by side at the net.'],
  ['coach','When their spike comes, the red lane by the net shows where it will land. Get Dora near it and hold ↑: the lane widens. When it turns gold, press Space.'],
  ['coach','Go up before the gold and their hitter sees the wall and tips it over. And never against a soft drop: it falls behind you.']];
export const DBLOCK_DRILL = {id:'dblock' as const, title:'Double-block drill · The double block', goal:3, txt:'Their hitter spikes down the red lane by the net. Get Dora near it, hold ↑, and press Space when the wide lane turns gold: Dora and your teammate jump together. A single block (Space without ↑) does not count here, nor going up before the gold. Block three.'};

STORY.tanuki = {title:'The World Cup · Group week 1 · The tricksters, Tokyo', intro:[
  ['coach','Our Tampines Hub, and the World Cup. The whole east side came to watch. First, Japan.'],
  ['cap','Daikichi, captain of the Tanuki. In Japan we say a tanuki can change its shape. Tonight it changes the spike.'],
  ['batu','He fakes the spike and tips it over you. I know that trick. When the lane says soft drop, do not go up with two.'],
  ['coach','For his big spikes: hold ↑ as you press Space on the gold. Dora and your teammate block together, twice as wide.']],
  win:[['cap','Ha! You saw through the leaf on my head. Good luck in the group, Singapore.'],['coach','One down. Next week, India: the Red Pandas from Imphal.']],
  lose:[['coach','The tips got us. Double block the big spikes only: when Uncle says soft drop, stay home. Again.']]};
STORY.redpanda = {title:'The World Cup · Group week 2 · Quiet and quick, Imphal', intro:[
  ['coach','Week two. The Red Pandas, from Imphal in Manipur. Polo was born there, so watch their feet.'],
  ['cap','Khamba. We bow to the net before we serve. After that, we are not so polite.'],
  ['wichien','Either panda can spike, and fast. You cannot guess which one, so make the wall wider.'],
  ['coach','A double block covers twice the net. Hold ↑ with Space, and wait for the gold. And serve sharp: an ace never reaches their quick feet.']],
  win:[['cap','You blocked like a mountain. We bow to you too, Singapore.'],['coach','Two from two. Korea next week, and they never waste a step.']],
  lose:[['coach','Their spikes went past us. Get Dora near the lane, then go up with two. Again.']]};
STORY.waterdeer = {title:'The World Cup · Group week 3 · Never a wasted step, Seoul', intro:[
  ['coach','The last group week. The Seoul Water Deer. Win and we are in the final.'],
  ['cap','Haneul. I count every step. Tonight I counted how many you will need. Too many.'],
  ['batu','Their lane moves late, like ours did on Tekong. Watch it settle, then block.'],
  ['duo','And we dig like the Pangolins taught us! Keep every rally going!']],
  win:[['cap','Hm. I counted wrong. Congratulations on the final.'],['coach','The final. OCBC Arena. The Sun Bears from Yangon.']],
  lose:[['coach','The lane moved and we went with the first one. Wait for it to settle, then block. Again.']]};
STORY.sunbear = {title:'The World Cup · Final · The power, Yangon', intro:[
  ['coach','OCBC Arena. Twelve thousand seats, all full. The World Cup final.'],
  ['cap','Thura! Captain of the Sun Bears! We hit like a durian falling from the tree. Then we hug you after, win or lose!'],
  ['tukae','Two hitters, fakes, a lane that drifts and steep serves. Everything at once.'],
  ['batu','Big spikes: two of you at the net. Soft drops: stay home. Everything you learnt, all of it tonight.']],
  win:[['cap','Hahaha! World champions! Come here, come here, the hug!'],['wichien','From a void deck in Toa Payoh to the top of the world.'],['coach','World champions. Somebody tell the kopi stall uncle. He will not believe it.']],
  lose:[['coach','So close. Two at the net for the big ones, stay home for the drops, and wait for the lane. Again.']]};

CHALLENGES.tanuki = { txt: `Build the wall: stuff 5 spikes with the double block (${HINT.dblock}).`, stat: 'dblocks', n: 5 };
CHALLENGES.redpanda = { txt: 'Faster than fast: serve 6 aces.', stat: 'aces', n: 6 };
CHALLENGES.waterdeer = { txt: 'Out-tidy them: play a rally of 16 touches.', stat: 'longest', n: 16 };
CHALLENGES.sunbear = { txt: 'Stop the durian: stuff 5 of their spikes at the net.', stat: 'stuffs', n: 5 };

/* ---------- season seven: the King's Cup, Thailand ---------- */
/* Opens once the World Cup final (the Sun Bears) is won. Thailand invites the world champions to the King's Cup, the
   oldest world championship: three weeks in the Bangkok hall, then the final in a lantern-lit arena in Chiang Mai.
   Games to 21; the one new thing is the timeout (see `TIMEOUT` in the engine). The clubs only mix tricks the league
   already taught. */
export const KINGS: Club[] = [
 {id:'hedgehog', name:'Bremen Hedgehogs', short:'Hedgehogs', spr:'hedgehog', hm:1.0, col:'#2e9e48', cap:'Henning', capImg:'/takraw/cap-hedgehog.jpg',
  twist:'The notebook: they write down every spike and read them better as the match goes on, and they dig almost anything. When they start stuffing your spikes, call your timeout (T).',
  p:{dig:0.985, srv:.965, guess:.86, stuff:.92, err:.008, drop:.2, spikeT:0.35, aim:0.94, spd:4.5, power:.15}},
 {id:'snowleopard', name:'Kathmandu Snow Leopards', short:'Snow Leopards', spr:'snowleopard', hm:1.45, col:'#1f4fb8', cap:'Tenzing', capImg:'/takraw/cap-snowleopard.jpg',
  twist:'Patient hunters: either leopard can spike, and they fake until they are sure. Wait for the lane, then block.',
  p:{dig:0.99, srv:.975, guess:.88, stuff:.94, err:.006, drop:.15, spikeT:0.33, aim:0.95, spd:4.9, twoHitters:true, fake:.3, power:.15}},
 {id:'persian', name:'Tehran Persian Leopards', short:'Persian Leopards', spr:'persian', hm:1.5, col:'#f2f2ea', cap:'Dariush', capImg:'/takraw/cap-persian.jpg',
  twist:'The poets: steep serves, headers (spikes off the head, fast) and a lane that drifts late. Get under the serve early and go late on the block.',
  p:{dig:0.996, srv:.98, guess:.92, stuff:.95, err:.005, drop:.25, spikeT:0.32, aim:0.97, spd:4.9, steep:true, header:true, retarget:true, power:.15}},
 {id:'elephant', name:'Chiang Mai Elephants', short:'Elephants', spr:'elephant', hm:1.7, col:'#6a2d9e', cap:'Phlai Kham', capImg:'/takraw/cap-elephant.jpg',
  twist:'The memory: two hitters, fakes, a lane that drifts late and steep serves, and they read every spike you repeat. Everything at once.',
  p:{dig:0.999, srv:.99, guess:.98, stuff:.99, err:.002, drop:.3, spikeT:0.28, aim:0.98, spd:5.0, twoHitters:true, fake:.35, retarget:true, steep:true, power:.15}}];
ALL_CLUBS.push(...KINGS);
export const KINGS_WEEKS = ['Week 1', 'Week 2', 'Week 3', 'Final'];
VENUE_OF.hedgehog = 'bangkok'; VENUE_OF.snowleopard = 'bangkok'; VENUE_OF.persian = 'bangkok'; VENUE_OF.elephant = 'chiangmai';
WIN_BONUS[7] = 90; CH_BONUS[7] = 45;

/** Haneul, the Seoul captain, joins Toa Payoh once the World Cup is won: a ninth teammate */
MATES.push({id:'haneul', name:'Haneul', kind:'Water deer, ex-Water Deer captain', spr:'haneul', img:'/takraw/mate-haneul.webp', hm:1.25,
  perk:'Counts every step: the player you control runs faster, so more balls are reached in time.', train:'Each level: the player you control runs faster again.', best:'you keep arriving a step too late.'});
MATE_OPENS.haneul = { club: 'sunbear', note: 'Joins Toa Payoh for the King’s Cup: win the World Cup.' };

/* after the World Cup final is won the first time (or the first time the league opens on a save that had already won
   it): the invitation to the King's Cup */
export const KINGS_INVITE: Line[] = [
  ['coach','A letter from Bangkok, with a royal seal. The King’s Cup: the oldest world championship in takraw. They want the world champions.'],
  ['haneul','Coach. Haneul, from Seoul. I counted: for Thailand you need one more teammate. I would like to be that one.'],
  ['batu','He counts everything. Even the kopi. Welcome, Haneul.'],
  ['duo','Bremen, Kathmandu, Tehran, and the Chiang Mai Elephants! In Thailand!'],
  ['coach','Three weeks in the Bangkok hall, then the final in Chiang Mai. They will study how we play. So we learn one new thing: the timeout.']];
/* the coach's card for the timeout, played after the invitation; its first use is guided in the first match */
export const TIMEOUT_CARD: Line[] = [
  ['coach','The timeout. Once a match you can call everyone over for a word, even mid-rally. Press T, or the Timeout button at the top right.'],
  ['coach','For the next three rallies (one more for each level of the coach’s clipboard) the perfect spots are bigger, and their blockers forget what they have learnt about our spikes. They have to read us all over again.'],
  ['coach','You get one, so keep it for when they start stuffing your spikes, or when a run of points goes against us. The coach’s clipboard in the Kit tab makes it last longer.']];
/** what the coach says in the huddle, one line a timeout in turn (no dice) */
export const TIMEOUT_TALK = [
  'Breathe. The rings are bigger now: get to the gold middle.',
  'They think they know us. Corners, and change it up.',
  'Forget the score. One rally at a time.'];

STORY.hedgehog = {title:'The King’s Cup · Week 1 · The notebook, Bremen', intro:[
  ['coach','Nimibutr Stadium again, but this time it is the King’s Cup. First, the Bremen Hedgehogs from Germany.'],
  ['cap','Henning. I write down every spike you play. By the second half, I know them all.'],
  ['haneul','He counts like me. When his blockers start stuffing Dora’s spikes, that is when we call the timeout.'],
  ['coach','Press T, or the button at the top right. For a few rallies the perfect spots are bigger and his notebook is no use. And they dig everything, so be patient: long rallies.']],
  win:[['cap','Ja. I must buy a new notebook. Well played.'],['coach','One down. Next week, the Snow Leopards from Kathmandu.']],
  lose:[['coach','His blockers learnt us and we kept spiking the same. Call the timeout when they start stuffing you: T, or the button. Again.']]};
STORY.snowleopard = {title:'The King’s Cup · Week 2 · Patient hunters, Kathmandu', intro:[
  ['coach','Week two. The Snow Leopards, down from the mountains of Nepal.'],
  ['cap','Tenzing. In the mountains we wait a long time before we jump. We are never in a hurry.'],
  ['batu','Fakes, like ours on Tekong. A “?” over the lane means wait. Then block.'],
  ['coach','Either leopard can spike. Get Dora to the lane late, and stuff them.']],
  win:[['cap','You waited longer than we did. That has not happened before.'],['coach','Two from two. Next, Tehran. The Persian Leopards.']],
  lose:[['coach','We jumped at the fakes. Wait for the lane to move, then block. Again.']]};
STORY.persian = {title:'The King’s Cup · Week 3 · The poets, Tehran', intro:[
  ['coach','The last week before the final. The Persian Leopards, from Tehran.'],
  ['cap','Dariush. A poet once wrote: the ball goes up, and only the patient see where it falls.'],
  ['wichien','Steep serves and headers. Get under the ring the moment it shows.'],
  ['coach','Their lane drifts late, so go late. And keep the ball in the gold: perfect touches win this one.']],
  win:[['cap','Tonight the poem was yours. See you in Chiang Mai, I hope from the stands.'],['coach','The final. Chiang Mai. The Elephants, at home.']],
  lose:[['coach','The steep serves rushed us. Run to the ring as soon as it shows, then perfect touches. Again.']]};
STORY.elephant = {title:'The King’s Cup · Final · The memory, Chiang Mai', intro:[
  ['coach','Chiang Mai. A thousand paper lanterns, and the whole of northern Thailand in the stands. The King’s Cup final.'],
  ['cap','Phlai Kham. Welcome to my home. An elephant never forgets, little ones. By the end, I will know every kick you have.'],
  ['tukae','Two hitters, fakes, a drifting lane, steep serves. Everything at once.'],
  ['haneul','So we save the timeout for when he remembers us. Then he must start again.']],
  win:[['cap','I will remember tonight for a very long time. Champions of the King’s Cup.'],['haneul','I counted. Every step was worth it.'],['coach','King’s Cup champions. From one void deck in Toa Payoh. Somebody call the kopi stall uncle.']],
  lose:[['coach','So close. Save the timeout for when they start stuffing our spikes, mix up the corners, and wait for the lane. Again.']]};

CHALLENGES.hedgehog = { txt: 'Outlast the notebook: play a rally of 16 touches.', stat: 'longest', n: 16 };
CHALLENGES.snowleopard = { txt: 'Catch the hunters: stuff 4 of their spikes at the net.', stat: 'stuffs', n: 4 };
CHALLENGES.persian = { txt: 'Write your own poem: win with 30 perfect touches.', stat: 'perfect', n: 30 };
CHALLENGES.elephant = { txt: 'Make them forget: win the final by 4 or more.', stat: 'margin', n: 4 };

/* ---------- season eight: the SEA Games, Singapore ---------- */
/* Opens once the King's Cup final (the Elephants) is won. Singapore hosts the SEA Games, and the club that won the
   world plays for Singapore in the regu: three group weeks in a hall at Singapore Expo, then the final on a court laid
   in the middle of the National Stadium, roof closed. Games to 21; the one new thing is the feint (see `FEINT` in the
   engine). These clubs block early and greedily (`commit`), so the feint pays; otherwise they only mix tricks the
   league already taught. */
export const SEA: Club[] = [
 {id:'saola', name:'Hanoi Saola', short:'Saola', spr:'saola', hm:1.35, col:'#e0457b', cap:'Minh', capImg:'/takraw/cap-saola.jpg',
  twist:'Eager blockers: they jump at the lane Dora shapes for before she even kicks. Call the spike, and while their blocker is in the air, tap the other arrow: the feint.',
  p:{dig:0.92, srv:.97, guess:.86, stuff:.5, err:.01, drop:.2, spikeT:0.33, aim:0.95, spd:4.8, fake:.25, power:.15, commit:true}},
 {id:'komodo', name:'Jakarta Komodos', short:'Komodos', spr:'komodo', hm:1.45, col:'#9ccc3c', cap:'Bima', capImg:'/takraw/cap-komodo.jpg',
  twist:'Slow and sure: steep serves, long arms that dig nearly anything, and blockers that go up early. Get under the serve, keep the rally going, and feint.',
  p:{dig:0.94, srv:.98, guess:.88, stuff:.7, err:.006, drop:.15, spikeT:0.32, aim:0.96, spd:4.8, steep:true, fake:.3, power:.15, commit:true}},
 {id:'douc', name:'Vientiane Douc Langurs', short:'Douc Langurs', spr:'douc', hm:1.3, col:'#c8323a', cap:'Khamla', capImg:'/takraw/cap-douc.jpg',
  twist:'The tricksters: two hitters and fakes, and their lane drifts late. Wait for the lane before you block, and feint their early blockers.',
  p:{dig:0.95, srv:.98, guess:.92, stuff:.8, err:.004, drop:.25, spikeT:0.3, aim:0.97, spd:4.9, twoHitters:true, fake:.35, retarget:true, power:.15, commit:true}},
 {id:'gaur', name:'Kelantan Seladang', short:'Seladang', spr:'gaur', hm:1.7, col:'#aeb6bf', cap:'Awang', capImg:'/takraw/cap-gaur.jpg',
  twist:'The heartland champions: two hitters, fakes, steep serves and power spikes, and blockers that go up early. Everything at once.',
  p:{dig:0.999, srv:.995, guess:.98, stuff:.99, err:.001, drop:.3, spikeT:0.25, aim:0.99, spd:5.2, twoHitters:true, fake:.35, retarget:true, steep:true, power:.05, commit:true}}];
ALL_CLUBS.push(...SEA);
export const SEA_WEEKS = ['Group week 1', 'Group week 2', 'Group week 3', 'Final'];
VENUE_OF.saola = 'expo'; VENUE_OF.komodo = 'expo'; VENUE_OF.douc = 'expo'; VENUE_OF.gaur = 'national';
WIN_BONUS[8] = 100; CH_BONUS[8] = 50;

/** Henning, the Bremen captain, joins Toa Payoh once the King's Cup is won: a tenth teammate */
MATES.push({id:'henning', name:'Henning', kind:'Hedgehog, ex-Hedgehogs captain', spr:'henning', img:'/takraw/mate-henning.webp', hm:1.0,
  perk:'The notebook: he has written down where every hitter likes to aim, so their spikes find the gaps in your court less often.', train:'Each level: their spikes find the gaps less often again.', best:'their spikes keep landing in the gaps between your players.'});
MATE_OPENS.henning = { club: 'elephant', note: 'Joins Toa Payoh for the SEA Games: win the King’s Cup.' };

/* after the King's Cup final is won the first time (or the first league visit on a save that had already won it):
   the call-up to the SEA Games */
export const SEA_INVITE: Line[] = [
  ['coach','A letter from Sport Singapore. Singapore is hosting the SEA Games, and they want the King’s Cup champions to play the regu for Singapore.'],
  ['henning','Coach. Henning, from Bremen. My notebook is full of your spikes, so I would like to be on your side of it now.'],
  ['haneul','He counts almost as well as I do. Welcome, Henning.'],
  ['duo','Hanoi, Jakarta, Vientiane, and the Kelantan Seladang! At home, in Singapore!'],
  ['coach','The group weeks are at Singapore Expo, the final in the National Stadium. These teams block early and greedily. So we learn one new thing: the feint.']];
/* the coach's card for the feint, played after the call-up; offers the feint drill */
export const FEINT_CARD: Line[] = [
  ['coach','The feint. These blockers are greedy: the moment you call the spike, their blocker jumps into the lane you are shaping for.'],
  ['coach','So call the spike with Space as usual. When he jumps, a cyan band flashes over him with an arrow: tap the other arrow, the one it shows, a fresh tap, straight away. Dora switches the spike to the lane it points to, and he is still up there.'],
  ['coach','You have about half a second. Too early and you are only aiming; too late and it is a normal spike, straight into his hands. A feint is a little softer than a real spike, so their diggers get more chances.']];
export const FEINT_DRILL = {id:'feint' as const, title:'Feint drill · The feint', goal:3, txt:'Enzo sets, and you are Dora. Press Space to call the spike. Their blocker jumps into the lane you shaped for and a cyan arrow flashes over him: tap the other arrow, the one it shows, and Dora switches lanes. Too early you are only aiming; too late it is a normal spike. Feint three.'};
export const SKILL_DRILLS = [
  { id: 'curve', unlock: 'snowmonkey', title: 'Curve Serve', goal: 3, txt: 'Press Space to toss. When the ring turns gold, press C to bend the ball. Land three curve serves.' },
  { id: 'counter', unlock: 'bison', title: 'Quick Counter', goal: 2, txt: 'Run to the gold centre for a perfect dig. Let Enzo set, then press Space while the ball rises to Dora. Finish two counters without holding down.' },
  { id: 'rally', unlock: 'lion', title: 'Captain’s Rally', goal: 3, txt: 'Press R or tap Rally to start the boost. Run into the gold centre for three perfect receives before it runs out. Each ball costs one rally. You can recharge here, but only call it once per match.' },
] as const;
export const TRAINING = [...DRILLS, KUDA_DRILL, DIVE_DRILL, DBLOCK_DRILL, FEINT_DRILL, ...SKILL_DRILLS];


STORY.saola = {title:'The SEA Games · Group week 1 · Eager, Hanoi', intro:[
  ['coach','Singapore Expo, and the SEA Games. We play for Singapore now. First, Vietnam: the Hanoi Saola.'],
  ['cap','Minh! Captain! We are so happy to be here, we will block every spike, every one, before you even kick it!'],
  ['henning','I wrote it down: they jump early, every time. So we shape one lane and hit the other.'],
  ['coach','Space to call the spike. When their blocker jumps, tap the other arrow. That is the feint.']],
  win:[['cap','You hit the other way! Every time! How? Okay, okay, next time.'],['coach','One down. Next week, Indonesia: the Jakarta Komodos.']],
  lose:[['coach','We spiked straight into the blocker. Call the spike, wait until he is in the air, then tap the other arrow. Again.']]};
STORY.komodo = {title:'The SEA Games · Group week 2 · Slow and sure, Jakarta', intro:[
  ['coach','Week two. The Komodos, from Jakarta. Big, slow, and very hard to beat.'],
  ['cap','Bima. We are not in a hurry. The ball comes back to us. It always does.'],
  ['wichien','Steep serves, like the Hornbills. Get under the ring the moment it shows.'],
  ['coach','Their long arms dig nearly anything, so be patient. Keep the rally going, and feint when their blocker goes up.']],
  win:[['cap','Hm. This time it did not come back. Well played, Singapore.'],['coach','Two from two. Laos next week, and they love a trick.']],
  lose:[['coach','The steep serves rushed us and the rallies were short. Run to the ring early, and keep the ball alive. Again.']]};
STORY.douc = {title:'The SEA Games · Group week 3 · The tricksters, Vientiane', intro:[
  ['coach','The last group week. The Douc Langurs, from Vientiane. Win and we are in the final, at the National Stadium.'],
  ['cap','Khamla! You like tricks? We have more tricks than you. But you have a new one, I hear. Show me.'],
  ['batu','Two hitters and fakes, and their lane drifts late. A “?” over the lane means wait. Then block.'],
  ['coach','Wall them with the double block: hold ↑ as you press Space, and your teammate jumps with Dora. Their blockers jump early too, so feint them.']],
  win:[['cap','Ha! A trick for a trick, and yours was better. See you in the stands, Singapore!'],['coach','The final. The National Stadium. The Kelantan Seladang.']],
  lose:[['coach','We jumped at their fakes. Wait for the lane to move, then double block, and feint when they block. Again.']]};
STORY.gaur = {title:'The SEA Games · Final · The heartland, National Stadium', intro:[
  ['coach','The National Stadium, roof closed, the whole of Singapore in the stands. The SEA Games final.'],
  ['cap','Awang, of the Kelantan Seladang. In Kelantan every kampung plays takraw. We are glad to meet the best of Singapore in a final.'],
  ['henning','Two hitters, fakes, steep serves, power spikes. And their blockers go up early, like all of them.'],
  ['coach','Everything you have learnt. Wait for the lane, double block the big ones, and feint their greedy blockers.']],
  win:[['cap','A good final. A very good final. The gold is yours, Singapore. Come to Kelantan one day, and we play again.'],['henning','I will write this one down twice.'],['coach','SEA Games champions. Gold, for Singapore, from one void deck in Toa Payoh.']],
  lose:[['coach','So close. Feint their early blockers, double block their power spikes, and wait for the lane. Again.']]};

CHALLENGES.saola = { txt: `Fool the eager blockers: play 4 feints (${HINT.feint}).`, stat: 'feints', n: 4 };
CHALLENGES.komodo = { txt: 'Outlast the long arms: play a rally of 16 touches.', stat: 'longest', n: 16 };
CHALLENGES.douc = { txt: 'A wall for the tricksters: stuff 3 spikes with the double block.', stat: 'dblocks', n: 3 };
CHALLENGES.gaur = { txt: 'Win the gold in style: win the final by 3 or more.', stat: 'margin', n: 3 };

/* ---------- season nine: the Asian Games, Aichi–Nagoya ---------- */
/* Opens once the SEA Games final (the Seladang) is won. The SEA Games champions play the regu for Singapore at the
   Asian Games in Japan: three group weeks in a sports hall in Nagoya, then the final in IG Arena. Every match is best of
   three sets to 11, as at the cup, and each club changes its style between sets (`sets`), so a different teammate's
   perk pays in set two. The one new thing is the bench (see `sub` in the engine). Each style only mixes tricks the
   league already taught, and each answers to a teammate's "Pick when" line. */
export const ASIA: Club[] = [
 {id:'markhor', name:'Lahore Markhor', short:'Markhor', spr:'markhor', hm:1.55, col:'#6b4226', cap:'Zaman', capImg:'/takraw/cap-markhor.jpg',
  twist:'Two faces: in set one, fakes and a lane that drifts late; in set two they stop faking and read Dora’s spikes. Bench a teammate for set two and sub them in (B).',
  quick:'Fakes, and a lane that drifts late.',
  p:{dig:0.94, srv:.97, guess:.85, stuff:.8, err:.007, drop:.2, spikeT:0.32, aim:0.95, spd:4.8, fake:.45, retarget:true, power:.15},
  sets:[{txt:'Set two: the Markhor stop faking and start reading Dora’s spikes.', p:{dig:0.94, srv:.97, guess:.99, stuff:.97, err:.007, drop:.2, spikeT:0.32, aim:0.95, spd:4.8, power:.15}}]},
 {id:'loris', name:'Colombo Slender Lorises', short:'Lorises', spr:'loris', hm:1.0, col:'#b39ae6', cap:'Nimal', capImg:'/takraw/cap-loris.jpg',
  twist:'Big eyes: in set one, soft drops and spikes into the gaps between your players; in set two, either loris spikes, fast and away from Dora. Bench a teammate for set two and sub them in (B).',
  quick:'Big eyes: soft drops, and spikes into the gaps between your players.',
  p:{dig:0.95, srv:.975, guess:.88, stuff:.85, err:.006, drop:.45, spikeT:0.32, aim:0.995, spd:5.0, power:.15},
  sets:[{txt:'Set two: either loris spikes now, fast and into the lane away from Dora.', p:{dig:0.95, srv:.975, guess:.88, stuff:.85, err:.006, drop:.1, spikeT:0.28, aim:0.99, spd:5.0, twoHitters:true, power:.15}}]},
 {id:'goldmonkey', name:'Hangzhou Golden Monkeys', short:'Golden Monkeys', spr:'goldmonkey', hm:1.3, col:'#18bfd6', cap:'Jin', capImg:'/takraw/cap-goldmonkey.jpg',
  twist:'Acrobats: in set one they dig almost everything, so the rallies go long; in set two, the fastest spikes of the Games. Bench a teammate for set two and sub them in (B).',
  quick:'Acrobats: they dig almost everything, so the rallies go long.',
  p:{dig:0.995, srv:.975, guess:.88, stuff:.85, err:.004, drop:.2, spikeT:0.34, aim:0.95, spd:5.3, power:.15},
  sets:[{txt:'Set two: the Golden Monkeys spike faster than anyone at the Games.', p:{dig:0.95, srv:.975, guess:.88, stuff:.85, err:.005, drop:.15, spikeT:0.23, aim:0.97, spd:5.0, power:.15}}]},
 {id:'snowmonkey', name:'Nagoya Snow Monkeys', short:'Snow Monkeys', spr:'snowmonkey', hm:1.4, col:'#a8329a', cap:'Kenji', capImg:'/takraw/cap-snowmonkey.jpg',
  twist:'The hot springs: in set one they read Dora’s spikes; in set two, two hitters, fakes and a lane that drifts late; in a third set, all of it at once.',
  quick:'The hot springs: they read Dora’s spikes, and serve steep.',
  p:{dig:0.995, srv:.99, guess:.995, stuff:.99, err:.001, drop:.2, spikeT:0.27, aim:0.98, spd:5.3, power:.05, steep:true},
  sets:[{txt:'Set two: the Snow Monkeys stop reading and start faking, and their lane drifts late.', p:{dig:0.995, srv:.99, guess:.9, stuff:.9, err:.001, drop:.25, spikeT:0.26, aim:0.99, spd:5.3, twoHitters:true, fake:.5, retarget:true, power:.05, steep:true}},
   {txt:'Set three: the Snow Monkeys read your spikes and fake theirs, all at once.', p:{dig:0.995, srv:.99, guess:.98, stuff:.97, err:.001, drop:.25, spikeT:0.26, aim:0.99, spd:5.3, twoHitters:true, fake:.45, retarget:true, power:.05, steep:true}}]}];
ALL_CLUBS.push(...ASIA);
export const ASIA_WEEKS = ['Group week 1', 'Group week 2', 'Group week 3', 'Final'];
VENUE_OF.markhor = 'nagoya'; VENUE_OF.loris = 'nagoya'; VENUE_OF.goldmonkey = 'nagoya'; VENUE_OF.snowmonkey = 'igarena';
WIN_BONUS[9] = 110; CH_BONUS[9] = 55;
/** the ice box (season nine's kit): a teammate who has just come on from the bench plays their first `rallies` rallies a
 *  level with their perk `step` training level stronger (+0 at level 0, and nothing without a sub) */
UPGRADES.push({id:'icebox', n:'Ice box', img:'/takraw/icebox.webp', costs:[110,160,230], pro:0, opens:'gaur', note:'Opens when you win the SEA Games', txt:'Each level: a teammate who has just come on from the bench plays 3 more rallies with their perk one training level stronger.'});
export const ICE = { rallies: 3, step: 1 };

/** Bima, the Jakarta captain, joins Toa Payoh once the SEA Games are won: an eleventh teammate. His perk is the rally's
 *  length: at the end of every rally of `long` touches or more, won or lost, the Sepak meter fills `fill` (of its 5),
 *  `step` more a training level */
MATES.push({id:'bima', name:'Bima', kind:'Komodo dragon, ex-Komodos captain', spr:'bima', img:'/takraw/mate-bima.webp', hm:1.45,
  perk:'Slow and sure: after every long rally (8 touches or more), won or lost, the Sepak meter fills by a fifth.', train:'Each level: a long rally fills the Sepak meter a little more.', best:'the rallies run long and your Sepak meter is slow to fill.'});
MATE_OPENS.bima = { club: 'gaur', note: 'Joins Toa Payoh for the Asian Games: win the SEA Games.' };
export const BIMA = { long: 8, fill: 1, step: .1 };

/* after the SEA Games final is won the first time (or the first league visit on a save that had already won it): the
   call-up to the Asian Games */
export const ASIA_INVITE: Line[] = [
  ['coach','A letter from the Singapore National Olympic Council. The Asian Games, in Aichi and Nagoya, Japan. They want the SEA Games champions to play the regu for Singapore.'],
  ['bima','Coach. Bima, from Jakarta. At the SEA Games you were never in a hurry either. Let me come to Japan with you.'],
  ['henning','I timed his rallies at the SEA Games: the longest of anyone. Welcome, Bima.'],
  ['duo','Lahore, Colombo, Hangzhou, and the Nagoya Snow Monkeys! In Japan!'],
  ['coach','Every match is best of three sets, like the cup, and these teams change how they play between sets. So we learn one new thing: the bench.']];
/* the coach's card for the bench, played after the call-up; its first use is guided in the first match */
export const BENCH_CARD: Line[] = [
  ['coach','The bench. In the Teammate tab, pick a second teammate for the bench, next to the one on court. Only the one on court uses their perk.'],
  ['coach','Once a set, press B, or the Sub button at the top right: your bench teammate comes on from the next rally, and the other one sits on the bench.'],
  ['coach','These teams change their style between sets. Read what set two brings, and sub in the teammate whose “Pick when” fits it. The ice box in the Kit tab keeps a fresh sub sharper for their first rallies.']];

STORY.markhor = {title:'The Asian Games · Group week 1 · Two faces, Lahore', intro:[
  ['coach','Nagoya, Japan. The Asian Games. Every match is best of three sets, like the cup. First, Pakistan: the Lahore Markhor.'],
  ['cap','Zaman. In set one we fake. In set two we read you. We have two faces, Singapore, and both are proud.'],
  ['batu','Fakes and a drifting lane in set one. Put me on court: I see them coming.'],
  ['wichien','In set two they read Dora’s spikes. Put me on the bench in the Teammate tab, and sub me in when set two starts: B, or the Sub button.']],
  win:[['cap','Two faces, and you had an answer for both. Well played, Singapore.'],['coach','One down. Next week, Sri Lanka: the Colombo Slender Lorises.']],
  lose:[['coach','Batu on court for their fakes, Wichien on the bench for their reading. Sub him in when set two starts: B, or the Sub button. Again.']]};
STORY.loris = {title:'The Asian Games · Group week 2 · Big eyes, Colombo', intro:[
  ['coach','Week two. The Slender Lorises, from Colombo. They look sleepy. They are not.'],
  ['cap','Nimal. Um. Hello. In set one we place the ball. In set two we hit it, quite fast. Sorry in advance.'],
  ['henning','In set one they aim at the gaps between us. My notebook knows where. Start with me.'],
  ['coach','In set two either loris spikes, into the lane away from Dora. Kopi on the bench: he glides along the net, so her block reaches wider. Sub him in for set two.']],
  win:[['cap','You were awake the whole time. Good game, Singapore.'],['coach','Two from two. China next week: the Golden Monkeys from Hangzhou.']],
  lose:[['coach','Henning for the gaps in set one, then Kopi on for set two, when their spikes go wide of Dora. Again.']]};
STORY.goldmonkey = {title:'The Asian Games · Group week 3 · The acrobats, Hangzhou', intro:[
  ['coach','The last group week. The Golden Monkeys, from Hangzhou. Win and we play the final at IG Arena.'],
  ['cap','Jin! Set one, we dig everything, everything! Set two, we spike so fast you will still be running!'],
  ['bima','In set one the rallies go on and on. Slow and sure: every long rally fills our Sepak meter. Start with me.'],
  ['haneul','In set two their spikes are the fastest here. I count the steps, so you get there in time. Bench me, and sub me in for set two.']],
  win:[['cap','Wah, you kept up! I will cheer for you in the final, Singapore!'],['coach','The final. IG Arena. The Nagoya Snow Monkeys, at home.']],
  lose:[['coach','Bima for the long rallies in set one, then Haneul on for the fast spikes in set two. Again.']]};
STORY.snowmonkey = {title:'The Asian Games · Final · The hot springs, IG Arena', intro:[
  ['coach','IG Arena, Nagoya. The Asian Games final, against the home side, and the whole of Japan watching.'],
  ['cap','Kenji. We are calm, like the hot springs. In each set we play a different way. If there is a third, we play all of them.'],
  ['wichien','Set one, they read Dora’s spikes. Set two, fakes and a drifting lane.'],
  ['coach','So: Wichien on court, Batu on the bench for set two. A third set is both at once, so sub again if the one on the bench would help more.']],
  win:[['cap','The water was warm tonight, but you were warmer. Gold for Singapore. Congratulations.'],['bima','Slow and sure. All the way to Japan.'],['coach','Asian Games champions. Gold, for Singapore, from one void deck in Toa Payoh.']],
  lose:[['coach','So close. Wichien for their reading, Batu for their fakes, and sub when the set changes. Again.']]};

CHALLENGES.markhor = { txt: 'Two faces, two answers: win in straight sets, 2–0.', stat: 'sets', n: 2 };
CHALLENGES.loris = { txt: 'Wake up the wall: stuff 4 of their spikes at the net.', stat: 'stuffs', n: 4 };
CHALLENGES.goldmonkey = { txt: 'Outlast the acrobats: play a rally of 18 touches.', stat: 'longest', n: 18 };
CHALLENGES.snowmonkey = { txt: 'Gold in style: win the final by 6 or more points over the sets.', stat: 'margin', n: 6 };

/* ---------- season ten: the ISTAF World Tour ---------- */
/* Opens once the Asian Games final (the Snow Monkeys) is won. Singapore goes global on the ISTAF World Tour:
   two sunset stops on Copacabana beach in Rio, then two grand nights at Palais des Sports in Paris. First to 21,
   win by two. The one new thing is the curve serve (C while the serve ring is gold). Platinum upgrade levels 8–9,
   platinum training 8–9, and the Feiyue / Onitsuka Tiger shoes also open here. */
export const TOUR: Club[] = [
 {id:'macaw', name:'Rio Scarlet Macaws', short:'Macaws', spr:'macaw', hm:1.35, col:'#e63946', cap:'Rafael', capImg:'/takraw/cap-macaw.jpg',
  twist:'Carnival spin: steep serves and sharp headers on Copacabana beach. Use the curve serve (C on the gold serve ring) to bend past their back court.',
  p:{dig:0.96, srv:.975, guess:.86, stuff:.86, err:.005, drop:.2, spikeT:0.31, aim:0.96, spd:5.0, steep:true, header:true, power:.12}},
 {id:'puma', name:'Buenos Aires Pumas', short:'Pumas', spr:'puma', hm:1.4, col:'#d9822b', cap:'Mateo', capImg:'/takraw/cap-puma.jpg',
  twist:'Two prowlers: either puma pounces with a heavy power spike. Use the double block (↑ + Space) and bend your curve serves wide.',
  p:{dig:0.965, srv:.98, guess:.88, stuff:.88, err:.004, drop:.18, spikeT:0.29, aim:0.97, spd:5.1, twoHitters:true, power:.6}},
 {id:'rooster', name:'Lyon Gallic Roosters', short:'Roosters', spr:'rooster', hm:1.3, col:'#2e62c7', cap:'Luc', capImg:'/takraw/cap-junglefowl.jpg',
  twist:'Paris flair: greedy blockers who jump early and trick lanes that fake late. Feint past their wall and keep your curve serves sharp.',
  p:{dig:0.97, srv:.98, guess:.9, stuff:.9, err:.003, drop:.25, spikeT:0.29, aim:0.97, spd:5.2, fake:.42, commit:true, power:.15}},
 {id:'bison', name:'Chicago Lakefront Bison', short:'Bison', spr:'bison', hm:1.58, col:'#8a5a2b', cap:'Darius', capImg:'/takraw/cap-gaur.jpg',
  twist:'The World Tour final: thunderous power spikes, a lane that drifts late, and an unyielding back court. Mix curve serves, feints and double blocks.',
  p:{dig:0.988, srv:.988, guess:.93, stuff:.94, err:.002, drop:.2, spikeT:0.265, aim:0.985, spd:5.3, power:.52, retarget:true, twoHitters:true}}];
ALL_CLUBS.push(...TOUR);
export const TOUR_WEEKS = ['Stop 1 · Rio', 'Stop 2 · Rio', 'Stop 3 · Paris', 'World Tour Final'];
VENUE_OF.macaw = 'rio'; VENUE_OF.puma = 'rio'; VENUE_OF.rooster = 'paris'; VENUE_OF.bison = 'paris';
WIN_BONUS[10] = 120; CH_BONUS[10] = 65;

/** curve serve (season ten): C on the gold serve ring bends the ball laterally in mid-air; chalk cuts rival receive odds further */
export const CURVE = { T: .8, peak: 1.05, odds: .78, chalk: .04, bend: 1.15 };
/** Kenji, the Nagoya Snow Monkeys captain, joins once the Asian Games are won: twelfth teammate */
export const KENJI = { at: 6, perf: .18, step: .05 };
MATES.push({id:'kenji', name:'Kenji', kind:'Japanese macaque, ex-Snow Monkeys captain', spr:'kenji', img:'/takraw/mate-kenji.webp', hm:1.35,
  perk:'Hot-spring calm: once a rally reaches 6 touches, every perfect spot grows 18% for the rest of the rally.', train:'Each level: even bigger perfect spots once a rally hits 6 touches.', best:'rallies stay long and you want automatic perfect touches late in the exchange.'});
MATE_OPENS.kenji = { club: 'snowmonkey', note: 'Joins Toa Payoh for the World Tour: win the Asian Games.' };

UPGRADES.push(
  {id:'chalk', n:'Resin grip chalk', img:'/takraw/tape.webp', filter:'hue-rotate(210deg) saturate(1.7) brightness(1.05)', costs:[110,170,240], pro:0, opens:'snowmonkey', note:'Opens when you win the Asian Games', group:'bag', txt:'Each level: your curve serves (C) bend sharper and are harder for rivals to receive.'},
  {id:'socks', n:'Compression socks', img:'/takraw/sleeves.webp', filter:'hue-rotate(120deg) saturate(1.5) brightness(1.06)', costs:[100,160,230], pro:0, opens:'snowmonkey', note:'Opens when you win the Asian Games', group:'bag', txt:'Each level: once a rally reaches 6 touches, your whole squad runs 4% faster.'},
  {id:'icebath', n:'Recovery ice bath', img:'/takraw/icebox.webp', filter:'hue-rotate(15deg) saturate(1.6) brightness(1.1)', costs:[140,210,290], pro:0, opens:'snowmonkey', note:'Opens when you win the Asian Games', group:'club', txt:'Each level: start sets 2 and 3 with +0.5 extra Sepak meter already filled.'},
);
export const TOUR_GEAR = { socksAt: 6, socksSpd: .04, icebath: .5 };

export const TOUR_INVITE: Line[] = [
  ['coach','Fresh off the plane from Nagoya, and ISTAF is already calling. Singapore has been invited onto the World Tour: Rio de Janeiro and Paris.'],
  ['kenji','Coach. Kenji, from Nagoya. The hot springs taught me to stay calm in long rallies. Let me travel with you on the World Tour.'],
  ['bima','Long rallies, calm feet. You and I will get along, Kenji.'],
  ['duo','Copacabana beach and Paris! And the shop unlocked Platinum kit levels and new shoes too!'],
  ['coach','Global crowds, windy beaches and heavy servers. So we learn one new weapon: the curve serve.']];
export const CURVE_CARD: Line[] = [
  ['coach','The curve serve. After Enzo tosses your serve and the gold ring lights up, press C instead of Space.'],
  ['coach','Hold ← or → to choose the corner. The ball bends sideways in mid-air and drops sharply, throwing their receivers off balance.'],
  ['coach','Resin grip chalk in the Match-day bag makes the curve bite even harder, and Platinum levels 8–9 plus Feiyue and Onitsuka Tiger shoes are now open in the Kit tab.']];

STORY.macaw = {title:'The World Tour · Stop 1 · Copacabana, Rio', intro:[
  ['coach','Rio de Janeiro. Copacabana sand under sunset lights. A sea breeze speeds the ball up just a touch. First up: the Rio Scarlet Macaws.'],
  ['cap','Bem-vindos, Singapore! Rafael here. On our beach, the ball dances in the wind. Show us your spin!'],
  ['kenji','Stay calm when rallies stretch out. Put me on court if you want bigger perfect spots after six touches.']],
  win:[['cap','Que curva! That bending serve had my feathers spinning. Good luck on the tour, Singapore!'],['coach','One down in Rio. Next up: the Buenos Aires Pumas.']],
  lose:[['coach','Watch the sea breeze on Copacabana, and try pressing C on the gold serve ring to bend it past them. Again.']]};
STORY.puma = {title:'The World Tour · Stop 2 · The Prowlers, Rio', intro:[
  ['coach','Still on Copacabana, against the Buenos Aires Pumas. Either puma hits hard, and their spikes punch through a single block.'],
  ['cap','Mateo. You beat the Macaws with style, Singapore. Now let us see if your wall holds against two hitters.'],
  ['duo','Double block ready! Hold ↑ and Space on the gold lane!']],
  win:[['cap','Fierce wall, Singapore. You earned your flight to Paris.'],['coach','Two from two in Rio. Pack your jackets: Palais des Sports, Paris is next.']],
  lose:[['coach','Use the double block against their power spikes, and bend your curve serves into the corners. Again.']]};
STORY.rooster = {title:'The World Tour · Stop 3 · Palais des Sports, Paris', intro:[
  ['coach','Paris! Blue lights, roaring stands, and the Lyon Gallic Roosters. Their blockers jump early and their hitters love a fake.'],
  ['cap','Bonsoir, Singapore! Luc, captain of Lyon. You think you know the feint? Show Paris!'],
  ['henning','Greedy blockers and late fakes. Remember the cyan arrow when their blocker commits.']],
  win:[['cap','Magnifique! You sold me the dummy twice! The final is yours to take, Singapore.'],['coach','One match from the World Tour trophy. Chicago’s Lakefront Bison wait in the final.']],
  lose:[['coach','Wait out their fakes and feint around their early blockers. Again.']]};
STORY.bison = {title:'The World Tour · Final · Palais des Sports, Paris', intro:[
  ['coach','The World Tour Final in Paris. The Chicago Lakefront Bison: huge power, drifting lanes, and iron defense.'],
  ['cap','Darius. From Lake Michigan to Paris, nobody has outlasted us yet. Give us everything you have, Singapore.'],
  ['kenji','Steady breathing. Long rallies are ours. Let us bring the World Tour home.']],
  win:[['cap','What a battle! That curve serve and that heart—world-class, Singapore. Respect.'],['kenji','From Nagoya to Rio to Paris. Worth every step.'],['coach','ISTAF World Tour champions! From a void deck in Toa Payoh to the whole planet.']],
  lose:[['coach','Double block their power spikes, track the drifting lane, and keep bending those curve serves. Again.']]};

CHALLENGES.macaw = { txt: 'Bend it like Rio: land 4 curve serves (C on the gold ring).', stat: 'curves', n: 4 };
CHALLENGES.puma = { txt: 'Tame the prowlers: stuff 4 of their spikes at the net.', stat: 'stuffs', n: 4 };
CHALLENGES.rooster = { txt: 'Fool Paris: score with 3 feints past their early blockers.', stat: 'feints', n: 3 };
CHALLENGES.bison = { txt: 'World Tour class: win the final by 8 or more points.', stat: 'margin', n: 8 };

/* ---------- season eleven: the Olympic Exhibition, Los Angeles ---------- */
/* Opens once the World Tour final (the Bison) is won. Best of three sets, each to 11, with multi-set style switches.
   The one new thing is the quick counter: a perfect dig or dive save charges a glowing counter rally, making Dora's
   next spike faster and much harder to read. Rafael joins from Rio; Video analyst tablet & Li-Ning shoes open. */
export const OLYMPIC: Club[] = [
 {id:'kangaroo', name:'Sydney Red Kangaroos', short:'Kangaroos', spr:'kangaroo', hm:1.6, col:'#d4522a', cap:'Lachlan', capImg:'/takraw/cap-kangaroo.jpg',
  twist:'Outback bounce: set one brings twin hitters; set two switches to soft drops and late drifting lanes. Turn your digs into quick counters!',
  quick:'Outback bounce: springy twin hitters with sharp placement.',
  p:{dig:0.96, srv:.98, guess:.88, stuff:.88, err:.004, drop:.18, spikeT:0.285, aim:0.97, spd:5.15, twoHitters:true, power:.18},
  sets:[{txt:'Set two: the Kangaroos switch to soft drops and drifting lanes.', p:{dig:0.965, srv:.98, guess:.88, stuff:.88, err:.004, drop:.42, spikeT:0.295, aim:0.985, spd:5.2, retarget:true, power:.15}}]},
 {id:'eagle', name:'Denver Golden Eagles', short:'Eagles', spr:'eagle', hm:1.58, col:'#b8860b', cap:'Elena', capImg:'/takraw/cap-heron.jpg',
  twist:'High altitude: set one has steep serves and greedy blockers; set two unleashes relentless power spikes.',
  quick:'High altitude: steep serves and greedy blockers.',
  p:{dig:0.975, srv:.985, guess:.91, stuff:.91, err:.003, drop:.18, spikeT:0.28, aim:0.98, spd:5.2, steep:true, commit:true, power:.15},
  sets:[{txt:'Set two: the Eagles stop committing early and unleash heavy power spikes.', p:{dig:0.975, srv:.985, guess:.92, stuff:.93, err:.003, drop:.15, spikeT:0.265, aim:0.98, spd:5.2, steep:true, power:.5, twoHitters:true}}]},
 {id:'panda', name:'Chengdu Giant Pandas', short:'Pandas', spr:'panda', hm:1.48, col:'#2f8f5b', cap:'Mei', capImg:'/takraw/cap-panda.jpg',
  twist:'Bamboo wall: set one digs almost everything and fakes late; set two brings twin power hitters to break long rallies.',
  quick:'Bamboo wall: they dig almost everything and fake late.',
  p:{dig:0.992, srv:.985, guess:.92, stuff:.9, err:.003, drop:.25, spikeT:0.3, aim:0.975, spd:5.3, fake:.44, power:.15},
  sets:[{txt:'Set two: the Pandas unleash twin power hitters at the net.', p:{dig:0.985, srv:.985, guess:.93, stuff:.92, err:.003, drop:.18, spikeT:0.255, aim:0.985, spd:5.3, twoHitters:true, power:.45}}]},
 {id:'lion', name:'Nairobi Savanna Lions', short:'Lions', spr:'lion', hm:1.52, col:'#d49b1a', cap:'Juma', capImg:'/takraw/cap-lion.jpg',
  twist:'Olympic Final: set one pairs power spikes with fakes; set two switches to greedy blockers and drifting lanes; set three unleashes everything.',
  quick:'Savanna royalty: heavy power spikes and fearless fakes.',
  p:{dig:0.99, srv:.99, guess:.95, stuff:.95, err:.0015, drop:.2, spikeT:0.255, aim:0.988, spd:5.35, power:.45, fake:.46, twoHitters:true},
  sets:[{txt:'Set two: the Lions lock down the net with greedy blockers and drifting lanes.', p:{dig:0.99, srv:.99, guess:.96, stuff:.95, err:.0015, drop:.24, spikeT:0.255, aim:0.99, spd:5.35, commit:true, retarget:true, steep:true}},
   {txt:'Set three: the Lions roar with power, fakes and drifting lanes all at once.', p:{dig:0.992, srv:.99, guess:.97, stuff:.96, err:.001, drop:.22, spikeT:0.245, aim:0.99, spd:5.38, power:.48, fake:.46, retarget:true, twoHitters:true}}]}];
ALL_CLUBS.push(...OLYMPIC);
export const OLYMPIC_WEEKS = ['Group match 1', 'Group match 2', 'Semi-final', 'Olympic Final'];
VENUE_OF.kangaroo = 'la'; VENUE_OF.eagle = 'la'; VENUE_OF.panda = 'olympic'; VENUE_OF.lion = 'olympic';
WIN_BONUS[11] = 135; CH_BONUS[11] = 75;

/** quick counter (season eleven): after a perfect dig or dive save, our spike on that rally flies faster and fools blockers */
export const COUNTER = { T: .88, read: .65, tabletT: .03, tabletDig: .07 };
/** Rafael, the Rio Scarlet Macaws captain, joins once the World Tour is won: thirteenth teammate */
export const RAFAEL = { srv: .12, step: .03, curveT: .93 };
MATES.push({id:'rafael', name:'Rafael', kind:'Scarlet macaw, ex-Macaws captain', spr:'rafael', img:'/takraw/mate-rafael.webp', hm:1.3,
  perk:'Copa spin: your serves and curve serves dip faster and are 12% harder for rivals to receive.', train:'Each level: serves dip even sharper and cut rival receive odds further.', best:'you love winning quick points from the baseline with kuda and curve serves.'});
MATE_OPENS.rafael = { club: 'bison', note: 'Joins Toa Payoh for the Olympic Exhibition: win the World Tour.' };

UPGRADES.push(
  {id:'tablet', n:'Video analyst tablet', img:'/takraw/clipboard.webp', filter:'hue-rotate(175deg) saturate(1.7) brightness(1.08)', costs:[120,180,260], pro:0, opens:'bison', note:'Opens when you win the World Tour', group:'bag', txt:'Each level: quick counters fly faster and rivals dig 7% fewer of your counter spikes.'},
);

export const OLYMPIC_INVITE: Line[] = [
  ['coach','The Olympic committee just announced a sepia-gold dream: sepak takraw as a showcase exhibition in Los Angeles. Singapore is in!'],
  ['rafael','Olá, amigos! Rafael from Rio. If takraw is going to the Olympic stage, I want to serve curves beside Dora and Enzo!'],
  ['duo','Los Angeles! Best-of-three sets under the five-ring lights!'],
  ['coach','Every team here hits like lightning. So we sharpen one instinct: turn every perfect dig or dive straight into a Quick Counter!']];
export const COUNTER_CARD: Line[] = [
  ['coach','The quick counter. Whenever you make a perfect dig of their spike—or pop up a dive save—your rally glows emerald.'],
  ['coach','Spike on that counter sequence and Dora launches an instant Quick Counter: faster over the net and much harder for their blockers to read.'],
  ['coach','The Video analyst tablet in the Match-day bag makes counters even deadlier, and Li-Ning Ranger Pro shoes are now open in the Kit tab.']];

STORY.kangaroo = {title:'Olympic Exhibition · Match 1 · Venice Pavilion, LA', intro:[
  ['coach','Los Angeles, bright California sun, best of three sets. First up: the Sydney Red Kangaroos. Twin hitters in set one, soft drops and drifting lanes in set two.'],
  ['cap','G’day, Singapore! Lachlan here. Let’s give LA a show they’ll never forget.'],
  ['rafael','Start sharp, and when you dig their spikes cleanly, punish them straight back with a Quick Counter!']],
  win:[['cap','Crikey, that counter came back faster than we hit it! Good on ya, Singapore.'],['coach','First Olympic win on the board. Denver’s Golden Eagles are next.']],
  lose:[['coach','Sub your bench between sets when they switch styles, and punish every clean dig with a Quick Counter. Again.']]};
STORY.eagle = {title:'Olympic Exhibition · Match 2 · High Altitude, LA', intro:[
  ['coach','The Denver Golden Eagles. Steep serves and greedy blockers in set one; pure power spikes in set two.'],
  ['cap','Elena, Denver. On home soil we own the air. Ready your feints, Singapore.'],
  ['henning','Watch their early blockers in set one, then swap your bench for set two’s power spikes.']],
  win:[['cap','Clean feints, lightning counters. You belong in the big arena, Singapore.'],['coach','Through to the Olympic Arena semi-final! Chengdu’s Giant Pandas await.']],
  lose:[['coach','Feint past their set-one blockers, then double block their set-two power spikes. Again.']]};
STORY.panda = {title:'Olympic Exhibition · Semi-final · Olympic Arena, LA', intro:[
  ['coach','The Olympic Arena, five-ring lights overhead, half the world watching. Semi-final against the Chengdu Giant Pandas.'],
  ['cap','Welcome to the big stage, Singapore. I am Mei. In set one we dig everything; in set two we strike like thunder.'],
  ['bima','Long rallies in set one fill our meter fast—then sub in your blockers for set two.']],
  win:[['cap','Even our deepest digs could not stop your counters. Go win the gold, Singapore!'],['coach','The Olympic Exhibition Final is next. Nairobi’s Savanna Lions stand across the net.']],
  lose:[['coach','Be patient against their set-one wall, then answer their set-two twin hitters with blocks and counters. Again.']]};
STORY.lion = {title:'Olympic Exhibition · Final · Olympic Arena, LA', intro:[
  ['coach','The Olympic Exhibition Final in Los Angeles. The Nairobi Savanna Lions: power, fakes, greedy blockers and pride.'],
  ['cap','Juma, of Nairobi. All of Africa and all of Asia are watching tonight. Let our regu play a final for the ages, Singapore!'],
  ['duo','For Singapore, and for everyone back home at Block 92!']],
  win:[['cap','Magnificent! You met every roar with a sharper strike. Olympic gold belongs to Singapore!'],['rafael','Gold under the LA lights! What a night!'],['coach','Olympic Exhibition champions! Wait until the kopi stall uncle hears about this one.']],
  lose:[['coach','Read each set change from the ticker, use your bench and timeout wisely, and ride your Quick Counters. Again.']]};

CHALLENGES.kangaroo = { txt: 'Defense into offense: land 4 quick counters off clean digs.', stat: 'counters', n: 4 };
CHALLENGES.eagle = { txt: 'Command the air: win in straight sets, 2–0.', stat: 'sets', n: 2 };
CHALLENGES.panda = { txt: 'Outlast the bamboo wall: play a rally of 22 touches.', stat: 'longest', n: 22 };
CHALLENGES.lion = { txt: 'Olympic gold in style: win the final by 6 or more across sets.', stat: 'margin', n: 6 };

/* ---------- season twelve: World Legends Homecoming (Toa Payoh CC) ---------- */
/* Opens once the Olympic Exhibition final (the Lions) is won. Full circle: the world's greatest legends fly to
   Singapore to play Toa Payoh CC on home soil—two festival nights at Block 92, then two golden nights under the
   Toa Payoh CC floodlights. Best of three sets, multi-set styles, playing once again as Toa Payoh CC (`sg: false`).
   The one new thing is Captain's Rally (R or button, once a match). Juma joins; Trophy cabinet & Nike Air Zoom Hyperace open. */
export const LEGENDS: Club[] = [
 {id:'dragon', name:'Kuala Lumpur Legends', short:'KL Legends', spr:'dragon', hm:1.48, col:'#1e8f68', cap:'Datuk Zain', capImg:'/takraw/cap-komodo.jpg',
  twist:'Classic mastery: set one weaves steep serves and soft drops; set two unleashes twin hitters. Fire up Captain’s Rally (R) when the crowd roars!',
  quick:'Classic mastery: steep serves, soft drops and surgical placement.',
  p:{dig:0.98, srv:.985, guess:.92, stuff:.9, err:.0025, drop:.42, spikeT:0.275, aim:0.985, spd:5.2, steep:true, power:.18},
  sets:[{txt:'Set two: the KL Legends unleash twin hitters down both sidelines.', p:{dig:0.98, srv:.985, guess:.93, stuff:.92, err:.0025, drop:.18, spikeT:0.255, aim:0.988, spd:5.25, twoHitters:true, steep:true, power:.35}}]},
 {id:'garuda', name:'Bangkok Royal Garudas', short:'Garudas', spr:'garuda', hm:1.45, col:'#c92a42', cap:'Somchai', capImg:'/takraw/cap-peacock.jpg',
  twist:'Royal wings: set one pairs greedy blockers with fakes; set two unleashes pure power spikes.',
  quick:'Royal wings: greedy blockers and razor-sharp fakes.',
  p:{dig:0.985, srv:.99, guess:.94, stuff:.93, err:.002, drop:.22, spikeT:0.265, aim:0.985, spd:5.3, commit:true, fake:.48, power:.2},
  sets:[{txt:'Set two: the Royal Garudas hammer heavy power spikes over the net.', p:{dig:0.985, srv:.99, guess:.94, stuff:.94, err:.002, drop:.16, spikeT:0.245, aim:0.99, spd:5.32, power:.55, twoHitters:true}}]},
 {id:'phoenix', name:'Asia All-Stars', short:'All-Stars', spr:'phoenix', hm:1.38, col:'#e85d04', cap:'Master Ren', capImg:'/takraw/cap-goldmonkey.jpg',
  twist:'Back at Toa Payoh CC: set one digs everything; set two brings greedy blockers and drifting lanes; set three turns up the pace.',
  quick:'All-Star brilliance: relentless defense and blazing tempo.',
  p:{dig:0.994, srv:.99, guess:.95, stuff:.94, err:.0015, drop:.24, spikeT:0.265, aim:0.988, spd:5.35, power:.25, fake:.42},
  sets:[{txt:'Set two: the Asia All-Stars switch to greedy blockers and drifting lanes.', p:{dig:0.99, srv:.99, guess:.96, stuff:.95, err:.0015, drop:.22, spikeT:0.25, aim:0.99, spd:5.35, commit:true, retarget:true, steep:true}},
   {txt:'Set three: the Asia All-Stars play at full all-star tempo!', p:{dig:0.994, srv:.99, guess:.97, stuff:.96, err:.001, drop:.22, spikeT:0.24, aim:0.99, spd:5.4, power:.48, fake:.45, twoHitters:true}}]},
 {id:'worldxi', name:'World Legends Regu', short:'World Legends', spr:'worldxi', hm:1.6, col:'#d4a017', cap:'Grandmaster Somsak', capImg:'/takraw/cap-elephant.jpg',
  twist:'The Grand Homecoming Final under the Toa Payoh lights: every style in takraw across three sets. Save Captain’s Rally (R) for the crunch!',
  quick:'The Grandmasters of world takraw: every skill at its peak.',
  p:{dig:0.994, srv:.992, guess:.96, stuff:.95, err:.001, drop:.22, spikeT:0.25, aim:0.99, spd:5.38, power:.5, fake:.48, twoHitters:true},
  sets:[{txt:'Set two: the World Legends lock down with greedy blockers, steep serves and drifting lanes.', p:{dig:0.994, srv:.992, guess:.97, stuff:.96, err:.001, drop:.26, spikeT:0.245, aim:0.992, spd:5.4, commit:true, retarget:true, steep:true}},
   {txt:'Set three: the World Legends unleash every trick in sepak takraw!', p:{dig:0.995, srv:.992, guess:.98, stuff:.97, err:.001, drop:.24, spikeT:0.238, aim:0.992, spd:5.42, power:.55, fake:.5, retarget:true, twoHitters:true, steep:true}}]}];
ALL_CLUBS.push(...LEGENDS);
export const LEGENDS_WEEKS = ['Festival Night 1', 'Festival Night 2', 'Legends Semi-final', 'Homecoming Final'];
VENUE_OF.dragon = 'voidfest'; VENUE_OF.garuda = 'voidfest'; VENUE_OF.phoenix = 'legends'; VENUE_OF.worldxi = 'legends';
WIN_BONUS[12] = 150; CH_BONUS[12] = 85;

/** captain's rally (season twelve): once a match, R or the Rally button surges speed & Sepak meter gain for `rallies` rallies (+1 per Trophy cabinet level) */
export const CAP_RALLY = { rallies: 4, trophy: 1, spd: 1.15, meter: 1.4, coin: .05 };
/** Juma, the Nairobi Savanna Lions captain, joins once the Olympic Exhibition is won: fourteenth teammate */
export const JUMA = { kill: .14, step: .03, spikeT: .93 };
MATES.push({id:'juma', name:'Juma', kind:'Savanna lion, ex-Lions captain', spr:'juma', img:'/takraw/mate-juma.webp', hm:1.5,
  perk:'Lionheart: in a deciding set or while trailing by 2+, your spikes fly faster and rivals dig 14% fewer of them.', train:'Each level: rivals dig even fewer of your clutch spikes.', best:'matches go down to the wire and you want unstoppable clutch spikes.'});
MATE_OPENS.juma = { club: 'lion', note: 'Joins Toa Payoh for the World Legends Homecoming: win the Olympic Exhibition.' };
/** Standalone recruitment match. Keep season indices and daily draws unchanged. */
export const MARSEY_CATS: Club = {
  id:'marseycats', name:'Marsey Cats', short:'Marsey Cats', spr:'marseycats', hm:1.26, col:'#9754dc', cap:'Marsey', capImg:'/takraw/cap-marseycats.jpg',
  twist:'Both front cats can spike. Watch the lane and stay ready for a soft drop.',
  p:{dig:.64, srv:.92, guess:.42, stuff:.63, err:.11, drop:.32, spikeT:.68, aim:.46, spd:4, twoHitters:true},
};
MATES.push({id:'marsey', name:'Marsey', kind:'Orange and white cat, ex-Cats captain', spr:'marsey', img:'/takraw/mate-marsey.webp', hm:1.26,
  perk:'Cat reflexes give everyone 20 cm of extra reach on digs.', train:'Each level adds 3 cm of dig reach.', best:'you keep missing spikes by a whisker.'});
MATE_OPENS.marsey = {club: MARSEY_CATS.id, note:'Beat the Marsey Cats in the bonus match on the main menu.'};


UPGRADES.push(
  {id:'trophy', n:'Trophy cabinet', img:'/takraw/stand.webp', filter:'hue-rotate(18deg) saturate(1.8) brightness(1.12)', costs:[160,240,340], pro:0, opens:'lion', note:'Opens when you win the Olympic Exhibition', group:'club', txt:'Each level: Captain’s Rally (R) lasts one more rally, and every match pays 5% more coins.'},
);

export const LEGENDS_INVITE: Line[] = [
  ['coach','We have won the World Cup, the King’s Cup, the SEA Games, the Asian Games, the World Tour and Olympic gold. Now the legends of the world want to come to us.'],
  ['juma','Coach. Juma, from Nairobi. You showed the world your void deck. Let me play beside you on Toa Payoh’s own court!'],
  ['duo','Festival lanterns at Block 92, and the World Legends right here at Toa Payoh CC!'],
  ['coach','Back in Toa Payoh colours, in front of every neighbour on the estate. Time for our final move: Captain’s Rally!']];
export const RALLY_CARD: Line[] = [
  ['coach','Captain’s Rally. Once a match, press R or the Rally button at the top right (or LT/RT on a gamepad).'],
  ['coach','For 4 rallies—plus one per level of the Trophy cabinet—the crowd rises, your whole squad runs 15% faster, and every perfect touch charges the Sepak meter 40% faster.'],
  ['coach','Nike Air Zoom Hyperace shoes and the Trophy cabinet are now open in the Kit tab. Welcome home, Toa Payoh CC.']];

STORY.dragon = {title:'World Legends · Night 1 · Block 92 Festival Deck', intro:[
  ['coach','Dry skies, red lanterns strung across Block 92, and the whole estate leaning over the corridors. First up: Datuk Zain’s Kuala Lumpur Legends.'],
  ['cap','So this is the famous void deck! What a court, Toa Payoh. Let us honour the game properly tonight.'],
  ['juma','Whenever a set gets tight, press R for Captain’s Rally—and let my Lionheart spikes finish it.']],
  win:[['cap','The spirit of this void deck is real. Well played, Toa Payoh!'],['coach','Night one at Block 92 is ours. Bangkok’s Royal Garudas are here for night two.']],
  lose:[['coach','Watch their soft drops in set one and their twin hitters in set two, and fire up Captain’s Rally (R) when you need a surge. Again.']]};
STORY.garuda = {title:'World Legends · Night 2 · Royal Wings, Block 92', intro:[
  ['coach','Bangkok’s Royal Garudas under the Block 92 lanterns. Greedy blockers and fakes in set one, pure power in set two.'],
  ['cap','Somchai, of Bangkok. We heard two chinchillas conquered the world from a Singapore HDB block. Show us!'],
  ['wichien','I grew up watching Somchai’s kicks in Bangkok. Play fearless, Toa Payoh!']],
  win:[['cap','Every story they told in Bangkok was true. See you under the Toa Payoh floodlights!'],['coach','Back to our own Toa Payoh CC court for the final two nights. Asia’s All-Stars are next.']],
  lose:[['coach','Feint around their set-one blockers, then double block their set-two power spikes. Again.']]};
STORY.phoenix = {title:'World Legends · Semi-final · Toa Payoh CC', intro:[
  ['coach','Home under golden lanterns at Toa Payoh CC. Every neighbour, every kopi uncle, every rival friend in the stands. Semi-final: the Asia All-Stars.'],
  ['cap','Master Ren. We brought the finest defenders and hitters across Asia to Toa Payoh tonight. Give the neighbourhood a classic!'],
  ['duo','Home court, full stands—let’s hear Toa Payoh roar!']],
  win:[['cap','Unbelievable heart! Even the All-Stars could not cool this court down. Good luck in the final, Toa Payoh!'],['coach','One last match. Grandmaster Somsak’s World Legends Regu under our own lights.']],
  lose:[['coach','Swap your bench when their style shifts between sets, and use Captain’s Rally (R) to swing momentum. Again.']]};
STORY.worldxi = {title:'World Legends · Homecoming Final · Toa Payoh CC', intro:[
  ['coach','The Homecoming Final. Toa Payoh CC against the World Legends Regu. Twelve seasons, from one rainy void deck to this night.'],
  ['cap','Grandmaster Somsak. I have played takraw for forty years on five continents, and never have I seen a court shine like Toa Payoh tonight. Play!'],
  ['duo','For Cikgu Salleh, for every teammate on our bench, and for Toa Payoh CC—let’s play!']],
  win:[['cap','Bowing to two chinchillas under the HDB lights… what a joy. The world belongs to Toa Payoh CC!'],['juma','From Nairobi to Block 92, I will remember this night forever.'],['coach','World Legends champions. Right here at home. Somebody pour the kopi—every cup tonight is on me.']],
  lose:[['coach','Every move we learnt across twelve seasons—kuda, dive, double block, timeout, feint, bench, curve, counter and Captain’s Rally. One more time!']]};

CHALLENGES.dragon = { txt: 'Touch of class at Block 92: score 4 soft drops.', stat: 'drops', n: 4 };
CHALLENGES.garuda = { txt: 'Clip the royal wings: land 4 double blocks.', stat: 'dblocks', n: 4 };
CHALLENGES.phoenix = { txt: 'Light up Toa Payoh: land 3 Gunting kicks.', stat: 'gunting', n: 3 };
CHALLENGES.worldxi = { txt: 'Homecoming legend: win the final by 6 or more across sets.', stat: 'margin', n: 6 };

// Each set builds on the previous one, including the club’s signature play.
function touringClub(id: string, name: string, short: string, cap: string, hm: number, col: string,
  quick: string, style: Partial<ClubPlay>, second: string, change: Partial<ClubPlay>,
  third: string, finish: Partial<ClubPlay>, challenge: Challenge, greeting: string, farewell: string, tip: string): Club {
  const p = { dig: .986, srv: .982, guess: .91, stuff: .9, err: .006, drop: .16, spikeT: .29, aim: .97, spd: 5.15, ...style };
  const next = { ...p, ...change };
  CHALLENGES[id] = challenge;
  STORY[id] = { title: name + ' · ' + cap, intro: [['cap', greeting], ['coach', quick]],
    win: [['cap', farewell]], lose: [['coach', tip]] };
  return { id, name, short, cap, hm, col, spr: id, capImg: '/takraw/cap-' + id + '.jpg', quick, twist: quick + ' ' + tip, p,
    sets: [{ txt: 'Set two · ' + second, p: next }, { txt: 'Decider · ' + third, p: { ...next, ...finish } }] };
}

export const HARBOUR = [
  touringClub('quokka', 'Rottnest Quokkas', 'Quokkas', 'Pip', 1.22, '#d44a32',
    'Pip sells a big swing and taps it short.', { drop: .4, fake: .42, stuff: .8 },
    'Both wings can finish.', { twoHitters: true }, 'Watch for a change of lane.', { retarget: true },
    { stat: 'drops', n: 4, txt: 'Beat Pip at the net with four soft drops.' },
    'I took two ferries and a plane to play you. Give me a game worth the trip!',
    'Room for one more on the bus? I’m joining Toa Payoh. Pick Pip in Teammates and I’ll help fill your Sepak meter.',
    'Wait for the ball to leave Pip’s foot before jumping.'),
  touringClub('platypus', 'Hobart Platypuses', 'Platypuses', 'Reed', 1.29, '#008583',
    'Reed serves steep and changes lanes late.', { steep: true, retarget: true, srvWeakPerfect: true },
    'Look out for headers.', { header: true }, 'The deep shots come faster.', { spikeT: .25, drop: .08 },
    { stat: 'curves', n: 4, txt: 'Bend four curve serves past the harbour lights.' },
    'I learnt to read ripples on the Derwent. Your feet tell me just as much.',
    'That last serve swerved like a boat rounding the headland.', 'Aim for gold on serve. Reed struggles with perfect deliveries.'),
  touringClub('cassowary', 'Cairns Cassowaries', 'Cassowaries', 'Indigo', 1.53, '#ac2633',
    'Two fast hitters attack from opposite wings.', { twoHitters: true, spikeT: .245, drop: .05, spd: 5.4 },
    'Heavy spikes can split a single block.', { power: .59 }, 'Both wings start throwing fakes.', { fake: .35 },
    { stat: 'counters', n: 4, txt: 'Turn four clean digs into quick counters.' },
    'We race the afternoon rain back home. First one to the net gets the spike.',
    'You got there first. The harbour final is yours to play.', 'Call a quick counter off a clean dig before the wings recover.'),
  touringClub('wombat', 'Canberra Wombats', 'Wombats', 'Burrow', 1.32, '#227451',
    'The Wombats commit early and stuff almost every shot they read.', { commit: true, guess: .98, stuff: .98, spd: 4.95 },
    'The back line digs deeper.', { dig: .995 }, 'The wall hits back with power.', { power: .62, steep: true },
    { stat: 'margin', n: 5, txt: 'Take the Harbour Cup by five total points or more.' },
    'We’ve held this cup three summers running. You’ll have to find a gap.',
    'Take the Harbour Cup. There’s a letter inside from the Arctic Circle league.', 'Feint to draw the wall, then switch lanes.'),
];
export const AURORA = [
  touringClub('lynx', 'Oulu Lynx', 'Lynx', 'Aino', 1.44, '#484aa8',
    'Aino hunts down loose balls but leaves space above the block.', { spd: 5.52, dig: .995, shortBlock: true },
    'The Lynx start hunting in pairs.', { twoHitters: true }, 'The attack changes direction late.', { retarget: true, spikeT: .25 },
    { stat: 'perfect', n: 28, txt: 'Find the gold centre for 28 perfect touches.' },
    'Welcome to the midnight tournament. We’ve got until sunrise. That’s about six weeks.',
    'Your first night up north and you’ve already outlasted us.', 'Hit high over the short blockers.'),
  touringClub('puffin', 'Reykjavík Puffins', 'Puffins', 'Skipper', 1.25, '#bd302d',
    'Skipper mixes headers with a steep serve.', { header: true, steep: true, drop: .28, aim: .99 },
    'The Puffins start selling fakes.', { fake: .45 }, 'Watch both wings for a last-second drop.', { twoHitters: true, drop: .39 },
    { stat: 'gunting', n: 3, txt: 'Take flight with three Gunting kicks.' },
    'See that cliff behind the court? The whole colony’s come to watch.',
    'Hear that racket? They’re cheering for you now.', 'Stay near the net until you see the drop.'),
  touringClub('arcticfox', 'Tromsø Arctic Foxes', 'Foxes', 'Eira', 1.36, '#34748e',
    'Eira hides a late lane switch behind a fake.', { fake: .5, retarget: true, guess: .95, spd: 5.32 },
    'Either fox can take the spike.', { twoHitters: true }, 'Short drops give way to hard drives.', { drop: .06, power: .52, spikeT: .25 },
    { stat: 'stuffs', n: 4, txt: 'Read the Foxes and stuff four spikes.' },
    'Follow the ball. My tail points the wrong way on purpose.',
    'You read me! I’m joining Toa Payoh. Pick Eira in Teammates for a faster finish to tight sets.',
    'Hold your block until the real hitter steps in.'),
  touringClub('muskox', 'Nuuk Musk Oxen', 'Musk Oxen', 'Tundra', 1.56, '#b47718',
    'Tundra drives heavy spikes through single blocks.', { power: .68, drop: .07, stuff: .96, spikeT: .255, dig: .993 },
    'The herd adds steep serves and a second hitter.', { steep: true, twoHitters: true }, 'Heavy swings disguise soft drops.', { fake: .43, drop: .26, retarget: true },
    { stat: 'dblocks', n: 4, txt: 'Hold the line with four double blocks.' },
    'The northern lights are out. Let’s give the crowd a reason to look down.',
    'The Aurora Shield belongs in Toa Payoh. Tell your neighbours the whole north stayed up to see them win.',
    'Bring a second blocker for the power shots. Watch for drops in the decider.'),
];
ALL_CLUBS.push(...HARBOUR, ...AURORA);
for (const c of HARBOUR) VENUE_OF[c.id] = 'harbour';
for (const c of AURORA) VENUE_OF[c.id] = 'aurora';
WIN_BONUS[13] = 160; CH_BONUS[13] = 90;
WIN_BONUS[14] = 170; CH_BONUS[14] = 95;
MATES.push(
  { id: 'pip', name: 'Pip', kind: 'Quokka, ex-Quokkas captain', spr: 'pip', img: '/takraw/mate-pip.webp', hm: 1.22,
    perk: 'Fast start gives 30% more Sepak charge on perfect kicks in the first four touches of a rally.', train: 'Each level adds 5 percentage points.', best: 'you want more Gunting kicks in short rallies.' },
  { id: 'eira', name: 'Eira', kind: 'Arctic fox, ex-Foxes captain', spr: 'eira', img: '/takraw/mate-eira.webp', hm: 1.36,
    perk: 'Polar sprint makes everyone 12% faster late in a set.', train: 'Each level adds 2 percentage points.', best: 'you need help closing out sets.' },
);
MATE_OPENS.pip = { club: 'quokka', note: 'Beat the Rottnest Quokkas in the Harbour Cup.' };
MATE_OPENS.eira = { club: 'arcticfox', note: 'Beat the Tromsø Arctic Foxes in the Aurora Shield.' };

/** declarative season registry: keeps header, league, quick match and finale routing in one place */
export interface SeasonDef {
  n: number;
  title: string;
  foldTitle: string;
  short: string;
  menuName: string;
  quickTag: string;
  header: string;
  desc: string;
  lockNote?: string;
  clubs: Club[];
  weeks: string[];
  venues: VenueId[];
  unlockClub?: string;
  bo3?: boolean;
  sg?: boolean;
}
export const SEASONS: SeasonDef[] = [
  { n: 1, title: 'Night league', foldTitle: 'Season one', short: 'League', menuName: 'Week', quickTag: '', header: 'Toa Payoh CC night league · first to 21, win by two · the team that scores serves', desc: 'Seven clubs, one a week. Each plays a different way.', lockNote: 'Season two opens once you beat the Geckos.', clubs: CLUBS, weeks: ['Week 1', 'Week 2', 'Week 3', 'Week 4', 'Week 5', 'Week 6', 'Week 7'], venues: ['home', 'voiddeck', 'hall'] },
  { n: 2, title: 'Night league · Season two', foldTitle: 'Season two', short: 'Season 2', menuName: 'Season two', quickTag: '', header: 'Toa Payoh CC · first to 21, win by two · the team that scores serves', desc: 'The same seven clubs, sharper, mixing the tricks you already know. 35 coins a win.', lockNote: 'The national cup opens once you beat the Geckos again.', clubs: SEASON2, weeks: ['Week 1', 'Week 2', 'Week 3', 'Week 4', 'Week 5', 'Week 6', 'Week 7'], venues: [], unlockClub: 'gecko' },
  { n: 3, title: 'Season three · The national cup', foldTitle: 'Season three · The national cup', short: 'Cup', menuName: 'The cup', quickTag: ' · cup club', header: 'National inter-constituency cup · best of three sets, each to 11, win by two · the team that scores serves', desc: 'Toa Payoh CC at the Singapore Indoor Stadium, live on TV. Three knockout rounds, each best of three sets. Lose a round and you play it again. 50 coins a win.', lockNote: 'Season four, the ASEAN club invitational, opens once you win the cup final.', clubs: CUP, weeks: ROUNDS, venues: ['stadium'], unlockClub: 'gecko2', bo3: true },
  { n: 4, title: 'Season four · The ASEAN club invitational', foldTitle: 'Season four · The ASEAN club invitational', short: 'ASEAN', menuName: 'The ASEAN invitational', quickTag: ' · ASEAN club', header: 'ASEAN club invitational · first to 21, win by two · the team that scores serves', desc: 'Four clubs from four cities. Weeks 1 and 2 at home, then Kuching and the final in Bangkok. First to 21, win by two. Lose a week and you play it again. 60 coins a win.', lockNote: 'Season five, the island tour, opens once you win the invitational final.', clubs: ASEAN, weeks: ASEAN_WEEKS, venues: ['kuching', 'bangkok'], unlockClub: 'heron' },
  { n: 5, title: 'Season five · The island tour', foldTitle: 'Season five · The island tour', short: 'Islands', menuName: 'The island tour', quickTag: ' · island club', header: 'The island tour · first to 21, win by two · the team that scores serves', desc: 'A charity tour of Singapore’s outer islands, by bumboat: Pulau Ubin, Kusu Island, Pulau Tekong and the final on Sentosa. First to 21, win by two. Lose a week and you play it again. 70 coins a win.', lockNote: 'Season six, the World Cup at Kallang, opens once you win the island tour final.', clubs: ISLANDS, weeks: ISLAND_WEEKS, venues: ['ubin', 'kusu', 'tekong', 'sentosa'], unlockClub: 'siamese' },
  { n: 6, title: 'Season six · The World Cup at Kallang', foldTitle: 'Season six · The World Cup at Kallang', short: 'World', menuName: 'The World Cup at Kallang', quickTag: ' · World Cup side', header: 'The World Cup at Kallang · first to 21, win by two · the team that scores serves', desc: 'Singapore hosts the World Cup: Japan, India, Korea and Myanmar. Three group weeks at Our Tampines Hub, then the final at OCBC Arena in the Sports Hub. First to 21, win by two. Lose a week and you play it again. 80 coins a win.', lockNote: 'Season seven, the King’s Cup in Thailand, opens once you win the World Cup final.', clubs: WORLD, weeks: WORLD_WEEKS, venues: ['tampines', 'ocbc'], unlockClub: 'peacock', sg: true },
  { n: 7, title: 'Season seven · The King’s Cup, Thailand', foldTitle: 'Season seven · The King’s Cup, Thailand', short: 'King’s', menuName: 'The King’s Cup in Thailand', quickTag: ' · King’s Cup side', header: 'The King’s Cup, Thailand · first to 21, win by two · the team that scores serves', desc: 'The oldest world championship in takraw: Bremen, Kathmandu and Tehran in the Bangkok hall, then the final against the Chiang Mai Elephants under the lanterns. First to 21, win by two. Lose a week and you play it again. 90 coins a win.', lockNote: 'Season eight, the SEA Games in Singapore, opens once you win the King’s Cup final.', clubs: KINGS, weeks: KINGS_WEEKS, venues: ['chiangmai'], unlockClub: 'sunbear', sg: true },
  { n: 8, title: 'Season eight · The SEA Games, Singapore', foldTitle: 'Season eight · The SEA Games, Singapore', short: 'SEA', menuName: 'The SEA Games in Singapore', quickTag: ' · SEA Games side', header: 'The SEA Games, Singapore · first to 21, win by two · the team that scores serves', desc: 'Singapore hosts the SEA Games, and Toa Payoh play for Singapore: Hanoi, Jakarta and Vientiane in the Expo hall, then the final against the Kelantan Seladang in the National Stadium. First to 21, win by two. Lose a week and you play it again. 100 coins a win.', lockNote: 'Season nine, the Asian Games in Nagoya, opens once you win the SEA Games final.', clubs: SEA, weeks: SEA_WEEKS, venues: ['expo', 'national'], unlockClub: 'elephant', sg: true },
  { n: 9, title: 'Season nine · The Asian Games, Nagoya', foldTitle: 'Season nine · The Asian Games, Nagoya', short: 'Asian', menuName: 'The Asian Games in Nagoya', quickTag: ' · Asian Games side', header: 'The Asian Games, Aichi–Nagoya · best of three sets, each to 11, win by two · the team that scores serves', desc: 'The Asian Games in Aichi and Nagoya, Japan, and Toa Payoh play for Singapore: Lahore, Colombo and Hangzhou in the Nagoya hall, then the final against the Nagoya Snow Monkeys at IG Arena. Every match is best of three sets, each to 11, and each team changes its style between sets. Lose a week and you play it again. 110 coins a win.', lockNote: 'Season ten, the ISTAF World Tour, opens once you win the Asian Games final.', clubs: ASIA, weeks: ASIA_WEEKS, venues: ['nagoya', 'igarena'], unlockClub: 'gaur', bo3: true, sg: true },
  { n: 10, title: 'Season ten · The ISTAF World Tour', foldTitle: 'Season ten · The ISTAF World Tour', short: 'Tour', menuName: 'The ISTAF World Tour', quickTag: ' · World Tour side', header: 'ISTAF World Tour · Rio & Paris · first to 21, win by two · the team that scores serves', desc: 'Singapore goes global on the ISTAF World Tour: Rio de Janeiro and Buenos Aires on Copacabana beach, then Lyon and the Chicago Lakefront Bison in Paris. First to 21, win by two. Lose a stop and you play it again. 120 coins a win.', lockNote: 'Season eleven, the Olympic Exhibition in Los Angeles, opens once you win the World Tour final.', clubs: TOUR, weeks: TOUR_WEEKS, venues: ['rio', 'paris'], unlockClub: 'snowmonkey', sg: true },
  { n: 11, title: 'Season eleven · The Olympic Exhibition', foldTitle: 'Season eleven · The Olympic Exhibition', short: 'Olympic', menuName: 'The Olympic Exhibition', quickTag: ' · Olympic side', header: 'Olympic Exhibition, Los Angeles · best of three sets, each to 11, win by two · the team that scores serves', desc: 'Sepak takraw shines on the Olympic stage in Los Angeles, and Toa Payoh play for Singapore: Sydney, Denver, Chengdu and the Nairobi Savanna Lions. Best of three sets, each to 11, with set style switches. Lose a match and you play it again. 135 coins a win.', lockNote: 'Season twelve, the World Legends Homecoming at Toa Payoh CC, opens once you win the Olympic final.', clubs: OLYMPIC, weeks: OLYMPIC_WEEKS, venues: ['la', 'olympic'], unlockClub: 'bison', bo3: true, sg: true },
  { n: 12, title: 'Season twelve · World Legends Homecoming', foldTitle: 'Season twelve · World Legends Homecoming', short: 'Legends', menuName: 'World Legends Homecoming', quickTag: ' · Legends side', header: 'World Legends Homecoming · Toa Payoh CC · best of three sets, each to 11, win by two · the team that scores serves', desc: 'Full circle: the world’s greatest legends come to Toa Payoh CC. Two lantern-lit nights at Block 92, then two golden nights on our own court against the Asia All-Stars and the World Legends Regu. Best of three sets, each to 11. 150 coins a win.', clubs: LEGENDS, weeks: LEGENDS_WEEKS, venues: ['voidfest', 'legends'], unlockClub: 'lion', bo3: true, sg: false },
  { n: 13, title: 'Season thirteen · Harbour Cup', foldTitle: 'Season thirteen · Harbour Cup', short: 'Harbour', menuName: 'Harbour Cup', quickTag: ' · Harbour Cup', header: 'Harbour Cup · Sydney · best of three sets to 11, win by two', desc: 'Four Australian teams meet at sunset in Sydney. Beat the Quokkas to recruit Pip for the rest of the tour. Best of three sets to 11. 160 coins a win.', clubs: HARBOUR, weeks: ['Ferry crossing', 'River bend', 'Harbour semi-final', 'Harbour final'], venues: ['harbour'], unlockClub: 'worldxi', bo3: true, sg: false },
  { n: 14, title: 'Season fourteen · Aurora Shield', foldTitle: 'Season fourteen · Aurora Shield', short: 'Aurora', menuName: 'Aurora Shield', quickTag: ' · Aurora Shield', header: 'Aurora Shield · Tromsø · best of three sets to 11, win by two', desc: 'Play through the polar night in Tromsø. Recruit Eira in the semi-final and take on the Musk Oxen for the Shield. Best of three sets to 11. 170 coins a win.', clubs: AURORA, weeks: ['First light', 'Cliffside clash', 'Aurora semi-final', 'Aurora final'], venues: ['aurora'], unlockClub: 'wombat', bo3: true, sg: false },
];
export const SEASON_BY_N: Record<number, SeasonDef> = Object.fromEntries(SEASONS.map((s) => [s.n, s]));

/** recurring dialogue speakers (non-rival captains); rivals fall back to the active club's captain */
export const WHO_INFO: Record<string, { pic: string; name: string; wide?: boolean; filter?: string }> = {
  coach: { pic: '/takraw/coach.jpg', name: 'Cikgu Salleh · coach' },
  duo: { pic: '/takraw/duo.jpg', name: 'Dora and Enzo', wide: true },
  tukae: { pic: '/takraw/cap-gecko.jpg', name: 'Tukae · Toa Payoh CC' },
  wichien: { pic: '/takraw/cap-siamese.jpg', name: 'Wichien · Toa Payoh CC' },
  batu: { pic: '/takraw/cap-leopardcat.jpg', name: 'Batu · Toa Payoh CC' },
  haneul: { pic: '/takraw/cap-waterdeer.jpg', name: 'Haneul · Toa Payoh CC' },
  henning: { pic: '/takraw/cap-hedgehog.jpg', name: 'Henning · Toa Payoh CC' },
  bima: { pic: '/takraw/cap-komodo.jpg', name: 'Bima · Toa Payoh CC' },
  kenji: { pic: '/takraw/cap-kenji.jpg', name: 'Kenji · Toa Payoh CC' },
  rafael: { pic: '/takraw/cap-macaw.jpg', name: 'Rafael · Toa Payoh CC' },
  juma: { pic: '/takraw/cap-lion.jpg', name: 'Juma · Toa Payoh CC' },
};

/** venue prefix tag shown on talk cards and the scorebug */
export const VENUE_TAG: Partial<Record<VenueId, string>> = {
  stadium: 'Live', tampines: 'World Cup', ocbc: 'World Cup', chiangmai: 'King’s Cup',
  expo: 'SEA Games', national: 'SEA Games', nagoya: 'Asian Games', igarena: 'Asian Games',
  rio: 'World Tour', paris: 'World Tour', la: 'Olympic', olympic: 'Olympic',
  voidfest: 'Homecoming', legends: 'Homecoming', harbour: 'Harbour Cup', aurora: 'Aurora Shield',
};
