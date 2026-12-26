// The rules of stage 1. No drawing, no network: the same file runs on a phone (alone or hosting) and in the room server.
const SIM=(()=>{
const TPS=30,G=164,LEN=2240,HEROES=['boon','ros','priya','jun'];
const L=1,Rt=2,U=4,D=8,F=16; // what a thumb can hold down
// things to stand on: x, top, width
const PLAT=[[96,120,58],[214,142,46],[404,124,84],[404,78,96],[640,106,150],[850,118,64],[930,142,50],[1090,142,46],[1200,120,58],[1330,142,60],[1450,112,70],[1640,142,56],[1770,142,56],[1890,108,120]];
// tissue packets to shoot off: x, foot
const PACKS=[[237,142],[125,120],[452,78],[715,106],[882,118],[1113,142],[1229,120],[1485,112],[1668,142],[1950,108]];
// each gate holds the squad back until its robots are gone: trigger, wall, robots as [kind, x, delay]
const T=0,S=1,B=2,W=3;
const GATES=[
 {at:60,wall:560,foes:[[T,430,20],[T,500,50],[T,540,110],[T,520,190],[B,420,220],[S,540,280]]},
 {at:600,wall:1040,foes:[[B,820,10],[B,900,40],[T,860,70],[T,960,90],[S,980,150],[B,760,220],[T,1000,260],[T,1010,300]]},
 {at:1080,wall:1580,foes:[[S,1330,10],[T,1380,30],[T,1480,60],[B,1300,120],[S,1540,160],[T,1550,200],[B,1420,240],[B,1500,250],[T,1560,320],[S,1560,360]]},
 {at:1680,wall:LEN,foes:[[W,2090,30]]}];
const KIND=[{hp:3,w:8,h:29},{hp:5,w:9,h:29},{hp:3,w:12,h:34},{hp:230,w:44,h:92}];
const GUN={boon:{cd:4},ros:{cd:3},priya:{cd:24},jun:{cd:17}};
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
// Moves one hero by one tick. Also run on a guest's own phone, so their hero answers the thumb at once.
const move=(p,i,wall)=>{
 if(i.j!==p.j){p.j=i.j;p.jb=6}else if(p.jb>0)p.jb--;
 if(p.down){p.vx=0;p.jb=0}
 const b=p.down?0:i.b,dir=(b&Rt?1:0)-(b&L?1:0);
 p.vx+=clamp(dir*2.7-p.vx,-.7,.7);if(dir)p.face=dir;
 p.cy=p.g?4:Math.max(0,p.cy-1);
 if(p.jb>0&&p.cy>0){p.vy=-7;p.cy=0;p.jb=0;p.g=0}
 if(p.drop>0)p.drop--;
 if(b&D&&p.g&&p.y<G-1){p.drop=7;p.g=0}
 p.vy=Math.min(7,p.vy+.46);const y0=p.y;p.x=clamp(p.x+p.vx,14,wall-14);p.y+=p.vy;p.g=0;
 if(p.vy>=0){if(!p.drop)for(const[x,y,w]of PLAT)if(y0<=y+.01&&p.y>=y&&p.x>x-5&&p.x<x+w+5){p.y=y;p.vy=0;p.g=1;break}
  if(p.y>=G){p.y=G;p.vy=0;p.g=1}}
 p.aim=b&U?(dir?1:2):b&D&&!p.g?3:0;
 return p};
const ANG=[0,-Math.PI/4,-1.45,.7];
const gunAt=p=>{const a=ANG[p.aim];return[p.x+p.face*(3+Math.cos(a)*20),p.y-22+Math.sin(a)*20,p.face*Math.cos(a),Math.sin(a)]};
const none=()=>({b:0,j:0,s:0});
const hero=(k)=>({k,x:40+k*16,y:G,vx:0,vy:0,face:1,g:1,cy:0,jb:0,j:0,drop:0,aim:0,hp:3,down:0,rev:0,inv:40,cd:0,sj:0,slip:0,fire:0,human:0,packs:0,dealt:0,saves:0,ack:0,age:0});
const create=(seed=1)=>({t:0,seed:seed*7919%2147483646+1,state:0,over:0,lives:3,gate:-1,wall:GATES[0].wall,packs:PACKS.map(()=>8),p:HEROES.map((_,k)=>hero(k)),in:HEROES.map(none),foes:[],wait:[],shots:[],ev:[],id:1,eid:1,clear:0});
const rnd=w=>(w.seed=w.seed*16807%2147483647)/2147483647;
// kinds of event: 0 spark, 1 bang, 2 small bang, 3 unchoped, 4 rail beam, 5 blocked, 6 hero hit, 7 hero down, 8 hero up, 9 go, 10 stomp, 11 umbrella lost, 12 jump
const say=(w,k,x,y,a=0)=>{w.ev.push([w.eid=w.eid%30000+1,k,Math.round(x),Math.round(y),a,w.t])};
const alive=w=>w.p.filter(p=>!p.down);
const near=(w,x)=>{let q=null,d=1e9;for(const p of w.p)if(!p.down){const e=Math.abs(p.x-x);if(e<d){d=e;q=p}}return q};
const shoot=(w,k,x,y,vx,vy,o,life=70)=>{if(w.shots.length<44)w.shots.push({id:w.id=w.id%30000+1,k,x,y,vx,vy,o,life,hit:[]})};
const box=(f,x,y,r=0)=>{const k=KIND[f.t];
 if(f.t===W)return(Math.abs(x-f.x)<20+r&&y>f.y-84-r&&y<f.y-48+r)?2:(Math.abs(x-f.x)<44+r&&y>f.y-54-r&&y<f.y-42+r)?1:0;
 return Math.abs(x-f.x)<k.w+r&&y>f.y-k.h-r&&y<f.y+r?2:0};
const hurt=(w,f,n,o,dir,k)=>{ // k: 0 bullet, 1 fire or blast, 2 slipper
 if(f.hp<=0)return 0;
 if(f.sh&&k===0&&dir*f.face<0){say(w,5,f.x+f.face*12,f.y-16);return 1}
 if(f.sh&&k===2){f.sh=0;say(w,11,f.x,f.y-18)}
 const p=w.p[o];if(p&&!p.human)n*=.5;f.hp-=n;f.hurt=3;if(p)p.dealt+=n;
 if(f.hp<=0){say(w,f.t===W?1:2,f.x,f.y-(f.t===W?50:16),f.t===W?3:0);if(f.t===W){for(let i=0;i<5;i++)say(w,1,f.x-40+i*20,f.y-20-(i%2)*36,2);w.foes.forEach(q=>{if(q!==f&&q.hp>0){q.hp=0;say(w,2,q.x,q.y-16)}});w.wait=[]}}
 return 2};
const knock=(w,p,x)=>{if(p.inv>0||p.down)return;p.hp--;p.inv=48;p.vx=p.x<x?-3:3;p.vy=Math.min(p.vy,-2.5);say(w,6,p.x,p.y-20,p.k);if(p.hp<=0){p.down=1;p.rev=0;say(w,7,p.x,p.y-10,p.k)}};
const blast=(w,x,y,r,n,o)=>{say(w,2,x,y,1);for(const f of w.foes)if(box(f,x,y,r))hurt(w,f,n,o,0,1);PACKS.forEach(([a,b],i)=>{if(w.packs[i]>0&&Math.hypot(a-x,b-9-y)<r+9)chope(w,i,n,o)})};
const chope=(w,i,n,o)=>{const p=w.p[o];w.packs[i]-=n;if(w.packs[i]<=0){w.packs[i]=0;if(p)p.packs++;say(w,3,PACKS[i][0],PACKS[i][1]-14,i);for(const q of w.p)if(!q.down&&q.hp<3&&Math.abs(q.x-PACKS[i][0])<220){q.hp++;break}}};
const packAt=(w,x,y,r)=>PACKS.findIndex(([a,b],i)=>w.packs[i]>0&&Math.abs(a-x)<9+r&&y>b-20-r&&y<b+r);
const seen=(w,x)=>w.p.some(p=>p.human&&Math.abs(p.x-x)<230)||!w.p.some(p=>p.human);
const step=w=>{
 w.t++;w.ev=w.ev.filter(e=>w.t-e[5]<16);
 if(w.state===0&&w.t>1)w.state=1;
 if(w.state>1)return w;
 // heroes
 w.p.forEach((p,k)=>{
  const i=p.human?w.in[k]:(w.in[k]=bot(w,p));p.age=Math.min(200,p.age+1);const j=p.vy;move(p,i,w.wall);if(p.vy<-6&&j>-6)say(w,12,p.x,p.y,k);
  if(p.inv>0)p.inv--;if(p.cd>0)p.cd--;p.fire=0;
  if(p.down){p.down++;p.sj=i.s;
   const h=w.p.find(q=>q!==p&&!q.down&&Math.abs(q.x-p.x)<22&&Math.abs(q.y-p.y)<34);
   if(h){if((p.rev+=1)>=34){p.down=0;p.hp=2;p.inv=70;h.saves++;say(w,8,p.x,p.y-20,k)}}else if(p.rev>0&&w.t%2)p.rev--;
   if(p.down>TPS*9&&(!p.human||w.lives>0)){if(p.human)w.lives--;p.down=0;p.hp=p.human?3:2;p.inv=80;const q=near(w,p.x);if(q&&q!==p){p.x=q.x-20}p.y=G-60;say(w,8,p.x,p.y-20,k)}
   return}
  const name=HEROES[k],[gx,gy,ax,ay]=gunAt(p);
  if(i.b&F){p.fire=1;if(p.cd<=0){p.cd=GUN[name].cd;
   if(k===0)shoot(w,0,gx,gy,ax*8.5+0,ay*8.5+(rnd(w)-.5)*.5,k,30);
   if(k===3)shoot(w,2,gx,gy,ax*4.6+p.vx*.4,ay*4.6-2.6,k,90);
   if(k===1){for(const f of w.foes)for(const d of[14,34,54])if(box(f,gx+ax*d,gy+ay*d,9)){hurt(w,f,.75,k,Math.sign(ax),1);break}for(const d of[8,28,50]){const c=packAt(w,gx+ax*d,gy+ay*d,8);if(c>=0){chope(w,c,.75,k);break}}
    for(const s of w.shots)if(s.o<0&&s.k===1)for(const d of[14,34,54])if(Math.hypot(s.x-gx-ax*d,s.y-gy-ay*d)<11){s.life=0;break}}
   if(k===2){say(w,4,gx,gy,p.aim*2+(p.face>0?1:0));const done=new Set();for(let d=0;d<250;d+=8){const x=gx+ax*d,y=gy+ay*d;for(const f of w.foes)if(!done.has(f)&&box(f,x,y,4)){done.add(f);hurt(w,f,5.5,k,Math.sign(ax),0)}const c=packAt(w,x,y,3);if(c>=0&&!done.has(c)){done.add(c);chope(w,c,5.5,k)}}}}}
  if(i.s!==p.sj){p.sj=i.s;if(!p.slip){p.slip=1;shoot(w,3,p.x+p.face*8,p.y-20,p.face*7.2*(p.aim===2?.15:1),p.aim===1?-5:p.aim===2?-7:p.aim===3?5:0,k,120)}}
 });
 // gates
 const lead=Math.max(...w.p.filter(p=>p.human||!w.p.some(q=>q.human)).map(p=>p.x)),nx=GATES[w.gate+1];
 if(nx&&lead>nx.at&&(w.gate<0||w.clear)){w.gate++;w.clear=0;w.wall=nx.wall;w.wait=nx.foes.map(f=>[...f]);w.gt=w.t}
 for(let i=0;i<w.wait.length;i++){const f=w.wait[i];if(w.t-w.gt>f[2]&&w.foes.length<8){w.wait.splice(i--,1);const t=f[0],k=KIND[t];w.foes.push({id:w.id=w.id%30000+1,t,x:f[1]+(t===B?0:30),y:t===B?-20:t===W?-40:-10,vx:0,vy:0,face:-1,hp:k.hp,sh:t===S?1:0,st:0,tm:30+rnd(w)*40|0,hurt:0,run:0,land:0})}}
 // robots
 for(const f of w.foes){if(f.hurt>0)f.hurt--;if(f.hp<=0)continue;const q=near(w,f.x);if(!q){f.run=0;f.vx=0;if(f.t!==B&&f.y<G)f.y=Math.min(G,f.y+3);continue}
  const dx=q.x-f.x,dist=Math.abs(dx);f.tm--;
  if(f.t===T||f.t===S){f.y=Math.min(G,f.y+4.5);f.face=dx<0?-1:1;const want=f.sh?26:88+(f.id%4)*22;f.run=0;
   if(f.st===0){if(dist>want){f.x+=f.face*(f.sh?.95:1.15);f.run=1}else if(!f.sh&&dist<44){f.x-=f.face*.9;f.run=1}
    if(f.tm<=0){if(!f.sh&&dist<190){f.st=1;f.tm=14}else f.tm=24}}
   else if(f.tm<=0){f.st=0;f.tm=62+rnd(w)*52|0;const up=clamp((q.y-20-(f.y-16))/Math.max(40,dist),-.7,.4);shoot(w,1,f.x+f.face*14,f.y-16,f.face*2.7,up*2.7,-1,130)}
   if(dist<13&&Math.abs(q.y-f.y)<26)knock(w,q,f.x)}
  if(f.t===B){f.run=1;const ty=62+Math.sin((w.t+f.id*17)*.07)*12;f.y+=clamp(ty-f.y,-1.6,1.6);f.vx+=clamp(dx*.02,-.12,.12);f.vx=clamp(f.vx,-1.7,1.7);f.x+=f.vx;f.face=f.vx<0?-1:1;if(f.tm<=0&&dist<26){shoot(w,5,f.x,f.y,0,1,-1,90);f.tm=70+rnd(w)*30|0}}
  if(f.t===W)boss(w,f,q,dx,dist)}
 w.foes=w.foes.filter(f=>f.hp>0);
 // everything in the air
 for(const s of w.shots){s.life--;
  if(s.k===3){const p=w.p[s.o];if(s.life<104){const a=p.x-s.x,b=p.y-18-s.y,d=Math.hypot(a,b)||1;s.vx=a/d*8.5;s.vy=b/d*8.5;if(d<13){s.life=0;p.slip=0;continue}if(s.life===103)s.hit=[]}if(s.life<=1)p.slip=0}
  if(s.k===2||s.k===4)s.vy+=.26;if(s.k===5)s.vy=Math.min(4,s.vy+.18);
  const n=s.k===0?2:1;for(let q=0;q<n&&s.life>0;q++){s.x+=s.vx/n;s.y+=s.vy/n;
   if(s.o>=0){const c=packAt(w,s.x,s.y,3);
    if(s.k===2){if(s.y>=G-3||c>=0||w.foes.some(f=>box(f,s.x,s.y,4)))s.life=0,blast(w,s.x,Math.min(s.y,G-4),24,3.6,s.o);continue}
    if(c>=0&&!s.hit.includes('c'+c)){chope(w,c,s.k===3?4:1,s.o);say(w,0,s.x,s.y);s.hit.push('c'+c);if(s.k===0)s.life=0}
    for(const f of w.foes){if(s.hit.includes(f.id))continue;const h=box(f,s.x,s.y,s.k===3?7:3);if(!h)continue;s.hit.push(f.id);
     if(h===1)say(w,5,s.x,s.y);else{hurt(w,f,s.k===3?3.5:1,s.o,Math.sign(s.vx),s.k===3?2:0);say(w,0,s.x,s.y)}if(s.k===0){s.life=0;break}}}
   else for(const p of w.p)if(!p.down&&p.inv<=0&&Math.abs(p.x-s.x)<8&&s.y>p.y-36&&s.y<p.y+1){s.life=0;knock(w,p,s.x-s.vx*4);say(w,0,s.x,s.y);break}}
  if(s.y>G+1&&s.k!==3){s.life=0;say(w,s.k===4?2:0,s.x,G-3)}
  if(s.x<0||s.x>LEN)s.life=s.k===3?s.life:0}
 w.shots=w.shots.filter(s=>s.life>0);
 // is the way clear, is it over
 if(w.gate>=0&&!w.clear&&!w.wait.length&&!w.foes.length){w.clear=1;if(GATES[w.gate+1]){w.wall=GATES[w.gate+1].at+60;say(w,9,w.wall,60)}else w.over=1}
 if(w.over&&++w.over>70){w.state=2}
 const hs=w.p.filter(p=>p.human),all=hs.length?hs:w.p;
 if(!w.over&&w.lives<=0&&all.every(p=>p.down)&&(w.p.every(p=>p.down)||all.every(p=>p.down>TPS*12)))w.state=3;
 return w};
const boss=(w,f,q,dx,dist)=>{
 if(!f.land){f.y+=7;if(f.y>=G){f.y=G;f.land=1;f.tm=40;say(w,10,f.x,G);for(const p of w.p)if(p.g&&Math.abs(p.x-f.x)<60)knock(w,p,f.x)}return}
 f.run=0;const mad=f.hp<KIND[W].hp*.45;
 if(f.st===0){f.run=1;f.x=clamp(f.x+Math.sign(dx)*(dist>120?1.1:dist<70?-.7:.25)*(mad?1.35:1),1740,LEN-150);if(f.tm<=0){f.st=1+(f.nx=((f.nx||0)+1)%3);f.tm=f.st===3?26:20}}
 else if(f.st===1){if(f.tm===10||f.tm===2||(mad&&f.tm===6)){const m=f.x-42,a=Math.atan2(q.y-18-(f.y-60),q.x-m)+(rnd(w)-.5)*.16;shoot(w,1,m,f.y-60,Math.cos(a)*3.1,Math.sin(a)*3.1,-1,130)}if(f.tm<=-6){f.st=0;f.tm=mad?42:62}}
 else if(f.st===2){if(f.tm<=0&&f.tm%5===0)shoot(w,4,f.x,f.y-84,(dx/56)*(1+f.tm*.05)+(rnd(w)-.5),-6.4,-1,120);if(f.tm<=(mad?-20:-15)){f.st=0;f.tm=mad?46:66}}
 else{ // stomp: jump, then a shock along the ground
  if(f.tm===10)f.vy=-6;if(f.tm<=10){f.vy+=.55;f.y+=f.vy;f.x=clamp(f.x+Math.sign(dx)*2,1740,LEN-150);if(f.y>=G&&f.vy>0){f.y=G;f.st=0;f.tm=mad?40:58;say(w,10,f.x,G);for(const p of w.p)if(p.y>G-6&&Math.abs(p.x-f.x)<84)knock(w,p,f.x)}}}
 if(dist<30&&q.y>G-50&&f.st!==3)knock(w,q,f.x);
 if(w.t%(mad?230:300)===0&&w.foes.filter(o=>o.t!==W).length<2){const t=rnd(w)<.4?B:rnd(w)<.35?S:T;w.wait.push([t,clamp(f.x+(rnd(w)<.5?-120:90),1700,LEN-40),0])}
};
// Helpers: any hero without a person is played by this.
const bot=(w,p,lead)=>{
 const o=w.in[p.k],i={b:0,j:o.j,s:o.s},hs=w.p.filter(q=>q.human&&!q.down);
 const boss=hs.length?hs.reduce((a,b)=>a.x>b.x?a:b):null,down=w.p.filter(q=>q.down&&q!==p&&Math.abs(q.x-p.x)<260).sort((a,b)=>(b.human-a.human)||(Math.abs(a.x-p.x)-Math.abs(b.x-p.x)))[0];
 let f=null,d=1e9;for(const q of w.foes){const e=Math.abs(q.x-p.x)+(q.t===B?20:0);if(e<d){d=e;f=q}}
 const range=[190,60,210,120][p.k];
 let goal=lead?w.wall-30:boss?boss.x-24-((p.k+4-boss.k)%4)*26:Math.max(...w.p.map(q=>q.x))+30;
 if(lead){const c=PACKS.findIndex(([x],k)=>w.packs[k]>0&&x<w.wall-10&&Math.abs(x-p.x)<320);if(!f&&c>=0){goal=PACKS[c][0]-34;const y=PACKS[c][1]-10;if(Math.abs(p.x-goal)<14){i.b|=F;if(p.face<0)goal=p.x+20;if(p.y-22-y>14){if(w.t%26===0)i.j=(o.j+1)%60;}}}}
 if(f&&d<range+40)goal=f.x-Math.sign(f.x-p.x)*(range*.72);
 if(!lead&&boss)goal=clamp(goal,boss.x-170,boss.x+110);
 if(down&&(!f||d>50||down.human))goal=down.x;
 const g=goal-p.x;if(Math.abs(g)>10)i.b|=g>0?Rt:L;
 if(f&&d<range+10){const s=Math.sign(f.x-p.x)||1,h=(p.y-22)-(f.y-(f.t===W?66:16));if(s!==p.face)i.b=(i.b&~(L|Rt))|(s>0?Rt:L);
  if(h>34){i.b|=U;if(Math.abs(f.x-p.x)<26)i.b&=~(L|Rt);else if(!(i.b&(L|Rt)))i.b|=s>0?Rt:L}
  if((w.t+p.k*13)%70<44)i.b|=F;if(f.sh&&d<90&&!p.slip&&w.t%20===p.k*4)i.s=(o.s+1)%60}
 for(const s of w.shots)if(s.o<0&&Math.abs(s.x-p.x)<34&&(p.x-s.x)*s.vx>0&&s.y>p.y-30&&p.g&&(w.t+s.id+p.k)%(lead?2:4)===0){i.j=(o.j+1)%60;break}
 if(w.foes.some(q=>q.t===W&&q.st===3&&q.tm<4&&q.vy>2)&&p.g)i.j=(o.j+1)%60;
 return i};
// ---------- one frame as whole numbers, small enough to send 15 to 20 times a second ----------
const r8=v=>Math.round(clamp(v,-4000,4000)*8);
const encode=w=>{const a=[2,w.t%30000,w.state,w.wall,w.lives,w.packs.reduce((m,v,i)=>m|(v>0?1<<i:0),0),w.gate,w.clear,w.foes.length,w.shots.length,Math.min(14,w.ev.length)];
 for(const p of w.p)a.push((p.human?1:0)|(p.down?2:0)|(p.g?4:0)|(p.fire?8:0)|(p.slip?16:0)|(p.inv>0?32:0)|(p.face>0?64:0),r8(p.x),r8(p.y),r8(p.vx),p.aim,Math.max(0,p.hp),Math.round(p.rev/34*100),p.ack,p.age);
 for(const f of w.foes)a.push(f.id,f.t,r8(f.x),r8(f.y),(f.face>0?1:0)|(f.sh?2:0)|(f.hurt?4:0)|(f.run?8:0),f.st,Math.round(f.hp/KIND[f.t].hp*100));
 for(const s of w.shots)a.push(s.id,s.k,r8(s.x),r8(s.y),r8(s.vx),r8(s.vy),s.o);
 for(const e of w.ev.slice(-14))a.push(e[0],e[1],e[2],e[3],e[4]);
 if(w.state>1)for(const p of w.p)a.push(p.packs,Math.min(9999,Math.round(p.dealt)),p.saves);
 return a};
const decode=a=>{let i=0;const n=()=>a[i++];if(n()!==2)return null;const v={t:n(),state:n(),wall:n(),lives:n(),packs:n(),gate:n(),clear:n()},nf=n(),ns=n(),ne=n();
 if(nf>60||ns>60||ne>20)return null;
 v.p=HEROES.map((_,k)=>{const f=n();return{k,human:f&1,down:f&2,g:f&4,fire:f&8,slip:f&16,inv:f&32,face:f&64?1:-1,x:n()/8,y:n()/8,vx:n()/8,aim:n(),hp:n(),rev:n(),ack:n(),age:n()}});
 v.foes=[];for(let k=0;k<nf;k++){const o={id:n(),t:n(),x:n()/8,y:n()/8},f=n();o.face=f&1?1:-1;o.sh=f&2;o.hurt=f&4;o.run=f&8;o.st=n();o.hp=n();v.foes.push(o)}
 v.shots=[];for(let k=0;k<ns;k++)v.shots.push({id:n(),k:n(),x:n()/8,y:n()/8,vx:n()/8,vy:n()/8,o:n()});
 v.ev=[];for(let k=0;k<ne;k++)v.ev.push([n(),n(),n(),n(),n()]);
 if(v.state>1)v.stats=HEROES.map(()=>[n(),n(),n()]);
 return i>a.length?null:v};
const done=m=>{let c=0;for(let i=0;i<PACKS.length;i++)if(!(m>>i&1))c++;return c};
return{TPS,G,LEN,HEROES,PLAT,PACKS,GATES,KIND,ANG,L,R:Rt,U,D,F,create,step,move,gunAt,bot,encode,decode,done,none,hero};
})();
if(typeof module!=='undefined')module.exports=SIM;
