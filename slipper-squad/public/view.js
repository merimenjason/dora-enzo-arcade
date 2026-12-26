// Turns frames into pictures: smooths movement, guesses ahead for your own hero, and draws effects and the display.
const VIEW=(()=>{
const {Buf,mix,col}=typeof PX!=='undefined'?PX:require('./pix.js'),C=typeof CAST!=='undefined'?CAST:require('./cast.js'),Z=typeof SCENES!=='undefined'?SCENES:require('./scenes.js'),SM=typeof SIM!=='undefined'?SIM:require('./sim.js'),LV=typeof LEVEL!=='undefined'?LEVEL:require('./level.js');
const{R,INK}=C,W=400,H=185,MS=1000/SM.TPS,SLIP={0:'#2f6fe0',1:'#ffce2e',2:'#19b08c',3:'#e8372a'},lerp=(a,b,t)=>a+(b-a)*t,clamp=(v,a,b)=>v<a?a:v>b?b:v;
const BTN={fire:[370,151,19],jump:[331,166,14],slip:[376,113,13],menu:[108,14,9]};
const memo={},sprite=(k,f)=>memo[k]||(memo[k]=f());
const slipper=(k,f)=>sprite('s'+k+f,()=>{const b=new Buf(18,18),a=f*Math.PI/4,c=Math.cos(a)*5,s=Math.sin(a)*5;b.cap(9-c,9-s,9+c,9+s,2.6,3.2,[mix(col(SLIP[k]),col('#000000'),.45),SLIP[k],mix(col(SLIP[k]),col('#ffffff'),.45)]);b.p(9+c*.4,9+s*.4,'#ffffff').p(9+c*.2-s*.3,9+s*.2+c*.3,'#ffffff').p(9+c*.2+s*.3,9+s*.2-c*.3,'#ffffff');return b.outline(INK)});
const can=f=>sprite('can'+f,()=>{const b=new Buf(16,16),a=f*Math.PI/4;b.cap(8-Math.cos(a)*3,8-Math.sin(a)*3,8+Math.cos(a)*3,8+Math.sin(a)*3,3.4,3.4,R.red);b.p(8,8,'#ffffff').p(7,8,'#ffffff');return b.outline(INK)});
const packet=i=>sprite('pk'+i,()=>{const b=new Buf(24,28);C.packet(b,3,9,18,16,C.PK[i%4]);return b.outline(INK)});
const bundle=k=>sprite('bn'+k,()=>{const b=new Buf(44,40),h=Z.sub(C.hero(SM.HEROES[k]),22,16,26,20);b.blit(h,9,2);b.ball(20,28,14,9.5,R.white).ball(27,30,10,7.5,R.white).ball(12,31,9,6.5,R.white);b.line(8,28,30,24,'#b9bfd2').line(10,33,34,30,'#b9bfd2');b.poly([[30,24],[40,14],[36,26]],'#ffffff');return b.outline(INK)});
const make=(sound=()=>{})=>{
 const out=new Buf(W,H),q=[];let here=true,you=-1,off=null,jit=0,delay=120,cam=0,shake=0,lastEv=0,fx=[],mine=[],me=null,pre=null,hist=new Map(),n=0,cd=0,acc=0,clock=0,cur=null,evSeen=new Set(),flash=0;
 const reset=(h,k)=>{here=h;you=k;q.length=0;off=null;me=null;fx=[];mine=[];hist.clear();n=0;evSeen.clear();cam=0;cur=null;acc=0;delay=120};
 const frame=(a,now)=>{const v=SM.decode(a);if(!v)return;
  const last=q[q.length-1];if(last){let d=v.t-last.v.t;if(d<-15000)d+=30000;if(d<=0){if(d<-200||(v.state===0&&last.v.state>1)||v.t<6){q.length=0;off=null;me=null;hist.clear();evSeen.clear();fx=[];mine=[];cam=0}else return}v.T=q.length?q[q.length-1].v.T+d:v.t}else v.T=v.t;
  const lag=now-v.T*MS;if(off===null)off=lag;const e=lag-off;if(e<0||e>500)off=lag;else{off+=e*.01;jit+=(e-jit)*.08}
  delay+=((here?MS*1.02:clamp(75+jit*2.6,85,260))-delay)*.05;if(here&&q.length<3)delay=MS;
  q.push({v,at:now});while(q.length>40)q.shift();
  if(!here&&you>=0)settle(v.p[you],v);
  for(const x of v.ev)if(!evSeen.has(x[0])){evSeen.add(x[0]);if(evSeen.size>300)evSeen=new Set([...evSeen].slice(-120));act(x)}};
 // compare where the room says I was with where I thought I was then, and ease the difference in
 const settle=(p,v)=>{if(!me){me=SM.hero(you);Object.assign(me,{x:p.x,y:p.y,vx:p.vx,face:p.face});pre={x:me.x,y:me.y}}
  me.down=p.down;me.hp=p.hp;me.wall=v.wall;me.inv=p.inv;me.slip=p.slip;const h=hist.get((p.ack+p.age)%30000);if(!h||p.age>190){if(Math.hypot(p.x-me.x,p.y-me.y)>50||p.down){me.x=p.x;me.y=p.y;me.vy=0}return}
  const dx=p.x-h.x,dy=p.y-h.y,far=Math.abs(dx)>64||Math.abs(dy)>64,k=far?1:.28,a=dx*k,b=Math.abs(dy)<3&&me.g?0:dy*k;if(Math.abs(dx)<.6&&!b)return;me.x+=a;me.y+=b;pre.x+=a;pre.y+=b;for(const o of hist.values()){o.x+=a;o.y+=b}};
 const act=([,k,x,y,a])=>{const f=(kind,o)=>fx.push({kind,x,y,a,t:0,...o});
  if(k===0){f('spark');sound('hit',x)}if(k===1){f('boom',{r:a===2?28:38});shake=Math.max(shake,8);sound('boom')}if(k===2){f('boom',{r:a?24:18});shake=Math.max(shake,a?3:2);sound('boom')}
  if(k===3){f('word',{s:'UNCHOPED!',c:'#8df0b4'});for(let i=0;i<9;i++)fx.push({kind:'bit',x,y,vx:Math.cos(i*.7)*2.4,vy:-2-(i%3),t:0});sound('chope')}
  if(k===4&&(here||((a>>1)*0+Math.abs(x-(me?me.x:-999))>60||you!==2))){f('rail');sound('rail')}
  if(k===5){f('spark');sound('tink')}if(k===6){f('word',{s:'OW!',c:'#ff9a7a',y:y-14});if(a===you){shake=6;flash=5}sound('ow')}
  if(k===7){f('word',{s:SM.HEROES[a]+' IS CHOPED!',c:'#ffffff',y:y-26});sound('down')}if(k===8){f('word',{s:'BACK IN!',c:'#ffe46a',y:y-14});sound('up')}
  if(k===9){fx.push({kind:'go',t:0});sound('go')}if(k===10){f('stomp');shake=9;sound('boom')}if(k===11)f('brolly');if(k===12&&a!==you)f('dust')};
 // guests only: my own hero runs here first
 const own=(inp,vis)=>{n=(n+1)%30000;if(!me)return n;pre={x:me.x,y:me.y};const was=me.vy;SM.move(me,{b:inp[1],j:inp[2]},me.wall||560);if(me.vy<-6&&was>-6)sound('jump');hist.set(n,{x:me.x,y:me.y});hist.delete((n-90+30000)%30000);
  me.fire=!me.down&&inp[1]&SM.F;if(cd>0)cd--;if(me.fire&&cd<=0){const[gx,gy,ax,ay]=SM.gunAt(me);if(you===0){cd=4;mine.push({x:gx,y:gy,vx:ax*8.5,vy:ay*8.5+(Math.random()-.5)*.5,l:30});sound('kopi')}else if(you===2){cd=24;fx.push({kind:'rail',x:gx,y:gy,a:me.aim*2+(me.face>0?1:0),t:0});sound('rail')}else{cd=you===1?3:17;sound(you===1?'flame':'lob')}}
  for(const s of mine){s.x+=s.vx;s.y+=s.vy;s.l--;if(vis)for(const f of vis.foes){const z=SM.KIND[f.t],hit=f.t===3?(Math.abs(s.x-f.x)<44&&s.y>f.y-84&&s.y<f.y-42):Math.abs(s.x-f.x)<z.w+4&&s.y>f.y-z.h&&s.y<f.y+3;if(hit){s.l=0;fx.push({kind:'spark',x:s.x,y:s.y,t:0});break}}}mine=mine.filter(s=>s.l>0);return n};
 // the moment to show, between two frames
 const sample=now=>{if(!q.length)return null;const T=(now-off-delay)/MS;let b=q.length-1;while(b>0&&q[b-1].v.T>=T)b--;const B=q[b].v,A=q[Math.max(0,b-1)].v,u=A===B?1:clamp((T-A.T)/(B.T-A.T),0,1.25),pick=u>=.5?B:A,near=(o,p)=>Math.abs(o.x-p.x)<70&&Math.abs(o.y-p.y)<70;
  const v={...pick,wall:q[q.length-1].v.wall,clear:q[q.length-1].v.clear,state:pick.state};v.p=B.p.map((p,k)=>{const o=A.p[k],s=near(o,p);return{...(u>=.5?p:o),x:s?lerp(o.x,p.x,u):p.x,y:s?lerp(o.y,p.y,u):p.y}});
  const by=l=>new Map(l.map(o=>[o.id,o]));const fa=by(A.foes),sa=by(A.shots);v.foes=B.foes.map(f=>{const o=fa.get(f.id);return o?{...f,x:lerp(o.x,f.x,u),y:lerp(o.y,f.y,u)}:f});v.shots=B.shots.map(s=>{const o=sa.get(s.id);return o&&near(o,s)?{...s,x:lerp(o.x,s.x,u),y:lerp(o.y,s.y,u)}:{...s,x:s.x+s.vx*(u-1),y:s.y+s.vy*(u-1)}});
  if(!here&&you>=0&&me){const a=clamp(acc/MS,0,1);v.p[you]={...v.p[you],x:lerp(pre.x,me.x,a),y:lerp(pre.y,me.y,a),vx:me.vx,face:me.face,aim:me.aim,g:me.g,fire:me.fire,down:me.down,hp:me.hp,inv:me.inv,slip:me.slip}}
  return v};
 const kick=(ms,inp)=>{ // call every picture; returns the counts to send
  const sent=[];acc+=Math.min(120,ms);while(acc>=MS){acc-=MS;clock++;inp[0]=here?(n=(n+1)%30000):own(inp,cur);sent.push([inp[0],inp[1]|(!here&&me?32|(me.face>0?64:0):0),inp[2],inp[3]]);for(const f of fx){f.t++;if(f.kind==='bit'){f.x+=f.vx;f.y+=f.vy;f.vy+=.3}}fx=fx.filter(f=>f.t<({boom:13,spark:4,word:34,rail:6,go:90,bit:26,stomp:12,brolly:30,dust:8}[f.kind]||10));if(shake>0)shake--;if(flash>0)flash--}
  return sent};
 const hero=(b,p,x,y,t)=>{const id=SM.HEROES[p.k],f=p.face;
  if(p.down){b.blit(bundle(p.k),x-20,y-36,{flip:f<0});if((t>>3)%2||p.rev)Z.word(b,p.rev?'HOLD ON':'HELP!',x-14,y-50,'#ffe46a');if(p.rev){b.rect(x-15,y-40,30,5,INK).rect(x-14,y-39,28*p.rev/100,3,'#8df0b4')}return}
  if(p.inv&&t%4<2&&!p.down)return;
  const o={};if(!p.g)o.jump=1;else if(Math.abs(p.vx)>.7)o.run=((Math.floor(p.x*f/5.4)%6)+6)%6;else o.f=(t>>3)&1;const a=SM.ANG[p.aim];if(a)o.aim=a;if(p.fire)o.shout=1;
  const h=C.hero(id,o);Z.shadow(b,x,Math.min(SM.G,y)+(p.g?0:0),p.g?12:0.01);Z.put(b,h,x,y,{flip:f<0});const gx=x+(h.gun[0]-h.fx)*f,gy=y+h.gun[1]-h.fy,c=Math.cos(a||0)*f,s=Math.sin(a||0);
  if(p.fire){if(p.k===0&&t&1){b.ball(gx+c*5,gy+s*5,5,5,['#ffb52e','#ffe46a','#fffbe0']);b.ball(gx+c*11,gy+s*11,2.6,2.6,['#ffe46a','#fffbe0'])}
   if(p.k===1)for(let i=0;i<13;i++){const u=i/13,w=Math.sin(i*1.7+t*1.3)*2.4*u,d=3+u*62;b.ball(gx+c*d-s*w,gy+s*d+c*w-u*u*4,2+u*8.5,2+u*7.5,u<.35?['#ffe46a','#fffbe0','#ffffff']:u<.7?['#f06a1e','#ffb52e','#ffe46a','#fffbe0']:['#b5341a','#f06a1e','#ffb52e','#ffe46a'])}
   if(p.k===2&&t%6<3)b.ball(gx,gy,3,3,['#19c8e8','#9ff6ff','#ffffff']);if(p.k===0)Z.casing(b,x+4*f,y-24,t,p.k)}};
 const draw=(now,inp,o={})=>{const v=cur=sample(now);if(!v)return null;const t=clock,b=out;
  const hs=v.p.filter(p=>p.human&&!p.down),foc=you>=0?v.p[you]:hs.length?hs.reduce((a,c)=>a.x>c.x?a:c):v.p[0],want=clamp(foc.x+foc.face*34-W/2,0,Math.min(SM.LEN-W,v.wall-W+70));if(Math.abs(want-cam)>260||!cam)cam=want;else cam+=(want-cam)*.085;cam=clamp(cam,0,SM.LEN-W);
  const sx=shake?((t*7)%5-2)*Math.min(1,shake/5):0,sy=shake?((t*5)%5-2)*Math.min(1,shake/5):0,cx=Math.round(clamp(cam+sx,0,SM.LEN-W));LV.paint(b,cx);const X=x=>x-cx;
  SM.PACKS.forEach(([x,y],i)=>{if(v.packs>>i&1&&Math.abs(X(x)-200)<230){b.blit(packet(i),X(x)-12,y-25+(t%40<3?-1:0))}});
  if(v.wall<SM.LEN&&!v.clear){const x=X(v.wall);b.cap(x,SM.G,x,96,2,2,R.steel);for(let j=0;j<3;j++){const y=104+j*18;for(let i=0;i<9;i++)b.rect(x-2+i*7,y+((i+t/6|0)%2),7,6,i%2?'#ffffff':'#ee4c30')}Z.word(b,'CHOPED',x+8,86,'#ffffff','#cc2a20')}
  for(const f of v.foes){const x=X(f.x),y=f.y,h=f.hurt?{tint:'#ffffff',k:.65}:{};if(x<-60||x>W+60)continue;
   if(f.t===2){b.blit(C.brolly(t%7,f.id%2),x-26,y-26,h);continue}if(f.t===3){b.aell(x,SM.G+2,48,4,'#120a18',.4);Z.put(b,C.table(f.run&&(t>>2)&1),x,y+4,h);if(f.st===3&&f.y>=SM.G-1&&t%4<2)Z.word(b,'!',x,y-104,'#ff6a4a');continue}
   Z.shadow(b,x,SM.G,9);const s=C.trooper(f.id,{...(f.run?{run:(t>>1)%6}:{}),...(f.sh?{shield:1}:{}),...(f.st?{look:-1}:{})});Z.put(b,s,x,y,{flip:f.face>0,...h});if(f.st===1&&f.t<2)b.ball(x+f.face*17,y-16,3,3,['#ff8a24','#ffe46a','#fffbe0'])}
  const order=v.p.slice().sort((a,c)=>(a.k===you)-(c.k===you));for(const p of order)hero(b,p,X(p.x),p.y,t);
  for(const s of v.shots){if(!here&&s.o===you&&s.k===0)continue;const x=X(s.x),y=s.y;if(x<-20||x>W+20)continue;if(s.k===0)kopi(b,x,y,s.vx,s.vy);else if(s.k===1||s.k===5){if(s.k===5)b.arect(x-1,y-12,2,9,'#ffffff',.5);Z.shot(b,x,y,'ball')}else if(s.k===2)b.blit(C.durian(5),x-10,y-10);else if(s.k===3)b.blit(slipper(s.o<0?0:s.o,(t+s.id)%8),x-9,y-9);else b.blit(can(t%8),x-8,y-8)}
  for(const s of mine)kopi(b,X(s.x+s.vx*acc/MS),s.y+s.vy*acc/MS,s.vx,s.vy);
  for(const f of fx){const x=X(f.x);if(f.kind==='boom'){const s=C.boom(f.r,Math.min(.99,f.t/13),1+(f.x|0)%5);b.blit(s,x-s.w/2,f.y-s.h/2)}else if(f.kind==='spark')Z.spark(b,Math.round(x),Math.round(f.y),f.t);else if(f.kind==='word')Z.word(b,f.s,Math.round(clamp(x-f.s.length*3,2,W-f.s.length*6-2)),Math.round(f.y-f.t*.5),f.c);
   else if(f.kind==='rail'){const d=f.a&1?1:-1,a=SM.ANG[f.a>>1],c=Math.cos(a)*d,s=Math.sin(a),w=f.t<2?5:f.t<4?3:1;for(let i=0;i<250;i++){const px=Math.round(x+c*i),py=Math.round(f.y+s*i);if(px<0||px>=W)break;b.rect(px,py-w/2,1,w+1,'#19c8e8');b.rect(px,py,1,Math.max(1,w-3),'#eaffff')}}
   else if(f.kind==='bit')b.rect(x,f.y,f.t%4<2?4:2,f.t%4<2?2:4,'#ffffff');else if(f.kind==='brolly')b.blit(C.brolly(f.t%7),x-26+f.t*2,f.y-20-f.t*3);else if(f.kind==='stomp')for(const d of[-1,1])b.ball(x+d*(12+f.t*7),SM.G-4,9-f.t*.6,6-f.t*.4,['#8e7a6a','#c9b8a4','#efe2cc']);else if(f.kind==='dust')b.ball(x,SM.G-2,6-f.t*.6,3,['#c9b8a4','#efe2cc'])
   else if(f.kind==='go'&&f.t%16<11&&v.clear){Z.word(b,'GO',344,66,'#ffe46a');b.rect(360,67,14,6,INK).rect(361,68,12,4,'#ffe46a');b.poly([[373,62],[384,70],[373,78]],INK);b.poly([[374,65],[381,70],[374,75]],'#ffe46a')}}
  if(flash)b.arect(0,0,W,H,'#ee4c30',.12*flash/5);
  hud(b,v,inp,o,t);return v};
 const kopi=(b,x,y,vx,vy)=>{const m=Math.hypot(vx,vy)||1;b.cap(x,y,x-vx/m*9,y-vy/m*9,2.2,.8,['#5a2d14','#a8602a','#ffc878','#fff6df']);b.ball(x,y,2.4,2.2,['#a8602a','#ffd98a','#fffbe0'])};
 const hud=(b,v,inp,o,t)=>{
  if(you>=0){const p=v.p[you],id=SM.HEROES[you];b.rect(5,5,86,23,INK).rect(6,6,84,21,'#3a2440');Z.face(b,id,7,7,20,19);b.text(Z.NAME[id],30,8,Z.TAG[id]);for(let i=0;i<3;i++)Z.heart(b,30+i*9,18,i<p.hp);b.rect(63,9,7,7,'#fff6df').rect(70,10,2,4,'#fff6df').rect(64,10,5,2,'#8a4a1a');b.text('x',74,8,'#ffffff');b.text(String(v.lives),82,8,'#ffffff')}
  const dn=Math.round((SM.done(v.packs)+(v.state===2?1:0))/(SM.PACKS.length+1)*100),w=104,x=W/2-w/2;b.rect(x-1,5,w+2,20,INK).rect(x,6,w,18,'#3a2440');const s='UNCHOPED '+dn+'%';b.text(s,W/2-s.length*3,8,'#ffffff');b.rect(x+5,17,w-10,5,INK).rect(x+6,18,(w-12)*dn/100,3,'#59d38a').rect(x+6,18,(w-12)*dn/100,1,'#c4f0e0');
  v.p.filter(p=>p.k!==you).slice(0,you>=0?3:4).forEach((p,i)=>{const X=W-28-i*27;b.rect(X,5,23,29,INK);Z.face(b,SM.HEROES[p.k],X+1,6,21,17);if(p.down)b.arect(X+1,6,21,17,'#ffffff',.6);b.rect(X+1,23,21,10,'#3a2440');for(let k=0;k<3;k++)b.rect(X+3+k*6,26,5,4,k<p.hp?(p.human?'#8df0b4':'#ee4c30'):'#5a4a58')});
  const f=v.foes.find(f=>f.t===3);if(f){b.rect(137,29,126,12,INK).rect(139,31,122,8,'#4a0812').rect(139,31,122*f.hp/100,8,'#ee4c30').rect(139,31,122*f.hp/100,2,'#ff9a54');b.text('KING TABLE',171,32,'#ffffff')}
  {const[u,w2]=BTN.menu;b.aell(u,w2,9,9,'#120a18',.55);b.rect(u-4,w2-4,3,8,'#fff').rect(u+1,w2-4,3,8,'#fff')}
  if(!o.touch)return;const st=o.stick||{x:34,y:150,dx:0,dy:0};b.aell(st.x,st.y,23,23,'#ffffff',.25);b.aell(st.x,st.y,21,21,'#120a18',.3);b.aell(st.x+st.dx,st.y+st.dy,10,10,'#ffffff',.72);
  const on={fire:inp[1]&SM.F,jump:o.held&&o.held.jump,slip:o.held&&o.held.slip},cs={fire:'#ee4c30',jump:'#2fae9f',slip:'#f2b81e'},gone=you>=0&&v.p[you].slip;for(const k of['fire','jump','slip']){const[u,w2,r]=BTN[k];b.aell(u,w2,r+2,r+2,'#120a18',.35);b.aell(u,w2,r,r,k==='slip'&&gone?'#5a4a58':cs[k],on[k]?.9:.5)}
  b.rect(361,146,18,4,'#fff').rect(377,144,2,2,'#fff').rect(362,150,5,7,'#fff').rect(368,150,4,3,'#fff');b.poly([[331,158],[338,166],[324,166]],'#fff');b.rect(329,166,5,6,'#fff');if(!gone)b.blit(slipper(Math.max(0,you),7),367,104)};
 return{out,reset,frame,kick,draw,set you(k){you=k},get you(){return you},get me(){return me},get delay(){return delay},get cur(){return cur},get info(){return{delay,jit,off,q:q.length}}}};
return{make,BTN,W,H};
})();
if(typeof module!=='undefined')module.exports=VIEW;
