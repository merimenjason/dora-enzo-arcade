// Takraw: everything that is content, not engine. Ported verbatim from the prototype's data.js.
export interface Mate { id: string; name: string; kind: string; spr: string; img: string; hm: number; perk: string }
export interface Shoe { n: string; cost: number; img: string; txt: string; spd: number; jump: number }
export interface Upgrade { id: 'knees' | 'tape' | 'ball'; n: string; img: string; costs: number[]; txt: string }
export interface ClubPlay { dig: number; srv: number; guess: number; midWall?: boolean; stuff: number; err: number; drop: number; spikeT: number; aim: number; spd: number;
  twoHitters?: boolean; fake?: number; srvWeakPerfect?: boolean; header?: boolean; steep?: boolean; shortBlock?: boolean; retarget?: boolean }
export interface Club { id: string; name: string; short: string; spr: string; hm: number; col: string; cap: string; capImg: string; twist: string; p: ClubPlay }
export type Who = 'coach' | 'cap' | 'duo';
export type Line = [Who, string];
export interface Chapter { title: string; intro: Line[]; win: Line[]; lose: Line[] }
export interface Drill { id: 'recv' | 'move' | 'spike' | 'aim' | 'block' | 'serve'; title: string; goal: number; txt: string }
export type CallKind = 'kill' | 'gunting' | 'ace' | 'stuff' | 'drop' | 'lost' | 'err' | 'rally' | 'deuce' | 'match';

export const MATES: Mate[] = [
 {id:'tupai', name:'Tupai', kind:'Plantain squirrel', spr:'squirrel', img:'/takraw/mate-squirrel.webp', hm:1.2,
  perk:'Sharp server: perfect serves are much harder to return.'},
 {id:'kopi', name:'Kopi', kind:'Sugar glider', spr:'glider', img:'/takraw/mate-glider.webp', hm:1.15,
  perk:'Glides along the net: Dora’s block reaches much wider.'},
 {id:'mochi', name:'Mochi', kind:'Syrian hamster', spr:'hamster', img:'/takraw/mate-hamster.webp', hm:1.0,
  perk:'Low and quick: a bigger window for digging spikes.'},
 {id:'lulu', name:'Lulu', kind:'Degu', spr:'degu', img:'/takraw/mate-degu.webp', hm:1.15,
  perk:'Our chinchillas’ cousin: Enzo’s sets land right on Dora’s spot.'},
 {id:'boon', name:'Ah Boon', kind:'Capybara', spr:'capy', img:'/takraw/mate-capy.webp', hm:1.5,
  perk:'Big and calm: Dora’s block reaches wider, but the team runs a little slower.'}];

export const SHOES: Shoe[] = [
 {n:'Bata canvas shoes', cost:0, img:'/takraw/shoe1.webp', txt:'The school-shoe classic. Where everyone starts.', spd:0, jump:0},
 {n:'Asics court shoes', cost:30, img:'/takraw/shoe2.webp', txt:'Run 10% faster and jump higher.', spd:.45, jump:.35},
 {n:'Mizuno court shoes', cost:70, img:'/takraw/shoe3.webp', txt:'Run 20% faster and jump highest.', spd:.9, jump:.7}];

export const UPGRADES: Upgrade[] = [
 {id:'knees', n:'McDavid knee guards', img:'/takraw/knee.webp', costs:[15,30,50], txt:'Each level: a wider window and longer reach on digs.'},
 {id:'tape', n:'Mueller ankle tape', img:'/takraw/tape.webp', costs:[10,25,45], txt:'Each level: a wider timing window on every kick.'},
 {id:'ball', n:'Marathon competition ball', img:'/takraw/ballpro.webp', costs:[20,40,70], txt:'Each level: spikes fly faster and the Sepak meter fills sooner.'}];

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
  ['coach','They are tall. Anything down the middle, they stop. Hold left or right as you spike and go for the corners.'],
  ['cap','Slow and steady, small ones. We have all night.']],
  win:[['coach','Corners, see? Next week: the Otters from Bishan. They like to show off.']],
  lose:[['coach','They walled you. Hold an arrow as you spike, away from the big lizard at the net. Again.']]},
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
  ['coach','Normal spikes will not beat them. Perfect kicks fill your Sepak meter. When it is full, spike: the Gunting is too fast to dig.']],
  win:[['coach','Patience. Good. Next week… the champions come from Bangkok.']],
  lose:[['coach','Count your perfect kicks. Five fills the meter. Save the Gunting for the spike.']]},
 gecko:{title:'Week 7 · The final', intro:[
  ['coach','The Tokay Geckos. Champions three years now.'],
  ['cap','Toa Payoh? Never heard of you. You will remember us.'],
  ['coach','Everything you learnt: corners, patience, wait for the lane. Go and play.']],
  win:[['cap','…Okay. I will remember you also.'],['coach','Champions of the night league. Not bad for two chinchillas.']],
  lose:[['coach','So close. They are good, but they always spike, never drop. Stay back and dig.']]}};

export const DRILLS: Drill[] = [
 {id:'recv', title:'Drill 1 · Receive', goal:3, txt:'You are Enzo, the grey chinchilla with YOU over his head. A white ring shows where the ball lands and a gold ring shrinks onto it. Press Space when they meet.'},
 {id:'move', title:'Drill 2 · Run to it', goal:3, txt:'Now it lands away from you. Run Enzo into the white ring with the arrow keys, then press Space as the gold ring meets it.'},
 {id:'spike', title:'Drill 3 · Spike', goal:3, txt:'Now you are Dora, the cream chinchilla. Enzo sets the ball up high. Get under the ring and press Space to spike it over.'},
 {id:'aim', title:'Drill 4 · Aim', goal:3, txt:'Spike into the glowing corner. Hold ← or → as you press Space. Hold ↓ for a soft drop.'},
 {id:'block', title:'Drill 5 · Block', goal:2, txt:'An otter will spike down the red lane. Move Dora left or right into it, then press Space when the lane by the net turns gold: that is the kick.'},
 {id:'serve', title:'Drill 6 · Serve', goal:3, txt:'Now you are Tupai, the squirrel at the back. Enzo tosses; press Space as the gold ring meets the white one. Hold ← or → to aim.'}];

export const CALL: Record<CallKind, string[]> = {
 kill:['Wah, kill shot!','Down the line, unstoppable!','Nobody move, nobody get hurt.','That one, cannot save one.'],
 gunting:['GUNTING! The scissor kick!','Gunting! Like the old days!','Scissor kick! The crowd is on its feet!'],
 ace:['Ace! They never touched it.','Serve also can win points, you know.'],
 stuff:['Stuffed! Right back down!','Block! Dora says no!'],
 drop:['Soft drop, nobody home.','So gentle. So rude.'],
 lost:['Aiyah, it drops in.','Too slow, too slow.','That one hurts.'],
 err:['Into the net. Free point.','Long! Out over the baseline.'],
 rally:['What a rally!','Back and forth, back and forth!'],
 deuce:['Twenty all. Must win by two!'],
 match:['Match point!'] };
