// Hawker Heights (game 140): input, the clock, the panels and saving. `mount` takes the markup from page.tsx, starts the
// game and returns a function that stops it. Rules: lib/hawker-heights-game.ts. Picture: lib/hawker-heights-scene.ts.
import * as G from '@/lib/hawker-heights-game';
import type { Slot } from '@/lib/hawker-heights-game';
import * as SCENE from '@/lib/hawker-heights-scene';
import type { Heart } from '@/lib/hawker-heights-scene';
import { IC, critter } from '@/lib/hawker-heights-art';
import { HawkerSound, type Sfx } from './sound';

const KEY = 'hawker-heights-v1';
type Pop = { x: number; y: number; z: number; t: string; c: string; a: number; n?: boolean };
const ids = <T extends object>(o: T) => Object.keys(o) as (keyof T)[];

export function mount(root: HTMLElement) {
const $ = <T extends HTMLElement = HTMLElement>(i: string) => root.querySelector<T>('#hh-' + i)!;
const offs: (() => void)[] = [], timers = new Set<number>(); let raf = 0;
const listen = (t: EventTarget, type: string, f: (e: globalThis.Event) => void) => { t.addEventListener(type, f); offs.push(() => t.removeEventListener(type, f)); };
const later = (f: () => void, ms: number) => { const id = window.setTimeout(() => { timers.delete(id); f(); }, ms); timers.add(id); };
const sound = new HawkerSound(), sfx = (n: Sfx) => { if (snd) sound.play(n); };
let S = G.fresh(5), speed = 1, sheet: string | null = null, sel: Slot | null = null, queue: (() => void)[] = [], pops: Pop[] = [], hearts: Heart[] = [], fr = 0, acc = 0, last = 0, W = 208, H = 210, dirtySave = 0, started = false, snd = false, local: G.State | null = null;
const money = (n: number) => '$'+Math.round(n).toLocaleString('en-SG');
const D = (k: G.StallId) => G.STALLS[k];
// ---------- small pictures inside panels
const icon = (n: string, c = '#4a230f') => `<canvas class="ic" data-i="${n}" data-c="${c}"></canvas>`;
const face = (k: string) => `<canvas class="pt" data-p="${k}"></canvas>`;
const paint = (el: HTMLElement) => {
 el.querySelectorAll<HTMLCanvasElement>('.ic').forEach(c=>{c.width=c.height=9;const q=c.getContext('2d')!;q.fillStyle=c.dataset.c!;IC[c.dataset.i!].split('|').forEach((s,j)=>[...s].forEach((k,i)=>k==='#'&&q.fillRect(i,j,1,1)))});
 el.querySelectorAll<HTMLCanvasElement>('.pt').forEach(c=>{c.width=c.height=32;const q=c.getContext('2d')!;q.imageSmoothingEnabled=false;const k=c.dataset.p!,d=(G.STALLS as Record<string, G.StallDef>)[k],fo=(G.FOLK as Record<string, G.FolkDef>)[k],who=d?d.who:fo?fo.skin[0]:k;q.drawImage(critter(who,d?{apron:'#fff'}:k==='enzo'?{apron:'#ffd36b'}:{}),/^(dora|enzo|ink|sand|lilac)/.test(who)?2:3,1)})};
// ---------- saving, in this browser like every game here
const save = () => { if (!S || !started) return; S.ts = Date.now(); S.snd = snd; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private mode */ } dirtySave = 0; };
const readLocal = () => { try { return G.load(localStorage.getItem(KEY)); } catch { return null; } };
// ---------- panels
const show = (name: string, ttl: string, html: string, mid = false) => {sheet=name;$('sh').textContent=ttl;$('body').innerHTML=html;$('shade').hidden=false;$('shade').className=mid?'mid':'';$('x').hidden=!!mid;paint($('body'));$('body').scrollTop=0;const b=$('body').querySelector<HTMLElement>('button:not(:disabled)');(mid&&b?b:$('x')).focus({preventScroll:true})};
const shut=()=>{sheet=null;sel=null;$('shade').hidden=true;acts={};nextUp();hud()};
let acts: Record<string, () => void> = {}; const on = (id: string, f: () => void) => {acts[id]=f;return`data-a="${id}"`};
const ask = (ttl: string, html: string, bs: [string, () => void][]) => {queue.push(()=>{acts={};show('ask',ttl,html+bs.map((b,i)=>`<button class="btn${i?' alt':''}" ${on('q'+i,()=>{b[1]()})}>${b[0]}</button>`).join(''),true)});if(!sheet)nextUp()};
const nextUp=()=>{if(!sheet&&queue.length)queue.shift()!()};
const toast = (t: string, cls = '') => {const d=document.createElement('div');d.className=cls;d.textContent=t;$('toast').appendChild(d);while($('toast').children.length>2)$('toast').firstChild!.remove();later(()=>d.remove(),2600)};
const tryAct = (r: string, ok?: () => void) => {if(r){toast(r,'bad');sfx('bad')}else{sfx('tap');ok?.()}save();hud();return!r};
const where = (k: Slot): Slot[] => {const c=G.chain(S),i=c.indexOf(k);return[c[i-1],c[i+1]].filter(Boolean)};
const near = (k: G.StallId, slot: Slot, s = S) => {const c=G.chain(s),i=c.indexOf(slot);return[c[i-1],c[i+1]].filter(x=>x&&s.slots[x]).map(x=>s.slots[x]!.k).filter(o=>o!==k).map(o=>{const st=G.findSet(k,o),bad=G.clash(k,o);return st?(st.id in S.sets?`<span class="good">${st.name} with ${D(o).name.toLowerCase()}, +${Math.round(G.setPc(G.setLv(S,st.id))*100)}%</span>`:`<span class="good">Could go well with ${D(o).name.toLowerCase()}</span>`):bad?`<span class="bad">Bad beside ${D(o).name.toLowerCase()}: ${bad.toLowerCase()}, −20%</span>`:''}).filter(Boolean).join('<br>')};
const best = (d: G.StallDef) => {const m=Math.max(...d.when);return G.PARTS.filter((_,i)=>d.when[i]>=m*.85).join(' and ').toLowerCase()};
const row3 = (k: string, who: string, small: string, cost: number, f: () => void) => `<button class="row" ${on('w'+k,f)}>${face(who)}<div><big>${k}</big><small>${small}</small></div><span class="cost ${S.pts>=cost?'':'no'}">${cost} ${icon('heart',S.pts>=cost?'#fff':'#5d4630')}</span></button>`;
const P = {
 train(){acts={};show('train','Training',`<p>You have ${S.pts} ${icon('heart','#c73a1b')} to spend. Training uses hearts, and improving a stall uses cash.</p>`+row3('Enzo','enzo',`Clears tables. Legs ${S.helper.legs}, hands ${S.helper.hands}, arms ${S.helper.arms}`,G.trCost(S.helper),()=>P.enzo())+G.chain(S).filter(k=>S.slots[k]).map(k=>{const q=S.slots[k]!;return row3(D(q.k).hawker,q.k,`${D(q.k).name}. Taste ${q.taste}, speed ${q.speed}, charm ${q.charm}`,G.trCost(q),()=>P.stall(k))}).join(''))},
 enzo(){acts={};const h=S.helper;show('enzo','Enzo',`<div class="row" style="border:0;background:none;padding:0">${face('enzo')}<div><big>Clears the tables</big><small>Cleaner seats mean fewer people take away, and happier customers.</small></div></div>
  <h3>Train Enzo for ${G.trCost(h)} ${icon('heart','#c73a1b')}</h3><p class="dim">You have ${S.pts}.</p><div class="three">${([['legs','Legs','Walks faster'],['hands','Hands','Wipes faster'],['arms','Arms','More bowls in one go']] as [G.HelpSkill, string, string][]).map(([k,t,w])=>`<button class="tile" ${on('h'+k,()=>tryAct(G.act.teach(S,k),()=>P.enzo()))} ${h[k]>=G.HELP[k]?'disabled':''}><big>${t} ${h[k]}</big><small>${h[k]>=G.HELP[k]?'Fully trained':w}</small></button>`).join('')}</div>`)},
 goal(){const g=G.GOALS[S.goal];if(!g)return;acts={};show('goal',g.t,`<p>${g.how}</p><p>Reward: ${g.cash?money(g.cash):g.pts+' hearts'}.</p><button class="btn" ${on('go',()=>P[g.go]())}>Take me there</button>`)},
 rent(slot: Slot) {acts={};sel=slot;const have=G.open(S).map(q=>q.k),all=ids(G.STALLS).filter(k=>!have.includes(k)),can=all.filter(k=>D(k).star<=S.star).sort((a,b)=>D(a).rent-D(b).rent),later=all.filter(k=>D(k).star>S.star);
  show('rent','Who moves in here?',(can.length?'':'<p>Every stall you can rent is already open. Earn another star to meet more hawkers.</p>')+can.map(k=>{const d=D(k),b=S.bench.find(q=>q.k===k),ok=b||S.cash>=d.rent,n=near(k,slot);return`<button class="row" ${on('r'+k,()=>tryAct(G.act.rent(S,slot,k),()=>{shut()}))}>${face(k)}<div><big>${d.name}</big><small>${G.CATS[d.cat]}, ${money(d.price)} a plate, best at ${best(d)}</small>${n?'<br>'+n:''}</div><span class="cost ${b?'free':ok?'':'no'}">${b?'Free':money(d.rent)}</span></button>`}).join('')+(later.length?`<h3>Later</h3><p class="dim">${[2,3,4].map(n=>{const l=later.filter(k=>D(k).star===n).map(k=>D(k).name.toLowerCase());return l.length?`At ${n} stars: ${l.join(', ')}.`:''}).filter(Boolean).join(' ')}</p>`:''))},
 stall(slot: Slot) {acts={};sel=slot;const q=S.slots[slot]!,d=D(q.k),up=G.upCost(q),tc=G.trCost(q),n=near(q.k,slot),plan=S.phase==='plan';
  show('stall',d.name,`<div class="row" style="border:0;background:none;padding:0">${face(q.k)}<div><big>${d.hawker}</big><small>Level ${q.lv}, ${money(G.price(S,q,slot))} a plate, best at ${best(d)}. ${q.total} sold so far.</small></div></div>
  <p>${n||'<span class="dim">No match with the stalls beside it.</span>'}</p>
  <button class="btn" ${on('up',()=>tryAct(G.act.up(S,slot),()=>P.stall(slot)))} ${q.lv>=G.MAXLV?'disabled':''}>${q.lv>=G.MAXLV?'Top level':`Improve the stall to level ${q.lv+1}, ${money(up)}`}</button>
  <h3>Train ${d.hawker} for ${tc} ${icon('heart','#c73a1b')}</h3><p class="dim">Training uses hearts. You have ${S.pts}.</p><div class="three">${([['taste','Taste','Happier customers'],['speed','Speed','Shorter queues'],['charm','Charm','Bigger crowds']] as [G.Skill, string, string][]).map(([k,t,w])=>`<button class="tile" ${on('t'+k,()=>tryAct(G.act.train(S,slot,k),()=>P.stall(slot)))} ${q[k]>=G.MAXSK?'disabled':''}><big>${t} ${q[k]}</big><small>${w}</small></button>`).join('')}</div>
  <div class="two"><button class="btn alt" ${on('mv',()=>P.move(slot))} ${plan?'':'disabled'}>Move, $30</button><button class="btn alt" ${on('st',()=>tryAct(G.act.stow(S,slot),shut))} ${plan?'':'disabled'}>Pack away</button></div>
  <p class="dim" style="margin-top:8px">${plan?'A packed stall keeps its level and comes back free.':'You can move or pack away stalls before opening time.'}</p>`)},
 move(slot: Slot) {acts={};sel=slot;const q=S.slots[slot]!;show('move','Swap '+D(q.k).name.toLowerCase()+' with',G.chain(S).filter(k=>k!==slot).map(k=>{const t={...S,slots:{...S.slots}};[t.slots[slot],t.slots[k]]=[t.slots[k],t.slots[slot]];const a=near(q.k,k,t),b=t.slots[slot]?near(t.slots[slot]!.k,slot,t):'',nb=where(k).filter(x=>x!==slot).map(x=>S.slots[x]?D(S.slots[x]!.k).name.toLowerCase():'an empty stall');return`<button class="row" ${on('m'+k,()=>tryAct(G.act.swap(S,slot,k),shut))}>${S.slots[k]?face(S.slots[k]!.k):''}<div><big>${S.slots[k]?D(S.slots[k]!.k).name:'Empty stall'}</big><small>Beside ${nb.join(' and ')||'nothing else'}</small>${[a,b].filter(Boolean).map(x=>'<br>'+x).join('')}</div></button>`}).join(''))},
 stalls(){acts={};const c=G.chain(S),ls=G.links(S);show('stalls','Your row of stalls','<p>Each stall works with the ones beside it, right around the corner.</p>'+c.map((k,i)=>{const q=S.slots[k],l=ls.find(x=>x.a===k),nx=c[i+1];
   return`<button class="row" ${on('s'+k,()=>q?P.stall(k):P.rent(k))}>${q?face(q.k):''}<div><big>${q?D(q.k).name:'Empty stall'}</big><small>${q?`Level ${q.lv}, ${money(G.price(S,q,k))} a plate${q.sold?`, ${q.sold} sold ${S.phase==='plan'?'yesterday':'today'}`:''}`:'Tap to rent it out'}</small></div>${q&&S.cash>=G.upCost(q)&&q.lv<G.MAXLV?'<span class="cost free">Improve</span>':''}</button>${nx?`<span class="link ${l?l.set?'good':'bad':''}">${l?l.set?`${l.set.name}, +${Math.round(G.setPc(G.setLv(S,l.set.id))*100)}% each`:`${l.bad}, −20% each`:q&&S.slots[nx]?'No match':'&nbsp;'}</span>`:''}`}).join('')+(S.bench.length?`<p class="dim">Packed away: ${S.bench.map(q=>D(q.k).name.toLowerCase()).join(', ')}. Tap an empty stall to bring one back.</p>`:''))},
 centre(){acts={};show('centre','The centre',row3('Enzo','enzo','Train him to clear tables faster',G.trCost(S.helper),()=>P.enzo())+ids(G.FACS).map(f=>{const d=G.FACS[f];const l=S.fac[f],mx=d.max(S),need=(d.star||1)>S.star,full=l>=mx;return`<button class="row" ${on('f'+f,()=>tryAct(G.act.build(S,f),()=>P.centre()))} ${full||need?'disabled':''}><div><big>${d.name} ${l} of ${mx}</big><small>${d.note}</small></div><span class="cost ${full||need||S.cash<d.cost(l)?'no':''}">${need?d.star+' stars':full?'Full':money(d.cost(l))}</span></button>`}).join('')+
   G.WINGS.map((w,i)=>{const n=G.wings(S),can=i===n&&S.star>=w.star;return`<button class="row" ${on('wing'+i,()=>tryAct(G.act.expand(S),()=>{layout();shut();toast(`The ${w.name.toLowerCase()} is open!`)}))} ${can?'':'disabled'}><div><big>${w.name}</big><small>Two more stalls and room for ${w.tables} tables</small></div><span class="cost ${can&&S.cash>=w.cost?'':'no'}">${i<n?'Built':S.star<w.star?w.star+' stars':money(w.cost)}</span></button>`}).join('')+`
   <h3>Coming up</h3><p>${S.phase==='plan'?'Today':'Tomorrow'}: ${wx(S.phase==='plan'?S.weather:S.next)}.<br>Contest on day ${Math.ceil(S.day/5)*5}: ${G.CATS[S.theme].toLowerCase()}. Lucky Tortoise usually scores about ${Math.round(G.rival(Math.ceil(S.day/5))+6)}.</p>`)},
 book(){acts={};const n=G.nsets(S);show('book','Set book',`<p>${n} of ${G.SETS.length} sets found. Keep a set running for 4 days, then 10, to raise its bonus.</p>`+G.SETS.map(s=>{const got=s.id in S.sets,meet=D(s.a).star<=S.star&&D(s.b).star<=S.star;return got?`<div class="row">${face(s.a)}${face(s.b)}<div><big>${s.name}</big><small>+${Math.round(G.setPc(G.setLv(S,s.id))*100)}%, running for ${S.sets[s.id]} ${S.sets[s.id]===1?'day':'days'}</small></div></div>`:`<div class="row"><div><big>${meet?'Not found yet':'Hawkers still to meet'}</big><small>${s.hint}</small></div></div>`}).join('')+
   `<h3>Regulars</h3>`+ids(G.FOLK).map(k=>{const f=G.FOLK[k];const v=S.regs[k]||0,i=G.REG.findIndex(x=>v<x),lv=i<0?5:i,nx=i<0?v:G.REG[i];return f.star>S.star?`<div class="row"><div><big>${f.name}</big><small>They come at ${f.star} stars</small></div></div>`:`<div class="row">${face(k)}<div><big>${f.name}, level ${lv}</big><small>Like ${(Object.keys(f.like) as G.Cat[]).map(c=>G.CATS[c].toLowerCase()).join(', ')}. ${i<0?'Fully loyal':`${v} of ${nx} visits`}</small></div></div>`}).join(''))},
 carry(){save();const code=G.pack(S);acts={};
  show('carry','Copy my save',`<p>This code is your whole game on day ${S.day}. Copy it and send it to your other phone or computer. Open Hawker Heights there, tap Bring in a save and paste it.</p><textarea id="hh-code" rows="4" readonly aria-label="Save code"></textarea><p class="good" id="hh-codeok" role="status"></p>
  <button class="btn" ${on('copy',async()=>{const t=$<HTMLTextAreaElement>('code');let ok=false;try{await navigator.clipboard.writeText(code);ok=true}catch{if(!t)return;t.focus();t.setSelectionRange(0,code.length);try{ok=document.execCommand('copy')}catch{/* the words below say what to do */}}const p=$('codeok');if(!p)return;p.textContent=ok?'Copied. Paste it on the other device.':'Hold down on the code, then tap Select All and Copy.';sfx(ok?'set':'bad')})}>Copy my save</button><p class="dim">Your game stays here too. The two won’t keep in step afterwards.</p>`);$<HTMLTextAreaElement>('code').value=code},
 more(){acts={};show('more','More',`<button class="row" ${on('snd',()=>{snd=!snd;sfx('set');save();P.more()})}><div><big>Sound ${snd?'on':'off'}</big><small>Tap to switch it ${snd?'off':'on'}</small></div>${icon('snd')}</button>
  <h3>How to play</h3><p>Rent stalls and put good neighbours side by side to find sets. Sets sell for more, and some customers order both.</p><p>Happy customers leave hearts. Tap the heart at the top to spend them on training Enzo and your hawkers. Every heart also counts towards your next star.</p><p>Enzo clears tables. Tap a table with a sign over it to help him. With no clean seat, people take away and leave less happy.</p>
  <button class="row" ${on('carry',()=>P.carry())}><div><big>Copy my save</big><small>Take this game to another phone or computer</small></div></button>
  <button class="row" ${on('bring',()=>bring())}><div><big>Bring in a save</big><small>Carry on a game from somewhere else</small></div></button>
  <h3>So far</h3><p>${S.served.toLocaleString('en-SG')} customers, ${money(S.earned)} earned, ${S.wins} ${S.wins===1?'contest':'contests'} won, best day ${money(S.best)}.${S.won5?` Five stars on day ${S.won5}.`:''}</p>
  <button class="btn alt" ${on('new',()=>{shut();ask('Start again?','<p>This erases your hawker centre and opens a new one on day 1.</p>',[['Keep playing',shut],['Erase and start again',()=>{newGame();shut()}]])})}>New game</button>`)}};
