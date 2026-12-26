{
const $=i=>document.getElementById(i),{Buf}=PX,H=SIM.HEROES,B=VIEW.BTN;
const paint=(cv,b)=>{if(cv.width!==b.w){cv.width=b.w;cv.height=b.h}cv.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(b.d.buffer),b.w,b.h),0,0)};
const touch=matchMedia('(pointer: coarse)').matches||navigator.maxTouchPoints>0,calm=matchMedia('(prefers-reduced-motion: reduce)');
const view=VIEW.make(k=>SOUND.play(k));
let net=null,mode='',code='',info=null,playing=false,panel='',lobby=null,busy=false,warned=false;
const ONLY=['Rapid-fire kopi','Wok hei flame, close up','Rail gun, slow and strong','Lobs durians'];
const title=c=>c.split('-').map(w=>w[0].toUpperCase()+w.slice(1)).join(' ');
const link=c=>SQUAD.server?location.origin+'/'+c:SQUAD.page+'#'+c;
const show=k=>{$('home').hidden=k!=='home';$('crew').hidden=k!=='crew';$('play').hidden=k!=='play';playing=k==='play';if(!playing)hold.clear();window.scrollTo(0,0)};
const oops=s=>{$('oops').textContent=s||'';$('oops').hidden=!s};
const note=s=>{$('note').textContent=s||'';$('note').hidden=!s};
// ---------- the squad screen ----------
H.forEach((h,k)=>{const b=document.createElement('button'),c=document.createElement('canvas'),n=document.createElement('b'),s=document.createElement('span');b.id='h-'+h;const p=new Buf(66,50);p.rect(0,0,66,50,['#7fd0f0','#ff9c86','#8fd6c4','#bd92ee'][k]);p.aell(33,45,24,3.4,'#120a18',.35);p.blit(CAST.hero(h),-9,-14);paint(c,p);n.textContent=h[0].toUpperCase()+h.slice(1);b.append(c,n,s);b.onclick=()=>{SOUND.wake();if(net)net.seat(info&&info.you===k&&!info.on?-1:k)};$('who').append(b)});
const crew=()=>{const on=mode!=='solo';$('codebox').hidden=$('qrbox').hidden=!on;$('codelab').textContent=net&&net.here?'Your code word is':'Reporting to';$('code').textContent=on?title(code):'';
 H.forEach((h,k)=>{const b=$('h-'+h),mine=info&&info.you===k,taken=info&&info.seats[k]&&!mine;b.disabled=!!taken||!info;b.setAttribute('aria-pressed',mine?'true':'false');b.querySelector('span').textContent=mine?'That’s you':taken?'Taken':ONLY[k]});
 const go=$('start');go.disabled=!info||info.you<0;go.textContent='Move out';
 if(on&&info){const n=info.seats.filter(Boolean).length;note(info.on?'The game has started. Pick a free hero to jump in.':info.you<0?'':(n===1?'You’re the only one here so far.':n+' of you are ready.')+' Helpers play any empty spots, and friends can join later too.'+(net&&net.here?' Keep this screen open, because your device runs the game for everyone.':''))}else note('')};
const qr=()=>{const q=qrcode(0,'M');q.addData(link(code));q.make();const n=q.getModuleCount(),b=new Buf(n+4,n+4);b.rect(0,0,n+4,n+4,'#fff');for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(q.isDark(y,x))b.p(x+2,y+2,'#1d1220');paint($('qr'),b)};
const hear={
 who(m){info=m;crew();view.you=m.you;if(m.on&&m.you>=0&&!playing)enter()},
 frame(a){view.frame(a,performance.now())},
 ping(){},gap(){hint('Reconnecting…',4000)},
 end(why){quit();oops({host:'The person hosting left, so that game has ended.',lost:'The connection dropped. Join again with the same code word.',idle:'That room closed because nobody was playing.',full:'That room is full.'}[why]||'That game has ended.')}};
const quit=()=>{if(net)net.leave();net=null;info=null;mode='';code='';closePanel();show('home');try{if(!SQUAD.server&&location.hash)history.replaceState(null,'',location.pathname+location.search);else if(SQUAD.server&&location.pathname!=='/')history.replaceState(null,'','/')}catch{}};
const solo=()=>{SOUND.wake();oops();mode='solo';net=NET.solo(hear);info=null;show('crew');crew()};
const room=async(c,host)=>{if(busy)return;busy=true;SOUND.wake();oops();$('host').disabled=$('join').disabled=true;const was=host?$('host'):$('join'),txt=was.textContent;was.textContent=host?'Finding a code word…':'…';
 try{
  if(SQUAD.server){if(host){const r=await fetch('/new',{method:'POST'});if(!r.ok)throw Error('new');c=ROOM.tidy((await r.json()).code)}mode='cloud';code=c;info=null;net=await NET.cloud(c,hear)}
  else{lobby=lobby||await Promise.race([self.claude?.use?claude.use('room'):null,new Promise(r=>setTimeout(()=>r(null),12000))]);if(!lobby)throw Error('off');for(let i=0;i<40&&!lobby.connected();i++)await new Promise(r=>setTimeout(r,150));if(!lobby.connected())throw Error('off');if(host)c=ROOM.word();mode='claude';code=c;info=null;net=await NET.claude(lobby,c,hear,host)}
  qr();show('crew');crew()}
 catch(e){if(net)net.leave();net=null;mode='';show('home');oops(e.message==='nobody'?'Nobody is hosting '+title(c)+' right now. Check the code word, or ask your friend to keep their screen open.':e.message==='off'?'Playing together isn’t available in this view. Playing alone still works.':'I couldn’t reach that room. Check your connection and try again.')}
 busy=false;was.textContent=txt;$('host').disabled=$('join').disabled=false};
