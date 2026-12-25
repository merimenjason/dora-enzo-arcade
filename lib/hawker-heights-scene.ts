// Hawker Heights: draws the hawker centre from the game state on a small canvas that the page scales up. It only reads
// the state. The sky, flats and floor are drawn once and kept until the time of day, the weather or the room changes.
import * as G from './hawker-heights-game';
import type { Slot, State } from './hawker-heights-game';
import { R, aim, ell, iso, line, plant, put, rnd, shadow, sorted, text, tw } from './hawker-heights-art';

/** the picture's width in its own pixels: a floor tile is 20 wide */
export const view = (s: State) => {const[n,m]=G.size(s);return(n+m)*10+8};
export const roomH = (s: State) => {const[n,m]=G.size(s);return(n+m)*5+62};
let bg: HTMLCanvasElement | null=null,bgKey='';
const SKY=[['#ffd9a8','#ffeccb','#f3c79a'],['#8fdcf0','#c3f0ee','#6fb863'],['#4a3a8c','#e0708a','#3d6a58']];
const GRASS=['#8cc46a','#6fb863','#4a8a5c'];
const origin = (s: State, W: number, H: number): [number, number] => [W/2+(G.size(s)[1]-G.size(s)[0])*5,Math.round(Math.max(54,(H-roomH(s))*.52+54))];
const back = (s: State, W: number, H: number, part: number) => {
 const[n,m]=G.size(s),d=(n+m)*5,[ox,oy]=origin(s,W,H),I=iso(ox,oy),rain=s.weather==='rain',k=SKY[part];
 R(0,0,W,H,rain?'#8ea3b5':k[0]);R(0,oy-34,W,40,rain?'#b4c2cc':k[1]);if(oy>80)for(let i=0;i<4;i++)R(0,oy-34-(i+1)*6,W,3-(i>>1),rain?'#b4c2cc':k[1]);
 const cl=(x: number,y: number)=>{ell(x,y,11,4,part===2?'#8a6ab0':'#fff');ell(x+8,y-3,7,4,part===2?'#8a6ab0':'#fff')};cl(W*.3,oy-46);cl(W*.66,oy-40);if(oy>90){cl(W*.18,oy-84);cl(W*.8,oy-74)}
 const r=rnd(9),lit=part===2;
 const up=Math.max(0,oy-54)*.6|0;
 const hdb=(x: number,w: number,y: number,c: string,d: string)=>{y-=up;R(x,y,w,oy+60-y,lit?'#6a5a9a':c);for(let j=y+4;j<oy+58;j+=7){R(x,j+4,w,1,lit?'#574a86':d);for(let i=x+2;i<x+w-3;i+=5)R(i,j,3,3,lit?(r()<.5?'#ffd66b':'#453a72'):d)}};
 if(up>12){hdb(22,30,oy+12,lit?'#6a5a9a':'#dfeef0','#9cc3cc');hdb(W-58,26,oy+18,'#e4eef0','#a9c8d2')}hdb(2,34,oy-30,'#f6efe0','#e08a5a');hdb(W-34,32,oy-24,'#f6efe0','#48a59a');hdb(40,22,oy-14,'#e9f2ea','#7fb7c9');hdb(W-60,20,oy-10,'#fbd9cc','#c96a7e');
 for(let i=0;i<=W/18;i++)ell(i*18,oy+34+(i%3)*3,12,9,lit?(i&1?'#2f6a5a':'#285c50'):i&1?'#4fa75a':'#3f9150');
 R(0,oy+44,W,H,GRASS[part]);for(let i=0;i<90;i++)R(r()*W,oy+46+r()*(H-oy-46),2,1,part===2?'#417a52':'#7fc873');
 // a sign and some green in front, where there is room
 const fy=oy+d+16;if(H-fy>24){const y=Math.min(H-10,fy+22);R(W/2-26,y-6,3,9,'#7a5032');R(W/2+23,y-6,3,9,'#7a5032');R(W/2-33,y-22,66,17,'#4a230f');R(W/2-32,y-21,64,15,'#d6401f');R(W/2-32,y-21,64,1,'#ff9d78');const t='HAWKER HEIGHTS';text(t,Math.round(W/2-tw(t)/2),y-16,'#fffaf0')}
 // paths to the two doors
 for(let i=0;i<12;i++){I.tile(6.4,m+.1+i,1.6,.8,'#e2d2ae');I.tile(n+.1+i,6.4,.8,1.6,'#e2d2ae')}
 for(const[x,y]of[[14,oy+d-2],[W-16,oy+d-6],[24,oy+d+38],[W-28,oy+d+34]])if(y<H-2){ell(x,y,9,3,part===2?'#3d6a4e':'#5da657');R(x-1,y-12,3,12,'#7a5032');ell(x,y-18,9,8,lit?'#2f7a56':'#3c9d5c');ell(x-3,y-21,4,3,lit?'#4a9a70':'#62bf78')}
 I.box(0,0,-6,n,m,6,['#fff3d8','#cda56a','#b1884f']);
 const T=[['#fff1d2','#f8ddb0'],['#fff4da','#f6dfb2'],['#ecd6c8','#dcbfae']][part];
 for(let x=0;x<n;x++)for(let y=0;y<m;y++)I.tile(x,y,1,1,(x+y)&1?T[0]:T[1]);
 // low back walls behind the stalls
 I.wr(0,n,0,26,'#2f8f7a');I.wl(0,m,0,26,'#3aa38c');I.wr(0,n,24,26,'#1f6a5a');I.wl(0,m,24,26,'#267a68');
 // the tray return stands at the end of the left-hand wall, or of the right-hand one once the second wing takes that spot
 if(s.fac.trays){const[x,y,w]=s.wide?[n-.7,.3,.6]:[.3,m-1.7,1.1];I.box(x,y,0,w,1.4,20,['#7fd0bd','#35a08a','#2a7f6e'],'#c9f2e7');for(let z=0;z<s.fac.trays;z++)I.wl(y+.2,y+1.2,4+z*5,7+z*5,'#fff0c9',x+w)}
 if(!s.wide||!s.fac.trays){const q=I.p(n-.8,.9);plant(q[0],q[1]+3)}{const q=I.p(1,1);plant(q[0],q[1]-1,'#2f5d7c')}
};
const seatBowl = (x: number, y: number, c: string) => {ell(x,y,3.6,2,'#fff');if(c)ell(x,y-1,2.6,1.3,c);R(x-2,y+1,4,1,'#dfe6ea')};
const heartPx = (x: number, y: number, c: string) => {R(x-3,y-2,2,3,c);R(x+1,y-2,2,3,c);R(x-2,y-1,4,3,c);R(x-1,y+2,2,1,c)};
export type Heart = { x: number; y: number; h: number; a: number };
/** one frame; `fr` counts animation frames, `fx` are the floating hearts and `sel` is the stall whose panel is open */
export const draw = (ctx: CanvasRenderingContext2D, s: State, W: number, H: number, fr: number, fx: Heart[], sel: Slot | null) => {
 const part=s.phase==='open'?Math.min(2,Math.floor(s.t/G.PART)):s.phase==='done'?2:0,[n,m]=G.size(s),f=fr&1;
 const key=[W,H,part,s.big,s.wide,s.fac.trays,s.weather].join();
 if(key!==bgKey){bg=document.createElement('canvas');bg.width=W;bg.height=H;aim(bg.getContext('2d')!);back(s,W,H,part);bgKey=key}
 aim(ctx);ctx.imageSmoothingEnabled=false;ctx.drawImage(bg!,0,0);
 const[ox,oy]=origin(s,W,H),I=iso(ox,oy),{p}=I,w=2.5;
 const links=G.links(s);
 for(const k of['L0','R0','L1','R1','L2','R2','L3','R3','L4','R4'] as Slot[]){if(!(k in s.slots))continue;
  const g=G.slotAt(k),q=s.slots[k],m=g.at,on=sel===k&&f;
  const wall=g.side==='R'?I.wr:I.wl,tx=g.side==='R'?I.tr:I.tl;
  if(!q){wall(m,m+w,0,34,'#8a7a66');wall(m+.2,m+w-.2,2,28,'#a8967a',.1);for(let z=5;z<28;z+=4)wall(m+.2,m+w-.2,z,z+1,'#8a7861',.1);wall(m,m+w,30,42,on?'#fff3a0':'#6f604f',1.1);wall(m+.1,m+w-.1,31.5,40.5,'#d9c9a8',1.1);const t='EMPTY',a=(w*10-tw(t))/20;tx(t,g.side==='R'?m+a:m+w-a,39,'#6f604f',1.1);continue}
  const d=G.STALLS[q.k],t=d.sign||d.name.toUpperCase(),busy=s.phase==='open'&&q.q.length>0;
  wall(m,m+w,0,34,d.d);wall(m+.12,m+w-.12,2,32,part===2?'#ffdf9a':'#ffe9bd');wall(m+.3,m+w-.3,21,22,'#a8703d');
  for(let i=0;i<3;i++){const z=p(g.side==='R'?m+.6+i*.55:0,g.side==='R'?0:m+.6+i*.55,22);R(z[0],z[1]-4,3,5,[d.c,'#2f8f7a','#f0a52a'][i])}
  {const z=p(g.x,g.y);put(d.who,z[0],z[1]+1,{f:(fr+k.charCodeAt(1))&1,apron:'#fff',arm:busy&&((fr>>1)&1)?'up':'',hat:q.trained>=9?'cap':'',hc:'#fff',hd:'#ddd'},g.side==='L')}
  if(g.side==='R')I.box(m+.05,1.1,0,w-.1,.8,12,['#f4f7f5',d.d,d.c],'#fff');else I.box(1.1,m+.05,0,.8,w-.1,12,['#f4f7f5',d.c,d.d],'#fff');
  // level pips on the counter
  for(let i=0;i<q.lv;i++){const z=g.side==='R'?p(m+.35+i*.45,1.9,7):p(1.9,m+w-.35-i*.45,7);R(z[0]-1,z[1],2,2,'#ffe169')}
  wall(m,m+w,30,42,on?'#fff3a0':d.c,1.1);wall(m+.05,m+w-.05,31.5,40.5,'#fffaf0',1.1);
  const a=(w*10-tw(t))/20;tx(t,g.side==='R'?m+a:m+w-a,39,'#4a230f',1.1);
  for(let i=0;i<5;i++)wall(m+i*w/5,m+(i+1)*w/5,26,30,i&1?'#fff':d.c,1.35);
  if(d.cat==='grill'&&s.phase==='open'){const z=p(g.side==='R'?m+1.9:1.5,g.side==='R'?1.5:m+.6,14);ell(z[0]+(f?1:0),z[1]-2,2.4,2.4,'#fff');ell(z[0]+(f?-1:1),z[1]-7,1.8,1.8,'#fff')}}
 // sparks between good neighbours, a grumble between bad ones
 for(const l of links){const a=G.slotAt(l.a),b=G.slotAt(l.b),pt=(g: ReturnType<typeof G.slotAt>)=>p(g.side==='R'?g.at+1.25:1.1,g.side==='R'?1.1:g.at+1.25,47),A=pt(a),B=pt(b),x=(A[0]+B[0])/2,y=(A[1]+B[1])/2-(a.side!==b.side?6:0);
  if(l.set){const c=f?'#fff3a0':'#ffd23f';heartPx(x,y+(f?0:1),'#4a230f');heartPx(x,y-1+(f?0:1),c)}else{R(x-3,y-1,6,2,'#4a230f');R(x-2,y-1,4,1,'#9a8f86')}}
 if(s.fac.lights)for(let i=0;i<Math.max(n,m)*3;i++){const c=['#ff6f59','#ffe169','#7ff3ff','#ff9ccb'][(i+(fr>>1))%4],z=45+Math.round(2*Math.sin(i*1.05));if(i%(4-s.fac.lights)===0){const a=p(i/3,0,z),b=p(0,i/3,z);if(i<n*3)R(a[0],a[1],2,2,c);if(i<m*3)R(b[0]-2,b[1],2,2,c)}}
 const items: [number, () => void][]=[];
 for(let i=0;i<s.fac.tables;i++){const[x,y]=G.TAB[i];items.push([x+y,()=>{const z=p(x,y);ell(z[0],z[1]+1,10,4,part===2?'#b99a88':'#d9bd8a');R(z[0]-1,z[1]-8,3,9,'#8a7a70');ell(z[0],z[1]-8,11,5.5,'#1f6a5a');ell(z[0],z[1]-10,11,5.5,'#35a08a');ell(z[0]-1,z[1]-11,8,3.6,'#4fb8a0');
   for(let j=0;j<4;j++){const v=s.seats[i*4+j];if(!v)continue;const u=[[-6,-13],[6,-13],[6,-8],[-6,-8]][j];if(v==='dirty'){seatBowl(z[0]+u[0],z[1]+u[1],'');R(z[0]+u[0]-1,z[1]+u[1]-2,2,1,'#c0885a')}else{const c=s.folk.find(o=>o.id===v);if(c&&c.st==='eat')seatBowl(z[0]+u[0],z[1]+u[1],G.STALLS[s.slots[c.slot]?.k??'satay'].c)}}
   if([0,1,2,3].some(j=>s.seats[i*4+j]==='dirty')){R(z[0]-4,z[1]-26-f,9,8,'#4a230f');R(z[0]-3,z[1]-25-f,7,6,'#fff');R(z[0]-2,z[1]-23-f,5,1,'#e2572b');R(z[0]-1,z[1]-21-f,3,1,'#e2572b')}}]);
  for(let j=0;j<4;j++){const[a,b]=G.seatXY(i*4+j);items.push([a+b-.02,()=>{const z=p(a,b);R(z[0]-1,z[1]-4,2,5,'#8a7a70');ell(z[0],z[1]-4,4,2,'#e2572b')}])}}
 const sh=part===2?'#c4a593':'#dcc292';
 for(const c of s.folk)items.push([c.x+c.y,()=>{const z=p(c.x,c.y),still=c.st==='q'||c.st==='eat',back=c.st==='q'?1:c.st==='eat'?0:c.b;const shirt=[undefined,['#5fa9d0','#3f86ac'],['#e8752a','#b9571a'],['#fff','#d5dde0']][c.hue];
   shadow(z[0],z[1],sh);put(c.skin,z[0],z[1]+1-(c.st==='eat'?2:0),{f:still?((fr+c.id)>>1)&1:(fr+c.id)&1,...(back?{back:1}:{}),...(shirt?{shirt}:{}),...(c.st==='eat'&&(fr+c.id)%6===0?{shut:1}:{})},c.f<0);
   if(c.st==='carry'){R(z[0]-6,z[1]-11,12,2,'#b5532f');seatBowl(z[0],z[1]-13,'#e8901c')}
   if(c.bag){R(z[0]+6,z[1]-9,5,6,'#ff8f8f');R(z[0]+7,z[1]-11,1,2,'#ff8f8f');R(z[0]+9,z[1]-11,1,2,'#ff8f8f')}
   if(c.st==='q'&&c.w>7){R(z[0]-1,z[1]-32-f,2,4,'#d6401f');R(z[0]-1,z[1]-27-f,2,1,'#d6401f')}}]);
 {const e=s.enzo;items.push([e.x+e.y+.01,()=>{const z=p(e.x,e.y),mv=e.p.length;shadow(z[0],z[1],sh);put('enzo',z[0],z[1]+1,{f:mv?f:(fr>>1)&1,apron:'#ffd36b',arm:e.job>=0?'side':''},(e.f??1)<0);if(e.job>=0){const d=(e.f??1)<0?-1:1;R(z[0]+(d>0?6:-16),z[1]-12,11,2,'#b5532f')}}])}
 for(let i=0;i<s.fac.fans;i++){const[x,y]=[[n-.5,m-.5],[4.3,m-.4],[n-.4,4.3]][i];items.push([x+y,()=>{const z=p(x,y);ell(z[0],z[1],5,2.2,'#4a5a66');R(z[0]-1,z[1]-17,2,17,'#8a9aa6');ell(z[0],z[1]-21,7,7,'#2f3f4a');ell(z[0],z[1]-21,6,6,'#cfeaf2');const a=fr%2;if(a){R(z[0]-5,z[1]-22,10,2,'#5fa9d0');R(z[0]-1,z[1]-26,2,10,'#5fa9d0')}else{line(z[0]-4,z[1]-25,z[0]+3,z[1]-18,'#5fa9d0');line(z[0]+3,z[1]-25,z[0]-4,z[1]-18,'#5fa9d0')}R(z[0]-1,z[1]-22,2,2,'#2f3f4a')}])}
 sorted(items);
 if(s.weather==='rain'){const r=rnd(fr+3);for(let i=0;i<60;i++){const x=Math.round(r()*W),y=Math.round(r()*H);R(x,y,1,4,'#d5e6f2')}}
 for(const h of fx){const z=p(h.x,h.y,30);const y=Math.round(z[1]-h.a*14);for(let i=0;i<h.h;i++)heartPx(Math.round(z[0]+(i-(h.h-1)/2)*8),y,'#ff5a7a')}};
