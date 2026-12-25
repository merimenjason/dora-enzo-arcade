// Hawker Heights (game 140): the rules. Rent stalls round the two back walls of a hawker centre, put good neighbours
// side by side to find sets, train the hawkers and Enzo, win contests and grow to five stars.
// Deterministic: no DOM, no clock and no Math.random; the generator's state lives in the game, so a seed replays a game.
// The whole state is plain JSON, so a save is JSON.stringify(state). Docs: docs/hawker-heights.md.

export type StallId = 'kopi' | 'toast' | 'laksa' | 'satay' | 'cane' | 'rice' | 'prata' | 'ice' | 'popiah' | 'carrot' | 'soya' | 'wanton' | 'ray' | 'durian';
export type Cat = 'drink' | 'bread' | 'noodle' | 'grill' | 'rice' | 'sweet' | 'snack';
export type FolkId = 'nb' | 'uncle' | 'office' | 'kid' | 'owl' | 'tour';
export type WeatherId = 'fair' | 'hot' | 'rain' | 'tv' | 'school';
export type FacId = 'tables' | 'fans' | 'trays' | 'lights';
export type Slot = 'L0' | 'L1' | 'L2' | 'L3' | 'L4' | 'R0' | 'R1' | 'R2' | 'R3' | 'R4';
export type Skill = 'taste' | 'speed' | 'charm';
export type HelpSkill = 'legs' | 'hands' | 'arms';
type Pt = [number, number];
export type StallDef = { name: string; sign?: string; cat: Cat; price: number; rent: number; star: number; when: number[]; who: string; hawker: string; c: string; d: string };
export type SetDef = { id: string; a: StallId; b: StallId; name: string; hint: string };
export type FolkDef = { name: string; skin: string[]; star: number; when: number[]; like: Partial<Record<Cat, number>>; wait: number; tip: number };
export type Stall = { k: StallId; lv: number; taste: number; speed: number; charm: number; trained: number; busy: number; q: number[]; sold: number; total: number };
export type Customer = { id: number; ft: FolkId; skin: string; hue: number; st: 'in' | 'q' | 'carry' | 'eat' | 'out' | 'gone'; slot: Slot; x: number; y: number; p: Pt[]; w: number; f: number; b: number; seat?: number; e?: number; h?: number; bag?: number };
type Mover = { x: number; y: number; p: Pt[]; f?: number; b?: number };
export type Day = { cash: number; served: number; lost: number; away: number; happy: number; sets: number; by: Partial<Record<StallId, number>>; fame: number };
export type Contest = { theme: Cat; over: boolean; place?: number; cash?: number; fame?: number; rows?: { n: string; me?: number; v: number }[] };
export type Goal = { t: string; how: string; go: 'stalls' | 'train' | 'book' | 'centre'; ok: (s: State) => boolean; cash?: number; pts?: number };
export type Link = { a: Slot; b: Slot; set?: SetDef; bad: string | null };
export type State = {
  v: 1; rng: number; day: number; t: number; phase: 'plan' | 'open' | 'done'; cash: number; pts: number; fame: number; star: number; big: boolean; wide: boolean; // big: the first wing is built, wide: the second one is
 
  slots: Partial<Record<Slot, Stall | null>>; bench: Stall[]; fac: Record<FacId, number>; sets: Record<string, number>; regs: Partial<Record<FolkId, number>>;
  folk: Customer[]; seats: Record<number, number | 'dirty'>; enzo: Mover & { job: number; w: number }; helper: Record<HelpSkill, number> & { trained: number };
  goal: number; served: number; earned: number; wins: number; today: Day; weather: WeatherId; next: WeatherId; theme: Cat; nid: number; due: number; won5: number; best: number;
  log: Pt[]; contest: Contest | null; snd?: boolean; ts?: number;
};
export type Event =
  | { type: 'sale'; x: number; y: number; v: number; set: string | null } | { type: 'heart'; x: number; y: number; h: number }
  | { type: 'away' | 'huff' | 'lost' | 'wipe'; x: number; y: number } | { type: 'set'; set: SetDef; a: Slot; b: Slot } | { type: 'star'; star: number }
  | { type: 'goal'; goal: Goal } | { type: 'reg'; ft: FolkId; lv: number } | { type: 'close' };