const join=s=>{const c=ROOM.tidy(s);if(!c)return oops('That code word isn’t one of ours. It’s two words, like Kaya Tiger.');room(c,false)};
$('solo').onclick=solo;$('host').onclick=()=>room('',true);$('enter').onsubmit=e=>{e.preventDefault();join($('word').value)};
$('leave').onclick=quit;$('start').onclick=()=>{SOUND.wake();if(info&&info.on)enter();else net&&net.start()};
$('copy').onclick=()=>navigator.clipboard.writeText(link(code)).then(()=>{$('copy').textContent='Copied'},()=>{$('qrnote').textContent=link(code)}).then(()=>setTimeout(()=>{$('copy').textContent='Copy the link'},2500));
// ---------- the game screen ----------
let box={rot:false,s:1,cx:0,cy:0},hintTimer=0;
const fit=()=>{const w=$('play').clientWidth||innerWidth,h=$('play').clientHeight||innerHeight,rot=h>w,L=rot?h:w,S=rot?w:h,s=Math.min(L/400,S/185);box={rot,s,cx:w/2,cy:h/2};const st=$('stage').style;st.width=L+'px';st.height=S+'px';st.transform='translate(-50%,-50%)'+(rot?' rotate(90deg)':'');const g=$('game').style;g.width=400*s+'px';g.height=185*s+'px'};
addEventListener('resize',fit);
const spot=e=>{const dx=(e.clientX-box.cx)/box.s,dy=(e.clientY-box.cy)/box.s;return box.rot?[200+dy,92.5-dx]:[200+dx,92.5+dy]};
const hint=(s,ms)=>{clearTimeout(hintTimer);$('hint').textContent=s;$('hint').hidden=!s;if(s)hintTimer=setTimeout(()=>{$('hint').hidden=true},ms)};
const enter=()=>{closePanel();view.reset(net.here,info.you);show('play');fit();last=performance.now();ended=0;
 if(!warned){warned=true;hint(touch?'Shoot the tissue packets. Stand by a wrapped teammate to free them.':'Arrows to run, J shoot, K jump, L slipper',6000)}
 try{navigator.wakeLock?.request('screen').catch(()=>{})}catch{}};
const hold=new Map(),keys=new Set();let jumps=0,slips=0;
const press=k=>{if(k==='jump')jumps=(jumps+1)%64;if(k==='slip'){slips=(slips+1)%64;if(!view.cur||!view.cur.p[Math.max(0,view.you)].slip)SOUND.play('slip')}};
const button=(x,y)=>{let q='',d=34;for(const k of['fire','jump','slip']){const e=Math.hypot(x-B[k][0],y-B[k][1])-B[k][2];if(e<d){d=e;q=k}}return q};
const pl=$('play');
pl.addEventListener('pointerdown',e=>{if(panel||e.target.closest('#panel'))return;e.preventDefault();SOUND.wake();const[x,y]=spot(e);if(Math.hypot(x-B.menu[0],y-B.menu[1])<20)return pause();if(e.pointerType==='mouse')return;
 try{pl.setPointerCapture(e.pointerId)}catch{}
 if(x<200)hold.set(e.pointerId,{stick:1,x:Math.max(24,x),y:Math.min(161,Math.max(24,y)),dx:0,dy:0});else{const k=button(x,y);hold.set(e.pointerId,{k});if(k)press(k)}});
