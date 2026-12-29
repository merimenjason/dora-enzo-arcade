// Matchbox in real time with real keys, by somebody who sees only Enzo's bubble, 450 ms late, and does nothing else: he must
// beat all five rivals. Then a masher. The unit test obeys the rules; this one also has the screen, the browser and a finger
// in it, and it is what showed that a call fair to a tick was still too late for a person. About five minutes.
// Needs the dev server (BASE_URL, http://localhost:3000 by default) and Playwright.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'), gpu = process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] : [];
const b = await chromium.launch({ args: ['--mute-audio', ...gpu] }), p = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage(), wait = (ms) => p.waitForTimeout(ms), lost = [];
if (process.env.WEBGL) await p.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined, configurable: true }));
await p.goto(`${process.env.BASE_URL ?? 'http://localhost:3000'}/matchbox`); await p.waitForSelector('main[data-ready="true"]', { timeout: 60000 });
const st=()=>p.evaluate(()=>{const g=window.__matchbox(),b=g.bout;const e=document.querySelector('.mb-call');const up=document.querySelector('.mb-up');return {scr:g.screen,ph:b?.phase,you:b?.you.sticks,foe:b?.foe.sticks,t:b?.t,me:b?.you.st,him:b?.foe.st,left:b?.foe.st==='down'?100/b.foe.up-b.foe.t:null,dx:b?b.foe.x-b.you.x:0,key:e?.querySelector('em')?.textContent??'',txt:e?.querySelector('span')?.childNodes[0]?.textContent??'',up:!!up};});
for(const stage of [1,2,3,4,5]){ await p.evaluate((stage)=>{const g=window.__matchbox();g.load({stage,seen:{},boxes:[{kind:'steady',name:'Kaya'}]});Object.assign(window.__matchbox().save.seen,{coil:-99,guard:-99,jab:-99,fake:-99,push:-99,dizzy:-99});g.start();},stage); const t0=Date.now(); let last='',at=0,done=true,res='',calls=0,pushLeft=[],arrow=null,hold=false,q;
 const rel=async()=>{if(arrow){await p.keyboard.up(arrow);arrow=null;}};
 while(Date.now()-t0<150000){ q=await st(); if(q.scr!=='bout'||q.ph==='over')break; const k=q.txt+q.key.slice(0,4); if(k!==last){last=k;at=Date.now();done=false;if(q.key){calls++;if(/then tap/.test(q.key)&&q.left!=null)pushLeft.push(Math.round(q.left/60*1000));}}
  if(q.up){await rel();if(hold){await p.keyboard.up('Space');hold=false;}await p.keyboard.press('Space',{delay:50});await wait(110);continue;}
  if(hold){ if(/let go/.test(q.key)&&Date.now()-at>=250){await p.keyboard.up('Space');hold=false;} else if(q.me!=='coil'&&Date.now()-at>1500){await p.keyboard.up('Space');hold=false;} }
  else if(!done&&q.key&&Date.now()-at>=450){ if(/^tap/.test(q.key)){done=true;await p.keyboard.press('Space',{delay:60});} else if(/^hold/.test(q.key)){done=true;hold=true;await p.keyboard.down('Space');} else if(/then tap/.test(q.key)){ if(Math.abs(q.dx)>1.38){const a=q.dx>0?'ArrowRight':'ArrowLeft';if(a!==arrow){await rel();arrow=a;await p.keyboard.down(a);}} else {await rel();done=true;await p.keyboard.press('Space',{delay:60});} } }
  if(arrow&&!/then tap/.test(q.key))await rel(); await wait(12); }
 await rel(); if(hold)await p.keyboard.up('Space'); if(!(q.you>q.foe))lost.push(stage); console.log('stage',stage,'only the bubble, 450 ms late:',q.you,'to',q.foe,'calls',calls,'time',((Date.now()-t0)/1000).toFixed(0)+'s','ms left when the shove call showed',pushLeft.join()); await wait(300); }
for(const stage of [1,2]){ for(let r=0;r<2;r++){await p.evaluate((stage)=>{const g=window.__matchbox();g.load({stage,seen:{},boxes:[{kind:'steady',name:'Kaya'}]});g.start();},stage); const t0=Date.now(); let q; while(Date.now()-t0<90000){await p.keyboard.press('Space',{delay:40});await wait(70);q=await st();if(q.scr!=='bout'||q.ph==='over')break;} console.log('stage',stage,'mashing',q.you,'to',q.foe); await wait(200);} }
await b.close(); assert.deepEqual(lost, [], 'rivals lost to while obeying every call');