const ids = <T extends object>(o: T) => Object.keys(o) as (keyof T)[];
export const TICK = .1, DAY = 60, PART = DAY / 3; // seconds: a day is breakfast, lunch and dinner, 20 seconds each
export const PARTS=['Breakfast','Lunch','Dinner'];
// price of a dish, rent to open, star that unlocks it, pull at breakfast/lunch/dinner
export const STALLS: Record<StallId, StallDef> = {
 kopi:{name:'Kopi',cat:'drink',price:3,rent:150,star:1,when:[1.7,.9,.8],who:'dora',hawker:'Dora',c:'#7a4a2a',d:'#55301a'},
 toast:{name:'Kaya toast',sign:'TOAST',cat:'bread',price:4,rent:200,star:1,when:[1.8,.6,.4],who:'bear',hawker:'Uncle Bruno',c:'#e8901c',d:'#a65c10'},
 laksa:{name:'Laksa',cat:'noodle',price:6,rent:350,star:1,when:[.6,1.6,1.1],who:'ink',hawker:'Inky',c:'#2f8f7a',d:'#1f6a5a'},
 satay:{name:'Satay',cat:'grill',price:7,rent:450,star:1,when:[.2,.8,1.9],who:'cat',hawker:'Marmalade',c:'#d6401f',d:'#9c2a12'},
 cane:{name:'Sugarcane',sign:'CANE',cat:'drink',price:3,rent:250,star:1,when:[.6,1.3,1.2],who:'frog',hawker:'Lily',c:'#6aa32a',d:'#48751a'},
 rice:{name:'Chicken rice',sign:'RICE',cat:'rice',price:7,rent:700,star:2,when:[.5,1.9,1],who:'sand',hawker:'Biscuit',c:'#e0b13a',d:'#a87e1c'},
 prata:{name:'Prata',cat:'bread',price:6,rent:650,star:2,when:[1.6,.7,1.1],who:'mole',hawker:'Mr Digby',c:'#8a5fb0',d:'#5f3f80'},
 ice:{name:'Ice kachang',sign:'ICE',cat:'sweet',price:5,rent:600,star:2,when:[.3,1.2,1.4],who:'bun',hawker:'Clover',c:'#e0568c',d:'#a03360'},
 popiah:{name:'Popiah',sign:'POPIAH',cat:'snack',price:7,rent:1100,star:3,when:[.8,1.5,.9],who:'lilac',hawker:'Lavender',c:'#d98a5a',d:'#9c5a34'},
 carrot:{name:'Carrot cake',sign:'CARROT',cat:'snack',price:7,rent:1100,star:3,when:[1.5,.7,1.4],who:'bun2',hawker:'Pepper',c:'#3a3f55',d:'#262a3a'},
 soya:{name:'Soya bean',sign:'SOYA',cat:'sweet',price:5,rent:1000,star:3,when:[1.6,.8,1],who:'dora2',hawker:'Pearl',c:'#4a9fc0',d:'#2f7490'},
 wanton:{name:'Wanton mee',sign:'MEE',cat:'noodle',price:9,rent:1900,star:4,when:[.9,1.8,1],who:'enzo2',hawker:'Smokey',c:'#b8322f',d:'#80201e'},
 ray:{name:'Grilled stingray',sign:'FISH',cat:'grill',price:14,rent:2400,star:4,when:[.1,.8,2],who:'cat2',hawker:'Captain Tuck',c:'#2c5f8a',d:'#1c4365'},
 durian:{name:'Durian',sign:'DURIAN',cat:'sweet',price:16,rent:3000,star:4,when:[.3,1,1.8],who:'bear2',hawker:'Aunty Thorn',c:'#8a9a2a',d:'#5f6c1a'}};
export const CATS: Record<Cat, string> = {drink:'Drinks',bread:'Bread',noodle:'Noodles',grill:'Grill',rice:'Rice',sweet:'Sweets',snack:'Snacks'};
// neighbours that make a set together
export const SETS: SetDef[] = ([
 ['kopi','toast','Breakfast Set','Something hot to drink with something crisp'],
 ['cane','satay','Satay Night','Smoky skewers want something cold and green'],
 ['laksa','cane','Cool the Curry','A spicy bowl needs a sweet rescue'],
 ['kopi','prata','Pulled and Flipped','Pull one, flip the other'],
 ['laksa','prata','Curry Dunk','Flaky bread, meet spicy gravy'],
 ['rice','ice','Tourist Special','The two things on every postcard'],
 ['rice','kopi','Office Lunch','What the office crowd orders without looking'],
 ['laksa','popiah','Nonya Spread','Two recipes from the same grandmother'],
 ['rice','popiah','Light Lunch','Poached and wrapped, nothing fried'],
 ['carrot','soya','Grandma’s Breakfast','Fried cubes, then something silky'],
 ['toast','soya','Soft Morning','Crisp outside, wobbly inside'],
 ['wanton','carrot','Wok Hei Duo','Two very hot woks'],
 ['wanton','kopi','Kopitiam Classic','Springy noodles and a dark brew'],
 ['ray','satay','Barbecue Platter','Everything over charcoal'],
 ['ray','cane','Seaside Set','Banana leaf, chilli and something cold'],
 ['durian','ice','Durian Mountain','The spiky one on a hill of ice']] as [StallId, StallId, string, string][]).map(([a,b,name,hint])=>({id:a+'+'+b,a,b,name,hint}));
export const findSet = (a: StallId, b: StallId): SetDef | undefined => SETS.find(s=>(s.a===a&&s.b===b)||(s.a===b&&s.b===a));
export const clash = (a: StallId, b: StallId): string | null => {
 if(findSet(a,b))return null;
 if(a===b)return null;
 if(a==='durian'||b==='durian')return'The smell puts people off';
 if((a==='ice'&&STALLS[b].cat==='grill')||(b==='ice'&&STALLS[a].cat==='grill'))return'Charcoal melts the ice';
 if(STALLS[a].cat==='noodle'&&STALLS[b].cat==='noodle')return'Two noodle stalls fight for the same crowd';
 return null};