pl.addEventListener('pointermove',e=>{const h=hold.get(e.pointerId);if(!h)return;const[x,y]=spot(e);if(h.stick){const dx=x-h.x,dy=y-h.y,m=Math.hypot(dx,dy)||1,q=Math.min(1,20/m);h.dx=dx*q;h.dy=dy*q;if(m>30){h.x+=dx*(1-30/m);h.y+=dy*(1-30/m)}}else{const k=button(x,y);if(k!==h.k){h.k=k;if(k)press(k)}}});
for(const n of['pointerup','pointercancel','lostpointercapture'])pl.addEventListener(n,e=>hold.delete(e.pointerId));
for(const n of['touchstart','touchmove','contextmenu','gesturestart'])pl.addEventListener(n,e=>{if(!panel)e.preventDefault()},{passive:false});
const KEY={ArrowLeft:'l',KeyA:'l',ArrowRight:'r',KeyD:'r',ArrowUp:'u',KeyW:'u',ArrowDown:'d',KeyS:'d',KeyJ:'fire',KeyZ:'fire',KeyK:'jump',KeyX:'jump',Space:'jump',KeyL:'slip',KeyC:'slip'};
addEventListener('keydown',e=>{if(!playing)return;if(e.code==='Escape'||e.code==='KeyP'){panel==='pause'?closePanel():panel||pause();return}if(panel)return;const k=KEY[e.code];if(!k)return;e.preventDefault();if(!keys.has(k))press(k);keys.add(k);SOUND.wake()});
addEventListener('keyup',e=>{const k=KEY[e.code];if(k)keys.delete(k)});addEventListener('blur',()=>{keys.clear();hold.clear()});
const thumbs=()=>{let b=0,stick=null;const held={jump:keys.has('jump'),slip:keys.has('slip')};if(keys.has('l'))b|=SIM.L;if(keys.has('r'))b|=SIM.R;if(keys.has('u'))b|=SIM.U;if(keys.has('d'))b|=SIM.D;if(keys.has('fire'))b|=SIM.F;
 for(const h of hold.values()){if(h.stick){stick=h;const m=Math.hypot(h.dx,h.dy);if(m>6){const c=h.dx/m,s=h.dy/m;if(c>.38)b|=SIM.R;if(c<-.38)b|=SIM.L;if(s<-.5)b|=SIM.U;if(s>.62)b|=SIM.D}}else if(h.k==='fire')b|=SIM.F;else if(h.k)held[h.k]=true}
 if(panel)b=0;return{b,stick,held}};
// ---------- pause and the end ----------
const closePanel=()=>{panel='';if(net&&net.pause)net.pause(false);$('panel').hidden=true};
const open=(k,t,s,yes,no)=>{panel=k;hold.clear();keys.clear();$('panel').hidden=false;$('ptitle').textContent=t;$('ptext').textContent=s;$('ptext').hidden=!s;$('pyes').textContent=yes;$('pno').textContent=no;$('stats').textContent='';$('psound').textContent=SOUND.on?'Turn the sound off':'Turn the sound on';$('pyes').focus({preventScroll:true})};
const pause=()=>{if(net&&net.pause)net.pause(true);open('pause','Kopi break',mode==='solo'?'':'The others keep playing. Your code word is '+title(code)+'.','Carry on','Leave')};
$('psound').onclick=()=>{SOUND.wake();SOUND.toggle();$('psound').textContent=SOUND.on?'Turn the sound off':'Turn the sound on'};
$('pyes').onclick=()=>{SOUND.wake();if(panel==='pause')return closePanel();if(net){if(net.pause)net.pause(false);net.start()}};
$('pno').onclick=quit;
const finish=v=>{const won=v.state===2;SOUND.play(won?'win':'lose');open('end',won?'Void deck unchoped!':'The robots choped you',won?'King Table is scrap, and the uncles have their seats back.':'Your kopi ran out. Free wrapped teammates before the cups do.',won?'Play again':'Try again','Leave');
 v.stats.forEach(([p,d,s],k)=>{const e=document.createElement('div'),c=document.createElement('canvas'),n=document.createElement('b'),t=document.createElement('span'),q=new Buf(20,17);SCENES.face(q,H[k],0,0);paint(c,q);n.textContent=k===view.you?'You':H[k][0].toUpperCase()+H[k].slice(1);t.textContent=p+' unchoped, '+d+' damage'+(s?', '+s+(s===1?' rescue':' rescues'):'');e.append(c,n,t);$('stats').append(e)})};
let last=performance.now(),ended=0,tick=0,cover=0;const front=new Buf(400,185);
const loop=now=>{requestAnimationFrame(loop);const ms=now-last;last=now;
 if(!playing){if(!$('home').hidden&&!document.hidden&&!calm.matches&&now-cover>85){cover=now;tick++;paint($('cover'),SCENES.frame('title',front,tick))}return}
 if(!net||!info)return;const h=thumbs();if(mode==='solo'&&panel==='pause')return;const inp=[0,h.b,jumps,slips],sent=view.kick(ms,inp);if(sent.length&&info.you>=0)net.input(sent[sent.length-1]);
 const v=view.draw(now,inp,{touch,stick:h.stick,held:h.held});if(!v)return;paint($('game'),view.out);
 if(v.state>1&&!ended){ended=1;finish(v)}else if(v.state<2&&ended){ended=0;closePanel()}};
paint($('cover'),SCENES.frame('title',front,3));$('keys').hidden=touch&&!matchMedia('(any-pointer: fine)').matches;requestAnimationFrame(loop);
const from=()=>{const c=ROOM.tidy(SQUAD.server?location.pathname.slice(1):location.hash.slice(1));if(c&&!net&&!busy){$('word').value=title(c);join(c)}else if(!c&&SQUAD.server&&location.pathname!=='/')history.replaceState(null,'','/')};
from();addEventListener('hashchange',from);
addEventListener('pagehide',()=>{if(net&&!net.here)net.leave()});
self.squad={get view(){return view},get net(){return net},get info(){return info}};
}