const wx = (w: G.WeatherId) => {const d=G.WEATHER[w];return d.name.toLowerCase().replace('tv','TV')+', '+d.note[0].toLowerCase()+d.note.slice(1)};
const summary=()=>{acts={};const t=S.today,top=(Object.entries(t.by) as [G.StallId, number][]).sort((a,b)=>b[1]-a[1])[0],tips: string[]=[],w=G.WINGS[G.wings(S)];
 if(w&&S.star>=w.star&&S.cash>=w.cost)tips.push(`You can afford the ${w.name.toLowerCase()} now. It’s in the Centre panel.`);
 if(S.pts>=40)tips.push(`You have ${S.pts} hearts to spend. Tap the heart at the top to train Enzo or a hawker.`);else if(t.away>=t.served*.25&&S.fac.tables<G.FACS.tables.max(S))tips.push('Many people found no clean seat. Another table would help.');else if(t.lost>4)tips.push('The queues were too long. Train speed or open another stall.');else if(G.links(S).filter(l=>l.set).length<2)tips.push('Try new neighbours. The set book has hints.');
 show('sum',`Day ${S.day} is done`,`<div class="two"><div class="tile"><big>${money(t.cash)}</big><small>earned</small></div><div class="tile"><big>${t.served}</big><small>customers</small></div><div class="tile"><big>${t.sets}</big><small>sets sold</small></div><div class="tile"><big>+${t.fame}</big><small>towards your next star</small></div></div>
 <p style="margin-top:12px">${top?`${D(top[0]).name} sold best, with ${money(top[1])}. `:''}${t.away?`${t.away} took away because there was no seat. `:''}${t.lost?`${t.lost} gave up on the queue. `:''}${tips.length?`<br>${tips[0]}`:''}</p><p class="dim">Tomorrow: ${wx(S.next)}.</p>
 <button class="btn" ${on('go',()=>{shut();if(S.contest&&!S.contest.over)contest();else nextDay()})}>${S.contest&&!S.contest.over?'Go to the contest':'Plan day '+(S.day+1)}</button>`,true)};