// customers: when they come, what they like, how long they wait, how much more they pay
export const FOLK: Record<FolkId, FolkDef> = {
 nb:{name:'Neighbours',skin:['sand','ink','lilac'],star:1,when:[1,1,1],like:{bread:1.3,rice:1.3},wait:9,tip:1},
 uncle:{name:'Kopi uncles',skin:['bear'],star:1,when:[1.4,.5,.6],like:{drink:2.2,bread:1.3},wait:12,tip:.9},
 office:{name:'Office crowd',skin:['bun'],star:1,when:[.6,1.8,.4],like:{noodle:1.6,rice:1.6,drink:1.2},wait:6,tip:1.15},
 kid:{name:'School kids',skin:['frog'],star:2,when:[.4,1,1],like:{sweet:2.6,drink:1.3},wait:7,tip:.8},
 owl:{name:'Night owls',skin:['mole'],star:2,when:[.1,.3,1.7],like:{grill:2,snack:1.6,bread:1.3},wait:10,tip:1.15},
 tour:{name:'Tourists',skin:['cat'],star:3,when:[.6,1.1,1.1],like:{grill:1.4,sweet:1.5,noodle:1.4},wait:8,tip:1.6}};
export const REG=[10,30,70,140,260];
export const WEATHER: Record<WeatherId, { name: string; note: string; rate: number; cat: Partial<Record<Cat, number>>; folk?: Partial<Record<FolkId, number>> }> = {
 fair:{name:'Fair',note:'An ordinary day',rate:1,cat:{}},
 hot:{name:'Heatwave',note:'Drinks and sweets sell fast',rate:1.05,cat:{drink:1.8,sweet:1.7,noodle:.8}},
 rain:{name:'Rain',note:'Fewer people, hungry for noodles and grills',rate:.8,cat:{noodle:1.7,grill:1.3,drink:.8,sweet:.7}},
 tv:{name:'TV crew',note:'Tourists everywhere',rate:1.35,cat:{},folk:{tour:3.5}},
 school:{name:'School holiday',note:'Kids want sweets',rate:1.2,cat:{},folk:{kid:3.5}}};
export const FACS: Record<FacId, { name: string; note: string; cost: (l: number) => number; max: (s: State) => number; star?: number }> = {
 tables:{name:'Tables',note:'Four more seats, so fewer people take away',cost:l=>150+l*170,max:s=>[4,9,12][wings(s)]},
 fans:{name:'Standing fans',note:'Customers leave happier',cost:(l)=>[250,700,1600][l],max:()=>3,star:1},
 trays:{name:'Tray return',note:'More customers clear their own table',cost:l=>[200,600,1400][l],max:()=>3,star:1},
 lights:{name:'Fairy lights',note:'Pulls a bigger dinner crowd',cost:l=>[400,1100,2200][l],max:()=>3,star:2}};
// the two wings, built in this order. Each adds a stall at both ends of the row and room for more tables
export const WINGS: { star: number; cost: number; name: string; slots: [Slot, Slot]; tables: string }[] = [
 {star:3,cost:2400,name:'New wing',slots:['L3','R3'],tables:'nine'},
 {star:4,cost:5000,name:'Second wing',slots:['L4','R4'],tables:'twelve'}];
export const wings = (s: State) => s.wide?2:s.big?1:0;
export const STARS=[0,0,130,520,1400,3400]; // fame needed for star 1 to 5
export const MAXLV = 5, MAXSK = 10;
export const GOALS: Goal[] = [
 {t:'Rent a second stall',how:'Tap an empty stall in the picture and pick who moves in.',go:'stalls',ok:s=>open(s).length>=2,cash:60},
 {t:'Put toast next to kopi',how:'Rent the kaya toast stall right beside kopi, or move it there before you open.',go:'stalls',ok:s=>'kopi+toast'in s.sets,cash:100},
 {t:'Serve 40 customers',how:'Keep opening each day. More stalls bring more people.',go:'stalls',ok:s=>s.served>=40,pts:8},
 {t:'Train Enzo or a hawker',how:'Training uses hearts, not cash. Pick someone and tap one of their skills.',go:'train',ok:s=>s.helper.trained>0||open(s).concat(s.bench).some(q=>q.trained>0),cash:120},
 {t:'Improve a stall to level 2',how:'Improving uses cash. Tap a stall, then the red Improve button.',go:'stalls',ok:s=>open(s).concat(s.bench).some(q=>q.lv>=2),pts:8},
 {t:'Discover 2 sets',how:'Try new neighbours. The set book has a hint for each one.',go:'book',ok:s=>nsets(s)>=2,cash:200},
 {t:'Reach 2 stars',how:'Happy customers fill the bar under your stars. Good food, short queues and clean seats help.',go:'centre',ok:s=>s.star>=2,pts:10},
 {t:'Run 5 stalls at once',how:'Fill the empty stalls. Packed stalls come back free.',go:'stalls',ok:s=>open(s).length>=5,cash:300},
 {t:'Win a cooking contest',how:'There is one every fifth day. Train Taste for the stall you enter, and give it a good neighbour.',go:'train',ok:s=>s.wins>=1,pts:15},
 {t:'Discover 5 sets',how:'Try new neighbours. The set book has a hint for each one.',go:'book',ok:s=>nsets(s)>=5,cash:500},
 {t:'Reach 3 stars',how:'Happy customers fill the bar under your stars. Train Taste and add fans.',go:'train',ok:s=>s.star>=3,pts:15},
 {t:'Build the new wing',how:'It’s in the Centre panel, and you build it before opening time.',go:'centre',ok:s=>s.big,cash:500},
 {t:'Have 4 sets running at once',how:'Line your stalls up so that every neighbour is a good one.',go:'stalls',ok:s=>links(s).filter(l=>l.set).length>=4,pts:25},
 {t:'Reach 4 stars',how:'Happy customers fill the bar under your stars. Contests help a lot too.',go:'train',ok:s=>s.star>=4,cash:1000},
 {t:'Build the second wing',how:'It’s in the Centre panel, and you build it before opening time.',go:'centre',ok:s=>s.wide,cash:1500},
 {t:'Discover 10 sets',how:'The set book has a hint for each one.',go:'book',ok:s=>nsets(s)>=10,pts:30},
 {t:'Become a five-star hawker centre',how:'Keep improving stalls, training everyone and winning contests.',go:'train',ok:s=>s.star>=5,cash:3000},
 {t:'Discover every set',how:'The set book has a hint for each one.',go:'book',ok:s=>nsets(s)>=SETS.length,cash:5000}];

