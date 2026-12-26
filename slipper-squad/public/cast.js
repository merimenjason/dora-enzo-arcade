// The cast: four heroes, the tissue army, the ice-cream cart tank and the crab.
const CAST=(()=>{
const {Buf,rnd,x2}=typeof PX!=='undefined'?PX:require('./pix.js');
const INK='#1d1220';
const R={ // dark to light
 fair:['#8a4a36','#c07a56','#e6a67a','#f8cda2','#ffe4c4'],tan:['#6b3524','#9c5638','#c67d52','#e2a274','#f3c49a'],brown:['#4a2419','#74402a','#9a5b3b','#bd7d55','#d9a177'],
 olive:['#26331c','#3b4f29','#55703a','#74904e','#9ab56e'],khaki:['#4e4128','#75643d','#9c8857','#c0ad78','#ddcfa0'],
 teal:['#08393f','#0d5a5e','#14827f','#2fae9f','#7fd9c2'],pink:['#7a1f4a','#b0326a','#dd5a8c','#f58db0','#ffc3d6'],
 orange:['#8a3208','#c4510d','#f07a18','#ffa338','#ffd07a'],yellow:['#8f5a08','#c98a10','#f2b81e','#ffd84a','#fff0a0'],
 navy:['#141a38','#212c58','#33447f','#4d63a6','#7a90cc'],steel:['#2b3040','#4a5268','#747f98','#a5b0c4','#dfe6f0'],gun:['#14161f','#262a38','#3d4356','#5d667e','#8d98b2'],
 white:['#8b90a8','#b9bfd2','#dde2ee','#f4f7fc','#ffffff'],red:['#5e0f14','#94181a','#cc2a20','#ee4c30','#ff8a5c'],purple:['#2c1450','#47227c','#6838a8','#8f5cd0','#bd92ee'],
 black:['#0f0b14','#1d1622','#2d2433','#443a4c','#62586c'],hair:['#120c12','#241820','#392630','#54394a','#70506a'],green:['#0f3d1e','#1c5f2c','#2f8a3c','#59b34c','#9bdc74'],
 crab:['#4a0812','#7c0f17','#b81f1a','#e2401f','#ff7a34','#ffbe6a'],mint:['#2d6e6a','#55a89c','#8fd6c4','#c4f0e0','#f0fff8'],lilac:['#5a4a8c','#8672bc','#b3a0e0','#d8ccf6','#f6f0ff'],cream:['#9a7a4c','#cba974','#eed6a6','#fbeccb','#fffaf0']};
const cache={},memo=(k,f)=>cache[k]||(cache[k]=f());
const HERO={
 boon:{skin:R.fair,top:R.olive,legs:R.khaki,slip:'#2f6fe0',strap:'#ffffff'},
 ros:{skin:R.tan,top:R.pink,legs:R.purple,slip:'#ffce2e',strap:'#d8315b'},
 priya:{skin:R.brown,top:R.orange,legs:R.navy,slip:'#19b08c',strap:'#0b5a4a'},
 jun:{skin:R.fair,top:R.yellow,legs:R.black,slip:'#e8372a',strap:'#ffd84a'}};
// pose: run 0-5 or null, aim in radians (negative is up), jump, legs:false for riders
const hero=(id,o={})=>memo(id+JSON.stringify(o),()=>{
 const h=HERO[id],b=new Buf(84,72),run=o.run,aim=o.aim||0,by=60,ph=run==null?0:run/6*Math.PI*2,bob=run==null?(o.f?1:0):Math.abs(Math.sin(ph))*2;
 const hx=33,hy=by-15.5-(run==null?0:1)+bob*.6,lean=run==null?1.5:4,sx=hx+lean,sy=hy-11+(run==null?0:.5);
 const leg=(a,bend,dark)=>{const kx=hx+Math.sin(a)*7.2,ky=hy+Math.cos(a)*7.2,c=a-bend,fx=kx+Math.sin(c)*7,fy=Math.min(by-2,ky+Math.cos(c)*7),k=dark?-.18:0;
  b.cap(kx,ky,fx,fy,2.6,2,id==='boon'||id==='jun'?h.skin:h.legs,k);b.cap(hx,hy,kx,ky,4.1,3.3,h.legs,k);
  b.ball(fx+2.2,fy+.8,3.6,2,h.skin,k);b.rect(fx-2,fy+2,9,2,h.slip);b.rect(fx-2,fy+3,9,1,INK);b.rect(fx+2,fy,2,2,h.strap)};
 // things on the back
 if(id==='jun'){b.slab(hx-17,sy-7,14,17,R.red);b.rect(hx-15,sy-2,10,2,'#ffd84a').rect(hx-15,sy+2,10,1,'#ffd84a');b.rect(hx-17,sy-8,14,1,'#ffbe9a')}
 if(id==='ros'){b.cap(hx-8,sy+1,hx-8,sy+11,4.2,4.2,R.green);b.rect(hx-10,sy-5,4,3,'#c9a227');b.rect(hx-12,sy+5,8,2,'#e8f5d8')}
 if(id==='boon'){b.ball(hx-6,sy+4,5.5,7,R.olive,-.1);b.cap(hx-9,sy-4,hx-3,sy-5,2.4,2.4,R.khaki)}
 const ax=Math.cos(aim),ay=Math.sin(aim),gx=sx+5.5,gy=sy+5.5,G=(t,n)=>[gx+ax*t-ay*n,gy+ay*t+ax*n];
 const P=(t0,t1,n,r0,r1,q,k)=>{const u=G(t0,n),v=G(t1,n);b.cap(u[0],u[1],v[0],v[1],r0,r1,q,k)};
 // back arm
 {const u=G(9,1.5);b.cap(sx+2,sy+1.5,u[0],u[1],2.4,1.9,h.skin,-.15)}
 if(o.legs!==false){
  if(o.jump){leg(-.5,.9,1);leg(1.1,1.5)}
  else if(run==null){leg(-.42,.28,1);leg(.5,.32)}
  else{const f=p=>[Math.sin(p)*.95+.12,.28+1.25*Math.max(0,Math.cos(p))];leg(...f(ph+Math.PI),1);leg(...f(ph))}}
 // body
 b.cap(hx,hy-1.5,sx,sy+1,id==='boon'?6.2:5,5.4,h.top);
 if(id==='boon'){b.ball(hx+2.5,hy-3.5,5.4,5,h.top);b.rect(hx-5,hy,11,2,'#3a2a1a').rect(hx+2,hy,2,2,'#f2c84a');b.cap(sx-6,sy-1.5,sx+2,sy-.5,1.5,1.5,R.white);b.cap(sx-4,sy,sx-4,sy+6,1.7,1.5,R.white);b.rect(sx-5,sy+5,3,1,'#2f6fe0')}
 if(id==='ros'){b.poly([[hx-2,sy+3],[hx+7,sy+2],[hx+6,hy+4],[hx-3,hy+4]],'#f6f0e2');b.rect(hx+1,hy-2,4,3,'#d9cdb4');for(const[u,v]of[[-3,-6],[-4,-1],[-2,-9]])b.p(hx+u,hy+v,'#ffe37a')}
 if(id==='priya'){b.line(hx-3,hy-1,sx-3,sy-2,'#f4ffd0').line(hx-2,hy-1,sx-2,sy-2,'#f4ffd0').line(hx+4,hy-1,sx+4,sy,'#f4ffd0');b.rect(hx-5,hy-5,11,2,'#f4ffd0');b.rect(hx-5,hy,11,2,'#1b1f33')}
 if(id==='jun'){b.line(hx-3,hy-1,sx-3,sy-2,'#a3231c').line(hx-2,hy-1,sx-2,sy-2,'#cc2a20');b.rect(hx-4,hy,10,1,'#1d1220')}
 // head
 const ex=sx+2,ey=sy-9.5;
 if(id==='priya'){b.cap(ex-6,ey+2,ex-9,ey+10-(run!=null?3:0),2.1,1.6,R.hair);b.p(ex-9,ey+11-(run!=null?3:0),'#ffce2e')}
 b.cap(sx,sy-2,ex,ey+2,2.4,2.6,h.skin,-.2);
 b.ball(ex,ey,6.3,6.2,h.skin,.06);
 const face=()=>{const x=Math.round(ex),y=Math.round(ey);b.rect(x+1,y-1,2,3,'#fff').rect(x+4,y-1,2,3,'#fff');b.rect(x+2,y-1,1,3,INK).rect(x+5,y-1,1,3,INK);
  b.rect(x,y-3,3,1,R.hair[0]).rect(x+4,y-3,2,1,R.hair[0]);b.p(x+6,y+1,h.skin[1]);b.p(x+6,y+2,h.skin[1]);
  if(o.shout){b.rect(x+2,y+3,3,2,'#6e1420');b.rect(x+2,y+3,3,1,'#fff')}else b.rect(x+2,y+4,3,1,h.skin[0])};
 if(id==='boon'){b.ball(ex-1,ey-3.4,6.2,3.6,R.hair);face();b.ball(ex-.4,ey-5,6.2,3.6,R.olive,.05);b.cap(ex-6.5,ey-2.8,ex+8,ey-3.6,1.3,1.2,R.olive,-.1);b.rect(ex-5,ey-4.6,11,1,R.olive[0]);b.rect(ex-6,ey+1,2,3,h.skin[1]);for(let i=0;i<5;i++)b.p(ex+i,ey+5,i&1?h.skin[1]:h.skin[2])}
 if(id==='ros'){b.ball(ex-1.6,ey-.4,7.2,7.4,R.teal);b.ball(ex+1.8,ey+.8,4.9,5.1,h.skin,.06);b.cap(ex-3,ey+6,ex+3,ey+6.6,3,2.4,R.teal);face();b.p(ex-4,ey-4,'#c9f5e4');b.p(ex-3,ey-5,'#c9f5e4');b.rect(ex+1,ey-4,5,1,R.teal[1])}
 if(id==='priya'){b.ball(ex-2.6,ey+.4,4.8,5.8,R.hair);b.ball(ex+1.4,ey+.8,5,5.2,h.skin,.06);face();b.ball(ex-.6,ey-3.6,6.9,4.6,R.white);b.rect(ex-7,ey-2,14,2,'#dde2ee').rect(ex-7,ey-1,14,1,'#8b90a8').rect(ex+4,ey-2,5,2,'#f4f7fc');b.slab(ex+1,ey-7,4,3,R.yellow)}
 if(id==='jun'){face();b.ball(ex-1.4,ey-2.4,7.4,6,R.yellow);b.rect(ex+1,ey-2,6,4,0);b.ball(ex+1.6,ey+1,5.2,4.8,h.skin,.06);face();b.rect(ex-3,ey-8,3,6,'#e8372a');b.rect(ex-1,ey-4,9,2,'#2b3040').rect(ex,ey-4,4,1,'#8fd0ff');b.line(ex-3,ey+2,ex,ey+6,'#2d2433')}
 // guns
 if(id==='boon'){P(-5,1,1.5,1.8,2.4,R.khaki);P(0,11,0,2.6,2.4,R.gun);P(10,19,-.4,1.3,1.2,R.steel);P(19,21,-.4,2,2,R.gun);{const u=G(6,5.2);b.slab(u[0]-3,u[1]-3,7,7,R.red);b.rect(u[0]-2,u[1]-1,5,2,'#fff6df')}}
 if(id==='ros'){P(-3,9,0,2.2,2.4,R.steel);P(8,14,0,1.8,2,R.gun);P(14,19,0,2.2,5,R.gun,.12);{const u=G(20.5,0);b.ell(u[0],u[1],3,4.4,'#14161f');b.ell(u[0]+.5,u[1],1.8,2.8,'#ff8a24')}}
 if(id==='priya'){P(-5,2,1,2.2,2.6,R.navy);P(0,22,-2,1.3,1.2,R.steel,.1);P(0,22,2,1.3,1.2,R.steel);P(3,21,0,.9,.9,['#19c8e8','#7ff0ff','#eaffff']);for(const t of[6,12,18])P(t,t+.1,0,3,3,R.navy,.1)}
 if(id==='jun'){P(-7,12,0,3.4,3.6,R.navy);P(12,14,0,4.3,4.3,R.steel);P(-7,-5,0,4,4,R.steel);{const u=G(15,0);dur(b,u[0],u[1],4.4)}}
 // front arm
 {const u=G(2.5,2.2);b.cap(sx-1,sy+2,sx+1,sy+7,3,2.6,h.top,.05);b.cap(sx+1,sy+7,u[0],u[1],2.3,2,h.skin,.05);b.ball(u[0],u[1],2.4,2.3,h.skin,.1)}
 b.gun=G(id==='priya'?24:id==='jun'?18:22,0);b.fx=hx;b.fy=by;return b.outline(INK)});
function dur(b,x,y,r){b.ball(x,y,r,r*.95,['#3d4a12','#5f7418','#8aa024','#b8c93c','#e2ec7a']);for(let a=0;a<7;a++){const t=a*.9+.3;b.p(x+Math.cos(t)*(r+.6),y+Math.sin(t)*(r+.6),'#8aa024');if(r>4)b.p(x+Math.cos(t+.4)*r*.5,y+Math.sin(t+.4)*r*.5,a&1?'#3d4a12':'#eef59a')}}
const durian=r=>memo('d'+r,()=>{const b=new Buf(20,20);dur(b,10,10,r);return b.outline(INK)});
// tissue packet: the badge of the whole army
const PK=[R.mint,R.lilac,R.pink,R.yellow];
const packet=(b,x,y,w,h,q,plume=1)=>{
 if(plume){b.poly([[x+w*.25,y+1],[x+w*.18,y-h*.24],[x+w*.42,y-h*.12],[x+w*.55,y-h*.34],[x+w*.7,y-h*.1],[x+w*.88,y-h*.2],[x+w*.76,y+1]],'#ffffff');b.poly([[x+w*.5,y+1],[x+w*.58,y-h*.2],[x+w*.66,y+1]],'#c9d2e6')}
 b.slab(x,y,w,h,q);b.rect(x+1,y+h*.18,w-2,Math.max(1,h*.06),q[1]);
 b.rect(x+w*.16,y+h*.62,w*.6,h*.22,q[4]);b.rect(x+w*.22,y+h*.7,w*.4,Math.max(1,h*.05),q[1]);
 b.line(x+2,y+h*.55,x+w*.22,y+2,q[4])};
// faces left
const trooper=(k,o={})=>memo('t'+k+JSON.stringify(o),()=>{
 const b=new Buf(56,56),q=PK[k%4],by=48,run=o.run,ph=run==null?0:run/6*Math.PI*2,x=22,y=by-29-(run==null?0:Math.abs(Math.sin(ph))*1.5);
 const leg=(a,c,d)=>{const kx=x+8+Math.sin(a)*5,ky=y+20+Math.cos(a)*5,fx=kx+Math.sin(c)*5,fy=Math.min(by-2,ky+Math.cos(c)*5);b.cap(x+8,y+19,kx,ky,2,1.8,R.gun,d);b.cap(kx,ky,fx,fy,1.8,1.6,R.gun,d);b.cap(fx-3.5,fy+.6,fx+1.5,fy+.4,2,2.2,R.steel,d)};
 if(run==null){leg(.5,.3,-.1);leg(-.5,-.2,0)}else{leg(Math.sin(ph)*.9,Math.sin(ph)*.9+.8*Math.max(0,Math.cos(ph)),-.1);leg(-Math.sin(ph)*.9,-Math.sin(ph)*.9+.8*Math.max(0,-Math.cos(ph)),0)}
 b.cap(x+13,y+11,x+6,y+15,2,1.8,R.gun,-.1);
 packet(b,x,y,16,20,q);
 b.rect(x-1,y+5,13,5,'#1a1626').rect(x-1,y+5,13,1,'#4a5268');b.rect(x+1+(o.look||0),y+7,3,2,'#ff3b30').p(x+1+(o.look||0),y+7,'#ffd0b0');b.p(x+8,y+7,'#7a1f2a');
 if(o.shield){for(let a=0;a<9;a++){const t=Math.PI*.5+a/8*Math.PI,u=Math.PI*.5+(a+1)/8*Math.PI;if(a<8)b.poly([[x-7,y+11],[x-7+Math.cos(t)*7,y+11+Math.sin(t)*15],[x-7+Math.cos(u)*7,y+11+Math.sin(u)*15]],a%2?'#e8372a':'#fff6df')}b.rect(x-7,y+10,9,2,'#c9a227');b.cap(x+4,y+12,x+1,y+11,2,2,R.steel)}
 else{b.cap(x+2,y+13,x-9,y+12,2.6,2,R.gun);b.cap(x-9,y+12,x-13,y+12,2.8,2.8,R.red);b.rect(x-12,y+11,1,3,'#ffd84a');b.cap(x+10,y+11,x+2,y+14,2.1,1.9,R.steel)}
 b.fx=x+8;b.fy=by;return b.outline(INK)});
const brolly=(f,k=0)=>memo('b'+f+k,()=>{const b=new Buf(52,50),A=[R.red,R.white,R.teal,R.white],cx=26,cy=20;
 for(let i=0;i<46;i++)for(let j=0;j<16;j++){const u=(i+.5-23)/23,v=(15.5-j)/15.5;if(u*u+v*v<1){const s=Math.floor((Math.asin(Math.max(-1,Math.min(1,u/Math.sqrt(1-v*v*.98+.001))))/Math.PI+.5)*7+f*.5+8),q=k?(s%2?R.yellow:R.purple):(s%2?R.red:R.white),l=.5-u*.4+v*.35;b.p(cx-23+i,cy-15+j,b.tone(i,j,l,q))}}
 for(let i=0;i<6;i++)b.ell(cx-19+i*7.7,cy+1.5,3.9,2.4,0);
 b.rect(cx-1,cy-18,2,4,'#dfe6f0');b.rect(cx-1,cy-1,2,12,'#a5b0c4');b.ball(cx,cy+14,6.4,5.6,R.gun,.06);b.ball(cx-2,cy+14,3.2,3,['#7a0f14','#e8372a','#ff7a50','#ffe0c0'],.1);
 b.cap(cx+4,cy+18,cx+6,cy+23,1.2,1,R.steel);b.cap(cx-4,cy+18,cx-6,cy+23,1.2,1,R.steel);b.rect(cx-9,cy+22,5,2,'#ffd84a');return b.outline(INK)});
// hawker table walker, faces left
const table=(f=0)=>memo('w'+f,()=>{const b=new Buf(120,112),cx=62,ty=58+f;
 const foot=(x,y,d,k)=>{b.cap(cx+d*8,ty+8,x,y-20,3.4,3,R.steel,k);b.cap(x,y-20,x,y-5,3,2.6,R.steel,k);b.ball(x,y-20,4.6,4.6,R.gun,k+.1);b.rect(x-9,y-6,18,6,k<0?'#94181a':'#cc2a20');b.ell(x,y-6,9,2.8,k<0?'#cc2a20':'#ff8a5c');b.ell(x,y-6,6,1.6,k<0?'#94181a':'#ee4c30');b.rect(x-9,y-1,18,1,'#5e0f14')};
 foot(cx+34,102-f*2,1,-.2);foot(cx-20,101,-1,-.2);foot(cx+20,106,1,0);foot(cx-36,106-f*2,-1,0);
 b.cap(cx,ty+4,cx,ty+15,10,7,R.gun);b.ball(cx-6,ty+11,3,3,['#7a0f14','#ff5a3c','#ffe0c0']);
 b.rect(cx-44,ty-1,88,5,'#c4510d');b.ell(cx,ty+4,44,6.5,'#8a3208');b.rect(cx-44,ty-1,88,4,'#c4510d');b.ell(cx,ty-1,44,7.5,'#f6d9a8');b.ell(cx,ty-1,41,6,'#ffedc9');
 const r=rnd(7);for(let i=0;i<60;i++){const a=r()*7,d=Math.sqrt(r());b.p(cx+Math.cos(a)*d*39,ty-1+Math.sin(a)*d*5,['#d9a86a','#f0b87a','#c98a50'][i%3])}
 // turret: a giant packet, a drinks-can gun and a plate of leftovers
 packet(b,cx-15,ty-34,34,31,R.lilac);b.rect(cx-17,ty-25,28,8,'#1a1626').rect(cx-17,ty-25,28,1,'#5d667e');b.rect(cx-14,ty-23,6,4,'#ff3b30').rect(cx-13,ty-23,2,2,'#ffe0c0').rect(cx-3,ty-23,6,4,'#ff3b30').rect(cx-2,ty-23,2,2,'#ffe0c0');
 b.cap(cx-12,ty-10,cx-34,ty-12,4.6,4.2,R.steel);b.cap(cx-34,ty-12,cx-39,ty-12.4,5.6,5.6,R.red);b.ell(cx-41,ty-12.4,3,4,'#1a1626');b.rect(cx-28,ty-16,2,9,'#2b3040').rect(cx-20,ty-15,2,9,'#2b3040');
 b.ell(cx+30,ty-4,9,3,'#dfe6f0');b.ell(cx+30,ty-5,6,2,'#ff7a34');b.slab(cx+17,ty-13,6,10,R.green);
 b.fx=cx;b.fy=106;return b.outline(INK)});
// ice-cream cart on tracks, faces right
const cart=(f=0,rider='boon')=>memo('c'+f+rider,()=>{const b=new Buf(120,120),by=108,x=20;
 b.rect(x+20,by-88,3,60,'#dfe6f0').rect(x+22,by-88,1,60,'#747f98');
 const h=hero(rider,{legs:false,aim:-.12,f,shout:1});b.blit(h,x+10,by-86+f);
 for(let i=0;i<66;i++)for(let j=0;j<20;j++){const u=(i+.5-33)/33,v=(19.5-j)/19.5;if(u*u+v*v<1){const s=Math.floor((Math.asin(Math.max(-1,Math.min(1,u/Math.sqrt(1-v*v*.98+.001))))/Math.PI+.5)*8);b.p(x-11+i,by-108+j,b.tone(i,j,.55-u*.35+v*.3,[R.red,R.yellow,R.teal,R.white][s%4]))}}
 for(let i=0;i<8;i++)b.ell(x-7+i*8.3,by-87.5,4.2,2.4,[ '#cc2a20','#f2b81e','#14827f','#dde2ee'][i%4]);
 b.slab(x-2,by-42,54,27,R.white);b.rect(x-2,by-44,54,3,'#747f98').rect(x-2,by-44,54,1,'#dfe6f0');
 for(let i=0;i<4;i++)b.rect(x+2+i*12,by-37,11,12,['#f58db0','#fbeccb','#8fd6c4','#b98a5c'][i]).rect(x+2+i*12,by-37,11,2,'#ffffff').rect(x+2+i*12,by-27,11,2,['#dd5a8c','#cba974','#55a89c','#7c5230'][i]);
 b.rect(x-2,by-23,54,3,'#e8372a');for(const u of[x+1,x+24,x+48])b.p(u,by-18,'#4a5268');
 b.cap(x+46,by-36,x+74,by-41,5,4.4,R.cream);for(let i=0;i<5;i++)b.line(x+50+i*5,by-41-i,x+53+i*5,by-33-i,'#9a7a4c');b.cap(x+74,by-41,x+77,by-41.6,6.2,6.2,R.pink);b.ell(x+79,by-41.8,2.6,4.4,'#3a1428');b.ball(x+48,by-35,6.6,6.6,R.gun);
 b.cap(x+54,by-24,x+60,by-24,4,3,R.yellow);b.ell(x+63,by-24,2,3,'#fffbe0');
 b.cap(x-2,by-9,x+56,by-9,9.5,9.5,R.gun);b.cap(x-2,by-9,x+56,by-9,7,7,R.black);for(let i=0;i<5;i++){b.ball(x+i*13.6,by-8,5.6,5.6,R.steel);b.ball(x+i*13.6,by-8,2,2,R.red)}
 for(let i=0;i<15;i++){b.rect(x-9+i*5+(f?2:0),by-19,2,2,'#8d98b2').rect(x-9+i*5+(f?0:2),by-1,2,2,'#5d667e')}
 b.gun=[x+82,by-42];b.fx=x+27;b.fy=by;return b.outline(INK)});
// the crab: faces left
const crab=(f=0)=>memo('crab'+f,()=>{const b=new Buf(250,176),C=R.crab,cx=142,cy=92+f;
 for(const[d,k]of[[1,0],[1,1],[1,2],[-1,0],[-1,1],[-1,2]]){const kx=cx+d*(50+k*17),ky=cy-14+k*13-(k===f?3:0),fx=cx+d*(56+k*20),fy=166-(2-k)*4;b.cap(cx+d*34,cy+14,kx,ky,7,5.6,C,-.12);b.cap(kx,ky,fx,fy,5.6,1.6,C,-.08);b.ball(kx,ky,6,6,R.steel,-.05)}
 // shell
 b.ball(cx,cy+8,62,34,C,-.08);b.ball(cx,cy,64,38,C);
 for(let i=-4;i<=4;i++){const u=i/4.6;b.poly([[cx+u*62-5,cy-Math.sqrt(1-u*u)*36+2],[cx+u*66,cy-Math.sqrt(1-u*u)*36-9],[cx+u*62+5,cy-Math.sqrt(1-u*u)*36+2]],i<1?'#ff7a34':'#e2401f')}
 for(const[u,v,r]of[[-26,-20,5],[10,-26,6],[36,-12,4],[-42,-4,4],[22,-8,3],[-8,-14,3]])b.ball(cx+u,cy+v,r,r*.7,C,.18);
 b.line(cx-58,cy+8,cx+58,cy+8,'#4a0812').line(cx-58,cy+9,cx+58,cy+9,'#ff7a34');for(let i=-5;i<=5;i++)b.ball(cx+i*10.6,cy+4,1.8,1.8,R.steel,.1);
 // face
 b.rect(cx-38,cy+13,60,21,'#1a0c14');b.rect(cx-38,cy+13,60,2,'#747f98').rect(cx-38,cy+32,60,2,'#4a5268');for(let i=0;i<6;i++)b.rect(cx-35+i*10,cy+15,3,17,'#a5b0c4').rect(cx-33+i*10,cy+15,1,17,'#4a5268');
 b.ball(cx-8,cy+25,10,9,R.steel);b.ell(cx-9,cy+26,7,6,'#2a0a0c');b.ell(cx-10,cy+27,5,4,'#ff5a1e');b.ell(cx-11,cy+27,3,2.4,'#ffc23a');
 for(const[u,h]of[[-22,24],[8,27]]){b.cap(cx+u,cy-26,cx+u-3,cy-26-h,4.4,3.6,R.steel);b.ball(cx+u-3,cy-30-h,10,9,R.gun);b.ball(cx+u-5,cy-30-h,6.4,6.2,['#9a7a00','#f2c81e','#fff28a','#ffffff'],.05);b.rect(cx+u-8,cy-33-h,3,7,'#1a0c14');b.poly([[cx+u-13,cy-40-h],[cx+u+6,cy-37-h],[cx+u+5,cy-34-h],[cx+u-13,cy-36-h]],'#7c0f17')}
 // claws
 const claw=(x,y,s,o,k)=>{b.ball(x,y,20*s,16*s,C,k);b.ball(x+6*s,y+5*s,12*s,9*s,C,k-.05);
  // pincers: a big curved finger over a small one, with teeth between
  const J=(P,w)=>{for(let i=0;i<P.length-1;i++){const n=P.length-1,r=t=>w*(1-t*.82)*s;b.cap(x+P[i][0]*s,y+P[i][1]*o*s,x+P[i+1][0]*s,y+P[i+1][1]*o*s,r(i/n),r((i+1)/n),C,k+.03)}};
  b.poly([[x-14*s,y-4*o*s],[x-36*s,y-6*o*s],[x-34*s,y+2*o*s],[x-14*s,y+6*o*s]],'#2a0a0c');
  for(let i=0;i<4;i++){b.poly([[x-(17+i*5)*s,y-7*o*s],[x-(19.5+i*5)*s,y-1*o*s],[x-(22+i*5)*s,y-7*o*s]],'#ffe9c8');if(i<3)b.poly([[x-(17+i*5)*s,y+7*o*s],[x-(19.5+i*5)*s,y+2*o*s],[x-(22+i*5)*s,y+6*o*s]],'#ffd9a0')}
  J([[-10,8],[-20,10],[-29,7],[-36,0]],7);J([[-8,-8],[-19,-14],[-31,-13],[-40,-4]],10);
  b.ball(x+8*s,y-6*s,3,3,R.steel);b.ball(x+2*s,y+8*s,3,3,R.steel)};
 b.cap(cx+44,cy-6,cx+78,cy-30,8,7,C,-.08);b.ball(cx+78,cy-32,9,9,R.steel,-.05);b.cap(cx+78,cy-32,cx+58,cy-58,7,7,C);claw(cx+52,cy-68,.86,.9,-.04);
 b.cap(cx-46,cy+4,cx-82,cy-12,9,8,C);b.ball(cx-82,cy-12,10,10,R.steel);b.cap(cx-82,cy-12,cx-92,cy+12,8,8,C);claw(cx-98,cy+26-f*2,1.08,1,.02);
 // sauce
 for(const[u,h]of[[-50,14],[-20,9],[26,17],[48,8]]){b.cap(cx+u,cy+10,cx+u,cy+12+h,2.6,1.8,['#a01a08','#e2401f','#ff7a34']);b.ball(cx+u,cy+13+h,2.8,3,['#a01a08','#e2401f','#ff9a54'])}
 b.fx=cx;b.fy=166;return b.outline(INK)});
// explosion, t from 0 to 1
const boom=(r,t,seed=3)=>memo('x'+r+'|'+t.toFixed(2)+seed,()=>{const S=r*2+20,b=new Buf(S,S),q=rnd(seed*977+13),c=S/2,E=[['#fff0a0','#fffbe0','#ffffff'],['#f06a1e','#ffb52e','#ffe46a','#fffbe0'],['#8c2410','#d8481a','#ff8a24','#ffc84a'],['#2a1a22','#4c2a2c','#8c3c22','#d8641e'],['#241c28','#3a303c','#574a56','#7a6c76']],n=18;
 for(let i=0;i<n;i++){const a=q()*6.28,d=q(),sp=(.25+.75*t**.5)*r*.72*d,k=Math.min(4,Math.floor(t*4.6+d*1.1)),z=r*(.5-.28*d)*(t<.2?.6+t*2:1.15-t*.5);if(z>1)b.ball(c+Math.cos(a)*sp,c+Math.sin(a)*sp*.9-t*r*.3,z,z,E[k])}
 if(t<.75)for(let i=0;i<10;i++){const a=q()*6.28,d=r*(.5+t*.7)*(.6+q()*.5);b.rect(c+Math.cos(a)*d,c+Math.sin(a)*d-t*r*.3,2,2,i&1?'#ffe46a':'#ff8a24')}
 return b.outline(t<.2?'#ffb52e':'#3a1210')});
const flash=(s,k=0)=>memo('f'+s+k,()=>{const b=new Buf(s*3,s*2),y=s;b.poly([[0,y-2],[s*.9,y-s*.55],[s*.8,y-2],[s*2.2,y-s*.1],[s*.8,y+2],[s*.9,y+s*.55],[0,y+2]],'#ffb52e');b.poly([[0,y-1],[s*.6,y-s*.25],[s*1.5,y],[s*.6,y+s*.25],[0,y+1]],'#fffbe0');return b});
const flame=(L,f)=>memo('fl'+L+f,()=>{const b=new Buf(L+16,44),q=rnd(f*71+5);for(let i=0;i<16;i++){const t=i/16,x=4+t*L,r=2+t*10,y=22-Math.sin(t*3+f)*2-t*3+(q()-.5)*t*9;b.ball(x,y,r,r*.85,t<.35?['#ffe46a','#fffbe0','#ffffff']:t<.7?['#f06a1e','#ffb52e','#ffe46a','#fffbe0']:['#b5341a','#f06a1e','#ffb52e','#ffe46a'])}return b.outline('#d8481a')});
// title letters
const L={S:'01111110,11111111,11100011,11110000,01111110,00001111,11000111,11111111,01111110',L:'11100000,11100000,11100000,11100000,11100000,11100000,11100111,11111111,11111111',I:'1111,1111,0110,0110,0110,0110,0110,1111,1111',P:'11111110,11111111,11100111,11100111,11111111,11111110,11100000,11100000,11100000',E:'11111111,11111111,11100000,11111100,11111100,11100000,11100000,11111111,11111111',R:'11111110,11111111,11100111,11100111,11111110,11111100,11101110,11100111,11100111',Q:'01111110,11111111,11100111,11100111,11100111,11101111,11100110,11111111,01111011',U:'11100111,11100111,11100111,11100111,11100111,11100111,11100111,11111111,01111110',A:'00111100,01111110,11100111,11100111,11111111,11111111,11100111,11100111,11100111',D:'11111100,11111110,11100111,11100111,11100111,11100111,11101111,11111110,11111100'};
const logo=(s,ramp,z=2)=>memo('lg'+s+z+ramp[0],()=>{let W=1;const gs=[...s].map(c=>L[c].split(','));for(const g of gs)W+=g[0].length+1;let b=new Buf(W+2,12),x=1;for(const g of gs){g.forEach((r,j)=>[...r].forEach((v,i)=>{if(v==='1')b.p(x+i,1+j,'#ffffff')}));x+=g[0].length+1}
 for(let i=0;i<z;i++)b=x2(b);const h=b.h,o=new Buf(b.w+h/3+14|0,h+14);const at=(i,j)=>b.g(i,j);
 const put=(dx,dy,fn)=>{for(let j=0;j<h;j++)for(let i=0;i<b.w;i++)if(at(i,j)){const c=fn(i,j);if(c)o.p(i+4+dx+Math.floor((h-j)/4),j+3+dy,c)}};
 for(let k=6;k>0;k--)put(0,k,()=>k>4?'#1d1220':ramp[0]);
 put(0,0,(i,j)=>{const lit=!at(i,j-1)||!at(i-1,j),dk=!at(i,j+1)||!at(i+1,j);return lit?'#ffffff':dk?ramp[1]:o.tone(i,j,1.02-j/h*.95,ramp.slice(1))});
 return o.outline('#1d1220').outline('#1d1220')});
return{R,INK,hero,trooper,brolly,table,cart,crab,boom,flash,flame,durian,packet,logo,PK};
})();
if(typeof module!=='undefined')module.exports=CAST;