const nextDay=()=>{G.act.next(S);save();hud();if((S.day-1)%5===0)toast(`Contest on day ${S.day+4}: ${G.CATS[S.theme].toLowerCase()}`)};
const contest=()=>{acts={};const th=S.contest!.theme,c=G.chain(S).filter(k=>S.slots[k]&&D(S.slots[k]!.k).cat===th);
 show('contest','Cooking contest',`<p>Tonight the judges want ${G.CATS[th].toLowerCase()}. ${c.length?'Who cooks for you?':'None of your open stalls cooks that, so you’ll watch this one from the crowd.'}</p>`+c.map(k=>{const q=S.slots[k]!;return`<button class="row" ${on('e'+k,()=>{G.act.enter(S,k);save();result()})}>${face(q.k)}<div><big>${D(q.k).name}</big><small>Taste ${q.taste}, charm ${q.charm}, level ${q.lv}</small></div><span class="cost">Enter</span></button>`}).join('')+`<button class="btn alt" ${on('skip',()=>{G.act.skip(S);shut();nextDay()})}>${c.length?'Sit this one out':'Plan day '+(S.day+1)}</button>`,true)};
const result=()=>{acts={};const c=S.contest!,rows=c.rows!,place=c.place!,mx=Math.max(...rows.map(r=>r.v));sfx(place?'set':'star');
 show('result',['You won!','Second place','Third place'][place],rows.map(r=>`<div class="score"><span>${r.n}</span><span class="meter"><i style="width:${Math.round(r.v/mx*100)}%;${r.me?'background:#c73a1b':''}"></i></span><span>${r.v}</span></div>`).join('')+`<p class="c" style="margin-top:12px">Prize: ${money(c.cash!)} and ${c.fame} towards your next star.</p>${place?'<p class="c dim">More taste and a set beside the stall both raise the score.</p>':''}<button class="btn" ${on('ok',()=>{shut();nextDay()})}>Plan day ${S.day+1}</button>`,true)};