export const nsets = (s: State) => Object.keys(s.sets).length;
const rnd = (s: State) => {let t=s.rng=(s.rng+0x6D2B79F5)|0;t=Math.imul(t^t>>>15,1|t);t^=t+Math.imul(t^t>>>7,61|t);return((t^t>>>14)>>>0)/4294967296};
const pickW = <T,>(s: State, list: [T, number][]): T | null => {let n=list.reduce((a,q)=>a+q[1],0);if(n<=0)return null;n*=rnd(s);for(const q of list){n-=q[1];if(n<=0)return q[0]}return list[list.length-1][0]};
// ---- the floor. Slots run round the two back walls, so each stall has at most two neighbours
const ROW: Slot[] = ['L4','L3','L2','L1','L0','R0','R1','R2','R3','R4'];
export const chain = (s: State): Slot[] => ROW.slice(2-wings(s),8+wings(s));
/** the floor's length along the right-hand wall and along the left-hand one. The second wing is longer on the right, where the row starts further out */
export const size = (s: State): Pt => ([[10,10],[13,13],[16,13]] as Pt[])[wings(s)];
export const slotAt = (k: Slot) => {const j=+k[1],m=k[0]==='R'?2.3+2.6*j:.2+2.6*j;return k[0]==='R'?{side:'R',at:m,x:m+1.25,y:.6,qx:m+1.25,qy:2.6,dx:0,dy:.85}:{side:'L',at:m,x:.6,y:m+1.25,qx:2.6,qy:m+1.25,dx:.85,dy:0}};
export const TAB: Pt[] = [[5.5,8.5],[8.5,5.5],[5.5,5.5],[8.5,8.5],[11.5,5.5],[5.5,11.5],[11.5,8.5],[8.5,11.5],[11.5,11.5],[14.5,5.5],[14.5,8.5],[14.5,11.5]];
const SEAT: Pt[] = [[-1.1,0],[0,-1.1],[1.1,0],[0,1.1]];
export const seatXY = (i: number): Pt => {const t=TAB[i>>2],d=SEAT[i&3];return[t[0]+d[0],t[1]+d[1]]};
export const open = (s: State): Stall[] => chain(s).map(k=>s.slots[k]).filter((q): q is Stall => !!q);
/** the stall in a slot that is known to be let */
const at = (s: State, k: Slot) => s.slots[k] as Stall;
export const links = (s: State): Link[] => {const c=chain(s),r: Link[]=[];for(let i=0;i+1<c.length;i++){const a=s.slots[c[i]],b=s.slots[c[i+1]];if(!a||!b)continue;const set=findSet(a.k,b.k),bad=clash(a.k,b.k);if(set||bad)r.push({a:c[i],b:c[i+1],set,bad})}return r};
export const setLv = (s: State, id: string) => {const d=s.sets[id]||0;return d>=10?3:d>=4?2:1};
export const setPc = (lv: number) => [0,.25,.35,.5][lv];
export const mult = (s: State, k: Slot) => {let m=1;for(const l of links(s))if(l.a===k||l.b===k)m+=l.set?setPc(setLv(s,l.set.id)):-.2;return Math.max(.6,m)};
export const price = (s: State, q: Stall, k?: Slot) => Math.round(STALLS[q.k].price*(1+.25*(q.lv-1))*(k?mult(s,k):1));
export const upCost = (q: Stall) => Math.round(STALLS[q.k].rent*[0,.8,1.6,3,5][q.lv]/10)*10+100;
export const trCost = (q: { trained: number }) => 6+q.trained*3;
// Enzo's skills: how fast he walks, how fast he wipes, how many bowls he takes in one go
export const HELP: Record<HelpSkill, number> = {legs:10,hands:10,arms:4};
const free = (s: State, x: number, y: number) => {const[n,m]=size(s);if(x<2||y<2||x>=n||y>=m)return false;for(let i=0;i<s.fac.tables;i++)if(Math.floor(TAB[i][0])===x&&Math.floor(TAB[i][1])===y)return false;return true};
const path = (s: State, x0: number, y0: number, x1: number, y1: number): Pt[] => {const[n,m]=size(s),cl=(v: number,e: number)=>Math.max(2,Math.min(e-1,Math.floor(v))),a=cl(x0,n)+cl(y0,m)*n,b=cl(x1,n)+cl(y1,m)*n,from=new Int16Array(n*m).fill(-1),q=[b];from[b]=b;
 for(let h=0;h<q.length&&from[a]<0;h++){const c=q[h],x=c%n,y=(c/n)|0;for(const[i,j]of[[1,0],[-1,0],[0,1],[0,-1]]){const u=x+i,v=y+j,d=u+v*n;if(d===a||free(s,u,v))if(u>=2&&v>=2&&u<n&&v<m&&from[d]<0){from[d]=c;q.push(d)}}}
 const r: Pt[]=[];if(from[a]>=0)for(let c=a;c!==b;){c=from[c];r.push([c%n+.5,((c/n)|0)+.5])}r.pop();r.push([x1,y1]);return r};

