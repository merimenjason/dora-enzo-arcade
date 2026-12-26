// The four game screens, 400 by 185, the shape of a phone held sideways. bg() is drawn once, draw(b,t) every tick.
const SCENES=(()=>{
const {Buf,rnd,mix,col}=typeof PX!=='undefined'?PX:require('./pix.js');
const C=typeof CAST!=='undefined'?CAST:require('./cast.js'),{R,INK}=C;
const W=400,H=185;
const put=(b,s,x,y,o)=>b.blit(s,x-(o&&o.flip?s.w-s.fx:s.fx),y-s.fy,o);
const sub=(s,x,y,w,h)=>{const o=new Buf(w,h);for(let j=0;j<h;j++)for(let i=0;i<w;i++)o.d[j*w+i]=s.g(x+i,y+j);return o};
const shadow=(b,x,y,r)=>b.aell(x,y,r,2.6,'#120a18',.42);
const cloud=(b,x,y,s,q)=>{for(const[u,v,r]of[[0,0,9],[11,-4,11],[24,-1,9],[35,2,6],[-9,3,6]])b.ball(x+u*s,y+v*s,r*s,r*s*.72,q,.1);b.rect(x-14*s,y+4*s,54*s,3*s,q[1])};
const tree=(b,x,y,r,q,seed=1)=>{const n=rnd(seed*131+7);b.cap(x,y,x-1,y-r*1.1,r*.13,r*.09,['#2e1c18','#4a2e22','#6b4530','#8a6040']);b.cap(x-1,y-r*.8,x-r*.6,y-r*1.4,r*.07,r*.05,['#4a2e22','#6b4530']);b.cap(x-1,y-r*.8,x+r*.6,y-r*1.4,r*.07,r*.05,['#2e1c18','#4a2e22']);for(let i=0;i<16;i++){const a=n()*6.3,d=n();b.ball(x+Math.cos(a)*r*d,y-r*1.55+Math.sin(a)*r*.42*d,r*(.36+n()*.2),r*(.24+n()*.12),q)}};
const palm=(b,x,y,h,k=0)=>{const q=['#0e3b2a','#1a6038','#2f8f46','#7cc95a'];for(let i=0;i<h;i++)b.rect(x+Math.sin(i/h*1.6)*h*.18,y-i,3-(i>h*.7),1,i%5<1?'#5a3a28':'#9a6d46');const X=x+Math.sin(1.6)*h*.18+1,Y=y-h;for(const a of[-2.9,-2.35,-1.7,-1.1,-.5,.1,3.3]){let px=X,py=Y,an=a+k*.05;for(let i=0;i<9;i++){const nx=px+Math.cos(an)*3.3,ny=py+Math.sin(an)*3.3;b.cap(px,py,nx,ny,3-i*.22,2.8-i*.22,q,i%2?-.05:.14);if(i%2)b.line(px,py,px+(Math.cos(a)>0?-2:2),py+5,q[1]);px=nx;py=ny;an+=Math.cos(a)>0?.2:-.2}}b.ball(X-2,Y+2,2.2,2.2,R.green);b.ball(X+2,Y+3,2.2,2.2,R.orange)};
// far-off flats
const flats=(b,x,y,w,h,wall,band,win,lit,seed=1)=>{const n=rnd(seed*991+3);b.rect(x,y,w,h,wall);b.rect(x+w-4,y,4,h,band);b.rect(x,y,w,2,band);b.rect(x+w*.35,y-5,w*.2,5,band);for(let j=y+5;j<y+h-3;j+=6){b.rect(x,j+4,w-4,1,band);for(let i=x+3;i<x+w-7;i+=5)b.rect(i,j,3,3,lit&&n()<lit?(n()<.5?'#ffd98a':'#ffeec2'):win)}};
const three=(b,x,y,s,q,pk)=>{for(let i=0;i<3;i++){const u=x+i*17*s;b.poly([[u,y],[u+3*s,y-46*s],[u+10*s,y-46*s],[u+12*s,y]],q[1]);b.poly([[u+8*s,y],[u+8*s,y-46*s],[u+10*s,y-46*s],[u+12*s,y]],q[0]);for(let j=0;j<11;j++)b.line(u+3*s-(j<11?(j/16)*3*s:0),y-43*s+j*4*s,u+8*s,y-43*s+j*4*s,q[2])}
 b.cap(x-3*s,y-48*s,x+56*s,y-50*s,2.6*s,1.6*s,q.slice(0,3),.15);if(pk)C.packet(b,x+7*s,y-48*s-pk*.72,pk,pk*.7,R.mint)};
const wheel=(b,x,y,r,c)=>{for(let a=0;a<120;a++){const t=a/120*6.283;b.p(x+Math.cos(t)*r,y+Math.sin(t)*r,c);b.p(x+Math.cos(t)*(r-2),y+Math.sin(t)*(r-2),c)}for(let a=0;a<12;a++){const t=a/12*6.283;b.line(x,y,x+Math.cos(t)*r,y+Math.sin(t)*r,c);b.rect(x+Math.cos(t)*r-1,y+Math.sin(t)*r-1,3,3,c)}b.line(x,y,x-r*.4,y+r*1.25,c).line(x,y,x+r*.4,y+r*1.25,c)};
const spark=(b,x,y,t)=>{const k=t%3;b.rect(x-3+k,y,7-2*k,1,'#fffbe0').rect(x,y-3+k,1,7-2*k,'#fffbe0').rect(x-1,y-1,3,3,'#ffe46a')};
const shot=(b,x,y,kind,flip)=>{const d=flip?-1:1;if(kind==='kopi'){b.cap(x,y,x-d*9,y,2.2,.8,['#5a2d14','#a8602a','#ffc878','#fff6df']);b.ball(x,y,2.4,2.2,['#a8602a','#ffd98a','#fffbe0'])}
 if(kind==='ball'){b.ell(x,y,4.4,4.2,INK);b.ball(x,y,3.4,3.2,R.white);b.p(x-1,y,'#8b90a8').p(x+1,y-1,'#b9bfd2')}
 if(kind==='rail'){}};
const beam=(b,x0,x1,y,t)=>{b.arect(x0,y-4,x1-x0,9,'#19c8e8',.35);b.rect(x0,y-2,x1-x0,5,'#19c8e8').rect(x0,y-1,x1-x0,3,'#9ff6ff').rect(x0,y,x1-x0,1,'#ffffff');for(let x=x0+((t*7)%22);x<x1;x+=22){b.rect(x,y-6,2,3,'#7ff0ff').rect(x+9,y+4,2,3,'#7ff0ff')}};
const casing=(b,x,y,t,s)=>{for(let i=0;i<4;i++){const k=((t+i*2+s)%8)/8,X=x-k*22-i*2,Y=y-Math.sin(k*3.1)*13+k*26;b.rect(X,Y,3,2,i&1?'#ffd84a':'#c98a10')}};
const paper=(b,t,n,seed,x0=0,x1=W,y0=10,y1=150)=>{const q=rnd(seed);for(let i=0;i<n;i++){const x=x0+((q()*(x1-x0)+t*(1+q()*2)*-2)%(x1-x0)+(x1-x0))%(x1-x0),y=y0+(q()*(y1-y0)+t*(1+q()))%(y1-y0),f=(t+i)%4;b.rect(x,y,f<2?4:2,f<2?2:4,'#ffffff');b.p(x,y+(f<2?1:3),'#b9bfd2')}};
// ---------- the game's own display ----------
const heart=(b,x,y,on)=>{const m=['0110110','1111111','1111111','0111110','0011100','0001000'];m.forEach((r,j)=>[...r].forEach((v,i)=>{if(v==='1')b.p(x+i,y+j,on?(j<2?'#ff8a5c':'#ee4c30'):'#5a4a58')}))};
const face=(b,id,x,y,w=20,h=17)=>{const s=C.hero(id),c=sub(s,26,17,w,h);b.rect(x,y,w,h,{boon:'#b7cf8a',ros:'#8fd6c4',priya:'#ffc77a',jun:'#ff9c86'}[id]);b.blit(c,x,y)};
const TAG={boon:'#9ab56e',ros:'#ff9cc0',priya:'#ffb04a',jun:'#ffe04a'},NAME={boon:'BOON',ros:'ROS',priya:'PRIYA',jun:'JUN'};
const hud=(b,o)=>{
 b.rect(5,5,86,23,INK);b.rect(6,6,84,21,'#3a2440');face(b,o.me,7,7,20,19);
 b.text(NAME[o.me],30,8,TAG[o.me]);for(let i=0;i<3;i++)heart(b,30+i*9,18,i<o.hp);
 b.text(o.ammo,66,17,'#ffffff');b.rect(66,8,8,7,INK);
 if(o.me==='boon'){b.rect(67,9,6,5,'#cc2a20').rect(67,11,6,2,'#fff6df')}if(o.me==='ros'){b.ball(70,11,3,4,['#f06a1e','#ffb52e','#fffbe0'])}if(o.me==='priya')b.rect(67,10,7,3,'#7ff0ff');if(o.me==='jun')b.ball(70,11,3.4,3.2,R.green);
 // how much of the island has been taken back
 const w=104,x=W/2-w/2;b.rect(x-1,5,w+2,20,INK);b.rect(x,6,w,18,'#3a2440');b.text('UNCHOPED '+o.done+'%',x+w/2-36,8,'#ffffff');b.rect(x+5,17,w-10,5,INK);b.rect(x+6,18,(w-12)*o.done/100,3,'#59d38a').rect(x+6,18,(w-12)*o.done/100,1,'#c4f0e0');
 o.pals.forEach(([id,hp],i)=>{const X=W-28-i*27;b.rect(X,5,23,29,INK);face(b,id,X+1,6,21,17);b.rect(X+1,23,21,10,'#3a2440');for(let k=0;k<3;k++)b.rect(X+3+k*6,26,5,4,k<hp?'#ee4c30':'#5a4a58')});
 // thumbs
 b.aell(27,157,22,22,'#ffffff',.25);b.aell(27,157,20,20,'#120a18',.3);b.aell(34,154,10,10,'#ffffff',.7);
 for(const[x,y,r,c]of[[372,152,18,'#ee4c30'],[336,166,13,'#2fae9f'],[376,116,12,'#f2b81e']]){b.aell(x,y,r+2,r+2,'#120a18',.35);b.aell(x,y,r,r,c,.66)}
 b.rect(363,147,18,4,'#fff').rect(379,145,2,2,'#fff').rect(364,151,5,7,'#fff').rect(370,151,4,3,'#fff');b.poly([[336,158],[343,166],[329,166]],'#fff');b.rect(334,166,5,6,'#fff');b.blit(C.durian(6),366,106)};
const tag=(b,id,x,y)=>{const n=NAME[id],w=n.length*6+3;b.rect(x-w/2,y-9,w,11,INK);b.text(n,x-w/2+2,y-7,TAG[id]);b.poly([[x-3,y+2],[x+3,y+2],[x,y+6]],INK)};
const word=(b,s,x,y,c,d)=>{for(let j=-1;j<3;j++)for(let i=-1;i<3;i++)b.text(s,x+i,y+j,d||INK);b.text(s,x,y,c)};
const S={};
// ---------- 1. title ----------
S.title={bg(){const b=new Buf(W,H);b.grad(0,0,W,120,['#5b2a86','#8c3590','#c9447f','#f0685a','#ff9a4a','#ffd070','#fff0b0']);
 b.ell(344,104,30,30,'#fff3b8');b.ell(344,104,26,26,'#fffbe6');
 for(const[x,y,s]of[[250,34,.8],[372,56,.9],[150,92,.7]])cloud(b,x,y,s,['#c9447f','#e8607a','#ff9a7a','#ffd0a0']);
 for(let i=0;i<14;i++)b.rect(i*30-6,100-(i*37%23),20,40,'#b84a78');
 flats(b,6,84,46,40,'#8c3a7c','#6d2c6c','#5b2a66',.35,2);flats(b,60,92,34,30,'#9a4080','#7a3070','#5b2a66',.3,3);wheel(b,196,98,20,'#6d2c6c');
 three(b,300,122,1.45,['#4a2260','#6d2f78','#a34c86','#d8709a'],40);
 b.grad(0,120,W,30,['#ffb060','#e8607a','#8c3a90','#4a2470']);const n=rnd(5);for(let i=0;i<120;i++){const y=122+n()*26;b.rect(n()*W,y,4+n()*12,1,n()<.5?'#ffd890':'#c9507f')}for(let y=121;y<148;y+=2)b.rect(344-14-n()*10,y,28+n()*18,1,'#fff0b0');
 // rooftop
 b.rect(0,146,W,39,'#3a2440');b.rect(0,146,W,3,'#ffb07a').rect(0,149,W,3,'#8a4a6a');b.rect(0,166,W,1,'#54345a');for(let i=0;i<W;i+=26)b.rect(i,152,1,33,'#2c1a34');for(let i=0;i<90;i++)b.rect(n()*W,153+n()*32,2,1,n()<.5?'#4d2f54':'#2c1a34');
 b.slab(368,120,30,28,['#2c1a34','#4a2c54','#6d4470','#a86c8c']);b.rect(372,124,22,12,'#3a2440');for(let i=0;i<5;i++)b.rect(373,125+i*2,20,1,'#7a5078');b.ball(18,130,14,17,['#2c1a34','#4a2c54','#6d4470','#b8708c']);b.rect(8,140,3,9,'#2c1a34').rect(25,140,3,9,'#2c1a34');
 return b},draw(b,t){const f=t>>2&1;paper(b,t,16,77,220,400,20,130);
 shadow(b,274,176,38);put(b,C.cart(f,'jun'),262,178);
 const L=[['ros',172,174],['boon',116,177],['priya',62,175]];for(const[id,x,y]of L){shadow(b,x+2,y,14);put(b,C.hero(id,{f:(t+x>>2)&1,aim:id==='priya'?-.95:id==='ros'?-.45:-.12}),x,y)}
 b.blit(C.logo('SLIPPER',R.yellow),8,3);b.blit(C.logo('SQUAD',R.red),18,49);
 if(t%12<9)word(b,'TAP TO REPORT',306,168,'#ffffff')}};
// ---------- 2. void deck ----------
S.deck={bg(){const b=new Buf(W,H);
 // daylight behind the void deck
 b.grad(0,40,W,82,['#7fd0f0','#a8e2f4','#d8f4f4']);flats(b,96,50,70,66,'#f4d9b8','#e29a78','#8fb4c4',0,4);flats(b,236,46,60,70,'#cfe6d4','#6fae9a','#8fb4c4',0,5);flats(b,330,56,60,60,'#f6cfc4','#d87a78','#8fb4c4',0,6);
 for(const[x,r,s]of[[60,22,1],[180,20,2],[214,24,3],[318,22,4]])tree(b,x,128,r,['#1f5a34','#2f7d3c','#58a848','#a6d85c'],s);
 b.rect(0,120,W,14,'#79c050').rect(0,120,W,2,'#b8e070');for(let i=0;i<60;i++)b.rect(i*7+(i*13%5),123+(i*7%9),2,1,'#4f9a3c');
 // playground
 b.rect(262,104,3,24,'#e8372a').rect(284,104,3,24,'#e8372a');b.poly([[258,104],[274,92],[291,104]],'#ffce2e');b.poly([[286,108],[310,128],[302,128],[282,111]],'#2f6fe0');b.rect(262,111,25,2,'#ffce2e');
 // the block above
 b.rect(0,0,W,44,'#f8ead2');b.rect(0,0,W,4,'#d9bf9c');b.rect(0,30,W,14,'#e8765a').rect(0,30,W,2,'#ffb08c').rect(0,42,W,4,'#9c3f38');
 for(let i=0;i<8;i++){const x=6+i*52;b.rect(x,5,34,20,'#4d6a80').rect(x+1,6,15,18,'#8fc8dc').rect(x+18,6,15,18,'#7ab4cc');b.poly([[x+2,23],[x+12,6],[x+15,6],[x+5,23]],'#c4ecf4');b.rect(x+16,5,2,20,'#f8ead2');b.rect(x-2,24,38,2,'#c9a988');if(i%3===1){b.rect(x+4,6,8,18,'#f2b0b8');b.rect(x+22,6,8,18,'#f2b0b8')}}
 for(let i=0;i<4;i++){const x=20+i*104;b.line(x,25,x+44,31,'#a07a50').line(x,26,x+44,32,'#6b4a30');['#2f6fe0','#ffffff','#ee4c30','#ffce2e','#2fae9f'].forEach((c,k)=>{const u=x+4+k*8,v=27+k;b.rect(u,v,7,k%2?9:11,c);b.rect(u-1,v,9,3,c);b.rect(u+5,v+3,2,k%2?6:8,mix(col(c),col('#4a2f60'),.3))})}
 b.rect(0,46,W,5,'#b9a48c').rect(0,51,W,3,'#7d6b62');
 // floor
 b.rect(0,134,W,51,'#c9b8a4');b.rect(0,134,W,3,'#efe2cc');const n=rnd(9);for(let i=0;i<520;i++){const x=n()*W,y=138+n()*47;b.p(x,y,['#a8937e','#e6d8c2','#8e7a6a','#d98a70'][i%4])}for(let j=0;j<3;j++)b.rect(0,146+j*14,W,1,'#ae9a86');for(let i=-6;i<16;i++)b.line(200+(i-5)*28,134,200+(i-5)*52,185,'#ae9a86');
 for(const x of[30,152,276])b.poly([[x,134],[x+24,134],[x-20,185],[x-60,185]],'#a08c7c');
 // pillars
 for(const[x,s]of[[14,'A'],[136,''],[258,'']]){b.slab(x,50,24,92,['#a8937e','#d2bfa4','#eddcc0','#fff6e2']);b.rect(x,112,24,28,'#2f8f8a').rect(x,112,24,2,'#7fd9c2').rect(x+19,112,5,28,'#1c6a6a');b.rect(x,140,24,2,'#6b5a50')}
 b.rect(140,66,16,24,'#ffffff').rect(141,67,14,3,'#ee4c30');for(let i=0;i<5;i++)b.rect(142,73+i*3,11-(i*3%5),1,'#8b90a8');
 word(b,'88',21,74,'#cc2a20','#fff6e2');
 // letterboxes
 b.slab(48,88,56,48,['#3d4356','#747f98','#a5b0c4','#dfe6f0']);for(let j=0;j<5;j++)for(let i=0;i<6;i++){b.rect(51+i*8.4,91+j*8.4,7,7,'#c4ccdc');b.rect(51+i*8.4,97+j*8.4,7,1,'#5d667e');b.rect(52+i*8.4,93+j*8.4,5,1,'#4a5268')}
 // mama shop
 b.rect(334,58,66,78,'#a3342a');b.rect(338,70,62,42,'#4a1d24');b.rect(330,54,70,14,'#ffce2e').rect(330,54,70,2,'#fff0a0').rect(330,66,70,2,'#c98a10');b.text('MAMA SHOP',340,58,'#94181a');
 for(let i=0;i<9;i++)b.rect(330+i*8,68,8,6,i%2?'#ffffff':'#ee4c30').rect(331+i*8,74,6,2,i%2?'#dde2ee':'#cc2a20');
 for(let j=0;j<3;j++)for(let i=0;i<8;i++)b.rect(341+i*7,80+j*11,5,8,['#f2b81e','#2fae9f','#ee4c30','#ffffff','#8f5cd0','#59b34c'][(i*5+j*3)%6]).rect(341+i*7,82+j*11,5,2,'#fff6df');
 for(let j=0;j<3;j++)b.rect(338,89+j*11,62,2,'#7a3a34');b.slab(332,112,68,26,['#8a3a2a','#c4572f','#ee7a48','#ffb08c']);b.ball(380,107,5,5,R.green);b.ball(389,107,5,5,R.orange);
 return b},draw(b,t){const run=t%6,f=t>>1&1;
 // chess table with a packet on it
 b.rect(196,136,8,16,'#8e7a6a');b.ell(200,134,22,5,'#7d6b62');b.ell(200,132,22,5,'#e6d8c2');b.rect(192,130,16,4,'#5a4a58');for(let i=0;i<8;i++)b.rect(192+i*2,130+(i%2)*2,2,2,'#fff6df');C.packet(b,208,121,10,10,R.pink);
 put(b,C.table(f),312,168);
 const bx=(t%10)/10;b.blit(C.boom(30,bx,4),272-40,108-40);
 put(b,C.trooper(0,{shield:1}),252,162);put(b,C.trooper(2,{run:(t+2)%6}),280,177);
 // one goes flying
 {const s=C.trooper(1,{run:1}),k=(t%12)/12;b.blit(s,214+k*44,78-Math.sin(k*3.1)*38,{flip:1,tint:k<.2?'#ffffff':0,k:.7});}
 for(const[id,x,y,o]of[['jun',66,158,{aim:-.62,f}],['priya',104,164,{run:(t+3)%6}],['boon',144,170,{run:(t+1)%6,shout:1}],['ros',180,176,{run}]]){shadow(b,x+2,y,14);const h=C.hero(id,o);put(b,h,x,y);const gx=x-h.fx+h.gun[0],gy=y-h.fy+h.gun[1];
  if(id==='boon'){if(f)b.blit(C.flash(11),gx,gy-11);casing(b,x+6,y-24,t,0);for(let i=0;i<2;i++)shot(b,gx+18+((t*13+i*30)%60),gy,'kopi')}
  if(id==='ros')b.blit(C.flame(50,t%3),gx-4,gy-24);
  if(id==='priya'&&t%8<4)beam(b,gx,W,gy,t);
  if(id==='jun'){const k=(t%14)/14,X=gx+k*170,Y=gy-Math.sin(k*2.9)*58+k*20;b.blit(C.durian(6),X-10,Y-10);for(let i=1;i<4;i++)b.aell(X-i*7,Y+i*3,3.4-i*.7,3.4-i*.7,'#ffffff',.5)}}
 for(let i=0;i<3;i++)shot(b,250-((t*6+i*40)%90),150-i*14,'ball',1);
 for(const[u,v]of[[196,150],[250,140],[284,92]])if((t+u)%5<3)spark(b,u,v,t);paper(b,t,18,31,150,400,50,170);
 word(b,'+500',246,72-(t%10),'#ffe46a');tag(b,'boon',148,118);
 hud(b,{me:'boon',hp:2,ammo:'184',done:12,pals:[['jun',3],['priya',3],['ros',1]]})}};
// ---------- 3. on top of the train ----------
S.train={bg(){const b=new Buf(W,H);b.grad(0,0,W,130,['#0d1238','#141b52','#23246e','#3d2f86','#6a3f94','#a8568e']);b.rect(0,126,W,14,'#0c1c3a');const n=rnd(21);for(let i=0;i<70;i++)b.p(n()*W,n()*70,n()<.3?'#ffffff':'#8a90d0');
 b.ell(322,40,17,17,'#fff3c8');b.ell(316,36,4,3,'#ead9a8').ell(328,45,5,4,'#ead9a8').ell(326,33,2,2,'#ead9a8');cloud(b,300,54,.7,['#23246e','#3d3a86','#5a52a0','#7a70b8']);cloud(b,88,46,.8,['#1a1d5a','#2f3080','#4a4698','#6a62b0']);
 three(b,150,118,.8,['#141440','#262868','#5058a8','#7a80c8'],0);wheel(b,226,100,14,'#4d4a98');for(let i=0;i<16;i++){const x=i*27,h=20+(i*29%26);b.rect(x,122-h,18,h+10,'#1c1f58');for(let k=0;k<8;k++)if((k*i)%3)b.rect(x+3+k%3*5,124-h+(k>>1)*5,2,2,'#ffd98a')}return b},
 draw(b,t){const f=t&1,near=(sp,w)=>-((t*sp)%w);
 for(let i=0;i<5;i++){const x=near(3,140)+i*140;flats(b,x,66,58,80,'#2f3a7c','#4c56a0','#1a2050',.45,3);flats(b,x+74,80,40,66,'#5a3a7c','#7c56a0','#1a2050',.4,8)}
 for(let i=0;i<8;i++)tree(b,near(6,66)+i*66,146,17+(i%2)*4,['#0c2a38','#123c44','#1c5650','#2f7a5c'],2);
 // carriage
 b.rect(0,138,W,47,'#c4ccdc');b.rect(0,136,W,3,'#ffffff').rect(0,139,W,4,'#8b90a8');b.rect(0,143,W,5,'#19a08c').rect(0,148,W,1,'#0d5a5e');
 const o=near(0,1);for(let i=0;i<5;i++){const x=i*92-20+o;b.rect(x,152,60,26,'#2b3040');b.rect(x+2,154,56,22,'#ffeec2');b.rect(x+2,154,56,3,'#fffbe6');b.rect(x+2,169,56,7,'#19a08c');for(let k=0;k<4;k++){C.packet(b,x+6+k*13,162,8,8,C.PK[(k+i)%4])}b.rect(x+29,154,2,22,'#2b3040');b.rect(x+66,152,20,33,'#a5b0c4').rect(x+68,154,7,20,'#ffeec2').rect(x+77,154,7,20,'#ffeec2').rect(x+75,152,2,33,'#5d667e')}
 for(let i=0;i<5;i++){const x=i*92+44;b.slab(x,130,30,8,['#5d667e','#8b90a8','#b9bfd2','#f4f7fc'])}
 for(let i=0;i<9;i++){const x=W-((t*29+i*97)%(W+80));b.arect(x,20+(i*41%104),30+i%3*14,1,'#ffffff',.4)}
 shadow(b,102,138,34);put(b,C.cart(f,'boon'),100,140);
 {const g=[181,96],k=t%8;if(k<3){b.blit(C.boom(13,k/6,9),g[0]-20,g[1]-26)}const X=g[0]+8+k*22;b.cap(X-8,g[1],X+5,g[1],4.6,4.6,R.pink);b.rect(X-13,g[1]-1,6,3,'#eed6a6');b.arect(X-30,g[1]-1,16,3,'#ffffff',.6)}
 put(b,C.hero('priya',{run:t%6,aim:-.5}),36,139);tag(b,'priya',40,86);{const h=C.hero('ros',{jump:1,aim:-.7}),y=96-Math.sin((t%10)/10*3.14)*16;put(b,h,212,y+14);b.blit(C.flame(34,t%3),212-h.fx+h.gun[0]-6,y+14-h.fy+h.gun[1]-30)}
 for(const[x,y,k]of[[252,66,0],[306,88,1],[356,60,0]]){const s=C.brolly((t+x)%7,k);b.blit(s,x-26,y-24+Math.sin((t+x)*.6)*4)}
 b.blit(C.boom(26,((t+4)%11)/11,6),276,14);
 put(b,C.trooper(3,{run:t%6}),286,139);put(b,C.trooper(0),324,139);for(let i=0;i<3;i++)shot(b,270-((t*7+i*36)%90),118-i*9,'ball',1);
 paper(b,t*3,12,41,0,W,40,134);
 hud(b,{me:'priya',hp:3,ammo:'41',done:47,pals:[['ros',2],['boon',2]]})}};
// ---------- 4. the crab ----------
S.crab={bg(){const b=new Buf(W,H);b.grad(0,0,W,96,['#0b4a68','#127a92','#2aa8ae','#7ad6c4','#d6f2cc','#fff2b8']);
 for(const[x,y,s]of[[60,40,1],[176,28,.8],[360,24,1.1]])cloud(b,x,y,s,['#2a8ea4','#5cc0c4','#a8e6da','#f0fff0']);
 for(const[x,s]of[[24,1],[96,.7],[150,.9],[236,.6]]){b.rect(x,88-s*4,34*s,6*s,'#2c5a78');b.rect(x+4*s,82-s*4,14*s,7*s,['#c4572f','#c98a10','#cc5a5a','#2f8f8a'][x%4]);b.rect(x+26*s,79-s*4,5*s,10*s,'#dfe6f0')}
 b.grad(0,92,W,42,['#4cc4c0','#1c96a4','#0f7690','#1c96a4']);const n=rnd(33);for(let i=0;i<150;i++)b.rect(n()*W,94+n()*36,4+n()*10,1,n()<.6?'#8fe6dc':'#0c6480');
 b.poly([[0,130],[120,126],[260,132],[400,127],[400,185],[0,185]],'#f4d89a');b.poly([[0,130],[120,126],[260,132],[400,127],[400,130],[260,135],[120,129],[0,133]],'#ffffff');b.rect(0,150,W,35,'#ecc67e');for(let i=0;i<420;i++){const y=136+n()*48;b.rect(n()*W,y,n()<.2?3:1,1,['#d9ac64','#fff0c4','#c4935a'][i%3])}
 palm(b,14,150,76);b.ell(18,150,12,3,'#d9ac64');
 return b},draw(b,t){const f=t>>2&1;
 b.aell(286,170,96,7,'#5a2a1a',.4);put(b,C.crab(f),268,172);
 // sauce jet
 {const y=126,x=256;for(let i=0;i<15;i++){const k=i/15,X=x-k*96,Y=y+k*k*42+Math.sin(t+i)*1.6;b.ball(X,Y,4+k*4,3.6+k*3,['#8a1408','#d8301a','#ff6a2a','#ffc07a'])}b.ell(156,172,26,5,'#a01a08');b.ell(154,171,22,4,'#e2401f');b.ell(150,170,10,1.6,'#ff9a54');for(let i=0;i<6;i++){const a=(t*2+i*3)%9;b.ball(146+i*5,166-a*1.6+(a*a)*.12,2,2,['#d8301a','#ff8a4a'])}}
 for(const[id,x,y,o]of[['jun',62,158,{aim:-.62,f}],['priya',104,162,{aim:-.45,f}],['boon',78,177,{aim:-.35,f,shout:1}],['ros',112,126,{jump:1,aim:-.1}]]){if(id!=='ros')shadow(b,x+2,y,14);const h=C.hero(id,o),Y=id==='ros'?y-Math.abs(Math.sin(t*.4))*7:y;put(b,h,x,Y);const gx=x-h.fx+h.gun[0],gy=Y-h.fy+h.gun[1];
  if(id==='boon'){if(t&1)b.blit(C.flash(9),gx-2,gy-11);casing(b,x+6,y-24,t,3);for(let i=0;i<3;i++){const k=((t*12+i*34)%102);shot(b,gx+16+k,gy-k*.36,'kopi')}}
  if(id==='ros')b.blit(C.flame(56,t%3),gx-4,gy-23);
  if(id==='jun')for(let i=0;i<2;i++){const k=((t+i*8)%16)/16,X=gx+k*190,Y2=gy-Math.sin(k*2.6)*66+k*26;b.blit(C.durian(6),X-10,Y2-10)}
  if(id==='priya'&&t%8<4){const n=22;for(let i=0;i<n*5;i++){const X=gx+i*1.35,Y3=gy-i*.62;b.rect(X,Y3-1,2,4,'#19c8e8');b.rect(X,Y3,2,2,'#d8fbff')}}}
 b.blit(C.boom(20,((t+2)%9)/9,8),232,46);b.blit(C.boom(15,((t+6)%10)/10,5),208,92);for(const[u,v]of[[262,80],[300,96],[196,100]])if((t+u)%5<3)spark(b,u,v,t);
 tag(b,'ros',116,70);hud(b,{me:'ros',hp:1,ammo:'60',done:93,pals:[['priya',2],['boon',3],['jun',2]]});
 b.rect(137,29,126,12,INK);b.rect(139,31,122,8,'#4a0812');b.rect(139,31,70,8,'#ee4c30').rect(139,31,70,2,'#ff9a54');b.text('CHILLI CRAB',167,32,'#ffffff')}};
const ready={};
const frame=(k,b,t)=>{b.copy(ready[k]||(ready[k]=S[k].bg()));S[k].draw(b,t);return b};
return{W,H,frame,face,put,sub,shadow,cloud,tree,palm,flats,spark,shot,beam,casing,heart,word,tag,TAG,NAME,names:Object.keys(S)};
})();
if(typeof module!=='undefined')module.exports=SCENES;