const starUp = (n: number) => {const nw=ids(G.STALLS).filter(k=>D(k).star===n);queue.push(()=>{acts={};sfx('star');const five=n===5;
 show('starup',five?'Five stars!':`${n} stars!`,`<div class="duo"><canvas class="pt" data-p="dora"></canvas><canvas class="pt" data-p="enzo"></canvas></div><p class="c">${five?`On day ${S.won5}, Hawker Heights became a five-star hawker centre. Dora cried into the kopi. You can keep playing for as long as you like.`:['','','Word is getting around. School kids and night owls are coming.','Tourists have found you, and you can build a new wing.','People cross the island to eat here, and you can build a second wing.'][n]}</p>${nw.length?`<p class="c">New hawkers: ${nw.map(k=>D(k).name.toLowerCase()).join(', ')}.</p>`:''}<button class="btn" ${on('ok',shut)}>Carry on</button>`,true)});if(!sheet)nextUp()};
const setUp = (s: G.SetDef) => {queue.push(()=>{acts={};sfx('set');show('newset',s.name,`<div class="duo">${face(s.a)}<span>+</span>${face(s.b)}</div><p class="c">You found a new set. While these two are neighbours, both sell for 25% more, and some customers order from both.</p><button class="btn" ${on('ok',shut)}>Lovely</button>`,true)})};
const title=()=>{acts={};const s=local;show('title','Hawker Heights',`<div class="duo"><canvas class="pt" data-p="dora"></canvas><canvas class="pt" data-p="enzo"></canvas></div><p class="c">Dora has one kopi stall and five empty ones. Fill them, find out who makes good neighbours, and grow into a five-star hawker centre.</p>`+(s?`<button class="btn" ${on('cont',()=>{S=s;begin()})}>Carry on from day ${s.day}</button><button class="btn alt" ${on('fresh',()=>{ask('Start again?',`<p>This erases your day ${s.day} hawker centre.</p>`,[['Go back',()=>{sheet=null;title()}],['Erase and start again',()=>{newGame();begin()}]]);sheet=null;nextUp()})}>New game</button>`:`<button class="btn" ${on('fresh',()=>{newGame();begin()})}>Open the shutters</button>`)+`<button class="btn alt" ${on('bring',()=>bring())}>Bring in a save</button>`,true)};
const bring=()=>{acts={};show('bring','Bring in a save',`<p>In the other game, open More and use Copy my save. Then paste the code here.</p><textarea id="hh-code" rows="4" aria-label="Save code" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea><p class="bad" id="hh-codeno" role="alert"></p>
 <button class="btn" ${on('ok',()=>{const got=G.unpack($<HTMLTextAreaElement>('code').value);if(!got){sfx('bad');$('codeno').textContent='That code isn’t complete. Copy the whole code again, then paste it here.';return}
  const use=()=>{S=got;begin();sfx('set');toast(`Welcome back to day ${S.day}`)},old=started?S:local;if(!old){use();return}
  sheet=null;ask(`Erase your day ${old.day} game?`,`<p>You already have a game here, on day ${old.day}. The day ${got.day} game you pasted would take its place, and the one here would be gone for good.</p><p>To keep both, go back and use Copy my save under More first.</p>`,[[`Erase it and use day ${got.day}`,use],[`Keep my day ${old.day} game`,()=>{if(started)shut();else title()}]])})}>Bring it in</button>
 <button class="btn alt" ${on('no',()=>{if(started)P.more();else title()})}>Go back</button>`,true)};