export const fresh = (seed = 1): State => {const s: State = {v:1,rng:seed|0,day:1,t:0,phase:'plan',cash:320,pts:6,fame:0,star:1,big:false,wide:false,slots:{L2:null,L1:null,L0:null,R0:null,R1:null,R2:null},bench:[],fac:{tables:1,fans:0,trays:0,lights:0},sets:{},regs:{},folk:[],seats:{},enzo:{x:7,y:7,p:[],job:-1,w:0},helper:{legs:1,hands:1,arms:1,trained:0},goal:0,served:0,earned:0,wins:0,today:blank(),contest:null,weather:'fair',next:'hot',theme:'drink',nid:1,due:1.5,won5:0,best:0,log:[]};
 s.slots.L0=stall('kopi');return s};
const stall = (k: StallId): Stall => ({k,lv:1,taste:1,speed:1,charm:1,trained:0,busy:0,q:[],sold:0,total:0});
const blank = (): Day => ({cash:0,served:0,lost:0,away:0,happy:0,sets:0,by:{},fame:0});
let sink: ((e: Event) => void) | null = null; // the page listens here for pop-ups; the rules never read it
const say = (e: Event) => { sink?.(e); };
/** the page's listener, or null when it leaves */
export const listen = (f: typeof sink) => { sink = f; };
const gain = (s: State, n: number) => {s.cash+=n;s.earned+=n;s.today.cash+=n};

// ---- things the player can do. Each returns '' or the reason it can't be done
export const act = {
 rent(s: State, slot: Slot, k: StallId) {const d=STALLS[k];if(!(slot in s.slots)||s.slots[slot])return'That spot is taken';if(d.star>s.star)return'Needs '+d.star+' stars';if(open(s).some(q=>q.k===k))return'You already have one';
  const i=s.bench.findIndex(q=>q.k===k);if(i>=0){s.slots[slot]={...s.bench[i],q:[],busy:0};s.bench.splice(i,1)}else{if(s.cash<d.rent)return'Not enough cash';s.cash-=d.rent;s.slots[slot]=stall(k)}
  settle(s);return''},
 swap(s: State, a: Slot, b: Slot) {if(a===b||!(a in s.slots)||!(b in s.slots))return'Pick another spot';if(!s.slots[a]&&!s.slots[b])return'Nothing to move';if(s.phase==='open')return'Move stalls before you open';if(s.cash<30)return'Moving costs $30';s.cash-=30;[s.slots[a],s.slots[b]]=[s.slots[b],s.slots[a]];settle(s);return''},
 stow(s: State, a: Slot) {if(!s.slots[a])return'Nothing there';if(s.phase==='open')return'Wait until closing time';if(open(s).length<2)return'Keep at least one stall open';s.bench.push({...at(s,a),q:[],busy:0});s.slots[a]=null;return''},
 up(s: State, a: Slot) {const q=s.slots[a];if(!q)return'Nothing there';if(q.lv>=MAXLV)return'Already at the top level';const c=upCost(q);if(s.cash<c)return'Not enough cash';s.cash-=c;q.lv++;goals(s);return''},
 train(s: State, a: Slot, sk: Skill) {const q=s.slots[a];if(!q||!['taste','speed','charm'].includes(sk))return'Nothing there';if(q[sk]>=MAXSK)return'Fully trained';const c=trCost(q);if(s.pts<c)return'Not enough hearts';s.pts-=c;q[sk]++;q.trained++;goals(s);return''},
 teach(s: State, sk: HelpSkill) {const h=s.helper;if(!(sk in HELP))return'Nothing there';if(h[sk]>=HELP[sk])return'Fully trained';const c=trCost(h);if(s.pts<c)return'Not enough hearts';s.pts-=c;h[sk]++;h.trained++;goals(s);return''},
 build(s: State, f: FacId) {const d=FACS[f],l=s.fac[f];if(l>=d.max(s))return'Nothing more to add';if((d.star||1)>s.star)return'Needs '+d.star+' stars';const c=d.cost(l);if(s.cash<c)return'Not enough cash';s.cash-=c;s.fac[f]++;return''},
 expand(s: State) {const w=WINGS[wings(s)];if(!w)return'Already built';if(s.star<w.star)return'Needs '+w.star+' stars';if(s.phase==='open')return'Wait until closing time';if(s.cash<w.cost)return'Not enough cash';s.cash-=w.cost;if(s.big)s.wide=true;else s.big=true;for(const k of w.slots)s.slots[k]=null;goals(s);return''},
 start(s: State) {if(s.phase!=='plan')return'Already open';s.phase='open';s.t=0;s.due=.5;s.folk=[];s.seats={};s.today=blank();for(const q of open(s)){q.q=[];q.busy=0;q.sold=0}s.enzo={x:7,y:7,p:[],job:-1,w:0};return''},
 wipe(s: State, table: number) {let n=0;for(let i=table*4;i<table*4+4;i++)if(s.seats[i]==='dirty'){delete s.seats[i];n++}if(n){s.pts+=n>1?1:0;const t=TAB[table];say({type:'wipe',x:t[0],y:t[1]})}return n?'':'Nothing to clear'},
 next(s: State) {if(s.phase!=='done')return'';if(s.contest&&!s.contest.over)return'Finish the contest first';s.contest=null;s.day++;s.phase='plan';s.t=0;s.weather=s.next;s.next=pickW(s,[['fair',5] as [WeatherId, number],['hot',2.5],['rain',2],['tv',s.star>=3?1.2:0],['school',s.star>=2?1.2:0]]) ?? 'fair';
  if((s.day-1)%5===0)s.theme=themeFor(s);goals(s);return''},
 enter(s: State, a: Slot) {const c=s.contest,q=s.slots[a];if(!c||c.over)return'No contest today';if(!q||STALLS[q.k].cat!==c.theme)return'Wrong kind of dish';
  const linked=links(s).some(l=>l.set&&(l.a===a||l.b===a)),me=score(s,q,linked);
  const k=(s.day/5)|0,rows: { n: string; me?: number; v: number }[]=[{n:STALLS[q.k].name,me:1,v:Math.round(me+rnd(s)*10)},{n:'Lucky Tortoise',v:Math.round(rival(k)+rnd(s)*12)},{n:'Basement Two',v:Math.round(rival(k)*.85+rnd(s)*12)}].sort((x,y)=>y.v-x.v||(y.me?1:-1));
  const place=rows.findIndex(r=>r.me);c.over=true;c.rows=rows;c.place=place;const base=120+k*110;c.cash=[base,Math.round(base*.4),Math.round(base*.15)][place];c.fame=[25+k*20,10+k*5,4][place];gain(s,c.cash);if(!place)s.wins++;fame(s,c.fame);goals(s);return''},
 skip(s: State) {if(s.contest){s.contest.over=true;s.contest.place=-1}return''}};