/** where a spot on the floor is in the picture */
export const at = (s: State, W: number, H: number, x: number, y: number, z = 0) => {const[ox,oy]=origin(s,W,H);return iso(ox,oy).p(x,y,z)};
// what is under a tap: a table to clear, or a stall
export const hit = (s: State, W: number, H: number, X: number, Y: number): { table: number } | { slot: Slot } | { enzo: true } | null => {
 for(let i=0;i<s.fac.tables;i++){if(![0,1,2,3].some(j=>s.seats[i*4+j]==='dirty'))continue;const z=at(s,W,H,...G.TAB[i],10);if(Math.abs(z[0]-X)<18&&Math.abs(z[1]-Y)<18)return{table:i}}
 {const z=at(s,W,H,s.enzo.x,s.enzo.y,12);if(Math.abs(z[0]-X)<10&&Math.abs(z[1]-Y)<14)return{enzo:true}}
 let b: Slot | null=null,bd=1e9;for(const k of G.chain(s)){const g=G.slotAt(k),z=at(s,W,H,g.side==='R'?g.at+1.25:.6,g.side==='R'?.6:g.at+1.25,20),dx=Math.abs(z[0]-X),dy=Math.abs(z[1]-Y);if(dx<14&&dy<28&&dx<bd){bd=dx;b=k}}
 return b?{slot:b}:null};