const newGame=()=>{const seed=new URLSearchParams(location.search).get('seed');S=G.fresh(seed&&/^\d+$/.test(seed)?+seed:(Math.random()*2**31)|0);S.snd=snd;started=true;save();layout()};
const begin=()=>{started=true;boot();save();if(S.day===1&&S.phase==='plan'&&G.open(S).length===1)toast('Tap an empty stall to rent it out')};
const boot=()=>{snd=!!S.snd;layout();sheet=null;queue=[];shut();if(S.phase==='done'){if(S.contest&&S.contest.over)nextDay();else summary()}};
// ---------- news from the rules
G.listen(e=>{
 if(e.type==='sale'){pops.push({x:e.x,y:e.y,z:44,t:e.set&&!pops.some(p=>p.n)?e.set+' +$'+e.v:'+$'+e.v,n:!!e.set&&!pops.some(p=>p.n),c:e.set?'#ffe169':'#fff',a:0});sfx('sale')}
 else if(e.type==='heart'){if(e.h)hearts.push({x:e.x,y:e.y,h:e.h,a:0})}
 else if(e.type==='huff'||e.type==='lost')pops.push({x:e.x,y:e.y,z:30,t:'Too long!',c:'#ff9d88',a:0});
 else if(e.type==='wipe'){pops.push({x:e.x,y:e.y,z:22,t:'Clean!',c:'#9ff0d8',a:0});sfx('wipe')}
 else if(e.type==='set')setUp(e.set);
 else if(e.type==='star')starUp(e.star);
 else if(e.type==='goal')toast(`Goal done: ${e.goal.t}. ${[e.goal.cash&&'+'+money(e.goal.cash),e.goal.pts&&`+${e.goal.pts} hearts`].filter(Boolean).join(', ')}`);
 else if(e.type==='reg')toast(`${G.FOLK[e.ft].name} are now level ${e.lv} regulars`);
 else if(e.type==='close'){queue.push(summary);save();if(!sheet)later(()=>{if(!sheet)nextUp()},350)}
 if(pops.length>14)pops.shift()});