export const score = (s: State, q: Stall, linked = false) => q.taste*5+q.charm*2+q.lv*8+(linked?10:0);
export const rival = (k: number) => 20+k*8;
const themeFor = (s: State): Cat => {const c=[...new Set(ids(STALLS).filter(k=>STALLS[k].star<=s.star).map(k=>STALLS[k].cat))];return c[Math.floor(rnd(s)*c.length)]};
const settle = (s: State) => {for(const l of links(s))if(l.set&&!(l.set.id in s.sets)){s.sets[l.set.id]=0;s.pts+=8;fame(s,10);say({type:'set',set:l.set,a:l.a,b:l.b})}goals(s)};
const fame = (s: State, n: number) => {s.fame+=n;s.today.fame+=n;while(s.star<5&&s.fame>=STARS[s.star+1]){s.star++;if(s.star===5&&!s.won5)s.won5=s.day;say({type:'star',star:s.star})}};
const goals = (s: State) => {while(s.goal<GOALS.length&&GOALS[s.goal].ok(s)){const g=GOALS[s.goal++];if(g.cash){s.cash+=g.cash;s.earned+=g.cash}if(g.pts)s.pts+=g.pts;say({type:'goal',goal:g})}};

// ---- a tenth of a second of trading
const go = (o: Mover, dt: number, v = 3) => {let d=v*dt;while(d>0&&o.p.length){const[tx,ty]=o.p[0],l=Math.hypot(tx-o.x,ty-o.y);if(l<=d){o.x=tx;o.y=ty;d-=l;o.p.shift()}else{o.f=(tx-o.x)-(ty-o.y)<0?-1:1;o.b=(tx-o.x)+(ty-o.y)<-.01?1:0;o.x+=(tx-o.x)/l*d;o.y+=(ty-o.y)/l*d;d=0}}return!o.p.length};
const doors = (s: State): Pt[] => {const[n,m]=size(s);return[[7.2,m-.2],[n-.2,7.2]]};
const line = (s: State, slot: Slot) => {const g=slotAt(slot);at(s,slot).q.forEach((id,i)=>{const c=s.folk.find(o=>o.id===id);if(c&&c.st==='q'){const x=g.qx+g.dx*i,y=g.qy+g.dy*i;if(Math.hypot(c.x-x,c.y-y)>.05)c.p=[[x,y]]}})};
const appeal = (s: State, slot: Slot, f: FolkDef | null, part: number) => {const q=at(s,slot),d=STALLS[q.k];return d.when[part]*(1+.18*(q.lv-1))*(1+.05*(q.charm-1))*(f?f.like[d.cat]||.8:1)*(WEATHER[s.weather].cat[d.cat]||1)*mult(s,slot)};
const rate = (s: State, part: number) => {let a=0;for(const k of chain(s))if(s.slots[k])a+=appeal(s,k,null,part);return(.12+.13*Math.min(a,4)+.075*Math.max(0,a-4)+.05*s.star)*WEATHER[s.weather].rate*(part===2?1+.12*s.fac.lights:1)};
const spawn = (s: State, part: number) => {
 const w=WEATHER[s.weather],ft=pickW(s,ids(FOLK).filter(k=>FOLK[k].star<=s.star).map(k=>[k,FOLK[k].when[part]*((w.folk||{})[k]||1)] as [FolkId, number])) ?? 'nb',f=FOLK[ft];
 const slot=pickW(s,chain(s).filter(k=>s.slots[k]).map(k=>{const n=at(s,k).q.length;return[k,n>=4?0:appeal(s,k,f,part)/(1+n*.7)] as [Slot, number]}));
 const[dx,dy]=doors(s)[rnd(s)<.5?0:1];
 if(!slot){s.today.lost++;say({type:'lost',x:dx,y:dy});return}
 const g=slotAt(slot),q=at(s,slot),id=s.nid++;q.q.push(id);const i=q.q.length-1;
 s.folk.push({id,ft,skin:f.skin[Math.floor(rnd(s)*f.skin.length)],hue:Math.floor(rnd(s)*4),st:'in',slot,x:dx,y:dy,p:path(s,dx,dy,g.qx+g.dx*i,g.qy+g.dy*i),w:0,f:1,b:1})};
const leave = (s: State, c: Customer) => {const[dx,dy]=doors(s)[c.id&1];c.st='out';c.p=path(s,c.x,c.y,dx,dy)};
const drop = (s: State, c: Customer) => {const q=at(s,c.slot),i=q.q.indexOf(c.id);if(i>=0)q.q.splice(i,1);line(s,c.slot)};
const sell = (s: State, c: Customer) => {
 const q=at(s,c.slot),d=STALLS[q.k],f=FOLK[c.ft],rl=REG.filter(n=>(s.regs[c.ft]||0)>=n).length;
 let v=price(s,q,c.slot)*f.tip*(1+.06*rl),set: SetDef | null=null;const g=slotAt(c.slot);
 for(const l of links(s))if(l.set&&(l.a===c.slot||l.b===c.slot)&&!set&&rnd(s)<.4){set=l.set;const o=at(s,l.a===c.slot?l.b:l.a);v+=price(s,o)*.8;s.today.sets++}
 v=Math.max(1,Math.round(v));gain(s,v);q.sold++;q.total++;s.today.by[q.k]=(s.today.by[q.k]||0)+v;s.served++;s.today.served++;
 const visits=s.regs[c.ft]=(s.regs[c.ft]||0)+1;if(REG.includes(visits)){s.pts+=6;say({type:'reg',ft:c.ft,lv:REG.indexOf(visits)+1})}
 let h=44+q.taste*4+q.lv*5+s.fac.fans*5+((f.like[d.cat]||0)>1.2?8:0)+(set?8:0)-c.w*2.5;
 say({type:'sale',x:g.x,y:g.y,v,set:set?(set as SetDef).name:null});
 // find a clean seat, or take it away
 const seats: number[]=[];for(let i=0;i<s.fac.tables*4;i++)if(!s.seats[i])seats.push(i);
 if(seats.length){const i=seats[Math.floor(rnd(s)*seats.length)],[x,y]=seatXY(i);s.seats[i]=c.id;c.seat=i;c.st='carry';c.p=path(s,c.x,c.y,x,y)}
 else{h-=22;s.today.away++;c.bag=1;leave(s,c);say({type:'away',x:c.x,y:c.y})}
 c.h=h>=80?3:h>=62?2:h>=45?1:0;if(c.bag)cheer(s,c)};