// ---------- top bar and buttons
const seen=new Map<HTMLElement, string>();
const set = (el: HTMLElement, h: string) => {if(seen.get(el)!==h){seen.set(el,h);el.innerHTML=h;paint(el)}};
const hud=()=>{
 set($('cash'),icon('coin')+money(S.cash));set($('pts'),icon('heart','#c73a1b')+S.pts);
 const part=S.phase==='open'?(S.t>=G.DAY?'Closing':['Morning','Lunch','Dinner'][Math.min(2,Math.floor(S.t/G.PART))]):S.phase==='done'?'Closed':G.WEATHER[S.weather].name;set($('dayt'),`Day ${S.day}, ${part==='School holiday'?'holiday':part==='TV crew'?part:part.toLowerCase()}`);$('dayb').style.width=(S.phase==='open'?Math.min(100,S.t/G.DAY*100):0)+'%';
 set($('start'),[1,2,3,4,5].map(i=>icon('star',i<=S.star?'#c73a1b':'#dcc79c')).join(''));const a=G.STARS[S.star],b=G.STARS[S.star+1];$('starb').style.width=(b?Math.min(100,(S.fame-a)/(b-a)*100):100)+'%';$('star').setAttribute('aria-label',`${S.star} of 5 stars`);
 const g=G.GOALS[S.goal];set($('goal'),g?`<span>${g.t}</span><b>${g.cash?'+'+money(g.cash):`+${g.pts} hearts`}</b>`:'<span>Every goal is done. It’s your centre now.</span>');
 set($('bar'),S.phase==='open'?([[0,'Pause'],[1,'Play'],[2,'Fast'],[4,'Faster']] as [number, string][]).map(([v,t])=>`<button data-v="${v}" class="${speed===v?'on':''}" aria-pressed="${speed===v}">${t}</button>`).join(''):`<button class="big" data-v="go">${S.phase==='plan'?'Open for breakfast':'See how today went'}</button>`)};
// ---------- the picture
const c = $<HTMLCanvasElement>('c'), o = $<HTMLCanvasElement>('o'); let K = [1, 1, 1];
const layout=()=>{const r=$('view').getBoundingClientRect();if(!r.width)return;W=SCENE.view(S);H=Math.max(SCENE.roomH(S)+4,Math.round(W*r.height/r.width));const wide=Math.round(H*r.width/r.height);if(wide>W)W=wide+(wide&1);if(c.width!==W||c.height!==H){c.width=W;c.height=H}const d=Math.min(3,window.devicePixelRatio||1);o.width=r.width*d;o.height=r.height*d;K=[r.width/W*d,r.height/H*d,d]};
const over = (dt: number) => {const q=o.getContext('2d')!,[kx,ky,d]=K;q.clearRect(0,0,o.width,o.height);q.font=`${21*d}px "Jersey 15","Trebuchet MS",sans-serif`;q.textAlign='center';q.lineJoin='round';
 pops=pops.filter(p=>(p.a+=dt)<1.5);for(const p of pops){const z=SCENE.at(S,W,H,p.x,p.y,p.z+Math.min(1,p.a*2.5)*12),w=q.measureText(p.t).width/2+6*d,x=Math.max(w,Math.min(o.width-w,z[0]*kx));q.lineWidth=5*d;q.strokeStyle='#4a230f';q.strokeText(p.t,x,z[1]*ky);q.fillStyle=p.c;q.fillText(p.t,x,z[1]*ky)}
 if(S.phase!=='open')for(const k of G.chain(S))if(!S.slots[k]){const g=G.slotAt(k),z=SCENE.at(S,W,H,g.side==='R'?g.at+1.25:0,g.side==='R'?0:g.at+1.25,15+(fr&2?1:0)),r=12*d;q.fillStyle='#4a230f';q.beginPath();q.arc(z[0]*kx,z[1]*ky,r,0,7);q.fill();q.fillStyle='#ffd36b';q.beginPath();q.arc(z[0]*kx,z[1]*ky,r-2.5*d,0,7);q.fill();q.fillStyle='#4a230f';q.fillRect(z[0]*kx-6*d,z[1]*ky-1.5*d,12*d,3*d);q.fillRect(z[0]*kx-1.5*d,z[1]*ky-6*d,3*d,12*d)}};