const cheer = (s: State, c: Customer) => {const h=c.h||0;s.today.happy+=h;if(h)fame(s,h);if(h===3||(h===2&&rnd(s)<.4))s.pts++;say({type:'heart',x:c.x,y:c.y,h})};
export const step = (s: State) => {
 if(s.phase!=='open')return;const dt=TICK;s.t=Math.round((s.t+dt)*10)/10;const part=Math.min(2,Math.floor(s.t/PART));
 if(s.t<DAY){s.due-=dt;if(s.due<=0){spawn(s,part);s.due+=(.6+.8*rnd(s))/rate(s,part)}}
 for(const slot of chain(s)){const q=s.slots[slot];if(!q||!q.q.length)continue;const c=s.folk.find(o=>o.id===q.q[0]);if(!c||c.st!=='q'||c.p.length)continue;q.busy+=dt*(1+.13*(q.speed-1));if(q.busy>=2.3){q.busy=0;q.q.shift();sell(s,c);line(s,slot)}}
 for(const c of s.folk){
  const there=go(c,dt);
  if(c.st==='in'&&there){c.st='q';line(s,c.slot)}
  else if(c.st==='q'){c.w+=dt;if(c.w>FOLK[c.ft].wait+6&&at(s,c.slot).q[0]!==c.id){s.today.lost++;drop(s,c);c.h=0;leave(s,c);say({type:'huff',x:c.x,y:c.y})}}
  else if(c.st==='carry'&&there){c.st='eat';c.e=4.5}
  else if(c.st==='eat'){c.e=(c.e||0)-dt;if(c.e<=0){const seat=c.seat as number;cheer(s,c);if(rnd(s)<.25+.22*s.fac.trays)delete s.seats[seat];else s.seats[seat]='dirty';leave(s,c)}}
  else if(c.st==='out'&&there)c.st='gone'}
 s.folk=s.folk.filter(c=>c.st!=='gone');
 // Enzo clears tables
 const e=s.enzo;if(e.job<0){let b=-1,bd=99;for(const i in s.seats)if(s.seats[i]==='dirty'){const[x,y]=seatXY(+i),d=Math.hypot(x-e.x,y-e.y);if(d<bd){bd=d;b=+i}}if(b>=0){e.job=b;const[x,y]=seatXY(b);e.p=path(s,e.x,e.y,x,y);e.w=.8/(1+.25*(s.helper.hands-1))}}
 else if(s.seats[e.job]!=='dirty'){e.job=-1;e.p=[]}
 else if(go(e,dt,3.2*(1+.12*(s.helper.legs-1)))){e.w-=dt;if(e.w<=0){delete s.seats[e.job];const t=e.job>>2;for(let i=t*4,n=s.helper.arms-1;i<t*4+4&&n>0;i++)if(s.seats[i]==='dirty'){delete s.seats[i];n--}e.job=-1}}
 goals(s);
 if(s.t>=DAY&&!s.folk.length)close(s)};
const close = (s: State) => {s.phase='done';s.seats={};s.best=Math.max(s.best,s.today.cash);for(const l of links(s))if(l.set)s.sets[l.set.id]++;s.contest=s.day%5===0?{theme:s.theme,over:false}:null;s.log.push([s.day,s.today.cash]);if(s.log.length>14)s.log.shift();say({type:'close'})};
/** false when any part of a game is missing or not a number, so a damaged save can never reach the panels */
const whole = (s: State) => {
  const num = (o: object, ks: string[]) => ks.every((k) => Number.isFinite((o as Record<string, unknown>)[k]));
  const stalls = [...Object.values(s.slots), ...s.bench].filter((q): q is Stall => !!q);
  return stalls.length > 0 && stalls.every((q) => !!STALLS[q.k] && num(q, ['lv', 'taste', 'speed', 'charm', 'trained', 'total', 'sold'])) && !!WEATHER[s.weather] && !!WEATHER[s.next] && !!CATS[s.theme]
    && num(s, ['day', 't', 'cash', 'pts', 'fame', 'star', 'served', 'earned', 'wins', 'goal', 'rng', 'best', 'won5']) && num(s.fac, ids(FACS)) && [s.sets, s.regs].every((o) => num(o, Object.keys(o)));
};
/** a stored game, or null when it is missing, broken or from another version */
export const load = (j: string | null): State | null => {try{const s=JSON.parse(j||'null');if(!s||s.v!==1||!s.slots||!s.fac)return null;const h=s.helper,ok=h&&ids(HELP).every(k=>typeof h[k]==='number')&&typeof h.trained==='number';if(!ok)s.helper={legs:1,hands:1,arms:1,trained:0};
 if(typeof s.wide!=='boolean'){s.wide=false;if(s.goal>14)s.goal++} // from before the second wing, which put a goal of its own at 14
 s.big=!!s.big||s.wide;for(const k of chain(s))s.slots[k]??=null;return whole(s)?s:null}catch(e){return null}};

// ---- a save as a code to copy from one place to another
const MARK = /^HH[12]\./; // 1 is from before the second wing, and a copy of the game from then refuses a 2
/** the game as one line of plain letters and digits, safe to paste into any message */
export const pack = (s: State) => 'HH2.' + btoa(Array.from(new TextEncoder().encode(JSON.stringify(s)), (b) => String.fromCharCode(b)).join(''));
/** true when a value holds nothing but numbers and plain words, since names from a save are shown on the page */
const plain = (v: unknown): boolean => v === null || typeof v === 'boolean' || (typeof v === 'number' ? Number.isFinite(v) : typeof v === 'string' ? /^[\w .,'’-]{0,60}$/.test(v) : Array.isArray(v) ? v.every(plain) : typeof v === 'object' && Object.entries(v as object).every(([k, x]) => /^[\w+-]{1,40}$/.test(k) && plain(x)));
/** the game in a code, or null when the code is cut short, altered or can't be played on from */
export const unpack = (code: string): State | null => {
  const c = code.replace(/\s+/g, ''), was = sink;
  if (!MARK.test(c)) return null;
  try {
    const j = new TextDecoder('utf-8', { fatal: true, ignoreBOM: false }).decode(Uint8Array.from(atob(c.slice(4)), (x) => x.charCodeAt(0)));
    const s = load(j), t = load(j); if (!s || !t || !plain(s)) return null;
    sink = null; if (t.phase === 'plan') act.start(t); for (let i = 0; i < 400 && t.phase === 'open'; i++) step(t);
    return Number.isFinite(t.cash) && Number.isFinite(t.fame) ? s : null;
  } catch { return null; } finally { sink = was; }
};