let tick=0;
const frame = (now: number) => {raf=requestAnimationFrame(frame);const dt=Math.min(.1,(now-last)/1000||0);last=now;
 if(S.phase==='open'&&!sheet&&started){acc+=dt*speed;let n=0;while(acc>=G.TICK&&n++<8&&S.phase==='open'){G.step(S);acc-=G.TICK;if(sheet)break}if(acc>1)acc=0;dirtySave+=dt;if(dirtySave>4)save()}
 tick+=dt;if(tick<.066)return;const d=tick;tick=0;if(!(Math.floor(now/200)===fr))fr=Math.floor(now/200);hearts=hearts.filter(h=>(h.a+=d/1.2)<1);
 SCENE.draw(c.getContext('2d')!,S,W,H,fr,hearts,sel);over(d);hud()};
// ---------- input
listen(c,'click',ev=>{if(sheet)return;const e=ev as MouseEvent;const r=c.getBoundingClientRect(),h=SCENE.hit(S,W,H,(e.clientX-r.left)/r.width*W,(e.clientY-r.top)/r.height*H);if(!h)return;if('table'in h){G.act.wipe(S,h.table);return}sfx('tap');if('enzo'in h){P.enzo();return}S.slots[h.slot]?P.stall(h.slot):P.rent(h.slot)});
listen($('body'),'click',e=>{const b=(e.target as Element).closest<HTMLButtonElement>('[data-a]');if(b&&!b.disabled)acts[b.dataset.a!]?.()});
listen($('x'),'click',shut);
listen($('shade'),'click',e=>{if(e.target===$('shade')&&!$('x').hidden)shut()});
listen(window,'keydown',ev=>{const e=ev as KeyboardEvent;if(e.metaKey||e.ctrlKey||e.altKey||(e.target as Element).closest?.('textarea'))return;
 if(e.key==='Escape'){if(sheet&&!$('x').hidden)shut();return}
 if(e.key==='m'||e.key==='M'){snd=!snd;sfx('set');save();if(sheet==='more')P.more();else toast(`Sound ${snd?'on':'off'}`);return}
 if(sheet||e.repeat||(e.target as Element).closest?.('button,a'))return;
 if(e.key===' '){e.preventDefault();if(S.phase==='open'){speed=speed?0:1;hud()}else $('bar').querySelector('button')?.click()}
 else if(S.phase==='open'&&/^[123]$/.test(e.key)){speed=[1,2,4][+e.key-1];hud()}});
listen($('pts'),'click',()=>{if(!sheet&&started){sfx('tap');P.train()}});
listen($('goal'),'click',()=>{if(!sheet&&started){sfx('tap');P.goal()}});
listen($('menu'),'click',e=>{const b=(e.target as Element).closest<HTMLElement>('[data-go]');if(b&&!sheet){sfx('tap');P[b.dataset.go as 'stalls' | 'centre' | 'book' | 'more']()}});
listen($('bar'),'click',e=>{const b=(e.target as Element).closest<HTMLElement>('[data-v]');if(!b||sheet)return;sfx('tap');if(b.dataset.v==='go'){if(S.phase==='plan'){G.act.start(S);if(!speed)speed=1;save()}else summary()}else speed=+b.dataset.v!;hud()});
const ro=new ResizeObserver(layout);ro.observe($('view'));
listen(document,'visibilitychange',()=>{if(document.hidden)save()});listen(window,'pagehide',save);
[['stalls','shop','Stalls'],['centre','fan','Centre'],['book','book','Sets'],['more','star','More']].forEach(([k,i,t])=>{$('m-'+k).innerHTML=icon(i)+t;paint($('m-'+k))});
// ---------- start
const w = window as unknown as { __hawker?: () => unknown };
w.__hawker = () => ({ S, speed, sheet, W, H });
local = readLocal(); if (local) S = local; snd = !!S.snd; layout(); hud(); title(); raf = requestAnimationFrame(frame);
root.dataset.ready = 'true';
return () => { save(); cancelAnimationFrame(raf); timers.forEach((t) => clearTimeout(t)); offs.forEach((f) => f()); ro.disconnect(); G.listen(null); sound.stop(); delete w.__hawker; delete root.dataset.ready; };
}
